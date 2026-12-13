#!/usr/bin/env node
// 打工、魚缸、功德紀錄的新舊比對（2026-12-13）。每隔一陣子比整個排行榜，最後比存進去的每一筆、每一欄。
//   cd worker && node tools/compare_logs.mjs data/匯出檔.json data/import.sql [幾次，預設 3000]
// 1. 隨機：十一種紀錄、正常和亂填的欄位、重送、時間不對、沒登入、通行證不對、送太多次
// 2. 同時：只跑新後端，同一場同時送、兩支手機同時破紀錄、隔很多天才重送
import { clock, cache, db, sheetsData, askOld, askNew, diff } from './harness.mjs';
import { rulesWith } from '../src/d1/host.js';
import { workRow, WORK_GAMES, WORK_COLS } from '../src/d1/worklog.js';

const R = rulesWith();
let seed = 1213;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };

const TYPES = { washLog: ['Washes', 'WASH'], cleanLog: ['Cleans', 'CLEAN'], farmLog: ['Farms', 'FARM'], wifiLog: ['Wifis', 'WIFI'], zaocanLog: ['Zaocans', 'ZAOCAN'], dessertLog: ['Desserts', 'DESSERT'], stackLog: ['Stacks', 'STACK'], mineLog: ['Mines', 'MINE'], fishLog: ['Fishes', 'FISH'], shipLog: ['Ships', 'SHIP'], gongdeLog: ['Gongde', 'GONGDE'] };
const before = Object.fromEntries(Object.values(TYPES).map(([s]) => [s, sheetsData[s].length]));
const lastId = db.prepare('SELECT max(id) m FROM work_logs').get().m;
const sessions = db.prepare('SELECT session FROM sessions').all().map(r => r.session);

// ===== 1. 隨機 =====
const num = () => pick([0, 1, int(1, 20), int(1, 999), int(1000, 200000), int(1, 999) + 0.5]);
const odd = () => pick([-5, 1e9, 'abc', '', null, undefined, NaN, [], {}, true, '=1+1', '12', '+3', "'x"]);
const bag = keys => Object.fromEntries(keys.filter(() => maybe(0.5)).map(k => [k, maybe(0.05) ? odd() : int(0, 40)]));
const TEXT = { grade: () => pick(['S', 'A', 'B', 'C', '特優', '']), mode: () => pick(['normal', 'endless', 'endless', undefined, 'x']), who: () => pick(['茱莉鴨', '=HYPERLINK("x")', '蘋果鴨', '-鴨', '名'.repeat(40)]), style: () => pick(['bob', 'long', 'BAD']), guest: () => pick(['duck', 'cat', '9']), drama: () => pick(['追劇', '+1', '']), stage: () => '第三層', last: () => '字典', stuck: () => '', buff: () => 'lucky', events: () => pick(['storm,fog', 'BAD,fog', '']), pets: () => pick(['mole,julie', 'x,yaya', '']), force: () => '剛好', shape: () => 'heart', wish: () => pick(['發大財', '=1+1', '換\n行']), tier: () => '善信', lamp: () => pick(['guangming', 'BAD', undefined]), kind: () => pick(['donate', 'lamp', 'donate', 'lamp', 'x']), patMarks: () => 'oxo' };
const FLAG = new Set(['login', 'win', 'final', 'clear', 'all', 'boss', 'sank', 'perfect', 'idle_end', 'cat', 'dog', 'drip']);
function rec(type, at) {
  const [, H] = TYPES[type], r = {};
  R[H + '_HEADERS'].slice(4).forEach(k => { r[k] = maybe(0.03) ? odd() : TEXT[k] ? TEXT[k]() : FLAG.has(k) ? maybe(0.6) : num(); });
  r.at = maybe(0.03) ? pick(['亂寫', null, clock.now - 91 * 864e5, clock.now + 2 * 864e5]) : maybe(0.2) ? new Date(at).toISOString() : at;
  Object.assign(r, { shop: bag(['boat', 'lamp', 'magnet', 'BAD!']), haul: bag(R.MINE_HAUL || ['gold1', 'rock1', 'cat']), menu: bag(['egg', 'cake', 'zzz']), specials: bag(['duck', 'ito', 'zzz']), parts: bag(['squeeze', 'rub', 'scratch', 'style', 'pat', 'sort', 'wipe', 'bed', 'find', 'run']), pay: bag(['wage', 'tip', 'order', 'base', 'lost', 'star']), pokes: bag(['face', 'ear']), want: maybe(0.5) ? [int(0, 9), int(0, 9)] : undefined, order: maybe(0.3) ? { id: 'rush', done: maybe(0.5) } : undefined, wrong: maybe(0.3) ? ['襪子', '遙控器'] : undefined, found: maybe(0.5) ? ['sock'] : [], strokes: int(0, 50), rubMs: maybe(0.5) ? num() : null, lv: int(0, 11), tank: int(0, 5), run_len: int(0, 900) });
  return maybe(0.01) ? pick([null, 5, 'x', []]) : r;
}
const N = Number(process.argv[4]) || 3000;
// 一支手機每小時送不到 60 次的和「送太多次」的都要有：hot 那支很常送
const phones = Array.from({ length: 12 }, (_, i) => ({ device: `phone-${i}-abcdef`, sent: {} })), tally = {};
let boards = 0;
for (let i = 0; i < N; i++) {
  clock.now += 1500;
  const type = maybe(0.15) ? 'mineLog' : pick(Object.keys(TYPES)), ph = maybe(0.25) ? phones[0] : pick(phones), box = ph.sent[type] ||= [];
  let label = type, recs;
  while (box.length && box[0].i < i - 150) box.shift();   // 舊後端每支手機只記最近 80 場、6 小時，太久以前的另外測
  if (box.length && maybe(0.25)) { label = '重送'; recs = [...pick(box).recs, ...(maybe(0.3) ? [rec(type, clock.now - int(1, 1e6))] : [])]; } else {
    recs = Array.from({ length: maybe(0.8) ? 1 : int(2, 4) }, () => rec(type, clock.now - int(1, 1e6)));
    if (maybe(0.02)) recs = pick([[], null, 'x']); else box.push({ i, recs });
  }
  const input = { type, device: maybe(0.01) ? pick(['', 'short', null]) : ph.device, session: maybe(0.8) ? pick(sessions.slice(0, 12)) : pick(['', undefined, 'ffffffff-0000-0000-0000-000000000000']), recs };
  const o = askOld(JSON.parse(JSON.stringify(input))), n = await askNew(input), d = diff(o, n), s = (tally[label] ||= { n: 0, saved: 0, skip: 0, err: 0, bad: 0 });
  s.n++; s.saved += o.saved || 0; s.skip += o.skipped || 0; if (o.result !== 'success') s.err++;
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${label} ${JSON.stringify(input).slice(0, 300)}`); d.slice(0, 5).forEach(t => console.log('    ' + t)); }
  if (i % 100 === 99) {
    cache.forEach((_, k) => { if (/^board/.test(k)) cache.delete(k); });
    const bd = diff(askOld({ type: 'leaderboard' }), await askNew({ type: 'leaderboard' })).filter(x => !/^\.(at|now|updated)/.test(x));
    boards++;
    if (bd.length) { fails.push('排行榜'); console.log(`✗ 第 ${i} 次之後的排行榜`); bd.slice(0, 6).forEach(x => console.log('    ' + x)); }
  }
}
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad, `${s.n} 次，存了 ${s.saved} 場，跳過 ${s.skip} 場${s.err ? `，${s.err} 次兩邊都不收` : ''}`));
ok('排行榜', !fails.includes('排行榜'), `中途比了 ${boards} 次`);

const key = w => WORK_COLS.map(c => w[c]).join('\u0001');
const olds = Object.values(TYPES).flatMap(([s, H]) => sheetsData[s].slice(before[s]).map(r => key(workRow(WORK_GAMES[s], R[H + '_HEADERS'], r)))).sort();
const news = db.prepare('SELECT * FROM work_logs WHERE id > ?').all(lastId).map(key).sort();
const off = olds.findIndex((x, i) => x !== news[i]);
ok('存進去的每一筆、每一欄', olds.length === news.length && off < 0, `舊 ${olds.length} 筆，新 ${news.length} 筆`);
if (off >= 0) console.log('    舊', olds[off], '\n    新', news[off]);

// ===== 2. 同時 =====
console.log('');
clock.now += 2 * 3600e3;
const a = db.prepare('SELECT line_id, session FROM sessions LIMIT 1').get(), T = clock.now;
const best = g => JSON.parse(db.prepare('SELECT best FROM board_best WHERE game = ? AND line_id = ?').get(g, a.line_id)?.best || '{}');
const count = (g, d) => db.prepare('SELECT count(*) n FROM work_logs WHERE game = ? AND device = ?').get(g, d).n;
// 網頁的規矩：沒成功就原封不動再送
const send = async (type, device, recs) => { for (let i = 0; i < 50; i++) { const r = await askNew({ type, device, session: a.session, recs }); if (r.result === 'success') return r; if (!/在忙/.test(r.error)) throw new Error(r.error); } throw new Error('一直送不進去'); };
const win = at => ({ at, lv: 10, win: true, final: true, liang: 5, total: 100 });

let c0 = best('mine').clears || 0;
await Promise.all(Array.from({ length: 20 }, () => send('mineLog', 'par-same-0001', [win(T - 5)])));
ok('同一場同時送 20 次，只存一場、破關只加一次', count('mine', 'par-same-0001') === 1 && best('mine').clears === c0 + 1);
c0 = best('mine').clears;
await Promise.all(Array.from({ length: 20 }, (_, i) => send('mineLog', `par-diff-00${i}`, [win(T - 10 - i)])));
ok('20 支手機同時送不同場，破關次數一次都沒少', best('mine').clears === c0 + 20, `多了 ${best('mine').clears - c0} 次`);
db.prepare("DELETE FROM board_best WHERE game = 'stack' AND line_id = ?").run(a.line_id);   // 隨機那段可能已經到上限，從頭算
await Promise.all(Array.from({ length: 15 }, (_, i) => send('stackLog', `par-high-00${i}`, [{ at: T - i, layers: 900 + i, perfect: 1, total: 10, mode: 'endless' }])));
ok('15 支手機同時破紀錄，留下最高的', best('stack').far.n === 914, `${best('stack').far.n} 層`);
clock.now += 20 * 864e5;
const late = await send('mineLog', 'par-same-0001', [win(T - 5)]);
ok('隔 20 天才重送同一場，也認得出來', late.saved === 0 && late.skipped === 1 && count('mine', 'par-same-0001') === 1, '舊後端會存兩次');

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
