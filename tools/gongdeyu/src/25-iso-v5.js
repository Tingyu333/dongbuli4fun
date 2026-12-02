// ===== 第五輪（2026-12-02 三位審稿，使用者「十條整批改」）=====
// ---- 夜：記號色 → 燈色＋光暈；整體調亮一點、金瓦保持暖色 ----
const EMLIT = { redsmall: ['#ff9a5c', null, 0], stage: ['#ffe2a8', '#ffe9b8', 9], door: ['#ffd98a', '#fff3c8', 7], lattice: ['#c98a3a', null, 0], lamp: ['#ffe9a8', '#f6cd72', 5], redlamp: ['#ff9a5c', '#ff8a4c', 3], taisui: ['#ff9a5c', '#ff8a4c', 6], wenchang: ['#ffe2a0', '#ffd98a', 6], caishen: ['#ffd970', '#ffc94a', 6], fire: ['#ff9a3c', '#ff8a3c', 4], led: ['#ffe08a', null, 0] };
const NIGHT_TINT = '#6a70a0';   // 第四輪的 #4a5a8c 太暗、金瓦會變橄欖綠
function render(id, night, draw) {
  const { x: X0, W, H } = make(id);
  NIGHT = !!night;
  if (!night) { SKIP_BG = false; draw(X0, W, H); NIGHT = false; return; }
  nightSky(X0, W, H);
  const off = document.createElement('canvas'); off.width = W; off.height = H; const y = off.getContext('2d'); y.imageSmoothingEnabled = false;
  SKIP_BG = true; const lights = draw(y, W, H); SKIP_BG = false;
  const d = y.getImageData(0, 0, W, H).data, hits = [];
  for (let p = 0; p < W * H; p++) { const q = p * 4; if (d[q] === 253 && d[q + 1] === 0 && d[q + 3] === 255 && d[q + 2] >= 1 && d[q + 2] <= EMK.length) hits.push(p, d[q + 2] - 1); }
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H; mask.getContext('2d').drawImage(off, 0, 0);
  y.save(); y.globalCompositeOperation = 'multiply'; y.fillStyle = NIGHT_TINT; y.fillRect(0, 0, W, H); y.globalCompositeOperation = 'destination-in'; y.drawImage(mask, 0, 0); y.restore();
  X0.drawImage(off, 0, 0);
  const cells = new Map();
  for (let n = 0; n < hits.length; n += 2) { const p = hits[n], k = EMK[hits[n + 1]], a = p % W, b = (p / W) | 0, L = EMLIT[k]; P(X0, a, b, L[0]); if (!L[1]) continue; const key = k + ':' + ((a / 8) | 0) + ':' + ((b / 8) | 0), c = cells.get(key) || [0, 0, 0, k]; c[0] += a; c[1] += b; c[2]++; cells.set(key, c); }
  for (const [sa, sb, n, k] of cells.values()) if (n >= 3) glow(X0, sa / n, sb / n, EMLIT[k][2], EMLIT[k][1]);
  NIGHT = false;
  if (lights) lights(X0);
}
// ---- 島：四個角修圓（切角），跟正上方的圓島對得起來；看得到前面、右前斜角、右邊三個側面 ----
let OCT = null;
function octPts(Iw, Jd, c, z, ins = 0) { return [[c, 0, z], [Iw - c - ins * .5, 0, z], [Iw - ins, c, z], [Iw - ins, Jd - c - ins * .5, z], [Iw - c - ins * .5, Jd - ins, z], [c, Jd - ins, z], [0, Jd - c, z], [0, c, z]]; }
function inOct(i, j, m = 0) { if (!OCT) return true; const { Iw, Jd, c } = OCT; return i > m && j > m && i < Iw - m && j < Jd - m && i + j > c + m * 1.4 && (Iw - i) + j > c + m * 1.4 && i + (Jd - j) > c + m * 1.4 && (Iw - i) + (Jd - j) > c + m * 1.4; }
function islandBase(x, Iw, Jd, kind, stairs, depth = 16) {
  const c = Math.min(3, Math.max(1.4, Math.min(Iw, Jd) * .14)); OCT = { Iw, Jd, c };
  const fr = kind === 'stone' ? C.stone : kind === 'coral' ? C.coral : ['#d8c18b', '#c4ab74', '#a68f5c'], sd = kind === 'sand' ? ['#c9b07a', '#b39a64', '#957e4e'] : kind === 'stone' ? [C.stone[1], C.stone[2], dark(C.stone[2], .85)] : C.coral;
  const Z = -depth;
  faceS(x, Iw, c, Jd - c, Z, 0, sd[2]);
  qI(x, [[Iw - c, Jd, Z], [Iw, Jd - c, Z], [Iw, Jd - c, 0], [Iw - c, Jd, 0]], shade(fr[1], -.12));
  faceF(x, c, Iw - c, Jd, Z, 0, fr[1]);
  if (kind === 'stone') { for (let z = Z + 2; z < 0; z += 4) { lineI(x, [c, Jd, z], [Iw - c, Jd, z], C.stone[3]); lineI(x, [Iw - c, Jd, z], [Iw, Jd - c, z], C.stone[3]); } faceF(x, c, Iw - c, Jd, -2, 0, C.stone[0]); }
  for (let k = 0; k < (Iw + Jd) * 14; k++) { const t = hash(k, 3), z = -hash(3, k) * (depth - 1); const [u, v] = iso(c + t * (Iw - 2 * c), Jd, z); P(x, u, v, kind === 'sand' ? fr[0] : fr[2]); const [u2, v2] = iso(Iw, c + hash(k, 9) * (Jd - 2 * c), z); P(x, u2, v2, sd[1]); }
  if (kind !== 'stone') { qI(x, octPts(Iw, Jd, c, 0), K.sand); qI(x, octPts(Iw, Jd, c, .01, .6), K.g1); }
  else qI(x, octPts(Iw, Jd, c, 0), K.g1);
  for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (!inOct(i, j, .7)) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  if (kind === 'stone') { const rail = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25); for (let k = 0; k <= n; k++) { const i = a[0] + (b[0] - a[0]) * k / n, j = a[1] + (b[1] - a[1]) * k / n; if (stairs && Math.abs(i - stairs[0]) < 1.1 && j > Jd - .2) continue; const [u, v] = iso(i, j, 0); R(x, u, v - 4, 3, 1, C.stone[0]); if (k % 2 === 0) R(x, u, v - 5, 2, 5, C.stone[1]); } }; rail([c, Jd - .05], [Iw - c, Jd - .05]); rail([Iw - c, Jd - .05], [Iw - .05, Jd - c]); }
  if (stairs && !stairs[1]) { const [si] = stairs; for (let k = 0; k < 4; k++) { faceF(x, si - 1, si + 1, Jd + k * .3 + .3, -4 - k * 4, -k * 4, k % 2 ? fr[2] : fr[1]); topQ(x, si - 1, si + 1, Jd + k * .3, Jd + k * .3 + .3, -k * 4, fr[0]); } }
  const foam = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3); for (let k = 0; k <= n; k++) { const [u, v] = iso(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Z); P(x, u, v + 1, '#f4fcfa'); if (k % 2) P(x, u + 2, v + 2, '#f4fcfa'); } };
  foam([c, Jd], [Iw - c, Jd]); foam([Iw - c, Jd], [Iw, Jd - c]); foam([Iw, Jd - c], [Iw, c]);
}
function bigIsland(x, Iw, Jd, kind, stairs) { islandBase(x, Iw, Jd, kind, stairs, 16); }
function slab(x, Iw, Jd, kind) { islandBase(x, Iw, Jd, kind, null, 14); }
// 樹：只種在切角的島裡面
const _gardenTrees = gardenTrees;
gardenTrees = function (Iw, Jd, B, seed, avoid) { return _gardenTrees(Iw, Jd, B, seed, avoid).filter(([i, j]) => inOct(i, j, 1)); };
// ---- 橋往左上一直延伸到海平線，那裡是遠遠的主島（審稿：橋伸到海裡就斷了）----
function farShore(x, xEnd, night) {
  if (xEnd < 40) return;   // 橋從畫面左邊出去了，就不用畫遠方的岸
  for (let a = 0; a < xEnd; a++) { const h = Math.round(5 + Math.sin(a / 23) * 2 + Math.sin(a / 7) * 1 + (a < xEnd - 30 ? 2 : (xEnd - a) / 15)); for (let b = 112 - h; b < 113; b++) P(x, a, b, night ? (b < 114 - h ? '#3a4a66' : '#2e3d58') : (b < 114 - h ? '#a9cdb0' : (b > 110 ? '#d9e8d2' : '#93bc9c'))); }
  if (!night) for (let a = 2; a < xEnd - 10; a += 9) { const h = 3 + (a % 5); R(x, a, 104 - h, 4, h, '#cfe0d0'); }
  else for (let a = 4; a < xEnd - 10; a += 11) P(x, a, 106, '#ffd98a');
}
function bridgeOut(x, j0, j1) {
  const jm = (j0 + j1) / 2, iEnd = (114 - OY) / 6 - jm - JOFF - JB - IOFF;   // 走到海平線（螢幕 y≈114）就停
  for (let i = Math.ceil(iEnd); i < .2; i += 1.4) [j0, j1].forEach(j => { const [u, v] = at(i, j, -8); if (v > 116) { R(x, u, v, 1, 10, K.post); P(x, u - 1, v + 10, '#f4fcfa'); P(x, u + 1, v + 10, '#f4fcfa'); } });
  qI(x, [[iEnd, j0, -8], [-.3, j0, -8], [.2, j0, 0], [.2, j1, 0], [-.3, j1, -8], [iEnd, j1, -8]], K.wood);
  for (let i = Math.ceil(iEnd / .35) * .35; i < .2; i += .35) lineI(x, [i, j0, i > -.3 ? -8 + (i + .3) * 16 : -8], [i, j1, i > -.3 ? -8 + (i + .3) * 16 : -8], K.wood2);
  faceF(x, iEnd, -.3, j1, -10, -8, K.wood2);
  const [hx] = at(iEnd, jm, -8); return hx;
}
// ---- 石獅可以站在台基上（z）----
function lionS(x, i, j, male, z = 0) {
  const [u, v] = at(i, j, z), d = male ? -1 : 1, X = dx => u + d * dx;
  R(x, u - 4, v, 10, 1, SH);
  R(x, u - 4, v - 5, 9, 5, C.stone[1]); R(x, u - 4, v - 5, 9, 1, C.stone[0]); R(x, u - 3, v - 3, 7, 1, C.red[1]); R(x, u - 4, v - 1, 9, 1, C.stone[2]);
  const px = (dx, dy, w, h, c) => { for (let k = 0; k < w; k++) R(x, X(dx + k), v + dy, 1, h, c); };
  px(-3, -11, 3, 6, C.qing[2]); px(-1, -14, 4, 9, C.qing[1]); px(-1, -14, 2, 4, C.qing[0]); px(2, -9, 2, 4, C.qing[2]);
  px(0, -19, 5, 5, C.qing[1]); px(0, -19, 2, 2, C.qing[0]); px(4, -17, 1, 2, C.qing[2]); px(0, -20, 1, 1, C.qing[0]); px(2, -21, 1, 1, C.qing[0]); px(3, -20, 1, 1, C.qing[1]);
  px(3, -17, 1, 1, '#2a2f33'); px(4, -15, 1, 1, C.red[2]);
  if (male) { px(4, -8, 3, 3, C.red[1]); px(4, -8, 1, 1, C.red[0]); } else { px(4, -8, 3, 3, C.qing[1]); px(4, -8, 1, 1, C.qing[0]); px(6, -9, 1, 1, C.qing[0]); }
}
// ---- 姻緣樹：樹冠下垂幾條紅布條、尾端白木牌（審稿：紅色鋸齒線看不出是什麼）；晚上不發光 ----
function yuelaoTree(x, i, j, h, rx, ry) { treeS(x, i, j, h, rx, ry, false); const [u, v] = at(i, j), top = Math.round(v - h * .45 + ry * .1); [-6, -2, 2, 6].forEach((a, k) => { const L = 4 + (k % 2) * 2; R(x, u + a, top, 1, L, C.shu); R(x, u + a, top + L, 1, 2, '#f6f0e0'); }); }
// ---- 福德祠：晚上門裡透出財神燈 ----
function fudeShrine(x, i0, i1, j0, j1, h) {
  wallBox(x, i0, i1, j0, j1, 0, h, { doors: [[i0 + (i1 - i0) * .32, (i1 - i0) * .36, h - 4]] });
  if (NIGHT) faceF(x, i0 + (i1 - i0) * .36, i1 - (i1 - i0) * .36, j1 + .01, 1, h - 5, EM('caishen'));
  roof(x, i0, i1, j0, j1, h, h + 11, BRICKTILE, { ov: .25, sheng: 1, xie: false });
  [[i0 + .2, j1 + .05], [i1 - .2, j1 + .05]].forEach(([i, j]) => { const [u, v] = at(i, j, h - 2); R(x, u - 1, v, 3, 3, EM('redlamp', C.shu)); P(x, u, v + 3, C.nail[1]); });
}
function lantern(x, i, j, z) { const [u, v] = at(i, j, z); R(x, u - 2, v, 4, 6, EM('redlamp', C.red[1])); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); P(x, u, v + 6, C.red[2]); }
function ridgeLED(X, i0, i1, j, z) { for (let i = i0; i <= i1; i += .35) { const [u, v] = at(i, j, z); X.save(); X.globalAlpha = .75; P(X, u, v - 4, '#ffe08a'); X.restore(); } }
// 腰帶：3～4 顆高、紅柱間隔、金綠斗拱點（審稿：整塊藍盒子）
function waistBand(x, i0, i1, j0, j1, z0) {
  faceS(x, i1, j0, j1, z0, z0 + 4, dark(C.red[2], .8)); faceF(x, i0, i1, j1, z0, z0 + 4, C.red[2]);
  for (let i = i0 + .12; i < i1; i += .24) { const [u, v] = iso(i, j1, z0 + 2); P(x, u, v, Math.round(i / .24) % 2 ? C.nail[1] : C.green[1]); P(x, u, v - 1, C.nail[0]); }
  for (let j = j0 + .12; j < j1; j += .24) { const [u, v] = iso(i1, j, z0 + 2); P(x, u, v, Math.round(j / .24) % 2 ? C.nail[2] : C.green[2]); }
}

// ===== 肆・活菩薩（第五輪）：廟埕放大（牌樓往外移 4.6 格）、金爐福德祠移到廟埕前角、石獅回三川殿台基、正殿下簷四面環繞 =====
function isoScene(id, night = false, extra = null) { render(id, night, (x, W, H) => {
  const BI = 24, BJ = 31, BO = [4.5, 4], AX = BO[0] + 7.5; centerOn(BI, BJ); skySea(x, W, H);
  bigIsland(x, BI, BJ, 'stone', [AX, 'bridge']); bridgeFront(x, AX, BJ, 1.1, true);
  const PJ = 16.8, DJ = 3.6, BLOCK = [BO[0], BO[1], BO[0] + 15, BO[1] + PJ + DJ + .3];
  wideAxis(x, AX, BLOCK[3], BJ - .02, 1.1);
  const TREES = gardenTrees(BI, BJ, BLOCK, 31, [[AX, -99, 0], [AX, 28, 2], ...((extra && extra.avoid) || [])]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = BO[0]; JB = BO[1]; JOFF = 0;
  topQ(x, 0, 15, 0, 13 + DJ, .005, '#9bb070');
  topQ(x, 2, 13, 5.9, 6.4 + DJ, 0, '#e4ddd0'); for (let i = 2.5; i < 13; i += .5) lineI(x, [i, 5.9, 0], [i, 6.4 + DJ, 0], C.stone[3]); for (let j = 6.4; j < 6.4 + DJ; j += .5) lineI(x, [2, j, 0], [13, j, 0], C.stone[3]);   // 天井
  JOFF = DJ;   // 廟埕（白石方格，三川殿前到牌樓）
  topQ(x, .4, 14.6, 8.6, PJ, 0, '#ddd5c7'); for (let i = .9; i < 14.6; i += .5) lineI(x, [i, 8.6, 0], [i, PJ, 0], C.stone[3]); for (let j = 9; j < PJ; j += .5) lineI(x, [.4, j, 0], [14.6, j, 0], C.stone[3]);
  topQ(x, 6.6, 8.4, 8.6, PJ, .01, '#efe9de');
  JOFF = 0;
  for (let k = 0; k < 7; k++) { const [u, v] = iso(1 + k * 2.1, .2, 46 + (k % 2) * 8); canopy(x, u, v, 15, 12, LEAF); }
  // 後殿（兩層、比正殿低）；二樓兩端的窗：虎邊太歲、龍邊文昌
  plinth(x, 2, 13, .8, 2.4, 3); wallBox(x, 2, 13, .8, 2.4, 3, 28, { win: true, beam: true, sideWin: true });
  roof(x, 2, 13, .8, 2.4, 28, 34, C.tile, { xie: false, noRidge: true, rows: 1, dim: true });
  wallBox(x, 2.6, 12.4, 1, 2.2, 34, 52, { win: true, beam: true });
  faceF(x, 2.9, 3.9, 2.21, 40, 48, EM('taisui', '#7a5a3a')); faceF(x, 11.1, 12.1, 2.21, 40, 48, EM('wenchang', '#7a5a3a'));
  for (let i = 2.8; i < 12.4; i += .3) { const [u, v] = iso(i, 2.35, 38); R(x, u, v - 4, 1, 5, C.red[1]); } lineI(x, [2.6, 2.35, 38], [12.4, 2.35, 38], C.red[2]);
  roof(x, 2.6, 12.4, 1, 2.2, 52, 68, C.tile, { sheng: 4, dim: true });
  [5.5, 9.5].forEach(i => { const [u, v] = at(i, 1.6, 68); R(x, u - 1, v - 6, 3, 3, C.nail[1]); P(x, u - 1, v - 6, C.nail[0]); });
  wallBox(x, 14, 14.8, .6, 1.4, 0, 26, {}); faceF(x, 14.25, 14.55, 1.41, 14, 20, EM('wenchang', '#5e4630')); roof(x, 14, 14.8, .6, 1.4, 26, 32, C.tile, { ov: .2, xie: false, noRidge: true, rows: 1, dim: true }); wallBox(x, 14.15, 14.65, .75, 1.25, 32, 42, {}); roof(x, 14.15, 14.65, .75, 1.25, 42, 50, C.tile, { ov: .15, sheng: 1, yan: false, xie: false, dim: true });   // 敬字亭
  wallBox(x, .4, 2, 2.4, 6.4 + DJ, 0, 24, { win: true }); faceS(x, 2.01, 4.4, 5.4, 9, 17, EM('taisui', '#5e4630')); roofJ(x, .4, 2, 2.4, 6.4 + DJ, 24, 36);   // 太歲：虎邊護室朝天井的窗
  wallBox(x, 13, 14.6, 2.4, 6.4 + DJ, 0, 24, { win: true, sideWin: true }); roofJ(x, 13, 14.6, 2.4, 6.4 + DJ, 24, 36);
  // 正殿：下簷四面環繞（東端也有瓦）、腰帶細細一條斗拱、上簷歇山有山花
  plinth(x, 3.8, 11.2, 2.4, 5.9, 9); railing(x, 3.8, 11.2, 5.9, 9, [6.6, 8.4]);
  for (let j = 2.4; j <= 5.9; j += .3) { const [u, v] = iso(11.2, j, 9); R(x, u, v - 3, 1, 3, C.stone[2]); }
  // 第六輪（設計師）：重簷要正面也看得到下簷 → 下層殿身（門、格扇都在這層）→ 下簷四面環繞 → 上層殿身（紅牆、直匾、斗拱）→ 上簷
  wallBox(x, 4.3, 10.7, 2.7, 5.5, 9, 44, { doors: [[6.9, 1.2, 30, true], [5.2, 1, 26, true], [8.8, 1, 26, true]], pillars: [6.5, 8.5, 4.9, 10.1], beam: true, sideWin: true, lit: true });
  roof(x, 4.3, 10.7, 3.9, 5.5, 44, 54, C.gold, { ov: .7, xie: false, noRidge: true, rows: 2, gold: true, skirt: true });
  faceS(x, 10.1, 3.1, 5.1, 44, 66, dark(C.red[2], .8)); faceF(x, 4.9, 10.1, 5.1, 44, 66, C.red[2]);
  faceF(x, 7.15, 7.85, 5.11, 49, 61, C.nail[2]); faceF(x, 7.25, 7.75, 5.12, 50, 60, '#26324a'); [52, 55, 58].forEach(z => { const [u, v] = iso(7.5, 5.12, z); P(x, u, v, C.nail[0]); });   // 直匾
  roof(x, 4.3, 10.7, 3.9, 5.5, 44, 54, C.gold, { ov: .7, xie: false, noRidge: true, rows: 2, gold: true, skirt: true, noBack: true });
  waistBand(x, 4.9, 10.1, 3.1, 5.1, 62);
  roof(x, 4.9, 10.1, 3.1, 5.1, 66, 90, C.gold, { sheng: 5, rows: 5, gold: true, main: true });
  { const [u, v] = at(7.5, 4.1, 90); pagodaS(x, u, v - 4); dragonM(x, u - 23, v - 5, 17, 1); dragonM(x, u + 23, v - 5, 17, -1); }
  steps(x, 6.7, 8.3, 5.9, 4, 9, true);
  baiting(x, 6.5, 8.5, 6.0, 6.9, 0, 32, C.gold);
  { const [u, v] = at(7.5, 8.2); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); puffs(x, u - 1, v - 9, 2); }
  treeS(x, 3.2, 8.4, 18, 8, 6, false); treeS(x, 11.8, 8.4, 18, 8, 6, false);
  JOFF = DJ;
  // 三川殿＋鐘鼓樓
  towerS(x, 0, 1.6, 6.4, 8, false);
  plinth(x, 1.6, 13.4, 6.4, 9, 5); railing(x, 1.6, 13.4, 9, 5, [6.3, 8.7]);
  wallBox(x, 1.6, 13.4, 6.4, 8.6, 5, 38, { doors: [[6.9, 1.2, 28, true], [5.2, 1, 24, true], [8.8, 1, 24, true], [2.8, .8, 20], [11.4, .8, 20]], pillars: [6.4, 8.6, 4.6, 10.4], plaque: [7, 1], beam: true, sideWin: true, lit: true });
  roof(x, 1.6, 5.6, 6.4, 8.6, 38, 56, C.tile, { sheng: 3, gold: true }); roof(x, 9.4, 13.4, 6.4, 8.6, 38, 56, C.tile, { sheng: 3, gold: true });
  [[3.6, 7.5, 56], [11.4, 7.5, 56]].forEach(([i, j, z], k) => { const [u, v] = at(i, j, z); dragonS(x, u + (k ? 10 : -10), v - 3, 9, k ? -1 : 1); pearlS(x, u, v - 3); });
  waistBand(x, 5.5, 9.5, 6.6, 8.4, 38);
  roof(x, 5.4, 9.6, 6.4, 8.6, 42, 48, C.tile, { ov: .45, xie: false, noRidge: true, rows: 1, gold: true, skirt: true });
  wallBox(x, 5.7, 9.3, 6.8, 8.2, 47, 53, { brick: false }); faceF(x, 5.7, 9.3, 8.2, 47, 53, C.ridge[1]);
  roof(x, 5.7, 9.3, 6.7, 8.3, 53, 72, C.tile, { sheng: 6, gold: true, main: true });
  { const [u, v] = at(7.5, 7.5, 72); pearlS(x, u, v - 6); dragonS(x, u - 17, v - 5, 13, 1); dragonS(x, u + 17, v - 5, 13, -1); }
  if (typeof dragonPillar === 'function') { [6.4, 8.6].forEach(a => dragonPillar(x, a, 8.6, 5, 38)); if (!NIGHT) doorGods(x, 6.9, 1.2, 8.6, 5, 28); }   // 第六輪：活菩薩才有的龍柱、彩色門神
  steps(x, 6.4, 8.6, 9, 4, 5, true);
  const LANT = [2.6, 3.8, 5.0, 6.2, 7.5, 8.8, 10.0, 11.2, 12.4]; LANT.forEach(i => lantern(x, i, 8.95, 33));
  towerS(x, 13.4, 15, 6.4, 8, true);
  lionS(x, 5.7, 8.85, false, 5); lionS(x, 9.3, 8.85, true, 5);   // 石獅回到三川殿中門兩側的台基上（母左公右）
  // 廟埕：天公爐在中軸、離台階兩格；金爐（虎邊前角）、福德祠（龍邊前角）；宮燈柱一路排到牌樓
  yuelaoTree(x, -1.2, 11, 28, 11, 9);
  pigeon(x, 5.2, 10.6); pigeon(x, 5.6, 10.9); pigeon(x, 10.3, 11.4);
  ludingS(x, 7.5, 11.4);
  furnaceS(x, 1.7, 2.5, 11.6, 12.4, 34);   // 第六輪：往廟埕裡收，離牌樓、護室、三川殿都一格以上
  fudeShrine(x, 12.8, 14.2, 14.8, 16.2, 16);   // 第七輪：福德祠移到廟埕龍邊最前角（靠牌樓那一側），讓出廟埕給陣頭
  const POSTS = []; for (let j = 12.6; j < PJ - .4; j += 1.4) { POSTS.push([5.4, j]); if (!(extra && extra.noPostsR)) POSTS.push([9.6, j]); }   // 辦廟會那天龍邊那排宮燈柱讓給陣頭
  const PEOPLE = [[6.6, 12.1, '#5f7fa3', true], [8.6, 12.3, '#b07a52', true], [6.0, 11.8, '#c9a24a', true], [9.4, 11.6, '#5f7fa3', false], [4.2, 12.9, '#a86a6a', false], [7.9, 12.9, '#7d8f5c', true], [11.2, 13.4, '#6b7a8f', true], [3.6, 13.6, '#8a6a9a', false], [10.6, 15.0, '#b07a52', false], [4.2, 15.4, '#5f7fa3', false]];
  [...POSTS.map(p => ['post', ...p]), ...PEOPLE.map(p => ['p', ...p])].sort((a, b) => (a[1] + a[2]) - (b[1] + b[2])).forEach(([k, i, j, c, bow]) => { if (k === 'post') postS(x, i, j); else { personS(x, i, j, c, bow); const [u, v] = at(i, j); puffs(x, u + 3, v - 13, 2); } });
  [[4.4, 15.9, C.red], [10.6, 15.9, C.yellow]].forEach(([i, j, c]) => { const [u, v] = at(i, j); R(x, u - 2, v - 3, 5, 3, C.stone[1]); R(x, u + 1, v, 5, 1, SH); R(x, u, v - 58, 1, 56, '#7c5230'); P(x, u, v - 59, C.nail[1]); for (let k = 0; k < 14; k++) R(x, u + 1, v - 56 + k, 8 - Math.round(k * .2) + Math.round(Math.sin(k / 2)), 1, k % 5 === 0 ? c[0] : c[1]); });
  if (extra && extra.plaza) { const sv = [IOFF, JB, JOFF]; IOFF = 0; JB = 0; JOFF = 0; extra.plaza(x); [IOFF, JB, JOFF] = sv; }
  paifangS(x, 4, 11, PJ);
  treeS(x, -1.4, 15.6, 32, 18, 14, false);
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, AX, BLOCK[3] + .2, BJ - .6);
  const exL = extra ? extra(x) : null;
  return X => {   // 屋脊的燈（只在最上面，不會被擋）
    IOFF = BO[0]; JB = BO[1]; JOFF = 0; ridgeLED(X, 4.9, 10.1, 4.1, 90);
    JOFF = DJ; ridgeLED(X, 5.7, 9.3, 7.5, 72); ridgeLED(X, 1.6, 5.6, 7.5, 56); ridgeLED(X, 9.4, 13.4, 7.5, 56);
    IOFF = 0; JB = 0; JOFF = 0; for (let k = 0; k < 3; k++) for (let q = 0; q < 10; q += 2) { const [u, v] = at(AX - .7 + k * .7, BJ + .6, -16); X.save(); X.globalAlpha = .4; P(X, u, v + 4 + q, '#ffcf7a'); X.restore(); }
    if (exL) exL(X);
  };
}); }

// ---- 壹・善信 ----
function isoLv1(id, night, extra = null) { render(id, night, (x, W, H) => {
  const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); bridgeFront(x, 5, Jd, .55, false);
  pathIso(x, [[5, Jd - .1], [5, 4.6]]);
  treeS(x, 2.2, 1.8, 40, 26, 22, false);
  juniperS(x, 7.4, 1.8);
  plinth(x, 3.3, 6.7, 2.3, 4.2, 3);
  wallBox(x, 3.5, 6.5, 2.5, 4, 3, 21, { doors: [[4.6, .8, 13]], beam: true, sideWin: true, lit: true });
  [[4.3, 4.02], [5.6, 4.02]].forEach(([i, j]) => { faceF(x, i, i + .18, j, 6, 16, C.red[1]); const [u, v] = at(i + .09, j, 12); P(x, u, v, C.nail[1]); });
  YAN_K = .45; roof(x, 3.5, 6.5, 2.5, 4, 21, 32, C.tile, { sheng: 2, xie: false, main: true }); YAN_K = 1;
  { const [u, v] = at(5, 3.25, 32); R(x, u - 1, v - 7, 3, 3, C.nail[1]); P(x, u - 1, v - 7, C.nail[0]); }
  [3.8, 4.4, 5, 5.6, 6.2].forEach(i => { const [u, v] = at(i, 4.35, 19); R(x, u - 1, v, 3, 4, EM('redlamp', C.red[1])); P(x, u, v + 4, C.nail[1]); });
  { const [u, v] = at(5, 4.9); R(x, u - 5, v, 12, 1, SH); R(x, u - 6, v - 7, 12, 2, '#7c5230'); R(x, u - 5, v - 5, 1, 5, '#5e3c22'); R(x, u + 4, v - 5, 1, 5, '#5e3c22'); [[-3, '#e46a5c'], [0, '#f2c14e'], [3, '#9fc46a']].forEach(([a, c]) => P(x, u + a, v - 8, c)); }
  { const [u, v] = at(5, 5.4); R(x, u - 2, v, 6, 1, SH); R(x, u - 2, v - 5, 5, 4, C.bronze[1]); P(x, u - 2, v - 5, C.bronze[0]); P(x, u, v - 5, EM('fire', C.bronze[0])); puffs(x, u, v - 8, 2); }
  furnaceS(x, 1.5, 2.2, 4.6, 5.3, 22);
  incensePeople(x, [[4.4, 5.8, '#7d8f5c', true]]);
  if (extra) extra(x);
}); }
// ---- 貳・功德主 ----
function isoLv2(id, night, extra = null) { render(id, night, (x, W, H) => {
  const BI = 17, BJ = 16; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'sand', [8.5, 'bridge']); bridgeFront(x, 8.5, BJ, .65, false);
  const BLOCK = [3, 3, 14, 13]; wideAxis(x, 8.5, 12.4, BJ - .02, .6);
  const TREES = gardenTrees(BI, BJ, BLOCK, 17, [[8.5, -99, 0], [8.5, 14.5, 1.4], ...((extra && extra.avoid) || [])]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 3; JB = 3; topQ(x, 0, 11, 0, 10, .005, '#9bb070');
  yuelaoTree(x, 1.0, 1.0, 40, 22, 18); juniperS(x, 9.8, .6); juniperS(x, 10.4, 1.4);
  pavingIso(x, .8, 10.2, 5.6, 9.4); topQ(x, 4.8, 6.2, 5.6, 9.6, .02, '#efe9de');
  wallBox(x, .6, 2.2, 1.6, 5.4, 0, 18, { win: true }); faceF(x, .9, 1.5, 5.41, 7, 12, EM('taisui', '#7a5a3a')); roofJ(x, .6, 2.2, 1.6, 5.4, 18, 28);
  plinth(x, 2.4, 8.6, 1.4, 4.9, 5);
  wallBox(x, 2.8, 8.2, 1.7, 4.5, 5, 36, { doors: [[4.9, 1.2, 23, true], [3.5, .9, 19], [6.6, .9, 19]], pillars: [4.6, 6.4, 3.2, 7.8], plaque: [5, 1], beam: true, sideWin: true, lit: true });
  roof(x, 2.8, 8.2, 1.7, 4.5, 36, 54, C.tile, { sheng: 3, rows: 4, gold: true, main: true });
  { const [u, v] = at(5.5, 3.1, 54); R(x, u - 1, v - 10, 3, 6, C.nail[1]); P(x, u, v - 11, C.nail[0]); dragonM(x, u - 14, v - 5, 11, 1); dragonM(x, u + 14, v - 5, 11, -1); }
  wallBox(x, 8.8, 10.4, 1.6, 5.4, 0, 18, { win: true, sideWin: true }); faceF(x, 9.1, 9.7, 5.41, 7, 12, EM('wenchang', '#7a5a3a')); roofJ(x, 8.8, 10.4, 1.6, 5.4, 18, 28);
  steps(x, 4.8, 6.2, 4.9, 3, 5, true);
  baiting(x, 4.5, 6.5, 5.0, 5.9, 0, 26, C.tile);
  lionS(x, 4.2, 6.6, false); lionS(x, 6.8, 6.6, true);
  ludingS(x, 5.5, 7.6);
  furnaceS(x, 1.3, 2.0, 7.0, 7.7, 26);
  fudeShrine(x, 8.8, 10.0, 6.9, 8.0, 13);
  [[1.4, 9], [9.6, 9]].forEach(([i, j]) => postS(x, i, j));
  incensePeople(x, [[5.0, 8.4, '#5f7fa3', true], [6.6, 8.7, '#b07a52', true], [3.4, 8.9, '#a86a6a', false]]);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t));
  if (extra) extra(x);
  return X => { IOFF = 3; JB = 3; ridgeLED(X, 2.8, 8.2, 3.1, 54); IOFF = 0; JB = 0; };
}); }
// ---- 參・大護法（第五輪）：牌樓往外移、廟埕放大；金爐、福德祠到廟埕前角；石獅上三川殿台基 ----
function isoLv3(id, night, extra = null) { render(id, night, (x, W, H) => {
  const BI = 21, BJ = 25; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'coral', [10.5, 'bridge']); bridgeFront(x, 10.5, BJ, .85, true);
  const PJ = 14.6, DJ = 2.2, BLOCK = [4, 3, 17, 3 + PJ + DJ + .3]; wideAxis(x, 10.5, BLOCK[3], BJ - .02, .8);
  const TREES = gardenTrees(BI, BJ, BLOCK, 23, [[10.5, -99, 0], [10.5, 22.5, 1.4], ...((extra && extra.avoid) || [])]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 4; JB = 3; JOFF = 0;
  topQ(x, 0, 13, 0, 13 + DJ, .005, '#9bb070');
  for (let k = 0; k < 5; k++) { const [u, v] = iso(1.4 + k * 2.6, .1, 34 + (k % 2) * 6); canopy(x, u, v, 13, 11, LEAF); }
  pavingIso(x, 2, 11, 5.2, 7.6 + DJ, '#e4ddd0');
  wallBox(x, .6, 1.8, 1.6, 8 + DJ, 0, 20, { win: true }); faceF(x, .8, 1.3, 8.01 + DJ, 7, 13, EM('taisui', '#7a5a3a')); roofJ(x, .6, 1.8, 1.6, 8 + DJ, 20, 30);
  wallBox(x, 11.2, 12.4, 1.6, 8 + DJ, 0, 20, { win: true, sideWin: true }); faceF(x, 11.4, 11.9, 8.01 + DJ, 7, 13, EM('wenchang', '#7a5a3a')); roofJ(x, 11.2, 12.4, 1.6, 8 + DJ, 20, 30);
  plinth(x, 3.2, 9.8, 1.4, 4.4, 6);
  wallBox(x, 3.6, 9.4, 1.8, 4, 6, 42, { doors: [[5.9, 1.2, 26, true], [4.4, .9, 22, true], [7.7, .9, 22, true]], pillars: [5.6, 7.4, 4.2, 8.8], plaque: [6, 1], beam: true, sideWin: true, lit: true });
  roof(x, 3.6, 9.4, 1.8, 4, 42, 64, C.tile, { sheng: 4, rows: 5, gold: true, main: true });
  { const [u, v] = at(6.5, 2.9, 64); pagodaS(x, u, v - 4); dragonM(x, u - 20, v - 5, 15, 1); dragonM(x, u + 20, v - 5, 15, -1); }
  steps(x, 5.8, 7.2, 4.4, 3, 6, true);
  baiting(x, 5.4, 7.6, 4.6, 5.6, 0, 30, C.tile);
  { const [u, v] = at(6.5, 6.6); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); puffs(x, u - 1, v - 9, 2); }
  treeS(x, 2.6, 6.6, 18, 8, 6, false); treeS(x, 10.4, 6.6, 18, 8, 6, false);
  JOFF = DJ;
  topQ(x, .4, 12.6, 9.6, PJ, 0, '#ddd5c7'); for (let i = .9; i < 12.6; i += .5) lineI(x, [i, 9.6, 0], [i, PJ, 0], C.stone[3]); for (let j = 10; j < PJ; j += .5) lineI(x, [.4, j, 0], [12.6, j, 0], C.stone[3]); topQ(x, 5.6, 7.4, 9.6, PJ, .01, '#efe9de');
  towerS(x, 0, 1.4, 7.8, 9.2, false);
  plinth(x, 1.6, 11.4, 7.6, 9.6, 4);
  wallBox(x, 1.8, 11.2, 7.8, 9.4, 4, 34, { doors: [[5.9, 1.2, 24, true], [4.3, .9, 20, true], [7.8, .9, 20, true]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true, sideWin: true, lit: true });
  roof(x, 1.8, 4.9, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true }); roof(x, 8.1, 11.2, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true });
  wallBox(x, 4.8, 8.2, 8, 9.2, 34, 40, { brick: false }); faceF(x, 4.8, 8.2, 9.2, 34, 40, C.ridge[1]);
  roof(x, 4.8, 8.2, 7.8, 9.4, 40, 58, C.tile, { sheng: 3, gold: true, main: true });
  { const [u, v] = at(6.5, 8.6, 58); pearlS(x, u, v - 6); dragonS(x, u - 15, v - 5, 11, 1); dragonS(x, u + 15, v - 5, 11, -1); }
  steps(x, 5.6, 7.4, 9.6, 3, 4, true);
  [3.2, 5.0, 6.5, 8.0, 9.8].forEach(i => lantern(x, i, 9.75, 30));
  towerS(x, 11.6, 13, 7.8, 9.2, true);
  lionS(x, 5.0, 9.45, false, 4); lionS(x, 8.0, 9.45, true, 4);
  yuelaoTree(x, -.6, 10.8, 26, 12, 10);
  ludingS(x, 6.5, 11.6);
  furnaceS(x, 1.3, 2.1, 11.0, 11.8, 30);
  fudeShrine(x, 11, 12.4, 12.2, 13.4, 15);
  const POSTS = []; for (let j = 12.4; j < PJ - .3; j += 1.3) POSTS.push([4.6, j], [8.4, j]);
  const PEOPLE = [[5.9, 12.3, '#5f7fa3', true], [7.6, 12.5, '#b07a52', true], [8.8, 12.6, '#7d8f5c', false], [3.6, 12.8, '#a86a6a', true], [3.2, 12.9, '#c9a24a', false]];
  [...POSTS.map(p => ['post', ...p]), ...PEOPLE.map(p => ['p', ...p])].sort((a, b) => (a[1] + a[2]) - (b[1] + b[2])).forEach(([k, i, j, c, bow]) => { if (k === 'post') postS(x, i, j); else { personS(x, i, j, c, bow); const [u, v] = at(i, j); puffs(x, u + 3, v - 13, 2); } });
  if (extra && extra.plaza) { const sv = [IOFF, JB, JOFF]; IOFF = 0; JB = 0; JOFF = 0; extra.plaza(x); [IOFF, JB, JOFF] = sv; }
  paifangS(x, 3.6, 9.4, PJ);
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, 10.5, BLOCK[3], BJ - .6);
  if (extra) extra(x);
  return X => { IOFF = 4; JB = 3; JOFF = 0; ridgeLED(X, 3.6, 9.4, 2.9, 64); JOFF = DJ; ridgeLED(X, 4.8, 8.2, 8.6, 58); IOFF = 0; JB = 0; JOFF = 0; };
}); }

// ===== 廟會（第五輪）：陣頭在廟埕裡往廟口走（令旗、鑼鼓、千里眼順風耳、涼傘、神轎）、鞭炮鋪在陣頭前面迎駕；
// 攤販排在牌樓外參道兩邊；右邊草地搭一座戲台；燈籠串拉過參道；人多一倍 =====
function performer(x, i, j, z, robe, hat) { const [u, v] = at(i, j, z); R(x, u - 2, v - 8, 5, 7, robe[1]); R(x, u - 2, v - 8, 1, 7, robe[0]); R(x, u - 3, v - 6, 1, 4, robe[0]); R(x, u + 3, v - 7, 2, 1, '#f6f0e0'); R(x, u - 1, v - 11, 3, 3, '#f6e2cf'); P(x, u, v - 10, C.red[1]); R(x, u - 2, v - 13, 5, 2, hat); P(x, u + 2, v - 15, hat); P(x, u + 3, v - 16, hat); }
function stageS(x, i0, i1, j0, j1) {
  plinth(x, i0, i1, j0, j1, 8); topQ(x, i0 + .2, i1 - .2, j0 + .2, j1 - .1, 8.01, '#a8423a');
  faceF(x, i0 + .1, i1 - .1, j0 + .3, 8, 30, '#3d2a24'); for (let i = i0 + .4; i < i1 - .2; i += .5) { const [u, v] = iso(i, j0 + .3, 20); P(x, u, v, C.nail[1]); P(x, u + 1, v - 4, C.green[1]); }   // 後面的布景
  faceF(x, i0 + .8, i1 - .8, j0 + .31, 18, 26, C.nail[2]); faceF(x, i0 + .9, i1 - .9, j0 + .32, 19, 25, '#7a241d');
  [[i0 + .15, j1 - .15], [i1 - .3, j1 - .15], [i1 - .3, j0 + .15]].forEach(([a, b]) => faceF(x, a, a + .15, b, 8, 32, C.red[1]));
  performer(x, i0 + 1.0, j0 + 1.1, 8, [C.yellow[0], C.yellow[1]], C.red[1]); performer(x, i0 + 2.0, j0 + 1.3, 8, ['#9fc4e0', '#4f7fa8'], '#2c2c2c');
  faceF(x, i0, i1, j1, 30, 34, C.blue[1]); for (let i = i0 + .2; i < i1; i += .4) { const [u, v] = iso(i, j1, 32); P(x, u, v, C.nail[1]); }
  roof(x, i0, i1, j0, j1, 34, 46, C.tile, { sheng: 2, gold: true, wallShadow: false });
  for (let i = i0 + .1; i < i1; i += .45) { const [u, v] = at(i, j1 + .35, 33); R(x, u - 1, v, 3, 3, EM('redlamp', C.red[1])); }
}
function fairExtra(x) {
  const AX = 12, RED = [C.red[0], C.red[1], C.red[2]], YEL = ['#fbe39a', '#f2c14e', '#c99a2e'], GRN = ['#bfe0a8', '#7fae5c', '#557a3c'];
  const items = [], add = (i, j, f) => items.push([i + j, f]);
  const ST = [[AX - 4.2, 26.6], [AX - 4.2, 28.1], [AX - 4.2, 29.5], [AX + 2.6, 25.0], [AX + 2.6, 26.5], [AX + 2.6, 28.0], [AX + 2.6, 29.4]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, YEL, GRN][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(21.4, 17.4, () => stageS(x, 20.0, 22.8, 16.2, 18.6));
  const PEO = ['#5f7fa3', '#b07a52', '#7d8f5c', '#a86a6a', '#c9a24a', '#8a6a9a'];
  for (let k = 0; k < 34; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 5) * .9), j = 25 + hash(5, k) * 5.4; add(i, j, () => personS(x, i, j, PEO[k % 6], k % 5 === 0)); }   // 參道上逛攤的人
  for (let k = 0; k < 12; k++) { const i = 20.2 + (k % 4) * .7, j = 19.1 + Math.floor(k / 4) * .55; add(i, j, () => personS(x, i, j, PEO[k % 6], false)); }   // 看戲的人
  firecrackers(x, AX - 1.2, AX + 1.2, 24.7, 25.5);
  items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + .5, 13); R(x, u, v, 2, 2, EM('lamp', '#f6efe2')); });
  [26.0, 27.4, 28.8, 30.2].forEach(j => lanternString(x, AX - 2.4, AX + 2.4, j, 32));
  return null;
}
fairExtra.plaza = function (x) {   // 牌樓以內（廟埕）的陣頭和看熱鬧的人：在牌樓之前畫，才會被牌樓擋住
  const AX = 12, RED = [C.red[0], C.red[1], C.red[2]], PEO = ['#5f7fa3', '#b07a52', '#7d8f5c', '#a86a6a', '#c9a24a', '#8a6a9a'], items = [], padd = (i, j, f) => items.push([i + j, f]);
  // 陣頭（由廟口往外）：令旗 → 鑼鼓 → 千里眼、順風耳 → 涼傘 → 神轎（剛進牌樓）
  padd(AX - .7, 19.9, () => flagS(x, AX - .7, 19.9, [C.yellow[0], C.yellow[1]])); padd(AX + .7, 19.9, () => flagS(x, AX + .7, 19.9, [C.red[0], C.red[1]]));
  padd(AX, 20.6, () => drumCart(x, AX - .3, 20.6));
  padd(AX - .7, 21.3, () => godPuppet(x, AX - .7, 21.3, ['#7fc8a8', '#3f8f7a'], RED));
  padd(AX + .7, 21.4, () => godPuppet(x, AX + .7, 21.4, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  padd(AX, 22.0, () => umbrellaS(x, AX, 22.0)); padd(AX, 22.7, () => sedanS(x, AX, 22.7));
  for (let k = 0; k < 18; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.6 + hash(k, 13) * 1.5), j = 19.6 + hash(13, k) * 4.2; padd(i, j, () => personS(x, i, j, PEO[(k + 3) % 6], k % 3 === 0)); }
  firecrackers(x, AX - 1.5, AX + 1.5, 19.3, 19.8);
  items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
};
fairExtra.avoid = [[21.4, 18.2, 3.2], [7.8, 28.1, 2.2], [15.3, 27.3, 1.6]];

// ===== 前三階的廟會（2026-12-02 使用者：「其他等級的廟會沒畫」）：位階越高越熱鬧 =====
const FAIR_PEO = ['#5f7fa3', '#b07a52', '#7d8f5c', '#a86a6a', '#c9a24a', '#8a6a9a'];
const FAIR_COL = [[C.red[0], C.red[1], C.red[2]], ['#fbe39a', '#f2c14e', '#c99a2e'], ['#bfe0a8', '#7fae5c', '#557a3c']];
function fairDraw(items) { items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f()); }
// 壹・善信：土地公祠前一個小攤、一串燈籠、一面令旗、鞭炮、幾個拜拜的人（$6,666）
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.3, 5.7, () => stallS(x, 6.6, 5.2, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(6.9, 6.3, () => flagS(x, 6.9, 6.3, [C.red[0], C.red[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.3, 6.9], [4.0, 7.1], [5.4, 7.2], [3.2, 7.3]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firecrackers(x, 3.9, 5.9, 6.4, 7.0);
  fairDraw(it);
  lanternString(x, 3.3, 6.7, 4.9, 24);
}
fairLv1.avoid = [];
// 貳・功德主：參道兩邊四個攤、令旗、鑼鼓、涼傘、神轎（小陣頭），兩串燈籠（$16,888）
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 3.6, 13.0], [AX - 3.6, 14.4], [AX + 2.0, 13.0], [AX + 2.0, 14.4]].forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, FAIR_COL[k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 20; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.2 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firecrackers(x, AX - 1.2, AX + 1.2, 11.9, 12.6);
  fairDraw(it);
  [13.4, 14.8].forEach(j => lanternString(x, AX - 2.0, AX + 2.0, j, 28));
}
fairLv2.avoid = [[4.9, 13.9, 1.8], [12.1, 13.9, 1.8]];
// 參・大護法：陣頭在牌樓外參道上往廟走（令旗、鑼鼓、千里眼順風耳、涼傘、神轎），攤販五個，鞭炮鋪在牌樓裡迎駕，三串燈籠（$36,888）
function fairLv3(x) {
  const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 3.8, 21.6], [AX - 3.8, 23.0], [AX + 2.4, 20.4], [AX + 2.4, 21.9], [AX + 2.4, 23.3]].forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, FAIR_COL[k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 20.4, () => flagS(x, AX - .6, 20.4, [C.yellow[0], C.yellow[1]])); add(AX + .6, 20.4, () => flagS(x, AX + .6, 20.4, [C.red[0], C.red[1]]));
  add(AX, 21.0, () => drumCart(x, AX - .3, 21.0));
  add(AX - .6, 21.8, () => godPuppet(x, AX - .6, 21.8, ['#7fc8a8', '#3f8f7a'], FAIR_COL[0]));
  add(AX + .6, 21.9, () => godPuppet(x, AX + .6, 21.9, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  add(AX, 22.6, () => umbrellaS(x, AX, 22.6)); add(AX, 23.4, () => sedanS(x, AX, 23.4));
  for (let k = 0; k < 26; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.4 + hash(k, 31) * .8), j = 20.2 + hash(31, k) * 4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  fairDraw(it);
  [21.2, 22.5, 23.8].forEach(j => lanternString(x, AX - 2.2, AX + 2.2, j, 30));
}
fairLv3.plaza = function (x) {   // 牌樓裡面：鞭炮紙鋪到廟口、兩邊看熱鬧的人
  const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  firecrackers(x, AX - 1.3, AX + 1.3, 17.6, 19.4);
  for (let k = 0; k < 12; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 41) * 1.1), j = 15.6 + hash(41, k) * 3.6; add(i, j, () => personS(x, i, j, FAIR_PEO[(k + 2) % 6], k % 3 === 0)); }
  fairDraw(it);
};
fairLv3.avoid = [[6.7, 22.3, 1.8], [13.6, 21.9, 1.8]];

// ===== 2026-12-02 使用者：「廟正門的路可以接到橋上嗎」→ 橋改從島前緣中軸出去（參道直接走上橋），往畫面左下延伸出去接主島 =====
function bridgeFront(x, ic, Jd, w, stone) {
  let jE = Jd + .5; while (jE < Jd + 60) { const [u, v] = at(ic + w, jE, -8); if (u < -24 || v > 560) break; jE += .5; }
  for (let j = Jd + 1; j < jE; j += 1.4) [ic - w + .1, ic + w - .1].forEach(i => { const [u, v] = at(i, j, -8); R(x, u, v, stone ? 2 : 1, 9, stone ? C.stone[2] : K.post); P(x, u - 1, v + 9, '#f4fcfa'); P(x, u + 2, v + 9, '#f4fcfa'); });
  const top = stone ? '#ddd5c7' : K.wood, seam = stone ? C.stone[3] : K.wood2, side = stone ? C.stone[2] : K.wood2;
  qI(x, [[ic - w, Jd - .05, 0], [ic + w, Jd - .05, 0], [ic + w, Jd + .5, -8], [ic + w, jE, -8], [ic - w, jE, -8], [ic - w, Jd + .5, -8]], top);
  faceS(x, ic + w, Jd + .5, jE, -11, -8, side);
  for (let j = Jd; j < jE; j += stone ? .5 : .3) { const z = j < Jd + .5 ? -(j - Jd) * 16 : -8; lineI(x, [ic - w, j, z], [ic + w, j, z], seam); }
  if (stone) [ic - w, ic + w].forEach(i => { for (let j = Jd + .5; j < jE; j += .25) { const [u, v] = at(i, j, -8); R(x, u, v - 3, 2, 1, C.stone[0]); if (Math.round(j * 4) % 3 === 0) R(x, u, v - 4, 1, 4, C.stone[1]); } });
  else [ic - w, ic + w].forEach(i => lineI(x, [i, Jd + .5, -3], [i, jE, -3], '#d9cba5'));
}
