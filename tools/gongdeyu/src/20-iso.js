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

