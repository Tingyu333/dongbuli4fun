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
