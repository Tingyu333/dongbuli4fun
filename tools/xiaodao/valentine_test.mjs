#!/usr/bin/env node
// 情人節系列的規則測試（2026-12-25）：在專案根目錄跑 node tools/xiaodao/valentine_test.mjs
// 關著買不到、打開以後照檔期買；買、擺、換地板壁紙、收、賣、存檔整理；檔期過了、又關起來，買過的都還在。改了情人節的家具、檔期、shutSeason 都要跑。
import { createRequire } from 'node:module';
const X = createRequire(import.meta.url)('../../assets/xiaodao-rules.js'), J = v => JSON.stringify(v), copy = v => JSON.parse(J(v)); let bad = 0, n = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) { bad++; console.log('✗ ' + name + (more ? '：' + more : '')); } };
const tw = s => Date.parse(s + '+08:00'), at = s => X.setNow(tw(s)), IN = '2027-02-10T20:00:00', OUT = '2027-02-21T00:00:00';
const VK = X.FURN_KEYS.filter(k => X.FURN[k].season === 'valentine'), FL = X.FLOORS.map((f, i) => i).filter(i => X.FLOORS[i].season === 'valentine'), PA = X.PAPERS.map((f, i) => i).filter(i => X.PAPERS[i].season === 'valentine');
const act = (s, a, money = 1e9) => X.apply(s, a, money, () => 0.5);
X.setHouseMax(7);
ok('21 件家具、地板 27 28、壁紙 23 24（編號存在存檔裡，順序不能動）', VK.length === 21 && VK.every((k, i) => k === 'valentine' + (i + 1)) && J(FL) === '[27,28]' && J(PA) === '[23,24]');

// 一座蓋到「柒」的島
let S = X.clean(null); { let go = 1; while (go) { go = 0; for (let p = 0; p < X.world().P; p++) if (X.plotInfo(S, p).ok) { const r = act(S, { t: 'plot', p }, 1e12); if (r.ok) { S = r.state; go = 1; } } } }
for (let i = 0; i < 7; i++) { const r = act(S, { t: 'build', k: 'house' }, 1e12); if (r.ok) S = r.state; }
ok('測試用的家蓋到柒', X.level(S, 'house') === 7);

const WHY = /還沒開賣|情人節限定/;   // 要是因為沒開放、不是別的原因（例如房間代號打錯）
// ---- 關著 ----
const others = () => J([X.FURN_KEYS.filter(k => !VK.includes(k)).map(k => [k, X.furnInfo(S, k)]), X.FLOORS.map(f => f.closed || 0).slice(0, 27), X.PAPERS.map(f => f.closed || 0).slice(0, 23)]);
at(IN); const o0 = others(); X.shutSeason('valentine', true);
ok('關起來，其他家具、地板、壁紙一樣不受影響', others() === o0);
for (const d of ['2027-01-31T23:59:59', '2027-02-01T00:00:00', IN, '2027-02-20T23:59:59', OUT]) { at(d);
  const s0 = J(S); ok(`關著 ${d}：家具都買不到、寫還沒開賣`, VK.every(k => { const r = act(S, { t: 'buyf', k, c: 0 }); return !r.ok && X.furnInfo(S, k).why === '還沒開賣'; }));
  ok(`關著 ${d}：地板、壁紙買不到`, FL.every(i => WHY.test(act(S, { t: 'deco', room: 'main', floor: i }).err)) && PA.every(i => WHY.test(act(S, { t: 'deco', room: 'main', paper: i }).err))); ok(`關著 ${d}：存檔沒動`, J(S) === s0); }
at(IN); X.setHouseMax(10); X.setHouseMax(7); ok('換家的上限不會把它打開', VK.every(k => X.furnInfo(S, k).closed) && FL.every(i => X.FLOORS[i].closed) && PA.every(i => X.PAPERS[i].closed));

// ---- 打開 ----
X.shutSeason('valentine', false); ok('打開，其他一樣不受影響', others() === o0);
for (const [d, yes] of [['2027-01-31T23:59:59', 0], ['2027-02-01T00:00:00', 1], ['2027-02-20T23:59:59', 1], [OUT, 0], ['2028-02-01T00:00:00', 1]]) { at(d);
  ok(`打開 ${d}：${yes ? '買得到' : '買不到'}`, VK.every(k => act(S, { t: 'buyf', k, c: 0 }).ok === !!yes) && FL.every(i => act(S, { t: 'deco', room: 'main', floor: i }).ok === !!yes) && PA.every(i => act(S, { t: 'deco', room: 'main', paper: i }).ok === !!yes)); }
at(IN); let s = S; const rooms = q => X.floorsOf(q).flatMap(f => f.rooms);
const spot = (q, k, c) => { for (const r of rooms(q)) for (let y = -1; y < r.h; y++) for (let x = -1; x < r.w; x++) for (let rot = 0; rot < 4; rot++) { const w = act(q, { t: 'place', k, c, room: r.id, x, y, rot }); if (w.ok) return w.state; } return null; };
for (const k of VK) { const f = X.FURN[k]; ok(`${k} 錢不夠買不到`, !act(s, { t: 'buyf', k, c: 0 }, f.price - 1).ok);
  f.colors.forEach((c, i) => { const r = act(s, { t: 'buyf', k, c: i }, f.price); ok(`${k} ${c.n} 買得到、價錢對`, r.ok && r.cost === f.price); s = r.state; });
  const p = spot(s, k, 0); ok(`${k} 擺得下`, !!p); if (p) s = p; }
for (const [t, L] of [['floor', FL], ['paper', PA]]) for (const i of L) { const P = (t === 'floor' ? X.FLOORS : X.PAPERS)[i].p, r = act(s, { t: 'deco', room: 'main', [t]: i }, P); ok(`${t} ${i} 買得到、價錢對`, r.ok && r.cost === P); s = r.state; const r2 = act(s, { t: 'deco', room: 'bed', [t]: i }, 0); ok(`${t} ${i} 買過，別間不用錢`, r2.ok && r2.cost === 0); s = r2.state; }
const count = q => VK.map(k => q.items.filter(t => t.key === k).reduce((m, t) => m + (t.in === 'depot' ? t.qty : 1), 0)), had = count(s);
ok('存檔整理前後一樣', J(X.clean(copy(s))) === J(X.clean(X.clean(copy(s)))) && J(count(X.clean(copy(s)))) === J(had) && J(X.styleOf(X.clean(copy(s)), 'main')) === J({ floor: 28, paper: 24 }));

// ---- 檔期過了；然後又關起來 ----
for (const [name, shut, d] of [['檔期過了', false, OUT], ['夏天', false, '2027-07-01T12:00:00'], ['檔期內又關起來', true, IN], ['關著而且過季', true, '2027-07-01T12:00:00']]) {
  at(d); X.shutSeason('valentine', shut); let q = X.clean(copy(s));
  ok(`${name}：家具、地板、壁紙都還在`, J(count(q)) === J(had) && J(X.styleOf(q, 'main')) === J({ floor: 28, paper: 24 }) && J(q.items.filter(t => VK.includes(t.key))) === J(X.clean(copy(s)).items.filter(t => VK.includes(t.key))));
  ok(`${name}：買不到新的`, VK.every(k => !act(q, { t: 'buyf', k, c: 0 }).ok));
  const r = act(q, { t: 'deco', room: 'kitchen', floor: 27, }, 0); ok(`${name}：買過的地板換到廚房，不用錢`, r.ok && r.cost === 0);
  for (const k of VK) { const t = q.items.find(z => z.key === k && z.in !== 'depot'); let z = act(q, { t: 'stow', id: t.id }); ok(`${name}：${k} 收得起來`, z.ok); q = z.state; const b = spot(q, k, 0); ok(`${name}：${k} 再擺得回去`, !!b); q = b;
    const c = X.FURN[k].colors.length - 1; if (c) { const e = act(q, { t: 'sellf', k, c }); ok(`${name}：${k} 賣得掉、拿回一半`, e.ok && -e.cost === Math.floor(X.FURN[k].price / 2), J([e.ok, e.cost, e.err])); } } }
X.shutSeason('valentine', false);

// ---- 跟新春重疊 ----
at(IN); ok('2027/2/10：情人節、新春同時在賣', X.seasonOpen('valentine') && X.seasonOpen('cny')); X.shutSeason('valentine', true); ok('關情人節，新春照賣', X.FURN_KEYS.filter(k => X.FURN[k].season === 'cny' && X.FURN[k].zodiac == null).every(k => !X.FURN[k].closed));
X.setNow(null);
console.log(bad ? `\n${n} 項，${bad} 項沒過` : `${n} 項全過`); process.exit(bad ? 1 : 0);
