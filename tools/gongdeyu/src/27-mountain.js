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
