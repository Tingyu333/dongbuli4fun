// 海邊（2026-12-26，開關 BEACH_ON）：從小島點進去的一段沙灘，畫在一張 canvas 上。不動錢、不存後端；釣到什麼只記在這支手機
//   場景 XiaodaoBeach.scene(env)：不動的先畫成底圖；paint(ctx, B, st) 畫一張（海浪、小人、狗、雨雪都在這裡）
//     env：{ tod 'day'|'dusk'|'night', season, weather 'sun'|'cloud'|'rain'|'fog'|'snow', snow 0～1 }；todOf(小時, 季節) 算白天、黃昏、晚上
//   釣魚 catchOf(ymd, n)：今天第 n 次（從 0 算）釣到什麼，用日期算好、同一天每個人都一樣，不是抽獎，也不給任何東西
//   小人的動作 ACT 掛在 xiaodao-avatar.js 的 pose() 上：seat 坐沙灘看海、fish 釣魚、skip 打水漂、shell 撿貝殼、brolly 撐傘
// 畫風照 docs/plans/jiayuan/README.md：硬邊、整數座標、光從左上、不用黑色描邊、紋理靠固定亂數的雜點
(function (root) {
  'use strict';
  const W = 332, H = 380, HZ = 150, SHORE = 242, TAU = Math.PI * 2;   // HZ 海平線、SHORE 平均的水邊；下面都是沙灘
  const PIER = { cx: 246, top: 184, bot: 282, w0: 14, w1: 27 }, SUN = 172;   // 棧橋（往海裡伸出去）、太陽落下的地方
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vn = (u, v) => { const a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), p = hash(a, b), q = hash(a, b + 1), r = p + (hash(a + 1, b) - p) * s, w = q + (hash(a + 1, b + 1) - q) * s; return r + (w - r) * t; };
  const memo = new Map(), hex = c => { let v = memo.get(c); if (!v) { v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); memo.set(c, v); } return v; };
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = a => `rgb(${a.map(v => Math.max(0, Math.min(255, Math.round(v)))).join(',')})`, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ramp = (L, t) => { t = clamp(t, 0, 1); for (let i = 1; i < L.length; i++) if (t <= L[i][0]) { const [a, p] = L[i - 1], [b, q] = L[i]; return lerp(hex(p), hex(q), (t - a) / (b - a || 1)); } return hex(L[L.length - 1][1]); };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // ---------- 今天的光 ----------
  const todOf = (h, season) => { const down = season === 'summer' ? 19 : 18; return h < 6 || h >= down ? 'night' : h >= 17 ? 'dusk' : 'day'; };
  const SKY = {
    day: [[0, '#5fb0d6'], [.5, '#8fcde2'], [.84, '#c8e7ea'], [1, '#eaf3e6']], dusk: [[0, '#4c4e8a'], [.32, '#86629a'], [.58, '#d47a7c'], [.8, '#f0a26a'], [1, '#fbd68c']], night: [[0, '#0f1634'], [.6, '#1b2750'], [1, '#33456f']],
    'day-': [[0, '#8fa6b1'], [.6, '#adbec3'], [1, '#c9d3d2']], 'dusk-': [[0, '#5b5d7c'], [.55, '#877a8c'], [1, '#c0a093']], 'night-': [[0, '#141a30'], [.6, '#222b43'], [1, '#36415a']] };
  const SEA = {
    day: [[0, '#2f8db4'], [.25, '#36a3c0'], [.55, '#55bfce'], [.82, '#86d7d6'], [1, '#aee8dd']], dusk: [[0, '#d98f74'], [.14, '#a2708c'], [.42, '#66659a'], [.75, '#7487ac'], [1, '#a99aae']], night: [[0, '#2c3f6a'], [.2, '#1b2c55'], [.6, '#1f3a63'], [1, '#3d6084']],
    'day-': [[0, '#71929d'], [.4, '#6f9ba5'], [.8, '#8bb3b5'], [1, '#a9c8c4']], 'dusk-': [[0, '#8c7a86'], [.4, '#66698a'], [1, '#8c93a4']], 'night-': [[0, '#26314c'], [.5, '#1c2946'], [1, '#37506c']] };
  const dull = e => e.weather === 'rain' || e.weather === 'cloud' || e.weather === 'fog' || e.weather === 'snow';
  // 東西的顏色照時間染一次：黃昏往橘紫、晚上往藍；陰天灰一點
  function tone(c, e) { let a = typeof c === 'string' ? hex(c) : c; const l = a[0] * .3 + a[1] * .59 + a[2] * .11; if (dull(e)) a = lerp(a, [l, l + 2, l + 6], e.tod === 'dusk' ? .3 : .24).map(v => v * .93);
    return e.tod === 'dusk' ? [a[0] * .97 + 10, a[1] * .83 + 6, a[2] * .74 + 18] : e.tod === 'night' ? lerp(a, [l, l, l], .25).map((v, i) => v * [.34, .4, .56][i] + [8, 13, 30][i]) : a; }

  // ---------- 一格一格的底稿 ----------
  function sheet(w, h, e) { const d = new Uint8ClampedArray(w * h * 4), T = new Map();
    const raw = (x, y, a, al = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; if (al >= 1 || !d[i + 3]) { d[i] = a[0]; d[i + 1] = a[1]; d[i + 2] = a[2]; d[i + 3] = al >= 1 ? 255 : al * 255; } else { for (let k = 0; k < 3; k++) d[i + k] += (a[k] - d[i + k]) * al; } };
    const P = (x, y, c, al) => { let q = T.get(c); if (!q) { q = tone(c, e); T.set(c, q); } raw(x, y, q, al); };
    const R = (x, y, a, b, c, al) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) P(x + i, y + j, c, al); };
    const line = (x0, y0, x1, y1, c, t = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) R(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t, 1, c); };
    const ell = (cx, cy, rx, ry, f, al) => { for (let y = Math.floor(-ry); y <= ry; y++) for (let x = Math.floor(-rx); x <= rx; x++) if ((x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 <= 1) { const c = typeof f === 'string' ? f : f(x, y); if (c) P(cx + x, cy + y, c, al); } };
    const at = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
    return { w, h, raw, P, R, line, ell, at, d, done() { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.putImageData(new ImageData(d, w, h), 0, 0); return c; } }; }

  const pierHalf = y => PIER.w0 + (PIER.w1 - PIER.w0) * (y - PIER.top) / (PIER.bot - PIER.top);
  const edgeX = x => SHORE + Math.round(3.4 * Math.sin(x / 37 + .6) + 1.8 * Math.sin(x / 15 + 2));   // 水邊的形狀

  // ---------- 不動的：天、遠方、海、沙灘、棧橋 ----------
  function scene(env) {
    const e = { tod: 'day', season: 'summer', weather: 'sun', snow: 0, ...env }, gray = dull(e), key = e.tod + (gray ? '-' : ''), night = e.tod === 'night', S = sheet(W, H, e), { raw, P, R, line, ell } = S;
    // 天
    const sky = y => ramp(SKY[key], y / HZ); for (let y = 0; y < HZ; y++) for (let x = 0; x < W; x++) { const j = (BAY[(y & 3) * 4 + (x & 3)] / 16 - .5) * 9; raw(x, y, sky(clamp(Math.round((y + j) / 5) * 5, 0, HZ))); }
    if (night && !gray) for (let k = 0; k < 120; k++) { const x = Math.floor(hash(k, 3) * W), y = Math.floor(hash(3, k) ** 1.3 * 128), b = hash(k, 9); raw(x, y, b > .85 ? [255, 248, 226] : [172, 186, 226], b > .5 ? 1 : .6); if (b > .95) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => raw(x + u, y + v, [150, 166, 214], .7)); }
    if (night && !gray) { const mx = 186, my = 100; for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) { const d = Math.hypot(x, y); if (d <= 7.4) raw(mx + x, my + y, hash(x + 40, y + 9) > .86 && d < 6 ? [226, 216, 186] : x + y > 6 ? [232, 222, 194] : [252, 246, 224]); else if (d < 13 && (x + y & 1)) raw(mx + x, my + y, [120, 136, 184], .26 * (1 - (d - 7) / 6)); } }
    if (e.tod === 'dusk' && !gray) { const sx = SUN, sy = HZ - 5; for (let y = -32; y <= 5; y++) for (let x = -44; x <= 44; x++) { const d = Math.hypot(x, y * 1.15); if (sy + y >= HZ) continue; if (d <= 11) raw(sx + x, sy + y, y > 1 ? [255, 206, 128] : [255, 236, 176]); else if (d < 42 && BAY[((y + 64) & 3) * 4 + ((x + 64) & 3)] / 16 < 1 - (d - 11) / 31) raw(sx + x, sy + y, [255, 220, 150], .34); } }
    // 雲：晴天幾朵、陰天一整排
    const cloud = (cx, cy, w0, seed) => { const hi = night ? (gray ? '#5a6a88' : '#4a5c88') : e.tod === 'dusk' ? (gray ? '#c9a79c' : '#ffd2a2') : gray ? '#dbe3e4' : '#ffffff', md = night ? '#3c4a6e' : e.tod === 'dusk' ? (gray ? '#a58a92' : '#d98a88') : gray ? '#c0ccd0' : '#e2eef0', lo = night ? '#2c3858' : e.tod === 'dusk' ? (gray ? '#7d7288' : '#9a6a96') : gray ? '#a0b0b7' : '#bcd3dc', px = (x, y, c) => raw(x, y, hex(c)); for (let k = 0; k < 6; k++) { const u = (k - 2.5) / 2.5, r = w0 * (.2 + hash(seed, k) * .14) * (1 - Math.abs(u) * .4), x0 = cx + u * w0 * .72, y0 = cy - r * .36; for (let y = -r; y <= 0; y++) for (let x = -r * 1.5; x <= r * 1.5; x++) if ((x / (r * 1.5)) ** 2 + (y / r) ** 2 <= 1 && y0 + y < HZ - 6) px(x0 + x, y0 + y, x / r + y / r * 1.4 < -1 ? hi : y > -r * .28 ? lo : md); } };
    if (e.weather === 'sun') [[52, 84, 24, 1], [318, 112, 20, 2], [128, 56, 15, 3], [286, 36, 26, 4]].forEach(q => cloud(...q)); else if (e.weather !== 'fog') for (let k = 0; k < 9; k++) cloud(8 + k * 44, 58 + hash(k, 5) * 54, 28 + hash(5, k) * 12, k + 11);
    // 遠方：一排樓，最高那棟是 27 樓。下雨、起霧看不清楚
    const far = e.weather === 'fog' ? .16 : e.weather === 'rain' || e.weather === 'snow' ? .5 : .9, hz = sky(HZ - 1), base = night ? [30, 42, 78] : e.tod === 'dusk' ? [122, 88, 128] : [126, 164, 184], bld = lerp(hz, base, far), lit = [255, 214, 130], BX = 112;
    { const hill = x => 3 + Math.round(3.2 * Math.sin(x / 19) + 2.4 * Math.sin(x / 7 + 1)); for (let x = 74; x < 214; x++) for (let y = 0; y < Math.max(1, hill(x) * Math.min(1, (x - 74) / 16, (214 - x) / 18)); y++) raw(x, HZ - 1 - y, lerp(hz, base, far * .7)); }
    [[-30, 6, 11], [-22, 8, 17], [-12, 6, 13], [-5, 5, 23], [15, 7, 20], [23, 9, 13], [33, 6, 18], [41, 8, 9], [51, 5, 14]].forEach(([u, w0, h0], n) => { for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) raw(BX + u + x, HZ - 1 - y, lerp(bld, hz, x < 1 ? .3 : x === w0 - 1 ? 0 : .12)); if (night && far > .3) for (let y = 3; y < h0 - 1; y += 3) for (let x = 1; x < w0 - 1; x += 2) if (hash(n * 9 + x, y) > .62) raw(BX + u + x, HZ - 1 - y, lit, .75 * far); });
    { const w0 = 12, h0 = 58, x0 = BX; for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) raw(x0 + x, HZ - 1 - y, x === 0 ? lerp(bld, hz, .42) : x > 8 ? lerp(bld, [20, 30, 60], .16) : bld); for (let y = 0; y < 27; y++) for (let x = 0; x < 4; x++) { const on = night && hash(x + 5, y * 3) > .6, yy = HZ - 3 - y * 2; raw(x0 + 2 + x * 2 + (x > 1 ? 1 : 0), yy, on ? lit : lerp(bld, night ? [12, 20, 46] : [255, 255, 255], night ? .4 : .24), on ? .8 * far + .1 : 1); }
      if (far > .3) { const y = HZ - 3 - 26 * 2; for (let x = 2; x < 10; x++) raw(x0 + x, y, night || e.tod === 'dusk' || gray ? [255, 226, 140] : [255, 246, 206]); raw(x0 + 1, y, lit, .5); raw(x0 + 10, y, lit, .5); }   // 27 樓那一層燈是亮的
      for (let y = 0; y < 7; y++) raw(x0 + 6, HZ - h0 - 1 - y, bld); }
    // 海
    const sea = y => ramp(SEA[key], (y - HZ) / (SHORE - HZ)); for (let y = HZ; y < SHORE + 16; y++) for (let x = 0; x < W; x++) { const j = (BAY[(y & 3) * 4 + (x & 3)] / 16 - .5) * (5 + (y - HZ) * .08); raw(x, y, sea(clamp(y + j, HZ, SHORE))); }
    for (let x = 0; x < W; x++) raw(x, HZ, lerp(sea(HZ), hz, .5));
    if (night && !gray) for (let y = HZ + 1; y < 232; y++) { const w0 = 3 + (y - HZ) * .12; for (let x = -w0; x <= w0; x++) if (hash(Math.floor(x / 3) + 77, y) > .55) raw(186 + x, y, [186, 200, 226], .34); }
    // 沙灘：兩種起伏加雜點；靠水邊那條是濕的
    const SD = ['#e6d3a3', '#dfc995', '#efe0b8', '#d8c18b'], WET = ['#c4ac7c', '#bba374', '#cbb587'];
    for (let y = SHORE - 8; y < H; y++) for (let x = 0; x < W; x++) { const g = y - edgeX(x); if (g < -1) continue; const v = vn(x / 26, y / 9) * .7 + vn(x / 7 + 40, y / 4) * .3 + (hash(x, y) - .5) * .42, wet = g < 9 + vn(x / 12, 4) * 5; P(x, y, wet ? WET[v > .62 ? 2 : v < .36 ? 1 : 0] : SD[v > .68 ? 2 : v > .42 ? 0 : v > .24 ? 1 : 3]); if (wet && g < 7 && (x + y & 1)) raw(x, y, sky(HZ - 12), .2); }
    if (e.snow > 0) for (let y = SHORE + 12; y < H; y++) for (let x = 0; x < W; x++) { const v = vn(x / 18 + 9, y / 8 + 3) * .75 + hash(x, y) * .12 + (y - SHORE - 24) / 420; if (v > .84 - e.snow * .52) P(x, y, vn(x / 18 + 8.8, y / 8 + 2.6) * .75 + hash(x, y) * .12 + (y - SHORE - 24) / 420 <= .84 - e.snow * .52 ? '#ffffff' : hash(x, y + 5) > .8 ? '#e2ebf2' : '#f3f6f8'); }
    // 沙灘上的小東西：貝殼、小石頭、漂流木
    [[34, 288, 1], [118, 276, 0], [196, 318, 2], [226, 282, 1], [92, 352, 0], [330, 306, 2], [170, 350, 1], [246, 346, 0]].forEach(([x, y, k]) => { P(x, y + 1, '#b89f72'); P(x + 1, y + 1, '#b89f72'); P(x + 2, y + 1, '#c4ac7c'); if (k === 0) { P(x, y, '#f7ece0'); P(x + 1, y, '#eec9b4'); P(x + 1, y - 1, '#fff8ee'); } else if (k === 1) { P(x, y, '#a9a196'); P(x + 1, y, '#8d867c'); P(x, y - 1, '#c4bdb2'); } else { P(x, y, '#f0d0c4'); P(x + 1, y - 1, '#f9e6da'); P(x + 2, y, '#d9a896'); P(x + 1, y, '#e8bcaa'); } });
    line(300, 338, 326, 333, '#8a6b4c', 1); line(300, 337, 326, 332, '#b3947a', 1); line(300, 336, 325, 331, '#cdb49a', 1); line(314, 333, 319, 326, '#b3947a', 1); R(299, 336, 2, 3, '#d9c3aa');
    plants(S, e); pier(S, e); if (night) lampLight(S);
    const c = S.done(); return { env: e, base: c, palm: palm(e), bench: bench(e), gray, night, sea, sky, hz, umb: parasol(e), mist: e.weather === 'fog' ? [0, 1].map(n => mist(n, night)) : null };
  }
  // 沙灘下緣的馬鞍藤：春天冒新葉、夏天開紫花、秋天換芒草、冬天剩枯藤
  function plants(S, e) { const { P, line } = S, s = e.season, G = { spring: ['#8fb35a', '#a9c878', '#6f9a45'], summer: ['#6f9a45', '#8fb35a', '#547c36'], autumn: ['#a89a58', '#c2b06a', '#857643'], winter: ['#8f7d5c', '#a8966f', '#72624a'] }[s];
    [[-6, 366, 84, 3], [226, 370, 112, 8]].forEach(([x0, y0, w, sd]) => { for (let k = 0; k < 3; k++) { let x = x0 + hash(k, sd) * w * .3, y = y0 + 10 - k * 6; for (let i = 0; i < w * .66; i++) { P(x, y, '#8a6f4a'); if (i % 9 === 4) { P(x + 1, y - 1, '#8a6f4a'); P(x + 2, y - 2, '#a08660'); } x += 1; y += Math.sin(i / 11 + k * 2) * .24; } }
      if (s === 'winter') return; for (let k = 0; k < (s === 'autumn' ? 20 : 34); k++) { const x = Math.round(x0 + hash(k, sd + 1) * w), y = Math.round(y0 + 12 - hash(sd + 1, k) * 20); [[0, 0, 1], [1, 0, 0], [3, 0, 0], [4, 0, 2], [0, 1, 0], [1, 1, 0], [2, 1, 2], [3, 1, 0], [4, 1, 2], [1, 2, 0], [2, 2, 2], [3, 2, 2]].forEach(([u, v, q]) => P(x + u, y + v, G[q]));
        if ((s === 'summer' && k % 5 === 0) || (s === 'spring' && k % 11 === 0)) [[1, -2, '#d9a4d0'], [2, -3, '#c07fbe'], [2, -2, '#f3d6ec'], [3, -2, '#a968ac'], [2, -1, '#b574b6']].forEach(([u, v, c]) => P(x + u, y + v, c)); } });
    if (s === 'autumn') [[8, 372, 1], [20, 376, 2], [30, 374, 3], [312, 374, 4], [324, 370, 5], [300, 378, 6]].forEach(([x, y, n]) => { const h = 34 + hash(n, 2) * 14; for (let k = 0; k < 4; k++) line(x, y, x + (k - 1.5) * 5, y - h * .55, '#9a9254'); line(x, y, x + 5, y - h, '#b3a566'); for (let i = 0; i < 15; i++) for (let u = 0; u < 3; u++) if (hash(i, u + n) > .22) P(x + 5 + u + i * .32, y - h - 5 + i, u ? '#eadfc8' : '#fbf5e6'); }); }
  // 小木棧橋：一片一片木板往海裡伸，兩邊木樁，最外面一根掛燈
  function pier(S, e) { const { P, R, raw } = S, B = ['#a87a50', '#b98a5c', '#9c6f47', '#b08255'];
    for (let y = PIER.top; y < SHORE + 5; y++) { const w = Math.round(pierHalf(y)); for (let u = 0; u < 7; u++) raw(PIER.cx + w + u, y + 4, [20, 40, 66], .2); }   // 水上的影子
    const cut = []; for (let y = PIER.top, n = 0; y < PIER.bot; n++) { const h = 3 + Math.round((y - PIER.top) / 34); for (let k = 0; k < h; k++) cut.push([n, k, h]); y += h; }   // 木板：遠的窄、近的寬
    for (let y = PIER.top; y < PIER.bot; y++) { const w = Math.round(pierHalf(y)), [n, r, h] = cut[y - PIER.top]; for (let x = -w; x <= w; x++) { const g = hash(Math.floor((x + 40) / 6) + n * 17, n), c = r === h - 1 ? '#8d6643' : r === 0 && g > .3 ? '#bd9368' : g > .9 ? '#9c6f47' : B[Math.floor(hash(n, 6) * 4)]; P(PIER.cx + x, y, x < -w + 2 ? '#d6ae82' : x > w - 2 ? '#74502f' : x === -w + 2 ? '#8d6643' : c); } if (r === 1) [-w + 4, w - 4].forEach(x => P(PIER.cx + x, y, '#6f4c30')); }
    const w0 = Math.round(PIER.w0);
    for (let x = -Math.round(PIER.w1); x <= PIER.w1; x++) for (let y = 0; y < 3; y++) if (hash(x + 50, y) > y * .34) P(PIER.cx + x, PIER.bot + y - 1, y === 0 ? '#c4ac7c' : '#cdb789');
    if (e.snow > .3) for (let y = PIER.top; y < PIER.bot; y++) { const w = Math.round(pierHalf(y)); for (let x = -w; x <= w; x++) if (vn((x + 60) / 7, y / 5) * .8 + hash(x + 60, y) * .2 > .86 - e.snow * .36 && Math.abs(x) > 4) P(PIER.cx + x, y, '#f3f6f8'); }
    [186, 210, 236, 264].forEach((y, n) => { const w = Math.round(pierHalf(y)); [-w - 2, w].forEach((x, k) => { if (k && !n) return; const b = y + (y < SHORE ? 11 : 4); for (let j = y - 6; j <= b; j++) { P(PIER.cx + x, j, '#c79a6c'); P(PIER.cx + x + 1, j, '#a5774c'); P(PIER.cx + x + 2, j, '#7a5434'); } R(PIER.cx + x, y - 7, 3, 1, e.snow > .3 ? '#ffffff' : '#dcb68a'); if (y < SHORE) for (let u = -2; u < 5; u++) P(PIER.cx + x + u, b + 1, '#f4fcfa', hash(u + 9, n) > .3 ? .85 : .3); }); });
    { const x = PIER.cx + w0 - 1, y = PIER.top + 1; for (let j = 0; j < 46; j++) { P(x, y - 36 + j, '#9a8a78'); P(x + 1, y - 36 + j, '#6f6256'); } for (let u = 0; u < 6; u++) P(x - u, y - 36, '#6f6256'); const lx = x - 6, ly = y - 34, on = e.tod !== 'day' || dull(e); R(lx - 1, ly - 1, 4, 1, '#5d5248'); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) on ? raw(lx - 1 + i, ly + j, i === 0 ? [255, 240, 184] : [255, 214, 124]) : P(lx - 1 + i, ly + j, i ? '#e9dfc6' : '#fbf5e2'); R(lx - 1, ly + 5, 4, 1, '#5d5248'); } }
  function lampLight(S) { const { raw, at } = S, lx = PIER.cx + 7, ly = PIER.top - 24; for (let y = -26; y < 62; y++) for (let x = -46; x <= 46; x++) { const X0 = lx + x, Y0 = ly + y, d = Math.hypot(x / 46, (y - 22) / 42); if (X0 < 0 || X0 >= W || d >= 1) continue; const a = at(X0, Y0), k = (1 - d) ** 1.3, on = Math.abs(X0 - PIER.cx) <= pierHalf(Y0) + 1 && Y0 >= PIER.top; if (Y0 < HZ) { if (Math.hypot(x, y - 2) < 13) raw(X0, Y0, [255, 206, 120], .22 * (1 - Math.hypot(x, y - 2) / 13)); continue; } raw(X0, Y0, on ? [Math.min(255, a[0] * 2.5 + 44), Math.min(255, a[1] * 2 + 24), a[2] * 1.15] : [255, 200, 116], on ? k * .95 : k * .16); } }
  // 歪的椰子樹：樹幹、樹冠分開，樹冠會動
  function palm(e) { const S = sheet(190, 226, e), { P, R } = S, pts = []; for (let i = 0; i <= 164; i++) { const t = i / 164, x = 30 + 62 * t * t + 8 * t, y = 218 - 160 * t + 6 * t * t; pts.push([x, y, 4.6 - 2.2 * t]); }
    pts.forEach(([x, y, r], i) => { for (let u = Math.round(-r); u <= Math.round(r); u++) P(x + u, y, i % 7 === 0 ? '#6a4c32' : u < -r * .3 ? '#b8926a' : u > r * .45 ? '#7a5a3a' : i % 7 === 1 ? '#a8825a' : '#987248'); }); [[20, 217], [25, 219], [38, 217], [33, 219], [42, 218]].forEach(([x, y]) => R(x, y, 3, 2, '#8f7048'));
    const top = [100, 64], crown = f => { const C = sheet(190, 226, e), L = [[-62, 20, 14], [-52, -8, 26], [-26, -30, 24], [14, -34, 22], [48, -14, 26], [62, 16, 18], [28, 34, 12], [-32, 36, 10]], G = ['#6f9a45', '#8fb35a', '#3d5f2c', '#547c36', '#b0cc74'];
      L.forEach(([dx, dy, up], n) => { const sw = (f - 1) * (1.6 + n % 3), N = 46; for (let i = 0; i <= N; i++) { const t = i / N, x = top[0] + dx * t + sw * t * t, y = top[1] + dy * t - Math.sin(t * Math.PI) * up + t * t * 9, len = Math.round((1 - Math.abs(t - .42) * 1.2) * 13); C.P(x, y, G[2]); C.P(x, y - 1, t < .6 ? G[4] : G[1]);
          for (let k = 1; k <= len; k++) { if ((i + n) % 3 === 0 && k > 2) continue; const a = Math.sign(dx) * k * .34; C.P(x + a, y + k, k > len - 2 ? G[2] : k < 3 ? G[1] : (i + k) % 4 === 0 ? G[3] : dy > 10 ? G[3] : G[0]); } if (e.snow > .3 && t < .8 && dy < 20) C.P(x, y - 2, '#ffffff'); } });
      [[-5, 5], [2, 7], [-2, 11]].forEach(([u, v]) => ['.555.', '53335', '43335', '43322', '.222.'].forEach((q, y) => [...q].forEach((ch, x) => { if (ch !== '.') C.P(top[0] + u + x - 2, top[1] + v + y - 2, { 5: '#b98d55', 4: '#a87c48', 3: '#8a643a', 2: '#644528' }[ch]); }))); return C.done(); };
    return { trunk: S.done(), crown: [crown(0), crown(1), crown(2)], x: 26, y: 124, foot: 342 }; }   // 樹根在 (56, 342)
  // 長椅：面向大海，我們看到的是椅背
  function bench(e) { const S = sheet(64, 34, e), { R, P } = S; R(6, 31, 54, 2, '#b89f72'); [6, 54].forEach(x => { R(x, 4, 4, 28, '#7c5230'); R(x, 4, 1, 28, '#a8764a'); }); [4, 10, 16].forEach((y, n) => { R(3, y, 58, 5, '#a8764a'); R(3, y, 58, 1, '#cf9d6c'); R(3, y + 4, 58, 1, '#7c5230'); for (let k = 0; k < 7; k++) R(8 + hash(k, n) * 44, y + 2, 5, 1, '#8f6038'); [[8, y + 2], [56, y + 2]].forEach(([a, b]) => P(a, b, '#e2c9a4')); }); R(4, 22, 56, 2, '#8f6038'); if (e.snow > .3) R(3, 2, 58, 2, '#ffffff'); return { c: S.done(), x: 118, y: 292, foot: 324 }; }
  // 一團一團的霧：邊緣用棋盤格散掉，不是一塊方的
  function mist(n, night) { const S = sheet(280, 50, { tod: 'day', weather: 'sun' }), c = night ? [112, 124, 152] : [240, 243, 240]; for (let y = 0; y < 50; y++) for (let x = 0; x < 280; x++) { const v = Math.sin(x / 280 * Math.PI) * Math.sin(y / 50 * Math.PI) * (.3 + vn(x / 30 + n * 9, y / 9 + n * 5) * .95) - .2, b = BAY[(y & 3) * 4 + (x & 3)] / 16; if (v > b * .5) S.raw(x, y, c); } return S.done(); }
  // 下雨天：棧橋最外面撐一把大傘，釣魚的人不會淋到
  function parasol(e) { const S = sheet(60, 74, e), { P, R } = S; R(29, 12, 2, 60, '#8a7a68'); R(29, 12, 1, 60, '#b5a591'); for (let y = 0; y < 17; y++) { const r = Math.sqrt(1 - ((16 - y) / 17) ** 2) * 28; for (let x = -Math.round(r); x <= Math.round(r); x++) { const s = Math.floor((x / (r || 1) + 1) * 3.5); P(30 + x, y + 2, y === 16 ? '#7fa3b8' : s % 2 ? (x > r * .4 ? '#d9d3c4' : '#f3eee2') : x > r * .4 ? '#5f8aa4' : x < -r * .4 ? '#9dc0d2' : '#7fa3b8'); } } R(29, 0, 2, 3, '#8a7a68'); return S.done(); }

  // ---------- 小人的動作（座標照 xiaodao-avatar.js 的 pose()：朝左的想，y 從肩膀算）----------
  const v2 = s => s.trim().split(/\s+/).map(q => q.split(',').map(Number)), side = (G, k, path, hand, to) => { const m = k === G.near ? 1 : -1; G.arm(k, path.map(([a, b, c, d]) => [a * m, b, c * m, d]), hand.map(([a, b]) => [a * m, b]), to && [to[0] * m, to[1]]); };
  const ACT = {
    // 坐在沙灘看海：背對我們，手撐在身後的沙上；裙子整片鋪在地上
    seat: G => { const { C, X, set, cells, key, plush, sh, H, T1, skin, SKINC, NONE, near, far } = G, S = 11, up = [], skirt = C.coat || plush ? 0 : C.skirt;
      cells.forEach(c => { if (/^(leg|shoe|boot)/.test(c.part) || c.part === 'tor' && c.y > T1 + (skirt ? 0 : C.hem || 0) || plush && c.y > 25) return; up.push(c); }); cells.clear();
      const ok = c => c && c !== SKINC && c !== NONE && /^#/.test(c), leg = C.leg && C.leg(1, 1, { ...G.info(3, 13, G.CX), sit: 1 }), base = plush ? C.c : C.coat ? C.c : skirt ? (ok(leg) ? leg : C.sc || C.c) : (ok(leg) ? leg : C.pc || C.c), w = skirt ? [5, 7, 8, 9, 9] : plush ? [7, 8, 8, 8, 7] : [5, 6, 7, 7, 6];
      for (let r = 0; r < 5; r++) for (let x = -w[r]; x <= w[r]; x++) set(X(x), 30 + r, 'leg', skirt && r > 1 && Math.abs(x) % 4 === 2 ? sh(base, -.18) : !skirt && r > 1 && x === 0 ? sh(base, -.25) : base);
      if (!skirt && !plush && !C.coat && (C.pants || 0) < .5) [-1, 1].forEach(m => { for (let r = 1; r < 4; r++) for (let u = 0; u < 3; u++) set(X(m * (6 + u)), 30 + r, 'leg', skin); });
      up.forEach(c => { const y = c.y + S; if (y > H - 1 || c.part === 'cape' && c.y > T1) return; cells.set(key(c.x, y), { ...c, y }); }); G.setD(S);
      [near, far].forEach(k => side(G, k, v2('4,0,1,0 5,1,1,0 5,2,1,0 6,3,1,0 6,4,1,0 7,5,1,0 7,6,1,0 8,7,1,0 8,8,1,0'), v2('8,9 9,9 9,10 10,10 8,10'), [9, 9])); },
    // 釣魚：f 0 等、1 拉起來（竿子彎）、2 舉高看釣到什麼。竿尖在 TIP
    fish: G => { const f = G.o.f | 0, up = f === 2, P1 = up ? v2('-4,0,-1,0 -5,0,0,1 -6,1,0,1 -7,0,0,1 -8,-1,0,1 -9,-2,0,1') : v2('-4,1,-1,0 -5,2,-1,0 -5,3,0,1 -6,3,0,1 -7,3,0,1 -8,3,0,1'); G.arm(G.far, P1, [], up ? [-9, -2] : [-8, 4]); G.arm(G.near, up ? v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0') : v2('4,0,1,0 4,1,1,0 4,2,1,0 3,3,0,1 2,4,0,1 1,4,0,1 0,4,0,1 -1,5,0,1 -2,5,0,1'), up ? v2('5,6 6,6 5,7') : [], up ? [6, 6] : [-3, 6]);
      const [hx, hy] = up ? [-10, -3] : [-9, 3], [tx, ty] = TIP[f] || TIP[0], n = 30; for (let i = 0; i <= n; i++) { const t = i / n, bend = f === 1 ? Math.sin(t * Math.PI) * -5 : Math.sin(t * Math.PI) * -1.4; G.glow(Math.round(hx + (tx - hx) * t), Math.round(hy + (ty - hy) * t + bend), t < .24 ? '#7c5230' : t < .6 ? '#a8764a' : '#c79a6c'); }
      for (let i = 1; i < 6; i++) G.glow(hx + (up ? Math.round(i * .4) : i), hy + (up ? i : Math.round(i * .4)), '#6a4426'); G.glow(hx + 1, hy + 2, '#8b8f9c'); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b]) => G.glow(hx + a - (up ? 0 : 1), hy + b, G.HANDC)); if (!up) [[0, 0], [1, 0], [0, 1]].forEach(([a, b]) => G.glow(hx + 5 + a, hy + 1 + b, G.sh(G.HANDC, -.1))); },
    // 丟石頭打水漂：背對我們。f 0 手往後拉、1 甩出去、2 手搭在額頭看跳了幾下
    skip: G => { const f = G.o.f | 0; if (f === 0) { side(G, G.near, v2('4,1,0,1 5,2,0,1 6,3,0,1 7,3,0,1 8,4,0,1 9,4,0,1 10,4,0,1'), v2('11,4 12,4 11,5 12,5'), [11, 5]); G.glow(13, 4, '#8d867c'); G.glow(13, 5, '#6f685f'); G.glow(14, 4, '#a9a196'); } else if (f === 1) side(G, G.far, v2('4,1,0,1 5,1,0,1 6,0,0,1 7,0,0,1 8,-1,0,1 9,-1,0,1 10,-2,0,1'), v2('11,-2 12,-2 11,-3 12,-3'), [11, -2]); else side(G, G.far, v2('4,0,1,0 5,-1,1,0 6,-2,1,0 7,-3,1,0 7,-4,1,0 6,-5,1,0'), v2('5,-6 6,-6 5,-7 6,-7'), [6, -6]); },
    // 撿貝殼：f 0 蹲下去撿、1 拿起來看
    shell: G => { G.kneel(); if (!(G.o.f | 0)) { side(G, G.far, v2('4,1,1,0 5,2,1,0 5,3,1,0 6,4,1,0 6,5,1,0 7,6,1,0 7,7,1,0 8,8,1,0'), v2('8,9 9,9 8,10 9,10'), [8, 9]); return; } side(G, G.far, v2('4,1,1,0 5,2,1,0 5,3,0,1 6,3,0,1 7,2,1,0 7,1,1,0'), v2('7,0 8,0 7,-1 8,-1'), [8, 0]); [[0, 0, '#f7ece0'], [1, 0, '#eec9b4'], [2, 0, '#d9a896'], [0, -1, '#fff8ee'], [1, -1, '#f7ddd0'], [2, -1, '#eec9b4'], [1, -2, '#fff8ee'], [-1, 0, '#8f5a4a'], [3, 0, '#8f5a4a'], [0, 1, '#8f5a4a'], [1, 1, '#8f5a4a'], [2, 1, '#8f5a4a']].forEach(([a, b, c]) => G.glow(-10 + a, -2 + b, c)); },
    // 撐傘：走路、站著都可以
    brolly: G => { side(G, G.far, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,0,1 5,3,0,1'), [], [6, 3]); const hx = -6, col = UMB[(G.who.acc && G.who.acc.hand && G.who.acc.hand[0] === 'um1' && G.who.acc.hand[1]) | 0], sh = G.sh; for (let y = 2; y > -20; y--) G.glow(hx, y, y > 0 ? '#8a5636' : '#8b8f9c'); G.glow(hx, 3, '#8a5636'); G.glow(hx + 1, 4, '#8a5636');
      for (let r = 0; r < 9; r++) { const w = [3, 7, 9, 11, 12, 13, 14, 14, 14][r]; for (let x = -w; x <= w; x++) { if (r === 8 && (x + 14) % 7 < 2) continue; const q = Math.abs((x + 14) % 7) === 0; G.glow(hx + 4 + x, -26 + r, r === 0 || x === -w ? sh(col, .34) : r === 8 || x === w ? sh(col, -.34) : q ? sh(col, -.2) : x < -w * .3 ? sh(col, .14) : x > w * .45 ? sh(col, -.16) : col); } } G.glow(hx + 4, -27, '#c5c8d0'); G.glow(hx + 4, -28, '#c5c8d0'); [[0, 2], [-1, 2], [0, 1], [-1, 1]].forEach(([a, b]) => G.glow(hx + a, b, G.HANDC)); },
  };
  const TIP = [[-31, -15], [-28, -8], [-24, -29]], UMB = ['#3f5a8a', '#a9bcc8', '#c8a23c'];   // 竿尖，跟動作同一套座標（肩膀那排是 0）；換成腳底：y - 23

  // ---------- 會動的 ----------
  // 海浪：一波大約七秒，上來快、退下去慢。回這一刻水邊比平均往下幾顆
  const surge = t => { const p = (t / 7) % 1; return p < .38 ? -4 + 13 * Math.sin(p / .38 * Math.PI / 2) : 9 - 13 * ((p - .38) / .62) ** 1.3; };
  function person(ctx, B, a, o) {   // a：{ who, wear, x, y, act, f, dir, step, sit }；畫在 (x, y) 腳底
    const A = root.XiaodaoAvatar, px = A.pixels(a.who, a.wear, { dir: a.dir | 0, step: a.step | 0, ...(a.sit ? { sit: true } : {}), ...(a.act ? { act: a.act, f: a.f | 0 } : {}) }); dots(ctx, B, px, a.x, a.y, o); }
  function dots(ctx, B, px, x, y, o = {}) { const e = B.env, lamp = B.night ? clamp(1 - Math.hypot((x - PIER.cx - 6) / 60, (y - PIER.top - 6) / 64), 0, 1) : 0; if (o.shadow !== 0) { ctx.fillStyle = B.night ? 'rgba(6,10,30,.34)' : 'rgba(60,44,30,.24)'; const w = o.shadow || 7; for (let v = -1; v <= 1; v++) ctx.fillRect(Math.round(x) - w + Math.abs(v) * 2 + 2, Math.round(y) + v, w * 2 + 1 - Math.abs(v) * 4, 1); }
    px.forEach(([a, b, c, g]) => { let q = hex(c); if (!g) { const T = e.tod === 'dusk' ? [q[0] * .98 + 8, q[1] * .86 + 5, q[2] * .86 + 14] : e.tod === 'night' ? lerp(q.map((v, i) => v * [.5, .56, .72][i] + [8, 12, 26][i]), [q[0] * 1.02, q[1] * .92, q[2] * .74], lamp * .8) : q; q = B.gray && !B.night ? T.map(v => v * .95) : T; } ctx.fillStyle = c.length > 7 ? c : css(q); ctx.fillRect(Math.round(x) + a, Math.round(y) + b, 1, 1); }); }
  function paint(ctx, B, st) {   // st：{ t 秒, still 不要動, me, dog, fish: { x, y, dip }, stone: { x, y, p }, prints: [[x, y, 左右, 淡]] }；ctx 已經放大好，座標是場景的
    const e = B.env, t = st.still ? 2.1 : st.t, night = B.night, F = (x, y, w, h, c, al) => { if (al != null) ctx.globalAlpha = al; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); ctx.globalAlpha = 1; };
    ctx.drawImage(B.base, 0, 0);
    // 海面的小波紋：越近越長，一亮一暗
    const li = css(tone(e.tod === 'dusk' ? '#ffd9a8' : '#dff6f4', e)), dk = css(lerp(B.sea(SHORE - 40), [20, 40, 80], .3)); for (let k = 0; k < 120; k++) { const y = HZ + 3 + Math.floor((k / 120) ** 1.25 * 84), n = 2 + Math.floor((y - HZ) / 12 + hash(k, 2) * 4), x = ((hash(k, 7) * (W + 40) + t * (1.2 + hash(k, 5) * 1.6) * (k % 2 ? 1 : -.6)) % (W + 40) + W + 40) % (W + 40) - 20, s = Math.sin(t * .9 + k * 2.4); if (s < -.25) continue; F(x, y, n, 1, k % 3 ? li : dk, (k % 3 ? .5 : .3) * Math.min(1, s + .4)); if (n > 5) F(x + 2, y + 1, n - 4, 1, dk, .22); }
    if (e.tod === 'dusk' && !B.gray) for (let k = 0; k < 74; k++) { const y = HZ + 1 + k, w = 3 + k * .2, x = SUN + (hash(k, Math.floor(t * 2 + hash(k, 1) * 3)) - .5) * w * 2, n = 3 + Math.floor(k / 11 + hash(k, 4) * 3); F(x - n / 2, y, n, 1, k < 26 ? '#ffe6a6' : '#ffc88e', .8 - k * .008); if (k % 2) F(SUN - w + hash(4, k) * w * 2, y, 2, 1, '#fff2cc', .6); }
    // 水邊：上來的水、白浪、退下去亮亮的濕沙
    const up = surge(t), prev = surge(t - 1.4), shallow = css(B.sea(SHORE)), foam = css(night ? [150, 172, 208] : tone('#f8fdfa', e)), wet = css(lerp(tone('#b89f72', e), B.sky(HZ - 10), .28)); for (let x = 0; x < W; x++) { const y0 = edgeX(x) - 6, w = Math.sin(x / 21 + t * .25) * 2.2 + Math.sin(x / 9 - t * .4) * 1.1, y = Math.round(edgeX(x) + up + w), y2 = Math.round(edgeX(x) + Math.max(prev, up) + w + 1); if (Math.abs(x - PIER.cx) <= pierHalf(y0) + 1 && x < PIER.cx + pierHalf(y0) + 1) continue;
      if (y2 > y) F(x, y, 1, y2 - y, wet, .6); if (y > y0) F(x, y0, 1, y - y0, shallow, .86); const h = hash(Math.floor(x / 3), Math.floor(t * 1.5)); F(x, y - 1, 1, h > .75 ? 3 : 2, foam); if (h > .35) F(x, y - 4 - (h > .7 ? 1 : 0), 1, 1, foam, .7); const y3 = edgeX(x) - 13 + Math.round(Math.sin(x / 26 + t * .5) * 2 + up * .25); if (hash(Math.floor(x / 6), 31) > .3) F(x, y3, 1, 1, foam, .75); const y4 = edgeX(x) - 28 + Math.round(Math.sin(x / 32 - t * .4 + 2) * 2); if (hash(Math.floor(x / 9), 37) > .55) F(x, y4, 1, 1, foam, .5); }
    if (e.weather === 'rain') for (let k = 0; k < 26; k++) { const n = Math.floor(t * 2 + hash(k, 3) * 7), p = (t * 2 + hash(k, 3) * 7) % 1, x = hash(n + k * 17, 5) * W, y = HZ + 16 + hash(5, n + k * 17) * 66, r = 1 + p * 4; F(x - r, y, 2, 1, li, .7 * (1 - p)); F(x + r - 1, y, 2, 1, li, .7 * (1 - p)); F(x - r / 2, y - 1, r, 1, li, .5 * (1 - p)); }
    // 海鷗、遠遠的一艘船
    if (!B.gray || e.weather === 'cloud') { const bx = 40 + (t * .5) % 300; [[0, 2, 11, 1], [1, 3, 9, 1], [3, -3, 5, 5], [4, -5, 1, 2]].forEach(([u, v, w, h], n) => F(bx + u, HZ - 1 + v - 2, w, h, css(lerp(tone(n > 1 ? '#f3efe6' : '#8a6a52', e), B.hz, .25)))); if (night) F(bx + 4, HZ - 5, 1, 1, '#ffe08a');
      if (!night) for (let k = 0; k < 4; k++) { const x = (hash(k, 61) * W + t * (5 + k)) % (W + 30) - 15, y = 92 + k * 11 + Math.sin(t * .7 + k) * 3, fl = Math.floor(t * 3 + k) % 3, c = css(tone('#ffffff', e)); [[-3, fl === 0 ? -2 : fl === 1 ? -1 : 0], [-2, fl === 0 ? -1 : 0], [-1, 0], [0, 0], [1, 0], [2, fl === 0 ? -1 : 0], [3, fl === 0 ? -2 : fl === 1 ? -1 : 0]].forEach(([u, v]) => F(x + u, y + v, 1, 1, c)); } }
    (st.prints || []).forEach(([x, y, s, al]) => { F(x, y + (s ? 1 : -1), 2, 1, css(tone('#a08a5e', e)), al); });
    if (st.stone) { const { x, y, ring } = st.stone; (ring || []).forEach(([a, b, r, al]) => { F(a - r, b, Math.max(1, r * .6), 1, li, al); F(a + r * .4, b, Math.max(1, r * .6), 1, li, al); F(a - r * .5, b - 1, r, 1, li, al); F(a - r * .5, b + 1, r, 1, li, al * .7); }); if (y != null) { F(x, y, 2, 1, css(tone('#6f685f', e))); F(x, y - 1, 1, 1, css(tone('#a9a196', e))); } }
    // 前後照腳底排：長椅、椰子樹、小人、狗
    const L = [], cr = B.palm.crown[st.still ? 1 : [0, 1, 2, 1][Math.floor(t * .9) % 4]];
    L.push([B.bench.foot - 2, () => ctx.drawImage(B.bench.c, B.bench.x, B.bench.y)]); L.push([B.palm.foot, () => { for (let k = -2; k < 4; k++) F(50 + Math.abs(k) * 3, 342 + k, 30 - Math.abs(k) * 6, 1, night ? 'rgba(6,10,30,.3)' : 'rgba(80,60,34,.22)'); ctx.drawImage(B.palm.trunk, B.palm.x, B.palm.y); }]);
    if (e.weather === 'rain') L.push([PIER.top + 6, () => ctx.drawImage(B.umb, PIER.cx - 41, PIER.top - 58)]);
    if (st.me) L.push([st.me.y, () => person(ctx, B, st.me, { shadow: st.me.act === 'seat' ? 10 : 7 })]);
    if (st.dog) L.push([st.dog.y, () => dots(ctx, B, root.XiaodaoPets.pixels(st.dog.key, { act: st.dog.act, f: st.dog.f, dir: st.dog.dir }), st.dog.x, st.dog.y, { shadow: 8 })]);
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); ctx.drawImage(cr, B.palm.x, B.palm.y);
    // 釣線、浮標
    if (st.fish && st.me) { const f = st.me.f | 0, m = st.me.dir === 1 ? -1 : 1, tx = st.me.x + TIP[f][0] * m, ty = st.me.y + TIP[f][1] - 23, { x, y, dip } = st.fish, c = css(tone('#ffffff', e)); const n = 40; for (let i = 0; i <= n; i++) { const q = i / n; F(tx + (x - tx) * q, ty + (y - ty) * q + (f ? 0 : Math.sin(q * Math.PI) * 5), 1, 1, c, .6); } if (st.fish.item) { const s = ITEM_ART[st.fish.item]; s && art(ctx, s, x - 6, y, 1, e); } else { const d = dip ? 2 : Math.round(Math.sin(t * 2)); F(x - 1, y - 3 + d, 3, 2, '#d8433a'); F(x - 1, y - 1 + d, 3, 1, '#ffffff'); F(x, y - 5 + d, 1, 2, '#efe4cf'); F(x - 4, y + 1, 9, 1, li, .7); if (dip) { F(x - 7, y + 2, 15, 1, li, .6); F(x - 5, y - 3, 1, 2, li); F(x + 5, y - 4, 1, 2, li); F(x + 1, y - 7, 1, 2, li); } } }
    // 天上掉下來的
    const m = (v, n) => ((v % n) + n) % n; if (e.weather === 'rain') for (let k = 0; k < 150; k++) { const x = m(hash(k, 503) * W - t * 34, W), y = m(hash(503, k) * H + t * 320 * (.8 + hash(k, 4) * .4), H), z = k % 3; F(x, y, 1, 4, night ? '#a9bfe6' : '#f0f6f8', .5); F(x - 1, y + 4, 1, z ? 4 : 2, night ? '#a9bfe6' : '#f0f6f8', .45); }
    else if (e.weather === 'snow') for (let k = 0; k < 100; k++) { const x = m(hash(k, 509) * W - t * 6 + Math.sin(t * .8 + k) * 6, W), y = m(hash(509, k) * H + t * 24 * (.7 + hash(k, 4) * .6), H), z = k % 5 === 0 ? 3 : k % 2 ? 2 : 1; F(x, y, z, z, night ? '#cdd8f0' : '#ffffff', .95); }
    else if (e.weather === 'fog') for (let k = 0; k < 7; k++) { const L = W + 300, x = m(hash(k, 521) * L + t * (3 + k % 3 * 1.4), L) - 280; ctx.globalAlpha = [.62, .5, .56, .46, .5, .4, .4][k]; ctx.drawImage(B.mist[k % 2], Math.round(x), [84, 122, 150, 190, 226, 268, 318][k]); ctx.globalAlpha = 1; }
  }

  // ---------- 釣到的東西 ----------
  const ART_C = { b: '#5f8aa4', B: '#7fa9c0', w: '#f3efe6', W: '#ffffff', d: '#3f6078', g: '#4f7a4a', G: '#6f9a5a', e: '#35563a', s: '#a9b8c4', S: '#d3dee4', k: '#3a4650', r: '#e0a08a', y: '#efe4cf', t: '#c9a468', T: '#a87a4c', c: '#b9e0d8', C: '#e2f6f0', o: '#7fb8ae' };
  const ITEM_ART = {
    slipper: ['...dddddd.......', '.ddBBBBBbd......', 'dBWWBBBBbbddddd.', 'dBWBBBBBbdyyyytd', 'dBBBBBBBbdyyyytd', 'dbBBBBBbbdyytttd', '.ddbbbbbddddddd.', '...dddddd.......'],
    kelp: ['...ee...e...', '..eGGe.eGe..', '.eGGgeeGGge.', '.eGgeeGGge..', '..eGgeGgeee.', '...eGgGgeGGe', '.eeeGGgeGge.', 'eGGeGGgGge..', '.eGgGGgge...', '..eeGGge....', '....eGe.....', '....ee......'],
    fish: ['....ddddd....', '..ddBBBBBdd.d', '.dBkkBBBBBbdd', 'dBBWkBBBBbbbd', 'dBBBBBBbbbbdd', '.dSSSSSSbdd.d', '..dddddddd...'],
    bottle: ['..oooooooooo......', '.oWWCCCCCCCcoo....', 'oWCyyyyyyyCcccoTTt', 'oCCytytytyCcccoTTt', 'oCCyyyyyyyCcccoTTt', '.occccccccccoo....', '..oooooooooo......'],
  };
  function art(ctx, rows, x, y, z = 1, e) { rows.forEach((r, v) => [...r].forEach((ch, u) => { if (ch === '.') return; ctx.fillStyle = e ? css(lerp(hex(ART_C[ch]), tone(ART_C[ch], e), .5)) : ART_C[ch]; ctx.fillRect(Math.round(x + u * z), Math.round(y + v * z), z, z); })); }
  // 每一樣：名字、記在「今天釣到」的那一行、釣到當下講的話（照順序輪，| 是先從這裡換行）
  const ITEMS = {
    slipper: { n: '拖鞋', L: [['左腳的拖鞋', '左腳。|右腳可能還在走'], ['右腳的拖鞋', '右腳來了。|跟上次那隻不是一雙'], ['浴室的拖鞋', '上面寫坐洗部。|改天拿去還']] },
    kelp: { n: '海帶', L: [['一條海帶', '剛剛拉得好用力，|結果是湯料'], ['很長的海帶', '拉了三分鐘，|還沒看到另一頭'], ['打結的海帶', '有人先打過結了。|手藝不錯']] },
    fish: { n: '很有主見的魚', L: [['很有主見的魚', '牠看了我一眼，|自己跳回去了'], ['同一條魚', '又是你。|牠好像也這樣想'], ['很有主見的魚，今天不想談', '牠把餌吃了，|鉤子還給我'], ['帶朋友來的魚', '牠帶了另一條來看我。|兩條都沒有要上來']] },
    bottle: { n: '瓶中信', L: [['瓶中信', '有一封信。|字有點暈開了']] },
  };
  const LETTERS = ['「撿到的人你好。我只是想試試看瓶子會不會浮。」', '「船上的蘿蔔少了一箱。看到請假裝沒看到。青江菜船長」', '「今天的海跟昨天一樣好看，所以我又寫了一次。」', '「如果你也在發呆，那我們算是一起。」', '「這是第二封。第一封忘記塞信進去。」', '「27 樓看得到海。海這邊看得到 27 樓。扯平了。」', '「請幫我轉告大海，牠的聲音有點大，但沒關係。」', '「信紙是早餐店的點菜單，背面還可以點蛋餅。」', '「我在另一座島。這邊也沒什麼事。」', '「不用回信。瓶子可以留著插花。」'];
  const ORDER = ['slipper', 'kelp', 'fish', 'bottle'], dayOf = ymd => Math.floor(Date.UTC(+String(ymd).slice(0, 4), +String(ymd).slice(-4, -2) - 1, +String(ymd).slice(-2)) / 864e5);
  // 今天的第 n 次：每四次剛好四樣各一次，順序照日期排；同一樣的講法、信照天數輪，不會連兩天一樣
  function catchOf(ymd, n) { const d = dayOf(String(ymd).replace(/\D/g, '')), r = Math.floor(n / 4), L = ORDER.map((k, i) => [hash(d * 5 + r, i * 7 + 3), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]), k = L[n % 4], I = ITEMS[k], [n1, say] = I.L[(d + r) % I.L.length]; return { key: k, name: n1, say, letter: k === 'bottle' ? LETTERS[(d + r) % LETTERS.length] : '', wait: 4 + Math.round(hash(d, n + 60) * 5) }; }   // wait：浮標幾秒後會動

  // ---------- 台詞 ----------
  const SAY = {
    enter: ['來看海。|海也沒在忙', '走到這裡，|手機訊號剩一格', '風有點大，|頭髮先不管了'],
    walk: ['沿著水邊走，|鞋子還是濕了', '走到那邊，|再走回來', '剛剛的腳印被海擦掉了，|等於沒來過'],
    seat: ['看了十分鐘，|海還在', '沙子坐起來很舒服，|站起來才知道', '浪一直來，|也沒說要幹嘛', '那棟最高的，|燈還亮著的就是 27 樓'],
    bench: ['這張椅子面向大海，|不用找話聊', '椅子是乾的，|今天運氣用完了'],
    fish: ['魚不急，|我也不急', '剛剛動了一下。|是浪', '釣魚就是坐著，|但是有理由'],
    bite: ['動了！', '有東西！'],
    late: ['跑掉了。|牠也只是路過'],
    skip: ['跳了三下。|第三下是沉下去', '跳了五下，|旁邊沒有人看到', '一下。|石頭的問題'],   // 跟畫面上跳幾下對好：SKIPS
    shell: ['這個形狀很好，|放回去給下一個人', '貼在耳朵旁邊聽，|是隔壁在洗衣服', '撿起來看，|裡面有人住，不好意思'],
    stretch: ['伸到最高，|離 27 樓近了一點', '骨頭響了一聲，|海浪幫忙蓋過去'],
    day: ['太陽很大，|影子比我會躺'], dusk: ['太陽下班了，|走得很慢', '橘色的，|連臉色都變好了', '這個時間的海，|拍起來都不用修'],
    night: ['晚上的海看不清楚，|聽得比較清楚', '星星很多，|認得的只有月亮', '遠遠那盞是 27 樓，|還有人醒著'],
    rain: ['下雨也來，|反正海本來就是濕的', '雨下在海上，|好像在補水'], snow: ['海邊下雪，|兩邊都覺得對方比較冷'], fog: ['今天看不到 27 樓，|它應該還在', '霧很大，|先跟左邊的影子打招呼'], cloud: ['陰天剛好，|不用瞇眼睛'],
    spring: ['風是暖的，|水還是冰的'], summer: ['腳底很燙，|走快一點就好'], autumn: ['芒草長得比我高，|今年又輸了'], winter: ['冬天的海沒有人，|位子隨便坐'],
    dog: ['牠跑得比我快，|還回頭等我', '牠對海叫了一聲，|海沒理牠', '回家要先洗牠，|再洗我'],
    cat: ['貓不來。牠說這麼大一盆水，|不用連我都帶去', '有問過貓。|牠看了沙子一眼，問廁所要蓋這麼大嗎'],
    empty: '還沒照過鏡子，海邊先空著。海不介意。',
  };
  const SKIPS = [3, 5, 1];
  root.XiaodaoBeach = { W, H, HZ, SHORE, PIER, ACT, TIP, SKIPS, scene, paint, todOf, surge, art, ITEMS, ITEM_ART, LETTERS, catchOf, SAY };
})(typeof window !== 'undefined' ? window : globalThis);
