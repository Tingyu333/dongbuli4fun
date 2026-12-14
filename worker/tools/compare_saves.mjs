#!/usr/bin/env node
// 公司・開、功德・山的新舊比對（2026-12-14）。每個玩家兩支手機輪流玩（會拿舊版本來存），最後比每個玩家、每份存檔的每一欄。
//   cd worker && node tools/compare_saves.mjs data/匯出檔.json data/import.sql [幾次，預設 4000]　（SEED=數字 換一組亂數）
import { clock, cache, db, sheetsData, askOld, askNew, diff, playersDiff } from './harness.mjs';

const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(Number(process.env.SEED) || 27), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const fails = [], copy = x => JSON.parse(JSON.stringify(x));
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const STAGES = [[14.3, 3, 0], [21.8, 5, 20000], [33.8, 8, 350000], [43.5, 12, 1300000], [42.7, 20, 3300000]];   // 基本價、位子、搬家錢

// ===== 1. 隨機 =====
const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all();
const phones = people.flatMap(p => [0, 1].map(() => ({ ...p, save: null, rev: 0 })));
const fresh = () => ({ v: 1, stage: 0, acct: 0, jobsDone: 0, staff: [], board: [], jobs: [], done: [], ind: pick(['design', 'game', 'club', 'gang']), name: pick(['丼步喱接案', '=公司', "'引號社", '007', '二十七樓']), paid: 0 });
// 手機上玩了一下：賺錢、接案、搬家
function play(s, jobMs) {
  const [base, seats] = STAGES[s.stage], hour = base * 3.5 * 60 * seats;
  s.acct += maybe(0.04) ? int(1e6, 9e7) : Math.round(hour * rnd() * rnd() * 2);   // 偶爾亂改帳戶
  if (maybe(0.1)) s.acct -= int(0, 20000);
  if (maybe(0.6)) s.jobs.push({ id: 'j' + int(1, 1e9), c: { gross: maybe(0.05) ? pick([0, 'x', 1e12]) : int(100, Math.ceil(hour)), m: 60 }, start: clock.now - int(0, jobMs), end: clock.now + int(-jobMs / 4, jobMs), ...(maybe(0.1) ? { fin: 1 } : {}) });
  if (s.jobs.length > 6) s.jobs.shift();
  if (maybe(0.2)) s.staff.push({ id: 'p' + int(1, 1e6), n: pick(['小吳', '雅', '<i>']), lv: int(1, 9) });
  const up = STAGES[s.stage + 1];
  if (up && s.acct >= up[2] && maybe(0.5)) { s.acct -= up[2]; s.stage++; }
  if (maybe(0.02)) s.name = pick(['改名了', ' 有空白 ', 'A'.repeat(24)]);
  return s;
}
const broken = s => pick([null, 'x', [], { ...s, stage: 9 }, { ...s, stage: 1.5 }, { ...s, acct: 'x' }, { ...s, acct: 1e13 }, { ...s, name: '' }, { ...s, name: 'B'.repeat(25) }, { ...s, jobs: 1 }, { ...s, big: 'x'.repeat(46000) }]);
const N = Number(process.argv[4]) || 4000, tally = {}, why = {};
for (let i = 0; i < N; i++) {
  clock.now += maybe(0.03) ? int(1, 30) * 3600e3 : int(5, 900) * 1000;
  const ph = pick(phones), x = rnd(), session = maybe(0.02) ? pick(['', undefined, 'ffffffff-0000-0000-0000-000000000000']) : ph.session;
  let a;
  if (x < 0.1) a = { type: 'companyLoad' };
  else if (x < 0.7) {
    const s = play(copy(ph.save || fresh()), 4 * 3600e3), y = rnd(), rev = maybe(0.03) ? pick([0, ph.rev + 1, -1, 'x', null]) : ph.rev;
    const amount = maybe(0.05) ? pick([0, -5, 1.5, 'x', null]) : int(1, maybe(0.3) ? 900000 : 20000);
    a = { save: maybe(0.02) ? broken(s) : s, rev };
    if (y < 0.5) a.type = 'companySave';
    else if (y < 0.62) Object.assign(a, { type: 'companyInject', amount });
    else if (y < 0.74) Object.assign(a, { type: 'companyCashOut', amount });
    else if (y < 0.88) Object.assign(a, { type: 'companyPay', amount, what: 'hire' });
    else Object.assign(a, { type: 'companyOvertime', job: maybe(0.1) ? 'jnone' : s.jobs.length ? pick(s.jobs).id : '' });
  } else if (x < 0.76) a = { type: 'isleLoad' };
  else if (x < 0.84) a = { type: 'isleBuild', to: maybe(0.05) ? pick([0, 5, 'x', 2.4]) : int(1, 4) };
  else if (x < 0.92) a = { type: 'isleFair' };
  else if (x < 0.93) a = { type: 'leaderboard' };
  else a = { type: 'walletSync', sid: 'saves-sid-' + i, delta: { money: int(-50000, 400000), earned: {}, gongde: maybe(0.5) ? { donated: int(0, maybe(0.2) ? 900000 : 30000) } : {} } };
  if (session !== undefined) a.session = session;
  if (a.type === 'leaderboard') cache.forEach((_, k) => { if (/^board/.test(k)) cache.delete(k); });   // 舊後端會拿 10 分鐘內算好的榜，新的每次現算
  const o = askOld(copy(a)), n = await askNew(copy(a)), d = diff(o, n), s = (tally[a.type] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (o.result === 'success') s.yes++; else { s.no++; const e = `${a.type}：${(o.error || o.result).replace(/\d[\d,]*/g, '#')}`; why[e] = (why[e] || 0) + 1; }
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 200)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  if (/^company/.test(a.type) && 'save' in o && (o.result !== 'success' || maybe(0.97))) { ph.save = o.save; ph.rev = o.rev; }   // 偶爾當作回應沒收到
}
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));
if (process.env.VERBOSE) Object.entries(why).sort().forEach(([k, n]) => console.log(`    ${k} × ${n}`));
const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((t, p) => t + p.money, 0).toLocaleString()}`);
differ.slice(0, 10).forEach(x => console.log('    ' + x));
{
  const join = r => { const f = String(r[5] ?? ''); if (f[0] !== '~') return f; let t = f.slice(1, -1); for (let i = 10; i < 26 && r[i]; i++) t += r[i].slice(1, -1); return t; };
  const o = sheetsData.Saves.slice(1).filter(r => r[1]).map(r => JSON.stringify([+r[0], r[1], r[2], r[3], +r[4], join(r), r[6], String(r[7] ?? ''), r[8], r[9]])).sort();
  const n = db.prepare('SELECT created_at, line_id, game, rev, updated_at, data, meta, name, stage, earned FROM saves').all().map(r => JSON.stringify(Object.values(r))).sort(), off = o.findIndex((x, i) => x !== n[i]);
  ok('每一份存檔、每一欄', o.length === n.length && off < 0, `${n.length} 份`);
  if (off >= 0) for (const [k, v] of Object.entries(diff(JSON.parse(o[off]), JSON.parse(n[off] || '[]')))) console.log('    ', k, String(v).slice(0, 300));
}

// ===== 2. 同時 =====
console.log('');
clock.now += 2 * 864e5;
const till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i))));
const won = rs => rs.filter(r => r.result === 'success'), one = (sql, ...v) => Object.values(db.prepare(sql).get(...v))[0];
const me = people[0], session = me.session, money = () => one('SELECT money FROM players WHERE line_id = ?', me.line_id), set = m => db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(m, me.line_id);
const acct = () => JSON.parse(one("SELECT data FROM saves WHERE game = 'company' AND line_id = ?", me.line_id)).acct;
db.prepare("DELETE FROM saves WHERE line_id = ?").run(me.line_id); set(100000);
const s0 = { ...fresh(), name: '同時公司', ind: 'design' };
let rs = await times(8, i => ({ type: 'companySave', session, save: { ...s0, jobsDone: i }, rev: 0 }));
ok('8 支手機同時開公司，只開一家', won(rs).length === 1 && rs.filter(r => r.result === 'conflict').length === 7 && one("SELECT count(*) FROM saves WHERE game = 'company' AND line_id = ?", me.line_id) === 1);
let rev = 1;
rs = await times(8, () => ({ type: 'companyInject', session, save: s0, rev, amount: 10000 }));
ok('同時增資 8 次，錢只搬一次', won(rs).length === 1 && money() === 90000 && acct() === 10000, `錢包 $${money()}、公司 $${acct()}`);
rev = 2; let s = won(rs)[0].save;
rs = await times(8, () => ({ type: 'companyCashOut', session, save: s, rev, amount: 10000 }));
ok('同時轉進錢包 8 次，只轉一次', won(rs).length === 1 && money() === 100000 && acct() === 0, `錢包 $${money()}、公司 $${acct()}`);
rev = 3; s = won(rs)[0].save;
// 增資和別的遊戲同時動錢包
rs = await Promise.all([till({ type: 'companyPay', session, save: s, rev, amount: 60000, what: 'x' }), ...Array.from({ length: 6 }, (_, i) => till({ type: 'walletSync', session, sid: 'race-saves-' + i, delta: { money: 1000, earned: {}, gongde: {} } }))]);
ok('付錢的同時 6 包工資進來，一塊沒少', won(rs).length === 7 && money() === 46000, `錢包 $${money()}`);
rev = 4; s = rs[0].save;
// 一邊亂改帳戶（退回）、一邊正常存
const flags = () => JSON.parse(one("SELECT meta FROM saves WHERE game = 'company' AND line_id = ?", me.line_id)).flags;
rs = await Promise.all([...Array.from({ length: 5 }, () => till({ type: 'companySave', session, save: { ...s, acct: 9e7 }, rev })), till({ type: 'companySave', session, save: { ...s, jobsDone: 99 }, rev })]);
const rejected = rs.filter(r => r.result === 'rejected').length;
ok('亂改帳戶和正常存檔同時來，退回幾次就記幾次', won(rs).length === 1 && flags() === rejected && acct() === s.acct, `退回 ${rejected} 次、版本太舊 ${rs.filter(r => r.result === 'conflict').length} 次`);
db.prepare('UPDATE players SET gongde = ?, money = 0 WHERE line_id = ?').run(JSON.stringify({ donated: 1000000, oil: 0, lamps: 0, lit: 0, oils: {} }), me.line_id);
rs = await times(6, () => ({ type: 'isleBuild', session, to: 1 }));
ok('同時擴建 6 次，只蓋一階', won(rs).length === 1 && one("SELECT stage FROM saves WHERE game = 'gongdeyu' AND line_id = ?", me.line_id) === 1);
rs = await times(8, () => ({ type: 'isleFair', session }));
ok('同時辦 8 次廟會，一天只拿一次', won(rs).length === 1 && money() === 6666, `錢包 $${money()}`);

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
