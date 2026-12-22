// 囝仔・養的雲端存檔（2026-12-22，使用者同意做：養到一半先付了 $40,000，換手機不能不見）。跟魚缸（fish.js）同一套做法，只有新後端有。
// 存在 saves 表 game = 'ginna' 那一列，data：{ kid, dex, grads, done, upd }
//   kid：正在養的那個（ginna.html 的 G，只存第二版、還沒畢業的），沒有是 null。gid 是這個囝仔的編號、n 是走了幾步
//   dex：圖鑑 { 結局: 幾次 }；grads：畢業生（最多 30）；done：已經畢業的囝仔編號（最多 60）
// 合起來的規矩：圖鑑、畢業生、已畢業只會變多。正在養的：已經畢業的不留（孝親費不能領兩次）；同一個囝仔看誰走得比較遠；不同的囝仔看誰比較新，
// 沒留下來的那個還在他自己的手機裡（網頁不會拿雲端的蓋掉還沒畢業的別個囝仔），不會白付收養費。
import { sessionUser } from './read.js';

const STATS = ['study', 'body', 'craft', 'loyal', 'net', 'charm', 'rebel'];
const GRADS = 30, DONE = 60;
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a; };
const int = (v, a, b) => Math.floor(num(v, a, b));
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const key = v => typeof v === 'string' && /^[A-Za-z0-9_]{1,24}$/.test(v) ? v : '';
const keys = (list, n) => [...new Set((Array.isArray(list) ? list : []).map(key).filter(Boolean))].slice(0, n);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

// 正在養的那個整理乾淨；少了要緊的東西就當沒有
function cleanKid(g) {
  g = obj(g); const k = obj(g.kid), gid = key(g.gid), age = int(k.age, 0, 99);
  if (!gid || !g.v2 || !['act', 'event', 'msg'].includes(g.phase) || age < 6 || age > 17) return null;
  if (!key(k.persona) || !key(k.talent) || !key(k.friend) || !str(k.name, 6)) return null;
  const stats = {}; STATS.forEach(s => { stats[s] = num(obj(k.stats)[s], 0, 100); });
  const queue = keys(g.queue, 4), msg = g.msg && typeof g.msg === 'object' ? { who: key(g.msg.who), text: str(g.msg.text, 300), next: g.msg.next === 'event' ? 'event' : 'act' } : null;
  if ((g.phase === 'event' && !queue.length) || (g.phase === 'msg' && !msg)) return null;
  return {
    v: 1, v2: true, live: true, gid, n: int(g.n, 0, 1e4), at: int(g.at, 0, 9e15), phase: g.phase, queue, msg, res: null,
    kid: { sex: k.sex === 'f' ? 'f' : 'm', age, half: int(k.half, 0, 1), stats, persona: key(k.persona), talent: key(k.talent), friend: key(k.friend), luck: num(k.luck, 0, 1),
      flags: keys(k.flags, 60), seen: keys(k.seen, 120), spent: int(k.spent, 0, 1e7), earned: int(k.earned, 0, 1e7), name: str(k.name, 6), nick: str(k.nick, 6) },
  };
}
const cleanGrad = g => { g = obj(g); return { gid: key(g.gid), id: key(g.id), sex: g.sex === 'f' ? 'f' : 'm', name: str(g.name, 6), nick: str(g.nick, 6), end: str(g.end, 20), tier: int(g.tier, 0, 4), net: int(g.net, -1e7, 1e7), at: int(g.at, 0, 9e15) }; };
export function cleanGinna(s) {
  s = obj(s); const dex = {};
  Object.keys(obj(s.dex)).slice(0, 200).forEach(k => { const n = int(s.dex[k], 0, 1e5); if (key(k) && n > 0) dex[k] = n; });
  return { kid: cleanKid(s.kid), dex, grads: (Array.isArray(s.grads) ? s.grads : []).slice(0, GRADS).map(cleanGrad).filter(g => g.name && g.at), done: keys(s.done, DONE), upd: int(s.upd, 0, 9e15) };
}
export function mergeGinna(old, neu) {
  const dex = { ...(old ? old.dex : {}) };
  Object.keys(neu.dex).forEach(k => { dex[k] = Math.max(dex[k] || 0, neu.dex[k]); });
  const seen = new Set(), grads = [...neu.grads, ...(old ? old.grads : [])].filter(g => { const id = g.gid || g.at + g.name; return seen.has(id) ? false : seen.add(id); }).sort((a, b) => b.at - a.at).slice(0, GRADS);
  const done = [...new Set([...neu.done, ...(old ? old.done : [])])].slice(0, DONE);
  const alive = k => k && !done.includes(k.gid) ? k : null, a = alive(old && old.kid), b = alive(neu.kid);
  let kid = a || b;
  if (a && b) kid = a.gid === b.gid ? (b.n >= a.n ? b : a) : (neu.upd >= old.upd ? b : a);
  return { kid, dex, grads, done, upd: Math.max(old ? old.upd : 0, neu.upd) };
}

const readRow = async (env, me) => {
  const r = await env.DB.prepare("SELECT data, rev FROM saves WHERE game = 'ginna' AND line_id = ?").bind(me).first();
  return r ? { save: cleanGinna(JSON.parse(r.data || '{}')), rev: r.rev } : null;
};

// { type: 'ginnaLoad', session } → { save: 雲端存檔或 null }
export async function ginnaLoad(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const row = await readRow(env, me);
  return { result: 'success', save: row ? row.save : null };
}

// { type: 'ginnaSave', session, save } → { save: 合起來以後的 }
export async function ginnaSave(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const neu = cleanGinna(input.save);
  for (let i = 0; i < 4; i++) {
    const now = Date.now(), row = await readRow(env, me), save = mergeGinna(row && row.save, neu);
    const sql = row
      ? env.DB.prepare("UPDATE saves SET data = ?, rev = rev + 1, updated_at = ? WHERE game = 'ginna' AND line_id = ? AND rev = ? RETURNING 1").bind(JSON.stringify(save), now, me, row.rev)
      : env.DB.prepare("INSERT INTO saves (game, line_id, rev, data, meta, created_at, updated_at) VALUES ('ginna', ?, 1, ?, '{}', ?, ?) ON CONFLICT DO NOTHING RETURNING 1").bind(me, JSON.stringify(save), now, now);
    if ((await sql.all()).results.length) return { result: 'success', save };
  }
  return { result: 'error', error: '存檔一直被別支手機搶先改，稍後再試' };
}
