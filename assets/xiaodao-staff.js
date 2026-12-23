// 雇員（2026-12-11 使用者：在小島買「猛男」「美女」放在房間當服務生，簽長約，會在房間裡走動）
// 網站自己畫的原創角色（穿工作制服），一個人 15 × 35 顆（腳底中間是 (0, 0)），朝左前畫好，朝右前左右翻；背面另一張。
// XiaodaoStaff.pixels(key, c, { dir, step, pose }) → [[dx, dy, 顏色, 發光], ...]（光從左上來、外面描一圈深色邊）
// XiaodaoStaff.walkGrid(s, room, fi)：哪些格子能走（斜看、平面圖同一套）；walker()／tick()：在擺的那格附近慢慢走、停下來換朝向、不疊在一起；晚上偶爾打哈欠、偷看手機
// 第一輪審稿（2026-12-11，像素美術指導、文組妹妹、室內設計師）：猛男的二頭肌和胸線、倒三角；美女救生員改連身泳衣＋白短外套＋救生浮條；接待 A 字裙；美女調酒師酒紅背心；
//   不疊在一起、門口不停人、每款不同的走動範圍（救生員繞泳池）、作客版台詞、晚上的動作（張嘴、瞇眼、飄 z；手機冷光、頭往前）
(function (root) {
  const X = root.XiaodaoRules, hash = X.hash;
  const GW = 15, GH = 35, CX = 7, FOOT = 34, LEGN = 13;   // LEGN：站著腿有幾排
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const sh = (c, f) => { const a = hex(c); return toHex(f > 0 ? a.map(v => v + (255 - v) * f) : a.map(v => v * (1 + f))); };
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };

  // ---------- 2026-12-23 換新臉（使用者：「人的臉都畫得偏醜」）：頭、膚色、頭髮、描邊、大頭照跟「自己的小人」（xiaodao-avatar.js）同一套畫法，身體照舊 ----------
  const lum = c => { const a = hex(c); return a[0] * .3 + a[1] * .59 + a[2] * .11; }, dk = c => { const L = lum(c); return L < 52 ? toHex(hex(c).map(v => v * 52.6 / Math.max(L, 6))) : c; };   // 最暗收在亮度 52
  // 膚色：b 本色、l 亮、k 暗、o 描邊、G 腮紅、m 嘴（暗的往紅、橘走，不要灰）
  const SKIN = { '#f2cfae': { b: '#f9dabd', l: '#ffe9d6', k: '#efbc9e', o: '#b9735c', G: '#f6b3a0', m: '#d07e6e' }, '#dcaa80': { b: '#e6b48a', l: '#f3cba5', k: '#d0946a', o: '#8f5239', G: '#e39a7a', m: '#bd6553' }, '#b98058': { b: '#c68d64', l: '#d9a67c', k: '#a96e4a', o: '#71402b', G: '#d28162', m: '#a8533f' }, '#8a5a3c': { b: '#9a6746', l: '#b27e5a', k: '#7f4f35', o: '#54301f', G: '#ae6a4e', m: '#8c4538' } };
  const skinOf = c => SKIN[c] || { b: c, l: mix(c, '#fff0dc', .4), k: mix(c, '#b04a28', .26), o: mix(c, '#5a2014', .55), G: mix(c, '#ee7a66', .4), m: mix(c, '#a02c2c', .6) };
  // 髮色：很深的先提亮一點，髮流才看得出來；h 本色、H L 亮面、d g 暗、o 描邊、b 眉毛
  const HAIR_UP = { '#2a2622': '#464250', '#3a2a20': '#503a2e' }, DYE = { '#c9c4bc': { H: '#dedbd6', L: '#f3f1ee', d: '#8b867f', g: '#aaa59e', o: '#625d58', b: '#8f8a84' }, '#c8a060': { H: '#e2c184', L: '#f6e0ae', d: '#94703a', g: '#b28b4e', o: '#6a4c26', b: '#96733e' } };
  const hairOf = c0 => { const c = HAIR_UP[c0] || c0; if (DYE[c]) return { h: c, ...DYE[c] }; const q = hex(c), cool = Math.max(...q) - Math.min(...q) < 26 ? '#a9a6c4' : '#ffc78c'; return { h: c, H: mix(c, cool, .24), L: mix(c, cool, .42), d: dk(mix(c, '#3a1c22', .36)), g: dk(mix(c, '#3a1c22', .18)), o: dk(mix(c, '#2a1418', .55)), b: c }; };
  const IRIS = { brown: ['#5a3628', '#8a5230', '#c98a4e'], black: ['#3c3a44', '#565463', '#8b8a9c'], gray: ['#4a5060', '#7d8698', '#b9c1ce'], blue: ['#34497a', '#4f79b4', '#93c0e4'], green: ['#35543f', '#5a8a5c', '#a4c98a'], forest: ['#2f4436', '#425e4a', '#6a8a70'], smoke: ['#3f4048', '#5f616b', '#878993'], amber: ['#5a3620', '#8e5e2c', '#bb8b48'] };

  // 屋裡走動的頭：17 欄，第 8 欄是身體中間（畫的是朝左前）；y 是第一排在第幾排（脖子在第 11 排）
  // h 頭髮、d 髮流和縫隙、H 分線旁邊那條亮的、I 髮圈（tie）、s 皮膚；f 正面、b 背面（朝左後）
  const FACE_M = { y: 1, r: ['....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '.....ssssss......'] };   // 猛男：下巴寬一點
  const FACE_F = { y: 1, r: ['....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '....ssssssss.....', '.....ssssss......', '......ssss.......'] };
  const NAPE = { y: 5, r: ['...ssssssssss....', '...ssssssssss....', '...ssssssssss....', '....ssssssss.....', '.....ssssss......', '......ssss.......'] };
  const HEAD = {
    short: { f: { y: 0, r: ['.....hhh.hh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhdhdhdhhh....', '...hd......hh....', '...d........h....', '............h....'] },
      b: { y: 0, r: ['.....hhh.hh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhdhhdhhh....', '...hhhdhhdhhh....', '....hhdhhhdh.....', '....dhhdhhhd.....', '.....d.hd.d......'] } },
    // 油頭：全部往後梳，額頭整片露出來，頂上厚一點
    slick: { f: { y: 0, r: ['....hhhhhhh......', '...hhhhhhhhh.....', '...hhdhhdhhhh....', '...hdhhdhhdhh....', '...d......dhh....', '...........hh....', '...........hh....', '............h....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhdhhdhhdh....', '...hhdhhdhhdh....', '...hdhhhdhhdh....', '....dhhdhhhd.....', '....dhhdhhd......', '.....dddddd......'] } },
    // 寸頭：貼著頭皮薄薄一層
    buzz: { flat: 1, f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '....hhhhhhhhh....', '....hddddddhh....', '....d......dh....', '...........dh....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...dhhhhhhhhd....', '....dhhhhhhd.....', '.....dddddd......'] } },
    curly: { f: { y: -1, r: ['.....hhh.hhh.....', '...hhhdhhhhhhh...', '..hhhddhhhhdhhh..', '..dhhhhhhhdhhhh..', '..hhhdhhhhhhhdh..', '..hhhd.dhd.dhhh..', '..dhd......dhhd..', '...d........hh...', '............d....'] },
      b: { y: -1, r: ['.....hhh.hhh.....', '...hhhdhhhhhhh...', '..hhhhdhhhhhhhh..', '..hhhddhhhhdhhh..', '..dhhhhhhhdhhhd..', '..hhhdhhdhhhhhh..', '..hhhddhhhhdhhh..', '..dhhhhhhhddhhd..', '...hhhdhhhhhhh...', '....dhhhddhhd....', '.....d.hh.d......'] } },
    // 長髮照小人那一版（avatar 分支 349b46b），只少眼睛正上方那一顆瀏海（留著像皺眉）
    long: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhdhhdhdhh....', '...h.......hh....', '...h........h....', '...h........h....', '...h........h....', '...h........h....', '...h........h....', '..hh........hh...', '..hh........hh...', '..h..........h...', '..h..........h...', '..h..........h...', '..h..........h...', '..h..........h...', '..d..........d...'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhdhhhhhh....', '...hhhdhhdhhh....', '...hhhdhhdhhh....', '...hhdhhhdhhh....', '...hhdhhhhdhh....', '...hhdhhhhdhh....', '...hhdhhdhdhh....', '...hhhdhdhhhh....', '...hhhdhdhhhh....', '....hhdhhdhh.....', '....dhhhhhhd.....'] } },
    // 俐落的短鮑伯：左右跟其他髮型一樣寬，下緣剪平停在下巴（原本圓圓一大球，頭大臉小、看起來年紀小）
    bob: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhdhhhh....', '...hhhhd.dhhh....', '...hhhd...dhh....', '...hhd.....hh....', '...h.......hh....', '...h.......hh....', '...hh......hh....', '...hh......hh....', '...dd......dd....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhdhhhhhh....', '...hhhdhhdhhh....', '...hhdhhhdhhh....', '...hhdhhhhdhh....', '...hhhhhhhhhh....', '...dddddddddd....'] } },
    // 低馬尾（原本綁得高高的看起來年紀小）：綁在後頸，尾巴垂到肩膀前面
    pony: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhdhhh....', '...hhhhdd.dhh....', '...hhd.....hh....', '...hd......hh....', '...h.......dh....', '...h........h....', '...h........II...', '...d........hhh..', '............hhh..', '............hhh..', '.............hh..', '.............hd..', '.............d...'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhdhhhh....', '...hhdhhhhdhh....', '...hhhdhhhdhh....', '....hhdhhdhh.....', '....dhhdhhhd.....', '......dIId.......', '......hhhh.......', '......hdhh.......', '......hdhh.......', '......hhdh.......', '.......hd........', '.......dd........'] } },
    // 美女救生員專用（文組妹妹複看：平瀏海、紅髮圈馬尾看起來年紀小）：中分長髮露出額頭；馬尾收到背後，正面看不到
    longmid: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhdhhhh....', '...hhhhd.dhhh....', '...hhhd...dhh....', '...hhd.....hh....', '...h........h....', '...h........h....', '...h........h....', '...h........h....', '...h........h....', '..hh........hh...', '..hh........hh...', '..h..........h...', '..h..........h...', '..h..........h...', '..h..........h...', '..h..........h...', '..d..........d...'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhdhhhhhh....', '...hhhdhhdhhh....', '...hhhdhhdhhh....', '...hhdhhhdhhh....', '...hhdhhhhdhh....', '...hhdhhhhdhh....', '...hhdhhdhdhh....', '...hhhdhdhhhh....', '...hhhdhdhhhh....', '....hhdhhdhh.....', '....dhhhhhhd.....'] } },
    ponyback: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhdhhh....', '...hhhhdd.dhh....', '...hhd.....hh....', '...hd......hh....', '...h.......dh....', '...h........h....', '...d........h....', '............d....'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhhhhhhh....', '...hhhhhdhhhh....', '...hhdhhhhdhh....', '...hhhdhhhdhh....', '....hhdhhdhh.....', '....dhhdhhhd.....', '......dddd.......', '......hhhh.......', '......hdhh.......', '......hdhh.......', '......hhdh.......', '.......hd........', '.......dd........'] } },
    // 包頭：圓髻在後腦上方（身高才不會多出一截）
    bun: { f: { y: -1, r: ['.........hhhh....', '.....hhhhhhdhh...', '....hhhhhhIIi....', '...hhhhhdhhhh....', '...hhhdd.dhhh....', '...hdd.....hh....', '...h.......dh....', '...h........h....', '...h........h....', '...d.............'] },
      b: { y: -1, r: ['.....hhhhhh......', '.....hhdhhh......', '....hhIiIIhh.....', '...hhhhdhhhhh....', '...hhhdhhdhhh....', '...hhdhhhhdhh....', '...hhhhhhhhhh....', '....hhhhhhhh.....', '....hhhhhhhh.....', '.....dhhhhd......'] } },
    // 低髮髻：頭頂平整，髻盤在後腦低處（正面只在右後方露一塊）
    lowbun: { f: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhdhhhh....', '...hhhdd.dhhh....', '...hdd.....hh....', '...h.......dh....', '...h........hh...', '...h........hhh..', '...d.........hd..', '.............d...'] },
      b: { y: 0, r: ['.....hhhhhh......', '....hhhhhhhh.....', '...hhhhhhhhhh....', '...hhhhdhhhhh....', '...hhhdhhdhhh....', '...hhdhhhhdhh....', '....hhhhhhhh.....', '....hhhhhhhh.....', '....hhdhhdhh.....', '....hhhddhhh.....', '.....dhhhhd......'] } },
  };
  const EYES = [['lL', '.J'], ['Ll', 'J.']];   // 眼睛一顆寬兩顆高，外側一點淡淡的眼尾（跟小人一樣）
  // 一顆頭 → [{ x 欄差, y 排, c 顏色, o 描邊色 }]（已經翻好面、打好光）；mood：'yawn' 閉眼張嘴、'phone' 低頭看手機（下半張臉照到冷光）
  function headCells(who, front, flip, mood) {
    const K = skinOf(who.skin), HC = hairOf(who.hair), art = HEAD[who.hs][front ? 'f' : 'b'], m = new Map(), id = (x, y) => (y + 20) * 64 + x + 20, fx = x => flip ? -x : x, tie = who.tie || '#cf5548';
    const lay = (a, part) => a.r.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '.') return; const x = fx(c - 8), y = a.y + r; m.set(id(x, y), { x, y, ch, part }); }));
    lay(front ? who.g === 'm' ? FACE_M : FACE_F : NAPE, 'face'); lay(art, 'hair');
    const at = (x, y) => m.get(id(x, y)), P = (x, y) => (at(x, y) || {}).part; let top0 = 99; m.forEach(c => { if (c.part === 'hair' && c.y > -1) top0 = Math.min(top0, c.y); });
    m.forEach(c => { const { x, y, ch } = c;
      if (c.part === 'face') { c.o = K.o; c.c = P(x, y - 1) === 'hair' ? K.k : P(x + 1, y) !== 'face' ? K.k : P(x - 1, y) !== 'face' && y > 4 ? K.l : K.b; if (!front) c.c = P(x, y - 1) === 'hair' || x > 0 ? K.k : K.b; return; }
      c.o = HC.o; if (ch === 'i') { c.c = '#e8c35a'; c.o = '#8a6a20'; return; } if (ch === 'I') { c.c = x > 2 ? sh(tie, -.18) : tie; c.o = sh(tie, -.45); return; } if (ch === 'd') { c.c = HC.d; return; } if (ch === 'H') { c.c = HC.H; return; }
      const R1 = P(x + 1, y) == null, R2 = P(x + 2, y) == null, low = P(x, y + 1) == null; c.c = R1 || low ? HC.g : R2 && y > 1 ? HC.g : HC.h; });
    if (front && Math.abs(lum(HC.h) - lum(K.b)) < 45) m.forEach(c => { if (c.part === 'hair' && c.ch === 'h' && [[1, 0], [-1, 0], [0, 1]].some(([u, v]) => P(c.x + u, c.y + v) === 'face')) { c.c = HC.d; c.ch = 'd'; } });   // 髮色跟膚色太接近：碰到臉的那一圈加深
    if (HEAD[who.hs].flat) m.forEach(c => { if (c.part === 'hair' && c.ch === 'h') c.c = (c.x + c.y) % 2 ? HC.h : c.x < 2 && c.y < 3 ? mix(HC.h, HC.H, .4) : mix(HC.h, HC.g, .45); });   // 寸頭：短短的髮根，不要亮面（像安全帽）
    else for (let x = -6; x <= 4; x++) { const y = top0 + 2 + Math.round(((x + 1) / 5.5) ** 2 * 2.4), c = at(x, y); if (c && c.part === 'hair' && c.ch === 'h' && x !== 2) c.c = x >= -4 && x <= 0 ? HC.L : HC.H; const e = at(x, y - 1); if (e && e.part === 'hair' && e.ch === 'h' && x >= -5 && x <= -1) e.c = HC.H; }   // 頭頂一道弧形的亮面
    if (!front && art.r.length > 13) for (let x = -5; x <= 3; x++) { const c = at(x, top0 + 8 + Math.round(((x + 1) / 5) ** 2 * 1.4)); if (c && c.part === 'hair' && c.ch === 'h') c.c = HC.H; }
    if (front) { const deep = lum(K.b) < 150, EY = deep ? '#3f2a2a' : '#472e30', ir = IRIS[who.iris || 'brown'], E = { L: EY, l: mix(EY, K.b, .55), J: deep ? EY : who.dimEye || lum(ir[1]) > 100 ? ir[0] : ir[1] }, dn = mood === 'phone' ? 1 : 0, set = (c, y, q) => { const p = at(fx(c - 8), y); if (p && p.part === 'face') p.c = q; }, mo = who.lip ? mix(K.m, '#c8344c', who.redLip || .3) : deep ? mix(K.m, '#e08a7c', .3) : K.m;
      if (deep && mood !== 'yawn') [4, 7, 8, 11].forEach(c => { set(c, 6 + dn, K.l); set(c, 7 + dn, K.l); }); [4, 11].forEach(c => set(c, 8, mix(K.G, K.b, who.g === 'm' ? .55 : .25)));
      if (mood === 'yawn') { [[5, 7], [6, 7], [9, 7], [10, 7]].forEach(([c, y]) => set(c, y, EY)); [[7, 9], [8, 9]].forEach(([c, y]) => { set(c, y, '#8a3a3a'); }); set(7, 10, mix('#8a3a3a', '#c85a62', .5)); set(8, 10, mix('#8a3a3a', '#c85a62', .5)); }
      else { set(7, 9, mo); set(8, 9, mix(mo, K.b, .45));
        [5, 9].forEach((c, k) => EYES[k].forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') set(c + u, 6 + v + dn, E[ch]); }))); }
      if (who.mark) who.mark(set, K, HC, mood, dn, mo);
      if (mood === 'phone') m.forEach(c => { if (c.part !== 'face' || c.x < -4 || c.x > 3) return; const f = (c.y >= 9 ? .34 : c.y === 8 ? .2 : 0) * (deep ? .62 : 1); if (!f) return; const a = hex(c.c); c.c = mix(toHex([a[0] * .357 + 20, a[1] * .38 + 20, a[2] * .537 + 26]), '#b9d2f2', f); c.glow = 1; }); }   // 手機照在下半張臉的冷光：先換成晚上的顏色再混一點藍，分兩階（只在晚上，不再調暗）
    return [...m.values()];
  }
  // ---------- 身體（第 11～21 排）、腳（第 22～34 排）：2026-12-23 頭換新以後，身體短一排、腿長兩排----------
  // T 上衣、K 上臂（袖子或皮膚）、a 前臂、n 手、b 腰帶、B 褲子（臀）、u 大腿、l 小腿、o 鞋
  // 男（第一輪審稿：要看得出猛）：胸寬 7、腰寬 5（倒三角）；上臂 3 顆寬、外側凸一顆（二頭肌），上色時亮／本色／暗三階
  const BODY = {
    m: ['......sss......', '..KKTTTTTTTKK..', '.KKKTTTTTTTKKK.', 'KKKKTTTTTTTKKKK', '.KKKTTTTTTTKKK.', '.KKK.TTTTT.KKK.', '.aaa.TTTTT.aaa.', '.aaa.TTTTT.aaa.', '.aaa.TTTTT.aaa.', '.nnn.bbbbb.nnn.', '.....BBBBB.....'],
    f: ['......sss......', '....KTTTTTK....', '...KKTTTTTKK...', '...KTTTTTTTK...', '...aaTTTTTaa...', '...aa.TTT.aa...', '...aa.TTT.aa...', '...nn.TTT.nn...', '.....bbbbb.....', '.....BBBBB.....', '.....BBBBB.....'],
  };
  const LEGS = {
    m: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....oo.oo.....', '....ooo.ooo....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '..ooo.....oo...', '..ooo.....ooo..'],   // 跨步（少一排，身體往下一顆）
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '.....oo.oo.....', '....ooo........'],   // 抬腳
    },
    f: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....oo.oo.....', '....ooo.oo.....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '..ooo.....oo...', '..oo......oo...'],
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '.....oo.oo.....', '....ooo........'],
    },
    // 美女穿高跟鞋（侍者、調酒師、接待）：鞋尖往前、腳跟下面一根細跟
    fh: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....ooo.ooo....', '......o...o....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '..ooo.....ooo..', '....o.......o..'],
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '....ooo..o.....', '......o........'],
    },
  };
  // 女將的和服（2026-12-15）：上面九排跟美女站姿一樣（反正被下擺蓋住），只有最下面兩排的腳掌在動＝小碎步
  { const top = LEGS.f[0].slice(0, 11); LEGS.kim = { 0: top.concat(['.....oo.oo.....', '....ooo.oo.....']), 1: top.concat(['....oo...oo....', '...ooo...oo....']), 2: top.concat(['.....oo.oo.....', '....ooo........']) }; }
  // 坐在救生員高腳監視椅上（2026-12-15）：腰以上照站姿；大腿朝鏡頭縮成兩排短橫塊（比腰寬一顆，第二排 v 暗一階＝膝蓋）、小腿從坐面前緣垂下三排（站姿的一半）、腳掌一排踩在踏板上；
  //   比站著短五排，上半身往下五顆（第二輪審稿：第一版像站在椅子上）
  const SIT = {
    m: ['....uuuuuuu....', '....vvvvvvv....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....ooo.ooo....'],
    f: ['....uuuuuuu....', '....vvvvvvv....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....oo..oo.....'],
  };
  // 坐著的時候手上的東西擱在大腿上（正面）：救生圈橫放在腿上一圈、救生浮條橫搭在大腿上
  const HOLD_SIT = { ring: [[21, 4, 10, 'R'], [21, 6, 6, 'r'], [22, 3, 3, 'R'], [22, 11, 11, 'r'], [23, 3, 3, 'r'], [23, 11, 11, 'R'], [24, 4, 10, 'R'], [24, 8, 8, 'r']], tube: [[23, 2, 12, 'U'], [23, 7, 7, 'r']] };   // 浮條（第二輪審稿）：往下一顆，上面露出一排腿
  const SEAT_Z = 18;   // 坐著的時候腳底離地幾顆：腰在椅面 24、腳掌踩在踏板（19.6～20.4，在格子前緣，畫面上剛好對齊）

  // ---------- 八款（穿什麼、手上拿什麼、走多遠）----------
  // 在格子上補字：set(排, 欄, 字) 只改有畫的格、put 也畫空格；row(排, 欄0, 欄1, 字)；front 是正面（看得到臉）
  // c 白（領、袖口）；x 領結；V 背心／外套；w 哨子、名牌；J 敞開的外套前襟；1～4 光上身的肌肉
  // walk：走動半徑（侍者、管家 3；調酒師、接待 1；救生員 guard：有泳池就繞池邊一格內、半徑 5，沒有泳池 3）
  // 光上身（2026-12-11 使用者：「猛男應該要有胸肌腹肌吧」）：胸口、肚子換成肌肉（1 本色、2 亮、3 暗線、4 暗一階），光從左上來（左右翻的時候圖樣也翻回來，亮點一直在左上）
  //   正面：胸肌左右兩塊、中間一條暗線、下緣一條暗線；腹肌 2 × 3 塊、中間一條暗線；背面：脊椎一條暗線、兩邊肩胛
  const BARE = { f: ['2111114', '2213214', '2143214', '4333334', '.21324.', '.44344.', '.21324.', '.44344.'],
    b: ['2111114', '2413144', '2143414', '2113114', '.11314.', '.41314.', '.11314.', '.41314.'] };
  const bare = (G, fr, flip) => BARE[fr ? 'f' : 'b'].forEach((row, i) => [...row].forEach((ch, k) => { if (ch !== '.') G.set(12 + i, flip ? 10 - k : 4 + k, ch); }));
  const ROLE = {
    st1: { g: 'm', walk: 3, pal: { K: 'skin', a: 'skin', c: '#f6f3ec', x: '#232323', b: '#232323', B: '#2c2c2c', u: '#2c2c2c', l: '#2c2c2c', o: '#1a1a1a' },   // 猛男侍者：光上身，只有白領子、黑領結、白袖口，黑長褲，端托盤（制服只發了領子和袖口）
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { G.row(11, 6, 8, 'c'); G.set(12, 5, 'c'); G.set(12, 9, 'c'); G.set(12, 6, 'x'); G.set(12, 7, 'X'); G.set(12, 8, 'x'); } else G.row(12, 5, 9, 'c'); G.row(19, 1, 3, 'c'); G.row(19, 11, 13, 'c'); },
      hold: 'tray' },
    st2: { g: 'm', walk: 1, pal: { K: 'skin', a: 'skin', V: '#26282c', b: '#232323', B: '#2c2c2c', u: '#2c2c2c', l: '#2c2c2c', o: '#232323' },   // 猛男調酒師：黑背心敞開、裡面不穿，光手臂，拿雪克杯
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { [12, 13, 14, 15].forEach(r => { G.set(r, 4, 'V'); G.set(r, 10, 'V'); }); [16, 17, 18, 19].forEach(r => { G.set(r, 5, 'V'); G.set(r, 9, 'V'); }); G.set(12, 5, 'V'); G.set(12, 9, 'V'); } else G.box(12, 4, 19, 10, 'V'); },
      hold: 'shaker' },
    st3: { g: 'm', walk: 'guard', pal: { K: 'skin', a: 'skin', c: '#f6f3ec', w: '#e8c35a', y: '#8e9396', b: '#a8302a', B: '#d2503a', u: '#d2503a', l: 'skin', o: '#efe9dc' },   // 猛男救生員：光上身、紅泳褲（側邊一條白線）、脖子掛哨子、白球鞋、救生圈
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { G.set(12, 6, 'y'); G.set(12, 8, 'y'); G.set(13, 7, 'w'); } [24, 25, 26].forEach(r => { G.row(r, 4, 10, 'l'); }); G.col(21, 23, fr ? (flip ? 9 : 5) : 5, 'c'); },
      hold: 'ring' },
    st4: { g: 'm', walk: 3, pal: { K: '#26282c', a: '#26282c', V: '#26282c', n: '#f6f3ec', x: '#232323', c: '#f6f3ec', b: '#26282c', B: '#26282c', u: '#26282c', l: '#26282c', o: '#1a1a1a' },   // 猛男管家：黑燕尾服敞開、裡面不穿，白領子、黑領結、白袖口、白手套，左手臂掛白毛巾
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { [12, 13, 14, 15].forEach(r => { G.set(r, 4, 'V'); G.set(r, 10, 'V'); }); [16, 17, 18, 19, 20, 21].forEach(r => { G.set(r, 5, 'V'); G.set(r, 9, 'V'); }); G.row(11, 6, 8, 'c'); G.set(12, 6, 'x'); G.set(12, 7, 'X'); G.set(12, 8, 'x'); } else G.box(12, 4, 21, 10, 'V');
        G.row(18, 1, 3, 'c'); G.row(18, 11, 13, 'c'); G.row(19, 1, 3, 's'); G.row(19, 11, 13, 's'); if (fr) { G.row(16, 0, 3, 'c'); G.row(17, 1, 3, 'c'); } },
      hold: null },
    // 美女（2026-12-11 使用者：美女也要調、「制服也不要穿這麼多」）：衣服清涼一點（尺度跟猛男光上身對等，像夏季制服、海灘），職業和顏色照舊；
    //   腰 3 顆、臀 5 顆（有曲線）、長睫毛、口紅、腮紅、髮型有造型（大波浪、馬尾髮圈、包頭髮簪），侍者、調酒師、接待穿高跟鞋（legs: 'fh'），救生員赤腳
    st5: { g: 'f', legs: 'fh', walk: 3, pal: { T: '#2c2c2c', K: 'skin', a: 'skin', c: '#f6f3ec', A: '#f6f3ec', q: '#2c2c2c', b: '#2c2c2c', B: '#2c2c2c', u: 'skin', l: 'skin', o: '#1a1a1a' },   // 美女侍者：黑色無袖合身短洋裝（到大腿中段）、白色小圍裙、光腿、黑高跟鞋，端托盤
      dress: (G, fr) => { if (fr) { G.set(12, 6, 'c'); G.set(12, 7, 's'); G.set(12, 8, 'c'); } G.skirt(19, 25, 'q');
        if (fr) { G.row(19, 5, 9, 'A'); G.box(20, 6, 24, 8, 'A'); G.row(25, 6, 8, 'Q'); } else { G.row(19, 6, 8, 'c'); G.set(20, 7, 'c'); } },
      hold: 'tray' },
    st6: { g: 'f', legs: 'fh', walk: 1, pal: { T: '#7a2a32', K: 'skin', a: 'skin', x: '#2c2c2c', q: '#232323', b: '#232323', B: '#232323', u: 'skin', l: 'skin', o: '#232323' },   // 美女調酒師：酒紅色無袖背心（露手臂、一點鎖骨）、黑領結、黑短裙、黑高跟鞋，拿雪克杯
      dress: (G, fr) => { if (fr) { G.set(12, 6, 's'); G.set(12, 7, 's'); G.set(12, 8, 's'); G.set(11, 7, 'x'); [14, 16, 18].forEach(r => G.set(r, 7, 'd')); } G.skirt(19, 25, 'q'); },
      hold: 'shaker' },
    st7: { g: 'f', legs: 'fh', walk: 1, pal: { T: '#34476e', K: 'skin', a: 'skin', x: '#6d8fb0', w: '#e8c35a', q: '#34476e', b: '#34476e', B: '#34476e', u: 'skin', l: 'skin', o: '#2f3a55' },   // 美女接待：海軍藍無袖上衣、淺藍絲巾、金色名牌、A 字短裙（到大腿中段，下緣比上衣寬一顆）、光腿、深藍高跟鞋，拿文件夾
      dress: (G, fr) => { if (fr) { G.set(12, 6, 'x'); G.set(12, 7, 'x'); G.set(12, 8, 's'); G.set(13, 6, 'x'); G.set(14, 8, 'w'); }
        [[19, 5, 9], [20, 5, 9], [21, 5, 9], [25, 4, 10], [22, 4, 10], [23, 4, 10], [24, 4, 10]].forEach(([r, a, b]) => { for (let c2 = a; c2 <= b; c2++) G.put(r, c2, 'q'); }); G.row(25, 4, 10, 'Q'); },
      hold: 'board' },
    st8: { g: 'f', walk: 'guard', pal: { T: 'skin', K: 'skin', a: 'skin', V: '#d83a34', J: '#f6f3ec', w: '#e8c35a', b: '#d83a34', B: 'skin', u: 'skin', l: 'skin', o: 'skin' },   // 美女救生員：紅色比基尼（正常泳裝）、白短外套綁在腰上、哨子、紅色救生浮條、赤腳
      dress: (G, fr) => { G.set(12, 5, 'V'); G.set(12, 9, 'V'); G.row(13, 5, 9, 'V');
        if (fr) { G.set(14, 5, 'V'); G.set(14, 6, 'V'); G.set(14, 8, 'V'); G.set(14, 9, 'V'); G.set(12, 7, 'w'); }
        G.row(20, 5, 9, 'b'); G.row(21, 5, 6, 'u'); G.row(21, 8, 9, 'u'); G.put(21, 7, '.');   // 比基尼下身：第 19、20 排紅色
        if (fr) { G.put(19, 4, 'J'); [19, 20, 21, 22].forEach(r => G.put(r, 10, 'J')); G.put(20, 11, 'J'); } else { G.put(19, 10, 'J'); [19, 20, 21, 22].forEach(r => G.put(r, 4, 'J')); G.put(20, 3, 'J'); } },   // 白短外套：袖子綁在腰側、垂下來
      hold: 'tube' },
    // 女將（2026-12-15 成套家具第二批第 8 項）：和服（款式色，直筒到腳踝、袖子垂下來）、腰上一條寬腰帶（x）和細帶締（w），前面一條白圍裙（A），白足袋（o）；盤髮（包頭）插一支髮簪（紅珠、金簪腳），端茶托盤（茶壺、茶杯）
    //   走路是小碎步（legs: 'kim'：和服蓋到腳踝，只有腳掌在動）；背面是腰帶打的結
    st9: { g: 'f', legs: 'kim', walk: 3, pal: { T: 'kimono', K: 'kimono', a: 'kimono', q: 'kimono', b: 'kimono', B: 'kimono', u: 'kimono', l: 'kimono', c: '#f6f3ec', A: '#f6f3ec', x: 'obi', w: '#c0392f', o: '#f6f3ec' },
      dress: (G, fr, flip, v, H) => { const low = v && v.hs === 'lowbun';   // 低髮髻：髮簪插在後腦的髮髻上
        for (let r = 15; r <= 19; r++) for (let c2 = 5; c2 <= 9; c2++) G.put(r, c2, 'T');   // 和服是直筒，腰不收
        for (let r = 20; r <= 32; r++) for (let c2 = 4; c2 <= 10; c2++) G.put(r, c2, r === 32 ? 'Q' : 'q');   // 下擺蓋到腳踝
        G.box(20, 0, 32, 3, 'q'); G.box(20, 11, 32, 14, 'q');   // 碎步時腳張開的那幾顆也收進下擺
        [[17, 2], [18, 2], [19, 2], [20, 2], [19, 3], [20, 3], [17, 12], [18, 12], [19, 12], [20, 12], [19, 11], [20, 11]].forEach(([r, c2]) => G.put(r, c2, 'K'));   // 袖子垂下來
        G.row(17, 5, 9, 'x'); G.row(18, 5, 9, 'x'); G.row(19, 5, 9, 'x'); G.row(18, 5, 9, 'w');   // 寬腰帶、中間一條紅帶締
        if (fr) { G.set(12, 6, 'c'); G.set(12, 7, 's'); G.set(12, 8, 'c'); G.set(13, 7, 'c'); [14, 15, 16].forEach(r => G.set(r, 8, 'd'));   // 白半襟（V 領）、右前襟壓左前襟一條暗線
          for (let r = 20; r <= 30; r++) for (let c2 = 5; c2 <= 9; c2++) G.put(r, c2, 'A');   // 白圍裙（到小腿，下面露兩排和服）
          if (low) { H.put(6, 13, 'I'); H.put(7, 12, 'O'); } else { H.put(0, 13, 'I'); H.put(1, 12, 'O'); } }   // 髮簪：紅珠、金簪腳（插在髮髻旁邊）
        else { for (let r = 13; r <= 16; r++) for (let c2 = 4; c2 <= 9; c2++) G.put(r, c2, 'X'); for (let c2 = 4; c2 <= 10; c2++) G.put(17, c2, 'w'); G.row(18, 5, 9, 'x'); G.row(19, 5, 9, 'x'); if (low) { H.put(9, 9, 'O'); H.put(8, 10, 'O'); H.put(7, 11, 'I'); } else { H.put(-1, 11, 'I'); H.put(0, 10, 'O'); } } },   // 背面（第二輪審稿）：腰帶上面一個往外凸的太鼓結（6 × 4，比腰帶亮一階），下緣一條紅帶締穿過
      hold: 'teatray' },
  };
  // 手上的東西（正面、朝左；用格子座標 [排, 欄0, 欄1, 字]）：托盤（銀盤＋一杯水）、雪克杯、救生圈、文件夾、救生浮條
  const HOLD = {
    tray: { f: [[17, 0, 4, 'Y'], [16, 1, 3, 'Z'], [15, 1, 1, 'z'], [15, 2, 2, 'z'], [14, 2, 2, 'z'], [18, 1, 3, 'y']], b: [] },
    shaker: { f: [[17, 1, 1, 'Y'], [18, 1, 1, 'Y'], [19, 1, 1, 'Y'], [16, 1, 1, 'y']], b: [] },
    ring: { f: [[17, 10, 13, 'R'], [18, 9, 9, 'R'], [18, 14, 14, 'r'], [19, 9, 9, 'r'], [19, 14, 14, 'R'], [20, 9, 9, 'R'], [20, 14, 14, 'R'], [21, 9, 9, 'R'], [21, 14, 14, 'r'], [22, 10, 13, 'r']], b: [[17, 10, 13, 'R'], [18, 9, 9, 'R'], [18, 14, 14, 'r'], [19, 9, 9, 'r'], [19, 14, 14, 'R'], [20, 10, 13, 'R']] },
    // 女將的茶托盤（第二輪審稿）：捧在胸前的小方盤（木漆平行四邊形 6 × 3，後緣往右錯一顆、前緣深一階），兩手從兩邊捧著、不伸出身體外；盤上 3 × 3 灰鐵茶壺（左上一顆亮、左邊壺嘴、頂上提把），旁邊兩個 1 × 2 白茶杯
    teatray: { f: [[16, 5, 10, '5'], [17, 4, 9, '5'], [18, 4, 9, '6'], [17, 3, 3, 'n'], [18, 3, 3, 'n'], [17, 10, 10, 'n'], [18, 10, 10, 'n'],
      [14, 5, 7, 'N'], [15, 5, 7, 'N'], [16, 5, 7, 'N'], [14, 5, 5, '7'], [15, 4, 4, 'N'], [13, 6, 6, 'N'], [15, 9, 9, 'W'], [16, 9, 9, 'W'], [15, 10, 10, 'Z'], [16, 10, 10, 'Z']], b: [] },   // 第三版（審稿）：茶壺往下一顆、往盤子中間一顆（不擋 V 領），壺身亮一階、左上一顆亮點；第二個杯子淡藍白，跟第一個分得開
    board: { f: [[15, 1, 3, 'C'], [16, 1, 3, 'W'], [17, 1, 3, 'W'], [18, 1, 3, 'C'], [14, 2, 2, 'Y']], b: [] },
    tube: { f: [[11, 13, 13, 'r'], [12, 12, 13, 'U'], [13, 12, 13, 'U'], [14, 12, 13, 'U'], [15, 12, 13, 'r'], [16, 12, 13, 'U'], [17, 12, 13, 'U'], [18, 12, 13, 'U'], [19, 12, 13, 'U'], [20, 12, 13, 'U'], [21, 12, 13, 'U'], [22, 12, 13, 'U'], [23, 12, 13, 'U'], [24, 12, 13, 'U'], [18, 11, 11, 'n']],
      b: [[12, 2, 3, 'U'], [13, 2, 3, 'U'], [14, 2, 3, 'U'], [15, 2, 3, 'U'], [16, 2, 3, 'U'], [17, 2, 3, 'U'], [18, 2, 3, 'U'], [19, 2, 3, 'U'], [20, 2, 3, 'U'], [21, 2, 3, 'U'], [22, 2, 3, 'U'], [23, 2, 3, 'U']] },
  };
  const HOLD_PAL = { Y: '#c3c8c9', y: '#8e9396', Z: '#e9f3f5', z: '#a8d4e8', R: '#e46a3c', r: '#f6f3ec', C: '#8a5a36', W: '#f6f3ec', p: '#d8ecff', U: '#d8402f', M: '#5a2a2a', N: '#857f79', 7: '#c4beb6', 5: '#9a6a42', 6: '#6e4426' };   // N：女將的鐵茶壺；5、6：茶托盤的盤面、前緣

  // 一張格子（34 × 15）
  function grid() { const g = [...Array(GH)].map(() => Array(GW).fill('.'));
    const G = { g, set: (r, c, ch) => { if (r >= 0 && r < GH && c >= 0 && c < GW && g[r][c] !== '.') g[r][c] = ch; },
      put: (r, c, ch) => { if (r >= 0 && r < GH && c >= 0 && c < GW) g[r][c] = ch; },
      row: (r, c0, c1, ch) => { for (let c = c0; c <= c1; c++) G.set(r, c, ch); },
      col: (r0, r1, c, ch) => { for (let r = r0; r <= r1; r++) G.set(r, c, ch); },
      box: (r0, c0, r1, c1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (g[r] && g[r][c] !== '.' && !'ansSehHmGLIOg'.includes(g[r][c])) g[r][c] = ch; },
      skirt: (r0, r1, ch) => { for (let r = r0; r <= r1; r++) { const w = 2 + Math.min(1, Math.floor((r - r0) / 2)); for (let c = CX - w; c <= CX + w; c++) G.put(r, c, ch); } } };
    return G; }
  const stamp = (G, rows, r0, dc = 0) => rows.forEach((s, i) => { if (!s) return; [...s].forEach((ch, c) => { if (ch !== '.') G.put(r0 + i, c + dc, ch); }); });

  const variant = (k, c) => { const f = X.FURN[k]; return (f && (f.colors[c] || f.colors[0])) || {}; };
  // pose：'' 站／走、'yawn' 打哈欠、'phone' 偷看手機；dir：0 朝左前、1 朝右前、2 朝右後、3 朝左後；step：0 站、1 跨步、2 抬腳
  // ---------- 每一位的長相（2026-12-23：不要九個人同一張臉）----------
  // face 臉型、eye 眼睛、brow 眉毛、iris 瞳色、lip 口紅、smile 講話時的嘴、arc 笑的時候眼睛彎起來、tie 髮圈髮簪的顏色、mir 髮型左右翻；extra 大頭照上另外加的（痣、皺紋、耳環、雀斑…）、mark 屋裡小小的那顆頭要不要也點一顆
  const WHO = {
    st1: { face: 'square', eye: 'flat', brow: 'thick', iris: 'brown', smile: 'grin', wide: 1, extra: ({ both, K, open }) => { if (open) { both(24, 41, mix(K.k, K.o, .15)); both(24, 40, K.k); } } },   // 侍者：方臉、濃眉、笑起來露一排牙；酒窩只在笑的時候出現
    st2: { face: 'long', eye: 'droop', brow: 'flat', iris: 'smoke', smile: 'smirk', mir: 1, extra: ({ set, at, K, HC, half }) => { const q = mix(K.k, HC.b, lum(K.b) > 205 ? .13 : .26); for (let y = 40; y < 48; y++) for (let x = 18; x < 46; x++) { const a = Math.abs(x + .5 - 32), w = half(y + .5); if (a < w && a > w - (y > 45 ? 9 : 2.6 + (y - 40) * .36)) set(x, y, x > 32 ? mix(q, K.o, .1) : q); } } },   // 調酒師：長臉、垂眼、下巴邊緣深一階的鬍渣，講話只翹一邊嘴角
    st3: { face: 'broad', eye: 'sport', brow: 'mid', iris: 'brown', smile: 'grin', blush: .35, extra: ({ set, K }) => { const pale = lum(K.b) > 205; for (let y = 31; y < 36; y++) { const a = y > 33 ? 30 : 31, b = y > 33 ? 34 : 33; for (let x = a; x < b; x++) set(x, y, x === b - 1 && y > 31 ? mix('#dfe6ea', K.b, .12) : '#fffdf6'); if (pale) { set(a - 1, y, mix(K.k, K.b, .3)); set(b, y, K.k); } } if (pale) for (let x = 30; x < 34; x++) set(x, 36, K.k); }, mark: (set, K, HC, mood, dn) => set(7, 8 + dn, '#fffdf6') },   // 救生員：寬臉、鼻樑上一道白色防曬（台詞：防曬擦了三層）；屋裡只在鼻子點一顆
    st4: { face: 'long', eye: 'slim', brow: 'arch', iris: 'black', smile: 'small', blush: .8, extra: ({ both, K, HC }) => { const w = mix(K.k, K.o, .14), t = HC.b; both(19, 33, w); both(18, 34, w); both(23, 38, w); both(22, 39, w); [[1, 38], [2, 38], [3, 38], [4, 39], [5, 39], [6, 39], [7, 38]].forEach(([u, y], n) => both(31 - u, y, n === 6 ? mix(t, K.b, .35) : t)); both(29, 39, mix(t, K.b, .3)); both(28, 39, mix(t, K.b, .1)); }, mark: (set, K, HC) => { [6, 9].forEach(c => set(c, 9, mix(HC.b, K.b, lum(K.b) > 205 ? .45 : .25))); } },   // 管家：年紀最大——細長眼、挑眉、眼尾一條、嘴邊一條細紋；小鬍子是往兩邊延伸的兩撇，中間留空
    st5: { face: 'adult', eye: 'relax', brow: 'thin', iris: 'brown', smile: 'soft', lip: 1, tie: '#c0392f', extra: ({ set, K }) => { set(41, 37, mix(K.o, K.b, .1)); } },   // 侍者：長一點的鵝蛋臉（明顯是大人）、眼皮放鬆、慢半拍，右眼下面一顆小痣
    st6: { face: 'heart', eye: 'cat', brow: 'one', iris: 'amber', smile: 'smirk', lip: 1, mir: 1, tie: '#c0392f', extra: ({ any, art }) => { if (art.ear) [17, 46].forEach(x => { any(x, 34, '#e8c35a', '#8a6a20'); any(x, 35, '#c99a30', '#8a6a20'); }); } },   // 調酒師：眼尾高一格、只挑一邊眉毛、小小的金耳環，講話只翹一邊嘴角
    st7: { face: 'adult', eye: 'neat', brow: 'thin', iris: 'gray', smile: 'small', wide: 1, lip: 1, tie: '#5f80a8', extra: ({ any, art }) => { if (art.ear) [17, 46].forEach(x => { any(x, 34, '#fbf7ef', '#a89c8a'); any(x, 35, '#e2d9c8', '#a89c8a'); }); } },   // 接待：端正的鵝蛋臉、細眉、灰眼睛、珍珠耳環（耳朵露出來的髮型才有），講話嘴只開一點點
    st8: { face: 'grown', eye: 'calm', brow: 'mid', iris: 'forest', smile: 'soft', lip: 1, blush: 1, mir: 1, tie: '#c0392f', extra: ({ both, K }) => { const f = mix(K.k, K.o, .12); both(24, 36, f); } },   // 救生員：曬得很健康、深綠眼睛、兩邊各一顆淡淡的雀斑、紅唇、沒有腮紅、很平靜
    st9: { face: 'adult', eye: 'soft', brow: 'soft', iris: 'black', smile: 'small', arc: 1, lip: 1, tie: '#c9a24a', extra: ({ both, any, K, who }) => { both(19, 33, mix(K.k, K.o, .06)); const low = who.hs === 'lowbun'; (low ? [[49, 34], [50, 33], [51, 32]] : [[43, 7], [44, 6], [45, 5], [46, 4]]).forEach(([x, y]) => any(x, y, '#e8c35a', '#8a6a20')); const [a, b] = low ? [52, 30] : [47, 2]; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => any(a + u, b + v, u + v ? '#c0392f' : '#e87a68', '#7a2018')); } } };   // 女將：客氣的鵝蛋臉、眼睛彎彎的、眼尾一條笑紋；髮簪金腳紅珠
  function whoOf(k, c) { const v = variant(k, c), R = ROLE[k]; return Object.assign({ g: R.g, hs: v.hs || (R.g === 'm' ? 'short' : 'bob'), hair: v.hair || '#2a2622', skin: v.skin || '#f2cfae' }, WHO[k], k === 'st7' && v.hs === 'long' ? { blush: .65 } : k === 'st8' && v.hs === 'long' ? { hs: 'longmid', dimEye: 1 } : k === 'st8' && v.hs === 'pony' ? { hs: 'ponyback', redLip: .6 } : null); }
  const cache = new Map();
  function pixels(k, c, o = {}) {
    const dir = o.dir | 0, step = o.step | 0, pose = o.pose || '', sit = !!o.sit, id = k + c + dir + step + pose + (sit ? 's' : '');
    if (cache.has(id)) return cache.get(id);
    const R = ROLE[k], v = variant(k, c), who = whoOf(k, c), front = dir < 2, flip = dir === 1 || dir === 2, view = front ? 'f' : 'b', gd = R.g, m = gd === 'm', G = grid(), TOP = grid();   // TOP：畫在頭前面的（摀嘴的手、手機、髮簪）
    const legs = sit ? SIT[gd] : LEGS[R.legs || gd][step], drop = LEGN - legs.length; stamp(G, legs, FOOT - legs.length + 1);   // 跨步那張短一排，上半身往下一顆；坐著短七排
    stamp(G, BODY[gd], 11 + drop);
    const rel = Q => Object.assign(Object.create(Q), { set: (r, c2, ch) => Q.set(r + drop, c2, ch), put: (r, c2, ch) => Q.put(r + drop, c2, ch), row: (r, a, b, ch) => Q.row(r + drop, a, b, ch), col: (r0, r1, c2, ch) => Q.col(r0 + drop, r1 + drop, c2, ch), box: (r0, c0, r1, c1, ch) => Q.box(r0 + drop, c0, r1 + drop, c1, ch), skirt: (r0, r1, ch) => Q.skirt(r0 + drop, r1 + drop, ch) });
    const D = rel(G), DT = rel(TOP), lean = front && pose === 'phone' ? -1 : 0;   // 滑手機：頭往前傾一顆
    R.dress(D, front, flip, v, DT);
    if (sit) for (let c2 = 5; c2 <= 9; c2++) if (G.g[21 + drop][c2] === '.') G.put(21 + drop, c2, 'u');   // 坐著：腰下面那排（比基尼中間空的那顆）補滿，接上大腿
    const fa0 = m ? 17 : 15, fa1 = m ? 20 : 18;   // 前臂、手那幾排（男 17～20、女 15～18）
    const clearArms = (left, right) => { for (let r = fa0; r <= fa1; r++) for (let c2 = 0; c2 < GW; c2++) if ((left && c2 < 5 || right && c2 > 9) && 'ancs'.includes(G.g[r + drop][c2])) G.put(r + drop, c2, '.'); };
    // 晚上偷懶（只有正面）：打哈欠＝閉眼張嘴、一手舉到嘴邊；滑手機＝頭往前一顆、兩手在胸前拿 2×3 的手機、淡藍白螢幕照在臉上
    if (front && pose === 'yawn') { clearArms(true, false);
      (m ? [[16, 2], [16, 3], [15, 2], [15, 3], [14, 2], [14, 3], [13, 3], [13, 4], [12, 3], [12, 4]] : [[14, 3], [14, 4], [13, 3], [13, 4], [12, 3], [12, 4]]).forEach(([r, c2]) => DT.put(r, c2, 'a')); [[11, 4], [11, 5], [10, 4], [10, 5], [9, 4]].forEach(([r, c2]) => DT.put(r, c2, 'n')); }
    if (front && pose === 'phone') { clearArms(true, true);
      const r0 = m ? 17 : 15; [[r0, 2], [r0, 3], [r0, 11], [r0, 12]].forEach(([r, c2]) => D.put(r, c2, 'a')); [[r0, 4], [r0, 5], [r0, 9], [r0, 10]].forEach(([r, c2]) => D.put(r, c2, 'n'));
      for (let r = r0 - 3; r < r0; r++) for (let c2 = 4; c2 <= 5; c2++) DT.put(r, c2, 'p'); }
    const hold = !pose && R.hold ? (sit ? (front ? HOLD_SIT[R.hold] : null) : HOLD[R.hold][view]) : null;   // 坐著：正面擱在大腿上、背面被椅背擋住不畫
    const held = new Set(); if (hold && front && !sit && R.hold !== 'tube') hold.forEach(([r, c0, c1]) => { for (let c2 = c0; c2 <= c1; c2++) held.add((r + drop) * 64 + c2); });   // 手上的東西在垂下來的頭髮前面（浮條背在背後，馬尾照樣垂在前面）
    if (hold) hold.forEach(([r, c0, c1, ch]) => { for (let c2 = c0; c2 <= c1; c2++) D.put(r, c2, ch); });
    // 上色：皮膚用小人那一套四階，衣服照舊
    const K = skinOf(v.skin || '#f2cfae'), skin = K.b, P = Object.assign({ s: skin, n: skin, I: '#c0392f', O: '#e8c35a', T: '#f6f3ec', K: '#f6f3ec', a: 'skin', b: '#3d2a1a', B: '#34383d', u: '#34383d', l: '#34383d', o: '#232323', J: '#f6f3ec' }, R.pal, HOLD_PAL);
    Object.keys(P).forEach(ch => { if (P[ch][0] === '#' && !'IOE'.includes(ch) && lum(P[ch]) < 50) P[ch] = lum(P[ch]) < 40 && ch === 'o' ? '#363840' : '#42444e'; if (P[ch] === 'skin') P[ch] = skin; if (P[ch] === 'kimono') P[ch] = v.kimono || '#5d6f86'; /* 黑色的衣褲提亮一點點：兩條腿的縫、衣服的摺線才看得出來（最暗收在亮度 52） */ if (P[ch] === 'obi') P[ch] = v.obi || '#c9a24a'; });
    const sk = (col, f) => col !== skin ? sh(col, f) : f > .05 ? K.l : f < -.2 ? mix(K.k, K.o, .22) : f < -.05 ? K.k : K.b;   // 皮膚的亮暗不用乘的，照膚色那四階拿
    P.v = sk(P.u, -.14); if (P.x) P.X = sh(P.x, .16); P.d = sh(P.T, -.3); P.D = sh(P.T, -.12); P['1'] = skin; P['2'] = K.l; P['3'] = mix(K.k, K.o, .42); P['4'] = K.k; if (P.q) P.Q = sh(P.q, -.15);   // 1～4：肌肉四階；X：女將背面的太鼓結（比腰帶亮一階）
    const cells = new Map(), key = (x, y) => (y + 60) * 64 + x + 30, put = (x, y, col, ol, glow) => cells.set(key(x, y), { x, y, c: col, o: ol, glow });
    const SHADE = 'TKVaBulqAcnsxJU', ARM = 'Kak', arm0 = 12 + drop, arm1 = (m ? 16 : 14) + drop, armEnd = (m ? 19 : 17) + drop;
    const paint = Q => { const at = (r, c2) => r >= 0 && r < GH && c2 >= 0 && c2 < GW ? Q.g[r][flip ? GW - 1 - c2 : c2] : '.';
      for (let r = 0; r < GH; r++) for (let c2 = 0; c2 < GW; c2++) { const ch = at(r, c2); if (ch === '.') continue; const base = P[ch] || '#ff00ff'; let col = base;
        if (Q === G && !m && front && !pose && 'TVqs'.includes(ch) && r === 13 + drop && (c2 === 5 || c2 === 6 || c2 === 8) || Q === G && !m && front && !pose && 'TVqs'.includes(ch) && r === 14 + drop && c2 === 5) col = sk(col, .2);   // 美女胸口：第 13、14 排亮點、第 15 排一條陰影（照舊）
        else if (Q === G && !m && front && !pose && 'TVqs'.includes(ch) && r === 15 + drop && c2 >= 5 && c2 <= 9) col = sk(col, c2 === 5 || c2 === 9 ? -.26 : -.19);
        else if (Q === G && ARM.includes(ch) && r >= arm0 && r <= armEnd) {   // 手臂：每一排從左到右亮／本色／暗；上臂最上面一排再亮一點＝二頭肌凸起
          let a0 = c2, a1 = c2; while (ARM.includes(at(r, a0 - 1))) a0--; while (ARM.includes(at(r, a1 + 1))) a1++;
          const up = r <= arm1; col = sk(col, c2 === a0 ? (up ? .22 : .12) : c2 === a1 ? (up && m ? -.24 : -.16) : (up && !ARM.includes(at(r - 1, c2)) ? .1 : 0)); }
        else if (Q === G && 'TVdD'.includes(ch) && (ARM.includes(at(r, c2 - 1)) || ARM.includes(at(r, c2 + 1))) && r <= arm1) col = sk(col, -.13);   // 胸口跟手臂相接那一條暗一點
        else if (SHADE.includes(ch) && at(r, c2 + 1) === '.') col = sk(col, -.16);   // 右邊那一排暗一階
        else if (ch === 's' && r === 11 + drop) col = K.k;   // 脖子在下巴的影子裡
        else if ('TKVBqul'.includes(ch) && at(r, c2 - 1) === '.') col = sk(col, .12);   // 左邊亮一點
        put(c2 - CX, r - FOOT, col, base === skin || '1234'.includes(ch) ? K.o : lum(base) > 200 ? mix(base, '#6e5140', .46) : sh(base, -.5), ch === 'p'); } };
    paint(G); headCells(who, front, flip, pose).forEach(q => { const x = q.x + (flip ? -lean : lean), y = q.y + drop - FOOT; if (held.has((q.y + drop) * 64 + (flip ? CX - x : CX + x))) return; if (!front && y - drop + FOOT > 10 && !G.g[q.y + drop][flip ? CX - x : CX + x].match(/[.TVqsKJcxXd1234]/)) return; put(x, y, q.c, q.o, q.glow); }); paint(TOP);
    const seen = new Map(), out = []; cells.forEach(q => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, w]) => { const n = key(q.x + u, q.y + w); if (cells.has(n)) return; const yr = q.y + FOOT - drop, e = dk(q.o), o2 = seen.get(n), nip = !m && (yr > 13 && yr < 20 || q.x + u === 0 && q.y + w + FOOT - drop === 21) && (q.o === K.o || o2 && o2[2] === dk(K.o)); if (nip ? q.o === K.o : !o2 || lum(e) < lum(o2[2])) seen.set(n, [q.x + u, q.y + w, e, 0]); }));   // 外面描一圈，用旁邊那顆的深色（跟小人一樣）；美女手臂和腰中間那一欄用膚色的深色，腰才不會變粗（服裝設計師）；比基尼底下中間那顆也是，跟腿縫同一色
    cells.forEach(q => out.push([q.x, q.y, dk(q.c), q.glow ? 1 : 0])); const res = [...seen.values()].concat(out); cache.set(id, res); return res;
  }
  // 打哈欠時頭上飄的白色 z（3 × 3）
  const ZZ = [[0, 0], [1, 0], [2, 0], [3, 0], [2, 1], [1, 2], [0, 3], [1, 3], [2, 3], [3, 3]];   // 4 × 4 的 z（第二輪審稿：太小，放大、連續飄兩個）

  // ---------- 哪些格子能走（斜看、平面圖同一套）----------
  // 不能走：家具（地毯、草皮可以）、樓梯、電梯、泳池、錦鯉池、床之間、地爐；門口那幾格（往隔壁的門、一樓大門前）也不停人
  function walkGrid(s, r, fi) {
    const fl = X.floorsOf(s)[fi] || { rooms: [r] }, idx = fl.rooms.findIndex(q => q.id === r.id), occ = new Set(), pool = new Set(), koi = new Set(), door = new Set(), DH = .6, perches = [];
    X.placedIn(s, r.id).forEach(t => { const f = X.FURN[t.key]; if (!f || !f.perch) return; const rot = (t.rot | 0) & 3, [dx, dy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][rot];   // 救生員高腳監視椅（2026-12-15）：從正面那格爬上去
      perches.push({ id: t.id, x: t.at[0], y: t.at[1], rot, fx: t.at[0] + dx, fy: t.at[1] + dy, entries: [[dx, dy], [dy, -dx], [-dy, dx], [-dx, -dy]].map(([ex, ey]) => [t.at[0] + ex, t.at[1] + ey]) }); });   // entries：正面、兩側、後面（第三輪：擺在池邊正面朝水的，正面那格是泳池，從旁邊爬）
    X.placedIn(s, r.id).forEach(t => { const f = X.FURN[t.key]; if (!f || f.staff || f.kind === 'pic' || X.layerOf(t.key) === 'rug' || X.layerOf(t.key) === 'ceil') return;   /* 掛天花板的（2026-12-15）底下可以走 */ X.cellsOf(t.key, t.rot).forEach(([cx, cy]) => occ.add((t.at[0] + cx) + ',' + (t.at[1] + cy))); });
    (r.block || []).forEach(([bx, by, bw, bh, kind]) => { for (let cy = by; cy < by + bh; cy++) for (let cx = bx; cx < bx + bw; cx++) { const k = cx + ',' + cy; occ.add(k); if (kind === 'pool') pool.add(k); if (kind === 'koi') koi.add(k); } });
    const span = m => { const o = []; for (let v = Math.floor(m - DH); v <= Math.ceil(m + DH) - 1; v++) o.push(v); return o; };
    const prevR = fl.rooms[idx - 1], nextR = fl.rooms[idx + 1];
    if (prevR) span(X.doorMid(r, prevR)).forEach(y => door.add('0,' + y));
    if (nextR || r.eDoor) span(X.doorMid(r, nextR)).forEach(y => door.add((r.w - 1) + ',' + y));
    if (fi === 0 && r.id === 'main') span(r.w / 2).forEach(x => door.add(x + ',' + (r.h - 1)));
    const free = (cx, cy) => cx >= 0 && cy >= 0 && cx < r.w && cy < r.h && !occ.has(cx + ',' + cy) && !door.has(cx + ',' + cy);
    const poolSide = (cx, cy) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (pool.has((cx + dx) + ',' + (cy + dy))) return true; return false; };
    return { free, poolSide, door, hasPool: pool.size > 0, hasKoi: koi.size > 0, perches };
  }

  // ---------- 走動 ----------
  // 從擺的那格出發、只走上下左右相鄰的空格；半徑照款式（walk）；救生員有泳池就只挑泳池邊一格內的格子當目的地（半徑 5）
  // group：同一間的雇員共用一張「誰站在哪一格」的表：別人現在站的、下一步要去的格子都不能走（不疊在一起；迎面撞上就停一下、換方向）
  const SPEED = .75, ROT_DIR = [0, 3, 2, 1];   // 家具的正面：rot 0 朝 +y（左前）、1 朝 −x（左後）、2 朝 −y（右後）、3 朝 +x（右前）
  const ck = (x, y) => x + ',' + y;
  function walker(t, grid, opt = {}) {
    const R = ROLE[t.key] || {}, guard = R.walk === 'guard', patrol = guard && grid.hasPool, rad = patrol ? 5 : guard ? 3 : (R.walk || 3);
    const [ax, ay] = t.at, seen = new Set([ck(ax, ay)]), q = [[ax, ay]], cells = [];
    while (q.length) { const [x0, y0] = q.shift(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x1 = x0 + dx, y1 = y0 + dy, kk = ck(x1, y1); if (seen.has(kk) || Math.hypot(x1 - ax, y1 - ay) > rad + .01 || !grid.free(x1, y1)) return; seen.add(kk); q.push([x1, y1]); cells.push([x1, y1]); }); }
    if (grid.free(ax, ay)) cells.unshift([ax, ay]);   // 擺在門口的：那格不當目的地（走開以後不會回去站）
    let goals = patrol ? cells.filter(([x, y]) => grid.poolSide(x, y)) : cells; if (!goals.length) goals = cells.length ? cells : [[ax, ay]];
    const sd = hash(String(t.id).length * 7 + ax * 31, ay * 17 + (parseInt(String(t.id).replace(/\D/g, ''), 10) || 0));
    const w = { t, key: t.key, c: t.c, cells, goals, ok: kk => seen.has(kk), i: ax + .5, j: ay + .5, dir: ROT_DIR[(t.rot | 0) & 3], path: [], wait: .6 + sd * 2.4, pose: '', poseT: 0, ph: sd * 4, seed: sd, n: 0, say: -1, sayT: 0, block: 0,
      night: !!opt.night, group: opt.group || new Map(), claims: [], env: { pool: grid.hasPool, koi: grid.hasKoi },
      perches: guard ? (grid.perches || []).map(p => { const e = p.entries.find(([x, y]) => seen.has(ck(x, y)) && grid.free(x, y)); return e && Object.assign({}, p, { fx: e[0], fy: e[1] }); }).filter(Boolean) : [], seat: null, goSeat: null, seatT: 0 };   // 救生員：走得到的高腳椅，從正面爬；正面是泳池或擋住了，就從旁邊（再不行從後面）
    keepFrom(w, opt.keep && opt.keep.get(t.id), seen);
    claim(w); return w;
  }
  // 重畫房間（放大縮小、畫面大小變了、晝夜切換）時接著上一次的位置和動作，不要每個人都跳回原處（2026-12-17 使用者回報）
  //   同一件（id 一樣）、沒被搬走（擺的格子一樣）、站的那格新的格子圖也走得到，才接著用；坐著的高腳椅還在才繼續坐
  function keepFrom(w, o, seen) {
    if (!o || o.key !== w.key || !o.t || !o.t.at || o.t.at[0] !== w.t.at[0] || o.t.at[1] !== w.t.at[1]) return;
    const seatOk = o.seat && w.perches.some(p => p.id === o.seat.id);
    if (!seatOk && !seen.has(ck(Math.floor(o.i), Math.floor(o.j)))) return;
    ['i', 'j', 'dir', 'wait', 'pose', 'poseT', 'n', 'say', 'sayT', 'block', 'seatT'].forEach(k => { w[k] = o[k]; });
    w.path = (o.path || []).filter(([x, y]) => seen.has(ck(Math.floor(x), Math.floor(y))));
    if (w.path.length !== (o.path || []).length) w.path = [];
    w.seat = seatOk ? o.seat : null; w.goSeat = seatOk || !o.goSeat || !w.perches.some(p => p.id === o.goSeat.id) ? null : o.goSeat;
  }
  const mine = (w, kk) => { const o = w.group.get(kk); return !o || o === w; };
  function claim(w) {   // 身體碰到的格子（±.3）＋下一步要去的那格
    w.claims.forEach(kk => { if (w.group.get(kk) === w) w.group.delete(kk); });
    const cs = new Set(); [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].forEach(([dx, dy]) => cs.add(ck(Math.floor(w.i + dx), Math.floor(w.j + dy))));
    if (w.path.length) cs.add(ck(Math.floor(w.path[0][0]), Math.floor(w.path[0][1])));
    w.claims = [...cs].filter(kk => mine(w, kk)); w.claims.forEach(kk => w.group.set(kk, w));
  }
  function pathTo(w, gx, gy) {   // 從現在那格走到 (gx, gy)，只走能走、沒有別人的格子（BFS）
    const sx = Math.floor(w.i), sy = Math.floor(w.j), prev = new Map([[ck(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) { const [x0, y0] = q.shift(); if (x0 === gx && y0 === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x1 = x0 + dx, y1 = y0 + dy, kk = ck(x1, y1); if (prev.has(kk) || !w.ok(kk) || !mine(w, kk)) return; prev.set(kk, [x0, y0]); q.push([x1, y1]); }); }
    if (!prev.has(ck(gx, gy))) return []; const out = []; let cur = [gx, gy]; while (cur && !(cur[0] === sx && cur[1] === sy)) { out.unshift([cur[0] + .5, cur[1] + .5]); cur = prev.get(ck(cur[0], cur[1])); } return out;
  }
  const rnd = w => { w.n++; return hash(Math.floor(w.seed * 9973) + w.n * 13, w.n * 7 + 3); };
  // 救生員高腳監視椅（2026-12-15）：走到椅子正面那格 → 爬上去坐（朝椅子的方向）一陣子（晚上坐比較久）→ 從正面爬下來
  function climb(w) { const p = w.goSeat; w.goSeat = null; if (!p || !mine(w, ck(p.x, p.y))) { w.wait = 1 + rnd(w) * 2; return; }
    w.seat = p; w.i = p.x + .5; w.j = p.y + .5; w.dir = ROT_DIR[p.rot]; w.seatT = (12 + rnd(w) * 14) * (w.night ? 1.6 : 1); w.wait = 1.5 + rnd(w) * 2; claim(w); }
  function tick(w, dt) {
    w.ph += dt;
    if (w.sayT > 0) { w.sayT -= dt; claim(w); if (w.sayT > 0) return; }   // 被點的時候停下來講話
    if (w.seat) {   // 坐在高腳椅上：晚上常常打哈欠；時間到、正面那格沒人就爬下來
      if (w.pose) { w.poseT -= dt; if (w.poseT <= 0) { w.pose = ''; w.wait = 2 + rnd(w) * 3; } claim(w); return; }
      w.seatT -= dt; w.wait -= dt; claim(w);
      if (w.seatT <= 0) { const p = w.seat; if (!mine(w, ck(p.fx, p.fy))) { w.seatT = 1; return; } w.seat = null; w.i = p.fx + .5; w.j = p.fy + .5; w.wait = 1 + rnd(w) * 2; claim(w); return; }
      if (w.wait <= 0) { if (w.night && rnd(w) < .6) { w.pose = 'yawn'; w.poseT = 2.2; } else w.wait = 2 + rnd(w) * 3; }
      return; }
    if (w.pose) { w.poseT -= dt; if (w.poseT <= 0) { w.pose = ''; w.wait = 1 + rnd(w) * 2; } claim(w); return; }
    if (w.path.length) {
      const [tx, ty] = w.path[0], nk = ck(Math.floor(tx), Math.floor(ty)), cur = ck(Math.floor(w.i), Math.floor(w.j));
      if (nk !== cur && !mine(w, nk)) {   // 前面那格有人：停一下；等太久就換方向、另外找地方
        w.block += dt; if (w.block > .8) { w.block = 0; w.path = []; w.goSeat = null; w.wait = .5 + rnd(w) * 1.5; w.dir = (w.dir + 2) % 4; } claim(w); return; }
      w.block = 0; const dx = tx - w.i, dy = ty - w.j, d = Math.hypot(dx, dy), st = SPEED * dt;
      if (Math.abs(dx) > Math.abs(dy)) w.dir = dx > 0 ? 1 : 3; else if (dy) w.dir = dy > 0 ? 0 : 2;
      if (d <= st) { w.i = tx; w.j = ty; w.path.shift(); if (!w.path.length) { if (w.goSeat) { climb(w); return; } w.wait = 1.2 + rnd(w) * 3.2; } } else { w.i += dx / d * st; w.j += dy / d * st; }
      claim(w); return;
    }
    claim(w); w.wait -= dt; if (w.wait > 0) return;
    if (w.perches.length && rnd(w) < (w.night ? .5 : .3)) {   // 救生員：有高腳椅就常常去坐（沒有椅子的不多抽一次亂數，走法跟以前一樣）
      const p = w.perches[Math.floor(rnd(w) * w.perches.length)];
      if (mine(w, ck(p.x, p.y)) && mine(w, ck(p.fx, p.fy))) { w.goSeat = p;
        if (Math.floor(w.i) === p.fx && Math.floor(w.j) === p.fy) { climb(w); return; }
        w.path = pathTo(w, p.fx, p.fy); if (w.path.length) { claim(w); return; } w.goSeat = null; } }
    const r = rnd(w);
    if (w.night && r < .22) { w.pose = rnd(w) < .45 ? 'yawn' : 'phone'; w.poseT = w.pose === 'yawn' ? 2.2 : 3.2 + rnd(w) * 2; w.dir = rnd(w) < .5 ? 0 : 1; return; }   // 晚上偶爾打哈欠、偷看手機（轉回正面）
    if (r < .35 || w.goals.length < 2) { w.dir = Math.floor(rnd(w) * 4); w.wait = 1.5 + rnd(w) * 3; return; }   // 停下來換個朝向
    const near = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!mine(w, ck(x + dx, y + dy))) return true; return false; };
    let free = w.goals.filter(([x, y]) => !near(x, y)); if (!free.length) free = w.goals.filter(([x, y]) => mine(w, ck(x, y))); if (!free.length) { w.wait = 1; return; }   // 目的地盡量跟別人隔一格（第二輪審稿：不要排成一列），真的沒地方才放寬
    const [gx, gy] = free[Math.floor(rnd(w) * free.length)]; w.path = pathTo(w, gx, gy); if (!w.path.length) w.wait = 1 + rnd(w) * 2; claim(w);
  }
  // 現在這一張：走路時腳 0→1→0→2 輪流；打哈欠時頭上飄 z（zz：往上飄幾顆，沒有就 null）
  function frameOf(w) { const walking = w.path.length > 0 && !(w.sayT > 0) && !w.block; return { dir: w.dir, step: walking ? [0, 1, 0, 2][Math.floor(w.ph * 6) % 4] : 0, pose: w.pose, sit: !!w.seat, zz: w.pose === 'yawn' && w.poseT < 1.8 ? Math.floor((1.8 - w.poseT) * 5) : null, zz2: w.pose === 'yawn' && w.poseT < 1.1 ? Math.floor((1.1 - w.poseT) * 5) : null }; }
  // 點一下：講一句（每一位輪流講自己那款的台詞；作客的時候講作客版；晚上偷懶被抓到講偷懶的那句）
  const NIGHT_SAY = { yawn: '（打哈欠）長約的意思是，加班費也一起簽掉了嗎？', yawnGuest: '（打哈欠）這麼晚了，還有客人？', phone: '（趕快收起手機）我在查主人的身價，又漲了。', phoneGuest: '（趕快收起手機）你什麼都沒看到。', koi: '這個池子的魚不需要我。', perch: '坐高一點看得比較遠。看到的還是同一個泳池。', doze: '（醒來）我沒睡，我在閉眼看泳池。' };   // perch：坐在救生員高腳監視椅上被點（2026-12-15）
  const HOST_WORDS = /主人|房租|租金|金庫|身價/;
  // 這一款要講的台詞（o.guest：作客，有 sayGuest 就整份照講（是寫給客人的），沒有的才從 say 篩掉講到主人、房租、金庫的）；斜看、平面圖、點家具跳的紙條都用這一份（2026-12-17 上線前：平面圖的紙條作客時還在講自己家的台詞）
  function linesFor(key, o = {}) { const f = X.FURN[key] || {}, ls = (o.guest && f.sayGuest) || (o.guest ? (f.say || []).filter(l => !HOST_WORDS.test(l)) : f.say); return ls && ls.length ? ls : ['……']; }
  function fixLine(key, line, o = {}) { const f = X.FURN[key]; return o.guest && f && f.butlerAlt && !o.butler && /管家/.test(line) ? f.butlerAlt : line; }   // 女將作客講到管家那句：島上屋裡沒擺猛男管家就換一句（o.butler 由網頁給）
  function pickLine(key, o = {}, r = Math.random()) { const ls = linesFor(key, o); return fixLine(key, ls[Math.min(ls.length - 1, Math.floor(r * ls.length))], o); }   // 隨便挑一句（點家具跳的紙條）
  function talk(w, o = {}) {
    const R = ROLE[w.key] || {}, lines = linesFor(w.key, o);
    let line;
    if (w.seat && w.night && (w.pose === 'yawn' || rnd(w) < .5)) line = NIGHT_SAY.doze;   // 晚上坐在高腳椅上打瞌睡被點（第二輪審稿）
    else if (w.pose === 'yawn') line = o.guest ? NIGHT_SAY.yawnGuest : NIGHT_SAY.yawn; else if (w.pose === 'phone') line = o.guest ? NIGHT_SAY.phoneGuest : NIGHT_SAY.phone;
    else if (w.seat && rnd(w) < .4) line = NIGHT_SAY.perch;   // 坐在高腳椅上
    else if (R.walk === 'guard' && !w.env.pool && w.env.koi && rnd(w) < .4) line = NIGHT_SAY.koi;   // 救生員擺在只有錦鯉池的房間
    else { if (w.say < 0) w.say = Math.floor(w.seed * lines.length) - 1; w.say = (w.say + 1) % lines.length; line = lines[w.say]; }
    line = fixLine(w.key, line, o);
    w.pose = ''; w.path = []; w.block = 0; w.goSeat = null; if (!w.seat) { w.i = Math.floor(w.i) + .5; w.j = Math.floor(w.j) + .5; w.dir = w.dir === 1 || w.dir === 2 ? 1 : 0; } w.sayT = 3; claim(w); return line;   // 停在格子中間、轉過來面向你
  }
  // ---------- 話框的大頭照（64×64，正面，只到胸口）：跟小人的大頭照同一套畫法，每一位自己的臉型、眉眼、髮型 ----------
  const curve = pts => { const o = []; let [x, y] = pts[0]; o.push([x, y]); for (const q of pts.slice(1)) { if (q.length === 2) { [x, y] = q; o.push(q); } else { const [a, b, c, d] = q; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; o.push([u * u * x + 2 * u * t * a + t * t * c, u * u * y + 2 * u * t * b + t * t * d]); } x = c; y = d; } } return o; };
  const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
  const ring = (x, y, r, ry = r) => Array.from({ length: 24 }, (_, i) => [x + Math.cos(i * Math.PI / 12) * r, y + Math.sin(i * Math.PI / 12) * ry]);
  // 臉型：[排, 半邊寬]
  const FACES = {
    oval: [[12, 11], [18, 12.8], [25, 13.4], [31.6, 13.4], [36.2, 12.2], [39.6, 10.2], [42.4, 7.4], [44.4, 4.6], [45.6, 2.4]],   // 鵝蛋臉（小人那張）
    round: [[12, 11.2], [18, 13], [25, 13.6], [31.6, 13.6], [36.4, 12.8], [40, 10.8], [42.8, 8], [44.6, 5.2], [45.6, 3]],
    adult: [[12, 11], [18, 12.7], [25, 13.1], [31.6, 13], [36.6, 11.9], [40.4, 9.9], [43.4, 7], [45.6, 4.2], [46.8, 2.2]],   // 長一點的鵝蛋臉（美女侍者：要看得出是大人）
    grown: [[12, 11], [18, 12.6], [25, 13], [31.6, 12.9], [37.2, 11.8], [41.2, 9.9], [44.4, 7], [46.6, 4.2], [47.8, 2.2]],   // 再長一格（美女救生員：穿泳裝，標準最嚴）
    heart: [[12, 11.4], [18, 13.1], [25, 13.4], [31, 13], [36, 11.4], [39.8, 9], [42.8, 6.2], [45, 3.8], [46.2, 2]],
    square: [[12, 11], [18, 13], [25, 13.6], [32, 13.6], [37.4, 13], [41.4, 11.2], [44.2, 8.4], [46, 5.6], [47, 3.4]],   // 猛男：下顎有角
    long: [[12, 10.8], [18, 12.4], [25, 13], [32, 12.9], [37.6, 12], [41.6, 10], [44.6, 7], [46.6, 4.4], [47.6, 2.6]],
    broad: [[12, 11.2], [18, 13], [25, 13.8], [32, 13.8], [37, 13.2], [41, 11.8], [44, 9.2], [46, 6.4], [47, 4.2]],
  };
  // 眼睛（畫左邊那隻，外側在左，右邊照鏡子）：L 睫毛、l 淡一點、D I J 虹膜由深到亮、P 瞳孔、W 眼白、u 下眼線；hi 反光在哪兩顆
  const EYE = {
    lash: { p: ['L.LLLL.', '.LLLLLL', '.LDDDDl', '.WDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], hi: [[2, 2], [2, 3]] },
    flat: { p: ['.......', '.LLLLL.', '.lDDDDl', '.WDPPDW', '.WIPPIW', '..IJJI.', '.......'], hi: [[2, 2], [2, 3]] },
    cat: { p: ['L......', '.LLLLL.', '.LLLLLL', '.WDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], hi: [[2, 3], [2, 4]] },   // 眼尾高一格
    relax: { p: ['.......', 'L.LLLL.', '.LLLLLL', '.lDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], hi: [[2, 3], [2, 4]] },   // 眼皮放鬆一點、慢半拍
    neat: { p: ['.......', 'L.LLLL.', '.LLLLLL', '.lDDDDl', '.WDPPDW', '.WIPPIW', '..uuu..'], hi: [[2, 3], [2, 4]] },   // 端正、矮一格（接待）
    calm: { p: ['.......', 'L.LLLL.', '.LLLLLL', '.lDPPDl', '.WIPPIW', '..uuu..', '.......'], hi: [[2, 3], [2, 4]] },   // 半放鬆、矮一格（美女救生員：平靜、明顯是大人）
    droop: { p: ['.......', '..LLLL.', '.LLLLLL', '.lDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], hi: [[2, 3], [2, 4]] },   // 垂眼：眼皮蓋一點
    slim: { p: ['.......', '.......', '.LLLLL.', 'LlDPPDl', '.WIPPIW', '..uuu..', '.......'], hi: [[2, 3], [2, 4]] },   // 細長眼
    soft: { p: ['.......', '..LLL..', '.LLLLLL', 'LlDPPDl', '.WIPPI.', '..uuu..', '.......'], hi: [[2, 3], [2, 4]] },   // 彎彎的
    sport: { p: ['.......', '..LLLL.', '.LDDDDL', '.WDPPDW', '.WIPPIW', '..IJJI.', '..uuu..'], hi: [[2, 2], [2, 3]] } };
  const ARC = ['', '', '', '.LLLL..', 'LL..LL.'];   // 笑到眼睛彎起來（女將）
  const SHUT = { f: ['', '', '', 'LL....l.', '..LLLL..'], m: ['', '', '', '.l....l.', '..LLLL..'] };
  const FHAIR = {
    short: { ear: 1, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 5.4, 32, 5.4], [49.6, 5.4, 49.6, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[17.6, 32], [15, 27, 14.4, 21], [13, 14, 16.6, 10], [15.6, 7.4], [20, 8, 22, 5.6], [22.4, 2.8], [26, 4.8, 30, 3.4], [33, 1.4], [34.6, 3.8, 39, 4], [43.4, 2.8], [43.8, 5.4, 46, 8], [48.6, 7.8], [48, 10.6, 49.2, 16], [50.4, 24, 46.8, 32], [45.4, 27], [45, 22], [40, 14], [24, 14], [19, 22], [18.8, 27]], [[40, 9], [46.6, 13, 46, 20], [45.4, 24, 43, 26.6], [42.4, 22, 38, 17]], [[36, 8], [43, 13, 41.6, 19], [40.6, 23.6, 37, 26.8], [37.4, 22, 33, 16]], [[31, 8], [37.4, 13, 35.4, 19.6], [34, 24, 30, 27], [31, 22, 27, 16]], [[26, 8], [31, 13, 29, 19.6], [27.6, 24, 23.6, 26.4], [24.6, 22, 21, 16]], [[24, 8], [16.6, 12, 17, 20], [17, 25, 18, 28.6], [21, 25, 23.4, 20], [25, 14, 24, 8]]] },
    long: { ear: 0, back: [[[32, 4.4], [48.6, 4.4, 49.4, 20], [50, 36, 51.4, 50], [52, 58, 50.4, 64], [13.6, 64], [12, 58, 12.6, 50], [14, 36, 14.6, 20], [15.4, 4.4, 32, 4.4]]],
      front: [[[34, 5], [48.4, 5.6, 49, 20], [49.6, 36, 50.6, 46], [51, 51, 50, 55], [47.6, 53.6, 46.4, 51.4], [44, 48, 45.4, 40], [46.4, 32, 44.8, 21]], [[30, 5], [15.6, 5.6, 15, 20], [14.4, 36, 13.4, 46], [13, 51, 14, 55], [16.4, 53.6, 17.6, 51.4], [20, 48, 18.6, 40], [17.6, 32, 19.2, 21]], [[33, 6], [45.6, 8, 46, 19], [46.4, 24, 45, 28], [42.4, 23.4, 39, 20]], [[31, 6], [18.4, 8, 18, 19], [17.6, 24, 19, 28], [21.6, 23.4, 25, 20]], [[33, 5.6], [41.6, 10, 41, 19], [40.6, 23, 39, 25.6], [35.8, 22.4, 34, 18]], [[31, 5.6], [22.4, 10, 23, 19], [23.4, 23, 25, 25.6], [28.2, 22.4, 30, 18]], [[32, 6], [28, 11, 28.6, 18], [29.4, 22.4, 31.4, 25], [34.6, 22.4, 35.6, 18], [36, 11, 32, 6]]] },
    curly: { ear: 1, curl: 1, back: [[[17, 33], [13, 27, 13, 20], [14.4, 6, 32, 6], [49.6, 6, 51, 20], [51, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[17.6, 32.6], [15, 31, 14.6, 28], [11.4, 28.6], [13.2, 25, 13, 21.6], [10.4, 19.6], [13.6, 17.4, 14.6, 14], [14.2, 10], [18, 10, 20.6, 7.8], [21.6, 4.6], [25, 6.4, 29, 4.8], [32.6, 2.4], [33.6, 4.6, 37.4, 5], [41.6, 3.8], [42, 6.6, 45, 9.2], [49.4, 9.4], [48.6, 12.6, 50.4, 16], [53.6, 18.4], [50.8, 20.6, 51, 24], [52.6, 27], [49.4, 28, 47.6, 32.6], [45.4, 30], [46, 24, 44, 19], [32, 12, 20, 19], [19, 25, 17.6, 32.6]],
        [[45, 12], [48.6, 16, 47.6, 22], [47, 26, 44.4, 28], [42.4, 23, 41, 18]], [[24, 11], [16, 14, 16.8, 21], [17.4, 26, 18.6, 28.6], [22, 26, 23.4, 21], [25, 17, 28, 14]], [[41, 11], [44.6, 16, 42.6, 21], [40.6, 25, 37.6, 26.4], [36, 22, 34.6, 17]], [[29, 11], [22, 14, 23, 20], [23.6, 24, 22.4, 26.8], [27, 25.6, 28.8, 21], [30.6, 17, 32, 13]], [[36, 11], [29, 13, 30, 19], [30.6, 23, 29.6, 25.6], [34.4, 24.4, 35.8, 20], [37, 16, 38, 12]]] },
    bob: { ear: 0, back: [[[32, 4.4], [48, 4.4, 49.4, 19], [52, 30, 50.6, 38], [49.4, 46.4, 43, 46.6], [21, 46.6], [14.6, 46.4, 13.4, 38], [12, 30, 14.6, 19], [16, 4.4, 32, 4.4]]],
      front: [[[34, 4.8], [48, 4.8, 49.4, 19], [52, 30, 50.6, 38], [49.4, 46.6, 43, 46.8], [40.6, 45.6, 43.4, 41], [46.6, 34, 45, 24], [42, 17, 34, 11]], [[34, 4.8], [16, 4.8, 14.6, 19], [12, 30, 13.4, 38], [14.6, 46.6, 21, 46.8], [23.4, 45.6, 20.6, 41], [17.4, 34, 19, 24], [22, 17, 34, 11]], [[34, 8], [40.4, 11, 44, 17], [46.6, 22, 45.8, 29], [43, 23, 39.6, 19.4], [35, 14.6, 34, 8]], [[34.4, 7.6], [25, 10.4, 20.4, 18], [17.6, 23, 18.4, 29], [22, 24, 26, 21], [32.6, 15.4, 34.4, 7.6]]] },
    bun: { ear: 1, balls: [[34, 6.6]], back: [[[27.4, 11], [25, 4.4, 31, 1.6], [37, -.8, 41, 3.4], [43.4, 7.6, 40, 11.6]], [[17, 33], [14.6, 27, 14.6, 21], [15, 7.6, 32, 7.6], [49, 7.6, 49.4, 21], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]], ties: [[[28, 9.4], [34, 7.6, 40.4, 9.6], [40, 12], [34, 10.2, 28.4, 11.8]]],
      front: [[[37, 9.4], [47.4, 9.4, 49, 20], [49.6, 28, 47, 33], [45.8, 28, 45.4, 23], [43.4, 17, 37, 13.4]], [[39, 9.4], [18, 6, 14.8, 20], [14, 32, 15.8, 43], [18, 39, 17.8, 31], [18.6, 25, 22, 21.4], [30, 17, 39, 13.6]], [[38.4, 10.4], [27, 10, 20.6, 17], [17.4, 21.6, 18, 27.6], [21.6, 23.8, 26, 21.4], [35, 16.6, 38.4, 10.4]]] },
    pony: { ear: 1, tail: 1, back: [[[45, 36], [53, 35.6, 54.6, 44], [55.4, 54, 50.4, 61], [50.8, 53, 48, 49], [44.4, 43, 45, 36]], [[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.8, 32, 4.8], [49.6, 4.8, 49.6, 20], [49.8, 30, 48, 38], [44, 38], [44, 14], [20, 14], [20, 33]]], ties: [[[44.6, 35], [48.6, 34.4], [50, 38], [46, 39]]],
      front: [[[37, 5], [47.4, 5.4, 49, 17.6], [49.6, 26, 47, 32.6], [45.6, 28, 45.2, 22], [43.4, 16, 37, 11]], [[39, 5.6], [18, 1.6, 14.6, 17], [13.8, 31, 15.6, 43], [18, 38, 17.6, 30], [18.4, 24, 22, 20], [30, 15, 39, 10.4]], [[38.4, 7], [27, 7.4, 20.6, 15.6], [17.2, 20.6, 17.8, 27], [21.6, 22.8, 26, 20.4], [35, 14.6, 38.4, 7]]] },
    longmid: { ear: 0, back: [[[32, 4.4], [48.6, 4.4, 49.4, 20], [50, 36, 51.4, 50], [52, 58, 50.4, 64], [13.6, 64], [12, 58, 12.6, 50], [14, 36, 14.6, 20], [15.4, 4.4, 32, 4.4]]],
      front: [[[34, 4.8], [48, 4.8, 49.4, 19], [49.6, 36, 50.6, 46], [51, 51, 50, 55], [47.6, 53.6, 46.4, 51.4], [44, 48, 45.4, 40], [46.6, 32, 45, 24], [42, 17, 34, 11]], [[34, 4.8], [16, 4.8, 14.6, 19], [14.4, 36, 13.4, 46], [13, 51, 14, 55], [16.4, 53.6, 17.6, 51.4], [20, 48, 18.6, 40], [17.4, 32, 19, 24], [22, 17, 34, 11]], [[34, 8], [40.4, 11, 44, 17], [46.6, 22, 45.8, 29], [43, 23, 39.6, 19.4], [35, 14.6, 34, 8]], [[34.4, 7.6], [25, 10.4, 20.4, 18], [17.6, 23, 18.4, 29], [22, 24, 26, 21], [32.6, 15.4, 34.4, 7.6]]] },
    ponyback: { ear: 1, back: [[[17, 33], [14.6, 27, 14.4, 20], [14.4, 4.8, 32, 4.8], [49.6, 4.8, 49.6, 20], [49.8, 30, 48, 36], [44, 36], [44, 14], [20, 14], [20, 33]]],
      front: [[[37, 5], [47.4, 5.4, 49, 17.6], [49.6, 26, 47, 32.6], [45.6, 28, 45.2, 22], [43.4, 16, 37, 11]], [[39, 5.6], [18, 1.6, 14.6, 17], [13.8, 31, 15.6, 43], [18, 38, 17.6, 30], [18.4, 24, 22, 20], [30, 15, 39, 10.4]], [[38.4, 7], [27, 7.4, 20.6, 15.6], [17.2, 20.6, 17.8, 27], [21.6, 22.8, 26, 20.4], [35, 14.6, 38.4, 7]]] },
    // 油頭：髮際線露出來，整片往後往右梳
    slick: { ear: 1, back: [[[17, 33], [14.8, 27, 14.6, 20], [14.6, 5, 32, 5], [49.4, 5, 49.4, 20], [49.4, 27, 47, 33], [44, 33], [44, 14], [20, 14], [20, 33]]],
      front: [[[17.8, 31.6], [15.2, 26, 14.8, 19], [14.4, 9, 21, 5.4], [29, 1.6, 39, 2.8], [47.6, 4.6, 49.2, 14], [50.2, 23, 46.8, 31.6], [45.6, 28, 45.2, 23.4], [44.6, 18, 40, 16], [31, 12.6, 22.6, 16.6], [18.8, 19, 18.6, 25]], [[22, 16.6], [19, 10, 25, 6], [33, 1.4, 42.6, 5.4], [38, 7, 33.6, 13.6], [27, 13.4, 22, 16.6]]] },
    // 寸頭：貼著頭皮、髮際線平平的
    buzz: { ear: 1, dots: 1, back: [[[17.6, 31], [16, 26, 16, 20], [16.4, 8.4, 32, 8.4], [47.6, 8.4, 48, 20], [48, 26, 46.4, 31], [44, 31], [44, 14], [20, 14], [20, 31]]],
      front: [[[18, 29.6], [16.4, 25, 16.4, 19.4], [17, 8.4, 32, 8.4], [47, 8.4, 47.6, 19.4], [47.6, 25, 46, 29.6], [45.4, 26], [45, 22], [44, 17.6, 38.6, 16.6], [25.4, 16.6], [20, 17.6, 19, 22], [18.6, 26]]] },
    // 低髮髻：旁分，髻盤在後頸右邊露一塊
    lowbun: { ear: 1, balls: [[48.4, 41]], back: [ring(48.4, 41, 6.4, 6), [[17, 33], [14.6, 27, 14.6, 20], [15, 5, 32, 5], [49, 5, 49.4, 20], [49.4, 32, 48, 38], [44, 38], [44, 14], [20, 14], [20, 33]]],
      front: [[[37, 6], [47.4, 6, 49, 18], [49.8, 28, 47.6, 35], [45.8, 29, 45.4, 23], [43.4, 16, 37, 11]], [[39, 6.2], [18, 2.6, 14.8, 18], [14.2, 27, 16.6, 33], [18, 29, 18.4, 25], [20, 20, 25, 17.4], [33, 14.4, 39, 11]], [[38.4, 7.4], [27, 7.6, 20.6, 15.4], [17.4, 20, 18, 26.4], [21.6, 22, 26, 19.4], [35, 14.4, 38.4, 7.4]]] },
  };
  const STRAND = { longmid: [[[34, 5], [25, 7, 20, 15]], [[34, 5], [43, 7, 46, 16]], [[16, 26], [15.4, 38, 15, 50]], [[47.6, 26], [48.2, 38, 48.6, 50]]], ponyback: [[[39, 6], [26, 5, 18, 14]], [[40, 6], [45, 9, 47, 18]]], slick: [[[24, 15], [28, 8, 38, 4.6]], [[29, 14], [34, 8, 43, 7]], [[35, 14], [40, 9.6, 46.4, 11]], [[40, 15.6], [44, 13.4, 48, 17]], [[20, 17], [18.4, 11, 25, 6.4]]], lowbun: [[[36, 7], [26, 7, 18, 15]], [[38, 7.6], [44, 9, 47, 17]], [[46.4, 22], [47.6, 30, 46.8, 36]]], bob: [[[34, 5], [25, 7, 20, 15]], [[34, 5], [43, 7, 46, 16]], [[16, 26], [14.4, 34, 17, 44]], [[48, 26], [49.6, 34, 47, 44]]], bun: [[[36, 9], [26, 9, 18, 17]], [[38, 9.6], [44, 11, 47, 19]]], pony: [[[39, 6], [26, 5, 18, 14]], [[40, 6], [45, 9, 47, 18]], [[49, 39], [52.6, 46, 51.4, 57]]], short: [[[31, 5], [24, 7, 21, 13]], [[34, 5], [38, 8, 40, 14]], [[37, 5], [44, 9, 46, 16]], [[27, 5], [19, 9, 17, 16]]], long: [[[32, 5], [25, 7, 21, 14]], [[32, 5], [39, 7, 43, 14]], [[16, 26], [15.4, 38, 15, 50]], [[47.6, 26], [48.2, 38, 48.6, 50]]],  };
  // 蓬鬆微捲：[圓心 x, y, 半徑, 從幾度, 到幾度, 亮 1／暗 0]
  const CURLS = [[24, 14.4, 5.6, 165, 310, 1], [34, 10.6, 5, 170, 305, 1], [43.6, 14.6, 4.4, 175, 305, 1], [17.4, 24, 3.6, 170, 300, 1], [28.6, 20, 4, 180, 300, 1], [47.6, 23.4, 3, 170, 290, 1], [21.6, 13, 5.6, 15, 105, 0], [31.8, 9.6, 5, 15, 105, 0], [41, 13, 5, 10, 100, 0], [15.6, 20.6, 4, 5, 95, 0], [45.6, 21, 3.8, 20, 110, 0]];
  // ---- 胸口：u 離中線（負的是畫面左邊）、a 絕對值、y 第幾排（約 48～63）、P 這一款的顏色；回傳顏色，或 's' 皮膚、'l' 亮一點、'k' 暗一點、'K' 更暗（肌肉、鎖骨的線） ----
  const crew = (u, y) => Math.hypot(u / 1.2, y - 48.5);
  const bareM = (u, a, y) => y === 56 && a > 2.6 && a < 11 || y === 55 && a >= 11 && a < 15 ? 'k' : a < .6 && y > 60 ? 'K' : a > 19.5 + (y - 56) * .1 && a < 21 && y > 58 ? 'k' : 's';   // 猛男光上身：鎖骨、胸口中線、手臂跟胸口的交界
  const bareF = (u, a, y) => y === 56 && a > 2.4 && a < 9 || y === 55 && a >= 9 && a < 12 ? 'k' : a > 18.5 && a < 19.6 && y > 58 ? 'k' : 's';
  const bow = (u, a, y, c) => a < 1.2 && y > 50 && y < 54 ? sh(c, .3) : a < 5.6 && Math.abs(y - 52) < .8 + a * .42 ? c : null;   // 領結
  const collar = (u, a, y) => a < 8.4 && y > 48 && y < 53 ? (y === 49 ? '#ffffff' : a > 7 ? '#d9d4c8' : '#f6f3ec') : null;   // 只有領子
  const CHEST = {
    st1: (u, a, y) => bow(u, a, y, '#33363d') || collar(u, a, y) || bareM(u, a, y),
    st2: (u, a, y) => { const e = 8.6 + (y - 52) * .3; return y > 51 && a > e && a < 21 ? a < e + 1.1 ? '#6a6f7c' : a < e + 4.6 - (y - 52) * .1 ? '#474b56' : '#383b43' : bareM(u, a, y); },   // 黑背心敞開
    st3: (u, a, y) => { const w = 9 - (y - 50) * .62; return y > 49 && y < 61 && Math.abs(a - w) < .8 ? '#9aa0a8' : a < 2.6 && y > 60 ? u < -.6 && y === 61 ? '#f6e3a0' : '#e8c35a' : bareM(u, a, y); },   // 哨子
    st4: (u, a, y) => { const e = 8 + (63 - y) * .3; return bow(u, a, y, '#33363d') || collar(u, a, y) || (a < e ? bareM(u, a, y) : a < e + 1.2 ? '#6a6f7c' : a < e + 5.6 - (y - 52) * .22 ? '#474b56' : '#34373f'); },
    st5: (u, a, y) => { const c = '#3a3d45'; if (a > 16.5) return bareF(u, a, y); if (y < 55 && a < 16.5 && a > 13.4) return c; const n = 55 + Math.max(0, 6 - a) * .55; if (y < 54) return 's'; if (a < 11 && y < n) return a < 5 - (y - 54) * .9 ? 's' : '#f6f3ec'; if (a < 11 && y < n + 1) return '#cfc9bd'; return a >= 11 && y < 56 && a < 13.4 ? 's' : c; },
    st6: (u, a, y) => { const c = '#8a3240', n = 58.6 - Math.max(0, a - 7) * .5; if (bow(u, a, y, '#33363d')) return bow(u, a, y, '#33363d'); if (a > 16.5) return bareF(u, a, y); if (y < n) return a > 12 ? c : bareF(u, a, y); return y < n + 1 ? sh(c, .22) : a < .6 ? sh(c, -.3) : a < 1.6 && y === 62 ? '#e8c35a' : c; },
    st7: (u, a, y) => { const c = '#3d517c', s = '#86a9cb', x = u + 31.5, kn = x >= 28 && x <= 32 && y > 51 && y < 56;   // 絲巾：一個結、兩片巾角（左邊長、右邊短）
      if (kn) return x > 31 || y === 55 ? sh(s, -.24) : y === 52 ? sh(s, .3) : s; if (y < 53 && a < 8.6) return y === 49 ? sh(s, .35) : (Math.floor(u + 40) + y) % 5 === 0 ? sh(s, .3) : y === 52 ? sh(s, -.12) : s;
      const L = x - (28.6 - (y - 55) * 1.1), Q = x - (32 + (y - 55) * 1.3); if (y > 54 && y < 60 && L > -2 && L < 2.2) return L > 1.2 ? sh(s, -.22) : L < -1 ? sh(s, .3) : s; if (y > 54 && y < 59 && Q > -2 && Q < 1.8) return Q > .8 ? sh(s, -.26) : sh(s, -.08);
      if (a > 16.5) return bareF(u, a, y); if (y < 55 + Math.max(0, 9 - a) * .16) return a > 13 ? c : bareF(u, a, y); if (u > 7 && u < 14 && (y === 60 || y === 61)) return y === 60 ? '#f6e3a0' : '#e8c35a'; return c; },
    st8: (u, a, y) => { const c = '#dc4038', st = Math.abs(a - (12.6 - (y - 49) * .22)) < 1; if (y > 60 - Math.max(0, a - 9) * .1 && a < 15 && a > 1.6) return y < 62 ? sh(c, .2) : c; if (st) return c; return a < 1.4 && y > 57 && y < 61 ? '#e8c35a' : Math.abs(a - (7 - (y - 50) * .72)) < .7 && y < 58 ? '#9aa0a8' : bareF(u, a, y); },
    st9: (u, a, y, P) => { const cc = (61.5 - y) * 1.1; if (y > 60 && Math.abs(u - cc) < 1.7) return u - cc > .7 ? '#d9d4c8' : '#f8f5ee'; if (y > 60 && u < cc && u > cc - 2.7) return sh(P.c, -.3); const w = (62 - y) * .62, L = u < 0 ? 0 : 1; if (a < w - 1.6) return y > 54 ? 's' : 's'; if (a < w + 1.6) return a > w + .6 ? '#d9d4c8' : '#f8f5ee'; if (a < w + 2.6) return sh(P.c, -.3); return !L && u + (y - 60) > -2.4 && u + (y - 60) < -1.2 && y > 60 ? sh(P.c, -.3) : a > 9 && ((Math.floor(u + 40) * 3 + y * 5) % 23) === 0 ? sh(P.c, .32) : P.c; } };
  const ports = new Map();
  function face64(k, c, mood = 'normal') {   // → [[x, y, 顏色]]；mood：normal 平常、smile 講話／笑、close 閉眼
    const pid = k + c + mood; if (ports.has(pid)) return ports.get(pid);
    const who = whoOf(k, c), v = variant(k, c), men = who.g === 'm', chest = CHEST[k], pal = { c: v.kimono }, N = 64, AX = 32, K = skinOf(who.skin), HC = hairOf(who.hair), art = FHAIR[who.hs], deep = lum(K.b) < 150, g = new Map(), id = (x, y) => y * 100 + x, at = (x, y) => g.get(id(x, y)), pt = (x, y) => (at(x, y) || {}).part, tie = who.tie || '#cf5548';
    const mir = who.mir ? q => q.map((z, i) => i % 2 ? z : 64 - z) : q => q, mp = pts => who.mir ? pts.map(mir) : pts;   // mir：髮型左右翻（分邊不一樣）
    const lay = (pts, part, n = 0) => { const P = curve(pts), X = P.map(q => q[0]), Y = P.map(q => q[1]); for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(N - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(N - 1, Math.max(...X)); x++) if (inside(P, x + .5, y + .5)) g.set(id(x, y), { x, y, part, n }); };
    const F = FACES[who.face || 'oval'], half = y => { let i = 0; while (i < F.length - 2 && y > F[i + 1][0]) i++; const p0 = F[Math.max(0, i - 1)], p1 = F[i], p2 = F[i + 1], p3 = F[Math.min(F.length - 1, i + 2)], t = Math.max(0, Math.min(1, (y - p1[0]) / (p2[0] - p1[0]))), m1 = (p2[1] - p0[1]) / Math.max(1, p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / Math.max(1, p3[0] - p1[0]) * (p2[0] - p1[0]); return (2 * t ** 3 - 3 * t * t + 1) * p1[1] + (t ** 3 - 2 * t * t + t) * m1 + (-2 * t ** 3 + 3 * t * t) * p2[1] + (t ** 3 - t * t) * m2; }, y0 = F[0][0], y1 = F[F.length - 1][0];
    art.back.forEach((q, i) => lay(mp(q), 'hair', 20 + i));
    if (men) { lay([[23, 49], [15, 54, 7.6, 55], [1.6, 57, .6, 64], [63.4, 64], [62.4, 57, 56.4, 55], [49, 54, 41, 49]], 'cloth'); lay([[24, 42], [40, 42], [40.4, 50], [42, 53.4], [32, 59, 22, 53.4], [23.6, 50]], 'neck'); }   // 猛男：肩膀寬、脖子粗
    else { lay([[25.6, 50], [18, 53.8, 13, 55.4], [9, 57.6, 8, 64], [56, 64], [55, 57.6, 51, 55.4], [46, 53.8, 38.4, 50]], 'cloth'); lay([[27, 42], [37, 42], [37.2, 50], [38.6, 53], [32, 58.6, 25.4, 53], [26.8, 50]], 'neck'); }
    if (art.ear) [[17.6, -1], [46.4, 1]].forEach(([x, m]) => lay([[x, 26], [x + m * 3.4, 25.4, x + m * 2.8, 29.4], [x + m * 2, 33.4, x - m * .6, 33.2]], 'ear'));
    for (let y = y0; y < y1; y++) { const w = Math.round(half(y + .5)); for (let x = AX - w; x < AX + w; x++) g.set(id(x, y), { x, y, part: 'face', n: 0 }); }
    art.front.forEach((q, i) => lay(mp(q), 'hair', i + 1)); if (art.ties) art.ties.forEach(q => lay(mp(q), 'tie'));
    // ---- 打光 ----
    const chs = (x, y) => { const u = x + .5 - AX; return chest(u, Math.abs(u), y, pal); };
    const cloth = (c2, q, x) => { const u = x + .5 - AX; c2.o = lum(q) > 200 ? mix(q, '#6e5140', .46) : sh(q, -.46); c2.c = u > (men ? 24 : 19) ? sh(q, lum(q) > 200 ? -.1 : -.16) : q; };
    g.forEach(c => { const { x, y, part } = c, R = pt(x + 1, y), Lf = pt(x - 1, y);
      if (part === 'face') { c.o = K.o; const w = half(y + .5), dx = x + .5 - AX, sha = pt(x, y - 1) === 'hair' || pt(x, y - 2) === 'hair', rim = dx > w - 1.6 && y > 24 || dx > w - 2.6 && y > 34 || y > y1 - 2; c.c = sha || rim || Lf === 'hair' && y < 40 && x < 20 ? K.k : dx < -w + 1.4 && y > 30 && y < 38 ? K.l : K.b; }
      else if (part === 'ear') { c.o = K.o; c.c = x > AX || y > 31 || Math.abs(x + .5 - AX) < 15.4 ? K.k : K.b; }
      else if (part === 'neck' && y > 48 && chs(x, y)[0] === '#') cloth(c, chs(x, y), x);
      else if (part === 'neck') { c.o = K.o; const d = y - y1; c.c = d < 2.4 - Math.abs(x + .5 - AX) * .1 || x > (men ? 38 : 36) && y < 53 ? mix(K.k, K.o, .3) : d < 4 || x > (men ? 37 : 35) ? K.k : K.b; }
      else if (part === 'tie') { c.o = sh(tie, -.45); c.c = R !== 'tie' || pt(x, y + 1) !== 'tie' ? sh(tie, -.18) : tie; }
      else if (part === 'cloth') { const q = chs(x, y), u = x + .5 - AX; if (q[0] === '#') return cloth(c, q, x); c.o = K.o; const side = u > (men ? 24.5 : 19.5); c.c = q === 'K' ? mix(K.k, K.o, .14) : q === 'k' ? K.k : side ? K.k : q === 'l' || u < (men ? -24 : -19.5) ? K.l : K.b; }
      else { c.o = HC.o; const n = c.n, q = at(x + 1, y), b = at(x, y + 1), a = at(x - 1, y); if (n >= 20) { c.c = HC.d; if (art.tail && n === 20) { c.c = !q || q.part !== 'hair' && q.part !== 'tie' || !b ? HC.d : y > 38 ? HC.g : HC.h; return; } if (art.balls && n < 20 + art.balls.length) { const [cx, cy] = mir(art.balls[n - 20]), d = Math.hypot(x + .5 - cx + 1.6, y + .5 - cy + 1.8); c.c = d < 2.8 ? HC.H : d < 6.4 ? HC.h : HC.g; } return; }
        const eR = !q || q.part !== 'hair' || q.n < n && q.n < 20, eB = !b || b.part !== 'hair', eL = a && a.part === 'hair' && a.n < n; c.c = eR && x < 48 && (y > 14 || !q || q.part !== 'hair') ? HC.d : eB ? HC.d : x > 47 || y > 54 ? HC.g : eL && y > 12 || x > 45 ? HC.g : HC.h; } });
    (STRAND[who.hs] || []).forEach(pts => curve(mp(pts)).forEach(([x, y], i, A) => { const [X, Y] = A[i + 1] || [x, y]; for (let t = 0; t < 1; t += .2) { const c = at(Math.floor(x + (X - x) * t), Math.floor(y + (Y - y) * t)); if (c && c.part === 'hair' && c.n < 20 && c.c === HC.h) c.c = who.hs === 'slick' ? HC.d : HC.g; } }));
    if (art.dots) g.forEach(c => { if (c.part === 'hair' && c.n < 20 && c.c === HC.h && (c.x + c.y * 2) % 4 === 0) c.c = c.x < 34 && c.y < 14 ? mix(HC.h, HC.H, .5) : mix(HC.h, HC.g, .55); });   // 寸頭：短短的髮根
    else if (!art.curl) for (let x = 12; x < 52; x++) { const m = (who.hs === 'bun' ? 14.4 : who.hs === 'slick' ? 7.4 : 11.4) + ((x - 30) / 17) ** 2 * 7.4 + [0, .7, 0, 1.1, .3, .6, 0][x % 7], z = [2.4, 1.1, 1.9, .7, 1.5][x * 3 % 5]; if (x > 39 && x < 42 || x > 47) continue; for (let y = 4; y < 24; y++) { const c = at(x, y), d = y - m; if (!c || c.part !== 'hair' || c.n >= 20 || c.c !== HC.h) continue; if (d > -1 && d < z) c.c = d < z - .9 && x < 39 && x > 17 ? HC.L : HC.H; } }
    if (art.curl) CURLS.forEach(([cx, cy, r, a0, a1, on]) => { for (let a = a0; a <= a1; a += 5) for (const t of on ? [0, 1] : [0]) { const c = at(Math.floor(cx + Math.cos(a * Math.PI / 180) * (r - t)), Math.floor(cy + Math.sin(a * Math.PI / 180) * (r - t))); if (c && c.part === 'hair' && c.n < 20 && c.c !== HC.d) c.c = on ? !t && a > a0 + 20 && a < a1 - 20 ? HC.L : HC.H : HC.d; } });
    if (art.balls) art.balls.map(mir).forEach(([cx, cy]) => { for (let a = -30; a < 520; a += 7) { const r = 1 + a / 104, c = at(Math.floor(cx - Math.cos(a * Math.PI / 180) * r), Math.floor(cy + Math.sin(a * Math.PI / 180) * r * .92)); if (c && c.part === 'hair' && c.n >= 20 && c.n < 20 + art.balls.length) c.c = HC.d; } });
    // ---- 五官 ----
    const set = (x, y, q) => { const c = at(x, y); if (c && c.part === 'face') c.c = q; }, both = (x, y, q) => { set(x, y, q); set(63 - x, y, q); }, any = (x, y, q, o) => { const c = at(x, y); if (c) { c.c = q; if (o) c.o = o; } else g.set(id(x, y), { x, y, part: 'acc', c: q, o: o || sh(q, -.5) }); };
    const EY = deep ? '#3f2a2a' : '#472e30', [Di, I, J] = IRIS[deep && who.iris === 'gray' ? 'black' : who.iris || 'brown'], WH = deep ? '#f3ece6' : '#fffdfa', E = { L: EY, l: mix(EY, K.b, .4), D: Di, I, J, P: dk(sh(Di, -.25)), W: WH, u: mix(EY, K.b, deep ? .62 : .72) };
    const open = mood === 'smile', ey = EYE[who.eye || (men ? 'flat' : 'lash')], x0 = AX - 4 - 7, Y = 28, br = who.brow || (men ? 'thick' : 'thin'), b = mix(br === 'thick' ? sh(HC.b, -.16) : HC.b, K.b, men ? br === 'thick' ? .04 : .16 : br === 'mid' ? .28 : .38), by = open && who.smile !== 'small' ? 23 : 24;
    // 眉毛：thin 細、mid 中等、thick 粗、arch 挑眉、flat 平的、soft 彎彎的、one 只挑一邊
    [0, 1].forEach(z => { const st = br === 'one' ? z ? 'arch' : 'thin' : br, up = z && (br === 'one' || br === 'arch') ? 1 : 0, pt3 = (u, y, c) => set(z ? 63 - x0 - u : x0 + u, y - up, c); for (let u = 1; u < 7; u++) { const d = st === 'arch' ? u < 2 || u > 5 ? 1 : 0 : st === 'soft' ? u < 2 ? 1 : 0 : st === 'flat' ? 1 : u < 2 ? 1 : 0; pt3(u, by + d, b); if ((st === 'thick' || st === 'flat' && men) && u > 1) pt3(u, by + d + 1, mix(b, K.b, st === 'thick' ? .14 : .3)); if (st === 'mid' && u > 3) pt3(u, by + d + 1, mix(b, K.b, .45)); } });
    both(31, 36, mix(K.k, K.b, .35)); if (men) set(32, 35, mix(K.k, K.b, .4));
    const bl = who.blush == null ? .5 : who.blush; if (bl < 1) for (let u = 0; u < 4; u++) both(x0 - 1 + u, 35, mix(K.G, K.b, bl)); if (bl < 1) for (let u = 0; u < 3; u++) both(x0 + u, 36, mix(K.G, K.b, bl + .15));
    { const lip = who.lip, li = mix(K.m, '#c8344c', .6), m = lip ? li : men ? mix(K.m, K.o, .3) : K.m, d = lip ? mix(li, '#5e2426', .34) : mix(K.m, '#5e2426', .5), my = men ? 1 : 0, p = (u, y, c) => both(31 - u, y + my, c);   // 嘴：使用者選的「開口笑」；平常一條短線、嘴角微揚
      // 講話的嘴照個性分（文組妹妹）：grin 露一排牙的大笑、soft 小小張開、small 客氣地開一點點、smirk 只翹一邊嘴角
      if (open && who.smile === 'grin') { for (let u = 0; u < 4; u++) p(u, 39, d); p(4, 39, mix(d, K.b, .45)); for (let u = 0; u < 3; u++) p(u, 40, '#fbf6ee'); p(3, 40, d); p(0, 41, '#e58a90'); p(1, 41, '#e58a90'); p(2, 41, mix(d, K.b, .15)); p(0, 42, mix(d, K.b, .5)); }
      else if (open && who.smile === 'small') { p(0, 39, lip ? li : d); p(1, 39, lip ? li : d); if (who.wide) p(2, 39, lip ? li : d); p(who.wide ? 3 : 2, 39, mix(m, K.b, .6)); p(0, 40, mix(d, '#c85a62', .5)); p(1, 40, mix(d, K.b, .25)); p(0, 41, lip ? mix(li, K.b, .35) : mix(d, K.b, .6)); }
      else if (open && who.smile === 'smirk') { const s1 = (x, y, c) => set(x, y + my, c), z = lip ? li : d; for (let x = 29; x < 35; x++) s1(x, 39, z); s1(28, 39, mix(z, K.b, .6)); s1(35, 38, z); for (let x = 30; x < 34; x++) s1(x, 40, mix(d, '#c85a62', .5)); s1(31, 41, mix(z, K.b, .4)); s1(32, 41, mix(z, K.b, .4)); }   // 嘴巴是平的，只有一邊嘴角往上一格（整條斜的會像歪嘴）
      else if (open) { p(0, 39, lip ? li : d); p(1, 39, lip ? li : d); p(2, 39, lip ? li : d); p(3, 38, mix(m, K.b, .6)); p(0, 40, mix(d, '#c85a62', .55)); p(1, 40, mix(d, '#c85a62', .55)); p(2, 40, mix(d, K.b, .4)); p(0, 41, lip ? li : mix(d, K.b, .3)); p(1, 41, mix(lip ? li : d, K.b, .5)); }
      else { const w = who.wide ? 3 : 2; for (let u = 0; u < w; u++) p(u, 40, m); p(w, 39, mix(m, K.b, .6)); if (lip) p(0, 41, mix(li, K.b, .45)); p(0, 42, K.k); } }
    [0, 1].forEach(q => { const X = u => q ? 63 - x0 - u : x0 + u;
      if (mood === 'close') { SHUT[men ? 'm' : 'f'].forEach((r, w) => [...r].forEach((ch, u) => { if (ch !== '.') set(X(u), Y + w, deep ? EY : E[ch]); })); return; }
      if (open && who.arc) { ARC.forEach((r, w) => [...r].forEach((ch, u) => { if (ch !== '.') set(X(u), Y + w, EY); })); return; }
      const pat = open && who.smile !== 'small' && who.smile !== 'smirk' ? ey.p.slice(0, -2).concat([ey.p[ey.p.length - 2].replace(/[^.]/g, 'u')]) : ey.p;
      pat.forEach((r, w) => [...r].forEach((ch, u) => { if (ch !== '.') set(X(u), Y + w, E[ch]); })); ey.hi.filter(z => z[1] < pat.length - 1).forEach(([u, w], i) => { const x = q ? 63 - x0 - (6 - u) : x0 + u; set(x, Y + w, i ? mix('#ffffff', J, .35) : '#ffffff'); }); });
    if (who.extra) who.extra({ set, both, any, at, K, HC, mood, open, half, x0, deep, art, who }); if (who.hs === 'bun' && !who.arc) { const gx = who.mir ? 28 : 35; [[gx, 9], [gx, 10]].forEach(([x, y], n) => { const c = at(x, y); if (c) { c.c = n ? '#c99a30' : '#f6dc8a'; } }); }   // 包頭：綁帶上一顆金色（原本的金髮簪）
    const out = new Map(); g.forEach(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, w]) => { const x = c.x + u, y = c.y + w; if (x < 0 || y < 0 || x >= N || y >= N || at(x, y)) return; const q = dk(c.o), o = out.get(id(x, y)); if (!o || lum(q) < lum(o[2])) out.set(id(x, y), [x, y, q]); }));
    const res = [...out.values()].concat([...g.values()].map(c => [c.x, c.y, dk(c.c)])); ports.set(pid, res); return res;
  }
  // 話框左邊那張大頭照：回 dataURL（64×64 顆，放大 sc 倍）；mood：smile（講話，預設）、normal、close
  const portCache = new Map();
  function portrait(k, c, sc = 1, mood = 'smile') {
    const id = k + c + sc + mood; if (portCache.has(id)) return portCache.get(id); if (typeof document === 'undefined') return '';
    const cv = document.createElement('canvas'); cv.width = cv.height = 64 * sc; const x = cv.getContext('2d');
    face64(k, c, mood).forEach(([a, b, col]) => { x.fillStyle = col; x.fillRect(a * sc, b * sc, sc, sc); });
    const u = cv.toDataURL(); portCache.set(id, u); return u;
  }

  root.XiaodaoStaff = { ROT_DIR, SEAT_Z, pixels, walkGrid, walker, tick, frameOf, talk, linesFor, pickLine, portrait, face64, skinOf, ROLE, GW, GH, ZZ, NIGHT_SAY, HOST_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
