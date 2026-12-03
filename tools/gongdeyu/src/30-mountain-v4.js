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
