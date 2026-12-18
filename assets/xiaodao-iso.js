// 我的小島：屋內「斜四十五度」畫法（2026-11-23 使用者看過 docs/plans/jiayuan/interior-iso.png 說好）。
// 一次畫一間：後面兩道牆（北牆在右後、西牆在左後）看得到牆面，前面兩道剖開只剩矮矮的牆頂，地板下面一層底座，像模型屋。
// 存檔不變：家具還是照格子（x 往右下、y 往左下）、四個方向 rot；每件家具用「盒子」拼（在自己的座標裡寫一次，轉方向自動算），
// 所以四個方向都畫得出來；朝裡面（背對鏡頭）的家具就看到背面。
// 用法：XiaodaoIso.load().then(() => { const o = XiaodaoIso.render(state, 第幾層, 房間 id, { canvas, z, night, ghost, hide }); o.pick(px, py) → 哪一格；o.hit(px, py) → 點到哪一件 })
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, hash = X.hash;
  const TW = 12, TH = 6, WH = 44, SLAB = 7, M = 12, WT = .35;   // 一格寬 24 顆高 12 顆；牆高 44；底座 7；牆厚 .35 格

  // ---------- 顏色 ----------
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shadeCache = new Map();
  function sh(c, f) {   // f > 0 變亮（往白）、f < 0 變暗
    const id = c + f; let v = shadeCache.get(id); if (v) return v;
    const a = hex(c); v = toHex(f > 0 ? a.map(x => x + (255 - x) * f) : a.map(x => x * (1 + f))); shadeCache.set(id, v); return v;
  }
  const CHAR = '#5a5650';   // 2026-12-04 第 2 批審稿：機台、電視的「黑」改偏暖的炭灰（亮度約 85），深藍壁紙前才分得出來
  const WOOD = { 淺木: '#c9a072', 胡桃木: '#8a5a36', 白: '#ece7dc', 黑: '#3d4246', 原色: '#b07f50' };   // 黑（2026-11-27 使用者同意）：原本 #3d3b38 右側、腳會暗到接近黑，改成家門口那組深灰
  const FAB = { 藍: '#5f80a8', 綠: '#7d9a8c', 米: '#ddd0b4', 朱: '#b33a2f', 深藍: '#34476e', 灰: '#8f8c87', 粉紅: '#e3a3b1', 奶茶: '#c9a98a', 薰衣草: '#a99cc9', 皮革咖啡: '#7a4e32', 金: '#d4a83c', 白: '#ece7dc', 黑: '#3d4246', 原色: '#b07f50', 淺木: '#c9a072', 胡桃木: '#8a5a36' };
  // 一件家具的顏色：名字拆成「材質・配色」
  function colorsOf(k, c) {
    const f = X.FURN[k], n = (f.colors[c] || f.colors[0]).n, [a, b] = n.split('・');
    return { a, b, wood: WOOD[a] || WOOD.原色, fab: FAB[b || a] || FAB.米, main: FAB[a] || WOOD[a] || '#b07f50' };
  }

  // ---------- 地板、壁紙（一顆一顆算） ----------
  const TATAMI8 = X.TATAMI;   // 榻榻米・八疊地板用的鋪法（跟茶室同一份）
  const CLOUD = ['..####......', '.#....#.###.', '#..##..#...#', '#.#..#.#.#.#', '.#.##..#..#.', '..#...#.##..', '...###......'];   // 祥雲
  const KEY8 = ['#######.', '#.......', '#.#####.', '#.#...#.', '#.#.#.#.', '#.#.###.', '#.#.....', '#.######'];   // 回紋
  const FLOOR = [
    { t: 'wood', p: ['#dcbf98', '#d2b48b', '#e5cba6', '#b08e66'] },
    { t: 'wood', p: ['#c99a66', '#bf8f5b', '#d3a674', '#9c6e42'] },
    { t: 'wood', p: ['#a8764a', '#9b6b42', '#b58457', '#6e4528'] },
    { t: 'tile' }, { t: 'marble' }, { t: 'tatami' },
    { t: 'check' },   // 2026-12-03 聖誕：紅綠格磚（一格一塊，暗紅、暗綠交錯，米色磚縫）
    { t: 'wood', p: ['#ece3d3', '#e4d9c6', '#f2eadd', '#c9bba4'] },   // 聖誕：白樺木
    { t: 'brick' },   // 2026-12-03 新春：閩南紅磚（一格四塊方磚，米色磚縫）
    { t: 'majolica' },   // 新春：老花磚（一格一塊，四角四分之一圓拼成圓、中間一朵四瓣花）
    { t: 'bamboo' },   // 2026-12-03 端午：竹地板（一條條窄竹片、中間一圈竹節）
    { t: 'slate' },   // 端午：青石板（一格半長的石板錯縫鋪，灰藍、零星斑點）
    { t: 'chevron' },   // 2026-12-03 七夕：人字拼木地板（一條條斜拼的蜂蜜色木片，一排往左一排往右）
    { t: 'terrazzo' },   // 七夕：星點磨石子（米灰底、灰黑碎石點、偶爾一顆金、粉的「星點」，兩格一條銅條）
    { t: 'rooftile' },   // 2026-12-03 中秋：頂樓紅地磚（頂樓烤肉的那種方形紅磚，一格四塊、灰縫）
    { t: 'turf' },   // 中秋：人工草皮（綠色細草紋，一格一條深淺割草紋）
    { t: 'wood', p: ['#6a5646', '#5e4c3e', '#735f4b', '#3a3028'] },   // 2026-12-03 萬聖節：燒杉木地板（日本的燒杉板，焦褐色、木紋淡淡的；不要太黑，深色家具才分得出來）
    { t: 'pumpkintile' },   // 萬聖節：南瓜格子磚（一格一塊，淺橘和奶油黃交錯、細縫）
    { t: 'bathtile' },   // 2026-12-04 一般家具擴充：浴室防滑磚（一格四塊小方磚、淺灰藍兩色交錯、白縫，磚面一格格淡淡的防滑小點）
    { t: 'concrete' },   // 2026-12-04 一般家具擴充第 5 批：水泥粉光（灰色、淡淡的抹刀雲紋，每兩格一條很淡的伸縮縫）
    { t: 'chess' },   // 第 5 批：黑白棋盤磁磚（一格一塊，米白和炭灰交錯、細縫；黑的不用全黑，家具才分得出來）
    { t: 'carpet' },   // 第 5 批：地毯式（整片灰米色短毛地毯，只有細細的毛點，沒有花紋）
    { t: 'moss' },   // 2026-12-08 陸、柒：苔庭（柒的庭園預設）：一片綠色苔，深淺雜點
    { t: 'deck' },   // 2026-12-09 陸：柚木甲板（下一行接著榻榻米・八疊）
    { t: 'tatami8' },   // 2026-12-10 柒：榻榻米・八疊（祝儀敷き、有疊緣，八疊一組照茶室那份鋪法一直鋪下去）
    { t: 'rubber' }, { t: 'flag' }   // 捌（2026-12-16）：25 健身房的橡膠地墊、26 酒窖的石板
    // 柚木甲板（窄長的柚木條、條和條之間一條深色填縫、錯開的接頭，像遊艇甲板）
  ];
  // 2026-11-27 審稿：接縫都是連續的一顆線（原本是點點虛線，像郵票打孔）；木紋順著木板方向、只留一成；
  // 磁磚兩色分明＋左上亮邊；大理石每塊自己的彎曲紋、四成不畫；榻榻米布邊一顆、短邊接縫畫出來、草紋順著長邊
  // 帳篷裡的預設地板（第 1 種）畫成帆布地墊（2026-11-27 第二輪：木地板讓帳篷像一間房間）
  // 第三輪：橄欖綠一格一格像人工草皮，改灰綠 #8c9a7a、兩格一片、接縫少
  const GROUND = (i, j) => { const a = Math.floor(i / 2), b = Math.floor(j / 2), fa = i / 2 - a, fb = j / 2 - b; if (fa < .03 || fb < .03) return '#7d8a6c'; return hash(a, b) > .5 ? '#8c9a7a' : '#909e7e'; };
  function floorPx(kind, i, j, px, py, lv) {   // i、j 是格子座標（小數）；lv 是家的等級
    if (lv === 1 && kind === 1) return GROUND(i, j);
    const F = FLOOR[kind] || FLOOR[1];
    if (F.t === 'rubber') { const a = Math.floor(i), b = Math.floor(j), e = (i - a < .04 || j - b < .04); return e ? '#3a3e44' : hash(px, py) > .88 ? '#6b7178' : hash(px >> 1, py) > .93 ? '#868c94' : '#545960'; }   // 捌：橡膠地墊（一格一塊、細縫、灰白小點）
    if (F.t === 'flag') { const S2 = 1.5, row = Math.floor(j / S2), u = i / S2 + (row % 2) * .5, a = Math.floor(u), fu = u - a, fv = j / S2 - row, e = fu < .05 || fv < .06, t = hash(a + 50, row + 50), base = t > .66 ? ['#7a7166', '#837a6e', '#71685d'] : t > .33 ? ['#837a6e', '#8c8377', '#7a7166'] : ['#6f665c', '#7a7166', '#665e54'];   // 酒窖石板（第一輪審稿）：1.5 格見方的大石板、一排錯開半塊，縫是暗一階的實線，每塊用三個相近的灰做雜點
      return e ? '#5a5248' : hash(px, py) > .82 ? base[1] : hash(px >> 1, py) > .85 ? base[2] : base[0]; }
    if (F.t === 'tatami8') { const a = ((i % 8) + 8) % 8, b = ((j % 8) + 8) % 8, m = TATAMI8.find(([x0, y0, w, h]) => a >= x0 && a < x0 + w && b >= y0 && b < y0 + h); if (!m) return '#c9c597'; const [x0, y0, w, h] = m, long = w > h;
      const dl = long ? Math.min(b - y0, y0 + h - b) : Math.min(a - x0, x0 + w - a), ds = long ? Math.min(a - x0, x0 + w - a) : Math.min(b - y0, y0 + h - b); if (dl < .1 || ds < .1) return Math.min(dl, ds) < .05 ? '#3a3d48' : '#4d5160'; return (Math.floor((long ? a : b) * 6) % 2) ? '#c9c597' : '#d2ce9f'; }
    if (F.t === 'deck') { const row = Math.floor(j * 3), fr = j * 3 - row, off = ((row * 5) % 4) * .7, u = (i + off) / 2.6, seg = Math.floor(u), fi = u - seg;   // 第一輪審稿：板縫淡一點、釘子只在每片木板兩端各一點（木頭的暗色）
      if (fr < .08) return '#8a6040'; if (fi < .02) return '#7c5a3a'; const h = hash(seg + 3, row), base = h > .66 ? '#b07a4a' : h > .33 ? '#a8714a' : '#ba8556';
      if (fr > .42 && fr < .62 && (Math.abs(fi - .05) < .018 || Math.abs(fi - .95) < .018)) return '#7c5230';
      if (fr > .88) return sh(base, -.08); if (fr < .2) return sh(base, .06); return base; }
    if (F.t === 'moss') { const n = hash(Math.floor(i * 8), Math.floor(j * 8)); return n > .9 ? '#86a456' : n > .7 ? '#749448' : n < .08 ? '#5e7d3e' : '#6a8a44'; }
    if (F.t === 'wood') { const row = Math.floor(j * 2), fr = j * 2 - row, off = ((row * 7) % 5) * .64, u = (i + off) / 3.2, seg = Math.floor(u), fi = u - seg;
      if (fr < .17 || fi < .03) return F.p[3];
      const base = F.p[Math.floor(hash(row, seg) * 3)];
      if (fr > .42 && fr < .62 && hash(row * 13 + seg, Math.floor(i * 5)) > .84) return sh(base, -.07);   // 木紋：順著木板的短線
      return base; }
    if (F.t === 'tile') { const a = Math.floor(i), b = Math.floor(j), fa = i - a, fb = j - b, dk = (a + b) % 2;
      if (fa < .085 || fb < .085) return '#b3ab9e';
      if (fa < .17 || fb < .17) return dk ? '#e2dccf' : '#fbf9f5';
      return dk ? '#d6cfc2' : '#f1ede5'; }
    if (F.t === 'brick') { const a = Math.floor(i * 2), b = Math.floor(j * 2), fa = i * 2 - a, fb = j * 2 - b;   // 第二版（審稿：白縫像格子桌布）：深一階的細縫、每塊深淺不一
      const h = hash(a, b), base = h > .75 ? '#bb6249' : h > .5 ? '#b25a43' : h > .25 ? '#a8523e' : '#b8604a';
      if (fa < .06 || fb < .06) return '#8a4434'; if (fa > .92 || fb > .92) return sh(base, -.06); return (hash(a * 3 + Math.floor(fa * 5), b * 5 + Math.floor(fb * 5)) > .88) ? sh(base, -.04) : base; }
    if (F.t === 'majolica') {   // 第二版（審稿：像撒了一地紅包、太花）：一格一塊、上下左右對稱：四角四分之一圓（青）、邊中點連成一圈菱形細線、中間一朵八瓣小花；彩度降低
      const fa = i - Math.floor(i), fb = j - Math.floor(j), dx = Math.min(fa, 1 - fa), dy = Math.min(fb, 1 - fb), dc = Math.hypot(dx, dy), cx = fa - .5, cy = fb - .5, r = Math.hypot(cx, cy), an = Math.atan2(cy, cx), dm = Math.abs(cx) + Math.abs(cy);
      if (fa < .025 || fb < .025) return '#d2c6ae';
      if (dc < .17) return dc < .1 ? '#c99a90' : '#86aca2';
      if (Math.abs(dm - .5) < .025) return '#b9a4a0';
      if (r < .13) return r < .05 ? '#d9b65e' : '#cfa29c';   // 中間一朵小花（第三版：大花斜看像箭頭）
      return '#efe6d2'; }
    if (F.t === 'bamboo') { const row = Math.floor(j * 3), fr = j * 3 - row, u = (i + hash(row, 7) * 1.7) / 1.7, seg = Math.floor(u), fi = u - seg;   // 2026-12-03 端午：竹地板
      if (fr < .15) return '#b39a5e'; if (fi < .03) return '#a88f56';
      const base = ['#d8c48a', '#d1bc80', '#dccb93'][Math.floor(hash(row, seg) * 3)];
      if (fi > .47 && fi < .52 && hash(row + 11, seg) > .5) return sh(base, -.035);   // 竹節（第三版：再淡一點；第二版：太多像雜點，只留一半、淡一點）
      return fr < .36 ? sh(base, .1) : base; }
    if (F.t === 'slate') { const b = Math.floor(j), fb = j - b, u = (i + (b % 2) * .75) / 1.5, a = Math.floor(u), fa = u - a, h = hash(a + 3, b + 5);   // 端午：青石板
      if (fb < .05 || fa < .035) return '#6f7a7a';
      const base = h > .66 ? '#9aa5a3' : h > .33 ? '#8f9b99' : '#a3ada9';
      if (fb < .12 || fa < .07) return sh(base, .1);
      const sp = hash(px, py); return sp > .94 ? sh(base, -.07) : sp < .03 ? sh(base, .12) : base; }
    if (F.t === 'chevron') { const r = Math.floor(j * 4), fr = j * 4 - r, sl = (r % 2 ? fr : 1 - fr) * .25, u = (i + sl) / .75, seg = Math.floor(u), fi = u - seg;   // 2026-12-03 七夕：人字拼
      if (fr < .1) return '#8a5a36'; if (fi < .05) return '#94643c';
      const base = ['#c08a58', '#b47e4e', '#c89662'][Math.floor(hash(r, seg + 40) * 3)];
      return fr < .3 ? sh(base, .08) : hash(px, py) > .95 ? sh(base, -.05) : base; }
    if (F.t === 'terrazzo') { const fa = i / 2 - Math.floor(i / 2), fb = j / 2 - Math.floor(j / 2);   // 七夕：星點磨石子
      if (fa < .02 || fb < .02) return '#d8ccb0';   // 第二版（審稿：深色碎點太多像撒胡椒、太花）：銅條改淺米色、深色碎點減半調淺
      const h = hash(px * 3 + 1, py * 5 + 2), h2 = hash(px + 77, py + 13);
      if (h > .985) return h2 > .7 ? '#e8c35a' : h2 > .45 ? '#e0b0b0' : '#9a958c';
      if (h > .95) return h2 > .5 ? '#bdb7ac' : '#f3efe8'; return h2 > .5 ? '#ddd8ce' : '#d8d2c7'; }
    if (F.t === 'rooftile') { const a = Math.floor(i * 2), b = Math.floor(j * 2), fa = i * 2 - a, fb = j * 2 - b, h = hash(a + 11, b + 7);   // 2026-12-03 中秋：頂樓紅地磚（第二版，審稿：線太重——只留淡淡的細磚縫）
      if (fa < .12 || fb < .12) return '#9e5640';   // 第三版（審稿：磚縫變一排排白點、只有一個方向）：兩個方向都畫成實線、比磚深一點，圍成正方形格子
      const base = h > .66 ? '#bf6a4e' : h > .33 ? '#b46248' : '#c77356';
      return hash(px, py) > .93 ? sh(base, -.06) : base; }
    if (F.t === 'turf') { const band = Math.floor(i) % 2, h = hash(px, py);   // 中秋：人工草皮（第二版，審稿：太嫩——改深一點、帶點黃的秋天草色）
      const base = band ? '#6e8a46' : '#667f3f'; return h > .9 ? sh(base, .16) : h < .08 ? sh(base, -.14) : base; }
    if (F.t === 'pumpkintile') { const a = Math.floor(i), b = Math.floor(j), fa = i - a, fb = j - b;   // 2026-12-03 萬聖節：南瓜格子磚（第二版，審稿：對比太強、太花）：一格一塊（放大一倍）、淺橘配奶油黃，兩色拉近
      if (fa < .04 || fb < .04) return '#c4ac88';
      const base = (a + b) % 2 ? '#e6b886' : '#f0dfb8'; return hash(px, py) > .94 ? sh(base, -.04) : base; }
    if (F.t === 'concrete') { const a = Math.floor(i / 2), b = Math.floor(j / 2), fa = i / 2 - a, fb = j / 2 - b; if (fa < .012 || fb < .012) return '#a39f98';
      const m = Math.sin(i * 1.7 + Math.sin(j * 2.3) * 1.4) + Math.sin(j * 1.3 - i * .6), h = hash(px, py); return h > .96 ? '#c4c1ba' : h < .03 ? '#aeaaa3' : m > .9 ? '#bdbab3' : m < -.9 ? '#b2afa8' : '#b8b5ae'; }
    if (F.t === 'chess') { const a = Math.floor(i * 2), b = Math.floor(j * 2), fa = i * 2 - a, fb = j * 2 - b, dk = (a + b) % 2; if (fa < .07 || fb < .07) return '#b8b3a9';   // 第二版（審稿：配黑板漆太花、白鼓被吃掉）：一格地板 2 × 2 塊，米白和中灰
      if (fa < .16 || fb < .16) return dk ? '#a39e96' : '#efebe2'; return dk ? '#9a958d' : '#e4dfd4'; }
    if (F.t === 'carpet') { const h = hash(px, py); return h > .9 ? '#bcb19f' : h < .1 ? '#a99e8c' : (px + py) % 3 === 0 ? '#b0a593' : '#b4a997'; }
    if (F.t === 'bathtile') { const a = Math.floor(i * 2), b = Math.floor(j * 2), fa = i * 2 - a, fb = j * 2 - b;   // 2026-12-04 浴室防滑磚
      if (fa < .07 || fb < .07) return '#eef0ec';
      const base = (a + b) % 2 ? '#c7d1d4' : '#cbd5d7'; if (fa < .16 || fb < .16) return sh(base, .12);
      return px % 3 === 0 && py % 3 === 0 ? sh(base, -.05) : base; }
    if (F.t === 'check') {   // 第二版（審稿：太吵像野餐墊）：米白磚和紅、綠磚交錯（米白一半），彩度降低
      const a = Math.floor(i), b = Math.floor(j), fa = i - a, fb = j - b, cream = (a + b) % 2 === 0, red = Math.floor(a / 1) % 2 === 0;
      if (fa < .07 || fb < .07) return '#d6c9ae';
      const base = cream ? '#e8dfcc' : red ? '#ad6f62' : '#728a72';
      if (fa < .15 || fb < .15) return sh(base, .12);
      return hash(a, b) > .5 ? base : sh(base, -.04); }
    if (F.t === 'marble') { const a = Math.floor(i / 2), b = Math.floor(j / 2), fa = i / 2 - a, fb = j / 2 - b;
      if (fa < .0425 || fb < .0425) return '#dcd7ce';
      // 紋路（第三輪：交界線在 1 倍下斷成虛線、還有孤立短線）：每塊石板只有一條斜斜、微彎的紋，
      // 用「這一顆在正邊、旁邊一顆（畫面上一顆的距離）在負邊」判斷，線才會一顆接一顆連起來
      const s0 = hash(a * 3 + 1, b * 5 + 2); if (s0 < .4) return '#f1eee8';
      const k = (hash(a + 7, b + 3) - .5) * 1.6, c = .55 + hash(a * 5 + 2, b + 9) * .9;
      const V = (u, w) => (u / 2 - a) * 2 - ((w / 2 - b) * 2 * k + c) - .16 * Math.sin((w / 2 - b) * 4.6 + s0 * 6);
      if (V(i, j) > 0 && (V(i - 1 / 24, j + 1 / 24) <= 0 || V(i + 1 / 24, j - 1 / 24) <= 0 || V(i - 1 / 12, j - 1 / 12) <= 0 || V(i + 1 / 12, j + 1 / 12) <= 0)) return s0 > .8 ? '#cfc8bc' : '#dbd5ca';
      return '#f1eee8'; }
    // 榻榻米（第三輪：2 × 2 一組橫直交錯，會有四疊的角碰在同一點）：改「風車」鋪法，
    // 3 × 3 格一組：四疊繞著中間半疊轉一圈；布邊畫在長邊、短邊一條接縫，半疊只有一邊布邊
    const bi = Math.floor(i / 3), bj = Math.floor(j / 3), u = i - bi * 3, w = j - bj * 3, cu = Math.floor(u), cw = Math.floor(w);
    const M = cu === 1 && cw === 1 ? [1, 1, 2, 2, 2] : cw === 0 && cu < 2 ? [0, 0, 2, 1, 0] : cu === 2 && cw < 2 ? [2, 0, 3, 2, 1] : cw === 2 && cu > 0 ? [1, 2, 3, 3, 0] : [0, 1, 1, 3, 1];
    const [x0, y0, x1, y1, o] = M, lu = u - x0, lw = w - y0, lx = x1 - u, ly = y1 - w;   // o：0 橫放（長邊沿 i）、1 直放、2 半疊
    const across = o === 1 ? Math.min(lu, lx) : Math.min(lw, ly), along = o === 1 ? Math.min(lw, ly) : Math.min(lu, lx);
    if (o === 2 ? lw < .085 : across < .05) return '#6b7a4c';
    if (o === 2 ? (lu < .045 || lx < .045 || ly < .045) : along < .045) return '#9c9a62';
    const fL = o === 1 ? lu : lw;
    return hash(px, py) > .97 ? '#d0cc8e' : Math.floor(fL * 9) % 2 ? '#c4c68c' : '#bcbe84';
  }
  // 壁紙：s 是沿著牆的距離（顆）、z 是高度（顆）
  // 2026-11-27 審稿：薄荷綠綠一點＋小菱形；金點規則錯開；深藍的直紋改成稍亮的細線；和紙乾淨底色＋零星纖維；紅磚小一點、縫暖灰、上亮下暗
  const CHALK = [   // 黑板漆壁紙上的粉筆塗鴉：[沿牆的位置, 最下面那一列的高度, 圖]
    [22, 28, ['.#...#.', '#######', '.#...#.', '.#.#.#.', '#######', '.#...#.', '#....#.']],
    [66, 24, ['#.######', '........', '#.####..', '........', '#.#####.', '........', '#.###...']],
    [98, 25, ['......#######......', '...##.........##...', '..#..#..........#..', '.#..###.###.###..#.', '#...#.....#...#...#', '#...###.###...#...#', '#.....#.#....#....#', '.#..###.###..#...#.', '..#..#..........#..', '...##.........##...', '......#######......']],
  ];
  const PAPER = [
    (s, z) => Math.floor(s / 3) % 2 ? '#e5d9bf' : '#efe6d2',
    (s, z) => { const ds = (((s % 8) + 8) % 8) - 4, dz = (((z + (Math.floor(s / 8) % 2) * 4) % 8) + 8) % 8 - 4, d = Math.abs(ds) + Math.abs(dz); return d === 0 ? '#f0f6f2' : d === 1 ? '#e2eee6' : '#cfe3d6'; },
    (s, z) => { const off = Math.floor(z / 6) % 2 ? 3 : 0, u = (s + off) % 6; return z % 6 === 3 && u === 0 ? '#c9a24a' : z % 6 === 3 && u === 1 ? '#e6cc86' : '#f1e9dc'; },
    (s, z) => s % 10 === 0 ? '#3d5078' : '#33456a',
    (s, z) => { const h = hash((s >> 2) * 7 + 1, (z >> 2) * 3 + 2); if (h > .7) { const a = s & 3, b = z & 3; if (hash(s >> 2, z >> 2) > .5 ? a === b : a === 3 - b) return h > .85 ? '#e0d6c4' : '#f8f4ec'; } return '#f1ebdf'; },
    (s, z) => { const row = Math.floor(z / 4), off = row % 2 ? 4 : 0, t = ((z % 4) + 4) % 4, u = (s + off) % 8; if (t === 3 || u === 7) return '#cdbfae';
      const h = hash(Math.floor((s + off) / 8), row), base = h > .66 ? '#b5654a' : h > .33 ? '#a65a40' : '#9c5038'; return t === 2 ? sh(base, .12) : t === 0 ? sh(base, -.1) : base; },
    // 2026-12-03 聖誕：格紋（第二版，審稿：太花、跟紅色家具糊在一起）：灰綠底、寬一點的深綠條、紅色只當一顆細線、淡金細線；格子 20 顆一組
    (s, z) => { const u = ((s % 20) + 20) % 20, v = ((z % 20) + 20) % 20, gU = u >= 6 && u < 12, gV = v >= 6 && v < 12;
      if (u === 15 || v === 15) return '#b0675a'; if (u === 3 || v === 3) return '#cdbb8c'; if (gU && gV) return '#5c7462'; if (gU || gV) return (u + v) % 2 ? '#678070' : '#6c8574'; return '#7c9282'; },
    // 聖誕：雪花（第二版：十字 → 六角雪花，大小兩種錯開）：淺灰藍底
    (s, z) => { const row = Math.floor(z / 10), off = row % 2 ? 6 : 0, col = Math.floor((s + off) / 12), u = (((s + off) % 12) + 12) % 12 - 6, v = (((z % 10) + 10) % 10) - 5, au = Math.abs(u), av = Math.abs(v), big = (row + col) % 2 === 0;
      if (big) { if ((u === 0 && av <= 3) || (av === au && au <= 2 && au > 0) || (av === 1 && au === 3) || (au === 2 && av === 2)) return au + av === 0 ? '#ffffff' : av === 3 || au === 3 ? '#eef4f7' : '#f8fbfc'; }
      else if ((u === 0 && av <= 1) || (au === 1 && av === 1)) return '#f4f8fa';
      return hash(s >> 1, z >> 1) > .985 ? '#eef3f6' : '#d6e1e8'; },
    // 2026-12-03 新春：朱紅祥雲（不太鮮的朱紅底、淡一階的雲紋，一朵 12 × 6 錯開排）
    (s, z) => { const row = Math.floor(z / 11), off = row % 2 ? 9 : 0, u = (((s + off) % 18) + 18) % 18, v = ((z % 11) + 11) % 11, P = CLOUD[v - 2];   // 第二版：底色壓暗一階（牆上的紅東西才看得到）、雲往內捲
      if (P && u >= 2 && u < 2 + P.length && P[u - 2] === '#') return '#b25c4c'; return hash(s >> 1, z >> 1) > .98 ? '#a04a3c' : '#9a4236'; },
    // 新春：米金回紋（米白底、淡金色的回字紋，一格 8 × 8）
    (s, z) => { const u = ((s % 12) + 12) % 12, v = ((z % 12) + 12) % 12, k2 = KEY8[Math.floor(v * 8 / 12)][Math.floor(u * 8 / 12)]; return k2 === '#' ? '#e6d8b2' : hash(s >> 1, z >> 1) > .985 ? '#e9e0ca' : '#efe6d2'; },   // 第二版（審稿：太密、像中藥行）：花紋放大、對比降低
    // 2026-12-03 端午：青海波（淡青灰底、一圈圈半圓的海浪紋，下面一排蓋住上面一排）
    (s, z) => { const r0 = Math.floor(z / 6); for (const r of [r0 - 1, r0]) { const off = ((r % 2) + 2) % 2 ? 6 : 0, sc = Math.round((s - off) / 12) * 12 + off, dz = z - r * 6; if (dz < 0) continue; const d = Math.hypot(s - sc, dz);
        if (d < 6.6) return d > 5.6 ? '#c2d5d0' : (d > 3 && d < 4) || d < 1.2 ? '#d2e1dd' : '#e3ebe8'; }   // 第三版（設計師：太花）：紋路對比再降三成
      return '#e3ebe8'; },
    // 端午：竹林（米白底、一根根淡綠竹子、竹節和幾片斜斜的葉子）
    (s, z) => { for (const c of [Math.floor(s / 16), Math.floor(s / 16) - 1]) { const sx = c * 16 + 3 + Math.floor(hash(c, 3) * 9), off = Math.floor(hash(c, 9) * 11), nz = ((z - off) % 11 + 11) % 11, dx = s - sx;
        if (dx === 0 || dx === 1) return nz === 0 ? '#86996a' : dx === 0 ? '#b2c294' : '#9db07e';
        const node = Math.floor((z - off) / 11), side = hash(c, node) > .5 ? 1 : -1, lz = ((z - off) % 11 + 11) % 11, lx = side > 0 ? dx - 2 : -dx - 1;
        if (hash(c * 7 + 1, node) > .25 && lx >= 0 && lx < 5 && lz >= 1 && lz <= 3 && Math.abs(lz - 1 - lx * .5) < .6) return '#9fb383'; }
      return hash(s >> 1, z >> 1) > .985 ? '#e2e4cf' : '#ebecda'; },
    // 2026-12-03 七夕：銀河（深夜藍底、零星星星，斜斜一條比較亮的銀河帶，帶裡星星多）
    (s, z) => { const d = Math.abs(((z - s * .45) % 60 + 60) % 60 - 30), band = d < 7, h = hash(s, z);   // 第二版（審稿：深色家具融進牆）：藍提亮、偏一點紫
      if (h > (band ? .955 : .985)) return hash(s + 5, z + 9) > .6 ? '#fff1c0' : '#e6ecf6';
      if (band) return d < 3 ? (h > .5 ? '#5a6494' : '#56608e') : '#4c5684'; return h > .993 ? '#6a74a0' : '#434c7c'; },
    // 七夕：藕粉雲紋（淡藕粉底、一朵朵淡淡的小如意雲錯開排）
    (s, z) => { const row = Math.floor(z / 13), off = row % 2 ? 10 : 0, u = (((s + off) % 20) + 20) % 20, v = ((z % 13) + 13) % 13, P = QCLOUD[v - 3];   // 第二版（審稿：雲像眼鏡）：尾巴捲起來的祥雲
      if (P && u >= 3 && u < 3 + P.length && P[u - 3] === '#') return '#d8bcbe'; return hash(s >> 1, z >> 1) > .985 ? '#e2cccc' : '#ead8d6'; },
    // 2026-12-03 中秋：桂花（米白底、一簇簇橘黃小花和一對對小綠葉，零星錯開）
    // 第二版（審稿：太稀、像亂點）：一格一簇、排得規矩（隔排錯開），每簇三朵四瓣小橘花（中心淡黃）加一片斜斜的小綠葉
    // 第三版（審稿：太濃太密、跟燈籠串的橘混在一起）：花叢縮小（兩朵）、顏色淡兩階、間距拉大一半
    (s, z) => { const rz = Math.floor(z / 16), sx = s + (rz % 2 ? 10 : 0), cs = Math.floor(sx / 20), u = sx - cs * 20 - 6, v = z - rz * 16 - 5, fh = hash(cs + 31, rz + 17) > .5;
      for (const [p, q] of [[0, 1], [3, 0]]) { const du = u - (fh ? 3 - p : p), dv = v - q; if (du === 0 && dv === 0) return '#f8e4b4'; if (Math.abs(du) + Math.abs(dv) === 1) return '#f0c88a'; }
      const lu = fh ? -2 : 5; if ((u === lu && v === 3) || (u === lu + (fh ? -1 : 1) && v === 4)) return '#b0c4a0';
      return hash(s >> 1, z >> 1) > .985 ? '#ebe2cc' : '#f2ebd8'; },
    // 中秋：秋夜（不太暗的靛藍底、一條條淡淡的雲帶、零星星星）
    (s, z) => { const h = hash(s, z), cloud = Math.sin(s * .07 + Math.floor(z / 16) * 2.1) > .55 && ((z % 16) + 16) % 16 < 3;
      if (cloud) return ((z % 16) + 16) % 16 === 0 ? '#6a74a0' : '#58628e';
      if (h > .988) return hash(s + 3, z + 1) > .5 ? '#fff1c0' : '#e6ecf6'; return '#46507e'; },
    // 2026-12-03 萬聖節：紫夜蝙蝠（不太暗的灰紫底、一隻隻小蝙蝠剪影錯開排、零星幾顆淡金小星）
    (s, z) => { const rz = Math.floor(z / 14), sx = s + (rz % 2 ? 9 : 0), cs = Math.floor(sx / 18), u = sx - cs * 18 - 7, v = z - rz * 14 - 6;
      if (hash(cs + 3, rz + 9) > .3) { const B = ['k...k', 'kkkkk', '.k.k.'], fl = hash(cs, rz) > .5; if (v >= 0 && v < 3 && u >= -2 && u <= 2) { const ch = B[v][fl ? 2 - u : u + 2]; if (ch === 'k') return '#463c58'; } if (v === 0 && (u === -3 || u === 3)) return '#463c58'; }
      if (hash(s, z) > .993) return '#ead8a0'; return ((z % 20) + 20) % 20 < 1 ? '#6a5e7e' : '#706486'; },
    // 萬聖節：障子紅葉（MAPLE 是三種角度的小楓葉，5 × 5，s 是葉柄）（米白障子紙、淺木格子；下面一截木腰板；零星幾格貼一片小紅楓葉）
    (s, z) => { if (z < 7) return z === 6 ? '#8a6a48' : (s % 12 === 0 ? '#9a7652' : '#b08860');
      const u = ((s % 12) + 12) % 12, v = ((z - 7) % 9 + 9) % 9; if (u === 0 || v === 0) return '#c4a27a';
      const cs = Math.floor(s / 12), cz = Math.floor((z - 7) / 9), hl = hash(cs + 7, cz + 2); if (hl > .8) { const M = MAPLE[Math.floor(hash(cz, cs + 3) * 3)], lu = u - 4, lv = 7 - v; if (lu >= 0 && lu < 5 && lv >= 0 && lv < 5) { const ch = M[lv][lu]; if (ch !== '.') return ch === 's' ? '#8a3a22' : hl > .9 ? '#b8462c' : '#d0603a'; } }   // 第二版（審稿：像「个」字、小人、小飛機）：五個尖角像手掌的小楓葉，三種角度輪流、深淺兩色
      return hash(s >> 1, z >> 1) > .98 ? '#ece5d4' : '#f6f1e4'; },
    // 2026-12-04 一般家具擴充：白磁磚（8 × 8 的白色方磚、淺灰縫，每塊左上一條亮邊、零星幾塊白一點）
    (s, z) => { const u = ((s % 8) + 8) % 8, v = ((z % 8) + 8) % 8; if (u === 0 || v === 0) return '#cfd6d6'; if (u === 1 || v === 7) return '#fbfcfb'; return hash(s >> 3, z >> 3) > .8 ? '#f6f8f7' : '#eef1f0'; },
    // 2026-12-04 一般家具擴充第 5 批：清水模（第二版，審稿：螺栓孔加格線像磁磚牆、整間灰像停車場）：大的橫長模板 48 × 18、接縫只是深一階的細線，每塊四個 2 × 2 的螺栓孔（右下一顆亮），每塊底色差一階像灌漿的斑駁，偏暖的米灰
    (s, z) => { const u = ((s % 48) + 48) % 48, v = ((z - 2) % 18 + 18) % 18, m = hash(Math.floor(s / 48), Math.floor((z - 2) / 18)), base = m > .66 ? '#c6c0b5' : m > .33 ? '#c1bbb0' : '#bcb6ab'; if (u === 0 || v === 0) return sh(base, -.05);
      for (const hu of [12, 35]) for (const hv of [5, 12]) { const du = u - hu, dv = v - hv; if ((du === 0 || du === 1) && (dv === 0 || dv === 1)) return du === 1 && dv === 0 ? '#d6d0c5' : '#8e8981'; }
      return base; },
    // 第 5 批：木格柵（深色底牆前一根根直立的淺木條：3 顆寬的木條、1 顆暗縫，木條左邊一條亮、偶爾一點木紋）
    (s, z) => { const u = ((s % 4) + 4) % 4, col = Math.floor(s / 4), h = hash(col, 7); if (u === 3) return '#5e4430';
      const base = h > .66 ? '#c49a68' : h > .33 ? '#bb9160' : '#c8a070'; if (u === 0) return sh(base, .12); return hash(col * 3 + u, z >> 2) > .93 ? sh(base, -.08) : base; },
    // 第 5 批：黑板漆（第二版，審稿：粉筆點太多、又看不出是黑板）：霧面深石板綠，每面牆只有三個清楚但不搶的粉筆塗鴉（小小的「丼」、一張三行的清單、一個圈起來的「$27」，粉筆色約六成），旁邊兩塊大的淡淡擦痕
    (s, z) => { const base = '#3e4a44', chalk = '#9ea6a0';
      for (const [s0, z0, G] of CHALK) { const w = G[0].length, h = G.length, i = s - s0, j = z0 + h - 1 - z; if (i >= 0 && i < w && j >= 0 && j < h) { if (G[j][i] === '#') return chalk; } }
      const e1 = ((s - 52) / 20) ** 2 + ((z - 30) / 6) ** 2, e2 = ((s - 118) / 16) ** 2 + ((z - 20) / 5) ** 2; if (e1 < 1 || e2 < 1) return '#44514a';
      return base; },
    // 2026-12-09 陸：大理石牆（一塊塊大石板、淡淡的灰縫，每塊兩條會轉彎的淡灰紋）
    (s, z) => { const a = Math.floor(s / 24), b = Math.floor(z / 22), fs = s - a * 24, fz = z - b * 22; if (fs === 0 || fz === 0) return '#d8d2c6';
      const ph = hash(a, b) * 6.28, v = Math.sin((s * .35 + z * .8) / 6 + ph) + Math.sin((s * .9 - z * .3) / 9 + ph * 2) * .5; if (Math.abs(v) < .07) return '#cbc3b4'; if (Math.abs(v - .9) < .05) return '#ddd6c9';
      return hash(s, z) > .985 ? '#e6e0d4' : '#f2eee6'; },
  ];
  // 帳篷的帆布、小木屋的圓木牆（第 0 種壁紙在這兩種家畫成這樣，跟外面一樣）
  const PAPER_TRIM = { 18: ['#aab3b3', '#d3dada'], 19: ['#8e8a83', '#a7a39b'], 21: ['#3d3a35', '#5e5a50'] };   // 牆腳收邊換顏色的壁紙（第幾種：[下面一顆, 上面一顆]）
  const CANVAS = (s, z) => s % 18 === 0 ? '#c9b88f' : hash(s, z) > .97 ? '#dccca8' : '#e6d8b5';
  const LOGS = (s, z) => { const t = ((z % 6) + 6) % 6; return t === 0 ? '#6e4528' : t === 5 ? '#c99a66' : t === 4 ? '#b5875a' : hash(s >> 1, z) > .9 ? '#9a6a40' : '#a8784a'; };
  function paperPx(kind, s, z, lv) { return kind === 0 && lv === 1 ? CANVAS(s, z) : kind === 0 && lv === 2 ? LOGS(s, z) : (PAPER[kind] || PAPER[0])(s, z); }

  // ---------- 圖（藏品；展示櫃、浣熊大王肖像用） ----------
  let COLL = null, loading = null;
  function load(base = 'assets/xiaodao/', ver = '') {
    if (loading) return loading;
    loading = new Promise(ok => { const im = new Image(); im.onload = () => { COLL = im; ok(); }; im.onerror = () => ok(); im.src = base + 'collect.png' + (ver ? '?v=' + ver : ''); });
    return loading;
  }

  // ---------- 一間房間的版面 ----------
  function roomInfo(s, fi, rid) {
    const fl = X.floorsOf(s)[fi]; if (!fl) return null;
    const idx = Math.max(0, fl.rooms.findIndex(r => r.id === rid)), r = fl.rooms[idx];
    const OX = M + (r.h + WT) * TW, OY = M + WH + 4;
    return { r, idx, n: fl.rooms.length, fl, fi, OX, OY, W: Math.ceil(OX + (r.w + WT) * TW + M), H: Math.ceil(OY + (r.w + r.h + WT) * TH + SLAB + M) };
  }

  // ---------- 畫 ----------
  // 多邊形：掃描線，一顆一顆判斷（硬邊）；x 已經 setTransform 成放大 z 倍，所以座標都用一倍的顆
  function poly(x, pts, col) {
    let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
    for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; }
    y0 = Math.floor(y0); y1 = Math.ceil(y1); x0 = Math.floor(x0); x1 = Math.ceil(x1); x.fillStyle = col;
    const n = pts.length;
    for (let y = y0; y <= y1; y++) { const py = y + .5, xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py)) xs.push((xj - xi) * (py - yi) / (yj - yi) + xi); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.ceil(xs[k] - .5), b = Math.floor(xs[k + 1] - .5); if (b >= a) x.fillRect(a, y, b - a + 1, 1); } }
  }
  // 人工草皮（地墊，2026-12-11）：跟中秋的人工草皮地板同一套顏色（#6e8a46／#667f3f），大片深淺照畫布座標，一根根草葉左上亮、右下一顆影子（光從左上來）；
  // 顏色只看畫布上的位置（不看是哪一塊地墊），所以相鄰的地墊接得起來、看不出接縫
  const turfPx = (px, py) => { const base = hash(Math.floor((px + 2 * py) / 11) + 311, Math.floor((2 * py - px) / 11) + 97) > .62 ? '#667f3f' : '#6e8a46', h = hash(px, py);
    if (h > .9 || hash(px, py + 1) > .965) return sh(base, .16); if (hash(px - 1, py - 1) > .9) return sh(base, -.14); return h < .03 ? sh(base, -.1) : base; };
  function turfFill(x, P, W, H) {   // 頂面那塊平行四邊形裡每一顆（邊上多算一點點，兩塊共用的邊不會漏一排）
    const p0 = P(0, 0, 0), pu = P(W, 0, 0), pv = P(0, H, 0), pw = P(W, H, 0), ux = pu[0] - p0[0], uy = pu[1] - p0[1], vx = pv[0] - p0[0], vy = pv[1] - p0[1], det = ux * vy - uy * vx, E = 1e-6;
    if (!det) return; const xs = [p0[0], pu[0], pv[0], pw[0]], ys = [p0[1], pu[1], pv[1], pw[1]];
    for (let py = Math.floor(Math.min(...ys)); py <= Math.ceil(Math.max(...ys)); py++) for (let px = Math.floor(Math.min(...xs)); px <= Math.ceil(Math.max(...xs)); px++) {
      const cx = px + .5 - p0[0], cy = py + .5 - p0[1], al = (cx * vy - cy * vx) / det, be = (ux * cy - uy * cx) / det;
      if (al < -E || al > 1 + E || be < -E || be > 1 + E) continue; x.fillStyle = turfPx(px, py); x.fillRect(px, py, 1, 1); } }
  const inPoly = (pts, px, py) => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) ins = !ins; } return ins; };

  // 一件家具：在自己的座標畫（u 沿寬、v 沿深，v = 0 是背面、v = h 是正面；z 往上，單位是顆），轉到房間的格子
  // rot 0 背貼北牆（正面朝 +y）、1 貼東牆（朝 −x）、2 貼南牆（朝 −y）、3 貼西牆（朝 +x），跟 xiaodao-room.js 的轉法一樣
  function xform(rot, ax, ay, w, h) {
    return [(u, v) => [ax + u, ay + v], (u, v) => [ax + (h - v), ay + u], (u, v) => [ax + (w - u), ay + (h - v)], (u, v) => [ax + v, ay + (w - u)]][rot & 3];
  }
  // 自己座標的哪一面，轉完朝哪：看得到的只有 +x、+y
  const NORMAL = { '+v': ['+y', '-x', '-y', '+x'], '-v': ['-y', '+x', '+y', '-x'], '+u': ['+x', '+y', '-x', '-y'], '-u': ['-x', '-y', '+x', '+y'] };

  function makeView(x, OX, OY) {
    const iso = (i, j, z = 0) => [OX + (i - j) * TW, OY + (i + j) * TH - z];
    return { iso };
  }

  // 燈罩（2026-11-27 家具審稿：原本是一塊平板像路牌）：上窄下寬的梯形，左亮右暗、頂一列亮、下緣一列暗（晚上下緣最亮）；bowl 是碗形（弧形落地燈）
  function shade(x, a, b2, wTop, wBot, h, col, nt, bowl) {
    const body = nt ? sh(col, .3) : col;
    for (let r = 0; r < h; r++) { const f = r / Math.max(1, h - 1), w = Math.round(wTop + (wBot - wTop) * (bowl ? Math.sqrt(f) : f)), x0 = a - Math.floor(w / 2), y = b2 - h + r;
      for (let i = 0; i < w; i++) { const t = w > 1 ? i / (w - 1) : .5;
        x.fillStyle = r === 0 ? sh(body, .3) : r === h - 1 ? (nt ? '#ffe7a8' : sh(col, -.25)) : t < .28 ? sh(body, .2) : t > .74 ? sh(body, -.18) : body; x.fillRect(x0 + i, y, 1, 1); } }
  }
  // 圓花瓶插三朵花（六人長桌，原本是一塊橘色方塊像盒子）
  function vase(x, a, b2) {
    [[2, 0], [3, 1], [3, 2], [3, 3], [2, 4], [1, 5], [1, 6]].forEach(([hw, r]) => { for (let i = -hw; i < hw; i++) { x.fillStyle = i === -hw ? '#fbf9f4' : i === hw - 1 ? '#c4bcae' : '#e9e1cf'; x.fillRect(a + i, b2 - 1 - r, 1, 1); } });
    x.fillStyle = '#5e8a46'; [[-2, 7], [-2, 8], [0, 7], [0, 8], [0, 9], [1, 7], [2, 8]].forEach(([u, r]) => x.fillRect(a + u, b2 - 1 - r, 1, 1));
    x.fillStyle = '#7da35e'; x.fillRect(a - 3, b2 - 9, 1, 1); x.fillRect(a + 2, b2 - 10, 1, 1);
    [[-3, 10, '#b33a2f', '#d9665a'], [-1, 11, '#e8c35a', '#f6e3a0'], [2, 10, '#f3efe6', '#ffffff']].forEach(([u, r, c1, c2]) => { x.fillStyle = c1; x.fillRect(a + u, b2 - 1 - r, 2, 2); x.fillStyle = c2; x.fillRect(a + u, b2 - 1 - r, 1, 1); });
  }

  // 小盆栽的葉子（後 20 件審稿：原本是幾條橫的綠長條）：尖橢圓葉從中心往外長，兩三個綠、一條葉脈
  function leaf(x, ax, ay, ang, len, wid, c1, c2, rib) {
    const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(len + wid);
    for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const s0 = xx * ca + yy * sa, t0 = -xx * sa + yy * ca; if (s0 < 0 || s0 > len) continue; const hw = wid * Math.sin(Math.PI * s0 / len); if (Math.abs(t0) > hw) continue;
      x.fillStyle = Math.abs(t0) < .5 && s0 > 1 && s0 < len - 1 ? rib : t0 < 0 ? c2 : c1; x.fillRect(ax + xx, ay + yy, 1, 1); }
  }
  function sprout(x, a, b2) { [[-2.5, 6, 1.7], [-2.05, 7, 1.8], [-1.6, 8, 1.9], [-1.15, 7, 1.8], [-.7, 6, 1.7], [-1.8, 5, 1.4], [-1.35, 5, 1.4]].forEach(([ang, len, wid], i) => leaf(x, a, b2 - 1, ang, len, wid, i % 2 ? '#5e8a46' : '#6e9a53', '#8ab86a', '#4f7a3e')); }
  // 小橘子樹的樹冠（後 20 件審稿）：三個色階（左上亮、右下暗）、邊緣葉叢凹凸、橘子有亮點
  function crown(x, a, b2) {
    const cy = b2 - 7;
    for (let yy = -8; yy <= 8; yy++) for (let xx = -8; xx <= 8; xx++) { const th = Math.atan2(yy, xx), rr = 6.6 + .9 * Math.sin(th * 6 + .7) + .5 * Math.sin(th * 11), d = Math.hypot(xx, yy); if (d > rr) continue;
      const l = (-xx - yy) / 9 + (hash(xx + 9, yy + 9) - .5) * .35; const hh2 = hash(xx * 3 + 31, yy * 5 + 17); x.fillStyle = d > rr - 1 && xx + yy > 2 ? '#3b5e2e' : l > .45 ? (hh2 > .72 ? '#7fae5e' : '#9cc576') : l > -.05 ? (hh2 > .85 ? '#5e8a46' : '#6e9a53') : '#4f7a3e'; x.fillRect(a + xx, cy + yy, 1, 1); }
    [[-3, -3], [3, -1], [-4, 2], [1, 3], [4, -4], [-1, -5], [5, 2]].forEach(([u, v]) => { x.fillStyle = '#f08a2c'; x.fillRect(a + u, cy + v, 2, 2); x.fillStyle = '#ffc07a'; x.fillRect(a + u, cy + v, 1, 1); x.fillStyle = '#c96a1c'; x.fillRect(a + u + 1, cy + v + 1, 1, 1); });
  }
  // 龜背芋（後 20 件審稿：原本像花椰菜）：五片大心形葉、葉緣斜的裂口、中脈旁邊幾個小洞，葉柄從盆裡長出來
  function monstera(x, a, b2) {
    const L = [[-2.6, 12, 6, 9], [-1.95, 13, 6.4, 16], [-1.2, 13, 6.4, 15], [-.55, 12, 6, 8]];   // 第二輪：葉子細細分岔像棕櫚 → 四片寬的大心形葉、外緣幾道缺口
    L.forEach(([ang, len, wid, rise]) => { const ca = Math.cos(ang), sa = Math.sin(ang), bx = a + Math.round(ca * rise * .55), by = b2 - Math.round(rise);
      for (let t = 0; t <= 1; t += .05) { x.fillStyle = '#4f7a3e'; x.fillRect(Math.round(a + (bx - a) * t), Math.round(b2 - 1 + (by - b2 + 1) * t), 1, 1); }
      const R = Math.ceil(len + wid);
      for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const s0 = xx * ca + yy * sa, t0 = -xx * sa + yy * ca, at = Math.abs(t0); if (s0 < 0 || s0 > len) continue;
        const hw = wid * Math.sqrt(Math.max(0, 1 - Math.pow((s0 - len * .5) / (len * .5), 2))); if (at > hw) continue;
        if (s0 < len * .2 && at < (len * .2 - s0) * .9) continue;   // 心形的凹口
        if (at > hw * .5 && at > 2 && [.36, .58, .8].some(f => Math.abs(s0 - (len * f + at * .35)) < .5)) continue;   // 斜的裂口
        if ([[.46, 2.4], [.66, -2.4]].some(([f, tt]) => Math.hypot(s0 - len * f, t0 - tt) < 1.1)) continue;   // 小洞（第二輪：一顆的洞又多，1 倍下碎碎的 → 兩個、大一點）
        x.fillStyle = at < .5 ? '#3f6a33' : t0 < 0 ? '#7aa65a' : '#5e8a46'; x.fillRect(bx + xx, by + yy, 1, 1); } });
  }
  // ===== 2026-12-03 家具擴增的手畫零件 =====
  // 懶骨頭：一坨，下面寬、靠背那頭高、坐的地方凹一點；光從左上來，底下一圈暗
  function beanbag(x, a, b2, col) {   // 2026-12-03 審稿（像金字塔、漁夫帽）：一顆壓扁的大圓袋，底下平貼地、左後鼓高一點當靠背、右上壓一個坐窩；光從左上，只分四階（布的感覺，不要石頭的稜角）
    const base = b2 - 3, cy = -5.5;
    const ry = xx => 6.6 + Math.max(0, -xx) * .12;
    const body = (xx, yy) => yy <= 2 && (xx / 10) ** 2 + ((yy - cy) / (yy < cy ? ry(xx) : 7.5)) ** 2 <= 1;
    const dent = (xx, yy) => ((xx - 4.5) / 4.2) ** 2 + ((yy + 9.6) / 2.6) ** 2;
    const ins = (xx, yy) => body(xx, yy) && !(dent(xx, yy) < 1 && yy < -9.8);   // 坐窩上半邊挖掉 → 頂上那條線往下凹
    x.fillStyle = 'rgba(40,28,18,.2)'; for (let xx = -11; xx <= 12; xx++) for (let yy = 0; yy <= 4; yy++) if (((xx - .5) / 11.5) ** 2 + ((yy - 2) / 2.2) ** 2 <= 1) x.fillRect(a + xx, base + yy, 1, 1);   // 地影
    for (let yy = -14; yy <= 2; yy++) for (let xx = -11; xx <= 11; xx++) {
      if (!ins(xx, yy)) continue;
      const nx = xx / 10, ny = (yy - cy) / 7, l = -nx * .55 - ny * .7, dn = dent(xx, yy);
      let c = l > .55 ? sh(col, .28) : l > .05 ? sh(col, .12) : l > -.45 ? col : sh(col, -.18);
      if (dn < 1) c = dn < .55 ? sh(col, -.16) : yy > -10 ? sh(col, .2) : sh(col, -.06);   // 坐窩：中間暗、前緣亮（被壓出來的邊）
      if (!ins(xx, yy + 1) || yy === 2) c = sh(col, -.3);   // 貼地那一圈
      else if (!ins(xx + 1, yy) && xx > 0) c = sh(col, -.24);
      else if (!ins(xx, yy - 1) && !(dn < 1.4)) c = l > 0 ? sh(col, .36) : sh(col, .14);   // 頂上一條亮邊
      x.fillStyle = c; x.fillRect(a + xx, base + yy, 1, 1);
    }
    for (let xx = -9; xx <= 9; xx += 1) { const yy = Math.round(-2.5 + xx * xx * .018 - xx * .05); if (ins(xx, yy) && xx % 3 !== 2) { x.fillStyle = sh(col, -.2); x.fillRect(a + xx, base + yy, 1, 1); } }   // 一圈縫線（第二輪：紅色那顆像蘋果）
    x.fillStyle = sh(col, -.22); [[-3, -7], [-2, -6], [-1, -6]].forEach(([xx, yy]) => x.fillRect(a + xx, base + yy, 1, 1));   // 一道布的皺褶
  }
  // 仙人掌：一根圓柱（左亮右暗、直條稜線、白色小刺），n=1 的那株有一隻手、頂上一朵粉紅花
  function cactus(x, a, b2, h, n) {   // n=1 最高那株（柱狀、一隻手、頂上粉紅花）；n=0 中間那株（柱狀、一隻手）；n=2 最矮的圓球
    const by = b2 - 1;
    if (n === 2) { for (let yy = -h; yy <= 0; yy++) for (let xx = -3; xx <= 3; xx++) { const e = (xx / 3.2) ** 2 + ((yy + h / 2) / (h / 2 + .6)) ** 2; if (e > 1) continue;
        x.fillStyle = xx === 0 || xx === 2 || xx === -2 ? (xx < 0 ? '#7da35e' : '#4f7a3e') : xx < 0 ? '#8ab86a' : xx > 1 ? '#3f6a33' : '#6e9a53'; x.fillRect(a + xx, by + yy, 1, 1); }
      x.fillStyle = '#f6f3ec'; [[-3, -2], [3, -3], [0, -h - 1]].forEach(([xx, yy]) => x.fillRect(a + xx, by + yy, 1, 1)); return; }
    const w = 4;
    const col = (i, w2) => i === 0 ? '#8ab86a' : i === w2 - 1 ? '#3f6a33' : i % 2 ? '#5e8a46' : '#6e9a53';
    for (let r = 0; r < h; r++) { const ww = r === h - 1 ? w - 2 : w, x0 = a - Math.floor(ww / 2); for (let i = 0; i < ww; i++) { x.fillStyle = col(i, ww); x.fillRect(x0 + i, by - r, 1, 1); } if (r % 3 === 1) { x.fillStyle = '#f6f3ec'; x.fillRect(x0 - 1, by - r, 1, 1); x.fillRect(x0 + ww, by - r - 1, 1, 1); } }
    const arm = n === 1 ? [a + 2, 4, 4] : [a - 4, 2, 3];   // 手：從旁邊伸出去再往上
    { const [ax, z0, len] = arm, s0 = ax > a ? 1 : -1; x.fillStyle = '#6e9a53'; x.fillRect(ax + (s0 > 0 ? 0 : 1), by - z0, 2, 1); for (let r = 0; r < len; r++) { x.fillStyle = s0 > 0 ? '#5e8a46' : '#8ab86a'; x.fillRect(ax + (s0 > 0 ? 1 : 0), by - z0 - 1 - r, 1, 1); x.fillStyle = s0 > 0 ? '#3f6a33' : '#6e9a53'; x.fillRect(ax + (s0 > 0 ? 2 : 1), by - z0 - 1 - r, 1, 1); } }
    if (n === 1) { x.fillStyle = '#e88fa6'; x.fillRect(a - 1, by - h - 1, 3, 2); x.fillStyle = '#f8d6de'; x.fillRect(a - 1, by - h - 1, 1, 1); x.fillStyle = '#f6cd72'; x.fillRect(a, by - h, 1, 1); }
  }
  // 天堂鳥：葉柄從盆裡長出來、長橢圓大葉（中脈、左亮右暗），兩朵橘藍的花
  function paradise(x, a, b2) {
    const L = [[-2.25, 15, 3.6, 18], [-1.85, 16, 3.8, 26], [-1.45, 15, 3.6, 30], [-1.1, 16, 3.8, 24], [-.75, 14, 3.4, 17], [-1.65, 12, 3, 12]];
    L.forEach(([ang, len, wid, rise], i) => { const bx = a + Math.round(Math.cos(ang) * rise * .45), by = b2 - Math.round(rise);
      for (let t = 0; t <= 1; t += .04) { x.fillStyle = i % 2 ? '#4f7a3e' : '#5e8a46'; x.fillRect(Math.round(a + (bx - a) * t), Math.round(b2 - 1 + (by - b2 + 1) * t), 1, 1); }
      leaf(x, bx, by, ang, len, wid, i % 2 ? '#5e8a46' : '#6e9a53', '#8ab86a', '#3f6a33'); });
    // 花（2026-12-03 審稿：花大一點、看得出尖嘴）：一條綠灰色的尖嘴（苞片）橫著、往前尖；上面一排橘色冠羽往上斜、前面一支藍色的舌
    [[a - 9, b2 - 21, 1], [a + 4, b2 - 26, 1]].forEach(([u, v]) => { x.fillStyle = '#4f7a3e'; x.fillRect(u - 1, v + 1, 1, 4);
      for (let k2 = 0; k2 < 8; k2++) { x.fillStyle = k2 < 6 ? '#6f8a6a' : '#5e7a5a'; x.fillRect(u + k2, v + (k2 > 5 ? 1 : 0), 1, 1); x.fillStyle = '#4f6a4a'; if (k2 < 6) x.fillRect(u + k2, v + 1, 1, 1); }
      x.fillStyle = '#c96a1c'; x.fillRect(u + 8, v + 1, 1, 1);
      [[1, 4], [2, 6], [3, 5], [4, 7], [5, 5]].forEach(([dx, hh], i) => { for (let r = 0; r < hh; r++) { x.fillStyle = r === hh - 1 ? '#ffc07a' : i % 2 ? '#f08a2c' : '#f6a04a'; x.fillRect(u + dx + Math.floor(r / 3), v - 1 - r, 1, 1); } });
      x.fillStyle = '#3f63b0'; x.fillRect(u + 5, v - 1, 3, 1); x.fillStyle = '#6f8fd6'; x.fillRect(u + 7, v - 2, 1, 1); });
  }
  // ===== 2026-12-03 聖誕系列的手畫零件 =====
  const XL = ['#e8473c', '#f2c94c', '#5fa0e6', '#76c27a', '#f08ad0'], XLW = ['#fff1c0', '#ffe8a8'];   // 聖誕燈：彩色、暖白
  // 聖誕樹：一層一層的圓錐（下面寬、每層下緣往外撐），左亮右暗、每層上緣被上一層蓋住暗一階、邊緣針葉鋸齒；彩球、金色緞帶、燈、頂上一顆星
  // out：燈的位置（晚上再亮一層）
  function xtree(x, a, b2, H, W0, pal, orn, lc, out) {
    const by = b2 - 1, T = 4, th = H / T, hashS = (u, v) => hash(u * 7 + 31, v * 13 + 7);
    const wAt = yy => { const t = Math.min(T - 1, Math.floor(yy / th)), f = (yy - t * th) / th; return W0 * (1 - yy / (H + 2)) * (1 + .38 * (1 - f)) ; };
    for (let yy = -2; yy <= H; yy++) { const w = wAt(Math.max(0, yy)), f = (Math.max(0, yy) % th) / th;
      for (let xx = -Math.ceil(w); xx <= Math.ceil(w); xx++) { const ax = Math.abs(xx); if (ax > w) continue; if (ax > w - 1.3 && hashS(xx, yy) > .5) continue;
        if (yy < 0 && (ax < w * .45 || -yy > Math.round((ax / w) * 2 + (hashS(xx, 9) > .5 ? 0 : -1)))) continue;   // 最下層邊緣往下垂一兩顆、鋸齒（第二版審稿：像坐在盤子上）
        const l = -xx / (w + .5) + (f > .78 ? -.55 : 0) + (hashS(xx + 3, yy) - .5) * .35;
        x.fillStyle = f > .86 ? pal[4] : l > .5 ? pal[0] : l > .05 ? pal[1] : l > -.4 ? pal[2] : pal[3]; x.fillRect(a + xx, by - yy, 1, 1); } }
    for (let yy = 2; yy < H - 3; yy++) { const w = wAt(yy);   // 兩條斜斜的緞帶
      [0, 1].forEach(g => { const xx = Math.round(((yy * 1.7 + g * 9) % 18) - 9) * w / 9; if (Math.abs(xx) < w - 1) { x.fillStyle = (yy + g) % 2 ? orn[2] : orn[3]; x.fillRect(a + Math.round(xx), by - yy, 1, 1); } }); }
    for (let yy = 3; yy < H - 4; yy += 1) { const w = wAt(yy); for (let xx = -Math.floor(w) + 1; xx < w - 1; xx++) {
      const h = hashS(xx * 3 + 1, yy * 5 + 2);
      if (h > .962) { const c = orn[(xx + yy + 99) % 2]; x.fillStyle = c; x.fillRect(a + xx, by - yy, 2, 2); x.fillStyle = sh(c, .45); x.fillRect(a + xx, by - yy, 1, 1); x.fillStyle = sh(c, -.3); x.fillRect(a + xx + 1, by - yy + 1, 1, 1); }
      else if (h > .91 && h < .935) { const c = lc[(xx * 7 + yy * 3 + 99) % lc.length]; x.fillStyle = c; x.fillRect(a + xx, by - yy, 1, 1); if (out) out.push([a + xx, by - yy, c]); } } }
    const sy = by - H - 2; x.fillStyle = '#c9982f'; [[0, -2], [-1, 0], [0, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, 1], [1, 1], [0, 1], [-2, 2], [2, 2]].forEach(([u, v]) => x.fillRect(a + u, sy + v, 1, 1));
    x.fillStyle = '#f6e3a0'; [[0, -2], [0, -1], [-1, 0], [-2, 0], [0, 0]].forEach(([u, v]) => x.fillRect(a + u, sy + v, 1, 1)); if (out) out.push([a, sy, '#ffe9a0']);
  }
  const TREE_PAL = { 綠: ['#8ab86a', '#6e9a53', '#5e8a46', '#4f7a3e', '#3f6a33'], 白: ['#ffffff', '#f1f5f6', '#e2e9ec', '#cdd8dc', '#b6c4c9'] };
  // 雪人：三顆雪球（左上亮）、煤炭眼睛、紅蘿蔔鼻子、鈕扣、圍巾、毛線帽、樹枝手
  function snowman(x, a, b2, sc) {   // 第三版（使用者：要圓一點）：三顆真的圓的雪球（照像素圓的寬度一列一列排、不會有平邊），四階柔和的明暗；樹枝手、紅蘿蔔鼻子、圍巾、毛線帽
    const by = b2 - 1;
    const ball = (D, bot) => {   // D：直徑；bot：這顆最下面那一列的 y
      const R2 = (D / 2) ** 2 - .2, c = (D - 1) / 2;
      for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const dx = i - c, dy = j - c; if (dx * dx + dy * dy > R2) continue;
        const l = (-dx * .7 - dy) / (D / 2), rim = (dx + 1) ** 2 + (dy + 1) ** 2 > R2 && dx + dy > 0;
        x.fillStyle = rim ? '#c7d1d7' : l > .55 ? '#ffffff' : l > -.05 ? '#f3f6f8' : l > -.6 ? '#e4eaee' : '#d4dce1'; x.fillRect(a - Math.floor(D / 2) + i, bot - D + 1 + j, 1, 1); } };
    x.fillStyle = 'rgba(40,28,18,.18)'; for (let xx = -6; xx <= 7; xx++) for (let yy = -1; yy <= 1; yy++) if ((xx / 6.2) ** 2 + (yy / 1.5) ** 2 <= 1) x.fillRect(a + xx + 1, by + yy, 1, 1);
    ball(10, by); ball(8, by - 8); ball(7, by - 14);
    for (let i = 0; i < 2; i++) { const dir = i ? 1 : -1; for (let t = 0; t < 5; t++) { x.fillStyle = '#4a3020'; x.fillRect(a + dir * (4 + t) - (dir < 0 ? 1 : 0), by - 11 - Math.floor(t * .7), 1, 1); x.fillStyle = '#8a6a48'; x.fillRect(a + dir * (4 + t) - (dir < 0 ? 1 : 0), by - 12 - Math.floor(t * .7), 1, 1); } x.fillStyle = '#4a3020'; x.fillRect(a + dir * 7 - (dir < 0 ? 1 : 0), by - 15, 1, 1); }
    x.fillStyle = '#3d4246'; [[-2, -16], [1, -16], [-1, -9], [-1, -6]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    x.fillStyle = '#f08a2c'; x.fillRect(a - 1, by - 15, 2, 1); x.fillStyle = '#c96a1c'; x.fillRect(a + 1, by - 15, 1, 1);
    for (let xx = -3; xx <= 2; xx++) { x.fillStyle = xx < -1 ? sh(sc, .2) : xx > 0 ? sh(sc, -.25) : sc; x.fillRect(a + xx, by - 13, 1, 1); }
    x.fillStyle = sc; x.fillRect(a + 1, by - 12, 2, 3); x.fillStyle = sh(sc, -.25); x.fillRect(a + 2, by - 12, 1, 3);
    for (let yy = 0; yy < 3; yy++) for (let xx = -3 + yy; xx <= 2 - yy; xx++) { x.fillStyle = yy === 0 ? '#f3efe6' : xx < -1 ? sh(sc, .15) : xx > -1 ? sh(sc, -.2) : sc; x.fillRect(a + xx, by - 19 - yy, 1, 1); }
    x.fillStyle = '#ffffff'; x.fillRect(a - 1, by - 22, 1, 1);
  }
  // 聖誕紅：綠葉在下、紅（白）苞片一圈尖尖的往外、中間幾顆黃
  function poinsettia(x, a, b2, red) {
    const by = b2 - 3, br = red ? ['#e05a4c', '#c8432f', '#9e2f24'] : ['#ffffff', '#f1ece2', '#d8d0c2'];
    [[-2.7, 7, 2.6], [-1.6, 7, 2.6], [-.45, 7, 2.6], [-3.4, 6, 2.2], [.3, 6, 2.2]].forEach(([ang, len, wid]) => leaf(x, a, by, ang, len, wid, '#4f7a3e', '#6e9a53', '#3f6a33'));
    [[-2.95, 6.5], [-2.2, 6.8], [-1.55, 7], [-.95, 6.8], [-.25, 6.5], [-3.7, 5.4], [.55, 5.4], [-1.57, 4.2]].forEach(([ang, len], i) => leaf(x, a, by - 2, ang, len, 2.1, i % 2 ? br[1] : br[0], br[0], br[2]));
    x.fillStyle = '#e8c35a'; [[-1, -3], [1, -3], [0, -4], [0, -2]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1)); x.fillStyle = '#7da35e'; x.fillRect(a, by - 3, 1, 1);
  }
  // 拐杖糖：兩顆寬的直棍、頂上彎一個鉤；紅白斜紋、右邊一條暗
  function cane(x, a, b2, h, c1, flip) {   // 沿著中線（直上去、頂上半圓的鉤、再往下一小截）一段一段蓋 2 × 2 的方塊；顏色照走了多遠換（斜紋）
    const by = b2 - 1, d = flip ? -1 : 1, pts = [];
    for (let r = 0; r <= h; r += .5) pts.push([0, r]);
    for (let t = 0; t <= 1; t += .04) { const an = Math.PI * t; pts.push([2.6 - Math.cos(an) * 2.6, h + Math.sin(an) * 2.8]); }
    for (let r = 0; r <= 3; r += .5) pts.push([5.2, h - r]);
    let sl = 0; const seen = new Set();
    pts.forEach(([u, r], i) => { if (i) sl += Math.hypot(u - pts[i - 1][0], r - pts[i - 1][1]); const px = Math.round(u), py = Math.round(r), k = px + ':' + py; if (seen.has(k)) return; seen.add(k);
      const red = Math.floor(sl / 2.2) % 2 === 0; x.fillStyle = red ? c1 : '#fbf9f4'; x.fillRect(a + d * px - (d < 0 ? 1 : 0), by - py - 1, 2, 2); x.fillStyle = red ? sh(c1, -.25) : '#d8d0c2'; x.fillRect(a + d * px + (d < 0 ? 0 : 1), by - py, 1, 1); });
  }
  // 雪景水晶球：玻璃球（淡藍、左上兩道反光）、裡面雪地、一間紅屋頂小屋、一棵小樹、雪花
  function globe(x, a, b2) {   // 第二版：球直徑 7 顆（約 40 公分）
    const r = 3.6, cy = b2 - 1 - r;
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const d = Math.hypot(xx, yy); if (d > r) continue;
      x.fillStyle = d > r - .8 ? (xx + yy < 0 ? '#eef7fa' : '#a9c6d0') : yy > 1 ? '#ffffff' : '#cfe6ee'; x.fillRect(a + xx, cy + yy, 1, 1); }
    x.fillStyle = '#b33a2f'; x.fillRect(a - 2, cy, 2, 1); x.fillStyle = '#e9d6b5'; x.fillRect(a - 2, cy + 1, 2, 1);
    x.fillStyle = '#4f7a3e'; x.fillRect(a + 1, cy - 1, 1, 1); x.fillRect(a + 1, cy, 2, 1); x.fillStyle = '#ffffff'; x.fillRect(a - 1, cy - 2, 1, 1); x.fillRect(a + 2, cy - 2, 1, 1);
    x.fillStyle = '#f6fbfc'; x.fillRect(a - 2, cy - 2, 1, 1);
  }
  // 麋鹿角：兩支，各分兩三叉
  function antlers(x, a, b2) {   // 第二版：兩支，各分兩叉，左邊一顆亮
    const y = b2 - 1; [-1, 1].forEach(d => { const P2 = [[1, 0], [1, -1], [2, -2], [2, -3], [3, -4], [3, -5], [4, -6], [1, -3], [0, -4], [0, -5], [4, -3], [5, -4]];
      P2.forEach(([u, v]) => { x.fillStyle = '#7a5a3a'; x.fillRect(a + d * u, y + v, 1, 1); }); x.fillStyle = '#c4a47a'; [[2, -3], [3, -5], [0, -5], [5, -4]].forEach(([u, v]) => x.fillRect(a + d * u - (d < 0 ? 0 : 0), y + v, 1, 1)); });
  }
  // 金元寶：船形，兩頭翹起、中間一顆圓頂；big 大一號
  function ingot(x, a, by, big) {   // 第二版（審稿：像寶塔、草帽）：船形——底下一條弧、兩頭高高翹起的耳朵、中間一顆圓頂
    const w = big ? 5 : 4;
    for (let xx = -w; xx <= w; xx++) { const ax = Math.abs(xx), bot = by - Math.round((ax / w) ** 2 * 1.5), top = by - 2 - (ax >= w - 1 ? 2 : ax >= w - 2 ? 1 : 0);
      for (let y = top; y <= bot; y++) { x.fillStyle = y === top ? '#f6e3a0' : y === bot ? '#8a6420' : xx > 1 ? '#a77f25' : '#d4a83c'; x.fillRect(a + xx, y, 1, 1); } }
    const r = big ? 2.2 : 1.7; for (let yy = -3; yy <= 0; yy++) for (let xx = -3; xx <= 3; xx++) { if ((xx / r) ** 2 + ((yy + .3) / (r * .9)) ** 2 > 1) continue; x.fillStyle = xx + yy < -1 ? '#fbeec0' : xx > 0 ? '#d4a83c' : '#e8c35a'; x.fillRect(a + xx, by - 3 + yy, 1, 1); }
  }

  // 走馬燈：六角燈罩（畫面上看到三面）、上下紅框、金頂，紙面上奔馬剪影；bright：晚上紙面亮
  function hexLamp(x, a, b2, bright) {
    const by = b2 - 1, paper = bright ? ['#ffe9b0', '#ffd890', '#f6c070'] : ['#f6e3a0', '#ecd48c', '#d8bd76'], H = 11;
    [[-6, -2, 0], [-2, 2, 1], [2, 6, 2]].forEach(([x0, x1, f]) => { for (let xx = x0; xx < x1; xx++) for (let yy = 1; yy < H; yy++) { x.fillStyle = paper[f]; x.fillRect(a + xx, by - yy, 1, 1); } });
    x.fillStyle = bright ? '#8a5a3a' : '#4a3020'; [[-5, -5], [-4, -5], [-3, -6], [-4, -4], [-5, -3], [-3, -3], [0, -6], [1, -6], [2, -7], [0, -4], [-1, -3], [1, -3], [3, -6], [4, -6], [5, -5], [4, -4], [3, -3], [5, -3]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    x.fillStyle = '#b33a2f'; x.fillRect(a - 6, by, 12, 1); x.fillRect(a - 6, by - H, 12, 1); x.fillStyle = '#8f2c24'; x.fillRect(a - 2, by - H + 1, 1, H - 1); x.fillRect(a + 2, by - H + 1, 1, H - 1);
    x.fillStyle = '#d4a83c'; x.fillRect(a - 4, by - H - 1, 8, 1); x.fillRect(a - 1, by - H - 3, 2, 2); x.fillStyle = '#e8c35a'; x.fillRect(a - 1, by + 1, 2, 3);
  }
  // 地毯上的祥雲（畫面上 9 × 4，金色）
  const CLOUD_S = ['.###..###.', '#...##...#', '#.#.#..#.#', '.#..#.#..#', '..##...##.'];   // 第二版：如意雲（兩頭往內捲）
  function cloudSpr(x, a, cy) { CLOUD_S.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '#') return; x.fillStyle = j < 2 ? '#e8c35a' : '#d4a83c'; x.fillRect(a - 4 + i, cy - 2 + j, 1, 1); })); }
  // 地毯上的六角雪花（畫面上 7 × 5，扁一點像躺在地上）
  const FLAKE = ['...#...', '#..#..#', '.#####.', '#..#..#', '...#...'];
  function flake(x, a, cy) { FLAKE.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '#') return; x.fillStyle = i === 3 && j === 2 ? '#ffffff' : '#e3eaee'; x.fillRect(a - 3 + i, cy - 2 + j, 1, 1); })); }
  // 蝴蝶結（禮物頂上）
  function bow(x, a, b2, c) { x.fillStyle = c; [[-2, -1], [-1, -2], [-1, -1], [1, -2], [1, -1], [2, -1], [0, -1]].forEach(([u, v]) => x.fillRect(a + u, b2 + v, 1, 1)); x.fillStyle = sh(c, .35); x.fillRect(a - 1, b2 - 2, 1, 1); x.fillStyle = sh(c, -.3); x.fillRect(a, b2 - 1, 1, 1); }
  // 燭火：一顆亮黃、上面一顆白；out 給晚上亮
  function flame(x, a, b2, out) { x.fillStyle = '#f6a04a'; x.fillRect(a, b2 - 2, 1, 2); x.fillStyle = '#ffe9a0'; x.fillRect(a, b2 - 3, 1, 1); if (out) out.push([a, b2 - 2, '#ffd27a']); }
  // ===== 2026-12-03 新春系列的手畫零件 =====
  // 畫面上的橢圓（圓桌面、盤子）：上半亮、下緣一圈暗；edge 是下面那一圈桌邊的厚度
  function ell(x, cx, cy, rx, ry, col, edge) {
    for (let yy = -Math.ceil(ry); yy <= Math.ceil(ry) + (edge || 0); yy++) for (let xx = -Math.ceil(rx); xx <= Math.ceil(rx); xx++) {
      const e = (xx / rx) ** 2 + (yy / ry) ** 2, e2 = (xx / rx) ** 2 + ((yy - (edge || 0)) / ry) ** 2;
      if (e <= 1) { x.fillStyle = e > .82 && yy > 0 ? sh(col, -.12) : xx + yy * 2 < -rx * .6 && e < .7 ? sh(col, .12) : col; x.fillRect(Math.round(cx + xx), Math.round(cy + yy), 1, 1); }
      else if (edge && e2 <= 1 && yy > 0) { x.fillStyle = sh(col, -.3); x.fillRect(Math.round(cx + xx), Math.round(cy + yy), 1, 1); } }
  }
  // 紅燈籠：圓胖、上下金蓋、幾條直的折線、下面一撮金穗；out 給晚上亮
  function lantern(x, a, top, r, bright) {   // 第二版：橢圓紅燈籠、金頂蓋和底座、四條直骨線、金流蘇；bright：晚上整顆亮（暖色）
    const C3 = bright ? ['#ffd08a', '#ffb070', '#f08a4a', '#e8c35a'] : ['#e05a4c', '#c8432f', '#a8322a', '#c9982f'];
    x.fillStyle = C3[3]; x.fillRect(a - 2, top, 5, 1); x.fillRect(a - 3, top + 1, 7, 1);
    const H = Math.round(r * 2.2);
    for (let yy = 0; yy < H; yy++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - ((yy - (H - 1) / 2) / (H / 2)) ** 2)) * r * 1.15) + (yy > 0 && yy < H - 1 ? 1 : 0);
      for (let xx = -w; xx <= w; xx++) { const rib = Math.abs(xx) === Math.round(w * .5) || xx === 0; x.fillStyle = rib ? C3[2] : xx < -w * .4 ? C3[0] : xx > w * .5 ? C3[2] : C3[1]; x.fillRect(a + xx, top + 2 + yy, 1, 1); } }
    x.fillStyle = C3[3]; x.fillRect(a - 3, top + 2 + H, 7, 1); x.fillRect(a - 2, top + 3 + H, 5, 1);
    x.fillStyle = bright ? '#ffe9a0' : '#e8c35a'; for (let k = -1; k <= 1; k++) x.fillRect(a + k, top + 4 + H, 1, 3 + (k === 0 ? 1 : 0));
  }

  // 舞獅頭：大圓頭、單角、額頭圓鏡、兩顆大眼、白毛眉和鬍子、張開的嘴
  function lion(x, a, b2, col) {   // 第二版（審稿：像番茄、南瓜）：寬臉、一圈毛邊（白或金）、額頭小圓鏡、大眼睛加眼皮、粗眉、張大的嘴露白牙、短短亮色的角
    const by = b2 - 1, c2 = col === 'gold' ? ['#f2d07a', '#d4a83c', '#a77f25'] : ['#e05a4c', '#c8432f', '#8f2c24'], fur = col === 'gold' ? '#f6f3ec' : '#f2c94c';
    for (let yy = 0; yy < 15; yy++) for (let xx = -11; xx <= 11; xx++) { const e = (xx / 11) ** 2 + ((yy - 7) / 7.4) ** 2; if (e > 1) continue;
      if (e > .72) { if (hash(xx + 30, yy + 30) > .35 || e < .82) { x.fillStyle = xx < 0 ? fur : sh(fur, -.12); x.fillRect(a + xx, by - yy, 1, 1); } continue; }
      x.fillStyle = xx + (14 - yy) * .6 < -2 ? c2[0] : xx > 5 || yy < 3 ? c2[2] : c2[1]; x.fillRect(a + xx, by - yy, 1, 1); }
    [-3, 3].forEach(u => { x.fillStyle = '#f2c94c'; x.fillRect(a + u - 1, by - 16, 2, 2); x.fillStyle = '#f6e3a0'; x.fillRect(a + u - 1, by - 16, 1, 1); });   // 第三版：頭頂兩個小圓角
    x.fillStyle = '#d4a83c'; x.fillRect(a - 1, by - 13, 3, 3); x.fillStyle = '#c3d8de'; x.fillRect(a, by - 12, 1, 1);
    [-6, 3].forEach(u => { x.fillStyle = '#30353a'; x.fillRect(a + u - 1, by - 11, 6, 1); x.fillStyle = '#ffffff'; x.fillRect(a + u, by - 10, 4, 3); x.fillStyle = '#30353a'; x.fillRect(a + u + 1, by - 9, 2, 2); x.fillStyle = c2[2]; x.fillRect(a + u, by - 10, 4, 1); });
    x.fillStyle = '#7a1f1a'; x.fillRect(a - 5, by - 6, 11, 3); x.fillStyle = '#ffffff'; for (let k = -5; k <= 5; k += 2) { x.fillRect(a + k, by - 6, 1, 1); x.fillRect(a + k, by - 4, 1, 1); }
    x.fillStyle = '#e05a4c'; x.fillRect(a - 1, by - 5, 3, 1);
    x.fillStyle = c2[0]; x.fillRect(a - 1, by - 8, 3, 2); x.fillStyle = '#30353a'; x.fillRect(a - 1, by - 7, 1, 1); x.fillRect(a + 1, by - 7, 1, 1);
  }

  // 生肖羊：毛茸茸白身體（一顆顆捲毛）、米色臉、彎彎的角、紅領巾掛一顆金鈴
  function sheep(x, a, b2) {   // 第二版（審稿：像一團棉花）：捲毛身體分三階明暗、深一點的米咖啡臉、深咖啡捲角、大一點的紅領巾和金鈴
    const by = b2 - 1;
    x.fillStyle = 'rgba(40,28,18,.2)'; for (let xx = -8; xx <= 9; xx++) x.fillRect(a + xx, by, 1, 1);
    [[-5], [-2], [3], [6]].forEach(([u]) => { x.fillStyle = '#5e4a3a'; x.fillRect(a + u, by - 2, 2, 2); });
    for (let yy = 2; yy < 12; yy++) for (let xx = -8; xx <= 8; xx++) { const e = (xx / 8.2) ** 2 + ((yy - 7) / 5.2) ** 2; if (e > 1) continue; const l = (-xx * .6 + (yy - 7)) / 6, bump = hash(xx + 20, yy + 30) > .6;
      x.fillStyle = e > .8 && xx + (7 - yy) > 2 ? '#c9c1b2' : l > .3 ? (bump ? '#ffffff' : '#f6f3ec') : l > -.4 ? (bump ? '#f1ece2' : '#e6e0d4') : '#d6cebf'; x.fillRect(a + xx, by - yy, 1, 1); }
    for (let yy = 7; yy < 15; yy++) for (let xx = -10; xx <= -3; xx++) { const e = ((xx + 6.5) / 3.4) ** 2 + ((yy - 11) / 3.8) ** 2; if (e > 1) continue; x.fillStyle = e > .75 && xx > -6 ? '#b49570' : xx < -8 ? '#e2c9a2' : '#d2b48a'; x.fillRect(a + xx, by - yy, 1, 1); }
    x.fillStyle = '#30353a'; x.fillRect(a - 8, by - 12, 1, 1); x.fillRect(a - 5, by - 12, 1, 1); x.fillStyle = '#e8a68a'; x.fillRect(a - 7, by - 9, 2, 1);
    x.fillStyle = '#6e4a30'; [[-10, -15], [-11, -14], [-11, -13], [-10, -12], [-9, -12], [-3, -15], [-2, -14], [-2, -13], [-3, -12], [-4, -12]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    x.fillStyle = '#9a7454'; [[-10, -15], [-3, -15]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    x.fillStyle = '#ffffff'; [[-8, -15], [-6, -16], [-5, -15]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    x.fillStyle = '#c8432f'; for (let xx = -8; xx <= -1; xx++) x.fillRect(a + xx, by - 7, 1, 2); x.fillStyle = '#e05a4c'; x.fillRect(a - 8, by - 7, 3, 1);
    x.fillStyle = '#e8c35a'; x.fillRect(a - 5, by - 5, 3, 3); x.fillStyle = '#f6e3a0'; x.fillRect(a - 5, by - 5, 1, 1); x.fillStyle = '#a77f25'; x.fillRect(a - 4, by - 3, 1, 1);
    x.fillStyle = '#efe9dc'; x.fillRect(a + 8, by - 9, 2, 2);
  }

  // 梅花：彎彎的老枝（深咖啡、亮邊）、一朵朵五瓣小花（紅或白）、黃花心
  function plum(x, a, b2, red) {
    const by = b2 - 1, br = [[0, 0], [0, -1], [-1, -2], [-1, -3], [0, -4], [1, -5], [2, -6], [2, -7], [1, -8], [3, -8], [4, -9], [5, -10], [-1, -5], [-2, -6], [-3, -7], [-4, -7], [-5, -8], [0, -9], [-1, -10], [-1, -11], [6, -11], [-6, -9]];
    br.forEach(([u, v]) => { x.fillStyle = '#4a3020'; x.fillRect(a + u, by + v, 1, 1); }); [[0, -1], [-1, -3], [1, -5], [3, -8]].forEach(([u, v]) => { x.fillStyle = '#7a5a3a'; x.fillRect(a + u - 1, by + v, 1, 1); });
    const pc = red ? ['#e8606a', '#c8432f'] : ['#ffffff', '#b9b0a2'];   // 白梅：右下一顆深一點當描邊
    [[2, -9], [5, -11], [6, -12], [-1, -12], [-4, -8], [-6, -10], [-2, -7], [3, -6], [1, -10], [-5, -7]].forEach(([u, v]) => { x.fillStyle = pc[0]; [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([p, q]) => x.fillRect(a + u + p, by + v + q, 1, 1)); x.fillStyle = '#e8c35a'; x.fillRect(a + u, by + v, 1, 1); x.fillStyle = pc[1]; x.fillRect(a + u + 1, by + v + 1, 1, 1); });
  }
  // 蝴蝶蘭：兩支彎彎的花梗、一串花（五瓣、中間一點深色），底下兩三片寬葉
  function orchid(x, a, b2, purple) {   // 第二版：花大一點（五瓣、中間深一點的唇）、花梗彎成弧線，白花加一圈淡灰描邊
    const by = b2 - 1, fc = purple ? ['#d08ac0', '#a8649a', '#7a3a6e'] : ['#ffffff', '#e6e0d4', '#d4a83c'];
    [[-1, 5, 2.4], [1, 5, 2.2], [-2.6, 4, 2]].forEach(([ang, len, wid]) => leaf(x, a, by, -Math.PI / 2 + ang * .45, len, wid, '#4f7a3e', '#6e9a53', '#3f6a33'));
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([Math.round(7 * t * t), Math.round(-1 - 17 * Math.sin(Math.min(t, .7) / .7 * Math.PI / 2) + Math.max(0, t - .7) * 12)]); }   // 第三版（審稿：花梗斷掉、花浮在半空）：從盆子一路連上去再彎下來
    x.fillStyle = '#6e8a4a'; pts.forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    [pts[24], pts[29], pts[34], pts[40]].forEach(([u, v], i) => { const fx = a + u, fy = by + v + 2;
      [[-2, 0], [2, 0], [-1, -1], [1, -1], [0, -2], [-1, 1], [1, 1], [-2, -1], [2, -1]].forEach(([p, q]) => { x.fillStyle = purple ? fc[0] : '#c9c1b2'; x.fillRect(fx + p, fy + q, 1, 1); });
      [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]].forEach(([p, q]) => { x.fillStyle = fc[0]; x.fillRect(fx + p, fy + q, 1, 1); }); x.fillStyle = fc[2]; x.fillRect(fx, fy, 1, 1); x.fillStyle = fc[1]; x.fillRect(fx, fy + 1, 1, 1); });
  }

  // 金桔樹：圓圓的一團（深綠、亮綠點），掛滿橘色小果子，幾個小紅包
  function kumquat(x, a, b2) {
    const by = b2 - 1;
    x.fillStyle = '#5e3c22'; x.fillRect(a, by - 3, 1, 4);
    for (let yy = 2; yy < 17; yy++) for (let xx = -8; xx <= 8; xx++) { const e = (xx / 8) ** 2 + ((yy - 9.5) / 7.6) ** 2; if (e > 1 || (e > .85 && hash(xx + 9, yy) > .5)) continue; x.fillStyle = xx + (16 - yy) * .5 < -1 && e < .7 ? '#6e9a53' : xx > 3 ? '#3f6a33' : hash(xx, yy) > .8 ? '#5e8a46' : '#4f7a3e'; x.fillRect(a + xx, by - yy, 1, 1); }
    for (let yy = 3; yy < 16; yy++) for (let xx = -7; xx <= 7; xx++) { const e = (xx / 7) ** 2 + ((yy - 9.5) / 6.6) ** 2; if (e > 1 || hash(xx * 3 + 50, yy * 7) < .86) continue; x.fillStyle = '#f0a030'; x.fillRect(a + xx, by - yy, 1, 1); x.fillStyle = '#ffd27a'; if (xx < 0) x.fillRect(a + xx, by - yy - 1, 1, 1); }
    [[-4, -8], [3, -12], [5, -6]].forEach(([u, v]) => { x.fillStyle = '#c8432f'; x.fillRect(a + u, by + v, 2, 3); x.fillStyle = '#e8c35a'; x.fillRect(a + u, by + v + 1, 2, 1); });
  }
  // 搖錢樹：咖啡色樹幹分三枝，每枝垂一串金幣（中間方孔）和紅繩
  function moneyTree(x, a, b2) {   // 第二版（審稿：像向日葵）：粗樹幹分三枝、幾叢綠葉，枝上用紅繩各掛兩三枚方孔圓錢
    const by = b2 - 1;
    const tr = [[0, 0], [1, 0], [0, -1], [1, -1], [0, -2], [1, -2], [0, -3], [1, -3], [0, -4], [1, -4], [0, -5], [-1, -6], [-2, -7], [-3, -8], [-4, -9], [1, -6], [2, -7], [3, -8], [4, -9], [5, -10], [0, -7], [0, -8], [0, -9], [0, -10], [0, -11], [-1, -12]];
    tr.forEach(([u, v]) => { x.fillStyle = u >= 1 ? '#5e3c22' : '#7a5232'; x.fillRect(a + u, by + v, 1, 1); });
    [[-4, -10], [5, -11], [-1, -13]].forEach(([u, v]) => { x.fillStyle = '#4f7a3e'; x.fillRect(a + u - 2, by + v - 1, 5, 2); x.fillStyle = '#6e9a53'; x.fillRect(a + u - 1, by + v - 2, 3, 1); });
    const coin = (cx, cy) => { [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]].forEach(([u, v]) => { x.fillStyle = v < 0 || u < 0 ? '#f2d07a' : '#a77f25'; x.fillRect(cx + u, cy + v, 1, 1); }); [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0]].forEach(([u, v]) => { x.fillStyle = '#e8c35a'; x.fillRect(cx + u, cy + v, 1, 1); }); x.fillStyle = '#5e3c22'; x.fillRect(cx, cy, 1, 1); };   // 第三版：圓錢（外圈亮暗、中間方孔）
    [[-4, -9, 1], [4, -9, 2], [0, -11, 1]].forEach(([u, v, n]) => { for (let k = 0; k < n; k++) { x.fillStyle = '#c8432f'; x.fillRect(a + u, by + v + 1 + k * 4, 1, 1); coin(a + u, by + v + 3 + k * 4); } });
  }

  // ===== 2026-12-03 端午系列的手畫零件 =====
  // 字元小圖：rows 每個字元一顆（'.' 或沒有在 pal 裡的字是透明），左上角放在 (x0, y0)；flip 左右翻
  function sprTL(x, x0, y0, rows, pal, flip) {
    const w = rows[0].length; rows.forEach((row, j) => { for (let i = 0; i < w; i++) { const col = pal[row[flip ? w - 1 - i : i]]; if (!col) continue; x.fillStyle = col; x.fillRect(x0 + i, y0 + j, 1, 1); } });
  }
  // 同上，a 是正中間、by 是最下面那一列
  const spr = (x, a, by, rows, pal, flip) => sprTL(x, a - (rows[0].length >> 1), by - rows.length + 1, rows, pal, flip);
  // 掛在牆上的東西先畫在一張小格子上（跟畫布一樣用 fillStyle／fillRect，左上角是 (0, 0)），再照牆的斜度一顆一顆拿
  function gridPic(nW, hZ, draw) {
    const H = Math.ceil(hZ), g = new Array(nW * H).fill(null);
    const cx = { fillStyle: null, fillRect(a, b, w, h) { a = Math.round(a); b = Math.round(b); for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) if (i >= 0 && i < nW && j >= 0 && j < H) g[j * nW + i] = this.fillStyle; } };
    draw(cx, nW, H);
    return (gx, dz) => { const j = Math.floor(hZ - dz); return j >= 0 && j < H && gx >= 0 && gx < nW ? g[j * nW + gx] : null; };
  }
  // 一條線（一顆寬）
  function line(x, x0, y0, x1, y1, col) { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); x.fillStyle = col; for (let t = 0; t <= n; t++) x.fillRect(Math.round(x0 + (x1 - x0) * t / n), Math.round(y0 + (y1 - y0) * t / n), 1, 1); }
  // 畫面上的圓柱側面（左亮、中、右暗）；by 是底面的中心，頂面另外畫（ell）
  function cyl(x, a, by, rx, ry, h, c) {
    for (let xx = -Math.floor(rx); xx <= Math.floor(rx); xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / (rx + .5)) ** 2)), y0 = Math.round(by - h + ry * k), y1 = Math.round(by + ry * k), t = xx / rx;
      x.fillStyle = t < -.45 ? c[0] : t > .5 ? c[2] : c[1]; x.fillRect(a + xx, y0, 1, y1 - y0 + 1); }
  }
  // 粽子（小）：綠竹葉包成的三角錐、左上亮、右邊暗，中間一圈棉繩
  const ZONG = { o: '#2f5228', L: '#8ab86a', B: '#5e8a46', D: '#3f6a33', t: '#efe3c4', T: '#cdbf9a', k: '#30353a', p: '#e8a0a0', Y: '#f2dc8a', y: '#e2c46a', Q: '#b89a44', l: '#b6d68f', m: '#8ab86a', n: '#5e8a46' };
  const ZONG5 = ['..L..', '.LLD.', '.tTT.', 'LLLDD', 'LLLDD', 'ooooo'];   // 第三版（三位審稿：像掛青菜）：清楚的三角錐——左面亮、右面暗、中間一條淺色綁繩、底下一條深邊
  // 粽子玩偶（中，有臉）：face 一雙眼睛、腮紅；pal 換顏色就是鹼粽、菜粽
  const ZONG6 = ['..LD..', '.LLDD.', '.tTTT.', 'LLLDDD', 'LLLDDD', 'oooooo'];   // 粽子串用（第三輪審稿：再大一點點）
  const ZONG7 = ['...t...', '..LBD..', '.LLBDD.', 'LLBBBDD', 'ttttTTT', 'LBBBBDD'];   // 大一點的（粽子串用）
  const ZONG9 = ['....L....', '...LBD...', '...LBBD..', '..LBBBD..', '..LBBBBD.', '.LkBBBkD.', '.LpBrBpD.', 'LBBBBBBBD', 'tttttttTT', 'BBBBBBBDD', '.DDDDDDD.'];   // 玩偶（有臉）
  const recol = (pal, m) => Object.assign({}, pal, m);
  // 一串粽子（掛在竹竿上）：top 是掛點；五條棉繩散開，下面各吊一顆
  function zongBunch(x, a, top, n = 5) {
    const at = [[-5, 6], [0, 5], [5, 6], [-3, 10], [3, 10]].slice(0, n);
    at.forEach(([u, v]) => line(x, a, top, a + u, top + v, '#d9c8a0'));
    at.forEach(([u, v]) => sprTL(x, a + u - 2, top + v, ZONG5, ZONG));
    x.fillStyle = '#c8432f'; x.fillRect(a - 1, top - 1, 3, 2);
  }
  // 龍舟的龍頭（朝左；flip 朝右）：張嘴（白牙、紅嘴）、大眼、金角、背上一排鬃毛、嘴角一條金鬚
  const DRAGON = ['..........H.H', '.........hh.h', '........hhh..', '......LLLh.M.', '...LLLLBBBmmM', '..LLwkBBBBBmm', '.LLBkkBBBBBBm', 'LLBBBBBBBBBBM', 'gBBBBBBBBBBBm', 'yrrrrrrBBBBBm', '.yyrrrrDBBBBm', 'g..yyyyDBBBBM', '.g.....DBBBD.', '.......DBBBD.', '.......DBBDD.'];   // 第二版（審稿：跟龍頭擺飾同一套畫法）：往後分岔的骨色龍角、火焰尖刺鬃毛
  const DRAGON_T = ['....gg.', '...gBg.', '..LBBg.', '..BBBDg', '.LBBD..', 'LBBD...', 'BBDD...'];   // 龍尾（翹起來）
  const dragonPal = (red) => red ? { B: '#c8432f', L: '#e05a4c', D: '#8f2c24', m: '#e8873a', M: '#f6d36a', h: '#e2d2a8', H: '#7a6a48', g: '#e8c35a', y: '#f6f3ec', r: '#7a1f1a', w: '#ffffff', k: '#30353a' }
    : { B: '#3f7a6a', L: '#5e9a86', D: '#2c5a4c', m: '#c8432f', M: '#e05a4c', h: '#e2d2a8', H: '#7a6a48', g: '#e8c35a', y: '#f6f3ec', r: '#7a1f1a', w: '#ffffff', k: '#30353a' };
  // 大龍頭（擺飾用，朝左；flip 朝右）（第二版，三位審稿：像西洋棋的馬）：兩支往後上方分岔的龍角、眉骨、張嘴含珠、兩條往後飄的龍鬚、短粗的脖子、鬃毛是一排火焰尖刺
  const DRAGON_BIG = [
    '..............H...H....',
    '.............hH..hH....',
    '............hh.hhh.....',
    '...........hh.hh.......',
    '.........LLLhhh..M.....',
    '.......LLLLLLLBBmM..M..',
    '.....LLEEEEELBBBmmmM...',
    '....LLBEwwwkBBBBBmmmm.M',
    '...LLBBBwwkkBBBBBBmmmM.',
    '..LLBBBBBBBBBBBBBBBmmm.',
    '.LnBBBBBBBBBBBBBBBBmmmM',
    'LLBBBBBBBBBBBBBBBBBBmm.',
    'yyyyyyyBBBBBBBBBBBBBmmM',
    'rpprrrrrDBBBBSBSBSBBmm.',
    'rpprrrrrDBBBSBSBSBBBmmM',
    'yyyyyyyDDBBBBBBBBBBBmm.',
    '.BBBBBBDBBSBSBSBSBBDmmM',
    '..DDDDDDBBBBBBBBBBBDm..',
    '.......DBBSBSBSBSBBD...',
    '.......DBBBBBBBBBBBD...',
    '.......DDDDDDDDDDDDD...'];
  function dragonBig(x, a, by, pal, flip) {
    spr(x, a, by, DRAGON_BIG, pal, flip); const w = DRAGON_BIG[0].length, x0 = a - (w >> 1), y0 = by - DRAGON_BIG.length + 1, X0 = i => flip ? x0 + w - 1 - i : x0 + i;
    [[[0, 12], [-1, 14], [0, 16], [2, 18], [5, 19], [8, 21]], [[1, 16], [1, 18], [3, 20], [6, 22], [10, 23]]].forEach(pts => { for (let k = 1; k < pts.length; k++) line(x, X0(pts[k - 1][0]), y0 + pts[k - 1][1], X0(pts[k][0]), y0 + pts[k][1], pal.g); });
  }
  // 龍舟大鼓：紅漆鼓身、上下一圈金色鼓釘、米色鼓面（中間一圈深一點）；兩支鼓棒交叉擱在鼓面上
  function drum(x, a, by, rx, h) {   // 第三版（三位審稿：太高像垃圾桶；鼓面交叉的鼓棒縮小像骷髏）：矮胖、鼓腰鼓起來；鼓面一圈金邊、中間一顆紅點；兩支鼓棒斜靠在右邊
    const ry = Math.round(rx * .42);
    cyl(x, a, by, rx, ry, h, ['#e05a4c', '#c8432f', '#8f2c24']);
    for (let yy = 2; yy < h - 1; yy++) { const k = Math.sqrt(Math.max(0, 1 - ((yy - h / 2) / (h / 2)) ** 2)); if (k > .6) { x.fillStyle = '#e05a4c'; x.fillRect(a - rx - 1, by - yy, 1, 1); x.fillStyle = '#8f2c24'; x.fillRect(a + rx + 1, by - yy, 1, 1); } }
    for (let xx = -rx + 1; xx < rx; xx += 2) { const k = Math.sqrt(Math.max(0, 1 - (xx / (rx + .5)) ** 2)); x.fillStyle = '#e8c35a'; x.fillRect(a + xx, Math.round(by - h + ry * k) + 1, 1, 1); x.fillRect(a + xx, Math.round(by + ry * k) - 1, 1, 1); }
    ell(x, a, by - h, rx, ry, '#d4a83c'); ell(x, a, by - h, rx - 1, ry - 1, '#e9dcbc'); x.fillStyle = '#c8432f'; x.fillRect(a - 1, by - h - 1, 3, 2); x.fillStyle = '#e05a4c'; x.fillRect(a - 1, by - h - 1, 1, 1);
    line(x, a + rx + 2, by - 1, a + rx - 1, by - h - 4, '#5e3c22'); line(x, a + rx + 3, by - 1, a + rx + 1, by - h - 4, '#7a5232');
    x.fillStyle = '#c8432f'; x.fillRect(a + rx - 2, by - h - 5, 2, 2); x.fillRect(a + rx, by - h - 5, 2, 2);
  }
  // 端午系列掛在牆上的東西（畫在格子裡：g 跟畫布一樣、w × h 顆、左上 (0, 0)、c 是第幾個顏色）；DW_SOFT：框外透明，影子照形狀
  const DW_SOFT = { duanwu5: 1, duanwu6: 1, duanwu7: 1, duanwu12: 1 };
  const DW_PIC = {
    duanwu5: (g, w, h) => {   // 粽子串（第四版，三位審稿：像掛青菜、跟艾草菖蒲撞臉）：一根橫竹竿，四顆清楚的三角錐粽子（左亮右暗、淺色綁繩）間隔一樣、各吊一條棉繩，一高一低
      g.fillStyle = '#c8432f'; g.fillRect(2, 0, 1, 2); g.fillRect(w - 3, 0, 1, 2); g.fillStyle = '#c9b46a'; g.fillRect(0, 2, w, 2); g.fillStyle = '#e0cc8a'; g.fillRect(0, 2, w, 1); g.fillStyle = '#9a8644'; [5, 12, 19].forEach(i => g.fillRect(i, 2, 1, 2));
      [0, 1, 2, 3].forEach(k => { const cx = Math.round((k + .5) / 4 * w), len = k % 2 ? 8 : 2; g.fillStyle = '#efe3c4'; g.fillRect(cx, 4, 1, len); sprTL(g, cx - 3, 4 + len, ZONG6, ZONG); });
    },
    duanwu6: (g, w, h) => {   // 五彩香包（第二版，三位審稿：太小像萬國旗）：一條金繩，吊四個大一點、形狀分明的香包——紅心、黃葫蘆、綠三角（粽子形）、藍圓，各有金色掛環和一撮五色流蘇
      const S = [['.R.R.', 'RLRRD', 'RRRRD', 'RRRRD', '.RRD.', '..D..'], ['..Y..', '.LYD.', '..Y..', '.LYYD', 'LYYYD', '.YYD.'], ['..L..', '.LLD.', '.LLD.', 'LLLDD', 'LLLDD', 'ooooo'], ['.BBB.', 'BLBBD', 'LBwBD', 'BBBBD', 'BBBBD', '.DDD.']];
      const P = { R: '#c8432f', L: '#f2dc8a', D: '#8f2c24', Y: '#e8b84a', B: '#5f80a8', w: '#f6f3ec' };
      const pal = i => i === 0 ? recol(P, { L: '#e05a4c' }) : i === 1 ? recol(P, { D: '#b8862c' }) : i === 2 ? ZONG : recol(P, { L: '#86a4c8', D: '#3f5a80' });
      for (let t = 0; t < w; t++) { g.fillStyle = '#b8892e'; g.fillRect(t, Math.round(1 + Math.sin(t / (w - 1) * Math.PI) * 2), 1, 1); }
      const TC = ['#c8432f', '#e8c35a', '#5e8a46', '#5f80a8', '#a8649a'];
      S.forEach((sp, i) => { const cx = Math.round((i + .5) / 4 * w), ry = Math.round(1 + Math.sin(cx / (w - 1) * Math.PI) * 2);
        g.fillStyle = '#e8c35a'; g.fillRect(cx, ry + 1, 1, 2); sprTL(g, cx - 2, ry + 3, sp, pal(i));
        const by = ry + 3 + sp.length; [-1, 0, 1].forEach((d, k) => { g.fillStyle = TC[(i + k) % 5]; g.fillRect(cx + d, by, 1, d ? 3 : 4); }); });
    },
    duanwu7: (g, w, h) => {   // 艾草菖蒲：菖蒲幾片劍形長葉往上散開、中間夾灰綠的艾草，一條紅紙綁在下面三分之一，底下一小把莖
      const cx = w >> 1, tie = h - 9;
      [[-1, h - 1], [0, h - 1], [1, h - 2]].forEach(([d, b]) => line(g, cx + d, tie, cx + d * 2, b, '#7a7a48'));
      [[-4, 2], [-1, 0], [2, 1], [4, 5]].forEach(([tx, ty], i) => { line(g, cx + (i - 1.5) * .6, tie, cx + tx, ty, i % 2 ? '#4f7a3e' : '#5e8a46'); line(g, cx + (i - 1.5) * .6 + 1, tie, cx + tx + 1, ty + 2, '#7da35e'); });
      [[-3, tie - 5], [2, tie - 7], [-2, tie - 11], [3, tie - 13], [0, tie - 9], [-3, tie - 15], [1, tie - 17]].forEach(([u, v], i) => { const dx = u < 0 ? -1 : 1;
        g.fillStyle = '#8fa27a'; g.fillRect(cx + u, v, 2, 1); g.fillRect(cx + u + dx, v - 1, 2, 1); g.fillStyle = i % 2 ? '#c3cbb6' : '#a9b896'; g.fillRect(cx + u + (dx > 0 ? 0 : 1), v + 1, 1, 1); });
      g.fillStyle = '#c8432f'; g.fillRect(cx - 2, tie, 5, 2); g.fillStyle = '#e8c35a'; g.fillRect(cx, tie, 1, 1); g.fillStyle = '#a8322a'; g.fillRect(cx + 2, tie + 1, 1, 1);
    },
    duanwu11: (g, w, h) => {   // 鍾馗掛軸：上下木軸、深藍錦邊、米色畫心；鍾馗戴烏紗帽（兩邊展角）、粗眉大眼、一大把黑鬍子、紅袍金腰帶、斜拿一把劍
      g.fillStyle = '#3f5070'; g.fillRect(0, 0, w, h); g.fillStyle = '#efe4c8'; g.fillRect(1, 3, w - 2, h - 7);
      g.fillStyle = '#5e3c22'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillStyle = '#8a6a48'; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 2, w, 1);
      g.fillStyle = '#d4a83c'; g.fillRect(0, 2, w, 1); g.fillRect(0, h - 3, w, 1);
      const ZK = ['...kk...', '..kkkk..', 'KK.kk.KK', '..kkkk..', '..ffff..', '.KKffKK.', '.wkffkw.', '.ffnnff.', 'bbfrrfbb', 'bbbbbbbb', 'RbbbbbbR', 'RRbbbbRs', 'RRRbbRsR', 'RRRbbsRR', 'RRRRsRRQ', 'RgggfggQ', 'RRRhRRRQ', 'RRhRRRRQ', '.RRRRRQ.', '.kk..kk.'];   // 第二版（審稿：帽子像亂翹的頭髮）：黑色烏紗帽、兩邊平平的帽翅；粗眉、鬍子大一圈
      sprTL(g, (w - 8) >> 1, h - 5 - ZK.length, ZK, { K: '#30353a', k: '#30353a', f: '#d9a07a', n: '#b8785a', r: '#8f2c24', w: '#f6f3ec', b: '#30353a', R: '#b33a2f', Q: '#8f2c24', g: '#d4a83c', s: '#c3c8c9', h: '#8a6a48' });
    },
    duanwu12: (g, w, h, c) => {   // 龍舟槳一對：兩支交叉，槳柄頂上一小截握把、槳葉像一片葉子（中間一條稜、尖端金色），交叉的地方綁紅繩
      const col = c === 1 ? ['#c99a66', '#b07f50', '#8a5a36'] : ['#e05a4c', '#b33a2f', '#8f2c24'], wd = ['#c99a66', '#b07f50', '#8a5a36'];   // 第二版（妹妹：朱色整支像紅剪刀）：槳桿一律木頭色，只有槳葉上漆
      const paddle = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / L, dy = (y1 - y0) / L;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const px = i + .5 - x0, py = j + .5 - y0, s = (px * dx + py * dy) / L, d = -px * dy + py * dx;
          let cc = null;
          if (s > -.03 && s < .04 && Math.abs(d) < 2.2) cc = wd[2];
          else if (s >= .04 && s < .62 && Math.abs(d) < 1) cc = d < 0 ? wd[0] : wd[1];
          else if (s >= .58 && s <= 1) { const hw = .9 + 2.3 * Math.sin(Math.PI * Math.min(1, (s - .58) / .46)); if (Math.abs(d) < hw) cc = s > .93 ? '#d4a83c' : Math.abs(d) < .5 ? col[2] : d < 0 ? col[0] : col[1]; }
          if (cc) { g.fillStyle = cc; g.fillRect(i, j, 1, 1); } } };
      paddle(2, 1, w - 3, h - 1); paddle(w - 2, 1, 3, h - 1);
      const cx = w / 2, cy = Math.round(1 + (h - 2) * .42); g.fillStyle = '#c8432f'; g.fillRect(Math.round(cx) - 2, cy - 1, 3, 3); g.fillStyle = '#e05a4c'; g.fillRect(Math.round(cx) - 2, cy - 1, 1, 1);
      g.fillStyle = '#c8432f'; g.fillRect(Math.round(cx) - 3, cy + 2, 1, 3); g.fillRect(Math.round(cx) + 1, cy + 2, 1, 4);
    },
    duanwu18: (g, w, h) => {   // 龍舟競渡圖（第二版，三位審稿：糊成一團）：深木框；淡天、藍水，一艘清楚的大紅龍舟（龍頭、金邊、一排划手），幾條白浪線
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { g.fillStyle = j < 5 ? '#e6eef0' : j < 6 ? '#cfe0e6' : j < 10 ? '#7ea9b5' : '#6f9fb0'; g.fillRect(i, j, 1, 1); }
      const x0 = 5, y0 = 9, n = w - 10; g.fillStyle = '#c8432f'; g.fillRect(x0, y0, n, 2); g.fillStyle = '#e8c35a'; g.fillRect(x0, y0, n, 1); g.fillStyle = '#8f2c24'; g.fillRect(x0 + 1, y0 + 2, n - 2, 1);
      g.fillStyle = '#c8432f'; g.fillRect(x0 - 1, y0 - 3, 2, 4); g.fillRect(x0 - 3, y0 - 3, 2, 2); g.fillStyle = '#f6f3ec'; g.fillRect(x0 - 3, y0 - 1, 2, 1); g.fillStyle = '#30353a'; g.fillRect(x0 - 1, y0 - 3, 1, 1);
      g.fillStyle = '#c8432f'; g.fillRect(x0 + n - 1, y0 - 3, 1, 3); g.fillStyle = '#e8c35a'; g.fillRect(x0 + n, y0 - 4, 1, 2);
      for (let k = 2; k < n - 1; k += 2) { g.fillStyle = '#f2c94c'; g.fillRect(x0 + k, y0 - 1, 1, 1); g.fillStyle = '#30353a'; g.fillRect(x0 + k, y0 - 2, 1, 1); g.fillStyle = '#8a5a36'; g.fillRect(x0 + k + 1, y0 + 2, 1, 2); }
      g.fillStyle = '#f6fbfc'; [[2, 7, 3], [w - 7, 6, 4], [3, 12, 4], [10, 13, 5], [w - 8, 12, 4]].forEach(([a, b, l]) => g.fillRect(a, b, l, 1));
      for (let i = 0; i < w; i++) { g.fillStyle = '#4a2e18'; g.fillRect(i, h - 1, 1, 1); g.fillStyle = '#9a6a40'; g.fillRect(i, 0, 1, 1); }
      for (let j = 0; j < h; j++) { g.fillStyle = '#9a6a40'; g.fillRect(0, j, 1, 1); g.fillStyle = '#4a2e18'; g.fillRect(w - 1, j, 1, 1); }
    },
  };
  // 地毯上的小浪花（畫面上 5 × 2，比底色亮）
  function wave(x, a, cy, base) { x.fillStyle = sh(base, .45); [[-2, 1], [-1, 0], [0, 0], [1, 1]].forEach(([u, v]) => x.fillRect(a + u, cy + v, 1, 1)); x.fillStyle = sh(base, .7); x.fillRect(a + 2, cy, 1, 1); }
  // ===== 2026-12-03 七夕系列的手畫零件 =====
  const QSTAR = ['#fff1b0', '#ffe27a'];   // 星星串燈的燈（晚上亮）
  // 有外框的字元小圖：pal 裡沒有的字是透明；外面一圈 oc（透明的地方、旁邊有顏色就描）
  function sprO(x, a, by, rows, pal, flip, oc) {
    const w = rows[0].length, h = rows.length, x0 = a - (w >> 1), y0 = by - h + 1, on = (i, j) => j >= 0 && j < h && i >= 0 && i < w && !!pal[rows[j][flip ? w - 1 - i : i]];
    if (oc) { x.fillStyle = oc; for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) x.fillRect(x0 + i, y0 + j, 1, 1); }
    sprTL(x, x0, y0, rows, pal, flip);
  }
  // 喜鵲（站著、朝左；flip 朝右）（第二版，審稿：兩團黑塊沒尾巴）：圓頭、白肩斑、藍黑亮光的翅膀、白肚子，比身體長的黑尾巴往右下拖
  const MAGPIE = ['.kk......', 'kkkk.....', '.kWbk....', '..wwkkkkk', '...k.k..k'];   // 第三版（審稿：翅膀張太開像海鷗）：收翅膀、小三成
  // 喜鵲（展翅、朝左）：鵲橋用，翅膀攤開當橋面
  const MAGFLY = ['.kk........', 'kkkkbbbkk..', '..wwkbbkkkk', '...wwk.....'];
  const MAGP = { k: '#30353a', w: '#f6f3ec', W: '#f6f3ec', b: '#4a5c8a' };
  // 牛郎、織女（第二版：放大到 5 × 8，面對面牽手）：牛郎朝右（藍衣）、織女朝左（粉衣、金簪）
  const COWHERD = ['.kkk.', '.kff.', '..ff.', 'BBBBf', 'BBBB.', '.BBB.', '.BbB.', '.k.k.'], WEAVER = ['gkkk.', 'kkff.', '.ff..', 'fPPPP', '.PPPP', 'PPPPP', 'PPPPP', '.p.p.'];
  const FIGP = { k: '#30353a', f: '#e8c4a0', B: '#5f80a8', b: '#45557a', P: '#e3a3b1', p: '#c97a8e', g: '#e8c35a' };
  // 星星（畫面上 3 × 3：上一顆、中間一排、下面兩腳，像五角星；中間亮）
  function star3(x, a, b, c0, c1) { x.fillStyle = c1 || '#f2d07a'; x.fillRect(a, b - 1, 1, 1); x.fillRect(a - 1, b, 3, 1); x.fillRect(a - 1, b + 1, 1, 1); x.fillRect(a + 1, b + 1, 1, 1); x.fillStyle = c0 || '#fff6cc'; x.fillRect(a, b, 1, 1); }
  // 老牛玩偶（朝左趴著；第二版放大一點）：咖啡色身體、米色嘴巴、兩支小角、耳朵、紅領巾掛一顆金鈴、尾巴
  const OX = ['...h...h............', '..hhBBBhh...........', '.BBBBBBBB...........', 'BBBkBBBBBBBBBBBBBB..', 'wwBBBBBBBLLLLBBBBBBb', 'wnwwBBBBLLLLLLBBBBBb', 'wwwwrrBBBBBBBBBBBBB.', '.ww.rgrBBBBBBBBBBBD.', '....BBDDBBBBBDDBBD..', '....BBD..BBD.BBD....', '....DD...DD..DD.....'];
  const OXP = { h: '#efe3c4', B: '#a06a40', L: '#b88052', D: '#6e4528', b: '#30353a', w: '#efdcc0', n: '#8a5a36', k: '#30353a', r: '#c8432f', g: '#e8c35a' };
  // 七娘媽亭的屋頂（第二版：屋簷寬一點、兩端往上翹）
  const PAV_ROOF = ['g..............g', 'gg............gg', '.gRRRRRRRRRRRRg.', '..RrrrrrrrrrrR..', '...GGGGGGGGGG...'];   // 第三版：兩端再往上翹一顆（不要像燈籠）
  const PAV_ROOF2 = ['g..........g', 'gg........gg', '.gRRRRRRRRg.', '..RrrrrrrR..', '...GGGGGG...'];
  const PAVP = { g: '#e8c35a', R: '#c8432f', r: '#e05a4c', G: '#d4a83c' };
  // 藕粉雲紋的祥雲（尾巴捲起來）
  const QCLOUD = ['...###.......', '..#...#......', '.#..#..#####.', '.#.#.#......#', '..#...######.', '...###.......'];
  Object.assign(DW_SOFT, { qixi12: 1, qixi14: 1 });
  // 畫面上固定、不跟著牆斜的掛飾（2026-12-03 七夕審稿：喜鵲剪紙斜過去鳥會碎掉；跟雪花地毯 flake()、祥雲 cloudSpr 同一招）：(x, 中心 x, 中心 y, 第幾色)
  const FIXPIC = {
    // 伊藤開晴肖像（bf4，2026-12-17 暴富系列；第二版審稿：像戴墨鏡的人或猴子）：金色雕花框（三顆寬：外暗、中金、內亮，四角亮白、邊上一排亮點）跟著牆斜、一圈暗紅絨襯邊、暗酒紅底；2026-12-18 起裡面的畫也跟著牆斜（使用者：「牆上沒有斜」），西裝被框的下緣切掉
    // 土撥鼠照 avatar.js 的 Avatar.itoRich 配色（毛 #b88456、深毛 #8d5f3a、深線 #4a3426、吻部 #ecd3ad）：頭頂兩側 2×2 小圓耳朵、寬圓的臉頰、鼻子下面兩顆 1×2 白色大門牙；黑墨鏡（兩個亮點）、金西裝、白襯衫、紅領帶
    bf4: (x, cx, cy, c, wl) => {   // 第八版（純金加劇）：框加寬到四顆——外暗金、兩圈浮雕（亮金、金、暗金三顆一組重複）、內一圈亮金，四個角一顆十字閃光（晚上會亮）；一圈暗酒紅襯邊。第十、十一版重畫過臉和墨綠背景，使用者說原本的比較好，2026-12-18 改回第八版的畫面、只讓畫跟著牆斜
      const FW = 26, FH = 32, L = cx - 13, T = cy - 20, sy = dx => wl ? Math.floor((FW - 1 - dx) / 2) : Math.floor(dx / 2), px = (dx, dy, col) => { x.fillStyle = col; x.fillRect(L + dx, T + dy + sy(dx), 1, 1); }, sd = wl ? -1 : 1, lit = [];
      for (let dx = 0; dx < FW; dx++) for (let dy = 0; dy < FH; dy++) px(dx + sd, dy + 1, 'rgba(40,28,18,.18)');
      for (let dx = 0; dx < FW; dx++) for (let dy = 0; dy < FH; dy++) { const hx = Math.min(dx, FW - 1 - dx), hy = Math.min(dy, FH - 1 - dy), ed = Math.min(hx, hy), p = (hy <= hx ? dx : dy) + (ed === 2 ? 1 : 0);
        px(dx, dy, ed === 0 ? '#7a5418' : ed === 1 || ed === 2 ? (hx < 4 && hy < 4 ? '#f6d77a' : ['#f6d77a', '#d4a83c', '#a77f25'][p % 3]) : ed === 3 ? '#f6d77a' : ed === 4 ? '#561622' : ed === 5 ? '#3a1418' : '#4e1c22'); }
      [[2, 2], [FW - 3, 2], [2, FH - 3], [FW - 3, FH - 3]].forEach(([dx, dy]) => { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q]) => px(dx + p, dy + q, '#fff6d0')); px(dx, dy, '#ffffff'); lit.push([L + dx, T + dy + sy(dx), '#fff6d0']); });
      const ITO = ['..ee........ee..', '.eDDe......eDDe.', '.eDDFeeeeeeFDDe.', '..eFFFFFFFFFFe..', '.eFFFFFFFFFFFFe.', 'eFFkkkkFFkkkkFFe', 'eFFkwkkkkkwkkFFe', 'eFFFkkFFFFkkFFFe', 'eFFFFMMMMMMFFFFe', 'eFFFMMMnnMMMFFFe', '.eFFMMMMMMMMFFe.', '.eFFFMMttMMFFFe.', '..eFFFMttMFFFe..', '...eeFFFFFFee...', '.GGGGGwrrwGGGGG.', 'GGGGLGwrrwGLGGGG', 'GGGGGLGrrGLGGGGG', 'GGGGGGLrrLGGGGGG', 'GGGGGGGrrGGGGGGG', 'GGGGGGGrrGGGGGGG'];
      const PC = { e: '#4a3426', F: '#b88456', D: '#8d5f3a', M: '#ecd3ad', n: '#4a3426', t: '#ffffff', k: '#1f1f1f', w: '#ffffff', G: '#e0b23a', L: '#f6d77a', r: '#c0261d' };
      ITO.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') px(5 + i, 7 + j, PC[ch]); }));   // 第十二版（使用者：「原本不錯，但是牆上沒有斜」）：畫面照第八版（暗酒紅底、原本的臉、金西裝），只改成每一顆都走 px 的 sy，跟框一起沿著牆斜；頭頂留一顆暗酒紅、西裝最下面一行壓在襯邊上
      return lit;
    },
    // 2026-12-04 一般家具擴充第 5 批的三件掛畫（畫面上固定的小圖，細節才看得出來）
    // 日曆、招牌有字（「27」「丼」），斜了字會碎，所以正面不斜（跟七夕剪紙、萬聖節面具一樣）；影子照北牆斜的方向偏（越右越往下），上面有掛繩
    pic5: (x, cx, cy, c, wl) => {   // 軟木板照片牆：木框軟木板跟著北牆斜（往右一顆、往下半顆），上面釘滿拍立得（第二版：放大成 6 × 7、照片 4 × 4，頂上一顆彩色圖釘）和一張黃色便條
      const L = cx - 12, T = cy - 8, sy = dx => wl ? Math.floor((24 - dx) / 2) : Math.floor(dx / 2), px = (dx, dy, c) => { x.fillStyle = c; x.fillRect(L + dx, T + dy + sy(dx), 1, 1); }, sd = wl ? -1 : 1;   // wl：掛西牆（2026-12-04），板子往另一邊斜、影子往左下
      for (let dx = 0; dx < 25; dx++) for (let dy = 0; dy < 17; dy++) px(dx + sd, dy + 1, 'rgba(40,28,18,.16)');
      for (let dx = 0; dx < 25; dx++) for (let dy = 0; dy < 17; dy++) { const fr = dx === 0 || dx === 24 || dy === 0 || dy === 16, h = hash(dx * 7 + 3, dy * 5 + 1); px(dx, dy, fr ? (dy === 0 || dx === 0 ? '#a8784a' : '#7a4e2c') : h > .85 ? '#b08654' : h < .12 ? '#d4ac78' : '#c49a64'); }
      const PH = [['#9cc8e8', '#9cc8e8', '#7da35e', '#7da35e', '#f6d77a'], ['#f0a060', '#e86a5a', '#e86a5a', '#5a4a6a', null], ['#f0c8d4', '#f0c8d4', '#f0c8d4', '#f0c8d4', '#f6d24a'], ['#7fc8e0', '#7fc8e0', '#efe0b0', '#efe0b0', null], ['#34476e', '#34476e', '#34476e', '#46507e', '#fff1c0'], ['#a8c890', '#e9e1cf', '#e9e1cf', '#c96f4a', null]], PIN = ['#c8432f', '#3f6fb3', '#e8c35a', '#7d9a6a', '#c8432f', '#3f6fb3'];
      const pol = (ax, ay, k) => { const p = PH[k]; x.fillStyle = 'rgba(40,28,18,.25)'; x.fillRect(wl ? ax - 1 : ax + 6, ay + 1, 1, 7); x.fillRect(wl ? ax - 1 : ax + 1, ay + 7, 6, 1); x.fillStyle = '#f8f6f0'; x.fillRect(ax, ay, 6, 7);
        for (let j = 0; j < 4; j++) { x.fillStyle = p[j]; x.fillRect(ax + 1, ay + 1 + j, 4, 1); } if (p[4]) { x.fillStyle = p[4]; if (k === 2) { x.fillRect(ax + 2, ay + 2, 2, 2); x.fillStyle = '#e8803a'; x.fillRect(ax + 1, ay + 3, 1, 1); } else x.fillRect(ax + 3, ay + 1, 1, 1); } x.fillStyle = PIN[k]; x.fillRect(ax + 2, ay, 2, 1); };
      [[2, 1], [9, 1], [16, 2], [4, 8], [11, 8], [18, 9]].forEach(([dx, dy], k) => pol(L + dx, T + dy + sy(dx), k));
      const nx = 21, ny = 2; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { x.fillStyle = j === 0 ? '#f0d870' : '#f6e48c'; x.fillRect(L + nx + i, T + ny + j + sy(nx), 1, 1); } x.fillStyle = '#8e8a84'; x.fillRect(L + nx, T + ny + 2 + sy(nx), 2, 1);
    },
    pic6: (x, cx, cy, c, wl) => {   // 手撕日曆：一根釘子掛一條細繩，紅色頂邊（上面一排小白點當字）、白色日曆紙上一個大大的「27」（27 樓），下面一排小點當星期，紙頂一排撕過的毛邊、底下露出一疊紙邊；影子照北牆斜
      const L = cx - 5, T = cy - 8, px = (dx, dy, c) => { x.fillStyle = c; x.fillRect(L + dx, T + dy, 1, 1); };
      px(5, -4, '#5a5650'); px(5, -3, '#8e8a84'); px(4, -2, '#8e8a84'); px(6, -2, '#8e8a84'); px(3, -1, '#8e8a84'); px(7, -1, '#8e8a84');
      for (let dx = 0; dx < 11; dx++) for (let dy = 0; dy < 16; dy++) px(wl ? dx - 1 : dx + 1, dy + 1 + Math.floor((wl ? 11 - dx : dx + 1) / 4), 'rgba(40,28,18,.16)');   // 西牆：影子往左下、越左越低
      for (let dx = 0; dx < 11; dx++) { for (let dy = 0; dy < 3; dy++) px(dx, dy, dy === 0 ? '#d8564a' : '#c8322a'); for (let dy = 3; dy < 14; dy++) px(dx, dy, '#fbfaf6'); px(dx, 14, '#e2ddd2'); px(dx, 15, '#cfc8bb'); if (dx % 2) px(dx, 3, '#e8e2d6'); }
      [2, 4, 6, 8].forEach(dx => px(dx, 1, '#f8e0d8'));
      const D2 = ['.##.', '#..#', '...#', '..#.', '.#..', '####'], D7 = ['####', '...#', '..#.', '.#..', '.#..', '.#..'];
      [[D2, 1], [D7, 6]].forEach(([G, ox]) => G.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') px(ox + i, 5 + j, '#2a2a2e'); })));
      [2, 4, 6, 8].forEach(dx => px(dx, 12, '#b8b2a6')); px(9, 12, '#d8564a');
    },
    pic7: (x, cx, cy, c, wl) => {   // 霓虹燈招牌「丼」（第二版，審稿：看起來像「井」「#」）：深色圓角底板（四角螺絲）、兩條細鏈掛在中間一顆釘子上；「丼」字的霓虹管每筆 2px（外側燈管色、內側一條接近白的亮芯、兩端圓頭）：兩橫、右邊一豎直的、左邊一豎下半段往左下撇出去，正中央一顆 3 × 3 的大點（晚上最亮）；白天燈管是淡淡的玻璃色，晚上整條亮（回傳亮的那幾顆和光暈的顏色）
      const cyan = c === 1, dayT = cyan ? '#a8d8de' : '#eaa8bc', dayC = cyan ? '#dcf2f4' : '#f8dce4', litT = cyan ? '#5ce8ff' : '#ff5c94', litC = cyan ? '#e8fdff' : '#ffe6ef', rgb = cyan ? '110,225,255' : '255,110,170';
      const L = cx - 11, T = cy - 8, lit = [], px = (dx, dy, cc) => { x.fillStyle = cc; x.fillRect(L + dx, T + dy, 1, 1); };
      px(11, -5, '#5a5650'); for (let k = 1; k <= 4; k++) { px(11 - k * 2, -5 + k, '#8e8a84'); px(11 + k * 2, -5 + k, '#8e8a84'); px(10 - k * 2 + 1, -5 + k, '#8e8a84'); px(12 + k * 2 - 1, -5 + k, '#8e8a84'); }
      for (let dx = 0; dx < 23; dx++) for (let dy = 0; dy < 17; dy++) { if ((dx === 0 || dx === 22) && (dy === 0 || dy === 16)) continue; px(wl ? dx - 2 : dx + 2, dy + 1 + Math.floor((wl ? 22 - dx : dx) / 6), 'rgba(40,28,18,.16)'); }
      for (let dx = 0; dx < 23; dx++) for (let dy = 0; dy < 17; dy++) { if ((dx === 0 || dx === 22) && (dy === 0 || dy === 16)) continue; px(dx, dy, dx === 0 || dy === 0 ? '#6a6670' : dx === 22 || dy === 16 ? '#2e2c32' : '#454249'); }
      [[2, 2], [20, 2], [2, 14], [20, 14]].forEach(([a, b]) => px(a, b, '#8e8a92'));
      const S = new Map(), put = (a, b, core) => { const k = a + ',' + b; if (!S.has(k) || core) S.set(k, core); };
      for (let a = 4; a <= 18; a++) { const end = a === 4 || a === 18; put(a, 5, true); if (!end) put(a, 6, false); put(a, 10, true); if (!end) put(a, 11, false); }
      for (let b = 2; b <= 14; b++) { const end = b === 2 || b === 14; put(14, b, true); if (!end) put(15, b, false); }
      for (let b = 2; b <= 10; b++) { const end = b === 2; put(7, b, true); if (!end) put(8, b, false); }
      [[7, 11], [6, 12], [5, 13], [4, 14]].forEach(([a, b], i) => { put(a, b, true); if (i < 3) put(a + 1, b, false); });
      S.forEach((core, k) => { const [a, b] = k.split(',').map(Number); px(wl ? a - 1 : a + 1, b + 1, '#25232a'); });   // 燈管的影子：西牆往左下
      S.forEach((core, k) => { const [a, b] = k.split(',').map(Number); px(a, b, core ? dayC : dayT); lit.push([L + a, T + b, core ? litC : litT]); });
      for (let a = 10; a <= 12; a++) for (let b = 7; b <= 9; b++) { px(wl ? a - 1 : a + 1, b + 1, '#25232a'); } for (let a = 10; a <= 12; a++) for (let b = 7; b <= 9; b++) { const ctr = a === 11 && b === 8, cor = a !== 11 && b !== 8; px(a, b, ctr ? '#ffffff' : dayC); lit.push([L + a, T + b, ctr ? '#ffffff' : cor ? litT : litC]); }   // 晚上中間的點：中心一顆白、上下左右亮芯色、四角燈管色（圓的亮點，不是方框）
      lit.push([L + 3, T + 15, litT]); lit.rgb = rgb; lit.inner = [L + 9, T + 7, L + 13, T + 9];   // 撇晚上長 1px；「丼」裡面那一格的光暈淡一半
      for (let b = 17; b < 22; b++) px(20, b, '#3d3a40');
      return lit;
    },
    qixi21: (x, cx, cy, c, wl) => {   // 喜鵲剪紙（第八版）：正的菱形斗方（上下左右四個角）——兩顆寬的紅框、外緣每隔一顆凸一顆的小鋸齒、米白紙底；中間一隻實心紅喜鵲（4 × 4 圓頭、米白眼睛、朝左上的尖嘴、水滴形身體裡一條米白翅膀線、2 顆寬的長尾巴往右下、末端分叉），腳下一條紅梅枝、兩朵十字小梅花；右下一點淡影子
      const R = '#c8432f', P = '#f3ead8', N = 15, px = (a, b, c) => { x.fillStyle = c; x.fillRect(cx + a, cy + b, 1, 1); }, r = (a, b) => px(a, b, R);
      for (let b = -N; b <= N; b++) for (let a = -N; a <= N; a++) if (Math.abs(a) + Math.abs(b) <= N) px(wl ? a - 1 : a + 1, b + 1, 'rgba(40,28,18,.16)');
      for (let b = -N - 1; b <= N + 1; b++) for (let a = -N - 1; a <= N + 1; a++) { const d = Math.abs(a) + Math.abs(b); if (d <= N) px(a, b, d > N - 2 ? R : P); else if (d === N + 1 && (a + 40) % 2 === 0) r(a, b); }
      [[-7, -3], [-6, -3], [-8, -2], [-7, -2], [-6, -2], [-5, -2], [-8, -1], [-7, -1], [-6, -1], [-5, -1], [-7, 0], [-6, 0], [-5, 0]].forEach(([a, b]) => r(a, b));   // 頭
      r(-9, -2); r(-10, -3); px(-7, -2, P);   // 尖嘴朝左上、米白眼睛
      [[-5, -1, 4], [-6, 0, 8], [-6, 1, 10], [-5, 2, 10], [-3, 3, 6]].forEach(([a, b, n]) => { for (let k = 0; k < n; k++) r(a + k, b); });   // 身體（水滴形）
      [[-4, 0], [-3, 0], [-2, 1], [-1, 1], [0, 2], [1, 2]].forEach(([a, b]) => px(a, b, P));   // 翅膀線
      for (let k = 0; k < 6; k++) { r(3 + k, 1 + Math.floor(k / 3)); r(3 + k, 2 + Math.floor(k / 3)); }   // 尾巴（2 顆寬、往右下）
      r(9, 1); r(9, 4);   // 尾巴末端分叉
      r(-3, 4); r(-1, 4);   // 腳
      for (let k = -8; k <= 5; k++) r(k, 5);   // 梅枝
      [[-6, 5], [4, 5]].forEach(([a, b]) => { r(a, b - 1); r(a - 1, b); r(a + 1, b); r(a, b + 1); px(a, b, '#f6c8d0'); });   // 十字小梅花
    },
  };
  Object.assign(DW_PIC, {
    qixi12: (g, w, h) => {   // 星星串燈（第二版，審稿：白天像閃電）：兩端掛勾之間一條自然下垂的灰色電線，每隔 4 顆掛一顆小星星燈（晚上亮）
      const yAt = i => 1 + Math.sin(i / (w - 1) * Math.PI) * 4.5; let py = null;
      for (let i = 0; i < w; i++) { const y = Math.round(yAt(i)); g.fillStyle = '#7a7672'; g.fillRect(i, y, 1, 1); if (py != null && Math.abs(y - py) > 1) g.fillRect(i, Math.min(y, py) + 1, 1, Math.abs(y - py) - 1); py = y; }
      g.fillStyle = '#5e5a55'; g.fillRect(0, 0, 1, 2); g.fillRect(w - 1, 0, 1, 2);
      for (let i = 3; i < w - 2; i += 4) { const y = Math.round(yAt(i)) + 3; g.fillStyle = '#7a7672'; g.fillRect(i, y - 2, 1, 1); g.fillStyle = QSTAR[1]; g.fillRect(i, y - 1, 1, 1); g.fillRect(i - 1, y, 3, 1); g.fillRect(i - 1, y + 1, 1, 1); g.fillRect(i + 1, y + 1, 1, 1); g.fillStyle = QSTAR[0]; g.fillRect(i, y, 1, 1); }
    },
    qixi13: (g, w, h) => {   // 牛郎織女圖（第二版，審稿：掛在銀河牆上會不見）：兩顆寬的金框、一圈米白卡紙；夜空、一條斜斜的銀河、兩顆亮星；一座 3 顆粗的喜鵲拱橋橫跨中央，橋頂上牛郎（藍）和織女（粉）
      g.fillStyle = '#d4a83c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8c35a'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = '#a77f25'; g.fillRect(0, h - 1, w, 1); g.fillRect(w - 1, 0, 1, h);
      g.fillStyle = '#efe6d2'; g.fillRect(2, 2, w - 4, h - 4);
      const X0 = 3, Y0 = 3, IW = w - 6, IH = h - 6;
      for (let j = 0; j < IH; j++) for (let i = 0; i < IW; i++) { const d = Math.abs(j - (IH - 1) + i * .6), hs = hash(i * 7 + 3, j * 5 + 1); g.fillStyle = d < 3 ? (hs > .75 ? '#e6ecf6' : '#56648c') : hs > .95 ? '#e6ecf6' : '#2f3d5e'; g.fillRect(X0 + i, Y0 + j, 1, 1); }
      star3(g, X0 + 2, Y0 + 2, '#ffffff', '#cfe0ff'); star3(g, X0 + IW - 3, Y0 + 2, '#ffffff', '#fff1c0');
      const top = Y0 + IH - 3;
      for (let i = 0; i < IW; i++) { const yy = Math.round(top - Math.sin(i / (IW - 1) * Math.PI) * (IH * .45)); for (let t = 0; t < 3; t++) { g.fillStyle = t === 0 ? '#f6f3ec' : (i + t) % 2 ? '#30353a' : '#4a5c8a'; g.fillRect(X0 + i, yy + t, 1, 1); } }
      const ap = Math.round(top - IH * .45), m = X0 + (IW >> 1);
      sprTL(g, m - 4, ap - 6, ['.k..', 'kff.', 'BBBf', 'BBB.', 'BbB.', 'k.k.'], FIGP); sprTL(g, m, ap - 6, ['..kg', '.ffk', 'fPPP', '.PPP', 'PPPP', '.p.p'], FIGP);
    },
    qixi14: (g, w, h) => {   // 七夕風鈴（第二版：鈴大一點）：掛勾、一條線、淡藍玻璃鈴（左上亮、畫一顆紅星）、鈴舌，下面一條長紅紙條（金點、尾巴一撮穗）
      const cx = w >> 1; g.fillStyle = '#8a6a48'; g.fillRect(cx, 0, 1, 3);
      [[2, 3], [3, 4], [4, 5], [5, 6], [5, 7], [5, 8], [6, 9]].forEach(([hw, y]) => { for (let i = -hw; i <= hw; i++) { g.fillStyle = Math.abs(i) === hw ? '#9cbccb' : i < -hw + 2 ? '#f1f8fb' : '#cfe3ea'; g.fillRect(cx + i, y, 1, 1); } });
      g.fillStyle = '#c8432f'; g.fillRect(cx + 1, 5, 2, 2); g.fillStyle = '#e05a4c'; g.fillRect(cx + 1, 5, 1, 1);
      g.fillStyle = '#5e5a55'; g.fillRect(cx, 10, 1, 2); g.fillStyle = '#c8432f'; g.fillRect(cx - 1, 12, 3, h - 15); g.fillStyle = '#e05a4c'; g.fillRect(cx - 1, 12, 1, h - 15); g.fillStyle = '#e8c35a'; g.fillRect(cx, 15, 1, 1); g.fillRect(cx, 18, 1, 1);
      g.fillStyle = '#e8c35a'; g.fillRect(cx, h - 3, 1, 3);
    },
  });
  // 七夕：花（第二版，審稿：兩種畫反了）
  // 圓仔花（千日紅）：細莖頂上一顆顆 3 × 3 的桃紅、紫紅小圓球
  function globeAm(x, a, by) {
    [[-4, -10], [0, -13], [4, -9], [-2, -7], [3, -12], [-5, -13], [1, -8]].forEach(([u, v], i) => { line(x, a + Math.round(u * .3), by - 1, a + u, by + v + 2, '#5e8a46');
      const c = i % 2 ? '#c0306e' : '#a8407e'; x.fillStyle = c; x.fillRect(a + u - 1, by + v - 1, 3, 3); x.fillStyle = '#e87aa8'; x.fillRect(a + u - 1, by + v - 1, 1, 1); x.fillStyle = sh(c, -.25); x.fillRect(a + u + 1, by + v + 1, 1, 1); });
    [[-3, -3], [3, -4], [0, -5]].forEach(([u, v]) => { x.fillStyle = '#4f7a3e'; x.fillRect(a + u - 1, by + v, 3, 1); });
  }
  // 雞冠花：一片波浪皺褶的扇形花冠（上緣彎彎曲曲），深紅帶亮紅，底下綠葉
  function cockscomb(x, a, by) {
    line(x, a, by - 1, a, by - 6, '#6e8a4a');
    for (let yy = 0; yy < 7; yy++) for (let xx = -6; xx <= 6; xx++) { const top = 6 - Math.abs(xx) * .45 + Math.sin(xx * 1.6) * 1.2; if (yy > top) continue; const edge = yy > top - 1;
      x.fillStyle = edge ? '#e8504a' : (xx + yy) % 3 === 0 ? '#e05a4c' : xx > 2 ? '#8f2c24' : '#b8302a'; x.fillRect(a + xx, by - 6 - yy, 1, 1); }
    [[-4, -4], [2, -3]].forEach(([u, v]) => { x.fillStyle = '#5e8a46'; x.fillRect(a + u, by + v, 3, 1); x.fillRect(a + u + 1, by + v - 1, 1, 1); });
  }
  // 星空小夜燈的燈罩（第二版，審稿：像布丁）：半圓燈罩（深色外框、金色底邊），罩上一彎月亮和幾顆星星小洞；bright：晚上整顆亮
  function nightLamp(x, a, by, bright) {   // 第三版（審稿：太大）：小三成
    for (let yy = -1; yy < 6; yy++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - (yy / 5.5) ** 2)) * 4); for (let xx = -w; xx <= w; xx++) { const ed = Math.abs(xx) === w || yy === 5 || (yy >= 0 && Math.round(Math.sqrt(Math.max(0, 1 - ((yy + 1) / 5.5) ** 2)) * 4) < Math.abs(xx));
      x.fillStyle = ed ? (bright ? '#4a5a90' : '#1f2a44') : bright ? (xx < -w * .3 ? '#9aaae0' : '#7a8ac4') : (xx < -w * .3 ? '#4a5a84' : xx > w * .5 ? '#2a3654' : '#3a4870'); x.fillRect(a + xx, by - 2 - yy, 1, 1); } }
    x.fillStyle = bright ? '#fff6cc' : '#f2e2a0'; [[-1, -6], [-2, -5], [-2, -4], [-1, -3]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));
    [[2, -5], [1, -3], [0, -6]].forEach(([u, v]) => { x.fillStyle = bright ? '#fff6cc' : '#e8c35a'; x.fillRect(a + u, by + v, 1, 1); });
    x.fillStyle = '#c9982f'; x.fillRect(a - 4, by - 2, 9, 1); x.fillStyle = '#8a5a36'; x.fillRect(a - 3, by - 1, 7, 2);
  }
  // ===== 2026-12-03 中秋系列的手畫零件 =====
  const ZQLAMP = ['#ffc070', '#ffe0a0', '#f8a060'];   // 燈籠串的燈籠（晚上亮）
  // 柚子（文旦）（第二版，審稿：像抹茶杯子蛋糕）：上窄下寬像梨、左上一顆亮點、頂上一顆深綠蒂頭；外面一圈深一階的綠（柚子之間分得開）
  const POMELO = ['..g...', '..YY..', '.LYYY.', 'LLYdYD', 'LYYYYD', 'YdYYdD', '.YYDD.'], POMP = { g: '#3f6a33', L: '#eef0a4', Y: '#d4d662', D: '#aaae46', d: '#b4b44c' };   // 第三版（審稿：偏綠像西洋梨）：往黃綠調一階、表皮幾顆深一點的毛孔
  const pomelo = (x, a, by) => sprO(x, a, by, POMELO, POMP, false, '#5e6a22');
  // 月亮（第二版，審稿：像地球儀、金幣）：圓、左上亮、零星幾個淡坑；上面一隻大玉兔（月亮直徑一半，比月面深兩階、像月亮上的暗斑）：側身站、兩隻長耳朵往上、前爪握杵、前面一個臼；bright：晚上亮
  const MOONRAB = ['......k..k....', '......kk.kk...', '......kk.kk...', '......kk.kk...', '......kk.kk...', '.....kkkkkk...', '....kEkkkkkk..', '....kkkkkkkk..', '.....kkkkkk...', '..p.kkkkkkkk..', '..pkkkkkkkkkk.', '..p..kkkkkkkkk', '.mmm..kkkkkkk.', '.mmm..kk..kk..'];   // 第三版：14 × 14，朝左站、耳朵往後斜、前爪伸到杵上
  const MOONRAB_S = ['.k.k...', '.k.k...', '.kkk...', 'pkkkk..', 'pkkkkkk', 'mm.kkkk', 'mm.k.k.'];
  function moon(x, a, cy, r, c3, bright, rabbit, rk) {
    const stone = c3.length > 3;   // 定稿小修（銀白款像雪花水晶球）：c3 第 4 個是「石頭球」的色組 [亮, 中, 暗, 坑, 晚上亮, 晚上中, 晚上暗]——沒有外緣亮邊，左上一塊柔和亮面、右下暗面，坑再深一階、多三個
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { const d = Math.hypot(xx, yy); if (d > r + .3) continue;
      const crater = r > 8 ? [[-8, -5, 2.3], [7, 6, 2], [-5, 8, 1.6], [8, -4, 1.6], [-9, 3, 1.3], [4, -9, 1.3]].concat(stone ? [[-3, -10, 1.1], [10, 2, 1.4], [1, 10, 1.9]] : []).some(([p, q, cr]) => Math.hypot(xx - p + (stone ? .5 : 0), yy - q + (stone ? .5 : 0)) <= cr) : hash(xx + 40, yy + 40) > .975 && d < r - 1.5;
      if (stone) { const S = c3[3], k = (xx + yy) / r + (d / r) * .35, o = bright ? 4 : 0; x.fillStyle = crater ? (bright ? S[6] : S[3]) : k < -.55 ? S[o] : k > .55 ? S[o + 2] : S[o + 1] || S[1]; if (bright && !crater) x.fillStyle = k < -.55 ? S[4] : k > .55 ? S[6] : S[5]; x.fillRect(a + xx, cy + yy, 1, 1); continue; }
      x.fillStyle = bright ? (d > r - .8 ? c3[1] : '#fff6d8') : d > r - .8 ? c3[2] : crater ? c3[2] : xx + yy < -r * .5 ? c3[0] : c3[1]; x.fillRect(a + xx, cy + yy, 1, 1); }
    if (rabbit) { const M = r > 8 ? MOONRAB : MOONRAB_S, c = rk || (bright ? '#e8c890' : '#b8892e'), w = M[0].length, h = M.length;
      M.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.' || ch === 'e') return; x.fillStyle = ch === 'k' ? c : ch === 'E' ? sh(c, -.45) : ch === 'm' ? sh(c, -.28) : sh(c, -.2); x.fillRect(a - (w >> 1) + i, cy - (h >> 1) + j, 1, 1); })); }
  }
  // 一個小緩衝區：先把點放進來，再一次畫、外面描一圈 oc（玩偶用）
  function bufO(x, ox, oy, put, oc) { const m = new Map(); put((a, b, c) => m.set(a + ',' + b, c)); if (oc) { x.fillStyle = oc; m.forEach((c, k) => { const [a, b] = k.split(',').map(Number); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q]) => { if (!m.has((a + p) + ',' + (b + q))) x.fillRect(ox + a + p, oy + b + q, 1, 1); }); }); } m.forEach((c, k) => { const [a, b] = k.split(',').map(Number); x.fillStyle = c; x.fillRect(ox + a, oy + b, 1, 1); }); }
  // 兔子（白色，坐著朝左）：長耳朵（裡面粉紅）、紅眼睛、圓身體、短尾巴
  const BUNNY = ['.wp.wp...', '.wp.wp...', '.ww.ww...', 'wwwww....', 'wrwwww...', 'wwwwwww..', '.wwwwwwww', '.wwwwwwwW', '..wwwwww.', '..ww.ww..'];
  const BUNP = { w: '#fbf9f4', W: '#ffffff', p: '#f0b8c0', r: '#c8432f' };
  Object.assign(DW_SOFT, { zhongqiu14: 1 });
  Object.assign(DW_PIC, {
    zhongqiu14: (g, w, h) => {   // 燈籠串：兩端掛勾之間一條自然下垂的電線，每隔五顆掛一顆圓紙燈籠（橘、黃、紅輪流，上下金蓋，晚上亮）
      const yAt = i => 1 + Math.sin(i / (w - 1) * Math.PI) * 3.5; let py = null;
      for (let i = 0; i < w; i++) { const y = Math.round(yAt(i)); g.fillStyle = '#7a7672'; g.fillRect(i, y, 1, 1); if (py != null && Math.abs(y - py) > 1) g.fillRect(i, Math.min(y, py) + 1, 1, Math.abs(y - py) - 1); py = y; }
      for (let i = 3, n = 0; i < w - 2; i += 5, n++) { const y = Math.round(yAt(i)) + 1, c = ZQLAMP[n % 3]; g.fillStyle = '#c9982f'; g.fillRect(i - 1, y, 3, 1); g.fillRect(i - 1, y + 5, 3, 1); g.fillStyle = c; g.fillRect(i - 1, y + 1, 3, 4); g.fillRect(i - 2, y + 2, 5, 2); g.fillStyle = sh(c, -.18); g.fillRect(i + 1, y + 2, 1, 3); g.fillStyle = '#c8432f'; g.fillRect(i, y + 6, 1, 1); }
    },
    zhongqiu15: (g, w, h) => {   // 嫦娥奔月圖：兩顆寬的原木框、米白卡紙；靛藍夜空、右上一顆大月亮，嫦娥（粉白衣、飄帶）從左下往月亮飛，幾朵雲
      g.fillStyle = '#8a5a36'; g.fillRect(0, 0, w, h); g.fillStyle = '#b07f50'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = '#5e3c22'; g.fillRect(0, h - 1, w, 1); g.fillRect(w - 1, 0, 1, h);
      g.fillStyle = '#efe6d2'; g.fillRect(2, 2, w - 4, h - 4); const X0 = 3, Y0 = 3, IW = w - 6, IH = h - 6;
      for (let j = 0; j < IH; j++) for (let i = 0; i < IW; i++) { g.fillStyle = hash(i * 5 + 1, j * 3 + 2) > .96 ? '#e6ecf6' : j < IH * .5 ? '#3c4672' : '#46507e'; g.fillRect(X0 + i, Y0 + j, 1, 1); }
      moon(g, X0 + IW - 4, Y0 + 3, 2.6, ['#fff1c0', '#f2d07a', '#d4a83c'], false, false);   // 第二版（審稿：月亮貼在頭上像金髮）：月亮挪到右上角
      [[X0 + 2, Y0 + IH - 3, 5], [X0 + IW - 9, Y0 + IH - 2, 6]].forEach(([a, b, n]) => { g.fillStyle = '#c8cfe0'; g.fillRect(a, b, n, 1); g.fillRect(a + 1, b - 1, n - 2, 1); });
      const fx = X0 + 4, fy = Y0 + IH - 10; sprTL(g, fx, fy, ['.kk..', 'kkff.', '.fff.', '.PPPw', 'PPPPw', '.PPPw', 'PPPw.', 'Pw...'], { k: '#30353a', f: '#f0d0b0', P: '#f0b8c6', w: '#fbf6ee' });
      line(g, fx + 4, fy + 4, fx + 9, fy + 7, '#f6b0c0'); line(g, fx + 4, fy + 6, fx + 10, fy + 9, '#fbf6ee');
    },
  });
  Object.assign(FIXPIC, {
    zhongqiu16: (x, cx, cy, c, wl) => {   // 月兔剪紙（畫面上固定、不跟著牆斜）：一張圓形金黃色月亮剪紙（外緣小鋸齒、深一點的邊），中間一隻米白色的兔子剪影坐著朝左（長耳朵、紅眼睛、短尾巴），右下一點淡影子
      const R = 12, px = (a, b, c) => { x.fillStyle = c; x.fillRect(cx + a, cy + b, 1, 1); };
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (Math.hypot(a, b) <= R) px(wl ? a - 1 : a + 1, b + 1, 'rgba(40,28,18,.16)');
      for (let b = -R - 1; b <= R + 1; b++) for (let a = -R - 1; a <= R + 1; a++) { const d = Math.hypot(a, b); if (d <= R) px(a, b, d > R - 1.5 ? '#c9982f' : (a + b < -R * .6 ? '#f6d880' : '#e8b84a')); else if (d <= R + 1.1 && (Math.round(Math.atan2(b, a) / Math.PI * 20) + 40) % 2 === 0) px(a, b, '#c9982f'); }
      const B2 = ['..ww.ww....', '..ww.ww....', '..ww.ww....', '.wwwwww....', 'wwrwwww....', 'wwwwwwww...', '.wwwwwwwww.', '..wwwwwwwww', '..wwwwwwww.', '...wwwwww..', '...ww..ww..'];
      B2.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') px(i - 5, j - 6, ch === 'r' ? '#c8432f' : '#fbf6ea'); }));
    },
  });
  // 兔子燈（第二版，審稿：像白色小狗、山羊）：朝左；5 × 5 圓頭接在身體前上方、兩隻長耳朵往後斜（內側粉紅）、紅眼、粉鼻；蛋形身體（左上亮、右下灰）、身上紅粉兩條花紋、白色小尾巴；兩個深褐圓輪、拉桿從頭前面伸出去；bright：晚上亮
  function rabLamp(x, a, by, bright) {   // 第二版重畫：整隻先放進緩衝區、外面描一圈淺灰褐，輪廓才分得出來
    const W2 = bright ? '#fff6dc' : '#fbf9f4', S = bright ? '#ffe6b0' : '#ddd5c6', L2 = '#ffffff', PK = '#f0a8b8';
    line(x, a - 7, by - 9, a - 11, by - 2, '#8a5a36');   // 拉桿：從頭前面伸出去
    bufO(x, a, by, put => {
      for (let yy = -9; yy <= -4; yy++) for (let xx = -3; xx <= 5; xx++) { if (((xx - 1) / 4.6) ** 2 + ((yy + 6.5) / 3.1) ** 2 > 1) continue; put(xx, yy, xx + yy < -7 ? L2 : xx + yy > -1 ? S : W2); }   // 蛋形身體 9 × 6
      for (let xx = -2; xx <= 4; xx++) put(xx, -7, '#c8432f'); for (let xx = -2; xx <= 4; xx++) put(xx, -5, PK);   // 紅、粉兩條花紋
      put(6, -7, W2); put(7, -7, W2); put(6, -6, W2); put(7, -6, L2);   // 白色小尾巴
      for (let yy = -12; yy <= -8; yy++) for (let xx = -6; xx <= -2; xx++) { if ((xx === -6 || xx === -2) && (yy === -12 || yy === -8)) continue; put(xx, yy, xx + yy < -16 ? L2 : W2); }   // 5 × 5 圓頭
      [-5, -2].forEach((e0, k) => { for (let t = 0; t < 6; t++) { const ex = e0 + (t >> 1); put(ex, -13 - t, k ? S : W2); put(ex + 1, -13 - t, t < 5 ? PK : W2); } });   // 兩隻長耳朵往後斜、內側粉紅
      put(-5, -11, '#c8432f'); put(-6, -9, '#e07890');   // 紅眼、粉鼻
    }, '#b8ae9c');
    [-3, 4].forEach(u => { x.fillStyle = '#4a2e18'; x.fillRect(a + u - 1, by - 3, 3, 3); x.fillStyle = '#8a5a36'; x.fillRect(a + u, by - 2, 1, 1); });   // 兩個深褐輪子
  }
  // 柚子小夜燈（第二版，審稿：像仙人掌、網球）：一顆淡黃綠的梨形柚子（頂上蒂頭和一片葉子）、一張小臉（兩顆眼睛、粉紅臉頰）；bright：晚上整顆透暖光
  function pomLamp(x, a, by, bright) {
    const R = [2, 3, 4, 5, 5, 6, 6, 5, 4];
    R.forEach((w, j) => { for (let xx = -w; xx < w; xx++) { x.fillStyle = bright ? (xx < -1 ? '#fff6c0' : '#f2e8a0') : xx === -w ? '#a8b850' : xx === w - 1 ? '#a8b850' : xx < -w * .3 && j < 6 ? '#eef4b0' : j > 6 ? '#c4d070' : '#dde69a'; x.fillRect(a + xx, by - R.length + 1 + j, 1, 1); } });
    x.fillStyle = '#3f6a33'; x.fillRect(a, by - 10, 1, 2); x.fillStyle = '#5e8a46'; x.fillRect(a + 1, by - 11, 3, 1); x.fillRect(a + 2, by - 12, 2, 1);
    x.fillStyle = '#30353a'; x.fillRect(a - 3, by - 4, 1, 1); x.fillRect(a + 1, by - 4, 1, 1); x.fillStyle = '#f0a0a8'; x.fillRect(a - 4, by - 3, 1, 1); x.fillRect(a + 2, by - 3, 1, 1);
  }
  // 月牙燈罩（第二版，審稿：太小）：一彎 3 顆粗的黃色月牙、內側一顆亮邊；bright：晚上亮
  function crescent(x, a, top, bright) {
    for (let yy = 0; yy < 13; yy++) for (let xx = -6; xx <= 6; xx++) { const d1 = Math.hypot(xx, yy - 6), d2 = Math.hypot(xx - 3, yy - 5.5); if (d1 > 6.3 || d2 < 5) continue; const inner = d2 < 6; x.fillStyle = bright ? (inner ? '#ffffff' : '#fff1c0') : inner ? '#fff6d0' : xx < -3 ? '#f6dc8a' : yy > 9 ? '#d4a83c' : '#f2d07a'; x.fillRect(a + xx, top + yy, 1, 1); }
  }
  // 幾個盒子先畫到暫存畫布，外面描一圈 oc（第三版藤編躺椅：放在木地板上才不會融成一片）。bx：[u0, v0, u1, v1, z0, z1, 顏色, 編紋色, 排序]，P 照家具轉向，轉過去也對
  let ZQ_TMP = null;
  function boxesO(x, P, bx, oc) {
    const pts = []; bx.forEach(b => [b[0], b[2]].forEach(u => [b[1], b[3]].forEach(v => [b[4], b[5]].forEach(z => pts.push(P(u, v, z))))));
    const X0 = Math.floor(Math.min(...pts.map(p => p[0]))) - 2, Y0 = Math.floor(Math.min(...pts.map(p => p[1]))) - 2, W = Math.ceil(Math.max(...pts.map(p => p[0]))) - X0 + 3, H = Math.ceil(Math.max(...pts.map(p => p[1]))) - Y0 + 3;
    if (!ZQ_TMP) ZQ_TMP = document.createElement('canvas'); ZQ_TMP.width = W; ZQ_TMP.height = H; const g = ZQ_TMP.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, W, H);
    const Q = (u, v, z) => { const p = P(u, v, z); return [p[0] - X0, p[1] - Y0]; }, dep = b => b[8] != null ? b[8] : P((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0)[1];
    bx.slice().sort((a, b) => dep(a) - dep(b)).forEach(b => { const [u0, v0, u1, v1, z0, z1, col, wv] = b, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, c0 = P(uc, vc, 0);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([du, dv]) => { const c1 = P(uc + du * .01, vc + dv * .01, 0); if (c1[1] <= c0[1]) return; const rt = c1[0] > c0[0], fu = du > 0 ? u1 : u0, fv = dv > 0 ? v1 : v0;
        const at = (t, z) => du ? Q(fu, v0 + (v1 - v0) * t, z) : Q(u0 + (u1 - u0) * t, fv, z), len = du ? v1 - v0 : u1 - u0;
        poly(g, [at(0, z0), at(1, z0), at(1, z1), at(0, z1)], rt ? sh(col, -.16) : col);
        if (wv) { const n = Math.max(1, Math.round(len / .1)); for (let i = 0; i < n; i++) for (let z = z0, j = 0; z < z1 - .01; z += 1.2, j++) if ((i + j) % 2) poly(g, [at(i / n, z), at((i + 1) / n, z), at((i + 1) / n, Math.min(z1, z + 1.2)), at(i / n, Math.min(z1, z + 1.2))], rt ? sh(wv, -.16) : wv); } });
      poly(g, [Q(u0, v0, z1), Q(u1, v0, z1), Q(u1, v1, z1), Q(u0, v1, z1)], sh(col, .14));
      if (wv) { const nu = Math.max(1, Math.round((u1 - u0) / .1)), nv = Math.max(1, Math.round((v1 - v0) / .1)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if ((i + j) % 2) { const a0 = u0 + (u1 - u0) * i / nu, a1 = u0 + (u1 - u0) * (i + 1) / nu, b0 = v0 + (v1 - v0) * j / nv, b1 = v0 + (v1 - v0) * (j + 1) / nv; poly(g, [Q(a0, b0, z1), Q(a1, b0, z1), Q(a1, b1, z1), Q(a0, b1, z1)], sh(wv, .08)); } } });
    const d = g.getImageData(0, 0, W, H).data, A = (i, j) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 0;
    x.fillStyle = oc; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!A(i, j) && (A(i - 1, j) || A(i + 1, j) || A(i, j - 1) || A(i, j + 1))) x.fillRect(X0 + i, Y0 + j, 1, 1);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; if (d[k + 3] > 0) { x.fillStyle = `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`; x.fillRect(X0 + i, Y0 + j, 1, 1); } }
  }
  // ===== 2026-12-03 萬聖節系列的手畫零件（西式南瓜＋可愛的日本妖怪）=====
  const HWLAMP = ['#f08a2c', '#f8b060'];
  const MAPLE = [['..x..', 'x.x.x', 'xxxxx', '.xxx.', '..s..'], ['x.x..', '.xxx.', 'xxxxx', '.xxx.', '...s.'], ['..x.x', '.xxx.', 'xxxxx', '.xxx.', '.s...']];   // 障子紅葉壁紙的小楓葉（五個尖角）   // 南瓜串燈的南瓜（晚上亮）
  const HWP = { o: { o: '#8a3e14', d: '#c0601e', m: '#e07a2a', l: '#f6a456', g: '#5e6a2a' }, w: { o: '#8a8a6a', d: '#c2c49c', m: '#ece6d0', l: '#fbf8ec', g: '#6a7a3a' } };   // 白南瓜（第二版，審稿：像饅頭）：暗面和瓣紋帶一點淡綠
  // 南瓜：橢圓、左上亮、右下暗、兩條弧形的瓣線、頂上凹一點和一根綠蒂；外面先描一圈深色。face：刻一張可愛的臉（兩個小三角眼、一條笑的嘴，有一顆牙）；lit：晚上臉發光
  function pump(x, a, by, rx, ry, P, face, lit) {
    const cy = by - ry, px = (xx, yy, c) => { x.fillStyle = c; x.fillRect(a + xx, cy + yy, 1, 1); };
    for (let yy = -ry - 1; yy <= ry + 1; yy++) for (let xx = -rx - 1; xx <= rx + 1; xx++) if ((xx / (rx + 1.3)) ** 2 + (yy / (ry + 1.3)) ** 2 <= 1) px(xx, yy, P.o);
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { const e = (xx / (rx + .4)) ** 2 + (yy / (ry + .4)) ** 2; if (e > 1) continue;
      const rb = Math.round(rx * .48 * Math.sqrt(Math.max(0, 1 - (yy / (ry + .6)) ** 2)));
      px(xx, yy, (yy === -ry && Math.abs(xx) <= 1) ? P.d : (Math.abs(xx) === rb && Math.abs(yy) < ry) ? P.d : (e > .72 && (xx > 0 || yy > 0)) ? P.d : (xx < -rx * .25 && yy < -ry * .15 && e < .62) ? P.l : P.m); }
    x.fillStyle = P.g; x.fillRect(a, cy - ry - 2, 2, 2); x.fillRect(a + 2, cy - ry - 3, 1, 1);
    if (face) { const fc = lit ? '#ffe07a' : '#5a2a12', ex = Math.max(2, Math.round(rx * .42)), my = Math.max(1, Math.round(ry * .4));
      [-ex, ex].forEach(e => { px(e, -2, fc); px(e - 1, -1, fc); px(e, -1, fc); px(e + 1, -1, fc); });
      const mw = Math.max(2, Math.round(rx * .5)); for (let xx = -mw; xx <= mw; xx++) if (xx !== 1) px(xx, my, fc); px(-mw - 1, my - 1, fc); px(mw + 1, my - 1, fc);
      if (lit) px(0, -1, '#ffb040'); }
  }
  // 一圈暖光（疊加）
  function hwGlow(x, cx, cy, r, rgb, al) { x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, `rgba(${rgb},${al || .42})`); gr.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = gr; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
  // 提燈妖怪：一顆米白紙燈籠（一圈圈竹骨、右邊暗）、上下黑蓋，一隻大眼睛、裂開的紅嘴巴、粉紅舌頭吐出來；lit：晚上紙面亮
  function chochin(x, a, by, lit) {
    const P = lit ? '#ffeeb8' : '#f3e6c4', p = lit ? '#f8d088' : '#d8c49a', HW = [3, 4, 5, 5, 5, 5, 5, 5, 5, 5, 4, 3];
    bufO(x, a, by, put => {
      HW.forEach((hw, j) => { const y = -13 + j; for (let xx = -hw; xx <= hw; xx++) put(xx, y, j % 3 === 0 || xx >= hw - 1 ? p : P); });
      for (let xx = -2; xx <= 2; xx++) { put(xx, -14, '#30353a'); put(xx, -1, '#30353a'); } put(0, -15, '#30353a');
      [[-2, -10], [-1, -10], [0, -10], [-3, -9], [-2, -9], [0, -9], [1, -9], [-2, -8], [-1, -8], [0, -8]].forEach(([u, v]) => put(u, v, '#ffffff')); put(-1, -9, '#30353a'); put(-2, -11, '#30353a'); put(-1, -11, '#30353a'); put(0, -11, '#30353a');
      for (let xx = -4; xx <= 4; xx++) put(xx, -5, '#c8432f'); for (let xx = -3; xx <= 3; xx++) put(xx, -4, '#7a1f1a');
      [[1, -4], [2, -4], [1, -3], [2, -3], [2, -2], [3, -2], [3, -1], [3, 0]].forEach(([u, v]) => put(u, v, '#f08a9a'));
    }, '#8a7a5a');
  }
  // 唐傘妖怪（第二版，審稿：像金字塔、檯燈）：收起來的紙傘，傘尖往右歪，四條深一階的傘骨從傘尖放射下來，下緣波浪；一隻大圓眼（白亮點）、傘面下面吐一條粉紅舌頭；傘下一隻細腳踩一隻木屐
  function kasa(x, a, by, c) {
    bufO(x, a, by, put => {
      const cxL = y => 2 * (1 - (y + 24) / 16);
      for (let y = -24; y <= -8; y++) { const t = (y + 24) / 16, hw = Math.round(t * 6.2), ox = Math.round(cxL(y)); for (let xx = -hw; xx <= hw; xx++) { if (y === -8 && ((xx + 30) % 3 === 0)) continue; put(xx + ox, y, xx < -hw * .35 ? sh(c, .14) : xx > hw * .55 ? sh(c, -.16) : c); } }
      [-.75, -.25, .25, .7].forEach(f => { for (let y = -22; y <= -9; y++) { const t = (y + 24) / 16, hw = t * 6.2; put(Math.round(cxL(y) + f * hw), y, sh(c, -.3)); } });
      put(2, -25, '#5e3c22'); put(2, -26, '#5e3c22');
      for (let y = -20; y <= -16; y++) for (let xx = -1; xx <= 3; xx++) { if ((y === -20 || y === -16) && (xx === -1 || xx === 3)) continue; put(xx, y, '#ffffff'); }
      for (let y = -19; y <= -17; y++) for (let xx = 0; xx <= 2; xx++) put(xx, y, '#30353a'); put(0, -19, '#ffffff');
      for (let xx = -1; xx <= 2; xx++) put(xx, -12, '#7a1f1a'); for (let y = -11; y <= -7; y++) { put(1, y, '#f08a9a'); put(2, y, y === -7 ? '#e07080' : '#f6a8b4'); }
      for (let y = -7; y <= -3; y++) put(-1, y, '#a87a4a');
      for (let xx = -3; xx <= 0; xx++) put(xx, -2, '#c9a072'); put(-3, -1, '#5e3c22'); put(0, -1, '#5e3c22');
    }, '#6a4a3a');
  }
  // 小幽靈抱枕：圓頭、下襬三個波浪、兩隻短手往外伸，兩顆直的小黑眼、粉紅臉頰、一個小圓嘴
  function ghostP(x, a, by) {
    bufO(x, a, by, put => {
      for (let y = -12; y <= -1; y++) for (let xx = -6; xx <= 6; xx++) { const top = y < -6 ? (xx / 5.2) ** 2 + ((y + 6) / 6) ** 2 <= 1 : Math.abs(xx) <= 5 + (y > -4 ? 1 : 0); if (!top) continue; if (y === -1 && (xx === -3 || xx === 1 || xx === 5 || xx === -6 || xx === 6)) continue; if (y === -2 && (xx === -6 || xx === 6)) continue; put(xx, y, xx + y < -11 ? '#ffffff' : xx > 3 || y > -3 ? '#e2ddd2' : '#f8f6f0'); }
      put(-7, -6, '#f8f6f0'); put(-8, -7, '#f8f6f0'); put(7, -6, '#e2ddd2'); put(8, -5, '#e2ddd2');
      put(-2, -8, '#30353a'); put(-2, -7, '#30353a'); put(2, -8, '#30353a'); put(2, -7, '#30353a'); put(-3, -5, '#f0a0a8'); put(3, -5, '#f0a0a8'); put(0, -5, '#7a4a4a');
    }, '#aaa498');
  }
  // 白狐（稻荷）：坐著朝前、尖耳朵內側紅、眼角一抹紅、紅圍兜、大尾巴從右邊捲上來（尾巴尖白）
  function inariFox(x, a, by) {
    const W = '#f6f3ec', S = '#ddd6c8', R = '#c8432f';
    bufO(x, a, by, put => {
      for (let y = -12; y <= -1; y++) { const c0 = 3 + Math.round((-y) * .25), hw = y < -10 ? 1 : 2; for (let xx = c0 - hw; xx <= c0 + hw; xx++) put(xx, y, y < -10 ? '#f2e0a8' : y < -9 ? W : S); }   // 第二版：尾巴尖兩顆米黃   // 大尾巴：從屁股後面斜斜往上翹（尾巴尖白）
      for (let y = -8; y <= -1; y++) { const hw = y < -6 ? 2 : y < -3 ? 3 : 4; for (let xx = -hw; xx <= hw; xx++) put(xx, y, xx > hw - 2 ? S : W); }   // 身體
      put(-2, -1, S); put(2, -1, S);
      for (let y = -15; y <= -9; y++) { const hw = y < -13 ? 2 : 3; for (let xx = -hw; xx <= hw; xx++) put(xx, y, xx > 1 ? S : W); }   // 頭
      [[-3, -16], [-3, -17], [-3, -18], [-2, -16], [-2, -17], [3, -16], [3, -17], [3, -18], [2, -16], [2, -17]].forEach(([u, v]) => put(u, v, W)); put(-3, -16, R); put(3, -16, R); put(-3, -17, R); put(3, -17, R);   // 耳朵（第二版：長一顆、尖，像狐狸不像狗）
      put(0, -8, W); put(-1, -8, W); put(0, -9, '#30353a');   // 嘴尖、鼻子
      put(-2, -12, '#30353a'); put(2, -12, '#30353a'); put(-3, -12, R); put(3, -12, R); put(-2, -13, R); put(-1, -14, R); put(2, -13, R); put(1, -14, R);   // 細長眼、眼角紅、眼睛上方一條紅色隈取斜線
      for (let xx = -3; xx <= 3; xx++) put(xx, -7, R); for (let xx = -2; xx <= 2; xx++) put(xx, -6, R); put(0, -5, R);   // 紅圍兜
    }, '#a8a090');
  }
  // 座敷童子（第二版，審稿：嘴角那顆紅像流血、會嚇人）：可愛的和服娃娃——黑色妹妹頭（齊瀏海）、暖米白圓臉、兩顆小圓眼、粉紅臉頰、一顆深粉小嘴；白色 V 字交領隔開臉和紅底小花和服、黃腰帶、白足袋
  function zashiki(x, a, by) {
    bufO(x, a, by, put => {
      const K = '#b33a2f', F = '#f8e8d4';
      for (let y = -8; y <= -2; y++) { const hw = y < -6 ? 3 : 4; for (let xx = -hw; xx <= hw; xx++) put(xx, y, (xx * 2 + y * 3 + 40) % 7 === 0 ? '#f2d080' : xx > 2 ? '#8a2a22' : K); }
      for (let xx = -3; xx <= 3; xx++) put(xx, -5, '#e8c35a');
      put(-2, -8, '#fbf9f4'); put(-1, -7, '#fbf9f4'); put(2, -8, '#fbf9f4'); put(1, -7, '#fbf9f4'); put(0, -6, '#fbf9f4');   // V 字交領
      put(-2, -1, '#f6f3ec'); put(-1, -1, '#f6f3ec'); put(1, -1, '#f6f3ec'); put(2, -1, '#f6f3ec');
      for (let y = -18; y <= -9; y++) for (let xx = -4; xx <= 4; xx++) { if (y === -18 && Math.abs(xx) > 2) continue; if (y === -17 && Math.abs(xx) > 3) continue; const face = (y >= -14 && y <= -10 && Math.abs(xx) <= 3) || (y === -9 && Math.abs(xx) <= 2); if (y === -9 && !face && Math.abs(xx) > 3) continue; put(xx, y, face ? F : '#2a2a30'); }
      put(-2, -12, '#4a3428'); put(2, -12, '#4a3428'); put(-3, -11, '#f0a0a8'); put(3, -11, '#f0a0a8'); put(0, -10, '#d86a80');
      put(-3, -17, '#4a4a54'); put(-2, -18, '#4a4a54');
    }, '#a89c8c');
  }
  // 狐火（鬼火）（第二版，審稿：像數字 6、音符）：水滴形——底部圓、往上收尖、尖端往右勾一顆，中心一顆更亮，兩顆小眼睛；by 是最下面；c：[外, 內]
  function onibi(x, a, by, c) { ['...o.', '..o..', '.ooo.', 'ooLoo', 'oeoeo', '.ooo.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'o' ? c[0] : ch === 'L' ? c[1] : '#30353a'; x.fillRect(a - 2 + i, by - 5 + j, 1, 1); })); }
  Object.assign(DW_SOFT, { halloween11: 1 });
  Object.assign(DW_PIC, {
    halloween11: (g, w, h) => {   // 南瓜串燈：兩端掛勾之間一條下垂的電線，每隔六顆掛一顆小南瓜燈（兩顆眼睛、頂上綠蒂，晚上亮），中間夾一片小綠葉
      const yAt = i => 1 + Math.sin(i / (w - 1) * Math.PI) * 3.5; let py = null;
      for (let i = 0; i < w; i++) { const y = Math.round(yAt(i)); g.fillStyle = '#5e5a55'; g.fillRect(i, y, 1, 1); if (py != null && Math.abs(y - py) > 1) g.fillRect(i, Math.min(y, py) + 1, 1, Math.abs(y - py) - 1); py = y; }
      for (let i = 4, n = 0; i < w - 3; i += 6, n++) { const y = Math.round(yAt(i)) + 1; g.fillStyle = '#5e6a2a'; g.fillRect(i, y, 1, 1); g.fillStyle = HWLAMP[0]; g.fillRect(i - 2, y + 1, 5, 3); g.fillRect(i - 1, y + 4, 3, 1); g.fillStyle = HWLAMP[1]; g.fillRect(i - 2, y + 1, 2, 1); g.fillStyle = '#5a2a12'; g.fillRect(i - 1, y + 2, 1, 1); g.fillRect(i + 1, y + 2, 1, 1);
        if (n % 2) { const y2 = Math.round(yAt(i + 3)); g.fillStyle = '#6a8a3a'; g.fillRect(i + 3, y2 + 1, 1, 1); g.fillRect(i + 4, y2 + 1, 1, 1); } }
    },
  });
  Object.assign(DW_PIC, {
    halloween12: (g, w, h) => {   // 百鬼夜行圖（第三版，審稿：角色太小）：照北牆斜；深色木框、米白畫紙、一條深色地面線，上面三個大剪影（約畫面高度七成、每個描一圈深褐、都面向右邊）：提燈妖怪、唐傘妖怪、白狐；拿掉月亮
      g.fillStyle = '#5e3c22'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a5a36'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h); g.fillStyle = '#efe6d2'; g.fillRect(2, 2, w - 4, h - 4);
      const gy = h - 4; g.fillStyle = '#6e6a64'; g.fillRect(2, gy, w - 4, 1);
      const pp = (rows, x0, pal) => { const y0 = gy - rows.length, on = (i, j) => j >= 0 && j < rows.length && i >= 0 && i < rows[0].length && rows[j][i] !== '.';
        g.fillStyle = '#5e3c22'; for (let j = -1; j <= rows.length; j++) for (let i = -1; i <= rows[0].length; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1)) && y0 + j < gy) g.fillRect(x0 + i, y0 + j, 1, 1);
        rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; g.fillStyle = pal[ch]; g.fillRect(x0 + i, y0 + j, 1, 1); })); };
      const iw = w - 4, gap = Math.max(1, Math.floor((iw - 17) / 4));
      pp(['.kkk.', 'PPPPP', 'PPPPP', 'PPwwP', 'PPwkP', 'PPPPP', 'RRRRR', 'rrrPP', 'PPPPP', 'PPPPP', 'PPPPP', '.kkk.'], 2 + gap, { k: '#30353a', P: '#f0a040', w: '#ffffff', R: '#c8432f', r: '#7a1f1a' });
      pp(['...k..', '...c..', '..ccc.', '..ccc.', '.ccwww', '.ccwkw', '.ccwww', 'cccccc', 'cccccc', 'cccccc', 'c.cc.c', '...b..', '...b..', '..bb..'], 2 + gap * 2 + 5, { k: '#5e3c22', c: '#b33a2f', w: '#ffffff', b: '#8a5a36' });
      pp(['.w..w.', '.wwww.', '.wwkwk', 'wwwwwww'.slice(0, 6), '.wwwwr', '.rrr..', '.wwww.', 'wwwww.', 'wwwww.', '.w.w..'], 2 + gap * 3 + 11, { w: '#fbf9f4', k: '#30353a', r: '#c8432f' });
    },
  });
  Object.assign(FIXPIC, {
    halloween4: (x, cx, cy, c, wl) => {   // 狐狸面具（畫面上固定）（第二版，審稿：偏長像盾牌）：白狐面——尖耳朵（內側紅）、眼角一抹紅的細長眼、額頭一點朱、嘴的位置一條紅線、黑鼻子；下半短兩顆；右下一層淡影子（跟北牆其他掛飾同方向）；兩條紅繩掛在釘子上，下面一束紅流蘇
      const shape = (put, W, S, R, K) => {
        [[-5, -9], [-5, -8], [-4, -8], [5, -9], [5, -8], [4, -8], [-5, -7], [-4, -7], [-3, -7], [5, -7], [4, -7], [3, -7]].forEach(([u, v]) => put(u, v, W)); put(-4, -7, R); put(4, -7, R); put(-4, -6, R); put(4, -6, R);
        for (let y = -6; y <= 4; y++) { const hw = y < -1 ? 5 : y < 1 ? 4 : y < 2 ? 3 : y < 3 ? 2 : 1; for (let xx = -hw; xx <= hw; xx++) if (!(y === -6 && Math.abs(xx) === 4)) put(xx, y, xx > hw - 2 && y > -5 ? S : W); }
        [[-4, -3], [-3, -3], [-2, -2], [4, -3], [3, -3], [2, -2]].forEach(([u, v]) => put(u, v, K)); put(-5, -4, R); put(-4, -4, R); put(5, -4, R); put(4, -4, R);
        put(0, -5, R); put(0, -4, R); put(0, 2, K); put(-1, 3, R); put(0, 3, R); put(1, 3, R);
      };
      const sk = u => 0, SK = put => put;   // 第三版試過照北牆往右下斜（每兩顆往下一顆），面具會碎（耳朵、眼睛被切開），維持正的
      line(x, cx - 4, cy - 8 + sk(-4), cx, cy - 13, '#c8432f'); line(x, cx + 4, cy - 8 + sk(4), cx, cy - 13, '#c8432f'); x.fillStyle = '#8a7a5a'; x.fillRect(cx, cy - 14, 1, 1);
      bufO(x, wl ? cx - 2 : cx + 1, wl ? cy + 3 : cy + 2, put => shape(SK(put), 'rgba(40,28,18,.2)', 'rgba(40,28,18,.2)', 'rgba(40,28,18,.2)', 'rgba(40,28,18,.2)'));
      bufO(x, cx, cy, put => shape(SK(put), '#fbf9f4', '#e2ddd2', '#c8432f', '#30353a'), '#b8ae9c');
      x.fillStyle = '#c8432f'; x.fillRect(cx, cy + 6, 1, 1); x.fillRect(cx - 1, cy + 7, 3, 3); x.fillStyle = '#e8c35a'; x.fillRect(cx - 1, cy + 7, 3, 1);
    },
  });
  // 掛畫（後 20 件審稿）：一顆一顆照北牆斜著畫（原本浣熊圖是正的貼上去、糊邊）；on(i, z) 是牆上的點
  // 牆每 2 顆降 1 顆：畫的內容以兩欄為一組、同一組一起往下移，五官、框才不會被切成一階一階（第二輪美術指導）
  // sl：牆往右下斜是 1（北牆），往右上斜是 -1（西牆，2026-12-04；on 要給「往畫面右邊」增加的座標，畫的內容 gx 一樣從畫面左邊數，字才不會反）
  function paintWall(x, on, a0, a1, z0, z1, fn, sl = 1) {
    const [ox, oy] = on(0, 0), sx0 = Math.floor(ox + a0 * TW), sx1 = Math.ceil(ox + a1 * TW), nW = sx1 - sx0;
    for (let sx = sx0; sx < sx1; sx++) { const gx = sx - sx0, ig = (sx0 + Math.floor(gx / 2) * 2 + .5 - ox) / TW * sl, i = (sx + .5 - ox) / TW;
      for (let sy = Math.floor(oy + ig * TH - z1) - 1; sy <= Math.ceil(oy + ig * TH - z0) + 1; sy++) { const zz = oy + ig * TH - (sy + .5); if (zz < z0 || zz > z1) continue;
        const c = fn(i - a0, zz - z0, gx, nW, sx, sy); if (c) { x.fillStyle = c; x.fillRect(sx, sy, 1, 1); } } }
  }
  // 浣熊大王肖像（藏品圖縮小會糊掉、看不出臉）：手畫一張 9 × 11 的小像素肖像——小皇冠、耳朵、白眉、一條深灰面罩、白吻部、黑鼻子、紅披風
  // 第二輪：一欄是兩顆寬（跟牆的台階對齊），4 欄 × 11 列；鼻子比眼睛大（浣熊專家說過）
  // 第三輪（妹妹：兩顆一欄的版本像條碼）：回到一顆一欄、8 × 11，一定要有尖耳朵、面罩裡兩顆亮的眼睛、明顯的黑鼻子；皇冠小一點
  const RAC = ['........', 'g..yy..g', 'gg.YY.gg', 'gGGGGGGg', 'wwGGGGww', 'dedddded', 'ddGwwGdd', '.gwwwwg.', '..wkkw..', 'r.gkkg.r', 'rrrrrrrr'];   // 最上面空一列，皇冠不要貼著畫框
  // 金招財貓（bf5，2026-12-17）的身體和舉起來的手：用 put(dx, dy, 顏色) 一顆一顆畫，(0, 0) 是坐墊頂面正中間
  const CATG = { g: '#e0b23a', l: '#f6d77a', w: '#fff6d0', d: '#a77f25', k: '#5e3c10' };
  function catBody(put) {
    const G = CATG, sh2 = (dx, dy, cy) => { const lt = dx * .7 + (dy - cy) * .7; return lt < -4 ? G.l : lt > 3.4 ? G.d : G.g; };
    for (let dy = -12; dy <= 0; dy++) for (let dx = -8; dx <= 8; dx++) if ((dx / 7.6) ** 2 + ((dy + 6) / 6.6) ** 2 <= 1) put(dx, dy, sh2(dx, dy, -6));
    [[-3, 0], [-2, 0], [2, 0], [3, 0], [-3, -1], [3, -1]].forEach(([i, j]) => put(i, j, G.l));
    for (let dy = -24; dy <= -10; dy++) for (let dx = -8; dx <= 8; dx++) if ((dx / 7.4) ** 2 + ((dy + 16.5) / 5.8) ** 2 <= 1) put(dx, dy, sh2(dx, dy, -16.5));
    [-1, 1].forEach(sg => { for (let j = 0; j < 4; j++) for (let i = 0; i <= 3 - j; i++) { const ex = sg * (4 + i), ey = -21 - j; put(ex, ey, j < 3 && i > 0 && i < 3 - j ? '#d8463a' : sg < 0 ? G.l : G.g); } });
    [[-4, -17], [-3, -18], [-2, -17], [2, -17], [3, -18], [4, -17]].forEach(([i, j]) => put(i, j, '#4a2a10'));
    put(0, -15, '#e8806a'); [[-1, -14], [1, -14]].forEach(([i, j]) => put(i, j, '#4a2a10')); put(0, -13, '#c8322a');
    [[-5, -15], [5, -15]].forEach(([i, j]) => { put(i, j, '#ec8a74'); put(i + Math.sign(i), j, '#ec8a74'); });
    [[-7, -15], [-8, -16], [7, -15], [8, -16], [-7, -14], [7, -14]].forEach(([i, j]) => put(i, j, G.d));
    for (let dx = -6; dx <= 6; dx++) { put(dx, -11, '#c8322a'); put(dx, -10, dx < 0 ? '#e04a3a' : '#a8262a'); }
    [[-1, -9], [0, -9], [1, -9], [-1, -8], [0, -8], [1, -8], [0, -7]].forEach(([i, j], n) => put(i, j, n === 4 ? G.k : n < 3 ? G.w : G.l));
    for (let dy = -8; dy <= -1; dy++) for (let dx = 2; dx <= 7; dx++) if (((dx - 4.5) / 2.6) ** 2 + ((dy + 4.5) / 3.6) ** 2 <= 1) put(dx, dy, (dx === 4 || dx === 5) && dy > -7 && dy < -2 ? '#8a5a20' : dx + dy < -2 ? G.w : G.l);
    [[5, -2], [6, -2], [7, -2], [6, -1], [7, -3]].forEach(([i, j]) => put(i, j, G.g));
  }
  function catPaw(put, t) {   // 舉起來的手：肩膀在 (-6, -10)，前臂往上，手掌一顆圓（粉紅肉球）；t 是招手的角度（0 直直舉著、正的往前彎）
    const G = CATG, ex = -7, ey = -14, ax = ex + Math.sin(t) * 4, ay = ey - Math.cos(t) * 5;
    for (let s2 = 0; s2 <= 1; s2 += .1) { const px = Math.round(-6 + (ex + 6) * s2), py = Math.round(-10 + (ey + 10) * s2); [-1, 0, 1].forEach(i => put(px + i, py, i < 0 ? G.l : G.g)); }
    for (let s2 = 0; s2 <= 1; s2 += .1) { const px = Math.round(ex + (ax - ex) * s2), py = Math.round(ey + (ay - ey) * s2); [-1, 0, 1].forEach(i => put(px + i, py, i < 0 ? G.l : G.g)); }
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5) put(Math.round(ax) + dx, Math.round(ay) + dy, dx + dy < -1 ? G.w : dx + dy > 1 ? G.d : G.l);
    put(Math.round(ax), Math.round(ay) + 1, '#f2a8a0'); put(Math.round(ax) - 1, Math.round(ay), '#f2a8a0'); put(Math.round(ax) + 1, Math.round(ay), '#f2a8a0');
  }
  // 2026-12-14 成套家具（set3）：皇冠（王座頂上、皇冠立燈的燈罩）、雲朵立燈的雲、雲朵系列三色（本色、亮、暗；米白、奶茶、灰藍）
  const CROWN = ['.p...p...p.', '.Y..YYY..Y.', '.YY.YYY.YY.', 'YYYYYYYYYYY', 'YbYYYrYYYbY', 'YYYYrrrYYYY', 'yyyyyyyyyyy'];
  const CROWNL = ['p....p....p', 'Y...YYY...Y', 'YY.YYwYY.YY', 'YYYYwwwYYYY', 'YwwwwwwwwwY', 'YwwwwwwwwwY', 'YwwwwwwwwwY', 'YbYYYrYYYbY', '.yyyyyyyyy.'];   // 燈罩：五個尖、中間鼓起來，米白燈罩布晚上透光
  const CROWNC = { p: '#fff3d0', Y: '#e8c35a', y: '#a77f25', r: '#b33a2f', b: '#3f6fb3', w: '#f6ecd2' };
  const CLOUDL = ['.....LLLL.........', '....LbbbbL..LLL...', '..LLbbbbbbLLbbbL..', '.LbbbbbbbbbbbbbbL.', 'LbbbbbbbbbbbbbbbbL', 'bbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbbbd', '.dbbbbbbbbbbbbbbd.', '..ddyyyyyyyyyydd..', '....dddddddddd....'];
  // 浣熊大王翻越阿爾卑斯山（pic8，2026-12-15）：借古典名畫「拿破崙翻越阿爾卑斯山」的構圖梗，原創像素畫——白馬往左前方人立、浣熊大王（照 Avatar：灰臉、黑眼罩、白嘴邊、金皇冠）舉手指向天、紅披風白毛領往右後飄；下面一塊岩坡。'.' 是天空
  // 第二版（美術指導：白馬像白鵝）：畫布放大到 30 × 20；馬身往左上斜、頭和鬃毛在左上、兩條前腿抬起往前彎、兩條後腿踩地、尾巴往右下飄；浣熊大王大一點，手臂從披風伸出來斜斜指向左上
  // 第三版（美術指導：馬身是一整條白斜帶，像白鳥俯衝）：馬頭兩顆小耳朵、脖子後面一條淡灰鬃毛線；兩條前腿跟身體空開、各自往前彎、腳尖深色蹄；肚子和後腿是淺灰暗面；整張畫只有馬最白（雪山稜線改淡灰藍）
  const ALPS = ['........h......gYYYg..........', '.......h.hm....ggggg..........', '.....hhhh.ma...kwkwk..........', '....hhheh..ma..gwwwg..........', '...Hhhhhhh.m.a..wkw...........', '........hhhhmha.fffrr.........', '.........hhhhmhhrrrrrrr.......', '..........hhhhhhrrr.rRrrr.....', '...........HHHHhrRhh.rRrrrr...', '.....kh..h..HHHHhhhhhh.rRrrr..', '.......hh.....HHHHHhhhh..rRr..', '.......kH..H....HHHHhhhmm.....', '.........HH......HHHHHh..mm...', '...................HHHH...mm..', '...................H..H....m..', '...................H..H.....m.', '...................H..H.......', '...bb....bbb.......k..kbb.....', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'BbbbbBbbbbBbbbbBbbbbBbbbbBbbbb'];
  const ALPS_C = { Y: '#e8c35a', a: '#a8a5b0', g: '#a8a5b0', k: '#3d3a44', w: '#f6f4f0', m: '#9a948a', h: '#fbfaf6', H: '#c4bdb2', e: '#3d3a44', f: '#fbf9f4', r: '#c03a30', R: '#8f2c24', b: '#6e5a48', B: '#54453a' };
  // 字畫橫幅（zs5）的字，每個字 7 × 7、筆畫 1 顆寬（第一、二版是三格寬寫「太平」，從右邊讀）
  // 第二版（美術指導：「天下太平」5 × 5 縮小後是幾團黑點，認不出來）：三格寬只放得下兩個 7 × 7 的字，改寫「太平」
  // 第三版（2026-12-15 使用者選「招財進寶」）：改四格寬、四個 7 × 7 的字由左往右，字距 8；筆畫多的（財、進、寶）簡化成草一點的寫法
  const ZS_CH = [
    ['.#.####', '.#...##', '###.#.#', '.#.#..#', '.##....', '.#.####', '.#.#..#', '.#.#..#', '##.####'],   // 招（9 列，美術指導）：扌＋刀、口
    ['###..#.', '#.#..#.', '###.###', '#.#..#.', '###.##.', '#.#.##.', '###..#.', '#.#..#.', '#.#.##.'],   // 財（9 列，美術指導）：貝＋才
    ['#.#.#..', '..#####', '#.#.#..', '..#####', '.##.#..', '.##.###', '.##.#..', '.#.####', '#######'],   // 進（9 列，美術指導）：辶＋隹
    ['...#...', '#######', '#.....#', '.#####.', '...#...', '.#####.', '.#.#.#.', '.#####.', '.#...#.']];  // 寶（9 列，美術指導）：宀＋王＋貝；7 列認不出來，畫布加高到 15 列
  const CLD = [['#f6f3ec', '#ffffff', '#d8d0c0'], ['#c9a98a', '#dcc2a6', '#a88866'], ['#8aa0b8', '#a6b8cc', '#6c8098']];
  const RACC = { g: '#9a9590', G: '#c4bfb8', d: '#55505a', e: '#ffffff', w: '#f3efe6', k: '#3d4246', y: '#f6d77a', Y: '#e8c35a', r: '#b33a2f', R: '#8f2c24' };
  // 降臨月曆開到第幾扇：台灣日期 12 月幾號（其他月份全關）
  const advDay = () => { const d = new Date(Date.now() + 8 * 3600e3); return d.getUTCMonth() === 11 ? d.getUTCDate() : 0; };
  const FU9 = ['..#.#.#.#', '..#.#####', '..#.#.#.#', '..#.#####', '#.#.#####', '.##.#...#', '..#.#####', '####.....', '.#...####', '..#......'];   // 「福」由下往上排（畫出來是倒的）
  const PIC = { halloween4: { a0: .18, a1: -.18, z0: 20, z1: 38 }, halloween11: { a0: .02, a1: -.02, z0: 29, z1: 41 }, halloween12: { a0: .05, a1: -.05, z0: 14, z1: 38 }, zhongqiu14: { a0: .02, a1: -.02, z0: 29, z1: 41 }, zhongqiu15: { a0: .05, a1: -.05, z0: 17, z1: 37 }, zhongqiu16: { a0: .1, a1: -.1, z0: 16, z1: 38 }, qixi12: { a0: .02, a1: -.02, z0: 30, z1: 41 }, qixi13: { a0: .04, a1: -.04, z0: 16, z1: 38 }, qixi14: { a0: .04, a1: -.04, z0: 18, z1: 41 }, qixi21: { a0: .1, a1: -.1, z0: 13, z1: 39 }, duanwu5: { a0: -.02, a1: .02, z0: 23, z1: 41 }, duanwu6: { a0: .02, a1: -.02, z0: 20, z1: 38 }, duanwu7: { a0: .04, a1: -.04, z0: 12, z1: 42 }, duanwu11: { a0: .08, a1: -.08, z0: 8, z1: 41 }, duanwu12: { a0: .05, a1: -.05, z0: 14, z1: 40 }, duanwu18: { a0: .06, a1: -.06, z0: 19, z1: 35 }, cny16: { a0: .02, a1: -.02, z0: 12, z1: 40 }, cny17: { a0: .1, a1: -.1, z0: 19, z1: 38 }, cny18: { a0: .12, a1: -.12, z0: 10, z1: 40 }, cny19: { a0: .05, a1: -.05, z0: 28, z1: 38 }, xmas10: { a0: .02, a1: -.02, z0: 21, z1: 35 }, xmas11: { a0: .02, a1: -.02, z0: 31, z1: 41 }, xmas17: { a0: .05, a1: -.05, z0: 23, z1: 41 }, xmas20: { a0: .02, a1: -.02, z0: 14, z1: 37 }, cd6: { a0: .06, a1: -.06, z0: 19, z1: 33 }, zs5: { a0: .02, a1: -.02, z0: 21, z1: 36 }, pic8: { a0: .02, a1: -.02, z0: 12, z1: 40 }, ws2: { a0: .14, a1: -.14, z0: 8, z1: 42 }, pic1: { a0: .06, a1: -.06, z0: 19, z1: 32 }, pic2: { a0: .03, a1: -.03, z0: 19, z1: 33 }, pic3: { a0: 0, a1: 0, z0: 22, z1: 35 }, pic4: { a0: .28, a1: -.28, z0: 16, z1: 35 }, pic5: { a0: .05, a1: -.05, z0: 18, z1: 34 }, pic6: { a0: .05, a1: -.05, z0: 19, z1: 37 }, pic7: { a0: .02, a1: -.02, z0: 21, z1: 39 }, w3: { a0: .14, a1: -.14, z0: 8, z1: 42 }, pt1: { a0: .18, a1: -.18, z0: 14, z1: 38 }, gl1: { a0: .05, a1: -.05, z0: 20, z1: 32 }, cp2: { a0: .08, a1: -.08, z0: 15, z1: 39 }, cp3: { a0: .02, a1: -.02, z0: 20, z1: 33 }, cp5: { a0: .06, a1: -.06, z0: 18, z1: 36 }, bf3: { a0: .06, a1: -.06, z0: 13, z1: 40 }, bf4: { a0: .06, a1: -.06, z0: 11, z1: 41 }, gr1: { a0: .06, a1: -.06, z0: 18, z1: 37 }, gu3: { a0: .22, a1: -.22, z0: 14, z1: 28 } };   // gr、gu：拾的新家具（2026-12-18）   // bf：暴富系列（2026-12-17）   // cp：青江菜船長系列（2026-12-17）   // a1 從右邊算（加上 w）
  const RIM = { pic3: [['#6e4528', '#8a5a36', '#b58457'], ['#9e968a', '#e2ddd2', '#f8f5ef'], ['#b97482', '#e3a3b1', '#f3cdd5']], pic4: [['#a77f25', '#d4a83c', '#f6e3a0'], ['#9e968a', '#e2ddd2', '#f8f5ef'], ['#b97482', '#e3a3b1', '#f3cdd5']] };
  const roundPic = k => k === 'pic3' || k === 'pic4' || k === 'cp3';   // cp3 舷窗鏡：小圖放大、圓的影子（畫法在 picFn 前面另外寫）
  const softPic = k => roundPic(k) || k === 'xmas10' || k === 'xmas11' || k === 'xmas17' || /^cny1[6-9]$/.test(k) || DW_SOFT[k] || k === 'w3' || k === 'ws2' || k === 'gl1' || k === 'cp2' || k === 'gu3';   // 框外透明的掛飾：影子照形狀畫
  // 晚上亮的一顆燈泡：本色一顆＋旁邊淡淡一圈光（疊加）
  // 霓虹燈管（2026-12-04 第 5 批審稿）：光暈只在燈管外側 1～2 顆、約四成透明，用燈管自己的顏色；字裡面那一格（g.inner）的光暈再淡一半；最後把燈管一顆顆畫上去
  function neonPaint(x, g) { const m = new Map(); g.forEach(([bx, by, cc]) => m.set(bx + ',' + by, cc)); const seen = new Set(), [ix0, iy0, ix1, iy1] = g.inner || [0, 0, -1, -1];
    x.save(); x.globalCompositeOperation = 'lighter';
    g.forEach(([bx, by]) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const qx = bx + dx, qy = by + dy, k = qx + ',' + qy; if (m.has(k) || seen.has(k)) continue; seen.add(k);
      let d = 9; for (let ey = -2; ey <= 2; ey++) for (let ex2 = -2; ex2 <= 2; ex2++) if (m.has((qx + ex2) + ',' + (qy + ey))) d = Math.min(d, Math.hypot(ex2, ey));
      let al = d <= 1 ? .4 : d <= 1.5 ? .26 : d <= 2 ? .14 : 0; if (!al) continue; if (qx >= ix0 && qx <= ix1 && qy >= iy0 && qy <= iy1) al *= .5; x.fillStyle = `rgba(${g.rgb},${al})`; x.fillRect(qx, qy, 1, 1); } });
    x.restore(); m.forEach((cc, k) => { const [bx, by] = k.split(',').map(Number); x.fillStyle = cc; x.fillRect(bx, by, 1, 1); }); }
  function litDot(x, bx, by, cc) { x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(bx + .5, by + .5, 0, bx + .5, by + .5, 2.4); gr.addColorStop(0, 'rgba(255,230,180,.32)'); gr.addColorStop(1, 'rgba(255,230,180,0)'); x.fillStyle = gr; x.fillRect(bx - 3, by - 3, 7, 7); x.restore(); x.fillStyle = cc; x.fillRect(bx, by, 1, 1); }
  const TALL_WALL = { rk6: 1, store14: 1, store15: 1, tv9: 1, store10: 1,table10: 1, kitchen6: 1, xmas3: 1, bath1: 1, bath3: 1, old4: 1, ent1: 1, ent3: 1, ent6: 1, tv4: 1, tv5: 1, tv6: 1, cl2: 1, cl8: 1 };   // 2026-12-09：整面鞋牆、雙人洗手台的鏡子那一段也不開窗   // 2026-12-04：洗手台的圓鏡、淋浴間、神明桌的背屏也是
  const HALO = { cny18: 1, cny19: 1 };
  // 暴富系列第八版（2026-12-17，使用者：「土財主那種大金色傢俱」「西式全金暴發戶」「亮金、會閃」「純金加劇」）：金是主體，四階金（本色、亮、高光、暗）做立體，左上亮右下暗
  const AU = { d: '#d4a83c', l: '#f6d77a', h: '#fff6d0', k: '#a77f25', kk: '#7a5418', o: '#6e4a18' };
  // 金面上的雕花（第九版審稿：方格回紋像鐵窗）：外框是凸起的線（亮金、右下一顆暗金當影子）；裡面是刻進去的彎線——S 形、C 形捲草和葉子，暗金線、中間一兩顆亮金點，不要直角
  const AU_SC = ['.KK.....', 'K..K..L.', '....K..K', '.L...KK.'];   // 寬的面：一路接下去的 S 形捲草（上一個彎、下一個彎），兩片小葉子（亮金點）
  const AU_LZ = ['.KK.', 'K..L', 'K...', '.KK.'];                     // 窄的面：一串小 C 形捲草，中間一顆亮金點
  function auMask(i, j, W, H, o) {   // i 從畫面左邊數、j 從上面數（單位是畫面上的一顆）；回傳 0 沒有、1 凸起的框、2 刻進去的線、3 亮金點
    if (i < 0 || j < 0 || i >= W || j >= H) return 0;
    const rg = o.ring || 1, e = Math.min(i, j, W - 1 - i, H - 1 - j);
    if (W >= 7 && H >= 7 && e >= 1 && e <= rg) return 1;   // 一圈框（o.ring：幾顆寬）
    if (o.motif === 'none') return 0;
    const wide = W >= 15, T = wide ? AU_SC : AU_LZ, gap = rg + (wide && H >= 12 ? 2 : 1), iw = W - gap * 2, ih = H - gap * 2, tw = T[0].length, th = T.length;
    if (iw < tw || ih < th) return 0;
    const pw = wide ? tw : tw + 1, ph = th + 1, nx = Math.floor((iw + (wide ? 0 : 1)) / pw), ny = Math.floor((ih + 1) / ph), a = i - gap - Math.floor((iw - (nx * pw - (wide ? 0 : 1))) / 2), b = j - gap - Math.floor((ih - (ny * ph - 1)) / 2);
    if (a < 0 || b < 0 || a >= nx * pw || b >= ny * ph - 1) return 0;
    const ch = a % pw < tw && b % ph < th ? T[b % ph][a % pw] : '.'; return ch === 'K' ? 2 : ch === 'L' ? 3 : 0;
  }
  function auEmboss(x, sx, sy, mk, i, j, lit) {   // lit：亮的那一面（畫面左前方）
    const v = mk(i, j); let col = null;
    if (v === 1) col = lit ? AU.l : AU.d; else if (v === 2) col = lit ? AU.k : AU.kk; else if (v === 3) col = lit ? AU.h : AU.l; else if (mk(i, j - 1) === 1 || mk(i - 1, j) === 1) col = lit ? AU.k : AU.kk;
    if (col) { x.fillStyle = col; x.fillRect(sx, sy, 1, 1); }
  }
  function auCarve(x, P, bx, fc, o) {   // 盒子 bx 的 fc 那一面整面雕花（o.a0、a1、z0、z1 只雕一塊；o.knobs：[[a, z]] 金把手）；背對畫面的那一面不畫；一格一格投到畫面上（跟床頭一樣），線才不會斷成一排點
    const ax = fc === '+v' || fc === '-v', fix = fc === '+v' ? bx.v1 : fc === '-v' ? bx.v0 : fc === '+u' ? bx.u1 : bx.u0, out = fc[0] === '+' ? .3 : -.3;
    const a0 = o.a0 != null ? o.a0 : ax ? bx.u0 : bx.v0, a1 = o.a1 != null ? o.a1 : ax ? bx.u1 : bx.v1, z0 = o.z0 != null ? o.z0 : bx.z0, z1 = o.z1 != null ? o.z1 : bx.z1;
    const Q = (a, z, d = 0) => ax ? P(a, fix + d, z) : P(fix + d, a, z), am = (a0 + a1) / 2, zm = (z0 + z1) / 2;
    if (Q(am, zm, out)[1] <= Q(am, zm)[1]) return;
    const p0 = Q(a0, z0), pa = Q(a1, z0), pz = Q(a0, z1), ex = pa[0] - p0[0], ey = pa[1] - p0[1];
    const Wd = Math.max(1, Math.round(Math.abs(ex))), Hd = Math.max(1, Math.round(Math.abs(pz[1] - p0[1]))), lit = ey * ex > 0, mk = (i, j) => auMask(i, j, Wd, Hd, o);
    for (let i = 0; i < Wd; i++) for (let j = 0; j < Hd; j++) { const ii = ex < 0 ? Wd - 1 - i : i, q = Q(a0 + (ii + .5) / Wd * (a1 - a0), z1 - (j + .5) / Hd * (z1 - z0)).map(Math.floor); auEmboss(x, q[0], q[1], mk, i, j, lit); }
    (o.knobs || []).forEach(([a, z]) => { const q = Q(a, z).map(Math.round); x.fillStyle = AU.o; x.fillRect(q[0] - 1, q[1] - 1, 3, 3); x.fillStyle = AU.l; x.fillRect(q[0] - 1, q[1] - 1, 2, 2); x.fillStyle = AU.h; x.fillRect(q[0] - 1, q[1] - 1, 1, 1); });
  }
  function auStar(x, bx, by) { x.fillStyle = AU.h; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q]) => x.fillRect(bx + p, by + q, 1, 1)); x.fillStyle = '#ffffff'; x.fillRect(bx, by, 1, 1); }   // 閃光：十字小星（白天也看得到）
  const BULBS = { bf3: new Set(['#fffbe8']), ws2: new Set(['#f8eab9']), xmas11: new Set(XL.concat(XLW)), qixi12: new Set(QSTAR), zhongqiu14: new Set(ZQLAMP), halloween11: new Set(HWLAMP) };
  function picFn(k, wU, hZ, c = 0) {
    const fz = 1.3, IH = hZ - 2 * fz;
    let G = null;   // 端午系列的掛飾：先畫在格子裡（gridPic），再一顆一顆拿
    return (du, dz, gx, nW) => {
      if (DW_PIC[k]) { if (!G) G = gridPic(nW, hZ, (g, w, h) => DW_PIC[k](g, w, h, c)); return G(gx, dz); }
      if (k === 'bf3') {   // 暴富系列的刮刮樂框（2026-12-17；肖像 bf4 在 FIXPIC，2026-12-18 起畫面也跟著牆斜）：金色雕花框三顆寬（外暗、中金、內亮，四個角一顆亮白、邊上每隔幾顆一顆亮點當雕花），裡面一圈一顆暗紅絨的襯邊
        const fw = 3, Lx = gx, Rx = nW - 1 - gx, Bz = dz, Tz = hZ - dz, ed = Math.min(Lx, Rx, Bz, Tz);   // 第八版（純金加劇）：框三顆寬——外一圈暗金、中間一圈浮雕（亮金、金、暗金三顆一組重複）、內一圈亮金；四個角一顆十字閃光（晚上會亮）
        if (ed < fw) { const lay = Math.floor(ed), hx = Math.min(Lx, Rx), hz = Math.min(Bz, Tz), cx2 = Math.floor(hx), cz2 = Math.floor(hz);
          if (cx2 === 1 && cz2 === 1) return '#fffbe8'; if ((cx2 === 0 || cx2 === 2) && cz2 === 1 || (cz2 === 0 || cz2 === 2) && cx2 === 1) return '#fff6d0';
          if (lay === 0) return '#7a5418'; if (lay === 2) return '#f6d77a'; const p = Math.floor(hz <= hx ? gx : dz) % 3; return p === 0 ? '#f6d77a' : p === 1 ? '#d4a83c' : '#a77f25'; }
        if (ed < fw + 1) return '#561622';
        const iw = nW - 2 * (fw + 1), ih = hZ - 2 * (fw + 1), ix = gx - (fw + 1), iz = Math.floor(hZ - (fw + 1) - dz);   // ix 從左、iz 從上數
        {   // 頭獎刮刮樂：27 樓彩券行那張紅票（#c0261d），上面一條金色店名帶，中間 3×2 格刮開的（米黃底、金幣），右下一格還沒刮（銀灰），下面一條金色的頭獎帶
          if (iz < 2) return iz === 0 ? '#ffd34d' : (ix % 3 === 1 ? '#c0261d' : '#ffd34d');
          if (iz >= ih - 3) return iz === ih - 3 ? '#c0261d' : (ix > 1 && ix < iw - 2 ? (ix % 2 ? '#ffd34d' : '#f59e0b') : '#c0261d');
          const cw2 = (iw - 2) / 3, chh = (ih - 6) / 2, cx2 = Math.floor((ix - 1) / cw2), cz2 = Math.floor((iz - 3) / chh), lx = (ix - 1) - cx2 * cw2, lz = (iz - 3) - cz2 * chh;
          if (ix < 1 || ix > iw - 2 || iz < 3 || cx2 > 2 || cz2 > 1 || lx > cw2 - 1 || lz > chh - 1) return '#c0261d';
          if (cx2 === 2 && cz2 === 1) return (ix + iz) % 3 ? '#a8a29e' : '#c9c4bf';
          const mx = cw2 / 2 - .5, mz = chh / 2 - .5; return Math.hypot(lx - mx, lz - mz) < 1.3 ? (lx - mx + lz - mz < 0 ? '#ffe680' : '#f59e0b') : '#fff4d6'; }
        return '#c0261d'; }
      if (k === 'cp2') {   // 舵輪壁鐘（2026-12-17 青江菜船長）：木頭舵輪（外圈兩顆寬、左上亮右下暗），八根把手從圓框往外突出（兩顆寬、頭圓一點）；八根輪輻接到中間的米白鐘面（深色細框、兩根深色指針：長針指 12、短針指 3）
        const wd = c === 1 ? ['#a8764a', '#6e4528', '#4a2e1a'] : ['#e0b887', '#b07f50', '#7a5230'], cx = (nW - 1) / 2, cz = hZ / 2, R0 = Math.min(nW, hZ) / 2 - 2.6, dx = gx - cx, dzz = dz - cz, r = Math.hypot(dx, dzz), an = Math.atan2(dzz, dx), lt = dx - dzz;
        const spoke = k2 => Math.abs(Math.sin(an - k2 * Math.PI / 4)) * r;
        let onH = false; for (let k2 = 0; k2 < 8; k2++) { const ca = Math.cos(an - k2 * Math.PI / 4); if (ca > 0 && spoke(k2) < 1.05 && r > R0 && r < R0 + 2.6) onH = true; }
        if (onH) return r > R0 + 1.8 ? wd[2] : lt < 0 ? wd[0] : wd[1];
        if (r > R0) return null;
        if (r > R0 - 2) return r > R0 - .9 ? wd[2] : lt < -1 ? wd[0] : wd[1];
        const RF = R0 * .52; if (r > RF + 1) { for (let k2 = 0; k2 < 8; k2++) if (Math.cos(an - k2 * Math.PI / 4) > 0 && spoke(k2) < .7) return lt < 0 ? wd[1] : wd[2]; return null; }
        if (r > RF) return '#4a3a2c';
        if (Math.abs(dx) < .6 && dzz > 0 && dzz < RF * .8) return '#2a2622'; if (Math.abs(dzz) < .6 && dx > 0 && dx < RF * .6) return '#2a2622';
        return lt < -1 ? '#fbf9f4' : '#efe8da'; }
      if (k === 'cp3') {   // 舷窗鏡（2026-12-17 青江菜船長）：圓的金屬框兩顆半寬（左上亮右下暗、最外一圈深色描邊），框上一圈八顆等距的鉚釘；鏡面上半淡天空、下半海（看起來是鏡子：一條左上到右下的斜白反光、一條細的）
        const cx = (nW - 1) / 2, cz = hZ / 2, rx = nW / 2, rz = hZ / 2, ex = (gx - cx) / rx, ez = (dz - cz) / rz, e = Math.hypot(ex, ez); if (e > 1) return null;
        const M = c === 1 ? ['#b8bec2', '#9aa1a6', '#6e757a'] : ['#f6e3a0', '#d4a83c', '#a77f25'], lt = ex - ez, an = Math.atan2(ez, ex);   // 銀款（審稿：跟鏡面一樣淡像冰塊）：框比鏡面深一階灰、鉚釘白色亮點
        if (e > .93) return sh(M[2], -.2);
        if (e > .62) { for (let k2 = 0; k2 < 8; k2++) { const a2 = k2 * Math.PI / 4; if (Math.hypot(ex - Math.cos(a2) * .78, ez - Math.sin(a2) * .78) < .1) return c === 1 ? '#ffffff' : sh(M[2], -.25); } return lt < -.45 ? M[0] : lt > .45 ? M[2] : M[1]; }
        if (e > .55) return '#5e6a70';
        const s0 = ex + ez; if (Math.abs(s0 + .2) < .16 || Math.abs(s0 + .72) < .06) return '#f4f8f9';
        return ez > .05 ? (ez > .32 ? '#d6ecf6' : '#c2e2f2') : ez > -.12 ? '#6fa8c8' : '#4f88ac'; }
      if (k === 'cp5') {   // 航海圖（2026-12-17 青江菜船長；第三版審稿）：泛黃羊皮紙（一顆寬的深邊、四個角缺一顆），下半淡藍的海加兩條淺波紋；左邊一座綠色小島（起點，外面一圈沙色）；一條深咖啡虛線（一顆寬、隔一顆一點）從小島拱成一條弧線到右邊的終點：一個 3×3 的朱色 ×，旁邊一塊 2×3 的灰色小樓
        const Lf = gx === 0, Rt = gx === nW - 1, Tp = dz > hZ - 1.2, Bt = dz < 1.2;
        if ((Lf || Rt) && (Tp || Bt)) return null; if (Lf || Rt || Tp || Bt) return '#a8875a';
        const iX = Math.round(nW * .18), xX = Math.round(nW * .78), base = hZ * .34, zi = Math.round(base);
        const di = Math.hypot(gx - iX, (dz - base) * 1.1); if (di < 1.6) return '#5f8a45'; if (di < 2.7) return '#e3cf98';
        const row = Math.round(dz - .5);
        if (Math.abs(gx - xX) <= 1 && Math.abs(row - zi) <= 1 && (gx - xX === row - zi || gx - xX === zi - row)) return '#b33a2f';
        if ((gx === xX + 3 || gx === xX + 4) && row >= zi - 1 && row <= zi + 1) return gx === xX + 4 ? '#8e9396' : '#b8bec2';
        if (gx > iX + 2 && gx < xX - 1 && gx % 2 === 0) { const t = (gx - iX) / (xX - iX), zr = base + Math.sin(t * Math.PI) * (hZ * .4); if (row === Math.round(zr - .5)) return '#5e3c22'; }
        if (dz < hZ * .56) { if ((row === Math.round(hZ * .14) && gx % 6 > 1 && gx % 6 < 4) || (row === Math.round(hZ * .44) && (gx + 3) % 7 > 1 && (gx + 3) % 7 < 4 && gx > iX + 3)) return '#a9cbd8'; return '#cfe2da'; }
        return '#e9d8b0'; }
      if (k === 'cd6') {   // 彩虹雲掛畫（2026-12-14 set3）：白框／木框（左上亮右下暗），藍天上下兩階，一道五色彩虹、兩頭各一朵白雲
        const fr = c === 1 ? ['#e0b887', '#c9a072', '#9a6a40'] : ['#ffffff', '#f3efe6', '#cfc8bb'];
        if (gx === 0 || dz > hZ - 1.2) return fr[0]; if (gx === nW - 1 || dz < 1.2) return fr[2];
        const cx = (nW - 1) / 2, bx = gx - cx, by = dz - 2.2, R = Math.hypot(bx / (nW * .4), by / (hZ * .62));
        if ([[cx - nW * .3, 3.4, 2.4], [cx + nW * .3, 3.4, 2.4], [cx - nW * .3 + 1.8, 4.8, 1.6], [cx + nW * .3 - 1.6, 4.8, 1.6]].some(([u, v, r]) => Math.hypot(gx - u, (dz - v) * 1.2) < r)) return dz > 4.6 ? '#ffffff' : '#eef3f6';
        if (R < 1 && R > .6 && by > 0) return ['#d8463a', '#f0a03a', '#f2d24c', '#7cbf6a', '#5f9ad8'][Math.min(4, Math.floor((1 - R) / .08))];
        return dz > hZ * .6 ? '#a8d4ec' : '#c8e6f4'; }
      if (k === 'pic8') {   // 浣熊大王翻越阿爾卑斯山（2026-12-15 set3 豪華）：兩顆寬的金框（左上亮、右下暗、四角一顆亮點）、裡面一圈暗金；畫：天空上灰藍下暖黃、遠處灰藍雪山，前面 ALPS 那張像素圖置中、最下面一條岩坡
        const row = Math.floor(hZ - dz), nR = Math.ceil(hZ);
        if (gx <= 1 || gx >= nW - 2 || row <= 1 || row >= nR - 2) { if ((gx <= 1 || gx >= nW - 2) && (row <= 1 || row >= nR - 2)) return '#f6e3a0'; return gx <= 1 || row <= 1 ? (gx === 0 || row === 0 ? '#e8c35a' : '#d4a83c') : (gx === nW - 1 || row === nR - 1 ? '#8a6a20' : '#a77f25'); }
        if (gx === 2 || gx === nW - 3 || row === 2 || row === nR - 3) return '#7a5a20';
        const iw = nW - 6, ih = nR - 6, px = gx - 3, py = row - 3, x0 = Math.round((iw - 30) / 2), y0 = ih - 20;
        const ax = px - x0, ay = py - y0, ch = ay >= 0 && ay < 20 && ax >= 0 && ax < 30 ? ALPS[ay][ax] : null; if (ch && ch !== '.') return ALPS_C[ch];
        if (ay >= 18) return '#6e5a48';
        const t = py / Math.max(1, ih), mt = ih * .62 - Math.abs(px - iw * .8) * .45; if (py > mt && py < ih) return py < mt + 1 ? '#c8d4e0' : '#7e8898';   // 雪山簡化成一條稜線（右後方；稜線的雪是淡灰藍，不跟白馬搶）
        return t < .35 ? '#6a7a98' : t < .62 ? '#8a96aa' : '#d8b880'; }   // 天空暗一點，白馬才跳得出來
      if (k === 'zs5') {   // 字畫橫幅（2026-12-14 set3 中式）：兩頭各一根木軸（上下一點金），淡青綾布裱邊（內緣一條暗線），米白宣紙；書法款兩個 7 × 7 的墨字「平太」（從右讀「太平」）、左下一顆 3 × 3 朱印；山水款兩層淡墨遠山、山腳一條白霧、水上一艘小船、右上一顆朱印
        const row = Math.floor(hZ - dz), nR = Math.ceil(hZ);
        if (gx === 0 || gx === nW - 1) return row <= 0 || row >= nR - 1 ? '#c9a24a' : (gx === 0 ? '#8a5a36' : '#6e4528');
        if (row <= 1 || row >= nR - 2 || gx <= 3 || gx >= nW - 4) return (row === 2 || row === nR - 3) && gx > 3 && gx < nW - 4 || (gx === 4 || gx === nW - 5) && row > 1 && row < nR - 2 ? '#8e9c88' : '#b9c4b0';
        if (gx === 3 || gx === nW - 4) return '#a6b29e';
        if (c === 1) { const u = (gx - 5) / (nW - 10), mtF = 4 + 3 * Math.sin(u * 5 + 1) + 2 * Math.sin(u * 11), mtN = 2.5 + 3.4 * Math.max(0, Math.sin(u * 3.2 - .4)) + Math.sin(u * 13) * .6, hz = dz - 1.6;
          if (gx >= nW - 9 && gx <= nW - 8 && row >= 3 && row <= 4) return '#b33a2f';
          if (Math.abs(gx - nW * .32) < 2.5 && row === nR - 5) return '#6e746c'; if (Math.abs(gx - nW * .32) < .6 && row === nR - 6) return '#8a8e86';
          if (hz < mtN) return hz > mtN - 1 ? '#5a5f58' : '#7a8078'; if (hz < 1.6) return '#ece8dc'; if (hz < mtF) return hz > mtF - 1 ? '#9aa094' : '#b8bcb4'; return '#f3ecd8'; }
        const x0 = Math.floor((nW - 35) / 2) + 1, r0 = Math.round((nR - 9) / 2), cr = row - r0;   /* 四個字 31 顆＋空一顆＋朱印 3 顆；字高 9 列（7 列的字上下置中） */
        for (let q = 0; q < 4; q++) { const cx0 = x0 + q * 8, g = ZS_CH[q], gr = cr - Math.floor((9 - g.length) / 2); if (gx >= cx0 && gx < cx0 + 7 && gr >= 0 && gr < g.length && g[gr][gx - cx0] === '#') return '#3d4246'; }
        if (gx >= x0 + 31 && gx <= x0 + 34 && row >= r0 + 5 && row <= r0 + 8) return '#b33a2f';   /* 落款的朱印 4 × 4：由左往右讀，蓋在最後一個字的右下（室內設計師、美術指導） */
        return '#f3ecd8'; }
      if (k === 'ws2') {   // 月見掛軸（2026-12-14 set3 和室；跟柒的掛軸 w3 分開：w3 是茶色綾布、金一文字、書法／山水）：靛藍綾布、銀一文字，木軸兩頭米白軸頭、頂上掛繩；月兔款：上面一輪淡黃滿月，下面芒草裡一隻白兔子抬頭看月亮（紅眼睛）；富士款：藍灰富士山頂一片白雪、山頂上掛一輪滿月（第三版起兩款都是深藍夜空）
        const cx = (nW - 1) / 2, ax = Math.abs(gx - cx), half = Math.floor(nW / 2) - 1, rowT = Math.floor(hZ - dz);
        if (dz > hZ - 1.4) return ax < 1 ? '#6e5a48' : null;
        if (dz > hZ - 2.6 || dz < 1.2) return ax <= half + 1 ? (ax > half ? '#efe6d2' : '#8a6a48') : null;
        if (ax > half) return null; if (ax > half - 1.2) return '#4f5e74';
        if (dz > hZ - 5.2 || dz < 4.2) return (dz > hZ - 5.6 && dz < hZ - 4.8) || (dz > 3.6 && dz < 4.2) ? '#c3c8c9' : '#5f7088';
        const pz = dz - 4.2, PH = hZ - 9.4, px = gx - cx;
        // 本紙只有約 7 顆寬（一格寬的掛軸），圖都畫在正中間這 7 顆裡
        // 第二版（美術指導建議：太陽像勾號、兔子只剩白點）：太陽改成 2 × 2 加四邊各一顆的小圓；兔耳朵 3 顆長；滿月正圓、晚上月亮中間淡淡亮（BULBS）
        // 第三版（妹妹：富士款沒有月亮、跟「月見」對不上；手機上太細看不出來）：兩款都是夜景——深藍夜空、淡黃滿月（兩款同一顆月亮），對比拉大；富士款的紅太陽換成掛在山頂上的滿月
        const sky = pz > PH * .6 ? '#45506e' : '#4e5a7a', mz = PH * .78, md = Math.hypot(px, pz - mz), moon = md < 2.8 ? (md > 2.1 ? '#e9d48a' : px + (pz - mz) > 1 ? '#f2dc96' : '#f8eab9') : null;
        if (c === 1) { if (moon) return moon;
          const peak = PH * .52, slope = Math.abs(px) * PH * .1; if (pz < peak - slope && pz > 0) return pz > peak - slope - 3.4 && pz > peak - 5 ? (px < 0 ? '#ffffff' : '#e6eaee') : px < 0 ? '#b4c2d4' : '#9cacc2';   // 第四版（美術指導）：山身亮一點、雪加寬 1 顆，三角形輪廓才出得來
          return pz < 1.6 ? '#5f6e88' : sky; }
        if (moon) return moon;
        const rab = ['.w.w.', '.w.w.', '.w.w.', '.www.', 'wwew.', 'wwwww'], rr = Math.round(PH * .4 - pz), rc = Math.round(px + 2);
        if (rr >= 0 && rr < 6 && rc >= 0 && rc < 5 && rab[rr][rc] !== '.') return rab[rr][rc] === 'e' ? '#c8432f' : rc + rr < 5 ? '#ffffff' : '#e0dace';
        if (pz < PH * .3) { for (const g0 of [-3, 3]) { const lean = Math.round(pz / (PH * .3) * (g0 < 0 ? -1 : 1)); if (Math.round(px) === g0 + lean - (g0 < 0 ? -1 : 1)) return pz > PH * .14 ? '#e0c890' : '#b8a070'; } }
        return pz < 1.2 ? '#5f6e88' : sky; }
      if (k === 'cny16') {   // 春聯（第二版）：兩條 3 顆寬的紅紙靠近一點、金邊、金點當字；橫批整條抬高在正中間、跟兩條上面留 2 顆空；其他透明
        const cx = (nW - 1) / 2, sw = 4, gap = Math.round(nW * .18), L0 = Math.round(cx - gap - sw), R0 = Math.round(cx + gap + 1), top = hZ - 7;
        const strip = (x0, zA, zB, horiz) => { const lx = gx - x0; if (lx < 0 || lx >= (horiz ? Math.round(nW * .44) : sw) || dz < zA || dz > zB) return null; const edge = lx === 0 || lx === (horiz ? Math.round(nW * .44) : sw) - 1 || dz < zA + .8 || dz > zB - .8; if (edge) return '#d4a83c';
          if (horiz) return lx % 3 === 1 && dz > zA + 1.4 && dz < zB - 1.4 ? '#f2c94c' : '#c8432f'; const zz = zB - dz; return lx === 1 && zz % 3.2 > 1 && zz % 3.2 < 2.4 ? '#f2c94c' : lx === 2 ? '#b33a2f' : '#c8432f'; };
        return strip(Math.round(cx - nW * .22), hZ - 4.6, hZ, true) || strip(L0, 1, top, false) || strip(R0, 1, top, false);
      }
      if (k === 'cny17') {   // 倒福（第二版：兩格寬，大一點）：紅色菱形斗方、金邊，中間一個倒過來的黑「福」（9 × 10 像素字）
        const cx = (nW - 1) / 2, cz = hZ / 2, d = Math.abs(gx - cx) / (nW / 2) + Math.abs(dz - cz) / (hZ / 2); if (d > 1) return null;
        if (d > .88) return '#d4a83c'; if (d > .82) return '#a8322a';
        const gx2 = Math.round(gx - cx + 4), gz2 = Math.round(cz + 4.5 - dz);   // FU9 第一列畫在最上面（FU9 本身就是倒過來的字；第三版審稿：原本畫成正的）
        if (gx2 >= 0 && gx2 < 9 && gz2 >= 0 && gz2 < 10 && FU9[gz2][gx2] === '#') return '#30353a';
        return '#c8432f';
      }
      if (k === 'cny18') {   // 鞭炮串（第二版：像蜈蚣）：上面一個中國結（紅菱形＋流蘇）、一條繩，一節一節紅色小圓筒左右交錯（金頭、亮邊），最下面幾顆爆開的火花；其他透明
        const cx = (nW - 1) / 2, bx = gx - cx, kz = hZ - 6;
        if (dz > kz) { const dd = Math.abs(bx) / 3.4 + Math.abs(dz - (kz + 3.2)) / 2.8; if (dd <= 1) return dd < .25 ? '#e8c35a' : dd > .72 ? '#8f2c24' : (Math.round(bx + dz) % 2 ? '#c8432f' : '#e05a4c'); if (Math.abs(Math.abs(bx) - 3) < .6 && dz < kz + 2 && dz > kz) return '#c8432f'; return null; }   // 第三版：中國結大一點（菱形、中間金、兩邊短流蘇）
        if (dz < 3) { const sp = [[-2, 2.2, '#f2c94c'], [1, 1.4, '#ffffff'], [3, 2.6, '#f2c94c'], [-1, .6, '#f08a2c'], [2, .2, '#f2c94c'], [-3, 1, '#ffffff']]; if (sp.some(([u, v]) => Math.abs(bx - u) < .6 && Math.abs(dz - v) < .5)) return sp.find(([u, v]) => Math.abs(bx - u) < .6 && Math.abs(dz - v) < .5)[2]; return null; }
        if (Math.abs(bx) < .6) return '#8a6a48';
        const row = Math.floor((kz - dz) / 2), side = row % 2 ? 1 : -1, fz = (kz - dz) % 2, ax = side * bx;
        if (ax > .5 && ax < 4.2 && fz < 1.5) return ax > 3.4 ? '#e8c35a' : fz < .6 ? '#e05a4c' : '#b33a2f';
        return null;
      }
      if (k === 'cny19') {   // 紅包吊飾：一條金繩垂一點弧，掛五個紅包（金色封口、一點金字、金邊）；其他透明
        const t = gx / nW, ropeZ = hZ - 1 - Math.sin(t * Math.PI) * 2.2;
        for (let n2 = 0; n2 < 5; n2++) { const ex = (n2 + .5) / 5 * nW, ez = hZ - 1 - Math.sin(((n2 + .5) / 5) * Math.PI) * 2.2 - .6; if (Math.abs(gx - ex) < 1.9 && dz < ez && dz > ez - 5.6) { if (dz > ez - 1.4 || Math.abs(gx - ex) > 1.4 || dz < ez - 5) return '#d4a83c'; return Math.abs(gx - ex) < .6 && dz > ez - 3.8 && dz < ez - 2.4 ? '#f2c94c' : gx - ex > .6 ? '#a8322a' : '#c8432f'; } }
        if (Math.abs(dz - ropeZ) < .5) return '#c9982f';
        return null;
      }
      if (k === 'xmas10') {   // 聖誕花圈：一圈松枝（三個綠、亮暗）、紅果子、下面一個大蝴蝶結（緞帶色），中間透明
        const cx = (nW - 1) / 2, cz = hZ / 2 + .6, ex = (gx - cx) / (nW / 2), ez = (dz - cz) / (hZ / 2 - .4), e = Math.hypot(ex, ez), rib = c === 1 ? ['#a77f25', '#d4a83c', '#f6e3a0'] : ['#8f2c24', '#c8432f', '#e05a4c'];
        if (dz < 4.2 && Math.abs(gx - cx) < 3.6) { const bx = gx - cx; if (dz > 2.2 && Math.abs(bx) < 3.6 && Math.abs(bx) > .6) return bx < 0 ? rib[2] : rib[1]; if (Math.abs(bx) < 1) return rib[0]; if (dz < 2.2 && Math.abs(bx) > .6 && Math.abs(bx) < 2.4) return rib[1]; }
        if (e > 1 || e < .5) return null;
        const h = hash(gx * 3 + 7, Math.round(dz * 2) + 11); if (h > .9 && e > .6 && e < .92) return '#d63a2c'; if (e > .93 && h > .45) return null;
        const lt = -ex + ez; return lt > .6 ? '#8ab86a' : lt > -.2 ? (h > .5 ? '#5e8a46' : '#6e9a53') : '#3f6a33';
      }
      if (k === 'xmas11') {   // 彩燈串：一條深綠電線垂成三段弧，每段四五顆燈泡（彩色／暖白），燈泡下緣暗一顆；其他透明
        const seg = nW / 3, sgx = gx % seg, t = sgx / seg, wireZ = hZ - 1.2 - Math.sin(t * Math.PI) * 4.2;
        const bulbs = c === 1 ? XLW : XL;
        for (let n2 = 0; n2 < 4; n2++) { const tb = (n2 + .5) / 4, bxc = tb * seg, bz = hZ - 1.2 - Math.sin(tb * Math.PI) * 4.2 - 1.6;
          if (Math.abs(sgx - bxc) < .9 && dz <= bz && dz > bz - 2.2) return dz < bz - 1.2 ? sh(bulbs[(Math.floor(gx / seg) * 4 + n2) % bulbs.length], -.2) : bulbs[(Math.floor(gx / seg) * 4 + n2) % bulbs.length]; }
        if (Math.abs(dz - wireZ) < .55) return '#3f5c42';
        return null;
      }
      if (k === 'xmas17') {   // 槲寄生（第二版：放大、白果子有亮點）：上面一個紅蝴蝶結、一條緞帶垂下來、一大束綠葉（兩兩成對）、四顆白果子；其他透明
        const cx = (nW - 1) / 2, bx = gx - cx;
        if (dz > hZ - 3.5 && Math.abs(bx) < 4) { if (Math.abs(bx) < .8) return '#8f2c24'; if (dz > hZ - 2.6) return bx < 0 ? '#e05a4c' : '#c8432f'; return Math.abs(bx) < 2.5 ? '#b33a2f' : null; }
        if (dz > hZ - 5.5 && Math.abs(bx) < .6) return '#b33a2f';
        const lz = hZ - 5.5; if (dz > lz || dz < .5) return null;
        const yy = lz - dz, br = [[-1.2, 4.5], [1.4, 5], [0, 6.6], [-2.4, 7.4]].find(([u, v]) => Math.hypot(bx - u, yy - v) < 1.1);
        if (br) return bx - br[0] < 0 && yy - br[1] < 0 ? '#ffffff' : '#ece6da';
        const L2 = [[-3, 2.4, 1.6], [3, 2.8, 1.6], [-3.8, 6.2, 1.8], [3.8, 6.6, 1.8], [0, 9.2, 1.8], [-2, 10, 1.4], [2, 10.2, 1.4]].find(([u, v, r]) => ((bx - u) / (r * 1.6)) ** 2 + ((yy - v) / r) ** 2 <= 1);
        if (L2) return bx < L2[0] - .5 ? '#8ab86a' : bx > L2[0] + 1 ? '#4f7a3e' : '#6e9a53'; if (Math.abs(bx) < .6 && yy < 9) return '#6e8a4a'; return null;
      }
      if (k === 'xmas20') {   // 降臨月曆（第二版，審稿：像書櫃、酒架）：深綠底板、木框、上緣一個紅蝴蝶結；4 × 6 個小門（米白紙門、右下一條門縫、中間一顆數字點），12 月幾號就開幾扇（開了的是暗洞＋一角金色糖果）
        const cx = (nW - 1) / 2;
        if (dz > hZ - 3.2) { const bx = gx - cx; if (Math.abs(bx) < .8) return '#8f2c24'; if (Math.abs(bx) < 3.4 && dz > hZ - 2.4) return bx < 0 ? '#e05a4c' : '#c8432f'; return null; }
        if (gx === 0 || gx === nW - 1 || dz < 1 || dz > hZ - 4.2) return gx === 0 || dz > hZ - 4.2 ? '#b5875a' : '#7a4a2a';
        const top = hZ - 4.2, cw = (nW - 2) / 6, ch = (top - 1) / 4, fx = (gx - 1) % cw, col = Math.floor((gx - 1) / cw), fz = (top - dz) % ch, row = Math.floor((top - dz) / ch);
        if (fx < .6 || fz < .6) return '#3f5c42';
        const n = row * 6 + col + 1, open = n <= advDay(), cc = ['#f3ead8', '#f6dcd4', '#e6efd8'][(row + col) % 3];
        if (open) { if (fx < 1.4) return '#f3ead8'; if (fz > ch * .45 && fx > cw * .4 && fx < cw - .9) return fz > ch * .7 ? '#c8432f' : '#e8c35a'; return '#6e4a30'; }   // 開了：左邊翻開的門片、裡面一個小禮物（第三版：原本像破洞）
        if (fx > cw - 1.1 || fz > ch - 1.1) return sh(cc, -.18);
        if (Math.abs(fx - cw * .45) < .6 && Math.abs(fz - ch * .42) < .6) return '#b33a2f';
        return cc;
      }
      if (k === 'gr1') {   // 拾・十階紀念框（2026-12-18；第三段審稿：原本一格一格像月曆）：金框兩圈、米白襯紙，上下兩條地平線，每條上面站五棟房子的剪影，帳篷開始、一棟比一棟大，最後一棟是絆・大宅（屋頂一面金色小旗）
        if (gx < 1 || gx >= nW - 1 || dz < 1 || dz > hZ - 1) return '#a8862e'; if (gx < 2 || gx >= nW - 2 || dz < 2 || dz > hZ - 2) return '#c9a24a';
        const PAPER = '#f3ead6', INK = '#5a4632', cx = gx - 2, iw = nW - 4, row = dz >= 9 ? 0 : 1, g0 = row === 0 ? 10 : 3;
        if (dz >= g0 - 1 && dz < g0) return '#8a7a5a';   // 地平線（上下兩條）
        const W = [[5, 3, 3, 4, 4], [4, 4, 5, 5, 5]][row], gap = 2, dzb = dz - g0;   // 第四段審稿：房子之間空兩顆（牆是兩顆一階）、帳篷五顆寬，數得出十棟
        let at = Math.floor((iw - W.reduce((a, b) => a + b, 0) - gap * 4) / 2), n = -1, fx = 0; for (let q = 0; q < 5; q++) { if (cx >= at && cx < at + W[q]) { n = row * 5 + q; fx = cx - at; } at += W[q] + gap; }
        if (n < 0 || dzb < 0) return PAPER;
        const w = W[n % 5], c = (w - 1) / 2, d = Math.abs(fx - c);
        if (n === 0) return dzb < 3.2 - d * 1.3 ? INK : PAPER;   // 帳篷：三角形
        const BH = [0, 2, 2, 3, 3, 3, 3, 4, 4, 4][n], RH = [0, 2, 2, 2, 3, 2, 3, 1, 1, 1][n];
        if (n === 9) { if (dzb < BH) return (dzb >= 2 && dzb < 3 && fx % 2 === 1 && fx < w - 1) ? '#e8dcc0' : INK; if (dzb < BH + 1 && d < 2.6) return INK; if (dzb < BH + 2.6 && fx === Math.floor(c)) return '#c9a24a'; return PAPER; }   // 絆・大宅：一排窗、正中山牆、頂上金色小旗
        if (n === 8 && fx < 2 && dzb < BH + 2) return INK;   // 有塔樓的那棟
        if (dzb < BH) return INK;
        return dzb < BH + RH - d * RH / (w / 2) ? INK : PAPER;
      }
      if (k === 'gu3') {   // 拾・請勿打擾門牌（2026-12-18）：牆上一顆金色小鉤、一條細繩，掛一張酒紅色圓角卡片，上面兩行白色小字（點點）；其他透明
        const cx = (nW - 1) / 2, bx = gx - cx;
        if (dz > hZ - 1.5) return Math.abs(bx) < 1 ? '#c9a24a' : null;
        if (dz > hZ - 4.5) return Math.abs(Math.abs(bx) - (hZ - 1.5 - dz) * .8) < .6 ? '#5e3c22' : null;
        if (dz < 1 || Math.abs(bx) > nW / 2 - .5 || ((dz < 1.8 || dz > hZ - 5.3) && Math.abs(bx) > nW / 2 - 1.5)) return null;
        if ((Math.abs(dz - hZ * .52) < .5 || Math.abs(dz - hZ * .32) < .5) && Math.abs(bx) < nW / 2 - 2 && (gx % 2 === 0 || Math.abs(dz - hZ * .52) < .5)) return '#f6efe0';
        return Math.abs(bx) > nW / 2 - 1.4 || dz < 1.8 ? '#5a2028' : '#7a2e38';
      }
      if (k === 'pt1') {   // 捌・電影海報框：黑框，海報是夕陽下的一棟高樓（27 樓），下面一條片名（黃色小字）
        const cx = (nW - 1) / 2;
        if (gx < 1 || gx >= nW - 1 || dz < 1 || dz > hZ - 1) return '#1e1c22';
        if (dz < 6) return (gx % 2 === 1 && dz > 2.5 && dz < 4.5 && gx > 1 && gx < nW - 2) ? '#f0c24a' : '#231d30';
        const dx = gx - cx + 1, dy = dz - hZ * .62; if (dx * dx + dy * dy * 1.3 < 10) return '#f08a4a';
        if (gx >= cx + 1 && gx <= cx + 2 && dz < hZ * .66) return dz % 3 === 0 && gx === cx + 1 ? '#f6d27a' : '#1e1c22';
        return dz > hZ * .45 ? (dz > hZ * .75 ? '#3f3a63' : '#a95a63') : '#2f5f86';
      }
      if (k === 'gl1') {   // 捌・酒杯吊架：一條木頭吊架，底下倒掛一排高腳杯（第③段審稿：最上面一顆橫的杯座、杯身下緣一顆白亮點，才不像冰柱）
        if (dz > hZ - 3) return dz > hZ - 1 ? '#5e3c22' : '#8a5a36';
        const m = gx % 3; if (gx < 1 || gx > nW - 2) return null;
        if (dz > hZ - 4) return '#c3c8c9';   // 杯座（橫的）
        if (dz > hZ - 7) return m === 1 ? '#c3c8c9' : null;   // 杯腳
        if (dz > 2 && dz <= hZ - 7) return m === 1 ? '#eef6f8' : '#bcd6dc';   // 杯身
        if (dz > 1 && dz <= 2) return m === 1 ? '#ffffff' : '#d6eaee';   // 杯口（倒掛，在下面）一顆白亮點
        return null;
      }
      if (k === 'w3') {   // 掛軸（2026-12-10 柒）：上下兩根細木軸（兩頭露出黑軸頭）、表裝（茶色綾布邊、上下一條細的一文字）、中間米白的本紙：書法款四個直排的墨字，山水款淡墨遠山＋近樹；頂上一條掛繩
        const cx = (nW - 1) / 2, ax = Math.abs(gx - cx), half = Math.floor(nW / 2) - 1;
        if (dz > hZ - 1.4) return ax < 1 ? '#5a4030' : null;   // 掛繩
        if (dz > hZ - 2.6 || dz < 1.2) return ax <= half + 1 ? (ax > half ? '#2a2622' : '#6e4528') : null;   // 上下軸、軸頭
        if (ax > half) return null; if (ax > half - 1.2) return '#8a6a48';   // 兩邊的綾布邊
        if (dz > hZ - 5.2 || dz < 4.2) return (dz > hZ - 5.6 && dz < hZ - 4.8) || (dz > 3.6 && dz < 4.2) ? '#c9a24a' : '#7c5a3a';   // 上下的天地、一文字（金）
        if (c === 1) { const v = (dz - 4.2) / (hZ - 9.4), u = (gx - (cx - half + 1.2)) / (2 * half - 2.4); const mt = .55 + .18 * Math.sin(u * 6) - .1 * Math.cos(u * 11); if (v < mt && v > mt - .08) return '#6a6e66'; if (v < mt - .08 && v > .2) return '#9a9e94'; if (v < .2 && Math.abs(u - .3) < .08 && v > .05) return '#3d4a36'; return '#ece6d4'; }
        const rowZ = hZ - 6.5, chars = 4; for (let q = 0; q < chars; q++) { const zc = rowZ - q * ((hZ - 11) / chars); if (Math.abs(dz - zc) < 1.4 && ax < 1.2) { const pat = (Math.round(dz * 2) + Math.round(gx) * 3 + q) % 4; return pat === 0 ? '#ece6d4' : '#2a2622'; } }
        return '#ece6d4'; }
      if (roundPic(k)) {   // 2026-12-03 審稿：掛鐘像牛頭（框外的長方形影子露出四個角）→ 影子另外照圓畫；框三階（左上亮、右下暗）
        const cx = (nW - 1) / 2, cz = hZ / 2, rx = nW / 2, rz = hZ / 2, ex = (gx - cx) / rx, ez = (dz - cz) / rz, e = ex * ex + ez * ez; if (e > 1) return null;
        const R = (RIM[k] || RIM.pic3)[c] || RIM[k][0], lt = ex - ez;
        if (e > .86) return sh(R[0], -.15);   // 最外一圈深色描邊（第二輪：白框在米白底上看不見）
        if (k === 'pic3') {   // 掛鐘：框兩顆、米白鐘面、12 3 6 9 四個刻度、長針指 12、短針指 4、中間一顆深色
          if (e > .5) return e > .82 && lt > .3 ? R[0] : lt < -.4 ? R[2] : lt > .5 ? R[0] : R[1];
          const ax = Math.abs(gx - cx), az = Math.abs(dz - cz);
          if (e > .26 && (ax < .6 || az < .55)) return '#5e5a55';
          if (ax < .6 && dz > cz && dz < cz + rz * .55) return '#3d4246';
          if (gx > cx && gx < cx + rx * .45 && dz < cz + .6 && dz > cz - (gx - cx) * .5 - .6) return '#3d4246';
          return lt < -.2 ? '#fbf9f4' : '#f1ece2'; }
        // 圓鏡：框分三階、內緣一圈暗、鏡面偏銀灰（跟窗戶的藍分開），一條左上到右下的斜反光兩顆寬＋一條細的
        if (e > .7) return lt < -.35 ? R[2] : lt > .45 ? R[0] : R[1];
        if (e > .58) return '#8e9a9e';
        const s0 = ex + ez; return Math.abs(s0 + .25) < .2 || Math.abs(s0 + .78) < .07 ? '#f4f8f9' : ez > .25 ? '#d2dcdf' : '#bccbcf';
      }
      const Lf = gx === 0, Rt = gx === nW - 1, Tp = dz > hZ - fz, Bt = dz < fz;   // 框：左右各一顆、上下約一顆多（第二輪：右框有時取不到樣）
      if (Lf || Rt || Tp || Bt) { if (k === 'pic2' && (Lf || Rt) && (Tp || Bt)) return '#f6e3a0'; return (Lf || Tp) && !(Rt || Bt) ? '#e8c35a' : (Rt || Bt) && !(Lf || Tp) ? '#a77f25' : '#d4a83c'; }
      const IW = nW - 2, px = gx - .5, row = Math.floor(hZ - fz - dz), u = px / IW, v = (hZ - fz - dz) / IH;
      if (k === 'pic1') {
        if (gx === 1 || row === 0) return '#8a9aa6';   // 框的內緣一顆暗（畫凹進去）
        const py = v * IH, sx = IW * .76, sy = IH * .26; if (Math.hypot(px - sx, (py - sy) * 1.6) < IH * .2) return px - sx + py - sy < -1 ? '#fbe3a6' : '#f6cd72';
        const far = .56 - .32 * Math.max(0, 1 - Math.abs(u - .3) / .28) - .2 * Math.max(0, 1 - Math.abs(u - .6) / .2), near = .72 - .06 * Math.sin(u * 7 + 1.2);
        if (v > .88) return '#6e9a53'; if (v > near) return v < near + .08 ? '#97bb72' : '#7da35e';
        if (v > far && v < far + .07 && far < .32) return '#f1f4f6';
        if (v > far) { const pk = Math.abs(u - .3) < .28 ? .3 : .6; return u < pk ? '#a9bccb' : '#8299ac'; }
        return v < .22 ? '#9cc9df' : v < .42 ? '#b3d7e6' : '#cbe5ee';
      }
      // 浣熊大王：一顆一欄、從框裡第一顆開始；畫底提亮到下限以上
      const c2 = gx - 1 - Math.max(0, Math.floor((nW - 10) / 2)), ch = c2 >= 0 && c2 < 8 && row >= 0 ? (RAC[row] || '')[c2] : null; if (ch && ch !== '.') return RACC[ch];
      return row === 0 ? '#4a4466' : '#55486a';
    };
  }
  // 圓地毯（屋內和商店小圖共用；後 20 件審稿：小圖原本只是三顆素色橢圓）
  function discDraw(x, P, p) {
    const pts = [], cx = (p.u0 + p.u1) / 2, cy = (p.v0 + p.v1) / 2, rr = (p.u1 - p.u0) / 2, [ca, cc] = P(cx, cy, .6);
    for (let k2 = 0; k2 < 32; k2++) { const th = k2 / 32 * Math.PI * 2; pts.push(P(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, .6)); }
    const ring = f => pts.map(([a, c]) => [ca + (a - ca) * f, cc + (c - cc) * f]);
    [[1, '#e9dcc3'], [.92, p.col], [.8, sh(p.col, .35)], [.74, p.col], [.55, sh(p.col, -.15)], [.38, sh(p.col, .3)], [.26, p.col]].forEach(([f, col]) => poly(x, ring(f), col));
    return ring(1);
  }

  // 一件家具的「零件」：盒子、貼在某一面的方塊、自己畫的東西、燈
  // ===== 2026-12-04 一般家具擴充（第 1 批：浴室、寵物、老家）的手畫零件 =====
  // 在暫存小畫布上畫一組東西，畫完外面描一圈 1 顆的外框再貼回去（白瓷、淺色木頭放在淺色地板上才分得出來；跟 boxesO 同一招，但裡面可以畫任何東西）
  // outS：用畫面座標的範圍（X0, Y0, 寬, 高），draw(g, ox, oy) 在暫存畫布上畫（ox、oy 是要減掉的偏移）；outP：用家具自己座標的範圍 bb = [u0, v0, u1, v1, z0, z1]，draw(g, Q) 的 Q 跟 P 一樣只是平移過
  let OL_TMP = null;
  function outS(x, X0, Y0, W, H, oc, draw) {
    X0 = Math.floor(X0); Y0 = Math.floor(Y0); W = Math.ceil(W); H = Math.ceil(H);
    if (!OL_TMP) OL_TMP = document.createElement('canvas'); OL_TMP.width = W; OL_TMP.height = H; const g = OL_TMP.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    const holes = draw(g, X0, Y0);   // draw 可以回一組「i,j」（暫存畫布座標）：那幾顆是故意挖空的洞（紅椅的拱洞），不描外框
    const d = g.getImageData(0, 0, W, H).data, A = (i, j) => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 60;
    if (oc) { x.fillStyle = oc; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!A(i, j) && !(holes && holes.has(i + ',' + j)) && (A(i - 1, j) || A(i + 1, j) || A(i, j - 1) || A(i, j + 1))) x.fillRect(X0 + i, Y0 + j, 1, 1); }
    x.drawImage(OL_TMP, X0, Y0);
  }
  function outP(x, P, bb, oc, draw, pad = 8) {
    const pts = []; [bb[0], bb[2]].forEach(u => [bb[1], bb[3]].forEach(v => [bb[4], bb[5]].forEach(z => pts.push(P(u, v, z)))));
    const X0 = Math.floor(Math.min(...pts.map(p => p[0]))) - pad, Y0 = Math.floor(Math.min(...pts.map(p => p[1]))) - pad, X1 = Math.ceil(Math.max(...pts.map(p => p[0]))) + pad, Y1 = Math.ceil(Math.max(...pts.map(p => p[1]))) + pad;
    outS(x, X0, Y0, X1 - X0, Y1 - Y0, oc, g => draw(g, (u, v, z) => { const p = P(u, v, z); return [p[0] - X0, p[1] - Y0]; }));
  }
  // 點選範圍：自己座標的盒子投影到畫面上的外接方框（自己畫的零件用，原本的預設只有中間 16 顆寬）
  const hitR = (u0, v0, u1, v1, z1) => P => { const pts = []; [u0, u1].forEach(u => [v0, v1].forEach(v => [0, z1].forEach(z => pts.push(P(u, v, z))))); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); return [[a, c], [b, c], [b, d], [a, d]]; };
  // 自己座標的一圈（橢圓或圓角方，sq 越大越方），跟著家具轉方向
  function ring(P, cu, cv, ru, rv, z, sq = 2, n = 36) { const out = []; for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); out.push(P(cu + Math.sign(c) * Math.abs(c) ** (2 / sq) * ru, cv + Math.sign(s) * Math.abs(s) ** (2 / sq) * rv, z)); } return out; }
  const clipPts = (x, pts) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip(); };
  // 擠出來的一塊（浴缸、馬桶座）：一層一層疊上去（側面），右邊三成暗、左邊一條亮；o.taper(0～1 的高度) 半徑乘多少；回傳頂面那一圈
  function ext(x, P, cu, cv, ru, rv, z0, z1, col, o = {}) {
    const sq = o.sq || 2, tp = z => o.taper ? o.taper((z - z0) / Math.max(1e-6, z1 - z0)) : 1, R = z => ring(P, cu, cv, ru * tp(z), rv * tp(z), z, sq);
    for (let z = z0; z < z1; z += 1) { const pts = R(z), xs = pts.map(p => p[0]), mn = Math.min(...xs), w = Math.max(...xs) - mn;
      poly(x, pts, col);
      x.save(); x.beginPath(); x.rect(mn + w * .64, -9999, 99999, 99999); x.clip(); poly(x, pts, sh(col, o.dk || -.16)); x.restore();
      x.save(); x.beginPath(); x.rect(mn + w * .12, -9999, Math.max(1, w * .1), 99999); x.clip(); poly(x, pts, sh(col, .2)); x.restore(); }
    const top = R(z1); poly(x, top, o.top || sh(col, .14)); return top;
  }
  // 貼在一面「牆」上的圓（自己座標 v 固定的那一面，例如洗手台的圓鏡、立起來的馬桶蓋）：中心 (u, v, zc)，畫面上半寬 rH、半高 rZ；跟著那一面斜
  // fn(ex, ez, e, front) 回顏色（ex、ez 是 -1～1，e 是距離平方；front：那一面朝鏡頭）
  function wallDisc(x, P, u, v, zc, rH, rZ, fn) {
    const c = P(u, v, zc), c1 = P(u + 1, v, zc), sl = (c1[1] - c[1]) / (c1[0] - c[0]), front = P(u, v + 1, zc)[1] > c[1], cx = Math.round(c[0]), cy = Math.round(c[1]);
    for (let dx = -Math.ceil(rH); dx <= Math.ceil(rH); dx++) { const ex = dx / rH, base = cy + Math.round(Math.floor(dx / 2) * 2 * sl);
      for (let dz = -Math.ceil(rZ); dz <= Math.ceil(rZ); dz++) { const ez = dz / rZ, e = ex * ex + ez * ez; if (e > 1) continue; const col = fn(ex, ez, e, front); if (col) { x.fillStyle = col; x.fillRect(cx + dx, base - dz, 1, 1); } } }
  }
  // 直立的圓桶（畫面上的橢圓柱，只給不轉方向的家具用）：pal 左亮中右暗；col(t, xx) 可以換一欄的顏色
  function tube(x, a, by, rx, ry, h, pal, col) {
    for (let xx = -Math.floor(rx); xx <= Math.floor(rx); xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / (rx + .5)) ** 2)), y0 = Math.round(by - h + ry * k), y1 = Math.round(by + ry * k), t = xx / rx;
      x.fillStyle = (col && col(t, xx)) || (t < -.45 ? pal[0] : t > .5 ? pal[2] : pal[1]); x.fillRect(a + xx, y0, 1, y1 - y0 + 1); }
  }
  // 圓桶身上一圈（箍、色帶）：離桶底 hz 顆、厚 n 顆
  function band(x, a, by, rx, ry, hz, n, pal) { for (let xx = -Math.floor(rx); xx <= Math.floor(rx); xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / (rx + .5)) ** 2)), t = xx / rx; x.fillStyle = t < -.45 ? pal[0] : t > .5 ? pal[2] : pal[1]; x.fillRect(a + xx, Math.round(by + ry * k - hz - n + 1), 1, n); } }
  // 實心橢圓（不加明暗）
  function fe(x, cx, cy, rx, ry, col) { x.fillStyle = col; for (let yy = -Math.ceil(ry); yy <= Math.ceil(ry); yy++) for (let xx = -Math.ceil(rx); xx <= Math.ceil(rx); xx++) if ((xx / rx) ** 2 + (yy / ry) ** 2 <= 1) x.fillRect(Math.round(cx + xx), Math.round(cy + yy), 1, 1); }
  // 金色貓腳（浴缸的腳）：一小截腳踝、往外張的爪子、左上一顆亮
  function claw(x, a, by) { x.fillStyle = '#b8892e'; x.fillRect(a - 2, by - 1, 5, 1); x.fillStyle = '#d4a83c'; x.fillRect(a - 1, by - 4, 2, 3); x.fillRect(a - 2, by - 2, 4, 1); x.fillStyle = '#f2d27a'; x.fillRect(a - 1, by - 4, 1, 2); x.fillStyle = '#8a6420'; x.fillRect(a - 1, by - 1, 1, 1); x.fillRect(a + 1, by - 1, 1, 1); }
  // 店貓（橘色虎斑、額頭 M 字紋、閉著眼睛睡覺、白嘴邊、尾巴垂下來）：趴著，頭在左邊；描一圈深咖啡外框
  function shopCat(x, a, by) {
    bufO(x, a, by, put => {
      for (let yy = -4; yy <= 0; yy++) for (let xx = -2; xx <= 7; xx++) { const e = ((xx - 2.5) / 5.2) ** 2 + ((yy + 2) / 2.7) ** 2; if (e > 1) continue; put(xx, yy, yy > -1 ? '#c87a32' : (xx % 2 === 0 && yy < -1 && xx > 0) ? '#b8682a' : xx + yy < 0 ? '#f0a85a' : '#e0903a'); }
      for (let yy = -7; yy <= -1; yy++) for (let xx = -6; xx <= 0; xx++) { const e = ((xx + 3) / 3.4) ** 2 + ((yy + 4) / 3) ** 2; if (e > 1) continue; put(xx, yy, xx + yy < -9 ? '#f0a85a' : '#e0903a'); }
      [[-6, -7], [-6, -8], [-5, -7], [-1, -7], [-1, -8], [-2, -7]].forEach(([u, v]) => put(u, v, '#e0903a')); put(-6, -8, '#c87a32'); put(-1, -8, '#c87a32'); put(-5, -7, '#f0b8a0'); put(-2, -7, '#f0b8a0');
      put(-3, -6, '#b8682a'); put(-4, -7, '#b8682a'); put(-2, -6, '#b8682a');   // 額頭 M 字紋
      put(-5, -4, '#6e4528'); put(-4, -4, '#6e4528'); put(-2, -4, '#6e4528'); put(-1, -4, '#6e4528');   // 閉著的眼睛（一條線）
      put(-3, -3, '#e88a9a'); [-5, -4, -3, -2, -1].forEach(u => put(u, -2, '#f6efe4')); put(-4, -1, '#f6efe4'); put(-3, -1, '#f6efe4'); put(-2, -1, '#f6efe4');
      [[7, -1], [8, -1], [8, 0], [8, 1], [8, 2], [9, 3]].forEach(([u, v], i) => put(u, v, i % 2 ? '#b8682a' : '#e0903a'));   // 尾巴垂下來
    }, '#7a4a2a');
  }
  // ===== 2026-12-04 一般家具擴充・第 2 批（娛樂、電視）的手畫零件 =====
  // 小茱莉鴨（夾娃娃機的獎品，第二版）：3×3 圓身體、左邊 1 顆橘嘴、1 顆深色眼睛，嘴一律朝左前；dim 是後排（暗一階、只畫上半身）
  function jduck(x, a, by, body, dim) { const bd = dim ? sh(body, -.12) : body, sd = sh(bd, -.12);
    [['.bbs', 0], ['okbs', 1], ['.bbs', 2]].forEach(([row, j]) => { if (dim && j === 2) return; [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'o' ? '#f0a03a' : ch === 'k' ? '#2c2c2c' : ch === 's' ? sd : bd; x.fillRect(a - 2 + i, by - 3 + j, 1, 1); }); }); }
  // 全息的茱莉鴨（第三版，審稿：像雪人、小機器人）：側臉朝左——頭往嘴那側偏、一顆眼睛、頭側 3×2 扁嘴（比外框更亮），頭和身體之間收細當脖子；身體是橫的橢圓、右邊一個往上翹的尖尾巴、中間一條亮線是翅膀；頭頂一撮彎的呆毛
  // 外輪廓亮青藍實線、裡面淡藍、隔一列淡一點（掃描線），最下面兩列斷斷續續像訊號不穩
  function holoDuck(x, a, by, bright) {
    const inH = (u, v) => ((u + 2) / 4.6) ** 2 + ((v + 16) / 4.4) ** 2 <= 1, inB = (u, v) => ((u - 1) / 8) ** 2 + ((v + 5.6) / 5.6) ** 2 <= 1, inN = (u, v) => v >= -12 && v <= -11 && u >= -4 && u <= 0;
    const inT = (u, v) => (u === 9 && v >= -9 && v <= -6) || (u === 10 && v >= -10 && v <= -8) || (u === 11 && v === -11);
    const inS = (u, v) => inH(u, v) || inB(u, v) || inN(u, v) || inT(u, v), isBk = (u, v) => u >= -9 && u <= -7 && v >= -16 && v <= -15;
    const ln = bright ? '#b8f4ff' : '#4ab8f0', fill = bright ? '#8cdcff' : '#7cc4f0', bk = bright ? '#eafeff' : '#a8ecff', al = bright ? .95 : .85;
    x.save();
    for (let v = -23; v <= 0; v++) for (let u = -10; u <= 12; u++) {
      if (isBk(u, v)) { x.globalAlpha = al; x.fillStyle = bk; x.fillRect(a + u, by + v, 1, 1); continue; }
      if (!inS(u, v)) continue; if (v >= -1 && (u + v * 3 + 40) % 3 === 0) continue; if (v === 0 && (u + 40) % 2) continue;
      const edge = !inS(u - 1, v) && !isBk(u - 1, v) || !inS(u + 1, v) || !inS(u, v - 1) || !inS(u, v + 1);
      x.globalAlpha = al * (edge ? 1 : (v % 2 ? .32 : .6)); x.fillStyle = edge ? ln : fill; x.fillRect(a + u, by + v, 1, 1); }
    x.globalAlpha = al; x.fillStyle = ln; [[-5, -17], [-4, -17], [-2, -6], [-1, -5], [0, -5], [1, -5], [2, -5], [3, -6], [4, -7]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1));   // 眼皮、翅膀的弧線
    x.fillStyle = bright ? '#2a6ac8' : '#1f58a8'; x.fillRect(a - 4, by - 16, 1, 1);
    x.fillStyle = ln; x.fillRect(a - 2, by - 21, 1, 1); x.fillRect(a - 1, by - 22, 1, 1); x.fillRect(a, by - 22, 1, 1);
    x.restore(); }
  function build(k, c, night, rot = 0, wall = true, join = null) {   // join：木樁燈串跟旁邊那組接起來（X.strJoin）；不要叫 ext（會蓋掉畫圓柱的 ext()，2026-12-10 修）   // rot：擺的方向（2026-12-04：狗屋的碗要放在看得到的那一側；小圖是 0）；wall：背後有沒有牆（可以不貼牆的家具，2026-12-04；咖啡吧檯牆上的層板才不會浮在半空）
    const f = X.FURN[k], C = colorsOf(k, c), parts = [], lights = [];
    // 木頭色（淺木、胡桃木、原色）的大盒子畫幾條淡木紋（2026-11-27 審稿：全部平塗放在木地板上像塑膠積木）；白、黑是漆的，不畫
    const woody = !!{ 淺木: 1, 胡桃木: 1, 原色: 1 }[C.a];
    const B = (u0, v0, u1, v1, z0, z1, col, o = {}) => { const p = Object.assign({ t: 'box', u0, v0, u1, v1, z0, z1, col }, o); if (p.grain == null) p.grain = woody && col === C.wood; parts.push(p); return p; };
    const D = (box, face, a0, a1, z0, z1, col) => { (box.dec = box.dec || []).push({ face, a0, a1, z0, z1, col }); };   // 貼在 box 的某一面：a 沿那一面的寬（+v、-v 是 u；+u、-u 是 v）
    const T = (box, u0, v0, u1, v1, col) => { (box.top = box.top || []).push({ u0, v0, u1, v1, col }); };                // 貼在 box 的頂面
    const FN = (u, v, z, h, draw) => { parts.push({ t: 'fn', u0: u - .05, v0: v - .05, u1: u + .05, v1: v + .05, z0: z, z1: z + h, u, v, z, draw }); };
    const L = (u, v, z, kind, flz) => lights.push({ u, v, z, kind, flz });   // flz（2026-12-15）：地上那團光改照在這個高度（桌上的燭台照桌面，不照桌子底下的地板）
    const FNP = (pts, col, u, v, z = 0, h = 1) => FN(u, v, z, h, (x, a, b2, nt2, P) => poly(x, pts.map(([pu, pv, pz]) => P(pu, pv, pz)), col));   // 2026-12-09：斜的面（躺椅椅背、傘面、泳圈）用多邊形畫，跟著轉方向
    const legs = (u0, v0, u1, v1, h, col, t = .1) => [[u0, v0], [u1 - t, v0], [u0, v1 - t], [u1 - t, v1 - t]].forEach(([a, b]) => B(a, b, a + t, b + t, 0, h, col));
    // 靠背椅（2026-11-27 審稿：椅背太高又是實心板，把餐桌圍成箱子）：椅背到 18 顆，兩根直柱＋上下兩條橫條，中間空的
    let gid = 0;
    // 盆（後 20 件審稿：原本是一個方塊）：上寬下窄三段、盆緣亮一點、上面露一點土；tub 是木桶（兩條暗的箍）
    const pot = (u, v, r, h, col, tub, zb = 0) => {
      if (zb) { const lo = B(u - r * .72, v - r * .72, u + r * .72, v + r * .72, zb, zb + Math.round(h * .55), sh(col, -.05)); B(u - r * .86, v - r * .86, u + r * .86, v + r * .86, zb + Math.round(h * .55), zb + h - 1, col); const rim = B(u - r, v - r, u + r, v + r, zb + h - 1, zb + h, sh(col, .2)); T(rim, u - r * .78, v - r * .78, u + r * .78, v + r * .78, '#6e4a30'); return; }
      if (tub) {   // 木桶（第二輪：上寬下尖的陀螺形、放在木地板上看不見）：直筒、兩圈灰色鐵箍、比地板深兩階
        const t = B(u - r, v - r, u + r, v + r, 0, h, col); [1, h - 3].forEach(z0 => [['+v', u], ['+u', v]].forEach(([fc, m]) => { D(t, fc, m - r, m + r, z0, z0 + 1, '#8e8a84'); D(t, fc, m - r, m + r, z0 + 1, z0 + 2, '#c3c8c9'); }));   // 鐵箍（第三輪：一格灰一格咖啡像斑點）：整顆高的連續兩條，上面一條亮
        T(t, u - r * .8, v - r * .8, u + r * .8, v + r * .8, '#5e3c22'); return; }
      const lo = B(u - r * .72, v - r * .72, u + r * .72, v + r * .72, 0, Math.round(h * .55), sh(col, -.05)); D(lo, '+v', u - r, u + r, 0, 1, sh(col, -.3));
      B(u - r * .86, v - r * .86, u + r * .86, v + r * .86, Math.round(h * .55), h - 1, col);
      const rim = B(u - r, v - r, u + r, v + r, h - 1, h, sh(col, .2)); T(rim, u - r * .78, v - r * .78, u + r * .78, v + r * .78, '#6e4a30'); };
    // 螢幕（晚上整片發光，畫完家具後再亮一層；後 20 件審稿：原本螢幕中間一顆圓亮點像燈泡）
    const DG = (box, ...a) => { D(box, ...a); box.dec[box.dec.length - 1].glow = true; };
    const DGW = (box, ...a) => { D(box, ...a); box.dec[box.dec.length - 1].glow = 'warm'; };
    const chair = (u, v, face, wd, fb, o2) => { const st0 = parts.length, ob = Object.assign({ grain: false }, o2 || {});   // o2：白色款右側面暗一點（{ dk }，2026-12-17）
      legs(u + .1, v + .1, u + .9, v + .9, 8, sh(wd, -.25), .08);
      B(u + .08, v + .08, u + .92, v + .92, 8, 10, wd, ob);
      const ax = face === '+v' || face === '-v', bk = { '+v': v + .08, '-v': v + .78, '+u': u + .08, '-u': u + .78 }[face], lo = ax ? u : v;
      const bar = (i0, i1, z0, z1, d0, d1) => ax ? B(i0, bk + d0, i1, bk + d1, z0, z1, wd, ob) : B(bk + d0, i0, bk + d1, i1, z0, z1, wd, ob);
      bar(lo + .08, lo + .2, 10, 18, 0, .14); bar(lo + .8, lo + .92, 10, 18, 0, .14); bar(lo + .2, lo + .8, 16, 18, .01, .13); bar(lo + .2, lo + .8, 12.5, 13.5, .02, .12);
      if (fb) B(u + .18, v + .18, u + .82, v + .82, 10, 11.5, fb);
      gid++; parts.slice(st0).forEach(p => { p.grp = gid; });
    };
    // 一排書（2026-11-27 審稿：書高一倍像彩色長條）：顏色降一點飽和、高低不一、偶爾一格空位或一疊橫躺的書
    const book = (box, face, a0, a1, z0, z1, row = 0) => { const cols = ['#a8473c', '#45557a', '#c9a54e', '#7d9a8c', '#e9e1cf', '#6e4a30', '#8c7299']; let a = a0, n = 0;
      while (a < a1 - .05) { const h = hash(n + row * 17, k.length + row * 3), cc = cols[Math.floor(hash(n * 3 + row, (a * 10 | 0) + row) * cols.length)];
        if (h > .9 && a < a1 - .4) { a += .26; n++; continue; }
        if (h > .8 && a < a1 - .45) { for (let s2 = 0; s2 < 3; s2++) D(box, face, a + .02 * s2, a + .32 - .04 * s2, z0 + s2 * 1.1, z0 + s2 * 1.1 + 1, cols[(n + s2 * 2) % cols.length]); a += .38; n++; continue; }
        const w = .08 + hash(n, k.length + row) * .08, bh = z1 - z0 - hash(k.length + row, n) * 2.2; D(box, face, a, Math.min(a1, a + w), z0, z0 + bh, cc); a += w + .02; n++; } };
    const W = f.w, H = f.h;
    // ===== 屏風（2026-12-07）共用 =====
    const DGG = (box, ...a) => { D(box, ...a); box.dec[box.dec.length - 1].glow = 'gold'; };    // 金箔：晚上斜的亮帶反光（離燈近的那扇）
    const DGG2 = (box, ...a) => { D(box, ...a); box.dec[box.dec.length - 1].glow = 'gold2'; };  // 金箔：其他扇淡一點
    // 暴富系列（第八版）：閃光是十字小星，白天也畫；晚上在亮光層再亮一次（不跟夜色一起變暗）。畫在整件最上面（腳印跟整件一樣大、高度在所有零件上面，前後順序才不會被蓋掉）；點可以多兩個數字：畫面上再偏幾顆
    const sparkle = pts => { const out = []; let zt = 0; parts.forEach(p => { if (p.z1 > zt) zt = p.z1; });
      parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: zt, z1: zt + .1, u: W / 2, v: H / 2, z: zt, draw: (x, a, b2, n2, P) => { out.length = 0; pts.forEach(([u, v, zz, ox = 0, oy = 0]) => { const q = P(u, v, zz).map(Math.round); out.push([q[0] + ox, q[1] + oy]); }); out.forEach(([bx, by]) => auStar(x, bx, by)); },
        glow: x => out.forEach(([bx, by]) => { litDot(x, bx, by, '#ffffff'); auStar(x, bx, by); }) }); };
    // 暴富系列（第八版）：整塊亮金的盒子（晚上每一面都留一層金色反光）、整面雕花、獅爪腳、捲紋雕花頂飾
    const auGlow = (b, fc, a0, a1, z0, z1) => { D(b, fc, a0, a1, z0, z1, 'rgba(0,0,0,0)'); b.dec[b.dec.length - 1].glow = 'gold'; };
    const GB = (u0, v0, u1, v1, z0, z1, col = AU.d, o = {}) => { const b = B(u0, v0, u1, v1, z0, z1, col, Object.assign({ grain: false }, o)); ['+v', '-v'].forEach(fc => auGlow(b, fc, u0, u1, z0, z1)); ['+u', '-u'].forEach(fc => auGlow(b, fc, v0, v1, z0, z1)); return b; };
    const AUF = ['+v', '-v', '+u', '-u'];
    const carve = (b, fcs, o = {}) => [].concat(fcs).forEach(fc => parts.push({ t: 'fn', u0: b.u0, v0: b.v0, u1: b.u1, v1: b.v1, z0: b.z0, z1: b.z1, u: (b.u0 + b.u1) / 2, v: (b.v0 + b.v1) / 2, z: b.z0, draw: (x, a, b2, n2, P) => auCarve(x, P, b, fc, o) }));   // 跟盒子一樣大，接在盒子後面畫
    const paw = (u, v, s, h, o = {}) => { const ft = GB(u - .03, v - .03, u + s + .03, v + s + .03, 0, Math.min(h, 1.4), AU.d, o); AUF.forEach(fc => { const [m0, m1] = fc[1] === 'v' ? [u - .03, u + s + .03] : [v - .03, v + s + .03], st = (m1 - m0) / 3; if (s >= .18) for (let n = 1; n < 3; n++) D(ft, fc, m0 + st * n - .04, m0 + st * n + .04, 0, .9, AU.kk); D(ft, fc, m0, m1, Math.min(h, 1.4) - .5, Math.min(h, 1.4), AU.l); });   // 獅爪：一圈腳趾（兩條暗縫）、上緣一條亮
      if (h <= 1.4) return ft; const lg = GB(u, v, u + s, v + s, 1.4, h, AU.d, o); D(lg, '+v', u, u + Math.max(.08, s * .4), 1.4, h, AU.l); D(lg, '+u', v + s * .6, v + s, 1.4, h, AU.k); return lg; };
    const CREST = ['..YYY..L..YYY..', '.Y...Y.L.Y...Y.', 'YY...........YY'], CREST_S = ['.YY.L.YY.', 'Y.Y.L.Y.Y', 'YY.....YY'];   // 捲紋頂飾（第六版）：兩個往外往下捲的 C、中間各空一顆、正中一片往上的小葉子；椅背窄用小款（第七版）
    // 頂飾、桌上的小東西：腳印用底下那塊的大小（fp），前後順序才不會跟遠處的腳繞圈（腳印太小，x 先比就會被排到腳後面）
    const onTop = (fp, z, h, u, v, draw) => parts.push({ t: 'fn', u0: fp[0], v0: fp[1], u1: fp[2], v1: fp[3], z0: z, z1: z + h, u, v, z, draw });
    const crestFN = (u, v, z, s = 1, rows = CREST, fp = [u - .05, v - .05, u + .05, v + .05]) => onTop(fp, z, 3 * s + 2, u, v, (x, a0, b0, n2, P) => { const [a, b2] = P(u, v, z).map(Math.round); bufO(x, a, b2, put => { const m = (rows[0].length - 1) / 2; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const col = ch === 'L' ? AU.h : i < m ? AU.l : AU.d; for (let p = 0; p < s; p++) for (let q = 0; q < s; q++) put(Math.round((i - m) * s) + p, (j - rows.length) * s + q, p === 0 && q === 0 && s > 1 && i < m ? AU.h : col); })); }, AU.o); });
    const SOFT = (box, fc, a0, a1, z0, z1, g = 'soft') => { D(box, fc, a0, a1, z0, z1, 'rgba(0,0,0,0)'); box.dec[box.dec.length - 1].glow = g; };   // 白紙、布（屏風第一輪審稿）：晚上被房間的燈照到，留一點暖色，不要整片冷藍
    // 屏風的扇：n 扇折成鋸齒（一扇前、一扇後），flat 是攤平一直線；hg 是摺縫那條窄側邊的半寬
    const scrGeo = (n, flat) => { const w = (W - .1) / n, hg = flat ? .008 : .025; return [...Array(n)].map((_, i) => ({ i, u0: .05 + i * w + (i ? hg : 0), u1: .05 + (i + 1) * w - (i < n - 1 ? hg : 0), v0: flat ? .46 : (i % 2 ? .56 : .36), uj: .05 + i * w, hg })); };
    // 摺起來的地方：一條窄窄的側邊把前後兩扇接起來；dot：鉸鏈上下各一顆亮點（夜景屏風）
    const scrHinges = (n, top, col, dot) => scrGeo(n).forEach(g => { if (!g.i) return; const h = B(g.uj - g.hg, .36, g.uj + g.hg, .64, 0, top, sh(col, -.12), { grain: false }); if (dot) ['+u', '-u'].forEach(fc => [5, top - 6].forEach(z => D(h, fc, .46, .54, z, z + 1, dot))); });
    // 每扇是一塊板，兩面都呼叫 face(扇, 面, a0, a1, 是不是背面, 第幾扇)；回傳每扇（v0s、v1s 是板的前後）
    const scrLeaves = (n, top, frame, face, o = {}) => { const t = o.t || .08, out = [];
      scrGeo(n, o.flat).forEach(g => { const p = B(g.u0, g.v0, g.u1, g.v0 + t, 0, top, frame, { grain: false }); p.v0s = g.v0; p.v1s = g.v0 + t; ['+v', '-v'].forEach((fc, back) => face(p, fc, g.u0, g.u1, back, g.i)); out.push(p); });
      if (!o.flat) scrHinges(n, top, frame, o.dot);
      return out; };
    // 透明的板：本身不畫，只畫貼在上面的東西（鏤空的窗花、格柵、藤蔓、衣架），空的地方看得到後面
    const scrPlane = (u0, v0, u1, v1, z0, z1) => B(u0, v0, u1, v1, z0, z1, '#ffffff', { glass: true, frost: .001, rim: false, grain: false });
    const scrFar = i => rot === 2 ? i % 2 === 1 : rot === 3 ? i % 2 === 0 : false;
    const scrGlow = (i, n, a0, a1) => !scrFar(i) ? [a0, a1] : [a0 + (i > 0 ? .14 : 0), a1];
    const scrFrame = (p, fc, a0, a1, top, fw, col, z0 = 0) => { D(p, fc, a0, a1, top - 1.2, top, col); D(p, fc, a0, a1, z0, z0 + 1.4, col); D(p, fc, a0, a0 + fw, z0, top, col); D(p, fc, a1 - fw, a1, z0, top, col); D(p, fc, a0, a0 + 1 / 12, z0, top, sh(col, .28)); D(p, fc, a0, a1, top - .4, top, sh(col, .2)); };   // 框：四邊；左邊和上緣一條亮線（朝光那側，跟其他家具一樣）
    // 點陣（字、印章）：rows 從上往下，一顆＝px 格寬、pz 顆高；同一列連著的同色合成一條
    const bmp = (p, fc, a0, ztop, rows, cmap, px = 1 / 12, pz = 1) => rows.forEach((row, r) => { let c = 0; while (c < row.length) { const ch = row[c]; if (!cmap[ch]) { c++; continue; } let e = c; while (e + 1 < row.length && row[e + 1] === ch) e++; D(p, fc, a0 + c * px, a0 + (e + 1) * px, ztop - (r + 1) * pz, ztop - r * pz, cmap[ch]); c = e + 1; } });
    if (f.staff && root.XiaodaoStaff) {   // 雇員（2026-12-11）：站在格子中間、朝擺的方向；房間裡看的時候（opt.staff = 'anim'）不在這裡畫，另一層走動
      const dir = root.XiaodaoStaff.ROT_DIR[rot & 3], px = root.XiaodaoStaff.pixels(k, c, { dir });
      parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 0, z1: 30, u: .5, v: .5, z: 0, hit: P => { const [a, b] = P(.5, .5, 0); return [[a - 8, b - 35], [a + 8, b - 35], [a + 8, b + 2], [a - 8, b + 2]]; },
        draw: (x, a, b2) => px.forEach(([dx, dy, col]) => { x.fillStyle = col; x.fillRect(a + dx, b2 + dy, 1, 1); }) });
      return { parts, lights, C };
    }
    switch (k) {
      // ---- 床（2026-11-27 審稿）：床架離地四隻腳、白色床墊側邊看得到、被子兩側和床尾垂下來、靠枕頭那頭摺一截、枕頭鼓一點、床頭板有一塊面板 ----
      case 'bed1': case 'bed2': case 'bed3': {
        const post = k === 'bed3', fc = C.fab, hbz = post ? 22 : 15;
        legs(.08, .08, W - .08, H - .08, 1.5, sh(C.wood, -.22), .14);
        B(.05, .05, W - .05, H - .05, 1.5, 4.5, C.wood);
        B(.12, .3, W - .12, H - .12, 4.5, 10, '#f3efe6');
        B(.08, 1.85, W - .08, H - .07, 7, 10.6, fc);
        B(.08, 1.4, W - .08, 1.85, 7, 11.2, sh(fc, .3));
        const np = k === 'bed1' ? 1 : 2; for (let i = 0; i < np; i++) { const w = (W - .5) / np, a = .3 + i * w; B(a, .42, a + w - .2, 1.15, 10, 12.6, '#f6f3ec'); B(a + .08, .5, a + w - .28, 1.07, 12.6, 13.6, '#fbf9f4'); }
        const hb = B(0, 0, W, .25, 0, hbz, C.wood); D(hb, '+v', .2, W - .2, 11, hbz - 1.5, sh(C.wood, .1)); B(0, 0, W, .3, hbz, hbz + 1.2, sh(C.wood, -.1), { grain: false });
        // 四柱床（審稿：黑色款像鐵籠、只有框沒有布）：柱子粗一點、柱頂圓頭；頂框一圈布幔、四根柱子都綁布簾（金色綁帶）；床尾一條橫毯
        if (post) { const pc = sh(C.wood, -.08), pw = .26, vc = sh(fc, .18);
          [[0, 0], [W - pw, 0], [0, H - pw], [W - pw, H - pw]].forEach(([a, b]) => { B(a, b, a + pw, b + pw, 0, 40, pc, { grain: false }); B(a + .04, b + .04, a + pw - .04, b + pw - .04, 40, 41.3, sh(pc, .12), { grain: false }); B(a + .07, b + .07, a + pw - .07, b + pw - .07, 41.3, 43, '#d4a83c'); });
          [[0, 0, W, .15], [0, H - .15, W, H], [0, 0, .15, H], [W - .15, 0, W, H]].forEach(([a0, b0, a1, b1]) => B(a0, b0, a1, b1, 38, 40, pc, { grain: false }));
          [[pw, .15, W - pw, .3, '+v'], [pw, H - .3, W - pw, H - .15, '+v'], [.15, pw, .3, H - pw, '+u'], [W - .3, pw, W - .15, H - pw, '+u']].forEach(([a0, b0, a1, b1, fc2]) => { const vb = B(a0, b0, a1, b1, 35, 38, vc); const L0 = fc2 === '+v' ? a0 : b0, L1 = fc2 === '+v' ? a1 : b1; for (let t = L0 + .05; t < L1 - .2; t += .4) { if (fc2 === '+v') B(t, b0, t + .22, b1, 34, 35, vc); else B(a0, t, a1, t + .22, 34, 35, vc); } });   // 布幔下緣一排波浪
          // 布簾（第二輪：直直一根像柱子變粗）：上下寬、綁帶處窄的沙漏形，一條直的皺褶
          [[pw, .3], [W - pw - .3, .3], [pw, H - .5], [W - pw - .3, H - .5]].forEach(([a, b]) => { const m = a + .15;
            [[34.5, 30, .15], [30, 25.5, .11], [25.5, 23, .07], [21.5, 18, .08], [18, 14, .12], [14, 10.8, .16]].forEach(([z1, z0, hw]) => { const cb = B(m - hw, b + .2 - hw, m + hw, b + .2 + hw, z0, z1, vc); D(cb, '+v', m - .01, m + .02, z0, z1, sh(vc, -.18)); });
            B(m - .08, b + .12, m + .08, b + .28, 21.5, 23, '#d4a83c'); });
          B(.06, H - 1.05, W - .06, H - .55, 7, 11, sh(fc, -.28)); }
        break;
      }
      // ---- 燈 ----
      case 'lamp1': {   // 床頭櫃＋小檯燈（貼牆）；審稿：抽屜面板＋縫＋圓把手、下面一格開放層板、梯形燈罩
        legs(.12, .08, .88, .82, 1, sh(C.wood, -.25), .1);
        const b = B(.1, .05, .9, .85, 1, 10, C.wood);
        D(b, '+v', .16, .84, 6, 9.2, sh(C.wood, .08)); D(b, '+v', .16, .84, 5, 6, sh(C.wood, -.28)); D(b, '+v', .45, .55, 7.2, 8.2, '#d4a83c');
        D(b, '+v', .16, .84, 1.8, 5, sh(C.wood, -.32)); D(b, '+v', .22, .5, 1.8, 3.6, '#7d9a8c');
        B(.35, .25, .65, .55, 10, 11, '#8e8070'); B(.47, .37, .53, .43, 11, 15, '#5e5a55');
        FN(.5, .4, 15, 6, (x, a, b2, nt) => shade(x, a, b2, 4, 7, 5, '#efe2c4', nt));
        L(.5, .4, 15.5, 'warm'); break;
      }
      case 'lamp2': {   // 立燈（審稿：燈罩是平板像路牌、高到快碰天花板像路燈）：約 160 公分，梯形燈罩
        B(.28, .28, .72, .72, 0, 1.5, '#4a4f53'); B(.46, .46, .54, .54, 1.5, 24, '#5a5f63');
        FN(.5, .5, 24, 9, (x, a, b2, nt) => shade(x, a, b2, 7, 11, 8, C.main, nt));
        L(.5, .5, 24.5, 'warm'); break;
      }
      case 'lamp3': {   // 弧形落地燈（審稿：像釣竿、燈罩像吐司）：桿子和弧 2 顆粗、碗形燈罩直接掛在弧的尾巴
        B(.15, .15, .75, .75, 0, 2, '#4a4f53');
        FN(.45, .45, 2, 36, (x, a, b2, nt, P) => { const top = P(.45, .45, 36), end = P(1.65, .55, 31.5), t0 = Math.round(top[1]);
          x.fillStyle = '#6e7377'; x.fillRect(a - 1, t0, 1, b2 - t0); x.fillStyle = '#4a4f53'; x.fillRect(a, t0, 1, b2 - t0);
          for (let t = 0; t <= 1; t += .02) { const px = Math.round(top[0] + (end[0] - top[0]) * t), py = Math.round(top[1] + (end[1] - top[1]) * t - Math.sin(t * Math.PI) * 6); x.fillStyle = '#6e7377'; x.fillRect(px, py, 1, 1); x.fillStyle = '#4a4f53'; x.fillRect(px, py + 1, 1, 1); } });
        FN(1.65, .55, 24.5, 8, (x, a, b2, nt) => shade(x, a, b2, 5, 14, 7, C.main, nt, true));
        L(1.65, .55, 25, 'warm'); break;
      }
      // ---- 櫃子 ----
      case 'store1': case 'store2': {   // 衣櫃（審稿：門縫明顯、門板有框線、四隻短腳；三門的中間是鏡子）
        const n = k === 'store1' ? 2 : 3, dw = (W - .2) / n; legs(.1, .1, W - .1, H - .15, 1.5, sh(C.wood, -.3), .12);
        const b = B(.05, .05, W - .05, H - .1, 1.5, 36, C.wood);
        B(.02, .02, W - .02, H - .06, 36, 38, sh(C.wood, -.08), { grain: false });
        for (let i = 0; i < n; i++) { const a0 = .1 + i * dw, a1 = a0 + dw - .05, mir = k === 'store2' && i === 1;
          D(b, '+v', a0, a1, 3, 34.5, sh(C.wood, .06));
          if (i) D(b, '+v', a0 - .05, a0, 3, 34.5, sh(C.wood, -.38));
          if (mir) { D(b, '+v', a0 + .1, a1 - .1, 6, 31.5, '#cfe3ea'); D(b, '+v', a0 + .1, a1 - .1, 6, 7, '#a9c3cc');
            for (let t = 0; t < 7; t++) { D(b, '+v', a0 + .18 + t * .05, a0 + .26 + t * .05, 14 + t * 1.8, 15.8 + t * 1.8, '#f4fbfd'); if (t < 5) D(b, '+v', a0 + .42 + t * .05, a0 + .46 + t * .05, 11 + t * 1.8, 12.8 + t * 1.8, '#e6f3f7'); } }
          else { D(b, '+v', a0 + .1, a1 - .1, 6, 31.5, sh(C.wood, .12)); D(b, '+v', a0 + .1, a1 - .1, 6, 7, sh(C.wood, -.12)); D(b, '+v', a0 + .1, a1 - .1, 30.5, 31.5, sh(C.wood, .22)); }
          const hx = i < n / 2 - .01 ? a1 - .14 : a0 + .08; D(b, '+v', hx, hx + .05, 16, 21, '#d4a83c'); }
        break;
      }
      case 'store3': case 'store4': {   // 書櫃（審稿：背板不要接近黑；書矮一點、高低不一、幾格空位和橫躺的一疊；書牆 6 層）
        const tall = k === 'store4', hh = tall ? 40 : 16, rows = tall ? 6 : 2, b = B(.05, .05, W - .05, H - .1, 0, hh, C.wood);
        D(b, '+v', .1, W - .1, 1.5, hh - 1.5, C.a === '黑' ? '#30353a' : C.a === '白' ? '#c4bcae' : sh(C.wood, -.3));
        for (let r2 = 0; r2 < rows; r2++) { const z0 = 1.5 + r2 * (hh - 3) / rows, z1 = z0 + (hh - 3) / rows - 1; book(b, '+v', .15, W - .15, z0, z1, r2); D(b, '+v', .1, W - .1, z1, z1 + 1, sh(C.wood, .05)); }
        if (!tall) { B(.25, .25, .55, .55, 16, 21, '#e9e1cf'); B(W - .7, .3, W - .3, .7, 16, 18, '#7d9a8c'); }
        break;
      }
      case 'store5': case 'store6': {   // 展示櫃：框、層板、玻璃；藏品在 render 裡擺。審稿：金框改深一點的金、背板和底是深色絨布、頂上一塊小山牆；空的就空
        const gold = k === 'store6', fr = gold ? '#b8892e' : C.wood, hh = gold ? 30 : 17, rows = gold ? 2 : 1;
        const base = B(.05, .05, W - .05, H - .1, 0, 2, fr, { grain: false }); B(.05, .05, W - .05, H - .1, hh - 2, hh, fr, { grain: false });
        [[.05, .05], [W - .17, .05], [.05, H - .22], [W - .17, H - .22]].forEach(([a, b]) => B(a, b, a + .12, b + .12, 2, hh - 2, gold ? '#c9982f' : sh(fr, -.1), { grain: false }));
        B(.05, .05, W - .05, .12, 2, hh - 2, gold ? '#3a2f4a' : sh(fr, -.25), { grain: false });
        T(base, .17, .17, W - .17, H - .22, gold ? '#4a3d5e' : sh(fr, -.12));
        if (rows === 2) B(.12, .12, W - .12, H - .17, 14.5, 15.3, '#dfeef2', { glass: true });   // 中間層板是玻璃（原本一大片白板）
        if (gold) { B(W / 2 - .45, .06, W / 2 + .45, .22, hh, hh + 2.2, fr); B(W / 2 - .2, .08, W / 2 + .2, .2, hh + 2.2, hh + 3.4, '#e8c35a'); }
        parts.push({ t: 'case', u0: .1, v0: .1, u1: W - .1, v1: H - .15, z0: 2, z1: hh - 2, rows, hh, gold });
        break;
      }
      // ---- 桌子、椅子 ----
      case 'table1': case 'table2': {   // 書桌／電腦桌（正面朝 +v）；審稿：右邊的抽屜盒浮在半空 → 落地的三層抽屜櫃
        const lc = sh(C.wood, -.2); [[.1, .1], [.1, H - .22]].forEach(([a, b]) => B(a, b, a + .12, b + .12, 0, 12, lc, { grain: false }));
        B(.05, .05, W - .05, H - .05, 12, 14, C.wood);
        const dr = B(W - 1.1, .12, W - .12, H - .12, 0, 12, C.wood, { grain: false });
        // 抽屜（第二輪：半顆的縫斷成一排點像音響網孔）：縫一顆高、每個抽屜中間一個 2 顆寬的把手
        [[1, 4], [5, 8], [9, 11.5]].forEach(([z0, z1]) => { D(dr, '+v', W - 1.03, W - .19, z0, z1, sh(C.wood, .08)); D(dr, '+v', W - 1.03, W - .19, z1, z1 + 1, sh(C.wood, -.3)); D(dr, '+v', W - .7, W - .52, (z0 + z1) / 2 - .5, (z0 + z1) / 2 + .5, '#d4a83c'); });
        if (k === 'table1') { B(.4, .2, .7, .5, 14, 15, '#5e5a55'); B(.52, .32, .58, .38, 15, 20, '#5e5a55');
          FN(.55, .35, 20, 5, (x, a, b2, nt) => shade(x, a, b2, 3, 6, 4, '#e8c35a', nt)); L(.55, .35, 20.5, 'warm');
          const nb = B(1.05, .3, 1.95, .8, 14, 14.6, '#f3efe6'); T(nb, 1.48, .3, 1.52, .8, '#c4bcae'); [.42, .54, .66].forEach(v => { T(nb, 1.13, v, 1.4, v + .03, '#cfc8bb'); T(nb, 1.58, v, 1.85, v + .03, '#cfc8bb'); });
          B(1.3, .64, 1.78, .7, 14.6, 15.2, '#c9a54e'); }
        else {   // 電腦桌：兩台螢幕（原本螢幕的畫面貼錯位置，看起來像兩台；審稿妹妹喜歡，就真的畫兩台）、支架和底座、鍵盤一顆顆鍵、滑鼠
          [[.45, 1.4], [1.6, 2.55]].forEach(([a0, a1]) => { const m = (a0 + a1) / 2, mon = B(a0, .15, a1, .3, 17, 25.5, '#3d4246');
            DG(mon, '+v', a0 + .06, a1 - .06, 18, 24.7, nt(night, '#8fb0e0', '#3b4a5e')); if (!night) D(mon, '+v', a0 + .12, a0 + .38, 22, 24.4, '#55677e');
            B(m - .2, .17, m + .2, .42, 14, 14.6, '#4a4f53'); B(m - .05, .2, m + .05, .28, 14.6, 17, '#4a4f53'); L(m, .4, 21, 'screen'); });
          const kb = B(1, .5, 2, .8, 14, 14.8, '#e9e3d6'); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) T(kb, 1.05 + i * .105, .54 + j * .085, 1.12 + i * .105, .59 + j * .085, '#c4bcae');
          B(2.2, .56, 2.34, .74, 14, 14.9, '#e9e3d6'); }
        break;
      }
      case 'table3': {   // 木椅凳（審稿：像小茶几、太高）：坐面 8 顆、十字橫撐、一塊坐墊
        const lc = sh(C.wood, -.2); legs(.15, .15, .85, .85, 6.5, lc, .1); B(.2, .45, .8, .55, 2.5, 3.2, lc, { grain: false }); B(.45, .2, .55, .8, 2.5, 3.2, lc, { grain: false });
        B(.1, .1, .9, .9, 6.5, 8, C.wood, { grain: false });
        { const cc = { 淺木: '#7d9a8c', 胡桃木: '#c9a54e', 黑: '#a8473c' }[C.a] || '#7d9a8c'; B(.22, .16, .78, .84, 8, 9.4, cc); B(.16, .22, .84, .78, 8, 9.4, cc); } break; }   // 坐墊（第二輪：白色方塊像豆腐）：有顏色、四個角切掉
      case 'table4': { chair(0, 0, '+v', C.wood, C.fab, C.a === '白' ? { dk: -.32 } : null); break; }   // 白・藍（2026-12-17）：右側面暗一階（跟救生員椅同一套），商店小圖外面描暖灰（TH_INK）
      case 'table5': case 'table6': {   // 茶几（審稿：比沙發坐面低一點）
        const glass = k === 'table6', lc = sh(C.wood, -.18);
        if (glass) {   // 玻璃茶几（審稿：像雙人床、黑色款像黑地毯）：玻璃四邊亮邊＋斜反光、下層板縮進去讓地板露出來、細腳；桌上一本書、一小盆花
          legs(.1, .1, W - .1, H - .1, 6.6, lc, .09);
          B(.35, .35, W - .35, H - .35, 1.6, 2.4, C.wood);
          const g = B(.05, .05, W - .05, H - .05, 6.6, 7.4, '#cfe6ea', { glass: true });
          for (let i = 0; i < 6; i++) T(g, .3 + i * .09, .18 + i * .07, .42 + i * .09, .25 + i * .07, '#f4fbfd');
          // 兩本疊著的書：側面是米白的書頁、頂面是封面
          const bk = B(.5, .45, 1.2, .95, 7.4, 8.6, '#f3efe6'); T(bk, .5, .45, 1.2, .95, '#45557a'); const bk2 = B(.6, .5, 1.1, .88, 8.6, 9.6, '#efe9dc'); T(bk2, .6, .5, 1.1, .88, '#a8473c');
          B(W - .95, .65, W - .65, .95, 7.4, 8.8, '#c96f4a');
          FN(W - .8, .8, 8.8, 4, (x, a, b2) => { x.fillStyle = '#6e9a53'; x.fillRect(a - 2, b2 - 3, 4, 3); x.fillStyle = '#4f7a3e'; x.fillRect(a, b2 - 1, 2, 1); x.fillStyle = '#e8c35a'; x.fillRect(a - 1, b2 - 3, 1, 1); x.fillStyle = '#b33a2f'; x.fillRect(a + 1, b2 - 4, 1, 1); }); }
        else {   // 木茶几（審稿：紅方塊像坐墊）：一個托盤、茶壺、兩個杯子
          legs(.1, .1, W - .1, H - .1, 6.2, lc, .1); B(.05, .05, W - .05, H - .05, 6.2, 7.5, C.wood);
          B(.3, .22, 1.5, .8, 7.5, 7.9, '#a8473c');
          B(.45, .35, .78, .65, 7.9, 10.4, '#f3efe6'); B(.53, .43, .7, .57, 10.4, 11.2, '#e9e1cf'); B(.78, .46, .9, .53, 8.6, 9.8, '#f3efe6');
          B(1.02, .38, 1.16, .52, 7.9, 9, '#f3efe6'); B(1.22, .52, 1.36, .66, 7.9, 9, '#f3efe6'); }
        break;
      }
      case 'table7': {   // 四人方桌：桌子在中間，四邊各一張椅子（審稿：椅子比桌子暗一階）
        const cw = sh(C.wood, C.a === '淺木' ? -.2 : -.12); legs(.8, .8, 3.2, 3.2, 12, sh(C.wood, -.2), .14); B(.75, .75, 3.25, 3.25, 12, 14, C.wood);
        chair(1.5, 0, '+v', cw); chair(1.5, 3, '-v', cw); chair(0, 1.5, '+u', cw); chair(3, 1.5, '-u', cw);
        B(1.7, 1.7, 2.3, 2.3, 14, 14.8, '#f3efe6'); break;
      }
      case 'table8': {   // 六人長桌（審稿：椅子暗一階；中間的橘方塊像盒子 → 桌巾＋圓花瓶插花）
        const cw = sh(C.wood, C.a === '淺木' ? -.2 : -.12); legs(.6, .8, 5.4, 3.2, 12, sh(C.wood, -.2), .14); B(.55, .75, 5.45, 3.25, 12, 14, C.wood);
        [1, 2.5, 4].forEach(u => { chair(u, 0, '+v', cw); chair(u, 3, '-v', cw); });
        B(2.4, 1.82, 3.6, 2.18, 14, 14.4, '#efe6d2'); FN(3, 2, 14.4, 13, (x, a, b2) => vase(x, a, b2));
        break;
      }
      // ---- 沙發（背貼 v = 0，朝 +v）。2026-11-27 家具審稿（後 20 件）：坐面到 7.5（原本比茶几低）、椅背比扶手高、坐墊鼓一點縫看得出來、
      //      木頭小腳、底下一條暗邊、扶手上緣圓一點、抱枕換顏色；皮沙發左上一顆亮線（原本的白點像水滴）----
      case 'sofa1': case 'sofa2': case 'sofa3': case 'sofa4': case 'sofa5': {
        // 第二輪（美術指導）：不到一顆高的薄盒子、半顆開始的面在斜線上變成一排小牙 → 高度都用整顆（坐面 8、扶手 11、圓頂 1 顆）；
        // 抱枕放在靠背墊前面（原本在沒轉向的那張被靠背墊蓋掉）
        const fab = C.main, leather = k === 'sofa4', wing = k === 'sofa2', one = k === 'sofa1';
        const arm = one ? .15 : wing ? .2 : .32, back = one ? .3 : .42, deep = one ? H : 2, seat = 8, armz = 11, hi = (wing ? 21 : 17) + (k === 'sofa5' && (rot === 2 || rot === 3) ? 6 : 0);   // L 型沙發方向 2、3（2026-12-10 審稿：背對鏡頭時，圍起來那塊的茶几看起來像擱在椅背上）：椅背加高 6 顆，從背後擋住茶几的前緣
        legs(.1, .1, W - .1, deep - .1, 2, '#5e3c22', .1);
        const base = B(.05, .05, W - .05, deep - .05, 2, 5, sh(fab, -.08)); D(base, '+v', .05, W - .05, 2, 3, sh(fab, -.3)); D(base, '+u', .05, deep - .05, 2, 3, sh(fab, -.3));
        const bk = B(.05, .05, W - .05, back, 2, hi, fab);
        if (wing) { for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 3; c2++) D(bk, '+v', .55 + c2 * .3, .65 + c2 * .3, 13 + r2 * 3, 14 + r2 * 3, sh(fab, -.28)); }   // 拉扣
        [[.05, .05 + arm], [W - .05 - arm, W - .05]].forEach(([u0, u1]) => { B(u0, .05, u1, deep - .05, 2, armz, fab); B(u0 + .02, back, u1 - .02, deep - .07, armz, armz + 1, sh(fab, .1));
          if (wing) { B(u0, .05, u1, 1.15, armz + 1, armz + 5, fab); B(u0, .05, u1, .8, armz + 5, hi - 1, fab); B(u0 + .02, .05, u1 - .02, .6, hi - 1, hi, sh(fab, .08)); } });   // 高背椅的翼板：從扶手一路連到椅背頂，上窄下寬
        const n = { sofa1: 1, sofa2: 1, sofa3: 2, sofa4: 3, sofa5: 3 }[k], sw = (W - arm * 2 - .1) / n;
        for (let i = 0; i < n; i++) { const u0 = .05 + arm + i * sw + .045, u1 = u0 + sw - .09;   // 坐墊之間的縫超過一顆寬（第三輪：一格亮一格暗像拉鍊）
          B(u0, back, u1, deep - .08, 5, seat - 1, sh(fab, .05)); const pf = B(u0 + .06, back + .05, u1 - .06, deep - .14, seat - 1, seat, sh(fab, .1));
          if (leather) T(pf, u0 + .08, back + .08, u0 + .2, deep - .2, sh(fab, .32));
          if (!one && !wing) { const bc = B(u0 + .04, back, u1 - .04, back + .24, seat, hi - 1, sh(fab, .06)); if (leather) D(bc, '+v', u0 + .06, u0 + .18, seat + 1, hi - 2, sh(fab, .3)); } }
        if (k === 'sofa5') {   // 貴妃位（右邊往前伸）
          legs(W - 1.65, deep, W - .1, H - .1, 2, '#5e3c22', .1);
          B(W - 1.7, deep - .1, W - .05, H - .05, 2, 5, sh(fab, -.08)); B(W - 1.68, deep - .08, W - .07 - arm, H - .08, 5, seat - 1, sh(fab, .05)); B(W - 1.62, deep, W - .13 - arm, H - .14, seat - 1, seat, sh(fab, .1));
          B(W - .05 - arm, deep - .1, W - .05, H - .05, 2, armz, fab); B(W - .03 - arm, deep - .1, W - .07, H - .07, armz, armz + 1, sh(fab, .1)); }
        // 抱枕（顏色照沙發換，不要五款都同一顆黃的）；有靠背墊的放在靠背墊前面
        const pil = { sofa3: ['#e8c35a'], sofa4: ['#d9cdb3'], sofa5: ['#c96f4a', '#7d9a8c'], sofa2: [{ 朱: '#e9dcc3', 深藍: '#c9a54e', 皮革咖啡: '#7d9a8c' }[C.a] || '#e9dcc3'] }[k] || [], pv = wing ? back + .02 : back + .28;
        pil.forEach((pc, i) => { const u0 = i ? W - arm - .85 : arm + .15; B(u0, pv, u0 + .55, pv + .28, seat, seat + (wing ? 4 : 5), pc); });
        break;
      }
      // ---- 電視櫃（後 20 件審稿）：薄型寬螢幕、小腳座、降低；大電視的落地喇叭放在兩端地上（一大一小兩個單體）；黑統一用 #3d4246 那組；螢幕晚上整片發光 ----
      case 'tv1': case 'tv2': {
        const big = k === 'tv2', cab = C.wood, c0 = big ? .6 : .05, c1 = big ? W - .6 : W - .05, b = B(c0, .05, c1, H - .1, 0, big ? 8 : 9, cab);
        const nd = big ? 3 : 3, cw2 = (c1 - c0) / nd; for (let i = 1; i < nd; i++) D(b, '+v', c0 + i * cw2 - .02, c0 + i * cw2 + .02, 1, big ? 7 : 8, sh(cab, -.4));
        for (let i = 0; i < nd; i++) D(b, '+v', c0 + (i + .5) * cw2 - .05, c0 + (i + .5) * cw2 + .05, 4.5, 5.5, '#d4a83c');
        D(b, '+v', c0, c1, 0, 1, sh(cab, -.3));   // 底邊暗一階（第二輪：淺木櫃放在淺木地板上分不出邊）
        const tw = big ? 3 : 2.1, t0 = (W - tw) / 2, bz = big ? 8 : 9, tz0 = bz + 2, tz1 = big ? 27 : 20.5;
        B(W / 2 - .32, .22, W / 2 + .32, .48, bz, bz + .6, '#4a4f53'); B(W / 2 - .05, .3, W / 2 + .05, .36, bz + .6, tz0, '#4a4f53');
        const tv = B(t0, .28, t0 + tw, .4, tz0, tz1, '#3d4246'); DG(tv, '+v', t0 + .07, t0 + tw - .07, tz0 + .8, tz1 - .8, nt(night, '#8fb0e0', '#3b4a5e'));
        DG(tv, '+v', t0 + tw * .55, t0 + tw - .07, tz0 + .8, (tz0 + tz1) / 2, nt(night, '#7f9fd0', '#344153'));   // 右下暗一階
        if (!night) D(tv, '+v', t0 + .14, t0 + .55, tz1 - 4, tz1 - 1.2, '#55677e');
        L(W / 2, .6, (tz0 + tz1) / 2, 'screen');
        if (big) [.08, W - .52].forEach(a => { const sp = B(a, .1, a + .44, .5, 0, 19, '#3d4246'); D(sp, '+v', a + .08, a + .36, 3.5, 9.5, '#6a7075'); D(sp, '+v', a + .14, a + .3, 5, 8, '#4f555a'); D(sp, '+v', a + .15, a + .29, 12.5, 15, '#6a7075'); D(sp, '+v', a + .19, a + .25, 13.3, 14.2, '#8e8a84'); });
        else { const sp = B(.25, .25, .55, .5, 9, 13.5, '#4a4f53'); D(sp, '+v', .3, .5, 9.8, 11.8, '#6a7075'); D(sp, '+v', .37, .43, 12.3, 13, '#8e8a84'); }
        break;
      }
      // ---- 地毯（平的）。後 20 件審稿：中間一排白短線像停車場、跑道 → 內框、菱形紋、短邊流蘇 ----
      case 'rug1': case 'rug3': {
        const r = B(0, 0, W, H, 0, .6, '#e9dcc3', { flat: true }), lng = k === 'rug1', m = C.main, lt = sh(m, .38);
        T(r, .18, .18, W - .18, H - .18, m); T(r, .4, .4, W - .4, H - .4, lt); T(r, .48, .48, W - .48, H - .48, m);
        // 花紋（第二輪：一階一階拼的菱形畫面上像長方形、邊有小牙）：跟地毯邊平行的正方形，畫面上就是 2:1 的菱形
        const dia = (cu, cv, ru) => { T(r, cu - ru, cv - ru, cu + ru, cv + ru, lt); T(r, cu - ru * .7, cv - ru * .7, cu + ru * .7, cv + ru * .7, sh(m, -.15)); T(r, cu - ru * .35, cv - ru * .35, cu + ru * .35, cv + ru * .35, lt); };
        if (lng) { dia(W / 2, H / 2, .85); [[.75, .75], [W - .75, .75], [.75, H - .75], [W - .75, H - .75]].forEach(([cu, cv]) => T(r, cu - .12, cv - .12, cu + .12, cv + .12, lt)); }
        else [H * .22, H / 2, H * .78].forEach(cv => dia(W / 2, cv, .42));
        // 流蘇：短邊（rug1 是左右兩邊、rug3 是前後兩邊）
        if (lng) for (let t = .15; t < H - .1; t += .22) { T(r, 0, t, .14, t + .08, '#f6f1e6'); T(r, W - .14, t, W, t + .08, '#f6f1e6'); }
        else for (let t = .15; t < W - .1; t += .22) { T(r, t, 0, t + .08, .14, '#f6f1e6'); T(r, t, H - .14, t + .08, H, '#f6f1e6'); }
        break;
      }
      case 'rug2': parts.push({ t: 'disc', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: .6, col: C.main }); break;
      // ---- 植物（後 20 件審稿）：盆上寬下窄、有盆緣、露一點土；小盆栽尖葉從中心長出來；橘子樹三個色階、葉叢凹凸；龜背芋大心形葉、裂口和洞 ----
      case 'plant1': pot(.5, .5, .2, 5, '#c96f4a'); FN(.5, .5, 5, 11, (x, a, b2) => sprout(x, a, b2)); break;
      case 'plant2': pot(.5, .5, .22, 6, '#7c5230', true); B(.46, .46, .54, .54, 6, 14, '#6e4528'); FN(.5, .5, 14, 15, (x, a, b2) => crown(x, a, b2)); break;
      case 'plant3': pot(1, 1, .42, 7, '#efe9dc'); FN(1, 1, 7, 26, (x, a, b2) => monstera(x, a, b2)); break;
      // ---- 廚房（貼牆，正面朝 +v）。後 20 件審稿：檯面約 90 公分、檯面板薄一點（三件等高）；水槽挖一個槽、彎的水龍頭、洗碗精；
      //      瓦斯爐烤箱門把、玻璃、旋鈕、爐架、小鍋子；流理台砧板和調味罐 ----
      case 'kitchen1': case 'kitchen2': case 'kitchen3': {
        const b = B(.05, .05, W - .05, H - .1, 0, 14, '#ece7dc'), top = B(0, 0, W, H - .05, 14, 15, '#9a948a');
        D(b, '+v', .05, W - .05, 0, 1.2, '#4a4f53');
        if (k !== 'kitchen3') for (let i = 0; i < W; i++) { D(b, '+v', i + .1, i + .9, 2, 12.6, '#f6f3ec'); D(b, '+v', i + .1, i + .9, 2, 3, '#ddd6ca'); D(b, '+v', i + .74, i + .8, 8.5, 11.5, '#8e8070'); if (i) D(b, '+v', i - .03, i + .03, 1.2, 14, '#cfc8bb'); }
        if (k === 'kitchen1') { const cb = B(.3, .22, 1.15, .7, 15, 15.6, '#d4a373'); T(cb, .3, .22, 1.15, .28, '#e6b98a'); B(.5, .38, .95, .44, 15.6, 15.9, '#c3c8c9');
          [[2.1, '#efe6d2', '#a8473c'], [2.32, '#efe6d2', '#c9a54e'], [2.54, '#7d5a3a', '#e9e3d6']].forEach(([u, c1, c2]) => { B(u, .18, u + .16, .34, 15, 17.6, c1); B(u + .02, .2, u + .14, .32, 17.6, 18.4, c2); }); }
        if (k === 'kitchen2') { T(top, .16, .18, .84, .72, '#a9a49b'); T(top, .16, .18, .84, .32, '#7d7870'); T(top, .16, .18, .3, .72, '#8e8a84'); T(top, .3, .6, .84, .72, '#d6d2ca'); T(top, .52, .4, .64, .5, '#4a4f53');   // 槽（第二輪：一片灰色雜點）：後緣、左緣內側暗，前緣內側亮，排水孔
          B(.46, .05, .54, .13, 15, 21.5, '#c3c8c9'); B(.46, .05, .54, .4, 20.7, 21.5, '#c3c8c9'); B(.46, .32, .54, .4, 19, 20.7, '#c3c8c9');
          B(.74, .12, .86, .24, 15, 18.2, '#7d9a8c'); B(.77, .15, .83, .21, 18.2, 19.2, '#e9e3d6'); }
        if (k === 'kitchen3') { T(top, .08, .1, .92, .82, '#4a4f53'); [[.3, .3], [.7, .3], [.3, .64], [.7, .64]].forEach(([u, v]) => { T(top, u - .13, v - .1, u + .13, v + .1, '#6a7075'); T(top, u - .07, v - .05, u + .07, v + .05, '#3d4246'); T(top, u - .13, v - .01, u + .13, v + .01, '#30353a'); T(top, u - .01, v - .1, u + .01, v + .1, '#30353a'); });
          B(.56, .52, .84, .76, 15, 18, '#b9b4ab'); B(.58, .54, .82, .74, 18, 19, '#d6d2ca'); B(.66, .6, .74, .68, 19, 20, '#4a4f53'); B(.84, .6, .96, .68, 17, 18, '#4a4f53');   // 小鍋子：鍋身、亮的鍋蓋、蓋子小把手、鍋柄
          D(b, '+v', .1, .9, 12, 13.6, '#ddd6ca'); [.2, .4, .6, .8].forEach(u => D(b, '+v', u - .05, u + .05, 12.3, 13.4, '#3d4246'));
          const od = D(b, '+v', .12, .88, 2.5, 11, '#3d4246'); D(b, '+v', .22, .78, 4, 8.6, '#4f555a'); D(b, '+v', .26, .4, 6.5, 8.2, '#6a7075'); D(b, '+v', .2, .8, 9.4, 10.3, '#c3c8c9'); }
        break;
      }
      case 'kitchen4': case 'kitchen5': {   // 冰箱（後 20 件審稿）：單門一扇門、約 1.5 公尺；雙門約 1.8 公尺；長把手亮一階＋亮點；黑統一用 #3d4246 那組
        const two = k === 'kitchen5', col = C.a === '白' ? '#eceae4' : C.a === '黑' ? '#3d4246' : C.wood, hh = two ? 30 : 26, b = B(.05, .05, W - .05, H - .1, 0, hh, col);
        const hc = C.a === '黑' ? '#6a7075' : C.a === '白' ? '#8e8a84' : '#8e8070', hl = C.a === '黑' ? '#8e9396' : '#d6d2ca';
        D(b, '+v', .05, W - .05, 0, 1.2, sh(col, -.25));
        if (two) { D(b, '+v', W / 2 - .045, W / 2 + .045, 1.2, hh - .5, sh(col, -.3)); [[W / 2 - .24, W / 2 - .12], [W / 2 + .12, W / 2 + .24]].forEach(([a0, a1]) => { D(b, '+v', a0, a1, hh * .35, hh * .75, hc); D(b, '+v', a0, a0 + .05, hh * .45, hh * .7, hl); }); }   // 第二輪：門縫、把手不到一顆寬會不見
        else { D(b, '+v', .08, W - .08, 1.6, hh - .6, sh(col, .04)); D(b, '+v', W - .28, W - .16, hh * .35, hh * .75, hc); D(b, '+v', W - .28, W - .23, hh * .45, hh * .7, hl); }
        break;
      }
      // ===== 2026-12-03 家具擴增・一般款 15 件 =====
      case 'bed4': {   // 上下舖：四根柱子、上下兩張床（床墊、被子、枕頭），上舖兩側護欄、床尾那頭一把梯子
        // 2026-12-03 審稿：上舖抬高到 24、護欄高出床墊 4 顆（兩條橫木）、柱子跟著加長；下舖暗一階，上舖床板底下一條陰影
        const wd = C.wood, fc = C.fab, pc = sh(wd, -.08), UP = 24, TOP = 38;
        [[0, 0], [W - .2, 0], [0, H - .2], [W - .2, H - .2]].forEach(([a, b]) => { B(a, b, a + .2, b + .2, 0, TOP, pc, { grain: false }); B(a + .03, b + .03, a + .17, b + .17, TOP, TOP + 1, sh(pc, .12), { grain: false }); });
        [[3, 0], [UP, 1]].forEach(([z, up]) => {
          const fr = B(.1, .1, W - .1, H - .1, z, z + 3, wd);
          if (up) { D(fr, '+v', .1, W - .1, z, z + 1, sh(wd, -.3)); D(fr, '+u', .1, H - .1, z, z + 1, sh(wd, -.3)); }
          const ft = up ? sh(fc, .1) : sh(fc, -.14);
          B(.15, .3, W - .15, H - .15, z + 3, z + 7, up ? '#f3efe6' : '#e2ddd2');
          B(.12, 1.7, W - .12, H - .12, z + 5, z + 7.6, ft); B(.12, 1.3, W - .12, 1.7, z + 5, z + 8.2, sh(ft, .3));
          B(.3, .4, W - .3, 1.1, z + 7, z + 9.4, up ? '#f6f3ec' : '#e6e1d6'); B(.38, .48, W - .38, 1.02, z + 9.4, z + 10.2, up ? '#fbf9f4' : '#ece8de');
          const hb = B(.2, 0, W - .2, .15, z + 3, z + 11, wd); D(hb, '+v', .3, W - .3, z + 5, z + 9.5, sh(wd, .1));
          B(.2, H - .15, W - .2, H, z + 3, z + 7, wd);
        });
        // 下舖頂上（上舖床板底下）一片暗：從下舖看上去是床板的底
        B(.12, .12, W - .12, H - .12, UP - .6, UP, sh(wd, -.35), { grain: false });
        // 上舖護欄：兩條橫木（床墊上面 4 顆），床尾那段右邊留給梯子；中間幾根直條
        B(0, .2, .12, H - .2, UP + 11, UP + 12.5, wd); B(0, .2, .12, H - .2, UP + 8, UP + 9, wd);
        B(W - .12, .2, W, H - 1.2, UP + 11, UP + 12.5, wd); B(W - .12, .2, W, H - 1.2, UP + 8, UP + 9, wd);
        [.9, 1.6, 2.3].forEach(b => { B(0, b, .12, b + .1, UP + 7, UP + 11, wd, { grain: false }); if (b < H - 1.3) B(W - .12, b, W, b + .1, UP + 7, UP + 11, wd, { grain: false }); });
        [H - 1.1, H - .45].forEach(b => B(W - .1, b, W, b + .1, 0, UP + 12, sh(wd, -.15), { grain: false }));
        for (let z = 4; z < UP + 10; z += 5) B(W - .1, H - 1.05, W, H - .4, z, z + 1, sh(wd, .05), { grain: false });
        break;
      }
      case 'lamp4': {   // 和紙立燈：四隻木腳（腳中間看得到地板）、白和紙方燈箱（木框、兩道橫條）
        // 2026-12-03 審稿：晚上中間一顆白點像燈泡 → 不畫燈泡（光叫 paper），三格紙面上亮下暗；木框晚上保持暗色
        const wd = C.wood, legC = sh(wd, -.15), pp = '#f3ead6', gl = ['#fff6dc', '#ffefc6', '#f8e1b0'];
        [[.24, .24], [.68, .24], [.24, .68], [.68, .68]].forEach(([a, b]) => B(a, b, a + .08, b + .08, 0, 6, legC, { grain: false }));
        B(.26, .26, .74, .74, 5, 6, wd, { grain: false });
        const bx = B(.3, .3, .7, .7, 6, 23, pp);
        ['+v', '+u'].forEach(fc => { D(bx, fc, .3, .34, 6, 23, wd); D(bx, fc, .66, .7, 6, 23, wd); [11.6, 17.2].forEach(zz => D(bx, fc, .3, .7, zz, zz + .9, wd));
          [[6.6, 11.6], [12.5, 17.2], [18.1, 22.4]].forEach(([z0, z1], i) => { if (night) DGW(bx, fc, .34, .66, z0, z1, gl[2 - i]); else D(bx, fc, .34, .66, z0, z1, i === 2 ? '#f8f2e4' : pp); }); });
        B(.27, .27, .73, .73, 23, 24, wd, { grain: false });
        L(.5, .5, 14, 'paper'); break;
      }
      case 'store7': {   // 五斗櫃（2026-12-03 審稿：原本又寬又矮像餐邊櫃）：直立、約 80 公分寬、五層抽屜，每層一條連續的暗縫＋下面一顆亮線、左右兩個把手
        const wd = C.wood, hd = C.a === '白' ? '#8e8a84' : '#b8892e', u0 = .3, u1 = W - .3, top = 25;
        legs(u0 + .05, .12, u1 - .05, H - .17, 1.5, sh(wd, -.25), .1);
        const b = B(u0, .08, u1, H - .12, 1.5, top, wd);
        D(b, '+v', u0, u1, 1.5, 2.3, sh(wd, -.3));
        const rows = [[19.6, 23.6, 2], [15.4, 19.0], [11.2, 14.8], [7.0, 10.6], [2.8, 6.4]];
        rows.forEach(([z0, z1, n = 1]) => {
          D(b, '+v', u0 + .06, u1 - .06, z1, z1 + .8, sh(wd, -.34)); D(b, '+v', u0 + .06, u1 - .06, z0 - .1, z0 + .5, sh(wd, .16));   // 上面一條暗縫、下緣一條亮線
          for (let i = 0; i < n; i++) { const a0 = u0 + .08 + i * (u1 - u0 - .16) / n, a1 = a0 + (u1 - u0 - .16) / n;
            if (i) D(b, '+v', a0 - .03, a0 + .03, z0, z1, sh(wd, -.34));
            D(b, '+v', a0 + .02, a1 - .02, z0 + .5, z1, sh(wd, .06));
            const zm = (z0 + z1) / 2 - .5, hl = C.a === '白' ? '#c4bfb8' : '#f6e3a0', hh = (u) => { D(b, '+v', u, u + .1, zm, zm + 1, hd); D(b, '+v', u, u + .05, zm + .5, zm + 1, hl); };   // 把手（第二輪：胡桃木晚上看不到）左上一顆亮
            if (n === 1) { hh(a0 + .2); hh(a1 - .3); } else hh((a0 + a1) / 2 - .05); } });
        B(u0 - .03, .05, u1 + .03, H - .09, top, top + 1, sh(wd, .08), { grain: false });
        const fr = B(u0 + .12, .2, u0 + .5, .3, top + 1, top + 6, '#6e4a30'); D(fr, '+v', u0 + .17, u0 + .45, top + 2, top + 5, '#cbe5ee'); D(fr, '+v', u0 + .17, u0 + .45, top + 2, top + 3.2, '#97bb72');
        FN(u1 - .3, .45, top + 1, 10, (x, a, b2) => vase(x, a, b2)); break;
      }
      case 'store8': {   // 衣帽架（2026-12-03 審稿：大衣一條紅像旗子）：十字底座（下緣一條暗邊）、直桿、頂上三支掛鉤；掛一件寬的大衣（肩線、領子）、另一邊一條條紋圍巾，頂上一頂帽子
        const wd = C.wood, hk = '#4a4f53', ct = C.fab;
        const base = B(.2, .44, .8, .56, 0, 1.6, wd, { grain: false }); D(base, '+v', .2, .8, 0, .6, sh(wd, -.35)); D(base, '+u', .44, .56, 0, .6, sh(wd, -.35));
        const base2 = B(.44, .2, .56, .8, 0, 1.6, wd, { grain: false }); D(base2, '+v', .44, .56, 0, .6, sh(wd, -.35)); D(base2, '+u', .2, .8, 0, .6, sh(wd, -.35));
        B(.46, .46, .54, .54, 1.6, 31, wd, { grain: false }); B(.44, .44, .56, .56, 31, 32, sh(wd, .12), { grain: false });
        [[.26, .47, .46, .53], [.54, .47, .74, .53], [.47, .26, .53, .46]].forEach(([a, b, c2, d2]) => { B(a, b, c2, d2, 28.5, 29.3, hk, { grain: false }); });
        [[.26, .47], [.7, .47], [.47, .26]].forEach(([a, b]) => B(a, b, a + .05, b + .06, 29.3, 30.5, hk, { grain: false }));
        // 大衣：掛在前面那支鉤（朝 +v），上窄（肩）下寬、領子亮一階、中間一排扣子
        B(.22, .54, .66, .76, 12, 25.5, ct); B(.27, .55, .61, .73, 25.5, 27.5, ct);   // 第二輪：大衣再大一點
        const cf = B(.18, .56, .7, .82, 11.4, 24, ct); D(cf, '+v', .43, .46, 12, 24, sh(ct, -.28)); D(cf, '+v', .18, .7, 11.4, 12.4, sh(ct, -.2)); [[.2, .26], [.62, .68]].forEach(([a0, a1]) => D(cf, '+v', a0, a1, 13, 23, sh(ct, -.1)));
        [16, 19, 22].forEach(zz => D(cf, '+v', .48, .52, zz, zz + .9, sh(ct, -.45)));
        B(.33, .56, .57, .7, 27.5, 28.5, sh(ct, .22));
        // 圍巾：掛在右邊那支鉤，一長條、三條橫紋
        const sc = C.b === '綠' ? '#c96f4a' : '#c9a54e', sf = B(.6, .36, .74, .5, 17, 28.5, sc), sf2 = B(.6, .5, .74, .56, 19, 28.5, sh(sc, -.12));
        [19, 23].forEach(zz => { D(sf, '+v', .6, .74, zz, zz + .8, sh(sc, -.25)); D(sf, '+u', .36, .5, zz, zz + .8, sh(sc, -.3)); });
        for (let i = 0; i < 3; i++) B(.61 + i * .045, .4, .64 + i * .045, .46, 15.5, 17, sc, { grain: false });   // 圍巾（審稿第二版：紅白直條還是像旗子）→ 芥末黃針織、兩端垂下、尾巴流蘇
        // 帽子：大一點，帽簷＋帽頂＋一圈帶子
        B(.3, .3, .7, .7, 32, 33, sh(C.a === '黑' ? '#8e9396' : '#5e5a55', -.05)); B(.37, .37, .63, .63, 33, 37, C.a === '黑' ? '#8e9396' : '#5e5a55'); B(.37, .37, .63, .63, 33.4, 34.6, '#3d4246');
        break;
      }
      case 'table9': {   // 搖椅（正面朝 +v）：兩條彎的木搖腳、坐墊、斜的高椅背（幾根直條＋頂上一條）、兩邊扶手
        const wd = C.wood, fb = C.fab, rk = sh(wd, -.18);
        for (let i = 0; i < 8; i++) { const v0 = .05 + i * .24, z = Math.round(2.2 * Math.pow((i - 3.5) / 3.5, 2)); [.1, .82].forEach(u => B(u, v0, u + .08, v0 + .26, z, z + 1.2, rk, { grain: false })); }
        [[.12, .5], [.82, .5], [.12, 1.4], [.82, 1.4]].forEach(([u, v]) => B(u, v, u + .06, v + .06, 1, 8, rk, { grain: false }));
        B(.1, .45, .9, 1.5, 8, 9, wd); B(.14, .5, .86, 1.45, 9, 10.5, fb);
        for (let i = 0; i < 6; i++) B(.12, .52 - i * .07, .88, .62 - i * .07, 10 + i * 2.6, 12.6 + i * 2.6, i === 5 ? wd : fb);
        [.18, .34, .5, .66, .82].forEach(u => B(u - .03, .1, u + .03, .16, 25, 27, wd, { grain: false }));
        B(.1, .02, .9, .12, 26.6, 27.8, wd);
        [[.04, .14], [.86, .96]].forEach(([a, b]) => { B(a, .45, b, 1.55, 14, 15, wd); B(a + .02, 1.42, b - .02, 1.5, 9, 14, wd, { grain: false }); });
        break;
      }
      case 'table10': {   // 梳妝台（貼牆，正面朝 +v）：桌子、桌下一層抽屜（面板＋把手）、靠牆一面直立的鏡子，桌上兩瓶香水、一個首飾盒
        // 2026-12-03 審稿：白款的鏡子跟窗戶糊在一起 → 鏡框深一階、鏡面偏銀灰＋內緣一圈暗、兩條斜的反光
        const wd = C.wood, mfc = C.a === '白' ? '#c9c1b3' : sh(wd, -.12); legs(.1, .12, W - .1, H - .12, 12, sh(wd, -.2), .1);
        const tb = B(.05, .08, W - .05, H - .08, 12, 14, wd);
        const dr = B(.45, .14, W - .45, H - .14, 9.5, 12, wd, { grain: false }); D(dr, '+v', .5, W - .5, 9.8, 11.7, sh(wd, .06)); D(dr, '+v', .5, W - .5, 9.5, 9.9, sh(wd, -.3)); D(dr, '+v', W / 2 - .1, W / 2 + .1, 10.3, 11.2, C.a === '白' ? '#8e8a84' : '#d4a83c');
        const mf = B(.45, .05, W - .45, .17, 14, 34, mfc, { grain: false });
        D(mf, '+v', .55, W - .55, 15.5, 32.5, '#8e9a9e'); D(mf, '+v', .6, W - .6, 16.3, 31.7, '#c3cfd2'); D(mf, '+v', .6, W - .6, 16.3, 20, '#b2c0c4');
        for (let t = 0; t < 6; t++) { D(mf, '+v', .68 + t * .05, .76 + t * .05, 21 + t * 1.7, 22.8 + t * 1.7, '#f4f8f9'); if (t < 4) D(mf, '+v', .98 + t * .05, 1.02 + t * .05, 19 + t * 1.7, 20.8 + t * 1.7, '#e3ecee'); }
        D(mf, '+v', .45, W - .45, 33, 34, sh(mfc, .15));
        [[.2, '#f2b8c6', '#e88fa6'], [.34, '#c9e0ea', '#8fb0c8']].forEach(([u, c1, c2]) => { B(u, .4, u + .1, .5, 14, 16.5, c1); B(u + .03, .43, u + .07, .47, 16.5, 17.5, c2); });
        const jb = B(1.55, .35, 1.85, .6, 14, 16, '#7a3a26'); T(jb, 1.55, .35, 1.85, .6, '#a85538'); D(jb, '+v', 1.66, 1.74, 14.8, 15.4, '#d4a83c');
        break;
      }
      case 'sofa6': FN(.5, .5, 0, 14, (x, a, b2) => beanbag(x, a, b2, C.main)); break;   // 懶骨頭：西洋梨形的一袋，右上壓一個坐窩
      case 'tv3': {   // 映像管電視：矮木櫃（兩扇門）、上面一台方方的米白電視（圓角螢幕、右邊兩顆旋鈕、天線），旁邊一台遊戲機（插一片卡匣）＋一支手把（一條線連過去）
        const wd = C.wood, b = B(.05, .05, W - .05, H - .1, 0, 8, wd);
        D(b, '+v', .1, W / 2 - .03, 1, 7, sh(wd, .06)); D(b, '+v', W / 2 + .03, W - .1, 1, 7, sh(wd, .06)); [W / 2 - .12, W / 2 + .06].forEach(a => D(b, '+v', a, a + .06, 3.5, 4.5, '#d4a83c')); D(b, '+v', .05, W - .05, 0, 1, sh(wd, -.3));
        const tv = B(.2, .15, 1.35, .85, 8, 20, '#d9d3c6');
        DG(tv, '+v', .28, 1.08, 9.5, 18.5, nt(night, '#8fb0e0', '#5a6b66')); DG(tv, '+v', .34, 1.02, 10.2, 17.8, nt(night, '#a9c4ea', '#4a5a56')); if (!night) D(tv, '+v', .38, .58, 15.5, 17.2, '#7d8f8a');
        D(tv, '+v', 1.14, 1.28, 15.5, 17, '#4a4f53'); D(tv, '+v', 1.14, 1.28, 12, 13.5, '#4a4f53'); D(tv, '+v', 1.14, 1.28, 9.5, 10.5, '#8e8a84');
        FN(.78, .5, 20, 9, (x, a, b2) => { x.fillStyle = '#6a7075'; for (let r = 0; r < 8; r++) { x.fillRect(a - 2 - Math.floor(r / 2), b2 - 1 - r, 1, 1); x.fillRect(a + 2 + Math.floor(r / 2), b2 - 1 - r, 1, 1); } x.fillStyle = '#3d4246'; x.fillRect(a - 2, b2 - 1, 5, 1); });
        // 遊戲機（審稿：白盒子紅頂像蛋糕）：深灰機身、淺一階的頂、插一片朱色卡匣、前面一個紅色電源鈕
        const gm = B(1.42, .16, 1.92, .6, 8, 10.6, '#5e6266'); T(gm, 1.44, .18, 1.9, .58, '#7d8286'); D(gm, '+v', 1.47, 1.57, 8.8, 9.8, '#b33a2f'); D(gm, '+v', 1.62, 1.88, 8.8, 9.4, '#3d4246');   // 第二輪：再大一點
        const cg = B(1.55, .28, 1.79, .4, 10.6, 13.4, '#8e8a84'); D(cg, '+v', 1.58, 1.76, 11, 13, '#e8c35a'); D(cg, '+v', 1.62, 1.72, 11.6, 12.4, '#b33a2f');
        // 手把：放在櫃子前緣，深灰長方、左邊十字鍵、右邊兩顆紅鈕；一條線從遊戲機連過來
        FN(1.62, .6, 8, 1, (x, a, b2, n2, P) => { const [sa, sb] = P(1.6, .6, 8.3), [ea, eb] = P(1.4, .74, 8.6); x.fillStyle = '#3d4246';
          for (let t = 0; t <= 1; t += .05) x.fillRect(Math.round(sa + (ea - sa) * t), Math.round(sb + (eb - sb) * t + Math.sin(t * Math.PI) * 1.2), 1, 1); });
        const pd = B(1.18, .7, 1.64, .88, 8, 8.9, '#4a4f53'); T(pd, 1.23, .75, 1.33, .83, '#2f3337'); T(pd, 1.5, .74, 1.55, .79, '#b33a2f'); T(pd, 1.56, .79, 1.61, .84, '#b33a2f');
        L(.7, .9, 14, 'screen'); break;
      }
      case 'rug4': {   // 榻榻米墊（地板層）：兩塊榻榻米併在一起；2026-12-03 審稿：布邊在每一塊的兩條長邊（中間接縫兩側都有）、短邊一條細縫，草紋順著長邊
        const r = B(0, 0, W, H, 0, .8, '#c9bf8a', { flat: true }), ed = { 黑: '#3d4246', 綠: '#4f6f4a', 朱: '#8f2c24' }[C.b] || '#3d4246';
        const half = W / 2, bw = .12;
        [[0, half], [half, W]].forEach(([u0, u1]) => {
          for (let u = u0 + bw + .1; u < u1 - bw - .06; u += .16) T(r, u, .06, u + .02, H - .06, '#b8ad78');
          T(r, u0, 0, u0 + bw, H, ed); T(r, u1 - bw, 0, u1, H, ed);
          T(r, u0 + bw, 0, u0 + bw + .03, H, '#e0d6a4'); T(r, u0 + bw, 0, u1 - bw, .05, '#a99e68'); T(r, u0 + bw, H - .05, u1 - bw, H, '#a99e68'); });
        T(r, half - .015, 0, half + .015, H, '#2f3337');
        break;
      }
      case 'plant4': {   // 仙人掌三兄弟（2026-12-03 審稿：擠成一團數不到三株）：三個小盆排成一排（畫面上左右一列），高、中、矮三株，最高那株頂上一朵粉紅花
        [[.2, .8, '#c96f4a', 11, 1], [.5, .5, '#e9e1cf', 7, 0], [.8, .2, '#7d9a8c', 4, 2]].forEach(([u, v, pc, h, n]) => { pot(u, v, .13, 3, pc); FN(u, v, 3, h + 3, (x, a, b2) => cactus(x, a, b2, h, n)); });
        break;
      }
      case 'plant5': pot(1, 1, .42, 8, '#efe9dc'); FN(1, 1, 8, 36, (x, a, b2) => paradise(x, a, b2)); break;   // 天堂鳥：白色大盆、長葉柄、大長葉（有中脈），兩朵橘藍的花（2026-12-03 審稿：花大一點、畫出尖嘴形）
      case 'kitchen6': {   // 咖啡吧檯（貼牆）：下面櫃子（兩扇門）、木檯面；義式咖啡機、磨豆機（透明豆倉）；牆上一條層板掛三個杯子
        // 2026-12-03 審稿：咖啡機像微波爐 → 拿掉正面那一大片，改成上面兩顆壓力錶、中間沖煮頭＋往前伸的深色把手、底下滴水盤和一個小杯子
        const col = C.a === '白' ? '#eceae4' : C.a === '黑' ? '#3d4246' : C.wood, top = C.a === '胡桃木' ? '#c9a072' : '#9a6a40';
        const b = B(.05, .05, W - .05, H - .1, 0, 14, col); D(b, '+v', .05, W - .05, 0, 1.2, sh(col, -.3));
        [[.12, W / 2 - .04], [W / 2 + .04, W - .12]].forEach(([a0, a1]) => { D(b, '+v', a0, a1, 2, 12.6, sh(col, .05)); D(b, '+v', a1 - .16, a1 - .1, 8.5, 11.5, '#8e8070'); });
        B(0, 0, W, H - .05, 14, 15, top);
        const m = B(.15, .12, .85, .52, 15, 24, '#c3c8c9'); T(m, .2, .16, .8, .48, '#8e9396');
        D(m, '+v', .15, .85, 23, 24, '#e3e6e7'); [[.26, .38], [.62, .74]].forEach(([a0, a1]) => { D(m, '+v', a0, a1, 20.4, 22.6, '#3d4246'); D(m, '+v', a0 + .03, a1 - .03, 20.9, 22.1, '#f6f3ec'); });
        D(m, '+v', .2, .8, 15, 18.6, '#a9aeb1');
        B(.4, .52, .6, .62, 18.6, 20.2, '#8e9396');
        B(.47, .62, .53, .92, 18.8, 19.8, '#2f3337');
        const dt = B(.25, .52, .75, .78, 15, 15.8, '#8e9396'); [.6, .68].forEach(v => T(dt, .28, v, .72, v + .03, '#6a7075'));
        B(.42, .58, .56, .7, 15.8, 17.6, '#fbf9f4'); B(.56, .62, .6, .66, 16.2, 17.2, '#e9e1cf'); B(.45, .61, .53, .67, 17.6, 17.8, '#6e4528');
        B(1.05, .2, 1.35, .5, 15, 20, '#3d4246'); B(1.12, .5, 1.28, .56, 16, 17.5, '#6a7075');
        B(1.1, .25, 1.3, .45, 20, 23, '#6e4528'); B(1.07, .22, 1.33, .48, 20, 25.5, '#e3eef1', { glass: true }); B(1.09, .24, 1.31, .46, 25.5, 26.5, '#3d4246');
        B(1.55, .3, 1.8, .55, 15, 18, '#efe6d2'); B(1.57, .32, 1.78, .53, 18, 18.6, '#a8473c');
        if (wall) { B(.1, 0, W - .1, .26, 27, 28.4, top); [.25, W - .31].forEach(u => { B(u, 0, u + .06, .08, 24, 27, sh(top, -.15), { grain: false }); B(u, .08, u + .06, .16, 25.6, 27, sh(top, -.15), { grain: false }); });   // 第二輪：層板像浮在空中 → 底下兩支支架
          [.35, .9, 1.45].forEach(u => { B(u, .06, u + .2, .2, 28.4, 30.4, '#f6f3ec'); B(u + .2, .1, u + .24, .16, 28.8, 30, '#e9e1cf'); }); }
        break;
      }
      case 'music1': {   // 平台鋼琴（2026-12-03 審稿：方盒子＋平板琴蓋像學士帽、鍵盤在長邊像風琴）：
        // 鍵盤在短邊（正面朝 +v）、左邊是直的、右後一條往裡彎的弧線到尾巴；琴蓋照琴身的形狀從左邊直的那側斜斜撐開（一根支桿），
        // 裡面露出淺色木頭的響板和金色琴弦；三隻腳＋中間踏板架；前面一張琴凳
        const wh = C.a === '白', col = wh ? '#eceae4' : '#2f3337';
        const pal = wh ? { top: '#f6f4ef', lit: '#e4e0d8', dark: '#c9c4ba', edge: '#a9a397', hi: '#ffffff', lid: '#f1eee8', lidU: '#e2ddd3' } : { top: '#4f555a', lit: '#464c50', dark: '#3d4246', edge: '#30353a', hi: '#6a7075', lid: '#4a5054', lidU: '#565c61' };
        const legC = wh ? '#d9d4ca' : '#3d4246';
        [[.32, 1.95], [2.28, 1.95], [.55, .35]].forEach(([u, v]) => { B(u, v, u + .16, v + .16, 0, 9, legC, { grain: false }); B(u - .02, v - .02, u + .18, v + .18, 0, .8, '#c9a54e', { grain: false }); });
        B(1.28, 2.06, 1.42, 2.14, 1.4, 9, legC, { grain: false }); B(1.18, 2.08, 1.52, 2.2, 1, 1.8, '#c9a54e');   // 踏板架、三個踏板
        // 琴身外形（自己座標 u、v），正面 v = 2.3
        const O = [[.2, 2.3], [.2, .45], [.26, .24], [.42, .1], [.66, .05], [.9, .1], [1.06, .26], [1.2, .52], [1.36, .82], [1.56, 1.06], [1.82, 1.22], [2.12, 1.32], [2.38, 1.44], [2.5, 1.7], [2.5, 2.3]];   // 第二輪：彎的那側再往裡凹
        const Z0 = 9, Z1 = 15, ZK = 12, ANG = .95, PX = 12;   // 琴蓋撐開約 55 度（斜看的角度下，撐太低會跟視線平行、看起來只剩一條線）；u 一格當 12 顆高
        const inO = (u, v) => { let ins = false; for (let i = 0, j = O.length - 1; i < O.length; j = i++) { const [xi, yi] = O[i], [xj, yj] = O[j]; if ((yi > v) !== (yj > v) && u < (xj - xi) * (v - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
        const drawPiano = (x, a, b2, n2, P) => {
          const area = pts => { let s0 = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s0 += (pts[j][0] - pts[i][0]) * (pts[j][1] + pts[i][1]); return s0; };
          const up = Math.sign(area(O.map(([u, v]) => P(u, v, Z1))));
          // 側面：朝鏡頭的那幾片，由遠到近畫；左亮右暗，上緣一條亮線、下緣一條暗
          const walls = [];
          for (let i = 0; i < O.length; i++) { const [u0, v0] = O[i], [u1, v1] = O[(i + 1) % O.length], mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
            let nu = v1 - v0, nv = -(u1 - u0); const L0 = Math.hypot(nu, nv) || 1; nu /= L0; nv /= L0; if (inO(mu + nu * .02, mv + nv * .02)) { nu = -nu; nv = -nv; }
            const p0 = P(mu, mv, Z0), p1 = P(mu + nu * .3, mv + nv * .3, Z0); if (p1[1] - p0[1] <= .01) continue;
            walls.push({ i, d: p0[1], lit: p1[0] - p0[0] < 0 }); }
          walls.sort((m, n) => m.d - n.d).forEach(({ i, lit }) => { const [u0, v0] = O[i], [u1, v1] = O[(i + 1) % O.length];
            poly(x, [P(u0, v0, Z0), P(u1, v1, Z0), P(u1, v1, Z1), P(u0, v0, Z1)], lit ? pal.lit : pal.dark);
            poly(x, [P(u0, v0, Z1 - 1), P(u1, v1, Z1 - 1), P(u1, v1, Z1), P(u0, v0, Z1)], pal.hi);
            poly(x, [P(u0, v0, Z0), P(u1, v1, Z0), P(u1, v1, Z0 + 1), P(u0, v0, Z0 + 1)], pal.edge); });
          // 頂：一圈琴身邊，裡面淺木響板＋金色鐵骨＋琴弦
          poly(x, O.map(([u, v]) => P(u, v, Z1)), pal.top);
          const cu = 1.2, cv = 1.4, IN = O.map(([u, v]) => [cu + (u - cu) * .88, cv + (v - cv) * .9]);
          poly(x, IN.map(([u, v]) => P(u, v, Z1)), '#d8b47e');
          poly(x, [[.4, 2.08], [2.3, 2.08], [2.3, 1.9], [.4, 1.9]].map(([u, v]) => P(u, v, Z1)), '#c9a54e');   // 前面一條金色鐵骨
          const ln = (p0, p1, col) => { const n = Math.max(Math.abs(p1[0] - p0[0]), Math.abs(p1[1] - p0[1])) | 0; x.fillStyle = col; for (let i = 0; i <= n; i++) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * i / (n || 1)), Math.round(p0[1] + (p1[1] - p0[1]) * i / (n || 1)), 1, 1); };
          for (let u = .55; u < 2.3; u += .3) { let v = 2.0; while (v > .2 && inO(cu + (u - cu) / .88, cv + (v - .04 - cv) / .9)) v -= .04; ln(P(u, 2.0, Z1), P(u, v, Z1), '#f6e7b0'); }   // 琴弦：從制音器往後一條一條直線
          poly(x, [[.35, 2.12], [2.35, 2.12], [2.35, 2.2], [.35, 2.2]].map(([u, v]) => P(u, v, Z1)), '#3d4246');   // 一排制音器
          // 譜架、琴蓋、鍵盤：照遠近畫
          const deskF = () => { const q = [P(.85, 2.0, Z1), P(1.85, 2.0, Z1), P(1.85, 1.9, Z1 + 6), P(.85, 1.9, Z1 + 6)]; poly(x, q, pal.lit); poly(x, [P(1.0, 1.99, Z1 + 1), P(1.7, 1.99, Z1 + 1), P(1.7, 1.91, Z1 + 5.4), P(1.0, 1.91, Z1 + 5.4)], '#f3efe6'); poly(x, [P(.85, 2.0, Z1 + .1), P(1.85, 2.0, Z1 + .1), P(1.85, 1.98, Z1 + 1), P(.85, 1.98, Z1 + 1)], pal.edge); };
          const LO = O.filter(([u, v]) => v <= 1.86).concat([[2.5, 1.86], [.2, 1.86]]);
          let ANGv = ANG, G = ANG; const lifted = (u, v) => { const d = u - .2; return [.2 + d * Math.cos(ANGv), v, Z1 + d * Math.sin(ANGv) * PX]; };
          const lidF = () => { const [su, sv] = [2.32, 1.3];
            { const base = Math.abs(area(LO.map(([u, v]) => P(u, v, Z1)))); let best = -1; [.95, .6, 1.25].forEach(g => { ANGv = g; const ar = Math.abs(area(LO.map(([u, v]) => { const [a2, b3, c3] = lifted(u, v); return P(a2, b3, c3); }))) / base; if (ar > best + .08) { best = ar; G = g; } }); ANGv = G; }
            const [lu, lv, lz] = lifted(su + .02, sv); const p0 = P(su, sv, Z1), p1 = P(lu, lv, lz); x.fillStyle = pal.hi === '#ffffff' ? '#a9a397' : '#6a7075';
              for (let t = 0; t <= 1; t += .04) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * t), Math.round(p0[1] + (p1[1] - p0[1]) * t), 1, 1);
            const LP = LO.map(([u, v]) => { const [lu2, lv2, lz2] = lifted(u, v); return P(lu2, lv2, lz2); });
            const top = Math.sign(area(LP)) === up; poly(x, LP.map(([p, q]) => [p, q + 2]), pal.edge); poly(x, LP, top ? pal.lid : pal.lidU);
            for (let k2 = 0; k2 < LP.length; k2++) { const p0 = LP[k2], p1 = LP[(k2 + 1) % LP.length]; if (LO[k2][0] < .25 && LO[(k2 + 1) % LO.length][0] < .25) continue; const n = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]))); x.fillStyle = top ? pal.hi : pal.edge; for (let i = 0; i <= n; i++) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * i / n), Math.round(p0[1] + (p1[1] - p0[1]) * i / n), 1, 1); }   // 琴蓋外緣一條線（白鋼琴晚上才不會融進牆）
          };
          const keysF = () => { const K0 = .32, K1 = 2.38, kv0 = 2.3, kv1 = 2.56;
            poly(x, [P(.2, kv1, Z0 + 1), P(K0, kv1, Z0 + 1), P(K0, kv1, Z1 - .5), P(.2, kv1, Z1 - .5)], pal.lit); poly(x, [P(K1, kv1, Z0 + 1), P(2.5, kv1, Z0 + 1), P(2.5, kv1, Z1 - .5), P(K1, kv1, Z1 - .5)], pal.lit);
            poly(x, [P(.2, kv0, Z1 - .5), P(K0, kv0, Z1 - .5), P(K0, kv1, Z1 - .5), P(.2, kv1, Z1 - .5)], pal.top); poly(x, [P(K1, kv0, Z1 - .5), P(2.5, kv0, Z1 - .5), P(2.5, kv1, Z1 - .5), P(K1, kv1, Z1 - .5)], pal.top);
            poly(x, [P(K0, kv1, Z0 + 1), P(K1, kv1, Z0 + 1), P(K1, kv1, ZK), P(K0, kv1, ZK)], pal.dark);
            poly(x, [P(K0, kv0, ZK), P(K1, kv0, ZK), P(K1, kv1, ZK), P(K0, kv1, ZK)], '#f6f3ec');
            for (let i = 0; i < 14; i++) { const u = K0 + (i + .7) * (K1 - K0) / 14; if (i % 7 === 2 || i % 7 === 6) continue; poly(x, [P(u, kv0, ZK + .6), P(u + .06, kv0, ZK + .6), P(u + .06, kv0 + .14, ZK + .6), P(u, kv0 + .14, ZK + .6)], '#2a2d30'); }
            poly(x, [P(K0, kv1, ZK), P(K1, kv1, ZK), P(K1, kv1, ZK - .6), P(K0, kv1, ZK - .6)], '#d6d1c6'); };
          const dpt = (u, v) => P(u, v, Z1)[1];
          const items = [[dpt(1.35, 1.95), deskF], [dpt(1.35, 1.2), lidF], [dpt(1.35, 2.45), keysF]].sort((m, n) => m[0] - n[0]);
          items.forEach(([, f2]) => f2());
        };
        parts.push({ t: 'fn', u0: .2, v0: .05, u1: 2.5, v1: 2.56, z0: Z0, z1: 32, u: 1.35, v: 1.3, z: Z0, draw: drawPiano,
          hit: P => { const ps = [...O, [.2, 2.56], [2.5, 2.56]].flatMap(([u, v]) => [P(u, v, Z0), P(u, v, Z1 + 14)]); const xs = ps.map(q => q[0]), ys = ps.map(q => q[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; } });
        legs(.85, 2.66, 1.85, 2.95, 6, legC, .08); const bn = B(.8, 2.62, 1.9, 2.97, 6, 8, col); B(.85, 2.66, 1.85, 2.93, 8, 9, wh ? '#7a4e32' : '#5e3c22');
        D(bn, '+v', .8, 1.9, 6, 6.6, pal.edge);
        break;
      }
      // ===== 2026-12-03 新春系列 =====
      case 'cny1': {   // 圍爐圓桌（2×2）：一根粗桌腳的大圓桌、中間一鍋火鍋（紅湯、冒煙、底下爐火晚上亮）、一條整魚、一盤長年菜、四副碗筷
        const wd = C.a === '原木' ? '#b07f50' : '#7a3a26', out = [];
        B(.9, .9, 1.1, 1.1, 0, 12, sh(wd, -.15), { grain: false }); B(.6, .6, 1.4, 1.4, 0, 1, sh(wd, -.2), { grain: false });
        let at = null;
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: 1.8, v1: 1.8, z0: 12, z1: 22, u: 1, v: 1, z: 12, draw: (x, a, b2) => { at = [a, b2];   // 第二版（審稿：晚上兩顆橘點像眼睛）：鍋底一撮火苗、白煙、桌面一圈暖光
          ell(x, a, b2 - 1, 16, 8, wd, 2); ell(x, a, b2 - 1, 15, 7.4, sh(wd, .06), 0);
          [[-9, -1], [9, -1], [0, -6], [0, 4]].forEach(([u, v]) => { ell(x, a + u, b2 - 1 + v, 2, 1, '#fbf9f4', 1); x.fillStyle = '#f3efe6'; x.fillRect(a + u - 1, b2 - 2 + v, 2, 1); x.fillStyle = '#3d4246'; x.fillRect(a + u + 2, b2 - 2 + v, 1, 1); x.fillRect(a + u + 2, b2 - 3 + v, 1, 1); });
          ell(x, a - 6, b2 + 2, 3.5, 1.6, '#fbf9f4', 0); x.fillStyle = '#e09a5a'; x.fillRect(a - 8, b2 + 2, 5, 1); x.fillStyle = '#c87a3e'; x.fillRect(a - 9, b2 + 1, 1, 3); x.fillRect(a - 3, b2 + 2, 1, 1);
          ell(x, a + 6, b2 + 2, 3, 1.5, '#fbf9f4', 0); x.fillStyle = '#4f7a3e'; x.fillRect(a + 4, b2 + 1, 5, 2); x.fillStyle = '#6e9a53'; x.fillRect(a + 5, b2 + 1, 2, 1);
          ell(x, a, b2 - 3, 4.5, 2.2, '#c06a3c', 2); ell(x, a, b2 - 4, 3.5, 1.6, '#c8432f', 0); x.fillStyle = '#f3efe6'; x.fillRect(a - 2, b2 - 4, 1, 1); x.fillRect(a + 1, b2 - 5, 1, 1); x.fillStyle = '#4f7a3e'; x.fillRect(a, b2 - 4, 1, 1);
          x.fillStyle = '#ffffff'; x.fillRect(a - 1, b2 - 8, 1, 2); x.fillRect(a + 1, b2 - 10, 1, 2); x.fillStyle = '#eef2f4'; x.fillRect(a, b2 - 12, 1, 2);
          x.fillStyle = '#f08a2c'; x.fillRect(a - 1, b2 - 1, 3, 1); x.fillStyle = '#f6c04a'; x.fillRect(a, b2 - 2, 1, 1);
          out.length = 0; out.push([a - 1, b2 - 1, '#f08a2c'], [a, b2 - 1, '#ffd27a'], [a + 1, b2 - 1, '#f08a2c'], [a, b2 - 2, '#ffe9a0']); }, glow: x => out.forEach(([bx, by, cc]) => { x.fillStyle = cc; x.fillRect(bx, by, 1, 1); }) });
        L(1, 1, 14, 'paper'); break;
      }
      case 'cny2': {   // 麻將桌（3×3，第二版：桌面約 75 公分、凳子 40 公分）：中間方桌（絨布桌面、四邊一排牌牆：上面米白、側面綠背、一顆一顆的縫）、四張圓凳
        const felt = C.a === '藍絨' ? '#45557a' : '#3f6a40', wd = '#7a4a2a';
        legs(.85, .85, 2.15, 2.15, 10.5, sh(wd, -.1), .12); const tb = B(.8, .8, 2.2, 2.2, 10.5, 12, wd); T(tb, .9, .9, 2.1, 2.1, felt); T(tb, 1.2, 1.2, 1.8, 1.8, sh(felt, .1));
        [[1.0, .93, 2.0, 1.07], [1.0, 1.93, 2.0, 2.07], [.93, 1.0, 1.07, 2.0], [1.93, 1.0, 2.07, 2.0]].forEach(([u0, v0, u1, v1]) => { const w = B(u0, v0, u1, v1, 12, 13.4, '#f6f3ec', { grain: false }); D(w, '+v', u0, u1, 12, 12.7, '#5e8a46'); D(w, '+u', v0, v1, 12, 12.7, '#5e8a46');
          for (let t = u0 + .1; t < u1 - .02; t += .1) D(w, '+v', t, t + .015, 12.7, 13.4, '#c9c1b2'); for (let t = v0 + .1; t < v1 - .02; t += .1) D(w, '+u', t, t + .015, 12.7, 13.4, '#c9c1b2'); });
        [[1.5, .5], [1.5, 2.5], [.5, 1.5], [2.5, 1.5]].forEach(([u, v]) => { B(u - .06, v - .06, u + .06, v + .06, 0, 5.6, sh(wd, -.1), { grain: false }); const st = B(u - .26, v - .26, u + .26, v + .26, 5.6, 7, '#b33a2f'); T(st, u - .2, v - .2, u + .2, v + .2, '#c8432f'); });
        break;
      }
      case 'cny3': {   // 舞獅頭（第二版）：矮矮的三腳木架上擺一顆獅頭；旁邊地上一顆紅金繡球
        const wd = '#7a4a2a'; [[.3, .55], [.7, .55], [.5, .3]].forEach(([u, v]) => B(u - .05, v - .05, u + .05, v + .05, 0, 4, wd, { grain: false })); B(.22, .25, .78, .65, 4, 5, wd, { grain: false });
        FN(.5, .45, 5, 18, (x, a, b2) => lion(x, a, b2, C.a === '金' ? 'gold' : 'red'));
        FN(.85, .88, 0, 6, (x, a, b2) => { ell(x, a, b2 - 3, 3, 3, '#c8432f', 0); x.fillStyle = '#e8c35a'; [[-2, -5], [-1, -4], [0, -3], [1, -2], [2, -1], [-3, -3], [-2, -2], [2, -5], [3, -4]].forEach(([u, v]) => x.fillRect(a + u, b2 + v, 1, 1)); x.fillStyle = '#f6e3a0'; x.fillRect(a - 1, b2 - 5, 1, 1); });   // 繡球：弧形金條紋（原本十字像禮物盒）
        break;
      }
      case 'cny4': {   // 太師椅（第二版：全高約 1.1 公尺、坐面約 50 公分、前面一條腳踏）：深色木頭、椅背上緣兩頭翹起、背板中間圓形雕花、扶手、紅錦坐墊
        const wd = C.a === '胡桃木' ? '#8a5a36' : '#6e3a2e';
        legs(.12, .12, .88, .88, 6.5, sh(wd, -.08), .1); B(.12, .9, .88, 1, 0, 1.8, sh(wd, .18), { grain: false });   // 腳踏：椅子前面一塊獨立的低踏板，淺一階
        B(.06, .06, .94, .94, 6.5, 7.8, wd);
        const bk = B(.14, .08, .86, .2, 7.8, 16.5, wd); D(bk, '+v', .38, .62, 11.5, 14.5, sh(wd, .18)); D(bk, '+v', .44, .56, 12.2, 13.8, sh(wd, -.15)); D(bk, '+v', .3, .7, 8.6, 10, sh(wd, .1));
        B(.02, .06, .98, .2, 16.5, 17.6, wd); B(0, .06, .1, .2, 17.6, 18.4, wd); B(.9, .06, 1, .2, 17.6, 18.4, wd);
        [[.06, .16], [.84, .94]].forEach(([u0, u1]) => { B(u0, .82, u1, .92, 7.8, 11.5, wd, { grain: false }); B(u0 - .02, .2, u1 + .02, .94, 11.5, 12.4, wd); });
        const cu = B(.18, .22, .82, .9, 7.8, 8.8, '#b33a2f'); T(cu, .3, .35, .7, .78, '#d4a83c'); T(cu, .34, .4, .66, .73, '#c8432f');
        break;
      }
      // ===== 2026-12-07 屏風一批（screen: 1）：四個方向都能轉、可以放房間中間當隔間，所以兩面都畫。字、畫只畫在正面（+v），背面左右會反過來 =====
      // 第二版（三位審稿第一輪）：鏤空、竹簾、木條之間真的看得到後面（透明的板 scrPlane、半透明的竹片）；外框不用純黑（深墨、深褐，左邊一條亮線）；白紙和布晚上留一點暖色（SOFT）
      case 'scr1': {   // 和紙格子屏風（2×1）：三扇鋸齒、原木細框；正面白和紙、組子（1 像素細木格）直線上到下、橫線左到右，交叉成整齊的橫長方形格子；背面白紙、淡淡的格子影子；晚上和紙透出暖光（後面有燈），木格不亮
        const wd = '#c9a072', TOP = 25, paper = '#f4efe2', kum = sh(wd, -.1), px = 1 / 12, sn = a => Math.round(a * 12) / 12;
        scrLeaves(3, TOP, wd, (p, fc, a0, a1, back, i) => { const b0 = sn(a0 + .07), b1 = sn(a1 - .07), mid = sn((b0 + b1) / 2), [g0, g1] = scrGlow(i, 3, a0, a1), zt = TOP - 1.2, zs = []; for (let z = 3; z < zt - 1; z += 3) zs.push(z);
          D(p, fc, b0, b1, 3, zt, paper);
          if (back) { D(p, fc, mid, mid + px, 3, zt, sh(paper, -.07)); zs.slice(1).forEach(z => D(p, fc, b0, b1, z, z + 1, sh(paper, -.07))); DGW(p, fc, g0 + .07, g1 - .07, 3, zt, paper); }
          else { const cs = [[b0, mid], [mid + px, b1]], rs = zs.map((z, k) => [z + (k ? 1 : 0), k < zs.length - 1 ? zs[k + 1] : zt]);
            rs.forEach(([z0, z1]) => cs.forEach(([c0, c1]) => { const u0 = Math.max(c0, g0), u1 = Math.min(c1, g1); if (u1 - u0 > .02) { D(p, fc, u0, u1, z0, z1, 'rgba(0,0,0,0)'); p.dec[p.dec.length - 1].glow = 'warm'; } }));   // 只有紙會亮
            D(p, fc, mid, mid + px, 3, zt, kum); zs.slice(1).forEach(z => D(p, fc, b0, b1, z, z + 1, kum)); }   // 組子：一條直線、幾條橫線，都是連續的
          D(p, fc, b0, b1, 1.4, 3, sh(wd, -.04)); D(p, fc, b0, b1, 1.4, 1.9, sh(wd, -.2));   // 下面一段木腰板
          scrFrame(p, fc, a0, a1, TOP, .07, sh(wd, -.12)); });
        L(W / 2, .5, 12, 'dim'); break;
      }
      case 'scr2': {   // 竹簾屏風（2×1）：像三片掛起來的竹簾（鋸齒排開）：每片上面一根細竹竿、兩端一根細立竿，整片畫滿連續的 1 像素橫竹條（兩種亮度交替、有一點透），左右各一條深色綁繩壓在竹條上、每兩條打一個小結；下緣微微捲起來；晚上後面透一點光
        const cane = C.a === '焦糖竹' ? '#b8834a' : '#d6bf8a', TOP = 25, node = sh(cane, -.4), [cr, cg, cb] = hex(cane), [lr, lg, lb] = hex(sh(cane, -.14)), px = 1 / 12, sn = a => Math.round(a * 12) / 12;
        scrGeo(3).forEach(g => { const u0 = sn(g.u0), u1 = sn(g.u1), v0 = g.v0, v1 = v0 + .06;
          [[u0, u0 + .05], [u1 - .05, u1]].forEach(([s0, s1]) => B(s0, v0, s1, v1, 0, TOP, sh(cane, -.12), { grain: false }));   // 兩端細立竿
          const tp = B(u0 - .02, v0 - .01, u1 + .02, v1 + .01, TOP - 1, TOP, sh(cane, -.06), { grain: false }); ['+v', '-v'].forEach(fc => D(tp, fc, u0 - .02, u1 + .02, TOP - .4, TOP, sh(cane, .16)));
          const bl = B(u0 + .05, v0 + .02, u1 - .05, v0 + .04, 2.6, TOP - 1, sh(cane, -.15), { glass: true, frost: .3, rim: false, grain: false });
          ['+v', '-v'].forEach(fc => { for (let z = 2.6, k = 0; z < TOP - 1; z += 1, k++) D(bl, fc, u0 + .05, u1 - .05, z, z + 1, k % 2 ? `rgba(${cr},${cg},${cb},.9)` : `rgba(${lr},${lg},${lb},.9)`);
            [sn(u0 + .12), sn(u1 - .12) - px].forEach(a => { D(bl, fc, a, a + px, 2.6, TOP - 1, node); for (let z = 4.6; z < TOP - 1.4; z += 4) D(bl, fc, a, a + 2 * px, z, z + 1, node); });   // 左右各一條綁繩、每四條竹條一個小結
            SOFT(bl, fc, u0 + .05, u1 - .05, 2.6, TOP - 1); });
          const rl = B(u0 + .05, v0, u1 - .05, v1, 1.4, 2.6, cane, { grain: false }); ['+v', '-v'].forEach(fc => { D(rl, fc, u0 + .05, u1 - .05, 2, 2.6, sh(cane, .16)); D(rl, fc, u0 + .05, u1 - .05, 1.4, 1.8, sh(cane, -.22)); });   // 下緣捲起來的一小捲
        });
        break;
      }
      case 'scr3': {   // 布簾屏風（2×1）：銀色鐵管架（兩根直管、上面一根橫管、底下兩支 T 字腳），橫管掛一片布簾、上緣一排小圓環，布有幾條垂下來的皺褶；晚上布留一點暖色
        const pipe = '#9aa0a4', TOP = 26, cloth = C.a === '條紋' ? '#eef0f0' : C.a === '碎花' ? '#f4e8e2' : '#ece4d0';
        [[.06, .16], [W - .16, W - .06]].forEach(([u0, u1]) => { B(u0 - .05, .2, u1 + .05, .8, 0, .9, sh(pipe, -.12)); const pp = B(u0, .45, u1, .55, .9, TOP - 1, pipe); D(pp, '+v', u0, u0 + .03, .9, TOP - 1, '#d6dadb'); D(pp, '-v', u0, u0 + .03, .9, TOP - 1, '#d6dadb'); });
        const bar = B(.06, .45, W - .06, .55, TOP - 1, TOP, pipe); D(bar, '+v', .06, W - .06, TOP - .4, TOP, '#d6dadb'); D(bar, '-v', .06, W - .06, TOP - .4, TOP, '#d6dadb');
        const cu = B(.2, .47, W - .2, .53, 3, TOP - 1.2, cloth, { grain: false });
        ['+v', '-v'].forEach(fc => {
          if (C.a === '條紋') for (let a = .26; a < W - .22; a += .2) D(cu, fc, a, a + .08, 3, TOP - 1.2, '#7d9cbd');
          if (C.a === '碎花') for (let z = 4.5, r = 0; z < TOP - 2.6; z += 3, r++) for (let a = .3 + (r % 2) * .12; a < W - .26; a += .24) { D(cu, fc, a, a + .07, z, z + 1, '#e07a8a'); D(cu, fc, a + .08, a + .13, z - .6, z + .2, '#7d9a6a'); }
          for (let a = .42; a < W - .3; a += .36) D(cu, fc, a, a + .05, 3, TOP - 1.6, sh(cloth, -.16));   // 皺褶的陰影
          D(cu, fc, .2, W - .2, 3, 3.6, sh(cloth, -.2));
          for (let a = .26; a < W - .2; a += .16) D(cu, fc, a, a + .06, TOP - 1.8, TOP - 1.2, '#8e9396');   // 掛環
          SOFT(cu, fc, .2, W - .2, 3, TOP - 1.2, 'soft2'); });
        break;
      }
      case 'scr4': {   // 北歐木條屏風（2×1）：淺橡木；底下兩支 L 形的腳，上面一條細底橫木把木條串起來，一排一樣高的直木條，頂上一條很細的橫木；木條之間真的空著（看得到後面的地板和牆）
        const wd = '#d8b98a', TOP = 26;
        [.24, W - .36].forEach(u => { const ft = B(u, .16, u + .12, .84, 0, 1.2, sh(wd, -.06), { grain: false }); T(ft, u, .16, u + .12, .84, sh(wd, .1)); ['+v', '-v'].forEach(fc => D(ft, fc, u, u + .12, 0, .4, sh(wd, -.25))); });
        const rail = B(.06, .43, W - .06, .57, 1.2, 2.8, sh(wd, -.04), { grain: false }); ['+v', '-v'].forEach(fc => { D(rail, fc, .06, W - .06, 2.3, 2.8, sh(wd, .12)); D(rail, fc, .06, W - .06, 1.2, 1.6, sh(wd, -.2)); });
        for (let u = .1; u < W - .14; u += .2) { const sl = B(u, .46, u + .09, .54, 2.8, TOP - .7, wd, { grain: false }); ['+v', '-v'].forEach(fc => D(sl, fc, u, u + .03, 2.8, TOP - .7, sh(wd, .14))); }
        const tr = B(.08, .46, W - .1, .54, TOP - .7, TOP, sh(wd, .06), { grain: false }); ['+v', '-v'].forEach(fc => D(tr, fc, .08, W - .1, TOP - .3, TOP, sh(wd, .18)));   // 頂上一條很細的橫木
        break;
      }
      case 'scr5': {   // 植栽屏風（2×1）：下面一個長花盆，上面一片薄的木格柵（兩根細立柱、格子是透空的），前後各三層窄木架放小陶盆（看得到盆口的土）；藤蔓從長花盆往上爬、纏在格子上，葉子溢出框外；層與層之間看得到後面
        const wd = '#b07f50', TOP = 27, G = ['#3f6a34', '#4f7a3e', '#6f9a45', '#88b05a'], stem = '#4a6a30', pcs = ['#c0704a', '#d08a5a', '#b8603e'], px = 1 / 12;
        const pl = B(.06, .32, W - .06, .68, 0, 3, '#b8653e', { grain: false }); T(pl, .1, .36, W - .1, .64, '#4a3020'); ['+v', '-v'].forEach(fc => { D(pl, fc, .06, W - .06, 2.4, 3, '#d08a5a'); D(pl, fc, .06, W - .06, 0, .5, sh('#b8653e', -.25)); });
        [[.06, .14], [W - .14, W - .06]].forEach(([a, b]) => { const ps = B(a, .47, b, .53, 3, TOP, wd); ['+v', '-v'].forEach(fc => D(ps, fc, a, a + px, 3, TOP, sh(wd, .2))); });
        const lat = scrPlane(.14, .485, W - .14, .515, 3, TOP - .6);   // 格柵：透空的板上畫木條
        ['+v', '-v'].forEach(fc => { for (let z = 7; z < TOP - 1; z += 5) D(lat, fc, .14, W - .14, z, z + .8, sh(wd, .04)); for (let u = .5; u < W - .3; u += .5) D(lat, fc, u, u + px, 3, TOP - .6, sh(wd, .04)); D(lat, fc, .14, W - .14, TOP - 1.4, TOP - .6, sh(wd, .08)); });
        [[.535, .64, '+v', .545, .635, .53, .535], [.36, .465, '-v', .365, .455, .465, .47]].forEach(([s0, s1, fc, p0, p1, q0, q1], sd) => {
          const vp = scrPlane(-.04, q0, W + .04, q1, 3, TOP + 3);   // 藤蔓、葉子（溢出框外）
          [.22, .62, 1.02, 1.42, 1.8].forEach((us, k) => { for (let z = 3; z < TOP + 1.5 - (k % 2) * 3; z += 1) { const u = Math.round((us + Math.sin(z * .32 + k * 1.7 + sd) * .14) * 12) / 12; D(vp, fc, u, u + px, z, z + 1, stem);
            if (hash(k * 31 + z, sd + 5) > .45) { const side = (z + k) % 2 ? 1 : -1, la = side > 0 ? u + px : u - 2 * px; D(vp, fc, la, la + 2 * px, z, z + 1.6, G[(z + k) % 4]); D(vp, fc, side > 0 ? la + px : la, side > 0 ? la + 2 * px : la + px, z + 1, z + 2, G[(z + k + 2) % 4]); }   // 葉子：左右交替
            if (z > TOP - 3 && hash(k, z) > .5) D(vp, fc, u - px, u + px * 2, z, z + 1, G[(k + 1) % 4]); } });
          [[.02, 9], [W - .1, 14], [.0, 18], [W - .06, 22]].forEach(([u, z], j) => { for (let t = 0; t < 4; t++) D(vp, fc, u + (j % 2 ? 1 : -1) * t * px * .5, u + px * 1.5 + (j % 2 ? 1 : -1) * t * px * .5, z - t * 1.2, z - t * 1.2 + 1.2, G[(t + j) % 4]); });   // 垂出框外的藤
          [9, 15, 21].forEach((z, r) => { const sb = B(.14, s0, W - .14, s1, z - .5, z, sh(wd, .06), { grain: false }); D(sb, fc, .14, W - .14, z - .5, z, sh(wd, -.12));
            if (sd) return; for (let u = .36 + (r % 2) * .3, j = 0; u < W - .36; u += .7, j++) { const pc = pcs[(r + j + sd) % 3], pt = B(u, p0, u + .2, p1, z, z + 2.2, pc, { grain: false }); D(pt, fc, u, u + .2, z + 1.6, z + 2.2, sh(pc, .18)); T(pt, u, p0, u + .2, p1, sh(pc, .16)); T(pt, u + .03, p0 + .015, u + .17, p1 - .015, '#4a3020');
              D(vp, fc, u + .02, u + .18, z + 2.2, z + 3.4, G[(r + j) % 4]); D(vp, fc, u + .06, u + .12, z + 3.4, z + 4.2, G[(r + j + 2) % 4]); } }); });   // 盆裡長出來的小葉子
        B(.06, .47, W - .06, .53, TOP - .6, TOP, sh(wd, .1));
        break;
      }
      case 'scr6': {   // 中式雕花屏風（3×1）：紫檀色（深紫褐）四扇鋸齒；下半實心的裙板（浮雕），上半鏤空的格子（真的透空，看得到後面），中間一顆金色圓形團花
        const wd = '#66382e', TOP = 28, lt = sh(wd, .2), dk = sh(wd, -.12), gd = '#b89040', gl = '#d8b860', px = 1 / 12;   // 紫檀：深紫褐（再暗會被最暗的限制換成灰藍）
        scrGeo(4).forEach(g => { const { u0, u1, v0 } = g, v1 = v0 + .08, m = (u0 + u1) / 2;
          const lo = B(u0, v0, u1, v1, 0, 12, wd, { grain: false });
          const up = scrPlane(u0, v0 + .03, u1, v0 + .05, 12, TOP);
          ['+v', '-v'].forEach(fc => {
            D(lo, fc, u0 + .1, u1 - .1, 3.6, 10.4, dk); D(lo, fc, u0 + .16, u1 - .16, 4.4, 9.6, wd); D(lo, fc, u0 + .16, u1 - .16, 9, 9.6, lt); D(lo, fc, m - .1, m + .1, 6, 8, lt); D(lo, fc, m - .04, m + .04, 5.4, 8.6, lt);   // 裙板：浮雕
            D(lo, fc, u0 + .07, u1 - .07, 1.4, 3, dk); for (let a = u0 + .12; a < u1 - .1; a += .16) D(lo, fc, a, a + px, 1.8, 2.6, lt);
            scrFrame(lo, fc, u0, u1, 12, .07, wd); D(lo, fc, u0, u1, 11.4, 12, dk);
            const b0 = u0 + .07, b1 = u1 - .07, nI = Math.round((b1 - b0) * 12), cz = 19.5, ci = (nI - 1) / 2;
            for (let z = 12, j = 0; z < TOP - 1.2; z += 1, j++) for (let ii = 0; ii < nI; ii++) { const dd = Math.hypot(ii - ci, (z + .5 - cz) * 1.1);   // 回紋格子（4×4 一格、中間一點），團花那一圈不畫格子
              if (dd < 2.9) { if (dd < 2.1) D(up, fc, b0 + ii * px, b0 + (ii + 1) * px, z, z + 1, dd < .9 ? gl : (Math.round(Math.atan2(z + .5 - cz, ii - ci) / (Math.PI / 4)) % 2 ? gd : sh(gd, -.18))); else D(up, fc, b0 + ii * px, b0 + (ii + 1) * px, z, z + 1, wd); continue; }
              if (ii % 4 === 0 || j % 4 === 0 || (ii % 4 === 2 && j % 4 === 2)) D(up, fc, b0 + ii * px, b0 + (ii + 1) * px, z, z + 1, ii % 4 === 2 && j % 4 === 2 ? lt : wd); }
            D(up, fc, u0, b0, 12, TOP, wd); D(up, fc, b1, u1, 12, TOP, wd); D(up, fc, u0, u0 + px, 12, TOP, lt); D(up, fc, u0, u1, TOP - 1.2, TOP, wd); D(up, fc, u0, u1, TOP - .4, TOP, lt); }); });
        scrHinges(4, TOP, sh(wd, .14));
        break;
      }
      case 'scr8': {   // 27 樓夜景屏風（3×1）：四扇鋸齒連成一幅城市夜景（地平線亮一點的夜空、高高低低的大樓、27 樓那棟最高、窗戶一格格亮著、一彎月亮）；晚上窗戶真的亮。背面深藍紙撒很淡的小點；扇和扇之間一顆亮亮的鉸鏈
        const fr = '#3a3430', TOP = 28, bot = 2.4, sky = z => z > 22 ? '#1c2448' : z > 18 ? '#28345e' : z > 14 ? '#364472' : z > 10 ? '#4a5482' : '#5e5c88';
        const bh = c => { const blk = Math.floor(c / 3), h = hash(blk, 27); return blk === 6 ? 15 : 3 + Math.floor(h * 8) + (blk % 4 === 1 ? 2 : 0); };
        scrLeaves(4, TOP, fr, (p, fc, a0, a1, back, i) => { const [g0, g1] = scrGlow(i, 4, a0, a1);
          if (back) { D(p, fc, a0 + .06, a1 - .06, bot, TOP - 1.2, '#2c3a60'); for (let z = bot + 1, r = 0; z < TOP - 2; z += 2, r++) for (let a = a0 + .1 + (r % 2) * .08; a < a1 - .1; a += .16) D(p, fc, a, a + 1 / 12, z, z + 1, '#3a4a74'); scrFrame(p, fc, a0, a1, TOP, .06, fr); return; }
          for (let z = bot; z < TOP - 1.2; z += 1) D(p, fc, a0 + .06, a1 - .06, z, z + 1, sky(z));
          for (let a = a0 + .06, c = Math.round(a0 * 12); a < a1 - .06; a += 1 / 12, c++) { const h = bh(c); D(p, fc, a, a + 1 / 12, bot, bot + h, (Math.floor(c / 3) % 2) ? '#161b30' : '#0f1326'); if (c % 3 === 0) D(p, fc, a, a + 1 / 12, bot + 1, bot + h, '#232a44');
            if (Math.floor(c / 3) === 6 && c % 3 === 1) { D(p, fc, a, a + 1 / 12, bot + h, bot + h + 3, '#5a5f70'); DGW(p, fc, a, a + 1 / 12, bot + h + 3, bot + h + 3.8, '#e0503a'); }
            for (let z = bot + 1.5; z < bot + h - 1; z += 2) if (c % 3 !== 2 && hash(c, Math.round(z) * 5) > .42) (a >= g0 && a + 1 / 12 <= g1 ? DGW : D)(p, fc, a, a + 1 / 12, z, z + 1, hash(c + 1, Math.round(z)) > .3 ? '#f2c96a' : '#e8e0c0'); }
          if (a0 < 2.4 && a1 > 2.4) { DGW(p, fc, a0 + .2, a0 + .4, 21.6, 25, '#f4ecc8'); D(p, fc, a0 + .3, a0 + .44, 22.4, 25.4, sky(24)); }   // 一彎月亮（第四扇）
          scrFrame(p, fc, a0, a1, TOP, .06, fr); }, { dot: '#d8c08a' });
        break;
      }
      case 'scr9': {   // 金箔屏風（3×1）：四扇鋸齒、深墨漆框、四角金屬包角；金底只在天空（一張張金箔的淡接縫、幾點亮點、金雲），山水在下半（遠山群青、近山綠青、一道流水從右邊山谷彎到左下）；自己畫的山水，不照任何名畫
        // 晚上：順著燈光方向一條斜的亮帶，離燈近的那扇（第一扇）最亮。背面紺色紙撒幾點金
        const fr = '#3a332c', TOP = 28, gold = '#d8b04a', seam = '#c99c3a', bot = 2, g2 = (u, c, w) => Math.exp(-Math.pow((u - c) / w, 2)), px = 1 / 12;
        const far = u => 9.5 + 3.4 * g2(u, .75, .45) + 2.6 * g2(u, 2.45, .4) + Math.sin(u * 9) * .4, near = u => 5.2 + 2.4 * g2(u, 1.55, .45) + 2 * g2(u, .25, .3) + 1.6 * g2(u, 2.85, .35), riv = u => 2.4 + u * 2 + Math.sin(u * 3.4) * .8, rw = u => .7 + (3 - u) * .3;
        const clouds = [[.1, .95, 17.6], [1.35, 2.15, 21.4], [2.1, 2.85, 14.4], [.55, 1.25, 23.4]];
        scrLeaves(4, TOP, fr, (p, fc, a0, a1, back, i) => { const b0 = a0 + .06, b1 = a1 - .06;
          if (back) { D(p, fc, b0, b1, bot, TOP - 1.2, '#2a3458'); for (let z = bot + 2; z < TOP - 2; z += 3) for (let a = b0 + .05; a < b1 - .05; a += px) if (hash(Math.round(a * 12), Math.round(z) + i * 7) > .9) D(p, fc, a, a + px, z, z + 1, '#c9a24a'); }
          else { const [g0, g1] = scrGlow(i, 4, b0, b1);
            D(p, fc, b0, b1, bot, TOP - 1.2, gold);
            for (let z = bot + 4; z < TOP - 1.4; z += 4) D(p, fc, b0, b1, z, z + .5, seam); for (let a = b0 + .33; a < b1 - .08; a += .33) D(p, fc, a, a + px, bot, TOP - 1.2, seam);   // 金箔一張張的接縫
            for (let a = b0; a < b1; a += px) { const u = a + px / 2, col = Math.round(u * 12);
              for (let z = Math.ceil(near(u)); z < TOP - 1.2; z += 1) { const t = col - (TOP - z) * .9; if (z >= far(u) && Math.abs(((t % 30) + 30) % 30 - 15) < 1.6) { D(p, fc, a, a + px, z, z + 1, '#ecd27a'); if (a >= g0 && a + px <= g1) (i ? DGG2 : DGG)(p, fc, a, a + px, z, z + 1, 'rgba(0,0,0,0)'); } }   // 斜亮帶（順著燈光方向）
              if (hash(col, 3 + i) > .93) { const z = 15 + Math.floor(hash(i, col) * 10); D(p, fc, a, a + px, z, z + 1, '#fff0b8'); }   // 金箔的亮點
              clouds.forEach(([c0, c1, z]) => { if (u > c0 && u < c1) { const e = Math.min(u - c0, c1 - u) < .12 ? .8 : 0; D(p, fc, a, a + px, z + e, z + 2.2 - e, '#f0d880'); D(p, fc, a, a + px, z + e, z + e + .6, '#e2bc56'); } });   // 金雲
              const f2 = far(u), n2 = near(u), r2 = riv(u), w2 = rw(u);
              D(p, fc, a, a + px, bot, f2, '#4a6a8c'); D(p, fc, a, a + px, f2 - 1, f2, '#7a96b4');   // 遠山：群青
              D(p, fc, a, a + px, bot, n2, '#4f7a58'); D(p, fc, a, a + px, n2 - 1, n2, '#86a86a');   // 近山：綠青
              if (r2 < f2 - .5) { D(p, fc, a, a + px, Math.max(bot, r2 - w2), r2 + w2, '#3a6a98'); if (col % 4 === 0) D(p, fc, a, a + px, r2, r2 + 1, '#eef2f2'); if (col % 4 === 2) D(p, fc, a, a + px, r2 - w2 + .2, r2 - w2 + 1.2, '#eef2f2'); } } }
          scrFrame(p, fc, a0, a1, TOP, .06, fr);
          [[a0, TOP - 1.6], [a1 - .14, TOP - 1.6], [a0, 0], [a1 - .14, 0]].forEach(([a, z]) => { D(p, fc, a, a + .14, z, z + 1.6, '#c9a24a'); D(p, fc, a, a + px, z, z + 1.6, '#ead07a'); }); });   // 四角金屬包角
        L(W / 2, .9, 10, 'dim'); break;
      }
      case 'scr10': {   // 霧面玻璃屏風（2×1）：兩扇深墨鐵框（四邊框、一條橫的、一條直的鐵條）配霧面玻璃，不摺；玻璃下半亮一點、上半偏灰（霧化漸層），一道斜的反光，後面的東西很淡地透出來；晚上玻璃留一點暖亮
        const ir = '#3a3530', TOP = 27, z0 = .8, fw = .06, px = 1 / 12;
        [[.03, .33], [W - .33, W - .03]].forEach(([u0, u1]) => B(u0, .28, u1, .72, 0, z0, ir));
        [[.04, W / 2 - .01], [W / 2 + .01, W - .04]].forEach(([u0, u1], h) => {
          const fl = B(u0, .45, u0 + fw, .55, z0, TOP, ir); ['+v', '-v', '+u', '-u'].forEach(fc => D(fl, fc, fc[1] === 'v' ? u0 : .45, fc[1] === 'v' ? u0 + px : .47, z0, TOP, sh(ir, .3)));
          B(u1 - fw, .45, u1, .55, z0, TOP, ir); const tr = B(u0 + fw, .45, u1 - fw, .55, TOP - .8, TOP, ir); ['+v', '-v'].forEach(fc => D(tr, fc, u0 + fw, u1 - fw, TOP - .3, TOP, sh(ir, .3))); B(u0 + fw, .45, u1 - fw, .55, z0, z0 + .8, ir);
          const g = B(u0 + fw, .47, u1 - fw, .53, z0 + .8, TOP - .8, '#e3e9e8', { glass: true, frost: .6, rim: false, grain: false }), m = (u0 + u1) / 2;
          ['+v', '-v'].forEach(fc => { for (let z = z0 + .8; z < TOP - .8; z += 1) { const t = (z - z0) / (TOP - z0); D(g, fc, u0 + fw, u1 - fw, z, z + 1, t < .5 ? `rgba(250,250,246,${(.28 - t * .4).toFixed(2)})` : `rgba(140,150,154,${((t - .5) * .36).toFixed(2)})`); }
            for (let z = 6, k = 0; z < 20; z += 1, k++) { const a = u0 + fw + .12 + k * px * .6; if (a < u1 - fw - .1) D(g, fc, a, a + px * 1.5, z, z + 1, 'rgba(255,255,255,.4)'); }   // 一道斜的反光
            D(g, fc, u0 + fw, u1 - fw, 10.6, 11.6, ir); D(g, fc, m - .04, m + .04, z0 + .8, TOP - .8, ir); SOFT(g, fc, u0 + fw, u1 - fw, z0 + .8, TOP - .8, 'soft2'); }); });
        break;
      }
      case 'scr13': {   // 黑漆螺鈿屏風（3×1）：深墨黑漆四扇鋸齒；每扇用螺鈿鑲一段花鳥，四扇連起來是一枝開花的枝條、兩隻小鳥（自己畫的通用花鳥，不照任何作品）。
        //   貝殼是珍珠白／銀白，同一片裡點幾顆 1 像素的淡藍、淡粉、淡綠虹彩；每扇一道直的亮漆反光、四角黃銅包角、上緣一條細亮漆線；晚上花鳥壓暗到接近漆色，只留左邊幾顆亮點（米白帶一點粉或青）
        const lac = '#3a3430', pnl = '#2e2a28', px = 1 / 12, TOP = 28, bot = 2, brass = '#c9a24a';
        const ART = [['......', '......', '......', '..PP..', '.PYP..', '..PP.T', '....TT', '...SS.', '..S...', '.S..PP', 'S..PYP', 'S...PP', '.S.T..', '.STT..', '..S...', '..S...', '..S...', '..S...', '......', '......'], ['......', '......', '.WW...', 'WWWk..', '.WWWY.', '..WWT.', '...TT.', '...T..', 'SSSSSS', '...S..', '..T...', '.TT...', '......', '..PP..', '.PYP..', '..PP..', '...T..', '......', '......', '......'], ['......', '....PP', '...PYP', '....PP', '..TS..', '.T.S..', '...S..', 'SSS...', '......', '......', '.WW...', 'WYWW..', '.WW.T.', '...TT.', '......', '..PP..', '.PYPS.', '..PPS.', '...S..', '......'], ['.....W', 'W...WW', 'WW.WW.', '.WWWk.', '..WWWY', '...TT.', '...T..', '......', '......', '.PP...', 'PYPS..', '.PPS..', '...S..', '..TS..', '.TTS..', '...S..', '...S..', '......', '......', '......']];   // 每扇 6×20（從上往下）：S 枝、P 花瓣、Y 花心、T 葉／尾巴、W 鳥身、k 眼
        const DAY = { S: '#b8b2a8', P: '#f2eee6', Y: '#f2dcb0', T: '#dce6e2', W: '#f6f2ea', k: '#1e1a18' }, IRI = ['#c4e0ee', '#f2cad6', '#cfe8d2'];
        const NIT = { S: '#4a443e', P: '#5a524c', Y: '#5a524c', T: '#4e4a46', W: '#5e5650', k: '#1e1a18' };
        let lit = 0;
        scrLeaves(4, TOP, lac, (p, fc, a0, a1, back, i) => { const b0 = a0 + .06, b1 = a1 - .06;
          D(p, fc, b0, b1, bot, TOP - 1.2, pnl);
          if (!back) { const ax = Math.round(((a0 + a1) / 2 - 3 * px) * 12) / 12;
            ART[i].forEach((row, r) => [...row].forEach((ch, c) => { if (!DAY[ch]) return; const a = ax + c * px, z = TOP - 3 - (r + 1), h = hash(c + i * 7, r * 3 + 1);
              let col = night ? NIT[ch] : h > .82 && ch !== 'k' && ch !== 'S' ? IRI[Math.floor(h * 97) % 3] : DAY[ch];
              D(p, fc, a, a + px, z, z + 1, col);
              if (night && i < 2 && ch !== 'k' && ch !== 'S' && lit < 6 && h > .7) { lit++; p.dec[p.dec.length - 1].col = ['#f2e8e0', '#f4dde4', '#dff0ec'][lit % 3]; p.dec[p.dec.length - 1].glow = 'pearl'; } }));   // 晚上：左邊（朝燈那側）最多 6 顆亮點
          } else D(p, fc, b0 + .08, b1 - .08, bot + 1, TOP - 2.2, sh(pnl, .06));
          D(p, fc, b0 + .1, b0 + .1 + px, bot + 2, TOP - 3, sh(pnl, .3));   // 一道直的亮漆反光
          scrFrame(p, fc, a0, a1, TOP, .06, lac); D(p, fc, a0, a1, TOP - .3, TOP, sh(lac, .45));   // 上緣一條細亮漆線
          [[a0, TOP - 1.4], [a1 - 2 * px, TOP - 1.4], [a0, 0], [a1 - 2 * px, 0]].forEach(([a, z]) => { D(p, fc, a, a + 2 * px, z, z + 1.4, brass); D(p, fc, a, a + px, z, z + 1.4, '#e8cc80'); }); }, { dot: '#c9a87a' });   // 四角黃銅包角
        L(W / 2, .9, 10, 'dim'); break;
      }
      case 'scr14': {   // 刺繡花鳥座屏（2×1）：一整片大座屏（不摺）；紅木（偏紅的深褐，跟紫檀的中式雕花分開）：左右兩個分開的墩子（腳）、兩根立柱前後各一片小站牙，中間一條雕花牙板（牙板下透空看得到地板），屏心下面一條窄的雕花縧環板；
        //   屏心米白絹布：枝條從左下往右上斜長（1 像素連續線）、牡丹在左下、小鳥停在右上枝頭（小圖也是同一張，所以構圖照小圖讀得出來設計）；背面絹布淡淡透出正面的輪廓；晚上絹布回到米色、繡線保留約六成的顏色
        const rw = '#7a3a2a', lt = sh(rw, .22), dk = sh(rw, -.15), silk = '#f2ece0', px = 1 / 12, TOP = 30, pu0 = .1, pu1 = W - .1, z0 = 7;
        [[.06, .46], [W - .46, W - .06]].forEach(([u0, u1]) => { const ft = B(u0, .2, u1, .8, 0, 1.2, rw); T(ft, u0, .2, u1, .8, lt); ['+v', '-v'].forEach(fc => { D(ft, fc, u0, u1, 0, .4, dk); D(ft, fc, u0 + .06, u1 - .06, .6, .9, lt); }); });   // 兩個墩子
        [[pu0, pu0 + .12], [pu1 - .12, pu1]].forEach(([u0, u1]) => { const po = B(u0, .44, u1, .56, 1.2, TOP, rw); ['+v', '-v'].forEach(fc => D(po, fc, u0, u0 + px, 1.2, TOP, lt));
          [[.56, .68, .62], [.32, .44, .38]].forEach(([v0, v1, vm], k) => { B(u0, k ? v0 : .56, u1, k ? .44 : v1, 1.2, 2.4, dk, { grain: false }); B(u0, k ? vm : .56, u1, k ? .44 : vm, 2.4, 3.6, dk, { grain: false }); }); });   // 立柱、前後兩片站牙（兩階的小三角）
        const ap = B(pu0 + .12, .46, pu1 - .12, .54, 3.8, 4.8, rw, { grain: false }); ['+v', '-v'].forEach(fc => { D(ap, fc, pu0 + .12, pu1 - .12, 3.8, 4.2, dk); for (let a = pu0 + .3; a < pu1 - .3; a += .3) D(ap, fc, a, a + 2 * px, 4.2, 4.6, lt); });   // 雕花牙板（下面透空）
        const yb = B(pu0 + .12, .46, pu1 - .12, .54, 4.8, z0, dk, { grain: false }); ['+v', '-v'].forEach(fc => { D(yb, fc, pu0 + .12, pu1 - .12, z0 - .4, z0, rw); for (let a = pu0 + .24; a < pu1 - .24; a += .22) D(yb, fc, a, a + 2 * px, 5.2, 6, lt); });   // 縧環板（牙板下面 1.2～3.8 透空，看得到地板）
        const p = B(pu0 + .12, .45, pu1 - .12, .55, z0, TOP - 1, rw, { grain: false }), b0 = pu0 + .12 + px, b1 = pu1 - .12 - px, zb = z0 + 1, zt = TOP - 2;
        const tr = B(pu0 - .02, .43, pu1 + .02, .57, TOP - 1, TOP, rw); ['+v', '-v'].forEach(fc => D(tr, fc, pu0 - .02, pu1 + .02, TOP - .4, TOP, lt));   // 頂上橫木
        ['+v', '-v'].forEach(fc => { D(p, fc, b0, b1, zb, zt, night ? '#ffeec8' : fc === '+v' ? silk : sh(silk, -.04)); SOFT(p, fc, b0, b1, zb, zt, 'c:#9a7a50'); });   // 晚上絹布偏暖（調暗以後回到米色）
        const ART = [
          '.................', '.................', '.............BB..', '............BBoK.', '..........bbbBB..',
          '.............SSS.', '............SG...', '...........S.Gg..', '..........S.G....', '.........GS......',
          '.QQQQ....SGg.....', 'QPPPPQ..S........', 'QPPYPQ.S.........', 'QPPPPQS..QP......', '.QPPQGS..P.......',
          '.....SGG.........', '....S............', '...S.............', '.................'];   // 17×19（從上往下）：P 粉、Q 深粉、Y 花心、G 葉、g 深綠、S 枝、B 鳥、b 翅膀尾巴、o 眼、K 嘴
        const CM = { P: '#ec9cae', Q: '#d06a80', Y: '#ecc860', G: '#86b070', g: '#557f50', S: '#7a5a3a', B: '#7aa8d0', b: '#4a74a8', o: '#2a2622', K: '#e0a040' };
        const a0 = Math.round(((b0 + b1) / 2 - 8.5 * px) * 12) / 12, top = zt - .6, n0 = p.dec.length;
        bmp(p, '+v', a0, top, ART, CM);
        if (night) p.dec.slice(n0).forEach(d => { if (d.col !== CM.o && d.col !== CM.S) d.glow = 'c:' + d.col; });   // 晚上繡線保留約六成的顏色
        bmp(p, '-v', a0, top, ART.map(r => [...r].reverse().join('')), Object.fromEntries(Object.keys(CM).map(k => [k, 'rgba(150,130,110,.22)'])));   // 背面：淡淡透出正面的輪廓（左右反過來）
        break;
      }
      // ===== 2026-12-09 陸「三層豪宅」的家具（企劃第五節）：戶外 ot1～ot11、三樓 cl1～cl7 =====
      // FNP：在家具自己的座標畫一塊多邊形（斜的面：躺椅椅背、陽傘傘面、涼亭紗、泳圈），pts 是 [u, v, z]；跟著轉方向
      case 'ot1': {   // 柚木躺椅（1×3，背在 v = 0 那頭；第一輪審稿從 1×2 改長）：柚木框、四隻腳、一條條橫條；坐墊（白或藍白條紋）；斜椅背頂端往上露一截（背對時才不像小桌子）
        const tk = '#a8784a', SW = f.colors[c].sw, stripe = C.a === '藍白條紋', L3 = 2.92;
        legs(.12, .14, .88, L3 - .04, 4, sh(tk, -.25), .1);
        const fr = B(.08, .08, .92, L3, 4, 5.5, tk, { grain: false }); for (let v = .3; v < L3 - .05; v += .22) T(fr, .1, v, .9, v + .05, sh(tk, -.28));
        const cs = B(.14, .95, .86, L3 - .06, 5.5, 7, stripe ? '#f2efe6' : SW); if (stripe) for (let u = .2; u < .86; u += .17) T(cs, u, .95, u + .085, L3 - .06, SW); D(cs, '+v', .14, .86, 5.5, 6, sh(SW, -.2));
        FNP([[.12, .12, 5.5], [.88, .12, 5.5], [.88, .95, 6.5], [.12, .95, 6.5]], sh(tk, -.12), .5, .5);
        FNP([[.12, .1, 19], [.88, .1, 19], [.88, .92, 7], [.12, .92, 7]], stripe ? '#f2efe6' : SW, .5, .5, 7, 12);
        if (stripe) [.22, .5, .78].forEach(u => FNP([[u - .07, .1, 19], [u + .07, .1, 19], [u + .07, .92, 7], [u - .07, .92, 7]], SW, u, .5, 7, 12));
        FNP([[.1, .04, 22], [.9, .04, 22], [.9, .12, 19], [.1, .12, 19]], tk, .5, .08, 19, 3);   // 椅背頂端往上露 3 顆的柚木框
        FNP([[.1, .04, 22], [.9, .04, 22], [.9, .06, 21.4], [.1, .06, 21.4]], sh(tk, .15), .5, .05, 21, 1);
        B(.08, .9, .16, 1.1, 5.5, 9, sh(tk, -.1)); B(.84, .9, .92, 1.1, 5.5, 9, sh(tk, -.1));   // 扶手的支架
        break;
      }
      case 'ot2': {   // 泳池大陽傘（2×2）：灰色水泥座、白色直桿、八片傘面（藍白條紋一片藍一片白）、傘頂一顆小圓頂、傘緣一圈垂邊
        const SW = f.colors[c].sw, two = C.a === '藍白條紋', R0 = .98, zE = 29, zA = 37;
        const bs = B(.72, .72, 1.28, 1.28, 0, 1.6, '#8e8a84'); T(bs, .78, .78, 1.22, 1.22, '#a39e95'); B(.96, .96, 1.04, 1.04, 1.6, zA - 1, '#e9e3d6');
        for (let k2 = 0; k2 < 8; k2++) { const a0 = k2 / 8 * Math.PI * 2, a1 = (k2 + 1) / 8 * Math.PI * 2, p0 = [1 + Math.cos(a0) * R0, 1 + Math.sin(a0) * R0, zE], p1 = [1 + Math.cos(a1) * R0, 1 + Math.sin(a1) * R0, zE];
          const lit = Math.sin((a0 + a1) / 2) > -.2 && Math.cos((a0 + a1) / 2) > -.6, col = two ? (k2 % 2 ? '#f2efe6' : SW) : SW;
          FNP([p0, p1, [1, 1, zA]], lit ? sh(col, .06) : sh(col, -.12), 1 + Math.cos((a0 + a1) / 2) * .6, 1 + Math.sin((a0 + a1) / 2) * .6, zE, 8);
          FNP([p0, p1, [p1[0], p1[1], zE - 2], [p0[0], p0[1], zE - 2]], sh(col, -.2), 1 + Math.cos((a0 + a1) / 2) * R0, 1 + Math.sin((a0 + a1) / 2) * R0, zE - 2, 2); }
        B(.95, .95, 1.05, 1.05, zA - 1, zA + 1.2, '#e9e3d6');
        break;
      }
      case 'ot3': {   // 戶外 L 型沙發組（5×4；第一輪審稿從 4×3 放大）：深灰鋁框、厚坐墊（灰白或沙色）、靠墊、轉角一張（2026-12-10：L 形佔地，原本前面的柚木矮桌拿掉）
        const SW = f.colors[c].sw, al = '#5a5f63', seat = 7, hi = 15 + (rot === 2 || rot === 3 ? 4 : 0), LW = 5, LH = 4;   // 方向 2、3 椅背加高 4 顆（同室內款）
        const base = (u0, v0, u1, v1) => { const b = B(u0, v0, u1, v1, 0, 5, al); D(b, '+v', u0, u1, 0, 1, sh(al, -.3)); D(b, '+u', v0, v1, 0, 1, sh(al, -.3)); };
        base(.05, .05, LW - .05, 1.05); base(.05, 1.05, 1.05, LH - .05);   // 長邊靠 v = 0，短邊靠 u = 0
        B(.05, .05, LW - .05, .35, 5, hi, al); B(.05, .35, .35, LH - .05, 5, hi, al);   // 椅背
        B(LW - .32, .35, LW - .05, 1.05, 5, 10, al); B(.35, LH - .35, 1.05, LH - .05, 5, 10, al);   // 扶手
        for (let i = 0; i < 4; i++) { const u0 = .4 + i * 1.08; B(u0, .38, u0 + 1.03, 1.02, 5, seat, SW); B(u0 + .05, .4, u0 + .98, .96, seat, seat + 1, sh(SW, .08)); B(u0 + .05, .38, u0 + .98, .62, seat + 1, hi - 1, sh(SW, .04)); }
        for (let i = 0; i < 3; i++) { const v0 = 1.08 + i * .86; B(.38, v0, 1.02, v0 + .82, 5, seat, SW); B(.4, v0 + .04, .98, v0 + .78, seat, seat + 1, sh(SW, .08)); B(.38, v0 + .04, .62, v0 + .78, seat + 1, hi - 1, sh(SW, .04)); }
        [[.7, .45, '#7d9a8c'], [3.2, .45, '#e0903a'], [.45, 2.5, '#5f80a8']].forEach(([u, v, pc]) => B(u, v, u + .45, v + .22, seat + 1, seat + 5, pc));   // 抱枕
        // 2026-12-10：前面的柚木矮桌拿掉，圍起來那塊（L 形佔地）讓玩家自己擺茶几、火盆桌
        break;
      }
      case 'ot4': {   // 白紗涼亭（4×4；第一輪審稿從 3×3 放大）：四根白色柱子、上面一圈橫梁和平平的頂、頂上掛一盞小燈；四邊垂下白紗（晚上透暖光）；裡面一張日光床
        const P0 = .12, P1 = 3.88, top = 36, wh = '#f6f3ec', G = { glass: true, rim: false, grain: false };
        [[P0, P0], [P1 - .14, P0], [P0, P1 - .14], [P1 - .14, P1 - .14]].forEach(([u, v]) => { B(u - .02, v - .02, u + .16, v + .16, 0, 1, '#d6d1c7'); B(u, v, u + .14, v + .14, 1, top, wh); });
        const bed = B(.7, .75, 3.3, 3.25, 0, 5, '#d6d1c7'); D(bed, '+v', .7, 3.3, 0, 1, '#a8a296');
        const mt = B(.75, .8, 3.25, 3.2, 5, 8, '#fbf8f1'); T(mt, .75, .8, 3.25, .85, '#e9e3d6');
        B(.95, .95, 1.85, 1.3, 8, 10.5, '#efe6d2'); B(2.15, .95, 3.05, 1.3, 8, 10.5, '#efe6d2'); B(1.05, 2.2, 2.95, 2.95, 8, 8.8, '#cfe0ea');   // 枕頭、一條淡藍毯子
        B(P0 - .04, P0 - .04, P1 + .04, P0 + .1, top, top + 2, wh); B(P0 - .04, P1 - .18, P1 + .04, P1 - .04, top, top + 2, wh); B(P0 - .04, P0 - .04, P0 + .1, P1 + .04, top, top + 2, wh); B(P1 - .18, P0 - .04, P1 - .04, P1 + .04, top, top + 2, wh);
        B(P0 + .1, P0 + .1, P1 - .18, P1 - .18, top + 1.2, top + 1.8, '#ffffff', Object.assign({ frost: .55 }, G));
        B(1.96, 1.96, 2.04, 2.04, top - 4, top + 1, '#c9a24a'); const lp = B(1.85, 1.85, 2.15, 2.15, top - 7, top - 4, '#f6e7b0'); DGW(lp, '+v', 1.85, 2.15, top - 7, top - 4, '#fff0c4'); DGW(lp, '+u', 1.85, 2.15, top - 7, top - 4, '#ffe8b0'); L(2, 2, top - 6, 'warm');   // 頂上一盞小燈
        const veil = (b) => { const p2 = B(...b); SOFT(p2, '+v', b[0], b[2], b[4], b[5], 'soft2'); SOFT(p2, '+u', b[1], b[3], b[4], b[5], 'soft2'); };   // 紗：晚上透一點暖光
        veil([P0 + .14, P0 + .02, P1 - .14, P0 + .06, 2, top, '#ffffff', Object.assign({ frost: .32 }, G)]);
        veil([P0 + .02, P0 + .14, P0 + .06, P1 - .14, 2, top, '#ffffff', Object.assign({ frost: .32 }, G)]);
        [[P0 + .16, P0 + .6], [P1 - .6, P1 - .16]].forEach(([a0, a1]) => { veil([a0, P1 - .12, a1, P1 - .08, 4, top, '#ffffff', Object.assign({ frost: .6 }, G)]); veil([P1 - .12, a0, P1 - .08, a1, 4, top, '#ffffff', Object.assign({ frost: .6 }, G)]); });
        break;
      }
      case 'ot5': {   // 泳池邊吧檯（3×2，背貼 v = 0）：柚木（或白）檯身、檯面一條石材、後面一排酒瓶層架；前面兩張高腳椅（黑鐵腳、柚木圓坐墊）
        const SW = f.colors[c].sw, wd = C.a === '白' ? '#efe9dc' : '#a8784a', bh = 14;
        const sh2 = B(.1, .05, W - .1, .35, 14, 24, sh(wd, -.15)); D(sh2, '+v', .15, W - .15, 18.5, 19.2, sh(wd, -.35));
        [[.3, 19.2, ['#3f6b55', '#c9a54e', '#7d5a3a', '#e9e3d6', '#45557a']], [.3, 14, ['#a8473c', '#e9e3d6', '#3f6b55', '#c9a54e']]].forEach(([u0, z0, cs]) => cs.forEach((bc, i) => B(u0 + i * .5, .12, u0 + i * .5 + .14, .26, z0, z0 + 4, bc)));
        const b = B(.1, .4, W - .1, 1.0, 0, bh, wd); for (let u = .3; u < W - .2; u += .25) D(b, '+v', u, u + .04, 1, bh - 1, sh(wd, -.18)); D(b, '+v', .1, W - .1, 0, 1, sh(wd, -.35));
        const tp = B(.05, .35, W - .05, 1.08, bh, bh + 1.2, '#e6e1d6'); T(tp, .1, .4, W - .1, .5, '#f6f3ec');
        B(.8, .55, .95, .7, bh + 1.2, bh + 4, '#cfe6ea', { glass: true }); B(1.9, .5, 2.2, .75, bh + 1.2, bh + 3, '#f0c24a');   // 一杯飲料、一盤檸檬
        [.75, 2.25].forEach(u => { B(u - .04, 1.45, u + .04, 1.53, 0, 10, '#3d4246'); B(u - .2, 1.3, u + .2, 1.7, 3, 3.6, '#3d4246'); const st = B(u - .22, 1.27, u + .22, 1.73, 10, 11.5, '#a8784a'); T(st, u - .18, 1.31, u + .18, 1.69, '#ba8556'); });
        break;
      }
      case 'ot6': {   // 火盆桌（2×2）：方形石材桌，桌面中間一道長火槽（黑色碎石）、三團尖頂火焰（外橘、中黃、底部一點藍白，高低錯開、會閃）；晚上桌面和周圍一圈暖橘光（第一輪審稿）
        const SW = f.colors[c].sw, b = B(.1, .1, 1.9, 1.9, 0, 10, SW); D(b, '+v', .1, 1.9, 0, 1, sh(SW, -.3)); D(b, '+u', .1, 1.9, 0, 1, sh(SW, -.3)); for (let z = 3; z < 10; z += 3) { D(b, '+v', .1, 1.9, z, z + .4, sh(SW, -.12)); D(b, '+u', .1, 1.9, z, z + .4, sh(SW, -.12)); }
        const tp = B(.05, .05, 1.95, 1.95, 10, 11.5, sh(SW, .12)); T(tp, .45, .8, 1.55, 1.2, '#2a2622'); T(tp, .5, .85, 1.5, 1.15, '#3d3832');
        const fl6 = [], t0 = Date.now() / 160, flame = (x, fa, fb, hh, w, bright) => { for (let v = 0; v < hh; v++) { const t = v / hh, hw = Math.max(0, Math.round(w * (1 - t * t) - .3)); for (let u = -hw; u <= hw; u++) { const edge = Math.abs(u) >= hw - .5 && hw > 0; x.fillStyle = v < 1 && Math.abs(u) <= 1 ? (bright ? '#e8f4ff' : '#bcd8f0') : edge || t > .7 ? (bright ? '#ff8a2c' : '#e8702a') : t > .35 ? (bright ? '#ffc23c' : '#f2a63a') : (bright ? '#ffe680' : '#f6d060'); x.fillRect(fa + u, fb - v, 1, 1); } } };
        FN(1, 1, 11.5, 9, (x, a, b2, nt2, P) => { fl6.length = 0; [[.68, 7, 2], [1, 10, 3], [1.32, 6, 2]].forEach(([u, hh, w], k2) => { const [fa, fb] = P(u, 1, 11.5), h2 = hh + Math.round(Math.sin(t0 + k2 * 2.1) * 1.2); fl6.push([Math.round(fa), Math.round(fb), h2, w]); flame(x, Math.round(fa), Math.round(fb), h2, w, nt2); }); });
        parts[parts.length - 1].glow = x => fl6.forEach(([fa, fb, hh]) => fireGlow(x, fa, fb - hh / 2, 9));   // 第二輪審稿：火焰跟家具一起照前後畫，最後那層只放光暈（前面的家具擋得到）
        L(1, 1, 13, 'fire');
        break;
      }
      case 'ot7': {   // 戶外淋浴柱（1×1）：方柱（柚木或不鏽鋼）、頂上往前伸的大方形蓮蓬頭、中間一個把手；底下一塊排水格柵
        const SW = f.colors[c].sw, steel = C.a === '不鏽鋼';
        const gr = B(.1, .1, .9, .9, 0, .8, '#8e8a84'); for (let u = .18; u < .85; u += .12) T(gr, u, .15, u + .05, .85, '#5a5f63');
        const col = B(.38, .2, .62, .42, .8, 34, SW, { grain: !steel }); if (!steel) for (let z = 4; z < 34; z += 5) D(col, '+v', .38, .62, z, z + .4, sh(SW, -.2));
        B(.4, .22, .6, .7, 32, 34, steel ? '#c3c8c9' : '#8e9396'); const hd = B(.34, .55, .66, .85, 31, 32, '#8e9396'); T(hd, .36, .57, .64, .83, '#6b7075');
        B(.44, .42, .56, .5, 16, 18, '#c3c8c9'); B(.48, .46, .52, .58, 16.5, 17.5, '#8e9396');
        break;
      }
      case 'ot8': {   // 充氣火鶴泳圈（1×1）：粉紅（或金色）甜甜圈形的泳圈、前面立起來一隻火鶴的長脖子和頭（黑嘴尖）、後面一小截尾巴
        const SW = f.colors[c].sw, dk = sh(SW, -.18), lt = sh(SW, .25);
        FN(.5, .5, 0, 4, (x, a, b2, nt2, P) => { const ring = (r, z, col) => { const pts = []; for (let k2 = 0; k2 < 24; k2++) { const t = k2 / 24 * Math.PI * 2; pts.push(P(.5 + Math.cos(t) * r, .5 + Math.sin(t) * r, z)); } poly(x, pts, col); };
          ring(.42, 0, dk); ring(.42, 2.4, SW); ring(.3, 3.2, lt); ring(.2, 3.2, '#5fa8b8'); ring(.14, 3.2, '#4f98a8'); });
        FN(.5, .75, 3, 14, (x, a, b2, nt2, P) => { const [u, v] = P(.5, .78, 2); const R2 = (dx, dy, w, h, col) => { x.fillStyle = col; x.fillRect(Math.round(u) + dx, Math.round(v) + dy, w, h); };
          R2(-1, -9, 2, 9, SW); R2(-1, -9, 1, 9, lt); R2(0, -12, 2, 3, SW); R2(-1, -13, 4, 2, SW); R2(-1, -13, 1, 1, lt); R2(2, -12, 2, 1, '#f2efe6'); R2(3, -12, 1, 1, '#2c2c2c'); R2(1, -13, 1, 1, '#2c2c2c'); });
        FN(.5, .2, 3, 3, (x, a, b2, nt2, P) => { const [u, v] = P(.5, .14, 3); x.fillStyle = dk; x.fillRect(Math.round(u) - 1, Math.round(v) - 2, 3, 2); });
        break;
      }
      case 'ot9': case 'ot10': {   // 橄欖樹、檸檬樹盆栽（1×1）：大陶盆（或白盆）、細樹幹、一團團葉子（第一輪審稿：樹冠縮在 1 格以內，兩棵並排才分得開）；橄欖是銀綠葉配深紫小果，檸檬是亮綠葉配三顆黃檸檬
        const SW = f.colors[c].sw, lemon = k === 'ot10'; pot(.5, .5, .3, 8, SW);
        B(.47, .47, .53, .53, 8, 17, '#7c5a3a');
        FN(.5, .5, 17, 13, (x, a, b2) => { const lv = lemon ? ['#4f8a3a', '#6aa848', '#3d6e2c'] : ['#8ea47a', '#a8b890', '#6f8460'];
          [[-3, -3, 4], [3, -4, 4], [0, -8, 5], [-2, -11, 3], [3, -11, 3]].forEach(([dx, dy, r], n) => { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) { if (xx * xx / (r * r) + yy * yy / (r * r) > 1) continue; const h = hash(xx + n * 9 + a, yy + b2); x.fillStyle = yy < -r * .3 && xx < 0 ? lv[1] : h > .8 ? lv[2] : lv[0]; x.fillRect(a + dx + xx, b2 + dy + yy, 1, 1); } });
          (lemon ? [[-3, -2, '#f2d24a'], [4, -5, '#f2d24a'], [1, -10, '#e8c33a']] : [[-2, -4, '#4a3a5e'], [3, -7, '#4a3a5e'], [4, -10, '#5a4a6e'], [-2, -10, '#4a3a5e']]).forEach(([dx, dy, fc]) => { x.fillStyle = fc; x.fillRect(a + dx, b2 + dy, lemon ? 2 : 1, 2); if (lemon) { x.fillStyle = '#fff3a8'; x.fillRect(a + dx, b2 + dy, 1, 1); } }); });
        break;
      }
      case 'ot11': {   // 木樁燈串（3×1，哪裡都能擺；第一輪審稿從「女兒牆燈串」改）：三根木樁各站在自己那一格中間、底下一個小方盆配重座（甲板不能挖洞），中間垂下兩段弧線的電線、一顆顆小燈泡；晚上燈泡亮、每顆一圈淡暖光、底下地板淡淡亮
        // 兩組頭尾接在一起（2026-12-10 使用者；第二輪審稿：柱子照舊每組三根、等距）：接頭那段繩子補上（join.s / join.e 是 'own' 的那組畫，從自己的頭尾那根拉到對方那根），燈串接成一條
        const SW = f.colors[c].sw, multi = C.a === '彩色', jS = join && join.s, jE = join && join.e, P2 = [.5, 1.5, 2.5], zt = 26;
        const SEG = [[.5, 1.5], [1.5, 2.5]]; if (jS === 'own') SEG.unshift([-.5, .5]); if (jE === 'own') SEG.push([2.5, 3.5]);
        P2.forEach(u => { const pb = B(u - .2, .3, u + .2, .7, 0, 3, '#8e8a84'); T(pb, u - .16, .34, u + .16, .66, '#5e4c3e'); B(u - .05, .45, u + .05, .55, 3, zt + 1, '#7c5a3a'); });
        const bulbs = []; SEG.forEach(([u0, u1], s2) => { for (let t = 0; t <= 1.0001; t += .125) { const u = u0 + (u1 - u0) * t, z = zt - 5 * Math.sin(Math.PI * t); bulbs.push([u, z, (s2 * 9 + Math.round(t * 8))]); } });
        const lit11 = [];
        FN(1.5, .5, 18, 10, (x, a, b2, nt2, P) => { lit11.length = 0; x.fillStyle = '#3d3a35'; SEG.forEach(([u0, u1]) => { for (let t = 0; t <= 1; t += .02) { const u = u0 + (u1 - u0) * t, z = zt - 5 * Math.sin(Math.PI * t), [sx, sy] = P(u, .5, z); x.fillRect(Math.round(sx), Math.round(sy), 1, 1); } });
          bulbs.forEach(([u, z, n]) => { if (n % 2) return; const [sx, sy] = P(u, .5, z - 1.5), bc = multi ? ['#e0442e', '#f0c24a', '#5fc66a', '#4fb6e0'][(n / 2) % 4] : '#f6e7b0'; lit11.push([Math.round(sx), Math.round(sy), bc]); x.fillStyle = sh(bc, -.15); x.fillRect(Math.round(sx), Math.round(sy), 1, 2); x.fillStyle = '#5a5650'; x.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 1); }); });
        parts[parts.length - 1].glow = x2 => lit11.forEach(([sx, sy, bc]) => { x2.save(); x2.globalCompositeOperation = 'lighter'; const g = x2.createRadialGradient(sx + .5, sy + 1, 0, sx + .5, sy + 1, 5); g.addColorStop(0, 'rgba(255,220,150,.35)'); g.addColorStop(1, 'rgba(255,220,150,0)'); x2.fillStyle = g; x2.fillRect(sx - 5, sy - 4, 11, 11); x2.restore(); x2.fillStyle = sh(bc, .35); x2.fillRect(sx, sy, 1, 2); x2.fillStyle = '#ffffff'; x2.fillRect(sx, sy, 1, 1); });   // 晚上燈泡亮、一圈淡暖光
        L(1, .5, 22, 'string'); L(2, .5, 22, 'string');   // 燈串下面那格地板淡淡亮
        break;
      }
      case 'cl1': {   // 衣帽間中島（3×2；第一輪審稿從 2×2 放大）：抽屜櫃（胡桃木或白）、一排排抽屜和金色小把手；頂上一層玻璃展示（跟展示櫃一樣放藏品）、深色絨布底
        const SW = f.colors[c].sw, wd = C.a === '白' ? '#efe9dc' : '#6e4a30', hz = 13, CW = 3;
        const b = B(.08, .08, CW - .08, 1.92, 0, hz, wd, { grain: C.a !== '白' }); D(b, '+v', .08, CW - .08, 0, 1, sh(wd, -.35)); D(b, '+u', .08, 1.92, 0, 1, sh(wd, -.35));
        for (let r2 = 0; r2 < 3; r2++) { for (let c2 = 0; c2 < 3; c2++) { const a0 = .14 + c2 * .92, z0 = 1.6 + r2 * 3.7; D(b, '+v', a0, a0 + .86, z0, z0 + 3.3, sh(wd, .06)); D(b, '+v', a0 + .35, a0 + .5, z0 + 1.3, z0 + 2, '#c9a24a'); }
          for (let c2 = 0; c2 < 2; c2++) { const a0 = .14 + c2 * .89, z0 = 1.6 + r2 * 3.7; D(b, '+u', a0, a0 + .83, z0, z0 + 3.3, sh(wd, .06)); D(b, '+u', a0 + .34, a0 + .49, z0 + 1.3, z0 + 2, '#c9a24a'); } }
        const tp = B(.04, .04, CW - .04, 1.96, hz, hz + 1, sh(wd, .1)); T(tp, .15, .15, CW - .15, 1.85, '#3a2f4a');
        B(.04, .04, CW - .04, 1.96, hz + 5, hz + 5.6, '#dfeef2', { glass: true });
        [[.06, .06], [CW - .12, .06], [.06, 1.88], [CW - .12, 1.88]].forEach(([u, v]) => B(u, v, u + .06, v + .06, hz + 1, hz + 5, '#c9a24a'));
        parts.push({ t: 'case', u0: .2, v0: .2, u1: CW - .2, v1: 1.8, z0: hz + 1, z1: hz + 5, rows: 1, hh: 6 });
        break;
      }
      case 'cl2': {   // 整面鞋牆（3×1，靠牆）：白（或胡桃木）框，五層往前傾的斜層板，鞋子成雙側放看得出鞋形（白球鞋、細跟高跟鞋、高筒靴、樂福鞋），每層下緣一條暖色燈條（晚上亮）；第一輪審稿：原本像書櫃
        const SW = f.colors[c].sw, wd = C.a === '胡桃木' ? '#6e4a30' : '#efe9dc', top = 40, n = 5, bk = C.a === '胡桃木' ? '#4e3220' : '#ddd6c8';
        const b = B(.05, .05, W - .05, .3, 0, top, wd); D(b, '+v', .12, W - .12, 1, top - 1, bk);
        B(.05, .05, .14, .9, 0, top, wd); B(W - .14, .05, W - .05, .9, 0, top, wd); B(.05, .05, W - .05, .9, top - 1, top, wd); B(.05, .3, W - .05, .9, 0, 1.2, sh(wd, -.1));   // 兩側板、頂板、踢腳
        const shoe = (u, v, z, kind2, col, pair) => {   // 側放的一隻鞋：u 是鞋尖往右；回傳要畫的幾塊
          if (kind2 === 0) { B(u, v, u + .3, v + .12, z, z + 1, '#f2efe6'); B(u, v, u + .16, v + .12, z + 1, z + 2.4, col); B(u + .14, v, u + .3, v + .12, z + 1, z + 1.8, col); }   // 球鞋：白鞋底、低低的鞋身
          if (kind2 === 1) { B(u, v, u + .08, v + .1, z, z + .8, col); B(u + .06, v, u + .3, v + .1, z + .8, z + 1.6, col); B(u + .02, v, u + .05, v + .1, z, z + 2, sh(col, -.25)); B(u + .2, v, u + .3, v + .1, z, z + 1, col); }   // 細跟高跟鞋：後面一根細跟、前面低
          if (kind2 === 2) { B(u, v, u + .26, v + .12, z, z + .8, sh(col, -.3)); B(u, v, u + .12, v + .12, z + .8, z + 4.6, col); B(u + .1, v, u + .26, v + .12, z + .8, z + 1.8, col); }   // 高筒靴：後面一截高筒
          if (kind2 === 3) { B(u, v, u + .3, v + .12, z, z + .6, sh(col, -.35)); B(u + .02, v, u + .28, v + .12, z + .6, z + 1.6, col); }   // 樂福鞋
        };
        const KS = [[0, '#f2efe6'], [1, '#a8473c'], [2, '#6e4a30'], [0, '#e9e3d6'], [3, '#3d4246'], [1, '#2c2c2c'], [2, '#3d4246'], [3, '#a8683a'], [1, '#e0a8b0'], [0, '#5f80a8']];
        for (let r2 = 0; r2 < n; r2++) { const z0 = 2 + r2 * (top - 3) / n;
          const sf = B(.14, .3, W - .14, .9, z0, z0 + .6, sh(wd, .05)); D(sf, '+v', .14, W - .14, z0 - .6, z0, '#e8c873'); DGW(sf, '+v', .14, W - .14, z0 - .6, z0, '#ffd890');   // 斜層板＋下緣一條燈條
          for (let i = 0; i < 4; i++) { const [k2, col] = KS[(i + r2 * 3) % KS.length]; if (hash(i, r2 + 2) > .88) continue; const u = .22 + i * .66; shoe(u, .42, z0 + .6, k2, col); shoe(u + .3, .58, z0 + .6, k2, sh(col, -.06)); } }
        L(W / 2, .7, top / 2, 'dim');
        break;
      }
      case 'cl3': {   // 全身鏡（1×1）：直立的長方形鏡（金框或黑框），正面鏡面映出淡淡的房間和一道斜的反光；背面一塊木背板（跟框不同色）＋兩支斜撐支架，四個方向都看得出是立鏡（第一輪審稿）
        const SW = f.colors[c].sw, fr = C.a === '黑框' ? '#3d4246' : '#c9a24a', back = C.a === '黑框' ? '#b08a5e' : '#8a6a48';   // 第二輪審稿：黑框那款背板淺一點的木色
        B(.22, .5, .78, .62, 0, 1, sh(fr, -.15));
        const m = B(.2, .4, .8, .52, 1, 33, fr); D(m, '+v', .26, .74, 2.5, 31.5, '#cfe2e8'); D(m, '+v', .26, .74, 2.5, 8, '#c9b48a'); D(m, '+v', .26, .74, 8, 8.5, '#a8926a');
        for (let z = 10; z < 30; z++) D(m, '+v', .3 + (z - 10) * .012, .36 + (z - 10) * .012, z, z + 1, '#eef6f8');
        D(m, '-v', .26, .74, 2.5, 31.5, back); D(m, '-v', .26, .74, 16.5, 17.3, sh(back, -.2)); D(m, '-v', .48, .52, 2.5, 31.5, sh(back, -.15));   // 背板：木色、一條橫木、一條直縫
        [.3, .7].forEach(u => FNP([[u - .03, .4, 24], [u + .03, .4, 24], [u + .03, .08, 0], [u - .03, .08, 0]], sh(fr, -.2), u, .25, 0, 24));   // 兩支斜撐
        B(.28, .06, .72, .1, 0, .8, sh(fr, -.2));
        break;
      }
      case 'cl4': {   // 開放式衣桿（3×1，背貼 v = 0）：黑鐵（或黃銅）L 型架、一根長衣桿、下面一塊木層板放兩雙鞋和一個箱子；掛的衣服在 render 裡畫（跟衣櫃一樣放衣服）
        const SW = f.colors[c].sw, mt = C.a === '黃銅' ? '#c9a24a' : '#3d4246', zr = 30;
        [.15, W - .25].forEach(u => { B(u, .15, u + .1, .25, 0, zr + 1, mt); B(u - .05, .12, u + .15, .7, 0, .6, mt); });
        B(.15, .4, W - .15, .48, zr, zr + .8, mt);
        const sf = B(.2, .2, W - .2, .75, 3, 4, '#a8784a'); T(sf, .22, .22, W - .22, .73, '#ba8556');
        B(.4, .45, .62, .68, 4, 5.4, '#3d4246'); B(.66, .45, .88, .68, 4, 5.4, '#3d4246'); B(2.1, .3, 2.75, .7, 4, 7.5, '#d9c6a0');
        parts.push({ t: 'rack', u0: .3, u1: W - .3, v: .44, zr, n: 12 });
        break;
      }
      case 'cl5': {   // 更衣凳（2×1）：絨布軟墊（拉扣）、四隻木腳往外斜一點
        const SW = f.colors[c].sw; legs(.15, .15, 1.85, .85, 6, '#7c5230', .1);
        const cs = B(.08, .08, 1.92, .92, 6, 10, SW); D(cs, '+v', .08, 1.92, 6, 7, sh(SW, -.25)); D(cs, '+u', .08, .92, 6, 7, sh(SW, -.25)); T(cs, .1, .1, 1.9, .2, sh(SW, .15));
        [.5, 1, 1.5].forEach(u => T(cs, u - .03, .47, u + .03, .53, sh(SW, -.3)));
        break;
      }
      case 'cl6': {   // 床尾凳（3×1；第一輪審稿從 2×1 加長）：皮革長凳（米白或焦糖）、細細的金屬框腳、上面隨手丟一件衣服
        const SW = f.colors[c].sw, LW = 3; [[.15, .15], [LW - .25, .15], [.15, .75], [LW - .25, .75], [LW / 2 - .04, .15], [LW / 2 - .04, .75]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 8, '#c9a24a')); B(.15, .15, LW - .15, .23, 1, 1.6, '#c9a24a'); B(.15, .75, LW - .15, .83, 1, 1.6, '#c9a24a');
        const cs = B(.1, .1, LW - .1, .9, 8, 11.5, SW); D(cs, '+v', .1, LW - .1, 8, 8.8, sh(SW, -.22)); T(cs, .14, .14, LW - .14, .24, sh(SW, .18)); D(cs, '+v', .12, .32, 9, 11, sh(SW, .2));
        B(1.75, .2, 2.4, .85, 11.5, 12.2, '#45557a'); B(2.2, .82, 2.4, .9, 8.5, 12.2, '#45557a');
        break;
      }
      case 'cl7': {   // 保險箱（1×1）：方方的厚鐵箱（墨綠或黑）、正面一圈門縫、轉盤（刻度一圈）、一支把手、四顆鉚釘、一張小紙條（「前夫勿開」）
        const SW = f.colors[c].sw, b = B(.12, .12, .88, .88, 0, 14, SW); D(b, '+v', .12, .88, 0, 1, sh(SW, -.35));
        D(b, '+v', .18, .82, 1.5, 13, sh(SW, -.18)); D(b, '+v', .22, .78, 2, 12.5, SW);
        D(b, '+v', .38, .58, 6, 10, '#c3c8c9'); D(b, '+v', .43, .53, 7, 9, '#8e9396'); D(b, '+v', .47, .49, 9, 10, '#2c2c2c');
        D(b, '+v', .64, .72, 6, 9, '#c9a24a'); [[.25, 11.5], [.72, 11.5], [.25, 3], [.72, 3]].forEach(([a0, z]) => D(b, '+v', a0, a0 + .04, z, z + 1, sh(SW, .3)));
        D(b, '+v', .24, .4, 3.2, 5, '#f6e27a'); T(b, .14, .14, .86, .86, sh(SW, .12));
        break;
      }
      case 'turf1': case 'turf2': case 'turf3': case 'turf4': {   // 人工草皮地墊（2026-12-11）：貼在地上（沒有厚度、不畫邊框），一顆一顆照畫布座標撒草葉（turfPx），相鄰兩塊接起來像一整片
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: 0, u: W / 2, v: H / 2, z: 0, hit: P => [P(0, 0, 0), P(W, 0, 0), P(W, H, 0), P(0, H, 0)], draw: (x, a, b2, nt, P) => turfFill(x, P, W, H) });
        break;
      }
      case 'ot12': {   // 頂樓烤肉爐（2×1；第二輪審稿：改成更陽春的鐵桶烤架，跟中秋的「炭烤烤肉爐」分開）：對半切的油桶橫躺（鏽鐵或藍漆、兩圈凸起的桶箍、外面幾塊鏽斑），架在交叉的鐵管腳上，上面一張鐵網，網上兩根玉米、一條香腸；晚上炭火亮、上面一點煙
        const SW = f.colors[c].sw, rust = '#a8683a', cz = 11, R0 = .36, cv0 = .5;
        [[.25, .15, .25, .85], [1.75, .15, 1.75, .85]].forEach(([u]) => { FNP([[u - .03, .12, 0], [u + .03, .12, 0], [u + .03, .88, cz - 1], [u - .03, .88, cz - 1]], '#4a4f53', u, .5, 0, cz); FNP([[u - .03, .88, 0], [u + .03, .88, 0], [u + .03, .12, cz - 1], [u - .03, .12, cz - 1]], '#3d4246', u, .5, 0, cz); });   // 交叉的鐵管腳
        B(.25, .48, 1.75, .52, 3, 3.5, '#4a4f53');
        const N = 8; for (let k2 = 0; k2 < N; k2++) { const v0 = cv0 - R0 + (2 * R0) * k2 / N, v1 = v0 + 2 * R0 / N, vm = (v0 + v1) / 2 - cv0, d = Math.sqrt(Math.max(0, R0 * R0 - vm * vm)) * 9;   // 半圓的桶身：一條條切片，越中間越深
          const sl = B(.15, v0, 1.85, v1, cz - d, cz, k2 < N / 2 ? sh(SW, .06) : sh(SW, -.1), { grain: false }); if (k2 === N - 1) { [.45, 1.55].forEach(u => D(sl, '+v', u - .04, u + .04, cz - d, cz, sh(SW, -.3))); [[.7, cz - d * .5], [1.3, cz - d * .7], [1.6, cz - d * .3]].forEach(([u, z]) => D(sl, '+v', u, u + .14, z, z + 1.2, rust)); } }
        [.15, 1.81].forEach(u => B(u, cv0 - R0, u + .04, cv0 + R0, cz - 3, cz, sh(SW, -.25)));   // 兩頭的桶底
        const coal = B(.2, .2, 1.8, .8, cz - .4, cz - .1, '#2a2622'); for (let k2 = 0; k2 < 12; k2++) T(coal, .24 + hash(k2, 3) * 1.45, .24 + hash(3, k2) * .46, .24 + hash(k2, 3) * 1.45 + .08, .24 + hash(3, k2) * .46 + .08, hash(k2, 5) > .5 ? '#c84a2a' : '#5a4a42');
        B(.14, .12, 1.86, .88, cz, cz + .3, '#8e9396', { glass: true, frost: .9, rim: false, grain: false });   // 鐵網
        [[.5, '#f0c24a'], [.8, '#e8b83a']].forEach(([u, cc]) => { const corn = B(u, .3, u + .14, .7, cz + .3, cz + 1.6, cc); T(corn, u, .3, u + .14, .7, sh(cc, .15)); });   // 兩根玉米
        B(1.2, .4, 1.6, .55, cz + .3, cz + 1.2, '#b8402e');   // 一條香腸
        const emb = []; FN(1, .5, cz, 1, (x, a, b2, nt2, P) => { emb.length = 0; for (let k2 = 0; k2 < 10; k2++) { const [ea, eb] = P(.3 + hash(k2, 9) * 1.4, .3 + hash(9, k2) * .4, cz - .2); emb.push([Math.round(ea), Math.round(eb)]); if (nt2) { x.fillStyle = k2 % 3 ? '#ff7a3a' : '#ffc060'; x.fillRect(Math.round(ea), Math.round(eb), 2, 1); } } });
        parts[parts.length - 1].glow = x => { if (emb.length) fireGlow(x, emb.reduce((n, q) => n + q[0], 0) / emb.length, emb.reduce((n, q) => n + q[1], 0) / emb.length, 10); };   // 晚上炭火：炭跟家具一起畫，最後只放光暈
        FN(.9, .5, cz + 2, 12, (x, a, b2) => { x.save(); for (let k2 = 0; k2 < 6; k2++) { x.globalAlpha = .22 - k2 * .03; x.fillStyle = '#e8e4dc'; x.beginPath(); x.ellipse(a + Math.sin(k2 * 1.3) * 3 + k2, b2 - 3 - k2 * 3, 3 + k2 * .6, 2, 0, 0, Math.PI * 2); x.fill(); } x.restore(); });   // 一點煙
        L(1, .5, cz + 1, 'ember');
        break;
      }
      case 'cl8': {   // 雙人洗手台（3×1，靠牆）：長浴櫃（白石或胡桃木）、白石檯面、兩個洗臉盆兩支水龍頭、牆上兩面圓角方鏡（背對鏡頭時不畫）、中間一盆小綠植
        const cab = C.a === '白石' ? '#e6e0d4' : '#6e4a30', wh = '#f6f4ef';
        const b = B(.1, .16, W - .1, .9, 0, 13, cab); D(b, '+v', .1, W - .1, 0, 1.2, sh(cab, -.35));
        for (let i = 0; i < 3; i++) { const a0 = .17 + i * .92; D(b, '+v', a0, a0 + .86, 2, 12, sh(cab, .07)); D(b, '+v', a0, a0 + .86, 11.2, 12, sh(cab, .2)); D(b, '+v', a0 + .38, a0 + .48, 8.5, 9.3, '#c3c8c9'); }
        const top = B(.04, .1, W - .04, .96, 13, 14.4, wh, { grain: false }); D(top, '+v', .04, W - .04, 13, 13.6, '#d6d2ca');
        [.7, 2.3].forEach(u => { T(top, u - .3, .4, u + .3, .82, '#dfe4e6'); T(top, u - .24, .46, u + .24, .76, '#c6d4da'); T(top, u - .04, .58, u + .04, .64, '#5a6469'); B(u - .04, .14, u + .04, .22, 14.4, 18, '#c3c8c9'); B(u - .04, .14, u + .04, .42, 17.4, 18, '#c3c8c9');
          if (wall) { const mr = B(u - .42, .05, u + .42, .1, 20, 34, '#c9a24a'); D(mr, '+v', u - .38, u + .38, 20.5, 33.5, '#d6e8ee'); for (let z = 23; z < 32; z++) D(mr, '+v', u - .3 + (z - 23) * .02, u - .24 + (z - 23) * .02, z, z + 1, '#f2f8fa'); } });
        B(1.42, .3, 1.58, .46, 14.4, 16.4, '#efe9df'); FN(1.5, .38, 16.4, 6, (x, a, b2) => sprout(x, a, b2));
        break;
      }
      // ===== 2026-12-10 柒「山海莊園」的家具（企劃第五節）：茶室 w1～w6、庭園 g1～g8、錦鯉 koi1～3 =====
      case 'w1': {   // 茶道具組（2×1）：一塊矮木盤，上面一只茶碗（黑樂或赤樂，碗裡一點抹茶綠）、竹茶筅、黑漆棗（金色蓋紐）、一支竹柄杓橫放、一塊白茶巾
        const SW = f.colors[c].sw, tr = B(.08, .12, 1.92, .88, 0, 1.4, '#8a5a36', { grain: false }); T(tr, .14, .18, 1.86, .82, '#a8784a'); D(tr, '+v', .08, 1.92, 0, .5, '#5e3c22');
        const bw2 = B(.3, .3, .72, .7, 1.4, 4.2, SW, { grain: false }); T(bw2, .36, .36, .66, .64, sh(SW, -.25)); T(bw2, .4, .4, .62, .6, '#7a9a3a'); D(bw2, '+v', .3, .72, 3.6, 4.2, sh(SW, .2));
        B(.9, .38, 1.06, .56, 1.4, 4.4, '#e6d9b0', { grain: false }); B(.88, .36, 1.08, .58, 4.4, 4.9, '#c9b48a', { grain: false });   // 茶筅
        const nt2 = B(1.22, .34, 1.46, .6, 1.4, 3.6, '#2a2622', { grain: false }); T(nt2, 1.3, .42, 1.38, .52, '#d4a83c');   // 棗
        B(.25, .74, 1.75, .8, 1.4, 1.9, '#c9b48a', { grain: false }); B(1.55, .66, 1.8, .86, 1.4, 2.6, '#c9b48a', { grain: false });   // 柄杓（竹柄＋小杓）
        B(1.55, .2, 1.85, .34, 1.4, 1.8, '#f6f3ec', { grain: false });   // 茶巾
        break;
      }
      case 'w2': {   // 座布團（1×1）：厚厚一塊方墊（深藍、茶色、朱），中間一個綁線的小凹、四個角一小撮流蘇
        const SW = f.colors[c].sw, cs = B(.12, .12, .88, .88, 0, 2.6, SW, { grain: false }); D(cs, '+v', .12, .88, 0, .8, sh(SW, -.25)); D(cs, '+u', .12, .88, 0, .8, sh(SW, -.3)); T(cs, .16, .16, .84, .24, sh(SW, .18));
        T(cs, .45, .45, .55, .55, sh(SW, -.3)); T(cs, .48, .44, .52, .56, '#d4a83c');
        [[.08, .08], [.84, .08], [.08, .84], [.84, .84]].forEach(([u, v]) => B(u, v, u + .08, v + .08, .4, 1.8, '#d4a83c', { grain: false }));
        break;
      }
      case 'w4': {   // 行燈（1×1）：矮的方燈、木（或黑漆）框四根腳、四面和紙（細木格）、頂上一個提把；晚上和紙透暖光
        const fr = C.a === '黑漆' ? '#3a3532' : '#a8784a';
        [[.22, .22], [.7, .22], [.22, .7], [.7, .7]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 15, fr, { grain: false }));
        const pp = B(.26, .26, .74, .74, 2, 14, '#f3ecd6', { grain: false });
        ['+v', '+u'].forEach(fc => { [.42, .58].forEach(a0 => D(pp, fc, a0 - .015, a0 + .015, 2, 14, sh(fr, .1))); [6, 10].forEach(z => D(pp, fc, .26, .74, z, z + .4, sh(fr, .1))); SOFT(pp, fc, .26, .74, 2, 14, 'warm'); });
        B(.22, .22, .78, .78, 14, 15, fr, { grain: false }); B(.46, .2, .54, .8, 15, 19, fr, { grain: false }); B(.46, .46, .54, .54, 18.4, 19, fr, { grain: false });
        L(.5, .5, 9, 'paper');
        break;
      }
      case 'w5': {   // 茶具櫃（2×1，靠牆）：焦茶款是下面兩扇拉門、上面違い棚（放一只茶碗、一個茶罐）；桐木款（柒第一輪審稿：原本像五斗櫃）是桐木茶櫃：上面兩扇拉門（圓形金屬引手）、下面兩排抽屜（金屬把手）
        const wd = f.colors[c].sw, b = B(.05, .1, W - .05, .92, 0, 22, wd); D(b, '+v', .05, W - .05, 0, 1, sh(wd, -.35));
        if (c === 0) {
          const met = '#8a8478', metL = '#c9c2b0';
          [[1.4, 5.6], [6, 10.2]].forEach(([z0, z1]) => [[.1, .98], [1.02, 1.9]].forEach(([a0, a1]) => { D(b, '+v', a0, a1, z0, z1, sh(wd, .06)); D(b, '+v', a0, a1, z0, z0 + .5, sh(wd, -.18)); const m = (a0 + a1) / 2; D(b, '+v', m - .16, m + .16, (z0 + z1) / 2 - .4, (z0 + z1) / 2 + .5, met); D(b, '+v', m - .16, m + .12, (z0 + z1) / 2 + .1, (z0 + z1) / 2 + .5, metL); }));   // 抽屜：金屬把手（一條橫的、上緣亮）
          D(b, '+v', .08, W - .08, 10.2, 10.8, sh(wd, -.25));
          [[.1, 1.04, .82], [.96, 1.9, .2]].forEach(([a0, a1, hp]) => { D(b, '+v', a0, a1, 11, 20.6, sh(wd, .1)); D(b, '+v', a0, a0 + .05, 11, 20.6, sh(wd, -.12)); D(b, '+v', a1 - .05, a1, 11, 20.6, sh(wd, -.12)); D(b, '+v', a0, a1, 20.1, 20.6, sh(wd, -.12));
            const hx = a0 + (a1 - a0) * hp; D(b, '+v', hx - .06, hx + .06, 15, 16.6, met); D(b, '+v', hx - .03, hx + .03, 15.4, 16.2, '#4a4640'); });   // 上面兩扇拉門：細框、圓的金屬引手
          D(b, '+v', .98, 1.04, 11, 20.6, sh(wd, -.3));
        } else {
          [[.1, .98], [1.02, 1.9]].forEach(([a0, a1]) => { D(b, '+v', a0, a1, 1.5, 9.5, sh(wd, .08)); D(b, '+v', a0 + .02, a1 - .02, 9, 9.5, sh(wd, -.15)); D(b, '+v', a0 + (a1 - a0) * (a0 < 1 ? .75 : .2) - .05, a0 + (a1 - a0) * (a0 < 1 ? .75 : .2) + .05, 5, 6, '#3a3532'); });
          D(b, '+v', .1, W - .1, 10.5, 21, sh(wd, -.3)); B(.1, .3, 1.05, .9, 15, 15.8, wd); B(.95, .3, W - .1, .9, 13, 13.8, wd); B(.95, .3, 1.05, .9, 13.8, 15, wd);   // 違い棚
          const bw3 = B(.35, .45, .7, .75, 15.8, 18, '#a8553a', { grain: false }); T(bw3, .42, .5, .64, .7, sh('#a8553a', -.3));
          B(1.35, .45, 1.6, .7, 13.8, 17.6, '#3f6b55', { grain: false }); B(1.35, .45, 1.6, .7, 17.6, 18.4, '#d4a83c', { grain: false });
        }
        B(.02, .06, W - .02, .96, 21.4, 22.4, sh(wd, -.12));
        break;
      }
      case 'w6': {   // 竹花筒（1×1）：一小塊木台上一截青竹筒（兩圈竹節、切口斜），插一枝山茶（紅花、深綠葉）或桔梗（紫花）
        const flw = C.a === '桔梗' ? ['#6a5aa8', '#8a7ac8'] : ['#c8402e', '#e06a50'];
        const bs = B(.2, .2, .8, .8, 0, 1.2, '#8a5a36'); T(bs, .24, .24, .76, .76, '#a8784a');
        const bm = B(.38, .38, .62, .62, 1.2, 12, '#7a9a52', { grain: false }); [4, 9].forEach(z => { D(bm, '+v', .38, .62, z, z + .6, '#5e7d3e'); D(bm, '+u', .38, .62, z, z + .6, '#4e6e34'); }); D(bm, '+v', .4, .46, 2, 11, '#9cb96f'); T(bm, .42, .42, .58, .58, '#e6d9b0');
        FN(.5, .5, 12, 12, (x, a, b2) => { x.fillStyle = '#4e6e34'; for (let k2 = 0; k2 < 9; k2++) x.fillRect(a + Math.round(k2 * .35), b2 - k2, 1, 1); [[-2, -4], [3, -6]].forEach(([dx, dy]) => { x.fillStyle = '#3d6e2c'; x.fillRect(a + dx, b2 + dy, 3, 2); x.fillStyle = '#5e8a46'; x.fillRect(a + dx, b2 + dy, 2, 1); });
          const fx = a + 3, fy = b2 - 10; [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy], k2) => { x.fillStyle = k2 < 4 ? flw[1] : flw[0]; x.fillRect(fx + dx, fy + dy, 1, 1); }); x.fillStyle = '#f2d24a'; x.fillRect(fx, fy, 1, 1); });
        break;
      }
      case 'g1': {   // 春日燈籠（1×1）：方形台座、高高的竿、中台、火袋（四面窗）、六角形寬笠（四角微翹）、頂上寶珠；晚上火袋透暖光（跟路燈同一套）
        const st = '#8b8377', lt = '#a39b8e', dk = '#6f685e';
        B(.18, .18, .82, .82, 0, 2, dk); B(.25, .25, .75, .75, 2, 3, st);
        B(.4, .4, .6, .6, 3, 17, lt); [8, 12].forEach(z => B(.38, .38, .62, .62, z, z + .6, st));
        B(.26, .26, .74, .74, 17, 18.6, st);
        const fb = B(.32, .32, .68, .68, 18.6, 24, lt); ['+v', '+u'].forEach(fc => { D(fb, fc, .4, .6, 19.4, 23.2, '#5e5850'); DGW(fb, fc, .42, .58, 19.6, 23, night ? '#ffd98a' : '#efe6d2'); D(fb, fc, .49, .51, 19.6, 23, night ? '#c89a50' : '#b8ad98'); });   // 火袋的窗（第二輪審稿）：白天米白紙窗，晚上才亮
        B(.14, .14, .86, .86, 24, 25.4, dk); FNP([[.14, .14, 25.4], [.86, .14, 25.4], [.86, .86, 25.4], [.14, .86, 25.4]], st, .5, .5, 25, 1); FNP([[.18, .18, 25.4], [.82, .18, 25.4], [.5, .5, 29]], lt, .5, .3, 25, 4); FNP([[.82, .18, 25.4], [.82, .82, 25.4], [.5, .5, 29]], st, .7, .5, 25, 4); FNP([[.18, .82, 25.4], [.82, .82, 25.4], [.5, .5, 29]], sh(st, .08), .5, .7, 25, 4);
        B(.44, .44, .56, .56, 29, 31, lt); B(.46, .46, .54, .54, 31, 32.4, '#bdb6aa');
        L(.5, .5, 21, 'stone');
        break;
      }
      case 'g2': {   // 雪見燈籠（2×2；柒第一輪審稿重畫：原本白天像八角桌、晚上像一雙眼睛）：四隻短短往外彎的腳、中台、方形石火袋（正面方窗、側面圓窗）、
        //   薄一點的八角笠、頂上寶珠；晚上整個火袋的窗亮，地上灑一圈暖光
        const st = '#8b8377', lt = '#a39b8e', dk = '#6f685e', hi = '#bdb6aa';
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([du, dv]) => { const f0 = .42, f1 = .32, s0 = .1;   // 腳（第二輪審稿：原本像蜘蛛腳）：粗 2 顆、跟笠頂同色，短短的、下段往外一點
          B(1 + du * f0 - s0, 1 + dv * f0 - s0, 1 + du * f0 + s0, 1 + dv * f0 + s0, 0, 2, lt); B(1 + du * f1 - s0, 1 + dv * f1 - s0, 1 + du * f1 + s0, 1 + dv * f1 + s0, 2, 4, lt); });
        const nk = B(.62, .62, 1.38, 1.38, 4, 5.2, st); T(nk, .66, .66, 1.34, 1.34, lt);   // 中台
        const fb = B(.7, .7, 1.3, 1.3, 5.2, 14.4, lt); T(fb, .7, .7, 1.3, 1.3, st);
        const PW = night ? '#ffd98a' : '#efe6d2', PL = night ? '#c89a50' : '#b8ad98';   // 火袋的窗（第二輪審稿）：白天米白紙窗，晚上才亮黃光
        ['+v', '-v'].forEach(fc => { D(fb, fc, .82, 1.18, 6.8, 12.6, '#5e5850'); DGW(fb, fc, .84, 1.16, 7, 12.4, PW); D(fb, fc, .99, 1.01, 7, 12.4, PL); D(fb, fc, .84, 1.16, 9.6, 9.9, PL); });   // 正面方窗（中間一根細格子）
        ['+u', '-u'].forEach(fc => [[7.4, 8.4, .08], [8.4, 11.2, .15], [11.2, 12.2, .08]].forEach(([z0, z1, r]) => { D(fb, fc, 1 - r - .02, 1 + r + .02, z0, z1, '#5e5850'); DGW(fb, fc, 1 - r, 1 + r, z0, z1, PW); }));   // 側面圓窗（三段疊成圓）
        const R0 = .66, zE = 15, RISE = 2.2; for (let k2 = 0; k2 < 8; k2++) { const a0 = (k2 + .5) / 8 * Math.PI * 2, a1 = (k2 + 1.5) / 8 * Math.PI * 2, p0 = [1 + Math.cos(a0) * R0, 1 + Math.sin(a0) * R0, zE], p1 = [1 + Math.cos(a1) * R0, 1 + Math.sin(a1) * R0, zE], am = (a0 + a1) / 2, lit = Math.sin(am) > -.2 && Math.cos(am) > -.6;
          FNP([p0, p1, [1, 1, zE + RISE]], lit ? lt : st, 1 + Math.cos(am) * .5, 1 + Math.sin(am) * .5, zE, RISE); FNP([p0, p1, [p1[0], p1[1], zE - .8], [p0[0], p0[1], zE - .8]], dk, 1 + Math.cos(am) * R0, 1 + Math.sin(am) * R0, zE - .8, .8); }   // 笠：小一點、薄一點
        B(.93, .93, 1.07, 1.07, zE + RISE - .2, zE + RISE + .8, st); const hj = B(.9, .9, 1.1, 1.1, zE + RISE + .8, zE + RISE + 2.4, lt); T(hj, .93, .93, 1.03, 1.03, hi); B(.96, .96, 1.04, 1.04, zE + RISE + 2.4, zE + RISE + 3.2, hi);   // 寶珠
        L(1, 1, 9.8, 'stone');
        break;
      }
      case 'g3': case 'g4': {   // 松盆景、楓盆景（1×1）：矮木台（柒第一輪審稿加的）上一個淺淺的長方形灰陶盆、一層青苔、彎彎的樹幹，松是一朵朵深綠的雲，楓是兩三團紅橘
        const maple = k === 'g4', ZB = 3.4, tb = B(.06, .14, .94, .86, 2.2, ZB, '#7a4e2e'); T(tb, .1, .18, .9, .82, '#8e5e38'); D(tb, '+v', .06, .94, 2.2, 2.6, '#5e3c22');
        [[.1, .18], [.8, .18], [.1, .72], [.8, .72]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 2.2, '#5e3c22'));
        const pt = B(.14, .24, .86, .76, ZB, ZB + 3, '#5a5f63'); D(pt, '+v', .14, .86, ZB, ZB + .6, '#3d4246'); T(pt, .18, .28, .82, .72, '#6a8a44');
        FN(.5, .5, ZB + 3, 16, (x, a, b2) => { x.fillStyle = '#6e4528'; [[0, 0], [0, -1], [-1, -2], [-1, -3], [0, -4], [1, -5], [1, -6], [2, -7], [1, -8]].forEach(([dx, dy]) => x.fillRect(a + dx, b2 + dy, 2, 1)); x.fillStyle = '#4e3220'; x.fillRect(a + 1, b2 - 3, 1, 2);
          const pads = maple ? [[-4, -8, 3, 2], [3, -11, 4, 3], [-1, -13, 3, 2]] : [[-5, -7, 4, 2], [4, -9, 3, 2], [0, -12, 5, 2]], col = maple ? ['#c8642f', '#e08a4a', '#a84a26'] : ['#3d5630', '#5d7c43', '#2f4226'];
          pads.forEach(([dx, dy, rx, ry], n) => { for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { if ((xx * xx) / (rx * rx) + (yy * yy) / (ry * ry) > 1) continue; const h = hash(xx + n * 7 + a, yy + b2); x.fillStyle = yy < 0 && xx < 0 ? col[1] : h > .8 || yy === ry ? col[2] : col[0]; x.fillRect(a + dx + xx, b2 + dy + yy, 1, 1); } }); });
        break;
      }
      case 'g5': {   // 洗手缽（蹲踞，1×1）：一塊圓石缽（裡面一汪水、一點亮光）、後面一支竹筧伸過來一直滴水、前面一塊前石
        FN(.5, .45, 0, 7, (x, a, b2, nt2, P) => { const ring = (r, z, col, sq = 1) => { const pts = []; for (let k2 = 0; k2 < 20; k2++) { const t = k2 / 20 * Math.PI * 2; pts.push(P(.5 + Math.cos(t) * r, .42 + Math.sin(t) * r * sq, z)); } poly(x, pts, col); };
          ring(.32, 0, '#6f685e'); for (let z = .5; z < 4; z += .5) ring(.32, z, z > 3 ? '#a39b8e' : '#8b8377'); ring(.32, 4, '#a39b8e'); ring(.2, 4.05, nt2 ? '#24484a' : '#3d6a66'); const [ga, gb] = P(.45, .38, 4.05); x.fillStyle = '#bfe6e2'; x.fillRect(Math.round(ga), Math.round(gb), 2, 1);
          x.fillStyle = '#8e8a4e'; for (let k2 = 0; k2 < 6; k2++) { const [sa, sb] = P(.12 + k2 * .05, .1 + k2 * .03, 7 - k2 * .2); x.fillRect(Math.round(sa), Math.round(sb), 1, 2); } x.fillStyle = '#a8b060'; const [ta, tb] = P(.38, .26, 6); x.fillRect(Math.round(ta), Math.round(tb), 1, 1);
          x.fillStyle = 'rgba(190,230,226,.8)'; const [da, db] = P(.4, .3, 5); x.fillRect(Math.round(da), Math.round(db), 1, 1); x.fillRect(Math.round(da), Math.round(db) + 2, 1, 1); });
        B(.12, .08, .18, .14, 0, 7, '#7a7444'); const fs = B(.3, .78, .7, .96, 0, .8, '#a39b8e'); T(fs, .32, .8, .68, .86, '#c3bcb0');
        break;
      }
      case 'g6': {   // 竹筒鹿威（1×1）：圓石缽（裡面一汪水、水光）、兩根木柱夾著一支斜斜的青竹筒（柒第一輪審稿：加粗到 2～3 顆、亮一階；一頭朝上接水、一頭快要碰到石缽）、上面一支竹筧滴水
        FN(.5, .78, 0, 3.6, (x, a, b2, nt2, P) => { const ring = (r, z, col) => { const pts = []; for (let k2 = 0; k2 < 20; k2++) { const t = k2 / 20 * Math.PI * 2; pts.push(P(.5 + Math.cos(t) * r, .78 + Math.sin(t) * r * .8, z)); } poly(x, pts, col); };
          ring(.22, 0, '#6f685e'); for (let z = .5; z < 3; z += .5) ring(.22, z, z > 2.2 ? '#a39b8e' : '#8b8377'); ring(.22, 3, '#a39b8e'); ring(.15, 3.05, nt2 ? '#24484a' : '#3d6a66'); ring(.1, 3.06, nt2 ? '#2c5456' : '#4a7c78');
          const [ga, gb] = P(.44, .74, 3.06); x.fillStyle = '#d4f0ec'; x.fillRect(Math.round(ga), Math.round(gb), 2, 1); x.fillStyle = '#9ccfc8'; x.fillRect(Math.round(ga) + 3, Math.round(gb) + 1, 1, 1); });
        [.3, .7].forEach(u => { const pp = B(u - .05, .3, u + .05, .4, 0, 9, '#7a7444'); T(pp, u - .05, .3, u + .05, .4, '#a8a064'); });
        FNP([[.38, .08, 12.4], [.62, .08, 12.4], [.62, .66, 4.6], [.38, .66, 4.6]], '#8fb060', .5, .38, 4.6, 8); FNP([[.38, .08, 13.6], [.62, .08, 13.6], [.62, .66, 5.8], [.38, .66, 5.8]], '#b4d07e', .5, .38, 5.8, 8);
        FNP([[.38, .08, 12.4], [.38, .08, 13.6], [.38, .66, 5.8], [.38, .66, 4.6]], '#7a9a52', .38, .38, 4.6, 8);
        FNP([[.4, .3, 10.2], [.6, .3, 10.2], [.6, .34, 11.4], [.4, .34, 11.4]], '#6e8e46', .5, .32, 10.2, 1.2);   // 竹節
        FNP([[.38, .66, 4.6], [.62, .66, 4.6], [.62, .66, 5.8], [.38, .66, 5.8]], '#e6d9b0', .5, .66, 4.6, 1.2);   // 斜的切口
        B(.26, .34, .74, .38, 8, 8.8, '#5e3c22');   // 軸
        FNP([[.44, .0, 16.4], [.56, .0, 16.4], [.56, .16, 14.8], [.44, .16, 14.8]], '#a8a064', .5, .08, 14.8, 2); B(.46, -.02, .54, .06, 0, 16.4, '#7a7444');
        break;
      }
      case 'g7': {   // 竹垣（3×1，靠牆；柒第一輪審稿改成建仁寺垣，原本像一排斷掉的木樁）：密排的竹片（每片 1 顆、深淺兩色交錯）、前面三條橫的押縁（黑繩結綁住）、
        //   兩端各一根粗柱子、頂上一條笠木；顏色比外圍的矮竹籬深一階
        const SW = f.colors[c].sw, s1 = sh(SW, -.14), s2 = sh(SW, -.26), rl = sh(SW, -.32), po = sh(SW, -.45), zt = 20;
        const pn = B(.14, .38, 2.86, .5, 0, zt, s1, { grain: false }); T(pn, .14, .38, 2.86, .5, s2);
        for (let n = 0, u = .14; u < 2.86 - .001; n++, u += 1 / 12) { const u1 = Math.min(2.86, u + 1 / 12); D(pn, '+v', u, u1, .2, zt, n % 2 ? s2 : s1); [2.4 + (n * 5) % 4, 8.6 + (n * 3) % 4, 15 + (n * 7) % 3].forEach(z => { D(pn, '+v', u, u1, z, z + .5, sh(SW, .12)); D(pn, '+v', u, u1, z + .5, z + 1, sh(SW, -.4)); }); }   // 竹片（第二輪審稿：每片錯開幾個竹節，亮一條、下面暗一條）
        const kasa = B(.1, .34, 2.9, .56, zt, zt + 1.4, rl, { grain: false }); T(kasa, .1, .34, 2.9, .4, sh(SW, -.06)); D(kasa, '+v', .1, 2.9, zt, zt + .4, po);   // 笠木
        [4, 10, 16].forEach(z => { const r = B(.14, .5, 2.86, .58, z, z + 1.2, rl, { grain: false }); D(r, '+v', .14, 2.86, z + .8, z + 1.2, sh(SW, -.12)); D(r, '+v', .14, 2.86, z, z + .25, po);
          for (let u = .5; u < 2.6; u += .48) { D(r, '+v', u, u + .09, z - .2, z + 1.4, '#1e1c16'); D(r, '+v', u + .03, u + .06, z + 1.4, z + 2, '#1e1c16'); } });   // 押縁＋黑繩結（結下垂一小段）
        [.02, 2.8].forEach(u => { const pp = B(u, .32, u + .18, .6, 0, zt + 2.4, po, { grain: false }); T(pp, u + .02, .34, u + .16, .58, sh(SW, .05)); D(pp, '+v', u + .02, u + .06, 1, zt + 2, sh(po, .18)); [7, 14].forEach(z => D(pp, '+v', u, u + .18, z, z + .5, sh(po, -.25))); });   // 兩端的粗柱子（竹節）
        break;
      }
      case 'g8': {   // 飛石（1×1，鋪在地上）：一塊扁扁的不規則踏腳石（左上亮、右下暗、深色描邊），邊上幾點青苔
        const SW = f.colors[c].sw;
        FN(.5, .5, 0, 1, (x, a, b2, nt2, P) => { const pts = []; for (let k2 = 0; k2 < 16; k2++) { const t = k2 / 16 * Math.PI * 2, r = .36 + .06 * Math.sin(t * 3 + 1) + .03 * Math.cos(t * 5); pts.push(P(.5 + Math.cos(t) * r, .5 + Math.sin(t) * r * .85, .4)); }
          poly(x, pts.map(([u, v]) => [u + 1, v + 1]), 'rgba(40,40,30,.25)'); poly(x, pts, sh(SW, -.25)); poly(x, pts.map(([u, v]) => [u + (a - u) * .12, v + (b2 - .4 - v) * .12]), SW); poly(x, pts.slice(9, 15).concat([[a, b2]]).map(([u, v]) => [u + (a - u) * .3, v + (b2 - v) * .3]), sh(SW, .18));
          [[-6, 1], [5, 2], [-2, 3]].forEach(([dx, dy]) => { x.fillStyle = '#6f8f4a'; x.fillRect(a + dx, b2 + dy, 2, 1); }); });
        parts[parts.length - 1].hit = P => { const [a, c2] = P(.5, .5, 0); return [[a - 10, c2 - 5], [a + 10, c2 - 5], [a + 10, c2 + 6], [a - 10, c2 + 6]]; };
        break;
      }
      case 'koi1': case 'koi2': case 'koi3': {   // 錦鯉（1×1，只能放進錦鯉池）：從上面看的一條魚（頭圓、身體往後變細、小尾巴、胸鰭），浮在水面；轉方向就換頭朝左或朝右
        const t2 = { koi1: 'k', koi2: 's', koi3: 'g' }[k];
        FN(.5, .5, 0, 2, (x, a, b2) => koiSprite((xx, yy, cc, w, h) => { x.fillStyle = cc; x.fillRect(xx, yy, w || 1, h || 1); }, a, b2 - 1, t2, rot === 1 || rot === 2, 1));
        parts[parts.length - 1].hit = P => { const [a, c2] = P(.5, .5, 0); return [[a - 9, c2 - 6], [a + 9, c2 - 6], [a + 9, c2 + 5], [a - 9, c2 + 5]]; };
        break;
      }
      case 'g12': {   // 腰掛（2×1，第二輪審稿）：一塊厚木板凳面（木紋、前緣亮面）、兩片板腳、下面一根橫撐；「附小屋簷」那款後面兩根柱子撐一片往前斜的杉皮小屋簷
        const wd = '#b08458', dk = sh(wd, -.3), roof = c === 1;
        [[.14, .26], [W - .28, .26]].forEach(([u, v]) => { const lg = B(u, v, u + .14, .74, 0, 8, sh(wd, -.12), { grain: false }); D(lg, '+v', u, u + .14, 0, .6, dk); });
        B(.28, .46, W - .28, .54, 2.6, 3.6, sh(wd, -.2), { grain: false });
        const st2 = B(.06, .2, W - .06, .8, 8, 9.8, wd, { grain: true }); T(st2, .06, .7, W - .06, .8, sh(wd, .18)); T(st2, .06, .2, W - .06, .26, sh(wd, -.08)); D(st2, '+v', .06, W - .06, 8, 8.5, dk); D(st2, '+v', .06, W - .06, 9.3, 9.8, sh(wd, .22));
        [.55, 1.1, 1.5].forEach(u => T(st2, u, .3, u + .2, .33, sh(wd, -.14)));   // 木紋
        if (roof) { const pc = '#5e3c22';
          [.1, W - .22].forEach(u => { const pp = B(u, .04, u + .12, .16, 0, 27, pc, { grain: false }); D(pp, '+v', u, u + .04, 0, 27, sh(pc, .18)); });
          FNP([[-.06, -.08, 29.6], [W + .06, -.08, 29.6], [W + .06, 1.02, 25.2], [-.06, 1.02, 25.2]], '#7a5e44', W / 2, .5, 25.2, 4.4);
          FNP([[-.06, 1.02, 25.2], [W + .06, 1.02, 25.2], [W + .06, 1.02, 24.2], [-.06, 1.02, 24.2]], '#4e3a28', W / 2, 1.02, 24.2, 1);
          FN(W / 2, .5, 25.2, 4.4, (x, a, b2, nt2, P) => { x.fillStyle = '#8e7052'; for (let k2 = 1; k2 < 6; k2++) { const t = k2 / 6, p0 = P(-.06 + (W + .12) * t, -.06, 29.5), p1 = P(-.06 + (W + .12) * t, 1, 25.3); const n = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]))); for (let s2 = 0; s2 <= n; s2++) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * s2 / n), Math.round(p0[1] + (p1[1] - p0[1]) * s2 / n), 1, 1); } }); }   // 杉皮的紋路
        break;
      }
      case 'g9': case 'g10': {   // 黑松、紅楓（2×2，柒第一輪審稿加的：和風庭園的骨架是樹；直接種在地上、沒有花盆）：根部一圈深一點的苔，
        //   松是彎彎的粗樹幹＋五團扁扁的雲朵枝（深綠、左上亮、下緣暗）；楓是細一點、分岔的樹幹＋三團橘紅的樹冠（跟島上、家門口那棵同一套色），地上幾片落葉
        const maple = k === 'g10';
        FN(1, 1, 0, 42, (x, a, b2) => { const px = (u, v, col, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(a + u), Math.round(b2 + v), w, h); };
          for (let yy = -3; yy <= 3; yy++) for (let xx = -10; xx <= 10; xx++) { if ((xx * xx) / 100 + (yy * yy) / 9 > 1) continue; if (hash(xx + 40, yy + 40) > .55) px(xx, yy, hash(yy + 9, xx + 9) > .5 ? '#4e6e34' : '#5e7a40'); }   // 根部的苔
          if (maple) [[-9, 2], [7, 3], [11, -1], [-4, 4], [3, -2]].forEach(([u, v], n) => px(u, v, n % 2 ? '#e08a4a' : '#c8642f'));   // 落葉
          const tw = maple ? 2 : 3, TH2 = maple ? 24 : 26, off = kk => Math.round(maple ? Math.sin(kk / 7) * 1.5 : Math.sin(kk / 6) * 2.5 - kk * .06);
          for (let kk = 0; kk < TH2; kk++) { const w = tw + (kk < 3 ? 2 : 0), o = off(kk) - (w >> 1); px(o, -kk, maple ? '#5e3c22' : '#6e4528', w, 1); px(o + w - 1, -kk, '#4e3220'); if (kk % 5 === 2) px(o + 1, -kk, maple ? '#7a5236' : '#8a5a36'); }   // 樹幹
          if (maple) {
            [[-1, -14, -8, -19], [1, -17, 7, -23], [0, -22, -1, -29]].forEach(([u0, v0, u1, v1]) => { const n = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)); for (let s2 = 0; s2 <= n; s2++) px(u0 + (u1 - u0) * s2 / n, v0 + (v1 - v0) * s2 / n, '#5e3c22'); });
            [[-8, -22, 8], [7, -26, 8], [-1, -33, 7]].forEach(([u, v, R2], ci) => { for (let yy = -R2 - 1; yy <= R2 + 1; yy++) for (let xx = -R2 - 1; xx <= R2 + 1; xx++) { const d = Math.hypot(xx, yy * 1.15), n = hash(xx + ci * 31 + 60, yy + 60); if (d > R2 + .5 && !(d < R2 + 1.6 && n > .55)) continue;
              px(u + xx, v + yy, d > R2 - .5 ? (n > .5 ? '#a84a26' : '#c8642f') : xx + yy < -R2 * .6 ? (n > .4 ? '#e08a4a' : '#c8642f') : xx + yy > R2 * .5 ? '#a84a26' : n > .85 ? '#e08a4a' : '#c8642f'); } }); }
          else {
            const pads = [[-12, -14, 8, 3], [11, -19, 8, 3], [-6, -26, 9, 3], [7, -31, 7, 3], [0, -37, 5, 2]];
            pads.forEach(([u, v]) => { const t0 = off(-v), n = Math.abs(u - t0); for (let s2 = 0; s2 <= n; s2++) px(t0 + Math.sign(u - t0) * s2, v + 2, '#5e3c22'); });   // 枝
            pads.forEach(([u, v, rx, ry], n) => { for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx - 1; xx <= rx + 1; xx++) { const e = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry), hh = hash(xx + n * 13 + 50, yy + 50); if (e > 1 && !(e < 1.35 && hh > .6)) continue;
              px(u + xx, v + yy, yy === -ry && hh > .3 ? '#7a9a55' : yy < 0 && xx < 0 ? '#5d7c43' : yy >= ry - (hh > .5 ? 0 : 1) ? '#2f4226' : hh > .82 ? '#4a6634' : '#3d5630'); } }); }
        });
        parts[parts.length - 1].hit = P => { const [a, c2] = P(1, 1, 0); return [[a - 20, c2 - 42], [a + 20, c2 - 42], [a + 20, c2 + 5], [a - 20, c2 + 5]]; };
        break;
      }
      case 'g11': {   // 竹林（2×1，靠牆；柒第一輪審稿加的）：一長條苔地、八根青竹（後面的矮一點、一節一節、左邊亮），上半截一簇簇細長的竹葉
        FN(1, .5, 0, 44, (x, a, b2, nt2, P) => { poly(x, [P(.04, .12, .3), P(1.96, .12, .3), P(1.96, .9, .3), P(.04, .9, .3)], '#5e7a40'); poly(x, [P(.1, .18, .35), P(1.9, .18, .35), P(1.9, .84, .35), P(.1, .84, .35)], '#6f8f4a');
          [[.2, .3, 40], [.7, .28, 42], [1.25, .3, 41], [1.75, .32, 39], [.45, .62, 36], [1, .6, 38], [1.5, .64, 35], [1.88, .7, 33]].forEach(([u, v, hgt], n) => { const [ca, cb] = P(u, v, .35), cx = Math.round(ca), cy = Math.round(cb);
            for (let yy = 0; yy < hgt; yy++) { x.fillStyle = yy % 7 === 5 ? '#5e7d3e' : '#7a9a52'; x.fillRect(cx, cy - yy, 2, 1); x.fillStyle = yy % 7 === 5 ? '#6e8e46' : yy % 7 === 4 ? '#c8d89a' : '#9cb96f'; x.fillRect(cx, cy - yy, 1, 1); }
            for (let kk = 0; kk < 6; kk++) { const ly = cy - hgt + 4 + kk * 3 + (n % 2), dir = (kk + n) % 2 ? 1 : -1, cl = kk % 3 === 0 ? '#7a9a55' : kk % 3 === 1 ? '#5d7c43' : '#3d5630'; for (let s2 = 0; s2 < 4; s2++) { x.fillStyle = cl; x.fillRect(cx + (dir > 0 ? 2 + s2 : -1 - s2), ly + (s2 >> 1), 1, 1); } }
            x.fillStyle = '#3d5630'; x.fillRect(cx - 1, cy - hgt - 1, 2, 1); x.fillRect(cx + 1, cy - hgt - 2, 2, 1); });
        });
        parts[parts.length - 1].hit = P => { const p0 = P(0, .5, 0), p1 = P(2, .5, 0); return [[Math.min(p0[0], p1[0]) - 4, Math.min(p0[1], p1[1]) - 44], [Math.max(p0[0], p1[0]) + 4, Math.min(p0[1], p1[1]) - 44], [Math.max(p0[0], p1[0]) + 4, Math.max(p0[1], p1[1]) + 6], [Math.min(p0[0], p1[0]) - 4, Math.max(p0[1], p1[1]) + 6]]; };
        break;
      }
      // ---- 玖、拾的新家具（2026-12-18 第三段，企劃 lv9-10.md 第九節）：溫室、圖書室、宴會（玖）；大宅、棧橋（拾）；望樓的投幣式望遠鏡 ----
      case 'gh1': {   // 大王椰子（2×2）：大陶盆、一根灰白的粗樹幹（一圈一圈的節），頂上八片拱起來垂下的大羽狀葉（左上亮、右下暗）
        pot(1, 1, .5, 9, '#b8693f');
        FN(1, 1, 9, 50, (x, a, b2) => { const by = b2 - 1, TH2 = 30;
          for (let yy = 0; yy < TH2; yy++) { const w = yy < 4 ? 4 : 3; x.fillStyle = yy % 3 === 0 ? '#8e877b' : '#b8b1a2'; x.fillRect(a - 1, by - yy, w, 1); x.fillStyle = '#d6d0c2'; x.fillRect(a - 1, by - yy, 1, 1); }
          const cx = a + .5, cy = by - TH2;
          [[-2.9, 18], [-2.4, 20], [-1.9, 21], [-1.4, 20], [-.9, 18], [-.4, 16], [-2.2, 12], [-1.1, 12]].forEach(([ang, len], i) => { for (let t = 0; t <= len; t++) { const f2 = t / len, px = cx + Math.cos(ang) * t, py = cy + Math.sin(ang) * t + f2 * f2 * len * .55;
            x.fillStyle = i < 3 ? '#4f7a3e' : i < 6 ? '#5e8a46' : '#3f6532'; x.fillRect(Math.round(px), Math.round(py), 1, 1);
            if (t > 2 && t % 2 === 0) { const wl = Math.round((1 - f2) * 4) + 1; for (let s2 = 1; s2 <= wl; s2++) { x.fillStyle = s2 === 1 ? '#8ab86a' : i < 3 ? '#6e9a53' : '#4f7a3e'; x.fillRect(Math.round(px + Math.sin(ang) * s2 * .6), Math.round(py + s2), 1, 1); x.fillRect(Math.round(px - Math.sin(ang) * s2 * .6), Math.round(py + s2 * .5 + 1), 1, 1); } } } });
          x.fillStyle = '#6e5a3a'; x.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 2); });
        break;
      }
      case 'gh2': {   // 食蟲植物玻璃櫃（1×1）：原木矮腳櫃、上面一個玻璃罩（白色細框），裡面幾株豬籠草（綠色瓶子、紅色瓶口）、捕蠅草；外面玻璃上停著兩隻蚊子
        legs(.2, .2, .8, .8, 6, '#6e4528', .08); const bs = B(.15, .15, .85, .85, 6, 9, '#8a5a36'); T(bs, .2, .2, .8, .8, '#5e4a30');
        [[.32, .35, 15], [.55, .55, 12], [.7, .32, 14]].forEach(([u, v, h], k) => { B(u - .02, v - .02, u + .02, v + .02, 9, h - 3, '#4f7a3e', { grain: false }); B(u - .07, v - .07, u + .07, v + .07, h - 4, h, k === 1 ? '#7a9a55' : '#6e9a53', { grain: false }); B(u - .08, v - .08, u + .08, v + .08, h, h + .6, '#b8324a', { grain: false }); });
        B(.4, .62, .55, .78, 9, 10.5, '#8ab86a', { grain: false }); B(.42, .64, .53, .76, 10.5, 11, '#c8432f', { grain: false });
        B(.17, .17, .83, .83, 9, 22, '#e3eef1', { glass: true });   /* 第三段審稿：頂上也是透明玻璃（白色細框＋一道斜的反光），不是白蓋子 */
        [[.15, .15, .85, .2], [.15, .8, .85, .85], [.15, .2, .2, .8], [.8, .2, .85, .8]].forEach(([u0, v0, u1, v1]) => B(u0, v0, u1, v1, 22, 22.7, '#f3f1ec', { grain: false }));
        FN(.5, .5, 22.7, 1, (x, a, b2, nt2, P) => { const p0 = P(.3, .66, 22.4), p1 = P(.62, .3, 22.4), p2 = P(.48, .7, 22.4), p3 = P(.7, .48, 22.4); line(x, p0[0], p0[1], p1[0], p1[1], 'rgba(255,255,255,.85)'); line(x, p2[0], p2[1], p3[0], p3[1], 'rgba(255,255,255,.55)'); });
        FN(.86, .55, 18, 2, (x, a, b2) => { x.fillStyle = '#2a2a2a'; x.fillRect(a, b2, 2, 1); x.fillRect(a + 3, b2 - 4, 2, 1); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(a, b2 - 1, 1, 1); x.fillRect(a + 3, b2 - 5, 1, 1); });
        break;
      }
      case 'gh3': {   // 蛋殼吊椅（2×2）：圓盤底座、一根 C 形支架（從底座後面立起來、繞過蛋殼頂上彎到正上方、一個小鉤；深鐵灰），垂一小段鏈子吊著一個蛋殼形的藤椅（正面開口、裡面一個米白坐墊）
        const SW = f.colors[c].sw, dk = sh(SW, -.25);
        FN(.85, 1.0, 0, 3, (x, a, b2, nt2, P) => ext(x, P, .85, 1.0, .72, .62, 0, 2, '#3f444a', { top: '#5e656c' }));   /* 第三段審稿：圓盤底座、深鐵灰（原本近黑） */
        FN(.55, .55, 0, 52, (x, a, b2, nt2, P) => { const pts = [P(.14, 1.0, 2), P(.14, 1.0, 38)];   /* C 形支架：從底座後面那一邊立起來，繞過蛋殼頂上、彎到正上方，最後一個小鉤 */
          for (let k2 = 1; k2 <= 14; k2++) { const t = Math.PI - k2 / 14 * Math.PI; pts.push(P(.57 + .43 * Math.cos(t), 1.0, 38 + 11 * Math.sin(t))); }
          for (let k2 = 0; k2 < pts.length - 1; k2++) { const [p0, p1] = [pts[k2], pts[k2 + 1]]; line(x, p0[0], p0[1], p1[0], p1[1], '#4a4f55'); line(x, p0[0] + 1, p0[1], p1[0] + 1, p1[1], '#4a4f55'); line(x, p0[0], p0[1] - 1, p1[0], p1[1] - 1, k2 > 1 ? '#7a828a' : '#4a4f55'); }
          const hk = pts[pts.length - 1]; x.fillStyle = '#4a4f55'; x.fillRect(Math.round(hk[0]), Math.round(hk[1]), 2, 3); x.fillRect(Math.round(hk[0]) - 2, Math.round(hk[1]) + 3, 3, 1); x.fillRect(Math.round(hk[0]) - 2, Math.round(hk[1]) + 1, 1, 2);
          const egg = P(1.0, 1.0, 18); for (let yy = Math.round(hk[1]) + 4; yy < egg[1] - 14; yy++) { x.fillStyle = yy % 2 ? '#c3c8c9' : '#8e9396'; x.fillRect(Math.round(hk[0]) - 1, yy, 1, 1); } });
        FN(1.0, 1.0, 6, 30, (x, a, b2, nt2, P) => { const c0 = P(1, 1, 18), cx = Math.round(c0[0]), cy = Math.round(c0[1]);
          for (let yy = -14; yy <= 12; yy++) for (let xx = -11; xx <= 11; xx++) { const ey = yy < 0 ? yy / 14 : yy / 12, e = (xx / 11) ** 2 + ey * ey; if (e > 1) continue;
            const open = ((xx + 1) / 7.5) ** 2 + ((yy + 1) / 9.5) ** 2 < 1 && yy > -10, edge = e > .82, wv = (xx * 3 + yy * 2 + 40) % 5 < 2;
            x.fillStyle = open ? (yy > 3 ? '#efe6d2' : yy > -1 ? '#e2d6bc' : '#6e5a42') : edge ? dk : wv ? sh(SW, -.1) : xx < -4 && yy < -2 ? sh(SW, .12) : SW; x.fillRect(cx + xx, cy + yy, 1, 1); }
          x.fillStyle = '#f6efe0'; x.fillRect(cx - 4, cy + 2, 8, 2); });
        parts[parts.length - 1].hit = hitR(.1, .2, 1.8, 1.8, 52);
        break;
      }
      case 'gh4': {   // 澆花推車（1×1）：墨綠鐵推車（兩層、四個小輪子、一根把手），下層三個小陶盆，上層一個銅色澆水壺（長壺嘴）
        const SW = f.colors[c].sw; [[.2, .25], [.72, .25], [.2, .72], [.72, .72]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 1.4, '#2a2e31', { grain: false }));
        legs(.18, .22, .82, .8, 13, SW, .06); const lo = B(.16, .2, .84, .82, 3, 4, SW, { grain: false }); const hi = B(.16, .2, .84, .82, 11, 12, SW, { grain: false });
        B(.8, .22, .86, .8, 12, 18, SW, { grain: false }); B(.8, .3, .86, .72, 17, 18, sh(SW, .2), { grain: false });
        [.3, .5, .7].forEach((u, k) => { B(u - .08, .4, u + .08, .6, 4, 7, '#b8693f', { grain: false }); B(u - .06, .44, u + .06, .56, 7, 9, k % 2 ? '#6e9a53' : '#5e8a46', { grain: false }); });
        const can = B(.3, .35, .58, .65, 12, 18, '#c98a4a', { grain: false }); T(can, .34, .4, .54, .6, '#a86a32'); B(.36, .48, .52, .52, 18, 21, '#a86a32', { grain: false });
        FN(.58, .5, 15, 6, (x, a, b2) => { line(x, a, b2, a + 7, b2 - 5, '#c98a4a'); x.fillStyle = '#e0b07a'; x.fillRect(a + 6, b2 - 6, 2, 2); });
        break;
      }
      case 'gh5': {   // 換盆工作台（2×1，靠牆）：原木工作台、後面一塊洞洞板掛著小鏟子、剪刀、繩子；檯面一堆土、兩個空陶盆、一棵剛拔出來的小苗；下層一袋培養土
        const W0 = '#a8784a', DW = sh(W0, -.25); legs(.1, .12, 1.9, .9, 13, DW, .1); const tp = B(.06, .08, 1.94, .94, 13, 14.2, W0); B(.12, .2, 1.88, .86, 4, 5, W0);
        const bd = B(.08, .05, 1.92, .16, 14.2, 34, '#c9a46a'); for (let u = .2; u < 1.9; u += .18) for (let z = 16; z < 33; z += 3) D(bd, '+v', u, u + .04, z, z + .6, '#8a6a48');
        D(bd, '+v', .3, .36, 22, 30, '#8e9396'); D(bd, '+v', .26, .4, 20, 22.5, '#6e4528'); D(bd, '+v', .7, .9, 26, 29, '#c3c8c9'); D(bd, '+v', .74, .78, 22, 26, '#3d4246'); D(bd, '+v', .84, .88, 22, 26, '#3d4246'); D(bd, '+v', 1.3, 1.6, 21, 27, '#c9b48a'); D(bd, '+v', 1.36, 1.54, 23, 25, '#a89070');
        const dirt = B(.25, .35, .95, .8, 14.2, 16.4, '#5a4030', { grain: false }); T(dirt, .35, .42, .85, .72, '#6e5038');
        [[1.2, .55], [1.55, .5]].forEach(([u, v]) => { B(u - .13, v - .13, u + .13, v + .13, 14.2, 16.6, '#b8693f', { grain: false }); B(u - .15, v - .15, u + .15, v + .15, 16.6, 17.4, '#c97a4f', { grain: false }); });
        B(.6, .52, .66, .58, 16.4, 20, '#5e8a46', { grain: false }); B(.55, .48, .71, .62, 20, 22, '#7a9a55', { grain: false });
        const bag = B(.3, .3, 1.0, .8, 5, 10, '#7a6a48', { grain: false }); D(bag, '+v', .4, .9, 6.5, 8.5, '#e9dfc6'); D(bag, '+v', .5, .8, 7, 8, '#5e8a46');
        break;
      }
      case 'lb1': {   // 卡片目錄櫃（2×1，靠牆）：胡桃木櫃（四根短腳），正面 5 欄 × 6 層的小抽屜，每個一塊黃銅標籤框、一顆小拉環；有一格抽出來一半露出一排卡片
        const SW = f.colors[c].sw; legs(.1, .1, 1.9, .9, 3, sh(SW, -.3), .1); const cb = B(.06, .06, 1.94, .9, 3, 30, SW); B(.02, .02, 1.98, .94, 30, 31.6, sh(SW, .12));
        for (let col = 0; col < 5; col++) for (let row = 0; row < 6; row++) { const u0 = .14 + col * .36, z0 = 4.5 + row * 4.2; D(cb, '+v', u0, u0 + .32, z0, z0 + 3.8, sh(SW, .1)); D(cb, '+v', u0 + .1, u0 + .22, z0 + 2.2, z0 + 3.2, '#e6cc86'); D(cb, '+v', u0 + .14, u0 + .18, z0 + 1, z0 + 1.6, '#c9a24a'); }
        const dr = B(.86, .7, 1.18, 1.0, 16.9, 20.4, sh(SW, .1)); T(dr, .9, .74, 1.14, .96, '#f3ead6'); for (let v = .76; v < .96; v += .05) T(dr, .9, v, 1.14, v + .015, '#d6ccb4');
        break;
      }
      case 'lb2': {   // 閱覽長桌（4×2）：胡桃木長桌（六根粗腳、桌邊一條金線），桌面正中一排三盞黃銅桌燈（奶白燈罩，晚上亮），攤開的書、一疊書、一支筆
        const SW = f.colors[c].sw, DK = sh(SW, -.28); [[.25, .3], [1.9, .3], [3.6, .3], [.25, 1.55], [1.9, 1.55], [3.6, 1.55]].forEach(([u, v]) => B(u, v, u + .16, v + .16, 0, 11, DK));
        const tp = B(.12, .2, 3.88, 1.8, 11, 12.6, SW); D(tp, '+v', .12, 3.88, 11.6, 12, '#c9a24a'); D(tp, '+u', .2, 1.8, 11.6, 12, '#c9a24a'); T(tp, .25, .3, 3.75, 1.7, sh(SW, .08));
        [.9, 2.0, 3.1].forEach(u => { B(u - .03, .97, u + .03, 1.03, 12.6, 18, '#c9a24a', { grain: false }); B(u - .16, .9, u + .16, 1.1, 12.6, 13.2, '#a8862e', { grain: false }); B(u - .2, .86, u + .2, 1.14, 18, 21, '#f3ead6', { grain: false }); B(u - .22, .84, u + .22, 1.16, 21, 21.6, '#c9a24a', { grain: false }); L(u, 1, 19, 'dim', 12.6); });
        const bk = B(.45, .45, 1.0, .75, 12.6, 13.2, '#f6f1e4', { grain: false }); T(bk, .72, .45, .73, .75, '#c9b48a');
        [[2.5, 1.3, '#7a2e38'], [2.5, 1.3, '#2f4166'], [2.5, 1.3, '#5e8a46']].forEach(([u, v, cc], k) => B(u - .25 + k * .02, v - .15, u + .25 + k * .02, v + .15, 12.6 + k * 1.2, 13.8 + k * 1.2, cc, { grain: false }));
        B(1.4, 1.4, 1.75, 1.44, 12.6, 13, '#2a2a2a', { grain: false });
        break;
      }
      case 'lb3': {   // 書堆邊几（1×1）：一疊一疊橫放的精裝書疊到桌子高（每本顏色、大小不一、稍微歪），最上面一個瓷茶杯和小碟
        const cols = ['#7a2e38', '#2f4166', '#c9a54e', '#5e8a46', '#6e4a30', '#8c7299', '#45557a', '#a8473c', '#e9e1cf'];
        let z = 0; for (let k = 0; k < 9; k++) { const h = 1.2 + hash(k, 7) * .6, o2 = (hash(7, k) - .5) * .12, s2 = .3 + hash(k, 3) * .06; const bb = B(.5 - s2 + o2, .5 - s2 * .8 - o2, .5 + s2 + o2, .5 + s2 * .8 - o2, z, z + h, cols[k], { grain: false }); D(bb, '+v', .5 - s2 + o2 + .03, .5 + s2 + o2 - .03, z + .2, z + h - .2, '#f3ead6'); z += h; }
        const sau = B(.36, .36, .64, .64, z, z + .5, '#f6f3ec', { grain: false }); const cup = B(.43, .43, .57, .57, z + .5, z + 3, '#f6f3ec', { grain: false }); T(cup, .45, .45, .55, .55, '#a86a32'); D(cup, '+v', .43, .57, z + 2, z + 2.4, '#4a6fa5');
        break;
      }
      case 'bq1': {   // 十二人宴會長桌（8×3，連椅子）：長桌鋪桌巾（白／酒紅，四邊垂下來），桌上十二套白瓷盤、水杯，中間一條長長的花藝桌旗；兩邊各五張、兩頭各一張高背餐椅（酒紅絨布坐墊、金色細邊）
        const SW = f.colors[c].sw, dk = sh(SW, -.12), wd = '#5e3c22', fb = '#7a2e38';
        [1.3, 2.5, 3.7, 4.9, 6.1].forEach(u => chair(u, -.05, '+v', wd, fb)); [1.3, 2.5, 3.7, 4.9, 6.1].forEach(u => chair(u, 2.05, '-v', wd, fb)); chair(-.05, 1, '+u', wd, fb); chair(7.05, 1, '-u', wd, fb);
        legs(1.1, .95, 6.9, 2.05, 10.4, sh(wd, -.1), .12);
        const tb = B(.95, .82, 7.05, 2.18, 7.6, 11.6, dk, { grain: false }); D(tb, '+v', .95, 7.05, 7.6, 8.2, sh(dk, -.1)); D(tb, '+u', .82, 2.18, 7.6, 8.2, sh(dk, -.1));
        T(tb, .95, .82, 7.05, 2.18, SW); T(tb, 1.2, 1.38, 6.8, 1.62, c === 1 ? '#c9a24a' : '#e6dcc6');
        [1.8, 3.0, 4.2, 5.4, 6.6].forEach(u => { [1.1, 1.9].forEach(v => { T(tb, u - .2, v - .13, u + .2, v + .13, '#ffffff'); T(tb, u - .12, v - .08, u + .12, v + .08, '#efe9dc'); B(u + .22, v - .03, u + .28, v + .03, 11.6, 14, '#dfeef2', { glass: true }); }); });
        [1.25, 6.75].forEach(u => { T(tb, u - .13, 1.35, u + .13, 1.65, '#ffffff'); });
        [2.2, 4.0, 5.8].forEach(u => { B(u - .18, 1.38, u + .18, 1.62, 11.6, 13, c === 1 ? '#f3efe6' : '#c9a24a', { grain: false }); FN(u, 1.5, 13, 5, (x, a, b2) => { [[-3, 0, '#b8324a'], [-1, -2, '#f3efe6'], [1, -1, '#e8a0a8'], [3, 0, '#f3efe6'], [0, 1, '#5e8a46'], [-2, 1, '#6e9a53'], [2, 1, '#4f7a3e']].forEach(([dx, dy, cc]) => { x.fillStyle = cc; x.fillRect(a + dx, b2 + dy - 2, 2, 2); }); }); });
        break;
      }
      case 'bq2': {   // 香檳塔（1×1）：鋪白布的小圓桌，上面一座四層的香檳杯塔（寬口淺杯，一層比一層少），金色的酒從最上面一杯往下流；晚上會亮
        FN(.5, .5, 0, 12, (x, a, b2, nt2, P) => { ext(x, P, .5, .5, .42, .42, 0, 11, '#f3efe6', { top: '#fbf9f4' }); });
        FN(.5, .5, 11, 18, (x, a, b2) => { const by = b2 - 1;
          [[4, 0], [3, 4], [2, 8], [1, 12]].forEach(([n, dz]) => { const w = n * 5, x0 = a - Math.floor(w / 2); for (let k = 0; k < n; k++) { const gx = x0 + k * 5; x.fillStyle = '#e8f2f4'; x.fillRect(gx, by - dz - 3, 5, 1); x.fillStyle = '#e6cc86'; x.fillRect(gx + 1, by - dz - 2, 3, 1); x.fillStyle = '#f6e3a0'; x.fillRect(gx + 1, by - dz - 3, 3, 1); x.fillStyle = '#cfe6ea'; x.fillRect(gx + 2, by - dz - 1, 1, 1); x.fillStyle = '#dfeef2'; x.fillRect(gx + 1, by - dz, 3, 1); } });
          x.fillStyle = '#f0c24a'; for (let k = 0; k < 6; k++) x.fillRect(a + (k % 2 ? 2 : -3), by - 14 + k * 2, 1, 1); x.fillStyle = '#ffffff'; x.fillRect(a - 1, by - 16, 1, 1); x.fillRect(a + 3, by - 9, 1, 1); });
        L(.5, .5, 22, 'warm', 11);
        break;
      }
      case 'bq3': {   // 銀蓋餐車（1×2）：銀色推車（四個小輪子、兩層），上層一塊白布、一個大大的半圓銀蓋（頂上一顆提鈕、一道亮反光），旁邊一瓶紅酒、兩支高腳杯；下層疊著白盤子
        const SW = f.colors[c].sw; [[.22, .2], [.7, .2], [.22, 1.72], [.7, 1.72]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 1.4, '#3d4246', { grain: false }));
        legs(.18, .18, .82, 1.82, 13, SW, .06); B(.16, .16, .84, 1.84, 3, 4, SW, { grain: false }); const tp = B(.16, .16, .84, 1.84, 12, 13, SW, { grain: false }); T(tp, .2, .2, .8, 1.8, '#f6f3ec');
        [.5, .9].forEach((v, k) => B(.3, v, .7, v + .3, 4, 5.2 + k * .4, '#f6f3ec', { grain: false }));
        B(.78, .14, .86, .22, 13, 18, SW, { grain: false }); B(.78, 1.78, .86, 1.86, 13, 18, SW, { grain: false }); B(.78, .14, .86, 1.86, 17.4, 18.2, sh(SW, .2), { grain: false });
        FN(.5, 1.15, 13, 12, (x, a, b2, nt2, P) => { const tp2 = ext(x, P, .5, 1.15, .42, .42, 13, 22, '#dde2e3', { taper: t => Math.sqrt(Math.max(.05, 1 - t * t)), top: '#f4f6f6' }); const c0 = P(.5, 1.15, 22.1); x.fillStyle = '#c9a24a'; x.fillRect(Math.round(c0[0]) - 1, Math.round(c0[1]) - 2, 3, 2); x.fillStyle = '#ffffff'; x.fillRect(Math.round(c0[0]) - 7, Math.round(c0[1]) + 2, 3, 1); x.fillRect(Math.round(c0[0]) - 8, Math.round(c0[1]) + 3, 1, 3); x.fillRect(Math.round(c0[0]) + 3, Math.round(c0[1]) + 1, 2, 1); });   /* 第三段審稿：銀蓋再大、再亮 */
        B(.38, .32, .48, .42, 13, 18, '#4a1e24', { grain: false }); B(.41, .35, .45, .39, 18, 20, '#4a1e24', { grain: false });
        [[.62, .3], [.66, .48]].forEach(([u, v]) => { B(u - .01, v - .01, u + .01, v + .01, 13, 15, '#e8eef0', { grain: false }); B(u - .04, v - .04, u + .04, v + .04, 15, 17, '#cfe6ea', { glass: true }); });
        break;
      }
      case 'bq4': {   // 宴會花藝台（1×1）：白色圓柱花台（上下一圈線腳），上面一大盆插花（玫瑰一團一團、白色滿天星、垂下來的綠藤）
        const SW = f.colors[c].sw, alt = c === 1 ? '#e8a0a8' : '#f6e8d8';
        FN(.5, .5, 0, 18, (x, a, b2, nt2, P) => { ext(x, P, .5, .5, .32, .32, 0, 1.5, '#e6e0d4'); ext(x, P, .5, .5, .22, .22, 1.5, 15, '#f3efe6', { top: '#fbf9f4' }); ext(x, P, .5, .5, .3, .3, 15, 16.5, '#e6e0d4'); ext(x, P, .5, .5, .2, .2, 16.5, 19, '#d6ccb4'); });
        FN(.5, .5, 19, 14, (x, a, b2) => { const by = b2 - 1; for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? '#4f7a3e' : '#6e9a53'; for (let t = 0; t < 7 + k * 2; t++) x.fillRect(a + (k < 2 ? -6 - k : 5 + k - 2), by + t, 1, 1); }
          for (let yy = -10; yy <= 1; yy++) for (let xx = -8; xx <= 8; xx++) { const e = (xx / 8) ** 2 + ((yy + 4.5) / 6) ** 2; if (e > 1) continue; const n = hash(xx + 20, yy + 20); x.fillStyle = n > .78 ? '#ffffff' : n > .5 ? SW : n > .3 ? alt : n > .15 ? sh(SW, -.18) : '#5e8a46'; x.fillRect(a + xx, by + yy, 1, 1); } });
        break;
      }
      case 'tw1': {   // 投幣式望遠鏡（1×1）：觀景台那種——圓底座、一根粗柱子，上面一顆大大的雙筒鐵頭（兩根鏡筒往前伸、微微朝上，後面兩個灰色目鏡，側面一塊金色投幣孔），旁邊一根小把手
        const SW = f.colors[c].sw, dk = sh(SW, -.25), lt = sh(SW, .2);
        FN(.5, .5, 0, 20, (x, a, b2, nt2, P) => { ext(x, P, .5, .5, .32, .32, 0, 1.5, dk); ext(x, P, .5, .5, .1, .1, 1.5, 15, SW, { top: lt }); ext(x, P, .5, .5, .16, .16, 15, 16.5, dk); });
        const hd = B(.13, .28, .87, .92, 16.5, 26, SW, { grain: false }); T(hd, .17, .32, .83, .88, lt);   /* 第三段審稿：頭放大 1.5 倍、兩根鏡筒往前伸、微微朝上，投幣孔金色，目鏡不要黑 */
        [.2, .56].forEach(u => { B(u, .16, u + .24, .3, 19.5, 24, dk, { grain: false }); const tb = B(u - .01, .0, u + .25, .17, 20.5, 25.5, dk, { grain: false }); T(tb, u + .03, .02, u + .21, .14, lt); });
        [.24, .6].forEach(u => { const ep = B(u, .92, u + .16, 1.0, 20.5, 23.5, '#7d8488', { grain: false }); D(ep, '+v', u + .04, u + .12, 21.2, 22.8, '#b8c8cc'); });
        D(hd, '+u', .42, .78, 18.5, 23.5, '#c9a24a'); D(hd, '+u', .58, .62, 19.2, 22.8, '#5e4a20'); D(hd, '+v', .4, .6, 24, 25.2, '#f0c24a');
        B(.87, .55, 1.0, .63, 18, 19, '#c3c8c9', { grain: false });
        break;
      }
      case 'gr2': {   // 浣熊大王雕像（2×2）：方石座（一圈線腳、正面一塊金色小牌），上面一隻站著的浣熊大王（皇冠、披風、一手叉腰、一手往前指，尾巴一圈一圈），整尊同一個石頭／青銅色
        const SW = f.colors[c].sw, dk = sh(SW, -.18), dd = sh(SW, -.32), lt = sh(SW, .12);
        const pd = B(.3, .3, 1.7, 1.7, 0, 3, sh(SW, -.06), { grain: false }); B(.42, .42, 1.58, 1.58, 3, 12, SW, { grain: false }); const cap = B(.34, .34, 1.66, 1.66, 12, 14, sh(SW, -.06), { grain: false }); D(pd, '+v', .3, 1.7, 2, 3, dk);
        B(.75, 1.58, 1.25, 1.6, 6, 9, '#c9a24a', { grain: false });
        [[.78, .9], [1.08, .9]].forEach(([u, v]) => B(u, v, u + .16, v + .2, 14, 22, dk, { grain: false }));
        B(.6, .75, 1.4, 1.2, 18, 34, SW, { grain: false }); B(.55, .72, 1.45, .95, 20, 34, dk, { grain: false });
        B(.7, .8, 1.3, 1.25, 22, 30, lt, { grain: false });
        B(.36, .85, .6, 1.08, 26, 31, SW, { grain: false }); B(1.38, .95, 1.75, 1.12, 30, 32, SW, { grain: false }); B(1.68, .98, 1.8, 1.1, 30.5, 32.5, lt, { grain: false });
        const MK = c === 0 ? '#5a5650' : sh(SW, -.55), hd = B(.72, .78, 1.28, 1.24, 34, 41, SW, { grain: false }); D(hd, '+v', .74, 1.26, 36.5, 38.5, MK); D(hd, '+u', .8, 1.24, 36.5, 38.5, MK);   /* 第三段審稿：面罩更深 */ D(hd, '+v', .82, .92, 37, 38, lt); D(hd, '+v', 1.08, 1.18, 37, 38, lt); D(hd, '+v', .96, 1.04, 35, 36, dd);
        [[.72, .86], [1.12, 1.26]].forEach(([u0, u1]) => B(u0, .85, u1, 1.0, 41, 43, dk, { grain: false }));
        B(.78, .82, 1.22, 1.2, 41, 43, '#d4b04a', { grain: false }); [.84, .97, 1.1].forEach(u => B(u, .9, u + .08, 1.12, 43, 44.6, '#e6cc86', { grain: false }));   /* 兩種顏色都戴金皇冠 */
        for (let k = 0; k < 6; k++) B(.16 - k * .02, 1.2 + k * .06, .5 - k * .02, 1.5 + k * .06, 13 + k * 3.2, 16.6 + k * 3.2, k % 2 ? sh(SW, -.38) : sh(SW, .08), { grain: false });   /* 尾巴放大、一圈深一圈淺（同材質） */
        break;
      }
      case 'gr3': {   // 羅盤拼花地墊（4×4，地板層）：大理石拼花——外圈深灰一圈刻度、裡面米白，中間一顆八角星（四長四短，亮暗兩半、金色和深灰），正中一顆金點；北邊那根尖亮金（第三段審稿：朱色只給印章、紅線、絆）
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: .4, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => {
          const O = P(0, 0, .4), Eu = P(1, 0, .4), Ev = P(0, 1, .4), au = Eu[0] - O[0], bu = Eu[1] - O[1], av = Ev[0] - O[0], bv = Ev[1] - O[1], det = au * bv - av * bu;
          const toUV = (sx, sy) => { const dx = sx - O[0], dy = sy - O[1]; return [(dx * bv - dy * av) / det, (au * dy - bu * dx) / det]; };
          const cs = [P(0, 0, .4), P(W, 0, .4), P(0, H, .4), P(W, H, .4)], x0 = Math.floor(Math.min(...cs.map(q => q[0]))), x1 = Math.ceil(Math.max(...cs.map(q => q[0]))), y0 = Math.floor(Math.min(...cs.map(q => q[1]))), y1 = Math.ceil(Math.max(...cs.map(q => q[1])));
          const R = 1.92, star = (du, dv) => { const ang = Math.atan2(dv, du), r = Math.hypot(du, dv), k8 = ang / (Math.PI / 4), fr = Math.abs(k8 - Math.round(k8)), main = Math.round(k8) % 2 === 0, tip = main ? 1.5 : .95; return r < tip * (1 - fr * 2.4) + .12 ? { main, half: (k8 - Math.round(k8)) > 0, north: Math.round(k8) === -2 || Math.round(k8) === 6 } : null; };
          for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) { const [u, v] = toUV(sx + .5, sy + .5), du = u - W / 2, dv = v - H / 2, r = Math.hypot(du, dv); if (r > R) continue; let cc;
            if (r > R - .2) cc = '#5a5f63'; else if (r > R - .32) cc = (Math.round(Math.atan2(dv, du) / (Math.PI / 16)) % 2 ? '#c9a24a' : '#e9e3d6'); else if (r > R - .38) cc = '#5a5f63';
            else { const st = star(du, dv); if (r < .12) cc = '#c9a24a'; else if (st) cc = st.north && st.main ? (st.half ? '#f6d872' : '#c99a2e') : st.main ? (st.half ? '#e6cc86' : '#b8913a') : (st.half ? '#8e9396' : '#5a5f63'); else cc = hash(sx, sy) > .92 ? '#d6d0c2' : '#f3efe6'; }
            x.fillStyle = cc; x.fillRect(sx, sy, 1, 1); } } });
        break;
      }
      case 'gr4': {   // 落地大座鐘（1×1，靠牆）：胡桃木高櫃（底座、細腰、頂上一個弧形冠），上段米白鐘面（羅馬字刻度、兩根指針），中段玻璃門裡一根金色鐘擺
        const SW = f.colors[c].sw, lt = sh(SW, .14); B(.12, .15, .88, .85, 0, 6, SW); const md = B(.2, .2, .8, .8, 6, 30, SW); const hd = B(.14, .16, .86, .84, 30, 41, SW); B(.1, .14, .9, .86, 41, 42.5, lt); B(.3, .3, .7, .7, 42.5, 44, '#c9a24a', { grain: false });
        D(md, '+v', .28, .72, 9, 27, '#3a2416'); D(md, '+v', .32, .68, 10, 26, '#cfe6ea'); D(md, '+v', .48, .52, 15, 25, '#c9a24a'); D(md, '+v', .42, .58, 12, 15, '#e6cc86');
        FN(.5, .84, 35.5, 1, (x, a, b2) => { for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { const e = xx * xx + yy * yy; if (e > 18) continue; x.fillStyle = e > 13 ? '#c9a24a' : '#f6f1e4'; x.fillRect(a + xx, b2 + yy, 1, 1); } x.fillStyle = '#2a2a2a'; [[0, -3], [3, 0], [0, 3], [-3, 0]].forEach(([dx, dy]) => x.fillRect(a + dx, b2 + dy, 1, 1)); x.fillRect(a, b2 - 2, 1, 2); x.fillRect(a, b2, 2, 1); });
        break;
      }
      case 'gr5': {   // 玄關傘架（1×1）：黃銅圓筒（上下兩圈線腳），插著四五把客人忘記的傘（直傘的彎把手、收起來的傘頂，各種顏色）
        const SW = f.colors[c].sw; FN(.5, .5, 0, 13, (x, a, b2, nt2, P) => { ext(x, P, .5, .5, .26, .26, 0, 12, SW, { top: '#3a3028' }); ext(x, P, .5, .5, .28, .28, 0, 1, sh(SW, -.2)); ext(x, P, .5, .5, .28, .28, 10.5, 12, sh(SW, .2), { top: '#3a3028' }); });
        FN(.5, .5, 11, 14, (x, a, b2) => { const by = b2 - 1; [[-3, 9, '#2f4166'], [-1, 12, '#7a2e38'], [1, 10, '#3d4246'], [3, 8, '#d4a83c'], [0, 7, '#5e8a46']].forEach(([dx, h, cc], k) => { x.fillStyle = cc; x.fillRect(a + dx, by - h, 2, h); x.fillStyle = sh(cc, .2); x.fillRect(a + dx, by - h, 1, h - 2); x.fillStyle = k % 2 ? '#6e4528' : '#2a2a2a'; x.fillRect(a + dx, by - h - 3, 1, 3); x.fillRect(a + dx + 1, by - h - 3, 2, 1); x.fillRect(a + dx + 2, by - h - 2, 1, 1); }); });
        break;
      }
      case 'dn1': {   // 合夥人書桌（4×3）：桃花心木的大書桌（兩邊都有抽屜，南北兩面一樣），桌面一整塊酒紅皮革、金色邊框，桌上一盞黃銅雙頭燈（奶白燈罩）、墨水台和羽毛筆、兩疊文件；南北各一張深咖啡皮革扶手椅（北邊那張背對、一直空著）
        const SW = f.colors[c].sw, DK = sh(SW, -.25), LT = sh(SW, .12);
        const club = (u, v, face) => { const st0 = parts.length, back = face === '+v' ? [u + .1, v + .05, u + .9, v + .3] : [u + .1, v + .7, u + .9, v + .95], LE = '#5a3424';   /* 一張椅子一組（grp），北邊那張整組先畫、南邊那張整組後畫（第三段審稿：椅子跟桌面排錯前後） */
          B(u + .1, v + .1, u + .9, v + .9, 0, 7, LE, { grain: false }); B(u + .18, v + .18, u + .82, v + .82, 7, 8.4, sh(LE, .15), { grain: false }); B(back[0], back[1], back[2], back[3], 7, 18, LE, { grain: false }); B(back[0], back[1], back[2], back[3], 18, 18.6, sh(LE, .18), { grain: false });   /* 第三段審稿：椅背加高，北邊那張也看得到 */ B(u + .05, v + .2, u + .22, v + .8, 7, 11.5, sh(LE, -.1), { grain: false }); B(u + .78, v + .2, u + .95, v + .8, 7, 11.5, sh(LE, -.1), { grain: false }); gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        club(1.5, -.12, '+v');
        { const bd = B(.35, .95, 3.65, 2.05, 0, 11, SW);   /* 桌身一整塊（兩邊抽屜、中間容膝的空檔用深色畫），桌面才不會被抽屜櫃蓋掉一半（第三段審稿） */
          [[.35, 1.55], [2.45, 3.65]].forEach(([u0, u1]) => { for (const z of [1.5, 5, 8.2]) { D(bd, '+v', u0 + .08, u1 - .08, z, z + 2.6, LT); D(bd, '+v', (u0 + u1) / 2 - .08, (u0 + u1) / 2 + .08, z + 1.1, z + 1.6, '#c9a24a'); } });
          for (const z of [1.5, 5, 8.2]) D(bd, '+u', 1.03, 1.97, z, z + 2.6, LT); D(bd, '+v', 1.62, 2.38, 0, 9.4, '#2e1c16'); D(bd, '+v', .35, 3.65, 0, .8, DK); }
        const tp = B(.25, .85, 3.75, 2.15, 11, 12.8, SW); T(tp, .36, .94, 3.64, 2.06, '#c9a24a'); T(tp, .44, 1.02, 3.56, 1.98, '#6e2430'); D(tp, '+v', .25, 3.75, 11, 11.6, DK);
        B(1.85, 1.45, 1.92, 1.52, 12.8, 20, '#c9a24a', { grain: false }); B(1.6, 1.44, 2.17, 1.53, 20, 20.4, '#c9a24a', { grain: false }); [1.6, 2.17].forEach(u => B(u - .12, 1.4, u + .12, 1.58, 17.6, 19.8, '#f3ead6', { grain: false })); L(1.88, 1.5, 19, 'dim', 12.8);
        B(2.7, 1.25, 2.9, 1.42, 12.8, 13.8, '#2a2622', { grain: false }); FN(2.8, 1.33, 13.8, 6, (x, a, b2) => { x.fillStyle = '#f6f3ec'; x.fillRect(a, b2 - 5, 1, 5); x.fillRect(a + 1, b2 - 6, 1, 3); });
        [[.9, 1.3, 3], [3.1, 1.6, 2]].forEach(([u, v, n]) => { for (let k = 0; k < n; k++) B(u - .3, v - .2, u + .3, v + .2, 12.8 + k * .45, 13.25 + k * .45, k % 2 ? '#f3efe6' : '#e9e3d6', { grain: false }); });
        club(1.5, 2.05, '-v');
        parts[parts.length - 1].hit = hitR(0, 0, 4, 3, 21);
        break;
      }
      case 'gu1': {   // 行李架（2×1）：黃銅交叉腳的折疊架、兩條深色帆布帶，上面一個咖啡色皮行李箱（兩條皮帶、金色扣子、一張旅行貼紙）
        const SW = f.colors[c].sw; FN(1, .5, 0, 12, (x, a, b2, nt2, P) => { [[.2, .2, 1.8, .2], [.2, .8, 1.8, .8]].forEach(([u0, v0, u1, v1]) => { const p0 = P(u0, v0, 0), p1 = P(u1, v1, 10), p2 = P(u1, v1, 0), p3 = P(u0, v0, 10); line(x, p0[0], p0[1], p1[0], p1[1], SW); line(x, p2[0], p2[1], p3[0], p3[1], sh(SW, -.2)); }); });
        B(.18, .18, 1.82, .82, 10, 10.6, '#3d3a38', { grain: false });
        const cs = B(.3, .22, 1.7, .78, 10.6, 18, '#8a5a36', { grain: false }); T(cs, .32, .24, 1.68, .76, '#9a6a40'); [.7, 1.3].forEach(u => { D(cs, '+v', u - .05, u + .05, 10.6, 18, '#5e3c22'); T(cs, u - .05, .22, u + .05, .78, '#5e3c22'); D(cs, '+v', u - .07, u + .07, 15, 16, '#e6cc86'); });
        D(cs, '+v', .95, 1.2, 12.5, 15.5, '#f0c24a'); D(cs, '+v', 1.0, 1.15, 13.2, 14.6, '#b33a2f'); B(.92, .45, 1.08, .55, 18, 19, '#5e3c22', { grain: false });
        break;
      }
      case 'gu2': {   // 客房迷你吧（1×1，靠牆）：胡桃木小櫃，下面一台小冰箱（玻璃門、裡面兩瓶水），檯面一個托盤：兩個倒扣的杯子、一小張價目表
        const SW = f.colors[c].sw; const cb = B(.1, .1, .9, .88, 0, 15, SW); B(.06, .06, .94, .92, 15, 16, sh(SW, .12));
        D(cb, '+v', .18, .82, 1.5, 12, '#3a3a40'); D(cb, '+v', .22, .78, 2, 11.5, '#cfe6ea'); D(cb, '+v', .3, .38, 3, 9.5, '#bfe0ea'); D(cb, '+v', .3, .38, 9.5, 10.5, '#4a8fd0'); D(cb, '+v', .55, .63, 3, 9.5, '#bfe0ea'); D(cb, '+v', .55, .63, 9.5, 10.5, '#4a8fd0'); D(cb, '+v', .72, .76, 5, 9, '#c3c8c9');
        const tr = B(.2, .25, .8, .7, 16, 16.6, '#6e4528', { grain: false }); [[.35, .45], [.52, .45]].forEach(([u, v]) => B(u - .06, v - .06, u + .06, v + .06, 16.6, 19, '#e3eef1', { glass: true })); B(.62, .3, .76, .5, 16.6, 19.5, '#f6f3ec', { grain: false });
        break;
      }
      case 'pr1': {   // 釣竿架（1×1）：原木 A 字架、三支釣竿斜靠著（兩顆寬、軟木握把、銀色捲線器、橘白浮標），腳邊一個藍色水桶（空的）
        const SW = f.colors[c].sw; B(.2, .2, .8, .35, 0, 2, SW); B(.25, .25, .3, .3, 2, 16, sh(SW, -.15)); B(.7, .25, .75, .3, 2, 16, sh(SW, -.15)); B(.2, .22, .8, .32, 13, 14, SW);
        FN(.5, .4, 2, 44, (x, a, b2) => { const by = b2 - 1; [[-5, '#3d4246'], [0, '#5a3a2a'], [5, '#2f4166']].forEach(([dx, cc], k) => { line(x, a + dx, by, a + dx + 6 + k, by - 40 + k * 2, cc); line(x, a + dx + 1, by, a + dx + 7 + k, by - 40 + k * 2, sh(cc, .22)); x.fillStyle = '#c9a46a'; x.fillRect(a + dx, by - 6, 2, 5);   /* 第三段審稿：竿子加粗（兩顆寬）、軟木握把、看得出來的捲線器 */
          x.fillStyle = '#8e9396'; x.fillRect(a + dx - 2, by - 11, 3, 4); x.fillStyle = '#d6dadb'; x.fillRect(a + dx - 2, by - 11, 1, 2); x.fillStyle = '#2a2a2a'; x.fillRect(a + dx - 3, by - 9, 1, 1); x.fillStyle = k === 1 ? '#e8833a' : '#f6f3ec'; x.fillRect(a + dx + 7 + k, by - 36 + k * 2, 2, 2); }); });
        FN(.5, .75, 0, 6, (x, a, b2, nt2, P) => { ext(x, P, .55, .72, .16, .16, 0, 5, '#3f6fa0', { top: '#2a4a6e' }); });
        break;
      }
      case 'pr2': {   // 螃蟹籠（1×1）：兩個方形的藍色網籠疊在一起（深色鐵框、一格一格的網），上面一圈繩子、一個橘色浮球
        const SW = f.colors[c].sw; [[0, .12, .88], [7, .2, .8]].forEach(([z0, a0, a1]) => { const cg = B(a0, a0, a1, a1, z0, z0 + 7, SW, { glass: true, frost: .55, rim: false, grain: false }); for (let t = a0; t <= a1 + .01; t += .19) { D(cg, '+v', t - .015, t + .015, z0, z0 + 7, '#2a3350'); D(cg, '+u', t - .015, t + .015, z0, z0 + 7, '#2a3350'); } for (const z of [z0 + 2.3, z0 + 4.6]) { D(cg, '+v', a0, a1, z, z + .3, '#2a3350'); D(cg, '+u', a0, a1, z, z + .3, '#2a3350'); } T(cg, a0, a0, a1, a1, sh(SW, -.1)); });
        B(.3, .3, .7, .7, 14, 14.8, '#c9b48a', { grain: false }); FN(.65, .65, 14.8, 4, (x, a, b2) => { for (let yy = -3; yy <= 0; yy++) for (let xx = -2; xx <= 2; xx++) if (xx * xx + (yy + 1.5) ** 2 < 5) { x.fillStyle = xx < 0 && yy < -1 ? '#f6a86a' : '#e8833a'; x.fillRect(a + xx, b2 + yy, 1, 1); } });
        break;
      }
      case 'pr3': {   // 立槳衝浪板架（2×1，靠牆）：原木架子（兩根立柱、三層橫桿），放兩塊衝浪板（長長的橢圓、一條白線）、一支槳斜靠著
        const SW = f.colors[c].sw, WD = '#a8784a'; [[.15, .2], [1.75, .2]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 26, WD));
        [6, 14].forEach(z => B(.1, .15, 1.9, .35, z, z + 1, WD));
        [[7, 0], [15, 1]].forEach(([z, k]) => FN(1, .55, z, 3, (x, a, b2, nt2, P) => { const pts = []; for (let t = 0; t <= 24; t++) { const f2 = t / 24, u = .05 + f2 * 1.9, wv = .26 * Math.sqrt(Math.max(0, 1 - ((f2 - .5) / .5) ** 4)); pts.push(P(u, .55 - wv, z + 1)); } for (let t = 24; t >= 0; t--) { const f2 = t / 24, u = .05 + f2 * 1.9, wv = .26 * Math.sqrt(Math.max(0, 1 - ((f2 - .5) / .5) ** 4)); pts.push(P(u, .55 + wv, z + 1)); }
          poly(x, pts.map(([a2, b3]) => [a2, b3 + 1]), sh(k ? SW : '#f6f3ec', -.2)); poly(x, pts, k ? SW : '#f6f3ec'); const m0 = P(.2, .55, z + 1.05), m1 = P(1.8, .55, z + 1.05); line(x, m0[0], m0[1], m1[0], m1[1], k ? '#ffffff' : SW); }));
        FN(1.6, .7, 0, 30, (x, a, b2) => { line(x, a, b2, a + 3, b2 - 28, '#3d4246'); x.fillStyle = '#1e2023'; x.fillRect(a - 1, b2 - 3, 3, 4); x.fillRect(a + 2, b2 - 29, 3, 2); });
        break;
      }
      // ---- 捌的新家具（健身房、地下室）----
      case 'gym1': {   // 跑步機（4×2，第一輪審稿從 2×1 放大）：灰色底座、中間一條 3 顆寬的黑色跑帶（一條條橫紋）、兩側銀色扶邊；前端兩根立柱撐一塊控制面板（晚上螢幕亮藍）、一圈扶手
        const bs = B(.2, .4, 3.4, 1.6, 0, 3, '#5a5f63', { grain: false }); D(bs, '+v', .2, 3.4, 0, 1, '#3d4246');
        const bt = B(.35, .62, 3.1, 1.38, 3, 3.6, '#1e2023', { grain: false }); for (let u = .45; u < 3.1; u += .22) T(bt, u, .64, u + .05, 1.36, '#2e3236');
        B(.2, .42, 3.4, .6, 3, 4.2, '#c3c8c9', { grain: false }); B(.2, 1.4, 3.4, 1.58, 3, 4.2, '#c3c8c9', { grain: false });
        [.45, 1.45].forEach(v => B(3.25, v, 3.4, v + .12, 3, 20, '#8e9396', { grain: false }));
        const cs = B(3.1, .3, 3.75, 1.7, 20, 23, '#3d4246', { grain: false }); T(cs, 3.2, .5, 3.55, 1.5, '#2a2e31'); T(cs, 3.25, .7, 3.5, 1.3, night ? '#7ab8e8' : '#3a5f80'); DG(cs, '+v', 3.15, 3.7, 20.5, 22.5, night ? '#7ab8e8' : '#4a6f90');
        [.42, 1.52].forEach(v => B(2.4, v, 3.25, v + .08, 16, 17, '#c3c8c9', { grain: false }));   // 兩側扶手
        break;
      }
      case 'gym2': {   // 重訓架＋臥推椅（3×3，第一輪審稿從 2×2 放大）：後面兩根黑色立柱（底座一塊黑板）、J 型掛鉤上一根銀色槓鈴（兩頭疊三片黑槓片）；前面一張長長的黑色臥推椅；地上兩片備用槓片
        const P2 = '#2a2e31'; B(.2, .15, 2.8, .7, 0, .8, '#3d4246', { grain: false });
        [[.5, .35], [2.38, .35]].forEach(([u, v]) => { B(u, v, u + .14, v + .14, .8, 30, P2, { grain: false }); B(u + .02, v + .14, u + .12, v + .24, 22, 24, '#8e9396', { grain: false }); });
        B(.05, .42, 2.95, .5, 24, 25, '#c3c8c9', { grain: false });
        [[.12, .3], [2.6, .3]].forEach(([u, w2]) => [0, 1, 2].forEach(n => B(u + n * .07, .32, u + n * .07 + .06, .6, 20.5 - n, 28.5 + n, n % 2 ? '#3d4246' : '#1e2023', { grain: false })));
        legs(1.15, 1.0, 1.85, 2.75, 4, '#3d4246', .1); const bn = B(1.1, 1.0, 1.9, 2.8, 4, 6.5, P2, { grain: false }); T(bn, 1.15, 1.05, 1.85, 2.75, '#3d4246'); T(bn, 1.2, 1.1, 1.8, 1.25, '#5a5f63');
        [[.25, 2.2], [2.35, 2.25]].forEach(([u, v]) => { B(u, v, u + .35, v + .35, 0, 1.3, '#1e2023', { grain: false }); B(u + .04, v + .04, u + .31, v + .31, 1.3, 2.4, '#2e3236', { grain: false }); });
        break;
      }
      case 'gym3': {   // 啞鈴架（2×1，靠牆）：兩層斜斜的銀色架子，一對一對六角啞鈴（黑色、銀把手，越右邊越大）
        const fr = '#8e9396'; [.1, 1.82].forEach(u => B(u, .15, u + .08, .85, 0, 11, fr, { grain: false }));
        [[2.5, .55, .85], [7, .2, .55]].forEach(([z, v0, v1]) => { B(.1, v0, 1.9, v1, z, z + .6, '#c3c8c9', { grain: false });
          for (let k2 = 0; k2 < 4; k2++) { const u0 = .25 + k2 * .4, s2 = .1 + k2 * .015; B(u0, (v0 + v1) / 2 - s2, u0 + .07, (v0 + v1) / 2 + s2, z + .6, z + 2.2 + k2 * .3, '#1e2023', { grain: false }); B(u0 + .25, (v0 + v1) / 2 - s2, u0 + .32, (v0 + v1) / 2 + s2, z + .6, z + 2.2 + k2 * .3, '#1e2023', { grain: false }); B(u0 + .07, (v0 + v1) / 2 - .02, u0 + .25, (v0 + v1) / 2 + .02, z + 1.2, z + 1.6, '#c3c8c9', { grain: false }); } });
        break;
      }
      case 'gym4': {   // 瑜伽墊（1×2，地板層）：一條墊子，尾端捲起來一截
        const SW = f.colors[c].sw, m = B(.18, .15, .82, 1.6, 0, .5, SW, { grain: false }); T(m, .2, .17, .8, .22, sh(SW, .15));
        const rl = B(.18, 1.6, .82, 1.88, 0, 2.4, sh(SW, -.08), { grain: false }); T(rl, .2, 1.62, .8, 1.86, sh(SW, .12)); D(rl, '+u', 1.62, 1.86, .4, 2.0, sh(SW, -.3));
        break;
      }
      case 'gym5': {   // 拳擊沙袋（1×1；第③段審稿：鏈子只留短短一截、沙袋放大，商店小圖才不像滅火器）：天花板垂下一小段鏈子、紅色皮沙袋（上下兩圈黑帶）
        const SW = f.colors[c].sw;
        FN(.5, .5, 30, 4, (x, a, b2) => { x.fillStyle = '#8e9396'; for (let k2 = 0; k2 < 4; k2 += 2) x.fillRect(a, b2 - k2, 1, 1); x.fillStyle = '#5a5f63'; for (let k2 = 1; k2 < 4; k2 += 2) x.fillRect(a, b2 - k2, 1, 1); });
        const bg = B(.22, .22, .78, .78, 6, 30, SW, { grain: false }); D(bg, '+v', .22, .78, 26, 27.5, '#1e2023'); D(bg, '+u', .22, .78, 26, 27.5, '#1e2023'); D(bg, '+v', .22, .78, 8, 9.5, '#1e2023'); D(bg, '+u', .22, .78, 8, 9.5, '#1e2023'); D(bg, '+v', .25, .33, 11, 24, sh(SW, .2)); T(bg, .3, .3, .7, .7, sh(SW, -.1));
        break;
      }
      case 'th1': {   // 爆米花機（1×1）：紅色小推車、玻璃箱裡堆滿黃色爆米花、頂上一盞小燈（晚上亮）
        const rd = '#b33a2f'; legs(.22, .22, .78, .78, 6, '#3d4246', .07);
        const cb = B(.18, .2, .82, .8, 6, 13, rd, { grain: false }); D(cb, '+v', .24, .76, 9, 11, '#f0c24a'); D(cb, '+u', .26, .74, 9, 11, '#f0c24a');
        B(.22, .24, .78, .76, 13, 14, '#f3e6b0', { grain: false }); B(.22, .24, .78, .76, 14, 22, '#cfe6ea', { glass: true });
        B(.24, .26, .76, .74, 14, 17, '#f6e08a', { grain: false });
        const tp = B(.15, .18, .85, .82, 22, 23.5, rd, { grain: false }); T(tp, .4, .4, .6, .6, '#f0c24a'); B(.45, .45, .55, .55, 23.5, 25, '#f0c24a', { grain: false });
        L(.5, .5, 20, 'dim');
        break;
      }
      case 'wc1': {   // 橡木桶品酒桌（1×1，第一輪審稿重畫）：一個橫放的橡木桶（兩道鐵箍、桶身一條條木板）架在兩塊小木墊上，桶頂放一瓶紅酒、兩只高腳杯
        const ok = '#8a5a36', okd = '#6e4528', okl = '#a8784a';
        [.15, .73].forEach(u0 => B(u0, .2, u0 + .12, .8, 0, 1.5, '#5e3c22'));   // 兩塊小木墊
        const sl = [[.22, 3], [.3, 6.5], [.4, 8.5], [.5, 9.2], [.6, 8.5], [.7, 6.5], [.78, 3]];   // 一條一條的木板（v 方向的位置、高度），中間最高 → 橫放的圓
        sl.forEach(([v, hz], n) => { const b2 = B(.1, v - .06, .9, v + .06, 1.2, 1.2 + hz, n % 2 ? ok : okl, { grain: false }); [.28, .72].forEach(u => { D(b2, '+v', u - .03, u + .03, 1.2, 1.2 + hz, '#4a4f53'); T(b2, u - .03, v - .06, u + .03, v + .06, '#5a5f63'); }); });
        const cap = B(.86, .22, .92, .78, 1.6, 9.6, okd, { grain: false }); D(cap, '+u', .3, .7, 4, 7, sh(okd, -.2));   // 桶底（看得到一圈）
        B(.35, .44, .47, .56, 10.4, 15.5, '#3a1a20', { grain: false }); B(.38, .47, .44, .53, 15.5, 17.5, '#2a1418', { grain: false });
        [[.58, .4], [.6, .6]].forEach(([u, v]) => { B(u, v, u + .05, v + .05, 10.4, 12.4, '#e8eef0', { grain: false }); B(u - .03, v - .03, u + .08, v + .08, 12.4, 14.4, '#cfe6ea', { glass: true }); B(u - .02, v - .02, u + .07, v + .07, 12.4, 13.2, '#7a1e2a', { grain: false }); });
        break;
      }
      case 'sp1': {   // 落地喇叭一對（2×1）：兩支細高的黑色喇叭（左右兩端），正面一顆高音、兩顆低音單體，底下四顆釘腳
        [[.15, .55], [1.45, 1.85]].forEach(([u0, u1]) => { const sp = B(u0, .3, u1, .75, .8, 26, '#2a2e31', { grain: false }); D(sp, '+v', u0 + .03, u1 - .03, 25.4, 26, '#5a5f63');
          [[22, 1.6], [15, 3], [8, 3]].forEach(([z, r2]) => { D(sp, '+v', (u0 + u1) / 2 - r2 * .045, (u0 + u1) / 2 + r2 * .045, z - r2, z + r2, '#1e2023'); D(sp, '+v', (u0 + u1) / 2 - r2 * .025, (u0 + u1) / 2 + r2 * .025, z - r2 * .5, z + r2 * .5, '#5a5f63'); });
          [[u0, .3], [u1 - .05, .3], [u0, .7], [u1 - .05, .7]].forEach(([u, v]) => B(u, v, u + .05, v + .05, 0, .8, '#c9a24a', { grain: false })); });
        break;
      }
      case 'bb1': {   // 豆袋沙發（1×1；第③段審稿：原本像圓盤、金幣）：扁扁一坨往下塌、往右歪一點，頂上一個被坐出來的凹痕（深一階）、凹的後緣一圈亮邊
        const SW = f.colors[c].sw;
        FN(.5, .55, 0, 11, (x, a, b2) => { for (let yy = -11; yy <= 2; yy++) for (let xx = -10; xx <= 10; xx++) { const lean = yy < -5 ? 1 : yy < -2 ? .5 : 0, ux = xx - lean, ry = yy < -4 ? 6.5 : 5.5, e = (ux * ux) / (yy > -3 ? 100 : 72) + ((yy + 4) * (yy + 4)) / (ry * ry); if (e > 1) continue;
          const dd = ((ux + .5) * (ux + .5)) / 20 + ((yy + 7) * (yy + 7)) / 5, dip = dd < 1, rim = !dip && dd < 1.7 && yy < -7;
          x.fillStyle = dip ? (yy < -7 ? sh(SW, -.32) : sh(SW, -.2)) : rim ? sh(SW, .25) : yy > -1 ? sh(SW, -.3) : e > .75 && (ux > 0 || yy > -3) ? sh(SW, -.24) : ux < -3 && yy < -6 ? sh(SW, .18) : (hash(xx + 9, yy + 20) > .85 ? sh(SW, -.08) : SW); x.fillRect(a + xx, b2 + yy, 1, 1); } });
        parts[parts.length - 1].hit = P => { const [a, c2] = P(.5, .55, 0); return [[a - 11, c2 - 13], [a + 11, c2 - 13], [a + 11, c2 + 3], [a - 11, c2 + 3]]; };
        break;
      }
      case 'wb1': {   // 木酒箱（1×1）：兩個疊起來的淺色木箱（側面燒印一個圓章），上面那箱露出六支酒瓶的瓶頸
        const wd = '#b89470', wdd = '#8a6a48';
        const b1 = B(.12, .15, .88, .85, 0, 6, wd); D(b1, '+v', .12, .88, 2.8, 3.2, wdd); D(b1, '+v', .42, .58, 3.6, 5, '#7a3a26'); D(b1, '+u', .15, .85, 2.8, 3.2, wdd);
        const b2 = B(.18, .2, .82, .8, 6, 11, sh(wd, .06)); D(b2, '+v', .18, .82, 8.3, 8.7, wdd); T(b2, .22, .24, .78, .76, '#3a2a1e');
        [[.3, .32], [.5, .32], [.7, .32], [.3, .6], [.5, .6], [.7, .6]].forEach(([u, v], n) => { B(u - .04, v - .04, u + .04, v + .04, 11, 14, n % 3 === 1 ? '#5a1f2a' : '#2f4a32', { grain: false }); B(u - .025, v - .025, u + .025, v + .025, 14, 15, '#d4c49a', { grain: false }); });
        break;
      }
      case 'cny5': {   // 梅花屏風（第二版：約 1.6 公尺、四扇折成鋸齒）：木框、米色絹面；一枝梅從左下斜斜跨過四扇，三五朵一叢（五瓣粉紅、黃花心）
        const wd = C.a === '黑漆' ? '#3d4246' : '#7a3a26', TOP = 24, br = u => 4 + u * 9.5 + Math.sin(u * 5) * 1.2;   // 第三版：枝斜一點
        [0, 1, 2, 3].forEach(i => { const u0 = .05 + i * .475, u1 = u0 + .46, v = i % 2 ? .62 : .28, p = B(u0, v, u1, v + .1, 0, TOP, wd, { grain: false });
          D(p, '+v', u0 + .05, u1 - .05, 2.5, TOP - 1.5, '#f1e9d6'); D(p, '+v', u0 + .05, u1 - .05, .8, 2, sh(wd, .15));
          for (let u = u0 + .06; u < u1 - .06; u += .04) { const z = br(u); if (z < TOP - 3) { D(p, '+v', u, u + .045, z, z + 1.1, '#4a3020'); if (Math.abs(((u * 7) % 1) - .5) < .06) D(p, '+v', u - .02, u + .06, z - .3, z + 1.6, '#3a2414'); } }
          { const uB = u0 + .23, zB = br(uB); for (let k = 0; k < 5; k++) if (zB + k * 1.1 < TOP - 3) D(p, '+v', uB - k * .03, uB - k * .03 + .04, zB + k * 1.1, zB + k * 1.1 + 1, '#4a3020'); }   // 一枝往上分叉
          [[.12, 2.2], [.3, -1.6]].forEach(([du, dz]) => { const u = u0 + du + .1, z = br(u0 + du + .1) + dz; if (z > 3.5 && z < TOP - 3) for (let k = 0; k < 3; k++) { const fu = u - .06 + k * .06, fz = z + (k % 2 ? 1.2 : 0); D(p, '+v', fu - .03, fu + .03, fz - .9, fz + .9, k === 1 ? '#e8808a' : '#d8505a'); D(p, '+v', fu - .06, fu + .06, fz - .3, fz + .3, '#e8808a'); D(p, '+v', fu - .012, fu + .012, fz - .25, fz + .25, '#e8c35a'); } });
          B(u0 - .02, v - .02, u1 + .02, v + .12, TOP, TOP + 1, sh(wd, .1), { grain: false }); });
        break;
      }
      case 'cny6': pot(.5, .5, .24, 6, '#b33a2f'); FN(.5, .5, 6, 18, (x, a, b2) => { kumquat(x, a, b2); x.fillStyle = '#c8432f'; x.fillRect(a - 2, b2 + 1, 5, 4); x.fillStyle = '#e8c35a'; x.fillRect(a - 1, b2 + 2, 3, 2); x.fillStyle = '#c8432f'; x.fillRect(a, b2 + 2, 1, 1); }); break;   // 大金桔：紅色瓷盆、盆上一塊紅底金字的吉字牌
      case 'cny7': {   // 糖果攢盒（第二版：大一點、八角形、蓋子打開斜靠在旁邊、看得到分格）：矮圓茶几上
        const lac = C.a === '黑漆' ? '#3d4246' : '#b33a2f', out = [];
        legs(.2, .2, .8, .8, 6, '#5e3c22', .08); B(.06, .06, .94, .94, 6, 7.2, '#7a4a2a');
        FN(.5, .5, 7.2, 8, (x, a, b2) => { const oct = (cx, cy, rx, ry, col) => { for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) { if (Math.abs(xx) / rx + Math.abs(yy) / ry > 1.35) continue; x.fillStyle = col(xx, yy); x.fillRect(cx + xx, cy + yy, 1, 1); } };
          oct(a, b2 - 2, 8, 4, (xx, yy) => yy > 2 ? sh(lac, -.25) : lac); oct(a, b2 - 3, 7, 3, () => '#d4a83c'); oct(a, b2 - 3, 6, 3, (xx, yy) => { const s0 = Math.floor(Math.atan2(yy * 2, xx) / (Math.PI / 4) + 8) % 8; if (xx * xx + yy * yy * 4 < 4) return '#e05a4c'; return ['#e8c35a', '#e05a4c', '#76c27a', '#f6f3ec', '#f08ad0', '#e8c35a', '#5fa0e6', '#f6f3ec'][s0]; });
          x.fillStyle = '#d4a83c'; x.fillRect(a - 6, b2 - 3, 13, 1); x.fillRect(a, b2 - 6, 1, 6);
          oct(a + 9, b2 - 7, 5, 3, (xx, yy) => yy < -1 ? sh(lac, .2) : lac); x.fillStyle = '#d4a83c'; x.fillRect(a + 7, b2 - 7, 5, 1); });
        break;
      }
      case 'cny8': { const pb = B(.2, .32, .8, .68, 0, 4, '#e9eef0'); D(pb, '+v', .25, .75, 1, 3, '#45557a'); D(pb, '+v', .3, .7, 1.6, 2.4, '#e9eef0'); D(pb, '+u', .36, .64, 1, 3, '#45557a'); T(pb, .24, .36, .76, .64, '#6e4a30'); FN(.5, .5, 4, 14, (x, a, b2) => plum(x, a, b2, C.a !== '白梅')); break; }   // 梅花盆景：青花長方淺盆
      case 'cny9': pot(.5, .5, .2, 6, C.a === '紫' ? '#f3efe6' : '#6f9a92'); FN(.5, .5, 6, 20, (x, a, b2) => orchid(x, a, b2, C.a === '紫')); break;   // 蝴蝶蘭：白瓷盆
      case 'cny10': pot(.5, .5, .2, 5, '#d4a83c'); FN(.5, .5, 5, 16, (x, a, b2) => moneyTree(x, a, b2)); break;   // 搖錢樹：金盆
      case 'cny11': {   // 年糕發糕桌（貼牆）：朱漆小長桌、上面三盤：發糕（粉紅、頂上裂開）、年糕（咖啡色圓糕、一顆紅棗）、一盤橘子疊成小山
        const lac = '#b33a2f'; legs(.1, .12, W - .1, H - .12, 11, sh(lac, -.25), .1); const tb = B(.05, .08, W - .05, H - .08, 11, 12.5, lac); D(tb, '+v', .05, W - .05, 11, 11.5, '#d4a83c');
        B(.15, .25, .65, .75, 12.5, 13, '#fbf9f4'); FN(.4, .5, 13, 6, (x, a, b2) => { [[-2, 0], [2, 0], [0, -1]].forEach(([u, v]) => { x.fillStyle = '#f2b8c6'; x.fillRect(a + u - 1, b2 - 3 + v, 3, 3); x.fillStyle = '#e88fa6'; x.fillRect(a + u, b2 - 4 + v, 1, 1); x.fillStyle = '#ffffff'; x.fillRect(a + u - 1, b2 - 4 + v, 1, 1); x.fillRect(a + u + 1, b2 - 4 + v, 1, 1); }); });
        B(.8, .25, 1.25, .75, 12.5, 13, '#fbf9f4'); const nk = B(.86, .3, 1.19, .7, 13, 14.6, '#8a5a34'); T(nk, .88, .32, 1.17, .68, '#a06a40'); B(1.0, .46, 1.06, .52, 14.6, 15.2, '#b33a2f');
        B(1.4, .25, 1.9, .75, 12.5, 13, '#fbf9f4'); FN(1.65, .5, 13, 6, (x, a, b2) => { [[-2, 0], [0, 0], [2, 0], [-1, -2], [1, -2], [0, -4]].forEach(([u, v]) => { x.fillStyle = '#f0a030'; x.fillRect(a + u - 1, b2 - 2 + v, 2, 2); x.fillStyle = '#ffd27a'; x.fillRect(a + u - 1, b2 - 2 + v, 1, 1); }); x.fillStyle = '#4f7a3e'; x.fillRect(a, b2 - 7, 1, 1); });
        break;
      }
      case 'cny12': {   // 寫春聯書桌（第二版：桌面約 75 公分）：書桌、一大張紅紙攤開（四個大黑字、金邊）、硯台（磨好的墨）、筆架掛三支毛筆、一支擱在紙上、紙鎮
        const wd = C.a === '原木' ? '#b07f50' : '#7a3a26';
        legs(.1, .12, W - .1, H - .12, 11, sh(wd, -.15), .1); B(.05, .08, W - .05, H - .08, 11, 12.4, wd);
        const pp = B(.2, .22, 1.5, .78, 12.4, 12.6, '#d8433a'); T(pp, .2, .22, 1.5, .26, '#d4a83c'); T(pp, .2, .74, 1.5, .78, '#d4a83c');
        [.33, .6, .87, 1.14].forEach(u => { T(pp, u, .38, u + .16, .43, '#30353a'); T(pp, u + .06, .32, u + .1, .66, '#30353a'); T(pp, u, .56, u + .16, .6, '#30353a'); });
        B(.24, .5, .3, .7, 12.6, 13, '#30353a'); B(1.55, .45, 1.65, .55, 12.4, 13.6, '#4a3020');
        const ink = B(1.6, .18, 1.9, .42, 12.4, 13.4, '#30353a'); T(ink, 1.65, .22, 1.85, .38, '#4a4f53'); T(ink, 1.68, .3, 1.82, .36, '#1f2326');
        B(1.62, .6, 1.92, .66, 12.4, 15.6, '#5e3c22'); B(1.62, .6, 1.92, .66, 15.6, 16.2, '#5e3c22'); [1.68, 1.76, 1.84].forEach(u => { B(u, .66, u + .03, .7, 12.8, 15.6, '#b07f50'); B(u - .01, .65, u + .04, .71, 12.6, 13.4, '#30353a'); });
        B(1.45, .28, 1.5, .7, 12.6, 13, '#b07f50'); B(1.44, .26, 1.51, .33, 12.6, 13.1, '#30353a');
        break;
      }
      case 'cny13': {   // 紅燈籠一對（第二版：門形木架，兩顆分開吊在橫桿下面；晚上整顆亮）：整個架子畫在畫面上（左右兩支柱子、一根橫木）
        const wd = '#5e3c22', out = [];
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: .9, v1: .9, z0: 0, z1: 28, u: .5, v: .5, z: 0, draw: (x, a, b2) => {
          x.fillStyle = 'rgba(40,28,18,.18)'; x.fillRect(a - 13, b2 - 1, 27, 2);
          [-12, 12].forEach(u => { x.fillStyle = '#3f2a18'; x.fillRect(a + u - 2, b2 - 2, 5, 2); x.fillStyle = wd; x.fillRect(a + u, b2 - 26, 2, 24); x.fillStyle = '#7a5232'; x.fillRect(a + u, b2 - 26, 1, 24); });
          x.fillStyle = wd; x.fillRect(a - 13, b2 - 28, 28, 2); x.fillStyle = '#7a5232'; x.fillRect(a - 13, b2 - 28, 28, 1); x.fillStyle = '#c8432f'; x.fillRect(a - 14, b2 - 29, 2, 2); x.fillRect(a + 13, b2 - 29, 2, 2);
          out.length = 0; [-6, 7].forEach(u => { x.fillStyle = '#4a3020'; x.fillRect(a + u, b2 - 26, 1, 3); lantern(x, a + u, b2 - 23, 4, false); out.push([a + u, b2 - 23]); }); },
          glow: x => out.forEach(([bx, by]) => { x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(bx + .5, by + 7, 0, bx + .5, by + 7, 9); gr.addColorStop(0, 'rgba(255,170,100,.45)'); gr.addColorStop(1, 'rgba(255,170,100,0)'); x.fillStyle = gr; x.fillRect(bx - 9, by - 2, 19, 19); x.restore(); lantern(x, bx, by, 4, true); }) });
        L(.5, .5, 14, 'paper'); break;
      }
      case 'cny14': {   // 走馬燈（第二版：六角燈罩、上下紅框、紙面一圈奔馬剪影，晚上紙面亮）：小木架上
        const out = []; legs(.3, .3, .7, .7, 7, '#5e3c22', .07); B(.25, .25, .75, .75, 7, 8, '#7a4a2a');
        let at = null;
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 8, z1: 22, u: .5, v: .5, z: 8, draw: (x, a, b2) => { at = [a, b2]; hexLamp(x, a, b2, false); }, glow: x => { if (at) hexLamp(x, at[0], at[1], true); } });
        L(.5, .5, 14, 'paper'); break;
      }
      case 'cny15': {   // 祥雲紅地毯（地板層）：朱紅底、金色邊框兩道、中間幾朵祥雲（畫面上固定的小圖，不跟著斜）
        const r = B(0, 0, W, H, 0, .8, '#a8473c', { flat: true });
        [[.05, .08, '#5e2a22'], [.08, .15, '#d4a83c'], [.22, .26, '#c9982f']].forEach(([a0, a1, cc]) => { T(r, a0, a0, W - a0, a1, cc); T(r, a0, H - a1, W - a0, H - a0, cc); T(r, a0, a0, a1, H - a0, cc); T(r, W - a1, a0, W - a0, H - a0, cc); });
        [[.9, .7], [2.1, .7], [1.5, 1.3], [.9, 1.5], [2.1, 1.5]].forEach(([u, v]) => FN(u, v, .8, 1, (x, a, b2) => cloudSpr(x, a, b2 - 1)));
        break;
      }
      case 'cny20': FN(.5, .5, 0, 18, (x, a, b2) => sheep(x, a, b2)); break;   // 生肖玩偶・羊（2027）
      case 'cny21': {   // 金元寶擺飾（2026-12-03 妹妹：少了金元寶）：紅木小底座上一個紅錦墊，疊三層金元寶成小山，最上面一顆大的
        const s0 = B(.15, .15, .85, .85, 0, 3, '#7a3a26'); D(s0, '+v', .15, .85, 2.4, 3, '#d4a83c'); D(s0, '+u', .15, .85, 2.4, 3, '#d4a83c'); B(.2, .2, .8, .8, 3, 3.8, '#b33a2f');
        FN(.5, .5, 3.8, 12, (x, a, b2) => { [[-5, 0], [0, 0], [5, 0], [-2.5, -3], [2.5, -3], [0, -6.5, 1]].forEach(([u, v, big]) => ingot(x, Math.round(a + u), Math.round(b2 - 1 + v), big)); });
        break;
      }
      // ===== 2026-12-03 端午系列 =====
      case 'duanwu1': {   // 龍舟模型（4×2，直放橫放）：木架上一艘龍舟——船身兩頭收窄翹起、金邊、一排鱗片，船頭龍頭、船尾龍尾、中間一面大鼓、六個划手、兩邊十二支槳往外伸、船尾一支三角旗
        const red = C.a !== '青龍', body = red ? '#b33a2f' : '#3f7a6a', gold = '#d4a83c', wd = '#6e4528', pal = dragonPal(red);
        B(.3, .78, 3.7, 1.22, 0, 1.2, sh(wd, .1), { grain: false });
        [.9, 3.1].forEach(u => { B(u - .07, .84, u + .07, .96, 1.2, 7.2, wd, { grain: false }); B(u - .07, 1.04, u + .07, 1.16, 1.2, 7.2, wd, { grain: false }); B(u - .1, .8, u + .1, 1.2, 6.4, 7.4, sh(wd, .1), { grain: false }); });   // 第二版：木架縮進船底，不要露出來
        const hull = B(.6, .68, 3.4, 1.32, 7.4, 10.6, body, { grain: false });
        ['+v', '-v'].forEach(fc => { D(hull, fc, .6, 3.4, 9.8, 10.6, gold); D(hull, fc, .6, 3.4, 9.3, 9.8, '#4a2018'); D(hull, fc, .6, 3.4, 7.4, 8, '#4a2018'); for (let u = .72; u < 3.3; u += .2) D(hull, fc, u, u + .09, 8.5, 9.3, sh(body, .2)); });   // 第三版（三位審稿）：船身上下各一條連續的深色外框
        ['+u', '-u'].forEach(fc => D(hull, fc, .68, 1.32, 9.8, 10.6, gold));
        const bow = B(.32, .76, .62, 1.24, 8.2, 11.6, body, { grain: false }), stern = B(3.38, .76, 3.66, 1.24, 8.2, 12, body, { grain: false });
        [bow, stern].forEach(p => ['+v', '-v', '+u', '-u'].forEach(fc => { const lo = fc[1] === 'v' ? p.u0 : p.v0, hi = fc[1] === 'v' ? p.u1 : p.v1; D(p, fc, lo, hi, p.z1 - .8, p.z1, gold); D(p, fc, lo, hi, p.z0, p.z0 + .6, '#4a2018'); }));
        // 第二版（美術指導：槳畫成一根根直立的桿子，整艘船像柵欄）：槳橫著從船邊伸出去、槳葉低一階（像斜斜插進水裡）；座位上坐六個划手（黃上衣、黑頭髮）
        [.85, 1.25, 1.65, 2.35, 2.75, 3.15].forEach((u, i) => {
          B(u, .82, u + .05, 1.18, 10.6, 11, '#7a5232', { grain: false });
          [[.5, .68, .34, .5], [1.32, 1.5, 1.5, 1.66]].forEach(([s0, s1, b0, b1]) => { B(u + .1, s0, u + .15, s1, 9.6, 10.2, '#a07a50', { grain: false }); B(u + .07, b0, u + .18, b1, 8.6, 9.6, '#c99a66', { grain: false }); });
          const sh0 = i % 2 ? '#e8b84a' : '#f2c94c'; B(u + .04, .9, u + .16, 1.1, 11, 12.8, sh0, { grain: false }); const hd = B(u + .06, .94, u + .14, 1.06, 12.8, 14, '#e2b48a', { grain: false }); T(hd, u + .06, .94, u + .14, 1.06, '#30353a'); });
        const dr = B(1.86, .84, 2.14, 1.16, 10.6, 12.8, '#c8432f', { grain: false }); T(dr, 1.88, .86, 2.12, 1.14, '#e9dcbc'); ['+v', '-v', '+u', '-u'].forEach(fc => D(dr, fc, fc[1] === 'v' ? 1.86 : .84, fc[1] === 'v' ? 2.14 : 1.16, 11.2, 11.6, '#e8c35a'));
        B(2.2, .9, 2.32, 1.1, 10.6, 12.8, '#c8432f', { grain: false }); const dh = B(2.22, .94, 2.3, 1.06, 12.8, 14, '#e2b48a', { grain: false }); T(dh, 2.22, .94, 2.3, 1.06, '#30353a');   // 鼓手（紅上衣，坐在鼓後面）
        B(3.5, .97, 3.55, 1.03, 12, 23, '#5e3c22', { grain: false });
        { const lo = []; parts.push({ t: 'fn', u0: 3.45, v0: .95, u1: 3.6, v1: 1.05, z0: 16, z1: 21, u: 3.52, v: 1, z: 21, draw: (x, a, b2) => { x.fillStyle = '#4a3020'; x.fillRect(a, b2, 1, 1); x.fillStyle = '#c8432f'; x.fillRect(a - 1, b2 + 1, 3, 3); x.fillStyle = '#e05a4c'; x.fillRect(a - 1, b2 + 1, 1, 2); x.fillStyle = '#e8c35a'; x.fillRect(a, b2 + 4, 1, 1); lo.length = 0; lo.push([a, b2 + 2]); },
          glow: x => lo.forEach(([bx, by]) => { litDot(x, bx, by, '#ffd08a'); litDot(x, bx - 1, by, '#ffb070'); }) }); L(3.52, 1, 19, 'bulb'); }   // 船尾一盞小紅燈籠（審稿：青龍晚上融進地板）
        parts.push({ t: 'fn', u0: 3.4, v0: .9, u1: 3.7, v1: 1.1, z0: 18, z1: 23, u: 3.52, v: 1, z: 23, draw: (x, a, b2, n2, P) => { const fl = P(1, 1, 0)[0] < P(0, 1, 0)[0]; for (let r = 0; r < 4; r++) { x.fillStyle = r === 0 ? '#e8c35a' : red ? '#3f7a6a' : '#c8432f'; x.fillRect(fl ? a - 1 - (6 - r * 1.5) : a + 1, b2 + r, Math.round(6 - r * 1.5), 1); } } });
        parts.push({ t: 'fn', u0: .1, v0: .8, u1: .55, v1: 1.2, z0: 11, z1: 25, u: .42, v: 1, z: 11, draw: (x, a, b2, n2, P) => { const fl = P(1, 1, 0)[0] < P(0, 1, 0)[0]; spr(x, a + (fl ? 3 : -3), b2 + 2, DRAGON, pal, fl); } });
        parts.push({ t: 'fn', u0: 3.5, v0: .8, u1: 3.9, v1: 1.2, z0: 12, z1: 19, u: 3.6, v: 1, z: 12, draw: (x, a, b2, n2, P) => { const fl = P(1, 1, 0)[0] < P(0, 1, 0)[0]; spr(x, a + (fl ? -2 : 2), b2 + 1, DRAGON_T, pal, fl); } });
        break;
      }
      case 'duanwu2': {   // 龍舟大鼓（第二版，審稿：太高像紅垃圾桶）：矮矮的木鼓架上一面矮胖的紅漆大鼓（鼓腰鼓起來、金鼓釘、大鼓面），兩支鼓棒交叉擱在鼓面上
        const wd = '#5e3c22';
        [[.12, .12], [.78, .12], [.12, .78], [.78, .78]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 4, wd, { grain: false }));
        B(.1, .1, .9, .9, 3.2, 4.2, sh(wd, .15), { grain: false });
        parts.push({ t: 'fn', u0: .15, v0: .15, u1: .85, v1: .85, z0: 4.2, z1: 14, u: .5, v: .5, z: 4.2, draw: (x, a, b2) => drum(x, a, b2 - 2, 9, 7) });
        break;
      }
      case 'duanwu3': {   // 包粽子桌：長桌上一盆泡好的糯米和一碗餡、一疊竹葉、三顆剛包好的粽子；後面竹竿架上吊一串
        const wd = C.a === '竹' ? '#c9b46a' : '#b07f50';
        legs(.08, .1, W - .08, H - .1, 11, sh(wd, -.18), .1); const tb = B(.04, .06, W - .04, H - .06, 11, 12.4, wd, { grain: C.a !== '竹' });
        if (C.a === '竹') for (let u = .24; u < W - .1; u += .22) T(tb, u, .06, u + .03, H - .06, sh(wd, -.15));
        [.1, W - .18].forEach(u => { const p = B(u, .1, u + .08, .18, 12.4, 27, '#c9b46a', { grain: false }); [17, 22].forEach(z => { D(p, '+v', u, u + .08, z, z + .6, '#9a8644'); D(p, '+u', .1, .18, z, z + .6, '#9a8644'); }); });   // 第三版：竹架低一點
        B(.1, .1, W - .1, .18, 26.4, 27.2, '#b39a5e', { grain: false });
        parts.push({ t: 'fn', u0: .2, v0: .1, u1: 1.8, v1: .2, z0: 14, z1: 27, u: 1, v: .14, z: 26.4, draw: (x, a, b2, n2, P) => { const p0 = P(.35, .14, 26.4), p1 = P(1.65, .14, 26.4);   // 第二版（審稿：一團像盆栽）：五顆沿著橫桿一顆一顆吊著、高低錯開
          [[0, 4], [.25, 7], [.5, 3], [.75, 6], [1, 4]].forEach(([t, len]) => { const px = Math.round(p0[0] + (p1[0] - p0[0]) * t), py = Math.round(p0[1] + (p1[1] - p0[1]) * t) + 1; x.fillStyle = '#d9c8a0'; x.fillRect(px, py, 1, len); sprTL(x, px - 2, py + len, ZONG5, ZONG); }); } });
        parts.push({ t: 'fn', u0: .2, v0: .35, u1: .8, v1: .85, z0: 12.4, z1: 16, u: .48, v: .55, z: 12.4, draw: (x, a, b2) => {
          cyl(x, a, b2 - 1, 5, 2, 3, ['#e9eef0', '#c3c8c9', '#8e9396']); ell(x, a, b2 - 4, 5, 2, '#8e9396'); ell(x, a, b2 - 4, 4, 1.4, '#f3ecdc');   // 第三版（審稿：米盆像豆腐）：盆口一圈深邊、米一粒一粒
          for (let k = 0; k < 9; k++) { x.fillStyle = k % 3 ? '#fffaf0' : '#d9ccb0'; x.fillRect(a - 3 + (k * 7) % 7, b2 - 5 + (k % 3), 1, 1); }
          ell(x, a + 7, b2 + 1, 2.5, 1.2, '#fbf9f4', 1); x.fillStyle = '#8a5a34'; x.fillRect(a + 6, b2, 3, 1); x.fillStyle = '#e8b84a'; x.fillRect(a + 7, b2, 1, 1); } });
        [0, 1, 2].forEach(i => B(.95 + i * .04, .3 + i * .05, 1.42 + i * .04, .72 + i * .05, 12.4 + i * .5, 12.9 + i * .5, i % 2 ? '#7da35e' : '#5e8a46', { grain: false }));
        parts.push({ t: 'fn', u0: 1.5, v0: .4, u1: 1.95, v1: .85, z0: 12.4, z1: 16, u: 1.72, v: .62, z: 12.4, draw: (x, a, b2) => { sprTL(x, a - 4, b2 - 6, ZONG5, ZONG); sprTL(x, a + 1, b2 - 5, ZONG5, ZONG); x.fillStyle = '#efe3c4'; x.fillRect(a - 1, b2 - 1, 3, 2); x.fillStyle = '#cdbf9a'; x.fillRect(a, b2, 2, 1); } });
        break;
      }
      case 'duanwu4': {   // 煮粽子大鍋：矮爐子（前面的爐口晚上亮）上一口大鋼鍋，鍋裡露出粽子尖、棉繩掛在鍋邊，冒白煙
        const st = B(.14, .14, .86, .86, 0, 6, '#5a5f63', { grain: false });
        ['+v', '+u'].forEach(fc => { D(st, fc, .3, .7, .8, 4, '#30353a'); DGW(st, fc, .36, .64, 1, 2.6, '#f08a2c'); DGW(st, fc, .42, .58, 1, 1.8, '#f6c04a'); });
        T(st, .2, .2, .8, .8, '#3d4246');
        parts.push({ t: 'fn', u0: .15, v0: .15, u1: .85, v1: .85, z0: 6, z1: 22, u: .5, v: .5, z: 6, draw: (x, a, b2) => {
          const by = b2 - 1; cyl(x, a, by, 7, 3, 9, ['#e9eef0', '#c3c8c9', '#8e9396']); ell(x, a, by - 9, 7, 3, '#dfe4e6'); ell(x, a, by - 9, 6, 2.4, '#7a5a3a');
          [[-3, -9], [1, -10], [3, -8]].forEach(([u, v]) => sprTL(x, a + u - 2, by + v - 3, ['..L..', '.LLD.', 'LLLDD'], ZONG));   // 第二版（審稿：像滷味）：鍋裡露出三顆三角形的粽子
          [[-4, 1], [-2, 2], [2, 2]].forEach(([u, k]) => { x.fillStyle = '#efe3c4'; x.fillRect(a + u, by - 9 + 2, 1, 2 + k); });
          x.fillStyle = '#5a5f63'; x.fillRect(a - 9, by - 7, 2, 2); x.fillRect(a + 8, by - 7, 2, 2);
          x.fillStyle = '#ffffff'; x.fillRect(a - 2, by - 13, 1, 2); x.fillRect(a + 1, by - 15, 1, 2); x.fillRect(a - 1, by - 17, 1, 2); x.fillStyle = '#eef2f4'; x.fillRect(a + 2, by - 19, 1, 2); x.fillRect(a - 3, by - 16, 1, 1); } });
        L(.5, .5, 3, 'paper'); break;
      }
      case 'duanwu8': {   // 菖蒲水盆：矮木架上一個青瓷淺水盆，水裡幾顆小石頭，菖蒲一叢劍形葉往上散開
        B(.18, .18, .82, .82, 0, 3, '#6e4528', { grain: false });
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 3, z1: 20, u: .5, v: .5, z: 3, draw: (x, a, b2) => {
          const by = b2 - 1; cyl(x, a, by, 8, 3, 3, ['#c3e0d2', '#9cc4b0', '#6f9a88']); ell(x, a, by - 3, 8, 3, '#c3e0d2'); ell(x, a, by - 3, 7, 2.4, '#7fb0b8');
          [[-4, 0, '#d6d0c4'], [3, 1, '#b8b0a2'], [-1, 1, '#ece6da'], [5, -1, '#c9c1b2']].forEach(([u, v, cc]) => { x.fillStyle = cc; x.fillRect(a + u, by - 3 + v, 2, 1); });
          [[-6, -13], [-3, -16], [0, -17], [2, -15], [5, -12], [-1, -12], [3, -10]].forEach(([tx, ty], i) => { line(x, a - 1 + (i % 3), by - 4, a + tx, by + ty, i % 2 ? '#4f7a3e' : '#5e8a46'); line(x, a + (i % 3), by - 5, a + tx + 1, by + ty + 2, '#7da35e'); }); } });
        break;
      }
      case 'duanwu9': {   // 立蛋小桌（第四版，三位審稿：蛋像奶油、饅頭）：小圓木桌、平的桌面上一個白瓷小碟，三顆分開直立的蛋（寬 3 高 5、上窄下寬、左上一顆亮點、右邊一條淺灰暗面，蛋跟蛋之間空一顆）
        [[.32, .34], [.6, .34], [.46, .62]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 8.5, '#6e4528', { grain: false }));
        const tp = B(.18, .18, .82, .82, 8.5, 9.4, '#8a5a36', { grain: false }); T(tp, .3, .3, .7, .7, '#f3efe6'); T(tp, .34, .34, .66, .66, '#e6e0d4');
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 9.4, z1: 15, u: .5, v: .5, z: 9.4, draw: (x, a, b2) => {
          const P = { w: '#f8eedb', H: '#ffffff', d: '#cfc6b8' };
          [-4, 0, 4].forEach(u => sprTL(x, a + u - 1, b2 - 5, ['.w.', 'Hwd', 'wwd', 'wwd', 'wwd'], P)); } });
        break;
      }
      case 'duanwu10': {   // 雄黃酒小桌（第五版，三位審稿：像戴聖誕帽的小矮人）：深棕色矮方桌（桌腳、桌面同色）上一個肚寬脖細的咖啡色酒罈（左上一道亮光），罈口一小塊紅布、細繩紮在脖子上（不往外散）；肚子上直貼一張長方紅紙（淺色兩筆字）；旁邊一只白瓷小杯
        legs(.12, .12, .88, .88, 6, '#5e3c22', .1); const tb = B(.08, .08, .92, .92, 6, 7.4, '#5e3c22', { grain: false }); D(tb, '+v', .08, .92, 6, 6.4, '#4a2e18');
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .6, v1: .6, z0: 7.4, z1: 20, u: .4, v: .4, z: 7.4, draw: (x, a, b2) => {
          const by = b2 - 1, PR = [3, 4.4, 5.2, 5.6, 5.6, 5.2, 4.2, 2.6, 1.2, 1.2, 1.6];
          PR.forEach((w0, yy) => { const w = Math.round(w0); for (let xx = -w; xx <= w; xx++) { x.fillStyle = xx === -w + 1 && yy > 1 && yy < 7 ? '#d6a070' : xx < -w * .3 ? '#a06a3e' : xx > w * .45 ? '#5e3c22' : '#86542e'; x.fillRect(a + xx, by - yy, 1, 1); } });
          x.fillStyle = '#c8432f'; x.fillRect(a - 1, by - 12, 3, 1); x.fillRect(a - 2, by - 11, 5, 1); x.fillStyle = '#e05a4c'; x.fillRect(a - 1, by - 12, 1, 1); x.fillStyle = '#8f2c24'; x.fillRect(a + 2, by - 11, 1, 1);
          x.fillStyle = '#efe3c4'; x.fillRect(a - 1, by - 10, 3, 1);
          x.fillStyle = '#d8433a'; x.fillRect(a - 1, by - 6, 3, 5); x.fillStyle = '#b33a2f'; x.fillRect(a + 1, by - 6, 1, 5); x.fillStyle = '#f2dcb4'; x.fillRect(a, by - 5, 1, 1); x.fillRect(a - 1, by - 3, 2, 1); } });
        parts.push({ t: 'fn', u0: .62, v0: .62, u1: .82, v1: .82, z0: 7.4, z1: 10, u: .72, v: .72, z: 7.4, draw: (x, a, b2) => { x.fillStyle = '#f6f3ec'; x.fillRect(a - 1, b2 - 3, 3, 3); x.fillStyle = '#d8d0c2'; x.fillRect(a + 1, b2 - 2, 1, 2); x.fillStyle = '#e2b84a'; x.fillRect(a - 1, b2 - 3, 3, 1); } });
        break;
      }
      case 'duanwu13': {   // 粽子懶骨頭（第二版，三位審稿：只有一個平三角像紙板立牌）：看得到兩面的大三角錐——左面亮、右面暗、底下一圈菱形的底邊；綁繩順著兩面斜斜一圈、正面打結；左面一張小臉。鹼粽黃底下墊一片竹葉
        const yel = C.a === '鹼粽黃', c4 = yel ? ['#f2dc8a', '#e2c46a', '#c9a850', '#a07a2c'] : ['#9cc47a', '#7aa85c', '#4f7a3e', '#3a5e2e'];
        parts.push({ t: 'fn', u0: .08, v0: .08, u1: .92, v1: .92, z0: 0, z1: 18, u: .5, v: .5, z: 0, draw: (x, a, b2) => {
          const by = b2 - 1, Ap = [a, by - 17], Lp = [a - 10, by - 4], Rp = [a + 10, by - 4], Fp = [a + 1, by];
          const inT = (px, py, A, B2, C2) => { const s1 = (B2[0] - A[0]) * (py - A[1]) - (B2[1] - A[1]) * (px - A[0]), s2 = (C2[0] - B2[0]) * (py - B2[1]) - (C2[1] - B2[1]) * (px - B2[0]), s3 = (A[0] - C2[0]) * (py - C2[1]) - (A[1] - C2[1]) * (px - C2[0]); return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0); };
          if (yel) for (let xx = -12; xx <= 12; xx++) for (let yy = -5; yy <= 1; yy++) { if (Math.abs(xx) / 12 + Math.abs(yy + 2) / 3.6 > 1) continue; x.fillStyle = xx < -3 ? '#6e9a53' : '#5e8a46'; x.fillRect(a + xx, by + yy, 1, 1); }
          for (let py = Ap[1]; py <= by; py++) for (let px = a - 11; px <= a + 11; px++) { const L = inT(px + .5, py + .5, Ap, Lp, Fp), R = !L && inT(px + .5, py + .5, Ap, Fp, Rp); if (!L && !R) continue;
            const t = (py - Ap[1]) / 17, stripe = ((px * (L ? 1 : -1) + py * 2) % 7 + 7) % 7 === 0; x.fillStyle = L ? (stripe ? c4[1] : t < .55 && px < a - 2 ? c4[0] : c4[1]) : (stripe ? c4[3] : c4[2]); x.fillRect(px, py, 1, 1); }
          line(x, Lp[0], Lp[1], Fp[0], Fp[1], c4[3]); line(x, Fp[0], Fp[1], Rp[0], Rp[1], c4[3]); line(x, Ap[0], Ap[1], Fp[0], Fp[1], c4[2]);
          const tt = .62, lerp = (P, Q) => [Math.round(P[0] + (Q[0] - P[0]) * tt), Math.round(P[1] + (Q[1] - P[1]) * tt)], l1 = lerp(Ap, Lp), f1 = lerp(Ap, Fp), r1 = lerp(Ap, Rp);
          line(x, l1[0], l1[1], f1[0], f1[1], '#efe3c4'); line(x, f1[0], f1[1], r1[0], r1[1], '#cdbf9a'); x.fillStyle = '#efe3c4'; x.fillRect(f1[0] - 2, f1[1] - 1, 2, 1); x.fillRect(f1[0] + 1, f1[1] - 1, 2, 1); x.fillRect(f1[0], f1[1] + 1, 1, 2);
          x.fillStyle = '#30353a'; x.fillRect(a - 6, by - 6, 1, 2); x.fillRect(a - 2, by - 6, 1, 2); x.fillStyle = '#e8a0a0'; x.fillRect(a - 8, by - 4, 2, 1); x.fillRect(a - 1, by - 4, 2, 1); x.fillStyle = '#7a3a26'; x.fillRect(a - 4, by - 4, 1, 1); } });
        break;
      }
      case 'duanwu14': {   // 粽子三兄弟（第二版，妹妹：太小）：紅色方坐墊（金邊）上坐三隻大一點的粽子玩偶——綠的肉粽、黃的鹼粽、淡綠的菜粽，都有臉
        const cu = B(.06, .06, .94, .94, 0, 2.4, '#b33a2f'); T(cu, .16, .16, .84, .84, '#c8432f'); ['+v', '+u'].forEach(fc => D(cu, fc, .06, .94, 1, 1.4, '#d4a83c'));
        parts.push({ t: 'fn', u0: .15, v0: .15, u1: .85, v1: .85, z0: 2.4, z1: 14, u: .5, v: .5, z: 2.4, draw: (x, a, b2) => {
          const Yp = recol(ZONG, { L: '#f2dc8a', B: '#e2c46a', D: '#b89a44', r: '#8f2c24' }), Lp = recol(ZONG, { L: '#cfe6a8', B: '#a6c784', D: '#7a9a5a', r: '#8f2c24' }), Gp = recol(ZONG, { r: '#8f2c24' });
          spr(x, a - 6, b2 - 1, ZONG9, Gp); spr(x, a + 6, b2 - 1, ZONG9, Lp); spr(x, a, b2 + 2, ZONG9, Yp); } });
        break;
      }
      case 'duanwu15': {   // 竹蓆（地板層）（第二版，審稿：太素、跟竹地板撞）：深一點的竹青色，兩條一組直橫交錯的編織紋，外面一圈深藍布邊、裡面一條朱線
        const r = B(0, 0, W, H, 0, .6, '#b8a868', { flat: true });
        for (let v = .16, n = 0; v < H - .16; v += .12, n++) for (let u = .16, m = 0; u < W - .16; u += .24, m++) T(r, u, v, Math.min(W - .16, u + .24), Math.min(H - .16, v + .12), (n + m) % 2 ? '#a89858' : '#c4b476');
        [[0, 0, W, .14], [0, H - .14, W, H], [0, 0, .14, H], [W - .14, 0, W, H]].forEach(([u0, v0, u1, v1]) => T(r, u0, v0, u1, v1, '#34476e'));
        [[.14, .14, W - .14, .17], [.14, H - .17, W - .14, H - .14], [.14, .14, .17, H - .14], [W - .17, .14, W - .14, H - .14]].forEach(([u0, v0, u1, v1]) => T(r, u0, v0, u1, v1, '#b33a2f'));
        break;
      }
      case 'duanwu16': {   // 龍舟水紋大地毯（地板層）：藍（青）底、米白外框和一圈金線，一排排小浪花，正中間一艘小龍舟（畫面上固定的小圖，不跟著斜）
        const base = C.a === '青' ? '#4f8a7a' : '#4f7d9a', r = B(0, 0, W, H, 0, .8, base, { flat: true });
        [[.06, .16, '#e9dfca'], [.24, .28, '#d4a83c']].forEach(([a0, a1, cc]) => { T(r, a0, a0, W - a0, a1, cc); T(r, a0, H - a1, W - a0, H - a0, cc); T(r, a0, a0, a1, H - a0, cc); T(r, W - a1, a0, W - a0, H - a0, cc); });
        for (let v = .7; v < H - .4; v += .55) for (let u = .7 + ((v * 20 | 0) % 2) * .35; u < W - .5; u += .75) if (Math.abs(u - W / 2) > .9 || Math.abs(v - H / 2) > .5) FN(u, v, .8, 1, (x, a, b2) => wave(x, a, b2 - 1, base));
        FN(W / 2, H / 2, .8, 4, (x, a, b2) => { const pal = dragonPal(true); x.fillStyle = '#c8432f'; x.fillRect(a - 6, b2 - 2, 13, 2); x.fillStyle = '#8f2c24'; x.fillRect(a - 5, b2, 11, 1); x.fillStyle = '#e8c35a'; x.fillRect(a - 6, b2 - 2, 13, 1);
          x.fillStyle = '#c8432f'; x.fillRect(a - 8, b2 - 4, 2, 3); x.fillRect(a - 9, b2 - 4, 1, 1); x.fillRect(a + 7, b2 - 4, 1, 3); x.fillStyle = '#30353a'; for (let k = -4; k <= 4; k += 2) x.fillRect(a + k, b2 - 3, 1, 1);
          void pal; });
        break;
      }
      case 'duanwu17': {   // 竹長凳：四根竹腳（有竹節）、下面一圈橫撐，凳面五根竹片
        const bm = '#c9b46a', nd = '#9a8644';
        [[.1, .14], [W - .22, .14], [.1, H - .26], [W - .22, H - .26]].forEach(([u, v]) => { const p = B(u, v, u + .12, v + .12, 0, 9, bm, { grain: false }); D(p, '+v', u, u + .12, 4, 4.6, nd); D(p, '+u', v, v + .12, 4, 4.6, nd); });
        B(.16, .18, W - .16, .24, 3, 3.8, sh(bm, -.08), { grain: false }); B(.16, H - .3, W - .16, H - .24, 3, 3.8, sh(bm, -.08), { grain: false });
        for (let k = 0; k < 5; k++) { const v0 = .08 + k * (H - .16) / 5, p = B(.04, v0, W - .04, v0 + (H - .16) / 5 - .03, 9, 10.4, k % 2 ? '#d6c27a' : bm, { grain: false }); D(p, '+u', v0, v0 + .15, 9, 10.4, nd); [.7, 1.4].forEach(u => T(p, u, v0, u + .04, v0 + .15, nd)); }
        break;
      }
      case 'duanwu19': {   // 香包小攤車（第三版，三位審稿：遠側輪子穿過車身、車身像透明；加一盞會亮的燈籠）：深一階的木推車（深色描邊）、兩個圓木輪（只畫靠近鏡頭的那一邊）、推把；四根竹竿撐紅白條紋布棚，棚邊掛一排五彩香包、角上一盞小紅燈籠；車上一籃香包
        const wd = '#94643c', WHEEL = ['..ddd..', '.dLLLd.', 'dL.s.Ld', 'dLsssLd', 'dL.s.Ld', '.dLLLd.', '..ddd..'], WP = { d: '#3d2a1a', L: '#7a5232', s: '#5e3c22' };
        const cart = B(.1, .2, .9, 1.8, 4, 11, wd, { grain: false }); ['+v', '-v'].forEach(fc => { D(cart, fc, .1, .9, 4, 4.8, '#4a2e18'); D(cart, fc, .1, .9, 10.4, 11, '#6e4528'); D(cart, fc, .1, .14, 4, 11, '#4a2e18'); D(cart, fc, .86, .9, 4, 11, '#4a2e18'); });
        ['+u', '-u'].forEach(fc => { D(cart, fc, .2, 1.8, 9.6, 10.4, '#c8432f'); D(cart, fc, .2, 1.8, 4, 4.8, '#4a2e18'); D(cart, fc, .2, .24, 4, 11, '#4a2e18'); D(cart, fc, 1.76, 1.8, 4, 11, '#4a2e18'); });
        B(.4, .3, .6, .4, 0, 4, '#5e3c22', { grain: false });
        [.03, .97].forEach((u, i) => parts.push({ t: 'fn', u0: u - .03, v0: .9, u1: u + .03, v1: 1.5, z0: 0, z1: 8, u, v: 1.2, z: 0, draw: (x, a, b2, n2, P) => { const me = P(u, 1.2, 0)[1], other = P(i ? .03 : .97, 1.2, 0)[1]; if (me + .01 < other) return; sprTL(x, a - 3, b2 - 7, WHEEL, WP); } }));
        B(.2, 1.8, .3, 2, 8, 14, '#6e4528', { grain: false }); B(.7, 1.8, .8, 2, 8, 14, '#6e4528', { grain: false }); B(.2, 1.9, .8, 2, 13.4, 14.2, '#6e4528', { grain: false });
        [[.14, .26], [.8, .26], [.14, 1.68], [.8, 1.68]].forEach(([u, v]) => B(u, v, u + .06, v + .06, 11, 27, '#c9b46a', { grain: false }));
        const aw = B(.04, .16, .96, 1.84, 27, 28, '#f3efe6', { grain: false }); for (let v = .16, n = 0; v < 1.84; v += .24, n++) if (n % 2 === 0) T(aw, .04, v, .96, Math.min(1.84, v + .24), '#c8432f');
        ['+v', '-v'].forEach(fc => { for (let u = .04, n = 0; u < .95; u += .18, n++) D(aw, fc, u, Math.min(.96, u + .18), 26.2, 27.4, n % 2 ? '#f3efe6' : '#c8432f'); });
        ['+u', '-u'].forEach(fc => { for (let v = .16, n = 0; v < 1.83; v += .24, n++) D(aw, fc, v, Math.min(1.84, v + .24), 26.2, 27.4, n % 2 ? '#f3efe6' : '#c8432f'); });
        parts.push({ t: 'fn', u0: .1, v0: 1.84, u1: .9, v1: 1.9, z0: 20, z1: 26, u: .5, v: 1.86, z: 26.2, draw: (x, a, b2, n2, P) => { const C5 = [['#c8432f', '#e05a4c'], ['#e8b84a', '#f2dc8a'], ['#5e8a46', '#8ab86a'], ['#5f80a8', '#86a4c8'], ['#a8649a', '#d08ac0']], p0 = P(.15, 1.86, 26.2), p1 = P(.85, 1.86, 26.2);
          for (let k = 0; k < 5; k++) { const t = (k + .5) / 5, px = Math.round(p0[0] + (p1[0] - p0[0]) * t), py = Math.round(p0[1] + (p1[1] - p0[1]) * t), len = 1 + (k % 2) * 2; x.fillStyle = '#e8c35a'; x.fillRect(px, py, 1, len); x.fillStyle = C5[k][0]; x.fillRect(px - 1, py + len, 3, 3); x.fillStyle = C5[k][1]; x.fillRect(px - 1, py + len, 1, 1); x.fillStyle = C5[(k + 2) % 5][0]; x.fillRect(px, py + len + 3, 1, 2); } } });
        { const lo = []; parts.push({ t: 'fn', u0: .85, v0: 1.8, u1: .95, v1: 1.9, z0: 18, z1: 26, u: .9, v: 1.84, z: 26.2, draw: (x, a, b2) => { x.fillStyle = '#4a3020'; x.fillRect(a, b2, 1, 2); lantern(x, a, b2 + 2, 2, false); lo.length = 0; lo.push([a, b2 + 2]); }, glow: x => lo.forEach(([bx, by]) => { x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(bx + .5, by + 4, 0, bx + .5, by + 4, 7); gr.addColorStop(0, 'rgba(255,170,100,.45)'); gr.addColorStop(1, 'rgba(255,170,100,0)'); x.fillStyle = gr; x.fillRect(bx - 7, by - 3, 15, 15); x.restore(); lantern(x, bx, by, 2, true); }) }); L(.9, 1.84, 22, 'paper'); }   // 第三版：棚角一盞小紅燈籠，晚上一圈暖光
        const bk = B(.25, .7, .75, 1.6, 11, 13, '#c9a54e', { grain: false }); ['+v', '+u', '-v', '-u'].forEach(fc => { const lo = fc[1] === 'v' ? .25 : .7, hi = fc[1] === 'v' ? .75 : 1.6; D(bk, fc, lo, hi, 12, 12.4, '#a8863a'); });
        parts.push({ t: 'fn', u0: .3, v0: .75, u1: .7, v1: 1.55, z0: 13, z1: 15, u: .5, v: 1.15, z: 13, draw: (x, a, b2) => { [['#c8432f', -4, 0], ['#e8b84a', -1, -1], ['#5e8a46', 2, 0], ['#5f80a8', -2, 1], ['#a8649a', 1, 1], ['#e8873a', 4, 1]].forEach(([cc, u, v]) => { x.fillStyle = cc; x.fillRect(a + u, b2 - 2 + v, 2, 2); x.fillStyle = sh(cc, .3); x.fillRect(a + u, b2 - 2 + v, 1, 1); }); } });
        break;
      }
      case 'duanwu20': {   // 龍頭擺飾（第三版，審稿：像西洋棋的馬；龍角太淡、紅的鬃毛太大）：紅木方座（金邊）上一顆龍舟大龍頭——分岔龍角、眉骨、含珠、兩條龍鬚、火焰鬃毛；可以轉左右（看座位在畫面哪邊翻面）
        const s0 = B(.15, .15, .85, .85, 0, 3.4, '#7a3a26'); ['+v', '+u', '-v', '-u'].forEach(fc => D(s0, fc, .15, .85, 2.8, 3.4, '#d4a83c'));
        const gold = C.a === '金', pal = gold ? { B: '#d4a83c', L: '#f2d07a', D: '#8a6420', S: '#e8c35a', m: '#c8432f', M: '#e05a4c', h: '#d8c49a', H: '#6e5a3a', g: '#8f2c24', E: '#8a6420', y: '#f6f3ec', r: '#7a1f1a', p: '#f6f3ec', w: '#ffffff', k: '#30353a', n: '#8a6420' }
          : { B: '#c8432f', L: '#e05a4c', D: '#8f2c24', S: '#e05a4c', m: '#d0602a', h: '#d8c49a', H: '#6e5a3a', g: '#e8c35a', E: '#6e1f1a', y: '#f6f3ec', r: '#7a1f1a', p: '#f6f3ec', w: '#ffffff', k: '#30353a', n: '#8f2c24' };
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 3.4, z1: 25, u: .5, v: .5, z: 3.4, draw: (x, a, b2, n2, P) => { const fl = P(1, .5, 0)[0] < P(0, .5, 0)[0]; dragonBig(x, a + (fl ? 1 : -1), b2 - 1, pal, fl); } });
        break;
      }
      case 'duanwu21': {   // 午時水木桶（第二版，三位審稿：方的像寶箱）：圓木桶——一條條直木板、兩圈深色鐵箍順著桶身彎、橢圓桶口裡淺藍的水和一個亮點；一支竹水瓢斜擱在桶口，桶身正面直貼一條紅紙
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 0, z1: 12, u: .5, v: .5, z: 0, draw: (x, a, b2) => {
          const by = b2 - 2, rx = 7, ry = 3, h = 9;
          for (let xx = -rx; xx <= rx; xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / (rx + .5)) ** 2)), y0 = Math.round(by - h + ry * k), y1 = Math.round(by + ry * k), t = xx / rx, st = ((xx + 20) % 3) === 0;
            x.fillStyle = st ? '#7c5230' : t < -.45 ? '#b5875a' : t > .5 ? '#7c5230' : '#9a6a40'; x.fillRect(a + xx, y0, 1, y1 - y0 + 1);
            [2, h - 2].forEach(hz => { x.fillStyle = t < -.3 ? '#6e6a64' : '#4a4a48'; x.fillRect(a + xx, Math.round(by - hz + ry * k), 1, 1); }); }
          ell(x, a, by - h, rx, ry, '#b5875a'); ell(x, a, by - h, rx - 1, ry - 1, '#7fb0bc'); x.fillStyle = '#d8eef2'; x.fillRect(a - 3, by - h - 1, 2, 1); x.fillStyle = '#ffffff'; x.fillRect(a - 3, by - h - 1, 1, 1);
          x.fillStyle = '#d8433a'; x.fillRect(a - 2, by - h + 3, 2, 5); x.fillStyle = '#efe3c4'; x.fillRect(a - 2, by - h + 4, 1, 1); x.fillRect(a - 1, by - h + 6, 1, 1);
          line(x, a + 1, by - h, a + 9, by - h - 5, '#c9b46a'); line(x, a + 2, by - h, a + 10, by - h - 5, '#9a8644'); x.fillStyle = '#b39a5e'; x.fillRect(a - 1, by - h - 1, 3, 2); x.fillStyle = '#8a7a3e'; x.fillRect(a, by - h - 1, 1, 1); } });
        break;
      }
      // ===== 2026-12-03 七夕系列 =====
      case 'qixi1': {   // 鵲橋擺景（3×1，直放橫放）（第四版，三位審稿：像黑色斜坡、樓梯）：薄薄一塊深色底座（夜藍／深紫），上面一條寬窄不一的銀河光帶，拱橋正下方那段最亮（淺藍白）；一條薄薄的喜鵲拱帶——一隻接一隻翅膀平攤的側面（身體 2 顆高、白肚子 2 × 1 排出節奏），上緣一顆淺灰藍亮邊（左半連續、右半斷續），拱下一個明顯的洞；拱頂牛郎（藍）織女（粉）牽手、一條朱色紅線
        const dk = C.a === '紫' ? '#3e3258' : '#26324e', red = '#c8432f', bs = B(.1, .2, W - .1, H - .2, 0, 2.4, dk, { grain: false });
        ['+v', '-v'].forEach(fc => D(bs, fc, .1, W - .1, 1.8, 2.4, '#8a7a5a')); ['+u', '-u'].forEach(fc => D(bs, fc, .2, H - .2, 1.8, 2.4, '#8a7a5a'));
        for (let k = 0; k < 14; k++) { const u = .25 + k * .19, half = .08 + Math.abs(Math.sin(k * 1.7)) * .1, m = .5 + Math.sin(k * .9) * .05, under = u > .7 && u < W - .9; T(bs, u, m - half, u + .2, m + half, sh(dk, .22)); T(bs, u, m - half * .45, u + .2, m + half * .45, under ? '#dfeaf6' : sh(dk, .45)); }
        const stars = []; [[.5, .3, 1], [1.1, .7, 0], [1.6, .3, 1], [2.3, .7, 0], [2.6, .3, 0], [.8, .68, 0]].forEach(([u, v, big], i) => parts.push({ t: 'fn', u0: u - .03, v0: v - .03, u1: u + .03, v1: v + .03, z0: 2.4, z1: 3, u, v, z: 2.4, draw: (x, a, b2) => { if (!i) stars.length = 0; if (big) star3(x, a, b2 - 1); else { x.fillStyle = '#fff6cc'; x.fillRect(a, b2 - 1, 1, 1); } stars.push([a, b2 - 1]); }, glow: i ? null : x => stars.forEach(([bx, by]) => litDot(x, bx, by, '#fff6cc')) }));
        parts.push({ t: 'fn', u0: .1, v0: .45, u1: W - .1, v1: .55, z0: 2.4, z1: 34, u: W / 2, v: .5, z: 2.4, draw: (x, a, b2, n2, P) => {
          const p0 = P(.3, .75, 2.4), p1 = P(W - .3, .25, 2.4), Hh = 20, xa = Math.min(p0[0], p1[0]), xb = Math.max(p0[0], p1[0]), ya = p0[0] < p1[0] ? p0[1] : p1[1], yb = p0[0] < p1[0] ? p1[1] : p0[1], left = p0[0] < p1[0];
          const yAt = X => { const t = (X - xa) / (xb - xa); return ya + (yb - ya) * t - Math.pow(Math.sin(t * Math.PI), .6) * Hh; };   // 頂上圓一點的拱
          const seen = new Set(); let sl = 0, pX = xa, pY = yAt(xa);
          for (let n = 0; n <= 400; n++) { const X = xa + (xb - xa) * n / 400, Y = yAt(X); sl += Math.hypot(X - pX, Y - pY); pX = X; pY = Y; const rx = Math.round(X), ry = Math.round(Y), key = rx + ':' + ry; if (seen.has(key)) continue; seen.add(key);
            const ph = Math.floor(sl / 1.4) % 7, t = n / 400;
            x.fillStyle = ph === 0 ? '#4a5c8a' : '#2a2f35'; x.fillRect(rx, ry, 1, 1); x.fillStyle = ph === 2 || ph === 3 ? '#f6f3ec' : '#2a2f35'; x.fillRect(rx, ry + 1, 1, 1);   // 上排翅膀（偶爾一顆藍黑亮光）、下排身體（每隻同一個位置一段白肚子）
            if (t < .5 || ph % 2) { x.fillStyle = '#9fb0cc'; x.fillRect(rx, ry - 1, 1, 1); } }   // 上緣亮邊：左半連續、右半斷續
          const ax = Math.round((xa + xb) / 2), ay = Math.round(yAt(ax)); sprO(x, ax - 3, ay - 1, left ? COWHERD : WEAVER, FIGP, !left, '#1f2326'); sprO(x, ax + 3, ay - 1, left ? WEAVER : COWHERD, FIGP, !left, '#1f2326');
          x.fillStyle = red; x.fillRect(ax - 1, ay - 6, 3, 1); } });
        break;
      }
      case 'qixi2': {   // 織布機（2×2，四個方向）：木頭直立織機——兩根立柱、上下兩根橫樑，上半一條條白色經線、下半織好的彩雲布（粉、杏、金、薄荷、薰衣草一條一條），前面一張小板凳、凳上一個梭子
        const wd = C.a === '胡桃木' ? '#8a5a36' : '#b07f50';
        [[.15, .7], [W - .27, .7]].forEach(([u, v]) => { B(u, v, u + .12, v + .2, 0, 26, wd, { grain: false }); B(u - .05, v - .25, u + .17, v + .45, 0, 1.2, sh(wd, -.15), { grain: false }); });
        B(.1, .72, W - .1, .88, 24, 26, sh(wd, .08), { grain: false }); B(.1, .72, W - .1, .88, 6, 7.4, sh(wd, .08), { grain: false });
        const cl = B(.3, .76, W - .3, .84, 7.4, 24, '#f6f3ec', { grain: false }), CL = ['#e3a3b1', '#f0c8a0', '#e8c35a', '#a9d4c0', '#b9a8d8'];
        ['+v', '-v'].forEach(fc => { for (let k = 0; k < 9; k++) D(cl, fc, .3, W - .3, 7.4 + k * 1.2, 8.6 + k * 1.2, CL[k % 5]); for (let u = .36; u < W - .32; u += .1) D(cl, fc, u, u + .03, 18.2, 24, '#d8d0c2'); D(cl, fc, .3, W - .3, 18.2, 18.8, '#b07f50'); });
        const st = B(.55, 1.45, 1.45, 1.8, 6, 7.2, sh(wd, .05)); legs(.6, 1.5, 1.4, 1.75, 6, sh(wd, -.15), .08); B(.85, 1.55, 1.15, 1.65, 7.2, 7.8, '#7a4a2a', { grain: false }); void st;
        break;
      }
      case 'qixi3': FN(.5, .5, 0, 12, (x, a, b2) => { x.fillStyle = 'rgba(40,28,18,.2)'; x.fillRect(a - 7, b2 - 1, 16, 2); spr(x, a, b2 - 1, OX, OXP); }); break;   // 老牛玩偶（朝左趴著）
      case 'qixi4': {   // 喜鵲一對（第三版，審稿：翅膀張太開像海鷗、晚上淺色描邊像鬼影）：小木座上一枝彎兩次、有側枝的梅枝（三朵粉梅），兩隻收著翅膀的喜鵲（長尾巴、白肚子、白肩斑）面對面站著，外面描一圈中間調的灰褐
        B(.32, .32, .68, .68, 0, 2, '#6e4528', { grain: false });
        FN(.5, .5, 2, 18, (x, a, b2) => { const by = b2 - 1;
          [[0, 0, -1, -4], [-1, -4, 1, -8], [1, -8, 0, -12], [-1, -4, -5, -7], [-5, -7, -6, -10], [1, -8, 5, -10], [0, -12, -3, -14]].forEach(([u0, v0, u1, v1]) => { line(x, a + u0, by + v0, a + u1, by + v1, '#4a3020'); });
          line(x, a + 1, by, a, by - 4, '#6e4a30');
          [[-6, -11], [5, -11], [-3, -15], [2, -6]].forEach(([u, v]) => { x.fillStyle = '#e8808a'; x.fillRect(a + u - 1, by + v, 3, 1); x.fillRect(a + u, by + v - 1, 1, 3); x.fillStyle = '#e8c35a'; x.fillRect(a + u, by + v, 1, 1); });
          sprO(x, a - 6, by - 7, MAGPIE, MAGP, true, '#a89c88'); sprO(x, a + 6, by - 10, MAGPIE, MAGP, false, '#a89c88'); });
        break;
      }
      case 'qixi5': {   // 七娘媽亭（第二版，審稿：屋簷寬一點、兩端翹、紙糊折痕、晚上點小燭）：金邊紅底座、兩層紅紙亭身（金框、綠窗、黃柱、幾條淺色折痕），每層一片燕尾翹起的寬屋簷，頂上金寶珠；前面一小盞紅燭（晚上亮）
        const p0 = B(.15, .15, .85, .85, 0, 2, '#c8432f', { grain: false }); ['+v', '+u'].forEach(fc => D(p0, fc, .15, .85, 1.4, 2, '#d4a83c'));
        const l1 = B(.28, .28, .72, .72, 2, 9, '#d8433a', { grain: false }); ['+v', '+u'].forEach(fc => { D(l1, fc, .34, .66, 3, 8, '#e8c35a'); D(l1, fc, .4, .6, 3.6, 7.4, '#5e8a46'); D(l1, fc, .48, .52, 3.6, 7.4, '#e8c35a'); D(l1, fc, .29, .31, 2, 9, '#f08a7a'); D(l1, fc, .69, .71, 2, 9, '#f08a7a'); });
        FN(.5, .5, 9, 5, (x, a, b2) => spr(x, a, b2 + 1, PAV_ROOF, PAVP));
        const l2 = B(.34, .34, .66, .66, 11, 16, '#d8433a', { grain: false }); ['+v', '+u'].forEach(fc => { D(l2, fc, .38, .62, 12, 15, '#e8c35a'); D(l2, fc, .42, .58, 12.6, 14.4, '#5f80a8'); D(l2, fc, .35, .37, 11, 16, '#f08a7a'); });
        FN(.5, .5, 16, 6, (x, a, b2) => { spr(x, a, b2 + 1, PAV_ROOF2, PAVP); x.fillStyle = '#d4a83c'; x.fillRect(a - 1, b2 - 5, 2, 2); x.fillStyle = '#f6e3a0'; x.fillRect(a - 1, b2 - 5, 1, 1); });
        { const out = []; parts.push({ t: 'fn', u0: .75, v0: .75, u1: .85, v1: .85, z0: 2, z1: 6, u: .8, v: .8, z: 2, draw: (x, a, b2) => { x.fillStyle = '#c8432f'; x.fillRect(a, b2 - 3, 1, 3); out.length = 0; flame(x, a, b2 - 3, out); }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) }); L(.8, .8, 4, 'paper'); }
        break;
      }
      case 'qixi6': {   // 乞巧供桌（貼牆）（第二版，審稿：有大鏡子像梳妝台）：長供桌（金邊）上正中一個小銅香爐插三炷香、冒一縷煙；兩旁一盤水果、一碗湯圓、一盒胭脂一盒白粉、一團紅線和針、一個花瓶插圓仔花和雞冠花、一面很小的圓鏡
        const lac = C.a === '原木' ? '#b07f50' : '#b33a2f';
        legs(.1, .12, W - .1, H - .12, 11, sh(lac, -.25), .1); const tb = B(.05, .08, W - .05, H - .08, 11, 12.5, lac); D(tb, '+v', .05, W - .05, 11, 11.5, '#d4a83c');
        FN(1, .45, 12.5, 12, (x, a, b2) => { const by = b2 - 1; cyl(x, a, by, 3, 1, 3, ['#d9b05a', '#b8862c', '#8a6420']); ell(x, a, by - 3, 3, 1, '#8a6420'); x.fillStyle = '#7a5a3a'; x.fillRect(a - 3, by - 1, 1, 2); x.fillRect(a + 3, by - 1, 1, 2);
          [-1, 0, 1].forEach(u => { x.fillStyle = '#8f2c24'; x.fillRect(a + u, by - 8, 1, 5); x.fillStyle = '#f08a2c'; x.fillRect(a + u, by - 9, 1, 1); }); x.fillStyle = '#e6e6e6'; x.fillRect(a, by - 11, 1, 1); x.fillRect(a + 1, by - 13, 1, 1); x.fillRect(a, by - 15, 1, 1); });
        FN(.35, .55, 12.5, 4, (x, a, b2) => { ell(x, a, b2 - 1, 3.4, 1.4, '#e9e1cf', 1); [[-2, -2, '#f0a030'], [0, -2, '#c8432f'], [2, -2, '#f0a030'], [-1, -3, '#8ab86a'], [1, -3, '#f0a030']].forEach(([u, v, cc]) => { x.fillStyle = cc; x.fillRect(a + u, b2 + v, 2, 1); }); });
        FN(.65, .7, 12.5, 4, (x, a, b2) => { ell(x, a, b2 - 1, 2.6, 1.2, '#f6f3ec', 1); [[-1, -2, '#f6c8d4'], [1, -2, '#ffffff'], [0, -3, '#f6c8d4']].forEach(([u, v, cc]) => { x.fillStyle = cc; x.fillRect(a + u, b2 + v, 1, 1); }); });
        B(1.32, .55, 1.44, .67, 12.5, 13.4, '#c8432f', { grain: false }); B(1.48, .55, 1.6, .67, 12.5, 13.4, '#f6f3ec', { grain: false });
        FN(1.4, .8, 12.5, 2, (x, a, b2) => { x.fillStyle = '#c8432f'; x.fillRect(a - 1, b2 - 2, 3, 2); x.fillStyle = '#e05a4c'; x.fillRect(a - 1, b2 - 2, 1, 1); x.fillStyle = '#c3c8c9'; x.fillRect(a + 2, b2 - 4, 1, 3); });
        FN(1.75, .35, 12.5, 14, (x, a, b2) => { const by = b2 - 1; cyl(x, a, by, 2, 1, 5, ['#f6f3ec', '#e6e0d4', '#c3bcae']); x.fillStyle = '#45557a'; x.fillRect(a - 2, by - 3, 5, 1); globeAm(x, a - 2, by - 5); cockscomb(x, a + 3, by - 5); });
        FN(.2, .3, 12.5, 6, (x, a, b2) => { x.fillStyle = '#5e3c22'; x.fillRect(a, b2 - 2, 1, 2); for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) { if (xx * xx + yy * yy > 5) continue; x.fillStyle = xx * xx + yy * yy > 3 ? '#d4a83c' : '#c3d0d4'; x.fillRect(a + xx, b2 - 5 + yy, 1, 1); } });
        break;
      }
      case 'qixi7': {   // 七夕湯圓（第四版，審稿：還是像剉冰、粥）：小圓木桌上一個藍邊白碗（碗口橢圓、藍色碗緣），碗裡淡糖水上三顆分開的湯圓（兩白一粉排成三角形、中間一個深色凹洞）；旁邊一支湯匙
        [[.3, .32], [.62, .32], [.46, .64]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 7.5, '#6e4528', { grain: false }));
        B(.1, .1, .9, .9, 7.5, 8.4, '#6e4528', { grain: false });
        FN(.5, .5, 8.4, 7, (x, a, b2) => { const by = b2 - 1; cyl(x, a, by, 6, 2.5, 4, ['#ffffff', '#f3efe6', '#bdb4a4']); x.fillStyle = '#5f80a8'; for (let xx = -6; xx <= 6; xx++) x.fillRect(a + xx, Math.round(by - 3 + Math.sqrt(Math.max(0, 1 - (xx / 6.5) ** 2)) * 2.5) - 1, 1, 1);
          ell(x, a, by - 4, 6, 2.5, '#5f80a8'); ell(x, a, by - 4, 5, 1.8, '#f3efe6'); ell(x, a, by - 4, 4, 1.3, '#efe2c4');
          [[-3, -5, '#ffffff'], [1, -5, '#ffffff'], [-1, -3, '#f6b0c2']].forEach(([u, v, cc]) => { x.fillStyle = cc; x.fillRect(a + u, by + v, 3, 2); x.fillRect(a + u + 1, by + v - 1, 1, 1); x.fillStyle = sh(cc, -.3); x.fillRect(a + u + 1, by + v, 1, 1); x.fillStyle = sh(cc, -.14); x.fillRect(a + u + 2, by + v + 1, 1, 1); });
          line(x, a + 6, by - 5, a + 10, by - 8, '#e6e0d4'); x.fillStyle = '#e6e0d4'; x.fillRect(a + 5, by - 5, 2, 1); });
        break;
      }
      case 'qixi8': pot(.5, .5, .22, 6, '#c8432f'); FN(.5, .5, 6, 16, (x, a, b2) => C.a === '雞冠花' ? cockscomb(x, a, b2 - 1) : globeAm(x, a, b2 - 1)); break;   // 七娘媽花盆：紅陶盆，圓仔花（千日紅）或雞冠花
      case 'qixi9': {   // 銀河大地毯（地板層）：夜藍（紫）底、金色細框，一條斜斜的淡色銀河，散著星星（晚上亮）
        const base = C.a === '紫' ? '#4a3e66' : '#2f3d5e', r = B(0, 0, W, H, 0, .8, base, { flat: true }), stars = [];
        [[.06, .12, '#d4a83c'], [.18, .2, '#8a7a5a']].forEach(([a0, a1, cc]) => { T(r, a0, a0, W - a0, a1, cc); T(r, a0, H - a1, W - a0, H - a0, cc); T(r, a0, a0, a1, H - a0, cc); T(r, W - a1, a0, W - a0, H - a0, cc); });
        for (let k = 0; k < 16; k++) { const u = .3 + k * .22, v = H - .35 - k * .15; T(r, u, Math.max(.25, v - .2), u + .24, Math.min(H - .25, v + .25), sh(base, .16)); T(r, u + .05, Math.max(.25, v - .08), u + .18, Math.min(H - .25, v + .1), sh(base, .26)); }
        [[.6, .5], [1.4, 2.3], [2.2, .5], [3.3, 2.4], [.9, 1.6], [2.9, 1.1], [1.9, 1.5], [3.5, .5], [.4, 2.5]].forEach(([u, v]) => FN(u, v, .8, 1, (x, a, b2) => { star3(x, a, b2 - 1); stars.push([a, b2 - 1]); }));   // 晚上由下面那個空的零件一次亮
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: .01, v1: .01, z0: 0, z1: .8, u: 0, v: 0, z: 0, draw: () => { }, glow: x => stars.forEach(([bx, by]) => litDot(x, bx, by, '#fff6cc')) });
        break;
      }
      case 'qixi10': {   // 雲錦地毯（地板層）：粉、杏、金、薄荷、薰衣草一條條彩色織紋，兩端米白流蘇，中間幾朵白色小雲
        const r = B(0, 0, W, H, 0, .6, '#e3a3b1', { flat: true }), CL = ['#e3a3b1', '#f0c8a0', '#ecd08a', '#a9d4c0', '#b9a8d8'];
        for (let k = 0, v = .1; v < H - .1; v += .18, k++) T(r, .12, v, W - .12, Math.min(H - .1, v + .18), CL[k % 5]);
        for (let v = .1; v < H - .1; v += .12) { T(r, 0, v, .12, v + .06, '#f3efe6'); T(r, W - .12, v, W, v + .06, '#f3efe6'); }
        [[1, .7], [2, 1.3]].forEach(([u, v]) => FN(u, v, .6, 1, (x, a, b2) => { x.fillStyle = '#fbf6ee'; [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0], [-2, 0], [2, 0]].forEach(([p, q]) => x.fillRect(a + p, b2 - 1 + q, 1, 1)); }));
        break;
      }
      case 'qixi11': {   // 星空小夜燈（第三版，審稿：太大，縮小三成）：小木凳上一顆夜藍圓燈罩，罩上一彎月亮和星星小洞；晚上整顆亮
        B(.35, .35, .65, .65, 0, 3, '#8a5a36', { grain: false }); let at = null;
        parts.push({ t: 'fn', u0: .35, v0: .35, u1: .65, v1: .65, z0: 3, z1: 9, u: .5, v: .5, z: 3, draw: (x, a, b2) => { at = [a, b2]; nightLamp(x, a, b2 - 1, false); }, glow: x => { if (at) nightLamp(x, at[0], at[1] - 1, true); } });
        L(.5, .5, 6, 'paper'); break;
      }
      case 'qixi15': {   // 雙人鞦韆椅（直放橫放）：A 字形木架、上面一根橫樑纏著小花，兩條繩吊一張雙人坐椅（粉紅坐墊、兩個抱枕）；白色款（第二版，審稿）改成帶一點灰褐的米白，邊才看得出來
        const wd = C.a === '原木' ? '#b07f50' : '#cfc4ae';   // 第三版（妹妹：還是太淡）：再深一點
        [.04, W - .14].forEach(u => { B(u, .05, u + .1, .2, 0, 30, wd, { grain: false }); B(u, H - .2, u + .1, H - .05, 0, 30, wd, { grain: false }); B(u, .05, u + .1, H - .05, 28, 30, wd, { grain: false }); B(u, .2, u + .1, H - .2, 3, 4, wd, { grain: false }); });
        const bm = B(.04, .42, W - .04, .58, 30, 31.6, wd, { grain: false }); for (let u = .2; u < W - .2; u += .25) T(bm, u, .44, u + .08, .56, u % .5 < .25 ? '#e3a3b1' : '#8ab86a');
        [.35, W - .4].forEach(u => B(u, .48, u + .05, .53, 12, 30, '#a8987a', { grain: false }));
        B(.25, .3, W - .25, H - .2, 9.4, 10.6, wd, { grain: false }); B(.3, .34, W - .3, H - .24, 10.6, 12, '#e3a3b1', { grain: false });   // 坐墊厚一點，露出來
        B(.25, .2, W - .25, .32, 11, 17, wd, { grain: false }); [.5, W - .9].forEach((u, i) => B(u, .32, u + .38, .46, 11, 14.2, i ? '#f6f3ec' : '#e8b8c4', { grain: false }));
        break;
      }
      case 'qixi16': {   // 星星許願瓶（第二版，審稿：太大像木桶，縮小三成）：小圓凳上一個玻璃瓶（軟木塞、紅繩），裝滿摺紙星星（黃、粉、藍）；晚上幾顆星星微微亮
        B(.35, .35, .65, .65, 0, 4, '#b07f50', { grain: false }); const out = [];
        parts.push({ t: 'fn', u0: .45, v0: .45, u1: .55, v1: .55, z0: 4, z1: 11, u: .5, v: .5, z: 4, draw: (x, a, b2) => { const by = b2 - 1; for (let yy = 0; yy < 6; yy++) for (let xx = -2; xx <= 2; xx++) { const edge = Math.abs(xx) === 2 || yy === 0; x.fillStyle = edge ? (xx < 0 ? '#e9f4f7' : '#9cbccb') : hash(xx + 9, yy + 3) > .5 ? '#f2d07a' : hash(xx + 2, yy + 8) > .5 ? '#f2b8c6' : '#a9c8e8'; x.fillRect(a + xx, by - yy, 1, 1); }
          x.fillStyle = '#c8432f'; x.fillRect(a - 1, by - 6, 3, 1); x.fillStyle = '#b07f50'; x.fillRect(a - 1, by - 8, 3, 2); x.fillStyle = '#ffffff'; x.fillRect(a - 1, by - 4, 1, 2);
          out.length = 0; out.push([a, by - 2, '#ffe9a0'], [a + 1, by - 4, '#fff1c0']); }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) });
        break;
      }
      case 'qixi17': {   // 胭脂梳妝盒：小方桌上一個漆盒，蓋子打開、蓋子內面是一面圓鏡；盒裡一盒紅胭脂、一盒白粉、一把小木梳
        const lac = C.a === '黑漆' ? '#3d4246' : '#b33a2f';
        legs(.15, .15, .85, .85, 8, '#5e3c22', .09); B(.1, .1, .9, .9, 8, 9.2, '#7a4a2a');
        const bx = B(.25, .4, .75, .8, 9.2, 11, lac, { grain: false }); ['+v', '+u'].forEach(fc => D(bx, fc, fc === '+v' ? .25 : .4, fc === '+v' ? .75 : .8, 10.4, 11, '#d4a83c')); T(bx, .3, .45, .48, .62, '#e05a4c'); T(bx, .52, .45, .7, .62, '#f6f3ec'); T(bx, .3, .66, .7, .74, '#c9a072');
        const lid = B(.25, .3, .75, .4, 11, 17, lac, { grain: false }); D(lid, '+v', .3, .7, 11.6, 16.4, '#d4a83c'); D(lid, '+v', .34, .66, 12, 16, '#c3d0d4'); D(lid, '+v', .38, .48, 14, 15.6, '#f4f8f9');
        break;
      }
      case 'qixi18': FN(.5, .5, 0, 9, (x, a, b2) => { const by = b2 - 1; cyl(x, a, by, 5, 2, 3, ['#d9be7a', '#c9a54e', '#a8863a']); for (let xx = -4; xx <= 4; xx += 2) { x.fillStyle = '#a8863a'; x.fillRect(a + xx, by - 1, 1, 3); } ell(x, a, by - 3, 5, 2, '#d9be7a'); ell(x, a, by - 3, 4, 1.4, '#8a6a48');   // 針線籃（第二版，審稿：縮小兩成、要看得出毛線球、針插、剪刀）：竹編圓籃，裡面一顆粉紅毛線球、兩捲線，一顆紅針插插兩根針，籃邊一把小剪刀
        for (let yy = -2; yy <= 1; yy++) for (let xx = -2; xx <= 2; xx++) { if (xx * xx + yy * yy > 5) continue; x.fillStyle = (xx + yy) % 2 ? '#e8a0b4' : '#d0809a'; x.fillRect(a - 2 + xx, by - 5 + yy, 1, 1); } x.fillStyle = '#f6c8d4'; x.fillRect(a - 3, by - 6, 1, 1);
        [[1, -5, '#5f80a8'], [3, -4, '#e8c35a']].forEach(([u, v, cc]) => { x.fillStyle = '#e9dcc0'; x.fillRect(a + u, by + v + 1, 2, 1); x.fillStyle = cc; x.fillRect(a + u, by + v - 1, 2, 2); });
        x.fillStyle = '#c8432f'; x.fillRect(a + 1, by - 2, 2, 1); x.fillStyle = '#c3c8c9'; x.fillRect(a + 1, by - 4, 1, 2); x.fillRect(a + 2, by - 5, 1, 3);
        x.fillStyle = '#8e8a84'; x.fillRect(a + 5, by - 4, 1, 3); x.fillRect(a + 6, by - 4, 1, 1); x.fillStyle = '#c8432f'; x.fillRect(a + 5, by - 1, 2, 2); }); break;
      case 'qixi19': {   // 星空雙人沙發（3×2，四個方向）：絨布雙人沙發（夜藍／酒紅），兩個坐墊、扶手，兩個金色星星抱枕；椅背和扶手上緣一條淺色亮邊（審稿：夜藍放在銀河牆前會融進去）
        const fab = C.a === '酒紅' ? '#7a2a36' : '#3e5280', hi = sh(fab, .5);
        legs(.12, .12, W - .12, H - .12, 2, '#5e3c22', .1);
        const base = B(.05, .05, W - .05, H - .05, 2, 5, sh(fab, -.08)); D(base, '+v', .05, W - .05, 2, 3, sh(fab, -.3));
        const bk = B(.05, .05, W - .05, .45, 2, 17, fab); for (let k = 0; k < 4; k++) D(bk, '+v', .7 + k * .5, .76 + k * .5, 13, 14, hi); B(.05, .05, W - .05, .45, 17, 18.4, hi, { grain: false });
        [[.05, .37], [W - .37, W - .05]].forEach(([u0, u1]) => { B(u0, .05, u1, H - .05, 2, 11, fab); B(u0 + .02, .45, u1 - .02, H - .07, 11, 12, hi); });
        [[.42, W / 2 - .03], [W / 2 + .03, W - .42]].forEach(([u0, u1]) => { B(u0, .45, u1, H - .08, 5, 7, sh(fab, .05)); B(u0 + .05, .5, u1 - .05, H - .14, 7, 8, sh(fab, .14)); });
        [.75, W - 1.05].forEach(u => FN(u + .15, .55, 8, 7, (x, a, b2) => { const S = ['..y..', '..y..', 'yyYyy', '.yYy.', '.y.y.', 'y...y']; spr(x, a, b2 - 1, S, { y: '#e8c35a', Y: '#f6e3a0' }); }));
        break;
      }
      case 'qixi20': {   // 彩雲屏風（第三版，審稿：兩片疊著像畫板、頂上灰色方塊）：三扇折成 Z 字——前面一扇往右下（沿寬）、中間一扇往右上（沿深、轉角共用一根框）、後面一扇再往右下；三扇正面都看得到，四邊框完整；淡色絹面上一朵朵捲尾的彩雲（粉、杏、薰衣草）
        const wd = C.a === '黑漆' ? '#3d4246' : '#b07f50', TOP = 24, CC = ['#f0b8c6', '#f4d0a8', '#c8b8e0'];
        const cloud = (p, fc, m, z, cc) => { D(p, fc, m - .14, m + .1, z, z + 1.6, cc); D(p, fc, m - .1, m + .02, z + 1.6, z + 2.8, cc); D(p, fc, m + .02, m + .08, z + 1.6, z + 2.2, cc); D(p, fc, m + .1, m + .18, z, z + .8, cc); D(p, fc, m + .16, m + .2, z + .8, z + 1.6, cc); D(p, fc, m - .06, m, z + .6, z + 1.2, '#ffffff'); };   // 一朵雲：兩團、右下一條往上捲的尾巴
        const panel = (u0, v0, u1, v1, i) => { const along = u1 - u0 > v1 - v0, p = B(u0, v0, u1, v1, 0, TOP, wd, { grain: false }), a0 = along ? u0 : v0, a1 = along ? u1 : v1, L = a1 - a0;
          (along ? ['+v', '-v'] : ['+u', '-u']).forEach(fc => { D(p, fc, a0 + .07, a1 - .07, 2.6, TOP - 1.6, '#f6f1e6'); [[.3, 5, 0], [.62, 10, 1], [.35, 15, 2], [.6, 19, 0]].forEach(([f, z, c]) => cloud(p, fc, a0 + L * f, z, CC[(c + i) % 3])); }); };
        panel(.05, .8, .85, .9, 0); panel(.78, .1, .88, .9, 1); panel(.85, .1, 1.65, .2, 2);
        [[.78, .8], [.78, .1]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, TOP + .8, sh(wd, -.15), { grain: false }));
        break;
      }
      // ===== 2026-12-03 中秋系列 =====
      case 'zhongqiu1': {   // 玉兔月亮燈（2×2）（第三版，三位審稿：像水晶球）：木座上一個金色小托架（兩邊彎上來托住月亮下緣、中間一根細柱），月亮下半部卡在托架裡；月面左上亮、幾個看得出來的坑；月面上一隻大玉兔暗影（側身站、圓頭、深色眼睛、長耳朵、前爪握杵、前面一個小臼）；晚上整顆亮、地上一圈暖光
        const silver = C.a === '銀白', c3 = silver ? ['#bdb6aa', '#a39c90', '#867f74', ['#bdb6aa', '#a39c90', '#867f74', '#6a645b', '#e4ddcc', '#d2cab8', '#b6ae9c']] : ['#fff1c0', '#f2d07a', '#d4a83c'], rk = silver ? '#5e5a62' : '#b07e28'; let at = null;   // 銀白款（定稿小修）：中灰帶暖的實心石頭球（沒有外緣亮邊、左上亮右下暗、坑深一階），兔子深一階
        const bs = B(.55, .55, 1.45, 1.45, 0, 2.4, '#6e4528'); D(bs, '+v', .55, 1.45, 1.8, 2.4, '#d4a83c'); D(bs, '+u', .55, 1.45, 1.8, 2.4, '#d4a83c');
        const MN = (x, a, cy, bright) => moon(x, a, cy, 12, c3, bright, true, bright ? (silver ? '#8e8a90' : '#e0b060') : rk);
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: 1.7, v1: 1.7, z0: 2.4, z1: 34, u: 1, v: 1, z: 2.4, draw: (x, a, b2) => { at = [a, b2]; const cy = b2 - 13;
          x.fillStyle = '#8a6a30'; x.fillRect(a - 1, b2 - 3, 3, 3); x.fillStyle = '#d4a83c'; x.fillRect(a, b2 - 3, 1, 3);
          MN(x, a, cy, false);
          for (let k = -7; k <= 7; k++) { const yy = Math.round(Math.sqrt(144 - k * k)); x.fillStyle = Math.abs(k) > 5 ? '#b08a30' : '#d4a83c'; x.fillRect(a + k, cy + yy - 1, 1, 2); x.fillStyle = '#f0d070'; if (k < 0) x.fillRect(a + k, cy + yy - 1, 1, 1); } }, glow: x => { if (!at) return; x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(at[0], at[1] - 13, 0, at[0], at[1] - 13, 22); gr.addColorStop(0, 'rgba(255,220,150,.4)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = gr; x.fillRect(at[0] - 22, at[1] - 35, 44, 44); x.restore(); MN(x, at[0], at[1] - 13, true);
          for (let k = -7; k <= 7; k++) { const yy = Math.round(Math.sqrt(144 - k * k)); x.fillStyle = '#d4a83c'; x.fillRect(at[0] + k, at[1] - 13 + yy - 1, 1, 2); } } });
        L(1, 1, 14, 'paper'); break;
      }
      case 'zhongqiu2': {   // 炭烤烤肉爐（直放橫放）：四隻腳的長方形烤爐（爐身黑／紅），爐裡的炭晚上會亮；鐵網上烤香腸、玉米、肉串，冒一縷煙
        const body = C.a === '紅' ? '#b33a2f' : '#3d4246';
        legs(.2, .25, W - .2, H - .25, 8, '#5e5a55', .07);
        const gr = B(.12, .18, W - .12, H - .18, 8, 12, body, { grain: false }); ['+v', '-v'].forEach(fc => { D(gr, fc, .12, W - .12, 11.4, 12, sh(body, .2)); DGW(gr, fc, .3, W - .3, 8.6, 9.6, '#f08a2c'); }); ['+u', '-u'].forEach(fc => DGW(gr, fc, .3, H - .3, 8.6, 9.6, '#f08a2c'));
        T(gr, .18, .24, W - .18, H - .24, '#4a2a1a'); for (let u = .2; u < W - .2; u += .12) T(gr, u, .24, u + .03, H - .24, '#8e8a84'); [.42, .58].forEach(v => T(gr, .18, v, W - .18, v + .03, '#8e8a84'));
        parts.push({ t: 'fn', u0: .2, v0: .25, u1: W - .2, v1: H - .25, z0: 12, z1: 22, u: W / 2, v: H / 2, z: 12, draw: (x, a, b2, n2, P) => {
          [[.36, '#e8c35a', 'corn'], [.5, '#8a5a36', 'skewer'], [.64, '#6e4a30', 'mush']].forEach(([v, c, kind]) => { for (let k = 0; k < 3; k++) { const [px, py] = P(.45 + k * .55, v, 12);   // 第二版（審稿）：玉米、肉串、香菇各一排排整齊
              if (kind === 'corn') { x.fillStyle = c; x.fillRect(px - 2, py - 2, 5, 2); x.fillStyle = '#f6e07a'; x.fillRect(px - 2, py - 2, 4, 1); x.fillStyle = '#a07a2c'; x.fillRect(px, py - 1, 1, 1); }
              else if (kind === 'skewer') { x.fillStyle = '#c9a072'; x.fillRect(px - 3, py - 1, 7, 1); [[-2, '#8a4a34'], [0, '#5e8a46'], [2, '#8a4a34']].forEach(([u, cc]) => { x.fillStyle = cc; x.fillRect(px + u, py - 2, 2, 2); }); }
              else { x.fillStyle = '#5e3c22'; x.fillRect(px - 1, py - 2, 3, 2); x.fillStyle = '#8a6040'; x.fillRect(px - 1, py - 2, 2, 1); x.fillStyle = '#efe3c4'; x.fillRect(px, py, 1, 1); } } });
          const m = P(W / 2, .5, 12); x.fillStyle = '#eef2f4'; x.fillRect(m[0], m[1] - 5, 1, 2); x.fillRect(m[0] + 1, m[1] - 7, 1, 2); x.fillRect(m[0], m[1] - 9, 1, 2); } });
        L(W / 2, H / 2, 9, 'paper'); break;
      }
      case 'zhongqiu3': {   // 烤肉折疊桌（直放橫放）（第二版，審稿：桌面斷成兩段）：一整片白色長桌面（深色邊線），兩組 X 形淺灰鋁腳；桌上三樣：一瓶兩公升寶特瓶汽水（透綠瓶、紅標）、一盤生肉片、一罐烤肉醬
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: 0, z1: 9.8, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => { [.25, W - .25].forEach(u => { const p0 = P(u, .2, 0), p1 = P(u, H - .2, 9.8), p2 = P(u, H - .2, 0), p3 = P(u, .2, 9.8); line(x, p0[0], p0[1], p1[0], p1[1], '#b8bcc0'); line(x, p2[0], p2[1], p3[0], p3[1], '#b8bcc0'); }); } });
        const tb = B(.05, .1, W - .05, H - .1, 9.8, 11, '#ece6da', { grain: false }); ['+v', '-v'].forEach(fc => D(tb, fc, .05, W - .05, 9.8, 10.3, '#a8a090')); ['+u', '-u'].forEach(fc => D(tb, fc, .1, H - .1, 9.8, 10.3, '#a8a090'));
        parts.push({ t: 'fn', u0: .3, v0: .4, u1: .5, v1: .6, z0: 11, z1: 20, u: .4, v: .5, z: 11, draw: (x, a, b2) => { x.fillStyle = '#7ab894'; x.fillRect(a - 1, b2 - 8, 3, 8); x.fillStyle = '#c8ead6'; x.fillRect(a - 1, b2 - 8, 1, 7); x.fillStyle = '#5a9a78'; x.fillRect(a + 1, b2 - 8, 1, 8); x.fillStyle = '#c8432f'; x.fillRect(a - 1, b2 - 5, 3, 2); x.fillStyle = '#7ab894'; x.fillRect(a, b2 - 10, 1, 2); x.fillStyle = '#c8432f'; x.fillRect(a, b2 - 11, 1, 1); } });
        parts.push({ t: 'fn', u0: .8, v0: .35, u1: 1.3, v1: .65, z0: 11, z1: 13, u: 1.05, v: .5, z: 11, draw: (x, a, b2) => { ell(x, a, b2 - 1, 4, 1.6, '#fbf9f4', 1); [[-3, -2], [-1, -1], [1, -2]].forEach(([u, v]) => { x.fillStyle = '#d06070'; x.fillRect(a + u, b2 + v, 3, 1); x.fillStyle = '#f4d0d0'; x.fillRect(a + u + 1, b2 + v, 1, 1); }); } });
        parts.push({ t: 'fn', u0: 1.5, v0: .4, u1: 1.7, v1: .6, z0: 11, z1: 16, u: 1.6, v: .5, z: 11, draw: (x, a, b2) => { x.fillStyle = '#6e3a22'; x.fillRect(a - 1, b2 - 4, 3, 4); x.fillStyle = '#8a5030'; x.fillRect(a - 1, b2 - 4, 1, 4); x.fillStyle = '#e8c35a'; x.fillRect(a - 1, b2 - 3, 3, 1); x.fillStyle = '#c8432f'; x.fillRect(a - 1, b2 - 5, 3, 1); } });
        break;
      }
      case 'zhongqiu4': {   // 露營折疊椅（四個方向）（第二版，審稿：要像露營椅）：兩組 X 字深灰鐵腳、帆布坐面往下垂一點、帆布椅背（綠／藍），兩邊扶手、扶手上一個杯架
        const fab = C.a === '藍' ? '#45557a' : '#5e8a46', fr = '#5e5a55';
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: .9, v1: .9, z0: 0, z1: 8, u: .5, v: .5, z: 0, draw: (x, a, b2, n2, P) => { [.15, .85].forEach(u => { const p0 = P(u, .2, 0), p1 = P(u, .85, 8), p2 = P(u, .85, 0), p3 = P(u, .2, 8); line(x, p0[0], p0[1], p1[0], p1[1], fr); line(x, p2[0], p2[1], p3[0], p3[1], fr); }); } });
        const st = B(.15, .2, .85, .85, 7, 7.8, fab, { grain: false }); D(st, '+v', .15, .85, 7, 7.4, sh(fab, -.25)); T(st, .2, .25, .8, .8, sh(fab, .18));
        const bk = B(.15, .14, .85, .22, 7.8, 15.5, fab, { grain: false }); D(bk, '+v', .2, .8, 9, 9.6, sh(fab, -.2)); D(bk, '+v', .2, .8, 14.2, 15, sh(fab, .2));
        [.1, .85].forEach(u => { B(u, .15, u + .05, .85, 11, 11.6, fr, { grain: false }); B(u, .15, u + .05, .2, 7, 15.8, fr, { grain: false }); });
        B(.82, .7, .93, .82, 10, 11.6, '#30353a', { grain: false });
        break;
      }
      case 'zhongqiu5': {   // 柚子籃（第二版，審稿：像抹茶杯子蛋糕）：竹編籃（兩種褐色交錯的編紋、一條弧形提把跨過上面），裡面五顆分開的梨形文旦（前三後二），一片葉子
        FN(.5, .5, 0, 18, (x, a, b2) => { const by = b2 - 1; for (let yy = 0; yy < 5; yy++) for (let xx = -9; xx <= 9; xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / 9.5) ** 2)); if (yy === 0 && k < .5) continue; x.fillStyle = (Math.floor((xx + 20) / 2) + yy) % 2 ? '#a8863a' : '#c9a54e'; x.fillRect(a + xx, by - yy + Math.round(k * 1.5) - 1, 1, 1); }
          x.fillStyle = '#8a6a30'; x.fillRect(a - 9, by - 5, 19, 1);
          [[-3, -8], [3, -8], [-6, -4], [0, -4], [6, -4]].slice(0, 5).forEach(([u, v]) => pomelo(x, a + u, by + v));
          x.fillStyle = '#5e8a46'; x.fillRect(a + 6, by - 15, 3, 1); x.fillRect(a + 7, by - 16, 2, 1);
          for (let t = 0; t <= 1; t += .05) { x.fillStyle = '#8a6a30'; x.fillRect(Math.round(a - 9 + 18 * t), Math.round(by - 5 - Math.sin(t * Math.PI) * 15), 1, 1); } });
        break;
      }
      case 'zhongqiu6': FN(.5, .5, 0, 20, (x, a, b2) => { const by = b2 - 1; x.fillStyle = 'rgba(40,28,18,.2)'; x.fillRect(a - 5, by, 11, 1);   // 柚子帽兔兔（第三版，審稿：太大、白得跟格子墊一樣）：縮小兩成；暖一點的米白兔子玩偶坐著（淺灰褐外框）、粉紅臉頰；頭上柚子皮帽（外層黃綠、內層白邊、比頭寬兩顆，頂上蒂頭和小葉），兩隻長耳朵從帽頂穿出來
        bufO(x, a, by, put => {
          for (let yy = -4; yy <= 0; yy++) for (let xx = -5; xx <= 5; xx++) if ((xx / 5.3) ** 2 + ((yy + 2) / 2.6) ** 2 <= 1) put(xx, yy, xx + yy < -4 ? '#fbf4e4' : xx + yy > 3 ? '#dccfb6' : '#f2e8d4');
          for (let yy = -10; yy <= -4; yy++) for (let xx = -4; xx <= 4; xx++) if ((xx / 4.3) ** 2 + ((yy + 7) / 3.4) ** 2 <= 1) put(xx, yy, xx + yy < -9 ? '#fbf4e4' : '#f2e8d4');
          [-12, -11, -10, -9].forEach((yy, k) => { const w = [3, 5, 6, 6][k]; for (let xx = -w; xx <= w; xx++) put(xx, yy, yy === -9 ? '#fbf9f2' : xx < -2 && yy > -12 ? '#d8e48a' : '#b8c860'); });
          [-3, 2].forEach(u => { for (let yy = -17; yy <= -13; yy++) { put(u, yy, '#f2e8d4'); put(u + 1, yy, yy > -17 ? '#f0b8c0' : '#f2e8d4'); } });
          put(0, -13, '#3f6a33'); put(0, -14, '#3f6a33'); put(1, -14, '#5e8a46'); put(1, -15, '#5e8a46');
          put(-2, -7, '#30353a'); put(2, -7, '#30353a'); put(-3, -5, '#f0a0a8'); put(3, -5, '#f0a0a8'); put(0, -6, '#f0a0b0');
          put(-3, 0, '#dccfb6'); put(3, 0, '#dccfb6');
        }, '#b0a490'); }); break;
      case 'zhongqiu7': {   // 月餅禮盒（第三版，審稿：一團紅金碎塊）：矮木桌上一個紅禮盒（畫面上固定的小圖，小尺寸才看得清楚）：盒蓋往後斜開（紅、上緣一條金邊、只露兩排）、金色盒緣，盒裡整整齊齊 2 × 2 四個月餅（金褐、上緣亮一階、中間一點深色花紋、月餅之間一條深紅縫），正面紅色盒身
        legs(.12, .12, .88, .88, 6, '#5e3c22', .09); B(.06, .06, .94, .94, 6, 7.2, '#7a4a2a');
        FN(.5, .5, 7.2, 16, (x, a, b2) => sprTL(x, a - 7, b2 - 13, ['..ggggggggggggg', '..QQQQQQQQQQQQQ', '.QQQQQQQQQQQQQ.', '.GGGGGGGGGGGGG.', '.GkkLLkkkLLkkG.', '.GkCCdCkCCdCkG.', '.GkkCCkkkCCkkG.', '.GkkkkkkkkkkkG.', '.GkkLLkkkLLkkG.', '.GkCCdCkCCdCkG.', '.GkkCCkkkCCkkG.', '.GGGGGGGGGGGGG.', '.RRRRRRRRRRRRR.', '.RRRRRRRRRRRRR.', '.rrrrrrrrrrrrr.'],
          { g: '#e8c35a', Q: '#c8432f', G: '#d4a83c', k: '#7a1f1a', L: '#ecc274', C: '#b67c3a', d: '#5e3c22', R: '#b33a2f', r: '#8a2a22' }));
        break;
      }
      case 'zhongqiu8': {   // 兔子燈（第二版，審稿：像白色小狗）：一盞傳統兔子燈——圓頭、長耳朵往後斜、紅眼粉鼻、蛋形身體上紅粉花紋、白色小尾巴、兩個深褐輪子、從頭前面伸出一根拉桿；晚上整隻亮
        let at = null;
        parts.push({ t: 'fn', u0: .2, v0: .35, u1: .8, v1: .65, z0: 0, z1: 20, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2]; rabLamp(x, a, b2 - 1, false); }, glow: x => { if (!at) return; x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(at[0], at[1] - 7, 0, at[0], at[1] - 7, 11); gr.addColorStop(0, 'rgba(255,220,170,.45)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = gr; x.fillRect(at[0] - 11, at[1] - 18, 22, 22); x.restore(); rabLamp(x, at[0], at[1] - 1, true); } });
        L(.5, .5, 6, 'paper'); break;
      }
      case 'zhongqiu9': pot(.5, .5, .22, 6, '#8a6a48'); FN(.5, .5, 6, 18, (x, a, b2) => { const by = b2 - 1; x.fillStyle = '#5e3c22'; x.fillRect(a, by - 5, 1, 5);   // 桂花盆栽（第三版，審稿：樹冠像鳳梨）：陶盆、小樹，一團不規則的深綠葉子（亂亂的深淺），葉子間三四點一簇的 1 顆淡金黃小花，簇和簇之間留空
        for (let yy = 4; yy < 16; yy++) for (let xx = -6; xx <= 6; xx++) { const e = (xx / 6.4) ** 2 + ((yy - 10) / 6) ** 2; if (e > 1 || (e > .75 && hash(xx + 9, yy) > .45)) continue; const h = hash(xx + 3, yy + 11); x.fillStyle = xx < -1 && yy > 9 && h > .3 ? '#5e8a46' : h > .7 ? '#2f5228' : '#3f6a33'; x.fillRect(a + xx, by - yy, 1, 1); }
        [[-4, -12], [2, -14], [-1, -8], [3, -9]].forEach(([u, v]) => { x.fillStyle = '#f2d080'; [[0, 0], [2, 0], [1, -1], [1, 1]].forEach(([p, q], k) => { if (k < 3 || (u + v) % 2) x.fillRect(a + u + p, by + v + q, 1, 1); }); }); }); break;
      case 'zhongqiu10': {   // 泡茶小桌（直放橫放）：矮矮的木茶桌，上面一個竹茶盤（一條條縫）、一把紫砂壺、四個小茶杯、一個茶葉罐
        const wd = C.a === '胡桃木' ? '#8a5a36' : '#b07f50';
        legs(.12, .15, W - .12, H - .15, 6, sh(wd, -.2), .1); const tb = B(.06, .1, W - .06, H - .1, 6, 7.4, wd);
        const tr = B(.3, .22, 1.5, .78, 7.4, 8.2, '#c9a96a', { grain: false }); for (let u = .36; u < 1.46; u += .1) T(tr, u, .26, u + .02, .74, '#9a8644');
        parts.push({ t: 'fn', u0: .5, v0: .35, u1: .9, v1: .65, z0: 8.2, z1: 14, u: .7, v: .5, z: 8.2, draw: (x, a, b2) => { const by = b2 - 1; for (let yy = 0; yy < 4; yy++) { const w = [2, 3, 3, 2][yy]; for (let xx = -w; xx <= w; xx++) { x.fillStyle = xx < -1 ? '#9a5e4a' : xx > 1 ? '#5e3428' : '#7a4a3a'; x.fillRect(a + xx, by - yy, 1, 1); } } x.fillStyle = '#5e3428'; x.fillRect(a - 1, by - 5, 3, 1); x.fillRect(a, by - 6, 1, 1); x.fillRect(a + 4, by - 3, 1, 1); x.fillRect(a + 5, by - 4, 1, 1); x.fillRect(a - 4, by - 3, 1, 2); } });
        parts.push({ t: 'fn', u0: 1, v0: .35, u1: 1.4, v1: .65, z0: 8.2, z1: 10, u: 1.2, v: .5, z: 8.2, draw: (x, a, b2) => { [[-3, 0], [0, -1], [3, 0], [0, 1]].forEach(([u, v]) => { x.fillStyle = '#f6f3ec'; x.fillRect(a + u - 1, b2 - 2 + v, 2, 2); x.fillStyle = '#c9a050'; x.fillRect(a + u - 1, b2 - 2 + v, 2, 1); }); } });
        const can = B(1.6, .3, 1.8, .5, 7.4, 10.4, '#5e8a46', { grain: false }); D(can, '+v', 1.6, 1.8, 8.4, 9.4, '#e8c35a');
        break;
      }
      case 'zhongqiu11': {   // 藤編躺椅（四個方向）（第三版，三位審稿：放木地板上融成一片）：整張先畫到暫存畫布、外面描一圈深褐（椅背頂端、座面前緣都包到）；藤色提亮往米黃靠；椅背往後一階一階升高、上緣頂條、腳那頭翹起、兩邊細扶手、編紋、米白小靠枕；座面正下方一塊接地陰影
        const rt = '#d0ae72', rd = '#a8844a', rl = '#e2c890', rld = '#bc9a60', lg = '#8a6a38';
        const bx = [[.15, .4, .23, .48, 0, 5, lg], [.77, .4, .85, .48, 0, 5, lg], [.15, 1.55, .23, 1.63, 0, 5, lg], [.77, 1.55, .85, 1.63, 0, 5, lg], [.15, .45, .85, .5, 2.4, 3, lg], [.15, 1.5, .85, 1.55, 2.4, 3, lg],
          [.12, .75, .88, 1.6, 5, 6.6, rt, rd], [.12, 1.6, .88, 1.75, 5, 7.6, rt, rd]];
        [[.6, .75, 9], [.48, .6, 12], [.36, .48, 15], [.26, .36, 17.5]].forEach(([v0, v1, zt]) => bx.push([.12, v0, .88, v1, 5, zt, rl, rld]));
        bx.push([.12, .22, .88, .3, 17.5, 18.4, '#ecd6a4']);
        [.08, .88].forEach(u => { bx.push([u, .55, u + .04, 1.25, 9.6, 10.4, rd]); bx.push([u, 1.2, u + .04, 1.26, 6.6, 10.4, rd]); });
        bx.push([.3, .4, .7, .55, 12.5, 14.5, '#f6f0e0', null, 1e9]);
        parts.push({ t: 'fn', u0: .08, v0: .22, u1: .92, v1: 1.75, z0: 0, z1: 18.4, u: .5, v: 1, z: 0, draw: (x, a, b2, n2, P) => { poly(x, [P(.1, .7, 0), P(.9, .7, 0), P(.9, 1.78, 0), P(.1, 1.78, 0)], 'rgba(40,24,10,.32)'); boxesO(x, P, bx, '#4a2e16'); } });
        break;
      }
      case 'zhongqiu12': {   // 月兔大地毯（地板層）：夜藍（墨綠）底、金色細框，正中一顆大圓月（上面玉兔剪影），四周幾朵白色小雲（畫面上固定的小圖，不跟著斜）
        const base = C.a === '墨綠' ? '#3f5a4a' : '#34476e', r = B(0, 0, W, H, 0, .8, base, { flat: true });
        [[.06, .12, '#d4a83c'], [.18, .2, '#8a7a5a']].forEach(([a0, a1, cc]) => { T(r, a0, a0, W - a0, a1, cc); T(r, a0, H - a1, W - a0, H - a0, cc); T(r, a0, a0, a1, H - a0, cc); T(r, W - a1, a0, W - a0, H - a0, cc); });
        FN(W / 2, H / 2, .8, 1, (x, a, b2) => { for (let yy = -5; yy <= 5; yy++) for (let xx = -10; xx <= 10; xx++) { const d = Math.hypot(xx / 10, yy / 5); if (d > 1) continue; x.fillStyle = d > .88 ? '#d4a83c' : xx + yy * 2 < -5 ? '#fff1c0' : '#f2d07a'; x.fillRect(a + xx, b2 - 1 + yy, 1, 1); }
          MOONRAB_S.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'k' ? '#c09030' : '#a07a28'; x.fillRect(a - 3 + i, b2 - 4 + j, 1, 1); })); });   // 第二版：月亮上同一隻搗藥玉兔
        [[.8, .7], [3.1, .8], [.9, 2.3], [3.2, 2.2]].forEach(([u, v]) => FN(u, v, .8, 1, (x, a, b2) => { x.fillStyle = '#e6ecf6'; [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0], [-2, 0], [2, 0]].forEach(([p, q]) => x.fillRect(a + p, b2 - 1 + q, 1, 1)); }));
        break;
      }
      case 'zhongqiu13': {   // 格子野餐墊（地板層）：紅白（藍白）格紋，交叉的地方深一階
        const c = C.a === '藍白' ? '#5f80a8' : '#c8432f', r = B(0, 0, W, H, 0, .6, '#f6f3ec', { flat: true });
        for (let k = 0, u = 0; u < W; u += .25, k++) if (k % 2 === 0) T(r, u, 0, Math.min(W, u + .25), H, sh(c, .45));
        for (let k = 0, v = 0; v < H; v += .25, k++) if (k % 2 === 0) T(r, 0, v, W, Math.min(H, v + .25), sh(c, .45));
        for (let i = 0, u = 0; u < W; u += .25, i++) for (let j = 0, v = 0; v < H; v += .25, j++) if (i % 2 === 0 && j % 2 === 0) T(r, u, v, Math.min(W, u + .25), Math.min(H, v + .25), c);
        break;
      }
      case 'zhongqiu17': FN(.5, .5, 0, 16, (x, a, b2) => { const by = b2 - 1; ell(x, a, by - 1, 7, 2.6, '#a8a096', 1);   // 玉兔搗藥（第二版，審稿：兔子塞在臼裡像坐水桶）：小圓石座上，左邊一個矮寬的石碗（橢圓口），白兔站在石碗右邊、前爪舉著木杵往下搗
        cyl(x, a - 3, by - 2, 4, 1.4, 3, ['#c3bcae', '#a8a096', '#7e776d']); ell(x, a - 3, by - 5, 4, 1.4, '#e0dad0'); ell(x, a - 3, by - 5, 3, .9, '#6e6a64');
        sprO(x, a + 3, by - 2, ['.wp.wp.', '.wp.wp.', '.wp.wp.', '.ww.ww.', 'wwwwww.', 'wrwwwww', 'wwwwwww', '.wwwwww', '.wwwww.', '.ww.ww.'], BUNP, false, '#b8ae9c');
        line(x, a - 1, by - 13, a - 2, by - 6, '#8a5a36'); x.fillStyle = '#b07f50'; x.fillRect(a - 3, by - 14, 4, 1); x.fillStyle = '#fbf9f4'; x.fillRect(a, by - 10, 2, 1); }); break;
      case 'zhongqiu18': {   // 冰桶飲料（第三版，審稿：紅款還像生日蛋糕）：保冷箱（藍／紅白），白色箱蓋邊、蓋子往後打開、上面一條白色提把；箱裡冰塊，露出一瓶藍綠彈珠汽水（瓶口一顆彈珠）和一瓶深咖啡沙士（紅瓶蓋），瓶身露出多一點、胖一點
        const red = C.a === '紅', c = red ? '#c8432f' : '#5f80a8';
        const bx = B(.15, .3, .85, .85, 0, 7, c, { grain: false }); ['+v', '+u'].forEach(fc => { D(bx, fc, fc === '+v' ? .15 : .3, .85, 5.6, 7, '#f6f3ec'); D(bx, fc, fc === '+v' ? .15 : .3, .85, 0, .6, sh(c, -.3)); });
        B(.15, .2, .85, .3, 7, 13, '#f3efe6', { grain: false }); B(.15, .2, .85, .3, 12.4, 13, sh(c, .1), { grain: false });   // 打開的白蓋子（上緣一條同色邊）
        B(.08, .5, .15, .65, 3.6, 5, '#f3efe6', { grain: false }); B(.85, .5, .92, .65, 3.6, 5, '#f3efe6', { grain: false });   // 兩邊白色把手
        T(bx, .2, .35, .8, .8, '#8fb4c2'); [[.24, .4], [.5, .38], [.62, .56], [.3, .6], [.48, .66], [.66, .7]].forEach(([u, v], k) => T(bx, u, v, u + .1, v + .1, k % 2 ? '#ffffff' : '#d8eef4'));   // 第三版：冰塊一顆顆散開（不要排成格子，紅款才不像格子桌布）
        parts.push({ t: 'fn', u0: .3, v0: .4, u1: .7, v1: .75, z0: 7, z1: 18, u: .5, v: .58, z: 7, draw: (x, a, b2) => {
          sprTL(x, a - 4, b2 - 10, ['.s.', '.n.', '.m.', '.n.', 'nLn', 'nLn', 'nLn', 'nLn', 'nnn'], { s: '#c3c8c9', n: '#5aa8a0', L: '#9ad8d0', m: '#eaf6f8' });   // 彈珠汽水
          sprTL(x, a + 1, b2 - 11, ['.r.', '.b.', '.b.', 'bbb', 'bLb', 'bLb', 'bWb', 'bLb', 'bbb', 'bbb'], { r: '#c8432f', b: '#3a2418', L: '#6a4430', W: '#e8dcc0' });   // 沙士
        } });
        break;
      }
      case 'zhongqiu19': {   // 賞月望遠鏡（四個方向）：三腳架、一支白（黑）色望遠鏡斜斜朝上，前端金邊、後面一個小目鏡
        const c = C.a === '黑' ? '#3d4246' : '#ece7dc';
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 0, z1: 26, u: .5, v: .5, z: 0, draw: (x, a, b2, n2, P) => { const by = b2 - 1, fl = P(1, .5, 0)[0] < P(0, .5, 0)[0], d = fl ? -1 : 1;
          [[-6, 0], [6, 0], [1, 3]].forEach(([u, v]) => line(x, a, by - 14, a + u, by + v, '#5e5a55')); x.fillStyle = '#30353a'; x.fillRect(a - 1, by - 15, 3, 2);
          for (let t = 0; t <= 14; t++) { const px = a - d * 4 + d * t, py = by - 13 - Math.round(t * .6); x.fillStyle = sh(c, -.15); x.fillRect(px, py, 1, 3); x.fillStyle = c; x.fillRect(px, py, 1, 2); }
          x.fillStyle = '#d4a83c'; x.fillRect(a - d * 4 + d * 14, by - 22, 1, 4); x.fillStyle = '#30353a'; x.fillRect(a - d * 6, by - 11, 2, 2); } });
        break;
      }
      case 'zhongqiu20': {   // 柚子小夜燈（第二版，審稿：像仙人掌、網球）：小盤子上一顆淡黃綠梨形柚子燈（蒂頭、一片葉子、一張小臉），晚上整顆透暖光
        let at = null;
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 0, z1: 14, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2]; ell(x, a, b2 - 1, 5, 2, '#f3efe6', 1); pomLamp(x, a, b2 - 2, false); }, glow: x => { if (!at) return; x.save(); x.globalCompositeOperation = 'lighter'; const gr = x.createRadialGradient(at[0], at[1] - 6, 0, at[0], at[1] - 6, 11); gr.addColorStop(0, 'rgba(255,210,140,.42)'); gr.addColorStop(1, 'rgba(255,210,140,0)'); x.fillStyle = gr; x.fillRect(at[0] - 11, at[1] - 17, 22, 22); x.restore(); pomLamp(x, at[0], at[1] - 2, true); } });
        L(.5, .5, 5, 'paper'); break;
      }
      case 'zhongqiu21': {   // 月亮落地燈（第二版，審稿：太矮）：圓底座、一根細長的燈桿（快到窗戶上緣）往上再彎過來，吊一彎大月牙燈（3 顆粗、內側亮邊）；晚上月牙亮
        let at = null; B(.3, .3, .7, .7, 0, 1.2, '#4a4f53', { grain: false }); B(.46, .46, .54, .54, 1.2, 38, '#5a5f63', { grain: false });
        parts.push({ t: 'fn', u0: .4, v0: .4, u1: .6, v1: .6, z0: 24, z1: 40, u: .5, v: .5, z: 38, draw: (x, a, b2) => { at = [a, b2]; x.fillStyle = '#5a5f63'; x.fillRect(a, b2, 6, 1); x.fillRect(a + 5, b2 + 1, 1, 2); crescent(x, a + 5, b2 + 3, false); }, glow: x => { if (at) crescent(x, at[0] + 5, at[1] + 3, true); } });
        L(.5, .5, 32, 'warm'); break;
      }
      // ===== 2026-12-03 萬聖節系列（西式南瓜＋可愛的日本妖怪）=====
      case 'halloween1': {   // 南瓜燈堆（2×2）：一捆稻草堆（黃、幾條深色草紋、綁兩條麻繩），上面疊三顆南瓜（左下大的刻臉、右下的沒刻、最上面小的刻臉），旁邊地上一顆小南瓜；晚上刻的臉發光、一圈暖光
        const P = C.a === '白' ? HWP.w : HWP.o; let at = null;
        const hay = B(.4, .55, 1.6, 1.45, 0, 6, '#d8b860', { grain: false }); ['+v', '+u'].forEach(fc => { const lo = fc === '+v' ? .4 : .55, hi = fc === '+v' ? 1.6 : 1.45; for (let z = .8; z < 6; z += 1.6) D(hay, fc, lo, hi, z, z + .5, '#b8964a'); D(hay, fc, lo + (hi - lo) * .25, lo + (hi - lo) * .25 + .06, 0, 6, '#8a6a30'); D(hay, fc, lo + (hi - lo) * .72, lo + (hi - lo) * .72 + .06, 0, 6, '#8a6a30'); });
        T(hay, .45, .6, 1.55, 1.4, '#e6c870');
        FN(1.72, 1.72, 0, 6, (x, a, b2) => pump(x, a, b2 - 1, 3, 2, P, false, false));
        parts.push({ t: 'fn', u0: .4, v0: .55, u1: 1.6, v1: 1.45, z0: 6, z1: 30, u: 1, v: 1, z: 6, draw: (x, a, b2) => { at = [a, b2]; pump(x, a + 6, b2 + 3, 5, 4, P, false, false); pump(x, a - 5, b2 + 3, 6, 5, P, true, false); pump(x, a, b2 - 7, 4, 3, P, true, false); },
          glow: x => { if (!at) return; const [a, b2] = at; hwGlow(x, a - 3, b2 - 4, 20, '255,190,100', .4); pump(x, a - 5, b2 + 3, 6, 5, P, true, true); pump(x, a, b2 - 7, 4, 3, P, true, true); } });
        L(1, 1, 10, 'warm'); break;
      }
      case 'halloween2': {   // 提燈妖怪（第二版，審稿：吊著看起來浮著、會往左倒）：拿掉木架，燈籠自己坐在地上（下面一圈影子）——米白紙燈籠、一隻大眼睛、裂開的紅嘴、粉紅舌頭吐出來；晚上紙面亮、地上一圈暖光
        let at = null;
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 0, z1: 20, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2]; x.fillStyle = 'rgba(40,28,18,.22)'; x.fillRect(a - 5, b2 - 1, 11, 1); x.fillRect(a - 3, b2, 7, 1); chochin(x, a, b2 - 1, false); },
          glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 8, 14, '255,210,140', .45); chochin(x, at[0], at[1] - 1, true); } });
        L(.5, .5, 8, 'paper'); break;
      }
      case 'halloween3': FN(.5, .5, 0, 28, (x, a, b2) => { x.fillStyle = 'rgba(40,28,18,.2)'; x.fillRect(a - 3, b2 - 1, 7, 1); kasa(x, a, b2 - 2, C.a === '藍' ? '#45557a' : '#b33a2f'); }); break;   // 唐傘妖怪：收起來的紙傘、一隻大眼睛、吐舌頭、單腳穿木屐跳（影子離地一點）
      case 'halloween5': FN(.5, .5, 0, 18, (x, a, b2) => { const by = b2 - 1;   // 南瓜糖果桶：刻臉的南瓜桶、黑色提把，桶口滿出一堆包裝糖果（粉、青、黃、紫），地上掉兩顆
        [[-7, 0, '#e88aa8'], [6, 1, '#7ac8c0']].forEach(([u, v, c]) => { x.fillStyle = c; x.fillRect(a + u - 1, by + v, 3, 1); x.fillStyle = sh(c, -.2); x.fillRect(a + u - 2, by + v, 1, 1); x.fillRect(a + u + 2, by + v, 1, 1); });
        pump(x, a, by, 5, 4, HWP.o, true, false); ell(x, a, by - 9, 4, 1.2, '#5a2a12');
        [[-3, -10, '#e88aa8'], [-1, -11, '#f2d080'], [1, -10, '#7ac8c0'], [3, -11, '#a088c8'], [0, -12, '#e88aa8'], [2, -12, '#f2d080'], [-2, -12, '#7ac8c0']].forEach(([u, v, c]) => { x.fillStyle = c; x.fillRect(a + u, by + v, 2, 1); x.fillStyle = sh(c, .2); x.fillRect(a + u, by + v, 1, 1); });
        for (let t = 0; t <= 1; t += .05) { x.fillStyle = '#30353a'; x.fillRect(Math.round(a - 5 + 10 * t), Math.round(by - 6 - Math.sin(t * Math.PI) * 10), 1, 1); } }); break;
      case 'halloween6': FN(.5, .5, 0, 16, (x, a, b2) => { const by = b2 - 1, P = C.a === '白' ? HWP.w : HWP.o; x.fillStyle = 'rgba(40,28,18,.2)'; x.fillRect(a - 9, by, 19, 1);   // 南瓜懶骨頭：一顆大大的南瓜形懶骨頭（沒刻臉），中間被坐出一個凹窩，後面一小截綠蒂和一片葉子
        pump(x, a, by, 9, 5, P, false, false); ell(x, a - 1, by - 7, 5, 1.6, P.d); ell(x, a - 1, by - 6.6, 4, 1.1, P.m);
        x.fillStyle = '#6a8a3a'; x.fillRect(a + 3, by - 13, 3, 1); x.fillRect(a + 4, by - 14, 2, 1); }); break;
      case 'halloween7': {   // 鬼火小夜燈：一個小玻璃罐（軟木塞、淡藍玻璃、左邊一條反光），罐裡飄一小團鬼火（青／橘）；晚上鬼火亮、一圈光
        const fc = C.a === '橘' ? ['#f8a040', '#fff0c0', '255,190,110'] : ['#7ad0e0', '#e8fbff', '150,220,240']; let at = null;
        const jar = (x, a, by, lit) => { for (let y = -9; y <= -1; y++) for (let xx = -3; xx <= 3; xx++) { if (y === -9 && Math.abs(xx) > 2) continue; if (y === -1 && Math.abs(xx) === 3) continue; x.fillStyle = Math.abs(xx) === 3 || y === -1 ? '#9ab8c2' : xx === -2 ? '#f4fbfd' : lit ? '#d8f0f4' : '#e4eef0'; x.fillRect(a + xx, by + y, 1, 1); } x.fillStyle = '#a8784a'; x.fillRect(a - 2, by - 11, 5, 2); x.fillStyle = '#c99a62'; x.fillRect(a - 2, by - 11, 2, 1); onibi(x, a, by - 2, lit ? [fc[1], '#ffffff'] : fc); };
        parts.push({ t: 'fn', u0: .35, v0: .35, u1: .65, v1: .65, z0: 0, z1: 14, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2]; jar(x, a, b2 - 1, false); }, glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 6, 11, fc[2], .5); jar(x, at[0], at[1] - 1, true); } });
        L(.5, .5, 5, 'paper'); break;
      }
      case 'halloween8': FN(.5, .5, 0, 18, (x, a, b2) => { const by = b2 - 1, blk = C.a !== '三花', bd = blk ? '#3d4246' : '#f6f0e4', bs = blk ? '#30353a' : '#ddd2bc';   // 貓又玩偶：坐著的貓，兩條尾巴從後面翹起來（從根部分開、一條往上一條往後）；黑貓（外框淺一點，在深色牆前才看得到）／三花（白底、橘和黑的斑）；黃綠眼睛、粉鼻
        bufO(x, a, by, put => {
          const tA = [[7, -2], [8, -2], [9, -2], [10, -3], [11, -3], [11, -4], [12, -4], [12, -5], [13, -5], [13, -6], [14, -6], [13, -7]], tB = [[6, -2], [6, -3], [7, -3], [6, -4], [7, -4], [6, -5], [7, -5], [6, -6], [7, -6], [6, -7], [7, -7], [5, -8], [6, -8], [5, -9]];   // 第三版：兩條分得更開、各自往上翹（一條往右上、一條往正上偏左），中間空兩顆   // 第二版（審稿：看不出兩條尾巴）：從根部分成兩條、各兩顆寬，一條往右上彎、一條往右後彎，尾端往內勾，中間留空
          tA.forEach(([u, v]) => put(u, v, blk ? bd : '#e0903a')); tB.forEach(([u, v], k) => put(u, v, blk ? bs : (k % 4 < 2 ? '#3d4246' : '#f6f0e4')));
          for (let y = -7; y <= -1; y++) { const hw = y < -5 ? 3 : y < -2 ? 4 : 5; for (let xx = -hw; xx <= hw; xx++) put(xx, y, xx > hw - 2 ? bs : bd); }
          for (let y = -13; y <= -8; y++) { const hw = y === -13 ? 3 : 4; for (let xx = -hw; xx <= hw; xx++) put(xx, y, bd); }
          [[-4, -14], [-3, -14], [-4, -15], [4, -14], [3, -14], [4, -15]].forEach(([u, v]) => put(u, v, bd)); put(-3, -14, '#e8a0a8'); put(3, -14, '#e8a0a8');
          if (!blk) { [[-4, -13], [-3, -13], [-4, -12], [-3, -12], [-2, -13], [-4, -14], [-4, -15], [3, -4], [4, -4], [3, -5]].forEach(([u, v]) => put(u, v, '#e0903a')); [[3, -13], [4, -13], [4, -12], [-4, -3], [-3, -3], [-4, -2]].forEach(([u, v]) => put(u, v, '#3d4246')); }
          put(-2, -11, '#c8d860'); put(2, -11, '#c8d860'); put(-2, -10, '#30353a'); put(2, -10, '#30353a'); put(0, -9, '#f0a0a8');
          put(-2, -1, blk ? '#5a6066' : '#ffffff'); put(2, -1, blk ? '#5a6066' : '#ffffff');
        }, blk ? '#9a9ea6' : '#b0a490'); }); break;
      case 'halloween9': FN(.5, .5, 0, 20, (x, a, b2) => { const by = b2 - 1;   // 河童玩偶（第二版，審稿：頭上像戴水手帽）：綠色河童坐著，頭頂一個淺藍白的橢圓盤子、四周一圈深綠鋸齒短髮，黃色尖鳥嘴，米黃肚子，兩側露出一點龜殼邊，抱一根小黃瓜
        bufO(x, a, by, put => {
          for (let y = -6; y <= -3; y++) put(5, y, '#7a6a34');   // 第三版：龜殼只在背後（右邊）露一點
          for (let y = -7; y <= -1; y++) { const hw = y < -5 ? 3 : 4; for (let xx = -hw; xx <= hw; xx++) put(xx, y, Math.abs(xx) <= 2 && y > -6 ? '#ecd870' : xx > hw - 2 ? '#5e8a46' : '#7aa85a'); }
          for (let y = -14; y <= -8; y++) { const hw = y < -12 ? 3 : 4; for (let xx = -hw; xx <= hw; xx++) put(xx, y, xx > 2 ? '#5e8a46' : xx + y < -13 ? '#a0c878' : '#7aa85a'); }
          for (let xx = -4; xx <= 4; xx++) put(xx, -14, '#2f5228'); [-4, -2, 2, 4].forEach(xx => put(xx, -13, '#2f5228')); [-4, -3, 3, 4].forEach(xx => put(xx, -15, '#2f5228'));
          for (let xx = -2; xx <= 2; xx++) { put(xx, -15, '#dcecf2'); put(xx, -16, '#f8fcff'); put(xx, -17, '#2f5228'); } put(-3, -16, '#2f5228'); put(3, -16, '#2f5228');   // 盤子亮一階、描一圈深綠
          put(-2, -11, '#30353a'); put(2, -11, '#30353a'); for (let xx = -2; xx <= 2; xx++) put(xx, -10, '#e8c35a'); put(-1, -9, '#d8a83a'); put(0, -9, '#d8a83a'); put(1, -9, '#d8a83a'); put(0, -8, '#c89a30');
          [[-4, -6], [-3, -5], [-2, -4], [-1, -3], [0, -2], [1, -1]].forEach(([u, v], k) => { put(u, v, '#3f6a33'); put(u + 1, v, k % 2 ? '#8ab86a' : '#3f6a33'); });
          put(-3, -1, '#5e8a46'); put(3, -1, '#5e8a46');
        }, '#4a6a3a'); }); break;
      case 'halloween10': {   // 魔女帽衣架：深色木頭衣架（十字底座、一根柱子、兩支掛勾），頂上掛一頂紫色魔女帽（寬帽簷、尖頂往後彎、橘色帽帶和金扣），旁邊靠一支掃帚（稻草掃頭、紅繩綁）
        B(.3, .46, .7, .54, 0, .8, '#4a3020', { grain: false }); B(.46, .3, .54, .7, 0, .8, '#4a3020', { grain: false }); const pl = B(.46, .46, .54, .54, .8, 24, '#5e3c22', { grain: false }); D(pl, '+v', .46, .54, .8, 24, '#7a5032');
        B(.36, .48, .46, .52, 19, 19.6, '#5e3c22', { grain: false }); B(.54, .48, .64, .52, 17, 17.6, '#5e3c22', { grain: false });
        FN(.5, .5, 24, 14, (x, a, b2) => { const by = b2;   // 帽子
          ell(x, a, by, 7, 1.8, '#5a4e6e'); for (let xx = -6; xx <= 6; xx++) { x.fillStyle = '#8a7aa0'; if (xx < 0) x.fillRect(a + xx, by - 2, 1, 1); }
          for (let y = 1; y <= 10; y++) { const hw = Math.max(0, Math.round(3.6 - y * .36)), ox = y > 7 ? y - 7 : 0; for (let xx = -hw; xx <= hw; xx++) { x.fillStyle = xx < 0 ? '#6a5e80' : '#4a3f5e'; x.fillRect(a + xx + ox, by - 1 - y, 1, 1); } }
          x.fillStyle = '#e07a2a'; x.fillRect(a - 3, by - 3, 7, 1); x.fillStyle = '#e8c35a'; x.fillRect(a, by - 3, 1, 1); });
        FN(.82, .5, 0, 24, (x, a, b2) => { line(x, a + 2, b2 - 4, a - 5, b2 - 24, '#8a5a36'); for (let y = 0; y < 6; y++) { const hw = 1 + Math.round(y * .5); for (let xx = -hw; xx <= hw; xx++) { x.fillStyle = (xx + y) % 2 ? '#c9a54e' : '#e0c470'; x.fillRect(a + 3 + xx, b2 - 6 + y, 1, 1); } } x.fillStyle = '#c8432f'; x.fillRect(a + 2, b2 - 6, 3, 1); });
        break;
      }
      case 'halloween13': {   // 南瓜田大地毯（地板層）：紫（墨綠）底、細細的橘色框；一片南瓜田——幾顆大小不一的南瓜（都沒刻臉）、彎彎的綠藤和葉子，零星幾顆小星
        const base = C.a === '墨綠' ? '#3f5a4a' : '#4a3f5e', r = B(0, 0, W, H, 0, .8, base, { flat: true });
        [[.06, .11, '#d08a4a'], [.16, .19, sh(base, .18)]].forEach(([a0, a1, cc]) => { T(r, a0, a0, W - a0, a1, cc); T(r, a0, H - a1, W - a0, H - a0, cc); T(r, a0, a0, a1, H - a0, cc); T(r, W - a1, a0, W - a0, H - a0, cc); });
        [[1.1, .9, 4, 3], [2.4, 1.2, 3, 2], [1.7, 1.9, 5, 3], [3.1, 2.1, 3, 2], [.8, 2.2, 3, 2]].forEach(([u, v, rx, ry]) => FN(u, v, .8, 1, (x, a, b2) => { for (let t = 0; t < 9; t++) { x.fillStyle = '#6a8a3a'; x.fillRect(a + rx + 1 + t, b2 - 1 + Math.round(Math.sin(t * .8) * 1.2), 1, 1); } x.fillStyle = '#7aa04a'; x.fillRect(a + rx + 5, b2 - 3, 2, 1); x.fillRect(a + rx + 6, b2 - 4, 1, 1); pump(x, a, b2 + 1, rx, ry, HWP.o, false, false); }));
        [[.5, .5], [3.4, .6], [2.9, 1.5], [.5, 1.5]].forEach(([u, v]) => FN(u, v, .8, 1, (x, a, b2) => star3(x, a, b2 - 1, '#fff6cc', '#e8c35a')));
        break;
      }
      case 'halloween14': {   // 蛛網地墊（地板層）：灰（紫）底，一張圓圓的淺色蜘蛛網（三圈、八條放射線，畫面上固定），正中一隻圓滾滾的小蜘蛛（兩顆白眼睛，不嚇人）
        const base = C.a === '紫' ? '#6a5a7e' : '#8a8478', r = B(0, 0, W, H, 0, .6, base, { flat: true }); T(r, .06, .06, W - .06, .1, sh(base, .25)); T(r, .06, H - .1, W - .06, H - .06, sh(base, .25)); T(r, .06, .06, .1, H - .06, sh(base, .25)); T(r, W - .1, .06, W - .06, H - .06, sh(base, .25));
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: .6, z1: .7, u: W / 2, v: H / 2, z: .6, draw: (x, a, b2, n2, P) => { const wc = '#f6f2ea', Q = (u, v) => P(W / 2 + (u - W / 2), H / 2 + (v - H / 2), .6), m = 0.82;   // 第二版（審稿：網線畫出地墊外面）：裁在地墊裡（離邊一點），8 條放射線拉到四角和四邊中點，3 圈順著地墊斜度的環
          const cxy = Q(W / 2, H / 2), tgt = [[0, 0], [W / 2, 0], [W, 0], [W, H / 2], [W, H], [W / 2, H], [0, H], [0, H / 2]].map(([u, v]) => [W / 2 + (u - W / 2) * m, H / 2 + (v - H / 2) * m]);   // 第三版（審稿：像乾裂泥地）：8 條連續放射線、3 圈小菱形環（每段中間往內凹一顆），沒有零碎短線
          tgt.forEach(([u, v]) => { const p = Q(u, v); line(x, Math.round(cxy[0]), Math.round(cxy[1]), Math.round(p[0]), Math.round(p[1]), wc); });
          [.22, .42, .62].forEach(k => { for (let i = 0; i < 8; i++) { const [u0, v0] = tgt[i], [u1, v1] = tgt[(i + 1) % 8], f = k / m, p0 = Q(W / 2 + (u0 - W / 2) * f, H / 2 + (v0 - H / 2) * f), p1 = Q(W / 2 + (u1 - W / 2) * f, H / 2 + (v1 - H / 2) * f), mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, dl = Math.hypot(mx - cxy[0], my - cxy[1]) || 1, q = [mx - (mx - cxy[0]) / dl, my - (my - cxy[1]) / dl];
            line(x, Math.round(p0[0]), Math.round(p0[1]), Math.round(q[0]), Math.round(q[1]), wc); line(x, Math.round(q[0]), Math.round(q[1]), Math.round(p1[0]), Math.round(p1[1]), wc); } });
          const a2 = Math.round(cxy[0]), cy = Math.round(cxy[1]); x.fillStyle = '#30353a'; x.fillRect(a2 - 1, cy - 1, 4, 3); x.fillRect(a2, cy - 2, 2, 1); [[-2, -1], [-2, 1], [3, -1], [3, 1]].forEach(([u, v]) => x.fillRect(a2 + u, cy + v, 1, 1)); x.fillStyle = '#ffffff'; x.fillRect(a2, cy - 1, 1, 1); x.fillRect(a2 + 2, cy - 1, 1, 1); } });
        break;
      }
      case 'halloween15': {   // 魔女大鍋：三隻短腳的黑色圓肚大鍋（左邊亮邊、上緣一圈淺灰邊，深色地板上才看得到），鍋裡綠色湯咕嘟冒泡、插一支木杓；晚上湯發綠光
        let at = null; const soup = (x, a, by, lit) => { ell(x, a, by - 11, 6, 1.8, lit ? '#b8f0a0' : '#7ac860'); [[-3, -12, 1], [2, -11, 0], [0, -13, 1], [4, -12, 0]].forEach(([u, v, k]) => { x.fillStyle = lit ? '#eaffda' : '#c8f0b0'; x.fillRect(a + u, by + v, k + 1, 1); }); [[-1, -15], [1, -17], [3, -15]].forEach(([u, v]) => { x.fillStyle = lit ? '#d8ffc8' : '#a8e090'; x.fillRect(a + u, by + v, 1, 1); }); };
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 0, z1: 18, u: .5, v: .5, z: 0, draw: (x, a, b2) => { const by = b2 - 1; at = [a, by];
          [[-5, 0], [5, 0], [0, 1]].forEach(([u, v]) => { x.fillStyle = '#30353a'; x.fillRect(a + u, by - 2 + v, 1, 3); });
          for (let y = -11; y <= -2; y++) for (let xx = -7; xx <= 7; xx++) { const e = (xx / 7.4) ** 2 + ((y + 6) / 5.4) ** 2; if (e > 1) continue; x.fillStyle = xx < -5 && y < -4 ? '#7a8086' : e > .7 && xx > 0 ? '#24282c' : xx < -2 && y < -5 ? '#4a5056' : '#30353a'; x.fillRect(a + xx, by + y, 1, 1); }
          ell(x, a, by - 11, 7, 2.2, '#8a9096'); soup(x, a, by, false); line(x, a + 3, by - 11, a + 7, by - 19, '#b07f50'); x.fillStyle = '#8a5a36'; x.fillRect(a + 7, by - 20, 1, 1); },
          glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 12, 14, '150,240,120', .4); soup(x, at[0], at[1], true); } });
        L(.5, .5, 8, 'warm'); break;
      }
      case 'halloween16': {   // 石燈籠：日本庭院的石燈籠——寬底座、細柱子、中台、火袋（中間一個小窗）、往上翹的笠、頂上一顆寶珠；灰石、零星青苔；晚上窗裡點一盞淡青的狐火
        let at = null; const S = ['#c3bcae', '#a8a096', '#7e776d'];
        const toro = (x, a, by, lit) => bufO(x, a, by, put => {
          const row = (y, hw, moss) => { for (let xx = -hw; xx <= hw; xx++) put(xx, y, xx < -hw * .4 ? S[0] : xx > hw * .5 ? S[2] : (moss && hash(xx + 9, y + 30) > .8) ? '#7a8a5a' : S[1]); };
          for (let y = -3; y <= -1; y++) row(y, 5, 1); for (let y = -10; y <= -4; y++) row(y, 1); row(-11, 4); row(-12, 5, 1);
          for (let y = -18; y <= -13; y++) row(y, 4); for (let y = -17; y <= -14; y++) for (let xx = -1; xx <= 1; xx++) put(xx, y, lit ? (y > -16 ? '#cff4f8' : '#8ad8e8') : '#3a3632');
          row(-19, 6); row(-20, 5, 1); row(-21, 3); put(-7, -20, S[0]); put(7, -20, S[2]); put(-7, -21, S[0]); put(7, -21, S[2]);
          row(-22, 1); row(-23, 1); put(0, -24, S[0]);
        }, '#5e5850');
        parts.push({ t: 'fn', u0: .25, v0: .25, u1: .75, v1: .75, z0: 0, z1: 26, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2 - 1]; toro(x, a, b2 - 1, false); }, glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 15, 10, '150,220,240', .45); toro(x, at[0], at[1], true); } });
        L(.5, .5, 14, 'paper'); break;
      }
      case 'halloween17': { const pd = B(.28, .3, .72, .74, 0, 3, '#a8a096', { grain: false }); D(pd, '+v', .28, .72, 2.4, 3, '#c3bcae'); FN(.5, .52, 3, 20, (x, a, b2) => inariFox(x, a, b2 - 1)); break; }   // 稻荷狐狸像：小石座上一隻白狐狸坐著（紅圍兜、尖耳朵、大尾巴捲上來）
      case 'halloween18': FN(.5, .5, 0, 16, (x, a, b2) => { x.fillStyle = 'rgba(40,28,18,.18)'; x.fillRect(a - 6, b2 - 1, 13, 1); ghostP(x, a, b2 - 1); }); break;   // 小幽靈抱枕：披著白床單的小幽靈（兩隻小手、兩顆直直的小黑眼、粉紅臉頰）
      case 'halloween19': {   // 萬聖點心桌（直放橫放）：四腳長桌（黑／原木，上緣一條亮邊）、中間鋪一條橘色桌旗；桌上一個南瓜派、一碗糖果、一顆小南瓜、兩根小蠟燭（晚上亮）
        const c = C.a === '原木' ? '#b07f50' : '#3d4246'; legs(.1, .12, W - .1, H - .12, 9, sh(c, -.15), .1); const tb = B(.05, .08, W - .05, H - .08, 9, 10.2, c, { grain: C.a === '原木' }); ['+v', '+u'].forEach(fc => D(tb, fc, fc === '+v' ? .05 : .08, fc === '+v' ? W - .05 : H - .08, 9.8, 10.2, sh(c, .35)));
        T(tb, .05, .38, W - .05, .62, '#d07a3a'); T(tb, .05, .4, W - .05, .42, '#e8c35a'); T(tb, .05, .58, W - .05, .6, '#e8c35a');
        const cd = []; parts.push({ t: 'fn', u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: 10.2, z1: 18, u: W / 2, v: H / 2, z: 10.2, draw: (x, a, b2, n2, P) => { cd.length = 0;
          const [pa, pb] = P(.5, .5, 10.2); ell(x, Math.round(pa), Math.round(pb) - 1, 4, 1.8, '#c9a072'); ell(x, Math.round(pa), Math.round(pb) - 1.4, 3, 1.2, '#d8842e'); x.fillStyle = '#f6f0e4'; x.fillRect(Math.round(pa) - 1, Math.round(pb) - 3, 1, 1);
          const [ba, bb] = P(1.05, .5, 10.2); ell(x, Math.round(ba), Math.round(bb) - 2, 3.4, 1.4, '#f3efe6', 2); [[-2, -3, '#e88aa8'], [0, -4, '#7ac8c0'], [1, -3, '#f2d080'], [-1, -4, '#a088c8']].forEach(([u, v, cc]) => { x.fillStyle = cc; x.fillRect(Math.round(ba) + u, Math.round(bb) + v, 1, 1); });
          const [qa, qb] = P(1.55, .5, 10.2); pump(x, Math.round(qa), Math.round(qb), 3, 2, HWP.o, false, false);
          [[.2, .3], [1.3, .75]].forEach(([u, v]) => { const [ca, cb] = P(u, v, 10.2); const X0 = Math.round(ca), Y0 = Math.round(cb); x.fillStyle = '#f6f0e4'; x.fillRect(X0, Y0 - 4, 1, 4); x.fillStyle = '#c9a072'; x.fillRect(X0 - 1, Y0, 3, 1); x.fillStyle = '#f8a040'; x.fillRect(X0, Y0 - 5, 1, 1); cd.push([X0, Y0 - 5]); }); },
          glow: x => cd.forEach(([cx, cy]) => { hwGlow(x, cx + .5, cy, 6, '255,200,120', .5); litDot(x, cx, cy, '#ffd080'); }) });
        L(W / 2, H / 2, 14, 'warm'); break;
      }
      case 'halloween20': FN(.5, .5, 0, 20, (x, a, b2) => { x.fillStyle = 'rgba(40,28,18,.18)'; x.fillRect(a - 4, b2 - 1, 9, 1); zashiki(x, a, b2 - 1); }); break;   // 座敷童子人偶：黑色妹妹頭、紅底小花和服、黃腰帶、白足袋的小孩
      case 'halloween21': {   // 百物語燭台（第三版，三位審稿：像巧克力蛋糕、營火）：扁平的黑漆長方形托盤（只有兩顆厚、上緣亮一階），上面照斜度排 3 × 3 根白蠟燭，每根下面一個小金燭台（兩顆寬的底座、一顆細桿）、頂上一顆橘一顆黃的火；有一根吹熄、往上一縷淡灰煙；旁邊一本紅皮小書；晚上燭火亮
        const fl = []; parts.push({ t: 'fn', u0: .05, v0: .05, u1: .85, v1: .85, z0: 0, z1: 14, u: .45, v: .45, z: 0, draw: (x, a, b2, n2, P) => { fl.length = 0;
          const u0 = .06, u1 = .84, v0 = .06, v1 = .84; poly(x, [P(u0, v1, 0), P(u1, v1, 0), P(u1, v1, 2), P(u0, v1, 2)], '#1e1c1c'); poly(x, [P(u1, v0, 0), P(u1, v1, 0), P(u1, v1, 2), P(u1, v0, 2)], '#151414'); poly(x, [P(u0, v0, 2), P(u1, v0, 2), P(u1, v1, 2), P(u0, v1, 2)], '#3a3636');
          [[P(u0, v1, 2), P(u1, v1, 2)], [P(u1, v1, 2), P(u1, v0, 2)]].forEach(([p, q]) => line(x, Math.round(p[0]), Math.round(p[1]), Math.round(q[0]), Math.round(q[1]), '#4e4848'));
          const [c0, c1] = P(.45, .45, 2), A0 = Math.round(c0), B0 = Math.round(c1), HT = [3, 2, 3, 3, 3, 2, 2, 3, 3];
          const pts = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) pts.push([A0 + (i - j) * 4, B0 + (i + j) * 2, (j + 1) * 3 + i + 1]); pts.sort((p, q) => p[1] - q[1]);
          pts.forEach(([X0, Y0, k]) => { x.fillStyle = '#c9a24a'; x.fillRect(X0 - 1, Y0, 2, 1); x.fillStyle = '#e8c35a'; x.fillRect(X0 - 1, Y0, 1, 1); x.fillStyle = '#b08a3a'; x.fillRect(X0, Y0 - 1, 1, 1);
            const h = HT[k]; x.fillStyle = '#ece2c8'; x.fillRect(X0, Y0 - 1 - h, 1, h);
            if (k === 2) { x.fillStyle = 'rgba(214,214,218,.85)'; x.fillRect(X0, Y0 - 2 - h, 1, 1); x.fillRect(X0 + 1, Y0 - 3 - h, 1, 1); x.fillRect(X0 + 1, Y0 - 4 - h, 1, 1); }
            else { x.fillStyle = '#f08a2c'; x.fillRect(X0, Y0 - 2 - h, 1, 1); x.fillStyle = '#ffe07a'; x.fillRect(X0, Y0 - 3 - h, 1, 1); fl.push([X0, Y0 - 2 - h]); } }); },
          glow: x => { if (fl.length) { const [fx, fy] = fl[4]; hwGlow(x, fx + .5, fy, 14, '255,190,110', .4); } fl.forEach(([fx, fy]) => litDot(x, fx, fy, '#ffd080')); } });
        FN(.93, .62, 0, 3, (x, a, b2) => sprTL(x, a - 2, b2 - 3, ['cCCC.', 'ccccC', 'pppcc', '.pppc'], { C: '#c85a4a', c: '#a83a32', p: '#efe6d2' }));   // 旁邊一本紅皮小書
        L(.45, .45, 8, 'warm'); break;
      }
      // ===== 2026-12-03 聖誕系列 =====
      case 'xmas1': {   // 大聖誕樹：紅色樹裙（白邊的圓布）、短樹幹、四層樹、彩球、緞帶、燈（晚上亮）、頂上一顆星；樹下三個禮物
        const wh = C.a === '白', pal = wh ? TREE_PAL.白 : TREE_PAL.綠, orn = wh ? ['#d4a83c', '#e8c35a', '#f6e3a0', '#c9982f'] : ['#c8432f', '#d4a83c', '#f3efe6', '#e8c35a'], lc = C.b === '彩燈' ? XL : XLW, out = [];
        parts.push({ t: 'disc', u0: .2, v0: .2, u1: 1.8, v1: 1.8, z0: 0, z1: .6, col: wh ? '#c9982f' : '#b33a2f' });   // 第二版（審稿：底座像紅色高腳杯）：扁圓樹裙
        B(.9, .9, 1.1, 1.1, .6, 4, '#6e4528', { grain: false });
        let at = null; parts.push({ t: 'fn', u0: .45, v0: .45, u1: 1.55, v1: 1.55, z0: 4, z1: 44, u: 1, v: 1, z: 4, draw: (x, a, b2) => { at = [a, b2]; out.length = 0; xtree(x, a, b2, 36, 15, pal, orn, lc, out); }, glow: x => { if (wh && at) { x.save(); x.globalAlpha = .4; xtree(x, at[0], at[1], 36, 15, pal, orn, lc, null); x.restore(); } out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)); } });   // 白樹晚上再疊一層原色（第三版：變灰紫）
        [[.3, 1.3, .65, 1.65, .6, 4, '#45557a', '#e8c35a'], [1.38, 1.4, 1.72, 1.74, .6, 3.4, '#5e8a46', '#f3efe6'], [1.45, .35, 1.75, .65, .6, 3, '#d4a83c', '#b33a2f']].forEach(([u0, v0, u1, v1, z0, z1, c1, c2]) => { const g = B(u0, v0, u1, v1, z0, z1, c1); D(g, '+v', (u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, z0, z1, c2); D(g, '+u', (v0 + v1) / 2 - .03, (v0 + v1) / 2 + .03, z0, z1, c2); T(g, (u0 + u1) / 2 - .03, v0, (u0 + u1) / 2 + .03, v1, c2); });
        L(1, 1, 18, 'paper'); break;
      }
      case 'xmas2': {   // 桌上小聖誕樹：小圓木桌、桌面上一個紅盆、小樹（燈、小彩球）、頂上一顆星
        const wh = C.a === '白', out = [];
        legs(.25, .25, .75, .75, 8, sh('#9a6a40', -.15), .08); B(.15, .15, .85, .85, 8, 9.5, '#b07f50');
        pot(.5, .5, .14, 3, '#b33a2f', false, 9.5);
        parts.push({ t: 'fn', u0: .45, v0: .45, u1: .55, v1: .55, z0: 12.5, z1: 32, u: .5, v: .5, z: 12.5, draw: (x, a, b2) => { out.length = 0; xtree(x, a, b2, 14, 6.5, wh ? TREE_PAL.白 : TREE_PAL.綠, ['#c8432f', '#d4a83c', '#f3efe6', '#e8c35a'], XLW, out); }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) });
        break;
      }
      case 'xmas3': {   // 壁爐（貼牆）：磚（石）砌的爐身、爐口前一塊石板、拱形爐口、木柴和爐火（晚上亮）、木頭壁爐架（約 1.1 公尺）、架上蠟燭和松枝；三隻聖誕襪沿著架子前緣排開、避開爐口（紅、綠、米白交錯）
        const st = C.a === '白石' ? '#e6e0d4' : '#a65a40', mo = C.a === '白石' ? '#c9c1b3' : '#cdbfae', wd = '#8a5a36', out = [], TOP = 17;
        const hearth = B(.05, .05, W - .05, .98, 0, .8, C.a === '白石' ? '#c9c1b3' : '#8e8a84', { grain: false }); T(hearth, .1, .62, W - .1, .66, sh(C.a === '白石' ? '#c9c1b3' : '#8e8a84', -.15));
        const b = B(.12, .05, W - .12, .62, .8, TOP, st, { grain: false });
        for (let z = 3.3; z < TOP; z += 3.2) D(b, '+v', .12, W - .12, z, z + .55, mo);
        for (let z = 3.3; z < TOP; z += 3.2) D(b, '+u', .05, .62, z, z + .55, mo);
        D(b, '+v', .5, W - .5, .8, 11.5, sh(st, -.25)); D(b, '+v', .55, W - .55, .8, 10.6, '#30353a');
        D(b, '+v', .62, W - .62, 1, 2.4, '#6e4528'); D(b, '+v', .7, W - .75, 2.2, 3.4, '#5e3c22');
        DGW(b, '+v', .72, W - .72, 3.2, 6, '#f08a2c'); DGW(b, '+v', .82, W - .82, 5, 8.4, '#f6c04a'); DGW(b, '+v', .92, W - .92, 7, 9.6, '#ffe9a0');
        const sh2 = B(0, 0, W, .74, TOP, TOP + 2, wd); D(sh2, '+v', 0, W, TOP, TOP + .7, sh(wd, -.25));
        B(.25, .15, W - .25, .45, TOP + 2, TOP + 3.2, '#4f7a3e'); [.5, .85, 1.2, 1.5].forEach((u, i) => B(u, .22, u + .08, .38, TOP + 3, TOP + 4, i % 2 ? '#d4a83c' : '#c8432f'));
        [.3, W - .4].forEach(u => { B(u, .3, u + .1, .4, TOP + 2, TOP + 7, '#f6f3ec'); FN(u + .05, .35, TOP + 7, 4, (x, a, b2) => flame(x, a, b2, out)); });
        parts.push({ t: 'fn', u0: .9, v0: .3, u1: 1.1, v1: .4, z0: TOP + 2, z1: TOP + 7, u: 1, v: .35, z: TOP + 2, draw: () => { }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) });
        [[.16, '#c8432f', 12.4], [.88, '#4f8a4a', 13.2], [1.6, '#efe6d2', 12.4]].forEach(([u, cc, z0]) => { B(u, .74, u + .18, .8, z0, TOP - 1.4, cc); B(u, .74, u + .27, .8, z0, z0 + 1.8, cc); B(u - .02, .73, u + .2, .81, TOP - 1.6, TOP, cc === '#efe6d2' ? '#c8432f' : '#f6f3ec'); });
        L(1, .7, 5.5, 'warm'); break;
      }
      case 'xmas4': {   // 雪橇與麋鹿（四個方向）：左邊一隻麋鹿（身體、四隻腳、脖子、頭、角、白尾巴、馬具和鈴鐺），右邊一台雪橇（金色雪橇板、前面捲起來、高椅背、絨布座墊、一袋禮物）
        const body = C.a === '金' ? '#d4a83c' : '#b33a2f', trim = C.a === '金' ? '#b33a2f' : '#d4a83c', fur = '#8a5a36';
        [[.32, .62], [.32, 1.22], [.98, .62], [.98, 1.22]].forEach(([u, v]) => { B(u, v, u + .12, v + .12, 0, 10, sh(fur, -.15), { grain: false }); B(u, v, u + .12, v + .12, 0, 1, '#3d4246', { grain: false }); });   // 第二版：站高一點、肚子淺色、背上一條亮邊
        const rb = B(.25, .55, 1.15, 1.4, 10, 16.5, fur, { grain: false }); D(rb, '+v', .3, 1.1, 10, 11.6, '#e2cba6'); D(rb, '+u', .6, 1.35, 10, 11.6, '#e2cba6'); T(rb, .25, .55, 1.15, .68, sh(fur, .25));
        B(1.1, .85, 1.22, 1.1, 14.5, 16.5, '#f3efe6');
        B(.12, .78, .42, 1.17, 15.5, 21, fur, { grain: false }); const hd = B(.02, .8, .36, 1.15, 20, 24, sh(fur, .05), { grain: false }); B(0, .85, .12, 1.1, 20.2, 22.4, '#e2cba6'); D(hd, '+v', .18, .24, 22, 23, '#30353a'); B(.02, .9, .07, 1.05, 20.6, 21.6, '#3d4246');
        B(.24, .8, .3, .86, 23.5, 25.5, sh(fur, -.1)); B(.24, 1.09, .3, 1.15, 23.5, 25.5, sh(fur, -.1));
        FN(.2, .98, 24, 7, (x, a, b2) => antlers(x, a, b2));
        const hn = B(.2, .76, .45, 1.19, 17.4, 18.2, trim, { grain: false }); B(.32, 1.19, .4, 1.25, 16.2, 17.4, '#e8c35a');   // 第三版：挽具細一點（原本像金圍巾）
        B(.4, .6, 1.0, .63, 14.8, 15.4, trim, { grain: false }); B(.4, 1.32, 1.0, 1.35, 14.8, 15.4, trim, { grain: false });
        [[1.5, .4], [1.5, 1.5]].forEach(([u, v]) => { B(u, v, 2.95, v + .1, 0, 1.2, '#d4a83c', { grain: false }); B(1.42, v, 1.5, v + .1, 1, 4.5, '#d4a83c', { grain: false }); B(1.36, v, 1.44, v + .1, 4.5, 7, '#d4a83c', { grain: false }); B(1.42, v, 1.52, v + .1, 6.4, 7.4, '#d4a83c', { grain: false }); [1.8, 2.5].forEach(u2 => B(u2, v, u2 + .08, v + .1, 1.2, 3, '#c9982f', { grain: false })); });
        const sb = B(1.6, .35, 2.85, 1.65, 3, 9, body, { grain: false }); D(sb, '+v', 1.6, 2.85, 7.6, 8.6, trim); D(sb, '+u', .35, 1.65, 7.6, 8.6, trim); D(sb, '+v', 1.6, 2.85, 3, 3.8, sh(body, -.3));
        const fr = B(1.52, .4, 1.72, 1.6, 6, 11, body, { grain: false }); D(fr, '+v', 1.52, 1.72, 10, 11, trim); B(1.48, .42, 1.6, 1.58, 10.5, 12, trim, { grain: false });
        const bk = B(2.55, .35, 2.85, 1.65, 9, 14.5, body, { grain: false }); D(bk, '+v', 2.55, 2.85, 13.5, 14.5, trim); B(2.52, .32, 2.88, 1.68, 14.5, 15.5, trim, { grain: false });   // 第二版：椅背低一點（審稿：像紅沙發）
        B(1.95, .42, 2.55, 1.58, 9, 10.5, '#7a1f1a');
        FN(2.25, .95, 10.5, 9, (x, a, b2) => { for (let yy = 0; yy < 8; yy++) for (let xx = -4; xx <= 4; xx++) { const w = 4.2 - Math.abs(yy - 3.5) * .35 - (yy > 6 ? 1.5 : 0); if (Math.abs(xx) > w) continue; x.fillStyle = xx < -1 ? '#d9c2a0' : xx > 2 ? '#a8865e' : '#c4a47a'; x.fillRect(a + xx, b2 - 1 - yy, 1, 1); }
          x.fillStyle = '#8a6a48'; x.fillRect(a - 2, b2 - 8, 5, 1); x.fillStyle = '#b33a2f'; x.fillRect(a - 1, b2 - 10, 2, 2); x.fillStyle = '#5e8a46'; x.fillRect(a + 1, b2 - 11, 2, 3); x.fillStyle = '#e8c35a'; x.fillRect(a + 1, b2 - 10, 2, 1); });
        FN(1.3, .98, 13, 1, (x, a, b2, n2, P) => { x.fillStyle = trim; [[.4, .78, 18, 1.55, .5, 11], [.4, 1.17, 18, 1.55, 1.5, 11]].forEach(([u0, v0, z0, u1, v1, z1]) => { const p0 = P(u0, v0, z0), p1 = P(u1, v1, z1); for (let t = 0; t <= 1; t += .03) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * t), Math.round(p0[1] + (p1[1] - p0[1]) * t + Math.sin(t * Math.PI) * 2), 1, 1); }); });
        break;
      }
      case 'xmas5': {   // 禮物堆：大小不一的四個盒子疊在一起，十字緞帶、頂上蝴蝶結
        const P0 = { 紅綠: [['#b33a2f', '#e8c35a'], ['#5e8a46', '#f3efe6'], ['#f3efe6', '#b33a2f'], ['#4f7a3e', '#d4a83c']], 金銀: [['#d4a83c', '#b33a2f'], ['#c3c8c9', '#45557a'], ['#f3efe6', '#d4a83c'], ['#a77f25', '#f3efe6']], 粉藍: [['#e3a3b1', '#ffffff'], ['#9cc0dc', '#f3efe6'], ['#f6efe2', '#e3a3b1'], ['#a99cc9', '#ffffff']] }[C.a] || [];
        [[.1, .45, .55, .9, 0, 6], [.5, .5, .9, .9, 0, 4], [.4, .1, .82, .45, 0, 5], [.2, .5, .5, .8, 6, 9.5]].forEach(([u0, v0, u1, v1, z0, z1], i) => { const [c1, c2] = P0[i], g = B(u0, v0, u1, v1, z0, z1, c1), m = (u0 + u1) / 2, n = (v0 + v1) / 2;
          D(g, '+v', m - .03, m + .03, z0, z1, c2); D(g, '+u', n - .03, n + .03, z0, z1, c2); T(g, m - .03, v0, m + .03, v1, c2); T(g, u0, n - .03, u1, n + .03, c2); FN(m, n, z1, 3, (x, a, b2) => bow(x, a, b2, c2)); });
        break;
      }
      case 'xmas6': { const sc = C.a === '綠圍巾' ? '#5e8a46' : '#c8432f'; let at = null; parts.push({ t: 'fn', u0: .45, v0: .45, u1: .55, v1: .55, z0: 0, z1: 24, u: .5, v: .5, z: 0, draw: (x, a, b2) => { at = [a, b2]; snowman(x, a, b2, sc); }, glow: x => { if (!at) return; x.save(); x.globalAlpha = .45; snowman(x, at[0], at[1], sc); x.restore(); } }); break; }   // 雪人玩偶（晚上再疊一層原色，雪人才不會變灰藍：妹妹）
      case 'xmas7': {   // 薑餅屋（第二版，審稿：像凳子上的杯子蛋糕）：直接放在地上的大蛋糕盤上；一棟薑餅小屋：尖屋頂（深咖啡、白糖霜屋脊和鋸齒屋簷、糖果）、正面一扇門兩扇窗、側面山牆一扇圓窗
        const pl = B(.02, .02, .98, .98, 0, .8, '#fbf9f4', { grain: false }); D(pl, '+v', .02, .98, 0, .8, '#d8d0c2'); D(pl, '+u', .02, .98, 0, .8, '#cfc6b6');
        const hs = B(.2, .26, .8, .74, .8, 8.5, '#b5784a', { grain: false });
        D(hs, '+v', .42, .58, .8, 5.4, '#7a4a2a'); D(hs, '+v', .44, .56, 4.6, 5.4, '#e8473c'); D(hs, '+v', .25, .37, 3.6, 6.2, '#f6e3a0'); D(hs, '+v', .63, .75, 3.6, 6.2, '#f6e3a0'); D(hs, '+v', .3, .32, 3.6, 6.2, '#ffffff'); D(hs, '+v', .68, .7, 3.6, 6.2, '#ffffff');
        D(hs, '+u', .42, .58, 3.6, 6.2, '#f6e3a0'); D(hs, '+v', .2, .8, .8, 1.6, '#ffffff'); D(hs, '+u', .26, .74, .8, 1.6, '#ffffff'); D(hs, '+v', .2, .8, 7.8, 8.5, '#ffffff'); D(hs, '+u', .26, .74, 7.8, 8.5, '#ffffff');
        FN(.5, .5, 8.5, 9, (x, a, b2, n2, P) => { const R = (u, v, z) => P(u, v, z), ZE = 8.2, ZR = 15;
          poly(x, [R(.86, .18, ZE - .6), R(.86, .5, ZR), R(.14, .5, ZR), R(.14, .18, ZE - .6)], '#9a5e36');   // 後面那片斜面（露一點，人字形才看得出來）
          poly(x, [R(.8, .26, ZE), R(.8, .74, ZE), R(.8, .5, ZR)], '#c48a5a'); { const q = R(.8, .5, 11); x.fillStyle = '#f6e3a0'; x.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 2, 2); }
          const ln = (p0, p1, col) => { const n = Math.max(1, Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]))); x.fillStyle = col; for (let i = 0; i <= n; i++) x.fillRect(Math.round(p0[0] + (p1[0] - p0[0]) * i / n), Math.round(p0[1] + (p1[1] - p0[1]) * i / n), 1, 1); };
          ln(R(.86, .18, ZE - .6), R(.86, .5, ZR), '#ffffff'); ln(R(.86, .5, ZR), R(.86, .82, ZE - .6), '#ffffff');   // 山牆兩條斜邊的糖霜
          poly(x, [R(.14, .5, ZR), R(.86, .5, ZR), R(.86, .82, ZE - .6), R(.14, .82, ZE - .6)], '#6e3a1e');
          poly(x, [R(.14, .5, ZR), R(.86, .5, ZR), R(.86, .6, ZR - 2.3), R(.14, .6, ZR - 2.3)], '#84482a');
          for (let u = .14; u < .86; u += .09) poly(x, [R(u, .82, ZE - .6), R(u + .09, .82, ZE - .6), R(u + .045, .74, ZE + 1.4)], '#ffffff');
          poly(x, [R(.14, .49, ZR - .2), R(.86, .49, ZR - .2), R(.86, .51, ZR + .8), R(.14, .51, ZR + .8)], '#ffffff');
          [[.24, .62, 12.6, '#e8473c'], [.4, .7, 11, '#76c27a'], [.56, .6, 13, '#f2c94c'], [.7, .7, 11.2, '#5fa0e6'], [.8, .58, 13.2, '#f08ad0'], [.32, .72, 10.2, '#f2c94c']].forEach(([u, v, z, cc]) => { const q = R(u, v, z); x.fillStyle = cc; x.fillRect(Math.round(q[0]), Math.round(q[1]), 2, 1); }); });
        [[.14, .86], [.86, .86], [.14, .14]].forEach(([u, v], i) => B(u - .05, v - .05, u + .05, v + .05, .8, 2.4, ['#e8473c', '#76c27a', '#f2c94c'][i]));
        break;
      }
      case 'xmas8': pot(.5, .5, .2, 5, '#d4a83c'); FN(.5, .5, 5, 14, (x, a, b2) => poinsettia(x, a, b2, C.a !== '白')); break;   // 聖誕紅：金色錫箔包的盆
      case 'xmas9': case 'xmas21': {   // 聖誕地毯（3×2）、聖誕大地毯（4×3）（地板層）：紅綠格（紅底、綠格線、細米線）或雪花藍（深藍底、白邊、六角雪花）
        if (C.a === '雪花藍') { const r = B(0, 0, W, H, 0, .8, '#45557a', { flat: true }); T(r, .1, .1, W - .1, .18, '#f3efe6'); T(r, .1, H - .18, W - .1, H - .1, '#f3efe6'); T(r, .1, .1, .18, H - .1, '#f3efe6'); T(r, W - .18, .1, W - .1, H - .1, '#f3efe6');
          const fl = []; for (let u = .75; u < W - .4; u += .75) for (let v = .65; v < H - .4; v += .8) fl.push([u + (Math.round(v / .8) % 2 ? .37 : 0), v]);
          fl.filter(([u]) => u < W - .4).forEach(([u, v]) => FN(u, v, .8, 1, (x, a, b2) => flake(x, a, b2 - 1))); }   // 第三版（審稿：斜過去散成碎片）：雪花是畫面上固定的一顆小圖，不跟著地毯斜
        else { const r = B(0, 0, W, H, 0, .8, '#a8473c', { flat: true });
          for (let u = .3; u < W; u += .75) T(r, u, 0, u + .22, H, '#4f6f4a'); for (let v = .3; v < H; v += .75) T(r, 0, v, W, v + .22, '#4f6f4a');
          for (let u = .3; u < W; u += .75) for (let v = .3; v < H; v += .75) T(r, u, v, u + .22, v + .22, '#3f5c42');
          for (let u = .62; u < W; u += .75) T(r, u, 0, u + .03, H, '#e9d6b5'); for (let v = .62; v < H; v += .75) T(r, 0, v, W, v + .03, '#e9d6b5');
          T(r, 0, 0, W, .06, '#7a2f26'); T(r, 0, H - .06, W, H, '#7a2f26'); }
        break;
      }
      case 'xmas12': {   // 胡桃鉗士兵（第二版：約 1.2 公尺）：黑底座、白褲、外套（朱／藍）金扣、腰帶、肩章、臉、一大把白鬍子、高帽金邊、紅羽毛
        const jc = C.a === '藍' ? '#45557a' : '#b33a2f';
        B(.3, .3, .7, .7, 0, 1.5, '#3d4246'); B(.36, .4, .48, .6, 1.5, 3, '#30353a'); B(.52, .4, .64, .6, 1.5, 3, '#30353a');
        B(.37, .41, .48, .59, 3, 7, '#f3efe6'); B(.52, .41, .63, .59, 3, 7, '#f3efe6');
        const jk = B(.34, .37, .66, .63, 7, 13, jc); D(jk, '+v', .34, .66, 7.6, 8.4, '#3d4246'); D(jk, '+v', .47, .53, 7.7, 8.3, '#d4a83c'); [9.4, 11].forEach(z => D(jk, '+v', .48, .52, z, z + .8, '#d4a83c')); D(jk, '+u', .37, .63, 7.6, 8.4, '#3d4246');
        B(.27, .43, .34, .57, 7.6, 12.6, jc); B(.66, .43, .73, .57, 7.6, 12.6, jc); B(.27, .43, .34, .57, 7, 7.8, '#f3efe6'); B(.66, .43, .73, .57, 7, 7.8, '#f3efe6');
        B(.27, .39, .37, .61, 12.4, 13.2, '#d4a83c'); B(.63, .39, .73, .61, 12.4, 13.2, '#d4a83c');
        const hd = B(.39, .42, .61, .58, 13, 16.2, '#f0c9a8'); D(hd, '+v', .38, .62, 13, 14.6, '#ffffff'); D(hd, '+v', .43, .47, 15.1, 15.8, '#30353a'); D(hd, '+v', .53, .57, 15.1, 15.8, '#30353a'); D(hd, '+v', .48, .52, 14.4, 15.1, '#e8a68a'); D(hd, '+u', .42, .58, 13, 14.6, '#ffffff');
        B(.38, .58, .62, .62, 12.6, 14.8, '#ffffff');   // 第二版：白鬍子一大把，垂到胸口
        const ht = B(.38, .41, .62, .59, 16.2, 21, '#3d4246'); D(ht, '+v', .38, .62, 16.6, 17.4, '#d4a83c'); D(ht, '+u', .41, .59, 16.6, 17.4, '#d4a83c'); D(ht, '+v', .47, .53, 18.4, 19.6, '#d4a83c');
        FN(.5, .5, 21, 4, (x, a, b2) => { x.fillStyle = '#c8432f'; x.fillRect(a, b2 - 3, 1, 3); x.fillRect(a + 1, b2 - 4, 1, 2); x.fillStyle = '#e05a4c'; x.fillRect(a, b2 - 3, 1, 1); });
        break;
      }
      case 'xmas13': {   // 降臨燭台（第二版：跟檯面一樣高、花圈約 45 公分）：金屬燭台柱、上面一圈松枝花環、四根蠟燭（三紫一粉）、燭火（晚上亮）
        const m = C.a === '銀' ? '#c3c8c9' : '#d4a83c', out = [];
        B(.32, .32, .68, .68, 0, 1, sh(m, -.15), { grain: false }); B(.46, .46, .54, .54, 1, 12, m, { grain: false }); B(.43, .43, .57, .57, 5.5, 6.3, sh(m, .2), { grain: false }); B(.3, .3, .7, .7, 12, 12.8, m, { grain: false });
        FN(.5, .5, 12.8, 3, (x, a, b2) => { for (let yy = -2; yy <= 2; yy++) for (let xx = -5; xx <= 5; xx++) { const e = (xx / 4.8) ** 2 + (yy / 2.1) ** 2; if (e > 1 || e < .25) continue; x.fillStyle = hash(xx + 20, yy + 20) > .7 ? '#7da35e' : yy < 0 ? '#5e8a46' : '#4f7a3e'; x.fillRect(a + xx, b2 - 2 + yy, 1, 1); }
          x.fillStyle = '#c8432f'; [[-4, 0], [4, 1], [-1, 2], [2, -2]].forEach(([u, v]) => x.fillRect(a + u, b2 - 2 + v, 1, 1)); });
        [[.36, .5, '#8c7299'], [.5, .38, '#8c7299'], [.64, .5, '#e3a3b1'], [.5, .62, '#8c7299']].forEach(([u, v, cc]) => { B(u - .035, v - .035, u + .035, v + .035, 12.8, 16, cc); FN(u, v, 16, 4, (x, a, b2) => { x.fillStyle = '#3d4246'; x.fillRect(a, b2 - 1, 1, 1); flame(x, a, b2 - 1, out); }); });
        parts.push({ t: 'fn', u0: .48, v0: .48, u1: .52, v1: .52, z0: 16, z1: 22, u: .5, v: .5, z: 16, draw: () => { }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) });
        L(.5, .5, 17, 'paper'); break;
      }
      case 'xmas14': {   // 雪景水晶球（第二版：放在小邊几上，邊几有桌面邊、四隻腳、下層板）
        legs(.25, .25, .75, .75, 10, '#8a5a36', .08); const tp = B(.2, .2, .8, .8, 10, 11.4, '#b07f50'); D(tp, '+v', .2, .8, 10, 10.6, '#8a5a36'); B(.27, .27, .73, .73, 3, 3.8, '#9a6a40');
        B(.4, .4, .6, .6, 11.4, 12.6, '#5e3c22'); FN(.5, .5, 12.6, 9, (x, a, b2) => globe(x, a, b2)); break;
      }
      case 'xmas15': {   // 聖誕大餐桌（正面朝 +v，長邊沿 u）：桌子、紅桌巾、中間一隻大烤雞（油亮）、樹幹蛋糕、燭台；六個盤子對齊兩邊的座位、高腳杯
        const wd = C.a === '白' ? '#ece7dc' : '#8a5a36', out = [];
        legs(.15, .15, W - .15, H - .15, 12, sh(wd, -.2), .14); B(.1, .1, W - .1, H - .1, 12, 14, wd);
        const run = B(.2, .75, W - .2, 1.25, 14, 14.3, '#b33a2f'); D(run, '+v', .2, W - .2, 12.2, 14, '#b33a2f'); D(run, '+v', .2, W - .2, 12.2, 12.8, '#d4a83c');
        [.5, 1.5, 2.5].forEach(u => [.36, 1.64].forEach(v => { const pl = B(u - .18, v - .15, u + .18, v + .15, 14, 14.4, '#fbf9f4'); T(pl, u - .11, v - .09, u + .11, v + .09, '#efe9dc'); B(u + .22, v - .03, u + .28, v + .03, 14, 17.5, '#dfeef2', { glass: true }); }));
        B(.62, .82, 1.38, 1.18, 14.3, 14.8, '#efe9dc'); FN(1, 1, 14.8, 8, (x, a, b2) => { for (let yy = 0; yy < 7; yy++) for (let xx = -6; xx <= 6; xx++) { const e = (xx / 6) ** 2 + ((yy - 2.6) / 3.6) ** 2; if (e > 1) continue; x.fillStyle = yy > 5 ? '#8a4a24' : e < .25 && xx < 0 && yy > 3 ? '#f6d09a' : xx + yy < 1 ? '#e0a060' : xx > 3 ? '#a8622e' : '#c8803e'; x.fillRect(a + xx, b2 - 1 - yy, 1, 1); }
          x.fillStyle = '#fff1d6'; x.fillRect(a - 3, b2 - 6, 2, 1); x.fillRect(a - 2, b2 - 5, 1, 1); x.fillStyle = '#f3efe6'; x.fillRect(a - 8, b2 - 3, 3, 1); x.fillRect(a + 6, b2 - 3, 3, 1); x.fillStyle = '#5e8a46'; [[-4, 0], [-1, 0], [2, 0], [5, 0]].forEach(([u, v]) => x.fillRect(a + u, b2 + v, 2, 1)); x.fillStyle = '#c8432f'; x.fillRect(a - 2, b2, 1, 1); x.fillRect(a + 4, b2, 1, 1); });
        const ck = B(1.9, .9, 2.4, 1.1, 14.3, 16.8, '#6e4528'); D(ck, '+v', 1.9, 2.4, 16, 16.8, '#f3efe6'); T(ck, 1.9, .9, 2.4, 1.1, '#8a5a36'); B(2.0, .92, 2.1, 1.0, 16.8, 17.6, '#c8432f'); B(2.2, .95, 2.27, 1.02, 16.8, 17.4, '#5e8a46');
        B(1.44, .94, 1.56, 1.06, 14.3, 15, '#d4a83c'); [[1.42, '#f6f3ec'], [1.5, '#f6f3ec'], [1.58, '#f6f3ec']].forEach(([u, cc], i) => { B(u - .03, .97, u + .03, 1.03, 15, 19 + (i === 1 ? 1 : 0), cc); FN(u, 1, 19 + (i === 1 ? 1 : 0), 3, (x, a, b2) => flame(x, a, b2, out)); });
        parts.push({ t: 'fn', u0: 1.48, v0: .98, u1: 1.52, v1: 1.02, z0: 19, z1: 24, u: 1.5, v: 1, z: 19, draw: () => { }, glow: x => out.forEach(([bx, by, cc]) => litDot(x, bx, by, cc)) });
        L(1.5, 1, 20, 'paper'); break;
      }
      case 'xmas16': {   // 拐杖糖一對：插在一小堆雪上，一高一矮、鉤子朝外
        const c1 = C.a === '綠白' ? '#4f8a4a' : '#c8432f';
        FN(.5, .5, 0, 3, (x, a, b2) => { for (let yy = 0; yy < 3; yy++) for (let xx = -6; xx <= 6; xx++) { if ((xx / 6.4) ** 2 + ((yy - .2) / 2.4) ** 2 > 1) continue; x.fillStyle = yy === 2 || xx + yy < -3 ? '#ffffff' : xx > 3 ? '#dfe6ea' : '#f1f4f6'; x.fillRect(a + xx, b2 - 1 - yy, 1, 1); } });
        FN(.38, .5, 1.5, 20, (x, a, b2) => cane(x, a, b2, 13, c1, true)); FN(.62, .5, 1.5, 16, (x, a, b2) => cane(x, a, b2, 9, c1, false)); break;   // 第二版：矮一點（約 90 公分）
      }
      case 'xmas18': {   // 聖誕扶手椅（第二版，審稿：像箱子）：金色小腳露出來、坐墊亮一階看得到、扶手比椅背低一截、椅背頂和扶手白毛邊、拉扣
        const fab = C.a === '綠' ? '#3f6a40' : '#b33a2f', fur = '#f6f3ec';
        legs(.12, .12, .88, .88, 3, '#d4a83c', .09);
        const base = B(.06, .06, .94, .94, 3, 6.5, sh(fab, -.08)); D(base, '+v', .06, .94, 3, 3.8, sh(fab, -.32)); D(base, '+u', .06, .94, 3, 3.8, sh(fab, -.32));
        const bk = B(.06, .06, .94, .3, 3, 17, fab); [[.3, 12], [.5, 13.5], [.7, 12], [.4, 9.8], [.6, 9.8]].forEach(([u, z]) => D(bk, '+v', u - .02, u + .03, z, z + 1, sh(fab, -.3)));
        B(.04, .04, .96, .32, 17, 18.6, fur); B(.08, .08, .92, .28, 18.6, 19.2, '#ffffff');
        [[.06, .2], [.8, .94]].forEach(([u0, u1]) => { B(u0, .3, u1, .94, 3, 10, fab); B(u0 - .02, .3, u1 + .02, .96, 10, 11.4, fur); });
        B(.21, .31, .79, .9, 6.5, 8.6, sh(fab, .2)); B(.23, .33, .77, .88, 8.6, 9.2, sh(fab, .32));
        break;
      }
      case 'xmas19': {   // 熱可可點心車（第二版，審稿：擠成一團）：兩層木推車、四個輪子、推把；上層一個大壺（冒白煙）、三杯可可排一列（鮮奶油）；下層一大盤餅乾
        const wd = C.a === '白' ? '#ece7dc' : '#b07f50';
        [[.1, .12], [.78, .12], [.1, 1.76], [.78, 1.76]].forEach(([u, v]) => { B(u, v, u + .12, v + .12, 1.4, 13, sh(wd, -.15), { grain: false }); B(u, v - .02, u + .12, v + .14, 0, 1.4, '#3d4246', { grain: false }); });
        B(.08, .08, .92, 1.92, 4, 5, wd); B(.06, .06, .94, 1.94, 12, 13.5, wd);
        B(.05, .03, .95, .09, 13.5, 15, wd); B(.05, 1.91, .95, 1.97, 13.5, 15, wd);
        B(.3, .04, .7, .1, 15, 20, sh(wd, -.2), { grain: false }); B(.25, .04, .75, .1, 19, 20.5, sh(wd, -.2), { grain: false });
        const pot0 = B(.3, .3, .7, .66, 13.5, 19, '#c3c8c9'); D(pot0, '+v', .3, .7, 15.5, 16.5, '#b33a2f'); D(pot0, '+u', .3, .66, 15.5, 16.5, '#b33a2f'); B(.38, .38, .62, .58, 19, 20, '#8e9396'); B(.46, .44, .54, .52, 20, 21, '#3d4246');
        B(.7, .44, .8, .52, 16.5, 17.5, '#c3c8c9'); B(.8, .44, .88, .52, 17.5, 18.6, '#c3c8c9');   // 壺嘴（第三版：原本像鐵盒）
        B(.2, .44, .3, .52, 15, 15.8, '#5e3c22'); B(.16, .44, .22, .52, 15.8, 18.4, '#5e3c22'); B(.2, .44, .3, .52, 18.4, 19.2, '#5e3c22');   // 把手
        FN(.86, .48, 18.6, 9, (x, a, b2) => { x.fillStyle = '#ffffff'; x.fillRect(a, b2 - 2, 1, 2); x.fillRect(a + 1, b2 - 4, 1, 2); x.fillRect(a, b2 - 6, 1, 2); x.fillStyle = '#eef2f4'; x.fillRect(a + 1, b2 - 8, 1, 2); });
        [.84, 1.22, 1.6].forEach(v => { B(.4, v - .09, .6, v + .09, 13.5, 16.2, '#c8432f'); B(.42, v - .07, .58, v + .07, 16.2, 17.2, '#ffffff'); B(.6, v - .03, .66, v + .03, 14.2, 15.6, '#c8432f'); });
        const pl = B(.2, .5, .8, 1.5, 5, 5.5, '#fbf9f4'); T(pl, .26, .56, .74, 1.44, '#efe9dc');
        FN(.5, 1, 5.5, 3, (x, a, b2) => { [[-6, 1], [-3, -1], [0, 1], [3, -1], [6, 1], [-4, 3], [-1, 3], [2, 3], [5, 3]].forEach(([u, v]) => { x.fillStyle = '#c8803e'; x.fillRect(a + u, b2 - 2 + v, 2, 2); x.fillStyle = '#6e4528'; x.fillRect(a + u + 1, b2 - 2 + v, 1, 1); }); });
        break;
      }
      // ===== 2026-12-04 一般家具擴充・第 1 批：浴室、寵物、老家（第一輪審稿後重畫幾件）=====
      case 'bath1': {   // 洗手台（靠牆、正面朝 +v）：小浴櫃（一扇門、鍍鉻把手、踢腳暗）、白瓷檯面、乾淨的橢圓洗手盆（盆緣一圈亮、裡面由淺到深的灰藍、一顆深色排水孔）、1 顆粗的銀色水龍頭彎到盆上面、牙刷杯；牆上一面圓鏡（框照櫃子的顏色、銀灰鏡面、兩條斜反光）
        // 圓鏡背對鏡頭時（貼東牆、南牆；那兩面是剖開的矮牆）不畫，不然會浮在半空
        const cab = C.a === '白' ? '#e6e0d4' : C.wood, wh = '#f6f4ef', mf = C.a === '白' ? ['#9e968a', '#c9c1b3', '#e2ddd2'] : [sh(cab, -.3), cab, sh(cab, .25)];
        const b = B(.1, .16, .9, .9, 0, 13, cab); D(b, '+v', .1, .9, 0, 1.2, sh(cab, -.35)); D(b, '+v', .17, .83, 2, 12, sh(cab, .07)); D(b, '+v', .17, .83, 2, 2.8, sh(cab, -.14)); D(b, '+v', .17, .83, 11.2, 12, sh(cab, .2)); D(b, '+v', .66, .74, 6.5, 9, '#c3c8c9');
        const top = B(.04, .1, .96, .96, 13, 14.4, wh, { grain: false }); D(top, '+v', .04, .96, 13, 13.6, '#d6d2ca'); D(top, '+u', .1, .96, 13, 13.6, '#d6d2ca');
        B(.28, .14, .36, .22, 14.4, 15.4, '#c3c8c9', { grain: false }); B(.64, .14, .72, .22, 14.4, 15.4, '#c3c8c9', { grain: false });
        B(.78, .16, .92, .3, 14.4, 17.2, '#7d9cbd', { grain: false }); B(.81, .19, .84, .23, 17.2, 19.6, '#e8c35a'); B(.86, .22, .89, .26, 17.2, 19.2, '#e88a9a');
        parts.push({ t: 'fn', u0: .16, v0: .14, u1: .84, v1: .9, z0: 14.4, z1: 19, u: .5, v: .5, z: 14.4, draw: (x, a, b2, n2, P) => {
          poly(x, ring(P, .5, .6, .32, .25, 14.4), '#fbfcfb'); poly(x, ring(P, .5, .6, .28, .21, 14.4), '#dbe4e6'); poly(x, ring(P, .5, .57, .22, .16, 14.4), '#c6d3d6'); poly(x, ring(P, .5, .54, .14, .1, 14.4), '#b2c2c7');
          const d0 = P(.5, .6, 14.4); x.fillStyle = '#5e666a'; x.fillRect(Math.round(d0[0]), Math.round(d0[1]), 1, 1);
          const f0 = P(.5, .2, 14.4), f1 = P(.5, .2, 18.6), f2 = P(.5, .44, 18.6), f3 = P(.5, .44, 17.6);
          line(x, f0[0], f0[1], f1[0], f1[1], '#a9aeb1'); line(x, f1[0], f1[1], f2[0], f2[1], '#dfe3e4'); line(x, f2[0], f2[1], f3[0], f3[1], '#8e9396'); } });
        parts.push({ t: 'fn', u0: .12, v0: .02, u1: .88, v1: .1, z0: 19.5, z1: 34, u: .5, v: .06, z: 26.5, draw: (x, a, b2, n2, P) => wallDisc(x, P, .5, .06, 26.5, 6, 7.2, (ex, ez, e, front) => {
          if (!front) return null; const lt = ex - ez;
          if (e > .9) return sh(mf[0], -.1); if (e > .7) return lt < -.35 ? mf[2] : lt > .45 ? mf[0] : mf[1]; if (e > .6) return '#7d8a8e';
          const s0 = ex + ez; return Math.abs(s0 + .3) < .2 || Math.abs(s0 + .85) < .08 ? '#f4f8f9' : ez < -.3 ? '#a9b9be' : '#bccbcf'; }) });
        break;
      }
      case 'bath2': {   // 馬桶（靠牆、正面朝 +v）：白瓷水箱直接貼在馬桶座後面（跟座差不多寬、頂跟洗手台檯面一樣高、蓋子亮一階、鍍鉻沖水把手），座是上寬下窄的碗形、下面收成窄底座（座的六成寬）；座圈左上亮右下暗；整個描一圈暖灰
        // 掀開：蓋子從座圈後緣翻上去靠在水箱前面，座圈裡露出淺藍的水
        const wh = '#f3efe6', open = c === 1;
        B(.3, .1, .7, .36, 0, 5, '#e2ddd2', { grain: false });
        const tk = B(.2, .06, .8, .36, 5, 13.4, wh, { grain: false }); const tl = B(.17, .04, .83, .38, 13.4, 14.6, '#fbf9f4', { grain: false }); T(tl, .17, .04, .83, .09, '#b8b0a2'); T(tl, .17, .04, .22, .38, '#b8b0a2'); D(tk, '+v', .25, .37, 11.4, 12.2, '#a9aeb1');   // 水箱蓋後緣、左緣一條暖灰（第二輪審稿：像一團雲）
        parts.push({ t: 'fn', u0: .18, v0: .3, u1: .82, v1: .97, z0: 0, z1: 10, u: .5, v: .64, z: 0, hit: hitR(.18, .3, .82, .97, 10), draw: (x, a, b2, n2, P) => outP(x, P, [.18, .3, .82, .97, 0, 10], '#8e887c', (g, Q) => {
          ext(g, Q, .5, .64, .17, .19, 0, 4.4, '#e8e3d8', { taper: f => .9 + .1 * f });
          ext(g, Q, .5, .64, .3, .31, 4.4, 9.2, wh, { taper: f => .62 + .38 * Math.sqrt(f), top: '#fbf9f4', dk: -.2 });
          const sr = (pts, lite, dark) => { const xs = pts.map(p => p[0]), mn = Math.min(...xs), w = Math.max(...xs) - mn; poly(g, pts, lite); g.save(); g.beginPath(); g.rect(mn + w * .58, -9999, 99999, 99999); g.clip(); poly(g, pts, dark); g.restore(); g.save(); g.beginPath(); g.rect(mn + w * .1, -9999, Math.max(1, w * .12), 99999); g.clip(); poly(g, pts, '#ffffff'); g.restore(); };
          if (open) { sr(ring(Q, .5, .64, .3, .31, 9.4), '#f6f3ec', '#d8d2c6'); const hole = ring(Q, .5, .66, .19, .2, 9.4); poly(g, hole, '#b8c8cc'); g.save(); clipPts(g, hole); poly(g, ring(Q, .5, .7, .19, .19, 7.6), '#8cc4d4'); poly(g, ring(Q, .46, .72, .07, .05, 7.6), '#b8e0ea'); g.restore(); }
          else { sr(ring(Q, .5, .64, .3, .31, 9.6), '#e2ddd2', '#c9c2b5'); sr(ring(Q, .5, .63, .29, .3, 10.2), '#f6f3ec', '#ddd7cb'); }
        }) });
        if (open) parts.push({ t: 'fn', u0: .22, v0: .36, u1: .78, v1: .42, z0: 10, z1: 22, u: .5, v: .39, z: 15.6, draw: (x, a, b2, n2, P) => wallDisc(x, P, .5, .39, 15.6, 6.4, 6.4, (ex, ez, e, front) => e > .8 ? '#8e887c' : !front ? '#e6e0d4' : e > .5 ? (ex - ez < -.3 ? '#ffffff' : ex - ez > .5 ? '#ddd7cb' : '#f3efe6') : '#e9e4d9') });
        break;
      }
      case 'bath3': {   // 淋浴間（2×2，靠牆、正面朝 +v）：2 顆高的淋浴盤（中間排水孔）、背牆一整面白磁磚（灰縫）、牆上一根水管頂端接一顆朝下的圓蓮蓬頭、調溫把手、背後角落一層置物架（三瓶洗髮精，約一半高）；前面和兩側是霧面玻璃（半透明），框照款式（銀框是帶暖的中灰，白磁磚前面才看得到；黑、金），前面右半是門（一條直把手）
        const fr = { 銀框: '#a39d92', 黑框: '#3d4246', 金框: '#c9a24a' }[C.a] || '#a39d92', Z0 = 2.4;
        const tray = B(0, 0, W, H, 0, Z0, '#e6e2da', { grain: false }); D(tray, '+v', 0, W, 0, .9, '#bdb7ab'); D(tray, '+u', 0, H, 0, .9, '#bdb7ab'); T(tray, .1, .14, W - .1, H - .1, '#d3d8d8'); T(tray, W / 2 - .12, H / 2 - .06, W / 2 + .12, H / 2 + .06, '#8e9396');
        const bw = B(0, 0, W, .1, Z0, 41, '#f1f4f3', { grain: false, backPanel: true }); for (let z = 6.4; z < 41; z += 4) D(bw, '+v', 0, W, z, z + 1, '#d3dadb'); for (let u = .25; u < W - .1; u += .25) D(bw, '+v', u, u + .045, Z0, 41, '#d3dadb');
        B(1.46, .1, 1.54, .16, 16, 35, '#8e9396', { grain: false }); B(1.4, .1, 1.6, .18, 16, 19, '#a9aeb1', { grain: false }); B(1.47, .18, 1.53, .3, 17.2, 18, '#dfe3e4', { grain: false });
        parts.push({ t: 'fn', u0: 1.4, v0: .12, u1: 1.6, v1: .5, z0: 32, z1: 36, u: 1.5, v: .4, z: 33, draw: (x, a, b2, n2, P) => { const p0 = P(1.5, .14, 35), p1 = P(1.5, .4, 35); line(x, p0[0], p0[1], p1[0], p1[1], '#6e767a'); x.fillStyle = '#30353a'; x.fillRect(a - 2, b2 - 2, 5, 4); x.fillStyle = '#c3c8c9'; x.fillRect(a - 1, b2 - 1, 3, 1); x.fillStyle = '#8e9396'; x.fillRect(a - 1, b2, 3, 1); } });
        B(.08, .1, .62, .32, 17, 17.8, fr, { grain: false }); [[.13, '#e88a9a', 4], [.29, '#7ac8c0', 4.8], [.45, '#f2d080', 3.6]].forEach(([u, cc, h2]) => { B(u, .15, u + .1, .25, 17.8, 17.8 + h2, cc, { grain: false }); B(u + .03, .18, u + .07, .22, 17.8 + h2, 18.6 + h2, '#fbf9f4', { grain: false }); });
        const gl = { glass: true, frost: .72, grain: false };
        B(0, .1, .06, H - .08, Z0, 38, '#eef5f6', gl); B(W - .06, .1, W, H - .08, Z0, 38, '#eef5f6', gl);
        const gF = B(.08, H - .07, W - .08, H - .02, Z0, 38, '#eef5f6', gl); D(gF, '+v', .96, 1.02, Z0, 38, fr); D(gF, '+v', 1.1, 1.15, 14, 25, fr); D(gF, '+v', 1.1, 1.15, 14, 15, sh(fr, .3));
        [[0, H - .08, .08, H], [W - .08, H - .08, W, H]].forEach(([u0, v0, u1, v1]) => B(u0, v0, u1, v1, Z0, 38, fr, { grain: false }));
        B(0, H - .08, W, H, 38, 39.2, fr, { grain: false }); B(0, .1, .07, H - .08, 38, 39.2, fr, { grain: false }); B(W - .07, .1, W, H - .08, 38, 39.2, fr, { grain: false });
        B(.08, H - .08, W - .08, H, Z0, Z0 + .8, fr, { grain: false });
        break;
      }
      case 'bath4': {   // 貓腳浴缸（3×2，四個方向）：橢圓的浴缸（下窄上寬、外面款式色、上緣一圈白色捲邊、外面描一圈），裡面白瓷、淺藍的水、一隻小黃鴨；四隻金色貓腳；一頭金色水龍頭
        const out = C.a === '粉紅' ? '#e3a3b1' : C.a === '墨綠' ? '#3f5a4a' : '#efe9dd', oc = C.a === '白' ? '#a8a296' : sh(out, -.45);
        [[.5, .55], [2.5, .55], [.5, 1.45], [2.5, 1.45]].forEach(([u, v]) => FN(u, v, 0, 3.5, (x, a, b2) => claw(x, a, b2)));
        parts.push({ t: 'fn', u0: .12, v0: .18, u1: 2.88, v1: 1.82, z0: 3.5, z1: 14, u: 1.5, v: 1, z: 3.5, hit: hitR(.12, .18, 2.88, 1.82, 14), draw: (x, a, b2, n2, P) => outP(x, P, [.12, .18, 2.88, 1.82, 3, 18], oc, (g, Q) => {
          ext(g, Q, 1.5, 1, 1.34, .78, 3.5, 12, out, { sq: 2.6, taper: f => .84 + .16 * f, top: '#fbf9f4', dk: C.a === '白' ? -.24 : -.16 });   // 白款（審稿）：右下半圈暗得跟另外兩款一樣深
          ext(g, Q, 1.5, 1, 1.38, .82, 12, 13.2, '#fbf9f4', { sq: 2.6, top: '#fbf9f4', dk: -.08 });
          const inn = ring(Q, 1.5, 1, 1.2, .64, 13.2, 2.6); poly(g, inn, '#d9dfe0');
          g.save(); clipPts(g, inn); poly(g, ring(Q, 1.5, 1.05, 1.16, .6, 10.6, 2.6), '#a9d3df'); poly(g, ring(Q, 1.62, 1.02, .5, .16, 10.6), '#c6e4ec'); g.restore();
          const [da, db] = Q(2.05, .95, 10.8), dA = Math.round(da), dB = Math.round(db);   // 小黃鴨
          g.fillStyle = '#e8b020'; g.fillRect(dA - 2, dB - 2, 5, 2); g.fillStyle = '#f6d04a'; g.fillRect(dA - 2, dB - 3, 4, 1); g.fillRect(dA - 1, dB - 5, 3, 2); g.fillStyle = '#30353a'; g.fillRect(dA, dB - 5, 1, 1); g.fillStyle = '#f08a2c'; g.fillRect(dA - 2, dB - 4, 1, 1);
          const [fa, fb] = Q(.3, 1, 13.2), fA = Math.round(fa), fB = Math.round(fb);   // 金色水龍頭：直管、彎嘴、兩顆旋鈕
          g.fillStyle = '#a77f25'; g.fillRect(fA, fB - 6, 1, 6); g.fillStyle = '#d4a83c'; g.fillRect(fA - 1, fB - 6, 1, 6); g.fillRect(fA - 1, fB - 7, 4, 1); g.fillStyle = '#f2d27a'; g.fillRect(fA - 1, fB - 7, 1, 1); g.fillStyle = '#a77f25'; g.fillRect(fA + 2, fB - 6, 1, 2);
          g.fillStyle = '#d4a83c'; g.fillRect(fA - 4, fB - 4, 2, 2); g.fillRect(fA + 2, fB - 3, 2, 2); g.fillStyle = '#f2d27a'; g.fillRect(fA - 4, fB - 4, 1, 1); g.fillRect(fA + 2, fB - 3, 1, 1);
        }) });
        break;
      }
      case 'bath5': {   // 檜木泡澡桶（2×2）：圓的檜木桶（淺檜木色、一片片直木板、上下兩圈銅箍、外面描一圈深咖啡）、桶口一圈厚木緣、裡面淺藍的熱水（兩條亮的水紋）；旁邊地上一個木板凳、一個分開的圓手桶（橢圓桶口、細提把、一點水）；冒兩三縷淡淡的熱氣（白天很淡、晚上明顯）
        let at = null; const pal = ['#efd4a0', '#e2c48e', '#c9a870'], hoop = ['#c98a52', '#a8683a', '#7e4c28'];
        const steam = (x, a, by, al, list) => { x.save(); x.fillStyle = '#eef3f7'; list.forEach(([u, n, d]) => { for (let k = 0; k < n; k++) { x.globalAlpha = al * (1 - k / (n + 1)); x.fillRect(a + u + Math.round(Math.sin(k / (n - 1) * Math.PI) * 1.6 * d), by - k, 1, 1); } }); x.restore(); };   // 一縷熱氣：1 顆粗、往上左右彎一次、越往上越透明
        legs(.08, 1.5, .5, 1.92, 3.5, '#b08a58', .08); B(.06, 1.48, .52, 1.94, 3.5, 4.6, '#d8b880');
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: 1.8, v1: 1.8, z0: 0, z1: 14, u: 1, v: 1, z: 0, hit: hitR(.2, .2, 1.8, 1.8, 14), draw: (x, a, b2) => { at = [a, b2];
          outS(x, a - 17, b2 - 24, 34, 34, '#6e4a2a', (g, ox, oy) => { const A = a - ox, Y = b2 - oy;
            tube(g, A, Y, 13, 6.4, 13, pal, (t, xx) => { const s = (xx + 13) % 3 === 0 && Math.abs(t) < .9; return s ? sh(t < -.45 ? pal[0] : t > .5 ? pal[2] : pal[1], -.12) : null; });
            band(g, A, Y, 13, 6.4, 2, 2, hoop); band(g, A, Y, 13, 6.4, 9.5, 2, hoop);
            fe(g, A, Y - 13, 13, 6.5, '#f3dcae'); fe(g, A, Y - 13, 11.4, 5.3, '#b8955e'); fe(g, A, Y - 12, 11, 4.7, '#9fd0d8');
            g.fillStyle = '#d4eef2'; g.fillRect(A - 6, Y - 13, 5, 1); g.fillRect(A + 2, Y - 11, 4, 1); });
          steam(x, a, b2 - 15, .2, [[-4, 6, 1], [4, 5, -1]]); },
          glow: x => { if (at) steam(x, at[0], at[1] - 15, .75, [[-6, 7, 1], [0, 8, -1], [6, 6, 1]]); } });
        FN(1.82, .22, 0, 9, (x, a, b2) => outS(x, a - 6, b2 - 12, 12, 16, '#6e4a2a', (g, ox, oy) => { const A = a - ox, Y = b2 - oy - 1;
          tube(g, A, Y, 3, 1.5, 5, pal); band(g, A, Y, 3, 1.5, 1, 1, hoop); band(g, A, Y, 3, 1.5, 3.5, 1, hoop); fe(g, A, Y - 5, 3, 1.5, '#f3dcae'); fe(g, A, Y - 5, 2.2, .9, '#9fd0d8');
          g.fillStyle = '#8a6040'; g.fillRect(A - 3, Y - 7, 1, 2); g.fillRect(A + 3, Y - 7, 1, 2); g.fillRect(A - 2, Y - 8, 5, 1); }));
        break;
      }
      case 'pet1': {   // 貓跳台（2×2）：鋪地毯的底板（款式色）、一個有圓洞的貓窩、三根麻繩柱（一圈圈麻繩紋）、中間一層平台、最上面一層有圍邊的小窩，一隻橘色虎斑店貓趴著睡覺（尾巴垂下來）；平台邊吊一顆紅色毛球
        const cp = C.main, post = (u, v, z0, z1) => { const p = B(u - .1, v - .1, u + .1, v + .1, z0, z1, '#cbb68a', { grain: false }); for (let z = z0 + .8; z < z1 - .5; z += 1.6) ['+v', '-v'].forEach(fc => D(p, fc, u - .1, u + .1, z, z + .6, '#a8935e')); for (let z = z0 + .8; z < z1 - .5; z += 1.6) ['+u', '-u'].forEach(fc => D(p, fc, v - .1, v + .1, z, z + .6, '#a8935e')); };
        const bs = B(.06, .06, 1.94, 1.94, 0, 1.6, cp, { grain: false }); D(bs, '+v', .06, 1.94, 0, .6, sh(cp, -.25)); D(bs, '+u', .06, 1.94, 0, .6, sh(cp, -.25));
        const cd = B(.16, 1.02, 1.04, 1.86, 1.6, 10, cp, { grain: false }); T(cd, .2, 1.06, 1, 1.82, sh(cp, .1));
        [[.42, .78, 2.6, 7.4], [.46, .74, 7.4, 8.2], [.38, .82, 3.2, 6.8]].forEach(([a0, a1, z0, z1]) => D(cd, '+v', a0, a1, z0, z1, '#3a2e26')); D(cd, '+v', .44, .76, 2.6, 3.4, '#5a4a3e');
        post(1.5, 1.5, 1.6, 20); post(1.5, .52, 1.6, 20); post(.56, .56, 1.6, 30);
        const p2 = B(1.06, .12, 1.92, 1.9, 20, 21.6, cp, { grain: false }); T(p2, 1.1, .16, 1.88, 1.86, sh(cp, .1));
        B(.12, .12, 1.02, 1.02, 30, 31.4, cp, { grain: false }); B(.12, .12, 1.02, .24, 31.4, 33.4, sh(cp, -.06), { grain: false }); B(.12, .24, .24, 1.02, 31.4, 33.4, sh(cp, -.06), { grain: false }); B(.9, .24, 1.02, 1.02, 31.4, 32.6, cp, { grain: false }); B(.24, .9, .9, 1.02, 31.4, 32.2, cp, { grain: false });
        FN(.62, .6, 31.4, 10, (x, a, b2) => shopCat(x, a + 1, b2 - 1));
        FN(1.4, 1.88, 13, 8, (x, a, b2) => { x.fillStyle = '#8e8070'; x.fillRect(a, b2 - 8, 1, 6); x.fillStyle = '#c8432f'; x.fillRect(a - 1, b2 - 2, 3, 2); x.fillStyle = '#e05a4c'; x.fillRect(a - 1, b2 - 2, 1, 1); });
        break;
      }
      case 'pet2': {   // 狗屋（2×2，四個方向，門朝 +v）：木板屋身（款式色、橫木板紋）、紅色斜屋頂（兩片、一排排瓦紋、屋簷描深紅、屋脊一條亮紅線）、前後兩面都是三角形山牆頂到屋脊（後面那面中間一個通風小窗）、門口拱形的洞、門上一塊小木牌
        // 碗和骨頭：門那面看得到就放門口；轉過去看不到門的話，放在看得到的那一側（第一輪審稿）
        const wl = C.a === '白' ? '#ece7dc' : C.a === '藍' ? '#7d9cbd' : '#c9a072';
        const body = B(.15, .14, 1.85, 1.5, 0, 13, wl, { grain: false }); for (let z = 3.2; z < 13; z += 3.2) { D(body, '+v', .15, 1.85, z, z + .6, sh(wl, -.14)); D(body, '-v', .15, 1.85, z, z + .6, sh(wl, -.14)); D(body, '+u', .14, 1.5, z, z + .6, sh(wl, -.14)); D(body, '-u', .14, 1.5, z, z + .6, sh(wl, -.14)); }
        [[.7, 1.3, 0, 7.6], [.76, 1.24, 7.6, 8.6], [.84, 1.16, 8.6, 9.4]].forEach(([a0, a1, z0, z1]) => D(body, '+v', a0, a1, z0, z1, '#3a2c22')); D(body, '+v', .82, 1.18, 10.4, 11.8, '#efe2c4');
        parts.push({ t: 'fn', u0: .04, v0: .02, u1: 1.96, v1: 1.62, z0: 13, z1: 22, u: 1, v: .82, z: 13, hit: hitR(.04, .02, 1.96, 1.62, 22), draw: (x, a, b2, n2, P) => {
          [[1.5, 1, false], [.14, -1, true]].forEach(([v, s, vent]) => { const p0 = P(1, v, 13), p1 = P(1, v + s * .1, 13); if (p1[1] <= p0[1]) return; const gc = p1[0] > p0[0] ? sh(wl, -.12) : wl;
            poly(x, [P(.15, v, 13), P(1.85, v, 13), P(1, v, 21)], gc); for (let z = 15.5; z < 20; z += 2.6) { const hw = .85 * (21 - z) / 8; line(x, ...P(1 - hw + .05, v, z), ...P(1 + hw - .05, v, z), sh(gc, -.14)); }
            if (vent) { const c0 = P(1, v, 16.2); x.fillStyle = '#3a2c22'; x.fillRect(Math.round(c0[0]) - 1, Math.round(c0[1]) - 1, 2, 2); } });
          const sl = [[.04, 12.2], [1.96, 12.2]].map(([ue, ze]) => { const pts = [P(ue, .02, ze), P(1, .02, 21.2), P(1, 1.62, 21.2), P(ue, 1.62, ze)], lit = P(ue, .8, ze)[0] < P(1, .8, 21.2)[0]; return { pts, lit, ue, ze, y: (pts[0][1] + pts[2][1]) / 2 }; }).sort((p, q) => p.y - q.y);
          sl.forEach(s2 => { poly(x, s2.pts, s2.lit ? '#c8463a' : '#a03028'); for (let t = .25; t < 1; t += .25) { const u = s2.ue + (1 - s2.ue) * t, z = s2.ze + (21.2 - s2.ze) * t; line(x, ...P(u, .02, z), ...P(u, 1.62, z), s2.lit ? '#a8342a' : '#842620'); } line(x, ...P(s2.ue, .02, s2.ze), ...P(s2.ue, 1.62, s2.ze), '#7a241c'); });
          [.02, 1.62].forEach(v => { line(x, ...P(.04, v, 12.2), ...P(1, v, 21.2), '#7a241c'); line(x, ...P(1, v, 21.2), ...P(1.96, v, 12.2), '#7a241c'); }); line(x, ...P(1, .02, 21.4), ...P(1, 1.62, 21.4), '#e8705e'); } });
        const bowl = (x, a, b2) => { fe(x, a, b2 - 1, 3.4, 1.6, '#8e9396'); fe(x, a, b2 - 2, 3, 1.3, '#c3c8c9'); fe(x, a, b2 - 2, 2, .8, '#8a5a36'); x.fillStyle = '#b07f50'; x.fillRect(a - 1, b2 - 3, 1, 1); x.fillRect(a + 1, b2 - 2, 1, 1); };
        const bone = (x, a, b2) => { x.fillStyle = '#f6f1e4'; x.fillRect(a - 2, b2 - 2, 5, 1); x.fillRect(a - 3, b2 - 3, 2, 3); x.fillRect(a + 2, b2 - 3, 2, 3); x.fillStyle = '#cfc6b2'; x.fillRect(a - 3, b2 - 1, 2, 1); x.fillRect(a + 2, b2 - 1, 2, 1); };
        const spot = rot === 1 ? [1.93, .85, [1.93, .45], [1.93, 1.25]] : rot === 2 ? [.07, .85, [.07, .45], [.07, 1.25]] : [1, 1.8, [1.45, 1.8], [.5, 1.78]];   // 門朝 +y、+x（方向 0、3）放門口；方向 1 看得到 +u 那側、方向 2 看得到 -u 那側
        FN(spot[0], spot[1], 0, 3, (x, a, b2, n2, P) => { const p0 = P(spot[2][0], spot[2][1], 0), p1 = P(spot[3][0], spot[3][1], 0); bone(x, Math.round(p1[0]), Math.round(p1[1])); bowl(x, Math.round(p0[0]), Math.round(p0[1])); });
        break;
      }
      case 'pet3': {   // 鳥籠架：圓底座、一根細長的桿子，頂端彎成一個鉤子，鳥籠掛在鉤子正下方（離桿子 2 顆）：圓頂加吊環、1 顆粗的欄杆（前排實、後排淡）、2 顆高的橢圓底盤（上亮下暗）；籠裡一根橫棲木上站一隻 3×3 的小鳥（1 顆眼睛、1 顆橘嘴、尾巴）、一個小食杯；白籠外面描一圈暖灰
        const gold = c !== 1, cg = gold ? ['#f2d27a', '#d4a83c', '#a77f25'] : ['#fbf9f4', '#d6d0c4', '#a39b8c'], bd = gold ? ['#f6d04a', '#d8a828'] : ['#7fb0e0', '#4a7ab8'];
        FN(.5, .5, 0, 40, (x, a, b2) => outS(x, a - 12, b2 - 44, 24, 48, gold ? null : '#b8ae9c', (g, ox, oy) => { const A = a - ox, by = b2 - oy - 1, px = A - 4, cx = A + 3;
          fe(g, A - 1, by, 6, 2.6, cg[2]); fe(g, A - 1, by - 1, 5.4, 2.2, cg[1]); g.fillStyle = cg[0]; g.fillRect(A - 5, by - 2, 4, 1);
          g.fillStyle = cg[1]; g.fillRect(px, by - 38, 1, 37); g.fillStyle = cg[2]; g.fillRect(px + 1, by - 38, 1, 37); g.fillStyle = cg[0]; g.fillRect(px, by - 30, 1, 8);
          g.fillStyle = cg[1]; [[1, -39], [2, -40], [3, -40], [4, -40], [5, -40], [6, -39], [7, -38], [7, -37]].forEach(([u, v]) => g.fillRect(px + u, by + v, 1, 1));
          const top = by - 35, bot = by - 16, hw = 4;
          g.fillStyle = cg[2]; g.fillRect(cx - 1, top - 2, 3, 1); g.fillRect(cx - 1, top, 3, 1); g.fillRect(cx - 1, top - 1, 1, 1); g.fillRect(cx + 1, top - 1, 1, 1);
          [1, 2, 3, 4].forEach((w, r) => { g.fillStyle = cg[0]; g.fillRect(cx - w, top + 1 + r, 1, 1); g.fillStyle = cg[2]; g.fillRect(cx + w, top + 1 + r, 1, 1); g.fillStyle = cg[1]; if (r === 0) g.fillRect(cx, top + 1, 1, 1); });
          g.save(); g.globalAlpha = .4; g.fillStyle = cg[2]; for (let xx = -3; xx <= 3; xx += 2) g.fillRect(cx + xx, top + 5, 1, bot - top - 5); g.restore();
          g.fillStyle = '#8a5a36'; g.fillRect(cx - 3, bot - 5, 7, 1); g.fillStyle = '#e8e0cc'; g.fillRect(cx + 2, bot - 2, 2, 2); g.fillStyle = '#b07f50'; g.fillRect(cx + 2, bot - 2, 2, 1);
          for (let xx = -hw; xx <= hw; xx += 2) { g.fillStyle = xx < -1 ? cg[0] : xx > 1 ? cg[2] : cg[1]; g.fillRect(cx + xx, top + 5, 1, bot - top - 5); }
          g.fillStyle = cg[1]; g.fillRect(cx - hw, top + 5, 2 * hw + 1, 1);
          [[-1, -8, bd[0]], [0, -8, bd[0]], [1, -8, bd[0]], [-1, -7, bd[0]], [0, -7, bd[0]], [1, -7, bd[0]], [-1, -6, bd[1]], [0, -6, bd[1]], [1, -6, bd[1]], [-2, -6, bd[1]], [-2, -5, bd[1]]].forEach(([u, v, cc]) => { g.fillStyle = cc; g.fillRect(cx + u, bot + v, 1, 1); });
          g.fillStyle = '#30353a'; g.fillRect(cx + 1, bot - 8, 1, 1); g.fillStyle = '#f08a2c'; g.fillRect(cx + 2, bot - 7, 1, 1);
          fe(g, cx, bot + 1, 5, 1.4, cg[2]); fe(g, cx, bot, 5, 1.4, cg[1]); g.fillStyle = cg[0]; g.fillRect(cx - 4, bot - 1, 3, 1); }));
        break;
      }
      case 'old1': {   // 紅色塑膠椅（辦桌那種圓凳，約 45 公分高；第二輪審稿縮到原本的七成，跟辦桌圓桌比例對）：上窄下寬（腳底每邊多 1 顆）；凳面是平的扁圓角菱形（整片亮紅、外緣 1 顆深紅、正中 3×1 提把洞）；下半截是三隻看得到的紅腳，腳中間挖圓拱洞（上半看到凳子裡面的深紅、下半透出地板）
        // 疊成一疊（五張套在一起）：每往上一張只露 1～2 顆凳身、接著一條亮線一條暗線的凳緣，每張往右錯 0～1 顆；最上面有提把洞、最下面有腳和拱洞；整疊約一張的 2.5 倍高
        const n = c === 1 ? 5 : 1, pal = ['#e25a48', '#c8302a', '#9a221c'], inner = '#6e1812', H0 = 6, STEP = 2.6, sx = [0, 0, 1, 1, 1], NC = 9, MID = 4;
        FN(.5, .5, 0, H0 + 1 + (n - 1) * STEP, (x, a, b2) => outS(x, a - 8, b2 - 26, 17, 30, '#5e1812', (g, ox, oy) => { const A = a - ox - MID, Y = b2 - oy - 1, holes = new Set();
          const cv = c2 => Math.round(1.8 * Math.sqrt(Math.max(0, 1 - ((c2 - MID) / 4.8) ** 2)));
          for (let k = 0; k < n; k++) { const zb = k * STEP, dx = sx[k];
            for (let zl = k ? H0 - 2 : 0; zl < H0; zl++) for (let c2 = 0; c2 < NC; c2++) { if (zl >= 3 && (c2 === 0 || c2 === NC - 1)) continue; const t = (c2 - MID) / 4.5, px = A + dx + c2, py = Math.round(Y - zb - zl) + cv(c2);
              let col = t < -.45 ? pal[0] : t > .5 ? pal[2] : pal[1];
              if (!k) { const ah = c2 === 2 || c2 === 6 ? 3 : c2 === 3 || c2 === 5 ? 2.5 : 0; if (ah && zl < ah) { if (zl < 1) { holes.add(px + ',' + py); continue; } col = inner; } }
              g.fillStyle = col; g.fillRect(px, py, 1, 1); }
            if (k < n - 1) for (let c2 = 0; c2 < NC; c2++) { const yy = Math.round(Y - zb - H0) + cv(c2); g.fillStyle = '#ec6a56'; g.fillRect(A + dx + c2, yy, 1, 1); g.fillStyle = '#7e1a14'; g.fillRect(A + dx + c2, yy + 1, 1, 1); } }
          const dx = sx[n - 1], cx = A + dx + MID, cy = Math.round(Y - (n - 1) * STEP - H0), seat = (u, v) => (Math.abs(u) / 4.8) ** 1.5 + (Math.abs(v) / 2) ** 1.5 <= 1;
          for (let v = -2; v <= 2; v++) for (let u = -5; u <= 5; u++) { if (!seat(u, v)) continue; const edge = !seat(u - 1, v) || !seat(u + 1, v) || !seat(u, v - 1) || !seat(u, v + 1); g.fillStyle = edge ? '#8a1c16' : '#e25a48'; g.fillRect(cx + u, cy + v, 1, 1); }
          g.fillStyle = '#5a140e'; g.fillRect(cx - 1, cy, 3, 1);
          return holes; }));
        break;
      }
      case 'old2': {   // 辦桌圓桌（3×3）：大圓桌（桌面約紅椅的 1.7 倍高）鋪塑膠桌巾（款式色、垂下來一圈、下緣一顆顆交錯的褶子）、四隻細鐵腳露出一大半、中間一個玻璃轉盤（上面一碗湯），桌邊一圈八副碗筷（小碗、躺平朝外的筷子；白桌巾的碗是紅邊）
        const cl = C.a === '白' ? '#f3efe6' : C.a === '粉紅' ? '#e88f9c' : '#c8302a', pal = [sh(cl, .14), cl, sh(cl, -.18)], oc = C.a === '白' ? '#a8a296' : sh(cl, -.5), rim = C.a === '白' ? '#a9cfe0' : '#fbf9f4', bw = C.a === '白' ? '#d6e8f2' : '#e8e3d8';   // 白桌巾（第二輪審稿：紅碗像草莓蛋糕）用淺藍碗
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: 2.8, v1: 2.8, z0: 0, z1: 21, u: 1.5, v: 1.5, z: 0, hit: hitR(.2, .2, 2.8, 2.8, 21), draw: (x, a, b2) => outS(x, a - 26, b2 - 37, 52, 52, oc, (g, ox, oy) => { const A = a - ox, Y = b2 - oy - 1, ZT = 18.5, ZS = 16;   // 第二輪審稿：桌面前緣離地約紅椅的 1.6 倍，桌巾只垂 2～3 顆、多露桌腳
          [[0, -6], [-13, 0], [13, 0], [0, 6]].forEach(([u, v]) => { g.fillStyle = '#8e9396'; g.fillRect(A + u, Y + v - 17, 1, 17); g.fillStyle = '#d6dadb'; g.fillRect(A + u - 1, Y + v - 17, 1, 17); g.fillStyle = '#5e666a'; g.fillRect(A + u - 1, Y + v, 2, 1); });
          tube(g, A, Y - ZS, 22, 11, ZT - ZS, pal);
          for (let xx = -22; xx <= 22; xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / 22.5) ** 2)), yb = Math.round(Y - ZS + 11 * k), fold = ((xx + 44) % 4) < 2; if (k < .2) continue;
            g.fillStyle = fold ? sh(cl, -.1) : sh(cl, .08); g.fillRect(A + xx, yb - 2, 1, 2); if (fold) { g.fillStyle = xx > 11 ? pal[2] : pal[1]; g.fillRect(A + xx, yb + 1, 1, 1); } }
          fe(g, A, Y - ZT, 22, 11, pal[1]); fe(g, A - 3, Y - ZT - 1, 17, 8, sh(cl, .06)); fe(g, A, Y - ZT - .5, 8.5, 4.2, '#b8c3c6'); fe(g, A, Y - ZT - 1, 8, 3.8, '#e2eef0');
          fe(g, A, Y - ZT - 2, 3.6, 1.8, '#f6f3ec'); fe(g, A, Y - ZT - 2.5, 2.8, 1.2, '#d8a060'); g.fillStyle = '#ffffff'; g.fillRect(A - 1, Y - ZT - 3, 1, 1);
          for (let k = 0; k < 8; k++) { const th = k / 8 * Math.PI * 2 + Math.PI / 8, ca = Math.cos(th), sa = Math.sin(th), bx = Math.round(A + ca * 15.5), by = Math.round(Y - ZT + sa * 7.6);
            g.fillStyle = rim; g.fillRect(bx - 1, by - 1, 3, 1); g.fillStyle = bw; g.fillRect(bx - 1, by, 3, 1); g.fillStyle = '#a8a296'; g.fillRect(bx, by, 1, 1);
            const ll = Math.hypot(ca, sa * .5), dx = ca / ll, dy = sa * .5 / ll; g.fillStyle = '#7a4a2a'; for (let i = 0; i < 3; i++) g.fillRect(Math.round(bx + 2.2 + dx * (i + 1)), Math.round(by + dy * (i + 1)), 1, 1); } }) });
        break;
      }
      case 'old3': {   // 大同電鍋（放在小木板凳上）：圓胖的鍋身（綠／紅，底邊兩角削掉、中間往下凸成弧）、上面一圈鋁鍋緣（一顆亮點）、圓頂鍋蓋（亮一階）和黑色鍋蓋鈕、兩邊黑色把手、前面黑色開關和一顆保溫小燈（晚上亮橘色）
        let at = null; const pal = C.a === '紅' ? ['#e05a4c', '#c8432f', '#9a3226'] : ['#a8cdb2', '#86b394', '#5f8a6e'];
        legs(.2, .2, .8, .8, 6, '#7a4a2a', .09); const st = B(.14, .14, .86, .86, 6, 7.4, '#a8784a'); D(st, '+v', .14, .86, 6, 6.5, '#7a4a2a');
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 7.4, z1: 19.4, u: .5, v: .5, z: 7.4, draw: (x, a, b2) => { at = [a, b2]; const by = b2 - 1;
          for (let xx = -5; xx <= 5; xx++) { const k = Math.sqrt(Math.max(0, 1 - (xx / 5.5) ** 2)), t = xx / 5, y0 = Math.round(by - 6 + 2.4 * k), y1 = Math.round(by + 2.4 * k) + (Math.abs(xx) <= 1 ? 1 : 0) - (Math.abs(xx) === 5 ? 1 : 0); x.fillStyle = t < -.45 ? pal[0] : t > .5 ? pal[2] : pal[1]; x.fillRect(a + xx, y0, 1, y1 - y0 + 1); }
          band(x, a, by, 5, 2.4, 6, 1, ['#e2e6e8', '#c3c8c9', '#8e9396']); x.fillStyle = '#ffffff'; x.fillRect(a - 3, Math.round(by - 6 + 2.4 * Math.sqrt(1 - (3 / 5.5) ** 2)), 1, 1);
          fe(x, a, by - 7, 4.6, 2.1, pal[2]); fe(x, a, by - 7.5, 4.4, 1.9, pal[1]); fe(x, a - 1, by - 8.4, 3, 1.2, pal[0]); x.fillStyle = '#30353a'; x.fillRect(a - 1, by - 10, 3, 1); x.fillRect(a, by - 11, 1, 1);
          x.fillStyle = '#30353a'; x.fillRect(a - 6, by - 5, 1, 2); x.fillRect(a + 6, by - 5, 1, 2); x.fillRect(a - 1, by, 2, 2); x.fillStyle = '#f08a2c'; x.fillRect(a + 2, by, 1, 1); },
          glow: x => { if (at) litDot(x, at[0] + 2, at[1] - 1, '#ffb060'); } });
        break;
      }
      case 'old4': {   // 神明桌（3×1，靠牆、正面朝 +v）：後面高的頂桌（雕花金邊的桌裙）、前面矮一點的下桌；背後一片朱紅背屏（金框，從地上立起來，貼東牆、南牆背對鏡頭時也不會浮在半空）
        // 頂桌中間一座小神龕（紅底、金屋簷、兩端燕尾往上翹）裡坐著土地公（黑帽、白鬍子），兩邊一對紅色神明燈（晚上暗紅光）；神像正前方一個圓香爐（比高還寬、深灰香灰、兩耳、三隻小腳）插三炷暗紅細香（香頭晚上亮）；下桌一盤橘子（3＋1 顆）、一瓶花
        const wd = C.a === '原木' ? '#a8784a' : '#8a3a2c', gd = '#c9982f', front = rot === 0 || rot === 3; const lamps = [];   // front：正面朝鏡頭；背對時燈、香頭被背屏擋住，晚上不亮
        const bk = B(0, 0, W, .07, 0, 40, '#9a2a20', { grain: false, backPanel: true }); D(bk, '+v', 0, W, 38.8, 40, gd); D(bk, '+v', 0, .1, 20, 40, gd); D(bk, '+v', W - .1, W, 20, 40, gd); D(bk, '+v', .4, W - .4, 33, 34, '#b8463a'); D(bk, '+v', .4, W - .4, 24.6, 25.4, '#b8463a');
        legs(.08, .08, W - .08, .62, 15.4, wd, .12);
        const ap = B(.1, .08, W - .1, .6, 15.4, 18.6, wd); D(ap, '+v', .3, W - .3, 16.2, 17.8, gd); for (let u = .45; u < W - .35; u += .3) D(ap, '+v', u, u + .12, 16.6, 17.4, sh(wd, -.25));
        B(.04, .06, W - .04, .64, 18.6, 20, sh(wd, .08));
        legs(.36, .62, W - .36, .96, 10, wd, .1); const lo = B(.38, .64, W - .38, .94, 10, 12, wd); D(lo, '+v', .55, W - .55, 10.5, 11.5, gd); B(.32, .6, W - .32, .98, 12, 13.2, sh(wd, .08));
        const sr = B(1.08, .1, 1.92, .46, 20, 33.6, sh(wd, -.1)); D(sr, '+v', 1.18, 1.82, 20.8, 32.6, '#a03a2c'); D(sr, '+v', 1.14, 1.86, 20, 20.8, gd); B(1, .07, 2, .52, 33.6, 34.8, gd); B(1.2, .1, 1.8, .44, 34.8, 36, sh(gd, -.12));   // 神龕裡改暗紅（第二輪審稿：原本像黑洞）；高一點，土地公坐在金座上
        B(1, .07, 1.08, .52, 34.8, 35.8, gd, { grain: false }); B(1.92, .07, 2, .52, 34.8, 35.8, gd, { grain: false });
        FN(1.5, .4, 20.8, 12, (x, a, b2) => { const by = b2 - 1; ['.kkk.', '.fff.', '.efe.', 'gwwwg', 'grwrg', 'grrrg', 'ggggg', 'PPPPP', 'ppppp'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = { k: '#30353a', f: '#f0d0a8', e: '#4a3a30', w: '#fbf9f4', r: '#c8432f', g: '#e8c35a', P: '#c9982f', p: '#9a7020' }[ch]; x.fillRect(a - 2 + i, by - 8 + j, 1, 1); })); });   // 土地公（第二輪審稿）：黑帽一列、3×2 暖米色臉、1 顆深色眼睛、往下尖的白鬍子、紅衣金邊，坐在兩列的金座上
        [.45, W - .45].forEach(u => parts.push({ t: 'fn', u0: u - .1, v0: .25, u1: u + .1, v1: .45, z0: 20, z1: 29, u, v: .35, z: 20, draw: (x, a, b2) => { lamps.push([a, b2]); x.fillStyle = gd; x.fillRect(a - 2, b2 - 1, 5, 1); x.fillRect(a, b2 - 3, 1, 2); fe(x, a, b2 - 6, 2.4, 2.6, '#c8302a'); x.fillStyle = '#e25a48'; x.fillRect(a - 2, b2 - 8, 2, 2); x.fillStyle = gd; x.fillRect(a - 2, b2 - 4, 5, 1); x.fillRect(a - 1, b2 - 9, 3, 1); } }));
        if (front) { L(.45, .35, 25, 'red'); L(W - .45, .35, 25, 'red'); }
        let ins = null; const INC = [[-2, 1], [0, 2], [2, 1]];   // 三炷香：[左右, 露出幾顆]
        parts.push({ t: 'fn', u0: 1.4, v0: .5, u1: 1.6, v1: .62, z0: 20, z1: 30, u: 1.5, v: .56, z: 20, draw: (x, a, b2) => { ins = [a, b2]; const by = b2 - 1;   // 第二輪審稿：香短一點（2～3 顆）、左右錯開，香頭停在土地公下巴以下；煙半透明、彎一點，到神龕屋簷下面就停
          x.fillStyle = '#7a5a1a'; x.fillRect(a - 3, by, 1, 1); x.fillRect(a + 3, by, 1, 1); x.fillRect(a, by + 1, 1, 1);
          tube(x, a, by - 1, 4.4, 1.8, 2.4, ['#d8b048', '#b8892e', '#8a6420']); fe(x, a, by - 3.4, 4.4, 1.8, '#d4a83c'); fe(x, a, by - 3.4, 3.4, 1.1, '#6a6660'); x.fillStyle = '#b8892e'; x.fillRect(a - 5, by - 4, 1, 1); x.fillRect(a + 5, by - 4, 1, 1);
          INC.forEach(([u, h]) => { x.fillStyle = '#7a2a22'; x.fillRect(a + u, by - 3 - h, 1, h); x.fillStyle = '#f08050'; x.fillRect(a + u, by - 4 - h, 1, 1); });
          x.save(); x.globalAlpha = .5; x.fillStyle = '#d8d4cc'; [[1, -7], [2, -8], [2, -9], [3, -10], [3, -11], [2, -12]].forEach(([u, v]) => x.fillRect(a + u, by + v, 1, 1)); x.restore(); },
          glow: x => { if (!front) return; if (ins) INC.forEach(([u, h]) => litDot(x, ins[0] + u, ins[1] - 5 - h, '#ff9050')); lamps.forEach(([a, b2]) => { hwGlow(x, a, b2 - 6, 6, '210,60,50', .5); fe(x, a, b2 - 6, 2.4, 2.6, '#f05a46'); x.fillStyle = '#ffa890'; x.fillRect(a - 1, b2 - 7, 2, 2); }); } });
        FN(1.05, .79, 13.2, 6, (x, a, b2) => { fe(x, a, b2 - 1, 4.4, 1.7, '#fbf9f4'); x.fillStyle = '#d6d0c4'; x.fillRect(a - 3, b2, 7, 1);
          [[-3, -4], [0, -4], [3, -4], [-1, -6]].forEach(([u, v]) => { x.fillStyle = '#e07a20'; x.fillRect(a + u - 1, b2 + v, 3, 3); x.fillStyle = '#f6b060'; x.fillRect(a + u - 1, b2 + v, 1, 1); x.fillStyle = '#c06010'; x.fillRect(a + u + 1, b2 + v + 2, 1, 1); }); });
        FN(1.95, .79, 13.2, 12, (x, a, b2) => vase(x, a, b2));
        break;
      }
      case 'old5': {   // 老式電風扇（落地扇）：圓底座、一根立管（中間一圈調高度的環）；扇頭往左前轉（直立的橢圓，寬約高的 3/4），馬達殼凸在右後；三片同方向彎的水滴形藍扇葉（根窄尖寬、前緣淺藍後緣深藍），上面七條灰色放射的護網線、外圈一條完整的深灰框，中間 3×3 銀蓋（左上一顆亮）
        const pal = C.a === '淺綠' ? ['#c4dcc8', '#a8c8b0', '#80a88c'] : ['#f6f0e2', '#ece4d0', '#c4b89c'];
        FN(.5, .5, 0, 36, (x, a, b2) => outS(x, a - 13, b2 - 40, 26, 44, '#8a8478', (g, ox, oy) => { const A = a - ox, Y = b2 - oy - 1;
          tube(g, A, Y, 5, 2.4, 1.6, pal); fe(g, A, Y - 1.6, 5, 2.4, pal[0]); g.fillStyle = pal[1]; g.fillRect(A - 1, Y - 21, 2, 20); g.fillStyle = pal[2]; g.fillRect(A, Y - 21, 1, 20); g.fillStyle = '#8e9396'; g.fillRect(A - 1, Y - 12, 2, 1);
          fe(g, A + 6, Y - 27, 2.6, 3.2, pal[2]); fe(g, A + 5.5, Y - 27.5, 2.2, 2.8, pal[1]); g.fillStyle = pal[0]; g.fillRect(A + 5, Y - 29, 1, 1); g.fillStyle = pal[2]; g.fillRect(A + 6, Y - 32, 1, 2); g.fillStyle = pal[1]; g.fillRect(A + 5, Y - 33, 3, 1);
          const cx = A - 1, cy = Y - 27, RX = 6, RY = 8;
          for (let yy = -RY; yy <= RY; yy++) for (let xx = -RX; xx <= RX; xx++) { const ex = xx / RX, ey = yy / RY, r = Math.hypot(ex, ey); if (r > .9 || r < .2) continue; const ang = Math.atan2(ey, ex);
            for (let k = 0; k < 3; k++) { const mid = k / 3 * Math.PI * 2 - .6 + r * .7, w = .2 + .7 * r * r; let d = ((ang - mid) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; if (Math.abs(d) > w) continue;
              g.fillStyle = d > w * .45 ? '#9cc4ee' : d < -w * .5 ? '#2f5a9a' : '#4a7cc4'; g.fillRect(cx + xx, cy + yy, 1, 1); break; } }
          for (let k = 0; k < 7; k++) { const th = k / 7 * Math.PI * 2 + .2; for (let r = .5; r < .95; r += .08) { g.fillStyle = '#c8c8c0'; g.fillRect(Math.round(cx + Math.cos(th) * r * RX), Math.round(cy + Math.sin(th) * r * RY), 1, 1); } }
          for (let k = 0; k < 80; k++) { const th = k / 80 * Math.PI * 2; g.fillStyle = Math.cos(th) - Math.sin(th) > .6 ? '#5e5a55' : '#7d7a74'; g.fillRect(Math.round(cx + Math.cos(th) * RX), Math.round(cy + Math.sin(th) * RY), 1, 1); }
          g.fillStyle = '#c3c8c9'; g.fillRect(cx - 1, cy - 1, 3, 3); g.fillStyle = '#ffffff'; g.fillRect(cx - 1, cy - 1, 1, 1); g.fillStyle = '#8e9396'; g.fillRect(cx + 1, cy + 1, 1, 1); }));
        break;
      }
      // ===== 2026-12-04 一般家具擴充・第 2 批：娛樂、電視（第一輪審稿後重畫幾件）=====
      // 黑色款（第一輪審稿：深藍壁紙前糊掉）一律用偏暖的炭灰 CHAR，左邊緣加一條亮邊
      case 'ent1': {   // 夾娃娃機（四個方向，正面朝 +v）：下面款式色的機台（前面一個出獎口、操作台上一支搖桿一顆紅按鈕），中間一個乾淨的淺色玻璃箱，下半部堆一座小山的小茱莉鴨（前排三隻、後排三隻只露上半身），上半部正中吊一支銀色三爪夾子；頂上一塊招牌燈箱（一排小方塊像字，晚上亮）
        const col = C.main, front = rot === 0 || rot === 3;
        const bs = B(.06, .06, .94, .94, 0, 13, col, { grain: false }); D(bs, '+v', .2, .5, 2, 7, '#30353a'); D(bs, '+v', .2, .5, 7, 7.8, sh(col, .25)); D(bs, '+v', .62, .82, 4, 5.4, '#e8c35a'); D(bs, '+v', .06, .94, 0, 1, sh(col, -.35));
        if (front) { B(.06, .62, .94, .98, 13, 14.4, sh(col, -.12), { grain: false }); B(.28, .76, .34, .82, 14.4, 17, '#30353a', { grain: false }); B(.26, .74, .36, .84, 17, 18, '#c8432f', { grain: false }); B(.6, .74, .72, .86, 14.4, 15.4, '#c8432f', { grain: false }); }   // 操作台：背對鏡頭時被機身擋住只露一角，不畫
        else B(.06, .06, .94, .94, 13, 14.4, sh(col, -.12), { grain: false });
        parts.push({ t: 'fn', u0: .08, v0: .08, u1: .92, v1: .62, z0: 14.4, z1: 31, u: .5, v: .35, z: 14.4, hit: hitR(.06, .06, .94, .94, 36), draw: (x, a, b2, n2, P) => {
          const g0 = [P(.08, .08, 14.4), P(.92, .08, 14.4), P(.92, .62, 14.4), P(.08, .62, 14.4)], g1 = g0.map(p => [p[0], p[1] - 16.6]);
          [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([i, j]) => poly(x, [g0[i], g0[j], g1[j], g1[i]], '#cfe2e6')); poly(x, g1, '#dcebee');
          const [ca, cb] = P(.5, .35, 14.4).map(Math.round), duck = c === 1 ? '#f6eec0' : '#fbfbf8', duck2 = c === 1 ? '#fbfbf8' : '#f6eec0';
          [[-4, -3], [0, -4], [4, -3]].forEach(([u, v], k) => jduck(x, ca + u, cb + v, k % 2 ? duck2 : duck, true));
          [[-5, 0], [0, -1], [5, 0]].forEach(([u, v], k) => jduck(x, ca + u, cb + v, k % 2 ? duck : duck2, false));
          const [ta, tb] = P(.5, .35, 29.5).map(Math.round); x.fillStyle = '#7d8286'; x.fillRect(ta, tb, 1, 4);   // 夾子（第三版：原本掛太高，被燈箱擋到只剩一小截）：一條 4 顆長的灰線、下面 5×3 三爪
          ['.sHs.', 's.s.s', 's...s'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'H' ? '#ffffff' : '#a9aeb1'; x.fillRect(ta - 2 + i, tb + 4 + j, 1, 1); }));
          x.save(); x.globalAlpha = .7; x.fillStyle = '#ffffff'; const s0 = P(.2, .62, 29), s1 = P(.36, .62, 19); line(x, s0[0], s0[1], s1[0], s1[1], '#ffffff'); x.restore(); } });
        [[.06, .06], [.86, .06], [.06, .54], [.86, .54]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 14.4, 31, sh(col, -.2), { grain: false }));
        const hd = B(.04, .04, .96, .66, 31, 36, col, { grain: false }); DGW(hd, '+v', .14, .86, 32, 35, '#fbe8b0'); [.3, .46, .62].forEach(u => D(hd, '+v', u, u + .08, 33, 34.4, sh(col, -.3))); DGW(hd, '+u', .1, .6, 32, 35, '#fbe8b0');
        L(.5, .9, 22, 'dim'); break;
      }
      case 'ent2': {   // 扭蛋機：紅色機台（正面 4×4 銀色圓旋鈕加一支深色把手、下面一個深色出蛋口露出半顆扭蛋），上面一顆透明圓球，裝七顆扭蛋（上半透明白、下半紅藍黃綠、中間一條分界線），頂上一個紅蓋子
        const r = '#c8302a', CAP = ['#d8463a', '#4a7cc4', '#e8b830', '#5a9a5a'];
        const bs = B(.24, .24, .76, .76, 0, 10, r, { grain: false }); D(bs, '+v', .24, .76, 0, .8, sh(r, -.35)); D(bs, '+v', .3, .34, 1, 9.4, sh(r, .2));
        B(.2, .2, .8, .8, 10, 11, sh(r, .15), { grain: false });
        const cap = (x, a, by, c2, cut) => { [[-1, -1, '#ffffff'], [0, -1, '#eef2f2'], [-2, 0, sh(c2, -.3)], [-1, 0, sh(c2, -.3)], [0, 0, sh(c2, -.3)], [1, 0, sh(c2, -.3)], [-1, 1, c2], [0, 1, sh(c2, -.12)]].forEach(([u, v, cc]) => { if (cut && cut(u, v)) return; x.fillStyle = cc; x.fillRect(a + u, by + v, 1, 1); }); };
        FN(.5, .76, 1, 9, (x, a, b2) => { const ky = b2 - 6;   // 正面：旋鈕、把手、出蛋口
          ['.ss.', 'shss', 'sssd', '.sd.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = ch === 'h' ? '#ffffff' : ch === 'd' ? '#8e9396' : '#c3c8c9'; x.fillRect(a - 2 + i, ky + j, 1, 1); }));
          x.fillStyle = '#30353a'; x.fillRect(a - 1, ky + 1, 1, 3); x.fillStyle = '#5e5a55'; x.fillRect(a - 1, ky + 1, 1, 1);
          x.fillStyle = '#30353a'; x.fillRect(a - 2, b2 - 1, 4, 2); x.fillStyle = CAP[1]; x.fillRect(a - 1, b2, 2, 1); x.fillStyle = '#f6f8f8'; x.fillRect(a - 1, b2 - 1, 1, 1); });
        parts.push({ t: 'fn', u0: .25, v0: .25, u1: .75, v1: .75, z0: 11, z1: 25, u: .5, v: .5, z: 11, draw: (x, a, b2) => { const cy = b2 - 7, R = 6.4;
          fe(x, a, cy, R, R, '#eef5f6');
          [[-3, 3], [1, 4], [4, 1], [-4, -1], [0, 0], [3, -3], [-1, -4]].forEach(([u, v], k) => cap(x, a + u, cy + v, CAP[k % 4], (p, q) => (u + p) ** 2 + (v + q) ** 2 > (R - .6) ** 2));
          for (let k = 0; k < 44; k++) { const th = k / 44 * Math.PI * 2; x.fillStyle = Math.cos(th) - Math.sin(th) > .5 ? '#9ab0b6' : '#c8dade'; x.fillRect(Math.round(a + Math.cos(th) * R), Math.round(cy + Math.sin(th) * R), 1, 1); }
          x.fillStyle = '#ffffff'; x.fillRect(a - 4, cy - 3, 1, 2); x.fillRect(a - 3, cy - 4, 1, 1);
          x.fillStyle = r; x.fillRect(a - 2, cy - 8, 5, 2); x.fillStyle = '#e25a48'; x.fillRect(a - 2, cy - 8, 2, 1); } });
        break;
      }
      case 'ent3': {   // 大型電玩機台（四個方向，正面朝 +v）：直立的機台（款式色，黑是炭灰、側面黃色斜條紋）、前面往外凸的操作台（一支搖桿、三顆彩色按鈕，晚上按鈕和投幣口有一點亮）、往後收的螢幕（晚上亮，畫面是小太空船和幾排外星人）、頂上發光招牌；背面一圈亮邊和三條散熱口
        const col = C.a === '紅' ? '#b33a2f' : CHAR, stp = C.a === '紅' ? '#f2d080' : '#e8c35a', front = rot === 0 || rot === 3;
        const lo = B(.12, .1, .88, .8, 0, 14, col, { grain: false }), eg = sh(col, night ? .4 : .22); D(lo, '+v', .38, .62, 5, 9, '#30353a'); DGW(lo, '+v', .42, .48, 7, 8, '#e05a2c'); DGW(lo, '+v', .52, .58, 7, 8, '#e05a2c'); D(lo, '+u', .2, .7, 2, 3.5, stp); D(lo, '-u', .2, .7, 2, 3.5, stp); D(lo, '+v', .12, .16, 0, 14, eg);
        const dk = B(.1, .5, .9, .96, 14, 16, sh(col, .12), { grain: false }); B(.28, .7, .34, .76, 16, 18.2, '#30353a', { grain: false }); B(.26, .68, .36, .78, 18.2, 19.4, '#c8432f', { grain: false });
        [[.5, '#e05a4c'], [.62, '#f2d080'], [.74, '#6fa0d8']].forEach(([u, c2]) => { const bt = B(u, .68, u + .08, .76, 16, 16.8, c2, { grain: false }); if (night && front) { bt.dec = [{ face: '+v', a0: u, a1: u + .08, z0: 16, z1: 16.8, col: sh(c2, .3), glow: 'warm' }]; } });
        const up = B(.12, .1, .88, .56, 16, 32, col, { grain: false }); D(up, '+u', .15, .5, 18, 30, sh(col, .12)); D(up, '-u', .15, .5, 18, 30, sh(col, .12)); for (let z = 19; z < 30; z += 3) { D(up, '+u', .2, .45, z, z + 1, stp); D(up, '-u', .2, .45, z, z + 1, stp); }
        D(up, '+v', .12, .16, 16, 32, eg); if (night && front) { DGW(dk, '+v', .5, .56, 14.6, 15.4, '#ffd27a'); DGW(dk, '+v', .7, .76, 14.6, 15.4, '#9ec4f0'); }
        D(up, '-v', .12, .88, 31, 32, sh(col, .25)); D(up, '-v', .12, .16, 16, 32, sh(col, .25)); D(up, '-v', .84, .88, 16, 32, sh(col, .25)); [22, 24.5, 27].forEach(z => D(up, '-v', .3, .7, z, z + .8, sh(col, -.3)));   // 背面：一圈亮邊、三條散熱口
        D(lo, '-v', .12, .16, 0, 14, sh(col, .25)); D(lo, '-v', .84, .88, 0, 14, sh(col, .25));
        DG(up, '+v', .18, .82, 18, 29, nt(night, '#5a78c8', '#2a3a4a')); if (!night) { D(up, '+v', .3, .36, 20, 21, '#7ac8c0'); D(up, '+v', .48, .54, 20, 21, '#7ac8c0'); D(up, '+v', .66, .72, 20, 21, '#7ac8c0'); D(up, '+v', .38, .44, 23, 24, '#e88aa8'); D(up, '+v', .56, .62, 23, 24, '#e88aa8'); D(up, '+v', .46, .56, 26, 27.4, '#f2d080'); }
        if (night) { D(up, '+v', .3, .36, 20, 21, '#c8fff0'); D(up, '+v', .48, .54, 20, 21, '#c8fff0'); D(up, '+v', .66, .72, 20, 21, '#c8fff0'); D(up, '+v', .46, .56, 26, 27.4, '#fff4c0'); }
        const mq = B(.1, .08, .9, .62, 32, 36.5, col, { grain: false }); DGW(mq, '+v', .16, .84, 32.8, 35.6, '#f6c04a'); D(mq, '+v', .3, .7, 33.6, 34.8, '#c8432f');
        if (front) L(.5, .9, 24, 'screen'); break;   // 螢幕背對鏡頭時地上不打光
      }
      case 'ent4': {   // 桌上足球（2×1，直放橫放；第三版，審稿：桿子太擠、看不到綠色）：四隻腳、有圍邊的盒子（四周木框，上緣一條亮、內側一條暗，看起來凹下去；黑是炭灰），綠色球場、白中線、正中一顆白球、兩頭深色球門
        // 四根桿子（紅、藍、紅、藍）平均排開，1 顆亮銀灰，從近邊框畫到遠邊框；握把只畫靠鏡頭那一側（伸出框外 2 顆、深色）；每根兩個 1×2 的球員（上亮下暗）。桿子、球員、球合成一個零件畫，不會跟桌腳排前後繞圈
        const wd = C.a === '黑' ? CHAR : '#b07f50', hd = C.a === '黑' ? '#2a2420' : '#30353a', V0 = .18, V1 = H - .18;
        legs(.12, .16, W - .12, H - .16, 11, sh(wd, -.1), .1);
        const bx = B(.06, .1, W - .06, H - .1, 11, 17, wd); D(bx, '+v', .06, W - .06, 11, 11.8, sh(wd, -.25)); D(bx, '+v', .06, .1, 11, 17, sh(wd, .22));
        T(bx, .14, V0, W - .14, V1, '#3f8a5a'); T(bx, .14, V0, W - .14, V0 + .04, '#2f6e46'); T(bx, .14, V0, .18, V1, '#2f6e46'); T(bx, W / 2 - .015, V0, W / 2 + .015, V1, '#e8efe4'); T(bx, .14, .4, .2, .6, '#30353a'); T(bx, W - .2, .4, W - .14, .6, '#30353a');
        [[.06, .1, W - .06, V0], [.06, V1, W - .06, H - .1], [.06, .1, .14, H - .1], [W - .14, .1, W - .06, H - .1]].forEach(([a0, b0, a1, b1]) => { const f = B(a0, b0, a1, b1, 17, 18.2, wd); T(f, a0, b0, a1, b1, sh(wd, .22)); });
        const near = rot & 1 ? V0 : V1, out = rot & 1 ? -.12 : .12, RODS = [[.5, '#c8432f'], [.83, '#3d6fb6'], [1.17, '#c8432f'], [1.5, '#3d6fb6']];
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: 18.2, z1: 20, u: W / 2, v: H / 2, z: 17, draw: (x, a, b2, n2, P) => {
          const [ba, bb] = P(W / 2, .5, 17).map(Math.round); x.fillStyle = '#ffffff'; x.fillRect(ba, bb - 1, 1, 1);
          RODS.forEach(([u, pc]) => { const p0 = P(u, V0, 17.8), p1 = P(u, V1, 17.8); line(x, p0[0], p0[1], p1[0], p1[1], '#d6dadb');
            const h0 = P(u, near, 17.8), h1 = P(u, near + out * .8, 17.8); x.fillStyle = hd; x.fillRect(Math.round(h1[0]), Math.round(h1[1]) - 1, 1, 2); x.fillRect(Math.round((h0[0] + h1[0]) / 2), Math.round((h0[1] + h1[1]) / 2) - 1, 1, 2);
            [.38, .62].forEach(v => { const q = P(u, v, 17.8).map(Math.round); x.fillStyle = sh(pc, .25); x.fillRect(q[0], q[1] - 1, 1, 1); x.fillStyle = sh(pc, -.2); x.fillRect(q[0], q[1], 1, 1); }); }); } });
        break;
      }
      case 'ent5': {   // 撞球台（4×3，直放橫放）：六隻粗木腳、木框桌身（款式色，黑是炭灰、側面一條亮邊）、木頭台邊上一排白色瞄準點、綠色桌面（長寬約 2:1、綠色台邊墊）、六個黑色袋口；桌上一組排成三角形的彩球、一顆白球、一支斜放的球桿
        const wd = C.a === '黑' ? CHAR : '#8a5a36', fl = '#3f8a5a', u0 = .15, u1 = W - .15, v0 = .55, v1 = H - .55;
        [[u0 + .1, v0 + .1], [W / 2 - .12, v0 + .1], [u1 - .34, v0 + .1], [u0 + .1, v1 - .34], [W / 2 - .12, v1 - .34], [u1 - .34, v1 - .34]].forEach(([u, v]) => B(u, v, u + .24, v + .24, 0, 10, sh(wd, -.08)));
        const bd = B(u0 + .1, v0 + .1, u1 - .1, v1 - .1, 10, 14, wd); D(bd, '+v', u0 + .2, u1 - .2, 12.8, 13.4, sh(wd, .2)); D(bd, '+u', v0 + .2, v1 - .2, 12.8, 13.4, sh(wd, .2)); D(bd, '+v', u0 + .1, u0 + .16, 10, 14, sh(wd, .2));
        const rl = B(u0, v0, u1, v1, 14, 16, sh(wd, .08)); T(rl, u0 + .14, v0 + .14, u1 - .14, v1 - .14, '#2f6e46'); T(rl, u0 + .22, v0 + .22, u1 - .22, v1 - .22, fl);
        T(rl, u0 + .22, v0 + .22, u0 + 1.2, v1 - .22, sh(fl, .06));
        [[u0 + .2, v0 + .2], [W / 2, v0 + .18], [u1 - .2, v0 + .2], [u0 + .2, v1 - .2], [W / 2, v1 - .18], [u1 - .2, v1 - .2]].forEach(([u, v]) => T(rl, u - .1, v - .1, u + .1, v + .1, '#1f2a24'));
        for (let k = 1; k < 4; k++) { const u = u0 + (u1 - u0) * k / 4; T(rl, u - .03, v0 + .04, u + .03, v0 + .1, '#f3efe6'); T(rl, u - .03, v1 - .1, u + .03, v1 - .04, '#f3efe6'); }
        parts.push({ t: 'fn', u0: u0 + .2, v0: v0 + .2, u1: u1 - .2, v1: v1 - .2, z0: 16, z1: 19, u: W / 2, v: H / 2, z: 16, draw: (x, a0, b0, n2, P) => {   // 桌上的球和球桿合成一個零件，範圍蓋住整個桌面（分開的小零件會跟桌腳排前後繞圈，桌身蓋到桌面）
          const [a, b2] = P(W / 2 + .7, H / 2, 16).map(Math.round), C2 = ['#f2d080', '#3d6fb6', '#c8432f', '#7a4aa8', '#e07a2a', '#3f8a5a', '#8a2a22', '#30353a', '#f2d080', '#3d6fb6']; let k = 0;
          for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) { const bx = a + row * 2, by = b2 - 1 - row + i * 2; x.fillStyle = C2[k++ % C2.length]; x.fillRect(bx, by, 2, 2); x.fillStyle = '#ffffff'; x.fillRect(bx, by, 1, 1); }
          const [ca, cb] = P(W / 2 - 1, H / 2, 16).map(Math.round); x.fillStyle = '#fbf9f4'; x.fillRect(ca, cb - 1, 2, 2); x.fillStyle = '#d6d0c4'; x.fillRect(ca + 1, cb, 1, 1);
          const p0 = P(u0 + .5, v1 - .35, 16.6), p1 = P(W / 2 - 1.2, H / 2 + .1, 16.6); line(x, p0[0], p0[1], p1[0], p1[1], '#c9a072'); line(x, p0[0], p0[1] + 1, p0[0] + (p1[0] - p0[0]) * .3, p0[1] + 1 + (p1[1] - p0[1]) * .3, '#5e3c22'); x.fillStyle = '#7fb0e0'; x.fillRect(Math.round(p1[0]), Math.round(p1[1]), 1, 1); } });
        break;
      }
      case 'ent6': {   // 卡拉OK點唱機（2×1，靠牆、正面朝 +v）：左邊一台復古點唱機（款式色的機身、上面圓拱、拱上一圈彩虹燈條晚上亮、中間選歌的小螢幕、下面喇叭格柵），右邊一支麥克風架（麥克風頭上亮、中間網格、下面黑握把），一條黑電線垂到地上再接到機器
        const col = C.a === '白' ? '#ece7dc' : '#8a5a36', RB = ['#e05a4c', '#f2a040', '#f2d060', '#7ac88a', '#6fa0d8', '#a088c8'], front = rot === 0 || rot === 3;
        const bd = B(.1, .15, 1.2, .85, 0, 22, col); D(bd, '+v', .1, 1.2, 0, 1, sh(col, -.35));
        D(bd, '+v', .24, 1.06, 2.5, 9, '#5e4a3a'); for (let a0 = .3; a0 < 1.02; a0 += .1) D(bd, '+v', a0, a0 + .04, 3, 8.5, '#8a7a6a');
        DG(bd, '+v', .38, .92, 12, 17, nt(night, '#9ec4f0', '#3a4a5a')); if (!night) D(bd, '+v', .44, .7, 15, 15.8, '#7ac8c0');
        [.3, 1].forEach(a0 => D(bd, '+v', a0, a0 + .06, 10, 20, RB[a0 < .5 ? 0 : 4]));
        let arch = null;
        parts.push({ t: 'fn', u0: .1, v0: .15, u1: 1.2, v1: .85, z0: 22, z1: 32, u: .65, v: .5, z: 22, hit: hitR(.1, .15, 1.2, .85, 32), draw: (x, a, b2, n2, P) => { arch = P;
          for (let v = .15; v <= .85; v += .1) wallDisc(x, P, .65, v, 22, 7.6, 9, (ex, ez, e) => ez < 0 ? null : sh(col, -.18));
          wallDisc(x, P, .65, .85, 22, 7.6, 9, (ex, ez, e, fr) => ez < 0 ? null : !fr ? sh(col, -.1) : e > .8 ? col : e > .45 ? RB[Math.min(5, Math.floor((e - .45) / .35 * 6))] : '#f6e6c0'); },
          glow: x => { if (!arch) return; wallDisc(x, arch, .65, .85, 22, 7.6, 9, (ex, ez, e, fr) => ez < 0 || !fr || e > .8 || e <= .45 ? null : sh(RB[Math.min(5, Math.floor((e - .45) / .35 * 6))], .35)); } });
        FN(1.6, .5, 0, 28, (x, a, b2, n2, P) => { const by = b2 - 1; x.fillStyle = '#30353a'; x.fillRect(a - 3, by, 7, 1); x.fillRect(a - 1, by - 1, 3, 1); x.fillStyle = '#5e5a55'; x.fillRect(a, by - 20, 1, 19); x.fillStyle = '#8e9396'; x.fillRect(a - 1, by - 20, 1, 19);
          x.fillStyle = '#30353a'; x.fillRect(a - 1, by - 23, 2, 3); x.fillStyle = '#8e9396'; x.fillRect(a - 1, by - 24, 1, 1); x.fillStyle = '#c3c8c9'; x.fillRect(a, by - 24, 1, 1); x.fillStyle = '#f4f6f6'; x.fillRect(a - 1, by - 25, 2, 1);   // 麥克風：上一列亮、中間一列網格、下面黑握把
          x.fillStyle = '#30353a'; for (let k = 0; k < 20; k++) x.fillRect(a + 1 + Math.round(Math.sin(k / 19 * Math.PI) * 2), by - 20 + k, 1, 1);
          const p1 = P(1.2, .7, 1); for (let t = 0; t <= 1; t += .05) x.fillRect(Math.round(a + 1 + (p1[0] - a - 1) * t), Math.round(by + (p1[1] - by) * t), 1, 1); });
        if (front) L(.65, .95, 20, 'case'); break;
      }
      case 'tv4': {   // 投影機加布幕（4×1，靠牆）：一張落地的布幕（兩根深灰立柱、上面一根捲軸盒、白色幕面、下緣一根實心深灰捲軸桿），前面一個矮木櫃、上面一台白色短焦投影機（頂上靠布幕那邊一個深色鏡頭圈、側面散熱孔）；晚上布幕亮（夕陽下的海和一艘小船），鏡頭往布幕打一道淡淡的光
        // 背對鏡頭（方向 1、2）：布幕只畫很淡的半透明一片，不要整片擋住房間
        const front = rot === 0 || rot === 3;
        if (front) { const st = B(.12, .04, 3.88, .1, 12, 38, '#5e5a55', { grain: false, backPanel: true });
          D(st, '+v', .12, 3.88, 12, 38, '#f6f4ef'); D(st, '+v', .12, 3.88, 36.6, 38, '#30353a'); D(st, '+v', .12, .2, 12, 38, '#30353a'); D(st, '+v', 3.8, 3.88, 12, 38, '#30353a');
          if (night) { DGW(st, '+v', .24, 3.76, 26, 36.6, '#f6c890'); DGW(st, '+v', .24, 3.76, 21, 26, '#e8907a'); DG(st, '+v', .24, 3.76, 14, 21, '#5a7ac8'); D(st, '+v', 2.6, 3.0, 27.5, 31.5, '#fff0b0'); D(st, '+v', 1.1, 1.6, 17, 18, '#30353a'); D(st, '+v', 1.3, 1.36, 18, 22, '#30353a'); D(st, '+v', .6, 3.4, 20.6, 21.2, '#f6e0b0'); }
          else { D(st, '+v', .24, 3.76, 14, 36.6, '#ecebe6'); D(st, '+v', .24, 3.76, 14, 15, '#d6d4cc'); } }
        else B(.12, .04, 3.88, .1, 12, 38, '#f6f4ef', { grain: false, glass: true, frost: .3 });
        B(.12, .03, 3.88, .12, 12, 14, '#4a4f53', { grain: false });
        B(.02, .03, 3.98, .14, 38, 40.4, '#3d4246', { grain: false }); [.02, 3.86].forEach(u => { B(u, .02, u + .12, .16, 0, 38, '#3d4246', { grain: false }); B(u - .06, .02, u + .18, .5, 0, 1, '#3d4246', { grain: false }); });
        const fd = c2 => front ? c2 : sh(c2, .2), cw = fd('#b07f50');   // 背對鏡頭時木櫃、投影機淡兩成（在半透明的布幕後面）
        const cb = B(1.1, .5, 2.9, .96, 0, 7, cw); D(cb, '+v', 1.16, 1.98, 1, 6, sh(cw, .08)); D(cb, '+v', 2.02, 2.84, 1, 6, sh(cw, .08)); D(cb, '+v', 1.9, 1.94, 3, 4, '#d4a83c'); D(cb, '+v', 2.06, 2.1, 3, 4, '#d4a83c');
        const pj = B(1.45, .52, 2.55, .94, 7, 11.4, fd('#f3efe6'), { grain: false }); D(pj, '+v', 1.45, 2.55, 7, 7.6, fd('#c9c3b8')); T(pj, 1.8, .55, 2.2, .76, '#30353a'); T(pj, 1.86, .58, 2.14, .73, '#4a5a6a'); T(pj, 1.9, .6, 1.97, .66, '#e8f4fc'); [8.2, 9.2, 10.2].forEach(z => D(pj, '+u', .58, .88, z, z + .5, fd('#a8a296'))); D(pj, '+v', 2.24, 2.42, 8.4, 9.4, '#7ac8c0');
        if (front) { let bm = null; parts.push({ t: 'fn', u0: 1.9, v0: .58, u1: 2.1, v1: .7, z0: 11.4, z1: 12, u: 2, v: .64, z: 11.4, draw: (x, a, b2, n2, P) => { bm = P; },
          glow: x => { if (!bm) return; x.save(); x.globalAlpha = .22; poly(x, [bm(2, .66, 11.8), bm(.3, .1, 14), bm(3.7, .1, 14)], '#ffe8c0'); x.restore(); } }); L(2, 1.2, 22, 'screen'); }
        break;
      }
      case 'tv5': {   // 升降捲軸電視（5×1，靠牆）：一個低長櫃（款式色，黑是炭灰、四格抽屜面板），螢幕從櫃子頂上的一條深色細縫裡捲上來（黑色細框）；螢幕關著時一道斜反光，晚上亮（藍色的海和一輪月亮）
        const col = C.a === '黑' ? CHAR : C.main, bd = B(.08, .3, W - .08, .92, 0, 8, col, { grain: false }); D(bd, '+v', .08, W - .08, 0, .8, sh(col, -.3)); D(bd, '+v', .08, .14, 0, 8, sh(col, .2)); for (let i = 0; i < 4; i++) { const a0 = .2 + i * (W - .4) / 4; D(bd, '+v', a0 + .04, a0 + (W - .4) / 4 - .04, 1.5, 7, sh(col, .06)); D(bd, '+v', a0 + (W - .4) / 8 - .2, a0 + (W - .4) / 8 + .2, 4, 4.6, sh(col, -.2)); }
        T(bd, .3, .48, W - .3, .6, '#30353a');
        const sc = B(.55, .5, W - .55, .58, 8, 30, '#30353a', { grain: false });
        DG(sc, '+v', .65, W - .65, 9.4, 29, nt(night, '#4a6ab8', '#262c34')); if (night) { DG(sc, '+v', .65, W - .65, 9.4, 15, '#3a5aa0'); D(sc, '+v', 3.3, 3.7, 22, 26, '#fff0c0'); D(sc, '+v', .9, W - .9, 14.6, 15.2, '#9ec4f0'); } else { for (let t = 0; t < 7; t++) D(sc, '+v', .9 + t * .1, 1.1 + t * .1, 15 + t * 2, 17 + t * 2, '#4a5560'); D(sc, '+v', 3.4, 3.48, 24, 26, '#4a5560'); }
        D(sc, '+v', .55, W - .55, 8, 9.4, '#1f2428');
        if (rot === 0 || rot === 3) L(W / 2, 1.1, 18, 'screen'); break;
      }
      case 'tv6': {   // 古董落地電視（3×1，靠牆）：木箱（寬約高的 1.3 倍，柚木偏亮橘黃、胡桃木深咖啡）、四隻往外斜的錐形細腳；正面大大的圓角映像管（暗灰綠玻璃、左上一道斜亮光，晚上亮），映像管左右各一片拉開一半的木門板（門和螢幕之間一條深縫、黃銅把手），右邊窄控制面板（上下兩顆轉台旋鈕、下面一小塊喇叭網）；頂上一支兔耳天線
        const wd = C.a === '胡桃木' ? '#5e3a22' : '#c48448', front = rot === 0 || rot === 3, U0 = .2, U1 = 2.8;
        [[U0 + .04, .2], [U1 - .16, .2], [U0 + .04, .72], [U1 - .16, .72]].forEach(([u, v]) => { B(u, v, u + .12, v + .1, 3, 6, sh(wd, -.15)); B(u + (u < 1 ? -.03 : .07), v, u + (u < 1 ? .03 : .13), v + .06, 0, 3, sh(wd, -.15)); });
        const bx = B(U0, .1, U1, .9, 6, 28, wd); B(U0 - .04, .06, U1 + .04, .94, 28, 29.2, sh(wd, .12)); D(bx, '+v', U0, U0 + .05, 6, 28, sh(wd, .2));
        D(bx, '+v', .3, .52, 9, 26, sh(wd, .1)); D(bx, '+v', 2.06, 2.28, 9, 26, sh(wd, .1)); D(bx, '+v', .52, .56, 9, 26, '#30353a'); D(bx, '+v', 2.02, 2.06, 9, 26, '#30353a'); D(bx, '+v', .34, .37, 16, 18, '#d4a83c'); D(bx, '+v', 2.21, 2.24, 16, 18, '#d4a83c');
        D(bx, '+v', 2.36, 2.72, 8, 26, sh(wd, -.08)); [[22.5, 25.5], [17.5, 20.5]].forEach(([z0, z1]) => { D(bx, '+v', 2.46, 2.62, z0, z1, '#30353a'); D(bx, '+v', 2.46, 2.5, z1 - 1, z1, '#8e8a84'); }); D(bx, '+v', 2.42, 2.66, 9, 15, '#c9b48a'); for (let z = 9.8; z < 15; z += 1.6) D(bx, '+v', 2.42, 2.66, z, z + .6, '#a89470');
        let scr = null; const screen = (x, P, lit) => { const pts = [[.6, 10], [.64, 9], [1.92, 9], [1.96, 10], [1.96, 24], [1.92, 25], [.64, 25], [.6, 24]].map(([u, z]) => P(u, .9, z)); poly(x, pts, lit ? '#a8c8e8' : '#3e4c48'); if (lit) poly(x, [P(.7, .9, 11), P(1.86, .9, 11), P(1.86, .9, 23), P(.7, .9, 23)], '#c4dcf2'); else { const a0 = P(.7, .9, 23.5), a1 = P(.9, .9, 20.5); line(x, a0[0], a0[1], a1[0], a1[1], '#6a7c78'); line(x, a0[0] + 1, a0[1], a1[0] + 1, a1[1], '#5a6c68'); } };
        parts.push({ t: 'fn', u0: .6, v0: .9, u1: 1.96, v1: .95, z0: 9, z1: 25, u: 1.28, v: .92, z: 9, draw: (x, a, b2, n2, P) => { if (!front) return; scr = P; screen(x, P, false); }, glow: x => { if (scr) screen(x, scr, true); } });
        FN(1.4, .5, 29.2, 9, (x, a, b2) => { x.fillStyle = '#3d4246'; x.fillRect(a - 1, b2 - 2, 3, 2); x.fillStyle = '#c3c8c9'; for (let k = 1; k <= 6; k++) { x.fillRect(a - Math.round(k * .8), b2 - 2 - k, 1, 1); x.fillRect(a + 1 + Math.round(k * .8), b2 - 2 - k, 1, 1); } x.fillStyle = '#ffffff'; x.fillRect(a - 5, b2 - 8, 1, 1); x.fillRect(a + 6, b2 - 8, 1, 1); });
        if (front) L(1.28, 1.3, 18, 'screen'); break;
      }
      case 'tv7': {   // 全息投影台（2×2）：一座有高度的圓台座（約 45 公分，兩階、款式色），頂上一圈藍色光圈、中間深色鏡面，往上散開一道淡藍光錐；光錐裡浮著一隻半透明的藍色立體茱莉鴨（約一個人上半身高），晚上台座光圈和茱莉鴨都亮
        const pal = C.a === '霧黑' ? ['#6a6e74', '#4a4e54', '#3a3e44'] : ['#f3f5f5', '#d6dadb', '#a8aeb1']; let at = null;
        const cone = (x, a, top, al) => { x.save(); x.fillStyle = '#9cd8ff'; for (let k = 0; k < 30; k++) { const hw = 11 + k * .3; x.globalAlpha = al * (1 - k / 32); x.fillRect(Math.round(a - hw), top - k, Math.round(hw * 2) + 1, 1); } x.restore(); };   // 光錐（第三版）：下窄上寬、越往上越淡
        parts.push({ t: 'fn', u0: .05, v0: .05, u1: 1.95, v1: 1.95, z0: 0, z1: 40, u: 1, v: 1, z: 0, hit: hitR(.05, .05, 1.95, 1.95, 38), draw: (x, a, b2) => { at = [a, b2]; const by = b2 - 1;
          tube(x, a, by, 19, 9.5, 2, pal); fe(x, a, by - 2, 19, 9.5, pal[0]); tube(x, a, by - 2, 17, 8.5, 7, pal); band(x, a, by - 2, 17, 8.5, 6, 1, [sh(pal[0], .1), pal[0], pal[1]]); fe(x, a, by - 9, 17, 8.5, pal[0]);
          fe(x, a, by - 9, 12, 6, '#4a9ad8'); fe(x, a, by - 9, 11, 5.2, C.a === '霧黑' ? '#262a30' : '#3a4048'); fe(x, a, by - 9.6, 7, 2.6, C.a === '霧黑' ? '#30353a' : '#4a525a');
          cone(x, a, by - 9, .2); holoDuck(x, a, by - 13, false); },
          glow: x => { if (!at) return; const [a, b2] = at, by = b2 - 1; hwGlow(x, a, by - 9, 12, '90,170,255', .45); fe(x, a, by - 9, 12, 6, '#7fd0ff'); fe(x, a, by - 9, 11, 5.2, '#262a30'); cone(x, a, by - 9, .28); holoDuck(x, a, by - 13, true); } });
        L(1, 1, 10, 'screen'); break;
      }
      // ===== 2026-12-04 一般家具擴充・第 3 批：床、燈 =====
      case 'bed5': {   // 和室被褥（2×4，四個方向）：直接鋪在地上的白色墊被（薄薄一層、側邊看得到），上面蓋一條款式色的厚棉被（靠枕頭那頭摺一截、被面淡淡的格紋），枕頭是小小的米色蕎麥枕（中間一條綁帶）
        const fc = C.main;
        const mt = B(.12, .1, W - .12, H - .1, 0, 2.4, '#f6f3ec', { grain: false }); D(mt, '+v', .12, W - .12, 0, .8, '#ddd7cb'); D(mt, '+u', .1, H - .1, 0, .8, '#ddd7cb');
        const cv = B(.16, 1.35, W - .16, H - .22, 2.4, 5, fc, { grain: false }); [.75, 1.25].forEach(u => T(cv, u - .02, 1.35, u + .02, H - .22, sh(fc, .14))); [2.1, 2.85].forEach(v => T(cv, .16, v - .02, W - .16, v + .02, sh(fc, .14)));
        B(.16, .95, W - .16, 1.2, 2.4, 5.4, '#f6f3ec', { grain: false }); B(.16, 1.2, W - .16, 1.35, 2.4, 5.6, sh(fc, .3), { grain: false });   // 棉被靠枕頭那頭摺回一截，露出白色的那面
        const pw = B(.55, .28, W - .55, .8, 2.4, 4.4, '#e2d6b8', { grain: false }); T(pw, W / 2 - .05, .28, W / 2 + .05, .8, '#b8a888');
        break;
      }
      case 'bed6': {   // 吊床（3×1，直放橫放；第二版，審稿：像排隊用的紅龍柱）：兩根木柱（底下一塊小木座），中間一張有寬度的布吊床——寬約長的三分之一、往中間凹像一艘小獨木舟，條紋順著長邊、跟著弧度彎，內側亮、靠鏡頭那一邊下緣一條暗邊看得出厚度；兩頭各一根木撐桿橫跨布寬，撐桿到柱頂四條細繩像扇子收在一點
        const wd = '#9a6a40', st = C.a === '藍白條' ? ['#4a7cc4', '#f3efe6'] : C.a === '米' ? ['#d8c8a4', '#efe6d2'] : ['#c8432f', '#f3efe6'], edge = C.a === '米' ? '#a8946a' : sh(st[0], -.3);
        [[.08, .38], [W - .24, .38]].forEach(([u, v]) => { B(u - .04, v - .06, u + .2, v + .3, 0, 1.4, sh(wd, -.1)); B(u, v, u + .16, v + .18, 1.4, 22, wd); B(u - .01, v - .01, u + .17, v + .19, 22, 23, sh(wd, .15)); });
        const U0 = .55, U1 = W - .55, V0 = .18, V1 = .82, zf = (t, sx) => 15 - 7.5 * Math.sin(t * Math.PI) - 2.6 * Math.sin(t * Math.PI) * (1 - (2 * sx - 1) ** 2);
        parts.push({ t: 'fn', u0: .3, v0: .15, u1: W - .3, v1: .85, z0: 6, z1: 22, u: W / 2, v: .5, z: 6, hit: hitR(.3, .15, W - .3, .85, 22), draw: (x, a, b2, n2, P) => {
          const Q = (t, sx, dz = 0) => P(U0 + (U1 - U0) * t, V0 + (V1 - V0) * sx, zf(t, sx) + dz), near = P(1, .9, 10)[1] > P(1, .1, 10)[1] ? 1 : 0;
          [[.24, U0], [W - .24, U1]].forEach(([up, ue]) => [0, .33, .67, 1].forEach(sx => { const p0 = P(up, .47, 21.5), p1 = Q(ue === U0 ? 0 : 1, sx); line(x, p0[0], p0[1], p1[0], p1[1], '#c9b48a'); }));
          const NT = 26, NS = C.a === '米' ? 8 : 4, cells = []; for (let i = 0; i < NT; i++) for (let k = 0; k < NS; k++) { const t0 = i / NT, t1 = (i + 1) / NT, s0 = k / NS, s1 = (k + 1) / NS, pts = [Q(t0, s0), Q(t1, s0), Q(t1, s1), Q(t0, s1)]; cells.push({ pts, y: pts.reduce((m, p) => m + p[1], 0) / 4, col: k % 2 ? st[1] : st[0], k }); }   // 紅白、藍白：四條 2px 寬的直條紋（第三版審稿：八條細的像網子）
          for (let i = 0; i < NT; i++) { const t0 = i / NT, t1 = (i + 1) / NT; poly(x, [Q(t0, near), Q(t1, near), Q(t1, near, -1.2), Q(t0, near, -1.2)], edge); }
          cells.sort((p, q) => p.y - q.y).forEach(c2 => poly(x, c2.pts, NS === 8 && (c2.k === 3 || c2.k === 4) ? sh(c2.col, .12) : c2.col));
          [0, 1].forEach(t => { const e0 = Q(t, 0), e1 = Q(t, 1); line(x, e0[0], e0[1], e1[0], e1[1], '#7a4a2a'); });
          const pp = Q(.16, .5, 1).map(Math.round); x.fillStyle = '#f6f3ec'; x.fillRect(pp[0] - 2, pp[1] - 2, 5, 2); x.fillStyle = '#d6d0c4'; x.fillRect(pp[0] - 2, pp[1], 5, 1); } });
        break;
      }
      case 'bed7': {   // 閣樓床（3×4，四個方向）：款式色的木架（四根立柱、上面一層床板、四周護欄、右側一座梯子），上面床墊、被子、枕頭；下面靠床頭那邊一張書桌（檯燈、一台筆電、一疊書）和一張椅子
        const fr = C.a === '黑' ? CHAR : C.a === '白' ? '#ece7dc' : '#c9a072', bl = C.a === '白' ? '#6f8fa8' : '#7d9a8c';
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: 0, z1: .1, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => { x.save(); x.globalAlpha = .14; poly(x, [P(.2, .2, 0), P(W - .1, .2, 0), P(W - .1, H - .1, 0), P(.2, H - .1, 0)], '#281c12'); x.restore(); } });   // 床底那塊地面影子深一點
        [[0, 0], [W - .16, 0], [0, H - .16], [W - .16, H - .16]].forEach(([u, v]) => B(u, v, u + .16, v + .16, 0, 32, fr));
        const pf = B(.02, .02, W - .02, H - .02, 22, 24, fr); D(pf, '+v', .02, W - .02, 22, 22.6, sh(fr, -.2));
        B(.14, .14, W - .14, H - .14, 24, 27.5, '#f3efe6', { grain: false }); B(.12, 1.7, W - .12, H - .12, 26, 28.4, bl, { grain: false }); B(.12, 1.3, W - .12, 1.7, 26, 28.9, sh(bl, .3), { grain: false });
        B(.5, .3, W - .5, .95, 27.5, 29.6, '#f6f3ec', { grain: false });
        [[0, 0, W, .1], [0, H - .1, W, H], [0, 0, .1, H], [W - .1, 0, W, 2.4]].forEach(([a0, b0, a1, b1]) => { [B(a0, b0, a1, b1, 30.4, 31.6, fr), B(a0, b0, a1, b1, 26.6, 27.4, fr)].forEach(rb => { if (C.a === '白') { ['+v', '-v'].forEach(fc => D(rb, fc, a0, a1, rb.z0, rb.z0 + .5, '#c4beb2')); ['+u', '-u'].forEach(fc => D(rb, fc, b0, b1, rb.z0, rb.z0 + .5, '#c4beb2')); } }); });   // 白款護欄下緣一條淺灰線
        [2.6, 3.4].forEach(v => B(W - .1, v, W, v + .1, 0, 31.6, fr)); for (let z = 3; z < 24; z += 3.6) B(W - .1, 2.6, W, 3.5, z, z + .8, sh(fr, .1));
        legs(.25, .3, W - .25, 1.3, 13, sh(fr, -.08), .08); const dk = B(.2, .25, W - .2, 1.35, 13, 14.2, fr); D(dk, '+v', .3, W - .3, 11.6, 13, sh(fr, -.1));
        B(.4, .4, 1.2, .9, 14.2, 14.8, '#4a4f53', { grain: false }); B(.4, .36, 1.2, .44, 14.8, 19, '#3d4246', { grain: false }); D(B(.42, .37, 1.18, .43, 15.2, 18.6, '#3d4246', { grain: false }), '+v', .46, 1.14, 15.4, 18.4, nt(night, '#9ec4f0', '#5a6b76'));
        [[1.6, '#a8473c'], [1.74, '#45557a'], [1.88, '#c9a54e']].forEach(([u, c2]) => B(u, .45, u + .12, .85, 14.2, 17.4, c2, { grain: false }));
        B(2.3, .4, 2.5, .6, 14.2, 15, '#4a4f53', { grain: false }); B(2.37, .47, 2.43, .53, 15, 19, '#5e5a55', { grain: false }); FN(2.4, .5, 19, 5, (x, a, b2, nt2) => shade(x, a, b2, 3, 5, 4, '#efe2c4', nt2)); L(2.4, .5, 19.5, 'dim');
        chair(1.1, 1.8, '-v', fr === CHAR ? '#8a5a36' : fr, '#c8432f');
        break;
      }
      case 'bed8': {   // 雕花紅眠床（4×4，四個方向，床頭朝 -v；第二版，審稿：像紅色嬰兒床、籠子、貨櫃）：台灣古早大床——款式色（朱漆／原木）的床台（正面一排金色雕花），四根立柱撐一塊頂蓋（金邊）
        // 床頭板、兩片側板都是同一套花窗格（深色底、亮色格線、交叉點金）；靠鏡頭那片側板只到床墊高，上面留一根雕花橫樑，另一片畫滿；背對鏡頭時床頭板背面也有框線
        // 敞開的正面頂上一塊往下垂的眉板（一排金色雕花、正中一朵金色主花紋、兩端往下翹的金色雀替），兩邊從眉板垂下米白布簾（直褶紋、半高處紅繩收成沙漏形、下擺散開）；床頭內側、靠鏡頭那一邊一盞小油燈（晚上亮，照在床褥上；頂蓋、側板擋得到它的光）
        const wd = C.a === '原木' ? '#a8784a' : '#a8322a', gd = '#d4a83c', dk = sh(wd, -.28), ln = sh(wd, .25), nearR = rot === 0 || rot === 1;
        const lattice = (bx, fc, a0, a1, z0, z1) => { D(bx, fc, a0, a1, z0, z1, dk); const zs = [], as = []; for (let z = z0 + 1.2; z < z1 - .6; z += 2.6) zs.push(z); for (let a = a0 + .12; a < a1 - .06; a += .26) as.push(a);
          zs.forEach(z => D(bx, fc, a0, a1, z, z + .8, ln)); as.forEach(a => D(bx, fc, a, a + .07, z0, z1, ln)); zs.forEach(z => as.forEach(a => D(bx, fc, a, a + .07, z, z + .8, gd))); };
        // 外面看得到的板子（第三版審稿：背對鏡頭像素面大紅箱子）：最下面一條 3px 床裙雕花帶，上面分三格，每格 1px 金框、中間六成一塊花窗格，中間那格再壓一朵金色主花紋（呼應頂蓋的菱形）
        const framed = (bx, fc, a0, a1, z0, z1) => { D(bx, fc, a0, a1, z0, z0 + 3, dk); for (let a = a0 + .1; a < a1 - .3; a += .45) { D(bx, fc, a, a + .3, z0 + .6, z0 + 2.4, gd); D(bx, fc, a + .1, a + .2, z0 + 1.2, z0 + 1.8, dk); }
          const c0 = z0 + 3.6, w = (a1 - a0) / 3; for (let k = 0; k < 3; k++) { const p0 = a0 + k * w + .04, p1 = a0 + (k + 1) * w - .04, iw = (p1 - p0) * .2, ih = (z1 - c0) * .2;
            D(bx, fc, p0, p1, c0, z1, gd); D(bx, fc, p0 + .07, p1 - .07, c0 + 1, z1 - 1, wd); lattice(bx, fc, p0 + iw, p1 - iw, c0 + ih, z1 - ih);
            if (k === 1 && z1 - c0 > 10) { const m = (p0 + p1) / 2, mz = (c0 + z1) / 2; D(bx, fc, m - .34, m + .34, mz - 1.6, mz + 1.6, gd); D(bx, fc, m - .2, m + .2, mz - 2.6, mz + 2.6, gd); D(bx, fc, m - .2, m + .2, mz - 1, mz + 1, dk); D(bx, fc, m - .06, m + .06, mz - .5, mz + .5, '#e8432f'); } } };
        const base = B(.05, .3, W - .05, H - .05, 1.4, 9, wd); D(base, '+v', .2, W - .2, 3, 7.4, dk); for (let a = .35; a < W - .4; a += .45) { D(base, '+v', a, a + .3, 4, 6.4, gd); D(base, '+v', a + .1, a + .2, 4.6, 5.8, dk); } D(base, '+u', .3, H - .05, 3, 7.4, dk); D(base, '-u', .3, H - .05, 3, 7.4, dk);
        [[.1, .35], [W - .4, .35], [.1, H - .3], [W - .4, H - .3]].forEach(([u, v]) => B(u, v, u + .3, v + .25, 0, 1.4, sh(wd, -.15)));
        B(.25, .5, W - .25, H - .25, 9, 11, '#efe6d2', { grain: false }); const qt = B(.25, 1.9, W - .25, H - .25, 10.4, 12.4, '#c8432f', { grain: false }); for (let a = .6; a < W - .4; a += .6) for (let b = 2.2; b < H - .4; b += .55) T(qt, a, b, a + .12, b + .12, '#e8c35a'); B(.25, 1.5, W - .25, 1.9, 10.4, 12.8, '#e86a5a', { grain: false });
        [1.0, W - 1.6].forEach(u => { const pw = B(u, .55, u + .6, 1.1, 11, 13, '#f3ead8', { grain: false }); T(pw, u + .2, .7, u + .4, .95, '#c8432f'); });
        const hb = B(.05, .05, W - .05, .3, 9, 38.6, wd, { backPanel: true }); lattice(hb, '+v', .15, W - .15, 12, 35.6); D(hb, '+v', .05, W - .05, 9, 10.4, gd);
        framed(hb, '-v', .2, W - .2, 9, 36.6); D(hb, '-v', .05, .2, 9, 38.6, gd); D(hb, '-v', W - .2, W - .05, 9, 38.6, gd);
        [[.05, .25, !nearR], [W - .25, W - .05, nearR]].forEach(([u0, u1, near]) => { const top = near ? 17 : 34.6, sp = B(u0, .3, u1, H - .3, 9, top, wd), out = u0 < W / 2 ? '-u' : '+u'; framed(sp, out, .4, H - .4, 9, top - .4); lattice(sp, out === '-u' ? '+u' : '-u', .4, H - .4, near ? 10.4 : 10, top - .6);
          const bm = B(u0, .3, u1, H - .3, 34.6, 38.6, wd); ['+u', '-u'].forEach(fc => { D(bm, fc, .3, H - .3, 37.8, 38.6, gd); for (let v = .5; v < H - .5; v += .4) D(bm, fc, v, v + .2, 35.4, 37.2, ln); }); });
        [[.05, .05], [W - .25, .05], [.05, H - .3], [W - .25, H - .3]].forEach(([u, v]) => B(u, v, u + .2, v + .25, 9, 38.6, sh(wd, .05)));
        const rf = B(-.1, -.1, W + .1, H + .1, 37.4, 40.6, wd, { topPanel: true }); [['+v', W], ['-v', W], ['+u', H], ['-u', H]].forEach(([fc, L2]) => { D(rf, fc, -.1, L2 + .1, 39.4, 40, gd); D(rf, fc, -.1, L2 + .1, 37.4, 38.2, sh(wd, -.18)); for (let a = .05; a < L2; a += .3) D(rf, fc, a, a + .07, 37.4, 38.2, gd); }); T(rf, .1, .1, W - .1, H - .1, sh(wd, .14)); T(rf, .22, .22, W - .22, H - .22, gd); T(rf, .3, .3, W - .3, H - .3, sh(wd, -.06)); T(rf, W / 2 - .35, H / 2 - .35, W / 2 + .35, H / 2 + .35, gd); T(rf, W / 2 - .22, H / 2 - .22, W / 2 + .22, H / 2 + .22, sh(wd, -.06)); T(rf, W / 2 - .08, H / 2 - .08, W / 2 + .08, H / 2 + .08, gd); [[.6, .6], [W - .6, .6], [.6, H - .6], [W - .6, H - .6]].forEach(([u, v]) => T(rf, u - .1, v - .1, u + .1, v + .1, gd));   // 頂蓋四邊往外凸一點、往下垂，垂下那一條每隔 3px 一顆金
        const vl = B(.05, H - .3, W - .05, H - .1, 32.4, 38.6, wd, { frontPanel: true }); D(vl, '+v', .05, W - .05, 37.8, 38.6, gd); for (let a = .35; a < W - .35; a += .32) { if (Math.abs(a + .1 - W / 2) < .45) continue; D(vl, '+v', a, a + .2, 34.6, 37, gd); D(vl, '+v', a + .06, a + .14, 35.4, 36.2, dk); }
        D(vl, '+v', W / 2 - .3, W / 2 + .3, 34.2, 37.4, gd); D(vl, '+v', W / 2 - .18, W / 2 + .18, 35, 36.6, dk); D(vl, '+v', W / 2 - .06, W / 2 + .06, 35.4, 36.2, '#e8432f'); D(vl, '-v', .05, W - .05, 37.8, 38.6, gd);
        [[.25, .7, 1], [W - .7, W - .25, -1]].forEach(([a0, a1, s2]) => { B(a0, H - .3, a1, H - .14, 31.2, 32.4, gd, { frontPanel: true, grain: false }); const e0 = s2 > 0 ? a0 : a1 - .22; B(e0, H - .3, e0 + .22, H - .14, 29.8, 31.2, gd, { frontPanel: true, grain: false }); });
        [.5, W - .5].forEach(m => { [[32.4, 29.5, .3], [29.5, 25.5, .2], [25.5, 22.5, .11], [20.6, 17, .12], [17, 13.5, .21], [13.5, 10.6, .32]].forEach(([z1, z0, hw]) => { const cb = B(m - hw, H - .42, m + hw, H - .32, z0, z1, '#f3ead8', { grain: false, frontPanel: true }); for (let a = m - hw + .04; a < m + hw - .02; a += .1) D(cb, '+v', a, a + .045, z0, z1, '#d8ccb4'); });
          const tb = B(m - .1, H - .44, m + .1, H - .3, 20.6, 22.6, '#c8432f', { grain: false, frontPanel: true }); D(tb, '+v', m - .03, m + .03, 21.2, 22, gd); });
        const lu = nearR ? W - .62 : .62; let ol = null; parts.push({ t: 'fn', occ: true, u0: lu - .1, v0: .5, u1: lu + .1, v1: .7, z0: 12.4, z1: 18, u: lu, v: .6, z: 12.4, draw: (x, a, b2) => { ol = [a, b2]; x.fillStyle = '#b8892e'; x.fillRect(a - 1, b2 - 1, 3, 1); x.fillStyle = '#e8f0f2'; x.fillRect(a - 1, b2 - 4, 2, 3); x.fillStyle = '#f2a040'; x.fillRect(a, b2 - 3, 1, 1); },
          glow: x => { if (!ol) return; hwGlow(x, ol[0], ol[1] - 3, 7, '255,200,120', .5); litDot(x, ol[0], ol[1] - 3, '#ffd27a'); } });
        L(nearR ? W - 1.1 : 1.1, 1.2, 12, 'dim'); break;
      }
      case 'bed9': {   // 浣熊大王的國王床（4×4，四個方向，床頭朝 -v；第二版）：金色床座、款式色的絨布床裙；高高的絨布床頭（拉扣、金框，背面也有金框和兩道線），床頭正中上方一頂大金皇冠（三個尖、尖端珍珠、正中 2×2 紅寶石、兩邊藍寶石；背對鏡頭時只畫金色的背面）
        // 床上：兩顆白枕頭、中間靠著一隻小浣熊大王玩偶（灰臉黑眼罩白嘴邊、頭上小皇冠），前面一條灰黑條紋的浣熊尾巴長抱枕；床罩是一件披風（款式色、金邊花紋，超出床墊往下垂、下擺一點波浪），靠枕頭那頭和床尾一圈白毛邊（白毛上一小簇一小簇的黑斑）
        const vel = c === 1 ? '#5a3a6a' : '#a8322a', gd = '#d4a83c', front = rot === 0 || rot === 3;
        const tufts = (bx, a0, a1, b0, b1) => { for (let a = a0 + .15; a < a1 - .1; a += .42) { const b = b0 + (b1 - b0) * (.3 + hash(a * 10 | 0, 7) * .4); T(bx, a, b, a + .07, b + .06, '#3a3840'); T(bx, a + .07, b + .03, a + .11, b + .07, '#8e8a90'); } };
        [[.12, .45], [W - .4, .45], [.12, H - .35], [W - .4, H - .35]].forEach(([u, v]) => B(u, v, u + .28, v + .28, 0, 2.6, gd));
        const sk = B(.14, .44, W - .14, H - .14, 2.6, 8, vel, { grain: false }); D(sk, '+v', .14, W - .14, 2.6, 3.2, gd); D(sk, '+u', .44, H - .14, 2.6, 3.2, gd); D(sk, '-u', .44, H - .14, 2.6, 3.2, gd);
        B(.2, .5, W - .2, 1.6, 8, 11, '#f3efe6', { grain: false });
        const cp = B(.1, 1.6, W - .1, H - .08, 7, 12, vel, { grain: false }); T(cp, .1, 1.55, W - .1, 1.63, gd); T(cp, .1, 1.55, .18, H - .08, gd); T(cp, W - .18, 1.55, W - .1, H - .08, gd); for (let a = .6; a < W - .4; a += .7) for (let b = 2.1; b < H - .7; b += .6) { T(cp, a, b, a + .1, b + .1, gd); T(cp, a + .03, b + .03, a + .07, b + .07, sh(vel, .25)); }
        ['+u', '-u'].forEach(fc => { D(cp, fc, 1.55, H - .08, 11.2, 12, gd); for (let b = 1.6; b < H - .1; b += .24) D(cp, fc, b, b + .12, 7, 7.6, sh(vel, -.25)); }); for (let a = .15; a < W - .1; a += .24) D(cp, '+v', a, a + .12, 7, 7.6, '#d8d2c6');
        T(cp, .1, H - .5, W - .1, H - .08, '#f6f3ec'); D(cp, '+v', .1, W - .1, 7.6, 12, '#f6f3ec'); tufts(cp, .1, W - .1, H - .48, H - .12); for (let a = .3; a < W - .2; a += .5) D(cp, '+v', a, a + .07, 9 + hash(a * 10 | 0, 3) * 2, 10.2 + hash(a * 10 | 0, 3) * 2, '#3a3840');
        const fur = B(.1, 1.3, W - .1, 1.6, 9.6, 12.6, '#f6f3ec', { grain: false }); tufts(fur, .1, W - .1, 1.32, 1.58);
        [1.0, W - 1.7].forEach(u => B(u, .6, u + .7, 1.15, 11, 13.6, '#fbf9f4', { grain: false }));
        const bo = B(.8, 1.05, W - .75, 1.3, 11, 13, '#8e8a90', { grain: false }); for (let a = .95; a < W - .85; a += .36) { T(bo, a, 1.05, a + .16, 1.3, '#3a3840'); D(bo, '+v', a, a + .16, 11, 13, '#3a3840'); }
        B(.6, 1.1, .8, 1.25, 11.3, 12.6, '#8e8a90', { grain: false }); B(W - .75, 1.07, W - .55, 1.28, 11.1, 12.9, '#2a282e', { grain: false });   // 浣熊尾巴（第三版審稿：像毛毛蟲）：一頭收細、另一頭黑色尾巴尖
        FN(W / 2, .9, 11, 12, (x, a, b2) => bufO(x, a, b2 - 1, put => {   // 小浣熊大王玩偶（照 avatar.js 浣熊大王：灰臉、黑眼罩、白嘴邊、黑鼻子、尖耳朵、頭上小金皇冠）
          ['..Y.Y.Y..', '..YYYYY..', 'gg.....gg', 'gGGGGGGGg', 'GkkGGGkkG', 'kekkGkkek', 'GkkwwwkkG', '.GwwkwwG.', '..GwwwG..', '.ggrrrgg.', '.ggrrrgg.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 4, j - 11, { g: '#7c7984', G: '#a8a5b0', k: '#2f2d35', e: '#ffffff', w: '#f6f4f0', Y: '#e8c35a', r: vel }[ch]); })); }, '#4a4650'));
        const hb = B(.1, .12, W - .1, .4, 2.6, 26, vel, { backPanel: true }); D(hb, '+v', .1, W - .1, 24.6, 26, gd); D(hb, '+v', .1, .22, 2.6, 26, gd); D(hb, '+v', W - .22, W - .1, 2.6, 26, gd); for (let z = 15; z < 24; z += 3) for (let a = .6; a < W - .5; a += .5) D(hb, '+v', a + (z % 2 ? .25 : 0), a + .06 + (z % 2 ? .25 : 0), z, z + .8, sh(vel, -.25));
        D(hb, '-v', .1, W - .1, 24.6, 26, gd); D(hb, '-v', .1, .22, 2.6, 26, gd); D(hb, '-v', W - .22, W - .1, 2.6, 26, gd); [10, 18].forEach(z => D(hb, '-v', .3, W - .3, z, z + .8, sh(vel, .2)));
        [.1, W - .32].forEach(u => { B(u, .1, u + .22, .42, 2.6, 27, gd, { backPanel: true }); B(u + .03, .13, u + .19, .39, 27, 29, '#f6d77a', { backPanel: true }); });
        parts.push({ t: 'fn', backPanel: true, u0: 1, v0: .22, u1: 3, v1: .3, z0: 26, z1: 42, u: 2, v: .26, z: 26, draw: (x, a, b2, n2, P) => { const v = .26, Q = (u, z) => P(u, v, z), U = u => W / 2 + (u - 2);
          poly(x, [Q(U(1.05), 26), Q(U(2.95), 26), Q(U(2.95), 31.5), Q(U(1.05), 31.5)], '#c48d2b'); poly(x, [Q(U(1.05), 31.5), Q(U(1.33), 38), Q(U(1.6), 31.5)], '#e8c35a'); poly(x, [Q(U(1.6), 31.5), Q(U(2), 41), Q(U(2.4), 31.5)], '#f6d77a'); poly(x, [Q(U(2.4), 31.5), Q(U(2.67), 38), Q(U(2.95), 31.5)], '#e8c35a');
          poly(x, [Q(U(1.05), 30.6), Q(U(2.95), 30.6), Q(U(2.95), 31.5), Q(U(1.05), 31.5)], '#f8dc7c'); poly(x, [Q(U(1.05), 26), Q(U(2.95), 26), Q(U(2.95), 26.8), Q(U(1.05), 26.8)], '#94691c');
          [[1.33, 38.6], [2, 41.6], [2.67, 38.6]].forEach(([u, z]) => { const p = Q(U(u), z).map(Math.round); x.fillStyle = '#fff3d0'; x.fillRect(p[0] - 1, p[1] - 1, 2, 2); });
          if (front) [[2, 28.8, '#b33a2f', 2], [1.5, 28.8, '#3f6fb3', 1], [2.5, 28.8, '#3f6fb3', 1]].forEach(([u, z, cc, n]) => { const p = Q(U(u), z).map(Math.round); x.fillStyle = cc; x.fillRect(p[0] - (n > 1 ? 1 : 0), p[1] - (n > 1 ? 1 : 0), n, n); if (n > 1) { x.fillStyle = '#ffffff'; x.fillRect(p[0] - 1, p[1] - 1, 1, 1); } });
          else { const p0 = Q(U(1.2), 28.6), p1 = Q(U(2.8), 28.6); line(x, p0[0], p0[1], p1[0], p1[1], '#a77f25'); } } });
        break;
      }
      case 'bed10': {   // 青江菜船長的船床（4×4，四個方向，船頭朝 -v；第二版）：整張床是一艘小木船——船身（海軍藍／原木，兩道深一階的船板線、一條白色腰線、頂上 2px 亮木色船舷、左上一條更亮），船頭尖、船尾平；船裡白床墊、兩顆白枕頭、中間一顆綠色青江菜葉子抱枕；床尾一條摺起來的藍白細條紋被（靠枕頭那頭往下摺、被緣一條亮線）
        // 船頭一根柱子頂一個木頭舵盤（乾淨的圓：外圈 1px 亮木色、8 根輪輻、2×2 金軸心、外面 8 個握把），舵盤上掛一頂白頂黑簷的船長帽；船尾掛一個紅白救生圈
        const hull = c === 1 ? '#b07f50' : '#34476e', rail = '#d8b07e', oc = sh(hull, -.45), nav = '#34476e';
        const half = v => { const t = (v - .15) / (H - .3); return t < .45 ? (W / 2 - .2) * Math.sqrt(Math.max(0, t / .45)) * (1 - .15 * (1 - t / .45)) : W / 2 - .2; };
        const deck = (P, z, f) => { const L2 = [], R2 = []; for (let k = 0; k <= 20; k++) { const v = .15 + (H - .3) * k / 20, w = half(v) * f; L2.push(P(W / 2 - w, v, z)); R2.push(P(W / 2 + w, v, z)); } return L2.concat(R2.reverse()); };
        const quad = (Q, u0, v0, u1, v1, z, cc, g) => poly(g, [Q(u0, v0, z), Q(u1, v0, z), Q(u1, v1, z), Q(u0, v1, z)], cc);
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: 0, z1: 13, u: W / 2, v: H / 2, z: 0, hit: hitR(.1, .1, W - .1, H - .1, 13), draw: (x, a, b2, n2, P) => outP(x, P, [.1, .1, W - .1, H - .1, 0, 16], oc, (g, Q) => {
          for (let z = 1; z < 12; z++) { const f = .84 + .16 * z / 12, pts = deck(Q, z, f), xs = pts.map(p => p[0]), mn = Math.min(...xs), w = Math.max(...xs) - mn, col = z >= 11 ? rail : z >= 9 && z < 10.4 ? '#f3efe6' : z === 4 || z === 7 ? sh(hull, -.22) : hull;
            poly(g, pts, col); g.save(); g.beginPath(); g.rect(mn + w * .62, -9999, 99999, 99999); g.clip(); poly(g, pts, sh(col, -.16)); g.restore(); }
          const top = deck(Q, 12, 1); poly(g, top, sh(rail, .35)); g.save(); g.translate(1, 1); poly(g, top, rail); g.restore(); poly(g, deck(Q, 12, .9), sh(rail, -.3)); poly(g, deck(Q, 12, .86), '#f6f3ec');
          const b0 = 2.3, b1 = H - .55; for (let v = b0, k = 0; v < b1; v += .13, k++) quad(Q, .7, v, W - .7, Math.min(b1, v + .13), 12.6, k % 2 ? '#f6f3ec' : nav, g);
          quad(Q, .7, b0, W - .7, b0 + .3, 12.9, '#fbf9f4', g); quad(Q, .7, b0 + .3, W - .7, b0 + .36, 12.9, sh(nav, -.2), g); quad(Q, .7, b0, W - .7, b0 + .06, 12.95, '#ffffff', g);
          [[1.0, 1.75], [2.25, 3.0]].forEach(([u0, u1]) => { quad(Q, u0, 1.0, u1, 1.6, 13.6, '#ffffff', g); poly(g, [Q(u0, 1.6, 12), Q(u1, 1.6, 12), Q(u1, 1.6, 13.6), Q(u0, 1.6, 13.6)], '#e2ddd2'); });
          wallDisc(g, Q, W / 2, H - .12, 7.2, 4, 4.2, (ex, ez, e, fr) => { if (!fr || e < .3) return null; const an = Math.atan2(ez, ex); return Math.floor((an + Math.PI) / (Math.PI / 4)) % 2 ? '#f6f3ec' : '#d8463a'; });
        }) });
        FN(W / 2, 1.3, 13.6, 5, (x, a, b2) => bufO(x, a, b2 - 1, put => {   // 青江菜葉子抱枕（第三版審稿：圓的像高麗菜）：一片長長的湯匙形深綠葉子橫躺在枕頭上、亮綠葉脈，接一截白色菜梗
          ['..ggGGg.....', '.gGGGGGg....', 'gGlllllllwww', '.gGGGGGgwWWw', '..gggggg....'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 6, j - 5, { g: '#256b31', G: '#3f8a4a', l: '#8ab86a', w: '#e8f0d8', W: '#c8dcae' }[ch]); })); }, '#1a4422'));
        parts.push({ t: 'fn', u0: 1.8, v0: .5, u1: 2.2, v1: .7, z0: 13, z1: 34, u: 2, v: .6, z: 13, draw: (x, a, b2, n2, P) => { const p0 = P(2, .6, 11), p1 = P(2, .6, 22); line(x, p0[0], p0[1], p1[0], p1[1], '#8a5a36'); line(x, p0[0] + 1, p0[1], p1[0] + 1, p1[1], '#6e4528');
          const c0 = P(2, .62, 23).map(Math.round), cx = c0[0], cy = c0[1], R = 7.5;
          for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; line(x, cx, cy, Math.round(cx + Math.cos(an) * (R - 1)), Math.round(cy - Math.sin(an) * (R - 1)), '#9a6a40'); }
          for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) { const d = Math.hypot(dx + .5, dy + .5) - .5; if (d > R - 1.6 && d <= R - .5) { x.fillStyle = '#6e4528'; x.fillRect(cx + dx, cy + dy, 1, 1); } if (d > R - .5 && d <= R + .5) { x.fillStyle = dx + dy < 0 ? '#ecc796' : '#d8a86c'; x.fillRect(cx + dx, cy + dy, 1, 1); } }
          for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, hx = Math.round(cx + Math.cos(an) * (R + 1.6) - .5), hy = Math.round(cy - Math.sin(an) * (R + 1.6) - .5); x.fillStyle = '#7a4c2c'; if (k % 4 === 0) x.fillRect(hx - (k ? 1 : 0), hy, 2, 1); else if (k % 4 === 2) x.fillRect(hx, hy - (k === 2 ? 1 : 0), 1, 2); else { x.fillRect(hx, hy, 1, 1); x.fillRect(hx + Math.sign(Math.cos(an)), hy - Math.sign(Math.sin(an)), 1, 1); } }
          x.fillStyle = '#e8c35a'; x.fillRect(cx - 1, cy - 1, 2, 2); x.fillStyle = '#fff3c0'; x.fillRect(cx - 1, cy - 1, 1, 1);
          const hy = cy - Math.round(R) - 1; bufO(x, cx, hy, put => ['..WWWWW..', '.WWWWWWW.', '.WWWYWWW.', 'kkkkkkkkk', '.kkkkkkk.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 4, j - 4, { W: '#fbf9f4', Y: '#d4a83c', k: '#25272b' }[ch]); })), '#5a5650'); } });
        break;
      }
      case 'bed11': {   // 雲朵雙人大床（4×4，四個方向，床頭朝 -v；第二版）：超厚床墊（款式色床座、黃銅小床腳、白床墊側面一條滾邊分上下兩層）；軟包床頭是一片片雲（下面一塊方的、上面四團鼓起來的雲，每團左上亮右下暗、團與團之間一條暗線、中間一顆拉扣，雲上兩三顆小星星燈晚上微亮；背對鏡頭也看得出雲的輪廓）
        // 床上：後排兩顆白色大枕頭、前排兩顆跟床頭同色深一階的小抱枕；款式色被子、床尾一條米白針織毯（直的麻花紋、毯邊往床側和床尾垂下來、下擺一點波浪）；兩邊各一個圓角小床頭櫃（一疊書、一杯水）
        const col = C.main === '#b07f50' ? (c === 2 ? '#8aa0b8' : '#efe9df') : C.main, pc = sh(col, -.12), oc = col === '#efe9df' ? '#a8a296' : sh(col, -.4), knit = '#efe4cf', kd = '#d2c4a6';
        [[.0, .05], [W - .55, .05]].forEach(([u, v]) => { const ns = B(u, v, u + .55, v + .55, 0, 10, '#e8dcc6'); D(ns, '+v', u + .06, u + .49, 5, 9, '#f3ead8'); D(ns, '+v', u + .22, u + .33, 6.6, 7.4, '#c9a072'); });
        B(.08, .15, .36, .4, 10, 12, '#7d9a8c', { grain: false }); B(.1, .17, .34, .38, 12, 13, '#c8432f', { grain: false }); B(W - .4, .2, W - .26, .34, 10, 13, '#dfeef2', { glass: true, grain: false });
        [[.62, .42], [W - .84, .42], [.62, H - .34], [W - .84, H - .34]].forEach(([u, v]) => B(u, v, u + .22, v + .22, 0, 1.4, '#c9a24a', { grain: false }));
        const bs = B(.6, .4, W - .6, H - .1, 1.4, 5, col, { grain: false }); D(bs, '+v', .6, W - .6, 1.4, 2.2, sh(col, -.25));
        const mt = B(.64, .45, W - .64, H - .14, 5, 14, '#f6f3ec', { grain: false }); ['+v', '-v'].forEach(fc => { D(mt, fc, .64, W - .64, 8.6, 9.6, '#d8d0c0'); D(mt, fc, .64, W - .64, 9.6, 10.6, '#ffffff'); }); ['+u', '-u'].forEach(fc => { D(mt, fc, .45, H - .14, 8.6, 9.6, '#d8d0c0'); D(mt, fc, .45, H - .14, 9.6, 10.6, '#ffffff'); });
        const dv = B(.6, 1.8, W - .6, H - 1.15, 11.5, 15.4, col, { grain: false }); B(.6, 1.4, W - .6, 1.8, 11.5, 16, sh(col, .35), { grain: false });
        const th = B(.56, H - 1.15, W - .56, H - .08, 13.2, 16.6, knit, { grain: false });
        parts.push({ t: 'fn', u0: .56, v0: H - 1.15, u1: W - .56, v1: H - .08, z0: 16.6, z1: 16.8, u: W / 2, v: H - .6, z: 16.6, draw: (x, a, b2, n2, P) => { const fr = P(2, H, 15)[1] > P(2, H - .3, 15)[1], r = p => p.map(Math.round);   // 針織毯的麻花紋：每一欄一條暗線，欄裡一個個 V
          for (let u = .72; u < W - .6; u += .25) { const p0 = r(P(u, H - 1.13, 16.6)), p1 = r(P(u, H - .1, 16.6)); line(x, p0[0], p0[1], p1[0], p1[1], kd); if (fr) { const q0 = r(P(u, H - .08, 16.4)), q1 = r(P(u, H - .08, 13.8)); line(x, q0[0], q0[1], q1[0], q1[1], kd); }
            if (u + .25 < W - .6) for (let b = H - 1.0; b < H - .2; b += .22) { const m = r(P(u + .125, b, 16.6)); x.fillStyle = kd; x.fillRect(m[0] - 1, m[1] - 1, 1, 1); x.fillRect(m[0], m[1], 1, 1); x.fillRect(m[0] + 1, m[1] - 1, 1, 1); } } } });
        ['+u', '-u'].forEach(fc => { for (let b = H - 1.1, k = 0; b < H - .1; b += .16, k++) D(th, fc, b, b + .16, 13.2, k % 2 ? 13.6 : 14, k % 2 ? knit : kd); D(th, fc, H - 1.15, H - .08, 16.2, 16.6, '#fbf6ea'); });
        for (let a = .6, k = 0; a < W - .56; a += .16, k++) D(th, '+v', a, a + .16, 13.2, k % 2 ? 13.6 : 14, k % 2 ? knit : kd);
        [[.9, .55], [2.05, .55]].forEach(([u, v]) => B(u, v, u + 1.05, v + .55, 14, 18.4, '#fbf9f4', { grain: false }));
        [[1.05, 1.05], [2.2, 1.05]].forEach(([u, v]) => B(u, v, u + .75, v + .38, 14, 16.8, pc, { grain: false }));
        const stars = [];
        parts.push({ t: 'fn', backPanel: true, u0: .6, v0: .1, u1: W - .6, v1: .4, z0: 5, z1: 36, u: W / 2, v: .25, z: 5, hit: hitR(.6, .1, W - .6, .4, 36), draw: (x, a, b2, n2, P) => { const front = P(2, .5, 20)[1] > P(2, .3, 20)[1];
          outP(x, P, [.6, .1, W - .6, .4, 5, 38], oc, (g, Q) => {
            const lobes = [[1.0, 21, 4.6], [1.65, 24.5, 5.4], [2.35, 24.5, 5.4], [3.0, 21, 4.6]], slab = (v, cc) => poly(g, [Q(.65, v, 5), Q(W - .65, v, 5), Q(W - .65, v, 20), Q(.65, v, 20)], cc);
            const vs = front ? [.12, .2, .28, .34] : [.34, .28, .2, .12], last = vs[vs.length - 1];
            vs.forEach(v => { if (v !== last) { slab(v, sh(col, -.14)); lobes.forEach(([u, z, r]) => wallDisc(g, Q, u, v, z, r, r, () => sh(col, -.14))); return; }
              if (!front) { slab(v, col); lobes.forEach(([u, z, r]) => wallDisc(g, Q, u, v, z, r, r, (ex, ez, e) => e > .78 ? sh(col, -.16) : col)); return; }   // 背面：素面、每團雲一圈 1px 框線，不畫拉扣
              slab(v, col); const s0 = Q(.65, v, 5), s1 = Q(W - .65, v, 5); line(g, Math.round(s0[0]), Math.round(s0[1]) - 1, Math.round(s1[0]), Math.round(s1[1]) - 1, sh(col, -.1));
              lobes.forEach(([u, z, r], i) => wallDisc(g, Q, u, v, z, r, r, (ex, ez, e) => { const lt = ex - ez; if (e > .8 && i) return sh(col, -.22); if (e > .82) return sh(col, -.12); if (lt < -.55 && e > .3) return sh(col, .32); if (lt > .55 && e > .35) return sh(col, -.1); return sh(col, .12); }));
              lobes.forEach(([u, z]) => { const p = Q(u, v, z).map(Math.round); g.fillStyle = sh(col, -.25); g.fillRect(p[0], p[1], 1, 1); }); });
          });
          stars.length = 0; if (front) {   // 星星小燈串（第三版審稿）：沿著雲的上緣一條 1px 細電線，每隔 5px 一顆小燈泡（白天暖白、晚上才亮），只在正面
            const lobes = [[1.0, 21, 4.6], [1.65, 24.5, 5.4], [2.35, 24.5, 5.4], [3.0, 21, 4.6]], c0 = P(0, .36, 0), c1 = P(1, .36, 0), sl = (c1[1] - c0[1]) / (c1[0] - c0[0]);
            const C2 = lobes.map(([u, z, r]) => { const c = P(u, .36, z).map(Math.round); return { cx: c[0], cy: c[1], r }; }), inOther = (px, py, i) => C2.some((o, j) => { if (j === i) return false; const dx = px - o.cx, dz = o.cy + Math.round(Math.floor(dx / 2) * 2 * sl) - py; return (dx * dx + dz * dz) / (o.r * o.r) < .9; });
            const seen = new Set(), path = []; C2.forEach((o, i) => { const rr = o.r - 1.2; for (let t = Math.PI * .92; t > Math.PI * .08; t -= .05) { const dx = Math.round(Math.cos(t) * rr), px = o.cx + dx, py = o.cy + Math.round(Math.floor(dx / 2) * 2 * sl) - Math.round(Math.sin(t) * rr), k = px + ',' + py; if (seen.has(k) || inOther(px, py, i)) continue; seen.add(k); path.push([px, py]); } });
            path.forEach(([px, py], n) => { const b = n % 5 === 2; x.fillStyle = b ? '#fff1d6' : '#a39a8a'; x.fillRect(px, py, 1, 1); if (b) stars.push([px, py]); }); } },
          glow: x => stars.forEach(([bx, by]) => litDot(x, bx, by, '#fff4c0')) });
        break;
      }
      // ---- 2026-12-14 成套家具（set3，還沒上線）：浣熊大王系列（王座、皇冠立燈、床頭櫃、金幣寶箱、紅毯）跟國王床同一套金色和絨布色；雲朵系列（立燈、沙發、茶几、收納櫃、地毯、掛畫）跟雲朵雙人大床同三色 ----
      case 'rk1': {   // 浣熊大王的王座（2×2，四個方向，正面朝 +v）：金色台座、四隻金腳、絨布坐墊；兩邊金扶手頂絨布墊、扶手前端一顆金球；高椅背（金框、拉扣、兩根金柱頂金球），椅背頂一頂皇冠（跟國王床同款，小一號）；坐墊上一條灰黑條紋的浣熊尾巴抱枕
        const vel = c === 1 ? '#5a3a6a' : '#a8322a', gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25';
        const pl = B(.05, .05, W - .05, H - .05, 0, 2, gk); D(pl, '+v', .05, W - .05, 1.2, 2, gl); D(pl, '+u', .05, H - .05, 1.2, 2, gl);
        [[.2, .4], [W - .38, .4], [.2, H - .35], [W - .38, H - .35]].forEach(([u, v]) => B(u, v, u + .18, v + .18, 2, 4, gd));
        const st = B(.3, .42, W - .3, H - .2, 4, 9, vel, { grain: false }); D(st, '+v', .3, W - .3, 4, 5, gd); D(st, '+u', .42, H - .2, 4, 5, gd); D(st, '-u', .42, H - .2, 4, 5, gd);
        const cu = B(.34, .46, W - .34, H - .24, 9, 10.5, sh(vel, .12), { grain: false }); T(cu, .38, .5, W - .38, .62, sh(vel, .3)); D(st, '+v', .3, W - .3, 7, 9, '#f6f3ec'); for (let a = .45; a < W - .4; a += .3) D(st, '+v', a, a + .07, 7.6, 8.4, '#3a3840');   // 第二版（審稿）：坐墊前緣一條白貂毛邊、黑點，跟國王床尾同款
        [[.08, .3], [W - .3, W - .08]].forEach(([u0, u1]) => { const ar = B(u0, .35, u1, H - .14, 4, 13, gd); D(ar, '+v', u0, u1, 4, 13, gl); B(u0 + .02, .4, u1 - .02, H - .2, 13, 14, vel, { grain: false }); B(u0 - .01, H - .3, u1 + .01, H - .1, 13, 15.5, gl); });
        const bk = B(.22, .12, W - .22, .42, 4, 32, vel, { backPanel: true, grain: false });
        ['+v', '-v'].forEach(fc => { D(bk, fc, .22, W - .22, 30.6, 32, gd); D(bk, fc, .22, .32, 4, 32, gd); D(bk, fc, W - .32, W - .22, 4, 32, gd); });
        for (let z = 14, r2 = 0; z < 29; z += 3.5, r2++) for (let a = .5; a < W - .45; a += .34) D(bk, '+v', a + (r2 % 2 ? .17 : 0), a + .06 + (r2 % 2 ? .17 : 0), z, z + .8, sh(vel, -.28));   // 拉扣
        [.14, W - .32].forEach(u => { B(u, .1, u + .18, .44, 4, 33, gd, { backPanel: true }); B(u - .02, .08, u + .2, .46, 33, 35, gl, { backPanel: true }); });
        const tl = B(.48, .56, W - .48, .84, 10.5, 12.6, '#8e8a90', { grain: false }); for (let a = .56; a < W - .52; a += .28) { T(tl, a, .56, a + .12, .84, '#3a3840'); D(tl, '+v', a, a + .12, 10.5, 12.6, '#3a3840'); }
        FN(W / 2, .27, 32, 9, (x, a, b2) => bufO(x, a, b2 - 1, put => CROWN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 5, j - CROWN.length + 1, CROWNC[ch]); })), '#7a5418'));
        break;
      }
      case 'rk2': {   // 皇冠立燈（1×1）：金底座、金燈桿（中間一圈亮金），燈罩是一頂皇冠（米白燈罩布、金邊、三個尖頂珍珠、正中紅寶石兩邊藍寶石）；晚上燈罩布透暖光
        const gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25';
        const bs = B(.28, .28, .72, .72, 0, 1.5, gk); T(bs, .28, .28, .72, .36, gl);
        B(.46, .46, .54, .54, 1.5, 22, gd); B(.43, .43, .57, .57, 10, 11, gl);
        FN(.5, .5, 22, 9, (x, a, b2) => bufO(x, a, b2, put => CROWNL.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 5, j - CROWNL.length + 1, night && ch === 'w' ? (j > 4 ? '#ffe9b8' : '#fff4d6') : CROWNC[ch]); })), '#7a5418'));
        L(.5, .5, 25, 'warm'); break;
      }
      case 'rk3': {   // 浣熊大王的床頭櫃（1×1，四個方向，正面朝 +v；第二版審稿：縮小像藥水瓶、右側接近黑）：櫃身深一階的絨布色、四隻金腳、一圈金邊，正面兩格絨布抽屜、金把手；金色檯面，上面一頂小皇冠、一個金杯
        const vel = c === 1 ? '#5a3a6a' : '#a8322a', dk = sh(vel, c === 1 ? -.02 : -.18), gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25';
        [[.14, .18], [.74, .18], [.14, .74], [.74, .74]].forEach(([u, v]) => B(u, v, u + .12, v + .1, 0, 2, gd));
        const b = B(.1, .12, .9, .88, 2, 14, dk, { grain: false });
        ['+v', '-v'].forEach(fc => D(b, fc, .1, .9, 2, 2.8, gd)); ['+u', '-u'].forEach(fc => D(b, fc, .12, .88, 2, 2.8, gd));
        D(b, '+v', .16, .84, 3.4, 7.6, vel); D(b, '+v', .16, .84, 8.4, 13.2, vel); D(b, '+v', .1, .9, 7.6, 8.4, gd); D(b, '+v', .42, .58, 10.4, 11.4, gl); D(b, '+v', .42, .58, 5.2, 6.2, gl);
        const tp = B(.06, .08, .94, .92, 14, 15, gd); T(tp, .06, .08, .94, .18, gl);
        FN(.4, .42, 15, 6, (x, a, b2) => bufO(x, a, b2, put => ['.p.p.p.', '.Y.Y.Y.', 'YYYYYYY', 'YbYrYbY', 'yyyyyyy'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 3, j - 4, CROWNC[ch]); })), '#7a5418'));
        B(.66, .62, .8, .76, 15, 16, gk); B(.64, .6, .82, .78, 16, 19, gd); B(.67, .63, .79, .75, 19, 19.4, '#7a1e22');
        break;
      }
      case 'rk4': {   // 金幣寶箱（2×1，四個方向，正面朝 +v）：木箱（原木／黑漆）、三條金箍、正面一個金鎖；箱蓋往後打開立著；箱裡金幣堆到滿出來，箱邊掛出一串珍珠、一顆紅寶石；晚上微微發亮
        const wd = c === 1 ? '#4a3324' : '#8a5a36', gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25';
        const bx = B(.12, .22, W - .12, H - .1, 0, 9, wd, { grain: false }); ['+v', '-v'].forEach(fc => { D(bx, fc, .12, .3, 7.4, 9, gl); D(bx, fc, W - .3, W - .12, 7.4, 9, gl); });   // 第二版（審稿）：黑款改深胡桃、四個金護角
        [.12, W / 2 - .06, W - .24].forEach(u => { D(bx, '+v', u, u + .12, 0, 9, gd); D(bx, '-v', u, u + .12, 0, 9, gd); });
        ['+u', '-u'].forEach(fc => { D(bx, fc, .22, .32, 0, 9, gd); D(bx, fc, H - .2, H - .1, 0, 9, gd); });
        D(bx, '+v', .12, W - .12, 0, 1, gk); D(bx, '+v', W / 2 - .13, W / 2 + .13, 5, 7.6, gl); D(bx, '+v', W / 2 - .04, W / 2 + .04, 5.6, 6.8, '#2a2622');
        const ld = B(.1, .06, W - .1, .22, 9, 19, sh(wd, .06), { grain: false, backPanel: true });
        [.12, W / 2 - .06, W - .24].forEach(u => { D(ld, '+v', u, u + .12, 9, 19, gd); D(ld, '-v', u, u + .12, 9, 19, gd); }); ['+v', '-v'].forEach(fc => D(ld, fc, .1, W - .1, 18, 19, gl));
        B(.18, .26, W - .18, H - .16, 8, 9.4, gd);
        FN(W / 2, (H + .22) / 2, 9.4, 6, (x, a, b2) => { for (let i = 0; i < 34; i++) { const dx = Math.round((hash(i, 3) - .5) * 20), dy = Math.round(-hash(i, 7) * 4.5 * (1 - Math.abs(dx) / 12)); x.fillStyle = hash(i, 5) > .5 ? gl : gd; x.fillRect(a + dx - 1, b2 + dy - 1, 3, 2); x.fillStyle = '#f6e3a0'; x.fillRect(a + dx - 1, b2 + dy - 1, 1, 1); x.fillStyle = gk; x.fillRect(a + dx + 1, b2 + dy, 1, 1); } });
        B(.42, H - .14, .5, H - .06, 5.4, 9, '#f3efe6', { grain: false }); B(.4, H - .13, .52, H - .05, 4.4, 5.4, '#b33a2f', { grain: false });
        L(W / 2, (H + .22) / 2, 12, 'warm'); break;   // 第二版（審稿：晚上看不出光）：改成暖光
      }
      case 'rk5': {   // 國王紅毯（2×6，地板層）：款式色（紅／紫）的長地毯、一圈金邊、內圈一條細金線，中間一排金色浣熊腳印左右交錯（一個掌墊、四個趾頭），兩頭金流蘇
        const m = c === 1 ? '#5a3a6a' : '#a8322a', gd = '#d4a83c', gl = '#e8c35a';
        const r = B(0, 0, W, H, 0, .6, gd, { flat: true });
        T(r, .12, .12, W - .12, H - .12, m); T(r, .22, .22, W - .22, H - .22, gl); T(r, .26, .26, W - .26, H - .26, sh(m, .08));
        for (let v = 1.0, i = 0; v < H - .7; v += .95, i++) { const u = W / 2 + (i % 2 ? .26 : -.26); T(r, u - .15, v - .08, u + .15, v + .18, gl); T(r, u - .1, v + .14, u + .1, v + .22, gl); [[-.2, -.2], [-.07, -.3], [.07, -.3], [.2, -.2]].forEach(([du, dv]) => T(r, u + du - .05, v + dv - .05, u + du + .05, v + dv + .05, gl)); }   // 第二版（審稿：像小花）：大肉墊、四顆分開的腳趾，左右交錯像走過去
        [[0, .32], [H - .32, H]].forEach(([v0, v1]) => { T(r, 0, v0, W, v1, '#f6f3ec'); for (let t = .18; t < W - .1; t += .34) T(r, t, (v0 + v1) / 2 - .04, t + .07, (v0 + v1) / 2 + .04, '#3a3840'); });   // 兩頭白貂毛邊、黑點（跟國王床尾同款）
        break;
      }
      case 'cd1': {   // 雲朵立燈（1×1）：黃銅圓底座、細黃銅桿，頂上一朵雲（款式色、左上亮、下緣暗）；晚上整朵雲透暖光
        const [cb, cl, ck] = CLD[c] || CLD[0];
        const bs = B(.3, .3, .7, .7, 0, 1.2, '#c9a24a'); T(bs, .3, .3, .7, .38, '#e8c35a');
        B(.47, .47, .53, .53, 1.2, 17, '#c9a24a');   // 第二版（審稿：像棒棒糖、香菇）：雲大一倍半、桿子短一點、雲的下緣一條暖黃
        FN(.5, .5, 17, 11, (x, a, b2) => bufO(x, a, b2, put => CLOUDL.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 9, j - CLOUDL.length + 1, night ? { L: '#fffaf0', b: '#fff1d0', d: '#f3d9a8', y: '#ffe7a8' }[ch] : { L: cl, b: cb, d: ck, y: '#f3d98e' }[ch]); })), night ? '#c8a070' : sh(ck, -.2)));
        L(.5, .5, 22, 'warm'); break;
      }
      case 'cd2': {   // 雲朵沙發（3×2，四個方向，正面朝 +v）：黃銅短腳、款式色沙發座（底下一條暗邊）；靠背上鼓起四團雲（左上亮、右下暗）；扶手圓滾滾；兩塊坐墊、一顆黃色星星抱枕、一顆薰衣草月亮抱枕
        const [cb, cl, ck] = CLD[c] || CLD[0];
        const puff = r => (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -r; dy <= r; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const e = (dx / (r + 1)) ** 2 + (dy / r) ** 2; if (e > 1) continue; const lt = dx + dy; put(dx, dy - r + 1, e > .62 && lt > 1 ? ck : lt < -r * .7 ? cl : cb); } }, sh(ck, -.2));
        legs(.25, .25, W - .25, H - .25, 2, '#c9a24a', .1);
        const base = B(.1, .1, W - .1, H - .1, 2, 6, sh(cb, -.06), { grain: false }); D(base, '+v', .1, W - .1, 2, 3, ck); D(base, '+u', .1, H - .1, 2, 3, ck); D(base, '-u', .1, H - .1, 2, 3, ck);
        B(.12, .1, W - .12, .5, 6, 15, cb, { grain: false });
        [[.1, .5], [W - .5, W - .1]].forEach(([u0, u1]) => { B(u0, .1, u1, H - .12, 6, 11, cb, { grain: false }); B(u0 + .03, .5, u1 - .03, H - .15, 11, 12.4, cl, { grain: false }); });
        [[.5, 1.5], [1.5, W - .5]].forEach(([u0, u1]) => { const sc = B(u0 + .03, .5, u1 - .03, H - .15, 6, 9, sh(cb, .04), { grain: false }); T(sc, u0 + .08, .55, u1 - .08, .7, cl); });
        [[.45, .3, 4], [1.12, .3, 5], [1.88, .3, 5], [2.55, .3, 4]].forEach(([u, v, r]) => FN(u, v, 14, 10, puff(r)));
        B(.62, .55, 1.0, .74, 9, 12, '#e8c35a', { grain: false }); B(W - 1.0, .55, W - .62, .74, 9, 12, '#a99cc9', { grain: false });
        break;
      }
      case 'cd3': {   // 雲朵茶几（2×1；第二版審稿：方桌看不出雲、比沙發坐面高）：四隻黃銅細腳（矮一點），桌面整塊是一朵雲（五個圓疊起來，側邊一圈暗一階、上面外緣一圈描邊、左上亮）；桌上一杯熱可可、一小盤粉紅棉花糖
        const [cb, cl, ck] = CLD[c] || CLD[0], zt = 7, ol = c === 0 ? '#a89c88' : sh(ck, -.22), circ = [[.42, .5, .36], [1.0, .42, .42], [1.58, .5, .36], [.72, .66, .3], [1.3, .66, .3]];
        [[.36, .36], [W - .44, .36], [.36, H - .44], [W - .44, H - .44]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, zt - 1.6, '#c9a24a'));   // 第三版（審稿：美術指導要看得到桌腳、室內設計師要比坐面 9 低）：桌面 7、側邊 1.6 厚、白色款描邊比白地毯的深
        parts.push({ t: 'fn', u0: .05, v0: .05, u1: W - .05, v1: H - .05, z0: zt - 1.6, z1: zt, u: W / 2, v: H / 2, z: zt - 1.6, draw: (x, a, b2, n2, P) => {
          const ring = (z, f, col, du = 0, dv = 0) => circ.forEach(([cu, cv, r]) => { const pts = []; for (let k2 = 0; k2 < 24; k2++) { const th = k2 / 24 * Math.PI * 2; pts.push(P(cu + du + Math.cos(th) * r * f, cv + dv + Math.sin(th) * r * f, z)); } poly(x, pts, col); });
          for (let z = zt - 1.6; z < zt; z += .4) ring(z, 1.02, z < zt - 1 ? sh(ck, -.1) : ck); ring(zt, 1.05, ol); ring(zt, 1, cb); ring(zt, .55, cl, -.06, -.06); ring(zt, .45, cb, -.02, -.02); } });
        const mg = B(.56, .36, .76, .55, zt, zt + 2.6, '#f6f3ec', { grain: false }); T(mg, .59, .39, .73, .52, '#7a4e32'); B(.63, .42, .69, .48, zt + 2.6, zt + 3.2, '#ffffff', { grain: false });
        B(1.12, .36, 1.5, .62, zt, zt + .5, '#efe9df', { grain: false }); [[1.18, .41], [1.31, .5], [1.4, .39]].forEach(([u, v]) => B(u, v, u + .08, v + .08, zt + .5, zt + 1.4, '#f6dcd4', { grain: false }));
        break;
      }
      case 'cd4': {   // 雲朵收納櫃（2×1，貼牆，正面朝 +v）：黃銅短腳、款式色圓角櫃（兩扇門、中間一條門縫、下面一條暗邊），把手是兩朵白色小雲；檯面亮一階，上面一道彩虹（兩頭白雲）、一小盆多肉
        const [cb, cl, ck] = CLD[c] || CLD[0];
        legs(.15, .15, W - .15, H - .2, 1.5, '#c9a24a', .08);
        const b = B(.08, .08, W - .08, H - .12, 1.5, 17, cb, { grain: false });
        D(b, '+v', W / 2 - .03, W / 2 + .03, 2.2, 16.4, ck); D(b, '+v', .08, W - .08, 1.5, 2.2, ck);
        [W / 2 - .38, W / 2 + .1].forEach(u => { D(b, '+v', u, u + .28, 8.6, 10.2, '#ffffff'); D(b, '+v', u + .04, u + .14, 10.2, 11.2, '#ffffff'); D(b, '+v', u + .14, u + .24, 10.2, 11.6, '#ffffff'); D(b, '+v', u, u + .28, 8.2, 8.6, ck); });   // 第二版（審稿：方木櫃加彩虹）：雲朵把手大一點
        B(.05, .05, W - .05, H - .09, 17, 18, cl, { grain: false });
        const puff = r => (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -r; dy <= r; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const e = (dx / (r + 1)) ** 2 + (dy / r) ** 2; if (e > 1) continue; const lt = dx + dy; put(dx, dy - r + 1, e > .62 && lt > 1 ? ck : lt < -r * .7 ? cl : cb); } }, sh(ck, -.2));
        [[.45, 4], [W / 2, 5], [W - .45, 4]].forEach(([u, r]) => FN(u, .45, 18, 10, puff(r)));   // 頂邊三團雲（跟雲朵沙發靠背同一套）
        break;
      }
      case 'cd5': {   // 雲朵地毯（4×3，地板層）：整塊是一朵雲（六個圓疊起來），外緣一圈暗邊、裡面一團團亮一階的毛，零星毛點
        const [cb, cl, ck] = CLD[c] || CLD[0], circ = [[1.0, 1.75, .85], [1.85, 1.15, 1.0], [2.85, 1.35, .9], [1.75, 2.1, .78], [2.7, 2.15, .72], [3.3, 1.9, .55]];
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: .6, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => {
          const ring = (f, col) => circ.forEach(([cu, cv, r]) => { const pts = []; for (let k2 = 0; k2 < 28; k2++) { const th = k2 / 28 * Math.PI * 2; pts.push(P(cu + Math.cos(th) * r * f, cv + Math.sin(th) * r * f, .6)); } poly(x, pts, col); });
          ring(1.04, c === 0 ? '#bdb2a0' : sh(ck, -.15)); ring(.97, ck); ring(.9, cb); ring(.55, c === 0 ? '#e6ebee' : cl); ring(.4, cb);   // 第二版（審稿：米白在淺地板上看不見）：外圈一圈暖灰描邊、米白款內圈淡灰藍
          for (let i = 0; i < 70; i++) { const cu = .3 + hash(i, 1) * 3.4, cv = .4 + hash(i, 2) * 2.3; if (!circ.some(([u, v, r]) => Math.hypot(cu - u, cv - v) < r * .85)) continue; const p = P(cu, cv, .6).map(Math.round); x.fillStyle = hash(i, 3) > .5 ? cl : sh(cb, -.06); x.fillRect(p[0], p[1], 1, 1); } } });
        break;
      }
      case 'cd7': case 'cd8': {   // 2026-12-17 雲朵系列補兩組（同三色）：雲朵餐桌椅（4×3，直放橫放）、雲朵書桌椅（3×2，四個方向，書桌靠牆在 -v、椅子在前面朝桌子）
        // 雲朵椅：黃銅細腳、款式色圓角坐墊（前緣一條暗邊、左上亮）；椅背是一根黃銅短桿頂一朵雲（跟雲朵沙發靠背同一種雲，畫面上永遠正對鏡頭）
        const [cb, cl, ck] = CLD[c] || CLD[0], brass = '#c9a24a';
        const puff = r => (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -r; dy <= r; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) { const e = (dx / (r + 1)) ** 2 + (dy / r) ** 2; if (e > 1) continue; const lt = dx + dy; put(dx, dy - r + 1, e > .62 && lt > 1 ? ck : lt < -r * .7 ? cl : cb); } }, c === 0 ? '#a89c88' : sh(ck, -.2));   // 米白款外緣描暖灰（跟雲朵茶几白款同一個色，審稿）
        const cdChair = (u, v, face, r) => { const st0 = parts.length;
          legs(u + .2, v + .2, u + .8, v + .8, 6.4, brass, .07);
          const sf = B(u + .12, v + .12, u + .88, v + .88, 6.4, 8.4, cb, { grain: false }); T(sf, u + .18, v + .18, u + .82, v + .42, cl); D(sf, '+v', u + .12, u + .88, 6.4, 7.1, ck); D(sf, '+u', v + .12, v + .88, 6.4, 7.1, ck); D(sf, '-u', v + .12, v + .88, 6.4, 7.1, ck);
          const [bu, bv] = { '+v': [u + .5, v + .2], '-v': [u + .5, v + .8], '+u': [u + .2, v + .5], '-u': [u + .8, v + .5] }[face];
          B(bu - .05, bv - .05, bu + .05, bv + .05, 8.4, 10.6, brass); FN(bu, bv, 10.6, r * 2 + 2, puff(r));
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        const ring3 = (circ, z0, zt2, rim) => parts.push({ t: 'fn', u0: Math.min(...circ.map(q => q[0] - q[2])), v0: Math.min(...circ.map(q => q[1] - q[2])), u1: Math.max(...circ.map(q => q[0] + q[2])), v1: Math.max(...circ.map(q => q[1] + q[2])), z0, z1: zt2, u: W / 2, v: H / 2, z: z0, draw: (x, a, b2, n2, P) => {
          const ring = (z, f2, col, du = 0, dv = 0) => circ.forEach(([cu, cv, r]) => { const pts = []; for (let k2 = 0; k2 < 24; k2++) { const th = k2 / 24 * Math.PI * 2; pts.push(P(cu + du + Math.cos(th) * r * f2, cv + dv + Math.sin(th) * r * f2, z)); } poly(x, pts, col); });
          for (let z = z0; z < zt2; z += .4) ring(z, 1.02, z < zt2 - 1 ? sh(ck, -.1) : ck); ring(zt2, 1.05, rim); ring(zt2, 1, cb); ring(zt2, .55, cl, -.06, -.06); ring(zt2, .45, cb, -.02, -.02); } });
        const rim = c === 0 ? '#a89c88' : sh(ck, -.22);
        if (k === 'cd7') {   // 餐桌：中間一根粗黃銅柱、十字黃銅底座；桌面是一朵雲（五個圓）；桌上一壺牛奶（白壺、款式色標籤）、一盤三層鬆餅（奶油、楓糖）、兩個小杯子
          const zt = 12.4; [[1.0, 1.25], [W - 1.08, 1.25], [1.45, 1.86], [W - 1.53, 1.86]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, zt - 1.6, brass));   // 四隻黃銅細腳（第一版中間一根粗柱，會從桌面上冒出來）
          ring3([[1.1, 1.5, .55], [2, 1.3, .62], [2.9, 1.5, .55], [1.55, 1.78, .5], [2.45, 1.78, .5]], zt - 1.6, zt, rim);
          const pl = B(1.62, 1.28, 2.12, 1.72, zt, zt + .3, '#f6f3ec', { grain: false }); T(pl, 1.66, 1.32, 2.08, 1.68, '#ece6da');
          [0, 1, 2].forEach(i => { const pk = B(1.7 + i * .01, 1.36, 2.04 - i * .01, 1.64, zt + .3 + i * .7, zt + 1 + i * .7, '#d9a35a', { grain: false }); D(pk, '+v', 1.7, 2.04, zt + .3 + i * .7, zt + .55 + i * .7, '#b07a3a'); D(pk, '+u', 1.36, 1.64, zt + .3 + i * .7, zt + .55 + i * .7, '#b07a3a'); });
          B(1.82, 1.46, 1.92, 1.56, zt + 2.4, zt + 2.8, '#f6dc7a', { grain: false }); B(1.74, 1.4, 1.8, 1.62, zt + 2.3, zt + 2.45, '#a8642a', { grain: false });
          const jg = B(2.42, 1.16, 2.64, 1.4, zt, zt + 3.4, '#fbf9f4', { grain: false }); D(jg, '+v', 2.42, 2.64, zt + 1.2, zt + 2.2, cb === '#f6f3ec' ? '#8aa0b8' : cb); B(2.64, 1.24, 2.7, 1.32, zt + 1.4, zt + 2.8, '#ece6da', { grain: false }); B(2.38, 1.24, 2.44, 1.32, zt + 3, zt + 3.4, '#ece6da', { grain: false });
          [[1.2, 1.15], [2.72, 1.72]].forEach(([u, v]) => { const cp = B(u, v, u + .14, v + .14, zt, zt + 1.4, '#fbf9f4', { grain: false }); T(cp, u + .03, v + .03, u + .11, v + .11, '#f3ead6'); });
          cdChair(1, 0, '+v', 3); cdChair(2, 0, '+v', 3); cdChair(1, 2, '-v', 3); cdChair(2, 2, '-v', 3);
        } else {   // 書桌（靠牆，正面朝 +v）：左邊兩隻黃銅細腳、右邊一座款式色抽屜櫃（三格，白色小雲朵把手）；桌面款式色、前緣一排小圓弧（雲邊）；桌上一盞月亮小夜燈（晚上亮）、一本攤開的筆記本、一個插了兩支鉛筆的筆筒；前面一張雲朵椅朝桌子
          const zt = 12.6; legs(.12, .14, .9, .9, zt - 1.4, brass, .08);
          const dr = B(W - 1.02, .1, W - .1, .92, 0, zt - 1.4, cb, { grain: false }); D(dr, '+v', W - 1.02, W - .1, 0, .8, ck);
          [[1.2, 4.2], [4.8, 7.8], [8.4, 11]].forEach(([z0, z1]) => { D(dr, '+v', W - .96, W - .16, z0, z1, sh(cb, .05)); D(dr, '+v', W - .96, W - .16, z0 - .4, z0, ck); const m = W - .56; D(dr, '+v', m - .14, m + .14, (z0 + z1) / 2 - .5, (z0 + z1) / 2 + .3, '#ffffff'); D(dr, '+v', m - .08, m + .04, (z0 + z1) / 2 + .3, (z0 + z1) / 2 + .9, '#ffffff'); });
          const tp = B(.04, .04, W - .04, .98, zt - 1.4, zt, cb, { grain: false }); T(tp, .04, .04, W - .04, .14, cl); D(tp, '+v', .04, W - .04, zt - 1.4, zt - .9, ck); for (let a = .1; a < W - .2; a += .26) D(tp, '+v', a, a + .2, zt - 1.9, zt - 1.4, cb);
          ['+u', '-u'].forEach(fc => D(tp, fc, .04, .98, zt - 1.4, zt - .9, ck));
          const nb = B(1.0, .42, 1.7, .86, zt, zt + .3, '#fbf9f4', { grain: false }); T(nb, 1.34, .42, 1.36, .86, '#d8d0c0'); [.52, .62, .72].forEach(v => { T(nb, 1.06, v, 1.28, v + .03, '#cfc8bb'); T(nb, 1.42, v, 1.64, v + .03, '#cfc8bb'); });
          const pc = B(.3, .3, .46, .46, zt, zt + 2, sh(cb, -.06), { grain: false }); T(pc, .32, .32, .44, .44, ck); B(.34, .34, .37, .37, zt + 2, zt + 4, '#f2c94c'); B(.39, .38, .42, .41, zt + 2, zt + 3.4, '#e3a3b1');
          B(W - .66, .3, W - .4, .5, zt, zt + .6, '#c9a24a');
          FN(W - .53, .4, zt + .6, 9, (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { if (dx * dx + dy * dy > 16) continue; if ((dx - 2) * (dx - 2) + (dy + 1) * (dy + 1) <= 10) continue; put(dx, dy - 4, night ? (dx + dy < -2 ? '#fff6d8' : '#ffe7a8') : (dx + dy < -2 ? '#fbeab0' : '#f2d27a')); } }, night ? '#c8a070' : '#b8913a'));
          L(W - .53, .4, zt + 5, 'warm');
          cdChair(.6, 1.06, '-v', 4);
        }
        break;
      }
      case 'rk6': {   // 浣熊大王的國王衣櫃（3×1，貼牆，正面朝 +v）：四隻金球腳、金色底座；深紅木櫃身，三扇門都是金框：左右兩扇款式色絨布（菱形拉扣），中間一面金框鏡子（兩道斜反光）；門縫暗一階、金把手；櫃頂一圈白貂毛邊（黑色小斑，跟國王床的披風毛邊同一套）、金色頂蓋，頂蓋正中一頂皇冠（跟王座同款）
        const vel = c === 1 ? '#5a3a6a' : '#a8322a', wd = '#7e3a2c', gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25', ft = '#f6f3ec';
        [[.12, .18], [W - .3, .18], [.12, H - .34], [W - .3, H - .34]].forEach(([u, v]) => B(u, v, u + .18, v + .16, 0, 2, gd));
        const pl = B(.06, .08, W - .06, H - .1, 2, 4, gk); D(pl, '+v', .06, W - .06, 3.2, 4, gl); D(pl, '+u', .08, H - .1, 3.2, 4, gl); D(pl, '-u', .08, H - .1, 3.2, 4, gl);
        const b = B(.1, .1, W - .1, H - .14, 4, 33, wd, { grain: false });
        ['+u', '-u'].forEach(fc => { D(b, fc, H - .26, H - .14, 4, 33, gd); D(b, fc, .22, H - .32, 6, 31, sh(vel, -.08)); D(b, fc, .22, H - .32, 6, 6.6, gk); });   // 側面：前緣一條金邊、一塊絨布（不要整面暗紅木看起來像黑的）
        const dw = (W - .36) / 3;
        for (let i = 0; i < 3; i++) { const a0 = .18 + i * dw, a1 = a0 + dw - .06, mir = i === 1;
          if (i) D(b, '+v', a0 - .06, a0, 5, 32, sh(wd, -.3));
          D(b, '+v', a0, a1, 5.4, 31.6, gd); D(b, '+v', a0, a1, 31, 31.6, gl); D(b, '+v', a0, a0 + .04, 5.4, 31.6, gl); D(b, '+v', a0, a1, 5.4, 6, gk);
          if (mir) { D(b, '+v', a0 + .08, a1 - .08, 6.4, 30.6, '#cfe3ea'); D(b, '+v', a0 + .08, a1 - .08, 6.4, 7.4, '#a9c3cc');
            for (let t = 0; t < 7; t++) { D(b, '+v', a0 + .16 + t * .05, a0 + .24 + t * .05, 13 + t * 1.8, 14.8 + t * 1.8, '#f4fbfd'); if (t < 5) D(b, '+v', a0 + .4 + t * .05, a0 + .44 + t * .05, 10 + t * 1.8, 11.8 + t * 1.8, '#e6f3f7'); }
            D(b, '+v', (a0 + a1) / 2 - .08, (a0 + a1) / 2 + .08, 29.4, 31.6, gl); }
          else { D(b, '+v', a0 + .08, a1 - .08, 6.4, 30.6, vel);
            for (let z = 9, r2 = 0; z < 29; z += 3.4, r2++) for (let a = a0 + .2; a < a1 - .14; a += .2) D(b, '+v', a + (r2 % 2 ? .1 : 0), a + .04 + (r2 % 2 ? .1 : 0), z, z + .8, sh(vel, -.28));   // 拉扣
            const hx = i === 0 ? a1 - .16 : a0 + .1; D(b, '+v', hx, hx + .06, 15, 21, gl); D(b, '+v', hx, hx + .06, 15, 16, gk); } }
        // 第二版（審稿：頂上看起來是一大片咖啡色、毛邊只剩後面一條像牆上的線板）：毛邊和金頂蓋標 topPanel 一定最後畫（零件多時前後排序會繞圈，櫃身被畫到頂上）；毛邊往外凸 1 顆繞前緣和兩側一圈，皇冠坐在頂蓋前緣正中、矮一點不超過牆高
        const fur = B(.04, .05, W - .04, H - .07, 33, 36, ft, { grain: false, topPanel: true });
        for (let a = .2, n = 0; a < W - .12; a += .26, n++) { const z = 33.6 + (n % 2) * 1.2; D(fur, '+v', a, a + .06, z, z + 1, '#3a3840'); D(fur, '+v', a + .06, a + .1, z, z + 1, '#8e8a90'); }
        ['+u', '-u'].forEach(fc => [.2, .5, .78].forEach((v, n) => D(fur, fc, v, v + .08, 33.6 + (n % 2) * 1.2, 34.6 + (n % 2) * 1.2, '#3a3840')));
        const cap = B(.06, .07, W - .06, H - .1, 36, 37, gd, { topPanel: true }); D(cap, '+v', .06, W - .06, 36, 37, gl); T(cap, .06, H - .2, W - .06, H - .1, gl); T(cap, .06, .07, W - .06, .14, gk);
        parts.push({ t: 'fn', topPanel: true, u0: W / 2 - .05, v0: H - .4, u1: W / 2 + .05, v1: H - .3, z0: 37, z1: 44, u: W / 2, v: H - .35, z: 37, draw: (x, a, b2) => bufO(x, a, b2 - 1, put => { CROWN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 5, j - CROWN.length + 1, CROWNC[ch]); })); for (let i = -4; i <= 4; i++) put(i, 1, '#a77f25'); }, '#7a5418') });
        break;
      }
      case 'rk7': {   // 浣熊大王的書桌（3×1，四個方向，正面朝 +v；2026-12-17 配王座 rk1）：四隻金色獅爪腳（底下一顆金球）；兩邊紅木抽屜櫃，抽屜是絨布面板、一顆金把手；中間一塊絨布擋板、正中一頂小金皇冠；紅木桌面、一圈金邊，中間鋪一塊款式色絨布（只留一圈金框）；桌上一張米白聖旨（一顆朱印）、一瓶墨水插一支白羽毛筆、兩疊金幣
        // 第二版（審稿：太花）：金框、金線都至少一顆寬（原本半顆寬的金線縮小後變成一排金點）；抽屜不描金框；聖旨只畫米白長方形加朱印；金幣疊成兩根小柱
        const vel = c === 1 ? '#5a3a6a' : '#a8322a', wd = '#7e3a2c', gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25', zt = 14;
        [[.1, .14], [W - .3, .14], [.1, H - .32], [W - .3, H - .32]].forEach(([u, v]) => { B(u - .02, v - .02, u + .22, v + .2, 0, 1.4, gk); const lg = B(u, v, u + .2, v + .18, 1.4, 6, gd); D(lg, '+v', u, u + .2, 4.6, 6, gl); });
        [[.06, .86], [W - .86, W - .06]].forEach(([u0, u1]) => { const pd = B(u0, .1, u1, H - .08, 6, zt - 1.2, wd, { grain: false }), m = (u0 + u1) / 2;
          D(pd, '+v', u0, u1, 6, 7, gd); ['+u', '-u'].forEach(fc => { D(pd, fc, .1, H - .08, 6, 7, gd); D(pd, fc, .22, H - .2, 7.8, 12, sh(vel, -.08)); });
          [[7.6, 9.6], [10.4, 12.4]].forEach(([z0, z1]) => { D(pd, '+v', u0 + .1, u1 - .1, z0, z1, vel); D(pd, '+v', m - .09, m + .09, (z0 + z1) / 2 - .5, (z0 + z1) / 2 + .5, gl); }); });
        const ap = B(.86, H - .24, W - .86, H - .12, 7, zt - 1.2, wd, { grain: false }); D(ap, '+v', .92, W - .92, 7.8, zt - 2, vel);
        FN(W / 2, H - .1, 9, 5, (x, a, b2) => bufO(x, a, b2, put => ['.p.p.p.', '.Y.Y.Y.', 'YYYYYYY', 'YbYrYbY', 'yyyyyyy'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 3, j - 4, CROWNC[ch]); })), '#7a5418'));
        const tp = B(.02, .04, W - .02, H - .02, zt - 1.2, zt, wd, { grain: false }); D(tp, '+v', .02, W - .02, zt - 1, zt, gl); ['+u', '-u'].forEach(fc => D(tp, fc, .04, H - .02, zt - 1, zt, gl));
        T(tp, .2, .12, W - .2, H - .1, gd); T(tp, .32, .24, W - .32, H - .22, vel);
        const pp = B(1.0, .3, 1.7, .66, zt, zt + .3, '#f6efe0', { grain: false }); T(pp, 1.52, .46, 1.64, .58, '#b33a2f');
        const ink = B(.4, .34, .6, .54, zt, zt + 1.8, '#2a2630', { grain: false }); B(.43, .37, .57, .51, zt + 1.8, zt + 2.2, gd);
        FN(.5, .44, zt + 2.2, 11, (x, a, b2) => bufO(x, a, b2, put => { for (let i = 0; i < 10; i++) { const px = -Math.round(i * .55), py = -i; put(px, py, i < 2 ? '#8a7a62' : '#f6f3ec'); if (i > 2 && i < 9) put(px - 1, py, i % 3 ? '#e6e1d6' : '#ffffff'); if (i > 3 && i < 8) put(px + 1, py, '#d8d2c6'); } }, '#7a6a58'));
        [[W - .66, .34, 2.4], [W - .44, .46, 1.6]].forEach(([u, v, h2]) => { const cn = B(u, v, u + .14, v + .14, zt, zt + h2, gd, { grain: false }); T(cn, u, v, u + .14, v + .14, gl); D(cn, '+v', u, u + .14, zt + h2 / 2 - .5, zt + h2 / 2 + .5, gk); });
        break;
      }
      // ---- 2026-12-14 成套家具（set3）：北歐系列（床、沙發、餐桌椅、立燈、低櫃、地毯），跟北歐木條屏風 scr4 同一種淺橡木 #d8b98a；布料是白、霧灰、霧藍、燕麥、鼠尾草綠這種低彩度的霧色 ----
      case 'nd1': {   // 北歐平台床（3×4，四個方向，床頭朝 -v）：淺橡木矮床架（短腳、床架上緣一條亮邊），白床墊；款式色的被子（靠枕頭那頭摺一截白被單），兩顆白枕頭、一顆燕麥色小抱枕；床尾一條米灰針織毯（直條紋、兩邊垂下來）；床頭是一排直木條（跟木條屏風同一種）
        const oak = '#d8b98a', bd = ['#efebe4', '#b9b8b3', '#9fb0bc'][c] || '#efebe4', knit = '#d6cebf', kd = '#b3ab9c';
        legs(.14, .34, W - .14, H - .14, 2, sh(oak, -.12), .12);
        const fr = B(.06, .28, W - .06, H - .06, 2, 5, oak, { grain: false }); D(fr, '+v', .06, W - .06, 4.4, 5, sh(oak, .16)); ['+u', '-u'].forEach(fc => D(fr, fc, .28, H - .06, 4.4, 5, sh(oak, .16)));
        B(.12, .32, W - .12, H - .12, 5, 9, '#f6f3ec', { grain: false });
        const dv = B(.1, 1.55, W - .1, H - .1, 7.5, 10.4, bd, { grain: false }); ['+u', '-u'].forEach(fc => D(dv, fc, 1.55, H - .1, 7.5, 8, sh(bd, -.12))); D(dv, '+v', .1, W - .1, 7.5, 8, sh(bd, -.12));
        B(.1, 1.25, W - .1, 1.55, 7.5, 10.8, '#fbf9f4', { grain: false });
        [[.32, .5], [1.62, .5]].forEach(([u, v]) => { const pw = B(u, v, u + 1.06, v + .6, 9, 11.8, '#fbf9f4', { grain: false }); ['+v', '+u', '-u'].forEach(fc => D(pw, fc, fc === '+v' ? u : v, fc === '+v' ? u + 1.06 : v + .6, 9, 9.8, '#d8d2c6')); });   // 第二版（審稿：白床上的白枕頭看不見）：枕頭下緣一圈暗一階
        B(1.18, .98, 1.82, 1.22, 9, 12.4, '#d9cdb8', { grain: false });
        const th = B(.06, H - 1.05, W - .06, H - .4, 10.4, 11.4, knit, { grain: false });
        for (let a = .16; a < W - .1; a += .2) T(th, a, H - 1.05, a + .05, H - .4, kd);
        ['+u', '-u'].forEach(fc => { D(th, fc, H - 1.05, H - .4, 6.2, 11.4, knit); for (let b = H - 1.0; b < H - .42; b += .2) D(th, fc, b, b + .05, 6.2, 11.4, kd); });
        const hb = B(.04, .06, W - .04, .28, 0, 20, oak, { backPanel: true, grain: false });
        ['+v', '-v'].forEach(fc => { for (let a = .17; a < W - .1; a += .19) D(hb, fc, a, a + .04, 1, 19.2, sh(oak, -.2)); D(hb, fc, .04, W - .04, 19.2, 20, sh(oak, .18)); });
        break;
      }
      case 'nd2': {   // 北歐布沙發（3×2，四個方向，正面朝 +v）：淺橡木細高腳（看得到沙發底下的地板）、款式色布沙發（底下一條暗邊）、細扶手、兩塊坐墊兩塊靠墊；一顆白底灰條紋抱枕、一顆鼠尾草綠（綠款換米白）抱枕；右邊扶手搭一條米白流蘇毯
        // 第二版（審稿：細腳太短看不到、霧灰跟燕麥分不出來）：腳 4 顆、底座薄一點（坐面一樣 8）；霧灰冷一點
        const oak = '#d8b98a', fab = ['#d9cdb8', '#a8acae', '#a9b5a0'][c] || '#d9cdb8';
        [[.2, .2], [W - .3, .2], [.2, H - .3], [W - .3, H - .3]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 4, oak, { grain: false }));
        const base = B(.08, .08, W - .08, H - .08, 4, 6, fab, { grain: false }); D(base, '+v', .08, W - .08, 4, 4.6, sh(fab, -.22)); ['+u', '-u'].forEach(fc => D(base, fc, .08, H - .08, 4, 4.6, sh(fab, -.22)));
        B(.08, .08, W - .08, .4, 6, 15, fab, { grain: false });
        [[.08, .3], [W - .3, W - .08]].forEach(([u0, u1]) => { B(u0, .08, u1, H - .08, 6, 11, fab, { grain: false }); B(u0 + .01, .4, u1 - .01, H - .1, 11, 11.6, sh(fab, .12), { grain: false }); });
        [[.3, 1.5], [1.5, W - .3]].forEach(([u0, u1]) => { const sc = B(u0 + .03, .4, u1 - .03, H - .12, 6, 8, sh(fab, .06), { grain: false }); T(sc, u0 + .06, H - .3, u1 - .06, H - .14, sh(fab, .14)); B(u0 + .05, .4, u1 - .05, .64, 8, 14.4, sh(fab, .08), { grain: false }); });
        const p1 = B(.38, .66, .9, .9, 8, 12, '#f3efe6', { grain: false }); [9, 10.4].forEach(z => D(p1, '+v', .38, .9, z, z + .6, '#9a968e'));
        B(W - .92, .66, W - .4, .9, 8, 12, c === 2 ? '#ece5d8' : '#a9b5a0', { grain: false });
        const tw = B(W - .34, .55, W - .04, 1.3, 11.6, 12.2, '#efe6d6', { grain: false }); D(tw, '+u', .55, 1.3, 7, 12.2, '#efe6d6'); for (let b = .6; b < 1.28; b += .14) { D(tw, '+u', b, b + .05, 6.2, 7, '#c9bfae'); D(tw, '+u', b, b + .04, 7, 12, '#ddd2bf'); }
        break;
      }
      case 'nd3': case 'nd8': {   // 北歐餐桌椅（4×3，直放橫放）；北歐書桌椅 nd8（2026-12-17）跟它共用叉骨椅，畫在這一段最後面：淺橡木長桌（細腳、桌面前緣一條亮邊），桌上一條亞麻桌旗、一個白花瓶插尤加利葉、兩個白盤子；四張叉骨椅（原木或白色：細腳、紙纖編的坐面、彎彎的椅背頂橫條、中間一根 Y 字的椅背條）
        // 第二版（審稿：看不出 Y 字椅背、白椅像鬼影、坐面 9.4 比沙發高）：坐面降到 8；椅背頂一條彎木（中間低、兩端往上翹），中間一根 Y 字木條接到坐面；紙纖坐面燕麥色加格紋；白椅的木頭下緣一條暖灰邊
        const oak = '#d8b98a', wc = k === 'nd3' && c === 1, cw = wc ? '#efebe4' : sh(oak, -.08), ce = wc ? '#b8b0a2' : sh(oak, -.3), cord = '#d6c296';   // nd8 的椅子一律原木
        const ndChair = (u, v, face) => { const st0 = parts.length;
          legs(u + .16, v + .16, u + .84, v + .84, 7, cw, .08);
          const sf = B(u + .12, v + .12, u + .88, v + .88, 7, 7.6, cw, { grain: false }); ['+v', '-v'].forEach(fc => D(sf, fc, u + .12, u + .88, 7, 7.3, ce)); ['+u', '-u'].forEach(fc => D(sf, fc, v + .12, v + .88, 7, 7.3, ce));
          const sc = B(u + .16, v + .16, u + .84, v + .84, 7.6, 8, cord, { grain: false }); for (let t = .2; t < .8; t += .12) { T(sc, u + t, v + .16, u + t + .04, v + .84, sh(cord, -.16)); T(sc, u + .16, v + t, u + .84, v + t + .04, sh(cord, -.1)); }
          const ax = face === '+v' || face === '-v', bk = { '+v': v + .12, '-v': v + .76, '+u': u + .12, '-u': u + .76 }[face], lo = ax ? u : v;
          const bar = (i0, i1, z0, z1, col = cw) => ax ? B(i0, bk, i1, bk + .12, z0, z1, col, { grain: false }) : B(bk, i0, bk + .12, i1, z0, z1, col, { grain: false });
          bar(lo + .14, lo + .22, 8, 14.6); bar(lo + .78, lo + .86, 8, 14.6);
          bar(lo + .24, lo + .76, 14, 15); bar(lo + .24, lo + .76, 13.6, 14, ce); bar(lo + .08, lo + .24, 14.6, 16); bar(lo + .76, lo + .92, 14.6, 16); bar(lo + .04, lo + .12, 15.6, 16.6); bar(lo + .88, lo + .96, 15.6, 16.6);
          bar(lo + .46, lo + .54, 8, 11.2); bar(lo + .38, lo + .46, 11.2, 13.6); bar(lo + .54, lo + .62, 11.2, 13.6); bar(lo + .32, lo + .38, 12.6, 14); bar(lo + .62, lo + .68, 12.6, 14);
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        if (k === 'nd8') {   // 北歐書桌椅（3×2，四個方向，書桌靠牆在 -v、椅子在前面朝桌子）：淺橡木桌面（前緣亮邊）、左邊兩隻細腳；右邊一座款式色小抽屜櫃（三格、橢圓挖洞把手、四隻橡木短腳）；桌上一台開著的銀色筆電（晚上螢幕亮）、一盆白盆小仙人掌、一個馬克杯；前面一張叉骨椅
          const body = ['#efebe4', '#b9b8b3', '#9fb0bc'][c] || '#efebe4', zt = 12.6;
          legs(.14, .14, .9, .9, zt - 1, sh(oak, -.1), .1);
          [[W - .96, .16], [W - .3, .16], [W - .96, .8], [W - .3, .8]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, 1.6, sh(oak, -.06), { grain: false }));
          // 第二版（審稿：半顆的縫和把手縮小後變成一片雜點）：抽屜縫是連續一顆寬的暗線，分三格；每格中間一顆木色把手
          const dr = B(W - 1.0, .12, W - .22, .9, 1.6, zt - 1, body, { grain: false }), hd = c === 0 ? oak : '#efebe4', m = W - .61;
          [5, 8.2].forEach(z => D(dr, '+v', W - 1.0, W - .22, z, z + 1, sh(body, -.22)));
          [[1.6, 5], [6, 8.2], [9.2, zt - 1]].forEach(([z0, z1]) => D(dr, '+v', m - .1, m + .1, (z0 + z1) / 2 - .5, (z0 + z1) / 2 + .5, c === 0 ? sh(oak, -.12) : hd));
          const tp = B(.04, .06, W - .04, .98, zt - 1, zt, oak, { grain: false }); D(tp, '+v', .04, W - .04, zt - .4, zt, sh(oak, .18)); T(tp, .04, .06, W - .04, .14, sh(oak, .12));
          const lb = B(.9, .5, 1.6, .9, zt, zt + .4, '#c3c8cc', { grain: false }); T(lb, .96, .56, 1.54, .84, '#a9aeb2'); for (let i = 0; i < 3; i++) T(lb, 1.0, .6 + i * .07, 1.5, .64 + i * .07, '#8e9396');
          const sc = B(.9, .42, 1.6, .5, zt + .4, zt + 5, '#c3c8cc', { grain: false }); DG(sc, '+v', .96, 1.54, zt + .9, zt + 4.6, nt(night, '#cfe0f0', '#4a5562')); if (!night) D(sc, '+v', 1.0, 1.2, zt + 3, zt + 4.3, '#6a7684'); L(1.25, .5, zt + 3, 'screen');
          const pt = B(.3, .3, .5, .5, zt, zt + 1.6, '#f6f3ec', { grain: false }); T(pt, .33, .33, .47, .47, '#7a5a40'); B(.36, .36, .44, .44, zt + 1.6, zt + 3.4, '#6f9a6a', { grain: false }); B(.34, .38, .36, .42, zt + 2.2, zt + 2.8, '#6f9a6a', { grain: false });
          const mg = B(W - .56, .36, W - .38, .54, zt, zt + 1.8, '#efe6d6', { grain: false }); T(mg, W - .53, .39, W - .41, .51, '#6e4a30');
          ndChair(.7, 1.0, '-v');
          break;
        }
        legs(.62, .98, W - .62, H - .98, 12, sh(oak, -.1), .12);
        const tp = B(.5, .88, W - .5, H - .88, 12, 13.4, oak, { grain: false }); D(tp, '+v', .5, W - .5, 12.8, 13.4, sh(oak, .18)); T(tp, .5, .88, W - .5, .96, sh(oak, .14));
        T(tp, 1.2, .88, 2.8, H - .88, '#ece5d8'); T(tp, 1.2, .88, 1.26, H - .88, '#d6cebf'); T(tp, 2.74, .88, 2.8, H - .88, '#d6cebf');
        [[.85, 1.2], [W - 1.25, 1.42]].forEach(([u, v]) => { const pl = B(u, v, u + .38, v + .38, 13.4, 13.8, '#f6f3ec', { grain: false }); T(pl, u + .08, v + .08, u + .3, v + .3, '#e6e0d4'); });
        B(1.9, 1.38, 2.1, 1.6, 13.4, 16.8, '#f6f3ec', { grain: false });
        FN(2, 1.5, 16.8, 6, (x, a, b2) => bufO(x, a, b2, put => [[-1, -1], [-2, -2], [-2, -3], [-3, -4], [0, -1], [0, -2], [1, -3], [1, -4], [2, -5], [0, -3], [0, -4], [-1, -5]].forEach(([u, v], i) => put(u, v, i % 3 === 0 ? '#8fa892' : i % 3 === 1 ? '#a9bfa8' : '#7a9480'))));
        ndChair(1, 0, '+v'); ndChair(2, 0, '+v'); ndChair(1, 2, '-v'); ndChair(2, 2, '-v');
        break;
      }
      case 'nd4': {   // 北歐三腳立燈（1×1）：三支淺橡木細腳斜斜撐開（後面那支暗一階）、頂上一個銅色接頭，款式色的亞麻圓筒燈罩（直筒、上下一圈亮暗邊）；晚上燈罩透暖白光
        const oak = '#d8b98a', sc = ['#efe6d6', '#b9b8b3', '#dcbcb4'][c] || '#efe6d6';
        FN(.5, .5, 0, 21, (x, a, b2, nt2, P) => { const tp = P(.5, .5, 20).map(Math.round);
          [[.5, .12, sh(oak, -.22)], [.14, .78, oak], [.86, .78, sh(oak, -.1)]].forEach(([u, v, cc]) => { const ft = P(u, v, 0).map(Math.round); line(x, ft[0], ft[1], tp[0], tp[1], cc); }); x.fillStyle = '#b8894a'; x.fillRect(tp[0] - 1, tp[1] - 2, 2, 3); });
        FN(.5, .5, 20, 10, (x, a, b2, nt2) => { const bd = nt2 ? sh(sc, .3) : sc, pal = [sh(bd, .16), bd, sh(bd, -.16)];   // 第二版（審稿：燈罩是方塊）：圓筒，頂面一個橢圓（開口裡暗一階、晚上亮），左亮中本色右暗，下緣一圈暗
          tube(x, a, b2, 5, 2, 9, pal); band(x, a, b2, 5, 2, 0, 1, [sh(bd, -.08), sh(bd, -.2), sh(bd, -.3)]); fe(x, a, b2 - 9, 5, 2, sh(bd, .26)); fe(x, a, b2 - 9, 3.6, 1.2, nt2 ? '#fff1d0' : sh(sc, -.22)); });
        L(.5, .5, 24, 'warm'); break;
      }
      case 'nd5': {   // 北歐低櫃（2×1，貼牆，正面朝 +v）：四隻淺橡木細腳；款式色櫃身（白、霧灰、原木），左邊一扇直木條推門（原木款換白木條）、右邊一扇素面推門，兩個橢圓挖洞把手；淺橡木檯面；上面一個高高的米色陶瓶插乾燥蘆葦（蓬蓬的穗）、一疊書加一顆小香氛蠟燭
        const oak = '#d8b98a', body = ['#efebe4', '#b9b8b3', '#d8b98a'][c] || '#efebe4', dc = c === 2 ? '#efebe4' : oak;
        [[.15, .2], [W - .27, .2], [.15, H - .34], [W - .27, H - .34]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 3, sh(oak, -.06), { grain: false }));
        // 第二版（審稿：檯面 13.8 比餐桌還高，不像低櫃；蘆葦像鬱金香）：檯面降到 11；蘆葦改成四根 1 顆寬的細莖往外散開、微微往外彎，頂端各一條 2 顆寬的長穗（米白加燕麥色雜點、不描邊）
        const b = B(.08, .1, W - .08, H - .14, 3, 10.2, body, { grain: false }); D(b, '+v', .08, W - .08, 3, 3.6, sh(body, -.18));
        D(b, '+v', .14, W / 2 - .03, 4.2, 9.6, dc); for (let a = .24; a < W / 2 - .08; a += .12) D(b, '+v', a, a + .02, 4.2, 9.6, sh(dc, -.16));
        D(b, '+v', W / 2 + .03, W - .14, 4.2, 9.6, sh(body, .06)); D(b, '+v', W / 2 - .03, W / 2 + .03, 3.6, 9.8, sh(body, -.32));
        D(b, '+v', W / 2 - .17, W / 2 - .09, 6.8, 8.2, sh(dc, -.38)); D(b, '+v', W / 2 + .09, W / 2 + .17, 6.8, 8.2, sh(body, -.38));
        const tp = B(.06, .08, W - .06, H - .12, 10.2, 11, c === 2 ? sh(oak, .1) : oak, { grain: false }); D(tp, '+v', .06, W - .06, 10.6, 11, sh(oak, .2));
        const vs = B(.3, .34, .5, .56, 11, 16, '#e3d7c2', { grain: false }); D(vs, '+v', .3, .5, 15, 16, '#d2c4aa');
        FN(.4, .45, 16, 16, (x, a, b2) => bufO(x, a, b2, put => [[-5, -10], [-1, -14], [2, -13], [6, -9]].forEach(([tx, ty], s) => { const n = -ty;
          for (let i = 1; i <= n; i++) { const t = i / n, px = Math.round(tx * t * t), py = -i, dir = tx < 0 ? -1 : 1;
            if (t < .4) { put(px, py, '#a88e62'); continue; }
            const sp = hash(s * 31 + i, 7), end = i === n || t < .46; put(px, py, sp > .72 ? '#cdb994' : '#f6efe0'); if (!end) put(px + dir, py, sp < .3 ? '#cdb994' : '#e3d4b6');
            if (!end && hash(s * 17 + i, 3) > .45) put(px + (hash(s + i, 9) > .5 ? 2 * dir : -1 * dir), py, hash(i, s + 2) > .5 ? '#d8c8a8' : '#ebe0c8'); } })));   // 第二版（美術指導第二輪建議）：穗兩側往外撒雜點、不描線，比較像蒲葦
        B(1.1, .3, 1.62, .64, 11, 11.8, '#9fb0bc', { grain: false }); B(1.13, .33, 1.58, .62, 11.8, 12.6, '#ece5d8', { grain: false });   // 一疊書（第二輪：低櫃變矮，蠟燭拿掉只留書）
        break;
      }
      case 'nd7': {   // 北歐圓角茶几（2×1，直放橫放；第一輪室內設計師說系列缺茶几）：四支淺橡木細腳（往外斜一點），圓角長方桌面（原木或白，側邊 1.4 顆厚、上緣一圈亮），桌面比沙發坐面低一點（7）；桌上一本攤開的雜誌、一杯咖啡
        const oak = '#d8b98a', tc = c === 1 ? '#efebe4' : oak, zt = 7, ol = c === 1 ? '#b8b0a2' : sh(oak, -.3);
        [[.3, .26], [W - .38, .26], [.3, H - .34], [W - .38, H - .34]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, zt - 1.4, sh(oak, -.1), { grain: false }));
        parts.push({ t: 'fn', u0: .06, v0: .08, u1: W - .06, v1: H - .08, z0: zt - 1.4, z1: zt, u: W / 2, v: H / 2, z: zt - 1.4, draw: (x, a, b2, n2, P) => {
          ext(x, P, W / 2, H / 2, W / 2 - .06, H / 2 - .1, zt - 1.4, zt, tc, { sq: 6, top: sh(tc, .1) }); poly(x, ring(P, W / 2, H / 2, W / 2 - .12, H / 2 - .16, zt, 6), tc); if (c === 1) { const rr = ring(P, W / 2, H / 2, W / 2 - .06, H / 2 - .1, zt - 1.4, 6); rr.forEach((p, i) => { const q = rr[(i + 1) % rr.length]; line(x, p[0], p[1], q[0], q[1], ol); }); } } });   // 白款下緣描一圈暖灰（米白地上才看得到）
        const mg = B(.42, .3, 1.0, .7, zt, zt + .5, '#f6f3ec', { grain: false }); T(mg, .42, .3, .7, .7, '#9fb0bc'); T(mg, .72, .3, 1.0, .7, '#ece5d8'); T(mg, .7, .3, .72, .7, '#b8b0a2');
        const cup = B(1.3, .38, 1.48, .56, zt, zt + 2.2, '#f6f3ec', { grain: false }); T(cup, 1.33, .41, 1.45, .53, '#6e4a30'); B(1.48, .44, 1.54, .5, zt + .6, zt + 1.6, '#f6f3ec', { grain: false });
        break;
      }
      case 'nd6': {   // 北歐菱格地毯（4×3，地板層）：米白（或霧灰）羊毛底，內圈一道細框，裡面灰色細線交叉成菱形格（每格中間一顆小點）；兩頭短邊一排短流蘇
        const bg = c === 1 ? '#c9c8c3' : '#ece5d8', ln = c === 1 ? '#f3f0ea' : '#8e8a84';
        const r = B(.12, 0, W - .12, H, 0, .6, bg, { flat: true });
        T(r, .32, .22, W - .32, H - .22, ln); T(r, .36, .26, W - .36, H - .26, bg);
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: .6, z1: .62, u: W / 2, v: H / 2, z: .6, draw: (x, a, b2, n2, P) => {
          for (let t = .08; t < H - .05; t += .14) [[0, .12], [W - .12, W]].forEach(([e0, e1]) => { const p0 = P(e0, t, .6), p1 = P(e1, t, .6); line(x, p0[0], p0[1], p1[0], p1[1], sh(bg, -.12)); });   // 流蘇
          const u0 = .44, v0 = .3, u1 = W - .44, v1 = H - .3, s = .55; x.save(); clipPts(x, [P(u0, v0, .6), P(u1, v0, .6), P(u1, v1, .6), P(u0, v1, .6)]);
          for (let k2 = -8; k2 < 16; k2++) { const c0 = k2 * s; let p0 = P(c0, 0, .6), p1 = P(c0 + H, H, .6); line(x, p0[0], p0[1], p1[0], p1[1], ln); p0 = P(c0, H, .6); p1 = P(c0 + H, 0, .6); line(x, p0[0], p0[1], p1[0], p1[1], ln); }
          for (let k2 = -8; k2 < 16; k2++) for (let m = -8; m < 16; m++) { const A = (k2 + .5) * s, Bm = (m + .5) * s + H, u = (A + Bm) / 2, v = (Bm - A) / 2; if (u < u0 || u > u1 || v < v0 || v > v1) continue; const p = P(u, v, .6).map(Math.round); x.fillStyle = ln; x.fillRect(p[0], p[1], 1, 1); }
          x.restore(); } });
        break;
      }
      // ---- 2026-12-14 成套家具（set3）：中式古早系列（八仙桌、紅木太師椅、宮燈、回紋地毯；字畫橫幅在 picFn），木頭跟刺繡花鳥座屏 scr14 同一種紅木 #7a3a2a（另一款黃花梨），金 #d4a83c ----
      case 'zs1': {   // 八仙桌（2×2）：方桌，四隻方腳（腳底一點往內勾的馬蹄足），桌面下一圈內縮的束腰，四面雕花牙板（中間一朵亮一階的雲紋、兩端往下垂的牙頭）；桌面厚、上緣一條亮邊；桌上一把白瓷青花茶壺、兩個小茶杯
        const wd = c === 1 ? '#b07a42' : '#7a3a2a', lt = sh(wd, .2), dk = sh(wd, -.15), zt = 15;
        // 第二版（美術指導建議：縮小後看不出牙板、束腰）：馬蹄足往內勾 1 顆；牙板下緣一條亮一階的弧線（中間低、兩頭往上收）
        [[.12, .12], [W - .26, .12], [.12, H - .26], [W - .26, H - .26]].forEach(([u, v]) => { B(u, v, u + .14, v + .14, 1, zt - 2.4, wd); const du = u < W / 2 ? .05 : -.05, dv = v < H / 2 ? .05 : -.05; B(u + du, v + dv, u + .14 + du, v + .14 + dv, 0, 1, dk); });
        const ap = B(.12, .12, W - .12, H - .12, zt - 4.4, zt - 2.4, wd); ['+v', '-v', '+u', '-u'].forEach(fc => { D(ap, fc, .26, W - .26, zt - 4.4, zt - 3.8, dk); [[.3, .5, 3.6], [.5, .75, 3.9], [.75, W - .75, 4.2], [W - .75, W - .5, 3.9], [W - .5, W - .3, 3.6]].forEach(([a0, a1, d]) => D(ap, fc, a0, a1, zt - d, zt - d + .5, lt)); D(ap, fc, W / 2 - .12, W / 2 + .12, zt - 3.4, zt - 2.8, sh(wd, .35)); [.26, W - .42].forEach(a => D(ap, fc, a, a + .16, zt - 5.4, zt - 4.4, wd)); });
        B(.18, .18, W - .18, H - .18, zt - 2.4, zt - 1.6, dk);
        const tp = B(.06, .06, W - .06, H - .06, zt - 1.6, zt, wd); ['+v', '+u', '-u', '-v'].forEach(fc => D(tp, fc, .06, W - .06, zt - .4, zt, lt)); T(tp, .06, .06, W - .06, .14, lt);
        const pot = B(.78, .8, 1.08, 1.1, zt, zt + 2.8, '#f6f3ec', { grain: false }); D(pot, '+v', .78, 1.08, zt + .8, zt + 1.6, '#4a6fa8'); D(pot, '+u', .8, 1.1, zt + .8, zt + 1.6, '#4a6fa8'); B(.88, .9, .98, 1.0, zt + 2.8, zt + 3.4, '#4a6fa8', { grain: false }); B(1.08, .9, 1.2, .98, zt + 1.4, zt + 2.2, '#f6f3ec', { grain: false });
        [[1.3, .92], [1.22, 1.22]].forEach(([u, v]) => { const cp = B(u, v, u + .14, v + .14, zt, zt + 1.2, '#f6f3ec', { grain: false }); T(cp, u + .02, v + .02, u + .12, v + .12, '#a8783a'); });
        break;
      }
      case 'zs2': {   // 紅木太師椅（1×1，四個方向，正面朝 +v；跟新春的太師椅分開：新春款深色寬背板、紅錦坐墊）：官帽椅——椅背頂一根搭腦，兩端伸出後柱外面再往上翹；中間一片窄的靠背板，上面一顆亮一階的圓形雲紋；藤編坐面（米色格紋、沒有坐墊）；兩邊扶手、前面一根腳踏棖
        const wd = c === 1 ? '#b07a42' : '#7a3a2a', lt = sh(wd, .22), rat = '#d8c08a';
        legs(.1, .1, .9, .9, 7.2, wd, .1); B(.1, .84, .9, .94, .8, 1.6, lt, { grain: false });
        const sf = B(.06, .06, .94, .94, 7.2, 8.2, wd); D(sf, '+v', .06, .94, 6.4, 7.2, wd); D(sf, '+v', .3, .7, 6.4, 6.8, lt);
        const st = B(.14, .14, .86, .86, 8.2, 8.4, rat, { grain: false }); for (let t = .18; t < .84; t += .1) { T(st, .14 + t - .14, .14, .14 + t - .1, .86, sh(rat, -.14)); T(st, .14, .14 + t - .14, .86, .14 + t - .1, sh(rat, -.08)); }
        [.08, .82].forEach(u => B(u, .08, u + .1, .18, 8.2, 18.6, wd));
        const sp = B(.4, .1, .6, .16, 8.2, 18, wd); D(sp, '+v', .42, .58, 14.4, 16.8, lt); D(sp, '+v', .46, .54, 15, 16.2, sh(wd, -.1)); D(sp, '-v', .42, .58, 14.4, 16.8, lt);
        B(-.04, .07, 1.04, .19, 18.6, 19.6, wd); B(-.1, .07, .04, .19, 19.6, 20.6, lt); B(.96, .07, 1.1, .19, 19.6, 20.6, lt); B(.3, .07, .7, .19, 19.6, 20, lt);
        [[.06, .16], [.84, .94]].forEach(([u0, u1]) => { B(u0, .8, u1, .9, 8.2, 12.6, wd); B(u0 - .01, .16, u1 + .01, .92, 12.6, 13.4, wd); D(B(u0, .16, u1, .8, 9.8, 10.4, lt), '+u', .16, .8, 9.8, 10.4, lt); });
        break;
      }
      case 'zs6': {   // 翹頭案（3×1，貼牆，正面朝 +v；第一輪室內設計師說系列缺它：廳堂北牆一張條案、上面掛字畫，前面才是八仙桌和兩張太師椅）：長條案面（前緣一條亮邊）、兩頭往上翹；四隻方腳、腳上牙頭、前面一條牙板（下緣亮一階的弧線）；兩頭腳之間一塊擋板（中間一圈亮一階的圓雕）、下面一根橫棖；案上左邊一個青花瓶插一枝梅花、右邊一座小座鐘
        const wd = c === 1 ? '#b07a42' : '#7a3a2a', lt = sh(wd, .2), dk = sh(wd, -.15), zt = 15.6;
        [[.3, .2], [W - .42, .2], [.3, H - .32], [W - .42, H - .32]].forEach(([u, v]) => B(u, v, u + .12, v + .12, 0, zt - 1.2, wd));
        [.3, W - .42].forEach(u => { B(u, .32, u + .12, H - .32, 1.4, 2.2, wd); const ep = B(u + .02, .32, u + .1, H - .32, 8.6, zt - 2.4, wd); ['+u', '-u'].forEach(fc => { D(ep, fc, .38, H - .38, 9.2, zt - 3, dk); D(ep, fc, .44, H - .44, 10.4, zt - 4.2, lt); D(ep, fc, .48, H - .48, 11, zt - 4.8, dk); }); });
        const ap = B(.3, .2, W - .3, H - .2, zt - 2.4, zt - 1.2, wd); [[.42, .7, 2.6], [.7, W - .7, 2.9], [W - .7, W - .42, 2.6]].forEach(([a0, a1, d]) => D(ap, '+v', a0, a1, zt - d, zt - d + .4, lt)); [.3, W - .5].forEach(a => D(ap, '+v', a, a + .2, zt - 3.4, zt - 2.4, wd));
        const tp = B(.12, .16, W - .12, H - .16, zt - 1.2, zt, wd); D(tp, '+v', .12, W - .12, zt - .4, zt, lt); T(tp, .12, .16, W - .12, .24, lt);
        [[-.02, .14], [W - .14, W + .02]].forEach(([u0, u1]) => { const ed = B(u0, .16, u1, H - .16, zt - 1.2, zt + 2.4, wd); D(ed, '+v', u0, u1, zt + 1.8, zt + 2.4, lt); T(ed, u0, .16, u1, H - .16, lt); });   // 翹頭（第二版：再翹 1 顆）
        B(.62, .38, .84, .62, zt, zt + .8, '#f6f3ec', { grain: false }); const vs = B(.58, .34, .88, .66, zt + .8, zt + 3.8, '#f6f3ec', { grain: false }); D(vs, '+v', .58, .88, zt + 1.8, zt + 2.6, '#4a6fa8'); D(vs, '+u', .34, .66, zt + 1.8, zt + 2.6, '#4a6fa8'); B(.66, .44, .8, .56, zt + 3.8, zt + 5, '#f6f3ec', { grain: false });
        FN(.73, .5, zt + 5, 8, (x, a, b2) => bufO(x, a, b2, put => { [[0, 0], [0, -1], [-1, -2], [-1, -3], [-2, -4], [-2, -5], [0, -2], [1, -3], [2, -4], [2, -5], [3, -6]].forEach(([u, v]) => put(u, v, '#6e4528')); [[-3, -5], [-2, -6], [-1, -4], [1, -4], [3, -5], [4, -7], [2, -6], [-1, -6]].forEach(([u, v], i) => put(u, v, i % 3 ? '#f2b8c0' : '#ffffff')); }));
        // 第二版（美術指導、妹妹：座鐘縮小像金色十字、小黃點）：大一點的深木框座鐘，中間一顆米白圓錶面（四角切掉）、兩根指針；拿掉頂上的金塊
        const cl = B(W - 1.08, .3, W - .56, .62, zt, zt + 5.6, sh(wd, -.06)); D(cl, '+v', W - 1.0, W - .64, zt + 1.2, zt + 4.6, '#f6f3ec'); [[W - 1.0, W - .94], [W - .7, W - .64]].forEach(([a0, a1]) => { D(cl, '+v', a0, a1, zt + 1.2, zt + 1.8, sh(wd, -.06)); D(cl, '+v', a0, a1, zt + 4, zt + 4.6, sh(wd, -.06)); });
        D(cl, '+v', W - .84, W - .8, zt + 2.8, zt + 4.2, '#3d4246'); D(cl, '+v', W - .84, W - .72, zt + 2.6, zt + 3, '#3d4246'); D(cl, '+v', W - 1.08, W - .56, zt + 5, zt + 5.6, lt);
        break;
      }
      case 'zs3': {   // 宮燈（1×1）：十字木腳座、一根木桿，桿頂一盞六角宮燈：金色燈頂四角往上翹、頂上一顆珠；木框、正中一根立柱，絹布兩面（左亮右暗）各畫一圈圓形團花（第一版畫成十字像醫院標誌，改成圓圈）；下緣金邊、三串紅流蘇垂下來；晚上絹布透暖光
        // 第二版（美術指導：扁的正面方框像方旗、招牌）：燈身畫成立體的六角——左邊一面亮、正面一面（團花）、右邊一面暗，四根木柱；金頂四角各往上翹 2 顆；流蘇拉長、只有 1 顆寬；晚上三面絹布整片透光
        const wd = '#7a3a2a', silk = c === 1 ? ['#f2e6cc', '#faf2e0', '#ddcfb0', '#c8432f', '#7a9a55'] : ['#c8432f', '#d8584a', '#a8322a', '#f2c94c', '#f2c94c'];
        B(.18, .44, .82, .56, 0, 1.2, wd); B(.44, .18, .56, .82, 0, 1.2, wd); B(.45, .45, .55, .55, 1.2, 15, wd);
        const LAN = ['......yYy......', 'Y.....YYY.....Y', 'YY...YYYYY...YY', '.YYYYYYYYYYYYY.', '..yyyyyyyyyyy..', '..kLLkrrrrrkRk.', '..kLLkrrrrrkRk.', '..kLLkrfffrkRk.', '..kLLkfrrrfkRk.', '..kLgkfrgrfkgk.', '..kLLkfrrrfkRk.', '..kLLkrfffrkRk.', '..kLLkrrrrrkRk.', '..kkkkkkkkkkkk.', '.YYYYYYYYYYYYY.', '...y...y...y...', '...t...t...t...', '...t...t...t...', '...t...t...t...', '...t...t...t...', '...T...T...T...'];
        FN(.5, .5, 15, 15, (x, a, b2) => bufO(x, a, b2, put => LAN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return;
          const nr = night && 'rLRfg'.includes(ch); put(i - 7, j - 14, nr ? { r: '#ffe2a8', L: '#fff0c8', R: '#f6c884', f: '#f09a5a', g: '#f6c884' }[ch] : { y: '#a77f25', Y: '#d4a83c', k: '#8a4a32', r: silk[0], L: silk[1], R: silk[2], f: silk[3], g: silk[4], t: '#c8432f', T: '#8f2c24' }[ch]); })), '#5a3024'));
        L(.5, .5, 20, 'warm'); break;
      }
      case 'zs4': {   // 回紋地毯（4×3，地板層）：款式色（藏青／米黃）的底，外圈一條米白（米黃款換藏青）寬框、框裡一圈連續的回紋（金色），四個角各一塊四分之一圓的角花，正中一朵圓形團花（金、米白、紅一點花心）
        const fd = c === 1 ? '#e3d2a8' : '#3b5078', bd = c === 1 ? '#3b5078' : '#e9dcc3', gd = c === 1 ? '#e8c35a' : '#d4a83c', mt = c === 1 ? '#c8a96a' : '#c9a24a';
        const r = B(0, 0, W, H, 0, .6, bd, { flat: true }); T(r, .36, .36, W - .36, H - .36, fd); T(r, .04, .04, W - .04, .07, gd); T(r, .04, H - .07, W - .04, H - .04, gd); T(r, .04, .04, .07, H - .04, gd); T(r, W - .07, .04, W - .04, H - .04, gd);
        const fret = (u, v) => { const s = .24, t = .035; T(r, u, v, u + s, v + t, gd); T(r, u, v, u + t, v + s, gd); T(r, u, v + s - t, u + s * .7, v + s, gd); T(r, u + s * .7 - t, v + s * .3, u + s * .7, v + s, gd); T(r, u + s * .35, v + s * .3, u + s * .7, v + s * .3 + t, gd); };
        for (let u = .1; u < W - .3; u += .3) { fret(u, .07); fret(u, H - .33); }
        for (let v = .4; v < H - .5; v += .3) { fret(.07, v); fret(W - .33, v); }
        parts.push({ t: 'fn', u0: .36, v0: .36, u1: W - .36, v1: H - .36, z0: .6, z1: .62, u: W / 2, v: H / 2, z: .6, draw: (x, a, b2, n2, P) => {
          const disc = (cu, cv, rr, col) => { const pts = []; for (let k2 = 0; k2 < 32; k2++) { const th = k2 / 32 * Math.PI * 2; pts.push(P(cu + Math.cos(th) * rr, cv + Math.sin(th) * rr, .6)); } poly(x, pts, col); };
          x.save(); clipPts(x, [P(.36, .36, .6), P(W - .36, .36, .6), P(W - .36, H - .36, .6), P(.36, H - .36, .6)]);
          [[.36, .36], [W - .36, .36], [.36, H - .36], [W - .36, H - .36]].forEach(([u, v]) => { disc(u, v, .72, gd); disc(u, v, .62, fd); disc(u, v, .48, mt); disc(u, v, .36, fd); disc(u, v, .22, gd); });   // 第二版（美術指導：角花太小只剩一個方塊）：放大、多一圈
          x.restore();
          [[.78, gd], [.7, fd], [.6, bd], [.5, gd], [.4, fd], [.3, mt], [.16, '#b33a2f']].forEach(([rr, col]) => disc(W / 2, H / 2, rr, col));
          for (let k2 = 0; k2 < 8; k2++) { const th = k2 / 8 * Math.PI * 2; disc(W / 2 + Math.cos(th) * .62, H / 2 + Math.sin(th) * .62, .07, gd); } } });
        break;
      }
      // ---- 2026-12-14 成套家具（set3）：和室系列（桐木衣櫃；月見掛軸在 picFn），木頭跟和紙格子屏風同一種原木、鐵件用灰（不要接近純黑） ----
      case 'ws1': {   // 桐木衣櫃（2×1，貼牆，正面朝 +v；日式箪笥）：淺桐木（或焦茶）櫃身、底下一條台座，上下兩段疊起來（中間一條暗縫、兩頭鐵角片）；上段兩個半寬小抽屜，下段三個全寬大抽屜，抽屜之間 1 顆暗縫；每個抽屜一兩個灰鐵把手（圓座＋橫把）；四個角包鐵片，兩側各一個提把；頂上站一隻木芥子娃娃（黑髮、米白臉、紅身體、身上小花）
        // 第二版（美術指導：桐木款的縫和包鐵是散開的灰褐小點，像沙子、發霉）：不畫木紋雜點；抽屜之間的縫是連續 1 顆的實線（桐木款 #c4ad86）、上下兩段之間 2 顆；把手只有圓座、橫把各一塊；包鐵是角上的 L 形；娃娃縮小一點、站在櫃頂右後
        const kiri = c === 1 ? '#8a5a36' : '#e3cfa8', fc = sh(kiri, .06), gap = c === 1 ? sh(kiri, -.28) : '#c4ad86', seam = c === 1 ? sh(kiri, -.36) : '#a8916a', ir = '#5e6468', irL = '#8a9094', top = 25, px = 1 / 12;
        const pl = B(.06, .08, W - .06, H - .1, 0, 1.6, sh(kiri, -.14), { grain: false }); D(pl, '+v', .06, W - .06, 1.2, 1.6, sh(kiri, -.04));
        const b = B(.08, .1, W - .08, H - .14, 1.6, top, kiri, { grain: false });
        D(b, '+v', .1, W - .1, 1.6, top - .4, gap);
        const drw = (a0, a1, z0, z1, n) => { D(b, '+v', a0 + px, a1 - px, z0 + 1, z1, fc); D(b, '+v', a0 + px, a1 - px, z1 - .6, z1, sh(fc, .1));
          (n === 2 ? [a0 + (a1 - a0) * .25, a0 + (a1 - a0) * .75] : [(a0 + a1) / 2]).forEach(m => { const zm = (z0 + z1) / 2 + .4; D(b, '+v', m - px, m + px, zm - 1, zm, ir); D(b, '+v', m - 2 * px, m + 2 * px, zm, zm + 1, irL); }); };
        drw(.1, W / 2, 19.6, top - .4, 1); drw(W / 2, W - .1, 19.6, top - .4, 1);
        D(b, '+v', .08, W - .08, 18.6, 20.6, seam);
        drw(.1, W - .1, 13, 18.6, 2); drw(.1, W - .1, 7.4, 13, 2); drw(.1, W - .1, 1.8, 7.4, 2);
        [[.08, 1], [W - .08, -1]].forEach(([a, d]) => [[1.6, 1], [top - .4, -1]].forEach(([z, e]) => { const a1 = a + d * .2; D(b, '+v', Math.min(a, a1), Math.max(a, a1), e > 0 ? z : z - 1, e > 0 ? z + 1 : z, ir); D(b, '+v', Math.min(a, a + d * px * 1.2), Math.max(a, a + d * px * 1.2), e > 0 ? z : z - 2.4, e > 0 ? z + 2.4 : z, ir); }));   // 包鐵：四個角各一個 L
        ['+u', '-u'].forEach(fc2 => { D(b, fc2, .35, .65, 21.8, 22.6, ir); D(b, fc2, .1, H - .14, 18.6, 20.6, seam); });
        B(.04, .06, W - .04, H - .1, top, top + .6, sh(kiri, .1), { grain: false });
        // 木芥子娃娃第三版（室內設計師：8 顆約 45 公分太大，美術指導說縮過剛好 → 折衷 6 顆）
        FN(W - .32, .3, top + .6, 6, (x, a, b2) => bufO(x, a, b2, put => ['.kkk.', 'cecec', '.cmc.', '.rrr.', '.rpr.', '.rrr.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 2, j - 6, { k: '#4a4f53', c: '#f6efe2', e: '#4a4f53', m: '#e88a9a', r: '#c8432f', p: '#f2c94c' }[ch]); })), '#7a4a2a'));
        break;
      }
      // ---- 2026-12-14 成套家具（set3）：老家系列（古早竹床、紗櫥、綠燈罩檯燈），跟大同電鍋、神明桌、紅色塑膠椅同一套台灣阿嬤家 ----
      case 'lj1': case 'lj5': {   // 古早竹床（2×4，四個方向，床頭朝 -v）：竹子床架（黃綠色竹竿、每隔一段一圈深一階的竹節、四隻竹腳、腳之間一圈低橫竿），床面一排竹條；上面鋪一張草蓆（草黃色橫紋、兩條長邊包深綠布邊）；床頭一道矮竹欄杆；款式色的客家花布枕頭（紅底或藍底、白粉綠小花），床尾一條摺起來的粉紅條紋毛巾被，蓆上一把蒲扇
        const bm = '#c8b46a', nd = '#a8944a', bl = '#e0d08a', mat = '#d8c48a', base = c === 1 ? '#4a6fa8' : '#c8432f';
        [[.06, .1], [W - .16, .1], [.06, H - .2], [W - .16, H - .2]].forEach(([u, v]) => { const lg = B(u, v, u + .1, v + .1, 0, 7, bm, { grain: false }); ['+v', '+u'].forEach(fc => [2.2, 4.6].forEach(z => D(lg, fc, fc === '+v' ? u : v, (fc === '+v' ? u : v) + .1, z, z + .4, nd))); });
        [[.08, .12, .14, H - .12], [W - .14, .12, W - .08, H - .12]].forEach(([u0, v0, u1, v1]) => B(u0, v0, u1, v1, 2, 2.6, nd, { grain: false }));
        const sl = B(.1, .12, W - .1, H - .12, 5.8, 6.6, bm, { grain: false }); for (let a = .18; a < W - .1; a += .14) T(sl, a, .12, a + .03, H - .12, nd);
        [[.04, .14], [W - .14, W - .04]].forEach(([u0, u1]) => { const rl = B(u0, .08, u1, H - .08, 6, 7.4, bm, { grain: false }); for (let b = .42; b < H - .2; b += .42) { D(rl, u0 < .1 ? '-u' : '+u', b, b + 1 / 12, 6, 7.4, nd); T(rl, u0, b, u1, b + 1 / 12, nd); } T(rl, u0, .08, u0 + .03, H - .08, bl); });   // 第二版（審稿）：竹節每 5 顆一圈
        const mt = B(.16, .3, W - .16, H - .2, 6.6, 7, mat, { grain: false }); for (let b = .36; b < H - .24; b += .12) T(mt, .2, b, W - .2, b + .04, sh(mat, -.1)); T(mt, .16, .3, .22, H - .2, '#5f7a4a'); T(mt, W - .22, .3, W - .16, H - .2, '#5f7a4a');
        const pw = B(.32, .36, W - .32, .9, 7, 9.4, base, { grain: false }); [[.45, .48, '#f6f3ec'], [.8, .7, '#f2b8c0'], [1.15, .5, '#f6f3ec'], [1.45, .74, '#7aa86a'], [.6, .76, '#7aa86a'], [1.3, .42, '#f2b8c0']].forEach(([u, v, cc]) => { if (u < W - .36) T(pw, u, v, u + .08, v + .08, cc); });
        [.5, .9, 1.3].forEach(u => { if (u < W - .4) D(pw, '+v', u, u + .08, 8, 8.6, '#f6f3ec'); });
        const tw = B(.24, H - 1.05, W - .24, H - .45, 7, 8.4, '#f2c4c4', { grain: false }); for (let b = H - 1.0; b < H - .48; b += .16) T(tw, .24, b, W - .24, b + .06, '#f6f3ec'); D(tw, '+v', .24, W - .24, 7, 7.6, '#e0a8a8');
        FN(W / 2 + .2, H / 2, 7, 3, (x, a, b2) => bufO(x, a, b2, put => ['..ddd..', '.ddDdd.', 'dDdddDd', '.ddddd.', '...h...', '...h...', '...h...'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 3, j - 6, { d: '#e0cf9a', D: '#c8b47a', h: '#7a4a2a' }[ch]); })), '#9a8456'));   // 蒲扇（第二版）：扇柄深一點、長 3 顆
        [[.04, .14], [W - .14, W - .04]].forEach(([u0, u1]) => { const po = B(u0, .02, u1, .12, 7, 12, bm, { grain: false, backPanel: true }); ['+v', '+u', '-u'].forEach(fc => D(po, fc, fc === '+v' ? u0 : .02, fc === '+v' ? u1 : .12, 8.6, 9, nd)); });
        [9.4, 11.6].forEach(z => { const hr = B(.04, .04, W - .04, .1, z, z + .6, bm, { grain: false, backPanel: true }); for (let a = .46; a < W - .3; a += .42) D(hr, '+v', a, a + 1 / 12, z, z + .6, nd); });
        if (k === 'lj5') {   // 掛蚊帳的竹床（2026-12-15）：竹床四個角再立四根竹竿（每 5 顆一圈竹節）到 30，撐起一頂白紗蚊帳——四面半透明白紗從床面垂到帳頂（直皺褶、下緣塞進床邊那一圈白一點）、上緣米白布邊加淡藍線、帳頂一片薄紗；跟蚊帳 lj4 同一套畫法
          const HT = 30, zb = 7, gz = 'rgba(250,250,244,.4)', fold = 'rgba(255,255,255,.45)', px = 1 / 12;
          [[.02, .02], [W - .1, .02], [.02, H - .1], [W - .1, H - .1]].forEach(([u, v]) => { const po = B(u, v, u + .08, v + .08, 0, HT + .6, bm, { grain: false }); for (let z = 5; z < HT; z += 5) ['+v', '+u'].forEach(fc => D(po, fc, fc === '+v' ? u : v, (fc === '+v' ? u : v) + .08, z, z + .5, nd)); });
          const wall = (u0, v0, u1, v1, faces, a0, a1) => { const p = scrPlane(u0, v0, u1, v1, zb, HT); faces.forEach(fc => { D(p, fc, a0, a1, zb, HT, gz); for (let a = a0 + .14; a < a1 - .08; a += .2) D(p, fc, a, a + px, zb + 1, HT - 1.6, fold); D(p, fc, a0, a1, zb, zb + 1.2, 'rgba(246,242,232,.6)'); }); };
          wall(.08, .05, W - .08, .07, ['+v', '-v'], .08, W - .08); wall(.08, H - .07, W - .08, H - .05, ['+v', '-v'], .08, W - .08);
          wall(.05, .08, .07, H - .08, ['+u', '-u'], .08, H - .08); wall(W - .07, .08, W - .05, H - .08, ['+u', '-u'], .08, H - .08);
          [[.04, .04, W - .04, .08], [.04, H - .08, W - .04, H - .04], [.04, .04, .08, H - .04], [W - .08, .04, W - .04, H - .04]].forEach(([u0, v0, u1, v1]) => { const ed = B(u0, v0, u1, v1, HT - 1.6, HT, '#ece4d2', { grain: false }); ['+v', '-v'].forEach(fc => D(ed, fc, u0, u1, HT - 1.1, HT - .7, '#8aa6c0')); ['+u', '-u'].forEach(fc => D(ed, fc, v0, v1, HT - 1.1, HT - .7, '#8aa6c0')); });
          parts.push({ t: 'fn', topPanel: true, u0: .08, v0: .08, u1: W - .08, v1: H - .08, z0: HT - .2, z1: HT, u: W / 2, v: H / 2, z: HT, draw: (x, a, b2, n2, P) => poly(x, [P(.08, .08, HT), P(W - .08, .08, HT), P(W - .08, H - .08, HT), P(.08, H - .08, HT)], 'rgba(250,250,244,.34)') });
        }
        break;
      }
      case 'lj4': {   // 蚊帳（2×4，四個方向，枕頭朝 -v；第一輪室內設計師說老家缺它）：打地鋪用——地上一張草蓆（綠布邊）、一條米白薄被、一顆款式色花布枕；四根竹竿（每 5 顆一圈竹節）撐起一頂白紗帳：四面半透明白紗（幾條直的皺褶、下擺白一點），上緣一圈米白布邊加一條淡藍線，頂上一片薄紗；家具不能疊，所以不罩在竹床上，自己就是一個睡的地方
        // 第二版（審稿收尾）：草蓆深一點、綠布邊深一階（透過紗帳看得出是打地鋪）；直皺褶密一點；四面下緣多一層往內垂的布；帳頂一片半透明白紗（最後畫，蓋在整頂上面）
        const bm = '#c8b46a', nd = '#a8944a', mat = '#c8b076', base = c === 1 ? '#4a6fa8' : '#c8432f', HT = 24, gz = 'rgba(250,250,244,.4)', fold = 'rgba(255,255,255,.45)', px = 1 / 12;
        const mt = B(.12, .12, W - .12, H - .12, 0, .8, mat, { grain: false }); for (let b = .2; b < H - .14; b += .12) T(mt, .16, b, W - .16, b + .04, sh(mat, -.12)); T(mt, .12, .12, .18, H - .12, '#4a6a3a'); T(mt, W - .18, .12, W - .12, H - .12, '#4a6a3a');
        const qu = B(.26, 1.2, W - .26, H - .32, .8, 2.2, '#f3ece0', { grain: false }); for (let b = 1.4; b < H - .4; b += .4) T(qu, .26, b, W - .26, b + .04, '#e2d8c4'); B(.26, .98, W - .26, 1.2, .8, 2.6, '#fbf8f0', { grain: false });
        const pw = B(.46, .32, W - .46, .82, .8, 2.8, base, { grain: false }); [[.56, .4, '#f6f3ec'], [.9, .62, '#f2b8c0'], [1.2, .44, '#7aa86a'], [.7, .66, '#7aa86a']].forEach(([u, v, cc]) => { if (u < W - .5) T(pw, u, v, u + .08, v + .08, cc); });
        [[.04, .04], [W - .12, .04], [.04, H - .12], [W - .12, H - .12]].forEach(([u, v]) => { const po = B(u, v, u + .08, v + .08, 0, HT + .6, bm, { grain: false }); for (let z = 5; z < HT; z += 5) ['+v', '+u'].forEach(fc => D(po, fc, fc === '+v' ? u : v, (fc === '+v' ? u : v) + .08, z, z + .5, nd)); });
        const wall = (u0, v0, u1, v1, faces, a0, a1) => { const p = scrPlane(u0, v0, u1, v1, 0, HT); faces.forEach(fc => { D(p, fc, a0, a1, 0, HT, gz); for (let a = a0 + .14; a < a1 - .08; a += .2) D(p, fc, a, a + px, 1, HT - 1.6, fold); D(p, fc, a0, a1, 0, 1.2, 'rgba(246,242,232,.6)'); }); };
        wall(.1, .07, W - .1, .09, ['+v', '-v'], .1, W - .1); wall(.1, H - .09, W - .1, H - .07, ['+v', '-v'], .1, W - .1);
        wall(.07, .1, .09, H - .1, ['+u', '-u'], .1, H - .1); wall(W - .09, .1, W - .07, H - .1, ['+u', '-u'], .1, H - .1);
        [[.06, .06, W - .06, .1], [.06, H - .1, W - .06, H - .06], [.06, .06, .1, H - .06], [W - .1, .06, W - .06, H - .06]].forEach(([u0, v0, u1, v1]) => { const ed = B(u0, v0, u1, v1, HT - 1.6, HT, '#ece4d2', { grain: false }); ['+v', '-v'].forEach(fc => D(ed, fc, u0, u1, HT - 1.1, HT - .7, '#8aa6c0')); ['+u', '-u'].forEach(fc => D(ed, fc, v0, v1, HT - 1.1, HT - .7, '#8aa6c0')); });
        const hem = (u0, v0, u1, v1, faces, a0, a1) => { const p = scrPlane(u0, v0, u1, v1, 0, 1); faces.forEach(fc => D(p, fc, a0, a1, 0, 1, 'rgba(246,242,232,.55)')); };   // 下緣往內垂的那一圈布（往內 1 顆）
        hem(.14, .12, W - .14, .14, ['+v', '-v'], .14, W - .14); hem(.14, H - .14, W - .14, H - .12, ['+v', '-v'], .14, W - .14); hem(.12, .14, .14, H - .14, ['+u', '-u'], .14, H - .14); hem(W - .14, .14, W - .12, H - .14, ['+u', '-u'], .14, H - .14);
        parts.push({ t: 'fn', topPanel: true, u0: .1, v0: .1, u1: W - .1, v1: H - .1, z0: HT - .2, z1: HT, u: W / 2, v: H / 2, z: HT, draw: (x, a, b2, n2, P) => poly(x, [P(.1, .1, HT), P(W - .1, .1, HT), P(W - .1, H - .1, HT), P(.1, H - .1, HT)], 'rgba(250,250,244,.34)') });
        break;
      }
      case 'lj2': {   // 紗櫥（2×1，貼牆，正面朝 +v）：款式色（原木／淺綠漆）木櫃、四隻短腳；上段兩扇紗門（木框、裡面看得到兩層碗盤：藍邊白碗疊一疊、一落盤子、一個醬油瓶，前面一層細細的綠紗網），中間一排兩個小抽屜，下段兩扇木門（凸起的門板、黃銅小圓把手）；頂上一個紅色花花的熱水瓶（銀蓋）
        const wd = c === 1 ? '#9cbfa8' : '#a8784a', dk = sh(wd, -.3), lt = sh(wd, .12), br = '#c9a24a', top = 27, inn = c === 1 ? '#6e8a78' : '#6e4e34';
        legs(.12, .16, W - .12, H - .18, 2, dk, .1);
        const b = B(.08, .1, W - .08, H - .14, 2, top, wd, { grain: false });
        [[.14, W / 2 - .03], [W / 2 + .03, W - .14]].forEach(([a0, a1]) => { D(b, '+v', a0, a1, 2.8, 11.4, dk); D(b, '+v', a0 + .02, a1 - .02, 3, 11.2, wd); D(b, '+v', a0 + .12, a1 - .12, 4.4, 10, lt); D(b, '+v', a0 + .12, a1 - .12, 4.4, 5, sh(wd, -.12));
          const kx = a0 < W / 2 - .1 ? a1 - .14 : a0 + .08; D(b, '+v', kx, kx + .06, 7, 8, br);
          D(b, '+v', a0, a1, 12, 15, dk); D(b, '+v', a0 + 1 / 12, a1 - 1 / 12, 12.8, 14.2, lt); D(b, '+v', (a0 + a1) / 2 - .05, (a0 + a1) / 2 + .05, 13.1, 13.9, br);   // 第二版（審稿）：抽屜上下縫是暗一階的實線
          D(b, '+v', a0, a1, 15.6, 26.2, dk); D(b, '+v', a0 + .08, a1 - .08, 16.4, 25.4, inn); D(b, '+v', a0 + .08, a1 - .08, 20.6, 21.2, lt); });
        // 第二版（美術指導、室內設計師：看不出紗網，像玻璃碗櫥）：裡面只隱約透出三樣（一疊碗、一落盤子、醬油瓶），前面蓋一層細密的淺灰綠紗網（兩種綠一格一格交錯、半透明）
        [[.3, 21.2, 'bowl'], [1.12, 21.2, 'plate'], [1.5, 16.4, 'bottle']].forEach(([a, z, t]) => {
          if (t === 'bowl') [0, 1.1, 2.2].forEach((dz, i) => { D(b, '+v', a, a + .2, z + dz, z + dz + 1, '#f6f3ec'); D(b, '+v', a, a + .2, z + dz + .8, z + dz + 1.1, '#4a6fa8'); });
          else if (t === 'plate') for (let i = 0; i < 4; i++) D(b, '+v', a - .04, a + .26, z + i * .7, z + i * .7 + .5, i % 2 ? '#e6e0d4' : '#f6f3ec');
          else { D(b, '+v', a, a + .1, z, z + 3, '#6e3a26'); D(b, '+v', a + .02, a + .08, z + 3, z + 3.8, '#c8432f'); D(b, '+v', a, a + .1, z + 1, z + 2, '#f3ead6'); } });
        [[.14, W / 2 - .03], [W / 2 + .03, W - .14]].forEach(([a0, a1]) => { D(b, '+v', a0 + .08, a1 - .08, 16.4, 25.4, 'rgba(176,202,184,.62)');
          for (let a = a0 + .08, i = 0; a < a1 - .09; a += 1 / 12, i++) for (let z = 16.4, j = 0; z < 25.4; z += 1, j++) D(b, '+v', a, Math.min(a1 - .08, a + 1 / 12), z, Math.min(25.4, z + 1), (i + j) % 2 ? 'rgba(150,182,160,.5)' : 'rgba(206,226,212,.5)');
          const kx = a0 < W / 2 - .1 ? a1 - .14 : a0 + .08; D(b, '+v', kx, kx + .06, 19.4, 20.4, br); });
        B(.04, .06, W - .04, H - .1, top, top + .8, lt, { grain: false });
        const fl = B(.28, .32, .54, .58, top + .8, top + 6.4, '#c8432f', { grain: false }); [[.3, 2], [.4, 3.6], [.34, 4.8]].forEach(([a, dz]) => { D(fl, '+v', a, a + .08, top + .8 + dz, top + 1.6 + dz, '#f2c94c'); D(fl, '+v', a + .08, a + .14, top + .8 + dz, top + 1.4 + dz, '#f6f3ec'); }); D(fl, '+v', .28, .54, top + .8, top + 1.6, '#c3c8c9');
        B(.32, .36, .5, .54, top + 6.4, top + 7.6, '#c3c8c9', { grain: false }); B(.38, .42, .44, .48, top + 7.6, top + 8.2, '#8e9396', { grain: false });
        break;
      }
      case 'lj3': {   // 古早檯燈（放在小板凳上，跟大同電鍋同一張板凳）：圓圓的燈座、銀色彎彎的鵝頸，頂上一頂款式色（綠／奶油白）的鐵皮碗形燈罩（左亮右暗、下緣一圈白琺瑯內裡），罩底露出一顆燈泡；晚上燈泡亮黃光
        const pal = c === 1 ? ['#f8f2e2', '#efe6d0', '#d2c6a8'] : ['#7fa88a', '#5f8a6a', '#4a6e55'];
        legs(.2, .2, .8, .8, 6, '#7a4a2a', .09); const st = B(.14, .14, .86, .86, 6, 7.4, '#a8784a'); D(st, '+v', .14, .86, 6, 6.5, '#7a4a2a');
        FN(.5, .5, 7.4, 16, (x, a, b2, nt2) => bufO(x, a, b2, put => {
          for (let xx = -3; xx <= 3; xx++) { put(xx, -1, Math.abs(xx) === 3 ? pal[2] : xx < 0 ? pal[0] : pal[1]); if (Math.abs(xx) < 3) put(xx, -2, xx < -1 ? pal[0] : pal[1]); } put(-1, -3, pal[1]); put(0, -3, pal[1]);
          [[0, -4], [0, -5], [0, -6], [1, -7], [1, -8], [1, -9], [0, -10], [-1, -11]].forEach(([u, v]) => put(u, v, '#c3c8c9')); [[1, -4], [1, -5], [2, -6], [2, -7]].forEach(([u, v]) => put(u, v, '#8e9396'));
          const sx = -2, sy = -12; [[1, -2], [3, -1], [5, 0], [7, 1]].forEach(([w, r]) => { for (let i = 0; i < w; i++) { const dx = i - Math.floor(w / 2), t = w > 1 ? i / (w - 1) : .5; put(sx + dx, sy + r, t < .3 ? pal[0] : t > .7 ? pal[2] : pal[1]); } });
          for (let dx = -3; dx <= 3; dx++) put(sx + dx, sy + 2, Math.abs(dx) === 3 ? pal[2] : '#f6f3ec'); put(sx, sy + 3, nt2 ? '#fff3c0' : '#f2e2a0'); put(sx - 1, sy + 3, nt2 ? '#ffe9a0' : '#e8d49a'); put(sx + 1, sy + 3, nt2 ? '#ffe9a0' : '#e8d49a'); }, '#4a5a4e'));
        L(.36, .5, 15.5, 'warm'); L(.4, .5, 11, 'paper'); break;   // 第二版（審稿：晚上多照亮一點板凳、床頭）：燈泡下面再加一圈大一點的光
      }
      // ---- 2026-12-15 成套家具第二批（set3）：陸頂樓戶外（柚木餐桌椅、啤酒冰桶推車），柚木跟 ot1、ot5 同一個 #a8784a ----
      case 'ot13': {   // 柚木戶外餐桌椅（3×2，直放橫放）：柚木長桌（桌面一條條木條、四隻方腳），桌上一個白盤子放三串烤肉串（竹籤、肉塊、青椒、洋蔥）、兩杯檸檬水；長邊前後各兩張帆布導演椅（柚木框、側邊 X 形交叉腳、款式色帆布坐面和一條帆布椅背、兩邊扶手）
        // 第二版（審稿）：白帆布改燕麥米白、暗面暖灰，帆布四周一條柚木暗邊；椅背帆布加寬；側面只剩兩根斜著交叉的 X 腳（交叉點一顆亮鉚釘）；
        //   桌子窄一點（椅子露出來）、桌面三條順著長邊的木板（亮、本色兩階）；白色橢圓盤（1 顆描邊）裡兩串斜放的烤肉串；檸檬水杯口白邊；桌子正中一個蠟燭罐（晚上亮）
        const tk = '#a8784a', tkd = sh(tk, -.3), cv = c === 1 ? f.colors[c].sw : '#e8dfcc', cvd = c === 1 ? sh(cv, .1) : '#c9bea8', zt = 12.6;
        const dch = (u0, v0, face) => { const st0 = parts.length, u1 = u0 + .6, v1 = v0 + .5, bk = face === '+v' ? v0 : v1 - .08;
          [u0, u1 - .08].forEach(u => { const m = u + .04, vm = (v0 + v1) / 2;
            FNP([[m, v0 + .02, 0], [m, v0 + .16, 0], [m, v1 - .02, 7.4], [m, v1 - .16, 7.4]], sh(tk, -.16), m, vm, 0, 7.4); FNP([[m, v1 - .02, 0], [m, v1 - .16, 0], [m, v0 + .16, 7.4], [m, v0 + .02, 7.4]], sh(tk, -.3), m, vm, 0, 7.4);   // X 腳（第三輪建議：再暗一階，地板上比較收斂）
            FN(m, vm, 3.7, 1, (x, a, b2) => { x.fillStyle = '#e8d8b0'; x.fillRect(a, b2 - 1, 1, 1); }); });
          // 第三版（美術指導：帆布被扶手、柚木條切碎）：坐面一整塊帆布蓋到兩邊（不另外畫坐面側條），扶手只剩 1 顆寬，椅背兩根細直柱
          const st = B(u0 + .02, v0 + .04, u1 - .02, v1 - .04, 7.2, 8, cv, { grain: false }); ['+v', '-v'].forEach(fc => D(st, fc, u0 + .02, u1 - .02, 7.2, 7.5, tkd)); ['+u', '-u'].forEach(fc => D(st, fc, v0 + .04, v1 - .04, 7.2, 7.5, tkd)); T(st, u0 + .02, v0 + .04, u1 - .02, v0 + .09, cvd);
          [u0, u1 - .06].forEach(u => { B(u, bk, u + .06, bk + .06, 8, 15.4, tk, { grain: false }); B(u, v0 + .06, u + .05, v1 - .06, 11, 11.4, tk, { grain: false }); });
          const ba = B(u0 + .06, bk + .005, u1 - .06, bk + .055, 11.4, 15, cv, { grain: false }); ['+v', '-v'].forEach(fc => { D(ba, fc, u0 + .08, u1 - .08, 11.4, 11.8, tkd); D(ba, fc, u0 + .08, u1 - .08, 14.6, 15, tkd); D(ba, fc, u0 + .08, u1 - .08, 11.8, 12.4, cvd); });
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        [[.62, .7], [W - .74, .7], [.62, H - .82], [W - .74, H - .82]].forEach(([u, v]) => B(u, v, u + .12, v + .12, 0, zt - 1, sh(tk, -.12), { grain: false }));
        const tp = B(.5, .62, W - .5, H - .62, zt - 1, zt, tk, { grain: false }); [.62, .87, 1.12].forEach((v, i) => T(tp, .5, v, W - .5, v + .25, i % 2 ? tk : sh(tk, .1))); [.86, 1.11].forEach(v => T(tp, .5, v, W - .5, v + 1 / 24, sh(tk, -.14))); D(tp, '+v', .5, W - .5, zt - .4, zt, sh(tk, .14));
        parts.push({ t: 'fn', u0: 1.1, v0: .74, u1: 1.9, v1: 1.26, z0: zt, z1: zt + .3, u: 1.5, v: 1, z: zt, draw: (x, a, b2, n2, P) => { const rr = (f2, col) => poly(x, ring(P, 1.5, 1, .4 * f2, .23 * f2, zt + .2, 2), col); rr(1.08, '#a89c88'); rr(1, '#f6f3ec'); rr(.8, '#ebe6dc');
          [-.07, .07].forEach(dv => { const s0 = P(1.22, 1 + dv - .04, zt + .4).map(Math.round), s1 = P(1.78, 1 + dv + .04, zt + .4).map(Math.round); line(x, s0[0], s0[1], s1[0], s1[1], '#d8c08a');
            [[.3, '#8a4a2a'], [.44, '#5f8a3e'], [.58, '#8a4a2a'], [.72, '#5f8a3e']].forEach(([t, cc]) => { const px = Math.round(s0[0] + (s1[0] - s0[0]) * t), py = Math.round(s0[1] + (s1[1] - s0[1]) * t); x.fillStyle = cc; x.fillRect(px - 1, py - 1, 2, 2); x.fillStyle = sh(cc, .2); x.fillRect(px - 1, py - 1, 1, 1); }); }); } });
        [[.78, .8], [W - .96, 1.04]].forEach(([u, v]) => { const gl = B(u, v, u + .14, v + .14, zt, zt + 2, '#f2e8a0', { grain: false }); T(gl, u, v, u + .14, v + .14, '#ffffff'); T(gl, u + .03, v + .03, u + .11, v + .11, '#f4e48a'); });
        const cj = B(W / 2 - .08, .66, W / 2 + .08, .8, zt, zt + 1.6, '#dfeef2', { glass: true, grain: false }); B(W / 2 - .03, .7, W / 2 + .03, .76, zt + .2, zt + 1.2, '#f6efe0', { grain: false }); L(W / 2, .73, zt + 1.4, 'warm');   // 蠟燭的光（第二輪審稿：dim 看不出來，改大一圈）
        dch(.75, 0, '+v'); dch(W - 1.35, 0, '+v'); dch(.75, H - .5, '-v'); dch(W - 1.35, H - .5, '-v');
        break;
      }
      case 'ot14': {   // 啤酒冰桶推車（1×1）：款式色（鐵皮銀／紅漆）的橢圓冰桶（兩圈凸起的桶箍、兩邊把手），架在黑鐵推車架上，前面兩個灰輪子、後面兩支腳和一根推把；桶裡堆滿冰塊，插著幾支沒有標籤的瓶子（綠、咖啡、透明，瓶蓋金屬）
        const tub = f.colors[c].sw, ir = '#5e646a', zt = 13;   // 第二版（美術指導建議：推車架偏黑灰）：鐵架淺一階、推把頂上一條亮邊
        B(.2, .2, .28, .28, 0, 5, ir); B(.2, .72, .28, .8, 0, 5, ir); B(.2, .2, .8, .28, 4.4, 5, ir); B(.2, .72, .8, .8, 4.4, 5, ir); B(.2, .2, .28, .8, 4.4, 5, ir);
        [.18, .76].forEach(v => FN(.78, v + .03, 0, 4, (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -3; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) if (!(Math.abs(dx) === 1 && (dy === -3 || dy === 0))) put(dx, dy - 1, dx === 0 && dy === -2 ? '#c3c8c9' : '#6a7075'); }, '#3d4246')));
        B(.06, .4, .14, .6, 5, 15, ir); const hd = B(.04, .36, .12, .64, 15, 15.8, '#6e747a'); T(hd, .04, .36, .12, .64, '#a8aeb2');   // 推把
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .84, v1: .8, z0: 5, z1: zt, u: .52, v: .5, z: 5, draw: (x, a, b2, n2, P) => {
          const top = ext(x, P, .52, .5, .32, .3, 5, zt, tub, { sq: 2.4, top: sh(tub, .1) }); [7, 11].forEach(z => { const r = ring(P, .52, .5, .33, .31, z, 2.4); poly(x, r, sh(tub, -.1)); poly(x, ring(P, .52, .5, .32, .3, z + .6, 2.4), sh(tub, .06)); });
          poly(x, ring(P, .52, .5, .32, .3, zt, 2.4), sh(tub, .16)); poly(x, ring(P, .52, .5, .27, .25, zt, 2.4), '#dfeef2');
          for (let i = 0; i < 18; i++) { const p = P(.32 + hash(i, 3) * .4, .3 + hash(i, 5) * .4, zt).map(Math.round); x.fillStyle = hash(i, 7) > .5 ? '#ffffff' : '#c8dfe6'; x.fillRect(p[0], p[1] - 1, 2, 1); }
          [[.42, .4, '#4f7a4a'], [.6, .44, '#7a4a2a'], [.5, .6, '#cfe0dc'], [.66, .62, '#4f7a4a'], [.38, .62, '#7a4a2a']].forEach(([u, v, cc]) => { const p = P(u, v, zt).map(Math.round); x.fillStyle = cc; x.fillRect(p[0], p[1] - 5, 2, 5); x.fillStyle = sh(cc, .25); x.fillRect(p[0], p[1] - 5, 1, 4); x.fillRect(p[0], p[1] - 7, 1, 2); x.fillStyle = '#c3c8c9'; x.fillRect(p[0], p[1] - 8, 1, 1); });
          [[.2, .5], [.84, .5]].forEach(([u, v]) => { const p = P(u, v, zt - 1.6).map(Math.round); x.fillStyle = '#5a5f63'; x.fillRect(p[0] - 1, p[1], 3, 1); }); } });
        break;
      }
      // ---- 2026-12-15 成套家具第二批（set3）：浴室小物（毛巾架、浴櫃、浴室踏墊），白瓷 #f6f4ef、鍍鉻 #c3c8c9、淺木 #c9a072，跟洗手台同一套 ----
      case 'bt1': {   // 毛巾架（1×1，貼牆，正面朝 +v）：淺木梯子斜靠在牆上（兩根側柱底下往前、頂上貼牆，四根橫桿），三條款式色毛巾對摺掛在三根橫桿上（前後兩片垂下來、下緣一條織紋、左亮右暗）
        const wd = '#c9a072', tw = f.colors[c].sw, twd = c === 0 ? '#d6d0c4' : sh(tw, -.14), twl = sh(tw, .14);
        const at = z => .62 - z / 30 * .5;   // 梯子斜的：越高越貼牆（v 小）
        [.18, .74].forEach(u => FNP([[u, at(0) - .04, 0], [u + .08, at(0) - .04, 0], [u + .08, at(31), 31], [u, at(31), 31]], u < .5 ? wd : sh(wd, -.12), u + .04, .4, 0, 31));
        [6, 13, 20, 27].forEach(z => B(.18, at(z) - .03, .82, at(z) + .03, z, z + .7, sh(wd, -.06), { grain: false }));
        [[6, 0], [13, 1], [20, 2]].forEach(([z, i]) => { const v = at(z), a0 = .26 + (i === 1 ? .04 : 0) + (i === 0 ? .06 : 0), a1 = .74 - (i === 2 ? .04 : 0), len = i === 0 ? 5.8 : 4.6 - i * .4;   // 第二版（美術指導建議：三條像方板）：最下面那條垂長一點、往右歪
          const fr = B(a0, v + .03, a1, v + .07, z + .7 - len, z + .7, tw, { grain: false }); D(fr, '+v', a0, a1, z + .7 - len, z + 1.3 - len, twd); D(fr, '+v', a0, a0 + .08, z + .7 - len, z + .7, twl); D(fr, '+v', a1 - .1, a1, z + .7 - len, z + .7, twd);
          B(a0, v - .07, a1, v - .03, z + 1.7 - len, z + .7, twd, { grain: false }); B(a0, v - .04, a1, v + .04, z + .7, z + 1.2, twl, { grain: false }); });
        break;
      }
      case 'bt2': {   // 浴櫃（2×1，貼牆，正面朝 +v）：白色櫃身（下面一條踢腳暗邊），上面兩個抽屜、下面兩扇門（門板框線、鍍鉻細把手）；檯面白（木檯面款是淺木）；上面一排四捲毛巾（看得到螺旋的捲邊，白、灰藍交錯）、一瓶插著幾根藤枝的香氛瓶（琥珀色玻璃）
        // 第二版（審稿）：檯面降到 14.4 跟洗手台對齊；抽屜縫、門縫是連續 1 顆暗線（#d8d4cb，門板內縮 1 顆露出來）；把手一顆亮一顆暗；毛巾改成下面兩捲、上面再疊一捲（每捲正面一個圓：外圈暗邊、中間一顆捲心，捲跟捲之間空 1 顆）；香皂拿掉
        const wh = '#efe9df', top = c === 1 ? '#c9a072' : '#f6f4ef', seam = '#d8d4cb', zt = 14.4, px = 1 / 12;
        const b = B(.08, .12, W - .08, H - .12, 0, zt - 1, seam, { grain: false }); D(b, '+v', .08, W - .08, 0, 1.2, '#cfc8bc'); ['+u', '-u'].forEach(fc => D(b, fc, .12, H - .12, 1.2, zt - 1, wh));
        [[.1, W / 2], [W / 2, W - .1]].forEach(([a0, a1]) => { D(b, '+v', a0 + px, a1 - px, 9.6, 12.4, '#f6f3ec'); D(b, '+v', a0 + px, a1 - px, 2.2, 8.6, '#f6f3ec'); D(b, '+v', a0 + 2 * px, a1 - 2 * px, 3.2, 7.6, '#efe9df');
          const m = (a0 + a1) / 2; D(b, '+v', m - px, m, 10.6, 11.6, '#e6eaec'); D(b, '+v', m, m + px, 10.6, 11.6, '#9aa0a4'); const hx = a0 < W / 2 - .1 ? a1 - 3 * px : a0 + 2 * px; D(b, '+v', hx, hx + px, 4.6, 6.6, '#e6eaec'); D(b, '+v', hx, hx + px, 3.6, 4.6, '#9aa0a4'); });
        const tp = B(.04, .08, W - .04, H - .08, zt - 1, zt, top, { grain: false }); D(tp, '+v', .04, W - .04, zt - 1, zt - .5, sh(top, -.16));
        [[.34, 0, '#f6f3ec'], [.62, 0, '#9fb0c0'], [.48, 1, '#9fb0c0']].forEach(([u, row, cc]) => parts.push({ t: 'fn', u0: u - .12, v0: .3, u1: u + .12, v1: .78, z0: zt + row * 2.4, z1: zt + row * 2.4 + 2.4, u, v: .54 - row * .02, z: zt + row * 2.4, draw: (x, a, b2, n2, P) => {
          const zc = zt + row * 2.6 + 1.3, c0 = P(u, .76, zc).map(Math.round), c1 = P(u, .34, zc).map(Math.round), d = sh(cc, -.16), dd = sh(cc, -.3);
          for (let t = 0; t <= 1; t += .1) { const qx = Math.round(c1[0] + (c0[0] - c1[0]) * t), qy = Math.round(c1[1] + (c0[1] - c1[1]) * t); x.fillStyle = d; x.fillRect(qx - 2, qy - 2, 5, 4); x.fillStyle = sh(cc, .06); x.fillRect(qx - 2, qy - 2, 5, 1); }
          [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]].forEach(([dx, dy]) => { x.fillStyle = dd; x.fillRect(c0[0] + dx, c0[1] + dy, 1, 1); });
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { x.fillStyle = dx === 0 && dy === 0 ? dd : dx + dy < 0 ? sh(cc, .1) : cc; x.fillRect(c0[0] + dx, c0[1] + dy, 1, 1); } } }));
        const bo = B(1.42, .36, 1.62, .56, zt, zt + 3.4, '#c8843a', { grain: false }); T(bo, 1.45, .39, 1.59, .53, '#e0a050'); D(bo, '+v', 1.44, 1.5, zt + .6, zt + 3, '#e0a868'); B(1.48, .42, 1.56, .5, zt + 3.4, zt + 4.2, '#3d4246');
        FN(1.52, .46, zt + 4.2, 8, (x, a, b2) => { x.fillStyle = '#8a6a48'; [[-1, -1], [-2, -2], [-3, -3], [-3, -4], [0, -1], [0, -2], [0, -3], [0, -4], [0, -5], [1, -1], [2, -2], [2, -3], [3, -4]].forEach(([u, v]) => x.fillRect(a + u, b2 + v, 1, 1)); });
        break;
      }
      case 'bt4': {   // 香氛蠟燭托盤（1×1；室內設計師說主浴晚上整間暗、缺一盞會亮的）：淺木小凳（四隻腳），上面一個木托盤（邊框高一點），三罐玻璃蠟燭（高低不一、米白蠟、黑芯、晚上亮暖光）、一瓶琥珀色香氛插幾根藤枝
        const wd = '#c9a072', zs = 7;
        legs(.2, .2, .8, .8, zs, sh(wd, -.14), .08); const sb = B(.14, .14, .86, .86, zs, zs + 1, wd, { grain: false }); D(sb, '+v', .14, .86, zs, zs + .4, sh(wd, -.2));
        const tr = B(.2, .22, .8, .78, zs + 1, zs + 1.4, sh(wd, -.08), { grain: false }); [['+v', .2, .8], ['-v', .2, .8]].forEach(([fc, a0, a1]) => D(tr, fc, a0, a1, zs + 1, zs + 1.4, sh(wd, -.22))); B(.2, .22, .8, .26, zs + 1.4, zs + 1.9, wd, { grain: false }); B(.2, .74, .8, .78, zs + 1.4, zs + 1.9, wd, { grain: false });
        const cands = [[.3, .36, 3.6], [.5, .5, 2.8], [.32, .58, 2.4]];   // 第二版（審稿收尾）：蠟燭罐高 1 顆、蠟白一點、罐口一顆暖黃燭芯
        cands.forEach(([u, v, h]) => { const g = B(u, v, u + .14, v + .14, zs + 1.4, zs + 1.4 + h, '#e6eef0', { glass: true, grain: false }); B(u + .03, v + .03, u + .11, v + .11, zs + 1.4, zs + .9 + h, '#fbf8f0', { grain: false }); B(u + .06, v + .06, u + .08, v + .08, zs + .9 + h, zs + 1.5 + h, '#f2c94c', { grain: false }); L(u + .07, v + .07, zs + 1.8 + h, 'case'); });
        const bo = B(.6, .3, .74, .44, zs + 1.4, zs + 4.4, '#c8843a', { grain: false }); T(bo, .62, .32, .72, .42, '#e0a050'); B(.64, .34, .7, .4, zs + 4.4, zs + 5, '#6e5a48', { grain: false });
        FN(.67, .37, zs + 5, 6, (x, a, b2) => { x.fillStyle = '#8a6a48'; [[-1, -1], [-2, -2], [-2, -3], [0, -1], [0, -2], [0, -3], [0, -4], [1, -1], [2, -2], [2, -3]].forEach(([u, v]) => x.fillRect(a + u, b2 + v, 1, 1)); });
        break;
      }
      case 'bt3': {   // 浴室踏墊（2×1，地板層）：圓角長方形毛巾布踏墊（款式色），外圈一條織邊（暗一階）、內圈一條細線，表面一粒粒毛圈點（亮暗交錯）；白色款外圈描一圈暖灰，淺色地板上才看得到
        // 第二版（美術指導：白款在白磁磚上看不見）：白款織邊暖灰 #c9bea8、加寬到 2 顆；毛圈改成規則的格點（每隔 2 顆一點）；底下往右下一圈淡影子
        const m = f.colors[c].sw, ed = c === 0 ? '#c9bea8' : sh(m, -.16), ol = c === 0 ? '#a89c88' : sh(m, -.3);
        parts.push({ t: 'fn', u0: .08, v0: .1, u1: W - .08, v1: H - .1, z0: 0, z1: .6, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => {
          const rr = (du, dv, col, ou = 0, ov = 0) => poly(x, ring(P, W / 2 + ou, H / 2 + ov, W / 2 - .1 - du, H / 2 - .12 - dv, .6, 5), col);
          rr(-.02, -.02, 'rgba(40,28,18,.16)', .06, .06); rr(-.02, -.02, ol); rr(0, 0, ed); rr(.16, .16, m); rr(.22, .22, sh(m, .08)); rr(.25, .25, m);
          const p0 = P(.34, .3, .6), p1 = P(W - .34, H - .3, .6), xs = [p0[0], p1[0]].sort((s, t) => s - t), ys = [p0[1], p1[1]].sort((s, t) => s - t);
          x.save(); clipPts(x, ring(P, W / 2, H / 2, W / 2 - .36, H / 2 - .36, .6, 5)); for (let yy = Math.floor(ys[0]) - 20; yy < ys[1] + 20; yy += 2) for (let xx = Math.floor(xs[0]) - 20 + (yy % 4 ? 1 : 0); xx < xs[1] + 20; xx += 2) { x.fillStyle = (xx + yy) % 4 ? sh(m, .1) : sh(m, -.08); x.fillRect(xx, yy, 1, 1); } x.restore(); } });
        break;
      }
      // ---- 2026-12-15 成套家具第二批（set3）：零散（魚缸、小液晶電視、壁掛電視組、電子琴、大提琴、吊盆） ----
      case 'pet4': {   // 魚缸（2×1，直放橫放）：款式色木櫃（兩扇門、銅把手、踢腳暗），上面一個長玻璃缸（灰色底框和上蓋、蓋子前緣一條燈），缸裡淺藍的水、底砂、三叢水草、一顆石頭，幾條魚（「魚缸・養」的孔雀魚和一條金魚）會游；晚上缸燈亮、水透藍光
        const wd = c === 1 ? '#efe9df' : '#b07f50', a0 = .14, a1 = W - .14, b0 = .24, b1 = H - .24, z0 = 10.4, z1 = 20, zw = 18.8, fish = tankFish(W, 0);
        const cb = B(.06, .14, W - .06, H - .14, 0, 10, wd, { grain: false }); ['+v', '-v'].forEach(fc => { D(cb, fc, .06, W - .06, 0, 1, sh(wd, -.3)); D(cb, fc, .12, W / 2 - .03, 1.8, 9.2, sh(wd, .06)); D(cb, fc, W / 2 + .03, W - .12, 1.8, 9.2, sh(wd, .06)); D(cb, fc, W / 2 - .12, W / 2 - .06, 5, 6.2, '#c9a24a'); D(cb, fc, W / 2 + .06, W / 2 + .12, 5, 6.2, '#c9a24a'); });
        B(a0 - .03, b0 - .03, a1 + .03, b1 + .03, 10, z0, '#5e646a', { grain: false });
        let tP = null; parts.push({ t: 'fn', u0: a0, v0: b0, u1: a1, v1: b1, z0, z1, u: W / 2, v: H / 2, z: z0, hit: hitR(a0, b0, a1, b1, z1 + 1), draw: (x, a, b2, n2, P) => { tP = P; tankDraw(x, P, a0, b0, a1, b1, z0, z1, zw, n2, fish); },
          glow: x => { if (!tP) return; const fv = tP(W / 2, b1, 15)[1] > tP(W / 2, b0, 15)[1] ? b1 : b0; poly(x, [[a0, fv, z0], [a1, fv, z0], [a1, fv, zw], [a0, fv, zw]].map(p => tP(...p)), 'rgba(120,200,230,.28)'); } });
        // 缸蓋（第二版，美術指導：原本一整片灰蓋子太厚）：只剩上緣一圈 1 顆高的細框，前後框上一條燈
        [[a0 - .03, b0 - .03, a1 + .03, b0 + .03], [a0 - .03, b1 - .03, a1 + .03, b1 + .03], [a0 - .03, b0, a0 + .03, b1], [a1 - .03, b0, a1 + .03, b1]].forEach(([u0, v0, u1, v1], n) => { const rm = B(u0, v0, u1, v1, z1, z1 + 1, '#6e747a', { grain: false, topPanel: true }); if (n < 2) ['+v', '-v'].forEach(fc => D(rm, fc, a0 + .2, a1 - .2, z1 + .3, z1 + .7, night ? '#e8f6ff' : '#cfe0e6')); });
        L(W / 2, H / 2, z1, 'screen'); break;
      }
      case 'tv8': {   // 小液晶電視（1×1，四個方向，正面朝 +v）：款式色小方桌（四隻細腳、下面一層層板放兩本雜誌），桌上一台小液晶電視（深灰邊框、小腳座、右下一顆紅燈），晚上螢幕亮
        const wd = c === 1 ? '#efe9df' : '#c9a072';
        legs(.14, .2, .86, .86, 8, sh(wd, -.14), .07); B(.16, .22, .84, .84, 2.4, 3, wd, { grain: false }); B(.26, .32, .6, .6, 3, 3.6, '#a8473c', { grain: false }); B(.3, .34, .56, .58, 3.6, 4, '#45557a', { grain: false });
        const tp = B(.1, .16, .9, .9, 8, 9, wd, { grain: false }); D(tp, '+v', .1, .9, 8, 8.4, sh(wd, -.16));
        B(.4, .4, .6, .56, 9, 9.4, '#4a4f53'); B(.47, .44, .53, .5, 9.4, 10.6, '#4a4f53');
        const tv = B(.16, .42, .84, .52, 10.6, 18.6, '#3d4246'); DG(tv, '+v', .2, .8, 11.2, 18, nt(night, '#8fb0e0', '#3b4a5e')); DG(tv, '+v', .5, .8, 11.2, 14.4, nt(night, '#7f9fd0', '#344153')); if (!night) D(tv, '+v', .24, .44, 15.6, 17.4, '#55677e'); D(tv, '+v', .76, .8, 10.6, 11, '#c8432f');
        L(.5, .6, 14.6, 'screen'); break;
      }
      case 'tv9': {   // 壁掛電視組（4×1，貼牆，正面朝 +v）：一排款式色矮櫃（三格抽屜、一格開放層板放兩個盒子，細把手），牆上掛一台大電視（薄邊框，貼著牆、在櫃子上方），櫃上一條聲霸、一盆小綠植；晚上螢幕亮
        const wd = C.a === '白' ? '#efe9df' : '#8a5a36', zt = 7.4;
        const cb = B(.08, .3, W - .08, H - .1, 0, zt, wd); D(cb, '+v', .08, W - .08, 0, .8, sh(wd, -.3));
        [[.16, 1.06], [1.12, 2.02], [2.08, 2.98]].forEach(([a0, a1]) => { D(cb, '+v', a0, a1, 1.4, zt - .6, sh(wd, .07)); D(cb, '+v', a0, a1, 1.4, 1.9, sh(wd, -.14)); D(cb, '+v', (a0 + a1) / 2 - .16, (a0 + a1) / 2 + .16, 4.6, 5.1, '#c3c8c9'); });
        D(cb, '+v', 3.04, W - .16, 1.4, zt - .6, sh(wd, -.32)); D(cb, '+v', 3.12, 3.44, 1.4, 3.6, '#c9a54e'); D(cb, '+v', 3.5, 3.76, 1.4, 4.4, '#7d9a8c');
        B(.06, .28, W - .06, H - .08, zt, zt + .6, sh(wd, .1));
        const sb = B(1.4, .5, 2.6, .66, zt + .6, zt + 1.6, '#4a4f53'); D(sb, '+v', 1.45, 2.55, zt + .8, zt + 1.4, '#5e646a');
        B(3.3, .44, 3.56, .7, zt + .6, zt + 2.4, '#efe9df'); FN(3.43, .57, zt + 2.4, 5, (x, a, b2) => sprout(x, a, b2));
        const tw = 3.0, t0 = (W - tw) / 2, z0 = 12, z1 = 28;   // 第二版（室內設計師建議）：電視往下移到 12～28，坐沙發看比較舒服
        if (wall) { const tv = B(t0, .05, t0 + tw, .14, z0, z1, '#3d4246', { backPanel: true }); DG(tv, '+v', t0 + .07, t0 + tw - .07, z0 + .8, z1 - .8, nt(night, '#8fb0e0', '#3b4a5e')); DG(tv, '+v', t0 + tw * .55, t0 + tw - .07, z0 + .8, (z0 + z1) / 2, nt(night, '#7f9fd0', '#344153')); if (!night) D(tv, '+v', t0 + .16, t0 + .6, z1 - 4, z1 - 1.2, '#55677e');
          L(W / 2, .4, (z0 + z1) / 2, 'screen'); }
        break;
      }
      case 'music4': {   // 電子琴（2×1，四個方向，正面朝 +v）：兩組 X 形琴架（款式色），上面一台電子琴（白鍵一整排、黑鍵兩三個一組、左邊幾顆旋鈕、一條綠色小螢幕），琴後面立一個譜架夾一張樂譜；前面一張琴椅（款式色、黑色坐墊）
        // 第二版（美術指導、室內設計師）：琴鍵高到約 13、琴椅 8.5；X 架是兩根 1 顆寬的細斜桿從琴身底下交叉到地、交叉點一顆亮點；琴椅亮一階，跟琴架分得開
        const bd = c === 1 ? '#efe9df' : '#5a5f63', st = '#4a4f53', kz = 11.8;
        [.3, W - .3].forEach(u => FN(u, .31, 0, kz, (x, a, b2, n2, P) => { const s = (v, zz) => P(u, v, zz).map(Math.round), A = s(.14, 0), B2 = s(.48, kz - .2), C2 = s(.48, 0), D2 = s(.14, kz - .2); line(x, A[0], A[1], B2[0], B2[1], st); line(x, C2[0], C2[1], D2[0], D2[1], sh(st, .14)); const m = s(.31, (kz - .2) / 2); x.fillStyle = '#c3c8c9'; x.fillRect(m[0], m[1], 1, 1); }));
        const kb = B(.1, .12, W - .1, .5, kz, kz + 1.4, bd, { grain: false }); D(kb, '+v', .1, W - .1, kz, kz + .5, sh(bd, -.22));
        T(kb, .3, .3, W - .14, .48, '#fbf9f4'); for (let u = .36; u < W - .16; u += .12) T(kb, u, .3, u + 1 / 24, .48, '#c4c0b8'); for (let u = .4, n = 0; u < W - .2; u += .12, n++) if (n % 7 !== 2 && n % 7 !== 6) T(kb, u, .3, u + .06, .4, '#3d4246');
        T(kb, .14, .16, .26, .46, sh(bd, -.12)); [[.17, .2], [.21, .3]].forEach(([u, v]) => T(kb, u, v, u + .04, v + .04, '#c9a24a')); T(kb, W / 2 - .2, .15, W / 2 + .2, .24, '#7ab88a');
        B(W / 2 - .03, .12, W / 2 + .03, .16, kz + 1.4, kz + 6, st); const sh2 = B(W / 2 - .36, .1, W / 2 + .36, .14, kz + 4, kz + 9, '#f6f3ec', { grain: false }); ['+v', '-v'].forEach(fc => { for (let zz = kz + 5; zz < kz + 8.5; zz += 1.2) D(sh2, fc, W / 2 - .3, W / 2 + .3, zz, zz + .3, '#8e8a84'); [[-.2, kz + 6.6], [.06, kz + 5.4], [.18, kz + 7.8]].forEach(([du, zz]) => D(sh2, fc, W / 2 + du, W / 2 + du + .05, zz, zz + .7, '#3d4246')); });
        legs(W / 2 - .36, .72, W / 2 + .36, .96, 7.4, '#6e747a', .06); const se = B(W / 2 - .4, .68, W / 2 + .4, .98, 7.4, 8.6, '#5e646a', { grain: false }); T(se, W / 2 - .36, .72, W / 2 + .36, .94, '#787e84');
        break;
      }
      case 'music5': {   // 大提琴（1×1，四個方向，正面朝 +v）：黑色小琴架上立著一把大提琴（款式色琴身、上窄下寬的葫蘆形、兩個 f 孔、黑指板、四條琴弦、琴頭捲軸、底下一根尾柱），稍微往後靠；旁邊一張小圓凳；弓靠在琴邊
        const wd = f.colors[c].sw, dk = sh(wd, -.22), lt = sh(wd, .18);
        B(.2, .3, .6, .42, 0, .8, '#4a4f53'); B(.36, .32, .44, .4, .8, 6, '#4a4f53');
        // 第二版（衝突折衷：室內設計師說 30 顆是低音大提琴、妹妹和美術指導說像小提琴）：總高約 24；琴身加寬加大（下半 7、上半 6 顆半寬）、腰身細到 3；琴頸、捲軸縮短
        FN(.4, .5, 0, 24, (x, a, b2) => bufO(x, a, b2, put => {
          const body = [[0, 4], [1, 6], [2, 7], [3, 7], [4, 7], [5, 6], [6, 5], [7, 3], [8, 3], [9, 5], [10, 6], [11, 6], [12, 5], [13, 3]];   // [往上第幾列, 半寬]
          body.forEach(([j, hw]) => { for (let i = -hw; i <= hw; i++) put(i, -2 - j, i < -hw + 2 ? lt : i > hw - 2 ? dk : wd); });
          [[-3, 5], [-3, 6], [-4, 7], [3, 5], [3, 6], [4, 7]].forEach(([i, j]) => put(i, -2 - j, '#3d3030'));   // 兩個 f 孔
          for (let j = 4; j < 20; j++) put(0, -2 - j, '#3d4246'); for (let j = 2; j < 14; j++) put(1, -2 - j, j % 3 ? '#e8e0d0' : '#c9c0b0');
          put(0, -22, dk); put(0, -23, wd); put(1, -23, wd); put(1, -24, dk); put(-1, -21, '#e8d8b0'); put(1, -21, '#e8d8b0');
          put(0, -1, '#8e8a84'); put(0, 0, '#8e8a84');
          for (let j = 0; j < 19; j++) put(8 + Math.round(j * .1), -3 - j, j < 2 ? '#3d3030' : '#c9a072'); }, '#4a3020'));
        legs(.62, .6, .9, .88, 6.4, sh(wd, -.3), .05); const sl = B(.58, .56, .94, .92, 6.4, 7.4, '#3d4246', { grain: false }); T(sl, .6, .58, .92, .9, '#4a4f53');
        break;
      }
      case 'plant9': {   // 吊盆（1×1，掛天花板 ceil）：從天花板（牆高 44）垂下三條麻繩、中間打一個結，吊一個小盆（陶盆或白盆），盆裡長出黃金葛，心形葉子一串串往下垂（黃綠斑），底下的家具、人照樣在它下面
        // 第二版（審稿）：盆底提高到 33（室內設計師：原本 1.68 公尺會撞頭）；三條麻繩在盆上方收成一點；黃金葛改成三條往下垂的長藤，隔一顆一片心形小葉、藤之間留空
        const pc = c === 1 ? '#efe9df' : '#c96f4a', zp = 33;
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .7, v1: .7, z0: 24, z1: 44, u: .5, v: .5, z: zp, hit: hitR(.25, .25, .75, .75, 44), draw: (x, a, b2, n2, P) => {
          const top = P(.5, .5, 44).map(Math.round), knot = P(.5, .5, zp + 7).map(Math.round), rim = [[-4, -4], [4, -4], [0, -5]].map(([i, j]) => [a + i, b2 + j]);
          line(x, top[0], top[1], knot[0], knot[1], '#c9a872'); rim.forEach(p => line(x, knot[0], knot[1], p[0], p[1], '#c9a872')); x.fillStyle = '#a8885a'; x.fillRect(knot[0] - 1, knot[1], 2, 2);
          bufO(x, a, b2, put => { for (let j = 0; j < 4; j++) for (let i = -4 + (j > 2 ? 1 : 0); i <= 4 - (j > 2 ? 1 : 0); i++) put(i, -j, i < -2 ? sh(pc, .14) : i > 2 ? sh(pc, -.18) : pc); for (let i = -4; i <= 4; i++) put(i, -4, sh(pc, .22)); for (let i = -3; i <= 3; i++) put(i, -5, '#4a3020');
            [[-2, -6, '#4f8a3e'], [0, -7, '#6ea84a'], [2, -6, '#4f8a3e'], [-1, -6, '#6ea84a'], [1, -6, '#5a8a3e']].forEach(([i, j, cc]) => put(i, j, cc));
            const vine = (sx, len, ph) => { for (let k = 0; k < len; k++) { const vx = sx + Math.round(Math.sin(k * .5 + ph) * .8), vy = -3 + k; put(vx, vy, '#5a8a3e'); if (k % 2 === 1) { const sd = (k >> 1) % 2 ? 1 : -1; put(vx + sd, vy, (k * 7) % 5 ? '#6ea84a' : '#c8d86a'); put(vx + sd, vy + 1, '#4f8a3e'); } } };
            vine(-6, 13, 0); vine(6, 11, 1.5); vine(0, 9, 3); }, '#3d5a30'); } });   // 三條藤分開垂（第三版：拉長到盆高的兩倍左右、彼此離遠一點），最低大約到 22 顆
        break;
      }
      // ---- 2026-12-15 成套家具第二批（set3）：延伸件（高腳方茶几、衣桁、鏡台；掛蚊帳的竹床在 lj1 那段） ----
      case 'zs7': {   // 高腳方茶几（1×1；跟八仙桌、官帽太師椅同一套紅木／黃花梨）：比太師椅扶手低一點的小方几（桌面 12.6），四隻方腳、腳底往內勾的馬蹄足，桌面下一圈牙板（中間亮一階的弧）、離地一圈踏腳棖；桌上一個白瓷青花蓋碗、一小盆白蘭花
        const wd = c === 1 ? '#b07a42' : '#7a3a2a', lt = sh(wd, .2), dk = sh(wd, -.15), zt = 12.6;
        [[.14, .14], [.74, .14], [.14, .74], [.74, .74]].forEach(([u, v]) => { B(u, v, u + .12, v + .12, 1, zt - 1.2, wd); const du = u < .5 ? .04 : -.04, dv = v < .5 ? .04 : -.04; B(u + du, v + dv, u + .12 + du, v + .12 + dv, 0, 1, dk); });
        const st = B(.2, .2, .8, .8, 2, 2.5, wd);   /* 踏腳棖 */ ['+v', '+u'].forEach(fc => D(st, fc, .2, .8, 2, 2.5, dk));
        const ap = B(.14, .14, .86, .86, zt - 2.6, zt - 1.2, wd); ['+v', '-v', '+u', '-u'].forEach(fc => { D(ap, fc, .3, .7, zt - 2.6, zt - 2.2, lt); D(ap, fc, .26, .34, zt - 2.2, zt - 1.8, lt); D(ap, fc, .66, .74, zt - 2.2, zt - 1.8, lt); });
        const tp = B(.08, .08, .92, .92, zt - 1.2, zt, wd); ['+v', '+u', '-u', '-v'].forEach(fc => D(tp, fc, .08, .92, zt - .4, zt, lt)); T(tp, .08, .08, .92, .14, lt);
        const cup = B(.24, .3, .42, .48, zt, zt + 1.4, '#f6f3ec', { grain: false }); D(cup, '+v', .24, .42, zt + .5, zt + .9, '#4a6fa8'); B(.22, .28, .44, .5, zt - .01, zt + .3, '#f6f3ec', { grain: false }); B(.27, .33, .39, .45, zt + 1.4, zt + 1.9, '#f6f3ec', { grain: false }); B(.31, .37, .35, .41, zt + 1.9, zt + 2.3, '#4a6fa8', { grain: false });
        const pt = B(.56, .5, .76, .7, zt, zt + 1.6, '#f6f3ec', { grain: false }); D(pt, '+v', .56, .76, zt + 1.2, zt + 1.6, '#4a6fa8');
        FN(.66, .6, zt + 1.6, 8, (x, a, b2) => bufO(x, a, b2, put => { [[-1, -1], [-2, -2], [-3, -2], [1, -1], [2, -2], [3, -2], [0, -1], [0, -2]].forEach(([i, j]) => put(i, j, '#4f7a3e')); [[0, -3], [0, -4], [1, -5], [1, -6], [1, -7]].forEach(([i, j]) => put(i, j, '#6e8a4a')); [[2, -7], [2, -8], [0, -7], [3, -6], [-1, -6], [3, -8], [0, -8]].forEach(([i, j], n) => put(i, j, n % 3 === 1 ? '#e8c8e8' : '#f6f3ec')); put(2, -6, '#c9a24a'); }, '#4a5a3e'));   // 第二版（建議）：白花多兩三顆、莖高 1 顆
        break;
      }
      case 'ws3': {   // 衣桁（2×1，直放橫放）：黑漆（深灰褐，不接近純黑）的鳥居形衣架——兩支長腳座、兩根立柱、最上面一根兩端往上翹的橫木、下面一根細橫木；上面攤開掛一件款式色的和服（袖子往兩邊展開、身體垂到膝蓋、白色小花紋、一條金色腰帶），兩面都畫
        const lq = '#4a4440', lql = '#6a625c', km = f.colors[c].sw, kmd = sh(km, -.16), kml = sh(km, .14);
        [.12, W - .22].forEach(u => { const ft = B(u - .04, .2, u + .14, .8, 0, 1.2, lq); T(ft, u - .04, .2, u + .14, .26, lql); B(u, .44, u + .1, .56, 1.2, 27, lq); });
        const tr = B(.02, .44, W - .02, .56, 27, 28.2, lq); ['+v', '-v'].forEach(fc => D(tr, fc, .02, W - .02, 27.8, 28.2, lql)); B(-.06, .44, .08, .56, 28.2, 29.4, lq); B(W - .08, .44, W + .06, .56, 28.2, 29.4, lq);
        B(.22, .46, W - .22, .54, 21, 21.8, lq);
        // 第二版（美術指導：看不出是和服）：攤開的 T 字形——最上面一整條沿著橫木攤開、碰到兩根柱子（兩隻袖子），袖子兩端各往下垂一塊比身體短的方形袂，中間身體垂到接近地面，金色腰帶橫在身體中段，橫木正中一個白色 V 字衣領
        const sl = B(.22, .47, W - .22, .53, 23.4, 26.6, km, { grain: false }), tl = B(.22, .47, .62, .53, 17.4, 23.4, km, { grain: false }), tr2 = B(W - .62, .47, W - .22, .53, 17.4, 23.4, km, { grain: false }), kb = B(.7, .47, W - .7, .53, 4, 23.4, km, { grain: false });
        ['+v', '-v'].forEach(fc => {
          [[sl, .22, W - .22, 23.4, 26.6], [tl, .22, .62, 17.4, 23.4], [tr2, W - .62, W - .22, 17.4, 23.4], [kb, .7, W - .7, 4, 23.4]].forEach(([p, a0, a1, z0, z1], n) => { D(p, fc, a0, a1, z0, z0 + .6, kmd); D(p, fc, a0, a0 + 1 / 12, z0, z1, kml); D(p, fc, a1 - 1 / 12, a1, z0, z1, kmd);
            for (let i = 0; i < (n === 3 ? 12 : 5); i++) { const u = a0 + .08 + hash(i + n * 20, 3) * (a1 - a0 - .2), z = z0 + 1 + hash(i + n * 20, 5) * (z1 - z0 - 2); if (n === 3 && z > 12.4 && z < 15.6) continue; D(p, fc, u, u + .06, z, z + .8, '#f6f3ec'); } });
          D(sl, fc, .62, .7, 23.4, 26.6, kmd); D(sl, fc, W - .7, W - .62, 23.4, 26.6, kmd);   // 袖子和身體的接縫
          D(kb, fc, .7, W - .7, 12.6, 15.4, '#d4a83c'); D(kb, fc, .7, W - .7, 12.6, 13, '#a77f25'); D(kb, fc, W / 2 - .1, W / 2 + .1, 13, 15, '#e8c35a');   // 腰帶
          for (let s2 = 0; s2 < 4; s2++) { D(sl, fc, W / 2 - .2 + s2 * .05, W / 2 - .14 + s2 * .05, 26.6 - s2 - 1, 26.6 - s2, '#f6f3ec'); D(sl, fc, W / 2 + .14 - s2 * .05, W / 2 + .2 - s2 * .05, 26.6 - s2 - 1, 26.6 - s2, '#f6f3ec'); }   // 白色 V 字衣領
          D(kb, fc, W / 2 - .02, W / 2 + .02, 4, 22.4, kmd); });
        break;
      }
      case 'ws4': {   // 鏡台（1×1，四個方向，正面朝 +v）：跪坐用的矮梳妝台——款式色木盒（兩個小抽屜、金屬環把手），上面立一面木框直立鏡，鏡子上蓋一塊鏡掛布（桐木配朱紅、焦茶配藍染，白色小花紋，下緣一條穗）；盒子上一把木梳、一個小瓷瓶
        const wd = c === 1 ? '#8a5a36' : '#e3cfa8', cl = c === 1 ? '#3f5a86' : '#b8432f', ir = '#8a8e90';
        const bx = B(.12, .24, .88, .86, 0, 6, wd, { grain: false }); D(bx, '+v', .12, .88, 0, .6, sh(wd, -.2)); D(bx, '+v', .18, .82, 3.4, 3.8, sh(wd, -.3)); D(bx, '+v', .46, .54, 4.4, 5.2, ir); D(bx, '+v', .46, .54, 1.4, 2.2, ir);
        // 第二版（美術指導：縮小像一面旗子）：鏡框畫出來（兩根側柱、頂邊比布高 1～2 顆、底下兩塊小木托立在盒上），布只蓋鏡子上面三分之二，下面露出一截淡藍灰鏡面和一顆亮點，布下緣一排金穗
        // 第三版（收尾建議）：鏡子加寬（框 .16～.84）
        [.16, .78].forEach(u => { B(u - .02, .26, u + .08, .4, 6, 6.8, sh(wd, -.1), { grain: false }); B(u, .28, u + .06, .36, 6.8, 21, wd, { grain: false, backPanel: true }); });
        B(.16, .28, .84, .36, 21, 22.2, wd, { grain: false, backPanel: true }); const mr = B(.22, .3, .78, .34, 7.4, 21, '#a8b8c2', { grain: false, backPanel: true }); D(mr, '+v', .28, .34, 9.6, 10.6, '#e8f2f6'); D(mr, '-v', .22, .78, 7.4, 21, sh(wd, -.1));
        const cv = B(.2, .34, .8, .38, 12, 21.4, cl, { grain: false }); for (let i = 0; i < 8; i++) D(cv, '+v', .24 + hash(i, 3) * .5, .28 + hash(i, 3) * .5, 13 + hash(i, 5) * 7, 13.8 + hash(i, 5) * 7, '#f6f3ec'); D(cv, '+v', .2, .8, 20.6, 21.4, sh(cl, .16));
        for (let a = .22; a < .78; a += .08) D(cv, '+v', a, a + .03, 11.2, 12, '#d4a83c');
        B(.58, .5, .78, .56, 6, 6.4, '#c9a072', { grain: false }); B(.2, .52, .32, .64, 6, 8, '#f6f3ec', { grain: false });
        break;
      }
      // ---- 2026-12-15 成套家具第二批（set3）：豪華款（水晶吊燈、大理石床頭櫃、波斯手織地毯、室內櫻花樹、大理石長餐桌、總裁書桌；名畫在 picFn） ----
      case 'lamp8': {   // 水晶吊燈（2×2，掛天花板 ceil）：天花板（44）垂下一條金鍊到一個金色頂蓋，下面上小下大兩圈款式色（金／銀）框，框上一圈燭台小燈泡（米白燈罩），框下掛滿一串串水晶（白、淡藍、亮點交錯，越下面越長），最底下一顆大水晶墜；晚上燈泡亮、水晶一閃一閃、整間照亮
        const gd = c === 1 ? '#c3c8c9' : '#d4a83c', gdl = c === 1 ? '#eef2f4' : '#f6d77a', gdd = c === 1 ? '#8e9396' : '#a77f25', cu = 1, cv = 1, sparks = []; let lP = null;
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: 1.8, v1: 1.8, z0: 26, z1: 44, u: cu, v: cv, z: 30, hit: hitR(.2, .2, 1.8, 1.8, 44), draw: (x, a, b2, n2, P) => { lP = P;
          // 第二版（建議）：鍊子長一點、整盞大約 1.3 倍、每串最下面一顆 2 × 2 亮白水晶、大水晶墜 3 × 4；最低在 26 顆左右（約 1.5 公尺，掛在餐桌、茶几上方）
          // 第三版（小圖像金色圓盤）：兩圈往上提、水晶串各多垂 1～2 顆，整盞看起來是垂吊的，最低點照舊不低於 26；金鍊那一行以前被註解吃掉了，現在才真的畫出來
          const r2 = p => p.map(Math.round), top = r2(P(cu, cv, 44)), cap = r2(P(cu, cv, 39.4));
          for (let y = top[1]; y < cap[1]; y++) { x.fillStyle = (y - top[1]) % 2 ? gd : gdd; x.fillRect(top[0], y, 1, 1); }
          x.fillStyle = gd; x.fillRect(cap[0] - 2, cap[1], 5, 2); x.fillStyle = gdl; x.fillRect(cap[0] - 2, cap[1], 2, 1);
          const ringAt = (z, rr) => { const pts = []; for (let k2 = 0; k2 < 28; k2++) { const th = k2 / 28 * Math.PI * 2; pts.push(r2(P(cu + Math.cos(th) * rr, cv + Math.sin(th) * rr, z))); } return pts; };
          sparks.length = 0;
          [[36.6, .56, 10, 6], [33, .92, 14, 7]].forEach(([z, rr, nb, dl]) => { const pts = ringAt(z, rr);
            for (let k2 = 0; k2 < nb; k2++) { const th = (k2 + .5) / nb * Math.PI * 2, p = r2(P(cu + Math.cos(th) * rr, cv + Math.sin(th) * rr, z)), back = Math.sin(th) < 0; if (!back) continue; for (let d = 1; d <= dl; d++) { x.fillStyle = d % 2 ? '#dfeef6' : '#ffffff'; x.fillRect(p[0], p[1] + d, 1, 1); } }   // 後半圈的水晶先畫
            pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; line(x, p[0], p[1], q[0], q[1], i < pts.length / 2 ? gd : gdl); });
            line(x, cap[0], cap[1] + 2, pts[7][0], pts[7][1], gdd); line(x, cap[0], cap[1] + 2, pts[21][0], pts[21][1], gdd);
            for (let k2 = 0; k2 < nb; k2++) { const th = (k2 + .5) / nb * Math.PI * 2, p = r2(P(cu + Math.cos(th) * rr, cv + Math.sin(th) * rr, z)), back = Math.sin(th) < 0;
              x.fillStyle = n2 ? '#fff4d0' : '#f6efe0'; x.fillRect(p[0], p[1] - 3, 1, 2); x.fillStyle = gd; x.fillRect(p[0] - 1, p[1] - 1, 3, 1);   // 燭台小燈
              if (!back) for (let d = 1; d <= dl; d++) { if (d === dl) { [[0, 0, '#ffffff'], [1, 0, '#dfeef6'], [0, 1, '#cfe6f2'], [1, 1, '#ffffff']].forEach(([i, j, cc]) => { x.fillStyle = cc; x.fillRect(p[0] + i, p[1] + d + j, 1, 1); }); sparks.push([p[0], p[1] + d]); continue; } x.fillStyle = d % 2 ? '#cfe6f2' : '#f6fbff'; x.fillRect(p[0], p[1] + d, 1, 1); } } });
          const btm = r2(P(cu, cv, 28)); [[0, -2, '#dfeef6'], [-1, -1, '#ffffff'], [0, -1, '#ffffff'], [1, -1, '#cfe6f2'], [-1, 0, '#cfe6f2'], [0, 0, '#ffffff'], [1, 0, '#a8c8dc'], [0, 1, '#dfeef6']].forEach(([i, j, cc]) => { x.fillStyle = cc; x.fillRect(btm[0] + i, btm[1] + j, 1, 1); }); sparks.push(btm);
          for (let i = 0; i < 6; i++) { const p = r2(P(cu, cv, 34 - i)); x.fillStyle = i % 2 ? '#ffffff' : '#cfe6f2'; x.fillRect(p[0], p[1], 1, 1); } },
          glow: x => { sparks.forEach(([bx, by], i) => { if ((i + Math.floor(Date.now() / 400)) % 2 === 0) litDot(x, bx, by, '#ffffff'); });   // 第三版（審稿：餐桌那區太暗）：水晶亮點多一倍
            if (!lP) return; const [ga, gb] = lP(cu, cv, 13.8); x.save(); x.globalCompositeOperation = 'lighter'; x.translate(ga, gb); x.scale(1, .5); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 40); gr.addColorStop(0, 'rgba(255,214,150,.36)'); gr.addColorStop(.55, 'rgba(255,214,150,.16)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = gr; x.fillRect(-40, -40, 80, 80); x.restore(); } });   // 吊燈正下方桌面高度一圈淡暖光（亮光層，吊燈最後畫，不會被擋）
        L(cu, cv, 33, 'chand'); break;   // 第二版（美術指導：晚上地上太亮）：一盞半徑大、很淡的光（chand），地毯上淡淡一圈暖色
      }
      case 'store12': {   // 大理石床頭櫃（1×1，四個方向，正面朝 +v）：四隻金色細腳、一個米白漆小抽屜（金把手），上面一塊款式色大理石檯面（灰色紋路、前緣亮邊）；檯面上一盞金色檯燈（圓底座、細桿、米白百褶燈罩），晚上亮
        const mb = c === 1 ? '#5a5a62' : '#f0ece6', vein = c === 1 ? '#8e8e98' : '#aaa39a', gd = '#d4a83c', zt = 11.2;   // 第二版（建議：白大理石放在白大理石地板上看不見）：白款紋路深一階、檯面下緣一條暖灰邊
        [[.16, .2], [.76, .2], [.16, .76], [.76, .76]].forEach(([u, v]) => { B(u, v, u + .07, v + .07, 0, zt - 1, gd); B(u - .01, v - .01, u + .08, v + .08, 0, .6, '#a77f25'); });
        const dr = B(.18, .22, .82, .82, zt - 4, zt - 1, c === 1 ? '#4a4a52' : '#f3efe6', { grain: false }); D(dr, '+v', .2, .8, zt - 3.6, zt - 1.4, c === 1 ? '#55555e' : '#fbf9f4'); D(dr, '+v', .44, .56, zt - 2.8, zt - 2.2, gd);
        const tp = B(.1, .14, .9, .9, zt - 1, zt, mb, { grain: false }); D(tp, '+v', .1, .9, zt - .4, zt, sh(mb, .12)); if (c === 0) { ['+v', '-v'].forEach(fc => D(tp, fc, .1, .9, zt - 1, zt - .6, '#b8b0a2')); ['+u', '-u'].forEach(fc => D(tp, fc, .14, .9, zt - 1, zt - .6, '#b8b0a2')); } [[.16, .3, .5, .36], [.4, .5, .82, .56], [.2, .66, .44, .72], [.6, .22, .84, .28]].forEach(([u0, v0, u1, v1]) => T(tp, u0, v0, u1, v1, vein));
        B(.42, .44, .62, .64, zt, zt + .8, gd); B(.5, .52, .54, .56, zt + .8, zt + 7, gd);
        FN(.52, .54, zt + 7, 6, (x, a, b2, nt2) => shade(x, a, b2, 5, 8, 6, '#f3ead6', nt2)); L(.52, .54, zt + 8, 'warm'); break;
      }
      case 'rug5': {   // 波斯手織地毯（5×4，地板層）：款式色（深紅／藏青）的底，外圈一條另一色（藏青／深紅）寬框、框裡一排金色小花、再一條細金線；正中一個大菱形團花（層層的金、米白、另一色），四個角各一塊角花，滿版小花紋；兩頭短邊一排米白流蘇
        const fd = c === 1 ? '#2f3f66' : '#8f2c24', bd = c === 1 ? '#8f2c24' : '#2f3f66', gd = '#d4a83c', cr = '#efe2c4';
        const r = B(.14, 0, W - .14, H, 0, .6, bd, { flat: true }); T(r, .44, .3, W - .44, H - .3, gd); T(r, .48, .34, W - .48, H - .34, fd);
        for (let u = .3; u < W - .3; u += .3) { T(r, u, .12, u + .1, .2, gd); T(r, u, H - .2, u + .1, H - .12, gd); } for (let v = .4; v < H - .3; v += .3) { T(r, .24, v, .32, v + .1, gd); T(r, W - .32, v, W - .24, v + .1, gd); }
        for (let u = .7; u < W - .6; u += .36) for (let v = .6; v < H - .5; v += .36) T(r, u, v, u + .07, v + .07, (Math.round(u * 3 + v * 5)) % 3 ? sh(fd, .22) : cr);
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: .6, z1: .62, u: W / 2, v: H / 2, z: .6, draw: (x, a, b2, n2, P) => {
          for (let t = .1; t < H - .05; t += .12) [[0, .14], [W - .14, W]].forEach(([e0, e1]) => { const p0 = P(e0, t, .6), p1 = P(e1, t, .6); line(x, p0[0], p0[1], p1[0], p1[1], cr); });   // 流蘇
          const dia = (cu, cv, ru, rv, col) => poly(x, [P(cu - ru, cv, .6), P(cu, cv - rv, .6), P(cu + ru, cv, .6), P(cu, cv + rv, .6)], col);
          [[1.3, 1.1, gd], [1.15, .95, bd], [.95, .78, cr], [.8, .64, fd], [.6, .48, gd], [.45, .36, bd], [.25, .2, cr], [.1, .08, gd]].forEach(([ru, rv, col]) => dia(W / 2, H / 2, ru * W / 5, rv * H / 4, col));   // 第二版：地毯 5×4 → 6×5（大理石長餐桌的椅子拉出來才不會跑出地毯），團花跟著放大
          x.save(); clipPts(x, [P(.48, .34, .6), P(W - .48, .34, .6), P(W - .48, H - .34, .6), P(.48, H - .34, .6)]);
          [[.48, .34], [W - .48, .34], [.48, H - .34], [W - .48, H - .34]].forEach(([u, v]) => { dia(u, v, .7, .56, gd); dia(u, v, .58, .46, bd); dia(u, v, .36, .28, cr); }); x.restore(); } });
        break;
      }
      case 'plant10': {   // 室內櫻花樹（2×2）：白（或灰紋）大理石圓盆（灰色紋路、盆緣亮），一根往上分岔的深褐樹幹，頂上一大團款式色（粉／白）的櫻花（一朵朵五顆點的小花、深淺交錯、外圈描一圈深粉），幾片花瓣正在往下飄（照時間換位置），盆邊地上散幾片花瓣
        const pk = c === 1 ? ['#f6eef0', '#ffffff', '#e8d4dc'] : ['#f4b8c8', '#fbd8e2', '#e08aa4'], ol = c === 1 ? '#c8a8b8' : '#c06a88';
        parts.push({ t: 'fn', u0: .5, v0: .5, u1: 1.5, v1: 1.5, z0: 0, z1: 7, u: 1, v: 1, z: 0, draw: (x, a, b2, n2, P) => { const top = ext(x, P, 1, 1, .46, .46, 0, 6.4, '#ece8e2', { sq: 2, top: '#f6f3ee' }); poly(x, ring(P, 1, 1, .4, .4, 6.4), '#5a4030');
          for (let i = 0; i < 6; i++) { const p = P(1 + Math.cos(i * 1.7) * .44, 1 + Math.sin(i * 1.7) * .44, 2 + hash(i, 3) * 3).map(Math.round); x.fillStyle = '#b8b2aa'; x.fillRect(p[0], p[1], 2, 1); } } });
        FN(1, 1, 6.4, 34, (x, a, b2, nt2) => bufO(x, a, b2, put => {
          [[0, 0], [0, -1], [0, -2], [1, -3], [1, -4], [0, -5], [0, -6], [-1, -7], [-1, -8], [-2, -9], [1, -6], [2, -7], [3, -8], [3, -9], [4, -10], [0, -7], [0, -8], [1, -9], [1, -10]].forEach(([i, j]) => { put(i, j, '#6e4a30'); put(i + 1, j, '#54382a'); });
          const cl = [[-6, -14, 6], [3, -16, 7], [-1, -20, 6], [7, -12, 4], [-9, -11, 4], [2, -11, 5]];
          cl.forEach(([cx, cy, rr], n) => { for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr - 1; dx <= rr + 1; dx++) { if ((dx / (rr + 1)) ** 2 + (dy / rr) ** 2 > 1) continue; const h = hash(dx * 7 + n * 31, dy + 40); put(cx + dx, cy + dy, h > .82 ? pk[1] : h < .2 ? pk[2] : dx + dy < -2 ? pk[1] : pk[0]); } });
          for (let i = 0; i < 9; i++) put(Math.round((hash(i, 11) - .5) * 20), -Math.round(hash(i, 13) * 9) - 1, pk[2]); }, ol));
        parts.push({ t: 'fn', u0: 1.9, v0: 1.9, u1: 2, v1: 2, z0: 0, z1: 30, u: 1.95, v: 1.95, z: 0, draw: (x, a, b2, n2, P) => { if (TANK_MODE === 'mask') poly(x, cvxHull([0, 2].flatMap(u => [0, 2].flatMap(v => [P(u, v, 0), P(u, v, 30)]))), '#00ffff'); } });   // 花瓣一直飄（第三批，2026-12-15）：算遮擋的那一次，把花瓣會飄的範圍塗成青色（前面的家具蓋得掉）
        FN(1, 1, 6.4, 1, (x, a, b2, n2, P) => { const t = Date.now() / 1000; if (TANK_MODE !== 'empty' && TANK_MODE !== 'mask') for (let i = 0; i < 4; i++) { const ph = (t * .15 + i * .27) % 1, u = .4 + hash(i, 5) * 1.2 + Math.sin(t + i) * .1, v = .4 + hash(i, 7) * 1.2, z = 24 - ph * 22, p = P(u, v, z).map(Math.round); x.fillStyle = pk[i % 2 ? 0 : 2]; x.fillRect(p[0], p[1], 1, 1); }   // 飄下來的花瓣（照時間換位置）
          [[.2, .4], [1.7, .5], [.4, 1.7], [1.8, 1.6], [1.5, .2]].forEach(([u, v], i) => { const p = P(u, v, .1).map(Math.round); x.fillStyle = pk[i % 2 ? 0 : 2]; x.fillRect(p[0], p[1], 2, 1); }); });
        break;
      }
      case 'table14': {   // 大理石長餐桌（5×3，直放橫放）：白大理石長桌（灰色紋路、前緣亮邊），兩座金色桌腳柱（上下各一塊金台座）；八張款式色絨布椅（長邊各三張、兩頭各一張；金色細腳、絨布坐面、高椅背金框和拉扣）；桌子正中一座三叉金燭台（米白蠟燭、晚上亮），兩邊兩盤金邊白盤子
        const vel = f.colors[c].sw, gd = '#d4a83c', gdl = '#f6d77a', mb = '#f0ece6', vein = '#c9c4bc', zt = 13.8;
        const vch = (u, v, face) => { const st0 = parts.length; legs(u + .14, v + .14, u + .86, v + .86, 6.6, gd, .06);   // 第二版（室內設計師）：坐面 9.6 → 8.2，椅背頂不動
          const s = B(u + .1, v + .1, u + .9, v + .9, 6.6, 8.2, vel, { grain: false }); T(s, u + .16, v + .16, u + .84, v + .84, sh(vel, .12));
          const ax = face === '+v' || face === '-v', bk = { '+v': v + .08, '-v': v + .8, '+u': u + .08, '-u': u + .8 }[face], lo = ax ? u : v;
          const bb = ax ? B(lo + .14, bk, lo + .86, bk + .12, 8.2, 20, vel, { grain: false }) : B(bk, lo + .14, bk + .12, lo + .86, 8.2, 20, vel, { grain: false });
          const fc0 = ax ? (face === '+v' ? '+v' : '-v') : (face === '+u' ? '+u' : '-u'), fcs = ax ? ['+v', '-v'] : ['+u', '-u'];
          fcs.forEach(fc => { D(bb, fc, lo + .14, lo + .86, 19.2, 20, gd); D(bb, fc, lo + .14, lo + .2, 8.2, 20, gd); D(bb, fc, lo + .8, lo + .86, 8.2, 20, gd); }); [13, 16.4].forEach(zz => [.36, .5, .64].forEach(t2 => D(bb, fc0, lo + t2, lo + t2 + .04, zz, zz + .8, sh(vel, -.28))));
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        [1.3, W - 1.5].forEach(u => { B(u - .2, 1.2, u + .4, 1.8, 0, 1, gd); B(u, 1.4, u + .2, 1.6, 1, zt - 1.6, gd); B(u - .1, 1.3, u + .3, 1.7, zt - 1.6, zt - 1, gdl); });
        const tp = B(.8, .9, W - .8, H - .9, zt - 1, zt, mb, { grain: false }); D(tp, '+v', .8, W - .8, zt - .4, zt, '#ffffff'); [[1, 1, 1.8, 1.06], [2.2, 1.5, 3.3, 1.56], [3.4, 1.1, 4, 1.16], [1.4, 1.9, 2, 1.96]].forEach(([u0, v0, u1, v1]) => T(tp, u0, v0, u1, v1, vein));
        [[1.3, 1.3], [W - 1.7, 1.3]].forEach(([u, v]) => { const pl = B(u, v, u + .4, v + .4, zt, zt + .3, gd, { grain: false }); T(pl, u + .05, v + .05, u + .35, v + .35, '#f6f3ec'); });
        B(W / 2 - .14, 1.36, W / 2 + .14, 1.64, zt, zt + .6, gd); B(W / 2 - .03, 1.47, W / 2 + .03, 1.53, zt + .6, zt + 4, gd); B(W / 2 - .3, 1.47, W / 2 + .3, 1.53, zt + 4, zt + 4.5, gd);
        [-.27, 0, .27].forEach(du => { B(W / 2 + du - .04, 1.46, W / 2 + du + .04, 1.54, zt + 4.5, zt + 7, '#f6efe0', { grain: false }); B(W / 2 + du - .01, 1.49, W / 2 + du + .01, 1.51, zt + 7, zt + 7.8, '#f2c94c', { grain: false }); L(W / 2 + du, 1.5, zt + 8, 'tiny'); });
        let tP = null; parts.push({ t: 'fn', u0: W / 2 - .05, v0: 1.45, u1: W / 2 + .05, v1: 1.55, z0: zt, z1: zt + .1, u: W / 2, v: 1.5, z: zt, draw: (x, a, b2, n2, P) => { tP = P; },   // 燭台的光只照桌面（第二版：原本照在桌子底下的地上）：亮光層上桌面一圈扁扁的暖光，用桌面的形狀切
          glow: x => { if (!tP) return; x.save(); clipPts(x, [tP(.8, .9, zt), tP(W - .8, .9, zt), tP(W - .8, H - .9, zt), tP(.8, H - .9, zt)]); const [ga, gb] = tP(W / 2, 1.5, zt); x.translate(ga, gb); x.scale(1, .5); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 34); gr.addColorStop(0, 'rgba(255,214,140,.42)'); gr.addColorStop(1, 'rgba(255,214,140,0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = gr; x.fillRect(-34, -34, 68, 68); x.restore(); } });
        [1.3, 2.5, 3.7].forEach(u => { vch(u - .5, 0, '+v'); vch(u - .5, H - 1, '-v'); }); vch(0, 1, '+u'); vch(W - 1, 1, '-u');
        break;
      }
      case 'table15': {   // 總裁書桌（3×2，四個方向，正面朝 +v）：胡桃木大書桌（桌面中間一塊綠皮革、前緣亮邊；兩邊抽屜櫃各三格金把手，中間一塊擋板），桌上一盞綠玻璃罩銀行家檯燈（晚上亮）、一顆小地球儀（藍海綠陸、金色半圓架）、一疊文件和一支鋼筆；桌子後面一張款式色的高背皮椅（拉扣、扶手、五爪腳）
        const wd = '#6e4a30', wdl = sh(wd, .14), lth = f.colors[c].sw, gd = '#d4a83c', zt = 14;
        [[.1, .62], [W - .62, .62]].forEach(([u0]) => { const pd = B(u0, .9, u0 + .52, 1.86, 0, zt - 1, wd); [[1.2, 4], [4.6, 8.2], [8.8, 12.4]].forEach(([z0, z1]) => { D(pd, '+v', u0 + .05, u0 + .47, z0, z1, wdl); D(pd, '+v', u0 + .2, u0 + .32, (z0 + z1) / 2, (z0 + z1) / 2 + .6, gd); }); D(pd, '+v', u0, u0 + .52, 0, .8, sh(wd, -.3)); });
        const mp = B(.62, 1.6, W - .62, 1.72, 4, zt - 1, sh(wd, -.06)); D(mp, '+v', .7, W - .7, 5, zt - 2, wdl);
        const tp = B(.04, .84, W - .04, 1.92, zt - 1, zt, wd); D(tp, '+v', .04, W - .04, zt - .4, zt, wdl); T(tp, .6, .96, W - .6, 1.6, '#3f6a4a'); T(tp, .64, 1.0, W - .64, 1.04, gd);
        B(.2, 1.0, .3, 1.1, zt, zt + .6, gd); B(.23, 1.03, .27, 1.07, zt + .6, zt + 4, gd); const sd = B(.12, .96, .4, 1.14, zt + 4, zt + 5.4, '#3f7a4a', { grain: false }); T(sd, .14, .98, .38, 1.12, '#5f9a6a'); DG(sd, '+v', .14, .38, zt + 4.2, zt + 5.2, nt(night, '#8fd0a0', '#3f7a4a')); L(.26, 1.05, zt + 4, 'warm');
        B(1.2, 1.2, 1.7, 1.56, zt, zt + .5, '#f6f3ec', { grain: false }); B(1.24, 1.24, 1.66, 1.52, zt + .5, zt + .8, '#fbf9f4', { grain: false }); B(1.75, 1.3, 2.05, 1.34, zt, zt + .3, '#3d4246');
        B(W - .46, 1.1, W - .24, 1.32, zt, zt + .4, gd); FN(W - .35, 1.21, zt + .4, 6, (x, a, b2) => bufO(x, a, b2, put => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5) put(dx, dy - 4, (dx * 3 + dy * 5 + 20) % 4 === 0 ? '#6ea84a' : dx + dy < 0 ? '#7fb0e0' : '#4f86c0'); [[-3, -4], [-3, -3], [-3, -5], [-2, -6], [3, -4], [3, -3], [3, -5], [2, -6], [0, -1]].forEach(([i, j]) => put(i, j, gd)); }, '#5a4a30'));
        legs(1.1, .1, 1.9, .7, 2.4, '#5e646a', .06); B(1.4, .36, 1.6, .5, 2.4, 6, '#5e646a');
        const ch = B(1.04, .1, 1.96, .76, 6, 8.6, lth, { grain: false }); T(ch, 1.1, .16, 1.9, .7, sh(lth, .1));
        const bk = B(1.06, .06, 1.94, .24, 8.6, 21, lth, { grain: false }); ['+v', '-v'].forEach(fc => { for (let z = 11; z < 20; z += 2.6) for (let u = 1.2; u < 1.86; u += .2) D(bk, fc, u + (Math.round(z) % 2 ? .1 : 0), u + .04 + (Math.round(z) % 2 ? .1 : 0), z, z + .8, sh(lth, -.25)); D(bk, fc, 1.06, 1.94, 20.2, 21, sh(lth, .14)); });
        [[1.0, 1.12], [1.88, 2.0]].forEach(([u0, u1]) => B(u0, .2, u1, .74, 8.6, 12, sh(lth, -.08), { grain: false }));
        break;
      }
      case 'sofa10': case 'sofa11': {   // 單人扶手椅 sofa11（2×2，2026-12-17 室內設計師建議配一張）跟拉扣沙發同一段：一塊坐墊、一顆抱枕，其他一樣；拉扣沙發（4×2，四個方向，正面朝 +v；2026-12-17 豪華款；審稿改名，絨布款也叫這個）：Chesterfield 式——椅背和扶手一樣高、整面菱形拉扣（一顆顆暗點、上面一點亮），捲邊扶手（頂上一圈亮、前面一個捲起來的圓），三塊坐墊；扶手和底座前緣一排金色鉚釘；四隻金色獅爪腳；皮款兩顆酒紅絨抱枕、絨款兩顆金色抱枕
        const lc = f.colors[c].sw, gd = '#d4a83c', gl = '#e8c35a', gk = '#a77f25', dk = sh(lc, -.24), hi = sh(lc, .2), btn = sh(lc, -.3), zA = 13.4, one = k === 'sofa11', aw = one ? .5 : .56;
        // 第二版（審稿：看不出菱形拉扣）：一顆一顆照畫面格子畫規則的菱形格（格線暗一階），格線交點一顆亮點當鈕扣；第三版（審稿：深藍款太碎）：一格大一顆（每 5 顆一條線，交點只會有一顆）
        const tuft = (box, fc, a0, a1, z0, z1) => { for (let ia = Math.ceil(a0 * 12); ia < Math.floor(a1 * 12); ia++) for (let iz = Math.ceil(z0); iz < Math.floor(z1); iz++) { const p = ((ia + iz) % 5 + 5) % 5, q = ((ia - iz) % 5 + 5) % 5; if (p && q) continue; D(box, fc, ia / 12, (ia + 1) / 12, iz, iz + 1, !p && !q ? sh(lc, .34) : btn); } };
        [[.16, .2], [W - .36, .2], [.16, H - .36], [W - .36, H - .36]].forEach(([u, v]) => { B(u - .02, v - .02, u + .22, v + .2, 0, 1.2, gk); const lg = B(u, v, u + .2, v + .16, 1.2, 2.8, gd); D(lg, '+v', u, u + .2, 2.2, 2.8, gl); });
        const base = B(.08, .1, W - .08, H - .08, 2.8, 6.6, lc, { grain: false }); D(base, '+v', .08, W - .08, 2.8, 3.6, dk); ['+u', '-u'].forEach(fc => D(base, fc, .1, H - .08, 2.8, 3.6, dk));
        for (let a = .7; a < W - .7; a += .14) D(base, '+v', a, a + .05, 4.2, 4.7, gl);
        (one ? [[aw + .06, W - aw - .06]] : [[.62, 1.54], [1.54, 2.46], [2.46, W - .62]]).forEach(([u0, u1]) => { const sc = B(u0 + .02, .66, u1 - .02, H - .12, 6.6, 8.8, sh(lc, .06), { grain: false }); T(sc, u0 + .06, .7, u1 - .06, .82, hi); D(sc, '+v', u0 + .02, u1 - .02, 6.6, 7.2, dk); });
        const bk = B(.1, .1, W - .1, .66, 6.6, zA, lc, { grain: false }); tuft(bk, '+v', aw + .1, W - aw - .1, 8.8, zA - .8); tuft(bk, '-v', .1, W - .1, 4, zA - .8); ['+v', '-v'].forEach(fc => D(bk, fc, .1, W - .1, zA - .8, zA, hi));
        B(.08, .08, W - .08, .7, zA, zA + 1.2, hi, { grain: false });
        [[.06, .06 + aw], [W - .06 - aw, W - .06]].forEach(([u0, u1]) => { const ar = B(u0, .12, u1, H - .1, 6.6, zA, lc, { grain: false }); ['+u', '-u'].forEach(fc => tuft(ar, fc, .2, H - .16, 7.6, zA - .4)); tuft(ar, '+v', u0 + .06, u1 - .06, 8, zA - .4);
          for (let a = u0 + .08; a < u1 - .06; a += .13) D(ar, '+v', a, a + .05, 7, 7.5, gl);
          const rl = B(u0 - .04, .1, u1 + .04, H - .06, zA, zA + 1.6, hi, { grain: false }); D(rl, '+v', u0 - .04, u1 + .04, zA, zA + 1.6, lc); D(rl, '+v', (u0 + u1) / 2 - .12, (u0 + u1) / 2 + .12, zA + .3, zA + 1.3, dk); D(rl, '+v', (u0 + u1) / 2 - .05, (u0 + u1) / 2 + .05, zA + .6, zA + 1, hi); });
        const pw = c === 0 ? '#8f2c38' : gd;
        (one ? [[W / 2 - .22, W / 2 + .22]] : [[.72, 1.16], [W - 1.16, W - .72]]).forEach(([u0, u1]) => { const pl = B(u0, .64, u1, .86, 8.8, 12.4, pw, { grain: false }); D(pl, '+v', u0, u1, 11.8, 12.4, sh(pw, .2)); D(pl, '+v', u0, u1, 8.8, 9.3, sh(pw, -.2)); });
        break;
      }
      case 'table16': {   // 梳妝凳（1×1；2026-12-17 配梳妝台 table10，同三款木頭）：四隻細腳、一圈腰帶；上面一顆圓圓鼓起來的軟坐墊（白配粉、淺木配米白、胡桃木配舊玫瑰；一圈滾邊、正中一顆鈕扣）
        const wd = C.wood, cu = { 白: '#ecc3cb', 淺木: '#f1e6cf', 胡桃木: '#b8707a' }[C.a] || '#ecc3cb';
        legs(.22, .22, .78, .78, 5.6, C.a === '白' ? '#d8d0c2' : sh(wd, -.18), .08); const ap = B(.2, .2, .8, .8, 4.4, 5.6, wd, { grain: false }); D(ap, '+v', .2, .8, 4.4, 4.8, sh(wd, -.2));
        parts.push({ t: 'fn', u0: .12, v0: .12, u1: .88, v1: .88, z0: 5.6, z1: 8.6, u: .5, v: .5, z: 5.6, draw: (x, a, b2, n2, P) => {
          const el = (r, z, col, du = 0, dv = 0) => { const pts = []; for (let k2 = 0; k2 < 24; k2++) { const th = k2 / 24 * Math.PI * 2; pts.push(P(.5 + du + Math.cos(th) * r, .5 + dv + Math.sin(th) * r, z)); } poly(x, pts, col); };
          for (let z = 5.6; z <= 7; z += .35) el(.42, z, sh(cu, -.16)); el(.44, 7, sh(cu, -.34)); el(.4, 7.3, cu); el(.3, 7.8, sh(cu, .08)); el(.2, 8.2, sh(cu, .18), -.04, -.04); el(.07, 8.3, sh(cu, -.38)); } });   // 第二版（審稿）：滾邊深一階、鈕扣大一顆
        break;
      }
      // ---- 2026-12-17 青江菜船長系列（set3）：跟船床 bed10 同一套——船身海軍藍 #34476e（或原木 #b07f50）、亮木色 #d8b07e、黃銅、紅白救生圈、白頂黑簷的船長帽；細東西（縫、把手、金屬邊）都至少一顆寬 ----
      case 'cp1': {   // 船長書桌椅（3×2，四個方向，書桌靠牆在 -v、椅子在前面朝桌子）：亮木色桌面（前緣亮邊），兩邊各一座款式色抽屜櫃（三格，縫一顆寬、黃銅把手、底下黃銅護角），中間留腳的位置；桌上平攤一大張海圖、上面壓一個黃銅羅盤，桌角一顆青江菜；前面一張船長椅（亮木色、海軍藍坐墊，圓弧的椅背橫桿繞到兩邊當扶手，下面一排直木條）
        const body = c === 1 ? '#b07f50' : '#34476e', oak = '#d8b07e', br = '#d4a83c', zt = 13;
        [[.06, .96], [W - .96, W - .06]].forEach(([u0, u1]) => { const pd = B(u0, .08, u1, .94, 0, zt - 1, body, { grain: false }), m = (u0 + u1) / 2;
          [4.2, 8].forEach(z => D(pd, '+v', u0, u1, z, z + 1, sh(body, -.3))); [[0, 4.2], [5.2, 8], [9, zt - 1]].forEach(([z0, z1]) => D(pd, '+v', m - .1, m + .1, (z0 + z1) / 2 - .5, (z0 + z1) / 2 + .5, br));
          [[u0, u0 + .14], [u1 - .14, u1]].forEach(([a0, a1]) => { D(pd, '+v', a0, a1, 0, 1.4, br); D(pd, '+v', a0, a1, zt - 2.4, zt - 1, br); }); D(pd, '+u', .76, .94, 0, 1.4, br); });
        B(.96, .1, W - .96, .22, 4, zt - 1, sh(body, -.1), { grain: false });
        const tp = B(.02, .04, W - .02, .98, zt - 1, zt, oak, { grain: false }); D(tp, '+v', .02, W - .02, zt - 1, zt, sh(oak, .2)); ['+u', '-u'].forEach(fc => D(tp, fc, .04, .98, zt - 1, zt, sh(oak, -.1)));
        const mp = B(.6, .2, 2.2, .86, zt, zt + .2, '#e9d8b0', { grain: false }); T(mp, .68, .28, 2.12, .78, '#cfe0d8'); T(mp, .9, .42, 1.1, .6, '#7a9a55'); T(mp, 1.3, .5, 1.9, .58, '#5e3c22'); T(mp, 1.8, .34, 1.88, .5, '#5e3c22');
        const cm = B(1.4, .32, 1.64, .56, zt + .2, zt + .9, br, { grain: false }); T(cm, 1.44, .36, 1.6, .52, '#f6f3ec'); T(cm, 1.5, .4, 1.54, .48, '#b33a2f');
        FN(W - .3, .35, zt, 6, (x, a, b2) => bufO(x, a, b2, put => ['.g.G.', 'gGgGg', '.GgG.', '.wWw.', '.wWw.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 2, j - 4, { g: '#256b31', G: '#3f8a4a', w: '#e8f0d8', W: '#c8dcae' }[ch]); })), '#1a4422'));
        { const u = 1.0, v = 1.02, st0 = parts.length, cw = oak;   // 船長椅（背在 +v，坐的人朝桌子）
          legs(u + .14, v + .14, u + .86, v + .86, 7, sh(cw, -.2), .08);
          const sf = B(u + .1, v + .1, u + .9, v + .9, 7, 8.4, cw, { grain: false }); D(sf, '+v', u + .1, u + .9, 7, 8, sh(cw, -.18));
          B(u + .16, v + .16, u + .84, v + .8, 8.4, 9.4, body, { grain: false });
          const rail = B(u + .06, v + .78, u + .94, v + .92, 13.4, 14.6, cw, { grain: false }); D(rail, '+v', u + .06, u + .94, 14, 14.6, sh(cw, .2));
          [[u + .06, u + .18], [u + .82, u + .94]].forEach(([a0, a1]) => { const ar = B(a0, v + .3, a1, v + .92, 12, 13.2, cw, { grain: false }); T(ar, a0, v + .3, a1, v + .92, sh(cw, .14)); B(a0, v + .3, a1, v + .42, 8.4, 12, cw, { grain: false }); });
          [.1, .3, .5, .7, .86].forEach(t => B(u + t, v + .8, u + t + .08, v + .88, 8.4, 13.4, sh(cw, -.08), { grain: false }));
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); }
        break;
      }
      case 'cp4': {   // 船錨衣帽架（1×1）：一塊款式色的圓角木座；上面站一支大船錨（頂上一個圓環、一根橫桿、直直的錨桿、底下兩邊彎上來的錨爪當腳），橫桿左邊掛一頂白頂黑簷船長帽、右邊掛一件黃色雨衣（垂到錨桿中段）
        const ac = c === 1 ? '#b07f50' : '#34476e', A = sh(ac, .32), Dk = sh(ac, -.3);
        const bs = B(.2, .2, .8, .8, 0, 1.4, c === 1 ? '#8a5a36' : '#25334f', { grain: false }); T(bs, .2, .2, .8, .3, c === 1 ? '#a8764a' : '#3f5378');
        const ANC = ['........aaa........', '.......a...a.......', '.......a...a.......', '........aaa........', '........aAa........', '..aaaaaaaAaaaaaaa..', '..ddddddaAadddddd..', '........aAa........'];
        for (let i = 0; i < 16; i++) ANC.push('........aAa........');
        ANC.push('..a.....aAa.....a..', '.aaa....aAa....aaa.', '..aa....aAa....aa..', '...aa...aAa...aa...', '....aaaaaAaaaaa....', '......aaaaaaa......');
        const HAT = [[1, 1, 'hhh'], [0, 2, 'hhhhh'], [0, 3, 'hhghh'], [0, 4, 'kkkkkk']], COAT = [[14, 6, 'yy'], [13, 7, 'yyyy'], [12, 8, 'yYyyyy'], [12, 9, 'yYyyyy'], [12, 10, 'yYyyyY'], [12, 11, 'yyyyyY'], [12, 12, 'yyyyyY'], [12, 13, 'yyyyyY'], [12, 14, 'yyyyyY'], [12, 15, 'YYYYYY']];
        const CC = { a: ac, A, d: Dk, h: '#fbf9f4', g: '#d4a83c', k: '#25272b', y: '#f2c230', Y: '#c99a1e' };
        FN(.5, .5, 1.4, 32, (x, a, b2) => bufO(x, a, b2, put => { const n = ANC.length; ANC.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 9, j - n + 1, CC[ch]); }));
          [...HAT, ...COAT].forEach(([i0, j, str]) => [...str].forEach((ch, i) => put(i0 + i - 9, j - n + 1, CC[ch]))); }, '#2a2622'));
        break;
      }
      case 'cp6': {   // 蘿蔔貨箱（2×1，直放橫放）：兩個木條箱，下面一個大的、上面疊一個小的偏左；木條之間一顆寬的暗縫；下面那個正面一個朱色方印章；三、四根白蘿蔔（白身、綠葉）從箱口和木條縫冒出來
        const wd = c === 1 ? '#4f6a94' : '#c9a072', gap = sh(wd, -.38);
        const b1 = B(.06, .1, W - .06, H - .1, 0, 7.2, wd, { grain: false }); [2.2, 4.6].forEach(z => { D(b1, '+v', .06, W - .06, z, z + 1, gap); D(b1, '+u', .1, H - .1, z, z + 1, gap); D(b1, '-u', .1, H - .1, z, z + 1, gap); D(b1, '-v', .06, W - .06, z, z + 1, gap); });
        D(b1, '+v', 1.2, 1.5, 2.6, 5.6, '#b33a2f'); D(b1, '+v', 1.26, 1.44, 3.4, 4.8, '#d8604e');
        T(b1, .12, .16, W - .12, H - .16, sh(wd, -.42));
        const b2 = B(.12, .16, 1.12, H - .16, 7.2, 13, sh(wd, .06), { grain: false }); [9, 11].forEach(z => { D(b2, '+v', .12, 1.12, z, z + 1, gap); D(b2, '+u', .16, H - .16, z, z + 1, gap); D(b2, '-v', .12, 1.12, z, z + 1, gap); D(b2, '-u', .16, H - .16, z, z + 1, gap); }); T(b2, .18, .22, 1.06, H - .22, sh(wd, -.42));
        const rad = (x, a, b2, tilt) => bufO(x, a, b2, put => { [[0, 0], [0, -1], [0, -2], [1, -1], [1, -2], [0, -3], [1, -3]].forEach(([i, j]) => put(i + Math.round(j * tilt), j, i ? '#e6e1d6' : '#fbf9f4')); [[-1, -4], [0, -5], [1, -4], [2, -5], [0, -6], [1, -6], [-1, -6], [2, -7]].forEach(([i, j], n) => put(i + Math.round(-3 * tilt), j, n % 2 ? '#3f8a4a' : '#5fa85a')); }, '#5a5650');
        [[.4, .45, 13, 0], [.8, .5, 13, .3], [1.55, .45, 7.2, -.3], [1.85, .55, 7.2, 0]].forEach(([u, v, z, t]) => FN(u, v, z, 8, (x, a, b2) => rad(x, a, b2, t)));
        FN(W - .06, H - .1, 3.4, 4, (x, a, b2) => bufO(x, a, b2, put => { [[0, 0], [1, 0], [2, 0], [2, -1]].forEach(([i, j]) => put(i, j, '#fbf9f4')); [[3, -1], [4, -2], [3, -2]].forEach(([i, j]) => put(i, j, '#5fa85a')); }, '#5a5650'));
        break;
      }
      case 'cp7': {   // 繩結地毯（3×3，地板層；第三版審稿：像草蓆、餅乾）：五圈同心的粗麻繩，每圈約兩顆寬；圈和圈之間一條一顆寬的暗縫，順著圓繞一整圈不斷；每一圈裡面亮暗兩色的斜紋（同一圈方向一致，像擰起來的繩子）；最外圈海軍藍；正中間一個繩頭
        // 一顆一顆畫：畫面上每一顆反推回地毯上的位置（P 是平的、線性的，用三個點求反矩陣），算離圓心多遠、在第幾圈
        const jt = ['#dcc392', '#b8975e'], nv = ['#55699a', '#2f3f66'], seam = '#6e5a3a', R = 1.46, NR = 5, step = R / (NR + .4);
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: .6, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => {
          const O = P(0, 0, .6), Eu = P(1, 0, .6), Ev = P(0, 1, .6), au = Eu[0] - O[0], bu = Eu[1] - O[1], av = Ev[0] - O[0], bv = Ev[1] - O[1], det = au * bv - av * bu;
          const toUV = (sx, sy) => { const dx = sx - O[0], dy = sy - O[1]; return [(dx * bv - dy * av) / det, (au * dy - bu * dx) / det]; };
          const ringOf = (sx, sy) => { const [u, v] = toUV(sx + .5, sy + .5), r = Math.hypot(u - W / 2, v - H / 2); return r > R ? -1 : Math.min(NR, Math.floor((R - r) / step)); };
          const cs = [P(0, 0, .6), P(W, 0, .6), P(0, H, .6), P(W, H, .6)], x0 = Math.floor(Math.min(...cs.map(q => q[0]))), x1 = Math.ceil(Math.max(...cs.map(q => q[0]))), y0 = Math.floor(Math.min(...cs.map(q => q[1]))), y1 = Math.ceil(Math.max(...cs.map(q => q[1])));
          for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) { const rg = ringOf(sx, sy); if (rg < 0) continue;
            const edge = ringOf(sx, sy - 1) !== rg || ringOf(sx - 1, sy) !== rg || ringOf(sx + 1, sy) < 0 || ringOf(sx, sy + 1) < 0;
            if (rg >= NR) { x.fillStyle = (sx + sy) % 3 ? '#efdcb0' : '#8a6e44'; x.fillRect(sx, sy, 1, 1); continue; }
            const cols = rg === 0 ? nv : jt; x.fillStyle = edge ? (rg === 0 && (ringOf(sx + 1, sy) < 0 || ringOf(sx, sy + 1) < 0) ? '#1e2a44' : seam) : cols[((sx + 2 * sy + rg * 2) % 4 + 4) % 4 < 2 ? 0 : 1]; x.fillRect(sx, sy, 1, 1); } } });
        break;
      }
      case 'cp8': {   // 航海望遠鏡（1×1；審稿改名，有銀款）：三根原木腳張開的三腳架（頂上一顆深色接頭）；上面一支往右上斜的黃銅望遠鏡，分三節一節比一節細（三顆、兩顆半、兩顆粗，接縫深一階），鏡口一圈深色、目鏡端一小截黑
        const M = c === 1 ? ['#f2f4f5', '#c3c8c9', '#8e9396'] : ['#f6e3a0', '#d4a83c', '#a77f25'], wd = '#b07f50';
        FN(.5, .5, 0, 18, (x, a, b2, nt2, P) => { const tp = P(.5, .5, 15).map(Math.round);
          [[.5, .1, sh(wd, -.22)], [.12, .82, wd], [.88, .82, sh(wd, -.1)]].forEach(([u, v, cc]) => { const ft = P(u, v, 0).map(Math.round); line(x, ft[0], ft[1], tp[0], tp[1], cc); line(x, ft[0] + 1, ft[1], tp[0] + 1, tp[1], cc); });
          x.fillStyle = '#3d3a38'; x.fillRect(tp[0] - 1, tp[1] - 1, 3, 2); });
        FN(.5, .5, 15, 12, (x, a, b2) => { const dx = Math.cos(.5), dy = -Math.sin(.5);
          for (let t = -5; t <= 14; t += .5) { const px = Math.round(a + dx * t), py = Math.round(b2 - 1 + dy * t), th = t > 7 ? 3 : t > 1 ? 2.5 : 2, top = Math.round(py - th / 2), n = Math.round(th) + (th % 1 ? 1 : 0);
            for (let i = 0; i < n; i++) { const joint = Math.abs(t - 7) < .3 || Math.abs(t - 1) < .3, end = t >= 13.5, eye = t <= -4.5; x.fillStyle = end || eye ? '#2a2622' : joint ? M[2] : i === 0 ? M[0] : i === n - 1 ? M[2] : M[1]; x.fillRect(px, top + i, 1, 1); } } });
        break;
      }
      case 'cp9': {   // 船燈（1×1；審稿改名，有銀款）：煤油燈造型——金屬底座、鼓起來的玻璃罩（三根直的金屬護條）、罩裡一小團火（白天也看得到、晚上整個罩子亮暖黃）、上面一頂金屬帽、頂上一個提環
        const M = c === 1 ? ['#f2f4f5', '#c3c8c9', '#8e9396'] : ['#f6e3a0', '#d4a83c', '#a77f25'];
        const bs = B(.32, .32, .68, .68, 0, 1.6, M[2], { grain: false }); T(bs, .32, .32, .68, .4, M[1]);
        FN(.5, .5, 1.6, 20, (x, a, b2) => bufO(x, a, b2, put => { const W2 = [5, 7, 9, 9, 9, 9, 7, 5];
          put(0, 0, M[2]); [-1, 1].forEach(i => put(i, 0, M[2])); for (let i = -4; i <= 4; i++) { put(i, -1, M[2]); put(i, -2, i < 0 ? M[0] : M[1]); }
          W2.forEach((w, r) => { const j = -3 - r, h2 = (w - 1) / 2; for (let i = -h2; i <= h2; i++) { const bar = i === 0 || Math.abs(i) === h2; const fl = r >= 2 && r <= 4 && Math.abs(i) <= (r === 3 ? 1 : 0); put(i, j, bar && !fl ? (i < 0 ? M[0] : M[1]) : fl ? (night ? '#fff3c0' : r === 4 ? '#f2c94c' : '#e8803a') : night ? (Math.abs(i) < 2 ? '#ffe7a8' : '#f6cf7a') : (i < -1 ? '#e6f1f4' : '#c4d8de')); } });
          for (let i = -4; i <= 4; i++) put(i, -11, M[2]); for (let i = -3; i <= 3; i++) put(i, -12, i < 0 ? M[0] : M[1]); for (let i = -2; i <= 2; i++) put(i, -13, M[1]);
          [[-2, -14], [2, -14], [-2, -15], [2, -15], [-1, -16], [0, -16], [1, -16]].forEach(([i, j]) => put(i, j, M[2])); }, '#3a3028'));
        L(.5, .5, 8, 'warm'); break;
      }
      case 'cp10': {   // 航海箱（2×1，四個方向，正面朝 +v）：款式色木箱（海軍藍／原木），蓋子亮一階、前緣一條亮邊；八個角包黃銅（兩顆寬）；兩條咖啡色皮帶從箱底繞過蓋子，正面各一個黃銅扣；兩側各一個黃銅提把
        const wd = c === 1 ? '#b07f50' : '#34476e', br = '#d4a83c', brd = '#a77f25', lt = '#7a4e32', zl = 7.4;
        const b = B(.06, .14, W - .06, H - .1, 0, zl, wd, { grain: false }); D(b, '+v', .06, W - .06, zl - 1, zl, sh(wd, -.28));
        const ld = B(.04, .12, W - .04, H - .08, zl, zl + 2, sh(wd, .1), { grain: false }); D(ld, '+v', .04, W - .04, zl + 1.2, zl + 2, sh(wd, .26));
        [[.06, .22], [W - .22, W - .06]].forEach(([a0, a1]) => { [b, ld].forEach(bx => ['+v', '-v'].forEach(fc => D(bx, fc, a0, a1, bx === b ? 0 : zl, bx === b ? 1.6 : zl + 2, br))); D(b, '+v', a0, a1, zl - 1.6, zl, br); });
        ['+u', '-u'].forEach(fc => { D(b, fc, .14, .3, 0, zl, br); D(b, fc, H - .26, H - .1, 0, zl, br); D(b, fc, .4, H - .36, 4.2, 5.2, brd); D(b, fc, .4, .5, 3.4, 5.2, brd); D(b, fc, H - .46, H - .36, 3.4, 5.2, brd); });
        [.5, W - .66].forEach(u => { D(b, '+v', u, u + .16, 0, zl, lt); D(ld, '+v', u, u + .16, zl, zl + 2, lt); T(ld, u, .12, u + .16, H - .08, lt); D(b, '+v', u - .02, u + .18, 4.4, 5.8, br); D(b, '+v', u + .04, u + .12, 4.8, 5.4, brd); D(b, '-v', u, u + .16, 0, zl, lt); });
        break;
      }
      // ---- 2026-12-17 暴富系列（set3）：伊藤開晴中頭獎以後亂買的一整套。土豪金（金 #d4a83c、亮金 #f6d77a、閃光 #fff6d0、暗金 #a77f25），配大紅、豹紋；金的東西左上亮右下暗、邊上撒幾顆閃光 ----
      case 'bf1': {   // 純金雕花沙發（4×2，四個方向，正面朝 +v；第八版：使用者要「西式全金暴發戶」）：整張金色雕花框——四隻金色獅爪腳、金色底座（正面、兩側一圈浮雕框）、整片金色高椅背（浮雕框裡一排渦捲雕花，頂上一條亮金頂飾、中間一朵捲紋、兩邊各一朵小的），兩頭金色扶手（浮雕框、頂上一條亮金捲邊、正面一朵小捲紋）；絨布只剩三塊坐墊、兩顆抱枕和椅背中間一塊；閃光三顆（第九版：放在三朵捲紋上）
        const vel = f.colors[c].sw, vl = sh(vel, .14), vh = sh(vel, .26), vd = sh(vel, -.2), zS = 7.6, zA = 14, zB = 19;
        [[.14, .16], [W - .38, .16], [.14, H - .38], [W - .38, H - .38]].forEach(([u, v]) => paw(u, v, .24, 2.4));
        const base = GB(.08, .1, W - .08, H - .08, 2.4, zS); carve(base, AUF, { motif: 'none' });
        [[.62, 1.54], [1.54, 2.46], [2.46, W - .62]].forEach(([u0, u1]) => { const sc = B(u0 + .02, .66, u1 - .02, H - .12, zS, zS + 2.4, sh(vel, .06), { grain: false }); T(sc, u0 + .06, .7, u1 - .06, .84, vl); D(sc, '+v', u0 + .02, u1 - .02, zS, zS + .6, vd); T(sc, u1 - .06, .66, u1 - .02, H - .12, vd); });
        const bk = GB(.1, .1, W - .1, .4, zS, zB); carve(bk, AUF); B(.1, .4, W - .1, .62, zS, zS + 2.4, AU.k, { grain: false });
        const pn = B(1.3, .4, W - 1.3, .46, zS + 4, zB - 3.4, vel, { grain: false }); D(pn, '+v', 1.3, W - 1.3, zB - 4.4, zB - 3.4, vh); D(pn, '+v', 1.3, W - 1.3, zS + 4, zS + 5, vd);   // 椅背中間一塊絨布
        const tp = GB(W / 2 - .9, .14, W / 2 + .9, .36, zB, zB + 2, AU.l); D(tp, '+v', W / 2 - .9, W / 2 + .9, zB, zB + .6, AU.k);
        crestFN(W / 2, .25, zB + 2, 1, CREST, [W / 2 - .9, .14, W / 2 + .9, .36]); crestFN(.7, .25, zB, 1, CREST_S, [.1, .1, 1.1, .4]); crestFN(W - .7, .25, zB, 1, CREST_S, [W - 1.1, .1, W - .1, .4]);   // 頂飾：中間一朵大捲紋、兩邊各一朵小的
        [[.06, .62], [W - .62, W - .06]].forEach(([u0, u1]) => { const ar = GB(u0, .12, u1, H - .1, zS, zA); carve(ar, AUF, { motif: 'none' });
          const rl = GB(u0 - .04, .1, u1 + .04, H - .06, zA, zA + 1.6, AU.l); D(rl, '+v', u0 - .04, u1 + .04, zA, zA + .6, AU.k);
          crestFN((u0 + u1) / 2, H - .06, zA - 2.6, 1, ['.YYY.', 'Y.L.Y', 'Y.YY.'], [u0, .12, u1, H - .06]); });   // 扶手正面一朵小捲紋
        [[.74, 1.14], [W - 1.14, W - .74]].forEach(([u0, u1]) => { const pl2 = B(u0, .66, u1, .9, zS + 2.4, zS + 5.8, vd, { grain: false }); T(pl2, u0, .66, u1, .9, vel); D(pl2, '+v', u0, u1, zS + 5.2, zS + 5.8, vel); D(pl2, '+v', (u0 + u1) / 2 - .05, (u0 + u1) / 2 + .05, zS + 3.6, zS + 4.4, AU.l); });
        sparkle([[W / 2, .25, zB + 2, 0, -4], [.7, .25, zB, 0, -4], [W - .7, .25, zB, 0, -4]]);   // 第九版：大件三顆，放在最高的捲紋上
        break;
      }
      case 'bf2': {   // 金條茶几（2×2）：第九版（審稿：桌面太高像餐桌、看不到金條）：四隻金色獅爪桌腳、一圈金色細桌框（中間空的），上面一片透明玻璃桌面（淡藍、邊上一條亮的反光），從上面看得到底下三層金條（兩根一層、一層橫一層直，每根外面一圈暗金、頂面中間一條亮金，兩根中間一條暗縫）；玻璃上一張藍色鈔票當杯墊、上面一杯咖啡；閃光兩顆
        const gd = AU.d, gl = AU.l, gk = AU.k, gkk = AU.kk, zt = 8.4;
        for (let L2 = 0; L2 < 3; L2++) { const z0 = L2 * 2.4, alongU = L2 % 2 === 0;
          alongU ? B(.48, .94, 1.52, 1.02, z0, z0 + 2.3, gkk, { grain: false }) : B(.94, .48, 1.02, 1.52, z0, z0 + 2.3, gkk, { grain: false });   // 兩根金條中間的暗縫
          for (let i = 0; i < 2; i++) { const g0 = .48 + i * .54, [u0, v0, u1, v1] = alongU ? [.48, g0, 1.52, g0 + .46] : [g0, .48, g0 + .46, 1.52];
            const br = GB(u0, v0, u1, v1, z0, z0 + 2.3); T(br, u0, v0, u1, v1, gkk); T(br, u0 + .06, v0 + .06, u1 - .06, v1 - .06, gk); alongU ? T(br, u0 + .2, v0 + .14, u1 - .2, v1 - .14, gl) : T(br, u0 + .14, v0 + .2, u1 - .14, v1 - .2, gl);
            ['+v', '+u'].forEach(fc => { const [a0, a1] = fc === '+v' ? [u0, u1] : [v0, v1]; D(br, fc, a0, a1, z0, z0 + .6, gkk); D(br, fc, a0, a0 + .08, z0, z0 + 2.3, gkk); D(br, fc, a0 + .08, a1, z0 + 1.7, z0 + 2.3, gl); }); } }
        [[.06, .06], [W - .24, .06], [.06, H - .24], [W - .24, H - .24]].forEach(([u, v]) => paw(u, v, .18, zt - 1));
        [[.04, .04, W - .04, .16], [.04, H - .16, W - .04, H - .04], [.04, .16, .16, H - .16], [W - .16, .16, W - .04, H - .16]].forEach(([u0, v0, u1, v1]) => { const fr = GB(u0, v0, u1, v1, zt - 1, zt); T(fr, u0, v0, u1, v1, gl); });   // 一圈金色細桌框，中間空的
        const gs = B(.02, .02, W - .02, H - .02, zt, zt + .8, '#cfe6ee', { grain: false, glass: true, frost: .22, topPanel: true }); T(gs, .1, .1, .5, .16, '#ffffff'); T(gs, .1, .16, .16, .5, '#ffffff');   // 玻璃桌面（topPanel：一定最後畫，底下的金條透上來）
        const bill = B(1.05, .42, 1.65, .74, zt + .8, zt + .9, '#8fb4d8', { grain: false, topPanel: true }); T(bill, 1.05, .42, 1.65, .5, '#6e96c0'); T(bill, 1.42, .52, 1.58, .66, '#c8dcec');
        const cp = B(1.22, .48, 1.42, .68, zt + .9, zt + 2.8, '#fbf9f4', { grain: false, topPanel: true }); T(cp, 1.25, .51, 1.39, .65, '#6e4a30');
        sparkle([[.15, H - .04, zt - 1], [W - .04, .15, zt - 1]]);
        break;
      }
      case 'bf5': {   // 金招財貓（1×1）：紅絨坐墊（金邊）上坐一尊大金招財貓——圓頭、紅色耳朵裡、瞇瞇眼、紅臉頰、粉鼻子、金鬍鬚；紅項圈掛一顆金鈴鐺；右手（畫面右邊）抱一枚寫了字的金小判；左手（畫面左邊）舉起來一直招（動畫：照魚缸、櫻花那套，'mask' 那一次把手揮的範圍塗綠色，動起來的那一層只畫在綠色那幾顆上）；第八版：坐墊下加一塊金色雕花底座，閃光兩顆（都不在揮手的範圍裡）
        const pd = GB(.08, .08, .92, .92, 0, 1.6); carve(pd, AUF, { motif: 'none' });
        const cushion = B(.12, .12, .88, .88, 1.6, 3.6, '#7a2232', { grain: false }); T(cushion, .12, .12, .88, .2, '#94384a'); D(cushion, '+v', .12, .88, 1.6, 2.2, '#561622'); ['+v', '+u'].forEach(fc => D(cushion, fc, .12, .88, 3, 3.6, AU.d));
        FN(.5, .5, 3.6, 26, (x, a, b2) => bufO(x, a, b2, put => catBody(put), '#5e3c10'));
        parts.push({ t: 'fn', u0: .52, v0: .52, u1: .53, v1: .53, z0: 3.6, z1: 29, u: .53, v: .53, z: 3.6, draw: (x, a, b2, n2, P) => {   // 舉起來的那隻手：'mask' 時塗綠色（會動的範圍）、動畫的底圖不畫、其他時候畫舉直的樣子；位置跟身體同一個點
          const q = P(.5, .5, 3.6).map(Math.round); if (TANK_MODE === 'mask') { x.fillStyle = '#00ff00'; x.fillRect(q[0] - 12, q[1] - 25, 13, 18); return; } if (TANK_MODE === 'empty') return;
          bufO(x, q[0], q[1], put => catPaw(put, 0), '#5e3c10'); } });
        sparkle([[.5, .5, 3.6, 6, -22], [.9, .9, 1.6]]);
        break;
      }
      case 'bf6': {   // 金葉盆栽（1×1）：第八版：金色圓盆（左上亮右下暗、盆緣一圈亮金、盆身一圈浮雕框），一根深褐樹幹，頂上一團葉子，一半以上是金箔葉（亮金、暗金兩階、兩顆兩顆一片），其他深綠；閃光兩顆
        const pt = GB(.26, .26, .74, .74, 0, 5); T(pt, .26, .26, .74, .34, AU.l); D(pt, '+v', .26, .74, 0, .7, AU.k); carve(pt, AUF, { motif: 'none' });
        const rim = GB(.22, .22, .78, .78, 5, 5.8, AU.l); T(rim, .28, .28, .72, .72, '#5e3c22');
        B(.46, .46, .54, .54, 5.8, 12.6, '#6e4528'); B(.5, .48, .54, .52, 5.8, 12.6, '#5a3820');
        FN(.5, .5, 11.6, 16, (x, a, b2) => bufO(x, a, b2, put => { const cl = [[0, -6, 6], [-4, -4, 4], [4, -4, 4], [-2, -10, 3.6], [3, -10, 3.4]];
          for (let dy = -15; dy <= 1; dy++) for (let dx = -10; dx <= 10; dx++) { const m = Math.min(...cl.map(([cx, cy, r]) => Math.hypot(dx - cx, (dy - cy) * 1.1) / r)); if (m > 1) continue; const lt = dx + dy + 6, gold = hash((dx + 20) >> 1, (dy + 40) >> 1) > .4;   /* 第八版：金葉一半以上，兩顆兩顆一片 */
            put(dx, dy, gold ? (lt < -4 ? AU.h : lt < 2 ? AU.l : lt < 8 ? AU.d : AU.k) : m > .78 && lt > 0 ? '#1f4a2a' : lt < -5 ? '#4f7a46' : '#2f5e36'); } }, '#1a3020'));
        sparkle([[.5, .5, 11.6, -4, -14], [.3, .74, 3]]);
        break;
      }
      case 'bf7': {   // 塞爆的保險箱（1×1，四個方向，正面朝 +v）：第八版：整個亮金大保險箱（四隻金色獅爪短腳、頂面亮一階、兩側浮雕框、正面上緣一塊暗金銘牌），門往左打開九十度立著（門裡面那面朝 +u：一圈銀色螺栓、一個銀色轉盤密碼鎖、一根亮金把手）；箱子裡面是暗的，兩層：下層一疊金條、上層一堆金幣，還多到從門口掉出來幾枚在地上；閃光兩顆
        const ir = AU.d, il = AU.l, ik = '#141418', gd = AU.d, gl = AU.l;
        [[.12, .12], [.78, .12], [.12, .48], [.78, .48]].forEach(([u, v]) => paw(u, v, .1, 1));
        const bd = GB(.08, .08, .92, .6, 1, 17, ir); T(bd, .08, .08, .92, .16, AU.h); D(bd, '+v', .08, .92, 16.2, 17, il); carve(bd, ['+u', '-u', '-v'], { motif: 'none' });
        D(bd, '+v', .14, .86, 2, 14.6, AU.kk); D(bd, '+v', .18, .82, 2.4, 14.2, '#1f2226'); D(bd, '+v', .18, .82, 8, 8.8, '#5e646a'); D(bd, '+v', .36, .64, 15, 16, AU.kk);
        [[.22, .44], [.46, .68], [.3, .58]].forEach(([a0, a1], i) => { const z0 = i < 2 ? 2.4 : 4.4; D(bd, '+v', a0, a1, z0, z0 + 1.6, gd); D(bd, '+v', a0, a1, z0 + 1.2, z0 + 2, gl); });
        for (let i = 0; i < 9; i++) { const a0 = .2 + (i % 5) * .12, z0 = 8.8 + Math.floor(i / 5) * 1.6 + (i % 2) * .4; D(bd, '+v', a0, a0 + .1, z0, z0 + 1.2, i % 3 ? gd : gl); }
        const dr = GB(.06, .6, .16, 1.0, 1.4, 16.6, ir); D(dr, '+u', .62, .98, 1.4, 16.6, il); D(dr, '+u', .66, .94, 2.4, 15.6, ir);
        [3.4, 8.8, 14.2].forEach(z => [.7, .9].forEach(v => D(dr, '+u', v, v + .04, z, z + .8, '#c3c8c9')));
        D(dr, '+u', .74, .86, 7.6, 10.4, '#c3c8c9'); D(dr, '+u', .78, .82, 8.4, 9.6, ik); D(dr, '+u', .76, .84, 11.4, 12.2, AU.h);
        FN(.5, .82, 0, 3, (x, a, b2) => bufO(x, a, b2, put => [[-4, 0], [-2, 0], [0, 0], [-1, -1], [2, 0], [3, -1], [1, 1], [-3, 1]].forEach(([i, j], n) => { put(i, j, n % 2 ? AU.d : AU.l); put(i + 1, j, AU.k); }), '#5e3c10'));
        { let gP = null; parts.push({ t: 'fn', u0: .86, v0: .58, u1: .9, v1: .62, z0: 1, z1: 17, u: .9, v: .62, z: 1, draw: (x, a, b2, n2, P) => { gP = P; },   // 第二輪審稿：晚上門口透出金光（箱子裡那一面整片暖金、門縫一條亮線）
          glow: x => { if (!gP) return; x.save(); x.globalCompositeOperation = 'lighter'; clipPts(x, [gP(.18, .6, 2.4), gP(.82, .6, 2.4), gP(.82, .6, 14.2), gP(.18, .6, 14.2)]); const [ga, gb] = gP(.5, .6, 6); const gr = x.createRadialGradient(ga, gb, 0, ga, gb, 14); gr.addColorStop(0, 'rgba(255,214,120,.38)'); gr.addColorStop(1, 'rgba(255,214,120,.04)'); x.fillStyle = gr; x.fillRect(ga - 16, gb - 16, 32, 32); x.restore();
            for (let z = 2; z < 15; z += 1) { const q = gP(.165, .6, z).map(Math.round); x.fillStyle = 'rgba(255,226,150,.5)'; x.fillRect(q[0], q[1], 1, 1); }
            } }); }
        sparkle([[.1, .6, 17], [.5, .82, 0, 2, -1]]);
        break;
      }
      case 'bf8': {   // 金紋地毯（3×2，地板層；第八版金色為主；第九版審稿：金紋太滿）：外圈一條款式色絨布細邊（酒紅／墨綠），往內一圈寬的金色花邊（一串亮金小珠、兩條暗金細線），中間露出款式色的絨布底，正中一個大金色菱形團花；一顆一顆反推回地毯座標畫；晚上金色那幾顆留一層反光
        const vel = f.colors[c].sw, vl = sh(vel, .1), vd = sh(vel, -.18), gpx = [];
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 0, z1: .6, u: W / 2, v: H / 2, z: 0, draw: (x, a, b2, n2, P) => { gpx.length = 0;
          const O = P(0, 0, .6), Eu = P(1, 0, .6), Ev = P(0, 1, .6), au = Eu[0] - O[0], bu = Eu[1] - O[1], av = Ev[0] - O[0], bv = Ev[1] - O[1], det = au * bv - av * bu;
          const cs = [P(0, 0, .6), P(W, 0, .6), P(0, H, .6), P(W, H, .6)], x0 = Math.floor(Math.min(...cs.map(q => q[0]))), x1 = Math.ceil(Math.max(...cs.map(q => q[0]))), y0 = Math.floor(Math.min(...cs.map(q => q[1]))), y1 = Math.ceil(Math.max(...cs.map(q => q[1])));
          for (let sy = y0; sy <= y1; sy++) for (let sx = x0; sx <= x1; sx++) { const dx = sx + .5 - O[0], dy = sy + .5 - O[1], u = (dx * bv - dy * av) / det, v = (au * dy - bu * dx) / det;
            if (u < 0 || v < 0 || u > W || v > H) continue; const ed = Math.min(u, v, W - u, H - v), lt = u + v < 1.6 ? 1 : u + v > 3.4 ? -1 : 0; let col, g = 0;
            if (ed < .04) col = vd; else if (ed < .12) col = vel;
            else if (ed < .36) { const p = (Math.min(v, H - v) <= Math.min(u, W - u) ? u : v) * 6, bead = Math.hypot(p - Math.round(p), (ed - .24) * 6) < .3; g = 1; col = ed < .16 || ed >= .32 ? AU.k : bead ? (lt > 0 ? AU.h : AU.l) : AU.d; }
            else { const cu = Math.abs(u - W / 2), cv = Math.abs(v - H / 2), m = cu / 1 + cv / .62;
              if (m < 1) { g = 1; col = m < .22 ? AU.h : m >= .56 && m < .7 ? vel : m >= .84 ? AU.k : lt > 0 ? AU.l : AU.d; }
              else col = lt > 0 ? vl : lt < 0 ? vd : vel; }
            if (g) gpx.push([sx, sy]); x.fillStyle = col; x.fillRect(sx, sy, 1, 1); } },
          glow: x => { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,207,106,.22)'; gpx.forEach(([sx, sy]) => x.fillRect(sx, sy, 1, 1)); x.restore(); } });
        sparkle([[W / 2, H / 2, .6], [.24, H - .24, .6]]);
        break;
      }
      case 'bf9': {   // 金馬桶（靠牆、正面朝 +v；跟白瓷馬桶 bath2 同一個形狀）：整個純金，水箱正面一枚亮金錢紋、兩側浮雕框；蓋子掀開靠在水箱前面（金色圓蓋、一圈暗金邊），座圈是白色的、裡面一點淺藍的水；第九版：閃光兩顆
        const gd = AU.d, gl = AU.l, gk = AU.k;
        B(.3, .1, .7, .36, 0, 5, gk, { grain: false });
        const tk = GB(.2, .06, .8, .36, 5, 13.4); const tl = GB(.17, .04, .83, .38, 13.4, 14.6, gl); T(tl, .17, .04, .83, .09, gk); D(tk, '+v', .25, .37, 11.4, 12.2, AU.h); D(tk, '+v', .42, .58, 7.6, 10.4, gl); D(tk, '+v', .47, .53, 8.4, 9.6, gk); carve(tk, ['+u', '-u'], { motif: 'none' });
        parts.push({ t: 'fn', u0: .18, v0: .3, u1: .82, v1: .97, z0: 0, z1: 10, u: .5, v: .64, z: 0, hit: hitR(.18, .3, .82, .97, 10), draw: (x, a, b2, n2, P) => outP(x, P, [.18, .3, .82, .97, 0, 10], '#5e3c10', (g, Q) => {
          ext(g, Q, .5, .64, .17, .19, 0, 4.4, gk, { taper: f => .9 + .1 * f });
          ext(g, Q, .5, .64, .3, .31, 4.4, 9.2, gd, { taper: f => .62 + .38 * Math.sqrt(f), top: gl, dk: -.22 });
          const sr = (pts, lite, dark) => { const xs = pts.map(p => p[0]), mn = Math.min(...xs), w = Math.max(...xs) - mn; poly(g, pts, lite); g.save(); g.beginPath(); g.rect(mn + w * .58, -9999, 99999, 99999); g.clip(); poly(g, pts, dark); g.restore(); g.save(); g.beginPath(); g.rect(mn + w * .1, -9999, Math.max(1, w * .12), 99999); g.clip(); poly(g, pts, '#ffffff'); g.restore(); };
          sr(ring(Q, .5, .64, .3, .31, 9.4), '#f6f3ec', '#d8d2c6'); const hole = ring(Q, .5, .66, .19, .2, 9.4); poly(g, hole, '#b8c8cc'); g.save(); clipPts(g, hole); poly(g, ring(Q, .5, .7, .19, .19, 7.6), '#8cc4d4'); poly(g, ring(Q, .46, .72, .07, .05, 7.6), '#b8e0ea'); g.restore(); }) });
        parts.push({ t: 'fn', u0: .22, v0: .36, u1: .78, v1: .42, z0: 10, z1: 22, u: .5, v: .39, z: 15.6, draw: (x, a, b2, n2, P) => wallDisc(x, P, .5, .39, 15.6, 6.4, 6.4, (ex, ez, e, front) => e > .8 ? '#5e3c10' : !front ? gk : e > .5 ? (ex - ez < -.3 ? AU.h : ex - ez > .5 ? gk : gd) : gl) });
        sparkle([[.5, .39, 21.4], [.2, .38, 14.6]]);
        break;
      }
      case 'bf10': {   // 金枝吊燈（2×2，掛天花板，跟水晶吊燈同一個掛法）：天花板垂下一條兩顆寬的金鍊到金頂蓋、一根金色中柱（下面一顆金球）；第八版（更多金枝、更大）：下層八根金色彎枝（先往下彎、再往外往上翹，下緣一圈暗金），每根尾端一個金燈杯、一根白蠟燭、一顆亮黃燭火（晚上亮）；中間八根短的捲枝、上層六根往上捲的小枝，尾端各一顆亮金小球；沒有水晶（跟水晶吊燈 lamp8 分開）；正下方一大圈暖光照到茶几和沙發；閃光三顆
        const gd = AU.d, gl = AU.l, gk = AU.k, cu = 1, cv = 1, flames = []; let lP = null;
        parts.push({ t: 'fn', u0: .1, v0: .1, u1: 1.9, v1: 1.9, z0: 26, z1: 44, u: cu, v: cv, z: 30, hit: hitR(.1, .1, 1.9, 1.9, 44), draw: (x, a, b2, n2, P) => { lP = P; flames.length = 0;
          const r2 = p => p.map(Math.round), top = r2(P(cu, cv, 44)), cap = r2(P(cu, cv, 39.6)), zc = 33, R0 = .9;
          for (let y = top[1]; y < cap[1]; y++) { x.fillStyle = (y - top[1]) % 2 ? gd : gk; x.fillRect(top[0], y, 1, 1); x.fillStyle = (y - top[1]) % 2 ? gk : gl; x.fillRect(top[0] + 1, y, 1, 1); }
          x.fillStyle = gd; x.fillRect(cap[0] - 3, cap[1], 7, 2); x.fillStyle = gl; x.fillRect(cap[0] - 3, cap[1], 3, 1); x.fillStyle = gk; x.fillRect(cap[0] - 3, cap[1] + 2, 7, 1);
          const arm = (th, R, zA, rise, sag) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, r = R * t, z = zA - Math.sin(t * Math.PI) * sag + t * rise; pts.push(r2(P(cu + Math.cos(th) * r, cv + Math.sin(th) * r, z))); }
            for (let i = 1; i < pts.length; i++) line(x, pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, gk); for (let i = 1; i < pts.length; i++) line(x, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], gd); return pts[pts.length - 1]; };
          const ball = e => { x.fillStyle = gk; x.fillRect(e[0] - 1, e[1] - 1, 2, 2); x.fillStyle = gl; x.fillRect(e[0] - 1, e[1] - 2, 2, 2); x.fillStyle = AU.h; x.fillRect(e[0] - 1, e[1] - 2, 1, 1); };
          const branch = th => { arm(th, R0, zc, 1.2, 2.6);
            const e = r2(P(cu + Math.cos(th) * R0, cv + Math.sin(th) * R0, zc + 1.2)); x.fillStyle = gk; x.fillRect(e[0] - 2, e[1], 4, 1); x.fillStyle = gd; x.fillRect(e[0] - 2, e[1] - 1, 4, 1); x.fillStyle = gl; x.fillRect(e[0] - 2, e[1] - 1, 1, 1);
            x.fillStyle = '#f6efe0'; x.fillRect(e[0] - 1, e[1] - 4, 2, 3); x.fillStyle = '#ffffff'; x.fillRect(e[0] - 1, e[1] - 4, 1, 3);
            x.fillStyle = n2 ? '#fff4c0' : '#f2c94c'; x.fillRect(e[0] - 1, e[1] - 7, 2, 3); x.fillStyle = n2 ? '#ffffff' : '#ffe680'; x.fillRect(e[0] - 1, e[1] - 7, 1, 1); flames.push([e[0], e[1] - 6]); };
          const curl = th => ball(arm(th, .52, zc + .4, 3.4, 1.6)), sprig = th => ball(arm(th, .36, zc + 4.2, 3, -.8));
          const ths = [...Array(8).keys()].map(k2 => (k2 + .5) / 8 * Math.PI * 2), mid = [...Array(8).keys()].map(k2 => k2 / 8 * Math.PI * 2), up = [...Array(6).keys()].map(k2 => (k2 + .25) / 6 * Math.PI * 2);
          const back = th => Math.sin(th) < 0;
          ths.filter(back).forEach(branch); mid.filter(back).forEach(curl); up.filter(back).forEach(sprig);
          const st = r2(P(cu, cv, zc + .8)), sb = r2(P(cu, cv, 29)); for (let y = cap[1] + 3; y <= sb[1]; y++) { x.fillStyle = y === st[1] ? gl : gd; x.fillRect(st[0], y, 1, 1); x.fillStyle = gk; x.fillRect(st[0] + 1, y, 1, 1); }
          x.fillStyle = gd; x.fillRect(sb[0] - 2, sb[1], 4, 3); x.fillStyle = gl; x.fillRect(sb[0] - 2, sb[1], 2, 1); x.fillStyle = gk; x.fillRect(sb[0] - 1, sb[1] + 3, 2, 1);
          up.filter(th => !back(th)).forEach(sprig); mid.filter(th => !back(th)).forEach(curl); ths.filter(th => !back(th)).forEach(branch); },
          glow: x => { flames.forEach(([bx, by]) => { x.save(); x.globalCompositeOperation = 'lighter'; const g2 = x.createRadialGradient(bx + .5, by + .5, 0, bx + .5, by + .5, 5); g2.addColorStop(0, 'rgba(255,220,140,.42)'); g2.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = g2; x.fillRect(bx - 5, by - 5, 11, 11); x.restore(); x.fillStyle = '#fff6d0'; x.fillRect(bx, by, 1, 1); });
            if (!lP) return; const [ga, gb] = lP(cu, cv, 9); x.save(); x.globalCompositeOperation = 'lighter'; x.translate(ga, gb); x.scale(1, .55); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,206,120,.46)'); gr.addColorStop(.5, 'rgba(255,206,120,.2)'); gr.addColorStop(1, 'rgba(255,206,120,0)'); x.fillStyle = gr; x.fillRect(-64, -64, 128, 128); x.restore(); } });
        L(cu, cv, 33, 'chand'); L(cu, cv, 30, 'warm');
        sparkle([[cu, cv, 39.6, -3, 0], [cu + .36 * Math.cos(Math.PI * .58), cv + .36 * Math.sin(Math.PI * .58), 40], [cu, cv, 29, 0, 3]]);
        break;
      }
      // ---- 暴富系列補成整套（2026-12-17）：餐桌椅、書桌椅、床、床頭櫃；第八版（使用者：「西式全金暴發戶」「純金加劇」）：框、腳、椅背、床頭都是整塊亮金加浮雕，絨布只當坐墊、靠墊，大理石只當檯面 ----
      case 'bf11': case 'bf12': {   // 純金餐桌椅（4×3，直放橫放，跟北歐餐桌椅同一套擺法）／純金大班桌椅（3×2，四個方向，書桌靠牆在 -v、椅子在前面朝桌子，跟北歐書桌椅同一套擺法）
        const vel = f.colors[c].sw, vl = sh(vel, .16), vd = sh(vel, -.2), mb = '#f0ece6', vein = '#c9c4bc';
        const crest = (u, v, z, fp) => crestFN(u, v, z, 1, CREST_S, fp);   // 椅背頂的捲紋：椅背窄，用寬 9 的小款（第七版），加描邊跟椅背一樣寬
        // 純金高背椅：四隻金色獅爪細腳、金色座框、款式色絨布坐墊；金色高椅背（外框一圈兩顆寬的浮雕），正中一塊絨布軟包（正面背面都有）；老闆椅多兩邊金扶手
        const bfChair = (u, v, face, zB = 21, arms = false) => { const st0 = parts.length;
          const CH = { dk: -.3 };   // 第九版：椅子的金暗面比桌子暗一階，前後才分得開
          [[.12, .12], [.76, .12], [.12, .76], [.76, .76]].forEach(([a, b]) => paw(u + a, v + b, .12, 6, CH));
          GB(u + .1, v + .1, u + .9, v + .9, 6, 7.2, AU.d, CH);
          const cs = B(u + .14, v + .14, u + .86, v + .86, 7.2, 8.6, vel, { grain: false }); T(cs, u + .2, v + .2, u + .8, v + .8, vl); D(cs, '+v', u + .14, u + .86, 7.2, 7.8, vd);
          const ax = face === '+v' || face === '-v', bk = { '+v': v + .08, '-v': v + .78, '+u': u + .08, '-u': u + .78 }[face], lo = ax ? u : v;
          const bb = ax ? GB(lo + .1, bk, lo + .9, bk + .14, 7.2, zB, AU.d, CH) : GB(bk, lo + .1, bk + .14, lo + .9, 7.2, zB, AU.d, CH); carve(bb, AUF, { motif: 'none', ring: 2 });   // 第九版（審稿：前排椅背糊成一塊金板）：雕花只留外框一圈兩顆寬
          const pan = (q0, q1) => { const pn = ax ? B(lo + .3, q0, lo + .7, q1, 10.2, zB - 3, vel, { grain: false }) : B(q0, lo + .3, q1, lo + .7, 10.2, zB - 3, vel, { grain: false }); (ax ? ['+v', '-v'] : ['+u', '-u']).forEach(fc => { D(pn, fc, lo + .3, lo + .7, zB - 4, zB - 3, vl); D(pn, fc, lo + .3, lo + .7, 10.2, 11, vd); }); };
          pan(bk - .05, bk); pan(bk + .14, bk + .19);   // 椅背正中一塊絨布軟包（約一半），正面背面都有
          if (arms) [[lo + .02, lo + .14], [lo + .86, lo + .98]].forEach(([a0, a1]) => { const ar = ax ? GB(a0, v + .2, a1, v + .86, 7.2, 12.4, AU.d, CH) : GB(u + .2, a0, u + .86, a1, 7.2, 12.4, AU.d, CH); ax ? T(ar, a0, v + .2, a1, v + .86, AU.l) : T(ar, u + .2, a0, u + .86, a1, AU.l); });
          const [cu, cv] = ax ? [lo + .5, bk + .07] : [bk + .07, lo + .5]; crest(cu, cv, zB, [bb.u0, bb.v0, bb.u1, bb.v1]);
          gid++; parts.slice(st0).forEach(p => { p.grp = gid; }); };
        if (k === 'bf11') {   // 餐桌：四隻金色獅爪桌腳、一圈金色雕花桌裙（浮雕框），白大理石長桌面（淡灰紋、前緣亮邊、下緣一條金色桌緣）；桌子正中一座三叉金燭台（米白蠟燭，晚上亮）；四張純金高背椅
          const zt = 13.2;
          [[.6, 1.04], [W - .78, 1.04], [.6, H - 1.22], [W - .78, H - 1.22]].forEach(([u, v]) => paw(u, v, .16, zt - 7));
          const tp = GB(.5, .98, W - .5, H - .98, zt - 7, zt); carve(tp, AUF, { motif: 'none' }); T(tp, .58, 1.06, W - .58, H - 1.06, mb);   // 第九版：桌子跟椅子之間留一條縫   // 金色桌裙＋桌緣一整塊，桌面鋪一塊白大理石（分成兩塊的話，桌上的燭台會讓前後順序繞圈，大理石被桌裙蓋掉）
          [[.8, 1.0, 1.6, 1.05], [2.0, 1.5, 3.2, 1.55], [2.6, 1.08, 3.1, 1.13], [1.1, 1.8, 1.6, 1.85]].forEach(([u0, v0, u1, v1]) => T(tp, u0, v0, u1, v1, vein));
          onTop([.5, .98, W - .5, H - .98], zt, 8, W / 2, 1.5, (x, a, b2, n2, P) => { const [bx, by] = P(W / 2, 1.5, zt).map(Math.round), R = (px, py, w, h, cc) => { x.fillStyle = cc; x.fillRect(bx + px, by + py, w, h); };   // 三叉金燭台（一張小圖，整張桌面當腳印）
            R(-2, -1, 5, 1, AU.k); R(-2, -2, 5, 1, AU.d); R(-2, -2, 2, 1, AU.l); R(0, -5, 1, 3, AU.d); R(1, -5, 1, 3, AU.k); R(-3, -6, 7, 1, AU.d); R(-3, -6, 3, 1, AU.l);
            [-3, 0, 3].forEach(d => { R(d, -7, 1, 1, AU.d); R(d, -10, 1, 3, '#f6efe0'); R(d, -11, 1, 1, n2 ? '#fff4c0' : '#f2c94c'); }); });
          [-.23, 0, .23].forEach(du => L(W / 2 + du, 1.5, zt + 7.4, 'tiny'));
          bfChair(1, 0, '+v'); bfChair(2, 0, '+v'); bfChair(1, 2, '-v'); bfChair(2, 2, '-v');
          sparkle([[1.5, .15, 21, 0, -4], [2.5, .15, 21, 0, -4], [1.5, 2.85, 21, 0, -4]]);   // 第九版：大件三顆，放在椅背最高的捲紋上
        } else {   // 大班桌：整張金（兩邊雕花抽屜櫃、每格浮雕框和一顆金把手、底下金色獅爪腳、中間雕花擋板），金桌面中間鋪一塊白大理石；桌上一盞金色檯燈（米白燈罩，晚上亮）、一台計算機；前面一張純金老闆椅（絨布坐墊、金扶手）
          const zt = 13;
          [[.06, .96], [W - .96, W - .06]].forEach(([u0, u1]) => { [[u0 + .04, .12], [u1 - .2, .12], [u0 + .04, .66], [u1 - .2, .66]].forEach(([u, v]) => paw(u, v, .16, 1.4));
            const pd = GB(u0, .08, u1, .86, 1.4, zt - 1); [[1.4, 6.6], [6.6, zt - 1]].forEach(([z0, z1]) => carve(pd, '+v', { a0: u0, a1: u1, z0, z1, motif: 'none', knobs: [[(u0 + u1) / 2, (z0 + z1) / 2 + .5]] })); carve(pd, ['+u', '-u', '-v']); });
          const mp = GB(.96, .1, W - .96, .24, 4, zt - 1); carve(mp, ['+v', '-v']);
          const tp = GB(.02, .04, W - .02, .9, zt - 1, zt); D(tp, '+v', .02, W - .02, zt - .4, zt, AU.l); T(tp, .3, .16, W - .3, .8, AU.l); T(tp, .38, .24, W - .38, .72, mb); T(tp, .7, .4, 1.4, .44, vein);   // 第九版：桌子淺一點，跟老闆椅之間留一條縫
          onTop([.02, .04, W - .02, .9], zt, 8, .33, .33, (x, a, b2, n2, P) => { const [bx, by] = P(.33, .33, zt).map(Math.round), R = (px, py, w, h, cc) => { x.fillStyle = cc; x.fillRect(bx + px, by + py, w, h); };   // 金色檯燈、計算機（一張小圖，整張桌面當腳印）
            const cq = [P(W - .72, .4, zt + .7), P(W - .4, .4, zt + .7), P(W - .4, .76, zt + .7), P(W - .72, .76, zt + .7)]; poly(x, cq, '#3d3a38'); poly(x, [P(W - .68, .44, zt + .7), P(W - .44, .44, zt + .7), P(W - .44, .52, zt + .7), P(W - .68, .52, zt + .7)], '#a8b89a');
            [[.56, .6], [.64, .68]].forEach(([v0, v1]) => [W - .66, W - .56, W - .47].forEach(u0 => { const q = P(u0, (v0 + v1) / 2, zt + .7).map(Math.round); x.fillStyle = '#c3c8c9'; x.fillRect(q[0], q[1], 1, 1); }));
            R(-2, -1, 4, 1, AU.k); R(-2, -2, 4, 1, AU.d); R(-2, -2, 2, 1, AU.l); R(0, -7, 1, 5, AU.d); R(-3, -10, 6, 3, '#f6efe0'); R(-3, -10, 2, 3, '#fbf7ec'); R(-3, -8, 6, 1, AU.d); });
          L(.33, .33, zt + 5.6, 'warm');
          bfChair(1.0, 1.02, '-v', 22, true);
          sparkle([[1.5, 1.87, 22, 0, -4], [.06, .86, zt - 1], [W - .06, .86, zt - 1]]);   // 第九版：大件三顆（老闆椅的捲紋、兩邊抽屜櫃的上角）
        }
        break;
      }
      case 'bf13': {   // 純金雕花大床（3×4，四個方向，床頭朝 -v，跟北歐平台床一樣大）：四隻金色獅爪腳、金床框；白床墊、白被子、兩顆白枕頭；床尾一條款式色絨布床旗；金色雕花床尾板（浮雕框、一排渦捲，頂上一條亮金橫桿、兩端金球）；第八版：高高的圓拱床頭整片亮金（沿著拱一圈浮雕框、裡面一排排渦捲雕花），拱頂一朵捲紋（第九版：一倍大、兩個上角各一朵往外往下捲的小捲草），正中一塊絨布軟包；閃光三顆；睡著的朋友照一般的床畫（床面高 10.8）
        const vel = f.colors[c].sw, vl = sh(vel, .16), vd = sh(vel, -.22), wh = '#f6f3ec';
        [[.08, .28], [W - .32, .28], [.08, H - .3], [W - .32, H - .3]].forEach(([u, v]) => paw(u, v, .24, 2.2));
        const fr = GB(.06, .26, W - .06, H - .26, 2.2, 5); D(fr, '+v', .06, W - .06, 4.4, 5, AU.l);
        const mt = B(.12, .3, W - .12, H - .3, 5, 10, '#f3efe6', { grain: false }); D(mt, '+v', .12, W - .12, 5, 5.8, '#ddd7cb');
        const dv = B(.08, 1.4, W - .08, H - .3, 7, 10.6, wh, { grain: false }); T(dv, .08, 1.4, W - .08, 1.6, '#ffffff'); D(dv, '+v', .08, W - .08, 7, 8, '#ddd7cb');
        const rn = B(.06, H - 1.2, W - .06, H - .66, 7, 10.9, vel, { grain: false }); T(rn, .06, H - 1.2, W - .06, H - 1.1, AU.d); T(rn, .06, H - .76, W - .06, H - .66, AU.d); T(rn, .06, H - 1.1, W - .06, H - .98, vl); D(rn, '+v', .06, W - .06, 7, 8, vd); ['+u', '-u'].forEach(fc => D(rn, fc, H - 1.2, H - .66, 7, 10.9, vd));
        for (let i = 0; i < 2; i++) { const w = (W - .5) / 2, a = .3 + i * w; B(a, .42, a + w - .2, 1.15, 10, 12.4, wh, { grain: false }); B(a + .08, .5, a + w - .28, 1.07, 12.4, 13.4, '#ffffff', { grain: false }); }
        const fb = GB(.04, H - .26, W - .04, H - .06, 2.2, 11.2); carve(fb, AUF);
        GB(.0, H - .28, W, H - .04, 11.2, 12.2, AU.l); [[.0, .3], [W - .3, W]].forEach(([u0, u1]) => { const fi = GB(u0 + .04, H - .3, u1 - .04, H - .02, 12.2, 14); T(fi, u0 + .06, H - .28, u0 + .16, H - .2, AU.h); });
        crestFN(W / 2, H - .16, 12.2, 1, CREST, [.0, H - .28, W, H - .04]);
        const zh = 16, v0 = .04, v1 = .26, arch = u => { const t = (u - .02) / (W - .04); return zh + 13 * Math.sqrt(Math.max(0, 1 - ((t - .5) / .5) ** 2)); };
        GB(.02, v0, W - .02, v1, 2.2, zh);
        const Wp = Math.round((W - .04) * 12), pa0 = Math.round(Wp * .24), pa1 = Wp - 1 - pa0, pz0 = 6, pz1 = zh + 5, inPan = (ia, iz) => ia > pa0 && ia < pa1 && iz > pz0 && iz < pz1;   // 第九版：床頭正中一塊絨布軟包（約一半），外面一圈凸起的金框
        const hbM = (ia, iz) => { if (ia < 0 || ia >= Wp) return 0; const u = .02 + (ia + .5) / 12, top = Math.floor(arch(u)), tN = Math.min(Math.floor(arch(u - 1 / 12)), Math.floor(arch(u + 1 / 12))); if (iz < 3 || iz > top - 2) return 0;   // 床頭的雕花：一圈凸起的框沿著拱、軟包外一圈框，其他地方刻 S 形捲草（ia 從左一顆一顆、iz 是高度）
          if (ia === 2 || ia === Wp - 3) return 1; if (ia < 2 || ia > Wp - 3) return 0; if (iz === 3 || (iz <= top - 2 && iz >= Math.min(top, tN) - 2)) return 1;
          if (((ia === pa0 || ia === pa1) && iz >= pz0 && iz <= pz1) || ((iz === pz0 || iz === pz1) && ia >= pa0 && ia <= pa1)) return 1; if (inPan(ia, iz)) return 0;
          if (ia < 4 || ia > Wp - 5 || iz < 5 || iz > top - 4) return 0; const a = (ia - 4) % 8, b = (zh + 12 - iz) % 5; return b < 4 ? ({ K: 2, L: 3 })[AU_SC[b][a]] || 0 : 0; };
        let fronts = [];
        parts.push({ t: 'fn', u0: .02, v0, u1: W - .02, v1, z0: zh, z1: zh + 14, u: W / 2, v: (v0 + v1) / 2, z: zh, draw: (x, a3, b3, n2, P) => { const N = 40, ps = [], dep = pts => pts.reduce((m, q) => m + q[1], 0) / pts.length; fronts = [];   // 圓拱：照拱的高度一段一段畫（頂面看坡度決定亮暗、正面一條亮金沿著拱）
          const vis = P(W / 2, v1 + .3, zh)[1] > P(W / 2, v1, zh)[1], dir = P(W - .02, v1, zh)[0] > P(.02, v1, zh)[0], lit = (P(W - .02, v1, zh)[1] - P(.02, v1, zh)[1]) * (dir ? 1 : -1) > 0, fc = lit ? AU.d : sh(AU.d, -.16);
          for (let k2 = 0; k2 < N; k2++) { const ua = .02 + (W - .04) * k2 / N, ub = .02 + (W - .04) * (k2 + 1) / N, za = arch(ua), zc = arch(ub), sl = (zc - za) / (ub - ua);
            ps.push({ pts: [P(ua, v0, za), P(ub, v0, zc), P(ub, v1, zc), P(ua, v1, za)], col: sl > .6 ? AU.h : sl < -.6 ? AU.k : AU.l, d: dep([P(ua, (v0 + v1) / 2, 0), P(ub, (v0 + v1) / 2, 0)]) });
            const fp = [P(ua, v1, zh), P(ub, v1, zh), P(ub, v1, zc), P(ua, v1, za)]; ps.push({ pts: fp, col: fc, d: dep([P(ua, v1, 0), P(ub, v1, 0)]) + .01 }); if (vis) fronts.push(fp);
            ps.push({ pts: [P(ua, v1, za - 1), P(ub, v1, zc - 1), P(ub, v1, zc), P(ua, v1, za)], col: AU.l, d: dep([P(ua, v1, 0), P(ub, v1, 0)]) + .02 });
            ps.push({ pts: [P(ua, v0, zh), P(ua, v0, za), P(ub, v0, zc), P(ub, v0, zh)], col: AU.k, d: dep([P(ua, v0, 0), P(ub, v0, 0)]) - .01 }); }
          ps.sort((p1, p2) => p1.d - p2.d).forEach(q => poly(x, q.pts, q.col));
          if (!vis) return; const mk = (ia, iz) => hbM(dir ? ia : Wp - 1 - ia, iz);
          for (let ia = 0; ia < Wp; ia++) for (let iz = 3; iz < zh + 13; iz++) { const ra = dir ? ia : Wp - 1 - ia, q = P(.02 + (ra + .5) / 12, v1, iz + .5).map(Math.round);
            if (inPan(ra, iz)) { const t1 = ((ra + iz) % 4 + 4) % 4 === 0 && ((ra - iz) % 4 + 4) % 4 === 0; x.fillStyle = t1 ? vd : ra + (pz1 - iz) < pa0 + 6 ? vl : vel; x.fillRect(q[0], q[1], 1, 1); continue; }   // 軟包：拉扣一顆一顆、左上角亮一點
            auEmboss(x, q[0], q[1], (i, j) => mk(i, -j), ia, -iz, lit); } },
          glow: x => { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .34; fronts.forEach(fp => poly(x, fp, '#ffcf6a')); x.restore(); } });
        const zq = arch(.24) - 1.4;   // 第九版（審稿：兩邊捲得像一對牛角）：頂上的捲紋縮成一倍大，最高點只留正中間；兩個上角各貼一朵往外、往下捲的小捲草
        crestFN(W / 2, v1, zh + 13, 1, CREST, [.02, v0, W - .02, v1]); crestFN(.24, v1, zq, 1, ['.YYY', 'Y...', 'Y.L.', '.YY.'], [.02, v0, W - .02, v1]); crestFN(W - .24, v1, zq, 1, ['YYY.', '...Y', '.L.Y', '.YY.'], [.02, v0, W - .02, v1]);
        sparkle([[W / 2, v1, zh + 13, 0, -4], [.24, v1, zq, -1, -5], [W - .24, v1, zq, 1, -5]]);
        break;
      }
      case 'bf14': {   // 純金床頭櫃（1×1，四個方向，正面朝 +v；配純金雕花大床）：四隻金色獅爪短腳；整個金色雕花櫃身（正面兩格抽屜，各一圈浮雕框、一顆金把手；兩側浮雕框），白大理石檯面（灰紋、前緣亮邊），檯面上一個金色小鬧鐘；第九版：抽屜面是絨布；閃光兩顆
        const zt = 12.4;
        [[.12, .14], [.74, .14], [.12, .74], [.74, .74]].forEach(([u, v]) => paw(u, v, .12, 2.4));
        const bx = GB(.1, .12, .9, .9, 2.4, zt - 1.2); [[2.4, 6.6], [6.6, zt - 1.2]].forEach(([z0, z1]) => { D(bx, '+v', .24, .76, z0 + 1, z1 - 1, f.colors[c].sw); D(bx, '+v', .24, .76, z1 - 1.6, z1 - 1, sh(f.colors[c].sw, .14)); carve(bx, '+v', { a0: .1, a1: .9, z0, z1, motif: 'none', knobs: [[.5, (z0 + z1) / 2 + .5]] }); }); carve(bx, ['+u', '-u', '-v'], { motif: 'none' });   // 第九版：抽屜面是絨布，外面一圈金框
        const tp = B(.06, .08, .94, .94, zt - 1.2, zt, '#f0ece6', { grain: false }); D(tp, '+v', .06, .94, zt - .6, zt, '#ffffff'); D(tp, '+u', .08, .94, zt - 1.2, zt, '#dcd6cc');
        [[.2, .3, .62, .36], [.4, .58, .84, .64], [.18, .72, .4, .78]].forEach(([u0, v0, u1, v1]) => T(tp, u0, v0, u1, v1, '#b8b0a2'));
        // 檯面上一個金色小鬧鐘（第六版：跟豪華款大理石床頭櫃 store12 的檯燈分開）：頂上兩顆鈴（中間一根小鎚）、白鐘面、黑指針、兩隻小腳；腳印範圍跟檯面一樣大，前後順序才不會跟四隻腳打結（第五版的玻璃小物就是這樣被蓋掉）
        const CLK = ['GG.L.GG', '.gGGGg.', 'gWWkWWg', 'gWWkkWg', 'gWWWWWg', '.gGGGg.', 'k.....k'], CC = { g: AU.k, G: AU.d, W: '#fbf7ec', k: '#3a3330', L: AU.l };
        parts.push({ t: 'fn', u0: .06, v0: .08, u1: .94, v1: .94, z0: zt, z1: zt + 6, u: .5, v: .46, z: zt, draw: (x, a, b2) => bufO(x, Math.round(a), Math.round(b2), put => { CLK.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(i - 3, j - 6, CC[ch]); })); put(-3, -6, AU.h); }, AU.o) });
        sparkle([[.5, .46, zt, -3, -7], [.1, .9, zt - 1.2]]);
        break;
      }
      case 'ot15': {   // 救生員高腳監視椅（1×1，四個方向，正面朝 +v）：白漆木頭高腳椅，四根直腳、正面一道爬梯（三根橫桿，中間那根加寬當踏板）、兩邊和後面各一根斜撐；椅面 17、矮扶手、椅背上一條款式色（紅／藍）；椅背中間一根白桿撐一把小陽傘（八片，款式色跟白色一片一片交錯）；右邊（+u）掛一個救生圈（橘紅、四段白）。救生員 st3、st8 會走到正面那格爬上去坐（見 xiaodao-staff.js）
        // 第二版（自己看圖）：椅子太矮、陽傘壓在頭上 → 椅面 17 拉到 24（坐著的人腳底 17，見 xiaodao-staff.js 的 SEAT_Z）、陽傘 50～55；傘桿移到後右角，背對鏡頭時不會從頭中間穿過去
        // 第二輪審稿（2026-12-15）：陽傘再往上提 5 顆（55～60，頭和傘之間露一點天空）；踏板提到 19.6～20.4（坐著的人腳掌踩在上面，SEAT_Z 18）；右側面整面暗一階（dk）、椅面深一點；
        //   救生圈往外挪、往後挪，不被前腳和橫撐切碎（右邊那根上面的橫撐拿掉）；商店小圖外面描一圈暖灰（TH_INK）
        // 第三批（2026-12-15）：原木款（colors 的 frame）椅架換成原木色，椅面、頂面、傘桿跟著換
        const fr0 = f.colors[c].frame, wh = fr0 || '#f4f1ea', whd = fr0 ? sh(fr0, -.14) : '#dcd6cb', seatC = fr0 ? sh(fr0, -.2) : '#d9cfbd', topC = fr0 ? sh(fr0, .12) : '#fbf9f4', poleC = fr0 ? sh(fr0, -.06) : '#e6e1d6', SW = f.colors[c].sw, zs = 24, zA = 60, zE = 55, R0 = .56, zr = 14, Bw = (u0, v0, u1, v1, z0, z1, col) => B(u0, v0, u1, v1, z0, z1, col, { dk: -.32 });
        [[.12, .12], [.78, .12], [.12, .78], [.78, .78]].forEach(([u, v]) => { const lg = Bw(u, v, u + .1, v + .1, 0, zs - 1.2, wh); if (fr0) D(lg, '+v', u, u + .03, 0, zs - 1.2, sh(fr0, -.32)); });   // 四根腳（原木款：外側描一條暗一階的木色，第三批第二輪審稿）
        [4, 8, 12, 16].forEach(z => Bw(.22, .8, .78, .86, z, z + .7, wh)); const st = Bw(.18, .78, .82, .98, 19.6, 20.4, wh); T(st, .18, .92, .82, .98, whd);   // 正面爬梯、最上面一塊寬踏板（坐著的人腳踩這裡）
        Bw(.14, .22, .2, .78, 6, 6.7, whd); Bw(.8, .22, .86, .78, 6, 6.7, whd); Bw(.22, .14, .78, .2, 7, 7.7, whd); Bw(.14, .22, .2, .78, 15, 15.7, whd);   // 兩邊、後面的橫撐（右邊上面那根拿掉，讓出救生圈）
        const seat = Bw(.1, .1, .9, .9, zs - 1.2, zs, wh); T(seat, .14, .3, .86, .86, seatC);   // 椅面（坐的地方深一階暖灰，看得出是能坐的椅子）
        const back = Bw(.1, .1, .9, .2, zs, zs + 8, wh); D(back, '+v', .14, .86, zs + 4.4, zs + 6.4, SW); T(back, .1, .1, .9, .2, topC);   // 椅背、一條款式色
        [.1, .82].forEach(u => { Bw(u, .74, u + .08, .82, zs, zs + 3, wh); const ar = Bw(u, .2, u + .08, .84, zs + 3, zs + 3.8, wh); T(ar, u, .2, u + .08, .84, topC); });   // 矮扶手
        Bw(.84, .1, .9, .16, zs, zE + .4, poleC);   // 陽傘桿（夾在椅背後右角）
        for (let k2 = 0; k2 < 8; k2++) { const a0 = k2 / 8 * Math.PI * 2, a1 = (k2 + 1) / 8 * Math.PI * 2, cu = .5, cv = .46, p0 = [cu + Math.cos(a0) * R0, cv + Math.sin(a0) * R0, zE], p1 = [cu + Math.cos(a1) * R0, cv + Math.sin(a1) * R0, zE];   // 小陽傘（跟泳池大陽傘同一套，小一號）
          const lit = Math.sin((a0 + a1) / 2) > -.2 && Math.cos((a0 + a1) / 2) > -.6, col = k2 % 2 ? '#f6f3ec' : SW;
          FNP([p0, p1, [cu, cv, zA]], lit ? sh(col, .06) : sh(col, -.12), cu + Math.cos((a0 + a1) / 2) * .34, cv + Math.sin((a0 + a1) / 2) * .34, zE, 5);
          FNP([p0, p1, [p1[0], p1[1], zE - 1.4], [p0[0], p0[1], zE - 1.4]], sh(col, -.2), cu + Math.cos((a0 + a1) / 2) * R0, cv + Math.sin((a0 + a1) / 2) * R0, zE - 1.4, 1.4); }
        B(.47, .43, .53, .49, zA - .4, zA + 1, '#e6e1d6');   // 傘頂
        parts.push({ t: 'fn', u0: .98, v0: .14, u1: 1.04, v1: .74, z0: zr - 4, z1: zs, u: 1.01, v: .44, z: zr - 4, draw: (x, a, b2, n2, P) => {   // 救生圈：掛在右邊（+u）那一面外面一點、偏後（前腳擋不到），跟著那一面斜；一根白繩掛在椅面下面
          const r2 = p => p.map(Math.round), O = t => P(1.02, .44 + Math.cos(t) * .3, zr + Math.sin(t) * 3.8), I = t => P(1.02, .44 + Math.cos(t) * .16, zr + Math.sin(t) * 2);
          const h0 = r2(P(1.02, .44, zs - 1.2)), h1 = r2(P(1.02, .44, zr + 3.8)); for (let y = h0[1]; y <= h1[1]; y++) { x.fillStyle = '#efe9dc'; x.fillRect(h0[0], y, 1, 1); }
          for (let k2 = 0; k2 < 16; k2++) { const t0 = k2 / 16 * Math.PI * 2, t1 = (k2 + 1) / 16 * Math.PI * 2, white = k2 % 4 === 0, col = white ? '#f6f3ec' : '#e46a3c', up = Math.sin((t0 + t1) / 2) > 0;
            poly(x, [O(t0), O(t1), I(t1), I(t0)], up ? sh(col, .08) : sh(col, -.1)); } } });
        break;
      }
      // ---- 2026-12-15 成套家具第三批（set3）----
      case 'ot16': {   // 泳池毛巾架（1×1，四個方向，正面朝 +v）：柚木架（兩邊各一根直柱加一隻橫腳、上下兩根橫桿、最下面一層板條架）；上桿掛一條款式色直條紋浴巾（前後兩片垂下來）、下桿掛一條白浴巾；板條架上三捲捲好的浴巾（款式色、白、款式色），捲的那頭一圈深一圈淺
        const wd = '#b07848', wdl = sh(wd, .12), tw = f.colors[c].sw, wt = '#f6f3ec';
        // 第二版（審稿：像門框、下層看不出來）：上、下兩根橫桿夾在兩根直柱之間，浴巾掛在橫桿上往下垂；下層改成三條淺柚木條（條跟條之間、架子下面都留空），上面並排三個 3×3 小圓捲（一圈邊、中間一顆暗的捲心）
        [.1, .82].forEach(u => { B(u, .44, u + .08, .56, 0, 24, wd); B(u - .02, .26, u + .1, .74, 0, 1.2, wd); });   // 兩邊直柱、橫腳
        [23, 15].forEach(z => B(.18, .46, .82, .54, z - 1, z, wdl, { grain: false }));   // 上、下兩根橫桿
        [.37, .5, .63].forEach(v => B(.18, v - .035, .82, v + .035, 5, 5.7, '#d0a070', { grain: false }));   // 板條架：三條淺柚木條
        const towel = (z, a0, a1, len, col, stripe) => { const lit = sh(col, .1), dk = sh(col, -.14);
          const fr = B(a0, .54, a1, .58, z - len, z, col, { grain: false }); B(a0, .42, a1, .46, z - len + 1.2, z, dk, { grain: false }); B(a0, .44, a1, .56, z, z + .6, lit, { grain: false });
          if (stripe) for (let zz = z - len + 1.6; zz < z - .8; zz += 2.4) D(fr, '+v', a0, a1, zz, zz + 1, wt);   // 橫條紋（一顆白、一顆半款式色）
          D(fr, '+v', a0, a1, z - len, z - len + .6, dk); };   // 下緣一條織紋
        towel(23, .2, .5, 7, tw, true); towel(15, .52, .8, 4, wt, false);
        parts.push({ t: 'fn', u0: .2, v0: .34, u1: .8, v1: .66, z0: 5.7, z1: 9, u: .5, v: .5, z: 5.7, draw: (x, a, b2, n2, P) => {   // 三捲浴巾：從後面往前畫一條 3 顆高的捲身，前面那頭 3 × 3（一圈邊、中間一顆暗的捲心）
          [[.17, tw], [.5, '#efe6d2'], [.83, tw]].forEach(([u, col]) => {   /* 第三版（審稿）：捲跟捲之間空一顆、捲心再暗一階 */ const f0 = P(u, .68, 7.3).map(Math.round), b0 = P(u, .42, 7.3).map(Math.round), n = Math.max(Math.abs(f0[0] - b0[0]), Math.abs(f0[1] - b0[1]));
            for (let s = 0; s <= n; s++) { const qx = Math.round(b0[0] + (f0[0] - b0[0]) * s / n), qy = Math.round(b0[1] + (f0[1] - b0[1]) * s / n); x.fillStyle = sh(col, .08); x.fillRect(qx - 1, qy - 1, 3, 1); x.fillStyle = sh(col, -.1); x.fillRect(qx - 1, qy, 3, 2); }
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { x.fillStyle = dx === 0 && dy === 0 ? sh(col, -.56) : dx + dy < 0 ? sh(col, .1) : col; x.fillRect(f0[0] + dx, f0[1] + dy, 1, 1); } }); } });
        break;
      }
      case 'bt5': {   // 髒衣籃（1×1）：款式色的圓籃（藤編是一排排交錯的深淺編紋；灰麻布是布紋、上緣一圈收邊），右邊一個提把洞；上面堆滿衣服（白 T 恤、藍牛仔褲、米色毛巾），前面一隻紅白條紋襪子掛在籃緣外面
        // 第二版（審稿：像高紙袋、垃圾桶）：矮胖（約 10 寬 10 高，上口比底大一顆）；藤編是規則的交錯格紋（亮、本色每 2 顆換，橫排錯開），灰麻布只有一圈暗一階的縫線；
        //   衣服堆冒出籃口 3～4 顆的不規則小山：白 T 恤一團、牛仔褲一條 2 顆寬斜跨過籃緣垂到外面、米色毛巾一角垂下來；紅白條紋襪子從籃緣往外垂，最下面一顆腳跟的彎
        const bc = f.colors[c].sw, wick = c === 0, zt = 9;
        parts.push({ t: 'fn', u0: .14, v0: .14, u1: .86, v1: .86, z0: 0, z1: 13, u: .5, v: .5, z: 0, draw: (x, a, b2, n2, P) => {
          const rr = z => .3 + z / zt * .04;
          ext(x, P, .5, .5, .34, .34, 0, zt, bc, { sq: 2, top: sh(bc, -.3), taper: t => .88 + t * .12 });
          if (wick) for (let z = 0; z < zt; z++) { const cy = P(.5, .5, z)[1]; ring(P, .5, .5, rr(z) + .006, rr(z) + .006, z + .5, 2, 24).forEach((p, i) => { if (p[1] < cy || (i + Math.floor(z / 2)) % 2) return; x.fillStyle = sh(bc, .16); x.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 1); }); }
          else { const cy = P(.5, .5, 6)[1]; ring(P, .5, .5, rr(6) + .006, rr(6) + .006, 6, 2, 40).forEach(p => { if (p[1] < cy) return; x.fillStyle = sh(bc, -.12); x.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }); }   // 灰麻布：一圈縫線
          poly(x, ring(P, .5, .5, .35, .35, zt), sh(bc, wick ? .3 : .14)); poly(x, ring(P, .5, .5, .3, .3, zt), sh(bc, -.32));   // 籃緣（藤編款亮一階＋一顆一顆的編織邊，第三版審稿）、裡面暗
          if (wick) { const cy = P(.5, .5, zt)[1]; ring(P, .5, .5, .35, .35, zt, 2, 22).forEach((p, i) => { if (p[1] < cy - 1 || i % 2) return; x.fillStyle = sh(bc, .1); x.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }); }
          const ho = P(.84, .5, 7).map(Math.round); x.fillStyle = sh(bc, -.42); x.fillRect(ho[0] - 1, ho[1], 2, 1);   // 提把洞
          const tw = P(.22, .64, zt).map(Math.round); [[0, 3], [1, 2], [2, 2], [3, 1]].forEach(([dy, w], i) => { x.fillStyle = i ? '#d8c9a8' : '#e6dbc0'; x.fillRect(tw[0] - 1, tw[1] + dy, w, 1); });   // 毛巾一角垂下來
          ext(x, P, .42, .46, .2, .17, zt, zt + 3.4, '#f2efe8', { sq: 1.6, taper: t => 1 - t * .5 }); ext(x, P, .3, .58, .09, .08, zt, zt + 1.6, '#e8e3da', { sq: 1.6 });   // 白 T 恤一團、一隻袖子
          const j0 = P(.58, .3, zt + 2.6), j1 = P(.74, .8, zt + .4), j2 = P(.76, .84, zt - 3.4); [[j0, j1], [j1, j2]].forEach(([p0, p1]) => { const n = Math.ceil(Math.max(Math.abs(p1[0] - p0[0]), Math.abs(p1[1] - p0[1]))); for (let s = 0; s <= n; s++) { const qx = Math.round(p0[0] + (p1[0] - p0[0]) * s / n), qy = Math.round(p0[1] + (p1[1] - p0[1]) * s / n); x.fillStyle = '#4f6f9a'; x.fillRect(qx, qy, 2, 1); x.fillStyle = '#6d8bb4'; x.fillRect(qx, qy, 1, 1); } });   // 牛仔褲一條斜跨過籃緣垂到外面
          const t0 = P(.16, .56, zt).map(Math.round); [[0, -1, 4], [1, -2, 5], [2, -1, 3], [3, -1, 3], [4, -1, 3]].forEach(([dy, dx, w]) => { x.fillStyle = '#f2efe8'; x.fillRect(t0[0] + dx, t0[1] + dy, w, 1); x.fillStyle = '#d6d0c4'; x.fillRect(t0[0] + dx + w - 1, t0[1] + dy, 1, 1); });   // 第三版（審稿）：左邊籃緣掛一件白 T 恤（左邊一顆袖子、右邊一排暗）
          const s0 = P(.5, .84, zt).map(Math.round); for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#f6f3ec' : '#d8573e'; x.fillRect(s0[0], s0[1] + i, 2, 1); } x.fillStyle = '#d8573e'; x.fillRect(s0[0] - 2, s0[1] + 5, 3, 1); x.fillStyle = '#b8462f'; x.fillRect(s0[0] + 1, s0[1] + 5, 1, 1); } });   // 襪子：最下面一排往左彎（腳掌），彎的地方一顆深一階（腳跟）
        break;
      }
      // 豪華款補三件（第三批）：跟大理石長餐桌、總裁書桌同一套用色（大理石、金 #d4a83c、酒紅絨）
      case 'store13': {   // 大理石餐具邊櫃（3×1，貼牆，正面朝 +v，高 15.6）：四隻金色細腳；櫃身（白大理石款奶油色、黑大理石款深灰）三扇門（門板內縮一圈、金色把手），櫃身上下各一條金線；大理石檯面（灰紋、前緣亮邊）；檯面上左邊一個金果盤放三顆橘子，中間一對金燭台（晚上燭火亮），右邊一瓶紅酒
        const dark = c === 1, mb = f.colors[c].sw, vein = dark ? '#8e8e98' : '#aaa39a', body = dark ? '#4a4a52' : '#f3efe6', gd = '#d4a83c', gdd = '#a77f25', zb = 2.4, zt = 15.6;
        [[.1, .14], [W - .18, .14], [.1, H - .22], [W - .18, H - .22]].forEach(([u, v]) => B(u, v, u + .08, v + .08, 0, zb, gd));
        const b = B(.08, .1, W - .08, H - .12, zb, zt - 1, body, { grain: false }); D(b, '+v', .08, W - .08, zb, zb + 1, gd); D(b, '+v', .08, W - .08, zt - 2, zt - 1, gd);
        for (let i = 0; i < 3; i++) { const dw = (W - .28) / 3, a0 = .14 + i * dw, a1 = a0 + dw - .06, m = i === 0 ? a1 - .16 : i === 2 ? a0 + .1 : (a0 + a1) / 2 - .03;
          D(b, '+v', a0, a1, zb + 1, zt - 2, sh(body, dark ? .08 : -.06)); D(b, '+v', a0 + .08, a1 - .08, zb + 2, zt - 3, body); D(b, '+v', m, m + .06, 7.6, 9.4, gd); }
        const tp = B(.04, .06, W - .04, H - .08, zt - 1, zt, mb, { grain: false }); D(tp, '+v', .04, W - .04, zt - .4, zt, sh(mb, .12));
        [[.3, .3, .9, .36], [.8, .5, 1.6, .56], [1.5, .24, 2.2, .3], [2.1, .62, 2.8, .68], [.2, .7, .7, .76]].forEach(([u0, v0, u1, v1]) => T(tp, u0, v0, u1, v1, vein));
        parts.push({ t: 'fn', u0: .3, v0: .3, u1: .8, v1: .7, z0: zt, z1: zt + 3, u: .55, v: .5, z: zt, draw: (x, a, b2, n2, P) => {   // 金果盤（第二版審稿：扁扁的金色淺碗）、上面三顆 2×2 橘子，中間各留一顆縫
          ext(x, P, .55, .5, .22, .19, zt, zt + .8, gd, { sq: 2, top: gdd, taper: t => .75 + t * .25 });
          const o = P(.55, .5, zt + .8).map(Math.round); [-3, 0, 3].forEach(dx => { x.fillStyle = '#e88a2e'; x.fillRect(o[0] + dx - 1, o[1] - 2, 2, 2); x.fillStyle = '#f4a650'; x.fillRect(o[0] + dx - 1, o[1] - 2, 1, 1); }); } });
        const flames = [];   // 一對金燭台：頂上一顆暖黃火焰；晚上火焰外面一小圈光，照到旁邊的檯面（第二版審稿）
        [1.2, 1.8].forEach(u => { B(u - .07, .44, u + .07, .58, zt, zt + .6, gd); B(u - .025, .49, u + .025, .53, zt + .6, zt + 6, gd); B(u - .05, .47, u + .05, .55, zt + 6, zt + 6.5, gdd); B(u - .025, .49, u + .025, .53, zt + 6.5, zt + 8.5, '#f3ead6');
          parts.push({ t: 'fn', u0: u - .05, v0: .46, u1: u + .05, v1: .56, z0: zt + 8.5, z1: zt + 10.5, u, v: .51, z: zt + 8.5, draw: (x, a, b2, n2, P) => { const p = P(u, .51, zt + 8.5).map(Math.round), q = P(u, .51, zt).map(Math.round); if (n2) flames.push([p, q]); x.fillStyle = n2 ? '#ffe08a' : '#f0b44a'; x.fillRect(p[0], p[1] - 2, 1, 2); x.fillStyle = n2 ? '#fff4c8' : '#f6d77a'; x.fillRect(p[0], p[1] - 1, 1, 1); },
            glow: x => { const fl = flames.splice(0); fl.forEach(([p, q]) => { x.save(); x.globalCompositeOperation = 'lighter'; const g1 = x.createRadialGradient(p[0] + .5, p[1] - 1, 0, p[0] + .5, p[1] - 1, 7); g1.addColorStop(0, 'rgba(255,214,140,.55)'); g1.addColorStop(1, 'rgba(255,214,140,0)'); x.fillStyle = g1; x.fillRect(p[0] - 7, p[1] - 8, 15, 15);
              x.translate(q[0] + .5, q[1]); x.scale(1, .5); const g2 = x.createRadialGradient(0, 0, 0, 0, 0, 12); g2.addColorStop(0, 'rgba(255,206,130,.32)'); g2.addColorStop(1, 'rgba(255,206,130,0)'); x.fillStyle = g2; x.fillRect(-12, -12, 24, 24); x.restore(); }); } }); });
        const bt = B(2.5, .44, 2.62, .56, zt, zt + 5, '#3f5e3a', { grain: false }); D(bt, '+v', 2.5, 2.62, zt + 1.4, zt + 3.4, '#efe6d2'); B(2.54, .48, 2.58, .52, zt + 5, zt + 7, '#3f5e3a', { grain: false }); B(2.53, .47, 2.59, .53, zt + 7, zt + 8, '#8f2c38', { grain: false });   // 紅酒
        break;
      }
      case 'store14': {   // 玻璃酒櫃（2×1，貼牆，正面朝 +v，高 34）：款式色（胡桃木、黑漆）的櫃框、底座、頂冠（一條金線）；裡面酒紅絨背板；下層酒架一格一格躺著紅酒（看得到瓶底，深綠、深紅，中間一顆封蓋），中間一層隔板；上層站著酒瓶、高腳杯，一層玻璃板上面倒掛一排高腳杯；前面兩扇玻璃門（金框、金把手）；晚上櫃裡的燈亮
        const fr = f.colors[c].sw, gd = '#d4a83c', vel = '#8a4a52', zt = 34; let lP = null;   // 第二版（審稿）：酒紅絨背板比酒瓶淡一階
        B(.04, .06, W - .04, H - .08, 0, 2.4, fr); const cr = B(0, .02, W, H - .04, zt - 2, zt, fr); D(cr, '+v', 0, W, zt - 1.2, zt - .7, gd);
        B(.04, .06, .16, H - .08, 2.4, zt - 2, fr); B(W - .16, .06, W - .04, H - .08, 2.4, zt - 2, fr);
        B(.16, .06, W - .16, .18, 2.4, zt - 2, vel, { grain: false });   // 酒紅絨背板
        B(.16, .18, W - .16, .6, 2.4, 13, sh(fr, -.14), { grain: false }); const sf = B(.16, .18, W - .16, .7, 13, 13.8, fr); D(sf, '+v', .16, W - .16, 13, 13.4, gd);   // 酒架、中間隔板
        B(.16, .18, W - .16, .62, 23.4, 24, '#dfeef2', { glass: true });   // 上層玻璃板
        parts.push({ t: 'fn', u0: .16, v0: .18, u1: W - .16, v1: .64, z0: 2.4, z1: zt - 2, u: W / 2, v: .4, z: 2.4, draw: (x, a, b2, n2, P) => { lP = P;
          const dw = sh(fr, -.3), us = [], zs2 = [3.6, 6.2, 8.8, 11.4]; for (let u = .3; u < W - .25; u += .2) us.push(u);   // 躺著的紅酒（第二版審稿）：格子用暗木色細線分開、排整齊，瓶底是 2×2 的圓（深綠或酒紅，左上一顆亮點）
          [2.4, 4.9, 7.5, 10.1, 12.7].forEach(z => { const p0 = P(.18, .6, z), p1 = P(W - .18, .6, z); line(x, Math.round(p0[0]), Math.round(p0[1]), Math.round(p1[0]), Math.round(p1[1]), dw); });
          us.concat([us[us.length - 1] + .2]).forEach(u0 => { const ul = u0 - .1, p0 = P(ul, .6, 2.4), p1 = P(ul, .6, 12.7); line(x, Math.round(p0[0]), Math.round(p0[1]), Math.round(p1[0]), Math.round(p1[1]), dw); });
          zs2.forEach((z, r) => us.forEach((u, i) => { const p = P(u, .6, z).map(Math.round), cc = (i * 5 + r * 3) % 11 === 4 ? '#3f5e3a' : '#7a2a34'; x.fillStyle = cc; x.fillRect(p[0] - 1, p[1] - 1, 2, 2); x.fillStyle = sh(cc, .4); x.fillRect(p[0] - 1, p[1] - 1, 1, 1); }));
          const bottle = (u, z, col) => { const p = P(u, .4, z).map(Math.round); x.fillStyle = col; x.fillRect(p[0], p[1] - 5, 2, 5); x.fillRect(p[0], p[1] - 7, 1, 2); x.fillStyle = sh(col, .3); x.fillRect(p[0], p[1] - 4, 1, 3); x.fillStyle = '#8f2c38'; x.fillRect(p[0], p[1] - 8, 1, 1); };   // 站著的酒瓶（8 顆高，不碰到上一層）
          const glass = (u, z, down) => { const p = P(u, .4, z).map(Math.round), cc = '#e8f2f4', s = down ? 1 : -1; x.fillStyle = sh(cc, -.12); x.fillRect(p[0] - 1, p[1], 3, 1); x.fillStyle = cc; x.fillRect(p[0], p[1] + s * 1, 1, 1); x.fillRect(p[0], p[1] + s * 2, 1, 1); x.fillRect(p[0] - 1, p[1] + s * 3, 2, 1); x.fillRect(p[0] - 1, p[1] + s * 4, 2, 1); x.fillStyle = '#ffffff'; x.fillRect(p[0] - 1, p[1] + s * 3, 1, 1); };
          [[.5, '#3f5e3a'], [.8, '#7a2a34']].forEach(([u, col]) => bottle(u, 13.8, col)); [1.25, 1.55].forEach(u => glass(u, 13.8, false));   // 中間隔板只留兩瓶、兩杯（第二版審稿）
          [.4, .6].forEach(u => glass(u, 24, false)); [1.1, 1.3, 1.5, 1.7].forEach(u => glass(u, 31.2, true)); },
          glow: x => { if (!lP) return; const q = [lP(.16, .62, 2.6), lP(W - .16, .62, 2.6), lP(W - .16, .62, 31.6), lP(.16, .62, 31.6)]; x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .26; poly(x, q, '#ffc88a'); x.globalAlpha = .55; poly(x, [lP(.16, .62, 31), lP(W - .16, .62, 31), lP(W - .16, .62, 31.6), lP(.16, .62, 31.6)], '#ffe2b0'); x.restore(); } });   // 晚上：櫃裡一層淡淡的暖光、頂上一條燈
        B(.16, H - .14, W - .16, H - .1, 2.4, zt - 2, '#dfeef2', { glass: true, frost: .18 });   // 兩扇玻璃門
        B(W / 2 - .02, H - .15, W / 2 + .02, H - .09, 2.4, zt - 2, gd); B(.16, H - .15, W - .16, H - .09, 2.4, 3, gd); B(.16, H - .15, W - .16, H - .09, zt - 3, zt - 2, gd);   // 金門框
        [W / 2 - .1, W / 2 + .06].forEach(u => B(u, H - .09, u + .04, H - .06, 15, 19, gd));   // 金把手
        L(W / 2, .4, 31, 'tiny');
        break;
      }
      case 'store15': {   // 整面書櫃（4×1，貼牆，正面朝 +v，高 40）：款式色（桃花心木、黑胡桃）的大書櫃，分四格、六層，塞滿書（高低不一、偶爾橫躺一疊）；底座暗一階、頂冠一條金線；前面一條金色橫桿（高 34），右邊第三格掛著一把移動梯（頂上兩個金鉤勾在橫桿上、底下兩個小輪子）
        // 第二版（審稿）：書和書之間的空隙改成本款的暗木色（原本太黑）、書擠滿一點（不留空位、偶爾才橫躺一疊）；移動梯比書櫃木頭亮兩階、兩根側柱加粗到 2 顆
        const wd = f.colors[c].sw, gd = '#d4a83c', hh = 39.6, rows = 6, lw = sh(wd, .42), gap = c === 0 ? '#4a2a1e' : sh(wd, -.3);
        const b = B(.04, .05, W - .04, H - .12, 0, hh, wd, { grain: false }); D(b, '+v', .04, W - .04, 0, 1.6, sh(wd, -.2)); D(b, '+v', .12, W - .12, 1.6, hh - 2, gap);
        const bcol = ['#a8473c', '#45557a', '#c9a54e', '#7d9a8c', '#e9e1cf', '#6e4a30', '#8c7299'], dense = (z0, z1, row) => { let a = .16, n = 0;   // 擠滿的一排書（跟一般書櫃不同：不留空位）
          while (a < W - .2) { const h = hash(n + row * 17, 29 + row * 3), cc = bcol[Math.floor(hash(n * 3 + row, (a * 10 | 0) + row) * bcol.length)];
            if (h > .93 && a < W - .6) { for (let s2 = 0; s2 < 3; s2++) D(b, '+v', a + .02 * s2, a + .32 - .04 * s2, z0 + s2 * 1.1, z0 + s2 * 1.1 + 1, bcol[(n + s2 * 2) % bcol.length]); a += .36; n++; continue; }
            const w = .08 + hash(n, 31 + row) * .07, bh = z1 - z0 - hash(31 + row, n) * 1.4; D(b, '+v', a, Math.min(W - .16, a + w), z0, z0 + bh, cc); a += w + .012; n++; } };
        for (let r2 = 0; r2 < rows; r2++) { const z0 = 1.6 + r2 * (hh - 3.6) / rows, z1 = z0 + (hh - 3.6) / rows - 1; dense(z0, z1, r2); D(b, '+v', .12, W - .12, z1, z1 + 1, sh(wd, .06)); }
        [1, 2, 3].forEach(u => D(b, '+v', u - .05, u + .05, 1.6, hh - 2, sh(wd, .04)));   // 四格之間的直隔板
        const cr = B(0, .02, W, H - .08, hh, hh + 1.6, sh(wd, .08), { grain: false }); D(cr, '+v', 0, W, hh + .5, hh + 1, gd);   // 頂冠、金線
        B(.1, H - .12, W - .1, H - .08, 33.6, 34.2, gd);   // 金色橫桿
        const at = z => .99 - z / 34 * .07;   // 移動梯：上面勾在橫桿、下面輪子貼地，稍微斜
        [2.46, 2.8].forEach(u => FNP([[u, at(0), 0], [u + .17, at(0), 0], [u + .17, at(34), 34], [u, at(34), 34]], u < 2.6 ? lw : sh(lw, -.12), u + .08, at(17), 0, 34));
        for (let z = 4; z < 33; z += 4) B(2.6, at(z) - .02, 2.82, at(z) + .02, z, z + .6, sh(lw, -.06), { grain: false });
        [2.5, 2.8].forEach(u => { B(u - .01, .88, u + .06, .93, 34, 35.2, gd); B(u - .01, .95, u + .06, .99, 0, .9, '#6a5a4a', { grain: false }); });   // 金鉤、小輪子
        break;
      }
      case 'lamp5': {   // 鹽燈（第二版，審稿：像粉紅火焰、鮭魚）：小圓凳上一塊矮胖不規則的鹽岩，幾個面、面與面之間 1 顆亮邊，中心亮橘、邊緣暗橘粉；晚上整塊透出暖光（光的範圍小）
        let at = null; B(.46, .46, .54, .54, 1, 6, '#6e4528'); B(.3, .3, .7, .7, 0, 1, '#6e4528'); B(.24, .24, .76, .76, 6, 7, '#8a5a36');
        const ROCK = ['..eeL.aee..', '.eaaLccae.e', 'eaacLcccaae', 'eacccLccLae', 'daccLcccLae', 'daaLcccLaad', '.daLaaaLad.', '..ddLdddd..'];   // 第三版審稿（圓球像橘子）：不規則石塊，上緣削掉幾個缺角，L 是面與面之間的亮邊
        const rock = (x, a, by, lit) => { const pal = lit ? { L: '#fff0d8', c: '#ffd09a', a: '#ffb888', e: '#f69a7a', d: '#e07a68' } : { L: '#ffd8b0', c: '#f8a868', a: '#ec8e62', e: '#d4705c', d: '#b0564c' }; ROCK.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = pal[ch]; x.fillRect(a - 5 + i, by - 8 + j, 1, 1); })); };
        parts.push({ t: 'fn', u0: .35, v0: .35, u1: .65, v1: .65, z0: 7, z1: 15, u: .5, v: .5, z: 7, draw: (x, a, b2) => { at = [a, b2]; rock(x, a, b2 - 1, false); }, glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 5, 8, '255,160,120', .5); rock(x, at[0], at[1] - 1, true); } });
        L(.5, .5, 10, 'dim'); break;
      }
      case 'lamp6': {   // 熔岩燈（第二版，審稿：像一根直瓶子）：放在小圓邊桌上——灰色梯形底座（下寬上窄）、玻璃從底座往上先變寬再收窄（像火箭，左邊一條亮線）、頂端小蓋子，款式色的液體裡三團比液體深兩階的熔岩；晚上液體和熔岩亮（光的範圍小）
        const lq = c === 1 ? ['#c8a0e8', '#8a4ac8'] : c === 2 ? ['#b8eac0', '#3aa85a'] : ['#f6c090', '#d0502a']; let at = null;
        B(.46, .46, .54, .54, 1, 8, '#6e4528'); B(.3, .3, .7, .7, 0, 1, '#6e4528'); B(.22, .22, .78, .78, 8, 9, '#8a5a36');
        const GW = [3, 3, 3, 3, 2, 2, 2, 1, 1, 1];
        const lamp = (x, a, by, lit) => { [[3, 0], [3, 1], [2, 2], [2, 3]].forEach(([w, v]) => { for (let u = -w; u <= w; u++) { x.fillStyle = u < -w + 1 ? '#c3c8c9' : u > w - 2 ? '#6e767a' : '#8e9396'; x.fillRect(a + u, by - 1 - v, 1, 1); } });
          GW.forEach((w, v) => { for (let u = -w; u <= w; u++) { x.fillStyle = u === -w ? (lit ? '#ffffff' : '#f4fbfd') : lit ? sh(lq[0], .25) : lq[0]; x.fillRect(a + u, by - 5 - v, 1, 1); } });
          const bl = lit ? sh(lq[1], .35) : lq[1]; x.fillStyle = bl; x.fillRect(a - 1, by - 8, 3, 3); x.fillRect(a, by - 11, 2, 2); x.fillRect(a, by - 14, 1, 2); x.fillRect(a - 1, by - 13, 1, 2);
          x.fillStyle = '#8e9396'; x.fillRect(a - 1, by - 16, 3, 2); x.fillStyle = '#c3c8c9'; x.fillRect(a - 1, by - 16, 1, 1); };
        parts.push({ t: 'fn', u0: .4, v0: .4, u1: .6, v1: .6, z0: 9, z1: 26, u: .5, v: .5, z: 9, draw: (x, a, b2) => { at = [a, b2]; lamp(x, a, b2, false); }, glow: x => { if (!at) return; hwGlow(x, at[0], at[1] - 9, 7, c === 1 ? '200,150,255' : c === 2 ? '150,240,170' : '255,170,110', .5); lamp(x, at[0], at[1], true); } });
        L(.5, .5, 14, 'dim'); break;
      }
      case 'lamp7': {   // 攝影三腳燈（第三版，審稿：小圖像空心方框、從背面看、白天像畫架）：三腳架和立管，頂上一個柔光箱——正面朝鏡頭（左前），2px 粗的燈罩框（黑款近黑、白款暖灰）包著一片白色擴散布（左上 1px 亮、右下 1px 暗），後面往右上收成一個梯形箱身接在立管上；晚上整片正面發光，地上的光照向正面那邊（範圍小）
        const wh = C.a === '白', side = wh ? ['#e8e3d8', '#cfc8bb'] : ['#5a5650', '#48443f'], rim = wh ? '#8e877a' : '#25272b';
        const box = (x, a, by, lit) => { const L0 = a - 7, T0 = by - 37, Wd = 13, Hd = 10, bx0 = L0 + 4, bx1 = L0 + Wd + 2, by0 = T0 - 3, by1 = T0 + Hd - 4;
          poly(x, [[L0, T0], [L0 + Wd, T0], [bx1, by0], [bx0, by0]], side[0]); poly(x, [[L0 + Wd, T0], [L0 + Wd, T0 + Hd], [bx1, by1], [bx1, by0]], side[1]);
          x.fillStyle = rim; x.fillRect(L0, T0, Wd, Hd); x.fillStyle = lit ? '#fffaf0' : '#f6f4ef'; x.fillRect(L0 + 2, T0 + 2, Wd - 4, Hd - 4);
          x.fillStyle = lit ? '#ffffff' : '#ffffff'; x.fillRect(L0 + 2, T0 + 2, Wd - 4, 1); x.fillRect(L0 + 2, T0 + 2, 1, Hd - 4); x.fillStyle = lit ? '#fff0d0' : '#dcd8ce'; x.fillRect(L0 + 3, T0 + Hd - 3, Wd - 5, 1); x.fillRect(L0 + Wd - 3, T0 + 3, 1, Hd - 5);
          if (wh) { x.fillStyle = '#6e685e'; x.fillRect(L0, T0 + Hd, Wd, 1); } };
        let at = null;
        parts.push({ t: 'fn', u0: .15, v0: .15, u1: .85, v1: .85, z0: 0, z1: 40, u: .5, v: .5, z: 0, hit: hitR(.15, .15, .85, .85, 40), draw: (x, a, b2) => { const by = b2 - 1; at = [a, by]; [[-6, 0], [6, 0], [1, 3]].forEach(([u, v]) => line(x, a, by - 12, a + u, by + v, '#5e5a55')); x.fillStyle = '#4a4f53'; x.fillRect(a, by - 27, 1, 15); x.fillStyle = '#8e9396'; x.fillRect(a - 1, by - 27, 1, 15); box(x, a, by, false); },
          glow: x => { if (!at) return; hwGlow(x, at[0] - 1, at[1] - 32, 10, '255,236,200', .4); box(x, at[0], at[1], true); } });
        L(.5, .95, 26, 'dim'); break;
      }
      // ===== 2026-12-04 一般家具擴充・第 4 批：收納、桌椅、沙發、盆栽 =====
      case 'store9': {   // 鞋櫃（2×1 靠牆）：矮櫃、兩扇素面門板（一圈框、中間一條分隔線）、小把手，櫃頂一雙白球鞋（鞋帶、灰色中底、白鞋底、腳跟一點紅）和一個放鑰匙的小木盤
        const wd = C.wood, dk = sh(wd, -.28);
        B(.14, .16, W - .14, H - .2, 0, 1.4, sh(wd, -.35), { grain: false });
        const b = B(.1, .1, W - .1, H - .15, 1.4, 16, wd); D(b, '+v', W / 2 - .03, W / 2 + .03, 1.6, 15.6, dk);
                [[.16, W / 2 - .05], [W / 2 + .05, W - .16]].forEach(([a0, a1], i) => { D(b, '+v', a0, a1, 2.2, 15, sh(wd, -.2)); D(b, '+v', a0 + .09, a1 - .09, 3.2, 14, sh(wd, .06)); D(b, '+v', a0 + .09, a1 - .09, 13, 14, sh(wd, .16));   // 第三版審稿（百葉像冷氣機）：兩片素面門板、一圈框、上緣一條亮
          const hx = i ? a0 + .1 : a1 - .17; D(b, '+v', hx, hx + .07, 7, 10, C.a === '白' ? '#6e685e' : '#5e3c22'); D(b, '+v', hx, hx + .07, 9, 10, C.a === '白' ? '#c3c8c9' : '#a8784a'); });
        D(b, '-v', .1, W - .1, 1.4, 2.4, sh(wd, -.2)); D(b, '-v', .1, W - .1, 15, 16, sh(wd, -.2)); D(b, '-v', .1, .2, 1.4, 16, sh(wd, -.2)); D(b, '-v', W - .2, W - .1, 1.4, 16, sh(wd, -.2)); D(b, '-v', .2, W - .2, 8, 9, sh(wd, -.16));
        B(.06, .06, W - .06, H - .1, 16, 17, sh(wd, .1), { grain: false });
        parts.push({ t: 'fn', u0: 1.3, v0: .3, u1: 1.75, v1: .65, z0: 17, z1: 18, u: 1.52, v: .47, z: 17, draw: (x, a, b2, n2, P) => { poly(x, ring(P, 1.52, .47, .2, .14, 17.2), '#6e4a30'); poly(x, ring(P, 1.52, .47, .15, .1, 17.4), '#b08458'); const p = P(1.5, .47, 17.4).map(Math.round); x.fillStyle = '#e8c35a'; x.fillRect(p[0] - 1, p[1], 2, 1); x.fillStyle = '#c9a24a'; x.fillRect(p[0] + 1, p[1], 1, 1); } });   // 扁橢圓鑰匙盤裡一把金鑰匙
        FN(.62, .5, 17, 8, (x, a, b2) => { const shoe = (ox, oy) => bufO(x, a + ox, b2 - 1 + oy, put => ['......ww..', '.....wwwwr', '...wwkwkww', '.wwwwwwwwq', 'wwwwwwwqqq', 'gggggggggg', 'SSSSSSSSSS'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 5, j - 7, { w: '#fbfaf6', q: '#dcd8ce', r: '#c8432f', k: '#4a4640', g: '#a8a296', S: '#f3f1ea' }[ch]); })), '#6e685e'); shoe(-3, -1); shoe(1, 1); });
        break;
      }
      case 'store10': {   // 中藥百子櫃（2×1 靠牆）：一整面小抽屜（四欄八層，每格 1px 暗縫、抽屜面上一塊 2×1 的米白藥名小牌、下面一顆銅把手），右下一格拉出來露出藥材；櫃頂一圈線腳、一個青花藥罐（罐肩一圈藍、罐身一朵小花紋、罐腳一圈藍）
        const wd = C.wood, dk = sh(wd, -.38), fc = sh(wd, .08), top = 36;
        legs(.12, .14, W - .12, H - .17, 1.6, sh(wd, -.3), .14);
        const b = B(.08, .1, W - .08, H - .12, 1.6, top, wd);
        D(b, '+v', .14, W - .14, 4.2, 34.8, dk); D(b, '+v', .14, W - .14, 1.8, 3.8, sh(wd, -.18));
        const cw = 1.72 / 4, z0s = []; for (let r2 = 0; r2 < 6; r2++) z0s.push(4.6 + r2 * 5);
        z0s.forEach((z0, r2) => { for (let c2 = 0; c2 < 4; c2++) { const a0 = .14 + c2 * cw; if (r2 === 2 && c2 === 3) continue;
          D(b, '+v', a0 + .085, a0 + cw, z0 + 1, z0 + 5, fc); } });
        parts.push({ t: 'fn', frontPanel: true, u0: .14, v0: H - .14, u1: W - .14, v1: H - .1, z0: 4, z1: 35, u: W / 2, v: H - .12, z: 4, draw: (x, a, b2, n2, P) => { if (!(P(1, H, 10)[1] > P(1, H - .3, 10)[1])) return;   // 小牌、拉環一顆一顆照畫素畫（第二版審稿：貼面畫的白加金像問號、雜點）：上半一塊 3×1 米白小牌、中間 1px 深色當字，下半正中 1px 金拉環
          z0s.forEach((z0, r2) => { for (let c2 = 0; c2 < 4; c2++) { const m = .14 + c2 * cw + .085 + (cw - .085) / 2, op = r2 === 2 && c2 === 3, vv = op ? H + .08 : H - .12, lb = P(m, vv, z0 + 4.2).map(Math.round), pu = P(m, vv, z0 + 2).map(Math.round);
            x.fillStyle = '#f6efda'; x.fillRect(lb[0] - 1, lb[1], 3, 1); x.fillStyle = '#5a3a2a'; x.fillRect(lb[0], lb[1], 1, 1); x.fillStyle = '#e8c35a'; x.fillRect(pu[0], pu[1], 1, 1); } }); } });
        { const a0 = .14 + 3 * cw, z0 = z0s[2], dr = B(a0 + .085, H - .12, a0 + cw, H + .08, z0 + 1, z0 + 5, fc, { grain: false }); T(dr, a0 + .1, H - .1, a0 + cw - .02, H + .06, '#7a5a30'); T(dr, a0 + .15, H - .06, a0 + .25, H + .02, '#a8823c'); }
        B(.04, .06, W - .04, H - .08, top, top + 1.4, sh(wd, .12), { grain: false }); B(.08, .1, W - .08, H - .12, top + 1.4, top + 2, sh(wd, -.1), { grain: false });
        [[1.6, 2.6], [34, 35]].forEach(([z0, z1]) => D(b, '-v', .08, W - .08, z0, z1, sh(wd, -.2))); D(b, '-v', .08, .18, 1.6, 35, sh(wd, -.2)); D(b, '-v', W - .18, W - .08, 1.6, 35, sh(wd, -.2)); [12.6, 24].forEach(z => { D(b, '-v', .18, W - .18, z, z + 1, sh(wd, -.16)); D(b, '-v', .18, W - .18, z + 1, z + 1.6, sh(wd, .1)); });   // 背面（第二版審稿：靠東牆、南牆背對時一整塊素面）：一圈框線、兩道橫檔
        FN(.5, .5, top + 2, 8, (x, a, b2) => bufO(x, a, b2 - 1, put => ['..bbb..', '.wwwww.', 'wwBBBww', 'wwBBBww', 'wwBBBww', '.wwwww.', '..BBB..'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 3, j - 7, { w: '#f3f1ea', B: '#3f6fb3', b: '#2f4f86' }[ch]); })), '#7a7468'));
        break;
      }
      case 'store11': {   // 黑膠唱片櫃（2×1 靠牆）：方格櫃（兩欄兩層），格子裡一張張直立的唱片封套（顏色不一），一格露出一張正面封面；櫃頂一台唱盤（黑色機身、黑膠唱片一圈圈紋路、紅色圓標、銀色唱臂）和一個小喇叭
        const wd = C.wood, dk = C.a === '白' ? '#b8b0a2' : sh(wd, -.45), top = 18;
        legs(.16, .16, W - .16, H - .2, 2, '#3d4246', .08);
        const b = B(.08, .1, W - .08, H - .12, 2, top, wd);
        const cols = ['#c8432f', '#2f4166', '#e8c35a', '#1e1e22', '#7d9a8c', '#e9e1cf', '#8c7299', '#d9665a', '#45557a'];
        [[.14, .96], [1.04, 1.86]].forEach(([a0, a1], c2) => [[2.9, 9.4], [10.4, 17.1]].forEach(([z0, z1], r2) => { D(b, '+v', a0, a1, z0, z1, dk);
          if (c2 === 1 && r2 === 1) { D(b, '+v', a0 + .08, a0 + .3, z0 + .3, z1 - 1.2, cols[0]); D(b, '+v', a0 + .3, a1 - .1, z0 + .3, z1 - .5, '#2f4166'); D(b, '+v', a0 + .42, a1 - .22, z0 + 1.8, z1 - 2, '#e8c35a'); D(b, '+v', a0 + .52, a1 - .32, z0 + 2.8, z1 - 3, '#2f4166'); return; }
          let n = 0; for (let a = a0 + .04; a < a1 - .1; a += .085, n++) { const hh = hash(n + c2 * 13, r2 + 7), cc = cols[Math.floor(hash(n * 5 + r2, c2 + 3) * cols.length)]; if (hh > .93) continue; D(b, '+v', a, a + .07, z0 + .3, z1 - .4 - (hh > .7 ? 1 : 0), cc); } }));
        B(.04, .06, W - .04, H - .08, top, top + 1, sh(wd, .1), { grain: false });
        { const bc = C.a === '白' ? '#a8a296' : sh(wd, -.22); [[2, 3], [17, 18]].forEach(([z0, z1]) => D(b, '-v', .08, W - .08, z0, z1, bc)); D(b, '-v', .08, .18, 2, 18, bc); D(b, '-v', W - .18, W - .08, 2, 18, bc); D(b, '-v', W / 2 - .04, W / 2 + .04, 2, 18, bc); D(b, '-v', .18, W - .18, 9.6, 10.6, bc); }   // 背面（第二版審稿：白款背對像洗衣機）：一圈框、中間一直一橫
        const pl = B(.16, .14, 1.2, .86, top + 1, top + 2.6, '#d6dadb', { grain: false }); T(pl, .16, .14, 1.2, .2, '#eef0f0'); D(pl, '+v', .24, .34, top + 1.4, top + 2.2, '#3d4246'); D(pl, '+v', .4, .46, top + 1.4, top + 2.2, '#c8432f');
        parts.push({ t: 'fn', u0: .16, v0: .14, u1: 1.2, v1: .86, z0: top + 2.6, z1: top + 5, u: .68, v: .5, z: top + 2.6, draw: (x, a, b2, n2, P) => { const z = top + 2.7, cu = .6, cv = .5;
          poly(x, ring(P, cu, cv, .37, .37, z), '#5a5f63'); poly(x, ring(P, cu, cv, .34, .34, z + .3), '#1e1e22'); [.27, .2].forEach(r => { const pts = ring(P, cu, cv, r, r, z + .3); for (let i = 0; i < pts.length; i += 2) { x.fillStyle = '#4a4a52'; x.fillRect(Math.round(pts[i][0]), Math.round(pts[i][1]), 1, 1); } });
          poly(x, ring(P, cu, cv, .11, .11, z + .3), '#c8432f'); const c0 = P(cu, cv, z + .3).map(Math.round); x.fillStyle = '#e8e8e8'; x.fillRect(c0[0], c0[1] - 1, 1, 1);
          const pv = P(1.06, .25, z + .4).map(Math.round), hd = P(.82, .62, z + 1.4).map(Math.round); x.fillStyle = '#8e9396'; x.fillRect(pv[0] - 1, pv[1] - 2, 2, 2); line(x, pv[0], pv[1] - 2, hd[0], hd[1], '#d8dcde'); x.fillStyle = '#3d4246'; x.fillRect(hd[0] - 1, hd[1], 2, 1); } });
        const sp = B(1.42, .22, 1.84, .62, top + 1, top + 7, '#3d4246', { grain: false }); D(sp, '+v', 1.5, 1.76, top + 1.8, top + 4.4, '#1e1e22'); D(sp, '+v', 1.56, 1.7, top + 2.6, top + 3.6, '#5a5650'); D(sp, '+v', 1.58, 1.68, top + 5.2, top + 6.2, '#1e1e22');
        break;
      }
      case 'table11': {   // 和室矮桌＋坐墊（2×2）：中間一張矮木桌（粗短桌腳），四邊各一個方坐墊（款式色、中間三顆拉線點），桌上一壺茶、兩個茶杯、一盤糰子
        const wd = C.a.startsWith('胡桃木') ? WOOD.胡桃木 : WOOD.原色, fb = C.a.includes('藍') ? FAB.藍 : FAB.朱;
        [[.6, .6], [1.3, .6], [.6, 1.3], [1.3, 1.3]].forEach(([u, v]) => B(u, v, u + .1, v + .1, 0, 5, sh(wd, -.2)));
        const tp = B(.48, .48, 1.52, 1.52, 5, 6.6, wd); T(tp, .55, .55, 1.45, 1.45, sh(wd, .06));
        [[.7, 1.6, 1.3, 1.98], [.7, .02, 1.3, .4], [.02, .7, .4, 1.3], [1.6, .7, 1.98, 1.3]].forEach(([u0, v0, u1, v1]) => { const cs = B(u0, v0, u1, v1, 0, 1.8, fb, { grain: false }); T(cs, u0 + .04, v0 + .04, u1 - .04, v1 - .04, sh(fb, .12)); const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; [[0, 0], [-.1, -.06], [.1, .06]].forEach(([du, dv]) => T(cs, cu + du - .025, cv + dv - .025, cu + du + .025, cv + dv + .025, sh(fb, -.3))); });
        FN(.85, .85, 6.6, 6, (x, a, b2) => bufO(x, a, b2 - 1, put => ['..k..', '.kkkk', 'kKKKkk', 'kKkkk.', '.kkk..'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 2, j - 5, { k: '#5a4a3a', K: '#8a7660' }[ch]); })), '#2e2620'));
        FN(1.25, .9, 6.6, 3, (x, a, b2) => { [[0, 0], [3, 1]].forEach(([dx, dy]) => { x.fillStyle = '#f3efe6'; x.fillRect(a + dx - 1, b2 - 3 + dy, 2, 2); x.fillStyle = '#7d9a6a'; x.fillRect(a + dx - 1, b2 - 3 + dy, 2, 1); }); });
        FN(1.05, 1.25, 6.6, 3, (x, a, b2) => { x.fillStyle = '#e9e1cf'; x.fillRect(a - 3, b2 - 1, 6, 1); [['#f0a8b8', -2], ['#f8f6f0', 0], ['#9cc576', 2]].forEach(([c2, dx]) => { x.fillStyle = c2; x.fillRect(a + dx - 1, b2 - 3, 2, 2); }); x.fillStyle = '#a8784a'; x.fillRect(a - 3, b2 - 2, 6, 1); });
        break;
      }
      case 'table12': {   // 吧台高腳椅（1×1）：圓底盤、一根銀色立管、半高一圈腳踏圈，頂上一個厚圓座（淺木／黑皮）
        const seat = C.a === '黑' ? CHAR : '#c9a072', cr = '#c3c8c9';
        parts.push({ t: 'fn', u0: .2, v0: .2, u1: .8, v1: .8, z0: 0, z1: 12, u: .5, v: .5, z: 0, hit: hitR(.2, .2, .8, .8, 12), draw: (x, a, b2, n2, P) => {
          ext(x, P, .5, .5, .26, .26, 0, 1, '#8e9396', { top: cr });
          const p0 = P(.5, .5, 1).map(Math.round), p1 = P(.5, .5, 8).map(Math.round); x.fillStyle = '#8e9396'; x.fillRect(p1[0], p1[1], 1, p0[1] - p1[1]); x.fillStyle = '#e8ecee'; x.fillRect(p1[0] - 1, p1[1], 1, p0[1] - p1[1]);
          const rg = ring(P, .5, .5, .24, .24, 3.5, 2, 40); rg.forEach(([px, py], i) => { x.fillStyle = py < P(.5, .5, 3.5)[1] ? '#8e9396' : '#e0e4e6'; x.fillRect(Math.round(px), Math.round(py), 1, 1); });
          ext(x, P, .5, .5, .12, .12, 7, 8, '#8e9396'); if (C.a !== '黑') poly(x, ring(P, .5, .5, .33, .33, 8.5), sh(seat, -.3)); ext(x, P, .5, .5, .3, .3, 8, 10, seat, { top: sh(seat, .12), dk: -.12 }); } });   // 第三版審稿（比咖啡吧檯檯面還高）：椅面頂在 10（吧檯檯面 15 的七成），腳踏圈移到 3.5；淺木款加一圈深一階的外輪廓   // 座墊側面直的、2px 厚、頂面平（第二版審稿：淺木款像香菇）
        break;
      }
      case 'table13': {   // 電競椅（1×1，四個方向，椅背在 -v）：五爪腳加輪子、氣壓棒；坐墊兩邊高起來的包邊；賽車式高背（腰細、肩寬、頂上兩個透空的槽），正面兩條配色直條、頭枕和腰枕是配色，背面也有配色條；粉白款頭頂一對貓耳
        const pk = C.a === '粉白', body = pk ? '#f4f1ec' : CHAR, acc = pk ? '#f0a8c0' : C.a === '黑藍' ? '#3f7fd0' : '#c8432f', dk = pk ? '#d8d2c6' : '#3d4246';
        FN(.5, .6, 0, 9, (x, a, b2) => { const by = b2 - 1; [[-7, 1], [7, 1], [-4, 4], [4, 4], [0, -2]].forEach(([dx, dy]) => { line(x, a, by - 1, a + dx, by + dy, '#3d4246'); x.fillStyle = '#25272b'; x.fillRect(a + dx - 1, by + dy, 2, 2); }); x.fillStyle = '#8e9396'; x.fillRect(a, by - 8, 1, 7); x.fillStyle = '#c3c8c9'; x.fillRect(a - 1, by - 8, 1, 7); });
        const st = B(.18, .3, .82, .92, 8.6, 11, body, { grain: false }); T(st, .18, .3, .82, .37, sh(body, pk ? .4 : .22)); T(st, .18, .3, .25, .92, sh(body, pk ? .4 : .22)); T(st, .47, .37, .53, .92, acc);   // 坐墊（第二版審稿：碎、糊）：一塊乾淨色面、左上 1px 亮邊、中間一條配色車線
        [[.04, .16], [.84, .96]].forEach(([u0, u1]) => { B(u0 + .03, .56, u1 - .03, .66, 11, 15, dk, { grain: false }); B(u0, .42, u1, .78, 15, 16, '#3d4246', { grain: false }); });
        const segs = [[.26, .74, 11, 21], [.17, .83, 21, 28], [.27, .73, 28, 33]];
        segs.forEach(([u0, u1, z0, z1], i) => { const bk = B(u0, .16, u1, .3, z0, z1, body, { grain: false, backPanel: true });
          ['+v', '-v'].forEach(fc => { D(bk, fc, .33, .38, z0, z1, acc); D(bk, fc, .62, .67, z0, z1, acc); });
          if (i === 2) ['+v', '-v'].forEach(fc => { D(bk, fc, .4, .45, 29, 31.6, '#25272b'); D(bk, fc, .55, .6, 29, 31.6, '#25272b'); });
          if (i === 1) { D(bk, '+u', .16, .3, z0, z1, sh(body, pk ? -.1 : -.18)); D(bk, '+v', .17, .22, z0, z1, sh(body, pk ? .3 : .2)); } });
        { const lp = B(.36, .3, .64, .4, 13, 16.4, acc, { grain: false }); D(lp, '+v', .4, .6, 14.6, 15.2, sh(acc, .3)); const hp = B(.38, .3, .62, .38, 26, 28.6, acc, { grain: false }); D(hp, '+v', .45, .55, 27, 27.6, '#ffffff'); }
        if (pk) [[.29, .37], [.63, .71]].forEach(([u0, u1]) => { B(u0, .18, u1, .28, 33, 34.4, body, { grain: false, backPanel: true }); B(u0 + .02, .18, u1 - .02, .28, 34.4, 35.6, acc, { grain: false, backPanel: true }); });
        break;
      }
      case 'sofa7': {   // 藤編單人椅（1×1，四個方向，椅背在 -v；第三版，審稿：殼太窄像木乃伊棺、玉米殼）：孔雀椅——坐墊後面一片頂端張開的大扇形藤背（最寬在上面三分之一、寬約坐墊兩倍，頂上一個完整的半圓，下面收回來接到兩邊的扶手），扇面是孔雀尾巴的放射紋（從坐墊中心往外七條亮線、兩圈跟殼邊平行的弧線、交叉點深色），外圈 2px 亮暗交錯的編邊；扇面照等角斜度斜著畫，往前彎的那邊露 1～2px 暗邊當厚度；背對鏡頭看到扇子外側（亮一階、只有放射紋），坐墊被擋住；沙漏形底座每 2px 一條橫編紋
        // 扇子超出格子（佔地、影子還在格子裡）
        const rat = '#c9a46a', rd = '#9a7442', rl = '#ecd29a', fb = C.main, cu = .5, cv = .56, vp = .3, Z0 = 8, ZW = 22, ZT = 31.5, HW = 10.5;
        const hw = z => z <= ZW ? 4.3 + (HW - 4.3) * Math.sin(Math.min(1, (z - Z0) / (ZW - Z0)) * Math.PI / 2) : HW * Math.sqrt(Math.max(0, 1 - ((z - ZW) / (ZT - ZW)) ** 2));
        const rays = []; for (let k = 0; k < 7; k++) rays.push(-1.2 + 2.4 * k / 6);
        const fan = (g, Q, front, dv, solid) => { const cz = 10, cs = Q(cu, vp + dv, cz), px = new Map();   // 先收集扇面的畫素，再照畫面上從坐墊中心看出去的角度、到邊的比例畫放射線和弧線
          for (let X = -11; X <= 11; X++) { const base = Q(cu + X / 12, vp + dv, 0).map(Math.round); for (let z = Z0; z <= ZT + .5; z++) { const h = hw(z); if (Math.abs(X) > h + .01) continue; px.set(base[0] + ',' + (base[1] - Math.round(z)), { X, z, h }); } }
          px.forEach((o, key) => { const [bx, by] = key.split(',').map(Number), { X, z, h } = o; let cc;
            if (solid) cc = solid; else { const sx = bx - cs[0], sy = cs[1] - by, sa = Math.atan2(sx, sy), sr = Math.hypot(sx, sy); let rmax = sr + 1; for (let t = Math.max(1, sr); t < 40; t += .5) { const qx = Math.round(cs[0] + Math.sin(sa) * t), qy = Math.round(cs[1] - Math.cos(sa) * t); if (!px.has(qx + ',' + qy)) { rmax = t; break; } }
              const rn = sr / rmax, edge = rmax - sr < 2.2 && z > Z0 + 1.5, onRay = rays.some(a => Math.abs(Math.sin(sa - a) * sr) < .5 && Math.cos(sa - a) > 0) && sr > 3.5, onArc = [.5, .75].some(f => Math.abs(rn - f) * rmax < .55);
              if (edge) cc = (bx + by) % 2 ? rl : rd; else if (front) cc = onRay && onArc ? '#6e4f28' : onRay || onArc ? rl : sh(rat, -.16); else cc = onRay ? rd : sh(rat, .08); }
            g.fillStyle = cc; g.fillRect(bx, by, 1, 1); }); };
        const box = (g, Q, u0, v0, u1, v1, z0, z1, col) => { const vis = (du, dv) => { const a = Q((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2), b = Q((u0 + u1) / 2 + du, (v0 + v1) / 2 + dv, (z0 + z1) / 2); return b[1] > a[1]; };
          [[0, 1, [[u0, v1], [u1, v1]]], [0, -1, [[u1, v0], [u0, v0]]], [1, 0, [[u1, v1], [u1, v0]]], [-1, 0, [[u0, v0], [u0, v1]]]].forEach(([du, dv, e]) => { if (!vis(du, dv)) return; for (let z = z0; z < z1; z++) poly(g, [Q(e[0][0], e[0][1], z), Q(e[1][0], e[1][1], z), Q(e[1][0], e[1][1], z + 1), Q(e[0][0], e[0][1], z + 1)], Math.floor(z / 2) % 2 ? (du || dv > 0 ? sh(col, -.12) : col) : rd); });
          poly(g, [Q(u0, v0, z1), Q(u1, v0, z1), Q(u1, v1, z1), Q(u0, v1, z1)], rl); };
        parts.push({ t: 'fn', u0: .05, v0: .1, u1: .95, v1: .95, z0: 0, z1: 32, u: .5, v: .5, z: 0, hit: hitR(-.45, .1, 1.45, .95, 32), draw: (x, a, b2, n2, P) => outP(x, P, [-.45, .1, 1.45, .95, 0, 33], '#6e4f28', (g, Q) => {
          const front = Q(.5, .8, 10)[1] > Q(.5, .3, 10)[1], arms = [cu - .44, cu + .3].map(u0 => ({ u0, d: Q(u0 + .07, .6, 0)[1] })).sort((p, q) => p.d - q.d);
          const baseF = () => { for (let z = 0; z < 7; z++) { const t = z / 6, r = .3 * (.55 + .45 * Math.abs(2 * t - 1)), pts = ring(Q, cu, cv, r, r * .92, z), xs = pts.map(p => p[0]), mn = Math.min(...xs), w = Math.max(...xs) - mn, cc = Math.floor(z / 2) % 2 ? rat : rd; poly(g, pts, cc); g.save(); g.beginPath(); g.rect(mn + w * .62, -9999, 99999, 99999); g.clip(); poly(g, pts, sh(cc, -.15)); g.restore(); } };
          const seatF = () => { ext(g, Q, cu, cv, .3, .28, 7, 8.4, rat, { top: rl }); ext(g, Q, cu, cv + .03, .24, .22, 8.4, 10.6, fb, { top: sh(fb, .14) }); const p = Q(cu, cv + .03, 10.6).map(Math.round); g.fillStyle = sh(fb, -.25); g.fillRect(p[0], p[1], 1, 1); };
          const armF = ar => box(g, Q, ar.u0, vp, ar.u0 + .14, .82, 7, 12.6, rat), fanF = () => { fan(g, Q, front, front ? .07 : -.07, rd); fan(g, Q, front, 0, null); };
          if (front) { fanF(); baseF(); armF(arms[0]); seatF(); armF(arms[1]); } else { baseF(); armF(arms[0]); seatF(); armF(arms[1]); fanF(); } }) });
        break;
      }
      case 'sofa8': {   // 貴妃椅（3×2，四個方向，靠背在 -v；第二版）：雕花木腳和木框、款式色絨布；左邊一個高高捲起來的扶手（上緣往外翻，朝前的端面一個 5×5 的 C 形渦卷：深色外圈、亮的螺旋、中心一顆深點），靠背從扶手那頭最高、沿長邊一條平順的弧線降到另一頭跟坐墊差不多平；拉扣整齊一排排（跟布同色系深兩階），扶手前一顆圓筒抱枕（兩頭金邊）
        const fb = C.main, wd = '#6e4528', gd = '#d4a83c', bt = sh(fb, C.a === '奶茶' ? -.32 : -.3), dd = sh(fb, -.42), front = rot === 0 || rot === 3;
        [[.2, .55], [W - .3, .55], [.2, H - .35], [W - .3, H - .35], [W / 2 - .05, H - .35]].forEach(([u, v]) => { B(u, v, u + .12, v + .12, 0, 2.6, wd); B(u - .02, v - .02, u + .14, v + .14, 0, .6, gd, { grain: false }); });
        const fr = B(.12, .45, W - .12, H - .22, 2.6, 4, wd); D(fr, '+v', .4, W - .4, 3, 3.6, gd); D(fr, '+u', .6, H - .4, 3, 3.6, gd); D(fr, '-v', .4, W - .4, 3, 3.6, gd); D(fr, '-u', .6, H - .4, 3, 3.6, gd);
        const st = B(.15, .5, W - .15, H - .25, 4, 7.6, fb, { grain: false }); T(st, .6, .8, W - .2, H - .3, sh(fb, .1));
        const ar = B(.08, .45, .58, H - .2, 4, 13.6, fb, { grain: false }); D(ar, '+u', .5, H - .3, 5, 13, sh(fb, -.08)); const roll = B(-.02, .45, .68, H - .2, 13.6, 16.6, sh(fb, .08), { grain: false }); T(roll, -.02, .45, .68, .6, sh(fb, .24)); D(roll, '+u', .45, H - .2, 13.6, 14.4, sh(fb, -.12)); D(roll, '-u', .45, H - .2, 13.6, 14.4, sh(fb, -.12));
        const NS = 18, U0 = .62, U1 = W - .28; for (let i = 0; i < NS; i++) { const u0 = U0 + (U1 - U0) * i / NS, u1 = U0 + (U1 - U0) * (i + 1) / NS, t = (i + .5) / NS, z1 = Math.round(8.6 + 8.4 * (1 - t * t * (3 - 2 * t))), bk = B(u0, .45, u1, .75, 7.6, z1, fb, { grain: false }); T(bk, u0, .45, u1, .75, sh(fb, .14)); D(bk, '+v', u0, u1, z1 - 1, z1, sh(fb, .1)); D(bk, '-v', u0, u1, z1 - 1, z1, sh(fb, .1)); }
        const bo = B(.7, .85, .98, H - .32, 7.6, 10.6, sh(fb, .12), { grain: false }); ['+v', '-v'].forEach(fc => D(bo, fc, .7, .98, 7.6, 10.6, sh(fb, -.06))); T(bo, .7, .85, .98, .92, gd); T(bo, .7, H - .39, .98, H - .32, gd);
        parts.push({ t: 'fn', frontPanel: true, u0: .62, v0: .5, u1: W - .15, v1: H - .25, z0: 7.6, z1: 18, u: W / 2, v: 1.2, z: 7.6, draw: (x, a, b2, n2, P) => { x.fillStyle = bt;   // 拉扣照畫素一顆一顆畫（第二版審稿：貼面畫的大小不一，奶茶款像發霉斑點）
          for (let u = 1.25; u < W - .3; u += .42) for (let v = .95; v < H - .35; v += .3) { const p = P(u, v, 7.6).map(Math.round); x.fillRect(p[0], p[1], 1, 1); }
          if (front) for (let u = 1.0; u < U1 - .2; u += .36) { const t = (u - U0) / (U1 - U0), z1 = 8.6 + 8.4 * (1 - t * t * (3 - 2 * t)); for (let z = 9.8; z < z1 - 1.6; z += 2.6) { const p = P(u, .76, z).map(Math.round); x.fillRect(p[0], p[1], 1, 1); } }
          if (front) { const c0 = P(.33, H - .19, 15.2).map(Math.round); ['.ddd.', 'dllld', 'dlkdl', 'dlddl', '.dll.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = { d: dd, l: sh(fb, .32), k: sh(fb, -.55) }[ch]; x.fillRect(c0[0] - 2 + i, c0[1] - 2 + j, 1, 1); })); } } });
        break;
      }
      case 'sofa9': {   // 按摩椅（2×2，四個方向，靠背在 -v）：一整張包起來的大椅子——後面一圈外殼罩住頭和肩（肩膀氣囊），往後躺的軟墊靠背和頭枕；兩邊又高又大的扶手（裡面一條條氣囊線，右邊扶手前面一塊小控制面板、晚上一顆藍燈），前面往下斜的小腿座（上面兩條小腿槽、正面兩個放腳的洞），右扶手上一個有線遙控器
        const blk = C.a === '黑', sl = blk ? CHAR : '#cdb48a', pd = blk ? '#7a766e' : '#f1e6d0', ac = blk ? '#c3c8c9' : '#b8892e', dk = blk ? '#30353a' : '#8a7454';
        B(.25, .2, W - .25, 1.45, 0, 3, sh(sl, -.22), { grain: false });
        const hd = B(.22, .04, W - .22, .7, 31, 33, sl, { grain: false, backPanel: true }); D(hd, '+v', .22, W - .22, 31, 32, sh(sl, -.18)); D(hd, '+v', .3, W - .3, 32.2, 32.8, ac); const sk = B(.22, .04, W - .22, .3, 3, 31, sl, { grain: false, backPanel: true }); D(sk, '-v', .3, W - .3, 12, 13, sh(sl, -.25)); D(sk, '-v', .3, W - .3, 19, 20, sh(sl, -.25)); D(sk, '-v', .3, W - .3, 26, 27, sh(sl, -.25)); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) D(sk, '-v', W / 2 - .3 + i * .22, W / 2 - .18 + i * .22, 6 + j * 2, 7 + j * 2, dk); { const tl = blk ? sh(sl, .22) : sh(sl, -.2); D(sk, '-v', .22, W - .22, 3, 4, tl); D(sk, '+u', .04, .3, 3, 4, tl); D(sk, '-u', .04, .3, 3, 4, tl); }   // 背面（第二版審稿：一大塊素面方盒）：三道縫線、一塊散熱口、底下一條收邊線（2026-12-10 修：原本那筆寫在註解後面沒畫出來、又畫在正面被頭枕擋住；第二輪審稿：背面和側面都加、跟椅身同色系深一階，黑色款淺一階才看得出來）
        [[.25, .4], [W - .4, W - .25]].forEach(([u0, u1]) => { const sw = B(u0, .3, u1, .62, 17, 29, sl, { grain: false }); D(sw, u0 < 1 ? '+u' : '-u', .34, .6, 20, 21, sh(pd, -.1)); D(sw, u0 < 1 ? '+u' : '-u', .34, .6, 24, 25, sh(pd, -.1)); });
        const bk = B(.4, .3, W - .4, .62, 9, 26, pd, { grain: false }); for (let z = 12; z < 25; z += 3.4) D(bk, '+v', .5, W - .5, z, z + .8, sh(pd, -.14)); D(bk, '+v', W / 2 - .03, W / 2 + .03, 10, 25, sh(pd, -.14));
        const hr = B(.6, .58, W - .6, .74, 23, 28, sh(pd, .1), { grain: false }); D(hr, '+v', .6, W - .6, 23, 24, sh(pd, -.1));
        const se = B(.38, .62, W - .38, 1.42, 3, 9, pd, { grain: false }); T(se, .45, .7, W - .45, 1.36, sh(pd, .1)); D(se, '+v', .38, W - .38, 3, 4, sh(pd, -.2));
        [[.06, .4], [W - .4, W - .06]].forEach(([u0, u1], i) => { const pod = B(u0, .3, u1, 1.48, 3, 15, sl, { grain: false }); B(u0 + .02, .32, u1 - .02, 1.46, 15, 16.4, pd, { grain: false }); D(pod, '+v', u0, u1, 14, 15, ac);
          [6.5, 9, 11.5].forEach(z => D(pod, i ? '-u' : '+u', .5, 1.35, z, z + .7, sh(sl, blk ? .18 : -.12)));
          if (i) { D(pod, '+v', u0 + .06, u1 - .06, 9.6, 12.6, dk); DG(pod, '+v', u0 + .1, u0 + .17, 11, 11.8, '#6fc0ff'); D(pod, '+v', u0 + .2, u0 + .27, 10.2, 10.9, ac); } });
        const rc = B(W - .32, 1.0, W - .16, 1.32, 16.4, 17.4, dk, { grain: false }); T(rc, W - .3, 1.06, W - .18, 1.12, '#6fc0ff');
        FN(.23, 1.2, 16.4, 3, (x, a, b2) => bufO(x, a, b2 - 1, put => ['.k...k.', 'kekkkek', '.k...k.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; put(i - 3, j - 3, { k: '#3d3020', e: '#dfeef2' }[ch]); }))));   // 阿公最愛：左扶手上一副老花眼鏡
        FN(.23, .72, 16.4, 4, (x, a, b2) => bufO(x, a, b2 - 1, put => { put(-1, -3, '#9a6a3a'); put(0, -3, '#b08048'); put(-1, -2, '#fbfaf6'); put(0, -2, '#f3f1ea'); put(-1, -1, '#f3f1ea'); put(0, -1, '#dcd8ce'); put(1, -2, '#e8e4da'); }, '#6e685e'));   // 一杯茶：白色小圓杯、右邊一個把手、上面一點茶色（第三版審稿：原本看起來像一根咖啡色棒子）
        const lr = B(.52, 1.42, W - .52, 1.72, 1.4, 8.4, sl, { grain: false }); const lr2 = B(.52, 1.72, W - .52, 1.96, 0, 5.4, sl, { grain: false });
        [[.6, .9], [W - .9, W - .6]].forEach(([u0, u1]) => { T(lr, u0, 1.45, u1, 1.7, dk); T(lr2, u0, 1.74, u1, 1.92, dk); D(lr2, '+v', u0, u1, 1.4, 4.6, dk); D(lr2, '+v', u0 + .03, u1 - .03, 3.8, 4.6, sh(dk, .25)); });
        D(lr2, '+v', .52, W - .52, 0, 1, ac);
        break;
      }
      case 'plant6': {   // 琴葉榕（2×2）：藤編籃盆、一根直直的樹幹，上半部一片片大的提琴形葉子（基部窄、中間一點腰、頂端寬圓，深綠有光澤、亮的葉脈）
        const bk = B(.5, .5, 1.5, 1.5, 0, 9, '#c9a46a', { grain: false }); for (let z = 1, k2 = 0; z < 9; z += 2, k2++) { D(bk, '+v', .5, 1.5, z, z + 1, '#9a7442'); D(bk, '+u', .5, 1.5, z, z + 1, '#9a7442'); } const rim = B(.46, .46, 1.54, 1.54, 9, 10, '#e0c48c', { grain: false }); T(rim, .56, .56, 1.44, 1.44, '#5e3c22');   // 第二版審稿（2×2 只用了一格）：籃盆放大、樹冠往兩側張開
        FN(1, 1, 10, 54, (x, a, b2) => { const by = b2 - 1; x.fillStyle = '#7a6a58'; x.fillRect(a, by - 34, 1, 34); x.fillStyle = '#9a8a76'; x.fillRect(a - 1, by - 24, 1, 24);
          const fid = (ax, ay, ang, len, wid) => { const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(len + wid);
            for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) { const s0 = xx * ca + yy * sa, t0 = -xx * sa + yy * ca, t = s0 / len; if (t < 0 || t > 1) continue;
              const hw = wid * (t < .15 ? .35 + t * 2 : t < .42 ? .62 - (t - .15) * .4 : t < .85 ? .52 + (t - .42) * 1.1 : .99 * Math.sqrt(Math.max(0, 1 - ((t - .85) / .15) ** 2)) ); if (Math.abs(t0) > hw) continue;
              x.fillStyle = Math.abs(t0) < .5 && t > .08 && t < .9 ? '#9cc07a' : t0 < 0 ? '#4e8a46' : '#2f6a32'; if (Math.abs(t0) > hw - 1 && t0 > 0) x.fillStyle = '#245a28'; x.fillRect(ax + xx, ay + yy, 1, 1); } };
          [[-2.85, 13, 13, 5], [-.3, 16, 13, 5], [-2.55, 21, 13, 5], [-.55, 24, 13, 5], [-2.8, 30, 12, 4.8], [-.3, 32, 12, 4.8], [-2.2, 37, 11, 4.6], [-.9, 39, 11, 4.6], [-1.57, 30, 9, 3.8]].forEach(([ang, h, len, wid]) => fid(a, by - h, ang, len, wid)); });
        break;
      }
      case 'plant7': {   // 多肉植物架（2×1 靠牆；第二版，審稿：盆和植物太小像一堆雜物）：三層小木架，一層比一層往後退；每層兩個陶土小盆（盆口一條亮、下緣一條暗），種 5×3 的蓮座多肉（中心最亮、一圈尖葉往外伸，藍綠、紫、翠綠，兩盆葉尖帶粉紅），一盆直立小仙人掌（白刺點）
        const wd = '#b07f50', fw = sh(wd, -.1);
        [[.08, .2], [W - .2, W - .08]].forEach(([u0, u1]) => { B(u0, .08, u1, .26, 0, 25, fw); B(u0, H - .48, u1, H - .32, 0, 17, fw); B(u0, H - .28, u1, H - .1, 0, 9, fw); });
        const sh3 = [[.1, H - .1, 7.6], [.1, H - .3, 15.6], [.08, H - .5, 23.6]];
        sh3.forEach(([v0, v1, z]) => { const s0 = B(.06, v0, W - .06, v1, z, z + 1.2, wd); D(s0, '+v', .06, W - .06, z, z + .5, sh(wd, -.2)); T(s0, .06, v1 - .06, W - .06, v1, sh(wd, .15)); });
        const KIND = [[['r', '#7fb0a8', '#d0ece6', '#e88a9a'], ['r', '#3f9a5a', '#a8e8b0', null]], [['r', '#9a7ab0', '#e0c8f0', null], ['c']], [['r', '#3f9a5a', '#a8e8b0', '#e88a9a'], ['r', '#7fb0a8', '#d0ece6', null]]];
        KIND.forEach((row, ri) => { const [v0, v1, z0] = sh3[ri], z = z0 + 1.2, vm = (v0 + v1) / 2 + .05; parts.push({ t: 'fn', u0: .1, v0, u1: W - .1, v1, z0: z, z1: z + 8, u: W / 2, v: vm, z, draw: (x, a, b2, n2, P) => {
          row.forEach(([kind, c1, c2, tip], i) => { const p = P(i ? 1.42 : .58, vm, z).map(Math.round), px = p[0], py = p[1] - 1, pc = '#c96f4a', f = (dx, dy, c) => { x.fillStyle = c; x.fillRect(px + dx, py + dy, 1, 1); };
            for (let dx = -2; dx < 2; dx++) { f(dx, -2, sh(pc, .25)); f(dx, -1, pc); f(dx, 0, sh(pc, -.3)); } f(-2, -1, sh(pc, .12));
            if (kind === 'c') { for (let dy = -7; dy <= -3; dy++) { f(-1, dy, '#6aa85a'); f(0, dy, '#3f7a36'); } f(-1, -8, '#7cc068'); f(0, -8, '#4f8a3e'); [[-2, -6], [1, -5], [-2, -4], [1, -7]].forEach(([dx, dy]) => f(dx, dy, '#f6f3ec')); return; }
            const t2 = tip || c1; f(0, -5, t2); f(-2, -4, t2); f(2, -4, t2); f(-1, -4, sh(c1, .12)); f(0, -4, c2); f(1, -4, c1); f(-1, -3, c1); f(0, -3, sh(c1, .06)); f(1, -3, sh(c1, -.18)); f(-2, -3, sh(c1, -.1)); f(2, -3, sh(c1, -.25)); }); } }); });
        break;
      }
      case 'plant8': {   // 發財樹（1×1；第二版，審稿：葉子擠成一團綠球）：金色圓盆，三股編成辮子的樹幹（一股前一股後、前面亮後面暗），中段一條紅緞帶打蝴蝶結；樹冠分成四簇、高低不同、簇和簇之間透出背景，每簇一片掌狀葉（中心放射五片小葉、左上亮右下暗），細葉柄連回樹幹頂端
        pot(.5, .5, .3, 7, '#c9a24a');
        FN(.5, .5, 7, 40, (x, a, b2) => { const by = b2 - 1, H2 = 21;
          const px = (i, y) => a + Math.round(1.6 * Math.sin(y * .55 + i * 2.094)), fr = (i, y) => Math.cos(y * .55 + i * 2.094) > 0;
          for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 3; i++) for (let y = 0; y < H2; y++) { const f = fr(i, y); if ((pass === 0) === f) continue; x.fillStyle = f ? (i === 0 ? '#b0a078' : '#a09068') : '#5e5240'; x.fillRect(px(i, y), by - y, 1, 1); if (f) { x.fillStyle = '#8a7a5a'; x.fillRect(px(i, y) + 1, by - y, 1, 1); } }
          const ry = by - 7; x.fillStyle = '#c8322a'; x.fillRect(a - 2, ry, 5, 1); x.fillStyle = '#e8604c'; x.fillRect(a - 2, ry, 2, 1);
          x.fillStyle = '#c8322a'; [[-4, -1], [-3, -1], [-4, 0], [-3, -2], [3, -1], [4, -1], [4, 0], [3, -2], [-2, 1], [-3, 2], [-3, 3], [2, 1], [3, 2], [3, 3]].forEach(([dx, dy]) => x.fillRect(a + dx, ry + dy, 1, 1)); x.fillStyle = '#e8604c'; x.fillRect(a - 4, ry - 1, 1, 1); x.fillRect(a + 3, ry - 2, 1, 1); x.fillStyle = '#8f2c24'; x.fillRect(a - 1, ry, 2, 1); x.fillRect(a - 1, ry + 1, 1, 1);
          const top = by - H2; x.fillStyle = '#8a7a5a'; x.fillRect(a, top, 1, 2);
          [[-7, -2], [6, -4], [-3, -10], [4, -12]].forEach(([dx, dy]) => { const cx = a + dx, cy = top + dy; line(x, a, top, cx, cy, '#6a5a3a');
            [-2.75, -2.15, -1.57, -.99, -.39].forEach(ang => { const ca = Math.cos(ang), sa = Math.sin(ang); for (let s2 = 1; s2 <= 4; s2++) { const lx = Math.round(cx + ca * s2), ly = Math.round(cy + sa * s2), up = ca < -.2 || (sa < -.9 && s2 < 3); x.fillStyle = up ? '#7cc060' : ca > .2 ? '#2f6a2a' : '#4f9a40'; x.fillRect(lx, ly, 1, 1); if (s2 === 2 || s2 === 3) { x.fillStyle = up ? '#5eaa4a' : '#3f7a36'; x.fillRect(lx + (Math.abs(sa) > .7 ? 1 : 0), ly + (Math.abs(sa) > .7 ? 0 : 1), 1, 1); } } });
            x.fillStyle = '#9cd07a'; x.fillRect(cx, cy, 1, 1); }); });
        break;
      }
      // ===== 2026-12-04 一般家具擴充・第 5 批：廚房、樂器（掛畫在 FIXPIC） =====
      case 'kitchen7': {   // 微波爐小櫃（1×1 靠牆）：一個小矮櫃（一扇門、上面一個抽屜），櫃上一台銀色微波爐——左邊三分之二是深色玻璃門（一條斜反光）、右邊控制面板（一小排按鍵、上面綠色數字時鐘，晚上亮）、門把一條
        const wd = C.wood, mw = '#d6dadb';
        B(.12, .16, .88, .82, 0, 1.4, sh(wd, -.35), { grain: false });
        const b = B(.08, .1, .92, .86, 1.4, 14, wd); D(b, '+v', .14, .86, 10.2, 13.2, sh(wd, .06)); D(b, '+v', .14, .86, 9.4, 10.2, sh(wd, -.25)); D(b, '+v', .14, .86, 2.2, 9.4, sh(wd, .06)); D(b, '+v', .7, .76, 4.6, 7.6, C.a === '白' ? '#8e8a84' : '#5e3c22'); D(b, '+v', .42, .58, 11.4, 12, C.a === '白' ? '#8e8a84' : '#5e3c22');
        B(.05, .07, .95, .88, 14, 15, sh(wd, .1), { grain: false });
        const m = B(.12, .14, .88, .76, 15, 23, mw, { grain: false }); T(m, .12, .14, .88, .2, '#eef0f0');
        D(m, '+v', .14, .58, 15.8, 22.2, '#a8adb0'); D(m, '+v', .2, .52, 16.6, 21.4, '#25272b'); D(m, '+v', .26, .3, 18, 21, '#4a4f53'); D(m, '+v', .53, .58, 16.6, 21.4, '#5a5f63'); D(m, '+v', .53, .58, 20.4, 21.4, '#eef0f0');   // 第二版審稿（白款像烘碗機）：玻璃門深一點、一圈銀框、旁邊一條直把手
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) D(m, '-v', .3 + i * .14, .38 + i * .14, 18 + j * 2, 19 + j * 2, '#8e9396'); D(m, '-v', .78, .82, 15, 17, '#25272b'); D(b, '-v', .78, .82, 0, 14, '#25272b');   // 背面：散熱孔、一條黑電線垂到地上
        D(m, '+v', .64, .84, 16.2, 21.8, '#c3c8c9'); DG(m, '+v', .67, .81, 20, 21.2, '#7fe08a'); for (let z = 16.8; z < 19.6; z += 1.4) { D(m, '+v', .67, .72, z, z + .7, '#8e9396'); D(m, '+v', .76, .81, z, z + .7, '#8e9396'); }
        if (rot === 0 || rot === 3) L(.74, .9, 20, 'bulb'); break;
      }
      case 'kitchen8': {   // 烤箱（1×1 靠牆；第二版，審稿：又高又窄像燒柴爐、小冰箱）：下面一個跟微波爐小櫃一樣的矮櫃，上面一台寬扁的小烤箱（寬比高約 1.6:1，奶油白／薄荷綠）——正面左三分之二是門（深色玻璃窗、裡面上下兩條橘色加熱管和一盤小麵包、窗上一條銀色橫把手），右三分之一控制區（兩顆旋鈕、左上一顆亮點）；晚上窗口透橘光（背對牆時地上不打光）；背面一塊散熱孔、一條黑電線垂到地上
        const bd = C.a === '薄荷綠' ? '#a8d0c0' : '#efe6d0', wd = WOOD.胡桃木, front = rot === 0 || rot === 3;   // 第三版：矮櫃改胡桃木、上面一格放吐司的小抽屜（跟微波爐小櫃分得開）
        B(.12, .16, .88, .82, 0, 1.4, sh(wd, -.35), { grain: false });
        const cb = B(.08, .1, .92, .86, 1.4, 14, wd); D(cb, '+v', .14, .86, 2.2, 8.6, sh(wd, .08)); D(cb, '+v', .14, .86, 8.6, 9.4, sh(wd, -.3)); D(cb, '+v', .14, .86, 9.4, 13.4, sh(wd, .2)); D(cb, '+v', .2, .8, 10.2, 12.6, sh(wd, .04)); D(cb, '+v', .44, .56, 11, 11.8, '#d4a83c'); D(cb, '+v', .7, .76, 4, 6.6, '#d4a83c'); D(cb, '-v', .78, .82, 0, 14, '#25272b');
        B(.05, .07, .95, .88, 14, 15, sh(wd, .1), { grain: false });
        const o = B(.1, .16, .9, .78, 15, 22, bd, { grain: false }); T(o, .1, .16, .9, .78, sh(bd, .12)); D(o, '+v', .1, .9, 15, 15.6, sh(bd, -.25));
        D(o, '+v', .14, .62, 15.8, 20.2, '#2f3236'); DGW(o, '+v', .18, .58, 16.4, 19.6, '#33302f'); DGW(o, '+v', .18, .58, 19, 19.6, '#6a3426'); DGW(o, '+v', .18, .58, 16.4, 17, '#6a3426'); [.26, .38, .5].forEach(u => D(o, '+v', u, u + .06, 17.2, 18.2, '#5e4634'));   // 第三版：白天玻璃窗深色、加熱管只是暗橘紅細線，晚上才透橘光
        D(o, '+v', .16, .6, 20.6, 21.3, '#c3c8c9'); D(o, '+v', .16, .6, 21, 21.3, '#eef0f0');
        [[18.6, 20.6], [16, 18]].forEach(([z0, z1]) => { D(o, '+v', .7, .82, z0, z1, '#5a5650'); D(o, '+v', .7, .75, z1 - 1, z1, '#eef0f0'); });
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) D(o, '-v', .3 + i * .14, .38 + i * .14, 17 + j * 2, 18 + j * 2, sh(bd, -.35)); D(o, '-v', .78, .82, 15, 17, '#25272b');
        if (front) L(.38, .95, 18, 'dim'); break;
      }
      case 'kitchen9': {   // 中島（4×2，直放橫放）：款式色的下櫃（靠鏡頭那一面兩格兩格的嵌板門、一條踢腳），上面一整片厚的白色大理石檯面（灰色彎曲石紋、零星一條淡金紋，側面看得到石頭的厚度和紋路接下來），坐的那一邊檯面往外凸一點；檯面上一個不鏽鋼水槽和鵝頸水龍頭、一碗檸檬、一個插花小瓶
        const cab = C.a === '深藍' ? '#34476e' : C.a === '胡桃木' ? WOOD.胡桃木 : '#ece7dc', ms = '#f1eee8', vg = '#b8b2a8', vl = '#d6d0c6';
        const b = B(.12, .16, W - .12, H - .4, 0, 14, cab, { grain: C.a === '胡桃木' });
        ['+v', '-v'].forEach(fc => { D(b, fc, .12, W - .12, 0, 1.2, sh(cab, -.3)); for (let i = 0; i < 4; i++) { const a0 = .2 + i * (W - .4) / 4, a1 = a0 + (W - .4) / 4 - .08; D(b, fc, a0, a1, 1.8, 13.2, sh(cab, -.14)); D(b, fc, a0 + .08, a1 - .08, 2.8, 12.2, sh(cab, .06)); D(b, fc, a0 + .1, a1 - .08, 11.4, 12.2, sh(cab, .16)); } });
        ['+u', '-u'].forEach(fc => { D(b, fc, .16, H - .4, 0, 1.2, sh(cab, -.3)); D(b, fc, .24, H - .48, 1.8, 13.2, sh(cab, -.1)); });
        ['+v', '-v'].forEach(fc => D(b, fc, .12, W - .12, 13, 14, sh(cab, -.4))); ['+u', '-u'].forEach(fc => D(b, fc, .16, H - .4, 13, 14, sh(cab, -.4)));   // 第二版審稿：檯面底下壓一條深色陰影線，白款的檯面和櫃身才分得開
        const tp = B(0, 0, W, H, 14, 16.4, ms, { grain: false });
        ['+v', '-v'].forEach(fc => { D(tp, fc, 0, W, 14, 15, '#c9c3b7'); [[.4, .7, 15], [.7, .95, 16], [1.6, 1.9, 16], [1.9, 2.3, 15], [3.0, 3.3, 15], [3.3, 3.5, 14]].forEach(([a0, a1, z]) => D(tp, fc, a0, a1, z, z + 1, vg)); });   // 側面 2px 厚，石紋接到側面
        ['+u', '-u'].forEach(fc => { D(tp, fc, 0, H, 14, 15, '#c9c3b7'); [[.4, .75, 16], [.75, 1.0, 15]].forEach(([a0, a1, z]) => D(tp, fc, a0, a1, z, z + 1, vg)); });
        parts.push({ t: 'fn', u0: 0, v0: 0, u1: W, v1: H, z0: 16.4, z1: 26, u: W / 2, v: H / 2, z: 16.4, hit: hitR(0, 0, W, H, 26), draw: (x, a, b2, n2, P) => { const z = 16.4, r = p => p.map(Math.round);   // 檯面上的石紋和東西合成一個零件（分開的小零件會跟檯面排前後繞圈）
          const vein = (f, c, u0, u1) => { let pr = null; for (let u = u0; u <= u1 + .001; u += .04) { const v = f(u); if (v < .06 || v > H - .06) { pr = null; continue; } const p = r(P(u, v, z)); if (pr) line(x, pr[0], pr[1], p[0], p[1], c); pr = p; } };
          vein(u => .35 + u * .32 + .12 * Math.sin(u * 2.6), vg, .1, W - .1); vein(u => 1.6 - u * .28 + .08 * Math.sin(u * 3.4 + 1), vl, .2, W - .2); vein(u => .9 + .3 * Math.sin(u * 1.7 + 2), vl, 1.6, W - .1); vein(u => 1.45 + u * .05 + .06 * Math.sin(u * 4), '#d9c89a', .3, 1.6);
          poly(x, ring(P, 2.95, .62, .42, .26, z, 6), '#8e9396'); poly(x, ring(P, 2.95, .62, .36, .2, z, 6), '#5a5f63'); poly(x, ring(P, 2.95, .66, .3, .14, z - .5, 6), '#6e7377'); { const d0 = r(P(2.95, .62, z)); x.fillStyle = '#3d4246'; x.fillRect(d0[0], d0[1], 1, 1); }
          const f0 = r(P(2.95, .3, z)), f1 = r(P(2.95, .3, z + 7)), f2 = r(P(2.95, .5, z + 6)); x.fillStyle = '#8e9396'; x.fillRect(f0[0] - 1, f0[1] - 1, 3, 2); line(x, f0[0], f0[1], f1[0], f1[1], '#c3c8c9'); line(x, f1[0], f1[1], f2[0], f2[1], '#e3e6e7'); line(x, f0[0] + 1, f0[1], f1[0] + 1, f1[1], '#8e9396');
          poly(x, ring(P, 1.25, 1.05, .32, .32, z), '#f8f6f0'); poly(x, ring(P, 1.25, 1.05, .25, .25, z + 1.6), '#e9e1cf'); [[-.1, -.05], [.08, -.08], [0, .08], [-.12, .1], [.12, .07]].forEach(([du, dv], i) => { const p = r(P(1.25 + du, 1.05 + dv, z + 2.4)); x.fillStyle = '#f2d24a'; x.fillRect(p[0] - 1, p[1] - 1, 2, 2); x.fillStyle = '#fbe98a'; x.fillRect(p[0] - 1, p[1] - 1, 1, 1); });
          const vp = r(P(.55, .55, z)); vase(x, vp[0], vp[1] + 1); } });
        break;
      }
      case 'music2': {   // 吉他架（1×1；第二版，審稿：吉他連架子比窗戶還高、音孔和琴橋像一張「-_-」臉）：黑色 A 字吉他架上立著一把木吉他（縮小到約六成五）——下大上小的葫蘆形琴身（深色滾邊）、一個深色圓音孔、下方一條短琴橋，琴頸跟琴身差不多長（幾條琴格、一條白琴弦），琴頭上兩排弦鈕；日落色款琴身中間亮橘往外漸暗
        const sun = C.a === '日落色';
        FN(.5, .52, 0, 26, (x, a, b2) => { const by = b2 - 1;
          line(x, a - 3, by + 1, a - 1, by - 5, '#30353a'); line(x, a + 3, by + 1, a + 1, by - 5, '#30353a'); line(x, a, by + 2, a, by - 4, '#4a4f53'); x.fillStyle = '#30353a'; x.fillRect(a - 3, by - 3, 7, 1);
          const body = (yy, xx) => ((xx) / 4.7) ** 2 + ((yy + 4.3) / 4.3) ** 2 <= 1 || ((xx) / 3.6) ** 2 + ((yy + 10.2) / 3.2) ** 2 <= 1 || (Math.abs(xx) <= 2.9 && yy <= -4.3 && yy >= -10.2);   // 第三版：琴身放大、琴頸縮短（琴頸加琴頭跟琴身差不多長）
          for (let yy = -14; yy <= 0; yy++) for (let xx = -6; xx <= 6; xx++) { if (!body(yy, xx)) continue; const edge = !body(yy, xx - 1) || !body(yy, xx + 1) || !body(yy - 1, xx) || !body(yy + 1, xx), d = Math.hypot(xx / 4.7, (yy + 6) / 7);
            x.fillStyle = edge ? '#5a3418' : sun ? (d < .35 ? '#f0b050' : d < .6 ? '#d87a30' : d < .8 ? '#a84a22' : '#6a2a16') : (xx < -1 ? '#e6bc72' : xx > 1 ? '#c8944c' : '#d8a85e'); x.fillRect(a + xx, by - 2 + yy, 1, 1); }
          x.fillStyle = '#2a1a10'; x.fillRect(a - 1, by - 2 - 9, 2, 3); x.fillRect(a - 2, by - 2 - 8, 4, 1); x.fillStyle = '#4a2a14'; x.fillRect(a - 1, by - 2 - 3, 3, 1);
          for (let yy = -22; yy <= -14; yy++) { x.fillStyle = (yy + 22) % 3 === 0 ? '#c3c8c9' : '#7a4a26'; x.fillRect(a - 1, by - 2 + yy, 2, 1); }
          x.fillStyle = '#e8e4da'; x.fillRect(a, by - 2 - 23, 1, 20);
          for (let yy = -26; yy <= -23; yy++) { x.fillStyle = '#5a3418'; x.fillRect(a - 1, by - 2 + yy, 3, 1); } [[-2, -26], [-2, -24], [2, -25], [2, -23]].forEach(([xx, yy]) => { x.fillStyle = '#c3c8c9'; x.fillRect(a + xx, by - 2 + yy, 1, 1); }); });
        break;
      }
      case 'music3': {   // 爵士鼓（2×2，四個方向，大鼓鼓面朝 +v、鼓椅在 -v）：中間一顆橫躺的大鼓（款式色鼓身、白色鼓面、銀色鼓框、鼓面中間一個小圓標誌）、大鼓上兩顆通鼓、右後一顆落地通鼓（三根腳）、左邊一顆小鼓（白鼓面、銀邊、鼓架）、左前一組腳踏鈸（上下兩片金色銅鈸）、左後和右前兩片架起來的大銅鈸（中間一顆鈸帽），後面一張圓鼓椅
        const pearl = C.a === '白珍珠', sc = C.a === '黑' ? CHAR : pearl ? '#ece7dc' : '#b8322a', ol = '#a8a092', hd = '#f3f1ea', ch = '#c3c8c9', cd = '#8e9396', gd = '#d4a83c', gl = '#f0d070', front = rot === 0 || rot === 3;
        parts.push({ t: 'fn', u0: .05, v0: .05, u1: W - .05, v1: H - .05, z0: 0, z1: 30, u: W / 2, v: H / 2, z: 0, hit: hitR(0, 0, W, H, 30), draw: (x, a, b2, n2, P) => { const r = p => p.map(Math.round), its = [];
          poly(x, [P(.08, .08, 0), P(W - .08, .08, 0), P(W - .08, H - .08, 0), P(.08, H - .08, 0)], '#7a7066'); poly(x, [P(.16, .16, .2), P(W - .16, .16, .2), P(W - .16, H - .16, .2), P(.16, H - .16, .2)], '#8a8076');   // 鼓底下一塊灰色地墊（每個顏色都看得到）
          const stand = (u, v, z1) => { const p0 = r(P(u, v, 0)), p1 = r(P(u, v, z1)); line(x, p0[0], p0[1], p1[0], p1[1], cd); [[-.1, .06], [.1, .06], [0, -.1]].forEach(([du, dv]) => { const q = r(P(u + du, v + dv, 0)), m = r(P(u, v, 3)); line(x, m[0], m[1], q[0], q[1], cd); }); };
          const cym = (u, v, z, rr) => { stand(u, v, z); poly(x, ring(P, u, v, rr, rr, z), '#a8842c'); poly(x, ring(P, u, v - .02, rr * .92, rr * .92, z + .3), gd); poly(x, ring(P, u, v - .02, rr * .5, rr * .5, z + .3), gl); const c0 = r(P(u, v, z + .6)); x.fillStyle = '#a8842c'; x.fillRect(c0[0] - 1, c0[1], 2, 1); x.fillStyle = gl; x.fillRect(c0[0] - 1, c0[1] - 1, 1, 1); };
          const drum = (u, v, rr, z0, z1) => { const pts = ring(P, u, v, rr, rr, z0), xs = pts.map(p => p[0]), xl = Math.round(Math.min(...xs)) - 1, xr = Math.round(Math.max(...xs)), yb = P(u, v, z0)[1];   // 第二版審稿（白珍珠糊成一堆白桶子）：每顆鼓外輪廓一圈暖灰、鼓身右邊深一階、中間一條銀色鼓圈、左上一顆粉紫珍珠亮點
            ext(x, P, u, v, rr, rr, z0, z1, sc, { top: hd, dk: pearl ? -.2 : -.22 }); const mid = Math.round((z0 + z1) / 2); ring(P, u, v, rr, rr, mid).forEach(([px, py]) => { if (py > P(u, v, mid)[1]) { x.fillStyle = ch; x.fillRect(Math.round(px), Math.round(py), 1, 1); } });
            poly(x, ring(P, u, v, rr, rr, z1), ch); poly(x, ring(P, u, v, rr * .86, rr * .86, z1), hd); ring(P, u, v, rr, rr, z0 + .6).forEach(([px, py]) => { if (py > yb) { x.fillStyle = pearl ? ol : sh(sc, -.3); x.fillRect(Math.round(px), Math.round(py), 1, 1); } });
            if (pearl) { const t0 = P(u, v, z1)[1], h2 = Math.round(yb - t0); x.fillStyle = ol; x.fillRect(xl, Math.round(t0), 1, h2 + 1); x.fillRect(xr, Math.round(t0), 1, h2 + 1); x.fillStyle = '#e4d6ec'; x.fillRect(xl + 2, Math.round(t0) + 2, 1, 1); } else { const t0 = P(u, v, z1)[1]; x.fillStyle = sh(sc, .25); x.fillRect(xl + 1, Math.round(t0) + 1, 1, Math.max(1, Math.round(yb - t0) - 2)); } };
          its.push({ u: 1, v: .28, f: () => { stand(1, .28, 9); ext(x, P, 1, .28, .22, .22, 9, 11, '#30353a', { top: '#4a4f53' }); } });
          its.push({ u: 1, v: 1.2, f: () => { const fr = P(1, 1.6, 7)[1] > P(1, 1.5, 7)[1], vs = []; for (let v = .9; v <= 1.5001; v += .04) vs.push(v); if (!fr) vs.reverse();
            [[.72, 1.42], [1.28, 1.42]].forEach(([u, v]) => { const q0 = r(P(u, v, 3)), q1 = r(P(u + (u < 1 ? -.12 : .12), v + .08, 0)); line(x, q0[0], q0[1], q1[0], q1[1], cd); });
            vs.forEach((v, i) => { const last = i === vs.length - 1, first = i === 0; wallDisc(x, P, 1, v, 7.2, 7.4, 7.2, (ex, ez, e) => { if (!last) { if (e <= .82) return null; if (pearl && e > .95) return ol; if (Math.abs(i - vs.length / 2) < 1) return ch; return ex < -.3 ? sh(sc, pearl ? .06 : .16) : ex > .3 ? sh(sc, pearl ? -.18 : -.24) : sc; } if (e > .96 && pearl) return ol; if (e > .88) return ch; if (e > .8) return sc;   // 鼓面（第二版審稿：紅款鼓面的紅點像血跡）：乾淨白鼓面、上緣一圈亮、下緣一圈灰、中間一個圓圈 logo（中心一顆金點）
              if (e < .025) return '#e8c35a'; if (e > .07 && e < .16) return C.a === '黑' ? '#5a5650' : pearl ? '#8e8a92' : '#c8432f'; if (e > .66) return ez > .2 ? '#ffffff' : ez < -.2 ? '#d6d0c4' : hd; return hd; }); }); } });
          its.push({ u: .45, v: .78, f: () => { stand(.45, .78, 11); drum(.45, .78, .24, 11, 14); } });
          its.push({ u: 1.62, v: .62, f: () => { [[-.2, .14], [.2, .14], [0, -.22]].forEach(([du, dv]) => { const q0 = r(P(1.62 + du * .8, .62 + dv * .8, 6)), q1 = r(P(1.62 + du * 1.2, .62 + dv * 1.2, 0)); line(x, q0[0], q0[1], q1[0], q1[1], cd); }); drum(1.62, .62, .27, 5, 12); } });
          its.push({ u: 1, v: 1.05, f: () => { drum(.8, 1.05, .17, 14.6, 17.4); drum(1.2, 1.05, .17, 14.6, 17.4); } });
          its.push({ u: .3, v: 1.15, f: () => { stand(.3, 1.15, 18); poly(x, ring(P, .3, 1.15, .22, .22, 18), '#a8842c'); poly(x, ring(P, .3, 1.15, .2, .2, 18.6), gd); poly(x, ring(P, .3, 1.15, .22, .22, 19.6), '#a8842c'); poly(x, ring(P, .3, 1.15, .2, .2, 20.2), gl); const q = r(P(.3, 1.15, 20.6)); x.fillStyle = cd; x.fillRect(q[0], q[1] - 3, 1, 3); } });
          its.push({ u: .35, v: .35, f: () => cym(.35, .35, 25, .32) });
          its.push({ u: 1.72, v: 1.5, f: () => cym(1.72, 1.5, 22, .34) });
          its.sort((p, q) => P(p.u, p.v, 0)[1] - P(q.u, q.v, 0)[1]).forEach(it => it.f()); } });
        break;
      }
    }
    return { parts, lights, C };
  }
  const nt = (night, a, b) => night ? a : b;

  // 盒子在房間格子裡的範圍、看得到的面
  function worldBox(p, tf) {
    const pts = [tf(p.u0, p.v0), tf(p.u1, p.v0), tf(p.u0, p.v1), tf(p.u1, p.v1)];
    return { x0: Math.min(...pts.map(q => q[0])), x1: Math.max(...pts.map(q => q[0])), y0: Math.min(...pts.map(q => q[1])), y1: Math.max(...pts.map(q => q[1])), z0: p.z0, z1: p.z1 };
  }
  // 誰在後面：x 或 y 完全在前面那個的後面，或疊在一起時看高度、再看中心
  function behind(a, b) {
    if (a.x1 <= b.x0 + 1e-6) return true; if (b.x1 <= a.x0 + 1e-6) return false;
    if (a.y1 <= b.y0 + 1e-6) return true; if (b.y1 <= a.y0 + 1e-6) return false;
    if (a.z1 <= b.z0 + 1e-6) return true; if (b.z1 <= a.z0 + 1e-6) return false;
    return (a.x0 + a.x1 + a.y0 + a.y1) < (b.x0 + b.x1 + b.y0 + b.y1);
  }
  function depthSort(list) {   // 拓撲排序（n 小，兩兩比）
    const n = list.length, out = [], done = new Array(n).fill(false);
    for (let step = 0; step < n; step++) {
      let pick = -1;
      for (let i = 0; i < n && pick < 0; i++) { if (done[i]) continue; let ok = true; for (let j = 0; j < n; j++) if (j !== i && !done[j] && behind(list[j].wb, list[i].wb) && !behind(list[i].wb, list[j].wb)) { ok = false; break; } if (ok) pick = i; }
      if (pick < 0) { let best = -1, bv = Infinity; for (let i = 0; i < n; i++) if (!done[i]) { const v = list[i].wb.x0 + list[i].wb.y0; if (v < bv) { bv = v; best = i; } } pick = best; }
      done[pick] = true; out.push(list[pick]);
    }
    return out;
  }

  // 一組家具（餐桌＋椅子）的畫的順序（2026-11-27 第二輪：遠側的椅子、桌腳畫到桌面上面）：
  // 椅子各自一組（grp），在桌子中心後面的先畫、桌子、在前面的後畫；每一組裡面再照前後排
  // 靠牆家具背後那一整片板（神明桌的背屏、淋浴間的磁磚牆，2026-12-04）：朝鏡頭時（方向 0、3）一定最先畫，背對鏡頭時（方向 1、2，板在最前面）一定最後畫
  // 零件很多又小的時候兩兩比前後會繞圈，背板會被排到中間（第二輪審稿：貼南牆的神明桌，神龕畫在背屏前面）
  // frontPanel（2026-12-04 第 3 批，紅眠床正面的橫楣和布簾）反過來：朝鏡頭時最後畫、背對時最先畫。床頭板也標 backPanel（床頭在 -v）
  // topPanel（紅眠床的頂蓋）：不管朝哪邊都最後畫（蓋在整張床最上面）
  const backLast = (ord, rot) => { if (!ord.some(p => p.backPanel || p.frontPanel || p.topPanel)) return ord; const tp = ord.filter(p => p.topPanel), o2 = ord.filter(p => !p.topPanel), bp = o2.filter(p => p.backPanel), fp = o2.filter(p => p.frontPanel), rest = o2.filter(p => !p.backPanel && !p.frontPanel); return (rot === 1 || rot === 2 ? fp.concat(rest, bp) : bp.concat(rest, fp)).concat(tp); };
  function orderParts(list) {
    if (!list.some(p => p.grp)) return depthSort(list);
    const ctr = p => (p.wb.x0 + p.wb.x1 + p.wb.y0 + p.wb.y1) / 2, base = list.filter(p => !p.grp);
    if (!base.length) return depthSort(list);
    const mid = base.reduce((a, p) => a + ctr(p), 0) / base.length, groups = {};
    list.filter(p => p.grp).forEach(p => (groups[p.grp] = groups[p.grp] || []).push(p));
    const gs = Object.values(groups).map(g => ({ g, c: g.reduce((a, p) => a + ctr(p), 0) / g.length })).sort((a, b) => a.c - b.c), out = [];
    gs.filter(o => o.c < mid).forEach(o => out.push(...depthSort(o.g))); out.push(...depthSort(base)); gs.filter(o => o.c >= mid).forEach(o => out.push(...depthSort(o.g)));
    return out;
  }
  // 最暗收在 #30353a（第二輪：黑色款的右側、背板、腳還有幾處更暗）
  const LUM_MIN = 52;   // #30353a 的亮度（第三輪：照最亮那個色版算會漏掉 (42,47,51) 這種，改照亮度）
  const clampDark = c => { if (c[0] !== '#') return c; const a = hex(c); return a[0] * .3 + a[1] * .59 + a[2] * .11 < LUM_MIN ? '#30353a' : c; };
  // 影子只在底座下面的（立燈、弧形落地燈；第二輪：小圖底下一大塊菱形像墊了地磚）：自己座標的 [u0, v0, u1, v1]
  const PIECES = { sofa5: [[0, 0, 5, 2], [3, 2, 5, 4]], ot3: [[0, 0, 5, 1], [0, 1, 1, 4]] };   // L 形佔地拆成的兩塊（自己座標 [u0, v0, u1, v1]），跟規則的 cells 對得起來
  const SHADOW = { lamp2: [.25, .25, .75, .75], lamp3: [.12, .12, .78, .78], table7: [.7, .7, 3.3, 3.3], table8: [.5, .6, 5.5, 3.4], sofa5: [[0, 0, 5, 2], [3.3, 2, 5, 4]], ot3: [[0, 0, 5, 1], [0, 1, 1, 4]], bath4: [.25, .3, 2.75, 1.7], bath5: [.2, .2, 1.8, 1.8], old1: [.18, .25, .82, .8], old2: [.5, .5, 2.5, 2.5], old3: [.15, .15, .85, .85], ent2: [.2, .25, .8, .8], lamp5: [.25, .3, .75, .75], lamp6: [.2, .25, .8, .8], lamp7: [.15, .2, .85, .85], tv7: [-.05, 0, 2, 2], old5: [.25, .3, .75, .75], pet3: [.25, .3, .75, .75], g1: [.15, .15, .85, .85], g2: [.3, .3, 1.7, 1.7], g9: [.25, .25, 1.75, 1.75], g12: [.06, .2, 1.94, .8], g10: [.3, .3, 1.7, 1.7] };   // 2026-12-04 一般家具擴充：圓的東西影子只在底下
  const SH_ROUND = { bath4: 1, bath5: 1, old1: 1, old2: 1, old5: 1, pet3: 1, ent2: 1, tv7: 1, lamp5: 1, lamp6: 1, lamp7: 1, table12: 1, sofa7: 1, plant8: 1, plant6: 1, music2: 1, g2: 1, g9: 1, g10: 1 };   // 2026-12-04 審稿：圓的東西影子畫成橢圓（原本照方框畫成菱形）
  // 橢圓影子：自己座標（已經轉到房間格子）的方框 [x0, y0, x1, y1] 裡面的橢圓，往右下偏一點
  function shadowEll(x, iso, x0, y0, x1, y1, s2, col) { const cx = (x0 + x1) / 2 + s2, cy = (y0 + y1) / 2 + s2 * .7, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, pts = []; for (let k = 0; k < 32; k++) { const t = k / 32 * Math.PI * 2; pts.push(iso(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry)); } poly(x, pts, col); }
  X.FURN_KEYS.forEach(k => { if (X.FURN[k].staff) { SHADOW[k] = [.22, .3, .78, .72]; SH_ROUND[k] = 1; } });   // 雇員：腳下一小團橢圓的影子
  const shadowRects = k => { const s0 = SHADOW[k]; return s0 ? (Array.isArray(s0[0]) ? s0 : [s0]) : null; };   // L 型沙發（後 20 件審稿：整個 5×4 的影子連缺角也有）分兩塊   // 餐桌（第三輪：四角是空的，整格的影子像墊了一塊地毯）只在桌子下面
  // 展示櫃裡的藏品小圖：不要底下的台座（櫃子有層板），只取東西本身的範圍，面積平均縮到 10 格高以內，
  //   再把半透明的邊切乾淨（不到一半就透明、其餘不透明），畫在整數格上 → 顏色保留、邊是硬的（2026-11-30 藏品審稿）
  const miniCache = {};
  function collMini(key, d) {
    if (miniCache[key] || !COLL) return miniCache[key] || null;
    const src = document.createElement('canvas'); src.width = 24; src.height = 20; const sx = src.getContext('2d', { willReadFrequently: true }); sx.drawImage(COLL, d[0], d[1], 24, 20, 0, 0, 24, 20);
    const p = sx.getImageData(0, 0, 24, 20).data; let x0 = 24, y0 = 20, x1 = -1, y1 = -1;
    for (let j = 0; j < 20; j++) for (let i = 0; i < 24; i++) if (p[(j * 24 + i) * 4 + 3] > 100) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.min(9 / h, 10 / w, .6), ow = Math.max(1, Math.round(w * f)), oh = Math.max(1, Math.round(h * f));
    const out = document.createElement('canvas'); out.width = ow; out.height = oh; const ox = out.getContext('2d', { willReadFrequently: true });
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(src, x0, y0, w, h, 0, 0, ow, oh);
    const im = ox.getImageData(0, 0, ow, oh), q = im.data;
    for (let k = 0; k < q.length; k += 4) q[k + 3] = q[k + 3] < 115 ? 0 : 255;
    ox.putImageData(im, 0, 0); return (miniCache[key] = out);
  }
  // 一個盒子（屋內和商店小圖共用）：正面原色、右側暗、頂面亮。2026-11-27 家具審稿：
  // 頂面前緣一顆亮邊（跟家門口屋簷、欄杆一樣）、木頭色的大面畫幾條淡木紋、很淺的顏色右側再暗一點（不然在米白底上看不見）、玻璃四邊亮邊
  const lum = c => { const a = hex(c); return a[0] * .3 + a[1] * .59 + a[2] * .11; };
  function drawBox(x, iso, p, b, P, vis, onGlow) {
    const q = (pts, col) => poly(x, pts, clampDark(col)), ga = x.globalAlpha;
    const top = [iso(b.x0, b.y0, b.z1), iso(b.x1, b.y0, b.z1), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)];
    const fy = [iso(b.x0, b.y1, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)], fx = [iso(b.x1, b.y0, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x1, b.y0, b.z1)];
    const dk = p.dk != null ? p.dk : lum(p.col) > 200 ? -.22 : -.16, dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0;
    if (p.glass) x.globalAlpha = ga * (p.frost || .5);   // frost：霧面玻璃（淋浴間，2026-12-04）比較不透明
    q(fy, p.col); q(fx, sh(p.col, dk)); q(top, sh(p.col, .14));
    if (p.glass) { x.globalAlpha = ga; if (p.rim !== false) { q([iso(b.x0, b.y1, b.z1 - .8), iso(b.x1, b.y1, b.z1 - .8), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)], '#eef8fa'); q([iso(b.x1, b.y0, b.z1 - .8), iso(b.x1, b.y1, b.z1 - .8), iso(b.x1, b.y1, b.z1), iso(b.x1, b.y0, b.z1)], '#dcecf0'); } }   // rim: false：透明的板（屏風）不畫玻璃的亮邊
    if (p.grain) {   // 木紋：正面、右側各兩三條短線（夠大才畫），頂面順著長的那一邊
      const gc = sh(p.col, -.08), gt = sh(p.col, .06), seed = Math.round((b.x0 * 7 + b.y0 * 13 + b.z0) * 10);
      if (dz >= 5) { if (dx >= .8) for (let k2 = 0; k2 < (dx > 1.6 ? 3 : 2); k2++) { const zs = Math.round(b.z0 + dz * (.25 + .28 * k2) + (hash(seed, k2) - .5) * 2), xa = b.x0 + dx * hash(k2, seed) * .45, xb = Math.min(b.x1 - .05, xa + dx * (.3 + hash(seed + 1, k2) * .3)); q([iso(xa, b.y1, zs), iso(xb, b.y1, zs), iso(xb, b.y1, zs + 1), iso(xa, b.y1, zs + 1)], gc); }
        if (dy >= .8) for (let k2 = 0; k2 < 2; k2++) { const zs = Math.round(b.z0 + dz * (.3 + .35 * k2) + (hash(seed + 2, k2) - .5) * 2), ya = b.y0 + dy * hash(k2 + 5, seed) * .45, yb = Math.min(b.y1 - .05, ya + dy * (.3 + hash(seed + 3, k2) * .3)); q([iso(b.x1, ya, zs), iso(b.x1, yb, zs), iso(b.x1, yb, zs + 1), iso(b.x1, ya, zs + 1)], sh(gc, -.1)); } }
      if (dx * dy >= 1.2 && Math.min(dx, dy) >= .6) for (let k2 = 0; k2 < 3; k2++) { const f = .22 + .28 * k2 + (hash(seed + 4, k2) - .5) * .08, a0 = .1 + hash(k2, seed + 6) * .3, a1 = Math.min(.95, a0 + .3 + hash(seed + 7, k2) * .35);
        q(dx >= dy ? [iso(b.x0 + dx * a0, b.y0 + dy * f, b.z1), iso(b.x0 + dx * a1, b.y0 + dy * f, b.z1), iso(b.x0 + dx * a1, b.y0 + dy * f + .17, b.z1), iso(b.x0 + dx * a0, b.y0 + dy * f + .17, b.z1)]
          : [iso(b.x0 + dx * f, b.y0 + dy * a0, b.z1), iso(b.x0 + dx * f + .17, b.y0 + dy * a0, b.z1), iso(b.x0 + dx * f + .17, b.y0 + dy * a1, b.z1), iso(b.x0 + dx * f, b.y0 + dy * a1, b.z1)], gt); }
    }
    if (!p.glass && dx >= .25 && dy >= .25 && dz >= 2.5) { q([iso(b.x0, b.y1, b.z1 - 1), iso(b.x1, b.y1, b.z1 - 1), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)], sh(p.col, .22)); q([iso(b.x1, b.y0, b.z1 - 1), iso(b.x1, b.y1, b.z1 - 1), iso(b.x1, b.y1, b.z1), iso(b.x1, b.y0, b.z1)], sh(p.col, dk / 3)); }
    if (p.shine) { const [a, c] = iso((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z1); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(Math.round(a) - 2, Math.round(c), 4, 1); }
    (p.top || []).forEach(d => q([P(d.u0, d.v0, b.z1), P(d.u1, d.v0, b.z1), P(d.u1, d.v1, b.z1), P(d.u0, d.v1, b.z1)], d.col));
    (p.dec || []).forEach(d => { const n = vis(d.face); if (!n) return; let pts;
      if (d.face === '+v' || d.face === '-v') { const v = d.face === '+v' ? p.v1 : p.v0; pts = [P(d.a0, v, d.z0), P(d.a1, v, d.z0), P(d.a1, v, d.z1), P(d.a0, v, d.z1)]; }
      else { const u = d.face === '+u' ? p.u1 : p.u0; pts = [P(u, d.a0, d.z0), P(u, d.a1, d.z0), P(u, d.a1, d.z1), P(u, d.a0, d.z1)]; }
      q(pts, n === '+x' && d.col[0] === '#' ? sh(d.col, -.12) : d.col); if (d.glow && onGlow) onGlow(pts, d.glow); });   // rgba 的貼面（屏風的半透明竹片、透明的暖光記號）不調暗
    return [top, fy, fx];
  }
  // 展示櫃的玻璃（2026-11-27 審稿：一倍下看起來像空的木框）：淡淡一層、上緣和左緣一顆亮邊、兩條粗的斜反光
  // 2026-12-01 使用者：「展示櫃的燈怪怪的」→ 櫃子轉向（正面朝 +x）時，反光和夜裡的燈都還畫在 +y 那一面（側面的窄邊），變成側面一塊亮板。
  //   現在照正面朝哪邊畫：front 是正面的世界方向（'+y'／'+x'；背對鏡頭時傳 null，照舊畫在 +y）
  const caseFace = (iso, b, f) => f === '+x' ? (t, z) => iso(b.x1, b.y1 - t * (b.y1 - b.y0), z) : (t, z) => iso(b.x0 + t * (b.x1 - b.x0), b.y1, z);   // t：螢幕上由左到右 0～1
  function caseGlass(x, iso, b, front) {
    const q = (pts, col) => poly(x, pts, col), ga = x.globalAlpha, F = caseFace(iso, b, front), len = front === '+x' ? b.y1 - b.y0 : b.x1 - b.x0;
    x.globalAlpha = ga * .24; q([iso(b.x0, b.y1, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)], '#dff1f5'); q([iso(b.x1, b.y0, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x1, b.y0, b.z1)], '#cde6ec');
    x.globalAlpha = ga * .8; q([F(0, b.z1 - 1), F(1, b.z1 - 1), F(1, b.z1), F(0, b.z1)], '#f4fbfd'); q([F(0, b.z0), F(.07 / len, b.z0), F(.07 / len, b.z1), F(0, b.z1)], '#f4fbfd');
    x.globalAlpha = ga * .6; [[.18, .16], [.58, .08]].forEach(([f, w]) => { const w2 = w / len, sl = .22 / len; q([F(f, b.z0 + 2), F(f + w2, b.z0 + 2), F(f + w2 + sl, b.z1 - 2), F(f + sl, b.z1 - 2)], '#ffffff'); });
    x.globalAlpha = ga;
  }
  // 櫃子正面（+v）轉完朝世界哪邊
  const caseFront = rot => NORMAL['+v'][rot & 3];

  // ---------- 畫一間 ----------
  // opt.z 放大幾倍、opt.night、opt.ghost { k, c, rot, room, x, y, bad }、opt.hide（移動中那件不畫）、opt.canvas
  // opt.sel：多選選到的 id（地上描框）；opt.group { list: [{ id, key, c, at, rot }], bad }：整組搬的預覽（原本那幾件不畫）
  // ---------- 樓梯樣式（2026-12-04，規則的 STAIRS；整棟一起換）----------
  // stairDraw(c, iso, sty, fi, [bx, by, bw, bh], env)：fi 0 是一樓往上的樓梯，其他是往下的樓梯口
  // env：{ H 牆高, ns 夜裡提亮（沒有就原色）, night, emit(fn) 晚上亮光層要畫的（fn(ctx)）, rails { w, s, e } 哪幾邊要欄杆, cut 天花板切面的顏色 }
  // 第 0 種原木跟 2026-12-04 以前一模一樣（照搬 render 裡原本的 drawBlock）
  // 光從左上來：左邊、上面亮，右邊、前面暗；地上的影子往右下
  const STAIR_LT = { lantern: [16, '255,200,120', .42, '255,232,180'], torch: [18, '255,150,60', .48, '255,196,120'] };
  // 會亮的燈（和風紙燈、城堡火把）在房間裡的位置：[i, j, z（顆）, 種類]，給 render 打地上、牆上的光
  function stairLights(sty, fi, blk, H) {
    const [bx, by, bw, bh] = blk;
    if (fi !== 0) return [];   // 2026-12-04 第一輪審稿：二樓的紙燈、火把只有自己亮（亮光層），不往二樓地板打光（洞外那一角會多一團暖光）
    if (sty === 2) return [[bx + bw - .13, by + bh - .13, 26, 'lantern']];
    if (sty === 9) return [[bx + bw, by + bh * .725, H * .32, 'torch'], [bx + bw, by + bh * .275, H * .68, 'torch']];
    return [];
  }
  function stairDraw(c, iso, sty, fi, blk, env) {
    const [bx, by, bw, bh] = blk, H = env.H, ns = env.ns || (v => v), night = !!env.night, rails = env.rails || { w: true, s: true, e: true }, cut = env.cut || '#e9dfca';
    const n = Math.round(bh * 3), d = bh / n, st = H / n, [OX, OY] = iso(0, 0, 0);
    const Q = (pts, col) => poly(c, pts, ns(col));
    const dot = (px, py, col, w = 1, h = 1) => { c.fillStyle = ns(col); c.fillRect(Math.round(px), Math.round(py), w, h); };
    // 一顆一顆塗：fn(px, py) 回顏色（null 就不塗）
    const pix = (pts, fn) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; });
      for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { if (!inPoly(pts, px + .5, py + .5)) continue; const col = fn(px + .5, py + .5); if (col) { c.fillStyle = ns(col); c.fillRect(px, py, 1, 1); } } };
    const onTop = (px, py, zz) => { const a = (px - OX) / TW, b = (py + zz - OY) / TH; return [(a + b) / 2, (b - a) / 2]; };
    const onE = (px, py, X1) => { const j = X1 - (px - OX) / TW; return [j, OY + (X1 + j) * TH - py]; };
    const onS = (px, py, Y1) => { const i = Y1 + (px - OX) / TW; return [i, OY + (i + Y1) * TH - py]; };
    const faceS = (x0, x1, y, z0, z1) => [iso(x0, y, z0), iso(x1, y, z0), iso(x1, y, z1), iso(x0, y, z1)];
    const faceE = (x, y0, y1, z0, z1) => [iso(x, y0, z0), iso(x, y1, z0), iso(x, y1, z1), iso(x, y0, z1)];
    const faceT = (x0, x1, y0, y1, zz) => [iso(x0, y0, zz), iso(x1, y0, zz), iso(x1, y1, zz), iso(x0, y1, zz)];
    const box = (x0, x1, y0, y1, z0, z1, cT, cS, cE) => { Q(faceS(x0, x1, y1, z0, z1), cS); Q(faceE(x1, y0, y1, z0, z1), cE); Q(faceT(x0, x1, y0, y1, z1), cT); };
    const glowAt = (g, a, b, rad, col, al) => { g.save(); g.globalCompositeOperation = 'lighter'; g.translate(a, b); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(.55, `rgba(${col},${al * .45})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(-rad, -rad, rad * 2, rad * 2); g.restore(); };
    const zLine = y => (by + bh - y) / d * st;   // 一樓：踏面前緣連起來那條線的高度（最下面 0、最上面 H）
    const top2 = Math.max(1, Math.floor((H - 20) / st));   // 一樓的欄杆做到天花板下面為止

    // ---- 材質 ----
    const tzChip = (px, py, base) => { const h = hash(px | 0, (py | 0) + 77); if (h > .955) return ['#8a8478', '#f4f0e6', '#6f8a78', '#b08a5c'][Math.floor(hash(py | 0, px | 0) * 4)]; return h > .9 ? sh(base, -.05) : null; };   // 磨石子：碎石點
    const vein = (px, py) => { const v = (px * .55 + py + Math.sin(px * .3 + py * .07) * 2.2 + 300) % 13; if (v < .9) return '#bcb6ab'; if (v < 1.7 && hash(px >> 1, py >> 1) > .5) return '#d4cfc5'; return null; };   // 大理石：斜斜的灰紋
    const stoneE = (u, zz, base, jc) => { const row = Math.floor(zz / 5), off = row % 2 ? 4 : 0, uu = u + off; if (zz % 5 < 1 || uu % 8 < 1) return jc; const hb = hash(Math.floor(uu / 8) + 11, row + 5); return hb > .7 ? sh(base, .07) : hb < .25 ? sh(base, -.07) : null; };   // 城堡石牆：一列 5 顆高、一塊 8 顆長、上下錯開
    const BOOKS = ['#a8483a', '#5f80a8', '#7d9a8c', '#d4a83c', '#ece7dc', '#34476e', '#c9a98a', '#6e5a8a', '#b07f50', '#4f6b52'];
    const books = (u, zz) => {   // 書牆：u 沿著側面（顆）、zz 高度；每 11 顆一層、每 12 顆一格
      if (zz < 1.5 || zz % 11 < 1.2) return zz % 11 < .6 && zz > 1 ? '#a87650' : '#8a5a36';
      if (u % 12 < 1.4) return u % 12 < .7 ? '#a87650' : '#7a4e30';
      const r0 = Math.floor(zz / 11), b = Math.floor(u / 2), lz = zz % 11 - 1.2, hb = 5.6 + Math.floor(hash(b, r0 + 3) * 4);
      if (hash(b + 3, r0 + 5) > .86 || lz > hb) return lz > hb + 1.2 || hash(b + 3, r0 + 5) > .86 ? '#3e2c20' : '#4a3424';
      const col = BOOKS[Math.floor(hash(r0 + 9, b) * BOOKS.length)]; return Math.floor(u) % 2 ? sh(col, -.14) : lz > hb - 1 && hash(b, r0) > .5 ? sh(col, .25) : col; };

    // ---- 一樓：實心的一階一階（o.x0、o.x1 可以只佔一部分寬，溜滑梯用）----
    const solidUp = o => { const x0 = o.x0 != null ? o.x0 : bx, x1 = o.x1 != null ? o.x1 : bx + bw;
      for (let k = n - 1; k >= 0; k--) { const y0 = by + bh - (k + 1) * d, y1 = y0 + d, hz = (k + 1) * st, last = k === n - 1;
        if (o.before) o.before(k, y0, y1, hz, last);
        const RS = faceS(x0, x1, y1, Math.max(0, hz - st - .5), hz); Q(RS, o.riser); if (o.riserFx) pix(RS, (px, py) => { const [i, zz] = onS(px, py, y1); return o.riserFx(i, zz, k, px, py); });
        const SE = faceE(x1, y0, y1, 0, hz); Q(SE, o.side); if (o.sideFx) pix(SE, (px, py) => { const [j, zz] = onE(px, py, x1); return o.sideFx(j, zz, k, px, py, hz); });
        if (o.edge) Q(faceE(x1, y0, y1, hz - .8, hz), o.edge);
        const T = faceT(x0, x1, y0, y1, hz); Q(T, last ? cut : o.tread); if (!last && o.treadFx) pix(T, (px, py) => { const [i, j] = onTop(px, py, hz); return o.treadFx(i, j, k, px, py, y0, y1); });
        if (!last && o.nose) Q(faceS(x0, x1, y1, hz - 1, hz), o.nose);
        if (o.after) o.after(k, y0, y1, hz, last); } };
    // ---- 二樓：地上一個洞，樓梯從北邊往南走下去 ----
    const D2 = n * st + 8, hole = [iso(bx, by), iso(bx + bw, by), iso(bx + bw, by + bh), iso(bx, by + bh)];
    const holeIn = (o, steps) => { c.save(); c.beginPath(); hole.forEach((pt, i2) => i2 ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])); c.closePath(); c.clip();
      Q(hole, o.base);
      for (let k = 0; k < 6; k++) { const z0 = -k * D2 / 6, z1 = -(k + 1) * D2 / 6, f = k * .05;
        Q([iso(bx, by, z0), iso(bx, by + bh, z0), iso(bx, by + bh, z1), iso(bx, by, z1)], sh(o.wallW, f));
        Q([iso(bx, by, z0), iso(bx + bw, by, z0), iso(bx + bw, by, z1), iso(bx, by, z1)], sh(o.wallN, f)); }
      if (o.wallFx) o.wallFx();
      Q([iso(bx, by, 0), iso(bx + bw, by, 0), iso(bx + bw, by, -1), iso(bx, by, -1)], o.lip);
      steps(); c.restore();
      Q([iso(bx, by + bh), iso(bx + bw, by + bh), iso(bx + bw, by + bh, -1.5), iso(bx, by + bh, -1.5)], '#6e4528');
      Q([iso(bx + bw, by), iso(bx + bw, by + bh), iso(bx + bw, by + bh, -1.5), iso(bx + bw, by, -1.5)], '#5e3c22'); };
    const solidDown = (o, x0 = bx, x1 = bx + bw) => { for (let k = 0; k < n; k++) { const y0 = by + k * d, y1 = y0 + d, zt = -(k + 1) * st, f = -k * .025;
      const T = faceT(x0, x1, y0, y1, zt); Q(T, sh(o.tread, f)); if (o.treadFx) pix(T, (px, py) => { const [i, j] = onTop(px, py, zt); const v = o.treadFx(i, j, k, px, py, y0, y1); return v ? sh(v, f) : null; });
      const RS = faceS(x0, x1, y1, zt - st, zt); Q(RS, sh(o.riser, f)); if (o.riserFx) pix(RS, (px, py) => { const [i, zz] = onS(px, py, y1); const v = o.riserFx(i, zz - (zt - st), k, px, py); return v ? sh(v, f) : null; });
      if (o.nose) Q(faceS(x0, x1, y0, zt - .8, zt), sh(o.nose, f));
      if (o.after) o.after(k, y0, y1, zt, f); } };

    // ---- 欄杆 ----
    // 一樓：沿著樓梯的一邊（sx），每 every 階一根，做到天花板下面
    const postsUp = (sx, every, post) => { for (let k = 0; k < top2; k += every) post(sx, by + bh - (k + .5) * d, (k + 1) * st, k); };
    const railLine = (x0, y0, z0, x1, y1, z1, cB, cT, th = 2) => { Q([iso(x0, y0, z0), iso(x1, y1, z1), iso(x1, y1, z1 + th), iso(x0, y0, z0 + th)], cB); Q([iso(x0, y0, z0 + th), iso(x1, y1, z1 + th), iso(x1, y1, z1 + th + .8), iso(x0, y0, z0 + th + .8)], cT); };
    const handUp = (sx, cB, cT, hgt = 18, th = 2) => railLine(sx, by + bh - .5 * d, st + hgt, sx, by + bh - (top2 - .5) * d, top2 * st + hgt, cB, cT, th);
    const pole = (px, py, z0, hz, col, w2 = .04) => Q([iso(px - w2, py, z0), iso(px + w2, py, z0), iso(px + w2, py, z0 + hz), iso(px - w2, py, z0 + hz)], col);
    // 二樓：洞的三邊（貼牆那邊不用；北邊是入口）
    const sides2 = () => { const L = []; if (rails.w) L.push([bx, by + .1, bx, by + bh]); if (rails.s) L.push([bx, by + bh, bx + bw, by + bh]); if (rails.e) L.push([bx + bw, by + .1, bx + bw, by + bh]); return L; };
    // o：post 柱子顏色（或 k => 顏色）、cB／cT 扶手、gap 柱距（格）、z0 柱子從多高開始、h 扶手高、th 扶手粗、bottom 下橫桿顏色、knob 每段中間加的東西
    const rail2 = (x0, y0, x1, y1, o) => { const L2 = Math.hypot(x1 - x0, y1 - y0), m2 = Math.max(1, Math.round(L2 / (o.gap || .25))), z0 = o.z0 || 0, h = o.h || 18.5;
      for (let k = 0; k <= m2; k++) { const px = x0 + (x1 - x0) * k / m2, py = y0 + (y1 - y0) * k / m2; pole(px, py, z0, h - z0, typeof o.post === 'function' ? o.post(k) : o.post, k === 0 || k === m2 ? .08 : .045); if (o.knob && k < m2) o.knob(px, py, (x1 - x0) / m2, (y1 - y0) / m2, k); }
      if (o.bottom) railLine(x0, y0, z0 + .6, x1, y1, z0 + .6, o.bottom, o.bottom, .6);
      railLine(x0, y0, h, x1, y1, h, o.cB, o.cT, o.th || 1.5); };

    // ================= 第 0 種：原木（照搬原本的畫法） =================
    if (sty === 0 || sty > 9 || sty < 0) {
      const railPost = (px, py, z0, hz, w2 = .04) => Q([iso(px - w2, py, z0), iso(px + w2, py, z0), iso(px + w2, py, z0 + hz), iso(px - w2, py, z0 + hz)], '#7c5230');
      const handrail = (x0, y0, z0, x1, y1, z1) => { Q([iso(x0, y0, z0), iso(x1, y1, z1), iso(x1, y1, z1 + 2), iso(x0, y0, z0 + 2)], '#9a6a40'); Q([iso(x0, y0, z0 + 2), iso(x1, y1, z1 + 2), iso(x1, y1, z1 + 2.8), iso(x0, y0, z0 + 2.8)], '#c48d5c'); };
      if (fi === 0) {
        const sideRail = sx => { for (let k2 = 0; k2 < top2; k2++) railPost(sx, by + bh - (k2 + .5) * d, (k2 + 1) * st, 18); handrail(sx, by + bh - .5 * d, st + 18, sx, by + bh - (top2 - .5) * d, top2 * st + 18); };
        if (rails.w) sideRail(bx + .06);
        for (let k2 = n - 1; k2 >= 0; k2--) { const y0 = by + bh - (k2 + 1) * d, y1 = y0 + d, hz = (k2 + 1) * st, p = { x0: bx, x1: bx + bw }, last = k2 === n - 1;
          Q([iso(p.x0, y1, 0), iso(p.x1, y1, 0), iso(p.x1, y1, hz), iso(p.x0, y1, hz)], '#8a5a36');
          Q([iso(p.x1, y0, 0), iso(p.x1, y1, 0), iso(p.x1, y1, hz), iso(p.x1, y0, hz)], '#7c5230');
          Q([iso(p.x1, y0, hz), iso(p.x1, y1, hz), iso(p.x1, y1, hz - .8), iso(p.x1, y0, hz - .8)], '#5e3c22');
          Q([iso(p.x0, y0, hz), iso(p.x1, y0, hz), iso(p.x1, y1, hz), iso(p.x0, y1, hz)], last ? cut : '#c48d5c');
          if (!last) Q([iso(p.x0, y1, hz), iso(p.x1, y1, hz), iso(p.x1, y1, hz - 1), iso(p.x0, y1, hz - 1)], '#ecc48f'); }
        { const x1 = bx + bw, ya = by + 1, yb = by + 1.8; Q([iso(x1, ya, 0), iso(x1, yb, 0), iso(x1, yb, 20), iso(x1, ya, 20)], '#5e3c22'); Q([iso(x1, ya + .06, 0), iso(x1, yb - .06, 0), iso(x1, yb - .06, 19), iso(x1, ya + .06, 19)], '#6e4528'); Q([iso(x1, ya + .06, 18), iso(x1, yb - .06, 18), iso(x1, yb - .06, 19), iso(x1, ya + .06, 19)], '#8a5a36'); const [ka, kb] = iso(x1, yb - .2, 10); c.fillStyle = ns('#d4a83c'); c.fillRect(Math.round(ka), Math.round(kb), 1, 2); }
        if (rails.e) sideRail(bx + bw - .06);
        return; }
      c.save(); c.beginPath(); hole.forEach((pt, i2) => i2 ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])); c.closePath(); c.clip();
      Q(hole, '#4a3a2c');
      for (let k2 = 0; k2 < 6; k2++) { const z0 = -k2 * D2 / 6, z1 = -(k2 + 1) * D2 / 6, f = k2 * .05;
        Q([iso(bx, by, z0), iso(bx, by + bh, z0), iso(bx, by + bh, z1), iso(bx, by, z1)], sh('#5a4634', f));
        Q([iso(bx, by, z0), iso(bx + bw, by, z0), iso(bx + bw, by, z1), iso(bx, by, z1)], sh('#6b5540', f)); }
      Q([iso(bx, by, 0), iso(bx + bw, by, 0), iso(bx + bw, by, -1), iso(bx, by, -1)], '#d9a670');
      for (let k2 = 0; k2 < n; k2++) { const y0 = by + k2 * d, y1 = y0 + d, zt = -(k2 + 1) * st, f = -k2 * .025;
        Q([iso(bx, y0, zt), iso(bx + bw, y0, zt), iso(bx + bw, y1, zt), iso(bx, y1, zt)], sh('#c48d5c', f));
        Q([iso(bx, y1, zt), iso(bx + bw, y1, zt), iso(bx + bw, y1, zt - st), iso(bx, y1, zt - st)], sh('#8a5a36', f));
        Q([iso(bx, y0, zt), iso(bx + bw, y0, zt), iso(bx + bw, y0, zt - .8), iso(bx, y0, zt - .8)], sh('#ecc48f', f)); }
      c.restore();
      Q([iso(bx, by + bh), iso(bx + bw, by + bh), iso(bx + bw, by + bh, -1.5), iso(bx, by + bh, -1.5)], '#6e4528');
      Q([iso(bx + bw, by), iso(bx + bw, by + bh), iso(bx + bw, by + bh, -1.5), iso(bx + bw, by, -1.5)], '#5e3c22');
      const rail = (x0, y0, x1, y1) => { const L2 = Math.hypot(x1 - x0, y1 - y0), m2 = Math.max(1, Math.round(L2 / .25));
        for (let k2 = 0; k2 <= m2; k2++) { const px = x0 + (x1 - x0) * k2 / m2, py = y0 + (y1 - y0) * k2 / m2; railPost(px, py, 0, 18.5, k2 === 0 || k2 === m2 ? .08 : .04); }
        Q([iso(x0, y0, 18.5), iso(x1, y1, 18.5), iso(x1, y1, 20), iso(x0, y0, 20)], '#9a6a40'); Q([iso(x0, y0, 20), iso(x1, y1, 20), iso(x1, y1, 20.8), iso(x0, y0, 20.8)], '#c48d5c'); };
      sides2().forEach(([a, b, c2, d2]) => rail(a, b, c2, d2));
      return;
    }

    // ================= 第 1 種：古早磨石子（綠色鐵花欄杆） =================
    // 2026-12-04 第一輪審稿：側面改成平的洗石子（比踏面暗一階、石子只有三分之一、米色和灰綠）；鐵花改成每 6 顆一個 5×5 菱形套圓，一樓二樓同一個圖案
    if (sty === 1) {
      const G = '#3f6b55', GT = '#6a9a80', GD = '#2c4c3c';
      const diamond = (a, b) => { a = Math.round(a); b = Math.round(b); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const m = Math.abs(u) + Math.abs(v); if (m === 2 || (!u && !v)) dot(a + u, b + v, G); } };
      // 一段鐵花欄杆：P0、P1 是 [x, y, 底下的高度]；下橫桿、每 6 顆一個菱形、每兩個菱形一根柱子、扶手
      const ironRun = (P0, P1) => { const A = iso(P0[0], P0[1], P0[2] + 10.5), B = iso(P1[0], P1[1], P1[2] + 10.5), m = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 6)), at = f => P0.map((v, i) => v + (P1[i] - v) * f);
        for (let t = 0; t <= m; t += 2) { const [px, py, pz] = at(t / m); pole(px, py, pz, 18, G, .045); }
        if (m % 2) { const [px, py, pz] = at(1); pole(px, py, pz, 18, G, .045); }
        railLine(P0[0], P0[1], P0[2] + 3.5, P1[0], P1[1], P1[2] + 3.5, GD, G, .6);
        for (let t = 0; t < m; t++) { const f = (t + .5) / m; diamond(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f); }
        railLine(P0[0], P0[1], P0[2] + 18, P1[0], P1[1], P1[2] + 18, GD, GT); };
      const ironUp = sx => ironRun([sx, by + bh - .5 * d, st], [sx, by + bh - (top2 - .5) * d, top2 * st]);
      const strip = '#9a7a4c';   // 踏面前緣的銅止滑條
      const P = { tread: '#d2cbbb', treadFx: (i, j, k, px, py, y0, y1) => j > y1 - .1 && j < y1 - .04 ? strip : tzChip(px, py, '#d2cbbb'), riser: '#bfb7a7', riserFx: (i, zz, k, px, py) => tzChip(px, py, '#bfb7a7'), nose: '#e0dace' };
      const washed = (px, py) => { const h = hash(px | 0, (py | 0) + 31); return h > .985 ? (hash(py | 0, (px | 0) + 5) > .5 ? '#e6dfcf' : '#8fa290') : null; };   // 洗石子：稀稀的米色、灰綠小石子
      if (fi === 0) {
        if (rails.w) ironUp(bx + .06);
        solidUp(Object.assign({ side: '#b9b1a1', sideFx: (j, zz, k, px, py, hz) => zz < 2.5 ? '#8d877b' : zz > hz - 1.6 ? '#a59e90' : washed(px, py), edge: '#8d877b' }, P));
        if (rails.e) ironUp(bx + bw - .06);
        return; }
      holeIn({ base: '#5e5a52', wallN: '#8f897d', wallW: '#7d776b', lip: '#e0dace' }, () => solidDown(P));
      sides2().forEach(([a, b, c2, d2]) => ironRun([a, b, 0], [c2, d2, 0]));
      return;
    }

    // ================= 第 2 種：和風檜木（紙燈，晚上亮） =================
    // 2026-12-04 第一輪審稿：紙燈放大成 6×10（深木屋簷、三條橫骨、米白燈紙）；側面一排直格子（每 3 顆一根）；二樓欄杆也是直格子，紙燈放在欄杆轉角的柱頭上
    const LANT = ['EEEEEEEE', '.FppppF.', '.FppppF.', '.FRRRRF.', '.FppppF.', '.FRRRRF.', '.FppppF.', '.FRRRRF.', '.FppqpF.', '.FFFFFF.'];
    const lantern = (a, b) => {   // 畫面上固定的紙燈：a, b 是燈底的中間
      a = Math.round(a) - 4; b = Math.round(b) - LANT.length; const C2 = { E: '#5e3c22', F: '#7c5230', R: '#8a6a44', p: '#fbf6e8', q: '#efe6d0' }, glowPx = [];
      LANT.forEach((row, r) => [...row].forEach((ch, cc) => { if (ch === '.') return; dot(a + cc, b + r, ch === 'p' && cc === 5 ? '#efe6d0' : C2[ch]); if (ch === 'p' || ch === 'q') glowPx.push([a + cc, b + r]); }));
      if (night && env.emit) env.emit(g => { g.save(); glowPx.forEach(([u, v]) => { g.fillStyle = u === a + 5 ? '#f0c070' : '#ffdc90'; g.fillRect(u, v, 1, 1); }); g.restore(); glowAt(g, a + 4, b + 5, 10, '255,205,130', .5); }); };
    if (sty === 2) {
      const HI = '#e8cf9c', grain = (i, j, k) => { const g2 = (i * 13 + hash(k, 7) * 9) % 6; return g2 < .7 ? '#dcbf88' : null; };
      const P = { tread: HI, treadFx: grain, riser: '#dcc08a', nose: '#f4e3ba' };
      const woodUp = sx => { postsUp(sx, 1, (px, py, z0) => pole(px, py, z0, 18, '#c9a46c', .045)); handUp(sx, '#d4b27c', '#f2dfb2'); };
      if (fi === 0) {
        if (rails.w) woodUp(bx + .06);
        solidUp(Object.assign({ side: '#d2b27c', sideFx: (j, zz, k, px, py, hz) => zz < 1.5 ? '#8a6a44' : zz > hz - 1.2 ? '#b08a56' : Math.floor((by + bh - j) * TW) % 3 === 0 ? '#9a7448' : null, edge: '#b08a56' }, P));
        if (rails.e) woodUp(bx + bw - .06);
        box(bx + bw - .2, bx + bw - .06, by + bh - .2, by + bh - .06, 0, 21, '#f2dfb2', '#c9a46c', '#b8955e');   // 樓梯口的親柱，上面放紙燈
        { const [a, b] = iso(bx + bw - .13, by + bh - .13, 21); lantern(a, b); }
        return; }
      holeIn({ base: '#4a3a2c', wallN: '#8a6a48', wallW: '#76593c', lip: '#f4e3ba' }, () => solidDown(P));
      sides2().forEach(([a, b, c2, d2]) => rail2(a, b, c2, d2, { post: '#9a7448', cB: '#d4b27c', cT: '#f2dfb2', gap: .25, bottom: '#c9a46c' }));
      if (rails.s && rails.e) { box(bx + bw - .16, bx + bw, by + bh - .16, by + bh, 0, 20.5, '#f2dfb2', '#c9a46c', '#b8955e'); box(bx + bw - .18, bx + bw + .01, by + bh - .18, by + bh + .01, 20.5, 21.5, '#f6e6c0', '#b8955e', '#a8844e');   // 轉角柱頭（第二輪審稿：紙燈看不出插在哪）：柱頭加粗加帽，上面一根燈柱撐著紙燈
        const [a, b] = iso(bx + bw - .08, by + bh - .08, 21.5); dot(a - 1, b - 5, '#5e3c22', 2, 5); lantern(a, b - 5); }
      return;
    }

    // ================= 第 3 種：鋼琴鍵 =================
    if (sty === 3) {
      const BLK = k => [0, 1, 3, 4, 5].includes(k % 7);   // 一組七個白鍵，C D F G A 後面有黑鍵
      const key = (k, y0, zt) => { const kx = bx + bw * .58; box(bx, kx, y0, y0 + d * .55, zt, zt + 1.6, '#3a383e', '#232226', '#2c2b30'); Q(faceT(bx, kx, y0 + d * .4, y0 + d * .55, zt + 1.6), '#77757d'); };
      const P = { tread: '#f6f3ec', treadFx: (i, j, k, px, py, y0) => j < y0 + .035 ? '#cfcac0' : null, riser: '#e6e2d8', riserFx: (i, zz) => zz < .8 ? '#bfbab0' : null, nose: '#ffffff' };
      const blackUp = sx => { postsUp(sx, 1, (px, py, z0) => pole(px, py, z0, 18, '#3a383e', .045)); handUp(sx, '#2c2b30', '#77757d'); };
      if (fi === 0) {
        if (rails.w) blackUp(bx + .06);
        solidUp(Object.assign({ side: '#3a383e', sideFx: (j, zz, k, px, py, hz) => zz > hz - 1.2 ? '#66646c' : (px + py * .5) % 23 < 1.2 && zz > 3 ? '#57555d' : zz < 1.2 ? '#8a2a2a' : null, edge: null, after: (k, y0, y1, hz, last) => { if (!last && BLK(k)) key(k, y0, hz); } }, P));
        if (rails.e) blackUp(bx + bw - .06);
        return; }
      holeIn({ base: '#2c2b30', wallN: '#4a484f', wallW: '#3e3c43', lip: '#ffffff' }, () => solidDown(Object.assign({ after: (k, y0, y1, zt) => { if (BLK(n - 1 - k)) key(k, y0, zt); } }, P)));
      // 2026-12-04 第一輪審稿：二樓欄杆改成亮黑烤漆的實心矮牆，上緣一條白亮線，牆頂一列琴鍵（白鍵 2 顆、灰縫 1 顆、黑鍵 1×2 照 2、3 一組），牆底紅色毛氈線
      const WHh = 12, pianoWall = (x0, x1, y0, y1, face) => { box(x0, x1, y0, y1, 0, WHh, '#3a383e', '#2c2b30', '#323136');
        const F = face === 's' ? faceS(x0, x1, y1, 0, WHh) : faceE(x1, y0, y1, 0, WHh);
        pix(F, (px, py) => { let u, zz; if (face === 's') { const [i, z2] = onS(px, py, y1); u = (i - bx) * TW; zz = z2; } else { const [j, z2] = onE(px, py, x1); u = (by + bh - j) * TW; zz = z2; }
          if (zz > WHh - 1) return '#f4f4f4';
          if (zz < 1) return '#8a2a2a';
          if (zz > WHh - 5) { const ui = Math.floor(u), w = ((ui % 3) + 3) % 3, ki = ((Math.floor(ui / 3) % 7) + 7) % 7; if (w === 2) return [0, 1, 3, 4, 5].includes(ki) && zz > WHh - 3.2 ? '#1f1e22' : '#cfcbc4'; return '#f6f3ec'; }
          return (px + py * .5) % 19 < 1 ? '#5a5860' : null; }); };
      if (rails.w) pianoWall(bx, bx + .12, by + .1, by + bh - (rails.s ? .12 : 0), 'e');
      if (rails.e) pianoWall(bx + bw - .12, bx + bw, by + .1, by + bh - (rails.s ? .12 : 0), 'e');
      if (rails.s) pianoWall(bx, bx + bw, by + bh - .12, by + bh, 's');
      // 第二輪審稿（矮牆只有約 40 公分）：牆上再加一根跟一樓同款的黑鐵扶手，總高跟其他款一樣
      const ironTop = (x0, y0, x1, y1) => rail2(x0, y0, x1, y1, { post: '#3a383e', cB: '#2c2b30', cT: '#77757d', gap: .5, z0: WHh, h: 18.5, th: 1.6 });
      if (rails.w) ironTop(bx + .06, by + .1, bx + .06, by + bh - .06);
      if (rails.e) ironTop(bx + bw - .06, by + .1, bx + bw - .06, by + bh - .06);
      if (rails.s) ironTop(bx + .06, by + bh - .06, bx + bw - .06, by + bh - .06);
      return;
    }

    // ================= 第 4 種：鐵件懸浮（踏板從牆伸出來、玻璃扶手） =================
    if (sty === 4) {
      const WX = bx + .14, wallFx = (px, py) => { const [j, zz] = onE(px, py, WX), u = (by + bh - j) * TW; if (zz % 11 < .7) return '#aaa396'; if (Math.abs(u % 12 - 6) < .6 && Math.abs(zz % 11 - 5.5) < .6) return '#8f897d'; return null; };
      const tread = (y0, y1, zt) => { const x0 = WX, x1 = bx + bw - .1;
        Q(faceS(x0, x1, y1, zt - 1.8, zt), '#4a4a4e'); Q(faceE(x1, y0, y1, zt - 1.8, zt), '#3e3e42');
        Q(faceT(x0, x1, y0, y1, zt), '#c9a072'); Q(faceT(x0, x1, y1 - .04, y1, zt), '#e3c18f'); };
      const glassPane = pts => { Q(pts, 'rgba(190,222,236,.3)'); };
      if (fi === 0) {
        // 一道清水模牆（樓梯的西邊），踏板從牆裡伸出來；擺放、多選的時候半透明（env.see），後面的家具看得到
        const WS = faceE(WX, by, by + bh, 0, H); if (env.see) c.globalAlpha = .4;
        Q(faceS(bx, WX, by + bh, 0, H), '#a59e92'); Q(WS, '#bdb6aa'); pix(WS, wallFx); Q(faceT(bx, WX, by, by + bh, H), cut); c.globalAlpha = 1;
        for (let k = n - 1; k >= 0; k--) { const y0 = by + bh - (k + 1) * d + .02, y1 = y0 + d - .04, hz = (k + 1) * st;
          if (k < n - 1 && !env.see) Q(faceE(WX, y0 + .06, y1 + .1, hz - 4.2, hz - 1.8), 'rgba(40,28,18,.16)');   // 踏板在牆上的影子（往右下）
          if (k === n - 1) { Q(faceT(WX, bx + bw, y0 - .02, y1 + .02, H), cut); continue; }
          tread(y0, y1, hz); }
        if (rails.e) { const X1 = bx + bw - .04, yT = by + bh - (H - 18) / st * d;
          const pane = [iso(X1, by + bh, 0), iso(X1, by, H), iso(X1, yT, H), iso(X1, by + bh, 18)]; glassPane(pane);
          Q([iso(X1, by + bh, 18), iso(X1, yT, H), iso(X1, yT, H - 1.2), iso(X1, by + bh, 16.8)], '#8a9096');
          [[.6, 0], [1.6, 2]].forEach(([f0]) => { const ya = by + bh - f0, za = zLine(ya); Q([iso(X1, ya, za + 3), iso(X1, ya - .35, za + 14), iso(X1, ya - .45, za + 14), iso(X1, ya - .1, za + 3)], 'rgba(255,255,255,.35)'); });
          for (let k = 1; k < n - 2; k += 4) { const py = by + bh - (k + .5) * d, [a, b] = iso(X1, py, (k + .5) * st + 2); dot(a, b, '#8a9096'); } }
        return; }
      holeIn({ base: '#5a5650', wallN: '#a8a196', wallW: '#968f84', lip: '#d4d0c8', wallFx: () => { for (let k = 1; k < 4; k++) Q([iso(bx, by + bh * k / 4, 0), iso(bx, by + bh * k / 4 + .02, 0), iso(bx, by + bh * k / 4 + .02, -D2), iso(bx, by + bh * k / 4, -D2)], '#8a8378'); } }, () => {
        for (let k = 0; k < n; k++) { const y0 = by + k * d + .02, y1 = y0 + d - .04, zt = -(k + 1) * st; Q(faceE(WX, y0 + .06, y1 + .1, zt - 4.2, zt - 1.8), 'rgba(20,14,10,.2)'); tread(y0, y1, zt); } });
      sides2().forEach(([a, b, c2, d2]) => { glassPane([iso(a, b, 0), iso(c2, d2, 0), iso(c2, d2, 18), iso(a, b, 18)]); railLine(a, b, 17.6, c2, d2, 17.6, '#8a9096', '#b8bdc2', .8); pole(a, b, 0, 18.4, '#8a9096', .03); pole(c2, d2, 0, 18.4, '#8a9096', .03);
        const [p0, p1] = iso(a + (c2 - a) * .3, b + (d2 - b) * .3, 4); dot(p0, p1, 'rgba(255,255,255,.5)'); dot(p0 + 1, p1 - 1, 'rgba(255,255,255,.5)'); dot(p0 + 2, p1 - 2, 'rgba(255,255,255,.5)'); });
      return;
    }

    // ================= 第 5 種：書牆（每一階下面是書櫃） =================
    if (sty === 5) {
      const P = { tread: '#c9a072', treadFx: (i, j, k) => (i * 11 + hash(k, 5) * 7) % 5 < .5 ? '#b88e60' : null, riser: '#ece7dc', nose: '#e0bc8c' };
      const steelUp = sx => { postsUp(sx, 3, (px, py, z0) => pole(px, py, z0, 18, '#3d4246', .045)); handUp(sx, '#3d4246', '#7a7f84', 18, 1.4); };
      if (fi === 0) {
        if (rails.w) steelUp(bx + .06);
        solidUp(Object.assign({ side: '#8a5a36', sideFx: (j, zz, k, px, py, hz) => zz > hz - 1.5 ? (zz > hz - .7 ? '#a87650' : '#6e4528') : books((by + bh - j) * TW, zz), edge: null }, P));
        if (rails.e) steelUp(bx + bw - .06);
        return; }
      holeIn({ base: '#4a3a2c', wallN: '#6b5540', wallW: '#5a4634', lip: '#e0bc8c' }, () => solidDown(P));
      // 洞的邊是一圈矮書櫃（書朝外）；2026-12-04 第一輪審稿：書櫃只有約 70 公分，上面再加一根細扶手到一般欄杆的高度
      const SH = 14, shelf = (x0, x1, y0, y1, face) => { Q(faceS(x0, x1, y1, 0, SH), '#8a5a36'); Q(faceE(x1, y0, y1, 0, SH), '#7a4e30');
        if (face === 's') pix(faceS(x0, x1, y1, 0, SH - 1), (px, py) => { const [i, zz] = onS(px, py, y1); return books((i - bx) * TW + 3, zz * .95 + 1); });
        if (face === 'e') pix(faceE(x1, y0, y1, 0, SH - 1), (px, py) => { const [j, zz] = onE(px, py, x1); return books((by + bh - j) * TW + 7, zz * .95 + 1); });
        Q(faceT(x0, x1, y0, y1, SH), '#c48d5c'); Q(faceT(x0, x1, y0, y0 + .04, SH), '#e0bc8c'); };
      const topRail = (x0, y0, x1, y1) => rail2(x0, y0, x1, y1, { post: '#3d4246', cB: '#3d4246', cT: '#7a7f84', gap: .5, z0: SH, h: 19, th: 1.1 });
      if (rails.w) rail2(bx, by + .1, bx, by + bh - .22, { post: '#3d4246', cB: '#3d4246', cT: '#7a7f84', gap: .5, h: 19, th: 1.1 });
      if (rails.e) { shelf(bx + bw - .22, bx + bw, by + .1, by + bh - (rails.s ? .22 : 0), 'e'); topRail(bx + bw - .11, by + .1, bx + bw - .11, by + bh - .11); }
      if (rails.s) { shelf(bx, bx + bw, by + bh - .22, by + bh, 's'); topRail(bx + .02, by + bh - .11, bx + bw - .11, by + bh - .11); }
      return;
    }

    // ================= 第 6 種：黑鐵旋轉 =================
    // 2026-12-04 第一輪審稿（像一團黑色細線、晚上看不見；二樓看不出是旋轉梯）：柱子 3 顆粗（左亮、中鐵灰、右暗），扇形踏板上緣 1 顆亮灰、下緣 1 顆深色，
    // 螺旋扶手 2 顆粗、上緣亮線，每 2 片一根欄杆；地上 6×3 圓底座；晚上亮邊用更亮的冷灰。二樓只在旋轉梯上面開一個圓洞（其他地方照樣是地板），洞邊一圈欄杆
    if (sty === 6) {
      const cx = bx + bw / 2, cy = by + bh / 2, Rr = Math.min(bw, bh) / 2 - .16, r0 = .1, N = n, stepA = Math.PI * 1.5 / (N - 1), rise = H / N;
      const ang = k => -Math.PI / 2 - (N - 1 - k) * stepA;   // 轉四分之三圈：最下面一階在東邊（前面、低），經過南、西，最上面一階在北邊（後面、高）
      const P2 = (r, a, zz) => iso(cx + Math.cos(a) * r, cy + Math.sin(a) * r, zz);
      const IRON = night ? '#6a6c74' : '#55575e', IRL = night ? '#f0f4ff' : '#9a9ca4', IRD = night ? '#3a3b40' : '#2a2b30';   // 晚上亮邊用接近白的冷灰（調暗以後還比本體亮三階）
      const treadDraw = (k, zz, top) => { const am = ang(k), aA = am - stepA / 2 - .03, aB = am + stepA / 2 + .03, S = 6, out = [];
        for (let s = 0; s <= S; s++) out.push(aA + (aB - aA) * s / S);
        for (let s = 0; s < S; s++) { const a0 = out[s], a1 = out[s + 1], am2 = (a0 + a1) / 2; if (Math.cos(am2) + Math.sin(am2) <= 0) continue; Q([P2(Rr, a0, zz), P2(Rr, a1, zz), P2(Rr, a1, zz - 1.6), P2(Rr, a0, zz - 1.6)], IRD); }
        if (Math.cos(aB) - Math.sin(aB) > 0) Q([P2(r0, aB, zz), P2(Rr, aB, zz), P2(Rr, aB, zz - 1.6), P2(r0, aB, zz - 1.6)], IRD);
        if (Math.sin(aA) - Math.cos(aA) > 0) Q([P2(r0, aA, zz), P2(Rr, aA, zz), P2(Rr, aA, zz - 1.6), P2(r0, aA, zz - 1.6)], IRD);
        const pts = out.map(a => P2(Rr, a, zz)).concat([P2(r0, aB, zz), P2(r0, aA, zz)]);
        Q(pts, top ? cut : IRON); if (!top) { Q(out.map(a => P2(Rr, a, zz)).concat(out.slice().reverse().map(a => P2(Rr - .2, a, zz))), IRL); } };
      const balAt = k => [cx + Math.cos(ang(k)) * (Rr - .04), cy + Math.sin(ang(k)) * (Rr - .04)];
      const poleSeg = (z0, z1) => { const [pa, pb] = iso(cx, cy, 0), A = Math.round(pa), y0 = Math.round(pb - z1), h = Math.max(1, Math.round(z1 - z0)); dot(A - 1, y0, IRL, 1, h); dot(A, y0, IRON, 1, h); dot(A + 1, y0, IRD, 1, h); };
      const helix = (k, zz, zNext) => { const [ax, ay] = balAt(k), [bx2, by2] = balAt(k + 1), am2 = (ang(k) + ang(k + 1)) / 2, mx = cx + Math.cos(am2) * (Rr - .02), my = cy + Math.sin(am2) * (Rr - .02), mz = (zz + zNext) / 2 + 18;
        railLine(ax, ay, zz + 18, mx, my, mz, IRD, IRL, 1.3); railLine(mx, my, mz, bx2, by2, zNext + 18, IRD, IRL, 1.3); };
      const items = [], dep = (k, zz) => cx + cy + (Math.cos(ang(k)) + Math.sin(ang(k))) * .5 + zz / 12;
      if (fi === 0) {
        for (let k = 0; k < N; k++) { const zz = (k + 1) * rise;
          items.push({ dep: dep(k, zz), f: () => { treadDraw(k, zz, k === N - 1);
            if (k < N - 1 && zz + 18 <= H && k % 2 === 0) { const [ax, ay] = balAt(k); pole(ax, ay, zz, 18, IRD, .045); }
            if (k < N - 2 && zz + rise + 18 <= H - 1) helix(k, zz, zz + rise); } }); }
        for (let s = 0; s < N; s++) { const z0 = s * rise, z1 = (s + 1) * rise; items.push({ dep: cx + cy + (z0 + z1) / 2 / 12 + .001, f: () => poleSeg(z0, z1) }); }
        { const [pa, pb] = iso(cx, cy, 0), A = Math.round(pa), B = Math.round(pb); dot(A - 2, B - 1, IRL, 4, 1); dot(A - 3, B, IRON, 6, 1); dot(A - 2, B + 1, IRD, 4, 1); }   // 地上 6×3 的圓底座
        items.sort((p, q2) => p.dep - q2.dep).forEach(it => it.f());
        return; }
      // 二樓：圓洞（其他地方照樣是地板）
      const Rh = Rr + .1, ring = (r, zz, a0 = 0, a1 = Math.PI * 2, m = 28) => { const o = []; for (let s = 0; s <= m; s++) { const a = a0 + (a1 - a0) * s / m; o.push(P2(r, a, zz)); } return o; };
      const hole2 = ring(Rh, 0, 0, Math.PI * 2, 32), D3 = 30;
      c.save(); c.beginPath(); hole2.forEach((pt, i2) => i2 ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])); c.closePath(); c.clip();
      Q(hole2, '#3a2e24');
      for (let s = 0; s < 32; s++) { const a0 = s / 32 * Math.PI * 2, a1 = (s + 1) / 32 * Math.PI * 2, am2 = (a0 + a1) / 2; if (Math.cos(am2) + Math.sin(am2) >= 0) continue;   // 洞的內壁：看得到遠的那一半
        for (let t = 0; t < 4; t++) Q([P2(Rh, a0, -t * D3 / 4), P2(Rh, a1, -t * D3 / 4), P2(Rh, a1, -(t + 1) * D3 / 4), P2(Rh, a0, -(t + 1) * D3 / 4)], sh(Math.sin(am2) < -.5 ? '#7b6550' : '#6a5644', t * .08)); }
      Q(ring(Rh, 0, Math.PI * .75, Math.PI * 1.75, 16).concat(ring(Rh, -1, Math.PI * .75, Math.PI * 1.75, 16).reverse()), '#d9a670');
      for (let t = 0; t < 6; t++) { const k = N - 1 - t, zz = -(t + 1) * rise; items.push({ dep: dep(k, zz), f: () => { treadDraw(k, zz, false); if (t % 2 === 0) { const [ax, ay] = balAt(k); pole(ax, ay, zz, 18, IRD, .045); } if (t > 0) helix(k, zz, zz + rise); } }); }
      for (let s = 0; s < 6; s++) { const z0 = -(s + 1) * rise * 1.4, z1 = -s * rise * 1.4; items.push({ dep: cx + cy + (z0 + z1) / 2 / 12 + .001, f: () => poleSeg(z0, z1) }); }
      items.sort((p, q2) => p.dep - q2.dep).forEach(it => it.f());
      c.restore();
      { poleSeg(0, 2); const [pa, pb] = iso(cx, cy, 3); dot(pa - 1, pb - 1, IRL, 1, 1); dot(pa, pb - 1, IRON, 1, 1); dot(pa - 1, pb, IRON, 1, 1); dot(pa, pb, IRD, 1, 1); }   // 柱頂 2×2 球頭
      // 洞邊一圈欄杆：入口（北邊）留空；遠的那半先畫、近的那半後畫
      // 洞邊一圈欄杆（第二輪審稿：不要像籠子）：入口（北邊）留空，開口兩端各一根 2 顆粗的柱子、柱頂 2×2 球頭，中間 7 根細欄杆平均分，扶手 2 顆粗、上緣亮；遠的那半先畫、近的那半後畫
      const gA = -Math.PI / 2 + .6, SPAN = Math.PI * 2 - 1.2, R2 = Rh + .02, MS = 32, far = a => Math.cos(a) + Math.sin(a) < 0, segs = [];
      for (let s2 = 0; s2 < MS; s2++) segs.push([gA + SPAN * s2 / MS, gA + SPAN * (s2 + 1) / MS]);
      const seg = ([a0, a1]) => { Q([P2(R2, a0, 17), P2(R2, a1, 17), P2(R2, a1, 18.6), P2(R2, a0, 18.6)], IRD); Q([P2(R2, a0, 18.6), P2(R2, a1, 18.6), P2(R2, a1, 19.4), P2(R2, a0, 19.4)], IRL); };
      const postAt = (a, end) => { const px = cx + Math.cos(a) * R2, py = cy + Math.sin(a) * R2; pole(px, py, 0, 18.6, IRD, end ? .09 : .045); if (end) { const [ba, bb] = iso(px, py, 21); dot(ba - 1, bb - 1, IRL); dot(ba, bb - 1, IRON); dot(ba - 1, bb, IRON); dot(ba, bb, IRD); } };
      const posts = []; for (let t = 0; t <= 8; t++) posts.push([gA + SPAN * t / 8, t === 0 || t === 8]);
      posts.filter(([a]) => far(a)).forEach(([a, e]) => postAt(a, e)); segs.filter(sg => far((sg[0] + sg[1]) / 2)).forEach(seg);
      posts.filter(([a]) => !far(a)).forEach(([a, e]) => postAt(a, e)); segs.filter(sg => !far((sg[0] + sg[1]) / 2)).forEach(seg);
      return;
    }

    // ================= 第 7 種：溜滑梯（西邊走樓梯、東邊溜下來） =================
    // 2026-12-04 第一輪審稿：晚上滑道另一組顏色（亮度七成、保留彩度，畫在亮光層上，不會變土黃），上緣亮線保留；二樓欄杆遊樂場配色、滑道入口一個黃色半圓拱門
    if (sty === 7) {
      const xs0 = bx + 1.08, xs1 = bx + bw, W1 = .1, P = { tread: '#d9b27a', treadFx: (i, j, k, px, py, y0, y1) => j > y1 - .06 ? '#c49a5e' : null, riser: '#f0ebe0', nose: '#f6e2b8' };
      const DAY = { YL: '#f2c94c', YLL: '#f8dc7a', YLD: '#d9a52a', YLW: '#e6b53a', RED: '#d0603a', LIP: '#fbe7a0' }, NGT = { YL: '#a98d35', YLL: '#ad9a55', YLD: '#98731d', YLW: '#a17f29', RED: '#924329', LIP: '#e8cc6a' };
      const QQ = (g, pts, col, raw) => poly(g, pts, raw ? col : ns(col));
      if (fi === 0) {
        const zc = y => Math.max(3, (by + bh - .35 - y) / (bh - .35) * (H - 5) + 2), hiW = y => Math.min(H, zc(y) + 3), M2 = 24;
        const ys = []; for (let s = 0; s <= M2; s++) ys.push(by + bh * s / M2);
        if (rails.w) { postsUp(bx + .06, 1, (px, py, z0) => pole(px, py, z0, 18, '#7c5230', .045)); handUp(bx + .06, '#9a6a40', '#c48d5c'); }
        solidUp(Object.assign({ x1: xs0, side: '#d9c6a2', edge: null }, P));
        const body = [iso(xs1, by, 0), iso(xs1, by + bh, 0)].concat(ys.slice().reverse().map(y => iso(xs1, y, hiW(y))));
        const chute = (g, K, raw) => {   // 滑梯下面的身體（東邊那面）上緣黃色外牆和紅線、滑道內牆、滑面、兩邊的唇、出口
          const px2 = (pts, fn) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
            for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { if (!inPoly(pts, px + .5, py + .5)) continue; const col = fn(px + .5, py + .5); if (col) { g.fillStyle = raw ? col : ns(col); g.fillRect(px, py, 1, 1); } } };
          px2(body, (px, py) => { const [j, zz] = onE(px, py, xs1); const top = hiW(j); if (zz > top - 4.5) return zz > top - .8 ? K.LIP : zz > top - 1.8 ? K.RED : K.YLD; return null; });
          QQ(g, ys.map(y => iso(xs0 + W1, y, zc(y))).concat(ys.slice().reverse().map(y => iso(xs0 + W1, y, hiW(y)))), K.YLW, raw);
          QQ(g, ys.map(y => iso(xs0 + W1, y, zc(y))).concat(ys.slice().reverse().map(y => iso(xs1 - W1, y, zc(y)))), K.YL, raw);
          QQ(g, ys.map(y => iso(xs0 + W1 + .16, y, zc(y))).concat(ys.slice().reverse().map(y => iso(xs0 + W1 + .27, y, zc(y)))), K.YLL, raw);
          QQ(g, ys.map(y => iso(xs0, y, hiW(y))).concat(ys.slice().reverse().map(y => iso(xs0 + W1, y, hiW(y)))), K.LIP, raw);
          QQ(g, ys.map(y => iso(xs1 - W1, y, hiW(y))).concat(ys.slice().reverse().map(y => iso(xs1, y, hiW(y)))), K.LIP, raw);
          QQ(g, faceS(xs0, xs0 + W1, by + bh, zc(by + bh) - .2, hiW(by + bh)), K.YLD, raw); QQ(g, faceS(xs1 - W1, xs1, by + bh, zc(by + bh) - .2, hiW(by + bh)), K.YLD, raw); QQ(g, faceS(xs0 + W1, xs1 - W1, by + bh, zc(by + bh) - 1, zc(by + bh)), K.YLD, raw); };
        Q(body, '#e8dcc4'); pix(body, (px, py) => { const [j, zz] = onE(px, py, xs1); return zz < hiW(j) - 4.5 && (by + bh - j) * TW % 6 < .7 ? '#d4c4a4' : null; });
        Q(faceS(xs0, xs1, by + bh, 0, zc(by + bh) - .2), '#e2d6be');
        chute(c, DAY, false);
        if (night && env.emit) env.emit(g => chute(g, NGT, true));
        Q(faceT(xs0, xs1, by, by + .06, H), cut);
        return; }
      const zc2 = y => -((y - by) / bh) * (H - 6) - 1.5, M2 = 16, ys = []; for (let s = 0; s <= M2; s++) ys.push(by + bh * s / M2);
      const chute2 = (g, K, raw) => {
        QQ(g, ys.map(y => iso(xs0 + W1, y, zc2(y))).concat(ys.slice().reverse().map(y => iso(xs0 + W1, y, zc2(y) + 1.5))), K.YLW, raw);
        QQ(g, ys.map(y => iso(xs0 + W1, y, zc2(y))).concat(ys.slice().reverse().map(y => iso(xs1 - W1, y, zc2(y)))), K.YL, raw);
        QQ(g, ys.map(y => iso(xs0 + W1 + .16, y, zc2(y))).concat(ys.slice().reverse().map(y => iso(xs0 + W1 + .27, y, zc2(y)))), K.YLL, raw);
        QQ(g, ys.map(y => iso(xs0, y, zc2(y) + 1.5)).concat(ys.slice().reverse().map(y => iso(xs0 + W1, y, zc2(y) + 1.5))), K.LIP, raw);
        QQ(g, ys.map(y => iso(xs1 - W1, y, zc2(y) + 1.5)).concat(ys.slice().reverse().map(y => iso(xs1, y, zc2(y) + 1.5))), K.LIP, raw); };
      holeIn({ base: '#4a3a2c', wallN: '#6b5540', wallW: '#5a4634', lip: '#f6e2b8' }, () => {
        solidDown(P, bx, xs0);
        Q(ys.map(y => iso(xs0, y, zc2(y) - 6)).concat(ys.slice().reverse().map(y => iso(xs0, y, zc2(y) + 1.5))), '#d9c6a2');
        chute2(c, DAY, false); });
      if (night && env.emit) env.emit(g => { g.save(); g.beginPath(); hole.forEach((pt, i2) => i2 ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1])); g.closePath(); g.clip(); chute2(g, NGT, true); g.restore(); });
      // 欄杆：遊樂場配色（扶手紅、欄杆白、每 4 根一根黃）
      sides2().forEach(([a, b, c2, d2]) => rail2(a, b, c2, d2, { post: k => k % 4 === 0 ? '#f2c94c' : '#f4f1ea', cB: '#c8402a', cT: '#e87a5c', gap: .3 }));
      // 滑梯入口：一個黃色半圓拱門跨在開口那一邊（北邊）
      const arch = (g, K, raw) => { const y = by + .06, xa = xs0 + .1, xb = xs1 - .1, LEG = 7, RISE = 4.5, M3 = 10, A = [];
        QQ(g, [iso(xa - .04, y, 0), iso(xa + .05, y, 0), iso(xa + .05, y, LEG), iso(xa - .04, y, LEG)], K.YLD, raw); QQ(g, [iso(xb - .05, y, 0), iso(xb + .04, y, 0), iso(xb + .04, y, LEG), iso(xb - .05, y, LEG)], K.YLD, raw);
        for (let s = 0; s <= M3; s++) { const t = s / M3; A.push([xa + (xb - xa) * t, LEG + RISE * Math.sin(Math.PI * t)]); }
        for (let s = 0; s < M3; s++) { const [x0, z0] = A[s], [x1, z1] = A[s + 1]; QQ(g, [iso(x0, y, z0 - 1.2), iso(x1, y, z1 - 1.2), iso(x1, y, z1 + .6), iso(x0, y, z0 + .6)], K.YL, raw); QQ(g, [iso(x0, y, z0 + .6), iso(x1, y, z1 + .6), iso(x1, y, z1 + 1.4), iso(x0, y, z0 + 1.4)], K.LIP, raw); } };
      arch(c, DAY, false); if (night && env.emit) env.emit(g => arch(g, NGT, true));
      return;
    }

    // ================= 第 8 種：大理石（金色扶手） =================
    // 2026-12-04 第一輪審稿：石紋、金邊明顯一點；踏面中間一條墨綠地毯（金邊）；樓梯底一根大理石柱頭、頂上金球；晚上補一層暖白，白色不要壓成灰
    if (sty === 8) {
      const vein2 = (px, py) => { const v = (px * .55 + py + Math.sin(px * .3 + py * .07) * 2.2 + 300) % 11; if (v < 1) return '#a8a196'; if (v < 1.9 && hash(px >> 1, py >> 1) > .45) return '#c9c3b8'; return null; };
      const CW = .55, carpet = i => i > bx + CW && i < bx + bw - CW, cEdge = i => i < bx + CW + .07 || i > bx + bw - CW - .07;
      const P = { tread: '#f3f0ea', treadFx: (i, j, k, px, py) => carpet(i) ? (cEdge(i) ? '#d4b04a' : '#2f5a48') : vein2(px, py), riser: '#e6e2da', riserFx: (i, zz, k, px, py) => carpet(i) ? (cEdge(i) ? '#b8902e' : '#26493a') : vein2(px + 40, py), nose: '#d4a83c' };
      const goldUp = sx => { postsUp(sx, 1, (px, py, z0) => { pole(px, py, z0, 18, '#c9a13c', .045); pole(px, py, z0 + 7, 3, '#e8c868', .07); }); handUp(sx, '#b8902e', '#f0d27a', 18, 2.2); };
      const warm = [];   // 晚上補暖白的面
      const tops = (k, y0, y1, hz, last) => { if (!last) warm.push(faceT(bx, bx + bw, y0, y1, hz), faceS(bx, bx + bw, y1, hz - st, hz)); };
      const warmUp = () => { if (night && env.emit && warm.length) env.emit(g => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .16; warm.forEach(pts => poly(g, pts, '#ffe2b0')); g.restore(); }); };
      if (fi === 0) {
        if (rails.w) goldUp(bx + .06);
        solidUp(Object.assign({ side: '#dcd7cd', sideFx: (j, zz, k, px, py, hz) => zz < 2 ? '#bdb7ab' : zz > hz - 1 ? '#d4a83c' : vein2(px + 17, py), edge: null, after: tops }, P));
        warm.push(faceE(bx + bw, by, by + bh, 0, H * .5));
        if (rails.e) goldUp(bx + bw - .06);
        box(bx + bw - .25, bx + bw, by + bh - .25, by + bh, 0, 21, '#f3f0ea', '#e6e2da', '#d4cfc5'); box(bx + bw - .29, bx + bw + .02, by + bh - .29, by + bh + .02, 19.5, 21, '#f8f6f2', '#d4a83c', '#b8902e');   // 樓梯底的大理石柱頭（金色收邊）
        { const [a, b] = iso(bx + bw - .125, by + bh - .125, 21); dot(a - 1, b - 2, '#f6d77a'); dot(a, b - 2, '#d4a83c'); dot(a - 1, b - 1, '#d4a83c'); dot(a, b - 1, '#a8822a'); }   // 頂上 2×2 金球
        warmUp(); return; }
      holeIn({ base: '#7a766e', wallN: '#cfcac0', wallW: '#bdb8ae', lip: '#d4a83c' }, () => solidDown(Object.assign({ after: (k, y0, y1, zt) => warm.push(faceT(bx, bx + bw, y0, y1, zt)) }, P)));
      sides2().forEach(([a, b, c2, d2]) => rail2(a, b, c2, d2, { post: k => k % 3 === 0 ? '#c9a13c' : '#ece8e0', cB: '#b8902e', cT: '#f0d27a', gap: .3, knob: (px, py, dx, dy, k) => { if (k % 3 === 0) pole(px, py, 7, 3, '#e8c868', .07); } }));   // 第二輪審稿：金柱太密看不到洞裡的地毯，每 3 根才 1 根金的、其他白大理石
      warmUp(); return;
    }

    // ================= 第 9 種：浣熊大王城堡石階（紅地毯、火把） =================
    // 配色照 assets/avatar.js 的浣熊大王：披風紅 #b33a2f／#8f2c24、毛領白 #f7f3ea、皇冠金 #f6d77a／#c48d2b、寶石藍 #3f6fb3、灰毛 #9a9590／#c4bfb8、深色 #55505a
    const torch = (a, b, up) => {   // 畫面上固定的小火把：a, b 是火焰底下那一點
      a = Math.round(a); b = Math.round(b);
      dot(a - 1, b + 1, '#3a3840', 3, 1); dot(a, b + 2, '#3a3840'); dot(a, b + 3, '#2c2a30'); dot(a, b + 1, '#7a4e30'); dot(a, b, '#8a5a36');
      if (!up) dot(a - 1, b + 4, '#3a3840', 3, 1);
      dot(a - 1, b - 1, '#f08a2c', 3, 1); dot(a - 1, b - 2, '#f08a2c'); dot(a, b - 2, '#ffe27a'); dot(a + 1, b - 2, '#f08a2c'); dot(a, b - 3, '#f8b040'); dot(a, b - 4, '#c8402a');
      if (night && env.emit) env.emit(g => { g.save(); g.globalCompositeOperation = 'lighter'; [[a - 1, b - 1, 3, 1, '#ff9a3c'], [a, b - 2, 1, 1, '#fff0a0'], [a - 1, b - 2, 1, 1, '#ff8a2c'], [a + 1, b - 2, 1, 1, '#ff8a2c'], [a, b - 3, 1, 1, '#ffc050']].forEach(([u, v, w, h, cc]) => { g.fillStyle = cc; g.fillRect(u, v, w, h); }); g.restore(); glowAt(g, a + .5, b - 1.5, 8, '255,160,70', .55); }); };
    // 2026-12-04 第一輪審稿（看不出浣熊大王）：紅旗（毛領白邊、金皇冠：三尖、中間紅寶石、兩邊藍寶石、燕尾下擺）＋旁邊一條灰黑條紋的浣熊尾巴掛飾；石柱頂上的小金冠
    // 第二輪審稿：皇冠加寬到 9 顆、高 5 顆（三尖中間最高、中間紅寶石、兩側藍寶石、底下深金帽圈），旗子跟著加寬；皇冠下面一條大的灰黑條紋浣熊尾巴，下半一個小浣熊臉（灰臉、黑眼罩、白嘴邊）
    const FLAG = ['GGGGGGGGGGGGG', '.WWWWWWWWWWW.', '.RRRRRyRRRRR.', '.RyRRRyRRRyR.', '.RyyRyyyRyyR.', '.RybyyryybyR.', '.RYYYYYYYYYR.', '.RRRRRRRRRRR.', '.RRggddggdRR.', '.RgggddggdtR.', '.RRggddggdRR.', '.RRRRRRRRRRR.', '.RRgRRRRRgRR.', '.RRggLLLggRR.', '.RRdedLdedRR.', '.RRgwwkwwgRR.', '.RRRgwwwgRRR.', '.RRRRgggRRRR.', '.RRRRRRRRRRR.', '.RRRRR.RRRRR.', '.RRRR...RRRR.'];
    const FLAG_S = ['GGGGGGGGGGGGG', '.WWWWWWWWWWW.', '.RRRRRyRRRRR.', '.RyRRRyRRRyR.', '.RyyRyyyRyyR.', '.RybyyryybyR.', '.RYYYYYYYYYR.', '.RRggddggdRR.', '.RgggddggdtR.', '.RRggddggdRR.', '.RRRRR.RRRRR.', '.RRRR...RRRR.'];   // 二樓矮牆上的短版（沒有臉）
    const FC = { L: '#c4bfb8', G: '#c48d2b', W: '#f7f3ea', R: '#b33a2f', y: '#f6d77a', Y: '#a8741f', b: '#3f6fb3', r: '#e04a3a', g: '#9a9590', d: '#3d3a42', t: '#2c2a30', e: '#ffffff', k: '#1f1e22', w: '#f3efe6' };
    const flag = (a, b, short) => {   // a, b：旗桿左端；畫面上固定、正面朝鏡頭（審稿看過跟著牆斜，皇冠會歪）
      a = Math.round(a); b = Math.round(b);
      (short ? FLAG_S : FLAG).forEach((row, r) => [...row].forEach((ch, cc) => { if (ch !== '.') dot(a + cc, b + r, ch === 'R' && cc === 1 ? '#8f2c24' : FC[ch]); })); };
    const crown5 = (a, b) => { a = Math.round(a) - 2; b = Math.round(b) - 4; ['y.y.y', 'yyyyy', 'ybrby', 'YYYYY'].forEach((row, r) => [...row].forEach((ch, cc) => { if (ch !== '.') dot(a + cc, b + r, FC[ch]); })); };
    if (sty === 9) {
      const ST = '#aba595', STR = '#8f897c', SIDE = '#9a9486', JC = '#6e685c', CW = .5;
      const carpet = i => i > bx + CW && i < bx + bw - CW;
      const cEdge = i => i < bx + CW + .07 || i > bx + bw - CW - .07;
      const P = { tread: ST, treadFx: (i, j, k, px, py, y0, y1) => carpet(i) ? (cEdge(i) ? '#e0b850' : j > y1 - .05 ? '#c84a3e' : '#b33a2f') : ((i - bx + (k % 2) * .35) % .7 < .05 ? JC : null),
        riser: STR, riserFx: (i, zz, k) => carpet(i) ? (cEdge(i) ? '#c49a30' : fi === 0 && k === 0 && zz < 1.2 ? '#f7f3ea' : '#8f2c24') : ((i - bx + (k % 2) * .35) % .7 < .05 ? JC : null), nose: null };
      const para = (x0, x1, y0, y1, z0, hgt) => { const cap = fi === 0 && z0 + hgt >= H; if (cap) hgt = H - z0; if (hgt < .5) return; box(x0, x1, y0, y1, z0, z0 + hgt, cap ? cut : '#b8b2a2', '#8f897c', SIDE); const SE = faceE(x1, y0, y1, z0, z0 + hgt); pix(SE, (px, py) => { const [j, zz] = onE(px, py, x1); return stoneE((by + bh - j) * TW, zz, SIDE, JC); }); };
      const pillar = (x0, y0, hgt) => { box(x0, x0 + .2, y0, y0 + .2, 0, hgt, '#c0bba9', '#8f897c', SIDE); box(x0 - .02, x0 + .22, y0 - .02, y0 + .22, hgt, hgt + 1.2, '#c8c2b2', '#9a9486', '#8a8478'); const [a, b] = iso(x0 + .1, y0 + .1, hgt + 1.2); crown5(a, b + 1); };
      if (fi === 0) {
        const PW = .16;
        solidUp(Object.assign({ side: SIDE, sideFx: (j, zz) => stoneE((by + bh - j) * TW, zz, SIDE, JC), edge: null,
          after: (k, y0, y1, hz, last) => { if (last) return; if (rails.w) para(bx, bx + PW, y0, y1, hz, k % 3 === 0 ? 9 : 6); if (rails.e) para(bx + bw - PW, bx + bw, y0, y1, hz, k % 3 === 0 ? 9 : 6); } }, P));
        // 側牆正中掛紅旗（旗子跟著牆往右上斜）
        if (rails.e) { const [a, b] = iso(bx + bw, by + bh * .5 + .05, H * .48); flag(a - 6, b - 2, false); }
        stairLights(9, 0, blk, H).forEach(([i, j, zz]) => { const [a, b] = iso(i, j, zz); torch(a + 1, b, false); });
        // 樓梯口左右兩根石柱，頂上小金冠（一樓最上面切在天花板，放在樓梯口；二樓放在上樓的那一頭）
        if (rails.w) pillar(bx, by + bh - .2, 16); if (rails.e) pillar(bx + bw - .2, by + bh - .2, 16);
        return; }
      holeIn({ base: '#3e3a36', wallN: '#8a8478', wallW: '#77716a', lip: '#c8c2b2', wallFx: () => pix([iso(bx, by, 0), iso(bx + bw, by, 0), iso(bx + bw, by, -D2), iso(bx, by, -D2)], (px, py) => { const [i, zz] = onS(px, py, by); return stoneE((i - bx) * TW, -zz, '#8a8478', '#5e5850') === '#5e5850' ? '#5e5850' : null; }) }, () => solidDown(P));
      // 洞的邊：一圈石頭矮牆，城垛一高一低；上樓那頭（北邊）兩根石柱戴小金冠；前面的矮牆掛同一面紅旗
      const wallRun = (x0, y0, x1, y1, th) => { const L2 = Math.hypot(x1 - x0, y1 - y0), m2 = Math.max(1, Math.round(L2 / .5));
        for (let k = 0; k < m2; k++) { const a0 = k / m2, a1 = (k + 1) / m2, X0 = x0 + (x1 - x0) * a0, X1 = x0 + (x1 - x0) * a1, Y0 = y0 + (y1 - y0) * a0, Y1 = y0 + (y1 - y0) * a1;
          const xa = Math.min(X0, X1) - (x0 === x1 ? th / 2 : 0), xb = Math.max(X0, X1) + (x0 === x1 ? th / 2 : 0), ya = Math.min(Y0, Y1) - (y0 === y1 ? th / 2 : 0), yb = Math.max(Y0, Y1) + (y0 === y1 ? th / 2 : 0);
          para(Math.max(bx, xa), Math.min(bx + bw, xb), Math.max(by, ya), Math.min(by + bh, yb), 0, k % 2 ? 6 : 9); } };
      if (rails.w) { pillar(bx, by, 14); wallRun(bx + .08, by + .2, bx + .08, by + bh - .16, .16); }
      if (rails.e) { pillar(bx + bw - .2, by, 14); wallRun(bx + bw - .08, by + .2, bx + bw - .08, by + bh - .16, .16); }
      if (rails.s) { wallRun(bx, by + bh - .08, bx + bw, by + bh - .08, .16); const [a, b] = iso(bx + .25, by + bh, 9); flag(a - 6, b - 1, true); }
      { const [a, b] = iso(bx + bw - .08, by + bh - .08, 9.5); torch(a, b, true); }   // 前面轉角的城垛上一支火把
      return;
    }
  }

  // 換樓梯的清單用的小圖：一段短樓梯（9 階），白天；回 { url, w, h }
  const stairThumbCache = new Map();
  function stairThumb(sty) {
    if (stairThumbCache.has(sty)) return stairThumbCache.get(sty);
    const blk = [0, 0, 2, 3], Hh = 30, OX = M / 2 + 3 * TW, OY = Hh + 8, W = Math.ceil(OX + 2 * TW + M / 2), Hc = Math.ceil(OY + 5 * TH + 6), cv = document.createElement('canvas'); cv.width = W * 2; cv.height = Hc * 2;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(2, 0, 0, 2, 0, 0);
    const iso = (i, j, zz = 0) => [OX + (i - j) * TW, OY + (i + j) * TH - zz];
    poly(x, [iso(.25, .25), iso(2.25, .25), iso(2.25, 3.25), iso(.25, 3.25)], 'rgba(40,28,18,.14)');
    stairDraw(x, iso, sty, 0, blk, { H: Hh, rails: { w: true, s: true, e: true }, cut: '#d8ccb3' });
    const d = x.getImageData(0, 0, cv.width, cv.height).data; let a0 = cv.width, a1 = -1, b0 = cv.height, b1 = -1;
    for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 10) { if (xx < a0) a0 = xx; if (xx > a1) a1 = xx; if (yy < b0) b0 = yy; if (yy > b1) b1 = yy; }
    const out = document.createElement('canvas'); out.width = Math.max(1, a1 - a0 + 3); out.height = Math.max(1, b1 - b0 + 3); out.getContext('2d').drawImage(cv, 1 - a0, 1 - b0);
    const res = { url: out.toDataURL(), w: out.width / 2, h: out.height / 2 }; stairThumbCache.set(sty, res); return res;
  }

  const shellCache = new Map();

  // ---------- 陸、柒（2026-12-08，企劃 docs/plans/jiayuan/mansion/mansion.md）：房子附的東西、露天房間、茶室、落地海景窗 ----------
  // render 裡叫：MX.block（block 有種類的：電梯、泳池、錦鯉池、枯山水、床之間、地爐）、MX.wall（北牆、西牆上的東西）、MX.door（茶室西牆的躙口）、
  // MX.fence（庭園前面兩邊的矮竹籬）、MX.lights（衣帽間的吊燈）、MX.top（吊燈本體，家具畫完才畫）；MX.lit 是調暗以後才畫的亮東西（障子、月光）
  const GLYPH = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], R: ['##.', '#.#', '##.', '#.#', '#.#'], B1: ['##..#.', '#.#.#.', '##..#.', '#.#.#.', '##.###'] };
  // 電梯外觀（X.LIFTS）：不鏽鋼、木紋、金色 —— [框, 門亮, 門暗, 邊（暗）, 頂, 門上的亮條]
  const LIFT_PAL = [['#b9bdbf', '#d3d7d8', '#c7cccd', '#8e9396', '#c3c8c9', '#eef0f0'], ['#8a5a36', '#c49a6c', '#b5895c', '#5e3c22', '#9a6a40', '#d9b88a'], ['#c9a24a', '#ecd078', '#dcbc5e', '#9a7a2a', '#d4b05a', '#fff1b8'], ['#2a2c30', '#141618', '#101214', '#0c0d0f', '#26282c', '#4a4f56'], ['#f1eee8', '#d9b45c', '#c9a24a', '#b8913a', '#ece8e0', '#f6e08a'], ['#9aa3a8', '#cfe6ec', '#bcd8e0', '#6f787d', '#aab3b8', '#ffffff'], ['#6e4528', '#f6f0e0', '#efe7d4', '#4e3220', '#5e3c22', '#f6f0e0'], ['#6f7a80', '#9aa6ac', '#8a969c', '#4a5358', '#7d888e', '#c3ccd0'], ['#e8ecef', '#d8dee2', '#cfd6db', '#9aa3a8', '#f4f6f8', '#ffffff'], ['#6b6457', '#8a8272', '#7a7364', '#3d3a33', '#5e584c', '#a39a86'], ['#f4f4f0', '#fbfbf8', '#ecece6', '#c9c9c2', '#e8e8e2', '#ffffff'], ['#c9a24a', '#7a1f2b', '#6a1a25', '#9a7a2a', '#d4b05a', '#f6e08a'], ['#5e3c22', '#6e4528', '#6e4528', '#3d2a1a', '#4e3220', '#8a5a36']];   // 第 3～12 款（2026-12-08）
  // 電梯外觀（2026-12-08，十三款；第一輪審稿後重畫）：電梯井和電梯廂全棟只有一個（側面玻璃、銀灰色的頂每一款都一樣，跟家門口的玻璃電梯井一致），
  //   每一層換的是「門、門框、樓層顯示、按鈕」；門框往側面包 2～3 顆（wrap），材質跟著款式。
  //   L 是畫電梯時給的工具：F 門面上畫一塊、dot 門面上點一顆、ring 門面上一個圓、glyph 樓層數字、DL／DM／DR 門的左、中、右、fl 樓層（'1'…'R'）
  //   door 門；disp 樓層顯示（沒有就是黑框橘字）；btn 按鈕（沒有就是框色的板子＋▲▼，btnPlate／btnArrow 換顏色）；after 電梯頂畫完才畫的；
  //   night 晚上調暗以後才畫的亮東西；dispNight 晚上的樓層顯示；slit 晚上門縫的顏色；slitTop 門縫畫到多高；noSlit 沒有門縫；glow 光暈顏色；wrap、wrapEdge 包到側面那一條
  const BRASS = { btnPlate: '#c9a04a', btnArrow: '#6e5020' };
  // 電梯的側面和頂（2026-12-10，跟著款式）：base 側板、edge 邊框、paint 側面的花樣、roof [頂, 頂的邊]、roofPaint 頂上的東西、night 晚上側面亮的（障子）。不鏽鋼、全玻璃觀景是玻璃側面，不在這裡
  const SIDE = {
    1: { base: '#a8784a', edge: '#5e3c22', roof: ['#9a6a40', '#6e4528'], paint(o) { for (let j = o.by + .3; j < o.J1 - .1; j += .32) o.SF(j, j + .03, 1, o.H - 2, '#8a5a36'); for (let z = 6; z < o.H - 4; z += 9) o.SF(o.by + .1, o.J1 - .1, z, z + .3, '#96683e'); } },
    2: { base: '#c9a24a', edge: '#9a7a2a', roof: ['#d4b05a', '#9a7a2a'], paint(o) { o.SF(o.by + .35, o.by + .55, 1, o.H - 2, '#f6e08a'); o.SF(o.by + 1.15, o.by + 1.27, 1, o.H - 2, '#ecd078'); o.SF(o.by + .1, o.J1 - .1, 20, 20.6, '#9a7a2a'); } },
    3: { base: '#141618', edge: '#0c0d0f', roof: ['#26282c', '#0c0d0f'], paint(o) { for (let k = 0; k < 3; k++) for (let z = 8; z < 34; z++) o.sdot(o.by + .25 + k * .55 + (z - 8) * .018, z, k === 1 ? '#454b55' : '#30343b'); o.SF(o.by, o.J1, 1, 5, '#211b17'); },
      night(o) { o.SF(o.by, o.J1, o.H - 2.4, o.H - 1.6, '#5e646c'); } },   // 2026-12-10：邊緣光降一半，只留上緣
    4: { base: '#f1eee8', edge: '#c9a04a', roof: ['#ece8e0', '#c9a04a'], paint(o) { [[o.by + .2, 40, [[.3, -8], [-.15, -6], [.35, -10]]], [o.by + .9, 30, [[.25, -7], [-.2, -9], [.3, -8]]], [o.by + 1.5, 22, [[-.2, -6], [.2, -9]]]].forEach(([j, z, segs]) => segs.forEach(([dj, dz]) => { const n = Math.ceil(Math.abs(dz) * 1.2); for (let k = 0; k < n; k++) o.sdot(j + dj * k / n, z + dz * k / n, '#cbc4b6'); j += dj; z += dz; }));
      o.SF(o.by + .07, o.by + .12, 1, o.H - 2, '#c9a04a'); o.SF(o.by, o.J1, o.H - 2.6, o.H - 2, '#c9a04a'); } },
    6: { base: '#4e3220', edge: '#2e1e12', roof: ['#5a636b', '#3f4850'], paint(o) { const p0 = o.by + .15, p1 = o.J1 - .15; o.SF(p0, p1, 4, 31, '#fbf8ef'); for (let j = p0 + .3; j < p1 - .05; j += .3) o.SF(j - .025, j + .03, 4, 31, '#6e4f34'); for (let z = 9.5; z < 31; z += 5.5) o.SF(p0, p1, z - .3, z + .4, '#6e4f34'); o.SF(o.by + .1, o.J1 - .1, 31, o.H - 2, '#4e3220'); },
      roofPaint(o) { for (let k = 0; k < 5; k++) { const t = (k + .5) / 5; o.q([o.iso(o.bx - .05, o.by + t * 2 - .02, o.H + .1), o.iso(o.I1 + .05, o.by + t * 2 - .02, o.H + .1), o.iso(o.I1 + .05, o.by + t * 2 + .03, o.H + .1), o.iso(o.bx - .05, o.by + t * 2 + .03, o.H + .1)], '#3f4850'); } },   // 頂：一條條瓦的感覺
      night(o) { const p0 = o.by + .15, p1 = o.J1 - .15; o.SF(p0, p1, 4, 31, '#f0dca4'); for (let j = p0 + .3; j < p1 - .05; j += .3) o.SF(j - .025, j + .03, 4, 31, '#a8844e'); for (let z = 9.5; z < 31; z += 5.5) o.SF(p0, p1, z - .3, z + .4, '#a8844e'); } },
    7: { base: '#8a969c', edge: '#4a5358', roof: ['#7d888e', '#4a5358'], paint(o) { for (let z = 3; z < o.H - 3; z += 4) { o.sdot(o.by + .15, z, '#3d4246'); o.sdot(o.J1 - .15, z, '#3d4246'); } for (let j = o.by + .3; j < o.J1 - .2; j += .25) { o.sdot(j, 2, '#3d4246'); o.sdot(j, o.H - 3, '#3d4246'); }
      const [u, v] = o.onX(o.by + 1, 24); for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.hypot(dx, dy); if (d > 4.3) continue; o.PQ(u + dx, v + dy, d > 3 ? '#c9a04a' : d > 2.6 ? '#9a7a2a' : '#9ed0e0'); } o.PQ(u - 1, v - 2, '#e8f6fa'); } },   // 鐵板、鉚釘、一個圓舷窗
    8: { base: '#e8ecef', edge: '#b8c2c8', roof: ['#f4f6f8', '#b8c2c8'], paint(o) { o.SF(o.by + .1, o.by + .18, 1, o.H - 2, '#cfd6db'); o.SF(o.J1 - .18, o.J1 - .1, 1, o.H - 2, '#cfd6db'); for (let k = 0; k < 6; k++) o.sdot(o.by + .35 + k * .24, 30, k % 2 ? '#3f8fd0' : '#5fb4f0', 2, 1); o.SF(o.by + .3, o.J1 - .3, 12, 13, '#cfd6db'); },
      roofPaint(o) { const [a, c] = o.iso((o.bx + o.I1) / 2, (o.by + o.J1) / 2, o.H); for (let v = -3; v <= 0; v++) { const hw = Math.round(Math.sqrt(9 - v * v) * 1.3); for (let u = -hw; u <= hw; u++) o.PQ(a + u, c + v - 1, u < -hw / 3 && v < -1 ? '#ffffff' : u > hw / 2 ? '#b8c2c8' : '#e8ecef'); } for (let k = 0; k < 6; k++) o.PQ(a + 3, c - 4 - k, '#8e9396'); o.PQ(a + 3, c - 10, '#e0442e'); } },   // 頂上的小圓頂和天線放回頂上（頂是每款自己的了）
    9: { base: '#5e665e', edge: '#3d4a42', roof: ['#6b7368', '#3d4a42'], paint(o) { for (let z = 6; z < o.H - 3; z += 7) o.SF(o.by + .07, o.J1, z, z + .5, '#4e564e'); [[o.by + .4, 12], [o.by + 1.2, 28], [o.by + .9, 37], [o.by + 1.6, 8]].forEach(([j, z]) => { o.sdot(j, z, '#8a5a3a', 2, 2); o.sdot(j + .04, z - 2, '#a8683a'); }); } },   // 灰綠色鐵皮、幾道接縫、一點鏽
    10: { base: '#f4f4f0', edge: '#c9c9c2', roof: ['#fbfbf8', '#c9c9c2'], paint(o) { o.SF(o.by + .07, o.J1, 20.6, 21.3, '#c9c9c2'); for (let j = o.by + .15; j < o.J1 - .05; j += .1) o.SF(j, j + .03, 1, 2.5, '#9aa0a4');   // 冷凍冷藏的分隔線（跟正面對齊）、下緣通風格柵
       o.sdot(o.by + .5, 28, '#f6e27a', 4, 4); o.sdot(o.by + .52, 29, '#9a9a90', 3, 1); o.sdot(o.by + 1.2, 18, '#f2b8c6', 4, 3); o.sdot(o.by + .9, 34, '#e0442e', 2, 2); o.sdot(o.by + 1.5, 10, '#4fb6e0', 2, 2); } },   // 白色烤漆、貼一兩張便條和磁鐵
    11: { base: '#7a1f2b', edge: '#d4b05a', roof: ['#c48d2b', '#9a7a2a'], paint(o) { for (let j = o.by + .15; j < o.J1 - .05; j += .14) { o.SF(j, j + .03, 2, o.H - 4, '#5e1620'); o.SF(j + .05, j + .07, 2, o.H - 4, '#9a2c3a'); } o.SF(o.by + .07, o.by + .13, 1, o.H - 2, '#d4b05a'); o.SF(o.by, o.J1, o.H - 4, o.H - 2, '#d4b05a'); o.SF(o.by, o.J1, 1, 2, '#d4b05a');
      [.5, 1.05, 1.6].forEach(d => o.SF(o.by + d, o.by + d + .05, 3, o.H - 6, '#c0485a'));   // 三條布褶亮線
      for (let j = o.by + .1; j < o.J1 - .05; j += .04) o.SF(j, j + .04, o.H - 6 - Math.sin((j - o.by) * 4.7) * 1.2, o.H - 5 - Math.sin((j - o.by) * 4.7) * 1.2, '#e8c873'); } },   // 上緣一條金色帷幔繩（垂成弧）   // 金框加紅絨布
    12: { base: '#3d2a1a', edge: '#5e3c22', roof: ['#6e4528', '#4e3220'], paint(o) { const BK = ['#d0503a', '#3f7fd0', '#3faa7a', '#f0c24a', '#f4efe4', '#7a4fb0', '#e07a3a', '#2f9a9a', '#c9407a', '#5fb04a'];
      for (let z = 1, row = 0; z < o.H - 3; z += 6, row++) { o.SF(o.by + .07, o.J1, z - 1, z, '#8a5a36'); let j = o.by + .1, k = row * 5; while (j < o.J1 - .06) { const w = .07 + hash(k, 3) * .05, h = 3.4 + hash(3, k) * 1.4, c = BK[Math.floor(hash(k, row + 9) * BK.length)]; o.SF(j, Math.min(o.J1, j + w), z, z + h, c); j += w + .015; k++; } } } },   // 側面也是書櫃
  };
  const LIFT_STY = {
    0: { wrap: '#b9bdbf', wrapEdge: '#8e9396' },
    1: { wrap: '#8a5a36', wrapEdge: '#5e3c22' },
    2: Object.assign({ wrap: '#c9a24a', wrapEdge: '#9a7a2a',   // 金色：門上一條寬的亮金反光、邊緣深金（第一段審稿）
      door(L) { const { F, bx, bw, I1 } = L; F(bx + .62, bx + .86, 1, 30, '#f6e08a'); F(bx + bw / 2 + .22, bx + bw / 2 + .42, 1, 30, '#f6e08a'); F(bx + .3, bx + .36, 0, 32, '#9a7a2a'); F(I1 - .52, I1 - .45, 0, 32, '#9a7a2a'); F(bx + .3, I1 - .45, 31, 32, '#9a7a2a'); } }, BRASS),
    3: { wrap: '#2a2c30', wrapEdge: '#0c0d0f', btnPlate: '#1a1c1f', btnArrow: '#9aa0a6',   // 黑鏡面：整片黑色鏡面門，淡淡的房間倒影、斜斜幾道反光；晚上框邊一顆亮灰的邊緣光，門縫跟其他款一樣暖黃
      door(L) { const { F, dot, DL, DR } = L; F(DL, DR, 0, 31, '#121416'); F(DL, DR, 1, 6, '#211b17'); F(DL, DR, 6, 6.6, '#2a231d'); F(DL + .1, DL + .45, 17, 26, '#1d2228'); F(DL + .1, DL + .45, 21, 21.5, '#151719');
        for (let k = 0; k < 3; k++) for (let z = 8; z < 30; z += 1) dot(DL + .12 + k * .38 + (z - 8) * .018, z, k === 1 ? '#454b55' : '#30343b'); },
      night(L) { const { F, bx, I1, H } = L; F(bx, bx + .09, 0, H - 1.5, '#6a7078'); F(bx, I1, H - 2.5, H - 1.5, '#6a7078'); } },   // 2026-12-10：只留左、上兩條邊，亮度降一半
    4: Object.assign({ wrap: '#f1eee8', wrapEdge: '#cfc9bd',   // 白大理石：白大理石框、淺灰白的門、門邊 1 顆黃銅細邊；框和門上兩三條會轉折的淡灰斜紋
      door(L) { const { F, dot, DL, DM, DR, bx, I1 } = L; F(DL, DM - .1, 0, 31, '#f3f0ea'); F(DM - .02, DR, 0, 31, '#e4e0d8'); F(bx + .26, bx + .35, 0, 32, '#c9a04a'); F(I1 - .5, I1 - .41, 0, 32, '#c9a04a'); F(bx + .26, I1 - .41, 31.2, 32, '#c9a04a');
        [[bx + .1, 40, [[.35, -9], [-.2, -7], [.45, -12], [-.1, -8]]], [bx + .55, 26, [[.4, -6], [-.25, -8], [.5, -9]]], [bx + 1.15, 34, [[-.3, -10], [.35, -8], [-.2, -9]]]].forEach(([a, z, segs]) => { segs.forEach(([da, dz]) => { const n = Math.ceil(Math.abs(dz) * 1.2); for (let k = 0; k < n; k++) dot(a + da * k / n, z + dz * k / n, '#cbc4b6'); a += da; z += dz; }); }); } }, BRASS),
    5: { wrap: '#c3c8c9', wrapEdge: '#8e9396', wrapW: .09,   // 全玻璃觀景（第二輪審稿）：正面整片跟側面同一種淡藍玻璃＋斜反光，門框只留 1 顆銀邊；玻璃後面是深灰色的電梯井，中間一個小一圈的電梯廂（米色牆、扶手、頂燈），廂頂兩條鋼纜往上通到頂，旁邊一塊深灰配重塊
      door(L) { const { F, dot, bx, I1, H } = L, A = bx + .09, B = I1 - .09, c0 = bx + .42, c1 = I1 - .5;
        F(A, B, 0, H - 1, '#7f949c'); F(c0, c1, 1, 29, '#e9e0c9'); F(c0, c0 + .06, 1, 29, '#cdbf9f'); F(c1 - .06, c1, 1, 29, '#cdbf9f'); F(c0, c1, 1, 2.5, '#a8845a'); F(c0 + .08, c1 - .08, 12, 12.8, '#9aa3a8'); F((c0 + c1) / 2 - .15, (c0 + c1) / 2 + .15, 27.5, 28.5, '#fff3cf');   // 2026-12-10：後面的井淡一點，整片看起來是淡藍玻璃
        F(c0 - .03, c1 + .03, 29, 31, '#8e9396'); F(c0 + .1, c0 + .18, 31, H - 1, '#8e9396'); F(c1 - .18, c1 - .1, 31, H - 1, '#8e9396');
        F(bx + .16, bx + .34, 16, 25, '#b9bdbf'); F(bx + .16, bx + .34, 24.4, 25, '#e1e5e6'); F(bx + .16, bx + .2, 16, 25, '#8e9396'); F(bx + .24, bx + .26, 25, H - 1, '#3d4246');   // 配重塊亮一點的灰＋一條 1 顆寬的纜繩
        F(A, B, 0, H - 1, 'rgba(190,228,238,.42)'); F(L.DL - .05, L.DR + .05, 0, 32, 'rgba(190,228,238,.18)'); for (let k = 0; k < 3; k++) { const z0 = 6 + k * 12; for (let z = z0; z < z0 + 10; z++) dot(A + .12 + k * .5 + (z - z0) * .025, z, 'rgba(255,255,255,.55)'); }   // 正面兩扇門也是跟側面一樣的淡藍玻璃
        F(bx, A, 0, H, '#c3c8c9'); F(B, I1, 0, H, '#aab0b3'); F(bx, I1, H - 1, H, '#c3c8c9'); F(bx, I1, 0, .8, '#aab0b3'); F(L.DM - .02, L.DM + .01, 0, 31, 'rgba(195,200,201,.8)'); },
      night(L) { const { F, dot, bx, I1 } = L, c0 = bx + .42, c1 = I1 - .5;   // 晚上：電梯廂裡面暖黃、從上往下漸暗，加頂燈；邊線不單獨亮，玻璃只帶一點反光
        { const g0 = L.x; g0.save(); g0.globalAlpha = .42; for (let z = 2.5; z < 29; z += 1) { const t = (z - 2.5) / 26.5, r = Math.round(170 + 85 * t), g = Math.round(130 + 103 * t), b2 = Math.round(70 + 98 * t); F(c0 + .06, c1 - .06, z, z + 1, `rgb(${r},${g},${b2})`); } g0.restore(); }   // 2026-12-10：只有廂裡淡淡亮，不要整扇金黃
        F((c0 + c1) / 2 - .15, (c0 + c1) / 2 + .15, 27.5, 28.5, '#ffffff'); for (let k = 0; k < 2; k++) for (let z = 8 + k * 14; z < 16 + k * 14; z++) dot(bx + .2 + k * .6 + (z - 8 - k * 14) * .025, z, 'rgba(255,255,255,.25)'); },
      disp(L) { const { F, DM } = L; F(DM - .3, DM + .2, 36, 41, '#1e2226'); L.glyph(DM - .05, 38.5, L.night ? '#ffb070' : '#f08a3a'); },   // 樓層顯示小一點，兩條鋼纜從兩邊露出來
      dispNight(L) { L.glyph(L.DM - .05, 38.5, '#ffb070'); },
      noSlit: 1, glow: '255,225,170' },
    6: Object.assign({ wrap: '#4e3220', wrapEdge: '#2e1e12',   // 和風格子門：照茶室的障子：深色木框、白的障子紙、橫豎木條一格一格（組子）、下面一塊腰板；樓層是一塊木牌（壱、弐、参、屋）
      leaves(L) { const M = (L.DL + L.DR) / 2; return [[L.DL, M - .04], [M + .04, L.DR]]; },   // 左右兩扇一樣寬、格子一樣（第二輪審稿）：每扇直的 3 格、橫的 5 格
      grid(L, a0, a1, col) { const p0 = a0 + .07, p1 = a1 - .07, cw = (p1 - p0) / 3; for (let k = 1; k < 3; k++) L.F(p0 + k * cw - .025, p0 + k * cw + .035, 4, 30, col); for (let m = 1; m < 5; m++) { const z = 4 + m * 26 / 5; L.F(p0, p1, z - .3, z + .4, col); } },
      door(L) { const { F } = L, S = LIFT_STY[6]; S.leaves(L).forEach(([a0, a1]) => { F(a0, a1, 0, 31, '#4e3220'); F(a0 + .07, a1 - .07, 4, 30, '#fbf8ef'); S.grid(L, a0, a1, '#6e4f34'); F(a0 + .07, a1 - .07, 1, 3.5, '#6e4528'); }); },
      night(L) { const { F } = L, S = LIFT_STY[6]; S.leaves(L).forEach(([a0, a1]) => { F(a0 + .07, a1 - .07, 4, 30, '#f0dca4'); S.grid(L, a0, a1, '#a8844e'); }); },
      disp(L) { const { F, bx, I1 } = L; F(bx + .45, I1 - .6, 34.5, 42, '#4e3220'); F(bx + .52, I1 - .67, 35.2, 41.3, '#d9b98a'); L.txt(false); },
      dispNight(L) { const { F, bx, I1 } = L; F(bx + .52, I1 - .67, 35.2, 41.3, '#f0d8a8'); L.txt(true); },
      kanji: { 1: '壱', 2: '弐', 3: '参', R: '屋' }, slit: '#ffd890', glow: '255,205,130' }, BRASS),
    7: { wrap: '#6f7a80', wrapEdge: '#4a5358', noSlit: 1,   // 船艙門：圓角的一整扇鐵門、高門檻、一圈鉚釘、門邊壓緊用的把手、圓形舷窗（黃銅圈）、轉盤把手；樓層是黃銅圓錶
      door(L) { const { F, dot, DL, DR, DM, bx, I1, ring } = L; F(DL, DR, 3, 31, '#8a969c'); F(DL, DR, 30, 31, '#6f7a80'); F(DL, DL + .05, 3, 31, '#a8b3b8'); F(DR - .05, DR, 3, 31, '#5a6469');
        for (const [a, z] of [[DL, 30], [DR - .09, 30], [DL, 3], [DR - .09, 3]]) dot(a, z, '#6f7a80', 1, 1);
        L.box(DL - .1, L.J1 - .02, DR + .1, L.J1 + .16, 0, 3.5, '#353c40', '#2a3033', '#6f7a80');   // 門檻：比地面高、深一點（第二輪審稿）
        for (let z = 5; z < 31; z += 4) { dot(bx + .17, z, '#3d4246'); dot(I1 - .3, z, '#3d4246'); } for (let a = bx + .35; a < I1 - .4; a += .25) dot(a, 33, '#3d4246');
        [9, 24].forEach(z => { F(DL - .06, DL + .1, z, z + 1.2, '#3d4246'); F(DL + .02, DL + .06, z - 1, z + 2.2, '#3d4246'); F(DR - .1, DR + .06, z, z + 1.2, '#3d4246'); F(DR - .06, DR - .02, z - 1, z + 2.2, '#3d4246'); });
        ring(DM, 22, 4.2, 2.8, '#c9a04a', '#9ed0e0'); ring(DM, 11, 3, 2, '#4a5358', null); for (const [u, v] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { const [a, c] = L.onY(L.J1)(DM, 11); L.P(a + u, c + v, '#4a5358'); } },
      disp(L) { const { DM } = L; L.ring(DM, 38.5, 4.4, 3.2, '#c9a04a', '#f4efe0'); L.glyph(DM, 38.5, '#3a3d48'); },
      dispNight(L) { L.ring(L.DM, 38.5, 3.2, 0, '#fff4d6', null); L.glyph(L.DM, 38.5, '#5a3a20'); },
      night(L) { L.ring(L.DM, 22, 2.8, 0, '#ffe9a8', null); }, glow: '255,225,170' },
    8: { wrap: '#e8ecef', wrapEdge: '#b8c2c8', btnPlate: '#cfd6db', btnArrow: '#3f8fd0',   // 太空艙：白色機身、四角削圓、正面一圈圓角艙門框、門上一個圓形小窗、門楣一排藍色指示燈、頂上一個小圓頂＋天線、門口地上一點白煙；藍色數位字
      door(L) { const { F, dot, DL, DR, DM, bx, I1, H, x, iso, J1, ring } = L;
        for (const [a, z] of [[bx, H - 2], [bx + .09, H - 2], [bx, H - 3], [I1 - .09, H - 2], [I1 - .18, H - 2], [I1 - .09, H - 3], [bx, 0], [I1 - .09, 0]]) dot(a, z, '#b8c2c8');
        F(DL - .1, DR + .1, 0, 33, '#b8c2c8'); F(DL - .05, DR + .05, 0, 32, '#9aa6ae'); F(DL, DR, 0, 31, '#dfe4e8'); for (const [a, z] of [[DL - .1, 32], [DR + .01, 32], [DL - .05, 31], [DR - .04, 31]]) dot(a, z, '#e8ecef');
        F(DL + .05, DR - .05, 1, 30, '#e8ecf0'); ring(DM - .03, 22, 3, 2, '#9aa6ae', '#2a3a5a'); dot(DM - .1, 20, '#7fb4e0');
        F(DL, DR, 11, 12.5, '#2a2e31'); for (let a = DL + .04; a < DR; a += .2) F(a, a + .1, 11, 12.5, '#f0c24a');
        for (let k = 0; k < 5; k++) dot(bx + .42 + k * .25, 33.5, k % 2 ? '#3f8fd0' : '#5fb4f0', 2, 1);
        x.save(); for (let k = 0; k < 9; k++) { const [a, c] = iso(bx + .35 + hash(k, 3) * 1.3, J1 + .15 + hash(3, k) * .5, hash(k, k) * 3); x.globalAlpha = .28 + hash(k, 9) * .2; x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(a, c, 4 + hash(9, k) * 3, 2 + hash(k, 2) * 1.5, 0, 0, Math.PI * 2); x.fill(); } x.restore(); },
      disp(L) { const { F, bx, I1, DM } = L; F(bx + .5, I1 - .65, 35, 41, '#0e1a2e'); L.glyph(DM - .05, 38.5, '#4fd0ff'); },
      dispNight(L) { L.glyph(L.DM - .05, 38.5, '#bff2ff'); },
      night(L) { const { dot, bx } = L; for (let k = 0; k < 5; k++) dot(bx + .42 + k * .25, 33.5, k % 2 ? '#7fd8ff' : '#bff2ff', 2, 1); L.ring(L.DM - .03, 22, 2, 0, '#9fd8ff', null); },
      slit: '#cfeaff', glow: '170,220,255' },
    9: { wrap: '#5e665e', wrapEdge: '#3d4a42', btnPlate: '#3d3a33', btnArrow: '#c9b48a', noSlit: 1,   // 老公寓鐵柵門：伸縮菱形鐵柵（斜的鐵條交叉成菱形、每個折點一根直桿、上下橫軌、邊上一個拉把、一點鏽），空隙看得到後面比較暗的小電梯廂；樓層是半圓形指針錶
      door(L) { const { F, DL, DR, DM } = L; F(DL, DR, 0, 31, '#efe8da'); for (let a = DL + .2; a < DR; a += .3) F(a, a + .03, 2, 29, '#ddd3c0'); F(DL, DR, 0, 2, '#b8ab90'); F(DM - .05, DM + .05, 27, 28.5, '#e8d9a0'); L.gate(); },
      night(L) { const { F, DL, DR, DM } = L; F(DL, DR, 2, 30, '#f2d28a'); F(DM - .06, DM + .06, 27.5, 29.2, '#fffbe8'); L.gate(true); },
      disp(L) { L.dial(false); }, dispNight(L) { L.dial(true); }, glow: '255,210,140' },
    10: { wrap: '#f4f4f0', wrapEdge: '#c9c9c2', btnPlate: '#e8e8e2', btnArrow: '#7a8086',   // 冰箱門：雙門冰箱（上面 1/3 冷凍、下面冷藏，一條橫縫）、兩根直長條把手、門上貼滿磁鐵和便條紙；樓層顯示做成冰箱面板的溫度「1°」；晚上門縫透一點冷光
      door(L) { const { F, dot, DL, DR, DM } = L; F(DL, DR, 0, 31, '#fbfbf8'); F(DL, DR, 0, 2, '#c9c9c2'); for (let a = DL + .05; a < DR; a += .1) F(a, a + .03, 0, 1.5, '#9aa0a4'); F(DL, DR, 20.6, 21.3, '#c9c9c2');
        F(DM - .19, DM - .12, 3, 19.5, '#a8aeb2'); F(DM + .06, DM + .13, 3, 19.5, '#a8aeb2'); F(DM - .19, DM - .12, 22.5, 29.5, '#a8aeb2'); F(DM + .06, DM + .13, 22.5, 29.5, '#a8aeb2');
        [[DL + .12, 27, '#f6e27a', 3, 3], [DL + .3, 15, '#f2b8c6', 3, 3], [DM + .22, 26, '#cfe6f5', 3, 4], [DR - .25, 12, '#f6e27a', 3, 3], [DL + .1, 6, '#d8eccb', 3, 3], [DM + .3, 8, '#ffd0a0', 3, 3]].forEach(([a, z, c, w, h]) => { dot(a, z, c, w, h); dot(a, z + 1, '#9a9a90', w - 1, 1); });
        [[DL + .42, 28.5, '#e0442e'], [DL + .08, 18, '#4fb6e0'], [DM + .4, 29, '#5fc66a'], [DM + .45, 16, '#f0c24a'], [DR - .1, 25, '#e0442e'], [DL + .5, 4, '#8a5aa8'], [DL + .25, 10, '#ff8a3a'], [DM + .25, 18.5, '#c84aa0'], [DR - .2, 5, '#3f7fd0'], [DL + .5, 24, '#5fc66a'], [DM + .5, 23, '#f06aa0']].forEach(([a, z, c]) => dot(a, z, c, 2, 2)); },
      degC(L, col) { const [a, c] = L.onY(L.J1)(L.DM - .02, 37); L.glyph(L.DM - .34, 37, col); [[0, -2], [1, -2], [2, -2], [0, -1], [2, -1], [0, 0], [1, 0], [2, 0]].forEach(([u, v]) => L.P(a + u, c + v - 1, col)); [[4, -2], [5, -2], [6, -2], [4, -1], [4, 0], [4, 1], [4, 2], [5, 2], [6, 2]].forEach(([u, v]) => L.P(a + u, c + v, col)); },   // 「1°C」（第二輪審稿：度的符號放大）
      disp(L) { const { F, bx, I1 } = L; F(bx + .38, I1 - .52, 33, 40.5, '#c9c9c2'); F(bx + .43, I1 - .57, 33.6, 39.9, '#dfe9ee'); LIFT_STY[10].degC(L, '#3a6a8a'); },
      dispNight(L) { LIFT_STY[10].degC(L, '#9fe0ff'); },
      slit: '#eaf6ff', glow: '200,235,255' },
    11: Object.assign({ wrap: '#7a1f2b', wrapEdge: '#d4b05a', slitTop: 27,   // 浣熊大王御用：酒紅絨布門簾（一摺一摺、上面一條垂幔、金色流蘇、兩邊金色綁帶）、門楣上一枚浣熊徽章（avatar.js 的浣熊大王，在門縫上面）、電梯頂上一頂金色皇冠
      door(L) { const { F, dot, DL, DR } = L; F(DL, DR, 0, 31, '#7a1f2b'); for (let a = DL + .07; a < DR; a += .14) { F(a, a + .03, 0, 27, '#5e1620'); F(a + .05, a + .07, 0, 27, '#9a2c3a'); }
        F(DL, DR, 27, 31, '#5e1620'); F(DL, DR, 30, 31, '#9a2c3a'); for (let a = DL + .04; a < DR; a += .1) dot(a, 26.5, '#d4b05a'); dot(DL + .05, 14, '#d4b05a', 2, 3); dot(DR - .12, 14, '#d4b05a', 2, 3); },
      disp(L) { const { F, I1, DM, x } = L; F(DM + .25, I1 - .55, 36, 42, '#9a7a2a'); F(DM + .3, I1 - .6, 36.6, 41.4, '#2a1a12'); L.glyph(DM + .42, 39, '#f6d77a');
        const [a, c] = L.onY(L.J1)(DM - .25, 34), A = root.Avatar; L.ring(DM - .25, 34, 4.6, 0, '#d4b05a', null); L.ring(DM - .25, 34, 4.6, 3.9, '#9a7a2a', null); if (A && A.draw) A.draw(x, 'raccoon', a + .5, c + .5, 3.7); },
      dispNight(L) { L.glyph(L.DM + .42, 39, '#fff1b8'); },
      after(L) { const { F, dot, bx, I1, H } = L; F(bx + .35, I1 - .35, H, H + 2, '#c48d2b'); F(bx + .35, I1 - .35, H + 1.5, H + 2, '#f6d77a');
        [[bx + .45, 4], [bx + 1, 6], [I1 - .45, 4]].forEach(([a, h]) => { for (let k = 0; k < h; k++) F(a - .1 + k * .015, a + .1 - k * .015, H + 2 + k, H + 3 + k, k < 1 ? '#c48d2b' : '#f6d77a'); dot(a, H + 2 + h, '#fff1b8'); });
        dot(bx + .72, H + 1, '#3f6fb3', 2, 1); dot(bx + 1.25, H + 1, '#e0442e', 2, 1); },
      night(L) { const { dot, bx, I1, H } = L; dot(bx + 1, H + 8, '#ffffff'); dot(bx + .45, H + 6, '#fff1b8'); dot(I1 - .45, H + 6, '#fff1b8'); dot(bx + .72, H + 1, '#7fa8ff', 2, 1); dot(bx + 1.25, H + 1, '#ff7060', 2, 1); },
      slit: '#ffd0a0', glow: '255,150,120' }, BRASS),
    12: { wrap: '#5e3c22', wrapEdge: '#3d2a1a', wrapBooks: 1,   // 小吳鴨書櫃門：門是一整面書櫃，塞滿精裝書（直的一排、偶爾疊成一落），中間一條門縫；樓層數字藏在門上面那排一本書的書背上，按鈕是一本抽出一半的書
      door(L) { const { F, DL, DR, bx, I1 } = L; F(DL, DR, 0, 31, '#3d2a1a'); L.books(DL, DR, 1, 31); F(DL, DR, 30, 31, '#8a5a36');
        F(bx + .3, I1 - .45, 33, 43, '#3d2a1a'); F(bx + .3, I1 - .45, 32.4, 33.2, '#8a5a36'); L.books(bx + .32, I1 - .47, 33.2, 42, 1); },
      disp(L) { const { F, DM } = L; F(DM - .2, DM + .1, 33.2, 42, '#e8d9b0'); F(DM - .2, DM + .1, 40.8, 42, '#c9a14a'); F(DM - .2, DM + .1, 34, 34.8, '#c9a14a'); L.glyph(DM - .06, 37.8, '#7a5a20'); },
      dispNight(L) { L.glyph(L.DM - .06, 37.8, '#ffe0a0'); },
      btn(L) { const { box, I1, J1 } = L; box(I1 - .36, J1 - .02, I1 - .2, J1 + .24, 13, 23, '#c0483a', '#8f2c23', '#e8d9b0'); L.F(I1 - .36, I1 - .2, 21, 22, '#e8c873'); },
      glow: '255,210,150' },
  };
  // 茶室的榻榻米：八疊、祝儀敷き（四個角不會碰在同一點），每疊 2 × 4 格，長邊有布邊（疊緣）
  const TATAMI = X.TATAMI_TEA || X.TATAMI;   // 鋪法在規則裡（2026-12-18 茶室放大成 12×10 十五疊：點前畳 [10, 2, 2, 4]、炉畳 [8, 4, 2, 4]），平面圖也用同一份
  // 捌・影音室的布幕：跟著階梯座位，正對座位、寬到座位兩邊各縮半格（座位 9 格 → 布幕 8 格，北牆一半），高 3～43
  let SLEEPERS = null;   // 這次畫的房間裡，床上睡著誰（render 的 opt.sleepers）
  const cinemaScreen = r => { const b = (r.block || []).find(q => q[4] === 'seats') || [3, 6, 4, 5]; return { a0: b[0] + .5, a1: b[0] + b[2] - .5, z0: 3, z1: 43 }; };
  // 捌・客房・松（2026-12-16 放大成 14×8 十四疊，祝儀敷き，四個角不會碰在同一點）：每疊 2×4 格，[x, y, 寬, 深]；北牆的床之間、壁櫥蓋在上面
  const TATAMI_G = [[0, 0, 4, 2], [4, 0, 4, 2], [8, 0, 2, 4], [10, 0, 4, 2], [0, 2, 2, 4], [2, 2, 4, 2], [6, 2, 2, 4], [10, 2, 2, 4], [12, 2, 2, 4], [2, 4, 4, 2], [8, 4, 2, 4], [0, 6, 4, 2], [4, 6, 4, 2], [10, 6, 4, 2]];
  function tatamiGPx(i, j) { const m = TATAMI_G.find(([a, b, w, h]) => i >= a && i < a + w && j >= b && j < b + h); if (!m) return null; const [a, b, w, h] = m, long = w > h;
    const dl = long ? Math.min(j - b, b + h - j) : Math.min(i - a, a + w - i), ds = long ? Math.min(i - a, a + w - i) : Math.min(j - b, b + h - j);
    if (dl < .1 || ds < .1) return Math.min(dl, ds) < .05 ? '#3a3d48' : '#4d5160';
    const t = long ? i : j; return (Math.floor(t * 12) % 2) ? '#c2c48a' : '#b5b77c'; }
  function tatamiPx(i, j) {
    if (i < 4 && j >= 1 && j < 2) { const u = i * 10; return j < 1.06 ? '#6e4f34' : (Math.floor(u) % 10 === 9) ? '#8a6a48' : hash(Math.floor(u / 10), 5) > .5 ? '#b89468' : '#ae8a5e'; }   // 床之間前面露出的那一條：木板地（板畳，第二輪審稿）
    const m = TATAMI.find(([a, b, w, h]) => i >= a && i < a + w && j >= b && j < b + h); if (!m) return null; const [a, b, w, h] = m, long = w > h;
    const dl = long ? Math.min(j - b, b + h - j) : Math.min(i - a, a + w - i), ds = long ? Math.min(i - a, a + w - i) : Math.min(j - b, b + h - j);
    if (dl < .1 || ds < .1) return Math.min(dl, ds) < .05 ? '#3a3d48' : '#4d5160';   // 疊緣（深藍黑的布邊）；短邊的接縫也畫一樣深（第二輪審稿：前排兩張中間那條太淡）
    return (Math.floor((long ? i : j) * 6) % 2) ? '#c9c597' : '#d2ce9f';   // 藺草的織紋：一條一條跟長邊垂直
  }
  // 錦鯉：魚的形狀（頭圓、往後變細、小尾巴），沒有外框；t：k 紅白、g 黃金、s 大正三色；fl：頭朝左
  // 錦鯉（2026-12-10 統一：屋內的房子附的四隻、買的錦鯉、家門口都用這一張）：從上面看的一條魚，11 × 5 顆，頭朝右（fl：頭朝左）；頭圓、身體往後變細、分叉的小尾巴、兩片胸鰭，沒有外框
  //   t：k 紅白、s 大正三色、g 黃金。P(x, y, 色, 寬, 高)
  // 錦鯉（從上面看的一條魚：頭圓、身體往後變細、分岔小尾巴、兩片胸鰭，沒有描邊）：小的 11×5 給家門口（xiaodao-door.js 有一份一樣的），
  //   大的 13×6 給屋內（柒第一輪審稿：手機上才不會只剩小點）。花紋：紅白只有紅、不要黑；大正三色白底、紅少一點、兩塊 2×2 的黑斑；黃金一條亮的背脊
  const KOI_S = { spr: ['......ff...', 'tt..bbbbbe.', '.tbbbbbbbbb', 'tt..bbbbbe.', '......ff...'],
    k: { r: [[1, 6], [1, 7], [2, 7], [2, 8], [2, 9], [3, 5], [2, 4]] }, s: { r: [[1, 7], [1, 8], [2, 9]], k: [[1, 4], [1, 5], [2, 4], [2, 5], [2, 7], [2, 8], [3, 7], [3, 8]] }, g: { h: [[2, 4], [2, 5], [2, 6], [2, 7], [2, 8]] } };
  const KOI_HOUSE = [[1.1, 1.6, 'k'], [1.8, 2.6, 'g'], [3.5, 1.8, 's'], [4.1, 2.7, 'k']];   // 池子附的四條（離池子左上角幾格）
  const KOI_B = { spr: ['.......ff....', 'tt...bbbbbbe.', '.ttbbbbbbbbbb', '.ttbbbbbbbbbb', 'tt...bbbbbbe.', '.......ff....'],
    k: { r: [[1, 6], [1, 7], [1, 8], [2, 7], [2, 8], [2, 9], [2, 10], [3, 9], [3, 10], [3, 4], [3, 5], [4, 5], [2, 11]] },
    s: { r: [[1, 9], [1, 10], [2, 10], [2, 11]], k: [[1, 5], [1, 6], [2, 5], [2, 6], [3, 8], [3, 9], [4, 8], [4, 9]] }, g: { h: [[2, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [2, 10]] } };
  function koiSprite(P, a, c, t, fl, big) { const K = big ? KOI_B : KOI_S, W2 = K.spr[0].length, base = t === 'g' ? '#f0c24a' : '#f8f4ec', fin = t === 'g' ? '#f6dc8a' : '#e8ddd0', sp = K[t] || {}, x0 = a - (W2 >> 1), y0 = c - (K.spr.length >> 1), has = (L, j, i) => (L || []).some(([jj, ix]) => jj === j && ix === i);
    K.spr.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const ii = fl ? W2 - 1 - i : i; let col = ch === 'f' || ch === 't' ? fin : ch === 'e' ? '#2a2a2a' : base;
      if (ch === 'b') { if (has(sp.r, j, i)) col = '#e0442e'; if (has(sp.k, j, i)) col = '#2a2a2a'; if (has(sp.h, j, i)) col = '#fff1b8'; }
      P(x0 + ii, y0 + j, col, 1, 1); })); }
  // 四つ目垣（矮竹籬，跟島上、家門口同一個顏色）：立柱、直的竹子一根根、橫的兩條、交叉的地方黑色結繩
  function bambooFence(o, i0, j0, i1, j1) { const { q, iso, x } = o, L = Math.hypot(i1 - i0, j1 - j0); if (L < .05) return; const at = t => [i0 + (i1 - i0) * t, j0 + (j1 - j0) * t], n = Math.max(1, Math.round(L / .33));
    const bar = (t0, t1, z0, z1, c) => { const [a0, b0] = at(t0), [a1, b1] = at(t1); q([iso(a0, b0, z0), iso(a1, b1, z0), iso(a1, b1, z1), iso(a0, b0, z1)], c); };
    for (let k = 0; k <= n; k++) { const t = k / n, post = k % 3 === 0, w = .035 / L; if (post) { const [i, j] = at(t); q([iso(i - .05, j, 0), iso(i + .05, j, 0), iso(i + .05, j, 12), iso(i - .05, j, 12)], '#7a7444'); q([iso(i - .05, j, 12), iso(i + .05, j, 12), iso(i + .05, j, 12.6), iso(i - .05, j, 12.6)], '#c8c080'); }
      else bar(Math.max(0, t - w), Math.min(1, t + w), 0, 10, k % 2 ? '#b8b070' : '#a8a064'); }
    [4, 8].forEach(z => { bar(0, 1, z, z + .9, '#b8b070'); bar(0, 1, z - .3, z, '#8e8a4e'); for (let k = 0; k <= n; k++) { const [i, j] = at(k / n), [a, b] = iso(i, j, z + .4); x.fillStyle = '#1e1c16'; x.fillRect(Math.round(a), Math.round(b), 1, 1); } }); }
  const fireGlow = (xx, a, c, r) => { xx.save(); xx.globalCompositeOperation = 'lighter'; const g = xx.createRadialGradient(a, c, 0, a, c, r); g.addColorStop(0, 'rgba(255,170,80,.55)'); g.addColorStop(1, 'rgba(255,140,60,0)'); xx.fillStyle = g; xx.fillRect(a - r, c - r, r * 2, r * 2); xx.restore(); };   // 火、炭火晚上的光暈（2026-12-09）
  const glowOn = (xx, a, c, r, col, al, flat) => { xx.save(); xx.translate(a, c); if (flat) xx.scale(1, .5); const g = xx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`); xx.fillStyle = g; xx.fillRect(-r, -r, r * 2, r * 2); xx.restore(); };
  const closetLamps = r => r.h > 6 ? [r.h / 4, r.h * 3 / 4] : [r.h / 2];   // 衣帽間吊燈的位置（南北向第幾格）
  const MX = { lit: [], shoji: [],
    fence: bambooFence,
    // 茶室西牆（朝庭園）的門：躙口，矮矮一扇木板門（客人要彎腰爬進來）
    door(at, [a0, a1], o) { if (o.r.glass) {   // 玖・溫室花園（2026-12-18）：跟宴會廳之間是一扇玻璃門（白框、玻璃、細門把）
        const q = o.q, R2 = (b0, b1, z0, z1, c) => q([at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)], c);
        R2(a0 - .12, a1 + .12, 0, 36, '#f6f6f2'); R2(a0, a1, 0, 34.5, '#d6e8ec'); R2((a0 + a1) / 2 - .03, (a0 + a1) / 2 + .03, 0, 34.5, '#f6f6f2'); R2(a0 + .1, a0 + .16, 4, 30, '#eef8fb'); R2((a0 + a1) / 2 + .1, (a0 + a1) / 2 + .16, 4, 30, '#eef8fb'); R2((a0 + a1) / 2 - .14, (a0 + a1) / 2 - .08, 15, 19, '#c9a24a'); return true; }
      if (!o.r.wa) return false;
      const q = o.q, R2 = (b0, b1, z0, z1, c) => q([at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)], c), b0 = a0 + .15, b1 = a1 - .15;
      R2(b0 - .1, b1 + .1, 0, 13, '#3d2a1a'); R2(b0, b1, 0, 12, '#a8845a'); for (let t = b0 + .2; t < b1; t += .2) R2(t - .02, t + .02, 0, 12, '#7c5a38'); R2(b0, b1, 11, 12, '#8a6a48'); R2(b0, b1, 4, 5, '#8a6a48');
      const [ka, kb] = at(b1 - .15, 6); o.x.fillStyle = '#2a2622'; o.x.fillRect(Math.round(ka), Math.round(kb), 1, 2); return true; },
    // 牆上的東西：茶室的障子、海景套房的落地窗、露天房間女兒牆上的玻璃欄杆、庭園後面兩邊的竹籬
    wall(o) { if (MX.wall9(o)) return; const { night, r, q, x, onN, onWl } = o, R2 = (at, b0, b1, z0, z1, c) => q([at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)], c);
      if (r.oshi) {   // 捌・客房・松的壁櫥（第二輪審稿）：跟牆面齊平的兩扇襖，高到門楣，中間一條橫線；不凸出、沒有頂蓋
        const [a0, a1] = r.oshi, fr = '#6e4f34', fu = '#efe6d2', ZT = 31;
        R2(onN, a0, a1, 0, ZT + 1, fr); [[a0 + .06, (a0 + a1) / 2 - .02, 1], [(a0 + a1) / 2 + .02, a1 - .06, 0]].forEach(([b0, b1, rt]) => { R2(onN, b0, b1, .8, ZT, fu); R2(onN, b0, b1, 15.3, 15.9, '#b89c74'); const hx = rt ? b1 - .18 : b0 + .18; R2(onN, hx - .05, hx + .05, 13, 16, '#8a6a48'); R2(onN, hx - .02, hx + .02, 13.6, 15.4, '#5e3c22'); });
        R2(onN, a0 - .05, a1 + .05, ZT + 1, ZT + 2.2, '#5e3c22');   // 門楣
      }
      if (r.wa2) {   // 捌・客房・松：西牆兩扇障子（不要窗簾），晚上淡淡亮
        [[.1, .4], [.6, .9]].map(([u, v]) => [u * r.h, v * r.h]).forEach(([a0, a1]) => { R2(onWl, a0 - .1, a1 + .1, 9, 29, '#6e4f34'); R2(onWl, a0, a1, 10, 28, '#f6f0e0'); for (let t = a0 + .3; t < a1 - .05; t += .3) R2(onWl, t - .02, t + .02, 10, 28, '#b89c74'); for (let zz = 14; zz < 28; zz += 4) R2(onWl, a0, a1, zz, zz + .5, '#b89c74');
          if (night) MX.lit.push(xx => { xx.save(); xx.globalAlpha = .28; R2(onWl, a0, a1, 10, 28, '#d8c49a'); xx.restore(); }); });
      }
      if (r.cinema) {   // 捌・影音室（2026-12-16 放大審稿：布幕寬到北牆一半、正對三排座位）：牆只有 44 高，半面牆寬的 16:9 要 54 高，所以做成電影院的寬銀幕（約 2.4:1）；正在放一部海邊夕陽的片
        const { a0, a1, z0, z1 } = cinemaScreen(r), HZ = z1 - z0, A = t => a0 + (a1 - a0) * t, film = () => { const sky = ['#f2b76b', '#ee9d5f', '#d9785a', '#a95a63', '#6e4a6a', '#3f3a63'];
          for (let zz = z0; zz < z1; zz++) { const t = (zz - z0) / HZ; R2(onN, a0, a1, zz, zz + 1.05, t < .38 ? (t < .3 ? '#2f5f86' : '#3f77a0') : sky[Math.min(5, Math.floor((t - .38) / .62 * 6))]); }
          R2(onN, A(.44), A(.56), z0 + HZ * .41, z0 + HZ * .52, '#ffe3a0'); R2(onN, A(.46), A(.54), z0 + HZ * .52, z0 + HZ * .55, '#ffe3a0'); for (let k = 0; k < 5; k++) R2(onN, A(.43 + (k % 2) * .04), A(.5 + (k % 2) * .04), z0 + HZ * .34 - k * 2, z0 + HZ * .34 + .5 - k * 2, '#ffd27a');   // 夕陽和海上的倒影
          for (let t = 0; t < 1; t += .02) { const tt = (t - .7) / .16, hgt = (tt > 0 && tt < 1 ? 2 + 3 * Math.sin(tt * Math.PI) : 0) + (t > .79 && t < .82 ? 9 : 0); if (hgt > .5) R2(onN, A(t), A(t + .021), z0 + HZ * .38, z0 + HZ * .38 + hgt, '#2a2438'); }   // 遠處的島和一棟高樓（27 樓）
          R2(onN, A(.14), A(.19), z0 + HZ * .14, z0 + HZ * .17, '#1d2a3a'); R2(onN, A(.162), A(.168), z0 + HZ * .17, z0 + HZ * .3, '#1d2a3a'); };   // 一艘小帆船
        R2(onN, a0 - .15, a1 + .15, z0 - 1, z1 + .8, '#1e1c22'); film();
        if (night) MX.lit.push(xx => { xx.save(); xx.globalAlpha = .9; film(); xx.restore(); });
      }
      if (r.gym) {   // 捌・健身房：北牆一整面鏡子（細銀框、兩三道斜反光），鏡子前一根扶把
        R2(onN, .6, r.w - .6, 3, 38, '#c3c8c9'); R2(onN, .7, r.w - .7, 3.4, 37.6, night ? '#7d8aa0' : '#b9cfd8');
        for (const [t0, w2] of [[1.4, .5], [2.2, .2], [5.1, .7], [6.1, .25], [9.4, .6], [10.3, .2]].filter(([t0]) => t0 < r.w - 1.5)) for (let zz = 3.4; zz < 37.6; zz += 1) { const sh2 = (zz - 3.4) * .045; R2(onN, t0 + sh2, t0 + w2 + sh2, zz, zz + 1.02, night ? '#93a2b8' : '#dcebf0'); }
        R2(onN, .6, r.w - .6, 14, 14.8, '#8e9396');
      }
      const shoji = (at, a0, a1, z0, z1) => { R2(at, a0 - .1, a1 + .1, z0 - 1, z1 + 1, '#6e4f34'); R2(at, a0, a1, z0, z1, '#f6f0e0');
        for (let t = a0 + .33; t < a1 - .05; t += .33) R2(at, t - .02, t + .02, z0, z1, '#b89c74'); for (let zz = z0 + 4; zz < z1; zz += 4) R2(at, a0, a1, zz, zz + .5, '#b89c74');
        if (night) MX.shoji.push(at((a0 + a1) / 2, (z0 + z1) / 2));   // 行燈旁邊的障子晚上淡淡亮（柒第一輪審稿）
        if (night) MX.lit.push(xx => { xx.save(); xx.globalAlpha = .28; R2(at, a0, a1, z0, z1, '#d8c49a'); xx.globalAlpha = .35; for (let t = a0 + .33; t < a1 - .05; t += .33) R2(at, t - .02, t + .02, z0, z1, '#b8955c'); for (let zz = z0 + 4; zz < z1; zz += 4) R2(at, a0, a1, zz, zz + .5, '#b8955c'); xx.restore(); }); };   // 晚上只淡淡反一點屋內的光（比行燈暗）
      if (r.wa) { const nA = Math.max(4.7, r.w / 2 + .1), nB = nA + 2.6; shoji(onN, nA, nB, 13, 31); R2(onN, nA - .2, nB + .2, 33, 34, '#6e4f34'); shoji(onWl, .9, 2.7, 10, 28); shoji(onWl, 5.3, 7.1, 10, 28); if (r.h >= 10) shoji(onWl, 7.6, 9.4, 10, 28); return; }   /* 2026-12-18 茶室 12×10：北牆的障子窗挪到牆的正中偏東，西牆多一扇 */   // 北牆：床之間旁邊一扇障子窗；西牆（朝庭園）：兩扇障子，中間是躙口；茶道口在東牆（前牆，留缺口）
      if (r.seaWin) {   // 海景套房：北牆一整面落地窗，看出去是海
        const a0 = .6, a1 = r.w - .6, z0 = 2, z1 = 42, hz = 17;
        R2(onN, a0 - .12, a1 + .12, z0 - 1.5, z1 + 1.5, '#5a5f63');
        for (let zz = z0; zz < z1; zz++) { const t = (zz - hz) / (z1 - hz); R2(onN, a0, a1, zz, zz + 1.05, night ? (zz < hz ? '#1b2a4a' : '#1f2c4f') : zz < hz ? (zz < hz - 6 ? '#3fa9c0' : '#4fbcd0') : sh('#cfe6ef', Math.max(0, t * .5))); }
        R2(onN, a0, a1, hz, hz + .7, night ? '#26385e' : '#9ee6dc');
        if (!night) { for (let k = 0; k < 26; k++) { const [a, b] = onN(a0 + .3 + hash(k, 5) * (a1 - a0 - .6), z0 + 2 + hash(5, k) * (hz - 5)); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(Math.round(a), Math.round(b), 3, 1); }
          const [sa, sb] = onN(7.4, hz + 1); x.fillStyle = '#f6f3ec'; x.fillRect(Math.round(sa), Math.round(sb) - 6, 1, 6); x.fillRect(Math.round(sa) - 3, Math.round(sb) - 4, 3, 3); x.fillRect(Math.round(sa) + 1, Math.round(sb) - 5, 2, 4); x.fillStyle = '#8a5a36'; x.fillRect(Math.round(sa) - 3, Math.round(sb), 7, 1); }   // 遠方一艘小帆船
        for (let t = a0 + 2; t < a1 - .5; t += 2) R2(onN, t - .04, t + .04, z0, z1, '#5a5f63');
        [[a0 - .1, a0 + .45], [a1 - .45, a1 + .1]].forEach(([b0, b1]) => { R2(onN, b0, b1, z0 - 1, z1 + 1, '#efe7d6'); for (let t = b0 + .1; t < b1; t += .14) R2(onN, t, t + .04, z0 - 1, z1 + 1, '#dccfb4'); });   // 兩邊收著的白紗簾
        if (night) MX.lit.push(xx => { const [ma, mb] = onN(3.2, 36); xx.fillStyle = '#f6efc9'; xx.fillRect(Math.round(ma), Math.round(mb), 3, 3); for (let k = 0; k < 6; k++) { const [a, b] = onN(3.1 + (k % 2) * .15, hz - 1.5 - k * 2.2); xx.fillStyle = 'rgba(246,239,201,.45)'; xx.fillRect(Math.round(a), Math.round(b), 4 - (k % 3), 1); }
          for (let k = 0; k < 18; k++) { const [a, b] = onN(a0 + .3 + hash(k, 8) * (a1 - a0 - .6), hz + 3 + hash(8, k) * 20); xx.fillStyle = hash(k, k) > .6 ? '#f4eed8' : '#8f96b8'; xx.fillRect(Math.round(a), Math.round(b), 1, 1); } });   // 月亮、月光在海上一條、星星
        return; }
      if (r.moss) { bambooFence(o, 0, -.17, r.w, -.17); bambooFence(o, -.17, 0, -.17, r.h); return; }   // 庭園：後面兩邊也是矮竹籬
      if (r.open) {   // 露天：女兒牆上一圈細細的玻璃欄杆
        const rail = (at, len) => { x.save(); x.globalAlpha = .32; R2(at, 0, len, 8, 17, night ? '#6a8aa0' : '#d6eef2'); x.restore(); R2(at, 0, len, 16.6, 17.4, '#9aa3a8'); for (let t = 0; t <= len + .01; t += 2) R2(at, t - .03, t + .03, 8, 17, '#8e9396'); };
        rail(onN, r.w); rail(onWl, r.h); } },
    // 衣帽間（沒有窗）：天花板垂下來一盞吊燈，晚上亮（光跟家具的燈一樣照地上）
    //   2026-12-11 衣帽間放大成 7×12：南北兩盞（深度的 1/4、3/4），比較短的房間照舊中間一盞
    lights(o) { if (o.r.cinema) { const SC = cinemaScreen(o.r), cx = (SC.a0 + SC.a1) / 2; o.lights.push({ at: o.iso(cx, 0, 26), fl: o.iso(cx, 3, 0), kind: 'screen' }); return; } if (MX.lights9(o)) return; if (o.r.id !== 'closet') return; const cx = o.r.w / 2; closetLamps(o.r).forEach(cy => o.lights.push({ at: o.iso(cx, cy, 39), fl: o.iso(cx, cy, 0), kind: 'warm' })); },
    top(o) { MX.top9(o); if (o.r.id !== 'closet') return; closetLamps(o.r).forEach(cy => { const { x, iso, night, E } = o, cx = o.r.w / 2, [a, c] = iso(cx, cy, 39), [, c1] = iso(cx, cy, 44);   // 第一輪審稿：電線只到牆頂的高度（44），上面一個小小的吸頂座
      const lamp = (xx, lit) => { xx.fillStyle = '#c9a24a'; xx.fillRect(Math.round(a) - 2, Math.round(c1) - 1, 5, 2); xx.fillStyle = '#5a5f63'; xx.fillRect(Math.round(a), Math.round(c1) + 1, 1, Math.round(c - c1) - 1); for (let yy = 0; yy < 4; yy++) { const w = 3 + yy * 2; xx.fillStyle = lit ? (yy === 3 ? '#ffe9a8' : '#f6e2b0') : yy === 3 ? '#c9a86a' : '#e9dfc8'; xx.fillRect(Math.round(a) - w + 1, Math.round(c) + yy, w * 2 - 1, 1); } xx.fillStyle = '#d4a83c'; xx.fillRect(Math.round(a) - 1, Math.round(c) - 1, 3, 1); };
      lamp(x, false); if (night && E) { lamp(E, true); glowOn(E, a, c + 3, 18, '255,225,170', .6); } }); },
    // 房子附的東西：回 true 就不畫樓梯。o：{ night, r, R, q, emit, lift（電梯外觀） }
    block(x, iso, b, o) {
      const [bx, by, bw, bh, kind] = b; if (!kind) return false;
      if (MX.block9(x, iso, b, o)) return true;   // 玖、拾（2026-12-18）：書牆、噴水池、旋轉樓梯、大樓梯、壁爐、島的模型、棧橋的水和繫船柱
      const night = o.night, P = (a, c, col, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(c), w, h); }, q = o.q;
      const top = (i0, j0, i1, j1, z, col) => q([iso(i0, j0, z), iso(i1, j0, z), iso(i1, j1, z), iso(i0, j1, z)], col);
      const box = (i0, j0, i1, j1, z0, z1, col, cR, cT) => { q([iso(i0, j1, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i0, j1, z1)], col); q([iso(i1, j0, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i1, j0, z1)], cR || sh(col, -.16)); top(i0, j0, i1, j1, z1, cT || sh(col, .1)); };
      const onY = j => (i, z) => iso(i, j, z), onX = i => (j, z) => iso(i, j, z), rect = (at, a0, a1, z0, z1, col) => q([at(a0, z0), at(a1, z0), at(a1, z1), at(a0, z1)], col);
      const floorClip = xx => { const pts = [iso(0, 0), iso(o.r.w, 0), iso(o.r.w, o.r.h), iso(0, o.r.h)]; xx.beginPath(); pts.forEach((p, i) => i ? xx.lineTo(p[0], p[1]) : xx.moveTo(p[0], p[1])); xx.closePath(); xx.clip(); };
      if (kind === 'lift') {   // 電梯：玻璃電梯井跟牆一樣高（側面玻璃、銀灰色的頂，全棟一樣）；正面框＋門、門縫、門上樓層顯示、右邊按鈕（跟著款式）；前面 2×2 一塊石板當門口
        const H = 44, I1 = bx + bw, J1 = by + 2, fl = o.r.b1 ? 'B1' : o.r.open ? 'R' : String(o.R.fi + 1), st = LIFT_PAL[o.lift] ? o.lift : 0, PL = LIFT_PAL[st], SX = LIFT_STY[st] || {};
        const PQ = (u, v, c, w = 1, h = 1) => { u = Math.round(u); v = Math.round(v); q([[u, v], [u + w, v], [u + w, v + h], [u, v + h]], c); };   // 一顆一顆點（走 q，晚上的亮光層也畫得到）
        const DL = bx + .35, DM = bx + bw / 2, DR = I1 - .5, F = (a0, a1, z0, z1, c) => rect(onY(J1), a0, a1, z0, z1, c), dot = (a, z, c, w = 1, h = 1) => { const [u, v] = onY(J1)(a, z); PQ(u, v, c, w, h); };
        const LT = { F, dot, DL, DM, DR, bx, by, bw, I1, J1, H, x, iso, onY, P: PQ, night, box, fl, poly: (pts, c) => q(pts.map(([a, z]) => onY(J1)(a, z)), c),
          ring: (a, z, r0, r1, c0, c1) => { const [u, v] = onY(J1)(a, z); for (let dy = -Math.ceil(r0); dy <= r0; dy++) for (let dx = -Math.ceil(r0); dx <= r0; dx++) { const d = Math.hypot(dx, dy); if (d > r0) continue; if (d <= r1) { if (c1) PQ(u + dx, v + dy, c1); } else PQ(u + dx, v + dy, c0); } },
          glyph: (a, z, col) => { const [u, v] = onY(J1)(a, z), G = GLYPH[fl] || GLYPH[1]; G.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === '#') PQ(u - 1 + xx, v - 2 + yy, col); })); },
          txt: lit => { const [u, v] = onY(J1)(DM - .05, 38.2), g = LT.x; g.save(); g.fillStyle = lit ? '#5a3a1a' : '#3a2a1c'; g.font = '600 6px "Noto Serif TC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SX.kanji[fl] || fl, u, v); g.restore(); },
          dial: lit => { const [u, v] = onY(J1)(DM - .05, 36), R0 = 5.5; for (let dy = -R0; dy <= 0; dy++) for (let dx = -R0; dx <= R0; dx++) { const d = Math.hypot(dx, dy); if (d > R0) continue; PQ(u + dx, v + dy, d > R0 - 1.2 ? '#6b6457' : lit ? '#fff4d6' : '#efe6cf'); }
            PQ(u - R0, v + 1, '#6b6457', R0 * 2 + 1, 1); const k = { 1: 0, 2: 1, 3: 2, R: 3 }[fl] || 0, an = Math.PI * (1 - (k + .5) / 4); for (let t = 0; t < 4; t++) PQ(u + Math.cos(Math.PI * (1 - (t + .5) / 4)) * (R0 - 1.6), v - Math.sin(Math.PI * (1 - (t + .5) / 4)) * (R0 - 1.6), '#8a7a5a');
            for (let r = 0; r < R0 - 1.6; r += .5) PQ(u + Math.cos(an) * r, v - Math.sin(an) * r, '#b33a2f'); PQ(u, v, '#2a2a2a'); },
          line: (a0, z0, a1, z1, col) => { let [u0, v0] = onY(J1)(a0, z0), [u1, v1] = onY(J1)(a1, z1); u0 = Math.round(u0); v0 = Math.round(v0); u1 = Math.round(u1); v1 = Math.round(v1); const n = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)) || 1; for (let k = 0; k <= n; k++) PQ(u0 + Math.round((u1 - u0) * k / n), v0 + Math.round((v1 - v0) * k / n), col); },
          gate: lit => {   // 伸縮菱形鐵柵（第二輪審稿）：菱形照畫面的格子畫（每格寬 4 顆、高 6 顆，一樣大、交叉點一樣大），鐵條 1 顆寬交叉成 X，每個折點一根直桿；斜的門面只拿來裁邊。上下橫軌、拉把、幾點鏽
            const C = '#33403a', A0 = DL + .03, A1 = DR - .03, [u0, v0] = onY(J1)(0, 0), inDoor = (u, v) => { const a = (u + .5 - u0) / TW, z = v0 + TH * a - (v + .5); return a >= A0 && a <= A1 && z >= 1.5 && z <= 29.5; };
            // 半顆一格畫（鐵條半顆寬，放大後是 1 顆；門只有 14 顆寬，1 顆的鐵條會把菱形塞滿）
            const g = LT.x, U0 = onY(J1)(A0, 0)[0], U1 = onY(J1)(A1, 0)[0], VB = onY(J1)(A1, 0)[1], VT = onY(J1)(A0, 31)[1], cw = Math.round((U1 - U0) / 3 * 2) / 2, ch = 6, hp = (u, v) => { if (inDoor(u - .25, v - .25)) { g.fillStyle = C; g.fillRect(u, v, .5, .5); } };
            const seg = (ua, va, ub, vb) => { const n = Math.round(Math.max(Math.abs(ub - ua), Math.abs(vb - va)) * 2); for (let k = 0; k <= n; k++) hp(Math.round((ua + (ub - ua) * k / n) * 2) / 2, Math.round((va + (vb - va) * k / n) * 2) / 2); };
            for (let u = Math.round(U0 * 2) / 2; u <= U1 + cw; u += cw) { for (let v = Math.floor(VT); v <= VB; v += .5) hp(u, v); for (let v = Math.round(VB); v > VT - ch; v -= ch) { seg(u, v, u + cw, v - ch); seg(u, v - ch, u + cw, v); } }
            F(DL, DR, 29.5, 31, C); F(DL, DR, 0, 1.5, C); F(DL, DL + .05, 0, 31, C); F(DR - .05, DR, 0, 31, C); F(DR - .14, DR - .06, 12, 19, '#232a26'); dot(DR - .12, 15, '#9aa3a8', 2, 1);
            if (!lit) [[A0 + .3, 10], [A0 + .7, 21], [A0 + .15, 26], [A0 + 1, 4]].forEach(([a, z]) => dot(a, z, '#8a5a3a', 1, 2)); },
          books: (a0, a1, z0, z1, one) => { const BK = ['#d0503a', '#3f7fd0', '#3faa7a', '#f0c24a', '#f4efe4', '#7a4fb0', '#e07a3a', '#2f9a9a', '#c9407a', '#5fb04a'];
            for (let z = z0, row = 0; z < z1 - 1; z += 6, row++) { if (!one) F(a0, a1, z - 1, z, '#8a5a36'); let a = a0 + .02, k = row * 3 + (one ? 11 : 0);
              while (a < a1 - .06) { const c = BK[Math.floor(hash(k, row + 7) * BK.length)]; if (!one && hash(row, k) > .82) { for (let m = 0; m < 3; m++) F(a, a + .24, z + m * 1.4, z + m * 1.4 + 1.2, BK[(k + m) % BK.length]); a += .27; } else { const w2 = .07 + hash(k, 3) * .05, h2 = Math.min(z1 - z - .2, 3.4 + hash(3, k) * 1.4); F(a, Math.min(a1, a + w2), z, z + h2, c); F(a, Math.min(a1, a + w2), z + h2 - .6, z + h2, sh(c, .25)); a += w2 + .015; } k++; } if (one) break; } } };
        // 1. 側面（2026-12-10 使用者：側面和頂跟著款式換；屋內一次只看到一層，每層不同款也不會穿幫）：玻璃側面只有不鏽鋼、全玻璃觀景，其他款是自己的材質（不透光）
        const SF = (j0, j1, z0, z1, c) => rect(onX(I1), j0, j1, z0, z1, c), sdot = (j, z, c, w = 1, h = 1) => { const [u, v] = onX(I1)(j, z); PQ(u, v, c, w, h); };
        const glassSide = st === 0 || st === 5;
        if (glassSide) {
          q([iso(I1, by, 0), iso(I1, J1, 0), iso(I1, J1, H), iso(I1, by, H)], '#8e9a9e');
          q([iso(I1, by + .15, 2), iso(I1, J1 - .15, 2), iso(I1, J1 - .15, 33), iso(I1, by + .15, 33)], night ? '#c9c2b0' : '#e9e6dc'); SF(by + .15, J1 - .15, 13, 14, '#b9a27a'); SF(by + .15, J1 - .15, 2, 4, '#8b8377');
          if (st === 5) { SF(by + .5, by + .53, 33, H - 2, '#3d4246'); SF(by + 1.3, by + 1.33, 33, H - 2, '#3d4246'); }   // 全玻璃：上面兩條鋼纜
          x.save(); x.globalAlpha = .35; q([iso(I1, by, 0), iso(I1, J1, 0), iso(I1, J1, H), iso(I1, by, H)], '#cfeaf0'); x.restore();
          for (let k = 0; k < 3; k++) { const j0 = by + .3 + k * .55; q([iso(I1, j0, 10 + k * 9), iso(I1, j0 + .12, 10 + k * 9), iso(I1, j0 + .5, 26 + k * 9), iso(I1, j0 + .38, 26 + k * 9)], 'rgba(255,255,255,.45)'); }
          SF(by + .1, by + .2, 0, H - 2, '#4a4f53');   // 配重軌道（只有玻璃側面看得到）
          SF(by, by + .07, 0, H, '#8e9396'); SF(by, J1, 34, 35, '#b9bdbf'); SF(by, J1, H - 2, H, '#b9bdbf');
        } else {
          const SD = SIDE[st] || {}, base = SD.base || PL[0], edge = SD.edge || PL[3];
          SF(by, J1, 0, H, base); SF(by, by + .07, 0, H, edge); SF(by, J1, 0, 1, edge); SF(by, J1, H - 2, H, edge);
          if (SD.paint) SD.paint({ SF, sdot, by, J1, H, night, x, onX: onX(I1), PQ });
        }
        // 2. 門框往側面包 2～3 顆（材質跟著款式）
        { const ww = SX.wrapW || .22; rect(onX(I1), J1 - ww, J1, 0, H - 2, SX.wrap || PL[0]); rect(onX(I1), J1 - ww - .07, J1 - ww, 0, H - 2, SX.wrapEdge || PL[3]);
          if (SX.wrapBooks) for (let z = 3; z < H - 4; z += 6) rect(onX(I1), J1 - ww + .03, J1 - .02, z, z + 3.6, ['#d0503a', '#3f7fd0', '#f0c24a', '#3faa7a', '#7a4fb0', '#e07a3a', '#c9407a'][Math.floor(z / 6) % 7]);
          if (st === 4) [[8, 14], [20, 27], [31, 38]].forEach(([z0, z1]) => { for (let z = z0; z < z1; z++) { const [u, v] = onX(I1)(J1 - .06 - (z - z0) * .012 * ((z - z0) % 4 < 2 ? 1 : -1), z); PQ(u, v, '#cbc4b6'); } });
          if (st === 11) rect(onX(I1), J1 - .05, J1, 0, H - 2, '#d4b05a'); }
        // 3. 正面的框和門
        F(bx, I1, 0, H, PL[0]); F(bx, bx + .08, 0, H, PL[5]); F(I1 - .08, I1, 0, H, PL[3]);
        if (!SX.door || st === 2) { F(bx + .3, I1 - .45, 0, 32, PL[3]); F(bx + .35, DM - .1, 0, 31, PL[1]); F(DM - .02, I1 - .5, 0, 31, PL[2]); F(bx + .38, bx + .52, 1, 30, PL[5]); F(DM, DM + .1, 1, 30, PL[5]); }
        else F(bx + .3, I1 - .45, 0, 32, PL[3]);
        if (SX.door) SX.door(LT);
        if (!SX.noSlit) F(DM - .1, DM - .02, 0, SX.slitTop || 31, night ? SX.slit || '#ffe9a8' : '#2f3336');   // 門縫（晚上透出電梯廂的光）
        // 4. 樓層顯示（只寫數字）、按鈕
        if (SX.disp) SX.disp(LT); else { F(bx + .5, I1 - .65, 35, 41, '#2a2e31'); LT.glyph(DM - .05, 38.5, night ? '#ffb070' : '#f08a3a'); }
        if (SX.btn) SX.btn(LT); else { const bp = SX.btnPlate || PL[3], ba = SX.btnArrow; F(I1 - .38, I1 - .12, 14, 24, bp); const [a, c] = onY(J1)(I1 - .25, 21); PQ(a, c - 1, ba || (night ? '#ffe9a8' : '#ffffff')); PQ(a - 1, c, ba || (night ? '#ffe9a8' : '#ffffff'), 3, 1); const [d, e] = onY(J1)(I1 - .25, 17); PQ(d - 1, e, ba || '#e1e5e6', 3, 1); PQ(d, e + 1, ba || '#e1e5e6'); }   // ▲▼（▲亮著）
        { const RF = (SIDE[st] || {}).roof || ['#c3c8c9', '#8e9396']; top(bx - .05, by - .05, I1 + .05, J1 + .05, H, RF[0]); q([iso(bx - .05, J1 + .05, H), iso(I1 + .05, J1 + .05, H), iso(I1 + .05, J1 + .05, H - 1.5), iso(bx - .05, J1 + .05, H - 1.5)], RF[1]);
          if ((SIDE[st] || {}).roofPaint) SIDE[st].roofPaint({ top, q, iso, bx, by, I1, J1, H, PQ }); }   // 5. 頂：跟著款式（2026-12-10）
        if (SX.after) SX.after(LT);
        if (o.r.cinema) {   // 捌・影音室的小前廳：電梯門口一塊深色地毯（金色細邊），西邊一道從天花板垂下來的暗紅絨布簾（一條條布褶、上面一根黃銅桿）
          top(bx + .05, J1 + .05, I1 - .05, J1 + 1.9, .2, '#c9a24a'); top(bx + .12, J1 + .12, I1 - .12, J1 + 1.83, .3, '#3a2228'); top(bx + .3, J1 + .3, I1 - .3, J1 + 1.65, .32, '#4a2a30');
          const ci = I1 + .02; for (let j = J1 - .1; j < J1 + 2; j += .14) { const k3 = Math.round((j - J1) / .14); q([iso(ci + .14, j, 0), iso(ci + .14, j + .15, 0), iso(ci + .14, j + .15, 41), iso(ci + .14, j, 41)], k3 % 2 ? '#5e1f24' : '#7a2a2e'); q([iso(ci, j + .15, 0), iso(ci + .14, j + .15, 0), iso(ci + .14, j + .15, 41), iso(ci, j + .15, 41)], k3 % 2 ? '#4a181c' : '#6a2428'); }   // 第二輪審稿：絨布簾移到東邊（原本在西邊貼著座位尾端，看起來像座位的紅色側板）
          box(ci + .02, J1 - .15, ci + .12, J1 + 2.05, 41, 42, '#c9a24a', '#a8862e');
        } else {
        top(bx + .1, J1 + .1, I1 - .1, J1 + 1.8, .2, '#8b8377'); top(bx + .25, J1 + .25, I1 - .25, J1 + 1.65, .3, '#cfc9be'); q([iso(bx + .25, J1 + .25, .3), iso(I1 - .25, J1 + .25, .3), iso(I1 - .25, J1 + .32, .3), iso(bx + .25, J1 + .32, .3)], '#e6e1d6'); }   // 門口：一塊石板、一圈深色框
        if (night) o.emit(xx => { const gc = SX.glow || '255,225,170', [a, c] = iso(I1, by + 1, 18); if (glassSide || st === 6) glowOn(xx, a, c, 26, gc, .4); const [d, e] = iso(bx + bw / 2, J1 + .5, 0); glowOn(xx, d, e, 20, gc, .35, true);   // 側面透光只有玻璃那兩款和障子
          if (SIDE[st] && SIDE[st].night) SIDE[st].night({ SF: (j0, j1, z0, z1, c) => { const g = x; x = xx; rect(onX(I1), j0, j1, z0, z1, c); x = g; }, by, J1, H });
          LT.x = xx; if (!SX.noSlit) F(DM - .1, DM - .02, 0, SX.slitTop || 31, SX.slit || '#ffe9a8'); if (SX.night) SX.night(LT);
          if (SX.dispNight) SX.dispNight(LT); else if (!SX.disp) LT.glyph(DM - .05, 38.5, '#ffb070'); });   // 晚上：樓層數字也亮
        return true; }
      function poolLadder(bx, by, bw) { const I1 = bx + bw, c = .3, D = 3; [[I1 - 1.4, by + c]].forEach(([i, j]) => { [0, .4].forEach(d => box(i + d, j - .04, i + d + .06, j + .02, -D, 6, '#c3c8c9')); [1.5, 3.5].forEach(zz => q([iso(i, j, zz), iso(i + .46, j, zz), iso(i + .46, j, zz + .5), iso(i, j, zz + .5)], '#c3c8c9')); }); }
      if (kind === 'poolLadder') { poolLadder(bx, by, bw); return true; }
      if (kind === 'seats') {   // 捌・影音室的階梯座位（房子附的；2026-12-16 放大審稿：三排、每排跟布幕一樣寬，後兩排在一階、兩階的木平台上）：暗紅色電動躺椅（靠背在南邊、面向北牆的布幕），中間黑色扶手和杯架
        const I1 = bx + bw, J1 = by + bh, ROWS = [[by + .2, 0], [by + 2.5, 5], [by + 4.8, 10]];
        [[by + 2.3, 0, 5], [by + 4.6, 5, 10]].forEach(([pj, z0, z1]) => { box(bx, pj, I1, J1, z0, z1, '#3a2e2a', '#2e2420', '#4a3a34'); for (let i = bx + .25; i < I1; i += .5) top(i, pj, i + .03, J1, z1, '#33282a'); top(bx, pj, I1, pj + .12, z1, '#c9a24a');   // 平台邊一條小燈（晚上亮）
          if (night) o.emit(xx => { for (let i = bx + .2; i < I1; i += .45) { const [a, c] = iso(i, pj + .05, z1 - .3); xx.fillStyle = '#ffd98a'; xx.fillRect(Math.round(a), Math.round(c), 1, 1); glowOn(xx, a, c + 2, 6, '255,200,120', .35, true); } }); });
        const chair = (i0, j0, z0) => { const RC = '#7a2a2e', RD = '#5e1f24', RL = '#9a3a3c';
          box(i0, j0 + .25, i0 + .82, j0 + 1.15, z0, z0 + 4.5, RD, '#4a181c', RL); box(i0 + .06, j0 + .32, i0 + .76, j0 + 1.0, z0 + 4.5, z0 + 5.2, RC, RD, RL);
          box(i0, j0 + .95, i0 + .82, j0 + 1.25, z0, z0 + 9.5, RC, RD, RL); box(i0 + .08, j0 + 1.0, i0 + .74, j0 + 1.2, z0 + 9.5, z0 + 10.3, RL, RC, '#b04a4a');   // 靠背（第二輪審稿：壓低一點）
          box(i0 + .82, j0 + .3, i0 + .98, j0 + 1.2, z0, z0 + 6.5, '#2a2428', '#1e1a1e', '#3a3236'); const [a, c] = iso(i0 + .9, j0 + .5, z0 + 6.5); P(a - 1, c - 1, '#5a5f63', 2, 1); };
        const endArm = (j0, z0) => { box(bx - .06, j0 + .3, bx + .1, j0 + 1.25, z0, z0 + 6.5, '#2a2428', '#1e1a1e', '#3a3236'); };   // 每排西端一塊扶手高的黑色側板（東端是最後一張的扶手）
        ROWS.forEach(([j0, z0]) => { for (let i = bx + .1; i < I1 - .9; i += 1.0) chair(i, j0, z0); endArm(j0, z0); });
        { const pi = bx + bw / 2, pj = J1 - .35, pz = 50, SC = cinemaScreen(o.r); box(pi - .03, pj - .03, pi + .03, pj + .03, pz + 2.5, 90, '#3d4246', '#30353a'); /* 細吊桿往上伸出畫面 */ box(pi - .35, pj - .25, pi + .35, pj + .25, pz, pz + 2.6, '#2a2e31', '#1e2023', '#5a5f63'); { const [la, lc] = iso(pi, pj - .25, pz + 1.3); P(Math.round(la), Math.round(lc), '#e2f0ff', 1, 1); }   // 天花板吊下來的投影機（審稿：頂面亮一階、鏡頭一顆淡藍白亮點），一道淡淡的光打到整面布幕
          o.emit(xx => { const src = iso(pi, pj - .25, pz + 1.3); xx.save(); xx.globalCompositeOperation = 'lighter'; xx.globalAlpha = .1; xx.fillStyle = '#cfe0ff'; xx.beginPath(); xx.moveTo(src[0], src[1]); [iso(SC.a0, 0, SC.z1), iso(SC.a1, 0, SC.z1), iso(SC.a1, 0, SC.z0), iso(SC.a0, 0, SC.z0)].forEach(pt => xx.lineTo(pt[0], pt[1])); xx.closePath(); xx.fill(); xx.restore(); }); }
        return true; }
      if (kind === 'wine') {   // 捌・酒窖的整面酒架（第一輪審稿重畫）：深色木框、木格子清楚（每格約 3×3 顆、格線亮一階），每格中間一顆圓瓶底（墨綠或酒紅、中心一顆亮點），排得規則，每隔幾格空一格或一瓶琥珀色；頂上一排木箱
        const I1 = bx + bw, J1 = by + bh, HZ = 40, WD = '#3a2416', GL = '#6e4528', alongI = bw >= bh;
        box(bx, by, I1, J1, 0, HZ, WD, '#2e1c10', GL);
        const face = alongI ? onY(J1) : onX(I1), L0 = alongI ? bx : by, L1 = alongI ? I1 : J1, CW = .25, CZ = 3;
        rect(face, L0, L1, 1, HZ - 1, '#2a1a10');
        for (let zz = 1; zz <= HZ - 1.5; zz += CZ) rect(face, L0, L1, zz, zz + .55, GL);   // 橫的格線
        for (let t = L0; t <= L1 + .001; t += CW) rect(face, t - .02, t + .02, 1, HZ - 1, GL);   // 直的格線
        let n = 0; for (let zz = 1; zz + CZ <= HZ - .5; zz += CZ) for (let t = L0; t + CW <= L1 + .001; t += CW, n++) {
          const row = Math.round(zz / CZ), col = Math.round((t - L0) / CW), empty = (row * 7 + col * 3) % 11 === 0, amber = !empty && (row * 5 + col) % 13 === 0, green = (row + col) % 2 === 0;
          if (empty) continue; const [a, c] = face(t + CW / 2, zz + CZ / 2 + .2), col2 = amber ? '#b0782a' : green ? '#2f4a32' : '#5a1f2a';
          P(Math.round(a) - 1, Math.round(c) - 1, col2, 2, 2); P(Math.round(a), Math.round(c) - 1, amber ? '#f0c27a' : green ? '#6f9a6a' : '#a8505a', 1, 1); }
        for (let t = L0 + .3; t < L1 - .6; t += 1.3) { const cr = alongI ? [t, by + .1, t + .9, J1 - .05] : [bx + .1, t, I1 - .05, t + .9]; box(cr[0], cr[1], cr[2], cr[3], HZ, HZ + 3, '#a8845a', '#8a6a48', '#b89470'); }
        return true; }
      if (kind === 'genkan') {   // 捌・別館「玄關・湯」北邊最北一排（房子附的）：土間（灰色水泥、兩雙鞋）、往南一階木頭上框；北牆一扇木格子拉門（進門）
        const I1 = bx + bw, J1 = by + bh;
        top(bx, by, I1, J1 - .15, -.6, '#8b8780'); for (let k = 0; k < 18; k++) { const [a, c] = iso(bx + .1 + hash(k, 61) * (bw - .2), by + .1 + hash(61, k) * (bh - .4), -.6); P(a, c, '#a39f98'); }
        box(bx, J1 - .18, I1, J1, -.6, .8, '#8a5a36', '#6e4528', '#b98a5a');   // 上框
        [[bx + .5, by + .35, '#2a2e31'], [bx + 1.7, by + .45, '#b33a2f']].forEach(([i, j, c2]) => { box(i, j, i + .18, j + .3, -.6, .6, c2); box(i + .24, j, i + .42, j + .3, -.6, .6, c2); });   // 兩雙鞋
        const N = onY(by), d0 = (bx + I1) / 2 - 1, d1 = d0 + 2; rect(N, d0, d1, 0, 28, '#5e3c22'); rect(N, d0 + .07, d1 - .07, .6, 27.4, '#c9b48a'); for (let t = d0 + .25; t < d1 - .07; t += .3) rect(N, t - .02, t + .02, .6, 27.4, '#8a6a48'); for (let zz = 4; zz < 27; zz += 4) rect(N, d0 + .07, d1 - .07, zz, zz + .5, '#8a6a48');   // 北牆中間一扇兩格寬的格子拉門
        return true; }
      if (kind === 'ofuro') {   // 捌・別館「玄關・湯」南邊的小浴室（房子附的）：一道霧面拉門隔開走廊；裡面磁磚地、一個檜木泡澡桶（兩道銅箍、水面淡淡的光）、一張小木凳
        const I1 = bx + bw, J1 = by + bh;
        top(bx, by, I1, J1, .05, '#d9dee0'); for (let i = bx + .25; i < I1; i += .25) top(i, by, i + .02, J1, .06, '#b8c0c4'); for (let j = by + .25; j < J1; j += .25) top(bx, j, I1, j + .02, .06, '#b8c0c4');
        const W2 = onY(by); rect(W2, bx, I1, 0, 30, '#6e4f34'); rect(W2, bx + .06, (bx + I1) / 2 + .1, .6, 29.4, '#e9eef0'); rect(W2, (bx + I1) / 2 - .1, I1 - .06, .6, 29.4, '#dfe6e8'); rect(W2, (bx + I1) / 2 - .12, (bx + I1) / 2 + .12, 0, 30, '#6e4f34'); for (let zz = 6; zz < 29; zz += 6) rect(W2, bx, I1, zz, zz + .5, '#8a6a48');   // 霧面拉門（拉開一半看得到裡面）
        const ci = bx + bw * .6, cj = by + bh * .52, rr = Math.min(bw, bh) * .4;   /* 2026-12-16 審稿：檜木桶放大一圈 */ for (let z = 0; z < 9; z++) { const pts = []; for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; pts.push(iso(ci + Math.cos(t) * rr, cj + Math.sin(t) * rr, z)); } q(pts, z === 2 || z === 7 ? '#b08a3a' : z % 2 ? '#d9b27a' : '#cfa46c'); }
        { const pts = []; for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; pts.push(iso(ci + Math.cos(t) * (rr - .08), cj + Math.sin(t) * (rr - .08), 9)); } q(pts, '#e6c48e'); const pt2 = []; for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; pt2.push(iso(ci + Math.cos(t) * (rr - .14), cj + Math.sin(t) * (rr - .14), 8.6)); } q(pt2, '#8fc4cc'); const [a, c] = iso(ci - .2, cj - .15, 8.6); P(a, c, '#e2f4f6', 3, 1); }
        box(bx + .4, by + bh - 1, bx + .8, by + bh - .6, 0, 3, '#c9a06a', '#b08a5a');   // 小木凳
        return true; }
      if (kind === 'pool') {   // 頂樓泳池：往下凹，池邊跟地板一樣高；北、西兩面看得到深色池壁；北壁三盞池底燈
        const I1 = bx + bw, J1 = by + bh, c = .3, D = 3;
        top(bx, by, I1, J1, .25, '#f3efe6'); q([iso(bx, J1, .25), iso(I1, J1, .25), iso(I1, J1, 0), iso(bx, J1, 0)], '#d6d1c7');
        top(bx + c, by + c, I1 - c, J1 - c, -D, night ? '#1f8a9c' : '#4fb6c8');
        for (let k = 0; k < 50; k++) { const [a, cc] = iso(bx + c + .4 + hash(k, 7) * (bw - 2 * c - .8), by + c + .6 + hash(7, k) * (bh - 2 * c - 1), -D); P(a, cc, night ? '#5fd0e0' : '#a8e4ec', 3, 1); }
        q([iso(bx + c, by + c, .25), iso(I1 - c, by + c, .25), iso(I1 - c, by + c, -D), iso(bx + c, by + c, -D)], night ? '#1b5f6c' : '#2f7d8c');
        q([iso(bx + c, by + c, .25), iso(bx + c, J1 - c, .25), iso(bx + c, J1 - c, -D), iso(bx + c, by + c, -D)], night ? '#174f5a' : '#256a78');
        const lamps = [.25, .5, .75].map(t => bx + c + (bw - 2 * c) * t); lamps.forEach(i => { const [a, cc] = iso(i, by + c, -1.6); P(a - 1, cc, '#e2f6f8', 3, 1); });
        if (!o.noLadder) poolLadder(bx, by, bw);   // 扶梯（2026-12-11 雇員審稿：另外當一件家具排前後，不跟整個泳池一起畫，人站在扶梯前面才不會被蓋住）
        if (night) o.emit(xx => { xx.save(); floorClip(xx); const [a, cc] = iso(bx + bw / 2, by + bh / 2, -D); glowOn(xx, a, cc, 34, '90,220,235', .3, true); lamps.forEach(i => { const [d, e] = iso(i, by + c, -1.6); glowOn(xx, d, e + 2, 9, '200,245,250', .55); xx.fillStyle = '#f2fcff'; xx.fillRect(Math.round(d) - 1, Math.round(e), 3, 1); }); xx.restore(); });
        return true; }
      if (kind === 'toko') {   // 床之間：架高的地板（床框塗黑漆）、右邊一根原木床柱、上面一根落掛；北牆一幅掛軸；台上一個竹花筒插一朵椿（房子附的）
        const I1 = bx + bw, J1 = by + bh;
        box(bx, by, I1 - .12, J1, 0, 3, '#2a2622', '#1e1b18', '#c9a072'); top(bx, by, I1 - .12, J1 - .18, 3, '#d4ae80'); q([iso(bx, J1, 3), iso(I1 - .12, J1, 3), iso(I1 - .12, J1, 2.2), iso(bx, J1, 2.2)], '#4a443d');
        const on = (i, z) => iso(i, by + .02, z); rect(on, bx + 1.35, bx + 2.45, 33.5, 34.5, '#5e3c22'); rect(on, bx + 1.42, bx + 2.38, 10, 33.5, '#efe3c6'); rect(on, bx + 1.38, bx + 2.42, 9, 10, '#5e3c22');
        rect(on, bx + 1.55, bx + 2.25, 13, 31, '#f8f2e2'); q([on(bx + 1.62, 17), on(bx + 1.9, 25), on(bx + 2.18, 17)], '#9aa3a8'); q([on(bx + 1.75, 17), on(bx + 2, 22), on(bx + 2.2, 17)], '#7f868b'); rect(on, bx + 2.05, bx + 2.09, 21, 29, '#4f7a3e'); { const [a, c] = on(bx + 2.1, 28); P(a, c, '#b33a2f'); }   // 掛軸：山、一枝竹、朱色落款
        { const i = bx + 2.9, j = by + .45; box(i - .12, j - .12, i + .12, j + .12, 3, 10, '#a8b060', '#8a9448'); for (let zz = 5; zz < 10; zz += 2.5) rect(onY(j + .12), i - .12, i + .12, zz, zz + .4, '#7a7444');
          const [a, c] = iso(i, j, 10); P(a, c - 5, '#4f7a3e', 1, 5); P(a - 2, c - 4, '#5e8e44', 2, 1); P(a + 1, c - 7, '#5e8e44', 2, 1); P(a - 1, c - 9, '#c4462e', 3, 2); P(a, c - 10, '#e06a50'); P(a, c - 8, '#f2c94c'); }
        { const pi = I1 - .12; box(pi - .16, J1 - .2, pi + .06, J1 + .02, 0, 44, '#9a7a52', '#7c5e3c'); for (let zz = 3; zz < 44; zz += 5) rect(onY(J1 + .02), pi - .16, pi + .06, zz, zz + .6, '#6e5338'); rect(onY(J1 + .02), pi - .12, pi - .06, 0, 44, '#b39268'); }   // 床柱
        rect(onY(J1), bx, I1 - .1, 35, 37.5, '#5e3c22'); rect(onY(J1), bx, I1 - .1, 37.5, 38, '#3d2a1a');   // 落掛
        return true; }
      if (kind === 'ro') {   // 地爐：榻榻米中間挖一個方坑，木頭爐緣、灰（耙出灰形）、五德上一只鐵釜；晚上炭火一點紅光（整個坑落在同一張疊裡）
        const ci = bx + bw / 2, cj = by + bh / 2, h = .62, d = 2.2, i0 = ci - h, i1 = ci + h, j0 = cj - h, j1 = cj + h;
        top(i0 - .16, j0 - .16, i1 + .16, j1 + .16, .3, '#6e4528'); top(i0 - .16, j0 - .16, i1 + .16, j0 - .06, .32, '#8a5a36'); top(i0 - .16, j0 - .16, i0 - .06, j1 + .16, .32, '#8a5a36');
        top(i0, j0, i1, j1, -d, '#cfc8bb');
        q([iso(i0, j0, .3), iso(i1, j0, .3), iso(i1, j0, -d), iso(i0, j0, -d)], '#5e5348'); q([iso(i0, j0, .3), iso(i0, j1, .3), iso(i0, j1, -d), iso(i0, j0, -d)], '#4a4038');
        [[-.35, 0], [.35, 0], [0, -.35], [0, .35]].forEach(([u, v]) => { const [a, c] = iso(ci + u, cj + v, -d); P(a - 1, c, '#e4ded2', 3, 1); });
        { const [a, c] = iso(ci + .25, cj + .3, -d); P(a - 2, c - 1, '#2a2622', 4, 2); P(a - 1, c - 1, night ? '#ff8a4a' : '#a8432f', 2, 1); }
        [[i0 + .2, j0 + .2], [i1 - .2, j0 + .2], [ci, j1 - .15]].forEach(([i, j]) => box(i - .03, j - .03, i + .03, j + .03, -d, 1.5, '#3d4246', '#30353a'));
        { const [a, c] = iso(ci, cj, 1.5); for (let v = -6; v <= 0; v++) for (let u = -6; u <= 6; u++) { const e = (u * u) / 36 + ((v + 3) * (v + 3)) / 9; if (e > 1) continue; P(a + u, c + v, u + v < -5 ? '#6b7075' : u > 3 || v > -1 ? '#2a2e31' : '#3d4246'); }
          for (let u = -4; u <= 4; u++) P(a + u, c - 6, '#4a4f53'); P(a - 2, c - 7, '#5a5f63', 5, 1); P(a, c - 9, '#2a2e31', 1, 2); P(a - 1, c - 8, '#4a4f53', 3, 1); P(a - 5, c - 3, '#8a9094', 1, 2);
          if (!night) { x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(Math.round(a) + 1, Math.round(c) - 12, 1, 2); x.fillRect(Math.round(a) + 2, Math.round(c) - 15, 1, 2); } }
        if (night) o.emit(xx => { const [a, c] = iso(ci, cj, -1); glowOn(xx, a, c, 18, '255,120,70', .4, true); });
        return true; }
      if (kind === 'koi') {   // 錦鯉池：池子畫滿整塊 5 × 4（圓角，第一段審稿：原本葫蘆形四角露出草地，規則卻整塊算水），石頭池邊，中間一座平平的朱色小橋（橋是池子的一部分）
        // 池子的形狀：整塊 5 × 4 的圓角長方形，小橋那裡（中間）南北兩邊往內收，做成葫蘆的腰（第二輪審稿，跟島上、家門口對得起來；水的格子照樣整塊）
        const I1 = bx + bw, J1 = by + bh, CI = bx + bw / 2, waist = i => .6 * Math.exp(-(((i - CI) / .6) ** 2)), rrect = (ins, rad, n = 12) => { const pts = [], a0 = bx + ins, b0 = by + ins, a1 = I1 - ins, b1 = J1 - ins, arc = (ci, cj, t0) => { for (let k = 0; k <= n; k++) { const t = t0 + k / n * Math.PI / 2; pts.push([ci + Math.cos(t) * rad, cj + Math.sin(t) * rad]); } };
          arc(a0 + rad, b0 + rad, Math.PI); for (let i = a0 + rad; i < a1 - rad; i += .08) pts.push([i, b0 + waist(i)]); arc(a1 - rad, b0 + rad, -Math.PI / 2);
          arc(a1 - rad, b1 - rad, 0); for (let i = a1 - rad; i > a0 + rad; i -= .08) pts.push([i, b1 - waist(i)]); arc(a0 + rad, b1 - rad, Math.PI / 2); return pts; };
        const inP = (i, j) => i > bx + .45 && i < I1 - .45 && j > by + .45 + waist(i) && j < J1 - .45 - waist(i);
        q(rrect(.04, .9).map(([i, j]) => iso(i, j, .4)), '#8b8377');
        const ring = rrect(.2, .75); for (let k = 0; k < 44; k++) { const [i, j] = ring[Math.floor(k / 44 * ring.length)]; box(i - .14, j - .12, i + .14, j + .12, 0, 1 + hash(k, 3), hash(3, k) > .5 ? '#a39b8e' : '#8b8377', '#6f685e', '#bdb6aa'); }
        // o.koi（2026-12-10 錦鯉慢慢游）：'off' 魚不畫（另外一層動）；'mask' 水畫成洋紅色、魚和水紋不畫（算水看得到的那幾顆）
        const KM = o.koi === 'mask' ? '#ff00ff' : null;
        q(rrect(.34, .6).map(([i, j]) => iso(i, j, -.6)), KM || (night ? '#1f3f40' : '#3d6a66')); q(rrect(.6, .4).map(([i, j]) => iso(i, j, -.6)), KM || (night ? '#24484a' : '#4a7c78'));
        if (!KM) for (let k = 0; k < 24; k++) { const i = bx + .5 + hash(k, 11) * 4.2, j = by + .7 + hash(11, k) * 2.8; if (!inP(i, j)) continue; const [a, c] = iso(i, j, -.6); P(a, c, night ? '#3a6466' : '#6a9a92', 3, 1); }
        if (!o.koi) KOI_HOUSE.forEach(([di, dj, t], k) => { const [a, c] = iso(bx + di, by + dj, -.5); koiSprite(P, a, c, t, k % 2, 1); });
        [[bx + .7, by + 2.6], [bx + 4.5, by + 1.6]].forEach(([i, j]) => { const [a, c] = iso(i, j, -.5); P(a - 2, c - 1, '#6f9a45', 5, 3); P(a - 1, c - 1, '#8fb35a', 2, 1); P(a, c - 2, '#f0b8c6', 2, 1); });
        { const B0 = by + .45, B1 = J1 - .45, i0 = CI - .3, i1 = CI + .3, arch = j => 3 * Math.sin(Math.PI * (j - B0) / (B1 - B0));   // 小橋：平平的拱，南北向
          for (let j = B0; j < B1; j += .08) { const zz = 1 + arch(j); q([iso(i0, j, zz), iso(i1, j, zz), iso(i1, j + .09, zz), iso(i0, j + .09, zz)], (Math.round(j * 12) % 2) ? '#9a6a40' : '#a8784a'); q([iso(i1, j, zz), iso(i1, j + .09, zz), iso(i1, j + .09, zz - 1), iso(i1, j, zz - 1)], '#74492a'); }
          [i0, i1].forEach(i => { for (let j = B0; j < B1; j += .08) { const zz = 4 + arch(j); q([iso(i, j, zz), iso(i, j + .09, zz), iso(i, j + .09, zz + .9), iso(i, j, zz + .9)], i === i0 ? '#c4462e' : '#a8382c'); } for (let j = B0; j <= B1 + .01; j += .55) { const zz = 1 + arch(j); box(i - .04, j - .04, i + .04, j + .04, zz, zz + 3.5, '#c4462e', '#8f2c23'); } }); }
        if (night && !KM) o.emit(xx => { const [a, c] = iso(bx + 2.5, by + 2, -.6); glowOn(xx, a, c, 30, '120,200,210', .18, true); });
        return true; }
      if (kind === 'kare') {   // 枯山水：白砂（2 顆一條耙紋）、石頭旁邊兩三圈、三顆直立的石頭（左上亮、底下長苔）、一圈石框
        const I1 = bx + bw, J1 = by + bh, rocks = [[bx + bw * .32, by + bh * .32, .55, 9, 1], [bx + bw * .72, by + bh * .48, .4, 6, 2], [bx + bw * .44, by + bh * .76, .3, 4, 3]].concat(bw >= 7 ? [[bx + bw * .86, by + bh * .2, .26, 4, 4], [bx + bw * .14, by + bh * .78, .22, 3, 5]] : []);   // 2026-12-18 枯山水放大成 8×6：石頭照比例擺，多兩顆小的（五石）
        box(bx, by, I1, J1, 0, .6, '#a39b8e', '#8b8377'); top(bx + .1, by + .1, I1 - .1, J1 - .1, .5, '#ddd5c2');
        for (let jj = by + .2; jj < J1 - .1; jj += .16) for (let ii = bx + .15; ii < I1 - .15; ii += .05) { const m = Math.min(...rocks.map(([i, j, rr]) => Math.hypot(ii - i, jj - j) - rr)); if (m < 1) continue; const [a, c] = iso(ii, jj, .5); if ((Math.round((jj - by) / .16)) % 2) P(a, c, '#cfc6b1'); }
        rocks.forEach(([i, j, rr]) => { for (let k = 1; k <= 3; k++) { const R2 = rr + k * .22, pts = []; for (let t = 0; t < 40; t++) { const a = t / 40 * Math.PI * 2; pts.push(iso(i + Math.cos(a) * R2, j + Math.sin(a) * R2, .5)); } x.strokeStyle = '#c4bba5'; x.lineWidth = 1; x.beginPath(); pts.forEach((p, n) => n ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke(); } });
        rocks.forEach(([i, j, rr, H, sd]) => { const [a, c] = iso(i, j, .5), w = Math.round(rr * 11);
          x.save(); x.fillStyle = 'rgba(40,28,18,.2)'; x.beginPath(); x.ellipse(a + 4, c + 2, w + 2, (w + 2) / 2, 0, 0, Math.PI * 2); x.fill(); x.restore();
          for (let v = -H; v <= 2; v++) { const t = (v + H) / (H + 2), hw = Math.round(w * (.55 + .45 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2)) + Math.sin(v * 1.7 + sd) * 1.2); for (let u = -hw; u <= hw; u++) { const edge = u === -hw || u === hw || v === -H;
              P(a + u, c + v, edge ? (u === -hw && v < 0 ? '#c3bcb0' : '#4f4a42') : u < -hw * .3 && v < -H * .4 ? '#b5ad9f' : u > hw * .4 ? '#6f685e' : '#8b8377'); } }
          for (let u = -w; u <= w; u++) if (hash(u + sd * 9, 4) > .35) P(a + u, c + 1 + (hash(sd, u) > .6 ? 1 : 0), hash(u, sd) > .5 ? '#6f8f4a' : '#5e7d3e'); });
        return true; }
      return false;
    } };
  // ===================== 玖「望樓宅邸」、拾「絆・大宅」的新房間（2026-12-18 第二段，照企劃 lv9-10.md 第六節的樣張，房間放大以後重新排房子附的東西） =====================
  // 宴會廳 ballWin（18×14）：北牆四扇半圓拱高窗＋酒紅帷幔、西牆兩面大鏡子（中間是往圖書室的門）；長桌正上方兩盞水晶燈
  // 圖書室 books（12×14）：房子附的整面書牆（北牆、西牆，到牆頂），半高一道走廊木板＋金色欄杆、一架木梯
  // 溫室花園 glass（12×14）：北牆整面玻璃；東、南（前面）玻璃矮框；西牆跟宴會廳共用，是玻璃牆加一扇玻璃門；噴水池一圈苔地；白天地上幾條玻璃屋頂鋼骨的影子；晚上玻璃上緣一圈小燈泡
  // 塔頂 tower（10×10）：露天，石砌女兒牆、四邊都有凹口；西北角旋轉樓梯口；前面角落一盞提燈；後面遠遠一座小島剪影（作客的人多一行「那邊是你的島」）
  // 大宅客房 gsuite（10×16）：一般的房間（北窗、西窗），睡著的朋友也睡這間
  // 絆之大廳 grand（20×16）：北牆正中房子附的雙開大門，門上一條半層迴廊（金色欄杆），迴廊上面一塊朱色「絆」匾、兩側兩盞壁燈；左右兩道往上彎的大樓梯接到迴廊；西牆蓋章牆（每幅上面一盞小畫燈）；一盞大水晶燈
  // 主人書房 den（12×16）：北牆石砌壁爐（煙道到牆頂）；島的模型（大書桌改成家具，第三段）
  // 繫船平台 pier（8×16）：房子附的水把形狀挖成 T（後面 4 格寬步道、前面 8×5 平台）；木欄杆和繩子；平台四角四盞燈；繫船柱、救生圈；平台東邊靠一艘小艇
  const KIZUNA = (() => { const GL = ['..X..', '.X...', 'X..X.', '.XX..', 'XXXXX', '..X..', 'X.X.X', '..X..', '..X..'], GR = ['X...X', '.X.X.', '..X..', '.XXX.', '..X..', 'XXXXX', '..X..', '..X..', '..X..']; return GL.map((l, r) => l + '.' + GR[r]); })();   // 手點的「絆」（左糸右半，11×9；跟家門口、島上同一個字，第二段審稿：「半」上面兩點都要有）
  const GAL = { Z: 30, D: .8 };   // 絆之大廳的半層迴廊：高度、從北牆伸出來多深（第二段審稿：大門放大，迴廊抬高才不會壓到門）
  const pierPJ = r => { const wb = (r.block || []).filter(b => b[4] === 'water'); return wb.length ? Math.max(...wb.map(b => b[1] + b[3])) : 0; };   // 棧橋平台從第幾格開始（水的南端）
  const pierWalk = r => { const wb = (r.block || []).filter(b => b[4] === 'water'); return [wb.filter(b => b[0] === 0).reduce((m, b) => Math.max(m, b[2]), 0), wb.filter(b => b[0] > 0).reduce((m, b) => Math.min(m, b[0]), r.w)]; };   // 步道東西兩邊
  let STAMP_LIST = null;   // 這次畫的絆之大廳，蓋章牆掛誰（render 的 opt.stamps；第四段接訪客簿）
  const STAMPS9 = () => (Array.isArray(STAMP_LIST) ? STAMP_LIST : root.__STAMPS || ['raccoon', 'julie', 'appleduck', 'captain', 'cat', 'dog', 'mole', 'nugget']);   // 第四段：有傳 opt.stamps（訪客簿最近 8 位，空陣列也算）就照它，不足 8 幅的框空著
  const headCache9 = {};
  function head9(who) {   // 家門口那張角色圖（一倍）的頭和帽子，給蓋章牆用
    if (headCache9[who]) return headCache9[who];
    const hc = document.createElement('canvas'); hc.width = 32; hc.height = 32; const hx = hc.getContext('2d'); hx.imageSmoothingEnabled = false;
    if (who === 'none') {   // 第四段：沒選頭像的朋友，畫一個灰色剪影（頭＋肩膀）
      hx.fillStyle = '#8e8478'; for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + yy * yy <= 10) hx.fillRect(16 + xx, 20 + yy, 1, 1);   /* 第四段審稿：縮小，頭頂不超出畫框 */
      for (let yy = 0; yy < 3; yy++) hx.fillRect(16 - 3 - yy, 24 + yy, 7 + yy * 2, 1);
    } else if (root.XiaodaoDoor) try { root.XiaodaoDoor.guest(hx, who, 16, 30); } catch (e) { }
    return (headCache9[who] = hc);
  }
  const STAMP9 = n => { const c = n % 4, rw = Math.floor(n / 4); return { j0: [13.6, 11.3, 9.0, 4.9][c], z0: 25 - rw * 17 }; };   // 第四段審稿：上排由左到右（畫面左邊是 j 大的那頭）填滿再填下排   // 蓋章牆一幅的位置（一幅 1.8 格寬、13 顆高，左右上下都留空）：避開西邊那道大樓梯（j 4 以前）和往大宅客房的門（j 7.4～8.6）
  MX.wall9 = function (o) {
    const { night, r, q, x, onN, onWl, iso } = o, R2 = (at, b0, b1, z0, z1, c) => q([at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)], c);
    if (r.nDoor) {   // 圖書室北牆東段的門（往南翼北面的主人玄關）：深色木門框、兩扇木門、黃銅門把；門楣上一塊小小的「藏書」木牌
      const [d0, d1] = r.nDoor, m = (d0 + d1) / 2; R2(onN, d0 + .1, d1 - .1, 0, 34, '#3a2416'); R2(onN, m - .75, m + .75, 0, 31, '#5e3c22'); R2(onN, m - .7, m - .03, .5, 30.4, '#7c5230'); R2(onN, m + .03, m + .7, .5, 30.4, '#7c5230');
      [[m - .6, m - .13], [m + .13, m + .6]].forEach(([b0, b1]) => { R2(onN, b0, b1, 3, 13, '#6e4528'); R2(onN, b0, b1, 16, 28, '#6e4528'); }); R2(onN, m - .2, m - .1, 14, 16.5, '#d4b04a'); R2(onN, m + .1, m + .2, 14, 16.5, '#d4b04a');
      return false; }
    if (r.ballWin) {
      const arch = (a0, a1) => { const z0 = 6, zs = 30, m = (a0 + a1) / 2, hw = (a1 - a0) / 2, rz = hw * TW;   // zs：拱開始的高度；拱高跟窗一半寬一樣（畫面上看起來是半圓）
        const top = zz => zz <= zs ? 1 : Math.sqrt(Math.max(0, 1 - ((zz - zs) / rz) ** 2));
        for (let zz = z0 - 1.5; zz < zs + rz + 1.6; zz += .5) { const t = zz <= zs ? 1.0 : Math.sqrt(Math.max(0, 1 - ((zz - zs) / (rz + 1.4)) ** 2)); if (t <= 0) continue; R2(onN, m - (hw + .14) * t, m + (hw + .14) * t, zz, zz + .55, '#efe7d6'); }   // 窗框（跟著拱彎）
        for (let zz = z0; zz < zs + rz; zz += .5) { const t = top(zz); if (t <= 0) continue; R2(onN, m - hw * t, m + hw * t, zz, zz + .55, night ? (zz > 24 ? '#1b2a4a' : '#22335a') : zz > 24 ? '#cfe6ef' : zz > 14 ? '#9fd0e0' : '#7fc0d4'); }
        if (!night) for (let k = 0; k < 4; k++) R2(onN, a0 + .2 + k * .1, a0 + .26 + k * .1, z0 + 6 + k * 5, z0 + 11 + k * 5, '#eef8fb');
        else for (let k = 0; k < 4; k++) { const [a, b] = onN(a0 + .2 + hash(k, a0 | 0) * (a1 - a0 - .4), z0 + 10 + hash(a0 | 0, k) * 16); x.fillStyle = '#f4eed8'; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
        R2(onN, m - .03, m + .03, z0, zs + rz, '#efe7d6'); R2(onN, a0, a1, 19, 19.7, '#efe7d6'); R2(onN, a0 + .05, a1 - .05, zs - .3, zs + .3, '#efe7d6');
        for (let k = 1; k < 4; k++) { const th = Math.PI * k / 4, [a, b] = onN(m - Math.cos(th) * hw * .95, zs + Math.sin(th) * rz * .95); const [c2, d2] = onN(m, zs); x.save(); x.strokeStyle = '#efe7d6'; x.lineWidth = .6; x.beginPath(); x.moveTo(c2, d2); x.lineTo(a, b); x.stroke(); x.restore(); }   // 扇形窗格
        R2(onN, m - .12, m + .12, zs + rz + .4, zs + rz + 2.4, '#d6c49a');   // 拱心石
        [[a0 - .55, a0 - .02], [a1 + .02, a1 + .55]].forEach(([b0, b1]) => { R2(onN, b0, b1, 1, zs + rz + 2, '#7a2e38'); for (let t = b0 + .1; t < b1; t += .16) R2(onN, t, t + .05, 1, zs + rz + 2, '#5e2029'); R2(onN, b0, b1, 15, 16.2, '#c9a24a'); });
        R2(onN, a0 - .7, a1 + .7, zs + rz + 2, zs + rz + 3.2, '#c9a24a'); };
      [.5, 1.5, 2.5, 3.5].forEach(k => { const c = r.w * k / 4; arch(c - .8, c + .8); });
      (() => { const dm = Math.floor(r.h / 2); return [[1.2, dm - 1.4], [dm + 1.4, r.h - 1.2]]; })().forEach(([b0, b1]) => { R2(onWl, b0, b1, 3, 38, '#c9a24a'); R2(onWl, b0 + .1, b1 - .1, 4, 37, night ? '#5a6a88' : '#c9dde4'); for (const t0 of [b0 + .5, b0 + 1.5]) for (let zz = 4; zz < 37; zz++) { const s2 = (zz - 4) * .04; R2(onWl, t0 + s2, t0 + .3 + s2, zz, zz + 1.02, night ? '#7584a2' : '#e4f0f3'); } });   // 西牆兩面大鏡子（中間是往圖書室的門）
      return true; }
    if (r.glass) {
      const z0 = 1, z1 = 43;
      for (let zz = z0; zz < z1; zz++) R2(onN, 0, r.w, zz, zz + 1.05, night ? (zz < 14 ? '#1d3a34' : '#1b2a4a') : zz < 10 ? '#7fa86a' : zz < 16 ? '#9cc49a' : sh('#cfe6ef', (zz - 16) / 60));
      if (!night) for (let k = 0; k < 14; k++) { const t = .2 + hash(k, 3) * (r.w - .4), hz = 9 + hash(3, k) * 10; for (let zz = 4; zz < hz; zz++) R2(onN, t - .12 * (1 - (zz - 4) / hz), t + .12 * (1 - (zz - 4) / hz), zz, zz + 1.02, hash(k, zz) > .5 ? '#5d7c43' : '#7a9a55'); }
      for (let t = 0; t <= r.w + .01; t += 1) R2(onN, t - .04, t + .04, z0, z1, '#f6f6f2'); for (const zz of [z0, 14, 28, z1 - 1]) R2(onN, 0, r.w, zz, zz + .8, '#f6f6f2');
      if (!night) for (let t = .5; t < r.w; t += 3) for (let zz = 16; zz < 40; zz++) R2(onN, t + (zz - 16) * .03, t + .12 + (zz - 16) * .03, zz, zz + 1.02, 'rgba(255,255,255,.45)');
      if (night) MX.lit.push(xx => { for (let t = .25; t < r.w; t += .5) { const [a, b] = onN(t, 40 - Math.sin(t * 3.1) * 1.5); xx.fillStyle = '#ffe3a0'; xx.fillRect(Math.round(a), Math.round(b), 1, 1); glowOn(xx, a, b, 5, '255,210,140', .5); } });
      // 西牆（跟大餐廳共用，第二輪審稿）：玻璃牆＋一扇玻璃門（門在遊戲畫門的地方，MX.door 畫）；看過去是大餐廳暖暖的室內
      for (let zz = z0; zz < z1; zz++) R2(onWl, 0, r.h, zz, zz + 1.05, night ? (zz < 20 ? '#5a4a3a' : '#4a3e34') : zz < 20 ? '#e8dcc4' : '#efe6d4');
      if (night) MX.lit.push(xx => { xx.save(); xx.globalAlpha = .55; poly(xx, [onWl(0, z0), onWl(r.h, z0), onWl(r.h, z1 - 6), onWl(0, z1 - 6)], '#e9b866'); xx.restore(); for (let t = 0; t <= r.h + .01; t += 1) poly(xx, [onWl(t - .04, z0), onWl(t + .04, z0), onWl(t + .04, z1), onWl(t - .04, z1)], '#8a8070'); const [a, b] = onWl(r.h / 2, 24); glowOn(xx, a, b, 40, '255,200,120', .25); });   // 晚上：隔著玻璃看到宴會廳暖暖的燈（第二段審稿）
      if (!night) for (let t = .5; t < r.h; t += 3) for (let zz = 16; zz < 40; zz++) R2(onWl, t + (zz - 16) * .03, t + .12 + (zz - 16) * .03, zz, zz + 1.02, 'rgba(255,255,255,.4)');
      for (let t = 0; t <= r.h + .01; t += 1) R2(onWl, t - .04, t + .04, z0, z1, '#f0f0ea'); for (const zz of [z0, 14, 28, z1 - 1]) R2(onWl, 0, r.h, zz, zz + .8, '#f0f0ea');
      if (!night) { x.save(); x.globalAlpha = .1; for (let k = 0; k < Math.floor((r.w - .5) / 1.3); k++) { const i0 = .6 + k * 1.3; q([iso(i0, 0), iso(i0 + .12, 0), iso(i0 + 1.6, r.h), iso(i0 + 1.48, r.h)], '#3a3020'); } q([iso(0, r.h * .45), iso(r.w, r.h * .35), iso(r.w, r.h * .35 + .12), iso(0, r.h * .45 + .12)], '#3a3020'); x.restore(); }   // 白天：玻璃屋頂鋼骨斜斜的影子落在地上
      return true; }
    if (r.tower) {   // 北、西兩邊女兒牆上的凹口（東、南兩邊在 top9）
      [[onN, r.w], [onWl, r.h]].forEach(([at, len]) => { for (let t = 0; t < len - .01; t += .6) { R2(at, t, t + .34, 8, 11.5, '#cfc8b8'); R2(at, t, t + .34, 11, 11.5, '#ddd7c9'); R2(at, t + .3, t + .34, 8, 11.5, '#b8b1a2'); } });
      return true; }
    if (r.pier) {   // 北邊：步道那段的欄杆；西邊：只有平台那段有欄杆
      const rail = (at, b0, b1) => { for (let t = b0; t <= b1 + .01; t += 1) R2(at, t - .05, t + .05, 0, 9, '#7c5230'); for (let t = b0; t < b1; t += .1) { const sag = Math.sin(((t - b0) % 1) * Math.PI) * 1.5; R2(at, t, t + .11, 7 - sag, 7.6 - sag, '#c9b48a'); } };
      const [w0, w1] = pierWalk(r), PJ = pierPJ(r); rail(onWl, PJ, r.h);
      { const BX = (i0, j0, i1, j1, z0, z1, c, cr, ct) => { q([iso(i0, j1, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i0, j1, z1)], c); q([iso(i1, j0, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i1, j0, z1)], cr); q([iso(i0, j0, z1), iso(i1, j0, z1), iso(i1, j1, z1), iso(i0, j1, z1)], ct); };   // 步道後端：幾階石階上岸（第二段審稿）
        BX(w0 - .6, -3.2, w1 + .6, -1.6, -2, 9, '#a39b8e', '#8b8377', '#7a9850'); for (let k = 0; k < 18; k++) { const [a, c] = iso(w0 - .4 + hash(k, 5) * (w1 - w0 + .8), -3 + hash(5, k) * 1.2, 9); x.fillStyle = hash(k, 2) > .5 ? '#88a65c' : '#6a8a46'; x.fillRect(Math.round(a), Math.round(c), 2, 1); }
        [[-1.6, -1.05, 6], [-1.05, -.5, 3.6], [-.5, 0, 1.4]].forEach(([j0, j1, zt], k) => BX(w0, j0, w1, j1, -2, zt, k % 2 ? '#c4bdae' : '#cfc8b8', '#a39b8e', k % 2 ? '#d6d0c2' : '#ddd7c9')); }
      { const bi = r.w + .25, bj0 = PJ + .2, bj1 = r.h - .3, hull = [iso(bi, bj0 + .8, -1), iso(bi + .6, bj0, -1), iso(bi + 1.2, bj0 + .8, -1), iso(bi + 1.2, bj1, -1), iso(bi, bj1, -1)];   // 平台東邊靠一艘小艇
        q(hull.map(([a, c]) => [a, c + 6]), 'rgba(20,40,60,.25)'); q(hull.map(([a, c]) => [a, c + 4]), '#e9e6de'); q(hull, '#f6f4ef'); q(hull.map(([a, c]) => [a, c + 3]).concat([iso(bi, bj1, -1)]), '#2f4166');
        const tp = (i0, j0, i1, j1, zz, c) => q([iso(i0, j0, zz), iso(i1, j0, zz), iso(i1, j1, zz), iso(i0, j1, zz)], c); tp(bi + .2, bj0 + 1, bi + 1.0, bj1 - .2, -.8, '#b07f50');
        q([iso(bi + .3, bj0 + 2.6, -1), iso(bi + .9, bj0 + 2.6, -1), iso(bi + .9, bj0 + 2.6, 4), iso(bi + .3, bj0 + 2.6, 4)], '#f6f4ef'); q([iso(bi + .9, bj0 + 1.6, -1), iso(bi + .9, bj0 + 2.6, -1), iso(bi + .9, bj0 + 2.6, 4), iso(bi + .9, bj0 + 1.6, 4)], '#dedad1'); tp(bi + .3, bj0 + 1.6, bi + .9, bj0 + 2.6, 4, '#cfe6ef'); }
      return true; }
    if (r.grand) {
      const m = r.w / 2, G0 = 2, G1 = r.w - 2, GZ = GAL.Z, GD = GAL.D;
      // 北牆正中：房子附的雙開大門（第二段審稿：放大、白色門框、上面一塊扇形氣窗），門上一條半層迴廊（地板、底下一排托架，欄杆在 top9 畫）
      R2(onN, m - 1.95, m + 1.95, 0, 23, '#b8ad98'); R2(onN, m - 1.85, m + 1.85, 0, 22.4, '#f6f3ec'); R2(onN, m - 1.85, m - 1.68, 0, 22.4, '#dcd6ca'); R2(onN, m + 1.68, m + 1.85, 0, 22.4, '#dcd6ca'); R2(onN, m - 1.85, m + 1.85, 21.6, 22.4, '#dcd6ca');
      R2(onN, m - 1.55, m + 1.55, 18.4, 21.2, '#cfe6ef'); for (let k = -2; k <= 2; k++) R2(onN, m + k * .5 - .03, m + k * .5 + .03, 18.4, 21.2, '#f6f3ec');   // 門上氣窗
      R2(onN, m - 1.55, m - .03, 0, 17.8, '#5e3c22'); R2(onN, m + .03, m + 1.55, 0, 17.8, '#5e3c22');
      [[m - 1.4, m - .18], [m + .18, m + 1.4]].forEach(([b0, b1]) => { R2(onN, b0, b1, 1.4, 7.8, '#6e4528'); R2(onN, b0, b1, 9.2, 16.6, '#6e4528'); R2(onN, b0 + .06, b1 - .06, 9.8, 16, '#7c5230'); });
      R2(onN, m - .25, m - .12, 7.6, 10.8, '#d4b04a'); R2(onN, m + .12, m + .25, 7.6, 10.8, '#d4b04a');
      { q([iso(G0, 0, GZ), iso(G1, 0, GZ), iso(G1, GD, GZ), iso(G0, GD, GZ)], '#e9e3d6'); q([iso(G0, 0, GZ - 3), iso(G1, 0, GZ - 3), iso(G1, GD, GZ - 2.6), iso(G0, GD, GZ - 2.6)], 'rgba(60,40,20,.12)'); q([iso(G0, GD, GZ - 2.6), iso(G1, GD, GZ - 2.6), iso(G1, GD, GZ), iso(G0, GD, GZ)], '#cbbfa8'); q([iso(G0, GD, GZ - 2.6), iso(G1, GD, GZ - 2.6), iso(G1, GD, GZ - 2), iso(G0, GD, GZ - 2)], '#a89e8a'); q([iso(G0, GD, GZ - .4), iso(G1, GD, GZ - .4), iso(G1, GD, GZ), iso(G0, GD, GZ)], '#e6dcc6');
        for (let i = G0 + .5; i < G1; i += 1.2) { if (Math.abs(i - m) < 2) continue; q([iso(i - .15, 0, GZ - 9), iso(i + .15, 0, GZ - 9), iso(i + .15, GD - .05, GZ - 2.6), iso(i - .15, GD - .05, GZ - 2.6)], '#9a8a70'); q([iso(i + .15, 0, GZ - 9), iso(i + .15, 0, GZ - 7.6), iso(i + .15, GD - .05, GZ - 2.6), iso(i + .15, GD - .05, GZ - 3.6)], '#7d6f58'); q([iso(i - .17, GD - .08, GZ - 2.9), iso(i + .17, GD - .08, GZ - 2.9), iso(i + .17, GD - .02, GZ - 2.6), iso(i - .17, GD - .02, GZ - 2.6)], '#c9a24a'); } }   // 托架（大門正上方那段不放；第四段審稿：加寬、加深，頂上一條金邊）
      // 迴廊上面：金框朱色「絆」匾（手點的像素字，跟外觀同一個）、兩側壁燈（白天看得到黃銅燈座、奶白燈罩）
      R2(onN, m - 1.2, m + 1.2, 33.4, 43.8, '#c9a24a'); R2(onN, m - 1.05, m + 1.05, 34, 43.2, '#b33a2f');
      { const uL = m - 11 / 24; KIZUNA.forEach((row, rr) => [...row].forEach((ch, cc) => { if (ch !== 'X') return; const [a, b] = onN(uL + (cc + .5) / TW, 42.6 - rr); x.fillStyle = '#f6efe0'; x.fillRect(Math.floor(a), Math.floor(b), 1, 1); })); }
      [m - 2.6, m + 2.6].forEach(t => { R2(onN, t - .05, t + .05, 35, 37.5, '#a8862e'); R2(onN, t - .14, t + .14, 37.5, 38.2, '#c9a24a'); R2(onN, t - .12, t + .12, 38.2, 41.2, night ? '#ffe3a0' : '#f3ead6'); R2(onN, t - .12, t + .12, 38.2, 38.8, '#d6c49a'); R2(onN, t - .14, t + .14, 41.2, 41.8, '#c9a24a');
        if (night) MX.lit.push(xx => { const [a, b] = onN(t, 39.6); glowOn(xx, a, b, 12, '255,214,150', .55); }); });
      // 西牆：蓋章牆（一人一幅小肖像；第二段審稿：框分開、實線金框，朱色小印在畫面右下，每幅上面一盞黃銅畫燈，晚上照亮畫）
      const RQ = (xx, at, b0, b1, z0, z1, c) => poly(xx, [at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)], c);
      Array.from({ length: 8 }, (_, n) => STAMPS9()[n] || null).forEach((k, n) => { const { j0, z0 } = STAMP9(n), j1 = j0 + 1.8, hc = k ? head9(k) : null;   // 沒人的框空著（米白襯紙，等下一位朋友）
        const paint = (xx, lit) => { RQ(xx, onWl, j0, j1, z0, z0 + 13, '#a8862e'); RQ(xx, onWl, j0 + .06, j1 - .06, z0 + .5, z0 + 12.5, '#c9a24a'); RQ(xx, onWl, j0 + .16, j1 - .16, z0 + 1.2, z0 + 11.8, lit ? '#f6ead0' : '#efe6d2'); [z0 + .9, z0 + 12.1].forEach(zz => { const [la, lb] = onWl(j0 + .08, zz), [lc, ld] = onWl(j1 - .08, zz); line(xx, la, lb, lc, ld, '#c9a24a'); });   /* 斜邊金線畫成實線（第四段審稿：原本一格亮一格暗像鏈子） */
          if (!hc) return; const [a, b] = onWl((j0 + j1) / 2, z0 + 1.6); xx.drawImage(hc, 9, 13, 14, 13, Math.round(a) - 7, Math.round(b) - 13, 14, 13);
          const [sa, sb] = onWl(j0 + .42, z0 + 3.4); xx.fillStyle = '#b33a2f'; xx.fillRect(Math.round(sa) - 1, Math.round(sb), 3, 3); xx.fillStyle = '#e8b8a8'; xx.fillRect(Math.round(sa), Math.round(sb) + 1, 1, 1); };
        paint(x, false);
        R2(onWl, j0 + .5, j1 - .5, z0 + 13.7, z0 + 14.4, '#b08a3a'); R2(onWl, (j0 + j1) / 2 - .05, (j0 + j1) / 2 + .05, z0 + 13, z0 + 13.8, '#b08a3a');
        if (night) MX.lit.push(xx => { xx.save(); xx.globalAlpha = .92; paint(xx, true); xx.restore(); const [la, lb] = onWl((j0 + j1) / 2, z0 + 13.9); xx.fillStyle = '#fff0c4'; xx.fillRect(Math.round(la) - 4, Math.round(lb), 8, 1); glowOn(xx, la, lb + 5, 11, '255,214,150', .35); }); });
      return true; }
    return false;
  };
  MX.block9 = function (x, iso, b, o) {
    const [bx, by, bw, bh, kind] = b, night = o.night, q = o.q, P = (a, c, col, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(a), Math.round(c), w, h); };
    const top = (i0, j0, i1, j1, z, col) => q([iso(i0, j0, z), iso(i1, j0, z), iso(i1, j1, z), iso(i0, j1, z)], col);
    const box = (i0, j0, i1, j1, z0, z1, col, cR, cT) => { q([iso(i0, j1, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i0, j1, z1)], col); q([iso(i1, j0, z0), iso(i1, j1, z0), iso(i1, j1, z1), iso(i1, j0, z1)], cR || sh(col, -.16)); top(i0, j0, i1, j1, z1, cT || sh(col, .1)); };
    const onY = j => (i, z) => iso(i, j, z), onX = i => (j, z) => iso(i, j, z), rect = (at, a0, a1, z0, z1, col) => q([at(a0, z0), at(a1, z0), at(a1, z1), at(a0, z1)], col);
    const ring = (ci, cj, rr, z, col) => { const pts = []; for (let k = 0; k < 28; k++) { const t = k / 28 * Math.PI * 2; pts.push(iso(ci + Math.cos(t) * rr, cj + Math.sin(t) * rr, z)); } q(pts, col); };
    const I1 = bx + bw, J1 = by + bh;
    if (kind === 'books') {   // 整面書牆：到牆頂，深色木框，一格一格的書，半高一道走廊木板＋金色欄杆（兩層高的感覺）
      const HZ = WH - 1, alongI = bw >= bh, face = alongI ? onY(J1) : onX(I1), L0 = alongI ? bx : by, L1 = alongI ? I1 : J1, BC = ['#6e2a2e', '#2f4a3a', '#3d4a6a', '#8a6a3a', '#5a3a2a', '#c9b48a', '#4a3a52'];
      box(bx, by, I1, J1, 0, HZ, '#4a2e1c', '#3a2416', '#6e4528');
      rect(face, L0, L1, 1, HZ - 1, '#2e1c10');
      for (let zz = 1; zz < HZ - 2; zz += 5.2) { rect(face, L0, L1, zz, zz + .7, '#6e4528'); for (let t = L0 + .05; t < L1 - .05; t += .09) { const h = hash(Math.round(t * 50), Math.round(zz)), hh = 3.2 + h * 1.2; if (h > .93) continue; rect(face, t, t + .07, zz + .7, zz + .7 + hh, BC[Math.floor(hash(Math.round(zz), Math.round(t * 50)) * BC.length)]); } }
      for (let t = L0; t <= L1 + .01; t += 1) rect(face, t - .03, t + .03, 1, HZ - 1, '#5e3c22');
      rect(face, L0, L1, 20.8, 22.8, '#a8784a'); rect(face, L0, L1, 20.8, 21.4, '#7c5230'); for (let t = L0 + .2; t < L1; t += .4) rect(face, t - .025, t + .025, 22.8, 27, '#e6cc86'); rect(face, L0, L1, 27, 27.8, '#e6cc86');
      if (alongI && bw > 4) { const t0 = bx + Math.round(bw * .45) + .3; rect(face, t0, t0 + .1, 0, 36, '#c9a06a'); rect(face, t0 + .6, t0 + .7, 0, 36, '#c9a06a'); for (let zz = 3; zz < 36; zz += 3.5) rect(face, t0, t0 + .7, zz, zz + .6, '#e0b98a'); }
      return true; }
    if (kind === 'fount') {   // 噴水池：一圈苔地、圓形石頭池、水、中間一根三層的噴泉
      const ci = bx + bw / 2, cj = by + bh / 2, rr = Math.min(bw, bh) / 2 - .05;
      ring(ci, cj, rr + .45, .04, '#6a8a46'); for (let k = 0; k < 40; k++) { const t = hash(k, 7) * Math.PI * 2, d = rr + .05 + hash(7, k) * .35, [a, c] = iso(ci + Math.cos(t) * d, cj + Math.sin(t) * d, .05); P(a, c, hash(k, 2) > .5 ? '#88a65c' : '#5e7d3e'); }
      for (let z = 0; z < 4; z++) ring(ci, cj, rr, z, z === 3 ? '#d6d0c2' : '#b8b1a2'); ring(ci, cj, rr - .18, 3.2, '#5fb3c4'); ring(ci, cj, rr - .5, 3.25, '#7fc6d2');
      box(ci - .12, cj - .12, ci + .12, cj + .12, 3, 10, '#cfc8b8', '#b8b1a2'); ring(ci, cj, .45, 10, '#d6d0c2'); ring(ci, cj, .36, 10.2, '#8fd0dc'); box(ci - .06, cj - .06, ci + .06, cj + .06, 10, 15, '#cfc8b8'); ring(ci, cj, .2, 15, '#d6d0c2');
      const [a, c] = iso(ci, cj, 17); P(a, c, '#e2f4f6'); P(a - 1, c + 1, '#c6e8ee'); P(a + 1, c + 1, '#c6e8ee'); for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2, [u, v] = iso(ci + Math.cos(t) * .5, cj + Math.sin(t) * .5, 9 - k % 2); P(u, v, '#e2f4f6'); }
      return true; }
    if (kind === 'spiral') {   // 旋轉樓梯口（第二段審稿：不要接近黑）：地板挖一個圓洞，看得到一片片扇形木踏板往下繞（越下面越暗），中間一根鐵柱，外面一圈深灰棕的鐵欄杆、樓梯口那邊開一個口
      const ci = bx + bw / 2, cj = by + bh / 2, rr = .85, RL = '#5a4a3e', RD = '#4a3c32';
      ring(ci, cj, rr, .05, '#5e5048');
      for (let k = 11; k >= 0; k--) { const t0 = k / 12 * Math.PI * 2 + 1.2, t1 = t0 + Math.PI / 6 * .9, zz = -1 - k * 1.6; if (zz < -16) continue; const dk = -k * .05; q([iso(ci, cj, zz), iso(ci + Math.cos(t0) * rr * .95, cj + Math.sin(t0) * rr * .95, zz), iso(ci + Math.cos(t1) * rr * .95, cj + Math.sin(t1) * rr * .95, zz)], sh(k % 2 ? '#a8845a' : '#c09a6a', dk)); q([iso(ci + Math.cos(t0) * rr * .95, cj + Math.sin(t0) * rr * .95, zz), iso(ci + Math.cos(t1) * rr * .95, cj + Math.sin(t1) * rr * .95, zz), iso(ci + Math.cos(t1) * rr * .95, cj + Math.sin(t1) * rr * .95, zz - .8), iso(ci + Math.cos(t0) * rr * .95, cj + Math.sin(t0) * rr * .95, zz - .8)], sh('#7c5a3a', dk)); }
      box(ci - .07, cj - .07, ci + .07, cj + .07, -16, 10, RL, RD);
      for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2; if (Math.sin(t) > .3 && Math.cos(t) > -.2) continue; const i = ci + Math.cos(t) * (rr + .05), j = cj + Math.sin(t) * (rr + .05); box(i - .03, j - .03, i + .03, j + .03, 0, 9, RL, RD); }
      { const pts = []; for (let k = 0; k <= 28; k++) { const t = k / 28 * Math.PI * 2; if (Math.sin(t) > .3 && Math.cos(t) > -.2) { pts.push(null); continue; } pts.push(iso(ci + Math.cos(t) * (rr + .05), cj + Math.sin(t) * (rr + .05), 9)); } for (let k = 0; k < pts.length - 1; k++) { if (!pts[k] || !pts[k + 1]) continue; const [a0, c0] = pts[k], [a1, c1] = pts[k + 1]; x.fillStyle = RL; const n = Math.max(1, Math.round(Math.hypot(a1 - a0, c1 - c0))); for (let s2 = 0; s2 <= n; s2++) x.fillRect(Math.round(a0 + (a1 - a0) * s2 / n), Math.round(c0 + (c1 - c0) * s2 / n), 1, 1); } }
      return true; }
    if (kind === 'gstairL' || kind === 'gstairR') {   // 雙曲大樓梯的一道：從前面（南）往後（北）一階一階往上，越往上越靠牆（彎的），接到北牆的半層迴廊（z 22）；白石階、深酒紅地毯、金色欄杆
      const L = kind === 'gstairL', N = 14, GZ = GAL.Z, GD = GAL.D, W2 = bw * .6, CV = bw - W2 - .2, CA = '#6e2a34', CB = '#7a2e38';
      const steps = []; for (let k = 0; k < N; k++) { const t = k / (N - 1), e = Math.sin(t * Math.PI / 2); steps.push({ i0: L ? bx + CV * (1 - e) : bx + .2 + CV * e, j1: J1 - (J1 - GD) * k / N, j0: J1 - (J1 - GD) * (k + 1) / N, zz: GZ * (k + 1) / (N + 1) }); }
      steps.slice().reverse().forEach(({ i0, j0, j1, zz }, n) => { const k = N - 1 - n; box(i0, j0, i0 + W2, j1, 0, zz, '#e2dccf', '#c4bcab', '#f6f3ec'); q([iso(i0 + .3, j1, zz - GZ / (N + 1) + .3), iso(i0 + W2 - .3, j1, zz - GZ / (N + 1) + .3), iso(i0 + W2 - .3, j1, zz + .05), iso(i0 + .3, j1, zz + .05)], k % 2 ? CB : CA); top(i0 + .3, j0, i0 + W2 - .3, j1, zz + .05, k % 2 ? CB : CA); top(i0 + .3, j0, i0 + .38, j1, zz + .06, '#c9a24a'); top(i0 + W2 - .38, j0, i0 + W2 - .3, j1, zz + .06, '#c9a24a'); });
      const rail = side => { const pts = steps.map(({ i0, j0, j1, zz }) => [side ? i0 + W2 - .06 : i0 + .06, (j0 + j1) / 2, zz]);
        pts.forEach(([i, j, zz]) => box(i - .03, j - .03, i + .03, j + .03, zz, zz + 8, '#c9a24a', '#a8862e'));
        for (let k = 0; k < pts.length - 1; k++) { const [ia, ja, za] = pts[k], [ib, jb, zb] = pts[k + 1]; q([iso(ia, ja, za + 8), iso(ib, jb, zb + 8), iso(ib, jb, zb + 9.2), iso(ia, ja, za + 9.2)], '#d4b04a'); } };
      rail(0); rail(1);
      const s0 = steps[0]; [s0.i0 + .02, s0.i0 + W2 - .22].forEach(i => { box(i, J1 - .22, i + .2, J1, 0, 11, '#e9e3d6', '#d6cfc0'); box(i + .02, J1 - .2, i + .18, J1 - .02, 11, 13, '#c9a24a'); });   // 樓梯口兩根柱頭
      return true; }
    if (kind === 'fire') {   // 石砌壁爐（第二段審稿：看得出一塊一塊石頭、煙道別貼到窗簾）：灰白石塊（錯縫、一塊一塊亮暗）、木頭壁爐台（小鐘、一對燭台），爐口裡的火（白天也燒著）；煙道沿牆往上到牆頂
      const a0 = bx + .15, a1 = I1 - .15, F = onY(by + .55), FL = onY(by + .45);
      box(a0, by, a1, by + .55, 0, 20, '#cfc8b8', '#b8b1a2', '#ddd7c9'); box(bx + .45, by, I1 - .45, by + .45, 22, WH, '#cfc8b8', '#b8b1a2', '#ddd7c9');
      const stones = (at, s0, s1, z0, z1) => { for (let zz = z0, row = 0; zz < z1 - .5; zz += 3, row++) { const off = row % 2 ? .22 : 0; for (let t = s0 - off; t < s1; t += .44) { const u0 = Math.max(s0, t), u1 = Math.min(s1, t + .42); if (u1 - u0 < .05) continue; rect(at, u0, u1, zz, Math.min(z1, zz + 2.6), hash(Math.round(t * 10), row) > .5 ? '#d6d0c2' : '#c4bdae'); } } };
      stones(F, a0, a1, 0, 20); stones(FL, bx + .45, I1 - .45, 22, WH);
      box(bx + .12, by, I1 - .12, by + .75, 20, 22, '#6e4528', '#5a381e', '#8a5a36');
      rect(F, a0 + .3, a1 - .3, 0, 12, '#2a2220'); for (let k = 0; k < 5; k++) { const t = a0 + .4 + k * .2, hgt = 4 + hash(k, 3) * 4; rect(F, t, t + .14, 1, 1 + hgt, k % 2 ? '#f08a2c' : '#f6c24e'); }
      rect(F, a0 + .35, a1 - .35, 0, 1.2, '#7a5a3a'); box(bx + .9, by + .1, bx + 1.1, by + .3, 22, 26, '#8a6a48'); box(bx + .3, by + .2, bx + .38, by + .28, 22, 25, '#c9a24a'); box(I1 - .38, by + .2, I1 - .3, by + .28, 22, 25, '#c9a24a');
      o.emit(xx => { const [a, c] = F((bx + I1) / 2, 4); glowOn(xx, a, c, night ? 30 : 14, '255,150,70', night ? .55 : .25); });
      return true; }
    if (kind === 'model') {   // 島的模型：木頭矮桌、玻璃罩、裡面一座小島（沙、草地、幾棵樹、白色小房子）
      box(bx + .1, by + .1, I1 - .1, J1 - .1, 0, 12, '#6e4528', '#5a381e', '#8a5a36');
      top(bx + .2, by + .2, I1 - .2, J1 - .2, 12.1, '#4fa3b8'); const ci = (bx + I1) / 2, cj = (by + J1) / 2;
      ring(ci - .1, cj, .62, 12.3, '#e6d3a3'); ring(ci - .1, cj, .52, 12.6, '#8fb35a'); ring(ci + .5, cj + .45, .2, 12.3, '#8fb35a');
      [[ci - .35, cj - .2], [ci - .1, cj + .3]].forEach(([i, j]) => { const [a, c] = iso(i, j, 14); P(a - 1, c - 1, '#4a6634', 3, 2); P(a - 1, c - 1, '#7a9a55'); });
      box(ci + .05, cj - .25, ci + .35, cj + .05, 12.6, 14.6, '#f3f1ec', '#dedad1'); const [ra, rc] = iso(ci + .2, cj - .1, 14.6); P(ra - 1, rc - 1, '#7c5230', 2, 1);
      x.save(); x.globalAlpha = .28; box(bx + .2, by + .2, I1 - .2, J1 - .2, 12, 19, '#dff0f4', '#c6e2e8', '#eef8fa'); x.restore();
      const [ga, gc] = iso(bx + .35, by + .3, 18); P(ga, gc, '#ffffff', 2, 1);
      return true; }
    if (kind === 'water') {   // 棧橋兩邊房子附的水（第二段審稿：跟外面的海同色、同高度，不畫邊框）：照背景海的漸層上色、幾道白浪；步道東邊露出一點木頭側面；靠步道那邊一排木欄杆（柱子＋垂下來的繩子）
      const SE = MX.sea, g = SE ? (() => { const gg = x.createLinearGradient(0, SE.y0, 0, SE.y1); gg.addColorStop(0, SE.night ? '#1b2a4a' : '#4fbcd0'); gg.addColorStop(1, SE.night ? '#1f3156' : '#93d3dc'); return gg; })() : (night ? '#1b2a4a' : '#4fbcd0');
      poly(x, [iso(bx, by), iso(I1, by), iso(I1, J1), iso(bx, J1)], g);
      for (let k = 0; k < 12; k++) { const [a, c] = iso(bx + .2 + hash(k, bx) * (bw - .4), by + .3 + hash(bx, k) * (bh - .6), 0); P(a - 1, c, night ? 'rgba(200,215,255,.35)' : 'rgba(255,255,255,.7)', 3, 1); }
      const ri = bx === 0 ? I1 : bx; if (bx > 0) q([iso(ri, by, 0), iso(ri, J1, 0), iso(ri, J1, -2.5), iso(ri, by, -2.5)], night ? '#3e2818' : '#7c5230');
      for (let j = by; j <= J1 + .01; j += 1) box(ri - .05, j - .05, ri + .05, j + .05, -2.5, 9, '#7c5230', '#5e3c22');
      for (let j = by; j < J1; j += .1) { const sag = Math.sin(((j - by) % 1) * Math.PI) * 1.5, [a, c] = iso(ri, j, 7 - sag); P(a, c, '#c9b48a'); }
      return true; }
    if (kind === 'moor') {   // 平台角落：一根繫船柱、一個橘白救生圈；繩子繫到平台東邊那艘小艇（小艇在 wall9 跟水一起先畫，第二段審稿：晚上被切掉一半）
      const ci = bx + .5, cj = by + .5; box(ci - .14, cj - .14, ci + .14, cj + .14, 0, 4, '#3d4246', '#2e3236', '#5a5f63'); box(ci - .2, cj - .2, ci + .2, cj + .2, 4, 5, '#3d4246');
      { for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, [a, c] = iso(ci - .6, cj - .6, 6 + Math.sin(t) * 3); P(a + Math.cos(t) * 3, c, Math.floor(k / 2) % 2 ? '#f6f4ef' : '#e8833a', 2, 2); } }
      { const bi = I1 + .25, bj1 = o.r.h - .3, [a0, c0] = iso(ci, cj, 4), [a1, c1] = iso(bi, bj1 - .6, 1); for (let k = 0; k <= 10; k++) P(a0 + (a1 - a0) * k / 10, c0 + (c1 - c0) * k / 10 + Math.sin(k / 10 * Math.PI) * 2, '#c9b48a'); }
      return true; }
    return false;
  };
  MX.lights9 = function (o) { const r = o.r, L = (i, j, z, kind) => o.lights.push({ at: o.iso(i, j, z), fl: o.iso(i, j, 0), kind });
    if (r.ballWin) { L(r.w * .4, r.h / 2, 26, 'warm'); L(r.w * .6, r.h / 2, 26, 'warm'); return true; }   // 第三段審稿：宴會廳兩盞吊燈鏈子拉長到牆一半高，看得出是吊著的
    if (r.grand) { L(r.w / 2, r.h / 2, 34, 'warm'); return true; }   // 第三段審稿：大水晶燈貼著天花板（頂到 44），雕像別擺正下面
    if (r.books) { L(r.w / 3, 1.25, 30, 'dim'); L(1.25, r.h / 2, 30, 'dim'); return true; }
    if (r.glass) { L(r.w / 2, r.h / 2, 30, 'string'); return true; }
    if (r.tower) { L(r.w - .25, r.h - .25, 16, 'warm'); return true; }
    if (r.den) { const f = (r.block || []).find(b => b[4] === 'fire'); if (f) L(f[0] + f[2] / 2, f[1] + 1, 6, 'fire'); return !!f; }
    if (r.pier) { const PJ = pierPJ(r); [[.15, PJ + .15], [r.w - .15, PJ + .15], [.15, r.h - .15], [r.w - .15, r.h - .15]].forEach(([i, j]) => L(i, j, 13, 'warm')); return true; }
    return false; };
  MX.top9 = function (o) { const { r, x, iso, night, E } = o;
    const chand = (ci, cj, big) => { const z = big ? 34 : 26, [a, c] = iso(ci, cj, z), R0 = big ? 18 : 10, A = Math.round(a), C = Math.round(c), [fa, fc] = iso(ci, cj, 0);
      if (!night) { x.save(); x.translate(fa, fc); x.scale(1, .5); x.fillStyle = big ? 'rgba(60,40,20,.08)' : 'rgba(60,40,20,.12)'; x.beginPath(); x.arc(0, 0, big ? R0 + 4 : R0, 0, Math.PI * 2); x.fill(); x.restore(); }   // 白天地上一圈淡影子（宴會廳的吊得低，影子小一點、深一點，落在長桌那一帶）
      const draw = (xx, lit) => { const p = (u, v, col, w = 1, h = 1) => { xx.fillStyle = col; xx.fillRect(A + u, C + v, w, h); };
        const vTop = Math.round(iso(ci, cj, WH)[1]) - C; for (let v = vTop; v < -9; v += 2) { p(0, v, '#c9a24a'); p(0, v + 1, '#a8862e'); } p(-1, vTop - 1, '#c9a24a', 3, 1);   // 金色細吊鏈（第二輪審稿：畫到牆頂就停，頂上一個小吸頂座）
        const tiers = big ? [[R0, 0], [R0 * .65, -4], [R0 * .35, -8]] : [[R0, 0], [R0 * .5, -4]];
        tiers.forEach(([rr, dv]) => { rr = Math.round(rr); p(-rr, dv, '#c9a24a', rr * 2 + 1, 1); p(-rr, dv + 1, '#a8862e', rr * 2 + 1, 1);
          for (let u = -rr; u <= rr; u += 2) { p(u, dv - 2, lit ? '#fff7d6' : '#f6f1e4', 1, 2); p(u, dv - 3, lit ? '#ffe3a0' : '#e9c46a'); p(u, dv + 2 + (Math.abs(u) % 4 ? 1 : 2), lit ? '#eaf8fc' : '#d6ecf2'); p(u, dv + 3 + (Math.abs(u) % 4 ? 1 : 2), lit ? '#ffffff' : '#bfe0ea'); } });
        p(0, big ? -10 : -6, '#c9a24a', 1, 4); p(0, 2, lit ? '#eaf8fc' : '#cfe6ef', 1, big ? 7 : 5); p(-1, big ? 8 : 6, lit ? '#ffffff' : '#bfe0ea', 3, 1); };
      draw(x, false); if (night && E) { draw(E, true); glowOn(E, a, c, big ? 34 : 22, '255,230,170', .6); glowOn(E, fa, fc, big ? 60 : 44, '255,214,150', .3, true); } };
    if (r.ballWin) { chand(r.w * .4, r.h / 2); chand(r.w * .6, r.h / 2); }   // 第三段審稿：兩盞靠近一點，長桌擺正中間時剛好在桌子上面
    if (r.books) [[r.w / 3, 1.02], [1.02, r.h / 2]].forEach(([i, j]) => { const [a, c] = iso(i, j, 30), A = Math.round(a), C = Math.round(c);   // 圖書室兩盞牆燈（第二段審稿：晚上有光沒燈）：掛在書牆正面，黃銅燈座、彎臂、奶白燈罩
      const lamp = (xx, lit) => { xx.fillStyle = '#a8862e'; xx.fillRect(A - 1, C - 1, 2, 4); xx.fillStyle = '#c9a24a'; xx.fillRect(A, C - 3, 1, 3); xx.fillRect(A, C - 3, 3, 1); xx.fillStyle = lit ? '#ffe3a0' : '#f3ead6'; xx.fillRect(A + 1, C - 7, 4, 4); xx.fillStyle = lit ? '#fff4d6' : '#ffffff'; xx.fillRect(A + 1, C - 7, 1, 3); xx.fillStyle = '#a8862e'; xx.fillRect(A + 1, C - 8, 4, 1); };
      lamp(x, false); if (night && E) { lamp(E, true); glowOn(E, a + 3, c - 5, 16, '255,214,150', .5); } });
    if (r.grand) {   // 迴廊的金色欄杆（樓梯頂兩邊是平台，中間跨在大門上面），蓋在樓梯上面
      const GZ = GAL.Z, GD = GAL.D, G0 = 2, G1 = r.w - 2; for (let i = G0 + .1; i < G1; i += .35) { const [a, b] = iso(i, GD, GZ), [, b1] = iso(i, GD, GZ + 7); x.fillStyle = '#c9a24a'; x.fillRect(Math.round(a), Math.round(b1), 1, Math.round(b - b1)); }
      poly(x, [iso(G0, GD, GZ + 7), iso(G1, GD, GZ + 7), iso(G1, GD, GZ + 8.2), iso(G0, GD, GZ + 8.2)], '#d4b04a');
      [G0, G0 + (G1 - G0) / 3, G0 + (G1 - G0) * 2 / 3, G1].forEach(i => { const [a, b] = iso(i, GD, GZ), [, b1] = iso(i, GD, GZ + 10); x.fillStyle = '#c9a24a'; x.fillRect(Math.round(a) - 1, Math.round(b1), 2, Math.round(b - b1)); });   // 迴廊柱頭
      chand(r.w / 2, r.h / 2, true); }
    if (r.tower) { const [a, c] = iso(r.w - .25, r.h - .25, 8.5); const drawL = (xx, lit) => { xx.fillStyle = '#3d4246'; xx.fillRect(Math.round(a) - 2, Math.round(c) - 9, 5, 1); xx.fillRect(Math.round(a) - 2, Math.round(c) - 2, 5, 2); xx.fillStyle = lit ? '#ffe3a0' : '#e9dfc8'; xx.fillRect(Math.round(a) - 1, Math.round(c) - 8, 3, 6); xx.fillStyle = '#3d4246'; xx.fillRect(Math.round(a), Math.round(c) - 11, 1, 2); }; drawL(x, false); if (night && E) { drawL(E, true); glowOn(E, a, c - 5, 20, '255,210,140', .55); }
      for (const [fixed, len, alongJ] of [[r.w, r.h, 1], [r.h, r.w, 0]]) for (let t = 0; t < len - .01; t += .6) { const p0 = alongJ ? [fixed, t] : [t, fixed], p1 = alongJ ? [fixed, t + .34] : [t + .34, fixed]; poly(x, [iso(p0[0], p0[1], 5), iso(p1[0], p1[1], 5), iso(p1[0], p1[1], 8.5), iso(p0[0], p0[1], 8.5)], alongJ ? '#b8b1a2' : '#cfc8b8'); } }   // 東、南（前面那兩邊矮牆）上的凹口
    if (r.glass) {   // 東、南（前面）玻璃矮框：白色細柱、半透明玻璃、上緣一條白框
      const pane = (pts, c) => { x.save(); x.globalAlpha = .35; poly(x, pts, c); x.restore(); };
      pane([iso(0, r.h, 0), iso(r.w, r.h, 0), iso(r.w, r.h, 10), iso(0, r.h, 10)], night ? '#3d5070' : '#d6eef2'); pane([iso(r.w, 0, 0), iso(r.w, r.h, 0), iso(r.w, r.h, 10), iso(r.w, 0, 10)], night ? '#34465f' : '#c6e2e8');
      for (let i = 0; i <= r.w + .01; i += 1) { const [a, b] = iso(i, r.h, 0), [, b1] = iso(i, r.h, 10); x.fillStyle = '#f6f6f2'; x.fillRect(Math.round(a), Math.round(b1), 1, Math.round(b - b1)); }
      for (let j = 0; j <= r.h + .01; j += 1) { const [a, b] = iso(r.w, j, 0), [, b1] = iso(r.w, j, 10); x.fillStyle = '#f0f0ea'; x.fillRect(Math.round(a), Math.round(b1), 1, Math.round(b - b1)); }
      poly(x, [iso(0, r.h, 10), iso(r.w, r.h, 10), iso(r.w, r.h, 10.8), iso(0, r.h, 10.8)], '#f6f6f2'); poly(x, [iso(r.w, 0, 10), iso(r.w, r.h, 10), iso(r.w, r.h, 10.8), iso(r.w, 0, 10.8)], '#f0f0ea'); }
    if (r.pier) {   // 前面（東邊平台那段、南邊）的欄杆柱子＋繩子，平台四個角的燈柱
      const post = (i, j, h, c) => { const [a, b] = iso(i, j, 0), [, b1] = iso(i, j, h); x.fillStyle = c; x.fillRect(Math.round(a) - 1, Math.round(b1), 2, Math.round(b - b1)); };
      const PJ = pierPJ(r); for (let j = PJ; j <= r.h - 1.01; j += 1) post(r.w, j, 9, '#7c5230'); for (let i = 0; i <= r.w; i += 1) post(i, r.h, 9, '#7c5230');
      for (let t = PJ; t < r.h - 1; t += .1) { const sag = Math.sin((t % 1) * Math.PI) * 1.5, [a, b] = iso(r.w, t, 7 - sag); x.fillStyle = '#c9b48a'; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
      for (let t = 0; t < r.w; t += .1) { const sag = Math.sin((t % 1) * Math.PI) * 1.5, [a, b] = iso(t, r.h, 7 - sag); x.fillStyle = '#c9b48a'; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
      [[.15, PJ + .15], [r.w - .15, PJ + .15], [.15, r.h - .15], [r.w - .15, r.h - .15]].forEach(([i, j]) => { post(i, j, 13, '#3d4246'); const [a, b] = iso(i, j, 14); const dl = (xx, lit) => { xx.fillStyle = lit ? '#ffe3a0' : '#e9dfc8'; xx.fillRect(Math.round(a) - 1, Math.round(b) - 2, 3, 3); xx.fillStyle = '#3d4246'; xx.fillRect(Math.round(a) - 1, Math.round(b) - 3, 3, 1); }; dl(x, false); if (night && E) { dl(E, true); glowOn(E, a, b, 16, '255,210,140', .5); } });
      for (let i = 0; i <= r.w; i += 1) { const [a, b] = iso(i, r.h + .35, -2); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(Math.round(a) - 2, Math.round(b) + 4, 4, 1); }
    }
  };
  // 電梯外觀的小圖（換電梯外觀那一頁用）
  const liftThumbCache = new Map();
  function liftThumb(i) {
    if (liftThumbCache.has(i)) return liftThumbCache.get(i);
    const OX = 12 + 4 * TW, OY = 52, W = Math.ceil(OX + 3 * TW + 8), Hc = Math.ceil(OY + 6 * TH + 6), cv = document.createElement('canvas'); cv.width = W * 2; cv.height = Hc * 2;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(2, 0, 0, 2, 0, 0);
    const iso = (a, b, zz = 0) => [OX + (a - b) * TW, OY + (a + b) * TH - zz];
    poly(x, [iso(.25, .25), iso(2.25, .25), iso(2.25, 2.25), iso(.25, 2.25)], 'rgba(40,28,18,.14)');
    MX.block(x, iso, [0, 0, 2, 4, 'lift'], { night: false, r: { w: 2, h: 4 }, R: { fi: 0 }, q: (pts, col) => poly(x, pts, col), emit() {}, lift: i });
    const d = x.getImageData(0, 0, cv.width, cv.height).data; let a0 = cv.width, a1 = -1, b0 = cv.height, b1 = -1;
    for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 10) { if (xx < a0) a0 = xx; if (xx > a1) a1 = xx; if (yy < b0) b0 = yy; if (yy > b1) b1 = yy; }
    const out = document.createElement('canvas'); out.width = Math.max(1, a1 - a0 + 3); out.height = Math.max(1, b1 - b0 + 3); out.getContext('2d').drawImage(cv, 1 - a0, 1 - b0);
    const res = { url: out.toDataURL(), w: out.width / 2, h: out.height / 2 }; liftThumbCache.set(i, res); return res;
  }

  // 魚缸（pet4，2026-12-15）的魚：平常照時間畫在缸裡；看房間（koi: 'anim'）時缸先畫成沒有魚，魚在動畫那一層游；算遮擋那一次（koi: 'mask'）看得到的水塗洋紅色
  let TANK_MODE = null;
  function render(s, fi, rid, opt = {}) {
    SLEEPERS = opt.sleepers || null; STAMP_LIST = opt.stamps || null;
    if (!opt._tm) { const prev = TANK_MODE; TANK_MODE = opt.koi === 'mask' ? 'mask' : opt.koi === 'anim' ? 'empty' : null; try { return render(s, fi, rid, Object.assign({}, opt, { _tm: 1 })); } finally { TANK_MODE = prev; } }
    const R = roomInfo(s, fi, rid); if (!R) return null;
    MX.lit.length = 0;
    const { r, OX, OY, W, H } = R, night = r.b1 ? !!r.cinema : !!opt.night, /* 捌：地下室不分白天晚上（一直開著燈），影音室一直是放映中的暗燈 */
      z = Math.max(1, Math.round(opt.z || 1)), st = X.styleOf(s, r.id);
    const iso = (i, j, zz = 0) => [OX + (i - j) * TW, OY + (i + j) * TH - zz];
    const ISO_R = iso;   // drawItem 裡浮在水上的家具要往下沉，先留一份原本的
    const cv = opt.canvas || document.createElement('canvas'); if (cv.width !== W * z || cv.height !== H * z) { cv.width = W * z; cv.height = H * z; }
    let x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;   // 晚上家具畫在另一層（見下面「3. 家具」），x 會暫時換成那一層
    // 晚上整間會乘一層深藍（#5b6189）再加 (20, 20, 26)；畫房間時太深的顏色先提亮，乘完才不會比 #30353a 暗（2026-11-27：平台側面、窗簾桿）。夜裡的窗玻璃（夜空）除外
    const NIGHT_SKIP = new Set(['#1f2c4f']);
    const nightSafe = c => { if (!night || c[0] !== '#' || NIGHT_SKIP.has(c)) return c; const a = hex(c), post = [a[0] * .357 + 20, a[1] * .38 + 20, a[2] * .537 + 26], L = post[0] * .3 + post[1] * .59 + post[2] * .11; if (L >= LUM_MIN) return c; const d = (LUM_MIN - L) / .39 + 1; return toHex(a.map(v => v + d)); };
    const q = (pts, col) => poly(x, pts, nightSafe(col));
    const hits = [];   // 點選用：每一件畫出來的多邊形

    // 房間的門窗（給殼和點選用）
    const pics = X.placedIn(s, r.id).filter(t => X.FURN[t.key].kind === 'pic' && !X.picWest(t)).map(t => [t.at[0], t.at[0] + X.FURN[t.key].w]);
    const picsW = X.placedIn(s, r.id).filter(t => X.FURN[t.key].kind === 'pic' && X.picWest(t)).map(t => [t.at[1], t.at[1] + X.FURN[t.key].w]);   // 西牆的掛畫（2026-12-04）：那一段一樣不開窗
    const tent = X.level(s, 'house') === 1;   // 帳篷：牆是帆布、沒有窗
    const LV = X.level(s, 'house');
    // 窗平均分佈在牆上（2026-11-27：原本從第 1 格開始每 6 格一扇，窄的房間只有一扇擠在角落）
    const spread = len => { const n = Math.max(1, Math.floor((len + 2) / 6)), gap = (len - 2 * n) / (n + 1), out = []; for (let k = 0; k < n; k++) out.push(gap + k * (2 + gap)); return out; };
    // 2026-12-03 家具審稿：靠牆、上面有鏡子或層板的（梳妝台、咖啡吧檯）擺在窗前，鏡子跟窗戶疊在一起分不清 → 那一段的窗不畫，跟掛畫一樣
    const tallN = [], tallW = []; X.placedIn(s, r.id).filter(t => TALL_WALL[t.key]).forEach(t => { const w = X.FURN[t.key].w; if ((t.rot & 3) === 0 && t.at[1] === 0) tallN.push([t.at[0], t.at[0] + w]); if ((t.rot & 3) === 3 && t.at[0] === 0) tallW.push([t.at[1], t.at[1] + w]); });
    X.placedIn(s, r.id).filter(t => X.FURN[t.key] && X.FURN[t.key].screen).forEach(t => { const w = X.FURN[t.key].w; if (!(t.rot & 1) && t.at[1] === 0) tallN.push([t.at[0], t.at[0] + w]); if ((t.rot & 1) && t.at[0] === 0) tallW.push([t.at[1], t.at[1] + w]); });   // 屏風（2026-12-07）：正面、背面靠北牆或西牆都一樣高，那一段的窗不畫
    const clear = (list, c) => !list.some(([a, b]) => c < b && a < c + 2);
    const winN = tent || r.open || r.noWin || r.seaWin ? [] : spread(r.w).filter(c => !pics.some(([a, b]) => c < b + .5 && a < c + 2.5) && clear(tallN, c));
    // 門寬 1.2 格（2026-11-23 使用者說 2.4 格太寬；2026-11-27 家具審稿試過 1.6 格，使用者選維持 1.2 格）
    // 門開在兩間相鄰那一段的中間（第一段審稿：跟平面圖一樣；海景套房 12 深、衣帽間 6 深 → 門在 3，不是 6）；eDoor：東牆開門（柒的茶室，茶道口往渡廊，沒有隔壁就照自己的深度）
    const DH = .6, prevR = R.fl.rooms[R.idx - 1], nextR = R.fl.rooms[R.idx + 1], midW = X.doorMid(r, prevR), midE = X.doorMid(r, nextR);
    const doorW = prevR ? [midW - DH, midW + DH] : null, doorE = nextR || r.eDoor ? [midE - DH, midE + DH] : null;
    const doorS = R.fi === 0 && r.id === 'main' ? [r.w / 2 - DH, r.w / 2 + DH] : null;
    const winW = R.idx === 0 && !tent && !r.open && !r.noWin ? spread(r.h).filter(c => !picsW.some(([a, b]) => c < b + .5 && a < c + 2.5) && clear(tallW, c)) : [];

    // 1. 殼：背景、底座、地板、兩道牆（一顆一顆，存起來）
    const key = [r.id, r.w, r.h, st.floor, st.paper, R.idx, R.n, R.fi, LV, JSON.stringify(r.block || []), JSON.stringify(winN), JSON.stringify(winW)].join('|');
    let shell = shellCache.get(key);
    if (!shell) {
      shell = document.createElement('canvas'); shell.width = W; shell.height = H; const sx = shell.getContext('2d'), img = sx.createImageData(W, H), d = img.data;
      const put = (px, py, col) => { const k = (py * W + px) * 4, [a, b, c2] = hex(col); d[k] = a; d[k + 1] = b; d[k + 2] = c2; d[k + 3] = 255; };
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const a = (px + .5 - OX) / TW, b = (py + .5 - OY) / TH, i = (a + b) / 2, j = (b - a) / 2;
        if (i >= 0 && j >= 0 && i < r.w && j < r.h) { put(px, py, (r.wa && st.floor === 5 && tatamiPx(i, j)) || (r.tatG && st.floor === 5 && tatamiGPx(i, j)) || floorPx(st.floor, i, j, px, py, LV)); continue; }   // 茶室的榻榻米是八疊、祝儀敷き
        // 牆面：左牆在 x = 0（沿 y）、右牆在 y = 0（沿 x）
        let along, zz, side;
        if (px + .5 <= OX) { along = (OX - px - .5) / TW; zz = OY + along * TH - (py + .5); side = 'L'; if (along > r.h) continue; }
        else { along = (px + .5 - OX) / TW; zz = OY + along * TH - (py + .5); side = 'R'; if (along > r.w) continue; }
        if (zz < 0 || zz > (r.moss ? 1.5 : r.open ? (r.pier ? .6 : 8) : WH)) continue;
        if (r.pier && (side === 'L' ? along < pierPJ(r) : (along < pierWalk(r)[0] || along > pierWalk(r)[1]))) continue;   // 繫船平台：水那幾段沒有木邊，水直接接到外面的海（第二段審稿）   // 陸、柒：露天的房間只有一圈女兒牆，庭園只有石頭邊
        const sA = Math.round(along * TW);
        let col = r.pier ? '#8a5a36' : r.tower ? (Math.round(zz) % 3 === 0 || (sA + Math.floor(zz / 3) * 5) % 10 === 0 ? '#b8b1a2' : sh('#cfc8b8', hash(sA, Math.round(zz)) > .8 ? -.04 : 0)) : r.moss ? '#8b8377' : r.open ? (Math.round(zz) > 6 ? '#f6f4ef' : sh('#ebe7de', hash(sA, Math.round(zz)) > .8 ? -.03 : 0)) : paperPx(st.paper, sA, Math.round(zz), LV);
        if (LV === 2 && st.paper === 0) { const k0 = Math.floor(zz / 6), k1 = Math.floor((zz + 1) / 6), t = zz - k0 * 6; col = k0 !== k1 ? '#6e4528' : t > 4.2 ? '#c99a66' : t > 3.2 ? '#b5875a' : hash(sA >> 1, k0) > .9 ? '#9a6a40' : '#a8784a'; }
        // 帳篷：牆頂往內收的帆布邊（暗一點、下緣有點波浪）
        if (tent) { const band = WH - 9 - (Math.floor(sA / 5) % 2); if (zz > band + 1) col = sh(col, -.1); else if (zz > band) col = '#a8966f'; }
        // 光從西邊來：西牆（左）朝東、在陰影裡，比北牆暗一點
        if (side === 'L') col = sh(col, -.08);
        // 踢腳板 2 顆木色（原本 4 顆深棕，像描邊）
        if (!tent && !r.moss && zz < 2) col = PAPER_TRIM[st.paper] ? PAPER_TRIM[st.paper][zz < 1 ? 0 : 1] : zz < 1 ? '#9a6a40' : '#b5875a';   // 白磁磚（2026-12-04 審稿）：牆腳是淺灰磁磚收邊，不是木頭踢腳板
        if (!r.moss && !r.pier && zz > (r.open ? 8 : WH) - 2) col = r.tower ? '#ddd7c9' : r.open ? '#dcd6ca' : '#d8ccb3';   // 玖、拾：瞭望台是石砌女兒牆、棧橋只有一條木邊
        put(px, py, col);
      }
      sx.putImageData(img, 0, 0);
      shellCache.set(key, shell); if (shellCache.size > 30) shellCache.delete(shellCache.keys().next().value);
    }
    x.fillStyle = night || (r.b1 && opt.night) ? '#141826' : '#e4ddd0'; x.fillRect(0, 0, W * z, H * z);   // 地下室（一直開燈）：房間照白天畫，外面的底色跟著頁面晚上變暗
    if (r.open) { const g = x.createLinearGradient(0, 0, 0, H * z); if (night) { g.addColorStop(0, '#141a30'); g.addColorStop(1, '#232a44'); } else { g.addColorStop(0, '#cfe6ef'); g.addColorStop(.55, '#eef1ec'); g.addColorStop(1, '#e4ddd0'); } x.fillStyle = g; x.fillRect(0, 0, W * z, H * z);   // 露天：後面是天空，地平線以下整片是海
      const sy = Math.round(H * z * (r.tower ? .44 : .34)), sg = x.createLinearGradient(0, sy, 0, H * z); MX.sea = { y0: sy / z, y1: H, night }; sg.addColorStop(0, night ? '#1b2a4a' : '#4fbcd0'); sg.addColorStop(1, night ? '#1f3156' : '#93d3dc'); x.fillStyle = sg; x.fillRect(0, sy, W * z, H * z - sy); x.fillStyle = night ? '#26385e' : '#9ee6dc'; x.fillRect(0, sy, W * z, z * 2);   /* 玖・塔頂（第二段審稿）：地平線放低，看得出站得很高；MX.sea：棧橋房子附的水照外面的海上色 */
      for (let k = 0; k < 30; k++) { x.fillStyle = night ? 'rgba(200,215,255,.35)' : 'rgba(255,255,255,.7)'; x.fillRect(Math.round(hash(k, 9) * W) * z, sy + (4 + Math.round(hash(9, k) * (H * .66 - 4))) * z, 3 * z, z); }
      if (night) for (let k = 0; k < 40; k++) { x.fillStyle = hash(k, k) > .7 ? '#f4eed8' : '#8f96b8'; x.fillRect(Math.round(hash(k, 1) * W) * z, Math.round(hash(2, k) * H * .3) * z, z, z); } }
    x.setTransform(z, 0, 0, z, 0, 0);
    if (r.tower) {   // 玖・塔頂（2026-12-18）：後面海上遠遠一座小島剪影；作客的人多一行小字「那邊是你的島」（看到的是自己的島，所以一張固定的就好）
      const hy = Math.round(H * .44) + 1, hx = 6, D = night ? '#3a4c72' : '#8fb0b4', L2 = night ? '#4a5e86' : '#a6c2c4';   // 遠一點、低一點、淡一點（第二段審稿：看得出塔很高）
      for (let u = 0; u < 30; u++) { const hh = Math.round(1 + 4.5 * Math.exp(-(((u - 10) / 6) ** 2)) + 2.6 * Math.exp(-(((u - 21) / 4) ** 2)) + (u % 4 === 1 && u > 3 && u < 25 ? 1 : 0)); x.fillStyle = D; x.fillRect(hx + u, hy - hh, 1, hh); if (u > 4 && u < 16) { x.fillStyle = L2; x.fillRect(hx + u, hy - hh, 1, 1); } }   // 兩座圓圓的山頭，上面一點一點的樹，左上一條亮邊
      x.fillStyle = D; x.fillRect(hx + 13, hy - 7, 1, 3); x.fillRect(hx + 14, hy - 7, 2, 1);   // 山頭一根小小的旗桿（家）
      x.fillStyle = night ? 'rgba(200,215,255,.35)' : 'rgba(255,255,255,.7)'; x.fillRect(hx - 2, hy, 30, 1);
      if (night) { x.fillStyle = '#ffd98a'; [[8, 3], [13, 4], [20, 2]].forEach(([u, d]) => x.fillRect(hx + u, hy - d, 1, 1)); }   // 晚上島上三顆暖黃小燈
      if (opt.visit) { x.save(); x.font = '500 6px "Noto Sans TC", sans-serif'; x.textBaseline = 'top'; x.fillStyle = night ? 'rgba(233,228,216,.85)' : 'rgba(74,74,74,.75)'; x.fillText('那邊是你的島', hx - 1, hy - 17); x.restore(); }
      { const T0 = 1.0, T1 = r.w - 1.0, ST = ['#cfc8b8', '#c4bdae', '#d6d0c2'], SR = ['#b8b1a2', '#a39b8e', '#bdb6aa'];   // 平台底下：石砌的塔身往下延伸出畫面（第二段審稿：原本像浮在海上的木筏）；平台邊一排托架
        for (let zz = -SLAB - .5, row = 0; zz > -260; zz -= 3, row++) { const off = row % 2 ? .3 : 0;
          for (let t = T0 - off; t < T1; t += .6) { const a0 = Math.max(T0, t), a1 = Math.min(T1, t + .58); if (a1 - a0 < .05) continue; q([iso(a0, r.h - T0, zz), iso(a1, r.h - T0, zz), iso(a1, r.h - T0, zz - 2.7), iso(a0, r.h - T0, zz - 2.7)], ST[Math.floor(hash(Math.round(t * 5), row) * 3)]); q([iso(r.w - T0, a0, zz), iso(r.w - T0, a1, zz), iso(r.w - T0, a1, zz - 2.7), iso(r.w - T0, a0, zz - 2.7)], SR[Math.floor(hash(row, Math.round(t * 5)) * 3)]); }
          q([iso(T0, r.h - T0, zz - 2.7), iso(T1, r.h - T0, zz - 2.7), iso(T1, r.h - T0, zz - 3), iso(T0, r.h - T0, zz - 3)], '#a39b8e'); q([iso(r.w - T0, T0, zz - 2.7), iso(r.w - T0, T1, zz - 2.7), iso(r.w - T0, T1, zz - 3), iso(r.w - T0, T0, zz - 3)], '#8b8377'); }
        for (let t = T0 + .3; t < T1; t += 1.1) { q([iso(t, r.h - T0, -SLAB - .5), iso(t + .2, r.h - T0, -SLAB - .5), iso(t + .2, r.h + WT, -SLAB), iso(t, r.h + WT, -SLAB)], '#7c5230'); q([iso(r.w - T0, t, -SLAB - .5), iso(r.w - T0, t + .2, -SLAB - .5), iso(r.w + WT, t + .2, -SLAB), iso(r.w + WT, t, -SLAB)], '#5e3c22'); } } }   // 字只給作客的人看（使用者 2026-12-18：島主自己看不寫字）
    // 底座（前面兩面）
    { const SL = r.pier ? 3 : SLAB; q([iso(0, r.h + WT), iso(r.w + WT, r.h + WT), iso(r.w + WT, r.h + WT, -SL), iso(0, r.h + WT, -SL)], r.pier ? '#7c5230' : '#6e5338');   // 拾・私人棧橋：薄薄的木甲板，下面一排木樁（東邊步道那段是水，不畫）
      const PJ = r.pier ? pierPJ(r) : -WT; q([iso(r.w + WT, PJ), iso(r.w + WT, r.h + WT), iso(r.w + WT, r.h + WT, -SL), iso(r.w + WT, PJ, -SL)], r.pier ? '#5e3c22' : '#5a432c');
      if (r.pier) { for (let t = 0; t <= r.w + .01; t += 1) q([iso(t, r.h + WT, -SL), iso(t + .12, r.h + WT, -SL), iso(t + .12, r.h + WT, -SL - 8), iso(t, r.h + WT, -SL - 8)], '#4a3020'); for (let t = PJ; t <= r.h + .01; t += 1) q([iso(r.w + WT, t, -SL), iso(r.w + WT, t + .12, -SL), iso(r.w + WT, t + .12, -SL - 8), iso(r.w + WT, t, -SL - 8)], '#3e2818'); } }
    x.drawImage(shell, 0, 0);
    const WHW = r.moss ? 1.5 : r.open ? (r.pier ? .6 : 8) : WH;   // 陸、柒：露天的房間牆只是一圈矮矮的女兒牆；庭園只有一圈石頭邊，上面是竹籬
    const KC = c => r.pier ? 'rgba(0,0,0,0)' : r.moss ? ({ '#e9dfca': '#a39b8e', '#cbbd9f': '#8b8377', '#bfb08f': '#6f685e', '#d9cdb3': '#8b8377', '#cfc2a6': '#7f786c' }[c] || c) : c;   // 庭園的牆邊是石頭色
    // 牆頂（看得到牆的厚度）、剖面
    q([iso(0, -WT, WHW), iso(0, r.h + WT, WHW), iso(-WT, r.h + WT, WHW), iso(-WT, -WT, WHW)], KC('#e9dfca'));
    q([iso(-WT, -WT, WHW), iso(r.w + WT, -WT, WHW), iso(r.w + WT, 0, WHW), iso(0, 0, WHW)], KC('#e9dfca'));
    q([iso(-WT, r.h + WT, WHW), iso(-WT, r.h + WT, -SLAB), iso(0, r.h + WT, -SLAB), iso(0, r.h + WT, WHW)], KC('#cbbd9f'));
    q([iso(r.w + WT, -WT, WHW), iso(r.w + WT, -WT, -SLAB), iso(r.w + WT, 0, -SLAB), iso(r.w + WT, 0, WHW)], KC('#bfb08f'));
    // 西牆南端、北牆東端：牆的內側在地板外面那一截（原本沒畫，白天露出米色底看不出來，晚上變一條暗縫）
    q([iso(0, r.h, 0), iso(0, r.h + WT, 0), iso(0, r.h + WT, WHW), iso(0, r.h, WHW)], KC('#d9cdb3')); q([iso(r.w, 0, 0), iso(r.w + WT, 0, 0), iso(r.w + WT, 0, WHW), iso(r.w, 0, WHW)], KC('#cfc2a6'));
    // 地板和牆中間那條（牆厚的切面）
    if (tent) { const [a, b] = iso(0, 0); x.fillStyle = '#8a5a36'; x.fillRect(Math.round(a) - 1, Math.round(b) - WH, 2, WH); x.fillStyle = '#a8784a'; x.fillRect(Math.round(a) - 1, Math.round(b) - WH, 1, WH); }
    q([iso(0, r.h, 0), iso(0, r.h + WT, 0), iso(-WT, r.h + WT, 0), iso(-WT, r.h, 0)], '#cbbd9f');

    // 窗（北牆、西牆）：白天窗光照在地上
    const onN = (i, zz) => iso(i, 0, zz), onWl = (j, zz) => iso(0, j, zz), onWu = (u, zz) => iso(0, -u, zz);   // onWu：西牆，u = −y（往畫面右邊增加，掛畫用）
    function windowOn(at, a0, a1) {
      const z0 = 16, z1 = 36, m = (a0 + a1) / 2;
      q([at(a0 - .15, z0 - 2), at(a1 + .15, z0 - 2), at(a1 + .15, z1 + 2), at(a0 - .15, z1 + 2)], '#f6f1e6');
      q([at(a0, z0), at(a1, z0), at(a1, z1), at(a0, z1)], night ? '#1f2c4f' : '#a8d4e8');
      if (!night) q([at(a0, z1 - 6), at(a1, z1 - 6), at(a1, z1), at(a0, z1)], '#d4ecf5');
      else for (let k = 0; k < 6; k++) { const [a, b] = at(a0 + .2 + hash(k, a0 | 0) * (a1 - a0 - .4), z0 + 3 + hash(a0 | 0, k) * 14); x.fillStyle = '#f4eed8'; x.fillRect(Math.round(a), Math.round(b), 1, 1); }
      q([at(m - .05, z0), at(m + .05, z0), at(m + .05, z1), at(m - .05, z1)], '#f6f1e6');
      q([at(a0, (z0 + z1) / 2), at(a1, (z0 + z1) / 2), at(a1, (z0 + z1) / 2 + 1), at(a0, (z0 + z1) / 2 + 1)], '#f6f1e6');
      q([at(a0 - .15, z0 - 3), at(a1 + .15, z0 - 3), at(a1 + .15, z0 - 2), at(a0 - .15, z0 - 2)], '#d9cfbb');
      [[a0 - .45, a0 - .05], [a1 + .05, a1 + .45]].forEach(([b0, b1]) => { q([at(b0, z0 - 5), at(b1, z0 - 5), at(b1, z1 + 4), at(b0, z1 + 4)], '#e7d7b4'); for (let t = b0 + .12; t < b1; t += .17) q([at(t, z0 - 5), at(t + .04, z0 - 5), at(t + .04, z1 + 4), at(t, z1 + 4)], '#cbb68c'); });
      q([at(a0 - .6, z1 + 4), at(a1 + .6, z1 + 4), at(a1 + .6, z1 + 5), at(a0 - .6, z1 + 5)], '#5e3c22');
    }
    MX.wall({ night, r, q, x, onN, onWl, iso });   // 陸、柒：落地海景窗、茶室的障子、露台的玻璃欄杆、庭園的竹籬
    winN.forEach(c => windowOn(onN, c, c + 2)); winW.forEach(c => { if (!doorW || c + 2 < doorW[0] || c > doorW[1]) windowOn(onWl, c, c + 2); });
    // 窗光（2026-11-27 審稿）：北窗、西窗照同一個太陽，每高 1 格往 (x +1, y +.45) 偏；窗台約 1.18 格高、窗頂約 2.67 格高；
    // 分成四塊，中間留窗框的影子；超出房間的切掉
    if (!night) { x.save(); x.globalAlpha = st.floor === 11 || st.floor === 16 ? .1 : .28; x.beginPath();   // 端午審稿（設計師）：青石板上的窗光像半透明的分身，淡一點
      [iso(0, 0), iso(r.w, 0), iso(r.w, r.h), iso(0, r.h)].forEach((p, k2) => k2 ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip();
      const S0 = 1.18, S1 = 2.67, SM = (S0 + S1) / 2, lightN = (a0, a1, h0, h1) => q([iso(a0 + h0, h0 * .45), iso(a1 + h0, h0 * .45), iso(a1 + h1, h1 * .45), iso(a0 + h1, h1 * .45)], '#ffe9b8');
      const lightW = (a0, a1, h0, h1) => q([iso(h0, a0 + h0 * .45), iso(h0, a1 + h0 * .45), iso(h1, a1 + h1 * .45), iso(h1, a0 + h1 * .45)], '#ffe9b8');
      const four = (f, c) => { const m = c + 1; [[c + .1, m - .04], [m + .04, c + 1.9]].forEach(([a0, a1]) => { f(a0, a1, S0, SM - .04); f(a0, a1, SM + .04, S1); }); };
      winN.forEach(c => four(lightN, c));
      winW.forEach(c => { if (!doorW || c + 2 < doorW[0] || c > doorW[1]) four(lightW, c); });
      x.restore(); }
    // 西牆的門（往左邊那間）
    if (doorW && !MX.door(onWl, doorW, { r, q, x })) { const [a0, a1] = doorW; q([onWl(a0 - .1, 0), onWl(a1 + .1, 0), onWl(a1 + .1, 35), onWl(a0 - .1, 35)], '#5e3c22'); q([onWl(a0, 0), onWl(a1, 0), onWl(a1, 34), onWl(a0, 34)], '#8a5a36');
      q([onWl(a0 + .12, 3), onWl(a1 - .12, 3), onWl(a1 - .12, 16), onWl(a0 + .12, 16)], '#7c5230'); q([onWl(a0 + .12, 19), onWl(a1 - .12, 19), onWl(a1 - .12, 31), onWl(a0 + .12, 31)], '#7c5230');
      const [ka, kb] = onWl(a1 - .22, 17); x.fillStyle = '#d4a83c'; x.fillRect(Math.round(ka), Math.round(kb), 1, 2); }
    // 樓梯（block）：一樓往上、二樓以上是往下的樓梯口（2026-11-27 審稿重畫）；2026-12-04 審稿：跟家具一起排前後再畫（drawBlock 在下面「3. 家具」叫），原本最先畫，樓梯後面的家具、地毯會畫到樓梯上面
    // 2026-12-04 樓梯樣式：畫法搬到 stairDraw（第 0 種原木跟原本一模一樣），整棟用同一款（X.stairOf）
    const STY = opt.stair != null && X.STAIRS && X.STAIRS[opt.stair] ? opt.stair : X.stairOf ? X.stairOf(s) : 0;   // opt.stair：換樓梯時先試穿（還沒買的款，2026-12-04 第一輪審稿）
    const LIFT = opt.lift != null && X.LIFTS && X.LIFTS[opt.lift] ? opt.lift : X.liftOf ? X.liftOf(s, fi) : 0;   // 電梯外觀（opt.lift：換的時候先試穿；每一層各自選，2026-12-08）
    const drawBlock = blk => MX.block(x, iso, blk, { noLadder: true, night, r, R, q, lift: LIFT, koi: opt.koi === 'anim' ? 'off' : opt.koi, emit: f => emit.push(() => f(x)) }) || stairDraw(x, iso, STY, R.fi, blk, { H: WH, ns: nightSafe, night, see: !!opt.see, emit: f => emit.push(() => f(x)), rails: { w: blk[0] > 0, s: blk[1] + blk[3] < r.h, e: blk[0] + blk[2] < r.w }, cut: '#e9dfca' });

    // 2. 掛畫（北牆）
    const hideIds = new Set(opt.group ? opt.group.list.map(t => t.id) : []);   // 整組搬的時候（2026-12-04）：原本那幾件不畫，改畫在新位子的半透明預覽
    const placed = X.placedIn(s, r.id).filter(t => t.id !== opt.hide && !hideIds.has(t.id));
    const picBulbs = [], neonAt = [], neonG = [];   // 掛在牆上會亮的燈泡（彩燈串）：[x, y, 顏色, 地上那一點, 霓虹]，晚上再亮一層；neonAt：霓虹招牌的中心和地上那一點（地上只打一盞小光）
    // west：掛西牆（2026-12-04）。西牆用 onWu（u = −y，往畫面右邊增加），掛畫的內容還是從畫面左邊畫起（字不會反），只是牆往右上斜；影子往左下
    function drawPic(k, p0, alpha, c, west) {
      const f = X.FURN[k], P0 = PIC[k], on = west ? onWu : onN, sl = west ? -1 : 1, at0 = west ? -(p0 + f.w) : p0, a0 = at0 + P0.a0, a1 = at0 + f.w + P0.a1, z0 = P0.z0, z1 = P0.z1; if (alpha != null) x.globalAlpha = alpha;
      const pts = [on(a0, z0), on(a1, z0), on(a1, z1), on(a0, z1)];
      if (FIXPIC[k]) { const [mx, my] = on((a0 + a1) / 2, (z0 + z1) / 2), lit = FIXPIC[k](x, Math.round(mx), Math.round(my), c, !!west); if (alpha == null && Array.isArray(lit) && lit.length && k === 'bf4') lit.forEach(([bx, by, cc]) => picBulbs.push([bx, by, cc])); else if (alpha == null && Array.isArray(lit) && lit.length) { neonG.push(lit); neonAt.push([mx, my, on((a0 + a1) / 2, 0), c === 1 ? 'neon2' : 'neon']); } x.globalAlpha = 1; return pts; }   // 霓虹招牌（2026-12-04 第 5 批）：FIXPIC 回傳亮的那幾顆   // 2026-12-03 七夕審稿：畫面上固定、不跟著牆斜的小圖（喜鵲剪紙）
      const fn0 = picFn(k, a1 - a0, z1 - z0, c), fn = HALO[k] ? (du, dz, gx, nW) => fn0(du, dz, gx, nW) || ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => fn0(du, dz + q, gx + p, nW)) ? '#efe2c8' : null) : fn0;   // 鞭炮、紅包在紅牆上看不見（妹妹）：外面描一圈米白
      const so = .06 * sl;   // 影子偏的方向：北牆往右下、西牆往左下
      if (softPic(k)) paintWall(x, on, a0 + so, a1 + so, z0 - 1, z1 - 1, (du, dz, gx, nW) => fn(du, dz, gx, nW) ? 'rgba(40,28,18,.16)' : null, sl);   // 圓的、透明的（花圈、燈串）：影子照形狀
      else q([on(a0 + so, z0 - 1), on(a1 + so, z0 - 1), on(a1 + so, z1 - 1), on(a0 + so, z1 - 1)], 'rgba(40,28,18,.16)');   // 畫框在牆上的影子（右下一點）
      paintWall(x, on, a0, a1, z0, z1, alpha == null && BULBS[k] ? (du, dz, gx, nW, sx, sy) => { const cc = fn(du, dz, gx, nW); if (cc && BULBS[k].has(cc)) picBulbs.push([sx, sy, cc, on(at0 + (gx / nW) * f.w, 0), k === 'ws2' ? 'moon' : undefined]); return cc; } : fn, sl);   // 'moon'：月見掛軸的月亮（2026-12-14），只在畫上淡淡亮、不往地上打光
      x.globalAlpha = 1; return pts;
    }
    // 掛畫稍微挪一點（2026-12-04 審稿）：兩面牆最靠牆角那一格都掛了，畫框會在牆角碰在一起 → 往外挪約 3～4 顆；西牆門旁邊那一格離門框太近 → 往遠離門的方向挪 2～3 顆
    // 同一面牆的下一格也掛了的話只挪一半（不會碰到隔壁那幅）
    const wallPics = placed.filter(t => X.FURN[t.key].kind === 'pic'), pmid = X.doorMid(r, prevR);
    const picShift = (k, west, p) => { const w = X.FURN[k].w, same = wallPics.filter(t => X.picWest(t) === west), has = q => same.some(t => X.picAt(t) <= q && q < X.picAt(t) + X.FURN[t.key].w);
      let d = 0;
      if (p === 0 && wallPics.some(t => X.picWest(t) !== west && X.picAt(t) === 0)) d += has(w) ? .15 : .3;
      if (west && doorW) { if (p + w === pmid - 1) d -= has(p - 1) ? .1 : .2; if (p === pmid + 1) d += has(p + w) ? .1 : .2; }
      return d; };
    placed.filter(t => X.FURN[t.key].kind === 'pic').forEach(t => { const w = X.picWest(t), p = X.picAt(t); hits.push({ id: t.id, pic: true, pts: [drawPic(t.key, p + picShift(t.key, w, p), null, t.c, w)] }); });
    const g = opt.ghost && opt.ghost.room === r.id ? opt.ghost : null;
    if (g && X.FURN[g.k].kind === 'pic') { const gw = g.x === -1 && g.y >= 0, gp = gw ? g.y : g.x, pts = drawPic(g.k, gp + picShift(g.k, gw, gp), .65, g.c, gw); x.save(); x.strokeStyle = g.bad ? '#b33a2f' : '#ffffff'; x.lineWidth = 1; x.setLineDash([2, 2]); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke(); x.restore(); }

    // 3. 家具
    const lights = [], emit = [];
    MX.lights({ r, iso, lights });   // 衣帽間的吊燈
    picBulbs.filter(p => !p[4]).forEach(([bx, by, cc, fl], n) => { if (n % 3 === 0) lights.push({ at: [bx + .5, by + .5], fl, kind: 'bulb' }); });
    neonAt.forEach(([mx, my, fl, kd]) => lights.push({ at: [mx, my], fl, kind: kd }));
    const blockIts = (r.block || []).map(bk => ({ block: bk, wb: { x0: bk[0], x1: bk[0] + bk[2], y0: bk[1], y1: bk[1] + bk[3], z0: 0, z1: R.fi === 0 ? WH : 21 } }));   // 樓梯當成一件不能點的家具
    (r.block || []).filter(bk => bk[4] === 'pool').forEach(([bx, by, bw, bh]) => { const i0 = bx + bw - 1.4; blockIts.push({ block: [bx, by, bw, bh, 'poolLadder'], wb: { x0: i0, x1: i0 + .46, y0: by + .26, y1: by + .32, z0: -3, z1: 6 } }); });   // 泳池扶梯另外排前後（2026-12-11）
    blockIts.filter(it => !it.block[4]).forEach(it => stairLights(STY, R.fi, it.block, WH).forEach(([i, j, zz, kd]) => lights.push({ at: iso(i, j, zz), fl: iso(Math.min(i + .3, r.w), Math.min(j + .3, r.h), 0), kind: kd, it })));   // 和風紙燈、城堡火把（2026-12-04 樓梯樣式）
    function itemFor(t, isGhost, bad) {
      const f = X.FURN[t.key], rot = (f.kind === 'one' || f.kind === 'rugone') ? 0 : t.rot & 3, tf = xform(rot, t.at[0], t.at[1], f.w, f.h), bd = build(t.key, t.c, night, rot, !f.free || X.wallRots(r, t.key, t.at[0], t.at[1]).includes(rot), t.key === 'ot11' ? X.strJoin(s, r.id, t, new Set([opt.hide, ...hideIds])) : null);
      const [fw, fh] = X.fpOf(t.key, rot), wet = f.float && X.blockAt && X.blockAt(r, t.at[0], t.at[1]), zoff = wet && (wet[4] === 'pool' || wet[4] === 'koi') ? -2.4 : 0;   // 浮在水上的（火鶴泳圈）放在泳池、錦鯉池裡：往下沉到水面
      return { t, f, rot, tf, bd, zoff, wb: { x0: t.at[0], x1: t.at[0] + fw, y0: t.at[1], y1: t.at[1] + fh, z0: 0, z1: 40 }, ghost: isGhost, bad: !!bad, sel: !isGhost && !!(opt.sel && opt.sel.includes(t.id)), rug: X.layerOf(t.key) === 'rug' };
    }
    const koiOut = !!opt.koi, koiFur = koiOut ? placed.filter(t => X.FURN[t.key].koi) : [];   // 錦鯉慢慢游（2026-12-10）：買的錦鯉也不在這裡畫，跟池子附的四條一起在另一層動
    const stIds = opt.staff === 'mask' ? { ids: new Uint16Array(cv.width * cv.height), boxes: [null] } : null; let stSc = null;
    function stMark(fn, box, X0, Y0, bw, bh) {   // 畫一件到暫存畫布，那一件畫到的顆記成它的編號（後畫的蓋掉先畫的）
      if (bw <= 0 || bh <= 0) return; if (!stSc) { stSc = document.createElement('canvas'); stSc.width = cv.width; stSc.height = cv.height; }
      const sg = stSc.getContext('2d'); sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(X0, Y0, bw, bh); sg.imageSmoothingEnabled = false; sg.setTransform(z, 0, 0, z, 0, 0);
      const L0 = x; x = sg; fn(); x = L0; const d = sg.getImageData(X0, Y0, bw, bh).data, id = stIds.boxes.length; stIds.boxes.push(box);
      for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) if (d[(yy * bw + xx) * 4 + 3] > 8) stIds.ids[(Y0 + yy) * cv.width + X0 + xx] = id; }
    const staffOut = !!opt.staff;   // 雇員（2026-12-11）：看房間的時候（'anim'）不跟家具一起畫，另一層走動；'mask' 是算誰擋住誰的那一次
    const items = placed.filter(t => X.FURN[t.key].kind !== 'pic' && !(koiOut && X.FURN[t.key].koi) && !(staffOut && X.FURN[t.key].staff)).map(t => itemFor(t));
    if (g && X.FURN[g.k].kind !== 'pic') items.push(itemFor({ id: '_ghost', key: g.k, c: g.c, rot: g.rot, at: [g.x, g.y] }, true, g.bad));
    if (opt.group) opt.group.list.forEach(t => items.push(itemFor({ id: '_ghost', key: t.key, c: t.c, rot: t.rot, at: t.at }, true, opt.group.bad)));
    // 燈的位置先算好（晚上地上、牆上的光要在家具之前畫，才不會蓋到家具和前面的矮牆；第三輪審稿）
    items.filter(it => !it.ghost).forEach(it => { const P = (u, v, zz) => { const [a, b] = it.tf(u, v); return iso(a, b, zz); };
      it.bd.lights.forEach(l => lights.push({ at: P(l.u, l.v, l.z), fl: P(l.u, l.v, l.flz || 0), kind: l.kind, it }));
      it.bd.parts.forEach(p => { if (p.t !== 'case') return; const b = worldBox(p, it.tf), f = caseFront(it.rot), xm = (b.x0 + b.x1) / 2, ym = (b.y0 + b.y1) / 2, zm = (b.z0 + b.z1) / 2;
        // 燈在正面的中間、地上的光往正面外面一點；背對鏡頭的照在櫃子底下
        const at = f === '+y' ? [xm, b.y1] : f === '+x' ? [b.x1, ym] : [xm, ym], fl = f === '+y' ? [xm, b.y1 + .3] : f === '+x' ? [b.x1 + .3, ym] : [xm, ym];
        lights.push({ at: iso(at[0], at[1], zm), fl: iso(fl[0], fl[1], 0), kind: 'case' }); }); });
    // 影子（地毯以外，先全部畫）
    x.save(); x.fillStyle = 'rgba(40,28,18,.18)';
    items.filter(it => !it.rug && !it.ghost && !(X.FURN[it.t.key] && X.FURN[it.t.key].ceil)).forEach(it => { const rs = shadowRects(it.t.key), s2 = .22;   // 掛天花板的沒有地上的方影子
      const boxes = rs ? rs.map(r2 => { const p0 = it.tf(r2[0], r2[1]), p1 = it.tf(r2[2], r2[3]); return [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1]), 0]; }) : [[it.wb.x0, it.wb.y0, it.wb.x1, it.wb.y1, ['plant1', 'plant2', 'plant3'].includes(it.t.key) ? .3 : .06]];
      boxes.forEach(([x0, y0, x1, y1, sm]) => SH_ROUND[it.t.key] ? shadowEll(x, iso, x0, y0, x1, y1, s2, 'rgba(40,28,18,.18)') : poly(x, [iso(x0 + sm + s2, y0 + sm + s2 * .4), iso(x1 - sm + s2, y0 + sm + s2 * .4), iso(x1 - sm + s2, y1 - sm + s2), iso(x0 + sm + s2, y1 - sm + s2)], 'rgba(40,28,18,.18)')); });
    x.restore();
    // L 形佔地的家具（2026-12-10，L 型沙發）：拆成兩塊方的各自排前後（圍起來那塊擺的茶几才會排在兩塊中間），每塊只畫中心落在自己那塊的零件
    const split = list => list.flatMap(it => { const pc = PIECES[it.t.key]; if (!pc) return [it]; return pc.map((q, n) => { const p0 = it.tf(q[0], q[1]), p1 = it.tf(q[2], q[3]); return Object.assign({}, it, { piece: q, pn: n, wb: { x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), y0: Math.min(p0[1], p1[1]), y1: Math.max(p0[1], p1[1]), z0: 0, z1: 40 } }); }); });
    // 掛天花板的（ceil，2026-12-15）：不跟地上的家具排前後，等地上的都畫完才畫（吊在半空，底下的家具、人不會畫到它上面去）；掛天花板的彼此照前後排
    const isCeil = it => !!(it.t && X.FURN[it.t.key] && X.FURN[it.t.key].ceil);
    const rugs = items.filter(it => it.rug), objs = depthSort(split(items.filter(it => !it.rug && !isCeil(it) && !(it.ghost && it.bad))).concat(blockIts)).concat(depthSort(items.filter(it => isCeil(it) && !(it.ghost && it.bad)))).concat(depthSort(split(items.filter(it => !it.rug && it.ghost && it.bad))));   // 樓梯當成一件不能點的家具一起排；放不下（朱色）的預覽最後畫，放進樓梯裡也看得到
    // 預覽的地上框：綠白、紅
    function footprint(it) { const b = it.wb, pts = [iso(b.x0, b.y0), iso(b.x1, b.y0), iso(b.x1, b.y1), iso(b.x0, b.y1)];
      x.save(); x.globalAlpha = .35; poly(x, pts, it.ghost && it.bad ? '#b33a2f' : '#ffffff'); x.restore();
      x.save(); x.strokeStyle = it.bad ? '#b33a2f' : '#ffffff'; x.lineWidth = 1; x.setLineDash([2, 2]); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke(); x.restore(); }
    let selT = null, selE = null;   // 多選選到的家具：先畫在暫存畫布，外面描一圈亮邊、本身蓋一層淡白（細高的立燈也看得出被選了）
    const drawOne = it => {
      if (it.block) { drawBlock(it.block); return; }
      if (it.sel) {
        if (!selT) { selT = document.createElement('canvas'); selT.width = cv.width; selT.height = cv.height; selE = document.createElement('canvas'); selE.width = cv.width; selE.height = cv.height; }
        const tg = selT.getContext('2d'), eg = selE.getContext('2d'), L0 = x; tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, cv.width, cv.height); tg.imageSmoothingEnabled = false; tg.setTransform(z, 0, 0, z, 0, 0);
        x = tg; const shapes = drawItem(it); x = L0;
        eg.setTransform(1, 0, 0, 1, 0, 0); eg.globalCompositeOperation = 'source-over'; eg.clearRect(0, 0, cv.width, cv.height); eg.drawImage(selT, 0, 0); eg.globalCompositeOperation = 'source-in'; eg.fillStyle = night ? '#ffd2c2' : '#fffaf0'; eg.fillRect(0, 0, cv.width, cv.height); eg.globalCompositeOperation = 'source-over';
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); [[-z, 0], [z, 0], [0, -z], [0, z]].forEach(([u, v]) => x.drawImage(selE, u, v)); x.drawImage(selT, 0, 0); x.globalAlpha = .3; x.drawImage(selE, 0, 0); x.restore();
        hits.push({ id: it.t.id, pts: shapes, rug: it.rug }); return;
      }
      if (it.ghost) { footprint(it); x.globalAlpha = .7; }
      const shapes = drawItem(it);
      x.globalAlpha = 1;
      if (!it.ghost) hits.push({ id: it.t.id, pts: shapes, rug: it.rug });
    };
    rugs.forEach(drawOne);
    // 晚上：房間（地板、牆、地毯）先調暗、提亮一點點（最暗不接近黑），再畫地上、牆上的光；家具和前面的矮牆畫在另一層，自己調暗後再貼上來
    // （第三輪審稿：光暈畫在家具之後，會把矮牆頂、床頭櫃照得比白天還亮、蓋掉立燈底座）
    const LT = { chand: [70, '255,214,150', .2, '255,236,196'], tiny: [10, '255,210,130', .16, '255,225,160'], warm: [42, '255,196,110', .58, '255,230,170'], paper: [54, '255,196,110', .66, '255,230,170'], bulb: [12, '255,205,140', .22, '255,230,170'], screen: [26, '120,160,230', .3, '170,200,245'], case: [22, '255,210,130', .26, '255,225,160'], red: [22, '210,60,50', .42, '240,120,110'], dim: [18, '255,210,130', .2, '255,225,160'], neon: [14, '255,110,170', .2, '255,170,210'], neon2: [14, '110,220,255', .2, '170,230,255'], fire: [40, '255,140,60', .62, '255,190,120'], ember: [26, '255,120,50', .45, '255,170,110'], string: [22, '255,214,150', .3, '255,232,190'], lantern: STAIR_LT.lantern, stone: [26, '255,200,120', .5, '255,232,180'], torch: STAIR_LT.torch };   // dim：夾娃娃機的燈箱（比 case 弱兩成）   // red：神明燈（2026-12-04）
    const glow = (a, b, rad, col, al, flat) => { x.save(); x.translate(a, b); if (flat) x.scale(1, .5); const gr = x.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, `rgba(${col},${al})`); gr.addColorStop(.55, `rgba(${col},${al * .45})`); gr.addColorStop(1, `rgba(${col},0)`); x.fillStyle = gr; x.fillRect(-rad, -rad, rad * 2, rad * 2); x.restore(); };
    const clipTo = pts => { x.beginPath(); pts.forEach((pt, i2) => i2 ? x.lineTo(pt[0], pt[1]) : x.moveTo(pt[0], pt[1])); x.closePath(); x.clip(); };
    const darken = () => { x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5b6189'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgb(20,20,26)'; x.fillRect(0, 0, W, H); x.restore(); };
    const main = x; let lay = null, E = null, OCC = null;
    if (night) {
      darken();
      MX.lit.splice(0).forEach(f => f(x));   // 陸、柒：調暗以後才畫的亮東西（障子、海景窗的月光）
      x.save(); clipTo([iso(0, 0), iso(r.w, 0), iso(r.w, r.h), iso(0, r.h)]); x.globalCompositeOperation = 'lighter';
      lights.forEach(l => { if (l.kind === 'bulb' || l.kind === 'tiny') return; const t = LT[l.kind] || LT.case, [a, b] = l.fl || l.at; glow(a, b, t[0], t[1], t[2], true); }); x.restore();   // 牆上的小燈泡（彩燈串）、桌上的燭台小光（tiny，2026-12-15：原本在桌子底下漏一塊橘光）不照地上
      x.save(); clipTo([iso(0, r.h, 0), iso(0, r.h, WHW), iso(0, 0, WHW), iso(r.w, 0, WHW), iso(r.w, 0, 0), iso(0, 0, 0)]); x.globalCompositeOperation = 'lighter';
      lights.forEach(l => { const t = LT[l.kind] || LT.case, [a, b] = l.at; glow(a, b, t[0] * .6, t[1], t[2] * .55); });
      winN.forEach(c => { const [a, b] = onN(c + 1, 26); glow(a, b, 16, '150,175,230', .14); }); winW.forEach(c => { const [a, b] = onWl(c + 1, 26); glow(a, b, 16, '150,175,230', .14); });
      { const pl = lights.filter(l => l.kind === 'paper'), sj = MX.shoji.splice(0); if (pl.length) [...winN.map(c => onN(c + 1, 24)), ...winW.map(c => onWl(c + 1, 24)), ...sj].forEach(([a, b]) => { const d = Math.min(...pl.map(l => Math.hypot(l.at[0] - a, l.at[1] - b))); if (d < 72) glow(a, b, 24, '255,214,150', .34 * (1 - d / 72) + .06); }); }   // 行燈（柒第一輪審稿）：旁邊的障子淡淡亮一點
      x.restore();
      lay = document.createElement('canvas'); lay.width = cv.width; lay.height = cv.height; x = lay.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(z, 0, 0, z, 0, 0);
      E = document.createElement('canvas'); E.width = cv.width; E.height = cv.height; const ex = E.getContext('2d'); ex.imageSmoothingEnabled = false; ex.setTransform(z, 0, 0, z, 0, 0);
      picBulbs.forEach(([bx, by, cc, , tag]) => { if (tag !== 'moon') return litDot(ex, bx, by, cc); ex.save(); ex.globalCompositeOperation = 'lighter'; ex.fillStyle = 'rgba(255,214,140,.1)'; ex.fillRect(bx - 1, by - 1, 3, 3); ex.restore(); ex.fillStyle = '#f4d898'; ex.fillRect(bx, by, 1, 1); });   /* 月見掛軸的月亮（美術指導第二輪：光偏亮偏白）：只加一圈很淡的暖黃 */ neonG.forEach(g => neonPaint(ex, g));   // 牆上的燈泡（彩燈串）先畫進亮光層，前面的家具擋得到
    }
    // 晚上的亮光層 E（2026-12-04 第 3 批審稿：燈、螢幕的亮光原本最後才整層補畫，燈放在床頭後面也會畫到床前面）：
    // 家具照前後一件一件畫，每件先畫在暫存畫布 S 上，貼到家具層，同時用它的形狀把 E 上它後面的亮光擦掉，再把它自己的亮光（glow、發光的貼面、燈泡）畫進 E；最後 E 貼在調暗的房間上面
    // 零件標 occ（紅眠床裡的小油燈）：同一件家具裡排在它後面畫的零件（頂蓋、側板）也擋它的亮光——那些零件另外再畫一次到 S2，亮光先畫在 G、用 S2 擦掉再加進 E
    if (night) { const ex = E.getContext('2d'), mk = () => { const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d'); g2.imageSmoothingEnabled = false; g2.setTransform(z, 0, 0, z, 0, 0); return [c2, g2]; }, [S, sg] = mk(); let S2 = null, s2g = null, G = null, gg = null;
      objs.forEach(it => { const b = it.wb, pts = []; [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].forEach(([i, j]) => { pts.push(iso(i, j, 0), iso(i, j, 50)); });
        const X0 = Math.max(0, Math.floor((Math.min(...pts.map(p => p[0])) - 24) * z)), Y0 = Math.max(0, Math.floor((Math.min(...pts.map(p => p[1])) - 24) * z)), X1 = Math.min(cv.width, Math.ceil((Math.max(...pts.map(p => p[0])) + 24) * z)), Y1 = Math.min(cv.height, Math.ceil((Math.max(...pts.map(p => p[1])) + 24) * z)), bw = X1 - X0, bh = Y1 - Y0;
        if (bw <= 0 || bh <= 0) return;
        sg.save(); sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(X0, Y0, bw, bh); sg.restore();
        const L0 = x, n1 = emit.length; if (it.bd && it.bd.parts.some(p => p.occ)) { if (!S2) { [S2, s2g] = mk(); [G, gg] = mk(); } [sg, s2g, gg].forEach(g => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(X0, Y0, bw, bh); g.restore(); }); OCC = { g: s2g, emits: [] }; }
        x = sg; drawOne(it); x = L0; const occE = OCC ? OCC.emits : null; OCC = null;
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(S, X0, Y0, bw, bh, X0, Y0, bw, bh); x.restore();
        ex.save(); ex.setTransform(1, 0, 0, 1, 0, 0); ex.globalCompositeOperation = 'destination-out'; ex.drawImage(S, X0, Y0, bw, bh, X0, Y0, bw, bh); ex.restore();
        x = ex; emit.slice(n1).forEach(e => e()); lights.forEach(l => { if (l.it === it && l.kind === 'warm') { x.save(); x.globalCompositeOperation = 'lighter'; glow(l.at[0], l.at[1], 5, LT.warm[3], .55); x.restore(); } }); x = L0; emit.length = n1;
        if (occE && occE.length) { x = gg; occE.forEach(e => e()); x = L0; gg.save(); gg.setTransform(1, 0, 0, 1, 0, 0); gg.globalCompositeOperation = 'destination-out'; gg.drawImage(S2, X0, Y0, bw, bh, X0, Y0, bw, bh); gg.restore(); ex.save(); ex.setTransform(1, 0, 0, 1, 0, 0); ex.globalCompositeOperation = 'lighter'; ex.drawImage(G, X0, Y0, bw, bh, X0, Y0, bw, bh); ex.restore(); } });
    } else if (opt.staff === 'mask') {   // 雇員：每件家具（含樓梯、泳池）各畫在暫存畫布上，記下它蓋住哪幾顆（ids：那一顆最上面是第幾件；boxes：那一件的立體框）
      objs.forEach(it => { const b = it.wb, pts = []; [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].forEach(([i, j]) => { pts.push(iso(i, j, 0), iso(i, j, 50)); });
        const X0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) - 24)), Y0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) - 24)), X1 = Math.min(cv.width, Math.ceil(Math.max(...pts.map(p => p[0])) + 24)), Y1 = Math.min(cv.height, Math.ceil(Math.max(...pts.map(p => p[1])) + 6));
        stMark(() => drawOne(it), isCeil(it) ? 'front' : it.t && X.FURN[it.t.key] && X.FURN[it.t.key].perch ? Object.assign({ perch: it.t.id }, it.wb) : it.wb, X0, Y0, X1 - X0, Y1 - Y0); });   // 高腳椅：記下是哪一張（坐在上面的人不被自己的椅子擋）   // 掛天花板的一定擋在雇員前面（跟吊燈、前面的矮牆一樣）
    } else objs.forEach(drawOne);
    function drawItem(it) {
      const ISO0 = ISO_R, { tf, bd, rot, t } = it, zo = it.zoff || 0, iso = zo ? (i, j, zz = 0) => ISO0(i, j, zz + zo) : ISO0, P = (u, v, zz) => { const [a, b] = tf(u, v); return iso(a, b, zz); }, shapes = [];
      const vis = face => { const n = NORMAL[face][rot]; return n === '+x' || n === '+y'; };
      const inPc = p => { if (!it.piece) return true; const cu = (p.u0 + p.u1) / 2, cv = (p.v0 + p.v1) / 2, pc = PIECES[t.key], k2 = pc.findIndex(q => cu >= q[0] && cu < q[2] && cv >= q[1] && cv < q[3]); return (k2 < 0 ? 0 : k2) === it.pn; };
      const list = bd.parts.filter(inPc).map(p => Object.assign({ wb: worldBox(p, tf) }, p));
      let occG = null; const part = p => {
        const b = p.wb;
        if (p.t === 'box') shapes.push(...drawBox(x, iso, p, b, P, face => { const n = NORMAL[face][rot]; return n === '+x' || n === '+y' ? n : null; }, night ? (pts, g) => emit.push(() => { x.save(); x.globalCompositeOperation = 'lighter'; if (typeof g === 'string' && g.slice(0, 2) === 'c:') { x.globalAlpha = .42; poly(x, pts, g.slice(2)); x.restore(); return; } x.globalAlpha = g === 'pearl' ? .5 : g === 'warm' ? .62 : g === 'gold' ? .34 : g === 'gold2' ? .16 : g === 'soft' ? .14 : g === 'soft2' ? .26 : .32; poly(x, pts, g === 'pearl' ? '#f0f4ff' : g === 'warm' ? '#ffc56a' : g === 'gold' || g === 'gold2' ? '#ffcf6a' : g === 'soft' ? '#ffcf9a' : g === 'soft2' ? '#ffe2b8' : '#6f8fc8'); x.restore(); }) : null));   // gold：金箔屏風的金底晚上反光（2026-12-07）   // warm：和紙燈的紙面（2026-12-03），其他是螢幕的冷光
        else if (p.t === 'fn') { const [a, c] = P(p.u, p.v, p.z); p.draw(x, Math.round(a), Math.round(c), night, (u, v, zz) => P(u, v, zz)); if (night && p.glow) emit.push(() => p.glow(x)); shapes.push(p.hit ? p.hit(P) : [[a - 8, c - (p.z1 - p.z0) - 4], [a + 8, c - (p.z1 - p.z0) - 4], [a + 8, c + 3], [a - 8, c + 3]]); }
        else if (p.t === 'disc') shapes.push(discDraw(x, P, p));
        else if (p.t === 'rack') {   // 開放式衣桿（2026-12-09）：放進去的衣服一件件掛在桿子上（衣架、一塊衣服的顏色；上衣短、外套和連身長）
          const list2 = t.id === '_ghost' ? [] : X.wrStacks(s, t.id), cols = [];
          list2.forEach(st => { const cl = X.CLOTH[st.key]; if (!cl) return; const cc = (cl.colors[st.c] || cl.colors[0]).sw || '#b07f50', len = cl.cat === '外套' || /連身/.test(cl.cat) ? 13 : cl.cat === '下身' ? 10 : 8; for (let q2 = 0; q2 < Math.min(st.qty || 1, 3); q2++) cols.push([cc, len]); });
          const n = Math.min(cols.length, p.n);
          for (let i = 0; i < n; i++) { const u = p.u0 + (i + .5) * (p.u1 - p.u0) / Math.max(n, 7), [a, c] = P(u, p.v, p.zr), A = Math.round(a), Cc = Math.round(c), [cc, len] = cols[i];
            x.fillStyle = '#5a5f63'; x.fillRect(A, Cc, 1, 1); x.fillRect(A - 2, Cc + 1, 5, 1); x.fillStyle = cc; x.fillRect(A - 2, Cc + 2, 5, len); x.fillStyle = sh(cc, -.22); x.fillRect(A + 2, Cc + 2, 1, len); x.fillStyle = sh(cc, .15); x.fillRect(A - 2, Cc + 2, 1, len - 1); }
        }
        else if (p.t === 'case') {   // 展示櫃：藏品擺在層板上，外面一層玻璃
          const hold = X.HOLD[t.key], list2 = t.id === '_ghost' ? [] : X.caseItems(s, t.id), per = Math.ceil(hold.n / p.rows);
          list2.forEach(itm => { const row = Math.floor(itm.at / per), col = itm.at % per, u = p.u0 + (col + .5) * (p.u1 - p.u0) / per, v = (p.v0 + p.v1) / 2, zz = p.z0 + 1 + row * (p.hh - 4) / p.rows;
            const [a, c] = P(u, v, zz), cdat = X.COLL[itm.key];
            if (cdat.r !== 'n') { x.fillStyle = X.RARE[cdat.r][1]; x.fillRect(Math.round(a) - 3, Math.round(c), 7, 1); }
            if (COLL) { const mi = collMini(itm.key, cdat.d); if (mi) x.drawImage(mi, Math.round(a) - (mi.width >> 1), Math.round(c) - mi.height); } });   // 硬邊小圖（2026-11-30 藏品審稿：原本平滑縮小、糊成一團）
          const fr = caseFront(rot), vf = fr === '+y' || fr === '+x' ? fr : null;
          caseGlass(x, iso, b, vf);
          if (night && vf) emit.push(() => { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .22; const F = caseFace(iso, b, vf); q([F(0, b.z0), F(1, b.z0), F(1, b.z1), F(0, b.z1)], '#ffd98a'); x.restore(); });   // 正面的玻璃發光（背對鏡頭就不畫，看不到正面）
        }
      };
      const slp = SLEEPERS && SLEEPERS[t.id];   // 捌：客房床上睡著的朋友（opt.sleepers { 床的代號: 角色或 'none' }，網頁照規則 sleepersOf 給）
      backLast(orderParts(list), rot).forEach(p => { const n0 = emit.length; part(p);
        if (occG) { const L0 = x, n1 = emit.length, s1 = shapes.length; x = occG; part(p); x = L0; emit.length = n1; shapes.length = s1; }
        if (p.occ && OCC) { occG = OCC.g; OCC.emits.push(...emit.splice(n0)); } });
      if (slp && (!it.piece || it.pn === 0)) sleeper(x, P, t.key, X.FURN[t.key], slp);
      return shapes;
    }

    // 4. 前面兩道矮牆（剖開的牆）；有門的地方留空（晚上再用同樣的形狀把亮光層 E 擦掉一次，牆擋得住後面的燈）
    const frontWalls = () => {
    // 2026-12-04 審稿（疊椅擺在左下牆角，底部蓋到牆）：西牆南端、北牆東端那一截牆的切面在家具前面，家具畫完再補一次
    q([iso(0, r.h, 0), iso(0, r.h + WT, 0), iso(0, r.h + WT, WHW), iso(0, r.h, WHW)], KC('#d9cdb3')); q([iso(r.w, 0, 0), iso(r.w + WT, 0, 0), iso(r.w + WT, 0, WHW), iso(r.w, 0, WHW)], KC('#cfc2a6'));
    const lowWall = (x0, y0, x1, y1, hz, c1, c2) => { q([iso(x0, y1, 0), iso(x1, y1, 0), iso(x1, y1, hz), iso(x0, y1, hz)], c1); q([iso(x1, y0, 0), iso(x1, y1, 0), iso(x1, y1, hz), iso(x1, y0, hz)], c2); q([iso(x0, y0, hz), iso(x1, y0, hz), iso(x1, y1, hz), iso(x0, y1, hz)], KC('#e9dfca')); };
    const segs = (len, gap) => gap ? [[0, gap[0]], [gap[1], len]] : [[0, len]];
    const FN = !!r.moss;   // 庭園前面兩邊是矮竹籬（不是白色矮牆）
    segs(r.w, doorS).forEach(([a, b]) => { lowWall(a - (a === 0 ? WT : 0), r.h, b, r.h + WT, FN ? 1.5 : 5, KC('#cbbd9f'), KC('#bfb08f')); if (FN) MX.fence({ q, iso, x }, a, r.h + WT / 2, b, r.h + WT / 2); });
    segs(r.h, doorE).forEach(([a, b]) => { lowWall(r.w, a - (a === 0 ? WT : 0), r.w + WT, b + (b === r.h ? WT : 0), FN ? 1.5 : 5, KC('#cbbd9f'), KC('#bfb08f')); if (FN) MX.fence({ q, iso, x }, r.w + WT / 2, a, r.w + WT / 2, b); });
    if (doorE) q([iso(r.w, doorE[0]), iso(r.w + WT, doorE[0]), iso(r.w + WT, doorE[1]), iso(r.w, doorE[1])], r.moss ? '#8b8377' : r.open ? '#d9cdb3' : '#b5875a');   // 2026-12-08：東牆門口那一段只切牆，地板邊照常畫完（以前露出後面的底色）
    // 大門（2026-11-27 審稿：原本腳踏墊掛在底座側面像一塊污漬）：門檻木條、門外一塊小台階，上面一塊棕色椰纖墊
    if (doorS) { const [a0, a1] = doorS, j0 = r.h + WT, j1 = j0 + .8;
      q([iso(a0, r.h), iso(a1, r.h), iso(a1, j0), iso(a0, j0)], '#b5875a');
      q([iso(a0 - .2, j1, 0), iso(a1 + .2, j1, 0), iso(a1 + .2, j1, -SLAB), iso(a0 - .2, j1, -SLAB)], '#6e5338');
      q([iso(a1 + .2, j0, 0), iso(a1 + .2, j1, 0), iso(a1 + .2, j1, -SLAB), iso(a1 + .2, j0, -SLAB)], '#5a432c');
      q([iso(a0 - .2, j0, 0), iso(a1 + .2, j0, 0), iso(a1 + .2, j1, 0), iso(a0 - .2, j1, 0)], '#8a6a48');
      q([iso(a0, j0 + .08, 0), iso(a1, j0 + .08, 0), iso(a1, j1 - .1, 0), iso(a0, j1 - .1, 0)], '#a07a4a');
      for (let t = j0 + .2; t < j1 - .15; t += .14) q([iso(a0 + .04, t, 0), iso(a1 - .04, t, 0), iso(a1 - .04, t + .04, 0), iso(a0 + .04, t + .04, 0)], '#8a6538');
      q([iso(a0, j1 - .14, 0), iso(a1, j1 - .14, 0), iso(a1, j1 - .1, 0), iso(a0, j1 - .1, 0)], '#c49a64'); }
    };
    if (opt.staff === 'mask') stMark(() => { MX.top({ r, iso, x, night, E: null }); frontWalls(); }, 'front', 0, 0, cv.width, cv.height);   // 前面的矮牆、吊燈：一定擋在雇員前面
    else {
    MX.top({ r, iso, x, night, E: night && E ? E.getContext('2d') : null });   // 衣帽間的吊燈（掛在家具上面）
    frontWalls(); if (night) { const L0 = x; x = E.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-out'; frontWalls(); x.restore(); x = L0; }
    }

    // 5. 夜晚：家具那一層調暗（只調有畫的地方）後貼回去，最後燈泡一小團亮、展示櫃的玻璃發光
    if (night) {
      const mk = document.createElement('canvas'); mk.width = lay.width; mk.height = lay.height; mk.getContext('2d').drawImage(lay, 0, 0);
      darken(); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(mk, 0, 0); x.restore();
      // 調暗之後再過一次最暗下限（第四輪：黑色電腦桌晚上掉到下限以下）：亮度不到 52 的，三個色版一起往上補到 52，色調不變
      { const im = x.getImageData(0, 0, lay.width, lay.height), d = im.data; for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const L = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; if (L < LUM_MIN) { const add = LUM_MIN - L; d[i] += add; d[i + 1] += add; d[i + 2] += add; } } x.putImageData(im, 0, 0); }
      x = main; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(lay, 0, 0); x.restore();
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(E, 0, 0); x.restore();   // 亮光層（燈泡、螢幕、發光的燈身；已經被前面的家具和矮牆擋掉）
    }
    // 多選（2026-12-04）：選到的家具在地上描一圈朱色框、蓋一層淡白（畫在最上面，被家具擋住也看得到）
    if (opt.sel && opt.sel.length) placed.filter(t => opt.sel.includes(t.id) && X.FURN[t.key].kind !== 'pic').forEach(t => { const f = X.FURN[t.key], [fw, fh] = X.fpOf(t.key, (f.kind === 'one' || f.kind === 'rugone') ? 0 : t.rot & 3), [x0, y0] = t.at;
      const pts = [iso(x0 + .04, y0 + .04), iso(x0 + fw - .04, y0 + .04), iso(x0 + fw - .04, y0 + fh - .04), iso(x0 + .04, y0 + fh - .04)];
      x.save(); x.globalAlpha = .28; poly(x, pts, '#ffffff'); x.restore();
      const path = () => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); };
      x.save(); x.lineWidth = 3; x.strokeStyle = '#fffaf0'; path(); x.stroke(); x.lineWidth = 1.2; x.strokeStyle = night ? '#ff8a7a' : '#b33a2f'; path(); x.stroke(); x.restore(); });   // 白的粗邊＋朱色細線：紅地毯上也看得到
    x.setTransform(1, 0, 0, 1, 0, 0);

    // 點選：哪一格（地板；北牆那條給掛畫 y = −1；west 給了的話西牆那條是 x = −1，2026-12-04）、點到哪一件
    const pick = (px, py, west) => {
      const a = (px - OX) / TW, b = (py - OY) / TH, i = (a + b) / 2, j = (b - a) / 2;
      if (i >= 0 && j >= 0 && i < r.w && j < r.h) return { r, x: Math.floor(i), y: Math.floor(j) };
      if (px > OX) { const al = (px - OX) / TW, zz = OY + al * TH - py; if (al >= 0 && al < r.w && zz > 0 && zz < WH) return { r, x: Math.floor(al), y: -1 }; }
      else if (west) { const al = (OX - px) / TW, zz = OY + al * TH - py; if (al >= 0 && al < r.h && zz > 0 && zz < WH) return { r, x: -1, y: Math.floor(al) }; }
      if (i >= -1 && j >= -1 && i < r.w + 1 && j < r.h + 1) return { r, x: Math.max(0, Math.min(r.w - 1, Math.floor(i))), y: Math.max(0, Math.min(r.h - 1, Math.floor(j))) };
      return null;
    };
    const hit = (px, py) => { for (let k2 = hits.length - 1; k2 >= 0; k2--) { const h = hits[k2]; if (h.rug) continue; if (h.pts.some(ps => inPoly(ps, px, py))) return h.id; }
      for (let k2 = hits.length - 1; k2 >= 0; k2--) { const h = hits[k2]; if (h.rug && h.pts.some(ps => inPoly(ps, px, py))) return h.id; } return null; };
    // 掛畫被前面的家具擋住多少（0～1）：在畫的範圍裡撒點，看有幾成點得到家具（2026-12-04 審稿：掛在衣櫃後面要提醒）
    const cover = id => { const h = hits.find(q => q.id === id && q.pic); if (!h) return 0; const ps = h.pts[0], xs = ps.map(q => q[0]), ys = ps.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      let n = 0, c = 0; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const px = x0 + (a + .5) / 8 * (x1 - x0), py = y0 + (b + .5) / 8 * (y1 - y0); if (!inPoly(ps, px, py)) continue; n++; if (hits.some(q => !q.pic && !q.rug && q.pts.some(pp => inPoly(pp, px, py)))) c++; }
      return n ? c / n : 0; };
    const cell = (px, py) => { const a = (px - OX) / TW, b = (py - OY) / TH; return { i: (a + b) / 2, j: (b - a) / 2 }; };   // 地板上的座標（格，小數、不夾在房間裡）：整組拖的時候用
    let koiAnim = null; const kb = opt.koi === 'anim' && (r.block || []).find(b => b[4] === 'koi');
    if (kb) {   // 錦鯉慢慢游（2026-12-10 使用者）：同一間用一倍、白天、水塗洋紅色再畫一次，洋紅色留下來的那幾顆就是看得到的水（橋、燈籠、前面的家具擋住的不算）；魚只畫在那幾顆上
      const [bx, by, bw, bh] = kb, cs = [iso(bx, by, 0), iso(bx + bw, by, 0), iso(bx, by + bh, 0), iso(bx + bw, by + bh, 0)], X0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0]))) - 4), Y0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1]))) - 8),
        X1 = Math.min(W, Math.ceil(Math.max(...cs.map(c => c[0]))) + 4), Y1 = Math.min(H, Math.ceil(Math.max(...cs.map(c => c[1]))) + 6), w = X1 - X0, h = Y1 - Y0;
      const mk = document.createElement('canvas'); render(s, fi, rid, { canvas: mk, z: 1, night: false, koi: 'mask', hide: opt.hide, stair: opt.stair, lift: opt.lift });
      const d = mk.getContext('2d').getImageData(X0, Y0, w, h), m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d'), md = mx.createImageData(w, h);
      for (let k = 0; k < d.data.length; k += 4) if (d.data[k] === 255 && d.data[k + 1] === 0 && d.data[k + 2] === 255) md.data[k + 3] = 255;
      mx.putImageData(md, 0, 0); const ma = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) ma[k] = md.data[k * 4 + 3] ? 1 : 0;
      const base = document.createElement('canvas'); base.width = w * z; base.height = h * z; base.getContext('2d').drawImage(cv, X0 * z, Y0 * z, w * z, h * z, 0, 0, w * z, h * z);
      const F = document.createElement('canvas'); F.width = w; F.height = h;
      const CI = bx + bw / 2, fish = KOI_HOUSE.map(([di, dj, t], n) => ({ t, ci: bx + di, cj: by + dj, r: .3, w: (n % 2 ? -1 : 1) * (.42 + n * .05), ph: n * 1.7 }));
      koiFur.forEach((t, n) => { let ci = Math.max(bx + .9, Math.min(bx + bw - .9, t.at[0] + .5)), cj = Math.max(by + 1.1, Math.min(by + bh - 1.1, t.at[1] + .5)); if (Math.abs(ci - CI) < .75) ci = CI + (ci < CI ? -.75 : .75);
        fish.push({ t: { koi1: 'k', koi2: 's', koi3: 'g' }[t.key], ci, cj, r: .28, w: (n % 2 ? 1 : -1) * (.38 + (n % 4) * .06), ph: n * 2.3 + 1 }); });
      koiAnim = { X0, Y0, w, h, z, mask: m, ma, base, F, fish, iso, night };
      koiFur.forEach(t => { const [a, c] = iso(t.at[0] + .5, t.at[1] + .5, -.5); hits.push({ id: t.id, pts: [[[a - 8, c - 5], [a + 8, c - 5], [a + 8, c + 4], [a - 8, c + 4]]] }); });   // 點得到（看名字）
    }
    // 魚缸的魚游（2026-12-15）：跟錦鯉同一招——一倍、白天、'mask' 再畫一次，洋紅色那幾顆是看得到的水，魚只畫在那幾顆上；有錦鯉池的話兩個一起放進 koiAnim（multi）
    const tankTs = opt.koi === 'anim' ? placed.filter(t => TANKS[t.key]) : [];
    if (tankTs.length) {
      const mk = document.createElement('canvas'); render(s, fi, rid, { canvas: mk, z: 1, night: false, koi: 'mask', staff: opt.staff ? 'mask' : undefined, hide: opt.hide, stair: opt.stair, lift: opt.lift }); const mg = mk.getContext('2d');
      const ta = tankTs.map((t, n0) => { const it = itemFor(t), P = (u, v, zz) => { const [a, b] = it.tf(u, v); return iso(a, b, zz); }, f = X.FURN[t.key], cs = [P(0, 0, 8), P(f.w, 0, 8), P(0, f.h, 8), P(f.w, f.h, 8), P(0, 0, 26), P(f.w, f.h, 26), P(f.w, 0, 26), P(0, f.h, 26)];
        const X0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0]))) - 2), Y0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1]))) - 2), X1 = Math.min(W, Math.ceil(Math.max(...cs.map(c => c[0]))) + 2), Y1 = Math.min(H, Math.ceil(Math.max(...cs.map(c => c[1]))) + 2), w = X1 - X0, h = Y1 - Y0;
        if (w <= 0 || h <= 0) return null;
        const d = mg.getImageData(X0, Y0, w, h), m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d'), md = mx.createImageData(w, h);
        for (let k = 0; k < d.data.length; k += 4) if (d.data[k] === 255 && d.data[k + 1] === 0 && d.data[k + 2] === 255) md.data[k + 3] = 255; mx.putImageData(md, 0, 0);
        const base = document.createElement('canvas'); base.width = w * z; base.height = h * z; base.getContext('2d').drawImage(cv, X0 * z, Y0 * z, w * z, h * z, 0, 0, w * z, h * z);
        const F = document.createElement('canvas'); F.width = w; F.height = h;
        return { tank: true, X0, Y0, w, h, z, mask: m, base, F, P, night, fish: tankFish(f.w, n0) }; }).filter(Boolean);
      if (ta.length) koiAnim = koiAnim ? { multi: [koiAnim].concat(ta) } : ta.length === 1 ? ta[0] : { multi: ta };
    }
    // 櫻花花瓣一直飄（第三批，2026-12-15）：同一招，'mask' 那一次青色那幾顆是花瓣會飄、沒被前面家具擋住的地方
    const petTs = opt.koi === 'anim' ? placed.filter(t => PETALS[t.key]) : [];
    if (petTs.length) {
      const mk = document.createElement('canvas'); render(s, fi, rid, { canvas: mk, z: 1, night: false, koi: 'mask', staff: opt.staff ? 'mask' : undefined, hide: opt.hide, stair: opt.stair, lift: opt.lift }); const mg = mk.getContext('2d');
      const pa = petTs.map((t, n0) => { const it = itemFor(t), P = (u, v, zz) => { const [a, b] = it.tf(u, v); return iso(a, b, zz); }, f = X.FURN[t.key], cs = [0, f.w].flatMap(u => [0, f.h].flatMap(v => [P(u, v, 0), P(u, v, 30)]));
        const X0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[0]))) - 2), Y0 = Math.max(0, Math.floor(Math.min(...cs.map(c => c[1]))) - 2), X1 = Math.min(W, Math.ceil(Math.max(...cs.map(c => c[0]))) + 2), Y1 = Math.min(H, Math.ceil(Math.max(...cs.map(c => c[1]))) + 2), w = X1 - X0, h = Y1 - Y0;
        if (w <= 0 || h <= 0) return null;
        const d = mg.getImageData(X0, Y0, w, h), m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d'), md = mx.createImageData(w, h);
        for (let k = 0; k < d.data.length; k += 4) if (d.data[k] === 0 && d.data[k + 1] === 255 && d.data[k + 2] === 255) md.data[k + 3] = 255; mx.putImageData(md, 0, 0);
        const base = document.createElement('canvas'); base.width = w * z; base.height = h * z; base.getContext('2d').drawImage(cv, X0 * z, Y0 * z, w * z, h * z, 0, 0, w * z, h * z);
        const F = document.createElement('canvas'); F.width = w; F.height = h; const pk = t.c === 1 ? ['#f6eef0', '#ffffff', '#e8d4dc'] : ['#f4b8c8', '#fbd8e2', '#e08aa4'];
        return { petal: true, X0, Y0, w, h, z, mask: m, base, F, P, night, cols: pk, seed: n0 * 7 + 1 }; }).filter(Boolean);
      if (pa.length) { const all = (koiAnim ? (koiAnim.multi || [koiAnim]) : []).concat(pa); koiAnim = all.length === 1 ? all[0] : { multi: all }; }
    }
    // 金招財貓招手（2026-12-17）：跟櫻花同一招，'mask' 那一次綠色那幾顆是手揮得到、沒被前面家具擋住的地方
    const catTs = opt.koi === 'anim' ? placed.filter(t => CATS[t.key]) : [];
    if (catTs.length) {
      const mk = document.createElement('canvas'); render(s, fi, rid, { canvas: mk, z: 1, night: false, koi: 'mask', staff: opt.staff ? 'mask' : undefined, hide: opt.hide, stair: opt.stair, lift: opt.lift }); const mg = mk.getContext('2d');
      const ca = catTs.map((t, n0) => { const it = itemFor(t), P = (u, v, zz) => { const [a, b] = it.tf(u, v); return iso(a, b, zz); }, an = P(.5, .5, 3.6).map(Math.round), X0 = Math.max(0, an[0] - 13), Y0 = Math.max(0, an[1] - 26), w = Math.min(W, an[0] + 2) - X0, h = Math.min(H, an[1] - 6) - Y0;
        if (w <= 0 || h <= 0) return null;
        const d = mg.getImageData(X0, Y0, w, h), m = document.createElement('canvas'); m.width = w; m.height = h; const mx = m.getContext('2d'), md = mx.createImageData(w, h);
        for (let k = 0; k < d.data.length; k += 4) if (d.data[k] === 0 && d.data[k + 1] === 255 && d.data[k + 2] === 0) md.data[k + 3] = 255; mx.putImageData(md, 0, 0);
        const base = document.createElement('canvas'); base.width = w * z; base.height = h * z; base.getContext('2d').drawImage(cv, X0 * z, Y0 * z, w * z, h * z, 0, 0, w * z, h * z);
        const F = document.createElement('canvas'); F.width = w; F.height = h;
        return { paw: true, X0, Y0, w, h, z, mask: m, base, F, an, night, seed: n0 }; }).filter(Boolean);
      if (ca.length) { const all = (koiAnim ? (koiAnim.multi || [koiAnim]) : []).concat(ca); koiAnim = all.length === 1 ? all[0] : { multi: all }; }
    }
    // 雇員走動（2026-12-11）：同一間再用一倍、白天、'mask' 畫一次，記下每一顆最上面是哪一件家具；走動的時候，那件家具在雇員前面就不畫那一顆
    let staffAnim = null; const stList = opt.staff === 'anim' && root.XiaodaoStaff ? placed.filter(t => X.FURN[t.key].staff) : [];
    if (stList.length) {
      const mk = document.createElement('canvas'), mr = render(s, fi, rid, { canvas: mk, z: 1, night: false, staff: 'mask', koi: 'mask', hide: opt.hide, stair: opt.stair, lift: opt.lift });
      const grid = root.XiaodaoStaff.walkGrid(s, r, fi), group = new Map();   // 哪些格子能走（平面圖同一套）、誰站在哪一格（不疊在一起）
      const base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; base.getContext('2d').drawImage(cv, 0, 0);
      const F = document.createElement('canvas'); F.width = W; F.height = H; const fx = F.getContext('2d'), img = fx.createImageData(W, H);
      staffAnim = { z, W, H, ids: mr.staffIds.ids, boxes: mr.staffIds.boxes, base, F, fx, img, buf: new Uint32Array(img.data.buffer), iso, night, prev: [], last: null, shown: [],
        walkers: stList.map(t => root.XiaodaoStaff.walker(t, grid, { night, group, keep: opt.staffKeep })) };   /* staffKeep：重畫時接著上一次的位置（2026-12-17） */
      staffAnim.frame = (ctx, t, mid) => staffFrame(staffAnim, ctx, t, mid); staffAnim.hit = (px, py) => staffHit(staffAnim, px, py);
    }
    return { canvas: cv, layout: { W, H, n: R.fl.n, name: r.name, rooms: [r] }, z, pick, hit, cell, cover, koiAnim, staffAnim, staffIds: stIds };
  }
  // 錦鯉一格（動畫迴圈呼叫）：池子那一塊先貼回沒有魚的原圖，魚畫在小畫布、只留看得到的水那幾顆，再放大貼上；t 是秒
  const nightC = c => { const a = hex(c); return toHex([a[0] * .357 + 20, a[1] * .38 + 20, a[2] * .537 + 26]); };   // 晚上家具層的調暗（乘 #5b6189 再加 20,20,26）
  // ===== 魚缸（pet4，2026-12-15）：魚借「魚缸・養」（assets/yugang-draw.js 的孔雀魚）的配色，畫成像素小魚 =====
  const TANKS = { pet4: 1 };
  // 一直飄的花瓣（第三批，2026-12-15）：跟魚缸同一招——'mask' 那一次把花瓣會飄的範圍塗青色，動畫只畫在青色那幾顆上（前面的家具擋得住）；畫面外、分頁看不到就不畫（動畫迴圈本來就這樣）
  const PETALS = { plant10: 1 };
  const CATS = { bf5: 1 };   // 金招財貓（2026-12-17）：舉起來的手一直招，同一招（'mask' 那一次塗綠色）
  const cvxHull = pts => { const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    p.forEach(q => { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }); p.slice().reverse().forEach(q => { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); });
    return lo.slice(0, -1).concat(up.slice(0, -1)); };
  function pawFrame(A, ctx, t) {   // 金招財貓的手：一秒招一下多（往前彎、再舉直；第二輪審稿：最高最低差三、四顆），晚上跟家具層一樣調暗
    const { X0, Y0, w, h, z, F } = A, fx = F.getContext('2d'); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h);
    const ang = Math.max(0, Math.sin(t * 5.2 + A.seed)) * 1.35, m = new Map(); catPaw((i, j, cc) => m.set(i + ',' + j, cc), ang);
    m.forEach((cc, key) => { const [i, j] = key.split(',').map(Number); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q]) => { if (!m.has((i + p) + ',' + (j + q))) { fx.fillStyle = A.night ? nightC('#5e3c10') : '#5e3c10'; fx.fillRect(A.an[0] + i + p - X0, A.an[1] + j + q - Y0, 1, 1); } }); });
    m.forEach((cc, key) => { const [i, j] = key.split(',').map(Number); fx.fillStyle = A.night ? nightC(cc) : cc; fx.fillRect(A.an[0] + i - X0, A.an[1] + j - Y0, 1, 1); });
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(A.mask, 0, 0); fx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(A.base, X0 * z, Y0 * z); ctx.drawImage(F, 0, 0, w, h, X0 * z, Y0 * z, w * z, h * z); ctx.restore();
  }
  function petalFrame(A, ctx, t) {   // 七片花瓣從樹冠底下（高 22）飄到地上，左右晃、慢慢往右前漂；每片 5～9 秒一輪，快落地就換下一輪；翻面的時候一顆變兩顆
    const { X0, Y0, w, h, z, F } = A, fx = F.getContext('2d'); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { const T = 5 + hash(i, A.seed + 3) * 4, ph = (t / T + hash(i, A.seed + 9)) % 1; if (ph > .96) continue;
      const u = .35 + hash(i, A.seed + 5) * 1.3 + Math.sin(t * 1.1 + i * 2.1) * .12 + ph * .15, v = .35 + hash(i, A.seed + 7) * 1.3 + Math.cos(t * .9 + i) * .08 + ph * .1, p = A.P(u, v, 22 - ph * 22).map(Math.round), col = A.cols[i % 2 ? 0 : 2];
      const turn = Math.floor(t * 2.2 + i * 1.7) % 3 === 0, flat = i % 3 !== 2;   // 第三版（審稿）：大部分花瓣是 2×1 橫條，飄的時候偶爾轉成 1×2（像在翻）；其餘一顆
      fx.fillStyle = A.night ? sh(nightC(col), .3) : col; fx.fillRect(p[0] - X0, p[1] - Y0, flat ? (turn ? 1 : 2) : 1, flat && turn ? 2 : 1); }
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(A.mask, 0, 0); fx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(A.base, X0 * z, Y0 * z); ctx.drawImage(F, 0, 0, w, h, X0 * z, Y0 * z, w * z, h * z); ctx.restore();
  }
  // 孔雀魚：蜜桃色身體、尾巴蜜桃→薰衣草→天空藍；金魚：橘紅身體、白尾巴；7 × 3，朝右
  // 第二版（美術指導：魚太小看不出來）：大一點、尾巴兩顆寬；孔雀魚尾巴亮藍、亮黃、粉紅三種，金魚橘紅身體、白鰭
  const FISH_P = ['tt.bbb..', 'TTbbbbbe', 'tt.BBB..'], FISH_PX = { gb: FISH_P, gy: FISH_P, gp: FISH_P, o: ['tt.fbb..', 'TTbbbbbe', 'tt.BBf..'] }, FISH_C = {
    gb: { t: '#4aa8f0', T: '#2f86d8', b: '#ffe2c8', B: '#ffb594', e: '#3d3030' }, gy: { t: '#f2d24c', T: '#e0b030', b: '#ffe2c8', B: '#ffb594', e: '#3d3030' }, gp: { t: '#f08ab4', T: '#d86a9a', b: '#ffe2c8', B: '#ffb594', e: '#3d3030' },
    o: { t: '#fff4e8', T: '#f2e0d0', f: '#fff4e8', b: '#f0702a', B: '#c84a20', e: '#3d3030' } };
  const tankFish = (W, seed) => ['gb', 'o', 'gy', 'gp'].map((k, i) => ({ k, v: .4 + ((i * 7 + seed) % 3) * .08, z: 12.4 + ((i * 5 + seed) % 4) * 1.4, w: .32 + i * .09, ph: i * 1.9 + seed, a0: .3, a1: W - .3 }));
  const fishAt = (f, t) => { const th = t * f.w + f.ph; return [f.a0 + (f.a1 - f.a0) * (.5 + .5 * Math.sin(th)), Math.cos(th) > 0]; };
  function drawFish(put, P, f, t, dim) { const [u, plus] = fishAt(f, t), [a, b] = P(u, f.v, f.z), right = (P(u + .1, f.v, f.z)[0] > a) === plus, C2 = FISH_C[f.k];
    FISH_PX[f.k].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const dx = right ? i - 4 : 4 - i; put(Math.round(a) + dx, Math.round(b) + j - 1, dim ? sh(C2[ch], -.12) : C2[ch]); })); }
  // 缸子本身：後面兩面水（深一點）、底砂、兩叢水草和一顆石頭、（平常）魚、前面兩面水（半透明）和水面、玻璃邊；mask 那一次只把看得到的水塗洋紅
  function tankDraw(x, P, a0, b0, a1, b1, z0, z1, zw, night, fish) {
    const q = (pts, col) => poly(x, pts.map(p => P(...p)), col), um = (a0 + a1) / 2, vm = (b0 + b1) / 2, zm = (z0 + zw) / 2;
    const frontV = P(um, b1, zm)[1] > P(um, b0, zm)[1] ? b1 : b0, backV = frontV === b1 ? b0 : b1, frontU = P(a1, vm, zm)[1] > P(a0, vm, zm)[1] ? a1 : a0, backU = frontU === a1 ? a0 : a1;
    const fV = (v, za, zb) => [[a0, v, za], [a1, v, za], [a1, v, zb], [a0, v, zb]], fU = (u, za, zb) => [[u, b0, za], [u, b1, za], [u, b1, zb], [u, b0, zb]], top = zz => [[a0, b0, zz], [a1, b0, zz], [a1, b1, zz], [a0, b1, zz]];
    if (TANK_MODE === 'mask') { q(fV(frontV, z0, zw), '#ff00ff'); q(fU(frontU, z0, zw), '#ff00ff'); q(top(zw), '#ff00ff'); return; }
    q(fV(backV, z0, zw), '#3f8a96'); q(fU(backU, z0, zw), '#4a96a2'); q(fV(backV, zw, z1), '#e2eef0'); q(fU(backU, zw, z1), '#e8f2f4');   // 第二版（美術指導）：水深一點的藍綠
    q(top(z0 + .7), '#d8c8a0'); for (let i = 0; i < 26; i++) { const p = P(a0 + .05 + hash(i, 3) * (a1 - a0 - .1), b0 + .05 + hash(i, 5) * (b1 - b0 - .1), z0 + .7).map(Math.round); x.fillStyle = hash(i, 7) > .5 ? '#b8a57a' : '#efe2c0'; x.fillRect(p[0], p[1], 1, 1); }
    // 水草只在缸底兩叢（第二版）
    [[a0 + .2, 5, '#4f8a4a'], [a1 - .35, 4, '#6aa05a']].forEach(([u, hh, cc], n) => { const [ba, bb] = P(u, backV === b0 ? b0 + .12 : b1 - .12, z0 + .7).map(Math.round); for (let k = 0; k < hh; k++) { const sw = Math.round(Math.sin(k * .9 + n) * 1); x.fillStyle = k % 2 ? cc : sh(cc, .15); x.fillRect(ba + sw, bb - k, 1, 1); x.fillRect(ba + sw + 1, bb - k - (n % 2), 1, 1); } });
    { const [ra, rb] = P(um - .25, vm, z0 + .7).map(Math.round); x.fillStyle = '#8e8a84'; x.fillRect(ra - 2, rb - 2, 5, 2); x.fillStyle = '#b4b0a8'; x.fillRect(ra - 1, rb - 3, 3, 1); }
    if (TANK_MODE !== 'empty' && fish) { const t = Date.now() / 1000; fish.forEach(f => drawFish((px, py, cc) => { x.fillStyle = cc; x.fillRect(px, py, 1, 1); }, P, f, t, false)); }
    q(fV(frontV, z0, zw), night ? 'rgba(110,200,220,.4)' : 'rgba(60,150,170,.36)'); q(fU(frontU, z0, zw), night ? 'rgba(100,190,210,.44)' : 'rgba(50,135,158,.42)'); q(top(zw), 'rgba(150,215,225,.55)');
    q(fV(frontV, zw, z1), 'rgba(230,244,246,.22)'); q(fU(frontU, zw, z1), 'rgba(220,238,242,.26)');
    const ln = (p0, p1, col) => { const s0 = P(...p0).map(Math.round), s1 = P(...p1).map(Math.round); line(x, s0[0], s0[1], s1[0], s1[1], col); };
    [[a0, b0], [a1, b0], [a0, b1], [a1, b1]].forEach(([u, v]) => { if (u === backU && v === backV) return; ln([u, v, z0], [u, v, z1], '#e8f4f6'); });
    ln([a0, frontV, zw], [a1, frontV, zw], '#d4eef4'); ln([frontU, b0, zw], [frontU, b1, zw], '#d4eef4');
  }
  function tankFrame(A, ctx, t) {
    const { X0, Y0, w, h, z, F } = A, fx = F.getContext('2d'); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h);
    A.fish.forEach(f => drawFish((px, py, cc) => { fx.fillStyle = cc; fx.fillRect(px - X0, py - Y0, 1, 1); }, A.P, f, t, A.night));
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(A.mask, 0, 0); fx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(A.base, X0 * z, Y0 * z); ctx.drawImage(F, 0, 0, w, h, X0 * z, Y0 * z, w * z, h * z); ctx.restore();
  }
  // 捌：朋友來作客蓋章那天，客房的床上多一個睡著的客人（頭在枕頭上、身體在被子裡鼓一塊、頭上幾個 z）
  function sleeper(x, P, key, f, who) {   // 第一輪審稿：頭大一點、被子鼓明顯一點、z 大一點（白字深邊，晚上也看得到）；沒有全身圖的角色（who 是 'none'）被子蓋過頭、看不到臉
    const fut = key === 'bed5', W = f.w, hz = fut ? 4.4 : 13, bz = fut ? 5.2 : 10.8, hv = fut ? .6 : .8, zf = x.getTransform().a || 1, hid = !who || who === 'none';
    const cv0 = fut ? 2.1 : 2.5, rv = fut ? .85 : 1.0, [ba, bb] = P(W / 2, cv0 + .3, bz); let col = '#d8c7a8'; try { const d = x.getImageData(Math.round(ba * zf), Math.round(bb * zf), 1, 1).data; if (d[3]) col = toHex([d[0], d[1], d[2]]); } catch (e) { }
    // 第三輪審稿（2026-12-16）：被子底下的人要看得出來——每一團鼓起來的地方從床面一層層疊到頂（越高越小、越亮），整個人形外面一圈暗一階的陰影線，左上一條淡粉亮邊
    const ell = (cu, cv, ru, rvv, z) => { const pts = []; for (let k = 0; k < 24; k++) { const th = k / 24 * Math.PI * 2; pts.push(P(cu + Math.cos(th) * ru, cv + Math.sin(th) * rvv, z)); } return pts; };
    const dome = (cv, ru, rvv, hgt) => { const n = Math.max(2, Math.round(hgt)), out = []; for (let k = 0; k <= n; k++) { const t = k / n, f = Math.sqrt(1 - t * t * .82); out.push([ell(W / 2, cv, ru * f, rvv * f, bz + hgt * t), t]); } return out; };
    const a0 = hex(sh(col, .32)), pink = toHex(a0.map((v, i) => v + ([255, 200, 208][i] - v) * .45)), dark = sh(col, -.34);
    const shift = (pts, du, dv) => pts.map(([p0, q0]) => [p0 + du, q0 + dv]);
    const lump = parts => {   // parts：好幾團 dome，離鏡頭遠的先畫
      const ds = parts.map(d => [d, P(W / 2, d.cv, bz)[1]]).sort((p1, p2) => p1[1] - p2[1]).map(q => q[0]);
      ds.forEach(d => d.L.forEach(([pts]) => [[-1, 0], [1, 0], [0, 1], [0, -1]].forEach(([du, dv]) => poly(x, shift(pts, du, dv), dark))));
      ds.forEach(d => { if (d.sep) d.L.slice(0, 2).forEach(([pts]) => poly(x, shift(pts, 0, 1), dark));
        d.L.forEach(([pts, t]) => { if (t > .3) poly(x, shift(pts, -1, -1), pink); poly(x, pts, sh(col, -.16 + t * .3)); });
        const [top] = d.L[d.L.length - 1]; poly(x, shift(top.slice(13, 22), .5, -.5), sh(col, .3)); }); };
    const part = (cv, ru, rvv, hgt, sep) => ({ cv, sep, L: dome(cv, ru, rvv, hgt) });
    let ha, hb; [ha, hb] = P(W / 2, hv, hz + 1.2);
    if (hid) {   // 被子蓋過頭的人形：腳那端一小團、腿、身體（肩膀寬）、枕頭那端一顆圓的頭（比身體高 2 顆），枕頭上冒出一撮深咖啡的頭髮
      const L = 3.75, hgB = 4.4, hgH = hgB + 2;
      lump([part(L - .05, .3, .22, 3.8), part(cv0 + .2, .4, .95, 3.6), part(cv0 - .5, .5, .4, hgB), part(hv + .42, .35, .35, hgH, 1)]);
      const [ta, tb] = P(W / 2, hv + .1, bz + hgH * .85), hair = '#33241c', hair2 = '#5c4434';   // 頭髮 6×3 起跳，從枕頭那端冒出來
      [[-3, 0, 6, 2], [-2, -1, 4, 1], [-4, 1, 2, 2], [2, 1, 2, 2], [-1, 2, 2, 1], [-2, -2, 1, 1], [1, -2, 1, 1]].forEach(([u, v, w2, h2]) => P0(x, ta + u, tb + v, w2, h2, hair)); P0(x, ta - 2, tb, 2, 1, hair2); P0(x, ta + 1, tb - 1, 1, 1, hair2);
      [ha, hb] = P(W / 2, hv + .3, hz + 3.4); }
    else {   // 頭：家門口那張角色圖（2 倍小畫布），只取上面一半（頭和帽子），描一圈深色邊，斜斜躺在枕頭上；被子中段鼓起來
      lump([part(cv0 + .65, .38, .55, 3.4), part(cv0 - .2, .52, rv * .72, 5.2)]);
      const hc = document.createElement('canvas'); hc.width = 64; hc.height = 64; const hx = hc.getContext('2d'); hx.imageSmoothingEnabled = false; hx.setTransform(2, 0, 0, 2, 0, 0); if (root.XiaodaoDoor) root.XiaodaoDoor.guest(hx, who, 16, 30);
      hx.setTransform(1, 0, 0, 1, 0, 0); const dd = hx.getImageData(0, 0, 64, 64).data; let y0 = 64, y1 = 0, x0 = 64, x1 = 0; for (let yy = 0; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) if (dd[(yy * 64 + xx) * 4 + 3] > 200) { y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); }
      const hh2 = Math.max(4, Math.round((y1 - y0) * .5)), cw2 = x1 - x0 + 1, oc = document.createElement('canvas'); oc.width = cw2 + 2; oc.height = hh2 + 2; const ox = oc.getContext('2d'); ox.imageSmoothingEnabled = false;
      [[0, 1], [2, 1], [1, 0], [1, 2]].forEach(([u, v]) => ox.drawImage(hc, x0, y0, cw2, hh2, u, v, cw2, hh2)); ox.globalCompositeOperation = 'source-in'; ox.fillStyle = '#3a3036'; ox.fillRect(0, 0, oc.width, oc.height); ox.globalCompositeOperation = 'source-over'; ox.drawImage(hc, x0, y0, cw2, hh2, 1, 1, cw2, hh2);
      const sc = .8; x.save(); x.imageSmoothingEnabled = false; x.translate(Math.round(ha), Math.round(hb)); x.rotate(-.45); x.drawImage(oc, -oc.width * sc / 2, -oc.height * sc * .8, oc.width * sc, oc.height * sc); x.restore(); }
    const Z = [[0, 0, 4, 1], [3, 1, 1, 1], [2, 2, 1, 1], [1, 3, 1, 1], [0, 4, 4, 1]];   // 「z」：白字、一圈深色邊
    [[ha + 9, hb - 13, 1], [ha + 15, hb - 22, 1.5]].forEach(([za, zb, s2]) => { Z.forEach(([u, v, w2, h2]) => P0(x, za + u * s2 - 1, zb + v * s2 - 1, w2 * s2 + 2, h2 * s2 + 2, '#2a2438')); Z.forEach(([u, v, w2, h2]) => P0(x, za + u * s2, zb + v * s2, w2 * s2, h2 * s2, '#ffffff')); });
  }
  const P0 = (x, a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  function koiFrame(A, ctx, t) {
    if (A.multi) { A.multi.forEach(a => koiFrame(a, ctx, t)); return; }
    if (A.tank) { tankFrame(A, ctx, t); return; }
    if (A.petal) { petalFrame(A, ctx, t); return; }
    if (A.paw) { pawFrame(A, ctx, t); return; }
    const { X0, Y0, w, h, z, F } = A, fx = F.getContext('2d'); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h);
    const P = (a, b, col, ww = 1, hh = 1) => { fx.fillStyle = A.night ? nightC(col) : col; fx.fillRect(Math.round(a) - X0, Math.round(b) - Y0, ww, hh); };
    // 第二輪審稿：游到被橋、燈籠擋住一半以上的地方就掉頭（不要只剩幾顆碎片）；角度一格一格累加，掉頭才接得上
    const dt = A.last == null ? 0 : Math.max(0, Math.min(.5, t - A.last)); A.last = t;
    const at = (f, th) => [f.ci + Math.cos(th) * f.r, f.cj + Math.sin(th) * f.r * .8];
    const seen = (f, th) => { const [i, j] = at(f, th), [a, c] = A.iso(i, j, -.5); let n = 0, v = 0; koiSprite((xx, yy) => { n++; const px = Math.round(xx) - X0, py = Math.round(yy) - Y0; if (px >= 0 && py >= 0 && px < w && py < h && A.ma[py * w + px]) v++; }, a, c, f.t, false, 1); return n ? v / n : 0; };
    A.fish.forEach(f => { if (f.th == null) f.th = f.ph; const nt = f.th + f.w * dt; if (dt && seen(f, nt) < .5 && seen(f, f.th) >= .5) f.w = -f.w; else f.th = nt; });
    A.fish.map(f => { const th = f.th, [i, j] = at(f, th), vx = (-Math.sin(th) * f.r - Math.cos(th) * f.r * .8) * f.w; return [i, j, vx, f]; })
      .sort((p, q2) => (p[0] + p[1]) - (q2[0] + q2[1])).forEach(([i, j, vx, f]) => { const [a, c] = A.iso(i, j, -.5); koiSprite(P, a, c, f.t, vx < 0, 1); });
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(A.mask, 0, 0); fx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(A.base, X0 * z, Y0 * z); ctx.drawImage(F, 0, 0, w, h, X0 * z, Y0 * z, w * z, h * z); ctx.restore();
  }

  // 雇員走動一格（動畫迴圈呼叫，t 是秒）：上一張、這一張的範圍先貼回沒有雇員的原圖，mid()（錦鯉）畫完，再把雇員那一層貼上去
  // 雇員畫在一倍的小畫布（ImageData）：每一顆看底下最上面那件家具在不在他前面（behind），在前面就不畫那一顆
  const pkd = new WeakMap(), packed = (px, night) => { let o = pkd.get(px); if (!o) { o = {}; pkd.set(px, o); } const kk = night ? 'n' : 'd'; if (!o[kk]) o[kk] = Uint32Array.from(px, ([, , col, glow]) => pack(night && !glow ? nightC(col) : col)); return o[kk]; };   // 每張圖的顏色先換好（晚上的調暗也先算好）
  const pk = new Map(), pack = c => { let v = pk.get(c); if (v == null) { const a = hex(c); v = (255 << 24 | a[2] << 16 | a[1] << 8 | a[0]) >>> 0; pk.set(c, v); } return v; };
  const SHADOW_PX = (() => { const o = []; for (let v = -2; v <= 2; v++) for (let u = -6; u <= 6; u++) if (u * u / 36 + v * v / 5 <= 1) o.push([u, v]); return o; })(), SHADOW_C = (51 << 24 | 18 << 16 | 28 << 8 | 40) >>> 0;
  function staffFrame(A, ctx, t, mid) {
    const S = root.XiaodaoStaff, dt = A.last == null ? 0 : Math.max(0, Math.min(.25, t - A.last)); A.last = t;
    A.walkers.forEach(w => S.tick(w, dt));
    const { W, H, z, ids, boxes, buf } = A, list = A.walkers.map(w => { const [a, b] = A.iso(w.i, w.j, w.seat ? S.SEAT_Z : 0); return { w, a: Math.round(a), b: Math.round(b) }; }).sort((p, q) => (p.w.i + p.w.j) - (q.w.i + q.w.j));
    const clip = ([x0, y0, ww, hh]) => { const a0 = Math.max(0, x0), b0 = Math.max(0, y0), a1 = Math.min(W, x0 + ww), b1 = Math.min(H, y0 + hh); return a1 > a0 && b1 > b0 ? [a0, b0, a1 - a0, b1 - b0] : null; };
    const cur = list.map(({ w, a, b }) => clip(w.pose === 'yawn' ? [a - 9, b - 48, 22, 52] : [a - 9, b - 36, 19, 40])).filter(Boolean);   // 打哈欠的往上多留飄 z 的地方
    A.prev.forEach(([x0, y0, ww, hh]) => { for (let yy = y0; yy < y0 + hh; yy++) buf.fill(0, yy * W + x0, yy * W + x0 + ww); });
    list.forEach(({ w, a, b }) => {
      const zs = w.seat ? S.SEAT_Z : 0, sb = { x0: w.i - .3, x1: w.i + .3, y0: w.j - .3, y1: w.j + .3, z0: zs, z1: zs + 30 }, memo = new Map();
      const hid = n => { const id = ids[n]; if (!id) return false; let v = memo.get(id); if (v == null) { const bx = boxes[id];
        if (bx && bx.perch && w.seat && w.seat.id === bx.perch) v = w.seat.rot === 1 || w.seat.rot === 2;   // 坐在高腳椅上（2026-12-15）：椅子朝左前、右前時人在椅背前面；朝後的，椅背擋在人前面
        else v = bx === 'front' || (bx && behind(sb, bx)); memo.set(id, v); } return v; };
      if (!w.seat) SHADOW_PX.forEach(([u, v]) => { const X1 = a + u, Y1 = b + v; if (X1 < 0 || Y1 < 0 || X1 >= W || Y1 >= H) return; const n = Y1 * W + X1; if (!buf[n] && !hid(n)) buf[n] = SHADOW_C; });
      const fo = S.frameOf(w), px = S.pixels(w.key, w.c, fo), pc = packed(px, A.night); for (let k = 0; k < px.length; k++) { const X1 = a + px[k][0], Y1 = b + px[k][1]; if (X1 < 0 || Y1 < 0 || X1 >= W || Y1 >= H) continue; const n = Y1 * W + X1; if (!hid(n)) buf[n] = pc[k]; }
      [[fo.zz, 2, 38], [fo.zz2, 5, 33]].forEach(([zz, ox, oy]) => { if (zz != null) S.ZZ.forEach(([u, v]) => { const X1 = a + ox + u + (zz >> 2), Y1 = b - oy - zz + v; if (X1 >= 0 && Y1 >= 0 && X1 < W && Y1 < H) buf[Y1 * W + X1] = pack('#e8ecf6'); }); });   // 打哈欠：頭上連續飄兩個白色 z（4 × 4）
    });
    A.shown = list.map(o => Object.assign(o, { hx: o.a, hy: o.b - 36 }));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    const rects = A.prev.concat(cur); rects.forEach(([x0, y0, ww, hh]) => ctx.drawImage(A.base, x0 * z, y0 * z, ww * z, hh * z, x0 * z, y0 * z, ww * z, hh * z));
    if (mid) mid();
    rects.forEach(([x0, y0, ww, hh]) => A.fx.putImageData(A.img, 0, 0, x0, y0, ww, hh));
    cur.forEach(([x0, y0, ww, hh]) => ctx.drawImage(A.F, x0, y0, ww, hh, x0 * z, y0 * z, ww * z, hh * z));
    ctx.restore(); A.prev = cur;
  }
  // 點到哪一位雇員（從前面的找起）：回 { w, a, b }（腳底在畫布上的位置，一倍）
  function staffHit(A, px, py) { const L = (A.shown || []).slice().reverse(); return L.find(({ a, b }) => px >= a - 7 && px <= a + 7 && py >= b - 34 && py <= b + 2) || null; }
  // 家具小圖（商店、倉庫、擺放的托盤）：一件單獨畫，白天、正面朝左前
  const thumbCache = new Map();
  const TH_DARK = { bath2: 1, bath3: 1, pet3: 1, ot15: 1 };
  const TH_INK = { ot15: c => X.FURN.ot15.colors[c] && X.FURN.ot15.colors[c].frame ? '#8a6440' : '#bdb4a4', table4: c => X.FURN.table4.colors[c] && X.FURN.table4.colors[c].n === '白・藍' ? '#bdb4a4' : null }, TH_TALL = { ot15: 64 };   // 原木款描暗一階的木色；靠背椅只有白・藍描（2026-12-17，回 null 的不描）；   // 2026-12-15 救生員高腳監視椅第二輪審稿：白色細腳的椅子在商店米白底上太淡，小圖外面描一圈暖灰   // 2026-12-04 審稿：白、淺灰的家具在商店米白底上看不清楚，小圖的影子深一點
  function thumb(k, c) {
    const id = k + ':' + c; if (thumbCache.has(id)) return thumbCache.get(id);
    const f = X.FURN[k], w = f.kind === 'pic' ? f.w : f.w, h = f.kind === 'pic' ? .3 : f.h, OX = M / 2 + h * TW, OY = (f.kind === 'pic' ? 40 : TH_TALL[k] || 44) + 4;   // TH_TALL：比牆高的（救生員高腳監視椅陽傘到 61），小圖上面多留一點，不然傘頂被切掉
    const W = Math.ceil(OX + w * TW + M / 2), H = Math.ceil(OY + (w + h) * TH + 6), cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(2, 0, 0, 2, 0, 0);
    const iso = (i, j, zz = 0) => [OX + (i - j) * TW, OY + (i + j) * TH - zz];
    if (f.kind === 'pic') {
      const on = (i, zz) => iso(i, 0, zz), P0 = PIC[k], sc = roundPic(k) ? (k === 'pic3' ? 1.7 : 1.4) : 1, am = f.w / 2, ah = (f.w + P0.a1 - P0.a0) / 2 * sc, zm = (P0.z0 + P0.z1) / 2 - 12 + (sc - 1) * 3, zh = (P0.z1 - P0.z0) / 2 * sc;   // 圓的掛鐘、圓鏡在小圖裡放大（第二輪：只有格子的六分之一）
      const a0 = am - ah, a1 = am + ah, z0 = zm - zh, z1 = zm + zh;
      if (FIXPIC[k]) { const [mx, my] = on((a0 + a1) / 2, (z0 + z1) / 2); FIXPIC[k](x, Math.round(mx), Math.round(my), c); } else
      paintWall(x, on, a0, a1, z0, z1, picFn(k, a1 - a0, z1 - z0, c));
    } else {
      const bd = build(k, c, false), tf = xform(0, 0, 0, f.w, f.h), P = (u, v, zz) => { const [a, b] = tf(u, v); return iso(a, b, zz); };
      if (k === 'cl8') { poly(x, [iso(-.05, 0, 0), iso(f.w + .05, 0, 0), iso(f.w + .05, 0, 37), iso(-.05, 0, 37)], '#efe6d2'); poly(x, [iso(-.05, -.12, 37), iso(f.w + .05, -.12, 37), iso(f.w + .05, 0, 37), iso(-.05, 0, 37)], '#dcd0b8'); }   // 雙人洗手台（第二輪審稿）：鏡子浮在空中，小圖後面補一小片牆
      // 小圖也畫地上的影子（2026-11-27 審稿：白、米色的家具在商店的米白底上看不見）
      if (f.koi) { shadowEll(x, iso, -.25, -.1, f.w + .25, f.h + .1, 0, '#8b8377'); shadowEll(x, iso, -.15, 0, f.w + .15, f.h, 0, '#4a7c78'); }   // 錦鯉小圖底下墊一小片池水，不然白色的魚在米白底上只剩紅點
      else if (f.kind !== 'rug' && f.kind !== 'rugone' && !f.ceil) { const s2 = .22; const sc = TH_DARK[k] ? 'rgba(40,28,18,.3)' : 'rgba(40,28,18,.18)'; (shadowRects(k) || [[0, 0, f.w, f.h]]).forEach(([x0, y0, x1, y1]) => { const sm = SHADOW[k] ? 0 : ['plant1', 'plant2', 'plant3'].includes(k) ? .3 : .06; if (SH_ROUND[k]) shadowEll(x, iso, x0, y0, x1, y1, s2, sc); else poly(x, [iso(x0 + sm + s2, y0 + sm + s2 * .4), iso(x1 - sm + s2, y0 + sm + s2 * .4), iso(x1 - sm + s2, y1 - sm + s2), iso(x0 + sm + s2, y1 - sm + s2)], sc); }); }
      const list = backLast(orderParts(bd.parts.map(p => Object.assign({ wb: worldBox(p, tf) }, p))), 0);
      const ink = TH_INK[k] ? (typeof TH_INK[k] === 'function' ? TH_INK[k](c) : TH_INK[k]) : null;
      let xd = x, oc = null; if (ink) { oc = document.createElement('canvas'); oc.width = cv.width; oc.height = cv.height; xd = oc.getContext('2d'); xd.imageSmoothingEnabled = false; xd.setTransform(2, 0, 0, 2, 0, 0); }   // 描邊的先畫在另一張
      list.forEach(p => { const b = p.wb;
        if (p.t === 'box') drawBox(xd, iso, p, b, P, face => face === '+v' ? '+y' : face === '+u' ? '+x' : null);
        else if (p.t === 'fn') { const [a, cc] = P(p.u, p.v, p.z); p.draw(xd, Math.round(a), Math.round(cc), false, P); }
        else if (p.t === 'disc') discDraw(xd, P, p);
        else if (p.t === 'case') caseGlass(xd, iso, b, '+y'); });
      if (oc) { const sl = document.createElement('canvas'); sl.width = oc.width; sl.height = oc.height; const sg = sl.getContext('2d'); sg.drawImage(oc, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = ink; sg.fillRect(0, 0, sl.width, sl.height);
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([dx, dy]) => x.drawImage(sl, dx, dy)); x.drawImage(oc, 0, 0); x.restore(); }   // 外面描一圈（一顆）
      // 掛天花板的吊燈：小圖裡沒有天花板，金鍊往上多畫一段（只在小圖），看起來才是吊著的（2026-12-15 豪華款第三輪）
      if (k === 'lamp8' || k === 'bf10') { const gd = c === 1 && k === 'lamp8' ? '#c3c8c9' : '#d4a83c', gdd = c === 1 && k === 'lamp8' ? '#8e9396' : '#a77f25', t0 = P(1, 1, 44).map(Math.round), t1 = P(1, 1, 56).map(Math.round);   // 金枝吊燈 bf10 也一樣（2026-12-17）
        for (let y = t1[1]; y < t0[1]; y++) { x.fillStyle = (y - t1[1]) % 2 ? gd : gdd; x.fillRect(t0[0], y, 1, 1); } x.fillStyle = gdd; x.fillRect(t1[0] - 2, t1[1] - 1, 5, 1); }
    }
    // 切掉四周空白
    const d = x.getImageData(0, 0, cv.width, cv.height).data; let a0 = cv.width, a1 = -1, b0 = cv.height, b1 = -1;
    for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 10) { if (xx < a0) a0 = xx; if (xx > a1) a1 = xx; if (yy < b0) b0 = yy; if (yy > b1) b1 = yy; }
    const out = document.createElement('canvas'); out.width = Math.max(1, a1 - a0 + 3); out.height = Math.max(1, b1 - b0 + 3); out.getContext('2d').drawImage(cv, 1 - a0, 1 - b0);
    const res = { url: out.toDataURL(), w: out.width / 2, h: out.height / 2 }; thumbCache.set(id, res); return res;
  }

  root.XiaodaoIso = { load, render, koiFrame, staffFrame, staffHit, thumb, stairThumb, liftThumb, tatamiPx, tatamiGPx, stairLights, roomInfo, floorPx, paperPx, TW, TH, WH };
})(window);
