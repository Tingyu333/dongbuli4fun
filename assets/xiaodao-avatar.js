// 玩家自己的小人（2026-12-23 定案：大頭照用「簡單」那張臉、開口笑，身形跟雇員一樣高；還沒接頁面、還沒進規則）
// XiaodaoAvatar.pixels(who, wear, { dir, step, sit }) → [[dx, dy, 顏色, 0], ...]，腳底中間是 (0, 0)，跟雇員（xiaodao-staff.js）同一種格式，畫雇員的那支可以直接畫
//   who：{ hs: 髮型, hair: 髮色, skin: 膚色, iris: 瞳色 }（髮型不分男女，誰都能選）；wear：[代號, 第幾色, 第幾種穿法]（穿法只有寫了 ways 的衣服才有；'base' 是沒買衣服的人穿的橫紋 T、牛仔短褲、拖鞋）
//   dir：0 朝左前、1 朝右前、2 朝右後、3 朝左後；step：0 站、1 跨步、2 收腳、3 換一隻腳跨步；sit：坐著（腳踩地）
// XiaodaoAvatar.portrait(who, wear, mood) → [[x, y, 顏色]]，64×64 的大頭照（who 可以多給 eye 有沒有刷睫毛、glam 舞台妝、lip 口紅、heart 手比愛心）
// 做法：先決定每一顆是哪一塊（頭、身體、左袖、右袖、腿、鞋），再問衣服「這一塊的第幾欄第幾排是什麼顏色」，最後才統一打光、描邊。
//   衣服的圖案是翻面以後才畫的：旗袍的右衽、醜毛衣長的那隻袖子，朝左朝右都在同一邊（穿的人的右邊、左邊）
(function (root) {
  const X = root.XiaodaoRules, CX = 12;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const sh = (c, f) => { const a = hex(c); return toHex(f > 0 ? a.map(v => v + (255 - v) * f) : a.map(v => v * (1 + f))); }, lum = c => { const a = hex(c); return a[0] * .3 + a[1] * .59 + a[2] * .11; };
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); }, dk = c => { const L = lum(c); return L < 52 ? toHex(hex(c).map(v => v * 52.6 / Math.max(L, 6))) : c; };   // 最暗不低於 #30353a 的亮度（色相不變）
  const hash = (a, b) => X.hash(a * 13 + 5, b * 29 + 11);

  // ---------- 頭 ----------
  // 膚色三階加描邊、腮紅、嘴（暗的往紅、橘走，不要灰）；頭髮四階。沒列到的顏色用算的
  const SKIN = { '#f2cfae': { b: '#f9dabd', l: '#ffe9d6', k: '#efbc9e', o: '#b9735c', G: '#f6b3a0', m: '#d07e6e' }, '#d9a878': { b: '#e5b286', l: '#f2c9a2', k: '#cf9268', o: '#8f5239', G: '#e39a7a', m: '#bd6553' }, '#a8714a': { b: '#b57b53', l: '#c9926a', k: '#96603f', o: '#643526', G: '#c97a5c', m: '#9c4a40' } };
  const skinOf = c => SKIN[c] || { b: c, l: mix(c, '#fff0dc', .4), k: mix(c, '#b04a28', .26), o: mix(c, '#5a2014', .55), G: mix(c, '#ee7a66', .4), m: mix(c, '#a02c2c', .6) };
  // 染的髮色另外配好（算的會髒掉）：b 是眉毛
  const DYE = { '#e79ab4': { H: '#f6c0d0', L: '#fde0e8', d: '#b8607f', g: '#d07f9c', o: '#7d3a52', b: '#a8587a' }, '#b9bcc8': { H: '#d6d9e2', L: '#f0f2f6', d: '#7f8496', g: '#9ca1b1', o: '#565b6c', b: '#7a7e90' }, '#7672b8': { H: '#9a97d6', L: '#bfbcf0', d: '#4f4b8a', g: '#615da0', o: '#3c3a66', b: '#565290' }, '#c2434f': { H: '#dd6d70', L: '#f3a49c', d: '#7e2836', g: '#a23544', o: '#5e2230', b: '#8a3440' }, '#ecd29a': { H: '#f8e6ba', L: '#fff6dc', d: '#b88f4e', g: '#d2ad6c', o: '#80602c', b: '#a8824a' } };
  const HAIRS = ['#4f4a55', '#6b4a3a', '#9a6242', ...Object.keys(DYE)];
  const hairOf = c => { if (DYE[c]) return { h: c, ...DYE[c] }; const q = hex(c), cool = Math.max(...q) - Math.min(...q) < 26 ? '#a9a6c4' : '#ffc78c'; return { h: c, H: mix(c, cool, .24), L: mix(c, cool, .42), d: dk(mix(c, '#3a1c22', .36)), g: dk(mix(c, '#3a1c22', .18)), o: dk(mix(c, '#2a1418', .55)) }; };   // 棕色系的亮面往暖走、黑髮往冷走，不然會灰灰的
  // 瞳色：深、中、亮
  const IRIS = { brown: ['#5a3628', '#8a5230', '#c98a4e'], black: ['#3c3a44', '#565463', '#8b8a9c'], gray: ['#4a5060', '#7d8698', '#b9c1ce'], blue: ['#34497a', '#4f79b4', '#93c0e4'], green: ['#35543f', '#5a8a5c', '#a4c98a'] };
  // 頭的格子：17 欄，第 8 欄是身體中間（畫的是朝左前）；y 是第一排在第幾排（脖子在第 11 排）
  // h 頭髮、g 髮流（深一點點）、d 縫隙、髮尾、髮圈（暗）、H 分線旁邊那一條亮的、f F 推短的地方（透一點、透多一點膚色）、s 皮膚；flat 寸頭（短短的髮根，不要亮面）；f 正面、b 背面（朝左後）、t 正面垂下來的髮尾、馬尾、髻（轉身會換邊）
  const FACE = { y: 1, r: ['.....ssssss......', '.....ssssss......', '.....ssssss......', '.....ssssss......', '.....ssssss......', '.....ssssss......', '.....ssssss......', '.....ssssss......', '......ssss.......'] }, NAPE = { y: 4, r: ['....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '.....ssssss......', '.....ssssss......', '......ssss.......'] };
  const HAIR = {   // 2026-12-24：頭左右各窄一格、矮一排（省下來的給腿），十款都要明顯是大人
    none: { f: { y: 0, r: [] } },
    short: { f: { y: 0, r: ['....hhhhhh.......', '....hhhhhhhh.....', '....hhghhd.h.....', '....hhdd...h.....', '....h......h.....', '....s......s.....', '....s......s.....'] },
      b: { y: 0, r: ['......hhhhhh.....', '....hhhhhhhh.....', '....hhhhghhh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hhghhghh.....', '.....hghhgh......', '.....ghhhhg......', '......dddd.......'] } },
    comma: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhdhh.....', '....hhhhd.hh.....', '....hdhd..hh.....', '....d......h.....', '...........d.....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hghhhhgh.....', '....dhdhhdhd.....', '.....ggdgdg......', '......gggg.......'] } },
    long: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhdhhh.....', '....hhhd.dhh.....', '....hhd...hh.....', '....h......h.....', '....h......h.....', '....h......h.....', '....h......h.....', '....h......h.....'] },
      t: { y: 10, r: ['....hh.....hh....', '....hh.....hh....', '....hh.....hh....', '....hg.....gh....', '....hg.....gh....', '....h.......h....', '....d.......d....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hhghhghh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hghhhhgh.....', '....hghhghgh.....', '....hhghghhh.....', '....hhghghgh.....', '....hhghhhgh.....', '.....hghghh......', '......dddd.......'] } },
    lowbun: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhghh.....', '....hhhhd.hh.....', '....hhhd..hh.....', '....hdd...hh.....', '....d......h.....', '...........h.....'] },
      t: { y: 6, r: ['...........dh....', '...........hhh...', '...........hgh...', '............dd...'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hghhhhgh.....', '....hhghhghh.....', '....hhhgghhh.....', '.....hhgghh......', '......dddd.......', '.....hhhhhh......', '.....hhgghh......', '......gggg.......'] } },
    part: { f: { y: -1, r: ['.....hhhhh.......', '....hhhhhhhh.....', '....hhhhhdHh.....', '....hhhhd.dh.....', '....hhgd..hh.....', '....hdd...hh.....', '....d......h.....', '...........d.....'] },
      b: { y: -1, r: ['......hhhhh......', '....hhhhhhhh.....', '....hdhhhhhh.....', '....hhgghhhh.....', '....hhhhgghh.....', '....hgghhhgh.....', '....hhhgghhh.....', '.....hhhhhh......', '.....ghhhhg......', '......dddd.......'] } },
    curly: { f: { y: -2, r: ['......hhh........', '....hhhghhhh.....', '....hghhhdhhh....', '....hhdhhghhd....', '....dhhdhd.hh....', '....hdhd...dh....', '....hh.....h.....', '....d......h.....', '...........d.....'] },
      b: { y: -2, r: ['.......hhh.......', '.....hhhghhh.....', '....hhghhhdhh....', '....hdhhghhhd....', '....hhhdhhghh....', '....dhghhhdhh....', '....hhhhghhhd....', '....hdhhhdhh.....', '....dhhghhhd.....', '.....hdhhdh......', '......dhdd.......'] } },
    bob: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhdhhh.....', '....hhhd.dhh.....', '....hhd...hh.....', '....h......h.....', '....h......h.....', '....h......h.....', '....hh....hh.....', '....dh....hd.....', '.....d....d......'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hghhhhgh.....', '....dhghhghd.....', '.....dddddd......'] } },
    bun: { f: { y: -4, r: ['.......hhh.......', '......hhhhh......', '......hhghh......', '.......ddd.......', '.....hhhhhh......', '....hhhhhghh.....', '....hhhhd.hh.....', '....hhhd..hh.....', '....hdd...hh.....', '....h......h.....', '....h......d.....', '....h............', '....d............'] },
      b: { y: -4, r: ['......hhhh.......', '.....hhhhhh......', '.....hghhgh......', '......dddd.......', '.....hhhhhh......', '....hhhgghhh.....', '....hhhgghhh.....', '....hhghhghh.....', '....hhghhghh.....', '....hghhhhgh.....', '.....hhhhhh......', '......dddd.......'] } },
    pony: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhdhh.....', '....hhhdd.hh.....', '....hhd...hh.....', '....hd.....h.....', '....h......h.....', '....h............', '....d............'] },
      t: { y: 6, r: ['...........dd....', '...........hhh...', '...........hhh...', '...........hgh...', '...........hgh...', '............hh...', '............hd...', '............d....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hghhhhgh.....', '....hhghhghh.....', '....hhhgghhh.....', '.....hhhhhh......', '......dddd.......', '......hhhh.......', '......hhgh.......', '......hghh.......', '......hghh.......', '......hhgh.......', '.......hh........', '.......d.........'] } },
    wolf: { f: { y: -1, r: ['.....hhhhh.......', '....hhhhhhhh.....', '....hhhhghhh.....', '....hhhhd.hh.....', '....hghd..hh.....', '....hd.....h.....', '....h......d.....', '....d......h.....', '....h......h.....', '....h......h.....'] },
      t: { y: 9, r: ['....hh.....hh....', '...hhd.....dhh...', '..hd.........dh..'] },
      b: { plain: 1, y: -1, r: ['......hhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hghhhhgd.....', '....dhhgghhh.....', '....ghhgghhg.....', '....ghghhghg.....', '...hhghhhhghh....', '..hd..dhhd..dh...'] } },
    // 新五款（2026-12-24）：漸層寸頭、後梳油頭、中分短髮、精靈短髮、大波浪
    fade: { flat: 1, f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....f.hhhh.f.....', '....f......f.....', '....F......F.....', '....s......s.....', '....s......s.....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhhhhhh.....', '....fhhhhhhf.....', '....FffffffF.....', '.....FFFFFF......', '......FFFF.......'] } },
    slick: { f: { y: -1, r: ['.....hhhhhh......', '....hhghhghh.....', '....hggdggdg.....', '....hd....dh.....', '....h......h.....', '....d......d.....', '....s......s.....', '....s......s.....'] },
      b: { y: -1, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hghhhhgh.....', '....hghhhhgh.....', '....hhghhghh.....', '....hhghhghh.....', '....hhghhghh.....', '.....hhgghh......', '.....dhgghd......', '......dddd.......'] } },
    mid: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhd.hhh.....', '....hd....dh.....', '....d......d.....', '....f......f.....', '....s......s.....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hghhhhgh.....', '....dhdhhdhd.....', '.....ffffff......', '.....ffffff......', '......FFFF.......'] } },
    pixie: { f: { y: -1, r: ['.......hhhh......', '.....hhhhhhh.....', '....hhhhhhhh.....', '....hhdhhhhh.....', '....h..dghhh.....', '....h....dhh.....', '....d......h.....', '....s......h.....', '...........d.....'] },
      b: { y: -1, r: ['.....hhhh........', '....hhhhhhh......', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hghhhhgh.....', '....hhghhghh.....', '.....hghhgh......', '.....dghhgd......', '......dggd.......', '.......dd........'] } },
    waves: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhdhh.....', '....hhhhd.hh.....', '....hhd...hh.....', '....hd.....h.....', '....h......h.....', '....h......h.....'] },
      t: { y: 8, r: ['....h......h.....', '....hg.....gh....', '...hhg.....ghh...', '...Hh.......hH...', '...hd.......hhg..', '..ghH.......gHh..', '..hhg.......dhg..', '...gh.......hh...', '...hd.......Hg...', '....d.......d....'] },
      b: { plain: 1, y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhhghhhh.....', '....hhghhghh.....', '....hghhghhg.....', '....ghHHhghh.....', '....hhhhghHH.....', '....hghhhhgh.....', '...hghHHhghh.....', '...ghhhhghHHh....', '....hhghhhhgh....', '....hghHHhghh....', '...hghhhhghhh....', '...dhhghhhhg.....', '....dhhdhhhd.....', '.....dddddd......'] } },
  };
  // 屋裡的眼睛一顆寬兩顆高（放眼白或兩顆寬的深色，縮小以後像在瞪人），外側一點淡淡的眼尾；深膚色下面那顆也用深的
  const EYES = [['lL', '.J'], ['Ll', 'J.']];
  const HS = Object.keys(HAIR).slice(1);   // none 是布偶裝帽子裡用的，不能選
  // 一顆頭 → [{ x 欄差, y 排, c 顏色, o 描邊色, part }]（已經翻好面、打好光）；hole：只要洞裡的（布偶裝）
  function headCells(who, front, flip, hole) {
    const K = skinOf(who.skin), HC = hairOf(who.hair), art = HAIR[who.hs][front ? 'f' : 'b'], m = new Map(), id = (x, y) => (y + 20) * 64 + x + 20, fx = x => flip ? -x : x;
    const lay = (a, part, keep) => a.r.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; const x = fx((keep && flip ? 15 - c : c) - 8), y = a.y + r; m.set(id(x, y), { x, y, ch, part: ch === 's' ? 'face' : part }); }));
    lay(front ? FACE : NAPE, 'face'); lay(art, 'hair', front); if (front && HAIR[who.hs].t) lay(HAIR[who.hs].t, 'hair');   // 分線、瀏海轉身不換邊（留在同一個人的同一側）；t 那一塊跟著後腦走
    if (hole) m.forEach((c, k) => { if (!hole(c.x, c.y)) m.delete(k); });
    const at = (x, y) => m.get(id(x, y)), P = (x, y) => (at(x, y) || {}).part; let top0 = 99; m.forEach(c => { if (c.part === 'hair' && c.y > -1) top0 = Math.min(top0, c.y); });   // 丸子不算頭頂
    m.forEach(c => { const { x, y, ch } = c;
      if (c.part === 'face') { c.o = K.o; c.c = P(x, y - 1) === 'hair' ? K.k : P(x + 1, y) !== 'face' ? K.k : P(x - 1, y) !== 'face' && y > 4 ? K.l : K.b; if (!front) c.c = P(x, y - 1) === 'hair' || x > 0 ? K.k : K.b; return; }
      c.o = HC.o; if (ch === 'd') { c.c = HC.d; return; } if (ch === 'H') { c.c = HC.H; return; } if (ch === 'g') { c.c = HC.g; return; } if (ch === 'f' || ch === 'F') { c.c = mix(HC.g, K.k, ch === 'f' ? .24 : .42); c.o = mix(HC.o, K.o, .4); return; } if (HAIR[who.hs].flat) { c.c = (x + y) % 2 ? HC.h : mix(HC.h, x < 1 && y < 3 ? HC.H : HC.g, .5); return; }
      const R1 = P(x + 1, y) == null, R2 = P(x + 2, y) == null, low = P(x, y + 1) == null; c.c = R1 || low ? HC.g : R2 && y > 1 ? HC.g : HC.h; });
    if (front && Math.abs(lum(who.hair) - lum(K.b)) < 45) m.forEach(c => { if (c.part === 'hair' && 'hg'.includes(c.ch) && [[1, 0], [-1, 0], [0, 1]].some(([u, v]) => P(c.x + u, c.y + v) === 'face')) { c.c = HC.d; c.ch = 'd'; } });   // 髮色跟膚色太接近：頭髮碰到臉的那一圈加深，瀏海才不會跟額頭糊在一起
    // 頭髮的亮面：順著頭頂的一道弧（光從左上來，所以翻面以後才算），遇到髮流就斷開
    if (!HAIR[who.hs].flat) for (let x = -5; x <= 3; x++) { const y = top0 + 1 + Math.round(((x + .5) / 4.4) ** 2 * 2.2), c = at(x, y); if (c && c.part === 'hair' && c.ch === 'h' && x !== 2) c.c = x >= -3 && x <= 0 ? HC.L : HC.H; const e = at(x, y - 1); if (e && e.part === 'hair' && e.ch === 'h' && x >= -3 && x <= -1) e.c = HC.H; }
    if (!front && !art.plain && art.r.length > 13) for (let x = -4; x <= 2; x++) { const c = at(x, top0 + 7 + Math.round(((x + .5) / 4) ** 2 * 1.4)); if (c && c.part === 'hair' && c.ch !== 'd') c.c = c.ch === 'g' ? HC.h : HC.H; }   // 長一點的頭髮背面多一道亮的
    if (front) { const deep = lum(K.b) < 150, EY = deep ? '#3f2a2a' : '#472e30', ir = IRIS[who.iris || 'brown'], E = { L: EY, l: mix(EY, K.b, .55), J: deep ? EY : ir[1] }, set = (c, y, q) => { const p = at(fx(c - 8), y); if (p && p.part === 'face') p.c = q; }, mo = deep ? mix(K.m, '#e08a7c', .3) : K.m;
      if (deep) [7, 8].forEach(c => { set(c, 5, K.l); set(c, 6, K.l); }); [5, 10].forEach(c => set(c, 7, mix(K.G, K.b, .4))); set(7, 8, mo); set(8, 8, mix(mo, K.b, .45));
      [5, 9].forEach((c, k) => EYES[k].forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') set(c + u, 5 + v, E[ch]); }))); }
    return [...m.values()];
  }

  // ---------- 衣服 ----------
  // top／arm／leg(這一塊, u 從左邊第幾欄, v 從上面第幾排, 資訊) → 顏色（null 用底色）；sleeve：袖長（0 無袖、.35 短袖、1 長袖、超過 1 蓋住手）；pants：褲長（.45 短褲、1 長褲、0 沒有）；hem：衣襬往下多幾排；skirt：裙子到小腿哪裡（0～1）
  // i：{ front 正面、w 這一塊多寬、h 多高、right 是不是畫面右邊那隻手 }
  const SKINC = 'skin', SKIND = 'skin-d', NONE = 'none';   // SKINC 露皮膚、SKIND 皮膚的陰影色、NONE 這一顆不畫
  const plaid = (c, u, v) => { const a = ((u % 4) + 4) % 4 === 1, b = ((v % 4) + 4) % 4 === 2; return a && b ? sh(c, .5) : a || b ? sh(c, .26) : c; };
  const flower = (u, v, at, pet, mid) => { for (const [a, b] of at) { const d = Math.abs(u - a) + Math.abs(v - b); if (d === 0) return mid; if (d === 1) return pet; } return null; };
  const BAG = '#4a4550', JEAN = '#5a7aa0', KHA = '#c9b48a', SLP = { col: '#4f86b0', slip: 1 };
  // 出道系列（2026-12-23 使用者說「想加入 kpop 元素」，試畫、還沒進規則）：畫的是韓國偶像團體的感覺，不是任何真的團體；男女都能穿
  const IDOL = {
    idol1: { name: '亮片短外套', note: '亮片是手工黏的，掉了請自己撿', colors: [{ n: '珍珠白', sw: '#ece7ee' }, { n: '夜藍', sw: '#4a5688' }, { n: '玫瑰', sw: '#c2566e' }] },
    idol2: { name: '練習生大學 T', note: '練了七年，還在等出道通知', colors: [{ n: '麻灰', sw: '#8f94a3' }, { n: '奶茶', sw: '#d9c3a5' }, { n: '鼠尾草', sw: '#a9bda0' }] },
    idol3: { name: '校服風制服・長褲', note: '畢業十年了，穿起來還是像遲到', colors: [{ n: '海軍藍', sw: '#46557c' }, { n: '墨綠', sw: '#476b5c' }, { n: '酒紅', sw: '#87404c' }] },
    idol3b: { name: '校服風制服・百褶裙', note: '轉圈很好看，轉完要扶牆', colors: [{ n: '海軍藍', sw: '#46557c' }, { n: '墨綠', sw: '#476b5c' }, { n: '酒紅', sw: '#87404c' }] },
    idol4: { name: '寬到飛起來的牛仔外套', note: '沒有買錯尺寸，是造型師說要這樣', colors: [{ n: '淺丹寧', sw: '#86a5c8' }, { n: '炭灰', sw: '#666c7a' }, { n: '米白', sw: '#e6dcc8' }] },
    idol5: { name: '亮面短皮衣', note: '很帥，也很熱。帥的人不能喊熱', colors: [{ n: '黑', sw: '#4c5160' }, { n: '酒紅', sw: '#8a3a44' }, { n: '奶油', sw: '#e4d8c2' }] },
    idol6: { name: '機場毛衣開衫', note: '去機場接朋友，朋友沒認出來', colors: [{ n: '薰衣草', sw: '#c9b3e4' }, { n: '蜜桃', sw: '#f4bfae' }, { n: '薄荷', sw: '#afd8c6' }] },
    idol7: { name: '樓頂練習室團服', note: '五個人穿才會發光。一個人穿，像走丟的儀隊', colors: [{ n: '粉紅', sw: '#e0708a' }, { n: '天藍', sw: '#5f8fd0' }, { n: '紫', sw: '#7a6ec0' }, { n: '綠', sw: '#3fa088' }, { n: '紅', sw: '#cc4242' }] },   // 五個人一人一個應援色
  };
  const col = (k, c) => { const q = (X.CLOTH[k] || IDOL[k] || FIT[k]).colors; return (q[c || 0] || q[0]).sw; };
  // 校服風：短西裝外套敞開、白襯衫露一截、斜紋領帶、胸口一點金徽章、袖口上面一圈金線；下身淺灰底格紋（格線用外套色），長褲或百褶裙
  const uniform = (c, skirt) => { const p = col('idol3', c), wh = '#f8f5ee', tie = c === 2 ? '#46557c' : '#b8404a', g = '#dcb04a', pc = '#c9c4ba', pl = (u, v) => { const a = ((u % 3) + 3) % 3 === 1, b = v % 3 === 1; return a && b ? sh(p, .1) : a || b ? mix(pc, p, .45) : pc; };
    return { c: p, sleeve: 1, pc, shoe: { col: '#4a4048' }, neckC: wh, ...(skirt ? { skirt: .54, flare: 1, sock: 5, sitleg: 1 } : { pants: 1 }),
      top: (u, v, i) => { const d = u - i.m, a = Math.abs(d); if (v > 8) return skirt ? pc : pl(u, v); if (v > 6) return wh; if (!i.front) return null; if (a <= 1) return !d && v > 0 && v < 6 ? v % 2 ? tie : sh(tie, .34) : wh; if (a === 2 && v < 5) return sh(p, .3); return d === 3 && v === 3 ? g : null; }, arm: (u, v, i) => v === i.h - 1 ? wh : v === i.h - 3 ? g : null,
      leg: skirt ? (u, v, i) => v === i.h - 2 ? p : i.sit ? v > 4 && u % 3 === 1 ? sh(pc, -.13) : pc : u % 2 ? sh(pc, -.16) : pc : (u, v) => pl(u, v) }; };
  // 合身款（2026-12-23 使用者說「女裝穿得太保守」；服裝設計師設計）：時髦、合身，不透視、不加胸口陰影線，坐著裙子蓋滿大腿。男女都能穿
  const FIT = {
    fit1: { name: '短版針織配寬褲', note: '褲管很寬，走過去地板就乾淨了', colors: [{ n: '白配丹寧', sw: '#f4efe6' }, { n: '黑配淺灰', sw: '#4c4f5c' }, { n: '番茄紅配米白', sw: '#d8553f' }] },
    fit2: { name: '皮衣短褲長靴', note: '看起來很不好惹，開口都先說不好意思', colors: [{ n: '黑', sw: '#4c5160' }, { n: '酒紅', sw: '#8a3a44' }, { n: '米白', sw: '#ebe6dc' }] },
    fit3: { name: '細肩帶洋裝', note: '有風的時候最好看。沒風，就請朋友在旁邊搧', colors: [{ n: '墨綠', sw: '#3f6f5c' }, { n: '櫻桃紅', sw: '#c23a48' }, { n: '深藍白點', sw: '#3a4a78' }] },
    fit4: { name: '單袖亮片短裙', note: '另一隻袖子還在趕工，先上台再說', colors: [{ n: '銀', sw: '#959fb8' }, { n: '寶藍', sw: '#3f5fb0' }, { n: '玫紅配黑', sw: '#d2486e' }] },
    fit5: { name: '運動背心配寬外套', note: '穿得像要去跑步，走到超商就回來了', colors: [{ n: '螢光黃', sw: '#d8dc52' }, { n: '大紅', sw: '#cc4242' }, { n: '水藍', sw: '#6aa3d8' }], ways: ['拉好', '滑下來'] },
    fit6: { name: '露肩大毛衣', note: '一直拉好，一直滑下來，後來就算了', colors: [{ n: '酒紅', sw: '#9a3b48' }, { n: '鈷藍', sw: '#3f62b5' }, { n: '奶白', sw: '#efe8da' }] },
    fit7: { name: '高領配短裙長靴', note: '上面在過冬，下面還在秋天', colors: [{ n: '黑配焦糖', sw: '#b9783f' }, { n: '白配酒紅', sw: '#8a3a44' }, { n: '灰配墨綠', sw: '#3f6a58' }] },
    fit8: { name: '緞面長裙', note: '走路很慢，看起來很優雅，其實是怕踩到裙子', colors: [{ n: '黑配酒紅', sw: '#8f3546' }, { n: '白配墨綠', sw: '#2f6a58' }, { n: '深藍配銀', sw: '#b4bac8' }] },
    fit9: { name: '海邊花裙配草帽', note: '適合站在海邊拍照，拍完就說太曬，回房間了', colors: [{ n: '珊瑚紅', sw: '#e2604f' }, { n: '海藍配黃', sw: '#3f7fb5' }, { n: '黑底紅花', sw: '#474b58' }] },
    fit10: { name: '星空晚禮服', note: '手套戴上去以後，手機就滑不動了', colors: [{ n: '午夜藍', sw: '#34406e' }, { n: '酒紅', sw: '#8a2f42' }, { n: '香檳金', sw: '#cfae6c' }] },
    idol4f: { name: '短牛仔外套配工作褲', note: '工作褲口袋很多，鑰匙每次都在最後一個', colors: IDOL.idol4.colors },
    idol6f: { name: '機場毛衣開衫・牛仔褲版', note: '這次朋友認出來了，叫我幫忙提行李', colors: IDOL.idol6.colors },
    cool1: { name: '捲袖襯衫配西裝褲', note: '袖子捲起來很帥，其實是剛洗完碗', colors: [{ n: '黑配炭灰', sw: '#474b58' }, { n: '白配黑', sw: '#f3f0e8' }, { n: '酒紅配深藍', sw: '#8a3a44' }] },
    cool2: { name: '工作服綁在腰上', note: '看起來什麼都會修，其實只會關掉再打開', colors: [{ n: '深藍', sw: '#41578a' }, { n: '芥末黃', sw: '#c4952f' }, { n: '軍綠', sw: '#73794c' }] },
    cool3: { name: '二十七號球衣', note: '二十七是樓層，不是得分。得分是零', colors: [{ n: '白配藍邊', sw: '#f3f0e8' }, { n: '黑配金邊', sw: '#474b58' }, { n: '紅配白邊', sw: '#bf3a40' }] },
    cool4: { name: '長大衣配高領', note: '走路有風，口袋裡都是上個月的發票', colors: [{ n: '駝色', sw: '#c0965f' }, { n: '黑配白高領', sw: '#4c505e' }, { n: '灰藍', sw: '#7c90ab' }] },
    bold1: { name: '音樂祭牛仔裝', note: '搶到第一排，第三首就開始找椅子', colors: [{ n: '紅配淺丹寧', sw: '#cc4242' }, { n: '桃紅配白', sw: '#d84a7c' }, { n: '青綠配深丹寧', sw: '#3f8a7a' }] },
    bold2: { name: '露背掛脖洋裝', note: '正面包到脖子，背面忘了做完', colors: [{ n: '鈷藍', sw: '#3f62b5' }, { n: '黑', sw: '#474b58' }, { n: '櫻桃紅', sw: '#c23a48' }] },
    bold3: { name: '緞面襯衫開三顆釦', note: '開三顆釦是造型，第四顆是真的掉了', colors: [{ n: '墨綠配奶白', sw: '#2f6a58' }, { n: '寶藍配黑', sw: '#3f5fb0' }, { n: '紫配淺灰', sw: '#5c4a86' }] },
    bold4: { name: '流蘇亮片短洋裝', note: '音樂一下，旁邊的人請退後兩步。流蘇會打人', colors: [{ n: '金', sw: '#c08a1e' }, { n: '黑銀', sw: '#474b58' }, { n: '桃紅', sw: '#c8508e' }] },
    bold5: { name: '亮片西裝', note: '在家試穿，隔壁棟以為我家換了新的燈', colors: [{ n: '黑金', sw: '#474b58' }, { n: '銀', sw: '#8f98ae' }, { n: '酒紅', sw: '#8a2f42' }] },
    bold6: { name: '巡迴 T 恤配網襪', note: '這個團沒聽過，是在夜市買的', colors: [{ n: '黑', sw: '#474b58' }, { n: '白', sw: '#f0ede8' }, { n: '酒紅', sw: '#8a3a44' }] },
    bold7: { name: '大開口背心配破洞牛仔褲', note: '洞是買來就有的，每洗一次多一個', colors: [{ n: '黑', sw: '#474b58' }, { n: '白', sw: '#f3f0e8' }, { n: '磚紅', sw: '#b8483c' }] },
    bold8: { name: '亮片長禮服', note: '走紅毯穿的。紅毯還沒鋪，先走浴室踏墊', colors: [{ n: '翠綠', sw: '#2f7a5e' }, { n: '黑金', sw: '#474b58' }, { n: '玫瑰紅', sw: '#b9466a' }] },
    bold9: { name: '衝浪短褲披毛巾', note: '衝浪板太貴，先買毛巾', colors: [{ n: '海藍', sw: '#3f7fb5' }, { n: '黃配深藍', sw: '#ecc844' }, { n: '黑配藍綠', sw: '#474b58' }] },
    idol7f: { name: '樓頂練習室團服・短褲版', note: '樓頂沒有冷氣，褲子先剪短了。靴子忘了剪', colors: IDOL.idol7.colors },
  };
  const PAL = {
    fit2: [{ p: '#4c5160', z: '#e8ecf2', t: '#f6f3ec', s: '#3f434f', b: '#474b58' }, { p: '#8a3a44', z: '#e8ecf2', t: '#f6f3ec', s: '#3f434f', b: '#474b58' }, { p: '#ebe6dc', z: '#c39a4c', t: '#4c5160', s: '#5a5e6b', b: '#ebe6dc' }],
    fit3: [{ p: '#3f6f5c', s: '#d9b45a' }, { p: '#c23a48', s: '#4a4048' }, { p: '#3a4a78', s: '#f0ede8', dot: '#f3f1ec' }],
    fit4: [{ p: '#959fb8', e: '#f4f6fa', b: '#eef0f5' }, { p: '#3f5fb0', e: '#e8edf6', b: '#cfd5e2' }, { p: '#d2486e', e: '#f7c9d4', b: '#474b58', k: '#474b58' }],
    fit5: [{ p: '#474b58', j: '#d8dc52', q: '#5a5e6b', cap: '#474b58' }, { p: '#f3f0e8', j: '#cc4242', q: '#474d63', cap: '#cc4242' }, { p: '#9a9fac', j: '#6aa3d8', q: '#4a5a80', cap: '#f0ede8' }],
    cool1: [{ p: '#474b58', q: '#747988', b: '#5a4238', s: '#5a4238' }, { p: '#f3f0e8', q: '#474b58', b: '#7a5a42', s: '#474b58' }, { p: '#8a3a44', q: '#46557c', b: '#5a4238', s: '#5a4238' }],
    cool2: [{ p: '#41578a' }, { p: '#c4952f', L: '#f2cb4e', M: '#dcae38' }, { p: '#73794c' }],
    cool3: [{ p: '#f3f0e8', t: '#3f64b0' }, { p: '#474b58', t: '#e0b85a' }, { p: '#bf3a40', t: '#f6f1e6' }],
    cool4: [{ p: '#c0965f', k: '#474b58', q: '#565b6a', s: '#5a4238' }, { p: '#4c505e', k: '#f3f0e8', q: '#9c978e', s: '#474b58' }, { p: '#7c90ab', k: '#474b58', q: '#4f5463', s: '#474b58' }],
    bold1: [{ p: '#cc4242', q: '#5a7aa0', h: '#9a5a30' }, { p: '#d84a7c', q: '#dfe3ea', h: '#9a5a30' }, { p: '#3f8a7a', q: '#46587c', h: '#8a4a34' }],
    bold2: [{ p: '#3f62b5', s: '#dfe3ea' }, { p: '#474b58', s: '#d9b45a' }, { p: '#c23a48', s: '#d9b45a' }],
    bold3: [{ p: '#2f6a58', q: '#efe8da', s: '#6b4a3a' }, { p: '#3f5fb0', q: '#474b58', s: '#474b58' }, { p: '#5c4a86', q: '#c5c8d0', s: '#474b58' }],
    bold4: [{ p: '#c08a1e', e: '#ffe98c', n: '#8a5a14', f: '#e0b02e', s: '#b5852a' }, { p: '#474b58', e: '#dfe6f2', s: '#dfe3ea' }, { p: '#c8508e', e: '#ffd0e4', n: '#ff9cc8', s: '#dfe3ea' }],
    bold5: [{ p: '#474b58', e: '#e8c878', l: '#363a45', q: '#474b58' }, { p: '#8f98ae', e: '#f4f6fa', l: '#474b58', q: '#474b58' }, { p: '#8a2f42', e: '#f3b8a8', l: '#474b58', q: '#474b58' }],
    bold6: [{ p: '#474b58', k: '#f0ede8', b: '#474b58' }, { p: '#f0ede8', k: '#cc4242', b: '#474b58' }, { p: '#8a3a44', k: '#f0c45a', b: '#474b58' }],
    bold7: [{ p: '#474b58', q: '#86a5c8', s: '#474b58' }, { p: '#f3f0e8', q: '#5a5e6b', s: '#474b58' }, { p: '#b8483c', q: '#46587c', s: '#f0ede8' }],
    bold8: [{ p: '#2f7a5e', e: '#b9f0d4', s: '#d9b45a' }, { p: '#474b58', e: '#f0d48a', s: '#d9b45a' }, { p: '#b9466a', e: '#ffd3df', n: '#ff9db6', s: '#dfe3ea' }],
    bold9: [{ p: '#3f7fb5', n: '#34507e', w: '#f6f3ec', t: '#e0683c' }, { p: '#ecc844', n: '#3a4a78', w: '#3a4a78', t: '#3f7fb5' }, { p: '#474b58', n: '#3f8a7a', w: '#dfe3ea', t: '#3f8a7a' }],
    fit6: [{ p: '#9a3b48', q: '#5a7aa0', b: '#5a4238' }, { p: '#3f62b5', q: '#dfe3ea', b: '#474b58' }, { p: '#efe8da', q: '#46587c', b: '#6b4a3a' }],
    fit7: [{ p: '#474b58', q: '#b9783f', b: '#5a4238', g: '#e0b85a' }, { p: '#f3f0e8', q: '#8a3a44', b: '#474b58', g: '#e0b85a' }, { p: '#8f94a3', q: '#3f6a58', b: '#4a4048', g: '#e0b85a' }],
    fit8: [{ p: '#474b58', q: '#8f3546', s: '#474b58' }, { p: '#f3f0e8', q: '#2f6a58', s: '#d9b45a' }, { p: '#3a4a78', q: '#b4bac8', s: '#5a5e6b' }],
    fit9: [{ p: '#e2604f', q: '#e2604f', f: '#fdf6ea', m: '#f0c45a' }, { p: '#3f7fb5', q: '#f0d95e', f: '#ffffff', m: '#3f7fb5' }, { p: '#474b58', q: '#474b58', f: '#e8604f', m: '#f6dc8a' }],
    fit10: [{ p: '#34406e', g: '#f0ede8', d: '#dfe6f6' }, { p: '#8a2f42', g: '#474b58', d: '#f3c9b8' }, { p: '#cfae6c', g: '#f0ede8', d: '#fff6dc' }],
  };
  // 光手臂：肩膀兩排皮膚、以下只留外側一欄（貼著身體那一欄不畫，才看得出腰）
  const bareArm = (u, v, i) => v < 2 || u === (i.right ? 1 : 0) ? SKINC : NONE;
  const cap = (q, bare, head, front) => { bare(1); for (let x = -4; x <= 3; x++) for (let y = -1; y <= 1; y++) if (!(y === -1 && (x < -2 || x > 1))) head(x, y, y === 1 ? sh(q, -.25) : x < -2 ? sh(q, .25) : q); if (front) for (let x = -7; x <= -1; x++) head(x, 2, sh(q, -.35)); };   // 鴨舌帽：帽簷以上的頭髮先清掉
  // 運動背心配寬外套：袖口收起來、背後一條白線。兩種穿法：off 0 敞開披著、1 滑到手臂（肩膀露出來）
  const sporty = (c, off) => { const q = PAL.fit5[c], w = '#f4f1ea', J = q.j, jd = sh(J, -.24), jl = sh(J, .35), z = lum(q.p) > 200 ? '#aeb4c2' : w, td = sh(q.p, lum(q.p) > 200 ? -.14 : .3), mid = (v, a) => v === 0 ? off && a === 2 ? q.p : SKINC : v < 3 ? q.p : v === 3 ? td : v < 6 ? SKINC : v === 6 ? sh(q.q, .3) : q.q; return { c: q.p, sleeve: 1.1, big: 1, bigAt: off ? 3 : 2, cuff: 2, pants: 1, pc: q.q, shoe: { col: w, sole: '#a8a49c' },
      top: (u, v, i) => { const a = Math.abs(u - 3), t = off ? 2 : 0; if (!i.front) return v < t ? v === 0 ? a === 2 ? q.p : SKINC : a === 3 ? SKINC : q.p : v === t ? jl : v === t + 2 ? w : v < 7 ? J : v === 7 ? jd : q.q;
        if (off) return a === 3 ? v < 2 ? SKINC : v === 2 ? jl : v < 7 ? J : v === 7 ? jd : q.q : a === 2 && v > 2 && v < 8 ? v === 3 ? jl : z : mid(v, a);
        return a === 3 ? v < 2 ? J : v < 7 ? jl : v === 7 ? jd : q.q : a === 2 && v < 2 ? v ? J : jl : mid(v, a); },
      arm: (u, v, i) => off && v < 2 ? bareArm(u, v, i) : v >= i.h - 2 ? jd : off && v === 2 ? jl : u === (i.right ? 1 : 0) && v > 2 ? w : J,
      cap: q.cap, leg: (u, v, i) => v > 9 ? sh(q.q, -.22) : !i.sit && (u === 0 || u === 5) ? w : null,
      acc: ({ head, front, bare }) => cap(q.cap, bare, head, front) }; };
  const NET = (u, v, K) => (u + v) % 2 ? mix(K.b, '#33343c', .82) : lum(K.b) < 150 ? mix(K.b, K.l, .7) : mix(K.b, '#33343c', .38);   // 網襪
  const seq = q => (u, v) => (u + v * 2) % 5 === 0 ? q.e : (u + v * 2) % 5 === 2 ? sh(q.p, .22) : q.p, G = '#e8c35a';   // 整件亮片
  const CLOTHES = {
    base: () => ({ c: '#f6f1e6', sleeve: .5, pants: .5, pc: '#7f9cbb', shoe: SLP,   // 米白橫紋 T、淺藍領口袖口、淡牛仔短褲、拖鞋
      top: (u, v, i) => i.front && v === 0 && Math.abs(u - i.m) <= 1 ? '#6f93b8' : v === 3 || v === 5 ? '#8fb0cc' : null, arm: (u, v, i) => v === i.h - 1 ? '#6f93b8' : v === 3 ? '#8fb0cc' : null, leg: (u, v) => v === 0 ? sh('#7f9cbb', -.16) : null }),
    home1: c => { const p = col('home1', c), pip = '#f3eee2', q = (u, v) => plaid(p, u, v); return { c: p, sleeve: 1, pants: 1, pc: p, hem: 1, shoe: SLP,   // 格紋睡衣：白滾邊的領子、一排扣子、右邊胸口一個口袋、袖口和衣襬一條白邊；褲子同一塊布
      top: (u, v, i) => { if (v === i.h - 1) return pip; if (i.front) { const d = u - i.m; if (v === 0) return Math.abs(d) <= 1 ? sh(p, -.35) : pip; if (v === 1) return Math.abs(d) === 1 ? pip : d === 0 ? sh(p, -.35) : q(u, v); if (d === 0) return v % 2 ? pip : sh(p, -.3); if (v === 3 && d >= 2) return pip; } return q(u, v); },
      arm: (u, v, i) => v === i.h - 1 ? pip : q(u + 1, v + 1), leg: (u, v) => q(u, v + 1) }; },
    cnyc2: c => { const p = col('cnyc2', c), g = c === 2 ? '#3f64a0' : '#d9a53a', fl = c === 2 ? '#3f64a0' : '#ecc979'; return { c: p, sleeve: .22, skirt: .85, bell: .2, fit: 1, shoe: { col: g }, neckC: g,   // 旗袍：立領、斜襟往「穿的人的右邊」開（畫面左邊，右衽）、金滾邊、碎花、左邊開衩一條暗線
      top: (u, v, i) => { if (i.front) { const d = u - i.m; if (v === 0 && d === 0) return g; if (v === 1 && (d === -1 || d === -2)) return g; if (v === 2 && d <= -2) return g; } return flower(u, v, i.front ? [[i.w - 2, 3], [1, 6]] : [[1, 3], [i.w - 2, 6]], fl, c === 2 ? '#e0b84a' : p); },
      arm: (u, v, i) => v === i.h - 1 ? g : null, leg: (u, v, i) => { if (v === i.h - 1) return g; if (i.front && u === i.w - 2 && v > i.h * .4) return sh(p, -.4); return flower(u, v, [[2, 3], [i.w - 4, 6], [1, 9]], fl, c === 2 ? '#e0b84a' : p); } }; },
    cnyc1: c => { const p = col('cnyc1', c), g = '#d9a53a'; return { c: p, sleeve: 1, pants: 1, pc: '#4a4f58', hem: 2, shoe: { col: '#3d4246' }, neckC: sh(p, -.12),   // 唐裝外套：立領、三副盤扣、反折的白袖口
      top: (u, v, i) => { if (!i.front) return null; const d = u - i.m; if (v % 3 === 1 && v < i.h - 1) return d === 0 ? '#f6dc8a' : Math.abs(d) <= 2 ? g : null; return d === 0 ? sh(p, -.32) : null; }, arm: (u, v, i) => v >= i.h - 2 ? '#ece4d6' : null }; },
    home6: c => { const p = col('home6', c), pet = c === 1 ? '#f6dc8a' : '#fbf3ec', mid = c === 1 ? '#e08a4a' : '#f0c45a'; return { c: p, sleeve: .5, pants: .5, pc: KHA, hem: 1, shoe: SLP,   // 夏威夷襯衫：翻領、V 領露一點白內衣、大朵的花
      top: (u, v, i) => { if (i.front) { const d = u - i.m; if (v === 0) return Math.abs(d) <= 1 ? '#f6f3ec' : sh(p, .3); if (v === 1) return d === 0 ? '#f6f3ec' : Math.abs(d) <= 2 ? sh(p, .3) : null; const f = flower(u, v, i.w > 7 ? [[1, 3], [i.w - 2, 4], [2, 7]] : [[1, 4], [i.w - 2, 3], [1, 8], [i.w - 2, 7]], pet, mid); return f || (d === 0 ? sh(p, -.34) : null); } return flower(u, v, [[1, 2], [i.w - 2, 4], [2, 7]], pet, mid); },
      arm: (u, v, i) => v === 1 && u === (i.right ? 1 : 0) ? pet : null }; },
    xmasc1: c => { const p = col('xmasc1', c), t = c === 1 ? '#a8342a' : '#4f8a45', y = '#f2d06a', wh = '#f6f3ec'; return { c: p, dup: 0, sleeve: 1, longR: 1, pants: 1, pc: JEAN, hem: 1, shoe: { col: '#8a5a3a' }, neckC: sh(p, .12), roll: 1,   // 醜毛衣：高領、胸口一塊白底聖誕樹、上下一圈白點、袖子黃條、袖口另一種顏色；左手那隻長一截，蓋住手還垂下來
      top: (u, v, i) => { const d = u - i.m; if (v === 1 || v === i.h - 2) return (u + v) % 2 ? wh : null; if (!i.front) return v % 3 === 0 ? sh(p, -.14) : null; const r = v - 2; if (Math.abs(d) <= 2 && r >= 0 && r < 5) { const T = ['..o..', '..t..', '.trt.', 'tytbt', '..n..'][r][d + 2]; return { o: '#e8b83c', t: '#3f8a45', r: '#d8403a', y: y, b: '#4f7fd0', n: '#8a5a36' }[T] || wh; } return null; },
      arm: (u, v, i) => v >= i.h - 2 ? t : v % 3 === 2 ? y : null }; },
    fit1: c => { const [p, pc, sc] = [['#f4efe6', '#46587c', '#f4f1ea'], ['#4c4f5c', '#c5c8d0', '#f4f1ea'], ['#d8553f', '#efe6d4', '#6b4a3a']][c] || ['#f4efe6', '#46587c', '#f4f1ea'], lt = lum(pc) > 180, wt = lum(p) > 200, wb = sh(pc, lt ? -.2 : .14); return { c: p, sleeve: .34, pants: 1, pc, wide: 1, flareAt: 8, fit: 1, thin: 1, shoe: { col: sc, sole: lum(sc) > 200 ? '#a8a49c' : null },   // 短版針織寬褲：合身短袖針織、露一排腰、高腰、褲頭一顆金釦、褲管從大腿下面才散開
      top: (u, v, i) => { const a = i.h > 9 ? 2 : 0; if (v > 4 + a) return v === 5 + a ? i.front && u === i.m ? lt ? '#a87a1e' : '#dcb04a' : wb : pc; if (v === 4 + a) return SKINC; if (v === 3 + a) return sh(p, wt ? -.1 : .16); return i.front && v === 0 && Math.abs(u - i.m) <= 1 ? SKINC : u % 2 && v ? sh(p, wt ? -.045 : .07) : null; }, arm: (u, v, i) => v === i.h - 1 ? sh(p, wt ? -.1 : .16) : null, leg: (u, v) => (u === 1 || u === 4) && v > 1 ? sh(pc, -.09) : null }; },
    // 皮衣敞開、白背心、整排銀腰帶、短褲、長靴
    fit2: c => { const q = PAL.fit2[c]; return { c: q.p, sleeve: 1, pants: .34, pc: q.s, fit: 1, boot: 6, shoe: { col: q.b, sole: lum(q.b) > 180 ? '#a08f78' : null },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 6) return q.s; if (v === 6) return i.front && u === 3 ? sh(q.z, -.35) : q.z; if (v === 5) return q.t; if (!i.front) return v === 4 ? q.z : v === 1 ? sh(q.p, .35) : null; if (a <= 1) return v === 0 ? SKINC : q.t; if (a === 2) return v < 2 ? sh(q.p, .4) : q.z; return v === 4 ? q.z : u === 0 && v > 0 && v < 3 ? sh(q.p, .55) : null; },
      arm: (u, v, i) => v === i.h - 2 ? q.z : !i.right && u === 0 && v > 1 && v < 5 ? sh(q.p, .5) : null,
      leg: (u, v) => v > 4 ? SKINC : null }; },
    // 細肩帶洋裝：領口一道亮邊、腰線深一階、裙襬從第 3 排散開
    fit3: c => { const q = PAL.fit3[c], dot = (u, v) => q.dot && u % 3 === 1 && v % 3 === ((u / 3 | 0) % 2 ? 0 : 2) ? q.dot : null; return { c: q.p, sleeve: .22, thin: 1, fit: 1, skirt: .54, flare: 3, flare2: 5, bell: .45, sitleg: 1, shoe: { col: q.s, slip: 1 },
      top: (u, v) => v === 0 ? u === 1 || u === 5 ? q.p : SKINC : v === 1 ? u === 0 || u === 6 ? SKINC : sh(q.p, .18) : v === 5 ? q.s : v > 3 && v < 7 ? null : dot(u, v), arm: bareArm,
      leg: (u, v, i) => v === i.h - 1 ? sh(q.p, -.2) : i.sit ? null : dot(u, v + 9) || (!q.dot && v > 2 && u % 3 === 2 ? sh(q.p, -.12) : null) }; },
    // 舞台亮片：斜領口，畫面左邊長袖、右邊光手臂；亮片排成固定斜線
    fit4: c => { const q = PAL.fit4[c], sq = (u, v) => (u + v * 2) % 5 === 0 ? sh(q.p, .75) : (u + v * 2) % 5 === 2 ? sh(q.p, .22) : null, k = q.k || q.p; return { c: q.p, sleeve: 1, thin: 1, fit: 1, skirt: .38, flare: 1, sitleg: 1, boot: 6, shoe: { col: q.b, sole: lum(q.b) > 180 ? '#8d93a3' : null },
      top: (u0, v, i) => { const u = i.front ? u0 : 6 - u0; if (v > 5) return k; if (v === 5) return q.e; if (v === 4) return SKINC; const lim = [1, 3, 5, 6][v]; return u > lim ? SKINC : u === lim && v < 3 ? q.e : sq(u, v); },
      arm: (u, v, i) => (i.right === i.front) ? bareArm(u, v, i) : v === 8 ? q.e : sq(u, v + 2),
      leg: (u, v, i) => v === i.h - 1 ? q.e : k === q.p ? sq(u, v + 1) || k : k }; },
    idol7f: c => ({ ...CLOTHES.idol7(c), wide: 0, pants: .34, boot: 6, shoe: { col: '#f0ede8', sole: '#a8a49c' }, leg: (u, v) => v > 4 ? SKINC : null }),   // 團服短褲版：上衣一樣，換短褲和白長靴
    fit5: (c, way) => sporty(c, way),
    // 6 露肩大毛衣
    fit6: c => { const q = PAL.fit6[c], d = sh(q.p, lum(q.p) > 200 ? -.13 : -.22); return { c: q.p, sleeve: 1.15, big: 1, pants: .25, pc: q.q, boot: 2, sock: 3, shoe: { col: q.b },
      top: (u0, v, i) => { const u = i.front ? u0 : 6 - u0; if (v === 0) return u > 2 ? SKINC : u === 2 ? sh(q.p, .3) : null; if (v === 1) return u > 5 ? SKINC : u > 2 ? sh(q.p, .3) : null; if (v === 8) return i.front && (u === 2 || u === 3) ? q.q : u % 2 ? d : null; return v > 2 && u % 3 === 1 ? d : null; },
      arm: (u, v, i) => (i.right === i.front) && v < 2 ? SKINC : (i.right === i.front) && v === 2 ? sh(q.p, .3) : v >= i.h - 2 ? d : null,
      leg: (u, v) => v > 3 ? SKINC : v === 2 ? sh(q.q, .25) : null }; },
    // 7 短裙長靴
    fit7: c => { const q = PAL.fit7[c]; return { c: q.p, sleeve: 1, thin: 1, fit: 1, neckC: sh(q.p, lum(q.p) > 200 ? -.08 : .15), roll: 1, skirt: .38, flare: 1, sitleg: 1, boot: 6, shoe: { col: q.b },
      top: (u, v, i) => v > 6 ? i.front && u === 3 && v === 8 ? q.g : q.q : v === 6 ? sh(q.q, -.25) : null,
      leg: (u, v, i) => v === i.h - 1 ? sh(q.q, -.22) : i.front && u === 4 && v === 1 ? q.g : v === 0 ? null || q.q : q.q,
      acc: ({ px, front, sit }) => { if (sit) return; const m = front ? 1 : -1, fl = sh(q.b, .3); [[3, 0], [4, 1], [4, 2], [4, 3]].forEach(([x, y]) => px(m * x, 4 + y, q.g)); for (let x = 3; x < 7; x++) for (let y = 7; y < 11; y++) px(m * x, y, y < 9 ? fl : (m > 0 ? x === 6 : x === 3) ? sh(q.b, -.2) : q.b); if (front) px(4, 9, q.g); } }; },
    // 8 開衩緞面長裙
    fit8: c => { const q = PAL.fit8[c], hi = sh(q.q, .38); return { c: q.p, sleeve: .22, thin: 1, fit: 1, skirt: .92, slit: 1, bell: .3, sitleg: 1, shoe: { col: q.s },
      top: (u, v, i) => v > 5 ? (u + v === 10 ? hi : q.q) : v === 5 ? sh(q.q, -.25) : v === 0 ? u === 1 || u === 5 ? q.p : SKINC : v === 1 && i.front && u > 1 && u < 5 ? SKINC : null, arm: bareArm,
      leg: (u, v, i) => { if (i.sit) return v > 5 && u === 4 ? sh(q.q, -.3) : v > 1 && u === 1 ? hi : q.q; if (i.front && v > 4) { if (u === 4 || u === 5) return NONE; if (u === 3) return sh(q.q, -.35); } return u === 1 && v < 6 || u === 2 && v > 5 && v < 10 ? hi : q.q; } }; },
    // 9 海邊綁帶裝
    fit9: c => { const q = PAL.fit9[c], fl = (u, v) => flower(u, v, [[1, 1], [5, 3], [2, 5]], q.f, q.m); return { c: q.p, sleeve: .22, thin: 1, fit: 1, neckC: q.p, skirt: .62, flare: 1, bell: .45, sitleg: 1, shoe: { col: sh(q.p, -.1), slip: 1 },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 5) return v === 6 ? sh(q.q, -.2) : fl(u, v - 9 + 2) || q.q; if (v === 5) return q.p; if (v === 4) return SKINC; if (!i.front) return v > 1 ? q.p : v === 0 && a === 1 ? q.p : SKINC; return v === 0 ? a === 1 ? q.p : SKINC : v === 1 ? a <= 1 ? q.p : SKINC : v === 2 && a === 3 ? SKINC : null; }, arm: bareArm,
      leg: (u0, v, i) => { const u = i.front || i.sit ? u0 : i.w - 1 - u0; if (i.sit) return v === i.h - 1 ? sh(q.q, -.2) : fl(u, v) || q.q; const lim = v < 6 ? 9 : v === 6 ? 6 : v === 7 ? 4 : 2; return u > lim ? NONE : u === lim || v === 8 ? sh(q.q, -.2) : fl(u, v) || q.q; },
      straw: c ? q.p : '#fdf6ea', acc: ({ front, head, bare }) => { const s = '#e6c982', b = c ? q.p : '#fdf6ea'; bare(1); for (let x = -4; x <= 3; x++) for (let y = -2; y <= 0; y++) if (!(y === -2 && (x < -2 || x > 1))) head(x, y, y === 0 ? b : x < -2 ? sh(s, .3) : s); for (let x = -7; x <= 6; x++) head(x, 1, x > 3 ? sh(s, -.2) : sh(s, .12)); } }; },
    // 10 星空晚禮服
    fit10: c => { const q = PAL.fit10[c], st = (u, v) => u > 0 && u < 6 && (u * 3 + v * 5) % 11 === 0 ? q.d : null; return { c: q.p, sleeve: 1, thin: 1, fit: 1, skirt: 1, flare: 9, bell: .3, sitleg: 1, hand: q.g, shoe: { col: q.g },
      top: (u0, v, i) => { const u = i.front ? u0 : 6 - u0; if (v < 3) { const lim = [1, 3, 5][v]; return u > lim ? SKINC : u === lim ? sh(q.p, .35) : st(u, v); } return v === 5 ? sh(q.p, -.2) : st(u, v); },
      arm: (u, v, i) => { const b = bareArm(u, v, i); return b === NONE ? NONE : v < 4 ? !v && (i.right !== i.front) ? q.p : SKINC : q.g; },
      leg: (u, v, i) => v % 2 && st(u, v + 9) || (i.sit ? v > 2 && (u === 2 || u === 5) ? sh(q.p, -.26) : null : v > 5 && (u === 1 || u === 5) ? sh(q.p, -.26) : u === 2 ? sh(q.p, .2) : null) }; },
    // 牛仔外套、機場開衫的合身版
    idol4f: c => { const p = col('idol4', c), st = c === 2 ? '#c39a5c' : '#e8c98a', pc = c === 2 ? '#7d8290' : '#a59b78', wh = '#f4f1ea'; return { c: p, sleeve: 1, fit: 1, pants: 1, pc, wide: 1, flareAt: 6, shoe: { col: '#e9e4da', sole: '#a8a49c' },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 5) return pc; if (v === 5) return i.front && !a ? '#dcb04a' : sh(pc, -.25); if (v === 4) return SKINC; if (!i.front) return v === 1 ? st : v === 3 ? sh(p, -.2) : null; if (a <= 1) return v === 0 ? SKINC : wh; if (a === 2 && v < 2) return sh(p, .3); return v === 3 ? sh(p, -.2) : v === 2 ? st : null; }, arm: (u, v, i) => v === i.h - 2 ? st : null,
      leg: (u, v) => (u <= 1 || u >= 4) && v >= 5 && v <= 7 ? sh(pc, v === 5 ? -.3 : -.13) : null }; },
    idol6f: c => { const p = col('idol6', c), dn = '#6d8fb8', wv = sh(p, .4); return { c: p, sleeve: 1, pants: 1, pc: dn, shoe: { col: '#f4f1ea', sole: '#a8a49c' },
      top: (u, v, i) => { const s = i.front ? u : 6 - u; if (v < 7 && s === 6 - Math.round(v * .8)) return BAG; if (i.front && v >= 6 && u <= 1) return v === 7 && u === 1 ? '#e8c04a' : BAG; if (v > 6) return dn; if (v === 6) return i.front && u === 3 ? '#dcb04a' : sh(dn, -.25); if (v === 5) return sh(p, -.16); if (i.front && v === 0 && Math.abs(u - 3) <= 1) return SKINC; if (i.front && u === 3) return v % 2 ? '#fff3cf' : sh(p, -.13); return v === 3 ? u % 3 === 1 ? '#fff3cf' : wv : null; }, arm: (u, v, i) => v === i.h - 1 ? sh(p, -.16) : v === 3 ? wv : null, leg: (u, v) => u === 1 || u === 4 ? sh(dn, .12) : null }; },
    // ---- 時髦款（誰都能穿，照男生的喜好想的）----
    // 捲袖襯衫：解開兩顆釦子、袖子捲到手肘、皮帶亮釦、西裝褲一條褲線
    cool1: c => { const q = PAL.cool1[c], lt = lum(q.p) > 200, hi = sh(q.p, lt ? -.08 : .28), lo = sh(q.p, lt ? -.2 : -.3); return { c: q.p, sleeve: .67, fit: 1, pants: 1, pc: q.q, shoe: { col: q.s },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 6) return q.q; if (v === 6) return i.front && !a ? '#ecc65e' : q.b; if (!i.front) return v === 0 ? hi : v === 2 ? lo : null; if (v === 0) return a < 2 ? SKINC : a === 2 ? hi : null; if (v === 1) return !a ? SKINC : a === 1 ? hi : null; if (!a) return v % 2 ? lt ? '#b9b4a8' : hi : lo; return u === 5 && v === 3 ? lo : null; },
      arm: (u, v, i) => v >= i.h - 1 ? hi : v === i.h - 2 ? lt ? sh(q.p, -.07) : lo : null, leg: (u, v) => u === 1 || u === 4 ? sh(q.q, .16) : null }; },
    // 連身工作服：上半身脫下來，兩隻袖子在腰上打結垂下來；裡面貼身白背心、工作靴
    cool2: c => { const { p, L, M } = PAL.cool2[c], w = '#f3f0e8', Q = { L: L || sh(p, .46), M: M || sh(p, .2), D: sh(p, -.4) }, KNOT = ['..DDD..', '.DLLMD.', '.DLMMD.', 'DLMDLMD', 'DLMDLMD', 'DLMDDLM', 'DLM.DLM', 'DMM.DMM', 'DDD....']; return { c: w, sleeve: 1, fit: 1, pants: 1, pc: p, boot: 2, shoe: { col: '#8a5a3a', sole: '#4a403a' },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 5) return v === 6 ? M || sh(p, .3) : v === 7 && !i.front ? sh(p, .16) : v === 8 && !i.front ? Q.D : p; if (v === 0) return a === 2 ? w : SKINC; if (v === 1) return a === 3 || i.front && a < 2 ? SKINC : w; return v === 2 && a === 3 ? SKINC : null; },
      arm: () => SKINC, leg: (u, v, i) => v > 6 && v < 10 && (u === 0 || u === 5) && !i.sit ? v === 7 ? Q.D : sh(p, .14) : null,
      acc: ({ px, front, sit }) => { if (front) KNOT.slice(0, sit ? 4 : 9).forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') px(x - 3, 5 + y, Q[ch]); })); } }; },
    // 二十七號球衣：無袖寬球衣、及膝寬短褲、白長襪、護腕
    cool3: c => { const q = PAL.cool3[c], N = ['##.###', '.#...#', '##..#.', '#...#.', '##..#.']; return { c: q.p, sleeve: 1, hem: 1, pants: .6, pc: q.p, wide: 1, sock: 4, shoe: { col: '#f4f1ea', sole: q.t },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v === 0) return a === 2 ? q.t : a < 2 && !i.front ? q.t : a === 3 ? SKINC : SKINC; if (v === 1) return i.front && a < 2 ? q.t : a === 3 ? SKINC : null; if (v === 2) return null; if (v === i.h - 1) return q.t; const g = u > 0 && N[v - 3]; return g && g[u - 1] === '#' ? q.t : null; },
      arm: (u, v) => v === 7 ? q.t : SKINC, leg: (u, v, i) => !i.sit && (u < 0 || u > 5) ? q.t : null }; },
    // 長大衣：敞開到膝蓋、高領、窄長褲；coat：坐著的時候照長褲坐，衣襬垂在後面
    cool4: c => { const q = PAL.cool4[c], hi = sh(q.p, .26), lo = sh(q.p, -.24); return { c: q.p, sleeve: 1, pants: 1, pc: q.q, skirt: .62, flare: 5, coat: 1, neckC: q.k, roll: 1, shoe: { col: q.s },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (!i.front) return v === 0 ? hi : null; if (a < 2) return v > 6 ? q.q : q.k; if (a === 2) return v < 4 ? hi : lo; return null; }, arm: (u, v, i) => v === i.h - 2 ? lo : null,
      leg: (u, v, i) => { if (i.w < 5) return i.sit && v < 5 && u !== 2 && u !== 3 ? v === 4 ? lo : q.p : null; const a = Math.abs(u - i.m); if (i.front) return a < 2 ? NONE : a === 2 ? lo : v === 3 && a === 3 ? lo : null; return !a && v > 1 ? sh(q.p, -.36) : null; },
      acc: ({ sit, back }) => { if (sit) for (let y = 9; y < 13; y++) for (let x = 0; x < (y < 12 ? 4 : 3); x++) back(x, y, y === 12 || x === 3 ? lo : x ? q.p : sh(q.p, -.1)); } }; },
    // ---- 大膽款（服裝設計師 2026-12-24）：靠亮片、顏色、靴子、外套；裙子坐著一律蓋滿大腿，布料都不透 ----
    // 音樂祭：鉤織短上衣、露腰、大顆的皮帶釦、牛仔短褲、流蘇牛仔靴（不戴帽子，使用者 2026-12-24）
    bold1: c => { const q = PAL.bold1[c], d = sh(q.p, -.2), lt = '#c08a3c', dk1 = sh(q.h, -.3); return { c: q.p, sleeve: .22, thin: 1, fit: 1, pants: .25, pc: q.q, boot: 6, shoe: { col: q.h, sole: dk1 }, arm: bareArm,
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 5) return i.front && a < 2 && v === 6 ? a ? G : '#fff3c4' : v === 6 ? q.h : q.q; if (v > 2) return SKINC; if (v === 0) return a === 2 ? q.p : SKINC; if (!i.front) return v === 2 ? q.p : SKINC; return v === 1 ? a < 3 ? q.p : SKINC : u % 2 ? d : null; },
      leg: (u, v, i) => v > 3 ? SKINC : v === 2 ? u % 2 && !i.sit ? '#f3f0e8' : sh(q.q, .3) : null,
      bootc: (u, v) => v === 0 ? lt : v === 1 ? u ? lt : dk1 : v === 2 && u || v === 4 && !u ? dk1 : null }; },
    // 露背掛脖洋裝
    bold2: c => { const q = PAL.bold2[c]; return { c: q.p, sleeve: .22, thin: 1, fit: 1, neckC: q.p, skirt: .7, sitleg: 1, bell: .3, shoe: { col: q.s, slip: 1 }, arm: bareArm,
      top: (u, v, i) => { const a = Math.abs(u - 3); if (!i.front) return v < 5 ? v === 1 && a < 3 || v === 0 && a === 1 ? q.p : SKINC : v === 5 ? sh(q.p, .2) : null; return v === 0 ? a <= 1 ? q.p : SKINC : v === 1 ? a <= 2 ? q.p : SKINC : v === 5 ? sh(q.p, lum(q.p) > 200 ? -.12 : -.22) : null; },
      leg: (u, v, i) => v === i.h - 1 ? sh(q.p, lum(q.p) > 200 ? -.12 : -.2) : !i.sit && u === 2 && v < 7 ? sh(q.p, .22) : null }; },
    // 緞面襯衫開三顆釦
    bold3: c => { const q = PAL.bold3[c], hi = sh(q.p, .34); return { c: q.p, sleeve: 1, hem: 1, pants: 1, pc: q.q, shoe: { col: q.s },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v === i.h - 1) return sh(q.p, -.2); if (!i.front) return v === 0 ? hi : u + v === 8 ? hi : null; const n = v < 3 ? 1 : v < 5 ? 0 : -1; if (a <= n) return v === 3 && a === 0 ? '#fbe08a' : v === 4 ? SKIND : SKINC; if (a === n + 1 && v < 5) return hi; if (a === 0) return v % 2 ? sh(q.p, .5) : sh(q.p, -.25); return u + v === 8 ? hi : null; },
      arm: (u, v, i) => v === i.h - 1 ? sh(q.p, -.2) : v === 3 || v === 4 && u === 0 ? sh(q.p, .24) : null }; },
    // 流蘇亮片短洋裝
    bold4: c => { const q = PAL.bold4[c], sq = seq(q); return { c: q.p, sleeve: .22, thin: 1, fit: 1, skirt: .46, flare: 2, sitleg: 1, bell: .3, shoe: { col: q.s, slip: 1 }, arm: bareArm,
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v === 0) return a === 2 ? q.p : SKINC; if (v === 1) return a === 3 ? SKINC : i.front ? q.n || q.e : a === 2 ? q.p : SKINC; if (!i.front && v === 2) return a <= 1 ? SKINC : q.p; return sq(u, v); },
      leg: (u, v, i) => { const f = q.f || sh(q.p, .3); if (i.sit) return v === i.h - 1 ? u % 2 ? NONE : q.e : v === i.h - 2 ? u % 2 ? q.p : f : sq(u, v + 9); return v > i.h - 4 ? u % 2 ? v === i.h - 1 ? NONE : q.p : v === i.h - 1 ? q.e : f : sq(u, v + 9); } }; },
    // 亮片西裝：裡面不穿、扣一顆釦，深 V 只露中間一條（兩邊外套蓋住胸口，誰穿都一樣）、一顆金墜子
    bold5: c => { const q = PAL.bold5[c], sq = seq(q); return { c: q.p, sleeve: 1, hem: 2, pants: 1, pc: q.q, shoe: { col: '#363a45' },
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v === i.h - 1 && a) return sh(q.p, -.22); if (!i.front) return v === 0 ? q.l : sq(u, v); if (v > 6) return a === 0 ? q.q : sq(u, v); if (v === 6) return a === 0 ? '#fff6dc' : sq(u, v); const n = v < 2 ? 1 : 0; return a <= n ? v === 1 && !a ? '#f2cf6a' : SKINC : a === n + 1 ? q.l : sq(u, v); },
      arm: (u, v, i) => v === i.h - 1 ? q.l : sq(u + (i.right ? 9 : 0), v + 3) }; },
    // 巡迴 T 恤：長版、下面網襪配短靴。bare(u, v, 膚色)：光腿每一顆畫什麼
    bold6: c => { const q = PAL.bold6[c], wt = lum(q.p) > 200, d = sh(q.p, wt ? -.13 : -.2); return { c: q.p, sleeve: .55, big: 1, skirt: .38, sitleg: 1, boot: 2, shoe: { col: q.b, sole: '#6b6f7c' }, bare: NET,
      top: (u, v, i) => { if (v === 0 && Math.abs(u - 3) <= 1) return SKINC; if (!i.front) return null; const T = ['.kkk.', '.kkk.', '.kkk.', '.....', 'kkkkk'][v - 2]; return T && T[u - 1] === 'k' ? q.k : null; },
      arm: (u, v, i) => v === i.h - 1 ? d : null, leg: (u, v, i) => v === i.h - 1 ? d : null }; },
    // 大開口背心配破洞牛仔褲
    bold7: c => { const q = PAL.bold7[c], wt = lum(q.p) > 200, d = sh(q.p, wt ? -.13 : -.2); return { c: q.p, sleeve: 1, hem: 1, pants: 1, pc: q.q, shoe: { col: q.s, sole: '#a8a49c' }, arm: (u, v) => v === 7 ? '#474b58' : SKINC,
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v === i.h - 1) return d; if (v === 0) return a === 2 ? q.p : SKINC; if (v === 1) return i.front ? a === 2 ? q.p : SKINC : a < 3 ? q.p : SKINC; if (v < 5) return a === 3 ? SKINC : null; return null; },
      leg: (u, v, i) => i.sit ? v === 5 && u % 3 < 2 ? SKINC : null : !i.front ? null : v === 7 && u < 2 || v === 8 && u === 1 || v === 9 && u > 3 || v === 8 && u === 4 ? SKINC : v === 6 && u < 2 || v === 10 && u > 3 ? sh(q.q, .4) : null }; },
    // 亮片長禮服：細肩帶、一整件亮片、衩開到大腿上段（坐著不畫開衩、蓋滿大腿）
    bold8: c => { const q = PAL.bold8[c], sq = seq(q); return { c: q.p, sleeve: .22, thin: 1, fit: 1, skirt: .92, slit: 1, bell: .3, sitleg: 1, shoe: { col: q.s, slip: 1 }, arm: bareArm,
      top: (u, v, i) => { const a = Math.abs(u - 3); return v === 0 ? a === 2 ? q.n || q.e : SKINC : v === 1 ? a === 3 ? SKINC : i.front ? q.n || q.e : q.p : v === 5 ? sh(q.p, -.25) : sq(u, v); },
      leg: (u, v, i) => { if (!i.sit && i.front && v > 1) { if (u === 4 || u === 5) return NONE; if (u === 3) return sh(q.p, -.35); } return v === i.h - 1 ? q.e : i.sit && v % 2 ? null : sq(u, v + 9); } }; },
    // 衝浪短褲：無袖防磨衣、及膝衝浪褲、肩上一條條紋毛巾
    bold9: c => { const q = PAL.bold9[c], hi = sh(q.n, .3); return { c: q.n, sleeve: 1, fit: 1, pants: .46, pc: q.p, shoe: { col: '#6b4a3a', slip: 1 }, arm: () => SKINC,
      top: (u, v, i) => { const a = Math.abs(u - 3); if (v > 6) return v === 7 ? i.front && !a ? q.w : sh(q.p, -.2) : a === 3 ? q.w : q.p; if (v === 0) return a === 2 ? hi : SKINC; if (v === 1) return a === 3 ? SKINC : i.front && a < 2 ? hi : null; return a === 2 ? hi : null; },
      leg: (u, v, i) => v > 5 ? SKINC : v === 5 ? sh(q.p, -.2) : !i.sit && (u === 0 || u === 5) ? q.w : q.p,
      acc: ({ px, front }) => { for (let y = 0; y < (front ? 7 : 4); y++) for (let x = 0; x < 3; x++) px((front ? 2 : -4) + x, y, y % 3 === 2 ? x === 2 ? sh(q.t, -.2) : q.t : x === 2 ? '#c9c2b4' : '#f8f5ee'); } }; },
    plush1: () => ({ c: col('plush1', 0), plush: 'nugget' }),
    // wide 寬褲、big 袖子寬一顆（衣服比人大）、boot 靴子到小腿第幾排、sock 襪子、flare 裙襬張開、sitleg 坐著的時候整片裙子都問 leg
    idol1: c => { const p = col('idol1', c), g = c === 1 ? '#e8edf6' : '#dcb04a', w = c ? '#f6f3ec' : '#5b6072', pc = c ? '#eae6e0' : '#5c6172', dot = c ? sh(p, .75) : '#f4d684', sq = (u, v) => (u + v * 2) % 5 === 0 ? dot : null; return { c: p, sleeve: 1, pants: 1, pc, wide: 1, shoe: { col: '#f0ede8' }, neckC: w,   // 亮片短外套：只到腰、敞開、亮片排成斜的、肩章和一圈亮邊、高腰寬褲
      top: (u, v, i) => { const d = Math.abs(u - i.m); if (v > 6) return v === 8 ? g : v === 7 ? w : pc; if (v === 6) return i.front && d <= 1 ? w : g; if (i.front) { if (d <= 1) return w; if (d === 2) return g; } return sq(u, v); }, arm: (u, v, i) => v <= 1 || v === i.h - 1 ? g : sq(u + (i.right ? 9 : 0), v + 3), leg: (u, v) => u === 2 || u === 3 ? sh(pc, -.1) : null }; },
    idol2: c => { const p = col('idol2', c), t = '#f4f1ea', b = '#7fa3cc', pc = '#5a6480'; return { c: p, sleeve: 1.1, pants: 1, pc, wide: 1, big: 1, hem: 2, shoe: { col: '#f0ede8' }, neckC: t, roll: 1, towel: 1, side: t,   // 練習生：大一號的大學 T、胸口貼一張名牌、毛巾掛脖子（左長右短）、運動褲側邊白線
      top: (u, v, i) => { const d = u - i.m, a = Math.abs(d); if (v === i.h - 1) return sh(p, -.16); if (!i.front) return v < 2 ? t : null; if (v >= 4 && v <= 7 && a <= 2) return v === 4 ? '#e8834a' : v === 6 && a <= 1 ? '#4a4f5c' : '#fffdf8'; if (v === 0 && a <= 2) return t; if (d === -3 && v > 0 && v < 5) return v === 3 ? b : t; if (d === 3 && v > 0 && v < 3) return v === 2 ? b : t; return null; }, arm: (u, v, i) => v === i.h - 1 ? sh(p, -.16) : null }; },
    idol3: c => uniform(c), idol3b: c => uniform(c, 1),
    idol4: c => { const p = col('idol4', c), st = c === 2 ? '#c39a5c' : '#e8c98a', pc = c === 2 ? '#7d8290' : '#a59b78', ch = '#e8ebf0'; return { c: p, sleeve: 1.1, pants: 1, pc, wide: 1, big: 1, hem: 2, shoe: { col: '#e9e4da' }, neckC: '#f4f1ea',   // 寬牛仔外套：敞開、裡面白 T、橘黃車線、胸前口袋；工作褲有側袋、垂一條鏈子
      top: (u, v, i) => { const d = u - i.m, a = Math.abs(d); if (v === i.h - 1) return i.front && !a ? '#f4f1ea' : sh(p, -.18); if (!i.front) return v === 2 ? st : null; if (a === 0) return v === 4 ? '#d8584a' : '#f4f1ea'; if (a === 1) return v < 2 ? sh(p, .3) : v < 9 ? '#f4f1ea' : sh(p, -.14); if (v === 4 && a > 1) return st; if (v === 5 && a === 2) return ch; return null; }, arm: (u, v, i) => v === i.h - 2 ? st : null,
      leg: (u, v, i) => { if (i.front && !i.sit) { if (u === 3 && v === 2 || u === 4 && v === 3 || u === 5 && (v === 4 || v === 2)) return '#f6f8fb'; if (u === 3 && v === 3 || u === 4 && v === 4) return sh(pc, -.4); } return (u <= 1 || u >= 4) && v >= 4 && v <= 6 ? sh(pc, v === 4 ? -.3 : -.13) : null; } }; },
    idol5: c => { const p = col('idol5', c), z = c === 2 ? '#c39a4c' : '#e8ecf2', wh = c === 2 ? '#5b6072' : '#f6f3ec', pc = c === 2 ? '#8a7a66' : '#8b90a0', bt = c === 2 ? '#7a5a42' : '#474b58'; return { c: p, sleeve: 1, pants: 1, pc, boot: 5, shoe: { col: bt }, neckC: wh,   // 亮面短皮衣：敞開露白 T、左右兩條銀拉鍊、反光集中在左肩、一整排銀腰帶、灰褲子、靴子
      top: (u, v, i) => { const d = u - i.m, a = Math.abs(d); if (v > 6) return v === 7 ? wh : v === 8 ? z : pc; if (!i.front) return v === 1 ? sh(p, .4) : v === 6 ? sh(p, -.2) : null; if (a <= 1) return wh; if (a === 2) return v < 3 ? sh(p, .42) : z; return u === 0 && v > 1 && v < 4 ? sh(p, .6) : null; },
      arm: (u, v, i) => v === i.h - 2 ? z : !i.right && u === 0 && v > 1 && v < 5 ? sh(p, .6) : null }; },
    idol6: c => { const p = col('idol6', c), wh = '#fbf7f0', pc = '#eee6d6', wv = sh(p, .4); return { c: p, sleeve: 1.15, pants: 1, pc, wide: 1, big: 1, hem: 2, shoe: { col: c === 0 ? '#f0c6cf' : '#cdb9e2' }, neckC: wh,   // 粉彩毛衣開衫：V 領露白襯衫、三顆扣子、胸口一圈小花、袖子蓋到手背、斜背一個小包
      top: (u, v, i) => { const s = i.front ? u : 6 - u; if (v < 9 && s === 6 - Math.round(v * .7)) return BAG; if (i.front && !i.sit && v >= 8 && v <= 11 && u <= 2) return v === 9 && u === 1 ? '#e8c04a' : BAG; const d = u - i.m, a = Math.abs(d); if (v === i.h - 1) return sh(p, -.13); if (i.front) { if (a <= 1 - (v >> 1) || !a && v < 4) return wh; if (!a) return v % 3 === 2 ? '#fff3cf' : sh(p, -.13); if (a === 2 - (v >> 1) && v < 4) return sh(p, -.13); } return v === 5 ? (u % 3 === 1 ? '#fff3cf' : wv) : v === 4 || v === 6 ? u % 3 === 1 ? wv : null : null; }, arm: (u, v, i) => v >= i.h - 2 ? sh(p, -.13) : v === 5 ? wv : null, leg: (u, v) => u === 1 && v > 1 || u === 4 && v > 1 ? sh(pc, -.07) : null }; },
    idol7: c => { const A = col('idol7', c), g = '#d9ac48', pc = '#474d63'; return { c: '#f2efe8', sleeve: 1, pants: 1, pc, wide: 1, shoe: { col: '#f0ede8' }, neckC: g,   // 團服：白短外套、金肩章；斜背帶、腰邊、袖口三處換應援色
      top: (u, v, i) => { const d = u - i.m; if (v > 6) return v === 7 ? A : v === 8 ? g : pc; if (v === 6) return g; if (!i.front) return v === 2 ? A : null; if (u === 5 - v || u === 6 - v) return A; return !d && v % 2 ? g : null; }, arm: (u, v, i) => v <= 1 ? g : v === i.h - 1 ? A : null }; },
  };

  // ---------- 畫一個人 ----------
  // 身形：頭小、身體短、腿長（約 3.5 頭身），總高度跟雇員一樣。身體 v0～8（第 T0 排起）、腿 r0～14（第 L0 排起，最後兩排是鞋子）。合身的衣服自己寫 fit，v4～5 收一顆
  const H = 35, T0 = 11, T1 = 19, HW = 3, NECK = 10, AN = 9, AW = 2, L0 = 20, LN = 15, PW = 3, SW = 2, TH = 5, SN = 8, KN = 6;   // 身高、身體從第幾排到第幾排和半寬、脖子、袖子長寬、腿從第幾排和幾排、褲管和光腿多寬、坐著的大腿和小腿、膝蓋往前幾顆
  const SOCK = '#f4f1ea';
  const cache = new Map();
  function pixels(who, wear, o = {}) {
    const [wk, wc, way = 0] = Array.isArray(wear) ? wear : [wear, 0], dir = o.dir | 0, step = o.step | 0, sit = !!o.sit, id = [who.iris, who.hs, who.hair, who.skin, wk, wc, way, dir, step, sit].join('|'); if (cache.has(id)) return cache.get(id);
    const C = (CLOTHES[wk] || CLOTHES.base)(wc | 0, way), front = dir < 2, flip = dir === 1 || dir === 2, cells = new Map(), key = (x, y) => y * 64 + x + 1000, skin = who.skin, K = skinOf(skin), plush = C.plush;
    const put = (x, y, part, c0, fx, ol) => { if (c0 === NONE) return; const c = c0 === SKINC ? skin : c0 === SKIND ? K.k : c0; return cells.set(key(x + XO, y), { x: x + XO, y, part, c, fx: !!fx, ol }); }, get = (x, y) => cells.get(key(x + XO, y)), fd = v => flip ? -v : v;   // 身體用畫面座標；只有「朝哪邊」的東西（頭、腳尖、跨步）先翻
    let XO = 0;   // 坐著的時候：上半身往後（坐在椅面上）、小腿往前，中間大腿斜斜接起來
    const drop = sit ? LN - TH - SN - 1 : step % 2 ? 1 : 0, ty = y => y + drop, DUP = sit ? C.dup == null ? 2 : C.dup : 99, tv = v => v > DUP ? v - 1 : v, near = flip ? 0 : 1;   // drop：上半身往下幾顆；near：靠鏡頭的那隻腳

    // ---- 腿、鞋 ----
    const legX = (k, w) => k ? CX + 1 : CX - w, info = (w, h, x) => ({ front, w, h, m: (w - 1) / 2, right: x > CX });   // k 0 左腿、1 右腿（中間空一顆）
    const legPath = (k, v) => { const t = v / (LN - 1), s = k === near ? -1 : 1; if (step % 2) return [Math.round(fd(s > 0 ? -2.6 : 2.4) * t * (C.skirt > .8 ? .55 : 1.35)), 0]; if (step === 2 && s < 0) return [Math.round(fd(1.2) * t), -Math.round(1.6 * t)]; return [0, 0]; };
    const shoeAt = (x, y, k, w) => { const s = C.shoe || SLP, sl = s.slip && !plush, c = plush ? C.c : s.col, tip = flip ? x + w : x - 1; for (let u = 0; u < w; u++) { put(x + u, y - 1, 'shoe' + k, sl ? skin : c); put(x + u, y, 'shoe' + k, s.sole && !plush ? s.sole : c); } put(tip, y, 'shoe' + k, sl ? skin : s.sole && !plush ? s.sole : c); if (sl) { const m = flip ? x + w - 1 : x; put(m, y - 1, 'shoe' + k, c); if (w > 2) put(flip ? m - 1 : m + 1, y - 1, 'shoe' + k, c); } };   // 拖鞋：腳背露出來、一條帶子、腳趾
    if (sit) { const skirt = C.coat ? 0 : C.skirt, y0 = H - SN - TH, KNEE = -KN, cv = plush || C.pants > .7, w = cv ? PW : SW;
      XO = fd(2); [1 - near, near].forEach(k => { const x = legX(k, w), lo = k === near ? 1 : 0, c0 = plush || skirt ? C.c : C.pants ? C.pc : skin;   // 靠鏡頭那隻腳低一顆
        for (let v = 0; v <= TH; v++) { const d = Math.round(fd(KNEE) * v / TH), n = PW; if (!skirt) for (let u = 0; u < n; u++) put(x + u + d, y0 + v + lo - 1, 'leg' + k, C.leg && !plush ? C.leg(u + (k ? PW : 0), v + 1, { ...info(n, 12, x), sit: 1 }) || c0 : c0); }
        const kx = x + fd(KNEE), y1 = y0 + TH + lo, cl = cv ? SN - 2 : 0; for (let v = 0; v < SN - 2; v++) for (let u = 0; u < w; u++) put(kx + u, y1 + v, 'leg' + k, C.boot && v >= SN - 2 - C.boot + 1 ? C.bootc && C.bootc(k ? u : w - 1 - u, v) || C.shoe.col : v < cl ? C.leg && !plush ? C.leg(u + (k ? PW : 0), v + 5, info(w, 5 + cl, x)) || c0 : c0 : C.sock && v >= SN - 2 - C.sock ? SOCK : C.bare ? C.bare(u, v + 6, K) : skin); if (C.wide && cv) for (let v = 1; v < SN - 2; v++) put(kx + (k ? w : -1), y1 + v, 'leg' + k, C.side || C.leg && C.leg(k ? 6 : -1, v + 5, info(w, 5 + cl, x)) || C.pc); shoeAt(kx, y1 + SN - 2, k, w); });
      if (skirt) { const mini = C.skirt < .45 || C.sock, B = mini ? C.sock ? TH : TH - 1 : TH + Math.round((SN - 2) * C.skirt), i = { ...info(HW * 2 + 1, B, CX), front: false, sit: 1 }, sx = v => Math.round(fd(KNEE) * Math.min(1, v / (TH - 1.5)));   // 短裙蓋滿大腿、膝蓋露出來；長裙到膝蓋再往下垂。整片連著，中間不能有縫，不然像褲子
        if (mini) [1 - near, near].forEach(k => { const x = legX(k, SW), lo = k === near ? 1 : 0; for (let v = 1; v <= TH; v++) for (let u = 0; u < PW; u++) put(x + u + sx(v), y0 + v + lo - 1, 'leg' + k, C.bare ? C.bare(u, v, K) : skin); });
        if (mini) for (let v = 0; v <= B; v++) for (let u = -1; u <= HW * 2 + 1; u++) { if ((u < 0 || u > HW * 2) && v < 2) continue; const x = CX - HW + u, lo = (near ? x > CX : x < CX) ? 1 : 0, q = v > 1 ? v - lo : v; if (q < B) put(x + sx(v), y0 + v - 1, 'leg', (C.sitleg || q > TH + 1) && C.leg(Math.max(0, Math.min(6, u)), q, i) || C.c); }
        else for (let v = 0, up = C.bell > .4; v < B - (up ? 1 : 0); v++) { const q = v === B - (up ? 2 : 1) ? B - 1 : v, e = fd(-1), back = C.bell ? Math.round(KN * Math.min(1, v / (TH - 1.5)) * C.bell) : 0, f = v >= TH ? 1 : 0; for (let t = -f; t <= HW * 2 + f + back; t++) put(CX + e * HW + sx(v) - e * t, y0 + v - 1, 'leg', (C.sitleg || v > TH + 1) && C.leg(e < 0 ? Math.max(0, Math.min(6, t)) : 6 - Math.max(0, Math.min(6, t)), q, i) || C.c); } }
    } else {
      [near, 1 - near].forEach(k => { const long = plush ? 1 : C.pants || 0, n = Math.round((LN - 2) * long); let last = [0, 0];
        for (let v = step % 2 ? 1 : 0; v < LN - 2; v++) { const cover = v < n, w = cover ? PW : SW, x = legX(k, w), [dx, dy] = last = legPath(k, v); for (let u = 0; u < w; u++) put(x + u + dx, L0 + v + dy, 'leg' + k, cover ? (C.leg && !plush && !C.skirt && C.leg(u + (k ? PW : 0), v, info(w, LN - 2, x)) || (plush ? C.c : C.pc)) : C.sock && v >= LN - 2 - C.sock ? SOCK : C.bare ? C.bare(u, v, K) : skin); if (C.boot && v >= LN - 2 - C.boot) for (let u = 0; u < w; u++) put(x + u + dx, L0 + v + dy, 'boot' + k, C.bootc && C.bootc(k ? u : w - 1 - u, v - LN + 2 + C.boot) || (v === LN - 2 - C.boot ? sh(C.shoe.col, .3) : C.shoe.col)); if (C.wide && cover && v > (C.flareAt ? C.flareAt - 1 : 2)) put(x + dx + (k ? w : -1), L0 + v + dy, 'leg' + k, C.side || C.leg && C.leg(k ? 6 : -1, v, info(w, LN - 2, x)) || C.pc); }
        const w = plush || long > .7 ? PW : SW; shoeAt(legX(k, w) + last[0] + (!step && !plush && k === near ? k * 2 - 1 : 0), H - 1 + (step === 2 ? last[1] : step % 2 && (fd(last[0]) > 0) === (step === 1) ? -1 : 0), k, w); });
      if (C.skirt) { const n = Math.round((LN - 1) * C.skirt) - (step % 2 && C.skirt > .95 ? 1 : 0), spread = step % 2 && !C.slit ? 1 : 0; for (let v = 0; v < n; v++) { const w = HW + (C.flare ? v >= Math.max(2, C.flare) ? C.flare2 && v >= C.flare2 ? 2 : 1 : 0 : v > n * .6 ? spread : 0); for (let x = CX - w; x <= CX + w; x++) put(x, ty(L0) + v, 'tor', C.leg(x - CX + w, v, info(w * 2 + 1, n, x)) || C.c); } }
    }

    if (!plush) {
      // ---- 身體、袖子、手 ----
      const th = T1 - T0 + 1 + (sit ? 0 : C.hem || 0), ex = sit ? 1 : 0;   // 坐著上半身多一排：重複第 DUP 排，圖案才不會跑掉
      for (let x = CX - 1; x <= CX + 1; x++) put(x, ty(NECK), 'neck', skin);
      for (let v0 = 0; v0 < th + ex; v0++) for (let x = CX - HW, v = tv(v0); x <= CX + HW; x++) { if (Math.abs(x - CX) === HW && C.fit && (v === 4 || v === 5)) continue; put(x, ty(T0) + v0, 'tor', (C.top && C.top(x - CX + HW, v, { ...info(HW * 2 + 1, th, CX), sit })) || C.c); }
      if (C.neckC) { const r = C.roll ? 2 : 1; for (let x = CX - r; x <= CX + r; x++) if (!(front && r > 1 && x - CX === fd(2))) put(x, ty(NECK), 'col', C.neckC); }
      [0, 1].forEach(k => { const long = C.longR && k === (front ? 1 : 0) ? AN + 6 : 0, n = long || Math.max(1, Math.round(AN * (C.sleeve == null ? 1 : C.sleeve))), sw = step % 2 && !long && (k !== near) === (step === 1) ? 1 : 0;   // 走路：一隻手往前擺一顆
        const X0 = k ? CX + HW + 1 : CX - HW - AW, tot = sit && !long ? AN : Math.max(AN, n), rim = k ? AW - 1 : 0;
        for (let v = 0; v < tot; v++) for (let u = 0; u < AW; u++) { if (!v && u === rim || C.thin && v >= n && u !== rim) continue;   // 肩膀圓一點
          put(X0 + u + (sw && v > (C.thin ? 5 : AN / 2) ? fd(-1) : 0), ty(T0) + v, 'arm' + k, v < n ? (C.arm && C.arm(u, v, info(AW, n, X0)) || C.c) : skin); }
        if (C.big) for (let v = C.bigAt || 2; v < n - (C.cuff || 0); v++) put((k ? X0 + AW : X0 - 1) + (sw && v > AN / 2 ? fd(-1) : 0), ty(T0) + v, 'arm' + k, C.arm && C.arm(k ? AW - 1 : 0, v, info(AW, n, X0)) || C.c);   // 衣服比人大：袖子寬一顆
        if (!long && !sit) for (let v = 0; v < 2; v++) for (let u = 0; u < AW; u++) { if (C.thin ? u !== rim : v && u === rim) continue; put(X0 + u + (sw ? fd(-1) : 0), ty(T0) + tot + v, 'hand' + k, C.hand || skin); } });
      if (sit && !(C.longR && near === (front ? 1 : 0))) { const x = near ? CX + HW + 1 : CX - HW - AW, y = ty(T0) + AN; for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) put(x + u + fd(-1 - v), y + v, 'hand' + near, C.hand || skin); }   // 坐著只畫靠鏡頭的手，從袖口接下來放在腿上
      headCells(who, front, flip).forEach(q => put(CX + q.x, ty(q.y), q.part, q.c, 1, q.o));
      if (C.acc) C.acc({ front, sit, px: (x, y, c) => put(CX + x, ty(T0 + y) + (y > DUP ? 1 : 0), 'acc', c, 1), back: (x, y, c) => put(CX + fd(x + .5) - .5, ty(T0 + y) + (y > DUP ? 1 : 0), 'acc', c, 1), head: (x, y, c) => put(CX + fd(x), ty(y), 'acc', c, 1), cells, bare: y => cells.forEach((c, k) => { if (c.part === 'hair' && c.y < ty(y)) cells.delete(k); }) });   // 配件：px、back 從肩膀那排算起（back 會跟著朝向翻面），head 從頭頂算起
    } else {
      // ---- 布偶裝：從頭到大腿一整塊，臉從洞裡露出來；雞塊自己的臉在胸口 ----
      const p = C.c, R = 7, top = 1, n = T1 + (sit ? 2 : 3), crumb = (x, y) => { const h = hash(x, y); return h > .93 ? sh(p, .4) : h < .08 ? sh(p, -.24) : p; };
      const half = v => { const t = v / n, a = t < .22 ? Math.sqrt(1 - ((.22 - t) / .24) ** 2) : t > .8 ? Math.sqrt(1 - ((t - .8) / .3) ** 2) : 1; return Math.round((R - (t > .28 && t < .42 ? .8 : 0) + (t > .5 ? .6 : 0)) * a); };   // 上窄下寬、腰有一點凹，歪歪的一塊
      for (let v = 0; v <= n; v++) { const w = half(v); for (let x = CX - w; x <= CX + w; x++) put(x, ty(top + v), 'plush', crumb(x, top + v)); }
      [0, 1].forEach(k => { for (let v = 0; v < 6; v++) for (let u = 0; u < 3; u++) { if ((v === 0 || v === 5) && u === (k ? 2 : 0)) continue; put(k ? CX + R + u : CX - R - u, ty(15) + v + (step % 2 && k === (step === 1 ? 0 : 1) ? -1 : 0), 'arm' + k, crumb(u * 7 + k, v + 30)); } });
      if (front) { const fcx = fd(-1), inn = (x, y, r = 1) => ((x - fcx) / 5.4) ** 2 + ((y - 6.6) / 4.9) ** 2 <= r;
        for (let y = 0; y < 14; y++) for (let x = -8; x <= 8; x++) if (inn(x, y)) put(CX + x, ty(y), 'face', K.k, 1); else if (inn(x, y, 1.45)) put(CX + x, ty(y), 'rim', mix(p, '#fff2cc', .5), 1);   // 洞口一圈亮一點的邊
        headCells({ ...who, hs: 'none' }, true, flip, inn).forEach(q => put(CX + q.x, ty(q.y), q.part, q.c, 1));
        const HC = hairOf(who.hair); for (let y = 0; y < 5; y++) for (let x = -8; x <= 8; x++) if (inn(x, y)) { const e = fd(x - fcx); if (y < 4 || e !== -2 && e !== 2) put(CX + x, ty(y), 'hair', y === 4 || !inn(x + 1, y) ? HC.d : y === 3 && x - fcx < 1 && x - fcx > -4 ? HC.H : HC.h, 1); }   // 帽子裡面不管什麼髮型都是一整片瀏海
        const ey = 16, ex = 3; [-ex, ex].forEach(dx => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) put(CX + fcx + dx + (dx < 0 ? a : a - 1), ty(ey + b), 'plush', a === 0 && b === 0 ? '#ffffff' : '#3a3230', 1); });   // 雞塊的臉：兩顆圓眼睛、腮紅、笑開的嘴
        [-ex - 1, ex + 1].forEach(dx => put(CX + fcx + dx, ty(ey + 2), 'plush', '#e8926e', 1)); for (let x = -1; x <= 1; x++) put(CX + fcx + x, ty(ey + 2), 'plush', '#8a2f26', 1); put(CX + fcx, ty(ey + 3), 'plush', '#d8604e', 1); }
    }

    // ---- 打光：每一塊的左邊、上緣亮一階，右邊、下緣暗一階（光從左上來）；描邊用旁邊那顆的深色 ----
    XO = 0;
    const same = (c, x, y) => { const g = get(x, y); return g && g.part === c.part; }, out = [];
    cells.forEach(c => { let q = c.c; if (!c.fx) { const L = !same(c, c.x - 1, c.y), U = !same(c, c.x, c.y - 1), R = !same(c, c.x + 1, c.y), D = !same(c, c.x, c.y + 1), wt = lum(q) > 215;
        if (q === skin) { q = c.part === 'neck' || R || D && c.part.startsWith('hand') ? K.k : L ? K.l : K.b; c.ol = K.o; } else if (R || D) q = sh(q, wt ? -.13 : -.18); else if (L || U) q = sh(q, wt ? .3 : .16); }
      out.push([c.x - CX, c.y - H + 1, dk(q), 0]); });
    const seen = new Map(); cells.forEach(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const k = key(c.x + u, c.y + v); if (cells.has(k)) return; const q = dk(c.ol || (lum(c.c) > 200 ? mix(c.c, '#6e5140', .46) : sh(c.c, -.5))), o2 = seen.get(k); if (!o2 || lum(q) < lum(o2[2])) seen.set(k, [c.x + u - CX, c.y + v - H + 1, q, 0]); }));
    // 四邊都被圍住的單顆空格（手和裙襬中間）補成描邊色，不然會像破一個洞
    const all = k => seen.get(k) || cells.has(k), fill = new Map(); seen.forEach((q, k) => [1, -1, 64, -64].forEach(d => { const t = k + d; if (all(t) || ![1, -1, 64, -64].every(e => all(t + e))) return; fill.set(t, [q[0] + (Math.abs(d) === 1 ? d : 0), q[1] + (Math.abs(d) === 64 ? d / 64 : 0), q[2], 0]); }));
    const res = [...seen.values()].concat([...fill.values()], out); cache.set(id, res); return res;
  }

  // ---------- 大頭照（「打扮」畫面、對話框用）：64×64 顆，正面，只到胸口 ----------
  // portrait(who, wear, mood) → [[x, y, 顏色]]；mood：'normal' 平常、'smile' 笑、'close' 閉眼、'wink' 眨一隻眼
  // who.eye：'lash' 有刷睫毛（沒給就是這個）、'flat' 沒刷、眉毛粗一點；glam 舞台妝（眼皮一抹粉、眼尾拉長、眼下一兩顆亮片）；lip 有擦口紅；heart 手比愛心
  // 中線在第 31、32 欄之間（x = 32）。臉型是「每一排半邊多寬」，左右照鏡子；眼睛畫左邊那隻（外側在左），右邊照鏡子翻，反光最後才點（兩眼都在左上）
  const curve = pts => { const o = []; let [x, y] = pts[0]; o.push([x, y]); for (const q of pts.slice(1)) { if (q.length === 2) { [x, y] = q; o.push(q); } else { const [a, b, c, d] = q; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; o.push([u * u * x + 2 * u * t * a + t * t * c, u * u * y + 2 * u * t * b + t * t * d]); } x = c; y = d; } } return o; };
  const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
  const ring = (x, y, r, ry = r) => Array.from({ length: 24 }, (_, i) => [x + Math.cos(i * Math.PI / 12) * r, y + Math.sin(i * Math.PI / 12) * ry]);
  const FACES = [[12, 11], [18, 12.7], [25, 13.1], [31.6, 13], [36.6, 11.9], [40.4, 9.9], [43.4, 7], [45.6, 4.2], [46.8, 2.2]];   // [排, 半邊寬]；長一點的鵝蛋臉（要明顯是成年人，跟雇員的 adult 同一張）
  // L 睫毛、l 淡一點、D I J 虹膜由深到亮、P 瞳孔、W 眼白、u 下眼線；shut 閉眼、wink 眨眼（往上彎）
  const EYE = { gap: 8, y: 28, hi: { lash: [[2, 3], [2, 4]], flat: [[2, 4], [2, 5]] }, lash: ['.......', 'L.LLLL.', '.LLLLLL', '.lDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], flat: ['.......', '.......', '.LLLLL.', '.LLLLLL', '.lDPPDl', '.WIPPIW', '..uuu..'],
    shut: { lash: ['', '', '', 'LL....l.', '..LLLL..'], flat: ['', '', '', '.l....l.', '..LLLL..'] }, wink: { lash: ['', '', '', '..LLL..', 'LL...L.'], flat: ['', '', '', '..LLL..', '.L...L.'] } };
  // 手比愛心：拇指和食指交叉，上面一顆小愛心
  const HANDS = ['', '', '...hh.hh.....', '..hwhhhhh....', '..hhhhhhh....', '...hhhhh.....', '....hhh......', '.ll..h..ss...', '.lss...ssk...', '..lsso.sk....', '...lssosk....', '..lsssssskk..', '.lsssssooook.', '.lssssssssk..', '.lsssssooook.', '..lsssssssk..', '...ksssskk...', '...cccccdd...', '..ccccccddd..', '..ccccccddd..'];
  const FHAIR = {
    short: { ear: 1, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 5.4, 32, 5.4], [49.6, 5.4, 49.6, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[17.6, 32], [15, 27, 14.4, 21], [13.6, 13.4, 16.4, 9.6], [17, 5.4, 21.4, 4.6], [23, 2.2, 27, 2.6], [30, 2.4, 32, 3.6], [38, 3.4, 42, 6], [46.6, 8.6, 48, 13], [49.8, 17, 49.2, 21], [49, 27, 46.8, 32], [45.4, 27], [45, 21], [41, 13], [23, 13], [19, 21], [18.8, 27]], [[40, 8], [46.4, 11, 46.6, 19], [46.4, 23, 45.4, 26], [44, 18.6, 39, 13]], [[37, 7], [46, 11, 38.6, 16.4], [37, 14, 33, 11.4]], [[30, 7], [41, 11, 29.6, 19.4], [28, 17, 24, 13]], [[25, 7], [32, 14, 22.6, 23.4], [23.6, 17, 21, 13]], [[25, 7], [16.6, 10, 17, 20], [17, 25, 18, 29], [18.4, 25.4, 20.4, 22.8], [25.6, 17, 26, 8]]] },
    comma: { ear: 1, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.6, 32, 4.6], [49.6, 4.6, 49.6, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[38, 5], [47.4, 5, 49, 17], [50, 25, 46.8, 32.6], [45.6, 28, 45, 22], [43.8, 15, 39.4, 10.4]], [[39.6, 6.6], [33, 1.6, 24, 3.6], [15.4, 6, 14.4, 17], [13.8, 26, 17.6, 33], [18.4, 27, 20, 23], [26, 14, 39.6, 10]], [[39.4, 6.6], [26, 6, 19.6, 14.6], [16.8, 20, 18.6, 27], [20.4, 23, 24, 20.6], [33, 14, 39.4, 10]], [[39.6, 6.8], [29, 8.6, 24.8, 15.4], [22.2, 20.4, 25.2, 23.6], [28.4, 26.2, 32.6, 21.8], [29, 22.4, 28.8, 19.4], [30, 14.4, 39.8, 10.6]]] },
    long: { ear: 0, back: [[[32, 4.6], [48.6, 4.6, 49.4, 20], [50, 36, 51, 50], [52, 57, 53.4, 64], [10.6, 64], [12, 57, 13, 50], [14, 36, 14.6, 20], [15.4, 4.6, 32, 4.6]]],
      front: [[[34, 5], [48, 5, 49.4, 19], [49.8, 36, 51, 48], [52, 56, 53.6, 64], [48.6, 64], [47.4, 60.6], [46.8, 61.8], [45.4, 54, 45.8, 46], [46, 32, 45.8, 30], [44.8, 24.6, 40.8, 21.6], [35.4, 17.6, 35.2, 10.6], [34, 8]], [[34.6, 5], [16, 5, 14.6, 19], [14.2, 36, 13, 48], [12, 56, 10.4, 64], [15.4, 64], [16.8, 60], [17.4, 62], [18.6, 54, 18.4, 46], [18, 32, 19, 24], [22, 17, 34.6, 10]], [[34.8, 6.6], [25, 9, 20.4, 17], [17.6, 22, 18.2, 31], [19.6, 25.4, 25.4, 22.2], [32.4, 18.4, 33.4, 10.6]]],
      ink: [[[48.4, 20], [49, 46, 50.6, 63], 'h']] },
    lowbun: { ear: 1, balls: [[48.8, 41]], back: [ring(48.8, 41, 6.2, 5.8), [[17, 31], [14.6, 27, 14.6, 20], [15, 5, 32, 5], [49, 5, 49.4, 20], [49.6, 32, 48.6, 38], [44, 38], [44, 14], [20, 14], [20, 31]]],
      front: [[[37, 6], [47.4, 6, 49, 18], [49.6, 23, 49, 27], [47.4, 26.4, 46.4, 28.6], [45.8, 25, 45.2, 22], [43.4, 15.4, 38, 10.4]], [[39.4, 6.2], [18, 2.6, 14.8, 18], [14.4, 23, 14.8, 27], [16.4, 26.4, 17.8, 28.6], [18, 26, 18.6, 24], [20, 20, 25, 17.4], [33, 14.4, 39.4, 10.6]], [[38.8, 7], [27, 7.4, 20.6, 14.6], [17.4, 19, 18, 26.6], [20, 22.4, 25, 20], [35.6, 16, 38.8, 10.4]]],
      ink: [[[46.4, 24], [48.4, 30, 47, 35], 'h'], [[45, 45], [42.8, 39, 47.6, 37.4], [53.4, 36.6, 53, 42.4], 'g'], [[47.4, 43.6], [45.4, 40.4, 48.8, 39.6], [52, 39.8, 50.6, 43], 'd'], [[44.6, 40.6], [45.6, 37, 48.6, 36.6], 'H'], [[47, 45.4], [50, 46.4, 52, 44], 'g']] },
    part: { ear: 1, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.4, 32, 4.4], [49.6, 4.4, 49.6, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[40, 5.6], [48, 6.6, 49.2, 17.6], [50, 26, 46.8, 32.6], [45.6, 28, 45.2, 22], [44.4, 15, 41, 10.4]], [[42, 7.4], [36, .4, 25, 2.4], [14.6, 5, 14, 17.6], [13.6, 26, 17.6, 33], [18.4, 27, 19, 22.4], [20.6, 17.4, 27, 16.4], [36, 15.4, 42, 10.6]], [[41.4, 7.6], [30, 5.4, 22, 11.6], [17.4, 15.6, 18, 25.4], [19.4, 19.6, 25.4, 18.4], [36, 16.8, 41.8, 10.4]]] },
    curly: { ear: 1, curl: 1, back: [[[17, 33], [13, 27, 13, 20], [14.4, 7, 32, 7], [49.6, 7, 51, 20], [51, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[17.6, 32], [14, 28, 14.6, 18], [16, 7, 32, 7], [47, 7, 49.4, 18], [50, 28, 46.8, 32], [45.4, 26], [44, 14], [22, 14], [18.8, 26]], ring(46.4, 26, 3.8), ring(17.4, 27, 3.6), ring(47, 19, 4.8), ring(16.8, 20.4, 4.6), ring(42.6, 11.4, 5.4), ring(20.6, 12.6, 5.6), ring(35, 7.8, 5.4), ring(27.4, 8, 5.4), ring(43.6, 18, 3.4), ring(37.6, 13, 4), ring(31.6, 15, 4.8), ring(25.4, 18, 4.8), ring(20.4, 20.8, 3.8)] },
    bob: { ear: 0, back: [[[32, 4.6], [48, 4.6, 49, 19], [49.6, 33, 51.4, 42], [52, 48.8, 46, 49.8], [18, 49.8], [12, 48.8, 12.6, 42], [14.4, 33, 15, 19], [16, 4.6, 32, 4.6]]],
      front: [[[34, 5], [48, 5, 49, 19], [49.4, 32, 51.4, 41], [52.6, 50.6, 45.6, 50.8], [41.8, 49.8, 44.6, 43], [46.2, 34, 45.8, 30], [44.8, 24.6, 40.8, 21.6], [35.4, 17.6, 35.2, 10.6], [34, 8]], [[34.6, 5], [16, 5, 15, 19], [14.6, 32, 12.6, 41], [11.4, 50.6, 18.4, 50.8], [22.2, 49.8, 19.4, 43], [17.8, 34, 19, 24], [22, 17, 34.6, 10]], [[34.8, 6.6], [25, 9, 20.4, 17], [17.6, 22, 18.2, 31], [19.6, 25.4, 25.4, 22.2], [32.4, 18.4, 33.4, 10.6]]],
      ink: [[[48.2, 20], [48.6, 36, 49.4, 45], 'h']] },
    bun: { ear: 'r', balls: [[33.4, 6]], back: [ring(33.4, 6, 6.4, 5.2), [[17, 33], [14.6, 27, 14.6, 21], [15, 8, 32, 8], [49, 8, 49.4, 21], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]], ties: [[[29.4, 9.6], [33.4, 8.6, 37.6, 9.6], [37.2, 11.6], [33.4, 10.6, 29.8, 11.6]]],
      front: [[[37, 9.4], [47.4, 9.4, 49, 20], [49.4, 24, 49, 27], [47.4, 26.4, 46.4, 28.6], [45.8, 25, 45.4, 23], [43.4, 17, 38, 13]], [[39.4, 9.4], [18, 6, 14.8, 20], [13.8, 34, 19, 44], [20, 40, 19, 34], [18, 27, 21.6, 21.4], [30, 17, 39.4, 13.4]], [[38.8, 10], [27, 10, 20.6, 17], [17.4, 21.6, 18.2, 29], [20.4, 24.8, 25.4, 22.4], [35.6, 18, 38.8, 13]]],
      ink: [[[28.4, 7.6], [30, 3.4, 34.6, 3.6], [38, 4.4, 38, 7.4], 'g'], [[30.6, 8.4], [32.4, 5.8, 35.4, 7], 'd'], [[29.4, 4.8], [31, 2.6, 33.4, 2.4], 'H']] },
    pony: { ear: 'r', back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.8, 32, 4.8], [49.6, 4.8, 49.6, 20], [49.8, 30, 49, 36], [44, 38], [44, 14], [20, 14], [20, 33]]], ties: [[[45.4, 34.6], [49.6, 33.6], [50.4, 36.4], [46.2, 37.4]]],
      front: [[[46, 37], [50, 34.4, 53, 38.6], [57, 45, 53.6, 54], [51.6, 59, 47.6, 62.4], [48.6, 56, 46.6, 50], [44.6, 43, 46, 37]], [[37, 5], [47.4, 5.4, 49, 17.6], [49.8, 23, 49.2, 27], [47.4, 26.4, 46.4, 28.6], [45.8, 25, 45.2, 22], [43.4, 15.4, 38, 10.4]], [[39.4, 5.6], [18, 1.6, 14.6, 17], [13.6, 32, 19, 43], [20, 39, 19, 33], [18, 25, 22, 20], [30, 15, 39.4, 10.6]], [[38.8, 6.6], [27, 7.2, 20.6, 15], [17.2, 20, 18.2, 28.4], [20.4, 23.4, 25.4, 20.8], [35.6, 16.4, 38.8, 10.4]]],
      ink: [[[48, 38], [51.6, 44, 50, 54], [49.4, 58, 48.6, 60], 'd'], [[51, 38.6], [54.4, 45, 51.4, 54.6], 'h'], [[47, 39], [46.8, 45, 48.4, 51], 'h'], [[48.4, 41], [50, 43, 50, 46], 'H'], [[52, 41], [53.4, 43.6, 53.2, 46], 'H']] },
    wolf: { ear: 0, back: [[[32, 4.6], [48.6, 4.6, 49.4, 20], [49, 34, 48.6, 42], [49.4, 49, 53.6, 53], [50, 54.6, 47, 52.6], [46, 55.4, 48, 58.6], [43, 56, 41.6, 50], [22.4, 50], [21, 56, 16, 58.6], [18, 55.4, 17, 52.6], [14, 54.6, 10.4, 53], [14.6, 49, 15.4, 42], [15, 34, 14.6, 20], [15.4, 4.6, 32, 4.6]]],
      front: [[[44, 24], [48, 26, 48.4, 34], [48, 44, 52, 50.4], [47.6, 51, 45.4, 46], [44.6, 38, 45.4, 30]], [[20, 24], [16, 26, 15.6, 34], [16, 44, 12, 50.4], [16.4, 51, 18.6, 46], [19.4, 38, 18.6, 30]], [[33, 10], [48.4, 7, 49.4, 20], [49.4, 27, 50.8, 30.6], [49.2, 32.6, 48, 37], [46, 35, 45.8, 29], [45.4, 23, 41, 16]], [[31, 10], [15.6, 7, 14.6, 20], [14.6, 29, 13.2, 34.4], [14.8, 36, 16, 40], [18, 38, 18.2, 30], [18.6, 23, 23, 16]], [[15.4, 15], [16, 9.6, 19.4, 7.4], [23, 4.4, 27, 3.8], [28.6, 2.4], [30.6, 3.6, 35, 3.4], [41, 3.6, 44.6, 7.4], [48, 10, 49, 17], [40, 14], [24, 14], [15, 18]], [[38.6, 8.4], [45.4, 11, 46.6, 19], [46.8, 24, 45.6, 28.6], [44, 21, 40.6, 16.6], [38.6, 13, 38.6, 8.4]], [[39, 8], [32.4, 11, 29.4, 16], [27.4, 20, 27.6, 23.6], [31.6, 21, 35.4, 17], [38.4, 13.6, 39, 8]], [[38.6, 7.6], [27.6, 9, 23.6, 15.6], [21, 20.6, 21.4, 26], [25.4, 23, 29.4, 18.4], [36.4, 13, 38.6, 7.6]], [[34, 7.6], [20, 8.4, 18, 18], [17.4, 25, 18.6, 30], [20.6, 26, 23.6, 21], [28.6, 13, 34, 7.6]]] },
    // 新五款（2026-12-24）：漸層寸頭、後梳油頭、中分短髮、精靈短髮、大波浪
    fade: { ear: 1, fade: 1, back: [[[17.6, 31], [16, 26, 16, 20], [16.4, 8, 32, 8], [47.6, 8, 48, 20], [48, 26, 46.4, 31], [44, 31], [44, 14], [20, 14], [20, 31]]],
      front: [[[18, 30], [16, 25, 15.8, 19.4], [16, 7, 32, 7], [47.6, 7, 48.2, 19.4], [48, 25, 46, 30], [45.4, 26], [45, 21.6], [44.4, 18.6, 42.6, 17], [40.6, 14.6, 37.6, 14.8], [32, 14, 26.4, 14.8], [23.4, 14.6, 21.4, 17], [19.6, 18.6, 19, 21.6], [18.6, 26]]] },
    slick: { ear: 1, hi: 99, back: [[[17, 31], [14.6, 27, 14.6, 20], [14.6, 5, 32, 5], [49.4, 5, 49.4, 20], [49.4, 27, 47, 31], [44, 31], [44, 14], [20, 14], [20, 31]]],
      front: [[[17.4, 28.6], [14.6, 25, 14.6, 19], [14.4, 8, 21.4, 4.4], [29, 1, 38, 2.4], [47, 4.4, 49.2, 14], [50, 22, 46.8, 28.6], [45.8, 26], [45.4, 22], [44.8, 19.6, 42.4, 17.6], [41.6, 14, 38.6, 13], [35, 14.4, 32, 14.4], [28.6, 14.4, 25.4, 13], [22.4, 14, 21.6, 17.6], [19.2, 19.6, 18.8, 25]]],
      ink: [[[19, 20], [16.6, 14, 19.6, 8], 'g'], [[22.4, 15.6], [20.6, 9, 25.6, 4.6], 'g'], [[27, 13.6], [26, 8, 31, 3.4], 'g'], [[32.4, 14], [32.4, 8, 36.6, 3.6], 'g'], [[37, 13.6], [38, 8.6, 41, 5.4], 'g'], [[41, 15], [43, 10.6, 45, 8.6], 'g'], [[44.8, 20], [46.6, 15, 47.6, 13], 'g'], [[24.6, 12.6], [23.8, 8, 28, 4], 'H'], [[25.4, 12], [24.8, 8.6, 27, 6], 'L'], [[29.6, 13], [29.4, 8, 33.4, 3.6], 'H'], [[30.2, 11], [30.4, 8, 32.4, 5.6], 'L'], [[35, 12.6], [35.4, 8, 38.8, 4.6], 'H'], [[39.6, 12.4], [41, 9, 43, 7], 'H']] },
    mid: { ear: 1, gap: 31, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.6, 32, 4.6], [49.6, 4.6, 49.6, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[32, 4.4], [37, 3.4, 41, 4.4], [49.4, 7, 49.4, 19], [49.6, 26, 46.8, 31], [45.6, 28, 45.4, 24], [43, 16, 32, 9]], [[33, 4.4], [28, 3.4, 23, 4.4], [14.8, 7, 14.4, 19], [14.2, 26, 17.4, 31], [18.4, 28, 18.6, 24], [21, 16, 33, 9]], [[32.6, 7], [41, 7, 45.4, 15], [48, 20.6, 47.8, 25.4], [45, 25.6, 41.4, 22.6], [34.4, 18.6, 33.2, 10.4]], [[32.4, 7], [23, 7, 18.6, 15], [16, 20.6, 16, 25.6], [19, 25.4, 22.8, 22.2], [30, 18, 31.2, 10.4]]] },
    pixie: { ear: 'l', gap: 22, back: [[[17, 32], [14.8, 27, 14.6, 20], [14.6, 5, 32, 5], [49.4, 5, 49.4, 20], [49.4, 32, 47, 36], [44, 36], [44, 14], [20, 14], [20, 32]]],
      front: [[[27, 5], [17, 6, 14.8, 18], [14.4, 23, 15.4, 27], [17, 27, 18.2, 31], [18.6, 25, 20, 20], [21, 14, 25, 10.4]], [[24.4, 8], [30, 1.6, 40, 3.2], [49.4, 6, 49.6, 19], [50, 28, 47.4, 33], [46, 36, 43.8, 38.4], [45.6, 32, 45, 27], [43.6, 20.6, 36, 17], [27.4, 13.6, 24, 10.6]], [[24.8, 8], [36, 5, 44, 12.6], [48.4, 18, 46.4, 28], [44, 21.6, 37, 19], [28, 15.4, 24, 10.6]], [[25, 7.4], [34, 6.4, 40, 12], [43.6, 16, 42.4, 21.6], [38, 17.6, 33, 16], [27, 13.6, 25, 7.4]]] },
    waves: { ear: 0, back: [[[32, 4.6], [48.6, 4.6, 49.4, 20], [49.4, 34, 51, 46], [53, 56, 51.4, 64], [12.6, 64], [11, 56, 13, 46], [14.6, 34, 14.6, 20], [15.4, 4.6, 32, 4.6]]],
      front: [[[37, 5], [47.6, 5, 49.2, 17], [49.4, 28, 49.6, 34], [53, 39.6, 52, 44], [49.6, 48, 52, 52.6], [55, 57.6, 52, 64], [45.6, 64], [48, 59, 45.6, 54.6], [43, 50, 45, 45.6], [47, 41, 45, 36], [46.4, 30, 45.4, 23], [43.4, 15.4, 38, 10.4]], [[39.4, 5.6], [18, 2, 14.6, 17], [14.4, 26, 14.6, 31.6], [11, 36.6, 12, 41], [14.6, 45, 12, 49.6], [8.6, 54.6, 11, 60], [12, 62, 11.6, 64], [18, 64], [16.6, 59, 19, 54], [21.4, 49.4, 19, 44.6], [16.8, 40, 19, 35], [17.6, 29, 18.8, 24], [21.6, 19, 27, 16.6], [35, 13.6, 39.4, 10.6]], [[38.8, 6.6], [27, 7.2, 20.6, 15], [17.2, 20, 18.2, 30], [20, 24, 25.4, 20.4], [35.6, 16, 38.8, 10.4]]],
      ink: [[[16.4, 26], [16.6, 32, 14.4, 37], [13.4, 41, 16, 45], [17.4, 49, 13.6, 54], [12, 58, 14.6, 63], 'g'], [[47.8, 28], [47.4, 34, 50, 40], [50.4, 44, 47.8, 48], [47, 52, 50.4, 57], [51.6, 60, 49, 63], 'h'], [[13.4, 37.6], [13, 40, 14.2, 42], 'H'], [[17.6, 40], [18, 43, 18.6, 45], 'H'], [[11.6, 53], [10.8, 56, 11.8, 58.6], 'H'], [[17, 53], [15.6, 56, 16, 58], 'H'], [[46.6, 43], [45.4, 46, 46, 49], 'H'], [[50.6, 53], [52.4, 56, 52.4, 59], 'H']] },
  };
  const STRAND = { part: [[[41, 6.6], [32, 2.4, 23, 5.4], [17.6, 8, 16.4, 16]], [[41, 8.6], [31, 6.4, 24, 11], [19.6, 14, 19, 20]], [[42, 7], [46, 11, 47.4, 19]]],
    bob: [[[34, 5], [25, 7, 20, 15]], [[34, 5], [43, 7, 46, 16]], [[16.6, 22], [16, 36, 15.4, 46]]],
    bun: [[[34, 10], [25, 11, 18, 19]], [[35, 10], [44, 12, 47, 20]]],
    pony: [[[39, 6], [26, 5, 18, 14]], [[40, 6], [45, 9, 47, 18]], [[16.6, 18], [16, 30, 18.4, 38]]],
    wolf: [[[36, 5], [27, 6.4, 20, 14]], [[37, 5], [43, 8, 46, 15]], [[17, 37], [17, 43, 15, 48]]],
    short: [[[30, 5], [23, 7, 19, 14]], [[33, 5], [28, 7, 25, 12]], [[37, 5], [43.4, 8, 46.6, 15]]],
    comma: [[[39, 6], [29, 3.6, 21, 9]], [[39, 8], [31, 9, 26.4, 15], [24.6, 19, 26.4, 23]], [[40, 7], [45, 10, 47, 18]]],
    long: [[[34, 5], [25, 7, 20, 15]], [[34, 5], [43, 7, 46, 16]], [[16.4, 22], [16, 44, 13.4, 62]]],
    lowbun: [[[36, 7], [26, 7, 18, 15]], [[38, 7.6], [44, 9, 47, 17]]],
    mid: [[[32, 6], [23, 6, 17.4, 15]], [[33, 6], [41, 6, 46.6, 15]]],
    pixie: [[[26, 6], [34, 3.4, 43, 9]], [[25.6, 7], [18.6, 9, 17, 18]], [[26, 8], [38, 7, 46, 16]]],
    waves: [[[37, 6], [26, 5, 18, 14]], [[38, 6], [45, 9, 47, 18]]] };
  // 蓬鬆微捲：[圓心 x, y, 半徑, 從幾度, 到幾度, 亮 1／暗 0]
  const CURLS = [[24, 14.4, 5.6, 165, 310, 1], [34, 10.6, 5, 170, 305, 1], [43.6, 14.6, 4.4, 175, 305, 1], [17.4, 24, 3.6, 170, 300, 1], [28.6, 20, 4, 180, 300, 1], [47.6, 23.4, 3, 170, 290, 1], [21.6, 13, 5.6, 15, 105, 0], [31.8, 9.6, 5, 15, 105, 0], [41, 13, 5, 10, 100, 0], [15.6, 20.6, 4, 5, 95, 0], [45.6, 21, 3.8, 20, 110, 0]];
  const ports = new Map();
  function portrait(who, wear, mood = 'normal') {
    const [wk, wc, way = 0] = Array.isArray(wear) ? wear : [wear, 0], pid = [who.hs, who.hair, who.skin, who.eye, who.iris, who.lip, who.glam, who.heart, wk, wc, way, mood].join('|'); if (ports.has(pid)) return ports.get(pid);
    const C = (CLOTHES[wk] || CLOTHES.base)(wc | 0, way), plush = !!C.plush, chest = CHEST[wk + (way ? 'w' + way : '')] || CHEST[wk] || CHEST.base, N = 64, AX = 32, K = skinOf(who.skin), HC = hairOf(who.hair), flat = who.eye === 'flat', art = FHAIR[who.hs], deep = lum(K.b) < 150, g = new Map(), id = (x, y) => y * 100 + x, at = (x, y) => g.get(id(x, y)), pt = (x, y) => (at(x, y) || {}).part;
    const lay = (pts, part, n = 0) => { const P = curve(pts), X = P.map(q => q[0]), Y = P.map(q => q[1]); for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(N - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(N - 1, Math.max(...X)); x++) if (inside(P, x + .5, y + .5)) g.set(id(x, y), { x, y, part, n }); };
    // 臉：每一排的半邊寬（中間用平滑曲線接）
    const F = FACES, jaw = y => (flat || who.hs === 'short') && y > 32 ? Math.min(1, (y - 32) / 3) : 0, half = y => jaw(y) + full(y), full = y => { let i = 0; while (i < F.length - 2 && y > F[i + 1][0]) i++; const p0 = F[Math.max(0, i - 1)], p1 = F[i], p2 = F[i + 1], p3 = F[Math.min(F.length - 1, i + 2)], t = Math.max(0, Math.min(1, (y - p1[0]) / (p2[0] - p1[0]))), m1 = (p2[1] - p0[1]) / Math.max(1, p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / Math.max(1, p3[0] - p1[0]) * (p2[0] - p1[0]); return (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * p2[1] + (t ** 3 - t * t) * m2; }, y0 = F[0][0], y1 = F[F.length - 1][0];
    if (!plush) art.back.forEach((q, i) => lay(q, 'hair', 20 + i));
    lay([[25, 50], [17, 53.6, 11, 55.6], [6.6, 57.6, 5.4, 64], [58.6, 64], [57.4, 57.6, 53, 55.6], [47, 53.6, 39, 50]], 'cloth');
    lay([[26.6, 42], [37.4, 42], [37.6, 50], [39, 53], [32, 58.6, 25, 53], [26.4, 50]], 'neck');
    if (art.ear && !plush) [[17.6, -1], [46.4, 1]].slice(art.ear === 'r' ? 1 : 0, art.ear === 'l' ? 1 : 2).forEach(([x, m]) => lay([[x, 26], [x + m * 3.4, 25.4, x + m * 2.8, 29.4], [x + m * 2, 33.4, x - m * .6, 33.2]], 'ear'));
    for (let y = y0; y < y1; y++) { const w = Math.round(half(y + .5)); for (let x = AX - w; x < AX + w; x++) g.set(id(x, y), { x, y, part: 'face', n: 0 }); }
    if (!plush) { art.front.forEach((q, i) => lay(q, 'hair', i + 1)); if (art.ties) art.ties.forEach(q => lay(q, 'tie')); }
    else { FHAIR.short.front.slice(1).forEach((q, i) => lay(q, 'hair', i + 1)); const out = curve([[32, 1], [53, .8, 55, 22], [55.8, 37, 59.4, 47], [61.4, 55, 61.4, 64], [2.6, 64], [2.6, 55, 4.6, 47], [8.2, 37, 9, 22], [11, .8, 32, 1]]);   // 布偶裝：整個套在頭上，臉從洞裡露出來
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = ((x + .5 - 32) / 14.6) ** 2 + ((y + .5 - 29.4) / 17.4) ** 2, k = id(x, y); if (e <= 1) { if (!g.has(k) || g.get(k).part === 'neck' || g.get(k).part === 'cloth' || g.get(k).n >= 20) g.set(k, { x, y, part: 'neck', n: 0 }); } else if (inside(out, x + .5, y + .5)) g.set(k, { x, y, part: 'plush', n: 0, rim: e < 1.3 }); else g.delete(k); } }
    // ---- 打光 ----
    g.forEach(c => { const { x, y, part } = c, R = pt(x + 1, y), Lf = pt(x - 1, y);
      if (part === 'face') { c.o = K.o; const w = half(y + .5), dx = x + .5 - AX, sha = pt(x, y - 1) === 'plush' || pt(x, y - 1) === 'hair' || pt(x, y - 2) === 'hair', rim = dx > w - 1.6 && y > 24 || dx > w - 2.6 && y > 34 || y > y1 - 2; c.c = sha || rim || Lf === 'hair' && y < 40 && x < 20 ? K.k : dx < -w + 1.4 && y > 30 && y < 38 ? K.l : K.b; }
      else if (part === 'ear') { c.o = K.o; c.c = x > AX || y > 31 || Math.abs(x + .5 - AX) < 15.4 ? K.k : K.b; }
      else if (part === 'neck' && y >= (HIGH[wk] || 99) && chest(x + .5 - AX, Math.abs(x + .5 - AX), y, wc | 0, C.c) !== SKINC) { const q = chest(x + .5 - AX, Math.abs(x + .5 - AX), y, wc | 0, C.c); c.o = lum(q) > 200 ? mix(q, '#6e5140', .46) : sh(q, -.46); c.c = x > 35 ? sh(q, -.08) : q; }   // 高領、立領：連脖子一起蓋
      else if (part === 'neck') { c.o = K.o; const d = y - y1; c.c = d < 2.4 - Math.abs(x + .5 - AX) * .1 || x > 36 && y < 53 ? mix(K.k, K.o, .3) : d < 4 || x > 35 ? K.k : K.b; }
      else if (part === 'plush') { const p = C.c, h = hash(x >> 1, y >> 1), q = h > .9 ? sh(p, .34) : h < .1 ? sh(p, -.18) : p; c.o = sh(p, -.5); c.c = c.rim ? mix(p, '#fff2cc', x > 38 && y > 16 ? .3 : .55) : x > 51 || pt(x + 1, y) !== 'plush' && x > 32 ? sh(q, -.2) : x < 12 || y < 4 ? sh(q, .18) : q; }
      else if (part === 'tie') { c.o = HC.o; c.c = HC.d; }   // 深色髮圈
      else if (part === 'cloth') { const u = x + .5 - AX, q = chest(u, Math.abs(u), y, wc | 0, C.c); if (q === SKINC) { const a = Math.abs(u); c.o = K.o; c.c = u > 21 || y < 55 && a < 9 ? K.k : u < -20 ? K.l : (y === 56 || y === 55 && a > 7) && a > 2.4 && a < 10 ? mix(K.k, K.b, .35) : K.b; } else { c.o = lum(q) > 200 ? mix(q, '#6e5140', .46) : sh(q, -.46); c.c = u > 21 ? sh(q, lum(q) > 200 ? -.1 : -.16) : q; } }
      else { c.o = HC.o; const n = c.n, q = at(x + 1, y), b = at(x, y + 1), a = at(x - 1, y); if (n >= 20) { c.c = HC.d; if (art.balls && n < 20 + art.balls.length) { const [cx, cy] = art.balls[n - 20], d = Math.hypot(x + .5 - cx + 1.6, y + .5 - cy + 1.8); c.c = d < 2.8 ? HC.H : d < 6.4 ? HC.h : HC.g; } return; }
        const eR = !q || q.part !== 'hair' || q.n < n && q.n < 20, eB = y < N - 1 && (!b || b.part !== 'hair'), eL = a && a.part === 'hair' && a.n < n; c.c = eR && x < 48 && (y > 14 || !q || q.part !== 'hair') ? HC.d : eB ? HC.d : x > 47 || y > 54 && who.hs !== 'long' ? HC.g : eL && y > 12 || x > (y > 28 ? 42 : 45) ? HC.g : HC.h; } });
    (plush ? [] : STRAND[who.hs] || []).forEach(pts => curve(pts).forEach(([x, y], i, A) => { const [X, Y] = A[i + 1] || [x, y]; for (let t = 0; t < 1; t += .2) { const c = at(Math.floor(x + (X - x) * t), Math.floor(y + (Y - y) * t)); if (c && c.part === 'hair' && c.n < 20 && c.c === HC.h) c.c = HC.g; } }));   // 從髮旋、分線散出去的髮絲
    // 頭髮亮面：一圈，下緣一根一根不齊
    if (art.fade && !plush) g.forEach(c => { if (c.part !== 'hair') return; const { x, y } = c, u = Math.abs(x + .5 - AX), t = Math.max(0, Math.min(3, Math.floor((y + (c.n >= 20 ? 3 : u - 13) * 1.3 - 12) / 4) + 1)) * (u > 9.6); c.c = t ? mix(HC.g, x > AX ? K.k : K.b, [0, .16, .34, .5][t]) : (x + y * 2) % 4 === 0 ? mix(HC.h, x < 34 && y < 12 ? HC.H : HC.g, .6) : HC.h; if (t) c.o = mix(HC.o, K.o, t * .15); });   // 寸頭：上面短短的髮根，兩側往下愈推愈短、透出膚色
    else if (!art.curl && !plush) for (let x = 12; x < 52; x++) { const m = (who.hs === 'bun' ? 14.4 : art.hi || 11.4) + ((x - 30) / 17) ** 2 * 7.4, z = [2.4, 1.2, 2, 2.8, 1.4][(x >> 1) % 5]; if (x > (art.gap || 39) && x < (art.gap || 39) + 3 || x > 44) continue; for (let y = 5; y < 24; y++) { const c = at(x, y), d = y - m; if (!c || c.part !== 'hair' || c.n >= 20 || c.c !== HC.h) continue; if (d > -1 && d < z) c.c = d < z - .9 && x < 39 && x > 17 ? HC.L : HC.H; } }
    if (art.curl && !plush) CURLS.forEach(([cx, cy, r, a0, a1, on]) => { for (let a = a0; a <= a1; a += 5) for (const t of on ? [0, 1] : [0]) { const c = at(Math.floor(cx + Math.cos(a * Math.PI / 180) * (r - t)), Math.floor(cy + Math.sin(a * Math.PI / 180) * (r - t))); if (c && c.part === 'hair' && c.n < 20 && c.c !== HC.d) c.c = on ? !t && a > a0 + 20 && a < a1 - 20 ? HC.L : HC.H : HC.d; } });
    if (art.ink && !plush) art.ink.forEach(l => curve(l.slice(0, -1)).forEach(([x, y], i, A) => { const [X, Y] = A[i + 1] || [x, y]; for (let t = 0; t < 1; t += .2) { const c = at(Math.floor(x + (X - x) * t), Math.floor(y + (Y - y) * t)); if (c && c.part === 'hair') c.c = HC[l[l.length - 1]]; } }));   // 髮髻、馬尾的髮流：順著繞、順著垂
    // ---- 五官 ----
    const set = (x, y, q) => { const c = at(x, y); if (c && c.part === 'face') { c.c = q; c.f = 1; } }, both = (x, y, q) => { set(x, y, q); set(63 - x, y, q); };
    const EY = deep ? '#3f2a2a' : '#472e30', [D, I, J] = IRIS[who.iris || 'brown'], WH = deep ? '#f3ece6' : '#fffdfa', E = { L: EY, l: mix(EY, K.b, .4), D, I, J, P: dk(sh(D, -.25)), W: WH, w: mix(WH, '#b9a4b4', .42), u: mix(EY, K.b, deep ? .62 : .72) };
    const kind = flat ? 'flat' : 'lash', pat = EYE[kind], W = 7, x0 = AX - EYE.gap / 2 - W, open = mood === 'smile' || mood === 'wink', b = mix(HC.b || who.hair, K.b, flat ? .2 : .38), by = mood === 'smile' ? 23 : 24;
    for (let u = 1; u < 7; u++) { both(x0 + u, by + (u < 2 ? 1 : 0), b); if (flat && u > 1) both(x0 + u, by + 1, mix(b, K.b, .35)); }   // 眉毛
    both(31, 36, mix(K.k, K.b, .35)); for (let u = 0; u < 4; u++) both(x0 - 1 + u, 35, mix(K.G, K.b, .35)); for (let u = 0; u < 3; u++) both(x0 + u, 36, mix(K.G, K.b, .5)); mouth(both, K, flat, open, who.lip);   // 鼻子、腮紅、嘴
    if (who.glam) { const sd = mix(K.b, deep ? '#c0607a' : '#d8708e', .5); [0, 1].forEach(k => { const X = u => k ? 63 - x0 - u : x0 + u, d = mood === 'close' ? 3 : mood === 'wink' && k ? 2 : 0; for (let u = 1; u < 7; u++) set(X(u), EYE.y + d - (d ? 1 : 0), sd); if (!d) { set(X(0), EYE.y + 1, sd); set(X(-1), EYE.y + 1, sd); } }); }   // 舞台妝：眼皮一抹粉
    [0, 1].forEach(k => { const X = u => k ? 63 - x0 - u : x0 + u, shut = mood === 'close' || mood === 'wink' && k === 1 || 0;
      if (shut) { (mood === 'wink' ? EYE.wink : EYE.shut)[kind].forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') set(X(u), EYE.y + v, E[ch]); })); return; }
      const pt2 = open && flat ? pat.slice(0, -1) : open ? pat.slice(0, -2).concat([pat[pat.length - 2].replace(/[^.]/g, 'u')]) : pat;   // 笑：下眼皮往上推，眼睛瞇一點
      pt2.forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') set(X(u), EYE.y + v, E[ch]); })); EYE.hi[kind].filter(q => q[1] < pt2.length - 1).forEach(([u, v], i) => { const x = k ? 63 - x0 - (W - 1 - u) : x0 + u; set(x, EYE.y + v, i ? mix('#ffffff', J, .35) : '#ffffff'); }); });
    if (who.glam) { const g1 = mix(K.l, '#fff6d8', .5), g2 = mix(K.l, '#ffd6e2', .5); [0, 1].forEach(k => { if (!(mood === 'close' || mood === 'wink' && k)) { const X = u => k ? 63 - x0 - u : x0 + u; set(X(0), EYE.y + 2, EY); set(X(-1), EYE.y + 1, EY); } }); both(x0 + 1, 37, g1); if (!flat) both(x0 + 4, 36, g2); }   // 眼尾、亮片
    if (C.cap) { const q = C.cap, dome = curve([[13, 18], [11.4, 1.4, 32, 1.4], [52.6, 1.4, 51, 18]]), C2 = (x, y, c) => g.set(id(x, y), { x, y, part: 'cap', c, o: lum(q) > 200 ? mix(q, '#6e5140', .5) : sh(q, -.5) }), band = a => 17.4 - (a / 19) ** 2 * 1.6;
      g.forEach((c, k) => { if ((c.part === 'hair' || c.part === 'tie') && c.y < 16 && !(who.hs === 'pony' && c.x > 50)) g.delete(k); });   // 帽簷以上的頭髮清掉（馬尾留著），丸子頭才不會從帽頂長出來
      const bx = 22, R = 18, tp = x => { const a = (x - bx) / R; return 13.8 + a * a * 2.4 + (32 - x) * .06; }, bt = x => { const a = (x - bx) / R; return 20.6 - a * a * 2.6 + (32 - x) * .06; };
      for (let y = 1; y < 25; y++) for (let x = 2; x < 58; x++) { const X = x + .5, u = X - AX, a = Math.abs(u), p = at(x, y), inB = Math.abs(X - bx) < R && y >= tp(X) && y < bt(X); if (inB) C2(x, y, y < tp(X) + 1 ? sh(q, .34) : y > bt(X) - 1.6 ? sh(q, -.46) : sh(q, X > bx + R * .55 ? -.24 : -.1)); else if (y < band(a) && inside(dome, X, y + .5)) C2(x, y, y > band(a) - 1.2 ? sh(q, -.24) : a < 2 && y < 4 ? sh(q, .3) : Math.abs(a - 8 - (y - 3) * .35) < .55 && y > 3 ? sh(q, -.14) : u > 13 ? sh(q, -.2) : u < -4 && u > -12 && y > 3 && y < 10 ? sh(q, .24) : q); else if (p && p.part !== 'cap' && p.c && Math.abs(X - bx) < R && y >= bt(X) && y < bt(X) + 1.6) p.c = sh(p.c, -.16); } }   // 鴨舌帽：帽簷往畫面左邊伸，跟屋裡同一個方向（正面的帽簷會像泳帽或工地帽）
    if (C.straw) { const S = '#e6c982', dome = curve([[17, 14], [15, 1.4, 27, 1.2], [32, 2.6, 37, 1.2], [49, 1.4, 47, 14]]), C2 = (x, y, c) => g.set(id(x, y), { x, y, part: 'cap', c, o: sh(S, -.52) }), mid = a => 14.4 + (1 - (a / 29) ** 2) * 1.8, hf = a => Math.sqrt(Math.max(0, 1 - (a / 29) ** 2)) * 3.6;
      g.forEach((c, k) => { if ((c.part === 'hair' || c.part === 'tie') && c.y < 15) g.delete(k); });
      for (let y = 1; y < 24; y++) for (let x = 2; x < 62; x++) { const u = x + .5 - AX, a = Math.abs(u), p = at(x, y), t = mid(a) - hf(a), b = mid(a) + hf(a), wv = (x + y * 2) % 5 === 0 ? .12 : 0; if (a < 29 && y >= t && y < b && !(y < 13.4 && a < 15)) C2(x, y, y > b - 1.3 ? sh(S, -.26) : y < t + 1 && a > 15 ? sh(S, .34) : sh(S, u > 17 ? -.14 : -.04 + wv)); else if (y < 14 && inside(dome, x + .5, y + .5)) C2(x, y, y > 9.4 ? sh(C.straw, u > 10 ? -.24 : u < -8 ? .2 : 0) : sh(S, u > 10 ? -.2 : u < -5 && u > -12 && y > 2 ? .36 : wv)); else if (p && a < 18 && y >= b && y < b + 1.6 && p.c) p.c = sh(p.c, -.16); } }   // 草帽：帽頂中間凹一點、一圈泳衣色的帶子、寬帽簷、下面一排影子
    if (who.heart) HANDS.forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') g.set(id(46 + u, 43 + v), { x: 46 + u, y: 43 + v, part: 'hand', c: { s: K.b, l: K.l, k: K.k, o: K.o, h: '#e85a78', w: '#ffc0d0', c: C.hand || C.c, d: sh(C.hand || C.c, -.2) }[ch], o: 'hw'.includes(ch) ? '#a83650' : 'cd'.includes(ch) ? sh(C.c, -.46) : K.o }); }));
    const out = new Map(); g.forEach(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const x = c.x + u, y = c.y + v; if (x < 0 || y < 0 || x >= N || y >= N || at(x, y)) return; const q = dk(c.o), o = out.get(id(x, y)); if (!o || lum(q) < lum(o[2])) out.set(id(x, y), [x, y, q]); }));
    const res = [...out.values()].concat([...g.values()].map(c => [c.x, c.y, dk(c.c)])); ports.set(pid, res); return res;
  }
  // ---- 胸口：u 離中線（-0.5、0.5 是正中間兩欄，負的是畫面左邊）、a 絕對值、y 第幾排（約 50～63）、c 第幾色、p 主色；回傳 SKINC 或顏色 ----
  const HIGH = { cnyc1: 48, cnyc2: 48, xmasc1: 47, cool4: 47, bold2: 48, fit7: 48, fit9: 50 };   // 高領、立領：脖子從第幾排開始也是衣服
  const crew = (u, y) => Math.hypot(u / 1.2, y - 48.5), epau = (a, y) => a > 13 && a < 22 && y < 55 + (a - 13) * .42, F64 = (u, y, at, pet, mid) => { for (const [a, b] of at) { const d = Math.max(Math.abs(u - a), Math.abs(y - b)), e = Math.abs(u - a) + Math.abs(y - b); if (d < 1) return mid; if (e < 2.2) return pet; } return null; };
  // 敞開的外套：e 開口半邊寬、裡面圓領；翻領、邊線
  const jacket = (u, a, y, p, e, inn, rim, wide = 5) => a < e ? crew(u, y) < 8 ? SKINC : inn : a < e + 1.3 && y > 57 ? rim : a < e + wide - (y - 52) * .26 ? sh(p, u < 0 ? .3 : .18) : null;
  const blazer = (u, a, y, c, p) => { const w = 5.6 + (63 - y) * .6, t = c === 2 ? '#46557c' : '#b8404a'; if (a < 2.6 && y > 54) return y < 57 ? sh(t, -.16) : (Math.floor(u + 40) + y) % 5 < 2 ? sh(t, .4) : t; if (a < w) return y < 54 && a < 6 ? SKINC : y < 57 && a > w - 3 ? '#dfe3ea' : '#f8f5ee'; if (a < w + 3.6) return a > w + 2.6 ? sh(p, -.2) : sh(p, u < 0 ? .32 : .2); return u > 15 && u < 20 && y > 57 && y < 61 || u > 16 && u < 19 && y === 61 ? '#dcb04a' : p; };
  const team = (u, a, y, c, p) => { const A = col('idol7', c), G = '#d9ac48', b = u - 13 + (y - 53) * 1.25, r = crew(u, y); return Math.abs(b) < 2.6 ? b > 1.4 ? sh(A, -.18) : A : epau(a, y) ? (Math.floor(u + 40) + y) % 3 ? G : sh(G, .4) : r < 8 ? r > 6.8 ? sh(G, -.16) : G : a < .6 && y > 58 ? y % 2 ? G : '#d8d2c6' : Math.abs(a - 17.5) < .6 && y > 60 ? '#dbd6cc' : p; };
  const tank = (q, a, y) => { const n = 58.5 + (a < 8 ? (1 - a / 8) * 1.4 : 0); return y < n ? a >= 8 && a < 11 ? q.p : SKINC : y < n + 1 ? '#f4f1ea' : q.p; };
  const CHEST = {
    fit5: (u, a, y, c) => { const q = PAL.fit5[c], e = 9 + (63 - y) * .3; if (a >= e) return a < e + 1.4 ? lum(q.p) > 200 ? '#aeb4c2' : '#f4f1ea' : a < e + 5 - (y - 52) * .3 ? sh(q.j, .35) : Math.abs(a - 21.5) < 1 && y > 57 ? '#f4f1ea' : u > 22 ? sh(q.j, -.18) : q.j; return tank(q, a, y); },
    fit5w1: (u, a, y, c) => { const q = PAL.fit5[c], n = 58 + (24 - a) * .5; return a > 15 && y > n ? y < n + 1.6 ? sh(q.j, .35) : a < 17 ? '#f4f1ea' : u > 20 ? sh(q.j, -.18) : q.j : a > 17 ? SKINC : tank(q, a, y); },
    base: (u, a, y, c, p) => { const r = crew(u, y); return r < 8.4 ? SKINC : r < 10 ? '#6f93b8' : y === 60 || y === 61 ? '#8fb0cc' : Math.abs(a - 18.5) < .6 && y > 59 ? sh(p, -.1) : p; },
    home1: (u, a, y, c, p) => { const pip = '#f3eee2', w = (60 - y) * .62, l = w + 6.4 - (y - 51) * .3; if (a < w) return SKINC; if (y < 61 && a < l) return a > l - 1.2 || y === 60 ? pip : sh(p, u < 0 ? .3 : .2); if (a < 1 && y > 60) return y === 62 ? pip : sh(p, -.32); return plaid(p, Math.floor((u + 40) / 2.4), Math.floor((y + 1) / 2.4)); },
    cnyc2: (u, a, y, c, p) => { const g = c === 2 ? '#3f64a0' : '#d9a53a', fl = c === 2 ? '#3f64a0' : '#ecc979'; if (a < 8.4 && y < 54) return y === 48 || a < 1 ? g : sh(p, y === 53 ? -.2 : .1); if (u < 1 && u > -19 && Math.abs(y - 54.6 + u * .44) < 1) return g; if (a < 1 && y === 55 || Math.abs(u + 8) < 1 && y === 58) return '#f6dc8a'; return F64(u, y, [[10, 57], [17, 61], [4, 62], [-16, 62.5], [-22, 60]], fl, '#f6dc8a') || p; },   // 斜襟往畫面左邊（右衽）
    cnyc1: (u, a, y, c, p) => { const g = '#d9a53a'; if (a < 8.4 && y < 54) return a < .6 ? sh(p, -.4) : sh(p, y === 48 ? .24 : y === 53 ? -.3 : -.1); const v = (y - 55) % 5; if (a < 9 && y > 54) { if (v === 1) return a < 1 ? '#f6dc8a' : g; if ((v === 0 || v === 2) && (a > 7 || a < 1 && v)) return g; } return a < .6 ? sh(p, -.34) : p; },
    home6: (u, a, y, c, p) => { const w = (62 - y) * .74, l = w + 6 - (y - 51) * .24; if (a < w) return crew(u, y) < 7.6 ? SKINC : '#f6f3ec'; if (y < 62 && a < l) return a > l - 1.1 || y === 61 ? sh(p, .44) : sh(p, .24); return F64(u, y, [[-20, 59], [15, 58], [21, 62], [-12, 62.5]], c === 1 ? '#f6dc8a' : '#fbf3ec', c === 1 ? '#e08a4a' : '#f0c45a') || (a < .6 ? sh(p, -.34) : p); },
    xmasc1: (u, a, y, c, p) => { const wh = '#f6f3ec'; if (a < 8.6 && y < 54) return y === 53 ? sh(p, -.24) : Math.floor(u + 40) % 2 ? sh(p, .22) : sh(p, .06); if (y === 56) return Math.floor((u + 40) / 2) % 2 ? wh : p; if (a < 9 && y > 57) { const w = (y - 58) * 1.3; if (y === 58) return a < 1 ? '#e8b83c' : wh; return a < w ? (Math.floor(u + 40) * 2 + y * 3) % 7 ? '#3f8a45' : ['#d8403a', '#f2d06a', '#4f7fd0'][y % 3] : wh; } return a > 20 && y % 4 === 1 ? '#f2d06a' : p; },
    idol1: (u, a, y, c, p) => { const e = 5.4 + (63 - y) * .5, ed = c === 1 ? '#e8edf6' : '#dcb04a'; if (a < e) return crew(u, y) < 8 ? SKINC : c ? '#f6f3ec' : '#5b6072'; if (a < e + 2.2) return a < e + 1.2 ? ed : sh(ed, -.18); if (epau(a, y)) return (Math.floor(u + 40) + y) % 3 ? ed : sh(ed, .4); return ((Math.floor(u + 40) >> 1) + (y >> 1) * 2) % 5 === 0 ? c ? sh(p, .75) : '#f4d684' : p; },
    idol2: (u, a, y, c, p) => { const e = a - (62 - y) * .14, end = u < 0 ? 63 : 57, r = crew(u, y); if (e > 5 && e < 10 && y <= end) return y === end - 1 || y === end - 2 ? '#7fa3cc' : e > 8.8 ? '#dcd8ce' : '#f4f1ea'; if (r < 8.4) return SKINC; if (r < 10.4) return sh(p, -.16); if (u > -4 && u < 11 && y > 58) return y < 60 ? '#e8834a' : y === 62 && u > -1 && u < 8 ? '#4a4f5c' : '#fffdf8'; return p; },
    idol3: (u, a, y, c, p) => blazer(u, a, y, c, p), idol3b: (u, a, y, c, p) => blazer(u, a, y, c, p),
    idol4: (u, a, y, c, p) => { const st = c === 2 ? '#c39a5c' : '#e8c98a', e = 6.4 + (63 - y) * .46, l = e + 6 - (y - 52) * .2; if (a < e) return crew(u, y) < 8 ? SKINC : y > 60 && a < 2.6 ? '#d8584a' : '#f4f1ea'; if (a < l) return a > l - 1.1 ? st : sh(p, u < 0 ? .26 : .16); return y === 60 && a > 12 && a < 22 || Math.abs(a - 23) < .6 ? st : p; },
    idol5: (u, a, y, c, p) => jacket(u, a, y, p, 6 + (63 - y) * .42, c === 2 ? '#5b6072' : '#f6f3ec', c === 2 ? '#c39a4c' : '#e8ecf2') || (u < -15 && Math.abs(u + 26 - (63 - y) * 1.3) < 1.6 ? sh(p, .46) : p),
    idol6: (u, a, y, c, p) => { const w = 2 + (61 - y) * .8, wv = sh(p, .4), k = Math.floor(u + 40); if (Math.abs(u + (y - 50) * 1.5 - 13) < 1.5 && a >= 1) return BAG; if (a < w) return crew(u, y) < 7.6 ? SKINC : a > w - 2.4 && y < 56 ? '#e9e2d6' : '#fbf7f0'; if (a < w + 2) return k % 2 ? sh(p, -.13) : sh(p, -.05); return y === 60 ? k % 5 === 2 ? '#fff3cf' : wv : (y === 59 || y === 61) && k % 5 === 2 ? wv : p; },
    idol7: (u, a, y, c, p) => team(u, a, y, c, p), idol7f: (u, a, y, c, p) => team(u, a, y, c, p),
    fit1: (u, a, y, c) => { const p = ['#f4efe6', '#4c4f5c', '#d8553f'][c], r = Math.hypot(u / 1.55, y - 48); return r < 9.2 ? SKINC : r < 10.6 ? sh(p, c === 1 ? .16 : -.1) : Math.floor(a) % 3 === 1 ? sh(p, c === 1 ? .07 : -.045) : p; },
    fit2: (u, a, y, c, p) => { const q = PAL.fit2[c]; return jacket(u, a, y, p, 6 + (63 - y) * .42, q.t, q.z, 5.6) || (u < -15 && Math.abs(u + 26 - (63 - y) * 1.3) < 1.6 ? sh(p, .5) : p); },
    fit3: (u, a, y, c) => { const q = PAL.fit3[c], n = 59 + (a < 9 ? (1 - a / 9) * 1.6 : 0); if (y < n) return a >= 9.5 && a < 11.5 ? q.p : SKINC; if (a > 17) return SKINC; return y < n + 1 ? sh(q.p, .3) : q.dot && Math.floor(u + 40) % 5 === 0 && y % 3 === 1 ? q.dot : q.p; },
    fit4: (u, a, y, c) => { const q = PAL.fit4[c], n = 55.4 + (u + 12) * .3; if (u > 15 || y < n) return SKINC; if (y < n + 1.4) return q.e; const k = (Math.floor(u + 40) + y * 2) % 5; return k === 0 ? sh(q.p, .75) : k === 2 ? sh(q.p, .22) : q.p; },
    fit6: (u, a, y, c) => { const q = PAL.fit6[c], n = 54.4 + (u + 8) * .32; if (y < n) return SKINC; return y < n + 2.2 ? (Math.floor(u + 40) % 2 ? sh(q.p, c === 2 ? -.12 : .3) : sh(q.p, c === 2 ? -.04 : .14)) : Math.floor(u + 40) % 4 === 0 ? sh(q.p, -.1) : q.p; },
    fit7: (u, a, y, c) => { const q = PAL.fit7[c], lt = lum(q.p) > 200; if (a < 7.6 && y < 54) return y === 53 ? sh(q.p, lt ? -.2 : -.2) : sh(q.p, lt ? -.05 : .16); return a > 20 ? sh(q.p, -.1) : q.p; },
    fit8: (u, a, y, c) => { const q = PAL.fit8[c]; if (a > 16.5) return SKINC; if (a >= 9 && a < 14) return a < 10 ? sh(q.p, lum(q.p) > 200 ? -.1 : .25) : q.p; if (y < 59) return SKINC; return y === 59 ? sh(q.p, lum(q.p) > 200 ? -.1 : .25) : q.p; },
    fit9: (u, a, y, c) => { const q = PAL.fit9[c], e = 3 + (y - 50) * .85; if (a < e && a > e - 2.6 && y < 57) return q.p; if (y >= 57 && a < e + 1) return y === 57 && a < 3 ? sh(q.p, -.2) : a > e - .4 ? sh(q.p, .25) : q.p; return SKINC; },
    fit10: (u, a, y, c) => { const q = PAL.fit10[c], n = 56 + (u + 14) * .22; if (u > 15 || y < n) return SKINC; if (y < n + 1.2) return sh(q.p, .35); return (Math.floor(u + 40) * 3 + y * 5) % 17 === 0 ? q.d : q.p; },
    cool1: (u, a, y, c) => { const q = PAL.cool1[c], lt = lum(q.p) > 200, w = (62 - y) * .56, l = w + 6.2 - (y - 51) * .22; if (a < w) return SKINC; if (y < 62 && a < l) return a > l - 1.1 || y === 61 ? sh(q.p, lt ? -.2 : -.26) : sh(q.p, lt ? .5 : u < 0 ? .3 : .2); return a < .6 ? sh(q.p, lt ? -.16 : -.3) : Math.abs(a - 19) < .6 && y > 60 ? sh(q.p, lt ? -.1 : -.2) : q.p; },
    cool2: (u, a, y) => { const w = '#f3f0e8', n = 55.5 + (a < 8.4 ? Math.sqrt(1 - (a / 8.4) ** 2) * 4 : 0), o = 14 + Math.max(0, y - 57) * .5; if (a >= o || y < n && a < 8.4) return SKINC; return a > o - 1.2 || y < n + 1.2 && a < 9.2 ? '#d5d0c4' : w; },
    cool3: (u, a, y, c) => { const q = PAL.cool3[c], w = y < 54 ? 9 : Math.sqrt(Math.max(0, 1 - ((y - 52) / 5) ** 2)) * 9, o = 16 + Math.max(0, y - 57) * .8; if (a >= o || a < w) return SKINC; if (a > o - 1.6 || y < 58 && a < w + 1.8) return q.t; if (y < 60) return q.p; const x = Math.floor(u), top = y < 62;   // 號碼只露出上半截
       return x >= -8 && x < -1 ? top || x > -4 ? q.t : q.p : x >= 1 && x < 8 ? top || x > 5 ? q.t : q.p : q.p; },
    cool4: (u, a, y, c) => { const q = PAL.cool4[c], lt = lum(q.k) > 200, e = 7 + (63 - y) * .3, l = e + 7 - Math.abs(y - 57) * .5; if (a < 8.4 && y < 54) return y === 53 ? sh(q.k, -.22) : Math.floor(u + 40) % 3 ? sh(q.k, lt ? -.03 : .16) : sh(q.k, lt ? -.12 : .04); if (a < e) return sh(q.k, lt ? 0 : .08); if (a < e + 1) return sh(q.p, -.34); if (a < l) return sh(q.p, u < 0 ? .28 : .16); if (a < l + 1) return sh(q.p, -.2); return q.p; },
    bold1: (u, a, y, c, p) => { if (y < 58) return a >= 9 && a < 11 ? p : SKINC; if (a > 16.5) return SKINC; return y === 58 ? sh(p, .34) : (Math.floor(u + 40) + y) % 3 === 0 ? sh(p, -.24) : p; },
    bold2: (u, a, y, c, p) => { const wt = lum(p) > 200, e = 7.4 + (y - 53) * 1.05; if (a < 7.6 && y < 54) return y === 53 ? sh(p, wt ? -.14 : -.2) : sh(p, wt ? -.04 : .14); return a < e ? a > e - 1.2 ? sh(p, wt ? -.1 : .25) : p : SKINC; },
    bold3: (u, a, y, c, p) => { const e = 2.6 + (63 - y) * .55; if (a < e) return Math.abs(a - (61 - y) * .62) < .5 && y > 51 && y < 61 || a < 1.1 && y > 60 && y < 63 ? '#f2cf6a' : SKINC; if (a < e + 1) return sh(p, -.24); if (a < e + 5.4 - (y - 52) * .2) return sh(p, u < 0 ? .36 : .2); return Math.abs(u + 17 - (y - 58) * .5) < 1 && y > 56 ? sh(p, .3) : p; },
    bold4: (u, a, y, c) => { const q = PAL.bold4[c], n = 59 + (a < 9 ? (1 - a / 9) * 1.4 : 0); if (y < n) return a >= 9.5 && a < 11 ? q.n || q.e : SKINC; if (a > 17) return SKINC; if (y < n + 1) return q.n || q.e; const k = (Math.floor(u + 40) + y * 2) % 5; return k === 0 ? q.e : k === 2 ? sh(q.p, .22) : q.p; },
    bold5: (u, a, y, c, p) => { const q = PAL.bold5[c], e = 2.4 + (63 - y) * .6, w = (57 - y) * 1.3; if (a < e) return y > 49 && y < 58 && Math.abs(a - w) < .9 ? '#f2cf6a' : SKINC; if (a < e + 1) return sh(q.l, .4); if (a < e + 6 - (y - 52) * .2) return q.l; const k = (Math.floor(u + 40) + y * 2) % 5; return k === 0 ? q.e : k === 2 ? sh(p, .22) : p; },
    bold6: (u, a, y, c, p) => { const q = PAL.bold6[c], r = crew(u, y), wt = lum(p) > 200; if (r < 8.4) return SKINC; if (r < 10) return sh(p, wt ? -.12 : .22); return y > 59 && a < 7.5 ? q.k : Math.abs(a - 18.5) < .6 && y > 58 ? sh(p, wt ? -.12 : -.2) : p; },
    bold7: (u, a, y, c, p) => { const wt = lum(p) > 200, n = 60.4 - (a / 9) ** 2 * 1.4; if (a > 14) return SKINC; if (a >= 9) return a < 10 ? sh(p, wt ? -.14 : .24) : p; return y < n ? SKINC : y < n + 1 ? sh(p, wt ? -.14 : .24) : p; },
    bold8: (u, a, y, c) => { const q = PAL.bold8[c], n = 58 + (a < 8 ? (1 - a / 8) * 2.4 : 0); if (y < n) return a >= 9 && a < 10.4 ? q.n || q.e : SKINC; if (a > 17) return SKINC; if (y < n + 1) return q.n || q.e; const k = (Math.floor(u + 40) + y * 2) % 5; return k === 0 ? q.e : k === 2 ? sh(q.p, .22) : q.p; },
    bold9: (u, a, y, c) => { const q = PAL.bold9[c], r = crew(u, y), o = 15 + Math.max(0, y - 57) * .6; const w = u - 9.4 - (y - 50) * .5; if (w > 0 && w < 9.4) { const st = Math.floor(y + w * .45) % 5 === 0, sd = w > 7.8 ? -.2 : Math.abs(w - 4.6 + (y - 57) * .1) < .5 ? -.15 : w < 1 ? .3 : 0; return sd ? sh(st ? q.t : '#f3efe6', sd) : st ? q.t : '#f3efe6'; } if (a >= o || r < 8.4) return SKINC; return r < 10 || a > o - 1.4 ? sh(q.n, .32) : Math.abs(a - 9) < .7 && y > 57 ? sh(q.n, .32) : q.n; },
    idol4f: (u, a, y, c) => { const p = col('idol4', c), st = c === 2 ? '#c39a5c' : '#e8c98a', e = 5.4 + (63 - y) * .5; if (a < e) return Math.hypot(u / 1.2, y - 49) < 8 ? SKINC : '#f4f1ea'; if (a < e + 5) return a > e + 4 ? st : sh(p, .2); return y === 61 && a > 13 ? st : p; },
    idol6f: (u, a, y, c) => { const p = col('idol6', c), w = 1.4 + (59 - y) * .8; if (Math.abs(u + (y - 50) * 1.5 - 12) < 1.4 && a >= w) return BAG; if (a < w) return SKINC; if (a < w + 1.6) return sh(p, -.13); if (a < 1 && y > 59) return y % 3 === 1 ? '#fff3cf' : sh(p, -.13); return y > 60 && y < 62 ? Math.floor(u + 40) % 4 === 1 ? '#fff3cf' : sh(p, .4) : p; },
  };
  // 嘴：平常一條短線，笑和眨眼一個小小的開口；嘴角放平、往上只留淡淡一格（使用者 2026-12-24 選「甲・微微笑」，跟雇員同一種）。lip：有擦口紅，嘴型不變只換唇色
  const mouth = (both, K, flat, open, lip) => { const li = flat ? mix(K.m, '#b8404e', .45) : mix(K.m, '#c8344c', .6), m = lip ? li : flat ? mix(K.m, K.o, .3) : K.m, d = lip ? mix(li, '#5e2426', .34) : mix(K.m, '#5e2426', .5), p = (u, y, c) => both(31 - u, y, c);
    if (open) { for (let u = 0; u < 3; u++) p(u, 39, lip ? li : d); p(3, 39, mix(m, K.b, .5)); p(3, 38, mix(m, K.b, .86)); p(0, 40, mix(d, '#c85a62', .55)); p(1, 40, mix(d, '#c85a62', .55)); p(2, 40, mix(d, K.b, .4)); p(0, 41, lip ? li : mix(d, K.b, .3)); p(1, 41, mix(lip ? li : d, K.b, .5)); return; }
    p(0, 40, m); p(1, 40, m); p(2, 40, mix(m, K.b, .5)); p(2, 39, mix(m, K.b, .86)); if (lip) p(0, 41, mix(li, K.b, .45)); p(0, 42, K.k); };
  root.XiaodaoAvatar = { pixels, portrait, HS, HAIRS, IRIS: Object.keys(IRIS), EYES: ['lash', 'flat'], SKINS: Object.keys(SKIN), IDOL, FIT, CLOTHES: Object.keys(CLOTHES) };
})(typeof window !== 'undefined' ? window : globalThis);
