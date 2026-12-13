#!/usr/bin/env node
// 登入、暱稱、錢包同步的比對（2026-12-13）。會動到錢，所以除了比回應，最後連每個玩家存進去的每一欄都比。
//   cd worker && node tools/compare_wallet.mjs data/匯出檔.json data/import.sql [幾包，預設 4000]
// 1. 隨機：兩邊照同樣的順序收到一樣的請求（賺錢、花錢、花超過、功德、店面、壞掉的數字、重送、改暱稱、登入登出、新玩家）
// 2. 同時：只跑新後端，很多支手機同時送，一塊錢都不能少、重送不能多加、不能開出兩個帳號
// 亂數固定，每次跑的內容一樣。

import { clock, db, env, sheetsData, askOld, askNew, diff } from './harness.mjs';
import { run, loadPlayer } from '../src/d1/book.js';

let seed = 20261213;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };

// ===== 1. 隨機 =====
const N = Number(process.argv[4]) || 4000;
const pairs = db.prepare('SELECT session FROM sessions').all().map(r => [r.session, r.session]);   // [舊的通行證, 新的通行證]
const users = [...new Set(db.prepare('SELECT line_id, name FROM players').all().map(r => r.line_id))].map(sub => ({ sub, name: '玩家' + sub.slice(1, 4), picture: 'https://example.com/a.png' }));
const sent = new Map();   // 通行證 → 這支手機最近送過的包（重送用）
const KINDS = ['xitou', 'clean', 'farm', 'wifi', 'zaocan', 'ship', 'scratch', 'caishen', 'newkind'], OILS = ['caishen', 'taisui', 'wenchang', 'yuelao'];
const amount = () => pick([0, 1, int(1, 5000), int(1000, 2000000), int(1e6, 1e8)]);
function delta() {
  const d = { money: 0, spent: 0, earned: {}, gongde: {} };
  if (maybe(0.6)) { const k = pick(KINDS), a = amount(); d.money += a; d.earned[k] = { times: int(1, 3), total: a, best: a }; }
  if (maybe(0.4)) { const a = amount(); d.money -= a; d.spent += a; }                       // 常常花超過：兩邊都要停在 0
  if (maybe(0.15)) d.gongde = { donated: amount(), oil: int(-500, 500), lamps: int(0, 2), lit: int(0, 9000), oils: maybe(0.6) ? { [pick(OILS)]: int(-300, 300) } : {} };
  if (maybe(0.15)) d.shop = { lv: { [pick(['shampoo', 'chair', 'griddle', 'boat'])]: int(0, 10) }, spent: int(0, 50000) };
  if (maybe(0.01)) d.money = 1e12;                                                          // 頂到上限
  if (maybe(0.04)) Object.assign(d, pick([{ money: 1.5 }, { money: 'abc' }, { spent: -5 }, { earned: { 'BAD!': {} } }, { earned: [] }, { gongde: { oils: { 'X': 1 } } }, { shop: { lv: { a: 99 } } }, { money: 2e12 }]));   // 壞掉的要整包不收
  return d;
}
const NICKS = ['', '阿丼', '=SUM(A1)', '+886', '-1', '@home', "'單引號", '🦆🦆🦆🦆🦆🦆🦆', '一二三四五六七八九十一二三四', '  空白  ', '換\n行', null, 123], AVATARS = ['', 'julie', 'raccoon', 'nobody', 'ito', null];
const ignore = new Set(['session']), tally = {};
for (let i = 0; i < N; i++) {
  clock.now += 2500;   // 兩邊的「每小時最多幾次」都照常算，走快一點才不會一直撞到上限
  const p = maybe(0.02) ? ['ffffffff-0000-0000-0000-000000000000', 'ffffffff-0000-0000-0000-000000000000'] : pick(pairs), x = rnd();
  let label, a;
  if (x < 0.72) {
    let sid;
    if (maybe(0.03)) { label = '錢包（怪編號）'; sid = pick(['not-a-sid!', 'short', 'x'.repeat(41), {}, '有中文的編號呀']); } else if (maybe(0.9)) { label = '錢包'; sid = 'sid-' + i + '-' + int(1e6, 9e6); } else label = '錢包（沒編號）';
    a = { type: 'walletSync', delta: delta(), ...(sid && { sid }) };
    const box = sent.get(p[0]) || sent.set(p[0], []).get(p[0]);
    // 只重送最近 60 包內的：舊後端每人只記最近 40 個編號，隔更久的會重複加錢（新的全部記著，在下面另外測）
    while (box.length && i - box[0].i > 60) box.shift();
    if (box.length && maybe(0.5)) { label = '錢包（重送）'; a = pick(box).a; } else if (sid && label === '錢包') box.push({ i, a });
  } else if (x < 0.8) { label = '錢包（只讀）'; a = { type: 'walletSync', delta: {} }; } else if (x < 0.88) {
    label = '暱稱頭像'; a = { type: 'profile' }; if (maybe(0.6)) a.nick = pick(NICKS); if (maybe(0.5)) a.avatar = pick(AVATARS);
  } else if (x < 0.985) {
    label = '登入（舊玩家）'; let u = pick(users);
    if (maybe(0.15)) { label = '登入（新玩家）'; u = { sub: 'Unew' + i, name: pick(['=新人', '小新', '', '名字很長很長很長很長很長很長很長很長']), picture: pick(['https://a.b/c.png', 'http://x', undefined]) }; users.push(u); }
    if (maybe(0.05)) label = '登入（假 token）';
    const wallet = pick([undefined, { money: int(0, 99999), spent: int(0, 999), earned: { xitou: { times: 1, total: 9, best: 9 } }, gongde: { donated: 5, oil: 3 }, shop: { lv: { shampoo: int(1, 5) }, spent: 100 } }, { money: -5, spent: 'x' }]);
    a = { type: 'lineLogin', idToken: label.includes('假') ? 'fake-token' : JSON.stringify(u), ...(wallet && { wallet }) };
  } else { label = '登出'; a = { type: 'lineLogout' }; }
  const o = askOld({ ...a, session: p[0] }), n = await askNew({ ...a, session: p[1] }), d = diff(o, n, ignore), s = (tally[label] ||= { n: 0, bad: 0, err: 0, dup: 0 });
  s.n++; if (o.result !== 'success') s.err++; if (o.dup) s.dup++;
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 包 ${label} ${JSON.stringify(a).slice(0, 300)}`); d.slice(0, 5).forEach(t => console.log('    ' + t)); }
  if (o.session) { if (!n.session) fails.push('沒拿到通行證'); pairs.push([o.session, n.session]); }
  if (label === '登出') pairs.splice(pairs.indexOf(p), 1);
}
console.log('');
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad, `${s.n} 次${s.err ? `，其中 ${s.err} 次兩邊都不收` : ''}${s.dup ? `，${s.dup} 次認出是重送` : ''}${s.bad ? `，${s.bad} 次不一樣` : ''}`));

const J = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } }, num = v => Number(v) || 0;
const oldState = Object.fromEntries(sheetsData.Players.slice(1).map(r => [r[1], { name: String(r[2] ?? ''), picture: String(r[3] ?? ''), money: num(r[4]), spent: num(r[5]), earned: J(r[6], {}), updated: +r[7], gongde: J(r[8], {}), shop: J(r[9], {}), stock: J(r[11], {}), nick: String(r[12] ?? ''), avatar: String(r[13] ?? ''), coin: J(r[14], {}) }]));
const newState = {};
db.prepare('SELECT * FROM players').all().forEach(r => { newState[r.line_id] = { name: r.name, picture: r.picture, money: r.money, spent: r.spent, earned: {}, updated: r.updated_at, gongde: J(r.gongde), shop: J(r.shop), stock: J(r.stock), nick: r.nick, avatar: r.avatar, coin: J(r.coin) }; });
db.prepare('SELECT * FROM player_earned').all().forEach(r => { newState[r.line_id].earned[r.kind] = { times: r.times, total: r.total, best: r.best }; });
const sd = diff(oldState, newState);
ok('最後存進去的每個玩家、每一欄', !sd.length, `${Object.keys(newState).length} 個玩家，總共 $${Object.values(newState).reduce((t, p) => t + p.money, 0).toLocaleString()}`);
sd.slice(0, 12).forEach(x => console.log('    ' + x));

// ===== 2. 同時 =====
console.log('');
const me = db.prepare('SELECT line_id, session FROM sessions LIMIT 1').get();
const now = () => db.prepare('SELECT money, spent, rev FROM players WHERE line_id = ?').get(me.line_id);
const reset = money => db.prepare('UPDATE players SET money = ?, spent = 0 WHERE line_id = ?').run(money, me.line_id);
const send = (sid, money, earned) => askNew({ type: 'walletSync', session: me.session, sid, delta: { money, spent: money < 0 ? -money : 0, earned } });
// 網頁的規矩：沒成功就用同一個編號再送，送到成功為止
const sendTill = async (...a) => { for (let i = 1; ; i++) { const r = await send(...a); if (r.result === 'success') return { r, tries: i }; if (i > 50) throw new Error('一直送不進去：' + r.error); } };

reset(0); clock.now += 3600e3;
let before = now().rev, rs = await Promise.all(Array.from({ length: 40 }, (_, i) => sendTill('par-aaaa-' + i, 100 + i, { race: { times: 1, total: 100 + i, best: 100 + i } })));
let e = db.prepare("SELECT * FROM player_earned WHERE line_id = ? AND kind = 'race'").get(me.line_id);
ok('40 包同時送，一塊都沒少', now().money === 4780 && e.times === 40 && e.total === 4780 && e.best === 139 && now().rev === before + 40, `錢包 $${now().money}，最多重送 ${Math.max(...rs.map(x => x.tries)) - 1} 次`);

reset(0); clock.now += 3600e3;
rs = await Promise.all(Array.from({ length: 25 }, () => sendTill('same-sid-0001', 5000, {})));
ok('同一包同時送 25 次，只加一次', now().money === 5000, `錢包 $${now().money}，${rs.filter(x => x.r.dup).length} 次認出是重送`);

reset(0);
for (let i = 0; i < 60; i++) await sendTill('later-0000-' + i, 10, {});
const late = await sendTill('later-0000-0', 10, {});
ok('隔了 59 包才重送第一包，也認得出來', late.r.dup && now().money === 600, `錢包 $${now().money}（舊後端會變 $610）`);

const twins = await Promise.all(Array.from({ length: 8 }, () => askNew({ type: 'lineLogin', idToken: JSON.stringify({ sub: 'Utwins', name: '雙胞胎' }), wallet: { money: 777 } })));
ok('同一個新玩家 8 支手機同時登入，只開一個帳號', db.prepare("SELECT count(*) n FROM players WHERE line_id = 'Utwins'").get().n === 1 && twins.every(t => t.result === 'success' && t.player.money === 777) && twins.filter(t => t.player.isNew).length === 1 && new Set(twins.map(t => t.session)).size === 8);

// 寫到一半失敗：後面那句故意撞主鍵，前面加的錢也不能留下
reset(1000);
db.prepare('INSERT INTO sessions VALUES (?, ?, 0, 0)').run('dead-dead-dead-dead-dead', me.line_id);
const r = await run(env, () => loadPlayer(env, me.line_id), {}, R => { const s = R.playersSheet(); s.getRange(2, 5).setValue(999999); return { result: 'success' }; });
ok('正常寫得進去', r.result === 'success' && now().money === 999999);
reset(1000);
const half = await run(env, async () => { const c = await loadPlayer(env, me.line_id); c.sheets.Sessions.appendRow([new Date(), 'dead-dead-dead-dead-dead', me.line_id, new Date()]); return c; }, {}, R => { R.playersSheet().getRange(2, 5).setValue(999999); return { result: 'success' }; });
ok('中間有一句失敗，整包都不算', half.result === 'error' && now().money === 1000, `錢包還是 $${now().money}，回「${half.error}」`);
let threw = ''; try { await run(env, () => loadPlayer(env, me.line_id), {}, R => { R.playersSheet().getRange(2, 5).setValue(NaN); return {}; }); } catch (x) { threw = x.message; }
ok('算出來不是整數就不寫', /不是整數/.test(threw) && now().money === 1000);

console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
