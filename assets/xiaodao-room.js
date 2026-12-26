// 我的小島：屋內（第四批）。照 docs/plans/jiayuan/interior.html 的畫法：正上方、把屋頂拿掉；北邊的牆看得到牆面（壁紙、窗、掛畫），其他牆只看到牆頂；一格 10 顆。
// 一層一張圖：房間由左到右排，中間隔一道牆（留門），一樓客廳下面是大門。家具從 assets/xiaodao/furn.png 切，轉方向、加影子照設計圖的 place()。
// 用法：XiaodaoRoom.load().then(() => { const o = XiaodaoRoom.render(state, 第幾層, { canvas, night }); o.rooms → 每一間在圖上的位置 })
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, hash = X.hash, T = 10, F = 16, TOP = 20;   // 牆頂 4 顆＋牆面 16 顆，地板從第 20 顆開始
  const WALLTOP = '#6e5a46', WALLTOP2 = '#5a4838';
  const FLOOR_PAL = [['#d8b892', '#c9a882', '#e4c8a4', '#a8865e'], ['#c89b6a', '#bb8d5c', '#d3a776', '#9a6a40'], ['#a8764a', '#986a40', '#b98656', '#6e4528'], 'tile', 'marble', 'tatami'];
  const PAPER = [
    (i, j) => (i % 6 < 3) ? '#efe4cf' : '#e4d5b6',
    (i, j) => (hash(i, j) > .93) ? '#cfdcd3' : '#dfe8e1',
    (i, j) => (i % 6 === 2 && j % 6 === 2) || (i % 6 === 5 && j % 6 === 5) ? '#c9a24a' : '#f1e9dc',
    (i, j) => (i % 8 === 0) ? '#2a3a5a' : (hash(i, j) > .95 ? '#3d5078' : '#33456a'),
    (i, j) => hash(i * 3, j * 5) > .96 ? '#e2dccd' : hash(i, j) > .985 ? '#c9a24a' : '#f4efe4',
    (i, j) => { const row = Math.floor(j / 4), off = row % 2 ? 4 : 0; return (j % 4 === 3 || (i + off) % 8 === 7) ? '#d9cfc2' : hash(Math.floor((i + off) / 8), row) > .5 ? '#b5654a' : '#a65a40'; },
  ];

  // ---- 像素 ----
  const cache = new Map();
  const rgba = c => { let v = cache.get(c); if (v) return v; if (c[0] === '#') v = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 1]; else { const m = c.match(/[\d.]+/g).map(Number); v = [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; } cache.set(c, v); return v; };
  function Buf(W, H) { this.W = W; this.H = H; this.d = new Uint8ClampedArray(W * H * 4); }
  Buf.prototype.P = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const [r, g, b, a] = rgba(c), k = (y * this.W + x) * 4, d = this.d; if (a >= 1) { d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; } else { d[k] = d[k] * (1 - a) + r * a; d[k + 1] = d[k + 1] * (1 - a) + g * a; d[k + 2] = d[k + 2] * (1 - a) + b * a; d[k + 3] = 255; } };
  Buf.prototype.R = function (x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.P(x + i, y + j, c); };
  Buf.prototype.poly = function (pts, c) {
    const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let X2 = Math.floor(Math.min(...xs)); X2 <= Math.ceil(Math.max(...xs)); X2++) {
      const px = X2 + .5, py = y + .5; let ins = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ins = !ins; }
      if (ins) this.P(X2, y, c);
    }
  };

  // ---- 地板 ----
  // 地板、壁紙跟斜看（xiaodao-iso.js）用同一套算法（2026-11-27 審稿重畫）；一格 T 顆
  function floor(B, a, b, w, h, kind, lv) {
    const I = root.XiaodaoIso; if (I && I.floorPx) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) B.P(a + i, b + j, I.floorPx(kind, (a + i + .5) / T, (b + j + .5) / T, a + i, b + j, lv)); return; }
    const p = FLOOR_PAL[kind] || FLOOR_PAL[1];
    if (p === 'tile') { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = (Math.floor(i / 8) + Math.floor(j / 8)) % 2, edge = i % 8 === 7 || j % 8 === 7; B.P(a + i, b + j, edge ? '#c9c2b4' : c ? '#ebe6dc' : '#ddd6c8'); } return; }
    if (p === 'marble') { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.sin((i + j * 1.7) / 5 + hash(Math.floor(i / 6), Math.floor(j / 6)) * 3); B.P(a + i, b + j, i % 20 === 19 || j % 15 === 14 ? '#d6d1c7' : v > .93 ? '#b9b4ab' : hash(i, j) > .97 ? '#e4e0d8' : '#f1eee8'); } return; }
    if (p === 'tatami') { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const edge = j % 20 === 0 || j % 20 === 19 || i % 40 === 0 || i % 40 === 39; B.P(a + i, b + j, edge ? '#3d4a36' : (i % 2 ? '#c2c48a' : '#b5b77c')); } return; }
    for (let j = 0; j < h; j++) { const row = Math.floor(j / 5), off = hash(row, 7) * 30; for (let i = 0; i < w; i++) { const n = hash(a + i, b + j), seam = (j % 5 === 4) || ((i + off) % 30 < 1); B.P(a + i, b + j, seam ? p[3] : n > .9 ? p[2] : n < .12 ? p[1] : p[0]); } }
  }
  function northWall(B, a, w, paper, lv) { B.R(a, 0, w, 4, WALLTOP); B.R(a, 3, w, 1, WALLTOP2); const I = root.XiaodaoIso, f = I && I.paperPx ? (i, j) => I.paperPx(paper, i, F - 1 - j, lv) : (PAPER[paper] || PAPER[0]); for (let j = 0; j < F; j++) for (let i = 0; i < w; i++) B.P(a + i, 4 + j, f(a + i, j)); B.R(a, 4 + F - 2, w, 2, '#8a6a4a'); B.R(a, 4 + F, w, 1, 'rgba(40,30,20,.25)'); }
  const vWall = (B, a, b, h) => { B.R(a, b, 4, h, WALLTOP); B.R(a + 3, b, 1, h, WALLTOP2); };
  const hWall = (B, a, b, w) => { B.R(a, b, w, 4, WALLTOP); B.R(a, b + 3, w, 1, WALLTOP2); };
  function windowN(B, a, w, night) {
    B.R(a, 6, w, F - 6, '#f3f1ec'); B.R(a + 1, 7, w - 2, F - 8, night ? '#2a3550' : '#a8cdd6'); B.R(a + 1, 7, 3, F - 8, night ? '#3d4a6e' : '#e2f1f3'); B.R(a + Math.floor(w / 2), 7, 1, F - 8, '#f3f1ec');
    if (!night) B.poly([[a + 1, 4 + F], [a + w - 1, 4 + F], [a + w + 6, 4 + F + 22], [a + 8, 4 + F + 22]], 'rgba(255,240,200,.18)');   // 窗光落在地上
  }
  // 樓梯：一階 4 顆（亮的前緣、暗的下緣）、兩邊欄杆；sty 是樓梯樣式（2026-12-04，規則的 STAIRS，整棟一起），0 原木照舊
  const STAIR_PL = [null, ['#cfc8b8', '#e0dace', '#a8a092', '#3f6b55'], ['#e2c892', '#f4e3ba', '#c8a46a', '#c9a46c'], ['#f4f1ea', '#ffffff', '#cfcac0', '#3a383e'], ['#c9a072', '#e3c18f', '#4a4a4e', '#a8c8d4'], ['#c9a072', '#e0bc8c', '#a07a50', '#3d4246'], null, ['#d9b27a', '#f6e2b8', '#c49a5e', '#7c5230'], ['#f1eee8', '#fbfaf6', '#d6d1c7', '#c9a13c'], ['#aba595', '#c0bba9', '#8f897c', '#8f897c']];
  const PL_BOOKS = ['#a8483a', '#5f80a8', '#7d9a8c', '#d4a83c', '#ece7dc', '#34476e', '#c9a98a', '#6e5a8a'];
  // 陸、柒（2026-12-08）房子附的東西（block 的第五個是種類）：正上方的簡單畫法；lift 的 sty 是電梯外觀（0 不鏽鋼、1 木紋、2 金色）
  // 電梯頂（2026-12-10，跟著款式）：[底色, 亮邊, 暗邊, 花樣]
  const LIFT_ROOF = [['#c3c8c9', '#e1e5e6', '#8e9396', (m, a, b, w) => m(a + 3, b + 3, '#b2b8ba', w - 6, 1)], ['#9a6a40', '#c49a6c', '#6e4528', (m, a, b, w, h) => { for (let y = b + 3; y < b + h - 2; y += 3) m(a + 1, y, '#8a5a36', w - 2, 1); }], ['#d4b05a', '#f6e08a', '#9a7a2a'], ['#26282c', '#4a4f56', '#0c0d0f'], ['#ece8e0', '#f6f2ea', '#c9a04a'],
    ['#c3c8c9', '#e1e5e6', '#8e9396', (m, a, b, w, h, cx) => { m(cx - 3, b + 2, '#3d4246', 1, h - 4); m(cx, b + 2, '#3d4246', 1, h - 4); m(cx + 3, b + 2, '#3d4246', 1, h - 4); }], ['#5a636b', '#7f8a94', '#3f4850', (m, a, b, w, h) => { for (let x2 = a + 2; x2 < a + w - 1; x2 += 3) m(x2, b + 1, '#3f4850', 1, h - 2); }], ['#7d888e', '#c3ccd0', '#4a5358', (m, a, b, w, h) => { for (let x2 = a + 2; x2 < a + w - 1; x2 += 3) { m(x2, b + 1, '#3d4246'); m(x2, b + h - 2, '#3d4246'); } }],
    ['#f4f6f8', '#ffffff', '#b8c2c8', (m, a, b, w, h, cx) => { m(cx - 2, b + h / 2 - 2, '#e8ecef', 4, 3); m(cx + 1, b + h / 2 - 3, '#e0442e'); }], ['#6b7368', '#8a928a', '#3d4a42', (m, a, b) => m(a + 4, b + 3, '#8a5a3a', 2, 2)], ['#fbfbf8', '#ffffff', '#c9c9c2'], ['#c48d2b', '#f6d77a', '#9a7a2a', (m, a, b, w, h, cx) => { m(cx - 3, b + 2, '#f6d77a', 7, 2); m(cx - 3, b + 1, '#f6d77a'); m(cx, b + 1, '#fff1b8'); m(cx + 3, b + 1, '#f6d77a'); }], ['#6e4528', '#8a5a36', '#4e3220']];
  const LIFT_PL = [['#c3c8c9', '#e1e5e6', '#8e9396'], ['#a8784a', '#c99a66', '#6e4528'], ['#d4a83c', '#f2d27a', '#9a7a2a'],
    ['#26282c', '#4a4f56', '#0c0d0f'], ['#ece8e0', '#f6f2ea', '#b8913a'], ['#cfe6ec', '#ffffff', '#6f787d'], ['#5e3c22', '#f6f0e0', '#4e3220'], ['#7d888e', '#c3ccd0', '#4a5358'], ['#f4f6f8', '#ffffff', '#9aa3a8'], ['#5e584c', '#a39a86', '#3d3a33'], ['#f4f4f0', '#ffffff', '#c9c9c2'], ['#7a1f2b', '#d4b05a', '#5e1620'], ['#4e3220', '#8a5a36', '#3d2a1a']];   // 第 3～12 款（2026-12-08）;
  // 庭園的小溪（2026-12-18）：一格一格畫，碰到別段小溪那一邊不畫岸；同一排隔一格又是小溪 → 那一格是水＋石板橋；西邊兩格是錦鯉池 → 那兩格是石板暗渠（不算房子附的）
  function brookFlat(B, r, bx, by, bw, bh, X0, Y0) {
    const ALL = (r.block || []).filter(q => q[4] === 'brook'), gaps = ALL.flatMap(([x1, y1, w1, h1]) => ALL.filter(([x2, y2, w2, h2]) => h1 === 1 && h2 === 1 && y2 === y1 && x2 === x1 + w1 + 1).map(() => [x1 + w1, y1]));
    const isW = (i, j) => ALL.some(([x2, y2, w2, h2]) => i >= x2 && i < x2 + w2 && j >= y2 && j < y2 + h2) || gaps.some(([gx, gy]) => gx === i && gy === j);
    const cell = (i, j) => { const a = X0 + i * T, b = Y0 + j * T, n = isW(i, j - 1), s2 = isW(i, j + 1), w = isW(i - 1, j), e = isW(i + 1, j); B.R(a, b, T, T, '#8b8377');
      const a0 = a + (w ? 0 : 2), a1 = a + T - (e ? 0 : 2), b0 = b + (n ? 0 : 2), b1 = b + T - (s2 ? 0 : 2); B.R(a0, b0, a1 - a0, b1 - b0, '#4a7c78'); B.R(a0, b0, a1 - a0, 1, '#3d6a66');
      if (w || e) B.R(a + 2 + (i % 2) * 3, b + 5, 3, 1, '#6a9a92'); else B.R(a + 5, b + 2 + (j % 2) * 3, 1, 3, '#6a9a92');
      [[a + 1, b + 1], [a + T - 2, b + T - 2]].forEach(([u, v], k) => { if ((k ? !s2 && !e : !n && !w)) B.P(u, v, '#a39b8e'); }); };
    for (let j = by; j < by + bh; j++) for (let i = bx; i < bx + bw; i++) cell(i, j);
    if (gaps.some(([gx, gy]) => gx === bx - 1 && gy === by)) { cell(bx - 1, by); const a = X0 + (bx - 1) * T, b = Y0 + by * T; B.R(a + 1, b - 1, T - 2, T + 2, '#b5ad9f'); B.R(a + 1, b - 1, T - 2, 1, '#c9c2b4'); B.R(a + 1, b + T, T - 2, 1, '#8b8377'); B.R(a + 1, b + 4, T - 2, 1, '#a39b8e'); }   // 石板橋
    const KOI = (r.block || []).find(q => q[4] === 'koi');
    if (KOI && bh === 1 && by >= KOI[1] && by < KOI[1] + KOI[3] && KOI[0] + KOI[2] < bx && bx - (KOI[0] + KOI[2]) <= 3) for (let i = KOI[0] + KOI[2]; i < bx; i++) { const a = X0 + i * T, b = Y0 + by * T; B.R(a, b + 2, T, T - 4, '#a39b8e'); B.R(a, b + 2, T, 1, '#b5ad9f'); B.R(a + T - 1, b + 3, 1, T - 6, '#4a7c78'); }   // 石板暗渠
  }
  function fixture(B, kind, a, b, w, h, sty, west) {
    if (kind === 'tourou') { const cx = a + Math.floor(w / 2), cy = b + Math.floor(h / 2); B.R(cx - 4, cy - 4, 8, 8, '#6f685e'); B.R(cx - 3, cy - 3, 6, 6, '#8b8377'); B.R(cx - 3, cy - 3, 3, 3, '#a39b8e'); B.R(cx - 1, cy - 1, 2, 2, '#ffd98a'); return; }   // 庭園房子附的小石燈（從上面看：笠、中間一點亮）
    if (fixture9(B, kind, a, b, w, h, west)) return;   // 玖、拾（2026-12-18）
    if (kind === 'lift') {   // 電梯（從正上方看）：頂全棟一樣是銀灰色（第一輪審稿：電梯井和電梯廂全棟只有一個），每一層換的是門和門框＝靠門口那一條（下緣）的顏色和花樣
      const P2 = LIFT_PL[sty] || LIFT_PL[0], hh = Math.round(h / 2), y0 = b + hh - 5, cx = a + Math.floor(w / 2), m = (x, y, c, ww = 1, hh2 = 1) => B.R(x, y, ww, hh2, c);
      const RFT = LIFT_ROOF[sty] || LIFT_ROOF[0];   // 頂跟著款式（2026-12-10）
      B.R(a, b, w, hh, RFT[0]); B.R(a, b, w, 1, RFT[1]); B.R(a, b, 1, hh, RFT[1]); B.R(a + w - 1, b, 1, hh, RFT[2]); if (RFT[3]) RFT[3](m, a, b, w, hh, cx);
      B.R(a, y0, w, 5, P2[0]); B.R(a, y0, w, 1, P2[1]); B.R(a, y0 + 4, w, 1, P2[2]); B.R(a, y0, 2, 5, P2[2]); B.R(a + w - 2, y0, 2, 5, P2[2]);
      if (![5, 7, 9].includes(sty)) m(cx, y0 + 1, sty === 3 || sty === 11 ? '#3a0c12' : '#2f3336', 1, 3);   // 門縫
      if (sty === 2) { m(a + 4, y0 + 1, '#f6e08a', 2, 3); m(cx + 3, y0 + 1, '#f6e08a', 2, 3); }
      if (sty === 3) { m(a + 3, y0 + 2, '#4a4f56', w - 6, 1); }
      if (sty === 4) { m(a + 3, y0 + 1, '#ebe8e2', w - 6, 3); m(a + 2, y0 + 1, '#c9a04a', 1, 3); m(a + w - 3, y0 + 1, '#c9a04a', 1, 3); m(a + 5, y0 + 2, '#cbc4b6', 3, 1); }
      if (sty === 5) { m(a + 2, y0 + 1, '#cdbf9f', w - 4, 3); m(a + 3, y0 + 2, '#9aa3a8', w - 6, 1); m(cx - 3, b + 4, '#3d4246', 1, hh - 10); m(cx, b + 4, '#3d4246', 1, hh - 10); m(cx + 3, b + 4, '#3d4246', 1, hh - 10); }
      if (sty === 6) { m(a + 2, y0 + 1, '#fbf8ef', w - 4, 3); for (let x = a + 4; x < a + w - 2; x += 3) m(x, y0 + 1, '#6e4f34', 1, 3); }
      if (sty === 7) { m(a + 2, y0 + 1, '#8a969c', w - 4, 3); m(cx - 1, y0 + 1, '#c9a04a', 3, 3); m(cx, y0 + 2, '#9ed0e0'); for (let x = a + 3; x < a + w - 2; x += 3) m(x, y0, '#3d4246'); }
      if (sty === 8) { m(a + 3, y0 + 1, '#dfe4e8', w - 6, 3); for (let k = 0; k < 4; k++) m(a + 4 + k * 3, y0 + 1, k % 2 ? '#3f8fd0' : '#5fb4f0', 2, 1); m(cx - 1, b + hh / 2 - 2, '#e8ecef', 3, 3); }
      if (sty === 9) { m(a + 2, y0 + 1, '#4a3a28', w - 4, 3); for (let x = 0; x < w - 4; x++) { m(a + 2 + x, y0 + 1 + (x % 3), '#3d4a42'); m(a + 2 + x, y0 + 3 - (x % 3), '#3d4a42'); } }
      if (sty === 10) { m(a + 2, y0 + 1, '#fbfbf8', w - 4, 3); [['#e0442e', 4], ['#4fb6e0', 7], ['#f6e27a', 12], ['#5fc66a', 15]].forEach(([c, x]) => { if (x < w - 2) m(a + x, y0 + 2, c); }); }
      if (sty === 11) { m(a + 2, y0 + 1, '#7a1f2b', w - 4, 3); for (let x = a + 3; x < a + w - 2; x += 2) m(x, y0 + 1, '#9a2c3a', 1, 3); m(cx - 2, y0, '#d4b05a', 5, 1); m(cx - 2, b + 2, '#d4b05a', 5, 2); m(cx - 2, b + 1, '#f6d77a'); m(cx, b + 1, '#f6d77a'); m(cx + 2, b + 1, '#f6d77a'); }
      if (sty === 12) { const BK = ['#d0503a', '#3f7fd0', '#3faa7a', '#f0c24a', '#f4efe4', '#7a4fb0', '#e07a3a']; for (let x = a + 2, k = 0; x < a + w - 2; x += 2, k++) m(x, y0 + 1, BK[k % BK.length], 2, 3); }
      B.R(a + 2, b + hh + 1, w - 4, h - hh - 2, '#8b8377'); B.R(a + 3, b + hh + 2, w - 6, h - hh - 4, '#cfc9be'); return; }
    if (kind === 'pool' || kind === 'koi') { const wet = kind === 'pool' ? ['#4fb6c8', '#8fd8e2', '#2f7d8c', '#f3efe6'] : ['#4a7c78', '#6a9a92', '#2f5a56', '#8b8377'];
      B.R(a, b, w, h, wet[3]); B.R(a + 2, b + 2, w - 4, h - 4, wet[0]); B.R(a + 2, b + 2, w - 4, 2, wet[2]); B.R(a + 2, b + 2, 2, h - 4, wet[2]);
      for (let k = 0; k < (w * h) / 40; k++) B.R(a + 4 + Math.floor(hash(k, a) * (w - 10)), b + 5 + Math.floor(hash(b, k) * (h - 9)), 3, 1, wet[1]);
      if (kind === 'koi') for (let i = 0; i < w; i++) { const d = (i + .5 - w / 2) / (.6 * T), k = Math.round(6 * Math.exp(-d * d)); if (k < 1) continue; for (let t = 0; t < k; t++) { B.P(a + i, b + t, '#7a9a52'); B.P(a + i, b + h - 1 - t, '#7a9a52'); } B.P(a + i, b + k, wet[3]); B.P(a + i, b + h - 1 - k, wet[3]); }   // 小橋那裡南北往內收（葫蘆的腰，跟斜看、島上一樣）
      if (kind === 'koi') { const c0 = a + Math.floor(w / 2) - 3; B.R(c0, b + 2, 6, h - 4, '#9a6a40'); for (let j = b + 3; j < b + h - 2; j += 2) B.R(c0 + 1, j, 4, 1, '#a8784a'); B.R(c0, b + 2, 1, h - 4, '#c4462e'); B.R(c0 + 5, b + 2, 1, h - 4, '#c4462e'); for (let j = b + 2; j < b + h - 2; j += 6) { B.P(c0, j, '#8f2c23'); B.P(c0 + 5, j, '#8f2c23'); }
        [[a + 12, b + 14, 'k', 0], [a + w - 14, b + 10, 'g', 1], [a + w - 18, b + h - 12, 's', 0]].forEach(([u, v, t, fl]) => koiFlat((xx, yy, cc) => B.P(xx, yy, cc), u, v, t, fl)); }   // 小橋（朱色欄杆）、三條錦鯉
      if (kind === 'koi') { const cx = a + w - 5, cy = b + 4; B.R(cx - 3, cy - 3, 6, 6, '#6f685e'); B.R(cx - 2, cy - 2, 4, 4, '#8b8377'); B.R(cx - 1, cy - 1, 2, 2, '#ffd98a'); }   // 池邊的小石燈（2026-12-18）
      if (kind === 'koi') for (let k = 0; k < 3; k++) for (let m = 0; m < 3 - k; m++) { const fl = '#7a9a52'; [[a + m, b + k], [a + w - 1 - m, b + k], [a + m, b + h - 1 - k], [a + w - 1 - m, b + h - 1 - k]].forEach(([u, v]) => B.P(u, v, fl)); }   // 四個角磨圓（跟斜看一樣是圓角的長方形）
      return; }
    if (kind === 'kare') { B.R(a, b, w, h, '#a39b8e'); for (let j = 1; j < h - 1; j++) B.R(a + 1, b + j, w - 2, 1, j % 2 ? '#cfc6b1' : '#ddd5c2');
      [[.3, .3, 4], [.72, .45, 3], [.45, .75, 2]].concat(w >= 70 ? [[.86, .2, 2], [.14, .78, 2]] : []).forEach(([u, v, r]) => { const cx = a + Math.round(u * w), cy = b + Math.round(v * h); B.R(cx - r, cy - r, r * 2, r * 2, '#8b8377'); B.R(cx - r, cy - r, r, r, '#b5ad9f'); B.R(cx - r, cy + r - 1, r * 2, 1, '#6f8f4a'); }); return; }
    // 別館二樓（2026-12-23）：一樓的箱階段（東邊低、往西上去，越高越亮）、二樓的樓梯口（往東下去，越下面越暗，北南兩邊木欄杆）
    if (kind === 'bstair') { const N = 10; for (let k = 0; k < N; k++) { const x1 = a + w - Math.round(w * k / N), x0 = a + w - Math.round(w * (k + 1) / N); B.R(x0, b, x1 - x0, h, shade('#b08254', k * .035)); B.R(x1 - 1, b, 1, h, '#7c5230'); } B.R(a, b + h - 1, w, 1, '#5e3c22'); B.R(a, b, w, 1, '#7c5230'); return; }
    if (kind === 'gwellL' || kind === 'gwellR') { const L = kind === 'gwellL', N = 4; for (let k = 0; k < N; k++) { const x0 = a + Math.round(w * k / N), x1 = a + Math.round(w * (k + 1) / N), d = L ? k : N - 1 - k; B.R(x0, b, x1 - x0, h, shade('#ece6da', -d * .08)); B.R(x0, b + 2, x1 - x0, h - 4, shade('#7a2e38', -d * .06)); B.R(L ? x0 : x1 - 1, b, 1, h, '#b0a690'); } B.R(a, b + h - 1, w, 1, '#c9a24a'); B.R(L ? a + w - 1 : a, b, 1, h, '#c9a24a'); return; }   // 交誼廳北邊兩個角的樓梯口
    if (kind === 'atrium') { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) B.P(a + x2, b + y, x2 % 12 === 5 || y % 12 === 5 ? '#aaa396' : '#c4bcb0'); B.R(a, b, w, 2, '#8e8372'); B.R(a, b, 2, h, '#8e8372');   // 挑空：樓下的大理石地板、水晶燈，一圈金色欄杆
      const cx = a + w / 2, cy = b + h / 2; for (let y = b + 2; y < b + h - 1; y++) for (let x2 = a + 2; x2 < a + w - 1; x2++) { const d = Math.hypot(x2 + .5 - cx, y + .5 - cy); if (d < 13 && (Math.abs(d - 12) < .8 || Math.abs(d - 7.5) < .8)) B.P(x2, y, '#c9a24a'); else if (Math.abs(d - 10) < 1 || Math.abs(d - 5) < 1) { if ((x2 + y) % 2 === 0) B.P(x2, y, '#fff7d6'); } else if (d < 2.4) B.P(x2, y, '#f6e2b0'); }
      B.R(a, b, w, 1, '#c9a24a'); B.R(a, b + h - 1, w, 1, '#c9a24a'); B.R(a, b, 1, h, '#c9a24a'); B.R(a + w - 1, b, 1, h, '#c9a24a'); for (let x2 = a; x2 < a + w; x2 += 5) { B.P(x2, b, '#8a6a24'); B.P(x2, b + h - 1, '#8a6a24'); } for (let y = b; y < b + h; y += 5) { B.P(a, y, '#8a6a24'); B.P(a + w - 1, y, '#8a6a24'); } return; }
    if (kind === 'wstair') { const N = 6; for (let k = 0; k < N; k++) { const x0 = a + Math.round(w * k / N), x1 = a + Math.round(w * (k + 1) / N); B.R(x0, b, x1 - x0, h, shade('#b98a5a', -k * .09)); B.R(x0, b, 1, h, shade('#7c5230', -k * .06)); } B.R(a, b, w, 1, '#a8784a'); B.R(a, b + h - 1, w, 1, '#a8784a'); for (let x2 = a; x2 < a + w; x2 += 4) { B.P(x2, b, '#5e3c22'); B.P(x2, b + h - 1, '#5e3c22'); } return; }
    if (kind === 'toko' && west === false) { B.R(a, b, w, h, '#2a2622'); B.R(a + 1, b, w - 2, h - 2, '#c9a072'); B.R(a, b, 3, h, '#9a7a52'); B.R(a + Math.round(w * .82), b + 2, 3, 3, '#e9ece9'); B.P(a + Math.round(w * .82), b + 1, '#e6909e'); B.P(a + Math.round(w * .82) + 2, b + 2, '#e6909e'); return; }   // 客房・梅（2026-12-23）：床柱在西邊、白瓷壺插紅梅
    if (kind === 'toko') { B.R(a, b, w, h, '#2a2622'); B.R(a + 1, b, w - 2, h - 2, '#c9a072'); B.R(a + w - 3, b, 3, h, '#9a7a52'); B.R(a + Math.round(w * .7), b + 2, 2, 3, '#a8b060'); B.P(a + Math.round(w * .7), b + 1, '#c4462e'); return; }
    // 捌（2026-12-16）房子附的東西：玄關的土間＋上框（北牆一扇格子拉門）；影音室的階梯座位；酒窖的整面酒架
    if (kind === 'genkan') { const D = 3 * T; B.R(a, b, D, h, '#8b8780'); for (let k = 0; k < 14; k++) B.P(a + 1 + Math.floor(hash(k, 61) * (D - 2)), b + 1 + Math.floor(hash(61, k) * (h - 4)), '#a39f98');   // 西邊三格土間、東邊兩格架高的木地板（往「湯」暖簾）
      B.R(a, b + h - 3, w, 3, '#8a5a36'); B.R(a, b + h - 3, w, 1, '#b98a5a'); B.R(a + D, b, w - D, h - 3, '#dcc096'); for (let x2 = a + D + 5; x2 < a + w; x2 += 5) B.R(x2, b, 1, h - 3, '#b8946a'); B.R(a + D, b, 1, h - 2, '#8a5a36');
      [[a + 5, '#3f4448'], [a + 17, '#a8432f']].forEach(([u, c]) => { B.R(u, b + 4, 2, 4, c); B.R(u + 3, b + 4, 2, 4, c); });   // 兩雙鞋
      const d0 = a + 5, d1 = d0 + 2 * T; B.R(d0, 5, d1 - d0, TOP - 5, '#5e3c22'); B.R(d0 + 1, 6, d1 - d0 - 2, TOP - 6, '#c9b48a'); for (let x2 = d0 + 3; x2 < d1 - 1; x2 += 3) B.R(x2, 6, 1, TOP - 6, '#8a6a48'); for (let y2 = 9; y2 < TOP; y2 += 4) B.R(d0 + 1, y2, d1 - d0 - 2, 1, '#8a6a48'); return; }   // 北牆：木格子拉門（進門）
    if (kind === 'seats') { const rh = h / 3.5;   // 階梯座位（三排，2026-12-16 放大審稿）：前排在地上、後兩排在一階、兩階的木平台上（越後面越亮），一張張暗紅色躺椅（南邊靠背）、黑色扶手；平台邊一條小燈
      [[Math.round(rh * 1.15), '#4a3a34'], [Math.round(rh * 2.3), '#5a463e']].forEach(([dy, c]) => { B.R(a, b + dy, w, h - dy, c); for (let x2 = a + 5; x2 < a + w; x2 += 5) B.R(x2, b + dy, 1, h - dy, '#3a2e2a'); B.R(a, b + dy, w, 1, '#c9a24a'); });
      [[b + 2, '#7a2a2e'], [b + Math.round(rh * 1.15) + 3, '#8a3236'], [b + Math.round(rh * 2.3) + 3, '#9a3a3c']].forEach(([y2, c]) => { for (let x2 = a + 1; x2 + 8 <= a + w; x2 += T) { B.R(x2, y2, 8, 7, c); B.R(x2, y2, 8, 1, '#b04a4a'); B.R(x2, y2 + 7, 8, 3, '#5e1f24'); B.R(x2 + 8, y2 + 1, 2, 8, '#2a2428'); B.P(x2 + 8, y2 + 2, '#5a5f63'); } B.R(a, y2 + 1, 1, 8, '#2a2428'); });
      return; }
    if (kind === 'wine') { B.R(a, b, w, h, '#3a2416'); const along = w >= h, n = along ? w : h;   // 酒架：深色木框、一格一格瓶底（墨綠、酒紅，偶爾一瓶琥珀色、空一格），頂上的木箱看成淺一點的邊
      for (let t = 1; t < n - 1; t += 3) for (let u = 2; u < (along ? h : w) - 2; u += 3) { const k = Math.floor(t / 3) * 7 + Math.floor(u / 3) * 3, empty = k % 11 === 0, amber = !empty && k % 13 === 0, green = (Math.floor(t / 3) + Math.floor(u / 3)) % 2 === 0; if (empty) continue;
        const px = along ? a + t : a + u, py = along ? b + u : b + t; B.R(px, py, 2, 2, amber ? '#b0782a' : green ? '#2f4a32' : '#5a1f2a'); B.P(px, py, amber ? '#f0c27a' : green ? '#6f9a6a' : '#a8505a'); }
      if (along) B.R(a, b + h - 1, w, 1, '#6e4528'); else B.R(a + w - 1, b, 1, h, '#6e4528'); return; }
    if (kind === 'ro') { const m = Math.round(w * .2); B.R(a + m, b + m, w - m * 2, h - m * 2, '#6e4528'); B.R(a + m + 2, b + m + 2, w - m * 2 - 4, h - m * 2 - 4, '#cfc8bb'); B.R(a + w / 2 - 3, b + h / 2 - 3, 6, 6, '#3d4246'); B.R(a + w / 2 - 2, b + h / 2 - 2, 2, 2, '#6b7075'); return; }
  }
  // 玖、拾（2026-12-18）房子附的東西，從正上方看：書牆、噴水池、旋轉樓梯口、雙曲大樓梯、壁爐、島的模型、棧橋兩邊的水、繫船柱
  function fixture9(B, kind, a, b, w, h, west) {   // west：貼著西牆的那一塊（棧橋西邊的水：木樁在東邊）
    if (kind === 'books') { B.R(a, b, w, h, '#4a2e1c'); const along = w >= h, n = along ? w : h, d = along ? h : w;   // 整面書牆：深色木框，一本本書背（往房間那一邊），每格之間一條木隔板
      for (let t = 1; t < n - 1; t++) { if (t % T === 0) continue; const c = PL_BOOKS[Math.floor(hash(t, 17) * PL_BOOKS.length)], hh = d - 3 - Math.floor(hash(17, t) * 2); if (along) B.R(a + t, b + d - 1 - hh, 1, hh, c); else B.R(a + d - 1 - hh, b + t, hh, 1, c); }
      if (along) B.R(a, b + h - 1, w, 1, '#6e4528'); else B.R(a + w - 1, b, 1, h, '#6e4528'); return true; }
    if (kind === 'fount') { const cx = a + w / 2, cy = b + h / 2, R0 = Math.min(w, h) / 2;   // 噴水池：一圈苔地、石頭池邊、水、中間噴泉
      for (let y = b; y < b + h; y++) for (let x2 = a; x2 < a + w; x2++) { const d = Math.hypot(x2 + .5 - cx, (y + .5 - cy) * 1), n = hash(x2, y); if (d > R0) continue; B.P(x2, y, d > R0 - 3 ? (n > .5 ? '#7a9a52' : '#6a8a46') : d > R0 - 6 ? (d > R0 - 4 ? '#d6d0c2' : '#b8b1a2') : d < 3 ? (d < 1.6 ? '#e2f4f6' : '#d6d0c2') : n > .93 ? '#e2f4f6' : '#5fb3c4'); } return true; }
    if (kind === 'spiral') { const cx = a + w / 2, cy = b + h / 2, R0 = Math.min(w, h) / 2 - 1;   // 旋轉樓梯口：圓洞裡一片片扇形踏板往下（越裡面越暗）、中間一根柱子、外面一圈黑鐵欄杆
      for (let y = b; y < b + h; y++) for (let x2 = a; x2 < a + w; x2++) { const dx = x2 + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy); if (d > R0 + 1) continue; if (d > R0) { B.P(x2, y, '#2e3236'); continue; } if (d < 1.6) { B.P(x2, y, '#3d4246'); continue; }
        const k = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 10) % 10; B.P(x2, y, k % 2 ? '#8a6a48' : '#a8845a'); if (Math.abs(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 10 % 1) < .08) B.P(x2, y, '#5e3c22'); } return true; }
    if (kind === 'gstairL' || kind === 'gstairR') { const L = kind === 'gstairL', N = 12, sw = Math.round(w * .6), cv = w - sw - 2;   // 雙曲大樓梯：一階一階往北（上面）越來越靠牆，白石階、酒紅地毯、兩邊金色欄杆
      for (let k = 0; k < N; k++) { const t = k / (N - 1), e = Math.sin(t * Math.PI / 2), x0 = Math.round(L ? a + cv * (1 - e) : a + 2 + cv * e), y1 = b + h - Math.round(h * k / N), y0 = b + h - Math.round(h * (k + 1) / N);
        B.R(x0, y0, sw, y1 - y0, k % 2 ? '#f6f3ec' : '#e9e3d6'); B.R(x0 + 3, y0, sw - 6, y1 - y0, k % 2 ? '#7a2e38' : '#6e2a34'); B.R(x0, y1 - 1, sw, 1, '#c4bcab'); B.R(x0, y0, 1, y1 - y0, '#c9a24a'); B.R(x0 + sw - 1, y0, 1, y1 - y0, '#c9a24a'); }
      const x0 = Math.round(L ? a + cv : a + 2); B.R(x0 - 1, b + h - 3, 3, 3, '#c9a24a'); B.R(x0 + sw - 2, b + h - 3, 3, 3, '#c9a24a'); return true; }
    if (kind === 'fire') { B.R(a - 2, b, w + 4, h, '#b8b1a2'); B.R(a - 1, b, w + 2, h - 2, '#cfc8b8'); B.R(a + 3, b + 1, w - 6, h - 4, '#2a2220');   // 壁爐：石砌爐台、爐口裡的火、前面一條木頭壁爐台
      for (let k = 0; k < 4; k++) B.R(a + 4 + k * Math.max(1, Math.floor((w - 8) / 4)), b + 3 + (k % 2), 2, 2, k % 2 ? '#f08a2c' : '#f6c24e'); B.R(a - 2, b + h - 2, w + 4, 2, '#6e4528'); return true; }
    if (kind === 'model') { B.R(a + 1, b + 1, w - 2, h - 2, '#6e4528'); B.R(a + 2, b + 2, w - 4, h - 4, '#4fa3b8');   // 島的模型：木頭矮桌、海、一座小島（沙、草、兩棵樹、木頭屋頂的小房子），玻璃罩一條亮邊
      const cx = a + w / 2, cy = b + h / 2; for (let y = b + 2; y < b + h - 2; y++) for (let x2 = a + 2; x2 < a + w - 2; x2++) { const d = Math.hypot(x2 + .5 - cx + 1, y + .5 - cy); if (d < 6) B.P(x2, y, d < 4.6 ? '#8fb35a' : '#e6d3a3'); }
      B.R(cx - 3, cy - 3, 2, 2, '#4a6634'); B.R(cx - 2, cy + 1, 2, 2, '#4a6634'); B.R(cx + 1, cy - 2, 3, 3, '#f3f1ec'); B.R(cx + 1, cy - 2, 3, 1, '#7c5230'); B.R(a + 2, b + 2, w - 4, 1, 'rgba(255,255,255,.55)'); return true; }
    if (kind === 'water') { for (let y = b; y < b + h; y++) for (let x2 = a; x2 < a + w; x2++) { const n = hash(x2, y); B.P(x2, y, n > .96 ? '#e8f6f8' : (y + Math.floor(x2 / 3)) % 9 === 0 ? '#7fc6d2' : '#4fb0c4'); }   // 棧橋兩邊的水：海、浪花；靠步道那邊一排木樁＋繩子
      const ex = west ? a + w - 2 : a; for (let y = b; y < b + h; y++) B.P(ex + 1, y, '#c9b48a'); for (let y = b; y < b + h; y += T) B.R(ex, y, 3, 3, '#7c5230'); return true; }
    if (kind === 'moor') { const cx = a + w / 2, cy = b + h / 2; B.R(cx - 2, cy - 2, 4, 4, '#3d4246'); B.R(cx - 1, cy - 1, 2, 2, '#5a5f63');   // 繫船柱、旁邊一個橘白救生圈
      for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2; B.P(a + 1 + Math.cos(t) * 2.6 + 2, b + 1 + Math.sin(t) * 2.6 + 2, Math.floor(k / 2) % 2 ? '#f6f4ef' : '#e8833a'); } return true; }
    return false;
  }
  // 玖、拾（2026-12-18）的北牆：宴會廳四扇半圓拱高窗＋酒紅帷幔、溫室花園整面玻璃、絆之大廳正中大門＋朱色「絆」匾；書牆的房間北牆看到的是書櫃頂
  function wall9(B, r, w, night) {
    const a = r.x0, y0 = 5, y1 = TOP - 1;
    if (r.nDoor) { const d0 = a + r.nDoor[0] * T + 3, dw = (r.nDoor[1] - r.nDoor[0]) * T - 6; B.R(d0 - 1, y0 - 1, dw + 2, y1 - y0 + 1, '#3a2416'); B.R(d0, y0, dw, y1 - y0, '#7c5230'); B.R(d0 + Math.floor(dw / 2), y0, 1, y1 - y0, '#5e3c22'); B.P(d0 + Math.floor(dw / 2) - 2, y0 + 8, '#d4b04a'); B.P(d0 + Math.floor(dw / 2) + 2, y0 + 8, '#d4b04a'); }   // 圖書室北牆東段的門（往主人玄關）
    if (r.ballWin) [.5, 1.5, 2.5, 3.5].forEach(k => { const c = Math.round(a + w * k / 4), hw = 8; B.R(c - hw - 4, y0 - 1, 3, y1 - y0 + 1, '#7a2e38'); B.R(c + hw + 1, y0 - 1, 3, y1 - y0 + 1, '#7a2e38'); B.R(c - hw - 1, y0, hw * 2 + 2, y1 - y0, '#efe7d6');
      for (let y = y0 + 1; y < y1; y++) for (let x2 = c - hw; x2 < c + hw; x2++) { const t = y - y0 - 1, top = t < 4 && Math.abs(x2 + .5 - c) > Math.sqrt(Math.max(0, 16 - (4 - t) ** 2)) * 2; if (!top) B.P(x2, y, night ? '#2a3550' : y < y0 + 5 ? '#cfe6ef' : '#9fd0e0'); }
      B.R(c, y0 + 1, 1, y1 - y0 - 1, '#efe7d6'); B.R(c - hw - 4, y0 + 7, 3, 1, '#c9a24a'); B.R(c + hw + 1, y0 + 7, 3, 1, '#c9a24a'); });
    if (r.glass) { for (let y = 4; y < TOP; y++) for (let x2 = a; x2 < a + w; x2++) B.P(x2, y, night ? (y < 12 ? '#1b2a4a' : '#1d3a34') : y < 9 ? '#cfe6ef' : y < 14 ? '#9cc49a' : '#7fa86a'); for (let x2 = a; x2 < a + w; x2 += T) B.R(x2, 4, 1, TOP - 4, '#f6f6f2'); B.R(a, 11, w, 1, '#f6f6f2'); if (night) for (let x2 = a + 3; x2 < a + w; x2 += 5) B.P(x2, 5, '#ffe3a0'); }
    if (r.grand) { const c = Math.round(a + w / 2); B.R(c - 13, y0, 26, y1 - y0, '#efe7d6'); B.R(c - 11, y0 + 4, 10, y1 - y0 - 4, '#5e3c22'); B.R(c + 1, y0 + 4, 10, y1 - y0 - 4, '#5e3c22'); B.P(c - 2, y0 + 9, '#d4b04a'); B.P(c + 1, y0 + 9, '#d4b04a');
      B.R(c - 6, y0 - 1, 12, 5, '#c9a24a'); B.R(c - 5, y0, 10, 3, '#b33a2f'); B.R(c - 1, y0 + 1, 2, 1, '#f6efe0'); [c - 20, c + 18].forEach(x2 => { B.R(x2, y0 + 1, 2, 3, night ? '#ffe3a0' : '#f3efe6'); B.R(x2, y0, 2, 1, '#c9a24a'); }); }
  }
  function stairs(B, a, b, w, h, sty) {
    if (!sty || sty < 0 || sty > 9) { B.R(a, b, w, h, '#9a6a40'); for (let j = 0; j < h; j += 4) { B.R(a, b + j, w, 1, '#c48d5c'); B.R(a, b + j + 3, w, 1, '#6e4528'); } B.R(a, b, 1, h, '#5e3c22'); B.R(a + w - 1, b, 1, h, '#5e3c22'); return; }
    if (sty === 6) {   // 黑鐵旋轉：中間一個圓，一片一片扇形踏板、中間一根柱子
      const cx = a + w / 2, cy = b + h / 2, R0 = Math.min(w, h) / 2 - .5;
      for (let y = b; y < b + h; y++) for (let x = a; x < a + w; x++) { const dx = x + .5 - cx, dy = y + .5 - cy, r = Math.hypot(dx, dy); if (r > R0) continue; const an = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI / 6);
        B.P(x, y, r < 1.6 ? '#2c2c30' : r > R0 - 1 ? '#34353a' : an < .12 ? '#34353a' : (x + y) % 3 ? '#55575e' : '#6c6e76'); }
      return; }
    const [base, lit, dark, side] = STAIR_PL[sty];
    let x0 = a, x1 = a + w;
    if (sty === 7) x1 = a + Math.round(w * .55);   // 溜滑梯：西邊樓梯、東邊滑道
    if (sty === 4) { B.R(a, b, 3, h, '#8f897d'); B.R(a, b, 1, h, '#bdb6aa'); x0 = a + 3; }   // 鐵件懸浮：西邊一道牆、踏板中間有縫
    for (let j = 0; j < h; j += 4) { const k = Math.floor(j / 4);
      if (sty === 4) { B.R(x0, b + j, x1 - x0, 3, base); B.R(x0, b + j, x1 - x0, 1, lit); continue; }
      B.R(x0, b + j, x1 - x0, 4, base); B.R(x0, b + j, x1 - x0, 1, lit); B.R(x0, b + j + 3, x1 - x0, 1, dark);
      if (sty === 3 && [0, 1, 3, 4, 5].includes((Math.floor(h / 4) - 1 - k) % 7)) B.R(x0, b + j, Math.round((x1 - x0) * .58), 2, '#2e2c30');   // 鋼琴：黑鍵
      if (sty === 1 || sty === 8) for (let x = x0; x < x1; x++) for (let y = b + j + 1; y < b + j + 3; y++) if (hash(x, y) > .85) B.P(x, y, sty === 1 ? '#8a8478' : '#c2bdb3'); }
    if (sty === 9) { const c0 = a + Math.round(w * .25), c1 = a + w - Math.round(w * .25); B.R(c0, b, c1 - c0, h, '#b33a2f'); for (let j = 0; j < h; j += 4) B.R(c0, b + j + 3, c1 - c0, 1, '#8f2c24'); B.R(c0, b, 1, h, '#e0b850'); B.R(c1 - 1, b, 1, h, '#e0b850'); }
    if (sty === 8) { const c0 = a + Math.round(w * .3), c1 = a + w - Math.round(w * .3); B.R(c0, b, c1 - c0, h, '#2f5a48'); for (let j = 0; j < h; j += 4) B.R(c0, b + j + 3, c1 - c0, 1, '#26493a'); B.R(c0, b, 1, h, '#d4b04a'); B.R(c1 - 1, b, 1, h, '#d4b04a'); }   // 大理石：中間一條墨綠地毯
    if (sty === 7) { B.R(x1, b, a + w - x1, h, '#f2c94c'); B.R(x1, b, 1, h, '#d9a52a'); B.R(a + w - 1, b, 1, h, '#d9a52a'); B.R(x1 + 2, b, 1, h, '#f8dc7a'); }
    if (sty !== 4) B.R(a, b, 1, h, side);
    if (sty === 5) for (let y = b; y < b + h; y++) B.P(a + w - 1, y, PL_BOOKS[Math.floor(hash(y, 9) * PL_BOOKS.length)]);   // 書牆：東邊一排書背
    else if (sty !== 7) B.R(a + w - 1, b, 1, h, side);
    if (sty === 2) { B.R(a + w - 3, b + h - 3, 3, 3, '#6e4528'); B.P(a + w - 2, b + h - 2, '#f6efdc'); }   // 和風：樓梯口的紙燈
    if (sty === 9) { B.P(a + w - 1, b + Math.round(h * .27), '#f08a2c'); B.P(a + w - 1, b + Math.round(h * .72), '#f08a2c'); }   // 城堡：牆上的火把
  }
  function doormat(B, a, b, w) { B.R(a, b, w, 5, '#a07a4a'); for (let j = 1; j < 4; j += 2) B.R(a + 1, b + j, w - 2, 1, '#8a6538'); B.R(a, b, w, 1, '#c49a64'); }   // 棕色椰纖墊（跟斜看一樣）

  // ---- 陸、柒（第一段審稿）：露天房間的北邊、海景落地窗、茶室的榻榻米和門、矮房間下面的走廊 ----
  // 露天房間北邊不畫壁紙：頂樓是看下去的海＋女兒牆頂（上面一條玻璃欄杆、每 2 格一根柱）；庭園是外面的草地＋一道矮竹籬（細線＋柱子點）
  function openNorth(B, a, w, moss, night) {
    if (moss) { for (let j = 0; j < TOP; j++) for (let i = 0; i < w; i++) B.P(a + i, j, hash(a + i, j) > .9 ? '#5e7d3e' : hash(j, a + i) > .7 ? '#6f8f4a' : '#7a9a52');
      for (let i = 0; i < w; i += 7) { const u = a + i + Math.round(hash(i, 3) * 3); if (hash(3, i) > .55) { B.R(u, 4 + Math.round(hash(i, 9) * 6), 4, 3, '#4e6e34'); B.R(u + 1, 4 + Math.round(hash(i, 9) * 6), 2, 1, '#8fb35a'); } }
      B.R(a, TOP - 3, w, 1, '#b8b070'); B.R(a, TOP - 2, w, 1, '#8e8a4e'); for (let i = 0; i < w; i += 6) B.R(a + i, TOP - 4, 2, 3, '#7a7444'); return; }
    for (let j = 0; j < TOP - 4; j++) for (let i = 0; i < w; i++) B.P(a + i, j, night ? (hash(a + i, j) > .97 ? '#3a5a8a' : '#1f2c4f') : hash(a + i, j) > .95 ? '#9ee6dc' : j < 6 ? '#3fa9c0' : '#4fbcd0');
    B.R(a, TOP - 4, w, 4, '#d8cdb4'); B.R(a, TOP - 1, w, 1, '#b8ab8e'); B.R(a, TOP - 3, w, 1, night ? '#6a8aa0' : '#cfe9ee'); for (let i = 0; i < w; i += 2 * T) B.R(a + i, TOP - 4, 1, 3, '#8e9396');
  }
  // 海景套房北牆：一整排落地玻璃（上面天空、下面海、每 2 格一根窗框），兩邊收著的白紗簾
  function seaWall(B, a, w, night) {
    const z0 = 5, z1 = 4 + F, hz = 11;
    B.R(a, z0 - 1, w, z1 - z0 + 1, '#5a5f63');
    for (let j = z0; j < z1; j++) for (let i = a + 1; i < a + w - 1; i++) B.P(i, j, night ? (j < hz ? (hash(i, j) > .97 ? '#f4eed8' : '#1b2a4a') : '#1f2c4f') : j < hz ? '#cfe6ef' : hash(i, j) > .93 ? '#e8f6f8' : j < hz + 2 ? '#4fbcd0' : '#3fa9c0');
    for (let i = a + 2 * T; i < a + w - 4; i += 2 * T) B.R(i, z0, 1, z1 - z0, '#5a5f63');
    B.R(a + 1, z0, 3, z1 - z0, '#efe7d6'); B.R(a + w - 4, z0, 3, z1 - z0, '#efe7d6');
    if (!night) B.poly([[a + 4, 4 + F], [a + w - 4, 4 + F], [a + w + 2, 4 + F + 26], [a + 10, 4 + F + 26]], 'rgba(255,240,200,.16)');
  }
  // 茶室的榻榻米：照規則 X.TATAMI 的八疊（跟斜看一樣，疊緣在長邊）
  function tatamiFloor(B, a, b, w, h, six) { const I = root.XiaodaoIso, fn = I && (six ? I.tatamiGPx : I.tatamiPx); if (!fn) return false;   // six：捌的客房・松（十四疊，2026-12-16）
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) B.P(a + i, b + j, fn((i + .5) / T, (j + .5) / T, six) || '#c9c597'); return true; }
  // 捌（2026-12-16）的北牆：影音室一整面投影布幕（海邊夕陽的片，一直是放映中）、健身房一整面鏡子＋扶把、客房・松北牆東邊的壁櫥（兩扇襖，貼平牆面）
  function annexWall(B, r, w, night, pics) {
    const a = r.x0, y0 = 5, y1 = TOP - 1;
    if (r.cinema) { const sb = (r.block || []).find(q => q[4] === 'seats') || [3, 0, 4], a0 = a + Math.round((sb[0] + .5) * T), a1 = a + Math.round((sb[0] + sb[2] - .5) * T); B.R(a0 - 1, y0 - 1, a1 - a0 + 2, y1 - y0 + 2, '#1e1c22'); const sky = ['#3f3a63', '#6e4a6a', '#a95a63', '#d9785a', '#ee9d5f', '#f2b76b'];
      for (let j = y0; j < y1; j++) { const t = (j - y0) / (y1 - y0); for (let i = a0; i < a1; i++) B.P(i, j, t > .62 ? (t > .7 ? '#2f5f86' : '#3f77a0') : sky[Math.min(5, Math.floor(t / .62 * 6))]); }
      const sw = a1 - a0, A = t => a0 + Math.round(sw * t); B.R(A(.46), y0 + 6, 4, 3, '#ffe3a0'); for (let k = 0; k < 3; k++) B.R(A(.45) + k % 2, y0 + 10 + k * 2, 3, 1, '#ffd27a'); B.R(A(.8), y0 + 4, 1, 6, '#2a2438'); B.R(A(.72), y0 + 7, Math.round(sw * .14), 3, '#2a2438'); B.R(A(.15), y0 + 8, 3, 2, '#1d2a3a'); B.R(A(.15) + 1, y0 + 4, 1, 4, '#1d2a3a'); return; }
    if (r.maru) { const cx = a + r.maru * T, cy = (y0 + y1) / 2 - .5, R0 = 8; for (let y = y0 - 1; y <= y1; y++) for (let x2 = cx - 10; x2 <= cx + 10; x2++) { const d = Math.hypot(x2 + .5 - cx, y + .5 - cy); if (d > R0) continue; B.P(x2, y, d > R0 - 1 ? '#5e3c22' : night ? (y > cy + 3 ? '#2f4a3a' : '#1b2a4a') : y > cy + 3 ? '#7a9a55' : y > cy ? '#5fb9cc' : '#cfe6ef'); }   // 客房・梅：圓窗、一枝梅
      for (let k = 0; k < 9; k++) B.P(cx + 4 - k, y1 - 5 - Math.floor(k * .6), '#5e4636'); [[2, 8], [-1, 9], [-4, 11], [0, 11]].forEach(([u, v]) => { B.P(cx + u, y1 - v, '#e6909e'); B.P(cx + u + 1, y1 - v, '#f4c3ca'); }); return; }
    if (r.yu && !(pics || []).some(([p0, p1]) => p0 < r.yu[1] && p1 > r.yu[0])) { const a0 = a + r.yu[0] * T + 2, a1 = a + r.yu[1] * T - 2, m = Math.round((a0 + a1) / 2); B.R(a0 - 1, y0 - 1, a1 - a0 + 2, TOP - y0 + 1, '#5e3c22'); B.R(a0, y0, a1 - a0, TOP - y0, night ? '#a8784a' : '#54484c'); B.R(a0, TOP - 5, a1 - a0, 5, night ? '#c08a58' : '#947252'); for (let x2 = a0 + 3; x2 < a1; x2 += 4) B.R(x2, TOP - 5, 1, 5, '#785a40');   // 玄關：「湯」暖簾，後面往裡走的木地板
      B.R(a0, y0, a1 - a0, 11, '#34507c'); B.R(a0, y0, a1 - a0, 1, '#4a6a9a'); /* 平面圖太小寫不下「湯」，畫溫泉記號（一池水、三縷熱氣） */ ['....X....', '..X.X.X..', '..X.X.X..', '..X...X..', 'X.......X', 'X.......X', '.X.....X.', '..XXXXX..'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') B.P(m - 4 + i, y0 + 1 + j, '#f6efe0'); })); }
    { const win = (c0, c1, hz) => { B.R(c0 - 1, y0, c1 - c0 + 2, 15, '#f4f2ee'); for (let y = y0 + 1; y < y0 + 14; y++) for (let x2 = c0; x2 < c1; x2++) B.P(x2, y, night ? (y < hz ? '#1b2a4a' : '#22335a') : y < hz ? '#cfe6ef' : '#5fb9cc'); }, cur = (c0, c1, w2, k1, k2) => [[c0 - 1 - w2, 0], [c1 + 1, 0]].forEach(([x2]) => { B.R(x2, y0 - 1, w2, 18, k1); for (let k = 1; k < w2; k += 2) B.R(x2 + k, y0 - 1, 1, 18, k2); });   // 玖、拾的新客房和交誼廳（2026-12-23）的窗
      if (r.lan) { for (let y = TOP - 6; y < TOP; y++) for (let x2 = a; x2 < a + w; x2++) B.P(x2, y, (y - TOP) % 3 === 0 || (x2 + Math.floor((y - TOP + 6) / 3) * 4) % 8 === 0 ? '#a39b8e' : hash(x2 >> 3, y) > .5 ? '#cfc8b8' : '#c4bdae'); B.R(a, y0 - 1, w, 2, '#7c5230');
        r.lan[0].forEach(c => { const m = a + c * T; B.R(m - 9, y0 + 2, 18, 12, '#cfc8b8'); [-7, 1].forEach(u => { B.R(m + u, y0 + 4, 6, 9, '#8b8377'); B.R(m + u + 1, y0 + 3, 4, 10, night ? '#1b2a4a' : '#cfe6ef'); B.R(m + u + 1, y0 + 9, 4, 4, night ? '#22335a' : '#5fb9cc'); }); }); return; }
      if (r.bird) { const c0 = a + r.bird[0] * T, c1 = a + r.bird[1] * T; win(c0, c1, y0 + 10); B.R(c0 + 6, y0 + 8, c1 - c0 - 6, 1, '#6e4f3a'); [[14, '#8fae4a'], [25, '#6f9fc4']].forEach(([u, c]) => { B.R(c0 + u, y0 + 5, 4, 3, c); B.P(c0 + u + 4, y0 + 5, '#e8833a'); }); [1, 2].forEach(k => B.R(c0 + Math.round((c1 - c0) * k / 3), y0 + 1, 1, 13, '#f4f2ee')); cur(c0, c1, 6, '#a9cdb8', '#8fb8a2'); return; }
      if (r.flow) { r.flow.forEach(([p0, p1], n) => { const c0 = a + p0 * T, c1 = a + p1 * T; win(c0, c1, y0 + 8); B.R(c0 + T, y0 + 1, 1, 13, '#f4f2ee'); B.R(c0, y0 + 11, c1 - c0, 3, '#a8694a'); for (let x2 = c0; x2 < c1; x2++) { B.P(x2, y0 + 10, '#5e7d43'); B.P(x2, y0 + 9, hash(x2, n) > .5 ? ['#d8788a', '#f0b24a', '#b8324a', '#f6f0e4'][x2 % 4] : '#7a9a55'); } cur(c0, c1, 5, '#f3dfb8', '#dcc291'); }); return; }
      if (r.tallN) { r.tallN.forEach(([p0, p1]) => { const c0 = a + p0 * T, c1 = a + p1 * T; win(c0, c1, y0 + 9); B.R(c0 + T, y0 + 1, 1, 13, '#f4f2ee'); cur(c0, c1, 5, '#8a3a44', '#6e2a34'); }); return; } }
    if (r.wsN) { const a0 = a + r.wsN[0] * T + 3, a1 = a + r.wsN[1] * T - 3; B.R(a0 - 1, y0 + 1, a1 - a0 + 2, 11, '#6e4f34'); B.R(a0, y0 + 2, a1 - a0, 9, night ? '#f0dca4' : '#f6f0e0'); for (let x2 = a0 + 4; x2 < a1; x2 += 4) B.R(x2, y0 + 2, 1, 9, '#b89c74'); B.R(a0, y0 + 6, a1 - a0, 1, '#b89c74'); return; }   // 樓梯間：障子窗
    if (r.balc) { const a0 = a + r.balc[0] * T, a1 = a + r.balc[1] * T; B.R(a0 - 1, y0 - 1, a1 - a0 + 2, TOP - y0 + 1, '#f4f2ee'); for (let y = y0; y < TOP; y++) for (let x2 = a0; x2 < a1; x2++) B.P(x2, y, night ? (y < 13 ? '#1b2a4a' : '#22335a') : y < 11 ? '#cfe6ef' : y < 13 ? '#5fb9cc' : hash(x2, y) > .5 ? '#7a9a55' : '#5e7d43');   // 客房・蘭：往小陽台的落地門、欄杆、收著的窗簾
      B.R(a0, 13, a1 - a0, 1, '#7c5230'); for (let x2 = a0 + 2; x2 < a1; x2 += 4) B.R(x2, 13, 1, TOP - 14, '#7c5230'); for (let k = 1; k < 4; k++) B.R(a0 + Math.round((a1 - a0) * k / 4), y0, 1, TOP - y0, '#f4f2ee'); [[a0 - 8, 7], [a1 + 1, 7]].forEach(([x2, w2]) => { B.R(x2, y0 - 1, w2, TOP - y0 + 1, '#e3bfc0'); for (let k = 1; k < w2; k += 2) B.R(x2 + k, y0 - 1, 1, TOP - y0 + 1, '#cfa3a6'); }); return; }
    if (r.gym) { B.R(a + 4, y0, w - 8, y1 - y0, '#c3c8c9'); B.R(a + 5, y0 + 1, w - 10, y1 - y0 - 2, night ? '#7d8aa0' : '#b9cfd8'); for (const [t0, tw] of [[14, 5], [22, 2], [51, 7], [61, 2]]) for (let j = y0 + 1; j < y1 - 1; j++) B.R(a + t0 + Math.round((y1 - j) * .45), j, tw, 1, night ? '#93a2b8' : '#dcebf0'); B.R(a + 4, y0 + 9, w - 8, 1, '#8e9396'); return; }
    if (r.oshi) { const [c0, c1] = r.oshi, a0 = a + c0 * T, a1 = a + c1 * T, mid = Math.round((a0 + a1) / 2); B.R(a0, 4, a1 - a0, TOP - 4, '#6e4f34'); B.R(a0 + 1, 5, mid - a0 - 2, TOP - 5, '#efe6d2'); B.R(mid + 1, 5, a1 - mid - 2, TOP - 5, '#efe6d2'); B.R(a0 + 1, 12, a1 - a0 - 2, 1, '#b89c74'); B.R(mid - 3, 10, 1, 3, '#6e4f34'); B.R(mid + 2, 10, 1, 3, '#6e4f34'); }
  }
  // 比較矮的房間下面那塊（第二輪審稿：不要像走得進去的室內地板，要跟島上對得起來）：
  //   三樓衣帽間、主浴下面是二樓的屋頂：碎石、中間一塊綠屋頂（景天），外圈一道矮女兒牆
  //   庭園層茶室下面：靠茶室兩排是緣側的木板，其他是苔庭，跟庭園接在一起
  function under(B, a, b, w, h, garden, lv) {
    if (garden) { floor(B, a, b, w, h, 22, lv); const e = Math.min(h, 14); for (let j = 0; j < e; j++) for (let i = 0; i < w; i++) B.P(a + i, b + j, j === e - 1 ? '#5e3c22' : i % 6 === 5 ? '#8a5a36' : hash(Math.floor(i / 6), 9) > .5 ? '#a8784a' : '#b08254'); B.R(a, b + e, w, 1, 'rgba(30,40,30,.3)'); return; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = hash(a + i, b + j); B.P(a + i, b + j, n > .8 ? '#c3bcb0' : n < .25 ? '#9a9286' : '#aea698'); }
    const gx = a + 8, gy = b + 6, gw = w - 16, gh = h - 14; if (gw > 8 && gh > 6) { B.R(gx - 1, gy - 1, gw + 2, gh + 2, '#6f685e'); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const n = hash(gx + i, gy + j); B.P(gx + i, gy + j, n > .85 ? '#9cb96f' : n > .6 ? '#7a9a55' : n < .1 ? '#c86a5a' : '#6a8a46'); } }
    B.R(a, b + h - 3, w, 3, '#cbbd9f'); B.R(a, b + h - 3, w, 1, '#e2d8c2');
  }
  // ---- 家具（切圖、轉、影子） ----
  let ATLAS = null, COATLAS = null, loading = null;
  function load(base = 'assets/xiaodao/', ver = '', cver = '') {   // furn.png 家具、collect.png 藏品（展示櫃裡要畫）
    if (loading) return loading;
    const one = (f, v, set) => new Promise(ok => { const im = new Image(); im.onload = () => { set(im); ok(); }; im.onerror = () => ok(); im.src = base + f + (v ? '?v=' + v : ''); });
    loading = Promise.all([one('furn.png', ver, im => { ATLAS = im; }), one('collect.png', cver || ver, im => { COATLAS = im; })]);
    return loading;
  }
  const SHADOW_D = { wall: 3, rug: 0, rugone: 0, pic: 0 };
  // 一件家具畫成一張小圖（轉好方向）：回 canvas
  const tileCache = new Map();
  // 2026-12-09 陸的家具（戶外 ot1～11、三樓 cl1～7）從正上方看的小圖：R(x, y, 寬, 高, 色)、w × h 顆（一格 10 顆，背在上面 y = 0）、sw 款式色、n 款式名
  const FLAT6 = {
    // 靠背椅的白・藍（2026-12-17 加在最後的一款，furn.png 沒有這一格）：照前三款的拼圖畫——上面一條椅背、兩邊木框夾著坐墊、下面兩排深一階的椅腳
    table4: (R, w, h, sw) => { R(1, 1, 8, 1, '#f6f3ec'); R(1, 2, 8, 5, '#c9c1b3'); R(2, 2, 6, 4, sw); R(1, 7, 8, 2, '#a89f90'); },
    // 捌（2026-12-16）跑步機：深灰底座、中間一條淺灰跑帶（一條條橫紋）、兩側銀色扶邊，前端（東邊）一塊控制面板（藍色螢幕）
    gym1: (R, w, h) => { R(0, 0, w, h, '#2a2e31'); R(1, 1, w - 2, h - 2, '#4a4f55'); const m = Math.round(h / 2); R(3, m - 4, w - 13, 8, '#a8adb0'); for (let x2 = 5; x2 < w - 10; x2 += 3) R(x2, m - 4, 1, 8, '#8e9396'); R(2, m - 6, w - 11, 1, '#c3c8c9'); R(2, m + 5, w - 11, 1, '#c3c8c9'); R(w - 8, 2, 6, h - 4, '#1e2023'); R(w - 7, 4, 4, h - 8, '#3a5f80'); R(w - 7, 4, 4, 1, '#7ab8e8'); },
    // 捌的其他家具（2026-12-16 第③段）：從正上方看的小圖
    gym2: (R, w, h) => { R(1, 2, w - 2, 5, '#3d4246'); [[4, 3], [w - 7, 3]].forEach(([x2, y]) => { R(x2, y, 3, 3, '#1e2023'); R(x2 + 1, y + 1, 1, 1, '#5a5f63'); }); R(1, 7, w - 2, 1, '#c3c8c9'); [[0, 1], [w - 3, 1]].forEach(([x2]) => { R(x2, 5, 3, 5, '#1e2023'); R(x2 + 1, 5, 1, 5, '#3d4246'); });   // 後面兩根立柱、架上一根槓鈴（兩頭槓片）
      R(11, 10, 8, h - 13, '#2a2e31'); R(12, 11, 6, h - 15, '#3d4246'); R(12, 11, 6, 2, '#5a5f63'); [[3, h - 6], [w - 7, h - 6]].forEach(([x2, y]) => { R(x2, y, 4, 4, '#1e2023'); R(x2 + 1, y + 1, 2, 2, '#3d4246'); }); },   // 前面一張臥推椅、地上兩片槓片
    gym3: (R, w, h) => { R(0, 0, w, 3, '#8e9396'); R(0, 3, w, h - 4, '#5a5f63'); for (let k = 0, x2 = 1; x2 + 3 <= w - 1; k++, x2 += 4) { R(x2, 4, 3, 2, '#1e2023'); R(x2 + 1, 4, 1, 2, '#c3c8c9'); R(x2, 7, 3, 2, '#1e2023'); R(x2 + 1, 7, 1, 2, '#c3c8c9'); } },   // 靠牆的架子、一對一對的六角啞鈴（銀把手）
    gym4: (R, w, h, sw) => { R(1, 1, w - 2, h - 5, sw); R(1, 1, w - 2, 1, shade(sw, .15)); R(1, h - 4, w - 2, 3, shade(sw, -.15)); R(1, h - 3, w - 2, 1, shade(sw, -.3)); },   // 鋪開的墊子，尾端捲起來一截
    gym5: (R, w, h, sw) => { R(3, 2, 4, 6, sw); R(2, 3, 6, 4, sw); R(3, 3, 1, 2, shade(sw, .25)); R(2, 5, 6, 1, '#1e2023'); R(3, 2, 4, 1, '#1e2023'); R(4, 4, 2, 2, '#8e9396'); },   // 從上面看：圓圓的紅沙袋、一圈黑帶、中間吊鏈
    th1: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, sw); R(2, 2, w - 4, h - 4, '#cfe6ea'); R(3, 3, w - 6, h - 6, '#f6e08a'); R(4, 4, 2, 2, '#fff3c0'); R(4, 1, 2, 1, '#f0c24a'); },   // 紅色小推車、玻璃頂下面滿滿的爆米花
    sp1: (R, w, h) => { [[1, 1], [w - 6, 1]].forEach(([x2, y]) => { R(x2, y, 5, h - 3, '#2a2e31'); R(x2 + 1, y + 1, 3, 3, '#1e2023'); R(x2 + 2, y + 2, 1, 1, '#5a5f63'); R(x2, h - 2, 5, 1, '#c9a24a'); }); },   // 兩支細高的黑色喇叭
    bb1: (R, w, h, sw) => { R(2, 1, 6, 8, sw); R(1, 2, 8, 6, sw); R(3, 3, 4, 3, shade(sw, -.22)); R(3, 2, 4, 1, shade(sw, .25)); R(2, 8, 6, 1, shade(sw, -.3)); },   // 圓鼓鼓的一坨、中間一個坐過的凹痕
    wc1: (R, w, h) => { const cx = w / 2, cy = h / 2; for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const d = Math.hypot(x2 + .5 - cx, y + .5 - cy); if (d > 4.6) continue; R(x2, y, 1, 1, d > 3.7 ? '#4a4f53' : d > 3 ? '#8a5a36' : d > 2.2 ? '#4a4f53' : '#a8784a'); } R(3, 4, 2, 2, '#2f4a32'); R(3, 4, 1, 1, '#4f7a52'); R(6, 4, 1, 1, '#f6f3ec'); },   // 第③段審稿：從上面看是一個圓桶面（木色），外圈、內圈兩條鐵箍，中間一瓶酒、一個杯子
    wb1: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, '#8a6a48'); R(2, 2, w - 4, h - 4, sw); [[3, 3], [5, 3], [7, 3], [3, 6], [5, 6], [7, 6]].forEach(([x2, y], k) => { if (x2 < w - 1) R(x2 - 1, y - 1, 2, 2, k % 3 === 1 ? '#5a1f2a' : '#2f4a32'); }); },   // 淺色木箱、露出六支酒瓶的瓶口
    pt1: (R, w, h) => { R(0, 0, w, h, '#1e1c22'); R(1, 1, w - 2, 5, '#3f3a63'); R(1, 6, w - 2, 3, '#a95a63'); R(1, 9, w - 2, 3, '#2f5f86'); R(4, 5, 3, 3, '#f08a4a'); R(6, 3, 1, 6, '#1e1c22'); R(2, 13, w - 4, 1, '#f0c24a'); },   // 掛牆的海報：夕陽下一棟高樓，下面一條片名
    gl1: (R, w, h) => { R(0, 1, w, 2, '#5e3c22'); R(0, 1, w, 1, '#8a5a36'); for (let x2 = 1; x2 + 2 <= w - 1; x2 += 3) { R(x2 + 1, 3, 1, 3, '#c3c8c9'); R(x2, 6, 3, 5, '#bcd6dc'); R(x2 + 1, 7, 1, 3, '#eef6f8'); } },   // 一條木頭吊架，底下倒掛一排高腳杯
    // 玖、拾的新家具（2026-12-18 第三段）：從正上方看的小圖
    gh1: (R, w, h) => { R(6, 6, 8, 8, '#b8693f'); R(7, 7, 6, 6, '#5a4030'); [[0, 3, 9, 3], [11, 2, 9, 3], [2, 12, 8, 3], [11, 13, 8, 3], [8, 0, 3, 8], [8, 12, 3, 8]].forEach(([x, y, ww, hh]) => R(x, y, ww, hh, '#4f7a3e')); [[1, 4, 7, 1], [12, 3, 7, 1], [9, 1, 1, 6]].forEach(([x, y, ww, hh]) => R(x, y, ww, hh, '#8ab86a')); R(8, 8, 4, 4, '#8e877b'); },
    gh2: (R, w, h) => { R(1, 1, 8, 8, '#f3f1ec'); R(2, 2, 6, 6, '#cfe6ea'); R(3, 3, 2, 2, '#6e9a53'); R(5, 5, 2, 2, '#7a9a55'); R(3, 3, 1, 1, '#b8324a'); R(6, 5, 1, 1, '#b8324a'); },
    gh3: (R, w, h, sw) => { R(11, 11, 8, 8, '#3d4246'); R(2, 2, 14, 14, shade(sw, -.2)); R(3, 3, 12, 12, sw); R(5, 6, 8, 8, '#efe6d2'); R(15, 15, 2, 2, '#5a5f63'); },
    gh4: (R, w, h, sw) => { R(1, 2, 8, 6, sw); [[2, 3], [4, 4], [6, 3]].forEach(([x, y]) => R(x, y, 2, 2, '#b8693f')); R(3, 5, 3, 2, '#c98a4a'); R(8, 2, 1, 6, shade(sw, .2)); },
    gh5: (R, w, h) => { R(0, 0, w, 2, '#c9a46a'); R(1, 2, w - 2, h - 3, '#a8784a'); R(3, 3, 7, 4, '#5a4030'); R(12, 4, 3, 3, '#b8693f'); R(15, 4, 3, 3, '#b8693f'); R(6, 4, 1, 1, '#7a9a55'); },
    lb1: (R, w, h, sw) => { R(0, 0, w, h - 1, sw); for (let x = 1; x < w - 1; x += 4) R(x, h - 3, 3, 1, '#e6cc86'); R(9, 7, 3, 3, '#f3ead6'); },
    lb2: (R, w, h, sw) => { R(1, 2, w - 2, h - 4, sw); R(1, 2, w - 2, 1, '#c9a24a'); [9, 20, 31].forEach(x => { R(x - 2, 8, 4, 4, '#f3ead6'); R(x - 1, 9, 2, 2, '#c9a24a'); }); R(4, 4, 6, 3, '#f6f1e4'); R(24, 12, 5, 3, '#7a2e38'); },
    lb3: (R, w, h) => { ['#7a2e38', '#2f4166', '#c9a54e'].forEach((c, k) => R(2 + k, 2 + k, 6 - k, 6 - k, c)); R(4, 4, 2, 2, '#f6f3ec'); },
    bq1: (R, w, h, sw) => { [13, 25, 37, 49, 61].forEach(x => { R(x, 0, 8, 7, '#5e3c22'); R(x + 1, 2, 6, 4, '#7a2e38'); R(x, 23, 8, 7, '#5e3c22'); R(x + 1, 24, 6, 4, '#7a2e38'); }); [[0, 11], [72, 11]].forEach(([x, y]) => { R(x, y, 7, 8, '#5e3c22'); R(x + 1, y + 1, 5, 6, '#7a2e38'); });
      R(9, 8, 62, 14, shade(sw, -.12)); R(10, 9, 60, 12, sw); R(12, 14, 56, 2, '#e6dcc6'); [18, 30, 42, 54, 66].forEach(x => { R(x - 2, 10, 4, 3, '#ffffff'); R(x - 2, 17, 4, 3, '#ffffff'); }); [22, 40, 58].forEach(x => { R(x - 2, 13, 4, 4, '#b8324a'); R(x - 1, 14, 1, 1, '#f3efe6'); }); },
    bq2: (R, w, h) => { R(1, 1, 8, 8, '#f3efe6'); R(2, 2, 6, 6, '#e8f2f4'); R(3, 3, 4, 4, '#e6cc86'); R(4, 4, 2, 2, '#f6e3a0'); },
    bq3: (R, w, h, sw) => { R(2, 1, 6, 18, sw); R(3, 2, 4, 16, '#f6f3ec'); R(3, 8, 4, 6, shade(sw, .15)); R(4, 10, 2, 2, '#ffffff'); R(3, 3, 2, 2, '#4a1e24'); },
    bq4: (R, w, h, sw) => { R(2, 2, 6, 6, '#e6e0d4'); R(1, 1, 8, 8, sw); R(2, 3, 2, 2, '#ffffff'); R(6, 2, 2, 2, shade(sw, -.15)); R(4, 6, 2, 2, '#5e8a46'); },
    tw1: (R, w, h, sw) => { R(3, 3, 4, 4, shade(sw, -.25)); R(2, 2, 6, 5, sw); R(3, 0, 2, 3, '#1e2023'); R(5, 0, 2, 3, '#1e2023'); R(7, 4, 2, 1, '#c3c8c9'); },
    gr1: (R, w, h) => { R(0, 2, w, h - 4, '#c9a24a'); R(2, 4, w - 4, h - 8, '#f3ead6'); for (let k = 0; k < 10; k++) R(3 + (k % 5) * 5, 5 + Math.floor(k / 5) * 4, 3, 2, k === 9 ? '#6f9a8a' : '#8a5a36'); },
    gr2: (R, w, h, sw) => { R(3, 3, 14, 14, shade(sw, -.08)); R(5, 5, 10, 10, sw); R(7, 7, 6, 6, shade(sw, -.15)); R(8, 6, 4, 2, '#e6cc86'); R(2, 13, 4, 4, shade(sw, -.3)); },
    gr3: (R, w, h) => { const c = (w - 1) / 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x - c, dy = y - c, r = Math.hypot(dx, dy); if (r > c) continue; const a = Math.atan2(dy, dx), k8 = a / (Math.PI / 4), fr = Math.abs(k8 - Math.round(k8)), main = Math.round(k8) % 2 === 0, st = r < (main ? c * .78 : c * .5) * (1 - fr * 2.4) + 1;
      R(x, y, 1, 1, r > c - 2 ? '#5a5f63' : r > c - 4 ? '#c9a24a' : st ? (main && Math.round(k8) === -2 ? '#f6d872' : main ? '#c9a24a' : '#8e9396')   /* 北尖亮金（第四段審稿：朱色只給三樣） */ : '#f3efe6'); } },
    gr4: (R, w, h, sw) => { R(1, 1, 8, 7, sw); R(3, 2, 4, 3, '#f6f1e4'); R(4, 5, 2, 2, '#c9a24a'); R(1, 0, 8, 1, shade(sw, .15)); },
    gr5: (R, w, h, sw) => { R(2, 2, 6, 6, sw); R(3, 3, 4, 4, '#3a3028'); [[3, 3, '#2f4166'], [5, 4, '#7a2e38'], [4, 5, '#d4a83c']].forEach(([x, y, c]) => R(x, y, 1, 1, c)); },
    dn1: (R, w, h, sw) => { R(15, 0, 10, 8, '#5a3424'); R(17, 1, 6, 5, '#7a4a34'); R(15, 22, 10, 8, '#5a3424'); R(17, 24, 6, 5, '#7a4a34'); R(2, 8, 36, 14, sw); R(4, 10, 32, 10, '#c9a24a'); R(5, 11, 30, 8, '#6e2430'); R(18, 14, 4, 2, '#f3ead6'); R(8, 13, 5, 4, '#f3efe6'); R(28, 15, 4, 3, '#f3efe6'); },
    gu1: (R, w, h, sw) => { R(2, 1, 16, 8, sw); R(3, 2, 14, 6, '#8a5a36'); R(7, 2, 1, 6, '#5e3c22'); R(13, 2, 1, 6, '#5e3c22'); R(9, 4, 2, 2, '#f0c24a'); },
    gu2: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(2, 2, 6, 4, '#6e4528'); R(3, 3, 1, 1, '#e3eef1'); R(5, 3, 1, 1, '#e3eef1'); R(6, 4, 1, 1, '#f6f3ec'); },
    gu3: (R, w, h) => { R(4, 2, 2, 1, '#c9a24a'); R(2, 4, 6, 9, '#7a2e38'); R(3, 7, 4, 1, '#f6efe0'); R(3, 9, 4, 1, '#f6efe0'); },
    pr1: (R, w, h, sw) => { R(1, 2, 8, 2, sw); R(2, 0, 1, 9, '#3d4246'); R(5, 0, 1, 9, '#5a3a2a'); R(7, 0, 1, 9, '#2f4166'); R(4, 6, 4, 3, '#3f6fa0'); },
    pr2: (R, w, h, sw) => { R(1, 1, 8, 8, '#2a3350'); for (let y = 2; y < 8; y += 2) for (let x = 2; x < 8; x += 2) R(x, y, 1, 1, sw); R(6, 6, 3, 3, '#e8833a'); },
    pr3: (R, w, h, sw) => { R(1, 1, 1, 8, '#a8784a'); R(18, 1, 1, 8, '#a8784a'); R(2, 3, 16, 4, sw); R(3, 4, 14, 2, shade(sw, .15)); R(4, 5, 12, 1, '#ffffff'); R(15, 7, 3, 2, '#3d4246'); },
    ot1: (R, w, h, sw, n) => { R(0, 0, w, h, '#7c5230'); R(1, 1, w - 2, h - 2, '#a8784a'); for (let y = 3; y < h - 1; y += 3) R(1, y, w - 2, 1, '#8a5a36'); R(2, 1, w - 4, 7, sw); R(2, 9, w - 4, h - 11, sw); if (n === '藍白條紋') for (let x2 = 2; x2 < w - 2; x2 += 2) R(x2, 1, 1, h - 3, '#f2efe6'); R(2, 8, w - 4, 1, '#7c5230'); },
    ot2: (R, w, h, sw, n) => { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const dx = x2 + .5 - w / 2, dy = y + .5 - h / 2, d = Math.hypot(dx, dy); if (d > w / 2 - .5) continue; const seg = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 8); R(x2, y, 1, 1, d > w / 2 - 1.5 ? '#5a5650' : n === '藍白條紋' && seg % 2 ? '#f2efe6' : seg % 2 ? sw : shade(sw, .08)); } R(w / 2 - 1, h / 2 - 1, 2, 2, '#e9e3d6'); },
    ot3: (R, w, h, sw) => { R(0, 0, w, 10, '#5a5f63'); R(0, 0, 10, h, '#5a5f63'); R(3, 3, w - 6, 7, sw); R(3, 3, 7, h - 6, sw); for (let x2 = 13; x2 < w - 3; x2 += 11) R(x2, 3, 1, 7, '#a8a296'); for (let y = 19; y < h - 3; y += 9) R(3, y, 7, 1, '#a8a296'); R(0, 0, w, 3, '#4a4f53'); R(0, 0, 3, h, '#4a4f53'); },   // 2026-12-10：前面的柚木矮桌拿掉（圍起來那塊可以自己擺茶几、火盆桌）
    ot4: (R, w, h) => { R(0, 0, w, h, '#ece8df'); R(1, 1, w - 2, h - 2, '#f8f6f1'); [[0, 0], [w - 2, 0], [0, h - 2], [w - 2, h - 2]].forEach(([x2, y]) => R(x2, y, 2, 2, '#d6d1c7')); R(5, 5, w - 10, h - 10, '#e0dbd0'); R(6, 6, w - 12, h - 12, '#fbf8f1'); R(7, 7, 7, 3, '#efe6d2'); R(16, 7, 7, 3, '#efe6d2'); R(8, 17, w - 16, 6, '#cfe0ea'); },
    ot5: (R, w, h, sw, n) => { const wd = n === '白' ? '#efe9dc' : '#a8784a'; R(0, 0, w, 4, '#7c5230'); R(0, 4, w, 7, wd); R(0, 4, w, 2, '#e6e1d6'); [[5, 13], [20, 13]].forEach(([x2, y]) => { R(x2, y, 5, 5, '#7c5230'); R(x2 + 1, y + 1, 3, 3, '#a8784a'); }); },
    ot6: (R, w, h, sw) => { R(0, 0, w, h, shade(sw, -.2)); R(1, 1, w - 2, h - 2, sw); R(4, 8, w - 8, 4, '#2a2622'); for (let x2 = 5; x2 < w - 5; x2 += 2) R(x2, 9, 1, 2, x2 % 4 ? '#f08a2c' : '#f6c24e'); },
    ot7: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, '#8e8a84'); for (let x2 = 2; x2 < w - 2; x2 += 2) R(x2, 2, 1, h - 4, '#5a5f63'); R(4, 2, 2, 3, sw); R(3, 5, 4, 3, '#8e9396'); },
    ot8: (R, w, h, sw) => { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const d = Math.hypot(x2 + .5 - w / 2, y + .5 - h / 2); if (d < w / 2 - .3 && d > 1.6) R(x2, y, 1, 1, d > w / 2 - 1.3 ? shade(sw, -.2) : sw); else if (d <= 1.6) R(x2, y, 1, 1, '#5fa8b8'); } R(4, 7, 2, 3, sw); R(4, 8, 1, 1, '#2c2c2c'); },
    ot9: (R, w, h, sw) => { R(2, 2, 6, 6, sw); [[1, 3], [3, 1], [5, 2], [6, 5], [2, 6], [4, 4]].forEach(([x2, y]) => R(x2, y, 3, 3, '#8ea47a')); R(3, 3, 1, 1, '#4a3a5e'); R(6, 6, 1, 1, '#4a3a5e'); },
    ot10: (R, w, h, sw) => { R(2, 2, 6, 6, sw); [[1, 3], [3, 1], [5, 2], [6, 5], [2, 6], [4, 4]].forEach(([x2, y]) => R(x2, y, 3, 3, '#4f8a3a')); R(3, 3, 2, 2, '#f2d24a'); R(6, 6, 2, 2, '#f2d24a'); },
    ot11: (R, w, h, sw, n, j) => { [5, 15, 25].forEach(x2 => { R(x2 - 2, 3, 4, 4, '#8e8a84'); R(x2 - 1, 4, 2, 2, '#7c5a3a'); }); const a0 = j && j.s ? 0 : 5, a1 = j && j.e ? 30 : 25; R(a0, 5, a1 - a0, 1, '#3d3a35'); for (let x2 = a0 + 1; x2 < a1; x2 += 3) R(x2, 6, 1, 1, n === '彩色' ? ['#e0442e', '#f0c24a', '#5fc66a', '#4fb6e0'][(x2 / 3 | 0) % 4] : '#f6e7b0'); },
    cl1: (R, w, h, sw, n) => { const wd = n === '白' ? '#efe9dc' : '#6e4a30'; R(0, 0, w, h, shade(wd, -.2)); R(1, 1, w - 2, h - 2, wd); R(3, 3, w - 6, h - 6, '#3a2f4a'); R(3, 3, w - 6, 1, '#dfeef2'); [[6, 6, '#c9a24a'], [12, 8, '#c3c8c9'], [8, 12, '#e0a8b0']].forEach(([x2, y, cc]) => R(x2, y, 2, 2, cc)); },
    cl2: (R, w, h, sw, n) => { const wd = n === '胡桃木' ? '#6e4a30' : '#efe9dc'; R(0, 0, w, 9, wd); R(0, 8, w, 1, shade(wd, -.25)); const SH = ['#3d4246', '#a8473c', '#c9a54e', '#45557a', '#e9e3d6', '#7d5a3a']; for (let x2 = 2; x2 < w - 2; x2 += 4) { R(x2, 2, 1, 5, SH[(x2 / 4 | 0) % 6]); R(x2 + 2, 2, 1, 5, SH[(x2 / 4 | 0) % 6]); } },
    cl3: (R, w, h, sw, n) => { const fr = n === '黑框' ? '#3d4246' : '#c9a24a'; R(2, 4, 6, 2, fr); R(3, 4, 4, 1, '#cfe2e8'); R(4, 6, 2, 3, shade(fr, -.2)); },
    cl4: (R, w, h, sw, n) => { const mt = n === '黃銅' ? '#c9a24a' : '#3d4246'; R(1, 1, 2, 7, mt); R(w - 3, 1, 2, 7, mt); R(2, 4, w - 4, 1, mt); const cs = ['#f3f1ec', '#45557a', '#a8473c', '#c9b48a', '#3d4246', '#7d9a8c']; for (let x2 = 4; x2 < w - 4; x2 += 3) R(x2, 3, 2, 3, cs[(x2 / 3 | 0) % 6]); },
    cl5: (R, w, h, sw) => { R(0, 0, w, h, shade(sw, -.25)); R(1, 1, w - 2, h - 2, sw); R(1, 1, w - 2, 1, shade(sw, .15)); [5, 10, 15].forEach(x2 => R(x2, 4, 1, 1, shade(sw, -.3))); },
    cl6: (R, w, h, sw) => { R(0, 0, w, h, '#c9a24a'); R(1, 1, w - 2, h - 2, sw); R(1, 1, w - 2, 1, shade(sw, .18)); R(10, 2, 6, 7, '#45557a'); },
    ot12: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, sw); R(2, 2, w - 4, h - 4, '#2a2622'); for (let x2 = 3; x2 < w - 3; x2 += 2) R(x2, 3, 1, h - 6, x2 % 4 ? '#c84a2a' : '#5a4a42'); [4, 8, 12].forEach(x2 => R(x2, 3, 2, h - 6, '#a8473c')); },
    cl8: (R, w, h, sw, n) => { const cab = n === '白石' ? '#e6e0d4' : '#6e4a30'; R(0, 1, w, 8, '#f6f4ef'); R(0, 8, w, 1, cab); [7, 23].forEach(x2 => { R(x2 - 3, 3, 6, 4, '#c6d4da'); R(x2, 1, 1, 2, '#c3c8c9'); }); R(14, 3, 2, 2, '#5e8a46'); },
    w1: (R, w, h, sw) => { R(1, 2, w - 2, h - 4, '#8a5a36'); R(2, 3, w - 4, h - 6, '#a8784a'); R(4, 3, 4, 4, sw); R(5, 4, 2, 2, '#7a9a3a'); R(9, 4, 2, 2, '#e6d9b0'); R(13, 3, 3, 3, '#2a2622'); R(3, 7, 14, 1, '#c9b48a'); },
    w2: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, shade(sw, -.2)); R(2, 2, w - 4, h - 4, sw); R(4, 4, 2, 2, '#d4a83c'); [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].forEach(([x2, y]) => R(x2, y, 1, 1, '#d4a83c')); },
    w3: (R, w, h) => { R(2, 1, 6, 1, '#6e4528'); R(3, 2, 4, 12, '#7c5a3a'); R(4, 4, 2, 8, '#ece6d4'); R(4, 5, 1, 1, '#2a2622'); R(5, 7, 1, 1, '#2a2622'); R(4, 9, 1, 1, '#2a2622'); R(2, 14, 6, 1, '#6e4528'); },
    w4: (R, w, h, sw) => { R(2, 2, 6, 6, sw); R(3, 3, 4, 4, '#f6e7b0'); R(4, 3, 2, 4, '#e6c880'); },
    w5: (R, w, h, sw) => { if (sw === '#d9c09a') { R(0, 0, w, 9, sw); R(0, 8, w, 1, shade(sw, -.3)); R(1, 1, w - 2, 1, shade(sw, .12)); R(w / 2, 1, 1, 7, shade(sw, -.15)); return; }   // 桐木款（柒第一輪審稿）：從上面看只看到櫃頂
      R(0, 0, w, 9, sw); R(0, 8, w, 1, shade(sw, -.3)); R(2, 2, 7, 5, shade(sw, -.25)); R(11, 3, 7, 4, shade(sw, -.25)); R(4, 3, 3, 3, '#a8553a'); R(13, 4, 2, 2, '#3f6b55'); },
    w6: (R, w, h, sw) => { R(3, 3, 4, 4, '#8a5a36'); R(4, 4, 2, 2, '#7a9a52'); R(3, 2, 2, 2, '#3d6e2c'); R(6, 4, 2, 2, sw); },
    g1: (R, w, h) => { R(1, 1, 8, 8, '#6f685e'); R(2, 2, 6, 6, '#a39b8e'); R(3, 3, 4, 4, '#8b8377'); R(4, 4, 2, 2, '#bdb6aa'); },
    g2: (R, w, h) => { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const d = Math.hypot(x2 + .5 - w / 2, y + .5 - h / 2); if (d < w / 2 - .5) R(x2, y, 1, 1, d > w / 2 - 1.5 ? '#6f685e' : (x2 + y) % 5 === 0 ? '#8b8377' : '#a39b8e'); } R(w / 2 - 1, h / 2 - 1, 2, 2, '#bdb6aa'); },
    g3: (R, w, h) => { R(1, 3, 8, 4, '#5a5f63'); [[1, 2, 4, 3], [5, 1, 4, 3], [3, 5, 4, 3]].forEach(([x2, y, ww, hh]) => R(x2, y, ww, hh, '#3d5630')); R(2, 2, 2, 1, '#5d7c43'); },
    g4: (R, w, h) => { R(1, 3, 8, 4, '#5a5f63'); [[1, 2, 4, 3], [5, 1, 4, 3], [3, 5, 4, 3]].forEach(([x2, y, ww, hh]) => R(x2, y, ww, hh, '#c8642f')); R(2, 2, 2, 1, '#e08a4a'); },
    g5: (R, w, h) => { R(2, 1, 6, 6, '#8b8377'); R(3, 2, 4, 4, '#3d6a66'); R(4, 3, 1, 1, '#bfe6e2'); R(1, 0, 3, 1, '#8e8a4e'); R(3, 8, 4, 2, '#a39b8e'); },
    g6: (R, w, h) => { R(2, 6, 5, 3, '#8b8377'); R(3, 7, 3, 1, '#3d6a66'); R(4, 1, 2, 6, '#7a9a52'); R(4, 1, 2, 1, '#e6d9b0'); R(3, 3, 1, 2, '#7a7444'); R(6, 3, 1, 2, '#7a7444'); },
    g7: (R, w, h, sw) => { for (let x2 = 0; x2 < w; x2++) R(x2, 3, 1, 3, x2 % 2 ? shade(sw, -.26) : shade(sw, -.14)); R(0, 6, w, 1, shade(sw, -.32)); [0, w - 2].forEach(x2 => R(x2, 2, 2, 5, shade(sw, -.45))); for (let x2 = 5; x2 < w - 3; x2 += 5) R(x2, 6, 1, 1, '#1e1c16'); },   // 建仁寺垣：密排的竹片、前面押縁、兩端粗柱
    g12: (R, w, h, sw) => { if (sw === '#6e5a44') { R(0, 0, w, h, '#7a5e44'); for (let x2 = 2; x2 < w; x2 += 3) R(x2, 0, 1, h, '#8e7052'); R(0, h - 1, w, 1, '#4e3a28'); return; }   // 腰掛：附小屋簷的從上面只看到屋簷
      R(1, 2, w - 2, 6, '#b08458'); R(1, 7, w - 2, 1, '#8a6440'); R(1, 2, w - 2, 1, '#c89c70'); [5, 11, 15].forEach(x2 => R(x2, 4, 2, 1, '#97704a')); },
    g9: (R, w, h) => { R(w / 2 - 1, h / 2 - 1, 3, 3, '#6e4528'); [[2, 4, 7, 5], [11, 2, 7, 5], [4, 11, 8, 5], [12, 12, 6, 5], [8, 7, 5, 4]].forEach(([x2, y, ww, hh], n) => { R(x2, y, ww, hh, n === 4 ? '#5d7c43' : '#3d5630'); R(x2, y, ww - 2, 1, '#5d7c43'); R(x2 + 1, y + hh - 1, ww - 1, 1, '#2f4226'); }); },   // 黑松：從上面看幾團雲朵枝
    g10: (R, w, h) => { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const d = Math.min(Math.hypot(x2 - 6, y - 7), Math.hypot(x2 - 13, y - 6), Math.hypot(x2 - 9, y - 13)); if (d < 5.5 && hash(x2, y) > .08) R(x2, y, 1, 1, d > 4.5 ? '#a84a26' : hash(y, x2) > .8 ? '#e08a4a' : '#c8642f'); } },   // 紅楓：三團橘紅的樹冠
    g11: (R, w, h) => { R(0, 1, w, 8, '#5e7a40'); [[2, 3], [5, 6], [8, 2], [11, 5], [14, 3], [17, 6]].forEach(([x2, y]) => { R(x2 - 1, y - 1, 3, 3, '#5d7c43'); R(x2, y, 1, 1, '#9cb96f'); R(x2 + 1, y + 1, 1, 1, '#3d5630'); }); },   // 竹林：苔地上一根根竹子、葉子

    g8: (R, w, h, sw) => { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const d = Math.hypot((x2 + .5 - w / 2) / 1.1, y + .5 - h / 2); if (d < 3.8) R(x2, y, 1, 1, d > 3 ? shade(sw, -.25) : x2 + y < 8 ? shade(sw, .15) : sw); } },
    koi1: (R, w, h) => koiFlat((x2, y, c) => R(x2, y, 1, 1, c), 0, 3, 'k', 0),
    koi2: (R, w, h) => koiFlat((x2, y, c) => R(x2, y, 1, 1, c), 0, 3, 's', 0),
    koi3: (R, w, h) => koiFlat((x2, y, c) => R(x2, y, 1, 1, c), 0, 3, 'g', 0),
    turf1: (R, w, h) => turfFlat(R, w, h), turf2: (R, w, h) => turfFlat(R, w, h), turf3: (R, w, h) => turfFlat(R, w, h), turf4: (R, w, h) => turfFlat(R, w, h),   // 人工草皮地墊（商店小圖；房間裡的在 drawFurn 照畫布座標畫）
    valentine1: (R, w, h, sw) => { const d = shade(sw, -.26), l = shade(sw, .3), q = shade(sw, .1), E = (y, rx, ry, cy, m) => { const t = y >= cy ? 1 : Math.sqrt(Math.max(0, 1 - ((cy - y - .5) / ry) ** 2)); return Math.round(rx * t); };
      for (let y = 1; y < 29; y++) { const a = E(y, 19, 17, 18), b = y < 3 ? 0 : E(y, 17, 15, 18), c = y < 6 ? 0 : E(y, 15, 12, 18), e = y < 13 ? 0 : E(y, 8, 6, 19); if (a) { const p = y > 27 ? d : l; R(20 - a, y, a - b, 1, p); R(20 + b, y, a - b, 1, p); } if (b) { R(20 - b, y, b - c, 1, d); R(20 + c, y, b - c, 1, d); } if (c) { const p = y > 27 ? sw : q; if (e) { R(20 - c, y, c - e, 1, p); R(20 + e, y, c - e, 1, p); } else R(20 - c, y, c * 2, 1, p); } }
      for (let i = -5; i < 6; i++) { const t = i * .3; R(Math.round(20 + 16 * Math.sin(t)), Math.round(18 - 13.6 * Math.cos(t)), 1, 1, l); }
      for (let y = -5; y < 6; y++) { const r = Math.round(Math.sqrt(30 - y * y)); R(20 - r, 20 + y, r * 2, 1, y > 3 ? '#ddd2bf' : '#fdfaf3'); } R(19, 21, 2, 2, '#c39a4e'); R(19, 21, 1, 1, '#ffb45a'); R(22, 19, 2, 2, '#b8d0d6'); R(17, 17, 3, 2, '#d8cfc0'); },   // 半圓卡座：外圈亮滾邊、椅背、坐墊，中間白桌巾小圓桌和一根蠟燭
    valentine2: (R, w, h, sw) => { const d = shade(sw, -.24), l = shade(sw, .28), q = shade(sw, .1); R(1, 1, 38, 18, d); R(3, 1, 34, 4, sw); R(3, 1, 34, 1, l); R(1, 3, 5, 16, sw); R(1, 3, 2, 16, l); R(34, 3, 5, 16, sw); R(34, 3, 2, 16, l);
      [6, 15, 25].forEach((x, i) => { const wd = i === 1 ? 10 : 9; R(x, 6, wd - (i < 2 ? 1 : 0), 12, i === 1 ? sw : q); R(x, 18, wd - (i < 2 ? 1 : 0), 1, l); }); R(17, 10, 5, 5, shade(sw, -.1));
      [[7, 5], [16, 6], [26, 5]].forEach(([x, y]) => { R(x, y, 7, 3, q); R(x, y, 7, 1, l); R(x, y + 3, 7, 1, d); }); },   // 三人絨布沙發：兩邊圓扶手、三個靠墊、中間那塊坐墊凹下去
    valentine18: (R, w, h, sw) => { const cr = sw === '#ead9bd', t = cr ? '#8a3448' : '#ead9bd', rs = cr ? ['#8a3448', '#cf8590'] : sw === '#6f4a38' ? ['#bd6f7c', '#efbcba'] : ['#e0b3a8', '#fbeade']; R(0, 0, w, h, shade(sw, -.18)); R(1, 1, w - 2, h - 2, t); R(3, 3, w - 6, h - 6, sw); R(4, 4, w - 8, 1, t); R(4, h - 5, w - 8, 1, t); R(4, 4, 1, h - 8, t); R(w - 5, 4, 1, h - 8, t);
      [[7, 7, 1, 1], [w - 8, 7, -1, 1], [7, h - 8, 1, -1], [w - 8, h - 8, -1, -1]].forEach(([x, y, a, b]) => { R(x + a * 4 - 1, y - 1, 3, 2, '#7d9a68'); R(x - 1, y + b * 4 - 1, 2, 3, '#7d9a68'); R(x - 2, y - 3, 5, 7, rs[0]); R(x - 3, y - 2, 7, 5, rs[0]); R(x - 1, y - 2, 3, 1, rs[1]); R(x - 2, y - 1, 1, 3, rs[1]); R(x, y, 1, 1, rs[1]); R(x + 1, y + 2, 1, 1, rs[1]); }); },   // 玫瑰滾邊大地毯：兩圈滾邊、四個角各一朵玫瑰
    valentine19: (R, w, h, sw) => { const cut = (x, y) => [[31.2, 9.3, 4.6], [24.2, 13.8, 4.8], [18.8, 21, 4.6]].some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r) || x + y > 39.6, l = shade(sw, .24), d = shade(sw, -.22);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (cut(x + .5, y + .5)) continue; const a = Math.floor(x * 4 / w), b = Math.floor(y * 3 / h), x0 = Math.ceil(a * w / 4), y0 = Math.ceil(b * h / 3), x1 = Math.ceil((a + 1) * w / 4) - 1, y1 = Math.ceil((b + 1) * h / 3) - 1; R(x, y, 1, 1, x === x1 || y === y1 ? d : x === x0 || y === y0 ? l : sw); }
      R(28, 15, 2, 1, sw); R(27, 18, 1, 1, sw); R(24, 19, 1, 1, d); },   // 咬過一口的地毯：4×3 塊巧克力，右下角一個缺口（透到地板）、幾顆碎屑
    valentine4: (R, w, h, sw) => { const O = (q, col) => { for (let y = -q; y <= q; y++) { const p = Math.round(Math.sqrt((q + .3) ** 2 - y * y)); R(5 - p, 5 + y - 1, p * 2, 1, col); } }; O(4, '#efe9dd'); O(3, shade(sw, -.12)); [[2, 2], [7, 2], [1, 5], [8, 5], [3, 7], [6, 7]].forEach(([x, y]) => R(x, y, 1, 1, '#c4505a')); O(2, '#faf7f0'); O(1, sw); R(4, 3, 1, 1, shade(sw, .4)); },   // 巧克力噴泉：白盆、一圈草莓、中間三層
    valentine5: (R, w, h, sw) => { const d = shade(sw, -.24), l = shade(sw, .28); [[1, 0], [21, 1]].forEach(([x, m]) => { R(x, 5, 8, 10, d); R(x + (m ? 0 : 2), 6, 6, 8, shade(sw, .08)); R(m ? 27 : 1, 5, 2, 10, sw); R(m ? 28 : 1, 5, 1, 10, l); }); R(26, 6, 3, 8, '#b9966a'); R(26, 10, 3, 1, '#8e7048'); R(22, 8, 3, 4, '#d8a9a4');
      R(9, 4, 12, 12, '#ddd2bf'); R(9, 4, 12, 11, '#fdfaf3'); [[10, 0], [16, 1]].forEach(([x, m]) => { R(x + 1, 8, 2, 4, '#c9bda9'); R(x, 9, 4, 2, '#c9bda9'); R(x + 1, 9, 2, 2, '#fffdf8'); R(x + 1 + m, 10, 1, 1, '#9a5a40'); }); R(10, 13, 4, 1, '#858b94'); R(10, 14, 4, 1, '#a8adb4'); R(14, 5, 2, 2, '#c39a4e'); R(14, 5, 1, 1, '#ffb45a'); },   // 一個人的雙人套餐：兩張椅子、白桌巾、兩個空盤，右邊椅子披外套放包包
    valentine11: (R, w, h, sw) => { R(0, 0, 10, 10, '#6a4630'); R(0, 0, 10, 9, '#8d6549'); const d = shade(sw, -.24); ['.xx..xx.', 'xxxxxxxx', 'xxxxxxxx', '.xxxxxx.', '..xxxx..', '...xx...'].forEach((q, y) => [...q].forEach((c, x) => { if (c === 'x') R(1 + x, 2 + y, 1, 1, sw); })); ['.o.oo.o.', '.o.o.o..', '..o.o...', '...o....'].forEach((q, y) => [...q].forEach((c, x) => { if (c === 'o') R(1 + x, 3 + y, 1, 1, '#e2d2b2'); })); R(6, 4, 1, 1, '#7fc4a2'); R(4, 7, 2, 1, d); },   // 前夫留下的巧克力：小茶几上的心形盒，剩一顆薄荷
    valentine13: (R, w, h, sw) => { const d = shade(sw, -.2), l = shade(sw, .22); R(2, 2, 6, 6, d); R(1, 3, 8, 3, d); R(2, 7, 2, 2, l); R(6, 7, 2, 2, l); R(2, 1, 6, 5, sw); R(1, 0, 2, 2, sw); R(7, 0, 2, 2, sw); R(4, 4, 2, 2, l); R(4, 4, 2, 1, '#4e3a34'); R(2, 3, 1, 1, '#4e3a34'); R(7, 3, 1, 1, '#4e3a34'); },   // 坐對面的大熊
    valentine3: (R, w, h, sw) => { R(1, 1, 8, 8, '#6b4630'); R(1, 1, 8, 7, '#8a5a36'); R(3, 1, 5, 6, '#3f4a5e'); R(2, 2, 7, 4, '#3f4a5e'); R(5, 3, 1, 2, '#a4485c'); const d = shade(sw, -.25), l = shade(sw, .3); R(4, 1, 2, 2, sw); R(2, 6, 6, 1, sw); R(1, 7, 8, 2, sw); R(2, 7, 6, 1, d); R(1, 9, 8, 1, l); },   // 大喇叭留聲機：方櫃、唱片，喇叭朝前
    valentine8: (R, w, h, sw) => { const d = shade(sw, -.2), l = shade(sw, .4); R(3, 1, 4, 8, sw); R(1, 3, 8, 4, sw); R(2, 2, 6, 6, sw); R(3, 1, 1, 2, l); R(1, 3, 2, 1, l); R(6, 1, 1, 2, d); R(7, 6, 2, 1, d); R(3, 7, 1, 2, d); R(3, 3, 4, 4, l); R(4, 4, 2, 2, '#c39a4e'); },   // 花瓣玻璃吊燈
    valentine9: (R, w, h, sw) => { R(1, 1, 8, 8, '#98a2a8'); R(2, 0, 6, 10, '#98a2a8'); R(0, 2, 10, 6, '#98a2a8'); R(1, 2, 8, 6, '#4c6647'); R(2, 1, 6, 8, '#4c6647'); [[2, 1], [5, 1], [1, 4], [4, 4], [7, 4], [2, 7], [5, 7]].forEach(([x, y]) => { R(x, y, 2, 2, sw); R(x, y, 1, 1, shade(sw, .4)); }); },   // 一整桶玫瑰
    valentine12: (R, w, h, sw) => { R(0, 1, 10, 8, shade(sw, -.2)); R(0, 1, 10, 7, sw); R(1, 2, 8, 5, '#5e4a3a'); R(1, 2, 3, 2, '#8a5a3c'); R(5, 2, 4, 2, '#d8a9a4'); R(7, 5, 2, 2, '#ead9bd'); R(1, 4, 5, 3, '#f4d256'); R(3, 4, 1, 3, '#b33a2f'); R(2, 5, 3, 1, '#b33a2f'); R(0, 9, 10, 1, '#5a504a'); },   // 二月十五的購物籃：黃貼紙
    valentine17: (R, w, h, sw) => { [2, 22].forEach(x => { R(x + 2, 2, 3, 1, sw); R(x + 1, 3, 5, 3, sw); R(x, 6, 7, 3, sw); [1, 3, 5].forEach(i => R(x + i, 4, 1, 5, shade(sw, .24))); R(x, 9, 7, 1, shade(sw, -.25)); R(x + 3, 10, 1, 3, '#c39a4e'); R(x + 4, 13, 2, 1, '#c39a4e'); R(x + 6, 9, 1, 5, '#94702f'); }); },   // 餐廳壁燈一對
    valentine20: (R, w, h, sw) => { R(1, 1, 18, 2, shade(sw, -.12)); R(1, 1, 18, 1, shade(sw, .12)); [[4, 0], [6, -.1], [8, .06]].forEach(([y, f]) => R(1, y, 18, 1, shade(sw, f || .001))); [0, 9, 18].forEach(x => { R(x, 1, 2, 8, '#565c60'); R(x, 2, 1, 7, '#7a8186'); }); },   // 中間有扶手的長椅
    valentine6: (R, w, h, sw) => { const l = shade(sw, .3), d = shade(sw, -.2); for (let y = 0; y < 10; y++) { const p = [3, 4, 5, 5, 5, 5, 5, 5, 4, 3][y]; R(5 - p, y, p * 2, 1, y > 7 ? d : sw); } R(2, 1, 5, 1, l); R(1, 3, 5, 3, '#ffffff'); R(2, 4, 3, 1, '#7a6858'); R(7, 4, 2, 2, '#a9ced8'); R(7, 4, 1, 1, '#eef8fa'); },   // 隔壁桌：圓桌巾、白牌子、一杯水
    valentine10: (R, w, h, sw) => { R(0, 1, 10, 8, '#cfc7b6'); R(0, 0, 9, 7, '#fbf8f0'); R(2, 7, 8, 2, '#f1ece0'); R(2, 2, 6, 5, sw); R(3, 3, 4, 3, '#ead9bd'); R(4, 3, 2, 3, '#d8b05c'); R(4, 3, 2, 2, '#5f4033'); },   // 義理巧克力：影印紙、三層包裝、一顆
    valentine14: (R, w, h, sw) => { const d = shade(sw, -.24), l = shade(sw, .3); for (let y = 0; y < 10; y++) { const p = [3, 4, 5, 5, 5, 5, 5, 5, 4, 3][y]; R(5 - p, y, p * 2, 1, y > 7 ? '#7a5238' : '#94694a'); } R(2, 3, 6, 5, sw); R(1, 2, 8, 2, d); R(1, 2, 8, 1, l); R(3, 4, 4, 3, '#4a566c'); R(3, 4, 1, 1, '#ffffff'); R(6, 4, 1, 1, '#ffffff'); R(3, 6, 1, 1, '#ffffff'); R(6, 6, 1, 1, '#ffffff'); R(4, 5, 2, 1, sw); },   // 轉盤電話：圓几、話筒、轉盤
    valentine15: (R, w, h, sw) => { R(0, 0, w, h, sw); R(0, 0, w, 1, shade(sw, .26)); R(1, 1, w - 2, h - 2, '#46544d'); R(3, 7, 6, 1, '#f4efe2'); [[11, 4, 1, 7], [10, 6, 1, 1], [13, 4, 5, 1], [15, 3, 1, 1], [14, 6, 1, 3], [16, 6, 1, 3], [13, 10, 5, 1], [20, 4, 7, 1], [25, 4, 1, 7], [20, 6, 4, 1], [20, 6, 1, 3], [23, 6, 1, 3], [20, 9, 4, 1], [24, 10, 1, 1]].forEach(([a, b, c, d]) => R(a, b, c, d, '#f4efe2')); },   // 「一位可」黑板
    valentine16: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(0, 1, 20, 2, shade(sw, .14)); R(1, 3, 18, 5, '#dfeef2'); [['#c4505a', 2], ['#7a5238', 8], ['#8aa866', 14]].forEach(([c, x]) => { R(x, 4, 4, 3, c); R(x, 6, 4, 1, '#fbf4e6'); }); R(1, 3, 18, 1, '#c39a4e'); R(0, 8, 20, 1, '#ecca82'); R(14, 1, 4, 2, '#fffaf0'); R(5, 1, 4, 1, '#7d838c'); },   // 切片蛋糕玻璃櫃：玻璃裡一排蛋糕、櫃頂盤子和一支叉子
    valentine21: (R, w, h, sw) => { R(1, 3, 28, 1, '#fbf7ee'); R(1, 7, 28, 1, '#fbf7ee'); for (let x = 3; x < 28; x += 4) R(x, 3, 1, 5, '#e9e1d2'); for (let i = 0; i < 30; i++) R(1 + (i * 7) % 28, 2 + (i * 5) % 7, 2, 1, i % 3 ? '#66855a' : '#4c6647'); [[1, 2], [5, 6], [8, 3], [11, 6], [13, 2], [16, 5], [19, 2], [21, 6], [24, 3], [27, 6]].forEach(([x, y]) => { R(x, y, 2, 2, sw); R(x, y, 1, 1, shade(sw, .4)); }); },   // 玫瑰拱門
    // 洗衣間和家電（2026-12-26）
    hm1: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 1, 8, 1, shade(sw, .24)); R(1, 8, 8, 1, shade(sw, -.24)); R(2, 2, 2, 4, '#4f8fc4'); R(2, 2, 2, 1, '#f4f1ea'); },   // 滾筒洗衣機：上面一罐洗衣精
    hm2: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 1, 8, 2, shade(sw, -.12)); R(2, 1, 1, 1, '#ff9f3a'); R(1, 8, 8, 1, shade(sw, -.24)); R(3, 4, 4, 4, '#8fc0d8'); R(2, 5, 6, 2, '#8fc0d8'); R(3, 5, 2, 1, '#ffffff'); R(5, 6, 1, 1, '#d8574a'); },   // 直立洗衣機：看得到水
    hm3: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 1, 8, 1, shade(sw, .24)); R(1, 8, 8, 1, shade(sw, -.24)); R(3, 2, 5, 5, '#e0a08c'); R(3, 2, 5, 1, '#f0c4b6'); R(3, 6, 5, 1, '#f6f2ea'); R(3, 7, 5, 1, '#8fb4d2'); },   // 洗衣機疊烘衣機：上面一疊毛巾
    hm4: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(0, 1, 20, 7, '#f6f3ec'); R(2, 2, 7, 5, '#7fb8d2'); R(3, 3, 2, 1, '#ffffff'); R(7, 2, 2, 5, '#c08e5c'); R(4, 1, 1, 2, '#8c9397'); R(11, 5, 2, 2, '#efd98c'); R(14, 2, 5, 5, '#93a88a'); R(15, 3, 2, 2, '#ffffff'); },   // 洗衣水槽台
    hm5: (R, w, h, sw) => { R(2, 2, 17, 6, sw); R(1, 3, 1, 4, sw); R(2, 2, 17, 1, shade(sw, .24)); for (let i = 4; i < 14; i += 4) R(i, 3, 1, 5, shade(sw, .4)); R(15, 3, 4, 3, '#e8ecec'); R(16, 4, 2, 1, '#6fa7cc'); R(22, 2, 6, 6, '#e8ecec'); R(23, 3, 4, 3, '#fbfaf6'); R(24, 4, 2, 1, '#8c9397'); },   // 熨衣板和掛燙機
    hm6: (R, w, h, sw) => { [1, 5, 8].forEach(y => R(1, y, 28, 1, sw)); R(1, 1, 1, 8, sw); R(28, 1, 1, 8, sw); R(3, 0, 8, 2, '#e7dcc4'); R(14, 0, 10, 2, '#a9c3d6'); R(5, 4, 8, 2, '#8fae96'); R(17, 4, 6, 2, '#6d8bb4'); R(3, 7, 7, 2, '#f4f1ea'); R(12, 7, 8, 2, '#dcb452'); R(24, 7, 2, 2, '#d8574a'); },   // 室內曬衣架
    hm7: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 8, 8, 1, shade(sw, -.24)); R(0, 1, 1, 7, '#5c6268'); R(2, 2, 6, 5, '#a9c3d6'); R(4, 2, 4, 3, '#f4f1ea'); R(3, 3, 4, 2, '#dcb452'); R(6, 5, 2, 4, '#c8837a'); },   // 洗衣籃推車
    hm8: (R, w, h, sw) => { R(4, 1, 15, 8, sw); R(4, 8, 15, 1, shade(sw, -.24)); R(6, 3, 3, 2, '#f0cf57'); R(10, 3, 3, 2, '#a9cbe0'); R(14, 3, 3, 2, '#f4efe2'); R(6, 5, 11, 1, '#5d8f5a'); R(16, 6, 2, 2, '#f0cf57'); R(1, 1, 1, 6, '#d9ac74'); R(0, 7, 3, 2, '#f4f1ea'); R(0, 6, 3, 1, '#d8574a'); },   // 清潔用品架
    hm9: (R, w, h, sw) => { R(0, 0, 20, 20, '#8fa5b8'); R(1, 1, 18, 18, '#b4c5d3'); R(2, 2, 16, 16, '#8fa5b8'); R(10, 7, 8, 8, sw); R(11, 6, 6, 10, sw); R(13, 9, 2, 2, '#e0584a'); R(12, 15, 4, 1, shade(sw, -.24)); },   // 掃地機器人和地毯
    hm10: (R, w, h, sw) => { R(2, 2, 6, 7, '#e8ecec'); R(2, 8, 6, 1, '#b4babd'); R(3, 3, 4, 4, sw); R(4, 4, 2, 2, '#6d747a'); R(2, 7, 6, 1, sw); },   // 直立吸塵器
    hm11: (R, w, h, sw) => { R(1, 2, 8, 6, sw); R(1, 7, 8, 1, shade(sw, -.24)); R(2, 3, 6, 2, '#5c6268'); R(7, 6, 1, 1, '#ff9f3a'); },   // 除濕機
    hm12: (R, w, h, sw) => { R(2, 2, 6, 7, sw); R(2, 8, 6, 1, shade(sw, -.24)); R(3, 3, 4, 3, '#5c6268'); R(4, 7, 2, 1, '#49d08c'); },   // 空氣清淨機
    hm13: (R, w, h, sw) => { R(0, 3, w, 9, sw); R(0, 3, w, 1, shade(sw, .24)); R(1, 10, w - 2, 1, '#6d767c'); R(0, 12, w, 1, shade(sw, -.24)); R(w - 4, 7, 1, 1, '#49d08c'); },   // 分離式冷氣
    hm14: (R, w, h, sw) => { R(2, 3, 6, 5, sw); R(3, 2, 4, 7, sw); R(1, 6, 8, 2, shade(sw, -.2)); R(2, 6, 6, 1, '#8f9ba2'); },   // 循環扇
    hm15: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 8, 8, 1, shade(sw, -.24)); R(2, 2, 3, 3, '#5c6268'); R(5, 3, 1, 1, '#5c6268'); R(5, 5, 3, 3, '#f6ead0'); R(5, 6, 3, 1, '#a8744a'); },   // 電熱水瓶小櫃
    hm16: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 8, 8, 1, shade(sw, -.24)); R(3, 2, 4, 5, '#a9d2e2'); R(2, 3, 6, 3, '#a9d2e2'); R(3, 3, 2, 1, '#ffffff'); R(3, 8, 1, 1, '#e0584a'); R(6, 8, 1, 1, '#4f8fc4'); },   // 飲水機
    hm17: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(0, 1, 20, 2, shade(sw, -.12)); R(5, 1, 2, 2, '#5c6268'); R(14, 1, 2, 2, '#5c6268'); R(12, 3, 1, 6, shade(sw, -.24)); R(2, 4, 8, 3, '#93c4d8'); R(3, 4, 3, 1, '#ffffff'); R(14, 4, 4, 3, '#f4f1ea'); R(0, 8, 20, 1, shade(sw, -.24)); },   // 阿嬤的雙槽洗衣機
    hm18: (R, w, h, sw) => { R(0, 4, 29, 2, sw); R(0, 5, 29, 1, shade(sw, -.24)); R(5, 3, 6, 4, '#e7dcc4'); R(13, 3, 7, 4, '#8fae96'); R(21, 3, 5, 4, '#6d8bb4'); },   // 天花板曬衣桿
    hm19: (R, w, h, sw) => { R(1, 0, 8, 4, sw); R(1, 3, 8, 1, shade(sw, -.24)); R(4, 1, 2, 2, '#5c6268'); R(3, 5, 5, 4, '#a9b0b3'); R(4, 6, 3, 2, '#e0584a'); },   // 瓦斯熱水器和一桶瓦斯
    // 尾牙（2026-12-26）
    weiya1: (R, w, h, sw) => { for (let y = 0; y < 30; y++) { const a = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 14.5) / 15) ** 2)) * 14); R(15 - a, y, a * 2, 1, y > 27 ? shade(sw, -.2) : sw); } for (let y = 6; y < 24; y++) { const a = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 14.5) / 9.5) ** 2)) * 9); R(15 - a, y, a * 2, 1, '#e4eef0'); } R(8, 10, 5, 3, '#e8a070'); R(17, 10, 5, 3, '#6fae5e'); R(12, 7, 6, 2, '#8fa0a8'); R(13, 13, 4, 4, '#c98a4a'); R(12, 18, 6, 3, '#f0d48a'); R(14, 21, 2, 2, '#d8453a'); [[4, 8], [23, 8], [2, 17], [25, 17], [9, 2], [18, 2], [7, 25], [20, 25]].forEach(([a, b]) => R(a, b, 3, 2, '#ffffff')); R(11, 32, 8, 7, '#d2413a'); R(12, 31, 6, 9, '#d2413a'); R(14, 35, 2, 1, '#7a2420'); },   // 尾牙大圓桌、一張空凳子
    weiya2: (R, w, h, sw) => { R(2, 1, 6, 8, sw); R(1, 2, 8, 6, sw); R(3, 1, 4, 1, shade(sw, .3)); R(3, 8, 4, 1, shade(sw, -.24)); R(4, 4, 2, 1, shade(sw, -.5)); },   // 塑膠圓凳
    weiya3: (R, w, h, sw) => { R(0, 0, 40, 20, '#e0b04a'); R(1, 1, 38, 18, sw); R(0, 19, 40, 1, shade(sw, -.3)); R(2, 2, 5, 4, '#5c6268'); R(33, 2, 5, 4, '#5c6268'); R(18, 10, 4, 3, '#7e868c'); R(19, 9, 2, 1, '#ffffff'); for (let i = 3; i < 38; i += 4) R(i, 18, 1, 1, '#fff0b0'); },   // 小舞台
    weiya4: (R, w, h, sw) => { R(0, 2, w, 10, sw); R(0, 2, w, 1, shade(sw, .2)); R(0, 11, w, 1, shade(sw, -.2)); const k = '#ffe9a8'; R(12, 4, 5, 1, k); R(12, 4, 1, 6, k); R(14, 6, 3, 1, k); R(14, 8, 3, 1, k); R(21, 4, 6, 1, k); R(20, 6, 8, 1, k); R(24, 4, 1, 6, k); R(22, 8, 1, 1, k); },   // 手寫紅布條
    weiya5: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 1, 8, 1, '#f6d876'); R(1, 8, 8, 1, shade(sw, -.24)); R(3, 3, 4, 4, '#3f3430'); R(4, 4, 1, 1, '#ffffff'); R(5, 5, 1, 1, '#f6d876'); },   // 摸彩箱
    weiya6: (R, w, h, sw) => { R(1, 1, 11, 11, sw); R(6, 1, 1, 11, '#f6d876'); R(1, 6, 11, 1, '#f6d876'); R(5, 5, 3, 3, '#fff0b0'); R(13, 2, 6, 6, '#c9a06a'); R(13, 4, 6, 1, '#efe2c8'); R(3, 13, 7, 6, '#8fb4cc'); R(6, 13, 1, 6, '#ffffff'); R(12, 10, 7, 8, '#efe8da'); R(12, 13, 7, 1, sw); R(1, 11, 11, 1, shade(sw, -.24)); },   // 獎品堆
    weiya7: (R, w, h, sw) => { R(0, 1, 4, 8, sw); R(16, 1, 4, 8, sw); R(1, 3, 2, 2, '#c9ced2'); R(17, 3, 2, 2, '#c9ced2'); R(5, 1, 10, 7, shade(sw, -.2)); R(6, 2, 8, 3, '#6fa8d8'); R(7, 4, 5, 1, '#ffffff'); R(8, 6, 4, 3, '#f0d48a'); R(0, 8, 4, 1, shade(sw, -.3)); R(16, 8, 4, 1, shade(sw, -.3)); },   // 卡拉OK伴唱機組
    weiya8: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(2, 2, 6, 6, '#fbf7ee'); R(3, 3, 4, 1, '#c8403c'); R(3, 5, 4, 1, '#5a4a40'); R(3, 7, 3, 1, '#5a4a40'); R(1, 8, 8, 1, shade(sw, -.24)); },   // 尾牙菜單立牌
    weiya9: (R, w, h, sw) => { R(0, 4, 5, 5, '#f7efe6'); R(1, 4, 1, 5, sw); R(3, 4, 1, 5, sw); R(1, 3, 3, 1, sw); R(0, 1, 1, 2, sw); R(4, 1, 1, 2, sw); R(6, 5, 4, 4, '#e0a050'); R(6, 5, 1, 4, '#dce8ea'); R(8, 6, 1, 1, '#f4e6c8'); R(7, 4, 2, 1, sw); R(6, 2, 1, 2, '#e8f0f2'); R(9, 2, 1, 2, '#e8f0f2'); },   // 打包塑膠袋
    weiya10: (R, w, h, sw) => { const g = '#f0cc66'; for (let i = 0; i < 10; i++) { const q = i % 2 ? g : sw, y = i % 3 ? 3 : 2; R(i * 4, y, 4, 4, q); R(i * 4 + 1, y, 1, 1, '#fff6e4'); } R(0, 6, 5, 3, sw); R(35, 6, 5, 3, g); },   // 氣球拱門
    weiya11: (R, w, h, sw) => { R(2, 3, 16, 5, '#8a5e36'); R(3, 3, 14, 3, '#fff6e4'); R(5, 3, 3, 3, sw); R(11, 3, 3, 3, '#f0cc66'); R(9, 4, 2, 1, '#ffffff'); R(9, 1, 2, 2, '#d8453a'); R(3, 8, 2, 1, '#b5834f'); R(15, 8, 2, 1, '#b5834f'); },   // 抽獎大轉盤
    weiya12: (R, w, h, sw) => { const gd = { '#dcb456': '#c8403c', '#eda6b6': '#c4506c' }[sw] || '#eebf58'; R(1, 2, 8, 7, sw); R(2, 4, 6, 4, shade(sw, .16)); R(1, 8, 8, 1, shade(sw, -.28)); R(1, 2, 8, 2, shade(sw, -.14)); R(2, 0, 2, 2, gd); R(6, 0, 2, 2, gd); R(4, 1, 2, 1, shade(gd, -.24)); },   // 主桌名牌椅
    weiya13: (R, w, h, sw) => { R(1, 1, 8, 8, '#d2413a'); R(1, 8, 8, 1, '#8e2c28'); [[1, 2], [4, 2], [1, 5], [4, 5]].forEach(([x, y]) => { R(x, y, 3, 3, '#d6ecf6'); R(x + 1, y + 1, 1, 1, sw); }); R(2, 3, 4, 4, '#ffffff'); R(3, 4, 2, 2, sw); R(7, 2, 2, 2, shade(sw, -.14)); },   // 汽水塔
    weiya14: (R, w, h, sw) => { R(0, 2, 16, 6, '#b5834f'); R(1, 2, 8, 6, sw); R(8, 2, 8, 6, shade(sw, -.2)); R(4, 1, 8, 5, shade(sw, .22)); R(7, 2, 5, 1, '#f4e8d0'); R(7, 3, 1, 2, '#f4e8d0'); R(11, 3, 1, 2, '#f4e8d0'); R(15, 3, 5, 6, '#7f9478'); R(2, 8, 2, 1, shade(sw, -.2)); R(7, 7, 2, 2, shade(sw, .22)); R(12, 8, 2, 1, shade(sw, -.34)); },   // 散場的外套堆
    weiya15: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(1, 8, 8, 1, shade(sw, -.24)); R(2, 2, 5, 5, '#cfa866'); R(3, 3, 3, 3, '#fbf3e4'); R(4, 3, 1, 3, '#a8623c'); R(7, 6, 2, 2, '#ffffff'); R(7, 5, 1, 1, '#e0b878'); R(6, 8, 1, 1, '#e0b878'); },   // 刈包蒸籠
    weiya16: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(0, 8, 20, 1, shade(sw, -.24)); R(1, 2, 8, 5, '#fbf7ee'); R(5, 2, 1, 5, '#cbbfab'); R(2, 3, 2, 1, '#4a4038'); R(2, 5, 2, 1, '#4a4038'); R(6, 3, 3, 3, '#4a4038'); R(11, 2, 8, 5, '#fff6e4'); R(12, 3, 2, 1, '#d8504a'); R(16, 3, 2, 1, '#f2b84a'); R(12, 5, 2, 1, '#f2b84a'); R(16, 5, 2, 1, '#d8504a'); },   // 簽到桌
    // 追星房（2026-12-26）
    fan1: (R, w, h, sw) => { R(0, 2, w, 11, shade(sw, -.2)); R(1, 3, w - 2, 9, sw); ['#9cc0e4', '#e6cfa8', '#fbe3a4', '#cfe0b8', '#e2efc4', '#c4dcec', '#e6d2b8', '#cdd3ea'].forEach((q, n) => { const x = 2 + (n % 4) * 7, y = n < 4 ? 3 : 8; R(x, y, 5, 4, '#fffdf6'); R(x + 1, y + 1, 3, 2, q); R(x + 2, y + 1, 1, 1, ['#f0a03a', '#5f5c67', '#e2a548', '#d8403a', '#2f7a38', '#b98a54', '#7a5644', '#2b3048'][n]); }); },   // 小卡牆
    fan2: (R, w, h, sw) => { R(0, 0, 40, 2, sw); R(1, 1, 38, 1, '#cfe3ea'); R(1, 3, 38, 1, '#c99a62'); [[7, 13, '#ef7f9a'], [20, 9, '#f2c14a'], [33, 13, '#ef7f9a'], [14, 16, '#58a8d0'], [27, 16, '#58a8d0']].forEach(([x, y, q]) => { R(x - 1, y, 3, 1, q); R(x, y - 1, 1, 3, q); }); R(36, 6, 2, 2, '#8fc8e0'); },   // 練習室大鏡子
    fan3: (R, w, h, sw) => { R(0, 0, 20, 9, '#a8744a'); R(0, 9, 20, 1, '#7a5236'); R(2, 2, 14, 2, sw); R(3, 3, 12, 1, '#2f3858'); R(5, 6, 8, 2, sw); R(5, 6, 2, 1, '#f08aa8'); R(8, 6, 2, 1, '#7fd8b0'); [[15, 5], [17, 3], [16, 7]].forEach(([x, y]) => R(x, y, 2, 2, '#3f4a58')); R(6, 12, 7, 7, sw); R(6, 17, 7, 2, shade(sw, -.24)); R(6, 12, 1, 7, '#e0584a'); R(12, 12, 1, 7, '#e0584a'); },   // 搶票電腦桌
    fan4: (R, w, h, sw) => { const c = { '#e8896a': 1, '#7fbcae': 2 }[sw] || 0; R(1, 0, 8, 8, shade(sw, .3)); R(2, 1, 7, 7, sw); R(2, 4, 7, 1, shade(sw, .3)); R(c === 1 ? 4 : 6, c === 1 ? 3 : 2, 2, 2, ['#fbe9a8', '#fff0b0', '#ffe08e'][c]); R(2, 5, 7, 1, '#f8f0dc'); [2, 4, 6, 8].forEach(x => R(x, 6, 1, 1, '#f8f0dc')); R(2, 7, 7, 1, shade(sw, -.32)); R(1, 8, 9, 1, '#fbf7ee'); },   // 專輯塔
    fan5: (R, w, h, sw) => { R(1, 4, 8, 4, '#c99e68'); R(1, 7, 8, 1, '#a8794a'); R(2, 3, 6, 4, '#fffdf6'); R(3, 4, 4, 2, sw); },   // 等身立牌
    fan6: (R, w, h, sw) => { for (let y = 0; y < 26; y++) { const a = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 12.5) / 13) ** 2)) * 13); R(15 - a, y + 3, a * 2, 1, y > 23 ? shade(sw, -.24) : sw); } for (let y = 0; y < 14; y++) { const a = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 6.5) / 7) ** 2)) * 7); R(15 - a, y + 9, a * 2, 1, '#fff6dc'); } R(14, 15, 2, 2, '#3f4448'); R(4, 1, 4, 3, '#5c6268'); R(5, 3, 2, 1, '#ffe08a'); R(25, 1, 4, 3, '#5c6268'); R(26, 3, 2, 1, '#ffe08a'); R(25, 25, 4, 4, '#4f83b8'); R(25, 24, 1, 2, '#ff8fb4'); R(27, 24, 1, 2, '#7fe4f4'); },   // 客廳小舞台
    // 陶藝工作室（2026-12-26，cer1～cer14，還沒開放）
    cer1: (R, w, h, sw) => { R(1, 3, 6, 5, '#8a6a4c'); R(2, 2, 4, 6, '#a58564'); R(10, 1, 9, 8, shade(sw, -.2)); R(9, 2, 10, 6, sw); R(11, 2, 6, 6, '#8a7460'); R(12, 3, 4, 4, '#c3c0b7'); R(13, 4, 2, 2, '#ab9279'); R(17, 2, 2, 2, '#d8b86c'); },
    cer2: (R, w, h, sw) => { R(1, 1, 18, 16, shade(sw, -.2)); R(1, 1, 18, 14, sw); R(3, 3, 14, 10, '#e2cfae'); R(8, 7, 2, 2, '#6a5a4a'); R(12, 7, 2, 2, '#6a5a4a'); R(3, 16, 14, 2, shade(sw, .1)); R(9, 16, 2, 2, '#d98a4a'); R(1, 16, 2, 2, '#4a4844'); },
    cer3: (R, w, h, sw) => { R(0, 1, 20, 8, shade(sw, -.2)); R(0, 1, 20, 1, sw); ['#a8674a', '#7f8f98', '#94a18b', '#c9b48a', '#5d6e70'].forEach((q, n) => { R(1 + n * 4, 3, 3, 4, '#d5d6cd'); R(1 + n * 4, 3, 3, 3, q); }); },
    cer4: (R, w, h, sw) => { R(3, 1, 2, 8, shade(sw, -.2)); R(16, 1, 2, 8, shade(sw, -.2)); R(1, 3, 18, 4, sw); [2, 7, 12].forEach(x => { R(x, 3, 4, 4, '#e2dacb'); R(x + 1, 4, 2, 2, '#7a6553'); }); },
    cer5: (R, w, h, sw) => { R(1, 1, 18, 8, shade(sw, -.2)); R(1, 1, 18, 7, sw); R(3, 2, 5, 5, '#ab9279'); R(4, 3, 3, 1, '#755f4c'); R(4, 5, 2, 1, '#755f4c'); R(10, 3, 7, 4, '#c3ab92'); R(11, 4, 6, 1, '#8a6848'); },
    cer6: (R, w, h, sw) => { R(1, 1, 18, 4, shade(sw, .2)); R(1, 5, 18, 4, sw); R(1, 8, 18, 1, shade(sw, -.2)); [['#a9b6a0', 2, 1], ['#c98a6a', 8, 2], ['#7d8a90', 14, 1], ['#8c8a80', 2, 5], ['#d2b27a', 8, 6], ['#e6dcc8', 14, 5]].forEach(([q, x, y]) => { R(x, y, 4, 3, shade(q, -.24)); R(x, y, 3, 3, q); R(x + 1, y + 1, 1, 1, '#4f4338'); }); },
    cer7: (R, w, h, sw) => { R(0, 1, 5, 6, '#e6e4da'); R(2, 3, 1, 1, '#a8674a'); R(4, 3, 6, 6, '#d2d0c6'); R(5, 4, 4, 4, sw); R(5, 7, 4, 1, shade(sw, -.2)); },
    cer8: (R, w, h, sw) => { R(0, 1, 20, 9, shade(sw, -.2)); R(0, 1, 20, 8, sw); [['#d9dad4', 2], ['#c9a67e', 5], ['#d9dad4', 8], ['#4f4c47', 11], ['#e6decd', 14], ['#a8674a', 17]].forEach(([q, x]) => R(x, 2, 1, 6, q)); },
    cer9: (R, w, h, sw) => { R(1, 0, 8, 1, '#a58564'); R(3, 1, 4, 3, sw); R(2, 4, 6, 6, shade(sw, -.08)); R(3, 6, 2, 2, '#a8896a'); },
    cer10: (R, w, h, sw) => { R(2, 1, 6, 8, shade(sw, -.2)); R(1, 2, 8, 6, sw); R(3, 2, 4, 6, '#a8927a'); R(2, 3, 6, 4, '#a8927a'); R(6, 5, 3, 3, '#d9bb6c'); },
    cer11: (R, w, h, sw) => { R(5, 1, 10, 18, shade(sw, -.2)); R(1, 5, 18, 10, shade(sw, -.2)); R(3, 2, 14, 15, sw); R(2, 4, 16, 11, sw); R(5, 5, 10, 10, shade(sw, .12)); R(8, 7, 5, 5, '#c6c2b8'); R(9, 8, 3, 3, '#eee7d9'); R(3, 9, 4, 4, '#fbf6ea'); R(4, 10, 2, 1, '#5f7f94'); R(14, 7, 2, 2, '#5f7f94'); R(14, 11, 2, 2, '#a8674a'); },
    cer12: (R, w, h, sw) => { R(0, 1, 10, 8, sw); R(1, 2, 8, 6, '#6a5f54'); R(1, 2, 3, 3, '#e0d4bf'); R(5, 2, 2, 3, '#a8674a'); R(6, 5, 3, 2, '#8fa2a8'); R(2, 5, 3, 3, '#94a18b'); },
    cer13: (R, w, h, sw) => { R(1, 1, 8, 8, shade(sw, -.2)); R(1, 1, 7, 7, sw); R(3, 3, 3, 3, '#4d463f'); R(11, 1, 8, 8, '#8a7a62'); R(12, 2, 6, 6, '#c3a680'); R(14, 4, 2, 1, '#6b4e38'); },
    cer14: (R, w, h, sw) => { R(3, 2, 6, 7, sw); R(21, 2, 6, 7, sw); R(1, 2, 28, 6, '#8a7052'); R(1, 2, 28, 5, '#b89c7a'); R(5, 4, 3, 2, '#d2c2aa'); R(23, 2, 3, 6, '#cdd3cc'); },
    // 柑仔店（2026-12-26，gm1～gm14，還沒開放）
    gm1: (R, w, h, sw) => { R(1, 10, 28, 9, shade(sw, -.24)); R(0, 10, 30, 8, shade(sw, .2)); R(0, 13, 30, 1, shade(sw, .08)); R(2, 12, 9, 4, '#5f3a28'); R(3, 13, 7, 2, '#f0e2c0'); R(3, 13, 1, 1, '#3a2a24'); R(6, 14, 1, 1, '#3a2a24'); R(12, 13, 5, 3, '#fffaf0'); R(14, 13, 1, 3, '#b9b2a2'); R(13, 10, 3, 2, '#cf4a3e'); },
    gm2: (R, w, h, sw) => { R(0, 1, 20, 8, '#cf9f6c'); R(0, 8, 20, 1, '#9a7046'); [0, 5, 10, 15].forEach((x, n) => { R(x + 1, 2, 3, 6, '#8fb0b8'); R(x, 3, 5, 4, '#8fb0b8'); R(x + 1, 3, 3, 4, ['#e25a46', '#7a3038', '#d8a052', '#74b872'][n]); R(x + 1, 3, 3, 2, sw); R(x + 1, 3, 1, 1, shade(sw, .4)); }); },
    gm3: (R, w, h, sw) => { R(1, 1, 8, 8, shade(sw, -.2)); R(1, 1, 8, 6, sw); R(1, 7, 8, 2, '#8fc4dc'); [2, 4, 6].forEach((x, n) => R(x, 7, 1, 2, ['#e8705a', '#f0c048', '#7fb87a'][n])); R(8, 7, 1, 2, '#e9ecec'); },
    gm4: (R, w, h, sw) => { R(0, 1, 20, 8, '#f2efe8'); R(0, 8, 20, 1, sw); R(3, 1, 14, 1, sw); ['#e8705a', '#fff3d8', '#8fc878', '#b98a68', '#f0b8c4', '#f4cc5c'].forEach((q, n) => R(1 + n * 3, 3, 3, 4, q)); R(10, 3, 1, 4, '#8c9397'); },
    gm5: (R, w, h, sw) => { R(1, 1, 8, 8, '#b98a58'); R(1, 4, 8, 1, '#9a7046'); R(2, 2, 6, 6, shade(sw, -.1)); R(1, 3, 8, 3, '#e3e7e8'); R(3, 3, 2, 2, '#d9483a'); R(5, 4, 2, 1, '#d9483a'); R(7, 3, 1, 2, '#6fae5a'); R(4, 7, 2, 1, '#fffaf0'); },
    gm6: (R, w, h, sw) => { R(0, 2, 20, 7, shade(sw, -.2)); R(1, 3, 18, 5, sw); [['#e8bc48', '#cf5a3a'], ['#e8bc48', '#cf5a3a'], ['#8a3f34', '#f0e6d0'], ['#8a3f34', '#f0e6d0'], ['#d8e4dc', '#5f9a72']].forEach(([a, b], n) => { R(2 + n * 3 + (n > 3 ? 1 : 0), 4, 2, 3, a); R(2 + n * 3 + (n > 3 ? 1 : 0), 5, 1, 1, b); }); },
    gm7: (R, w, h, sw) => { R(1, 1, 8, 8, shade(sw, -.2)); R(1, 1, 8, 7, sw); R(1, 7, 8, 2, '#a9b1b5'); R(2, 5, 6, 3, '#c9ced0'); R(2, 5, 2, 3, '#33383d'); R(5, 5, 3, 1, '#bfe6c4'); R(5, 7, 1, 1, '#3f474d'); R(7, 7, 1, 1, '#3f474d'); },
    gm8: (R, w, h, sw) => { R(1, 3, 28, 5, shade(sw, -.22)); R(1, 3, 28, 4, shade(sw, .18)); R(4, 4, 7, 1, sw); R(16, 5, 8, 1, sw); },
    gm9: (R, w, h, sw) => { R(1, 2, 8, 6, shade(sw, -.2)); R(1, 4, 8, 2, sw); ['#e8705a', '#f0c048', '#7fb87a'].forEach((q, n) => { R(1 + n * 3, 6, 2, 2, q); R(1 + n * 3, 2, 2, 2, ['#6fa8d0', '#e89ab0', '#b98ad0'][n]); }); },
    gm10: (R, w, h, sw) => { R(2, 0, 6, 10, shade(sw, -.1)); R(0, 2, 10, 6, shade(sw, -.1)); R(1, 1, 8, 8, sw); R(2, 2, 6, 6, '#fffdf4'); R(1, 2, 4, 6, '#c99a62'); R(1, 4, 4, 1, '#a87c48'); R(6, 4, 2, 2, '#c99a62'); },
    gm11: (R, w, h, sw) => { for (let i = 0; i < 8; i++) { const q = i % 2 ? '#fbf4e4' : sw; R(i * 4 - 1, 1, 4, 9, q); R(i * 4 - 1, 9, 4, 1, shade(q, -.16)); R(i * 4, 10, 2, 2, shade(q, -.08)); } R(0, 0, 30, 1, '#8c9397'); },
    gm12: (R, w, h, sw) => { R(1, 2, 18, 6, shade(sw, -.2)); R(1, 2, 18, 5, sw); R(2, 3, 16, 1, '#ffffff'); R(2, 5, 16, 1, '#ffffff'); R(16, 8, 1, 2, '#d8503f'); },
    gm13: (R, w, h, sw) => { R(0, 2, 10, 7, '#7c858b'); R(1, 3, 6, 5, '#4f86ac'); R(2, 4, 4, 3, '#a9d0ea'); R(7, 5, 2, 3, '#b4bbbf'); R(3, 0, 6, 2, sw); R(4, 1, 4, 1, '#f4f8f9'); },
    gm14: (R, w, h, sw) => { R(0, 1, 10, 9, sw); R(1, 1, 8, 8, '#cfa06a'); R(2, 2, 6, 6, '#8a6238'); R(2, 2, 3, 2, '#d9808a'); R(5, 3, 3, 2, '#7fa8c4'); [[2, 5], [6, 6]].forEach(([a, b]) => R(a, b, 2, 2, '#e8b848')); R(4, 6, 2, 2, '#c9d0d3'); },
    // 停電的晚上・家具（2026-12-26，bo1～bo12，還沒開放）
    bo1: (R, w, h, sw) => { R(0, 3, 3, 10, shade(sw, -.24)); R(0, 3, 2, 9, shade(sw, -.08)); R(0, 5, 2, 4, '#fbf6e8'); R(3, 1, 7, 11, shade(sw, -.28)); R(3, 1, 7, 10, sw); R(4, 2, 5, 8, '#dfe1da'); R(5, 3, 2, 2, '#e0603a'); [6, 8].forEach(y => { R(4, y, 5, 1, '#434a50'); R(4, y, 1, 1, '#ffffff'); R(6, y, 1, 1, '#ffffff'); }); R(7, 8, 2, 2, '#ffd84f'); },   // 總開關箱
    // 打烊後的水族館（2026-12-26，aq1～aq14，還沒開放）
    aq1: (R, w, h, sw) => { R(0, 0, 40, 10, sw); R(1, 1, 38, 8, '#4f9fcb'); R(1, 1, 38, 2, '#8fd2e4'); R(1, 7, 38, 2, '#e2d2a4'); R(5, 3, 1, 5, '#4f9a7c'); R(8, 4, 1, 4, '#4f9a7c'); R(14, 4, 4, 2, '#ffd95e'); R(18, 4, 1, 2, '#ffeaa0'); R(24, 3, 5, 4, '#dce8ec'); R(25, 2, 2, 6, '#a9c0d0'); R(33, 6, 3, 2, '#e8786a'); },
    aq2: (R, w, h, sw) => { R(3, 1, 14, 18, shade(sw, -.3)); R(1, 3, 18, 14, shade(sw, -.3)); R(4, 2, 12, 16, sw); R(2, 4, 16, 12, sw); R(6, 6, 6, 4, '#ffd8ea'); R(6, 10, 1, 4, '#ffc2dc'); R(8, 10, 1, 5, '#ffc2dc'); R(10, 10, 1, 4, '#ffc2dc'); R(13, 12, 3, 2, '#ffd8ea'); },
    aq3: (R, w, h, sw) => { R(3, 0, 24, 20, sw); R(0, 3, 30, 14, sw); R(1, 2, 28, 16, sw); R(6, 4, 18, 12, '#92d0cb'); R(4, 6, 22, 8, '#92d0cb'); R(9, 7, 4, 4, '#ee7f4a'); R(19, 6, 3, 3, '#d8649a'); R(15, 12, 3, 2, '#6a5296'); R(22, 11, 2, 2, '#d9543f'); },
    aq4: (R, w, h, sw) => { R(0, 1, 40, 8, sw); [2, 15, 28].forEach(x => { R(x, 2, 11, 6, '#93cfe2'); R(x, 2, 11, 1, '#e4f6f8'); }); R(17, 4, 6, 3, '#6fae7a'); R(5, 5, 3, 1, '#e6f6fa'); R(31, 4, 3, 2, '#ffd95e'); },
    aq5: (R, w, h, sw) => { R(4, 1, 23, 8, sw); R(6, 2, 19, 2, shade(sw, .24)); R(6, 8, 20, 1, '#fbf7ec'); R(1, 2, 6, 6, shade(sw, .1)); R(1, 3, 2, 4, '#fffaf0'); R(0, 5, 1, 1, '#ef9a45'); R(27, 2, 2, 2, '#ef9a45'); R(27, 6, 2, 2, '#ef9a45'); },
    aq6: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(2, 3, 6, 5, '#fffaf0'); R(4, 4, 1, 2, '#59667a'); R(4, 5, 2, 1, '#d9543f'); },
    aq7: (R, w, h, sw) => { R(3, 5, 24, 1, sw); R(3, 6, 24, 1, shade(sw, -.26)); [1, 13, 25].forEach(x => { R(x, 3, 4, 4, '#c3cbcd'); R(x + 1, 4, 2, 2, '#ffffff'); }); },
    aq8: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(1, 2, 18, 1, '#7fa6bd'); R(2, 4, 4, 3, '#5fa07c'); R(8, 4, 3, 3, '#e58ab4'); R(14, 4, 4, 3, '#5b8fc0'); R(0, 8, 20, 1, '#4f8fb8'); },
    aq9: (R, w, h, sw) => { R(1, 1, 8, 8, sw); R(2, 2, 6, 6, '#5d7f96'); R(3, 3, 2, 3, '#86aac4'); R(6, 4, 1, 3, '#dcebf0'); R(7, 0, 1, 3, '#d9543f'); },
    aq10: (R, w, h, sw) => { R(1, 1, 11, 8, sw); R(2, 2, 5, 6, '#8fc4d4'); R(7, 2, 4, 6, '#aab4b9'); R(3, 3, 3, 3, '#fbf7ec'); R(4, 0, 1, 4, '#e6d2a8'); R(14, 3, 5, 5, '#f0cc58'); R(16, 4, 1, 3, '#46566f'); },
    aq11: (R, w, h, sw) => { R(1, 1, 18, 8, '#e58a5c'); R(5, 2, 9, 6, sw); R(6, 3, 7, 1, shade(sw, .3)); R(2, 3, 3, 4, '#c4d8a4'); R(2, 4, 1, 1, '#3b4c4a'); R(16, 3, 2, 4, '#f1eadb'); },
    aq12: (R, w, h, sw) => { R(0, 0, 20, 5, '#dfe3e0'); R(1, 1, 11, 4, sw); R(12, 1, 7, 4, '#fbf6e6'); R(4, 1, 5, 4, '#46566f'); R(5, 2, 3, 3, '#fffaf0'); R(6, 2, 1, 1, '#f08a3c'); R(14, 2, 4, 2, '#4a6a90'); R(13, 2, 1, 1, '#4a6a90'); },
    aq13: (R, w, h, sw) => { R(1, 6, 3, 1, '#59626a'); R(6, 6, 3, 1, '#59626a'); R(4, 1, 2, 3, '#59626a'); R(3, 3, 5, 5, sw); R(3, 5, 2, 2, '#8fe6f4'); },
    aq14: (R, w, h, sw) => { for (let i = 0; i < 26; i++) { const n = Math.round(12 * Math.sin(Math.PI * Math.pow((i + 1) / 28, .82))); R(2 + i, 15 - n, 1, n * 2, sw); R(2 + i, 15 - n, 1, 1, shade(sw, .4)); R(2 + i, 14 + n, 1, 1, shade(sw, .4)); } R(28, 14, 11, 2, sw); R(6, 11, 1, 1, '#ffffff'); R(6, 18, 1, 1, '#ffffff'); },
    // 雪山鐵皮屋（2026-12-26，ah1～ah14，還沒開放）
    ah1: (R, w, h, sw) => { R(0, 0, 40, 30, '#9aa5ab'); R(0, 0, 40, 2, sw); R(0, 28, 40, 2, sw); ['#dd7238', '#4c6386', '#d9ab3f', '#6f8a62'].forEach((c, i) => { R(2 + i * 10, 4, 7, 14, c); R(3 + i * 10, 18, 5, 7, c); R(5 + i * 10, 11, 1, 12, '#e9e4d8'); R(4 + i * 10, 5, 3, 3, '#f1ece0'); if (i) R(i * 10, 2, 1, 16, sw); }); },
    ah2: (R, w, h, sw) => { const p = sw === '#4c6386' ? '#e58a52' : '#3f5676'; R(1, 1, 18, 18, sw); R(1, 1, 18, 5, shade(sw, .24)); R(1, 6, 5, 10, shade(sw, .12)); for (let i = 1; i < 19; i++) { R(i, i, 1, 1, p); R(19 - i, i, 1, 1, p); } R(6, 15, 8, 4, '#8a6248'); R(6, 19, 8, 1, '#5f7fa6'); },
    ah3: (R, w, h, sw) => { R(1, 2, 8, 7, '#4b5359'); R(2, 3, 6, 5, sw); R(6, 0, 2, 5, '#cfd7da'); R(3, 4, 2, 3, '#cfd7da'); R(3, 8, 4, 1, '#ff9a45'); },
    ah4: (R, w, h, sw) => { R(0, 2, 20, 7, sw); R(1, 3, 18, 5, shade(sw, -.2)); ['#dd7238', '#d9ab3f', '#b4524a'].forEach((c, i) => { R(2 + i * 6, 5, 2, 3, c); R(5 + i * 6, 5, 1, 3, c); }); ['#4c6386', '#6f8a62'].forEach((c, i) => { R(4 + i * 7, 2, 2, 2, c); R(7 + i * 7, 2, 2, 2, c); }); },
    ah5: (R, w, h, sw) => { R(0, 0, 30, 2, '#cfd7da'); const C = { '#dd7238': ['#dd7238', '#4c6386', '#6f8a62'], '#4c6386': ['#4c6386', '#dd7238', '#8f9aa1'] }[sw] || ['#6f8a62', '#d9ab3f', '#4c6386']; C.forEach((c, i) => { R(1 + i * 10, 2, 8, 7, c); R(1 + i * 10, 2, 8, 2, shade(c, .3)); R(1 + i * 10, 6, 8, 1, '#3f454b'); }); },
    ah6: (R, w, h, sw) => { R(0, 0, 20, 10, sw); R(1, 1, 18, 8, '#f6f7f4'); R(3, 2, 3, 3, '#f0a83c'); R(8, 3, 5, 2, '#b8c4ca'); R(15, 2, 2, 3, '#5f9bd0'); [[3, 7], [5, 6], [7, 7], [9, 7], [11, 6]].forEach(([a, b]) => R(a, b, 2, 1, '#c8574c')); },
    ah7: (R, w, h, sw) => { R(0, 1, 20, 10, '#aeb8bd'); R(0, 10, 20, 1, '#6f7a80'); R(2, 2, 10, 5, '#6b757b'); R(3, 6, 5, 1, '#ffe2a0'); R(9, 5, 2, 2, '#cfd7da'); R(14, 2, 5, 2, '#efe6d2'); R(15, 7, 2, 2, '#dd7238'); R(6, 13, 8, 6, sw); R(7, 14, 6, 4, shade(sw, .16)); },
    ah8: (R, w, h, sw) => { R(1, 1, 8, 8, '#b4bdc1'); R(2, 2, 5, 5, '#e4eaec'); R(1, 3, 1, 3, sw); R(7, 3, 1, 3, sw); R(4, 4, 1, 1, '#4b5359'); R(7, 1, 2, 2, sw); R(4, 7, 1, 2, '#4b5359'); },
    ah9: (R, w, h, sw) => { R(0, 1, 20, 8, sw); R(1, 2, 18, 6, '#aab4b9'); R(8, 3, 4, 4, '#cf4a3e'); R(9, 3, 2, 1, '#f08a78'); R(2, 6, 4, 2, '#e8a04c'); R(14, 6, 4, 2, '#4c6386'); },
    ah10: (R, w, h, sw) => { R(0, 4, 30, 1, '#b49a6c'); const C = { '#dd7238': ['#dd7238', '#4c6386', '#d9ab3f'], '#5f7fa6': ['#5f7fa6', '#e9e4d8', '#4c6386'] }[sw] || ['#b4524a', '#8f9aa1', '#e9e4d8']; for (let i = 0; i < 7; i++) { R(2 + i * 4, 4, 2, 4, C[i % 3]); R(3 + i * 4, 7, 2, 1, C[i % 3]); } },
    ah11: (R, w, h, sw) => { R(0, 0, 20, 3, '#9aa5ab'); [2, 7, 12, 17].forEach((x, i) => { const c = i === 3 ? '#c8574c' : i === 2 ? '#4c6386' : i === 1 ? '#33383d' : sw; R(x - 1, 2, 1, 5, c); R(x + 1, 2, 1, 5, c); R(x - 1, 6, 3, 3, '#4b5359'); R(x, 7, 1, 1, '#ffe49a'); }); },
    ah12: (R, w, h, sw) => { R(1, 6, 8, 3, '#ffffff'); R(1, 8, 8, 1, '#d3dfe6'); R(4, 4, 2, 4, '#9aa5ab'); R(0, 1, 8, 4, sw); R(8, 2, 1, 2, sw); R(1, 2, 2, 2, sw === '#dd7238' ? '#3f2a20' : '#fff6dc'); R(4, 2, 2, 2, sw === '#dd7238' ? '#3f2a20' : '#fff6dc'); },
    ah13: (R, w, h, sw) => { const C = { '#dd7238': ['#4c6386', '#dd7238', '#d9ab3f'], '#5f7fa6': ['#5f7fa6', '#8f9aa1', '#6f8a62'] }[sw] || ['#b4524a', '#8f9aa1', '#e0d5bc']; R(0, 0, 10, 5, C[0]); R(0, 5, 10, 5, C[1]); R(0, 3, 10, 4, C[2]); R(0, 3, 10, 1, shade(C[2], .3)); R(2, 0, 1, 10, '#33383d'); R(7, 0, 1, 10, '#33383d'); },
    ah14: (R, w, h, sw) => { R(1, 4, 18, 2, sw); R(1, 6, 18, 1, shade(sw, -.26)); R(1, 3, 18, 1, '#ffffff'); R(3, 2, 2, 4, shade(sw, -.2)); R(15, 2, 2, 4, shade(sw, -.2)); R(8, 4, 4, 2, '#6f8ea6'); R(10, 4, 2, 1, '#dd7238'); },
    // 末班車（2026-12-26，tr1～tr14，還沒開放）
    tr1: (R, w, h, sw) => { R(2, 3, 36, 20, '#8fa396'); R(2, 3, 36, 1, '#e8bc48'); R(2, 10, 36, 14, sw); R(3, 24, 34, 2, sw); R(6, 26, 28, 2, sw); R(10, 28, 20, 1, shade(sw, -.2)); R(3, 14, 34, 9, '#d3d7d1'); R(5, 23, 30, 2, '#d3d7d1'); R(9, 25, 22, 1, '#a9c4c8'); R(12, 17, 16, 4, '#b0b4ad'); R(11, 27, 3, 1, '#fff6d0'); R(26, 27, 3, 1, '#fff6d0'); R(9, 11, 7, 3, '#5a7668'); R(24, 11, 7, 3, '#5a7668'); },
    // 被爐（2026-12-26，kt1，還沒開放）
    kt1: (R, w, h, sw) => { const z = { '#46607f': '#c9a24e', '#b5604f': '#5f7d86', '#8c9c68': '#c07a5e' }[sw] || '#c9a24e'; R(6, 0, 8, 20, z); R(0, 6, 20, 8, z); R(3, 2, 14, 16, '#e8dfc9'); R(2, 3, 16, 14, '#e8dfc9'); R(3, 3, 14, 14, sw); [[4, 4], [14, 4], [4, 14], [14, 14]].forEach(([a, b]) => R(a, b, 2, 2, shade(sw, .3))); R(5, 5, 10, 10, '#a8764e'); R(5, 5, 10, 1, '#c0905f'); R(7, 7, 6, 6, '#c99a62'); R(8, 8, 4, 4, '#f0963a'); R(9, 8, 2, 1, '#6d9a4a'); },
    tr2: (R, w, h, sw) => { const l = shade(sw, .2); [[0, 3], [27, 21]].forEach(([x, s]) => { R(x, 0, 3, 20, '#f4f0e4'); R(s, 0, 6, 20, l); R(s, 10, 6, 1, shade(sw, -.24)); }); R(11, 0, 8, 8, '#f3ecdc'); R(11, 7, 8, 1, '#c3cbcd'); R(12, 1, 2, 2, '#8fc0a0'); R(15, 3, 3, 3, '#c8574c'); },
    tr3: (R, w, h, sw) => { R(0, 0, 30, 2, sw); R(1, 2, 28, 7, shade(sw, .16)); R(1, 8, 28, 1, shade(sw, .34)); R(10, 2, 1, 6, shade(sw, -.16)); R(19, 2, 1, 6, shade(sw, -.16)); R(0, 0, 1, 10, '#c3cbcd'); R(29, 0, 1, 10, '#c3cbcd'); },
    tr4: (R, w, h, sw) => { R(0, 0, 30, 10, sw); R(1, 2, 28, 7, '#a9d2e8'); R(1, 6, 28, 3, '#8fb07a'); R(9, 2, 1, 7, '#6d6358'); R(20, 5, 4, 2, '#efe6d2'); R(20, 4, 4, 1, '#a8604a'); R(5, 0, 5, 2, '#a8693f'); R(16, 0, 7, 1, '#4f7362'); },
    tr5: (R, w, h, sw) => { R(1, 4, 28, 1, '#c3cbcd'); R(1, 5, 28, 1, '#8a9499'); for (let i = 0; i < 5; i++) { R(3 + i * 5, 4, 1, 3, '#7a5a40'); R(2 + i * 5, 7, 3, 1, sw); R(2 + i * 5, 9, 3, 1, sw); R(1 + i * 5, 8, 1, 1, sw); R(5 + i * 5, 8, 1, 1, sw); } },
    tr6: (R, w, h, sw) => { [0, 15].forEach(x => { R(x, 0, 5, 10, '#dedbd2'); R(x, 9, 5, 1, sw); R(x + 1, 2, 3, 3, '#59626a'); R(x + 2, 3, 1, 1, '#7fd89a'); }); R(5, 6, 4, 1, sw); R(11, 6, 4, 1, sw); },
    tr7: (R, w, h, sw) => { R(1, 2, 8, 8, shade(sw, -.2)); R(1, 2, 8, 6, sw); R(0, 2, 10, 2, '#fbf8f0'); R(1, 3, 5, 1, '#d98a4e'); R(6, 2, 1, 2, '#5f9478'); [[2, 5], [4, 5], [6, 5], [2, 7], [4, 7], [6, 7]].forEach(([x, y], n) => R(x, y, 1, 1, n % 2 ? '#ff8a5c' : '#fbf7ea')); },
    tr8: (R, w, h, sw) => { R(3, 3, 3, 4, '#bab5a9'); R(14, 3, 3, 4, '#bab5a9'); R(0, 4, 20, 2, '#fdf8ea'); R(0, 6, 20, 1, sw); R(0, 4, 20, 1, '#c3cbcd'); },
    tr9: (R, w, h, sw) => { R(2, 0, 6, 10, sw); R(0, 2, 10, 6, sw); R(1, 1, 8, 8, sw); R(2, 2, 6, 6, '#fffaf0'); R(4, 3, 1, 3, '#33383d'); R(5, 5, 2, 1, '#33383d'); },
    tr10: (R, w, h, sw) => { R(0, 1, 30, 9, sw); R(0, 1, 30, 1, shade(sw, .3)); R(2, 3, 6, 2, '#ffd27a'); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { R(2 + i * 4 + (i > 3 ? 2 : 0), 6 + r * 2, 3, 1, i > 4 ? '#ffb04a' : '#fff8e8'); } },
    tr11: (R, w, h, sw) => { R(0, 0, 20, 8, '#c9cdc8'); R(0, 0, 20, 1, '#eef0ec'); R(1, 7, 9, 2, sw); R(11, 7, 7, 2, '#4b4a48'); R(18, 7, 1, 3, sw); },
    tr12: (R, w, h, sw) => { R(1, 5, 28, 1, '#59626a'); for (let i = 0; i < 3; i++) { R(1 + i * 10, 3, 8, 6, sw); R(2 + i * 10, 2, 6, 2, shade(sw, .3)); R(2 + i * 10, 8, 6, 1, shade(sw, .3)); R(3 + i * 10, 5, 4, 2, shade(sw, -.12)); } },
    tr13: (R, w, h, sw) => { R(1, 1, 8, 9, shade(sw, -.22)); R(1, 1, 8, 7, sw); R(3, 3, 4, 3, shade(sw, -.2)); R(1, 8, 8, 1, '#e8f6f8'); [2, 4, 6].forEach((x, n) => R(x, 8, 1, 1, ['#e8705a', '#6cb87c', '#5fa8dc'][n])); },
    tr14: (R, w, h, sw) => { const c = sw !== '#e6dcc4', K = 40 / 48; R(0, 0, w, h, shade(sw, -.2)); R(1, 1, w - 2, h - 2, sw); const q = c ? .16 : 0, ln = (col, L) => { for (let i = 0; i + 1 < L.length; i++) { const [a, b] = L[i], [e, f] = L[i + 1], n = Math.ceil(Math.max(Math.abs(e - a), Math.abs(f - b)) * K); for (let k = 0; k <= n; k++) R(Math.round((a + (e - a) * k / n) * K) - 1, Math.round((b + (f - b) * k / n) * K) - 1, 2, 2, q ? shade(col, q) : col); } }; ln('#d98a4e', [[4, 8], [14, 8], [24, 18], [44, 18]]); ln('#5f9478', [[24, 4], [24, 26], [30, 31], [44, 31]]); ln('#5f8bb0', [[4, 28], [14, 28], [24, 18], [33, 9], [44, 9]]); ln('#c4574c', [[10, 4], [10, 32]]); [[10, 8], [24, 18], [10, 28], [24, 8], [33, 9], [36, 18], [36, 31], [10, 18], [42, 9]].forEach(([x, y]) => { const a = Math.round(x * K) - 1, b = Math.round(y * K) - 1; R(a - 1, b, 4, 2, '#fffaf0'); R(a, b - 1, 2, 4, '#fffaf0'); }); },
    // 家庭美髮（2026-12-26，hs1～hs14，還沒開放）
    hs1: (R, w, h, sw) => { R(0, 1, 40, 8, '#c3cbcd'); R(0, 1, 40, 7, '#f3ecdc'); R(0, 0, 40, 2, sw); for (let i = 0; i < 6; i++) R(2 + i * 7, 0, 2, 2, '#fff0c4'); R(6, 4, 3, 3, '#4f8fc4'); R(7, 4, 1, 1, '#d6ecf8'); R(16, 4, 5, 2, '#d79a86'); R(18, 6, 2, 1, '#b87464'); R(27, 4, 2, 3, '#a9d2c4'); R(33, 3, 5, 3, '#ffffff'); R(33, 4, 5, 1, '#d79a86'); },
    hs2: (R, w, h, sw) => { R(2, 5, 6, 11, '#c3cbcd'); R(1, 7, 8, 7, '#c3cbcd'); R(2, 16, 6, 3, '#8a9499'); R(2, 17, 6, 1, '#f3f7f7'); R(2, 5, 6, 10, sw); R(2, 14, 6, 1, shade(sw, .3)); R(2, 3, 6, 2, shade(sw, -.2)); R(3, 2, 4, 2, '#fffdf6'); R(0, 7, 2, 7, '#fbf8f0'); R(8, 7, 2, 7, '#e3ddd0'); },
    hs3: (R, w, h, sw) => { R(0, 0, 10, 10, '#ffffff'); R(1, 2, 8, 6, '#a3b2b7'); R(3, 4, 4, 3, '#cbe3e8'); R(3, 8, 4, 2, sw); R(4, 0, 2, 4, '#8a9499'); R(3, 4, 4, 1, '#5c656b'); R(2, 10, 6, 18, sw); R(2, 10, 6, 1, shade(sw, .3)); [12, 15, 17, 23].forEach(y => R(2, y, 6, 1, shade(sw, -.18))); R(0, 14, 2, 7, '#fbf8f0'); R(8, 14, 2, 7, '#e3ddd0'); },
    hs4: (R, w, h, sw) => { const C = { '#8fbfae': '#d79a86', '#eadfc4': '#8fbfae', '#d79a86': '#e6d9bd' }[sw] || '#d79a86'; R(1, 2, 8, 8, C); R(1, 9, 8, 1, shade(C, -.2)); R(4, 0, 2, 2, '#8a9499'); R(2, 0, 6, 8, shade(sw, -.16)); R(1, 1, 8, 6, shade(sw, -.16)); R(2, 1, 6, 6, sw); R(3, 2, 2, 2, shade(sw, .5)); },
    hs5: (R, w, h, sw) => { const B = { '#c8574c': '#5a86b4', '#8fbfae': '#e8a9a0', '#8a5f48': '#c9a06a' }[sw] || '#5a86b4'; R(2, 0, 6, 10, '#8a9499'); R(0, 2, 10, 6, '#8a9499'); R(1, 1, 8, 8, '#c3cbcd'); R(2, 2, 6, 6, '#fbf8f0'); R(2, 2, 3, 2, sw); R(6, 5, 2, 3, sw); R(6, 2, 2, 3, B); R(2, 5, 3, 3, B); R(4, 4, 2, 2, '#fff6e0'); },
    hs6: (R, w, h, sw) => { R(0, 1, 30, 9, '#c3cbcd'); for (let i = 0; i < 3; i++) { R(1 + i * 9 + (i > 1 ? 1 : 0), 3, 9, 6, sw); R(1 + i * 9 + (i > 1 ? 1 : 0), 8, 9, 1, '#fbf4e6'); R(1 + i * 9 + (i > 1 ? 1 : 0), 1, 9, 2, shade(sw, -.16)); if (i) R(i * 9 + 1, 1, 1, 8, shade(sw, -.3)); } R(0, 1, 30, 1, '#fbf4e6'); R(0, 1, 1, 9, '#f3f7f7'); },
    hs7: (R, w, h, sw) => { R(0, 1, 10, 9, shade(sw, -.2)); R(0, 1, 1, 9, sw); [['#e8c06a', '#7f97ab'], ['#8fbfae', '#e8b4a8'], ['#d98a78', '#7fa9b8']].forEach((g, r) => g.forEach((q, i) => { R(1 + i * 4, 1 + r * 3, 4, 2, q); R(1 + i * 4, 1 + r * 3, 4, 1, shade(q, .4)); })); },
    hs8: (R, w, h, sw) => { R(0, 0, 10, 10, '#8a9499'); R(1, 1, 8, 8, sw); [[2, 2], [5, 2], [2, 5], [5, 5]].forEach(([x, y]) => { R(x, y, 3, 3, '#e0705e'); R(x, y, 3, 1, '#f0a898'); R(x + 1, y + 1, 1, 1, '#8a3f38'); }); },
    hs9: (R, w, h, sw) => { [[1, 0], [8, 0], [0, 4], [9, 4], [1, 8], [8, 8], [4, 9], [6, 9]].forEach(([x, y]) => R(x, y, 1, 1, '#8a9499')); R(2, 1, 6, 8, shade(sw, -.2)); R(1, 2, 8, 6, shade(sw, -.2)); R(2, 2, 6, 6, sw); R(3, 3, 2, 1, shade(sw, .5)); R(4, 4, 2, 2, '#c3cbcd'); },
    hs10: (R, w, h, sw) => { R(0, 0, 20, 10, '#b58c5e'); R(0, 0, 20, 9, '#c9a478'); const o = (x, y, d) => { R(x + 1, y, d - 2, d, sw); R(x, y + 1, d, d - 2, sw); R(x + 1, y + 1, d >> 1, 1, shade(sw, .3)); }; o(1, 2, 5); R(3, 1, 2, 2, shade(sw, -.2)); o(6, 0, 8); R(8, 3, 1, 1, shade(sw, -.24)); R(11, 5, 1, 1, shade(sw, -.24)); o(14, 2, 5); R(16, 2, 1, 4, shade(sw, -.24)); },
    hs11: (R, w, h, sw) => { R(1, 10, 28, 9, '#c3cbcd'); R(0, 11, 30, 5, '#c3cbcd'); R(1, 10, 28, 7, '#f3ecdc'); R(0, 11, 30, 4, '#f3ecdc'); R(2, 17, 27, 2, sw); for (let i = 5; i < 29; i += 4) R(i, 17, 1, 2, shade(sw, .5)); R(5, 12, 4, 3, '#7fb07c'); R(6, 12, 1, 1, '#a9cf9a'); R(13, 12, 7, 4, '#d79a86'); R(13, 12, 7, 3, '#fffdf6'); R(16, 12, 1, 3, '#b9b2a2'); R(22, 12, 5, 3, shade(sw, -.24)); R(23, 13, 3, 1, '#fffdf6'); },
    hs12: (R, w, h, sw) => { R(0, 1, 30, 9, shade(sw, -.3)); R(1, 2, 28, 7, '#fbf6ea'); for (let i = 0; i < 6; i++) { const x = 2 + (i % 3) * 9, y = 2 + (i > 2 ? 4 : 0); R(x + 1, y, 5, 3, sw); R(x + 2, y, 3, 2, ['#6f4a38', '#8a5f48', '#8a3f48'][i % 3]); } R(3, 6, 1, 3, '#b33a2f'); R(7, 6, 1, 3, '#b33a2f'); },
    hs13: (R, w, h, sw) => { R(1, 1, 18, 8, '#444a55'); R(1, 1, 18, 1, '#6a717c'); R(4, 3, 1, 5, sw); [3, 5, 7].forEach(y => R(5, y, 2, 1, sw)); [[10, 3], [11, 4], [12, 5], [15, 3], [14, 4], [13, 5], [11, 6], [14, 6], [10, 7], [15, 7]].forEach(([x, y]) => R(x, y, 1, 1, '#fff2f0')); },
    hs14: (R, w, h, sw) => { const b = sw === '#e6d9bd' ? '#8a5f48' : '#f3ecdc', D = (x, y) => { let m = 99; for (let i = 0; i <= 20; i++) { const t = (200 + i * 7) * Math.PI / 180; m = Math.min(m, Math.hypot(x - 20 - Math.cos(t) * 11, y - 24.2 - Math.sin(t) * 12.1) - 9.5 + i * .07); } return m; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = D(x + .5, y + .5); if (m < 0) R(x, y, 1, 1, m > -2.6 ? b : sw); } [[9, 17], [25, 11], [31, 19]].forEach(([x, y]) => { R(x, y, 3, 3, b); R(x + 1, y + 1, 1, 1, sw); }); [[17, 11], [12, 23], [30, 13]].forEach(([x, y]) => { R(x, y, 3, 1, b); R(x + 1, y - 1, 1, 3, b); }); },
    bo2: (R, w, h, sw) => { R(2, 1, 6, 8, shade(sw, -.2)); R(1, 2, 8, 6, shade(sw, -.2)); R(2, 2, 6, 6, sw); R(3, 3, 4, 4, '#fff3cc'); R(4, 4, 2, 2, '#fffbe8'); R(0, 4, 1, 2, '#8c9397'); R(9, 4, 1, 2, '#5c6268'); },   // 露營燈
    bo3: (R, w, h, sw) => { R(2, 0, 6, 10, '#a8744a'); R(0, 2, 10, 6, '#a8744a'); R(1, 1, 8, 8, '#b98a5c'); R(6, 1, 3, 3, sw); R(7, 2, 1, 1, '#fffdf0'); R(1, 5, 1, 2, '#fff3c4'); R(2, 5, 4, 2, '#e8b84a'); R(6, 7, 3, 1, '#5c656b'); },
    bo4: (R, w, h, sw) => { R(1, 2, 8, 7, '#b98a58'); R(1, 3, 8, 4, shade(sw, -.22)); R(1, 3, 8, 3, sw); R(3, 4, 4, 1, '#5c6268'); R(1, 6, 4, 1, '#3f4448'); R(6, 6, 2, 1, '#ffeec0'); R(8, 0, 1, 4, '#c9ced2'); R(2, 8, 2, 1, '#d9973a'); },
    bo5: (R, w, h, sw) => { const C = [['#cf4f45', '#4f82b8', '#6aa06a'], ['#e8a0ac', '#a9c8dc', '#f0d890'], ['#a9b2b6', '#bcc4c7', '#98a2a8']], q = C[sw === '#e39aa6' ? 1 : sw === '#a9b2b6' ? 2 : 0], b = (x, y, d, col) => { R(x + 1, y, d - 2, d, col); R(x, y + 1, d, d - 2, col); R(x + 1, y + 1, d - 2, d - 2, '#b4dcec'); }; b(0, 1, 9, q[0]); R(4, 5, 2, 2, '#f0b43c'); R(6, 4, 2, 1, '#e0a030'); b(10, 0, 6, q[1]); b(13, 5, 5, q[2]); },
    bo6: (R, w, h, sw) => { R(0, 0, 10, 8, '#dcb888'); R(1, 1, 8, 6, '#7a5638'); [[1, 1], [5, 1], [1, 4]].forEach(([x, y]) => { R(x, y, 4, 3, sw); R(x + 1, y, 2, 3, '#fffaf0'); }); R(6, 7, 4, 3, sw); R(7, 8, 2, 1, '#f0cc78'); },
    bo7: (R, w, h, sw) => { const T = { '#e9e8e2': '#7f98a8', '#dd8440': '#a3aa8a' }[sw] || '#93a89c'; R(0, 0, 10, 10, shade(T, -.2)); R(0, 0, 10, 9, shade(T, .18)); R(1, 1, 8, 4, shade(sw, -.2)); R(1, 1, 8, 3, sw); R(3, 2, 4, 1, '#4b5157'); R(2, 4, 3, 1, '#7fe0a0'); [['#f6f1e6', '#7fb8e0'], ['#e07a5a', '#f6d67a'], ['#4b5157', '#f0a0b4']].forEach(([a, b], n) => { R(1 + n * 3, 6, 2, 3, a); R(1 + n * 3, 7, 2, 1, b); }); },
    bo8: (R, w, h, sw) => { const b = sw === '#4f7fb0' ? '#e0704a' : '#e6b83e'; R(0, 1, 10, 9, '#a8744a'); R(1, 2, 8, 7, '#7f8f94'); R(0, 1, 10, 1, '#c08a5c'); R(0, 2, 6, 3, sw); R(2, 2, 2, 3, shade(sw, -.4)); R(7, 2, 2, 3, sw === '#4f7fb0' ? '#e0b04a' : sw === '#6b9a6a' ? '#c8705a' : '#5f86a8'); R(1, 6, 3, 2, b); R(5, 6, 4, 2, b); R(4, 8, 1, 1, '#cfe6ee'); },   // 雨衣雨鞋架
    bo9: (R, w, h, sw) => { const W = { '#6f8fb8': ['#e8eef4', '#e8c988'], '#c4635a': ['#f8ebdf', '#9db8c8'], '#dcb257': ['#f9f1d8', '#d08a78'] }[sw] || ['#f8f2e4', '#e8c988']; R(3, 14, 14, 5, '#f3d398'); for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { const q = [sw, W[0], shade(sw, .24), W[1], shade(sw, -.1)][(a * 2 + b * 3) % 5]; R(a * 4, 1 + b * 4, 4, 4, shade(q, -.12)); R(a * 4, 1 + b * 4, 3, 3, q); } R(5, 17, 10, 1, '#ffe8b4'); },
    bo10: (R, w, h, sw) => { R(0, 0, 20, 10, '#d3e0e4'); R(0, 9, 20, 1, '#a3b6be'); [[1, 1, 6], [8, 0, 5], [14, 1, 5], [7, 5, 4], [12, 6, 4]].forEach(([x, y, d], n) => { R(x, y, d, d, sw); R(x + 1, y + 1, d - 2, d - 2, n % 2 ? '#6fa25a' : '#4f7f48'); R(x + 1, y + 1, 1, 1, '#96c274'); }); R(8, 6, 1, 1, '#e88a9c'); R(3, 8, 2, 1, '#8f5230'); },
    bo11: (R, w, h, sw) => { R(0, 0, 20, 20, shade(sw, -.2)); R(0, 0, 20, 19, sw); R(2, 1, 16, 13, '#a9d6ea'); R(2, 8, 16, 6, '#5aa6ca'); R(4, 8, 7, 4, '#f2dea6'); R(5, 8, 5, 3, '#6fa04e'); R(5, 5, 5, 3, '#fbf1da'); R(5, 3, 5, 2, '#d2543f'); R(12, 2, 4, 4, shade(sw, .2)); R(13, 6, 2, 1, shade(sw, .2)); R(12, 2, 4, 1, shade(sw, -.4)); R(3, 15, 9, 3, '#fbf6ea'); R(4, 16, 4, 1, '#a9d6ea'); R(8, 16, 2, 1, '#d2543f'); },
    bo12: (R, w, h, sw) => { R(1, 4, 7, 5, shade(sw, -.2)); R(2, 3, 5, 7, sw); R(2, 5, 1, 1, shade(sw, .3)); R(4, 4, 2, 1, shade(sw, .2)); R(5, 7, 2, 1, '#c65f3a'); R(3, 8, 1, 1, '#c65f3a'); R(6, 0, 4, 3, '#a87a44'); R(7, 0, 1, 3, '#d2aa62'); R(0, 9, 1, 1, sw); R(9, 7, 1, 1, sw); R(4, 1, 2, 1, '#d8c070'); },
    valentine7: (R, w, h, sw) => { const d = shade(sw, -.24), l = shade(sw, .26); R(1, 1, 8, 8, d); R(1, 1, 8, 2, sw); R(1, 1, 8, 1, l); R(1, 3, 1, 5, sw); R(8, 3, 1, 5, sw); R(2, 3, 6, 6, shade(sw, .08)); R(2, 8, 6, 1, l); R(2, 3, 6, 1, d); for (let i = 2; i < 9; i += 2) R(i, 1, 1, 1, '#d8b05c'); },   // 高背絨布椅：椅背一排黃銅釘、兩邊扶手、坐墊前緣亮邊
    cl7: (R, w, h, sw) => { R(1, 1, w - 2, h - 2, shade(sw, -.25)); R(2, 2, w - 4, h - 4, sw); R(4, 7, 3, 2, '#c3c8c9'); R(5, 7, 1, 1, '#2c2c2c'); },
  };
  // 錦鯉從正上方看（2026-12-10，跟斜看同一種花色）：9 × 3 顆，頭朝右（fl 朝左）
  function koiFlat(P, a, b, t, fl) { const S = ['tt.bbbbb.', '.tbbbbbbb', 'tt.bbbbb.'], base = t === 'g' ? '#f0c24a' : '#f8f4ec', fin = t === 'g' ? '#f6dc8a' : '#e8ddd0', red = { k: [[0, 5], [1, 6], [1, 7], [2, 4]], s: [[0, 5], [1, 7]] }[t] || [], blk = t === 's' ? [[1, 4], [2, 6]] : [];
    S.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const ii = fl ? 8 - i : i; let col = ch === 't' ? fin : base; if (red.some(([jj, xx]) => jj === j && xx === i)) col = '#e0442e'; if (blk.some(([jj, xx]) => jj === j && xx === i)) col = '#2a2a2a'; P(a + ii, b + j, col); })); }
  // 雇員從正上方看（2026-12-11）：肩膀一圈制服的顏色、兩隻手、頭頂是髮色（sw）
  // 雇員從正上方看（2026-12-11；第一輪審稿：原本像一團深色橢圓）：頭頂一顆髮色的圓（左上亮、下緣露一點臉）＋兩邊肩膀制服的顏色（白、紅、黑、深藍看得出是哪一類），外面描一圈深色邊
  // 光上身的猛男（2026-12-11 使用者要胸肌腹肌）：肩膀是膚色，加一點制服色看得出是誰（侍者白領子、調酒師兩邊黑背心、救生員下面露一點紅泳褲、管家黑燕尾服中間敞開）
  const BARE_TOP = { st1: (dx, dy, sk) => dy < -.2 && Math.abs(dx) < 2.6 ? '#f6f3ec' : sk, st2: (dx, dy, sk) => Math.abs(dx) > 2.6 ? '#26282c' : sk, st3: (dx, dy, sk) => dy > 1.1 ? '#d2503a' : sk, st4: (dx, dy, sk) => Math.abs(dx) < 1.6 && dy > -.4 ? sk : '#26282c' };
  X.FURN_KEYS.forEach(k => { if (X.FURN[k].staff) FLAT6[k] = (R, w, h, sw) => { const S = root.XiaodaoStaff, p = S && S.ROLE[k] ? S.ROLE[k].pal : {}, v = X.FURN[k].colors.find(c => c.sw === sw) || X.FURN[k].colors[0], hair = v.hair || sw, skin = S && S.skinOf ? S.skinOf(v.skin || '#f2cfae').b : v.skin || '#f2cfae';
    const body0 = p.V || p.T || '#f6f3ec', body = body0 === 'kimono' ? (v.kimono || '#5d6f86') : body0, inHead = (x2, y) => { const dx = x2 + .5 - w / 2, dy = y + .5 - h * .5; return dx * dx + dy * dy <= 8.6; }, inBody = (x2, y) => { const dx = x2 + .5 - w / 2, dy = y + .5 - h * .56; return (dx / 4.7) ** 2 + (dy / 2.2) ** 2 <= 1; };
    for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const dx = x2 + .5 - w / 2, dy = y + .5 - h / 2;
      if (inHead(x2, y)) R(x2, y, 1, 1, dy > 1.4 && Math.abs(dx) < 2 ? skin : dx + dy < -1.6 ? shade(hair, .3) : dx + dy > 1.6 ? shade(hair, -.15) : hair);   // 頭頂大一顆；下緣一點膚色（臉邊），第二輪審稿：救生員原本像紅色瓢蟲
      else if (inBody(x2, y)) { const sk = skin, bc = BARE_TOP[k] ? BARE_TOP[k](dx, dy, sk) : body; R(x2, y, 1, 1, dy < 0 ? shade(bc, .1) : dx > 2 ? shade(bc, -.14) : bc); }
      else if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([u, q]) => inHead(x2 + u, y + q) || inBody(x2 + u, y + q))) R(x2, y, 1, 1, '#3a2e26'); } }; });
  // 人工草皮從正上方看（跟斜看同一套顏色）：大片深淺、一根根草葉左上亮、右下一顆影子；ox、oy 是在畫布上的位置（顏色照畫布座標，才接得起來）
  function turfFlat(R, w, h, ox = 0, oy = 0) { for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const px = x2 + ox, py = y + oy, base = hash(Math.floor(px / 7) + 311, Math.floor(py / 7) + 97) > .62 ? '#667f3f' : '#6e8a46', hh = hash(px, py);
    R(x2, y, 1, 1, hh > .88 || hash(px, py + 1) > .96 ? shade(base, .16) : hash(px - 1, py - 1) > .88 ? shade(base, -.14) : hh < .03 ? shade(base, -.1) : base); } }
  if (root.XiaodaoPetgear) Object.assign(FLAT6, root.XiaodaoPetgear.flat(shade));   // 寵物用品（2026-12-26）
  function shade(c, f) { const a = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = f > 0 ? a.map(v => v + (255 - v) * f) : a.map(v => v * (1 + f)); return '#' + b.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  const FLAT_ROT = { sofa5: 2 };
  function tile(k, c, rot, night, j) {   // j：木樁燈串跟旁邊那組接起來（X.strJoin），電線拉到邊上接成一條
    rot = (rot + (FLAT_ROT[k] || 0)) & 3;   // L 型沙發（2026-12-10 L 形佔地）：furn.png 那張是 ⌞，斜看和規則的格子是 ⌝，轉半圈才對得起來
    const f = X.FURN[k], col = f.colors[c] || f.colors[0], src = night && col.nt ? col.nt : col.d, id = k + c + rot + (night && col.nt ? 'n' : '') + (j ? (j.s ? 'S' : '') + (j.e ? 'E' : '') : '');
    if (tileCache.has(id)) return tileCache.get(id);
    if (!src && FLAT6[k]) {   // 2026-12-09 陸的家具：平面圖畫一張從正上方看的小圖（沒轉之前畫，再轉方向）
      const w0 = f.w * 10, h0 = f.kind === 'pic' ? 16 : f.h * 10, c0 = document.createElement('canvas'); c0.width = w0; c0.height = h0; const g = c0.getContext('2d'), R2 = (xx, yy, ww, hh, cc) => { g.fillStyle = cc; g.fillRect(xx, yy, ww, hh); };
      FLAT6[k](R2, w0, h0, col.sw || '#b07f50', col.n, j);
      const rw = rot & 1 ? h0 : w0, rh = rot & 1 ? w0 : h0, r = document.createElement('canvas'); r.width = rw; r.height = rh; const x = r.getContext('2d'); x.imageSmoothingEnabled = false;
      if (rot === 1) { x.translate(rw, 0); x.rotate(Math.PI / 2); } else if (rot === 2) { x.translate(rw, rh); x.rotate(Math.PI); } else if (rot === 3) { x.translate(0, rh); x.rotate(-Math.PI / 2); }
      x.drawImage(c0, 0, 0); tileCache.set(id, r); return r;
    }
    if (!src) {   // 2026-12-03 新家具沒有拼圖：平面圖用一塊色塊（深一點的邊）代替
      const w0 = f.w * 10, h0 = f.kind === 'pic' ? 16 : Math.max(1, f.h) * 10, rw0 = rot & 1 ? h0 : w0, rh0 = rot & 1 ? w0 : h0, r0 = document.createElement('canvas'); r0.width = rw0; r0.height = rh0; const x0 = r0.getContext('2d');
      x0.fillStyle = '#5a4a3a'; x0.fillRect(0, 0, rw0, rh0); x0.fillStyle = col.sw || '#b07f50'; x0.fillRect(1, 1, rw0 - 2, rh0 - 2); x0.fillStyle = 'rgba(255,255,255,.25)'; x0.fillRect(1, 1, rw0 - 2, 1);
      tileCache.set(id, r0); return r0;
    }
    const [sx, sy, sw, sh] = src, rw = rot & 1 ? sh : sw, rh = rot & 1 ? sw : sh, r = document.createElement('canvas'); r.width = rw; r.height = rh; const x = r.getContext('2d'); x.imageSmoothingEnabled = false;
    if (rot === 1) { x.translate(rw, 0); x.rotate(Math.PI / 2); } else if (rot === 2) { x.translate(rw, rh); x.rotate(Math.PI); } else if (rot === 3) { x.translate(0, rh); x.rotate(-Math.PI / 2); }
    if (ATLAS) x.drawImage(ATLAS, sx, sy, sw, sh, 0, 0, sw, sh);
    if (ATLAS) tileCache.set(id, r); return r;   // 圖還沒載好的不存（不然之後一直是空的）
  }
  function drawFurn(x, k, c, rot, a, b, night, alpha, j) {
    if (X.FURN[k].turf) {   // 人工草皮地墊（2026-12-11）：草葉照畫布座標撒，相鄰兩塊接成一整片（不畫邊、不畫影子）
      const [fw, fh] = X.fpOf(k, rot), a0 = Math.round(a), b0 = Math.round(b); if (alpha != null) x.globalAlpha = alpha;
      turfFlat((xx, yy, ww, hh, cc) => { x.fillStyle = cc; x.fillRect(a0 + xx, b0 + yy, ww, hh); }, fw * T, fh * T, a0, b0); x.globalAlpha = 1; return;
    }
    const t = tile(k, c, rot, night, j), d = SHADOW_D[X.FURN[k].kind] != null ? SHADOW_D[X.FURN[k].kind] : 2;
    if (alpha != null) x.globalAlpha = alpha;
    if (d) { const s = document.createElement('canvas'); s.width = t.width; s.height = t.height; const sx = s.getContext('2d'); sx.drawImage(t, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = 'rgba(40,30,20,.22)'; sx.fillRect(0, 0, t.width, t.height); x.drawImage(s, a + d, b + d); }
    x.drawImage(t, a, b); x.globalAlpha = 1;
  }

  // 展示櫃（2026-11-22 改）：家具圖裡玻璃下面原本畫好的裝飾先用空玻璃蓋掉，再把真的藏品縮小擺進去（沿著櫃子長的那一邊排）；
  // 稀有、傳說下面墊一條金／朱色的台子，最上面一層玻璃反光。要 render 用 opt.z 放大畫（一格 10 顆 × z），不然藏品只有幾顆像素看不出來
  function caseShow(x, s, t, a, b) {
    const n = X.HOLD[t.key].n, [fw, fh] = X.fpOf(t.key, t.rot), W = fw * T, H = fh * T, long = W >= H, list = X.caseItems(s, t.id);
    const ix = a + 1, iy = b + 1, iw = W - 2, ih = H - 2;
    x.fillStyle = '#cfe6ea'; x.fillRect(ix, iy, iw, ih);
    x.fillStyle = '#eef7f8'; if (long) x.fillRect(ix, iy, iw, .6); else x.fillRect(t.rot === 1 ? ix + iw - .6 : ix, iy, .6, ih);
    const slot = (long ? iw : ih) / n, deep = long ? ih : iw, sz = Math.min(slot - .4, deep - 1.2);
    list.forEach(it => {
      const c = X.COLL[it.key], m = (it.at + .5) * slot, cx = long ? ix + m : ix + iw / 2, cy = long ? iy + ih / 2 + .3 : iy + m;
      x.fillStyle = 'rgba(40,60,70,.25)'; x.fillRect(cx - sz * .4, cy + sz / 2 - .3, sz * .8, .6);
      if (c.r !== 'n') { x.fillStyle = X.RARE[c.r][1]; x.fillRect(cx - sz * .45, cy + sz / 2 - .1, sz * .9, .5); }
      if (COATLAS) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(COATLAS, c.d[0], c.d[1], c.d[2], c.d[3] - 4, cx - sz / 2, cy - sz / 2 + sz / 6, sz, sz * 5 / 6); x.imageSmoothingEnabled = false; }   // 不要藏品圖底下的台座（2026-11-30）
    });
    x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(ix, iy, iw, ih);
    x.save(); x.beginPath(); x.rect(ix, iy, iw, ih); x.clip(); x.fillStyle = 'rgba(255,255,255,.4)';   // 玻璃的斜反光
    for (let k = 2; k < iw + ih; k += 9) { x.beginPath(); x.moveTo(ix + k, iy); x.lineTo(ix + k + .9, iy); x.lineTo(ix + k + .9 - ih * .6, iy + ih); x.lineTo(ix + k - ih * .6, iy + ih); x.closePath(); x.fill(); }
    x.restore();
  }
  // 捌・睡著的朋友（平面圖，2026-12-16）：枕頭那頭一顆頭（角色的主色、深色邊；'none' 是被子蓋過頭，只露一撮頭髮），被子鼓一條，頭上兩個白色「z」（深色邊）
  const SLEEP_HEAD = { julie: '#f2d24c', appleduck: '#e0442e', raccoon: '#9a9590', captain: '#f3f1ec', cat: '#e0a050', dog: '#c9a072', mole: '#6e5a4e', nugget: '#e0a848', xiaowu: '#3d4246' };
  function sleeperFlat(x, t, a, b, who) {
    const [fw, fh] = X.fpOf(t.key, t.rot), W = fw * T, H = fh * T, r = t.rot & 3, P = (u, v) => r === 0 ? [a + u * W, b + v * H] : r === 1 ? [a + (1 - v) * W, b + u * H] : r === 2 ? [a + (1 - u) * W, b + (1 - v) * H] : [a + v * W, b + (1 - u) * H];   // 床沒轉之前枕頭在北邊（v 小）
    const px = (u, v, w, h, c) => { const [p, q] = P(u, v); if (r & 1) [w, h] = [h, w]; x.fillStyle = c; x.fillRect(Math.round(p - w / 2), Math.round(q - h / 2), w, h); };   // 床轉 90 度，寬高對調
    // 第三輪審稿（2026-12-16）：被子底下鼓成人形——外面一圈暗一階的陰影線、左上一條淡粉亮邊；被子蓋過頭的頭比身體亮一階、枕頭那端冒出深咖啡的頭髮
    const LP = r & 1 ? W : H, [ca, cb] = P(.5, .55); let col = '#d8c7a8'; try { const m = x.getTransform(), d = x.getImageData(Math.round(m.a * ca + m.e), Math.round(m.d * cb + m.f), 1, 1).data; if (d[3]) col = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join(''); } catch (e) { }
    const lt = shade(col, .3), pink = '#' + [1, 3, 5].map((i, k) => { const v = parseInt(lt.slice(i, i + 2), 16); return Math.round(v + ([255, 200, 208][k] - v) * .45).toString(16).padStart(2, '0'); }).join(''), dark = shade(col, -.36);
    const ov = (vp, ra, rb, c, du = 0, dv = 0) => { const [p, q] = P(.5, vp / LP), rx = r & 1 ? rb : ra, ry = r & 1 ? ra : rb; x.fillStyle = c; for (let yy = -ry; yy <= ry; yy++) { const w2 = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy / (ry + .5)) ** 2))); x.fillRect(Math.round(p - w2 + du), Math.round(q + yy + dv), w2 * 2 + 1, 1); } };
    const lump = parts => { parts.forEach(([vp, ra, rb]) => ov(vp, ra + 1, rb + 1, dark)); parts.forEach(([vp, ra, rb]) => ov(vp, ra, rb, shade(col, -.1))); parts.forEach(([vp, ra, rb]) => ov(vp, ra - 1, rb - 1, pink, -1, -1)); parts.forEach(([vp, ra, rb]) => ov(vp, ra - 1, rb - 1, shade(col, .1))); };   // 一層一層畫完再畫下一層，幾團之間不會有縫
    const hid = who === 'none', AC = r & 1 ? H : W, half = Math.max(5, Math.round(AC * .28));
    if (hid) { lump([[LP * .87, Math.round(half * .5), 2], [LP * .6, Math.round(half * .74), Math.round(LP * .2)], [LP * .43, half, Math.round(LP * .12)]]);
      const hr = Math.max(4, Math.round(half * .72)); ov(LP * .2, hr + 1, hr + 1, dark); ov(LP * .2, hr, hr, shade(col, -.04)); ov(LP * .2, hr - 1, hr - 1, pink, -1, -1); ov(LP * .2, hr - 1, hr - 1, shade(col, .16));
      const hair = '#33241c', hv2 = k => (LP * .2 - hr + k) / LP; px(.5, hv2(0), 6, 2, hair); px(.5, hv2(-1), 4, 1, hair); px(.5 - 3.5 / AC, hv2(1.5), 1, 2, hair); px(.5 + 3.5 / AC, hv2(1.5), 1, 2, hair); px(.5 + 1 / AC, hv2(-2), 1, 1, hair); px(.5 - 1 / AC, hv2(0), 2, 1, '#5c4434'); }
    else { lump([[LP * .72, Math.round(half * .78), Math.round(LP * .15)], [LP * .5, half, Math.round(LP * .15)]]);
      px(.5, .17, 8, 8, '#2a2438'); px(.5, .17, 6, 6, SLEEP_HEAD[who] || '#c9a072'); px(.42, .15, 1, 1, '#2a2438'); px(.58, .15, 1, 1, '#2a2438'); }
    const [za, zb] = P(.5, .17), Z = (zx, zy) => { x.fillStyle = '#2a2438'; x.fillRect(zx - 1, zy - 1, 5, 6); x.fillStyle = '#ffffff'; x.fillRect(zx, zy, 3, 1); x.fillRect(zx + 2, zy + 1, 1, 1); x.fillRect(zx + 1, zy + 2, 1, 1); x.fillRect(zx, zy + 3, 3, 1); };
    Z(Math.round(za + 4), Math.round(zb - 9)); Z(Math.round(za + 9), Math.round(zb - 15));
  }
  // 一層的版面：每一間在圖上的位置 { id, name, w, h, x0, y0（地板左上） }
  function layout(s, fi) {
    const fl = X.floorsOf(s)[fi]; if (!fl) return null;
    const H = Math.max(...fl.rooms.map(r => r.h)); let x = 4; const rooms = [];
    fl.rooms.forEach(r => { rooms.push(Object.assign({}, r, { x0: x, y0: TOP })); x += r.w * T + 4; });
    return { n: fl.n, rooms, W: x, H: TOP + H * T + 4 + (fi === 0 ? 6 : 0) };
  }
  // 畫一層：opt.z 放大幾倍畫（像素還是方的，展示櫃的藏品才畫得清楚；回傳的 layout 還是用一倍的座標）、opt.night 亮燈、opt.ghost 半透明預覽 { k, c, rot, room, x, y, bad }、opt.hide 不畫的那件（正在移動）
  function render(s, fi, opt = {}) {
    const L = layout(s, fi); if (!L) return null;
    const B = new Buf(L.W, L.H), night = !!opt.night, nightOf = r => r.b1 ? !!r.cinema : night;   // 捌的地下室：不分晝夜，一直開燈（影音室一直是放映中的暗燈）
    B.R(0, 0, L.W, L.H, '#3a3029');
    L.rooms.forEach((r, i) => {
      const st = X.styleOf(s, r.id), w = r.w * T, h = r.h * T;
      if (r.open) openNorth(B, r.x0 - 4, w + 8, !!r.moss, night); else northWall(B, r.x0 - 4, w + 8, st.paper, X.level(s, 'house'));
      if (r.seaWin) seaWall(B, r.x0, w, night);
      annexWall(B, r, w, nightOf(r), X.placedIn(s, r.id).filter(t => X.FURN[t.key].kind === 'pic' && !X.picWest(t)).map(t => [t.at[0], t.at[0] + X.FURN[t.key].w]));   // 捌（2026-12-16）：影音室的布幕、健身房的鏡牆、客房・松的壁櫥
      wall9(B, r, w, nightOf(r));   // 玖、拾（2026-12-18）：拱窗、玻璃牆、大門和絆匾
      if (!(r.wa && st.floor === 5 && tatamiFloor(B, r.x0, TOP, w, h)) && !(r.tatG && st.floor === 5 && tatamiFloor(B, r.x0, TOP, w, h, r.tatG === 2 ? 2 : 6))) floor(B, r.x0, TOP, w, h, st.floor, X.level(s, 'house'));
      if (r.h * T < L.H - TOP - 4 - (fi === 0 ? 6 : 0)) { const y0 = TOP + h + 4, hh = L.H - 4 - (fi === 0 ? 6 : 0) - y0; under(B, r.x0 - 4, y0, w + 8, hh, L.rooms.some(q => q.moss), X.level(s, 'house')); hWall(B, r.x0 - 4, TOP + h, w + 8); }   // 比較矮的房間（衣帽間、主浴、茶室）下面：不是房間（點不到、不能擺），畫成外面
      // 窗：每 6 格一扇，有掛畫的地方不開窗
      const pics = X.placedIn(s, r.id).filter(t => X.FURN[t.key].kind === 'pic' && !(X.picWest && X.picWest(t))).map(t => [t.at[0], t.at[0] + X.FURN[t.key].w]);
      { const n = Math.max(1, Math.floor((r.w + 2) / 6)), gap = (r.w - 2 * n) / (n + 1);   // 窗平均分佈（跟斜看一樣）
        if (X.level(s, 'house') > 1 && !r.open && !r.noWin && !r.noN && !r.seaWin) for (let k = 0; k < n; k++) { const c = gap + k * (2 + gap); if (!pics.some(([a, b]) => c < b + 0.5 && a < c + 2.5)) windowN(B, Math.round(r.x0 + c * T + 2), 2 * T - 4, night); } }
      (r.block || []).forEach(([bx, by, bw, bh, kind]) => kind === 'brook' ? brookFlat(B, r, bx, by, bw, bh, r.x0, TOP) : kind ? fixture(B, kind, r.x0 + bx * T, TOP + by * T, bw * T, bh * T, opt.lift != null ? opt.lift : X.liftOf ? X.liftOf(s, fi) : 0, bx === 0) : stairs(B, r.x0 + bx * T, TOP + by * T, bw * T, bh * T, opt.stair != null ? opt.stair : X.stairOf ? X.stairOf(s) : 0));
    });
    // 牆：左右外牆、房間之間（中間留門）、下面（一樓客廳留大門）
    vWall(B, 0, 0, L.H - (fi === 0 ? 6 : 0)); vWall(B, L.W - 4, 0, L.H - (fi === 0 ? 6 : 0));
    const bottom = L.H - 4 - (fi === 0 ? 6 : 0);
    L.rooms.forEach((r, i) => {
      if (i) { const p = L.rooms[i - 1], a = r.x0 - 4, gw = r.wa ? 14 : 24, mid = TOP + X.doorMid(r, p) * T - gw / 2, end = Math.min(bottom, TOP + (L.rooms.some(q => q.moss) ? Math.min(p.h, r.h) : Math.max(p.h, r.h)) * T + 4);   // 庭園層：茶室下面的苔庭跟庭園接在一起，那一段不畫牆   // 門在兩間共用那段的中間；茶室的躙口窄一點、加木門檻
        vWall(B, a, 0, mid); vWall(B, a, mid + gw, end - mid - gw); floor(B, a, mid, 4, gw, X.styleOf(s, r.id).floor, X.level(s, 'house')); if (r.wa) { B.R(a, mid, 4, gw, '#a8845a'); B.R(a + 1, mid, 1, gw, '#7c5a38'); B.R(a, mid - 1, 4, 1, '#3d2a1a'); B.R(a, mid + gw, 4, 1, '#3d2a1a'); } }
      if (r.eDoor && i === L.rooms.length - 1) { const a = L.W - 4, mid = TOP + X.doorMid(r) * T - 12; floor(B, a, mid, 4, 24, 0, X.level(s, 'house')); B.R(a + 2, mid, 2, 24, '#e8dcc0'); B.R(a + 2, mid, 2, 1, '#6e4f34'); B.R(a + 2, mid + 23, 2, 1, '#6e4f34'); B.R(a + 2, mid + 12, 2, 1, '#b89c74'); }   // 茶室東牆的茶道口：一扇白色的襖（拉門）
      if (fi === 0 && r.id === 'main') { const d = r.x0 + Math.floor(r.w / 2) * T - 8; hWall(B, r.x0 - 4, bottom, d - r.x0 + 4); hWall(B, d + 16, bottom, r.x0 + r.w * T - d - 16 + 4); floor(B, d, bottom, 16, 4, X.styleOf(s, r.id).floor, X.level(s, 'house')); doormat(B, d, bottom + 4, 16); }
      else hWall(B, r.x0 - 4, bottom, r.w * T + 8);   // 比較矮的房間（下面是走廊）一樣畫到最下面這道外牆
    });
    const z = Math.max(1, Math.round(opt.z || 1)), cv = opt.canvas || document.createElement('canvas'); if (cv.width !== L.W * z || cv.height !== L.H * z) { cv.width = L.W * z; cv.height = L.H * z; }
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
    if (z === 1) x.putImageData(new ImageData(B.d, L.W, L.H), 0, 0);
    else { const b0 = document.createElement('canvas'); b0.width = L.W; b0.height = L.H; b0.getContext('2d').putImageData(new ImageData(B.d, L.W, L.H), 0, 0); x.drawImage(b0, 0, 0, L.W * z, L.H * z); x.setTransform(z, 0, 0, z, 0, 0); }
    // 家具：地毯 → 其他照 y 排 → 掛畫
    L.rooms.forEach(r => {
      const list = X.placedIn(s, r.id).filter(t => t.id !== opt.hide), lay = t => X.layerOf(t.key);
      const at = t => [r.x0 + t.at[0] * T, lay(t) === 'pic' ? 4 : TOP + t.at[1] * T];
      list.filter(t => lay(t) === 'rug').forEach(t => { const [a, b] = at(t); drawFurn(x, t.key, t.c, t.rot, a, b, nightOf(r)); });
      list.filter(t => lay(t) === 'obj' && !(opt.staff === 'anim' && X.FURN[t.key].staff)).sort((p, q) => p.at[1] - q.at[1] || (X.FURN[q.key].cells ? 1 : 0) - (X.FURN[p.key].cells ? 1 : 0)).forEach(t => { const [a, b] = at(t); drawFurn(x, t.key, t.c, t.rot, a, b, night, undefined, t.key === 'ot11' ? X.strJoin(s, r.id, t, opt.hide) : null); if (X.HOLD && X.HOLD[t.key] && X.HOLD[t.key].t === 'case') caseShow(x, s, t, a, b); });
      if (opt.sleepers) list.filter(t => opt.sleepers[t.id]).forEach(t => { const [a, b] = at(t); sleeperFlat(x, t, a, b, opt.sleepers[t.id]); });   // 捌：客房床上睡著的朋友（2026-12-16）
      list.filter(t => lay(t) === 'ceil').sort((p, q) => p.at[1] - q.at[1]).forEach(t => { const [a, b] = at(t); drawFurn(x, t.key, t.c, t.rot, a, b, nightOf(r)); });   // 掛天花板的（2026-12-15）：畫在地上的家具上面
      list.filter(t => lay(t) === 'pic').forEach(t => {
        if (X.picWest && X.picWest(t)) { const f = X.FURN[t.key], b = TOP + t.at[1] * T + 1, h = f.w * T - 2, col = (f.colors[t.c] || f.colors[0]).sw || '#b07f50'; x.fillStyle = '#3a3029'; x.fillRect(r.x0 - 1, b, 1, h); x.fillStyle = col; x.fillRect(r.x0, b, 2, h); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(r.x0, b, 2, 1); return; }   // 掛西牆的（2026-12-04）：平面圖從正上方看只看得到畫的側邊，畫成貼著西牆的一條
        const [a, b] = at(t); drawFurn(x, t.key, t.c, 0, a, b, nightOf(r)); });
      const g = opt.ghost; if (g && g.room === r.id) {
        const pic = X.FURN[g.k].kind === 'pic', a = r.x0 + g.x * T, b = pic ? 4 : TOP + g.y * T, [fw, fh] = X.fpOf(g.k, g.rot);
        drawFurn(x, g.k, g.c, g.rot, a, b, nightOf(r), .6);
        x.strokeStyle = g.bad ? 'rgba(179,58,47,.95)' : '#ffffff'; x.lineWidth = 1; x.setLineDash([2, 2]); x.strokeRect(a + .5, b + .5, fw * T - 1, (pic ? F : fh * T) - 1); x.setLineDash([]);
      }
    });
    if (L.rooms.some(r => r.b1)) { x.fillStyle = 'rgba(16,18,36,.62)'; L.rooms.forEach(r => { if (!nightOf(r)) return; x.fillRect(r.x0 - 4, 0, r.w * T + 8, L.H);   // 地下室：只有影音室暗（一直是放映中），布幕照樣亮
        if (r.cinema) { const tc = document.createElement('canvas'); tc.width = L.W; tc.height = L.H; tc.getContext('2d').putImageData(new ImageData(B.d, L.W, L.H), 0, 0); const sb = (r.block || []).find(q => q[4] === 'seats') || [3, 0, 4], a0 = r.x0 + Math.round((sb[0] + .5) * T) - 1, w0 = Math.round((sb[2] - 1) * T) + 2; x.drawImage(tc, a0, 4, w0, TOP - 4, a0, 4, w0, TOP - 4);
          x.fillStyle = 'rgba(207,224,255,.08)'; x.beginPath(); x.moveTo(a0 + w0 / 2, TOP + (r.h - .5) * T); x.lineTo(a0 + w0, TOP); x.lineTo(a0, TOP); x.closePath(); x.fill(); } }); }   // 投影機打到布幕的一道淡光
    else if (night) { x.fillStyle = 'rgba(20,24,48,.28)'; x.fillRect(0, 0, L.W, L.H); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    // 雇員走動（2026-12-11 審稿：平面圖跟斜看同一套規則走 XiaodaoStaff.walkGrid／walker）：雇員不跟家具一起畫，另一層一格一格走
    // 寵物（2026-12-23）：opt.pets 是這一層的寵物 [{ id, key, room（住哪一間）, nm }]，跟斜看同一套（XiaodaoPets.crew）；沒給就跟以前一模一樣
    let staffAnim = null; const PT = opt.pets && opt.pets.length && root.XiaodaoStaff && root.XiaodaoPets || null, dimOf = r => r.b1 ? (r.cinema ? [16, 18, 36, .62] : null) : night ? [20, 24, 48, .28] : null, petsOf = r => opt.pets.filter(p => { const q = p.room || String(p.in || '').replace(/^room:/, ''); return q ? q === r.id : r === L.rooms[0]; }), placedOf = r => X.placedIn(s, r.id).filter(t => t.id !== opt.hide);
    if (opt.staff === 'anim' && root.XiaodaoStaff) { const SF = root.XiaodaoStaff, walkers = [], pets = [];
      L.rooms.forEach(r => { const st = X.placedIn(s, r.id).filter(t => X.FURN[t.key].staff && t.id !== opt.hide), ps = PT ? petsOf(r) : []; if (!st.length && !ps.length) return; const grid = SF.walkGrid(s, r, fi), group = new Map(); st.forEach(t => { const w = SF.walker(t, grid, { night, group, keep: opt.staffKeep }); w.rx = r.x0; walkers.push(w); });
        if (ps.length) PT.crew(ps, s, r, fi, grid, { night, group, keep: opt.staffKeep, greet: opt.greet, placed: placedOf(r) }).forEach(w => { w.rx = r.x0; w.dim = dimOf(r); pets.push(w); }); });
      if (walkers.length || pets.length) { const base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; base.getContext('2d').drawImage(cv, 0, 0);
        staffAnim = { flat: true, z, walkers, pets, base, night, prev: [], last: null, shown: [] }; staffAnim.frame = (ctx, t, mid) => staffFrameFlat(staffAnim, ctx, t, mid); staffAnim.hit = (px, py) => (staffAnim.shown || []).slice().reverse().find(o => px >= o.x0 && px < o.x0 + T && py >= o.y0 && py < o.y0 + T) || null; } }
    // 靜止的一張（存圖）：給了 pets 就坐著、睡著畫上去；擺放中（有 ghost、hide）不畫，petsStill 給 true／false 就照它
    else if (PT && opt.staff == null && (opt.petsStill != null ? opt.petsStill : !(opt.ghost || opt.hide))) { x.save(); x.setTransform(z, 0, 0, z, 0, 0); L.rooms.forEach(r => { const ps = petsOf(r); if (ps.length) PT.stillCrew(ps, s, r, fi, { night, keep: opt.staffKeep, placed: placedOf(r) }).sort((p, q) => p.j - q.j).forEach(w => { w.rx = r.x0; w.dim = dimOf(r); petFlat(x, PT, w); }); }); x.restore(); }
    return { canvas: cv, layout: L, z, staffAnim };
  }
  // 平面圖的雇員走一格（動畫迴圈呼叫）：上一張、這一張那幾格先貼回原圖，再畫從上面看的小圖（晚上蓋一層跟房間一樣的夜色）
  const flatNight = new Map(), dimC = new Map(), dim = (c, d) => { const id = c + d[3]; let v = dimC.get(id); if (!v) { v = '#' + [1, 3, 5].map((i, k) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - d[3]) + d[k] * d[3]).toString(16).padStart(2, '0')).join(''); dimC.set(id, v); } return v; };
  // 平面圖的寵物：從正上方看（XiaodaoPets.flatOf），一顆一顆畫；晚上照房間的夜色調暗（黑貓的眼睛不調）
  function petFlat(ctx, PT, w, o = PT.flatOf(w, T)) { if (!o.px.length) return; const cx = Math.round(w.rx + o.i * T), cy = Math.round(TOP + o.j * T); o.px.forEach(([a, b, c, g]) => { ctx.fillStyle = w.dim && !g ? dim(c, w.dim) : c; ctx.fillRect(cx + a, cy + b, 1, 1); }); }
  function staffFrameFlat(A, ctx, t, mid) {
    const SF = root.XiaodaoStaff, dt = A.last == null ? 0 : Math.max(0, Math.min(.25, t - A.last)); A.last = t; A.walkers.forEach(w => SF.tick(w, dt)); const PT = root.XiaodaoPets; A.pets.forEach(w => PT.tick(w, dt));
    const z = A.z, list = A.walkers.concat(A.pets).map(w => { const o = w.pet ? PT.flatOf(w, T) : null, q = o && o.px.length ? o : w; return { w, o, x0: Math.round(w.rx + (q.i - .5) * T), y0: Math.round(TOP + (q.j - .5) * T) }; }).sort((p, q) => p.y0 - q.y0);
    const cur = list.map(o => o.w.pet ? [o.x0 - 4, o.y0 - 4, T + 8, T + 8] : [o.x0 - 1, o.y0 - 1, T + 4, T + 4]), rects = A.prev.concat(cur);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    rects.forEach(([x0, y0, w, h]) => ctx.drawImage(A.base, x0 * z, y0 * z, w * z, h * z, x0 * z, y0 * z, w * z, h * z));
    if (mid) mid();
    ctx.setTransform(z, 0, 0, z, 0, 0);
    list.forEach(({ w, x0, y0, o }) => { if (w.pet) return petFlat(ctx, PT, w, o); const rot = SF.ROT_DIR[w.dir], tl = tile(w.key, w.c, rot, false);
      if (!A.night) { drawFurn(ctx, w.key, w.c, rot, x0, y0, false); return; }
      const id = w.key + w.c + rot; let nt = flatNight.get(id); if (!nt) { nt = document.createElement('canvas'); nt.width = tl.width; nt.height = tl.height; const g = nt.getContext('2d'); g.drawImage(tl, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,24,48,.28)'; g.fillRect(0, 0, nt.width, nt.height); flatNight.set(id, nt); }
      ctx.drawImage(nt, x0, y0); });
    ctx.restore(); A.prev = cur; A.shown = list.map(o => Object.assign(o, { hx: o.x0 + T / 2, hy: o.y0 - (o.w.pet ? 2 : 1) }));
  }
  // 地板、壁紙的小樣（商店、換地板壁紙用）：回 dataURL
  function swatch(kind, i, w = 40, h = 30, lv = 3) {   // lv：帳篷、小木屋的第 0 種壁紙／第 1 種地板長得不一樣
    const B = new Buf(w, h);
    if (kind === 'floor' && X.FLOORS[i] && X.FLOORS[i].heri) {   // 榻榻米・八疊（柒第一輪審稿：小樣要看得出深色疊緣）：一張直的、兩張橫的，長邊一條深色包邊
      const mat = (x0, y0, mw, mh) => { const lng = mw > mh; for (let j = 0; j < mh; j++) for (let x = 0; x < mw; x++) { const e = lng ? (j < 2 || j >= mh - 2) : (x < 2 || x >= mw - 2), cut = lng ? (x === 0 || x === mw - 1) : (j === 0 || j === mh - 1); B.P(x0 + x, y0 + j, e ? (j % 3 === 1 || x % 3 === 1 ? '#2f3a2a' : '#3d4a36') : cut ? '#a3a56c' : ((lng ? j : x) % 2 ? '#c2c48a' : '#b5b77c')); } };
      const hw = Math.floor(w * .4); mat(0, 0, hw, h); mat(hw, 0, w - hw, Math.floor(h / 2)); mat(hw, Math.floor(h / 2), w - hw, h - Math.floor(h / 2));
    } else if (kind === 'floor') floor(B, 0, 0, w, h, i, lv); else { const I = root.XiaodaoIso, f = I && I.paperPx ? (x, j) => I.paperPx(i, x, h - 1 - j, lv) : (PAPER[i] || PAPER[0]); for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) B.P(x, j, f(x, j)); B.R(0, h - 3, w, 3, '#8a6a4a'); }
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(B.d, w, h), 0, 0); return c.toDataURL();
  }
  // 家具小圖（不轉、白天）：回 dataURL
  const thumbCache = new Map();
  function thumb(k, c) { const id = k + ':' + c; if (thumbCache.has(id)) return thumbCache.get(id); const u = tile(k, c, 0, false).toDataURL(); if (ATLAS) thumbCache.set(id, u); return u; }
  root.XiaodaoRoom = { load, render, layout, caseShow, T, TOP, F, tile, thumb, swatch, FLOOR_PAL, PAPER };
})(window);
