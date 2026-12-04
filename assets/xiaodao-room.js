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
  function tile(k, c, rot, night) {
    const f = X.FURN[k], col = f.colors[c] || f.colors[0], src = night && col.nt ? col.nt : col.d, id = k + c + rot + (night && col.nt ? 'n' : '');
    if (tileCache.has(id)) return tileCache.get(id);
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
  function drawFurn(x, k, c, rot, a, b, night, alpha) {
    const t = tile(k, c, rot, night), d = SHADOW_D[X.FURN[k].kind] != null ? SHADOW_D[X.FURN[k].kind] : 2;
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
    const B = new Buf(L.W, L.H), night = !!opt.night;
    B.R(0, 0, L.W, L.H, '#3a3029');
    L.rooms.forEach((r, i) => {
      const st = X.styleOf(s, r.id), w = r.w * T, h = r.h * T;
      northWall(B, r.x0 - 4, w + 8, st.paper, X.level(s, 'house'));
      floor(B, r.x0, TOP, w, h, st.floor, X.level(s, 'house'));
      // 窗：每 6 格一扇，有掛畫的地方不開窗
      const pics = X.placedIn(s, r.id).filter(t => X.FURN[t.key].kind === 'pic' && !(X.picWest && X.picWest(t))).map(t => [t.at[0], t.at[0] + X.FURN[t.key].w]);
      { const n = Math.max(1, Math.floor((r.w + 2) / 6)), gap = (r.w - 2 * n) / (n + 1);   // 窗平均分佈（跟斜看一樣）
        if (X.level(s, 'house') > 1) for (let k = 0; k < n; k++) { const c = gap + k * (2 + gap); if (!pics.some(([a, b]) => c < b + 0.5 && a < c + 2.5)) windowN(B, Math.round(r.x0 + c * T + 2), 2 * T - 4, night); } }
      (r.block || []).forEach(([bx, by, bw, bh]) => stairs(B, r.x0 + bx * T, TOP + by * T, bw * T, bh * T, opt.stair != null ? opt.stair : X.stairOf ? X.stairOf(s) : 0));
    });
    // 牆：左右外牆、房間之間（中間留門）、下面（一樓客廳留大門）
    vWall(B, 0, 0, L.H - (fi === 0 ? 6 : 0)); vWall(B, L.W - 4, 0, L.H - (fi === 0 ? 6 : 0));
    const bottom = L.H - 4 - (fi === 0 ? 6 : 0);
    L.rooms.forEach((r, i) => {
      if (i) { const a = r.x0 - 4, mid = TOP + Math.floor(r.h / 2) * T - 12; vWall(B, a, 0, mid); vWall(B, a, mid + 24, bottom - mid - 24); floor(B, a, mid, 4, 24, X.styleOf(s, r.id).floor, X.level(s, 'house')); }
      if (fi === 0 && r.id === 'main') { const d = r.x0 + Math.floor(r.w / 2) * T - 8; hWall(B, r.x0 - 4, bottom, d - r.x0 + 4); hWall(B, d + 16, bottom, r.x0 + r.w * T - d - 16 + 4); floor(B, d, bottom, 16, 4, X.styleOf(s, r.id).floor, X.level(s, 'house')); doormat(B, d, bottom + 4, 16); }
      else hWall(B, r.x0 - 4, bottom, r.w * T + 8);
    });
    const z = Math.max(1, Math.round(opt.z || 1)), cv = opt.canvas || document.createElement('canvas'); if (cv.width !== L.W * z || cv.height !== L.H * z) { cv.width = L.W * z; cv.height = L.H * z; }
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
    if (z === 1) x.putImageData(new ImageData(B.d, L.W, L.H), 0, 0);
    else { const b0 = document.createElement('canvas'); b0.width = L.W; b0.height = L.H; b0.getContext('2d').putImageData(new ImageData(B.d, L.W, L.H), 0, 0); x.drawImage(b0, 0, 0, L.W * z, L.H * z); x.setTransform(z, 0, 0, z, 0, 0); }
    // 家具：地毯 → 其他照 y 排 → 掛畫
    L.rooms.forEach(r => {
      const list = X.placedIn(s, r.id).filter(t => t.id !== opt.hide), lay = t => X.layerOf(t.key);
      const at = t => [r.x0 + t.at[0] * T, lay(t) === 'pic' ? 4 : TOP + t.at[1] * T];
      list.filter(t => lay(t) === 'rug').forEach(t => { const [a, b] = at(t); drawFurn(x, t.key, t.c, t.rot, a, b, night); });
      list.filter(t => lay(t) === 'obj').sort((p, q) => p.at[1] - q.at[1]).forEach(t => { const [a, b] = at(t); drawFurn(x, t.key, t.c, t.rot, a, b, night); if (X.HOLD && X.HOLD[t.key] && X.HOLD[t.key].t === 'case') caseShow(x, s, t, a, b); });
      list.filter(t => lay(t) === 'pic').forEach(t => {
        if (X.picWest && X.picWest(t)) { const f = X.FURN[t.key], b = TOP + t.at[1] * T + 1, h = f.w * T - 2, col = (f.colors[t.c] || f.colors[0]).sw || '#b07f50'; x.fillStyle = '#3a3029'; x.fillRect(r.x0 - 1, b, 1, h); x.fillStyle = col; x.fillRect(r.x0, b, 2, h); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(r.x0, b, 2, 1); return; }   // 掛西牆的（2026-12-04）：平面圖從正上方看只看得到畫的側邊，畫成貼著西牆的一條
        const [a, b] = at(t); drawFurn(x, t.key, t.c, 0, a, b, night); });
      const g = opt.ghost; if (g && g.room === r.id) {
        const pic = X.FURN[g.k].kind === 'pic', a = r.x0 + g.x * T, b = pic ? 4 : TOP + g.y * T, [fw, fh] = X.fpOf(g.k, g.rot);
        drawFurn(x, g.k, g.c, g.rot, a, b, night, .6);
        x.strokeStyle = g.bad ? 'rgba(179,58,47,.95)' : '#ffffff'; x.lineWidth = 1; x.setLineDash([2, 2]); x.strokeRect(a + .5, b + .5, fw * T - 1, (pic ? F : fh * T) - 1); x.setLineDash([]);
      }
    });
    if (night) { x.fillStyle = 'rgba(20,24,48,.28)'; x.fillRect(0, 0, L.W, L.H); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    return { canvas: cv, layout: L, z };
  }
  // 地板、壁紙的小樣（商店、換地板壁紙用）：回 dataURL
  function swatch(kind, i, w = 40, h = 30, lv = 3) {   // lv：帳篷、小木屋的第 0 種壁紙／第 1 種地板長得不一樣
    const B = new Buf(w, h);
    if (kind === 'floor') floor(B, 0, 0, w, h, i, lv); else { const I = root.XiaodaoIso, f = I && I.paperPx ? (x, j) => I.paperPx(i, x, h - 1 - j, lv) : (PAPER[i] || PAPER[0]); for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) B.P(x, j, f(x, j)); B.R(0, h - 3, w, 3, '#8a6a4a'); }
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(B.d, w, h), 0, 0); return c.toDataURL();
  }
  // 家具小圖（不轉、白天）：回 dataURL
  const thumbCache = new Map();
  function thumb(k, c) { const id = k + ':' + c; if (thumbCache.has(id)) return thumbCache.get(id); const u = tile(k, c, 0, false).toDataURL(); if (ATLAS) thumbCache.set(id, u); return u; }
  root.XiaodaoRoom = { load, render, layout, caseShow, T, TOP, F, tile, thumb, swatch, FLOOR_PAL, PAPER };
})(window);
