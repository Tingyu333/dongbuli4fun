// ===== 第四輪（2026-12-02，三位審稿「整批照建議改」）：配件、夜景、海、比例 =====
function centerOn(Iw, Jd) { OX = Math.round(350 - (Iw - Jd) * 6); OY = Math.round(300 - (Iw + Jd) * 3); JOFF = 0; IOFF = 0; JB = 0; }
let SKIP_BG = false;
// 天和海：交界用 5 排漸疏的棋盤格混色；海上只留很少的浪點（審稿：白點太多像雪花）
function skySea(x, W, H) {
  if (SKIP_BG) return;
  const bands = [[0, '#a9d8e8'], [46, '#bfe3ec'], [78, '#c9e9ef'], [100, '#e2f3f2'], [112, '#9ee6dc'], [140, '#5ec8d6'], [230, '#3fb0c9'], [360, '#2b93b8']];
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
    let k = 0; while (k + 1 < bands.length && b >= bands[k + 1][0]) k++;
    let c = bands[k][1]; const nx = bands[k + 1]; if (nx && b >= nx[0] - 5) { const step = nx[0] - b; if (((a + b) % 2 === 0 && step <= 3) || ((a + 2 * b) % 4 === 0 && step <= 5)) c = nx[1]; }
    if (b > 112 && hash(a, b) > .997) c = '#9ee6dc';
    P(x, a, b, c);
  }
}
function nightSky(x, W, H) {
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { let c = b < 112 ? (b < 60 ? '#1f2747' : ((a + b) % 2 && b < 70 ? '#1f2747' : '#2c3a63')) : '#17305a'; if (b < 108 && hash(a, b) > .996) c = hash(b, a) > .5 ? '#e8ecf8' : '#9fb0d8'; if (b >= 112 && hash(a, b) > .996) c = '#2a4a7a'; P(x, a, b, c); }
}
// 夜：背景畫深藍天海；建築畫在另一張畫布上，只把畫到的地方 multiply 調暗（天海不會被染紫），再疊回來，最後點燈
function render(id, night, draw) {
  const { x: X0, W, H } = make(id);
  if (!night) { SKIP_BG = false; draw(X0, W, H); return; }
  nightSky(X0, W, H);
  const off = document.createElement('canvas'); off.width = W; off.height = H; const y = off.getContext('2d'); y.imageSmoothingEnabled = false;
  SKIP_BG = true; const lights = draw(y, W, H); SKIP_BG = false;
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H; mask.getContext('2d').drawImage(off, 0, 0);
  y.save(); y.globalCompositeOperation = 'multiply'; y.fillStyle = '#4a5a8c'; y.fillRect(0, 0, W, H); y.globalCompositeOperation = 'destination-in'; y.drawImage(mask, 0, 0); y.restore();
  X0.drawImage(off, 0, 0);
  if (lights) lights(X0);
}
// 光暈（審稿：同心實心圓又糊又一圈一圈）：內圈實心、中圈隔一顆、外圈四顆一顆，lighter 疊上去
function glow(x, a, b, r, col, k = 1) {
  a = Math.round(a); b = Math.round(b); r = Math.max(2, Math.round(r));
  x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = col;
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const d = Math.hypot(xx, yy) / r; if (d > 1) continue; const px = a + xx, py = b + yy;
    if (d < .35) { x.globalAlpha = .28 * k; x.fillRect(px, py, 1, 1); } else if (d < .7) { if ((px + py) % 2 === 0) { x.globalAlpha = .14 * k; x.fillRect(px, py, 1, 1); } } else if (px % 2 === 0 && py % 2 === 0) { x.globalAlpha = .07 * k; x.fillRect(px, py, 1, 1); } }
  x.restore();
}
// 碼頭：甲板比草地低、下面有木樁、碰水有浪花（審稿：原本浮在海上）
function woodBridgeIso(x, j0, j1) {
  for (let i = -5; i < .2; i += 1.4) [j0, j1].forEach(j => { const [u, v] = at(i, j, -8); R(x, u, v, 1, 10, K.post); P(x, u - 1, v + 10, '#f4fcfa'); P(x, u + 1, v + 10, '#f4fcfa'); });
  qI(x, [[-5, j0, -8], [-.3, j0, -8], [.2, j0, 0], [.2, j1, 0], [-.3, j1, -8], [-5, j1, -8]], K.wood);
  for (let i = -5; i < .2; i += .35) lineI(x, [i, j0, i > -.3 ? -8 + (i + .3) * 16 : -8], [i, j1, i > -.3 ? -8 + (i + .3) * 16 : -8], K.wood2);
  faceF(x, -5, -.3, j1, -10, -8, K.wood2); for (let i = -5; i < -.3; i += .5) { const [u, v] = iso(i, j1 + .15, -14); P(x, u, v, 'rgba(20,40,50,.3)'); }
}
// 石獅（審稿：像垃圾桶）：白石須彌座（束腰一條紅）＋坐姿剪影（胸高後腿低）、頭朝中軸、頭頂捲毛；公獅前腳踩球、母獅腳邊小獅；左右鏡像
function lionS(x, i, j, male) {
  const [u, v] = at(i, j), d = male ? -1 : 1, X = dx => u + d * dx;
  R(x, u - 4, v, 10, 1, SH);
  R(x, u - 4, v - 5, 9, 5, C.stone[1]); R(x, u - 4, v - 5, 9, 1, C.stone[0]); R(x, u - 3, v - 3, 7, 1, C.red[1]); R(x, u - 4, v - 1, 9, 1, C.stone[2]);
  const px = (dx, dy, w, h, c) => { for (let k = 0; k < w; k++) R(x, X(dx + k), v + dy, 1, h, c); };
  px(-3, -11, 3, 6, C.qing[2]);                          // 後腿（低）
  px(-1, -14, 4, 9, C.qing[1]); px(-1, -14, 2, 4, C.qing[0]);   // 胸（高）
  px(2, -9, 2, 4, C.qing[2]);                            // 前腳
  px(0, -19, 5, 5, C.qing[1]); px(0, -19, 2, 2, C.qing[0]); px(4, -17, 1, 2, C.qing[2]);   // 頭
  px(0, -20, 1, 1, C.qing[0]); px(2, -21, 1, 1, C.qing[0]); px(3, -20, 1, 1, C.qing[1]);  // 捲毛
  px(3, -17, 1, 1, '#2a2f33'); px(4, -15, 1, 1, C.red[2]);  // 眼、嘴
  if (male) { px(4, -8, 3, 3, C.red[1]); px(4, -8, 1, 1, C.red[0]); } else { px(4, -8, 3, 3, C.qing[1]); px(4, -8, 1, 1, C.qing[0]); px(6, -9, 1, 1, C.qing[0]); }
}
// 天公爐：煙改成兩三團、每團三四顆，不再一條細線穿過立面
function puffs(x, u, v, n = 3) { x.save(); x.globalAlpha = .45; x.fillStyle = '#f0ece4'; for (let k = 0; k < n; k++) { const a = u + Math.round(Math.sin(k * 1.7) * 2), b = v - k * 5; x.fillRect(a, b, 3, 1); x.fillRect(a - 1, b - 1, 4, 1); x.fillRect(a, b - 2, 2, 1); } x.restore(); }
function ludingS(x, i, j) { const [u, v] = at(i, j); R(x, u - 6, v, 14, 2, SH); R(x, u - 6, v - 3, 13, 3, C.stone[1]); R(x, u - 6, v - 3, 13, 1, C.stone[0]); [-5, 0, 4].forEach(o => R(x, u + o, v - 7, 2, 4, C.bronze[2])); R(x, u - 7, v - 16, 15, 9, C.bronze[1]); R(x, u - 7, v - 16, 15, 2, C.bronze[0]); R(x, u - 7, v - 16, 2, 9, C.bronze[0]); R(x, u + 6, v - 14, 2, 7, C.bronze[2]); R(x, u - 9, v - 20, 2, 5, C.bronze[1]); R(x, u + 8, v - 20, 2, 5, C.bronze[2]); R(x, u - 5, v - 17, 11, 1, '#5a2a1e'); for (let k = 0; k < 7; k++) P(x, u - 3 + k, v - 18, EM('fire', C.red[1])); puffs(x, u - 1, v - 22, 3); }
// 金爐（審稿：像一間小房子、會被看成第二座祠）：高比寬大的爐塔，磚身＋爐口、上面縮一節、頂上葫蘆
function furnaceS(x, i0, i1, j0, j1, h) {
  const m = (i1 - i0) * .2, n = (j1 - j0) * .2, h1 = Math.round(h * .62), h2 = Math.round(h * .9);
  groundShadow(x, i0, i1, j0, j1, .3);
  faceS(x, i1, j0, j1, 0, h1, C.brick[2]); faceF(x, i0, i1, j1, 0, h1, C.brick[1]); for (let z = 3; z < h1; z += 3) { lineI(x, [i0, j1, z], [i1, j1, z], C.brick[2]); lineI(x, [i1, j0, z], [i1, j1, z], dark(C.brick[2], .8)); }
  topQ(x, i0, i1, j0, j1, h1, C.tile[2]);
  faceF(x, i0 + (i1 - i0) * .3, i1 - (i1 - i0) * .3, j1 + .01, 3, Math.min(10, h1 - 3), '#4a2418'); faceF(x, i0 + (i1 - i0) * .36, i1 - (i1 - i0) * .36, j1 + .02, 3, 6, EM('fire', '#ff8a3c'));
  faceS(x, i1 - m, j0 + n, j1 - n, h1, h2, C.brick[2]); faceF(x, i0 + m, i1 - m, j1 - n, h1, h2, C.brick[1]); topQ(x, i0 + m, i1 - m, j0 + n, j1 - n, h2, C.tile[1]);
  const [u, v] = at((i0 + i1) / 2, (j0 + j1) / 2, h2); R(x, u - 1, v - 5, 3, 3, C.nail[1]); P(x, u, v - 6, C.nail[0]); P(x, u - 1, v - 5, C.nail[0]);
}
// 拜亭：捲棚（沒有正脊、脊的地方是一條亮的圓頂帶）、四根柱子都看得到
function baiting(x, i0, i1, j0, j1, zb, zt, col) {
  [[i0 + .1, j0 + .1], [i1 - .22, j0 + .1]].forEach(([i, j]) => faceF(x, i, i + .12, j, zb, zt, dark(C.red[1], .8)));   // 後柱
  [[i0 + .1, j1], [i1 - .22, j1]].forEach(([i, j]) => { faceF(x, i, i + .12, j, zb, zt, C.red[1]); faceS(x, i + .12, j - .12, j, zb, zt, dark(C.red[1], .8)); });
  roof(x, i0, i1, j0, j1, zt, zt + 9, col, { ov: .3, xie: false, noRidge: true, rows: 2, gold: col === C.gold, wallShadow: false, gable: shade(col[1], -.3), sheng: 1 });
  const RY = (j0 + j1) / 2; lineI(x, [i0 - .2, RY, zt + 10], [i1 + .2, RY, zt + 10], shade(col[0], .2)); lineI(x, [i0 - .2, RY + .05, zt + 9], [i1 + .2, RY + .05, zt + 9], col[0]);
}
// 石階＋龍陛：中間一塊斜放的青斗石浮雕（點綠和金），人走兩邊
function steps(x, i0, i1, j, n, h, long = false) {
  for (let k = 0; k < n; k++) { const z = h - (k + 1) * h / n, jj = j + (k + 1) * .22; faceF(x, i0, i1, jj, z, z + h / n, k % 2 ? C.stone[2] : C.stone[1]); topQ(x, i0, i1, jj - .22, jj, z + h / n, C.stone[0]); }
  if (!long) return; const im = (i0 + i1) / 2, w = Math.min(.3, (i1 - i0) * .17);
  qI(x, [[im - w, j, h], [im + w, j, h], [im + w, j + n * .22, 0], [im - w, j + n * .22, 0]], '#aab1a8');   // 第六輪：龍陛改淺（深灰看起來像地上破洞）
  for (let k = 0; k < 6; k++) { const [u, v] = iso(im - w + .1 + hash(k, 3) * (2 * w - .2), j + hash(3, k) * n * .22, h * (1 - hash(3, k))); P(x, u, v, k % 2 ? C.green[0] : C.nail[1]); }
}
// 鐘鼓樓：上層樓身收窄（審稿：寬得像一座殿）
function towerS(x, i0, i1, j0, j1, bell) {
  wallBox(x, i0, i1, j0, j1, 0, 36, { doors: [[i0 + (i1 - i0) * .3, (i1 - i0) * .4, 22]], beam: true });
  roof(x, i0, i1, j0, j1, 36, 42, C.tile, { ov: .35, sheng: 1, yan: false, xie: false, noRidge: true, rows: 2, dim: true, wallShadow: false });
  const m = (i1 - i0) * .14, a0 = i0 + m, a1 = i1 - m, b0 = j0 + m, b1 = j1 - m;
  faceS(x, a1, b0, b1, 42, 62, '#3d2820'); faceF(x, a0, a1, b1, 42, 62, '#4a3226');
  [a0 + .05, a1 - .17].forEach(a => faceF(x, a, a + .12, b1, 42, 62, C.red[1])); [b0 + .05, b1 - .17].forEach(b => faceS(x, a1, b, b + .12, 42, 62, dark(C.red[1])));
  const [u, v] = at((a0 + a1) / 2, b1, 46);
  if (bell) { R(x, u - 3, v - 12, 6, 1, C.bronze[0]); R(x, u - 4, v - 11, 8, 9, C.bronze[1]); R(x, u - 4, v - 11, 2, 9, C.bronze[0]); R(x, u + 2, v - 11, 2, 9, C.bronze[2]); R(x, u - 5, v - 3, 10, 1, C.bronze[2]); R(x, u - 1, v - 14, 2, 2, C.bronze[2]); }
  else { R(x, u - 5, v - 10, 10, 8, C.red[1]); R(x, u - 4, v - 9, 8, 6, '#efe2c8'); R(x, u - 4, v - 9, 3, 2, '#ffffff'); R(x, u - 5, v - 10, 10, 1, C.nail[1]); R(x, u - 5, v - 3, 10, 1, C.nail[1]); }
  faceF(x, a0, a1, b1, 61, 63, C.red[2]);
  roof(x, a0 - .05, a1 + .05, b0 - .05, b1 + .05, 62, 78, C.tile, { ov: .45, sheng: 2, rows: 3, gold: true, wallShadow: false });
  const [gu, gv] = at((a0 + a1) / 2, (b0 + b1) / 2, 78); R(x, gu - 1, gv - 8, 3, 6, C.nail[1]); P(x, gu - 1, gv - 8, C.nail[0]); P(x, gu, gv - 9, C.nail[0]);
}
// 牌樓：石造，屋頂用青斗石（審稿：紅瓦跟三川殿疊成一堆）
function paifangS(x, i0, i1, j) {
  const cols = [i0, i0 + (i1 - i0) * .3, i0 + (i1 - i0) * .7, i1], Q = [C.qing[0], C.qing[1], C.qing[2], '#3f464b'];
  cols.forEach((a, k) => { const h = k === 1 || k === 2 ? 42 : 34; R(x, ...at(a + .3, j), 6, 1, SH); faceF(x, a - .1, a + .1, j, 0, h, C.stone[1]); faceS(x, a + .1, j - .1, j, 0, h, C.stone[2]); const [u, v] = at(a, j); R(x, u - 3, v - 5, 6, 5, C.stone[2]); R(x, u - 3, v - 5, 6, 1, C.stone[0]); });
  faceF(x, cols[1], cols[2], j, 36, 39, C.stone[1]); faceF(x, cols[0], cols[1], j, 28, 31, C.stone[1]); faceF(x, cols[2], cols[3], j, 28, 31, C.stone[1]);
  faceF(x, cols[1] + .6, cols[2] - .6, j + .01, 25, 35, C.nail[2]); faceF(x, cols[1] + .7, cols[2] - .7, j + .01, 26, 34, '#26324a'); [.42, .58].forEach(t => { const [u, v] = at(cols[1] + (cols[2] - cols[1]) * t, j, 30); P(x, u, v, C.nail[0]); });
  roof(x, cols[0] - .1, cols[1] + .1, j - .25, j + .05, 36, 43, Q, { ov: .3, sheng: 2, xie: false, wallShadow: false, gable: Q[2] });
  roof(x, cols[2] - .1, cols[3] + .1, j - .25, j + .05, 36, 43, Q, { ov: .3, sheng: 2, xie: false, wallShadow: false, gable: Q[2] });
  roof(x, cols[1] - .1, cols[2] + .1, j - .25, j + .05, 46, 54, Q, { ov: .3, sheng: 2, xie: false, wallShadow: false, gable: Q[2] });
  const [u, v] = at((i0 + i1) / 2, j - .1, 54); R(x, u - 1, v - 6, 3, 3, C.nail[1]); P(x, u - 1, v - 6, C.nail[0]);
}
// 正殿的龍：青綠＋外圈一顆亮邊，壓在天空和後山前面才看得到
function dragonM(x, u, v, len, dir) {
  const G = ['#8fd0b8', '#3f8f7a', '#2a6656'];
  for (let k = 0; k < len - 4; k++) { const a = dir > 0 ? u + k : u - k, b = v - Math.round(Math.abs(Math.sin(k / 2.3)) * 3); P(x, a, b - 2, '#f3ead8'); P(x, a, b, G[1]); P(x, a, b - 1, G[0]); P(x, a, b + 1, G[1]); P(x, a, b + 2, C.yellow[1]); }
  const hx = dir > 0 ? u + len - 4 : u - len + 1; R(x, hx - 1, v - 7, 6, 6, '#f3ead8'); R(x, hx, v - 6, 4, 4, G[1]); P(x, hx + (dir > 0 ? 0 : 3), v - 6, G[0]); P(x, hx + (dir > 0 ? 1 : 2), v - 5, C.yellow[0]); P(x, hx + (dir > 0 ? 3 : 0), v - 3, C.red[1]); P(x, hx + (dir > 0 ? 4 : -1), v - 4, C.red[0]);
}
// 正殿的門（晚上）：格扇，每 2 顆一條直線、每 4 顆一條橫線、最下面 3 顆裙板暗
function latticeDoor(x, a, w, j, z0, h) { faceF(x, a, a + w, j + .01, z0 + 3, z0 + h, '#ffd98a'); for (let i = a + .17; i < a + w; i += .17) lineI(x, [i, j + .02, z0 + 3], [i, j + .02, z0 + h], '#c98a3a'); for (let z = z0 + 7; z < z0 + h; z += 4) lineI(x, [a, j + .02, z], [a + w, j + .02, z], '#c98a3a'); faceF(x, a, a + w, j + .02, z0, z0 + 3, '#5a3524'); }
// ---- 樹：一叢一叢、大小錯開；龍柏改成三段圓、雞蛋花少一點花 ----
function juniperS(x, i, j) { const [u, v] = at(i, j); R(x, u, v, 6, 2, SH); R(x, u - 1, v - 4, 2, 4, '#6e4f33'); [[0, -8, 4], [0, -13, 3], [0, -17, 2]].forEach(([a, b, r]) => { circ(x, u + a, v + b, r, '#3d5f3a'); circ(x, u + a - 1, v + b - 1, Math.max(1, r - 1), '#4e7347'); P(x, u + a - r + 1, v + b - r + 1, '#6f9564'); }); }
function frangiS(x, i, j) { treeS(x, i, j, 16, 8, 6, false); const [u, v] = at(i, j); [[-4, -14], [2, -16], [5, -12]].forEach(([a, b]) => { P(x, u + a, v + b, '#fbf6ea'); P(x, u + a + 1, v + b, '#f4d36b'); }); }
function gardenTrees(Iw, Jd, B, seed, avoid) {
  const out = [], kinds = [['tree', 'tree', 'banyan'], ['juniper', 'juniper', 'juniper'], ['tree', 'frangi', 'tree'], ['tree', 'tree', 'tree', 'frangi']];
  const ok = (i, j) => i > .7 && i < Iw - 1 && j > .7 && j < Jd - 1.2 && !(i > B[0] - .9 && i < B[2] + .9 && j > B[1] - .9 && j < B[3] + .9) && !avoid.some(([a, b, r]) => Math.hypot(i - a, j - b) < r) && Math.abs(j - avoid[0][1]) > 1 && !(Math.abs(i - avoid[1][0]) < 1.8 && j > B[3]) && !(i < B[0] && j > B[3] - 1) && !out.some(([a, b]) => Math.hypot(i - a, j - b) < 1.25);
  for (let c = 0; c < 60 && out.length < Iw * Jd / 15; c++) {
    const ci = .8 + hash(c, seed) * (Iw - 1.6), cj = .8 + hash(seed, c) * (Jd - 1.8), n = 3 + Math.floor(hash(c, c + seed) * 3), ks = kinds[c % kinds.length];
    for (let k = 0; k < n * 3 && k < 12; k++) { const i = ci + (hash(k, c * 7 + seed) - .5) * 2.6, j = cj + (hash(c * 7 + seed, k) - .5) * 2.6; if (ok(i, j)) out.push([i, j, ks[k % ks.length], hash(i * 10 | 0, j * 10 | 0)]); }
  }
  return out.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
}
function gardenTree(x, [i, j, k, r]) { const s = .8 + (r || .5) * .5; if (k === 'frangi') frangiS(x, i, j); else if (k === 'juniper') juniperS(x, i, j); else if (k === 'banyan') treeS(x, i, j, 32 * s, 15 * s, 12 * s, true); else treeS(x, i, j, 24 * s, 10 * s, 8 * s, false); }
const BRICKTILE = ['#c25a48', '#a8483a', '#86382d', '#6e2e25'];
function fudeShrine(x, i0, i1, j0, j1, h, lanternsAt) {   // 福德祠（第二階以後，土地公遷位）：瓦偏磚色
  wallBox(x, i0, i1, j0, j1, 0, h, { doors: [[i0 + (i1 - i0) * .32, (i1 - i0) * .36, h - 4]] });
  roof(x, i0, i1, j0, j1, h, h + 11, BRICKTILE, { ov: .25, sheng: 1, xie: false });
  [[i0 + .2, j1 + .05], [i1 - .2, j1 + .05]].forEach(([i, j]) => { const [u, v] = at(i, j, h - 2); R(x, u - 1, v, 3, 3, C.shu); P(x, u, v + 3, C.nail[1]); });
}
function incensePeople(x, list) { list.forEach(([i, j, c, bow]) => { personS(x, i, j, c, bow); const [u, v] = at(i, j); puffs(x, u + 3, v - 13, 2); }); }
function wideAxis(x, i, j0, j1, w = 1) { topQ(x, i - w, i + w, j0, j1, .02, '#ddd5c7'); for (let a = i - w + .5; a < i + w; a += .5) lineI(x, [a, j0, .02], [a, j1, .02], C.stone[3]); for (let j = j0 + .5; j < j1; j += .5) lineI(x, [i - w, j, .02], [i + w, j, .02], C.stone[3]); topQ(x, i - .3, i + .3, j0, j1, .03, '#efe9de'); }
function railing(x, i0, i1, j, z, gap) { for (let i = i0; i <= i1; i += .3) { if (gap && i > gap[0] && i < gap[1]) continue; const [u, v] = iso(i, j, z); R(x, u, v - 3, 1, 3, C.stone[0]); } lineI(x, [i0, j, z + 3], [gap ? gap[0] : i1, j, z + 3], C.stone[0]); if (gap) lineI(x, [gap[1], j, z + 3], [i1, j, z + 3], C.stone[0]); }

// ===== 肆・活菩薩 =====
function isoScene(id, night = false, extra = null) { render(id, night, (x, W, H) => {
  const BI = 27, BJ = 27, BO = [6, 4]; centerOn(BI, BJ); skySea(x, W, H);
  bigIsland(x, BI, BJ, 'stone', [13.5, BJ]);
  woodBridgeIso(x, 22.6, 23.8);
  const BLOCK = [BO[0], BO[1], BO[0] + 15, BO[1] + 16.6];
  pathIso(x, [[.2, 23.2], [12.5, 23.2]]); wideAxis(x, 13.5, BLOCK[3], BJ - .1, 1);
  const TREES = gardenTrees(BI, BJ, BLOCK, 31, [[13.5, 23.2, 2.4], [13.5, 25, 2]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = BO[0]; JB = BO[1]; JOFF = 0; const DJ = 3.6;
  topQ(x, 0, 15, 0, 13 + DJ, .005, '#9bb070');
  topQ(x, 2, 13, 5.9, 6.4 + DJ, 0, '#e4ddd0'); for (let i = 2.5; i < 13; i += .5) lineI(x, [i, 5.9, 0], [i, 6.4 + DJ, 0], C.stone[3]); for (let j = 6.4; j < 6.4 + DJ; j += .5) lineI(x, [2, j, 0], [13, j, 0], C.stone[3]);   // 天井
  JOFF = DJ;
  railing(x, 0, 15, 12.95, 0, [6.4, 8.6]);
  topQ(x, .6, 14.4, 8.6, 12.4, 0, '#ddd5c7'); for (let i = 1; i < 14.4; i += .5) lineI(x, [i, 8.6, 0], [i, 12.4, 0], C.stone[3]); for (let j = 9; j < 12.4; j += .5) lineI(x, [.6, j, 0], [14.4, j, 0], C.stone[3]);
  topQ(x, 6.8, 8.2, 8.6, 12.95, .01, '#efe9de');
  JOFF = 0;
  for (let k = 0; k < 7; k++) { const [u, v] = iso(1 + k * 2.1, .2, 46 + (k % 2) * 8); canopy(x, u, v, 15, 12, LEAF); }   // 後山（比後殿低，正殿後面讓出天空）
  // 後殿：兩層樓，縮窄壓低（審稿：比正殿高、搶了天際線），脊上只留兩顆寶珠
  plinth(x, 2, 13, .8, 2.4, 3); wallBox(x, 2, 13, .8, 2.4, 3, 28, { win: true, beam: true, sideWin: true });
  roof(x, 2, 13, .8, 2.4, 28, 34, C.tile, { xie: false, noRidge: true, rows: 1, dim: true });
  wallBox(x, 2.6, 12.4, 1, 2.2, 34, 52, { win: true, beam: true });
  for (let i = 2.8; i < 12.4; i += .3) { const [u, v] = iso(i, 2.35, 40); R(x, u, v - 4, 1, 5, C.red[1]); } lineI(x, [2.6, 2.35, 40], [12.4, 2.35, 40], C.red[2]);
  roof(x, 2.6, 12.4, 1, 2.2, 52, 68, C.tile, { sheng: 4, dim: true });
  [5.5, 9.5].forEach(i => { const [u, v] = at(i, 1.6, 68); R(x, u - 1, v - 6, 3, 3, C.nail[1]); P(x, u - 1, v - 6, C.nail[0]); });
  wallBox(x, 14, 14.8, .6, 1.4, 0, 26, {}); roof(x, 14, 14.8, .6, 1.4, 26, 32, C.tile, { ov: .2, xie: false, noRidge: true, rows: 1, dim: true }); wallBox(x, 14.15, 14.65, .75, 1.25, 32, 42, {}); roof(x, 14.15, 14.65, .75, 1.25, 42, 50, C.tile, { ov: .15, sheng: 1, yan: false, xie: false, dim: true });   // 敬字亭
  wallBox(x, .4, 2, 2.4, 6.4 + DJ, 0, 24, { win: true }); roofJ(x, .4, 2, 2.4, 6.4 + DJ, 24, 36);
  wallBox(x, 13, 14.6, 2.4, 6.4 + DJ, 0, 24, { win: true, sideWin: true }); roofJ(x, 13, 14.6, 2.4, 6.4 + DJ, 24, 36);
  // 正殿：殿身加深、重簷坡度放緩（審稿：金頂太陡像帳篷）；側牆紅磚開竹節窗；台階中間龍陛
  plinth(x, 3.8, 11.2, 2.4, 5.9, 9); railing(x, 3.8, 11.2, 5.9, 9, [6.6, 8.4]);
  for (let j = 2.4; j <= 5.9; j += .3) { const [u, v] = iso(11.2, j, 9); R(x, u, v - 3, 1, 3, C.stone[2]); }
  steps(x, 6.7, 8.3, 5.9, 4, 9, true);
  wallBox(x, 4.3, 10.7, 2.7, 5.5, 9, 58, { doors: [[6.9, 1.2, 34, true], [5.2, 1, 28, true], [8.8, 1, 28, true]], pillars: [6.5, 8.5, 4.9, 10.1], plaque: [7, 1], beam: true, sideWin: true });
  roof(x, 4.3, 10.7, 2.7, 5.5, 58, 70, C.gold, { ov: .7, xie: false, noRidge: true, rows: 2, gold: true });   // 下簷
  wallBox(x, 4.9, 10.1, 3.1, 5.1, 68, 80, { brick: false }); faceF(x, 4.9, 10.1, 5.1, 68, 80, C.blue[1]); faceS(x, 10.1, 3.1, 5.1, 68, 80, C.blue[2]); for (let i = 5; i < 10.1; i += .25) { const [u, v] = iso(i, 5.1, 74); P(x, u, v, C.nail[1]); } for (let i = 5; i < 10.1; i += .5) { const [u, v] = iso(i, 5.1, 70); P(x, u, v, C.red[1]); }   // 腰帶斗拱
  roof(x, 4.9, 10.1, 3.1, 5.1, 80, 100, C.gold, { sheng: 5, rows: 5, gold: true, main: true });   // 上簷
  { const [u, v] = at(7.5, 4.1, 100); pagodaS(x, u, v - 4); dragonM(x, u - 23, v - 5, 17, 1); dragonM(x, u + 23, v - 5, 17, -1); }
  steps(x, 6.7, 8.3, 5.9, 4, 9, true);
  baiting(x, 6.5, 8.5, 6.0, 6.9, 0, 32, C.gold);
  { const [u, v] = at(7.5, 8.2); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); puffs(x, u - 1, v - 9, 2); }   // 天井的小香爐
  treeS(x, 3.2, 8.4, 18, 8, 6, false); treeS(x, 11.8, 8.4, 18, 8, 6, false);
  JOFF = DJ;
  towerS(x, 0, 1.6, 6.4, 8, false);
  plinth(x, 1.6, 13.4, 6.4, 9, 5); steps(x, 6.4, 8.6, 9, 4, 5, true); railing(x, 1.6, 13.4, 9, 5, [6.3, 8.7]);
  wallBox(x, 1.6, 13.4, 6.4, 8.6, 5, 38, { doors: [[6.9, 1.2, 28, true], [5.2, 1, 24, true], [8.8, 1, 24, true], [2.8, .8, 20], [11.4, .8, 20]], pillars: [6.4, 8.6, 4.6, 10.4], plaque: [7, 1], beam: true, sideWin: true });
  roof(x, 1.6, 5.6, 6.4, 8.6, 38, 56, C.tile, { sheng: 3, gold: true }); roof(x, 9.4, 13.4, 6.4, 8.6, 38, 56, C.tile, { sheng: 3, gold: true });
  [[3.6, 7.5, 56], [11.4, 7.5, 56]].forEach(([i, j, z], k) => { const [u, v] = at(i, j, z); dragonS(x, u + (k ? 10 : -10), v - 3, 9, k ? -1 : 1); pearlS(x, u, v - 3); });
  wallBox(x, 5.5, 9.5, 6.6, 8.4, 38, 44, { brick: false }); faceF(x, 5.5, 9.5, 8.4, 38, 44, C.blue[1]); for (let i = 5.6; i < 9.5; i += .25) { const [u, v] = iso(i, 8.4, 41); P(x, u, v, C.nail[1]); }
  roof(x, 5.4, 9.6, 6.4, 8.6, 44, 50, C.tile, { ov: .45, xie: false, noRidge: true, rows: 1, gold: true });
  wallBox(x, 5.7, 9.3, 6.8, 8.2, 48, 54, { brick: false }); faceF(x, 5.7, 9.3, 8.2, 48, 54, C.ridge[1]);
  roof(x, 5.7, 9.3, 6.7, 8.3, 54, 72, C.tile, { sheng: 6, gold: true, main: true });
  { const [u, v] = at(7.5, 7.5, 72); pearlS(x, u, v - 6); dragonS(x, u - 17, v - 5, 13, 1); dragonS(x, u + 17, v - 5, 13, -1); }
  const LANT = [2.6, 3.8, 5.0, 6.2, 7.5, 8.8, 10.0, 11.2, 12.4]; LANT.forEach(i => { const [u, v] = at(i, 8.95, 33); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); P(x, u, v + 6, C.red[2]); });
  towerS(x, 13.4, 15, 6.4, 8, true);
  // 廟埕
  treeS(x, -.6, 11.2, 28, 11, 9, false); { const [u, v] = at(-.6, 11.2, 28); for (let k = -8; k <= 8; k++) P(x, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), C.shu); [[-5, 0], [-1, 2], [4, -1]].forEach(([a, b]) => R(x, u + a, v - 4 + b, 2, 3, C.shu)); }   // 姻緣樹（挪到廟埕外，不擋鼓樓）
  lionS(x, 6, 9.5, false); lionS(x, 9, 9.5, true);
  postS(x, 1, 9.2); postS(x, 14, 9.2);
  pigeon(x, 5.2, 10.6); pigeon(x, 5.6, 10.9); pigeon(x, 10.3, 11.4);
  ludingS(x, 7.5, 10.4);
  furnaceS(x, 2.4, 3.2, 10.4, 11.2, 34);
  fudeShrine(x, 12.6, 14.2, 10.4, 11.8, 16);
  postS(x, 1, 10.7); postS(x, 14, 10.7);
  incensePeople(x, [[6.6, 11.3, '#5f7fa3', true], [8.6, 11.5, '#b07a52', true], [5.6, 10.9, '#c9a24a', true], [9.6, 11, '#5f7fa3', false], [4.4, 11.9, '#a86a6a', false], [7.9, 12.1, '#7d8f5c', true], [11.6, 12.3, '#6b7a8f', true], [3.6, 10.2, '#8a6a9a', false]]);
  postS(x, 1, 12.2); postS(x, 14, 12.2);
  [[5.2, 12.1, C.red], [9.8, 12.1, C.yellow]].forEach(([i, j, c]) => { const [u, v] = at(i, j); R(x, u - 2, v - 3, 5, 3, C.stone[1]); R(x, u + 1, v, 5, 1, SH); R(x, u, v - 58, 1, 56, '#7c5230'); P(x, u, v - 59, C.nail[1]); for (let k = 0; k < 14; k++) R(x, u + 1, v - 56 + k, 8 - Math.round(k * .2) + Math.round(Math.sin(k / 2)), 1, k % 5 === 0 ? c[0] : c[1]); });
  paifangS(x, 4, 11, 12.6);
  treeS(x, .4, 12.6, 34, 20, 16, true); for (let k = 0; k < 2; k++) { const [u, v] = at(1.6 + k * .7, 12.8); R(x, u - 3, v - 3, 7, 2, C.stone[1]); }
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, 13.5, BLOCK[3] + .2, BJ - .6);
  const exL = extra ? extra(x) : null;
  // ---- 燈（晚上）：光暈中心放在真的光源上、半徑小 ----
  return X => {
    IOFF = BO[0]; JB = BO[1]; JOFF = DJ;
    LANT.forEach(i => { const [u, v] = at(i, 8.95, 33); R(X, u - 1, v + 1, 2, 4, '#ffd27a'); glow(X, u, v + 3, 6, '#ffd27a'); });
    [[1, 9.2], [14, 9.2], [1, 10.7], [14, 10.7], [1, 12.2], [14, 12.2]].forEach(([i, j]) => { const [u, v] = at(i, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    { const [u, v] = at(7.5, 10.4); glow(X, u, v - 17, 6, '#ff9a3c'); } { const [u, v] = at(2.8, 11.2, 4); glow(X, u, v, 4, '#ff8a3c'); }
    { const [u, v] = at(7.5, 12.6, 30); R(X, u - 3, v, 6, 2, '#ffe9a8'); }
    latticeDoor(X, 6.9, 1.2, 8.6, 5, 28); { const [u, v] = at(7.5, 8.6, 16); glow(X, u, v, 9, '#fff3c8'); }   // 光明燈：三川殿中門裡看進去的燈牆
    for (const [i0, i1, j, z, jo] of [[1.6, 5.6, 7.5, 56, DJ], [9.4, 13.4, 7.5, 56, DJ], [5.7, 9.3, 7.5, 72, DJ], [4.9, 10.1, 4.1, 100, 0]]) { JOFF = jo; for (let i = i0; i <= i1; i += .35) { const [u, v] = at(i, j, z); X.save(); X.globalAlpha = .6; P(X, u, v - 4, '#ffe08a'); X.restore(); } }
    JOFF = 0;
    faceF(X, 2.9, 3.9, 2.21, 42, 48, '#ff9a5c'); nightLamp(X, 3.4, 2.2, 45, 5, '#ff8a4c');      // 太歲：後殿二樓虎邊的窗
    faceF(X, 11.1, 12.1, 2.21, 42, 48, '#e8f4ff'); nightLamp(X, 11.6, 2.2, 45, 5, '#dff0ff');   // 文昌：後殿二樓龍邊的窗
    latticeDoor(X, 6.9, 1.2, 5.5, 9, 34); latticeDoor(X, 5.2, 1, 5.5, 9, 28); latticeDoor(X, 8.8, 1, 5.5, 9, 28); { const [u, v] = at(7.5, 5.5, 26); glow(X, u, v, 9, '#fff3c8'); }   // 光明燈：正殿（最亮）
    { const [u, v] = at(14.4, 1.4, 30); glow(X, u, v, 3, '#dff0ff'); }   // 文昌：敬字亭
    JOFF = DJ; { const [u, v] = at(-.6, 11.2, 28); [[-5, 0], [-1, 2], [4, -1]].forEach(([a, b]) => P(X, u + a, v - 3 + b, '#ffb4c2')); glow(X, u, v - 4, 7, '#ff9aae'); }   // 月老：姻緣樹的小紅牌
    JOFF = DJ; { const [u, v] = at(13.4, 11.85, 8); glow(X, u, v, 7, '#ffc94a'); faceF(X, 13.15, 13.65, 11.81, 0, 12, '#ffd970'); }   // 財神：福德祠
    IOFF = 0; JB = 0; JOFF = 0; for (let j = BLOCK[3] + .8; j < BJ - .6; j += 1.4) [12.2, 14.8].forEach(a => { const [u, v] = at(a, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    for (let k = 0; k < 3; k++) for (let q = 0; q < 10; q++) { const [u, v] = at(12.8 + k * .7, 27.6, -16); X.save(); X.globalAlpha = .4; if (q % 2 === 0) P(X, u, v + 4 + q, '#ffcf7a'); X.restore(); }
    IOFF = 0; JB = 0; JOFF = 0; if (exL) exL(X);
  };
}); }
// 天海漸層（第四輪補：色帶一條一條太明顯）→ 色標之間用 4×4 Bayer 抖色，一列一列慢慢換
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function ditherBands(x, W, H, stops, dots) {
  const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
  for (let b = 0; b < H; b++) { let k = 0; while (k + 1 < stops.length && b >= stops[k + 1][0]) k++; const a0 = stops[k], a1 = stops[k + 1] || a0, t = a1 === a0 ? 0 : (b - a0[0]) / (a1[0] - a0[0]);
    for (let a = 0; a < W; a++) { let c = (t * 16 > BAYER[(b % 4) * 4 + (a % 4)] + .5) ? a1[1] : a0[1]; if (dots) { const d = dots(a, b); if (d) c = d; } P(x, a, b, c); } }
}
function skySea(x, W, H) { if (SKIP_BG) return; ditherBands(x, W, H, [[0, '#a6d4e6'], [70, '#c4e6ee'], [104, '#e4f4f2'], [112, '#9fe2d8'], [150, '#5cc4d4'], [300, '#3aa8c4'], [H, '#2a8fb4']], (a, b) => b > 116 && hash(a, b) > .997 ? '#bdf0e8' : null); }
function nightSky(x, W, H) { ditherBands(x, W, H, [[0, '#191f3b'], [100, '#2d3a64'], [112, '#22406c'], [200, '#183460'], [H, '#11264a']], (a, b) => b < 104 && hash(a, b) > .996 ? (hash(b, a) > .5 ? '#e8ecf8' : '#9fb0d8') : (b > 116 && hash(a, b) > .997 ? '#34588a' : null)); }
