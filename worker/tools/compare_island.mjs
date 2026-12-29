#!/usr/bin/env node
// 我的小島的新舊比對（2026-12-14）：買地、蓋、家具、扭蛋、收租、拜訪、訪客簿、明信片、備份鑰匙。
// 前半隨機玩（每個人都有島、會互相串門子），最後比每個玩家、每座島、每一則留言、每一筆帳；後半是同時按的測試。
//   cd worker && node tools/compare_island.mjs data/匯出檔.json data/import.sql [幾次，預設 3000]　（SEED=數字 換一組亂數、VERBOSE=1 列出不收的原因）
import { createRequire } from 'node:module';
import { T0, clock, cache, db, bag, sheetsData, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { Utilities } from '../src/d1/host.js';
import { XiaodaoRules as FAST } from '../src/xiaodao.gen.js';
import { assembleSave } from '../src/d1/island_store.js';

// 家具拆成獨立表以後，save.items 裡物件的先後順序可能跟舊版不同（內容必須完全一樣）；比對前照 id 排序
const normSave = s => (s && Array.isArray(s.items) ? { ...s, items: s.items.slice().sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? ''))) } : s);
const normOut = o => (o && o.save ? { ...o, save: normSave(o.save) } : o);
// 從 D1 的四張小島表組回完整存檔，方便跟舊試算表逐欄比對
function fullFromDb(row) {
  if (row.game !== 'xiaodao') return row.data;
  const m = JSON.parse(row.meta || '{}');
  if (Number(m.split) !== 1) return row.data;
  const dep = db.prepare('SELECT items, furn_count, furn_worth FROM island_depot WHERE line_id = ?').get(row.line_id) || null;
  const rms = db.prepare('SELECT * FROM island_rooms WHERE line_id = ? ORDER BY room').all(row.line_id);
  const lays = db.prepare('SELECT * FROM island_layouts WHERE line_id = ? ORDER BY room, slot').all(row.line_id);
  return JSON.stringify(normSave(assembleSave({ core: JSON.parse(row.data), depotRow: dep, roomRows: rms, layoutRows: lays })));
}
const stripMeta = s => { const m = JSON.parse(s || '{}'); delete m.split; delete m.tidy; return JSON.stringify(m); };

const R = createRequire(import.meta.url)('../../assets/xiaodao-rules.js'); R.setHouseMax(7);
const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(Number(process.env.SEED) || 27), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
// 扭蛋、偷多少、逛到哪座、編號都是亂數：兩邊擲一樣的骰子才比得起來
const realRandom = Math.random, realUuid = Utilities.getUuid;
const dice = seed => { Math.random = gen(seed * 7919); const g = gen(seed * 104729); Utilities.getUuid = () => Array.from({ length: 32 }, () => Math.floor(g() * 16).toString(16)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); };
const fails = [], copy = x => JSON.parse(JSON.stringify(x));
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const keyOf = id => Utilities.computeHmacSha256Signature(id, 'dongbuli-player-key').map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 12);

// ===== 準備：有錢、有鑰匙、有一個試玩名單的人（兩邊一樣）=====
const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all().map(p => ({ ...p, key: keyOf(p.line_id) }));
people.forEach((p, i) => {
  const money = [3e5, 5e6, 8e7, 4e8][i % 4], row = sheetsData.Players.find(r => r[1] === p.line_id); row[4] = money;
  db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(money, p.line_id);
  if (i % 3 === 2) return;
  const at = clock.now - 864e5, id = 'perktest' + i;
  sheetsData.Perks.push([new Date(at), id, p.line_id, 'exkey', '', '', '', p.key]);
  db.prepare('INSERT INTO perks (created_at, id, line_id, perk, key) VALUES (?, ?, ?, ?, ?)').run(at, id, p.line_id, 'exkey', p.key);
});
bag.VISIT_TESTERS = people.slice(0, 2).map(p => p.key).join(',');
db.prepare("INSERT INTO kv VALUES ('VISIT_TESTERS', ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(bag.VISIT_TESTERS, clock.now);

// ===== 1. 隨機 =====
const dep = (s, T) => s.items.filter(t => T[t.key] && t.in === 'depot'), put = s => s.items.filter(t => R.FURN[t.key] && t.in !== 'depot'), rooms = s => R.floorsOf(s).flatMap(f => f.rooms);
// 隨便戴：大多戴自己有的，偶爾亂送
function accAny(s) {
  const o = {}; for (let i = int(0, 3); i > 0 && R.accsOf(s).length; i--) { const [k, c] = pick(R.accsOf(s)).split('.'); if (R.ACC[k]) o[R.ACC[k].slot] = [k, +c]; }
  if (maybe(0.1)) o.hat = ['off']; if (maybe(0.05)) o[pick(R.ACC_SLOTS)] = pick([['hat1', 0], ['off'], ['constructor', 0], 'x', ['sc1', 9]]); return maybe(0.05) ? pick([null, 5, []]) : o;
}
// 隨便穿：大多穿自己有的，偶爾亂送（沒買的、放錯位置、整套配單件）
function wearAny(s) {
  const mine = s.items.filter(t => R.CLOTH[t.key] && t.qty > 0), w = {}; for (let i = int(0, 2); i > 0 && mine.length; i--) { const t = pick(mine); w[maybe(0.95) ? R.partOf(t.key) : 'up'] = [t.key, t.c, ...(maybe(0.3) ? [int(0, 2)] : [])]; }
  if (w.set && maybe(0.9)) { delete w.up; delete w.low; } if (maybe(0.05)) w[pick(['set', 'up', 'low'])] = pick([['fit1', 0], ['constructor', 0], 'x', ['top1', 99]]); return maybe(0.03) ? pick([null, 5, []]) : w;
}
function act(s) {
  const rs = rooms(s), room = rs.length ? pick(rs) : { id: 'x', w: 5, h: 5 }, at = r => ({ x: int(-1, r.w), y: int(-1, r.h), rot: int(0, 3) }), hold = t => R.holders(s, t), u = t => (hold(t).length ? pick(hold(t)).id : 'u1');
  const some = (list, f) => (list.length ? f(pick(list)) : { t: 'rent', k: 'house' });
  return pick([
    () => { for (let i = 0; i < 40; i++) { const p = int(0, R.world().P - 1); if (R.plotInfo(s, p).ok) return { t: 'plot', p }; } return { t: 'plot', p: int(-1, 400) }; },
    () => ({ t: 'build', k: maybe(0.05) ? 'nope' : pick(R.FAC_KEYS) }), () => ({ t: 'build', k: 'house' }),
    () => ({ t: 'buyv', k: pick(R.VEH_KEYS) }), () => some(R.vehicles(s), v => ({ t: 'park', k: v.key, f: R.VEH[v.key].fac, i: int(0, 5) })), () => some(R.vehicles(s), v => ({ t: pick(['depot', 'sell']), k: v.key })),
    ...Array(4).fill(() => { const k = pick(R.FURN_KEYS); return { t: 'buyf', k, c: int(0, R.FURN[k].colors.length) - (maybe(0.9) ? 1 : 0) }; }), () => ({ t: 'buyf', k: pick(R.FURN_KEYS.filter(k => R.HOLD[k])), c: 0 }),
    ...Array(6).fill(() => some(dep(s, R.FURN), f => ({ t: 'place', k: f.key, c: f.c, room: room.id, ...at(room) }))),
    () => some(put(s), f => ({ t: 'move', id: f.id, room: maybe(0.5) ? room.id : undefined, ...at(room) })), () => some(put(s), f => ({ t: 'stow', id: f.id })),
    () => some(put(s), f => ({ t: 'gmove', room: f.in.slice(5), moves: put(s).filter(q => q.in === f.in).slice(0, int(1, 3)).map(q => ({ id: q.id, x: q.at[0] + int(0, 1), y: q.at[1], rot: q.rot })) })),
    () => some(dep(s, R.FURN), f => ({ t: 'sellf', k: f.key, c: f.c })),
    () => ({ t: 'gacha', n: pick([1, 10]) }), () => some(dep(s, R.COLL), c => ({ t: 'casein', k: c.key, uid: u('case'), i: int(0, 8) })), () => ({ t: 'caseout', uid: u('case'), i: int(0, 4) }),
    ...Array(2).fill(() => { const k = pick(maybe(0.4) ? R.MIRROR_KEYS : R.CLOTH_KEYS); return { t: 'buyc', k, c: int(0, R.CLOTH[k].colors.length - 1) }; }), () => some(dep(s, R.CLOTH), c => ({ t: pick(['sellc', 'wrin', 'wrout']), k: c.key, c: c.c, uid: u('wr') })),
    ...Array(3).fill(() => ({ t: 'me', hs: pick(R.LOOK.hs.concat('nope')), hair: int(-1, 8), skin: int(0, 3), iris: pick(R.LOOK.iris), eye: pick(R.LOOK.eye), glam: int(0, 1), lip: int(0, 2), wear: wearAny(s), ...(maybe(0.6) ? { acc: accAny(s) } : {}), ...(maybe(0.6) ? { face: pick(['m', 'f', 'm', 'f', 'x']) } : {}) })),   // 照鏡子（2026-12-24）：沒開放的人兩邊都不收；acc 有時候不送（舊網頁）
    ...Array(3).fill(() => { const k = pick(R.ACC_KEYS); return { t: 'buya', k, c: int(0, R.ACC[k].colors.length - (maybe(0.95) ? 1 : 0)) }; }), () => some(R.accsOf(s), x => ({ t: 'sella', k: x.split('.')[0], c: +x.split('.')[1] })), () => ({ t: 'sella', k: pick(R.ACC_KEYS.concat('constructor')), c: pick([0, 9, '0']) }),
    () => ({ t: 'looksave', slot: int(-1, 5), name: pick(['', '上班', '<b>約會</b>']) }), () => ({ t: pick(['lookname', 'lookdel']), slot: int(0, 4), name: pick(['', '改名']) }),
    () => ({ t: 'laysave', room: room.id, slot: int(0, 4), name: pick(['', '過年', '<b>']) }), () => ({ t: pick(['layload', 'layname', 'laydel', 'layload']), room: room.id, slot: int(0, 4), name: '改名' }),
    () => ({ t: 'deco', room: room.id, [pick(['floor', 'paper'])]: int(0, 30) }), () => ({ t: 'stair', i: int(0, 8) }), () => ({ t: 'lift', i: int(0, 16), ...(maybe(0.5) ? { fl: int(0, 2) } : {}) }),
    () => ({ t: 'rent', k: pick(R.FAC_KEYS) }), () => ({ t: 'rent', k: pick(R.FAC_KEYS) }), () => (maybe(0.1) ? pick([{}, null, { t: 'zzz' }, { t: 'rent' }]) : { t: 'rent', k: 'house' }),
  ])();
}
// 新後端那份規則跟網頁的一樣；而且記著「整理過」的存檔（isTidy，後端會直接用、不再整份檢查），再整理一次真的一字不差。東西最多的島、塞滿的島，連續做一串動作，每一步都比
{
  const real = sheetsData.Saves.filter(r => r[2] === 'xiaodao').map(r => JSON.parse(String(r[5])[0] === '~' ? join(r) : r[5])).sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length)[0], full = copy(real); let id = 90000;
  full.items.find(t => t.key === 'house').lv = 7;
  rooms(R.clean(full)).forEach(r => { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) full.items.push({ id: 'u' + id++, key: pick(R.FURN_KEYS), c: 0, in: 'room:' + r.id, at: [x, y], rot: int(0, 3) }); });
  full.items.push({ key: '以後的東西', x: [1, { y: 2 }] }); FAST.setHouseMax(7); [R, FAST].forEach(Q => { Q.LOOK.closed = 0; Q.MIRROR_KEYS.forEach(k => { Q.CLOTH[k].closed = 0; }); });
  for (const [name, s0, n] of [['東西最多的島', real, 600], ['塞滿的島', full, 250]]) {
    let a = R.clean(copy(s0)), b = FAST.clean(copy(s0)), off = JSON.stringify(a) === JSON.stringify(b) ? -1 : 0, done = 0, ta = {}, tb = {};
    for (let i = 1; i <= n && off < 0; i++) {
      const v = act(a), g1 = gen(i), g2 = gen(i); clock.now += 60000;
      if (v?.t === 'rent') { ta = R.rentSettle(ta, a, clock.now); tb = FAST.rentSettle(tb, b, clock.now); if (R.level(a, v.k)) { ta = R.rentCollect(ta, a, v.k, clock.now).rent; tb = FAST.rentCollect(tb, b, v.k, clock.now).rent; } }
      else { const x = R.apply(a, v, 1e9, g1), y = FAST.apply(b, v, 1e9, g2); if (JSON.stringify(x) !== JSON.stringify(y)) off = i; if (x.ok) { done++; a = x.state; b = y.state; } }
      if (JSON.stringify(a) !== JSON.stringify(b) || (R.isTidy(a) && JSON.stringify(R.clean(copy(a))) !== JSON.stringify(a))) off = i;
      if (i % 7 === 0) { a = R.clean(copy(a)); b = FAST.clean(copy(b)); }   // 偶爾當作重新讀檔
    }
    ok(`兩份規則一樣、整理過的真的整理過・${name}`, off < 0, off < 0 ? `${JSON.stringify(a).length} 字，做成 ${done} 個動作` : `第 ${off} 步不一樣`);
  }
  clock.now = T0;
}
const N = Number(process.argv[4]) || 3000, tally = {}, why = {}, acts = {};
const phones = people.flatMap(p => [0, 1].map(() => ({ ...p, save: null, rev: 0 }))), erased = [];
const words = ['', '來過', '=1+1', "'引號", '看這裡 https://x.com', 'line.me/abc', '有\n換行', '讚'.repeat(40), '太長'.repeat(31), '<img src=x>', 7, null];
const newest = (name, f) => { const l = sheetsData[name].slice(1).filter(f); return l.length ? pick(l.slice(-8))[1] : 'v0'; };
for (let i = 0; i < N; i++) {
  clock.now += maybe(0.03) ? int(1, 20) * 3600e3 : int(5, 400) * 1000;
  const ph = pick(phones), x = rnd(), session = maybe(0.01) ? pick(['', 'ffffffff-0000-0000-0000-000000000000']) : ph.session;
  const to = () => (maybe(0.04) ? pick(['', 'zz', 'ffffffffffff', ph.key, ph.key.toUpperCase()]) : pick(people).key);
  let a;
  if (x < 0.08 || !ph.save) a = { type: 'islandLoad' };
  else if (x < 0.6) {
    // 手機上先照規則做過，送出去的多半做得到
    let s = copy(ph.save), money = 1e9; const list = Array.from({ length: maybe(0.1) ? int(10, 40) : int(1, 4) }, () => { const v = act(s); if (v?.t && v.t !== 'rent') { const r = R.apply(s, v, money, rnd); if (r.ok) { s = r.state; money -= r.cost || 0; } } return v; });
    a = { type: 'islandAct', rev: maybe(0.02) ? pick([0, ph.rev + 1, -1, 'x', null]) : ph.rev, acts: maybe(0.01) ? pick([[], 'x', Array(41).fill({ t: 'rent', k: 'house' })]) : list };
  } else if (x < 0.67) a = { type: 'islandVisit', key: maybe(0.4) ? pick(['', 'random', undefined]) : to(), not: maybe(0.5) ? pick(people).key : undefined };
  else if (x < 0.71) a = { type: 'visitBook', key: maybe(0.4) ? '' : to() };
  else if (x < 0.78) a = { type: 'visitStamp', key: to(), msg: pick(words) };
  else if (x < 0.82) a = { type: 'visitLike', key: to() };
  else if (x < 0.84) a = { type: 'visitErase', id: newest('Visits', r => maybe(0.2) || r[3] === ph.key) };
  else if (x < 0.89) a = { type: 'cardSend', key: to(), design: maybe(0.05) ? 'nope' : pick(['night27', 'sunrise', 'boat', 'temple', 'julie', 'fireworks']), msg: pick(words) };
  else if (x < 0.91) a = { type: 'cardList' };
  else if (x < 0.93) a = { type: 'cardToss', id: newest('Postcards', r => maybe(0.2) || r[3] === ph.key) };
  else if (x < 0.98) a = { type: 'islandSteal', key: to() };
  else a = { type: 'leaderboard' };
  a.session = session;
  cache.forEach((_, k) => { if (/^(board|visit:|vbook:)/.test(k)) cache.delete(k); });   // 舊後端有 1～10 分鐘的快取，新的每次現讀
  dice(i + 1); const o = askOld(copy(a)); dice(i + 1); const n = await askNew(copy(a)); Math.random = realRandom;
  const d = diff(normOut(o), normOut(n)), s = (tally[a.type] ||= { yes: 0, no: 0, bad: 0 });
  if (o.result === 'success') s.yes++; else { s.no++; const e = `${a.type}：${(o.error || o.result).replace(/\d[\d,]*/g, '#')}`; why[e] = (why[e] || 0) + 1; }
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 300)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  (o.results || []).forEach(r => { acts[r.t] = (acts[r.t] || 0) + 1; }); if (o.err) why[`動作：${o.err.replace(/\d[\d,]*/g, '#')}`] = (why[`動作：${o.err.replace(/\d[\d,]*/g, '#')}`] || 0) + 1;
  if (/^island(Load|Act)$/.test(a.type) && o.save) { ph.save = o.save; ph.rev = o.rev; }
}
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `成功 ${s.yes}、兩邊都不收 ${s.no}`));
console.log('    做成的動作 ' + Object.entries(acts).map(([k, n]) => k + ' ' + n).join('、'));
if (process.env.VERBOSE) Object.entries(why).sort().forEach(([k, n]) => console.log(`    ${k} × ${n}`));
const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((t, p) => t + p.money, 0).toLocaleString()}`);
differ.slice(0, 10).forEach(x => console.log('    ' + x));
const t = v => (v instanceof Date ? +v : v === '' || v == null ? null : v), tf = v => (v === true || v === 'TRUE' || v === 1 ? 1 : 0), txt = v => String(v ?? ''), DAY = v => (v instanceof Date ? Utilities.formatDate(v, 'Asia/Taipei', 'yyyy-MM-dd') : txt(v));
const same = (name, old, sql, mapRow) => {
  const o = old.map(r => JSON.stringify(r)).sort(), n = db.prepare(sql).all().map(r => JSON.stringify(mapRow ? mapRow(r) : Object.values(r))).sort(), off = o.findIndex((x, i) => x !== n[i]);
  ok(name, o.length === n.length && off < 0, `${n.length} 筆`); if (off >= 0 || o.length !== n.length) diff(JSON.parse(o[Math.max(0, off)] || '[]'), JSON.parse(n[Math.max(0, off)] || '[]')).slice(0, 5).forEach(x => console.log('    ' + x));
};
const body = n => sheetsData[n].slice(1).filter(r => r[1]);
function join(r) { const f = String(r[5] ?? ''); if (f[0] !== '~') return f; let s = f.slice(1, -1); for (let i = 10; i < 26 && r[i]; i++) s += r[i].slice(1, -1); return s; }
same('每一份存檔、每一欄',
  body('Saves').map(r => [t(r[0]), r[1], r[2], r[3], t(r[4]), r[2] === 'xiaodao' ? JSON.stringify(normSave(JSON.parse(join(r)))) : join(r), stripMeta(r[6]), txt(r[7]), r[8], r[9]]),
  'SELECT created_at, line_id, game, rev, updated_at, data, meta, name, stage, earned FROM saves',
  r => [r.created_at, r.line_id, r.game, r.rev, r.updated_at, fullFromDb(r), stripMeta(r.meta), r.name, r.stage, r.earned]);
same('訪客簿', body('Visits').map(r => [t(r[0]), r[1], DAY(r[2]), txt(r[3]), txt(r[4]), txt(r[5]), txt(r[6]), txt(r[7]), txt(r[8]), tf(r[9]), tf(r[10]), txt(r[11]), t(r[12])]), 'SELECT created_at, id, day, host, guest, name, avatar, picture, msg, stamp, like_, erased, updated_at FROM visits');
same('明信片', body('Postcards').map(r => [t(r[0]), r[1], DAY(r[2]), ...r.slice(3, 11).map(txt)]), 'SELECT created_at, id, day, host, sender, name, avatar, picture, design, msg, tossed FROM postcards');
same('備份鑰匙', body('Steals').map(r => [t(r[0]), r[1], DAY(r[2]), txt(r[3]), txt(r[4]), txt(r[5]), r[6], txt(r[7])]), 'SELECT created_at, id, day, host, thief, fac, amount, perk FROM steals');
same('小島帳本', body('IslandLog').map(r => [t(r[0]), txt(r[1]), txt(r[2]), txt(r[3]), txt(r[4]), r[5], r[6], r[7]]), 'SELECT created_at, line_id, name, cat, item, qty, amount, wallet FROM island_log');

// ===== 2. 同時（只跑新的）=====
console.log(''); Utilities.getUuid = realUuid;
clock.now += 3 * 864e5;
const till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i)))), won = rs => rs.filter(r => r.result === 'success');
const one = (sql, ...v) => Object.values(db.prepare(sql).get(...v))[0], money = p => one('SELECT money FROM players WHERE line_id = ?', p.line_id);
const save = p => { const r = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(p.line_id); return { ...r, data: JSON.parse(fullFromDb(r)), meta: JSON.parse(r.meta) }; };
const reset = async p => { db.prepare("DELETE FROM saves WHERE game = 'xiaodao' AND line_id = ?").run(p.line_id); db.prepare('DELETE FROM island_depot WHERE line_id = ?').run(p.line_id); db.prepare('DELETE FROM island_rooms WHERE line_id = ?').run(p.line_id); db.prepare('DELETE FROM island_layouts WHERE line_id = ?').run(p.line_id); db.prepare('UPDATE players SET money = 1000000 WHERE line_id = ?').run(p.line_id); };
const [host, ...guests] = people.slice(2), thieves = guests.filter(g => one("SELECT count(*) FROM perks WHERE line_id = ? AND perk = 'exkey'", g.line_id));
await reset(host);
let rs = await times(8, () => ({ type: 'islandLoad', session: host.session }));
ok('8 支手機同時第一次上島，只開一座', won(rs).length === 8 && one("SELECT count(*) FROM saves WHERE game = 'xiaodao' AND line_id = ?", host.line_id) === 1);
const f0 = R.FURN_KEYS.find(k => R.FURN[k].price > 100 && R.furnInfo(save(host).data, k).ok), price = R.FURN[f0].price;
rs = await times(8, () => ({ type: 'islandAct', session: host.session, rev: 0, acts: [{ t: 'buyf', k: f0, c: 0 }] }));
ok('同時買同一件 8 次，只買一次', won(rs).length === 1 && rs.filter(r => r.result === 'conflict').length === 7 && money(host) === 1000000 - price, `錢包 $${money(host)}`);
const logs = one('SELECT count(*) FROM island_log');
rs = [await till({ type: 'islandAct', session: host.session, rev: 1, acts: Array(40).fill({ t: 'buyf', k: f0, c: 0 }) })];
ok('一次買 40 件，帳本 40 筆', rs[0].results.length === 40 && one('SELECT count(*) FROM island_log') === logs + 40 && money(host) === 1000000 - 41 * price);
// 島主在忙，同時 6 個客人來蓋章（會寫島主的小日記）
const G = guests.slice(0, 6), diary0 = R.diary(save(host).data).length;
rs = await Promise.all([till({ type: 'islandAct', session: host.session, rev: 2, acts: [{ t: 'buyf', k: f0, c: 0 }] }), ...G.map((g, i) => till({ type: 'visitStamp', session: g.session, key: host.key, msg: '第' + i + '位' }))]);
{ const s = save(host), d = R.diary(s.data).slice(diary0), n = s.data.items.find(t => t.key === f0)?.qty, many = d.find(x => x[1] === 'guests'); ok('島主買東西的同時 6 個客人蓋章，都有記到', won(rs).length === 7 && n === 42 && d.filter(x => x[1] === 'guest').length + (many ? many[2] : 0) === 6, `家具 ${n} 件、小日記 ${d.filter(x => x[1] === 'guest').length} 位加「又來了 ${many?.[2]} 位」`); }
rs = await times(6, () => ({ type: 'visitStamp', session: guests[6].session, key: host.key, msg: '連按' }));
ok('同一個客人連按 6 次蓋章，只有一列', one('SELECT count(*) FROM visits WHERE host = ? AND guest = ? AND day = ?', host.key, guests[6].key, Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd')) === 1);
rs = await times(6, () => ({ type: 'visitLike', session: guests[6].session, key: host.key }));
ok('連按 6 次好想住，只算一次', won(rs).length === 1);
rs = await times(6, () => ({ type: 'cardSend', session: guests[0].session, key: host.key, design: 'boat', msg: '' }));
ok('連按 6 次寄明信片，只寄一張', won(rs).length === 1);
const others = people.filter(p => p !== guests[1]);
rs = await times(others.length, i => ({ type: 'cardSend', session: guests[1].session, key: others[i].key, design: 'boat', msg: '' }));
ok('同時寄給每個人，一天最多十張', won(rs).length === Math.min(10, others.length), `${others.length} 座島寄出 ${won(rs).length} 張`);
// 偷租：一座島一天三次、錢不會變多也不會變少
const settle = () => { const s = save(host); return s.meta.rent; };
clock.now += 11 * 3600e3;
db.prepare("UPDATE saves SET meta = json_set(meta, '$.rent.house.bank', 50000.0, '$.rent.house.at', ?) WHERE game = 'xiaodao' AND line_id = ?").run(clock.now, host.line_id);
const T = thieves.slice(0, 6), before = T.map(money), bank0 = settle().house.bank;
rs = await Promise.all(T.map(p => till({ type: 'islandSteal', session: p.session, key: host.key })));
{ const got = T.reduce((t, p, i) => t + money(p) - before[i], 0), left = settle().house.bank; ok(`${T.length} 個前夫同時來，只偷得到 3 次，金庫少的就是他們多的`, won(rs).length === 3 && Math.abs(bank0 - left - got) < 1e-6 && save(host).meta.stolen === got, `偷走 $${got}，金庫 $${bank0} → $${left}`); }
clock.now += 864e5;
db.prepare("UPDATE saves SET meta = json_set(meta, '$.rent.house.bank', 50000.0, '$.rent.house.at', ?) WHERE game = 'xiaodao' AND line_id = ?").run(clock.now, host.line_id);
{ const m0 = money(host), t0 = money(T[0]), rev = save(host).rev; rs = await Promise.all([till({ type: 'islandSteal', session: T[0].session, key: host.key }), till({ type: 'islandAct', session: host.session, rev, acts: [{ t: 'rent', k: 'house' }] })]);
  const sum = money(host) - m0 + money(T[0]) - t0 + settle().house.bank; ok('島主收租的同時前夫在偷，兩邊加起來剛好是金庫的錢', won(rs).length === 2 && Math.abs(sum - 50000) < 1e-6, `島主 $${money(host) - m0}、前夫 $${money(T[0]) - t0}、剩 $${settle().house.bank}`); }

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
