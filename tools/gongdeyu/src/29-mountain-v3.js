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
