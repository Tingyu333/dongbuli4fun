#!/usr/bin/env node
// 股市、紀念幣、運動的新舊比對（2026-12-14）。時間會一直往前走好幾十天：補價格、出晚報、掛單成交、爆倉、停利、爬比分、派彩都會發生。
//   cd worker && node tools/compare_market.mjs data/匯出檔.json data/import.sql [幾次，預設 6000]
// 單號用亂數：每一步兩邊用同一顆種子，所以要一樣。
import { clock, db, sheetsData, web, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { Utilities, rulesWith } from '../src/d1/host.js';

const R = rulesWith();
const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(Number(process.env.SEED) || 514), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const realUuid = Utilities.getUuid;
// 同一步抽的前 7 個字都一樣（單號只用這 7 個字），第 8 個字每次不同：舊後端換快取版本號也會抽，次數跟新的不一樣，版本號又一定要換
const dice = seed => {
  const g = gen(seed * 104729), id = Array.from({ length: 32 }, () => Math.floor(g() * 16).toString(16)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
  let k = 0; Utilities.getUuid = () => id.slice(0, 7) + (k++ % 16).toString(16) + id.slice(8);
};
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };

// ===== 假的 TPVL 官網：賽程用匯出檔的，開賽兩小時後有比分；有的延賽、有的一直沒結果（三天後退錢）、有時候官網壞掉 =====
const SCORES = ['3:0', '3:1', '3:2', '2:3', '1:3', '0:3'];
let games = sheetsData.SportMatches.slice(1).map((m, i) => ({ id: String(m[0]), no: String(m[1]), start: +m[4], venue: m[5], home: m[6], away: m[7], fate: i % 11 === 3 ? 'postponed' : i % 11 === 7 ? 'scheduled' : 'final', score: SCORES[(i * 7) % 6] }));
// 除了真的賽程，每天再加兩場假的（也順便測「官網多了新的比賽」）
const clubs = [...new Set(games.map(g => g.home))];
for (let d = 1; d <= 250; d++) for (const h of [0, 3]) games.push({ id: String(90000 + d * 2 + (h ? 1 : 0)), no: String(100 + d), start: clock.now + d * 864e5 + h * 3600e3, venue: '頂樓', home: clubs[d % clubs.length], away: clubs[(d + 1) % clubs.length], fate: d % 9 === 4 ? 'cancelled' : d % 13 === 6 ? 'scheduled' : 'final', score: SCORES[(d * 5 + h) % 6] });
const twIso = t => new Date(t + 8 * 3600e3).toISOString().slice(0, 19) + '+08:00';
let broken = false;
web.tpvl = () => {
  if (broken) return { status: 503, html: '' };
  const rows = games.map(g => {
    const over = clock.now > g.start + 2.1 * 3600e3, st = over ? g.fate : 'scheduled', [h, a] = g.score.split(':'), f = { league_match_id: g.id, match_no: g.no, start_time: twIso(g.start), status: st, home_team: g.home, away_team: g.away, venue: g.venue, ...(st === 'final' ? { home_sets: h, away_sets: a } : {}) };
    return '{"className":"tp-mrow",' + Object.entries(f).map(([k, v]) => `"data-field":"${k}","data-value":"${v}"`).join(',') + '}';
  }).join(',');
  return { status: 200, html: `<script>self.__next_f.push(${JSON.stringify([1, '1:[' + rows + ']\n'])})</script>` };
};

console.warn = () => {};   // 官網壞掉的警告是故意的，不用印
const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all();
const setMoney = (id, m) => { sheetsData.Players.find(r => r[1] === id)[4] = m; db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(m, id); };
people.forEach((p, i) => setMoney(p.line_id, 3e6 + i));

// ===== 1. 隨機 =====
const N = Number(process.argv[4]) || 6000, tally = {}, seen = {}, kinds = {}, from = clock.now, hits = {};
const codes = R.STOCKS.map(s => s.code), keys = R.COINS.map(c => c.key);
let justQueued = null, quote = { stocks: [] }, board = { matches: [] }, coins = {};
for (let i = 0; i < N; i++) {
  const undo = justQueued && maybe(0.4) ? justQueued : null; justQueued = null;   // 剛排進去的委託，有時候馬上取消
  clock.now += int(20, undo ? 60 : maybe(0.02) ? 3 * 86400 : 2400) * 1000;
  if (maybe(0.01)) broken = !broken && maybe(0.5);
  const p = undo ? undo.p : pick(people), x = undo ? 2 : rnd(), me = seen[p.line_id] ||= { stock: {}, coin: {}, bets: [] }, now = clock.now;
  let a;
  if (undo) a = { type: 'stockCancel', id: undo.id };
  else if (x < 0.24) {
    const locked = quote.stocks.filter(s => s.state === 'up'), code = locked.length && maybe(0.4) ? pick(locked).code : maybe(0.02) ? '9999' : pick(codes);
    a = { type: 'stockTrade', code, side: 'buy', n: maybe(0.04) ? pick([0, -5, 1.5, 'x', 1000001]) : int(1, 4000), slot: R.stockSlotAt(now) - (maybe(0.05) ? 1 : 0) };
  } else if (x < 0.40) {
    const held = me.stock.hold || [], down = held.filter(h => quote.stocks.find(s => s.code === h.code)?.state === 'down'), h = down.length && maybe(0.7) ? pick(down) : held.length ? pick(held) : { code: pick(codes), n: 5 };
    a = { type: 'stockTrade', code: h.code, side: 'sell', n: maybe(0.5) ? Math.max(1, h.sellable ?? h.n) : int(1, h.n), slot: R.stockSlotAt(now) };
  } else if (x < 0.43) a = { type: 'stockCancel', id: maybe(0.8) && me.stock.orders?.length ? pick(me.stock.orders).id : 'Onone' };
  else if (x < 0.49) a = { type: 'stockMine' };
  else if (x < 0.51) a = { type: 'stockQuote' };
  else if (x < 0.57) a = { type: 'coinTrade', key: maybe(0.02) ? 'c9' : pick(keys), side: 'buy', amount: maybe(0.05) ? pick([9, 'x', 1e12]) : int(10, 200000), slot: R.coinSlot(now) - int(0, maybe(0.1) ? 9 : 2) };
  else if (x < 0.62) a = { type: 'coinTrade', key: me.coin.hold?.length ? pick(me.coin.hold).key : pick(keys), side: 'sell', frac: pick([1, 1, 0.5, 0.25, 0.33, 2]), slot: R.coinSlot(now) };
  else if (x < 0.70) a = { type: 'coinOpen', key: pick(keys), dir: maybe(0.02) ? 'side' : pick(['up', 'down']), lev: maybe(0.03) ? 3 : pick([2, 5, 10, 25, 50, 100]), margin: maybe(0.03) ? 50 : int(100, 50000), slot: R.coinSlot(now) };
  else if (x < 0.74) a = { type: 'coinClose', id: me.coin.pos?.length ? pick(me.coin.pos).id : 'Pnone' };
  else if (x < 0.77) a = { type: 'coinAdd', id: me.coin.pos?.length ? pick(me.coin.pos).id : 'Pnone', amount: int(5, 40000) };
  else if (x < 0.81) {
    const pos = maybe(0.6) && me.coin.pos?.length ? pick(me.coin.pos) : null, hold = me.coin.hold?.length ? pick(me.coin.hold) : { key: pick(keys) }, price = coins[(pos || hold).key] || 1;
    a = { type: 'coinSetTp', ...(pos ? { id: pos.id } : { key: hold.key }), tp: maybe(0.15) ? 0 : price * (pos?.dir === 'down' ? 1 - rnd() * 0.05 : 1 + rnd() * 0.05) * (maybe(0.1) ? 0.9 : 1) };
  } else if (x < 0.85) a = { type: 'coinMine' };
  else if (x < 0.86) a = { type: 'coinQuote' };
  else if (x < 0.94) { const open = board.matches.filter(m => m.open), m = open.length && maybe(0.9) ? pick(open) : pick(games), kind = maybe(0.02) ? 'nope' : pick(['win', 'score']); a = { type: 'sportBet', match: m.id, kind, pick: kind === 'win' ? pick(['home', 'away']) : pick(SCORES), amount: maybe(0.05) ? pick([99, 1e8, 'x']) : int(100, maybe(0.1) ? 4e6 : 80000) }; }
  else if (x < 0.97) a = { type: 'sportMine' };
  else if (x < 0.98) a = { type: 'sportQuote' };
  else a = { type: 'walletSync', sid: 'market-sid-' + i, delta: { money: int(0, 800000), earned: {}, gongde: {} } };
  if (!/Quote$/.test(a.type)) a.session = maybe(0.01) ? pick(['', 'ffffffff-0000-0000-0000-000000000000']) : p.session;
  dice(i + 1); const o = askOld(a); dice(i + 1); const n = await askNew(a);
  const d = diff(o, n), s = (tally[a.type] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (o.result === 'success') s.yes++; else { s.no++; const e = a.type + '：' + (o.error || o.result); kinds[e] = (kinds[e] || 0) + 1; }
  if (o.done === 'queued') justQueued = { p, id: o.mine.orders.at(-1).id };
  if (o.done && a.type === 'stockTrade') hits[o.done] = (hits[o.done] || 0) + 1;
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 250)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  if (o.mine && a.session === p.session) { if (a.type.startsWith('stock')) me.stock = o.mine; if (a.type.startsWith('coin')) me.coin = o.mine; }
  if (o.quote?.stocks || o.stocks) quote = o.quote || o;
  if (o.quote?.matches || o.matches) board = o.quote || o;
  (o.quote?.coins || o.coins || []).forEach(c => { coins[c.key] = c.price; });
}
Utilities.getUuid = realUuid;
console.log(`走了 ${((clock.now - from) / 864e5).toFixed(0)} 天`);
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));
if (process.env.VERBOSE) console.log(kinds);
const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((t, p) => t + p.money, 0).toLocaleString()}`);
differ.slice(0, 10).forEach(x => console.log('    ' + x));
const t = v => (v instanceof Date ? +v : v === '' || v == null ? null : v), S = v => (v == null ? null : String(v));
// 每張表：新的怎麼撈、舊的一列怎麼排成一樣（試算表的代號、比賽編號會是數字，這裡都當文字比）
const tables = {
  Trades: ['SELECT created_at, line_id, code, side, shares, price, amount, fee, pl, kind, money FROM stock_trades ORDER BY id', r => [t(r[0]), r[1], S(r[2]), ...r.slice(3, 11).map(t)]],
  CoinTrades: ["SELECT created_at, line_id, coin, kind, nullif(dir, ''), lev, units, price, amount, fee, pl, money FROM coin_trades ORDER BY id", r => Array.from({ length: 12 }, (_, i) => t(r[i]))],
  Bets: ["SELECT created_at, id, line_id, match_id, kind, pick, amount, status, payout, settled_at, nullif(result, '') FROM bets ORDER BY rowid", r => [t(r[0]), r[1], r[2], S(r[3]), r[4], r[5], r[6], r[7], r[8], t(r[9]), t(r[10])]],
  SportMatches: ["SELECT id, no, start_at, venue, home, away, status, home_sets, away_sets, updated_at, nullif(manual, '') FROM sport_matches ORDER BY rowid", r => [S(r[0]), S(r[1]), ...[4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => t(r[i]))]],
  News: ['SELECT day, published_at, code, claim, real, size, truth, title, source, reply, foot FROM news ORDER BY day, seq', r => [r[0], t(r[1]), S(r[2]), r[3], r[4], r[5], String(r[6]) === 'true' ? 1 : 0, ...r.slice(7, 11)]],
};
Object.entries(tables).forEach(([name, [sql, row]]) => {
  const n = db.prepare(sql).all().map(r => JSON.stringify(Object.values(r))), o = sheetsData[name].slice(1).filter(r => r.length).map(r => JSON.stringify(row(r)));
  if (name === 'News') { n.sort(); o.sort(); }
  const off = o.findIndex((x, i) => x !== n[i]);
  ok('存進去的 ' + name, o.length === n.length && off < 0, `${n.length} 列`);
  if (off >= 0 || o.length !== n.length) console.log('    舊', o.length, o[off], '\n    新', n.length, n[off]);
});
{
  const n = db.prepare('SELECT slot, prices FROM stock_prices ORDER BY slot').all(), o = sheetsData.Prices.slice(1);
  const bad = o.findIndex((r, i) => r[0] !== n[i]?.slot || codes.some((c, j) => Number(r[2 + j] || 0) !== Number(JSON.parse(n[i].prices)[c] || 0)));
  ok('存進去的 Prices', o.length === n.length && bad < 0, `${n.length} 格`);
  if (bad >= 0) console.log('    舊', o[bad], '\n    新', n[bad]);
}
const count = (sql, ...x) => db.prepare(sql).get(...x).n;
const did = {
  排隊的委託: hits.queued || 0, 委託成交: count("SELECT count(*) n FROM stock_trades WHERE kind = 'order' AND created_at > ?", from),
  爆倉: count("SELECT count(*) n FROM coin_trades WHERE kind = 'boom' AND created_at > ?", from), 停利: count("SELECT count(*) n FROM coin_trades WHERE kind IN ('tp', 'tpsell') AND created_at > ?", from),
  ...Object.fromEntries(['won', 'lost', 'refund'].map(s => ['注 ' + s, count('SELECT count(*) n FROM bets WHERE status = ? AND settled_at > ?', s, from)])),
};
ok('該發生的都有發生過', Object.values(did).every(x => x > 0), Object.entries(did).map(([k, v]) => k + ' ' + v).join('、'));

broken = false;
if (!fails.length) await import('./compare_market_race.mjs').then(m => m.default({ ok, people, R, games }));
console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
