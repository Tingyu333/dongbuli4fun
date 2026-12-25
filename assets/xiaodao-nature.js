// 我的小島：四季、天氣、小動物（2026-12-23 使用者：「好，要」，冬天要下雪）
// today(日期) 純算、不用後端：照台灣時間的日期，同一天每個人的島都一樣（作客也一樣）
//   → { ymd, season, mix: { a, b, t }（交界前後七天慢慢換）, weather: 'sun'|'cloud'|'rain'|'fog'|'snow', snow: 0～1（積雪；下雪那天 1、隔天 .4、再來 0）,
//     first（今年冬天第一場雪那天）, snowman（門口有半個雪人）, turn（換季那天是哪一季，平常 null）, critters: [...] }
// 規則有測試：rules_test.mjs（2026～2036 每一年，每一條都對）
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
  // 日子：md(n) 月日、dn(年, 月, 日) 那天是第幾天
  const md = n => { const d = dateOf(n); return (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }, yearOf = n => dateOf(n).getUTCFullYear(), dn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  const isWinter = n => seasonOfM(dateOf(n).getUTCMonth() + 1) === 3, winterOf = n => yearOf(n) - (md(n) < 301 ? 1 : 0);   // 冬天算在 12 月那一年
  // 節日：農曆用小島規則檔的（除夕、初一：新春檔期從初一前 15 天開始，往回推；七夕、中秋是現成的表）
  const cny = n => X.cnyYear(n * DAY), isCny1 = n => !!cny(n - 15) && !cny(n - 16), lunar = (k, n) => { const v = X.SEASONS[k].lunar[yearOf(n)]; return !!v && +v.replace('-', '') === md(n); };
  function fixedOf(n) {   // 指定天氣的日子：跨年、過年、七夕、中秋晴，萬聖節起霧，聖誕下雪
    const k = md(n); if (k === 1224 || k === 1225) return 'snow'; if (k === 1231 || k === 101) return 'sun'; if (k === 1031) return 'fog';
    return isCny1(n) || isCny1(n + 1) || lunar('qixi', n) || lunar('zhongqiu', n) ? 'sun' : null;
  }
  // 下雪：12/1 起每 4 天一組、一組抽一天（所以最多連兩天）；12/8 以前不下（樹還在換色）；聖誕那兩組固定是 24、25，22、23、26 就不會下
  const snowMemo = new Map();
  function snowDay(n) { if (!isWinter(n)) return false; let v = snowMemo.get(n); if (v != null) return v;
    const y = winterOf(n), a = dn(y, 12, 1), g = Math.floor((n - a) / 4), days = [0, 1, 2, 3].map(k => a + g * 4 + k), must = days.find(k => fixedOf(k) === 'snow'), open = days.filter(k => !fixedOf(k));
    v = n === (must != null ? must : open[Math.floor(hash(a + g, 911) * open.length)]) && n >= dn(y, 12, 8); snowMemo.set(n, v); return v; }
  // 其他天：晴 42%、多雲 24%、雨 24%、霧 10%；冬天沒下雪的日子雨和霧少一點。同一種最多連 3 天（連到的話換別種；後面緊接著指定的日子也算進去）
  const ODDS = { warm: [['sun', .43], ['cloud', .235], ['rain', .235], ['fog', .1]], winter: [['sun', .58], ['cloud', .3], ['rain', .07], ['fog', .05]] };
  const set = n => fixedOf(n) || (snowDay(n) ? 'snow' : null), W0 = dn(2025, 12, 1), weatherList = [];   // 從 2025/12/1 一天一天排，排過的記著
  const draw = (list, h) => { h *= list.reduce((t, q) => t + q[1], 0); for (const [w, p] of list) if ((h -= p) < 0) return w; return list[list.length - 1][0]; };
  function weatherOf(n) { if (n < W0) return set(n) || draw(ODDS[isWinter(n) ? 'winter' : 'warm'], hash(n, 313));
    for (let d = W0 + weatherList.length; d <= n; d++) { let w = set(d);
      if (!w) { const odds = ODDS[isWinter(d) ? 'winter' : 'warm'], run = q => { let c = 1; while (c < 5 && weatherList[d - W0 - c] === q) c++; let f = 1; while (f < 5 && set(d + f) === q) f++; return c + f - 1; }; w = draw(odds, hash(d, 313)); if (run(w) > 3) w = draw(odds.filter(q => q[0] !== w), hash(d, 317)); }
      weatherList.push(w); }
    return weatherList[n - W0]; }
  // 第一場雪：那個冬天 12/8 以後第一個下雪天；2026 年的早就過了（使用者 12/23 才看到），改成 12/24
  const FIRST = { 2026: dn(2026, 12, 24) }, firstMemo = {};
  function firstOf(y) { if (FIRST[y]) return FIRST[y]; if (firstMemo[y]) return firstMemo[y]; let n = dn(y, 12, 8); while (!snowDay(n)) n++; return firstMemo[y] = n; }
  const isSnowman = n => { if (!isWinter(n)) return false; const k = n - firstOf(winterOf(n)), m = md(n); return (k >= 0 && k < 3) || m === 1224 || m === 1225; };   // 半個雪人留三天；聖誕兩天每年都有
  // 今天有哪些動物（一天固定）：島上的、家門口的分開；雨雪天少一點
  const isDry = w => w === 'sun' || w === 'cloud';
  const oneIn = (n, size, seed) => { const g = Math.floor(n / size), days = Array.from({ length: size }, (_, k) => g * size + k), ok = days.filter(k => isDry(weatherOf(k))), l = ok.length ? ok : days; return n === l[Math.floor(hash(g, seed) * l.length)]; };   // 每幾天一組、從沒下雨的日子抽一天
  function crittersOf(n, season, weather, forced) {
    const p = (k, q) => hash(n, k) < q, dry = isDry(weather), rare = (size, seed) => (!forced || dry) && oneIn(n, size, seed), out = [];
    if (dry) out.push('gulls'); if (p(21, .5)) out.push('gullPost'); if (dry && p(22, .45)) out.push('dolphin'); if (rare(14, 23)) out.push('whale'); if (rare(11, 24)) out.push('turtle');   // 鯨魚 14 天一次、海龜 11 天一次（大約 9%）
    if (dry && season !== 'winter') out.push('crab'); if (dry && (season === 'spring' || season === 'summer')) out.push('butterfly'); if (weather !== 'rain' && p(25, .8)) out.push('sparrow'); if (p(26, .6)) out.push('gullRoof'); if (season === 'summer' && weather !== 'rain') out.push('firefly');
    return out;
  }
  function today(d = new Date(), force = {}) {
    const n = dayNo(d); let mix = mixOf(n), weather = weatherOf(n), snow = weather === 'snow' ? 1 : snowDay(n - 1) ? .4 : 0, first = isWinter(n) && n === firstOf(winterOf(n)), snowman = isSnowman(n);
    if (force.season && SEASONS.includes(force.season)) { mix = { a: force.season, b: force.season, t: 1 }; if (force.season !== 'winter') { snow = 0; first = snowman = false; if (weather === 'snow') weather = 'sun'; } }
    if (force.weather) { weather = force.weather; snow = weather === 'snow' ? 1 : 0; first = snowman = weather === 'snow'; if (weather === 'snow') mix = { a: 'winter', b: 'winter', t: 1 }; }
    if (force.snow != null) snow = force.snow;
    const season = mix.t >= .5 ? mix.b : mix.a, dd = dateOf(n), k = md(n), turn = k === 301 || k === 601 || k === 901 || k === 1201 ? SEASONS[seasonOfM(k / 100 | 0)] : null;
    return { ymd: dd.toISOString().slice(0, 10), n, season, mix, weather, snow, first, snowman, turn, critters: crittersOf(n, season, weather, !!(force.season || force.weather)), id: [mix.a, mix.b, mix.t.toFixed(2), weather, snow].join('|') };
  }

  // ---------- 顏色 ----------
  const isGreen = c => c[1] > c[0] && c[1] > c[2] * 1.18 && c[1] - c[2] > 16;
  const TO = {
    summer: c => c,
    spring: c => [c[0] * 1.03 + 5, c[1] * 1.05 + 7, c[2] * .98 + 4],
    autumn: c => { const l = lum(c); return lerp(c, [l * 1.14, l * .99, l * .56], .42); },
    winter: c => { const l = lum(c), k = Math.max(0, Math.min(1, (l - 118) / 22)); return lerp(lerp(c, [l, l * 1.04, l * .82], .35), lerp(c, [l * 1.1 + 10, l * 1.03 + 9, l * .84 + 8], .72), k); },   // 暗的（樹）留一點綠，亮的（草）變淡稻草色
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
  const GS = { w: '#f3f7fa', m: '#e4ecf3', s: '#c3d1e0' };   // 草地上的雪：比屋頂、樹頂暗一點，純白留給高的地方
  const vn = (a, b, g, seed) => { const i = Math.floor(a / g), j = Math.floor(b / g), u = a / g - i, v = b / g - j, h = (p, q) => hash(p + seed, q); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };

  // ---------- 設施的圖：換季節色＋上緣自動積雪 ----------
  // 椰子樹不變（PALM：圖裡椰子樹的中心，2026-12-23 量的），下雪時頭頂一球雪
  const PALM = { house5: [[169, 26], [11, 68], [165, 70]], house6: [[188, 76], [6, 82]], house7: [[278, 76]], house8: [[278, 76]], house9: [[278, 76]], house10: [[308, 76]], garage5: [[11, 93], [183, 93]],
    resort1: [[10, 48], [124, 52]], resort2: [[8, 26], [112, 50]], resort3: [[138, 62]], resort4: [[168, 85]], resort5: [[30, 108], [196, 108], [124, 111]], yeshi1: [[55, 53]], yeshi5: [[274, 68], [329, 35], [319, 45]] };
  // 房子裡面、自動算抓不到的屋頂上緣：[x0, y, x1, 厚]
  const H7 = o => [[55, 4, 95, 4], [69, 21, 85, 2], [97, 19, 110, 1], [154, 15, 164, 1], [167, 15, 177, 1], [154, 29, 164, 1], [167, 29, 177, 1], [172, 63, 180, 1], [103, 64, 130, 2]].map(([a, b, c, t]) => [a + o, b, c + o, t]);
  // 別館（2026-12-23 加蓋二樓）：二樓屋頂北面上緣、屋脊、一樓南面下屋靠牆那一排、玄關的小屋頂
  const ANNEX = o => [[8, 101, 129, 4], [18, 111, 120, 2], [9, 128, 128, 2], [73, 94, 83, 1]].map(([a, b, c, t]) => [a + o, b, c + o, t]);
  const ROOFS = {
    house1: [[42, 16, 76, 3], [28, 44, 35, 2]], house2: [[44, 22, 106, 3], [57, 47, 92, 1]], house3: [[31, 23, 109, 3], [90, 6, 97, 1], [64, 51, 77, 1]],
    house4: [[102, 20, 141, 4], [68, 23, 94, 2], [57, 36, 64, 1], [81, 36, 88, 1], [52, 6, 58, 1], [106, 8, 112, 1], [116, 41, 125, 1]],
    house5: [[63, 57, 71, 1], ...[97, 110, 123, 136].flatMap(a => [[a, 8, a + 10, 1], [a, 22, a + 10, 1]])],
    house6: H7(-90).slice(3), house7: H7(0), house8: H7(0).concat(ANNEX(0)), house9: H7(0).concat(ANNEX(0)), house10: H7(30).concat(ANNEX(30), [[45, 245, 95, 4], [112, 252, 118, 1], [100, 271, 129, 1], [100, 282, 129, 1]]),
    resort2: [[53, 34, 67, 1]], resort3: [[47, 32, 85, 2], [55, 40, 76, 1]], resort4: [[35, 61, 73, 2], [44, 70, 63, 1]], resort5: [[73, 69, 109, 2], [80, 76, 101, 1], [47, 81, 53, 1], [81, 91, 101, 1]],
    garage4: [[18, 13, 35, 1], [52, 13, 69, 1], [86, 12, 97, 1]],
  };
  // 地面鋪的（跑道、停車場、碼頭）：積薄一點
  const FLAT = /^(airfield|launchpad|dock)/;
  // 度假村、夜市：圖裡有沙地、石板路、泳池，這些不積雪（沙地薄薄幾塊）；站在上面的東西才照上緣算
  const WATER = new Set(['#5fb3c4', '#b6ddd4', '#d4ece6', '#e6f4f0', '#9fdce4', '#7fd3df', '#f4fcfa', '#3f93a6']);
  const isGround = c => { const d = c[0] - c[2], l = lum(c); return (d >= 22 && d <= 80 && c[0] > c[1] && Math.abs(c[1] - (c[0] + c[2]) / 2) < 16 && l > 98 && l < 236) || WATER.has(toHex(c)); };
  // 和風庭園的苔（柒以上）：四個苔色，後面三個是別館屋簷下的影子；範圍 [x0, y0, x1, y1]：茶室前的庭園、別館院子（屋頂花圃不算）
  const MOSS = { '#7a9850': 1, '#88a65c': 1, '#6a8a46': 1, '#637d43': 2, '#576d39': 2, '#617742': 2, '#4c6332': 2 }, GARDEN = { house7: [[0, 0, 96, 104]], house8: [[0, 0, 96, 87], [0, 87, 140, 153]], house9: [[0, 0, 96, 87], [0, 87, 140, 156]], house10: [[30, 0, 126, 87], [30, 87, 170, 156]] };
  // 紅楓：春天嫩紅、冬天褐，夏秋照原本；換季那幾天慢慢換
  const MAPLE = { spring: { '#a84a26': '#b8402f', '#c8642f': '#dc6148', '#e08a4a': '#f29a80' }, winter: { '#a84a26': '#7c4a34', '#c8642f': '#9c6444', '#e08a4a': '#bd8c68' } }, isMaple = c => c in MAPLE.winter;
  const mapleC = (c, N) => { if (!isMaple(c)) return c; const at = q => hex((MAPLE[q] || {})[c] || c); return toHex(lerp(at(N.mix.a), at(N.mix.b), N.mix.t)); };
  let imgCache = new Map(), imgDay = '';   // 換了一天（季節、天氣不一樣）就整批丟掉，開著很多天也不會越存越多
  function img(key, im, N) {   // im.natKey：同一個 key 有好幾張圖的時候分開記（功德・山蓋到第幾階、今天辦過廟會沒）
    if (!im || !im.width) return im; if (imgDay !== N.id) { imgCache = new Map(); imgDay = N.id; } const id = key + (im.natKey || '') + '|' + N.id; if (imgCache.has(id)) return imgCache.get(id);
    const W = im.width, H = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const I = x.getImageData(0, 0, W, H), d = I.data, o = Uint8ClampedArray.from(d), palms = PALM[key] || [], nearPalm = (a, b) => palms.some(([p, q]) => Math.hypot(a - p, b - q) < 12.5);
    const op = (a, b) => a >= 0 && b >= 0 && a < W && b < H && o[(b * W + a) * 4 + 3] === 255, G = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) if (o[k * 4 + 3] === 255) { const c = [o[k * 4], o[k * 4 + 1], o[k * 4 + 2]], a = k % W, b = (k - a) / W; if (isGreen(c)) { G[k] = 1; if (nearPalm(a, b)) { G[k] = 2; continue; } const v = rgb(c, N); d[k * 4] = v[0]; d[k * 4 + 1] = v[1]; d[k * 4 + 2] = v[2]; } }
    const garden = GARDEN[key], inG = (a, b) => !!garden && garden.some(([p, q, u, v]) => a >= p && a < u && b >= q && b < v), hexAt = k => toHex([o[k * 4], o[k * 4 + 1], o[k * 4 + 2]]);
    if (garden) for (let k = 0; k < W * H; k++) { if (o[k * 4 + 3] !== 255 || !inG(k % W, k / W | 0)) continue; const h = hexAt(k); if (isMaple(h)) { const v = hex(mapleC(h, N)); d[k * 4] = v[0]; d[k * 4 + 1] = v[1]; d[k * 4 + 2] = v[2]; } }
    if (N.snow > 0) {
      const S = N.snow, mask = cv.snowAt = new Uint8Array(W * H), put = (a, b, c) => { if (!op(a, b)) return; const v = hex(c), k = (b * W + a) * 4; mask[b * W + a] = 1; d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; }, flat = FLAT.test(key), seed = key.length * 7 + key.charCodeAt(0);
      const isSand = (a, b) => { const k = (b * W + a) * 4; return key === 'house1' && o[k] > 200 && o[k] - o[k + 2] > 36; }, light = (a, b) => { const k = (b * W + a) * 4; return lum([o[k], o[k + 1], o[k + 2]]) > 196; };
      const band = (a, b, th) => { if (/^yeshi[345]/.test(key) && a < 26 && b < 40) th = 1;   // 夜市招牌：雪只蓋外框，不蓋到字
        if (S < 1) { if (vn(a, b, 5, seed) < .42) return; th = Math.max(1, Math.round(th * .5)); } for (let t = 0; t < th; t++) put(a, b + t, t === 0 ? SNOW.w : SNOW.m); put(a, b + th, light(a, b + th) ? SNOW.d : SNOW.s); };   // 白屋頂前面的雪，影子線深一階才看得出來
      if (garden) for (let k = 0; k < W * H; k++) { const a = k % W, b = k / W | 0; if (o[k * 4 + 3] !== 255 || !inG(a, b)) continue; const h = MOSS[hexAt(k)], gx = a - garden[0][0]; if (!h) continue; G[k] = 3;   // 苔地的雪跟島上的草地同一套
        if (snowN(gx + 40, b + 40) > (S < 1 ? .66 : COVER)) put(a, b, h === 2 ? GS.s : snowN(gx + 340, b) > .62 ? GS.w : GS.m); else if (S >= 1) put(a, b, '#b4bba6'); }
      const site = /^(resort|yeshi)/.test(key);
      const wav = a => Math.round((vn(a, 3, 7, seed) - .5) * 3 + (hash(a, seed) - .5) * .9);
      if (site) siteSnow(o, G, W, H, S, put, band, wav, op);
      else for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) { if (!op(a, b) || op(a, b - 1)) continue; let L = 0; while (op(a, b + L)) L++; if (L < 4 || G[b * W + a]) { b += L; continue; }
        if (isSand(a, b)) { for (let t = 0; t < L; t++) if (isSand(a, b + t) && vn(a, b + t, 8, seed) > .66 && hash(a >> 1, b + t) > .5) put(a, b + t, '#f3efe4'); b += L; continue; }   // 帳篷的沙地：薄薄幾塊
        const base = flat ? (L >= 24 ? 2 : 1) : L >= 34 ? 4 : L >= 16 ? 3 : L >= 8 ? 2 : 1; band(a, b, Math.max(1, Math.min(L - 2, base + (base > 1 ? wav(a) : 0)))); b += L; }
      (ROOFS[key] || []).forEach(([x0, y, x1, th]) => { for (let a = x0; a <= x1; a++) band(a, y, Math.max(1, th + wav(a))); });
      if (key === 'hill') hillSnow(o, G, W, H, S, put);
      else if (!site) for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const k = b * W + a;
        if (G[k] !== 1 || !G[k + W] || !G[k + 2 * W] || G[k - W] || G[k - 2 * W] || G[k - W - 1] || G[k - W + 1] || hash(a, b + 9) < (S < 1 ? .6 : .18)) continue; put(a, b, SNOW.w); if (hash(b, a) > .45 && G[k + W]) put(a, b + 1, SNOW.m); }
      palms.forEach(([p, q]) => palmCap((a, b, c) => put(a, b, c), p, q, S));
    }
    x.putImageData(I, 0, 0); imgCache.set(id, cv); return cv;
  }
  function siteSnow(o, G, W, H, S, put, band, wav, op) {
    const g = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) if (o[k * 4 + 3] === 255) g[k] = G[k] ? 2 : isGround([o[k * 4], o[k * 4 + 1], o[k * 4 + 2]]) ? 1 : 0; const at = (a, b) => op(a, b) ? g[b * W + a] : 3;
    for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) { const c = at(a, b), sand = o[(b * W + a) * 4] > 200 && o[(b * W + a) * 4] - o[(b * W + a) * 4 + 2] > 36;
      if (c === 1 && sand && vn(a, b, 8, 57) > (S < 1 ? .8 : .66) && hash(a >> 1, b) > .5) put(a, b, '#f3efe4');   // 沙地：薄薄幾塊
      if (c === 2 && at(a, b - 1) !== 2 && G[b * W + a] === 1) { let n = 1; while (at(a, b + n) === 2) n++; if (n >= 4) for (let t = 0; t < n * (S < 1 ? .15 : .42) + (hash(a, 3) - .5) * .8; t++) put(a, b + t, t && t > n * .42 - 1 ? SNOW.s : SNOW.w); }   // 灌木：上面四成
      if (c !== 0 || at(a, b - 1) === 0) continue; let L = 1; while (at(a, b + L) === 0) L++; if (L < 4 || at(a - 1, b) === 0 && at(a + 1, b) === 0 && at(a - 1, b - 1) === 0 && at(a + 1, b - 1) === 0) continue;   // 兩邊都有東西的縫不算上緣
      const th = L >= 16 ? 3 : L >= 8 ? 2 : 1; band(a, b, Math.max(1, Math.min(L - 2, th + (th > 1 ? wav(a) : 0)))); }
  }
  // 功德・山：山坡一大片雪（跟草地同一個顏色），每一叢樹只蓋最上面四成
  function hillSnow(o, G, W, H, S, put) {
    const L = k => lum([o[k * 4], o[k * 4 + 1], o[k * 4 + 2]]), tr = k => G[k] && L(k) < 104, T = new Uint8Array(W * H);
    const inTrees = k => { const a = k % W; let l = 0, r = 0, u = 0, d = 0; for (let t = 1; t <= 6; t++) { if (a >= t && tr(k - t)) l = 1; if (a + t < W && tr(k + t)) r = 1; if (tr(k - t * W)) u = 1; if (tr(k + t * W)) d = 1; } return l + r + u + d >= 3; };   // 夾在樹中間的亮葉子不算山坡
    for (let k = 0; k < W * H; k++) { const a = k % W, b = (k - a) / W; if (G[k] && !tr(k) && !inTrees(k) && vn(a, b, 6, 9) * .4 + vn(a, b * 1.4, 17, 11) * .6 > (S < 1 ? .66 : .4)) put(a, b, a > W * .62 ? '#d3dfe9' : hash(a, b) > .9 ? GS.w : GS.m); }
    for (let k = 0; k < W * H; k++) if (tr(k) || (G[k] && inTrees(k))) T[k] = 1;
    for (let a = 0; a < W; a++) for (let b = 0; b < H; b++) { if (!T[b * W + a]) continue; let n = 1; while (b + n < H && T[(b + n) * W + a]) n++;   // 一直排一直排往下看：上下兩棵黏在一起的話，各蓋各的
      const each = n > 12 ? n / 2 : n; for (let t = 0; t < n; t++) { const d = t % Math.ceil(each), lim = Math.min(each, 9) * (S < 1 ? .15 : .42) + (hash(a, 3) - .5) * .8; if (n > 2 && d < lim) put(a, b + t, d >= lim - 1 && d > 0 ? SNOW.s : SNOW.w); }
      b += n; }
  }
  // 晚上另外疊的那一層（度假村、夜市、家的玖拾）：有雪的地方挖掉，底下染藍的雪才露得出來；燈（很亮的顆）留著。夜市不挖：晚上開市，攤子掃乾淨、燈是熱的
  //   家（玖、拾）：溫室的白屋架也很亮，要偏黃的才算燈，不然白條會蓋在雪上面（2026-12-23 審稿）
  function nightImg(key, ov, N) {
    if (!ov || !ov.width || !(N.snow > 0) || /^yeshi/.test(key)) return ov; const day = imgCache.get(key + '|' + N.id), id = key + 'n|' + N.id; if (!day || !day.snowAt || day.width !== ov.width) return ov; if (imgCache.has(id)) return imgCache.get(id);
    const cv = document.createElement('canvas'); cv.width = ov.width; cv.height = ov.height; const x = cv.getContext('2d'); x.drawImage(ov, 0, 0); const I = x.getImageData(0, 0, cv.width, cv.height), d = I.data;
    for (let k = 0; k < day.snowAt.length; k++) if (day.snowAt[k] && !(d[k * 4] > 235 && (!/^house/.test(key) || d[k * 4] - d[k * 4 + 2] > 24) && lum([d[k * 4], d[k * 4 + 1], d[k * 4 + 2]]) > 175)) d[k * 4 + 3] = 0;
    x.putImageData(I, 0, 0); imgCache.set(id, cv); return cv;
  }
  // 椰子樹頂著一球雪（笑點：熱帶的樹戴雪帽）
  function palmCap(P, a, b, S) {
    const R = S < 1 ? [[0, -1, 1], [0, 0, 1]] : [[0, -4, 1], [0, -3, 2], [0, -2, 3], [0, -1, 3], [0, 0, 3], [0, 1, 2]];
    R.forEach(([dx, dy, w], n) => { for (let u = -w; u <= w; u++) P(a + dx + u, b + dy, n >= R.length - 2 && u > -w + 1 || u === w ? SNOW.s : u + dy < -2 ? SNOW.w : SNOW.m); });
    if (S >= 1) for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2 + .3; [4, 5, 6].forEach(q => P(Math.round(a + Math.cos(t) * q), Math.round(b + Math.sin(t) * q - 1), q === 6 ? SNOW.s : SNOW.w)); }
  }

  // ---------- 島的大圖（xiaodao-draw.js 在 opt.nature 的時候叫）----------
  // 草地的雪：大塊雜訊先扭過、轉個角度，才不會看到格子的直角
  const snowN = (i, j) => { const a = i + (vn(i, j, 13, 501) - .5) * 26, b = j + (vn(i, j, 13, 503) - .5) * 26, c = Math.cos(.6), d = Math.sin(.6); return vn(i, j, 6, 163) * .18 + vn(a * c - b * d + 2000, (a * d + b * c + 2000) * 1.4, 31, 167) * .82; };
  // 島的大圖每一顆算一次就記著：蓋東西、買地會整座重畫，第二次以後不用再算（多 300 顆寬：雪地的亮面是同一張往右挪 300）
  let snowF = null, snowW = 0; const snowAt = (i, j, W, H) => { if (!snowF || snowW !== W + 300) { snowW = W + 300; snowF = new Float32Array(snowW * H).fill(-1); } const k = j * snowW + i; return snowF[k] >= 0 ? snowF[k] : (snowF[k] = snowN(i, j)); };
  const COVER = .33, GRASS = .755;   // 雪蓋草地大約八成；離沙灘 2～3 顆以內留草
  // 地上的東西：春天一叢一叢的小花、秋天的落葉、下雪天草地邊緣和梯田邊的雪、沙灘薄薄一點、岩石上緣
  function ground(B, T, N, occ) {
    const W = B.W, H = B.H, F = T.F, S = N.snow, wk = s => (N.mix.a === s ? 1 - N.mix.t : 0) + (N.mix.b === s ? N.mix.t : 0), spring = wk('spring'), autumn = wk('autumn');
    const m = S > 0 ? new Uint8Array(W * H) : null;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i, f = F[k]; if (f < .53) continue;
      if (f > .73 && spring > .3 && vn(i, j, 11, 140) > .72 && hash(j + 3, i) < .1 * spring) { const c = ['#ffffff', '#f7c6d4', '#f6dd7a'][Math.floor(hash(i, j + 3) * 3)]; B.P(i, j, c); if (hash(i, j) > .5) B.P(i + 1, j, c); }
      if (f > .73 && autumn > .3 && vn(i, j, 13, 151) > .6 && hash(j + 3, i) < .035 * autumn) { const c = ['#c56a2b', '#e29848', '#a4483a', '#e8c65e'][Math.floor(hash(i, j + 3) * 4)]; B.P(i, j, c); B.P(i + 1, j, c); }
      if (!m) continue;
      const beach = f < .71, n = beach || T.rock[k] ? vn(i, j, 7, 163) * .6 + vn(i, j, 23, 167) * .4 : 0;
      if (T.rock[k]) { if (!T.rock[k - W] || (n > .52 && hash(i, j) > .3)) m[k] = 1; }
      else if (beach) { if (f > .6 && n > .66 - (f - .6) * .8 && hash(i >> 1, j) > .45) m[k] = 1; }
      else if (S >= 1 && f > GRASS && snowAt(i, j, W, H) > COVER) m[k] = 1; }
    if (m) paintSnow(B, T, m, S);
  }
  // 雪停隔天（xiaodao-draw.js 種樹以前叫，trees 是等一下要種的樹）：只剩兩三成，留在樹下（陰的那邊多一點）和梯田邊
  function leftover(B, T, trees) {
    const W = B.W, H = B.H, F = T.F, lv = T.lv, w = new Float32Array(W * H), m = new Uint8Array(W * H);
    trees.forEach(([a, b, r]) => { const R = r + 14; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const i = Math.round(a + u), j = Math.round(b + v); if (i < 0 || j < 0 || i >= W || j >= H) continue; const d = Math.hypot(u - 2, (v - 2) * 1.25), q = Math.max(0, 1 - Math.max(0, d - r) / 13); if (q > w[j * W + i]) w[j * W + i] = q; } });
    for (let j = 11; j < H - 11; j++) for (let i = 11; i < W - 11; i++) { const k = j * W + i; if (F[k] <= GRASS || T.rock[k]) continue; let rim = 0; for (let t = 1; t <= 11; t++) if (lv[k - t * W] > lv[k] || lv[k - t] > lv[k] || (t < 6 && (lv[k + t * W] < lv[k] || lv[k + t] < lv[k]))) { rim = 1 - (t - 1) / 11; break; }   // 坎下面（背光）寬一點、坎上面窄一點
      if (Math.max(w[k], rim * .8) * .62 + snowAt(i, j, W, H) > .8) m[k] = 1; }
    paintSnow(B, T, m, .4);
  }
  function paintSnow(B, T, m, S) {
    const W = B.W, H = B.H, F = T.F;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i, grass = F[k] >= .71 && !T.rock[k];
      if (!m[k]) { if (S >= 1 && grass && F[k] > .74) B.P(i, j, 'rgba(206,214,206,.38)'); if (m[k - W] && grass) B.P(i, j, 'rgba(70,96,130,.22)'); continue; }   // 露出來的草也灰一點、霜一點
      const low = !m[k + W] || !m[k + 1], up = !m[k - W] || !m[k - 1];
      if (grass) B.P(i, j, low && !up ? GS.s : up ? GS.w : hash(i, j + 5) > .965 ? GS.s : snowAt(i + 300, j, W, H) > .62 ? GS.w : GS.m);
      else B.P(i, j, !T.rock[k] ? '#f3efe4' : low && !up ? SNOW.s : hash(i, j + 5) > .93 ? SNOW.s : up ? SNOW.w : SNOW.m); }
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
    const lim = S < 1 ? -r * .55 : -r * .2; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r + r * .4) continue; const e = y + x * .35 + (hash(a + x, b) - .5) * 2.4; if (e > lim + 1) continue; B.P(a + x, b + y, e > lim ? SNOW.s : x * x + y * y > (r - 1) * (r - 1) && x > 0 ? SNOW.s : hash(x + a, y + b) > .82 ? SNOW.s : e < -r * .5 ? SNOW.w : SNOW.m); } }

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
    // 島的大圖（一顆在手機上大約 .43px，2026-12-23 審稿後重畫大一號）
    gullA: { p: G0, g: ['kk..................kk', 'kkg................gkk', '.gwww............wwwg.', '..gwwww........wwwwg..', '...gwwwww....wwwwwg...', '....ggwwwwwwwwwwgg....', '......ggwwwwwwgg......', '.........swws.........', '..........yy..........'] },
    gullB: { p: G0, g: ['..........ww..........', '......wwwwwwwwww......', '...wwwwwwwwwwwwwwww...', '..wwwwggwwwwwwggwwww..', '.gwwgg..swwwws..ggwwg.', '.gwg.....swws.....gwg.', 'kkg.......yy.......gkk', 'kk..................kk', 'k....................k'] },
    gullPost: { p: G0, g: ['......wwww...', '.....wwwwww..', '.....wwwwew..', '.....wwwwwyyy', '.....swwwwyy.', '...ggwwwww...', '..ggggwwwww..', '.gggggggwww..', 'kkggggggwww..', 'kkkkgggwwws..', '.k..ssssss...', '......y..y...', '.....yy.yy...'] },
    dolphin: { p: { a: '#5a6474', l: '#8b97a6', d: '#414a59', w: '#f2f0ea', f: '#f4fcfa', c: '#bfe4ec', e: '#30353a' }, g: ['..................a...........', '.........lllllllaaa...........', '.......llllllllaaaa...........', '......llllllllaaaaaa..........', '.....llllaaaaaaaaaaaa.........', '....llllaaaaaaaaaaaaaa........', '...lllaaaaaawwwwwwaaaaa.......', '...lllaaawwddwwwwwdaaaaa......', '...llaaawwddd.......daaaa.....', '..llaaewwwdd..........daa.....', '..llaaww..d............aaa....', '.lllaww...............aadaa...', 'llalaw................ad..aa..', 'aalaaw.....................a..', '..f..f...............f...f....', '.fff.ff.f...........ff.fff.f..', 'fffffffff...........fffffffff.', '.ffccfff.............fffccff..'] },
    whale: { p: { a: '#434f66', l: '#66758f', d: '#363f52', w: '#f4fcfa', s: '#c3ced8', c: '#c4e6ee', f: '#f4fcfa', e: '#30353a' }, g: ['..........cc......cc............................', '.........cwwc....cwwc...........................', '........cww.wc..cw.wwc..........................', '........cw...ww.ww..wc..........................', '........c.....www....c..........................', '..............www...............................', '...............ww...............................', '...............wc.....................aa.....aa.', '..............cww.....................aaaa.aaaa.', '...............ww......................aaaaaaad.', '...........llllll........................aaadd..', '........lllllllllllllll..................aaad...', '......llllllaalllllllllllll.............aaaad...', '.....lllaaaaaaaaaaaaaallllllll..........aaadd...', '....llleaaaaaaaaaaaaaaaaaalllllll......aaaadd...', '...llaaadaaaaaaaaaaaaaaaaaaaaallllaa..aaaadd....', '..lwwwwwwwwwwdddddddaaaaaaaaaaaaalaaaaa.........', '.llssssssssssssdddddddddddddddddddddddddd.......', 'lldwwwwwwwwwwwwwwdddddddddddddddddddddddd.......', 'ffdsfffssfffssfffddfffddfffddfffddfffddfff......', 'ffffcffffffffcffffffffcffffffffcffffffffcfffff..', '....fff.ff.fff.ff.fff.ff.fff.ff.fff.ff.fff.f....'] },
    turtle: { p: { a: '#5e8a5a', l: '#8fb37a', d: '#3f6248', s: '#d6c594', e: '#30353a' }, g: ['..............ss....', '.............sss....', '.ss....dddd.sss.....', '..ss.daadaasss......', '....daaldaaaad......', '...dalllllaaaadsss..', '...dalldldaaaddsess.', '.s.aaaddlddaaadssss.', '...daaadadaaaddsess.', '...daaaadaaaaddsss..', '....daaadaaadd......', '..ss.ddddddsss......', '.ss....dddd.sss.....', '.............sss....', '..............ss....'] },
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
    if (o.rim) { x.fillStyle = o.night ? dim(o.rim) : o.rim; each((i, j) => { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => x.fillRect(X0 + i + u, Y0 + j + v, 1, 1)); }); }   // 站在雪上描一圈
    if (o.flat) { x.fillStyle = 'rgba(30,40,30,.22)'; x.fillRect(X0 + 2, Y0 + h - 1, w - 2, 1); x.fillRect(X0 + 4, Y0 + h, w - 4, 1); }
    each((i, j, c) => { x.fillStyle = o.night ? dim(c) : c; x.fillRect(X0 + i, Y0 + j, 1, 1); });
    return [X0, Y0, w, h];
  }
  // 點到說的話（用現在點角色的那種紙條）；前面五句是使用者那邊給的，其他先寫一版
  const LINES = {
    gullRoof: ['不是在看你，是在看你手上的', '這是牠的屋頂，你只是有登記', '牠想來就來，沒有一次先通知'],
    crab: ['你買地的事，牠還在生氣', '直的那條路你買走了，牠只好橫著走'],
    turtle: ['游了三天才到，看一眼就走了', '牠說只是路過，已經路過三次了'],
    firstSnow: ['身體好了，頭也好了，沒有人要搬', '頭看著自己的身體，看了一整天'],
    rain: ['衣服一晾好就會下', '傘在門口，你在屋裡，剛好'],
    gulls: ['三隻都說是另外兩隻帶錯路', '飛過去了。沒有要停的意思'],
    gullPost: ['停在碼頭沒有付錢，牠說牠又不是船', '牠在等船。不是你的船'],
    dolphin: ['一前一後，練過的', '你剛好看到。沒看到的那次跳得比較高'],
    whale: ['噴兩下就走，照片拍到的都是海', '牠看過你的島了，說太小，住不下'],
    butterfly: ['每一朵都聞過，最喜歡的是信箱', '抓不到的。不要試'],
    sparrow: ['散會了。議題是你掉的餅乾屑', '你一靠近，牠們就想起有事'],
    firefly: ['不用插電，也沒有電費', '牠們下班會記得關燈，你不會'],
    fog: ['對面的島還在，只是還沒醒', '船說看不到，今天慢慢開'],
    snow: ['很美。等一下要鏟', '椰子樹假裝自己是松樹'],
    leaves: ['掃完一轉身又一地', '樹在換季，沒有要幫你掃'],
    blossom: ['風一吹，全部送給隔壁島'],
    turn: { spring: '春天到了，草比你早知道', summer: '夏天到了，椰子樹說它早就準備好了', autumn: '秋天到了，先把掃把找出來', winter: '冬天到了，去年那條圍巾還在嗎？' },   // 換季那天（3/1、6/1、9/1、12/1）一句
  };
  // 螢火蟲（夏天晚上）：一顆亮的加一圈淡淡的光，零零散散、高高低低
  function fireflies(x, iso, lv, n = 11) { const [w, h] = { 1: [9, 8], 2: [10, 9], 3: [12, 10], 4: [13, 11], 5: [14, 12], 6: [14, 12] }[lv] || [19, 12]; for (let k = 0; k < n; k++) { const [a, b] = iso(.6 + hash(k, 31) * (w - 1.2), h - .5 - hash(31, k) * 3.4, 3 + hash(k, 37) * 20), u = Math.round(a), v = Math.round(b), on = k % 3; x.fillStyle = 'rgba(214,240,120,.16)'; if (on) { x.fillRect(u - 3, v - 2, 8, 6); x.fillRect(u - 2, v - 3, 6, 8); } x.fillStyle = 'rgba(224,246,130,.4)'; x.fillRect(u - 1, v, 4, 2); x.fillRect(u, v - 1, 2, 4); x.fillStyle = on ? '#fbffc8' : '#c6dc7a'; x.fillRect(u, v, 2, 2); } }
  // 半個雪人：身體做好了（頂上切平），頭還放在右邊地上；外面描一圈才跟雪地分得開，腳邊露一點草
  function snowman(x, a, b, night) { const SNOW = night ? SNOW_N : root.XiaodaoNature.SNOW, P = (u, v, c, w = 1, h = 1) => { x.fillStyle = night ? dim(c) : c; x.fillRect(Math.round(a + u), Math.round(b + v), w, h); };
    [[-13, 1, 7], [-10, 2, 18], [-6, 3, 9], [8, 4, 13], [10, 5, 8]].forEach(([u, v, w]) => P(u, v, '#a9a67c', w)); [[-12, 0], [-8, 1], [6, 2], [9, 3], [21, 3]].forEach(([u, v]) => P(u, v, '#8d9468', 1, 2));
    const ball = (cu, cv, r, cut = -99) => { const at = (u, v) => u * u + v * v <= r * r + r * .5 && v >= cut; for (let v = -r - 1; v <= r + 1; v++) for (let u = -r - 1; u <= r + 1; u++) {
      if (!at(u, v)) { if (at(u + 1, v) || at(u - 1, v) || at(u, v + 1) || at(u, v - 1)) P(cu + u, cv + v, '#8ea5bf'); continue; }
      const q = Math.hypot(u + r * .4, v + r * .4) / r; P(cu + u, cv + v, q > 1.28 ? SNOW.d : q > .92 ? SNOW.s : q < .5 ? SNOW.w : SNOW.m); } };
    ball(-2, -7, 8, -6); P(-6, -13, SNOW.s, 9); [-10, -5].forEach(v => P(-3, v, '#4a5560', 2, 2));
    [[-11, -9], [-12, -10], [-13, -11], [-14, -11], [-13, -12], [7, -9], [8, -10], [9, -11], [10, -11]].forEach(([u, v]) => P(u, v, '#7a5a3a'));
    ball(15, -2, 5); [13, 17].forEach(u => P(u, -4, '#4a5560', 1, 2)); P(15, -2, '#e8873a', 2); P(16, -1, '#e8873a', 3); P(19, -1, '#c96a28'); }

  // ---------- 家門口大圖（xiaodao-door.js 在 opt.nature 的時候叫）----------
  function doorSky(N, night) { if (night) return N.weather === 'sun' ? null : ['#171c2e', '#262c40']; return { sun: N.season === 'autumn' ? ['#d6e6ee', '#f6e9d6'] : N.season === 'winter' ? ['#d9e6f0', '#eef0f0'] : null, cloud: ['#cfdbe2', '#e9e8e2'], rain: ['#aebcc6', '#cdd3d3'], fog: ['#dde3e4', '#eceae4'], snow: ['#c8d4de', '#e8edf0'] }[N.weather]; }
  // 一朵雲：四個圓疊起來、底部平，右下和底邊暗一階
  function cloud(m, a, b, s, c1, c2) { const B = [[6, 0, 6, 4.5], [14, -4, 7.5, 7.5], [22, -1, 6, 5], [28, 1.5, 4.5, 3]], A = Math.round(a), Y = Math.round(b), at = (u, v) => v <= 3.6 && B.some(([p, q, rx, ry]) => ((u - p) / rx) ** 2 + ((v - q) / ry) ** 2 <= 1);
    for (let v = Math.floor(-12 * s); v <= 4 * s; v++) for (let u = 0; u <= 33 * s; u++) { const U = u / s, V = v / s; if (!at(U, V)) continue; m.fillStyle = V > 1.8 || !at(U + 1.6, V + 1.6) ? c2 : c1; m.fillRect(A + u, Y + v, 1, 1); } }
  function doorClouds(m, W, H, N) { const n = N.weather === 'sun' ? 2 : N.weather === 'fog' ? 0 : 5, dk = N.weather === 'rain' || N.weather === 'snow'; for (let k = 0; k < n; k++) cloud(m, (k * .23 + .04 + hash(k, 5) * .1) * W, H * (.05 + hash(5, k) * .13), .9 + hash(k, 8) * .5, dk ? '#d3dde4' : '#ffffff', dk ? '#b4c2cd' : '#b7cddc'); }
  // 春天：灌木上點幾朵花；水池漂幾片花瓣（at(u, v) 把 0～1 換成畫面上的位置）
  const BLOOM = ['#f4c4d2', '#e39db2'];
  function bloom(P, a, b, rx, ry) { for (let v = -Math.ceil(ry); v <= ry; v++) for (let u = -Math.ceil(rx); u <= rx; u++) { const e = (u / rx) ** 2 + (v / ry) ** 2, n = hash(Math.round(a + u), Math.round(b + v)); if (e > 1 || n > .74 - Math.max(0, v / ry) * .45) continue; P(Math.round(a + u), Math.round(b + v), n < .12 ? '#fdeaf0' : v + u * .4 > ry * .25 ? BLOOM[1] : BLOOM[0]); } }
  function petals(P, at, n) { for (let k = 0; k < n; k++) { const g = Math.floor(k / 4), [a, b] = at(Math.min(.95, Math.max(.05, .06 + hash(g, 61) * .88 + (hash(k, 67) - .5) * .13)), Math.min(.94, Math.max(.08, .1 + hash(61, g) * .8 + (hash(67, k) - .5) * .2))); P(a, b, k % 3 ? '#f4c4d2' : '#fdeaf0', 3, 1); if (k % 2) P(a + 1, b + 1, '#e39db2', 2, 1); } }   // 幾片幾片聚在一起
  function lawnPetal(px, py) { const n = hash(px, py * 3 + 1); return vn(px, py * 1.8, 16, 81) > .52 && n < .07 ? (n < .035 ? '#f4c4d2' : n < .05 ? '#fdeaf0' : '#e39db2') : null; }   // 草地上的落花
  // 圓樹、松樹、灌木、樹籬在換季的時候照這裡畫
  function doorTree(P, a, b, s, N, i, j) { const SNOW = pickSnow(N);
    const pal = N.season === 'spring' ? TREES.spring[0][1] : treePal(Math.round(i * 10), Math.round(j * 10), N), R = 12 * s, cy = b - 26 * s;
    if (pal === 'bare') { const br = (u0, v0, t, len, w) => { for (let q = 0; q < len; q++) P(u0 + Math.cos(t) * q, v0 + Math.sin(t) * q, w > 1 ? '#8a6a4c' : '#a5886a', w, 1); return [u0 + Math.cos(t) * len, v0 + Math.sin(t) * len]; };
      [[-1.2, 1], [-1.95, 1], [-1.57, 1.15], [-.7, .8], [-2.45, .8]].forEach(([t, k], n) => { const e = br(a, b - 13 * s, t, 15 * s * k, 2); [-.5, .45].forEach((d, m) => { const f = br(e[0], e[1], t + d, 7 * s, 1); if (N.snow > 0) for (let q = 1; q < 6 * s; q++) P(e[0] + Math.cos(t + d) * q, e[1] + Math.sin(t + d) * q - 1, SNOW.w); }); if (N.snow > 0) for (let q = 4; q < 14 * s * k; q++) P(a + Math.cos(t) * q, b - 13 * s + Math.sin(t) * q - 1, q % 5 ? SNOW.m : SNOW.s, 2, 1); });
      for (let k = 0; k < 7; k++) P(a + (hash(k, 3) - .5) * R * 1.8, cy + (hash(3, k) - .5) * R * 1.3, '#a98f58', 2, 1); return; }
    const c = pal ? [pal[2], pal[1], pal[0], pal[3]] : ['#7fae58', '#5e8e44', '#4a7436', '#9cc873'].map((c, k) => { const w = (N.mix.a === 'winter' ? 1 - N.mix.t : 0) + (N.mix.b === 'winter' ? N.mix.t : 0); return toHex(lerp(hex(col(c, N)), hex(['#8b9c70', '#6c8058', '#546645', '#a5b48a'][k]), w)); });   // 冬天的圓樹固定四色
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
  // 斜屋頂正面：屋脊厚厚一條、屋簷一條；屋簷掛幾根短短的冰柱
  function slopeSnow(x, iso, i0, i1, j0, z0, j1, z1, N) { const SNOW = pickSnow(N);
    faceSnow(x, iso(i0, j0, z0), iso(i1, j0, z0), iso(i1, j1, z1), iso(i0, j1, z1), N);
    const [p0, r0] = iso(i0, j0, z0 + 3), [p1, r1] = iso(i1, j0, z0 + 3); for (let a = Math.round(p0); a <= p1; a++) { x.fillStyle = SNOW.w; x.fillRect(a, Math.round(r0 + (r1 - r0) * (a - p0) / (p1 - p0)), 1, N.snow < 1 ? 3 : 4); } }
  // 任何一片斜面：四個角（屋脊左、屋脊右、屋簷右、屋簷左，螢幕座標）；cover 屋脊那條佔多寬
  function faceSnow(x, tl, tr, br, bl, N, cover = .3, ice = true) { const SNOW = pickSnow(N);
    const S = N.snow, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.max(2, Math.round(Math.max(len(tl, bl), len(tr, br)) * 1.6)), m = Math.max(4, Math.round(len(bl, br) * 2.4)), P = (p, c, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(p[0]), Math.round(p[1]), 1, h); };
    for (let u = 0; u <= m; u++) { const T = mix(tl, tr, u / m), B = mix(bl, br, u / m), th = (S < 1 ? .1 : cover) + (vn(u, 1, 18, 41) - .5) * cover, ev = S < 1 ? 1.1 : .93 - (vn(u, 5, 13, 43) - .5) * .1;
      for (let k = 0; k <= n; k++) { const t = k / n; if (t < th || t > ev) P(mix(T, B, t), t < th && t > th - .06 ? SNOW.s : t > ev && t < ev + .03 ? SNOW.s : t < .08 ? SNOW.w : hash(u, k) > .94 ? SNOW.s : SNOW.m); }
      if (ice && S >= 1 && u % 18 === 5 && hash(u, 3) > .35) P([B[0], B[1] + 2], N.night ? '#c8d6f0' : '#dfeaf4', 2 + Math.floor(hash(3, u) * 3)); }
  }
  function grassSnow(px, py, N) { const SNOW = pickSnow(N); if (!(N.snow > 0)) return null; const n = vn(px, py * 1.8, 11, 61) * .5 + vn(px, py * 1.8, 34, 67) * .5, th = N.snow < 1 ? .68 : .42; if (n < th) return n > th - .022 ? SNOW.d : null; return n < th + .02 ? SNOW.s : hash(px, py) > .95 ? SNOW.s : hash(py, px) > .7 ? SNOW.w : SNOW.m; }
  // 雨、雪、霧（樣張的一格；m 是一倍座標、已經放大過的畫布）
  function doorWeather(m, W, H, N, night) { const R = (k, q) => hash(k * 11 + 5, q);
    if (N.weather === 'rain') { m.fillStyle = night ? 'rgba(12,18,40,.14)' : 'rgba(60,80,100,.13)'; m.fillRect(0, 0, W, H); for (let k = 0; k < 70; k++) { const a = R(k, 1) * W, b = R(k, 2) * H; m.fillStyle = night ? 'rgba(180,200,235,.4)' : 'rgba(236,245,250,.72)'; for (let q = 0; q < 7; q++) m.fillRect(Math.round(a - q / 3), Math.round(b + q), 1, 1); } }
    if (N.weather === 'snow') for (let k = 0; k < 70; k++) { m.fillStyle = night ? 'rgba(214,226,248,.85)' : '#ffffff'; const s = k % 4 === 0 ? 2 : 1; m.fillRect(Math.round(R(k, 3) * W), Math.round(R(k, 4) * H), s, s); }
    if (N.weather === 'fog') for (let k = 0; k < 4; k++) { m.fillStyle = night ? 'rgba(150,164,196,.1)' : 'rgba(240,244,244,.3)'; const y = H * (.24 + k * .06); m.fillRect(0, Math.round(y), W, Math.round(H * .05)); } }
  // ---------- 會飄的雪（疊在島、家門口上面的另一張透明畫布，底圖不用重畫）----------
  // cv 透明畫布；size(寬, 高, dpr) 網頁的 px；shift(dx, dy) 鏡頭拖動時雪跟著島走；frame(現在, 晚上嗎) 畫一格
  // 雪花大小照螢幕算（放大島的時候不會變成一大塊）、兩種大小兩種速度、左右輕輕晃；最多 100 顆
  function snowfall(cv) {
    const x = cv.getContext('2d'), F = []; let w = 0, h = 0, k = 1, last = 0, old = [];
    const mod = (a, b) => ((a % b) + b) % b;
    return {
      get n() { return F.length; },
      size(w2, h2, dpr) {
        w2 = Math.round(w2); h2 = Math.round(h2); if (w2 === w && h2 === h && dpr === k) return; if (!w2 || !h2) return;
        F.forEach(f => { f.x *= w2 / w; f.y *= h2 / h; }); w = w2; h = h2; k = dpr; cv.width = Math.round(w * k); cv.height = Math.round(h * k); old = [];
        const n = Math.max(24, Math.min(100, Math.round(w * h / 3000)));
        while (F.length < n) { const i = F.length, big = i % 3 === 0; F.push({ x: hash(i, 3) * w, y: hash(3, i) * h, big, v: big ? 30 + hash(i, 5) * 6 : 17 + hash(i, 5) * 5, a: big ? 5 : 3, f: .5 + hash(5, i) * .5, p: hash(i, 7) * 6.3 }); } F.length = n;
      },
      shift(dx, dy) { F.forEach(f => { f.x += dx; f.y += dy; }); },
      frame(now, night) {
        const dt = last ? Math.min(.1, (now - last) / 1000) : 0, t = now / 1000, W = w + 12, H = h + 12, s1 = Math.max(1, Math.round(1.6 * k)), s2 = Math.max(2, Math.round(2.8 * k)); last = now;
        old.forEach(([a, b, s]) => x.clearRect(a, b, s, s)); old = []; x.fillStyle = night ? 'rgba(214,226,248,.82)' : 'rgba(255,255,255,.94)';
        F.forEach(f => { f.y += f.v * dt; if (f.y > h + 6 && f.y < h + 9) f.x = Math.random() * w; f.x = mod(f.x + 6, W) - 6; f.y = mod(f.y + 6, H) - 6;   // 落到底從上面再來，換一個地方
          const s = f.big ? s2 : s1, a = Math.round((f.x + Math.sin(t * f.f + f.p) * f.a) * k), b = Math.round(f.y * k); x.fillRect(a, b, s, s); old.push([a, b, s]); });
      },
      stop() { last = 0; },   // 停一陣子再回來：不要一下跳很遠
    };
  }
  // ---------- 雨、霧、雲影（2026-12-24，網頁的開關 NATURE2_ON；關著的時候這一段都不會被叫到）----------
  // 雪搬到背景執行緒畫（畫面一樣，主執行緒只送一句「畫下一格」）；瀏覽器不支援就照舊在主執行緒畫
  function snowfallFast(cv) {
    if (!cv.transferControlToOffscreen || !root.Worker || !root.Blob || !root.OffscreenCanvas) return snowfall(cv);
    let w, u; try { u = URL.createObjectURL(new Blob([`const hash=${hash};${snowfall};let f;onmessage=e=>{const[k,...a]=e.data;if(k==='cv')f=snowfall(a[0]);else f[k](...a)}`], { type: 'text/javascript' })); w = new Worker(u); } catch (e) { return snowfall(cv); }
    try { const o = cv.transferControlToOffscreen(); w.postMessage(['cv', o], [o]); } catch (e) { w.terminate(); return snowfall(cv); }
    setTimeout(() => URL.revokeObjectURL(u), 4000); const go = k => (...a) => w.postMessage([k, ...a]);
    return { size: go('size'), shift: go('shift'), frame: go('frame'), stop: go('stop'), off: () => w.terminate() };
  }
  // 雨絲：兩層磚（遠的細短、近的長一點），磚重複鋪滿、用瀏覽器自己的位移動畫往左下掉——主執行緒不用每一格重畫；still：減少動態效果，只留靜止的
  //   box 是蓋在圖上面、點得穿的一塊（網頁擺好大小）；px 一顆在網頁上多大；回 { size, shift, run, off }
  const wrap = (a, b) => ((a % b) + b) % b;
  function rainTile(w, h, n, len, night, near) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    for (let k = 0; k < n; k++) { const a = Math.floor((k + hash(k, w) * .8) / n * w), b = Math.floor(((k * .618034 + hash(w, k * 5 + 1) * .06) % 1) * h), L = len + Math.floor(hash(k, 3) * 3); for (let q = 0; q < L; q++) { const v = near * (q < 2 ? .45 : 1); x.fillStyle = night ? `rgba(178,200,236,${v * .62})` : `rgba(240,248,252,${v})`; x.fillRect(wrap(a - Math.floor(q / 3), w), wrap(b + q, h), 1, 1); } }
    return c.toDataURL(); }
  function rainfall(box, night, still) {
    box.style.overflow = 'hidden'; box.style.background = night ? 'rgba(12,18,40,.14)' : 'rgba(52,74,98,.12)';
    const LAY = [{ w: 120, h: 360, n: 34, len: 7, a: .36, v: 300 }, { w: 176, h: 528, n: 34, len: 13, a: .56, v: 430 }].map(q => { const hold = document.createElement('i'), el = document.createElement('i'); hold.style.cssText = 'position:absolute;inset:0;display:block'; el.style.cssText = 'position:absolute;display:block;image-rendering:pixelated;will-change:transform'; el.style.backgroundImage = `url(${rainTile(q.w, q.h, q.n, q.len, night, q.a)})`; hold.appendChild(el); box.appendChild(hold); return { ...q, hold, el, an: null }; });
    let on = true, px = 1, ox = 0, oy = 0;
    const place = () => LAY.forEach(q => { q.hold.style.transform = `translate(${wrap(ox, q.w * px).toFixed(1)}px,${wrap(oy, q.h * px).toFixed(1)}px)`; });
    return {
      size(W, H, p) { px = p; LAY.forEach(q => { const w = q.w * p, h = q.h * p; Object.assign(q.el.style, { left: -w + 'px', top: -h * 2 + 'px', width: W + w * 2 + 'px', height: H + h * 2 + 'px', backgroundSize: `${w}px ${h}px` }); if (q.an) q.an.cancel(); q.an = null; const n = Math.max(8, Math.round(h / (q.v * Math.max(1, p * .8)) * 24));   // 一秒 24 格、兩層同時動，手機少畫一半以上
        if (!still && q.el.animate) { q.an = q.el.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-w / 1}px,${h}px,0)` }], { duration: n / 24 * 1000, easing: `steps(${n})`, iterations: Infinity }); if (!on) q.an.pause(); } }); place(); },
      shift(dx, dy) { ox += dx; oy += dy; place(); },   // 拖動島的時候雨跟著走，不黏在螢幕上
      run(v) { if (v === on) return; on = v; LAY.forEach(q => { if (q.an) v ? q.an.play() : q.an.pause(); }); },
      off() { LAY.forEach(q => q.an && q.an.cancel()); },
    };
  }
  // 海面的雨圈（畫在島的畫布上，世界座標）：一點、一小圈、一大圈就不見；只畫看得到的
  function rings(x, out, v, now, night, still) { const W = out.W, H = out.H, F = out.F; x.fillStyle = night ? 'rgba(170,198,236,.3)' : 'rgba(214,240,246,.62)';
    for (let k = 0; k < 170; k++) { const t = still ? .5 : now / 1300 + hash(k, 41), n = Math.floor(t), f = t - n; if (f > .75) continue; const a = Math.floor(hash(k * 3 + n % 97, 43) * W), b = Math.floor(hash(43, k * 5 + n % 89) * H); if (a < v.x - 4 || b < v.y - 3 || a > v.x + v.w + 4 || b > v.y + v.h + 3 || F[b * W + a] > .12) continue;
      if (f < .2) x.fillRect(a, b, 1, 1); else if (f < .45) { x.fillRect(a - 1, b - 1, 2, 1); x.fillRect(a - 2, b, 1, 1); x.fillRect(a + 1, b, 1, 1); x.fillRect(a - 1, b + 1, 2, 1); } else { x.fillRect(a - 2, b - 2, 4, 1); x.fillRect(a - 2, b + 1, 4, 1); x.fillRect(a - 3, b - 1, 1, 2); x.fillRect(a + 2, b - 1, 1, 2); } } }
  // 霧的磚：左右上下接得起來，一片一片橫的、四階濃淡、邊緣一顆一顆散開
  const mistMemo = {};
  function mistTile(night, s, z) { const id = (night ? 'n' : 'd') + s + z; if (mistMemo[id]) return mistMemo[id]; const W = z > 1 ? 768 : 384, H = W / 2, w = W / z, c = document.createElement('canvas'); c.width = w; c.height = H / z; const x = c.getContext('2d'), I = x.createImageData(w, H / z), C = night ? [150, 164, 196] : [240, 245, 246];
    const n2 = (a, b, gx, gy, sd) => { const nx = W / gx, ny = H / gy, i = Math.floor(a / gx), j = Math.floor(b / gy), u = a / gx - i, v = b / gy - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), h = (p, q) => hash((p % nx) + sd, (q % ny) + sd * 3); return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv; };
    for (let j = 0; j < H; j += z) for (let i = 0; i < W; i += z) { const wu = z > 1 ? i + W + (n2(i, j, 96, 64, 221 + s) - .5) * 64 : i, wv = z > 1 ? j + H + (n2(i, j, 64, 64, 227 + s) - .5) * 48 : j, n = z > 1 ? n2(wu, wv, 96, 64, 201 + s) * .6 + n2(wu, wv, 48, 32, 207 + s) * .28 + n2(i, j, 24, 16, 211 + s) * .12 : n2(i, j, 96, 32, 201 + s) * .6 + n2(i, j, 32, 12, 207 + s) * .4, al = z > 1 ? .4 + .6 * Math.floor(Math.max(0, Math.min(1, (n - .3) * 2.2)) * 8 + hash(i, j)) / 8 : Math.floor(Math.max(0, Math.min(1, (n - .34) * 2.6)) * 4 + hash(i, j) * .6) / 4, k = (j / z * w + i / z) * 4; I.data[k] = C[0]; I.data[k + 1] = C[1]; I.data[k + 2] = C[2]; I.data[k + 3] = Math.min(1, al) * 255; }
    x.putImageData(I, 0, 0); return mistMemo[id] = c; }
  // 兩層霧慢慢錯開飄過去，再照 mask（哪裡濃、哪裡不要有）修掉；cv 是一倍的小畫布，飄一顆才重畫一次；z = 2 是一半大小（島用，畫得少、重畫也少一半）
  function mist(cv, mask, night, z = 1) { const TW = z > 1 ? 768 : 384, W = cv.width = mask.width, H = cv.height = mask.height, x = cv.getContext('2d'), P = [0, 9].map(s => x.createPattern(mistTile(night, s, z), 'repeat')); let last = -1;
    return { frame(now) { const t = Math.floor(now / 330 / z); if (t === last) return false; last = t; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
      [[t, 0, .75], [-Math.floor(t * .6) + 90 / z, 70 / z, .5]].forEach(([a, b, al], k) => { x.setTransform(1, 0, 0, 1, a % (TW / z), b); x.globalAlpha = al; x.fillStyle = P[k]; x.fillRect(-384, -192, W + 768, H + 192); });
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-over'; return true; } }; }
  // 島的霧：海上濃、靠岸淡，陸地只有一點點，設施（碼頭、度假村伸進海裡的）旁邊讓開；rects 是設施的框，v 是現在看到的範圍（手機比較長，島的圖外面也要有霧）
  function isleMist(out, rects, night, v) { const W = out.W, H = out.H, F = out.F, X0 = Math.min(0, Math.floor(v.x) - 30), Y0 = Math.min(0, Math.floor(v.y) - 30), w = Math.max(W, Math.ceil(v.x + v.w) + 30) - X0, h = Math.max(H, Math.ceil(v.y + v.h) + 30) - Y0, hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), m = document.createElement('canvas'); m.width = hw; m.height = hh; const x = m.getContext('2d'), I = x.createImageData(hw, hh), top = night ? .5 : .66;
    for (let q = 0; q < hh; q++) for (let p = 0; p < hw; p++) { const i = p * 2 + X0, j = q * 2 + Y0, f = i >= 0 && j >= 0 && i < W && j < H ? F[j * W + i] : 0; let e = f >= .74 ? .5 : f >= .4 ? .5 + .5 * (1 - (f - .4) / .34) : 1;
      if (e > .6) for (const r of rects) { const a = Math.max(0, r.x - i, i - r.x - r.w), b = Math.max(0, r.y - j, j - r.y - r.h), d = a * a + b * b; if (d < 6400) { const t = Math.max(0, Math.min(1, (Math.sqrt(d) - vn(i, j, 34, 419) * 20) / 60)); e = Math.min(e, .6 + .4 * t * t * (3 - 2 * t)); } } I.data[(q * hw + p) * 4 + 3] = e * top * 255; }
    x.putImageData(I, 0, 0); const cv = document.createElement('canvas'), M = mist(cv, m, night, 2); return { cv, x: X0, y: Y0, w: hw * 2, h: hh * 2, frame: M.frame, fits: u => u.x >= X0 && u.y >= Y0 && u.x + u.w <= X0 + w && u.y + u.h <= Y0 + h }; }
  // 雲的影子：三朵，慢慢往右飄；一朵先畫好一張小圖（邊緣一顆一顆不齊）
  const shadeMemo = {}, SHW = 290, SHH = 146;
  function shadeImg(night, k) { const id = (night ? 'n' : 'd') + k; if (shadeMemo[id]) return shadeMemo[id]; const c = document.createElement('canvas'); c.width = SHW; c.height = SHH; const x = c.getContext('2d'); const SA = night ? [.08, .15, .22] : [.055, .11, .16], SC = night ? '8,12,30' : '28,48,72';
    for (let y = 0; y < SHH; y++) for (let u = 0; u < SHW; u++) { const a = (u - SHW / 2) / (SHW / 2), b = (y - SHH / 2) / (SHH / 2), n = vn(u + k * 400 + 3, y * 1.3, 38, 401) * .66 + vn(u + k * 400 + 3, y * 1.3, 15, 403) * .34, e = n + .62 - (a * a + b * b) * .86; const q = e + (hash(u, y) - .5) * .03; if (q > .5) { x.fillStyle = `rgba(${SC},${SA[q > .62 ? 2 : q > .56 ? 1 : 0]})`; x.fillRect(u, y, 1, 1); } }   // 一大片鬆鬆的，邊緣一顆一顆散開（太小、太整齊會像海裡的大魚）
    return shadeMemo[id] = c; }
  function shades(x, b, now, night, still, sp = 5) { const t = still ? 0 : now / 1000 * sp; for (let k = 0; k < 3; k++) { const L = b.w + SHW + 40, a = b.x - SHW - 10 + wrap([.5, .82, .16][k] * L + t * (1 + k * .13), L), c = b.y + [.02, .36, .6][k] * b.h; x.drawImage(shadeImg(night, k), Math.round(a), Math.round(c)); } }
  // ----- 家門口：land 是院子和房子（xiaodao-door.js 回的，透明的地方是天空和海）-----
  // 房子後面的天和海起霧（畫底圖的時候叫，房子還沒畫上去）；晚上多雲、下雨的天空加幾朵暗的雲
  function backFog(m, W, H, night, sy) { const c = night ? '96,108,142' : '236,240,240', y0 = sy - 26; for (let y = Math.round(y0); y < H; y++) { const d = y < sy ? (y - y0) / 26 : Math.max(.34, 1 - (y - sy) / 120), al = Math.floor(d * 40) / 40 * (night ? .5 : .82); m.fillStyle = `rgba(${c},${al.toFixed(3)})`; m.fillRect(0, y, W, 1); } }
  function nightClouds(m, W, H) { for (let k = 0; k < 5; k++) cloud(m, (k * .23 + .04 + hash(k, 5) * .1) * W, H * (.05 + hash(5, k) * .13), .9 + hash(k, 8) * .5, '#2f3750', '#262d44'); }
  function doorMist(land, night) { const W = land.width, H = land.height, d = land.getContext('2d').getImageData(0, 0, W, H).data, m = document.createElement('canvas'); m.width = W; m.height = H; const x = m.getContext('2d'), I = x.createImageData(W, H);
    for (let i = 0; i < W; i++) { let b = H - 1; while (b > 0 && !d[(b * W + i) * 4 + 3]) b--;   // 這一欄院子最前面那一排
      for (let j = 0; j < H; j++) { const k = (j * W + i) * 4, on = d[k + 3] > 0; let e = on ? Math.max(.05, .34 - (b - j) / 46) : Math.min(1, j / H * 4) * .54 + .08 * j / H; I.data[k + 3] = e * (night ? .55 : 1) * 255; } }
    x.putImageData(I, 0, 0); const cv = document.createElement('canvas'); return { cv, frame: mist(cv, m, night).frame }; }
  function doorShade(land, night, pic) {   // pic：晚上的成圖，亮著的窗、燈不要被影子蓋暗
    if (night && pic) { const W = land.width, H = land.height, t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(pic, 0, 0, W, H); const A = x.getImageData(0, 0, W, H), B = land.getContext('2d').getImageData(0, 0, W, H); for (let k = 0; k < A.data.length; k += 4) A.data[k + 3] = B.data[k + 3] && A.data[k] < 118 ? 255 : 0; x.putImageData(A, 0, 0); land = t; }
    const cv = document.createElement('canvas'), W = cv.width = land.width, H = cv.height = land.height, x = cv.getContext('2d'); let last = -1;
    return { cv, frame(now) { const t = Math.floor(now / 170); if (t === last) return false; last = t; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); shades(x, { x: 0, y: H * .34, w: W, h: H * .62 }, t * 170, night, false, 6); x.globalCompositeOperation = 'destination-in'; x.drawImage(land, 0, 0); return true; } }; }
  // 雨打在草地上的小水花、海面的雨圈、泳池的小雨圈（2026-12-24 美術審稿）：三張輪流亮（瀏覽器自己的透明度動畫，不用重畫）；回三張畫布
  function doorSplash(land, night, sea) { const W = land.width, H = land.height, d = land.getContext('2d').getImageData(0, 0, W, H).data;
    const wet = (a, b) => { const q = (b * W + a) * 4; return a >= 0 && b >= 0 && a < W && b < H && d[q + 3] === 255 && d[q + 1] - d[q] > d[q + 1] * .34 && d[q + 2] > d[q + 1] * .98; }, pool = [];   // 泳池、池塘的水（窗玻璃比較灰，不會算進來）
    for (let b = 2; b < H - 2; b++) for (let a = 4; a < W - 4; a++) if ([[-4, 0], [4, 0], [0, -2], [0, 2], [-3, -1], [3, 1]].every(([u, v]) => wet(a + u, b + v))) pool.push([a, b]);
    return [0, 1, 2].map(n => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); for (let k = 0; k < 420; k++) { const a = Math.floor(hash(k + n * 500, 47) * (W - 6)) + 3, b = Math.floor(hash(47, k + n * 500) * (H - 4)) + 2, q = (b * W + a) * 4;
        if (!d[q + 3]) { if (sea == null || b < sea + 4 || k % 3) continue; x.fillStyle = night ? 'rgba(170,198,236,.4)' : 'rgba(220,242,246,.75)'; x.fillRect(a - 2, b - 1, 4, 1); x.fillRect(a - 3, b, 1, 1); x.fillRect(a + 2, b, 1, 1); x.fillRect(a - 2, b + 1, 4, 1); continue; }
        if (!(d[q + 1] > d[q] && d[q + 1] > d[q + 2] * 1.1)) continue; x.fillStyle = night ? 'rgba(180,204,240,.5)' : 'rgba(240,248,250,.85)'; x.fillRect(a, b, 1, 1); x.fillRect(a - 2, b - 2, 1, 1); x.fillRect(a + 2, b - 2, 1, 1); if (k % 2) x.fillRect(a, b - 3, 1, 1); }
      for (let k = 0, m = Math.min(16, Math.round(pool.length / 190)); k < m; k++) { const [a, b] = pool[Math.floor(hash(k * 3 + n, 59) * pool.length)]; x.fillStyle = night ? 'rgba(190,214,244,.42)' : 'rgba(240,250,252,.8)'; if (k % 3) { x.fillRect(a - 1, b - 1, 2, 1); x.fillRect(a - 2, b, 1, 1); x.fillRect(a + 1, b, 1, 1); x.fillRect(a - 1, b + 1, 2, 1); } else x.fillRect(a, b, 2, 1); }
      return c; }); }

  // 停著的車船飛機積雪（從上面看的圖：車頂、船艙、機翼蓋一層，邊緣、玻璃、輪子留著；火箭是站著的，只有尖頭和凸出來的上緣）
  const vehMemo = new Map();
  function vehSnow(key, im, N, tall) {
    if (!im || !im.width || !(N.snow > 0)) return im; const id = key + '|' + N.snow; if (vehMemo.has(id)) return vehMemo.get(id);
    const W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const I = x.getImageData(0, 0, W, H), d = I.data, o = Uint8ClampedArray.from(d), S = N.snow, seed = key.length * 7 + key.charCodeAt(0) + key.charCodeAt(key.length - 1);
    const on = (a, b) => a >= 0 && b >= 0 && a < W && b < H && o[(b * W + a) * 4 + 3] > 200, dark = (a, b) => { const k = (b * W + a) * 4, l = lum([o[k], o[k + 1], o[k + 2]]); return l < 46 || (o[k + 2] > o[k] + 22 && o[k + 1] > o[k] && (l > 130 ? l < 215 : /^(yacht|show|sail|camper)/.test(key))); }, m = new Uint8Array(W * H);   // dark：玻璃、輪子
    const car = /^(sedan|jeep|camper|classic|sport|super)/.test(key), bike = /^(bike|moto)/.test(key);
    const navy = (a, b) => { const k = (b * W + a) * 4, e = o[k + 2] - o[k]; return e > 12 && e < 50 && o[k + 1] > o[k] && lum([o[k], o[k + 1], o[k + 2]]) < 110; };   // 深色玻璃（藍色的車比較藍，不算）
    // 汽車：車頂、引擎蓋、車尾各一整片，車身的顏色留一圈，玻璃旁邊也讓開；腳踏車、機車：只有坐墊、龍頭一小條（隨機灑的話深色車會像乳牛，2026-12-24）
    const gap = (a, b, n) => { for (let v = -n; v <= n; v++) for (let u = -n; u <= n; u++) if (u * u + v * v <= n * n + 1 && !on(a + u, b + v)) return true; return false; };
    let bx0 = W, bx1 = 0, by0 = H, by1 = 0, rowW = []; if (bike) for (let b = 0; b < H; b++) { let l = W, q = -1; for (let a = 0; a < W; a++) if (on(a, b)) { l = Math.min(l, a); q = a; } rowW.push(q < 0 ? 0 : q - l + 1); if (q >= 0) { bx0 = Math.min(bx0, l); bx1 = Math.max(bx1, q); by0 = Math.min(by0, b); by1 = b; } }
    if (bike) { const cx = Math.round((bx0 + bx1) / 2), h = by1 - by0, bar = rowW.reduce((t, w, b) => b > by0 + h * .4 && w > rowW[t] ? b : t, Math.round(by0 + h * .4));
      for (let b = Math.round(by0 + h * .2); b <= by0 + h * (S < 1 ? .32 : .44); b++) for (let a = cx - 1; a <= cx + 1; a++) if (on(a, b) && (on(a - 1, b) && on(a + 1, b) || a === cx)) m[b * W + a] = 2;
      if (S >= 1) for (let a = cx - 2; a <= cx + 2; a++) if (on(a, bar)) m[bar * W + a] = 1; }
    else if (car) { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) if (on(a, b) && !dark(a, b) && !navy(a, b) && !gap(a, b, S < 1 ? 3 : 2) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => dark(a + u, b + v) && lum([0, 1, 2].map(q => o[((b + v) * W + a + u) * 4 + q])) > 46)) m[b * W + a] = S < 1 ? 1 : 2; }
    else for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { if (!on(a, b)) continue;
      if (tall) { let t = 0; while (t < 3 && on(a, b - t)) t++; if (t < (S < 1 ? 2 : 3)) { let n = 1; while (n < 6 && on(a, b + n)) n++; if (n >= 5) m[b * W + a] = 1; } continue; }
      if (dark(a, b)) continue; const big = Math.min(W, H) > 13, rim = !on(a - 1, b) || !on(a + 1, b) || !on(a, b + 1) || (big && !on(a, b - 1)), n = vn(a, b, 5, seed) * .6 + vn(a, b, 11, seed + 7) * .4; if (!rim && n > (S < 1 ? .58 : .4)) m[b * W + a] = n > (S < 1 ? .68 : .47) ? 2 : 1; }
    for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { const k = b * W + a; if (!m[k]) continue; const low = !(b + 1 < H && m[k + W]), top = !(b && m[k - W]), v = hex(low ? SNOW.s : top ? SNOW.w : SNOW.m), L = q => lum([o[q * 4], o[q * 4 + 1], o[q * 4 + 2]]), seam = Math.max(L(k - 1), L(k + 1), L(k - W), L(k + W)) - L(k) > 26, t = tall ? 1 : seam ? .35 : m[k] > 1 ? .94 : .55;   // 中間厚、邊緣薄，接縫和線條透出來（整塊同一種白會像蓋白布、像乳牛）
      for (let q = 0; q < 3; q++) d[k * 4 + q] = o[k * 4 + q] + (v[q] - o[k * 4 + q]) * t; }
    x.putImageData(I, 0, 0); vehMemo.set(id, c); return c;
  }
  root.XiaodaoNature = { vehSnow, snowfall, snowfallFast, rainfall, rings, isleMist, shades, backFog, nightClouds, doorMist, doorShade, doorSplash, today, mapleC, nightImg, pickSnow, col, rgb, img, ground, leftover, bloom, petals, lawnPetal, tree, cap, palmCap, treePal, SNOW, SEASONS, vn, weatherStill, LINES, SPR, sprite, snowman, fireflies, doorSky, doorClouds, doorTree, pineSnow, blobSnow, flatSnow, slopeSnow, faceSnow, grassSnow, doorWeather };
})(window);
