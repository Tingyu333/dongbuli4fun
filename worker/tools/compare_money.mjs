#!/usr/bin/env node
// 領紅包、聚寶盆、保險的新舊比對（2026-12-13）。最後比每個玩家和這五張表存進去的每一欄。
//   cd worker && node tools/compare_money.mjs data/匯出檔.json data/import.sql [幾次，預設 4000]
// 開獎和保單編號用亂數：每一步兩邊用同一顆種子，所以開出來的要一樣。
import { clock, db, sheetsData, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { Utilities } from '../src/d1/host.js';

const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(27), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const realRandom = Math.random;
const dice = seed => { Math.random = gen(seed * 7919); const g = gen(seed * 104729); Utilities.getUuid = () => Array.from({ length: 32 }, () => Math.floor(g() * 16).toString(16)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); };
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };

// ===== 兩邊放一樣的東西：紅包、送的聚寶盆、聚寶盆道具 =====
const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all();
const T = clock.now, codes = [];
for (let i = 0; i < 40; i++) {
  const b = [new Date(T), 'TEST' + String.fromCharCode(65 + i % 26) + i, int(1, 100000), maybe(0.3) ? '辛苦了' : '', int(1, 12), maybe(0.15) ? 'closed' : 'open'];
  sheetsData.Bonuses.push(b); codes.push(b[1]);
  db.prepare('INSERT INTO bonuses (created_at, code, amount, note, max, status) VALUES (?, ?, ?, ?, ?, ?)').run(T, ...b.slice(1));
}
people.forEach((p, i) => {
  if (i % 2 === 0) {
    const expires = i % 4 ? T + 20 * 864e5 : null;
    sheetsData.Perks.push([new Date(T), 'test' + i, p.line_id, 'jubao', '', expires ? new Date(expires) : '', '', '']);
    db.prepare("INSERT INTO perks (created_at, id, line_id, perk, expires_at) VALUES (?, ?, ?, 'jubao', ?)").run(T, 'test' + i, p.line_id, expires);
  }
  if (i % 3 === 0) {
    sheetsData.JubaoGifts.push([new Date(T), p.line_id, 5, '', '']);
    db.prepare('INSERT INTO jubao_gifts (created_at, line_id, n) VALUES (?, ?, 5)').run(T, p.line_id);
  }
});

// ===== 1. 隨機 =====
const N = Number(process.argv[4]) || 4000, tally = {}, ids = {};
for (let i = 0; i < N; i++) {
  clock.now += int(60, 1800) * 1000;
  const p = pick(people), x = rnd(), session = maybe(0.03) ? pick(['', undefined, 'ffffffff-0000-0000-0000-000000000000']) : p.session, mine = ids[p.line_id] ||= ['Pnone'];
  let a;
  if (x < 0.3) a = { type: 'policyBuy', plan: maybe(0.03) ? 'd9' : pick(['d3', 'd5', 'd7']), amount: maybe(0.08) ? pick([9999, 1000001, 1.5, 'x', null, -1]) : int(10000, maybe(0.1) ? 1000000 : 60000) };
  else if (x < 0.5) a = { type: 'policyClaim', id: maybe(0.1) ? pick(mine) : mine[Math.min(mine.length - 1, int(1, 3))] };
  else if (x < 0.56) a = { type: 'policyCancel', id: pick(mine) };
  else if (x < 0.62) a = { type: 'policyList' };
  else if (x < 0.78) a = { type: 'jubaoDraw', gift: maybe(0.25) };
  else if (x < 0.82) a = { type: 'jubaoStatus' };
  else if (x < 0.96) a = { type: 'bonusClaim', code: maybe(0.05) ? pick(['', 'NOPE99', null]) : maybe(0.3) ? ' ' + pick(codes).toLowerCase() : pick(codes), device: maybe(0.03) ? 'short' : `phone-${int(1, 30)}-abc` };
  else a = { type: 'walletSync', sid: 'money-sid-' + i, delta: { money: int(-50000, 300000), earned: {}, gongde: {} } };
  if (session !== undefined) a.session = session;
  dice(i + 1); const o = askOld(a); dice(i + 1); const n = await askNew(a);
  const d = diff(o, n), s = (tally[a.type] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (o.result === 'success') s.yes++; else s.no++;
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 250)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  if (o.policies && session) ids[p.line_id] = ['Pnone', ...o.policies.filter(q => q.status === 'active').map(q => q.id), ...(o.policies.filter(q => q.status !== 'active').slice(0, 1).map(q => q.id))];
}
Math.random = realRandom;
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));
const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((t, p) => t + p.money, 0).toLocaleString()}`);
differ.slice(0, 10).forEach(x => console.log('    ' + x));
const t = v => (v instanceof Date ? +v : v === '' || v == null ? null : v);
const tables = {
  Policies: 'SELECT created_at, id, line_id, plan, amount, rate, start_at, end_at, status, closed_at, payout FROM policies ORDER BY rowid',
  Jubao: "SELECT created_at, day, line_id, prize, nullif(kind, '') FROM jubao ORDER BY id",
  JubaoGifts: "SELECT created_at, line_id, n, nullif(note, ''), nullif(key, '') FROM jubao_gifts ORDER BY id",
  BonusClaims: 'SELECT created_at, code, device FROM bonus_claims ORDER BY created_at, code, device',
  Bonuses: "SELECT created_at, code, amount, nullif(note, ''), max, status FROM bonuses ORDER BY rowid",
};
Object.entries(tables).forEach(([name, sql]) => {
  const n = db.prepare(sql).all().map(r => JSON.stringify(Object.values(r))).sort();
  const o = sheetsData[name].slice(1).map(r => JSON.stringify(Array.from({ length: JSON.parse(n[0]).length }, (_, i) => t(name === 'Jubao' && i === 1 && r[i] instanceof Date ? Utilities.formatDate(r[i], 'Asia/Taipei', 'yyyy-MM-dd') : r[i])))).sort();
  const off = o.findIndex((x, i) => x !== n[i]);
  ok('存進去的 ' + name, o.length === n.length && off < 0, `${n.length} 列`);
  if (off >= 0) console.log('    舊', o[off], '\n    新', n[off]);
});

// ===== 2. 同時 =====
console.log('');
clock.now += 2 * 864e5;
const a = people[0], money = id => db.prepare('SELECT money FROM players WHERE line_id = ?').get(id).money;
const reset = (id, m) => db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(m, id);
const till = async b => { for (let i = 0; i < 60; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i))));
const won = rs => rs.filter(r => r.result === 'success');

db.prepare("UPDATE policies SET status = 'surrendered', closed_at = 1, payout = 0 WHERE line_id = ? AND status = 'active'").run(a.line_id);
reset(a.line_id, 35000);
let rs = await times(12, () => ({ type: 'policyBuy', session: a.session, plan: 'd3', amount: 10000 }));
ok('$35,000 同時投保 12 張 $10,000，只成 3 張', won(rs).length === 3 && money(a.line_id) === 5000, `剩 $${money(a.line_id)}`);
const pid = won(rs)[0].id;
rs = await times(10, () => ({ type: 'policyCancel', session: a.session, id: pid }));
ok('同一張保單同時解約 10 次，只退一次', won(rs).length === 1 && money(a.line_id) === 5000 + won(rs)[0].payout, `退 $${won(rs)[0].payout}`);
clock.now += 4 * 864e5; reset(a.line_id, 0);
const pid2 = db.prepare("SELECT id FROM policies WHERE line_id = ? AND status = 'active'").get(a.line_id).id;
rs = await times(10, () => ({ type: 'policyClaim', session: a.session, id: pid2 }));
ok('同一張滿期金同時領 10 次，只領一次', won(rs).length === 1 && money(a.line_id) === 11000, `錢包 $${money(a.line_id)}`);

reset(a.line_id, 0);
rs = await times(10, () => ({ type: 'jubaoDraw', session: a.session }));
ok('聚寶盆同時刮 10 次，一天只有一張', won(rs).length === 1 && rs.filter(r => r.result === 'done').length === 9 && money(a.line_id) === won(rs)[0].prize, `開出 $${won(rs)[0].prize}`);
db.prepare('DELETE FROM jubao_gifts WHERE line_id = ?').run(a.line_id);
db.prepare('INSERT INTO jubao_gifts (created_at, line_id, n) VALUES (0, ?, 3)').run(a.line_id); reset(a.line_id, 0);
rs = await times(10, () => ({ type: 'jubaoDraw', session: a.session, gift: true }));
ok('送了 3 張同時刮 10 次，只刮到 3 張', won(rs).length === 3 && money(a.line_id) === won(rs).reduce((s, r) => s + r.prize, 0));

db.prepare("INSERT INTO bonuses (code, amount, max, created_at) VALUES ('RACE5', 700, 5, 0)").run();
people.forEach(p => reset(p.line_id, 0));
const total = () => people.reduce((s, p) => s + money(p.line_id), 0);
rs = await times(30, i => ({ type: 'bonusClaim', code: 'RACE5', device: `race-phone-${i}`, session: people[i % people.length].session }));
ok('30 支手機同時搶 5 份紅包，剛好 5 支領到', won(rs).length === 5 && total() === 3500 && rs.filter(r => r.result === 'empty').length === 25, `發出 $${total()}`);
db.prepare("INSERT INTO bonuses (code, amount, max, created_at) VALUES ('SAME1', 700, 50, 0)").run();
rs = await times(15, () => ({ type: 'bonusClaim', code: 'SAME1', device: 'same-phone-01', session: a.session }));
ok('同一支手機同時領 15 次，只領到一份', won(rs).length === 1 && total() === 4200);

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
