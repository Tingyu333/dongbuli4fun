#!/usr/bin/env node
// admin 後台「遊戲紀錄」（gaPlayLog，2026-12-17）的測試，只跑新後端：
//   cd worker && node tools/test_playlog.mjs data/匯出檔.json data/import.sql
// 隨機送幾百場打工，再用各種時間、遊戲、分頁去查，跟直接從資料表算的比：筆數、順序、每場賺多少、總和都要對；沒通行證、亂給代號要擋。
import { clock, db, askNew, env } from './harness.mjs';
import { rulesWith } from '../src/d1/host.js';

const R = rulesWith(), fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
let seed = 1217;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];

const TYPES = { washLog: 'WASH', cleanLog: 'CLEAN', farmLog: 'FARM', wifiLog: 'WIFI', zaocanLog: 'ZAOCAN', dessertLog: 'DESSERT', stackLog: 'STACK', shipLog: 'SHIP', mineLog: 'MINE', fishLog: 'FISH' };
function rec(type, at) {
  const r = {};
  R[TYPES[type] + '_HEADERS'].slice(4).forEach(k => { r[k] = k === 'grade' ? pick(['S', 'A', 'B']) : k === 'mode' ? pick(['', 'endless']) : ['login', 'win', 'final', 'clear', 'all', 'boss', 'perfect'].includes(k) ? rnd() < 0.5 : int(0, 3000); });
  r.at = at; r.total = int(50, 9000);
  if (type === 'washLog') r.pay = { wage: int(500, 3000), tip: int(0, 800), order: int(0, 500) };   // 坐洗的工資包在 pay 裡
  return r;
}
const people = db.prepare('SELECT line_id, session FROM sessions').all().slice(0, 4);
db.prepare('DELETE FROM work_logs').run();
const t0 = clock.now;
for (let i = 0; i < 500; i++) {
  clock.now += int(60e3, 3600e3);
  const type = pick(Object.keys(TYPES)), p = pick(people);
  const r = await askNew({ type, device: 'dev-' + p.line_id.slice(-6), session: p.session, recs: [rec(type, clock.now - 1000)] });
  if (r.result !== 'success') { ok('送紀錄', false, JSON.stringify(r).slice(0, 200)); break; }
}
env.GAME_ADMIN_PASSWORD = 'game-admin-test';
const { token } = await askNew({ type: 'gameAdminLogin', password: 'game-admin-test' });
const who = people[0], key = R.playerKey(who.line_id);

// 直接從資料表算一次（答案）
const SRC = Object.fromEntries(R.ECON_SOURCES.map(s => [s.sheet, s]));
const SHEET = { wash: 'Washes', clean: 'Cleans', farm: 'Farms', wifi: 'Wifis', zaocan: 'Zaocans', dessert: 'Desserts', stack: 'Stacks', ship: 'Ships', mine: 'Mines', fish: 'Fishes' };
const all = db.prepare("SELECT * FROM work_logs WHERE line_id = ? AND game != 'gongde' ORDER BY id DESC").all(who.line_id).map(w => {
  const d = JSON.parse(w.data || '{}'), s = SRC[SHEET[w.game]];
  return { id: w.id, game: w.game, got: w.created_at, money: Math.round(s.money ? s.money.reduce((a, c) => a + (Number(d[c]) || 0), 0) : w.total), sec: Math.round(s.dur === 'ms' ? w.ms / 1000 : (d.len ?? s.fallback)) };
});
async function check(name, q, want) {
  const got = [];
  let before = 0, r;
  do { r = await askNew({ type: 'gaPlayLog', token, key, limit: 37, ...q, before }); if (r.result !== 'success') break; got.push(...r.list); before = r.list.length ? r.list[r.list.length - 1].id : 0; } while (r.more);
  const same = r.result === 'success' && got.length === want.length && got.every((x, i) => x.id === want[i].id && x.money === want[i].money && x.sec === want[i].sec && x.game === want[i].game);
  const sumN = Object.values(r.sum || {}).reduce((a, x) => a + x.n, 0), sumM = Object.values(r.sum || {}).reduce((a, x) => a + x.money, 0);
  ok(name, same && sumN === want.length && sumM === want.reduce((a, x) => a + x.money, 0), `${got.length} 場、$${sumM.toLocaleString()}${same ? '' : `（應該 ${want.length} 場）`}`);
}
await check('全部、分頁接起來一筆不差', {}, all);
const mid = t0 + (clock.now - t0) / 2;
await check('時間篩選：前半', { from: t0, to: mid }, all.filter(x => x.got >= t0 && x.got < mid));
await check('時間篩選：後半', { from: mid }, all.filter(x => x.got >= mid));
await check('只看坐洗（錢是工資加小費）', { game: 'wash' }, all.filter(x => x.game === 'wash'));
await check('只看魚缸', { game: 'fish' }, all.filter(x => x.game === 'fish'));
await check('沒有紀錄的時間', { from: clock.now + 864e5 }, []);
ok('沒通行證擋掉', (await askNew({ type: 'gaPlayLog', key })).result === 'unauthorized');
ok('亂給代號擋掉', (await askNew({ type: 'gaPlayLog', token, key: 'zzz' })).result === 'error' && (await askNew({ type: 'gaPlayLog', token, key: '0123456789ab' })).error === '找不到這個玩家');
const one = await askNew({ type: 'gaPlayLog', token, key, limit: 1 });
ok('回的東西沒有 LINE 帳號', !JSON.stringify(one).includes(who.line_id) && one.name && one.names.wash === '坐洗・泡', one.name);
console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
