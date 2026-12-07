// 自動產生的，不要直接改：改 assets/xiaodao-rules.js，再跑 sh tools/xiaodao/rules_to_gas.sh。
// 在 Apps Script 編輯器：檔案旁邊的「＋」→ 指令碼，取名 XiaodaoRules，整份貼進去（跟 Code.gs 放在同一個專案）。
// 版本：3981da68ee（後端 islandLoad 會回這個，網頁拿來比對規則是不是同一份）
var XIAODAO_RULES_VER = '3981da68ee';
// 我的小島：規則（純計算，不碰畫面）。網頁和後端用同一份，後端 Code.gs 之後貼一份一模一樣的進去。
// - 世界是固定的：一格 20 顆像素，44 × 38 格；地塊是不規則的一片（在格子上撒點，每一格歸最近的點），大家的地塊切法都一樣。
// - 設施的位置固定（每種設施一個「工地」），等級越高越大；蓋某一級要先擁有那一級占到的地塊。
// - 南邊一片海永遠是海（家蓋到海景別墅要靠海、碼頭要伸進海裡），那裡的格子不屬於任何地塊。
// - 存檔是一份清單（之後屋內、家具、車都是同一種寫法，見 docs/plans/jiayuan/README.md「擴充性」）。
(function (root) {
  'use strict';
  const C = 20, GW = 44, GH = 38, SEED = 37, COAST = 480;
  const SEA = [[180, 480, 580, 140]];                     // 永遠是海的範圍（像素）：[x, y, w, h]
  // 群島（2026-11-26，照定稿圖 island-stages「伍」）：海峽一直是海、不能買，把島分成左上（停機坪）、左下（家）、右上（發射台）、右下（車庫、碼頭）四座；
  // 中間一座圓圓的小島（一塊地，島到伍畫圓環），外面一圈海；橋讓海峽兩邊的地塊算相連（買得到對岸那塊；兩邊都買了才畫橋）
  // 第二輪審稿：海峽不要像用尺切的——每條是一串點（[x, y, 半寬]），中間照點內插，再加一點低頻起伏；離設施遠的地方彎得多、寬窄不一
  const STRAIT = [
    [[462, 30, 34], [492, 110, 26], [450, 190, 30], [470, 260, 26], [462, 318, 0]],                       // 直的・北段
    [[462, 318, 0], [476, 380, 26], [458, 440, 30], [474, 490, 32]],                                        // 直的・南段（到南邊的海）
    [[30, 300, 30], [100, 370, 26], [160, 328, 22], [214, 346, 14], [278, 332, 24], [340, 348, 14], [398, 330, 22], [462, 318, 0]],   // 橫的・左（第三輪：原本最直，多幾個點、寬窄跳大一點）
    [[462, 318, 0], [560, 296, 18], [680, 294, 18], [760, 290, 22], [800, 240, 26], [860, 230, 30]],        // 橫的・右
  ];
  const LAKE = [462, 318, 78], ISLET = [462, 318, 46];   // 中間那圈海、中間小島（圓心、半徑）
  const BRIDGES = [[424, 430, 532, 430], [431, 287, 401, 257], [431, 349, 389, 391], [493, 287, 523, 257], [493, 349, 523, 379]];   // [這頭 x, y, 對岸 x, y]：第一座家↔車庫（一開始就有），其他四座從中間小島斜斜出去（1:1）

  // 設施：mode 是每一級的圖怎麼對齊工地（br 右下、bl 左下、bc 下面置中、shore 海岸線置中）
  // sprites：每一級的圖 [寬, 高, 海岸線在圖裡第幾列]（從設計圖裁出來的，assets/xiaodao/<key><級>.png）
  const FAC = {
    house: {
      name: '家', mode: 'br', ax: 380, ay: COAST, door: 'r',
      levels: ['帳篷', '木屋', '紅瓦平房', '兩層洋房', '海景別墅'],
      prices: [0, 8000, 40000, 150000, 300000],
      sprites: [[133,87], [133,92], [142,96], [182,106], [184,94,93]],
    },
    garage: {
      name: '車庫', mode: 'bl', ax: 550, ay: 440, door: 'b',
      levels: ['腳踏車棚', '車棚', '單車庫', '雙車庫＋工作坊', '展示車廊'],
      prices: [2000, 18000, 50000, 160000, 320000],
      sprites: [[84,81], [90,100], [94,110], [148,114], [198,112]],
      // 每一階的車位 [x, y, 寬, 高, 停得了幾級]（圖裡的座標；從設計圖原本畫車的位置記下來，tools/xiaodao/slots.json）
      slots: [[[15,26,5,15,1],[25,26,5,15,1],[36,28,9,14,1],[53,26,14,22,1]],[[15,14,18,28,2],[45,22,9,14,1],[62,16,14,22,1]],[[17,56,20,28,3],[46,80,12,18,1],[47,58,9,14,1]],[[13,54,20,34,4],[59,60,18,28,4],[84,86,12,18,1],[85,64,9,14,1]],[[27,12,18,30,5],[51,12,20,28,5],[87,25,22,30,5],[122,10,18,32,5],[141,8,22,38,5],[29,58,9,14,1],[41,58,9,14,1],[54,56,12,18,1]]],
    },
    dock: {
      name: '碼頭', mode: 'shore', ax: 650, ay: COAST, door: 't',
      levels: ['小木台', '木棧橋', '漁港碼頭', '遊艇碼頭', '私人港灣'],
      prices: [2000, 18000, 60000, 180000, 390000],
      sprites: [[57,43,10], [54,83,9], [117,87,9], [172,85,9], [200,96,21]],
      slots: [[[0,21,14,22,1],[46,23,11,16,1]],[[42,34,12,27,2],[0,20,13,17,1],[0,52,14,24,1]],[[18,54,12,31,3],[22,6,14,26,3],[52,54,16,32,3],[72,6,14,27,3],[84,54,16,33,3]],[[30,25,18,39,4],[84,27,18,39,4],[108,27,18,40,4],[4,23,12,27,3],[136,24,12,21,1]],[[74,18,20,60,5],[108,18,28,72,5],[50,28,18,39,4],[30,36,12,31,3]]],
    },
    airfield: {
      name: '停機坪', mode: 'bc', ax: 280, ay: 310, door: 'b',
      levels: ['草地起降場', '直升機坪', '小機場', '私人機場', '航空站'],
      prices: [30000, 70000, 150000, 250000, 400000],
      sprites: [[178,79], [147,82], [192,98], [192,114], [200,119]],
      // 機位（第三批）：熱氣球那格飄在圖上面一點；直升機位比設計圖量到的寬一點（旋翼）
      slots: [[[49,0,27,27,1],[89,58,30,17,1],[129,4,30,28,1]],[[27,14,30,32,2],[96,40,42,20,1],[102,16,26,19,1]],[[46,29,32,30,3],[88,29,32,30,3],[130,38,30,30,3],[8,8,30,32,2]],[[24,38,37,39,4],[70,38,37,39,4],[116,43,32,30,3]],[[67,25,66,70,5],[142,37,37,39,4],[18,40,30,30,3],[18,75,34,20,2]]],
      // 夜裡的燈（設計圖 lamp() 記的，圖裡座標＋種類：e 跑道邊燈、g 綠、r 紅、b 會閃的紅燈、w 暖燈、F 探照燈照的地方）
      lights: [[[19,52,'e'],[19,77,'e'],[43,52,'e'],[43,77,'e'],[67,52,'e'],[67,77,'e'],[91,52,'e'],[91,77,'e'],[115,52,'e'],[115,77,'e'],[139,52,'e'],[139,77,'e'],[163,52,'e'],[163,77,'e'],[0,58,'g'],[176,58,'r'],[0,64,'g'],[176,64,'r'],[0,70,'g'],[176,70,'r'],[13,21,'w']],[[16,3,'g'],[16,67,'g'],[9,10,'g'],[73,10,'g'],[26,3,'g'],[26,67,'g'],[9,20,'g'],[73,20,'g'],[36,3,'g'],[36,67,'g'],[9,30,'g'],[73,30,'g'],[46,3,'g'],[46,67,'g'],[9,40,'g'],[73,40,'g'],[56,3,'g'],[56,67,'g'],[9,50,'g'],[73,50,'g'],[66,3,'g'],[66,67,'g'],[9,60,'g'],[73,60,'g']],[[1,78,'g'],[189,78,'r'],[1,82,'g'],[189,82,'r'],[1,86,'g'],[189,86,'r'],[1,90,'g'],[189,90,'r'],[12,73,'e'],[12,96,'e'],[24,73,'e'],[24,96,'e'],[36,73,'e'],[36,96,'e'],[48,73,'e'],[48,96,'e'],[60,73,'e'],[60,96,'e'],[72,73,'e'],[72,96,'e'],[84,73,'e'],[84,96,'e'],[96,73,'e'],[96,96,'e'],[108,73,'e'],[108,96,'e'],[120,73,'e'],[120,96,'e'],[132,73,'e'],[132,96,'e'],[144,73,'e'],[144,96,'e'],[156,73,'e'],[156,96,'e'],[168,73,'e'],[168,96,'e'],[38,20,'w'],[96,48,'F']],[[1,90,'g'],[189,90,'r'],[1,94,'g'],[189,94,'r'],[1,98,'g'],[189,98,'r'],[1,102,'g'],[189,102,'r'],[1,106,'g'],[189,106,'r'],[12,85,'e'],[12,112,'e'],[22,85,'e'],[22,112,'e'],[32,85,'e'],[32,112,'e'],[42,85,'e'],[42,112,'e'],[52,85,'e'],[52,112,'e'],[62,85,'e'],[62,112,'e'],[72,85,'e'],[72,112,'e'],[82,85,'e'],[82,112,'e'],[92,85,'e'],[92,112,'e'],[102,85,'e'],[102,112,'e'],[112,85,'e'],[112,112,'e'],[122,85,'e'],[122,112,'e'],[132,85,'e'],[132,112,'e'],[142,85,'e'],[142,112,'e'],[152,85,'e'],[152,112,'e'],[162,85,'e'],[162,112,'e'],[172,85,'e'],[172,112,'e'],[171,8,'b'],[18,30,'w'],[154,30,'w'],[56,58,'F'],[120,58,'F'],[169,18,'w']],[[5,99,'g'],[193,99,'r'],[5,103,'g'],[193,103,'r'],[5,107,'g'],[193,107,'r'],[5,111,'g'],[193,111,'r'],[16,94,'e'],[16,117,'e'],[24,94,'e'],[24,117,'e'],[32,94,'e'],[32,117,'e'],[40,94,'e'],[40,117,'e'],[48,94,'e'],[48,117,'e'],[56,94,'e'],[56,117,'e'],[64,94,'e'],[64,117,'e'],[72,94,'e'],[72,117,'e'],[80,94,'e'],[80,117,'e'],[88,94,'e'],[88,117,'e'],[96,94,'e'],[96,117,'e'],[104,94,'e'],[104,117,'e'],[112,94,'e'],[112,117,'e'],[120,94,'e'],[120,117,'e'],[128,94,'e'],[128,117,'e'],[136,94,'e'],[136,117,'e'],[144,94,'e'],[144,117,'e'],[152,94,'e'],[152,117,'e'],[160,94,'e'],[160,117,'e'],[168,94,'e'],[168,117,'e'],[176,94,'e'],[176,117,'e'],[40,59,'F'],[100,73,'F'],[162,59,'F'],[99,24,'w']]],
    },
    launchpad: {
      name: '發射台', mode: 'bc', ax: 640, ay: 252, door: 'b', needs: { airfield: 4 },
      levels: ['小發射架', '發射塔', '太空港'],
      prices: [300000, 450000, 650000],
      sprites: [[122,92], [170,110], [194,132]],
      // 發射台一次立一枚（企劃書定的），其他收倉庫；位子是主火箭連推進器的範圍
      slots: [[[58,30,10,32,1]],[[50,18,24,64,2]],[[112,14,36,100,3]]],
      // 夜裡的燈（設計圖 lamp() 記的，圖裡座標＋種類：e 跑道邊燈、g 綠、r 紅、b 會閃的紅燈、w 暖燈、F 探照燈照的地方）
      lights: [[[51,20,'b'],[14,66,'w'],[35,28,'w'],[83,28,'w'],[65,56,'F']],[[10,0,'b'],[116,0,'b'],[43,0,'b'],[64,70,'w'],[110,72,'w'],[86,84,'F']],[[20,49,'w'],[103,0,'b'],[162,79,'g'],[188,79,'g'],[175,67,'g'],[175,91,'g'],[114,92,'w'],[162,94,'w'],[140,108,'F']]],
    },
    // 度假村（2026-12-07，第六個設施）：內灣南岸，沙灘那一側在南島上、水上屋和棧橋往北伸進內灣（海岸線 y = 620 對齊，陸地在下：mode 'shoreS'）
    // 圖從設計圖 docs/plans/jiayuan/resort-stages.html 畫（node tools/xiaodao/dump_resort.js），晚上另外疊 resort<級>n.png；
    // guests：小客人的位置 [x, y, 種類]（swim 游泳、lie 躺著、stand 站著、surf 衝浪），steam：風呂蒸氣的位置（xiaodao-fx.js 畫成會動的）
    // noLot：工地不併成一塊（地塊 61、62、63 照舊一塊一塊買，加了度假村之後別人的島買地的方式不變）；site: 'max'：還沒蓋的工地框照第伍階那麼大
    resort: {
      name: '度假村', mode: 'shoreS', ax: 380, ay: 620, door: 'b', needs: { dock: 4 }, noLot: true, site: 'max',
      levels: ['海灘陽傘', '衝浪小屋', '民宿・絆', '水上屋', '絆・度假村'],
      prices: [800000, 1500000, 3000000, 5000000, 9000000],
      sprites: [[134,62,18], [122,62,20], [150,78,22], [180,107,49], [200,118,58]],
      guests: [[[46,10,"swim"],[15,33,"lie"],[80,32,"lie"],[98,46,"stand"]],[[30,9,"surf"],[66,57,"stand"],[15,38,"lie"]],[[98,8,"swim"],[120,40,"lie"],[104,62,"stand"]],[[70,17,"swim"],[112,23,"stand"],[145,68,"lie"]],[[28,22,"swim"],[92,44,"stand"],[21,73,"swim"],[24,78,"swim"],[145,73,"swim"],[158,71,"swim"],[133,85,"lie"],[186,88,"stand"]]],
      steam: [[],[],[],[],[[15,71],[20,75],[25,71]]],
    },
  };
  const FAC_KEYS = ['house', 'garage', 'dock', 'airfield', 'launchpad', 'resort'];

  // 車、船（第二批）：從 vehicles.html、boats.html 畫出來的圖 assets/xiaodao/v/<key>.png；cls 是幾級（停得進同級以上的位子，買之前車庫／碼頭要蓋到同一級）
  const VEH = {
    bike1: { name: '淑女車', desc: '前面有籃子', g: '腳踏車', fac: 'garage', cls: 1, price: 300, w: 7, h: 20 },
    bike2: { name: '公路車', desc: '彎把、很細', g: '腳踏車', fac: 'garage', cls: 1, price: 1200, w: 7, h: 20 },
    bike3: { name: '登山車', desc: '粗輪胎、平把', g: '腳踏車', fac: 'garage', cls: 1, price: 900, w: 9, h: 21 },
    bike4: { name: '小摺', desc: '輪子小小的', g: '腳踏車', fac: 'garage', cls: 1, price: 600, w: 7, h: 15 },
    bike5: { name: '協力車', desc: '兩個人一起騎', g: '腳踏車', fac: 'garage', cls: 1, price: 2000, w: 7, h: 28 },
    moto1: { name: '速克達', desc: '白牌、每天騎', g: '機車', fac: 'garage', cls: 1, price: 2000, w: 13, h: 20 },
    moto2: { name: '偉士牌風', desc: '圓屁股、鍍鉻', g: '機車', fac: 'garage', cls: 1, price: 9000, w: 13, h: 20 },
    moto3: { name: '外送機車', desc: '後面一個大箱子', g: '機車', fac: 'garage', cls: 1, price: 4000, w: 13, h: 24 },
    moto4: { name: '重機', desc: '大油箱、排氣管', g: '機車', fac: 'garage', cls: 1, price: 15000, w: 15, h: 22 },
    moto5: { name: '電動機車', desc: '安安靜靜', g: '機車', fac: 'garage', cls: 1, price: 6000, w: 13, h: 20 },
    sedan1: { name: '小型車', desc: '圓圓的、好停', g: '轎車', fac: 'garage', cls: 2, price: 21000, w: 16, h: 24 },
    sedan2: { name: '轎車', desc: '最普通的那種', g: '轎車', fac: 'garage', cls: 2, price: 26000, w: 18, h: 30 },
    sedan3: { name: '計程車', desc: '車頂有牌子', g: '轎車', fac: 'garage', cls: 2, price: 28000, w: 18, h: 30 },
    sedan4: { name: '旅行車', desc: '後車廂很長、車頂架', g: '轎車', fac: 'garage', cls: 2, price: 30000, w: 18, h: 32 },
    sedan5: { name: '黑頭車', desc: '長長的、黑玻璃', g: '轎車', fac: 'garage', cls: 2, price: 37000, w: 18, h: 34 },
    sport1: { name: '紅色跑車', desc: '黑車頂、兩條白線', g: '跑車', fac: 'garage', cls: 3, price: 48000, w: 19, h: 30 },
    sport2: { name: '敞篷跑車', desc: '沒有車頂、看得到座椅', g: '跑車', fac: 'garage', cls: 3, price: 62000, w: 19, h: 30 },
    sport3: { name: 'GT 雙門', desc: '長車頭、斜背', g: '跑車', fac: 'garage', cls: 3, price: 79000, w: 19, h: 32 },
    jeep1: { name: '軍綠吉普', desc: '方方正正、後面備胎', g: '越野車', fac: 'garage', cls: 4, price: 43000, w: 19, h: 36 },
    jeep2: { name: '沙漠越野', desc: '車頂燈條、行李架', g: '越野車', fac: 'garage', cls: 4, price: 58000, w: 19, h: 36 },
    camper1: { name: '奶油露營車', desc: '行李架、天窗', g: '露營車', fac: 'garage', cls: 4, price: 53000, w: 23, h: 40 },
    camper2: { name: '露營巴士', desc: '雨棚、太陽能板', g: '露營車', fac: 'garage', cls: 4, price: 68000, w: 26, h: 49 },   // 圖是 48 高（2026-11-26 重畫），停車判斷照舊用 49：不然車庫伍第 3 格也停得進，等於改了規則
    classic1: { name: '綠色老爺車', desc: '敞篷、皮椅、鍍鉻保險桿', g: '古董車', fac: 'garage', cls: 5, price: 97000, w: 19, h: 32 },
    classic2: { name: '酒紅老爺車', desc: '白邊輪胎、長車頭', g: '古董車', fac: 'garage', cls: 5, price: 130000, w: 19, h: 34 },
    super1: { name: '黃色超跑', desc: '楔形、尾翼、進氣口', g: '超跑', fac: 'garage', cls: 5, price: 160000, w: 20, h: 34 },
    super2: { name: '寬體橘超跑', desc: '更寬、大尾翼', g: '超跑', fac: 'garage', cls: 5, price: 190000, w: 26, h: 34 },
    super3: { name: '消光黑超跑', desc: '金色尾翼、金色線', g: '超跑', fac: 'garage', cls: 5, price: 220000, w: 20, h: 34 },
    row1: { name: '竹筏', desc: '竹子綁的', g: '小船', fac: 'dock', cls: 1, price: 500, w: 14, h: 20 },
    row2: { name: '獨木舟', desc: '一支槳', g: '小船', fac: 'dock', cls: 1, price: 900, w: 9, h: 25 },
    row3: { name: '小划艇', desc: '兩支槳、木頭座位', g: '小船', fac: 'dock', cls: 1, price: 1500, w: 23, h: 21 },
    row4: { name: '天鵝船', desc: '用腳踩的', g: '小船', fac: 'dock', cls: 1, price: 2200, w: 15, h: 27 },
    row5: { name: '立槳板', desc: '站著划', g: '小船', fac: 'dock', cls: 1, price: 3000, w: 11, h: 26 },
    motor1: { name: '動力小艇', desc: '後面掛馬達', g: '有馬達', fac: 'dock', cls: 2, price: 15000, w: 15, h: 32 },
    motor2: { name: '小漁船', desc: '漁網、船艙', g: '有馬達', fac: 'dock', cls: 2, price: 25000, w: 17, h: 33 },
    motor3: { name: '長蘿貨運的船', desc: '載滿蘿蔔', g: '有馬達', fac: 'dock', cls: 2, price: 34000, w: 19, h: 39 },
    sail1: { name: '小帆船', desc: '一面三角帆', g: '帆船', fac: 'dock', cls: 3, price: 26000, w: 14, h: 24 },
    sail2: { name: '單桅帆船', desc: '木甲板、收起來的帆', g: '帆船', fac: 'dock', cls: 3, price: 37000, w: 15, h: 37 },
    sail3: { name: '雙體帆船', desc: '兩個船身、中間網子', g: '帆船', fac: 'dock', cls: 3, price: 50000, w: 22, h: 32 },
    sail4: { name: '戎克船', desc: '紅色竹骨帆', g: '帆船', fac: 'dock', cls: 3, price: 62000, w: 19, h: 39 },
    yacht1: { name: '白色遊艇', desc: '木甲板、日光甲板', g: '遊艇', fac: 'dock', cls: 4, price: 88000, w: 18, h: 46 },
    yacht2: { name: '深藍遊艇', desc: '深藍船身、金線', g: '遊艇', fac: 'dock', cls: 4, price: 110000, w: 18, h: 47 },
    yacht3: { name: '雙體遊艇', desc: '很寬、很穩', g: '遊艇', fac: 'dock', cls: 4, price: 130000, w: 27, h: 44 },
    yacht4: { name: '釣魚遊艇', desc: '塔架、兩根外伸竿', g: '遊艇', fac: 'dock', cls: 4, price: 160000, w: 27, h: 43 },
    show1: { name: '超級遊艇', desc: '直升機坪、按摩池、雷達球', g: '展示級', fac: 'dock', cls: 5, price: 360000, w: 27, h: 77 },   // 圖是 76 高（2026-11-26 重畫收窄），停車判斷照舊用 77：不然碼頭伍第 0 格也停得進
    show2: { name: '古董木船', desc: '1930 年代桃花心木遊艇', g: '展示級', fac: 'dock', cls: 5, price: 220000, w: 24, h: 63 },
    show3: { name: '古典三桅帆船', desc: '張開的方帆、雕花船尾', g: '展示級', fac: 'dock', cls: 5, price: 280000, w: 44, h: 74 },   // 圖是 38 寬（2026-11-26 重畫），停車判斷照舊用 44：不然碼頭伍第 0 格也停得進
    // 飛機、火箭（第三批）。火箭是立起來畫的：ax、ay 是圖裡的地面點，擺的時候對齊位子的底部中間；free 的不比大小（飄在天上的、火箭）
    fly1: { name: '熱氣球', desc: '紅白條紋', g: '小飛行器', fac: 'airfield', cls: 1, price: 5000, w: 35, h: 37, free: 1 },
    fly2: { name: '動力傘', desc: '背著螺旋槳飛', g: '小飛行器', fac: 'airfield', cls: 1, price: 8000, w: 32, h: 25 },
    fly3: { name: '超輕航機', desc: '布翼、小座艙', g: '小飛行器', fac: 'airfield', cls: 1, price: 15000, w: 33, h: 20 },
    fly4: { name: '滑翔機', desc: '超長的細翼、沒有引擎', g: '小飛行器', fac: 'airfield', cls: 1, price: 19000, w: 51, h: 28 },   // 圖是 53×32（2026-11-26 重畫），停機判斷照舊用 51×28：不然停哪一格會變
    fly5: { name: '自轉旋翼機', desc: '上面旋翼、後面推', g: '小飛行器', fac: 'airfield', cls: 1, price: 26000, w: 34, h: 31 },
    heli1: { name: '小直升機', desc: '圓泡泡艙', g: '直升機', fac: 'airfield', cls: 2, price: 48000, w: 31, h: 36 },
    heli2: { name: '藍色直升機', desc: '最常見的那種', g: '直升機', fac: 'airfield', cls: 2, price: 62000, w: 32, h: 42 },
    heli3: { name: '救援直升機', desc: '白紅橘、吊掛門', g: '直升機', fac: 'airfield', cls: 2, price: 79000, w: 35, h: 45 },
    heli4: { name: '商務直升機', desc: '黑金、五片旋翼', g: '直升機', fac: 'airfield', cls: 2, price: 97000, w: 30, h: 46 },   // 圖是 36×47（2026-11-26 旋翼加長），停機判斷照舊用 30×46：不然停哪一格會變
    heli5: { name: '雙旋翼直升機', desc: '前後兩組旋翼', g: '直升機', fac: 'airfield', cls: 2, price: 100000, w: 26, h: 47 },   // 圖是 30×49（2026-11-26 重畫），停機判斷照舊用 26×47：不然停哪一格會變
    prop1: { name: '小飛機', desc: '上單翼、白藍', g: '小飛機', fac: 'airfield', cls: 3, price: 88000, w: 35, h: 33 },
    prop2: { name: '水上飛機', desc: '兩根浮筒', g: '小飛機', fac: 'airfield', cls: 3, price: 110000, w: 35, h: 34 },
    prop3: { name: '特技飛機', desc: '下單翼、紅白格子', g: '小飛機', fac: 'airfield', cls: 3, price: 130000, w: 31, h: 31 },
    prop4: { name: '古董雙翼機', desc: '兩層翼、圓引擎罩', g: '小飛機', fac: 'airfield', cls: 3, price: 160000, w: 33, h: 33 },
    jet1: { name: '白色噴射機', desc: 'T 尾、後段引擎', g: '噴射機', fac: 'airfield', cls: 4, price: 220000, w: 40, h: 42 },
    jet2: { name: '深藍金線', desc: '深藍機身、金色 T 尾', g: '噴射機', fac: 'airfield', cls: 4, price: 250000, w: 43, h: 42 },
    jet3: { name: '消光黑金', desc: '消光黑、金色線', g: '噴射機', fac: 'airfield', cls: 4, price: 300000, w: 40, h: 44 },
    jet4: { name: '長程商務機', desc: '更長、翼尖小翼', g: '噴射機', fac: 'airfield', cls: 4, price: 360000, w: 47, h: 50 },
    airshow1: { name: '私人豪華客機', desc: '四顆引擎、雙層前段、朱色小翼、金色線、尾翼徽章', g: '展示級', fac: 'airfield', cls: 5, price: 630000, w: 70, h: 74 },
    airshow2: { name: '古典飛行艇', desc: '1930 年代、拋光銀色船身、四顆星形引擎、翼下浮筒', g: '展示級', fac: 'airfield', cls: 5, price: 440000, w: 74, h: 65 },
    airshow3: { name: '豪華飛艇', desc: '雪茄形、金環、朱色尾翼、上面玻璃觀景台；在天上飄', g: '展示級', fac: 'airfield', cls: 5, price: 540000, w: 45, h: 102, free: 1 },
    rks1: { name: '入門探空火箭', desc: '白身朱鼻、三片尾翼；最便宜', g: '小型（探空）', fac: 'launchpad', cls: 1, price: 79000, w: 13, h: 34, ax: 5, ay: 31, free: 1 },
    rks2: { name: '雙節探空火箭', desc: '下面一節推完會掉、上面再飛', g: '小型（探空）', fac: 'launchpad', cls: 1, price: 93000, w: 17, h: 43, ax: 7, ay: 39, free: 1 },
    rks3: { name: '氣象探空火箭', desc: '頭上有天線、儀器艙兩個小窗', g: '小型（探空）', fac: 'launchpad', cls: 1, price: 100000, w: 15, h: 41, ax: 5, ay: 37, free: 1 },
    rks4: { name: '黑白方格探空火箭', desc: '經典的黑白方格塗裝', g: '小型（探空）', fac: 'launchpad', cls: 1, price: 120000, w: 17, h: 39, ax: 7, ay: 35, free: 1 },
    rks5: { name: '朱漆探空火箭', desc: '「絆號」：全身朱色、金色鼻錐', g: '小型（探空）', fac: 'launchpad', cls: 1, price: 140000, w: 15, h: 40, ax: 5, ay: 36, free: 1 },
    rkm1: { name: '標準運載火箭', desc: '兩顆小推進器、有舷窗', g: '中型（運載）', fac: 'launchpad', cls: 2, price: 180000, w: 30, h: 78, ax: 8, ay: 69, free: 1 },
    rkm2: { name: '大整流罩運載火箭', desc: '頭特別大，裝得下大衛星', g: '中型（運載）', fac: 'launchpad', cls: 2, price: 220000, w: 30, h: 79, ax: 8, ay: 70, free: 1 },
    rkm3: { name: '可回收運載火箭', desc: '柵格翼＋收起來的降落腳，底部燒黑', g: '中型（運載）', fac: 'launchpad', cls: 2, price: 250000, w: 28, h: 81, ax: 7, ay: 72, free: 1 },
    rkm4: { name: '橘槽運載火箭', desc: '橘色燃料槽、白色推進器', g: '中型（運載）', fac: 'launchpad', cls: 2, price: 280000, w: 30, h: 80, ax: 8, ay: 71, free: 1 },
    rkm5: { name: '夜空藍運載火箭', desc: '深藍配金環、金鼻錐', g: '中型（運載）', fac: 'launchpad', cls: 2, price: 310000, w: 30, h: 76, ax: 8, ay: 67, free: 1 },
    rkl1: { name: '四推進器重型火箭', desc: '發射台參階那一枚；後面還有兩顆推進器', g: '大型（重型）', fac: 'launchpad', cls: 3, price: 360000, w: 41, h: 115, ax: 14, ay: 104, free: 1 },
    rkl2: { name: '三芯重型火箭', desc: '三根一樣的芯並排，兩邊會飛回來降落', g: '大型（重型）', fac: 'launchpad', cls: 3, price: 420000, w: 42, h: 116, ax: 15, ay: 105, free: 1 },
    rkl3: { name: '多節重型火箭', desc: '三節一路變細、黑白方格；最高', g: '大型（重型）', fac: 'launchpad', cls: 3, price: 480000, w: 37, h: 121, ax: 11, ay: 110, free: 1 },
    rkl4: { name: '太空梭', desc: '橘色大燃料槽＋兩根推進器，三角翼', g: '大型（重型）', fac: 'launchpad', cls: 3, price: 530000, w: 41, h: 106, ax: 13, ay: 95, free: 1 },
    rkl5: { name: '金箔重型火箭', desc: '上段包金箔、金鼻錐；重型裡最貴', g: '大型（重型）', fac: 'launchpad', cls: 3, price: 570000, w: 39, h: 113, ax: 12, ay: 102, free: 1 },
  };
  const VEH_KEYS = Object.keys(VEH);

  // ---------- 屋內（第四批） ----------
  // 家具：furniture.html 的 40 款（tools/xiaodao/dump_furniture.js 畫成 assets/xiaodao/furn.png；colors[].d 是白天那張在圖裡的 [x, y, 寬, 高]，nt 是晚上亮燈那張）
  // w、h 是占幾格（一格 10 顆）；kind：four 四個方向、two 直放橫放、one 不用轉、wall 貼牆（自動面向房間；有 free 的可以不貼牆、不貼時四個方向自己轉，2026-12-04）、pic 掛牆（北牆，2026-12-04 起西牆也可以）、rug 地板層（可以轉）、rugone 地板層
  // 豪華的要先有洋房（企劃書：四柱床要先有洋房）
  const FURN = {
    bed1: { name: '單人木床', cat: '床', tier: '平價', note: '', w: 2, h: 4, kind: 'four', price: 1500, colors: [{ n: '淺木・藍', sw: '#6f8fa8', d: [0,0,20,40] },{ n: '胡桃木・綠', sw: '#7a9a55', d: [21,0,20,40] },{ n: '白・米', sw: '#d8c7a8', d: [42,0,20,40] }] },
    bed2: { name: '雙人床', cat: '床', tier: '高級', note: '', w: 3, h: 4, kind: 'four', price: 9000, colors: [{ n: '胡桃木・朱', sw: '#b33a2f', d: [63,0,30,40] },{ n: '淺木・深藍', sw: '#2f4166', d: [94,0,30,40] },{ n: '白・灰', sw: '#8e9396', d: [125,0,30,40] }] },
    bed3: { name: '四柱床', cat: '床', tier: '豪華', note: '', w: 4, h: 4, kind: 'four', price: 120000, colors: [{ n: '胡桃木・金', sw: '#c9a24a', d: [156,0,40,40] },{ n: '黑・朱', sw: '#b33a2f', d: [197,0,40,40] },{ n: '白・米', sw: '#d8c7a8', d: [238,0,40,40] }] },
    lamp1: { name: '床頭櫃', cat: '燈', tier: '平價', note: '附小燈', w: 1, h: 1, kind: 'wall', free: 1, price: 600, colors: [{ n: '淺木', sw: '#c48d5c', d: [279,0,10,10], nt: [290,0,10,10] },{ n: '胡桃木', sw: '#8a5a34', d: [301,0,10,10], nt: [312,0,10,10] },{ n: '白', sw: '#efe9df', d: [323,0,10,10], nt: [334,0,10,10] }] },
    lamp2: { name: '立燈', cat: '燈', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '米', sw: '#d8c7a8', d: [345,0,10,10], nt: [356,0,10,10] },{ n: '灰', sw: '#8e9396', d: [367,0,10,10], nt: [378,0,10,10] },{ n: '朱', sw: '#b33a2f', d: [389,0,10,10], nt: [400,0,10,10] }] },
    lamp3: { name: '弧形落地燈', cat: '燈', tier: '高級', note: '', w: 2, h: 2, kind: 'one', price: 6000, colors: [{ n: '米', sw: '#d8c7a8', d: [411,0,20,20], nt: [432,0,20,20] },{ n: '金', sw: '#c9a24a', d: [453,0,20,20], nt: [474,0,20,20] },{ n: '灰', sw: '#8e9396', d: [0,41,20,20], nt: [21,41,20,20] }] },
    store1: { name: '雙門衣櫃', cat: '收納', tier: '平價', note: '', w: 2, h: 1, kind: 'wall', price: 1500, colors: [{ n: '淺木', sw: '#c48d5c', d: [42,41,20,10] },{ n: '胡桃木', sw: '#8a5a34', d: [63,41,20,10] },{ n: '白', sw: '#efe9df', d: [84,41,20,10] }] },
    store2: { name: '三門大衣櫃', cat: '收納', tier: '高級', note: '中間是鏡子', w: 3, h: 1, kind: 'wall', price: 12000, colors: [{ n: '胡桃木', sw: '#8a5a34', d: [105,41,30,10] },{ n: '白', sw: '#efe9df', d: [136,41,30,10] },{ n: '黑', sw: '#3d4246', d: [167,41,30,10] }] },
    store3: { name: '矮書櫃', cat: '收納', tier: '平價', note: '', w: 2, h: 1, kind: 'wall', free: 1, price: 1200, colors: [{ n: '淺木', sw: '#c48d5c', d: [198,41,20,10] },{ n: '胡桃木', sw: '#8a5a34', d: [219,41,20,10] },{ n: '黑', sw: '#3d4246', d: [240,41,20,10] }] },
    store4: { name: '整面書牆', cat: '收納', tier: '高級', note: '', w: 3, h: 1, kind: 'wall', price: 13000, colors: [{ n: '胡桃木', sw: '#8a5a34', d: [261,41,30,10] },{ n: '黑', sw: '#3d4246', d: [292,41,30,10] },{ n: '白', sw: '#efe9df', d: [323,41,30,10] }] },
    store5: { name: '玻璃小櫃', cat: '收納', tier: '平價', note: '展示櫃', w: 2, h: 1, kind: 'wall', free: 1, price: 2000, colors: [{ n: '淺木', sw: '#c48d5c', d: [354,41,20,10] },{ n: '胡桃木', sw: '#8a5a34', d: [375,41,20,10] },{ n: '黑', sw: '#3d4246', d: [396,41,20,10] }] },
    store6: { name: '金框大展示櫃', cat: '收納', tier: '豪華', note: '展示櫃', w: 3, h: 1, kind: 'wall', price: 80000, colors: [{ n: '原色', sw: '#9a6a40', d: [417,41,30,10] }] },
    table1: { name: '木書桌', cat: '桌椅', tier: '平價', note: '附檯燈', w: 3, h: 1, kind: 'four', price: 1500, colors: [{ n: '淺木', sw: '#c48d5c', d: [448,41,30,10], nt: [479,41,30,10] },{ n: '胡桃木', sw: '#8a5a34', d: [0,62,30,10], nt: [31,62,30,10] },{ n: '白', sw: '#efe9df', d: [62,62,30,10], nt: [93,62,30,10] }] },
    table2: { name: '電腦桌', cat: '桌椅', tier: '高級', note: '螢幕鍵盤', w: 3, h: 1, kind: 'four', price: 8000, colors: [{ n: '黑', sw: '#3d4246', d: [124,62,30,10], nt: [155,62,30,10] },{ n: '白', sw: '#efe9df', d: [186,62,30,10], nt: [217,62,30,10] },{ n: '胡桃木', sw: '#8a5a34', d: [248,62,30,10], nt: [279,62,30,10] }] },
    table3: { name: '木椅凳', cat: '桌椅', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 500, colors: [{ n: '淺木', sw: '#c48d5c', d: [310,62,10,10] },{ n: '胡桃木', sw: '#8a5a34', d: [321,62,10,10] },{ n: '黑', sw: '#3d4246', d: [332,62,10,10] }] },
    table4: { name: '靠背椅', cat: '桌椅', tier: '高級', note: '', w: 1, h: 1, kind: 'four', price: 4500, colors: [{ n: '淺木・朱', sw: '#b33a2f', d: [343,62,10,10] },{ n: '胡桃木・綠', sw: '#7a9a55', d: [354,62,10,10] },{ n: '黑・米', sw: '#d8c7a8', d: [365,62,10,10] }] },
    table5: { name: '木茶几', cat: '桌椅', tier: '平價', note: '', w: 2, h: 1, kind: 'two', price: 1000, colors: [{ n: '淺木', sw: '#c48d5c', d: [376,62,20,10] },{ n: '胡桃木', sw: '#8a5a34', d: [397,62,20,10] },{ n: '白', sw: '#efe9df', d: [418,62,20,10] }] },
    table6: { name: '玻璃茶几', cat: '桌椅', tier: '高級', note: '', w: 3, h: 2, kind: 'two', price: 7000, colors: [{ n: '胡桃木', sw: '#8a5a34', d: [439,62,30,20] },{ n: '黑', sw: '#3d4246', d: [470,62,30,20] },{ n: '淺木', sw: '#c48d5c', d: [0,83,30,20] }] },
    table7: { name: '四人方桌', cat: '桌椅', tier: '平價', note: '', w: 4, h: 4, kind: 'one', price: 2000, colors: [{ n: '淺木', sw: '#c48d5c', d: [31,83,40,40] },{ n: '胡桃木', sw: '#8a5a34', d: [72,83,40,40] },{ n: '白', sw: '#efe9df', d: [113,83,40,40] }] },
    table8: { name: '六人長桌', cat: '桌椅', tier: '高級', note: '', w: 6, h: 4, kind: 'two', price: 15000, colors: [{ n: '胡桃木', sw: '#8a5a34', d: [154,83,60,40] },{ n: '淺木', sw: '#c48d5c', d: [215,83,60,40] },{ n: '黑', sw: '#3d4246', d: [276,83,60,40] }] },
    sofa1: { name: '布單人椅', cat: '沙發', tier: '平價', note: '', w: 1, h: 1, kind: 'four', price: 1200, colors: [{ n: '綠', sw: '#7a9a55', d: [337,83,10,10] },{ n: '米', sw: '#d8c7a8', d: [348,83,10,10] },{ n: '藍', sw: '#6f8fa8', d: [359,83,10,10] }] },
    sofa2: { name: '高背扶手椅', cat: '沙發', tier: '豪華', note: '', w: 2, h: 2, kind: 'four', price: 50000, colors: [{ n: '朱', sw: '#b33a2f', d: [370,83,20,20] },{ n: '深藍', sw: '#2f4166', d: [391,83,20,20] },{ n: '皮革咖啡', sw: '#7c4a2a', d: [412,83,20,20] }] },
    sofa3: { name: '雙人布沙發', cat: '沙發', tier: '平價', note: '', w: 3, h: 2, kind: 'four', price: 2000, colors: [{ n: '米', sw: '#d8c7a8', d: [433,83,30,20] },{ n: '藍', sw: '#6f8fa8', d: [464,83,30,20] },{ n: '綠', sw: '#7a9a55', d: [0,124,30,20] }] },
    sofa4: { name: '三人皮沙發', cat: '沙發', tier: '高級', note: '', w: 5, h: 2, kind: 'four', price: 12000, colors: [{ n: '皮革咖啡', sw: '#7c4a2a', d: [31,124,50,20] },{ n: '灰', sw: '#8e9396', d: [82,124,50,20] },{ n: '深藍', sw: '#2f4166', d: [133,124,50,20] }] },
    sofa5: { name: 'L 型沙發', cat: '沙發', tier: '豪華', note: '', w: 5, h: 4, kind: 'four', price: 160000, colors: [{ n: '灰', sw: '#8e9396', d: [184,124,50,40] },{ n: '米', sw: '#d8c7a8', d: [235,124,50,40] },{ n: '深藍', sw: '#2f4166', d: [286,124,50,40] }] },
    tv1: { name: '小電視櫃', cat: '電視', tier: '平價', note: '', w: 3, h: 1, kind: 'wall', free: 1, price: 1800, colors: [{ n: '淺木', sw: '#c48d5c', d: [337,124,30,10] },{ n: '胡桃木', sw: '#8a5a34', d: [368,124,30,10] },{ n: '白', sw: '#efe9df', d: [399,124,30,10] }] },
    tv2: { name: '大電視＋音響', cat: '電視', tier: '豪華', note: '', w: 5, h: 1, kind: 'wall', free: 1, price: 90000, colors: [{ n: '黑', sw: '#3d4246', d: [430,124,50,10] },{ n: '胡桃木', sw: '#8a5a34', d: [0,165,50,10] },{ n: '白', sw: '#efe9df', d: [51,165,50,10] }] },
    rug1: { name: '長方地毯', cat: '地毯', tier: '高級', note: '地板層', w: 6, h: 4, kind: 'rug', price: 6000, colors: [{ n: '朱', sw: '#b33a2f', d: [102,165,60,40] },{ n: '深藍', sw: '#2f4166', d: [163,165,60,40] },{ n: '綠', sw: '#7a9a55', d: [224,165,60,40] }] },
    rug2: { name: '圓地毯', cat: '地毯', tier: '平價', note: '地板層', w: 4, h: 4, kind: 'rugone', price: 1500, colors: [{ n: '深藍', sw: '#2f4166', d: [285,165,40,40] },{ n: '米', sw: '#d8c7a8', d: [326,165,40,40] },{ n: '朱', sw: '#b33a2f', d: [367,165,40,40] }] },
    rug3: { name: '走道長毯', cat: '地毯', tier: '平價', note: '地板層', w: 2, h: 6, kind: 'rug', price: 1200, colors: [{ n: '朱', sw: '#b33a2f', d: [408,165,20,60] },{ n: '藍', sw: '#6f8fa8', d: [429,165,20,60] },{ n: '米', sw: '#d8c7a8', d: [450,165,20,60] }] },
    plant1: { name: '小盆栽', cat: '盆栽', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 500, colors: [{ n: '原色', sw: '#9a6a40', d: [471,165,10,10] }] },
    plant2: { name: '小橘子樹', cat: '盆栽', tier: '高級', note: '', w: 1, h: 1, kind: 'one', price: 5000, colors: [{ n: '原色', sw: '#9a6a40', d: [482,165,10,10] }] },
    plant3: { name: '龜背芋', cat: '盆栽', tier: '高級', note: '', w: 2, h: 2, kind: 'one', price: 6000, colors: [{ n: '原色', sw: '#9a6a40', d: [0,226,20,20] }] },
    kitchen1: { name: '流理台', cat: '廚房', tier: '平價', note: '靠牆', w: 3, h: 1, kind: 'wall', price: 1500, colors: [{ n: '原色', sw: '#9a6a40', d: [21,226,30,10] }] },
    kitchen2: { name: '水槽', cat: '廚房', tier: '平價', note: '靠牆', w: 1, h: 1, kind: 'wall', price: 800, colors: [{ n: '原色', sw: '#9a6a40', d: [52,226,10,10] }] },
    kitchen3: { name: '瓦斯爐', cat: '廚房', tier: '平價', note: '靠牆', w: 1, h: 1, kind: 'wall', price: 1000, colors: [{ n: '原色', sw: '#9a6a40', d: [63,226,10,10] }] },
    kitchen4: { name: '單門冰箱', cat: '廚房', tier: '平價', note: '', w: 1, h: 1, kind: 'wall', price: 1800, colors: [{ n: '白', sw: '#efe9df', d: [74,226,10,10] },{ n: '黑', sw: '#3d4246', d: [85,226,10,10] },{ n: '淺木', sw: '#c48d5c', d: [96,226,10,10] }] },
    kitchen5: { name: '雙門大冰箱', cat: '廚房', tier: '高級', note: '', w: 2, h: 1, kind: 'wall', price: 9000, colors: [{ n: '白', sw: '#efe9df', d: [107,226,20,10] },{ n: '黑', sw: '#3d4246', d: [128,226,20,10] }] },
    pic1: { name: '風景畫', cat: '掛畫', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 1500, colors: [{ n: '原色', sw: '#9a6a40', d: [149,226,20,16] }] },
    pic2: { name: '浣熊大王肖像', cat: '掛畫', tier: '高級', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 8000, colors: [{ n: '原色', sw: '#9a6a40', d: [170,226,10,16] }] },
    // 2026-12-03 家具擴增・一般款 15 件（使用者：「先擴增一般款」，節慶限定之後再設計）：沒有 furn.png 的拼圖（d），審稿後加粉紅、奶茶、薰衣草（妹妹要的），斜看照 xiaodao-iso.js 的 build() 畫，平面圖用色塊代替
    bed4: { name: '上下舖', cat: '床', tier: '高級', note: '上下兩層', w: 2, h: 4, kind: 'four', price: 8500, colors: [{ n: '淺木・藍', sw: '#6f8fa8' },{ n: '白・綠', sw: '#7a9a55' },{ n: '胡桃木・朱', sw: '#b33a2f' },{ n: '白・粉紅', sw: '#e3a3b1' },{ n: '淺木・奶茶', sw: '#c9a98a' },{ n: '白・薰衣草', sw: '#a99cc9' }] },
    lamp4: { name: '和紙立燈', cat: '燈', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '淺木・米', sw: '#d8c7a8' },{ n: '胡桃木・米', sw: '#d8c7a8' },{ n: '黑・米', sw: '#d8c7a8' }] },
    store7: { name: '五斗櫃', cat: '收納', tier: '平價', note: '', w: 2, h: 1, kind: 'wall', free: 1, price: 1600, colors: [{ n: '淺木', sw: '#c48d5c' },{ n: '胡桃木', sw: '#8a5a34' },{ n: '白', sw: '#efe9df' }] },
    store8: { name: '衣帽架', cat: '收納', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '淺木・米', sw: '#d8c7a8' },{ n: '胡桃木・綠', sw: '#7a9a55' },{ n: '黑・灰', sw: '#8e9396' }] },
    table9: { name: '搖椅', cat: '桌椅', tier: '高級', note: '', w: 1, h: 2, kind: 'four', price: 5000, colors: [{ n: '淺木・米', sw: '#d8c7a8' },{ n: '胡桃木・綠', sw: '#7a9a55' },{ n: '白・藍', sw: '#6f8fa8' },{ n: '淺木・粉紅', sw: '#e3a3b1' },{ n: '胡桃木・奶茶', sw: '#c9a98a' },{ n: '白・薰衣草', sw: '#a99cc9' }] },
    table10: { name: '梳妝台', cat: '桌椅', tier: '高級', note: '附鏡子', w: 2, h: 1, kind: 'wall', price: 7500, colors: [{ n: '白', sw: '#efe9df' },{ n: '淺木', sw: '#c48d5c' },{ n: '胡桃木', sw: '#8a5a34' }] },
    sofa6: { name: '懶骨頭', cat: '沙發', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '藍', sw: '#6f8fa8' },{ n: '綠', sw: '#7a9a55' },{ n: '米', sw: '#d8c7a8' },{ n: '灰', sw: '#8e9396' },{ n: '粉紅', sw: '#e3a3b1' },{ n: '奶茶', sw: '#c9a98a' },{ n: '薰衣草', sw: '#a99cc9' }] },
    tv3: { name: '映像管電視', cat: '電視', tier: '高級', note: '附遊戲機', w: 2, h: 1, kind: 'wall', free: 1, price: 6500, colors: [{ n: '胡桃木', sw: '#8a5a34' },{ n: '淺木', sw: '#c48d5c' }] },
    rug4: { name: '榻榻米墊', cat: '地毯', tier: '平價', note: '地板層', w: 3, h: 2, kind: 'rug', price: 1800, colors: [{ n: '原色・黑', sw: '#3d4246' },{ n: '原色・綠', sw: '#7a9a55' },{ n: '原色・朱', sw: '#b33a2f' }] },
    plant4: { name: '仙人掌三兄弟', cat: '盆栽', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '原色', sw: '#9a6a40' }] },
    plant5: { name: '天堂鳥', cat: '盆栽', tier: '高級', note: '', w: 2, h: 2, kind: 'one', price: 5500, colors: [{ n: '原色', sw: '#9a6a40' }] },
    kitchen6: { name: '咖啡吧檯', cat: '廚房', tier: '高級', note: '', w: 2, h: 1, kind: 'wall', free: 1, price: 9500, colors: [{ n: '胡桃木', sw: '#8a5a34' },{ n: '白', sw: '#efe9df' },{ n: '黑', sw: '#3d4246' }] },
    pic3: { name: '掛鐘', cat: '掛畫', tier: '平價', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 1000, colors: [{ n: '原色', sw: '#8a5a36' },{ n: '白', sw: '#ece7dc' },{ n: '粉紅', sw: '#e3a3b1' }] },
    pic4: { name: '圓鏡', cat: '掛畫', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 1200, colors: [{ n: '金', sw: '#d4a83c' },{ n: '白', sw: '#ece7dc' },{ n: '粉紅', sw: '#e3a3b1' }] },
    music1: { name: '平台鋼琴', cat: '樂器', tier: '豪華', note: '', w: 3, h: 3, kind: 'four', price: 150000, colors: [{ n: '黑', sw: '#3d4246' },{ n: '白', sw: '#efe9df' }] },
    // 2026-12-04 一般家具擴充（使用者：一般款、全年都賣，53 件＋8 款壁紙地板，分五批做）：furn2 是第幾批；還沒上線，xiaodao.html 的 FURN2_ON 沒打開時商店看不到（後端照樣認得，上線前要貼新的 XiaodaoRules.gs）
    // 第 1 批：新分類「浴室」「寵物」「老家」
    bath1: { name: '洗手台', cat: '浴室', furn2: 1, tier: '平價', note: '靠牆・圓鏡加小檯面', w: 1, h: 1, kind: 'wall', price: 900, colors: [{ n: '白', sw: '#efe9df' },{ n: '淺木', sw: '#c48d5c' },{ n: '胡桃木', sw: '#8a5a34' }] },
    bath2: { name: '馬桶', cat: '浴室', furn2: 1, tier: '平價', note: '靠牆', w: 1, h: 1, kind: 'wall', price: 700, colors: [{ n: '蓋上', sw: '#f3efe6' },{ n: '掀開', sw: '#a9cfd9' }] },
    bath3: { name: '淋浴間', cat: '浴室', furn2: 1, tier: '高級', note: '靠牆・霧面玻璃門', w: 2, h: 2, kind: 'wall', price: 6500, colors: [{ n: '銀框', sw: '#c3c8c9' },{ n: '黑框', sw: '#3d4246' },{ n: '金框', sw: '#c9a24a' }] },
    bath4: { name: '貓腳浴缸', cat: '浴室', furn2: 1, tier: '高級', note: '白瓷、金色貓腳', w: 3, h: 2, kind: 'four', price: 12000, colors: [{ n: '白', sw: '#f3efe6' },{ n: '粉紅', sw: '#e3a3b1' },{ n: '墨綠', sw: '#3f5a4a' }] },
    bath5: { name: '檜木泡澡桶', cat: '浴室', furn2: 1, tier: '豪華', note: '晚上冒熱氣', w: 2, h: 2, kind: 'one', price: 68000, colors: [{ n: '原色', sw: '#e0c08a' }] },
    pet1: { name: '貓跳台', cat: '寵物', furn2: 1, tier: '高級', note: '三層・頂上睡著一隻店貓', w: 2, h: 2, kind: 'four', price: 5800, colors: [{ n: '米', sw: '#ddd0b4' },{ n: '灰', sw: '#8f8c87' },{ n: '粉紅', sw: '#e3a3b1' }] },
    pet2: { name: '狗屋', cat: '寵物', furn2: 1, tier: '平價', note: '紅屋頂・門口一個碗', w: 2, h: 2, kind: 'four', price: 1800, colors: [{ n: '原木', sw: '#c9a072' },{ n: '白', sw: '#efe9df' },{ n: '藍', sw: '#7d9cbd' }] },
    pet3: { name: '鳥籠架', cat: '寵物', furn2: 1, tier: '高級', note: '金籠裡一隻黃鳥、白籠裡一隻藍鳥', w: 1, h: 1, kind: 'one', price: 4800, colors: [{ n: '金', sw: '#d4a83c' },{ n: '白', sw: '#efe9df' }] },
    old1: { name: '紅色塑膠椅', cat: '老家', furn2: 1, tier: '平價', note: '辦桌那種', w: 1, h: 1, kind: 'one', price: 200, colors: [{ n: '一張', sw: '#c8302a' },{ n: '疊成一疊', sw: '#a8281f' }] },
    old2: { name: '辦桌圓桌', cat: '老家', furn2: 1, tier: '平價', note: '辦桌那種・鋪塑膠桌巾、中間一個轉盤', w: 3, h: 3, kind: 'one', price: 800, colors: [{ n: '紅', sw: '#c8302a' },{ n: '粉紅', sw: '#e88f9c' },{ n: '白', sw: '#f3efe6' }] },
    old3: { name: '大同電鍋', cat: '老家', furn2: 1, tier: '平價', note: '放在小板凳上', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '綠', sw: '#86b394' },{ n: '紅', sw: '#c8432f' }] },
    old4: { name: '神明桌', cat: '老家', furn2: 1, tier: '高級', note: '靠牆・紅燈、香爐，晚上紅光', w: 3, h: 1, kind: 'wall', price: 13000, colors: [{ n: '紅木', sw: '#7a3226' },{ n: '原木', sw: '#a8784a' }] },
    old5: { name: '老式電風扇', cat: '老家', furn2: 1, tier: '平價', note: '藍色扇葉', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '米白', sw: '#ece4d0' },{ n: '淺綠', sw: '#a8c8b0' }] },
    // 第 2 批：新分類「娛樂」＋電視 4 款
    ent1: { name: '夾娃娃機', cat: '娛樂', furn2: 2, tier: '高級', note: '裡面塞滿茱莉鴨・晚上會亮', w: 1, h: 1, kind: 'four', price: 9800, colors: [{ n: '粉紅', sw: '#e88aa8' },{ n: '藍', sw: '#6fa0d8' }] },
    ent2: { name: '扭蛋機', cat: '娛樂', furn2: 2, tier: '平價', note: '一顆顆彩色扭蛋', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '紅', sw: '#c8302a' }] },
    ent3: { name: '大型電玩機台', cat: '娛樂', furn2: 2, tier: '高級', note: '螢幕晚上會亮', w: 1, h: 1, kind: 'four', price: 12000, colors: [{ n: '黑', sw: '#3d4246' },{ n: '紅', sw: '#b33a2f' }] },
    ent4: { name: '桌上足球', cat: '娛樂', furn2: 2, tier: '高級', note: '', w: 2, h: 1, kind: 'two', price: 8500, colors: [{ n: '原木', sw: '#b07f50' },{ n: '黑', sw: '#3d4246' }] },
    ent5: { name: '撞球台', cat: '娛樂', furn2: 2, tier: '豪華', note: '綠色檯面', w: 4, h: 3, kind: 'two', price: 88000, colors: [{ n: '胡桃木', sw: '#8a5a34' },{ n: '黑', sw: '#3d4246' }] },
    ent6: { name: '卡拉OK點唱機', cat: '娛樂', furn2: 2, tier: '高級', note: '附麥克風・晚上彩燈', w: 2, h: 1, kind: 'wall', free: 1, price: 11000, colors: [{ n: '胡桃木', sw: '#8a5a34' },{ n: '白', sw: '#efe9df' }] },
    tv4: { name: '投影機加布幕', cat: '電視', furn2: 2, tier: '豪華', note: '晚上布幕會亮', w: 4, h: 1, kind: 'wall', free: 1, price: 68000, colors: [{ n: '原色', sw: '#f3efe6' }] },
    tv5: { name: '升降捲軸電視', cat: '電視', furn2: 2, tier: '豪華', note: '螢幕從低櫃裡捲上來・晚上會亮', w: 5, h: 1, kind: 'wall', free: 1, price: 150000, colors: [{ n: '白', sw: '#efe9df' },{ n: '黑', sw: '#3d4246' }] },
    tv6: { name: '古董落地電視', cat: '電視', furn2: 2, tier: '豪華', note: '木箱四隻腳、兩扇拉門・映像管晚上會亮', w: 3, h: 1, kind: 'wall', free: 1, price: 98000, colors: [{ n: '柚木', sw: '#a8683a' },{ n: '胡桃木', sw: '#6e4228' }] },
    tv7: { name: '全息投影台', cat: '電視', furn2: 2, tier: '豪華', note: '圓底座上浮著一隻立體茱莉鴨・晚上會亮', w: 2, h: 2, kind: 'one', price: 188000, colors: [{ n: '銀白', sw: '#d6dadb' },{ n: '霧黑', sw: '#3d4246' }] },
    // 第 3 批：床 7 款＋燈 3 款
    bed5: { name: '和室被褥', cat: '床', furn2: 3, tier: '平價', note: '直接鋪在地上', w: 2, h: 4, kind: 'four', price: 1200, colors: [{ n: '藍', sw: '#5f80a8' },{ n: '綠', sw: '#7d9a8c' },{ n: '粉紅', sw: '#e3a3b1' }] },
    bed6: { name: '吊床', cat: '床', furn2: 3, tier: '高級', note: '兩根木柱', w: 3, h: 1, kind: 'two', price: 5500, colors: [{ n: '紅白條', sw: '#c8432f' },{ n: '藍白條', sw: '#4a7cc4' },{ n: '米', sw: '#ddd0b4' }] },
    bed7: { name: '閣樓床', cat: '床', furn2: 3, tier: '豪華', note: '上面睡、下面書桌', w: 3, h: 4, kind: 'four', price: 68000, colors: [{ n: '白', sw: '#efe9df' },{ n: '淺木', sw: '#c48d5c' },{ n: '黑', sw: '#5a5650' }] },
    bed8: { name: '雕花紅眠床', cat: '床', furn2: 3, tier: '豪華', note: '台灣古早大床・三面雕花、垂布簾・晚上簾子裡透暖光', w: 4, h: 4, kind: 'four', price: 168000, colors: [{ n: '朱漆', sw: '#a8322a' },{ n: '原木', sw: '#a8784a' }] },
    bed9: { name: '浣熊大王的國王床', cat: '床', furn2: 3, tier: '豪華', note: '床頭一頂大皇冠・紅披風當床罩', w: 4, h: 4, kind: 'four', price: 138000, colors: [{ n: '紅絨', sw: '#b33a2f' },{ n: '紫絨', sw: '#5a3a6a' }] },
    bed10: { name: '青江菜船長的船床', cat: '床', furn2: 3, tier: '豪華', note: '整張床是一艘小木船・船頭舵盤、床尾救生圈', w: 4, h: 4, kind: 'four', price: 128000, colors: [{ n: '海軍藍', sw: '#2f4166' },{ n: '原木', sw: '#b07f50' }] },
    bed11: { name: '雲朵雙人大床', cat: '床', furn2: 3, tier: '豪華', note: '雲朵床頭・堆滿枕頭・兩邊小床頭櫃', w: 4, h: 4, kind: 'four', price: 108000, colors: [{ n: '米白', sw: '#efe9df' },{ n: '奶茶', sw: '#c9a98a' },{ n: '灰藍', sw: '#8aa0b8' }] },
    lamp5: { name: '鹽燈', cat: '燈', furn2: 3, tier: '平價', note: '晚上透橘粉色暖光', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#f0a07a' }] },
    lamp6: { name: '熔岩燈', cat: '燈', furn2: 3, tier: '平價', note: '晚上泡泡會亮', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '橘紅', sw: '#e86a3a' },{ n: '紫', sw: '#a068c8' },{ n: '綠', sw: '#6ac87a' }] },
    lamp7: { name: '攝影三腳燈', cat: '燈', furn2: 3, tier: '高級', note: '晚上會亮', w: 1, h: 1, kind: 'one', price: 4800, colors: [{ n: '黑', sw: '#5a5650' },{ n: '白', sw: '#efe9df' }] },
    store9: { name: '鞋櫃', cat: '收納', furn2: 4, tier: '平價', note: '兩扇門・上面一雙球鞋', w: 2, h: 1, kind: 'wall', free: 1, price: 900, colors: [{ n: '白', sw: '#ece7dc' },{ n: '淺木', sw: '#c9a072' }] },
    store10: { name: '中藥百子櫃', cat: '收納', furn2: 4, tier: '高級', note: '一整面小抽屜・每格貼藥名小牌', w: 2, h: 1, kind: 'wall', price: 11000, colors: [{ n: '胡桃木', sw: '#8a5a36' },{ n: '原木', sw: '#b07f50' }] },
    store11: { name: '黑膠唱片櫃', cat: '收納', furn2: 4, tier: '高級', note: '格子裡塞滿唱片・上面一台唱盤', w: 2, h: 1, kind: 'wall', free: 1, price: 8800, colors: [{ n: '胡桃木', sw: '#8a5a36' },{ n: '白', sw: '#ece7dc' }] },
    table11: { name: '和室矮桌＋坐墊', cat: '桌椅', furn2: 4, tier: '平價', note: '四個坐墊・桌上一壺茶', w: 2, h: 2, kind: 'one', price: 1600, colors: [{ n: '原木配朱墊', sw: '#b33a2f' },{ n: '胡桃木配藍墊', sw: '#5f80a8' }] },
    table12: { name: '吧台高腳椅', cat: '桌椅', furn2: 4, tier: '平價', note: '可以轉的圓凳・腳踏圈', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '淺木', sw: '#c9a072' },{ n: '黑', sw: '#5a5650' }] },
    table13: { name: '電競椅', cat: '桌椅', furn2: 4, tier: '高級', note: '賽車高背・頭枕腰枕', w: 1, h: 1, kind: 'four', price: 7800, colors: [{ n: '黑紅', sw: '#c8432f' },{ n: '黑藍', sw: '#3f7fd0' },{ n: '粉白', sw: '#f0a8c0' }] },
    sofa7: { name: '藤編單人椅', cat: '沙發', furn2: 4, tier: '平價', note: '孔雀椅・扇形高背', w: 1, h: 1, kind: 'four', price: 1000, colors: [{ n: '米', sw: '#ddd0b4' },{ n: '綠', sw: '#7d9a8c' }] },
    sofa8: { name: '貴妃椅', cat: '沙發', furn2: 4, tier: '高級', note: '一邊捲起來的扶手・絨布拉扣', w: 3, h: 2, kind: 'four', price: 11000, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '深藍', sw: '#34476e' },{ n: '奶茶', sw: '#c9a98a' }] },
    sofa9: { name: '按摩椅', cat: '沙發', furn2: 4, tier: '豪華', note: '整張包起來的大椅子・小腿槽・遙控器', w: 2, h: 2, kind: 'four', price: 58000, colors: [{ n: '黑', sw: '#5a5650' },{ n: '香檳', sw: '#d8c4a0' }] },
    plant6: { name: '琴葉榕', cat: '盆栽', furn2: 4, tier: '高級', note: '提琴形的大葉子', w: 2, h: 2, kind: 'one', price: 5800, colors: [{ n: '原色', sw: '#3f7a3a' }] },
    plant7: { name: '多肉植物架', cat: '盆栽', furn2: 4, tier: '平價', note: '三層小木架・擺滿多肉', w: 2, h: 1, kind: 'wall', price: 1200, colors: [{ n: '原色', sw: '#b07f50' }] },
    plant8: { name: '發財樹', cat: '盆栽', furn2: 4, tier: '高級', note: '辮子樹幹・綁紅緞帶', w: 1, h: 1, kind: 'one', price: 6600, colors: [{ n: '原色', sw: '#4a8a3e' }] },
    kitchen7: { name: '微波爐小櫃', cat: '廚房', furn2: 5, tier: '平價', note: '小櫃子上一台微波爐・晚上時鐘亮綠光', w: 1, h: 1, kind: 'wall', price: 900, colors: [{ n: '白', sw: '#ece7dc' },{ n: '淺木', sw: '#c9a072' }] },
    kitchen8: { name: '烤箱', cat: '廚房', furn2: 5, tier: '平價', note: '復古小烤箱・裡面烤著餅乾・晚上爐燈亮', w: 1, h: 1, kind: 'wall', price: 1200, colors: [{ n: '奶油白', sw: '#efe6d0' },{ n: '薄荷綠', sw: '#a8d0c0' }] },
    kitchen9: { name: '中島', cat: '廚房', furn2: 5, tier: '豪華', note: '大理石檯面・水槽和一碗檸檬', w: 4, h: 2, kind: 'two', price: 72000, colors: [{ n: '白', sw: '#ece7dc' },{ n: '深藍', sw: '#34476e' },{ n: '胡桃木', sw: '#8a5a36' }] },
    pic5: { name: '軟木板照片牆', cat: '掛畫', furn2: 5, tier: '平價', note: '掛北牆・釘滿拍立得', w: 2, h: 0, kind: 'pic', price: 800, colors: [{ n: '原色', sw: '#c49a64' }] },
    pic6: { name: '手撕日曆', cat: '掛畫', furn2: 5, tier: '平價', note: '掛北牆・今天是 27 號', w: 1, h: 0, kind: 'pic', price: 300, colors: [{ n: '原色', sw: '#c8322a' }] },
    pic7: { name: '霓虹燈招牌「丼」', cat: '掛畫', furn2: 5, tier: '高級', note: '掛北牆・晚上發光', w: 2, h: 0, kind: 'pic', price: 6800, colors: [{ n: '粉紅', sw: '#ff5c94' },{ n: '青', sw: '#5ce8ff' }] },
    music2: { name: '吉他架', cat: '樂器', furn2: 5, tier: '平價', note: '架上一把木吉他', w: 1, h: 1, kind: 'one', price: 1800, colors: [{ n: '原木', sw: '#d8a85e' },{ n: '日落色', sw: '#c8682a' }] },
    music3: { name: '爵士鼓', cat: '樂器', furn2: 5, tier: '高級', note: '大鼓、小鼓、通鼓、銅鈸・鼓椅', w: 2, h: 2, kind: 'four', price: 14000, colors: [{ n: '紅', sw: '#b8322a' },{ n: '黑', sw: '#5a5650' },{ n: '白珍珠', sw: '#ece7dc' }] },
    // 2026-12-07 屏風一批（Evan：跟一般家具一樣全年都賣，商店新開「屏風」分類；季節的梅花屏風、彩雲屏風留在季節限定）：screen: 1，還沒開賣
    //   開賣的開關：網頁 xiaodao.html 的 SCREEN_ON、後端 Code.gs 的 SCREEN_OPEN；沒開賣時網頁和後端都設 FURN[k].closed（furnInfo 回「還沒開賣」）。四個方向都能轉、可以放房間中間當隔間（背面也畫）
    scr1: { name: '和紙格子屏風', cat: '屏風', screen: 1, tier: '平價', note: '三扇・晚上後面有燈會透光', w: 2, h: 1, kind: 'four', price: 3200, colors: [{ n: '原木', sw: '#c9a072' }] },
    scr2: { name: '竹簾屏風', cat: '屏風', screen: 1, tier: '平價', note: '細竹條串起來・有一點透', w: 2, h: 1, kind: 'four', price: 2400, colors: [{ n: '枯竹', sw: '#d6bf8a' },{ n: '焦糖竹', sw: '#b8834a' }] },
    scr3: { name: '布簾屏風', cat: '屏風', screen: 1, tier: '平價', note: '鐵管架掛一塊布簾，像試衣間借來的', w: 2, h: 1, kind: 'four', price: 1800, colors: [{ n: '米白', sw: '#ece4d0' },{ n: '條紋', sw: '#7d9cbd' },{ n: '碎花', sw: '#e3a3b1' }] },
    scr4: { name: '北歐木條屏風', cat: '屏風', screen: 1, tier: '高級', note: '直立的木條，擋了等於沒擋', w: 2, h: 1, kind: 'four', price: 6500, colors: [{ n: '淺橡木', sw: '#d8b98a' }] },
    scr5: { name: '植栽屏風', cat: '屏風', screen: 1, tier: '高級', note: '木格柵爬滿藤蔓・架上一格格小盆栽', w: 2, h: 1, kind: 'four', price: 9800, colors: [{ n: '原木', sw: '#b07f50' }] },
    scr6: { name: '中式雕花屏風', cat: '屏風', screen: 1, tier: '高級', note: '四扇，上半鏤空窗花', w: 3, h: 1, kind: 'four', price: 28000, colors: [{ n: '紫檀', sw: '#66382e' }] },
    scr7: { name: '絆字書法屏風', cat: '屏風', screen: 1, tier: '高級', note: '白底大墨字・一顆朱印', w: 2, h: 1, kind: 'four', price: 18000, colors: [{ n: '墨框', sw: '#3a332c' },{ n: '原木框', sw: '#a8784a' }] },
    scr8: { name: '27 樓夜景屏風', cat: '屏風', screen: 1, tier: '豪華', note: '把 27 樓的夜景搬回島上，晚上窗戶會亮', w: 3, h: 1, kind: 'four', price: 45000, colors: [{ n: '原色', sw: '#2f4166' }] },
    scr9: { name: '金箔屏風', cat: '屏風', screen: 1, tier: '豪華', note: '金底上一道流水，太亮了，晚上關燈還在反光', w: 3, h: 1, kind: 'four', price: 120000, colors: [{ n: '原色', sw: '#d4a83c' }] },
    scr10: { name: '霧面玻璃屏風', cat: '屏風', screen: 1, tier: '豪華', note: '黑鐵框，看得到人影，看不到在幹嘛', w: 2, h: 1, kind: 'four', price: 38000, colors: [{ n: '原色', sw: '#3a3530' }] },
    scr11: { name: '前夫止步屏風', cat: '屏風', screen: 1, tier: '平價', note: '大大寫著前夫止步，前夫照樣有鑰匙', w: 2, h: 1, kind: 'four', price: 1999, colors: [{ n: '原色', sw: '#f4eee0' }] },
    scr12: { name: '換衣屏風', cat: '屏風', screen: 1, tier: '高級', note: '上面搭著你衣櫃裡的衣服，像有人剛換好', w: 2, h: 1, kind: 'four', price: 5800, colors: [{ n: '胡桃木', sw: '#8a5a36' },{ n: '淺木', sw: '#c9a072' }] },
    // 2026-12-03 聖誕系列 21 件（使用者：完整系列、湊 20 件，審稿後加一款 4×3 大地毯；12 月整個月賣、明年 12 月再回來；買到的永遠留著）：season: 'xmas'，商店「聖誕」分頁只有 12 月看得到，買的時候照台灣日期檢查（seasonOpen）
    xmas1: { name: '大聖誕樹', cat: '聖誕', season: 'xmas', tier: '高級', note: '晚上彩燈會亮', w: 2, h: 2, kind: 'one', price: 12000, colors: [{ n: '綠・彩燈', sw: '#4f7a3e' },{ n: '綠・暖白燈', sw: '#5e8a46' },{ n: '白・金', sw: '#efe9df' }] },
    xmas2: { name: '桌上小聖誕樹', cat: '聖誕', season: 'xmas', tier: '平價', note: '小圓桌上', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '綠', sw: '#5e8a46' },{ n: '白', sw: '#efe9df' }] },
    xmas3: { name: '壁爐', cat: '聖誕', season: 'xmas', tier: '高級', note: '掛三隻聖誕襪・晚上爐火會亮', w: 2, h: 1, kind: 'wall', price: 14000, colors: [{ n: '紅磚', sw: '#a65a40' },{ n: '白石', sw: '#e6e0d4' }] },
    xmas4: { name: '雪橇與麋鹿', cat: '聖誕', season: 'xmas', tier: '豪華', note: '', w: 3, h: 2, kind: 'four', price: 88000, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '金', sw: '#d4a83c' }] },
    xmas5: { name: '禮物堆', cat: '聖誕', season: 'xmas', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '紅綠', sw: '#b33a2f' },{ n: '金銀', sw: '#d4a83c' },{ n: '粉藍', sw: '#e3a3b1' }] },
    xmas6: { name: '雪人玩偶', cat: '聖誕', season: 'xmas', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '朱圍巾', sw: '#b33a2f' },{ n: '綠圍巾', sw: '#5e8a46' }] },
    xmas7: { name: '薑餅屋', cat: '聖誕', season: 'xmas', tier: '平價', note: '小圓桌上', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '原色', sw: '#b5784a' }] },
    xmas8: { name: '聖誕紅', cat: '聖誕', season: 'xmas', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '紅', sw: '#b33a2f' },{ n: '白', sw: '#f3efe6' }] },
    xmas9: { name: '聖誕地毯', cat: '聖誕', season: 'xmas', tier: '平價', note: '地板層', w: 3, h: 2, kind: 'rug', price: 1800, colors: [{ n: '紅綠格', sw: '#b33a2f' },{ n: '雪花藍', sw: '#45557a' }] },
    xmas10: { name: '聖誕花圈', cat: '聖誕', season: 'xmas', tier: '平價', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 900, colors: [{ n: '朱緞帶', sw: '#b33a2f' },{ n: '金緞帶', sw: '#d4a83c' }] },
    xmas11: { name: '彩燈串', cat: '聖誕', season: 'xmas', tier: '平價', note: '掛北牆・晚上會亮', w: 3, h: 0, kind: 'pic', price: 1200, colors: [{ n: '彩色', sw: '#e8c35a' },{ n: '暖白', sw: '#fbe3a6' }] },
    xmas12: { name: '胡桃鉗士兵', cat: '聖誕', season: 'xmas', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 1600, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '藍', sw: '#45557a' }] },
    xmas13: { name: '降臨燭台', cat: '聖誕', season: 'xmas', tier: '平價', note: '四根蠟燭・晚上會亮', w: 1, h: 1, kind: 'one', price: 1000, colors: [{ n: '金', sw: '#d4a83c' },{ n: '銀', sw: '#c3c8c9' }] },
    xmas14: { name: '雪景水晶球', cat: '聖誕', season: 'xmas', tier: '平價', note: '木座上', w: 1, h: 1, kind: 'one', price: 1300, colors: [{ n: '原色', sw: '#cfe3ea' }] },
    xmas15: { name: '聖誕大餐桌', cat: '聖誕', season: 'xmas', tier: '高級', note: '烤雞、蛋糕、燭台', w: 3, h: 2, kind: 'two', price: 15000, colors: [{ n: '胡桃木', sw: '#8a5a34' },{ n: '白', sw: '#efe9df' }] },
    xmas16: { name: '拐杖糖', cat: '聖誕', season: 'xmas', tier: '平價', note: '一對', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '朱白', sw: '#b33a2f' },{ n: '綠白', sw: '#5e8a46' }] },
    xmas17: { name: '槲寄生', cat: '聖誕', season: 'xmas', tier: '平價', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 600, colors: [{ n: '原色', sw: '#5e8a46' }] },
    xmas18: { name: '聖誕扶手椅', cat: '聖誕', season: 'xmas', tier: '高級', note: '絨布白毛邊', w: 1, h: 1, kind: 'four', price: 6500, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '綠', sw: '#4f7a3e' }] },
    xmas19: { name: '熱可可點心車', cat: '聖誕', season: 'xmas', tier: '高級', note: '', w: 1, h: 2, kind: 'two', price: 7500, colors: [{ n: '原色', sw: '#b07f50' },{ n: '白', sw: '#efe9df' }] },
    xmas21: { name: '聖誕大地毯', cat: '聖誕', season: 'xmas', tier: '高級', note: '地板層・大客廳用', w: 4, h: 3, kind: 'rug', price: 4500, colors: [{ n: '紅綠格', sw: '#b33a2f' },{ n: '雪花藍', sw: '#45557a' }] },
    xmas20: { name: '降臨月曆', cat: '聖誕', season: 'xmas', tier: '平價', note: '掛北牆・24 個小門', w: 2, h: 0, kind: 'pic', price: 1100, colors: [{ n: '原色', sw: '#b5784a' }] },
    // 2026-12-03 新春系列 21 件（審稿後加金元寶；使用者：除夕前兩週到元宵賣、每年照農曆自動開賣、買到的永遠留著；生肖玩偶每年換一隻，zodiac 是第幾個生肖，只有那一年賣）
    cny1: { name: '圍爐圓桌', cat: '新春', season: 'cny', tier: '高級', note: '火鍋、整條魚、長年菜', w: 2, h: 2, kind: 'one', price: 12000, colors: [{ n: '紅木', sw: '#7a3a26' },{ n: '原木', sw: '#b07f50' }] },
    cny2: { name: '麻將桌', cat: '新春', season: 'cny', tier: '高級', note: '附四張凳子', w: 3, h: 3, kind: 'one', price: 9800, colors: [{ n: '綠絨', sw: '#3f6a40' },{ n: '藍絨', sw: '#45557a' }] },
    cny3: { name: '舞獅頭', cat: '新春', season: 'cny', tier: '高級', note: '木架上、附繡球', w: 1, h: 1, kind: 'one', price: 8800, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '金', sw: '#d4a83c' }] },
    cny4: { name: '太師椅', cat: '新春', season: 'cny', tier: '高級', note: '紅錦墊', w: 1, h: 1, kind: 'four', price: 5500, colors: [{ n: '紫檀', sw: '#5e2f26' },{ n: '胡桃木', sw: '#8a5a36' }] },
    cny5: { name: '梅花屏風', cat: '新春', season: 'cny', tier: '高級', note: '四扇', w: 2, h: 1, kind: 'two', price: 7800, colors: [{ n: '紅木', sw: '#7a3a26' },{ n: '黑漆', sw: '#3d4246' }] },
    cny6: { name: '大金桔', cat: '新春', season: 'cny', tier: '平價', note: '掛小紅包', w: 1, h: 1, kind: 'one', price: 1600, colors: [{ n: '原色', sw: '#f0a030' }] },
    cny7: { name: '糖果攢盒', cat: '新春', season: 'cny', tier: '平價', note: '小茶几上', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '朱漆', sw: '#b33a2f' },{ n: '黑漆', sw: '#3d4246' }] },
    cny8: { name: '梅花盆景', cat: '新春', season: 'cny', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 1100, colors: [{ n: '紅梅', sw: '#c8432f' },{ n: '白梅', sw: '#f3efe6' }] },
    cny9: { name: '蝴蝶蘭', cat: '新春', season: 'cny', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 1300, colors: [{ n: '白', sw: '#f6f3ec' },{ n: '紫', sw: '#a8649a' }] },
    cny10: { name: '搖錢樹', cat: '新春', season: 'cny', tier: '平價', note: '金幣一串一串', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '原色', sw: '#d4a83c' }] },
    cny11: { name: '年糕發糕桌', cat: '新春', season: 'cny', tier: '平價', note: '靠牆', w: 2, h: 1, kind: 'wall', price: 1800, colors: [{ n: '朱漆', sw: '#b33a2f' }] },
    cny12: { name: '寫春聯書桌', cat: '新春', season: 'cny', tier: '高級', note: '文房四寶', w: 2, h: 1, kind: 'two', price: 4800, colors: [{ n: '紅木', sw: '#7a3a26' },{ n: '原木', sw: '#b07f50' }] },
    cny13: { name: '紅燈籠一對', cat: '新春', season: 'cny', tier: '平價', note: '晚上會亮', w: 1, h: 1, kind: 'one', price: 1000, colors: [{ n: '朱', sw: '#c8432f' }] },
    cny14: { name: '走馬燈', cat: '新春', season: 'cny', tier: '平價', note: '元宵・晚上會亮', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '原色', sw: '#e8c35a' }] },
    cny15: { name: '祥雲紅地毯', cat: '新春', season: 'cny', tier: '平價', note: '地板層', w: 3, h: 2, kind: 'rug', price: 1800, colors: [{ n: '朱', sw: '#a8473c' }] },
    cny16: { name: '春聯', cat: '新春', season: 'cny', tier: '平價', note: '掛北牆・左右聯加橫批', w: 3, h: 0, kind: 'pic', price: 800, colors: [{ n: '原色', sw: '#c8432f' }] },
    cny17: { name: '倒福', cat: '新春', season: 'cny', tier: '平價', note: '掛北牆・大斗方', w: 2, h: 0, kind: 'pic', price: 500, colors: [{ n: '原色', sw: '#c8432f' }] },
    cny18: { name: '鞭炮串', cat: '新春', season: 'cny', tier: '平價', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 600, colors: [{ n: '原色', sw: '#c8432f' }] },
    cny19: { name: '紅包吊飾', cat: '新春', season: 'cny', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 700, colors: [{ n: '原色', sw: '#c8432f' }] },
    cny21: { name: '金元寶', cat: '新春', season: 'cny', tier: '平價', note: '一座小山', w: 1, h: 1, kind: 'one', price: 1600, colors: [{ n: '原色', sw: '#d4a83c' }] },
    cny20: { name: '生肖玩偶・羊', cat: '新春', season: 'cny', zodiac: 7, tier: '平價', note: '2027 羊年・只有這一年賣', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '原色', sw: '#f3efe6' }] },
    // 2026-12-03 端午系列 21 件（還沒上線，只在試玩；檔期：端午節前 14 天到節後 7 天，照農曆每年自動換）：season: 'duanwu'、cat: '端午'
    duanwu1: { name: '龍舟模型', cat: '端午', season: 'duanwu', tier: '豪華', note: '木架上・六個划手、十二支槳', w: 4, h: 2, kind: 'two', price: 68000, colors: [{ n: '朱龍', sw: '#b33a2f' },{ n: '青龍', sw: '#3f7a6a' }] },
    duanwu2: { name: '龍舟大鼓', cat: '端午', season: 'duanwu', tier: '高級', note: '附鼓棒', w: 1, h: 1, kind: 'one', price: 6800, colors: [{ n: '朱', sw: '#b33a2f' }] },
    duanwu3: { name: '包粽子桌', cat: '端午', season: 'duanwu', tier: '高級', note: '糯米、竹葉、一串剛包好的', w: 2, h: 1, kind: 'two', price: 5800, colors: [{ n: '原木', sw: '#b07f50' },{ n: '竹', sw: '#c9b46a' }] },
    duanwu4: { name: '煮粽子大鍋', cat: '端午', season: 'duanwu', tier: '高級', note: '冒煙・晚上爐火會亮', w: 1, h: 1, kind: 'one', price: 4800, colors: [{ n: '原色', sw: '#8e9396' }] },
    duanwu5: { name: '粽子串', cat: '端午', season: 'duanwu', tier: '平價', note: '掛北牆・竹竿吊五顆', w: 2, h: 0, kind: 'pic', price: 600, colors: [{ n: '原色', sw: '#5e8a46' }] },
    duanwu6: { name: '五彩香包', cat: '端午', season: 'duanwu', tier: '平價', note: '掛北牆・五個一串', w: 2, h: 0, kind: 'pic', price: 800, colors: [{ n: '原色', sw: '#c8432f' }] },
    duanwu7: { name: '艾草菖蒲', cat: '端午', season: 'duanwu', tier: '平價', note: '掛北牆・避邪', w: 1, h: 0, kind: 'pic', price: 500, colors: [{ n: '原色', sw: '#6e8a4a' }] },
    duanwu8: { name: '菖蒲水盆', cat: '端午', season: 'duanwu', tier: '平價', note: '菖蒲是劍形葉的水草，端午拿來避邪・青瓷淺盆', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '原色', sw: '#7fa89a' }] },
    duanwu9: { name: '立蛋小桌', cat: '端午', season: 'duanwu', tier: '平價', note: '正午立起來的蛋', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '原色', sw: '#f3ead8' }] },
    duanwu10: { name: '雄黃酒小桌', cat: '端午', season: 'duanwu', tier: '平價', note: '一甕兩杯', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '原色', sw: '#d9a83c' }] },
    duanwu11: { name: '鍾馗掛軸', cat: '端午', season: 'duanwu', tier: '高級', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 4500, colors: [{ n: '原色', sw: '#b33a2f' }] },
    duanwu12: { name: '龍舟槳一對', cat: '端午', season: 'duanwu', tier: '平價', note: '掛北牆・交叉', w: 2, h: 0, kind: 'pic', price: 1000, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '原木', sw: '#b07f50' }] },
    duanwu13: { name: '粽子懶骨頭', cat: '端午', season: 'duanwu', tier: '平價', note: '可以坐的大粽子・鹼粽是黃色的涼粽', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '竹葉綠', sw: '#6e9a53' },{ n: '鹼粽黃', sw: '#e2c46a' }] },
    duanwu14: { name: '粽子三兄弟', cat: '端午', season: 'duanwu', tier: '平價', note: '玩偶・坐墊上', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '原色', sw: '#6e9a53' }] },
    duanwu15: { name: '竹蓆', cat: '端午', season: 'duanwu', tier: '平價', note: '地板層・涼', w: 3, h: 2, kind: 'rug', price: 1600, colors: [{ n: '原色', sw: '#d8c48a' }] },
    duanwu16: { name: '龍舟水紋大地毯', cat: '端午', season: 'duanwu', tier: '高級', note: '地板層・大客廳用', w: 4, h: 3, kind: 'rug', price: 4500, colors: [{ n: '藍', sw: '#4f7d9a' },{ n: '青', sw: '#4f8a7a' }] },
    duanwu17: { name: '竹長凳', cat: '端午', season: 'duanwu', tier: '平價', note: '', w: 2, h: 1, kind: 'two', price: 1300, colors: [{ n: '原色', sw: '#c9b46a' }] },
    duanwu18: { name: '龍舟競渡圖', cat: '端午', season: 'duanwu', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 1500, colors: [{ n: '原色', sw: '#4f7d9a' }] },
    duanwu19: { name: '香包小攤車', cat: '端午', season: 'duanwu', tier: '高級', note: '竹竿上掛滿香包', w: 1, h: 2, kind: 'two', price: 7500, colors: [{ n: '原色', sw: '#b07f50' }] },
    duanwu20: { name: '龍頭擺飾', cat: '端午', season: 'duanwu', tier: '高級', note: '龍舟的龍頭・木座上・可以轉左右', w: 1, h: 1, kind: 'two', price: 8800, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '金', sw: '#d4a83c' }] },
    duanwu21: { name: '午時水木桶', cat: '端午', season: 'duanwu', tier: '平價', note: '端午正午打的水，說會保平安', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#9a6a40' }] },
    // 2026-12-03 七夕系列 21 件（還沒上線，只在試玩；檔期：七夕前 14 天到節後 7 天，照農曆每年自動換）：season: 'qixi'、cat: '七夕'
    qixi1: { name: '鵲橋擺景', cat: '七夕', season: 'qixi', tier: '豪華', note: '一座喜鵲搭的拱橋，牛郎織女在橋頂碰面', w: 3, h: 1, kind: 'two', price: 72000, colors: [{ n: '夜藍', sw: '#34476e' },{ n: '紫', sw: '#5a4a7a' }] },
    qixi2: { name: '織布機', cat: '七夕', season: 'qixi', tier: '高級', note: '織到一半的彩雲布', w: 2, h: 2, kind: 'four', price: 9800, colors: [{ n: '原木', sw: '#b07f50' },{ n: '胡桃木', sw: '#8a5a36' }] },
    qixi3: { name: '老牛玩偶', cat: '七夕', season: 'qixi', tier: '平價', note: '牛郎的牛', w: 1, h: 1, kind: 'one', price: 1300, colors: [{ n: '原色', sw: '#8a5a36' }] },
    qixi4: { name: '喜鵲一對', cat: '七夕', season: 'qixi', tier: '平價', note: '站在樹枝架上', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '原色', sw: '#30353a' }] },
    qixi5: { name: '七娘媽亭', cat: '七夕', season: 'qixi', tier: '高級', note: '台灣做十六歲拜七娘媽用的紙糊小亭子・晚上點一盞小燭', w: 1, h: 1, kind: 'one', price: 6600, colors: [{ n: '原色', sw: '#c8432f' }] },
    qixi6: { name: '乞巧供桌', cat: '七夕', season: 'qixi', tier: '高級', note: '七夕晚上拜織女、求手巧・香爐、胭脂、針線、水果、花', w: 2, h: 1, kind: 'wall', price: 5200, colors: [{ n: '朱漆', sw: '#b33a2f' },{ n: '原木', sw: '#b07f50' }] },
    qixi7: { name: '七夕湯圓', cat: '七夕', season: 'qixi', tier: '平價', note: '中間的凹洞說是給織女裝眼淚', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#f3d6dc' }] },
    qixi8: { name: '七娘媽花盆', cat: '七夕', season: 'qixi', tier: '平價', note: '', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '圓仔花', sw: '#a8406e' },{ n: '雞冠花', sw: '#c8432f' }] },
    qixi9: { name: '銀河大地毯', cat: '七夕', season: 'qixi', tier: '高級', note: '地板層・大客廳用', w: 4, h: 3, kind: 'rug', price: 4800, colors: [{ n: '夜藍', sw: '#34476e' },{ n: '紫', sw: '#5a4a7a' }] },
    qixi10: { name: '雲錦地毯', cat: '七夕', season: 'qixi', tier: '平價', note: '地板層・雲錦是一種織花的錦緞', w: 3, h: 2, kind: 'rug', price: 1800, colors: [{ n: '原色', sw: '#e3a3b1' }] },
    qixi11: { name: '星空小夜燈', cat: '七夕', season: 'qixi', tier: '平價', note: '晚上會亮', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '原色', sw: '#34476e' }] },
    qixi12: { name: '星星串燈', cat: '七夕', season: 'qixi', tier: '平價', note: '掛北牆・晚上會亮', w: 3, h: 0, kind: 'pic', price: 1200, colors: [{ n: '原色', sw: '#f2d07a' }] },
    qixi13: { name: '牛郎織女圖', cat: '七夕', season: 'qixi', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 1500, colors: [{ n: '原色', sw: '#34476e' }] },
    qixi14: { name: '七夕風鈴', cat: '七夕', season: 'qixi', tier: '平價', note: '掛北牆', w: 1, h: 0, kind: 'pic', price: 700, colors: [{ n: '原色', sw: '#cfe3ea' }] },
    qixi15: { name: '雙人鞦韆椅', cat: '七夕', season: 'qixi', tier: '高級', note: '纏著小花', w: 2, h: 1, kind: 'two', price: 12000, colors: [{ n: '白', sw: '#ece7dc' },{ n: '原木', sw: '#b07f50' }] },
    qixi16: { name: '星星許願瓶', cat: '七夕', season: 'qixi', tier: '平價', note: '摺紙星星・晚上微微亮', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#f2d07a' }] },
    qixi17: { name: '胭脂梳妝盒', cat: '七夕', season: 'qixi', tier: '平價', note: '小几上', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '朱漆', sw: '#b33a2f' },{ n: '黑漆', sw: '#3d4246' }] },
    qixi18: { name: '針線籃', cat: '七夕', season: 'qixi', tier: '平價', note: '乞巧穿針', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '原色', sw: '#c9a54e' }] },
    qixi19: { name: '星空雙人沙發', cat: '七夕', season: 'qixi', tier: '高級', note: '星星抱枕', w: 3, h: 2, kind: 'four', price: 9500, colors: [{ n: '夜藍', sw: '#34476e' },{ n: '酒紅', sw: '#7a2a36' }] },
    qixi20: { name: '彩雲屏風', cat: '七夕', season: 'qixi', tier: '高級', note: '三扇', w: 2, h: 1, kind: 'two', price: 6800, colors: [{ n: '原木', sw: '#b07f50' },{ n: '黑漆', sw: '#3d4246' }] },
    qixi21: { name: '喜鵲剪紙', cat: '七夕', season: 'qixi', tier: '平價', note: '掛北牆・喜鵲站梅枝＝喜上眉梢', w: 2, h: 0, kind: 'pic', price: 500, colors: [{ n: '原色', sw: '#c8432f' }] },
    // 2026-12-03 中秋系列 21 件（還沒上線，只在試玩；檔期：中秋前 14 天到節後 7 天，照農曆每年自動換）：season: 'zhongqiu'、cat: '中秋'
    zhongqiu1: { name: '玉兔月亮燈', cat: '中秋', season: 'zhongqiu', tier: '豪華', note: '一顆大月亮，上面一隻搗藥的玉兔・晚上整顆亮', w: 2, h: 2, kind: 'one', price: 66000, colors: [{ n: '暖黃', sw: '#f2d07a' },{ n: '銀白', sw: '#e6e8ec' }] },
    zhongqiu2: { name: '炭烤烤肉爐', cat: '中秋', season: 'zhongqiu', tier: '高級', note: '香腸、玉米、肉串・晚上炭火會亮', w: 2, h: 1, kind: 'two', price: 5800, colors: [{ n: '黑', sw: '#3d4246' },{ n: '紅', sw: '#b33a2f' }] },
    zhongqiu3: { name: '烤肉折疊桌', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '兩公升汽水、一盤肉片、烤肉醬', w: 2, h: 1, kind: 'two', price: 1600, colors: [{ n: '原色', sw: '#c9a072' }] },
    zhongqiu4: { name: '露營折疊椅', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '', w: 1, h: 1, kind: 'four', price: 900, colors: [{ n: '綠', sw: '#5e8a46' },{ n: '藍', sw: '#45557a' }] },
    zhongqiu5: { name: '柚子籃', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '一籃文旦', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#b8c860' }] },
    zhongqiu6: { name: '柚子帽兔兔', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '玩偶・頭上戴柚子皮帽', w: 1, h: 1, kind: 'one', price: 800, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    zhongqiu7: { name: '月餅禮盒', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '小桌上・一盒四個月餅', w: 1, h: 1, kind: 'one', price: 1000, colors: [{ n: '朱', sw: '#b33a2f' }] },
    zhongqiu8: { name: '兔子燈', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '有輪子可以拉・晚上會亮', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    zhongqiu9: { name: '桂花盆栽', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '一簇簇小黃花', w: 1, h: 1, kind: 'one', price: 1100, colors: [{ n: '原色', sw: '#e8b84a' }] },
    zhongqiu10: { name: '泡茶小桌', cat: '中秋', season: 'zhongqiu', tier: '高級', note: '賞月泡茶・阿公的老人茶', w: 2, h: 1, kind: 'two', price: 4800, colors: [{ n: '原木', sw: '#b07f50' },{ n: '胡桃木', sw: '#8a5a36' }] },
    zhongqiu11: { name: '藤編躺椅', cat: '中秋', season: 'zhongqiu', tier: '高級', note: '躺著賞月', w: 1, h: 2, kind: 'four', price: 6500, colors: [{ n: '原色', sw: '#c9a96a' }] },
    zhongqiu12: { name: '月兔大地毯', cat: '中秋', season: 'zhongqiu', tier: '高級', note: '地板層・大客廳用', w: 4, h: 3, kind: 'rug', price: 4500, colors: [{ n: '夜藍', sw: '#34476e' },{ n: '墨綠', sw: '#3f5a4a' }] },
    zhongqiu13: { name: '格子野餐墊', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '地板層', w: 3, h: 2, kind: 'rug', price: 1500, colors: [{ n: '紅白', sw: '#c8432f' },{ n: '藍白', sw: '#5f80a8' }] },
    zhongqiu14: { name: '燈籠串', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '掛北牆・晚上會亮', w: 3, h: 0, kind: 'pic', price: 1200, colors: [{ n: '原色', sw: '#f0a030' }] },
    zhongqiu15: { name: '嫦娥奔月圖', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 1500, colors: [{ n: '原色', sw: '#34476e' }] },
    zhongqiu16: { name: '月兔掛飾', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '掛北牆', w: 2, h: 0, kind: 'pic', price: 500, colors: [{ n: '原色', sw: '#e8b84a' }] },
    zhongqiu17: { name: '玉兔搗藥', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '擺飾・白兔和石臼', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    zhongqiu18: { name: '冰桶飲料', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '彈珠汽水、沙士', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '藍', sw: '#5f80a8' },{ n: '紅', sw: '#c8432f' }] },
    zhongqiu19: { name: '賞月望遠鏡', cat: '中秋', season: 'zhongqiu', tier: '高級', note: '三腳架', w: 1, h: 1, kind: 'four', price: 5500, colors: [{ n: '白', sw: '#ece7dc' },{ n: '黑', sw: '#3d4246' }] },
    zhongqiu20: { name: '柚子小夜燈', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '柚子皮刻的小燈・晚上會亮', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '原色', sw: '#b8c860' }] },
    zhongqiu21: { name: '月亮落地燈', cat: '中秋', season: 'zhongqiu', tier: '平價', note: '彎月燈罩・晚上會亮', w: 1, h: 1, kind: 'one', price: 1800, colors: [{ n: '原色', sw: '#f2d07a' }] },
    // 2026-12-03 萬聖節系列 21 件（還沒上線，只在試玩；檔期：每年 10 月整個月，照台灣日期）：西式南瓜＋可愛的日本妖怪；season: 'halloween'、cat: '萬聖'
    halloween1: { name: '南瓜燈堆', cat: '萬聖', season: 'halloween', tier: '豪華', note: '稻草堆上疊三顆南瓜燈・晚上會亮', w: 2, h: 2, kind: 'one', price: 58000, colors: [{ n: '橘', sw: '#e07a2a' },{ n: '白', sw: '#efe6d2' }] },
    halloween2: { name: '提燈妖怪', cat: '萬聖', season: 'halloween', tier: '平價', note: '一隻大眼睛的紙燈籠・晚上會亮', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '原色', sw: '#f3e6c4' }] },
    halloween3: { name: '唐傘妖怪', cat: '萬聖', season: 'halloween', tier: '平價', note: '一隻腳跳來跳去的紙傘妖怪', w: 1, h: 1, kind: 'one', price: 1200, colors: [{ n: '朱', sw: '#b33a2f' },{ n: '藍', sw: '#45557a' }] },
    halloween4: { name: '狐狸面具', cat: '萬聖', season: 'halloween', tier: '平價', note: '掛北牆・稻荷祭的白狐面', w: 1, h: 0, kind: 'pic', price: 600, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    halloween5: { name: '南瓜糖果桶', cat: '萬聖', season: 'halloween', tier: '平價', note: '滿滿一桶糖果', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#e07a2a' }] },
    halloween6: { name: '南瓜懶骨頭', cat: '萬聖', season: 'halloween', tier: '高級', note: '坐下去軟軟的', w: 1, h: 1, kind: 'one', price: 2200, colors: [{ n: '橘', sw: '#e07a2a' },{ n: '白', sw: '#efe6d2' }] },
    halloween7: { name: '鬼火小夜燈', cat: '萬聖', season: 'halloween', tier: '平價', note: '玻璃罐裡一小團鬼火・晚上會亮', w: 1, h: 1, kind: 'one', price: 700, colors: [{ n: '青', sw: '#7ab8c8' },{ n: '橘', sw: '#f0a040' }] },
    halloween8: { name: '貓又玩偶', cat: '萬聖', season: 'halloween', tier: '平價', note: '兩條尾巴的貓妖', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '黑', sw: '#3d4246' },{ n: '三花', sw: '#f0e6d4' }] },
    halloween9: { name: '河童玩偶', cat: '萬聖', season: 'halloween', tier: '平價', note: '頭上頂一個盤子・抱著小黃瓜', w: 1, h: 1, kind: 'one', price: 900, colors: [{ n: '原色', sw: '#7aa85a' }] },
    halloween10: { name: '魔女帽衣架', cat: '萬聖', season: 'halloween', tier: '平價', note: '掛一頂魔女帽、靠一支掃帚', w: 1, h: 1, kind: 'one', price: 1400, colors: [{ n: '原色', sw: '#4a3f5e' }] },
    halloween11: { name: '南瓜串燈', cat: '萬聖', season: 'halloween', tier: '平價', note: '掛北牆・晚上會亮', w: 3, h: 0, kind: 'pic', price: 1200, colors: [{ n: '原色', sw: '#f08a2c' }] },
    halloween12: { name: '百鬼夜行圖', cat: '萬聖', season: 'halloween', tier: '平價', note: '掛北牆・一排可愛的妖怪在遊行', w: 2, h: 0, kind: 'pic', price: 1500, colors: [{ n: '原色', sw: '#efe6d2' }] },
    halloween13: { name: '南瓜田大地毯', cat: '萬聖', season: 'halloween', tier: '高級', note: '地板層・大客廳用', w: 4, h: 3, kind: 'rug', price: 4500, colors: [{ n: '紫', sw: '#4a3f5e' },{ n: '墨綠', sw: '#3f5a4a' }] },
    halloween14: { name: '蛛網地墊', cat: '萬聖', season: 'halloween', tier: '平價', note: '地板層・圓圓的蜘蛛網花樣', w: 3, h: 2, kind: 'rug', price: 1500, colors: [{ n: '灰', sw: '#8a8478' },{ n: '紫', sw: '#6a5a7e' }] },
    halloween15: { name: '魔女大鍋', cat: '萬聖', season: 'halloween', tier: '高級', note: '咕嘟咕嘟冒綠泡泡・晚上會亮', w: 1, h: 1, kind: 'one', price: 3800, colors: [{ n: '原色', sw: '#30353a' }] },
    halloween16: { name: '石燈籠', cat: '萬聖', season: 'halloween', tier: '高級', note: '庭院的石燈籠・晚上點一盞狐火', w: 1, h: 1, kind: 'one', price: 4200, colors: [{ n: '原色', sw: '#a8a096' }] },
    halloween17: { name: '稻荷狐狸石像', cat: '萬聖', season: 'halloween', tier: '平價', note: '神社的狐狸・紅圍兜', w: 1, h: 1, kind: 'one', price: 1300, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    halloween18: { name: '小幽靈抱枕', cat: '萬聖', season: 'halloween', tier: '平價', note: '披著白床單的小幽靈', w: 1, h: 1, kind: 'one', price: 600, colors: [{ n: '原色', sw: '#f6f3ec' }] },
    halloween19: { name: '萬聖點心桌', cat: '萬聖', season: 'halloween', tier: '高級', note: '南瓜派、糖果、小蠟燭', w: 2, h: 1, kind: 'two', price: 2800, colors: [{ n: '黑', sw: '#3d4246' },{ n: '原木', sw: '#b07f50' }] },
    halloween20: { name: '座敷童子人偶', cat: '萬聖', season: 'halloween', tier: '平價', note: '住在家裡、會帶來好運的小孩妖怪', w: 1, h: 1, kind: 'one', price: 1500, colors: [{ n: '紅', sw: '#b33a2f' }] },
    halloween21: { name: '百物語燭台', cat: '萬聖', season: 'halloween', tier: '平價', note: '講一百個鬼故事、每講一個吹熄一根・晚上會亮', w: 1, h: 1, kind: 'one', price: 1800, colors: [{ n: '原色', sw: '#5e3c22' }] },
  };
  const FURN_KEYS = Object.keys(FURN), FURN_LUX_HOUSE = 4, FURN_MAX = 300;
  // 季節限定（2026-12-03）：只有那個月（台灣日期）買得到；買到的永遠留著，地板壁紙買過了隨時能用
  // 新春（2026-12-03 使用者：除夕前兩週到元宵，每年照農曆自動開賣）：大年初一的日期一年一年寫（台灣日期），賣「初一前 15 天」到「初一後 14 天（元宵）」；表用完要往後補
  const CNY = { 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08', 2036: '01-28', 2037: '02-15' };
  // 端午（2026-12-03 使用者：節前 14 天到節後 7 天，照農曆每年自動換）：農曆五月初五的國曆日期（台灣日期）
  // 2027、2028 對過中央氣象署的日曆資料表（2027cal.pdf、2028cal.pdf）；2029～2035、2037 對過香港天文台的公曆農曆對照表（也是 UTC+8）；2036 兩個來源一致（天文台那年的表查不到）。表用完要往後補
  const DUANWU = { 2027: '06-09', 2028: '05-28', 2029: '06-16', 2030: '06-05', 2031: '06-24', 2032: '06-12', 2033: '06-01', 2034: '06-20', 2035: '06-10', 2036: '05-30', 2037: '06-18' };
  // 七夕（2026-12-03 使用者：跟端午一樣，節前 14 天到節後 7 天）：農曆七月初七的國曆日期（台灣日期）
  // 2027、2028 對過中央氣象署的日曆資料表；2029～2035、2037 對過香港天文台；2036（那年有閏六月）兩個來源一致（studycli 的 2036 節日表、越南陰陽曆）
  const QIXI = { 2027: '08-08', 2028: '08-26', 2029: '08-16', 2030: '08-05', 2031: '08-24', 2032: '08-12', 2033: '08-01', 2034: '08-20', 2035: '08-10', 2036: '08-28', 2037: '08-17' };
  // 中秋（2026-12-03 使用者：跟端午一樣，節前 14 天到節後 7 天；有些年落在 10 月初，跟萬聖節同時賣沒關係）：農曆八月十五的國曆日期（台灣日期）
  // 2027、2028 對過中央氣象署的日曆資料表；2029～2035、2037 對過香港天文台；2036 兩個來源一致（studycli 的 2036 節日表、travelchinaguide 的歷年中秋列表）
  const ZHONGQIU = { 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19', 2033: '09-08', 2034: '09-27', 2035: '09-16', 2036: '10-04', 2037: '09-24' };
  const SEASONS = { xmas: { name: '聖誕', month: 12, when: '12 月' }, cny: { name: '新春', when: '過年（除夕前兩週到元宵）' }, duanwu: { name: '端午', when: '端午節前兩週到節後一週', lunar: DUANWU, before: 14, after: 7 }, qixi: { name: '七夕', when: '七夕前兩週到節後一週', lunar: QIXI, before: 14, after: 7 }, zhongqiu: { name: '中秋', when: '中秋前兩週到節後一週', lunar: ZHONGQIU, before: 14, after: 7 }, halloween: { name: '萬聖節', month: 10, when: '10 月' } };   // 萬聖節（2026-12-03）：每年 10 月整個月（台灣日期，跟聖誕一樣照月份）；有幾年中秋在 10 月初，會一起賣
  let NOW = null;   // 試玩用：假裝今天是哪一天（setNow），後端不會設
  const now0 = now => now != null ? now : NOW != null ? NOW : Date.now();
  const twDate = now => new Date(now0(now) + 8 * 3600e3);
  const twMonth = now => twDate(now).getUTCMonth() + 1;
  function cnyYear(now) {   // 現在落在哪一年的新春檔期，不在就 0
    const d = twDate(now), y = d.getUTCFullYear(), day = Date.UTC(y, d.getUTCMonth(), d.getUTCDate());
    for (const yy of [y, y + 1]) { const md = CNY[yy]; if (!md) continue; const [m, dd] = md.split('-').map(Number), c = Date.UTC(yy, m - 1, dd); if (day >= c - 15 * 864e5 && day <= c + 14 * 864e5) return yy; }
    return 0;
  }
  function lunarYear(k, now) {   // 農曆節日的季節（端午、七夕、中秋）：現在落在哪一年的檔期（節前 before 天到節後 after 天），不在就 0
    const S = SEASONS[k], d = twDate(now), y = d.getUTCFullYear(), day = Date.UTC(y, d.getUTCMonth(), d.getUTCDate()), md = S.lunar[y];
    if (!md) return 0; const [m, dd] = md.split('-').map(Number), c = Date.UTC(y, m - 1, dd);
    return day >= c - S.before * 864e5 && day <= c + S.after * 864e5 ? y : 0;
  }
  const ZODIAC = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
  const zodiacOf = y => (y - 2020 + 1200) % 12;   // 2020 鼠 → 0；2027 羊 → 7
  const seasonOpen = (k, now, f) => { if (!k || !SEASONS[k]) return true; if (k === 'cny') { const y = cnyYear(now); return !!y && (f == null || f.zodiac == null || zodiacOf(y) === f.zodiac); } if (SEASONS[k].lunar) return !!lunarYear(k, now); return twMonth(now) === SEASONS[k].month; };
  // 地板、壁紙：木地板、米色條紋送的，其他買一次就每一間都能用
  const FLOORS = [{ n: '淺色木', p: 2000 }, { n: '木地板', p: 0 }, { n: '深色木', p: 3000 }, { n: '格子磁磚', p: 2500 }, { n: '大理石', p: 7500 }, { n: '榻榻米', p: 5000 }, { n: '紅綠格磚', p: 3500, season: 'xmas' }, { n: '白樺木', p: 3500, season: 'xmas' }, { n: '閩南紅磚', p: 3500, season: 'cny' }, { n: '老花磚', p: 4000, season: 'cny' }, { n: '竹地板', p: 3500, season: 'duanwu' }, { n: '青石板', p: 4000, season: 'duanwu' }, { n: '人字拼木地板', p: 4500, season: 'qixi' }, { n: '星點磨石子', p: 3500, season: 'qixi' }, { n: '頂樓紅地磚', p: 3000, season: 'zhongqiu' }, { n: '人工草皮', p: 3500, season: 'zhongqiu' }, { n: '燒杉木地板', p: 4000, season: 'halloween' }, { n: '南瓜格子磚', p: 3000, season: 'halloween' }, { n: '浴室防滑磚', p: 3500, furn2: 1 }, { n: '水泥粉光', p: 3000, furn2: 5 }, { n: '黑白棋盤磁磚', p: 3500, furn2: 5 }, { n: '地毯式', p: 4000, furn2: 5 }];
  // 樓梯樣式（2026-12-04）：整棟一起換（一樓樓梯、二樓樓梯口同一款），跟壁紙地板一樣買一次永久有；存在 deco 的 stairs（買過的）、stair（現在用的），沒有就是 0 原木
  const STAIRS = [{ n: '原木', p: 0 }, { n: '古早磨石子', p: 6800 }, { n: '和風檜木', p: 12000 }, { n: '鋼琴鍵', p: 18000 }, { n: '鐵件懸浮', p: 22000 }, { n: '書牆', p: 26000 }, { n: '黑鐵旋轉', p: 28000 }, { n: '溜滑梯', p: 36000 }, { n: '大理石', p: 48000 }, { n: '浣熊大王城堡石階', p: 66000 }];
  const PAPERS = [{ n: '米色條紋', p: 0 }, { n: '薄荷綠', p: 1500 }, { n: '金點', p: 3500 }, { n: '深藍', p: 2500 }, { n: '和紙', p: 5000 }, { n: '紅磚', p: 4000 }, { n: '聖誕格紋', p: 3000, season: 'xmas' }, { n: '雪花', p: 3000, season: 'xmas' }, { n: '朱紅祥雲', p: 3000, season: 'cny' }, { n: '米金回紋', p: 3000, season: 'cny' }, { n: '青海波', p: 3000, season: 'duanwu' }, { n: '竹林', p: 3000, season: 'duanwu' }, { n: '銀河', p: 3500, season: 'qixi' }, { n: '藕粉雲紋', p: 3000, season: 'qixi' }, { n: '桂花', p: 3000, season: 'zhongqiu' }, { n: '秋夜', p: 3500, season: 'zhongqiu' }, { n: '紫夜蝙蝠', p: 3500, season: 'halloween' }, { n: '障子紅葉', p: 4000, season: 'halloween' }, { n: '白磁磚', p: 3000, furn2: 1 }, { n: '清水模', p: 3500, furn2: 5 }, { n: '木格柵', p: 4000, furn2: 5 }, { n: '黑板漆', p: 3000, furn2: 5 }];
  const STYLE0 = { floor: 1, paper: 0 };
  // 每一階的家有哪幾層、哪幾間（格數；block 是樓梯，不能擺）。同一個 id 的房間升級後還在，裡面的家具擺得下就留著
  // 樓梯（2026-11-27）：一樓客廳和二樓臥室都在 [9, 6, 2, 4]，上下對齊；一樓往北走上去，最下面一階前面留兩格
  const ROOMS = [null,
    [{ n: '帳篷', rooms: [{ id: 'main', name: '帳篷裡', w: 6, h: 5 }] }],
    [{ n: '木屋', rooms: [{ id: 'main', name: '小木屋', w: 10, h: 7 }] }],
    [{ n: '平房', rooms: [{ id: 'main', name: '客廳', w: 10, h: 8 }, { id: 'bed', name: '臥室', w: 8, h: 8 }] }],
    [{ n: '一樓', rooms: [{ id: 'main', name: '客廳', w: 13, h: 12, block: [[9, 6, 2, 4]] }, { id: 'kitchen', name: '廚房', w: 9, h: 12 }] },
     { n: '二樓', rooms: [{ id: 'bed', name: '臥室', w: 12, h: 12, block: [[9, 6, 2, 4]] }, { id: 'study', name: '書房', w: 10, h: 12 }] }],
    [{ n: '一樓', rooms: [{ id: 'main', name: '客廳', w: 13, h: 12, block: [[9, 6, 2, 4]] }, { id: 'kitchen', name: '廚房', w: 8, h: 12 }, { id: 'dining', name: '餐廳', w: 9, h: 12 }] },
     { n: '二樓', rooms: [{ id: 'bed', name: '主臥', w: 12, h: 12, block: [[9, 6, 2, 4]] }, { id: 'study', name: '書房', w: 9, h: 12 }, { id: 'guest', name: '客房', w: 9, h: 12 }] }],
  ];
  // ---------- 衣服、藏品（第五批） ----------
  // 衣服：clothes.html 的 20 款（tools/xiaodao/dump_items.js → assets/xiaodao/clothes.png，colors[].d 是圖裡的位置）。一模一樣的（同款同色）疊在同一格記數量
  const CLOTH = {
    top1: { name: '素T', cat: '上衣', tier: '平價', note: '', price: 300, colors: [{ n: '白', sw: '#f3f1ec', d: [0,0,24,28] },{ n: '黑', sw: '#3d4246', d: [25,0,24,28] },{ n: '灰', sw: '#a9aeb1', d: [50,0,24,28] }] },
    top2: { name: '條紋T', cat: '上衣', tier: '平價', note: '', price: 400, colors: [{ n: '白底藍條', sw: '#f3f1ec', d: [75,0,24,28] },{ n: '白底朱條', sw: '#f3f1ec', d: [100,0,24,28] },{ n: '深藍白條', sw: '#2f4166', d: [125,0,24,28] }] },
    top3: { name: '背心', cat: '上衣', tier: '平價', note: '', price: 300, colors: [{ n: '白', sw: '#f3f1ec', d: [150,0,24,28] },{ n: '黑', sw: '#3d4246', d: [175,0,24,28] },{ n: '卡其', sw: '#c9b48a', d: [200,0,24,28] }] },
    top4: { name: '丼步喱T', cat: '上衣', tier: '高級', note: '胸口一顆朱印', price: 2500, colors: [{ n: '白', sw: '#f3f1ec', d: [225,0,24,28] },{ n: '米', sw: '#e8dbc2', d: [250,0,24,28] },{ n: '墨', sw: '#4a4a4a', d: [275,0,24,28] }] },
    top5: { name: '長袖襯衫', cat: '上衣', tier: '高級', note: '', price: 2000, colors: [{ n: '淺藍', sw: '#a9c6da', d: [300,0,24,28] },{ n: '粉', sw: '#f0c4bc', d: [325,0,24,28] },{ n: '格子綠', sw: '#7a9a55', d: [350,0,24,28] }] },
    top6: { name: '麻花毛衣', cat: '上衣', tier: '高級', note: '', price: 4000, colors: [{ n: '米白', sw: '#efe4cf', d: [375,0,24,28] },{ n: '芥末黃', sw: '#d4a83a', d: [400,0,24,28] },{ n: '酒紅', sw: '#8f2c23', d: [425,0,24,28] }] },
    top7: { name: '連帽衫', cat: '上衣', tier: '平價', note: '', price: 800, colors: [{ n: '灰', sw: '#a9aeb1', d: [450,0,24,28] },{ n: '枯茶', sw: '#8e8070', d: [475,0,24,28] },{ n: '深藍', sw: '#2f4166', d: [0,29,24,28] }] },
    coat1: { name: '牛仔外套', cat: '外套', tier: '高級', note: '', price: 6000, colors: [{ n: '淺藍', sw: '#7d9cbd', d: [25,29,24,28] },{ n: '深藍', sw: '#3d5a80', d: [50,29,24,28] },{ n: '黑', sw: '#3d4246', d: [75,29,24,28] }] },
    coat2: { name: '風衣', cat: '外套', tier: '豪華', note: '', price: 25000, colors: [{ n: '卡其', sw: '#c9a878', d: [100,29,24,28] },{ n: '黑', sw: '#3d4246', d: [125,29,24,28] },{ n: '深綠', sw: '#4f6040', d: [150,29,24,28] }] },
    coat3: { name: '羽絨外套', cat: '外套', tier: '豪華', note: '', price: 30000, colors: [{ n: '黑', sw: '#3d4246', d: [175,29,24,28] },{ n: '朱', sw: '#b33a2f', d: [200,29,24,28] },{ n: '白', sw: '#ece9e2', d: [225,29,24,28] }] },
    coat4: { name: '西裝外套', cat: '外套', tier: '豪華', note: '', price: 40000, colors: [{ n: '深藍', sw: '#2f4166', d: [250,29,24,28] },{ n: '炭灰', sw: '#4a4d52', d: [275,29,24,28] },{ n: '米', sw: '#d8c7a8', d: [300,29,24,28] }] },
    bottom1: { name: '牛仔褲', cat: '下身', tier: '平價', note: '', price: 800, colors: [{ n: '淺藍', sw: '#7d9cbd', d: [325,29,24,28] },{ n: '深藍', sw: '#3d5a80', d: [350,29,24,28] },{ n: '黑', sw: '#3d4246', d: [375,29,24,28] }] },
    bottom2: { name: '短褲', cat: '下身', tier: '平價', note: '', price: 500, colors: [{ n: '卡其', sw: '#c9b48a', d: [400,29,24,28] },{ n: '深藍', sw: '#2f4166', d: [425,29,24,28] },{ n: '綠', sw: '#7a9a55', d: [450,29,24,28] }] },
    bottom3: { name: '百褶裙', cat: '下身', tier: '高級', note: '', price: 3000, colors: [{ n: '格紋紅', sw: '#a8342a', d: [475,29,24,28] },{ n: '深藍', sw: '#2f4166', d: [0,58,24,28] },{ n: '米', sw: '#d8c7a8', d: [25,58,24,28] }] },
    bottom4: { name: '西裝褲', cat: '下身', tier: '高級', note: '', price: 4500, colors: [{ n: '炭灰', sw: '#4a4d52', d: [50,58,24,28] },{ n: '深藍', sw: '#2f4166', d: [75,58,24,28] },{ n: '米', sw: '#d8c7a8', d: [100,58,24,28] }] },
    dress1: { name: '浴衣', cat: '連身・和風', tier: '豪華', note: '', price: 20000, colors: [{ n: '深藍', sw: '#2f4166', d: [125,58,24,28] },{ n: '朱', sw: '#b33a2f', d: [150,58,24,28] },{ n: '白', sw: '#ece9e2', d: [175,58,24,28] }] },
    dress2: { name: '連身洋裝', cat: '連身・和風', tier: '高級', note: '', price: 5000, colors: [{ n: '碎花紅', sw: '#c0574a', d: [200,58,24,28] },{ n: '黑', sw: '#3d4246', d: [225,58,24,28] },{ n: '薄荷', sw: '#9cc5b8', d: [250,58,24,28] }] },
    dress3: { name: '吊帶褲', cat: '連身・和風', tier: '平價', note: '', price: 700, colors: [{ n: '丹寧', sw: '#5a7aa0', d: [275,58,24,28] },{ n: '卡其', sw: '#b8a070', d: [300,58,24,28] },{ n: '紅', sw: '#a8342a', d: [325,58,24,28] }] },
    special1: { name: '船長外套', cat: '特別款', tier: '豪華', note: '跟青江菜船長同款', price: 60000, colors: [{ n: '白', sw: '#f3f1ec', d: [350,58,24,28] }] },
    special2: { name: '國王紅披風', cat: '特別款', tier: '豪華', note: '浣熊大王同款', price: 60000, colors: [{ n: '朱', sw: '#b33a2f', d: [375,58,24,28] },{ n: '深紫', sw: '#5a3a6a', d: [400,58,24,28] }] },
  };
  const CLOTH_KEYS = Object.keys(CLOTH), CLOTH_MAX = 300;
  // 藏品：collectibles.html 的 29 款，全部只能扭（使用者定的）；r 是稀有度 n 普通、r 稀有、l 傳說（assets/xiaodao/collect.png）
  const COLL = {
    c_julie: { name: '茱莉鴨', g: '公仔', r: 'r', d: [0,0,24,24] },
    c_appleduck: { name: '蘋果鴨', g: '公仔', r: 'r', d: [25,0,24,24] },
    c_raccoon: { name: '浣熊大王', g: '公仔', r: 'l', d: [50,0,24,24] },
    c_xiaowu: { name: '小吳鴨', g: '公仔', r: 'r', d: [75,0,24,24] },
    c_captain: { name: '青江菜船長', g: '公仔', r: 'r', d: [100,0,24,24] },
    c_cat: { name: '店貓', g: '公仔', r: 'n', d: [125,0,24,24] },
    c_dog: { name: '坐洗部的狗', g: '公仔', r: 'n', d: [150,0,24,24] },
    c_mole: { name: '鼴鼠', g: '公仔', r: 'n', d: [175,0,24,24] },
    c_nugget: { name: '雞塊', g: '公仔', r: 'n', d: [200,0,24,24] },
    c_goldspec: { name: '金塊標本', g: '礦坑標本', r: 'n', d: [225,0,24,24] },
    c_trilobite: { name: '三葉蟲化石', g: '礦坑標本', r: 'n', d: [250,0,24,24] },
    c_geode: { name: '紫水晶洞', g: '礦坑標本', r: 'r', d: [275,0,24,24] },
    c_diamond: { name: '鑽石原石', g: '礦坑標本', r: 'r', d: [300,0,24,24] },
    c_meteor: { name: '隕石碎片', g: '礦坑標本', r: 'l', d: [325,0,24,24] },
    c_shell: { name: '貝殼標本', g: '海上撿到的', r: 'n', d: [350,0,24,24] },
    c_bottle: { name: '伊藤的漂流瓶', g: '海上撿到的', r: 'n', d: [375,0,24,24] },
    c_coral: { name: '紅珊瑚', g: '海上撿到的', r: 'r', d: [400,0,24,24] },
    c_shipbottle: { name: '長蘿號瓶中船', g: '海上撿到的', r: 'r', d: [425,0,24,24] },
    c_goldcarrot: { name: '金蘿蔔', g: '海上撿到的', r: 'l', d: [450,0,24,24] },
    c_omamori: { name: '御守', g: '和風小物', r: 'n', d: [475,0,24,24] },
    c_fan: { name: '扇子', g: '和風小物', r: 'n', d: [0,25,24,24] },
    c_furin: { name: '風鈴', g: '和風小物', r: 'n', d: [25,25,24,24] },
    c_daruma: { name: '達摩不倒翁', g: '和風小物', r: 'r', d: [50,25,24,24] },
    c_bonsai: { name: '小盆景', g: '和風小物', r: 'r', d: [75,25,24,24] },
    c_kintsugi: { name: '金繼茶碗', g: '和風小物', r: 'l', d: [100,25,24,24] },
    c_router: { name: '28 樓的舊路由器', g: '27 樓的梗', r: 'n', d: [125,25,24,24] },
    c_oldticket: { name: '泛黃的入住券', g: '27 樓的梗', r: 'r', d: [150,25,24,24] },
    c_tower: { name: '27 樓大樓模型', g: '27 樓的梗', r: 'r', d: [175,25,24,24] },
    c_key: { name: '「絆」房的鑰匙', g: '27 樓的梗', r: 'l', d: [200,25,24,24] },
  };
  const COLL_KEYS = Object.keys(COLL);
  // 扭蛋：一次 $1,500（企劃書，第一批照工資調整過）。機率：普通 60%（12 款平分 5%）、稀有 32%（12 款平分約 2.67%）、傳說 7.5%（4 款平分約 1.88%）、「絆」房的鑰匙 0.5%（最低）
  const GACHA = { price: 3000, odds: { n: 60, r: 32, l: 7.5, key: 0.5 } };
  const RARE = { n: ['普通', '#c9c2b4'], r: ['稀有', '#c9a24a'], l: ['傳說', '#b33a2f'] };
  // 收納家具：衣櫃裝幾格衣服、展示櫃放幾件藏品（企劃書：衣櫃 12 格、玻璃小櫃 4 格、金框大展示櫃 8 格）
  const HOLD = { store1: { t: 'wr', n: 12 }, store2: { t: 'wr', n: 18 }, store5: { t: 'case', n: 4 }, store6: { t: 'case', n: 8 } };

  const CLS_NAME = { garage: ['', '兩輪', '轎車', '跑車', '大車', '展示級'], dock: ['', '小船', '有馬達的船', '帆船', '遊艇', '展示級'], airfield: ['', '小飛行器', '直升機', '小飛機', '噴射機', '展示級'], launchpad: ['', '小型火箭', '中型火箭', '大型火箭'] };

  const START = { house: 1 };                             // 一開始送帳篷

  // 島的等級：地塊（含一開始送的）幾塊升一階；2026-11-26 地塊大一倍後：送 9 塊、全部設施蓋到最高剛好要 23 塊（原本送 13、要 42），cap 是每種設施最高到幾級（0＝還不能蓋）
  const TIERS = [
    { name: '壹', n: 0,  cap: { house: 2, garage: 2, dock: 2, airfield: 0, launchpad: 0, resort: 0 } },
    { name: '貳', n: 11, cap: { house: 3, garage: 3, dock: 3, airfield: 2, launchpad: 0, resort: 0 } },
    { name: '參', n: 14, cap: { house: 4, garage: 4, dock: 4, airfield: 3, launchpad: 0, resort: 5 } },
    { name: '肆', n: 18, cap: { house: 5, garage: 5, dock: 5, airfield: 4, launchpad: 0, resort: 5 } },
    { name: '伍', n: 23, cap: { house: 5, garage: 5, dock: 5, airfield: 5, launchpad: 3, resort: 5 } },
  ];
  // 第 n 塊買的地（不算送的）：$2,000 × 1.1ⁿ，取到百位（第 1 塊 $2,200、第 10 塊約 $5,200、第 20 塊約 $1.35 萬、第 27 塊（到伍）約 $2.6 萬，買到伍加起來約 27 萬）
  // 2026-11-21 使用者說「土地太貴了」，從 $1,500 × 1.2ⁿ（買到伍約 123 萬、最後一塊 $20 萬）降成這個
  // 到伍（自己買第 27 塊，送的 13 塊＋27 塊＝40 塊）之後只是把島變大，每塊多 1% 就好（使用者 2026-11-21 先選 3%、11-22 改成 1%；原本一樣 10% 會漲到第 45 塊 $14.6 萬）
  // 2026-11-26 地塊合併（一塊大一倍）：使用者說「總價少 1/3」，每一階買地的總價變成原本的約 2/3：$2,100 × 1.22ⁿ，取到百位（第 1 塊 $2,600、第 9 塊約 $1.26 萬、第 14 塊（到伍）$3.4 萬，買到伍加起來約 17.7 萬，原本約 26.6 萬）；到伍之後每塊多 2%（一塊等於以前兩塊，以前每塊 1%）
  const PLOT_BREAK = 14;
  const plotPrice = n => Math.round(2100 * Math.pow(1.22, Math.min(n, PLOT_BREAK)) * Math.pow(1.02, Math.max(0, n - PLOT_BREAK)) / 100) * 100;

  // ---------- 世界：地塊怎麼切 ----------
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  function vnoise(a, b, g, seed) {
    const i = Math.floor(a / g), j = Math.floor(b / g), u = a / g - i, v = b / g - j, s = t => t * t * (3 - 2 * t);
    const h = (x, y) => hash(x + seed * 101, y - seed * 37);
    return (h(i, j) * (1 - s(u)) + h(i + 1, j) * s(u)) * (1 - s(v)) + (h(i, j + 1) * (1 - s(u)) + h(i + 1, j + 1) * s(u)) * s(v);
  }
  const inR = (px, py, [x, y, w, h]) => px >= x && px < x + w && py >= y && py < y + h;
  const inIslet = (px, py) => Math.hypot(px - ISLET[0], py - ISLET[1]) <= ISLET[2];
  function inStrait(px, py) {
    if (Math.hypot(px - LAKE[0], py - LAKE[1]) <= LAKE[2]) return true;
    const wob = (vnoise(px, py, 40, SEED + 77) - .5) * 16;
    return STRAIT.some(L => { for (let i = 0; i < L.length - 1; i++) { const [x1, y1, w1] = L[i], [x2, y2, w2] = L[i + 1], dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2)), d = Math.hypot(px - x1 - dx * t, py - y1 - dy * t), w = (w1 || w2) + ((w2 || w1) - (w1 || w2)) * t;
      if (d < w + wob) return true; } return false; });
  }
  const inSea = (px, py) => SEA.some(r => inR(px, py, r)) || (inStrait(px, py) && !inIslet(px, py));

  // 地塊的種子間距（格）：2026-11-26 使用者說切太細，從 3 格改成 3√2 格，一塊大一倍（平均約 8 格 → 約 15 格）
  const PS = 3 * Math.SQRT2;
  let WORLD = null;
  function world() {
    if (WORLD) return WORLD;
    const N = GW * GH, raw = new Int32Array(N), seeds = [];
    for (let j = -1; j <= GH / PS + 1; j++) for (let i = -1; i <= GW / PS + 1; i++)
      seeds.push([i * PS + PS / 2 + (hash(i * 7 + SEED, j) - .5) * PS * .8 + (j % 2) * PS / 2, j * PS + PS / 2 + (hash(j * 5, i + SEED) - .5) * PS * .8]);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const k = y * GW + x;
      if (inSea((x + .5) * C, (y + .5) * C)) { raw[k] = -1; continue; }
      let best = 1e9, bi = 0; const jit = (vnoise(x * C, y * C, 50, SEED) - .5) * 2.4;
      seeds.forEach(([a, b], s) => { const d = Math.hypot(x + .5 - a, y + .5 - b) + jit * (hash(s, SEED) - .5); if (d < best) { best = d; bi = s; } });
      raw[k] = inIslet((x + .5) * C, (y + .5) * C) ? seeds.length : bi;   // 中間小島整座一塊
    }
    // 同一個點被海切成兩半的，分成兩塊（連通的才算同一塊）
    const id = new Int32Array(N).fill(-1); let n = 0;
    for (let k = 0; k < N; k++) {
      if (raw[k] < 0 || id[k] >= 0) continue;
      const q = [k]; id[k] = n;
      while (q.length) { const c = q.pop(), x = c % GW, y = (c - x) / GW;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH) return; const d = Y * GW + X; if (id[d] < 0 && raw[d] === raw[k]) { id[d] = n; q.push(d); } }); }
      n++;
    }
    // 太小的（被海切剩一兩格）併到旁邊最大的那塊
    const sizes = () => { const s = new Array(n).fill(0); for (let k = 0; k < N; k++) if (id[k] >= 0) s[id[k]]++; return s; };
    let size = sizes();
    for (let k = 0; k < N; k++) {
      const p = id[k]; if (p < 0 || size[p] >= 8) continue;
      const x = k % GW, y = (k - x) / GW; let best = -1;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= GW || Y >= GH) return; const q = id[Y * GW + X]; if (q >= 0 && q !== p && (best < 0 || size[q] > size[best])) best = q; });
      if (best >= 0) { for (let c = 0; c < N; c++) if (id[c] === p) id[c] = best; size = sizes(); }
    }
    // 重新編號 0..P-1
    const remap = new Map(); for (let k = 0; k < N; k++) if (id[k] >= 0 && !remap.has(id[k])) remap.set(id[k], remap.size);
    for (let k = 0; k < N; k++) if (id[k] >= 0) id[k] = remap.get(id[k]);
    const P = remap.size, cells = Array.from({ length: P }, () => []), nb = Array.from({ length: P }, () => new Set()), border = new Array(P).fill(false);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const k = y * GW + x, p = id[k]; if (p < 0) continue;
      cells[p].push(k);
      if (x <= 1 || y <= 1 || x >= GW - 2 || y >= GH - 2) border[p] = true;   // 世界邊邊那圈留給海
      if (x + 1 < GW) { const q = id[k + 1]; if (q >= 0 && q !== p) { nb[p].add(q); nb[q].add(p); } }
      if (y + 1 < GH) { const q = id[k + GW]; if (q >= 0 && q !== p) { nb[p].add(q); nb[q].add(p); } }
    }
    const center = cells.map(cs => { let sx = 0, sy = 0; cs.forEach(k => { sx += k % GW; sy += Math.floor(k / GW); }); return [(sx / cs.length + .5) * C, (sy / cs.length + .5) * C]; });
    // 橋：兩頭所在的地塊算相連（nbLand 只算陸地上連著的，工地合併、內海判斷用）
    const at = (px, py) => id[Math.floor(py / C) * GW + Math.floor(px / C)], nbLand = nb.map(s => [...s].sort((a, b) => a - b));
    const bridges = BRIDGES.map(([x1, y1, x2, y2]) => ({ a: at(x1, y1), b: at(x2, y2), x1, y1, x2, y2 })).filter(b => b.a >= 0 && b.b >= 0 && b.a !== b.b);
    bridges.forEach(b => { nb[b.a].add(b.b); nb[b.b].add(b.a); });
    WORLD = { id, P, cells, nb: nb.map(s => [...s].sort((a, b) => a - b)), nbLand, border, center, bridges, islet: at(ISLET[0], ISLET[1]) };
    WORLD.start = startPlots();
    WORLD.lots = makeLots();
    return WORLD;
  }

  // ---------- 設施的位置 ----------
  // 某一級的圖放在哪（像素）：{ x, y, w, h, shore }（shore：碼頭、別墅的海岸線在第幾列，世界座標）
  function rect(key, lv) {
    const f = FAC[key], [w, h, sh] = f.sprites[lv - 1];
    if (f.mode === 'br') { const gap = sh != null ? sh - h : 2; return { x: f.ax - w, y: f.ay - gap - h, w, h }; }
    if (f.mode === 'bl') return { x: f.ax, y: f.ay - h, w, h };
    if (f.mode === 'bc') return { x: Math.round(f.ax - w / 2), y: f.ay - h, w, h };
    if (f.mode === 'shoreS') return { x: Math.round(f.ax - w / 2), y: f.ay - sh, w, h, shoreS: f.ay };   // 度假村：海岸線對齊、陸地在下（海在上）
    return { x: Math.round(f.ax - w / 2), y: f.ay - sh, w, h, shore: f.ay };   // shore：海岸線對齊
  }
  // 這一級要先有哪幾塊地（格子中心在圖裡的那幾格；碼頭只算岸上那段）
  function needPlots(key, lv) {
    const W = world(), r = rect(key, lv), out = new Set(), bad = [];
    const y1 = r.shore != null ? r.shore : r.y + r.h, y0 = r.shore != null ? Math.min(r.y, r.shore - C) : r.shoreS != null ? r.shoreS : r.y + 3;   // 碼頭：岸邊那一排格子一定要是陸地；度假村只算海岸線以下（陸地那段）
    for (let y = Math.floor(y0 / C); y < Math.ceil(y1 / C); y++) for (let x = Math.floor(r.x / C); x < Math.ceil((r.x + r.w) / C); x++) {
      const cx = (x + .5) * C, cy = (y + .5) * C;
      if (cx < r.x + 3 || cx > r.x + r.w - 3 || cy < y0 || cy > y1 - 1) continue;
      const p = W.id[y * GW + x]; if (p >= 0) out.add(p); else bad.push([x, y]);
    }
    return { plots: [...out].sort((a, b) => a - b), bad };
  }
  // 工地的地合成一大塊（2026-11-24 使用者說有設施的地切太碎、不好點、容易誤觸）：
  // 每種設施每一階新多出來的那幾塊（不算送的、前面已經併過的）併成一塊「工地」，連著的才併在一起。
  // 只是畫面上、點的時候當一塊：價錢、島的等級還是照裡面有幾塊算（一次買 n 塊 = 第 b+1～b+n 塊的價錢加起來），存檔也還是一塊一塊記。
  function makeLots() {
    const W = WORLD, of = new Array(W.P).fill(null), list = [], start = new Set(W.start);
    FAC_KEYS.forEach(k => { if (FAC[k].noLot) return; const seen = new Set(); FAC[k].levels.forEach((_, l) => {
      const ps = needPlots(k, l + 1).plots, inc = new Set(ps.filter(p => !seen.has(p) && !start.has(p) && !W.border[p] && !of[p])); ps.forEach(p => seen.add(p));
      inc.forEach(p => { if (of[p]) return; const g = [p], q = [p]; of[p] = g; while (q.length) { const c = q.pop(); W.nbLand[c].forEach(d => { if (inc.has(d) && !of[d]) { of[d] = g; g.push(d); q.push(d); } }); }
        g.sort((a, b) => a - b); if (g.length > 1) { g.k = k; g.lv = l + 1; list.push(g); } else of[p] = null; });
    }); });
    const center = g => { let sx = 0, sy = 0, n = 0; g.forEach(p => W.cells[p].forEach(c => { sx += c % GW; sy += Math.floor(c / GW); n++; })); return [(sx / n + .5) * C, (sy / n + .5) * C]; };
    list.forEach(g => { g.center = center(g); });
    return { of, list };
  }
  const lotOf = p => { const W = world(); return (W.lots.of[p]) || [p]; };
  const lotCenter = p => { const W = world(), g = W.lots.of[p]; return g ? g.center : W.center[p]; };

  // 一開始送的地：帳篷、腳踏車棚、小木台底下那幾塊＋把它們連起來
  // 群島：一開始不送中間小島（找連起來的路時跳過），家和車庫用那座木橋連
  function startPlots() {
    const W = WORLD, own = new Set();
    [['house', 1], ['garage', 1], ['dock', 1]].forEach(([k, l]) => needPlots(k, l).plots.forEach(p => own.add(p)));
    // 用最短的地塊路徑把幾群連起來（BFS）
    const groups = () => { const g = new Map(); let n = 0; own.forEach(p => { if (g.has(p)) return; const q = [p]; g.set(p, n); while (q.length) { const c = q.pop(); W.nb[c].forEach(d => { if (own.has(d) && !g.has(d)) { g.set(d, n); q.push(d); } }); } n++; }); return { g, n }; };
    for (let guard = 0; guard < 10; guard++) {
      const { g, n } = groups(); if (n <= 1) break;
      const from = [...own].filter(p => g.get(p) === 0), prev = new Map(from.map(p => [p, -1])), q = from.slice(); let hit = -1;
      while (q.length && hit < 0) { const c = q.shift(); for (const d of W.nb[c]) { if (prev.has(d) || d === W.islet) continue; prev.set(d, c); if (own.has(d) && g.get(d) !== 0) { hit = d; break; } q.push(d); } }
      if (hit < 0) break;
      for (let c = prev.get(hit); c >= 0 && !own.has(c); c = prev.get(c)) own.add(c);
    }
    return [...own].sort((a, b) => a - b);
  }

  // ---------- 存檔 ----------
  // { v: 1, items: [ { id: 'i1', key: 'island', plots: [擁有的地塊（含送的）], bought: 買過幾塊 },
  //                  { id: 'f-house', key: 'house', lv: 1, in: 'i1', at: 'house' }, … ] }
  // 設施的 at 先是工地的名字（位置固定）；之後開放移動，改成格子座標就好。
  function fresh() {
    const W = world();
    const items = [{ id: 'i1', key: 'island', plots: W.start.slice(), bought: 0 }];
    Object.keys(START).forEach(k => items.push({ id: 'f-' + k, key: k, lv: START[k], in: 'i1', at: k }));
    return { v: 1, items };
  }
  function clean(s) {   // 讀進來的存檔整理一下（壞掉的就重新開始）
    if (!s || s.v !== 1 || !Array.isArray(s.items)) return fresh();
    const W = world(), isl = s.items.find(i => i && i.key === 'island');
    if (!isl || !Array.isArray(isl.plots)) return fresh();
    const plots = [...new Set(W.start.concat(isl.plots.filter(p => Number.isInteger(p) && p >= 0 && p < W.P)))].sort((a, b) => a - b);
    const items = [{ id: 'i1', key: 'island', plots, bought: Math.max(0, Math.floor(Number(isl.bought) || 0)) }];
    FAC_KEYS.forEach(k => { const it = s.items.find(i => i && i.key === k), max = FAC[k].levels.length; const lv = it ? Math.max(0, Math.min(max, Math.floor(Number(it.lv) || 0))) : (START[k] || 0); if (lv) items.push({ id: 'f-' + k, key: k, lv, in: 'i1', at: k }); });
    const seenV = new Set();
    s.items.forEach(i => {
      if (!i || i.key === 'island' || FAC[i.key]) return;
      if (VEH[i.key]) {   // 車、船：每種一台；停的位子不對就收進寄放處
        if (seenV.has(i.key)) return; seenV.add(i.key);
        const v = { id: 'v-' + i.key, key: i.key, in: 'depot' }, f = VEH[i.key].fac, lv = (items.find(t => t.key === f) || {}).lv || 0;
        if (i.in === 'f-' + f && lv && FAC[f].slots && Number.isInteger(i.at) && i.at >= 0 && i.at < FAC[f].slots[lv - 1].length) { v.in = i.in; v.at = i.at; }
        items.push(v); return;
      }
      if (FURN[i.key]) {   // 家具：寄放的疊成一筆（qty），擺著的一件一筆；房間、位子不對的收回倉庫
        const nc = FURN[i.key].colors.length, c = Math.max(0, Math.min(nc - 1, Math.floor(Number(i.c) || 0)));
        if (i.in === 'depot') { const q = Math.max(0, Math.min(99, Math.floor(Number(i.qty) || 0))); if (q) addStack(items, i.key, c, q); return; }
        if (typeof i.in === 'string' && i.in.indexOf('room:') === 0 && Array.isArray(i.at) && /^u\d{1,6}$/.test(String(i.id))) { items.push({ id: i.id, key: i.key, c, in: i.in, at: [Math.floor(Number(i.at[0]) || 0), Math.floor(Number(i.at[1]) || 0)], rot: Math.floor(Number(i.rot) || 0) & 3 }); return; }
        addStack(items, i.key, c, 1); return;
      }
      if (CLOTH[i.key]) {   // 衣服：倉庫或某個衣櫃裡（疊數量）；衣櫃在不在、裝不裝得下最後 fixHolds() 再看
        const c = Math.max(0, Math.min(CLOTH[i.key].colors.length - 1, Math.floor(Number(i.c) || 0))), q = Math.max(0, Math.min(99, Math.floor(Number(i.qty) || 0)));
        if (q) addCloth(items, i.key, c, typeof i.in === 'string' && /^wr:u\d+$/.test(i.in) ? i.in : 'depot', q); return;
      }
      if (COLL[i.key]) {   // 藏品：倉庫的疊數量；擺在展示櫃的一件一筆
        if (typeof i.in === 'string' && /^case:u\d+$/.test(i.in) && Number.isInteger(i.at)) { if (!items.some(t => t.in === i.in && t.at === i.at && COLL[t.key])) items.push({ id: 'cp-' + i.in.slice(5) + '-' + i.at, key: i.key, in: i.in, at: i.at }); else addColl(items, i.key, 1); return; }
        const q = Math.max(0, Math.min(999, Math.floor(Number(i.qty) || 0))); if (q) addColl(items, i.key, q); return;
      }
      if (i.key === 'gstat') { if (!items.some(t => t.key === 'gstat')) items.push({ id: 'gstat', key: 'gstat', n: Math.max(0, Math.floor(Number(i.n) || 0)) }); return; }
      if (i.key === 'style' && typeof i.room === 'string' && /^[a-z]{1,12}$/.test(i.room)) { if (!items.some(t => t.key === 'style' && t.room === i.room)) items.push({ id: 'style-' + i.room, key: 'style', room: i.room, floor: Math.max(0, Math.min(FLOORS.length - 1, Math.floor(Number(i.floor) || 0))), paper: Math.max(0, Math.min(PAPERS.length - 1, Math.floor(Number(i.paper) || 0))) }); return; }
      if (i.key === 'layout' && typeof i.room === 'string' && /^[a-z]{1,12}$/.test(i.room) && Number.isInteger(i.slot) && i.slot >= 0 && i.slot < LAYOUT_N) {   // 佈置存檔（2026-12-03）
        if (items.some(t => t.key === 'layout' && t.room === i.room && t.slot === i.slot)) return;
        const list = (Array.isArray(i.list) ? i.list : []).filter(e => e && FURN[e.k] && Array.isArray(e.at)).slice(0, LAYOUT_MAX).map(e => { const o = { k: e.k, c: Math.max(0, Math.min(FURN[e.k].colors.length - 1, Math.floor(Number(e.c) || 0))), at: [Math.floor(Number(e.at[0]) || 0), Math.floor(Number(e.at[1]) || 0)], rot: Math.floor(Number(e.rot) || 0) & 3 }; if (/^u\d{1,6}$/.test(String(e.id))) o.id = String(e.id); return o; });
        items.push({ id: 'lay-' + i.room + '-' + i.slot, key: 'layout', room: i.room, slot: i.slot, name: layName(i.name) || '佈置 ' + (i.slot + 1), floor: Math.max(0, Math.min(FLOORS.length - 1, Math.floor(Number(i.floor) || 0))), paper: Math.max(0, Math.min(PAPERS.length - 1, Math.floor(Number(i.paper) || 0))), list }); const T = Math.floor(Number(i.t)); if (T > 0 && T < 1e14) items[items.length - 1].t = T; return;
      }
      if (i.key === 'diary') {   // 小日記（2026-12-01）：只留看得懂的那幾種、最新的 DIARY_MAX 條
        if (items.some(t => t.key === 'diary')) return;
        const arg = v => typeof v === 'number' ? (isFinite(v) ? Math.round(v) : 0) : String(v).slice(0, 24);
        const e = (Array.isArray(i.e) ? i.e : []).filter(x => Array.isArray(x) && Number.isInteger(x[0]) && DIARY_CODES.includes(x[1])).slice(-DIARY_MAX).map(x => [x[0], x[1]].concat(x.slice(2, x[1] === 'thief' ? 6 : 4).map(arg)));   // thief（前夫的備份鑰匙）多兩格：第幾種寫法、今天第幾次
        const f = [...new Set((Array.isArray(i.f) ? i.f : []).filter(x => typeof x === 'string' && /^[a-z0-9_:]{1,24}$/.test(x)))].slice(0, 300);
        items.push({ id: 'diary', key: 'diary', e, f }); return;
      }
      if (i.key === 'deco') { const ok = (a, n) => (Array.isArray(a) ? a : []).filter(x => Number.isInteger(x) && x >= 0 && x < n); if (!items.some(t => t.key === 'deco')) { const d = { id: 'deco', key: 'deco', floors: [...new Set(ok(i.floors, FLOORS.length))], papers: [...new Set(ok(i.papers, PAPERS.length))] }, sb = [...new Set(ok(i.stairs, STAIRS.length))].filter(x => STAIRS[x].p);
          if (sb.length) d.stairs = sb; if (Number.isInteger(i.stair) && i.stair > 0 && sb.includes(i.stair)) d.stair = i.stair;   // 樓梯樣式（2026-12-04）：沒買過的不能用，舊存檔沒有欄位就是原木
          items.push(d); } return; }
      items.push(i);   // 之後的東西（衣服、藏品…）原樣留著
    });
    // 同一格停了兩台的，後面那台收回寄放處
    const taken = new Set(); items.forEach(v => { if (!VEH[v.key] || v.in === 'depot') return; const t = v.in + ':' + v.at; if (taken.has(t)) { v.in = 'depot'; delete v.at; } else taken.add(t); });
    // 擺著的家具：房間不在了、位子不對、跟別的疊到，一件一件檢查，不行的收回倉庫
    const tmp = { v: 1, items }; const placed = items.filter(t => FURN[t.key] && t.in !== 'depot');
    placed.forEach(t => { t._skip = true; });
    placed.forEach(t => { delete t._skip; const rid = t.in.slice(5), chk = canPlace(tmp, rid, t.key, t.at[0], t.at[1], t.rot, t.id); if (!chk.ok) { tmp.items = tmp.items.filter(q => q !== t); addStack(tmp.items, t.key, t.c, 1); } else t.rot = chk.rot; });
    fixHolds(tmp);
    return { v: 1, items: tmp.items };
  }
  // ---- 衣服、藏品的小工具 ----
  function addCloth(items, key, c, where, q) {
    let st = items.find(t => t.key === key && t.c === c && t.in === where);
    if (!st) { st = { id: (where === 'depot' ? 'cd-' : 'w-') + key + '-' + c + (where === 'depot' ? '' : '-' + where.slice(3)), key, c, in: where, qty: 0 }; items.push(st); }
    const room = 99 - st.qty, add = Math.min(room, q); st.qty += add; return q - add;
  }
  function addColl(items, key, q) { let st = items.find(t => t.key === key && t.in === 'depot'); if (!st) { st = { id: 'cs-' + key, key, in: 'depot', qty: 0 }; items.push(st); } st.qty = Math.min(999, st.qty + q); }
  // 衣櫃、展示櫃（擺在屋裡的那一件）
  const holders = (s, t) => s.items.filter(i => FURN[i.key] && HOLD[i.key] && HOLD[i.key].t === t && i.in !== 'depot');
  const wrStacks = (s, uid) => s.items.filter(i => CLOTH[i.key] && i.in === 'wr:' + uid);
  const caseItems = (s, uid) => s.items.filter(i => COLL[i.key] && i.in === 'case:' + uid);
  // 衣櫃、展示櫃不見了（收回倉庫、賣掉、房間沒了）或裝太多：裡面的東西回倉庫
  function fixHolds(s) {
    const ok = new Map(holders(s, 'wr').concat(holders(s, 'case')).map(i => [i.id, i]));
    s.items.filter(i => CLOTH[i.key] && i.in !== 'depot').forEach(i => { const u = ok.get(i.in.slice(3)); if (!u || HOLD[u.key].t !== 'wr') { s.items = s.items.filter(t => t !== i); addCloth(s.items, i.key, i.c, 'depot', i.qty); } });
    holders(s, 'wr').forEach(u => { const st = wrStacks(s, u.id); st.slice(HOLD[u.key].n).forEach(i => { s.items = s.items.filter(t => t !== i); addCloth(s.items, i.key, i.c, 'depot', i.qty); }); });
    s.items.filter(i => COLL[i.key] && i.in !== 'depot').forEach(i => { const u = ok.get(i.in.slice(5)); if (!u || HOLD[u.key].t !== 'case' || !(i.at >= 0 && i.at < HOLD[u.key].n)) { s.items = s.items.filter(t => t !== i); addColl(s.items, i.key, 1); } });
  }
  const clothCount = s => s.items.reduce((n, t) => n + (CLOTH[t.key] ? t.qty : 0), 0);
  const collCount = (s, k) => s.items.reduce((n, t) => n + (t.key === k ? (t.in === 'depot' ? t.qty : 1) : 0), 0);
  const clothSell = k => Math.floor(CLOTH[k].price / 2);
  // 扭一次：rng 回 0～1（網頁用 Math.random，之後後端用自己的）
  function rollGacha(rng) {
    const o = GACHA.odds, x = rng() * 100;
    if (x < o.key) return 'c_key';
    const y = x - o.key, grp = y < o.n ? 'n' : y < o.n + o.r ? 'r' : 'l', list = COLL_KEYS.filter(k => COLL[k].r === grp && k !== 'c_key');
    return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  }
  function addStack(items, key, c, q) {
    let st = items.find(t => t.key === key && t.in === 'depot' && t.c === c);
    if (!st) { st = { id: 'd-' + key + '-' + c, key, c, in: 'depot', qty: 0 }; items.push(st); }
    st.qty = Math.min(99, st.qty + q);
  }
  const island = s => s.items.find(i => i.key === 'island');
  const level = (s, k) => { const it = s.items.find(i => i.key === k); return it ? it.lv : 0; };
  function tierOf(s) { const n = island(s).plots.length; let t = 0; TIERS.forEach((x, i) => { if (n >= x.n) t = i; }); return t; }
  const nextTier = s => TIERS[tierOf(s) + 1] || null;

  // 這塊地能不能買
  function plotInfo(s, p) {
    const W = world(), own = new Set(island(s).plots);
    if (!(p >= 0 && p < W.P)) return { ok: false, why: '沒有這塊地' };
    if (own.has(p)) return { ok: false, why: '已經是你的了', owned: true };
    if (W.border[p]) return { ok: false, why: '太外海了，船開不到' };
    const g = lotOf(p), plots = g.filter(q => !own.has(q) && !W.border[q]), b = island(s).bought;
    let price = 0; plots.forEach((_, i) => { price += plotPrice(b + 1 + i); });
    const size = plots.reduce((n, q) => n + W.cells[q].length, 0), lot = g.length > 1 ? { k: g.k, lv: g.lv } : null;
    if (!plots.some(q => W.nb[q].some(r => own.has(r)))) return { ok: false, why: '要跟你的地連著才能買', price, size, plots, n: plots.length, lot };
    return { ok: true, price, size, plots, n: plots.length, lot };
  }
  // 某種設施的下一級：能不能蓋、差什麼
  function facInfo(s, k) {
    const f = FAC[k]; if (!f) return { ok: false, why: '沒有這種設施' };
    const lv = level(s, k), max = f.levels.length;
    if (lv >= max) return { ok: false, lv, max: true, why: '已經是最高級了' };
    if (f.closed && !lv) return { ok: false, lv, closed: true, why: `${f.name}還沒開放` };   // 還沒開放的設施（度假村：網頁沒開放時、後端不在試玩名單時設 closed）；已經蓋了的照常升級
    const nl = lv + 1, t = tierOf(s), cap = TIERS[t].cap[k] || 0, price = f.prices[nl - 1];
    const out = { lv, next: nl, name: f.levels[nl - 1], price };
    if (nl > cap) {
      const ti = TIERS.findIndex(x => (x.cap[k] || 0) >= nl);
      return Object.assign(out, { ok: false, needTier: ti, why: `島升到「${TIERS[ti].name}」才能蓋` });
    }
    if (f.needs) for (const q of Object.keys(f.needs)) if (level(s, q) < f.needs[q]) return Object.assign(out, { ok: false, why: `${FAC[q].name}要先蓋到「${FAC[q].levels[f.needs[q] - 1]}」` });
    const own = new Set(island(s).plots), miss = needPlots(k, nl).plots.filter(p => !own.has(p));
    if (miss.length) return Object.assign(out, { ok: false, miss, why: `工地還差 ${miss.length} 塊地` });
    return Object.assign(out, { ok: true });
  }

  // ---------- 屋內 ----------
  // 現在這一階的家有哪幾層、哪幾間：[{ n: '一樓', rooms: [...] }]；roomOf 找一間
  const floorsOf = s => ROOMS[level(s, 'house')] || [];
  const roomOf = (s, rid) => { for (const f of floorsOf(s)) for (const r of f.rooms) if (r.id === rid) return r; return null; };
  // 轉完之後占幾格 [寬, 高]（掛畫只占北牆）
  const fpOf = (k, rot) => { const f = FURN[k]; return rot & 1 ? [f.h, f.w] : [f.w, f.h]; };
  const layerOf = k => FURN[k].kind === 'pic' ? 'pic' : (FURN[k].kind === 'rug' || FURN[k].kind === 'rugone') ? 'rug' : 'obj';
  const placedIn = (s, rid) => s.items.filter(t => FURN[t.key] && t.in === 'room:' + rid && !t._skip);
  // 掛畫掛哪面牆：西牆 at = [-1, y]、北牆 at = [x, -1]；picAt 是沿著那面牆從第幾格開始
  const picWest = t => t.at[0] === -1 && t.at[1] >= 0;
  const picAt = t => picWest(t) ? t.at[1] : t.at[0];
  // 這間是這一層的第幾間（不是第一間的西牆有門）
  const roomIdx = (s, rid) => { for (const f of floorsOf(s)) { const i = f.rooms.findIndex(r => r.id === rid); if (i >= 0) return i; } return -1; };
  // 貼牆的家具：貼哪面牆就轉成面向房間（北 0、東 1、南 2、西 3）；prefer 是想要的方向，那面貼得到就用它
  function wallRots(room, k, x, y) {
    const out = [];
    [0, 1, 2, 3].forEach(r => { const [w, h] = fpOf(k, r); if ((r === 0 && y === 0) || (r === 1 && x + w === room.w) || (r === 2 && y + h === room.h) || (r === 3 && x === 0)) out.push(r); });
    return out;
  }
  // 放不放得下：回 { ok, rot（貼牆的會改成貼的那面）, why }
  // 佈置存檔（2026-12-03，使用者：一間房間存一套、每間 5 格免費、換的時候缺的跳過）：
  // items 裡一筆 { id: 'lay-房間-格', key: 'layout', room, slot, name, floor, paper, list: [{ k, c, at, rot, id }], t: 存的時間（毫秒） }；家具照款式和顏色記（id 只是盡量拿回同一件，衣櫃、展示櫃裡的東西才留得住）
  const LAYOUT_N = 5, LAYOUT_NAME = 8, LAYOUT_MAX = 120;
  const layName = v => String(v == null ? '' : v).replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, LAYOUT_NAME);
  const layoutsOf = (s, rid) => s.items.filter(t => t.key === 'layout' && t.room === rid).sort((a, b) => a.slot - b.slot);
  function canPlace(s, rid, k, x, y, rot, ignoreId) {
    const f = FURN[k], room = roomOf(s, rid); if (!f) return { ok: false, why: '沒有這件' }; if (!room) return { ok: false, why: '沒有這間房間' };
    x = Math.floor(Number(x)); y = Math.floor(Number(y)); rot = Math.floor(Number(rot) || 0) & 3;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, why: '位子不對' };
    const others = placedIn(s, rid).filter(t => t.id !== ignoreId);
    if (f.kind === 'pic') {   // 掛畫：北牆 at = [x, -1]（rot 0）、西牆 at = [-1, y]（rot 3，2026-12-04 加的；以前的存檔都是北牆）；同一面牆的不能疊
      const west = x === -1 && y >= 0;
      if (!west && y !== -1) return { ok: false, why: '掛畫要掛在牆上' };
      const p = west ? y : x, len = west ? room.h : room.w;
      if (p < 0 || p + f.w > len) return { ok: false, why: '牆不夠寬' };
      if (west && roomIdx(s, rid) > 0) { const mid = Math.floor(room.h / 2); if (y <= mid && y + f.w >= mid) return { ok: false, why: '這裡是門' }; }   // 不是第一間的西牆中間有門（1.2 格寬，跟屋內斜看的畫法一樣）
      if (others.some(t => layerOf(t.key) === 'pic' && picWest(t) === west && p < picAt(t) + FURN[t.key].w && picAt(t) < p + f.w)) return { ok: false, why: '這裡已經掛了一幅' };
      return { ok: true, rot: west ? 3 : 0 };
    }
    if (f.kind === 'one' || f.kind === 'rugone') rot = 0;
    if (f.kind === 'two' || f.kind === 'rug') rot &= 1;
    if (f.kind === 'wall' && !f.free) { const rs = wallRots(room, k, x, y); if (!rs.length) { const [w, h] = fpOf(k, rot); if (x < 0 || y < 0 || x + w > room.w || y + h > room.h) return { ok: false, why: '超出房間了' }; return { ok: false, why: `${f.name}要貼著牆` }; } if (!rs.includes(rot)) rot = rs[0]; }
    const [w, h] = fpOf(k, rot);
    if (x < 0 || y < 0 || x + w > room.w || y + h > room.h) return { ok: false, why: '超出房間了' };
    if ((room.block || []).some(([bx, by, bw, bh]) => x < bx + bw && bx < x + w && y < by + bh && by < y + h)) return { ok: false, why: '這裡是樓梯' };
    const L = layerOf(k);
    const hit = others.find(t => { if (layerOf(t.key) !== L) return false; const [tw, th] = fpOf(t.key, t.rot); return x < t.at[0] + tw && t.at[0] < x + w && y < t.at[1] + th && t.at[1] < y + h; });
    if (hit) return { ok: false, why: `這裡有${FURN[hit.key].name}了` };
    return { ok: true, rot };
  }
  // 一次搬一整組（2026-12-04）：moves = [{ id, x, y, rot }]，都在同一間；整組一起檢查（組裡的先全部拿起來，再一件一件放回新位子，所以組裡互換位子也可以）
  // 不改 s；回 { ok, rots: 每件真的用的方向 } 或 { ok: false, why, id: 卡住的那件 }
  function groupCheck(s, rid, moves) {
    if (!roomOf(s, rid)) return { ok: false, why: '沒有這間房間' };
    if (!Array.isArray(moves) || !moves.length || moves.length > LAYOUT_MAX) return { ok: false, why: '要搬的家具不對' };
    const ids = new Set(), its = [];
    for (const m of moves) {
      const id = m && String(m.id), t = s.items.find(q => q.id === id && FURN[q.key] && q.in === 'room:' + rid);
      if (!t || ids.has(id)) return { ok: false, why: '找不到這件' }; ids.add(id); its.push(t);
    }
    const copy = its.map(t => Object.assign({}, t, { _skip: true })), tmp = { v: 1, items: s.items.map(t => { const i = its.indexOf(t); return i >= 0 ? copy[i] : t; }) }, rots = [];
    for (let i = 0; i < copy.length; i++) {
      const t = copy[i], m = moves[i], chk = canPlace(tmp, rid, t.key, m.x, m.y, m.rot, t.id);
      if (!chk.ok) return { ok: false, why: `${FURN[t.key].name}：${chk.why}`, id: t.id };
      t.at = [Math.floor(Number(m.x)), Math.floor(Number(m.y))]; t.rot = chk.rot; delete t._skip; rots.push(chk.rot);
    }
    return { ok: true, rots };
  }
  // 家升級（房間變了）：同一間還在、擺得下的留著，其他收回倉庫
  function refitRooms(s) {
    const placed = s.items.filter(t => FURN[t.key] && t.in !== 'depot'); let off = 0;
    placed.forEach(t => { t._skip = true; });
    placed.forEach(t => { delete t._skip; const chk = canPlace(s, t.in.slice(5), t.key, t.at[0], t.at[1], t.rot, t.id); if (!chk.ok) { s.items = s.items.filter(q => q !== t); addStack(s.items, t.key, t.c, 1); off++; } });
    return off;
  }
  const furnCount = s => s.items.reduce((n, t) => n + (FURN[t.key] ? (t.in === 'depot' ? t.qty : 1) : 0), 0);
  const deco = s => s.items.find(t => t.key === 'deco') || { floors: [], papers: [] };
  // 沒換過的房間用的預設（2026-11-27 審稿，使用者同意）：廚房格子磁磚、臥室淺色木，其他木地板；壁紙都是第 0 種
  const styleDefault = (s, rid) => ({ floor: rid === 'kitchen' ? 3 : rid === 'bed' ? 0 : STYLE0.floor, paper: STYLE0.paper });
  const styleOf = (s, rid) => { const t = s.items.find(q => q.key === 'style' && q.room === rid); return t ? { floor: t.floor, paper: t.paper } : styleDefault(s, rid); };
  // 第 0 種壁紙在帳篷裡畫成帆布、小木屋畫成圓木牆（跟外面一樣），名字跟著換
  const floorName = (s, i) => i === 1 && level(s, 'house') === 1 ? '帆布地墊' : FLOORS[i] ? FLOORS[i].n : '';   // 帳篷裡第 1 種地板畫成帆布地墊
  const paperName = (s, i) => i === 0 && level(s, 'house') === 1 ? '帆布' : i === 0 && level(s, 'house') === 2 ? '圓木牆' : PAPERS[i] ? PAPERS[i].n : '';
  const hasFloor = (s, i, rid) => FLOORS[i] && (!FLOORS[i].p || deco(s).floors.includes(i) || (rid != null && styleDefault(s, rid).floor === i));   // 這間的預設不用買
  const hasPaper = (s, i) => PAPERS[i] && (!PAPERS[i].p || deco(s).papers.includes(i));
  // 樓梯樣式（2026-12-04）：整棟一起；只有房間裡有樓梯（block）的家才用得到
  const hasStair = (s, i) => !!STAIRS[i] && (!STAIRS[i].p || (deco(s).stairs || []).includes(i));
  const stairOf = s => { const i = deco(s).stair; return Number.isInteger(i) && hasStair(s, i) ? i : 0; };
  const stairHouse = s => floorsOf(s).some(fl => fl.rooms.some(r => r.block && r.block.length));
  function furnInfo(s, k) {
    const f = FURN[k]; if (!f) return { ok: false, why: '沒有這件' };
    if (f.closed) return { ok: false, price: f.price, closed: true, why: '還沒開賣' };   // 還沒開賣的批次（屏風，2026-12-07）：網頁、後端照開關設 closed；已經買了的照常擺
    if (f.season && !seasonOpen(f.season, null, f)) return { ok: false, price: f.price, why: f.zodiac != null ? `${ZODIAC[f.zodiac]}年的新春才賣` : `${SEASONS[f.season].name}家具只在${SEASONS[f.season].when}賣` };
    if (f.tier === '豪華' && level(s, 'house') < FURN_LUX_HOUSE) return { ok: false, price: f.price, why: `豪華家具要先有「${FAC.house.levels[FURN_LUX_HOUSE - 1]}」` };
    if (furnCount(s) >= FURN_MAX) return { ok: false, price: f.price, why: `家具最多 ${FURN_MAX} 件` };
    return { ok: true, price: f.price };
  }
  const furnSell = k => Math.floor(FURN[k].price / 2);

  // ---------- 車、船 ----------
  const vehOf = (s, k) => s.items.find(i => i.key === k && VEH[i.key]);
  const vehicles = s => s.items.filter(i => VEH[i.key]);
  // 某個設施現在那一階的位子（世界座標）：[{ i, x, y, w, h, cls, v: 停在這的 key }]
  function slotsOf(s, f) {
    const lv = level(s, f); if (!lv || !FAC[f].slots) return [];
    const r = rect(f, lv), occ = {};
    vehicles(s).forEach(v => { if (v.in === 'f-' + f) occ[v.at] = v.key; });
    return FAC[f].slots[lv - 1].map(([x, y, w, h, cls], i) => ({ i, x: r.x + x, y: r.y + y, w, h, cls, v: occ[i] || null }));
  }
  // 這台停不停得進這一格（級數要夠、太大台的停不進窄的位子）
  function fitWhy(k, slot) {
    const v = VEH[k];
    if (v.cls > slot.cls) return `這格只能停${CLS_NAME[v.fac][slot.cls]}${slot.cls > 1 ? '以下' : ''}`;
    if (!v.free && (v.w > slot.w + 22 || v.h > slot.h + 16)) return v.fac === 'airfield' ? '太大架，這格停不下' : '太大台，這格停不下';
    return '';
  }
  // 買這台：設施要蓋到同一級
  function vehInfo(s, k) {
    const v = VEH[k]; if (!v) return { ok: false, why: '沒有這台' };
    if (vehOf(s, k)) return { ok: false, owned: true, why: '已經有了', price: v.price };
    const lv = level(s, v.fac);
    if (lv < v.cls) return { ok: false, price: v.price, why: `${FAC[v.fac].name}要先蓋到「${FAC[v.fac].levels[v.cls - 1]}」` };
    return { ok: true, price: v.price };
  }
  // 找一個空的、停得進去的位子（級數剛好的優先，大位子留給大車）
  function freeSlot(s, k) {
    const f = VEH[k].fac; let best = null;
    slotsOf(s, f).forEach(sl => { if (sl.v || fitWhy(k, sl)) return; if (!best || sl.cls < best.cls) best = sl; });
    return best;
  }
  // 設施升級（位子變了）：照大到小重新停，停不下的收寄放處
  function reflow(s, f) {
    const list = vehicles(s).filter(v => VEH[v.key].fac === f && v.in === 'f-' + f).sort((a, b) => VEH[b.key].cls - VEH[a.key].cls);
    list.forEach(v => { v.in = 'depot'; delete v.at; });
    list.forEach(v => { const sl = freeSlot(s, v.key); if (sl) { v.in = 'f-' + f; v.at = sl.i; } });
  }
  const sellPrice = k => Math.floor(VEH[k].price / 2);

  // 做一件事：{ t: 'plot', p } 買地、{ t: 'build', k } 蓋或升一級。money 是錢包有多少。
  // 車船：{ t: 'buyv', k } 買（自動停進空位，沒空位放寄放處）、{ t: 'park', k, f, i } 停進某一格（有車就對調）、{ t: 'depot', k } 收進寄放處、{ t: 'sell', k } 賣掉（買價一半）
  // 回 { ok: true, cost, state, msg } 或 { ok: false, err }；不改原本的 state。
  function apply(s0, act, money, rng) {
    const r = apply0(s0, act, money, rng || Math.random);
    if (r.ok && r.state) { fixHolds(r.state); try { diaryLog(r.state, act, r, Date.now()); } catch (e) { } }
    return r;
  }

  // ---------- 小日記（2026-12-01）----------
  // 島上的大事自己寫進存檔：items 裡一筆 { id: 'diary', key: 'diary', e: [[分鐘, 代號, 參數…], …], f: [寫過的「第一次」] }
  // 存檔只放代號，字是畫面照代號寫（之後改文案不用動存檔）。只記第一次和大事，最多留 DIARY_MAX 條（舊的先丟）。
  const DIARY_MAX = 60;
  const DIARY_CODES = ['plot1', 'tier', 'build', 'veh1', 'vehbig', 'gacha1', 'coll', 'furn1', 'place1', 'cloth1', 'deco1', 'case1', 'rent1', 'rentbig', 'guest', 'guests', 'thief', 'resortok'];   // guest、guests：拜訪小島第二階段（2026-12-05）有人來蓋章；thief：前夫的備份鑰匙（2026-12-07）
  function diaryOf(s) { let d = s.items.find(t => t.key === 'diary'); if (!d) { d = { id: 'diary', key: 'diary', e: [], f: [] }; s.items.push(d); } if (!Array.isArray(d.e)) d.e = []; if (!Array.isArray(d.f)) d.f = []; return d; }
  // 有朋友來蓋章（拜訪小島第二階段，2026-12-05，後端 visitStamp 叫）：同一天前 3 位各寫一行 ['guest', 名字, 第幾種寫法]，
  // 第 4 位起合併成同一天一行 ['guests', 又來了幾位]（拿掉舊的那行、放到最新），不洗版。同一天同一個名字只記一次（後端也只在那天第一次蓋章時叫）
  function diaryGuest(s, now, name, v) {
    const d = diaryOf(s), m = Math.floor((now || Date.now()) / 60000), day = x => Math.floor((x + 480) / 1440), today = d.e.filter(x => day(x[0]) === day(m));
    const nm = Array.from(String(name == null ? '' : name).replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 12).join('') || '旅人';
    if (today.some(x => x[1] === 'guest' && x[2] === nm)) return false;
    if (today.filter(x => x[1] === 'guest').length < 3) d.e.push([m, 'guest', nm, Math.max(0, Math.floor(Number(v) || 0)) % 6]);
    else { const g = today.find(x => x[1] === 'guests'), n = g ? (Number(g[2]) || 0) + 1 : 1; if (g) d.e.splice(d.e.indexOf(g), 1); d.e.push([m, 'guests', n]); }
    if (d.e.length > DIARY_MAX) d.e.splice(0, d.e.length - DIARY_MAX);
    return true;
  }
  // 前夫用備份鑰匙摸走租金（2026-12-07，後端 islandSteal 叫）：['thief', 設施, 金額, 第幾種寫法, 今天第幾次]；同一天合併成一行（金額加總、次數加一、移到最新）
  function diaryThief(s, now, k, amount, v) {
    const d = diaryOf(s), m = Math.floor((now || Date.now()) / 60000), day = x => Math.floor((x + 480) / 1440);
    const a = Math.max(0, Math.floor(Number(amount) || 0)); if (!a) return false;
    const old = d.e.find(x => x[1] === 'thief' && day(x[0]) === day(m));
    if (old) { d.e.splice(d.e.indexOf(old), 1); d.e.push([m, 'thief', String(k || ''), (Number(old[3]) || 0) + a, Number(old[4]) || 0, (Number(old[5]) || 1) + 1]); }
    else d.e.push([m, 'thief', String(k || ''), a, Math.max(0, Math.floor(Number(v) || 0)) % 4, 1]);
    if (d.e.length > DIARY_MAX) d.e.splice(0, d.e.length - DIARY_MAX);
    return true;
  }
  function diaryAdd(s, now, flag, entry) {
    const d = diaryOf(s);
    if (flag) { if (d.f.includes(flag)) return false; d.f.push(flag); }
    d.e.push([Math.floor((now || Date.now()) / 60000)].concat(entry));
    if (d.e.length > DIARY_MAX) d.e.splice(0, d.e.length - DIARY_MAX);
    return true;
  }
  function diaryLog(s, act, r, now) {
    const t = act.t, k = String(act.k || '');
    if (t === 'plot') { diaryAdd(s, now, 'plot1', ['plot1']); if (r.tierUp) for (let ti = 1; ti <= r.tierUp; ti++) diaryAdd(s, now, 'tier' + ti, ['tier', ti]); }   // 一次跳兩級（工地那一大塊）兩級都寫
    else if (t === 'build' && r.built) diaryAdd(s, now, 'b:' + r.built + r.lv, ['build', r.built, r.lv]);
    else if (t === 'buyv' && VEH[k]) {   // 每一種設施的第一台；之後只記 $5 萬以上的（車船很多，每台都記會把日記洗掉）
      if (!diaryAdd(s, now, 'v:' + VEH[k].fac, ['veh1', k]) && VEH[k].price >= 50000) diaryAdd(s, now, 'v:' + k, ['vehbig', k]);
    }
    else if (t === 'gacha') { diaryAdd(s, now, 'gacha1', ['gacha1']); (r.got || []).forEach(g => { if (g.first && COLL[g.k] && COLL[g.k].r !== 'n') diaryAdd(s, now, 'c:' + g.k, ['coll', g.k]); }); }
    else if (t === 'buyf') diaryAdd(s, now, 'furn1', ['furn1', k]);
    else if (t === 'place') diaryAdd(s, now, 'place1', ['place1', k]);
    else if (t === 'buyc') diaryAdd(s, now, 'cloth1', ['cloth1', k]);
    else if ((t === 'deco' || t === 'stair') && r.cost > 0) diaryAdd(s, now, 'deco1', ['deco1']);
    else if (t === 'casein') diaryAdd(s, now, 'case1', ['case1', k]);
    // 度假村（2026-12-07）：碼頭、島的等級、南岸的地第一次湊齊（還沒蓋）就寫一行，只寫一次
    if (FAC.resort && !FAC.resort.closed && !level(s, 'resort') && facInfo(s, 'resort').ok) diaryAdd(s, now, 'resortok', ['resortok']);
  }
  // 收租寫日記：第一次、單次滿 1 萬、滿 10 萬（rentCollect 會直接改 s，前端和後端的存檔都跟著寫）
  function diaryRent(s, k, amount, now) {
    if (!(amount >= 1) || !s || !Array.isArray(s.items)) return;
    try {
      diaryAdd(s, now, 'rent1', ['rent1', amount, k]);
      if (amount >= 100000) diaryAdd(s, now, 'r100k', ['rentbig', amount, k]);
      else if (amount >= 10000) diaryAdd(s, now, 'r10k', ['rentbig', amount, k]);
    } catch (e) { }
  }
  function apply0(s0, act, money, rng) {
    const s = clean(JSON.parse(JSON.stringify(s0)));
    if (!act || typeof act !== 'object') return { ok: false, err: '看不懂要做什麼' };
    if (act.t === 'plot') {
      const p = Math.floor(Number(act.p)), info = plotInfo(s, p);
      if (!info.ok) return { ok: false, err: info.why };
      if (!(money >= info.price)) return { ok: false, err: '錢包不夠' };
      const before = tierOf(s), isl = island(s);
      info.plots.forEach(q => isl.plots.push(q)); isl.plots.sort((a, b) => a - b); isl.bought += info.n;   // 工地那一大塊：一次買 n 塊
      const after = tierOf(s);
      return { ok: true, cost: info.price, state: s, tierUp: after > before ? after : 0 };
    }
    if (act.t === 'build') {
      const k = String(act.k || ''), info = facInfo(s, k);
      if (!info.ok) return { ok: false, err: info.why };
      if (!(money >= info.price)) return { ok: false, err: '錢包不夠' };
      const it = s.items.find(i => i.key === k);
      if (it) it.lv = info.next; else s.items.push({ id: 'f-' + k, key: k, lv: info.next, in: 'i1', at: k });
      if (FAC[k].slots) reflow(s, k);
      const stowed = k === 'house' ? refitRooms(s) : 0;
      return { ok: true, cost: info.price, state: s, built: k, lv: info.next, stowed };
    }
    if (act.t === 'buyv') {
      const k = String(act.k || ''), info = vehInfo(s, k);
      if (!info.ok) return { ok: false, err: info.why };
      if (!(money >= info.price)) return { ok: false, err: '錢包不夠' };
      let sl = freeSlot(s, k), bumped = null; const v = { id: 'v-' + k, key: k, in: 'depot' };
      if (!sl) {   // 沒空位：大位子被小台的佔著，就請小台的讓位（先換到別的空位，沒有就收進寄放處）
        slotsOf(s, VEH[k].fac).forEach(q => { if (q.v && VEH[q.v].cls < VEH[k].cls && !fitWhy(k, q) && (!sl || VEH[q.v].cls < VEH[sl.v].cls)) sl = q; });
        if (sl) { const u = vehOf(s, sl.v); u.in = 'depot'; delete u.at; const q = freeSlot(s, u.key); if (q && q.i !== sl.i) { u.in = 'f-' + VEH[k].fac; u.at = q.i; } bumped = u.key; }
      }
      if (sl) { v.in = 'f-' + VEH[k].fac; v.at = sl.i; }
      s.items.push(v);
      return { ok: true, cost: info.price, state: s, parked: !!sl, bumped };
    }
    if (act.t === 'park') {
      const k = String(act.k || ''), v = vehOf(s, k); if (!v) return { ok: false, err: '你沒有這台' };
      const f = VEH[k].fac; if (act.f && act.f !== f) return { ok: false, err: { dock: '船要停碼頭', garage: '車要停車庫', airfield: '飛機要停停機坪', launchpad: '火箭要立在發射台' }[f] };
      const sl = slotsOf(s, f)[Math.floor(Number(act.i))]; if (!sl) return { ok: false, err: '沒有這個位子' };
      const why = fitWhy(k, sl); if (why) return { ok: false, err: why };
      if (sl.v === k) return { ok: true, cost: 0, state: s };
      if (sl.v) {   // 原本停的那台：能停到這台原本的位子就對調，不然收進寄放處
        const u = vehOf(s, sl.v), old = v.in === 'f-' + f ? slotsOf(s, f)[v.at] : null;
        if (old && !fitWhy(u.key, old)) { u.at = old.i; } else { u.in = 'depot'; delete u.at; }
      }
      v.in = 'f-' + f; v.at = sl.i;
      return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'depot') {
      const v = vehOf(s, String(act.k || '')); if (!v) return { ok: false, err: '你沒有這台' };
      v.in = 'depot'; delete v.at; return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'buyc') {   // 買衣服：先放進擺著的衣櫃（同一格疊、或有空格的），都滿了才放倉庫
      const k = String(act.k || ''), f = CLOTH[k]; if (!f) return { ok: false, err: '沒有這件' };
      const c = Math.floor(Number(act.c) || 0); if (!(c >= 0 && c < f.colors.length)) return { ok: false, err: '沒有這個顏色' };
      if (clothCount(s) >= CLOTH_MAX) return { ok: false, err: `衣服最多 ${CLOTH_MAX} 件` };
      if (!(money >= f.price)) return { ok: false, err: '錢包不夠' };
      const wrs = holders(s, 'wr'); let to = wrs.find(u => wrStacks(s, u.id).some(t => t.key === k && t.c === c && t.qty < 99)) || wrs.find(u => wrStacks(s, u.id).length < HOLD[u.key].n);
      const where = to ? 'wr:' + to.id : 'depot';
      if (addCloth(s.items, k, c, where, 1)) return { ok: false, err: '同一款最多疊 99 件' };
      return { ok: true, cost: f.price, state: s, into: to ? to.id : null };
    }
    if (act.t === 'sellc') {   // 賣倉庫裡的衣服（一件、一半）
      const k = String(act.k || ''), c = Math.floor(Number(act.c) || 0), st = CLOTH[k] && s.items.find(t => t.key === k && t.c === c && t.in === 'depot');
      if (!st || !st.qty) return { ok: false, err: '倉庫裡沒有這件' };
      st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st); return { ok: true, cost: -clothSell(k), state: s };
    }
    if (act.t === 'wrin' || act.t === 'wrout') {   // 衣服放進衣櫃／拿出來（一件）
      const k = String(act.k || ''), c = Math.floor(Number(act.c) || 0), u = holders(s, 'wr').find(i => i.id === act.uid); if (!u) return { ok: false, err: '找不到這個衣櫃' };
      const from = act.t === 'wrin' ? 'depot' : 'wr:' + u.id, to = act.t === 'wrin' ? 'wr:' + u.id : 'depot', st = CLOTH[k] && s.items.find(t => t.key === k && t.c === c && t.in === from);
      if (!st || !st.qty) return { ok: false, err: act.t === 'wrin' ? '倉庫裡沒有這件' : '衣櫃裡沒有這件' };
      if (act.t === 'wrin' && !wrStacks(s, u.id).some(t => t.key === k && t.c === c) && wrStacks(s, u.id).length >= HOLD[u.key].n) return { ok: false, err: `衣櫃滿了（${HOLD[u.key].n} 格）` };
      if (addCloth(s.items, k, c, to, 1)) return { ok: false, err: '同一款最多疊 99 件' };
      st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st); return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'gacha') {   // 扭蛋：一次或十次，扭到的進倉庫
      const n = act.n === 10 ? 10 : 1, cost = GACHA.price * n; if (!(money >= cost)) return { ok: false, err: '錢包不夠' };
      const got = [];
      for (let i = 0; i < n; i++) { const k = rollGacha(rng); got.push({ k, first: collCount(s, k) === 0 }); addColl(s.items, k, 1); }
      let g = s.items.find(t => t.key === 'gstat'); if (!g) { g = { id: 'gstat', key: 'gstat', n: 0 }; s.items.push(g); } g.n += n;
      got.forEach(x => { x.n = collCount(s, x.k); });
      return { ok: true, cost, state: s, got };
    }
    if (act.t === 'casein') {   // 藏品放進展示櫃的某一格（那格原本的回倉庫）
      const k = String(act.k || ''), u = holders(s, 'case').find(i => i.id === act.uid), at = Math.floor(Number(act.i));
      if (!u) return { ok: false, err: '找不到這個展示櫃' }; if (!(at >= 0 && at < HOLD[u.key].n)) return { ok: false, err: '沒有這一格' };
      const st = COLL[k] && s.items.find(t => t.key === k && t.in === 'depot'); if (!st || !st.qty) return { ok: false, err: '倉庫裡沒有這件' };
      const old = caseItems(s, u.id).find(t => t.at === at); if (old) { s.items = s.items.filter(t => t !== old); addColl(s.items, old.key, 1); }
      st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st);
      s.items.push({ id: 'cp-' + u.id + '-' + at, key: k, in: 'case:' + u.id, at }); return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'caseout') {
      const it = s.items.find(t => COLL[t.key] && t.in === 'case:' + act.uid && t.at === Math.floor(Number(act.i))); if (!it) return { ok: false, err: '這一格是空的' };
      s.items = s.items.filter(t => t !== it); addColl(s.items, it.key, 1); return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'buyf') {   // 買家具：先進倉庫
      const k = String(act.k || ''), info = furnInfo(s, k); if (!info.ok) return { ok: false, err: info.why };
      const c = Math.floor(Number(act.c) || 0); if (!(c >= 0 && c < FURN[k].colors.length)) return { ok: false, err: '沒有這個顏色' };
      const st = s.items.find(t => t.key === k && t.in === 'depot' && t.c === c); if (st && st.qty >= 99) return { ok: false, err: '同一款最多 99 件' };
      if (!(money >= info.price)) return { ok: false, err: '錢包不夠' };
      addStack(s.items, k, c, 1); return { ok: true, cost: info.price, state: s };
    }
    if (act.t === 'sellf') {   // 賣倉庫裡的家具（一件、買價一半）
      const k = String(act.k || ''), c = Math.floor(Number(act.c) || 0), st = FURN[k] && s.items.find(t => t.key === k && t.in === 'depot' && t.c === c);
      if (!st || !st.qty) return { ok: false, err: '倉庫裡沒有這件' };
      st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st);
      return { ok: true, cost: -furnSell(k), state: s };
    }
    if (act.t === 'place') {   // 從倉庫擺進房間
      const k = String(act.k || ''), c = Math.floor(Number(act.c) || 0), st = FURN[k] && s.items.find(t => t.key === k && t.in === 'depot' && t.c === c);
      if (!st || !st.qty) return { ok: false, err: '倉庫裡沒有這件' };
      const rid = String(act.room || ''), chk = canPlace(s, rid, k, act.x, act.y, act.rot); if (!chk.ok) return { ok: false, err: chk.why };
      st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st);
      const n = s.items.reduce((m, t) => { const q = /^u(\d+)$/.exec(String(t.id)); return q ? Math.max(m, +q[1]) : m; }, 0) + 1;
      const it = { id: 'u' + n, key: k, c, in: 'room:' + rid, at: [Math.floor(Number(act.x)), Math.floor(Number(act.y))], rot: chk.rot };
      s.items.push(it); return { ok: true, cost: 0, state: s, id: it.id };
    }
    if (act.t === 'move') {   // 擺著的家具換位子、轉方向（可以換房間）
      const it = s.items.find(t => t.id === act.id && FURN[t.key] && t.in !== 'depot'); if (!it) return { ok: false, err: '找不到這件' };
      const rid = String(act.room || it.in.slice(5)), chk = canPlace(s, rid, it.key, act.x, act.y, act.rot, it.id); if (!chk.ok) return { ok: false, err: chk.why };
      it.in = 'room:' + rid; it.at = [Math.floor(Number(act.x)), Math.floor(Number(act.y))]; it.rot = chk.rot; return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'gmove') {   // 一次搬一整組（2026-12-04）：{ t: 'gmove', room, moves: [{ id, x, y, rot }] }；任一件放不下就整組不動
      const rid = String(act.room || ''), chk = groupCheck(s, rid, act.moves); if (!chk.ok) return { ok: false, err: chk.why };
      act.moves.forEach((m, i) => { const it = s.items.find(t => t.id === String(m.id)); it.at = [Math.floor(Number(m.x)), Math.floor(Number(m.y))]; it.rot = chk.rots[i]; });
      return { ok: true, cost: 0, state: s };
    }
    if (act.t === 'stow') {   // 收回倉庫
      const it = s.items.find(t => t.id === act.id && FURN[t.key] && t.in !== 'depot'); if (!it) return { ok: false, err: '找不到這件' };
      s.items = s.items.filter(t => t !== it); addStack(s.items, it.key, it.c, 1); return { ok: true, cost: 0, state: s };
    }
    // 佈置存檔：laysave 存這間現在的擺法（蓋掉那一格）、layname 改名、laydel 刪、layload 換成那一套
    if (act.t === 'laysave' || act.t === 'layname' || act.t === 'laydel' || act.t === 'layload') {
      const rid = String(act.room || ''), slot = Math.floor(Number(act.slot)); if (!roomOf(s, rid)) return { ok: false, err: '沒有這間房間' };
      if (!(slot >= 0 && slot < LAYOUT_N)) return { ok: false, err: '沒有這一格' };
      const L = s.items.find(t => t.key === 'layout' && t.room === rid && t.slot === slot);
      if (act.t === 'laysave') {
        const list = s.items.filter(t => FURN[t.key] && t.in === 'room:' + rid).slice(0, LAYOUT_MAX).map(t => ({ k: t.key, c: t.c, at: [t.at[0], t.at[1]], rot: t.rot, id: t.id })), st = styleOf(s, rid);
        const name = layName(act.name) || (L && L.name) || '佈置 ' + (slot + 1);
        s.items = s.items.filter(t => t !== L); s.items.push({ id: 'lay-' + rid + '-' + slot, key: 'layout', room: rid, slot, name, floor: st.floor, paper: st.paper, list, t: Date.now() });   // t：存的時間（2026-12-03 使用者：存檔要有時間）
        return { ok: true, cost: 0, state: s, n: list.length };
      }
      if (!L) return { ok: false, err: '這一格是空的' };
      if (act.t === 'layname') { const name = layName(act.name); if (!name) return { ok: false, err: '名字不能空白' }; L.name = name; return { ok: true, cost: 0, state: s }; }
      if (act.t === 'laydel') { s.items = s.items.filter(t => t !== L); return { ok: true, cost: 0, state: s }; }
      // layload：這間的家具先拿起來；照存的一件一件擺回去（先用原本那件、再用這間拿起來的同款同色、再從倉庫拿）；沒有的、擺不下的跳過；剩下拿起來沒用到的收回倉庫
      const pool = s.items.filter(t => FURN[t.key] && t.in === 'room:' + rid); s.items = s.items.filter(t => !pool.includes(t));
      let n = s.items.concat(pool).reduce((m, t) => { const q = /^u(\d+)$/.exec(String(t.id)); return q ? Math.max(m, +q[1]) : m; }, 0);
      const miss = []; let put = 0;
      L.list.forEach(e => {
        const it = pool.find(t => t.id === e.id && t.key === e.k && t.c === e.c) || pool.find(t => t.key === e.k && t.c === e.c);
        const st = it ? null : s.items.find(t => t.key === e.k && t.in === 'depot' && t.c === e.c && t.qty > 0);
        if (!it && !st) { miss.push(e.k); return; }
        const chk = canPlace(s, rid, e.k, e.at[0], e.at[1], e.rot); if (!chk.ok) { miss.push(e.k); return; }
        if (it) { pool.splice(pool.indexOf(it), 1); it.at = [e.at[0], e.at[1]]; it.rot = chk.rot; s.items.push(it); }
        else { st.qty--; if (!st.qty) s.items = s.items.filter(t => t !== st); s.items.push({ id: 'u' + (++n), key: e.k, c: e.c, in: 'room:' + rid, at: [e.at[0], e.at[1]], rot: chk.rot }); }
        put++;
      });
      pool.forEach(t => addStack(s.items, t.key, t.c, 1));
      let sty = s.items.find(t => t.key === 'style' && t.room === rid); if (!sty) { sty = Object.assign({ id: 'style-' + rid, key: 'style', room: rid }, styleDefault(s, rid)); s.items.push(sty); }
      const noDeco = [];
      if (hasFloor(s, L.floor, rid)) sty.floor = L.floor; else noDeco.push(FLOORS[L.floor].n);
      if (hasPaper(s, L.paper)) sty.paper = L.paper; else noDeco.push(PAPERS[L.paper].n);
      return { ok: true, cost: 0, state: s, put, miss, stowed: pool.length, noDeco };
    }
    if (act.t === 'deco') {   // 換地板或壁紙（還沒有的順便買，之後每一間都能用）
      const rid = String(act.room || ''); if (!roomOf(s, rid)) return { ok: false, err: '沒有這間房間' };
      const isF = act.floor != null, i = Math.floor(Number(isF ? act.floor : act.paper)), list = isF ? FLOORS : PAPERS;
      if (!list[i]) return { ok: false, err: '沒有這種' };
      const owned = isF ? hasFloor(s, i, rid) : hasPaper(s, i), cost = owned ? 0 : list[i].p;
      if (!owned && list[i].season && !seasonOpen(list[i].season)) return { ok: false, err: `${SEASONS[list[i].season].name}限定，${SEASONS[list[i].season].when}才買得到` };
      if (!(money >= cost)) return { ok: false, err: '錢包不夠' };
      if (!owned) { let d = s.items.find(t => t.key === 'deco'); if (!d) { d = { id: 'deco', key: 'deco', floors: [], papers: [] }; s.items.push(d); } (isF ? d.floors : d.papers).push(i); }
      let st = s.items.find(t => t.key === 'style' && t.room === rid); if (!st) { st = Object.assign({ id: 'style-' + rid, key: 'style', room: rid }, styleDefault(s, rid)); s.items.push(st); }
      st[isF ? 'floor' : 'paper'] = i; return { ok: true, cost, state: s };
    }
    if (act.t === 'stair') {   // 換樓梯樣式（2026-12-04）：{ t: 'stair', i }；還沒有的順便買，整棟一起換（一樓樓梯、二樓樓梯口）
      if (!stairHouse(s)) return { ok: false, err: `要先有「${FAC.house.levels[3]}」才有樓梯` };
      const i = Math.floor(Number(act.i)); if (!STAIRS[i]) return { ok: false, err: '沒有這種' };
      const owned = hasStair(s, i), cost = owned ? 0 : STAIRS[i].p;
      if (!(money >= cost)) return { ok: false, err: '錢包不夠' };
      let d = s.items.find(t => t.key === 'deco'); if (!d) { d = { id: 'deco', key: 'deco', floors: [], papers: [] }; s.items.push(d); }
      if (!owned) d.stairs = (d.stairs || []).concat(i);
      if (i) d.stair = i; else delete d.stair;
      return { ok: true, cost, state: s };
    }
    if (act.t === 'sell') {
      const k = String(act.k || ''), v = vehOf(s, k); if (!v) return { ok: false, err: '你沒有這台' };
      s.items = s.items.filter(i => i !== v);
      return { ok: true, cost: -sellPrice(k), state: s };
    }
    return { ok: false, err: '看不懂要做什麼' };
  }
  // 收租（2026-12-01，企劃 docs/plans/jiayuan/rent.md）：蓋好的設施每小時自己有收入，各自存在自己的金庫，最多存 RENT_CAP_H 小時。
  // 每小時 ＝ 設施這一級的 RENT ＋ 停在這個設施位子上的車船飛機買價的萬分之 1.5（停在寄放處的、free 的（熱氣球、飛艇、火箭）不算）。
  // rent 是 { 設施: { at: 上次結算的毫秒, bank: 金庫裡的錢（可以有小數） } }；網頁試玩存在這支手機、正式存在後端（後端的時鐘）
  const RENT = { house: [240, 600, 1350, 2700, 4500], garage: [120, 360, 750, 1500, 2850], dock: [120, 360, 900, 1950, 3600], airfield: [900, 2100, 3900, 6600, 9000], launchpad: [6000, 10500, 15000], resort: [9000, 15000, 24000, 36000, 52000] };
  const RENT_NAME = { house: '民宿房租', garage: '代客停車', dock: '遊艇出租', airfield: '觀光飛行', launchpad: '太空旅遊', resort: '度假村' };
  const RENT_VEH = 0.00015, RENT_CAP_H = 12, RENT_TAG_H = 1;
  function rentRate(s, k, lv) {   // 每小時多少；lv 給了就算「蓋到那一級」的（升級卡片用，車船照現在停的）
    const L = lv == null ? level(s, k) : lv; if (!L) return { base: 0, veh: 0, total: 0 };
    const base = (RENT[k] || [])[L - 1] || 0;
    let veh = 0; vehicles(s).forEach(v => { const V = VEH[v.key]; if (V.fac === k && v.in === 'f-' + k && !V.free) veh += V.price * RENT_VEH; });
    return { base, veh, total: base + veh };
  }
  const rentHourly = s => FAC_KEYS.reduce((n, k) => n + rentRate(s, k).total, 0);
  // 結算到 now（照「現在的」設施和停的車算這一段；所以改設施、停車之前要先結算）。回新的 rent，不改原本的
  function rentSettle(rent, s, now) {
    const out = {};
    FAC_KEYS.forEach(k => {
      if (!level(s, k)) return;
      const r = rentRate(s, k).total, st = rent && rent[k] ? { at: isFinite(Number(rent[k].at)) && rent[k].at !== null && rent[k].at !== '' ? Number(rent[k].at) : now, bank: Math.max(0, Number(rent[k].bank) || 0) } : { at: now, bank: 0 };
      const h = Math.max(0, now - st.at) / 3600000, cap = r * RENT_CAP_H;
      if (st.bank < cap) st.bank = Math.min(cap, st.bank + r * h);
      st.at = now; out[k] = st;
    });
    return out;
  }
  // 看某個設施現在金庫有多少（不改）：{ bank, rate, hours（存了幾小時份）, full }
  function rentView(rent, s, k, now) {
    const st = rentSettle(rent, s, now)[k]; if (!st) return { bank: 0, rate: 0, hours: 0, full: false };
    const rate = rentRate(s, k).total;
    return { bank: st.bank, rate, hours: rate ? st.bank / rate : 0, full: rate > 0 && st.bank >= rate * RENT_CAP_H - 0.5 };
  }
  // 收一個設施的租：回 { rent: 新的, amount: 收到的整數 }（小數留在金庫）
  function rentCollect(rent, s, k, now) {
    const r = rentSettle(rent, s, now); if (!r[k]) return { rent: r, amount: 0 };
    const amount = Math.floor(r[k].bank); r[k].bank -= amount; diaryRent(s, k, amount, now); return { rent: r, amount };
  }

  // 小島值多少（身價・榜；送的不算）：每一樣照買價加起來。worthParts 拆成幾類給圖鑑「身價」那一塊
  function worthParts(s) {
    const o = { land: 0, fac: 0, veh: 0, furn: 0, deco: 0, cloth: 0, coll: 0 }, isl = island(s);
    for (let n = 1; n <= isl.bought; n++) o.land += plotPrice(n);
    FAC_KEYS.forEach(k => { const lv = level(s, k); for (let l = 1; l <= lv; l++) o.fac += FAC[k].prices[l - 1]; });
    vehicles(s).forEach(v => { o.veh += VEH[v.key].price; });
    s.items.forEach(i => { if (FURN[i.key]) o.furn += FURN[i.key].price * (i.in === 'depot' ? i.qty : 1); if (CLOTH[i.key]) o.cloth += CLOTH[i.key].price * i.qty; if (COLL[i.key]) o.coll += GACHA.price * (i.in === 'depot' ? i.qty : 1); });
    const d = deco(s); d.floors.forEach(i => { o.deco += FLOORS[i].p; }); d.papers.forEach(i => { o.deco += PAPERS[i].p; }); (d.stairs || []).forEach(i => { o.deco += STAIRS[i].p; });
    o.total = o.land + o.fac + o.veh + o.furn + o.deco + o.cloth + o.coll; return o;
  }
  const worth = s => worthParts(s).total;

  const R = { STRAIT, LAKE, ISLET, BRIDGES, lotOf, lotCenter, CLOTH, CLOTH_KEYS, CLOTH_MAX, COLL, COLL_KEYS, GACHA, RARE, HOLD, holders, wrStacks, caseItems, clothCount, collCount, clothSell, rollGacha, FURN, FURN_KEYS, FURN_MAX, FURN_LUX_HOUSE, FLOORS, PAPERS, STAIRS, hasStair, stairOf, stairHouse, STYLE0, ROOMS, floorsOf, roomOf, fpOf, layerOf, placedIn, picWest, picAt, roomIdx, wallRots, canPlace, groupCheck, furnCount, deco, styleOf, SEASONS, seasonOpen, cnyYear, lunarYear, ZODIAC, zodiacOf, setNow: t => { NOW = t; }, LAYOUT_N, LAYOUT_NAME, layoutsOf, styleDefault, floorName, paperName, hasFloor, hasPaper, furnInfo, furnSell, VEH, VEH_KEYS, CLS_NAME, vehOf, vehicles, slotsOf, fitWhy, vehInfo, freeSlot, sellPrice, C, GW, GH, COAST, SEA, FAC, FAC_KEYS, TIERS, START, hash, vnoise, inSea, world, rect, needPlots, plotPrice, fresh, clean, island, level, tierOf, nextTier, plotInfo, facInfo, apply, worth, worthParts, RENT, RENT_NAME, RENT_VEH, RENT_CAP_H, RENT_TAG_H, rentRate, rentHourly, rentSettle, rentView, rentCollect, DIARY_MAX, DIARY_CODES, diaryGuest, diaryThief, diary: s => ((s.items.find(t => t.key === 'diary') || {}).e || []) };
  root.XiaodaoRules = R;
  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);   // 後端（Apps Script）用 globalThis
