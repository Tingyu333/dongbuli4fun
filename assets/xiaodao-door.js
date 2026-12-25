// 我的小島：家門口（斜四十五度的院子和整棟房子），五種房子各一個樣子。2026-11-23 先做樣張（docs/plans/jiayuan/doorstep5.html），使用者看過再接進網站。
// 用法：XiaodaoDoor.render(房子等級 1～5, { canvas, z, night, cat, mail }) → { canvas, W, H, spots: { door, mail, diary } }（spots 是點選用的範圍，一倍的顆）
(function (root) {
  'use strict';
  const TW = 12, TH = 6, SLAB = 8, M = 14;
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const sh = (c, f) => { const a = hex(c); return '#' + (f > 0 ? a.map(x => x + (255 - x) * f) : a.map(x => x * (1 + f))).map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); };

  // 錦鯉（2026-12-10，跟 xiaodao-iso.js 的 koiSprite 同一張）：從上面看的一條魚，11 × 5 顆，頭朝右（fl：頭朝左）；t：k 紅白、s 大正三色、g 黃金
  // 跟 xiaodao-iso.js 的 KOI_S 一樣（柒第一輪審稿：大正三色兩塊 2×2 的黑斑、紅少一點；紅白只有紅）
  const KOI_SPR = ['......ff...', 'tt..bbbbbe.', '.tbbbbbbbbb', 'tt..bbbbbe.', '......ff...'];
  const KOI_SPOT = { k: { r: [[1, 6], [1, 7], [2, 7], [2, 8], [2, 9], [3, 5], [2, 4]] }, s: { r: [[1, 7], [1, 8], [2, 9]], k: [[1, 4], [1, 5], [2, 4], [2, 5], [2, 7], [2, 8], [3, 7], [3, 8]] }, g: { h: [[2, 4], [2, 5], [2, 6], [2, 7], [2, 8]] } };
  const KOI_DOOR = [[1.2, 4.7, 'k'], [1.7, 5.3, 'g'], [1.2, 6.8, 's'], [1.7, 7.4, 'k']];   // 柒的庭園池子裡四條
  // 錦鯉一格（動畫迴圈呼叫）：池子那一塊先貼回沒有魚的原圖，魚畫在小畫布、只留看得到的水，再放大貼上；晚上跟整張一樣蓋一層深藍
  function koiFrame(A, ctx, t) {
    const { X0, Y0, w, h, z, F } = A, fx = F.getContext('2d'); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h);
    const nc = c => { const a = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = [16, 22, 58]; return 'rgb(' + a.map((v, i) => Math.round(v * .4 + b[i] * .6)).join(',') + ')'; };
    const P = (a, b, col, ww = 1, hh = 1) => { fx.fillStyle = A.night ? nc(col) : col; fx.fillRect(Math.round(a) - X0, Math.round(b) - Y0, ww, hh); };
    // 第二輪審稿：游到被橋、燈籠擋住一半以上的地方就掉頭（不要只剩幾顆碎片）；角度一格一格累加，掉頭才接得上
    const dt = A.last == null ? 0 : Math.max(0, Math.min(.5, t - A.last)); A.last = t;
    const at = (f, th) => [f.ci + Math.cos(th) * f.r, f.cj + Math.sin(th) * f.r * .8];
    const seen = (f, th) => { const [i, j] = at(f, th), [a, c] = A.iso(i, j, -.3); let n = 0, v = 0; koiSprite((xx, yy) => { n++; const px = Math.round(xx) - X0, py = Math.round(yy) - Y0; if (px >= 0 && py >= 0 && px < w && py < h && A.ma[py * w + px]) v++; }, a, c, f.t, false); return n ? v / n : 0; };
    A.fish.forEach(f => { if (f.th == null) f.th = f.ph; const nt = f.th + f.w * dt; if (dt && seen(f, nt) < .5 && seen(f, f.th) >= .5) f.w = -f.w; else f.th = nt; });
    A.fish.map(f => { const th = f.th, [i, j] = at(f, th), vx = (-Math.sin(th) * f.r - Math.cos(th) * f.r * .8) * f.w; return [i, j, vx, f]; })
      .sort((p, q2) => (p[0] + p[1]) - (q2[0] + q2[1])).forEach(([i, j, vx, f]) => { const [a, c] = A.iso(i, j, -.3); koiSprite(P, a, c, f.t, vx < 0); });
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(A.mask, 0, 0); fx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(A.base, X0 * z, Y0 * z); ctx.drawImage(F, 0, 0, w, h, X0 * z, Y0 * z, w * z, h * z); ctx.restore();
  }
  function koiSprite(P, a, c, t, fl) { const base = t === 'g' ? '#f0c24a' : '#f8f4ec', fin = t === 'g' ? '#f6dc8a' : '#e8ddd0', sp = KOI_SPOT[t] || {}, x0 = Math.round(a) - 5, y0 = Math.round(c) - 2;
    KOI_SPR.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const ii = fl ? 10 - i : i; let col = ch === 'f' || ch === 't' ? fin : ch === 'e' ? '#2a2a2a' : base;
      if (ch === 'b') { if ((sp.r || []).some(([jj, ix]) => jj === j && ix === i)) col = '#e0442e'; if ((sp.k || []).some(([jj, ix]) => jj === j && ix === i)) col = '#2a2a2a'; if ((sp.h || []).some(([jj, ix]) => jj === j && ix === i)) col = '#fff1b8'; }
      P(x0 + ii, y0 + j, col, 1, 1); })); }
  function poly(x, pts, col) {
    let y0 = Infinity, y1 = -Infinity; for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    x.fillStyle = col;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const py = y + .5, xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py)) xs.push((xj - xi) * (py - yi) / (yj - yi) + xi); }
      xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.ceil(xs[k] - .5), b = Math.floor(xs[k + 1] - .5); if (b >= a) x.fillRect(a, y, b - a + 1, 1); } }
  }

  // 每一種房子：院子多大、最高到哪（決定畫布大小）、畫什麼
  const SPEC = {
    1: { name: '帳篷', YW: 9, YD: 8, top: 34 },
    2: { name: '小木屋', YW: 10, YD: 9, top: 56 },
    3: { name: '平房', YW: 12, YD: 10, top: 62 },
    4: { name: '兩層樓', YW: 13, YD: 11, top: 88 },
    5: { name: '海景別墅', YW: 14, YD: 12, top: 72 },
    6: { name: '三層豪宅', YW: 14, YD: 12, top: 112 },
    7: { name: '山海莊園', YW: 19, YD: 12, top: 112 },
    8: { name: '客滿莊園', YW: 19, YD: 17, top: 112 },
    9: { name: '望樓宅邸', YW: 19, YD: 22, top: 112 },   // 玖（2026-12-18）：院子再往前（南）多 5 格：別館院子南邊的望樓、南翼（最東邊一段是溫室花園）
    10: { name: '絆・大宅', YW: 19, YD: 28, top: 112 },   // 拾（2026-12-18）：再往南多 6 格是絆・大宅和東北角的前庭；私人棧橋。取景往西南移（見最後）   // 捌：院子往前（南）多 5 格，西半邊是別館（2026-12-16 放大成 29×8 格 → 7.25×2），東半邊是內灣的沙灘和海
  };


  // ---------- 來玩的角色（2026-11-24 樣張）：網站的九個角色坐在家門口 ----------
  // 用半顆的格子畫（畫在放大後的畫布上，比院子細一倍），原點在腳底中間；x 往右、y 往上是負的。白天才來。
  const GUEST_KEYS = ['julie', 'appleduck', 'raccoon', 'captain', 'cat', 'dog', 'mole', 'nugget', 'xiaowu'];
  const GUEST_NAME = { julie: '茱莉鴨', appleduck: '蘋果鴨', raccoon: '浣熊大王', captain: '青江菜船長', cat: '店貓', dog: '坐洗部的狗', mole: '鼴鼠', nugget: '雞塊', xiaowu: '小吳鴨' };
  // 點角色說的話（2026-11-24）
  const GUEST_SAY = {
    julie: ['好想睡。', '這裡的風剛剛好，適合發呆。', '領結有沒有歪？'],
    appleduck: ['頭上的蘋果不能吃喔。', '甜點店今天也很忙。', '你家門口好香。'],
    raccoon: ['這座島，本王准了。', '披風被風吹亂了。', '有沒有閃亮亮的東西？'],
    captain: ['船開不進來，我游過來的。', '哼，草地太軟。', '出航前先坐一下。'],
    cat: ['喵。', '這個台階是我的。', '（伸了一個很長的懶腰）'],
    dog: ['泡泡還沒沖掉。', '可以順便幫我吹乾嗎？', '汪！'],
    mole: ['這裡的土挖起來很鬆。', '太陽好亮，眼睛睜不開。', '工地帽是借的。'],
    nugget: ['不要沾醬，謝謝。', '剛炸好，有點燙。', '曬太陽會變更酥嗎？'],
    xiaowu: ['書再疊一本就碰到天花板了。', '眼鏡起霧了。', '識別證掛著才進得來。'],
  };
  // 今天誰來：白天每三小時換一批，隨機兩三個（同一段時間怎麼重畫都一樣）
  function todayGuests(d = new Date()) {
    const day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(), slot = Math.floor(d.getHours() / 3);
    const keys = GUEST_KEYS.slice().sort((p, q) => hash(day + GUEST_KEYS.indexOf(p) * 7, slot) - hash(day + GUEST_KEYS.indexOf(q) * 7, slot));
    return keys.slice(0, hash(day, slot + 50) < .5 ? 2 : 3);
  }
  function guest(x, key, a, b) {
    const U = .5, c = (i, j, w, h, col) => { x.fillStyle = col; x.fillRect(a + i * U, b + j * U, w * U, h * U); };
    const el = (cx, cy, rx, ry, col) => { x.fillStyle = col; for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) { const u = (i + .5 - cx) / rx, v = (j + .5 - cy) / ry; if (u * u + v * v <= 1) x.fillRect(a + i * U, b + j * U, U, U); } };
    const K = '#30353a', WH = '#ffffff';   // 2026-11-30 審稿：最暗收在 #30353a（原本 #2e2a27 比規矩暗）
    el(0, 0, 9, 2.2, 'rgba(40,28,18,.22)');   // 影子
    const eyes = (y, dx = 3, big) => { c(-dx - 1, y, 2, big ? 2 : 2, K); c(dx - 1, y, 2, big ? 2 : 2, K); c(-dx - 1, y, 1, 1, WH); c(dx - 1, y, 1, 1, WH); };
    const blush = (y, dx = 5, col = '#f3a6a0') => { c(-dx - 1, y, 2, 1, col); c(dx - 1, y, 2, 1, col); };
    const D = {
      julie() {   // 白鴨、橘嘴、睡眼、藍領結
        const W = '#f8f6f1', S = '#dcd7cc', O = '#f0a04b', o = '#c97a2e', B = '#3d6fb6', b2 = '#2b5290';
        c(-6, -1, 4, 1, O); c(2, -1, 4, 1, O);
        el(.6, -7, 8.4, 7, S); el(0, -7, 8, 7, W); el(.5, -18, 7.6, 7, S); el(0, -18, 7.4, 7, W);
        c(-8, -9, 1, 4, S); c(7, -9, 1, 4, S);
        c(-5, -20, 3, 1, K); c(2, -20, 3, 1, K); c(-5, -21, 3, 1, S); c(2, -21, 3, 1, S); c(-3, -19, 1, 1, K); c(4, -19, 1, 1, K);   // 半睜的死魚眼：眼皮下露一格眼珠（原本像閉眼睡覺）
        el(0, -14.5, 5, 2.2, O); c(-4, -13, 8, 1, o);
        c(-4, -11, 3, 3, B); c(1, -11, 3, 3, B); c(-1, -10, 2, 1, b2);
      },
      appleduck() {   // 黃鴨、頭上一顆蘋果、藍圍巾
        const Y = '#f6cf4a', y = '#d9a92d', O = '#f08a3a', R = '#d6402f', r = '#a8291f', G = '#5d9a3a', B = '#4a78c2';
        c(-6, -1, 4, 1, O); c(2, -1, 4, 1, O);
        el(.6, -7, 8.4, 7, y); el(0, -7, 8, 7, Y); c(6, -10, 3, 2, y); el(.5, -18, 7.4, 7, y); el(0, -18, 7.2, 7, Y);
        eyes(-20, 3); el(0, -15, 4.5, 1.8, O); c(-3, -14, 6, 1, '#c96a24'); blush(-17, 5);
        c(-5, -12, 4, 4, B); c(1, -12, 4, 4, B); c(-4, -11, 1, 1, '#6f95d6'); c(-1, -11, 2, 2, '#2f5a9a');   // 藍蝴蝶結（照公仔、頭像）
        el(0, -27, 3.4, 3, R); c(1, -28, 1, 2, '#f08070'); c(-1, -25, 3, 1, r); c(0, -31, 1, 2, '#6b4a2a'); c(1, -31, 3, 1, G); c(2, -32, 1, 1, G);
      },
      raccoon() {   // 灰浣熊、黑眼罩、金皇冠、紅披風白毛領
        const g = '#9aa0a6', gs = '#7d838a', d = '#3f4247', w = '#f2f0ea', C = '#e2b23a', cc = '#b48618', R = '#c0392b', r = '#8e2a20';
        el(10, -4, 3, 2, gs); el(12.5, -7.5, 1.8, 2.4, gs); c(8, -5, 1, 2, d); c(11, -5, 1, 2, d); c(12, -8, 2, 1, d); c(12, -10, 2, 1, '#c9ced3');   // 尾巴往上捲、暗環紋
        el(0, -6, 9.5, 7, r); el(-.4, -6.4, 9, 6.6, R); el(0, -6, 6, 6, g); c(-4, -1, 3, 1, d); c(1, -1, 3, 1, d);
        el(0, -11, 7, 1.8, w); for (let k = -6; k <= 5; k += 3) c(k, -11, 1, 1, '#d8d3c8');
        el(-6, -23, 2.2, 2.2, d); el(6, -23, 2.2, 2.2, d); el(0, -18, 7.4, 6.4, gs); el(-.3, -18.3, 7, 6, g);
        c(-5, -22, 3, 1, w); c(2, -22, 3, 1, w);   // 白眉毛
        el(-3.2, -18.5, 3, 2, d); el(3.2, -18.5, 3, 2, d); c(-1, -19, 2, 1, d);   // 黑眼罩（一條橫帶）
        c(-4, -19, 2, 2, '#e9e6de'); c(2, -19, 2, 2, '#e9e6de'); c(-3, -19, 1, 1, K); c(2, -19, 1, 1, K);
        el(0, -14.5, 3.4, 2.2, w); c(-1, -16, 2, 1, K); c(-1, -14, 2, 1, '#cfc9bd');
        c(-4, -27, 8, 3, C); c(-4, -29, 1, 2, C); c(-1, -30, 2, 3, C); c(3, -29, 1, 2, C); c(-4, -25, 8, 1, cc); c(-3, -27, 1, 1, '#3f7bd0'); c(-1, -27, 2, 1, R); c(2, -27, 1, 1, '#3f7bd0');   // 中間紅、兩邊藍（照頭像）
      },
      captain() {   // 青江菜船長：葉子當頭髮、白頂黑簷船長帽、氣噗噗的臉
        const L = '#4f8f3a', l = '#3a7029', V = '#7fb85a', S = '#dfeec0', s2 = '#c3dc98', H = '#f4f2ec';
        el(0, -7, 6.5, 7.5, s2); el(-.5, -7, 6, 7.3, S); for (let k = -3; k <= 3; k += 3) c(k, -12, 1, 9, '#eef7d8');
        c(-4, -1, 3, 1, s2); c(1, -1, 3, 1, s2);
        // 2026-11-30 審稿：四片往外張開的湯匙形葉（扇形，原本一整顆圓綠加小點，像花椰菜、盆栽），白菜梗往上變成每片中間的淺色葉脈
        const LV = [[-7.5, -17, 2.6, 4.6], [7.5, -17, 2.6, 4.6], [-3, -21.5, 2.7, 5.6], [3, -21.5, 2.7, 5.6]];
        LV.forEach(([i, j, rx, ry]) => el(i, j, rx + .7, ry + .7, l)); LV.forEach(([i, j, rx, ry], n) => el(i - .3, j - .3, rx, ry, n < 2 ? '#467f33' : L));
        [[-1, -13, -7, -19], [0, -13, 7, -19], [-1, -14, -3, -25], [0, -14, 2, -25]].forEach(([a0, b0, a1, b1]) => { const n = Math.max(Math.abs(a1 - a0), Math.abs(b1 - b0)); for (let k = 0; k <= n; k++) c(Math.round(a0 + (a1 - a0) * k / n), Math.round(b0 + (b1 - b0) * k / n), 1, 1, '#d6ebb4'); });
        c(-4, -11, 2, 2, K); c(2, -11, 2, 2, K); c(-4, -11, 1, 1, WH); c(2, -11, 1, 1, WH);
        c(-5, -13, 1, 1, '#2e4a22'); c(-4, -12.5, 2, 1, '#2e4a22'); c(4, -13, 1, 1, '#2e4a22'); c(2, -12.5, 2, 1, '#2e4a22');   // 氣噗噗的眉毛
        c(-1, -8, 2, 1, '#5f7f42'); c(-2, -7, 1, 1, '#5f7f42'); c(1, -7, 1, 1, '#5f7f42');   // 往下的嘴（氣噗噗）
        el(0, -26, 6, 2.2, H); c(-6, -25, 12, 1, '#4a5056'); c(-7, -24, 14, 1, '#3d4246'); c(-1, -27, 2, 1, '#d9b23a');
      },
      cat() {   // 橘色虎斑店貓
        const O = '#e3a25a', o = '#c2803c', T = '#b06e2e', Wm = '#f6e6cf';
        el(9, -3, 3.5, 1.6, o); c(11, -6, 2, 3, o);   // 尾巴捲起來
        el(.6, -6, 7.4, 6.4, o); el(0, -6, 7, 6, O); el(0, -5, 3.5, 4, Wm); c(-4, -1, 3, 1, O); c(1, -1, 3, 1, O);
        c(-7, -25, 3, 3, O); c(-6, -26, 2, 1, O); c(4, -25, 3, 3, O); c(4, -26, 2, 1, O); c(-6, -24, 1, 1, '#f3b8a8'); c(5, -24, 1, 1, '#f3b8a8');
        el(.4, -18, 7.4, 6.2, o); el(0, -18, 7, 6, O);
        c(-1, -24, 2, 3, T); c(-3, -23, 1, 2, T); c(2, -23, 1, 2, T);   // M 字紋
        c(-7, -18, 2, 1, T); c(5, -18, 2, 1, T);
        el(0, -15, 3, 2, Wm); c(-4, -18, 2, 1, K); c(2, -18, 2, 1, K); c(-5, -17, 1, 1, K); c(4, -17, 1, 1, K);   // 瞇瞇眼
        c(-1, -16, 2, 1, '#e58a8a');
        c(-9, -16, 2, 1, '#fbf8f1'); c(-9, -14, 2, 1, '#fbf8f1'); c(7, -16, 2, 1, '#fbf8f1'); c(7, -14, 2, 1, '#fbf8f1');   // 白鬍鬚（藏品有）
      },
      dog() {   // 坐洗部的狗：奶油色、垂耳、舌頭、頭上洗髮泡泡
        const C2 = '#f1dcae', c3 = '#d9be86', E = '#c99a5a', P = '#ef8a95', Bu = '#ffffff', bo = '#bfe0ee';
        el(.6, -6, 7.6, 6.6, c3); el(0, -6, 7.2, 6.4, C2); c(-4, -1, 3, 1, c3); c(1, -1, 3, 1, c3);
        el(.4, -17, 7, 6, c3); el(0, -17, 6.8, 5.8, C2); el(-7, -16, 2.2, 4, E); el(7, -16, 2.2, 4, E);
        eyes(-18, 3); el(0, -14, 3, 2, '#f8ecd0'); c(-1, -15, 2, 1, K); c(-1, -13, 2, 2, P);
        [[-4, -24, 2.6], [1, -25, 3], [5, -23, 2.2], [-1, -29, 1.8]].forEach(([i, j, r]) => { el(i, j, r + .6, r + .6, bo); el(i, j, r, r, '#eef7fb'); c(Math.round(i - r * .5), Math.round(j - r * .5), 1, 1, Bu); });   // 三四顆圓泡泡、各一格反光
      },
      mole() {   // 鼴鼠：咖啡色、粉紅鼻子和手、黃色工地帽
        const Bn = '#7a5a44', bn = '#5e4433', P = '#f2a0aa', Y = '#f0c23a', y = '#c99a1e';
        el(.6, -7, 8, 7.4, bn); el(0, -7, 7.6, 7.2, Bn); el(.4, -17, 7, 5.6, bn); el(0, -17, 6.6, 5.4, Bn);
        c(-4, -18, 1, 1, K); c(3, -18, 1, 1, K); el(0, -14.5, 2.4, 1.6, P); c(-1, -15, 1, 1, '#ffd0d6');
        c(-7, -9, 5, 1, P); c(-7, -8, 1, 1, P); c(-5, -8, 1, 1, P); c(-3, -8, 1, 1, P); c(2, -9, 5, 1, P); c(2, -8, 1, 1, P); c(4, -8, 1, 1, P); c(6, -8, 1, 1, P); c(-4, -1, 3, 1, P); c(1, -1, 3, 1, P);   // 兩隻手各三根短爪（原本「＋」字像醫療十字）；最後兩筆是腳（2026-12-10 修：原本寫在註解後面，腳沒畫出來）
        el(0, -22, 7, 3.4, Y); c(-8, -21, 16, 1, y); c(-1, -25, 2, 2, '#fff6c4'); c(-2, -23, 4, 1, y);
      },
      nugget() {   // 雞塊：不對稱的一坨、左上一個凸起（跟藏品一樣，原本正圓像餅乾）、亮暗麵衣顆粒、腮紅、笑臉
        const N = '#e3aa4a', n2 = '#c98a2c', H = '#f3c66e', Cr = '#b8792a';
        el(.8, -7.6, 10, 7.4, n2); el(-4.4, -14, 4.6, 3.8, n2); el(0, -8, 9.6, 7, N); el(-4.8, -14.4, 4.2, 3.4, N); el(-5, -15.5, 2.4, 1.4, H); el(3, -12, 3, 1.4, H);
        [[-6, -4], [4, -13], [8, -9], [-8, -13], [1, -2], [6, -4], [-3, -16], [-9, -8], [8, -5]].forEach(([i, j]) => c(i, j, 1, 1, Cr));
        [[-2, -13], [5, -7], [-6, -7], [2, -3]].forEach(([i, j]) => c(i, j, 1, 1, '#f0c66a'));
        eyes(-10, 3); blush(-7, 5); c(-2, -6, 4, 1, K); c(-3, -7, 1, 1, K); c(2, -7, 1, 1, K);
      },
      xiaowu() {   // 小吳鴨：黑色、圓眼鏡、藍掛繩黃色識別證
        const Bk = '#3d4246', bk = '#4a5058', Sh = '#566c94', Gd = '#d9b23a', Bl = '#3d6fb6', Yc = '#f3d36a';
        c(-4, -1, 2, 1, '#555'); c(2, -1, 2, 1, '#555');
        el(-7, -6, 3, 5, Bk); el(7, -6, 3, 5, Bk); c(8, -4, 3, 2, Bk);
        el(0, -7, 7, 7, Bk); el(-1, -8, 5, 5, bk); el(0, -18, 7, 6.4, Bk); el(-2, -20, 3, 2, Sh); c(-3, -26, 1, 1, Bk); c(-2, -25, 1, 1, Bk); c(-1, -27, 1, 2, Bk); c(0, -25, 1, 1, Bk); c(1, -26, 1, 1, Bk); c(2, -25, 1, 1, Bk);   // 三根短短往左翹的毛
        el(-3, -18, 2.4, 2.4, Gd); el(3, -18, 2.4, 2.4, Gd); el(-3, -18, 1.6, 1.6, '#dfe9ef'); el(3, -18, 1.6, 1.6, '#dfe9ef'); c(-4, -19, 2, 2, K); c(2, -19, 2, 2, K); c(-1, -18, 2, 1, Gd);
        c(-5, -15, 5, 2, '#5a5f66'); c(-5, -15, 4, 1, '#8a9099'); c(-6, -14, 1, 1, '#4a4f55');   // 鴨嘴往左下伸、跟身體分色
        c(-3, -11, 1, 4, Bl); c(2, -11, 1, 4, Bl); c(-3, -8, 6, 5, '#f4f2ec'); c(-3, -4, 6, 1, '#cfc9bd'); c(-1, -7, 2, 2, Yc);   // 白識別證、中間一格黃（照頭像）
      },
    };
    (D[key] || D.cat)();
  }

  // 每種房子的座位 [i, j, 高度]：第一個是原本店貓坐的地方（台階、門廊），後面是院子
  const SEATS = {
    1: [[4.45, 5.7, 4], [6.55, 7.1, 4], [4.75, 7.2, 4], [2.6, 5.6, 0], [7.2, 7.9, 0]],   // 營火旁的三個木頭凳子＋草地
    2: [[4.7, 5.8, 1.2], [6.2, 7.4, 0], [2.6, 7.2, 0], [7.8, 7.6, 0], [5.4, 8.2, 0]],
    3: [[5.6, 6.5, 1.6], [7.4, 8.4, 0], [1.6, 5.4, 0], [9.6, 8.4, 0], [5.2, 9.2, 0]],
    4: [[5.9, 7.0, 1.2], [8.6, 9.6, 0], [3.2, 9.6, 0], [10.6, 9.2, 0], [6.2, 10.2, 0]],
    5: [[10.85, 7.6, 3.5], [9.2, 11.2, 0], [4.2, 10.6, 0], [12.2, 6.2, 0], [6.6, 11.2, 0]],
    6: [[10.85, 7.6, 3.5], [9.2, 11.2, 0], [4.2, 10.6, 0], [12.2, 6.2, 0], [6.6, 11.2, 0]],
    7: [[15.85, 7.6, 3.5], [14.2, 11.2, 0], [9.2, 10.6, 0], [17.2, 6.2, 0], [11.6, 11.2, 0]],
    8: [[15.85, 7.6, 3.5], [14.2, 11.2, 0], [9.2, 10.6, 0], [17.2, 6.2, 0], [11.6, 11.2, 0]],
    10: [[8.9, 24.15, 0], [9.2, 25.1, 0], [8.25, 24.95, 0], [3.6, 27.15, 0]],   // 拾（2026-12-18）：家門口往西南取景，客人在大宅的前庭、南邊花園（玖照捌的）
  };
  // 半個雪人（第一場雪留三天、聖誕兩天每年都有）站在哪：[身體腳底 i, j, 那幾天讓出來的座位]；頭在右邊地上，整個約 36×21 顆，避開大門、門口的路、信箱、小日記
  const SNOWMAN = { 1: [8.17, 5.67, []], 2: [7.17, 8, [1, 3]], 3: [9.4, 8.2, [3]], 4: [9.3, 8.5, [3]], 5: [12.4, 7.2, [3]], 6: [12.4, 7.2, [3]], 7: [17.4, 7.2, [3]], 8: [17.4, 7.2, [3]], 9: [17.4, 7.2, [3]], 10: [3.4, 27.55, [3]] };
  function render(lv, opt = {}) {
    const sp = SPEC[lv] || SPEC[3]; let { YW, YD } = sp; const night = !!opt.night, z = Math.max(1, Math.round(opt.z || 1)), cat = false, mail = opt.mail !== false, flagUp = opt.flag !== false, flagDom = opt.flag === true; let flagAt = null, doorFoot = null;   // flag：信箱的小旗子（明信片，2026-12-05）：有新信豎起來（true，沒給也是豎著＝以前的樣子），沒有新信放下來（false）   // 店貓 2026-11-24 起改用 guests 畫（catAt 不用了）
    const guests = night ? [] : (opt.guests || (opt.cat === false ? [] : ['cat'])), seats = (SEATS[lv] || SEATS[Math.min(lv, 8)] || []).slice();
    const man = opt.nature && opt.nature.snowman && root.XiaodaoNature ? SNOWMAN[lv] : null; if (man) man[2].slice().reverse().forEach(n => seats.splice(n, 1));
    const OX = M + YD * TW, OY = M + sp.top, W = OX + YW * TW + M, H = OY + (YW + YD) * TH + SLAB + M;
    // 玖、拾（2026-12-18）：最後切掉多的天空和海；拾再往西南取景，大宅、前庭、棧橋在正中間（第一段審稿：原本主屋還是主角）。月亮跟著畫在切過的天空裡
    const CROP = lv >= 9 && !opt.full ? [lv >= 10 ? Math.max(0, Math.round(OX - 29 * TW)) : 0, lv >= 10 ? Math.round(OY + 26) : Math.max(0, Math.round(OY - 42)), lv >= 10 ? Math.round(OX - 1 * TW) : W, Math.min(H, Math.round(OY + (9.7 + YD) * TH + SLAB + 8))] : null;
    const cv = opt.canvas || document.createElement('canvas'); if (cv.width !== W * z || cv.height !== H * z) { cv.width = W * z; cv.height = H * z; }
    const main = cv.getContext('2d'); main.setTransform(1, 0, 0, 1, 0, 0); main.imageSmoothingEnabled = false;
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    let x = off.getContext('2d'); x.imageSmoothingEnabled = false;   // 院子和房子都先畫在一倍的透明底上，最後放大貼過去
    let koiIso = null, DXI = 0; const iso = (i, j, zz = 0) => [OX + (i + DXI - j) * TW, OY + (i + DXI + j) * TH - zz];   // DXI：柒的主屋整棟往東挪（西邊是庭園）
    // 四季和天氣（opt.nature，2026-12-23）：綠色換成那個季節的，屋頂、樹籬、樹頂積雪；沒給的話跟以前一顆不差
    const NT = opt.nature && root.XiaodaoNature ? { ...opt.nature, night: !!opt.night } : null, NAT = root.XiaodaoNature, snowy = !!NT && NT.snow > 0, dull = !!NT && !opt.night && (NT.weather === 'rain' || NT.weather === 'snow'); let keepC = 0;   // keepC：椰子樹、屋頂不換色
    const nc = c => NT && !keepC ? NAT.col(c, NT) : c;
    const q = (pts, col) => poly(x, pts, nc(col));
    const P = (a, b, col, w = 1, h = 1) => { x.fillStyle = nc(col); x.fillRect(Math.round(a), Math.round(b), w, h); };
    const top = (i0, j0, i1, j1, zz, col) => { q([iso(i0, j0, zz), iso(i1, j0, zz), iso(i1, j1, zz), iso(i0, j1, zz)], col); if (snowy && zz >= 24 && (i1 - i0) * (j1 - j0) > 2.4 && !/#000|#9ccbd8|#f6dc9a/.test(col)) snowTop(i0, j0, i1, j1, zz, .5); }, snowTop = (i0, j0, i1, j1, zz, cv2) => { if (snowy) NAT.flatSnow(x, iso, TW, TH, i0, j0, i1, j1, zz, NT, cv2); };
    const box = (i0, j0, i1, j1, z0, z1, col, cR) => { q([iso(i0, j1, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i0, j1, z1)], col); q([iso(i1, j0, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i1, j0, z1)], cR || sh(col, -.16)); top(i0, j0, i1, j1, z1, sh(col, .14)); if (snowy && z1 >= 15 && (i1 - i0) * (j1 - j0) >= .1 && !(z1 >= 24 && (i1 - i0) * (j1 - j0) > 2.4)) snowTop(i0, j0, i1, j1, z1); };
    const onY = Y => (i, zz) => iso(i, Y, zz), onX = X => (j, zz) => iso(X, j, zz);
    const rect = (at, a0, a1, z0, z1, col) => q([at(a0, z0), at(a1, z0), at(a1, z1), at(a0, z1)], col);
    const emit = [], spots = {}, roofs = [];
    { const e0 = emit.push.bind(emit); emit.push = f => { const d = DXI; return e0(() => { const s0 = DXI; DXI = d; f(); DXI = s0; }); }; }   // 晚上的光暈、窗燈是之後才畫：記住當時的 DXI   // roofs：晚上的燈不照到的面（屋頂、陽台頂）
    const glow = (a, b, r, col, al) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); };
    const spot = (k, pts) => { spots[k] = pts; };

    // ---------- 天空（別墅多一條海）----------
    main.fillStyle = '#000'; main.fillRect(0, 0, W * z, H * z); main.setTransform(z, 0, 0, z, 0, 0);
    const sky = main.createLinearGradient(0, 0, 0, H);
    if (night) { sky.addColorStop(0, '#141a30'); sky.addColorStop(1, '#232a44'); } else { sky.addColorStop(0, '#dbe9ee'); sky.addColorStop(1, '#f1ece2'); }
    const nsky = NT && NAT.doorSky(NT, night); if (nsky) { const g2 = main.createLinearGradient(0, 0, 0, H); g2.addColorStop(0, nsky[0]); g2.addColorStop(1, nsky[1]); main.fillStyle = g2; } else main.fillStyle = sky;
    main.fillRect(0, 0, W, H);
    if (NT && (!night ? true : NT.weather !== 'sun')) { if (!night) NAT.doorClouds(main, W, H, NT); }
    else if (night) for (let k = 0; k < 50; k++) { main.fillStyle = hash(k, k) > .7 ? '#f4eed8' : '#8f96b8'; main.fillRect(Math.round(hash(k, 1) * W), Math.round(hash(2, k) * H * .45), 1, 1); }
    else [[.12, .1], [.78, .07], [.88, .17]].forEach(([a, b]) => { const px = Math.round(a * W), py = Math.round(b * H); main.fillStyle = '#ffffff'; main.fillRect(px, py, 18, 4); main.fillRect(px + 4, py - 3, 10, 3); main.fillStyle = '#e8f1f4'; main.fillRect(px, py + 3, 18, 1); });
    if (lv >= 5) {   // 遠方的海
      const sy = Math.round(H * .42); main.fillStyle = night ? '#1b2a4a' : '#4fbcd0'; main.fillRect(0, sy, W, H - sy); main.fillStyle = night ? '#26385e' : '#9ee6dc'; main.fillRect(0, sy, W, 2); if (dull) { main.fillStyle = 'rgba(70,96,120,.18)'; main.fillRect(0, sy, W, H - sy); }
      for (let k = 0; k < (NT && (NT.weather === 'rain' || NT.weather === 'snow') ? 14 : 40); k++) { main.fillStyle = night ? 'rgba(200,215,255,.5)' : 'rgba(255,255,255,.8)'; main.fillRect(Math.round(hash(k, 9) * W), sy + 4 + Math.round(hash(9, k) * (H - sy - 4)), 3, 1); }
      if (night && !(NT && NT.weather !== 'sun')) { const mx = Math.round(CROP ? CROP[0] + (CROP[2] - CROP[0]) * .82 : W * .82), my = Math.round(CROP ? CROP[1] + 6 : H * .12); main.fillStyle = '#f6efc9'; main.fillRect(mx, my, 5, 5); for (let k = 0; k < 8; k++) { main.fillStyle = 'rgba(246,239,201,.5)'; main.fillRect(mx - 3 + (k % 2) * 3, Math.max(sy, CROP ? CROP[1] + 8 : 0) + 3 + k * 4, 8 - (k % 3), 1); } }
    }

    const n2 = !!NT && !!opt.n2 && opt.koi !== 'mask', SEA_Y = Math.round(H * .42); if (n2) { if (night && (NT.weather === 'cloud' || NT.weather === 'rain')) NAT.nightClouds(main, W, H); if (NT.weather === 'fog') NAT.backFog(main, W, H, night, SEA_Y); }   // 2026-12-24（NATURE2_ON）：晚上的暗雲、房子後面起霧；沒給 n2 就跟以前一顆不差

    // ---------- 底座、草地 ----------
    q([iso(0, YD), iso(YW, YD), iso(YW, YD, -SLAB), iso(0, YD, -SLAB)], '#6e5338'); q([iso(YW, 0), iso(YW, YD), iso(YW, YD, -SLAB), iso(YW, 0, -SLAB)], '#5a432c');
    q([iso(0, YD), iso(YW, YD), iso(YW, YD, -2), iso(0, YD, -2)], '#5f8a45'); q([iso(YW, 0), iso(YW, YD), iso(YW, YD, -2), iso(YW, 0, -2)], '#4f763a');
    { const img = x.getImageData(0, 0, W, H), d = img.data;
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const a = (px + .5 - OX) / TW, b = (py + .5 - OY) / TH, i = (a + b) / 2, j = (b - a) / 2;
        if (i < 0 || j < 0 || i >= YW || j >= YD) continue;
        const h0 = hash(px, py), h1 = hash(px >> 2, py >> 1); let col = h1 > .55 ? '#8fbf62' : '#86b65a'; if (h0 > .9) col = '#a6cf74'; else if (h0 < .07) col = '#6f9e48';
        if (lv === 1 && hash(px >> 1, py) > .8) col = '#7aa94f';
        if (NT) { col = (lv < 8 || j < 12.2) && NAT.grassSnow(px, py, NT) || NT.season === 'spring' && NAT.lawnPetal(px, py) || nc(col); } const k = (py * W + px) * 4, [r, g, bb] = hex(col); d[k] = r; d[k + 1] = g; d[k + 2] = bb; d[k + 3] = 255; }
      x.putImageData(img, 0, 0); }

    if (lv >= 8) {   // 捌：前面多的 4 格（j 12～16）：西半邊（i 0～6）是別館的苔地；東半邊是內灣（第一輪審稿：不畫底座，海直接接到後面的海）：一條沙灘、再過去是海
      const J0 = 12.2, BI = 9.7, SEA = night ? '#1b2a4a' : dull ? '#4dabc0' : '#4fbcd0';
      x.save(); x.globalCompositeOperation = 'destination-out';
      q([iso(BI, J0, 1), iso(YW + .5, J0, 1), iso(YW + .5, YD + .5, 1), iso(YW + .5, YD + .5, -SLAB - 2), iso(BI, YD + .5, -SLAB - 2), iso(BI, YD + .5, 1)], '#000'); q([iso(YW, J0, 0), iso(YW, YD, 0), iso(YW, YD, -SLAB - 1), iso(YW, J0, -SLAB - 1)], '#000'); x.restore();   // 東半邊的底座整塊拿掉
      x.save(); x.globalCompositeOperation = 'destination-out'; q([iso(BI, J0), iso(YW, J0), iso(YW, YD + 3), iso(BI, YD + 3)], '#000'); x.restore();   // 海：挖空，直接看到後面的海（晚上調暗也一樣）
      q([iso(BI, J0), iso(YW, J0), iso(YW, J0 + .7), iso(BI + .3, J0 + .7)], '#e8d7a8'); q([iso(BI, J0), iso(BI + .3, J0 + .7), iso(BI + .55, YD), iso(BI, YD)], '#e8d7a8');
      q([iso(BI + .3, J0 + .7), iso(YW, J0 + .7), iso(YW, J0 + .85), iso(BI + .35, J0 + .85)], night ? '#3d6aa0' : '#9ee6dc');
      top(.3, J0, 9.4, YD - .3, .15, '#7a9850'); for (let k = 0; k < 190; k++) { const [a, b] = iso(.3 + hash(k, 43) * 9.1, J0 + hash(43, k) * (YD - J0 - .4), .15); P(a, b, hash(k, 5) > .5 ? '#88a65c' : '#6a8a46', 2, 1); }
      if (lv >= 10) { top(.3, 21.3, 9.6, YD - .3, .16, '#86b65a'); for (let k = 0; k < 220; k++) { const [a, b] = iso(.3 + hash(k, 91) * 9.3, 21.3 + hash(91, k) * (YD - 21.7), .16); P(a, b, hash(k, 6) > .5 ? '#9cc56c' : '#76a64e', 2, 1); } }   // 拾：大宅那塊地是修剪過的草坪（比別館的苔地亮）
      snowTop(.3, J0, 9.4, YD - .3, .15, .44);
      YD = 12;   // 之後的庭園、主屋照柒的 12 格深畫
    }
    // ---------- 共用的小東西 ----------
    const shadow = (i0, j0, i1, j1, dz = 1.3) => { q([iso(i0 + .3, j1), iso(i1 + dz * .7, j1), iso(i1 + dz * .7, j1 + dz), iso(i0 + .3, j1 + dz)], 'rgba(30,40,30,.2)'); q([iso(i1, j0 + .3), iso(i1 + dz, j0 + .3), iso(i1 + dz, j1 + dz), iso(i1, j1)], 'rgba(30,40,30,.2)'); };
    function stones(i0, i1, j0, j1, col = '#cfc9bb') { for (let j = j0; j < j1 - .1; j += .75) { const o = (Math.floor(j * 4) % 2) * .15; top(i0 + o, j, i1 + o, j + .6, .3, sh(col, -.1)); top(i0 + .1 + o, j + .05, i1 - .1 + o, j + .5, .3, col); } }
    function stonesX(i0, i1, j0, j1, col = '#cfc9bb') { for (let i = i0; i < i1 - .1; i += .75) { const o = (Math.floor(i * 4) % 2) * .15; top(i, j0 + o, i + .6, j1 + o, .3, sh(col, -.1)); top(i + .05, j0 + .1 + o, i + .5, j1 - .1 + o, .3, col); } }
    function dirt(i0, i1, j0, j1) { top(i0, j0, i1, j1, .2, '#b8956a'); for (let k = 0; k < 30; k++) { const [a, b] = iso(i0 + hash(k, 2) * (i1 - i0), j0 + hash(2, k) * (j1 - j0), .2); P(a, b, hash(k, 7) > .5 ? '#a5835a' : '#c9a77c'); } }
    function tree(i, j, kind = 'round', s = 1) { const [a, b] = iso(i, j);
      x.save(); x.fillStyle = 'rgba(30,40,30,.2)'; x.beginPath(); x.ellipse(a + 4, b + 1, 10 * s, 4 * s, 0, 0, Math.PI * 2); x.fill(); x.restore();
      if (NT && kind === 'round') { x.fillStyle = '#6e4528'; x.fillRect(a - 1, b - 14 * s, 3, 14 * s); x.fillStyle = '#8a5a36'; x.fillRect(a - 1, b - 14 * s, 1, 14 * s); NAT.doorTree(P, a, b, s, NT, i, j); return; }
      if (kind === 'palm') { keepC++; for (let k = 0; k < 30 * s; k++) { const t = k / (30 * s); P(a + Math.sin(t * 1.6) * 5 * s, b - k, k % 4 === 0 ? '#8a6a48' : '#a8845a', 2, 1); }
        const tx = a + Math.sin(1.6) * 5 * s, ty = b - 30 * s; [[-1, 0], [1, 0], [-.7, .5], [.7, .5], [0, -.6], [-.4, -.4], [.4, -.4]].forEach(([u, v]) => { for (let k = 0; k < 13 * s; k++) { const px = tx + u * k, py = ty + v * k + (k * k) / (12 * s); P(px, py, k > 9 ? '#5e8e44' : '#4a7436', 2, 2); } }); P(tx - 1, ty, '#7a5a38', 3, 3); keepC--;
        if (snowy) { const cp = NT.snow < 1 ? [[-2, 2]] : [[-6, 2], [-5, 4], [-4, 5], [-3, 6], [-2, 6], [-1, 5]]; cp.forEach(([v, w], n) => { for (let u = -w; u <= w; u++) P(tx + u, ty + v, n === cp.length - 1 || u > w - 2 ? NAT.pickSnow(NT).s : v < -4 || u < -w + 2 ? NAT.pickSnow(NT).w : NAT.pickSnow(NT).m); }); }   // 椰子樹頂著一球雪
        return; }
      if (kind === 'pine') { x.fillStyle = '#6e4528'; x.fillRect(a - 1, b - 6, 3, 6); for (let k = 0; k < 4; k++) { const w = (10 - k * 2) * s, yy = b - 6 - k * 7 * s; for (let r = 0; r < 9 * s; r++) { const ww = Math.round(w * (r / (9 * s))); P(a - ww, yy - 9 * s + r, r < 3 ? '#4f7a3e' : '#3b5e2e', ww * 2 + 1, 1); } } if (snowy) NAT.pineSnow(P, a, b, s, NT); return; }
      x.fillStyle = '#6e4528'; x.fillRect(a - 1, b - 14 * s, 3, 14 * s); x.fillStyle = '#8a5a36'; x.fillRect(a - 1, b - 14 * s, 1, 14 * s);
      const R = 12 * s; for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const e = (xx * xx + yy * yy) / (R * R); if (e > 1 || hash(xx + 40, yy + 40) > .97) continue; P(a + xx, b - 26 * s + yy, yy + xx * .3 < -4 * s ? '#7fae58' : yy < 4 * s ? '#5e8e44' : '#4a7436'); } }
    function bush(i, j, r = 3, col = '#5e8e44', zz = 0) { const [a, b] = iso(i, j, zz); for (let yy = -r; yy <= 1; yy++) for (let xx = -r - 2; xx <= r + 2; xx++) if (xx * xx / ((r + 2) * (r + 2)) + yy * yy / (r * r) <= 1) P(a + xx, b - 2 + yy, yy < -r / 2 ? sh(col, .2) : col); if (snowy) NAT.blobSnow(P, a, b, r, NT); else if (NT && NT.season === 'spring') NAT.bloom(P, a, b - 3, r + 1, r); }
    // 花（2026-11-27 審稿：原本單顆的點像糖粉）：一叢一叢，葉子墊底、三朵 2×2 的花頭，左上亮一顆
    function flowers(i0, j0, i1, j1, n = 14, zz = 3) { const COL = [['#e46a5c', '#f2958a'], ['#f2c14e', '#f8dc8a'], ['#f5f0e6', '#ffffff'], ['#c49ae0', '#dcc0f0']];
      if (NT && NT.season === 'winter') { for (let k = 0; k < Math.ceil(n / 3); k++) { const i = i0 + .15 + hash(k, 5) * (i1 - i0 - .3), j = j0 + .1 + hash(5, k) * (j1 - j0 - .2), [a, b] = iso(i, j, zz); P(a - 3, b - 1, '#6d7a5c', 7, 2); P(a - 2, b - 2, snowy ? '#ffffff' : '#8a957a', 5, 1); } return; }   // 冬天花圃只剩葉子
      for (let k = 0; k < Math.ceil(n / 3); k++) { const i = i0 + .15 + hash(k, 5) * (i1 - i0 - .3), j = j0 + .1 + hash(5, k) * (j1 - j0 - .2), [a, b] = iso(i, j, zz), c = COL[k % 4];
        P(a - 3, b - 1, '#4f7a3e', 7, 2); P(a - 2, b - 2, '#5e8e44', 5, 1);
        [[-3, -4], [1, -4], [-1, -6]].forEach(([u, v]) => { P(a + u, b + v, c[0], 2, 2); P(a + u, b + v, c[1]); }); } }
    function groundLamp(i, j, hz = 4) { box(i + .03, j + .03, i + .15, j + .15, 0, hz, '#6b6660', '#57534e'); box(i - .02, j - .02, i + .2, j + .2, hz, hz + 1.6, night ? '#fff0c4' : '#e9e1cf', night ? '#f3dca0' : '#d6ccb8'); if (night) emit.push(() => { const [a, b] = iso(i + .09, j + .09, hz); glow(a, b + 2, 14, '255,210,140', .45); }); }
    function lampPost(i, j) { box(i - .04, j - .04, i + .19, j + .19, 0, 2, '#4a4f53', '#3d4246'); box(i, j, i + .15, j + .15, 0, 24, '#4a4f53', '#3d4246'); box(i - .1, j - .1, i + .25, j + .25, 24, 28, night ? '#fff0c4' : '#e9e1cf'); box(i - .15, j - .15, i + .3, j + .3, 28, 29, '#4a4f53', '#3d4246'); if (night) emit.push(() => { const [a, b] = iso(i + .07, j + .07, 26); glow(a, b, 34, '255,200,120', .45); glow(a, b, 6, '255,240,200', .8); }); }
    function picket(i0, j0, i1, j1, col = '#f6f1e6') { const L = Math.hypot(i1 - i0, j1 - j0), n = Math.max(1, Math.round(L / .4));
      for (let k = 0; k <= n; k++) { const i = i0 + (i1 - i0) * k / n, j = j0 + (j1 - j0) * k / n; q([iso(i - .05, j, 0), iso(i + .05, j, 0), iso(i + .05, j, 8), iso(i, j, 9), iso(i - .05, j, 8)], col); }
      q([iso(i0, j0, 5), iso(i1, j1, 5), iso(i1, j1, 6), iso(i0, j0, 6)], sh(col, -.1)); q([iso(i0, j0, 2), iso(i1, j1, 2), iso(i1, j1, 3), iso(i0, j0, 3)], sh(col, -.1)); }
    function railFence(i0, j0, i1, j1) { const L = Math.hypot(i1 - i0, j1 - j0), n = Math.max(1, Math.round(L / 1.5));
      for (let k = 0; k <= n; k++) { const i = i0 + (i1 - i0) * k / n, j = j0 + (j1 - j0) * k / n; box(i - .08, j - .08, i + .08, j + .08, 0, 10, '#8a6a48'); }
      [4, 8].forEach(h => q([iso(i0, j0, h), iso(i1, j1, h), iso(i1, j1, h + 1.2), iso(i0, j0, h + 1.2)], '#a8845a')); }
    function hedge(i0, j0, i1, j1) { box(i0, j0, i1, j1, 0, 7, '#4f7a3e', '#3f6532'); q([iso(i0, j1, 0), iso(i1, j1, 0), iso(i1, j1, 1.2), iso(i0, j1, 1.2)], '#3f6532'); q([iso(i1, j0, 0), iso(i1, j1, 0), iso(i1, j1, 1.2), iso(i1, j0, 1.2)], '#33552a');
      // 頂面一片一片的葉子：亮的在左上
      for (let k = 0; k < (i1 - i0) * (j1 - j0) * 40 + 10; k++) { const u = hash(k, 3), v = hash(3, k), [a, b] = iso(i0 + u * (i1 - i0), j0 + v * (j1 - j0), 7); P(a, b, u + v < .7 ? '#7fae58' : hash(k, 9) > .5 ? '#6e9a53' : '#5e8a47', 2, 1); }
      for (let k = 0; k < (i1 - i0 + j1 - j0) * 6; k++) { const t = hash(k, 13), [a, b] = iso(i0 + t * (i1 - i0), j1, 2 + hash(13, k) * 4); P(a, b, '#5e8a47'); } snowTop(i0, j0, i1, j1, 7, .8); }
    // 信箱側邊的朱色小旗：豎起來（一支桿子＋頂上一面旗）／放下來（橫躺、暗一點）
    function sideFlag(si, j, z0) {
      if (flagDom) { box(si, j + .1, si + .07, j + .17, z0, z0 + 10, '#7c5230'); flagAt = iso(si + .035, j + .135, z0 + 10); }   // 明信片：只畫桿子，旗面網頁另外疊一張（會晃、會「啪」地豎起來）
      else if (flagUp) { box(si, j + .1, si + .07, j + .17, z0, z0 + 8, '#b33a2f'); box(si, j + .1, si + .07, j + .4, z0 + 6, z0 + 8, '#b33a2f'); }   // 以前的樣子（沒開拜訪小島）
      else box(si, j + .1, si + .07, j + .42, z0 + 1, z0 + 2.2, '#8a3a30');
    }
    function mailbox(i, j, style) {
      if (style === 'crate') { box(i + .2, j + .2, i + .32, j + .32, 0, 10, '#7c5230'); box(i, j, i + .6, j + .5, 10, 16, '#b08a5a'); [12, 14].forEach(zz => q([iso(i, j + .5, zz), iso(i + .6, j + .5, zz), iso(i + .6, j + .5, zz + .5), iso(i, j + .5, zz + .5)], '#8a6a48'));
        q([iso(i + .15, j + .5, 14.6), iso(i + .45, j + .5, 14.6), iso(i + .45, j + .5, 15.4), iso(i + .15, j + .5, 15.4)], '#4a3a2c');   // 投信口
        if (flagDom) { box(i + .6, j + .1, i + .66, j + .16, 12, 24, '#7c5230'); flagAt = iso(i + .63, j + .13, 24); }   // 明信片：只畫桿子，旗面網頁另外疊
        else if (flagUp) { box(i + .6, j + .1, i + .65, j + .15, 12, 20, '#7c5230'); q([iso(i + .63, j + .13, 20), iso(i + .63, j + .13, 17), iso(i + .63, j + .45, 18.5)], '#b33a2f'); }   // 以前的樣子
        else { box(i + .6, j + .1, i + .65, j + .15, 10, 13, '#7c5230'); q([iso(i + .63, j + .13, 12.5), iso(i + .63, j + .13, 11), iso(i + .63, j + .45, 11.2), iso(i + .63, j + .45, 12.2)], '#8a3a30'); } }   // 放下來：橫躺在箱子側邊
      else if (style === 'pillar') { box(i, j, i + .7, j + .7, 0, 15, '#a6574a', '#8a483d'); for (let zz = 2; zz < 15; zz += 2.5) q([iso(i, j + .7, zz), iso(i + .7, j + .7, zz), iso(i + .7, j + .7, zz + .4), iso(i, j + .7, zz + .4)], '#d9cfc2');
        box(i - .05, j - .05, i + .75, j + .75, 15, 17, '#a39b8e'); q([iso(i - .05, j + .75, 16.6), iso(i + .75, j + .75, 16.6), iso(i + .75, j + .75, 17), iso(i - .05, j + .75, 17)], '#c9c2b6');
        q([iso(i + .15, j + .7, 12), iso(i + .55, j + .7, 12), iso(i + .55, j + .7, 13), iso(i + .15, j + .7, 13)], '#4a3a2c'); if (opt.flag !== undefined) sideFlag(i + .75, j + .2, 9); }   // 石頭頂蓋、投信口
      else if (style === 'wood') { box(i + .3, j + .15, i + .45, j + .3, 0, 13, '#7c5230'); box(i, j, i + .75, j + .5, 13, 19, '#a8784a'); [15, 17].forEach(zz => q([iso(i, j + .5, zz), iso(i + .75, j + .5, zz), iso(i + .75, j + .5, zz + .5), iso(i, j + .5, zz + .5)], '#8a5a36'));
        box(i - .05, j - .05, i + .8, j + .55, 19, 20.5, '#74492a'); q([iso(i + .2, j + .5, 17.8), iso(i + .55, j + .5, 17.8), iso(i + .55, j + .5, 18.6), iso(i + .2, j + .5, 18.6)], '#4a3a2c');
        sideFlag(i + .75, j, 16); }   // 小木屋：木板釘的木信箱
      else if (style === 'modern') { box(i, j, i + .5, j + .5, 0, 16, '#d6d1c7'); box(i - .05, j + .05, i + .55, j + .45, 16, 19, '#8a5a36'); box(i - .08, j - .03, i + .58, j + .53, 19, 21, '#bdb6aa'); q([iso(i + .1, j + .45, 17), iso(i + .4, j + .45, 17), iso(i + .4, j + .45, 18), iso(i + .1, j + .45, 18)], '#4a3a2c'); if (opt.flag !== undefined) sideFlag(i + .5, j + .05, 11); }   // 石柱、現代款以前沒有旗子：明信片（有給 flag）才畫   // 石頭頂蓋、投信口
      else { box(i + .3, j + .15, i + .45, j + .3, 0, 13, '#7c5230'); box(i, j, i + .75, j + .5, 13, 19, '#f3efe6'); top(i, j, i + .75, j + .5, 21, '#fbf9f4'); q([iso(i, j + .5, 19), iso(i + .75, j + .5, 19), iso(i + .75, j + .5, 21), iso(i, j + .5, 21)], '#e2dccf');
        sideFlag(i + .75, j, 16); }
      const zt = style === 'crate' ? 16 : style === 'pillar' ? 17 : style === 'modern' ? 21 : style === 'wood' ? 20.5 : 21;
      if (mail) { q([iso(i + .15, j + .25, zt), iso(i + .5, j + .25, zt), iso(i + .5, j + .25, zt + 4), iso(i + .15, j + .25, zt + 4)], '#f6e8c8'); const [a, b] = iso(i + .4, j + .25, zt + 3.5); P(a, b, '#b33a2f', 2, 1); }
      const [a, b] = iso(i + .35, j + .25, zt / 2); spot('mail', [a - 8, b - zt / 2 - 8, 16, zt + 10]);
    }
    // 日記（2026-11-27 審稿：原本一團紅看不出是什麼）：合起來的書，封面朱色、兩面看得到白色書口
    function diary(i, j, zz) { box(i, j, i + .45, j + .4, zz, zz + 2, '#b33a2f'); q([iso(i + .03, j + .4, zz + .5), iso(i + .43, j + .4, zz + .5), iso(i + .43, j + .4, zz + 1.5), iso(i + .03, j + .4, zz + 1.5)], '#f3efe6'); q([iso(i + .45, j + .03, zz + .5), iso(i + .45, j + .37, zz + .5), iso(i + .45, j + .37, zz + 1.5), iso(i + .45, j + .03, zz + 1.5)], '#dcd6ca'); top(i, j, i + .45, j + .4, zz + 2, '#c9493c'); zz += .7; const [a, b] = iso(i + .22, j + .2, zz + 1.4); P(a - 1, b, '#d4a83c', 3, 1); spot('diary', [a - 8, b - 6, 16, 10]); }
    function smallTable(i, j, zz0 = 0, col = '#5e3c22') { [[i, j], [i + .7, j], [i, j + .5], [i + .7, j + .5]].forEach(([a, b]) => box(a, b, a + .08, b + .08, zz0, zz0 + 7, col)); box(i - .1, j - .1, i + .88, j + .68, zz0 + 7, zz0 + 8, sh(col, .25)); return zz0 + 8; }
    function catAt(i, j, zz) { if (!cat) return; const [a, b] = iso(i, j, zz);
      x.fillStyle = 'rgba(40,28,18,.2)'; x.fillRect(a - 4, b + 1, 9, 2);
      x.fillStyle = '#c2803c'; x.fillRect(a - 3, b - 6, 7, 7); x.fillStyle = '#e3a25a'; x.fillRect(a - 3, b - 7, 6, 6);
      x.fillStyle = '#e3a25a'; x.fillRect(a - 2, b - 12, 6, 5); x.fillStyle = '#c2803c'; x.fillRect(a - 2, b - 13, 1, 1); x.fillRect(a + 3, b - 13, 1, 1);
      x.fillStyle = '#b06e2e'; x.fillRect(a, b - 12, 1, 2); x.fillRect(a - 2, b - 5, 1, 3); x.fillRect(a + 1, b - 5, 1, 3);
      x.fillStyle = '#5a3d28'; x.fillRect(a - 1, b - 9, 1, 1); x.fillRect(a + 2, b - 9, 1, 1);
      x.fillStyle = '#c2803c'; x.fillRect(a + 4, b - 1, 3, 1); x.fillRect(a + 6, b - 3, 1, 2);
      x.fillStyle = '#9aa7b3'; x.fillRect(a + 6, b - 15, 1, 1); x.fillRect(a + 8, b - 17, 2, 1); }
    // 窗：at 是哪一面（onY(Y) 或 onX(X)），a0～a1 沿牆、z0～z1 高度
    function win(at, a0, a1, z0, z1, o = {}) {
      const fr = o.frame || '#f8f4ea', gl = night ? '#ffd98a' : (o.glass || '#a8d4e8');
      rect(at, a0 - .12, a1 + .12, z0 - 1.5, z1 + 1.5, fr); rect(at, a0, a1, z0, z1, gl);
      if (!night) rect(at, a0, a1, z1 - Math.min(4, (z1 - z0) / 3), z1, sh(gl, .45));
      if (!o.big) { const m = (a0 + a1) / 2; rect(at, m - .04, m + .04, z0, z1, fr); rect(at, a0, a1, (z0 + z1) / 2, (z0 + z1) / 2 + .8, fr); }
      else for (let t = a0 + 1.2; t < a1 - .2; t += 1.2) rect(at, t - .03, t + .03, z0, z1, fr);
      if (o.shutter) [[a0 - .55, a0 - .15], [a1 + .15, a1 + .55]].forEach(([b0, b1]) => { rect(at, b0, b1, z0, z1, o.shutter); for (let zz = z0 + 1.5; zz < z1; zz += 2) rect(at, b0 + .05, b1 - .05, zz, zz + .6, sh(o.shutter, -.2)); });
      if (o.flowers) { rect(at, a0 - .1, a1 + .1, z0 - 4, z0 - 1.5, '#9a6a40'); for (let t = a0; t < a1; t += .22) { const [p, r] = at(t, z0 - 1); P(p, r - 1, hash(t * 10 | 0, 3) > .5 ? '#e46a5c' : '#f2c14e'); P(p, r, '#4f7a3e'); } }
      if (night) { const [p, r] = at((a0 + a1) / 2, (z0 + z1) / 2); emit.push(() => glow(p, r + 6, o.big ? 34 : 22, '255,200,120', .35)); lit.push([at, a0, a1, z0, z1, o.big]); }
    }
    const lit = [];
    { const l0 = lit.push.bind(lit); lit.push = (...es) => l0(...es.map(e => { if (typeof e[0] !== 'function') return e; const d = DXI, at = e[0]; return [(a, zz) => { const s0 = DXI; DXI = d; const r = at(a, zz); DXI = s0; return r; }].concat(e.slice(1)); })); }
    function door(at, a0, a1, h, col = '#8a5a36', glassTop = true, frame = '#f8f4ea') {
      rect(at, a0 - .15, a1 + .15, 0, h + 1, frame); rect(at, a0, a1, 0, h, col);
      rect(at, a0 + .15, a1 - .15, h * .52, h * .88, sh(col, -.1)); rect(at, a0 + .15, a1 - .15, h * .12, h * .44, sh(col, -.1));
      if (glassTop) rect(at, a0 + .3, a1 - .3, h * .62, h * .82, night ? '#ffd98a' : '#bfe0ea');
      const [ka, kb] = at(a1 - .12, h * .46); P(ka, kb, '#d4a83c', 1, 2);
      const [c0, c1] = at((a0 + a1) / 2, h / 2); spot('door', [c0 - 10, c1 - h / 2 - 4, 20, h + 6]);
      doorFoot = { foot: at((a0 + a1) / 2, 0), top: at((a0 + a1) / 2, h), w: Math.abs(at(a1, 0)[0] - at(a0, 0)[0]), bl: at(a0, 0), br: at(a1, 0), tl: at(a0, h), tr: at(a1, h) };   // 門板四個角（門開一條縫用）   // 前夫的備份鑰匙：腳印走到門口、門開一條縫
    }
    function wallLamp(at, a, zz) { rect(at, a - .15, a + .15, zz - 2, zz + 2, '#4a4f53'); rect(at, a - .1, a + .1, zz - 1.5, zz + 1.5, night ? '#fff4d6' : '#f1e3c0'); if (night) { const [p, r] = at(a, zz); emit.push(() => { glow(p, r, 28, '255,196,110', .5); glow(p, r, 6, '255,240,200', .8); }); lit.push(['lamp', p, r]); } }
    // 牆的紋路：木板（橫線）、圓木、灰泥
    function siding(at, a0, a1, z0, z1, col, kind) {
      rect(at, a0, a1, z0, z1, col);
      if (kind === 'plank') for (let zz = z0 + 4; zz < z1; zz += 3) rect(at, a0, a1, zz, zz + .6, sh(col, -.07));
      if (kind === 'log') for (let zz = z0; zz < z1; zz += 3.2) { rect(at, a0, a1, zz, zz + .8, sh(col, -.3)); rect(at, a0, a1, zz + 2.2, zz + 3, sh(col, .15)); }
      if (kind === 'stucco') for (let k = 0; k < (a1 - a0) * (z1 - z0) * .5; k++) { const [p, r] = at(a0 + hash(k, 11) * (a1 - a0), z0 + hash(11, k) * (z1 - z0)); P(p, r, sh(col, hash(k, 4) > .5 ? -.05 : .05)); }
    }
    // 人字屋頂：屋脊沿著 x，正面那片看得到（一排一排瓦）、東邊的山牆三角形
    function gable(X0, X1, Y0, Y1, wallH, ridgeH, col, wallCol, wallKind, o = {}) {
      const RO = o.ro || .3, RY = (Y0 + Y1) / 2, eave = wallH - 3; keepC++;
      // 山牆三角形（東邊）
      q([iso(X1, Y0 - RO * 0, wallH), iso(X1, Y1, wallH), iso(X1, RY, ridgeH)], sh(wallCol, -.12));
      if (wallKind === 'plank' || wallKind === 'log') for (let zz = wallH + 3; zz < ridgeH - 2; zz += 3) { const t = (zz - wallH) / (ridgeH - wallH), a0 = Y0 + t * (Y1 - Y0) / 2, a1 = Y1 - t * (Y1 - Y0) / 2; q([iso(X1, a0, zz), iso(X1, a1, zz), iso(X1, a1, zz + .6), iso(X1, a0, zz + .6)], sh(wallCol, -.2)); }
      if (o.gableWin) { const [a, b] = iso(X1, RY, wallH + (ridgeH - wallH) * .45); x.fillStyle = '#5e3c22'; x.fillRect(Math.round(a) - 2, Math.round(b) - 2, 4, 4); x.fillStyle = night ? '#ffd98a' : '#a8d4e8'; x.fillRect(Math.round(a) - 1, Math.round(b) - 1, 2, 2); }
      q([iso(X0 - RO, Y0 - RO, eave), iso(X1 + RO, Y0 - RO, eave), iso(X1 + RO, RY, ridgeH), iso(X0 - RO, RY, ridgeH)], sh(col, -.25));
      q([iso(X0 - RO, RY, ridgeH), iso(X1 + RO, RY, ridgeH), iso(X1 + RO, Y1 + RO, eave), iso(X0 - RO, Y1 + RO, eave)], col);
      roofs.push([iso(X0 - RO, Y0 - RO, eave), iso(X1 + RO, Y0 - RO, eave), iso(X1 + RO, RY, ridgeH + 2), iso(X0 - RO, RY, ridgeH + 2)], [iso(X0 - RO, RY, ridgeH + 2), iso(X1 + RO, RY, ridgeH + 2), iso(X1 + RO, Y1 + RO, eave), iso(X0 - RO, Y1 + RO, eave)]);
      // 瓦溝（平房的紅瓦）：順著坡往下，左邊一顆亮
      if (o.tile) for (let i = X0 - RO + .25; i < X1 + RO; i += .25) { q([iso(i, RY, ridgeH), iso(i + .04, RY, ridgeH), iso(i + .04, Y1 + RO, eave), iso(i, Y1 + RO, eave)], sh(col, -.16)); q([iso(i - .04, RY, ridgeH), iso(i, RY, ridgeH), iso(i, Y1 + RO, eave), iso(i - .04, Y1 + RO, eave)], sh(col, .12)); }
      const rows = o.rows || 6; for (let k = 1; k < rows; k++) { const t = k / rows, jj = RY + t * (Y1 + RO - RY), zz = ridgeH + t * (eave - ridgeH); q([iso(X0 - RO, jj, zz), iso(X1 + RO, jj, zz), iso(X1 + RO, jj + .08, zz - .7), iso(X0 - RO, jj + .08, zz - .7)], sh(col, -.18)); }
      for (let i = X0; i < X1 + RO; i += .5) for (let t = 0; t < 1; t += 1 / rows) { if (hash(i * 10 | 0, t * 10 | 0) > .82) { const [a, b] = iso(i, RY + (t + .5 / rows) * (Y1 + RO - RY), ridgeH + (t + .5 / rows) * (eave - ridgeH)); P(a, b, sh(col, .15), 2, 1); } }
      q([iso(X0 - RO, Y1 + RO, eave), iso(X1 + RO, Y1 + RO, eave), iso(X1 + RO, Y1 + RO, eave - 2), iso(X0 - RO, Y1 + RO, eave - 2)], sh(col, -.3));
      q([iso(X1 + RO, RY, ridgeH), iso(X1 + RO, Y1 + RO, eave), iso(X1 + RO, Y1 + RO, eave - 2), iso(X1 + RO, RY, ridgeH - 2)], sh(col, -.38));
      q([iso(X1 + RO, Y0 - RO, eave), iso(X1 + RO, RY, ridgeH), iso(X1 + RO, RY, ridgeH - 2), iso(X1 + RO, Y0 - RO, eave - 2)], sh(col, -.38));
      q([iso(X0 - RO, RY - .1, ridgeH + 1.5), iso(X1 + RO, RY - .1, ridgeH + 1.5), iso(X1 + RO, RY + .1, ridgeH), iso(X0 - RO, RY + .1, ridgeH)], sh(col, -.3));
      keepC--; if (snowy) NAT.slopeSnow(x, iso, X0 - RO, X1 + RO, RY, ridgeH, Y1 + RO, eave, NT);
    }
    // 曬衣繩：A、B 兩根柱子（posts = false 就不畫柱子，例如掛在陽台欄杆上），h 是繩子多高；衣服照 clothes 一件一件掛
    // clothes：[{ t: 'top'|'coat'|'bottom'|'skirt'|'dress'|'cape'|'towel', c: 色 }]；沒有就空著（跟島上平房的曬衣繩一樣）
    const CLOTHES = NT && (NT.weather === 'rain' || NT.weather === 'snow') ? [] : opt.clothes || [];   // 下雨、下雪天衣服收起來
    function hang(A, B, h, o = {}) {
      const L = (t, zz) => iso(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, zz), len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (o.posts !== false) [A, B].forEach(([i, j]) => { box(i - .06, j - .06, i + .06, j + .06, o.z0 || 0, h + 1, '#8a6a48'); box(i - .25, j - .04, i + .25, j + .04, h, h + 1, '#8a6a48'); });
      if (o.beam) q([iso(A[0], A[1] + .04, h + 1), iso(B[0], B[1] + .04, h + 1), iso(B[0], B[1] + .04, h + 2), iso(A[0], A[1] + .04, h + 2)], '#a8845a');   // 曬衣架上面一根橫樑（不然像兩根插在地上的棍子）
      const [p0, r0] = L(0, h), [p1, r1] = L(1, h); x.strokeStyle = '#e9e1cf'; x.lineWidth = .7; x.beginPath(); x.moveTo(p0, r0); x.lineTo(p1, r1); x.stroke();
      const list = CLOTHES.slice(0, o.max || 5), n = list.length; if (!n) return;
      const w = Math.min(.75, len / (n + .5)) / len, gap = (1 - n * w) / (n + 1);
      list.forEach((it, k) => { const t0 = gap + k * (w + gap), t1 = t0 + w, tm = (t0 + t1) / 2, c = it.c, R = (a, b, z0, z1, col) => q([L(a, z0), L(b, z0), L(b, z1), L(a, z1)], col);
        const sw = .18 * w / .75;
        if (it.t === 'bottom') { R(t0, t1, h - 2.2, h - .2, c); R(t0, tm - .02 * w / .2, h - 9, h - 2, c); R(tm + .02 * w / .2, t1, h - 9, h - 2, sh(c, -.08)); R(t0, t1, h - 1, h - .4, sh(c, -.25)); }
        else if (it.t === 'skirt') q([L(t0 + w * .15, h - .3), L(t1 - w * .15, h - .3), L(t1 + w * .08, h - 7), L(t0 - w * .08, h - 7)], c);
        else if (it.t === 'short') { R(t0 + w * .06, t1 - w * .06, h - 3.4, h - .2, c); R(t0 + w * .06, tm - .02 * w / .2, h - 4.6, h - 3.2, c); R(tm + .02 * w / .2, t1 - w * .06, h - 4.6, h - 3.2, sh(c, -.08)); R(t0 + w * .06, t1 - w * .06, h - 1, h - .3, sh(c, .25)); }   // 內褲、泳褲（2026-12-23）
        else if (it.t === 'swim') { R(t0 + w * .14, t0 + w * .3, h - 2, h - .2, c); R(t1 - w * .3, t1 - w * .14, h - 2, h - .2, c); q([L(t0 + w * .12, h - 1.8), L(t1 - w * .12, h - 1.8), L(t1 - w * .12, h - 6.4), L(tm + w * .14, h - 8), L(tm - w * .14, h - 8), L(t0 + w * .12, h - 6.4)], c); }   // 連身泳衣：兩條肩帶、沒有袖子
        else if (it.t === 'suit') { R(t0, t1, h - 8, h - .3, c); R(t0, tm - .03 * w / .2, h - 11, h - 7.8, c); R(tm + .03 * w / .2, t1, h - 11, h - 7.8, sh(c, -.08)); R(t0 - sw, t0, h - 5, h - .8, sh(c, -.06)); R(t1, t1 + sw, h - 5, h - .8, sh(c, -.12)); R(tm - w * .2, tm + w * .2, h - 6.6, h - 2.6, sh(c, .45)); R(tm - w * .05, tm + w * .05, h - 7.4, h - 1.2, sh(c, -.25)); }   // 肚子一塊淺色才不像在曬皮。連身睡衣、布偶裝：有袖子有褲管、前面一條拉鍊
        else if (it.t === 'towel') { R(t0, t1, h - 10, h - .2, c); R(t0, t1, h - 8, h - 7, '#ffffff'); }
        else { const long = it.t === 'dress' || it.t === 'cape' || it.t === 'coat', bottom = long ? (it.t === 'coat' ? h - 9 : h - 11) : h - 7;
          if (it.t === 'dress') q([L(t0 + w * .1, h - 3), L(t1 - w * .1, h - 3), L(t1 + w * .12, bottom), L(t0 - w * .12, bottom)], c);
          else R(t0, t1, bottom, h - .3, c);
          if (it.t !== 'cape') { R(t0 - sw, t0, h - 3.5, h - .3, sh(c, -.06)); R(t1, t1 + sw, h - 3.5, h - .3, sh(c, -.12)); }
          R(t0, t1, h - .8, h - .3, sh(c, .25)); R(tm - w * .12, tm + w * .12, h - 1.2, h - .3, sh(c, -.3)); }
        if (it.t !== 'short' && it.t !== 'swim') R(t1 - w * .12, t1, Math.min(h - 7, h - 2), h - .3, 'rgba(0,0,0,.08)');
        [t0 + w * .15, t1 - w * .15].forEach(t => { const [a, b] = L(t, h); P(a, b - 1, '#a8845a', 1, 2); }); });
    }
    function chimney(i0, j0, i1, j1, z0, z1, col = '#a0948a') { box(i0, j0, i1, j1, z0, z1, col); top(i0 + .05, j0 + .05, i1 - .05, j1 - .05, z1, '#4a4440');
      if (!night) [[0, 0], [2, -4], [5, -9]].forEach(([u, v], k) => { const [a, b] = iso((i0 + i1) / 2, (j0 + j1) / 2, z1 + 2); x.fillStyle = `rgba(255,255,255,${.7 - k * .2})`; x.fillRect(Math.round(a + u), Math.round(b + v - 3), 4 + k, 3); }); }

    // 過年（2026-12-24）：檔期內門口貼春聯、掛燈籠、擺金桔（畫法、位置在 xiaodao-newyear.js）；沒給 opt.cny（今天是過年第幾天）就一顆都不畫
    //   nyCv：晚上另外記一張「過年的東西畫了哪幾顆」，窗戶點亮的時候才不會蓋掉貼在窗前的燈籠、鞭炮；nyLit：燈籠點亮，最後才畫
    const nyOn = opt.cny != null && root.XiaodaoNewyear && opt.koi !== 'mask', nyLit = [], nyB = [W, H, -1, -1]; let nyCv = null, nyDay = null; if (nyOn && night) { nyCv = document.createElement('canvas'); nyCv.width = W; nyCv.height = H; }
    const nyC2 = nyCv && nyCv.getContext('2d', { willReadFrequently: true });
    const NY = nyOn ? root.XiaodaoNewyear.begin({ layer: !!opt.bang, day: opt.cny, lv, iso, hash, sh, night, snowy, man, wallY: { 1: 4.72, 2: 4.42, 3: 5.02, 4: 5.42 }[lv] || 5.22,
      P: (a, b, col, w = 1, h = 1) => { a = Math.round(a); b = Math.round(b); x.fillStyle = col; x.fillRect(a, b, w, h); if (nyC2 && x !== main && col[0] === '#') { nyC2.fillStyle = col; nyC2.fillRect(a, b, w, h); if (a < nyB[0]) nyB[0] = a; if (b < nyB[1]) nyB[1] = b; if (a + w > nyB[2]) nyB[2] = a + w; if (b + h > nyB[3]) nyB[3] = b + h; } },
      litLater: f => nyLit.push(f), glowLater: (a, b, r, col, al) => emit.push(() => glow(a, b, r, col, al)) }) : null;
    const ny = k => { if (NY) NY[k](); };
    // ---------- 五種房子 ----------
    if (lv === 1) {   // 帳篷：營火、曬衣繩、木箱當信箱
      tree(.9, 1.2, 'round', .8); tree(8.2, 1.1, 'pine'); bush(.8, 6.5, 2); bush(8.3, 4.4, 2);
      dirt(3.6, 7.6, 4.6, 7.7);
      // 曬衣繩（沿 y，在左邊）
      hang([.96, 3.1], [.96, 6.8], 16, { max: 4 });
      // 帳篷（2026-11-27 審稿轉 90 度）：屋脊沿 y，入口在前面（朝營火和小路，跟屋內的門同一面），門簾往兩邊綁起來
      const X0 = 2.5, X1 = 5.5, Y0 = .9, Y1 = 4.5, XC = (X0 + X1) / 2, RH = 22;
      // 帳篷後面的東西先畫（2026-11-27 第二輪：原本草叢和營釘畫在帳篷屋頂上）
      { const [a, b] = iso(3, .5); for (let k = 0; k < 5; k++) P(a + k - 2, b - 1 - (k % 2) * 2, '#6f9e48', 1, 2 + (k % 2) * 2); }
      const rope = (j0, a, b) => { const [p0, r0] = iso(XC, j0, RH), [p1, r1] = iso(a, b, 0); x.strokeStyle = '#e9e1cf'; x.lineWidth = .6; x.beginPath(); x.moveTo(p0, r0); x.lineTo(p1, r1); x.stroke(); box(a - .05, b - .05, a + .05, b + .05, 0, 2, '#5e3c22'); };
      rope(Y0, XC + 1.4, Y0 - .5);
      shadow(X0, Y0, X1, Y1, 1);
      // 東邊那片斜面（朝 +x，背光）＋縫線
      q([iso(XC, Y0 - .2, RH), iso(XC, Y1 + .2, RH), iso(X1 + .2, Y1 + .2, 0), iso(X1 + .2, Y0 - .2, 0)], '#c9b88f');
      for (let t = .2; t < 1; t += .2) { const jj = Y0 + (Y1 - Y0) * t; q([iso(XC, jj, RH), iso(XC, jj + .05, RH), iso(X1 + .2, jj + .05, 0), iso(X1 + .2, jj, 0)], '#b8a67d'); }
      if (snowy) NAT.faceSnow(x, iso(XC, Y1 + .2, RH), iso(XC, Y0 - .2, RH), iso(X1 + .2, Y0 - .2, 0), iso(X1 + .2, Y1 + .2, 0), NT, .3, false);   // 帳篷：雪積在脊上、滑到底邊
      // 前面的三角形（朝 +y，受光）
      q([iso(X0 - .2, Y1 + .2, 0), iso(X1 + .2, Y1 + .2, 0), iso(XC, Y1 + .2, RH)], '#e2d3ae');
      // 門口（裡面暗：帆布的暗色，不用黑）＋往兩邊綁起來的門簾
      q([iso(XC - .85, Y1 + .21, 0), iso(XC + .85, Y1 + .21, 0), iso(XC, Y1 + .21, 15)], night ? '#ffcf7a' : '#6b5a3e');
      if (!night) q([iso(XC - .45, Y1 + .21, 0), iso(XC + .45, Y1 + .21, 0), iso(XC, Y1 + .21, 8)], '#4f4230');
      [[-1, '#efe3c4'], [1, '#d8c9a4']].forEach(([sg, c]) => { q([iso(XC + sg * .85, Y1 + .22, 0), iso(XC + sg * .55, Y1 + .22, 0), iso(XC + sg * .1, Y1 + .22, 13.5), iso(XC + sg * .2, Y1 + .22, 15)], c);
        const [ta, tb] = iso(XC + sg * .6, Y1 + .22, 6); P(ta - 1, tb, '#8a5a36', 2, 1); });
      // 屋脊的竿子、前後的營繩和營釘
      q([iso(XC, Y0 - .1, RH + 1), iso(XC, Y1 + .3, RH + 1), iso(XC, Y1 + .3, RH), iso(XC, Y0 - .1, RH)], '#8a6a48');
      ny('wall'); ny('ground');
      rope(Y1 + .2, X1 + 1, Y1 + .5);   // 前面的營繩拉到右前方（原本經過營火，看起來像一條煙）
      ny('eave'); ny('yard'); ny('late');
      const [d0, d1] = iso(XC, Y1 + .2, 7); spot('door', [d0 - 10, d1 - 9, 20, 18]);
      doorFoot = { foot: iso(XC, Y1 + .25, 0), top: iso(XC, Y1 + .25, 12), w: 8, bl: iso(XC - .45, Y1 + .25, 0), br: iso(XC + .45, Y1 + .25, 0), tl: iso(XC - .08, Y1 + .25, 11), tr: iso(XC + .08, Y1 + .25, 11) };
      if (night) emit.push(() => { glow(d0, d1, 30, '255,200,130', .4); glow(d0, d1 - 12, 34, '255,200,130', .12); });
      // 營火（2026-11-27：原本一根直條像蠟燭）：大小不一的石頭圈、兩根交叉的柴、三顆寬的火（中間黃、兩邊橘、最外紅、上面尖）
      const FI = 5.4, FJ = 6, [fa, fb] = iso(FI, FJ);
      for (let k = 0; k < 9; k++) { const th = k / 9 * Math.PI * 2, [a, b] = iso(FI + Math.cos(th) * .55, FJ + Math.sin(th) * .55), big = hash(k, 3) > .5; P(a - 1, b - 1, '#8f8a82', big ? 3 : 2, 2); P(a - 1, b - 1, '#b5b0a6'); if (big) P(a + 1, b, '#76716a'); }
      box(FI - .4, FJ - .1, FI + .4, FJ + .1, 0, 1.6, '#6e4528', '#5e3c22'); box(FI - .1, FJ - .4, FI + .1, FJ + .4, 0, 1.6, '#8a5a36', '#6e4528');
      [[FI - .4, FJ], [FI, FJ - .4]].forEach(([i, j]) => { const [a, b] = iso(i, j, 1); P(a - 1, b - 1, '#c99a66', 2, 2); });
      const fl = s2 => { const R2 = (u, v, w, h, c) => P(fa + u * s2, fb + v * s2, c, w * s2, h * s2);
        R2(-3, -5, 6, 4, '#c4462e'); R2(-2, -7, 5, 5, '#e8873a'); R2(-1, -9, 3, 6, '#f6cd72'); R2(0, -11, 1, 2, '#f6cd72'); R2(-2, -9, 1, 2, '#e8873a'); R2(2, -8, 1, 2, '#e8873a'); R2(0, -7, 1, 3, '#fff0c4'); };
      fl(night ? 1.4 : 1); if (night) { emit.push(() => { glow(fa, fb - 6, 42, '255,150,70', .5); glow(fa, fb - 6, 12, '255,230,160', .9); }); lit.push(['fire', fa, fb]); }
      // 三個樹頭凳：頂面年輪（外圈亮、中間一顆深），側面直的樹皮紋
      [[4.2, 5.5], [6.3, 6.9], [4.5, 7.0]].forEach(([i, j]) => { box(i, j, i + .5, j + .4, 0, 4, '#7c5230', '#5e3c22'); top(i + .03, j + .03, i + .47, j + .37, 4, '#c99a66'); top(i + .12, j + .1, i + .38, j + .3, 4, '#b5875a');
        const [a, b] = iso(i + .25, j + .2, 4); P(a, b, '#8a5a36'); [.12, .3].forEach(t => q([iso(i + t, j + .4, .5), iso(i + t + .04, j + .4, .5), iso(i + t + .04, j + .4, 3.5), iso(i + t, j + .4, 3.5)], '#6e4528')); });
      catAt(4.6, 6.7, 0);
      // 木箱桌（放日記）、提燈
      box(7.2, 3.8, 8, 4.5, 0, 6, '#b08a5a'); [1.8, 3.6].forEach(zz => { q([iso(7.2, 4.5, zz), iso(8, 4.5, zz), iso(8, 4.5, zz + .5), iso(7.2, 4.5, zz + .5)], '#8a6a48'); q([iso(8, 3.8, zz), iso(8, 4.5, zz), iso(8, 4.5, zz + .5), iso(8, 3.8, zz + .5)], '#7c5230'); });
      diary(7.35, 3.9, 6);
      box(7.75, 4.0, 7.95, 4.2, 6, 9, night ? '#fff0c4' : '#d9a64a'); if (night) emit.push(() => { const [a, b] = iso(7.85, 4.1, 8); glow(a, b, 18, '255,210,130', .5); });
      mailbox(7.6, 6.9, 'crate');
      [[2.2, 7.3], [8.4, 7.3]].forEach(([i, j]) => { const [a, b] = iso(i, j); for (let k = 0; k < 5; k++) P(a + k - 2, b - 1 - (k % 2) * 2, '#6f9e48', 1, 2 + (k % 2) * 2); });
    }

    if (lv === 2) {   // 小木屋：圓木牆、綠色屋頂、石頭煙囪、門廊搖椅、柴堆、木柵欄
      tree(9.1, 1.2, 'pine'); tree(.8, 7.4, 'pine', .8); tree(.7, 5.6, 'pine', .9); bush(9.2, 6.6, 2);
      dirt(4.2, 5.2, 5.6, YD - .1);
      const X0 = 2, X1 = 7.4, Y0 = 1, Y1 = 4.4, WHh = 28, RH = 46;   // 2026-11-27：門加高到跟其他家一樣（原本 19 顆，大人要彎腰）
      shadow(X0, Y0, X1, Y1);
      siding(onY(Y1), X0, X1, 0, WHh, '#a8784a', 'log'); siding(onX(X1), Y0, Y1, 0, WHh, '#93683f', 'log');
      for (let zz = 1.6; zz < WHh; zz += 3.2) { const [a, b] = iso(X1, Y1, zz); P(a - 1, b - 1, '#c99a66', 3, 3); P(a, b, '#8a5a36'); }   // 圓木的頭
      win(onY(Y1), 2.6, 3.7, 12, 22, { shutter: '#8f4532', frame: '#e9dcc3' }); win(onX(X1), 2, 3.2, 12, 22, { frame: '#e9dcc3' });
      door(onY(Y1), 4.25, 5.15, 24, '#6e4528', false, '#c99a66'); wallLamp(onY(Y1), 5.6, 22); ny('wall');
      gable(X0, X1, Y0, Y1, WHh, RH, '#4f6b4a', '#93683f', 'log', { gableWin: true, ro: .4 });
      chimney(5.9, 1.6, 6.6, 2.3, 34, 54, '#9a958b');
      // 門廊：木頭地板、台階
      box(X0, Y1, X1, Y1 + 1.2, 0, 2.5, '#9a6a40'); for (let i = X0 + .2; i < X1; i += .45) q([iso(i, Y1, 2.5), iso(i + .03, Y1, 2.5), iso(i + .03, Y1 + 1.2, 2.5), iso(i, Y1 + 1.2, 2.5)], '#8a5a36');
      box(4.25, Y1 + 1.2, 5.15, Y1 + 1.6, 0, 1.2, '#8a6a48');
      // 搖椅（2026-11-27 第二輪：細線版像地板上的刮痕）：實心座面和椅背（舊紅，跟圓木牆、門廊地板拉開）、亮一點的坐墊、兩顆粗的弧形搖腳、底下一點影子
      { const I0 = 6.15, I1 = 6.65, J0 = 4.55, J1 = 5.35, Z = 2.5, C = '#8f4532';
        q([iso(I0 + .1, J1 + .05, Z), iso(I1 + .25, J1 + .05, Z), iso(I1 + .25, J1 + .35, Z), iso(I0 + .1, J1 + .35, Z)], 'rgba(30,40,30,.2)');
        [I0 + .02, I1 - .06].forEach(i => { for (let t = 0; t <= 16; t++) { const j = J0 + (J1 - J0) * t / 16, zz = Z + Math.pow((t - 8) / 8, 2) * 1.6, [a, b] = iso(i, j, zz); P(a, b - 1, '#5e3c22', 1, 2); } });
        [[I0 + .03, 4.75], [I1 - .07, 4.75], [I0 + .03, 5.1], [I1 - .07, 5.1]].forEach(([i, j]) => box(i, j, i + .05, j + .05, Z + .6, Z + 4, '#6e2f24'));
        box(I0, 4.65, I1, 5.25, Z + 4, Z + 5.2, C, '#74342a'); top(I0 + .05, 4.7, I1 - .05, 5.2, Z + 5.2, '#c99a66');
        box(I0, 4.58, I1, 4.72, Z + 5.2, Z + 14, C, '#74342a'); q([iso(I0, 4.72, Z + 13), iso(I1, 4.72, Z + 13), iso(I1, 4.72, Z + 14), iso(I0, 4.72, Z + 14)], '#a9584a'); }
      // 木桶當桌子，放日記
      box(2.4, 4.7, 3, 5.3, 2.5, 8, '#a8784a'); q([iso(2.4, 5.3, 4), iso(3, 5.3, 4), iso(3, 5.3, 4.6), iso(2.4, 5.3, 4.6)], '#6b6660'); q([iso(2.4, 5.3, 6.6), iso(3, 5.3, 6.6), iso(3, 5.3, 7.2), iso(2.4, 5.3, 7.2)], '#6b6660'); diary(2.5, 4.8, 8);
      // 柴堆（2026-11-27：原本是一個方盒子）：橫放的圓木堆成三層，前面看得到圓木的截面（年輪、外圈樹皮）
      [[8, 9.4, 0, 2.7], [8.2, 9.2, 2.7, 5.4], [8.4, 9, 5.4, 8.1]].forEach(([a0, a1, z0, z1]) => box(a0, 4.6, a1, 5.4, z0, z1, '#74492a', '#5e3c22'));
      [[8.15, 1.35], [8.5, 1.35], [8.85, 1.35], [9.2, 1.35], [8.35, 4.05], [8.7, 4.05], [9.05, 4.05], [8.55, 6.75], [8.9, 6.75]].forEach(([i, zz]) => { const [a, b] = iso(i, 5.4, zz); P(a - 1, b - 1, '#74492a', 4, 3); P(a - 1, b - 1, '#c99a66', 3, 2); P(a, b - 1, '#e0b884'); P(a, b, '#8a5a36'); });
      catAt(4.7, 5.8, 1.2); ny('ground'); ny('eave'); ny('yard'); ny('late');
      hang([7.2, 6.6], [9.4, 7.6], 15, { max: 3 });   // 柴堆前面拉一條
      mailbox(3.1, 7.9, 'wood');
      railFence(0, YD - .1, 4, YD - .1); railFence(5.4, YD - .1, YW - .1, YD - .1); railFence(YW - .1, 2, YW - .1, YD - .1);
    }

    if (lv === 3) {   // 平房（第一張樣張）
      stones(5.35, 6.65, 6.9, YD);
      const X0 = 2, X1 = 10, Y0 = 1, Y1 = 5, WHh = 30;
      shadow(X0, Y0, X1, Y1);
      siding(onY(Y1), X0, X1, 0, WHh, '#efe4cc', 'plank'); siding(onX(X1), Y0, Y1, 0, WHh, '#ddd0b4', 'plank');
      rect(onY(Y1), X0, X1, 0, 3, '#9a958b'); rect(onX(X1), Y0, Y1, 0, 3, '#86827a');
      win(onY(Y1), 2.7, 4.2, 12, 23, { shutter: '#7d9a8c', flowers: true }); win(onY(Y1), 7.8, 9.3, 12, 23, { shutter: '#7d9a8c', flowers: true }); win(onX(X1), 2.4, 3.6, 12, 23, { shutter: '#7d9a8c' });
      door(onY(Y1), 5.45, 6.55, 24); wallLamp(onY(Y1), 4.9, 23);
      rect(onY(Y1), 6.85, 7.35, 18, 22, '#5e3c22'); ny('wall');
      gable(X0, X1, Y0, Y1, WHh, 50, '#b0573f', '#ddd0b4', 'plank', { gableWin: true, rows: 6, tile: true });
      chimney(3.2, 2.2, 3.9, 2.9, 40, 56);
      box(4.3, Y1, 8.7, 6.2, 0, 3, '#b07f50'); for (let i = 4.5; i < 8.7; i += .45) q([iso(i, Y1, 3), iso(i + .03, Y1, 3), iso(i + .03, 6.2, 3), iso(i, 6.2, 3)], '#9a6a40');
      box(5.2, 6.2, 6.8, 6.8, 0, 1.6, '#c9bfae');
      const tz = smallTable(7.45, 5.3, 3); diary(7.6, 5.4, tz);
      box(2.3, Y1 + .1, 4.1, 5.9, 0, 3, '#7c5230'); flowers(2.45, 5.2, 3.95, 5.8, 14, 4);
      catAt(5.6, 6.5, 1.6); ny('ground'); ny('eave'); ny('yard'); ny('late');
      hang([11.1, 1.4], [11.1, 5.4], 16, { max: 5 });   // 東邊側院的曬衣繩（島上平房那條）
      if (NT) bush(9.6, 6, 3); tree(10.9, 7.2); bush(1.2, 6.2, 3); if (!NT) bush(9.6, 6, 3); bush(1.4, 8.3, 2);
      mailbox(3.6, 8.75, 'post');
      groundLamp(5.1, 7.6); groundLamp(6.9, 8.6);
      picket(0, YD - .1, 5.2, YD - .1); picket(6.8, YD - .1, YW - .1, YD - .1); picket(YW - .1, 3, YW - .1, YD - .1);
    }

    if (lv === 4) {   // 兩層樓：二樓陽台、門廊在陽台下面、路燈、樹籬、磚頭信箱
      stones(5.55, 6.85, 7, YD); tree(.9, 2.2, 'round', .9);   // 房子西邊的樹先畫（在房子後面）
      const X0 = 2, X1 = 10.4, Y0 = 1, Y1 = 5.4, F1 = 28, WHh = 56;
      shadow(X0, Y0, X1, Y1, 1.8);
      siding(onY(Y1), X0, X1, 0, WHh, '#eee7da', 'plank'); siding(onX(X1), Y0, Y1, 0, WHh, '#dcd3c3', 'plank');
      rect(onY(Y1), X0, X1, 0, 4, '#a6574a'); rect(onX(X1), Y0, Y1, 0, 4, '#8a483d');
      rect(onY(Y1), X0, X1, F1 - 1, F1 + 1, '#c9bfae'); rect(onX(X1), Y0, Y1, F1 - 1, F1 + 1, '#b9af9e');
      win(onY(Y1), 2.6, 4.1, 10, 22, { shutter: '#34476e' }); win(onY(Y1), 8.3, 9.8, 10, 22, { shutter: '#34476e' });
      win(onY(Y1), 2.6, 4.1, 36, 48, { shutter: '#34476e', flowers: true }); win(onY(Y1), 8.3, 9.8, 36, 48, { shutter: '#34476e', flowers: true });
      win(onX(X1), 2, 3.4, 10, 22, { shutter: '#34476e' }); win(onX(X1), 2, 3.4, 36, 48, { shutter: '#34476e' });
      door(onY(Y1), 5.65, 6.75, 24, '#8a5a36'); wallLamp(onY(Y1), 5.1, 22); wallLamp(onY(Y1), 7.3, 22);
      // 二樓的落地門（陽台）
      rect(onY(Y1), 5.4, 7, F1 + 2, F1 + 22, '#f8f4ea'); rect(onY(Y1), 5.55, 6.85, F1 + 2, F1 + 21, night ? '#ffd98a' : '#a8d4e8'); rect(onY(Y1), 6.17, 6.23, F1 + 2, F1 + 21, '#f8f4ea');
      if (night) lit.push([onY(Y1), 5.55, 6.85, F1 + 2, F1 + 21, true]);
      gable(X0, X1, Y0, Y1, WHh, 78, '#56606e', '#dcd3c3', 'plank', { gableWin: true, rows: 7 });
      // 門廊地板＋陽台（陽台下面就是門廊）。2026-11-27 審稿：畫的前後順序照遠近（小桌在柱子後面、花盆在欄杆後面）；
      // 陽台是一塊看得出來的米白平台＋白欄杆（每根直條、上面一條連續扶手、高約 110 公分），底下一條影子落在一樓牆上
      box(4.2, Y1, 8.2, 6.8, 0, 2.5, '#c9bfae'); box(5.6, 6.8, 6.8, 7.2, 0, 1.2, '#c9bfae');
      const tz = smallTable(4.5, 5.55, 2.5, '#7c5230'); diary(4.65, 5.65, tz);   // 小桌在門廊左邊，讓出大門
      q([iso(4.1, Y1, F1 - 1), iso(8.3, Y1, F1 - 1), iso(8.3, Y1, F1 - 5), iso(4.1, Y1, F1 - 5)], 'rgba(30,40,30,.18)');
      [[4.25, 6.55], [7.95, 6.55]].forEach(([a, b]) => box(a, b, a + .2, b + .2, 2.5, F1 - 1, '#f3efe6'));
      box(4.1, Y1, 8.3, 6.9, F1 - 1, F1 + 1, '#e2dccf'); q([iso(4.1, 6.9, F1 + .4), iso(8.3, 6.9, F1 + .4), iso(8.3, 6.9, F1 + 1), iso(4.1, 6.9, F1 + 1)], '#f6f1e6');
      roofs.push([iso(4.1, Y1, F1 + 1), iso(8.3, Y1, F1 + 1), iso(8.3, 6.9, F1 + 1), iso(4.1, 6.9, F1 + 1)]);
      // 陽台：欄杆前面掛一個花箱（第二輪：陶盆被欄杆擋住只露出一塊橘色）
      hang([5.2, 6.95], [8.15, 6.95], F1 + 13, { posts: false, max: 4 });   // 衣服晾在二樓陽台的欄杆上
      const RT = F1 + 13;
      for (let i = 4.2; i <= 8.2; i += .3) q([iso(i, 6.85, F1 + 1), iso(i + .06, 6.85, F1 + 1), iso(i + .06, 6.85, RT), iso(i, 6.85, RT)], '#f3efe6');
      for (let j = Y1 + .2; j <= 6.85; j += .3) q([iso(8.25, j, F1 + 1), iso(8.25, j + .06, F1 + 1), iso(8.25, j + .06, RT), iso(8.25, j, RT)], '#e2dccf');
      q([iso(4.1, 6.9, RT), iso(8.3, 6.9, RT), iso(8.3, 6.9, RT + 1.5), iso(4.1, 6.9, RT + 1.5)], '#f6f1e6'); q([iso(8.3, Y1, RT), iso(8.3, 6.9, RT), iso(8.3, 6.9, RT + 1.5), iso(8.3, Y1, RT + 1.5)], '#e2dccf');
      q([iso(4.1, 6.9, RT + 1.5), iso(8.3, 6.9, RT + 1.5), iso(8.3, 6.6, RT + 1.5), iso(4.1, 6.6, RT + 1.5)], '#ffffff');
      box(6.8, 6.95, 8.1, 7.15, RT - 3.5, RT + .5, '#9a6a40', '#7c5230'); q([iso(6.8, 7.15, RT - 1), iso(8.1, 7.15, RT - 1), iso(8.1, 7.15, RT - .4), iso(6.8, 7.15, RT - .4)], '#7c5230'); flowers(6.85, 6.97, 8.05, 7.13, 12, RT + .5);
      catAt(5.9, 7.0, 1.2); ny('ground'); ny('eave');
      hedge(0, 5.8, .6, YD - .5); hedge(10.9, 5.8, 12.2, 8.8);   // 左邊那道貼齊西邊，跟前面的樹籬接成 L 形
      tree(12, 2.4, 'round', 1.1);
      [[10.7, 9.25], [12, 9.25]].forEach(([a, b]) => box(a, b, a + .12, b + .4, 0, 3, '#4a4f53', '#3d4246')); box(10.6, 9.2, 12.2, 9.7, 3, 4, '#8a5a36'); [9.3, 9.5].forEach(j => q([iso(10.6, j, 4), iso(12.2, j, 4), iso(12.2, j + .04, 4), iso(10.6, j + .04, 4)], '#74492a'));   // 長椅（木條座面）
      lampPost(4.7, 9.2); ny('yard'); ny('late');
      mailbox(7.6, 10.1, 'pillar');
      hedge(0, YD - .5, 5.3, YD - .1); hedge(7.1, YD - .5, YW - .1, YD - .1); hedge(YW - .5, 3, YW - .1, YD - .5);
    }

    if (lv === 5) {   // 海景別墅：白色方塊、大落地窗、屋頂露台、泳池、躺椅、棕櫚樹
      // 木平台＋泳池
      top(1.6, 6, 11.2, 10.6, .6, '#b88553'); for (let i = 1.7; i < 11.2; i += .45) q([iso(i, 6, .6), iso(i + .03, 6, .6), iso(i + .03, 10.6, .6), iso(i, 10.6, .6)], '#9c6e42');
      q([iso(1.6, 10.6, .6), iso(11.2, 10.6, .6), iso(11.2, 10.6, 0), iso(1.6, 10.6, 0)], '#7c5230'); q([iso(11.2, 6, .6), iso(11.2, 10.6, .6), iso(11.2, 10.6, 0), iso(11.2, 6, 0)], '#6e4528');
      const PX0 = 2.4, PX1 = 9.4, PY0 = 6.8, PY1 = 9.8, pool = [iso(PX0, PY0, .6), iso(PX1, PY0, .6), iso(PX1, PY1, .6), iso(PX0, PY1, .6)];
      top(PX0 - .3, PY0 - .3, PX1 + .3, PY1 + .3, .7, '#ece7dc');
      x.save(); x.beginPath(); pool.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip();
      q(pool, night ? '#2fa6b8' : '#5fc6d6');
      q([iso(PX0, PY0, .6), iso(PX0, PY1, .6), iso(PX0, PY1, -12), iso(PX0, PY0, -12)], night ? '#4fb3c3' : '#8fd8e2');
      q([iso(PX0, PY0, .6), iso(PX1, PY0, .6), iso(PX1, PY0, -12), iso(PX0, PY0, -12)], night ? '#5cc0cf' : '#a3e0e8');
      for (let k = 0; k < 60; k++) { const [a, b] = iso(PX0 + hash(k, 21) * (PX1 - PX0), PY0 + hash(21, k) * (PY1 - PY0), .6); P(a, b, night ? '#7fe0ec' : '#c8f0f4', 3, 1); }
      if (NT && NT.season === 'spring') NAT.petals(P, (u, v) => iso(PX0 + (PX1 - PX0) * u, PY0 + (PY1 - PY0) * v, .6), 44);   // 花瓣
      x.restore();
      [[PX1 - .6, PY0 + .02]].forEach(([i, j]) => { [0, .3].forEach(d => box(i + d, j, i + d + .05, j + .05, -3, 6, '#c3c8c9')); for (let zz = 0; zz < 6; zz += 2) q([iso(i, j + .02, zz), iso(i + .35, j + .02, zz), iso(i + .35, j + .02, zz + .4), iso(i, j + .02, zz + .4)], '#c3c8c9'); });
      if (night) { emit.push(() => { const [a, b] = iso((PX0 + PX1) / 2, (PY0 + PY1) / 2, 0); glow(a, b, 70, '90,220,235', .35); }); lit.push(['pool', pool]); }
      // 房子：一樓長方塊、二樓往左縮一點；屋頂平的
      const X0 = 1.5, X1 = 10.5, Y0 = 1, Y1 = 5.2, F1 = 28, X2 = 7.2, Y2 = 4.6, F2 = 54;
      shadow(X0, Y0, X1, Y1, 1.6);
      siding(onY(Y1), X0, X1, 0, F1, '#f4f2ee', 'stucco'); siding(onX(X1), Y0, Y1, 0, F1, '#e2dfd8', 'stucco');
      win(onY(Y1), 2, 5.4, 3, 25, { big: true, frame: '#5a5f63' }); win(onY(Y1), 7.6, 10, 3, 25, { big: true, frame: '#5a5f63' });
      rect(onY(Y1), 5.7, 7.3, 0, F1, '#8a5a36'); for (let zz = 2; zz < F1; zz += 2.5) rect(onY(Y1), 5.7, 7.3, zz, zz + .4, '#7c5230');
      door(onY(Y1), 6.05, 6.95, 24, '#5e3c22', false); ny('ground'); ny('wall');
      win(onX(X1), 1.6, 4.4, 8, 22, { big: true, frame: '#5a5f63' });
      box(X0 - .15, Y0 - .15, X1 + .15, Y1 + .15, F1, F1 + 2, '#d6d1c7'); ny('eave'); ny('yard');
      // 二樓
      siding(onY(Y2), X0, X2, F1 + 2, F2, '#f4f2ee', 'stucco'); siding(onX(X2), Y0, Y2, F1 + 2, F2, '#e2dfd8', 'stucco');
      win(onY(Y2), 2, 6.8, 34, 48, { big: true, frame: '#5a5f63' }); win(onX(X2), 1.6, 4, 34, 48, { big: true, frame: '#5a5f63' });
      rect(onY(Y2), X0, 2.6, F1 + 2, F2, '#8a5a36'); for (let zz = F1 + 4; zz < F2; zz += 2.5) rect(onY(Y2), X0, 2.6, zz, zz + .4, '#7c5230');
      box(X0 - .15, Y0 - .15, X2 + .15, Y2 + .15, F2, F2 + 2, '#d6d1c7');
      roofs.push([iso(X0 - .15, Y0 - .15, F2 + 4), iso(X2 + .15, Y0 - .15, F2 + 4), iso(X2 + .15, Y2 + .15, F2 + 4), iso(X0 - .15, Y2 + .15, F2 + 4)]);
      // 屋頂（2026-11-27：原本一大片像水泥箱）：一圈女兒牆、裡面暗一點、太陽能板、一排花槽
      top(X0, Y0, X2, Y2, F2 + 2, '#cfc9be');
      [[X0 - .15, Y0 - .15, X2 + .15, Y0 + .05], [X0 - .15, Y2 - .05, X2 + .15, Y2 + .15], [X0 - .15, Y0 - .15, X0 + .05, Y2 + .15], [X2 - .05, Y0 - .15, X2 + .15, Y2 + .15]].forEach(([a, b, c, d]) => box(a, b, c, d, F2 + 2, F2 + 4, '#e9e4da'));
      for (let k = 0; k < 3; k++) { const i0 = 3 + k * 1.1; top(i0, 1.6, i0 + .9, 3.4, F2 + 3, '#41577f'); top(i0 + .05, 1.65, i0 + .85, 3.35, F2 + 3, '#576d95'); for (let t = 1.9; t < 3.3; t += .3) q([iso(i0, t, F2 + 3), iso(i0 + .9, t, F2 + 3), iso(i0 + .9, t + .04, F2 + 3), iso(i0, t + .04, F2 + 3)], '#41577f'); }
      box(X0 + .2, 3.8, 2.6, 4.3, F2 + 2, F2 + 4, '#8a6a48', '#74492a'); [2, 2.35].forEach(i => bush(i, 4.05, 2, '#5e8e44', F2 + 4));
      // 屋頂露台（一樓屋頂右邊）：玻璃欄杆、陽傘、躺椅
      for (let j = Y0; j <= Y1; j += .02) {}
      x.save(); x.globalAlpha = .45; q([iso(X2, Y1 + .1, F1 + 2), iso(X1 + .1, Y1 + .1, F1 + 2), iso(X1 + .1, Y1 + .1, F1 + 9), iso(X2, Y1 + .1, F1 + 9)], '#d6eef2'); q([iso(X1 + .1, Y0, F1 + 2), iso(X1 + .1, Y1 + .1, F1 + 2), iso(X1 + .1, Y1 + .1, F1 + 9), iso(X1 + .1, Y0, F1 + 9)], '#c3e2e8'); x.restore();
      q([iso(X2, Y1 + .1, F1 + 9), iso(X1 + .1, Y1 + .1, F1 + 9), iso(X1 + .1, Y1 + .1, F1 + 10), iso(X2, Y1 + .1, F1 + 10)], '#9aa3a8'); q([iso(X1 + .1, Y0, F1 + 9), iso(X1 + .1, Y1 + .1, F1 + 9), iso(X1 + .1, Y1 + .1, F1 + 10), iso(X1 + .1, Y0, F1 + 10)], '#8a9398');
      // 陽傘（2026-11-27：原本像三角旗）：從上往下看的扁橢圓、紅白八片、下半圈暗一點、下緣一顆暗邊、頂上一顆傘尖
      box(9.85, 2.75, 9.95, 2.85, F1 + 2, F1 + 20, '#efe9dc');
      // 第三輪：1 倍下像一團紅色，加白色傘骨（八根）、左上亮一階、右下暗紅一階
      { const [a, b] = iso(9.9, 2.8, F1 + 20); for (let v = -5; v <= 5; v++) for (let u = -10; u <= 10; u++) { const e = (u * u) / 100 + (v * v) / 25; if (e > 1) continue;
          const t = (Math.atan2(v * 2, u) + Math.PI) / (Math.PI / 4), sec = Math.floor(t) % 2, r = Math.hypot(u, v * 2), rib = Math.abs(t - Math.round(t)) * r * Math.PI / 4 < .55 && r > 1.5;
          let c = rib ? '#fbf8f1' : sec ? '#b33a2f' : '#f3efe6';
          if (u + v * 2 < -5 && !rib) c = sh(c, .1); if (v > 0) c = sh(c, rib ? -.08 : -.1); if (e > .7 && u + v * 2 > 4) c = sec && !rib ? '#8f2c24' : sh(c, -.18); P(a + u, b + v, c); }
        P(a, b - 1, '#8a5a36', 1, 2); }
      // 屋頂露台的兩張躺椅（直放、靠背斜起、上面一條藍白毛巾）
      [9.25, 9.95].forEach((i, n) => { box(i, 3.4, i + .6, 4.9, F1 + 2, F1 + 3.6, '#d6d1c7', '#bdb6aa'); top(i + .04, 3.45, i + .56, 4.85, F1 + 3.6, '#f3efe6');
        q([iso(i, 3.45, F1 + 3.6), iso(i + .6, 3.45, F1 + 3.6), iso(i + .6, 2.95, F1 + 9), iso(i, 2.95, F1 + 9)], '#ece7dc'); q([iso(i + .6, 2.95, F1 + 9), iso(i + .6, 3.45, F1 + 3.6), iso(i + .6, 3.45, F1 + 2.6), iso(i + .6, 2.95, F1 + 8)], '#cfc9be');
        if (!n) for (let t = 3.7; t < 4.8; t += .3) top(i + .1, t, i + .5, t + .15, F1 + 3.7, '#5fc6d6'); });
      hang([7.6, 1.6], [10, 1.6], F1 + 12, { z0: F1 + 2, max: 4, beam: true });   // 屋頂露台的曬衣架
      // 泳池邊的躺椅（2026-11-27：原本 1 × .6 格只有真的一半）：直放 1.8 格長，兩張並排，靠背在北邊（靠房子那頭），一張鋪海灘巾
      [9.9, 10.55].forEach((i, n) => { [[i + .05, 6.6], [i + .5, 6.6], [i + .05, 8.2], [i + .5, 8.2]].forEach(([a, b]) => box(a, b, a + .05, b + .05, .6, 2.4, '#bdb6aa'));
        box(i, 6.55, i + .6, 8.35, 2.4, 3.6, '#f3efe6', '#d6d1c7');
        q([iso(i, 7.1, 3.6), iso(i + .6, 7.1, 3.6), iso(i + .6, 6.55, 9), iso(i, 6.55, 9)], '#ece7dc'); q([iso(i + .6, 6.55, 9), iso(i + .6, 7.1, 3.6), iso(i + .6, 7.1, 2.6), iso(i + .6, 6.55, 8)], '#cfc9be');
        if (!n) for (let t = 7.25; t < 8.3; t += .28) top(i + .08, t, i + .52, t + .14, 3.7, '#5fc6d6'); });
      { const tz = smallTable(10.1, 8.7, .6, '#d6d1c7'); diary(10.2, 8.75, tz); }
      tree(12.6, 3.4, 'palm', 1.2); tree(.9, 11, 'palm'); tree(12.8, 10.6, 'palm', .9); bush(.9, 6.6, 3); bush(1, 8.6, 2);
      stonesX(11.4, YW, 10.9, 11.7, '#e2ded5'); stones(11.5, 12.3, 6.2, 10.9, '#e2ded5');
      groundLamp(11.1, 9.4); groundLamp(12.6, 9.4); groundLamp(2, 10.9); groundLamp(8.6, 10.9);
      mailbox(12.6, 11.8, 'modern');
      ny('late');
      box(0, YD - .35, 11.4, YD - .05, 0, 5, '#f4f2ee', '#e2dfd8'); box(YW - .35, 2, YW - .05, 10.8, 0, 5, '#f4f2ee', '#e2dfd8');
    }

    const MANSION = () => {
      const YW = 14;   // 主屋那一塊院子的寬（柒整個院子比較寬，主屋還是照 14 格畫）
      // 木平台＋泳池
      top(1.6, 6, 11.2, 10.6, .6, '#b88553'); for (let i = 1.7; i < 11.2; i += .45) q([iso(i, 6, .6), iso(i + .03, 6, .6), iso(i + .03, 10.6, .6), iso(i, 10.6, .6)], '#9c6e42');
      q([iso(1.6, 10.6, .6), iso(11.2, 10.6, .6), iso(11.2, 10.6, 0), iso(1.6, 10.6, 0)], '#7c5230'); q([iso(11.2, 6, .6), iso(11.2, 10.6, .6), iso(11.2, 10.6, 0), iso(11.2, 6, 0)], '#6e4528');
      const PX0 = 2.4, PX1 = 9.4, PY0 = 6.8, PY1 = 9.8, pool = [iso(PX0, PY0, .6), iso(PX1, PY0, .6), iso(PX1, PY1, .6), iso(PX0, PY1, .6)];
      top(PX0 - .3, PY0 - .3, PX1 + .3, PY1 + .3, .7, '#ece7dc');
      x.save(); x.beginPath(); pool.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip();
      q(pool, night ? '#2fa6b8' : '#5fc6d6');
      q([iso(PX0, PY0, .6), iso(PX0, PY1, .6), iso(PX0, PY1, -12), iso(PX0, PY0, -12)], night ? '#4fb3c3' : '#8fd8e2');
      q([iso(PX0, PY0, .6), iso(PX1, PY0, .6), iso(PX1, PY0, -12), iso(PX0, PY0, -12)], night ? '#5cc0cf' : '#a3e0e8');
      for (let k = 0; k < 60; k++) { const [a, b] = iso(PX0 + hash(k, 21) * (PX1 - PX0), PY0 + hash(21, k) * (PY1 - PY0), .6); P(a, b, night ? '#7fe0ec' : '#c8f0f4', 3, 1); }
      if (NT && NT.season === 'spring') NAT.petals(P, (u, v) => iso(PX0 + (PX1 - PX0) * u, PY0 + (PY1 - PY0) * v, .6), 44);   // 花瓣
      x.restore();
      // ===== 主屋（陸、柒共用；2026-12-07 審稿第一輪重畫）=====
      // 跟島上的圖同一個樣子：一樓整塊，西半邊是低棟（屋頂花園、太陽能板、曬衣架），東半邊是高棟（二、三樓）；高棟南緣跟一樓對齊；
      // 三樓往內縮一圈，二樓屋頂露出一圈白邊＋玻璃欄杆；電梯（屋內 [9, 6]）2026-12-11 起在露台中間，頂樓只露出機房（以前貼在東面的玻璃電梯井拿掉）
      const X0 = 1.5, X1 = 12, Y0 = 1, Y1 = 5.2, F1 = 28, XT = 6, F2 = 54, F3 = 80, IN = .3;   // 2026-12-11 頂樓露台 13×12 → 20×12：高棟（連一樓）往東加寬 1.5 格（原本 X1 = 10.5），電梯變成在露台中間
      const litFn = f => { const d = DXI; lit.push(['fn', () => { const s0 = DXI; DXI = d; f(); DXI = s0; }]); };   // 晚上調暗以後才畫的亮東西（記住當時的 DXI）
      const STUC = '#f4f2ee', STUC2 = '#e2dfd8', WOOD = '#8a5a36', SLABC = '#d6d1c7';
      shadow(X0, Y0, X1, Y1, 2.8);
      // 一樓
      siding(onY(Y1), X0, X1, 0, F1, STUC, 'stucco'); siding(onX(X1), Y0, Y1, 0, F1, STUC2, 'stucco');
      win(onY(Y1), 1.9, 3.9, 3, 25, { big: true, frame: '#5a5f63' });
      rect(onY(Y1), 4.15, 5.75, 0, F1, WOOD); for (let zz = 2; zz < F1; zz += 2.5) rect(onY(Y1), 4.15, 5.75, zz, zz + .4, '#7c5230');
      door(onY(Y1), 4.5, 5.4, 24, '#5e3c22', false); ny('ground'); ny('wall');
      win(onY(Y1), 6.3, 11.6, 3, 25, { big: true, frame: '#5a5f63' });
      win(onX(X1), 1.2, 2.05, 8, 22, { big: true, frame: '#5a5f63' }); win(onX(X1), 2.6, 4.4, 8, 22, { big: true, frame: '#5a5f63' });   // 東面：以前電梯井的位置補一扇窗
      box(X0 - .15, Y0 - .15, X1 + .15, Y1 + .15, F1, F1 + 2, SLABC); ny('eave'); ny('yard');
      roofs.push([iso(X0 - .15, Y0 - .15, F1 + 4), iso(XT, Y0 - .15, F1 + 4), iso(XT, Y1 + .15, F1 + 4), iso(X0 - .15, Y1 + .15, F1 + 4)]);
      // 低棟屋頂：曬衣架（晾你的衣服）、屋頂花園、太陽能板，前緣一道玻璃欄杆
      hang([1.9, 1.5], [3.7, 1.5], F1 + 12, { z0: F1 + 2, max: 4, beam: true });
      box(1.9, 2.8, 3.7, 4.8, F1 + 2, F1 + 3.6, '#8a6a48', '#74492a'); top(1.95, 2.85, 3.65, 4.75, F1 + 3.6, '#7c5a3c');
      for (let k = 0; k < 26; k++) { const [a, b] = iso(2 + hash(k, 61) * 1.6, 2.9 + hash(61, k) * 1.8, F1 + 3.6); P(a - 1, b - 2, k % 3 ? '#5e8e44' : '#7fae58', 3, 2); if (k % 5 === 0) P(a, b - 3, k % 2 ? '#e46a5c' : '#f2c14e', 2, 1); }
      [[4.0, 1.4], [5.0, 1.4], [4.0, 2.9], [5.0, 2.9]].forEach(([i, j]) => { q([iso(i, j, F1 + 7), iso(i + .85, j, F1 + 7), iso(i + .85, j + 1.15, F1 + 2.5), iso(i, j + 1.15, F1 + 2.5)], '#3d5a73');
        for (let t = 0; t <= 3; t++) q([iso(i + t * .28, j, F1 + 7), iso(i + t * .28 + .03, j, F1 + 7), iso(i + t * .28 + .03, j + 1.15, F1 + 2.5), iso(i + t * .28, j + 1.15, F1 + 2.5)], '#5d7d96');
        q([iso(i, j + 1.15, F1 + 2.5), iso(i + .85, j + 1.15, F1 + 2.5), iso(i + .85, j + 1.15, F1 + 2), iso(i, j + 1.15, F1 + 2)], '#7f868b'); });
      x.save(); x.globalAlpha = .45; q([iso(X0, Y1 + .1, F1 + 2), iso(XT, Y1 + .1, F1 + 2), iso(XT, Y1 + .1, F1 + 8), iso(X0, Y1 + .1, F1 + 8)], '#d6eef2'); x.restore();
      q([iso(X0, Y1 + .1, F1 + 8), iso(XT, Y1 + .1, F1 + 8), iso(XT, Y1 + .1, F1 + 9), iso(X0, Y1 + .1, F1 + 9)], '#9aa3a8');
      // 二樓（高棟：XT～X1，南緣跟一樓對齊）
      siding(onY(Y1), XT, X1, F1 + 2, F2, STUC, 'stucco'); siding(onX(X1), Y0, Y1, F1 + 2, F2, STUC2, 'stucco');
      rect(onY(Y1), XT, XT + .7, F1 + 2, F2, WOOD); for (let zz = F1 + 4; zz < F2; zz += 2.5) rect(onY(Y1), XT, XT + .7, zz, zz + .4, '#7c5230');
      win(onY(Y1), XT + 1, X1 - .35, 34, 49, { big: true, frame: '#5a5f63' }); win(onX(X1), 1.2, 2.05, 34, 49, { big: true, frame: '#5a5f63' }); win(onX(X1), 2.6, 4.4, 34, 49, { big: true, frame: '#5a5f63' });
      box(XT - .15, Y0 - .15, X1 + .15, Y1 + .15, F2, F2 + 2, SLABC);
      roofs.push([iso(XT - .15, Y0 - .15, F2 + 4), iso(X1 + .15, Y0 - .15, F2 + 4), iso(X1 + .15, Y1 + .15, F2 + 4), iso(XT - .15, Y1 + .15, F2 + 4)]);
      // 三樓（往內縮 IN）：二樓屋頂露出一圈
      const A0 = XT + IN, A1 = X1 - IN, B0 = Y0 + IN, B1 = Y1 - IN;
      siding(onY(B1), A0, A1, F2 + 2, F3, STUC, 'stucco'); siding(onX(A1), B0, B1, F2 + 2, F3, STUC2, 'stucco');
      rect(onY(B1), A0, A0 + .6, F2 + 2, F3, WOOD); for (let zz = F2 + 4; zz < F3; zz += 2.5) rect(onY(B1), A0, A0 + .6, zz, zz + .4, '#7c5230');
      win(onY(B1), A0 + .9, A1 - .3, F2 + 6, F2 + 22, { big: true, frame: '#5a5f63' }); win(onX(A1), 1.45, 2.05, F2 + 6, F2 + 22, { big: true, frame: '#5a5f63' }); win(onX(A1), 2.6, 4.1, F2 + 6, F2 + 22, { big: true, frame: '#5a5f63' });
      // 二樓屋頂那一圈的玻璃欄杆（前緣、東緣）
      x.save(); x.globalAlpha = .42; q([iso(XT, Y1 + .1, F2 + 2), iso(X1 + .1, Y1 + .1, F2 + 2), iso(X1 + .1, Y1 + .1, F2 + 7), iso(XT, Y1 + .1, F2 + 7)], '#d6eef2'); q([iso(X1 + .1, Y0, F2 + 2), iso(X1 + .1, Y1 + .1, F2 + 2), iso(X1 + .1, Y1 + .1, F2 + 7), iso(X1 + .1, Y0, F2 + 7)], '#c3e2e8'); x.restore();
      q([iso(XT, Y1 + .1, F2 + 7), iso(X1 + .1, Y1 + .1, F2 + 7), iso(X1 + .1, Y1 + .1, F2 + 8), iso(XT, Y1 + .1, F2 + 8)], '#9aa3a8'); q([iso(X1 + .1, Y0, F2 + 7), iso(X1 + .1, Y1 + .1, F2 + 7), iso(X1 + .1, Y1 + .1, F2 + 8), iso(X1 + .1, Y0, F2 + 8)], '#8a9398');
      box(A0 - .12, B0 - .12, A1 + .12, B1 + .12, F3, F3 + 2.5, SLABC);   // 三樓的女兒牆
      roofs.push([iso(A0 - .12, B0 - .12, F3 + 4), iso(A1 + .12, B0 - .12, F3 + 4), iso(A1 + .12, B1 + .12, F3 + 4), iso(A0 - .12, B1 + .12, F3 + 4)]);
      // 頂樓露台（20 × 12 格，2026-12-11 從 13 × 12 放大：一格 = 寬 (A1−A0)/20、深 (B1−B0)/12）：柚木地板、往下凹的泳池 [1, 1, 9, 4]、躺椅、陽傘（在木地板上）、橄欖樹；
      // 東邊多出來那段（套房＋衣帽間上面）：躺椅兩張、L 型沙發＋火盆桌、檸檬樹
      const CI = (A1 - A0) / 20, CJ = (B1 - B0) / 12, ci = n => A0 + n * CI, cj = n => B0 + n * CJ, RZ = F3 + 2;
      top(A0, B0, A1, B1, RZ, '#8a5a34'); for (let i = A0 + .25; i < A1; i += .28) q([iso(i, B0, RZ), iso(i + .03, B0, RZ), iso(i + .03, B1, RZ), iso(i, B1, RZ)], '#74492a');
      { const P0 = ci(1), P1 = ci(10), Q0 = cj(1), Q1 = cj(5), D = 2.5, pool = [iso(P0, Q0, RZ - D), iso(P1, Q0, RZ - D), iso(P1, Q1, RZ - D), iso(P0, Q1, RZ - D)];
        top(P0 - .1, Q0 - .1, P1 + .1, Q1 + .1, RZ + .1, '#f3efe6'); q(pool, night ? '#2fa6b8' : '#5fc6d6');
        for (let k = 0; k < 22; k++) { const [a, b] = iso(P0 + .1 + hash(k, 31) * (P1 - P0 - .2), Q0 + .2 + hash(31, k) * (Q1 - Q0 - .3), RZ - D); P(a, b, night ? '#7fe0ec' : '#c8f0f4', 2, 1); }
        q([iso(P0, Q0, RZ + .1), iso(P1, Q0, RZ + .1), iso(P1, Q0, RZ - D), iso(P0, Q0, RZ - D)], '#2f7d8c'); q([iso(P0, Q0, RZ + .1), iso(P0, Q1, RZ + .1), iso(P0, Q1, RZ - D), iso(P0, Q0, RZ - D)], '#256a78');   // 池壁（北、西）
        const lamps = [.25, .5, .75].map(t => P0 + (P1 - P0) * t); lamps.forEach(i => { const [a, b] = iso(i, Q0, RZ - 1.2); P(a - 1, b, '#e2f6f8', 2, 1); });
        if (night) { emit.push(() => { const [a, b] = iso((P0 + P1) / 2, (Q0 + Q1) / 2, RZ - D); glow(a, b, 22, '90,220,235', .32); }); lit.push(['pool', pool]); litFn(() => lamps.forEach(i => { const [a, b] = iso(i, Q0, RZ - 1.2); P(a - 1, b, '#f2fcff', 2, 1); })); } }
      [ci(1.3), ci(3.6)].forEach((i, n) => { const j0 = cj(6.5), j1 = cj(10.5), w = CI * 1.6; box(i, j0, i + w, j1, RZ, RZ + 1.4, '#d6d1c7', '#bdb6aa'); top(i + .03, j0 + .04, i + w - .03, j1 - .04, RZ + 1.4, '#f3efe6');
        q([iso(i, j0 + .05, RZ + 1.4), iso(i + w, j0 + .05, RZ + 1.4), iso(i + w, j0 - .25, RZ + 5), iso(i, j0 - .25, RZ + 5)], '#ece7dc'); for (let t = j0 + .3; t < j1 - .05; t += .25) top(i + .08, t, i + w - .08, t + .12, RZ + 1.5, n ? '#5fc6d6' : '#6d8fb0'); });
      { const ui = ci(6.6), uj = cj(9.3); box(ui, uj, ui + .06, uj + .06, RZ, RZ + 14, '#efe9dc'); const [a, b] = iso(ui + .03, uj + .03, RZ + 14);   // 陽傘：在木地板上（不在水上）
        for (let v = -4; v <= 4; v++) for (let u = -8; u <= 8; u++) { const e = (u * u) / 64 + (v * v) / 16; if (e > 1) continue; const t = Math.floor((Math.atan2(v * 2, u) + Math.PI) / (Math.PI / 4)) % 2; let c = t ? '#2f8fa8' : '#f3efe6'; if (v > 0) c = sh(c, -.1); P(a + u, b + v, c); } P(a, b - 1, '#8a5a36', 1, 2); }
      [[11.4, 10.2, 0], [18.6, 1.4, 1]].forEach(([n, m, lemon]) => { const i = ci(n), j = cj(m); box(i - .18, j - .18, i + .18, j + .18, RZ, RZ + 3, '#9a6a40', '#7c5230'); const [a, b] = iso(i, j, RZ + 3); for (let v = -6; v <= 0; v++) for (let u = -4; u <= 4; u++) if (u * u / 16 + (v + 3) * (v + 3) / 9 <= 1) P(a + u, b - 3 + v, u + v < -4 ? '#9cb96f' : u > 1 ? '#4f6a34' : '#6f8a4a'); if (lemon) [[-2, -6], [1, -4], [-1, -2], [2, -7]].forEach(([u, v]) => P(a + u, b + v, '#f2d23e', 1, 1)); });   // 橄欖樹、檸檬樹（東北角）
      // 女兒牆上的燈串：白天一顆顆小燈泡，晚上亮
      const bulbs = []; for (let i = A0 + .2; i < A1; i += .32) bulbs.push(iso(i, B1 + .12, F3 + 2.6)); for (let j = B0 + .2; j < B1; j += .32) bulbs.push(iso(A1 + .12, j, F3 + 2.6));
      bulbs.forEach(([a, b]) => P(a, b, '#e8e2d2'));
      if (night) { emit.push(() => bulbs.forEach(([a, b], k) => { if (k % 2 === 0) glow(a + .5, b + .5, 6, '255,214,140', .45); })); litFn(() => bulbs.forEach(([a, b]) => P(a, b, '#fff1c0'))); }
      // 東邊多出來的露台（2026-12-11）：躺椅兩張（北邊）、L 型戶外沙發＋火盆桌（中間偏南）
      [ci(12.4), ci(14.6)].forEach(i => { const j0 = cj(1.2), j1 = cj(5.2), w = CI * 1.6; box(i, j0, i + w, j1, RZ, RZ + 1.4, '#d6d1c7', '#bdb6aa'); top(i + .03, j0 + .04, i + w - .03, j1 - .04, RZ + 1.4, '#f3efe6');
        q([iso(i, j0 + .05, RZ + 1.4), iso(i + w, j0 + .05, RZ + 1.4), iso(i + w, j0 - .25, RZ + 5), iso(i, j0 - .25, RZ + 5)], '#ece7dc'); for (let t = j0 + .3; t < j1 - .05; t += .25) top(i + .08, t, i + w - .08, t + .12, RZ + 1.5, '#6d8fb0'); });
      { const s0 = ci(13), s1 = ci(18.6), t0 = cj(6.4), t1 = cj(11), C1 = '#5a5f63', C2 = '#4a4f53', CU = '#efe9dc';
        box(s0, t0, s1, t0 + .28, RZ, RZ + 3.4, C1, C2); box(s0, t0 + .28, s0 + .28, t1, RZ, RZ + 3.4, C1, C2);   // 靠背（北、西）
        box(s0 + .28, t0 + .28, s1, t0 + .62, RZ, RZ + 1.9, CU, '#dcd6ca'); box(s0 + .28, t0 + .62, s0 + .62, t1, RZ, RZ + 1.9, CU, '#dcd6ca');   // 坐墊
        [[s0 + .6, t0 + .2], [s0 + 1.3, t0 + .2], [s0 + .2, t0 + 1]].forEach(([i, j], k) => top(i, j, i + .35, j + .18, RZ + 2.2, k === 1 ? '#6d8fb0' : '#5fc6d6'));   // 抱枕
        const fi = ci(16), fj = cj(9.3); box(fi - .38, fj - .3, fi + .38, fj + .3, RZ, RZ + 2.6, '#8a5a36', '#6e4528'); top(fi - .26, fj - .18, fi + .26, fj + .18, RZ + 2.65, '#2a2622');   // 火盆桌
        const fire = () => { const [a, b] = iso(fi, fj, RZ + 2.7); P(a - 2, b - 2, night ? '#ffb060' : '#f08a2c', 4, 2); P(a - 1, b - 4, night ? '#ffd98a' : '#f6c24e', 2, 2); P(a, b - 5, '#fff0a0', 1, 1); };
        fire(); if (night) { emit.push(() => { const [a, b] = iso(fi, fj, RZ + 4); glow(a, b, 18, '255,150,70', .45); }); litFn(fire); } }
      // 電梯（屋內 [9, 6]）：露台放大以後在露台中間，頂樓只露出機房（以前貼在東面外牆的玻璃電梯井拿掉了）
      { const E0 = ci(9), E1 = ci(11), J0 = cj(6), J1 = cj(10), TOP = F3 + 13;   // 跟屋內的電梯格子 [9, 6, 2, 4] 對齊
        box(E0, J0, E1, J1, F3 + 2, TOP, '#e9e4da', '#d6d1c7'); top(E0 - .06, J0 - .06, E1 + .06, J1 + .06, TOP + .6, '#cfc9be');
        rect(onY(J1), E0 + .15, E0 + .55, F3 + 2, F3 + 10, '#8e9396'); rect(onY(J1), E0 + .6, E0 + .66, F3 + 5, F3 + 6.5, night ? '#ffd98a' : '#f6cd72');   // 電梯門＋按鈕
        roofs.push([iso(E0 - .06, J0 - .06, TOP + 1), iso(E1 + .06, J0 - .06, TOP + 1), iso(E1 + .06, J1 + .06, TOP + 1), iso(E0 - .06, J1 + .06, TOP + 1)]);
        if (night) emit.push(() => { const [a, b] = iso(E0 + .4, J1, F3 + 6); glow(a, b, 10, '255,220,150', .4); }); }
      // 泳池邊的躺椅（2026-11-27：原本 1 × .6 格只有真的一半）：直放 1.8 格長，兩張並排，靠背在北邊（靠房子那頭），一張鋪海灘巾
      [9.9, 10.55].forEach((i, n) => { [[i + .05, 6.6], [i + .5, 6.6], [i + .05, 8.2], [i + .5, 8.2]].forEach(([a, b]) => box(a, b, a + .05, b + .05, .6, 2.4, '#bdb6aa'));
        box(i, 6.55, i + .6, 8.35, 2.4, 3.6, '#f3efe6', '#d6d1c7');
        q([iso(i, 7.1, 3.6), iso(i + .6, 7.1, 3.6), iso(i + .6, 6.55, 9), iso(i, 6.55, 9)], '#ece7dc'); q([iso(i + .6, 6.55, 9), iso(i + .6, 7.1, 3.6), iso(i + .6, 7.1, 2.6), iso(i + .6, 6.55, 8)], '#cfc9be');
        if (!n) for (let t = 7.25; t < 8.3; t += .28) top(i + .08, t, i + .52, t + .14, 3.7, '#5fc6d6'); });
      { const tz = smallTable(10.1, 8.7, .6, '#d6d1c7'); diary(10.2, 8.75, tz); }
      tree(13.1, 3.2, 'palm', 1.1); if (!DXI) tree(.9, 11.1, 'palm'); tree(12.8, 10.6, 'palm', .9); bush(.9, 6.6, 3); bush(1, 8.6, 2);   // 柒沒有第二棵椰子樹（第一段審稿：挪到 4.4 會長在泳池西北角的水上，拿掉）
      stonesX(11.4, YW, 10.9, 11.7, '#e2ded5'); stones(11.5, 12.3, 6.2, 10.9, '#e2ded5');
      groundLamp(11.1, 9.4); groundLamp(12.6, 9.4); groundLamp(2, 10.9); groundLamp(8.6, 10.9);
      mailbox(12.6, 11.8, 'modern');
      ny('late');
      box(0, YD - .35, 11.4, YD - .05, 0, 5, '#f4f2ee', '#e2dfd8'); box(YW - .35, 2, YW - .05, 10.8, 0, 5, '#f4f2ee', '#e2dfd8');
      if (lv >= 8) { box(-.12, YD - .42, .14, YD + .02, 0, 6.2, '#e2dfd8', '#cfcac0'); }   // 捌：白色矮牆（海堤）西端一根矮柱收尾

    };
    if (lv === 6) MANSION();
    let houseMask = null, dayPix = null;   // 柒：主屋蓋住庭園的那些顆（庭園晚上的亮光要擦掉）；dayPix：調暗前的白天畫面（障子的光只亮在白天看得到障子的那幾顆）
    if (lv >= 7) {
      // ===== 柒：主屋西邊的和風庭園（i 0～5.3；2026-12-07 審稿第一輪重畫，跟島上的圖同一個配置）=====
      // 北邊（後面）茶室＋有屋頂的走廊接到主屋；茶室南邊緣側前面是枯山水；西邊錦鯉池（中間最窄的地方一座平平的朱色小橋）；四つ目垣竹籬圍西、南兩邊
      const GW0 = .3, GW1 = 5.3;
      // 庭園晚上的亮光（障子、燈籠）最後才畫：主屋在庭園之後畫、會擋住一部分，所以用主屋的剪影（houseMask）擦掉被擋住的地方（第二輪審稿：障子的光畫到主屋牆上）
      const masked = (f, add, cut) => { const tc = document.createElement('canvas'); tc.width = W; tc.height = H; const L0 = x; x = tc.getContext('2d'); f(); if (houseMask) { x.globalCompositeOperation = 'destination-out'; x.drawImage(houseMask, 0, 0); } if (cut && dayPix) { const im = x.getImageData(0, 0, W, H), d = im.data; for (let k = 0; k < d.length; k += 4) { if (!d[k + 3]) continue; const c = (dayPix[k] << 16) | (dayPix[k + 1] << 8) | dayPix[k + 2]; if (c !== 0xf6f0e0 && c !== 0xa8845a) d[k + 3] = 0; } x.putImageData(im, 0, 0); } x = L0; x.save(); if (add) x.globalCompositeOperation = 'lighter'; x.drawImage(tc, 0, 0, W, H); x.restore(); };   // 障子：白天那一顆不是障子的紙或木格（被屋簷、走廊、主屋蓋住）就不亮
      const litG = (f, cut) => lit.push(['fn', () => masked(f, false, cut)]), emitG = f => emit.push(() => masked(f));
      top(GW0, .3, GW1, YD - .5, .15, '#7a9850'); for (let k = 0; k < 260; k++) { const [a, b] = iso(GW0 + hash(k, 41) * (GW1 - GW0), .3 + hash(41, k) * (YD - .8), .15); P(a, b, hash(k, 3) > .5 ? '#88a65c' : '#6a8a46', 2, 1); }   // 苔
      snowTop(GW0, .3, GW1, YD - .5, .15, .44);
      const ST = { hi: '#c3bcb0', lit: '#b5ad9f', mid: '#8b8377', dk: '#6f685e', ln: '#4f4a42' };
      // 一顆直立、不規則的石頭（左上亮、右下暗、深色描邊，底下長苔）
      const rockUp = (i, j, w, h, sd, moss, round) => { const [a, b] = iso(i, j, .2); x.save(); x.fillStyle = 'rgba(30,40,30,.22)'; x.beginPath(); x.ellipse(a + 4, b + 1, w + 3, (w + 3) / 2, 0, 0, Math.PI * 2); x.fill(); x.restore();
        for (let v = -h; v <= 1; v++) { const t = (v + h) / (h + 1), hw = Math.max(1, Math.round(round ? w * Math.sqrt(Math.max(.12, 1 - ((1 - t) * .95) ** 2)) + Math.sin(v * 1.3 + sd) * .5 : w * (.45 + .55 * Math.sin(Math.min(1, t * 1.4) * Math.PI / 2)) + Math.sin(v * 1.3 + sd) * 1.1)); for (let u = -hw; u <= hw; u++) { const edge = u === -hw || u === hw || v === -h;
            P(a + u, b + v, edge ? (u === -hw && v < -1 ? ST.hi : ST.ln) : u < -hw * .25 && v < -h * .35 ? ST.lit : u > hw * .4 ? ST.dk : ST.mid); } }
        if (moss) for (let u = -w; u <= w; u++) if (hash(u + sd * 9, 4) > .35) P(a + u, b + 1 + (hash(sd, u) > .6 ? 1 : 0), hash(u, sd) > .5 ? '#6f8f4a' : '#5e7d3e'); };
      // 雲朵修剪的灌木／松（樹的色票：深 #4a6634、本色 #5d7c43、亮 #7a9a55、最亮 #9cb96f）
      const cloudPads = (pads, trunk) => { if (trunk) { const [i, j, hz] = trunk, [a, b] = iso(i, j); x.fillStyle = '#6e4528'; x.fillRect(Math.round(a) - 1, Math.round(b) - hz, 3, hz); x.fillStyle = '#8a5a36'; x.fillRect(Math.round(a) - 1, Math.round(b) - hz, 1, hz); }
        pads.forEach(([i, j, zz, rx, ry]) => { const [a, b] = iso(i, j, zz); for (let v = -ry; v <= ry; v++) for (let u = -rx; u <= rx; u++) { const e = u * u / (rx * rx) + v * v / (ry * ry); if (e > 1) continue; const n = hash(u + a | 0, v + b | 0);
            P(a + u, b + v, e > .75 ? (v > 0 || u > 0 ? '#34482a' : '#4a6634') : v < -ry * .2 && u < rx * .3 ? (n > .6 ? '#9cb96f' : '#7a9a55') : n > .85 ? '#7a9a55' : '#5d7c43'); if (snowy && v + (n - .5) * 2 < -ry * (NT.snow < 1 ? .7 : .2)) P(a + u, b + v, u > rx * .4 ? NAT.pickSnow(NT).s : NAT.pickSnow(NT).w); } }); };
      const shrub = (i, j, s = 1) => { shrub0(i, j, s); if (NT && NT.season === 'spring') { const [a, b] = iso(i, j, 6.5 * s); NAT.bloom(P, a, b, 7 * s, 5 * s); } };
      const shrub0 = (i, j, s = 1) => { const [a, b] = iso(i, j); x.save(); x.fillStyle = 'rgba(30,40,30,.2)'; x.beginPath(); x.ellipse(a + 3, b + 1, 8 * s, 3.5 * s, 0, 0, Math.PI * 2); x.fill(); x.restore(); cloudPads([[i, j, 4 * s, Math.round(7 * s), Math.round(4 * s)], [i - .15, j + .05, 9 * s, Math.round(5 * s), Math.round(3 * s)]]); };
      // ---------- 石燈籠：雪見（寬寬的笠、矮，池邊）、春日（高、六角笠＋寶珠）；晚上火袋跟路燈一樣的暖光 ----------
      const lanternLight = (i, j, zz, big) => { if (!night) return; emitG(() => { const [a, b] = iso(i, j, zz), [ga, gb] = iso(i, j, 0); [[a, b, big ? 8 : 6, .26, 1], [ga, gb, big ? 24 : 15, big ? .42 : .36, .5]].forEach(([u, v, r, al, sy]) => { x.save(); x.translate(u, v); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,176,88,${al})`); g.addColorStop(.55, `rgba(255,176,88,${al * .45})`); g.addColorStop(1, 'rgba(255,176,88,0)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); }); }); litG(() => { const [a, b] = iso(i, j, zz); P(a - 1, b - 1, '#ffd98a', 2, 2); }); };   // 柒第一輪審稿：原本太白太大、院子像起霧，改成跟屋內一樣暖黃、中心不白、半徑小一半
      const yukimi = (i, j) => { [[-.28, -.2], [.28, -.2], [0, .3]].forEach(([u, v]) => box(i + u - .04, j + v - .04, i + u + .04, j + v + .04, 0, 6, ST.mid, ST.dk));
        box(i - .2, j - .2, i + .2, j + .2, 6, 10, ST.lit, ST.mid); q([iso(i - .1, j + .2, 7.2), iso(i + .1, j + .2, 7.2), iso(i + .1, j + .2, 9.2), iso(i - .1, j + .2, 9.2)], night ? '#ffd98a' : '#3a332c');
        box(i - .55, j - .55, i + .55, j + .55, 10, 11.4, ST.mid, ST.dk); q([iso(i - .55, j - .55, 11.4), iso(i + .55, j - .55, 11.4), iso(i + .55, j + .55, 11.4), iso(i - .55, j + .55, 11.4)], ST.lit); top(i - .3, j - .3, i + .3, j + .3, 12.6, ST.hi); box(i - .06, j - .06, i + .06, j + .06, 12.6, 14, ST.lit);
        lanternLight(i, j + .2, 8.2); };
      const kasuga = (i, j, big) => {   /* big：捌的照路燈籠，晚上光暈大一圈、照到飛石和地面（2026-12-16 審稿） */ box(i - .28, j - .28, i + .28, j + .28, 0, 1.6, ST.mid, ST.dk); box(i - .09, j - .09, i + .09, j + .09, 1.6, 10, ST.lit, ST.mid); box(i - .24, j - .24, i + .24, j + .24, 10, 11, ST.mid);
        box(i - .19, j - .19, i + .19, j + .19, 11, 15, ST.lit, ST.mid); q([iso(i - .09, j + .19, 12), iso(i + .09, j + .19, 12), iso(i + .09, j + .19, 14), iso(i - .09, j + .19, 14)], night ? '#ffd98a' : '#3a332c');
        box(i - .36, j - .36, i + .36, j + .36, 15, 16.2, ST.mid, ST.dk); top(i - .24, j - .24, i + .24, j + .24, 17.4, ST.lit); box(i - .07, j - .07, i + .07, j + .07, 17.4, 19.2, ST.hi); lanternLight(i, j + .19, 13, big); };
      // ---------- 茶室：方方的小屋（2 × 1.8 格），入母屋頂、深屋簷；南牆西半邊是躙口、東半邊是障子＋緣側；東邊走廊接主屋 ----------
      const T0 = 2.9, T1 = 4.9, U0 = 1.0, U1 = 2.8, WH = 13, RO = .38, RZ = 23;
      // 有屋頂的走廊（先畫，在茶室後面一點）：木地板、四根柱子、灰瓦人字小屋頂，一路接到主屋的西牆
      { const K0 = T1, K1 = 6.5, L0 = 1.55, L1 = 2.25; box(K0, L0, K1, L1, 0, 2, '#a8784a', '#8a5a36'); for (let i = K0 + .2; i < K1; i += .25) q([iso(i, L0, 2), iso(i + .03, L0, 2), iso(i + .03, L1, 2), iso(i, L1, 2)], '#8a5a36');
        [[K0 + .5, L1], [K1 - .1, L1], [K0 + .5, L0], [K1 - .1, L0]].forEach(([i, j]) => box(i - .05, j - .05, i + .05, j + .05, 2, 13, '#5e3c22'));
        q([iso(K0, L0 - .15, 13), iso(K1, L0 - .15, 13), iso(K1, (L0 + L1) / 2, 16), iso(K0, (L0 + L1) / 2, 16)], '#4f575e'); q([iso(K0, (L0 + L1) / 2, 16), iso(K1, (L0 + L1) / 2, 16), iso(K1, L1 + .15, 13), iso(K0, L1 + .15, 13)], '#6b747c');
        q([iso(K0, L1 + .15, 13), iso(K1, L1 + .15, 13), iso(K1, L1 + .15, 12), iso(K0, L1 + .15, 12)], '#3f4850'); if (snowy) NAT.faceSnow(x, iso(K0, (L0 + L1) / 2, 16), iso(K1, (L0 + L1) / 2, 16), iso(K1, L1 + .15, 13), iso(K0, L1 + .15, 13), NT, .5, false); roofs.push([iso(K0, L0 - .15, 13), iso(K1, L0 - .15, 13), iso(K1, (L0 + L1) / 2, 17), iso(K1, L1 + .15, 13), iso(K0, L1 + .15, 13)]); }
      shadow(T0, U0, T1, U1, 1.2);
      box(T0 - .1, U0 - .1, T1 + .1, U1 + .1, 0, 2, '#7c5230', '#6e4528');
      siding(onY(U1), T0, T1, 2, WH, '#efe7d4'); siding(onX(T1), U0, U1, 2, WH, '#e2d8c2');
      [[T0, U1], [3.62, U1], [T1, U1], [T1, U0]].forEach(([i, j]) => box(i - .06, j - .06, i + .06, j + .06, 2, WH, '#5e3c22'));
      rect(onY(U1), T0, T1, WH - 1.2, WH, '#6e4528'); rect(onX(T1), U0, U1, WH - 1.2, WH, '#5e3c22');   // 鴨居
      const shojiAt = (at, a0, a1, z0, z1) => { rect(at, a0, a1, z0, z1, '#f6f0e0'); for (let t = a0 + .2; t < a1 - .05; t += .2) rect(at, t - .02, t + .02, z0, z1, '#a8845a'); for (let zz = z0 + 2.5; zz < z1; zz += 2.5) rect(at, a0, a1, zz, zz + .4, '#a8845a');
        if (night) { litG(() => { rect(at, a0, a1, z0, z1, '#f0dca4'); for (let t = a0 + .2; t < a1 - .05; t += .2) rect(at, t - .02, t + .02, z0, z1, '#b8955c'); for (let zz = z0 + 2.5; zz < z1; zz += 2.5) rect(at, a0, a1, zz, zz + .4, '#b8955c'); }, true); const [p, r] = at((a0 + a1) / 2, (z0 + z1) / 2); emitG(() => glow(p, r + 4, 26, '255,205,130', .4)); } };   // 障子的光：屋簷、走廊屋頂蓋住的那一截不亮（第一段審稿：原本東邊障子的光畫到屋簷上）
      shojiAt(onY(U1), 3.75, 4.8, 3, 11.2); shojiAt(onX(T1), U0 + .15, U1 - .15, 3, 11.2);
      // 躙口：南牆西半邊、低低一扇木板門＋兩塊踏石
      rect(onY(U1), 3.05, 3.5, 2, 8.5, '#3d2a1a'); rect(onY(U1), 3.1, 3.45, 2, 8, '#a8845a'); for (let t = 3.18; t < 3.45; t += .09) rect(onY(U1), t, t + .02, 2, 8, '#7c5a38');
      top(2.95, U1 + .12, 3.6, U1 + .5, 1.2, '#a39b8e'); top(2.95, U1 + .12, 3.6, U1 + .2, 1.2, '#c3bcb0'); box(2.9, U1 + .6, 3.65, U1 + 1.1, 0, .7, '#8b8377', '#6f685e');
      // 緣側（東半邊）
      box(3.7, U1 + .05, T1 + .1, U1 + .6, 0, 2.2, '#a8784a', '#8a5a36'); for (let i = 3.8; i < T1 + .1; i += .25) q([iso(i, U1 + .05, 2.2), iso(i + .03, U1 + .05, 2.2), iso(i + .03, U1 + .6, 2.2), iso(i, U1 + .6, 2.2)], '#8a5a36');
      // 入母屋頂：四面坡、深屋簷，屋脊兩頭各一個白壁木框的三角（妻）
      { const RY = (U0 + U1) / 2, rL = T0 + .55, rR = T1 - .55, EV = WH, ER = EV - 1;
        const SL = '#6b747c', SLD = '#4f575e', SLE = '#5c656d';
        q([iso(T0 - RO, U0 - RO, EV), iso(T1 + RO, U0 - RO, EV), iso(rR, RY, RZ), iso(rL, RY, RZ)], SLD);   // 北坡
        q([iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(rR, RY, RZ)], SLE);   // 東邊的坡
        q([iso(T0 - RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, EV), iso(rR, RY, RZ), iso(rL, RY, RZ)], SL);   // 南坡（朝鏡頭）
        for (let k = 1; k < 5; k++) { const t = k / 5, jj = RY + t * (U1 + RO - RY), zz = RZ + t * (EV - RZ); q([iso(rL - t * (rL - T0 + RO), jj, zz), iso(rR + t * (T1 + RO - rR), jj, zz), iso(rR + t * (T1 + RO - rR), jj + .05, zz - .6), iso(rL - t * (rL - T0 + RO), jj + .05, zz - .6)], '#5a636b'); }   // 一排排瓦
        for (let k = 1; k < 4; k++) { const t = k / 4; q([iso(rR + t * (T1 + RO - rR), RY - t * (RY - U0 + RO), RZ + t * (EV - RZ)), iso(rR + t * (T1 + RO - rR), RY + t * (U1 + RO - RY), RZ + t * (EV - RZ)), iso(rR + t * (T1 + RO - rR), RY + t * (U1 + RO - RY), RZ + t * (EV - RZ) - .6), iso(rR + t * (T1 + RO - rR), RY - t * (RY - U0 + RO), RZ + t * (EV - RZ) - .6)], '#4c545b'); }
        q([iso(rR, RY - .32, RZ - 3.2), iso(rR, RY + .32, RZ - 3.2), iso(rR, RY, RZ)], '#efe7d4'); q([iso(rR, RY - .32, RZ - 3.2), iso(rR, RY + .32, RZ - 3.2), iso(rR, RY + .32, RZ - 3.8), iso(rR, RY - .32, RZ - 3.8)], '#5e3c22');   // 妻（東）
        [[RY - .32, RZ - 3.2], [RY + .32, RZ - 3.2]].forEach(([j, zz]) => { const n = 6; for (let k = 0; k <= n; k++) { const jj = j + (RY - j) * k / n, z2 = zz + (RZ - zz) * k / n, [a, b] = iso(rR, jj, z2); P(a, b, '#5e3c22'); } });
        q([iso(rL, RY - .06, RZ + 1.2), iso(rR, RY - .06, RZ + 1.2), iso(rR, RY + .06, RZ), iso(rL, RY + .06, RZ)], '#3f4850');   // 屋脊
        q([iso(T0 - RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, ER), iso(T0 - RO, U1 + RO, ER)], '#3f4850'); q([iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, ER), iso(T1 + RO, U0 - RO, ER)], '#363e45');   // 屋簷的厚度
        if (snowy) { NAT.faceSnow(x, iso(rR, RY, RZ), iso(rR, RY, RZ), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U0 - RO, EV), NT, .16); NAT.faceSnow(x, iso(rL, RY, RZ + 1), iso(rR, RY, RZ + 1), iso(T1 + RO, U1 + RO, EV), iso(T0 - RO, U1 + RO, EV), NT); }
        roofs.push([iso(T0 - RO, U0 - RO, EV), iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T0 - RO, U1 + RO, EV), iso(rL, RY, RZ + 2)], [iso(T0 - RO, U1 + RO, EV + 1), iso(T1 + RO, U1 + RO, EV + 1), iso(rR, RY, RZ + 2), iso(rL, RY, RZ + 2)]); }
      // 蹲踞（洗手缽）：圓石缽、裡面的水一點亮光、竹筒（筧）從後面伸過來、前面一塊前石
      { const i = 2.35, j = 3.55; box(i - .3, j - .3, i + .3, j + .3, 0, 3, ST.mid, ST.dk); top(i - .3, j - .3, i + .3, j - .22, 3, ST.hi); top(i - .3, j - .3, i - .22, j + .3, 3, ST.hi);
        top(i - .18, j - .18, i + .18, j + .18, 3.05, night ? '#24484a' : '#3d6a66'); { const [a, b] = iso(i - .05, j - .05, 3.05); P(a, b, '#bfe6e2', 2, 1); }
        for (let t = 0; t < 1; t += .05) { const [a, b] = iso(i - .7 + t * .55, j - .6 + t * .4, 6 - t * 1.5); P(a, b, t > .9 ? '#7a7444' : '#a8b060', 1, 2); } box(i - .75, j - .65, i - .68, j - .58, 0, 6, '#8e8a4e');
        box(i - .25, j + .45, i + .25, j + .8, 0, .8, ST.lit, ST.dk); }
      // ---------- 枯山水：緣側前面（i 2.6～5.3、j 4.2～7.9）；白砂 2 顆一條耙紋，石頭旁邊兩三圈；三顆直立的石頭 ----------
      { const K0 = 2.6, K1 = 5.3, L0 = 4.2, L1 = 7.9, rocks = [[3.5, 5.3, 6, 7, 1, 1], [4.6, 6.0, 4, 9, 2], [3.7, 7.1, 3, 6, 3]];   // 中間那顆壓到一半高、圓一點（第二輪審稿）
        box(K0, L0, K1, L1, 0, .5, ST.mid, ST.dk); top(K0 + .08, L0 + .08, K1 - .08, L1 - .08, .45, '#ddd5c2');
        for (let jj = L0 + .15; jj < L1 - .1; jj += .17) for (let ii = K0 + .12; ii < K1 - .12; ii += .04) { const m = Math.min(...rocks.map(([i, j, w]) => Math.hypot(ii - i, jj - j) - w * .045)); if (m < .75) continue; if (Math.round((jj - L0) / .17) % 2) { const [a, b] = iso(ii, jj, .45); P(a, b, '#cfc6b1'); } }
        rocks.forEach(([i, j, w]) => { for (let k = 1; k <= 3; k++) { const R2 = w * .045 + k * .2, pts = []; for (let t = 0; t < 40; t++) { const a = t / 40 * Math.PI * 2; pts.push(iso(i + Math.cos(a) * R2, j + Math.sin(a) * R2, .45)); } x.strokeStyle = '#c4bba5'; x.lineWidth = 1; x.beginPath(); pts.forEach((p, n) => n ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke(); } });
        rocks.forEach(([i, j, w, h, sd, rd]) => rockUp(i, j, w, h, sd, true, rd));
        if (night) emit.push(() => { const [a, b] = iso((K0 + K1) / 2, (L0 + L1) / 2, 0); glow(a, b, 40, '255,214,160', .16); }); }
      // ---------- 錦鯉池：西邊，兩團連在一起，中間最窄的地方架一座平平的朱色小橋（橋是池子的一部分）----------
      { const inP = (i, j) => Math.min(((i - 1.4) / .85) ** 2 + ((j - 5.0) / .95) ** 2, ((i - 1.45) / .8) ** 2 + ((j - 7.0) / .9) ** 2) < 1;
        const ring = []; for (let t = 0; t < 48; t++) { const a = t / 48 * Math.PI * 2; let rr = 0; for (let s = 0; s < 2.4; s += .03) if (inP(1.42 + Math.cos(a) * s * .5, 6 + Math.sin(a) * s)) rr = s; ring.push([1.42 + Math.cos(a) * rr * .5, 6 + Math.sin(a) * rr]); }
        ring.forEach(([i, j], k) => { const di = (i - 1.42) * .12, dj = (j - 6) * .06; box(i + di - .13, j + dj - .1, i + di + .13, j + dj + .1, 0, 1 + hash(k, 3) * .8, hash(3, k) > .5 ? ST.lit : ST.mid, ST.dk); });
        const KM = opt.koi === 'mask' ? '#ff00ff' : null;   // 錦鯉慢慢游（2026-12-10）：'mask' 水塗洋紅色、不畫魚和水紋（算看得到的水）；'anim' 魚不畫（另外一層動）
        q(ring.map(([i, j]) => iso(i, j, -.4)), KM || (night ? '#1f3f40' : '#3d6a66')); q(ring.map(([i, j]) => iso(1.42 + (i - 1.42) * .88, 6 + (j - 6) * .92, -.4)), KM || (night ? '#24484a' : '#4a7c78'));
        if (!KM) for (let k = 0; k < 16; k++) { const i = .7 + hash(k, 51) * 1.5, j = 4.2 + hash(51, k) * 3.6; if (!inP(i, j)) continue; const [a, b] = iso(i, j, -.4); P(a, b, night ? '#3a6466' : '#6a9a92', 3, 1); }
        if (!opt.koi) KOI_DOOR.forEach(([i, j, t], k) => { const [a, b] = iso(i, j, -.3); koiSprite(P, a, b, t, k % 2); });
        { const d0 = DXI; koiIso = (i, j, zz) => [OX + (i + d0 - j) * TW, OY + (i + d0 + j) * TH - zz]; }   // 錦鯉（2026-12-10 統一，跟屋內同一張）
        [[.9, 5.6], [1.9, 7.6]].forEach(([i, j]) => { const [a, b] = iso(i, j, -.3); P(a - 2, b - 1, '#6f9a45', 5, 3); P(a - 1, b - 1, '#8fb35a', 2, 1); P(a, b - 2, '#f0b8c6', 2, 1); });
        const B0 = .5, B1 = 2.35, j0 = 5.82, j1 = 6.22, arch = i => 2.2 * Math.sin(Math.PI * (i - B0) / (B1 - B0));   // 小橋：平平的拱，東西向
        for (let i = B0; i < B1; i += .08) { const z = 1 + arch(i); q([iso(i, j0, z), iso(i + .09, j0, z), iso(i + .09, j1, z), iso(i, j1, z)], (Math.round(i * 12) % 2) ? '#9a6a40' : '#a8784a'); q([iso(i, j1, z), iso(i + .09, j1, z), iso(i + .09, j1, z - 1), iso(i, j1, z - 1)], '#74492a'); }
        [j0, j1].forEach(j => { for (let i = B0; i < B1; i += .08) { const z = 3.8 + arch(i); q([iso(i, j, z), iso(i + .09, j, z), iso(i + .09, j, z + .8), iso(i, j, z + .8)], j === j1 ? '#c4462e' : '#a8382c'); } for (let i = B0; i <= B1 + .01; i += .46) { const z = 1 + arch(i); box(i - .035, j - .035, i + .035, j + .035, z, z + 3.6, '#c4462e', '#8f2c23'); } });
        if (night) emit.push(() => { const [a, b] = iso(1.42, 6, 0); glow(a, b, 30, '120,200,210', .2); }); }
      // ---------- 松、灌木、楓 ----------
      { const [a, b] = iso(.9, 1.7); x.save(); x.fillStyle = 'rgba(30,40,30,.2)'; x.beginPath(); x.ellipse(a + 5, b + 1, 12, 5, 0, 0, Math.PI * 2); x.fill(); x.restore();
        x.fillStyle = '#6e4528'; for (let k = 0; k < 26; k++) x.fillRect(Math.round(a + Math.sin(k / 6) * 2) - 1, Math.round(b) - k, 3, 1); x.fillStyle = '#5e3c22'; x.fillRect(Math.round(a) - 1, Math.round(b) - 14, 9, 2); x.fillRect(Math.round(a) - 9, Math.round(b) - 20, 9, 2);
        cloudPads([[.9, 1.7, 30, 9, 4], [.55, 1.65, 21, 7, 3], [1.35, 1.75, 15, 7, 3], [.95, 1.7, 37, 5, 3]]); }   // 雲朵松（三四團扁扁的雲）
      shrub(.8, 9.7); shrub(2.1, 10.9, .9); shrub(3.7, 10.95, .8); shrub(3.7, 9.6, .9); shrub(2.3, 4.6, .7); if (lv === 7 && NT && NT.season === 'spring') { shrub(7.9, 11.3, 1.15); shrub(12, 11.3, 1.15); }
      { const [a, b] = iso(5.0, 8.6); x.save(); x.fillStyle = 'rgba(30,40,30,.2)'; x.beginPath(); x.ellipse(a + 4, b + 1, 11, 4, 0, 0, Math.PI * 2); x.fill(); x.restore(); x.fillStyle = '#6e4528'; x.fillRect(Math.round(a) - 1, Math.round(b) - 14, 3, 14); x.fillRect(Math.round(a) + 1, Math.round(b) - 18, 2, 5); x.fillRect(Math.round(a) - 4, Math.round(b) - 16, 4, 2);
        [[0, -20, 7], [-8, -15, 5], [7, -24, 5]].forEach(([u, v, R2], ci) => { for (let yy = -R2 - 1; yy <= R2 + 1; yy++) for (let xx = -R2 - 1; xx <= R2 + 1; xx++) { const d = Math.hypot(xx, yy), n = hash(xx + ci * 31 + 60, yy + 60); if (d > R2 + .5 && !(d < R2 + 1.6 && n > .55)) continue;
            P(a + u + xx, b + v + yy, (NT ? c => NAT.mapleC(c, NT) : c => c)(d > R2 - .5 ? (n > .5 ? '#a84a26' : '#c8642f') : xx + yy < -R2 * .6 ? (n > .4 ? '#e08a4a' : '#c8642f') : xx + yy > R2 * .5 ? '#a84a26' : n > .85 ? '#e08a4a' : '#c8642f')); if (snowy && yy + (n - .5) * 3 < -R2 * (NT.snow < 1 ? .8 : .45)) P(a + u + xx, b + v + yy, xx > R2 * .3 ? NAT.pickSnow(NT).s : NAT.pickSnow(NT).w); } }); }   // 楓：三團不規則的橘紅
      yukimi(.45, 3.7); kasuga(2.35, 8.45); kasuga(1.3, 10.7);
      if (lv >= 8) { kasuga(4.2, 12.3, 1); kasuga(5.85, 12.45, 1); }   // 捌（第二輪審稿；2026-12-16 跟著竹籬門往東挪到玄關・湯正前方）：竹籬門到別館玄關的飛石兩側，各一座跟庭園一樣大的春日燈籠，晚上同一套暖黃光圈
      // 飛石：緣側 → 主屋的甲板
      [[5.5, 3.55], [5.85, 4.35], [6.1, 5.15], [6.3, 5.9]].forEach(([i, j], k) => { top(i - .22, j - .16, i + .22, j + .16, .32, ST.mid); top(i - .22, j - .16, i + .17, j + .1, .36, k % 2 ? ST.lit : '#bdb6aa'); });
      if (night) [[1.4, 9.8], [4.2, 3.6]].forEach(([i, j]) => emit.push(() => { const [a, b] = iso(i, j, 0); glow(a, b, 36, '255,214,160', .12); }));   // 庭園淡淡的暖光（不要整片黑）
      // 竹籬（四つ目垣）：立柱、橫的竹子兩條、直的竹子一根根、黑色的結繩；西緣、南緣
      { const COL = ['#b8b070', '#8e8a4e'];
        const fence = (i0, j0, i1, j1) => { const L = Math.hypot(i1 - i0, j1 - j0), n = Math.round(L / .22), at = t => [i0 + (i1 - i0) * t, j0 + (j1 - j0) * t];
          for (let k = 0; k <= n; k++) { const [i, j] = at(k / n), post = k % 4 === 0; box(i - .03, j - .03, i + .03, j + .03, 0, post ? 9 : 7.5, post ? '#7a7444' : COL[k % 2], post ? '#5e5a34' : COL[1]); if (post) { const [a, b] = iso(i, j, 9); P(a, b - 1, '#c8c080'); } }
          [3, 6].forEach(zz => { q([iso(i0, j0, zz), iso(i1, j1, zz), iso(i1, j1, zz + .8), iso(i0, j0, zz + .8)], COL[0]); q([iso(i0, j0, zz - .3), iso(i1, j1, zz - .3), iso(i1, j1, zz), iso(i0, j0, zz)], COL[1]);
            for (let k = 0; k <= n; k += 2) { const [i, j] = at(k / n), [a, b] = iso(i, j, zz + .4); P(a, b, '#1e1c16'); } }); };
        fence(.15, .3, .15, YD - .45); if (lv >= 8) { fence(.15, YD - .45, 4.35, YD - .45);   /* 竹籬門開在庭園東南角（4.35～5.3），別館的玄關・湯在 5.38（2026-12-16 松竹對調，玄關往東 4 格） */ } else fence(.15, YD - .45, 5.3, YD - .45);
        if (lv >= 8) { fence(.15, YD - .45, .15, 16.55); if (lv >= 9) { fence(.15, 16.55, 2.4, 16.55); fence(3.2, 16.55, 9.2, 16.55); } else fence(.15, 16.55, 9.2, 16.55); } }   // 捌：別館的院子也圍一圈竹籬；玖、拾：南邊開一個門（往南翼）

      const GS = x.getImageData(0, 0, W, H).data; DXI = 5; MANSION(); DXI = 0;
      if (lv >= 8) {   // 捌・客房別館（第一輪審稿：跟屋內一樣大，17×6 格 → 4.25×1.5）：庭園南邊竹籬的門出去；一層、入母屋頂、白牆木柱；南面由西到東：客房・松（兩扇障子）、衛浴（小霧面窗）、客房・竹（玻璃窗），前面一條緣側；北面玄關
        const T0 = .6, T1 = 9.0, U0 = 13.2, U1 = 15.2, WH2 = 13, RO = .3, S1 = 4.656, S2 = 6.104;   /* 松 14、玄關・湯 5、竹 10 格 */   // 2026-12-16 放大：松 10、玄關・湯 5、竹 14 格（審稿：照島上的比例拉長，一格約 .29），深 8 格
        [[4.8, 11.85], [5.25, 12.55]].forEach(([i, j], k) => { top(i - .22, j - .16, i + .22, j + .16, .32, ST.mid); top(i - .22, j - .16, i + .17, j + .1, .36, k % 2 ? ST.lit : '#bdb6aa'); });   // 竹籬門口到玄關的飛石
        const lamp = (i, j) => { box(i - .2, j - .2, i + .2, j + .2, 0, 1.4, ST.mid, ST.dk); box(i - .07, j - .07, i + .07, j + .07, 1.4, 7, ST.lit, ST.mid); box(i - .16, j - .16, i + .16, j + .16, 7, 10, ST.lit, ST.mid);
          q([iso(i - .07, j + .16, 7.6), iso(i + .07, j + .16, 7.6), iso(i + .07, j + .16, 9.4), iso(i - .07, j + .16, 9.4)], night ? '#ffd98a' : '#3a332c'); box(i - .26, j - .26, i + .26, j + .26, 10, 10.8, ST.mid, ST.dk); top(i - .12, j - .12, i + .12, j + .12, 11.6, ST.hi);
          if (night) emit.push(() => { const [a, b] = iso(i, j + .17, 8.5), [ga, gb] = iso(i, j, 0); [[a, b, 6, .26, 1], [ga, gb, 15, .36, .5]].forEach(([u, v, r, al, sy]) => { x.save(); x.translate(u, v); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,176,88,${al})`); g.addColorStop(.55, `rgba(255,176,88,${al * .45})`); g.addColorStop(1, 'rgba(255,176,88,0)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); }); }); };   // 照路的小石燈籠（晚上亮）
        shadow(T0, U0, T1, U1, 1.2);
        box(T0 - .1, U0 - .1, T1 + .1, U1 + .1, 0, 2, '#7c5230', '#6e4528');
        siding(onY(U1), T0, T1, 2, WH2, '#efe7d4'); siding(onX(T1), U0, U1, 2, WH2, '#e2d8c2');
        [[T0, U1], [1.825, U1], [3.075, U1], [S1, U1], [S2, U1], [7.575, U1], [T1, U1], [T1, U0]].forEach(([i, j]) => box(i - .06, j - .06, i + .06, j + .06, 2, WH2, '#5e3c22'));
        rect(onY(U1), T0, T1, WH2 - 1.2, WH2, '#6e4528'); rect(onX(T1), U0, U1, WH2 - 1.2, WH2, '#5e3c22');
        const shoji8 = (at, a0, a1, z0, z1, zc = z1) => { rect(at, a0, a1, z0, z1, '#f6f0e0'); for (let t = a0 + .2; t < a1 - .05; t += .2) rect(at, t - .02, t + .02, z0, z1, '#a8845a'); for (let zz = z0 + 2.5; zz < z1; zz += 2.5) rect(at, a0, a1, zz, zz + .4, '#a8845a');
          if (night) { lit.push(['fn', () => { rect(at, a0, a1, z0, zc, '#f0dca4'); for (let t = a0 + .2; t < a1 - .05; t += .2) rect(at, t - .02, t + .02, z0, zc, '#b8955c'); for (let zz = z0 + 2.5; zz < zc - .4; zz += 2.5) rect(at, a0, a1, zz, zz + .4, '#b8955c'); }]); const [p, r] = at((a0 + a1) / 2, (z0 + z1) / 2); emit.push(() => glow(p, r + 4, 22, '255,205,130', .32)); } };
        const glassW = (at, a0, a1, z0, z1, zc = z1) => { rect(at, a0 - .04, a1 + .04, z0 - .6, z1 + .6, '#f4f2ee'); rect(at, a0, a1, z0, z1, night ? '#ffe2a6' : '#9cc8d8'); rect(at, (a0 + a1) / 2 - .02, (a0 + a1) / 2 + .02, z0, z1, '#f4f2ee'); if (!night) rect(at, a0 + .05, a0 + .12, z0 + 1, z1 - 2, '#dff0f5');
          if (night) { lit.push(['fn', () => { rect(at, a0, a1, z0, zc, '#ffe2a6'); rect(at, (a0 + a1) / 2 - .02, (a0 + a1) / 2 + .02, z0, zc, '#c9a46a'); rect(at, a0 + .06, a0 + .13, z0 + 1, zc - 1, '#fff6dc'); }]); const [p, r] = at((a0 + a1) / 2, (z0 + z1) / 2); emit.push(() => glow(p, r + 4, 24, '255,214,150', .42)); } };   // 第二輪審稿：晚上暖黃、比障子亮一點、一條反光
        const ZC = WH2 - 1 - RO * 2 * TH;   // 屋簷擋住的那一截晚上也不亮（跟白天看到的一樣）
        shoji8(onY(U1), .8, 1.6, 3, 11.2, ZC); shoji8(onY(U1), 2.05, 2.85, 3, 11.2, ZC); shoji8(onY(U1), 3.3, 4.1, 3, 11.2, ZC);   // 松：三扇障子
        rect(onY(U1), 5.155, 5.605, 4.6, 10, '#e6ecee'); rect(onY(U1), 5.365, 5.395, 4.6, 10, '#b8c4c8'); if (night && ZC > 5) lit.push(['fn', () => rect(onY(U1), 5.155, 5.605, 4.6, ZC, '#f6e6c0')]);   // 小浴室：霧面窗
        glassW(onY(U1), 6.4, 7.35, 3.4, 10.5, ZC); glassW(onY(U1), 7.8, 8.75, 3.4, 10.5, ZC); glassW(onX(T1), U0 + .4, U1 - .4, 3.4, 10.5, ZC);   // 竹：玻璃窗（南面三扇、東面一扇）
        if (NY) NY.annex([S1, S2], U1 + .07);
        box(T0, U1 + .05, T1 + .1, U1 + .5, 0, 2.2, '#a8784a', '#8a5a36'); for (let i = T0 + .1; i < T1 + .1; i += .25) q([iso(i, U1 + .05, 2.2), iso(i + .03, U1 + .05, 2.2), iso(i + .03, U1 + .5, 2.2), iso(i, U1 + .5, 2.2)], '#8a5a36');   // 緣側
        box(2.15, U1 + .6, 2.75, U1 + .95, 0, .7, ST.mid, ST.dk);   // 踏石（松的障子前面）
        // 2026-12-23 加蓋二樓：一樓外圍一圈下屋（低一截的屋簷，外圈照舊、內圈靠著二樓的牆），上面二樓往內縮一點，南面由西到東：客房・梅（三扇障子）、樓梯間（小窗）、客房・蘭（三扇玻璃窗），一條木欄杆；最上面入母屋頂。二樓一層 10（一樓 13），錦鯉池、茶室都不擋
        const SL = '#6b747c', SLD = '#4f575e', SLE = '#5c656d', t0 = T0 + .2, t1 = T1 - .2, u0 = U0 + .15, u1 = U1 - .25, SK = 15.8, W2 = 28.4, RU = .24, ZU = W2 - 1 - RU * 2 * TH, EV = WH2;
        { const a0 = T0 - RO, a1 = T1 + RO, b0 = U0 - RO, b1 = U1 + RO;
          q([iso(a0, b0, EV), iso(a1, b0, EV), iso(t1, u0, SK), iso(t0, u0, SK)], SLD); q([iso(a0, b0, EV), iso(a0, b1, EV), iso(t0, u1, SK), iso(t0, u0, SK)], SLD);
          q([iso(a1, b0, EV), iso(a1, b1, EV), iso(t1, u1, SK), iso(t1, u0, SK)], SLE); q([iso(a0, b1, EV), iso(a1, b1, EV), iso(t1, u1, SK), iso(t0, u1, SK)], SL);
          for (let k = 1; k < 4; k++) { const t = k / 4, L = (p, c) => p + (c - p) * t, z = L(SK, EV); q([iso(L(t0, a0), L(u1, b1), z), iso(L(t1, a1), L(u1, b1), z), iso(L(t1, a1), L(u1, b1) + .05, z - .6), iso(L(t0, a0), L(u1, b1) + .05, z - .6)], '#5a636b'); q([iso(L(t1, a1), L(u0, b0), z), iso(L(t1, a1), L(u1, b1), z), iso(L(t1, a1), L(u1, b1), z - .6), iso(L(t1, a1), L(u0, b0), z - .6)], '#4c545b'); }
          for (const [p, c] of [[t1, a1]]) q([iso(p - .04, u1, SK), iso(p + .04, u1, SK), iso(c + .04, b1, EV + .4), iso(c - .04, b1, EV + .4)], '#3f4850');
          q([iso(a0, b1, EV), iso(a1, b1, EV), iso(a1, b1, EV - 1), iso(a0, b1, EV - 1)], '#3f4850'); q([iso(a1, b0, EV), iso(a1, b1, EV), iso(a1, b1, EV - 1), iso(a1, b0, EV - 1)], '#363e45');
          if (snowy) { NAT.faceSnow(x, iso(t1, u1, SK), iso(t1, u0, SK), iso(a1, b0, EV), iso(a1, b1, EV), NT, .26); NAT.faceSnow(x, iso(t0, u1, SK), iso(t1, u1, SK), iso(a1, b1, EV), iso(a0, b1, EV), NT, .3); }   // 下屋的雪薄一點：深色屋簷要露出來，才分得出兩層（2026-12-23 審稿）
          roofs.push([iso(a0, b0, EV), iso(a1, b0, EV), iso(a1, b1, EV), iso(a0, b1, EV)], [iso(a0, b1, EV + 1), iso(a1, b1, EV + 1), iso(t1, u1, SK + 1), iso(t0, u1, SK + 1)]); }
        siding(onY(u1), t0, t1, SK, W2, '#efe7d4'); siding(onX(t1), u0, u1, SK, W2, '#e2d8c2');
        { const m0 = t0 + (t1 - t0) * 12 / 29, m1 = t0 + (t1 - t0) * 17 / 29;   // 梅 12、樓梯間 5、蘭 12 格
          q([iso(t0, u1, SK), iso(t1, u1, SK), iso(t1, u1, SK + .8), iso(t0, u1, SK + .8)], '#cdc4b2');
          [[t0, u1], [m0, u1], [m1, u1], [t1, u1], [t1, u0]].forEach(([i, j]) => box(i - .05, j - .05, i + .05, j + .05, SK, W2, '#5e3c22'));
          rect(onY(u1), t0, t1, W2 - 1, W2, '#6e4528'); rect(onX(t1), u0, u1, W2 - 1, W2, '#5e3c22');
          for (const c of [.18, .5, .82]) { const m = t0 + (m0 - t0) * c; shoji8(onY(u1), m - .36, m + .36, SK + 1, W2 - 2, ZU); }   // 梅：三扇障子
          { const m = (m0 + m1) / 2; rect(onY(u1), m - .26, m + .26, SK + 3.4, W2 - 2.2, '#8a5a36'); shoji8(onY(u1), m - .22, m + .22, SK + 3.8, W2 - 2.6, ZU); }   // 樓梯間：一扇小窗
          for (const c of [.18, .5, .82]) { const m = m1 + (t1 - m1) * c; glassW(onY(u1), m - .36, m + .36, SK + 1.6, W2 - 2.4, ZU); }   // 蘭：三扇玻璃窗
          glassW(onX(t1), u0 + .45, u1 - .45, SK + 1.6, W2 - 2.4, ZU);
          const rail = (at, a0, a1, [c0, c1, c2]) => { rect(at, a0, a1, SK + 1.8, SK + 2.6, c0); rect(at, a0, a1, SK - .6, SK, c1); for (let a = a0; a <= a1 + .01; a += .24) rect(at, a - .02, a + .02, SK, SK + 1.8, c2); };
          const rails = C => { rail(onY(u1 + .1), t0, t1 + .1, C); rail(onX(t1 + .1), u0, u1 + .1, C); }; rails(['#a8784a', '#6e4528', '#8a5a36']); if (night) lit.push(['fn', () => rails(['#5a4448', '#40343f', '#4c3a40'])]); }   // 晚上欄杆是窗前的剪影，不發光（審稿）
        { const RY = (u0 + u1) / 2, rL = t0 + .9, rR = t1 - .9, RO = RU, EV = W2, ER = EV - 1, RZ = EV + 8.6, T0 = t0, T1 = t1, U0 = u0, U1 = u1;
          q([iso(T0 - RO, U0 - RO, EV), iso(T1 + RO, U0 - RO, EV), iso(rR, RY, RZ), iso(rL, RY, RZ)], SLD);
          q([iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(rR, RY, RZ)], SLE);
          q([iso(T0 - RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, EV), iso(rR, RY, RZ), iso(rL, RY, RZ)], SL);
          for (let k = 1; k < 5; k++) { const t = k / 5, jj = RY + t * (U1 + RO - RY), zz = RZ + t * (EV - RZ); q([iso(rL - t * (rL - T0 + RO), jj, zz), iso(rR + t * (T1 + RO - rR), jj, zz), iso(rR + t * (T1 + RO - rR), jj + .05, zz - .6), iso(rL - t * (rL - T0 + RO), jj + .05, zz - .6)], '#5a636b'); }
          for (let k = 1; k < 4; k++) { const t = k / 4; q([iso(rR + t * (T1 + RO - rR), RY - t * (RY - U0 + RO), RZ + t * (EV - RZ)), iso(rR + t * (T1 + RO - rR), RY + t * (U1 + RO - RY), RZ + t * (EV - RZ)), iso(rR + t * (T1 + RO - rR), RY + t * (U1 + RO - RY), RZ + t * (EV - RZ) - .6), iso(rR + t * (T1 + RO - rR), RY - t * (RY - U0 + RO), RZ + t * (EV - RZ) - .6)], '#4c545b'); }
          q([iso(rR, RY - .28, RZ - 3), iso(rR, RY + .28, RZ - 3), iso(rR, RY, RZ)], '#efe7d4'); q([iso(rR, RY - .28, RZ - 3), iso(rR, RY + .28, RZ - 3), iso(rR, RY + .28, RZ - 3.6), iso(rR, RY - .28, RZ - 3.6)], '#5e3c22');
          q([iso(rL, RY - .06, RZ + 1.2), iso(rR, RY - .06, RZ + 1.2), iso(rR, RY + .06, RZ), iso(rL, RY + .06, RZ)], '#3f4850');
          q([iso(T0 - RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, ER), iso(T0 - RO, U1 + RO, ER)], '#3f4850'); q([iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U1 + RO, ER), iso(T1 + RO, U0 - RO, ER)], '#363e45');
          if (snowy) { NAT.faceSnow(x, iso(rR, RY, RZ), iso(rR, RY, RZ), iso(T1 + RO, U1 + RO, EV), iso(T1 + RO, U0 - RO, EV), NT, .16); NAT.faceSnow(x, iso(rL, RY, RZ + 1), iso(rR, RY, RZ + 1), iso(T1 + RO, U1 + RO, EV), iso(T0 - RO, U1 + RO, EV), NT); }
        roofs.push([iso(T0 - RO, U0 - RO, EV), iso(T1 + RO, U0 - RO, EV), iso(T1 + RO, U1 + RO, EV), iso(T0 - RO, U1 + RO, EV), iso(rL, RY, RZ + 2)], [iso(T0 - RO, U1 + RO, EV + 1), iso(T1 + RO, U1 + RO, EV + 1), iso(rR, RY, RZ + 2), iso(rL, RY, RZ + 2)]); }
        shrub(.5, 16.15, .7); shrub(8.95, 16.2, .6);
        { const SI = 9.4, SE = lv >= 10 ? 21.5 : lv >= 9 ? 21.9 : 17; box(SI - .15, 11.95, SI + .2, SE, 0, 3.6, '#a39b8e', '#8b8377', '#bdb6aa'); for (let j = 12.1; j < SE; j += .42) { const [a, b] = iso(SI + .2, j, 1.8); P(a, b, '#6f685e', 1, 1); const [c2, d2] = iso(SI + .2, j + .2, 3); P(c2, d2, '#6f685e', 1, 1); } q([iso(SI + .2, 11.95, 1.8), iso(SI + .2, SE, 1.8), iso(SI + .2, SE, 1.5), iso(SI + .2, 11.95, 1.5)], '#8b8377'); }   // 海堤靠別館這段改成矮石垣（沿別館院子的東邊到最前面）
      }
      if (lv >= 9) {   // 玖「望樓宅邸」、拾「絆・大宅」（2026-12-18 接進遊戲，企劃 lv9-10.md 第五節；照樣張 door-lv910.js 改到現在捌的院子：院子寬到 i 9.2、內灣從 9.7 開始，樣張的 j 全部往南挪 1 格）
        //   玖：別館院子南邊竹籬開門，飛石走到南翼北面的玄關；望樓（西，塔頂一圈往外懸出的木平台）；南翼（白色平屋頂：圖書室、宴會廳）最東邊一段是玻璃的溫室花園（島上、屋內一樣 3:1）；石垣外面一條公共步道（木棧道，架在水上），宴會的客人走這條
        //   拾：再往南一棟絆・大宅（正門在門廳東端：四根白柱的門廊、門正上方朱色「絆」匾、中間主棟比兩翼高一截、上面一座圓頂），步道接到大宅東北角的前庭（大門 → 噴水池 → 步道一直線）；私人棧橋從步道伸進內灣：直直一條長棧橋、最後一塊平台，小艇靠在平台南邊
        // 第一段審稿（2026-12-18）：晚上亮的窗、溫室、圓頂、天窗只亮在白天看得到的那幾顆（litLater：畫完那一刻記一張畫面，最後白天畫面跟它一樣的地方才沒被後面的東西蓋住）；光暈縮小跟捌一樣
        const glowAt = (i, j, zz, r, al) => { if (night) emit.push(() => { const [a, b] = iso(i, j, zz); glow(a, b, r, '255,214,150', al); }); };
        const litLater = (maskF, litF) => { if (!night) return; const snap = x.getImageData(0, 0, W, H).data, mc = document.createElement('canvas'); mc.width = W; mc.height = H; const L0 = x; x = mc.getContext('2d'); maskF(); x = L0;
          lit.push(['fn', () => { const md = mc.getContext('2d').getImageData(0, 0, W, H).data, tc = document.createElement('canvas'); tc.width = W; tc.height = H; const L1 = x; x = tc.getContext('2d'); litF();
            const im = x.getImageData(0, 0, W, H), d = im.data; for (let k = 0; k < d.length; k += 4) { if (!d[k + 3]) continue; if (!md[k + 3] || !dayPix || dayPix[k] !== snap[k] || dayPix[k + 1] !== snap[k + 1] || dayPix[k + 2] !== snap[k + 2]) d[k + 3] = 0; }
            x.putImageData(im, 0, 0); x = L1; x.drawImage(tc, 0, 0, W, H); }]); };
        const WINS = [], winR = (at, a0, a1, z0, z1, arch) => { rect(at, a0 - .03, a1 + .03, z0 - .5, z1 + .5, '#f4f2ee'); rect(at, a0, a1, z0, z1, '#9cc8d8'); rect(at, a0 + .04, a0 + .09, z0 + .6, z1 - .6, '#dff0f5');
          if (arch) { const m = (a0 + a1) / 2; [[.03, 1], [.08, 2], [.14, 2.6]].forEach(([d, h]) => { rect(at, a0 - .03 + d, a1 + .03 - d, z1 + .5, z1 + .5 + h, '#f4f2ee'); rect(at, a0 + d, a1 - d, z1, z1 + h - .3, '#9cc8d8'); }); rect(at, m - .02, m + .02, z0, z1 + 2.3, '#f4f2ee'); }   // 宴會廳：上緣半圓拱
          WINS.push([at, a0, a1, z0, z1 + (arch ? 2.3 : 0)]); };   // 第二段審稿：窗不另外加光暈（被門廳擋住的窗，光暈會變成一團白煙）
        const lampPost = (i, j, h = 9) => { box(i - .04, j - .04, i + .04, j + .04, 0, h, '#3d4246', '#2e3236'); box(i - .1, j - .1, i + .1, j + .1, h, h + 2, night ? '#ffe3a0' : '#e9dfc8', night ? '#f0c878' : '#d6ccb4'); box(i - .12, j - .12, i + .12, j + .12, h + 2, h + 2.6, '#3d4246'); glowAt(i, j, h + 1, 9, .5); };
        [[2.8, 16.95], [2.7, 17.55], [2.75, 18.15]].forEach(([i, j], k) => { top(i - .22, j - .16, i + .22, j + .16, .32, '#8b8377'); top(i - .22, j - .16, i + .17, j + .1, .36, k % 2 ? '#b5ad9f' : '#bdb6aa'); });   // 竹籬門口到南翼北面玄關的飛石（主人走的）
        // 公共步道：石垣外面一條木棧道（i 9.75～10.1），架在內灣的水上，從主屋甲板南邊一路往南；玖到南翼東邊的側門，拾接到大宅東北角的前庭
        const B0 = 9.75, B1 = 10.1, WE = lv >= 10 ? 22.6 : 20.2;
        { for (let j = 12.2; j < WE; j += 1.2) box(B0 + .05, j, B0 + .1, j + .05, -5, 1, '#4a3020', '#3e2818'), box(B1 - .1, j, B1 - .05, j + .05, -5, 1, '#4a3020', '#3e2818');
          box(B0, 12.0, B1, WE, .4, 1.2, '#9a6a40', '#7c5230', '#b07f50'); for (let j = 12.1; j < WE; j += .22) top(B0, j, B1, j + .03, 1.21, '#8a5a36');
          for (let j = 13; j < WE - .4; j += 2.2) { lampPost(B1 - .05, j, 8); if (NY) NY.walk(B1 - .05, [j], 9); }
          box(8.9, 19.35, B0, 19.8, .2, .9, '#b07f50', '#8a5a36');   // 接到南翼東邊側門（溫室東面）的一小段
        }
        // 望樓：i 1.3～2.3、j 17.4～18.4，石砌方塔 46 顆高；塔頂一圈往外懸出的木平台（底下一排托架撐著，比塔身大一圈，屋內的塔頂 10×10），平台邊一圈石頭色女兒牆、凹口；細窗晚上亮；旗桿（玖白旗，拾朱色旗）
        { const A0 = 1.3, A1 = 2.3, B0 = 17.4, B1 = 18.4, TZ = 46, O = .28, P0 = A0 - O, P1 = A1 + O, Q0 = B0 - O, Q1 = B1 + O, PZ = TZ + 1.6;
          shadow(A0, B0, A1, B1, 1.6);
          box(A0, B0, A1, B1, 0, TZ, '#d6d0c2', '#b8b1a2', '#e2ddd0');
          for (let zz = 3; zz < TZ - 2; zz += 3) { rect(onY(B1), A0, A1, zz, zz + .3, '#c4bdae'); rect(onX(A1), B0, B1, zz, zz + .3, '#a39b8e'); const o2 = Math.floor(zz / 3) % 2 ? .25 : .5; rect(onY(B1), A0 + o2 - .02, A0 + o2 + .02, zz - 3, zz, '#c4bdae'); rect(onY(B1), A0 + o2 + .5 - .02, A0 + o2 + .5 + .02, zz - 3, zz, '#c4bdae'); }
          const slits = [[onY(B1), (A0 + A1) / 2, 16], [onY(B1), (A0 + A1) / 2, 28], [onX(A1), (B0 + B1) / 2, 22], [onX(A1), (B0 + B1) / 2, 35]];
          slits.forEach(([at, m, zz]) => rect(at, m - .1, m + .1, zz, zz + 5, '#3a3a40'));
          litLater(() => slits.forEach(([at, m, zz]) => rect(at, m - .1, m + .1, zz, zz + 5, '#000')), () => slits.forEach(([at, m, zz]) => { rect(at, m - .1, m + .1, zz, zz + 5, '#ffd98a'); rect(at, m - .1, m + .1, zz + 4.2, zz + 5, '#ffe9b0'); }));
          for (let t = A0 + .1; t < A1; t += .3) { box(t, B1, t + .1, B1 + O - .02, TZ - 5, TZ - 1.4, '#7c5230', '#5e3c22'); }   // 托架（南面、東面一排）
          for (let t = B0 + .1; t < B1; t += .3) { box(A1, t, A1 + O - .02, t + .1, TZ - 5, TZ - 1.4, '#7c5230', '#5e3c22'); }
          box(P0, Q0, P1, Q1, TZ - 1.4, TZ, '#8a5a36', '#6e4528', '#a8784a'); for (let t = P0 + .12; t < P1; t += .18) top(t, Q0, t + .03, Q1, TZ + .01, '#8a5a36');   // 懸出的木平台
          box(P0, Q1 - .16, P1, Q1, TZ, PZ + 2, '#cfc8b8', '#b8b1a2', '#ddd7c9'); box(P1 - .16, Q0, P1, Q1, TZ, PZ + 2, '#cfc8b8', '#a39b8e', '#ddd7c9');   // 女兒牆（石頭色、加粗）
          box(P0, Q0, P0 + .16, Q1, TZ, PZ + 2, '#cfc8b8', '#b8b1a2', '#ddd7c9'); box(P0, Q0, P1, Q0 + .16, TZ, PZ + 2, '#cfc8b8', '#b8b1a2', '#ddd7c9');
          for (let t = P0; t < P1 - .05; t += .3) if (Math.round((t - P0) / .3) % 2 === 0) box(t, Q1 - .16, t + .16, Q1, PZ + 2, PZ + 4, '#cfc8b8', '#b8b1a2', '#ddd7c9');
          for (let t = Q0; t < Q1 - .05; t += .3) if (Math.round((t - Q0) / .3) % 2 === 0) box(P1 - .16, t, P1, t + .16, PZ + 2, PZ + 4, '#cfc8b8', '#a39b8e', '#ddd7c9');
          const fi = P0 + .3, fj = Q0 + .3; box(fi - .02, fj - .02, fi + .02, fj + .02, TZ, TZ + 18, '#5a5f63');
          const flag = lv >= 10 ? '#b33a2f' : '#f3f1ec'; q([iso(fi, fj, TZ + 18), iso(fi + .7, fj, TZ + 16.5), iso(fi + .7, fj, TZ + 13), iso(fi, fj, TZ + 14.5)], flag); q([iso(fi, fj, TZ + 14.5), iso(fi + .7, fj, TZ + 13), iso(fi + .7, fj, TZ + 12.6), iso(fi, fj, TZ + 14.1)], sh(flag, -.2));
          if (night) { lit.push(['fn', () => { const [a, b] = iso(P1 - .3, Q1 - .3, PZ + 3); P(a - 1, b - 2, '#fff0c4', 2, 2); }]); glowAt(P1 - .3, Q1 - .3, PZ + 3, 9, .45); }
        }
        // 南翼：白色那段 i .6～6.6（圖書室、宴會廳）、j 18.7～21.0，平屋頂（女兒牆＋一道淺色線腳、天窗）；南面圖書室兩扇窗、中間一扇門、宴會廳四扇半圓拱高窗；北面玄關雨遮
        { const A0 = .6, A1 = 6.6, B0 = 18.7, B1 = 21.0, HZ = 15;
          shadow(A0, B0, 8.9, B1, 1.3);
          siding(onY(B1), A0, A1, 0, HZ, '#f1eee6');
          box(A0, B0, A1, B1, HZ, HZ + .1, '#dedad1', '#cfcac0', '#e6e2d9'); box(A0, B1 - .12, A1, B1, HZ, HZ + 2, '#f3f1ec', '#dedad1', '#f8f6f1');
          rect(onY(B1), A0, A1, HZ - 1.1, HZ - .5, '#fbfaf6'); rect(onY(B1), A0, A1, HZ - 1.5, HZ - 1.1, '#d6d0c2');   // 女兒牆下一道淺色線腳
          const SKY = () => { top(A0 + .25, B0 + .3, A0 + 1.35, B0 + 1.4, HZ + .15, '#000'); top(3.0, B0 + .5, 6.2, B0 + 1.2, HZ + .15, '#000'); };   // 天窗的範圍（晚上亮的遮罩）
          top(A0 + .25, B0 + .3, A0 + 1.35, B0 + 1.4, HZ + .15, '#9ccbd8'); top(3.0, B0 + .5, 6.2, B0 + 1.2, HZ + .15, '#9ccbd8'); for (let t = 3.0; t < 6.2; t += .3) top(t, B0 + .5, t + .04, B0 + 1.2, HZ + .2, '#f0f0ec');
          winR(onY(B1), .9, 1.4, 5, 11); winR(onY(B1), 1.6, 2.1, 5, 11);
          rect(onY(B1), 2.25, 2.55, 0, 9, '#5e3c22'); rect(onY(B1), 2.28, 2.52, .5, 8.5, '#8a5a36');
          [2.95, 3.85, 4.75, 5.65].forEach(i => winR(onY(B1), i, i + .48, 2.5, 10.5, true));   // 宴會廳：四扇半圓拱高窗
          box(2.2, B0 - .3, 3.2, B0, 9.5, 10.3, '#f3f1ec', '#dedad1'); glowAt(2.7, B0 - .1, 9, 7, .35);   // 北面玄關雨遮（飛石走到這裡）
          litLater(() => { WINS.forEach(([at, a0, a1, z0, z1]) => rect(at, a0, a1, z0, z1, '#000')); SKY(); }, () => { WINS.forEach(([at, a0, a1, z0, z1]) => { rect(at, a0, a1, z0, z1, '#ffd98a'); rect(at, a0, a1, z1 - .8, z1, '#ffe9b0'); }); top(A0 + .25, B0 + .3, A0 + 1.35, B0 + 1.4, HZ + .15, '#f6dc9a'); top(3.0, B0 + .5, 6.2, B0 + 1.2, HZ + .15, '#f6dc9a'); });
        }
        // 溫室花園：南翼最東邊那段 i 6.6～8.9、j 18.7～21.0，玻璃牆看得到裡面的植物，玻璃人字屋頂（屋脊東西向）；東面側門＋雨遮（接步道）；晚上整棟暖黃（跟島上一樣）
        { const A0 = 6.6, A1 = 8.9, B0 = 18.7, B1 = 21.0, WZ = 13, RZ2 = 19, MB = (B0 + B1) / 2;
          [[7.0, 19.2, '#4f8a3a'], [7.9, 19.4, '#5d7c43'], [8.5, 19.1, '#7a9a55'], [7.2, 20.4, '#7a9a55'], [8.2, 20.5, '#4f8a3a']].forEach(([i, j, c2], k) => box(i - .2, j - .2, i + .2, j + .2, 0, 6 + k % 2 * 2, c2, sh(c2, -.2), sh(c2, .15)));
          x.save(); x.globalAlpha = .55; rect(onX(A1), B0, B1, 1.5, WZ, '#b6d8de'); rect(onY(B1), A0, A1, 1.5, WZ, '#c4e0e5'); x.restore(); rect(onX(A1), B0, B1, 0, 1.5, '#dcd6ca'); rect(onY(B1), A0, A1, 0, 1.5, '#e6e1d6');
          for (let t = B0; t <= B1 + .01; t += .38) rect(onX(A1), t - .03, t + .03, 1.5, WZ, '#f0f0ea'); for (let t = A0; t <= A1 + .01; t += .38) rect(onY(B1), t - .03, t + .03, 1.5, WZ, '#f6f6f2'); rect(onX(A1), B0, B1, WZ - .5, WZ, '#f0f0ea'); rect(onY(B1), A0, A1, WZ - .5, WZ, '#f6f6f2');
          const roofS = [iso(A0, MB, RZ2), iso(A1, MB, RZ2), iso(A1, B1, WZ), iso(A0, B1, WZ)], roofN = [iso(A0, B0, WZ), iso(A1, B0, WZ), iso(A1, MB, RZ2), iso(A0, MB, RZ2)];
          q([iso(A1, B0, WZ), iso(A1, B1, WZ), iso(A1, MB, RZ2)], 'rgba(220,238,242,.8)');
          x.save(); x.globalAlpha = .65; q(roofS, '#dff0f4'); q(roofN, '#c6e2e8'); x.restore();
          for (let t = A0; t <= A1 + .01; t += .38) q([iso(t - .03, MB, RZ2), iso(t + .03, MB, RZ2), iso(t + .03, B1, WZ), iso(t - .03, B1, WZ)], '#f6f6f2');
          q([iso(A0, MB - .05, RZ2 + .4), iso(A1, MB - .05, RZ2 + .4), iso(A1, MB + .05, RZ2), iso(A0, MB + .05, RZ2)], '#ffffff'); if (snowy) NAT.faceSnow(x, roofS[0], roofS[1], roofS[2], roofS[3], NT, .22, false);
          litLater(() => { rect(onX(A1), B0, B1, 1.5, WZ, '#000'); rect(onY(B1), A0, A1, 1.5, WZ, '#000'); q(roofS, '#000'); q(roofN, '#000'); q([iso(A1, B0, WZ), iso(A1, B1, WZ), iso(A1, MB, RZ2)], '#000'); },
            () => { x.save(); x.globalAlpha = .72; rect(onX(A1), B0, B1, 1.5, WZ, '#d9b06a'); rect(onY(B1), A0, A1, 1.5, WZ, '#e2bb74'); q(roofS, '#e6c27e'); q(roofN, '#d9b471'); q([iso(A1, B0, WZ), iso(A1, B1, WZ), iso(A1, MB, RZ2)], '#ddb874'); x.restore();   // 第二段審稿：比窗暗一階，留白框和植物剪影
              [[7.0, 19.2, 6], [7.9, 19.4, 8], [8.5, 19.1, 6], [7.2, 20.4, 8], [8.2, 20.5, 6]].forEach(([i, j, h]) => { const [a, b] = iso(i, B1, 1.5); P(a - 3, b - h, '#5a5a32', 6, h); P(a - 2, b - h - 2, '#5a5a32', 4, 2); });   // 植物的剪影
              for (let t = B0; t <= B1 + .01; t += .38) rect(onX(A1), t - .03, t + .03, 1.5, WZ, '#ece4cc'); for (let t = A0; t <= A1 + .01; t += .38) { rect(onY(B1), t - .03, t + .03, 1.5, WZ, '#f0e8d0'); q([iso(t - .03, MB, RZ2), iso(t + .03, MB, RZ2), iso(t + .03, B1, WZ), iso(t - .03, B1, WZ)], '#f0e8d0'); } rect(onX(A1), B0, B1, WZ - .5, WZ, '#ece4cc'); rect(onY(B1), A0, A1, WZ - .5, WZ, '#f0e8d0'); });
          rect(onX(A1), 19.35, 19.8, 0, 9, '#5e3c22'); rect(onX(A1), 19.38, 19.77, .5, 8.5, '#cfe6ef'); box(A1, 19.25, A1 + .3, 19.9, 9.5, 10.3, '#f3f1ec', '#dedad1'); glowAt(A1 + .1, 19.6, 9, 7, .35);   // 東面側門（玻璃門）＋雨遮
          if (night) glowAt(7.8, 20.0, 10, 20, .22);
        }
        [[.5, 21.6, .6], [5.6, 18.0, .5], [7.6, 17.6, .55]].forEach(([i, j, s2]) => shrub(i, j, s2));
        if (lv >= 10) {
          // 私人棧橋（跟島上、屋內一樣的形狀）：從步道（i 10.1）往東一條直直的長棧橋（j 19.45～19.85），最後一塊平台（寬一倍）；平台四角四根燈柱；白色小艇靠在平台南邊
          const P0 = B1, P1 = 12.5, J0 = 19.45, J1 = 19.85, DZ = 1.4, TA = P1, TB = 13.6, TJ0 = 19.25, TJ1 = 20.05;
          if (opt.guestBoat) { const bi0 = 10.5, bi1 = 12.0, bj0 = 17.1, bj1 = 17.6, hull = [iso(bi0, bj0, 0), iso(bi1 - .35, bj0, 0), iso(bi1, (bj0 + bj1) / 2, 0), iso(bi1 - .35, bj1, 0), iso(bi0, bj1, 0)];   // 作客那天：客人的船靠在公共步道東邊、長棧橋北邊的水上（第四段審稿：原本在平台後面被四根燈柱穿過；比棧橋先畫，棧橋在前面；白船身、紅腰線、小小的藍篷），一條繩子綁在步道邊
            q(hull.map(([a, b]) => [a, b + 3]), '#e9e6de'); q(hull.map(([a, b]) => [a, b + 1.5]), '#a8473c'); q(hull.map(([a, b]) => [a, b - 1]), '#f6f4ef'); top(bi0 + .2, bj0 + .1, bi1 - .5, bj1 - .1, 1.2, '#c49a6c'); box(bi0 + .4, bj0 + .12, bi0 + 1.0, bj1 - .12, 1, 4, '#45557a', '#2f4166', '#5a6a8a');
            { const [a0, b0] = iso(10.12, 17.35, 1), [a1, b1] = iso(bi0 + .05, 17.35, 2); for (let k = 0; k <= 5; k++) P(a0 + (a1 - a0) * k / 5, b0 + (b1 - b0) * k / 5 + Math.sin(k / 5 * Math.PI), '#c9b48a'); } }
          for (let i = P0 + .3; i < P1; i += .8) [J0 + .05, J1 - .05].forEach(j => box(i - .05, j - .05, i + .05, j + .05, -6, DZ, '#4a3020', '#3e2818'));
          for (let i = TA + .1; i <= TB; i += .5) [TJ0 + .05, TJ1 - .05].forEach(j => box(i - .05, j - .05, i + .05, j + .05, -6, DZ, '#4a3020', '#3e2818'));
          q([iso(P0, J1 + .12, -.5), iso(TA, J1 + .12, -.5), iso(TA, J1 + .4, -.5), iso(P0, J1 + .4, -.5)], 'rgba(20,40,60,.22)');
          box(P0, J0, P1, J1, DZ - .8, DZ, '#9a6a40', '#7c5230', '#b07f50'); for (let i = P0 + .15; i < P1; i += .3) top(i, J0, i + .03, J1, DZ + .01, '#8a5a36');
          box(TA, TJ0, TB, TJ1, DZ - .8, DZ, '#9a6a40', '#7c5230', '#b07f50'); for (let i = TA + .15; i < TB; i += .3) top(i, TJ0, i + .03, TJ1, DZ + .01, '#8a5a36');
          { const bi0 = 11.8, bi1 = 13.7, bj0 = 20.3, bj1 = 20.9, hull = [iso(bi0, bj0, 0), iso(bi1 - .4, bj0, 0), iso(bi1, (bj0 + bj1) / 2, 0), iso(bi1 - .4, bj1, 0), iso(bi0, bj1, 0)];
            q(hull.map(([a, b]) => [a, b + 3]), '#e9e6de'); q(hull.map(([a, b]) => [a, b + 1.5]), '#2f4166'); q(hull.map(([a, b]) => [a, b - 1]), '#f6f4ef'); top(bi0 + .2, bj0 + .12, bi1 - .6, bj1 - .12, 1.2, '#b07f50'); box(bi0 + .5, bj0 + .15, bi0 + 1.3, bj1 - .15, 1, 4.5, '#f6f4ef', '#dedad1', '#cfe6ef'); if (n2 && snowy) { snowTop(bi0 + .5, bj0 + .15, bi0 + 1.3, bj1 - .15, 4.5, .85); snowTop(bi0 + 1.32, bj0 + .14, bi1 - .6, bj1 - .14, 1.3, .6); }   // 船頂、甲板積雪（2026-12-24）
            const [a0, b0] = iso(13.2, TJ1, DZ + 2), [a1, b1] = iso(13.0, bj0 + .12, 2); for (let k = 0; k <= 8; k++) P(a0 + (a1 - a0) * k / 8, b0 + (b1 - b0) * k / 8 + Math.sin(k / 8 * Math.PI), '#c9b48a'); }
          const lampP = (i, j) => { box(i - .04, j - .04, i + .04, j + .04, DZ, DZ + 9, '#3d4246', '#2e3236'); box(i - .1, j - .1, i + .1, j + .1, DZ + 9, DZ + 11, night ? '#ffe3a0' : '#e9dfc8', night ? '#f0c878' : '#d6ccb4'); box(i - .12, j - .12, i + .12, j + .12, DZ + 11, DZ + 11.6, '#3d4246');
            if (night) emit.push(() => { const [a, b] = iso(i, j, DZ + 10); glow(a, b, 9, '255,214,150', .5); const [wa, wb] = iso(i, j + .9, 0); x.save(); x.globalAlpha = .5; x.fillStyle = '#ffd98a'; for (let k = 0; k < 5; k++) x.fillRect(Math.round(wa) - 2 + (k % 2), Math.round(wb) + k * 2, 3 - (k % 2), 1); x.restore(); }); };
          [[TA + .1, TJ0 + .1], [TB - .1, TJ0 + .1], [TA + .1, TJ1 - .1], [TB - .1, TJ1 - .1]].forEach(([i, j]) => lampP(i, j));   // 只留平台四角（第一段審稿：燈柱減半、不壓到小艇）
          box(TB - .38, TJ1 - .38, TB - .22, TJ1 - .22, DZ, DZ + 2.4, '#3d4246', '#2e3236', '#5a5f63');
          box(9.7, 22.05, B0, 22.55, .2, .9, '#b07f50', '#8a5a36');   // 步道往西接進前庭（正對噴水池、大門）
          // 絆・大宅（第二輪審稿：正門不開在東翼書房，改在主棟往北接出去的門廳東端）：主棟 i 2.6～5.4、j 23.1～26.0（第一段審稿：比兩翼高一截）；西翼 i .2～2.6（大宅客房）；東翼（主人書房）i 5.4～7.6、j 23.6～26.0；門廳 i 3.2～6.6、j 21.5～23.1
          const G0 = 23.1, G1 = 26.0, WZ = 24, CZ = 40, EW = 7.6;
          const WM = [], winM = (at, a0, a1, z0, z1) => { rect(at, a0 - .03, a1 + .03, z0 - .5, z1 + .5, '#f4f2ee'); rect(at, a0, a1, z0, z1, '#9cc8d8'); rect(at, a0 + .04, a0 + .09, z0 + .6, z1 - .6, '#dff0f5'); WM.push([at, a0, a1, z0, z1]); };   // 大宅的窗：晚上只有窗發光，牆照夜色調暗；照 litLater 只亮在看得到的地方（第三段審稿：信箱前面的窗不能畫到信箱上）   // 大宅的窗：晚上只有窗發光，牆照夜色調暗（前面沒有東西擋）
          shadow(.2, G0, EW, G1, .9);
          const wing = (a0, a1, g0) => { siding(onY(G1), a0, a1, 0, WZ, '#f1eee6'); siding(onX(a1), g0, G1, 0, WZ, '#dedad1'); box(a0, g0, a1, G1, WZ, WZ + .1, '#dedad1', '#cfcac0', '#e6e2d9'); box(a0, G1 - .14, a1, G1, WZ, WZ + 2.6, '#f3f1ec', '#dedad1', '#f8f6f1'); box(a1 - .14, g0, a1, G1, WZ, WZ + 2.6, '#f3f1ec', '#dedad1', '#f8f6f1');
            rect(onY(G1), a0, a1, 11.6, 12.4, '#e2ddd4'); for (const zz of [3, 14]) for (let i = a0 + .3; i < a1 - .35; i += .6) winM(onY(G1), i, i + .36, zz, zz + 7); };
          // 門廳（主棟往北接出去，絆之大廳的玄關）：白牆、平屋頂、金色細邊；兩個天窗開在東段（主棟、東翼後面擋不到的地方，家門口看得到）
          { const A0 = 3.2, A1 = 6.6, B0 = 21.5, B1 = G0, HZ = 22, SK = [[5.7, 21.7, 6.4, 22.15], [5.7, 22.4, 6.4, 22.85]];
            siding(onX(A1), B0, B1, 0, HZ, '#e2ddd4'); box(A0, B0, A1, B1, HZ, HZ + .1, '#dedad1', '#cfcac0', '#e6e2d9'); box(A1 - .14, B0, A1, B1, HZ, HZ + 2.4, '#f3f1ec', '#dedad1', '#f8f6f1'); rect(onX(A1), B0, B1, HZ + 1.8, HZ + 2.4, '#c9a24a');
            SK.forEach(([a0, b0, a1, b1]) => { top(a0 - .06, b0 - .06, a1 + .06, b1 + .06, HZ + .12, '#f3f1ec'); top(a0, b0, a1, b1, HZ + .16, '#9ccbd8'); });
            litLater(() => SK.forEach(([a0, b0, a1, b1]) => top(a0, b0, a1, b1, HZ + .16, '#000')), () => SK.forEach(([a0, b0, a1, b1]) => top(a0, b0, a1, b1, HZ + .16, '#f6dc9a'))); }
          wing(.2, 2.6, G0);
          { const A0 = 2.6, A1 = 5.4; siding(onY(G1), A0, A1, 0, CZ, '#f4f1ea'); siding(onX(A1), G0, G1, 0, CZ, '#e2ddd4');
            for (let i = A0 + .3; i < A1 - .4; i += .8) winM(onY(G1), i, i + .5, 2, 30);   // 三扇大落地窗（絆之大廳）
            rect(onY(G1), A0, A1, CZ - 1.6, CZ, '#c9a24a'); rect(onX(A1), G0, G1, CZ - 1.6, CZ, '#b8913a');
            const RO = .3, RY = (G0 + G1) / 2, RZ = CZ + 14, rL = A0 + 1.1, rR = A1 - 1.1;
            q([iso(A0 - RO, G0 - RO, CZ), iso(A1 + RO, G0 - RO, CZ), iso(rR, RY, RZ), iso(rL, RY, RZ)], '#626d77');
            q([iso(A1 + RO, G0 - RO, CZ), iso(A1 + RO, G1 + RO, CZ), iso(rR, RY, RZ)], '#4f5962');
            q([iso(A0 - RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ), iso(rR, RY, RZ), iso(rL, RY, RZ)], '#76828c');
            for (let k = 1; k < 5; k++) { const t = k / 5; q([iso(rL - t * (rL - A0 + RO), RY + t * (G1 + RO - RY), RZ + t * (CZ - RZ)), iso(rR + t * (A1 + RO - rR), RY + t * (G1 + RO - RY), RZ + t * (CZ - RZ)), iso(rR + t * (A1 + RO - rR), RY + t * (G1 + RO - RY) + .04, RZ + t * (CZ - RZ) - .6), iso(rL - t * (rL - A0 + RO), RY + t * (G1 + RO - RY) + .04, RZ + t * (CZ - RZ) - .6)], '#6b767f'); }
            q([iso(A0 - RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ - 2.4), iso(A0 - RO, G1 + RO, CZ - 2.4)], '#6f9a8a'); q([iso(A1 + RO, G0 - RO, CZ), iso(A1 + RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ - 2.4), iso(A1 + RO, G0 - RO, CZ - 2.4)], '#5a8274');   // 銅綠屋簷（加粗）
            q([iso(A0 - RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ), iso(A1 + RO, G1 + RO, CZ - .5), iso(A0 - RO, G1 + RO, CZ - .5)], '#8fb8a8');
            [[A0 - RO, G1 + RO, rL], [A1 + RO, G1 + RO, rR], [A1 + RO, G0 - RO, rR]].forEach(([i, j, rx]) => { const [a, b] = iso(i, j, CZ), [c2, d2] = iso(rx, RY, RZ); x.save(); x.strokeStyle = '#c9a24a'; x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d2); x.stroke(); x.restore(); });
            q([iso(rL, RY, RZ + .6), iso(rR, RY, RZ + .6), iso(rR, RY, RZ), iso(rL, RY, RZ)], '#c9a24a');
            if (snowy) { NAT.faceSnow(x, iso(rR, RY, RZ), iso(rR, RY, RZ), iso(A1 + RO, G1 + RO, CZ), iso(A1 + RO, G0 - RO, CZ), NT, .16); NAT.faceSnow(x, iso(rL, RY, RZ + 1), iso(rR, RY, RZ + 1), iso(A1 + RO, G1 + RO, CZ), iso(A0 - RO, G1 + RO, CZ), NT); }
            const DC = [(A0 + A1) / 2, RY], DR = .7, DH = 11, dome = lit2 => { for (let zz = 0; zz < DH; zz += .5) { const rr = DR * Math.sqrt(1 - (zz / DH) ** 2), pts = []; for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; pts.push(iso(DC[0] + Math.cos(t) * rr, DC[1] + Math.sin(t) * rr, RZ - 3 + zz)); } q(pts, lit2 ? (zz < 1.2 ? '#c8a060' : zz < 8 ? '#f2d898' : '#fbe6b0') : zz < 1.2 ? '#6f9a8a' : zz < 8 ? '#c6e2e8' : '#dff0f4'); }
              for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2; for (let zz = 1.2; zz < DH - .5; zz += .5) { const rr = DR * Math.sqrt(1 - (zz / DH) ** 2), [a, b] = iso(DC[0] + Math.cos(t) * rr, DC[1] + Math.sin(t) * rr, RZ - 3 + zz); if (Math.sin(t) > -.3 || Math.cos(t) > .3) P(a, b, lit2 ? '#d8b070' : '#f6f6f2'); } } };
            dome(false); litLater(() => dome(false), () => dome(true));   // 圓頂：晚上整顆暖黃（跟島上一樣）
            box(DC[0] - .07, DC[1] - .07, DC[0] + .07, DC[1] + .07, RZ + DH - 3.5, RZ + DH - .5, '#c9a24a', '#a8862e', '#e6cc86'); { const [a, b] = iso(DC[0], DC[1], RZ + DH - .4); P(a - 1, b - 1, '#fff6d8', 2, 2); }
            if (night) emit.push(() => { const [a, b] = iso(DC[0], DC[1], RZ + 3); glow(a, b, 13, '255,214,150', .35); });
          }
          wing(5.4, EW, 23.6);
          litLater(() => WM.forEach(([at, a0, a1, z0, z1]) => rect(at, a0, a1, z0, z1, '#000')), () => WM.forEach(([at, a0, a1, z0, z1]) => { rect(at, a0, a1, z0, z1, '#ffd98a'); rect(at, a0, a1, z1 - .8, z1, '#ffe9b0'); }));
          { const ci = 6.9, cj = 24.1; box(ci - .22, cj - .22, ci + .22, cj + .22, WZ, WZ + 11, '#cfc8b8', '#b8b1a2', '#ddd7c9'); box(ci - .28, cj - .28, ci + .28, cj + .28, WZ + 11, WZ + 12.2, '#b8b1a2'); top(ci - .15, cj - .15, ci + .15, cj + .15, WZ + 12.25, '#3a3330');   // 東翼（主人書房）屋頂：壁爐的石砌煙囪
            if (!night) [[0, 15, 2.6], [.3, 18.5, 3.2], [.65, 22, 3.8]].forEach(([d, zz, s2]) => { const [a, b] = iso(ci + d, cj - d, WZ + zz); x.fillStyle = 'rgba(236,236,232,.7)'; x.beginPath(); x.ellipse(a, b, s2, s2 * .7, 0, 0, Math.PI * 2); x.fill(); });
            else lit.push(['fn', () => { const [a, b] = iso(ci, cj, WZ + 12.25); P(a - 1, b - 1, '#f08a2c', 2, 1); }]); }   // 晚上：煙囪口一個 2×1 小火點
          // 正門：門廳東端的門廊（四根白柱、平頂、上面一道矮牆），門正上方一塊金框朱色「絆」匾（手點的像素字），兩側各一盞燈照它；深色木雙開門
          { const A1 = 6.6, M0 = 21.6, M1 = 23.0, PI = 7.2, PZ = 18, MC = (M0 + M1) / 2;
            rect(onX(A1), MC - .32, MC + .32, 0, 13, '#5e3c22'); rect(onX(A1), MC - .28, MC - .02, .5, 12.4, '#7c5230'); rect(onX(A1), MC + .02, MC + .28, .5, 12.4, '#7c5230'); rect(onX(A1), MC - .04, MC + .04, 6, 8, '#d4b04a');
            box(A1, M0, PI, M1, 0, .6, '#e2ddd4', '#cfc8b8', '#efebe3');
            [M0 + .1, M0 + .5, M1 - .5, M1 - .1].forEach(j => box(PI - .2, j - .06, PI - .08, j + .06, .6, PZ, '#f6f4ee', '#dedad1'));
            box(A1, M0 - .06, PI + .06, M1 + .06, PZ, PZ + 2.4, '#f3f1ec', '#dedad1', '#f8f6f1'); rect(onX(PI + .06), M0 - .06, M1 + .06, PZ + 2, PZ + 2.4, '#c9a24a');
            box(A1 + .2, M0 + .05, PI + .06, M1 - .05, PZ + 2.4, PZ + 17, '#f3f1ec', '#dedad1', '#f8f6f1');   // 門廊上面一道矮牆（匾掛在這裡）
            rect(onX(PI + .06), MC - .62, MC + .62, PZ + 3.2, PZ + 15.8, '#c9a24a'); rect(onX(PI + .06), MC - .55, MC + .55, PZ + 4, PZ + 15, '#b33a2f');   // 朱色「絆」匾
            { const GL = ['..X..', '.X...', 'X..X.', '.XX..', 'XXXXX', '..X..', 'X.X.X', '..X..', '..X..'], GR = ['X...X', '.X.X.', '..X..', '.XXX.', '..X..', 'XXXXX', '..X..', '..X..', '..X..'], G = GL.map((l, r) => l + '.' + GR[r]), jL = MC + 11 / 24;   // 手點的「絆」（左糸右半，11×9，跟著牆斜）
              G.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== 'X') return; const [a, b] = iso(PI + .07, jL - (c + .5) / TW, PZ + 14 - r); P(Math.floor(a), Math.floor(b), '#f6efe0'); })); }
            [MC - .72, MC + .72].forEach(j => { rect(onX(PI + .06), j - .05, j + .05, PZ + 14.6, PZ + 15.6, '#3d4246'); rect(onX(PI + .06), j - .08, j + .08, PZ + 13.6, PZ + 14.6, night ? '#ffe3a0' : '#e9dfc8'); if (night) emit.push(() => { const [a, b] = iso(PI + .06, j, PZ + 14); glow(a, b, 7, '255,214,150', .45); const [c2, d2] = iso(PI + .06, MC, PZ + 9.5); glow(c2, d2, 6, '255,200,150', .15); }); });   // 匾兩側兩盞燈
            glowAt(PI, M0 + .2, 12, 6, .3); glowAt(PI, M1 - .2, 12, 6, .3); ny('gate');
            // 前庭在大宅東北角（i 7.75～9.7、j 21.75～25.4）：碎石、圓形噴水池（正對大門、步道從東邊對著它接進來）、一對燈柱挪到門廊兩旁
            top(PI, 21.75, 9.7, 22.85, .05, '#d6cfc0'); top(7.75, 22.85, 9.7, 25.4, .05, '#d6cfc0'); for (let k = 0; k < 80; k++) { const i = PI + hash(k, 77) * (9.7 - PI), j = 21.75 + hash(77, k) * 3.65; if (j > 22.85 && i < 7.75) continue; const [a, b] = iso(i, j, .06); P(a, b, '#bdb6aa'); }
            { const ci = 8.6, cj = MC; for (let zz = 0; zz < 2.4; zz += .4) { const pts = []; for (let k = 0; k < 20; k++) { const t = k / 20 * Math.PI * 2; pts.push(iso(ci + Math.cos(t) * .42, cj + Math.sin(t) * .42, zz)); } q(pts, zz > 2 ? '#d6d0c2' : '#b8b1a2'); } const pts = []; for (let k = 0; k < 20; k++) { const t = k / 20 * Math.PI * 2; pts.push(iso(ci + Math.cos(t) * .32, cj + Math.sin(t) * .32, 2.4)); } q(pts, '#7fc6d2'); box(ci - .05, cj - .05, ci + .05, cj + .05, 2.4, 6, '#cfc8b8'); }
            lampPost(7.42, 21.3, 10); lampPost(7.5, 23.35, 10); ny('gateYard');
            [[9.5, 23.3]].forEach(([i, j]) => { box(i - .14, j - .14, i + .14, j + .14, 0, 1.6, '#c9c2b2', '#b8b1a2'); for (let k = 0; k < 4; k++) { const rr = .2 - k * .045; box(i - rr, j - rr, i + rr, j + rr, 1.6 + k * 2.2, 3.8 + k * 2.2, '#4a6634', '#3d5630', '#5d7c43'); } });
            // 拾的家門口往西南取景，主屋的信箱、小日記、大門都在畫面外：大宅這邊另外一組（前庭南段一張小桌放小日記、旁邊一個白色信箱）；大門、前夫的腳印改到大宅的正門
            { const tz = smallTable(5.6, 26.95, .2, '#d6d1c7'); diary(5.7, 27.0, tz); }   // 第二段審稿：搬到大宅東翼南邊的草地，前庭只留噴水池和朋友
            mailbox(6.9, 27.0);
            const fA = (j, zz) => iso(A1, j, zz); spot('door', (() => { const [c0, c1] = fA(MC, 6.5); return [c0 - 10, c1 - 10, 20, 19]; })());
            doorFoot = { foot: fA(MC, 0), top: fA(MC, 13), w: Math.abs(fA(MC + .32, 0)[0] - fA(MC - .32, 0)[0]), bl: fA(MC + .32, 0), br: fA(MC - .32, 0), tl: fA(MC + .32, 13), tr: fA(MC - .32, 13), east: 1 };   // 門在東面：腳印從東邊（步道口）走過來
          }
          // 南邊：石露台、窄窄一條花園（樹籬）
          top(.5, G1, 3.4, G1 + .45, .2, '#d6d0c2'); for (const jj of [26.8, 27.4]) for (let i = .8; i < 3.1; i += .45) box(i, jj, i + .3, jj + .3, 0, 1.8, '#4a6634', '#3d5630', '#5d7c43');
        }
      }
      { const HS = x.getImageData(0, 0, W, H), d = HS.data; for (let k = 0; k < d.length; k += 4) { const same = d[k] === GS[k] && d[k + 1] === GS[k + 1] && d[k + 2] === GS[k + 2] && d[k + 3] === GS[k + 3]; d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = same ? 0 : 255; } houseMask = document.createElement('canvas'); houseMask.width = W; houseMask.height = H; houseMask.getContext('2d').putImageData(HS, 0, 0); }
    }
    // ---------- 夜晚：調暗後貼到夜空上，再把燈畫亮 ----------
    if (night && lv >= 7) dayPix = x.getImageData(0, 0, W, H).data;
    if (nyCv && nyB[2] > nyB[0]) { nyB[0] = Math.max(0, nyB[0]); nyB[1] = Math.max(0, nyB[1]); nyB[2] = Math.min(W, nyB[2]); nyB[3] = Math.min(H, nyB[3]); nyDay = x.getImageData(nyB[0], nyB[1], nyB[2] - nyB[0], nyB[3] - nyB[1]).data; }   // 只看過年的東西那一塊，手機少算一點
    if (night) { x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(16,22,58,.6)'; x.fillRect(0, 0, W, H); x.restore(); }
    main.imageSmoothingEnabled = false; main.drawImage(off, 0, 0); x = main;
    if (night) {
      // 燈的光先畫在另一張，只留在島和房子上（原本別墅的光暈蓋到海上）、扣掉屋頂和陽台頂（燈在屋簷下，照不到屋頂上面），再疊上去
      const gl = document.createElement('canvas'); gl.width = W; gl.height = H; x = gl.getContext('2d');
      emit.forEach(e => e());
      x.globalCompositeOperation = 'destination-in'; x.drawImage(off, 0, 0);
      x.globalCompositeOperation = 'destination-out'; roofs.forEach(pts => poly(x, pts, '#000'));
      x = main; x.save(); x.globalCompositeOperation = 'lighter'; x.drawImage(gl, 0, 0); x.restore();
      let nyKeep = null; if (nyDay) {   // 過年的東西：只留白天真的看得到的那幾顆，先把現在（調暗、加了光暈）的樣子剪下來，窗戶點亮以後貼回去
        const [x0, y0, x1, y1] = nyB, w = x1 - x0, h = y1 - y0, im = nyC2.getImageData(x0, y0, w, h), d = im.data; for (let k = 0; k < d.length; k += 4) if (d[k + 3] && (d[k] !== nyDay[k] || d[k + 1] !== nyDay[k + 1] || d[k + 2] !== nyDay[k + 2])) d[k + 3] = 0;
        const kc = document.createElement('canvas'); kc.width = w; kc.height = h; const kx = kc.getContext('2d'); kx.putImageData(im, 0, 0); kx.globalCompositeOperation = 'source-in'; kx.imageSmoothingEnabled = false; kx.drawImage(cv, x0 * z, y0 * z, w * z, h * z, 0, 0, w, h); nyKeep = [kc, x0, y0]; }
      lit.forEach(l => { if (l[0] === 'lamp') { P(l[1] - 1, l[2] - 1, '#fff4d6', 2, 3); return; } if (l[0] === 'fire') { P(l[1] - 3, l[2] - 6, '#f08a2c', 6, 5); P(l[1] - 2, l[2] - 11, '#f2c14e', 4, 6); P(l[1], l[2] - 14, '#fff0c4', 1, 4); return; }
        if (l[0] === 'fn') { l[1](); return; }   // 陸、柒：調暗以後才畫的亮東西（障子、池底燈、燈串）
        if (l[0] === 'pool') { x.save(); x.globalAlpha = .35; poly(x, l[1], '#7fe0ec'); x.restore(); return; }
        const [at, a0, a1, z0, z1, big] = l, R2 = (b0, b1, c0, c1, c) => poly(x, [at(b0, c0), at(b1, c0), at(b1, c1), at(b0, c1)], c);
        R2(a0, a1, z0, z1, '#ffd98a'); R2(a0, a1, z1 - Math.min(3, (z1 - z0) / 4), z1, '#ffe9b0');
        if (big) { for (let t = a0 + 1.2; t < a1 - .2; t += 1.2) R2(t - .04, t + .04, z0, z1, '#7a6a50'); }
        else { const m = (a0 + a1) / 2; R2(m - .04, m + .04, z0, z1, '#7a6a50'); R2(a0, a1, (z0 + z1) / 2, (z0 + z1) / 2 + .8, '#7a6a50'); } });
      if (nyKeep) x.drawImage(...nyKeep); nyLit.forEach(f => f());
    }
    // 來玩的角色：坐在這棟房子的座位上（照前後順序畫，後面的先畫）
    if (opt.debugSeats) seats.forEach(([i, j, zz], n) => { const [a, b] = iso(i, j, zz); x.fillStyle = '#b33a2f'; x.fillRect(a - 3, b - 3, 6, 6); x.fillStyle = '#fff'; x.font = '6px sans-serif'; x.fillText(n, a - 1.6, b + 2); });
    const gspots = [];
    if (lv >= 9 && opt.walker && !night) {   // 玖、拾（2026-12-18）：步道上站一位朋友——最近來蓋過章的那位；沒有全身圖的不拿別的角色代替，放一把撐開的傘＋一雙鞋
      const [a, b] = iso(9.92, 15.4, 1.2), A = Math.round(a * 2) / 2, Bq = Math.round(b * 2) / 2;
      if (opt.walker.who && opt.walker.who !== 'none') { guest(x, opt.walker.who, A, Bq); spot('walker', [a - 6, b - 17, 12, 18]); }
      else { const P2 = (u, v, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a + u), Math.round(b + v), w, h); };
        for (let v = -11; v <= -8; v++) { const hw = Math.round(Math.sqrt(Math.max(0, 1 - ((v + 8) / 3.5) ** 2)) * 4), sx = 3 + Math.round((v + 11) * .5); P2(sx - hw, v, '#7a2e38', hw * 2 + 1, 1); if (v === -8) for (let u = -hw; u <= hw; u += 2) P2(sx + u, v + 1, '#5e2029'); }
        P2(3, -12, '#3d4246', 1, 1); for (let k = 0; k < 7; k++) P2(4 - Math.round(k * .6), -7 + k, '#3d4246');   /* 傘縮小、往後斜（第四段審稿：原本一把大傘像蓋住一個人；這裡本來就沒有人，只有傘和鞋） */
        P2(-4, 0, '#2a2622', 3, 1); P2(2, 0, '#2a2622', 3, 1); P2(-4, -1, '#5a4a3e', 2, 1); P2(2, -1, '#5a4a3e', 2, 1);   // 一雙鞋
        spot('walker', [a - 7, b - 15, 14, 16]); }
    }
    guests.slice(0, seats.length).map((k, n) => [k, seats[n]]).sort((A, B) => (A[1][0] + A[1][1]) - (B[1][0] + B[1][1])).forEach(([k, [i, j, zz]]) => { const [a, b] = iso(i, j, zz); guest(x, k, Math.round(a * 2) / 2, Math.round(b * 2) / 2); gspots.push({ k, r: [a - 6, b - 17, 12, 18] }); });
    if (man) { const [a, b] = iso(man[0], man[1]); NAT.snowman(x, Math.round(a), Math.round(b), night); }
    if (NT && opt.critters !== false && opt.critterDraw) opt.critterDraw(x, iso, NT, night);   // 小動物（第二段改成網頁另外一層會動的）
    if (NT && opt.still) { x = main; NAT.doorWeather(main, W, H, NT, night); }
    main.setTransform(1, 0, 0, 1, 0, 0);
    // walk：前夫的備份鑰匙的腳印路線（1 倍座標）：從院子前緣沿著 j 方向（石板路的方向）走到門口；door：門口地上那一點、門頂、門寬
    let walk = null;
    if (doorFoot) { const [fx, fy] = doorFoot.foot, jd = ((fy - OY) / TH - (fx - OX) / TW) / 2, t = doorFoot.east ? 2.3 : Math.max(1.5, YD - jd - .35); walk = { from: doorFoot.east ? [fx + TW * t, fy + TH * t] : [fx - TW * t, fy + TH * t], to: [fx, fy], top: doorFoot.top, w: doorFoot.w, door: { bl: doorFoot.bl, br: doorFoot.br, tl: doorFoot.tl, tr: doorFoot.tr } }; }
    let koiAnim = null;
    if (opt.koi === 'anim' && koiIso) {   // 錦鯉慢慢游（2026-12-10 使用者）：同一個門口用一倍、白天、水塗洋紅色再畫一次，洋紅色留下來的就是看得到的水；魚只畫在那幾顆上
      const cs = [koiIso(.4, 3.9, 0), koiIso(2.4, 3.9, 0), koiIso(.4, 8.1, 0), koiIso(2.4, 8.1, 0)], X0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0]))) - 4), Y0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1]))) - 6),
        X1 = Math.min(W, Math.ceil(Math.max(...cs.map(c => c[0]))) + 4), Y1 = Math.min(H, Math.ceil(Math.max(...cs.map(c => c[1]))) + 6), w = X1 - X0, h = Y1 - Y0;
      const mk = document.createElement('canvas'); render(lv, Object.assign({}, opt, { canvas: mk, z: 1, night: false, koi: 'mask', guests: night ? [] : opt.guests }));
      const d = mk.getContext('2d').getImageData(X0, Y0, w, h), m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d'), md = mx.createImageData(w, h);
      for (let k = 0; k < d.data.length; k += 4) if (d.data[k] === 255 && d.data[k + 1] === 0 && d.data[k + 2] === 255) md.data[k + 3] = 255;
      mx.putImageData(md, 0, 0); const ma = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) ma[k] = md.data[k * 4 + 3] ? 1 : 0;
      const base = document.createElement('canvas'); base.width = w * z; base.height = h * z; base.getContext('2d').drawImage(cv, X0 * z, Y0 * z, w * z, h * z, 0, 0, w * z, h * z);
      const F = document.createElement('canvas'); F.width = w; F.height = h;
      koiAnim = { X0, Y0, w, h, z, mask: m, ma, base, F, iso: koiIso, night, fish: KOI_DOOR.map(([i, j, t], n) => ({ t, ci: i, cj: j, r: .22, w: (n % 2 ? -1 : 1) * (.45 + n * .05), ph: n * 1.9 })) };
    }
    if (CROP) {   // 玖：上面的天空、下面的海切掉一些；拾：再取景往西南移（大宅當主角）：大宅、前庭、南翼、望樓、棧橋在畫面中間，主屋只露西半邊在後面。點的範圍、旗子、腳印、客人、錦鯉一起平移（都是一倍座標）
      const [cx0, cy0, cx1, cy1] = CROP;
      const t = document.createElement('canvas'); t.width = (cx1 - cx0) * z; t.height = (cy1 - cy0) * z; t.getContext('2d').drawImage(cv, cx0 * z, cy0 * z, t.width, t.height, 0, 0, t.width, t.height);
      cv.width = t.width; cv.height = t.height; cv.getContext('2d').drawImage(t, 0, 0);
      const mv = p => [p[0] - cx0, p[1] - cy0];
      Object.keys(spots).forEach(k => { const r = spots[k]; spots[k] = [r[0] - cx0, r[1] - cy0, r[2], r[3]]; }); if (NY) NY.spots.forEach(r => { r[0] -= cx0; r[1] -= cy0; });
      if (flagAt) flagAt = mv(flagAt);
      if (walk) walk = { from: mv(walk.from), to: mv(walk.to), top: mv(walk.top), w: walk.w, door: { bl: mv(walk.door.bl), br: mv(walk.door.br), tl: mv(walk.door.tl), tr: mv(walk.door.tr) } };
      gspots.forEach(g => { g.r = [g.r[0] - cx0, g.r[1] - cy0, g.r[2], g.r[3]]; });
      if (koiAnim) { const i0 = koiAnim.iso; koiAnim.X0 -= cx0; koiAnim.Y0 -= cy0; koiAnim.iso = (i, j, zz) => mv(i0(i, j, zz)); if (koiAnim.X0 < 0 || koiAnim.Y0 < 0 || koiAnim.X0 + koiAnim.w > cx1 - cx0) koiAnim = null; }   // 錦鯉池在畫面外（拾）就不動
      let land; if (n2) { land = document.createElement('canvas'); land.width = cx1 - cx0; land.height = cy1 - cy0; land.getContext('2d').drawImage(off, -cx0, -cy0); }
      return { land, sea: SEA_Y - cy0, canvas: cv, W: cx1 - cx0, H: cy1 - cy0, spots, flagAt, walk, guests: gspots.reverse(), name: sp.name, seats: seats.length, koiAnim, ny: NY ? NY.spots : null, bang: NY && NY.bang() ? Object.assign(NY.bang(), { a: NY.bang().a - cx0, b: NY.bang().b - cy0, fx: NY.bang().fx - cx0, fy: NY.bang().fy - cy0 }) : null };
    }
    return { land: n2 ? off : undefined, sea: lv >= 5 ? SEA_Y : null, canvas: cv, W, H, spots, flagAt, walk, guests: gspots.reverse(), name: sp.name, seats: seats.length, koiAnim, ny: NY ? NY.spots : null, bang: NY ? NY.bang() : null };   // bang：鞭炮掛在哪（給了 opt.bang 才有）   // ny：過年的東西點得到的範圍（燈籠、金桔、鞭炮）   // guests：前面的排前面（點的時候先找到）
  }

  root.XiaodaoDoor = { render, koiFrame, SPEC, guest, GUEST_KEYS, GUEST_NAME, GUEST_SAY, todayGuests };
})(window);
