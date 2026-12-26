#!/usr/bin/env node
// 尾牙系列的規則測試（2026-12-26）：在專案根目錄跑 node tools/xiaodao/weiya_test.mjs。關著買不到、檔期頭尾、買過過季還在、不影響別季
import { createRequire } from 'node:module';
const X = createRequire(import.meta.url)('../../assets/xiaodao-rules.js'), J = JSON.stringify, copy = v => JSON.parse(J(v)); let bad = 0, n = 0;
const ok = (m, c, e = '') => { n++; if (!c) { bad++; console.log('✗ ' + m + (e ? '：' + e : '')); } }, at = d => X.setNow(Date.parse(d + '+08:00')), W = X.FURN_KEYS.filter(k => X.FURN[k].season === 'weiya'), act = (s, a, m = 1e9) => X.apply(s, a, m, () => .5);
X.setHouseMax(7); let S = X.clean(null); for (let g = 1; g;) { g = 0; for (let p = 0; p < X.world().P; p++) if (X.plotInfo(S, p).ok) { const r = act(S, { t: 'plot', p }, 1e12); if (r.ok) { S = r.state; g = 1; } } } for (let i = 0; i < 7; i++) { const r = act(S, { t: 'build', k: 'house' }, 1e12); if (r.ok) S = r.state; }
ok('有尾牙家具、每件三色、有說明', W.length > 0 && W.every(k => X.FURN[k].colors.length === 3 && X.FURN[k].note));
const other = () => J(X.FURN_KEYS.filter(k => !W.includes(k)).map(k => X.furnInfo(S, k)));
at('2027-01-25T20:00:00'); const o0 = other(); X.shutSeason('weiya', true); ok('關著，別的不受影響', other() === o0); ok('關著，檔期內也買不到', W.every(k => X.furnInfo(S, k).why === '還沒開賣' && !act(S, { t: 'buyf', k, c: 0 }).ok));
X.shutSeason('weiya', false); for (const [d, y] of [['2027-01-09T23:59:59', 0], ['2027-01-10T00:00:00', 1], ['2027-01-31T23:59:59', 1], ['2027-02-01T00:00:00', 0], ['2028-01-15T12:00:00', 1]]) { at(d); ok(`打開 ${d} ${y ? '買得到' : '買不到'}`, W.every(k => act(S, { t: 'buyf', k, c: 0 }).ok === !!y)); }
at('2027-01-25T20:00:00'); let s = S; for (const k of W) { const f = X.FURN[k]; ok(k + ' 錢不夠買不到', !act(s, { t: 'buyf', k, c: 0 }, f.price - 1).ok); f.colors.forEach((_, c) => { const r = act(s, { t: 'buyf', k, c }, f.price); ok(k + ' 價錢對', r.ok && r.cost === f.price); s = r.state; });
  let p = null; for (const r of X.floorsOf(s).flatMap(q => q.rooms)) for (let y = -1; y < r.h && !p; y++) for (let x = -1; x < r.w && !p; x++) for (let rot = 0; rot < 4 && !p; rot++) { const q = act(s, { t: 'place', k, c: 0, room: r.id, x, y, rot }); if (q.ok) p = q.state; } ok(k + ' 擺得下', !!p); if (p) s = p; }
const cnt = q => J(W.map(k => q.items.filter(t => t.key === k).reduce((m, t) => m + (t.in === 'depot' ? t.qty : 1), 0))); at('2027-07-01T12:00:00'); for (const sh of [false, true]) { X.shutSeason('weiya', sh); const q = X.clean(copy(s)); ok('過季、關起來都還在', cnt(q) === cnt(s)); for (const k of W) ok(k + ' 過季賣得掉一半', -act(q, { t: 'sellf', k, c: 2 }).cost === Math.floor(X.FURN[k].price / 2)); }
at('2027-01-25T12:00:00'); X.shutSeason('weiya', false); ok('1/25 跟新春同時賣', X.seasonOpen('weiya') && X.seasonOpen('cny')); console.log(bad ? `${n} 項，${bad} 項沒過` : `${n} 項全過`); process.exit(bad ? 1 : 0);
