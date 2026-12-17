#!/usr/bin/env node
// 月榜、打工王稱號的測試（2026-12-17）。只跑新後端（舊後端沒有月榜）。
//   cd worker && node tools/test_month.mjs data/匯出檔.json data/import.sql [幾場，預設 800]
// 1. 月初抄底 → 一直打工（紀錄＋錢包）→ 月榜的錢、次數是「現在 − 月初」，最佳成績跟整個月重算（month_rebuild 用的）一樣
// 2. 總榜照舊跟舊後端一樣（沒人有稱號）
// 3. 換月：抄新的底、發打工王（同分都發）、上個月的榜跟換月前看到的一樣、再跑一次不會重發
import { clock, db, askOld, askNew, diff } from './harness.mjs';
import { rulesWith } from '../src/d1/host.js';
import { monthOf, shiftMonth, monthStart, monthRoll, monthBests, WORK_KINDS } from '../src/d1/month.js';
import { env } from './harness.mjs';

const R = rulesWith(), fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
let seed = 1217;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];

const M = monthOf(clock.now);
db.prepare(`UPDATE kv SET value = ? WHERE key = 'boardMonth'`).run(M);
// 月初的底＝現在的錢包（假裝現在是月初）
db.prepare(`INSERT INTO earned_base (month, line_id, kind, times, total) SELECT ?, line_id, kind, times, total FROM player_earned`).run(M);
const people = db.prepare('SELECT line_id, session FROM sessions').all();
const startEarned = db.prepare('SELECT line_id, kind, times, total FROM player_earned').all();

// ===== 0. 總榜照舊（還沒動資料前比）=====
const bd = diff(askOld({ type: 'leaderboard' }), await askNew({ type: 'leaderboard' })).filter(x => !/^\.(at|now|updated|refreshed)/.test(x));
ok('總榜跟舊後端一樣（還沒人有稱號）', !bd.length, bd.slice(0, 3).join(' / '));

// ===== 1. 打工一個月 =====
// 匯出檔裡這個月本來就有的打工紀錄先清掉（只清測試用的暫時資料庫）：這裡假裝現在是月初、月榜從零開始，留著的話重算會多算那幾場（2026-12-17）
db.prepare('DELETE FROM work_logs WHERE created_at >= ?').run(monthStart(M));
const TYPES = { washLog: 'WASH', cleanLog: 'CLEAN', farmLog: 'FARM', wifiLog: 'WIFI', zaocanLog: 'ZAOCAN', dessertLog: 'DESSERT', stackLog: 'STACK', shipLog: 'SHIP', mineLog: 'MINE', fishLog: 'FISH' };
const KIND = { washLog: 'xitou', cleanLog: 'clean', farmLog: 'farm', wifiLog: 'wifi', zaocanLog: 'zaocan', dessertLog: 'dessert', stackLog: 'stack', shipLog: 'ship', mineLog: 'mine', fishLog: 'fish' };
function rec(type, at) {
  const r = {};
  R[TYPES[type] + '_HEADERS'].slice(4).forEach(k => { r[k] = ['grade'].includes(k) ? pick(['S', 'A', 'B']) : k === 'mode' ? pick(['', 'endless']) : ['login', 'win', 'final', 'clear', 'all', 'boss', 'perfect'].includes(k) ? rnd() < 0.5 : int(0, 3000); });
  r.at = at; r.total = int(50, 9000);
  if (type === 'mineLog') Object.assign(r, { lv: int(1, 10), liang: int(0, 50) });
  if (type === 'fishLog') Object.assign(r, { tank: int(1, 4), len: int(600, 3000), lost: int(0, 9) });
  return r;
}
const N = Number(process.argv[4]) || 800;
const sumEarn = {};   // 錢包另外多賺的（不一定跟紀錄一樣多，月榜讀錢包）
for (let i = 0; i < N; i++) {
  clock.now += int(500, 4000);
  const type = pick(Object.keys(TYPES)), p = pick(people), r = await askNew({ type, device: 'dev-' + p.line_id.slice(-6), session: p.session, recs: [rec(type, clock.now - 1000)] });
  if (r.result !== 'success') { ok('送紀錄', false, JSON.stringify(r).slice(0, 200)); break; }
  // 錢包：直接改 player_earned（walletSync 另外有測），一半的場次錢包多賺一點
  const k = KIND[type], add = int(0, 5000);
  db.prepare(`INSERT INTO player_earned (line_id, kind, times, total, best) VALUES (?, ?, 1, ?, ?) ON CONFLICT (line_id, kind) DO UPDATE SET times = times + 1, total = total + excluded.total`).run(p.line_id, k, add, add);
  (sumEarn[p.line_id] ||= {})[k] = (sumEarn[p.line_id][k] || 0) + add;
}
// 也有月初以後才加入的人（沒有底）
const late = 'U' + 'z'.repeat(32);
db.prepare(`INSERT INTO players (line_id, name, picture, money, spent, created_at, updated_at) VALUES (?, '新來的', '', 0, 0, ?, ?)`).run(late, clock.now, clock.now);
db.prepare(`INSERT INTO player_earned (line_id, kind, times, total, best) VALUES (?, 'farm', 3, 77777, 50000)`).run(late);

// 最佳成績：一場一場合的（logs.js）＝整個月重算的（month_rebuild）
const logs = db.prepare(`SELECT * FROM work_logs WHERE created_at >= ? AND created_at < ? AND line_id != '' AND game != 'gongde'`).all(monthStart(M), monthStart(shiftMonth(M, 1)));
const re = monthBests(logs), live = db.prepare('SELECT game, line_id, best, top FROM board_month WHERE month = ?').all(M);
let same = live.length === Object.values(re.top).reduce((n, g) => n + Object.keys(g).length, 0);
for (const r of live) {
  const b = re.best[r.game]?.[r.line_id], t = re.top[r.game]?.[r.line_id];
  if (JSON.stringify(b ?? {}) !== r.best || t !== r.top) { if (same) console.log('    ', r.game, r.line_id.slice(-4), r.best, JSON.stringify(b), r.top, t); same = false; }
}
ok('月最佳成績：一場一場合的跟整個月重算的一樣', same, `${live.length} 筆，${logs.length} 場紀錄`);

// 月榜的錢、次數
const now = await askNew({ type: 'leaderboard', month: 'now' });
const base = {}; startEarned.forEach(r => { base[r.line_id + r.kind] = r; });
const cur = db.prepare('SELECT line_id, kind, times, total FROM player_earned').all();
const names = Object.fromEntries(db.prepare('SELECT line_id, coalesce(nullif(nick, \'\'), name) n FROM players').all().map(r => [r.line_id, r.n]));
let money = true, cnt = 0;
for (const r of cur) {
  if (!WORK_KINDS.includes(r.kind)) continue;
  const o = base[r.line_id + r.kind] || { times: 0, total: 0 }, want = r.total - o.total, wn = r.times - o.times;
  const p = now.players.find(x => x.name === names[r.line_id]), got = p?.[r.kind === 'xitou' ? 'xitou' : r.kind];
  if ((want || wn) && (!got || got.money !== want || got.n !== wn)) { if (money) console.log('    ', names[r.line_id], r.kind, want, wn, JSON.stringify(got)); money = false; }
  if (want) cnt++;
}
ok('月榜賺多少、做幾次＝現在 − 月初', money, `${cnt} 格`);
ok('月初以後才加入的人照算', now.players.some(p => p.name === '新來的' && p.farm.money === 77777 && p.farm.best === null), '菜園最高分讀這個月的紀錄，他沒送紀錄就是空的');
const farmTop = re.top.farm || {}, someone = Object.keys(farmTop)[0];
ok('菜園最高分＝這個月一輪最多', now.players.find(p => p.name === names[someone])?.farm.best === farmTop[someone]);
ok('月榜沒有花錢、公司、小島', now.players.every(p => p.spend === null && p.company === null && p.island === null));
ok('月榜寫哪個月', now.month === M && now.from === monthStart(M), now.month);
const prev0 = await askNew({ type: 'leaderboard', month: 'prev' });
ok('上個月沒有底：寫還沒有', prev0.none === true && !prev0.players.length);

// ===== 3. 換月 =====
// 換月前最後看到的月榜
clock.now = monthStart(shiftMonth(M, 1)) - 60e3;
const last = await askNew({ type: 'leaderboard', month: 'now' });
clock.now = monthStart(shiftMonth(M, 1)) + 3 * 60e3;
// 讓兩個人同分第一
const sums = {};
db.prepare(`SELECT line_id, kind, total FROM player_earned`).all().forEach(r => { if (WORK_KINDS.includes(r.kind)) sums[r.line_id] = (sums[r.line_id] || 0) + r.total - (base[r.line_id + r.kind]?.total || 0); });
const order = Object.entries(sums).sort((a, b) => b[1] - a[1]), [top1, s1] = order[0], [top2, s2] = order[1];
db.prepare(`UPDATE player_earned SET total = total + ? WHERE line_id = ? AND kind = 'farm'`).run(0, top2);
if (s1 !== s2) {
  const has = db.prepare(`SELECT 1 FROM player_earned WHERE line_id = ? AND kind = 'stack'`).get(top2);
  if (has) db.prepare(`UPDATE player_earned SET total = total + ? WHERE line_id = ? AND kind = 'stack'`).run(s1 - s2, top2);
  else db.prepare(`INSERT INTO player_earned (line_id, kind, times, total, best) VALUES (?, 'stack', 1, ?, 0)`).run(top2, s1 - s2);
}
// 換月前那一刻同分了，但換月前的「最後看到的榜」不含這筆：重抓一次
clock.now = monthStart(shiftMonth(M, 1)) - 30e3;
const last2 = await askNew({ type: 'leaderboard', month: 'now' });
clock.now = monthStart(shiftMonth(M, 1)) + 3 * 60e3;
const msg = await monthRoll(env, clock.now);
ok('換月那一輪排程', /打工王 2 位/.test(msg || ''), msg);
ok('再跑一次不會重做', (await monthRoll(env, clock.now + 300e3)) === null);
const t = db.prepare('SELECT line_id, month, amount FROM titles ORDER BY line_id').all();
ok('打工王：同分兩個都發、金額對', t.length === 2 && t.every(x => x.month === M && x.amount === s1) && t.map(x => x.line_id).sort().join() === [top1, top2].sort().join());
ok('新月份的底抄好了', db.prepare('SELECT count(*) n FROM earned_base WHERE month = ?').get(shiftMonth(M, 1)).n === db.prepare('SELECT count(*) n FROM player_earned').get().n);
const prev = await askNew({ type: 'leaderboard', month: 'prev' });
const strip = o => JSON.stringify({ ...o, at: 0, to: 0, now: 0, players: o.players.map(p => ({ ...p, title: undefined, me: false })) });
ok('上個月的榜＝換月前最後看到的', strip(prev) === strip(last2), `${prev.players.length} 人`);
ok('換月以後這個月從零開始', (await askNew({ type: 'leaderboard', month: 'now' })).players.length === 0);
const allB = await askNew({ type: 'leaderboard' });
const titled = allB.players.filter(p => p.title);
ok('總榜：打工王名字旁邊有稱號，其他人沒有', titled.length === 2 && titled.every(p => p.title.month === M && p.title.n === 1) && titled.map(p => p.name).sort().join() === [names[top1], names[top2]].sort().join());
const s1p = people.find(p => p.line_id === top1);
const mine = await askNew({ type: 'titles', session: s1p.session });
ok('會員中心：自己的稱號', mine.result === 'success' && mine.titles.length === 1 && mine.titles[0].month === M && mine.titles[0].amount === s1);
ok('沒登入看不到', (await askNew({ type: 'titles' })).result === 'unauthorized');

// 上個月沒有底的時候不發（例如漏了 12 月的底）
db.prepare('DELETE FROM titles').run();
db.prepare('DELETE FROM earned_base WHERE month = ?').run(M);
db.prepare(`UPDATE kv SET value = ? WHERE key = 'boardMonth'`).run(M);
await monthRoll(env, clock.now);
ok('上個月沒有底：不發稱號（不然會拿總數當這個月）', db.prepare('SELECT count(*) n FROM titles').get().n === 0);

console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
