#!/usr/bin/env node
// 紅包・發的新舊比對（2026-12-15）。隨機發、搶、看、我的紅包，每一步兩邊回的要一樣；最後比每個玩家和兩張表存的每一欄。
// 再測過期退回（舊的靠「我的紅包」、新的靠排程，結果要一樣），後半是同時搶的測試。
//   cd worker && node tools/compare_hongbao.mjs data/匯出檔.json data/import.sql [幾次，預設 3000]
// 拼手氣用亂數：每一步兩邊用同一顆種子，所以每份分到的要一樣。
import { clock, db, env, sheetsData, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { hbExpireDue } from '../src/d1/hongbao.js';

const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(15), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const realRandom = Math.random;
const dice = seed => { Math.random = gen(seed * 7919); };
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };

const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all();
const codes = [], tally = {};
async function both(a, i) {
  dice(i + 1); const o = askOld(a); dice(i + 1); const n = await askNew(a);
  const d = diff(o, n), s = (tally[a.type] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (o.result === 'success') s.yes++; else s.no++;
  if (d.length && ++s.bad <= 3) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 200)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  return o;
}

// ===== 1. 隨機 =====
const N = Number(process.argv[4]) || 3000;
for (let i = 0; i < N; i++) {
  clock.now += int(30, 900) * 1000;
  const p = pick(people), x = rnd(), session = maybe(0.03) ? pick(['', undefined, 'ffffffff-0000-0000-0000-000000000000']) : p.session;
  let a;
  if (x < 0.25) {
    const n = maybe(0.05) ? pick([0, 101, 1.5, 'x', -3]) : int(1, maybe(0.2) ? 100 : 8);
    a = { type: 'hbSend', n, amount: maybe(0.06) ? pick([0, 3, 1e13, 'x', null, -100]) : int(Math.max(1, Number(n) || 1), maybe(0.1) ? 2000000 : 30000), note: maybe(0.3) ? pick(['恭喜發財', '=SUM(A1)', '  多\n行\t ', '很長'.repeat(30)]) : '' };
  } else if (x < 0.75) a = { type: 'hbGrab', code: maybe(0.05) ? pick(['', 'NOPE99', null]) : codes.length ? (maybe(0.2) ? ' ' + pick(codes).toLowerCase() : pick(codes.slice(-6))) : 'NOPE99' };
  else if (x < 0.88) a = { type: 'hbOpen', code: codes.length ? pick(codes) : 'NOPE99' };
  else a = { type: 'hbMine' };
  if (session !== undefined) a.session = session;
  const o = await both(a, i);
  if (a.type === 'hbSend' && o.result === 'success') codes.push(o.code);
}
Math.random = realRandom;
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));

const t = v => (v instanceof Date ? +v : v === '' || v == null ? null : v);
function same(label) {
  const { differ, list } = playersDiff();
  ok(label + '：每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((s, p) => s + p.money, 0).toLocaleString()}`);
  differ.slice(0, 8).forEach(x => console.log('    ' + x));
  const tables = {
    Hongbao: "SELECT created_at, code, sender, name, nullif(avatar, ''), nullif(picture, ''), amount, n, nullif(note, ''), left_amount, left_n, status, expires_at, refund, mode FROM hongbao ORDER BY rowid",
    HongbaoClaims: "SELECT created_at, code, line_id, name, nullif(avatar, ''), nullif(picture, ''), amount FROM hongbao_claims ORDER BY id",
  };
  Object.entries(tables).forEach(([name, sql]) => {
    const n = db.prepare(sql).all().map(r => JSON.stringify(Object.values(r))).sort();
    const o = (sheetsData[name] || [[]]).slice(1).map(r => JSON.stringify(Array.from({ length: n.length ? JSON.parse(n[0]).length : 0 }, (_, i) => t(r[i])))).sort();
    const off = o.findIndex((x, i) => x !== n[i]);
    ok(label + '：存進去的 ' + name, o.length === n.length && off < 0, `${n.length} 列`);
    if (off >= 0) console.log('    舊', o[off], '\n    新', n[off]);
  });
}
same('隨機');
const lb = { type: 'leaderboard' }, lo = askOld(lb), ln = await askNew(lb);
const spendOf = r => (r.players || []).map(p => [p.name, p.spend]);
ok('花錢・榜一樣（多了紅包）', !diff(spendOf(lo), spendOf(ln)).length && ln.players.some(p => p.spend.hongbao > 0), `${ln.players.filter(p => p.spend.hongbao > 0).length} 個人有發紅包`);

// ===== 2. 過期退回：舊的「我的紅包」退、新的排程退，結果要一樣 =====
clock.now += 25 * 3600e3;
const openNow = () => db.prepare("SELECT count(*) n FROM hongbao WHERE status = 'open' AND expires_at <= ?").get(clock.now).n;
const due = openNow();
for (let k = 0; k < 100 && openNow(); k++) await hbExpireDue(env, clock.now);
people.forEach(p => askOld({ type: 'hbMine', session: p.session }));
ok('過期沒搶完的全部退回', due > 0 && openNow() === 0, `${due} 包`);
same('退回後');
let i0 = N + 10;
for (const p of people) await both({ type: 'hbMine', session: p.session }, i0++);
ok('退回以後「我的紅包」兩邊一樣', !tally.hbMine.bad);

// ===== 3. 同時 =====
console.log('');
const money = id => db.prepare('SELECT money FROM players WHERE line_id = ?').get(id).money;
const reset = (id, m) => db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(m, id);
const till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i))));
const won = rs => rs.filter(r => r.result === 'success');
const [boss, ...rest] = people.slice(0, 7);
const total = () => people.reduce((s, p) => s + money(p.line_id), 0);

reset(boss.line_id, 100000);
let rs = await times(8, () => ({ type: 'hbSend', session: boss.session, amount: 30000, n: 3 }));
ok('$100,000 同時發 8 包 $30,000，只發得出 3 包', won(rs).length === 3 && money(boss.line_id) === 10000, `剩 $${money(boss.line_id)}`);

people.forEach(p => reset(p.line_id, 0)); reset(boss.line_id, 10000);
const before = total();
const r1 = await till({ type: 'hbSend', session: boss.session, amount: 10000, n: 4 });
rs = await times(rest.length * 3, i => ({ type: 'hbGrab', session: rest[i % rest.length].session, code: r1.code }));
const got = db.prepare('SELECT line_id, amount FROM hongbao_claims WHERE code = ?').all(r1.code), h1 = db.prepare('SELECT * FROM hongbao WHERE code = ?').get(r1.code);
ok(`${rest.length} 個人各同時搶 3 次、4 份的紅包，剛好 4 個人搶到`, won(rs).length === 4 && got.length === 4 && new Set(got.map(g => g.line_id)).size === 4, `${got.map(g => '$' + g.amount).join('、')}`);
ok('搶到的加起來剛好是總額，紅包搶完', got.reduce((s, g) => s + g.amount, 0) === 10000 && h1.left_amount === 0 && h1.left_n === 0 && h1.status === 'done' && got.every(g => g.amount >= 1));
ok('錢沒有變多也沒有變少', total() === before, `$${before} → $${total()}`);
rs = await times(5, () => ({ type: 'hbGrab', session: boss.session, code: r1.code }));
ok('自己搶自己的紅包都不行', rs.every(r => r.result === 'self'));

reset(boss.line_id, 9000);
const r2 = await till({ type: 'hbSend', session: boss.session, amount: 9000, n: 9 });
clock.now += 24 * 3600e3 + 1;
rs = await Promise.all([hbExpireDue(env, clock.now), ...rest.map(p => till({ type: 'hbGrab', session: p.session, code: r2.code }))]);
const h2 = db.prepare('SELECT * FROM hongbao WHERE code = ?').get(r2.code), got2 = db.prepare('SELECT sum(amount) s, count(*) n FROM hongbao_claims WHERE code = ?').get(r2.code);
ok('過期那一刻同時有人搶、排程在退：錢對得上', h2.status === 'back' && (got2.s || 0) + h2.refund === 9000 && rs.slice(1).every(r => r.result === 'expired'), `退回 $${h2.refund}、被搶 $${got2.s || 0}`);

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
