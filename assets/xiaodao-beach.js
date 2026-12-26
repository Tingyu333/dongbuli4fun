// 海邊（2026-12-26，開關 BEACH_ON）：從小島點進去的一段沙灘，畫在一張 canvas 上。不動錢、不存後端；釣到什麼只記在這支手機
//   場景 XiaodaoBeach.scene(env)：不動的先畫成底圖；paint(ctx, B, st) 畫一張（海浪、小人、狗、雨雪都在這裡）
//     env：{ tod 'day'|'dusk'|'night', season, weather 'sun'|'cloud'|'rain'|'fog'|'snow', snow 0～1, floors 27 樓亮到第幾層（跨年那晚才給） }；todOf(小時, 季節) 算白天、黃昏、晚上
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

  const BAN = ['...#......#.....', '...#...#..##..#.', '..##...#..##.##.', '..#..#..#.##.#..', '.##.#...#.####..', '.####.....##....', '...#...########.', '..####....##....', '.##.##....##....', '.#####....##....', '......#########.', '.#.#.#....##....', '.#.#.#....##....', '.#.#.#....##....', '.#.#......##....', '..........#.....'];   // 屋頂招牌那個「絆」，跟 xiaodao-nye.js 同一個字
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
    const far = e.weather === 'fog' ? .16 : e.weather === 'rain' || e.weather === 'snow' ? .5 : .9, hz = sky(HZ - 1), base = night ? [30, 42, 78] : e.tod === 'dusk' ? [122, 88, 128] : [126, 164, 184], bld = lerp(hz, base, far), lit = [255, 214, 130], BX = 104;
    { const hill = x => 3 + Math.round(3.2 * Math.sin(x / 19) + 2.4 * Math.sin(x / 7 + 1)); for (let x = 74; x < 214; x++) for (let y = 0; y < Math.max(1, hill(x) * Math.min(1, (x - 74) / 16, (214 - x) / 18)); y++) raw(x, HZ - 1 - y, lerp(hz, base, far * .7)); }
    [[-37, 6, 11], [-29, 8, 17], [-19, 6, 13], [-12, 5, 23], [22, 7, 20], [30, 9, 13], [40, 6, 18], [48, 8, 9], [58, 5, 14]].forEach(([u, w0, h0], n) => { for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) raw(BX + u + x, HZ - 1 - y, lerp(bld, hz, x < 1 ? .3 : x === w0 - 1 ? 0 : .12)); if (night && far > .3) for (let y = 3; y < h0 - 1; y += 3) for (let x = 1; x < w0 - 1; x += 2) if (hash(n * 9 + x, y) > .62) raw(BX + u + x, HZ - 1 - y, lit, .75 * far); });
    {   // 27 樓：跟跨年夜（xiaodao-nye.js 的 tower，一層 2 顆）、夜市街同一棟，屋頂一塊朱色的「絆」。平常晚上零星幾扇窗、27 樓整層亮；env.floors 有給（跨年那晚）就照一層一層亮
      const C = (night ? ['#46537f', '#35406a', '#28325a', '#1d2648', '#5a2a30', '#8a6a68', '#2a3154'] : ['#f1ede4', '#dcd6ca', '#bdb6aa', '#8fb0c0', '#b33a2f', '#fdf5e4', '#8a8378']).map(c => lerp(hz, night ? hex(c) : tone(c, e), night ? Math.min(1, far + .08) : far * .86)), TX = BX + 6, y = HZ - 1, l = TX - 13, t = y - 57, n = e.floors != null ? e.floors : null, up = n == null || n >= 27, B4 = (a, b, c, w = 1, h = 1, al) => { for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) raw(a + u, b + v, c, al); };
      B4(l, t, C[1], 27, 57); B4(l, t, C[0], 2, 57); B4(l + 22, t, C[2], 5, 57); B4(l - 1, t - 2, C[0], 29, 2); B4(l - 1, t, C[2], 29);
      for (let f = 1; f <= 27; f++) { const v = y - f * 2 - 2; for (let i = 0; i < 5; i++) { const on = n != null ? f <= n : night ? f === 27 || hash(f, i + 3) > .74 : f === 27 && (e.tod === 'dusk' || gray); B4(l + 3 + i * 4, v + 1, on ? [255, 214 + (hash(i, f) * 26 | 0), 140] : C[3], 3, 1, on ? Math.max(.4, far) : 1); } }
      B4(l - 3, y - 4, C[2], 33, 4); B4(l - 3, y - 5, C[0], 33); B4(TX - 8, t - 6, C[6], 1, 5); B4(TX + 7, t - 6, C[6], 1, 5);
      const glow = night && up && far > .3, bg = glow ? [190, 62, 48] : C[4], ink = glow ? [255, 240, 214] : C[5]; B4(TX - 11, t - 25, bg, 22, 21); BAN.forEach((q, j) => [...q].forEach((c, i) => { if (c === '#') raw(TX - 8 + i, t - 23 + j, ink); })); if (glow) { B4(TX - 11, t - 25, [255, 217, 138], 22, 1, .8); B4(TX - 11, t - 5, [255, 217, 138], 22, 1, .8); } }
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
    [186, 210, 236, 264].forEach((y, n) => { const w = Math.round(pierHalf(y)); [-w - 1, w - 1].forEach((x, k) => { if (k && !n) return; const b = y + (y < SHORE ? 11 : 4); for (let j = y - 6; j <= b; j++) { P(PIER.cx + x, j, '#c79a6c'); P(PIER.cx + x + 1, j, '#a5774c'); P(PIER.cx + x + 2, j, '#7a5434'); } R(PIER.cx + x, y - 7, 3, 1, e.snow > .3 ? '#ffffff' : '#dcb68a'); if (y < SHORE) for (let u = -2; u < 5; u++) P(PIER.cx + x + u, b + 1, '#f4fcfa', hash(u + 9, n) > .3 ? .85 : .3); }); });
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
      const ok = c => c && c !== SKINC && c !== NONE && /^#/.test(c), leg = C.leg && C.leg(1, 1, { ...G.info(3, 13, G.CX), sit: 1 }), base = plush ? C.c : C.apron ? C.pc : C.coat ? C.c : skirt ? (ok(leg) ? leg : C.sc || C.c) : (ok(leg) ? leg : C.pc || C.c), w = skirt ? [5, 7, 8, 9, 9] : plush ? [7, 8, 8, 8, 7] : [5, 6, 7, 7, 6];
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
    // 撿貝殼：f 0 撿、1 拿起來看。長褲、長裙蹲下去撿；泳衣、短褲、短裙站著彎腰撿、站著看（蹲下看起來像小朋友），瀏海撥開
    shell: G => { const { C, plush, cells, key, ty, T0, front, flip, HEAD, K } = G, light = !plush && !C.coat && (C.skirt ? C.skirt < .6 : (C.pants || 0) <= .5), f = G.o.f | 0, sea = (a, b) => [[0, 0, '#f7ece0'], [1, 0, '#eec9b4'], [2, 0, '#d9a896'], [0, -1, '#fff8ee'], [1, -1, '#f7ddd0'], [2, -1, '#eec9b4'], [1, -2, '#fff8ee'], [-1, 0, '#8f5a4a'], [3, 0, '#8f5a4a'], [0, 1, '#8f5a4a'], [1, 1, '#8f5a4a'], [2, 1, '#8f5a4a']].forEach(([u, v, c]) => G.glow(a + u, b + v, c)), up = v2('4,1,1,0 5,2,1,0 5,3,0,1 6,3,0,1 7,2,1,0 7,1,1,0');
      if (!light) { G.kneel(); if (!f) side(G, G.far, v2('4,1,1,0 5,2,1,0 5,3,1,0 6,4,1,0 6,5,1,0 7,6,1,0 7,7,1,0 8,8,1,0'), v2('8,9 9,9 8,10 9,10'), [8, 9]); else { side(G, G.far, up, v2('7,0 8,0 7,-1 8,-1'), [8, 0]); sea(-10, -2); } return; }
      if (front) for (let x = -3; x <= 1; x++) { const e = cells.get(key(G.X(x), ty(4))); if (e && e.part === 'hair') { e.c = K.b; e.part = 'face'; } }
      if (f) { side(G, G.far, up, v2('7,0 8,0 7,-1 8,-1'), [8, 0]); sea(-10, -2); return; }
      G.drop(c => /^(arm|hand)/.test(c.part)); const y0 = ty(T0), m = []; cells.forEach((c, k) => { if (c.y < y0 + 9) { m.push(c); cells.delete(k); } }); m.sort((a, b) => b.y - a.y).forEach(c => { const q = Math.min(1, Math.max(0, (y0 + 9 - c.y) / 9)); c.x += (flip ? 1 : -1) * Math.round(5 * q); c.y += Math.round(4 * q); cells.set(key(c.x, c.y), c); });
      G.arm(G.near, v2('1,4,1,0 2,5,1,0 3,6,1,0 3,7,1,0 3,8,1,0 2,9,1,0'), v2('2,10 3,10 2,11'), [2, 10]); G.arm(G.far, v2('-8,4,-1,0 -8,5,-1,0 -8,6,-1,0 -9,7,-1,0 -9,8,-1,0 -9,9,-1,0 -9,10,-1,0 -10,11,-1,0 -10,12,-1,0'), v2('-10,13 -11,13 -10,14 -11,14'), [-10, 13]); },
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
  const baked = new WeakMap();
  function dots(ctx, B, px, x, y, o = {}) { const e = B.env, lamp = B.night ? clamp(1 - Math.hypot((x - PIER.cx - 6) / 60, (y - PIER.top - 6) / 64), 0, 1) : 0; if (o.shadow !== 0) { ctx.fillStyle = B.night ? 'rgba(6,10,30,.34)' : 'rgba(60,44,30,.24)'; const w = o.shadow || 7; for (let v = -1; v <= 1; v++) ctx.fillRect(Math.round(x) - w + Math.abs(v) * 2 + 2, Math.round(y) + v, w * 2 + 1 - Math.abs(v) * 4, 1); }
    const lk = Math.round(lamp * 8) / 8; let k = baked.get(px); if (!k || k.B !== B || k.lk !== lk) {   // 同一格、同樣的光只算一次，存成小圖
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; px.forEach(([a, b]) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); }); const c1 = document.createElement('canvas'); c1.width = x1 - x0 + 1; c1.height = y1 - y0 + 1; const g1 = c1.getContext('2d');
      px.forEach(([a, b, c, g]) => { let q = hex(c); if (!g) { const T = e.tod === 'dusk' ? [q[0] * .98 + 8, q[1] * .86 + 5, q[2] * .86 + 14] : e.tod === 'night' ? lerp(q.map((v, i) => v * [.5, .56, .72][i] + [8, 12, 26][i]), [q[0] * 1.02, q[1] * .92, q[2] * .74], lk * .8) : q; q = B.gray && !B.night ? T.map(v => v * .95) : T; } g1.fillStyle = c.length > 7 ? c : css(q); g1.fillRect(a - x0, b - y0, 1, 1); });
      k = { B, lk, c: c1, x0, y0 }; baked.set(px, k); } ctx.drawImage(k.c, Math.round(x) + k.x0, Math.round(y) + k.y0); }
  function paint(ctx, B, st) {   // st：{ t 秒, still 不要動, me, pals 其他人, dog, fish: { x, y, dip }, stone: { x, y, p }, prints: [[x, y, 左右, 淡]] }；ctx 已經放大好，座標是場景的
    const e = B.env, t = st.still ? 2.1 : st.t, night = B.night, F = (x, y, w, h, c, al) => { if (al != null) ctx.globalAlpha = al; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); ctx.globalAlpha = 1; };
    ctx.drawImage(B.base, 0, 0);
    // 海面的小波紋：越近越長，一亮一暗
    const li = css(tone(e.tod === 'dusk' ? '#ffd9a8' : '#dff6f4', e)), dk = css(lerp(B.sea(SHORE - 40), [20, 40, 80], .3)); for (let k = 0; k < 120; k++) { const y = HZ + 3 + Math.floor((k / 120) ** 1.25 * 84), n = 2 + Math.floor((y - HZ) / 12 + hash(k, 2) * 4), x = ((hash(k, 7) * (W + 40) + t * (1.2 + hash(k, 5) * 1.6) * (k % 2 ? 1 : -.6)) % (W + 40) + W + 40) % (W + 40) - 20, s = Math.sin(t * .9 + k * 2.4); if (s < -.25) continue; F(x, y, n, 1, k % 3 ? li : dk, (k % 3 ? .5 : .3) * Math.min(1, s + .4)); if (n > 5) F(x + 2, y + 1, n - 4, 1, dk, .22); }
    if (e.tod === 'dusk' && !B.gray) for (let k = 0; k < 74; k++) { const y = HZ + 1 + k, w = 3 + k * .2, x = SUN + (hash(k, Math.floor(t * 2 + hash(k, 1) * 3)) - .5) * w * 2, n = 3 + Math.floor(k / 11 + hash(k, 4) * 3); F(x - n / 2, y, n, 1, k < 26 ? '#ffe6a6' : '#ffc88e', .8 - k * .008); if (k % 2) F(SUN - w + hash(4, k) * w * 2, y, 2, 1, '#fff2cc', .6); }
    // 水邊：上來的水、白浪、退下去亮亮的濕沙
    const up = surge(t), prev = surge(t - 1.4), shallow = css(B.sea(SHORE)), foam = css(night ? [150, 172, 208] : tone('#f8fdfa', e)), wet = css(lerp(tone('#b89f72', e), B.sky(HZ - 10), .28)), XA = st.x0 == null ? 0 : st.x0, XB = st.x1 == null ? W : st.x1; for (let x = XA; x < XB; x++) { const y0 = edgeX(x) - 6, w = Math.sin(x / 21 + t * .25) * 2.2 + Math.sin(x / 9 - t * .4) * 1.1, y = Math.round(edgeX(x) + up + w), y2 = Math.round(edgeX(x) + Math.max(prev, up) + w + 1); if (Math.abs(x - PIER.cx) <= pierHalf(y0) + 1 && x < PIER.cx + pierHalf(y0) + 1) continue;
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
    [st.me, ...(st.pals || [])].filter(Boolean).forEach(a => L.push([a.y, () => person(ctx, B, a, { shadow: a.sit ? 0 : a.act === 'seat' ? 10 : 7 })]));
    if (st.dog) L.push([st.dog.y, () => dots(ctx, B, root.XiaodaoPets.pixels(st.dog.key, { act: st.dog.act, f: st.dog.f, dir: st.dog.dir }), st.dog.x, st.dog.y, { shadow: 8 })]);
    L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); ctx.drawImage(cr, B.palm.x, B.palm.y);
    // 釣線、浮標
    if (st.splash) { const [a, b, p] = st.splash; for (let k = 0; k < 9; k++) { const q = (k - 4) / 4; F(a + q * 9 * p, b - Math.sin(p * Math.PI) * (9 - Math.abs(q) * 5), k % 2 ? 1 : 2, 2, li, 1 - p * .7); } F(a - 6 * p - 2, b + 1, 12 * p + 4, 1, li, .8 * (1 - p)); }
    if (st.fly) art(ctx, ITEM_ART[st.fly[0]], st.fly[1] - 6, st.fly[2] - 3, 1, e);
    if (st.fish && st.me && !st.fish.off) { const f = st.me.f | 0, m = st.me.dir === 1 ? -1 : 1, tx = st.me.x + TIP[f][0] * m, ty = st.me.y + TIP[f][1] - 23, { x, y, dip } = st.fish, c = css(tone('#ffffff', e)); const n = 40; for (let i = 0; i <= n; i++) { const q = i / n; F(tx + (x - tx) * q, ty + (y - ty) * q + (f ? 0 : Math.sin(q * Math.PI) * 5), 1, 1, c, .6); } if (st.fish.item) { const s = ITEM_ART[st.fish.item]; art(ctx, s, x - (s[0].length >> 1), y, 1, e); } else { const d = dip ? 2 : Math.round(Math.sin(t * 2)); F(x - 1, y - 3 + d, 3, 2, '#d8433a'); F(x - 1, y - 1 + d, 3, 1, '#ffffff'); F(x, y - 5 + d, 1, 2, '#efe4cf'); F(x - 4, y + 1, 9, 1, li, .7); if (dip) { F(x - 7, y + 2, 15, 1, li, .6); F(x - 5, y - 3, 1, 2, li); F(x + 5, y - 4, 1, 2, li); F(x + 1, y - 7, 1, 2, li); } } }
    // 天上掉下來的
    const m = (v, n) => ((v % n) + n) % n; if (e.weather === 'rain') for (let k = 0; k < 150; k++) { const x = m(hash(k, 503) * W - t * 34, W), y = m(hash(503, k) * H + t * 320 * (.8 + hash(k, 4) * .4), H), z = k % 3; F(x, y, 1, 4, night ? '#a9bfe6' : '#f0f6f8', .5); F(x - 1, y + 4, 1, z ? 4 : 2, night ? '#a9bfe6' : '#f0f6f8', .45); }
    else if (e.weather === 'snow') for (let k = 0; k < 100; k++) { const x = m(hash(k, 509) * W - t * 6 + Math.sin(t * .8 + k) * 6, W), y = m(hash(509, k) * H + t * 24 * (.7 + hash(k, 4) * .6), H), z = k % 5 === 0 ? 3 : k % 2 ? 2 : 1; F(x, y, z, z, night ? '#cdd8f0' : '#ffffff', .95); }
    else if (e.weather === 'fog') for (let k = 0; k < 7; k++) { const L = W + 300, x = m(hash(k, 521) * L + t * (3 + k % 3 * 1.4), L) - 280; ctx.globalAlpha = [.62, .5, .56, .46, .5, .4, .4][k]; ctx.drawImage(B.mist[k % 2], Math.round(x), [84, 122, 150, 190, 226, 268, 318][k]); ctx.globalAlpha = 1; }
  }

  // ---------- 釣到的東西 ----------
  const ART_C = { q: '#3a4650', n: '#6a4a30', L: '#9cc07a', b: '#5f8aa4', B: '#7fa9c0', w: '#f3efe6', W: '#ffffff', d: '#3f6078', g: '#4f7a4a', G: '#6f9a5a', e: '#35563a', s: '#a9b8c4', S: '#d3dee4', k: '#a8794c', r: '#e0a08a', y: '#efe4cf', t: '#d9bd8c', T: '#c4a06a', c: '#b9e0d8', C: '#e2f6f0', o: '#7fb8ae' };
  const ITEM_ART = {
    slipper: ['..kkkkkkk.........', '.kBBdBBBbkkkkkkk..', 'kyBBdBBBbttttttyk.', 'kyBBdBBBbtTTTTttyk', 'kyBBdBBBbtTTTTttyk', 'kyBBdBBBbttttttyk.', '.kBBdBBBbkkkkkkkn.', '.nkkkkkkknnnnnnn..', '..nnnnnnn.........'],
    kelp: Array.from({ length: 27 }, (_, y) => { const c = 5 + Math.round(1.8 * Math.sin(y / 3.6)), w = y < 2 ? 0 : y > 24 ? 27 - y - 1 : 2 + (y % 5 < 2 ? 1 : 0); return Array.from({ length: 12 }, (_, x) => { const d = Math.abs(x - c); return d > w ? '.' : d === w ? 'e' : d === 0 ? 'L' : x < c ? 'G' : 'g'; }).join(''); }),   // 長長一條，邊邊波浪
    fish: ['....ddddd....', '..ddBBBBBdd.d', '.dBqqBBBBBbdd', 'dBBWqBBBBbbbd', 'dBBBBBBbbbbdd', '.dSSSSSSbdd.d', '..dddddddd...'],
    bottle: ['..oooooooooo......', '.oWWCCCCCCCcoo....', 'oWCyyyyyyyCcccokkT', 'oCCykykykyCcccokkT', 'oCCyyyyyyyCcccokkT', '.occccccccccoo....', '..oooooooooo......'],
  };
  function art(ctx, rows, x, y, z = 1, e) { rows.forEach((r, v) => [...r].forEach((ch, u) => { if (ch === '.') return; ctx.fillStyle = e ? css(lerp(hex(ART_C[ch]), tone(ART_C[ch], e), .5)) : ART_C[ch]; ctx.fillRect(Math.round(x + u * z), Math.round(y + v * z), z, z); })); }
  // 每一樣：名字、記在「今天釣到」的那一行、釣到當下講的話（照順序輪，| 是先從這裡換行）
  const ITEMS = {
    slipper: { n: '拖鞋', L: [['左腳的拖鞋', '左腳。|右腳可能還在走'], ['右腳的拖鞋', '右腳。|左腳不知道漂去哪一國'], ['洗頭店的拖鞋', '鞋底寫著「坐洗部」。|改天拿去還']] },
    kelp: { n: '海帶', L: [['一條海帶', '剛剛拉得好用力，|結果是湯料'], ['很長的海帶', '拉了三分鐘，|還沒看到另一頭'], ['打結的海帶', '有人先打過結了。|手藝不錯']] },
    fish: { n: '很有主見的魚', L: [['很有主見的魚', '牠看了我一眼，|自己跳回去了'], ['同一條魚', '這條好像看過。|牠也這樣看我'], ['很有主見的魚，今天不想談', '牠把餌吃了，|鉤子還給我'], ['帶朋友來的魚', '牠帶了另一條來看我。|兩條都沒有要上來']] },
    bottle: { n: '瓶中信', L: [['瓶中信', '有一封信。|字有點暈開了']] },
  };
  const LETTERS = ['「撿到的人你好。我只是想試試看瓶子會不會浮。」', '「船上的蘿蔔少了一箱。看到請假裝沒看到。青江菜船長」', '「寄件人：前夫。收件人：算了。」', '「如果你也在發呆，那我們算是一起。」', '「這是第二封。第一封忘記塞信進去。」', '「27 樓看得到海。海這邊看得到 27 樓。扯平了。」', '「請幫我轉告大海，浪可以小聲一點，我在午睡。」', '「信紙是早餐店的點菜單，背面還可以點蛋餅。」', '「我在另一座島。這邊也沒什麼事。」', '「不用回信。瓶子可以留著插花。」'];
  const ORDER = ['slipper', 'kelp', 'fish', 'bottle'], dayOf = ymd => Math.floor(Date.UTC(+String(ymd).slice(0, 4), +String(ymd).slice(-4, -2) - 1, +String(ymd).slice(-2)) / 864e5);
  // 今天的第 n 次：每四次剛好四樣各一次，順序照日期排；同一樣的講法、信照天數輪，不會連兩天一樣
  function catchOf(ymd, n) { const d = dayOf(String(ymd).replace(/\D/g, '')), r = Math.floor(n / 4), L = ORDER.map((k, i) => [hash(d * 5 + r, i * 7 + 3), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]), k = L[n % 4], I = ITEMS[k], [n1, say] = I.L[(d + r) % I.L.length]; return { key: k, name: n1, say, letter: k === 'bottle' ? LETTERS[(d + r) % LETTERS.length] : '', wait: 4 + Math.round(hash(d, n + 60) * 5) }; }   // wait：浮標幾秒後會動

  // ---------- 台詞 ----------
  const SAY = {
    enter: ['來看海。|海也沒在忙', '走到這裡，|手機訊號剩一格', '風有點大，|頭髮先不管了'],
    walk: ['沿著水邊走，|鞋子還是濕了', '走到那邊，|再走回來', '剛剛的腳印被海擦掉了，|等於沒來過'],
    seat: ['看了十分鐘，|只記得有一朵雲像雞塊', '沙子坐起來很舒服，|站起來才知道', '浪一直來，|也沒說要幹嘛', '本來想想一些事，|坐下來就忘了'],
    bench: ['這張椅子面向大海，|不用找話聊', '椅子是乾的，|今天運氣用完了'],
    fish: ['魚不急，|我也不急', '剛剛動了一下。|是浪', '這不叫發呆，|這叫釣魚'],
    bite: ['動了！', '有東西！'],
    early: ['還沒。|手比魚急', '再等一下，|魚也在看我'],
    done: '再釣下去，|拖鞋要湊成一雙了',
    host: ['你坐，|這半邊的海算你的', '我常常來。|每次都說要帶飲料，每次都忘', '不用講話也可以。|我也在想晚餐', '要釣魚的話棧橋在那邊，|拖鞋記得放回去'],   // 去朋友的海邊，島主坐在長椅上
    pair: ['旁邊坐了人，|打哈欠會傳染', '兩個人看海，|誰先說話誰去買喝的'],
    dogTap: ['汪。（意思是：再丟一次）', '（尾巴把沙子掃出一個扇形）', '（剛剛喝了一口海水。很後悔）'],
    late: ['跑掉了。|牠也只是路過'],
    skip: ['跳了三下。|第三下是沉下去', '跳了五下，|旁邊沒有人看到', '一下。|石頭的問題'],   // 跟畫面上跳幾下對好：SKIPS
    shell: ['這個形狀很好，|放回去給下一個人', '貼在耳朵旁邊聽，|是隔壁在洗衣服', '撿起來看，|裡面有人住，不好意思'],
    stretch: ['伸到最高，|離 27 樓近了一點', '伸完懶腰，|又沒事做了。真好'],
    day: ['太陽很大，|影子比我會躺'], dusk: ['太陽下班了，|走得很慢', '橘色的，|連臉色都變好了', '這個時間的海，|拍起來都不用修'],
    night: ['晚上的海看不清楚，|聽得比較清楚', '星星很多，|認得的只有月亮', '遠遠那盞是 27 樓，|還有人醒著'],
    rain: ['下雨也來，|反正海本來就是濕的', '雨下在海上，|好像在補水'], snow: ['海邊下雪，|兩邊都覺得對方比較冷'], fog: ['今天看不到 27 樓，|先用想的', '霧很大，|先跟左邊的影子打招呼'], cloud: ['陰天剛好，|不用瞇眼睛'],
    spring: ['風是暖的，|水還是冰的'], summer: ['腳底很燙，|走快一點就好'], autumn: ['芒草長得比我高，|今年又輸了'], winter: ['冬天的海沒有人，|位子隨便坐'],
    dog: ['牠跑得比我快，|還回頭等我', '牠對海叫了一聲，|浪一來就躲我後面', '回家要先洗牠，|再洗我'],
    cat: ['貓不來。|牠說家裡那碗水就夠了', '有問過貓。|牠以為這整片都是牠的廁所'],
    empty: '還沒照過鏡子，|所以海邊看不到你。照完再來。',
  };
  const SKIPS = [3, 5, 1];
  // 有些話要看天氣、時間：椅子乾的不在下雨下雪講，太陽、燙腳只在晴天白天，橘色的海要看得到夕陽，數星星要晴天晚上
  const fits = (s, e) => { const sun = e.weather === 'sun'; return /椅子是乾的/.test(s) ? e.weather !== 'rain' && e.weather !== 'snow' : /太陽很大|腳底很燙/.test(s) ? sun && e.tod === 'day' : /太陽下班|橘色的|這個時間的海/.test(s) ? sun && e.tod === 'dusk' : /星星很多/.test(s) ? sun && e.tod === 'night' : /遠遠那盞是 27 樓/.test(s) ? e.weather !== 'fog' : true; };
  // ---------- 走進去：小人自己會動、點沙灘、釣魚、狗跟著跑 ----------
  // const b = XiaodaoBeach.open(canvas, { env, people: [{ who, wear }]（自己；朋友的海邊另外一位 host: true 是島主，坐在長椅上）, dog: { key }, cat 有養貓, ymd, count 今天釣到幾次, reduced,
  //   onSay(字, 'me'|'host'|'dog'|'note'), onCatch({ key, name, say, letter }, 第幾次), onMove() 鏡頭或人動了, onWalk() 玩家點了走過去或釣魚 })
  //   b.setEnv(env)、b.pause(布林)、b.resize()、b.stop()、b.anchor(誰) → { x, y } 頭頂的 CSS 座標、b.stand() → 拍合照要的 { cv, foot, person, move }
  // 每秒最多約 11 張（走路時 16 張）；看不見、切走分頁、pause 就整個停。reduced：海不動、小人不自己走，點了直接到
  const BENCH = [[164, 309], [137, 309]], SPOT = { cast: [246, 201], pier: [246, 286], bob: [192, 209] };
  function open(canvas, o) {
    const ctx = canvas.getContext('2d'), still = !!o.reduced, onSay = (s, w) => { if (s) (o.onSay || (() => {}))(s, w); }, onMove = o.onMove || (() => {}), onWalk = o.onWalk || (() => {}), P0 = o.people || [], own = P0.find(p => !p.host) || null, host = P0.find(p => p.host) || null;
    const low = document.createElement('canvas'), lx = low.getContext('2d'); low.width = W; low.height = H;   // 先畫在一倍的小畫布，再一次放大
    let env = o.env, B = scene(env), sc = 4, cs = 2, vw = 188, vh = 300, vy = 80, sx = 0, dead = false, paused = false, seen = true, raf = 0, timer = 0, last = 0, t = 3, n = o.count | 0, k = 0, dirty = true, dragAt = -99, prints = [], stone = null, splash = null, fly = null, fish = null, wiped = 0, down = null;
    const seed = [...String(o.ymd || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) + (o.seed != null ? o.seed : new Date().getMinutes()), rnd = () => hash(seed + ++k, k * 7 + 3), wet = () => env.weather === 'rain', idx = {};
    const line = key => { const L = SAY[key].filter(s => fits(s, env)); if (!L.length) return null; idx[key] = idx[key] == null ? Math.floor(hash(seed, key.length * 13 + key.charCodeAt(0)) * L.length) : (idx[key] + 1) % L.length; return L[idx[key] % L.length]; };
    const me = own ? { who: own.who, wear: own.wear, x: 206, y: 292, dir: 3, path: [], do: 'idle', t0: 0, len: 5, dist: 0, then: '' } : null, pal = host ? { who: host.who, wear: host.wear, x: BENCH[1][0], y: BENCH[1][1], dir: 3, sit: true } : null, dog = o.dog ? { key: o.dog.key, x: 230, y: 300, dir: 0, act: 'sit', f: 0, dist: 0, t0: 0, go: null } : null;
    const say = (s, who = 'me') => onSay(s, who), dirTo = (dx, dy, was) => Math.abs(dx) < .01 && Math.abs(dy) < .01 ? was : Math.abs(dx) < .01 ? (dy < 0 ? (was === 1 || was === 2 ? 2 : 3) : was === 1 || was === 2 ? 1 : 0) : dx < 0 ? (dy < dx * .5 ? 3 : 0) : dy < -dx * .5 ? 2 : 1;

    // ---------- 走去哪 ----------
    const onPier = (x, y) => y < 262 && Math.abs(x - PIER.cx) <= pierHalf(y) + 6, land = (x, y) => { x = clamp(x, 10, W - 10); y = clamp(y, edgeX(Math.round(x)) + 10, H - 12); if (x > 108 && x < 192 && y > 304 && y < 330) y = y < 316 ? 302 : 332; if (x > 34 && x < 76 && y > 332 && y < 350) y = 354; return [x, y]; };
    function route(to) { const L = []; let [x, y] = [me.x, me.y]; if (onPier(x, y)) { L.push(SPOT.pier); [x, y] = SPOT.pier; }   // 從棧橋下來先走回沙灘
      const [a, b] = to; if (Math.min(x, a) < 192 && Math.max(x, a) > 108 && (y - 316) * (b - 316) < 0) { const cx = Math.abs(x - 104) + Math.abs(a - 104) < Math.abs(x - 196) + Math.abs(a - 196) ? 104 : 196; L.push([cx, y < 316 ? 302 : 332], [cx, b < 316 ? 302 : 332]); }   // 繞過長椅
      if (onPier(a, b)) L.push(SPOT.pier); L.push(to); return L; }
    function walk(to, then = '') { fish = null; stone = null; if (me.sit) { me.sit = false; me.y = 303; } me.said = 0; me.then = then; dirty = true; if (still) { [me.x, me.y] = to; me.path = []; return arrive(); } me.path = route(to); me.do = 'walk'; me.t0 = t; }
    const set = (d, len) => { me.do = d; me.t0 = t; me.len = len; me.said = 0; dirty = true; };
    function arrive() { const d = me.then; me.then = ''; me.path = []; if (dog) dog.go = null;
      if (d === 'seat') { me.dir = rnd() < .5 ? 3 : 2; set('seat', 14 + rnd() * 16); if (me.called || rnd() < .5) say(line('seat')); } else if (d === 'bench') { [me.x, me.y] = BENCH[0]; me.dir = 2; me.sit = true; set('bench', 20 + rnd() * 20); say(line(pal ? 'pair' : 'bench')); } else if (d === 'skip') { me.dir = me.x > PIER.cx ? (me.x > W - 46 ? 2 : 3) : me.x > PIER.cx - 70 ? 3 : me.x < 80 ? 2 : rnd() < .5 ? 3 : 2; me.n = Math.floor(rnd() * SKIPS.length); set('skip', 4.4); }
      else if (d === 'shell') { me.n = Math.floor(rnd() * SAY.shell.length); set('shell', 5); } else if (d === 'fish') { me.dir = 0; cast(); if (n < 8) say(line('fish')); } else if (d === 'look') { me.dir = rnd() < .5 ? 3 : 2; set('idle', 5 + rnd() * 5); } else { me.dir = me.dir === 2 ? 1 : me.dir === 3 ? 0 : me.dir; set('idle', 3 + rnd() * 4); } me.called = 0; }
    const shoreAt = x => [x, edgeX(clamp(Math.round(x), 0, W - 1)) + 11 + rnd() * 5];
    function next() {   // 沒人叫他的時候自己找事做；下雨撐傘，只散步、看海、釣魚
      const r = rnd(), far = () => { const x = 24 + rnd() * (W - 48); return Math.abs(x - me.x) < 50 ? (me.x > W / 2 ? me.x - 80 : me.x + 80) : x; };
      if (r < (wet() ? .6 : .36)) { walk(land(...shoreAt(far())), rnd() < .5 ? 'look' : ''); if (rnd() < .35) say(line('walk')); return; }
      if (r < (wet() ? .8 : .44)) return walk(SPOT.cast, 'fish'); if (wet()) { me.dir = 3; return set('idle', 6); }
      if (r < .6) return walk(land(30 + rnd() * 160, 276 + rnd() * 22), 'seat'); if (r < .7) return walk([BENCH[0][0] + 6, 303], 'bench'); if (r < .82) return walk(land(...shoreAt(rnd() < .8 ? 60 + rnd() * 120 : 300)), 'skip'); if (r < .92) return walk(land(far(), 268 + rnd() * 24), 'shell'); set('stretch', 2.6); say(line('stretch')); }

    // ---------- 釣魚 ----------
    function cast() { fish = { st: 'wait', t0: t, c: catchOf(o.ymd, n), miss: 0, x: SPOT.bob[0], y: SPOT.bob[1] }; me.do = 'fish'; dirty = true; if (n >= 8) say(SAY.done); }
    function reel() { if (fish.st === 'wait') return say(line('early')); if (fish.st !== 'bite') return; fish.st = 'pull'; fish.t0 = t; dirty = true; }
    function fishing() { const q = t - fish.t0, c = fish.c;
      if (fish.st === 'wait' && q > c.wait) { fish.st = 'bite'; fish.t0 = t; fish.dip = 1; dirty = true; say(line('bite')); } else if (fish.st === 'bite' && q > 3) { fish.st = 'wait'; fish.t0 = t; fish.dip = 0; fish.miss++; dirty = true; say(line('late')); if (fish.miss > 1 && !fish.mine) walk([200, 288]); }
      else if (fish.st === 'pull' && q > (still ? 0 : .55)) { fish.st = 'show'; fish.t0 = t; fish.dip = 0; if (!still) splash = [SPOT.bob[0], SPOT.bob[1], 0]; dirty = true; const i = ++n; say(c.say); if (o.onCatch) o.onCatch(c, i); } else if (fish.st === 'show' && c.key === 'fish' && q > 2.2 && !fish.off) { fish.off = 1; dirty = true; if (!still) fly = { k: 'fish', x0: me.x + TIP[2][0], y0: me.y + TIP[2][1] - 8, t0: t }; } else if (fish.st === 'show' && q > 5) cast(); }

    // ---------- 一步 ----------
    function step(dt) { t += dt; if (me) {
        if (me.path.length) { const [a, b] = me.path[0], dx = a - me.x, dy = b - me.y, d = Math.hypot(dx, dy * 1.3), go = 27 * dt; if (d <= go) { me.x = a; me.y = b; me.path.shift(); if (!me.path.length) arrive(); } else { me.x += dx / d * go; me.y += dy / d * go; me.dir = dirTo(dx, dy, me.dir); const was = Math.floor(me.dist / 8); me.dist += go; if (Math.floor(me.dist / 8) !== was && !onPier(me.x, me.y) && (Math.abs(me.x - PIER.cx) > 28 || me.y > PIER.bot)) prints.push([Math.round(me.x) - 1, Math.round(me.y), was & 1, .75]); } }
        else if (fish) fishing(); else { const q = t - me.t0; if (me.do === 'skip') { if (q > .7 && !stone && !still) { const s = me.dir === 3 ? -1 : 1; stone = { s, t0: t, hops: SKIPS[me.n], ring: [], x0: me.x + s * 12, y0: me.y - 21 }; } if (q > me.len) { stone = null; say(SAY.skip[me.n]); set('idle', 4); } } else { if (me.do === 'shell' && !me.said && q > 2.4) { me.said = 1; say(SAY.shell[me.n]); } if (q > me.len) { if (still) { if (me.do !== 'idle' && me.do !== 'seat' && me.do !== 'bench') set('idle', 1e9); } else next(); } } } }
      if (stone) { const L = stone, q = t - L.t0, D = .34, i = Math.floor(q / D), p = q / D - i, at = j => [L.x0 + L.s * j * (15 - j), L.y0 - 4 - j * (15 - j * 1.1)], [xa, ya] = i ? at(i) : [L.x0, L.y0], [xb, yb] = at(i + 1); L.x = i < L.hops ? xa + (xb - xa) * p : null; L.y = L.x == null ? null : ya + (yb - ya) * p - Math.sin(p * Math.PI) * (i ? 6 - i * .6 : 3); L.ring = []; for (let j = 1; j <= L.hops; j++) { const a = q - j * D; if (a > 0 && a < 1.3) { const [x, y] = at(j); L.ring.push([x, y, 2 + a * 7, .95 * (1 - a / 1.3)]); } } }
      if (splash && (splash[2] += dt * 1.8) >= 1) splash = null; if (fly) { const p = (t - fly.t0) / .8; if (p >= 1) { splash = [SPOT.bob[0] + 6, SPOT.bob[1] + 4, 0]; fly = null; } }
      const up = still ? -4 : surge(t); prints = prints.filter(q => { const hit = q[1] < edgeX(clamp(q[0], 0, W - 1)) + up + 1; q[3] -= dt * (hit ? 2.2 : .035); if (hit && q[3] <= 0 && !wiped && me && me.path.length) { wiped = 1; say(SAY.walk[2]); } return q[3] > 0; }); if (prints.length > 90) prints.splice(0, prints.length - 90);
      if (dog) pup(dt); }
    // 狗：跟在後面，有時候先跑到前面回頭等；人上棧橋，牠在橋頭坐著等
    function pup(dt) { const lead = me || { x: 196, y: 286, path: [], dir: 1 }, pier = me && (onPier(me.x, me.y) || me.then === 'fish' || fish); if (!dog.go && lead.path.length && !pier && rnd() < dt * .16) dog.go = 1;
      let to; if (pier) to = [PIER.cx - 36, 294]; else if (dog.go && lead.path.length) { const [a, b] = lead.path[lead.path.length - 1]; to = [a + (a > lead.x ? 24 : -24), b + 8]; } else to = [lead.x + (lead.dir === 0 || lead.dir === 3 ? 25 : -25), lead.y + 7]; to = land(...to); const dx = to[0] - dog.x, dy = to[1] - dog.y, d = Math.hypot(dx, dy * 1.2);
      if (still) { [dog.x, dog.y] = to; dog.act = 'sit'; dog.dir = to[0] > lead.x ? 0 : 1; dog.f = 0; return; } if (d > (dog.run ? 2 : 13)) { dog.run = 1; const go = Math.min(d, (d > 44 ? 58 : 33) * dt); dog.x += dx / d * go; dog.y += dy / d * go; dog.dist += go; dog.dir = dirTo(dx, dy, dog.dir); dog.act = 'walk'; dog.f = Math.floor(dog.dist) % 8; dog.t0 = t; if (Math.floor(dog.dist / 9) !== dog.pp) { dog.pp = Math.floor(dog.dist / 9); prints.push([Math.round(dog.x), Math.round(dog.y), dog.pp & 1, .5]); } }
      else { dog.run = 0; if (dog.dir > 1 || t - dog.t0 < .2) dog.dir = dog.x > lead.x ? 0 : 1; const q = t - dog.t0; if (dog.pet > t || q < 1.6) { dog.act = 'happy'; dog.f = [0, 1, 2, 1][Math.floor(t * 7) % 4]; } else { dog.act = 'sit'; dog.f = t % 3.4 < .16 ? 1 : 0; } } }

    // ---------- 畫 ----------
    function look() { if (!me) return null; const q = t - me.t0, a = { who: me.who, wear: me.wear, x: me.x, y: me.y, dir: me.dir, step: 0 }, um = wet() && !fish; if (me.path.length) { a.step = [0, 1, 0, 2][Math.floor(t * 6) % 4]; if (um) a.act = 'brolly'; return a; }
      if (me.sit) { a.sit = true; return a; } if (fish) { a.act = 'fish'; a.f = fish.st === 'pull' ? 1 : fish.st === 'show' || !still && fish.st === 'wait' && t - fish.t0 < .35 ? 2 : 0; return a; } if (me.do === 'seat') a.act = 'seat'; else if (me.do === 'skip') { a.act = 'skip'; a.f = q < .7 ? 0 : q < 1.05 ? 1 : 2; } else if (me.do === 'shell') { a.act = 'shell'; a.dir = me.dir === 1 || me.dir === 2 ? 1 : 0; a.f = q < 1.8 ? 0 : 1; } else if (me.do === 'stretch') { a.act = 'stretch'; a.dir = 0; a.f = q < .3 || q > 2.3 ? 0 : q < 1.2 ? 1 : 2; } else if (um) a.act = 'brolly'; return a; }
    function state() { const a = look(); let F1 = null; if (fish && !fly) { F1 = { x: fish.x, y: fish.y, dip: fish.dip, off: fish.off || a.f === 2 && fish.st === 'wait' }; if (fish.st === 'show' && !fish.off) { F1.item = fish.c.key; const p = still ? 1 : clamp((t - fish.t0) / .4, 0, 1), tx = me.x + TIP[2][0], ty = me.y + TIP[2][1] - 8; F1.x = SPOT.bob[0] + (tx - SPOT.bob[0]) * p; F1.y = SPOT.bob[1] + (ty - SPOT.bob[1]) * p; } }
      const p = fly ? clamp((t - fly.t0) / .8, 0, 1) : 0, ex = SPOT.bob[0] + 6, ey = SPOT.bob[1] + 4; return { t, still, me: a, pals: pal ? [pal] : [], dog, fish: F1, stone, splash, fly: fly ? [fly.k, fly.x0 + (ex - fly.x0) * p, fly.y0 + (ey - fly.y0) * p - Math.sin(p * Math.PI) * 18] : null, prints }; }
    function measure() { const r = canvas.getBoundingClientRect(), dpr = Math.min(4, window.devicePixelRatio || 1), cw = Math.max(1, Math.round((r.width || 375) * dpr)), ch = Math.max(1, Math.round((r.height || 600) * dpr)); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } sc = Math.max(1, Math.round(2 * dpr), Math.ceil(cw / W)); cs = sc / dpr; vw = cw / sc; vh = ch / sc; const cut = H - vh; vy = cut > 0 ? Math.min(64, cut) : cut; dirty = true; }
    const aim = () => clamp((me ? me.x : 166) - vw / 2 + (fish ? -24 : 0), 0, Math.max(0, W - vw));
    function draw() { if (dead) return; const ox = -Math.round(sx * sc), oy = -Math.round(vy * sc); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; if (vy < 0) { ctx.fillStyle = css(B.sky(0)); ctx.fillRect(0, 0, canvas.width, oy + sc); } const S1 = state(); S1.x0 = Math.max(0, Math.floor(sx)); S1.x1 = Math.min(W, Math.ceil(sx + vw) + 1); paint(lx, B, S1); { const a = S1.x0, b = Math.max(0, Math.floor(vy)), w = S1.x1 - a, h = Math.min(H - b, Math.ceil(vh) + 1); ctx.drawImage(low, a, b, w, h, a * sc + ox, b * sc + oy, w * sc, h * sc); } dirty = false; onMove(); }

    // ---------- 迴圈 ----------
    const live = () => !dead && !paused && seen && !document.hidden;
    function cam(dt) { if (t - dragAt <= 5 || down) return; const g = aim(), d = g - sx; if (Math.abs(d) > .3) { sx = still ? g : sx + d * Math.min(1, dt * 1.8); dirty = true; } }
    function frame(now) { raf = 0; if (!live()) return; const dt = Math.min(still ? .3 : .12, (now - last) / 1000 || 0); last = now; step(dt); cam(dt); if (!still || dirty) draw(); loop(); }
    function loop() { if (timer || raf || !live()) return; timer = setTimeout(() => { timer = 0; if (live()) raf = requestAnimationFrame(frame); }, still ? 250 : me && me.path.length || down || stone || fly || splash ? 46 : 72); }
    function wake() { if (dead) return; last = performance.now(); if (live()) { draw(); loop(); } }

    // ---------- 摸 ----------
    const at = e => { const r = canvas.getBoundingClientRect(); return [sx + (e.clientX - r.left) / cs, vy + (e.clientY - r.top) / cs]; }, near = (p, x, y, h) => p && Math.abs(x - p.x) < 13 && y > p.y - h && y < p.y + 6;
    const onDown = e => { if (down) return; down = { id: e.pointerId, x: e.clientX, sx, mv: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (q) { } }, onMv = e => { if (!down || e.pointerId !== down.id) return; const d = e.clientX - down.x; if (Math.abs(d) > 7) down.mv = 1; if (down.mv) { sx = clamp(down.sx - d / cs, 0, Math.max(0, W - vw)); dragAt = t; draw(); } };
    const onUp = e => { if (!down || e.pointerId !== down.id) return; const mv = down.mv; down = null; if (mv || e.type !== 'pointerup') return; tap(...at(e)); };
    function talk() { const doing = me.sit ? (pal ? 'pair' : 'bench') : me.path.length ? 'walk' : { fish: 'fish', seat: 'seat' }[me.do], L = [doing, { rain: 'rain', snow: 'snow', fog: 'fog', cloud: 'cloud' }[env.weather], env.tod, env.season, dog ? 'dog' : o.cat ? 'cat' : null, 'walk'].filter(Boolean); me.say = me.say == null ? 0 : me.say + 1; for (let i = 0; i < L.length; i++) { const s = line(L[(me.say + i) % L.length]); if (s) { me.say += i; return say(s); } } }
    function tap(x, y) { dragAt = -99; dirty = true;
      if (near(dog, x, y, 18) && !near(me, x, y, 24)) { dog.pet = t + 2; return say(line('dogTap'), 'dog'); } if (near(pal, x, y, 38)) return say(line('host'), 'host'); if (y > 66 && y < HZ && x > 94 && x < 126) return say(env.weather === 'fog' ? SAY.fog[0] : '那棟是 27 樓。|從這裡看，房間很小', me ? 'me' : 'note'); if (!me) return say(SAY.empty, 'note');
      if (fish && (near(me, x, y, 46) || y < 262)) { fish.mine = 1; return reel(); } if (near(me, x, y, 44)) return talk(); me.called = 1; if (y > HZ) onWalk();
      if (y < 268 && y > PIER.top - 44 && Math.abs(x - PIER.cx) <= pierHalf(clamp(y, PIER.top, PIER.bot)) + 8) return walk(SPOT.cast, 'fish'); if (x > 116 && x < 186 && y > 292 && y < 328 && !wet()) return walk([BENCH[0][0] + 6, 303], 'bench');
      if (y > HZ && y < edgeX(clamp(Math.round(x), 0, W - 1)) + 2) return walk(land(...shoreAt(x)), wet() ? 'look' : 'skip'); if (y > HZ) return walk(land(x, y)); }
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMv); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    const vis = () => { if (!document.hidden) wake(); }, io = window.IntersectionObserver && !o.manual ? new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) wake(); }) : null; if (io) io.observe(canvas); document.addEventListener('visibilitychange', vis);
    measure(); sx = aim(); draw(); if (!o.manual) { loop(); setTimeout(() => { if (dead) return; if (!me) return say(SAY.empty, 'note'); say(line('enter')); if (!dog && o.cat) setTimeout(() => { if (!dead && !fish) say(line('cat')); }, 5200); }, 500); } else paused = true;
    return { setEnv(e) { if (JSON.stringify(e) === JSON.stringify(env)) return; env = e; B = scene(e); if (me && wet() && (me.do === 'seat' || me.sit)) { if (me.sit) { me.sit = false; me.y = 303; } set('idle', 1); } wake(); }, pause(v) { paused = !!v; if (!v) wake(); }, resize() { measure(); sx = clamp(sx, 0, Math.max(0, W - vw)); draw(); wake(); },
      stop() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis); ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((q, i) => canvas.removeEventListener(q, [onDown, onMv, onUp, onUp][i])); },
      anchor(w) { const p = w === 'dog' ? dog : w === 'host' ? pal : w === 'note' ? null : me; if (!p) return { x: vw * cs / 2, y: 168 }; const x = (p.x - sx) * cs; return x < -10 || x > vw * cs + 10 ? null : { x, y: (p.y - vy - (w === 'dog' ? 18 : p.sit ? 37 : p === me && me.do === 'seat' ? 34 : p === me && wet() && !fish ? 54 : 44)) * cs }; },
      // 拍合照：沒有人的那張底圖（狗留著），和站的地方
      stand() { const c = document.createElement('canvas'); c.width = W; c.height = H; paint(c.getContext('2d'), B, { t, still, me: null, dog, prints: [] }); const ok = (x, y) => { x = clamp(Math.round(x), 26, W - 26); return [x, clamp(Math.round(y), edgeX(x) + 12, 294)]; }; return { cv: c, foot: ok(me ? me.x : 206, me ? me.y : 286), move: (x, y) => y > HZ ? ok(x, y) : null, person: (q, who, wear, opt, x, y) => dots(q, B, root.XiaodaoAvatar.pixels(who, wear, opt), x, y) }; },
      tap, walk, get test() { return { me, dog, fish, prints, stone, n, t, sx, vy, cs, env }; }, run(s) { for (let i = 0; i < Math.round(s * 20); i++) { step(.05); cam(.05); } draw(); } };
  }
  root.XiaodaoBeach = { open, W, H, HZ, SHORE, PIER, ACT, TIP, SKIPS, scene, paint, todOf, surge, art, ITEMS, ITEM_ART, LETTERS, catchOf, SAY };
})(typeof window !== 'undefined' ? window : globalThis);
