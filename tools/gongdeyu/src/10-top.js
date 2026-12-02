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
