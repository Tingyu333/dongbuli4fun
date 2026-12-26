// 會走動的寵物（2026-12-23 樣張，還沒接進規則和頁面）：貓、柴犬、米克斯、兔子，在房間裡走、坐、睡，會上貓跳台、鑽貓窩、進狗屋、去碗旁邊吃
// 跟雇員（xiaodao-staff.js）同一套：朝左前畫好、朝右前左右翻，背面另一張；光從左上來、外面描一圈深色邊；腳底中間是 (0, 0)
// XiaodaoPets.pixels(key, { act, f, dir }) → [[dx, dy, 顏色, 0], ...]
// XiaodaoPets.walker()／tick()／frameOf()：走路；跟雇員共用「誰站在哪一格」那張表（group），不會疊在一起
// 腳不打滑：走路那一張看「畫面上走了幾顆」，不看時間（八顆一輪，踩著的那兩隻腳跟地板一起往後退）
(function (root) {
  const X = root.XiaodaoRules, hash = X.hash, TW = 12;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const sh = (c, f) => { const a = hex(c); return toHex(f > 0 ? a.map(v => v + (255 - v) * f) : a.map(v => v * (1 + f))); };
  const MIN = 52, floorDark = c => { const a = hex(c), L = a[0] * .3 + a[1] * .59 + a[2] * .11; return L < MIN ? toHex(a.map(v => v * MIN / Math.max(L, 4))) : c; };   // 最暗不低於 #30353a（色相不變）

  // ---------- 身體（格子圖，朝左前；最後一排是 y）----------
  // E 耳朵、i 耳朵裡面、H 頭、k 眼睛、e 閉著的眼睛、W 嘴邊、n 鼻子、m 舌頭、C 胸口和肚子、B 身體、T 尾巴、P 腳掌、y 眉毛
  // cx：腳底中間在第幾欄；y：最後一排離地幾顆（0 是地板）；legs：四隻腳接在第幾欄 [近前, 遠前, 近後, 遠後]、leg 腳多長
  const ART = {
    cat: {
      leg: 3, legs: [3, 6, 12, 10], w: 2,
      stand: { cx: 8, y: -3, g: ['E...E...........T.', 'EE.EE...........TT', 'HHHHHH...........T', 'HHHHHHH.........TT', 'HkHHkHH........TT.', 'WWnWHHHBBBBBBBBT..', '.WWWHHBBBBBBBBBB..', '..CCBBBBBBBBBBBB..', '...CCCCCCCCBBBB...'] },
      back: { cx: 8, y: -3, g: ['.E...E..........T.', '.EE.EE..........TT', '.HHHHHH..........T', 'HHHHHHHH........TT', 'HHHHHHHH.......TT.', 'HHHHHHHBBBBBBBBT..', '.HHHHBBBBBBBBBBB..', '...BBBBBBBBBBBBB..', '....BBBBBBBBBBB...'] },
      sit: { cx: 5, y: 0, g: ['E...E.......', 'EE.EE.......', 'HHHHHH......', 'HHHHHHH.....', 'HkHHkHH.....', 'WWnWHHH.....', '.WWWHHB.....', '..CCCBBB....', '..CCCBBBB...', '..CCCBBBBB..', '..CCBBBBBBB.', '..PCBBBBBBB.', '..P.PBBBBBBT', '..P.PBBBBBTT', '.PP.PPTTTTT.'] },
      sitback: { cx: 5, y: 0, g: ['..E...E.....', '..EE.EE.....', '..HHHHH.....', '.HHHHHHH....', '.HHHHHHH....', '.HHHHHHH....', '..HHHHH.....', '..BBBBBBB...', '..BBBBBBB...', '.BBBBBBBBB..', '.BBBBBBBBB..', '.BBBBBBBBBB.', '.BBBBBBBBBTT', '.BBBBBBBBB.T', '..BBBBBBB.TT'] },
      sleep: { cx: 6, y: 0, g: ['......BBBBB..', '.E..EBBBBBBB.', 'EEHHEEBBBBBBB', 'HHHHHHBBBBBBB', 'HHHHHHBBBBBBB', 'eeHHeeBBBBTTB', 'WWnWWHTTTTTTB', '.WWWTTTTTTTB.'], breathe: '.....BBBBBBB.' },
      wig: { cx: 6, y: 5, g: ['..E...E.......', '..EE.EEBBB....', '..HHHHHBBBBB..', '.HHHHHHHBBBBB.', '.eeHHHeeBBBBBB', '.HHWnWHHBBBBBB', '..WWWWWCBBBBBB', '...PPCPPBBBBTT', '............TT', '............T.', '...........TT.', '...........T..', '..........TT..'], breathe: '......BBBB....' },   // 蹲在假髮旁邊當第四頂（家庭美髮）
      stretch: { cx: 8, y: 0, g: ['..............TT.', '...............T.', '...........BB.TT.', '.........BBBBBT..', '.E..E...BBBBBBB..', '.EE.EE.BBBBBBBB..', '.HHHHHBBBBBBBBB..', '.eHHeHHBBBBBBBB..', '.WnWHHHBBBB.PBB..', '.WWWHHBBB...PP.P.', 'PPPBBBB.....PP.P.', 'PPPPP......PPPPP.'] },
      leap: { cx: 9, y: -3, g: ['....E...E..........', '....EE.EE........T.', '....HHHHHH......TT.', '....HHHHHHH....TT..', 'PP..HkHHkHHBBBBB...', 'PPP.WWnWHHBBBBBBB..', '.PPPCWWWCBBBBBBBBB.', '...CCCCCBBBBBBBBBBP', '....CCC.BB...BBBPPP'] },   // 跳上、跳下貓跳台：前腳往前上方伸、後腳往後蹬
      hold: { cx: 6, y: 13, g: ['E...E..........', 'EE.EE..........', 'HHHHHH.........', 'HHHHHHHBB......', 'HkHHkHHBBBB....', 'WWnWHHHBBBBB...', '.WWWHHBBBBBBB..', '..CCCBBBBBBBB..', '..CCCBBBBBBBBTT.', '...CCPPPBBBB..TT', '...............T', '...............T', '...............T', '..............TT', '..............T.'] },   // 斜抱在胸前（合照「蹲下抱貓」，2026-12-26）：一整隻，頭在左上、背一條弧線到右下、後腳收在手臂上、尾巴從手肘外面垂下來
      peek: { cx: 3, y: 0, g: ['E...E..', 'EE.EE..', 'HHHHHH.', 'HHHHHHH', 'HkHHkHH', 'WWnWHHH', '.WPP.PP'] },
    },
    shiba: {
      leg: 4, legs: [4, 6, 13, 11], w: 2,
      stand: { cx: 8, y: -4, g: ['..E....E.........', '.EE...EE.........', '.EEHHHEE...TTT...', '.HHHHHHH..TTTTT..', 'HHyHHyHH..TW.TT..', 'HHkHHHkH...WTTT..', 'WWHHHHWHBBBBTTBB.', 'nWWWWWHHBBBBBBBB.', 'WWWWWWHBBBBBBBBB.', '.WWWCCBBBBBBBBBB.', '...CCCCBBBBBBBBB.', '....CCCCCCCCBBB..'] },
      back: { cx: 8, y: -4, g: ['.E....E..........', '.EE..EEE.........', '.HHHHHEE...TTT...', '.HHHHHHH..TTTTT..', 'HHHHHHHH..TT.TT..', 'HHHHHHHH...TTTT..', 'HHHHHHHHBBBBTTBB.', '.HHHHHHBBBBBBBBB.', '..HHHBBBBBBBBBBB.', '...BBBBBBBBBBBBB.', '...BBBBBBBBBBWWB.', '....BBBBBBBBBWB..'] },
      sit: { cx: 6, y: 0, g: ['..E....E.....', '.EE...EE.....', '.EEHHHEE.....', '.HHHHHHH.....', 'HHyHHyHH.....', 'HHkHHHkH.....', 'WWHHHHWH.....', 'nWWWWWHH.....', 'WWWWWWHB.....', '.WWWCCCBB....', '...CCCCBBB...', '...CCCCBBBBTT', '...CCCBBBBBTT', '...PC.BBBBBBT', '...P..PBBBBBT', '...P..PBBBBB.', '..PP.PPPPPPP.'] },
      sleep: { cx: 8, y: 0, g: ['..........BBBB...', '.E...E..BBBBBBTT.', '.EE.EEBBBBBBBBTTT', '.HHHHHHBBBBBBBWTT', 'HHyHHyHBBBBBBBBWT', 'WeeHHeeBBBBBBBBB.', 'nWWWWWWCCCBBBBBB.', '.WWWWPPPPCCPPPPP.'], breathe: '........BBBBBBB..' },
      eat: { cx: 8, y: -4, g: ['............TTT..', '...........TTTTT.', '...........TW.TT.', '............WTTT.', '.......BBBBBBTTB.', '.E..EBBBBBBBBBBB.', '.EE.EEBBBBBBBBBB.', '.HHHHHHBBBBBBBBB.', 'HHHHHHHCBBBBBBBB.', 'HeHHeHHCCCCCBBB..', 'WWHHWH...........', 'nWWWWW...........', '.WWWW............'], y2: -1 },
      peek: { cx: 4, y: 0, g: ['.E....E.', '.EE..EE.', '.HHHHHH.', '.HyHHyH.', '.HeHHeH.', '.WHHHHW.', '.WWnnWW.', '.WWWWWW.', 'PPWWWWPP'] },
    },
    mutt: {
      leg: 5, legs: [5, 8, 14, 12], w: 2,
      stand: { cx: 9, y: -5, g: ['..E.....E..........', '..EE...EEE.........', '..EEHHHHEE.........', '...HHHHHHHH........', '...HkHHHkHH........', '..WHHHHHHHH........', '.nWWWHHHHHH........', '.WWWWHHHBBBBBBBB...', '..WWWHHBBBBBBBBBB..', '.....CCBBBBBBBBBB..', '.....CCBBBBBBBBBB..', '......CCCCCC.BBBB..'] },
      back: { cx: 9, y: -5, g: ['...E.....E.........', '...EE...EEE........', '...EEHHHHEE........', '...HHHHHHHH........', '...HHHHHHHH........', '...HHHHHHHH........', '...HHHHHHHH........', '....HHHHBBBBBBBB...', '.....HHBBBBBBBBBB..', '.....BBBBBBBBBBBB..', '.....BBBBBBBBBBBB..', '......BBBBBB.BBBB..'] },
      tails: [[[15, -11], [16, -12], [16, -13], [17, -14], [17, -15], [16, -16], [15, -16]], [[16, -11], [17, -12], [18, -13], [18, -14], [18, -15], [17, -16]], [[15, -11], [15, -12], [15, -13], [14, -14], [14, -15], [13, -16]]],
      sit: { cx: 7, y: 0, g: ['..E.....E......', '..EE...EEE.....', '..EEHHHHEE.....', '...HHHHHHHH....', '...HkHHHkHH....', '..WHHHHHHHH....', '.nWWWHHHHHH....', '.WWWWHHHHB.....', '..WWWHHBBB.....', '..mm.CCBBB.....', '...m.CCBBBB....', '.....CCBBBBB...', '.....CCBBBBBB..', '.....PCBBBBBB..', '.....P.PBBBBB..', '.....P.PBBBBBB.', '.....P.PBBBBBB.', '....PP.PPPPPP..'] },
      sitTails: [[[14, -1], [15, -2], [16, -3], [16, -4], [17, -5]], [[14, -1], [15, -1], [16, -1], [17, -2], [18, -2]], [[14, -1], [14, -2], [15, -3], [15, -4], [15, -5]]],
      sleep: { cx: 9, y: 0, g: ['...........BBBB....', '...........BBBBBB..', '..E....EBBBBBBBBB..', '..EE..EEEBBBBBBBBB.', '..HHHHHHHBBBBBBBBBT', '..HeeHHeeBBBBBBBBBT', '.WWHHHHHHBBBBBBBBTT', '.nWWWPPPPCCCPPPPTT.'], breathe: '.........BBBBBBB...' },
      eat: { cx: 9, y: -5, g: ['.......BBBBBBBBB...', '......BBBBBBBBBBB..', '.E..EHBBBBBBBBBBB..', '.EEHEEHBBBBBBBBBB..', '..HHHHHHCCCC.BBBB..', '..eHHHeH...........', '..HHHHHH...........', '..WWWHH............', '..WWWH.............', '..nWW..............'], y2: 0 },
      peek: { cx: 4, y: 0, g: ['.E.....E.', '.EE...EE.', '.EHHHHHE.', '..HHHHH..', '..eHHHe..', '..HHHHH..', '..WWWWW..', '..WnnWW..', 'PPWWWWWPP'] },
    },
    rabbit: {
      stand: { cx: 6, y: 0, g: ['..E.E........', '..EiEi.......', '..EiEi.......', '..EiEi.......', '..EEEE.......', '.HHHHHH......', 'HHHHHHHBBB...', 'HkHHkHHBBBBB.', 'WnWHHHBBBBBBB', '.WWHHBBBBBBTT', '..CCBBBBBBBTT', '..PPCBBBBBB..', '.PP..PPPPPP..'] },
      back: { cx: 6, y: 0, g: ['...E.E.......', '...EEEE......', '...EEEE......', '...EEEE......', '...EEEE......', '..HHHHHH.....', '..HHHHHHBB...', '..HHHHHBBBBB.', '...HHHBBBBBBB', '...BBBBBBTTBB', '...BBBBBTTTTB', '...PBBBBBTTB.', '..PP..PPPPPP.'] },
      air: { cx: 7, y: 0, g: ['....EE.........', '...EiEEE.......', '....EiiEE......', '.HHHHHEBBBB....', 'HHHHHHBBBBBBB..', 'HkHHkHBBBBBBBTT', 'WnWHHBBBBBBBBTT', '.WWCCBBBBBBBB..', '.PPP...BBBBPPP.', 'PP.........PPPP'] },
      airback: { cx: 7, y: 0, g: ['....EE.........', '....EEEEE......', '.....EEEEE.....', '.HHHHHHBBBB....', 'HHHHHHBBBBBBB..', 'HHHHHHBBBBBBBTT', '.HHHHBBBBBBBBTT', '...BBBBBBBBBB..', '..PPP..BBBBPPP.', '.PP........PPPP'] },
      sleep: { cx: 6, y: 0, g: ['......BBBB...', '..EEEEEBBBB..', '.HHHiiiEEBBB.', 'HHHHHHBBBBBBB', 'eeHHeeBBBBBBT', 'WnWHHBBBBBBTT', '.WCPPPCBBPPP.'], breathe: '.....BBBBBB..' },
      peek: { cx: 3, y: 0, g: ['.E.E...', 'EiEi...', 'EiEi...', 'EEEE...', 'HHHHHH.', 'HHHHHHH', 'HeHHeHH', 'WnWHHHH', '.WPP.PP'] },   // 從被爐裡探出頭（2026-12-26）
      up: { cx: 4, y: 0, g: ['..E.E....', '..EiEi...', '..EiEi...', '..EEEE...', '.HHHHHH..', 'HHHHHHH..', 'HkHHkHH..', 'WnWHHHH..', '.WWHHHB..', '..CCCBB..', '.PPCCBB..', '.PPCCBBB.', '..CCCBBBT', '..CBBBBTT', '.PPPPPPP.'] },
    },
  };
  // 垂耳兔：耳朵改成從頭頂往兩邊垂下來
  const ear = (x, y, w, h) => { const o = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!((r === 0 || r === h - 1) && (c === 0 || c === w - 1) && w > 2)) o.push([x + c, y + r, 'E']); return o; };
  const top = (x, y, w) => [...Array(w)].map((_, c) => [x + c, y, 'H']);
  const LOP = { stand: { rm: 1, add: [...top(1, -8, 4), ...ear(-1, -7, 1, 5), ...ear(5, -7, 3, 7)] }, back: { rm: 1, add: [...top(3, -8, 4), ...ear(1, -7, 1, 5), ...ear(7, -7, 3, 7)] },
    air: { rm: 1, add: [...top(1, -7, 4), [-1, -6, 'E'], [-1, -5, 'E'], ...ear(5, -8, 6, 3)] }, airback: { rm: 1, add: [...top(1, -7, 4), [-1, -6, 'E'], ...ear(5, -8, 6, 3)] },
    peek: { rm: 1, add: [...top(1, -5, 4), ...ear(-1, -4, 1, 4), ...ear(5, -4, 3, 4)] },
    up: { rm: 1, add: [...top(1, -11, 4), ...ear(-1, -10, 1, 5), ...ear(5, -10, 3, 7)] }, sleep: { rm: 1, add: [[1, -5, 'H'], [2, -5, 'H'], [3, -5, 'H'], [4, -5, 'H'], [5, -5, 'H'], [6, -4, 'B'], [7, -4, 'B'], [4, -4, 'H'], [5, -4, 'H'], [3, -4, 'H'], ...ear(-1, -4, 1, 4), ...ear(5, -5, 3, 6)] } };

  // ---------- 十隻（花色）----------
  // at(ch, u, v)：那一塊（頭、耳朵、身體、尾巴）裡面左右 u、上下 v（0～1，朝左的時候）是什麼顏色；沒寫就用 c 裡的
  const blob = (u, v, cu, cv, ru, rv) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 <= 1;
  const OR = '#dc8a42', BK = '#4a4d55', WH = '#f4efe6';
  const KIND = {
    pc1: { sp: 'cat', n: '黑貓', note: '關燈以後，只剩兩顆眼睛', c: { B: '#4a4e58', W: '#5a5f6a', C: '#545863', P: '#4a4e58', k: '#f0cc5a', n: '#8a6a70', i: '#6a5a62', e: '#8f95a3' }, ink: '#30353a',
      say: ['（看你一眼，轉過去）', '晚上踩到我，是你的問題。', '喵。（意思是走開）'] },
    pc2: { sp: 'cat', n: '三花貓', note: '這個家的主人', c: { B: WH, W: WH, C: WH, P: WH, k: '#4a3a30', n: '#e08a90', i: '#f0b8b0', e: '#5a4438' }, ink: '#6a564a',
      at: (ch, u, v) => ch === 'E' ? (u < .5 ? OR : BK) : ch === 'H' ? (blob(u, v, .12, .05, .36, .62) ? OR : blob(u, v, .95, .1, .42, .75) ? BK : null) : ch === 'B' ? (blob(u, v, .26, .1, .2, .5) ? OR : blob(u, v, .72, .15, .24, .6) ? BK : null) : ch === 'T' ? (v < .4 ? BK : OR) : null,
      say: ['先別吵，我在生氣。', '氣什麼，你自己想。', '這張椅子是我的，你站著。'] },
    pc3: { sp: 'cat', n: '賓士貓', note: '天生穿西裝，沒有要去上班', c: { B: '#4a4e58', W: '#f3eee4', C: '#f3eee4', P: '#f3eee4', k: '#a8c86a', n: '#d8868e', i: '#8a6a70', e: '#9aa0ae' }, ink: '#30353a',
      at: (ch, u, v) => ch === 'H' && u > .28 && u < .5 && v > .15 ? '#f3eee4' : null,
      say: ['白手套不能碰水，碗你洗。', '你去上班，我送你到沙發邊。', '（舔手）等一下再說。'] },
    pc4: { sp: 'cat', n: '白貓', note: '看起來很乖，只是看起來', c: { B: '#f4f0e8', W: '#fbf8f2', C: '#fbf8f2', P: '#fbf8f2', k: '#5a94bc', n: '#e8929a', i: '#f2bcbc', e: '#8a7468' }, ink: '#7c6c62',
      say: ['你那條黑褲子，我坐過了。', '我掉毛，你掃地，很公平。', '（假裝沒聽到）'] },
    ps1: { sp: 'shiba', n: '赤柴', note: '散步走到一半會停下來，不走了', c: { B: '#cf7f3e', W: '#f7ecd9', C: '#f7ecd9', P: '#f7ecd9', k: '#3a2a22', n: '#3a3034', i: '#e8b08a', e: '#5e3a20', y: '#f0cfa0' }, ink: '#5a3a26',
      say: ['叫我幹嘛？沒有要過去。', '汪。（今天只叫這一聲）', '剛剛差一點就抓到尾巴了。'] },
    ps2: { sp: 'shiba', n: '黑柴', note: '眉毛很有意見', c: { B: '#4b4d55', W: '#f0e2ca', C: '#f0e2ca', P: '#cf9a62', k: '#2e2a2c', n: '#3a3438', i: '#b88a68', e: '#e0b888', y: '#dba468' }, ink: '#30353a', glint: 1, brow: 1,   // 眉毛往上一顆、眼睛有亮點，兩個才分得開
      say: ['我沒有在瞪你，那是眉毛。', '尾巴？我只是在檢查。', '你說你的，我有在聽。（沒有）'] },
    pm1: { sp: 'mutt', n: '黃狗', note: '你下樓拿個包裹，他以為你走了三年', c: { B: '#d2a25c', W: '#efd9ac', C: '#efd9ac', P: '#efd9ac', k: '#3a2a22', n: '#33292a', i: '#b87f52', e: '#5e4224', m: '#e58088' }, ink: '#5e4428', flop: 1, grin: 1, at: (ch, u, v) => ch === 'E' ? '#bd8743' : null,   // 半垂耳、張著嘴笑（黑嘴邊＋圓立耳像鬣狗）
      say: ['你回來了！你剛剛去哪裡！', '有人敲門！沒有。也可能有。', '（尾巴打到桌腳）不會痛。'] },
    pm2: { sp: 'mutt', n: '黑狗', note: '以前顧一整條街，現在顧你', c: { B: '#4a4d54', W: '#a8a49e', C: '#565a62', P: '#ece5d8', k: '#4a2f1c', s: '#b0a89e', n: '#33373c', i: '#6e5c60', e: '#9298a4', m: '#e58088' }, ink: '#30353a', glintUp: 1, at: (ch, u, v) => ch === 'H' || ch === 'E' ? '#5c6069' : null,   // 老狗：嘴邊白了；頭比身體亮一階，吃、睡才不會糊成一團
      say: ['這一帶我很熟。', '沙發太軟了，我還在習慣。', '（尾巴在搖）我沒有很高興。'] },
    pr1: { sp: 'rabbit', n: '白兔', note: '走路沒聲音，生氣會跺腳', c: { B: '#f5f1e9', W: '#fbf8f2', C: '#fbf8f2', P: '#fbf8f2', T: '#ffffff', k: '#b8403c', n: '#e8929a', i: '#eeb0b4', e: '#8a7468' }, ink: '#7c6c62',
      say: ['我站起來是在看路，不是要抱。', '電線不是我咬的。', '（鼻子動了三下）'] },
    pr2: { sp: 'rabbit', lop: 1, n: '垂耳兔', note: '耳朵垂著，比較聽不到工作', c: { B: '#cbc6c8', W: '#f2ede6', C: '#f2ede6', P: '#f2ede6', T: '#f2ede6', E: '#77707c', k: '#2e2a2c', n: '#d08a90', i: '#c8a0a4', e: '#4a464c' }, ink: '#4c4850', at: (ch, u, v) => ch === 'H' && (v > .55 || u > .36 && u < .6) ? '#f2ede6' : null,   // 白鼻樑、白嘴邊（整隻灰的像小象）
     
      say: ['有聽到，不想理。', '紙箱是我吃的，很好吃。', '剛剛有人叫我嗎？算了。'] },
  };
  const KEYS = Object.keys(KIND);
  const SLEEP_SAY = { cat: '（尾巴動了一下，繼續睡）', shiba: '（睜一隻眼，又閉上）', mutt: '（在作夢，腳在跑）', rabbit: '（耳朵動了一下）' };

  // ---------- 走路的腳 ----------
  // ph：在畫面上走了幾顆（0～7）；前半踩著（跟地板一起往後退）、後半抬起來往前跨；四隻腳輪流：近後 → 近前 → 遠後 → 遠前
  // 遠側兩隻（第二輪審稿：原本靠在一起像肚子下面掛一個袋子）：只跨一顆、不畫腳趾和白腳掌、整隻用身體色暗一階，旁邊也不描邊
  const STEP = [2, 1, 0, -1, -2, -1, 1, 2], LIFT = [0, 0, 0, 0, 1, 2, 2, 1], OFF = [2, 6, 0, 4];   // [近前, 遠前, 近後, 遠後]
  function legsOf(S, ph, back, put) {   // back：背面（往上走，前腳比較高）；正面前腳比較低
    [1, 3, 0, 2].forEach(k => { const far = k % 2 === 1, front = k < 2, q = ph == null ? null : (ph + OFF[k]) % 8, fwd0 = q == null ? 0 : STEP[q], fwd = far ? Math.sign(fwd0) * (Math.abs(fwd0) > 1 ? 1 : 0) : fwd0, up = q == null ? 0 : LIFT[q];
      const x0 = S.legs[k], tilt = (front ? 1 : -1) * (back ? -1 : 1), y1 = (tilt > 0 ? 1 : 0) - (far ? 1 : 0) + Math.round((back ? -fwd : fwd) / 2) * (tilt === 0 ? 0 : 1) - up, y0 = -S.leg;
      const n = y1 - y0; for (let j = 0; j <= n; j++) { const t = n ? j / n : 1, x = x0 - Math.round(fwd * t), foot = !far && j >= n - (S.leg > 3 ? 1 : 0); for (let u = 0; u < S.w; u++) put(x + u, y0 + j, foot ? 'P' : 'L', far); if (j === n && !far) put(x - 1, y0 + j, 'P'); } });
  }

  // ---------- 一張圖 ----------
  const cache = new Map();
  // act：walk（f 走了幾顆 0～7）、stand、sit、sitback、sleep（f 0／1 呼吸）、lick、stretch、eat、happy、up、hop、air、peek（貓窩、狗屋門口露一顆頭，f 1 閉眼）
  function pixels(key, o = {}) {
    const act = o.act || 'stand', f = o.f | 0, dir = o.dir | 0, id = key + act + f + dir; if (cache.has(id)) return cache.get(id);
    const K = KIND[key], S = ART[K.sp], back = dir > 1, flip = dir === 1 || dir === 2, cells = new Map();
    const put = (x, y, ch, far) => cells.set(x + ',' + y, { x, y, ch, far: !!far });
    const stamp = (A, dy = 0, name) => { const n = A.g.length, y0 = (A.y2 != null ? A.y2 : A.y) - n + 1; A.g.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') put(c, y0 + r + dy, ch); }));
      if (K.lop && LOP[name]) { const L = LOP[name]; if (L.rm) [...cells].forEach(([k2, c]) => { if ('Ei'.includes(c.ch)) cells.delete(k2); }); L.add.forEach(([x, y, ch]) => put(x, y + dy, ch)); } };
    const tail = (list, n) => list && list[n % list.length].forEach(([x, y], i, a) => { put(x, y, 'T'); if (i < a.length - 1) put(x + 1, y, 'T'); });
    let A, cx;
    if (K.sp === 'rabbit') {
      const nm = act === 'air' ? (back ? 'airback' : 'air') : act === 'up' || act.startsWith('butt') ? act : act === 'sleep' ? 'sleep' : back ? 'back' : act === 'peek' ? 'peek' : 'stand'; A = S[nm]; cx = A.cx; stamp(A, 0, nm);
      if (act === 'sleep' && f) breathe(A);
      if ((act === 'sit' || act === 'up') && f && !back) cells.forEach(c => { if (c.ch === 'n') { c.ch = 'W'; } });   // 鼻子動一下
      if (act === 'up' && f) { }
    } else if (act === 'walk' || act === 'stand' || (act === 'happy' && K.sp === 'shiba') || act === 'eat' || act.slice(0, 3) === 'lap' || act.slice(0, 6) === 'crouch') {   // crouch：跳之前蹲低（身體往下 1～2 顆，腳不動）
      A = act === 'eat' ? S.eat || S.stand : act.slice(0, 3) === 'lap' ? S[act] : back ? S.back : S.stand; cx = A.cx;
      if (act !== 'eat' && K.sp === 'mutt') tail(S.tails, act === 'walk' ? (f >> 2) * 1 : f);
      const bob = act === 'walk' && (f % 4 === 1 || f % 4 === 2) ? -1 : act === 'crouch0' ? 1 : act === 'crouch1' ? 2 : 0;   // 走路身體一上一下一顆
      legsOf(S, act === 'walk' ? f : null, back, A.off ? (x, y, ch, far) => put(x + A.off, y, ch, far) : put);
      if (act === 'eat') { stamp({ g: A.g, y: 0, y2: A.y2 }, 0); if (K.sp === 'mutt') tail(S.tails.map(t => t.map(([x, y]) => [x, y + 1])), f); if (f % 2) cells.forEach((c, k2) => { if (c.ch === 'n') c.ch = 'W'; }); }
      else stamp(A, bob);
      if (act === 'happy') { if (f % 2) { const ts = [...cells.values()].filter(q => q.ch === 'T' || q.ch === 'W' && q.x > 9 && q.y < -9); ts.forEach(q => cells.delete(q.x + ',' + q.y)); ts.forEach(q => put(q.x + 1, q.y, q.ch)); }   // 捲尾巴左右搖一顆
        const c = [...cells.values()].find(q => q.ch === 'n'); if (c && f % 2) put(c.x + 1, c.y + 2, 'm'); }
    } else if (act === 'happy') { A = S.sit; cx = A.cx; tail(S.sitTails, f); stamp(A); }
    else { const nm = { sitback: S.sitback ? 'sitback' : 'sit', lick: 'sit' }[act] || act; A = S[nm] || S.sit; cx = A.cx;
      if (nm === 'sit' && K.sp === 'mutt') tail(S.sitTails, act === 'sit' ? 1 : f);
      stamp(A); if ((act === 'sleep' || act === 'wig') && f) breathe(A);
      if (act === 'lick') { cells.forEach(c => { if (c.ch === 'k') c.ch = 'e'; }); const d = f % 2;   // 舔手：一隻前腳照樣撐著，另一隻舉到嘴邊；第二張頭往下點一顆、伸舌頭（第一版舉太高，像仰頭嚎叫）
        if (d) { const hs = [...cells.values()].filter(c => c.y <= -9); hs.forEach(c => cells.delete(c.x + ',' + c.y)); hs.forEach(c => put(c.x, c.y + 1, c.ch)); }
        [[-1, -8], [0, -8], [-1, -7], [0, -7], [0, -6], [1, -6], [1, -5], [2, -5]].forEach(([x, y]) => put(x, y, 'Q')); if (d) { put(0, -9, 'm'); put(0, -8, 'm'); } }
      if (act === 'peek' && K.sp === 'cat' && f) cells.forEach(c => { if (c.ch === 'k') c.ch = 'e'; });
      if (act === 'peek' && K.sp !== 'cat' && !f) cells.forEach(c => { if (c.ch === 'e') c.ch = 'k'; });
      if (act === 'sit' && f) cells.forEach(c => { if (c.ch === 'k') c.ch = 'e'; }); }   // 坐著偶爾眨眼
    function breathe(B2) { const y = B2.y - B2.g.length; [...B2.breathe].forEach((ch, c) => { if (ch !== '.' && !cells.has(c + ',' + (y + 1))) put(c, y + 1, ch); }); const t = B2.g[0]; [...t].forEach((ch, c) => { if (ch !== '.') put(c, y, ch); }); }
    if (K.flop) { const es = [...cells.values()].filter(c => c.ch === 'E'); if (es.length) { const y0 = Math.min(...es.map(c => c.y)), up = es.filter(c => c.y === y0); up.forEach(c => cells.delete(c.x + ',' + c.y)); const row = es.filter(c => c.y === y0 + 1).map(c => c.x), a = Math.min(...row), b = Math.max(...row); if (act !== 'peek') [[a - 1, y0 + 1], [a - 1, y0 + 2], [b + 1, y0 + 1], [b + 1, y0 + 2], ...(back ? [[a - 1, y0 + 3], [b + 1, y0 + 3]] : [])].forEach(([x, y]) => { if (!cells.has(x + ',' + y)) put(x, y, 'E'); }); } }   // 半垂耳：尖端拿掉、往外折下來
    if (K.grin && !back && (act === 'walk' || act === 'stand')) { const c = [...cells.values()].find(q => q.ch === 'n'); if (c) { put(c.x + 2, c.y + 3, 'm'); put(c.x + 3, c.y + 3, 'm'); } }
    if (K.brow && act !== 'sleep') { const ys = [...cells.values()].filter(c => c.ch === 'y'); ys.forEach(c => { c.ch = 'H'; }); ys.forEach(c => put(c.x, c.y - 1, 'y')); }
    if (K.glint && !back) [...cells.values()].filter(c => c.ch === 'k').forEach(c => put(c.x - 1, c.y, 's'));
    if (K.glintUp && !back) [...cells.values()].filter(c => c.ch === 'k').forEach(c => put(c.x, c.y - 1, 's'));   // 黑狗：深咖啡眼睛、上面一顆暖灰亮點（白點像翻白眼、橘色像狼，2026-12-23 審稿定案）
    // 上色
    const box = {}; cells.forEach(c => { const g = 'HWkenys'.includes(c.ch) ? 'H' : c.ch; c.g = g; const b = box[g] || (box[g] = [99, 99, -99, -99]); b[0] = Math.min(b[0], c.x); b[1] = Math.min(b[1], c.y); b[2] = Math.max(b[2], c.x); b[3] = Math.max(b[3], c.y); });
    const uv = c => { const b = box[c.g]; return [(c.x - b[0]) / Math.max(1, b[2] - b[0]), (c.y - b[1]) / Math.max(1, b[3] - b[1])]; }, has = (x, y) => cells.has(x + ',' + y), out = [], fx = x => flip ? cx - x : x - cx;
    const at0 = (x, y) => (cells.get(x + ',' + y) || {}).g, neck = c => at0(c.x - 1, c.y) === 'H' || at0(c.x, c.y - 1) === 'H' || at0(c.x - 1, c.y) === 'E' || at0(c.x, c.y - 1) === 'E';   // 頭後面、下巴下面暗一階，頭和身體才分得開
    const faceless = back || act === 'sitback', white = hex(K.c.B).reduce((a, b) => a + b) > 690, dark = hex(K.c.B)[0] < 90;   // 黑的：背上那排亮邊加亮，晚上才看得到
    cells.forEach(c => { let ch = c.ch; const P = K.c; let col = K.at && !(faceless && ch === 'H' && K.lop) && !(faceless && key === 'pc3') ? K.at(ch, ...uv(c)) : null;
      if (!col) col = ch === 'L' ? (K.sp === 'shiba' && c.y > -3 && !c.far ? P.P : P.B) : ch === 's' ? P.s || '#f6eedf' : ch === 'y' ? (P.y && !back ? P.y : P.B) : ch === 'Q' ? sh(P.P, white || hex(P.P)[0] > 200 ? -.17 : .3) : P[ch] || P.B;
      if (back && ('ken'.includes(ch) || act === 'leap' && ch === 'W')) col = K.at && act === 'leap' ? K.at('H', ...uv(c)) || P.B : P.B;
      if (act === 'peek' && key === 'pc1' && ch === 'E' && !has(c.x + (flip ? 1 : -1), c.y) && !has(c.x, c.y - 1)) col = '#a4aab8';   // 窩裡的黑貓：耳朵外緣亮一顆
      else if (!'kenmiys'.includes(ch)) { const L = !has(c.x + (flip ? 1 : -1), c.y), U = !has(c.x, c.y - 1), Rr = !has(c.x + (flip ? -1 : 1), c.y), D = !has(c.x, c.y + 1);   // 光從左上來（左右翻的時候也一樣）
        if (c.far) col = sh(col, white ? -.2 : -.22); else if (ch === 'L' || ch === 'P') { if (Rr) col = sh(col, -.12); }
        else if (Rr || D) col = sh(col, -.16); else if ('BC'.includes(ch) && neck(c)) col = sh(col, white ? -.13 : -.2); else if (U || L) col = sh(col, white ? 0 : U && dark && hex(col)[0] < 100 ? .36 : .2); else if (!has(c.x, c.y - 2) && !white) col = sh(col, .09); }
      out.push([fx(c.x), c.y, floorDark(col), key === 'pc1' && ch === 'k' && !back ? 1 : 0]); });   // 最後一欄 1：晚上不跟著變暗（黑貓的眼睛）
    // 頭和身體同一塊顏色的時候，中間補一條暗線才分得出頭（走、站、坐）
    const ink = floorDark(K.ink), seen = new Set(); cells.forEach(c => c.far ? 0 : [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const x = c.x + u, y = c.y + v, k2 = x + ',' + y; if (!cells.has(k2) && !seen.has(k2)) { seen.add(k2); out.unshift([fx(x), y, ink, 0]); } }));
    cache.set(id, out); return out;
  }

  // ---------- 走動 ----------
  // 整間能走的格子都可以去（XiaodaoStaff.walkGrid 同一套：不踩家具、不停在門口）；group 是雇員那張「誰站在哪一格」的表，寵物也登記進去，彼此不疊
  // 走到定點以後做一件事：站、坐、睡、招牌動作（貓舔手／伸懶腰、柴犬追尾巴、米克斯搖尾巴、兔子站起來看）；晚上比較常睡
  // 家具上的位子（spotsFor）：貓跳台中間平台、貓窩；狗屋裡、碗旁邊。沒有這些家具就在地上做別的，不會怎樣
  const SPEED = { cat: 1, shiba: 1.15, mutt: 1.3, rabbit: 1 }, ck = (x, y) => x + ',' + y;
  const U = () => root.XiaodaoPetuse, gear = w => !!w.spot && w.spot.kind === 'gear' && !!U();   // 寵物用品（xiaodao-petuse.js，2026-12-26）：這一間沒有擺就完全不會走到
  const mine = (w, kk) => { const o = w.group.get(kk); return !o || o === w; };
  const rnd = w => { w.n++; return hash(Math.floor(w.seed * 9973) + w.n * 13, w.n * 7 + 3); };
  // t：家具；tf：家具座標 → 房間座標；free：那一格能不能走。entry：從哪一格上去／進去（都在看得到的那兩側，貓狗才不會從家具後面穿出來）
  const PLAT_V = [1.32, 1.32, .58, 1.32];   // 平台上那隻的位子，照家具的方向（避開最上面的店貓，才不會被擋住）；xiaodao-iso.js 的 frontOf() 也用這個
  function spotsFor(t, tf, free) {
    const cell = (u, v) => { const [a, b] = tf(u, v); return [Math.floor(a), Math.floor(b)]; }, out = [], rot = (t.rot | 0) & 3, P = (u, v) => tf(u, v), front = rot === 0 || rot === 3;   // rot 0 門朝左前、3 朝右前；1、2 看不到門
    const faceDir = rot === 0 ? 0 : 1;
    // 門洞（狗屋、貓窩）：穿過牆的那一瞬間，牆裡面的部分只有從洞口才看得到（xiaodao-iso.js 的 petPaint 用）。axis：往哪個方向進去；plane：牆在哪；hole：洞的左右、上下
    const door = (v, hole) => ({ axis: rot === 0 ? 'j' : 'i', plane: rot === 0 ? P(1, v)[1] : P(1, v)[0], hole: hole.map(([u0, u1, z0, z1]) => { const a = rot === 0 ? P(u0, v)[0] : P(u0, v)[1], b = rot === 0 ? P(u1, v)[0] : P(u1, v)[1]; return [Math.min(a, b), Math.max(a, b), z0, z1]; }) });
    if (t.key === 'pet1') {
      const [x0, y0] = t.at, ent = [[x0 + 2, y0], [x0 + 2, y0 + 1], [x0, y0 + 2], [x0 + 1, y0 + 2]].filter(([a, b]) => free(a, b)), c = P(1.49, PLAT_V[rot]);
      if (ent.length) out.push({ id: t.id + ':plat', lock: t.id + ':plat', fid: t.id, kind: 'plat', for: 'cat', i: c[0], j: c[1], z: 21.6, ent });
      if (front) { const e = cell(.6, 2.4), d = P(.6, 1.86), o = P(.6, 2.4), q = P(.6, 1.2); if (free(e[0], e[1])) out.push({ id: t.id + ':den', lock: t.id + ':den', fid: t.id, kind: 'den', for: 'cat', i: d[0], j: d[1], z: 1.6, oi: o[0], oj: o[1], qi: q[0], qj: q[1], door: door(1.86, [[.36, .84, 1.6, 8.4]]), ent: [e], dir: faceDir }); } }
    if (t.key === 'pet2' && front) {
      const es = [cell(.6, 2.4), cell(1.4, 2.4)].filter(([a, b]) => free(a, b)), d = P(1, 1.52), o = P(1, 2.5), q = P(1, .72); if (es.length) out.push({ id: t.id + ':house', lock: t.id + ':door', fid: t.id, kind: 'house', for: 'dog', i: d[0], j: d[1], z: 0, oi: o[0], oj: o[1], qi: q[0], qj: q[1], door: door(1.5, [[.7, 1.3, 0, 7.6], [.76, 1.24, 7.6, 8.6], [.84, 1.16, 8.6, 9.4]]), ent: es, dir: faceDir }); }
    return out;
  }
  // 碗：站在看得到臉的那一側（碗在牠的左前或右前），那一格要能走
  function bowlSpot(t, tf, free) {
    if (t.key !== 'pet2') return []; const rot = (t.rot | 0) & 3, [u, v] = rot === 1 ? [1.93, .45] : rot === 2 ? [.07, .45] : [1.45, 1.8], [bi, bj] = tf(u, v), R = .72;
    const c = [[bi - R, bj, 1], [bi, bj - R, 0]].map(([i, j, dir]) => ({ i, j, dir })).filter(q => { const inside = q.i > t.at[0] && q.i < t.at[0] + 2 && q.j > t.at[1] && q.j < t.at[1] + 2; return inside || free(Math.floor(q.i), Math.floor(q.j)); });
    if (!c.length) return []; const near = [[0, 2], [1, 2], [2, 0], [2, 1], [-1, 0], [-1, 1], [0, -1], [1, -1]].map(([a, b]) => [t.at[0] + a, t.at[1] + b]).filter(([a, b]) => free(a, b)), q = c.find(p => (rot === 0 && p.dir === 1) || (rot === 3 && p.dir === 0)) || null; if (!q) return [];   // 門口那片是空的，站得下；從旁邊看不到門的方向就不吃
    const ent = near.sort((a, b) => Math.hypot(a[0] + .5 - q.i, a[1] + .5 - q.j) - Math.hypot(b[0] + .5 - q.i, b[1] + .5 - q.j)).slice(0, 1); return ent.length ? [{ id: t.id + ':bowl', lock: t.id + ':door', fid: t.id, kind: 'bowl', for: 'dog', i: q.i, j: q.j, z: 0, ent, dir: q.dir, rim: rot === 0 ? ['j', t.at[1] + 2] : ['i', t.at[0] + 2] }] : [];
  }
  const sp4 = w => w.sp === 'cat' ? 'cat' : w.sp === 'rabbit' ? 'rabbit' : 'dog';
  // 住在這間的寵物，起點那一格：沒給 at 就自己挑（2026-12-23 接進遊戲：存檔只記住哪一間）。每隻對每一格算一個固定的號碼，挑最大的——同一間、同一隻每次都一樣，家具搬動也只有被佔掉的那隻換位子
  // 先挑連在一起最大的那塊空地、前面沒有家具擋住、不貼著別隻的；不靠前面矮牆、不在門口；真的沒有才放寬，整間都滿了回 null
  function home(p, grid, group, R) {
    const all = [], comp = new Map(), size = []; for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) if (grid.free(x, y)) all.push([x, y]);
    all.forEach(([x, y]) => { if (comp.has(ck(x, y))) return; const n = size.length, q = [[x, y]]; comp.set(ck(x, y), n); for (let k = 0; k < q.length; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = q[k][0] + dx, b = q[k][1] + dy; if (!comp.has(ck(a, b)) && grid.free(a, b)) { comp.set(ck(a, b), n); q.push([a, b]); } }); size.push(q.length); });
    const big = size.indexOf(Math.max(...size)), cs = all.filter(([x, y]) => !group.get(ck(x, y))), rim = ([x, y]) => x >= R.w - 1 || y >= R.h - 1, open = ([x, y]) => grid.free(x + 1, y) && grid.free(x, y + 1) && grid.free(x + 1, y + 1);
    const lone = ([x, y]) => { for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (group.get(ck(x + u, y + v))) return false; return true; }, main = c => comp.get(ck(...c)) === big;
    const id = [...String(p.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, KEYS.indexOf(p.key) + 7), no = ([x, y]) => hash(x * 37 + id, y * 53 + id * 3);
    const L = [c => !rim(c) && main(c) && open(c) && lone(c), c => !rim(c) && main(c) && open(c), c => !rim(c) && main(c) && lone(c), c => !rim(c) && main(c), c => !rim(c), () => true].map(ok => cs.filter(ok)).find(l => l.length);
    return L ? L.reduce((a, b) => no(b) > no(a) ? b : a) : null;
  }
  const roomOf = p => p.room || String(p.in || '').replace(/^room:/, '');
  // 回 null：整間沒有空地，先不出現
  function walker(p, grid, opt = {}) {
    const K = KIND[p.key], group = opt.group || new Map(), R = opt.room || { w: 8, h: 8 }, given = p.at && p.at.length === 2 ? p.at : null, sp4K = sp4({ sp: K.sp }), mat = new Set((R.mat || []).map(([x, y]) => ck(x, y)));
    // 重畫房間（放大縮小、斜看切平面圖）時接著上一次的位置和動作：人還在同一間、家具沒有搬到牠身上才接
    const o0 = opt.keep && opt.keep.get(p.id), o = o0 && o0.pet && o0.key === p.key && (o0.room && o0.room.id) === R.id && (!given || !o0.given || ck(...given) === ck(...o0.given)) ? o0 : null, mineK = kk => { const q = group.get(kk); return !q || q.i != null && ck(Math.floor(q.i), Math.floor(q.j)) !== kk; };   // 只有真的站在那格的才算佔走（別隻只是踩到邊，不算）
    let sp = null, from = null;
    if (o) { const oc = [Math.floor(o.i), Math.floor(o.j)], okC = c => c && mineK(ck(...c)) && (grid.free(...c) || o.greet && mat.has(ck(...c)));
      if (o.spot) { const q = (opt.spots || []).concat(opt.naps || []).find(e => e.id === o.spot.id && Math.abs(e.i - o.spot.i) + Math.abs(e.j - o.spot.j) < .01 && !group.get(e.lock)); from = q && [o.spot.out].concat(q.ent).find(c => c && grid.free(...c)) || null; if (from) sp = Object.assign({}, q, { out: from }); }
      else if (okC(oc)) from = oc; }
    const kept = !!from; if (!from) from = given || home(p, grid, group, R); if (!from) return null;
    const [ax, ay] = from, seen = new Set([ck(ax, ay)]), q = [[ax, ay]], cells = [];
    while (q.length && seen.size < 500) { const [x0, y0] = q.shift(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x1 = x0 + dx, y1 = y0 + dy, kk = ck(x1, y1); if (seen.has(kk) || !grid.free(x1, y1)) return; seen.add(kk); q.push([x1, y1]); cells.push([x1, y1]); }); }
    if (grid.free(ax, ay)) cells.unshift([ax, ay]);
    const [hx, hy] = given || from, sd = o ? o.seed : hash(hx * 31 + KEYS.indexOf(p.key) * 57 + 5, hy * 17 + String(p.id).length * 3 + (parseInt(String(p.id).replace(/\D/g, ''), 10) || 0));
    const w = { pet: true, t: { id: p.id, key: p.key, at: [hx, hy] }, given, nm: p.nm, key: p.key, sp: K.sp, cells, ok: kk => seen.has(kk) || w.greet === 'run' && mat.has(kk), i: ax + .5, j: ay + .5, z: 0, dir: sd < .5 ? 0 : 1, path: [], act: 'sit', actT: 1 + sd * 3, ph: sd * 5, hop: 0, seed: sd, n: 0, say: -1, sayT: 0, block: 0, spot: null, goal: null, move: null,
      night: !!opt.night, group, claims: [], room: opt.room || null, greet: '', bubble: '', spots: (opt.spots || []).filter(e => e.for === sp4K && e.ent.some(([x, y]) => seen.has(ck(x, y)))) };
    if (kept) { ['i', 'j', 'z', 'dir', 'act', 'actT', 'ph', 'hop', 'n', 'say', 'sayT'].forEach(k => { w[k] = o[k]; });
      if (sp) { const i0 = w.spots.findIndex(e => e.id === sp.id); if (i0 >= 0) w.spots[i0] = sp; w.spot = sp; group.set(sp.lock, w); if (o.move) w.move = { legs: o.move.legs, k: o.move.k, t: o.move.t, from: o.move.from.slice(), out: o.move.out }; }   // 跳到一半、鑽到一半：接著跳完
      else if (o.greet !== 'run' && o.path.length && o.path.every(([x, y]) => seen.has(ck(Math.floor(x), Math.floor(y))))) { const g2 = o.goal && w.spots.find(e => e.id === o.goal.id) || null; if (g2 || !o.goal) { w.path = o.path.map(e => e.slice()); w.goal = g2; } } }
    if (opt.vis) w.vis = opt.vis; if (o && U()) U().keep(w, o);
    if (edge(w, Math.floor(w.i), Math.floor(w.j)) && w.act === 'sit' && !w.greet) w.act = 'stand';
    if (kept) { w.claims = o.claims.slice(); w.claims.forEach(kk => group.set(kk, w)); }   // 原本登記的格子還是牠的：先建好的人可能已經把那格當成下一步，會走到牠身上
    claim(w); if (o0 && o0.pet && o0.greet) { if (kept || o0.greet === 'run') { w.greet = o0.greet; w.bubble = o0.bubble; w.said = o0.said; w.plan = o0.greet === 'run' ? 1 : 0; } } else if (!o0 && opt.greet && GREET[p.key]) { w.greet = 'run'; w.plan = 1; }   // 重畫的時候（keep 裡有牠）不會再跑一次；跑到一半就接著跑
    if (root.XiaodaoMood) root.XiaodaoMood.join(w, opt.life, kept ? o : null, opt.naps);
    return w;
  }
  // 一間房間的寵物一起建（斜看、平面圖、存圖共用）：list 是 opt.pets（可以放好幾間的，用 room 或 in 分），placed 是這間擺著的家具；接著上一次的先站好，新的再挑空位；沒空地的不出現
  function crew(list, s, r, fi, grid, opt = {}) {
    const placed = (opt.placed || X.placedIn(s, r.id)).filter(t => X.FURN[t.key]), busy = new Set(), front = fi === 0 && r.id === 'main';
    placed.forEach(t => { const f = X.FURN[t.key]; if (!f.staff && f.kind !== 'pic' && X.layerOf(t.key) !== 'rug' && X.layerOf(t.key) !== 'ceil') X.cellsOf(t.key, t.rot).forEach(([cx, cy]) => busy.add((t.at[0] + cx) + ',' + (t.at[1] + cy))); });
    const spots = placed.flatMap(t => { if (t.key !== 'pet1' && t.key !== 'pet2') return []; const f = X.FURN[t.key], [x0, y0] = t.at, tf = [(u, v) => [x0 + u, y0 + v], (u, v) => [x0 + (f.h - v), y0 + u], (u, v) => [x0 + (f.w - u), y0 + (f.h - v)], (u, v) => [x0 + v, y0 + (f.w - u)]][t.rot & 3]; return spotsFor(t, tf, grid.free).concat(bowlSpot(t, tf, grid.free)); }).concat(U() ? U().spots(placed, r, grid, opt) : []);
    const room = { id: r.id, w: r.w, h: r.h, door: front ? [r.w / 2, r.h - .5] : null, mat: [...grid.door].map(k => k.split(',').map(Number)).filter(([cx, cy]) => front && cy === r.h - 1 && Math.abs(cx + .5 - r.w / 2) <= 1 && !busy.has(cx + ',' + cy)) };   // mat：大門裡面那幾格（平常不停人，只有迎門的時候站）
    const mineL = (list || []).map(p => p.key === 'pet' ? Object.assign({}, p, { key: p.k }) : p).filter(p => KIND[p.key] && (!roomOf(p) || roomOf(p) === r.id)), out = new Map(), naps = root.XiaodaoMood && (opt.life || opt.keep && [...opt.keep.values()].some(q => q.pet && q.spot && q.spot.nap)) ? root.XiaodaoMood.naps(placed, grid.free) : [], o = Object.assign({}, opt, { spots, naps, room, group: opt.group || new Map() }), old = p => opt.keep && opt.keep.get(p.id);
    mineL.filter(old).concat(mineL.filter(p => !old(p) && p.at), mineL.filter(p => !old(p) && !p.at)).forEach(p => out.set(p, walker(p, grid, o)));
    return mineL.map(p => out.get(p)).filter(Boolean);
  }
  // 靜止的一張（存圖、petsStill）：同一套位置，姿勢只有坐、睡，或待在平台、窩裡；keep 有給就停在現在的位置。雇員這時候站在自己擺的那一格，先佔起來
  function stillCrew(list, s, r, fi, opt = {}) {
    const grid = root.XiaodaoStaff.walkGrid(s, r, fi), group = new Map(), placed = opt.placed || X.placedIn(s, r.id); placed.forEach(t => { if (X.FURN[t.key] && X.FURN[t.key].staff) group.set(ck(t.at[0], t.at[1]), t); });
    return crew(list, s, r, fi, grid, { night: opt.night, group, keep: opt.keep, placed }).map(w => { const was = opt.keep && opt.keep.get(w.t.id);
      if (w.move) { const m = w.move; w.move = null; m.out ? gone(w) : arrive(w); }
      const e = edge(w, Math.floor(w.i), Math.floor(w.j)), zz = w.act === 'sleep' || !was && hash(Math.floor(w.seed * 977), 5) < (w.night ? .7 : .4);
      if (gear(w) && U().still(w)) { /* 在寵物用品上：坐著或睡著 */ } else if (w.act !== 'peek' && w.act !== 'eat') w.act = e && !w.spot ? 'stand' : zz ? 'sleep' : 'sit'; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0;
      w.path = []; w.goal = null; w.greet = w.bubble = ''; w.sayT = 0; w.hop = 0; w.ph = 1; return w; });
  }
  // 黃狗迎門：一打開房間就跑到大門口搖尾巴（只有牠會）。頁面第一次畫房間時給 greet: true；w.bubble 有字的時候在頭上冒話框
  const GREET = { pm1: '你回來了！你剛剛去哪裡！' }, RUN = 2.6;
  function run(w) {
    const R = w.room || { w: 8, h: 8 }, [gx, gy] = R.door || [R.w * .62, R.h * .62], far = ([x, y]) => Math.hypot(x + .5 - gx, y + .5 - gy), mat = (R.mat || []).filter(([x, y]) => mine(w, ck(x, y)));
    const cs = mat.concat(w.cells.filter(([x, y]) => !edge(w, x, y) && mine(w, ck(x, y)))).sort((a, b) => far(a) - far(b));   // 先挑大門踏墊裡面那幾格；被家具擋住就挑最近的空位；沒有大門的房間跑到前面靠中間
    w.greet = 'run'; w.path = []; w.act = 'stand'; w.actT = 0; for (const [x, y] of cs.slice(0, 12)) { if (Math.floor(w.i) === x && Math.floor(w.j) === y) break; w.path = dash(w, x, y); if (w.path.length) break; }
    const e = w.path[w.path.length - 1]; if (e && mat.length > 1 && mat.some(([x, y]) => ck(x, y) === ck(Math.floor(e[0]), Math.floor(e[1])))) { const xs = mat.map(m => m[0]).sort((a, b) => a - b); if (xs[0] < gx && xs[xs.length - 1] + 1 > gx) w.path.push([gx, e[1]]); }   // 兩格都空著：坐在門的正中間
    if (!w.path.length) hello(w); claim(w);
  }
  function hello(w) { w.greet = 'hi'; w.bubble = GREET[w.key]; w.path = []; set(w, 'happy', 3.6); if (w.room && w.room.door) w.dir = 0; }
  function claim(w) {
    w.claims.forEach(kk => { if (w.group.get(kk) === w) w.group.delete(kk); }); w.claims = []; if (w.spot) { const e = w.spot.out; if (w.spot.hold) { w.claims = w.spot.hold.map(c => ck(...c)).filter(kk => mine(w, kk)); w.claims.forEach(kk => w.group.set(kk, w)); if (e && w.move && mine(w, ck(...e))) { w.group.set(ck(...e), w); w.claims.push(ck(...e)); } return; } if (e) { const kk = ck(e[0], e[1]); if (w.move && mine(w, kk)) { w.group.set(kk, w); w.claims = [kk]; } } return; }
    const cs = new Set(); [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].forEach(([dx, dy]) => cs.add(ck(Math.floor(w.i + dx), Math.floor(w.j + dy)))); if (w.path.length) cs.add(ck(Math.floor(w.path[0][0]), Math.floor(w.path[0][1])));
    w.claims = [...cs].filter(kk => mine(w, kk)); w.claims.forEach(kk => w.group.set(kk, w));
  }
  function pathTo(w, gx, gy) {
    const sx = Math.floor(w.i), sy = Math.floor(w.j), prev = new Map([[ck(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) { const [x0, y0] = q.shift(); if (x0 === gx && y0 === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x1 = x0 + dx, y1 = y0 + dy, kk = ck(x1, y1); if (prev.has(kk) || !w.ok(kk) || !mine(w, kk)) return; prev.set(kk, [x0, y0]); q.push([x1, y1]); }); }
    if (!prev.has(ck(gx, gy))) return []; const out = []; let cur = [gx, gy]; while (cur && !(cur[0] === sx && cur[1] === sy)) { out.unshift([cur[0] + .5, cur[1] + .5]); cur = prev.get(ck(cur[0], cur[1])); } return out;
  }
  // 迎門的路：一樣是最短的，但是轉彎最少、左右那段留到最靠近門的地方才走（一路往門口衝，不會中間拐一下再拐回來）
  function dash(w, gx, gy) {
    const D = [[0, 1], [1, 0], [-1, 0], [0, -1]], sx = Math.floor(w.i), sy = Math.floor(w.j), H = (w.room || { h: 20 }).h, best = new Map(), open = [{ x: sx, y: sy, d: -1, c: 0, p: null }];
    while (open.length) { let m = 0; for (let k = 1; k < open.length; k++) if (open[k].c < open[m].c) m = k; const n = open.splice(m, 1)[0];
      if (n.x === gx && n.y === gy) { const out = []; for (let q = n; q.p; q = q.p) out.unshift([q.x + .5, q.y + .5]); return out; }
      D.forEach(([dx, dy], d) => { const x = n.x + dx, y = n.y + dy, kk = ck(x, y); if (!w.ok(kk) || !mine(w, kk)) return; const c = n.c + 1 + (n.d >= 0 && n.d !== d ? .1 : 0) + (dx ? .002 * (H - y) : 0), id = kk + '|' + d; if (best.has(id) && best.get(id) <= c + 1e-9) return; best.set(id, c); open.push({ x, y, d, c, p: n }); }); }
    return [];
  }
  const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 0 : 2);
  const set = (w, act, T) => { w.act = act; w.actT = T; w.ph = 0; if (act !== 'stand' && act !== 'spin' && w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; };   // 坐、睡、招牌動作都轉回看得到臉的那面
  // 上去、進去、下來：一段一段的（mv.to 一個點；jump 有弧線）
  function glide(w, legs, out) { w.move = { legs, k: 0, t: 0, from: [w.i, w.j, w.z], out: !!out }; aim(w, w.move); }
  function aim(w, m) {   // 臉朝這一段要去的方向；只挪一點點的那種（對準門洞）直接看下一段，才不會先轉過頭
    const at = k => k ? m.legs[k - 1].to : m.from, v = k => [m.legs[k].to[0] - (k === m.k ? m.from : at(k))[0], m.legs[k].to[1] - (k === m.k ? m.from : at(k))[1]]; let [dx, dy] = v(m.k); if (Math.hypot(dx, dy) < .3 && m.k + 1 < m.legs.length) [dx, dy] = v(m.k + 1); if (Math.hypot(dx, dy) > .05) w.dir = dirOf(dx, dy); }
  // 前面兩排靠矮牆，睡著、坐著臉會被牆切掉：只路過，不停下來做事
  const edge = (w, x, y) => !!w.room && (x >= w.room.w - 1 || y >= w.room.h - 1);
  function rest(w) {   // 到了：挑一件事做
    if (w.day && root.XiaodaoCatday.here(w)) return;
    if (U() && U().here(w)) return;
    if (w.md && root.XiaodaoMood.here(w)) return;   // 貓會理人（xiaodao-mood.js，2026-12-25）：有給 life 才有 w.md
    if (edge(w, Math.floor(w.i), Math.floor(w.j))) return set(w, 'stand', .4 + rnd(w) * .5);
    const r = rnd(w), nt = w.night;
    if (r < (nt ? .55 : .24)) return set(w, 'sleep', (nt ? 16 : 9) + rnd(w) * 10);
    if (r < (nt ? .75 : .6)) { if (w.sp === 'cat') return rnd(w) < .6 ? set(w, 'lick', 3 + rnd(w) * 2) : set(w, 'stretch', 1.6); if (w.sp === 'shiba') return set(w, 'spin', 1.8 + Math.floor(rnd(w) * 2) * .6); if (w.sp === 'mutt') return set(w, 'happy', 2.4 + rnd(w) * 2); return set(w, 'up', 2.2 + rnd(w) * 2); }
    if (r < .85) return set(w, 'sit', 2.5 + rnd(w) * 4); set(w, 'stand', .8 + rnd(w) * 1.6);
  }
  function enter(w) {   // 站在入口那格了：跳上平台、鑽進窩裡、走到碗旁邊
    const s = w.goal; w.goal = null; if (w.group.get(s.lock) && w.group.get(s.lock) !== w) return rest(w); w.group.set(s.lock, w); w.spot = s; s.out = [Math.floor(w.i), Math.floor(w.j)]; if (gear(w)) return U().enter(w);
    if (s.kind === 'plat') return glide(w, [{ to: [s.i, s.j, s.z], jump: 9, T: .55 }]);
    if (s.kind === 'bowl') return glide(w, [{ to: [s.i, s.j, 0] }]);
    glide(w, [{ to: [s.oi, s.oj, 0] }, { to: [s.qi, s.qj, s.z], door: 1 }]);   // 整隻走進洞裡，再從裡面把頭伸出來（arrive）
  }
  function arrive(w) { const s = w.spot; w.i = s.i; w.j = s.j; w.z = s.z; if (gear(w)) return U().arrive(w);
    if (s.kind === 'plat') return rnd(w) < (w.night ? .75 : .5) ? set(w, 'sleep', 14 + rnd(w) * 12) : set(w, 'sit', 6 + rnd(w) * 6);
    w.dir = s.dir; if (s.kind === 'bowl') return set(w, 'eat', 4 + rnd(w) * 3); w.act = 'peek'; w.ph = 0; w.actT = 12 + rnd(w) * 12; }
  function gone(w) { const s = w.spot, [x, y] = s.out; w.group.delete(s.lock); w.spot = null; s.out = null; w.i = x + .5; w.j = y + .5; w.z = 0; claim(w); set(w, 'stand', .4 + rnd(w)); if (s.kind === 'gear' && U()) U().gone(w, s); }
  function leave(w) { if (gear(w)) return U().leave(w); const s = w.spot, [x, y] = s.out; if (!mine(w, ck(x, y))) { w.actT = 1; return; }
    if (w.act === 'peek') { w.act = 'duck'; w.ph = 0; w.actT = .3; return; }   // 先把頭縮回去，再走出來
    if (s.door) { w.i = s.qi; w.j = s.qj; }
    glide(w, s.kind === 'plat' ? [{ to: [x + .5, y + .5, 0], jump: 5, T: .5 }] : s.kind === 'bowl' ? [{ to: [x + .5, y + .5, 0] }] : [{ to: [s.oi, s.oj, 0], door: 1 }, { to: [x + .5, y + .5, 0] }], true); claim(w); }
  function tick(w, dt) {
    w.ph += dt; if (w.day && root.XiaodaoCatday.cat(w, dt)) return;   // 貓當家（xiaodao-catday.js，2026-12-26）：那天坐主位的那隻才有 w.day
    if (w.md && root.XiaodaoMood.tick(w, dt)) return;
    if (w.move) { const m = w.move, L = m.legs[m.k], d = Math.hypot(L.to[0] - m.from[0], L.to[1] - m.from[1]), T = L.T || Math.max(.05, d / SPEED[w.sp]); m.t = Math.min(T, m.t + dt); const t = m.t / T;
      aim(w, m); w.i = m.from[0] + (L.to[0] - m.from[0]) * t; w.j = m.from[1] + (L.to[1] - m.from[1]) * t; w.z = m.from[2] + (L.to[2] - m.from[2]) * t + (L.jump ? Math.sin(Math.PI * t) * L.jump : 0);
      if (t >= 1) { m.k++; m.t = 0; m.from = L.to.slice(); if (m.k < m.legs.length) aim(w, m); if (m.k >= m.legs.length) { w.move = null; m.out ? gone(w) : arrive(w); } } claim(w); return; }
    if (w.sayT > 0) { w.sayT -= dt; claim(w); return; }   // 被點：停下來
    if (w.greet === 'run' && w.plan) { w.plan = 0; run(w); }   // 等大家都站好位置才找路（不然會算出穿過別隻的路）
    if (w.path.length) {
      const [tx, ty] = w.path[0], nk = ck(Math.floor(tx), Math.floor(ty)), cur = ck(Math.floor(w.i), Math.floor(w.j));
      if (nk !== cur && !mine(w, nk)) { w.block += dt; if (w.block > (w.greet === 'run' ? .2 : .7)) { w.block = 0; w.path = []; w.goal = null; if (w.greet === 'run' && (w.tries = (w.tries || 0) + 1) < 6) { w.i = Math.floor(w.i) + .5; w.j = Math.floor(w.j) + .5; run(w); return; } if (w.greet === 'run') { w.i = Math.floor(w.i) + .5; w.j = Math.floor(w.j) + .5; hello(w); claim(w); return; } w.i = Math.floor(w.i) + .5; w.j = Math.floor(w.j) + .5; set(w, edge(w, Math.floor(w.i), Math.floor(w.j)) ? 'stand' : 'sit', 1 + rnd(w) * 2); } claim(w); return; }
      w.block = 0;
      if (w.sp === 'rabbit') {   // 兔子一跳半格：跳的時候才往前（.26 秒），落地停一下（.2 秒）
        w.hop += dt; const H = .46, a0 = Math.min(1, (w.hop - dt) / .26), a1 = Math.min(1, w.hop / .26), go = Math.max(0, a1 - a0) * .5; step(w, go); if (w.hop >= H) w.hop = 0; }
      else step(w, (w.greet === 'run' ? RUN : w.fast ? U().FAST : SPEED[w.sp]) * dt);
      claim(w); return; }
    w.actT -= dt; claim(w); if (w.actT > 0) return; if (w.greet) { w.greet = ''; w.bubble = ''; }
    if (gear(w)) { if (U().next(w)) return; return leave(w); } if (U() && !w.spot && U().more(w)) return;
    if (w.spot) { if (w.spot.kind === 'plat' && w.act === 'sit' && rnd(w) < .5) return set(w, 'sleep', 10 + rnd(w) * 12); return leave(w); }
    if (w.act === 'sleep' && w.sp === 'cat') return set(w, 'stretch', 1.6);   // 貓睡醒一定先伸懶腰
    if (w.act !== 'stand' && !edge(w, Math.floor(w.i), Math.floor(w.j)) && rnd(w) < .3) return set(w, 'stand', .6 + rnd(w));
    const fs = w.spots.filter(sp => mine(w, sp.lock) && (!U() || U().can(w, sp)));
    const G = U() && U().uses(w); if (fs.length && rnd(w) < (G ? (w.night ? .62 : .58) : w.night ? .5 : .34)) { const sp = G ? U().pick(w, fs, rnd(w)) : fs[Math.floor(rnd(w) * fs.length)], es = sp.ent.filter(([x, y]) => w.ok(ck(x, y)) && mine(w, ck(x, y))); if (es.length) { const [ex, ey] = es[Math.floor(rnd(w) * es.length)]; w.goal = sp; w.path = pathTo(w, ex, ey); w.hop = 0; if (w.path.length) return claim(w); if (Math.floor(w.i) === ex && Math.floor(w.j) === ey) return enter(w); w.goal = null; } }
    let cs2 = w.cells.filter(([x, y]) => !edge(w, x, y)); if (cs2.length < 2) cs2 = w.cells;
    const c2 = cs2.filter(([x, y]) => mine(w, ck(x, y)) && Math.abs(x + .5 - w.i) + Math.abs(y + .5 - w.j) < 7.5); if (c2.length < 2) return rest(w);
    const [gx, gy] = c2[Math.floor(rnd(w) * c2.length)]; w.path = pathTo(w, gx, gy); w.hop = 0; if (!w.path.length) return rest(w); claim(w);
  }
  function step(w, st) { while (st > 1e-6 && w.path.length) { const [tx, ty] = w.path[0], dx = tx - w.i, dy = ty - w.j, d = Math.hypot(dx, dy); if (d > 1e-6) w.dir = dirOf(dx, dy); if (d <= st) { w.i = tx; w.j = ty; st -= d; w.path.shift(); const nx = w.path[0]; if (nx && !mine(w, ck(Math.floor(nx[0]), Math.floor(nx[1])))) return; if (!w.path.length) { if (w.greet === 'run') hello(w); else if (w.goal) enter(w); else rest(w); return; } } else { w.i += dx / d * st; w.j += dy / d * st; return; } } }
  // 現在這一張：a 是腳底在畫面上的橫向位置（整數），走路的腳看它（踩著的腳跟地板一起退，不打滑）
  function frameOf(w, a) {
    const df = w.day && root.XiaodaoCatday.catFrame(w); if (df) return df; const uf = U() && U().frame(w); if (uf) return uf;
    const mf = w.md && root.XiaodaoMood.frame(w); if (mf) return mf;
    const phase = () => { const v = w.dir === 1 || w.dir === 2 ? a : -a; return ((v % 8) + 8) % 8; }, blink = w.ph % 3.4 < .16 ? 1 : 0;
    if (w.move) { const L = w.move.legs[w.move.k]; return L.jump ? { act: w.sp === 'rabbit' ? 'air' : 'leap', f: 0, dir: w.dir } : { act: 'walk', f: phase(), dir: w.dir }; }
    if (w.sayT > 0) { if (w.act === 'sleep' || w.act === 'peek') return { act: w.act, f: 0, dir: w.dir }; return w.sp === 'cat' ? { act: 'sitback', f: 0, dir: w.dir } : w.sp === 'rabbit' ? { act: 'up', f: Math.floor(w.ph * 4) % 2, dir: w.dir } : { act: 'happy', f: Math.floor(w.ph * 6) % 4 === 3 ? 1 : Math.floor(w.ph * 6) % 4, dir: w.dir }; }
    if (w.path.length) { if (w.sp === 'rabbit') return w.hop > 0 && w.hop < .26 && !w.block ? { act: 'air', f: 0, dir: w.dir, up: Math.round(Math.sin(Math.PI * w.hop / .26) * 3) } : { act: 'stand', f: 0, dir: w.dir }; return { act: w.block ? 'stand' : 'walk', f: w.block ? 0 : phase(), dir: w.dir }; }
    if (w.act === 'spin') { const k = Math.floor(w.ph * 7); return { act: 'walk', f: (k * 2) % 8, dir: [0, 1, 2, 3][k % 4] }; }   // 追尾巴：原地轉圈
    if (w.act === 'sleep') return { act: w.spot && w.spot.use === 'wig' && !w.move ? 'wig' : 'sleep', f: w.ph % 2.6 < 1.3 ? 0 : 1, dir: w.dir };
    if (w.act === 'sit') return { act: 'sit', f: blink, dir: w.dir }; if (w.act === 'lick') return { act: 'lick', f: Math.floor(w.ph * 3) % 2, dir: w.dir };
    if (w.act === 'happy') return { act: 'happy', f: [0, 1, 2, 1][Math.floor(w.ph * 7) % 4], dir: w.dir }; if (w.act === 'eat') return { act: 'eat', f: Math.floor(w.ph * 3) % 2, dir: w.dir };
    if (w.act === 'up') return { act: 'up', f: Math.floor(w.ph * 3) % 2, dir: w.dir }; if (w.act === 'duck') return { act: 'peek', f: 0, dir: w.dir, rise: w.ph < .1 ? 0 : w.ph < .22 ? 4 : 99 };   // rise：頭還有幾顆在下面（99 是還沒出來，只看到黑門洞）
    if (w.act === 'peek') return { act: 'peek', f: w.key === 'pc1' && w.night ? (w.ph % 4 < .2 ? 1 : 0) : w.ph < 2.6 ? 0 : w.ph % 5 < 4.4 ? 1 : 0, dir: w.dir, rise: w.ph < .26 ? 99 : w.ph < .38 ? 4 : 0 };
    return { act: w.act, f: 0, dir: w.dir };
  }
  // 點一下：睡著的繼續睡（講夢話）；貓轉過去不理你、狗坐下來搖尾巴、兔子站起來看你
  function talk(w) { const K = KIND[w.key]; if (w.act === 'hide') { const L = w.spot && w.spot.use === 'fort' ? U().FORT : U().SAY; w.say = (w.say + 1) % L.length; return L[w.say]; } w.sayT = 3; if (w.spot && !w.move && U() && U().SHOP[w.spot.use]) { const L = U().SHOP[w.spot.use]; w.say = (w.say + 1) % L.length; return L[w.say]; } if (w.act === 'sleep' && !w.path.length && !w.move) return SLEEP_SAY[w.sp]; if (!w.move && !w.spot) { w.path = []; w.goal = null; w.i = Math.floor(w.i) + .5; w.j = Math.floor(w.j) + .5; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; if (w.act !== 'peek') set(w, 'stand', 1); } else if (w.move) w.sayT = 0;
    if (w.say < 0) w.say = Math.floor(w.seed * K.say.length) - 1; w.say = (w.say + 1) % K.say.length; return K.say[w.say]; }

  // ---------- 家具上原本就有的動物（原本不會動）----------
  // 店貓（貓跳台最上面）：偶爾甩一下尾巴、睜一隻眼；小鳥（鳥籠架）：偶爾跳一下。位置和畫法照 xiaodao-iso.js 原本那隻
  const still = t => ({ still: true, t, ph: hash(t.at[0] * 7 + 3, t.at[1] * 5 + 1) * 9 });
  function stillFrame(w) { const p = w.ph % 9; if (w.life && !w.life.calm && w.t.key === 'pet1') { const q = w.ph % 27; if (q > 13.2 && q < 14.6) return 'reach'; if (q > 18.4 && q < 21.4) return 'wide'; } return w.t.key === 'pet1' ? (p < .3 || p > .6 && p < .9 ? 'tail' : p > 4 && p < 5.2 ? 'eye' : '') : p < .18 || p > .36 && p < .54 || p > 5 && p < 5.18 ? 'hop' : ''; }

  // ---------- 平面圖：從正上方看（頭朝下畫好，照方向轉；光一樣從左上來）----------
  // E 耳朵、H 頭、W 鼻樑嘴邊、n 鼻子、k 眼睛、B 身體、T 尾巴、P 腳掌；中間是 (0, 0)
  const TOPV = {
    cat: { walk: [['...T..', '...T..', '..TT..', '.BBBB.', 'PBBBB.', '.BBBBP', 'E.BB.E', 'EHHHHE', 'HHHHHH', 'HkHHkH', '.WnnW.'], ['..T...', '..T...', '..TT..', '.BBBB.', '.BBBBP', 'PBBBB.', 'E.BB.E', 'EHHHHE', 'HHHHHH', 'HkHHkH', '.WnnW.']],
      sit: ['T.......', 'TTBBBB..', '.TBBBBB.', '..BBBBB.', '.E.BB.E.', '.EHHHHE.', '.HHHHHH.', '.HkHHkH.', '..WnnW..'],
      sleep: ['....BBBB..', '..BBBBBBB.', 'E..EBBBBBB', 'EHHEBBBBBB', 'HHHHBBBBTB', 'kHHkBTTTT.', '.nnWTTTT..'] },
    shiba: { walk: [['..TTT..', '.TTWT..', '.BTTBB.', 'PBBBBB.', '.BBBBBP', 'E.BBB.E', 'EHHHHHE', 'HHHHHHH', 'HkHHHkH', '.WWWWW.', '..WnW..'], ['..TTT..', '..TWTT.', '.BBTTB.', '.BBBBBP', 'PBBBBB.', 'E.BBB.E', 'EHHHHHE', 'HHHHHHH', 'HkHHHkH', '.WWWWW.', '..WnW..']],
      sit: ['..TTT..', '.BTWTB.', 'BBTTBBB', 'BBBBBBB', 'E.BBB.E', 'EHHHHHE', 'HHHHHHH', 'HkHHHkH', '.WWWWW.', '..WnW..'],
      sleep: ['....BBBBB.', 'E..EBBBBBB', 'EHHEBBBBBB', 'HHHHHBBBTT', 'HkHkHBBTWT', 'WWWWWBBTT.', '.WnWPPBB..'] },
    mutt: { walk: [['...T...', '...T...', '..T....', '.BBBBB.', 'PBBBBB.', '.BBBBB.', '.BBBBBP', '..BBB..', 'EHHHHHE', 'EHHHHHE', 'EkHHHkE', '..WWW..', '..WnW..'], ['...T...', '...T...', '....T..', '.BBBBB.', '.BBBBBP', '.BBBBB.', 'PBBBBB.', '..BBB..', 'EHHHHHE', 'EHHHHHE', 'EkHHHkE', '..WWW..', '..WnW..']],
      sit: ['T........', 'TT.......', '.TBBBBB..', '.BBBBBBB.', '..BBBBB..', '.EHHHHHE.', '.EHHHHHE.', '.EkHHHkE.', '...WWW...', '...WnW...'],
      sleep: ['....BBBBB..', '...BBBBBBB.', '.HHHBBBBBBB', 'EHHHEBBBBBB', 'EHHHEBBBBTT', 'EkHkEPPBTT.', '.WWWPP.TT..', '.WnW.......'] },
    rabbit: { walk: [['..TT..', '.BTTB.', 'BBBBBB', 'BBBBBB', 'BEBBEB', '.EBBE.', 'HEHHEH', 'kHHHHk', '.WnnW.'], ['..TT..', '.BTTB.', 'PBBBBP', 'PBBBBP', '.BBBB.', '.EBBE.', '.EBBE.', 'HEHHEH', 'kHHHHk', 'PWnnWP']],
      sleep: ['..TTBBB..', '.BTTBBBB.', 'BBBBBBBBB', 'BEBBEBBB.', '.EBBEBB..', 'HEHHEH...', 'kHHHHk...', '.WnnW....'] },
  };
  TOPV.rabbit.sit = TOPV.rabbit.walk[0];
  const lopTop = g => { const y = g.findIndex(q => q.includes('H')); return g.map((q, i) => { q = q.replace(/E/g, i < y ? 'B' : 'H'); return i >= y - 1 && i <= y + 1 ? 'E' + q + 'E' : '.' + q + '.'; }); };   // 垂耳：耳朵從背上拿掉，頭兩邊各垂一條
  const flatCache = new Map();
  // o：frameOf() 那一張；half：只畫頭（窩裡、狗屋門口）。回 [[dx, dy, 色, 發光]]
  function flat(key, o = {}) {
    const K = KIND[key], S = TOPV[K.sp], act = o.act, nm = act === 'sleep' ? 'sleep' : act === 'walk' || act === 'leap' || act === 'air' || act === 'stand' && K.sp !== 'rabbit' || act === 'eat' || act === 'stretch' ? 'walk' : 'sit', f = nm === 'walk' ? act === 'air' || act === 'walk' && (o.f & 4) ? 1 : 0 : 0, head = act === 'peek', wag = act === 'happy' ? o.f % 3 : 1, dir = o.dir & 3, id = key + nm + f + head + wag + dir; if (flatCache.has(id)) return flatCache.get(id);
    let g = nm === 'walk' ? S.walk[f] : S[nm]; if (K.lop) g = lopTop(g);
    if (head) g = g.slice(g.findIndex(q => /H/.test(q))).map(q => q.replace(/^\.?B|B\.?$/g, m => '.'.repeat(m.length)));
    const W = g[0].length, H = g.length, cs = new Map(), turn = (x, y) => dir === 0 ? [x, y] : dir === 1 ? [y, -x] : dir === 2 ? [-x, -y] : [-y, x], cx = (W - 1) / 2, cy = head ? 0 : (H - 1) / 2 + (nm === 'sleep' ? 0 : .5), box = {};
    g.forEach((q, y) => [...q].forEach((ch, x) => { if (ch === '.') return; const G = 'HWkn'.includes(ch) ? 'H' : ch, b = box[G] || (box[G] = [99, 99, -99, -99]); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }));
    g.forEach((q, y) => [...q].forEach((ch, x) => { if (ch === '.') return; const G = 'HWkn'.includes(ch) ? 'H' : ch, b = box[G], u = (x - b[0]) / Math.max(1, b[2] - b[0]), v = (y - b[1]) / Math.max(1, b[3] - b[1]), P = K.c, sleep = nm === 'sleep';
      let sx = x - cx + (ch === 'T' && !head ? wag - 1 : 0), sy = y - cy; if (nm === 'sleep' && dir) { sx = dir === 1 ? -sx : sx; const c = [Math.round(sx), Math.round(sy)]; add(c); } else add(turn(sx, sy).map(Math.round));
      function add([a, b2]) { let col = K.at && 'HEBT'.includes(ch) ? (key === 'pr2' ? (ch === 'H' && u > .36 && u < .64 ? '#f2ede6' : null) : key === 'pc3' && ch === 'H' ? null : K.at(ch, u, v)) : null; if (!col) col = ch === 'k' && sleep ? P.e : ch === 'T' ? P.T || P.B : P[ch] || P.B; cs.set(a + ',' + b2, [a, b2, ch, col]); } }));
    const has = (x, y) => cs.has(x + ',' + y), out = [], white = hex(K.c.B).reduce((a, b) => a + b) > 690, dark = hex(K.c.B)[0] < 90, P1 = K.c, part = c => 'HWknE'.includes(c), at = (x, y) => (cs.get(x + ',' + y) || [])[2];
    cs.forEach(([x, y, ch, col]) => { if (!'kn'.includes(ch)) { const L = !has(x - 1, y) || !has(x, y - 1), D = !has(x + 1, y) || !has(x, y + 1), nk = ch === 'B' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const q = at(x + u, y + v); return q && (part(q) || q === 'T'); }); col = nk ? sh(col, white ? -.14 : -.22) : D && !L ? sh(col, -.14) : L && !D ? sh(col, white ? 0 : dark ? .3 : .2) : col; if (ch === 'E' && K.sp === 'rabbit' && !K.lop) col = sh(P1.i, .15); else if (ch === 'E' && (K.sp === 'mutt' || K.sp === 'shiba')) col = sh(col, dark ? -.25 : -.2); }
      out.push([x, y, floorDark(col), key === 'pc1' && ch === 'k' ? 1 : 0]); });
    const ink = floorDark(K.ink), seen = new Set(); cs.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const k2 = (x + u) + ',' + (y + v); if (!cs.has(k2) && !seen.has(k2)) { seen.add(k2); out.unshift([x + u, y + v, ink, 0]); } }));
    flatCache.set(id, out); return out;
  }
  // 平面圖上這一隻現在要畫哪幾顆：{ x, y（格子座標）, px }；鑽在窩裡、狗屋裡的那一半不畫（屋頂蓋著），待在裡面的只露一顆頭；T：一格幾顆
  function flatOf(w, T) {
    const a = Math.round((w.i - w.j) * TW), fo = frameOf(w, a); if (fo.rise > 50) return { fo, px: [] }; const D0 = w.spot && w.spot.door, D = D0 && { axis: D0.axis, plane: Math.ceil(D0.plane - .01) }; let i = w.i, j = w.j, px = flat(w.key, fo);   // 平面圖的狗屋、貓跳台畫成整塊屋頂：門算在那塊的邊上
    if (w.spot && w.spot.kind === 'bowl') { const m = w.move, L = m && m.legs[m.k], d = m ? Math.min(1, m.t / Math.max(.05, L.T || Math.hypot(L.to[0] - m.from[0], L.to[1] - m.from[1]) / SPEED[w.sp])) : 1, f = m && m.out ? 1 - d : d, [ax, v] = w.spot.rim; if (ax === 'j') j += Math.max(0, v + .45 - j) * f; else i += Math.max(0, v + .45 - i) * f; }   // 碗在屋頂底下：站到門口那一側吃
    if (fo.act === 'peek' && D) { if (D.axis === 'j') j = D.plane + .12; else i = D.plane + .12; if (fo.rise) { if (D.axis === 'j') j -= .3; else i -= .3; } }
    const cut = D && (fo.act === 'peek' || w.move && w.move.legs[w.move.k].door), lim = cut ? Math.round((D.plane - (D.axis === 'j' ? j : i)) * T) : 0; if (cut) px = px.filter(([x, y]) => (D.axis === 'j' ? y : x) >= lim);
    return { fo, i, j, px };
  }

  // ---------- 大頭照（話框）、小圖（領養清單）----------
  // 坐著、正面，方的 22 × 22 顆，每顆 z；小圖的 z 大一點的時候，每種各自放大到差不多大（整數倍，像素還是方的）
  const picCache = new Map();
  function pic(key, z, fit) {
    const id = key + z + fit; if (picCache.has(id)) return picCache.get(id); if (typeof document === 'undefined' || !KIND[key]) return '';
    const px = pixels(key, { act: 'sit', f: 0, dir: 0 }), xs = px.map(p => p[0]), ys = px.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, N = 22 * z, k = fit ? Math.max(1, Math.floor((N - z) / Math.max(w, h))) : z, ox = Math.round((N - w * k) / 2), oy = fit ? Math.round((N - h * k) / 2) : N - (h + 1) * k;
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'); px.forEach(([a, b, c]) => { x.fillStyle = c; x.fillRect(ox + (a - x0) * k, oy + (b - y0) * k, k, k); }); const u = cv.toDataURL(); picCache.set(id, u); return u;
  }
  const portrait = (key, z = 3) => pic(key, z, false), thumb = (key, z = 4) => pic(key, z, true);

  root.XiaodaoPets = { kit: { ART, rnd, claim, set, mine, edge, leave, enter, glide, dirOf, pathTo, ck }, GREET, PLAT_V, KIND, KEYS, pixels, walker, crew, stillCrew, home, tick, frameOf, talk, spotsFor, bowlSpot, still, stillFrame, SLEEP_SAY, flat, flatOf, portrait, thumb };
})(typeof window !== 'undefined' ? window : globalThis);
