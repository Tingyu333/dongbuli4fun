// 雇員（2026-12-11 使用者：在小島買「猛男」「美女」放在房間當服務生，簽長約，會在房間裡走動）
// 網站自己畫的原創角色（穿工作制服），一個人 15 × 34 顆（腳底中間是 (0, 0)），朝左前畫好，朝右前左右翻；背面另一張。
// XiaodaoStaff.pixels(key, c, { dir, step, pose }) → [[dx, dy, 顏色, 發光], ...]（光從左上來、外面描一圈深色邊）
// XiaodaoStaff.walkGrid(s, room, fi)：哪些格子能走（斜看、平面圖同一套）；walker()／tick()：在擺的那格附近慢慢走、停下來換朝向、不疊在一起；晚上偶爾打哈欠、偷看手機
// 第一輪審稿（2026-12-11，像素美術指導、文組妹妹、室內設計師）：猛男的二頭肌和胸線、倒三角；美女救生員改連身泳衣＋白短外套＋救生浮條；接待 A 字裙；美女調酒師酒紅背心；
//   不疊在一起、門口不停人、每款不同的走動範圍（救生員繞泳池）、作客版台詞、晚上的動作（張嘴、瞇眼、飄 z；手機冷光、頭往前）
(function (root) {
  const X = root.XiaodaoRules, hash = X.hash;
  const GW = 15, GH = 34, CX = 7, FOOT = 33;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const sh = (c, f) => { const a = hex(c); return toHex(f > 0 ? a.map(v => v + (255 - v) * f) : a.map(v => v * (1 + f))); };
  const mix = (a, b, t) => { const p = hex(a), q = hex(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };

  // ---------- 頭（第 0～10 排；朝左前 f、背面 b）----------
  // h 頭髮、H 頭髮亮面、s 皮膚、S 皮膚暗面（耳朵）、e 眼睛、m 嘴
  const FACE_M = ['...esessssShh..', '..ssssssssSh...', '...smsssss.....', '....sssss......'];   // 第 7～10 排（男）：眼、鼻、嘴、下巴
  const FACE_F = ['...esessssShh..', '...ssssGssSh...', '...smmsss......', '....ssss.......'];   // 美女：口紅兩顆（m）、腮紅（G）；睫毛 L 在畫頭的時候補
  const HEAD = {
    short: { f: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hHHhhhhhhh..', '...hhssshhhhh..', '...sssssshhhh..'],
      b: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...Shhhhhhhhh..', '...shhhhhhhhh..', '....hhhhhhhh...', '.....ssssss....'] },
    slick: { f: ['', '....hhhhhh.....', '...hHHHhhhhh...', '...hhhhhhhhhh..', '..hhhhhhhhhhh..', '...hsssshhhhh..', '...sssssshhhh..'],
      b: ['', '....hhhhhh.....', '...hHHhhhhhh...', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...Shhhhhhhhh..', '...shhhhhhhhh..', '....hhhhhhhh...', '.....ssssss....'] },
    buzz: { f: ['', '', '', '.....hhhhhh....', '....hHhhhhhhh..', '...hsssssshhh..', '...ssssssshhh..'],
      b: ['', '', '', '.....hhhhhh....', '....hhhhhhhh...', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...Shhhhhhhhh..', '...ssshhhhhss..', '....ssssssss...', '.....ssssss....'] },
    curly: { f: ['', '....h.hh.h.....', '...hhhhhhhhh...', '..hHhhhhhhhhh..', '..hhhhhhhhhhhh.', '..hhhshhhhhhhh.', '...sssssshhhhh.'],
      b: ['', '....h.hh.h.....', '...hhhhhhhhh...', '..hhhhhhhhhhh..', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..Shhhhhhhhhhh.', '...shhhhhhhhh..', '....hhhhhhhh...', '.....ssssss....'] },
    bob: { f: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hHHhhhhhhh..', '..hhhhhhhhhhhh.', '..hhsssssshhhh.'],
      b: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hhHHHHhhhh..', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..ghhhhhhhhhhg.', '...gghhhhhhgg..', '....gggggggg...'] },
    long: { f: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hHHhhhhhhh..', '..hhhhhhhhhhhh.', '..hhssssshhhhh.'],
      b: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hhHHHHhhhh..', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..hhhhhhhhhhhh.', '..ghhhhhhhhhhg.', '...gghhhhhhgg..', '....gggggggg...'] },
    pony: { f: ['', '', '.....hhhhh.....', '....hhhhhhhhh..', '...hHHhhhhhhhh.', '...hhhhhhhhhhhh', '...hsssssshhhhh'],
      b: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...Shhhhhhhhh..', '...shhhhhhhhh..', '....hhhhhhhh...', '.....sshhsss...'] },
    // 低髮髻（2026-12-15 第三批，女將紅褐那款）：頭頂平整、沒有頂髻；髮髻盤在後腦低處（正面看在右後方露出一塊，背面在後頸上面一顆大圓）
    lowbun: { f: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hHHhhhhhhh..', '...hhhhhhhhhh..', '...hssssshhhh..'],
      b: ['', '', '.....hhhhh.....', '....hhhhhhhh...', '...hhHHhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhHHhhhhh..', '..hhhHhhhhhhhh.', '...hhhhhhhhhh..', '....hhhhhhhh...'] },
    bun: { f: ['.........hhh...', '........hhhhh..', '.....hhhhhhhh..', '....hhhhhhhhh..', '...hHHhhhhhhh..', '...hhhhhhhhhh..', '...hssssshhhh..'],
      b: ['.......hhh.....', '......hhhhh....', '.....hhHhhh.....', '....hhhhhhhh...', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...hhhhhhhhhh..', '...Shhhhhhhhh..', '...shhhhhhhhh..', '....hhhhhhhh...', '.....ssssss....'] },
  };
  // 頭髮往後、往下長的（長髮、馬尾）：畫在身體後面（只填空的格子）
  const HAIR_TAIL = {
    long: { f: [[7, 2, 2], [8, 2, 2], [9, 2, 2], [10, 2, 3], [11, 2, 3], [12, 2, 3], [13, 2, 2], [14, 2, 2], [7, 13, 13], [8, 12, 13], [9, 10, 13], [10, 9, 13], [11, 9, 13], [12, 11, 13], [13, 12, 13], [14, 12, 13], [15, 12, 13], [16, 12, 13], [17, 12, 13], [18, 12, 12]],
      b: [[11, 4, 10], [12, 4, 10], [13, 4, 10], [14, 4, 10], [15, 5, 9], [16, 5, 9], [17, 5, 9], [18, 6, 8], [19, 7, 7]] },   // 長髮（2026-12-11 使用者：頭髮怪）：臉旁一撮垂到肩膀前面，另一邊大波浪到胸口下；背面整片蓋在背上
    pony: { f: [[9, 10, 11], [10, 10, 11], [7, 12, 14], [8, 12, 14], [9, 12, 14], [10, 12, 13], [11, 12, 13], [12, 12, 13], [13, 12, 12]], b: [[11, 6, 8], [12, 6, 8], [13, 6, 8], [14, 7, 7]] },
    lowbun: { f: [[9, 13, 13], [10, 13, 13]], b: [] },   // 低髮髻：正面看，後腦低處的髮髻只在右後方露一點邊（第二輪審稿：原本露一大塊，跟側面頭髮接成一團像短捲髮）；髮簪頭露在耳後
    bob: { f: [[7, 2, 2], [8, 2, 2], [9, 2, 2], [10, 3, 3], [7, 13, 13], [8, 12, 13], [9, 10, 13], [10, 9, 12]], b: [] },   // 鮑伯：兩側到下巴、髮尾往內收
  };
  // ---------- 身體（第 11～22 排）、腳（第 23～33 排）----------
  // T 上衣、K 上臂（袖子或皮膚）、a 前臂、n 手、b 腰帶、B 褲子（臀）、u 大腿、l 小腿、o 鞋
  // 男（第一輪審稿：要看得出猛）：胸寬 7、腰寬 5（倒三角）；上臂 3 顆寬、外側凸一顆（二頭肌），上色時亮／本色／暗三階
  const BODY = {
    m: ['......sss......', '..KKTTTTTTTKK..', '.KKKTTTTTTTKKK.', 'KKKKTTTTTTTKKKK', '.KKKTTTTTTTKKK.', '.KKK.TTTTT.KKK.', '.aaa.TTTTT.aaa.', '.aaa.TTTTT.aaa.', '.aaa.TTTTT.aaa.', '.nnn.TTTTT.nnn.', '.....bbbbb.....', '.....BBBBB.....'],
    f: ['......sss......', '....KTTTTTK....', '...KKTTTTTKK...', '...KTTTTTTTK...', '...aaTTTTTaa...', '...aa.TTT.aa...', '...aa.TTT.aa...', '...nn.TTT.nn...', '......TTT......', '.....bbbbb.....', '.....BBBBB.....', '.....BBBBB.....'],
  };
  const LEGS = {
    m: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....oo.oo.....', '....ooo.ooo....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '..ooo.....oo...', '..ooo.....ooo..'],   // 跨步（少一排，身體往下一顆）
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '.....oo.oo.....', '....ooo........'],   // 抬腳
    },
    f: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....oo.oo.....', '....ooo.oo.....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '..ooo.....oo...', '..oo......oo...'],
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '.....oo.oo.....', '....ooo........'],
    },
    // 美女穿高跟鞋（侍者、調酒師、接待）：鞋尖往前、腳跟下面一根細跟
    fh: {
      0: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....ooo.ooo....', '......o...o....'],
      1: ['.....uu.uu.....', '.....uu.uu.....', '....uu...uu....', '....ll...ll....', '....ll...ll....', '...ll.....ll...', '...ll.....ll...', '...ll.....ll...', '..ooo.....ooo..', '....o.......o..'],
      2: ['.....uu.uu.....', '.....uu.uu.....', '.....uu.uu.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.oo.....', '....ooo..o.....', '......o........'],
    },
  };
  // 女將的和服（2026-12-15）：上面九排跟美女站姿一樣（反正被下擺蓋住），只有最下面兩排的腳掌在動＝小碎步
  { const top = LEGS.f[0].slice(0, 9); LEGS.kim = { 0: top.concat(['.....oo.oo.....', '....ooo.oo.....']), 1: top.concat(['....oo...oo....', '...ooo...oo....']), 2: top.concat(['.....oo.oo.....', '....ooo........']) }; }
  // 坐在救生員高腳監視椅上（2026-12-15）：腰以上照站姿；大腿朝鏡頭縮成兩排短橫塊（比腰寬一顆，第二排 v 暗一階＝膝蓋）、小腿從坐面前緣垂下三排（站姿的一半）、腳掌一排踩在踏板上；
  //   比站著短五排，上半身往下五顆（第二輪審稿：第一版像站在椅子上）
  const SIT = {
    m: ['....uuuuuuu....', '....vvvvvvv....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....ooo.ooo....'],
    f: ['....uuuuuuu....', '....vvvvvvv....', '.....ll.ll.....', '.....ll.ll.....', '.....ll.ll.....', '....oo..oo.....'],
  };
  // 坐著的時候手上的東西擱在大腿上（正面）：救生圈橫放在腿上一圈、救生浮條橫搭在大腿上
  const HOLD_SIT = { ring: [[22, 4, 10, 'R'], [22, 6, 6, 'r'], [23, 3, 3, 'R'], [23, 11, 11, 'r'], [24, 3, 3, 'r'], [24, 11, 11, 'R'], [25, 4, 10, 'R'], [25, 8, 8, 'r']], tube: [[24, 2, 12, 'U'], [24, 7, 7, 'r']] };   // 浮條（第二輪審稿）：往下一顆，上面露出一排腿
  const SEAT_Z = 18;   // 坐著的時候腳底離地幾顆：腰在椅面 24、腳掌踩在踏板（19.6～20.4，在格子前緣，畫面上剛好對齊）

  // ---------- 八款（穿什麼、手上拿什麼、走多遠）----------
  // 在格子上補字：set(排, 欄, 字) 只改有畫的格、put 也畫空格；row(排, 欄0, 欄1, 字)；front 是正面（看得到臉）
  // c 白（領、袖口）；x 領結；V 背心／外套；w 哨子、名牌；J 敞開的外套前襟；1～4 光上身的肌肉
  // walk：走動半徑（侍者、管家 3；調酒師、接待 1；救生員 guard：有泳池就繞池邊一格內、半徑 5，沒有泳池 3）
  // 光上身（2026-12-11 使用者：「猛男應該要有胸肌腹肌吧」）：胸口、肚子換成肌肉（1 本色、2 亮、3 暗線、4 暗一階），光從左上來（左右翻的時候圖樣也翻回來，亮點一直在左上）
  //   正面：胸肌左右兩塊、中間一條暗線、下緣一條暗線；腹肌 2 × 3 塊、中間一條暗線；背面：脊椎一條暗線、兩邊肩胛
  const BARE = { f: ['2111114', '2213214', '2143214', '4333334', '.21324.', '.44344.', '.21324.', '.44344.', '.21324.'],
    b: ['2111114', '2413144', '2143414', '2113114', '.11314.', '.41314.', '.11314.', '.41314.', '.11314.'] };
  const bare = (G, fr, flip) => BARE[fr ? 'f' : 'b'].forEach((row, i) => [...row].forEach((ch, k) => { if (ch !== '.') G.set(12 + i, flip ? 10 - k : 4 + k, ch); }));
  const ROLE = {
    st1: { g: 'm', walk: 3, pal: { K: 'skin', a: 'skin', c: '#f6f3ec', x: '#232323', b: '#232323', B: '#2c2c2c', u: '#2c2c2c', l: '#2c2c2c', o: '#1a1a1a' },   // 猛男侍者：光上身，只有白領子、黑領結、白袖口，黑長褲，端托盤（制服只發了領子和袖口）
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { G.set(12, 5, 'c'); G.set(12, 6, 'c'); G.set(12, 7, 'x'); G.set(12, 8, 'c'); G.set(12, 9, 'c'); G.put(11, 7, 'x'); } else G.row(12, 5, 9, 'c'); G.row(19, 1, 3, 'c'); G.row(19, 11, 13, 'c'); },
      hold: 'tray' },
    st2: { g: 'm', walk: 1, pal: { K: 'skin', a: 'skin', V: '#26282c', b: '#232323', B: '#2c2c2c', u: '#2c2c2c', l: '#2c2c2c', o: '#232323' },   // 猛男調酒師：黑背心敞開、裡面不穿，光手臂，拿雪克杯
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { [12, 13, 14, 15].forEach(r => { G.set(r, 4, 'V'); G.set(r, 10, 'V'); }); [16, 17, 18, 19, 20].forEach(r => { G.set(r, 5, 'V'); G.set(r, 9, 'V'); }); G.set(12, 5, 'V'); G.set(12, 9, 'V'); } else G.box(12, 4, 20, 10, 'V'); },
      hold: 'shaker' },
    st3: { g: 'm', walk: 'guard', pal: { K: 'skin', a: 'skin', c: '#f6f3ec', w: '#e8c35a', y: '#8e9396', b: '#a8302a', B: '#d2503a', u: '#d2503a', l: 'skin', o: '#efe9dc' },   // 猛男救生員：光上身、紅泳褲（側邊一條白線）、脖子掛哨子、白球鞋、救生圈
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { G.set(12, 6, 'y'); G.set(12, 8, 'y'); G.set(13, 7, 'w'); } [25, 26].forEach(r => { G.row(r, 4, 10, 'l'); }); G.col(22, 24, fr ? (flip ? 9 : 5) : 5, 'c'); },
      hold: 'ring' },
    st4: { g: 'm', walk: 3, pal: { K: '#26282c', a: '#26282c', V: '#26282c', n: '#f6f3ec', x: '#232323', c: '#f6f3ec', b: '#26282c', B: '#26282c', u: '#26282c', l: '#26282c', o: '#1a1a1a' },   // 猛男管家：黑燕尾服敞開、裡面不穿，白領子、黑領結、白袖口、白手套，左手臂掛白毛巾
      dress: (G, fr, flip) => { bare(G, fr, flip); if (fr) { [12, 13, 14, 15].forEach(r => { G.set(r, 4, 'V'); G.set(r, 10, 'V'); }); [16, 17, 18, 19, 20, 21].forEach(r => { G.set(r, 5, 'V'); G.set(r, 9, 'V'); }); G.set(12, 6, 'c'); G.set(12, 7, 'x'); G.set(12, 8, 'c'); G.put(11, 7, 'x'); } else G.box(12, 4, 21, 10, 'V');
        G.row(18, 1, 3, 'c'); G.row(18, 11, 13, 'c'); G.row(19, 1, 3, 's'); G.row(19, 11, 13, 's'); if (fr) { G.row(16, 0, 3, 'c'); G.row(17, 1, 3, 'c'); } },
      hold: null },
    // 美女（2026-12-11 使用者：美女也要調、「制服也不要穿這麼多」）：衣服清涼一點（尺度跟猛男光上身對等，像夏季制服、海灘），職業和顏色照舊；
    //   腰 3 顆、臀 5 顆（有曲線）、長睫毛、口紅、腮紅、髮型有造型（大波浪、馬尾髮圈、包頭髮簪），侍者、調酒師、接待穿高跟鞋（legs: 'fh'），救生員赤腳
    st5: { g: 'f', legs: 'fh', walk: 3, pal: { T: '#2c2c2c', K: 'skin', a: 'skin', c: '#f6f3ec', A: '#f6f3ec', q: '#2c2c2c', b: '#2c2c2c', B: '#2c2c2c', u: 'skin', l: 'skin', o: '#1a1a1a' },   // 美女侍者：黑色無袖合身短洋裝（到大腿中段）、白色小圍裙、光腿、黑高跟鞋，端托盤
      dress: (G, fr) => { if (fr) { G.set(12, 6, 'c'); G.set(12, 7, 's'); G.set(12, 8, 'c'); } G.skirt(20, 24, 'q');
        if (fr) { G.row(20, 5, 9, 'A'); G.box(21, 6, 23, 8, 'A'); G.row(24, 6, 8, 'Q'); } else { G.row(20, 6, 8, 'c'); G.set(21, 7, 'c'); } },
      hold: 'tray' },
    st6: { g: 'f', legs: 'fh', walk: 1, pal: { T: '#7a2a32', K: 'skin', a: 'skin', x: '#2c2c2c', q: '#232323', b: '#232323', B: '#232323', u: 'skin', l: 'skin', o: '#232323' },   // 美女調酒師：酒紅色無袖背心（露手臂、一點鎖骨）、黑領結、黑短裙、黑高跟鞋，拿雪克杯
      dress: (G, fr) => { if (fr) { G.set(12, 6, 's'); G.set(12, 7, 's'); G.set(12, 8, 's'); G.set(11, 7, 'x'); [14, 16, 18].forEach(r => G.set(r, 7, 'd')); } G.skirt(20, 24, 'q'); },
      hold: 'shaker' },
    st7: { g: 'f', legs: 'fh', walk: 1, pal: { T: '#34476e', K: 'skin', a: 'skin', x: '#6d8fb0', w: '#e8c35a', q: '#34476e', b: '#34476e', B: '#34476e', u: 'skin', l: 'skin', o: '#2f3a55' },   // 美女接待：海軍藍無袖上衣、淺藍絲巾、金色名牌、A 字短裙（到大腿中段，下緣比上衣寬一顆）、光腿、深藍高跟鞋，拿文件夾
      dress: (G, fr) => { if (fr) { G.set(12, 6, 'x'); G.set(12, 7, 'x'); G.set(12, 8, 's'); G.set(13, 6, 'x'); G.set(14, 8, 'w'); }
        [[20, 5, 9], [21, 5, 9], [22, 4, 10], [23, 4, 10], [24, 4, 10]].forEach(([r, a, b]) => { for (let c2 = a; c2 <= b; c2++) G.put(r, c2, 'q'); }); G.row(24, 4, 10, 'Q'); },
      hold: 'board' },
    st8: { g: 'f', walk: 'guard', pal: { T: 'skin', K: 'skin', a: 'skin', V: '#d83a34', J: '#f6f3ec', w: '#e8c35a', b: '#d83a34', B: 'skin', u: 'skin', l: 'skin', o: 'skin' },   // 美女救生員：紅色比基尼（正常泳裝）、白短外套綁在腰上、哨子、紅色救生浮條、赤腳
      dress: (G, fr) => { G.set(12, 5, 'V'); G.set(12, 9, 'V'); G.row(13, 5, 9, 'V');
        if (fr) { G.set(14, 5, 'V'); G.set(14, 6, 'V'); G.set(14, 8, 'V'); G.set(14, 9, 'V'); G.set(12, 7, 'w'); }
        G.row(21, 5, 9, 'b'); G.row(22, 5, 6, 'u'); G.row(22, 8, 9, 'u'); G.put(22, 7, '.');   // 比基尼下身：第 20、21 排紅色
        if (fr) { G.put(20, 4, 'J'); [20, 21, 22, 23].forEach(r => G.put(r, 10, 'J')); G.put(21, 11, 'J'); } else { G.put(20, 10, 'J'); [20, 21, 22, 23].forEach(r => G.put(r, 4, 'J')); G.put(21, 3, 'J'); } },   // 白短外套：袖子綁在腰側、垂下來
      hold: 'tube' },
    // 女將（2026-12-15 成套家具第二批第 8 項）：和服（款式色，直筒到腳踝、袖子垂下來）、腰上一條寬腰帶（x）和細帶締（w），前面一條白圍裙（A），白足袋（o）；盤髮（包頭）插一支髮簪（紅珠、金簪腳），端茶托盤（茶壺、茶杯）
    //   走路是小碎步（legs: 'kim'：和服蓋到腳踝，只有腳掌在動）；背面是腰帶打的結
    st9: { g: 'f', legs: 'kim', walk: 3, pal: { T: 'kimono', K: 'kimono', a: 'kimono', q: 'kimono', b: 'kimono', B: 'kimono', u: 'kimono', l: 'kimono', c: '#f6f3ec', A: '#f6f3ec', x: 'obi', w: '#c0392f', o: '#f6f3ec' },
      dress: (G, fr, flip, v) => { const low = v && v.hs === 'lowbun';   // 低髮髻：髮簪插在後腦的髮髻上
        for (let r = 15; r <= 19; r++) for (let c2 = 5; c2 <= 9; c2++) G.put(r, c2, 'T');   // 和服是直筒，腰不收
        for (let r = 20; r <= 31; r++) for (let c2 = 4; c2 <= 10; c2++) G.put(r, c2, r === 31 ? 'Q' : 'q');   // 下擺蓋到腳踝
        G.box(20, 0, 31, 3, 'q'); G.box(20, 11, 31, 14, 'q');   // 碎步時腳張開的那幾顆也收進下擺
        [[17, 2], [18, 2], [19, 2], [20, 2], [19, 3], [20, 3], [17, 12], [18, 12], [19, 12], [20, 12], [19, 11], [20, 11]].forEach(([r, c2]) => G.put(r, c2, 'K'));   // 袖子垂下來
        G.row(17, 5, 9, 'x'); G.row(18, 5, 9, 'x'); G.row(19, 5, 9, 'x'); G.row(18, 5, 9, 'w');   // 寬腰帶、中間一條紅帶締
        if (fr) { G.set(12, 6, 'c'); G.set(12, 7, 's'); G.set(12, 8, 'c'); G.set(13, 7, 'c'); [14, 15, 16].forEach(r => G.set(r, 8, 'd'));   // 白半襟（V 領）、右前襟壓左前襟一條暗線
          for (let r = 20; r <= 29; r++) for (let c2 = 5; c2 <= 9; c2++) G.put(r, c2, 'A');   // 白圍裙（到小腿，下面露兩排和服）
          if (low) { G.put(7, 13, 'I'); G.put(8, 13, 'O'); } else { G.put(0, 12, 'I'); G.put(1, 13, 'O'); }   // 髮簪：紅珠、金簪腳
          G.set(9, 5, 's'); }   // 第二輪審稿：嘴巴只留一顆紅（腮紅照舊一顆淡粉）
        else { for (let r = 13; r <= 16; r++) for (let c2 = 4; c2 <= 9; c2++) G.put(r, c2, 'X'); for (let c2 = 4; c2 <= 10; c2++) G.put(17, c2, 'w'); G.row(18, 5, 9, 'x'); G.row(19, 5, 9, 'x'); if (low) { G.put(7, 10, 'O'); G.put(6, 11, 'O'); G.put(5, 12, 'I'); } else { G.put(0, 10, 'I'); G.put(1, 10, 'O'); } } },   // 背面（第二輪審稿）：腰帶上面一個往外凸的太鼓結（6 × 4，比腰帶亮一階），下緣一條紅帶締穿過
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
      box: (r0, c0, r1, c1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (g[r][c] !== '.' && !'ansSehHmGLIOg'.includes(g[r][c])) g[r][c] = ch; },
      skirt: (r0, r1, ch) => { for (let r = r0; r <= r1; r++) { const w = 2 + Math.min(1, Math.floor((r - r0) / 2)); for (let c = CX - w; c <= CX + w; c++) G.put(r, c, ch); } } };
    return G; }
  const stamp = (G, rows, r0, dc = 0) => rows.forEach((s, i) => { if (!s) return; [...s].forEach((ch, c) => { if (ch !== '.') G.put(r0 + i, c + dc, ch); }); });

  const variant = (k, c) => { const f = X.FURN[k]; return (f && (f.colors[c] || f.colors[0])) || {}; };
  // pose：'' 站／走、'yawn' 打哈欠、'phone' 偷看手機；dir：0 朝左前、1 朝右前、2 朝右後、3 朝左後；step：0 站、1 跨步、2 抬腳
  const cache = new Map();
  function pixels(k, c, o = {}) {
    const dir = o.dir | 0, step = o.step | 0, pose = o.pose || '', sit = !!o.sit, id = k + c + dir + step + pose + (sit ? 's' : '');
    if (cache.has(id)) return cache.get(id);
    const R = ROLE[k], v = variant(k, c), front = dir < 2, flip = dir === 1 || dir === 2, view = front ? 'f' : 'b', gd = R.g, G = grid();
    const legs = sit ? SIT[gd] : LEGS[R.legs || gd][step], drop = 11 - legs.length; stamp(G, legs, FOOT - legs.length + 1);   // 跨步那張短一排，上半身往下一顆；坐著短三排
    stamp(G, BODY[gd], 11 + drop);
    const hs = v.hs || (gd === 'm' ? 'short' : 'bob'), lean = front && pose === 'phone' ? -1 : 0;   // 滑手機：頭往前傾一顆
    stamp(G, HEAD[hs][view], drop, lean);
    if (front) stamp(G, gd === 'm' ? FACE_M : FACE_F, 7 + drop, lean);
    if (front && hs === 'pony') G.set(7 + drop, 12 + lean, 'h');
    if (gd === 'f') {   // 美女：睫毛（眼睛上面一顆深色）、髮型的小東西（馬尾紅髮圈、包頭金髮簪）、背面頭髮一條亮線
      if (front) G.set(6 + drop, 5 + lean, 'L');
      if (hs === 'pony') { if (front) { G.put(7 + drop, 13 + lean, 'I'); G.put(7 + drop, 14 + lean, 'I'); } else G.row(10 + drop, 6, 8, 'I'); }   // 髮圈綁在馬尾根部
      if (hs === 'bun') { if (front) G.put(2 + drop, 9 + lean, 'O'); else G.put(2 + drop, 7, 'O'); }   // 包頭底下一顆金色髮飾
      if (front && hs === 'long') [[10, 11], [11, 11], [13, 13], [15, 13]].forEach(([r, c2]) => { if (G.g[r + drop][c2 + lean] === 'h') G.put(r + drop, c2 + lean, 'H'); });
    }
    const tail = HAIR_TAIL[hs] && HAIR_TAIL[hs][view]; if (tail) tail.forEach(([r, c0, c1]) => { for (let c2 = c0; c2 <= c1; c2++) { const o = G.g[r + drop][c2 + lean]; if (o === '.' || !front && !'Kan'.includes(o)) G.put(r + drop, c2 + lean, front && r >= 9 && (c0 > 7 && c2 === c1 || c1 < 7 && c2 === c0) ? 'g' : 'h'); } });   // 正面只畫在空格（身體後面）；背面蓋在背上（手臂除外）；外緣暗一階（g）
    const D = Object.assign(Object.create(G), { set: (r, c2, ch) => G.set(r + drop, c2, ch), put: (r, c2, ch) => G.put(r + drop, c2, ch), row: (r, a, b, ch) => G.row(r + drop, a, b, ch), col: (r0, r1, c2, ch) => G.col(r0 + drop, r1 + drop, c2, ch), box: (r0, c0, r1, c1, ch) => G.box(r0 + drop, c0, r1 + drop, c1, ch), skirt: (r0, r1, ch) => G.skirt(r0 + drop, r1 + drop, ch) });
    R.dress(D, front, flip, v);
    if (sit) for (let c2 = 4; c2 <= 10; c2++) if (G.g[27][c2] === '.' && c2 > 4 && c2 < 10) G.put(27, c2, 'u');   // 坐著：腰下面那排（比基尼中間空的那顆）補滿，接上大腿
    const m = gd === 'm', fa0 = m ? 17 : 15, fa1 = m ? 20 : 18;   // 前臂、手那幾排（男 17～20、女 15～18）
    const clearArms = (left, right) => { for (let r = fa0; r <= fa1; r++) for (let c2 = 0; c2 < GW; c2++) if ((left && c2 < 5 || right && c2 > 9) && 'ancs'.includes(G.g[r + drop][c2])) G.put(r + drop, c2, '.'); };
    // 晚上偷懶（只有正面）：打哈欠＝張嘴 2×2、眼睛瞇成一條線、手摀在嘴邊；滑手機＝頭往前一顆、兩手在胸前拿 2×3 的手機、淡藍白螢幕照在臉上
    if (front && pose === 'yawn') { clearArms(true, false);
      (m ? [[16, 2], [16, 3], [15, 2], [15, 3], [14, 2], [13, 2]] : [[14, 3], [13, 3], [12, 3], [11, 3]]).forEach(([r, c2]) => G.put(r + drop, c2, 'a')); [[10, 1], [10, 2], [11, 1], [11, 2], [12, 2]].forEach(([r, c2]) => G.put(r + drop, c2, 'n'));
      [[9, 4], [9, 5], [10, 4], [10, 5]].forEach(([r, c2]) => G.put(r + drop, c2, 'M')); [[7, 3], [7, 4], [7, 5]].forEach(([r, c2]) => G.put(r + drop, c2, 'E')); }
    if (front && pose === 'phone') { clearArms(true, true);
      const r0 = m ? 17 : 15; [[r0, 2], [r0, 3], [r0, 11], [r0, 12]].forEach(([r, c2]) => G.put(r + drop, c2, 'a')); [[r0, 4], [r0, 5], [r0, 9], [r0, 10]].forEach(([r, c2]) => G.put(r + drop, c2, 'n'));
      for (let r = r0 - 3; r < r0; r++) for (let c2 = 4; c2 <= 5; c2++) G.put(r + drop, c2, 'p');
      [[7, 2], [7, 4]].forEach(([r, c2]) => G.put(r + drop, c2, 's')); [[8, 2], [8, 4]].forEach(([r, c2]) => G.put(r + drop, c2, 'e'));
      for (let r = 9; r <= 10; r++) for (let c2 = 2; c2 <= 5; c2++) if (G.g[r + drop][c2] === 's') G.put(r + drop, c2, 'F'); }   // 冷光只照下半張臉
    const hold = !pose && R.hold ? (sit ? (front ? HOLD_SIT[R.hold] : null) : HOLD[R.hold][view]) : null;   // 坐著：正面擱在大腿上、背面被椅背擋住不畫
    if (hold) hold.forEach(([r, c0, c1, ch]) => { for (let c2 = c0; c2 <= c1; c2++) G.put(r + drop, c2, ch); });
    // 上色
    const skin = v.skin || '#f2cfae', hair = v.hair || '#2a2622', P = Object.assign({ h: hair, g: sh(hair, -.22), H: sh(hair, gd === 'f' ? .16 : .28), s: skin, S: sh(skin, -.16), E: sh(skin, -.45), F: mix(sh(skin, -.42), '#9fc4ec', .38),   /* 手機照在臉上的冷光：只在晚上出現，已經是夜裡的亮度（不再調暗） */ e: '#2a2420', L: '#2a2420', I: '#c0392f', O: '#e8c35a', G: mix(skin, '#e0607a', .35), m: gd === 'f' ? '#b8323a' : sh(skin, -.32), n: skin, T: '#f6f3ec', K: '#f6f3ec', a: 'skin', b: '#3d2a1a', B: '#34383d', u: '#34383d', l: '#34383d', o: '#232323', J: '#f6f3ec' }, R.pal, HOLD_PAL);
    P.k = skin; Object.keys(P).forEach(ch => { if (P[ch] === 'skin') P[ch] = skin; if (P[ch] === 'kimono') P[ch] = v.kimono || '#5d6f86'; if (P[ch] === 'obi') P[ch] = v.obi || '#c9a24a'; if (P[ch] === 'stock') P[ch] = mix(skin, '#6e5a50', .28); });
    P.v = sh(P.u, -.14); if (P.x) P.X = sh(P.x, .16); P.d = sh(P.T, -.3); P.D = sh(P.T, -.12); P['1'] = skin; P['2'] = sh(skin, .24); P['3'] = sh(skin, -.32); P['4'] = sh(skin, -.15); if (P.q) P.Q = sh(P.q, -.15);   // 1～4：肌肉四階（深膚色的亮點也看得出來）；X：女將背面的太鼓結（比腰帶亮一階）
    const at = (r, c2) => r >= 0 && r < GH && c2 >= 0 && c2 < GW ? G.g[r][flip ? GW - 1 - c2 : c2] : '.';
    const out = [], SHADE = 'TKVaBulqAhcnsxJUk', ARM = 'Kak', arm0 = 12 + drop, arm1 = (m ? 16 : 14) + drop, armEnd = (m ? 19 : 17) + drop;
    for (let r = 0; r < GH; r++) for (let c2 = 0; c2 < GW; c2++) { const ch = at(r, c2); if (ch === '.') continue; let col = P[ch] || '#ff00ff';
      if (gd === 'f' && front && !pose && 'TVqs'.includes(ch)) {   // 美女胸口（2026-12-11 使用者：不想平胸）：第 13 排兩顆亮點、第 15 排一條陰影，看得出胸型（含蓄，不另外畫線）
        if (r === 13 + drop && (c2 === 5 || c2 === 6 || c2 === 8) || r === 14 + drop && c2 === 5) { out.push([c2 - CX, r - FOOT, sh(col, .2), 0]); continue; }   // 第二版（使用者：再大一點）：第 14 排兩邊各寬一顆
        if (r === 15 + drop && c2 >= 5 && c2 <= 9) { out.push([c2 - CX, r - FOOT, sh(col, c2 === 5 || c2 === 9 ? -.26 : -.2), 0]); continue; } }
      if (ARM.includes(ch) && r >= arm0 && r <= armEnd) {   // 手臂：每一排從左到右亮／本色／暗（光從左上來）；上臂最上面一排再亮一點＝二頭肌凸起
        let a0 = c2, a1 = c2; while (ARM.includes(at(r, a0 - 1))) a0--; while (ARM.includes(at(r, a1 + 1))) a1++;
        const up = r <= arm1; col = sh(col, c2 === a0 ? (up ? .22 : .12) : c2 === a1 ? (up ? -.24 : -.16) : (up && !ARM.includes(at(r - 1, c2)) ? .1 : 0));
      } else if ('TVdD'.includes(ch) && (ARM.includes(at(r, c2 - 1)) || ARM.includes(at(r, c2 + 1))) && r <= arm1) col = sh(col, -.13);   // 胸口跟手臂相接那一條暗一點（看得出手臂是另一塊）
      else if (SHADE.includes(ch) && at(r, c2 + 1) === '.') col = sh(col, -.16);   // 右邊那一排暗一階
      else if ('TKVBq'.includes(ch) && at(r, c2 - 1) === '.' && at(r - 1, c2) === '.') col = sh(col, .12);   // 左上角亮一點
      out.push([c2 - CX, r - FOOT, col, 'pF'.includes(ch) ? 1 : 0]); }
    const ink = '#4a3d34', on = (r, c2) => at(r, c2) !== '.';   // 外面描一圈深色邊
    for (let r = -1; r <= GH; r++) for (let c2 = -1; c2 <= GW; c2++) if (!on(r, c2) && (on(r - 1, c2) || on(r + 1, c2) || on(r, c2 - 1) || on(r, c2 + 1))) out.unshift([c2 - CX, r - FOOT, ink, 0]);
    cache.set(id, out); return out;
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
  // 話框左邊的放大立繪（同一套畫法放大 sc 倍，白天、正面）：回 dataURL
  const portCache = new Map();
  function portrait(k, c, sc = 2) {
    const id = k + c + sc; if (portCache.has(id)) return portCache.get(id); if (typeof document === 'undefined') return '';
    const px = pixels(k, c, { dir: 0 }), cv = document.createElement('canvas'); cv.width = (GW + 2) * sc; cv.height = (GH + 2) * sc; const x = cv.getContext('2d');
    px.forEach(([dx, dy, col]) => { x.fillStyle = col; x.fillRect((dx + CX + 1) * sc, (dy + FOOT + 1) * sc, sc, sc); });
    const u = cv.toDataURL(); portCache.set(id, u); return u;
  }

  root.XiaodaoStaff = { ROT_DIR, SEAT_Z, pixels, walkGrid, walker, tick, frameOf, talk, linesFor, pickLine, portrait, ROLE, GW, GH, ZZ, NIGHT_SAY, HOST_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
