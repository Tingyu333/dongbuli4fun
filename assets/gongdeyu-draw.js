// 功德嶼的畫圖程式（tools/gongdeyu/build.sh 產生的，不要直接改這份；改 tools/gongdeyu/src/）
(function () {
"use strict";
// ===== 小工具（跟 style-mockup.html 同一套：硬邊、整數座標）=====
const TAU = Math.PI * 2;
function make(id) { const c = typeof id === 'string' ? document.getElementById(id) : id, x = c.getContext('2d'); x.imageSmoothingEnabled = false; return { c, x, W: c.width, H: c.height }; }
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function P(x, a, b, col) { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
function R(x, a, b, w, h, col) { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }
function circ(x, cx, cy, r, col) { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + r * .6) P(x, cx + xx, cy + yy, col); }
function poly(x, pts, col) {
  const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys)), x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs));
  x.fillStyle = col;
  for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++) {
    const px = X + .5, py = y + .5; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside; }
    if (inside) x.fillRect(X, y, 1, 1);
  }
}
const K = {
  g1: '#97ad6f', g2: '#86a061', g3: '#a6bb7c', g4: '#738d51', sand: '#e6d3a3', sand2: '#d8c18b', sand3: '#efe0b8',
  sea: '#6b97a6', sea2: '#7ea9b5', shallow: '#9cc5c8', foam: '#e3efed', deep: '#4f7d8f',
  leaf1: '#5d7c43', leaf2: '#4a6634', leaf3: '#7a9a55', leafHi: '#9cb96f', trunk: '#6e4528',
  roof: '#b33a2f', roofHi: '#cf5a46', roofLo: '#8f2c23', roofLine: '#7a241d',
  wall: '#efe4cf', wall2: '#d9c9aa', wall3: '#c2ae8b', door: '#5e3c22', win: '#f6cd72', frame: '#6e4528',
  conc: '#c4beb3', conc2: '#aea79b', conc3: '#d6d1c7', stone: '#a39b8e', stone2: '#8b8377', stone3: '#bdb6aa',
  wood: '#9a6a40', wood2: '#7c5230', wood3: '#b07f50', post: '#5e3c22',
  canvas: '#dcc9a0', canvasHi: '#ece0c1', canvasLo: '#bba77c', canvasLine: '#9c8a62',
  shingle: '#8a6440', shingleHi: '#a57a50', shingleLo: '#6c4c30', shingleLine: '#553a24',
  slate: '#76828c', slateHi: '#8f9ba5', slateLo: '#626d77', slateLine: '#4f5962',
  white: '#f3f1ec', white2: '#dedad1', white3: '#c9c4b9', glass: '#a8cdd6', glassHi: '#e2f1f3',
  pool: '#5fb3c4', poolHi: '#9fdce4', poolLo: '#3f93a6', fire: '#e8873a', fire2: '#f6cd72', fire3: '#c4462e',
  hedge: '#557a3e', hedge2: '#43652f', flowerA: '#f0b8b0', flowerB: '#f1d36b', flowerC: '#c9a0dc',
  shadow: 'rgba(30,40,30,.24)'
};

function lawn(x, W, H, seed = 0) { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const n = hash(a + seed, b); P(x, a, b, n > .9 ? K.g3 : n > .74 ? K.g2 : n < .05 ? K.g4 : K.g1); } }
function stones(x, pts) { pts.forEach(([a, b]) => { R(x, a, b, 6, 3, K.conc3); R(x, a, b + 2, 6, 1, K.conc2); P(x, a, b, '#e4e0d8'); }); }
function tree(x, a, b, r) {
  x.fillStyle = K.shadow; for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) x.fillRect(a + xx + 3, b + yy + 3, 1, 1);
  circ(x, a, b, r, K.leaf2); circ(x, a - 1, b - 1, r - 1, K.leaf1); circ(x, a - 2, b - 2, Math.max(1, r - 3), K.leaf3); P(x, a - r / 2, b - r / 2, K.leafHi); P(x, a - r / 2 + 1, b - r / 2, K.leafHi);
  for (let i = 0; i < r * 2; i++) { const t = hash(a + i, b) * TAU, rr = hash(b, a + i) * r; P(x, a + Math.cos(t) * rr, b + Math.sin(t) * rr, i % 2 ? K.leaf2 : K.leaf3); }
}
function shadowPoly(x, pts, dx, dy) { poly(x, pts.map(([a, b]) => [a + dx, b + dy]), K.shadow); }
// 四面坡（上亮、左亮、右暗、下暗），屋脊沿水平方向；line 是瓦片的橫線間距
function hipRoof(x, a, b, w, h, c, opts = {}) {
  const inset = Math.min(h / 2, opts.inset ?? h / 2), ry = b + h / 2;
  const ridgeL = a + inset, ridgeR = a + w - inset;
  shadowPoly(x, [[a, b], [a + w, b], [a + w, b + h], [a, b + h]], opts.sh || 4, opts.sh || 4);
  poly(x, [[a, b], [a + w, b], [ridgeR, ry], [ridgeL, ry]], c.hi);           // 上坡（迎光）
  poly(x, [[a, b + h], [a + w, b + h], [ridgeR, ry], [ridgeL, ry]], c.lo);   // 下坡
  poly(x, [[a, b], [ridgeL, ry], [a, b + h]], c.mid);                        // 左坡
  poly(x, [[a + w, b], [ridgeR, ry], [a + w, b + h]], c.lo);                  // 右坡
  // 瓦片橫線＋錯開的直縫
  for (let yy = b + 2; yy < b + h - 1; yy += c.step || 3) for (let xx = a + 1; xx < a + w - 1; xx++) {
    const dTop = yy - b, dBot = b + h - yy, dl = xx - a, dr = a + w - xx;
    if (dl > Math.min(dTop, dBot) + 1 && dr > Math.min(dTop, dBot) + 1 || true) { const px = x.getImageData(xx, yy, 1, 1).data; if (px[3]) P(x, xx, yy, c.line); }
  }
  for (let yy = b + 1; yy < b + h - 1; yy++) for (let xx = a + 1 + ((Math.floor((yy - b) / (c.step || 3)) % 2) * 2); xx < a + w - 1; xx += 4) if ((yy - b) % (c.step || 3)) P(x, xx, yy, c.seam || c.line);
  R(x, ridgeL, ry - 1, ridgeR - ridgeL, 2, c.ridge || c.line);
  // 四條斜脊
  const diag = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) P(x, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c.ridge || c.line); };
  diag(a, b, ridgeL, ry); diag(a, b + h, ridgeL, ry); diag(a + w, b, ridgeR, ry); diag(a + w, b + h, ridgeR, ry);
  // 外框
  R(x, a, b, w, 1, c.edge || c.line); R(x, a, b + h - 1, w, 1, c.edge || c.line); R(x, a, b, 1, h, c.edge || c.line); R(x, a + w - 1, b, 1, h, c.edge || c.line);
}
function ripple(x, a, b, w) { for (let i = -1; i <= w; i++) if ((i + a) % 2 === 0) P(x, a + i, b, 'rgba(227,239,237,.8)'); }
function planks(x, a, b, w, h, vertical = true, dark = false) {   // 木板：vertical 表示木板直的（棧橋往海裡伸）
  R(x, a + 2, b + 3, w, h, 'rgba(20,40,50,.28)');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = vertical ? i : j; let c = k % 4 === 3 ? K.wood2 : k % 4 === 0 ? K.wood3 : K.wood; if (dark) c = k % 4 === 3 ? '#5e3c22' : k % 4 === 0 ? '#8a5a34' : '#74492a'; if (hash(a + i, b + j) > .96) c = K.wood2; P(x, a + i, b + j, c); }
}
// ===== 功德嶼・正上方（2026-12-02 第二版：照台灣廟宇設計師的施工說明）=====
// 畫布 240 × 200、鏡頭固定、島中心 (142, 104)、主島海岸 x 0～18；廟坐北朝南（正面朝畫面下方），中軸 x = 142
// 龍邊＝畫面右、虎邊＝畫面左：鐘右鼓左、公獅右母獅左、金爐左前角、福德祠右前角
const SEA = { deep: '#2b93b8', sea: '#3fb0c9', sea2: '#5ec8d6', shallow: '#9ee6dc', foam: '#f4fcfa' };
const C = {   // 設計師給的色票（亮、本、暗）
  tile: ['#d4654a', '#b0432f', '#7e2a1f', '#6a2419'], gold: ['#f2c75a', '#d39a2e', '#9a6a1e', '#7d5517'], ridge: ['#f1ece2', '#d8cfc0', '#a89e8e'],
  green: ['#6fb58a', '#3f8a63', '#2a5e45'], blue: ['#5aa0c8', '#2f6f9a', '#1f4a6a'], yellow: ['#f8e08e', '#f4d36b', '#c9a43f'],
  red: ['#d0503d', '#b8372a', '#86261c'], nail: ['#f3d482', '#e8c062', '#b38d3a'], stone: ['#e4ddd0', '#c9c0b1', '#a39a8b', '#b2a998'],
  qing: ['#8e959a', '#6b7378', '#474e53'], bronze: ['#c9a24a', '#9a7a33', '#6a5222'], brick: ['#c8724f', '#a85538', '#7a3a26'], coral: ['#cfc6b0', '#b3a990', '#8a8170'],
  shu: '#b33a2f', sh: 'rgba(30,40,30,.24)', smoke: 'rgba(240,236,228,.7)'
};
let CX = 142, CY = 104; const AX = 142;
// 2026-12-02「都改」：正上方也照善信的比例，島比廟大一圈、四周種樹。畫布 380 × 320，島中心 (196, 170)；廟照舊的座標畫，用 translate(54, 66) 搬過去
const NCX = 196, NCY = 170, TDX = 54, TDY = 66;
let EMBED = false;   // 2026-12-02：放進小島（xiaodao.html）的海上用：深海透明、不畫左邊的主島和往西的橋（橋由小島那邊接），EMBED 會變成 { x, y, stone } 橋轉角
const JIAN = [C.blue[1], C.yellow[1], C.green[1], C.red[1]];   // 剪黏四色

// ---- 地形 ----
// 島：橢圓＋一點起伏；flat 是最後一階的石堤（y 大於它就是海）
function ground(x, W, H, o) {
  const { hw, hh, seed = 0, flat = 0 } = o;
  const rawD = (a, b) => { const ang = Math.atan2(b - CY, a - CX), k = 1 + Math.sin(ang * 3 + seed) * .035 + Math.sin(ang * 7 + seed * 2) * .02; return Math.hypot((a - CX) / hw, (b - CY) / hh) / k; };
  const inIsle = (a, b) => flat && b >= flat ? 9 : rawD(a, b);
  for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
    const n = hash(a + seed, b), sl = 18 + Math.round(Math.sin((b + seed) / 11) * 2 + Math.sin((b + seed) / 4));
    const d = inIsle(a, b), edge = (1 - d) * Math.min(hw, hh);   // 離海岸幾顆（島裡面是正的）
    let c;
    if (EMBED && a < sl) c = null;
    else if (a < sl - 9) c = n > .9 ? K.g3 : n > .74 ? K.g2 : n < .05 ? K.g4 : K.g1;
    else if (a < sl) { c = n > .85 ? K.sand2 : n < .08 ? K.sand3 : K.sand; if (a < sl - 7 && (a + b) % 2) c = K.g2; }
    else if (d < 1 && edge > 6) c = n > .9 ? K.g3 : n > .74 ? K.g2 : n < .05 ? K.g4 : K.g1;
    else if (d < 1) { c = n > .85 ? K.sand2 : n < .08 ? K.sand3 : K.sand; if (edge > 5 && (a + b) % 2) c = K.g2; }
    else {
      const R0 = Math.min(hw, hh), dd = flat && b >= flat ? Math.max((rawD(a, b) - 1) * R0, b - flat) : (d - 1) * R0, t = EMBED ? dd : Math.min(a - sl, dd), dith = lim => t < lim || (t < lim + 3 && (a + b) % 2 === 0);
      c = t < 1.6 && n > .2 ? SEA.foam : dith(4) ? SEA.shallow : dith(11) ? SEA.sea2 : dith(26) ? SEA.sea : SEA.deep;
      if (EMBED && c === SEA.deep) c = null;   // 放進小島的海上時，深海那層不畫（透明，露出小島的海）
      if (c && n > .997) c = '#9ee6dc';
    }
    if (c) P(x, a, b, c);
  }
  return inIsle;
}
// 咕咾石護岸：島南半邊的岸，貼著沙灘畫一圈有小孔的灰米色石頭
function coralShore(x, inIsle, from, to) {
  for (let b = from; b < to; b++) for (let a = 20; a < 236; a++) {
    const d = inIsle(a, b); if (d < .9 || d >= 1) continue;
    const n = hash(a * 7, b * 3); P(x, a, b, n < .12 ? C.coral[2] : n > .8 ? C.coral[0] : C.coral[1]);
  }
}
// 白石鋪面（廟埕、天井），每 g 顆一條縫
function paving(x, a, b, w, h, g = 6, bright = false) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const seam = (i % g === 0) || (j % g === 0); P(x, a + i, b + j, seam ? C.stone[3] : bright ? '#efe9de' : (hash(a + i, b + j) > .9 ? C.stone[0] : '#ddd5c7')); }
}
function stonePath(x, pts, w = 3) { pts.forEach(([a0, b0, a1, b1]) => { for (let b = Math.min(b0, b1); b <= Math.max(b0, b1) + w - 1; b++) for (let a = Math.min(a0, a1); a <= Math.max(a0, a1) + w - 1; a++) P(x, a, b, (a + b * 3) % 7 === 0 ? C.stone[3] : hash(a, b) > .85 ? C.stone[0] : '#d6cfc2'); }); }
// 木棧橋（前三階）／石欄杆橋（活菩薩）
function woodBridge(x, x0, x1, y) { planks(x, x0, y - 3, x1 - x0, 7, true); for (let a = x0 + 2; a < x1; a += 8) { R(x, a, y - 5, 2, 2, K.post); R(x, a, y + 4, 2, 2, K.post); ripple(x, a - 1, y + 7, 3); } for (let a = x0; a < x1; a++) { P(x, a, y - 4, '#d9cba5'); P(x, a, y + 4, '#c9b48a'); } }
function stoneBridgeV(x, x0, y0, y1) {   // 直的石橋（從石階往南）
  R(x, x0 + 2, y0 + 2, 12, y1 - y0, 'rgba(20,40,50,.28)');
  for (let b = y0; b < y1; b++) { R(x, x0, b, 12, 1, hash(x0, b) > .85 ? C.stone[0] : '#ddd5c7'); P(x, x0 - 1, b, C.stone[0]); P(x, x0 + 12, b, C.stone[2]); if ((b - y0) % 6 === 0) { R(x, x0 - 2, b, 2, 2, C.stone[0]); R(x, x0 + 12, b, 2, 2, C.stone[2]); } }
  for (let b = y0 + 4; b < y1; b += 12) ripple(x, x0 + 15, b, 3);
}
function stoneBridge(x, x0, x1, y) {
  R(x, x0 + 2, y - 2, x1 - x0, 9, 'rgba(20,40,50,.28)');
  for (let a = x0; a < x1; a++) { R(x, a, y - 3, 1, 6, hash(a, y) > .85 ? C.stone[0] : '#ddd5c7'); P(x, a, y - 4, C.stone[0]); P(x, a, y + 3, C.stone[2]); if ((a - x0) % 6 === 0) { R(x, a, y - 5, 2, 2, C.stone[0]); R(x, a, y + 3, 2, 2, C.stone[2]); } }
  for (let a = x0 + 4; a < x1; a += 12) ripple(x, a, y + 7, 3);
}

// ---- 樹 ----
function banyan(x, a, b, rx, ry) {   // 老榕：大、深綠、垂幾條氣根
  x.fillStyle = K.shadow; for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) if ((xx / rx) ** 2 + (yy / ry) ** 2 <= 1) x.fillRect(a + xx + 4, b + yy + 4, 1, 1);
  for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx / rx) ** 2 + (yy / ry) ** 2; if (e > 1 + (hash(a + xx, b + yy) - .5) * .25) continue; const lit = (xx + yy) / (rx + ry), n = hash(a + xx * 3, b + yy * 5); P(x, a + xx, b + yy, lit < -.45 && n > .4 ? '#7a9a55' : lit < -.1 ? (n > .7 ? '#5d7c43' : '#4f6f3a') : (n > .75 ? '#4a6634' : '#3f5a2d')); }
  for (let i = 0; i < 12; i++) { const t = hash(a, i) * TAU, rr = hash(i, b) * .7; const u = a + Math.cos(t) * rx * rr, v = b + Math.sin(t) * ry * rr; circ(x, u, v, 2, hash(i, i) > .5 ? '#5d7c43' : '#466432'); P(x, u - 1, v - 1, '#7a9a55'); }
}
function juniper(x, a, b) { circ(x, a + 2, b + 3, 3, K.shadow); circ(x, a, b, 3, '#3d5f3a'); circ(x, a - 1, b - 1, 2, '#4e7347'); P(x, a - 1, b - 2, '#6f9564'); }   // 龍柏
function frangipani(x, a, b) { tree(x, a, b, 5); [[-2, -2], [1, -3], [2, 0], [-1, 1], [-3, 0]].forEach(([u, v]) => { P(x, a + u, b + v, '#fbf6ea'); P(x, a + u + 1, b + v, '#f4d36b'); }); }   // 雞蛋花：白花黃心
function forest(x, pts) { pts.forEach(([a, b, r]) => banyan(x, a, b, r, Math.round(r * .8))); }

// ---- 屋頂 ----
// 歇山頂（正上方）：a,b 左上、w 寬、h 屋頂高（不含立面）；opts.col 瓦色（三階＋瓦溝）、sh 影子長、yan 燕尾
function xieshan(x, a, b, w, h, o = {}) {
  const col = o.col || C.tile, sh = o.sh ?? 5, ins = Math.round(Math.max(h * .38, w * .2)), ry = b + Math.floor(h / 2) - 1;
  if (sh) R(x, a + sh, b + sh, w, h + (o.face || 4), C.sh);
  // 瓦：北坡亮、南坡本色、西端亮、東端暗；筒瓦每 2 顆一壠
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = a + i, v = b + j, top = j <= ry - b, tt = top ? j / Math.max(1, ry - b) : (h - 1 - j) / Math.max(1, h - 1 - (ry - b));
    let face = top ? 'n' : 's'; if (i < ins * tt) face = 'w'; if (w - 1 - i < ins * tt) face = 'e';
    const base = face === 'n' || face === 'w' ? col[0] : face === 's' ? col[1] : col[2];
    const groove = face === 'n' || face === 's' ? (i % 2 === 1) : (j % 2 === 1);
    P(x, u, v, groove ? (face === 'e' ? col[3] : face === 's' ? col[2] : col[1]) : base);
  }
  for (let i = 0; i < w; i += 2) { P(x, a + i, b + h - 1, col[0]); P(x, a + i, b, col[0]); }   // 瓦當
  // 戧脊：從正脊兩端斜到四個角，角尖往外翹 2 顆、點 1 顆剪黏
  const rl = a + ins, rr = a + w - 1 - ins;
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) P(x, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); };
  [[a, b, -1, -1], [a + w - 1, b, 1, -1], [a, b + h - 1, -1, 1], [a + w - 1, b + h - 1, 1, 1]].forEach(([u, v, sx, sy]) => { const ex = sx < 0 ? rl : rr; line(u, v, ex, ry + (sy < 0 ? -1 : 1), C.ridge[1]); P(x, u + sx, v + sy, C.ridge[0]); P(x, u + sx * 2, v + sy * 2, C.ridge[0]); });
  // 正脊：3 顆高，中間那排輪流點剪黏四色
  for (let i = rl; i <= rr; i++) { P(x, i, ry - 1, C.ridge[0]); P(x, i, ry, (i - rl) % 3 === 1 ? JIAN[Math.floor((i - rl) / 3) % 4] : C.ridge[1]); P(x, i, ry + 1, C.ridge[2]); }
  if (o.yan !== false) yanwei(x, rl, rr, ry);
}
// 燕尾：正脊兩端各往外伸 4 顆、分兩岔（上岔斜上 3 顆、下岔 2 顆），尖端亮
function yanwei(x, rl, rr, ry) {
  [[rl, -1], [rr, 1]].forEach(([e, s]) => {
    for (let k = 1; k <= 2; k++) { P(x, e + s * k, ry - 1, C.ridge[0]); P(x, e + s * k, ry, C.ridge[1]); P(x, e + s * k, ry + 1, C.ridge[2]); }
    P(x, e + s * 3, ry - 2, C.ridge[1]); P(x, e + s * 4, ry - 3, C.ridge[0]); P(x, e + s * 3, ry - 1, C.ridge[2]);
    P(x, e + s * 3, ry + 1, C.ridge[2]); P(x, e + s * 4, ry + 2, C.ridge[1]);
  });
}
// 立面（朝畫面下方露出的牆）：白石牆、朱紅門、龍柱
function facade(x, a, b, w, h, doors, o = {}) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x, a + i, b + j, j === 0 ? C.stone[2] : (i % 5 === 0 ? C.stone[2] : C.stone[1]));
  R(x, a, b, w, 1, 'rgba(60,40,30,.35)');
  doors.forEach(([u, dw]) => { R(x, u, b + 1, dw, h - 1, C.red[1]); R(x, u, b + 1, dw, 1, C.red[2]); for (let i = 1; i < dw; i += 2) P(x, u + i, b + 2, C.nail[1]); });
  (o.pillars || []).forEach(u => { R(x, u, b, 2, h, C.qing[1]); for (let j = 0; j < h; j += 2) P(x, u + (j / 2) % 2, b + j, C.qing[0]); });
}
// 硬山兩坡（土地公祠、福德祠）：正脊橫的、燕尾
function yingshan(x, a, b, w, h, o = {}) {
  const ry = b + Math.floor(h / 2) - 1; if (o.sh !== 0) R(x, a + 3, b + 3, w, h + 3, C.sh);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const top = j < ry - b; P(x, a + i, b + j, i % 2 ? (top ? C.tile[1] : C.tile[2]) : (top ? C.tile[0] : C.tile[1])); }
  for (let i = 0; i < w; i += 2) P(x, a + i, b + h - 1, C.tile[0]);
  for (let i = a; i < a + w; i++) { P(x, i, ry - 1, C.ridge[0]); P(x, i, ry, (i - a) % 3 === 1 ? JIAN[(i - a) % 4] : C.ridge[1]); P(x, i, ry + 1, C.ridge[2]); }
  yanwei(x, a, a + w - 1, ry);
  if (o.pearl) { R(x, a + w / 2 - 1, ry - 2, 2, 2, C.nail[1]); P(x, a + w / 2 - 1, ry - 2, C.nail[0]); }
}
// 捲棚（拜亭）：脊是圓的、沒有燕尾
function juanpeng(x, a, b, w, h, col) {
  R(x, a + 3, b + 3, w, h, C.sh);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const mid = Math.abs(j - (h - 1) / 2) < 1; P(x, a + i, b + j, mid ? col[0] : i % 2 ? col[2] : (j < h / 2 ? col[0] : col[1])); }
  R(x, a, b + h, 1, 2, C.red[1]); R(x, a + w - 1, b + h, 1, 2, C.red[1]); R(x, a + 3, b + h, 1, 2, C.red[1]); R(x, a + w - 4, b + h, 1, 2, C.red[1]);
}
// 護室：兩坡、脊南北向、不做燕尾、兩端收成圓弧馬背
function wing(x, a, b, w, h) {
  R(x, a + 4, b + 4, w, h, C.sh);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const west = i < w / 2; P(x, a + i, b + j, j % 2 ? (west ? C.tile[1] : C.tile[2]) : (west ? C.tile[0] : C.tile[1])); }
  const rx = a + Math.floor(w / 2) - 1; for (let j = 1; j < h - 1; j++) { P(x, rx, b + j, C.ridge[1]); P(x, rx + 1, b + j, C.ridge[2]); }
  [b, b + h - 1].forEach(v => { P(x, rx, v, C.ridge[0]); P(x, rx + 1, v, C.ridge[1]); P(x, rx - 1, v, C.ridge[1]); P(x, rx + 2, v, C.ridge[2]); });   // 馬背
}

// ---- 脊上的剪黏（立起來畫）----
function pagoda(x, a, b) { const ws = [5, 5, 4, 4, 3, 3, 3], cs = [C.yellow, C.blue, C.green, C.yellow, C.blue, C.green, C.yellow]; for (let k = 0; k < 7; k++) { const w = ws[k], u = a + Math.floor((5 - w) / 2); R(x, u, b - k, w, 1, cs[k][1]); P(x, u, b - k, cs[k][0]); } P(x, a + 2, b - 7, C.nail[1]); P(x, a + 2, b - 8, C.nail[0]); }
function dragon(x, a, b, len, dir) {   // dir 1：頭朝右；-1：頭朝左。S 形身體、黃肚子、頭 3×3、紅鬚
  for (let i = 0; i < len - 3; i++) { const u = dir > 0 ? a + i : a + len - 1 - i, v = b + Math.round(Math.sin(i / 2.2) * 1.2); P(x, u, v, C.green[1]); P(x, u, v - 1, C.green[0]); P(x, u, v + 1, C.yellow[1]); }
  const hx = dir > 0 ? a + len - 3 : a; R(x, hx, b - 2, 3, 3, C.green[1]); P(x, hx + (dir > 0 ? 0 : 2), b - 2, C.green[0]); P(x, hx + (dir > 0 ? 2 : 0), b, C.red[1]); P(x, hx + 1, b - 1, C.yellow[0]);
}
function flamePearl(x, a, b) { R(x, a, b, 3, 3, C.brick[0]); P(x, a + 1, b + 1, C.yellow[0]); P(x, a + 1, b - 1, '#e8873a'); P(x, a, b - 2, '#f6cd72'); P(x, a + 2, b - 2, '#e8873a'); }
function threeImmortals(x, a, b) { [[C.red, 0], [C.green, 4], [C.yellow, 8]].forEach(([c, o], k) => { R(x, a + o, b, 2, 4, c[1]); P(x, a + o, b, '#f0d2b4'); P(x, a + o + 1, b, '#f0d2b4'); P(x, a + o, b + 1, c[0]); if (k === 2) P(x, a + o + 1, b + 2, '#ffffff'); }); }
function gourd(x, a, b) { R(x, a, b, 3, 3, C.nail[1]); P(x, a + 1, b - 1, C.nail[1]); P(x, a + 1, b - 2, C.nail[0]); P(x, a, b, C.nail[0]); P(x, a + 2, b + 2, C.nail[2]); }

// ---- 立起來畫的東西 ----
function tiangongLu(x, a, b, big = true) {   // 天公爐：青銅三足鼎、雙耳、煙
  const w = big ? 8 : 6, h = big ? 5 : 4;
  R(x, a + 2, b + 1, w, 2, C.sh);
  [1, Math.floor(w / 2), w - 2].forEach(u => R(x, a + u, b - 1, 1, 2, C.bronze[2]));
  R(x, a, b - h - 1, w, h, C.bronze[1]); R(x, a, b - h - 1, w, 1, C.bronze[0]); R(x, a, b - h - 1, 1, h, C.bronze[0]); R(x, a + w - 1, b - h, 1, h, C.bronze[2]);
  R(x, a - 1, b - h - 3, 1, 2, C.bronze[1]); R(x, a + w, b - h - 3, 1, 2, C.bronze[2]); R(x, a + 1, b - h - 2, w - 2, 1, '#5a2a1e');
  for (let i = 0; i < (big ? 12 : 8); i++) { const u = a + w / 2 + Math.sin(i / 2) * 1.6 - (i > 6 ? 1 : 0), v = b - h - 3 - i; P(x, u, v, C.smoke); if (i % 3 === 0) P(x, u + 1, v, C.smoke); }
}
function goldFurnace(x, a, b, h = 14, w = 10) {   // 金爐：紅磚兩層、頂上小歇山、爐口
  for (let i = 0; i < h; i++) P(x, a + w + Math.round(i * .5), b - i + 2, C.sh); R(x, a + 1, b, w + 3, 2, C.sh);
  for (let j = 0; j < h - 4; j++) for (let i = 0; i < w; i++) P(x, a + i, b - j, (j % 3 === 0) ? C.brick[2] : ((i + (Math.floor(j / 3) % 2) * 2) % 4 === 0 ? C.brick[2] : i === 0 ? C.brick[0] : i === w - 1 ? C.brick[2] : C.brick[1]));
  R(x, a + Math.floor(w / 2) - 2, b - 5, 4, 3, '#4a2418'); P(x, a + Math.floor(w / 2) - 1, b - 3, '#ff8a3c');
  R(x, a - 1, b - h + 3, w + 2, 2, C.tile[1]); R(x, a - 1, b - h + 3, w + 2, 1, C.tile[0]); R(x, a + 1, b - h + 1, w - 2, 2, C.tile[0]); R(x, a + 2, b - h, w - 4, 1, C.ridge[1]);
}
function palacePost(x, a, b) {   // 宮燈柱：白石柱身、六角宮燈（紅框暖黃燈心）
  for (let i = 0; i < 6; i++) P(x, a + 2 + Math.round(i * .5), b - i + 1, C.sh);
  R(x, a, b - 5, 2, 6, C.stone[1]); P(x, a, b - 5, C.stone[0]); R(x, a - 1, b, 4, 1, C.stone[2]);
  R(x, a - 1, b - 9, 4, 4, C.red[1]); R(x, a, b - 8, 2, 2, '#f6cd72'); R(x, a - 1, b - 10, 4, 1, C.red[2]); P(x, a, b - 11, C.nail[1]);
}
function lion(x, a, b, male) {   // 石獅 4×5：青斗石，公獅腳邊繡球、母獅腳邊小獅
  R(x, a + 2, b + 2, 4, 4, C.sh); R(x, a, b, 4, 5, C.qing[1]); R(x, a, b, 4, 2, C.qing[2]); P(x, a, b, C.qing[0]); P(x, a + 1, b + 2, C.qing[0]); R(x, a, b + 4, 4, 1, C.stone[2]);
  if (male) { P(x, a + 3, b + 3, C.red[1]); } else { P(x, a, b + 3, C.qing[0]); }
}
// 鐘鼓樓：兩層重簷、頂上葫蘆，中段開窗：鐘樓看到銅鐘、鼓樓看到紅鼓
function bellDrum(x, a, b, bell, big = true) {
  const w = big ? 14 : 10, H = big ? 31 : 24, L = big ? 8 : 6, U = big ? 8 : 6;   // 下層牆高、上層（開放、看得到鐘鼓）高
  for (let i = 0; i < H; i++) P(x, a + w + Math.round(i * .5), b - i + 2, C.sh); R(x, a + 2, b + 1, w + 2, 3, C.sh);
  R(x, a - 1, b - 2, w + 2, 3, C.stone[1]); R(x, a - 1, b - 2, w + 2, 1, C.stone[0]);                                   // 石台
  R(x, a, b - 2 - L, w, L, C.stone[1]); R(x, a, b - 2 - L, 1, L, C.stone[0]); R(x, a + w - 1, b - 2 - L, 1, L, C.stone[2]);   // 一樓白石牆
  R(x, a + w / 2 - 2, b - 1 - L + 2, 4, L - 2, C.red[1]); P(x, a + w / 2 - 1, b - L + 2, C.nail[1]);
  const eave = (v, ew) => { const u = a + Math.round((w - ew) / 2); R(x, u, v, ew, 3, C.tile[1]); R(x, u, v, ew, 1, C.tile[0]); R(x, u, v + 2, ew, 1, C.tile[2]); for (let i = 0; i < ew; i += 2) P(x, u + i, v + 2, C.tile[0]); P(x, u - 1, v, C.ridge[0]); P(x, u - 2, v - 1, C.ridge[0]); P(x, u + ew, v, C.ridge[0]); P(x, u + ew + 1, v - 1, C.ridge[0]); };
  const top1 = b - 2 - L; eave(top1 - 3, w + 6);                                                                          // 下層簷（寬、翹角）
  const v0 = top1 - 3 - U; R(x, a + 1, v0, w - 2, U, '#3d2820');                                                          // 上層開放：暗的裡面
  [a + 1, a + 3, a + w - 4, a + w - 2].forEach(u => { R(x, u, v0, 1, U, C.red[1]); P(x, u, v0, C.red[0]); });             // 四根紅柱
  const m = a + w / 2;
  if (bell) { R(x, m - 1, v0, 2, 1, C.bronze[2]); R(x, m - 2, v0 + 1, 4, 1, C.bronze[0]); R(x, m - 2, v0 + 2, 4, U - 4, C.bronze[1]); P(x, m - 2, v0 + 2, C.bronze[0]); R(x, m - 3, v0 + U - 2, 6, 1, C.bronze[2]); }
  else { R(x, m - 3, v0 + 2, 6, U - 3, C.red[1]); R(x, m - 2, v0 + 3, 4, U - 5, '#e9dcc4'); P(x, m - 2, v0 + 3, '#ffffff'); R(x, m - 3, v0 + 2, 6, 1, C.nail[1]); }
  R(x, a - 1, v0 + U, w + 2, 1, C.red[2]);                                                                                 // 欄杆
  eave(v0 - 3, w + 4); R(x, a + 2, v0 - 5, w - 4, 2, C.tile[0]); R(x, a + 3, v0 - 6, w - 6, 1, C.ridge[1]);              // 上層簷
  R(x, m - 1, v0 - 9, 2, 3, C.nail[1]); P(x, m - 1, v0 - 9, C.nail[0]); P(x, m - 1, v0 - 10, C.nail[1]);                  // 葫蘆
}
// 牌樓：三間四柱、中間高、三段屋頂有燕尾、中間一塊匾（點兩顆金，不寫字）
function paifang(x, a, b, w) {
  const H = 16; for (let i = 0; i < H; i++) P(x, a + w + Math.round(i * .5), b - i + 1, C.sh); R(x, a + 2, b + 1, w, 2, C.sh);
  const cols = [0, Math.round(w * .3), Math.round(w * .7) - 2, w - 2]; cols.forEach((u, k) => { const h = k === 1 || k === 2 ? 12 : 9; R(x, a + u, b - h, 2, h, C.stone[1]); P(x, a + u, b - h, C.stone[0]); R(x, a + u - 1, b - 1, 4, 2, C.stone[2]); });
  const roofSeg = (u0, u1, v) => { R(x, u0 - 1, v, u1 - u0 + 2, 2, C.tile[1]); R(x, u0 - 1, v, u1 - u0 + 2, 1, C.tile[0]); for (let i = u0; i < u1; i++) P(x, i, v - 1, C.ridge[1]); P(x, u0 - 2, v - 2, C.ridge[0]); P(x, u0 - 3, v - 3, C.ridge[0]); P(x, u1 + 1, v - 2, C.ridge[0]); P(x, u1 + 2, v - 3, C.ridge[0]); };
  roofSeg(a, a + cols[1] + 2, b - 11); roofSeg(a + cols[2], a + w, b - 11); roofSeg(a + cols[1], a + cols[2] + 2, b - 15);
  R(x, a + cols[1] + 2, b - 12, cols[2] - cols[1] - 2, 1, C.stone[1]);
  const mx = a + Math.round(w / 2) - 3; R(x, mx, b - 11, 6, 3, C.nail[2]); R(x, mx + 1, b - 10, 4, 1, '#26324a'); P(x, mx + 1, b - 10, C.nail[0]); P(x, mx + 3, b - 10, C.nail[0]);
  R(x, a + Math.round(w / 2) - 1, b - 18, 2, 2, C.nail[1]);
}
function jingzi(x, a, b) {   // 敬字亭：六角三層小塔
  for (let i = 0; i < 14; i++) P(x, a + 7 + Math.round(i * .5), b - i + 1, C.sh);
  R(x, a, b - 4, 7, 5, C.brick[1]); R(x, a, b - 4, 1, 5, C.brick[0]); P(x, a + 3, b - 2, '#4a2418'); R(x, a - 1, b - 5, 9, 1, C.tile[1]);
  R(x, a + 1, b - 9, 5, 4, C.brick[1]); P(x, a + 3, b - 7, '#4a2418'); R(x, a, b - 10, 7, 1, C.tile[1]);
  R(x, a + 2, b - 13, 3, 3, C.brick[1]); R(x, a + 1, b - 14, 5, 1, C.tile[1]); P(x, a + 3, b - 15, C.nail[1]);
}
function censer(x, a, b) { R(x, a + 1, b + 1, 3, 3, C.sh); R(x, a, b, 3, 3, C.bronze[1]); P(x, a, b, C.bronze[0]); for (let i = 0; i < 5; i++) P(x, a + 1 + (i % 2), b - 1 - i, C.smoke); }
// 土地公祠／福德祠：硬山燕尾、脊中寶珠、立面朱門加對聯
function tudiShrine(x, a, b, w = 16, h = 9, f = 3, lanterns = false) {
  yingshan(x, a, b, w, h, { pearl: true });
  for (let i = 0; i < w; i++) for (let j = 0; j < f; j++) P(x, a + i, b + h + j, C.stone[1]);
  R(x, a, b + h, w, 1, 'rgba(60,40,30,.35)');
  const dw = Math.max(3, Math.round(w / 4)), dx = a + Math.round((w - dw) / 2); R(x, dx, b + h + 1, dw, f - 1, C.red[1]); P(x, dx - 2, b + h + 1, C.red[1]); P(x, dx + dw + 1, b + h + 1, C.red[1]); P(x, dx - 2, b + h + 2, C.nail[1]); P(x, dx + dw + 1, b + h + 2, C.nail[1]);
  if (lanterns) { R(x, a + 1, b + h, 2, 2, C.shu); R(x, a + w - 3, b + h, 2, 2, C.shu); }
}
function gull(x, a, b) { if (EMBED) return; P(x, a, b, '#f4fcfa'); P(x, a - 1, b - 1, '#f4fcfa'); P(x, a + 1, b - 1, '#f4fcfa'); P(x, a - 2, b, '#d9e3e6'); P(x, a + 2, b, '#d9e3e6'); }
function fog(x, hw, hh) {
  for (let b = 0; b < 200; b++) for (let a = 20; a < 240; a++) {
    const d = Math.hypot((a - CX) / (hw + 12), (b - CY) / (hh + 10)), n = hash(a * 3, b * 5), blob = Math.sin(a / 7 + b / 9) * .08 + Math.sin(a / 5 - b / 6) * .05;
    if (d < .85 + blob) { if (n < .85 || (a + b) % 2) P(x, a, b, d < .6 ? 'rgba(244,246,246,.9)' : 'rgba(244,246,246,.7)'); }
    else if (d < 1.1 + blob && (a + b) % 2 === 0 && n < .7) P(x, a, b, 'rgba(244,246,246,.45)');
  }
}
// 簷下五顆小燈（善信）：太歲、月老、光明、財神、文昌
const FIVE = [['taisui', '#ff8a4c'], ['yuelao', '#ff9aae'], ['guangming', '#fff3c8'], ['caishen', '#ffc94a'], ['wenchang', '#dff0ff']];

// ===== 四階 =====
const STAGES = [{ hw: 30, hh: 26 }, { hw: 30, hh: 26 }, { hw: 66, hh: 60 }, { hw: 92, hh: 86 }, { hw: 122, hh: 124 }];
const BOX = [null, [118, 78, 154, 112], [100, 60, 186, 128], [80, 38, 194, 150], [60, 12, 222, 186]];   // 廟（舊座標）佔的範圍，種樹要避開
const FRONT = [0, 107, 124, 146, 172];                                                                   // 廟最前面（舊座標的 y），參道從這裡往下
const westX = (s, y) => Math.round(NCX - s.hw * Math.sqrt(Math.max(0, 1 - ((y - NCY) / s.hh) ** 2)));
function gardenTD(x, s, lv, by, inIsle, flat) {
  const b = BOX[lv].map((v, k) => v + (k % 2 ? TDY : TDX)), fy = FRONT[lv] + TDY, out = [];
  const ok = (a, c) => !(inIsle(a, c) > .82 || (flat && c > flat - 18)) && !(a > b[0] - 8 && a < b[2] + 8 && c > b[1] - 8 && c < b[3] + 8) && !(Math.abs(a - NCX) < 14 && c > fy - 4) && !(Math.abs(c - by) < 10 && a < NCX + 8) && !out.some(([p, q]) => Math.hypot(a - p, c - q) < 9);
  for (let g = 0; g < 400 && out.length < Math.round(s.hw * s.hh / 110); g++) {   // 第四輪：先撒叢心，每叢 3～5 棵（審稿：平均撒像種苗圃）
    const ca = Math.round(NCX + (hash(g, lv * 13) * 2 - 1) * s.hw), cc = Math.round(NCY + (hash(lv * 13, g) * 2 - 1) * s.hh), n = 3 + Math.floor(hash(g, g + lv) * 3);
    for (let k = 0; k < n * 3; k++) { const a = Math.round(ca + (hash(k, g * 7 + lv) - .5) * 26), c = Math.round(cc + (hash(g * 7 + lv, k) - .5) * 22); if (ok(a, c)) out.push([a, c]); if (out.filter(([p, q]) => Math.hypot(p - ca, q - cc) < 20).length >= n) break; }
  }
  out.sort((p, q) => p[1] - q[1]).forEach(([a, c], k) => { const t = k % 5; if (t === 1) juniper(x, a, c); else if (t === 2) frangipani(x, a, c); else if (t === 4 && lv > 1) banyan(x, a, c, 8, 6); else tree(x, a, c, 5); });
}
function base(id, lv) {
  const { x, W, H } = make(id), s = STAGES[lv];
  CX = NCX; CY = NCY;
  const flat = lv === 4 ? NCY + Math.round(s.hh * .8) : 0;
  const inIsle = ground(x, W, H, { ...s, seed: lv * 5, flat });
  if (!EMBED) { tree(x, 8, 24, 6); tree(x, 10, 240, 5); }
  if (lv === 0) return { x, s, inIsle };
  const by = lv === 4 ? flat - 5 : Math.round(NCY + s.hh * .62), wx = westX(s, by), fy = FRONT[lv] + TDY;
  if (lv === 3) coralShore(x, inIsle, NCY + 30, NCY + s.hh + 2);
  if (lv === 4) {   // 石堤＋石欄杆在島的前緣，中軸石階下海；參道兩邊宮燈柱
    for (let j = flat - 10; j < flat; j++) for (let i = NCX - s.hw; i < NCX + s.hw; i++) { if (inIsle(i, flat - 11) > 1.02 && inIsle(i, j) > 1.02) continue; const n = hash(i, j); P(x, i, j, j === flat - 10 ? C.stone[0] : j > flat - 3 ? C.stone[2] : ((i + (j % 4 < 2 ? 0 : 3)) % 6 === 0 || j % 4 === 0 ? C.stone[3] : n > .85 ? C.stone[0] : C.stone[1])); }
    for (let k = 0; k < 4; k++) R(x, NCX - 8, flat + k * 2, 16, 2, k % 2 ? C.stone[1] : C.stone[0]);
    for (let j = flat - 30; j < flat; j++) for (let i = NCX - s.hw - 4; i < NCX + s.hw + 4; i++) { const r = inIsle(i, j); if (r > .955 && r < 1.035 && inIsle(i, flat - 11) > .9) P(x, i, j, r > 1.01 ? C.stone[2] : r > .985 ? C.stone[1] : C.stone[0]); }   // 第四輪：石堤兩端沿著岸收回去（不再一刀切）
    const yb = flat + 20;   // 2026-12-02 使用者：廟正門的路接到橋上 → 石階下去直接上橋，橋往南再轉西接主島
    stoneBridgeV(x, NCX - 6, flat + 7, yb + 4); if (EMBED) EMBED = { x: NCX, y: yb, stone: true }; else stoneBridge(x, 18, NCX + 6, yb);
    stonePath(x, [[NCX - 5, fy, NCX - 5, flat - 10]], 10);
  } else {
    let sy = NCY; while (inIsle(NCX, sy + 1) < 1) sy++;   // 島的南岸
    const yb = sy + 14;
    if (lv === 3) { stoneBridgeV(x, NCX - 6, sy - 3, yb + 4); if (EMBED) EMBED = { x: NCX, y: yb, stone: true }; else stoneBridge(x, 18, NCX + 6, yb); }   // 第六輪：大護法跟 2.5D 一樣是石橋
    else { planks(x, NCX - 3, sy - 3, 8, yb - sy + 6, false); for (let b = sy + 2; b < yb; b += 6) { R(x, NCX - 5, b, 2, 2, K.post); R(x, NCX + 5, b, 2, 2, K.post); ripple(x, NCX + 7, b + 2, 3); }
    for (let b = sy - 3; b < yb; b++) { P(x, NCX - 4, b, '#d9cba5'); P(x, NCX + 5, b, '#c9b48a'); }
    if (EMBED) EMBED = { x: NCX, y: yb, stone: false }; else woodBridge(x, 18, NCX + 5, yb); }
    stonePath(x, [[NCX - 1, fy, NCX - 1, sy - 2]], 3);
  }
  gardenTD(x, s, lv, by, inIsle, flat);
  if (lv === 4) for (let v = fy + 8; v < flat - 12; v += 10) { palacePost(x, NCX - 11, v); palacePost(x, NCX + 10, v); }
  CX = 142; CY = 104; x.save(); x.translate(TDX, TDY);
  return { x, s, inIsle, flat };
}
function draw0(id) { const { x, s } = base(id, 0); fog(x, s.hw, s.hh); CX = 142; CY = 104; gull(x, 120, 110); gull(x, 130, 106); gull(x, 300, 260); }
function draw1(id) {   // 善信：老榕下的土地公祠
  const { x, s } = base(id, 1);
  banyan(x, 131, 89, 10, 8);
  tudiShrine(x, 134, 92, 16, 9, 3);
  FIVE.forEach(([, c], i) => { R(x, 135 + i * 3, 101, 2, 2, C.red[1]); P(x, 135 + i * 3, 102, C.nail[1]); });
  censer(x, 141, 106); goldFurnace(x, 124, 104, 7, 4);
  x.restore(); gull(x, 90, 70); gull(x, 330, 280);
}
function draw2(id) {   // 功德主：單殿小廟
  const { x, s } = base(id, 2), by = 160;
  banyan(x, 112, 84, 11, 9); juniper(x, 124, 72); juniper(x, 160, 72); frangipani(x, 174, 92);
  paving(x, 120, 108, 44, 16, 6);
  xieshan(x, 124, 78, 36, 18, { sh: 5 }); facade(x, 124, 96, 36, 4, [[139, 6], [130, 3], [151, 3]], { pillars: [136, 146] });
  gourd(x, 141, 83); dragon(x, 131, 86, 7, 1); dragon(x, 146, 86, 7, -1);
  juanpeng(x, 135, 100, 14, 6, C.tile);
  lion(x, 129, 107, false); lion(x, 152, 107, true);
  tiangongLu(x, 139, 117, false);
  goldFurnace(x, 108, 118, 10, 6); tudiShrine(x, 166, 110, 12, 7, 3, true);
  [[136, 129], [148, 129]].forEach(([a, b]) => palacePost(x, a, b));
  x.restore();
}
function draw3(id) {   // 大護法：三川殿＋正殿、鐘鼓樓
  const { x, s } = base(id, 3), by = 160;
  forest(x, [[118, 52, 8], [142, 48, 9], [166, 52, 8]]);
  banyan(x, 92, 120, 11, 9); tree(x, 90, 88, 6);
  paving(x, 110, 124, 64, 22, 6); for (let j = 124; j < 146; j++) for (let i = 138; i < 147; i++) if ((i - 138) % 6 && (j - 124) % 6) P(x, i, j, '#efe9de');
  paving(x, 118, 88, 48, 16, 6, true);   // 中庭
  wing(x, 110, 66, 8, 38); wing(x, 166, 66, 8, 38);
  xieshan(x, 116, 62, 52, 22, { sh: 6 }); facade(x, 116, 84, 52, 4, [[138, 8], [126, 5], [153, 5]], { pillars: [134, 148] });
  pagoda(x, 140, 70); dragon(x, 127, 71, 10, 1); dragon(x, 147, 71, 10, -1);
  juanpeng(x, 134, 88, 16, 6, C.tile);
  // 三川殿：三川脊（中段抬高 2 顆）
  xieshan(x, 114, 104, 18, 14, { sh: 6 }); xieshan(x, 152, 104, 18, 14, { sh: 6 }); xieshan(x, 130, 102, 24, 14, { sh: 6 });
  facade(x, 114, 118, 56, 4, [[138, 8], [129, 5], [150, 5], [118, 4], [162, 4]], { pillars: [135, 147] });
  flamePearl(x, 141, 105); dragon(x, 132, 108, 8, 1); dragon(x, 145, 108, 8, -1);
  bellDrum(x, 98, 104, false, false); bellDrum(x, 176, 104, true, false);
  lion(x, 131, 124, false); lion(x, 150, 124, true);
  tiangongLu(x, 138, 136, true);
  goldFurnace(x, 112, 142, 11, 7); tudiShrine(x, 160, 132, 12, 7, 3, true);
  [[112, 128], [172, 128], [112, 136], [172, 140], [124, 145], [160, 145]].forEach(([a, b]) => palacePost(x, a, b));
  x.restore();
}
function draw4(id, night = false) {   // 活菩薩：三進兩廊、回字形、牌樓、石堤
  const { x, s } = base(id, 4);
  // 庭園：後山林、老榕和石椅、姻緣樹、敬字亭、雞蛋花、放生池
  forest(x, [[104, 24, 8], [124, 21, 9], [142, 20, 9], [160, 21, 9], [180, 24, 8]]);
  banyan(x, 76, 130, 12, 10); R(x, 70, 144, 5, 2, C.stone[1]); R(x, 80, 144, 5, 2, C.stone[1]);
  tree(x, 78, 104, 6); [-4, -1, 2, 5].forEach((u, k) => { R(x, 78 + u, 104 + (k % 2), 1, 3, C.shu); P(x, 78 + u, 107 + (k % 2), '#f6f0e0'); });   // 姻緣樹：垂下來的紅布條＋白木牌
  frangipani(x, 206, 92); frangipani(x, 210, 116);
  for (let j = 134; j < 150; j++) for (let i = 198; i < 218; i++) { const d = ((i - 208) / 10) ** 2 + ((j - 142) / 8) ** 2; if (d < 1) P(x, i, j, d > .75 ? C.stone[1] : (i + j) % 2 ? '#3f9ab0' : '#4aa8bd'); }
  P(x, 205, 140, '#f08a3c'); P(x, 206, 140, '#f08a3c'); P(x, 211, 144, '#f08a3c');
  jingzi(x, 200, 58);
  // 廟埕（白石方格）＋中軸御路
  paving(x, 96, 134, 92, 36, 6); for (let j = 134; j < 170; j++) for (let i = 136; i < 149; i++) if ((i - 136) % 6 && (j - 134) % 6) P(x, i, j, '#f1ebe1');
  // 外圈：後殿、龍虎護室、三川殿；正殿台基和天井
  paving(x, 108, 52, 68, 58, 5, true);
  wing(x, 94, 50, 14, 62); wing(x, 176, 50, 14, 62);
  xieshan(x, 102, 32, 80, 16, { sh: 7 }); facade(x, 102, 48, 80, 4, [[138, 8], [116, 5], [163, 5]]);
  threeImmortals(x, 137, 36);
  for (let j = 58; j < 92; j++) for (let i = 114; i < 170; i++) P(x, i, j, (i === 114 || j === 58) ? C.stone[0] : (i === 169 || j === 91) ? C.stone[2] : C.stone[1]);   // 正殿台基
  // 正殿：重簷歇山、金黃琉璃（全島唯一）
  R(x, 116 + 9, 60 + 9, 52, 30, C.sh);
  xieshan(x, 116, 60, 52, 26, { col: C.gold, sh: 0, yan: false });
  R(x, 120, 62, 44, 1, '#3a2a18'); R(x, 120, 63, 44, 1, C.blue[1]); R(x, 120, 82, 44, 1, C.blue[1]); R(x, 120, 83, 44, 1, '#3a2a18'); R(x, 120, 62, 1, 22, C.blue[1]); R(x, 163, 62, 1, 22, C.blue[1]);
  xieshan(x, 121, 64, 42, 18, { col: C.gold, sh: 0 });
  facade(x, 116, 86, 52, 4, [[138, 8], [126, 5], [153, 5]], { pillars: [134, 148] });
  pagoda(x, 140, 70); dragon(x, 127, 71, 11, 1); dragon(x, 146, 71, 11, -1);
  juanpeng(x, 134, 92, 16, 8, C.gold);
  // 三川殿（五門）：三川脊中段抬 3 顆
  xieshan(x, 98, 110, 30, 16, { sh: 6 }); xieshan(x, 156, 110, 30, 16, { sh: 6 }); xieshan(x, 126, 107, 32, 16, { sh: 6 });
  facade(x, 98, 126, 88, 4, [[138, 8], [128, 6], [150, 6], [108, 4], [172, 4]], { pillars: [134, 148, 124, 158] });
  flamePearl(x, 141, 111); dragon(x, 131, 114, 9, 1); dragon(x, 145, 114, 9, -1);
  [[108, 116], [170, 116]].forEach(([u, v]) => { R(x, u, v, 2, 4, C.red[1]); P(x, u, v, '#f0d2b4'); P(x, u + 1, v, '#f0d2b4'); });   // 兩側段的仙人
  bellDrum(x, 88, 112, false, true); bellDrum(x, 182, 112, true, true);
  lion(x, 130, 131, false); lion(x, 150, 131, true);
  tiangongLu(x, 138, 146, true);
  goldFurnace(x, 100, 162, 14, 10); tudiShrine(x, 172, 150, 14, 8, 4, true);
  [138, 147, 156, 165].forEach(v => { palacePost(x, 98, v); palacePost(x, 185, v); });
  paifang(x, 122, 172, 40);
  x.restore();
  if (!night) { gull(x, 40, 150); gull(x, 340, 300); }
  return x;
}
// 夜：蓋一層夜色（multiply），再把燈加亮（lighter），一圈一圈往外淡
function glow(x, a, b, r, col, k = 1) {   // 第四輪：不再一圈一圈實心圓 → 內圈實心、中圈隔一顆、外圈四顆一顆
  a = Math.round(a); b = Math.round(b); r = Math.max(2, Math.round(r)); x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = col;
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const d = Math.hypot(xx, yy) / r; if (d > 1) continue; const px = a + xx, py = b + yy;
    if (d < .35) { x.globalAlpha = .28 * k; x.fillRect(px, py, 1, 1); } else if (d < .7) { if ((px + py) % 2 === 0) { x.globalAlpha = .14 * k; x.fillRect(px, py, 1, 1); } } else if (px % 2 === 0 && py % 2 === 0) { x.globalAlpha = .07 * k; x.fillRect(px, py, 1, 1); } }
  x.restore(); }
function night4(id) {
  const x = draw4(id, true);
  x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#6a70a0'; x.fillRect(0, 0, x.canvas.width, x.canvas.height); x.restore();
  { const fl = NCY + Math.round(STAGES[4].hh * .8); for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { x.save(); x.globalAlpha = .45; P(x, NCX - 7 + k * 7 + (i % 2), fl + 9 + i, '#ffcf7a'); x.restore(); } for (let v = FRONT[4] + TDY + 8; v < fl - 12; v += 10) { glow(x, NCX - 10, v - 7, 5, '#f6cd72'); glow(x, NCX + 11, v - 7, 5, '#f6cd72'); } }
  x.save(); x.translate(TDX, TDY);
  // 一直亮的：三川殿簷下五盞宮燈、宮燈柱、天公爐炭火、金爐口、屋脊 LED、海面倒影
  [126, 134, 142, 150, 158].forEach(u => { R(x, u - 1, 127, 2, 2, '#ffd27a'); glow(x, u, 128, 6, '#ffd27a'); });
  [138, 147, 156, 165].forEach(v => { glow(x, 99, v - 7, 5, '#f6cd72'); glow(x, 186, v - 7, 5, '#f6cd72'); R(x, 98, v - 8, 2, 2, '#ffe9a8'); R(x, 185, v - 8, 2, 2, '#ffe9a8'); });
  glow(x, 142, 140, 7, '#ff9a3c'); glow(x, 105, 158, 5, '#ff8a3c');
  for (const [l, r, y] of [[109, 175, 113], [131, 153, 110], [127, 157, 72], [108, 176, 39]]) for (let i = l; i <= r; i += 3) { x.save(); x.globalAlpha = .6; P(x, i, y, '#ffe08a'); x.restore(); }
  R(x, 140, 161, 4, 1, '#ffe9a8');   // 牌樓匾額微微亮
  // 五種燈（點了才亮）
  R(x, 126, 88, 5, 1, '#ffd98a'); R(x, 138, 88, 8, 2, '#ffd98a'); R(x, 153, 88, 5, 1, '#ffd98a'); glow(x, 142, 93, 8, '#fff3c8');   // 光明燈：正殿門裡透出來、照在門前石板（第五輪：屋頂上不畫光）
  glow(x, 114, 50, 7, '#ff8a4c'); [108, 112, 116, 120].forEach(u => P(x, u, 50, '#ff8a4c'));   // 太歲：後殿左
  glow(x, 170, 50, 7, '#ffd98a'); [164, 168, 172, 176].forEach(u => P(x, u, 50, '#ffe2a0')); glow(x, 203, 50, 4, '#ffd98a');   // 文昌：後殿右＋敬字亭
  // 月老：姻緣樹的紅布條跟著夜色調暗，不發光（第五輪審稿）
  glow(x, 179, 160, 9, '#ffc94a'); R(x, 177, 159, 4, 2, '#ffd970');   // 財神：福德祠
  x.restore();
}
// ===== 功德嶼・活菩薩・2.5D 斜看（2026-12-02 樣張：照廟宇設計師第 7～9 題）=====
// 一格菱形磚 24 × 12；iso(i, j, z) = (OX + (i − j)·12, OY + (i + j)·6 − z)；立面朝畫面左下（j 大＝近），側面朝右下（i 大＝龍邊）
let OX = 214, OY = 96; const TW = 12, TH = 6;
let JOFF = 0, IOFF = 0, JB = 0;   // IOFF／JB：整座廟放在大島上的哪裡（2026-12-02 使用者：島跟房子的比例照善信那樣，周圍要有空地）   // 2026-12-02「中殿有點擠」：三川殿以前的東西整排往前挪 JOFF 格，正殿前面空出天井
let TERR = null;   // 2026-12-02 山的第三版：平台分兩層，世界座標 j < TERR.jt 的東西整個抬高 TERR.h（29-mountain-v3.js）
const iso = (i, j, z = 0) => [OX + ((i + IOFF) - (j + JOFF + JB)) * TW, OY + (i + IOFF + j + JOFF + JB) * TH - z - (TERR && j + JOFF + JB < TERR.jt ? TERR.h : 0)];
const qI = (x, pts, col) => poly(x, pts.map(p => iso(...p)), col);
const lineS = (x, x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) P(x, Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), c); };
const lineI = (x, a, b, c) => { const p = iso(...a), q = iso(...b); lineS(x, p[0], p[1], q[0], q[1], c); };
function faceF(x, i0, i1, j, z0, z1, col) { qI(x, [[i0, j, z0], [i1, j, z0], [i1, j, z1], [i0, j, z1]], col); }   // 正面（朝左下，亮）
function faceS(x, i, j0, j1, z0, z1, col) { qI(x, [[i, j1, z0], [i, j0, z0], [i, j0, z1], [i, j1, z1]], col); }   // 側面（朝右下，暗）
function topQ(x, i0, i1, j0, j1, z, col) { qI(x, [[i0, j0, z], [i1, j0, z], [i1, j1, z], [i0, j1, z]], col); }
const dark = (hex, k = .82) => { const n = parseInt(hex.slice(1), 16); return '#' + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * k).toString(16).padStart(2, '0')).join(''); };

// ---- 牆：白石牆堵＋竹節窗，正面加門、龍柱、門神、匾、宮燈 ----
const SH = 'rgba(30,40,30,.22)';
let YAN_K = 1;
// 第五輪：夜裡會亮的東西用「記號色」畫在正確的深度（會被前面的東西擋住），調暗以後再把看得到的記號色換成燈色、加光暈
let NIGHT = false;
const EMK = ['door', 'lattice', 'lamp', 'redlamp', 'taisui', 'wenchang', 'caishen', 'fire', 'led', 'redsmall', 'stage'];
const GOLDN = ['#f6c070', '#dc9444', '#ac682c', '#7c4818'];   // 第六輪：夜裡的金瓦先往紅推，調暗以後才是暖金不是卡其
const EM = (k, day) => NIGHT ? '#fd00' + (EMK.indexOf(k) + 1).toString(16).padStart(2, '0') : day;
function latticeEm(x, a, w, j, z0, h) { faceF(x, a, a + w, j + .01, z0 + 3, z0 + h, EM('door')); for (let i = a + .17; i < a + w - .05; i += .17) lineI(x, [i, j + .02, z0 + 3], [i, j + .02, z0 + h], EM('lattice')); for (let z = z0 + 7; z < z0 + h; z += 4) lineI(x, [a, j + .02, z], [a + w, j + .02, z], EM('lattice')); faceF(x, a, a + w, j + .02, z0, z0 + 3, '#5a3524'); }   // 燕尾長度倍數（第一階小廟用 .5）
function groundShadow(x, i0, i1, j0, j1, k = .35) { qI(x, [[i0 + k, j0 + k * .3, 0], [i1 + k, j0 + k * .3, 0], [i1 + k, j1 + k * .3, 0], [i0 + k, j1 + k * .3, 0]], SH); }
// 側面（龍邊）：下面三分之一白石裙堵、上面紅磚（審稿：不要整面灰白）；o.sideWin 開一個竹節窗
function sideWall(x, i1, j0, j1, z0, z1, o) {
  if (o.brick === false) { faceS(x, i1, j0, j1, z0, z1, dark(C.stone[1], .78)); return; }
  const zs = z0 + Math.max(3, (z1 - z0) / 3);
  faceS(x, i1, j0, j1, z0, zs, dark(C.stone[1], .8)); faceS(x, i1, j0, j1, zs, z1, C.brick[2]);
  for (let z = zs + 3; z < z1; z += 3) lineI(x, [i1, j0, z], [i1, j1, z], dark(C.brick[2], .82));
  if (o.sideWin && j1 - j0 > 1) { const jm = (j0 + j1) / 2, zm = (zs + z1) / 2; faceS(x, i1 + .01, jm - .3, jm + .3, zm - 4, zm + 4, '#5e4630'); for (let j = jm - .25; j < jm + .3; j += .12) lineI(x, [i1 + .02, j, zm - 4], [i1 + .02, j, zm + 4], '#a8845a'); }
}
function wallBox(x, i0, i1, j0, j1, z0, z1, o = {}) {
  if (z0 <= .5) groundShadow(x, i0, i1, j0, j1);
  sideWall(x, i1, j0, j1, z0, z1, o);
  faceF(x, i0, i1, j1, z0, z1, C.stone[1]);
  faceF(x, i0, i1, j1, z0 + Math.min(10, (z1 - z0) * .35), z0 + Math.min(11, (z1 - z0) * .35) + 1, C.stone[2]);   // 牆堵分層
  if (o.win) for (let i = i0 + .4; i < i1 - .6; i += 1.1) faceF(x, i, i + .5, j1, z0 + (z1 - z0) * .5, z0 + (z1 - z0) * .78, '#7a5a3a');
  (o.doors || []).forEach(([a, w, h, god]) => { if (NIGHT && o.lit) return latticeEm(x, a, w, j1, z0, h); faceF(x, a, a + w, j1, z0, z0 + h, C.red[1]); faceF(x, a, a + w, j1, z0 + h - 1, z0 + h, C.red[2]); if (god) { const m = a + w / 2; [[a + .12, m - .05], [m + .05, a + w - .12]].forEach(([u0, u1]) => { faceF(x, u0, u1, j1, z0 + 3, z0 + h - 4, '#c9a24a'); faceF(x, u0 + .08, u1 - .08, j1, z0 + h - 8, z0 + h - 5, '#f0d2b4'); faceF(x, u0 + .05, u1 - .05, j1, z0 + 6, z0 + h - 9, C.red[0]); }); } else for (let k = 0; k < 3; k++) faceF(x, a + .1, a + w - .1, j1, z0 + 4 + k * 4, z0 + 5 + k * 4, C.nail[1]); });
  (o.pillars || []).forEach(a => { const [p, q] = [iso(a, j1 + .35, z0), iso(a, j1 + .35, z1 + 2)]; for (let y = q[1]; y <= p[1]; y++) { const t = (p[1] - y); R(x, p[0] - 1, y, 3, 1, C.qing[1]); if ((t + (y % 5)) % 5 === 0) R(x, p[0] - 1, y, 2, 1, C.qing[0]); P(x, p[0] + 1, y, C.qing[2]); } R(x, q[0] - 1, q[1] - 1, 3, 2, C.green[1]); P(x, q[0], q[1] - 2, C.red[1]); });
  if (o.plaque) { const [a, w] = o.plaque, z = z1 - 7; faceF(x, a, a + w, j1 + .02, z, z + 5, C.nail[2]); faceF(x, a + .12, a + w - .12, j1 + .02, z + 1, z + 4, '#26324a'); const [u, v] = iso(a + w * .38, j1, z + 3); P(x, u, v, C.nail[0]); const [u2, v2] = iso(a + w * .62, j1, z + 3); P(x, u2, v2, C.nail[0]); }
  if (o.beam) faceF(x, i0, i1, j1 + .01, z1 - 4, z1, C.blue[1]), (() => { for (let i = i0 + .2; i < i1; i += .5) { const [u, v] = iso(i, j1, z1 - 2); P(x, u, v, (Math.round(i * 2) % 2) ? C.red[1] : C.nail[1]); } })();
}
// ---- 屋頂（2026-12-02 第二輪：使用者說 2.5D「怪怪的」→ 改成跟家門口房子同一套 gable 畫法）----
// 屋脊沿 i；看得到前坡（朝左下，本色）和東端（朝右下，暗）。歇山＝東端下半段是一圈斜裙、上半段才是山牆三角。
// 坡度放緩（屋頂比牆矮），瓦溝淡淡一條一條，簷口一條暗邊；正脊中間低兩端高（生起），燕尾在脊端往上捲。
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + [16, 8, 0].map(s => f((n >> s) & 255).toString(16).padStart(2, '0')).join(''); };
function roof(x, i0, i1, j0, j1, ze, zr, col, o = {}) {
  // 2026-12-02 第四輪（三位審稿）：凹曲指數 1.7→1.4（太陡像日式唐破風）；主殿正脊 5 顆＋剪黏脊堵；燕尾用立體座標畫、加長分叉、左右對稱；
  // 山花改紅底、白框、金懸魚；次要建築（o.dim）瓦色調暗一階；簷口只留一條金線＋暗邊，不點白點；屋角的單顆綠點拿掉；簷下一條陰影壓住牆
  if (NIGHT && col === C.gold) col = GOLDN;
  const RO = o.ov ?? .35, RY = (j0 + j1) / 2, xie = o.xie !== false, sk = xie ? (zr - ze) * .38 : 0;
  const pal = o.dim ? col.map(c => shade(c, -.12)) : col, base = pal[1];
  const up = o.qiao ?? Math.max(2, Math.round((zr - ze) * .2)), sg = o.sheng ?? 3;
  if (o.wallShadow !== false && !o.noBack) faceF(x, i0, i1, j1 + .01, ze - 3, ze, 'rgba(40,20,15,.25)');   // 簷下陰影
  if (!o.noBack) qI(x, [[i0 - RO, j0 - RO, ze], [i1 + RO, j0 - RO, ze], [i1 + RO, RY, zr], [i0 - RO, RY, zr]], shade(base, -.3));   // 後坡
  if (o.noBack) {} else if (xie) {
    qI(x, [[i1 + RO, j0 - RO, ze + up], [i1 + RO, j1 + RO, ze + up], [i1 - .15, j1 - .1, ze + sk], [i1 - .15, j0 + .1, ze + sk]], shade(base, -.32));   // 歇山斜裙
    qI(x, [[i1 - .15, j0 + .1, ze + sk], [i1 - .15, j1 - .1, ze + sk], [i1 - .15, RY, zr]], C.ridge[0]);                      // 山花：白框
    qI(x, [[i1 - .14, j0 + .22, ze + sk + 1], [i1 - .14, j1 - .22, ze + sk + 1], [i1 - .14, RY, zr - 2]], dark(C.red[1], .9));   //       紅底
    const [u, v] = iso(i1 - .14, RY, ze + sk + (zr - ze - sk) * .5); R(x, Math.round(u) - 1, Math.round(v) - 1, 3, 4, C.nail[1]); P(x, Math.round(u) - 1, Math.round(v) - 1, C.nail[0]);   // 金懸魚
  } else if (o.skirt) {   // 第五輪（設計師）：重簷的下簷四面環繞 → 東端也是一段有瓦溝、金邊的坡面，不是平板三角
    const eu = ze + up, sc = shade(base, -.28);
    qI(x, [[i1 + RO, j0 - RO, eu], [i1 + RO, j1 + RO, eu], [i1, j1, zr], [i1, j0, zr]], sc);
    for (let j = j0 - RO + .25; j < j1 + RO; j += .25) { const jj = Math.max(j0, Math.min(j1, j)); lineI(x, [i1 + RO, j, eu], [i1, jj, zr], shade(base, -.42)); }
    lineI(x, [i1 + RO, j0 - RO, eu - 1], [i1 + RO, j1 + RO, eu - 1], o.gold ? '#c9a24a' : shade(base, -.45)); lineI(x, [i1 + RO, j0 - RO, eu - 2], [i1 + RO, j1 + RO, eu - 2], '#7a241d');
  } else qI(x, [[i1, j0, ze], [i1, j1, ze], [i1, RY, zr]], o.gable || C.brick[2]);
  // 前坡：凹曲屋面
  const iL = i0 - RO, iR = i1 + RO, jE = j1 + RO;
  const S = (t, f) => { const e = Math.abs(2 * t - 1), zR = zr + sg * (2 * t - 1) ** 2, zE = ze + up * e ** 5; return [iL + (iR - iL) * t + (t < .5 ? -1 : 1) * .12 * e ** 6 * f, RY + (jE - RY) * f, zE + (zR - zE) * (1 - f) ** 1.4]; };
  const NB = 10, NT = Math.max(12, Math.round((iR - iL) * 5));
  for (let k = 0; k < NB; k++) for (let m = 0; m < NT; m++) { const f0 = k / NB, f1 = (k + 1) / NB, t0 = m / NT, t1 = (m + 1) / NT; qI(x, [S(t0, f0), S(t1, f0), S(t1, f1), S(t0, f1)], base); }
  const poly2 = (pts, c, dy = 0) => { for (let k = 0; k < pts.length - 1; k++) { const p = iso(...pts[k]), q = iso(...pts[k + 1]); lineS(x, Math.round(p[0]), Math.round(p[1]) + dy, Math.round(q[0]), Math.round(q[1]) + dy, c); } };
  const nStr = Math.round((iR - iL) / .25);
  for (let m = 1; m < nStr; m++) { const t = m / nStr, ln = []; for (let k = 0; k <= NB; k++) ln.push(S(t, k / NB)); poly2(ln, shade(base, -.16)); if (!o.dim) { const t2 = t - .3 / nStr, ln2 = []; for (let k = 0; k <= NB; k++) ln2.push(S(t2, k / NB)); poly2(ln2, shade(base, .1)); } }
  const rows = o.rows || 4; for (let r = 1; r < rows; r++) { const f = 1 - (1 - r / rows) ** 1.3, ln = []; for (let m = 0; m <= NT; m++) ln.push(S(m / NT, f)); poly2(ln, shade(base, -.2)); }
  const eave = []; for (let m = 0; m <= NT; m++) eave.push(S(m / NT, 1));
  if (o.gold) { poly2(eave, '#c9a24a', 1); poly2(eave, '#7a241d', 2); } else { poly2(eave, shade(base, -.35), 1); poly2(eave, '#7a241d', 2); }   // 簷口
  { const ln = []; for (let k = 0; k <= NB; k++) ln.push(S(1, k / NB)); poly2(ln, shade(base, -.42), 1); poly2(ln, shade(base, -.42), 2); }   // 東端坡的厚度
  [[0, -1], [1, 1]].forEach(([t, s2]) => { const [u, v] = iso(...S(t, 1)); const U = Math.round(u), V = Math.round(v); P(x, U + s2, V - 1, shade(base, .15)); P(x, U + s2 * 2, V - 2, C.ridge[1]); P(x, U + s2 * 2, V - 3, C.ridge[0]); });   // 翹角
  if (o.noRidge) return;
  ridgeLine(x, [i0 - RO + .1, RY, zr], [i1 + RO - .1, RY, zr], sg, o.yan !== false, o.main ? 5 : 3, o.main ? 1 : .7);
}
// 正脊：主殿 5 顆（上 1 亮、中間 2 顆脊堵〔剪黏色塊每 3 顆換一色〕、下 1 暗、再 1 顆影子），小建築 3 顆；中間低兩端高（生起）
// 燕尾：立體座標，從脊端沿 ±i 往外 ext 格、同時往上（二次曲線），兩顆粗（上亮下暗），最後三顆分兩股（一股朝上、一股朝外）
function ridgeLine(x, L, Rr, sheng, yan, th = 3, big = .7) {
  const n = Math.round(Math.hypot(...[0, 1].map(k => iso(...Rr)[k] - iso(...L)[k])));
  const P3 = t => [L[0] + (Rr[0] - L[0]) * t, L[1], L[2] + sheng * (2 * t - 1) ** 2];
  for (let k = 0; k <= n; k++) { const [u, v] = iso(...P3(k / n)).map(Math.round), blk = Math.floor(k / 3) % 4;
    if (th >= 5) { P(x, u, v - 4, C.ridge[0]); P(x, u, v - 3, JIAN[blk]); P(x, u, v - 2, k % 3 === 1 ? shade(JIAN[blk], .3) : JIAN[blk]); P(x, u, v - 1, C.ridge[2]); P(x, u, v, 'rgba(40,20,15,.35)'); }
    else { P(x, u, v - 2, C.ridge[0]); P(x, u, v - 1, k % 4 === 2 ? JIAN[Math.floor(k / 4) % 4] : C.ridge[1]); P(x, u, v, C.ridge[2]); } }
  if (!yan) return;
  // 第五輪（美術、設計師）：燕尾用螢幕座標畫、左右對稱（遠端不會因為透視拉長），長度砍半：往外 4～7 顆、往上 2～5 顆，身體灰、尖端亮、分岔
  const Lx = Math.round(3 + 4 * big * (YAN_K ?? 1)), Ly = Math.round(1 + 4 * big * (YAN_K ?? 1)), hh = th >= 5 ? 3 : 2;
  [[L, -1, 0], [Rr, 1, 1]].forEach(([E, s, t]) => {
    const [u0, v0] = iso(...P3(t)).map(Math.round);
    for (let k = 1; k <= Lx; k++) { const u = u0 + s * k, v = v0 - Math.round(Ly * (k / Lx) ** 2); P(x, u, v - hh, k > Lx - 2 ? C.ridge[0] : C.ridge[1]); P(x, u, v - hh + 1, C.ridge[2]); }
    const u = u0 + s * Lx, v = v0 - Ly; P(x, u + s, v - hh - 1, C.ridge[0]); P(x, u, v - hh - 1, C.ridge[0]); P(x, u + s, v - hh + 1, C.ridge[1]);
  });
}
// 護室：屋脊沿 j；前面的山牆改紅磚（不是白三角），頂上一道圓弧馬背、中段一條鳥踏；東坡暗一階
function roofJ(x, i0, i1, j0, j1, ze, zr) {
  const RO = .3, RX = (i0 + i1) / 2, tile = shade(C.tile[1], -.12);
  qI(x, [[i0 - RO, j1 + RO, ze], [i1 + RO, j1 + RO, ze], [RX, j1 + RO, zr]], tile);
  qI(x, [[i0, j1, ze], [i1, j1, ze], [RX, j1, zr - 2]], C.brick[1]);
  { const zz = ze + (zr - ze) * .35, w = (i1 - i0) * (1 - .35) / 2; lineI(x, [RX - w, j1 + .01, zz], [RX + w, j1 + .01, zz], C.stone[0]); }   // 鳥踏
  qI(x, [[RX, j0 - RO, zr], [RX, j1 + RO, zr], [i1 + RO, j1 + RO, ze], [i1 + RO, j0 - RO, ze]], shade(tile, -.3));
  for (let j = j0; j < j1 + RO; j += .25) lineI(x, [RX, j, zr], [i1 + RO, j, ze], shade(tile, -.42));
  lineI(x, [RX, j0 - RO, zr + 1], [RX, j1 + RO, zr + 1], C.ridge[1]);
  // 馬背：脊的前端一道半圓，寬約屋寬六成、高出屋面 2 顆
  const [cu, cv] = iso(RX, j1 + RO, zr).map(Math.round), r = Math.max(3, Math.round((i1 - i0) * .3 * 12 * .55));
  for (let a = 0; a <= 180; a += 6) { const rad = a * Math.PI / 180, u = Math.round(cu + Math.cos(rad) * r), v = Math.round(cv + 1 - Math.sin(rad) * (r * .6 + 2)); P(x, u, v, C.ridge[0]); P(x, u, v + 1, C.ridge[1]); }
}
// 脊上的剪黏（螢幕座標）
function pagodaS(x, u, v) { const ws = [7, 7, 6, 5, 5, 4, 3]; let y = v; ws.forEach((w, k) => { const cs = [C.yellow, C.blue, C.green][k % 3]; R(x, u - Math.floor(w / 2), y - 2, w, 2, cs[1]); P(x, u - Math.floor(w / 2), y - 2, cs[0]); R(x, u - Math.floor(w / 2) - 1, y, w + 2, 1, C.ridge[2]); y -= 2; }); R(x, u - 1, y - 2, 2, 2, C.nail[1]); P(x, u - 1, y - 2, C.nail[0]); P(x, u, y - 3, C.nail[0]); }
function dragonS(x, u, v, len, dir) { for (let k = 0; k < len - 4; k++) { const a = dir > 0 ? u + k : u - k, b = v - Math.round(Math.abs(Math.sin(k / 2.3)) * 3); P(x, a, b, C.green[1]); P(x, a, b - 1, C.green[0]); P(x, a, b + 1, C.green[1]); P(x, a, b + 2, C.yellow[1]); } const hx = dir > 0 ? u + len - 4 : u - len + 1; R(x, hx, v - 6, 4, 4, C.green[1]); P(x, hx + (dir > 0 ? 0 : 3), v - 6, C.green[0]); P(x, hx + (dir > 0 ? 1 : 2), v - 5, C.yellow[0]); P(x, hx + (dir > 0 ? 3 : 0), v - 3, C.red[1]); P(x, hx + (dir > 0 ? 4 : -1), v - 4, C.red[0]); }
function pearlS(x, u, v) { R(x, u - 2, v - 4, 4, 4, C.brick[0]); P(x, u - 1, v - 3, C.yellow[0]); P(x, u - 1, v - 5, '#e8873a'); P(x, u, v - 6, '#f6cd72'); P(x, u - 2, v - 6, '#e8873a'); }
function immortalS(x, u, v, c) { R(x, u, v - 5, 3, 5, c[1]); P(x, u, v - 4, c[0]); R(x, u, v - 7, 3, 2, '#f0d2b4'); }

// ---- 台基＋石階 ----
function plinth(x, i0, i1, j0, j1, h) { groundShadow(x, i0, i1, j0, j1, .45); faceS(x, i1, j0, j1, 0, h, C.stone[2]); faceF(x, i0, i1, j1, 0, h, C.stone[1]); topQ(x, i0, i1, j0, j1, h, C.stone[0]); }
function steps(x, i0, i1, j, n, h) { for (let k = 0; k < n; k++) { const z = h - (k + 1) * h / n, jj = j + (k + 1) * .22; faceF(x, i0, i1, jj, z, z + h / n, k % 2 ? C.stone[2] : C.stone[1]); topQ(x, i0, i1, jj - .22, jj, z + h / n, C.stone[0]); } }

// ---- 立起來的配件（螢幕座標，腳底在 iso(i, j, 0)）----
function at(i, j, z = 0) { return iso(i, j, z).map(Math.round); }
function lionS(x, i, j, male) { const [u, v] = at(i, j); R(x, u - 4, v - 4, 9, 4, C.stone[1]); R(x, u - 4, v - 4, 9, 1, C.stone[0]); R(x, u - 3, v - 15, 7, 11, C.qing[1]); R(x, u - 3, v - 15, 3, 6, C.qing[0]); R(x, u + 2, v - 13, 2, 9, C.qing[2]); R(x, u - 3, v - 16, 6, 4, C.qing[2]); P(x, u - 2, v - 14, '#2a2f33'); if (male) circ(x, u + 4, v - 6, 1, C.red[1]); else { R(x, u - 6, v - 7, 3, 3, C.qing[1]); P(x, u - 6, v - 7, C.qing[0]); } for (let k = 0; k < 6; k++) P(x, u + 4 + k, v - 2 + Math.round(k * .5), C.sh); }
function ludingS(x, i, j) { const [u, v] = at(i, j); R(x, u - 6, v - 3, 13, 3, C.stone[1]); R(x, u - 6, v - 3, 13, 1, C.stone[0]); [-5, 0, 4].forEach(o => R(x, u + o, v - 7, 2, 4, C.bronze[2])); R(x, u - 7, v - 16, 15, 9, C.bronze[1]); R(x, u - 7, v - 16, 15, 2, C.bronze[0]); R(x, u - 7, v - 16, 2, 9, C.bronze[0]); R(x, u + 6, v - 14, 2, 7, C.bronze[2]); R(x, u - 9, v - 20, 2, 5, C.bronze[1]); R(x, u + 8, v - 20, 2, 5, C.bronze[2]); R(x, u - 5, v - 17, 11, 1, '#5a2a1e'); for (let k = 0; k < 30; k++) { const a = u + Math.round(Math.sin(k / 3.2) * 2.5 + k * .15), b = v - 18 - k; P(x, a, b, 'rgba(240,236,228,.7)'); if (k % 2) P(x, a + 1, b, 'rgba(240,236,228,.5)'); } for (let k = 0; k < 7; k++) P(x, u - 3 + k, v - 18, C.red[1]); }
function furnaceS(x, i0, i1, j0, j1, h) { faceS(x, i1, j0, j1, 0, h - 8, C.brick[2]); faceF(x, i0, i1, j1, 0, h - 8, C.brick[1]); for (let z = 3; z < h - 8; z += 3) lineI(x, [i0, j1, z], [i1, j1, z], C.brick[2]); faceF(x, i0 + .35, i1 - .35, j1, 4, 11, '#4a2418'); faceF(x, i0 + .45, i1 - .45, j1, 4, 6, '#ff8a3c'); roof(x, i0 + .1, i1 - .1, j0 + .1, j1 - .1, h - 8, h, C.tile, { ov: .25, sheng: 1, yan: false }); }
function postS(x, i, j) { const [u, v] = at(i, j); R(x, u - 2, v - 2, 5, 2, C.stone[2]); R(x, u - 1, v - 14, 3, 12, C.stone[1]); P(x, u - 1, v - 14, C.stone[0]); R(x, u - 3, v - 21, 7, 7, C.red[1]); R(x, u - 2, v - 20, 5, 5, EM('lamp', '#f6cd72')); R(x, u - 2, v - 20, 1, 5, EM('lamp', '#fff4c0')); R(x, u - 4, v - 22, 9, 1, C.red[2]); P(x, u, v - 23, C.nail[1]); for (let k = 0; k < 8; k++) P(x, u + 2 + k, v - 1 + Math.round(k * .5), C.sh); }
function canopy(x, u, v, rx, ry, cols) { for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx / rx) ** 2 + (yy / ry) ** 2; if (e > 1 + (hash(u + xx, v + yy) - .5) * .3) continue; const lit = (xx + yy) / (rx + ry), n = hash(u * 3 + xx, v * 5 + yy); P(x, u + xx, v + yy, lit < -.4 && n > .35 ? cols[0] : lit < .05 ? (n > .6 ? cols[1] : cols[2]) : (n > .7 ? cols[2] : cols[3])); } for (let k = 0; k < 14; k++) { const t = hash(u, k) * TAU, r = hash(k, v) * .75; circ(x, u + Math.cos(t) * rx * r, v + Math.sin(t) * ry * r, 2, hash(k, k) > .5 ? cols[1] : cols[2]); } }
const LEAF = ['#7a9a55', '#5d7c43', '#4f6f3a', '#3f5a2d'];
function treeS(x, i, j, h, rx, ry, roots) { const [u, v] = at(i, j); for (let yy = -2; yy <= 2; yy++) for (let xx = -rx; xx <= rx; xx++) if ((xx / rx) ** 2 + (yy / 2.5) ** 2 <= 1) P(x, u + xx + 4, v + yy + 1, SH); R(x, u - 2, v - h * .45, 4, h * .45, '#6e4f33'); P(x, u - 2, v - h * .45, '#8a6a46'); canopy(x, u, Math.round(v - h * .45 - ry * .7), rx, ry, LEAF); if (roots) for (let k = 0; k < 6; k++) R(x, u - rx * .6 + k * rx * .24, v - h * .45 - 2, 1, 6 + (k % 3) * 3, '#7a5a3a'); }
function personS(x, i, j, col, bow) { const [u, v] = at(i, j); R(x, u, v, 4, 1, SH); R(x, u - 1, v - 7, 3, 5, col); R(x, u - 1, v - 2, 1, 2, '#3d3d3d'); R(x, u + 1, v - 2, 1, 2, '#3d3d3d'); R(x, u - 1 + (bow ? 1 : 0), v - 10 + (bow ? 1 : 0), 3, 3, '#f0d2b4'); P(x, u - 1 + (bow ? 1 : 0), v - 10 + (bow ? 1 : 0), '#3d3d3d'); P(x, u + 2, v - 9, C.red[1]); P(x, u + 3, v - 10, 'rgba(240,236,228,.8)'); P(x, u + 3, v - 12, 'rgba(240,236,228,.6)'); }
function pigeon(x, i, j) { const [u, v] = at(i, j); R(x, u, v - 2, 2, 2, '#9aa0a8'); P(x, u + 2, v - 2, '#6b7078'); }
// 鐘鼓樓（斜看）：一樓白石、下簷、二樓開放（紅柱、鐘或鼓）、上簷、葫蘆
function towerS(x, i0, i1, j0, j1, bell) {
  wallBox(x, i0, i1, j0, j1, 0, 36, { doors: [[i0 + (i1 - i0) * .3, (i1 - i0) * .4, 22]], beam: true });
  roof(x, i0, i1, j0, j1, 36, 42, C.tile, { ov: .35, sheng: 1, yan: false, xie: false, noRidge: true, rows: 2 });
  faceS(x, i1 - .1, j0 + .1, j1 - .1, 42, 62, '#3d2820'); faceF(x, i0 + .1, i1 - .1, j1 - .1, 42, 62, '#4a3226');
  [i0 + .15, i1 - .25].forEach(a => faceF(x, a, a + .12, j1 - .1, 42, 62, C.red[1])); [j0 + .2, j1 - .25].forEach(b => faceS(x, i1 - .1, b, b + .12, 42, 62, dark(C.red[1])));
  const [u, v] = at((i0 + i1) / 2, j1 - .1, 46);
  if (bell) { R(x, u - 3, v - 12, 6, 1, C.bronze[0]); R(x, u - 4, v - 11, 8, 9, C.bronze[1]); R(x, u - 4, v - 11, 2, 9, C.bronze[0]); R(x, u + 2, v - 11, 2, 9, C.bronze[2]); R(x, u - 5, v - 3, 10, 1, C.bronze[2]); R(x, u - 1, v - 14, 2, 2, C.bronze[2]); }
  else { R(x, u - 5, v - 10, 10, 8, C.red[1]); R(x, u - 4, v - 9, 8, 6, '#efe2c8'); R(x, u - 4, v - 9, 3, 2, '#ffffff'); R(x, u - 5, v - 10, 10, 1, C.nail[1]); R(x, u - 5, v - 3, 10, 1, C.nail[1]); }
  faceF(x, i0, i1, j1, 61, 63, C.red[2]);
  roof(x, i0 - .05, i1 + .05, j0 - .05, j1 + .05, 62, 80, C.tile, { ov: .45, sheng: 2, yanUp: 6, rows: 3, gold: true });
  const [gu, gv] = at((i0 + i1) / 2, (j0 + j1) / 2, 80); R(x, gu - 1, gv - 8, 3, 6, C.nail[1]); P(x, gu - 1, gv - 8, C.nail[0]); P(x, gu, gv - 9, C.nail[0]);
}
// 牌樓（石造三間四柱，斜看）
function paifangS(x, i0, i1, j) {
  const cols = [i0, i0 + (i1 - i0) * .3, i0 + (i1 - i0) * .7, i1];
  cols.forEach((a, k) => { const h = k === 1 || k === 2 ? 42 : 34; faceF(x, a - .1, a + .1, j, 0, h, C.stone[1]); faceS(x, a + .1, j - .1, j, 0, h, C.stone[2]); const [u, v] = at(a, j); R(x, u - 3, v - 5, 6, 5, C.stone[2]); R(x, u - 3, v - 5, 6, 1, C.stone[0]); });
  faceF(x, cols[1], cols[2], j, 36, 39, C.stone[1]); faceF(x, cols[0], cols[1], j, 28, 31, C.stone[1]); faceF(x, cols[2], cols[3], j, 28, 31, C.stone[1]);
  faceF(x, cols[1] + .6, cols[2] - .6, j + .01, 25, 35, C.nail[2]); faceF(x, cols[1] + .7, cols[2] - .7, j + .01, 26, 34, '#26324a'); [.42, .58].forEach(t => { const [u, v] = at(cols[1] + (cols[2] - cols[1]) * t, j, 30); P(x, u, v, C.nail[0]); });
  roof(x, cols[0] - .1, cols[1] + .1, j - .25, j + .05, 36, 43, C.tile, { ov: .3, sheng: 2, yanUp: 6, xie: false, gold: true });
  roof(x, cols[2] - .1, cols[3] + .1, j - .25, j + .05, 36, 43, C.tile, { ov: .3, sheng: 2, yanUp: 6, xie: false, gold: true });
  roof(x, cols[1] - .1, cols[2] + .1, j - .25, j + .05, 46, 54, C.tile, { ov: .3, sheng: 2, yanUp: 7, xie: false, gold: true });
  const [u, v] = at((i0 + i1) / 2, j - .1, 54); R(x, u - 1, v - 6, 3, 3, C.nail[1]); P(x, u - 1, v - 6, C.nail[0]);
}

function isoScene(id, night = false) {
  JOFF = 0; IOFF = 0; JB = 0; const BI = 23, BJ = 23; centerOn(BI, BJ);
  const { x, W, H } = make(id);
  skySea(x, W, H);
  // 大島：前面石堤＋中軸石階下海、右側咕咾石；廟放在 (4, 3)，四周留空地
  bigIsland(x, BI, BJ, 'stone', [11.5, BJ]);
  woodBridgeIso(x, 17, 18.2, true);
  const BLOCK = [4, 3, 19, 19.6];
  pathIso(x, [[.2, 17.6], [11.5, 17.6]]); pathIso(x, [[11.5, 19.6], [11.5, BJ - .2]]);
  const TREES = gardenTrees(BI, BJ, BLOCK, 31, [[11.5, 17.6, 2.2], [11.5, 21.3, 1.6], [3, 17.6, 1.4], [7, 17.6, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  for (let j = 3; j <= 19.6; j += .5) { const [u, v] = iso(19.4, j); R(x, u, v - 4, 1, 4, C.stone[1]); } lineI(x, [19.4, 3, 4], [19.4, 19.6, 4], C.stone[0]);   // 右邊一道矮石欄
  IOFF = 4; JB = 3;
  JOFF = 0; const DJ = 3.6, JE = 13 + DJ;
  topQ(x, 0, 15, 0, JE, .005, '#9bb070');
  // 天井：正殿和三川殿之間空出來的白石中庭
  topQ(x, 2, 13, 5.6, 6.4 + DJ, 0, '#e4ddd0'); for (let i = 2.5; i < 13; i += .5) lineI(x, [i, 5.6, 0], [i, 6.4 + DJ, 0], C.stone[3]); for (let j = 6; j < 6.4 + DJ; j += .5) lineI(x, [2, j, 0], [13, j, 0], C.stone[3]);
  JOFF = DJ;
  // 石欄杆（前緣），中軸開口、石階下海
  for (let i = 0; i < 15; i += .25) { if (i > 6.4 && i < 8.6) continue; const [u, v] = iso(i, 12.95, 0); R(x, u, v - 4, 3, 1, C.stone[0]); if (Math.round(i * 4) % 2 === 0) R(x, u, v - 5, 2, 5, C.stone[1]); }
  // 橋頭（從左邊、虎邊接過來）
  // 廟埕（白石方格）＋御路
  topQ(x, .6, 14.4, 8.6, 12.4, 0, '#ddd5c7'); for (let i = 1; i < 14.4; i += .5) lineI(x, [i, 8.6, 0], [i, 12.4, 0], C.stone[3]); for (let j = 9; j < 12.4; j += .5) lineI(x, [.6, j, 0], [14.4, j, 0], C.stone[3]);
  topQ(x, 6.8, 8.2, 8.6, 12.95, .01, '#efe9de'); for (let j = 9; j < 12.9; j += .5) lineI(x, [6.8, j, .01], [8.2, j, .01], C.stone[3]);
  JOFF = 0;
  // 後山林
  for (let k = 0; k < 7; k++) { const [u, v] = iso(1 + k * 2.1, .2, 72 + (k % 2) * 10); canopy(x, u, v, 16, 13, LEAF); }
  // 後殿：兩層樓（大廟的後殿常是樓），比正殿寬，兩端燕尾從正殿兩邊冒出來
  plinth(x, 1, 14.4, .8, 2.4, 3); wallBox(x, 1, 14.4, .8, 2.4, 3, 32, { win: true, beam: true });
  roof(x, 1, 14.4, .8, 2.4, 32, 40, C.tile, { xie: false, noRidge: true, rows: 1, gold: true });
  wallBox(x, 1.6, 13.8, 1, 2.2, 38, 60, { win: true, beam: true });
  for (let i = 1.8; i < 13.8; i += .3) { const [u, v] = iso(i, 2.35, 44); R(x, u, v - 4, 1, 5, C.red[1]); } lineI(x, [1.6, 2.35, 44], [13.8, 2.35, 44], C.red[2]);   // 二樓欄杆
  roof(x, 1.6, 13.8, 1, 2.2, 60, 80, C.tile, { sheng: 5, yanUp: 9, gold: true });
  { const [u, v] = at(7.7, 1.6, 80); immortalS(x, u - 6, v - 4, C.red); immortalS(x, u - 1, v - 4, C.green); immortalS(x, u + 4, v - 4, C.yellow); dragonS(x, u - 24, v - 3, 13, 1); dragonS(x, u + 24, v - 3, 13, -1); }
  // 敬字亭（右後）
  { wallBox(x, 14, 14.8, .6, 1.4, 0, 26, {}); roof(x, 14, 14.8, .6, 1.4, 26, 32, C.tile, { ov: .2, xie: false, noRidge: true, rows: 1 }); wallBox(x, 14.15, 14.65, .75, 1.25, 32, 42, {}); roof(x, 14.15, 14.65, .75, 1.25, 42, 50, C.tile, { ov: .15, sheng: 1, yan: false, xie: false }); }
  // 龍虎護室
  wallBox(x, .4, 2, 2.4, 6.4 + DJ, 0, 24, { win: true }); roofJ(x, .4, 2, 2.4, 6.4 + DJ, 24, 36);
  wallBox(x, 13, 14.6, 2.4, 6.4 + DJ, 0, 24, { win: true }); roofJ(x, 13, 14.6, 2.4, 6.4 + DJ, 24, 36);
  // 正殿：白石欄杆台基、殿身、下簷、腰帶、上簷（金黃琉璃，全島唯一）
  plinth(x, 3.8, 11.2, 2.7, 5.8, 9);
  for (let i = 3.8; i <= 11.2; i += .3) { const [u, v] = iso(i, 5.8, 9); R(x, u, v - 4, 1, 4, C.stone[0]); } lineI(x, [3.8, 5.8, 13], [11.2, 5.8, 13], C.stone[0]);
  for (let j = 2.7; j <= 5.8; j += .3) { const [u, v] = iso(11.2, j, 9); R(x, u, v - 4, 1, 4, C.stone[2]); } lineI(x, [11.2, 2.7, 13], [11.2, 5.8, 13], C.stone[2]);
  steps(x, 6.7, 8.3, 5.8, 4, 9);
  wallBox(x, 4.3, 10.7, 3.1, 5.3, 9, 52, { doors: [[6.9, 1.2, 32, true], [5.2, 1, 26, true], [8.8, 1, 26, true]], pillars: [6.5, 8.5, 4.9, 10.1], plaque: [7, 1], beam: true });
  roof(x, 4.3, 10.7, 3.1, 5.3, 52, 64, C.gold, { ov: .7, xie: false, noRidge: true, rows: 2, gold: true });   // 下簷
  wallBox(x, 4.9, 10.1, 3.5, 4.9, 62, 71, {}); faceF(x, 4.9, 10.1, 4.9, 62, 71, C.blue[1]); faceS(x, 10.1, 3.5, 4.9, 62, 71, C.blue[2]); for (let i = 5; i < 10.1; i += .25) { const [u, v] = iso(i, 4.9, 66.5); P(x, u, v, C.nail[1]); } for (let i = 5; i < 10.1; i += .5) { const [u, v] = iso(i, 4.9, 63); P(x, u, v, C.red[1]); }   // 腰帶（斗拱）
  roof(x, 4.9, 10.1, 3.5, 4.9, 71, 100, C.gold, { sheng: 5, yanUp: 11, rows: 5, gold: true });   // 上簷
  { const [u, v] = at(7.5, 4.2, 100); pagodaS(x, u, v - 2); dragonS(x, u - 22, v - 4, 17, 1); dragonS(x, u + 22, v - 4, 17, -1); }
  // 拜亭（正殿前，金黃捲棚，四根朱柱）
  wallBox(x, 6.5, 8.5, 5.6, 6.3, 9, 9.5, {}); [[6.6, 6.3], [8.4, 6.3]].forEach(([i, j]) => { faceF(x, i, i + .12, j, 9, 34, C.red[1]); });
  roof(x, 6.4, 8.6, 5.5, 6.3, 34, 44, C.gold, { ov: .3, xie: false, rows: 2, gold: true, sheng: 1, yan: false });
  // 天井裡：拜亭前一座小香爐、兩棵小樹（雞蛋花）
  { const [u, v] = at(7.5, 7.4); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); for (let k = 0; k < 10; k++) P(x, u + Math.round(Math.sin(k / 2) * 1.5), v - 8 - k, 'rgba(240,236,228,.7)'); }
  treeS(x, 3.2, 7.6, 18, 8, 6, false); treeS(x, 11.8, 7.6, 18, 8, 6, false);
  JOFF = DJ;
  // 鼓樓（左，虎邊）先畫
  towerS(x, 0, 1.6, 6.4, 8, false);
  // 三川殿：兩側段、中段抬高而且重簷；步口龍柱、五門、門神、匾、宮燈
  plinth(x, 1.6, 13.4, 6.4, 9, 5); steps(x, 6.4, 8.6, 9, 4, 5);
  for (let i = 1.6; i <= 13.4; i += .3) { if (i > 6.3 && i < 8.7) continue; const [u, v] = iso(i, 9, 5); R(x, u, v - 3, 1, 3, C.stone[0]); }
  wallBox(x, 1.6, 13.4, 6.4, 8.6, 5, 38, { doors: [[6.9, 1.2, 28, true], [5.2, 1, 24, true], [8.8, 1, 24, true], [2.8, .8, 20], [11.4, .8, 20]], pillars: [6.4, 8.6, 4.6, 10.4], plaque: [7, 1], beam: true });
  roof(x, 1.6, 5.6, 6.4, 8.6, 38, 58, C.tile, { sheng: 3, gold: true }); roof(x, 9.4, 13.4, 6.4, 8.6, 38, 58, C.tile, { sheng: 3, gold: true });
  [[3.6, 7.5, 58], [11.4, 7.5, 58]].forEach(([i, j, z], k) => { const [u, v] = at(i, j, z); dragonS(x, u + (k ? 10 : -10), v - 3, 9, k ? -1 : 1); pearlS(x, u, v - 3); });
  wallBox(x, 5.5, 9.5, 6.6, 8.4, 38, 44, {}); faceF(x, 5.5, 9.5, 8.4, 38, 44, C.blue[1]); for (let i = 5.6; i < 9.5; i += .25) { const [u, v] = iso(i, 8.4, 41); P(x, u, v, C.nail[1]); }
  roof(x, 5.4, 9.6, 6.4, 8.6, 44, 52, C.tile, { ov: .45, xie: false, noRidge: true, rows: 1, gold: true });   // 中段下簷
  wallBox(x, 5.7, 9.3, 6.8, 8.2, 50, 56, {}); faceF(x, 5.7, 9.3, 8.2, 50, 56, C.ridge[1]);
  roof(x, 5.7, 9.3, 6.7, 8.3, 56, 74, C.tile, { sheng: 3, gold: true, yanUp: 8 });   // 中段上簷（三川脊抬最高）
  { const [u, v] = at(7.5, 7.5, 74); pearlS(x, u, v - 5); dragonS(x, u - 16, v - 4, 13, 1); dragonS(x, u + 16, v - 4, 13, -1); }
  // 三川殿簷下五盞宮燈
  const LANT = [2.6, 3.8, 5.0, 6.2, 7.5, 8.8, 10.0, 11.2, 12.4]; LANT.forEach(i => { const [u, v] = at(i, 8.95, 34); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); P(x, u, v + 6, C.red[2]); P(x, u - 1, v + 2, '#ffd27a'); });
  // 鐘樓（右，龍邊）
  towerS(x, 13.4, 15, 6.4, 8, true);
  // 廟埕上的東西（由後往前）
  treeS(x, .8, 9.2, 30, 15, 12, false); for (let k = -9; k <= 9; k++) { const [u, v] = at(.8, 9.2, 30); P(x, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), C.shu); } [[-6, 0], [-1, 2], [5, -1], [8, 1]].forEach(([a, b]) => { const [u, v] = at(.8, 9.2, 30); R(x, u + a, v - 4 + b, 2, 3, C.shu); });   // 姻緣樹
  lionS(x, 6, 9.4, false); lionS(x, 9, 9.4, true);
  postS(x, 1, 9); postS(x, 14, 9);
  pigeon(x, 5.2, 10.6); pigeon(x, 5.6, 10.9); pigeon(x, 10.3, 11.4);
  ludingS(x, 7.5, 10.2);
  furnaceS(x, 2.4, 3.8, 10.4, 11.6, 30);
  wallBox(x, 12.6, 14.2, 10.4, 11.8, 0, 16, { doors: [[13.05, .7, 12]] }); roof(x, 12.6, 14.2, 10.4, 11.8, 16, 28, C.tile, { ov: .3, sheng: 2, yanUp: 6 });
  { [[12.9, 11.85], [13.9, 11.85]].forEach(([i, j]) => { const [u, v] = at(i, j, 14); R(x, u - 1, v, 3, 4, C.shu); P(x, u, v + 4, C.nail[1]); }); }
  postS(x, 1, 10.5); postS(x, 14, 10.5);
  personS(x, 6.6, 11.4, '#5f7fa3', true); personS(x, 8.6, 11.6, '#b07a52', true); personS(x, 11.2, 12.1, '#7d8f5c', false);
  postS(x, 1, 12); postS(x, 14, 12);
  // 一對旗杆（紅旗、黃旗）、更多香客
  [[5.2, 11.9, C.red], [9.8, 11.9, C.yellow]].forEach(([i, j, c]) => { const [u, v] = at(i, j); R(x, u - 2, v - 3, 5, 3, C.stone[1]); R(x, u, v - 58, 1, 56, '#7c5230'); P(x, u, v - 59, C.nail[1]); for (let k = 0; k < 14; k++) R(x, u + 1, v - 56 + k, 8 - Math.round(k * .2) + Math.round(Math.sin(k / 2)), 1, k % 5 === 0 ? c[0] : c[1]); });
  personS(x, 5.6, 10.8, '#c9a24a', true); personS(x, 9.6, 10.9, '#5f7fa3', false); personS(x, 4.2, 12, '#a86a6a', false); personS(x, 12.4, 10.6, '#6b7a8f', true);
  paifangS(x, 4, 11, 12.6);
  treeS(x, .4, 12.4, 34, 22, 18, true); for (let k = 0; k < 2; k++) { const [u, v] = at(1.6 + k * .7, 12.6); R(x, u - 3, v - 3, 7, 2, C.stone[1]); }   // 老榕＋石椅（前景框）
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, 11.5, 19.8, BJ - .6);
  IOFF = 4; JB = 3;
  if (!night) return x;
  // ---- 夜 ----
  x.save(); x.globalCompositeOperation = 'multiply'; JOFF = 3.6; x.fillStyle = '#56679e'; x.fillRect(0, 0, W, H); x.restore();
  const G = (i, j, z, r, col, k = 1) => { const [u, v] = iso(i, j, z); glow(x, u, v, r, col, k); };
  LANT.forEach(i => { G(i, 8.95, 31, 7, '#ffd27a'); const [u, v] = at(i, 8.95, 34); R(x, u - 1, v + 1, 2, 4, '#ffd27a'); });
  [[1, 9], [14, 9], [1, 10.5], [14, 10.5], [1, 12], [14, 12]].forEach(([i, j]) => { const [u, v] = at(i, j); R(x, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(x, u, v - 18, 6, '#f6cd72'); });
  G(7.5, 10.2, 14, 8, '#ff9a3c'); G(3.1, 11.6, 8, 5, '#ff8a3c');
  for (let i = 1.6; i < 13.4; i += .6) { const [u, v] = at(i, 8.6, 4); x.save(); x.globalAlpha = .25; R(x, u, v - 26, 1, 26, '#ffcf8a'); x.restore(); }   // 龍柱、門神由下往上的暖光
  for (const [i0, i1, j, z, jo] of [[1.6, 5.6, 7.5, 58, 3.6], [9.4, 13.4, 7.5, 58, 3.6], [5.7, 9.3, 7.5, 74, 3.6], [4.9, 10.1, 4.2, 100, 0], [1.6, 13.8, 1.6, 80, 0]]) for (let i = i0; i <= i1; i += .35) { JOFF = jo; const [u, v] = at(i, j, z); x.save(); x.globalAlpha = .6; P(x, u, v - 4, '#ffe08a'); x.restore(); }   // 屋脊 LED
  { const [u, v] = at(7.5, 12.6, 23); R(x, u - 4, v, 8, 2, '#ffe9a8'); }
  IOFF = 0; JB = 0; JOFF = 0; for (let k = 0; k < 3; k++) for (let q = 0; q < 10; q++) { const [u, v] = at(10.8 + k * .7, 23.6, -16); x.save(); x.globalAlpha = .45; P(x, u + (q % 2), v + 4 + q, '#ffcf7a'); x.restore(); }
  IOFF = 4; JB = 3; JOFF = 3.6;
  JOFF = 3.6;
  // 五種燈
  { faceF(x, 6.95, 8.05, 8.62, 5, 27, '#ffe7a0'); faceF(x, 6.95, 8.05, 8.62, 23, 27, '#a52e22'); for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const [u, v] = iso(7.02 + c * .14, 8.62, 8 + r * 4); P(x, u, v, '#fff8e0'); } G(7.5, 8.7, 16, 16, '#fff3c8', 1.3); JOFF = 0; faceF(x, 6.9, 8.1, 5.32, 9, 41, '#ffe7a0'); [[5.2, 1], [8.8, 1]].forEach(([a, w]) => faceF(x, a, a + w, 5.32, 9, 35, '#ffd98a')); for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const [u, v] = iso(6.95 + c * .14, 5.32, 13 + r * 5); P(x, u, v, '#fff8e0'); } G(7.5, 5.4, 24, 20, '#fff3c8', 1.1); G(7.5, 6.2, 40, 26, '#fff3c8', .8); G(7.5, 5.4, 72, 30, '#fff3c8', .9); JOFF = 3.6; }   // 光明：中門裡的燈牆＋天井往上的光
  G(13.4, 11.1, 10, 14, '#ffc94a'); { const [u, v] = at(13.4, 11.8, 6); R(x, u - 2, v - 4, 4, 6, '#ffd970'); }   // 財神：福德祠
  JOFF = 0; G(13.6, 1.6, 50, 12, '#dff0ff'); G(14.4, 1, 38, 5, '#dff0ff'); [12.2, 12.8, 13.4].forEach(i => { const [u, v] = at(i, 2.2, 50); P(x, u, v, '#dff0ff'); P(x, u, v + 1, '#dff0ff'); });   // 文昌：後殿右＋敬字亭
  JOFF = 3.6; { const [u, v] = at(.8, 9.2, 30); [[-6, 0], [-1, 2], [5, -1], [8, 1]].forEach(([a, b]) => P(x, u + a, v - 3 + b, '#ff9aae')); glow(x, u, v - 6, 14, '#ff9aae'); }   // 月老：姻緣樹
  JOFF = 0; G(1.6, 1.6, 50, 18, '#ff8a4c'); [2, 2.6, 3.2].forEach(i => { const [u, v] = at(i, 2.2, 50); P(x, u, v, '#ff8a4c'); P(x, u, v + 1, '#ff8a4c'); });   // 太歲：後殿左
  JOFF = 0; G(7.5, 7.4, 8, 5, '#ff9a3c');   // 天井的小香爐
  IOFF = 0; JB = 0; frontPostsGlow(x, 11.5, 19.8, BJ - .6);
  return x;
}

// ===== 功德嶼・前三階的 2.5D（2026-12-02 使用者：「這個可以，其他等級的我也想看」）=====
// 跟活菩薩同一張畫布（420 × 340）、同一個比例，島放在同一個中心：一階一階看得出廟和島在長大
function centerOn(Iw, Jd) { OX = Math.round(300 - (Iw - Jd) * 6); OY = Math.round(262 - (Iw + Jd) * 3); JOFF = 0; IOFF = 0; JB = 0; }
// 大島（第二階以後）：周圍留空地，前面中軸 stairs 有石階下海；kind：'sand' 沙土、'coral' 前面咕咾石、'stone' 前面石堤
function bigIsland(x, Iw, Jd, kind, stairs) {
  const fr = kind === 'stone' ? C.stone : kind === 'coral' ? C.coral : ['#d8c18b', '#c4ab74', '#a68f5c'], sd = kind === 'sand' ? ['#c9b07a', '#b39a64', '#957e4e'] : C.coral;
  faceF(x, 0, Iw, Jd, -16, 0, fr[1]); faceS(x, Iw, 0, Jd, -16, 0, sd[2]);
  if (kind === 'stone') { for (let z = -14; z < 0; z += 4) lineI(x, [0, Jd, z], [Iw, Jd, z], C.stone[3]); faceF(x, 0, Iw, Jd, -2, 0, C.stone[0]); }
  for (let k = 0; k < (Iw + Jd) * 14; k++) { const i = hash(k, 3) * Iw, z = -hash(3, k) * 15; const [u, v] = iso(i, Jd, z); P(x, u, v, kind === 'sand' ? fr[0] : fr[2]); const j = hash(k, 9) * Jd; const [u2, v2] = iso(Iw, j, z); P(x, u2, v2, sd[1]); }
  topQ(x, 0, Iw, 0, Jd, 0, K.g1); for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  if (kind !== 'stone') { topQ(x, 0, Iw, Jd - .6, Jd, .01, K.sand); topQ(x, Iw - .6, Iw, 0, Jd, .01, K.sand); }
  else { for (let i = 0; i < Iw; i += .25) { if (Math.abs(i - stairs[0]) < 1.1) continue; const [u, v] = iso(i, Jd - .05, 0); R(x, u, v - 4, 3, 1, C.stone[0]); if (Math.round(i * 4) % 2 === 0) R(x, u, v - 5, 2, 5, C.stone[1]); } }
  const [si] = stairs; for (let k = 0; k < 4; k++) { faceF(x, si - 1, si + 1, Jd + k * .3 + .3, -4 - k * 4, -k * 4, k % 2 ? fr[2] : fr[1]); topQ(x, si - 1, si + 1, Jd + k * .3, Jd + k * .3 + .3, -k * 4, fr[0]); }
  for (let k = 0; k < (Iw + Jd) * 3; k++) { const t = k / ((Iw + Jd) * 3); const [u, v] = t < Iw / (Iw + Jd) ? iso(t * (Iw + Jd), Jd, -16) : iso(Iw, (t * (Iw + Jd) - Iw), -16); P(x, u, v + 1, '#f4fcfa'); P(x, u + 2, v + 2, '#f4fcfa'); }
}
// 島上的庭園樹：在廟（BLOCK）以外的空地撒，避開路（avoid：[i, j, 半徑]）；種類輪流：榕、雞蛋花、龍柏、一般的樹
function gardenTrees(Iw, Jd, B, seed, avoid) {
  const out = [];
  for (let k = 0; k < 400 && out.length < Math.round(Iw * Jd / 14); k++) {
    const i = .8 + hash(k, seed) * (Iw - 1.6), j = .8 + hash(seed, k) * (Jd - 1.8);
    if (i > B[0] - .8 && i < B[2] + .8 && j > B[1] - .8 && j < B[3] + .8) continue;
    if (avoid.some(([a, b, r]) => Math.hypot(i - a, j - b) < r) || Math.abs(j - avoid[0][1]) < .9 || (Math.abs(i - avoid[1][0]) < 1.2 && j > B[3])) continue;
    if (out.some(([a, b]) => Math.hypot(i - a, j - b) < 1.7)) continue;
    out.push([i, j, ['tree', 'frangi', 'juniper', 'tree', 'banyan'][out.length % 5]]);
  }
  return out.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
}
function gardenTree(x, [i, j, k]) { if (k === 'frangi') frangiS(x, i, j); else if (k === 'juniper') juniperS(x, i, j); else if (k === 'banyan') treeS(x, i, j, 32, 15, 12, true); else treeS(x, i, j, 24, 10, 8, false); }
function frontPosts(x, i, j0, j1) { for (let j = j0 + .6; j < j1; j += 1.4) { postS(x, i - 1.3, j); postS(x, i + 1.3, j); } }
function frontPostsGlow(x, i, j0, j1) { for (let j = j0 + .6; j < j1; j += 1.4) [i - 1.3, i + 1.3].forEach(a => { const [u, v] = at(a, j); R(x, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(x, u, v - 18, 6, '#f6cd72'); }); }
function skySea(x, W, H) { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { let c; if (b < 92) { const t = b / 92; c = t < .5 ? ((a + b) % 2 && t > .45 ? '#bfe3ec' : '#a9d8e8') : (t < .85 ? '#c9e9ef' : '#e2f3f2'); } else { const t = (b - 92) / (H - 92); c = t < .1 ? '#9ee6dc' : t < .35 ? ((a + b) % 2 && t < .14 ? '#9ee6dc' : '#5ec8d6') : t < .7 ? '#3fb0c9' : '#2b93b8'; if (hash(a, b) > .985) c = '#f4fcfa'; } P(x, a, b, c); } }
// 島：草地頂面＋側面（前兩階是沙土、第三階前面是咕咾石）
function slab(x, Iw, Jd, kind) {
  const front = kind === 'coral' ? C.coral : ['#d8c18b', '#c4ab74', '#a68f5c'], side = kind === 'coral' ? C.coral : ['#c9b07a', '#b39a64', '#957e4e'];
  faceF(x, 0, Iw, Jd, -14, 0, front[1]); faceS(x, Iw, 0, Jd, -14, 0, side[2]);
  for (let k = 0; k < Iw * Jd * 3; k++) { const i = hash(k, 3) * Iw, z = -hash(3, k) * 13; const [u, v] = iso(i, Jd, z); P(x, u, v, kind === 'coral' ? C.coral[2] : front[0]); const j = hash(k, 9) * Jd; const [u2, v2] = iso(Iw, j, z); P(x, u2, v2, kind === 'coral' ? C.coral[2] : side[1]); }
  topQ(x, 0, Iw, 0, Jd, 0, K.g1); for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  // 沙灘一圈（前兩邊）
  topQ(x, 0, Iw, Jd - .5, Jd, .01, K.sand); topQ(x, Iw - .5, Iw, 0, Jd, .01, K.sand);
  for (let k = 0; k < (Iw + Jd) * 3; k++) { const t = k / ((Iw + Jd) * 3); const [u, v] = t < Iw / (Iw + Jd) ? iso(t * (Iw + Jd), Jd, -14) : iso(Iw, (t * (Iw + Jd) - Iw), -14); P(x, u, v + 1, '#f4fcfa'); P(x, u + 2, v + 2, '#f4fcfa'); }
}
function woodBridgeIso(x, j0, j1, wide) { qI(x, [[-4, j0, 0], [.2, j0, 0], [.2, j1, 0], [-4, j1, 0]], K.wood); for (let i = -4; i < .2; i += .35) lineI(x, [i, j0, .01], [i, j1, .01], K.wood2); faceF(x, -4, .2, j1, -3, 0, K.wood2); [[-3.6, j1], [-1.8, j1], [-3.6, j0], [-1.8, j0]].forEach(([i, j]) => { const [u, v] = at(i, j); R(x, u, v - 6, 2, 10, K.post); }); lineI(x, [-4, j1, 5], [.2, j1, 5], '#d9cba5'); }
function pavingIso(x, i0, i1, j0, j1, col = '#ddd5c7') { topQ(x, i0, i1, j0, j1, .01, col); for (let i = i0 + .5; i < i1; i += .5) lineI(x, [i, j0, .01], [i, j1, .01], C.stone[3]); for (let j = j0 + .5; j < j1; j += .5) lineI(x, [i0, j, .01], [i1, j, .01], C.stone[3]); }
function pathIso(x, pts) { for (let k = 0; k < pts.length - 1; k++) { const [a, b] = pts[k], [c, d] = pts[k + 1]; const n = Math.ceil(Math.hypot(c - a, d - b) / .35); for (let t = 0; t <= n; t++) { const i = a + (c - a) * t / n, j = b + (d - b) * t / n; topQ(x, i - .2, i + .2, j - .15, j + .15, .02, t % 2 ? '#d6cfc2' : C.stone[0]); } } }
function juniperS(x, i, j) { const [u, v] = at(i, j); R(x, u - 1, v - 4, 2, 4, '#6e4f33'); for (let k = 0; k < 9; k++) { const w = Math.round(3 + Math.sin(k / 8 * Math.PI) * 3); R(x, u - w, v - 6 - k * 2, w * 2, 2, k % 2 ? '#3d5f3a' : '#4e7347'); P(x, u - w, v - 6 - k * 2, '#6f9564'); } }
function frangiS(x, i, j) { treeS(x, i, j, 16, 8, 6, false); const [u, v] = at(i, j); [[-4, -14], [2, -16], [5, -12], [-1, -11], [-6, -10]].forEach(([a, b]) => { P(x, u + a, v + b, '#fbf6ea'); P(x, u + a + 1, v + b, '#f4d36b'); }); }
function nightOver(x, W, H) { x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#56679e'; x.fillRect(0, 0, W, H); x.restore(); }
const G2 = (x, i, j, z, r, col, k = 1) => { const [u, v] = iso(i, j, z); glow(x, u, v, r, col, k); };

// ---- 善信：老榕樹下的土地公祠（島 9 × 8）----
function isoLv1(id, night) {
  const { x, W, H } = make(id); const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); woodBridgeIso(x, 6, 7);
  pathIso(x, [[.2, 6.5], [3.5, 6.5], [5, 5.6], [5, 4.6]]);
  treeS(x, 2.2, 1.8, 40, 26, 22, true);   // 老榕（這一階的主角）
  juniperS(x, 7.6, 1.6);
  plinth(x, 3.3, 6.7, 2.3, 4.2, 3);
  wallBox(x, 3.5, 6.5, 2.5, 4, 3, 21, { doors: [[4.6, .8, 13]], beam: true });
  [[4.3, 4.02], [5.6, 4.02]].forEach(([i, j]) => { faceF(x, i, i + .18, j, 6, 16, C.red[1]); const [u, v] = at(i + .09, j, 12); P(x, u, v, C.nail[1]); });   // 對聯
  roof(x, 3.5, 6.5, 2.5, 4, 21, 33, C.tile, { sheng: 2, yanUp: 6, xie: false });
  { const [u, v] = at(5, 3.25, 33); R(x, u - 1, v - 5, 3, 3, C.nail[1]); P(x, u - 1, v - 5, C.nail[0]); }   // 脊中寶珠
  const FIVE5 = [3.8, 4.4, 5, 5.6, 6.2]; FIVE5.forEach(i => { const [u, v] = at(i, 4.35, 19); R(x, u - 1, v, 3, 4, C.red[1]); P(x, u, v + 4, C.nail[1]); });   // 簷下五顆小燈
  { const [u, v] = at(5, 4.9); R(x, u - 6, v - 7, 12, 2, '#7c5230'); R(x, u - 5, v - 5, 1, 5, '#5e3c22'); R(x, u + 4, v - 5, 1, 5, '#5e3c22'); [[-3, '#e46a5c'], [0, '#f2c14e'], [3, '#9fc46a']].forEach(([a, c]) => P(x, u + a, v - 8, c)); }   // 供桌、三顆水果
  { const [u, v] = at(5, 5.4); R(x, u - 2, v - 5, 5, 4, C.bronze[1]); P(x, u - 2, v - 5, C.bronze[0]); for (let k = 0; k < 9; k++) P(x, u + Math.round(Math.sin(k / 2)), v - 7 - k, 'rgba(240,236,228,.7)'); }   // 香爐
  furnaceS(x, 1.6, 2.4, 4.6, 5.4, 16);
  personS(x, 4.4, 5.8, '#7d8f5c', true);
  if (!night) return; nightOver(x, W, H);
  const LC = ['#ff8a4c', '#ff9aae', '#fff3c8', '#ffc94a', '#dff0ff']; FIVE5.forEach((i, k) => { const [u, v] = at(i, 4.35, 19); R(x, u, v + 1, 1, 2, LC[k]); G2(x, i, 4.35, 17, 6, LC[k]); });
  G2(x, 5, 4.05, 9, 8, '#fff3c8'); faceF(x, 4.6, 5.4, 4.02, 3, 16, '#ffe7a0'); G2(x, 5, 5.4, 4, 5, '#ff9a3c'); G2(x, 2, 5.4, 4, 4, '#ff8a3c');
}
// ---- 功德主：單殿小廟（島 11 × 10）----
function isoLv2(id, night) {
  const { x, W, H } = make(id); const BI = 17, BJ = 16; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'sand', [8.5, BJ]); woodBridgeIso(x, 12, 13);
  const BLOCK = [3, 3, 14, 13]; pathIso(x, [[.2, 12.5], [8.5, 12.5]]); pathIso(x, [[8.5, 13], [8.5, BJ - .3]]);
  const TREES = gardenTrees(BI, BJ, BLOCK, 17, [[8.5, 12.5, 1.6], [8.5, 14.5, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 3; JB = 3; topQ(x, 0, 11, 0, 10, .005, '#9bb070');
  treeS(x, 1.2, 1.4, 44, 26, 22, true); juniperS(x, 3, .6); juniperS(x, 8.6, .6); frangiS(x, 10, 3.4);
  pavingIso(x, 1.2, 9.8, 6, 9.2); topQ(x, 4.8, 6.2, 6, 9.5, .02, '#efe9de');
  plinth(x, 2.6, 8.4, 1.8, 4.8, 5); steps(x, 4.8, 6.2, 4.8, 3, 5);
  wallBox(x, 3, 8, 2, 4.5, 5, 34, { doors: [[4.9, 1.2, 22, true], [3.6, .8, 18], [6.6, .8, 18]], pillars: [4.6, 6.4], plaque: [5, 1], beam: true });
  roof(x, 3, 8, 2, 4.5, 34, 54, C.tile, { sheng: 3, yanUp: 8, rows: 4 });
  { const [u, v] = at(5.5, 3.25, 54); R(x, u - 1, v - 8, 3, 6, C.nail[1]); P(x, u, v - 9, C.nail[0]); dragonS(x, u - 12, v - 3, 9, 1); dragonS(x, u + 12, v - 3, 9, -1); }   // 葫蘆＋兩條小龍
  [[4.6, 5.9], [6.3, 5.9]].forEach(([i, j]) => faceF(x, i, i + .14, j, 5, 26, C.red[1])); roof(x, 4.4, 6.6, 4.6, 5.9, 26, 34, C.tile, { ov: .3, xie: false, yan: false, sheng: 1, rows: 2 });   // 拜亭（捲棚）
  lionS(x, 4.1, 6.4, false); lionS(x, 6.9, 6.4, true);
  ludingS(x, 5.5, 7.4);
  furnaceS(x, 1.4, 2.4, 6.8, 7.8, 20);
  wallBox(x, 8.6, 9.8, 6.8, 7.9, 0, 13, { doors: [[9, .5, 10]] }); roof(x, 8.6, 9.8, 6.8, 7.9, 13, 23, C.tile, { ov: .25, sheng: 1, yanUp: 5, xie: false }); [[8.8, 7.95], [9.6, 7.95]].forEach(([i, j]) => { const [u, v] = at(i, j, 11); R(x, u - 1, v, 3, 3, C.shu); });   // 福德祠（土地公遷位）
  [[1.6, 6.4], [9.4, 6.4], [1.6, 8.8], [9.4, 8.8]].forEach(([i, j]) => postS(x, i, j));
  personS(x, 5.0, 8.2, '#5f7fa3', true); personS(x, 7.2, 8.6, '#b07a52', false);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); IOFF = 3; JB = 3;
  if (!night) return; nightOver(x, W, H);
  faceF(x, 4.9, 6.1, 4.52, 5, 27, '#ffe7a0'); G2(x, 5.5, 4.6, 14, 14, '#fff3c8', 1.2);   // 光明：正殿
  G2(x, 3.4, 4.5, 24, 8, '#ff8a4c'); G2(x, 7.6, 4.5, 24, 8, '#dff0ff');                      // 太歲（左窗）、文昌（右窗）
  { const [u, v] = at(1.2, 1.4, 30); for (let k = -10; k <= 10; k++) P(x, u + k, v + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(x, u, v, 14, '#ff9aae'); }   // 月老：老榕綁紅線
  G2(x, 9.2, 7.95, 6, 10, '#ffc94a');                                                          // 財神：福德祠
  [[1.6, 6.4], [9.4, 6.4], [1.6, 8.8], [9.4, 8.8]].forEach(([i, j]) => { const [u, v] = at(i, j); glow(x, u, v - 18, 6, '#f6cd72'); });
  G2(x, 5.5, 7.4, 14, 7, '#ff9a3c'); G2(x, 1.9, 7.8, 6, 4, '#ff8a3c');
}
// ---- 大護法：三川殿＋正殿、鐘鼓樓（島 13 × 13）----
function isoLv3(id, night) {
  const { x, W, H } = make(id); const BI = 21, BJ = 20; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'coral', [10.5, BJ]); woodBridgeIso(x, 15.3, 16.3);
  const BLOCK = [4, 3, 17, 16]; pathIso(x, [[.2, 15.8], [10.5, 15.8]]); pathIso(x, [[10.5, 16], [10.5, BJ - .3]]);
  const TREES = gardenTrees(BI, BJ, BLOCK, 23, [[10.5, 15.8, 1.8], [10.5, 18, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 4; JB = 3; topQ(x, 0, 13, 0, 13, .005, '#9bb070');
  for (let k = 0; k < 5; k++) treeS(x, 1.4 + k * 2.6, .5, 44 + (k % 2) * 8, 14, 11, false);   // 後山一排樹（有樹幹，不會浮在空中）
  treeS(x, .8, 9, 30, 16, 13, true);
  pavingIso(x, 2, 11, 5.2, 7.6, '#e4ddd0');   // 天井
  pavingIso(x, .8, 12.2, 9.2, 12.4); topQ(x, 5.8, 7.2, 9.2, 12.8, .02, '#efe9de');
  // 正殿
  plinth(x, 3.2, 9.8, 1.4, 4.4, 6); steps(x, 5.8, 7.2, 4.4, 3, 6);
  wallBox(x, 3.6, 9.4, 1.8, 4, 6, 42, { doors: [[5.9, 1.2, 26, true], [4.4, .9, 22], [7.7, .9, 22]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true });
  roof(x, 3.6, 9.4, 1.8, 4, 42, 70, C.tile, { sheng: 4, yanUp: 9, rows: 5, gold: true });
  { const [u, v] = at(6.5, 2.9, 70); pagodaS(x, u, v - 2); dragonS(x, u - 18, v - 4, 14, 1); dragonS(x, u + 18, v - 4, 14, -1); }   // 雙龍拜塔
  [[5.6, 5.4], [7.3, 5.4]].forEach(([i, j]) => faceF(x, i, i + .14, j, 6, 30, C.red[1])); roof(x, 5.4, 7.6, 4.2, 5.4, 30, 38, C.tile, { ov: .3, xie: false, yan: false, sheng: 1, rows: 2 });   // 拜亭
  // 兩側護廊
  wallBox(x, .6, 1.8, 1.6, 8, 0, 20, { win: true }); roofJ(x, .6, 1.8, 1.6, 8, 20, 30);
  wallBox(x, 11.2, 12.4, 1.6, 8, 0, 20, { win: true }); roofJ(x, 11.2, 12.4, 1.6, 8, 20, 30);
  towerS(x, 0, 1.4, 7.8, 9.2, false);   // 鼓樓（左）
  // 三川殿：中段抬高（單簷）
  plinth(x, 1.6, 11.4, 7.6, 9.6, 4); steps(x, 5.6, 7.4, 9.6, 3, 4);
  wallBox(x, 1.8, 11.2, 7.8, 9.4, 4, 34, { doors: [[5.9, 1.2, 24, true], [4.3, .9, 20, true], [7.8, .9, 20, true]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true });
  roof(x, 1.8, 4.9, 7.8, 9.4, 34, 52, C.tile, { sheng: 2, yanUp: 7 }); roof(x, 8.1, 11.2, 7.8, 9.4, 34, 52, C.tile, { sheng: 2, yanUp: 7 });
  wallBox(x, 4.8, 8.2, 8, 9.2, 34, 40, {}); faceF(x, 4.8, 8.2, 9.2, 34, 40, C.ridge[1]);
  roof(x, 4.8, 8.2, 7.8, 9.4, 40, 62, C.tile, { sheng: 3, yanUp: 8, gold: true });
  { const [u, v] = at(6.5, 8.6, 62); pearlS(x, u, v - 5); dragonS(x, u - 14, v - 4, 11, 1); dragonS(x, u + 14, v - 4, 11, -1); }   // 雙龍搶珠
  const LANT3 = [3.2, 5.0, 6.5, 8.0, 9.8]; LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); });
  towerS(x, 11.6, 13, 7.8, 9.2, true);   // 鐘樓（右）
  lionS(x, 5.1, 10.1, false); lionS(x, 8, 10.1, true);
  ludingS(x, 6.5, 11);
  furnaceS(x, 1.6, 2.8, 10.6, 11.6, 24);
  wallBox(x, 10.4, 11.8, 10.4, 11.6, 0, 15, { doors: [[10.85, .6, 11]] }); roof(x, 10.4, 11.8, 10.4, 11.6, 15, 26, C.tile, { ov: .25, sheng: 1, yanUp: 5, xie: false }); [[10.6, 11.65], [11.5, 11.65]].forEach(([i, j]) => { const [u, v] = at(i, j, 13); R(x, u - 1, v, 3, 3, C.shu); });
  [[1, 9.8], [12, 9.8], [1, 11.6], [12, 11.6]].forEach(([i, j]) => postS(x, i, j));
  personS(x, 5.9, 11.8, '#5f7fa3', true); personS(x, 7.6, 12, '#b07a52', true); personS(x, 9.6, 10.9, '#7d8f5c', false);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); IOFF = 4; JB = 3;
  if (!night) return; nightOver(x, W, H);
  LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 1, v + 1, 2, 4, '#ffd27a'); G2(x, i, 9.75, 27, 7, '#ffd27a'); });
  faceF(x, 5.9, 7.1, 9.42, 4, 27, '#ffe7a0'); G2(x, 6.5, 9.5, 14, 14, '#fff3c8', 1.2); G2(x, 6.5, 4, 40, 24, '#fff3c8', .9);   // 光明：從中門看進去＋天井往上照亮正殿
  G2(x, 3.8, 3.2, 30, 10, '#ff8a4c'); G2(x, 9.2, 3.2, 30, 10, '#dff0ff');                                                     // 太歲（正殿左）、文昌（正殿右）
  { const [u, v] = at(.8, 9, 30); for (let k = -8; k <= 8; k++) P(x, u + k, v - 4 + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(x, u, v - 6, 13, '#ff9aae'); G2(x, 1.2, 4.5, 14, 8, '#ff9aae'); }   // 月老：左護廊＋老榕紅線
  G2(x, 11.1, 11.65, 7, 10, '#ffc94a');   // 財神：福德祠
  [[1, 9.8], [12, 9.8], [1, 11.6], [12, 11.6]].forEach(([i, j]) => { const [u, v] = at(i, j); glow(x, u, v - 18, 6, '#f6cd72'); });
  G2(x, 6.5, 11, 14, 8, '#ff9a3c'); G2(x, 2.2, 11.6, 8, 4, '#ff8a3c');
}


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
// ===== 前三階・第四輪（2026-12-02 三位審稿）：夜景改成 render()、配件換新、第二階正殿放大加廂房、第三階天井放寬 =====
function nightLamp(X, i, j, z, r, col) { const [u, v] = at(i, j, z); glow(X, u, v, r, col); }
// ---- 壹・善信：老榕樹下的土地公祠（島 9 × 8）----
function isoLv1(id, night) { render(id, night, (x, W, H) => {
  const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); woodBridgeIso(x, 6, 7);
  pathIso(x, [[.2, 6.5], [3.5, 6.5], [5, 5.6], [5, 4.6]]);
  treeS(x, 2.2, 1.8, 40, 26, 22, true);
  juniperS(x, 7.6, 1.6);
  plinth(x, 3.3, 6.7, 2.3, 4.2, 3);
  wallBox(x, 3.5, 6.5, 2.5, 4, 3, 21, { doors: [[4.6, .8, 13]], beam: true, sideWin: true });
  [[4.3, 4.02], [5.6, 4.02]].forEach(([i, j]) => { faceF(x, i, i + .18, j, 6, 16, C.red[1]); const [u, v] = at(i + .09, j, 12); P(x, u, v, C.nail[1]); });
  roof(x, 3.5, 6.5, 2.5, 4, 21, 32, C.tile, { sheng: 2, xie: false, main: true });
  { const [u, v] = at(5, 3.25, 32); R(x, u - 1, v - 7, 3, 3, C.nail[1]); P(x, u - 1, v - 7, C.nail[0]); }
  const FIVE5 = [3.8, 4.4, 5, 5.6, 6.2]; FIVE5.forEach(i => { const [u, v] = at(i, 4.35, 19); R(x, u - 1, v, 3, 4, C.red[1]); P(x, u, v + 4, C.nail[1]); });
  { const [u, v] = at(5, 4.9); R(x, u - 5, v, 12, 1, SH); R(x, u - 6, v - 7, 12, 2, '#7c5230'); R(x, u - 5, v - 5, 1, 5, '#5e3c22'); R(x, u + 4, v - 5, 1, 5, '#5e3c22'); [[-3, '#e46a5c'], [0, '#f2c14e'], [3, '#9fc46a']].forEach(([a, c]) => P(x, u + a, v - 8, c)); }
  { const [u, v] = at(5, 5.4); R(x, u - 2, v, 6, 1, SH); R(x, u - 2, v - 5, 5, 4, C.bronze[1]); P(x, u - 2, v - 5, C.bronze[0]); puffs(x, u, v - 8, 2); }
  furnaceS(x, 1.5, 2.2, 4.6, 5.3, 22);
  incensePeople(x, [[4.4, 5.8, '#7d8f5c', true]]);
  return X => {
    const LC = ['#ff8a4c', '#ff9aae', '#fff3c8', '#ffc94a', '#dff0ff']; FIVE5.forEach((i, k) => { const [u, v] = at(i, 4.35, 19); R(X, u, v + 1, 1, 2, LC[k]); nightLamp(X, i, 4.35, 17, 4, LC[k]); });
    latticeDoor(X, 4.6, .8, 4, 3, 13); nightLamp(X, 5, 4.1, 9, 6, '#fff3c8'); nightLamp(X, 5, 5.4, 5, 3, '#ff9a3c'); nightLamp(X, 1.85, 5.3, 4, 3, '#ff8a3c');
  };
}); }
// ---- 貳・功德主：單殿小廟（島 17 × 16）。審稿：跟第一階差太少 → 殿身加寬加深、兩側加廂房、拜亭、龍陛 ----
function isoLv2(id, night) { render(id, night, (x, W, H) => {
  const BI = 17, BJ = 16; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'sand', [8.5, BJ]); woodBridgeIso(x, 12, 13);
  const BLOCK = [3, 3, 14, 13]; pathIso(x, [[.2, 12.5], [8.5, 12.5]]); wideAxis(x, 8.5, 13, BJ - .2, .6);
  const TREES = gardenTrees(BI, BJ, BLOCK, 17, [[8.5, 12.5, 1.6], [8.5, 14.5, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 3; JB = 3; topQ(x, 0, 11, 0, 10, .005, '#9bb070');
  treeS(x, 1.0, 1.0, 40, 22, 18, false); juniperS(x, 9.8, .6); juniperS(x, 10.4, 1.4);
  pavingIso(x, .8, 10.2, 5.6, 9.4); topQ(x, 4.8, 6.2, 5.6, 9.6, .02, '#efe9de');
  wallBox(x, .6, 2.2, 1.6, 5.4, 0, 18, { win: true }); roofJ(x, .6, 2.2, 1.6, 5.4, 18, 28);   // 虎邊廂房
  plinth(x, 2.4, 8.6, 1.4, 4.9, 5);
  wallBox(x, 2.8, 8.2, 1.7, 4.5, 5, 36, { doors: [[4.9, 1.2, 23, true], [3.5, .9, 19], [6.6, .9, 19]], pillars: [4.6, 6.4, 3.2, 7.8], plaque: [5, 1], beam: true, sideWin: true });
  roof(x, 2.8, 8.2, 1.7, 4.5, 36, 54, C.tile, { sheng: 3, rows: 4, gold: true, main: true });
  { const [u, v] = at(5.5, 3.1, 54); R(x, u - 1, v - 10, 3, 6, C.nail[1]); P(x, u, v - 11, C.nail[0]); dragonM(x, u - 14, v - 5, 11, 1); dragonM(x, u + 14, v - 5, 11, -1); }
  wallBox(x, 8.8, 10.4, 1.6, 5.4, 0, 18, { win: true, sideWin: true }); roofJ(x, 8.8, 10.4, 1.6, 5.4, 18, 28);   // 龍邊廂房
  steps(x, 4.8, 6.2, 4.9, 3, 5, true);
  baiting(x, 4.5, 6.5, 5.0, 5.9, 0, 26, C.tile);
  lionS(x, 4.2, 6.6, false); lionS(x, 6.8, 6.6, true);
  ludingS(x, 5.5, 7.6);
  furnaceS(x, 1.3, 2.0, 7.0, 7.7, 26);
  fudeShrine(x, 8.8, 10.0, 6.9, 8.0, 13);
  [[1.4, 9], [9.6, 9]].forEach(([i, j]) => postS(x, i, j));
  incensePeople(x, [[5.0, 8.4, '#5f7fa3', true], [6.6, 8.7, '#b07a52', true], [3.4, 8.9, '#a86a6a', false]]);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t));
  return X => {
    IOFF = 3; JB = 3;
    latticeDoor(X, 4.9, 1.2, 4.5, 5, 23); nightLamp(X, 5.5, 4.6, 12, 8, '#fff3c8');                       // 光明：正殿
    faceF(X, .9, 1.4, 5.41, 7, 12, '#ff9a5c'); nightLamp(X, 1.2, 5.4, 10, 5, '#ff8a4c');                   // 太歲：虎邊廂房的窗
    faceF(X, 9.1, 9.6, 5.41, 7, 12, '#e8f4ff'); nightLamp(X, 9.4, 5.4, 10, 5, '#dff0ff');                  // 文昌：龍邊廂房的窗
    { const [u, v] = at(1, 1, 26); for (let k = -6; k <= 6; k++) P(X, u + k, v + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(X, u, v, 6, '#ff9aae'); }   // 月老：樹上的紅線
    faceF(X, 9.25, 9.55, 8.01, 0, 9, '#ffd970'); nightLamp(X, 9.4, 8, 5, 5, '#ffc94a');                     // 財神：福德祠
    [[1.4, 9], [9.6, 9]].forEach(([i, j]) => { const [u, v] = at(i, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    nightLamp(X, 5.5, 7.6, 17, 5, '#ff9a3c'); nightLamp(X, 1.65, 7.7, 4, 3, '#ff8a3c');
    IOFF = 0; JB = 0;
  };
}); }
// ---- 參・大護法：三川殿＋正殿、鐘鼓樓（島 21 × 22）。審稿：天井太窄 → 三川殿以前整排往前 2.2 格；屋頂坡度放緩 ----
function isoLv3(id, night) { render(id, night, (x, W, H) => {
  const BI = 21, BJ = 22; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'coral', [10.5, BJ]); woodBridgeIso(x, 17.5, 18.5);
  const BLOCK = [4, 3, 17, 18.2]; pathIso(x, [[.2, 18], [9.6, 18]]); wideAxis(x, 10.5, BLOCK[3], BJ - .2, .8);
  const TREES = gardenTrees(BI, BJ, BLOCK, 23, [[10.5, 18, 1.8], [10.5, 20, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 4; JB = 3; const DJ = 2.2; JOFF = 0;
  topQ(x, 0, 13, 0, 13 + DJ, .005, '#9bb070');
  for (let k = 0; k < 5; k++) { const [u, v] = iso(1.4 + k * 2.6, .1, 34 + (k % 2) * 6); canopy(x, u, v, 13, 11, LEAF); }
  pavingIso(x, 2, 11, 5.2, 7.6 + DJ, '#e4ddd0');
  wallBox(x, .6, 1.8, 1.6, 8 + DJ, 0, 20, { win: true }); roofJ(x, .6, 1.8, 1.6, 8 + DJ, 20, 30);
  wallBox(x, 11.2, 12.4, 1.6, 8 + DJ, 0, 20, { win: true, sideWin: true }); roofJ(x, 11.2, 12.4, 1.6, 8 + DJ, 20, 30);
  // 正殿
  plinth(x, 3.2, 9.8, 1.4, 4.4, 6);
  wallBox(x, 3.6, 9.4, 1.8, 4, 6, 42, { doors: [[5.9, 1.2, 26, true], [4.4, .9, 22, true], [7.7, .9, 22, true]], pillars: [5.6, 7.4, 4.2, 8.8], plaque: [6, 1], beam: true, sideWin: true });
  roof(x, 3.6, 9.4, 1.8, 4, 42, 64, C.tile, { sheng: 4, rows: 5, gold: true, main: true });
  { const [u, v] = at(6.5, 2.9, 64); pagodaS(x, u, v - 4); dragonM(x, u - 20, v - 5, 15, 1); dragonM(x, u + 20, v - 5, 15, -1); }
  steps(x, 5.8, 7.2, 4.4, 3, 6, true);
  baiting(x, 5.4, 7.6, 4.6, 5.6, 0, 30, C.tile);
  { const [u, v] = at(6.5, 6.6); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); puffs(x, u - 1, v - 9, 2); }
  treeS(x, 2.6, 6.6, 18, 8, 6, false); treeS(x, 10.4, 6.6, 18, 8, 6, false);
  JOFF = DJ;
  towerS(x, 0, 1.4, 7.8, 9.2, false);
  plinth(x, 1.6, 11.4, 7.6, 9.6, 4);
  wallBox(x, 1.8, 11.2, 7.8, 9.4, 4, 34, { doors: [[5.9, 1.2, 24, true], [4.3, .9, 20, true], [7.8, .9, 20, true]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true, sideWin: true });
  roof(x, 1.8, 4.9, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true }); roof(x, 8.1, 11.2, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true });
  wallBox(x, 4.8, 8.2, 8, 9.2, 34, 40, { brick: false }); faceF(x, 4.8, 8.2, 9.2, 34, 40, C.ridge[1]);
  roof(x, 4.8, 8.2, 7.8, 9.4, 40, 58, C.tile, { sheng: 3, gold: true, main: true });
  { const [u, v] = at(6.5, 8.6, 58); pearlS(x, u, v - 6); dragonS(x, u - 15, v - 5, 11, 1); dragonS(x, u + 15, v - 5, 11, -1); }
  steps(x, 5.6, 7.4, 9.6, 3, 4, true);
  const LANT3 = [3.2, 5.0, 6.5, 8.0, 9.8]; LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); });
  towerS(x, 11.6, 13, 7.8, 9.2, true);
  treeS(x, .2, 10.6, 26, 12, 10, false); { const [u, v] = at(.2, 10.6, 26); for (let k = -7; k <= 7; k++) P(x, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), C.shu); }   // 姻緣樹
  lionS(x, 5.1, 10.2, false); lionS(x, 8, 10.2, true);
  ludingS(x, 6.5, 11);
  furnaceS(x, 1.8, 2.6, 11, 11.8, 30);
  fudeShrine(x, 10.4, 11.8, 10.6, 11.8, 15);
  [[1, 9.9], [12, 9.9], [1, 12.2], [12, 12.2]].forEach(([i, j]) => postS(x, i, j));
  incensePeople(x, [[5.9, 11.9, '#5f7fa3', true], [7.6, 12.1, '#b07a52', true], [9.2, 11.2, '#7d8f5c', false], [4.4, 12.4, '#a86a6a', true], [3.6, 11.0, '#c9a24a', false]]);
  paifangS(x, 4.2, 8.8, 13.0);
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, 10.5, BLOCK[3], BJ - .6);
  return X => {
    IOFF = 4; JB = 3; JOFF = DJ;
    LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(X, u - 1, v + 1, 2, 4, '#ffd27a'); glow(X, u, v + 3, 6, '#ffd27a'); });
    latticeDoor(X, 5.9, 1.2, 9.4, 4, 24); nightLamp(X, 6.5, 9.5, 14, 8, '#fff3c8');
    JOFF = 0; latticeDoor(X, 5.9, 1.2, 4, 6, 26); nightLamp(X, 6.5, 4.1, 18, 9, '#fff3c8');   // 光明：正殿
    faceF(X, .8, 1.3, 8.01 + DJ, 7, 13, '#ff9a5c'); nightLamp(X, 1.1, 8 + DJ, 10, 5, '#ff8a4c');      // 太歲：虎邊護室
    faceF(X, 11.4, 11.9, 8.01 + DJ, 7, 13, '#e8f4ff'); nightLamp(X, 11.7, 8 + DJ, 10, 5, '#dff0ff');  // 文昌：龍邊護室
    JOFF = DJ; { const [u, v] = at(.2, 10.6, 26); for (let k = -7; k <= 7; k++) P(X, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(X, u, v - 6, 6, '#ff9aae'); }   // 月老
    faceF(X, 10.95, 11.25, 11.81, 0, 11, '#ffd970'); nightLamp(X, 11.1, 11.8, 6, 5, '#ffc94a');      // 財神
    [[1, 9.9], [12, 9.9], [1, 12.2], [12, 12.2]].forEach(([i, j]) => { const [u, v] = at(i, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    nightLamp(X, 6.5, 11, 17, 5, '#ff9a3c'); nightLamp(X, 2.2, 11.8, 4, 3, '#ff8a3c');
    IOFF = 0; JB = 0; JOFF = 0; for (let j = BLOCK[3] + .6; j < BJ - .6; j += 1.4) [9.2, 11.8].forEach(a => { const [u, v] = at(a, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
  };
}); }
// ===== 廟會（2026-12-02 使用者：「可以辦廟會、獲得香油錢」；活菩薩一天 $88,888）=====
// 畫在活菩薩的島上：參道兩邊攤販紅棚、參道上的陣頭（千里眼順風耳、涼傘、神轎、鑼鼓、旗）、石階前放鞭炮、香客多一倍
function stallS(x, i, j, col, goods) {
  const i1 = i + 1.4, j1 = j + 1;
  groundShadow(x, i, i1, j, j1, .3);
  faceS(x, i1, j, j1, 0, 6, '#7c5230'); faceF(x, i, i1, j1, 0, 6, '#946640'); topQ(x, i, i1, j, j1, 6, '#b98a5c');
  for (let k = 0; k < 6; k++) { const [u, v] = at(i + .2 + hash(k, i * 9) * 1, j + .2 + hash(i * 9, k) * .6, 6); P(x, u, v - 1, goods[k % goods.length]); P(x, u + 1, v - 1, goods[(k + 1) % goods.length]); }
  [[i, j1], [i1, j1], [i1, j]].forEach(([a, b]) => { const [u, v] = at(a, b); R(x, u, v - 16, 1, 16, '#5e3c22'); });
  qI(x, [[i - .15, j - .15, 16], [i1 + .15, j - .15, 16], [i1 + .15, j1 + .15, 14], [i - .15, j1 + .15, 14]], col[1]);
  for (let a = i - .15; a < i1 + .15; a += .35) lineI(x, [a, j - .15, 16], [a, j1 + .15, 14], '#f6efe2');
  faceF(x, i - .15, i1 + .15, j1 + .15, 12, 14, col[2]); for (let a = i; a < i1 + .15; a += .3) { const [u, v] = at(a, j1 + .15, 12); P(x, u, v + 1, col[2]); }
}
function flagS(x, i, j, col, h = 30) { const [u, v] = at(i, j); R(x, u, v, 3, 1, SH); R(x, u, v - h, 1, h, '#7c5230'); for (let k = 0; k < 9; k++) R(x, u + 1, v - h + 1 + k, 9 - k, 1, k % 4 === 0 ? col[0] : col[1]); P(x, u, v - h - 1, C.nail[1]); }
function godPuppet(x, i, j, face, robe) {   // 神將：比人高兩倍，大頭、寬袍、兩隻垂下來的長袖
  const [u, v] = at(i, j); R(x, u - 4, v, 11, 2, SH);
  R(x, u - 1, v - 3, 1, 3, '#3d3d3d'); R(x, u + 2, v - 3, 1, 3, '#3d3d3d');
  R(x, u - 4, v - 18, 9, 15, robe[1]); R(x, u - 4, v - 18, 2, 15, robe[0]); R(x, u + 3, v - 18, 2, 15, robe[2]); R(x, u - 4, v - 12, 9, 2, C.nail[1]);
  R(x, u - 6, v - 17, 2, 11, robe[1]); R(x, u + 5, v - 17, 2, 11, robe[2]);
  R(x, u - 3, v - 25, 7, 7, face[1]); R(x, u - 3, v - 25, 7, 1, face[0]); P(x, u - 2, v - 22, '#f6f0e0'); P(x, u + 2, v - 22, '#f6f0e0'); P(x, u - 2, v - 21, '#1f1f1f'); P(x, u + 2, v - 21, '#1f1f1f'); R(x, u - 1, v - 19, 3, 1, C.red[2]);
  R(x, u - 4, v - 28, 9, 3, C.nail[1]); P(x, u, v - 29, C.red[1]); P(x, u - 3, v - 29, C.nail[0]); P(x, u + 3, v - 29, C.nail[0]);
}
function umbrellaS(x, i, j) { const [u, v] = at(i, j); personS(x, i, j, '#c9a24a', false); R(x, u + 2, v - 26, 1, 18, '#7c5230'); for (let k = -6; k <= 6; k++) { R(x, u + 2 + k, v - 27 + Math.round(Math.abs(k) * .4), 1, 3, Math.abs(k) % 3 ? C.red[1] : C.nail[1]); P(x, u + 2 + k, v - 24 + Math.round(Math.abs(k) * .4), C.nail[1]); } }
function sedanS(x, i, j) {   // 神轎：四個人扛、金頂紅身
  [[-.5, -.3], [.6, -.3], [-.5, .5], [.6, .5]].forEach(([a, b], k) => k < 2 && personS(x, i + a, j + b, '#f0ece4', false));
  const i0 = i - .45, i1 = i + .55, j0 = j - .3, j1 = j + .4;
  groundShadow(x, i0, i1, j0, j1, .5); lineI(x, [i - .9, j - .3, 8], [i + 1, j - .3, 8], '#7c5230'); lineI(x, [i - .9, j + .5, 8], [i + 1, j + .5, 8], '#7c5230');
  faceS(x, i1, j0, j1, 8, 20, C.red[2]); faceF(x, i0, i1, j1, 8, 20, C.red[1]); faceF(x, i0 + .25, i1 - .25, j1 + .01, 11, 18, '#ffd970');
  roof(x, i0, i1, j0, j1, 20, 26, C.gold, { ov: .12, sheng: 1, rows: 1, gold: true, wallShadow: false, yan: false, xie: false, gable: C.gold[2] });
  [[-.5, .5], [.6, .5]].forEach(([a, b]) => personS(x, i + a, j + b, '#f0ece4', false));
}
function drumCart(x, i, j) { const [u, v] = at(i, j); R(x, u - 6, v, 14, 2, SH); R(x, u - 6, v - 6, 13, 4, '#7c5230'); circ(x, u - 4, v - 1, 2, '#3d3d3d'); circ(x, u + 5, v - 1, 2, '#3d3d3d'); R(x, u - 4, v - 15, 9, 9, C.red[1]); R(x, u - 4, v - 15, 9, 2, '#efe2c8'); R(x, u - 4, v - 7, 9, 1, C.nail[1]); personS(x, i + .8, j + .3, '#5f7fa3', false); }
function firecrackers(x, i0, i1, j0, j1) {
  for (let k = 0; k < 160; k++) { const [u, v] = at(i0 + hash(k, 41) * (i1 - i0), j0 + hash(41, k) * (j1 - j0)); P(x, u, v, hash(k, k) > .3 ? C.red[1] : C.red[2]); }
  for (let k = 0; k < 4; k++) { const [u, v] = at(i0 + (k + .5) * (i1 - i0) / 4, j0 + hash(k, 7) * (j1 - j0)); x.save(); x.globalAlpha = .55; x.fillStyle = '#efe9e0'; for (let q = 0; q < 14; q++) x.fillRect(u - 5 + Math.round(hash(q, k) * 10), v - 4 - Math.round(hash(k, q) * 12), 3, 2); x.restore(); [[0, -6], [3, -9], [-3, -11]].forEach(([a, b]) => P(x, u + a, v + b, '#ffe27a')); }
}
function lanternString(x, i0, i1, j, z) { const L = []; for (let i = i0; i <= i1; i += .45) { const t = (i - i0) / (i1 - i0), zz = z - Math.sin(t * Math.PI) * 4, [u, v] = at(i, j, zz); P(x, u, v, '#5e3c22'); if (Math.round((i - i0) / .45) % 2 === 0) { R(x, u - 1, v + 1, 3, 3, EM('redlamp', C.red[1])); P(x, u, v + 4, C.nail[1]); L.push([u, v + 2]); } } return L; }
function fairExtra(x) {
  const AX = 13.5, J0 = 21.2, RED = [C.red[0], C.red[1], C.red[2]], YEL = ['#fbe39a', '#f2c14e', '#c99a2e'], GRN = ['#bfe0a8', '#7fae5c', '#557a3c'];
  const items = [], add = (i, j, f) => items.push([i + j, f]);
  // 攤販：參道兩邊各一排，退到宮燈柱外面，讓出中間給陣頭（左邊那排避開往橋的小路）
  const ST = [[AX - 4.4, 21.0], [AX - 4.4, 24.0], [AX - 4.4, 25.5], [AX + 2.6, 21.0], [AX + 2.6, 22.5], [AX + 2.6, 24.0], [AX + 2.6, 25.5]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, YEL, GRN][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  // 陣頭：由廟往外走（j 越大越前面）：鑼鼓 → 旗 → 千里眼、順風耳 → 涼傘 → 神轎
  add(AX - .6, 21.4, () => drumCart(x, AX - .6, 21.4)); add(AX + .7, 21.6, () => flagS(x, AX + .7, 21.6, [C.yellow[0], C.yellow[1]]));
  add(AX - .7, 22.7, () => godPuppet(x, AX - .7, 22.7, ['#7fc8a8', '#3f8f7a'], RED));                              // 千里眼（綠臉）
  add(AX + .7, 22.9, () => godPuppet(x, AX + .7, 22.9, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));   // 順風耳（紅臉）
  add(AX - 1.1, 23.6, () => flagS(x, AX - 1.1, 23.6, [C.red[0], C.red[1]])); add(AX + .1, 23.9, () => umbrellaS(x, AX + .1, 23.9));
  add(AX, 24.8, () => sedanS(x, AX, 24.8)); add(AX + 1.1, 25.6, () => flagS(x, AX + 1.1, 25.6, [C.green[0], C.green[1]], 26));
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.6 + hash(k, 5) * .9), j = J0 + hash(5, k) * 5.2, c = ['#5f7fa3', '#b07a52', '#7d8f5c', '#a86a6a', '#c9a24a', '#8a6a9a'][k % 6]; add(i, j, () => personS(x, i, j, c, k % 4 === 0)); }
  firecrackers(x, AX - 1.4, AX + 1.4, 26.1, 26.9);
  items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  const strings = [lanternString(x, AX - 2.2, AX + 2.2, 22.0, 32), lanternString(x, AX - 2.2, AX + 2.2, 24.4, 32)];
  return X => {   // 晚上：攤販棚下一顆燈泡、燈籠串亮
    ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + .5, 13); R(X, u, v, 2, 2, '#fff0b8'); glow(X, u, v + 3, 6, '#ffcf7a'); });
    strings.flat().forEach(([u, v]) => { R(X, u - 1, v, 2, 2, '#ffd27a'); glow(X, u, v, 3, '#ff9a5c', .8); });
  };
}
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
    IOFF = 0; JB = 0; JOFF = 0;   // 海面倒影拿掉了（2026-12-02 搬上山）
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
// ===== 第六輪（2026-12-02 三位審稿，使用者「九條整批改」）=====
// 活菩薩三川殿：中門兩側石雕龍柱（青斗石底、淺色盤龍一圈一圈、柱頭柱腳金點）、中門彩色門神
function dragonPillar(x, a, j, z0, z1) {
  const [p, q] = [iso(a, j + .35, z0), iso(a, j + .35, z1 + 2)].map(t => t.map(Math.round));
  for (let y = q[1]; y <= p[1]; y++) { R(x, p[0] - 2, y, 4, 1, '#4a5258'); P(x, p[0] + 1, y, '#363c41'); const s = Math.round(Math.sin((y - q[1]) / 2.4) * 1.6); P(x, p[0] + s, y, '#cfd6cc'); if ((y - q[1]) % 5 === 0) P(x, p[0] + s - 1, y, '#9fb8a8'); }
  R(x, q[0] - 2, q[1] - 2, 5, 2, C.nail[1]); P(x, q[0], q[1] - 3, C.nail[0]); R(x, p[0] - 2, p[1] - 1, 5, 2, C.nail[2]);
  P(x, q[0] - 1, q[1] + 2, C.red[1]); P(x, q[0] + 1, q[1] + 2, C.red[1]);   // 龍頭（紅舌）
}
function doorGods(x, a, w, j, z0, h) {   // 兩扇門各一尊：金盔、紅臉／白臉、綠甲、紅旗
  const m = a + w / 2;
  [[a + .1, m - .04, '#e8a07a'], [m + .04, a + w - .1, '#f0d2b4']].forEach(([u0, u1, face], k) => {
    faceF(x, u0, u1, j + .015, z0 + 2, z0 + h - 2, '#b8302a');
    faceF(x, u0 + .06, u1 - .06, j + .02, z0 + h - 9, z0 + h - 4, face); faceF(x, u0 + .04, u1 - .04, j + .02, z0 + h - 4, z0 + h - 2, C.nail[1]);
    faceF(x, u0 + .04, u1 - .04, j + .02, z0 + 6, z0 + h - 10, k ? '#4f7fa8' : '#3f8f7a'); faceF(x, u0 + .1, u1 - .1, j + .02, z0 + 10, z0 + 12, C.nail[1]);
    const [fu, fv] = iso(k ? u1 - .05 : u0 + .05, j + .02, z0 + h - 2).map(Math.round); R(x, fu, fv - 3, 1, 4, '#7c5230'); R(x, fu + (k ? -3 : 1), fv - 3, 2, 2, C.red[1]);
  });
}
// 燈籠串：兩端各一根竹竿，中間一條往下垂的暗線，燈籠間隔放大；只有中間一兩顆帶光暈（審稿：一片亂撒的橘點）
function lanternString(x, i0, i1, j, z) {
  const L = [], n = Math.max(4, Math.round((i1 - i0) / .9));
  [i0, i1].forEach(i => { const [u, v] = at(i, j); R(x, u, v - z - 2, 1, z + 2, '#7c5230'); });
  let prev = null; for (let k = 0; k <= 40; k++) { const t = k / 40, i = i0 + (i1 - i0) * t, [u, v] = at(i, j, z - Math.sin(t * Math.PI) * 5); if (prev) { const [pu, pv] = prev; if (Math.abs(u - pu) + Math.abs(v - pv) > 0) lineS(x, pu, pv, u, v, '#5e2a20'); } prev = [u, v]; }
  for (let k = 1; k < n; k++) { const t = k / n, i = i0 + (i1 - i0) * t, [u, v] = at(i, j, z - Math.sin(t * Math.PI) * 5), mid = Math.abs(k - n / 2) < .6; R(x, u - 1, v + 1, 3, 3, EM(mid ? 'redlamp' : 'redsmall', C.red[1])); P(x, u, v + 4, C.nail[1]); L.push([u, v + 2]); }
  return L;
}
// 戲台（酬神戲）：台口朝廟（往 −j），玩家看到的是後台的布幕牆和側面；側面看進去是亮的台上和演員
function stageFacingTemple(x, i0, i1, j0, j1) {
  plinth(x, i0, i1, j0, j1, 8);
  faceS(x, i1 - .05, j0 + .1, j1 - .1, 8, 30, EM('stage', '#3d2a24'));   // 從側面看進去的台上（晚上是全場最亮）
  topQ(x, i0 + .2, i1 - .2, j0 + .2, j1 - .2, 8.01, '#a8423a');
  performer(x, i1 - .5, j0 + .9, 8, [C.yellow[0], C.yellow[1]], C.red[1]); performer(x, i1 - .4, j0 + 1.6, 8, ['#9fc4e0', '#4f7fa8'], '#2c2c2c');
  faceF(x, i0 + .05, i1 - .05, j1 - .1, 8, 30, '#6a2a24'); for (let i = i0 + .3; i < i1 - .2; i += .5) { lineI(x, [i, j1 - .09, 10], [i, j1 - .09, 28], '#8a3a30'); }   // 後台布幕
  faceF(x, i0 + .8, i1 - .8, j1 - .08, 20, 26, C.nail[2]); faceF(x, i0 + .9, i1 - .9, j1 - .07, 21, 25, '#26324a');   // 後台的小匾
  [[i0, j1], [i1 - .15, j1], [i1 - .15, j0 + .1]].forEach(([a, b]) => { faceF(x, a, a + .15, b, 8, 32, C.red[1]); faceS(x, a + .15, b - .15, b, 8, 32, dark(C.red[1])); });
  faceS(x, i1, j0, j1, 30, 34, C.blue[2]); for (let j = j0 + .2; j < j1; j += .4) { const [u, v] = iso(i1, j, 32); P(x, u, v, C.nail[1]); }   // 台口上方彩色橫楣（側面看到一段）
  faceF(x, i0, i1, j1, 30, 34, C.blue[1]); for (let i = i0 + .2; i < i1; i += .4) { const [u, v] = iso(i, j1, 32); P(x, u, v, C.nail[1]); }
  roof(x, i0, i1, j0, j1, 34, 46, C.tile, { sheng: 2, gold: true, wallShadow: false });
}
// ---- 廟會・肆：陣頭整隊往廟口移（神轎完整停在牌樓和天公爐之間）、戲台搬到牌樓外龍邊草地、台口朝廟 ----
function fairExtra(x) {
  const AX = 12, RED = FAIR_COL[0], YEL = FAIR_COL[1], GRN = FAIR_COL[2], items = [], add = (i, j, f) => items.push([i + j, f]);
  const ST = [[AX - 4.4, 25.4], [AX - 4.4, 26.9], [AX - 4.4, 28.4], [AX - 4.4, 29.8], [AX + 2.7, 25.4], [AX + 2.7, 27.4], [AX + 2.7, 29.4]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, GRN, YEL][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(19.5, 27.6, () => stageFacingTemple(x, 17.6, 20.6, 26.2, 28.6));
  for (let k = 0; k < 12; k++) { const i = 17.8 + (k % 4) * .75, j = 24.8 + Math.floor(k / 4) * .45; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], false)); }   // 看戲的人：站在戲台跟廟中間
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 5) * .8), j = 25 + hash(5, k) * 5.4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 5 === 0)); }
  firecrackers(x, AX - 1.1, AX + 1.1, 24.7, 25.3);
  fairDraw(items);
  if (NIGHT) ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [26.2, 28.2].forEach(j => lanternString(x, AX - 2.6, AX + 2.6, j, 32));
  return null;
}
fairExtra.plaza = function (x) {   // 廟埕裡：令旗夾著天公爐、鑼鼓、千里眼順風耳、涼傘、神轎（停在牌樓和天公爐之間）
  const AX = 12, items = [], padd = (i, j, f) => items.push([i + j, f]);
  firecrackers(x, AX - 1.6, AX + 1.6, 17.8, 18.4);
  padd(AX - 1.2, 18.7, () => flagS(x, AX - 1.2, 18.7, [C.yellow[0], C.yellow[1]])); padd(AX + 1.2, 18.7, () => flagS(x, AX + 1.2, 18.7, [C.red[0], C.red[1]]));
  // 斜看時牌樓正後方會被擋住 → 陣頭靠龍邊一點排成一列（i 比中軸大 1～1.5 格），整隊露在牌樓右邊
  padd(12.9, 19.7, () => drumCart(x, 12.6, 19.7));
  padd(13.2, 20.3, () => godPuppet(x, 13.2, 20.3, ['#7fc8a8', '#3f8f7a'], FAIR_COL[0]));
  padd(13.6, 20.8, () => godPuppet(x, 13.6, 20.8, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  padd(13.9, 21.3, () => umbrellaS(x, 13.9, 21.3)); padd(14.3, 21.9, () => sedanS(x, 14.3, 21.9));
  for (let k = 0; k < 18; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? 15.1 + hash(k, 13) * .7 : AX - 1.2 - hash(k, 13) * 2.4, j = 19.2 + hash(13, k) * 4.0; padd(i, j, () => personS(x, i, j, FAIR_PEO[(k + 3) % 6], k % 3 === 0)); }
  fairDraw(items);
};
fairExtra.avoid = [[19.1, 26.6, 3], [7.6, 27.6, 2.4], [15.4, 27.4, 1.8]];
// ---- 廟會・參：攤販往外退、中間留走道；陣頭只有令旗、鑼鼓、涼傘、神轎（千里眼順風耳留給活菩薩）----
function fairLv3(x) {
  const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 4.6, 21.6], [AX - 4.6, 23.0], [AX + 3.0, 20.4], [AX + 3.0, 21.9], [AX + 3.0, 23.3]].forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [FAIR_COL[0], FAIR_COL[2], FAIR_COL[1], FAIR_COL[0], FAIR_COL[2]][k], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .7, 20.4, () => flagS(x, AX - .7, 20.4, [C.yellow[0], C.yellow[1]])); add(AX + .7, 20.4, () => flagS(x, AX + .7, 20.4, [C.red[0], C.red[1]]));
  add(AX, 21.3, () => drumCart(x, AX - .3, 21.3)); add(AX, 22.3, () => umbrellaS(x, AX, 22.3)); add(AX, 23.2, () => sedanS(x, AX, 23.2));
  for (let k = 0; k < 24; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 31) * 1.0), j = 20.2 + hash(31, k) * 4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  fairDraw(it);
  if (NIGHT) [[AX - 4.6, 21.6], [AX - 4.6, 23.0], [AX + 3.0, 20.4], [AX + 3.0, 21.9], [AX + 3.0, 23.3]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [21.4, 23.4].forEach(j => lanternString(x, AX - 2.4, AX + 2.4, j, 30));
}
fairLv3.avoid = [[5.6, 22.3, 2], [14.2, 21.9, 2]];
// ---- 廟會・貳：神轎旁邊的攤改紅、綠（審稿：金頂跟黃條紋混在一起）----
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 3.8, 13.0, FAIR_COL[1]], [AX - 3.8, 14.4, FAIR_COL[0]], [AX + 2.2, 13.0, FAIR_COL[2]], [AX + 2.2, 14.4, FAIR_COL[0]]].forEach(([i, j, c], k) => add(i + .7, j + .5, () => stallS(x, i, j, c, k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 18; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.3 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firecrackers(x, AX - 1.2, AX + 1.2, 11.9, 12.6);
  fairDraw(it);
  if (NIGHT) [[AX - 3.8, 13.0], [AX - 3.8, 14.4], [AX + 2.2, 13.0], [AX + 2.2, 14.4]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [13.4].forEach(j => lanternString(x, AX - 2.2, AX + 2.2, j, 28));
}
fairLv2.avoid = [[4.6, 13.9, 1.9], [12.3, 13.9, 1.9]];
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.3, 5.7, () => stallS(x, 6.6, 5.2, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(6.9, 6.3, () => flagS(x, 6.9, 6.3, [C.red[0], C.red[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.3, 6.9], [4.0, 7.1], [5.6, 7.3], [3.2, 7.3]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firecrackers(x, 4.3, 5.7, 6.0, 7.4);
  fairDraw(it);
  if (NIGHT) { const [u, v] = at(7.3, 6.35, 10); R(x, u, v, 2, 2, EM('lamp')); }
}
fairLv1.avoid = [];

// ===== 第七輪（2026-12-02 三位審稿：廟本身可以定稿，只修廟會）=====
// 鞭炮：一小片地上的紅紙屑（約 10×5 顆、三階紅），只留兩三顆火花；晚上跟著夜色變暗紅，只留一顆火花亮
function firePatch(x, i, j) {
  const [u, v] = at(i, j);
  for (let yy = -2; yy <= 2; yy++) for (let xx = -5; xx <= 5; xx++) { if (Math.abs(xx) / 5 + Math.abs(yy) / 2.5 > 1) continue; const n = hash(u + xx, v + yy); if (n < .25) continue; P(x, u + xx, v + yy, n > .8 ? C.red[0] : n > .5 ? C.red[1] : C.red[2]); }
  [[-7, 1], [6, -1], [3, 3]].forEach(([a, b]) => P(x, u + a, v + b, C.red[1]));
  x.save(); x.globalAlpha = .45; x.fillStyle = '#efe9e0'; x.fillRect(u - 2, v - 5, 4, 2); x.fillRect(u - 1, v - 7, 3, 2); x.restore();
  P(x, u + 2, v - 3, NIGHT ? EM('redsmall') : '#ffe27a'); if (!NIGHT) P(x, u - 3, v - 2, '#fff3b0');
}
function firecrackers() {}   // 舊的「亂撒紅線」不用了
// 戲台：再往海邊退、離福德祠兩格以上；台口那一端加一塊比屋脊高的「彩牌」（紅底金框，晚上亮），看不到台口也認得出前面朝廟；演員側身朝廟
function performerL(x, i, j, z, robe, hat) { const [u, v] = at(i, j, z); R(x, u - 2, v - 8, 5, 7, robe[1]); R(x, u + 2, v - 8, 1, 7, robe[0]); R(x, u - 4, v - 7, 2, 1, '#f6f0e0'); R(x, u - 1, v - 11, 3, 3, '#f6e2cf'); P(x, u - 1, v - 10, C.red[1]); P(x, u - 1, v - 11, '#2c2c2c'); R(x, u - 2, v - 13, 5, 2, hat); P(x, u - 2, v - 15, hat); P(x, u - 3, v - 16, hat); }
function stageFacingTemple(x, i0, i1, j0, j1) {
  plinth(x, i0, i1, j0, j1, 8);
  faceS(x, i1 - .05, j0 + .1, j1 - .1, 8, 30, EM('stage', '#3d2a24'));
  topQ(x, i0 + .2, i1 - .2, j0 + .2, j1 - .2, 8.01, '#a8423a');
  performerL(x, i1 - .5, j0 + 1.0, 8, [C.yellow[0], C.yellow[1]], C.red[1]); performerL(x, i1 - .4, j0 + 1.7, 8, ['#9fc4e0', '#4f7fa8'], '#2c2c2c');
  faceF(x, i0 + .05, i1 - .05, j1 - .1, 8, 30, '#6a2a24'); for (let i = i0 + .3; i < i1 - .2; i += .5) lineI(x, [i, j1 - .09, 10], [i, j1 - .09, 28], '#8a3a30');
  [[i0, j1], [i1 - .15, j1], [i1 - .15, j0 + .1]].forEach(([a, b]) => { faceF(x, a, a + .15, b, 8, 32, C.red[1]); faceS(x, a + .15, b - .15, b, 8, 32, dark(C.red[1])); });
  // 彩牌：立在台口那一端（j0），比屋脊高；先畫，屋頂會蓋住下半截
  const bi0 = i0 + .25, bi1 = i1 - .25;
  faceF(x, bi0, bi1, j0, 30, 62, C.nail[2]); faceF(x, bi0 + .12, bi1 - .12, j0 + .005, 33, 59, '#9a2a24'); faceS(x, bi1, j0 - .12, j0, 30, 62, dark(C.nail[2]));
  for (let i = bi0 + .2; i < bi1 - .1; i += .3) { const [u, v] = iso(i, j0 + .01, 60); P(x, Math.round(u), Math.round(v), EM('redsmall', C.nail[0])); }
  for (let z = 36; z < 58; z += 4) [bi0 + .06, bi1 - .06].forEach(i => { const [u, v] = iso(i, j0 + .01, z); P(x, Math.round(u), Math.round(v), EM('redsmall', C.nail[0])); });
  faceS(x, i1, j0, j1, 30, 34, C.blue[2]); for (let j = j0 + .2; j < j1; j += .4) { const [u, v] = iso(i1, j, 32); P(x, u, v, C.nail[1]); }
  faceF(x, i0, i1, j1, 30, 34, C.blue[1]); for (let i = i0 + .2; i < i1; i += .4) { const [u, v] = iso(i, j1, 32); P(x, u, v, C.nail[1]); }
  roof(x, i0, i1, j0, j1, 34, 46, C.tile, { sheng: 2, gold: true, wallShadow: false });
}
function fairExtra(x) {
  const AX = 12, RED = FAIR_COL[0], YEL = FAIR_COL[1], GRN = FAIR_COL[2], items = [], add = (i, j, f) => items.push([i + j, f]);
  const ST = [[AX - 4.4, 25.4], [AX - 4.4, 26.9], [AX - 4.4, 28.4], [AX - 4.4, 29.8], [AX + 2.7, 25.4], [AX + 2.7, 27.4], [AX + 2.7, 29.4]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, GRN, YEL][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(4.2, 27.2, () => stageFacingTemple(x, 2.8, 5.6, 26.2, 28.4));   // 最後一輪：戲台搬到牌樓外虎邊的空草地，離福德祠很遠，台口照樣朝廟
  for (let k = 0; k < 10; k++) { const i = 3.0 + (k % 5) * .55, j = 24.7 + Math.floor(k / 5) * .5; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], false)); }   // 看戲的人：站在台口前面（戲台和廟中間）
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 5) * .8), j = 25 + hash(5, k) * 5.4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 5 === 0)); }
  fairDraw(items);
  if (NIGHT) ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [26.2, 28.2].forEach(j => lanternString(x, AX - 2.6, AX + 2.6, j, 32));
  return null;
}
fairExtra.plaza = function (x) {   // 陣頭在天公爐前橫過廟埕、往龍門走（龍進虎出）：頭（令旗）在龍邊、神轎壓隊；橫著排在斜看時會一個一個分開，不會疊成一坨
  const AX = 12, items = [], padd = (i, j, f) => items.push([i + j, f]);
  firePatch(x, 16.4, 18.9);
  padd(17.4, 19.8, () => { flagS(x, 17.2, 19.7, [C.yellow[0], C.yellow[1]]); flagS(x, 17.7, 20.0, [C.red[0], C.red[1]]); });
  padd(16.4, 20.0, () => drumCart(x, 16.1, 20.0));
  padd(15.4, 20.2, () => godPuppet(x, 15.4, 20.2, ['#7fc8a8', '#3f8f7a'], FAIR_COL[0]));
  padd(14.5, 20.4, () => godPuppet(x, 14.5, 20.4, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  padd(13.6, 20.6, () => umbrellaS(x, 13.6, 20.6)); padd(12.7, 20.8, () => sedanS(x, 12.7, 20.8));
  for (let k = 0; k < 16; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? 13.0 + hash(k, 13) * 3.8 : AX - 1.6 - hash(k, 13) * 2.2, j = side > 0 ? 18.7 + hash(13, k) * .6 : 19.2 + hash(13, k) * 4.0; padd(i, j, () => personS(x, i, j, FAIR_PEO[(k + 3) % 6], k % 3 === 0)); }
  fairDraw(items);
};
fairExtra.avoid = [[4.2, 26.6, 3.2], [7.6, 27.6, 2.4], [15.4, 27.4, 1.8]];
fairExtra.noPostsR = true;
// 參：鞭炮紙一小片在牌樓裡的中軸上
const _fairLv3 = fairLv3; fairLv3 = function (x) { _fairLv3(x); }; fairLv3.avoid = _fairLv3.avoid;
fairLv3.plaza = function (x) { const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]); firePatch(x, AX, 18.4); for (let k = 0; k < 12; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? AX + 1.2 + hash(k, 41) * .6 : AX - 1.5 - hash(k, 41) * 1.1, j = side > 0 ? 16.4 + hash(41, k) * 1.4 : 15.6 + hash(41, k) * 3.6; add(i, j, () => personS(x, i, j, FAIR_PEO[(k + 2) % 6], k % 3 === 0)); } fairDraw(it); };
// 貳：攤販全部移到龍邊（不擋金爐口和三川殿之間），神轎旁邊沒有黃色
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX + 2.0, 12.8, FAIR_COL[0]], [AX + 2.0, 14.2, FAIR_COL[2]], [AX + 3.5, 13.5, FAIR_COL[0]]].forEach(([i, j, c], k) => add(i + .7, j + .5, () => stallS(x, i, j, c, k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 16; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.3 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firePatch(x, AX, 12.0);
  fairDraw(it);
  if (NIGHT) [[AX + 2.0, 12.8], [AX + 2.0, 14.2], [AX + 3.5, 13.5]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  lanternString(x, AX - 2.2, AX + 2.2, 13.4, 28);
}
fairLv2.avoid = [[11.2, 13.9, 2.4]];
// 壹：小攤往外移半格，不壓在祠門前
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.7, 6.1, () => stallS(x, 7.0, 5.6, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(6.6, 6.9, () => flagS(x, 6.6, 6.9, [C.red[0], C.red[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.0, 7.3], [4.0, 7.1], [3.2, 7.3]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firePatch(x, 5, 6.6);
  fairDraw(it);
  if (NIGHT) { const [u, v] = at(7.7, 6.75, 10); R(x, u, v, 2, 2, EM('lamp')); }
}
fairLv1.avoid = [];
// ===== 改到山上（2026-12-02 使用者：「放在小屋旁的山上、山中寺廟的感覺」）=====
// 海換成山：遠山三層（越遠越淡、越藍）、山腰一兩條霧、近處一片樹林；島改成山頂的平台（下面是石崖），正門前面的橋改成往下的長石階
function ridge(a, seed, base, amp) { return base - Math.round(Math.sin(a / 61 + seed) * amp * .55 + Math.sin(a / 23 + seed * 3) * amp * .3 + Math.sin(a / 9 + seed * 7) * amp * .15); }
function mountainBack(x, W, H, night) {
  const sky = night ? [[0, '#191f3b'], [90, '#2a3660'], [150, '#34446e']] : [[0, '#a6d4e6'], [90, '#c8e6ee'], [150, '#e8f2ee']];
  ditherBands(x, W, 150, sky, night ? (a, b) => hash(a, b) > .996 ? (hash(b, a) > .5 ? '#e8ecf8' : '#9fb0d8') : null : null);
  const L = night ? [['#3c4a6a', '#45547a'], ['#33435e', '#3a4b68'], ['#2a3a4c', '#314456'], ['#223228', '#2a3c30']] : [['#a9c6cc', '#b9d3d6'], ['#8fb3ae', '#a0c0b8'], ['#6f9a7e', '#80aa8c'], ['#54805a', '#5f8c64']];
  const tops = [[9, 120, 26], [3, 150, 34], [6, 196, 40], [1, 250, 36]];
  for (let a = 0; a < W; a++) {
    for (let l = 0; l < 4; l++) {
      const [sd, base, amp] = tops[l], t = ridge(a, sd, base, amp), next = l < 3 ? ridge(a, tops[l + 1][0], tops[l + 1][1], tops[l + 1][2]) : H;
      for (let b = Math.max(0, t); b < (l < 3 ? Math.min(H, next) : H); b++) { let c = (b - t < 3) ? L[l][1] : L[l][0]; if (l === 3 && hash(a, b) > .82) c = night ? '#1b2a20' : (hash(b, a) > .5 ? '#4a7350' : '#6b9670'); if (l === 2 && hash(a * 3, b) > .9) c = night ? '#2a3a4c' : '#78a284'; P(x, a, b, c); }
    }
  }
  // 最近那層山上也有樹冠（不然是一片平平的綠）
  for (let k = 0; k < 520; k++) { const u = Math.round(hash(k, 31) * W), t = ridge(u, tops[3][0], tops[3][1], tops[3][2]), v = Math.round(t + 6 + hash(31, k) * (H - t)); if (v > H) continue; canopy(x, u, v, 4 + Math.round(hash(k, 33) * 4), 3 + Math.round(hash(33, k) * 3), night ? ['#2c3d33', '#24352b', '#1e2e25', '#18261e'] : ['#7aa070', '#5f8c64', '#4f7a52', '#43694a']); }
  // 霧：山腰兩條，中間濃、上下淡（抖色），邊緣跟著山勢起伏
  x.save(); x.fillStyle = night ? 'rgb(150,165,200)' : 'rgb(246,248,246)';
  [[178, 18, .5], [246, 22, .38]].forEach(([y0, h, k0], k) => { for (let a = 0; a < W; a++) { const e = Math.round(Math.sin(a / 53 + k * 2) * 6 + Math.sin(a / 17 + k) * 2); for (let b = y0 - h; b < y0 + h; b++) { const d = Math.abs(b - y0 - e) / h; if (d >= 1) continue; const al = (1 - d) * (1 - d) * k0; if (al * 16 > BAYER[(b % 4) * 4 + (a % 4)] + .5) { x.globalAlpha = .55; x.fillRect(a, b, 1, 1); } } } });
  x.restore();
}
function skySea(x, W, H) { if (SKIP_BG) return; mountainBack(x, W, H, false); }
function nightSky(x, W, H) { mountainBack(x, W, H, true); }
// 山頂平台：頂面是草地（照舊切角），看得到的三面是石崖（灰褐、一層一層的裂縫、崖邊垂一點草），崖底接到樹林
function islandBase(x, Iw, Jd, kind, stairs, depth = 16) {
  const c = Math.min(3, Math.max(1.4, Math.min(Iw, Jd) * .14)); OCT = { Iw, Jd, c };
  const Z = -46, R0 = ['#a39b8e', '#8b8377', '#6f685e', '#5a544c'];
  // 山身：從平台崖腳往下、往兩邊攤開到畫面底，鋪滿樹冠（左邊亮、右邊暗）——平台才像在山頂，不像放在地毯上的蛋糕
  { const A = iso(-2.2, Jd - c, Z), B = iso(c - .9, Jd + 2.2, Z), Cc = iso(Iw - c + .9, Jd + 2.2, Z), D = iso(Iw + 2.2, Jd - c + .9, Z), E = iso(Iw + 2.2, c - .9, Z), F0 = iso(-2.2, c, Z);
    const pts = [F0, A, B, Cc, D, E, [E[0] + 260, 600], [F0[0] - 260, 600]];
    x.save(); x.beginPath(); pts.forEach(([u, v], k) => k ? x.lineTo(u, v) : x.moveTo(u, v)); x.closePath(); x.clip();
    const mid = (B[0] + Cc[0]) / 2, LEAFN = NIGHT ? LEAF : LEAF;
    x.fillStyle = '#4f7a52'; x.fillRect(0, Math.min(A[1], E[1]) - 4, 700, 600);
    for (let k = 0; k < 2200; k++) { const u = Math.round(F0[0] - 260 + hash(k, 21) * (E[0] - F0[0] + 520)), v = Math.round(Math.min(A[1], E[1]) - 4 + hash(21, k) * 600); const lit = u < mid - 40 ? 0 : u > mid + 60 ? 2 : 1;
      canopy(x, u, v, 5 + Math.round(hash(k, 23) * 5), 4 + Math.round(hash(23, k) * 3), lit === 0 ? ['#8fb06a', '#6f9048', '#5d7c43', '#4f6f3a'] : lit === 1 ? LEAF : ['#5d7c43', '#4a6634', '#3f5a2d', '#334a25']); }
    x.restore(); }
  // 2026-12-02 使用者：「地塊沒有融合得很好」→ 不要一整塊直直的石崖：平台邊只留一道矮矮的石砌擋土牆（廟的台基），
  // 牆腳往外是一圈長滿樹的山坡，一路斜下去接到山身，平台才像長在山頂上
  const WZ = -9, SZ = -46, SO = 2.2, slopeCol = '#5a8250';
  const band = (p0, p1, q0, q1, col) => qI(x, [[p0[0], p0[1], WZ], [p1[0], p1[1], WZ], [q1[0], q1[1], SZ], [q0[0], q0[1], SZ]], col);
  band([c, Jd], [Iw - c, Jd], [c - SO * .4, Jd + SO], [Iw - c + SO * .4, Jd + SO], slopeCol);
  band([Iw - c, Jd], [Iw, Jd - c], [Iw - c + SO * .4, Jd + SO], [Iw + SO, Jd - c + SO * .4], dark(slopeCol, .9));
  band([Iw, Jd - c], [Iw, c], [Iw + SO, Jd - c + SO * .4], [Iw + SO, c - SO * .4], dark(slopeCol, .8));
  band([0, Jd - c], [c, Jd], [-SO, Jd - c + SO * .4], [c - SO * .4, Jd + SO], shade(slopeCol, .08));
  // 擋土牆：石塊一塊一塊（交錯的縫）
  faceS(x, Iw, c, Jd - c, WZ, 0, R0[2]); qI(x, [[Iw - c, Jd, WZ], [Iw, Jd - c, WZ], [Iw, Jd - c, 0], [Iw - c, Jd, 0]], R0[1]); faceF(x, c, Iw - c, Jd, WZ, 0, R0[1]);
  for (let z = WZ + 3; z < 0; z += 3) { lineI(x, [c, Jd, z], [Iw - c, Jd, z], R0[3]); lineI(x, [Iw - c, Jd, z], [Iw, Jd - c, z], R0[3]); lineI(x, [Iw, Jd - c, z], [Iw, c, z], R0[3]); }
  for (let i = c, k = 0; i < Iw - c; i += .5, k++) { const z0 = WZ + 3 * (k % 3); const [u, v] = iso(i, Jd, z0); P(x, u, v - 1, R0[3]); P(x, u, v - 2, R0[3]); }
  for (let j = c, k = 0; j < Jd - c; j += .5, k++) { const z0 = WZ + 3 * (k % 3); const [u, v] = iso(Iw, j, z0); P(x, u, v - 1, R0[3]); P(x, u, v - 2, R0[3]); }
  // 山坡上長滿樹（大小錯開、照遠近排），蓋住坡和山身的交界
  const tr = [];
  for (let k = 0; k < (Iw + Jd) * 7; k++) { const t = hash(k, 41), d = .3 + hash(41, k) * (SO + 1.4), z = WZ + (SZ - WZ) * Math.min(1, d / SO);
    let p; if (t < .45) p = [c + t / .45 * (Iw - 2 * c), Jd + d]; else if (t < .55) { const u = (t - .45) / .1; p = [Iw - c + u * c + d * .7, Jd - u * c + d * .7]; } else if (t < .92) p = [Iw + d, c + (t - .55) / .37 * (Jd - 2 * c)]; else { const u = (t - .92) / .08; p = [u * c - d * .7, Jd - c + u * c + d * .7]; }
    tr.push([p[0], p[1], z, k]); }
  tr.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1])).forEach(([i, j, z, k]) => { const [u, v] = iso(i, j, z); canopy(x, Math.round(u), Math.round(v), 6 + Math.round(hash(k, 43) * 5), 5 + Math.round(hash(43, k) * 3), hash(k, 47) > .6 ? ['#8fb06a', '#6f9048', '#5d7c43', '#4f6f3a'] : LEAF); });
  // 平台邊一圈矮灌木，把切角的直線打散
  for (let k = 0; k < (Iw + Jd) * 3; k++) { const t = hash(k, 51); const [u, v] = t < .5 ? iso(c + t * 2 * (Iw - 2 * c), Jd - .15, 0) : iso(Iw - .15, c + (t - .5) * 2 * (Jd - 2 * c), 0); if (hash(51, k) > .55) { R(x, u - 1, v - 3, 3, 3, '#5d7c43'); P(x, u - 1, v - 3, '#7a9a55'); } }
  qI(x, octPts(Iw, Jd, c, 0), K.g1);
  for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (!inOct(i, j, .7)) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  if (kind === 'stone') { const rail = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25); for (let k = 0; k <= n; k++) { const i = a[0] + (b[0] - a[0]) * k / n, j = a[1] + (b[1] - a[1]) * k / n; if (stairs && Math.abs(i - stairs[0]) < 1.3 && j > Jd - .2) continue; const [u, v] = iso(i, j, 0); R(x, u, v - 4, 3, 1, C.stone[0]); if (k % 2 === 0) R(x, u, v - 5, 2, 5, C.stone[1]); } }; rail([c, Jd - .05], [Iw - c, Jd - .05]); rail([Iw - c, Jd - .05], [Iw - .05, Jd - c]); }
  // 崖腳的樹（擋住石崖下緣，像從樹林裡長出來的山）
  for (let k = 0; k < Iw + Jd; k++) { const t = hash(k, 17); const [u, v] = t < .5 ? iso(c + t * 2 * (Iw - 2 * c), Jd + .4, Z + 4) : iso(Iw + .4, c + (t - .5) * 2 * (Jd - 2 * c), Z + 4); canopy(x, u, v, 6 + Math.round(hash(k, 19) * 4), 5 + Math.round(hash(19, k) * 3), LEAF); }
}
// 正門前面：一條往下的長石階（兩邊石欄、每幾階一個平台），一路下到畫面外——從家裡走上來的那條路
function bridgeFront(x, ic, Jd, w, stone) {
  w = Math.max(.7, w);
  let j = Jd - .05, z = 0;
  for (let k = 0; k < 90; k++) {
    const flat = k % 8 === 7, dj = flat ? .6 : .32, dz = flat ? 0 : 7;
    const [u, v] = at(ic, j + dj, z - dz); if (v > 560 || u < -40) break;
    faceS(x, ic + w, j, j + dj, z - dz - 8, z, '#6f685e');
    faceF(x, ic - w, ic + w, j + dj, z - dz, z, k % 2 ? C.stone[2] : '#9a9286');
    topQ(x, ic - w, ic + w, j, j + dj, z, flat ? '#d6cfc2' : C.stone[0]);
    [ic - w, ic + w].forEach(i => { const [a, b] = at(i, j, z); R(x, a, b - 3, 1, 3, C.stone[1]); P(x, a, b - 4, C.stone[0]); });
    j += dj; z -= dz;
  }
}
// ===== 山的第二版（2026-12-02 三位審稿，使用者「整批改」）=====
// 像素美術總監、文組妹妹、廟宇設計師一致：平台像一塊板子放在圓錐山尖上。這版照台灣山廟「依山而建」重畫：
// 廟後面有靠山（擋土牆＋往上的樹林，連到背景的山）、左右兩條低山脊往前環抱；平台邊是厚的亂石砌駁坎（青苔、排水孔），
// 牆腳被灌木蓋住、樹冠探上來蓋過牆頂；山身輪廓不規則（凹谷、露岩）、右半邊暗；近的樹大、遠的樹小；
// 參道石階分段，每段一個平台兩盞石燈（晚上亮），第三階半山一座涼亭、第四階一座青斗石小山門；第一階是土坡上的小石台和土石小徑
let LV3 = false;
function fillPath(x, pts, col) { x.fillStyle = col; x.beginPath(); pts.forEach(([u, v], k) => k ? x.lineTo(Math.round(u), Math.round(v)) : x.moveTo(Math.round(u), Math.round(v))); x.closePath(); x.fill(); }   // 大面積用路徑填（逐顆填太慢），邊緣會被樹冠蓋住   // 正在畫第三階（加自己的亮點：三川殿脊上的彩色剪黏、門口一對大燈籠；牌樓改單間）
const MT = {
  body: '#5c8a58', bodyR: '#537c4f',
  lit: ['#8fb06a', '#76984f', '#5f8a4f', '#4f7a46'], mid: ['#7aa060', '#5f8a55', '#4f7a4a', '#436b40'], dk: ['#5d7c48', '#4a6a3c', '#3f5c34', '#344d2c'],
  back: ['#6a9468', '#557f56', '#466e4a', '#3b5f40'], ridge: ['#86a888', '#729877', '#628a69', '#557c5e'],
  rock: ['#b0a898', '#958d80', '#7d766b', '#5f594f'], moss: '#6f8a4a', moss2: '#86a061',
  grass: '#8aa264', grassRim: '#80985c',
};
// 一維的平滑雜訊（山稜不要像正弦波）
function vn1(a, seed, g) { const i = Math.floor(a / g), t = a / g - i, s = t * t * (3 - 2 * t); return hash(i, seed) * (1 - s) + hash(i + 1, seed) * s; }
function ridge(a, seed, base, amp) { return base - Math.round(amp * (vn1(a, seed, 70) * .62 + vn1(a, seed + 5, 26) * .28 + vn1(a, seed + 9, 9) * .1 - .45) * 1.6); }
// 霧：一團一團軟的（上下慢慢變疏），不是等寬的抖色帶
function fogBank(x, y0, W, thick, al, seed, col, keep) {
  x.save(); x.fillStyle = col;
  for (let k = 0; k < Math.ceil(W / 30) + 2; k++) {
    if (hash(k, seed + 1) > .78) continue;   // 霧中間留空，不要一條整齊的帶子
    const u = k * 30 - 20 + Math.round(hash(k, seed) * 18), v = y0 + Math.round((hash(seed, k) - .5) * thick * 1.2), rx = 20 + Math.round(hash(k + 3, seed) * 22), ry = Math.max(3, Math.round(thick * (.3 + hash(seed, k + 3) * .35)));
    if (keep && !keep(u)) continue;
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx / rx) ** 2 + (yy / ry) ** 2; if (e > 1) continue; x.globalAlpha = Math.pow(1 - e, 1.6) * al * (yy < 0 ? .8 : 1); x.fillRect(u + xx, v + yy, 1, 1); }
  }
  x.restore();
}
function mountainBack(x, W, H, night) {
  const sky = night ? [[0, '#191f3b'], [90, '#2a3660'], [150, '#34446e']] : [[0, '#a6d4e6'], [90, '#c8e6ee'], [150, '#e8f2ee']];
  ditherBands(x, W, 150, sky, night ? (a, b) => hash(a, b) > .996 ? (hash(b, a) > .5 ? '#e8ecf8' : '#9fb0d8') : null : null);
  const L = night ? [['#3c4a6a', '#45547a'], ['#33435e', '#3a4b68'], ['#2a3a4c', '#314456']] : [['#a9c6cc', '#b9d3d6'], ['#8fb3ae', '#a0c0b8'], ['#7aa28a', '#88ae96']];
  const tops = [[9, 122, 30], [3, 156, 36], [6, 198, 40]];
  for (let a = 0; a < W; a++) for (let l = 0; l < 3; l++) {
    const [sd, base, amp] = tops[l], t = ridge(a, sd, base, amp), next = l < 2 ? ridge(a, tops[l + 1][0], tops[l + 1][1], tops[l + 1][2]) : H;
    for (let b = Math.max(0, t); b < Math.min(H, next); b++) { let c = (b - t < 2) ? L[l][1] : L[l][0]; if (l === 2 && hash(a * 3, b) > .9) c = night ? '#2a3a4c' : '#7ea88e'; P(x, a, b, c); }
  }
  for (let k = 0; k < 260; k++) { const u = Math.round(hash(k, 31) * W), t = ridge(u, tops[2][0], tops[2][1], tops[2][2]), v = Math.round(t + 5 + hash(31, k) * (H - t)); canopy(x, u, v, 4 + Math.round(hash(k, 33) * 3), 3 + Math.round(hash(33, k) * 2), night ? ['#3a4e52', '#324548', '#2b3c40', '#253438'] : ['#8fb49a', '#7ea88e', '#6f9a80', '#638d74']); }
  const fc = night ? '#9aa8c8' : '#f6f8f6';
  fogBank(x, 170, W, 14, .5, 11, fc); fogBank(x, 222, W, 16, .4, 23, fc);
}
function skySea(x, W, H) { if (SKIP_BG) return; mountainBack(x, W, H, false); }
function nightSky(x, W, H) { mountainBack(x, W, H, true); }

// 亂石砌：一條邊（a → b，格子座標）從 z0 到 z1；石塊高 3～4 顆、長短錯開，縫是暗色，靠下面幾層長青苔，隔一段一個排水孔
function rubble(x, a, b, z0, z1, side) {
  const pal = side ? [MT.rock[1], MT.rock[2], '#8a8275', '#857d70'] : [MT.rock[0], '#a59d8f', MT.rock[1], '#a8a092'], mortar = side ? MT.rock[3] : MT.rock[2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .05) return;
  const pt = (t, z) => [a[0] + (b[0] - a[0]) * t / len, a[1] + (b[1] - a[1]) * t / len, z];
  qI(x, [pt(0, z0), pt(len, z0), pt(len, z1), pt(0, z1)], mortar);
  let row = 0;
  for (let z = z0; z < z1 - .5; row++) {
    const h = Math.min(z1 - z, 3 + (hash(row, 17) > .5 ? 1 : 0)); let t = (row % 2) * -.25 - hash(row, 5) * .2;
    for (let k = 0; t < len; k++) {
      const w = .32 + hash(k + row * 31, 9) * .4, t0 = Math.max(0, t + .04), t1 = Math.min(len, t + w - .04);
      if (t1 > t0) { const col = pal[Math.floor(hash(k, row + 77) * 4)]; qI(x, [pt(t0, z + .6), pt(t1, z + .6), pt(t1, z + h), pt(t0, z + h)], col); const [u, v] = iso(...pt(t0 + .05, z + h - .2)); P(x, u, v, side ? '#a59d8f' : '#c4bcae'); }
      if (row < 2 && hash(k, row + 5) > .45) { const [u, v] = iso(...pt((t0 + t1) / 2, z + 1)); P(x, u, v, MT.moss); P(x, u + 1, v, MT.moss2); if (hash(row, k) > .6) P(x, u - 1, v - 1, MT.moss); }
      t += w;
    }
    z += h;
  }
  for (let t = .9; t < len - .4; t += 2.3) { const [u, v] = iso(...pt(t, z0 + 4)); R(x, u, v, 2, 1, '#3a352f'); P(x, u, v + 1, MT.moss); }   // 排水孔，下面一點青苔
  lineI(x, pt(0, z1), pt(len, z1), side ? '#b9b2a4' : '#d6cfc2');   // 壓頂石
}
function stoneRail(x, a, b, z, skip) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / .25);
  for (let k = 0; k <= n; k++) { const i = a[0] + (b[0] - a[0]) * k / n, j = a[1] + (b[1] - a[1]) * k / n; if (skip && skip(i, j)) continue; const [u, v] = iso(i, j, z); R(x, u, v - 4, 3, 1, C.stone[0]); if (k % 2 === 0) { R(x, u, v - 5, 2, 5, C.stone[1]); P(x, u + 1, v - 1, C.stone[2]); } }
}
// 靠山（廟後面）＋龍虎砂（左右兩條比較低的山脊往前環抱），畫在平台後面
function backHills(x, pts, BW, H, small) {
  const [Lc, Bk, Rc] = pts;   // 左角、後角、右角（平台頂面的螢幕座標）
  const span = Rc[0] - Lc[0], hh = small ? 26 : 36 + span * .05;
  // 龍虎砂
  [[-1, Lc], [1, Rc]].forEach(([s, P0]) => {
    const crest = []; for (let k = 0; k <= 24; k++) { const t = k / 24, u = P0[0] + s * (10 + t * 260), v = P0[1] - 26 * (1 - t) + t * 120 + Math.round((vn1(k * 9, s > 0 ? 3 : 7, 14) - .5) * 10); crest.push([u, v]); }
    const ptsR = [...crest, [crest[24][0], H + 20], [P0[0] - s * 40, H + 20], [P0[0] - s * 40, P0[1] + 30]];   // 裡面那一邊藏在山身後面
    fillPath(x, ptsR, MT.ridge[2]);
    const rt = []; for (let k = 0; k < 700; k++) { const sd = s > 0 ? 61 : 67, t = hash(k, sd), q = crest[Math.min(24, Math.round(t * 24))], v = q[1] + 2 + Math.pow(hash(sd, k), 1.3) * (H - q[1]), u = q[0] + (hash(k, 3) - .5) * 24 - s * (v - q[1]) * .25 * hash(3, k); rt.push([Math.round(u), Math.round(v), k]); }
    rt.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 5 + Math.round(hash(k, 71) * 4), 4 + Math.round(hash(71, k) * 3), MT.ridge));
  });
  // 山腳和背景之間一道霧
  fogBank(x, Math.round(Lc[1] + 110), 700, 16, .55, 31, NIGHT ? '#9aa8c8' : '#f2f5f2', u => u < Lc[0] - 30 || u > Rc[0] + 30);
  // 靠山：後面兩條邊往上長出一座有樹的山，左右兩端低、後角最高
  const top = []; for (let k = 0; k <= 40; k++) { const t = k / 40, u = Lc[0] - 24 + t * (span + 48), baseV = u < Bk[0] ? Lc[1] + (Bk[1] - Lc[1]) * Math.max(0, Math.min(1, (u - Lc[0]) / (Bk[0] - Lc[0]))) : Bk[1] + (Rc[1] - Bk[1]) * Math.max(0, Math.min(1, (u - Bk[0]) / (Rc[0] - Bk[0]))); const g = Math.max(0, 1 - ((u - Bk[0]) / (span * .6 + 30)) ** 2); top.push([u, Math.round(baseV - BW - Math.max(8, hh * Math.sqrt(g)) - (vn1(k * 7, 43, 8) - .5) * 14)]); }
  fillPath(x, [...top, [Rc[0] + 24, Rc[1] + 10], [Bk[0], Bk[1] + 10], [Lc[0] - 24, Lc[1] + 10]], MT.back[2]);
  const ts = []; for (let k = 0; k < (small ? 140 : 460); k++) { const q = top[Math.floor(hash(k, 81) * 41)], u = Math.round(q[0] + (hash(k, 83) - .5) * 20), v = Math.round(q[1] + (k % 3 === 0 ? 2 : 3 + hash(83, k) * (hh + BW + 10))); ts.push([u, v, k]); }
  ts.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 6 + Math.round(hash(k, 87) * 4), 5 + Math.round(hash(87, k) * 3), u < Bk[0] - 40 ? ['#7aa070', MT.back[1], MT.back[2], MT.back[3]] : MT.back));
}
// 平台（山頂）：駁坎、靠山、山身；第一階是土坡上的小石台
function islandBase(x, Iw, Jd, kind, stairs, depth = 16) {
  const small = Iw * Jd < 100, c = Math.min(3, Math.max(1.4, Math.min(Iw, Jd) * .14)); OCT = { Iw, Jd, c: small ? 2 : c };
  const WZ = small ? -7 : -13, BW = small ? 0 : 14, H = 560, si = stairs ? stairs[0] : small ? 5 : -99;
  const scr = p => iso(...p);
  const Lc = scr([0, Jd - c, 0]), Bk = scr([0, 0, 0]), Rc = scr([Iw - c, 0, 0]);
  backHills(x, [scr([0, Jd, 0]), Bk, scr([Iw, 0, 0])], BW, H, small);
  // 山身：從牆腳往下，輪廓不規則（鋸齒的樹冠邊），左上亮、右半邊暗
  const A = scr([0, Jd - c, WZ]), B = scr([c, Jd, WZ]), Cc = scr([Iw - c, Jd, WZ]), D = scr([Iw, Jd - c, WZ]), E = scr([Iw, c, WZ]), F0 = scr([0, c, WZ]);
  const sideL = [], sideR = [];
  for (let k = 0; k <= 20; k++) { const t = k / 20; sideL.push([Math.round(A[0] - t * 250 + (vn1(k * 11, 5, 9) - .5) * 26 * Math.min(1, t * 4)), Math.round(A[1] + t * (H - A[1] + 40))]); sideR.push([Math.round(E[0] + t * 250 + (vn1(k * 11, 9, 9) - .5) * 26 * Math.min(1, t * 4)), Math.round(E[1] + t * (H - E[1] + 40))]); }
  const body = [A, B, Cc, D, E, ...sideR, ...sideL.reverse()];
  fillPath(x, body, MT.body);
  const mid = (B[0] + Cc[0]) / 2, vTop = Math.min(A[1], E[1]);
  x.save(); x.beginPath(); body.forEach(([u, v], k) => k ? x.lineTo(u, v) : x.moveTo(u, v)); x.closePath(); x.clip();
  // 凹谷：兩三條往下的暗溝（樹長得稀，看得到底色）
  const gully = [[mid - 120, .55], [mid + 110, .5], [mid - 30, .8]];
  const inGully = (u, v) => gully.some(([g0, s]) => { const gu = g0 + (v - vTop) * (g0 < mid ? -.35 : .35); return Math.abs(u - gu) < 6 + (v - vTop) * .04 && v > vTop + 60 * s; });
  const T = []; for (let k = 0; k < 1500; k++) { const u = Math.round(A[0] - 260 + hash(k, 21) * (E[0] - A[0] + 520)), v = Math.round(vTop - 6 + Math.pow(hash(21, k), .85) * (H - vTop + 30)); if (inGully(u, v) && hash(k, 5) > .25) continue; T.push([u, v, k]); }
  T.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => { const s = 1 + Math.max(0, Math.min(1, (v - vTop) / 300)) * .8, lit = u < mid - 50 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid; canopy(x, u, v, Math.round((5 + hash(k, 23) * 4) * s), Math.round((4 + hash(23, k) * 3) * s), lit); });
  // 露出來的岩石
  [[mid - 170, vTop + 150, 9], [mid + 150, vTop + 120, 7], [mid + 40, vTop + 230, 8], [mid - 60, vTop + 300, 6]].forEach(([u, v, r]) => { for (let yy = -r; yy <= 0; yy++) for (let xx = -r; xx <= r; xx++) { if ((xx / r) ** 2 + ((yy + r * .3) / (r * .8)) ** 2 > 1 + (hash(xx + u, yy) - .5) * .4) continue; P(x, u + xx, v + yy, xx + yy < -r * .6 ? MT.rock[0] : xx > r * .3 ? MT.rock[2] : MT.rock[1]); } R(x, u - r, v + 1, 2 * r, 1, MT.rock[3]); canopy(x, u + r, v + 2, 5, 3, MT.mid); });
  x.restore();
  // 平台頂面：外圈深一階的草，往中間抖進去（不要像高爾夫球場的亮綠）
  if (small) {   // 第一階：土坡上一塊小台地，邊是不規則的土和大石頭
    const cx0 = Iw / 2, cy0 = Jd / 2, n = 28, out = [];
    for (let k = 0; k < n; k++) { const t = k / n * TAU, r = 1 + (vn1(k * 13, 19, 9) - .5) * .18; out.push([cx0 + Math.cos(t) * (Iw / 2 + .2) * r, cy0 + Math.sin(t) * (Jd / 2 + .2) * r]); }
    for (let k = 0; k < n; k++) { const p = out[k], q = out[(k + 1) % n]; if (p[0] + p[1] < cx0 + cy0 - .5 && q[0] + q[1] < cx0 + cy0 - .5) continue; const right = (p[0] - cx0) > (p[1] - cy0); qI(x, [[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], WZ], [p[0], p[1], WZ]], right ? '#7d6a45' : '#9a8558'); }
    poly(x, out.map(p => iso(p[0], p[1], 0)), MT.grassRim);
    poly(x, out.map(p => iso(cx0 + (p[0] - cx0) * .82, cy0 + (p[1] - cy0) * .82, 0)), MT.grass);
    for (let k = 0; k < n; k++) { const p = out[k]; if (p[0] + p[1] < cx0 + cy0) continue; if (hash(k, 7) > .55) { const [u, v] = iso(p[0], p[1], -2); circ(x, u, v, 2 + Math.round(hash(7, k) * 2), MT.rock[1]); P(x, u - 1, v - 2, MT.rock[0]); P(x, u + 1, v + 1, MT.rock[2]); } }
    for (let k = 0; k < Iw * Jd * 3; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (((i - cx0) / (Iw / 2)) ** 2 + ((j - cy0) / (Jd / 2)) ** 2 > .9) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
  } else {
    qI(x, octPts(Iw, Jd, c, 0), MT.grassRim);
    qI(x, [[c + .3, .3, 0], [Iw - c - .3, .3, 0], [Iw - .3, c + .3, 0], [Iw - .3, Jd - c - .3, 0], [Iw - c - .3, Jd - .3, 0], [c + .3, Jd - .3, 0], [.3, Jd - c - .3, 0], [.3, c + .3, 0]], MT.grass);
    for (let k = 0; k < (Iw + Jd) * 18; k++) { const t = hash(k, 13), d = .2 + hash(13, k) * .25; const p = t < .5 ? [c + t * 2 * (Iw - 2 * c), Jd - d] : [Iw - d, c + (t - .5) * 2 * (Jd - 2 * c)]; const [u, v] = iso(p[0], p[1]); P(x, u, v, k % 2 ? MT.grass : MT.grassRim); }
    for (let k = 0; k < Iw * Jd * 2.5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (!inOct(i, j, .7)) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
    // 後面的擋土牆（靠山的腳），前面三面的駁坎
    if (BW) { rubble(x, [0, Jd - c], [0, c], 0, BW, true); rubble(x, [0, c], [c, 0], 0, BW, true); rubble(x, [c, 0], [Iw - c, 0], 0, BW, false); rubble(x, [Iw - c, 0], [Iw, c], 0, BW, false); }
    rubble(x, [c, Jd], [Iw - c, Jd], WZ, 0, false); rubble(x, [Iw - c, Jd], [Iw, Jd - c], WZ, 0, true); rubble(x, [Iw, Jd - c], [Iw, c], WZ, 0, true);
    // 臨崖的石欄杆：第三階前面、第四階前面＋右邊
    const gap = (i, j) => stairs && Math.abs(i - si) < 1.3 && j > Jd - .3;
    if (kind === 'stone' || kind === 'coral') { stoneRail(x, [c, Jd - .05], [Iw - c, Jd - .05], 0, gap); stoneRail(x, [Iw - c, Jd - .05], [Iw - .05, Jd - c], 0, gap); }
    if (kind === 'stone') stoneRail(x, [Iw - .05, Jd - c], [Iw - .05, c], 0, gap);
  }
  // 牆腳：一圈灌木蓋住下面三、四顆；隔一段一棵樹，樹冠探上來蓋過牆頂兩三顆
  const foot = []; const edge = small ? [[[c, Jd + .2], [Iw - c, Jd + .2]], [[Iw + .2, Jd - c], [Iw + .2, c]], [[0, Jd - c + .3], [c, Jd + .2]], [[Iw - c, Jd + .2], [Iw + .2, Jd - c]]] : [[[c, Jd], [Iw - c, Jd]], [[Iw - c, Jd], [Iw, Jd - c]], [[Iw, Jd - c], [Iw, c]], [[0, Jd - c], [c, Jd]]];
  edge.forEach(([a, b], e) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < len; t += .28) { const i = a[0] + (b[0] - a[0]) * t / len, j = a[1] + (b[1] - a[1]) * t / len; if (Math.abs(i - si) < 1.5 && j > Jd - 1) continue; foot.push([i, j, e * 1000 + Math.round(t * 10)]); } });
  foot.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1])).forEach(([i, j, k]) => {
    const [u, v] = iso(i + .15, j + .15, WZ); const lit = u < mid - 40 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid;
    canopy(x, Math.round(u), Math.round(v + 1), 4 + Math.round(hash(k, 3) * 2), 3, lit);
    if (hash(k, 91) > .9) { const tall = -WZ + 3 + Math.round(hash(91, k) * 2); canopy(x, Math.round(u), Math.round(v - tall + 6), 6 + Math.round(hash(k, 93) * 2), 6, lit); }
  });
}
// 參道：一段一段的石階，每段一個平台、兩邊石燈；第三階半山一座涼亭，第四階一座青斗石小山門；第一階是土石小徑、第二階窄石階
function stoneLamp(x, i, j, z) { const [u, v] = at(i, j, z); R(x, u - 2, v - 1, 5, 2, C.stone[2]); R(x, u - 1, v - 7, 3, 6, C.stone[1]); P(x, u - 1, v - 7, C.stone[0]); R(x, u - 2, v - 11, 5, 4, C.stone[0]); R(x, u - 1, v - 10, 3, 2, EM('lamp', '#8a8275')); R(x, u - 3, v - 12, 7, 1, C.stone[2]); P(x, u, v - 13, C.stone[1]); }
function shrub(x, i, j, z, k) { const [u, v] = at(i, j, z); canopy(x, u, v - 2, 3 + Math.round(hash(k, 5) * 2), 3, u < 330 ? MT.lit : MT.mid); }
function pavilionS(x, i0, i1, j0, j1, z) {
  topQ(x, i0, i1, j0, j1, z + 2, C.stone[1]); faceF(x, i0, i1, j1, z, z + 2, C.stone[2]); faceS(x, i1, j0, j1, z, z + 2, '#8a8275');
  [[i0 + .15, j0 + .15], [i1 - .15, j0 + .15], [i0 + .15, j1 - .15], [i1 - .15, j1 - .15]].forEach(([i, j]) => faceF(x, i - .07, i + .07, j, z + 2, z + 22, C.red[1]));
  topQ(x, i0 + .4, i1 - .4, j0 + .4, j1 - .4, z + 8, '#9a6a40');   // 石桌
  roof(x, i0 - .2, i1 + .2, j0 - .2, j1 + .2, z + 22, z + 34, C.tile, { sheng: 2, wallShadow: false });
}
function shanmenS(x, ic, w, j, z) {   // 山門：青斗石兩柱一楣、上面一小段瓦
  const a = ic - w - .3, b = ic + w + .3;
  [a, b].forEach(i => { faceF(x, i - .12, i + .12, j, z, z + 30, C.qing[1]); faceS(x, i + .12, j - .12, j, z, z + 30, C.qing[2]); const [u, v] = at(i, j, z); R(x, u - 3, v - 4, 6, 4, C.qing[2]); });
  faceF(x, a - .3, b + .3, j, z + 24, z + 28, C.qing[1]); faceF(x, ic - .55, ic + .55, j + .01, z + 18, z + 24, C.nail[2]); faceF(x, ic - .45, ic + .45, j + .02, z + 19, z + 23, '#26324a');
  roof(x, a - .45, b + .45, j - .3, j + .1, z + 28, z + 37, [C.qing[0], C.qing[1], C.qing[2], '#3f464b'], { ov: .3, sheng: 2, xie: false, wallShadow: false, gable: C.qing[2] });
}
function bridgeFront(x, ic, Jd, w, stone) {
  const tier = w < .6 ? 1 : w < .7 ? 2 : w < .9 ? 3 : 4;
  if (tier === 1) {   // 土石小徑：一顆一顆踏石，左右彎一點
    let j = Jd - .05, z = -1;
    for (let k = 0; k < 60; k++) {
      const i = ic + Math.sin(k / 4.5) * .9, [u, v] = at(i, j, z); if (v > 560) break;
      topQ(x, i - .55, i + .55, j, j + .32, z, '#a48d62'); faceF(x, i - .55, i + .55, j + .32, z - 4, z, '#7d6a45');
      if (k % 2 === 0) { const [a, b] = at(i + (hash(k, 3) - .5) * .4, j + .16, z); R(x, a - 2, b - 1, 4, 2, '#c4bcae'); P(x, a - 2, b - 1, '#d6cfc2'); }
      if (k % 3 === 1) { shrub(x, i - .9, j, z - 2, k); shrub(x, i + 1.0, j + .2, z - 3, k + 50); }
      j += .32; z -= 4;
    }
    return;
  }
  w = Math.max(.6, w);
  let j = Jd - .05, z = 0, landings = 0;
  for (let k = 0; k < 90; k++) {
    const flat = k % 7 === 6, dj = flat ? .7 : .32, dz = flat ? 0 : 7;
    const [u, v] = at(ic, j + dj, z - dz); if (v > 570 || u < -40) break;
    if (k % 2 === 0) shrub(x, ic - w - .5, j + .1, z - 4, k);
    faceS(x, ic + w, j, j + dj, z - dz - 10, z, '#6f685e');
    faceF(x, ic - w, ic + w, j + dj, z - dz, z, k % 2 ? C.stone[2] : '#9a9286');
    topQ(x, ic - w, ic + w, j, j + dj, z, flat ? '#d6cfc2' : C.stone[0]);
    [ic - w, ic + w].forEach(i => { const [a, b] = at(i, j, z); R(x, a, b - 3, 1, 3, C.stone[1]); P(x, a, b - 4, C.stone[0]); });
    if (flat) {
      landings++;
      const jm = j + dj / 2;
      if (tier === 4 && landings === 2) shanmenS(x, ic, w, jm, z);
      if (tier === 3 && landings === 2) pavilionS(x, ic + w + .9, ic + w + 2.6, jm - .9, jm + .7, z - 2);
      if (tier >= 3 || landings % 2) { stoneLamp(x, ic - w - .3, jm, z); stoneLamp(x, ic + w + .3, jm + .1, z); }
    }
    if (k % 2 === 1) shrub(x, ic + w + .6, j + .2, z - 8, k + 100);
    j += dj; z -= dz;
  }
}
// 平台上的樹：一叢一叢（不是一棵一棵的棒棒糖），雞蛋花換山櫻，偶爾一叢竹子
function clumpS(x, i, j, s, k) { const [u, v] = at(i, j); R(x, u - 6 * s, v, 12 * s, 2, SH); [[-5, -9, 7, 6], [4, -8, 6, 5], [0, -15, 8, 7], [-2, -4, 5, 3]].forEach(([a, b, rx, ry], q) => canopy(x, Math.round(u + a * s), Math.round(v + b * s), Math.round(rx * s), Math.round(ry * s), q === 2 ? LEAF : ['#7a9a55', '#5d7c43', '#4f6f3a', '#3f5a2d'])); }
function bambooS(x, i, j, k) { const [u, v] = at(i, j); R(x, u - 5, v, 10, 2, SH); for (let q = 0; q < 7; q++) { const a = u - 5 + q * 1.6 + (hash(q, k) - .5) * 2, h = 18 + Math.round(hash(k, q) * 10); R(x, a, v - h, 1, h, q % 2 ? '#7a9a55' : '#9cb96f'); for (let y = v - h; y < v - 6; y += 4) { P(x, a - 1, y, '#5d7c43'); P(x, a + 1, y + 1, '#7a9a55'); P(x, a - 2, y + 1, '#86a061'); } } }
function frangiS(x, i, j) { treeS(x, i, j, 18, 9, 7, false); const [u, v] = at(i, j); [[-5, -16], [2, -19], [5, -14], [-1, -12], [-6, -11], [3, -22], [7, -17]].forEach(([a, b], q) => { P(x, u + a, v + b, q % 2 ? '#f2b8c6' : '#e88fa6'); P(x, u + a + 1, v + b, '#f8d6de'); }); }   // 山櫻（原本的雞蛋花是海邊的樹）
function gardenTree(x, [i, j, k, r]) { const s = .8 + (r || .5) * .5; if (k === 'frangi') frangiS(x, i, j); else if (k === 'juniper') juniperS(x, i, j); else if (k === 'banyan') treeS(x, i, j, 32 * s, 15 * s, 12 * s, true); else if ((r || 0) > .78) bambooS(x, i, j, Math.round(i * 10 + j)); else clumpS(x, i, j, .75 + (r || .5) * .4, Math.round(i * 7 + j * 3)); }
function topQ(x, i0, i1, j0, j1, z, col) { if (col === '#9bb070') col = MT.grass; qI(x, [[i0, j0, z], [i1, j0, z], [i1, j1, z], [i0, j1, z]], col); }   // 廟那一區的草跟平台同一個顏色
// 第三階自己的亮點：三川殿脊上一排彩色剪黏、門口一對大燈籠；牌樓改成單間（不跟紅屋頂擠在一起）
function pearlS(x, u, v) { R(x, u - 2, v - 4, 4, 4, C.brick[0]); P(x, u - 1, v - 3, C.yellow[0]); P(x, u - 1, v - 5, '#e8873a'); P(x, u, v - 6, '#f6cd72'); P(x, u - 2, v - 6, '#e8873a'); if (LV3) for (let a = -30; a <= 30; a += 2) { if (Math.abs(a) < 4) continue; const c = JIAN[((a + 40) / 2) % 4]; P(x, u + a, v + 4 + Math.round(Math.abs(a) * .06), c); P(x, u + a, v + 3 + Math.round(Math.abs(a) * .06), shade(c, .25)); } }
function lantern(x, i, j, z) { const [u, v] = at(i, j, z); if (LV3 && (Math.abs(i - 5) < .1 || Math.abs(i - 8) < .1)) { R(x, u - 3, v - 1, 6, 10, EM('redlamp', C.red[1])); R(x, u - 3, v - 1, 6, 1, C.nail[1]); R(x, u - 3, v + 9, 6, 1, C.nail[1]); R(x, u - 1, v + 2, 1, 5, '#3a2a20'); R(x, u + 1, v + 3, 1, 3, '#3a2a20'); P(x, u - 3, v + 2, C.red[0]); P(x, u, v + 10, C.red[2]); P(x, u, v + 11, C.nail[1]); return; } R(x, u - 2, v, 4, 6, EM('redlamp', C.red[1])); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); P(x, u, v + 6, C.red[2]); }
const _paifang = paifangS;
paifangS = function (x, i0, i1, j) {
  if (i1 - i0 > 6.5) return _paifang(x, i0, i1, j);
  const m = (i0 + i1) / 2, a = m - 1.2, b = m + 1.2, Q = [C.qing[0], C.qing[1], C.qing[2], '#3f464b'];
  [a, b].forEach(i => { R(x, ...at(i + .3, j), 6, 1, SH); faceF(x, i - .1, i + .1, j, 0, 36, C.stone[1]); faceS(x, i + .1, j - .1, j, 0, 36, C.stone[2]); const [u, v] = at(i, j); R(x, u - 3, v - 5, 6, 5, C.stone[2]); R(x, u - 3, v - 5, 6, 1, C.stone[0]); });
  faceF(x, a - .2, b + .2, j, 30, 33, C.stone[1]); faceF(x, m - .6, m + .6, j + .01, 22, 29, C.nail[2]); faceF(x, m - .5, m + .5, j + .02, 23, 28, '#26324a');
  roof(x, a - .35, b + .35, j - .25, j + .05, 34, 42, Q, { ov: .3, sheng: 2, xie: false, wallShadow: false, gable: Q[2] });
};
const _isoLv3 = isoLv3;
isoLv3 = function (id, night, extra) { LV3 = true; try { _isoLv3(id, night, extra); } finally { LV3 = false; } };
// 廟會・壹、貳：攤子、燈籠再大再多一點，一看就知道今天有廟會
function bigLanternString(x, i0, i1, j, z) {
  const n = Math.max(5, Math.round((i1 - i0) / .6)); [i0, i1].forEach(i => { const [u, v] = at(i, j); R(x, u, v - z - 2, 1, z + 2, '#7c5230'); });
  let prev = null; for (let k = 0; k <= 40; k++) { const t = k / 40, [u, v] = at(i0 + (i1 - i0) * t, j, z - Math.sin(t * Math.PI) * 4); if (prev) lineS(x, prev[0], prev[1], u, v, '#5e2a20'); prev = [u, v]; }
  for (let k = 1; k < n; k++) { const t = k / n, [u, v] = at(i0 + (i1 - i0) * t, j, z - Math.sin(t * Math.PI) * 4); R(x, u - 2, v + 1, 4, 5, EM('redlamp', C.red[1])); R(x, u - 2, v + 1, 4, 1, C.nail[1]); P(x, u, v + 6, C.nail[1]); }
}
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.7, 6.1, () => stallS(x, 7.0, 5.6, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(1.9, 6.4, () => stallS(x, 1.2, 5.9, FAIR_COL[2], ['#9fc46a', '#f0d2b4', '#c9a24a']));
  add(6.6, 6.9, () => flagS(x, 6.6, 6.9, [C.red[0], C.red[1]], 24)); add(3.3, 6.9, () => flagS(x, 3.3, 6.9, [C.yellow[0], C.yellow[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.0, 7.3], [4.0, 7.1], [3.2, 7.3], [5.3, 6.6], [4.6, 7.5]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firePatch(x, 5, 6.6);
  fairDraw(it);
  bigLanternString(x, 1.4, 8.2, 5.0, 26);
  if (NIGHT) [[7.7, 6.75], [1.9, 7.05]].forEach(([i, j]) => { const [u, v] = at(i, j, 10); R(x, u, v, 2, 2, EM('lamp')); });
}
fairLv1.avoid = [];
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX + 2.0, 12.8, FAIR_COL[0]], [AX + 2.0, 14.2, FAIR_COL[2]], [AX + 3.5, 13.5, FAIR_COL[0]], [AX - 4.2, 13.2, FAIR_COL[1]], [AX - 4.2, 14.6, FAIR_COL[2]]].forEach(([i, j, c], k) => add(i + .7, j + .5, () => stallS(x, i, j, c, k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 22; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.3 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firePatch(x, AX, 12.0);
  fairDraw(it);
  if (NIGHT) [[AX + 2.0, 12.8], [AX + 2.0, 14.2], [AX + 3.5, 13.5], [AX - 4.2, 13.2], [AX - 4.2, 14.6]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  bigLanternString(x, AX - 3.4, AX + 3.4, 12.6, 30); bigLanternString(x, AX - 3.4, AX + 3.4, 14.6, 28);
}
fairLv2.avoid = [[11.2, 13.9, 2.4], [4.6, 14.2, 2]];
// 夜：燈籠、石燈下面的地上多一小片暖光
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
  for (const [sa, sb, n, k] of cells.values()) if (n >= 3) {
    glow(X0, sa / n, sb / n, EMLIT[k][2], EMLIT[k][1]);
    if (k === 'lamp' || k === 'redlamp') { X0.save(); X0.globalAlpha = .4; X0.fillStyle = '#ffd68c'; X0.fillRect(Math.round(sa / n) - 2, Math.round(sb / n) + (k === 'lamp' ? 10 : 8), 5, 2); X0.fillRect(Math.round(sa / n) - 1, Math.round(sb / n) + (k === 'lamp' ? 9 : 7), 3, 1); X0.restore(); }
  }
  NIGHT = false;
  if (lights) lights(X0);
}
// ===== 山的第三版（2026-12-02 三位複審，使用者「全部改」）=====
// 平台分兩層（廟埕和廟在上層，牌樓前面一道駁坎＋中間石階下到前埕，前埕石板鋪到懸崖欄杆）；駁坎加高、越下面石頭越大、牆腳暗影和碎石，
// 右邊往後越來越矮埋進山坡；廟後面的擋土牆加高、往後斜、牆頂長樹，左邊改矮石邊＋竹籬（不像城牆）；
// 左右山脊改成比平台高一截的深綠樹帶；參道改之字形、灰褐帶青苔、兩側切土邊，轉角放石燈、涼亭、山門；
// 第一階台地底下改土坡碎石，小徑改不規則的土路
// TERR（20-iso.js 宣告）：{ jt, h } 世界座標 j 小於 jt 的東西整個抬高 h（上層台地）
function clipJ(pts, jt, less) {   // 多邊形（[i, j]）用 j = jt 切一半
  const out = [], inside = p => less ? p[1] <= jt : p[1] >= jt;
  for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (jt - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, jt]); } }
  return out;
}
// 亂石砌（第三版）：越下面石頭越大；lean：牆頂往後退多少（格）
function rubble(x, a, b, z0, z1, side, lean) {
  const pal = side ? [MT.rock[1], MT.rock[2], '#8a8275', '#857d70'] : [MT.rock[0], '#a59d8f', MT.rock[1], '#a8a092'], mortar = side ? MT.rock[3] : MT.rock[2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .05 || z1 - z0 < 1) return;
  const L = lean || [0, 0], pt = (t, z) => { const f = (z - z0) / (z1 - z0); return [a[0] + (b[0] - a[0]) * t / len + L[0] * f, a[1] + (b[1] - a[1]) * t / len + L[1] * f, z]; };
  qI(x, [pt(0, z0), pt(len, z0), pt(len, z1), pt(0, z1)], mortar);
  let row = 0;
  for (let z = z0; z < z1 - .5; row++) {
    const big = row < 2 ? 2 : row < 4 ? 1 : 0, h = Math.min(z1 - z, 3 + big + (hash(row, 17) > .6 ? 1 : 0)); let t = (row % 2) * -.25 - hash(row, 5) * .2;
    for (let k = 0; t < len; k++) {
      const w = .3 + big * .12 + hash(k + row * 31, 9) * .4, t0 = Math.max(0, t + .04), t1 = Math.min(len, t + w - .04);
      if (t1 > t0) { const col = pal[Math.floor(hash(k, row + 77) * 4)]; qI(x, [pt(t0, z + .7), pt(t1, z + .7), pt(t1, z + h), pt(t0, z + h)], col); const [u, v] = iso(...pt(t0 + .05, z + h - .2)); P(x, u, v, side ? '#a59d8f' : '#c4bcae'); }
      if (row < 3 && hash(k, row + 5) > .5) { const [u, v] = iso(...pt((t0 + t1) / 2, z + 1)); P(x, u, v, MT.moss); P(x, u + 1, v, MT.moss2); if (hash(row, k) > .6) P(x, u - 1, v - 1, MT.moss); }
      t += w;
    }
    z += h;
  }
  if (z1 - z0 > 12) for (let t = .9; t < len - .4; t += 2.3) { const [u, v] = iso(...pt(t, z0 + 5)); R(x, u, v, 2, 1, '#3a352f'); P(x, u, v + 1, MT.moss); P(x, u + 1, v + 2, MT.moss); }
  lineI(x, pt(0, z1), pt(len, z1), side ? '#b9b2a4' : '#d6cfc2');
}
function lowRail(x, a, b, z, skip) {   // 矮石欄：灰色、三顆高（第二版的白欄杆太顯眼）
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / .3); let prev = null;
  for (let k = 0; k <= n; k++) { const i = a[0] + (b[0] - a[0]) * k / n, j = a[1] + (b[1] - a[1]) * k / n; if (skip && skip(i, j)) { prev = null; continue; } const [u, v] = iso(i, j, z); if (k % 2 === 0) { R(x, u, v - 4, 2, 4, '#9a9286'); P(x, u, v - 4, '#bdb6aa'); } if (prev) lineS(x, prev[0], prev[1] - 3, u, v - 3, '#a39b8e'); prev = [u, v]; }
}
function bambooFence(x, a, b, z) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / .22);
  for (let k = 0; k <= n; k++) { const i = a[0] + (b[0] - a[0]) * k / n, j = a[1] + (b[1] - a[1]) * k / n, [u, v] = iso(i, j, z); R(x, u, v - 9, 1, 9, k % 2 ? '#a7a05e' : '#c2b874'); P(x, u, v - 10, '#d6cc88'); }
  [3, 7].forEach(h => lineI(x, [a[0], a[1], z + h], [b[0], b[1], z + h], '#8a7a44'));
}
// 靠山＋龍虎砂（第三版）：山脊是比平台高一截的深綠樹帶、不透明，邊用樹冠收；左邊的靠山腳比較低（只有矮石邊）
function backHills(x, pts, BW, H, small) {
  const [Lc, Bk, Rc] = pts, span = Rc[0] - Lc[0], hh = small ? 26 : 40 + span * .05;
  fogBank(x, Math.round(Lc[1] + 120), 700, 16, .55, 31, NIGHT ? '#9aa8c8' : '#f2f5f2', u => u < Lc[0] - 40 || u > Rc[0] + 40);
  const top = []; for (let k = 0; k <= 40; k++) { const t = k / 40, u = Lc[0] - 24 + t * (span + 48), baseV = u < Bk[0] ? Lc[1] + (Bk[1] - Lc[1]) * Math.max(0, Math.min(1, (u - Lc[0]) / (Bk[0] - Lc[0]))) - 4 : Bk[1] + (Rc[1] - Bk[1]) * Math.max(0, Math.min(1, (u - Bk[0]) / (Rc[0] - Bk[0]))) - BW; const g = Math.max(0, 1 - ((u - Bk[0]) / (span * .6 + 30)) ** 2); top.push([u, Math.round(baseV - Math.max(8, hh * Math.sqrt(g)) - (vn1(k * 7, 43, 8) - .5) * 14)]); }
  fillPath(x, [...top, [Rc[0] + 24, Rc[1] + 10], [Bk[0], Bk[1] + 10], [Lc[0] - 24, Lc[1] + 10]], MT.back[2]);
  const ts = []; for (let k = 0; k < (small ? 140 : 460); k++) { const q = top[Math.floor(hash(k, 81) * 41)], u = Math.round(q[0] + (hash(k, 83) - .5) * 20), v = Math.round(q[1] + (k % 3 === 0 ? 2 : 3 + hash(83, k) * (hh + BW + 10))); ts.push([u, v, k]); }
  ts.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 6 + Math.round(hash(k, 87) * 4), 5 + Math.round(hash(87, k) * 3), u < Bk[0] - 40 ? ['#7aa070', MT.back[1], MT.back[2], MT.back[3]] : MT.back));
  // 龍虎砂：從靠山兩側往前、往外伸出去，頂比平台高一截，深綠
  [[-1, Lc], [1, Rc]].forEach(([s, P0]) => {
    const crest = []; for (let k = 0; k <= 24; k++) { const t = k / 24, u = P0[0] + s * (4 + t * 250), v = P0[1] - (small ? 22 : 44) * (1 - t * t) + t * 150 + Math.round((vn1(k * 9, s > 0 ? 3 : 7, 14) - .5) * 26 + Math.sin(t * 7 + s) * 8); crest.push([u, v]); }
    fillPath(x, [...crest, [crest[24][0], H + 20], [P0[0] - s * 40, H + 20], [P0[0] - s * 40, P0[1] + 30]], MT.back[2]);
    const rt = []; for (let k = 0; k < 760; k++) { const sd = s > 0 ? 61 : 67, t = hash(k, sd), q = crest[Math.min(24, Math.round(t * 24))], onCrest = k % 3 === 0, v = q[1] + (onCrest ? 2 : 2 + Math.pow(hash(sd, k), 1.3) * (H - q[1])), u = q[0] + (hash(k, 3) - .5) * 22 - (onCrest ? 0 : s * (v - q[1]) * .25 * hash(3, k)); rt.push([Math.round(u), Math.round(v), k]); }
    rt.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 6 + Math.round(hash(k, 71) * 4), 5 + Math.round(hash(71, k) * 3), s < 0 ? ['#7aa070', MT.back[1], MT.back[2], MT.back[3]] : MT.back));
  });
}
function islandBase(x, Iw, Jd, kind, stairs, depth = 16) {
  const small = Iw * Jd < 100, c = Math.min(3, Math.max(1.4, Math.min(Iw, Jd) * .14)); OCT = { Iw, Jd, c: small ? 2 : c };
  const WZ = small ? -12 : -30, BW = small ? 0 : 24, H = 560, si = stairs ? stairs[0] : small ? 5 : -99;
  const jt = TERR ? TERR.jt : 99, th = TERR ? TERR.h : 0, lift = j => j < jt ? th : 0;
  const scr = p => iso(...p);
  backHills(x, [scr([0, Jd, 0]), scr([0, 0, 0]), scr([Iw, 0, 0])], BW, H, small);
  // 牆腳那一圈（左到右的螢幕點）：山身從這裡往下
  let rim, earth = null;
  if (small) {
    const cx0 = Iw / 2, cy0 = Jd / 2, n = 32, out = []; for (let k = 0; k < n; k++) { const t = k / n * TAU, r = 1 + (vn1(k * 13, 19, 9) - .5) * .18; out.push([cx0 + Math.cos(t) * (Iw / 2 + .2) * r, cy0 + Math.sin(t) * (Jd / 2 + .2) * r]); }
    earth = out; const front = out.map((p, k) => [p, k]).filter(([p]) => p[0] + p[1] > cx0 + cy0 - 2.2).sort((a, b) => (a[0][0] - a[0][1]) - (b[0][0] - b[0][1]));
    rim = front.map(([p, k]) => iso(p[0], p[1], WZ + Math.round((hash(k, 3) - .5) * 4)));
  } else {
    const rz = j => WZ * (.3 + .7 * Math.max(0, Math.min(1, (j - c) / (Jd - 2 * c)))) - lift(j);   // 右邊的牆往後越來越矮
    rim = [scr([0, Jd - c, WZ]), scr([c, Jd, WZ]), scr([Iw - c, Jd, WZ]), scr([Iw, Jd - c, rz(Jd - c)]), scr([Iw, c, rz(c)])];
  }
  const L0 = rim[0], R0 = rim[rim.length - 1], sideL = [], sideR = [];
  for (let k = 0; k <= 20; k++) { const t = k / 20; sideL.push([Math.round(L0[0] - t * 250 + (vn1(k * 11, 5, 9) - .5) * 26 * Math.min(1, t * 4)), Math.round(L0[1] + t * (H - L0[1] + 40))]); sideR.push([Math.round(R0[0] + t * 250 + (vn1(k * 11, 9, 9) - .5) * 26 * Math.min(1, t * 4)), Math.round(R0[1] + t * (H - R0[1] + 40))]); }
  const body = [...rim, ...sideR, ...sideL.reverse()];
  fillPath(x, body, MT.body);
  const mid = (rim[0][0] + R0[0]) / 2, vTop = Math.min(...rim.map(p => p[1]));
  const bp = new Path2D(); body.forEach(([u, v], k) => k ? bp.lineTo(u, v) : bp.moveTo(u, v)); bp.closePath();   // 樹冠不切邊（邊緣是一顆一顆的樹冠，不是一條直線）
  const gully = [[mid - 120, .55], [mid + 110, .5], [mid - 30, .8]];
  const inGully = (u, v) => gully.some(([g0, s]) => { const gu = g0 + (v - vTop) * (g0 < mid ? -.35 : .35); return Math.abs(u - gu) < 6 + (v - vTop) * .04 && v > vTop + 60 * s; });
  const T = []; for (let k = 0; k < 1300; k++) { const u = Math.round(L0[0] - 260 + hash(k, 21) * (R0[0] - L0[0] + 520)), v = Math.round(vTop - 6 + Math.pow(hash(21, k), .85) * (H - vTop + 30)); if (inGully(u, v) && hash(k, 5) > .25) continue; if (!x.isPointInPath(bp, u, v)) continue; T.push([u, v, k]); }
  // 三種大小（小、中、大），越下面越大
  T.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => { const cls = hash(k, 29), s = (cls < .45 ? .75 : cls < .85 ? 1 : 1.35) * (1 + Math.max(0, Math.min(1, (v - vTop) / 280)) * .6), lit = u < mid - 50 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid; canopy(x, u, v, Math.round((5 + hash(k, 23) * 3) * s), Math.round((4 + hash(23, k) * 2) * s), lit); });
  [[mid - 170, vTop + 150, 9], [mid + 150, vTop + 120, 7], [mid + 40, vTop + 230, 8], [mid - 60, vTop + 300, 6]].forEach(([u, v, r]) => { for (let yy = -r; yy <= 0; yy++) for (let xx = -r; xx <= r; xx++) { if ((xx / r) ** 2 + ((yy + r * .3) / (r * .8)) ** 2 > 1 + (hash(xx + u, yy) - .5) * .4) continue; P(x, u + xx, v + yy, xx + yy < -r * .6 ? MT.rock[0] : xx > r * .3 ? MT.rock[2] : MT.rock[1]); } R(x, u - r, v + 1, 2 * r, 1, MT.rock[3]); canopy(x, u + r, v + 2, 5, 3, MT.mid); });
  const foot = [];   // 牆腳的點：[i, j, z, k]
  if (small) {
    // 第一階：土坡往下散開（不規則的下緣、露幾顆大石頭），草地直接接到坡上，沒有一圈灰邊
    const cx0 = Iw / 2, cy0 = Jd / 2, n = earth.length;
    for (let k = 0; k < n; k++) { const p = earth[k], q = earth[(k + 1) % n]; if (p[0] + p[1] < cx0 + cy0 - 2.4 && q[0] + q[1] < cx0 + cy0 - 2.4) continue; const right = (p[0] - cx0) > (p[1] - cy0), zp = WZ + Math.round((hash(k, 3) - .5) * 4), zq = WZ + Math.round((hash((k + 1) % n, 3) - .5) * 4);
      qI(x, [[p[0], p[1], 0], [q[0], q[1], 0], [q[0] + .3, q[1] + .3, zq], [p[0] + .3, p[1] + .3, zp]], right ? '#7d6a45' : '#9a8558');
      for (let z = -2; z > zp; z -= 3) { const [u, v] = iso(p[0] + .1, p[1] + .1, z); if (hash(k, z) > .5) P(x, u, v, right ? '#6a5a3a' : '#b39f70'); if (hash(z, k) > .7) P(x, u + 1, v, '#7a9a55'); }
      foot.push([p[0] + .4, p[1] + .4, zp, k]); }
    poly(x, earth.map(p => iso(p[0], p[1], 0)), MT.grassRim);
    poly(x, earth.map(p => iso(cx0 + (p[0] - cx0) * .82, cy0 + (p[1] - cy0) * .82, 0)), MT.grass);
    for (let k = 0; k < n; k++) { const p = earth[k]; if (p[0] + p[1] < cx0 + cy0) continue; if (hash(k, 7) > .6) { const [u, v] = iso(p[0] + .15, p[1] + .15, -4); circ(x, u, v, 2 + Math.round(hash(7, k) * 2), MT.rock[1]); P(x, u - 1, v - 2, MT.rock[0]); P(x, u + 1, v + 1, MT.rock[2]); } }
    for (let k = 0; k < Iw * Jd * 3; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (((i - cx0) / (Iw / 2)) ** 2 + ((j - cy0) / (Jd / 2)) ** 2 > .9) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
  } else {
    const oct = [[c, 0], [Iw - c, 0], [Iw, c], [Iw, Jd - c], [Iw - c, Jd], [c, Jd], [0, Jd - c], [0, c]], z0 = p => [p[0], p[1], 0];
    const inset = [[c + .3, .3], [Iw - c - .3, .3], [Iw - .3, c + .3], [Iw - .3, Jd - c - .3], [Iw - c - .3, Jd - .3], [c + .3, Jd - .3], [.3, Jd - c - .3], [.3, c + .3]];
    const up = clipJ(oct, jt - .001, true), lo = TERR ? clipJ(oct, jt, false) : [], upI = clipJ(inset, jt - .001, true), loI = TERR ? clipJ(inset, jt, false) : [];
    [[up, upI], [lo, loI]].forEach(([o, ii]) => { if (o.length > 2) qI(x, o.map(z0), MT.grassRim); if (ii.length > 2) qI(x, ii.map(z0), MT.grass); });
    for (let k = 0; k < (Iw + Jd) * 18; k++) { const t = hash(k, 13), d = .2 + hash(13, k) * .25; const p = t < .5 ? [c + t * 2 * (Iw - 2 * c), Jd - d] : [Iw - d, c + (t - .5) * 2 * (Jd - 2 * c)]; if (Math.abs(p[1] - jt) < .3) continue; const [u, v] = iso(p[0], p[1]); P(x, u, v, k % 2 ? MT.grass : MT.grassRim); }
    for (let k = 0; k < Iw * Jd * 2.5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (!inOct(i, j, .7) || Math.abs(j - jt) < .2) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
    // 前埕：石板一路鋪到懸崖欄杆（看風景的拜庭），草地只留兩邊
    if (TERR) { const i0 = 2.2, i1 = Iw - 2.2, j0 = jt + .02, j1 = Jd - .35; topQ(x, i0, i1, j0, j1, .004, '#d9d1c2'); for (let i = i0 + .5; i < i1; i += .5) lineI(x, [i, j0, .005], [i, j1, .005], '#c4bcae'); for (let j = j0 + .5; j < j1; j += .5) lineI(x, [i0, j, .005], [i1, j, .005], '#c4bcae'); lineI(x, [i0, j1, .006], [i1, j1, .006], '#bdb6aa'); }
    // 廟後面：高的擋土牆（往後斜、牆頂長樹）；左邊只有矮石邊＋竹籬
    rubble(x, [c, 0], [Iw - c, 0], 0, BW, false, [0, -.5]); rubble(x, [Iw - c, 0], [Iw, c], 0, BW * .6, false, [.25, -.25]); rubble(x, [0, c], [c, 0], 0, BW * .5, true, [-.25, -.25]);
    for (let k = 0; k < Iw * 1.6; k++) { const i = c + (k + hash(k, 3)) / (Iw * 1.6) * (Iw - 2 * c), [u, v] = iso(i, -.5, BW); canopy(x, Math.round(u), Math.round(v - 3), 6 + Math.round(hash(k, 5) * 3), 5, MT.back); }
    faceS(x, 0, jt - .001, c, 0, 3, '#8a8275'); if (TERR) faceS(x, 0, Jd - c, jt, 0, 3, '#8a8275'); if (TERR) { bambooFence(x, [.1, Jd - c - .2], [.1, jt + .05], 3); bambooFence(x, [.1, jt - .05], [.1, c + .2], 3); } else bambooFence(x, [.1, Jd - c - .2], [.1, c + .2], 3);
    // 前面三面的駁坎（右邊往後越來越矮）、上下層之間的駁坎＋中間石階
    const rz = j => WZ * (.3 + .7 * Math.max(0, Math.min(1, (j - c) / (Jd - 2 * c))));
    rubble(x, [c, Jd], [Iw - c, Jd], WZ, 0, false); rubble(x, [Iw - c, Jd], [Iw, Jd - c], WZ, 0, true);
    { const B = []; for (let j = Jd - c; j > c + .01; j -= .5) B.push(j); B.push(c); if (jt > c && jt < Jd - c) B.push(jt, jt - .001); B.sort((p, q) => q - p); for (let k = 0; k < B.length - 1; k++) { const j = B[k], j2 = B[k + 1]; if (j - j2 < .01) continue; const jm = (j + j2) / 2; rubble(x, [Iw, j], [Iw, j2], rz(jm) - lift(jm), 0, true); } }
    if (TERR) {
      const gw = 1.15;
      rubble(x, [0, jt], [si - gw, jt], 0, th, false); rubble(x, [si + gw, jt], [Iw, jt], 0, th, false);
      for (let k = 0; k < 5; k++) { const z = th - (k + 1) * th / 5, j = jt + k * .2; topQ(x, si - gw, si + gw, j, j + .2, z + th / 5, '#c9c0b1'); faceF(x, si - gw, si + gw, j + .2, z, z + th / 5, k % 2 ? '#a39a8b' : '#b2a998'); }
      faceS(x, si + gw, jt, jt + 1, 0, th, '#8a8275');
      [si - gw - .15, si + gw + .15].forEach(i => { const [u, v] = at(i, jt + .05, th); R(x, u - 1, v - 4, 3, 4, '#a39b8e'); P(x, u, v - 5, '#bdb6aa'); });
    }
    // 臨崖的矮石欄：第三階前面、第四階前面＋右邊
    const gap = (i, j) => stairs && Math.abs(i - si) < 1.3 && j > Jd - .3;
    if (kind === 'stone' || kind === 'coral') { lowRail(x, [c, Jd - .08], [Iw - c, Jd - .08], 0, gap); lowRail(x, [Iw - c, Jd - .08], [Iw - .08, Jd - c], 0, gap); }
    if (kind === 'stone') { lowRail(x, [Iw - .08, Jd - c], [Iw - .08, jt + .05], 0); lowRail(x, [Iw - .08, jt - .05], [Iw - .08, c], 0); }
    [[[c, Jd], [Iw - c, Jd], () => WZ], [[Iw - c, Jd], [Iw, Jd - c], () => WZ], [[Iw, Jd - c], [Iw, c], j => rz(j) - lift(j)]].forEach(([a, b, zf], e) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < len; t += .28) { const i = a[0] + (b[0] - a[0]) * t / len, j = a[1] + (b[1] - a[1]) * t / len; if (Math.abs(i - si) < 1.5 && j > Jd - 1) continue; foot.push([i, j, zf(j), e * 1000 + Math.round(t * 10)]); } });
    // 牆腳：一條暗影、撒碎石
    foot.forEach(([i, j, z, k]) => { const [u, v] = iso(i, j, z); R(x, u - 2, v, 5, 2, 'rgba(30,40,25,.35)'); if (hash(k, 7) > .5) P(x, u + Math.round((hash(7, k) - .5) * 6), v + 2, MT.rock[hash(k, 9) > .5 ? 1 : 2]); });
  }
  // 牆腳的灌木蓋住下面幾顆，偶爾一棵樹冠探上來
  foot.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1])).forEach(([i, j, z, k]) => {
    const [u, v] = iso(i + .15, j + .15, z); const lit = u < mid - 40 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid;
    canopy(x, Math.round(u), Math.round(v + 3), 4 + Math.round(hash(k, 3) * 2), 3, lit);
    if (hash(k, 91) > .9) { const tall = Math.min(-z, 22) + 3; canopy(x, Math.round(u), Math.round(v - tall + 7), 6 + Math.round(hash(k, 93) * 2), 6, lit); }
  });
}
// 上下層的中軸：參道從前埕的石階下面開始鋪
const _wideAxis = wideAxis;
wideAxis = function (x, i, j0, j1, w) { if (TERR && j0 < TERR.jt + 1.05) j0 = TERR.jt + 1.05; if (j1 > j0) _wideAxis(x, i, j0, j1, w); };
// 參道（第三版）：之字形（往前一段、轉角平台、往右一段……），灰褐帶青苔、兩側切土邊和影子，轉角放石燈；第三階第一個轉角旁一座涼亭、第四階第二段口一座山門
function bridgeFront(x, ic, Jd, w, stone) {
  const tier = w < .6 ? 1 : w < .7 ? 2 : w < .9 ? 3 : 4;
  if (tier === 1) {   // 不規則的土路：一條彎的土帶，踏石大小、位置都錯開
    const pts = []; let j = Jd - .1, z = 0; for (let k = 0; k < 70; k++) { const i = ic + Math.sin(k / 6) * 1.1 + (vn1(k * 5, 11, 9) - .5) * .4; pts.push([i, j, z]); j += .3; z -= 3.6; if (at(i, j, z)[1] > 580) break; }
    for (let k = 0; k < pts.length - 1; k++) { const [i0, j0, z0] = pts[k], [i1, j1, z1] = pts[k + 1], w0 = .5 + vn1(k * 7, 3, 6) * .25, w1 = .5 + vn1(k * 7 + 7, 3, 6) * .25; qI(x, [[i0 - w0, j0, z0], [i0 + w0, j0, z0], [i1 + w1, j1, z1], [i1 - w1, j1, z1]], hash(k, 1) > .5 ? '#a48d62' : '#9a8558'); qI(x, [[i0 + w0, j0, z0], [i1 + w1, j1, z1], [i1 + w1, j1, z1 - 3], [i0 + w0, j0, z0 - 3]], '#7d6a45'); }
    pts.forEach(([i, j, z], k) => { if (hash(k, 13) > .55) { const [a, b] = at(i + (hash(k, 3) - .5) * .5, j, z); const sw = 2 + Math.round(hash(3, k) * 3); R(x, a - sw / 2, b - 1, sw, 2, '#c4bcae'); P(x, a - sw / 2, b - 1, '#d6cfc2'); P(x, a + sw / 2 - 1, b, '#a39b8e'); } if (k % 3 === 1) { shrub(x, i - 1.1, j, z - 2, k); shrub(x, i + 1.2, j + .2, z - 3, k + 50); } });
    return;
  }
  w = Math.max(.6, w);
  const TOP = '#b9b0a0', TOP2 = '#aea594', RIS = '#8f8676', SIDE = '#6f685e', DIRT = '#7d6a45';
  const step = (dir, ci, cj, z) => {   // 一階（dir 0：往 +j，dir 1：往 +i）
    if (dir === 0) { faceS(x, ci + w, cj, cj + .32, z - 7 - 8, z - 7, DIRT); faceS(x, ci + w, cj, cj + .32, z - 7, z, SIDE); faceF(x, ci - w, ci + w, cj + .32, z - 7, z, RIS); topQ(x, ci - w, ci + w, cj, cj + .32, z, hash(ci * 7 | 0, cj * 9 | 0) > .5 ? TOP : TOP2); const [u, v] = at(ci - w + hash(cj * 9 | 0, 1) * 2 * w, cj + .1, z); P(x, u, v, MT.moss); }
    else { faceF(x, ci, ci + .32, cj + w, z - 7 - 8, z - 7, DIRT); faceF(x, ci, ci + .32, cj + w, z - 7, z, '#857d70'); faceS(x, ci + .32, cj - w, cj + w, z - 7, z, RIS); topQ(x, ci, ci + .32, cj - w, cj + w, z, hash(ci * 9 | 0, cj * 7 | 0) > .5 ? TOP : TOP2); const [u, v] = at(ci + .1, cj - w + hash(ci * 9 | 0, 2) * 2 * w, z); P(x, u, v, MT.moss); }
  };
  const landing = (i0, i1, j0, j1, z) => { faceF(x, i0, i1, j1, z - 8, z, SIDE); faceS(x, i1, j0, j1, z - 8, z, '#5f594f'); topQ(x, i0, i1, j0, j1, z, '#c9c0b1'); for (let i = i0 + .4; i < i1; i += .4) lineI(x, [i, j0, z + .01], [i, j1, z + .01], '#b2a998'); };
  let ci = ic, cj = Jd - .05, z = 0, dir = 0, n = 0;
  for (let leg = 0; leg < 8; leg++) {
    const len = leg === 0 ? 5 : 6;
    for (let k = 0; k < len; k++) {
      if (dir === 0) { if (k % 2 === 0) shrub(x, ci - w - .5, cj + .1, z - 4, n); step(0, ci, cj, z); if (k % 2 === 1) shrub(x, ci + w + .55, cj + .2, z - 10, n + 100); cj += .32; }
      else { if (k % 2 === 0) shrub(x, ci + .1, cj - w - .5, z - 4, n); step(1, ci, cj, z); if (k % 2 === 1) shrub(x, ci + .2, cj + w + .55, z - 10, n + 100); ci += .32; }
      z -= 7; n++;
    }
    if (at(ci, cj, z)[1] > 590) break;
    // 轉角的平台（2w × 2w），兩盞石燈；第三階第一個轉角旁的涼亭在平台外側
    const li0 = dir === 0 ? ci - w : ci, li1 = dir === 0 ? ci + w : ci + 2 * w, lj0 = dir === 0 ? cj : cj - w, lj1 = dir === 0 ? cj + 2 * w : cj + w;
    if (tier === 3 && leg === 0) pavilionS(x, li0 - 2.0, li0 - .25, lj0, lj0 + 1.6, z - 1);
    landing(li0, li1, lj0, lj1, z);
    stoneLamp(x, li0 + .05, lj0 + .05, z); stoneLamp(x, li1 - .05, lj1 - .05, z);
    ci += w; cj += w; dir ^= 1;
    if (tier === 4 && leg === 1) shanmenS(x, ci, w, cj + .05, z);
  }
}
// 第三階右邊那片空草地：一座山泉小池（石砌池邊、一個出水口）和兩盞石燈
function springPond(x, i0, i1, j0, j1) {   // 2026-12-03 使用者：「水池浮出來了」→ 池邊貼地、不畫側面；改在平台一畫好就畫（之後的房子、樹照遠近蓋在上面），位置挪開不碰護室
  topQ(x, i0 - .2, i1 + .2, j0 - .2, j1 + .2, .02, '#bdb6aa'); lineI(x, [i0 - .2, j1 + .2, .03], [i1 + .2, j1 + .2, .03], '#a39b8e'); lineI(x, [i1 + .2, j0 - .2, .03], [i1 + .2, j1 + .2, .03], '#8a8275');
  topQ(x, i0, i1, j0, j1, .03, '#4f97a5'); topQ(x, i0, i1, j0, j0 + .12, .031, '#3f8290'); topQ(x, i0, i0 + .12, j0, j1, .031, '#3f8290'); topQ(x, i0 + .3, i1 - .5, j0 + .3, j0 + .6, .032, '#8fd0d8');
  [[i0 + .5, j0 + .7], [i1 - .6, j1 - .4]].forEach(([i, j]) => { const [u, v] = at(i, j, .3); R(x, u - 2, v - 1, 4, 2, '#f0b8b0'); P(x, u, v - 1, '#e88fa6'); R(x, u + 2, v, 3, 1, '#6f9a45'); });   // 蓮花和葉
  const [u, v] = at((i0 + i1) / 2, j0 - .25, 5); R(x, u - 2, v, 4, 3, '#8a8275'); R(x, u - 1, v + 3, 1, 3, '#9fdce4');   // 出水口
}
const _isoLv2 = isoLv2, _isoLv3c = isoLv3, _isoScene = isoScene;
isoLv2 = function (id, night, extra) { TERR = { jt: 12.6, h: 22 }; try { _isoLv2(id, night, extra); } finally { TERR = null; } };
isoLv3 = function (id, night, extra) { TERR = { jt: 20.25, h: 22 }; const E = function (x) { const sv = [IOFF, JB, JOFF]; IOFF = 0; JB = 0; JOFF = 0;  [IOFF, JB, JOFF] = sv; if (extra) return extra(x); }; E.plaza = extra && extra.plaza; E.avoid = [...((extra && extra.avoid) || []), [18.7, 8.5, 2.4], [17.0, 10.4, .8], [20.4, 6.6, .8]]; try { _isoLv3c(id, night, E); } finally { TERR = null; } };
isoScene = function (id, night, extra) { TERR = { jt: 24.85, h: 22 }; try { _isoScene(id, night, extra); } finally { TERR = null; } };
// ===== 山的第四版（2026-12-02 三位第三輪審稿，使用者「全部改」）=====
// 前牆分三段（左右高低錯開、中段往後退、最高降到約三分之二），前緣順著山勢微彎、切角不工整，牆腳堆土坡、灌木、攀藤，兩側樹帶壓過牆角；
// 上下層中間的駁坎加高、中軸主階加寬、兩旁石欄和花台，底下一條暗影；後牆後面的山比牆高、右後角兩段退台；
// 山身和山脊的交界加凹凸；坡上的樹一群一群、留幾塊露土；石階壓暗、兩側石扶手、轉角平台有側面和投影；晚上前埕石板壓暗
let MFRONT = null;   // 前緣的形狀（給參道、中軸用）：{ a, b, r }，a～b 那一段往後退 r
function backHills(x, pts, BW, H, small) {
  const [Lc, Bk, Rc] = pts, span = Rc[0] - Lc[0], hh = small ? 26 : 46 + span * .05;
  fogBank(x, Math.round(Lc[1] + 120), 700, 16, .55, 31, NIGHT ? '#9aa8c8' : '#f2f5f2', u => u < Lc[0] - 40 || u > Rc[0] + 40);
  const top = []; for (let k = 0; k <= 44; k++) { const t = k / 44, u = Lc[0] - 24 + t * (span + 90), baseV = u < Bk[0] ? Lc[1] + (Bk[1] - Lc[1]) * Math.max(0, Math.min(1, (u - Lc[0]) / (Bk[0] - Lc[0]))) - 4 : Bk[1] + (Rc[1] - Bk[1]) * Math.max(0, Math.min(1, (u - Bk[0]) / (Rc[0] - Bk[0]))) - BW; const g = Math.max(0, 1 - ((u - Bk[0]) / (span * .66 + 40)) ** 2); top.push([u, Math.round(baseV - Math.max(small ? 8 : 16, hh * Math.sqrt(g)) - (vn1(k * 7, 43, 8) - .5) * 14)]); }
  fillPath(x, [...top, [Rc[0] + 66, Rc[1] + 20], [Bk[0], Bk[1] + 10], [Lc[0] - 24, Lc[1] + 10]], MT.back[2]);
  const ts = []; for (let k = 0; k < (small ? 140 : 500); k++) { const q = top[Math.floor(hash(k, 81) * 45)], u = Math.round(q[0] + (hash(k, 83) - .5) * 20), v = Math.round(q[1] + (k % 3 === 0 ? 2 : 3 + hash(83, k) * (hh + BW + 14))); ts.push([u, v, k]); }
  ts.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 6 + Math.round(hash(k, 87) * 4), 5 + Math.round(hash(87, k) * 3), u < Bk[0] - 40 ? ['#7aa070', MT.back[1], MT.back[2], MT.back[3]] : MT.back));
  [[-1, Lc], [1, Rc]].forEach(([s, P0]) => {
    const crest = []; for (let k = 0; k <= 24; k++) { const t = k / 24, u = P0[0] + s * (4 + t * 250), v = P0[1] - (small ? 22 : 44) * (1 - t * t) + t * 150 + Math.round((vn1(k * 9, s > 0 ? 3 : 7, 14) - .5) * 26 + Math.sin(t * 7 + s) * 8); crest.push([u, v]); }
    fillPath(x, [...crest, [crest[24][0], H + 20], [P0[0] - s * 40, H + 20], [P0[0] - s * 40, P0[1] + 30]], MT.back[2]);
    const rt = []; for (let k = 0; k < 760; k++) { const sd = s > 0 ? 61 : 67, t = hash(k, sd), q = crest[Math.min(24, Math.round(t * 24))], onCrest = k % 3 === 0, v = q[1] + (onCrest ? 2 : 2 + Math.pow(hash(sd, k), 1.3) * (H - q[1])), u = q[0] + (hash(k, 3) - .5) * 22 - (onCrest ? 0 : s * (v - q[1]) * .25 * hash(3, k)); rt.push([Math.round(u), Math.round(v), k]); }
    rt.sort((a, b) => a[1] - b[1]).forEach(([u, v, k]) => canopy(x, u, v, 6 + Math.round(hash(k, 71) * 4), 5 + Math.round(hash(71, k) * 3), s < 0 ? ['#7aa070', MT.back[1], MT.back[2], MT.back[3]] : MT.back));
  });
}
// 攀藤：從牆頂往下垂幾條綠
function vines(x, a, b, z0, z1, seed) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = .3; t < len; t += .9 + hash(seed, t * 10 | 0) * 1.4) { if (hash(t * 10 | 0, seed) < .45) continue; const i = a[0] + (b[0] - a[0]) * t / len, j = a[1] + (b[1] - a[1]) * t / len, n = 3 + Math.round(hash(seed, t * 7 | 0) * (z1 - z0) * .45); for (let k = 0; k < n; k++) { const [u, v] = iso(i, j, z1 - k); P(x, u + (k % 3 === 2 ? 1 : 0), v, k % 2 ? '#5d7c43' : '#7a9a55'); } } }
// 牆腳的土坡（一條從牆腳往外斜下去的土和草）
function footMound(x, a, b, z, out) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < len; t += .25) { const t2 = Math.min(len, t + .25), p = [a[0] + (b[0] - a[0]) * t / len, a[1] + (b[1] - a[1]) * t / len], q = [a[0] + (b[0] - a[0]) * t2 / len, a[1] + (b[1] - a[1]) * t2 / len], h = 3 + Math.round(vn1(t * 9, 5, 4) * 4); qI(x, [[p[0], p[1], z + h], [q[0], q[1], z + h], [q[0] + out[0], q[1] + out[1], z - 4], [p[0] + out[0], p[1] + out[1], z - 4]], hash(t * 10 | 0, 3) > .5 ? '#6f8a4a' : '#7d6a45'); } }
function islandBase(x, Iw, Jd, kind, stairs, depth = 16) {
  const small = Iw * Jd < 100, c = Math.min(3, Math.max(1.4, Math.min(Iw, Jd) * .14)); OCT = { Iw, Jd, c: small ? 2 : c };
  const WZ = small ? -12 : -20, BW = small ? 0 : 24, H = 560, si = stairs ? stairs[0] : small ? 5 : -99;
  const jt = TERR ? TERR.jt : 99, th = TERR ? TERR.h : 0, lift = j => j < jt ? th : 0;
  const scr = p => iso(...p);
  MFRONT = null;
  backHills(x, [scr([0, Jd, 0]), scr([0, 0, 0]), scr([Iw, 0, 0])], BW, H, small);
  if (small) return islandBaseSmall(x, Iw, Jd, WZ, H, si);
  const a = c + (Iw - 2 * c) * .3, b = c + (Iw - 2 * c) * .7, r = .6; MFRONT = { a, b, r, Jd };
  // 前緣：左段最高、中段往後退比較矮、右段中間高；切角拆成兩段（不工整）
  const HL = -20, HM = -13, HR = -17, HD = -15;
  const rz = j => -(5 + 10 * Math.max(0, Math.min(1, (j - c) / (Jd - 2 * c)))) - lift(j);   // 右邊往後越來越矮
  // 第五輪（廟宇設計師）：左前、右前兩個角往裡縮、多折幾下，平台不再是工整的八角形
  const LA = [c + 1.2, Jd], LB = [c + .3, Jd - .9], LC = [.7, Jd - 1.7], LD = [0, Jd - c - 1.2], RA = [Iw - c - .8, Jd], RB = [Iw - c * .3 - .3, Jd - 1.1], RC = [Iw, Jd - c - .9];
  OCT = { Iw, Jd, c: c + 1.6 };
  const outline = [[c, 0], [Iw - c, 0], [Iw, c], RC, RB, RA, [b, Jd + .1], [b, Jd - r], [a, Jd - r], [a, Jd + .15], LA, LB, LC, LD, [0, c]];
  const rim = [scr([...LD, HD]), scr([...LC, HD]), scr([...LB, HL]), scr([...LA, HL]), scr([a, Jd + .15, HL]), scr([b, Jd + .1, HR]), scr([...RA, HR]), scr([...RB, HD]), scr([...RC, rz(RC[1])]), scr([Iw, c, rz(c)])];
  const L0 = rim[0], R0 = rim[rim.length - 1], sideL = [], sideR = [];
  for (let k = 0; k <= 44; k++) { const t = k / 44, bump = (vn1(k * 13, 5, 3) - .5) * 12 + (vn1(k * 5, 8, 9) - .5) * 26 * Math.min(1, t * 4); sideL.push([Math.round(L0[0] - t * 250 + bump), Math.round(L0[1] + t * (H - L0[1] + 40))]); const bump2 = (vn1(k * 13, 9, 3) - .5) * 12 + (vn1(k * 5, 12, 9) - .5) * 26 * Math.min(1, t * 4); sideR.push([Math.round(R0[0] + t * 250 + bump2), Math.round(R0[1] + t * (H - R0[1] + 40))]); }
  const body = [...rim, ...sideR, ...sideL.reverse()];
  fillPath(x, body, MT.body);
  const mid = (L0[0] + R0[0]) / 2, vTop = Math.min(...rim.map(p => p[1]));
  const bp = new Path2D(); body.forEach(([u, v], k) => k ? bp.lineTo(u, v) : bp.moveTo(u, v)); bp.closePath();
  // 坡上：幾塊露土的空地；樹一群一群（小、中、大三級，越下面越大），群跟群之間疏一點
  const clear = []; for (let k = 0; k < 6; k++) { const u = Math.round(mid + (hash(k, 101) - .5) * 420), v = Math.round(vTop + 70 + hash(101, k) * (H - vTop - 60)); if (!x.isPointInPath(bp, u, v)) continue; const rx = 12 + Math.round(hash(k, 103) * 10), ry = 5 + Math.round(hash(103, k) * 4); clear.push([u, v, rx, ry]); for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx / rx) ** 2 + (yy / ry) ** 2, nz = vn1(xx * 3 + yy * 17 + u, 41, 5); if (e > .75 + nz * .45) continue; const h1 = hash(u * 31 + xx, v * 17 + yy); P(x, u + xx, v + yy, e > .7 && h1 > .4 ? '#6f9048' : h1 > .9 ? '#86a061' : nz > .55 ? '#9a8558' : '#8f7f56'); } if (hash(k, 107) > .4) { R(x, u - 2, v - 1, 4, 2, MT.rock[1]); P(x, u - 2, v - 1, MT.rock[0]); } }
  const inClear = (u, v) => clear.some(([cu, cv, rx, ry]) => ((u - cu) / (rx + 4)) ** 2 + ((v - cv) / (ry + 3)) ** 2 < 1);
  const T = [];
  for (let g = 0; g < 70; g++) { const gu = L0[0] - 240 + hash(g, 111) * (R0[0] - L0[0] + 480), gv = vTop - 4 + Math.pow(hash(111, g), .8) * (H - vTop + 30), n = 10 + Math.floor(hash(g, 113) * 16), rad = 18 + hash(113, g) * 26;
    for (let k = 0; k < n; k++) { const ang = hash(g * 31 + k, 7) * TAU, d = Math.sqrt(hash(7, g * 31 + k)) * rad, u = Math.round(gu + Math.cos(ang) * d * 1.6), v = Math.round(gv + Math.sin(ang) * d * .7); if (!x.isPointInPath(bp, u, v) || inClear(u, v)) continue; T.push([u, v, g * 31 + k]); } }
  for (let k = 0; k < 260; k++) { const u = Math.round(L0[0] - 240 + hash(k, 21) * (R0[0] - L0[0] + 480)), v = Math.round(vTop - 4 + hash(21, k) * (H - vTop + 30)); if (x.isPointInPath(bp, u, v) && !inClear(u, v)) T.push([u, v, 9000 + k]); }
  T.sort((p, q) => p[1] - q[1]).forEach(([u, v, k]) => { const cls = hash(k, 29), base = cls < .45 ? 3 : cls < .85 ? 5 : 7, s = 1 + Math.max(0, Math.min(1, (v - vTop) / 280)) * .5, uu = u + (hash(k, 77) - .5) * 90, lit = uu < mid - 50 ? MT.lit : uu > mid + 40 ? MT.dk : MT.mid; canopy(x, u, v, Math.round(base * 1.3 * s), Math.round(base * s), lit); });
  [[mid - 170, vTop + 150, 9], [mid + 150, vTop + 120, 7], [mid + 40, vTop + 230, 8]].forEach(([u, v, rr]) => { if (!x.isPointInPath(bp, u, v)) return; for (let yy = -rr; yy <= 0; yy++) for (let xx = -rr; xx <= rr; xx++) { if ((xx / rr) ** 2 + ((yy + rr * .3) / (rr * .8)) ** 2 > 1 + (hash(xx + u, yy) - .5) * .4) continue; P(x, u + xx, v + yy, xx + yy < -rr * .6 ? MT.rock[0] : xx > rr * .3 ? MT.rock[2] : MT.rock[1]); } R(x, u - rr, v + 1, 2 * rr, 1, MT.rock[3]); canopy(x, u + rr, v + 2, 5, 3, MT.mid); });
  // 平台頂面（上下兩層各畫各的）
  const inset = outline.map(([i, j]) => [Iw / 2 + (i - Iw / 2) * (1 - .6 / Iw), Jd / 2 + (j - Jd / 2) * (1 - .6 / Jd)]);
  const up = clipJ(outline, jt - .001, true), lo = TERR ? clipJ(outline, jt, false) : [], upI = clipJ(inset, jt - .001, true), loI = TERR ? clipJ(inset, jt, false) : [];
  [[up, upI], [lo, loI]].forEach(([o, ii]) => { if (o.length > 2) qI(x, o.map(p => [p[0], p[1], 0]), MT.grassRim); if (ii.length > 2) qI(x, ii.map(p => [p[0], p[1], 0]), MT.grass); });
  for (let k = 0; k < Iw * Jd * 2.5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (!inOct(i, j, .8) || Math.abs(j - jt) < .2 || (j > Jd - r - .2 && i > a && i < b)) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
  if (TERR) {   // 前埕：石板鋪到懸崖欄杆，晚上壓暗
    const P1 = NIGHT ? '#a39c8f' : '#d9d1c2', LN = NIGHT ? '#958e82' : '#c4bcae', i0 = LA[0] + .5, i1 = RA[0] - .3, j0 = jt + .02;
    [[i0, a, Jd - .35], [a, b, Jd - r - .12], [b, i1, Jd - .35]].forEach(([p, q, j1]) => { topQ(x, p, q, j0, j1, .004, P1); for (let i = Math.ceil(p * 2) / 2; i < q; i += .5) lineI(x, [i, j0, .005], [i, j1, .005], LN); for (let j = j0 + .5; j < j1; j += .5) lineI(x, [p, j, .005], [q, j, .005], LN); });
  }
  // 廟後面：高的擋土牆（往後斜），右後角兩段退台，左後角半高；左邊只有矮石邊＋竹籬
  // 後牆（第五輪）：從後角往右一段一段變矮、每段往後退一點，牆頂後面的樹冠蓋過來
  const NB = 4, LB4 = (Iw - 2 * c) / NB, BH = k => Math.round(BW - k * (BW - 8) / (NB - 1));
  // 2026-12-03 使用者說畫壞了：每段往後退會在段跟段之間露出縫、像幾片浮在山上的石板 → 牆連成一道，只有高度一段一段變矮，段跟段之間補上矮下來那一截的側面
  for (let k = 0; k < NB; k++) { const i0b = c + k * LB4, i1b = i0b + LB4, hk = BH(k); rubble(x, [i0b, 0], [i1b, 0], 0, hk, false, [0, -.45]); if (k < NB - 1) { const h2 = BH(k + 1); qI(x, [[i1b, -.45 * h2 / hk, h2], [i1b, -.45, hk], [i1b, -.85, hk], [i1b, -.85, h2]], MT.rock[2]); lineI(x, [i1b, -.45, hk], [i1b, -.85, hk], '#b9b2a4'); } }
  rubble(x, [Iw - c, 0], [Iw, c], 0, 11, false, [.12, -.12]); qI(x, [[Iw - c + .12, -.12, 11], [Iw + .12, c - .12, 11], [Iw + .62, c - .62, 11], [Iw - c + .62, -.62, 11]], MT.grassRim); rubble(x, [Iw - c + .62, -.62], [Iw + .62, c - .62], 11, 22, false, [.12, -.12]);
  rubble(x, [0, c], [c, 0], 0, BW * .5, true, [-.25, -.25]);
  for (let k = 0; k < Iw * 2; k++) { const i = c + (k + hash(k, 3)) / (Iw * 2) * (Iw - 2 * c), seg = Math.min(NB - 1, Math.floor((i - c) / LB4)), [u, v] = iso(i, -.6, BH(seg)); canopy(x, Math.round(u), Math.round(v + 1), 6 + Math.round(hash(k, 5) * 3), 6, MT.back); }
  for (let k = 0; k < 5; k++) { const [u, v] = iso(Iw - c + .8 + k * c * .2, -.8 + k * c * .2, 22); canopy(x, Math.round(u), Math.round(v - 3), 7, 5, MT.back); }
  faceS(x, 0, jt - .001, c, 0, 3, '#8a8275'); if (TERR) faceS(x, 0, Jd - c, jt, 0, 3, '#8a8275');
  if (TERR) { bambooFence(x, [.1, Jd - c - .2], [.1, jt + .05], 3); bambooFence(x, [.1, jt - .05], [.1, c + .2], 3); } else bambooFence(x, [.1, Jd - c - .2], [.1, c + .2], 3);
  // 前面的牆（三段＋拆開的切角）、中段退進去那一塊坡
  qI(x, [[a, Jd - r, HM], [b, Jd - r, HM], [b, Jd + .1, HR - 2], [a, Jd + .15, HL]], MT.body);
  const fw = [[LD, LC, HD, true], [LC, LB, HD, false], [LB, LA, HL, false], [LA, [a, Jd + .15], HL, false], [[a, Jd + .15], [a, Jd - r], HL, true], [[a, Jd - r], [b, Jd - r], HM, false], [[b, Jd + .1], RA, HR, false], [RA, RB, HD, true], [RB, RC, HD, true]];
  fw.forEach(([p, q, h, side], k) => { rubble(x, p, q, h, 0, side); vines(x, p, q, h, 0, k + 11); });
  { const B = []; for (let j = RC[1]; j > c + .01; j -= .5) B.push(j); B.push(c); if (jt > c && jt < RC[1]) B.push(jt, jt - .001); B.sort((p, q) => q - p); for (let k = 0; k < B.length - 1; k++) { const j = B[k], j2 = B[k + 1]; if (j - j2 < .01) continue; const jm = (j + j2) / 2; rubble(x, [Iw, j], [Iw, j2], rz(jm), 0, true); } }
  vines(x, [Iw, RC[1]], [Iw, jt + .01], -12, 0, 29);
  // 上下層中間：駁坎＋加寬的中軸主階（兩旁石欄、上面兩個花台）、底下一條暗影
  if (TERR) {
    const gw = 2.1;
    qI(x, [[0, jt, .006], [Iw, jt, .006], [Iw, jt + .3, .006], [0, jt + .3, .006]], 'rgba(30,40,25,.32)');
    rubble(x, [0, jt], [si - gw, jt], 0, th, true); rubble(x, [si + gw, jt], [Iw, jt], 0, th, true); lineI(x, [0, jt, th], [si - gw, jt, th], '#e4ddd0'); lineI(x, [si + gw, jt, th], [Iw, jt, th], '#e4ddd0');
    const n = 6; for (let k = 0; k < n; k++) { const z = th - (k + 1) * th / n, j = jt + k * .2; topQ(x, si - gw, si + gw, j, j + .2, z + th / n, NIGHT ? '#a39c8f' : '#c9c0b1'); faceF(x, si - gw, si + gw, j + .2, z, z + th / n, k % 2 ? '#a39a8b' : '#b2a998'); }
    faceS(x, si + gw, jt, jt + 1.2, 0, th, '#8a8275');
    [si - gw - .1, si + gw + .1].forEach(i => { let prev = null; for (let k = 0; k <= n; k++) { const j = jt + k * .2, z = th - k * th / n + (k === 0 ? 0 : 0), [u, v] = at(i, j, z); R(x, u, v - 4, 2, 4, '#9a9286'); P(x, u, v - 4, '#bdb6aa'); if (prev) lineS(x, prev[0], prev[1] - 4, u, v - 4, '#a39b8e'); prev = [u, v]; } });
    [si - gw - 1.1, si + gw + .3].forEach(i => { faceF(x, i, i + .8, jt - .05, 0, 4, '#a85538'); faceS(x, i + .8, jt - .55, jt - .05, 0, 4, '#7a3a26'); topQ(x, i, i + .8, jt - .55, jt - .05, 4, '#6f8a4a'); [[.15, -.2], [.35, -.3], [.25, -.12]].forEach(([di, dj], q) => { const [u, v] = at(i + di, jt + dj, 3); P(x, u, v - 1, q % 2 ? '#f0b8b0' : '#f1d36b'); }); });
  }
  if (LV3) { springPond(x, 17.4, 20.0, 7.2, 9.8); stoneLamp(x, 17.0, 10.4, 0); stoneLamp(x, 20.4, 6.6, 0); }   // 第三階右邊的山泉小池（先畫，房子、樹照遠近蓋在上面）
  // 臨崖的矮石欄
  const gap = (i, j) => stairs && Math.abs(i - si) < 1.3 && j > Jd - r - .3;
  if (kind === 'stone' || kind === 'coral') { lowRail(x, [LA[0], Jd - .08], [a, Jd + .07], 0); lowRail(x, [a, Jd - r - .08], [b, Jd - r - .08], 0, gap); lowRail(x, [b, Jd + .02], [RA[0], Jd - .08], 0); lowRail(x, [RA[0], RA[1] - .08], [RB[0] - .05, RB[1] - .08], 0); lowRail(x, [RB[0] - .05, RB[1] - .08], [RC[0] - .08, RC[1]], 0); }
  if (kind === 'stone') { lowRail(x, [Iw - .08, RC[1]], [Iw - .08, jt + .05], 0); lowRail(x, [Iw - .08, jt - .05], [Iw - .08, c], 0); }
  // 牆腳：土坡、暗影、碎石，再蓋一圈灌木；兩側的樹帶壓過牆角
  const foot = [];
  [[LD, LC, HD], [LC, LB, HD], [LB, LA, HL], [LA, [a, Jd + .15], HL], [[a, Jd - r], [b, Jd - r], HM], [[b, Jd + .1], RA, HR], [RA, RB, HD], [RB, RC, HD]].forEach(([p, q, h], e) => {
    footMound(x, p, q, h, [.25, .45]);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < len; t += .28) { const i = p[0] + (q[0] - p[0]) * t / len, j = p[1] + (q[1] - p[1]) * t / len; if (Math.abs(i - si) < 1.5 && j > Jd - r - 1) continue; foot.push([i, j, h, e * 1000 + Math.round(t * 10)]); } });
  for (let t = 0; t < RC[1] - c; t += .28) { const j = RC[1] - t; foot.push([Iw, j, rz(j), 7000 + Math.round(t * 10)]); }
  foot.forEach(([i, j, z, k]) => { const [u, v] = iso(i, j, z); R(x, u - 2, v, 5, 2, 'rgba(30,40,25,.35)'); if (hash(k, 7) > .5) P(x, u + Math.round((hash(7, k) - .5) * 6), v + 2, MT.rock[hash(k, 9) > .5 ? 1 : 2]); });
  foot.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1])).forEach(([i, j, z, k]) => {
    const [u, v] = iso(i + .15, j + .15, z), lit = u < mid - 40 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid;
    canopy(x, Math.round(u), Math.round(v + 2), 4 + Math.round(hash(k, 3) * 2), 3 + Math.round(hash(3, k) * 2), lit);
    if (hash(k, 91) > .88) canopy(x, Math.round(u), Math.round(v + z / 2 + 4), 6 + Math.round(hash(k, 93) * 2), 6, lit);
  });
  [[scr([LC[0] - .5, LC[1] + .3, -8]), 15, 11], [scr([LB[0] - .2, LB[1] + .6, -12]), 12, 9], [scr([-.2, Jd * .6, -2]), 11, 8], [scr([RB[0] + .4, RB[1] + .4, -12]), 13, 10], [scr([Iw + .5, c + 1, -4]), 12, 9], [scr([Iw + .4, Jd * .55, -8]), 11, 8]].forEach(([[u, v], rx, ry], k) => canopy(x, Math.round(u), Math.round(v), rx, ry, k < 3 ? MT.lit : MT.dk));
}
function islandBaseSmall(x, Iw, Jd, WZ, H, si) {   // 第一階：土坡上的小台地（跟第三版一樣，山身改成一群一群的樹）
  const cx0 = Iw / 2, cy0 = Jd / 2, n = 32, earth = []; for (let k = 0; k < n; k++) { const t = k / n * TAU, r = 1 + (vn1(k * 13, 19, 9) - .5) * .18; earth.push([cx0 + Math.cos(t) * (Iw / 2 + .2) * r, cy0 + Math.sin(t) * (Jd / 2 + .2) * r]); }
  const front = earth.map((p, k) => [p, k]).filter(([p]) => p[0] + p[1] > cx0 + cy0 - 2.2).sort((a, b) => (a[0][0] - a[0][1]) - (b[0][0] - b[0][1]));
  const rim = front.map(([p, k]) => iso(p[0], p[1], WZ + Math.round((hash(k, 3) - .5) * 4)));
  const L0 = rim[0], R0 = rim[rim.length - 1], sideL = [], sideR = [];
  for (let k = 0; k <= 44; k++) { const t = k / 44, b1 = (vn1(k * 13, 5, 3) - .5) * 12 + (vn1(k * 5, 8, 9) - .5) * 26 * Math.min(1, t * 4), b2 = (vn1(k * 13, 9, 3) - .5) * 12 + (vn1(k * 5, 12, 9) - .5) * 26 * Math.min(1, t * 4); sideL.push([Math.round(L0[0] - t * 250 + b1), Math.round(L0[1] + t * (H - L0[1] + 40))]); sideR.push([Math.round(R0[0] + t * 250 + b2), Math.round(R0[1] + t * (H - R0[1] + 40))]); }
  const body = [...rim, ...sideR, ...sideL.reverse()]; fillPath(x, body, MT.body);
  const bp = new Path2D(); body.forEach(([u, v], k) => k ? bp.lineTo(u, v) : bp.moveTo(u, v)); bp.closePath();
  const mid = (L0[0] + R0[0]) / 2, vTop = Math.min(...rim.map(p => p[1])), T = [];
  for (let g = 0; g < 60; g++) { const gu = L0[0] - 240 + hash(g, 111) * (R0[0] - L0[0] + 480), gv = vTop - 4 + Math.pow(hash(111, g), .8) * (H - vTop + 30), cnt = 10 + Math.floor(hash(g, 113) * 16), rad = 18 + hash(113, g) * 26; for (let k = 0; k < cnt; k++) { const ang = hash(g * 31 + k, 7) * TAU, d = Math.sqrt(hash(7, g * 31 + k)) * rad, u = Math.round(gu + Math.cos(ang) * d * 1.6), v = Math.round(gv + Math.sin(ang) * d * .7); if (x.isPointInPath(bp, u, v)) T.push([u, v, g * 31 + k]); } }
  for (let k = 0; k < 220; k++) { const u = Math.round(L0[0] - 240 + hash(k, 21) * (R0[0] - L0[0] + 480)), v = Math.round(vTop - 4 + hash(21, k) * (H - vTop + 30)); if (x.isPointInPath(bp, u, v)) T.push([u, v, 9000 + k]); }
  T.sort((p, q) => p[1] - q[1]).forEach(([u, v, k]) => { const cls = hash(k, 29), base = cls < .45 ? 3 : cls < .85 ? 5 : 7, s = 1 + Math.max(0, Math.min(1, (v - vTop) / 280)) * .5, uu = u + (hash(k, 77) - .5) * 90, lit = uu < mid - 50 ? MT.lit : uu > mid + 40 ? MT.dk : MT.mid; canopy(x, u, v, Math.round(base * 1.3 * s), Math.round(base * s), lit); });
  const foot = [];
  for (let k = 0; k < n; k++) { const p = earth[k], q = earth[(k + 1) % n]; if (p[0] + p[1] < cx0 + cy0 - 2.4 && q[0] + q[1] < cx0 + cy0 - 2.4) continue; const right = (p[0] - cx0) > (p[1] - cy0), zp = WZ + Math.round((hash(k, 3) - .5) * 4), zq = WZ + Math.round((hash((k + 1) % n, 3) - .5) * 4);
    qI(x, [[p[0], p[1], 0], [q[0], q[1], 0], [q[0] + .3, q[1] + .3, zq], [p[0] + .3, p[1] + .3, zp]], right ? '#7d6a45' : '#9a8558');
    for (let z = -2; z > zp; z -= 3) { const [u, v] = iso(p[0] + .1, p[1] + .1, z); if (hash(k, z) > .5) P(x, u, v, right ? '#6a5a3a' : '#b39f70'); if (hash(z, k) > .7) P(x, u + 1, v, '#7a9a55'); }
    foot.push([p[0] + .4, p[1] + .4, zp, k]); }
  poly(x, earth.map(p => iso(p[0], p[1], 0)), MT.grassRim);
  poly(x, earth.map(p => iso(cx0 + (p[0] - cx0) * .82, cy0 + (p[1] - cy0) * .82, 0)), MT.grass);
  for (let k = 0; k < n; k++) { const p = earth[k]; if (p[0] + p[1] < cx0 + cy0) continue; if (hash(k, 7) > .6) { const [u, v] = iso(p[0] + .15, p[1] + .15, -4); circ(x, u, v, 2 + Math.round(hash(7, k) * 2), MT.rock[1]); P(x, u - 1, v - 2, MT.rock[0]); P(x, u + 1, v + 1, MT.rock[2]); } }
  for (let k = 0; k < Iw * Jd * 3; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; if (((i - cx0) / (Iw / 2)) ** 2 + ((j - cy0) / (Jd / 2)) ** 2 > .9) continue; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? '#7f985a' : '#96ae6e'); }
  foot.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1])).forEach(([i, j, z, k]) => { if (Math.abs(i - si) < 1.4 && j > Jd - 1) return; const [u, v] = iso(i + .15, j + .15, z), lit = u < mid - 40 ? MT.lit : u > mid + 40 ? MT.dk : MT.mid; canopy(x, Math.round(u), Math.round(v + 3), 4 + Math.round(hash(k, 3) * 2), 3, lit); if (hash(k, 91) > .9) canopy(x, Math.round(u), Math.round(v - 10), 6, 6, lit); });
}
// 中軸：前緣中段往後退了，參道也從退進去的那一條開始
const _wideAxis3 = wideAxis;
wideAxis = function (x, i, j0, j1, w) { if (MFRONT && j1 > MFRONT.Jd - MFRONT.r - .02) j1 = MFRONT.Jd - MFRONT.r - .02; _wideAxis3(x, i, j0, j1, w); };
// 參道（第四版）：壓暗、兩側石扶手、轉角平台有石頭側面和往下坡的投影
const _bridgeFront3 = bridgeFront;
function bridgeFrontV4(x, ic, Jd, w, stone) {
  const tier = w < .6 ? 1 : w < .7 ? 2 : w < .9 ? 3 : 4;
  if (tier === 1) return _bridgeFront3(x, ic, Jd, w, stone);
  if (MFRONT) Jd = MFRONT.Jd - MFRONT.r;
  w = Math.max(.6, w);
  const TOP = '#a89f8f', TOP2 = '#9e9584', RIS = '#7f7767', SIDE = '#625c53', DIRT = '#6f5e3d';
  const post = (i, j, z) => { const [u, v] = at(i, j, z); R(x, u, v - 4, 1, 4, '#8a8275'); P(x, u, v - 5, '#a39b8e'); };
  const step = (dir, ci, cj, z, k) => {
    if (dir === 0) { faceS(x, ci + w, cj, cj + .32, z - 7 - 8, z - 7, DIRT); faceS(x, ci + w, cj, cj + .32, z - 7, z, SIDE); faceF(x, ci - w, ci + w, cj + .32, z - 7, z, RIS); topQ(x, ci - w, ci + w, cj, cj + .32, z, hash(ci * 7 | 0, cj * 9 | 0) > .5 ? TOP : TOP2); const [u, v] = at(ci - w + hash(cj * 9 | 0, 1) * 2 * w, cj + .1, z); P(x, u, v, MT.moss); if (k % 2 === 0) { post(ci - w + .05, cj + .1, z); post(ci + w - .05, cj + .1, z); lineI(x, [ci + w - .05, cj + .1, z + 4], [ci + w - .05, cj + .42, z - 3], '#9a9286'); } }
    else { faceF(x, ci, ci + .32, cj + w, z - 7 - 8, z - 7, DIRT); faceF(x, ci, ci + .32, cj + w, z - 7, z, '#776f62'); faceS(x, ci + .32, cj - w, cj + w, z - 7, z, RIS); topQ(x, ci, ci + .32, cj - w, cj + w, z, hash(ci * 9 | 0, cj * 7 | 0) > .5 ? TOP : TOP2); const [u, v] = at(ci + .1, cj - w + hash(ci * 9 | 0, 2) * 2 * w, z); P(x, u, v, MT.moss); if (k % 2 === 0) { post(ci + .1, cj - w + .05, z); post(ci + .1, cj + w - .05, z); lineI(x, [ci + .1, cj + w - .05, z + 4], [ci + .42, cj + w - .05, z - 3], '#9a9286'); } }
  };
  const landing = (i0, i1, j0, j1, z) => { qI(x, [[i0, j1, z - 10], [i1, j1, z - 10], [i1 + .2, j1 + .25, z - 13], [i0 + .2, j1 + .25, z - 13]], 'rgba(30,40,25,.35)'); faceS(x, i1, j0, j1, z - 10, z, '#5f594f'); faceF(x, i0, i1, j1, z - 10, z, SIDE); for (let z2 = z - 3; z2 > z - 10; z2 -= 3) lineI(x, [i0, j1, z2], [i1, j1, z2], '#56504a'); topQ(x, i0, i1, j0, j1, z, NIGHT ? '#a39c8f' : '#bdb4a4'); for (let i = i0 + .4; i < i1; i += .4) lineI(x, [i, j0, z + .01], [i, j1, z + .01], '#a39a8b'); };
  let ci = ic, cj = Jd - .05, z = 0, dir = 0, n = 0;
  for (let leg = 0; leg < 8; leg++) {
    const len = leg === 0 ? 5 : 6;
    for (let k = 0; k < len; k++) {
      if (dir === 0) { if (k % 2 === 0) shrub(x, ci - w - .5, cj + .1, z - 4, n); step(0, ci, cj, z, k); if (k % 2 === 1) shrub(x, ci + w + .55, cj + .2, z - 10, n + 100); cj += .32; }
      else { if (k % 2 === 0) shrub(x, ci + .1, cj - w - .5, z - 4, n); step(1, ci, cj, z, k); if (k % 2 === 1) shrub(x, ci + .2, cj + w + .55, z - 10, n + 100); ci += .32; }
      z -= 7; n++;
    }
    if (at(ci, cj, z)[1] > 590) break;
    const li0 = dir === 0 ? ci - w : ci, li1 = dir === 0 ? ci + w : ci + 2 * w, lj0 = dir === 0 ? cj : cj - w, lj1 = dir === 0 ? cj + 2 * w : cj + w;
    if (tier === 3 && leg === 0) pavilionS(x, li0 - 2.0, li0 - .25, lj0, lj0 + 1.6, z - 1);
    landing(li0, li1, lj0, lj1, z);
    stoneLamp(x, li0 + .05, lj0 + .05, z); stoneLamp(x, li1 - .05, lj1 - .05, z);
    ci += w; cj += w; dir ^= 1;
    if (tier === 4 && leg === 1) shanmenS(x, ci, w, cj + .05, z);
  }
}
bridgeFront = bridgeFrontV4;
// 第三階：鐘鼓樓各往外挪一格（紅屋頂不擠成一團）
const _towerS = towerS;
towerS = function (x, i0, i1, j0, j1, bell) { if (LV3) { const d = bell ? 1 : -1; i0 += d; i1 += d; } return _towerS(x, i0, i1, j0, j1, bell); };

// 2026-12-03 使用者：「功德主的也畫壞了」→ 一塊平面跨過上下兩層的交界，會被拉成一片斜坡（第二階廟那一大片草地就這樣蓋掉了中間的駁坎）。
// topQ 跨過交界就切成兩塊各畫各的；廟那一區的草地只畫上層那一半（下層是前埕的石板）
function topQ(x, i0, i1, j0, j1, z, col) {
  const grassArea = col === '#9bb070'; if (grassArea) col = MT.grass;
  if (TERR) { const jt = TERR.jt - JOFF - JB, lo = Math.min(j0, j1), hi = Math.max(j0, j1);
    if (lo < jt && hi > jt) { qI(x, [[i0, lo, z], [i1, lo, z], [i1, jt - .001, z], [i0, jt - .001, z]], col); if (!grassArea) qI(x, [[i0, jt, z], [i1, jt, z], [i1, hi, z], [i0, hi, z]], col); return; } }
  qI(x, [[i0, j0, z], [i1, j0, z], [i1, j1, z], [i0, j1, z]], col);
}
// ===== 給遊戲頁用的入口（gongdeyu.html）=====
// GongdeyuDraw.draw(畫布 id, 蓋到第幾階 0～4, { night, fair })：0 是還沒登島（霧裡的小沙洲）
function isoFog(id, night) { render(id, night, (x, W, H) => {
  const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); bridgeFront(x, 5, Jd, .55, false);
  treeS(x, 2.2, 1.8, 40, 26, 22, false); juniperS(x, 7.4, 1.8);
  x.save(); x.globalAlpha = .55; x.fillStyle = NIGHT ? '#5a6488' : '#eef3f1';
  for (let b = 0; b < H; b++) for (let a = (b % 2); a < W; a += 2) x.fillRect(a, b, 1, 1);   // 霧：隔一顆蓋一層
  x.restore();
}); }
// ---- 正上方：放進小島（xiaodao.html）的海上 ----
// 畫一張 380 × 320 的正上方圖（深海透明、沒有左邊的主島和往西的橋），裁成只剩島和淺灘；回 { canvas, bx, by（橋轉角，在裁好的圖裡）, stone }
function tdFair(x, lv) {   // 今天辦過廟會：參道兩邊幾個紅白條紋小攤、一串燈籠、人
  const st = STAGES[lv], fy = FRONT[lv] + TDY, sy = lv === 4 ? NCY + Math.round(st.hh * .8) - 12 : NCY + st.hh - 4, half = lv === 4 ? 17 : lv >= 2 ? 9 : 7;
  for (let v = fy + 8, k = 0; v < sy - 6; v += 10, k++) [NCX - half - 4, NCX + half].forEach((a, q) => {
    R(x, a + 1, v + 1, 5, 4, 'rgba(30,40,30,.28)'); for (let i = 0; i < 5; i++) R(x, a + i, v, 1, 4, (i + k + q) % 2 ? '#f6efe2' : (k % 2 ? '#3f8f7a' : C.red[1]));
    P(x, a + 2 + (q ? -6 : 7), v + 2, ['#5f7fa3', '#b07a52', '#a86a6a'][k % 3]); P(x, a + 3 + (q ? -7 : 8), v + 4, ['#c9a24a', '#7d8f5c', '#5f7fa3'][k % 3]);
  });
  for (let a = NCX - half - 2; a <= NCX + half + 2; a += 2) P(x, a, fy + 4 + Math.round(Math.sin((a - NCX + half) / (2 * half + 4) * Math.PI) * 2), (a / 2) % 2 ? C.red[1] : '#5e2a20');
}
function topIsle(tier, o = {}) {
  const lv = Math.max(0, Math.min(4, tier | 0)), c = document.createElement('canvas'); c.width = 380; c.height = 320;
  EMBED = true;
  try { [draw0, draw1, draw2, draw3, draw4][lv](c); } finally { }
  const br = typeof EMBED === 'object' ? EMBED : null; EMBED = false;
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0);
  if (o.fair && lv >= 1) tdFair(x, lv);
  const st = STAGES[lv], pad = 30, x0 = Math.max(0, NCX - st.hw - pad), y0 = Math.max(0, NCY - st.hh - pad), x1 = Math.min(380, NCX + st.hw + pad), y1 = Math.min(320, Math.max(NCY + st.hh + pad, br ? br.y + 10 : 0));
  const out = document.createElement('canvas'); out.width = x1 - x0; out.height = y1 - y0; out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { canvas: out, bx: br ? br.x - x0 : out.width / 2, by: br ? br.y - y0 : out.height - 6, stone: br ? br.stone : false, cx: NCX - x0, cy: NCY - y0 };
}
// 彎的橋（2026-12-02 使用者：手機是直的，功德嶼放下面、橋從家裡出發、可以彎）：pts 是沿著橋的點（一顆像素左右一點），
// onLand(x, y) 回 true 的地方畫成路（以後那塊地買下來就是路），其他畫成橋；stone 是石橋，否則木橋
function bridgeCurve(ctx, pts, stone, onLand) {
  if (pts.length < 2) return;
  const w = stone ? 4 : 3, n = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const land = pts.map(p => onLand ? onLand(p[0], p[1]) : false);
  const top = stone ? '#ddd5c7' : K.wood, seam = stone ? C.stone[3] : K.wood2, railA = stone ? C.stone[0] : '#d9cba5', railB = stone ? C.stone[2] : '#c9b48a';
  pts.forEach((p, i) => { if (land[i]) return; for (let k = -w; k <= w; k++) P(ctx, p[0] + n[i][0] * k + 2, p[1] + n[i][1] * k + 3, 'rgba(20,40,50,.28)'); });   // 影子
  let run = 0; pts.forEach((p, i) => { if (land[i]) return; run++; if (run % 12 === 0) [-w, w].forEach(k => { const a = Math.round(p[0] + n[i][0] * k), b = Math.round(p[1] + n[i][1] * k); R(ctx, a, b, 2, 4, stone ? C.stone[2] : K.post); ripple(ctx, a - 1, b + 5, 3); }); });   // 樁
  pts.forEach((p, i) => { if (land[i]) { for (let k = -2; k <= 2; k++) P(ctx, p[0] + n[i][0] * k, p[1] + n[i][1] * k, stone ? '#d6cfc2' : '#c9b48a'); return; } for (let k = -w; k <= w; k++) P(ctx, p[0] + n[i][0] * k, p[1] + n[i][1] * k, top); });
  let s = 0; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (land[i]) continue; if (Math.floor(s / (stone ? 5 : 3)) !== Math.floor((s - 1) / (stone ? 5 : 3))) for (let k = -w + 1; k < w; k++) P(ctx, pts[i][0] + n[i][0] * k, pts[i][1] + n[i][1] * k, seam); }   // 木板／石板的縫
  pts.forEach((p, i) => { if (land[i]) return; P(ctx, p[0] + n[i][0] * -w, p[1] + n[i][1] * -w, railA); P(ctx, p[0] + n[i][0] * w, p[1] + n[i][1] * w, railB); });   // 兩邊的欄杆
}
// 往西接回小島的那一段橋（畫在小島的世界座標上）：從 x0 到 x1、高度 y
function bridgeTo(ctx, x0, x1, y, stone) { if (x1 <= x0) return; if (stone) stoneBridge(ctx, x0, x1, y); else woodBridge(ctx, x0, x1, y); }
// ---- 小島地圖上的小圖示（2026-12-02 使用者：放在小屋旁的山上、山中寺廟的感覺、小島上用簡易圖示）----
// 一座小山（三層綠、幾顆石頭、一條石階從山腳上去），山頂一座照階數變大的廟；0 是山頂一團霧。回一張 66 × 58 的畫布
function mapIcon(tier, o = {}) {
  const c = document.createElement('canvas'); c.width = 66; c.height = 58; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // 2026-12-02 第二版（三位審稿，使用者「整批改」）：看得出隆起的小山丘——左上亮、右下暗，影子沿著山的輪廓走、山頂一圈亮邊，
  // 山腳抖散進草地（不再有硬邊的方塊）；樹用島上那套圓樹；廟改成看得到屋頂的紅瓦燕尾小廟（金頂只給第四階），右下有影子
  const cx = 33, BY = 46, RX = 30, H = 27, FLAT = 9;
  const GR = { hi: '#c1d390', lit: '#b3c784', l2: '#a5bb79', mid: '#97ad6f', m2: '#86a061', dk: '#7a9358', sh: '#6c8250' };
  const topAt = dx => { const a = Math.max(0, Math.abs(dx) - FLAT) / (RX - FLAT); return a >= 1 ? BY : Math.round(BY - H * Math.pow(1 - a * a, .55)); };
  const botAt = dx => Math.round(BY + 6 * Math.sqrt(Math.max(0, 1 - (dx / RX) ** 2)));
  // 地上的影子：山腳南邊和右邊往外 2～3 顆半透明的暗（畫在島的草地上）
  for (let dx = -RX + 4; dx <= RX + 3; dx++) { const b = botAt(Math.min(RX, dx)), f = Math.max(0, (dx + RX * .4) / (RX * 1.4)); for (let k = 1; k <= 3; k++) { x.fillStyle = `rgba(40,60,30,${(.28 - k * .07) * (.4 + f * .6)})`; x.fillRect(cx + dx, b + k, 1, 1); } }
  for (let y = BY - 12; y <= BY + 4; y++) for (let k = 1; k <= 3; k++) { x.fillStyle = `rgba(40,60,30,${.24 - k * .06})`; x.fillRect(cx + RX + k - 1, y, 1, 1); }
  for (let dx = -RX; dx <= RX; dx++) {
    const t = topAt(dx), b = botAt(dx);
    for (let y = t; y <= b; y++) {
      const nx = dx / RX, ny = (y - t) / Math.max(1, b - t), n = hash(dx + 40, y + 90);
      const edge = Math.min(RX - Math.abs(dx), b - y);
      if (edge < 3 && y > BY - 4 && n < .55 - edge * .15) continue;   // 山腳抖散進草地
      const l = nx * 1.1 - (1 - ny) * .7 + ny * .6 + (n - .5) * .25;   // 光從左上來（l 越小越亮：左邊、上面亮）
      let col = l < -.9 ? GR.lit : l < -.35 ? GR.l2 : l < .15 ? GR.mid : l < .55 ? GR.m2 : GR.dk;
      if (dx > -RX * .2 && (RX - Math.abs(dx) < 3 || b - y < 3) && n > .2) col = GR.sh;   // 右邊、下緣沿著輪廓壓 2～3 顆暗邊
      if (y - t < 3 && dx < -2 && dx > -RX * .7 && n > .25) col = GR.hi;   // 山頂靠左上一小塊亮面（不是一條細弧）
      P(x, cx + dx, y, col);
    }
    if (t < BY - 1) P(x, cx + dx, t - 1, dx < 0 ? '#86a061' : '#7a9358');   // 山的上緣一道比草地深一階的稜線
  }
  // 坡上幾顆露出來的石頭
  [[-17, 39], [19, 41], [-7, 30]].forEach(([a, b]) => { R(x, cx + a, b, 3, 2, '#958d80'); P(x, cx + a, b, '#bdb6aa'); P(x, cx + a + 2, b + 1, '#7d766b'); });
  // 石階：從山腳中間彎上去到廟前
  let top = BY - H + 3;
  for (let y = BY + 4; y > top + 6; y--) { const a = cx - 1 + Math.round(Math.sin((y - top) / 4.5) * 2.2); R(x, a, y, 3, 1, y % 2 ? '#d6cfc2' : '#c4bcae'); P(x, a + 3, y, GR.sh); }
  // 圓樹（島上那套：暗底、本色、亮面、左上一點高光）
  const rtree = (a, b, r) => { const dot = (u, v, rr, col) => { for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr + rr * .6) P(x, u + xx, v + yy, col); };
    dot(a + 1, b + 1, r, 'rgba(60,80,50,.35)'); dot(a, b, r, '#4a6634'); dot(a - .4, b - .4, r - 1, '#5d7c43'); dot(a - 1, b - 1, Math.max(1, r - 2), '#7a9a55'); P(x, a - Math.ceil(r / 2), b - Math.ceil(r / 2), '#9cb96f'); };
  const TR = [[-22, 38, 3], [-14, 43, 3], [21, 37, 3], [15, 44, 3], [-25, 44, 2], [25, 44, 2], [-18, 31, 2], [19, 30, 2], [-10, 36, 2], [10, 38, 2]];
  TR.filter(([a, b]) => b > top + 4).forEach(([a, b, r]) => rtree(cx + a, b, r));
  if (tier <= 0) {   // 霧：一層一層軟軟的白雲蓋在山頂（不是碎方塊）
    const strip = (u, v, len, al) => { for (let xx = 0; xx < len; xx++) { const f = Math.min(xx, len - 1 - xx); if (f < 4 && (xx + v) % 2) continue; if (f < 2 && xx % 3) continue; x.fillStyle = `rgba(248,250,250,${al})`; x.fillRect(u + xx, v, 1, 1); if (f > 3 && xx % 4 !== 1) x.fillRect(u + xx, v + 1, 1, 1); } };
    strip(cx - 20, top - 1, 24, .4); strip(cx - 4, top + 4, 22, .35); strip(cx - 14, top + 9, 16, .3);   // 細細的薄霧，兩端用棋盤格抖散、長短錯開
    c.lights = []; return c;
  }
  // 小廟（看得到屋頂的斜俯視）：台基 → 牆和紅門 → 屋頂（後坡一窄條、正脊和燕尾、前坡） → 右下影子
  const hall = (w, d, by, roof, door = true) => {
    const l = cx - (w >> 1), r = l + w - 1, wallH = Math.max(2, Math.round(d * .45));
    R(x, l + 2, by + 1, w, 2, GR.sh); R(x, r + 1, by - wallH - d + 2, 2, wallH + d, 'rgba(70,90,60,.45)');   // 右下影子
    R(x, l - 1, by, w + 2, 1, '#c9c0b1');   // 台基
    R(x, l, by - wallH, w, wallH, '#e8e0d2'); if (door) { R(x, cx - 1, by - wallH + 1, 3, wallH - 1, C.red[1]); P(x, cx, by - wallH + 1, C.nail[1]); }
    const ry = by - wallH - d;   // 正脊那一列
    R(x, l + 1, ry - 1, w - 2, 1, roof[2]);   // 後坡露出來一窄條
    for (let k = 1; k <= d; k++) R(x, l - (k > d - 1 ? 1 : 0), ry + k, w + (k > d - 1 ? 2 : 0), 1, k === d ? roof[2] : k === 1 ? roof[0] : k % 2 ? roof[1] : shade(roof[1], .06));
    R(x, l, ry, w, 1, '#d8cfc0');   // 正脊
    P(x, l - 1, ry - 1, '#f1ece2'); P(x, l - 2, ry - 2, '#f1ece2'); P(x, r + 1, ry - 1, '#f1ece2'); P(x, r + 2, ry - 2, '#f1ece2');   // 燕尾
    return ry;
  };
  const tile = [C.tile[0], C.tile[1], C.tile[2]], gold = [C.gold[0], C.gold[1], C.gold[2]];
  let lamp = null;
  if (tier === 1) { const ry = hall(7, 3, top + 6, tile); P(x, cx, ry - 1, C.nail[1]); lamp = [cx, top + 5]; rtree(cx - 8, top + 1, 3); }
  else if (tier === 2) { hall(11, 4, top + 6, tile); lamp = [cx, top + 5]; }
  else if (tier === 3) { hall(13, 4, top + 2, tile, false); hall(9, 3, top + 8, tile); lamp = [cx, top + 7]; R(x, cx - 6, top + 9, 1, 1, C.red[1]); R(x, cx + 6, top + 9, 1, 1, C.red[1]); }
  else {   // 活菩薩（往前挪三顆，屋頂不要碰到沙灘）：兩側護廊（紅瓦細長）、中間金頂正殿、前面紅瓦三川殿；整座縮到大約原本的七成
    const top0 = top; top = top0 + 3;
    [-8, 7].forEach(a => { R(x, cx + a, top - 1, 2, 9, '#e8e0d2'); R(x, cx + a, top - 2, 2, 7, C.tile[1]); P(x, cx + a, top - 2, C.tile[0]); R(x, cx + a + 2, top - 1, 1, 9, 'rgba(70,90,60,.45)'); });
    hall(11, 5, top + 2, gold, false); hall(11, 3, top + 8, tile); lamp = [cx, top + 7];
  }
  if (o.fair && tier >= 1) { const y0 = top + 10 + (tier >= 3 ? 2 : 0); for (let k = -4; k <= 4; k++) { const yy = y0 + Math.round(Math.abs(k) * .35); P(x, cx + k * 2, yy, k % 2 ? C.nail[1] : C.red[1]); P(x, cx + k * 2, yy + 1, C.red[2]); } R(x, cx + 9, y0 + 2, 3, 2, C.red[1]); R(x, cx + 9, y0 + 1, 3, 1, '#f2c14e'); R(x, cx - 12, y0 + 2, 3, 2, '#3f8a63'); R(x, cx - 12, y0 + 1, 3, 1, '#fbf6ea'); }
  c.lights = lamp ? [lamp] : [];   // 晚上山頂點一顆暖燈（小島那邊調暗以後再畫上去）
  return c;
}
window.GongdeyuDraw = {
  draw(id, tier, o = {}) {
    const night = !!o.night, fair = !!o.fair;
    if (tier <= 0) return isoFog(id, night);
    if (tier === 1) return isoLv1(id, night, fair ? fairLv1 : null);
    if (tier === 2) return isoLv2(id, night, fair ? fairLv2 : null);
    if (tier === 3) return isoLv3(id, night, fair ? fairLv3 : null);
    return isoScene(id, night, fair ? fairExtra : null);
  },
  topIsle, bridgeTo, bridgeCurve, mapIcon,
};
})();
