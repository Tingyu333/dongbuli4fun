// 我的小島：四季、天氣、小動物（2026-12-23 使用者：「好，要」，冬天要下雪）
// today(日期) 純算、不用後端：照台灣時間的日期，同一天每個人的島都一樣（作客也一樣）
//   → { ymd, season, mix: { a, b, t }（交界前後七天慢慢換）, weather: 'sun'|'cloud'|'rain'|'fog'|'snow', snow: 0～1（積雪；下雪那天 1、隔天 .4、再來 0）, first（今年冬天第一場雪）, critters: [...] }
// 顏色：夏天就是原本的樣子（一顆都不動）；其他季節把「綠色」換掉（col()），樹另外照 treePal() 一棵一棵挑
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, hash = X.hash;
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;

  // ---------- 今天 ----------
  const DAY = 864e5, SEASONS = ['spring', 'summer', 'autumn', 'winter'], seasonOfM = m => m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3;
  const dayNo = d => Math.floor((+d + 288e5) / DAY), dateOf = n => new Date(n * DAY);   // 台灣時間的第幾天
  function mixOf(n) {   // 每個季節第一天（3、6、9、12 月 1 日）前後各七天，一天換一點
    const d = dateOf(n), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, s = seasonOfM(m);
    for (const [yy, mm] of [[y, 3], [y, 6], [y, 9], [y, 12]]) { const b = Math.floor(Date.UTC(yy, mm - 1, 1) / DAY), k = n - b; if (k >= -7 && k < 7) return { a: SEASONS[(seasonOfM(mm) + 3) % 4], b: SEASONS[seasonOfM(mm)], t: (k + 8) / 15 }; }
    return { a: SEASONS[s], b: SEASONS[s], t: 1 };
  }
  const isXmas = d => d.getUTCMonth() === 11 && (d.getUTCDate() === 24 || d.getUTCDate() === 25), isWinter = n => seasonOfM(dateOf(n).getUTCMonth() + 1) === 3;
  const snowDay = n => isWinter(n) && (isXmas(dateOf(n)) || hash(n, 911) < .32);
  function weatherOf(n) {   // 晴 48%、多雲 27%、小雨 17%、起霧 8%；冬天大約三天下一次雪，沒下雪的日子雨和霧少一點
    if (snowDay(n)) return 'snow'; const h = hash(n, 313);
    return isWinter(n) ? (h < .58 ? 'sun' : h < .88 ? 'cloud' : h < .95 ? 'rain' : 'fog') : h < .48 ? 'sun' : h < .75 ? 'cloud' : h < .92 ? 'rain' : 'fog';
  }
  function firstSnow(n) { if (!snowDay(n)) return false; for (let k = n - 1; isWinter(k); k--) if (snowDay(k)) return false; return true; }
  // 今天有哪些動物（一天固定）：島上的、家門口的分開；雨雪天少一點
  function crittersOf(n, season, weather) {
    const p = (k, q) => hash(n, k) < q, dry = weather === 'sun' || weather === 'cloud', out = [];
    if (dry) out.push('gulls'); if (p(21, .5)) out.push('gullPost'); if (dry && p(22, .45)) out.push('dolphin'); if (p(23, .08)) out.push('whale'); if (dry && p(24, .3)) out.push('turtle');
    if (dry && season !== 'winter') out.push('crab'); if (dry && (season === 'spring' || season === 'summer')) out.push('butterfly'); if (weather !== 'rain' && p(25, .8)) out.push('sparrow'); if (p(26, .6)) out.push('gullRoof'); if (season === 'summer' && weather !== 'rain') out.push('firefly');
    return out;
  }
  function today(d = new Date(), force = {}) {
    const n = dayNo(d); let mix = mixOf(n), weather = weatherOf(n), snow = weather === 'snow' ? 1 : snowDay(n - 1) ? .4 : 0, first = firstSnow(n);
    if (force.season && SEASONS.includes(force.season)) { mix = { a: force.season, b: force.season, t: 1 }; if (force.season !== 'winter') { snow = 0; if (weather === 'snow') weather = 'sun'; } }
    if (force.weather) { weather = force.weather; snow = weather === 'snow' ? 1 : 0; first = weather === 'snow'; if (weather === 'snow') mix = { a: 'winter', b: 'winter', t: 1 }; }
    if (force.snow != null) snow = force.snow;
    const season = mix.t >= .5 ? mix.b : mix.a, dd = dateOf(n);
    return { ymd: dd.toISOString().slice(0, 10), n, season, mix, weather, snow, first, critters: crittersOf(n, season, weather), id: [mix.a, mix.b, mix.t.toFixed(2), weather, snow].join('|') };
  }

  // ---------- 顏色 ----------
  const isGreen = c => c[1] > c[0] && c[1] > c[2] * 1.18 && c[1] - c[2] > 16;
  const TO = {
    summer: c => c,
    spring: c => [c[0] * 1.03 + 5, c[1] * 1.05 + 7, c[2] * .98 + 4],
    autumn: c => { const l = lum(c); return lerp(c, [l * 1.14, l * .99, l * .56], .42); },
    winter: c => { const l = lum(c); return lerp(c, [l * .99, l * 1.0 + 2, l * .9 + 6], .68); },
  };
  const cache = new Map();
  function rgb(c, N) { return isGreen(c) ? lerp(TO[N.mix.a](c), TO[N.mix.b](c), N.mix.t) : c; }
  function col(c, N) { if (c[0] !== '#' || c.length !== 7) return c; const id = c + N.mix.a + N.mix.b + N.mix.t; let v = cache.get(id); if (v == null) { v = toHex(rgb(hex(c), N)); cache.set(id, v); } return v; }
  // 一棵樹是什麼顏色 [暗, 本色, 亮, 最亮]；null＝照綠色換；bare＝葉子掉光（只剩枝條）
  const TREES = {
    spring: [[.24, ['#c07a90', '#e39db2', '#f4c4d2', '#fdeaf0']], [.32, ['#b9a0a6', '#e6d3d6', '#f6ecec', '#ffffff']]],
    summer: [],
    autumn: [[.32, ['#94481f', '#c56a2b', '#e29848', '#f6c682']], [.58, ['#9a7424', '#cb9d36', '#e8c65e', '#faeaa6']], [.8, ['#77332a', '#a4483a', '#c86c54', '#e6a088']]],
    winter: [[.42, 'bare']],
  };
  function treePal(a, b, N) { const h = hash(a + 77, b + 31), s = h < N.mix.t ? N.mix.b : N.mix.a, r = hash(b + 13, a + 5); const f = TREES[s].find(q => r < q[0]); return f ? f[1] : null; }
  const SNOW = { w: '#ffffff', m: '#f0f5fa', s: '#cbd9e8', d: '#a9bdd2' };   // 雪：最亮、本色、暗面、底下的影子線
  const vn = (a, b, g, seed) => { const i = Math.floor(a / g), j = Math.floor(b / g), u = a / g - i, v = b / g - j, h = (p, q) => hash(p + seed, q); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };

  // ---------- 設施的圖：換季節色＋上緣自動積雪 ----------
  // 椰子樹不變（PALM：圖裡椰子樹的中心，2026-12-23 量的），下雪時頭頂一球雪
  const PALM = { house5: [[169, 26], [11, 68], [165, 70]], house6: [[188, 76], [6, 82]], house7: [[278, 76]], house8: [[278, 76]], house9: [[278, 76]], house10: [[308, 76]], garage5: [[11, 93], [183, 93]],
    resort1: [[10, 48], [124, 52]], resort2: [[8, 26], [112, 50]], resort3: [[138, 62]], resort4: [[168, 85]], resort5: [[30, 108], [196, 108], [124, 111]], yeshi5: [[274, 67]] };
  // 房子裡面、自動算抓不到的屋頂上緣：[x0, y, x1, 厚]
  const H7 = o => [[55, 4, 95, 4], [69, 21, 85, 2], [97, 19, 110, 1], [154, 15, 164, 1], [167, 15, 177, 1], [154, 29, 164, 1], [167, 29, 177, 1], [172, 63, 180, 1], [103, 64, 130, 2]].map(([a, b, c, t]) => [a + o, b, c + o, t]);
  const ANNEX = o => [[5, 101, 132, 5], [22, 117, 117, 2], [73, 94, 83, 1]].map(([a, b, c, t]) => [a + o, b, c + o, t]);
  const ROOFS = {
    house1: [[42, 16, 76, 3], [28, 44, 35, 2]], house2: [[44, 22, 106, 3], [57, 47, 92, 1]], house3: [[31, 23, 109, 3], [90, 6, 97, 1], [64, 51, 77, 1]],
    house4: [[102, 20, 141, 4], [68, 23, 94, 2], [57, 36, 64, 1], [81, 36, 88, 1], [52, 6, 58, 1], [106, 8, 112, 1], [116, 41, 125, 1]],
    house5: [[63, 57, 71, 1], ...[97, 110, 123, 136].flatMap(a => [[a, 8, a + 10, 1], [a, 22, a + 10, 1]])],
    house6: H7(-90).slice(3), house7: H7(0), house8: H7(0).concat(ANNEX(0)), house9: H7(0).concat(ANNEX(0)), house10: H7(30).concat(ANNEX(30), [[45, 245, 95, 4], [112, 252, 118, 1], [100, 271, 129, 1], [100, 282, 129, 1]]),
    garage4: [[18, 13, 35, 1], [52, 13, 69, 1], [86, 12, 97, 1]],
  };
  // 地面鋪的（跑道、停車場、碼頭）：積薄一點
  const FLAT = /^(airfield|launchpad|dock)/;
  const imgCache = new Map();
  function img(key, im, N) {
    if (!im || !im.width) return im; const id = key + '|' + N.id; if (imgCache.has(id)) return imgCache.get(id);
    const W = im.width, H = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const I = x.getImageData(0, 0, W, H), d = I.data, o = Uint8ClampedArray.from(d), palms = PALM[key] || [], nearPalm = (a, b) => palms.some(([p, q]) => Math.hypot(a - p, b - q) < 12.5);
    const op = (a, b) => a >= 0 && b >= 0 && a < W && b < H && o[(b * W + a) * 4 + 3] === 255, G = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) if (o[k * 4 + 3] === 255) { const c = [o[k * 4], o[k * 4 + 1], o[k * 4 + 2]], a = k % W, b = (k - a) / W; if (isGreen(c)) { G[k] = 1; if (nearPalm(a, b)) { G[k] = 2; continue; } const v = rgb(c, N); d[k * 4] = v[0]; d[k * 4 + 1] = v[1]; d[k * 4 + 2] = v[2]; } }
    if (N.snow > 0) {
      const S = N.snow, put = (a, b, c) => { if (!op(a, b)) return; const v = hex(c), k = (b * W + a) * 4; d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; }, flat = FLAT.test(key), seed = key.length * 7 + key.charCodeAt(0);
      const isSand = (a, b) => { const k = (b * W + a) * 4; return key === 'house1' && o[k] > 200 && o[k] - o[k + 2] > 36; }, light = (a, b) => { const k = (b * W + a) * 4; return lum([o[k], o[k + 1], o[k + 2]]) > 196; };
      const band = (a, b, th) => { if (S < 1) { if (vn(a, b, 5, seed) < .42) return; th = Math.max(1, Math.round(th * .5)); } for (let t = 0; t < th; t++) put(a, b + t, t === 0 ? SNOW.w : SNOW.m); put(a, b + th, light(a, b + th) ? SNOW.d : SNOW.s); };   // 白屋頂前面的雪，影子線深一階才看得出來
      const wav = a => Math.round((vn(a, 3, 7, seed) - .5) * 3 + (hash(a, seed) - .5) * .9);
      for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) { if (!op(a, b) || op(a, b - 1)) continue; let L = 0; while (op(a, b + L)) L++; if (L < 4 || G[b * W + a]) { b += L; continue; }
        if (isSand(a, b)) { for (let t = 0; t < L; t++) if (isSand(a, b + t) && vn(a, b + t, 8, seed) > .66 && hash(a >> 1, b + t) > .5) put(a, b + t, '#f3efe4'); b += L; continue; }   // 帳篷的沙地：薄薄幾塊
        const base = flat ? (L >= 24 ? 2 : 1) : L >= 34 ? 4 : L >= 16 ? 3 : L >= 8 ? 2 : 1; band(a, b, Math.max(1, Math.min(L - 2, base + (base > 1 ? wav(a) : 0)))); b += L; }
      (ROOFS[key] || []).forEach(([x0, y, x1, th]) => { for (let a = x0; a <= x1; a++) band(a, y, Math.max(1, th + wav(a))); });
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const k = b * W + a; const blob = key === 'hill' && G[k] && G[k - W] && lum([o[k * 4], o[k * 4 + 1], o[k * 4 + 2]]) + 16 < lum([o[(k - W) * 4], o[(k - W) * 4 + 1], o[(k - W) * 4 + 2]]), eave = key === 'hill' && !G[k] && o[k * 4 + 3] === 255 && G[k - W] && op(a, b + 2) && !G[k + W] && !G[k + 2 * W];
        if (eave && b < H * .5) { put(a, b, SNOW.w); continue; }
        if (G[k] !== 1 || !G[k + W] || !G[k + 2 * W] || (!blob && (G[k - W] || G[k - 2 * W] || G[k - W - 1] || G[k - W + 1])) || hash(a, b + 9) < (S < 1 ? .6 : .18)) continue; put(a, b, SNOW.w); if (hash(b, a) > .45 && G[k + W]) put(a, b + 1, SNOW.m); }
      palms.forEach(([p, q]) => palmCap((a, b, c) => put(a, b, c), p, q, S));
    }
    x.putImageData(I, 0, 0); imgCache.set(id, cv); return cv;
  }
  // 椰子樹頂著一球雪（笑點：熱帶的樹戴雪帽）
  function palmCap(P, a, b, S) {
    const R = S < 1 ? [[0, -1, 1], [0, 0, 1]] : [[0, -4, 1], [0, -3, 2], [0, -2, 3], [0, -1, 3], [0, 0, 3], [0, 1, 2]];
    R.forEach(([dx, dy, w], n) => { for (let u = -w; u <= w; u++) P(a + dx + u, b + dy, n >= R.length - 2 && u > -w + 1 || u === w ? SNOW.s : u + dy < -2 ? SNOW.w : SNOW.m); });
    if (S >= 1) for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2 + .3; [4, 5, 6].forEach(q => P(Math.round(a + Math.cos(t) * q), Math.round(b + Math.sin(t) * q - 1), q === 6 ? SNOW.s : SNOW.w)); }
  }

  // ---------- 島的大圖（xiaodao-draw.js 在 opt.nature 的時候叫）----------
  // 地上的東西：春天一叢一叢的小花、秋天的落葉、下雪天草地邊緣和梯田邊的雪、沙灘薄薄一點、岩石上緣
  function ground(B, T, N, occ) {
    const W = B.W, H = B.H, F = T.F, lv = T.lv, S = N.snow, wk = s => (N.mix.a === s ? 1 - N.mix.t : 0) + (N.mix.b === s ? N.mix.t : 0), spring = wk('spring'), autumn = wk('autumn');
    const L = (i, j) => i < 0 || j < 0 || i >= W || j >= H ? -1 : lv[j * W + i], m = S > 0 ? new Uint8Array(W * H) : null;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i, f = F[k]; if (f < .53) continue;
      if (f > .73 && spring > .3 && vn(i, j, 11, 140) > .72 && hash(j + 3, i) < .1 * spring) { const c = ['#ffffff', '#f7c6d4', '#f6dd7a'][Math.floor(hash(i, j + 3) * 3)]; B.P(i, j, c); if (hash(i, j) > .5) B.P(i + 1, j, c); }
      if (f > .73 && autumn > .3 && vn(i, j, 13, 151) > .6 && hash(j + 3, i) < .035 * autumn) { const c = ['#c56a2b', '#e29848', '#a4483a', '#e8c65e'][Math.floor(hash(i, j + 3) * 4)]; B.P(i, j, c); B.P(i + 1, j, c); }
      if (!m) continue;
      const beach = f < .71, l = lv[k], n = vn(i, j, 7, 163) * .6 + vn(i, j, 23, 167) * .4;
      if (T.rock[k]) { if (!T.rock[k - W] || (n > .52 && hash(i, j) > .3)) m[k] = 1; }
      else if (beach) { if (f > .6 && n > .66 - (f - .6) * .8 && hash(i >> 1, j) > .45) m[k] = 1; }
      else { const edge = Math.max(0, 1 - (f - .71) / .1); let rim = 0; for (let t = 1; t <= 3; t++) if ((L(i, j - t) >= 0 && L(i, j - t) < l) || (L(i - t, j) >= 0 && L(i - t, j) < l)) { rim = 1; break; }
        if ((edge > 0 || rim) && n + edge * .3 + rim * .3 > (S < 1 ? .92 : .76)) m[k] = 1; } }
    // 草地中間：小小的、扁扁的雪堆，零零星星（原本用雜訊挖出來的一塊一塊，邊邊有直角）
    if (m && S >= 1) for (let gy = 0; gy < H / 22; gy++) for (let gx = 0; gx < W / 26; gx++) { if (hash(gx, gy + 71) > .3) continue; const a = gx * 26 + 4 + hash(gx + 5, gy) * 18, b = gy * 22 + 4 + hash(gy + 5, gx) * 14, rx = 4 + hash(gx, gy) * 6, ry = 1.6 + hash(gy, gx) * 1.8;
      for (let v = -5; v <= 5; v++) for (let u = -12; u <= 12; u++) { const i = Math.round(a + u), j = Math.round(b + v), k = j * W + i; if (i < 1 || j < 1 || i >= W - 1 || j >= H - 1 || F[k] < .74 || T.rock[k]) continue; const q = (u + v * .8) / rx, w = v / ry; if (q * q + w * w <= 1 + (vn(i, j, 4, 77) - .5) * .7) m[k] = 1; } }
    if (m) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; if (!m[k]) { if (m[k - W] && F[k] >= .71 && !T.rock[k]) B.P(i, j, 'rgba(70,96,130,.22)'); continue; }
      const low = !m[k + W] || !m[k + 1], up = !m[k - W] || !m[k - 1]; B.P(i, j, F[k] < .71 && !T.rock[k] ? '#f3efe4' : low && !up ? SNOW.s : hash(i, j + 5) > .93 ? SNOW.s : up ? SNOW.w : SNOW.m); }
  }
  function tree(B, a, b, r, N, K) {   // 樹：季節色；冬天有的只剩枝條；下雪時樹頂一塊雪（左上厚、右下缺口）
    const pal = treePal(a, b, N), bare = pal === 'bare', TAU = Math.PI * 2;
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r && !(bare && (xx + yy) % 2)) B.P(a + xx + 3, b + yy + 3, K.shadow);
    if (bare) { const n = 6 + (r > 5 ? 2 : 0), o = hash(a, b) * TAU; for (let k = 0; k < n; k++) { const t = o + k / n * TAU, R = r * (.75 + hash(k, a) * .3); for (let q = 0; q <= R; q++) { const u = a + Math.cos(t) * q, v = b + Math.sin(t) * q; B.P(u, v, q > R * .6 ? '#a08c76' : '#7c6852'); if (q === Math.floor(R * .55)) for (let z = 1; z < R * .45; z++) B.P(u + Math.cos(t + .8) * z, v + Math.sin(t + .8) * z, '#a08c76'); }
        if (N.snow > 0) for (let q = 1; q <= R; q++) if (Math.sin(t) < .5 && hash(q, k + a) < .75 * N.snow) B.P(a + Math.cos(t) * q, b + Math.sin(t) * q - 1, SNOW.w); }
      B.circ(a, b, 1, '#6a5744'); for (let i = 0; i < r; i++) { const t = hash(a + i, b) * TAU, rr = hash(b, a + i) * r; B.P(a + Math.cos(t) * rr, b + Math.sin(t) * rr, '#a98f58'); } return; }
    const [d, m, l, hi] = pal || [K.leaf2, K.leaf1, K.leaf3, K.leafHi];
    B.circ(a, b, r, d); B.circ(a - 1, b - 1, r - 1, m); B.circ(a - 2, b - 2, Math.max(1, r - 3), l); B.P(a - r / 2, b - r / 2, hi); B.P(a - r / 2 + 1, b - r / 2, hi);
    for (let i = 0; i < r * 2; i++) { const t = hash(a + i, b) * TAU, rr = hash(b, a + i) * r, cx = Math.cos(t), cy = Math.sin(t); B.P(a + cx * rr, b + cy * rr, cx + cy < 0 ? (pal ? hi : l) : d); }
    if (pal && !N.snow) for (let i = 0; i < r; i++) { const t = hash(a + i, b + 7) * TAU, rr = r + 1 + hash(b, a + i + 7) * 4; B.P(a + Math.cos(t) * rr, b + Math.sin(t) * rr, hash(i, a) > .5 ? m : l); }   // 樹下幾片花瓣、落葉
    if (N.snow > 0) cap(B, a, b, r, N.snow);
  }
  function cap(B, a, b, r, S) {   // 圓樹冠、灌木、石頭頂上的雪
    const lim = S < 1 ? -r * .55 : r * .12; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r + r * .4) continue; const e = y + x * .35 + (hash(a + x, b) - .5) * 2.4; if (e > lim + 1) continue; B.P(a + x, b + y, e > lim ? SNOW.s : x * x + y * y > (r - 1) * (r - 1) && x > 0 ? SNOW.s : hash(x + a, y + b) > .82 ? SNOW.s : e < -r * .5 ? SNOW.w : SNOW.m); } }

  const SNOW_N = { w: '#e2ecff', m: '#cddcfa', s: '#a9bfe8', d: '#86a0d0' }, pickSnow = N => N.night ? SNOW_N : SNOW;   // 家門口晚上的雪：先染藍，再蓋夜色

  // ---------- 天氣（樣張用的一格；會動的版本第二段再接）----------
  // out：xiaodao-draw.js render() 回的（F 離岸遠近）；x 是整個世界的畫布。顆粒有上限、房子上面不加霧
  function weatherStill(x, out, N, night, o = {}) {
    const W = out.W, H = out.H, b = o.b, R = (k, q) => hash(k * 7 + 3, q), w = N.weather;
    if (w === 'cloud') for (let k = 0; k < 3; k++) { const cx = b.x + R(k, 1) * b.w, cy = b.y + (k + .3 + R(k, 2) * .5) / 3 * b.h; x.fillStyle = night ? 'rgba(10,14,34,.16)' : 'rgba(30,50,70,.13)';   // 雲的影子慢慢飄過去
      const bl = [[0, 0, 46, 15], [-30, 5, 26, 10], [28, 6, 30, 11]]; for (let y = -18; y <= 20; y++) for (let u = -60, s0 = null; u <= 62; u++) { const in1 = u < 62 && bl.some(([p, q, rx, ry]) => ((u - p) / rx) ** 2 + ((y - q) / ry) ** 2 <= 1 + (hash(u >> 2, y + k * 50) - .5) * .12); if (in1 && s0 == null) s0 = u; if (!in1 && s0 != null) { x.fillRect(Math.round(cx) + s0, Math.round(cy) + y, u - s0, 1); s0 = null; } } }
    if (w === 'rain') { x.fillStyle = night ? 'rgba(12,18,40,.16)' : 'rgba(52,74,98,.12)'; x.fillRect(b.x, b.y, b.w, b.h);
      for (let k = 0; k < 90; k++) { const a = Math.round(b.x + R(k, 3) * b.w), c = Math.round(b.y + R(k, 4) * b.h); x.fillStyle = night ? 'rgba(170,195,230,.42)' : 'rgba(226,240,248,.62)'; for (let q = 0; q < 8; q++) x.fillRect(a - (q >> 1), c + q, 1, 1); }
      for (let k = 0; k < 40; k++) { const a = Math.round(b.x + R(k, 5) * b.w), c = Math.round(b.y + R(k, 6) * b.h); if (a < 4 || c < 4 || out.F[c * W + a] > .1) continue; x.fillStyle = 'rgba(200,232,240,.5)'; x.fillRect(a - 2, c - 1, 4, 1); x.fillRect(a - 3, c, 1, 1); x.fillRect(a + 2, c, 1, 1); x.fillRect(a - 2, c + 1, 4, 1); } }   // 海面的雨圈
    if (w === 'snow' && !o.noFlakes) for (let k = 0; k < 100; k++) { const a = Math.round(b.x + R(k, 7) * b.w), c = Math.round(b.y + R(k, 8) * b.h), big = k % 3 === 0; x.fillStyle = night ? 'rgba(214,226,248,.8)' : 'rgba(255,255,255,.92)'; x.fillRect(a, c, big ? 3 : 2, big ? 3 : 2); }
    if (w === 'fog') { const bx = Math.max(0, b.x | 0), by = Math.max(0, b.y | 0), w2 = Math.min(W - bx, Math.ceil(b.w)), h2 = Math.min(H - by, Math.ceil(b.h)), t = document.createElement('canvas'); t.width = w2; t.height = h2; const tx = t.getContext('2d'), I = tx.createImageData(w2, h2);
      for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) { const f = out.F[(j + by) * W + i + bx], e = f >= .74 ? 0 : f >= .45 ? .3 * (1 - (f - .45) / .29) : 1, n = vn(i, j * 2.6, 90, 201) * .6 + vn(i, j * 2.6, 34, 207) * .4, al = Math.floor(e * Math.max(0, Math.min(1, (n - .3) * 2.4)) * 4 + hash(i, j) * .5) / 4 * (night ? .28 : .52); const k = (j * w2 + i) * 4; I.data[k] = night ? 150 : 238; I.data[k + 1] = night ? 164 : 244; I.data[k + 2] = night ? 196 : 246; I.data[k + 3] = al * 255; }
      tx.putImageData(I, 0, 0); x.drawImage(t, bx, by); }
  }

  // ---------- 小動物（像素圖；a, b 是底部中間）----------
  const G0 = { w: '#ffffff', s: '#d3dce4', g: '#a9b4bf', k: '#4a5560', y: '#f0b23c', e: '#30353a', r: '#c8503f' };
  const SPR = {
    // 島的大圖（一顆在手機上大約 .43px，所以都在 12 顆以上）
    gullA: { p: G0, g: ['k.............k', 'kgw.........wgk', '.gwww.....wwwg.', '..gwwww.wwwwg..', '....swwwwws....', '......wwy......'] },
    gullB: { p: G0, g: ['......www......', '...wwwwwwwww...', '.gwwww.wwyswwg.', 'kgg.........ggk', 'k.............k'] },
    gullPost: { p: G0, g: ['...www....', '..wwwew...', '..wwwwyyy.', '..swwww...', '.gggwwww..', 'ggggggwww.', 'kkgggwwww.', '.kk.swww..', '....y.y...', '....y.y...'] },
    dolphin: { p: { a: '#5a6474', l: '#8b97a6', d: '#414a59', w: '#f2f0ea', f: '#f4fcfa', e: '#30353a' }, g: ['........aaaa........', '.....allllllaa......', '...alllllllllaaa....', '..allllaallwllaaa...', '.allewwwd..wwwaaaa..', 'aallwww......wwaaa..', '.aww...........aaa..', '...............aaad.', '..............aadaad', '.............ff...f.', '..f.........fffff.ff', '.fffff.....fffffffff', 'fffffff..f..fffff.ff'] },
    whale: { p: { a: '#434f66', l: '#66758f', d: '#363f52', w: '#f4fcfa', c: '#d6eef4', e: '#30353a' }, g: ['.........c...c................', '........wwc.cww...............', '.......cw.www.wc..............', '.........cwwc.................', '..........ww..................', '..........ww..................', '..........cw..................', '......aaaalllaaaaa............', '...aalllllllllllllaaa......a.a', '..allllllllllllllllllaa...aaaa', '.allellllllllllllllllaaaaaada.', '.aaaaaaaaaaaaaaaaaaaaaaaaadd..', 'wwcwwwwcwwwwwcwwwwwcwwwwcwww..', '.wwww.wwwwww.wwwww.wwwww.ww...'] },
    turtle: { p: { a: '#5e8a5a', l: '#8fb37a', d: '#3f6248', s: '#c9b98a', e: '#30353a', f: '#cdeef0' }, g: ['......sss.......', '.....sesse......', '.ss...sss...ss..', '.sss.dddd..sss..', '..ssdalaadsss...', '....dalllad.....', '....daalaad.....', '....dalllad.....', '....daalaad.....', '..ssdaaaadss....', '.sss.dddd.sss...', '.ss....s...ss...'] },
    // 家門口（一顆在手機上大約 1.5～2px）
    crab: { p: { a: '#d8604a', l: '#f08a6e', d: '#a83f30', e: '#30353a', w: '#ffffff' }, g: ['aa.........aa', 'a.a.w...w.a.a', 'aaa.e...e.aaa', '.a..a...a..a.', '..alllllllaa.', '..aallaaaaad.', '.daaaaaaaaad.', 'd.daaaaaaad.d', 'd..d.....d..d'] },
    butterflyA: { p: { a: '#f2c14e', l: '#fbe39a', d: '#8a5a36', o: '#e08a3c' }, g: ['aa.....aa', 'alo.d.ola', 'aalodolaa', '.aaadaaa.', '..aodoa..', '.aoa.aoa.', '.aa...aa.'] },
    butterflyB: { p: { a: '#f2c14e', l: '#fbe39a', d: '#8a5a36', o: '#e08a3c' }, g: ['..a.a..', '.la.al.', '.lodol.', '..ada..', '..ada..', '..a.a..'] },
    sparrow: { p: { a: '#9a6a44', d: '#6e4a30', l: '#c49a70', w: '#f0e6d6', e: '#30353a', y: '#d8a23c' }, g: ['..aaa....', '.aaaaa...', 'yaewwa...', '.weewaaa.', '.wwwladad', '.wwwllaad', '..wwwwadd', '...y.y..d'] },
    gullRoof: { p: G0, g: ['...wwww....', '..wwwwww...', '..wewwew...', '..wwyyww...', '..wwyyww...', '..swwwws...', '.gwwwwwwg..', '.ggwwwwgg..', '.kgwwwwgk..', '..ksswsk...', '...y..y....', '..yy..yy...'] },
  };
  const box = k => { const g = SPR[k].g; return [Math.max(...g.map(r => r.length)), g.length]; };
  const dim = c => { const [r, g, b] = [1, 3, 5].map(k => parseInt(c.substr(k, 2), 16)); return `rgb(${Math.round(r * .4 + 10)},${Math.round(g * .4 + 13)},${Math.round(b * .4 + 35)})`; };   // 家門口晚上那層 rgba(16,22,58,.6)
  function sprite(x, k, a, b, o = {}) {   // o.flip 左右翻、o.shadow [往右, 往下]（飛在天上的影子）、o.flat 腳下一小塊影子
    const S = SPR[k], [w, h] = box(k), X0 = Math.round(a - w / 2), Y0 = Math.round(b - h + 1), each = f => S.g.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') f(o.flip ? w - 1 - i : i, j, S.p[ch]); }));
    if (o.shadow) { x.fillStyle = 'rgba(20,40,50,.24)'; each((i, j) => x.fillRect(X0 + i + o.shadow[0], Y0 + j + o.shadow[1], 1, 1)); }
    if (o.flat) { x.fillStyle = 'rgba(30,40,30,.22)'; x.fillRect(X0 + 2, Y0 + h - 1, w - 2, 1); x.fillRect(X0 + 4, Y0 + h, w - 4, 1); }
    each((i, j, c) => { x.fillStyle = o.night ? dim(c) : c; x.fillRect(X0 + i, Y0 + j, 1, 1); });
    return [X0, Y0, w, h];
  }
  // 點到說的話（用現在點角色的那種紙條）；前面五句是使用者那邊給的，其他先寫一版
  const LINES = {
    gullRoof: ['不是在看你，是在看你手上的', '這是牠的屋頂，你只是有登記', '牠每天來，沒有一次先通知'],
    crab: ['你買地的事，牠還在生氣', '牠橫著走，因為直的那條是你的'],
    turtle: ['游了三天才到，看一眼就走了', '牠說下次來，大概是十年後'],
    firstSnow: ['只夠堆半個雪人', '另外半個，等明年'],
    rain: ['衣服一晾好就會下', '你有看氣象，氣象沒有看你'],
    gulls: ['三隻都說是另外兩隻帶錯路', '飛過去了。沒有要停的意思'],
    gullPost: ['牠站的那根，是整座碼頭最好的位置', '牠在等船。不是你的船'],
    dolphin: ['跳得很整齊，練過的', '你一轉頭牠就跳，你一看就沒了'],
    whale: ['噴一下就走，連照片都來不及拍', '牠比你的房子大，所以沒有要買'],
    butterfly: ['每一朵都聞過，沒有一朵要買', '抓不到的。不要試'],
    sparrow: ['在開會，議題是你掉的餅乾屑', '你一靠近，牠們就想起有事'],
    firefly: ['沒有電費', '牠們下班的時候會關燈'],
    fog: ['對面的島還在，只是還沒醒', '船說看不到，就先不開了'],
    snow: ['停車場是白的，鏟子是你的', '椰子樹沒有見過這種場面'],
    leaves: ['掃完一轉身又一地', '樹說它也不想要了'],
    blossom: ['開一個禮拜，掃一個月'],
  };
  // 半個雪人（第一場雪）：只夠堆下半身，上面一小坨歪的，胡蘿蔔掉在旁邊
  // 螢火蟲（夏天晚上）：一顆亮的加一圈淡淡的光，零零散散、高高低低
  function fireflies(x, iso, lv, n = 11) { const [w, h] = { 1: [9, 8], 2: [10, 9], 3: [12, 10], 4: [13, 11], 5: [14, 12], 6: [14, 12] }[lv] || [19, 12]; for (let k = 0; k < n; k++) { const [a, b] = iso(.6 + hash(k, 31) * (w - 1.2), h - .5 - hash(31, k) * 3.4, 3 + hash(k, 37) * 20), u = Math.round(a), v = Math.round(b), on = k % 3; x.fillStyle = 'rgba(214,240,120,.16)'; if (on) { x.fillRect(u - 3, v - 2, 8, 6); x.fillRect(u - 2, v - 3, 6, 8); } x.fillStyle = 'rgba(224,246,130,.4)'; x.fillRect(u - 1, v, 4, 2); x.fillRect(u, v - 1, 2, 4); x.fillStyle = on ? '#fbffc8' : '#c6dc7a'; x.fillRect(u, v, 2, 2); } }
  function snowman(x, a, b, night) { const SNOW = night ? SNOW_N : root.XiaodaoNature.SNOW; const P = (u, v, c, w = 1, h = 1) => { x.fillStyle = night ? dim(c) : c; x.fillRect(Math.round(a + u), Math.round(b + v), w, h); };
    x.fillStyle = 'rgba(30,40,60,.2)'; x.fillRect(a - 7, b, 19, 2); x.fillRect(a - 4, b + 2, 14, 1);
    const ball = (cu, cv, r, cut = -99) => { for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r + r * .5 && v >= cut) P(cu + u, cv + v, (q => q > 1.28 ? SNOW.d : q > .92 ? SNOW.s : q < .5 ? SNOW.w : SNOW.m)(Math.hypot(u + r * .4, v + r * .4) / r)); };
    ball(0, -7, 8); ball(1, -17, 4, -1);
    [[-1, -11], [-1, -7], [-1, -3]].forEach(([u, v]) => P(u, v, '#4a5560', 2, 2)); [[-8, -10], [-9, -11], [-10, -12], [-11, -12], [-10, -13]].forEach(([u, v]) => P(u, v, '#7a5a3a')); [[8, -10], [9, -11], [10, -11], [11, -12]].forEach(([u, v]) => P(u, v, '#7a5a3a'));
    P(12, -1, '#e8873a', 5, 1); P(12, -2, '#f0a45c', 3, 1); P(17, -1, '#c96a28'); }

  // ---------- 家門口大圖（xiaodao-door.js 在 opt.nature 的時候叫）----------
  function doorSky(N, night) { if (night) return N.weather === 'sun' ? null : ['#171c2e', '#262c40']; return { sun: N.season === 'autumn' ? ['#d6e6ee', '#f6e9d6'] : N.season === 'winter' ? ['#d9e6f0', '#eef0f0'] : null, cloud: ['#cfdbe2', '#e9e8e2'], rain: ['#aebcc6', '#cdd3d3'], fog: ['#dde3e4', '#eceae4'], snow: ['#c8d4de', '#e8edf0'] }[N.weather]; }
  function cloud(m, a, b, s, c1, c2) { const R = (u, v, w, h, c) => { m.fillStyle = c; m.fillRect(Math.round(a + u * s), Math.round(b + v * s), Math.round(w * s), Math.round(h * s)); }; R(0, 0, 26, 5, c1); R(4, -4, 12, 4, c1); R(14, -3, 8, 3, c1); R(-3, 2, 32, 2, c1); R(-1, 4, 28, 1, c2); R(5, -4, 5, 1, '#ffffff'); }
  function doorClouds(m, W, H, N) { const n = N.weather === 'sun' ? 2 : N.weather === 'fog' ? 0 : 5, dk = N.weather === 'rain' || N.weather === 'snow'; for (let k = 0; k < n; k++) cloud(m, (k * .23 + .04 + hash(k, 5) * .1) * W, H * (.05 + hash(5, k) * .13), .9 + hash(k, 8) * .5, dk ? '#c3ced6' : '#ffffff', dk ? '#aab8c2' : '#dfe9ee'); }
  // 圓樹、松樹、灌木、樹籬在換季的時候照這裡畫
  function doorTree(P, a, b, s, N, i, j) { const SNOW = pickSnow(N);
    const pal = treePal(Math.round(i * 10), Math.round(j * 10), N), R = 12 * s, cy = b - 26 * s;
    if (pal === 'bare') { const br = (u0, v0, t, len, w) => { for (let q = 0; q < len; q++) P(u0 + Math.cos(t) * q, v0 + Math.sin(t) * q, w > 1 ? '#8a6a4c' : '#a5886a', w, 1); return [u0 + Math.cos(t) * len, v0 + Math.sin(t) * len]; };
      [[-1.2, 1], [-1.95, 1], [-1.57, 1.15], [-.7, .8], [-2.45, .8]].forEach(([t, k], n) => { const e = br(a, b - 13 * s, t, 15 * s * k, 2); [-.5, .45].forEach((d, m) => { const f = br(e[0], e[1], t + d, 7 * s, 1); if (N.snow > 0) for (let q = 1; q < 6 * s; q++) P(e[0] + Math.cos(t + d) * q, e[1] + Math.sin(t + d) * q - 1, SNOW.w); }); if (N.snow > 0) for (let q = 4; q < 14 * s * k; q++) P(a + Math.cos(t) * q, b - 13 * s + Math.sin(t) * q - 1, q % 5 ? SNOW.m : SNOW.s, 2, 1); });
      for (let k = 0; k < 7; k++) P(a + (hash(k, 3) - .5) * R * 1.8, cy + (hash(3, k) - .5) * R * 1.3, '#a98f58', 2, 1); return; }
    const c = pal ? [pal[2], pal[1], pal[0], pal[3]] : [col('#7fae58', N), col('#5e8e44', N), col('#4a7436', N), col('#9cc873', N)];
    for (let yy = -Math.ceil(R); yy <= R; yy++) for (let xx = -Math.ceil(R); xx <= R; xx++) { const e = (xx * xx + yy * yy) / (R * R); if (e > 1 || hash(xx + 40, yy + 40) > .97) continue; const top = yy + xx * .3, n = (hash(xx >> 1, yy >> 1) - .5) * 4 * s;
      let k = top + n < -4 * s ? c[0] : yy + n * .6 < 4 * s ? c[1] : c[2]; if (pal && hash(xx >> 1, yy + 9) > .9) k = c[3];
      if (N.snow > 0) { const lim = (N.snow < 1 ? -8 : -1.5) * s + (vn(xx + 40 + i * 9, 0, 5, 7) - .5) * 7 * s; if (top < lim) k = top < lim - 1.6 ? (xx > R * .55 ? SNOW.s : top < -8 * s ? SNOW.w : SNOW.m) : SNOW.s; }
      P(a + xx, cy + yy, k); }
    if (pal && !N.snow) for (let k = 0; k < 16; k++) { const u = (hash(k, 21) - .5) * 40 * s, v = (hash(21, k) - .3) * 12 * s; P(a + u, b + v, k % 3 ? pal[1] : pal[2], 2, 1); }   // 樹下的花瓣、落葉
  }
  function pineSnow(P, a, b, s, N) { const SNOW = pickSnow(N); for (let k = 0; k < 4; k++) { const w = (10 - k * 2) * s, yy = b - 6 - k * 7 * s; for (let r = 0; r < 4 * s; r++) { const ww = Math.round(w * (r / (9 * s))); for (let u = -ww; u <= ww; u++) if (hash(u + 20, r + k * 9) < (N.snow < 1 ? .4 : .9 - r * .08)) P(a + u, yy - 9 * s + r, u > ww * .4 ? SNOW.s : SNOW.w); } } }
  function blobSnow(P, a, b, r, N) { const SNOW = pickSnow(N); for (let yy = -r; yy <= 0; yy++) for (let xx = -r - 2; xx <= r + 2; xx++) { if (xx * xx / ((r + 2) * (r + 2)) + yy * yy / (r * r) > 1) continue; if (yy + (hash(xx + 9, r) - .5) * 1.6 < -r * (N.snow < 1 ? .75 : .3)) P(a + xx, b - 2 + yy, xx > r * .6 ? SNOW.s : SNOW.w); } }
  // 平的頂面（平屋頂、樹籬、信箱、路燈）：雪從後面兩邊積過來，前緣露出一點原本的顏色
  function flatSnow(x, iso, TW, TH, i0, j0, i1, j1, zz, N, cover = .62) { const SNOW = pickSnow(N);
    const c = [iso(i0, j0, zz), iso(i1, j0, zz), iso(i1, j1, zz), iso(i0, j1, zz)], o = iso(0, 0, zz), x0 = Math.floor(Math.min(...c.map(p => p[0]))), x1 = Math.ceil(Math.max(...c.map(p => p[0]))), y0 = Math.floor(Math.min(...c.map(p => p[1]))), y1 = Math.ceil(Math.max(...c.map(p => p[1])));
    const S = N.snow < 1 ? cover * .4 : cover, small = Math.min(i1 - i0, j1 - j0) < .8, on = (px, py) => { const u = (px + .5 - o[0]) / TW, v = (py + .5 - o[1]) / TH, i = (u + v) / 2, j = (v - u) / 2; if (i < i0 || j < j0 || i > i1 || j > j1) return 0; const n = vn(px, py * 1.7, 8, 33) * .55 + vn(px, py * 1.7, 19, 37) * .45, e = Math.min((i1 - i), (j1 - j)) * TW, back = Math.max(0, 1 - Math.min(i - i0, j - j0) / .8) * .22; if (small) return N.snow < 1 ? (n < .46 ? 1 : 0) : e < .8 && n > S ? 0 : 1; return n - back < S - (e < 3 ? .14 : 0) ? 1 : 0; };
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { if (!on(px, py)) continue; const lo = !on(px, py + 1), up = !on(px, py - 1); x.fillStyle = lo ? SNOW.d : !on(px + 1, py) ? SNOW.s : up || hash(px, py) > .93 ? SNOW.w : SNOW.m; x.fillRect(px, py, 1, 1); }
  }
  // 斜屋頂正面：屋脊厚厚一條、屋簷一條，中間零星幾塊；屋簷掛幾根短短的冰柱
  function slopeSnow(x, iso, i0, i1, j0, z0, j1, z1, N) { const SNOW = pickSnow(N);
    faceSnow(x, iso(i0, j0, z0), iso(i1, j0, z0), iso(i1, j1, z1), iso(i0, j1, z1), N);
    const [p0, r0] = iso(i0, j0, z0 + 2), [p1, r1] = iso(i1, j0, z0 + 2); for (let a = Math.round(p0); a <= p1; a++) { x.fillStyle = SNOW.w; x.fillRect(a, Math.round(r0 + (r1 - r0) * (a - p0) / (p1 - p0)), 1, N.snow < 1 ? 2 : 3); } }
  // 任何一片斜面：四個角（屋脊左、屋脊右、屋簷右、屋簷左，螢幕座標）；cover 屋脊那條佔多寬
  function faceSnow(x, tl, tr, br, bl, N, cover = .3, ice = true) { const SNOW = pickSnow(N);
    const S = N.snow, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.max(2, Math.round(len(tl, bl)), Math.round(len(tr, br))), m = Math.max(4, Math.round(len(bl, br) * 1.7)), P = (p, c, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(p[0]), Math.round(p[1]), 1, h); };
    for (let u = 0; u <= m; u++) { const T = mix(tl, tr, u / m), B = mix(bl, br, u / m), th = (S < 1 ? .1 : cover) + (vn(u, 1, 13, 41) - .5) * cover, ev = S < 1 ? 1.1 : .93 - (vn(u, 5, 9, 43) - .5) * .1;
      for (let k = 0; k <= n; k++) { const t = k / n, mid = vn(u, k * 1.8, 9, 47) > .84 && S >= 1; if (t < th || t > ev || mid) P(mix(T, B, t), t < th && t > th - .06 ? SNOW.s : t > ev && t < ev + .03 ? SNOW.s : t < .08 ? SNOW.w : hash(u, k) > .94 ? SNOW.s : SNOW.m); }
      if (ice && S >= 1 && u % 13 === 5 && hash(u, 3) > .35) P([B[0], B[1] + 2], N.night ? '#c8d6f0' : '#dfeaf4', 2 + Math.floor(hash(3, u) * 3)); }
  }
  function grassSnow(px, py, N) { const SNOW = pickSnow(N); if (!(N.snow > 0)) return null; const n = vn(px, py * 1.8, 11, 61) * .5 + vn(px, py * 1.8, 34, 67) * .5, th = N.snow < 1 ? .68 : .53; if (n < th) return n > th - .022 ? SNOW.d : null; return n < th + .02 ? SNOW.s : hash(px, py) > .95 ? SNOW.s : hash(py, px) > .7 ? SNOW.w : SNOW.m; }
  // 雨、雪、霧（樣張的一格；m 是一倍座標、已經放大過的畫布）
  function doorWeather(m, W, H, N, night) { const R = (k, q) => hash(k * 11 + 5, q);
    if (N.weather === 'rain') { m.fillStyle = night ? 'rgba(12,18,40,.14)' : 'rgba(60,80,100,.13)'; m.fillRect(0, 0, W, H); for (let k = 0; k < 70; k++) { const a = R(k, 1) * W, b = R(k, 2) * H; m.fillStyle = night ? 'rgba(180,200,235,.4)' : 'rgba(236,245,250,.72)'; for (let q = 0; q < 7; q++) m.fillRect(Math.round(a - q / 3), Math.round(b + q), 1, 1); } }
    if (N.weather === 'snow') for (let k = 0; k < 70; k++) { m.fillStyle = night ? 'rgba(214,226,248,.85)' : '#ffffff'; const s = k % 4 === 0 ? 2 : 1; m.fillRect(Math.round(R(k, 3) * W), Math.round(R(k, 4) * H), s, s); }
    if (N.weather === 'fog') for (let k = 0; k < 4; k++) { m.fillStyle = night ? 'rgba(150,164,196,.1)' : 'rgba(240,244,244,.3)'; const y = H * (.24 + k * .06); m.fillRect(0, Math.round(y), W, Math.round(H * .05)); } }
  root.XiaodaoNature = { today, pickSnow, col, rgb, img, ground, tree, cap, palmCap, treePal, SNOW, SEASONS, vn, weatherStill, LINES, SPR, sprite, snowman, fireflies, doorSky, doorClouds, doorTree, pineSnow, blobSnow, flatSnow, slopeSnow, faceSnow, grassSnow, doorWeather };
})(window);
