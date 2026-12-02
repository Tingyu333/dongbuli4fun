// 公司・開的規則（數字照 docs/plans/company/economy.md 第三版、內容照 midterm.md）。
// 只放「算」的東西，不碰畫面和存檔；之後接後端時照搬到 apps-script/Code.gs。
// 網站不放 emoji。
window.CompanyRules = (() => {
  // ---------- 公司階段 ----------
  const STAGES = [
    { key: 'garage', name: '車庫創業', seats: 3, conc: 3, base: 14.3, cost: 0, jobs: 0, inject: 33000, fee: 9000, sfee: 90000, refresh: 1500, train: 6000, equip: 10000, ad: 300, maxDur: 240 },
    { key: 'small', name: '小辦公室', seats: 5, conc: 4, base: 21.8, cost: 20000,   /* 使用者 2026-11-25：新人試玩不增資要好幾天，調低（原本 45000） */ jobs: 10, inject: 110000, fee: 27500, sfee: 270000, refresh: 4500, train: 20000, equip: 30000, ad: 800, maxDur: 480 },
    { key: 'floor', name: '整層樓', seats: 8, conc: 6, base: 33.8, cost: 350000, jobs: 40, inject: 280000, fee: 27500, sfee: 270000, refresh: 4500, train: 50000, equip: 80000, ad: 2000, maxDur: 480 },
    { key: '27f', name: '二十七樓整層', seats: 12, conc: 8, base: 43.5, cost: 1300000, jobs: 125, inject: 560000, fee: 27500, sfee: 270000, refresh: 4500, train: 100000, equip: 160000, ad: 3600, maxDur: 720 },
    { key: 'hq', name: '自己的大樓', seats: 20, conc: 12, base: 42.7, cost: 3300000, jobs: 300, inject: 900000, fee: 27500, sfee: 270000, refresh: 4500, train: 160000, equip: 260000, ad: 6000, maxDur: 720 },
  ];
  // 長短：分鐘、倍數（短的每分鐘比較好賺，獎勵在線上）
  const DURS = [{ m: 3, k: 3.5 }, { m: 12, k: 2 }, { m: 60, k: 1.3 }, { m: 240, k: 1 }, { m: 480, k: .9 }, { m: 720, k: .85 }];
  const STATS = [['spd', '速度'], ['care', '細心'], ['res', '研究'], ['neg', '談判']];
  const SALARY = .3;          // 薪水＝毛收入三成，照份數分
  const FAIL_PAY = .1;        // 做砸了客人只付一成、薪水扣一半
  const BOARD_EVERY = 3;      // 幾分鐘貼一張新的
  const BOARD_MAX = 4;        // 委託板最多幾張（打廣告多一張）
  const SUPER_LIFE = 10;      // 特好賺 10 分鐘沒接就撤
  const FREE_REFRESH = 180;   // 應徵每 3 小時免費換一批

  // ---------- 角色 ----------
  // 九位特殊角色：能力固定（加起來 14～15、有一項 5），一個專屬本事
  const SPECIALS = {
    julie: { name: '茱莉鴨', st: [3, 5, 4, 3], skill: '細心', skillText: '有她在，成功機率 +15%；但偶爾睡著，那件慢一點', lv10: 'Lv10：不會再睡著了', say: ['「這裡少一個句點。」', '「我沒有睡，我在閉眼檢查。」', '「下午兩點到四點不要吵我。」'] },
    xiaowu: { name: '小吳鴨', st: [3, 4, 5, 2], skill: '研究控', skillText: '要求研究的案子快 20%', lv10: 'Lv10：研究案快 35%', say: ['「這本書第 214 頁有寫。」', '「我把參考資料疊好了，請不要碰。」'] },
    nugget: { name: '雞塊', st: [5, 3, 2, 4], skill: '不要沾醬', skillText: '早餐店系列的案子多拿兩成', lv10: 'Lv10：早餐店系列多拿四成', say: ['「今天有人問我是不是早餐店的……我是設計師！只是剛好很香。」', '「研究我只有兩格……下次叫書很多的那位去吧。」'] },
    apple: { name: '蘋果鴨', st: [4, 3, 2, 5], skill: '甜點外交', skillText: '結案時三成機會客人多給小費', lv10: 'Lv10：小費機會變五成', say: ['「客人吃了蛋糕就什麼都好說。」', '「頭上的蘋果不能吃。」'] },
    raccoon: { name: '浣熊大王', st: [2, 3, 4, 5], skill: '閃閃發光', skillText: '大案多拿 15%', lv10: 'Lv10：大案多拿 30%', say: ['「再閃一點。」', '「這枚金幣是借你看的。」'] },
    captain: { name: '青江菜船長', st: [5, 3, 3, 4], skill: '跨夜航行', skillText: '8 小時、12 小時的跨夜案快 15%', lv10: 'Lv10：跨夜案快 25%', say: ['「全員就位，準備出航。」', '「今天風向很適合交稿。」'] },
    cat: { name: '店貓', st: [3, 4, 3, 5], skill: '招財', skillText: '結案多拿一成，但常常不在位子上', lv10: 'Lv10：招財變兩成', say: ['「……」（把筆推下桌）', '「喵。」（意思是：今天不加班）'] },
    dog: { name: '坐洗部的狗', st: [4, 5, 2, 3], skill: '泡泡加量', skillText: '同一組的人做砸的機率少一成', lv10: 'Lv10：同組做砸的機率少兩成', say: ['「大家做得很好，泡泡加量！」', '「洗完頭再想，想法會比較乾淨。」'] },
    mole: { name: '鼴鼠', st: [2, 4, 5, 3], skill: '挖到寶', skillText: '委託人系列做得比較快（一件算兩件）', lv10: 'Lv10：系列一件算三件', say: ['「挖到了！是一個錯字。」', '「帽子我還在找。」'] },
  };
  // 八種一般員工：名字、個性一句話
  const SPECIES = {
    pigeon: { talk: ['咕咕。', '窗外有麵包屑。', '文件我疊好了。'], sp: '鴿子', names: ['阿財', '咕咕', '小灰', '飛飛'], say: ['送件很快，常常在窗邊發呆', '會把文件疊得很整齊，然後坐在上面'] },
    sparrow: { talk: ['啾！今天好多事！', '我剛剛講到哪？', '客人說我好熱鬧。'], sp: '麻雀', names: ['啾啾', '小米', '阿雀'], say: ['嘴巴停不下來，客人都說很熱鬧', '動作很快，偶爾漏一兩個字'] },
    squirrel: { talk: ['我有個點子，先藏著。', '要不要吃堅果？', '抽屜還有零食。'], sp: '松鼠', names: ['栗子', '阿松', '核桃'], say: ['會把好點子藏起來，過幾天才拿出來', '抽屜裡永遠有零食'] },
    hamster: { talk: ['臉頰還塞得下。', '晚上我最有精神！', '這個我來。'], sp: '倉鼠', names: ['小麥', '湯圓', '肉鬆'], say: ['臉頰塞滿東西還是很認真', '晚上特別有精神'] },
    rabbit: { talk: ['客人剛剛嘆氣了。', '我跑錯樓了……', '耳朵聽到了。'], sp: '兔子', names: ['白白', '蘿蔔', '阿兔'], say: ['耳朵很靈，客人一句抱怨都不會漏', '跑很快，但常常跑錯方向'] },
    hedgehog: { talk: ['（縮成一團）', '做好了……可以嗎？', '不要誇我啦。'], sp: '刺蝟', names: ['小刺', '栗栗', '阿蝟'], say: ['做事很仔細，不太敢跟客人講話', '被誇獎會縮成一團'] },
    frog: { talk: ['呱！', '今天會下雨嗎？', '客人都記得我喔。'], sp: '青蛙', names: ['阿呱', '跳跳', '呱呱'], say: ['嗓門大，客人都記得他', '下雨天效率特別好'] },
    turtle: { talk: ['慢慢來，比較快。', '這行我做很久了。', '沒有做錯喔。'], sp: '烏龜', names: ['慢慢', '阿龜', '石頭'], say: ['很慢，但從來不會做錯', '已經在這行做很久了（他說的）'] },
  };
  const COLORS = ['本色', '淺色', '花色', '深色'];   // 一般員工四種顏色（角色圖 <種>-c1／c2／c3.png，docs/plans/company/colors.py 算的）

  // ---------- 委託人和系列 ----------
  const CLIENTS = {
    dog: { thanks: '泡泡洗髮精給你。頭洗乾淨，設計就會乾淨。', who: '坐洗部的狗', series: '坐洗部系列', jobs: ['會員集點卡', '泡泡價目表', '洗頭券', '新招牌', '開幕廣告'], gift: '一瓶泡泡洗髮精', other: ['洗頭椅說明書', '泡泡不要噴到客人告示'] },
    nugget: { thanks: '鑰匙圈不要沾醬。我是說真的。', who: '雞塊', series: '不要沾醬系列', jobs: ['「不要沾醬」識別標誌', '菜單', '外送貼紙', '制服', '早餐店聯名'], gift: '炸得剛好的雞塊鑰匙圈', other: ['自我介紹投影片', '「我不是早餐」貼紙'], breakfast: true },
    apple: { thanks: '這顆蘋果放多久都不會壞，跟你們做的東西一樣。', who: '蘋果鴨', series: '甜點店系列', jobs: ['冬季菜單拍照', '轉盤海報', '蛋糕盒', '會員卡', '甜點節'], gift: '一顆不會壞的蘋果', other: ['「頭上的蘋果不能吃」告示', '蛋糕名字比賽'] },
    raccoon: { thanks: '金幣是借你的喔。……好啦，送你。', who: '浣熊大王', series: '城堡官網系列', jobs: ['城堡官網・第七次改版', '城堡官網・第八次改版', '城堡官網・第九次改版', '城堡官網・第十次改版', '「還是第一版好」'], gift: '一枚金幣（他說是借你的）', other: ['金幣收據', '王冠保養手冊'] },
    captain: { thanks: '船舵掛在辦公室，公司就不會開錯方向。', who: '青江菜船長', series: '航海系列', jobs: ['航海日誌打字', '提單格式', '船名牌', '航線圖', '首航典禮'], gift: '迷你船舵', other: ['船上點名表', '「蘿蔔不是船員」告示'], minStage: 1 },
    mole: { thanks: '工地帽終於還了！結果我發現我不需要了，送你。', who: '鼴鼠', series: '礦坑系列', jobs: ['工地帽歸還道歉信', '礦坑日報', '安全標語', '結業證書', '礦坑導覽'], gift: '一頂工地帽（終於還了，結果送你）', other: ['礦坑地圖重畫', '挖到東西登記表'] },
    cat: { thanks: '蓋了這個章，你的公司就是我的地盤了。', who: '店貓', series: '台階系列', jobs: ['台階所有權登記', '鍵盤使用規定', '紙箱租約', '午後日照時刻表', '貓咪股東會'], gift: '招財貓爪印章', other: ['「這是我的位子」標示', '罐頭兌換券'] },
    julie: { thanks: '枕頭套洗過了（應該吧）。下午兩點到四點記得用。', who: '茱莉鴨', series: '午睡系列', jobs: ['「下午兩點到四點勿擾」告示', '枕頭說明書', '鼻涕泡泡專利', '午睡艙設計', '全國午睡日'], gift: '睡過的枕頭套', other: ['鬧鐘退貨單', '午睡排班表'] },
    xiaowu: { thanks: '這本放在最上面，書塔才會穩。', who: '小吳鴨', series: '書塔系列', jobs: ['精裝書目錄', '書背標籤', '疊書安全規範', '圖書館導覽', '世界最高的書塔'], gift: '一本精裝書', other: ['借書證', '「不要碰我的書」告示'] },
  };

  // ---------- 產業（使用者 2026-12-02：增加產業別，能接到的案子也不同；也要像韓國那種娛樂公司）----------
  // 開公司時選一次，之後可以用錢包付轉型費換（舊公司算設計工作室、可以免費換一次）。
  // 委託人還是那九位，但找你做的事跟著產業換；w 是條件常考哪一項能力（速度、細心、研究、談判）的比重，tags 是急件／大案／要先談抽到的比重。
  const INDUSTRIES = {
    design: { name: '設計工作室', say: '標誌、海報、菜單，什麼都畫', w: [1, 1, 1, 0], tags: ['rush', 'big', 'talk'] },
    soft: { name: '軟體公司', say: '寫 App、做系統，常常要查資料', w: [1, 1, 3, 0], tags: ['rush', 'big', 'talk'] },
    ad: { name: '廣告公關', say: '廣告、記者會、危機處理，很會講', w: [1, 1, 0, 3], tags: ['rush', 'big', 'talk', 'talk'] },
    arch: { name: '建築室內', say: '畫格局、改裝潢，一公分都不能差', w: [0, 3, 1, 0], tags: ['rush', 'big', 'big', 'talk'] },
    film: { name: '影音製作', say: '拍片、剪片、直播，手腳要快', w: [3, 1, 0, 1], tags: ['rush', 'rush', 'big', 'talk'] },
    food: { name: '餐飲顧問', say: '研發菜單、算成本，嘴巴要甜', w: [1, 2, 0, 2], tags: ['rush', 'big', 'talk', 'talk'] },
    idol: { name: '娛樂經紀', say: '選秀、出道、回歸打歌、世界巡迴', w: [2, 1, 0, 2], tags: ['rush', 'big', 'big', 'talk'] },
    logi: { name: '物流倉儲', say: '配送、倉儲、搬家，東西不能壞、也不能晚', w: [3, 2, 1, 0], tags: ['rush', 'rush', 'big', 'talk'] },   // 使用者 2026-12-02：再多加物流、旅宿
    hotel: { name: '旅宿經營', say: '民宿、旅館、度假村，房客說什麼都要接住', w: [0, 2, 1, 2], tags: ['rush', 'big', 'talk', 'talk'] },
  };
  const IND_KEYS = Object.keys(INDUSTRIES);
  // 每位委託人在各產業的系列五件（第五件是大案）和兩件零星的；設計工作室用 CLIENTS 原本的
  const IND_JOBS = {
    soft: {
      dog: [['洗頭預約 App', '泡泡庫存系統', '會員集點小程式', '排隊叫號機', '坐洗部官網上線'], ['洗頭椅韌體更新', '泡泡太多的錯誤回報']],
      nugget: [['點餐 App', '「不要沾醬」勾選框', '外送追蹤系統', '早餐店收銀系統', '早餐店聯名 App'], ['炸鍋溫度監控', '「我不是早餐」辨識程式']],
      apple: [['甜點預購系統', '轉盤抽獎程式', '蛋糕庫存表', '會員 App', '甜點節售票系統'], ['「蘋果不能吃」提醒推播', '蛋糕命名產生器']],
      raccoon: [['城堡 App・第一版', '城堡 App・第二版', '金幣記帳系統', '王冠登入驗證', '「還是第一版好」'], ['金幣收據列印', '王座預約系統']],
      captain: [['航海日誌 App', '船位追蹤系統', '提單系統', '自動駕駛（蘿蔔版）', '首航直播系統'], ['船員打卡程式', '「蘿蔔不是船員」偵測']],
      mole: [['礦坑地圖 App', '挖到寶登記系統', '工地帽借還系統', '礦坑日報後台', '礦坑導覽 App'], ['地底訊號加強', '鑽頭計數器']],
      cat: [['台階預約系統', '鍵盤防踩模式', '紙箱租約平台', '日照追蹤 App', '貓咪股東會投票系統'], ['「這是我的位子」偵測', '罐頭訂閱系統']],
      julie: [['午睡鬧鐘 App', '勿擾模式', '鼻涕泡泡偵測', '午睡艙控制面板', '全國午睡日報名系統'], ['鬧鐘延後鍵', '午睡排班系統']],
      xiaowu: [['藏書管理系統', '書背掃描 App', '書塔倒塌預警', '圖書館借還系統', '世界最高書塔直播系統'], ['借書證 App', '「不要碰我的書」警報']],
    },
    ad: {
      dog: [['泡泡洗髮精廣告', '坐洗部代言人', '洗頭挑戰活動', '電視廣告', '坐洗部記者會'], ['泡泡噴到客人道歉聲明', '洗頭前後對比照']],
      nugget: [['「不要沾醬」口號', '雞塊代言照', '外送廣告', '制服發表會', '早餐店聯名記者會'], ['「我不是早餐」澄清稿', '炸物香氣廣告']],
      apple: [['冬季甜點廣告', '轉盤抽獎活動', '蛋糕試吃會', '會員招募廣告', '甜點節記者會'], ['「頭上的蘋果不能吃」聲明', '網紅開箱邀約']],
      raccoon: [['城堡形象廣告', '大王的閃亮宣言', '金幣節活動', '王冠巡迴展', '「還是第一版好」危機處理'], ['金幣借據澄清稿', '大王專訪']],
      captain: [['航海形象廣告', '船長代言照', '出航倒數活動', '船名徵選', '首航記者會'], ['船員招募廣告', '「蘿蔔不是船員」聲明']],
      mole: [['礦坑觀光廣告', '工地帽道歉記者會', '安全宣導活動', '挖寶節', '礦坑導覽招生'], ['地底直播企劃', '挖到東西新聞稿']],
      cat: [['台階形象廣告', '店貓代言照', '紙箱節', '曬太陽活動', '貓咪股東會記者會'], ['「把筆推下桌」道歉聲明', '罐頭廣告']],
      julie: [['午睡推廣廣告', '勿擾宣言', '枕頭代言照', '午睡艙發表會', '全國午睡日記者會'], ['「我沒有睡」澄清稿', '打呼抱怨回覆']],
      xiaowu: [['讀書月廣告', '書塔挑戰活動', '精裝書代言照', '圖書館開幕活動', '世界最高書塔記者會'], ['書倒了道歉聲明', '好書推薦廣告']],
    },
    arch: {
      dog: [['洗頭椅擺位圖', '等候區改裝', '泡泡排水設計', '新店面裝潢', '坐洗部旗艦店'], ['鏡子高度調整', '洗頭區防滑地板']],
      nugget: [['早餐店動線圖', '炸鍋區改裝', '外送取餐窗口', '座位區裝潢', '早餐店旗艦店'], ['醬料區拆除', '油煙排風設計']],
      apple: [['甜點櫃配置圖', '轉盤安裝', '烘焙區改裝', '店面裝潢', '甜點節會場'], ['蘋果展示台', '蛋糕冷藏室']],
      raccoon: [['城堡大廳翻新', '王座區設計', '金庫裝潢', '城牆加高', '「還是原本的好」復原工程'], ['金幣展示櫃', '王冠收納間']],
      captain: [['船艙格局圖', '駕駛艙改裝', '甲板防滑工程', '船員宿舍', '新船下水'], ['蘿蔔倉庫', '舷窗加大']],
      mole: [['坑道補強', '休息站設計', '工具間改裝', '地底電梯', '礦坑博物館'], ['通風口設計', '安全出口標示']],
      cat: [['台階加寬', '紙箱屋設計', '曬太陽窗台', '貓跳台', '貓咪股東會會議室'], ['鍵盤防踩架', '罐頭儲藏櫃']],
      julie: [['午睡角落規劃', '隔音牆', '遮光窗簾', '午睡艙設計', '全國午睡館'], ['枕頭收納櫃', '鬧鐘禁區']],
      xiaowu: [['書架配置圖', '書塔地基', '閱覽室改裝', '圖書館擴建', '世界最高的書塔'], ['防倒書架', '精裝書展示櫃']],
    },
    film: {
      dog: [['洗頭教學影片', '泡泡慢動作', '坐洗部紀錄片', '電視廣告片', '開幕直播'], ['洗頭聲音頻道', '泡泡噴到鏡頭失敗集錦']],
      nugget: [['早餐店開箱影片', '炸雞塊慢動作', '外送跟拍', '制服走秀影片', '早餐店聯名音樂錄影帶'], ['自我介紹短片', '「我不是早餐」微電影']],
      apple: [['甜點製作影片', '轉盤抽獎直播', '蛋糕縮時攝影', '會員專屬影片', '甜點節紀錄片'], ['蘋果平衡挑戰', '蛋糕命名直播']],
      raccoon: [['大王宣傳片・第七版', '大王宣傳片・第八版', '金幣閃光特效', '王冠開箱影片', '「還是第一版好」導演剪輯版'], ['金幣收據拍攝', '大王專訪影片']],
      captain: [['航海紀錄片', '出港空拍', '提單教學影片', '船名揭幕影片', '首航直播'], ['船員點名短片', '蘿蔔落海慢動作']],
      mole: [['礦坑探險影片', '地底空拍（拍不到）', '安全宣導片', '結業典禮錄影', '礦坑導覽影片'], ['挖到寶開箱', '工地帽尋找紀錄片']],
      cat: [['店貓日常影片', '把筆推下桌慢動作', '紙箱開箱影片', '曬太陽縮時攝影', '貓咪股東會直播'], ['「喵」配字幕', '罐頭廣告片']],
      julie: [['午睡縮時攝影', '鼻涕泡泡特寫', '枕頭開箱影片', '午睡艙宣傳片', '全國午睡日直播'], ['打呼收音', '鬧鐘失敗集錦']],
      xiaowu: [['書塔縮時攝影', '精裝書開箱影片', '疊書教學影片', '圖書館紀錄片', '世界最高書塔直播'], ['書倒下慢動作', '讀書頻道片頭']],
    },
    food: {
      dog: [['洗頭附贈飲料', '泡泡奶茶研發', '等候區點心', '坐洗部咖啡吧', '開幕茶會'], ['「泡泡不能喝」告示', '洗髮精和奶茶分開擺規範']],
      nugget: [['早餐菜單調整', '「不要沾醬」新吃法', '外送包裝改良', '早餐店成本表', '早餐店聯名套餐'], ['炸鍋油品檢查', '「我不是早餐」菜單說明']],
      apple: [['冬季新品研發', '轉盤優惠設計', '蛋糕定價', '會員優惠', '甜點節攤位規劃'], ['「蘋果不能吃」菜單註記', '蛋糕名字試吃會']],
      raccoon: [['城堡晚宴菜單', '金幣巧克力研發', '王冠蛋糕', '國宴規劃', '「還是第一版菜單好」'], ['金幣收據核對', '宴會座位表']],
      captain: [['船上伙食菜單', '青江菜料理研發', '暈船也吃得下的便當', '船員餐廳', '首航餐會'], ['蘿蔔料理比賽', '船上冰箱整理規範']],
      mole: [['地底便當', '礦工能量餐', '安全餐盒', '結業餐會', '礦坑主題餐廳'], ['挖到的地瓜料理', '工地帽便當盒']],
      cat: [['罐頭試吃會', '貓咪下午茶', '紙箱咖啡廳', '曬太陽露台菜單', '貓咪股東會餐會'], ['「這是我的位子」訂位規則', '罐頭兌換菜單']],
      julie: [['午睡前飲品', '吃了不會想睡的午餐', '枕頭造型麵包', '午睡艙飲料吧', '全國午睡日便當'], ['咖啡因分量表', '鬧鐘鬆餅']],
      xiaowu: [['圖書館咖啡', '不沾書的點心', '書塔造型蛋糕', '閱覽室輕食', '世界最高書塔慶功宴'], ['借書證優惠', '「不要碰我的書」餐具規範']],
    },
    idol: {
      dog: [['泡泡男團選秀', '練習生宿舍規定', '出道曲〈泡泡加量〉', '打歌舞台', '坐洗部巡迴演唱會'], ['應援手燈', '洗頭簽名會']],
      nugget: [['雞塊練習生月評', '出道照拍攝', '出道曲〈不要沾醬〉', '回歸打歌', '早餐店世界巡迴'], ['粉絲見面會', '「我不是早餐」綜藝節目']],
      apple: [['甜點女團選秀', '蘋果造型設計', '出道曲〈頭上的蘋果〉', '一位安可舞台', '甜點節演唱會'], ['應援蛋糕', '睡前直播']],
      raccoon: [['大王回歸・第七張迷你專輯', '大王回歸・第八張迷你專輯', '大王回歸・第九張迷你專輯', '大王回歸・第十張迷你專輯', '「還是出道曲好」'], ['金幣應援棒', '王冠代言']],
      captain: [['船員男團選秀', '出航宣傳照', '出道曲〈全員就位〉', '海上打歌舞台', '首航巡迴演唱會'], ['粉絲包船旅行', '蘿蔔應援牌']],
      mole: [['地底樂團練習', '頭燈舞台燈光', '出道曲〈挖到了〉', '綜藝節目錄影', '礦坑巡迴演唱會'], ['工地帽周邊', '簽名會（帽子還在找）']],
      cat: [['店貓練習生（只練了午睡）', '出道預告照', '出道曲〈喵〉', '打歌舞台（把麥克風推下台）', '貓咪股東會演唱會'], ['罐頭應援', '粉絲見面會（不出來）']],
      julie: [['午睡練習生月評', '出道曲〈勿擾〉錄音', '鼻涕泡泡舞台特效', '打歌舞台（睡著了）', '全國午睡日演唱會'], ['直播（睡著了）', '枕頭周邊']],
      xiaowu: [['書塔女團選秀', '出道照（拿著精裝書）', '出道曲〈第 214 頁〉', '讀書綜藝節目', '世界最高書塔演唱會'], ['簽名書', '應援書籤']],
    },
    logi: {
      dog: [['洗髮精配送', '泡泡防漏包裝', '坐洗部倉庫整理', '全台分店補貨', '開幕大配送'], ['洗頭椅搬運', '泡泡瓶回收']],
      nugget: [['早餐外送路線', '炸物保溫箱', '「不要沾醬」分裝', '冷凍雞塊倉儲', '早餐店全台配送'], ['醬料包退貨', '外送員排班']],
      apple: [['蛋糕冷鏈配送', '轉盤搬運', '甜點宅配', '會員禮盒寄送', '甜點節物資調度'], ['蘋果防撞包裝', '蛋糕倒掉理賠']],
      raccoon: [['金幣運送・第七次', '金幣運送・第八次', '王冠保全押運', '城堡搬家', '「還是放原本的金庫好」'], ['金幣盤點', '披風乾洗收送']],
      captain: [['貨櫃裝箱', '蘿蔔分揀', '提單核對', '港口調度', '遠洋貨運首航'], ['船員行李託運', '蘿蔔落海理賠']],
      mole: [['礦石運出', '工地帽配送', '坑道推車路線', '地底倉庫', '礦坑物流中心'], ['鑽頭寄修', '挖到東西寄存']],
      cat: [['紙箱回收（牠不給收）', '罐頭囤貨', '貓砂配送', '台階搬運', '貓咪股東會物資'], ['「這箱是我的」標籤', '包裹被坐扁理賠']],
      julie: [['枕頭宅配', '午睡艙運送', '鬧鐘退貨物流', '遮光窗簾配送', '全國午睡日物資'], ['枕頭套送洗', '「下午兩點到四點不收貨」規定']],
      xiaowu: [['精裝書搬運', '書塔分批運送', '圖書館調書', '借還書物流', '世界最高書塔材料運送'], ['書本防潮包裝', '「不要碰我的書」易碎貼紙']],
    },
    hotel: {
      dog: [['洗頭民宿', '泡泡浴池', '房客洗頭服務', '溫泉旅館', '坐洗部度假村'], ['浴巾不見了處理', '泡泡淹進走廊']],
      nugget: [['早餐附餐設計', '「不要沾醬」早餐吧', '房客外送服務', '早餐店住宿套裝', '雞塊主題旅館'], ['退房前叫醒服務', '「房間有炸物味」客訴']],
      apple: [['下午茶套房', '轉盤抽住宿券', '蛋糕迎賓', '甜點會員住宿', '甜點節住宿專案'], ['枕頭上放蘋果服務', '蛋糕過敏提醒']],
      raccoon: [['城堡民宿・第七次改裝', '城堡民宿・第八次改裝', '王座套房', '金幣大廳', '「還是原本的房間好」'], ['金幣小費規定', '披風寄放']],
      captain: [['船上民宿', '甲板觀星房', '船艙套房', '郵輪客房', '首航郵輪'], ['暈船房客照顧', '「蘿蔔不是房客」告示']],
      mole: [['地底民宿', '坑道膠囊旅館', '工地帽住宿體驗', '礦坑露營', '礦坑度假村'], ['房客迷路救援', '頭燈借用規定']],
      cat: [['貓咪民宿', '紙箱套房', '曬太陽客房', '台階觀景房', '貓咪股東會招待所'], ['「床被貓佔走」處理', '罐頭客房服務']],
      julie: [['午睡旅館', '勿擾房卡', '遮光套房', '午睡艙膠囊旅館', '全國午睡日住宿專案'], ['晚退房申請', '隔壁打呼客訴']],
      xiaowu: [['書店民宿', '書塔套房', '安靜閱讀房', '圖書館旅館', '世界最高書塔景觀房'], ['夜讀檯燈服務', '房客把書帶走處理']],
    },
  };
  const indOf = k => INDUSTRIES[k] ? k : 'design';
  const jobsOf = (ind, client) => (IND_JOBS[indOf(ind)] || {})[client] || [CLIENTS[client].jobs, CLIENTS[client].other];
  const wpick = (w, r = Math.random) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };

  // ---------- 委託卡片的小圖：看案子名字是哪一類（不用角色的照片，使用者 2026-11-25） ----------
  const KINDS = [
    ['box', '貨', /配送|宅配|運送|搬運|物流|倉|貨|調度|補貨|分揀|押運|寄|託運|收送|回收|囤|包裝|裝箱|運出|推車|送洗|理賠/],
    ['bed', '房', /民宿|旅館|套房|度假村|住宿|客房|房卡|郵輪|膠囊|招待所|房客|退房|觀景房|閱讀房|觀星房|浴池|迎賓|叫醒|晚退房|露營|服務|檯燈|浴巾|客訴/],
    ['web', '網站', /官網|網站|改版|第一版|App|系統|程式|後台|上線|偵測|模式|驗證|小程式|叫號機|預警|推播|產生器/],
    ['mic', '舞台', /出道曲|打歌|演唱會|專輯|錄音|選秀|練習|月評|應援|手燈|舞台/],
    ['photo', '拍照', /拍照|拍攝|影片|攝影|慢動作|紀錄片|直播|宣傳片|空拍|錄影|片頭|集錦|微電影|代言照|宣傳照|預告照|出道照|音樂錄影帶|收音/],
    ['sign', '招牌', /招牌|標誌|名牌|識別/],
    ['food', '吃的', /飲料|飲品|奶茶|點心|咖啡|便當|餐|料理|麵包|鬆餅|巧克力|輕食|下午茶|試吃|伙食|蛋糕(?!盒)|食/],
    ['map', '地圖', /地圖|航線圖|艙設計|格局|配置圖|擺位圖|動線|裝潢|改裝|翻新|工程|地基|擴建|旗艦店|補強/],
    ['book', '書', /目錄|日誌|書背|手冊|圖書館|借書/],
    ['event', '活動', /典禮|節$|日$|股東會|導覽|聯名|開幕|投影片|比賽|書塔|演唱會|見面會|簽名會|巡迴|選秀|打歌|舞台|記者會|發表會|活動|試吃|餐會|茶會|晚宴|國宴|慶功宴|綜藝|月評|專輯|回歸|出道曲/],
    ['card', '卡片', /卡|券|名片|貼紙|印章|制服|盒|周邊|應援|手燈|書籤|簽名書/],
    ['poster', '海報', /海報|告示|標語|價目表|菜單|規定|規範|時刻表|排班表|標示/],
    ['doc', '文件', /./],
  ];
  const kindOf = title => KINDS.find(k => k[2].test(title))[0];

  // ---------- 突發狀況（只有開著畫面才跳，幾秒沒選就選第一個） ----------
  const INCIDENTS = [
    { t: '店貓睡在鍵盤上', d: '檔案多了一萬個「f」。店貓沒有要走的意思。', o: [['等牠自己走', '多等 2 分鐘', { delay: 2 }], ['拿逗貓棒引開', '花一點錢', { cost: .05 }], ['直接交出去', '三成機會客人說「很前衛」，多拿五成；不然做砸，客人只付一成', { bet: true }]] },
    { t: '印表機卡紙', d: '印表機發出很長的一聲「嗶——」，然後就安靜了。', o: [['慢慢把紙拉出來', '多等 3 分鐘', { delay: 3 }], ['叫人來修', '花一點錢', { cost: .06 }], ['用手寫的', '三成機會客人覺得很有溫度，多拿五成；不然做砸，客人只付一成', { bet: true }]] },
    { t: '客人臨時改需求', d: '「可以把 logo 放大，但是不要變大嗎？」', o: [['照改', '多等 4 分鐘，多拿一成', { delay: 4, bonus: .1 }], ['說服他不要改', '有談判 4 以上的人在就沒事，不然慢一點', { neg: 4, delay: 3 }], ['兩個版本都給他', '三成機會他兩個都買，多拿五成；不然做砸，客人只付一成', { bet: true }]] },
    { t: '有人在辦公室裡睡著了', d: '鼻涕泡泡一下大一下小，大家都不敢出聲。', o: [['讓他睡', '多等 3 分鐘', { delay: 3 }], ['輕輕叫醒', '成功機率少一點', { odds: -.08 }], ['大家一起睡', '三成機會醒來靈感爆發，多拿五成；不然做砸，客人只付一成', { bet: true }]] },
    { t: '咖啡灑在稿子上', d: '稿子現在是拿鐵色的。', o: [['重印一份', '花一點錢', { cost: .04 }], ['說這是故意的', '有談判 4 以上的人在就沒事，不然做砸，客人只付一成', { neg: 4, fail: true }], ['加一點奶泡', '三成機會客人說「很有質感」，多拿五成；不然做砸，客人只付一成', { bet: true }]] },
  ];

  // ---------- 設備 ----------
  const EQUIP = [
    [['strip', '延長線', '三孔、有開關，不會一插電就跳'], ['fan', '二手電風扇', '會搖頭，有一格風很大'], ['printer', '像樣的印表機', '印得出來，不會只印一半']],
    [['chair', '人體工學椅', '坐久了腰不會痛'], ['coffee', '咖啡機', '早上大家都準時了'], ['noise', '白噪音機', '鍵盤聲變好聽']],
    [['snack', '零食櫃', '下午三點不會沒力'], ['stand', '站立桌', '開會變短了'], ['screen', '會議室大螢幕', '客人看得很清楚']],
    [['holo', '全息投影', '提案像在變魔術'], ['massage', '按摩椅', '排隊排到門口'], ['garden', '空中花園', '雲就在旁邊']],
    [['canteen', '員工餐廳', '中午不用想吃什麼'], ['autodoor', '自動門', '客人進門就覺得很厲害'], ['roofsign', '頂樓招牌', '整座城都看得到']],
  ];
  const EQUIP_BOOST = .08;
  // 設備一樣的價錢（STAGES.equip）2026-12-02 砍到約三分之一（使用者：設備費用有點貴）：原本 $30,000／$100,000／$250,000／$500,000／$800,000，
  // 大家都在做事的話要做滿約 100 小時才回本；現在約 30 小時。

  // ---------- 小工具 ----------
  const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
  const fmt = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const dur = m => m < 60 ? m + ' 分鐘' : (m % 60 ? (m / 60).toFixed(1) : m / 60) + ' 小時';
  const clock = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
  const odds = p => p >= .95 ?   /* 使用者 2026-11-25：「一定成功」不要寫出來，新手保護的案子也只寫「幾乎一定」 */ '幾乎一定' : p >= .1 ? ['', '一成', '兩成', '三成', '四成', '五成', '六成', '七成', '八成', '九成'][Math.floor(p * 10)] : '不到一成';

  // ---------- 員工 ----------
  const staffName = s => s.special ? SPECIALS[s.key].name : SPECIES[s.key].sp + '・' + s.nick;
  const shares = s => (s.special ? 1.5 : 1) + (s.lv - 1) * .1;
  const expNeed = lv => 5 + lv * 5;          // Lv2→3 要 15
  const MAX_LV = 10;
  // 熟練（2026-11-26，使用者選 A＋B＋C）：四項能力都滿了以後，升級改加「熟練」。同一組每 1 點熟練：案子多賺 3%、做得快 3%（最多快三成）
  // Lv10 的特別人選本事變強（SPECIALS 的 lv10）
  const MAST_PAY = .03, MAST_SPEED = .03;
  const mastOf = team => team.reduce((a, s) => a + (s.mast || 0), 0);
  const top = (team, k) => team.some(s => s.special && s.key === k && s.lv >= MAX_LV);   // 這組有 Lv10 的某位特別人選
  // 舊存檔補熟練：特別人選一開始的能力是固定的，算得出有幾級沒加到能力；一般員工到 Lv10 剛好加滿，算 0
  const fixMast = s => { if (s.mast != null) return; const full = s.st.every(v => v >= 5); s.mast = full && s.special && SPECIALS[s.key] ? Math.max(0, (s.lv - 1) - (20 - SPECIALS[s.key].st.reduce((a, b) => a + b, 0))) : 0; };
  function newStaff(key, special, r = Math.random) {
    if (special) return { id: 'p' + Date.now().toString(36) + Math.floor(r() * 1e4), key, special: true, lv: 1, exp: 0, st: SPECIALS[key].st.slice(), done: 0, failed: 0, color: 0 };
    const s = SPECIES[key], st = [1, 1, 1, 1]; let pts = 5 + Math.floor(r() * 3);   // 一般員工加起來 9～11
    while (pts > 0) { const i = Math.floor(r() * 4); if (st[i] < 5) { st[i]++; pts--; } }
    return { id: 'p' + Date.now().toString(36) + Math.floor(r() * 1e4), key, special: false, nick: pick(s.names, r), say: pick(s.say, r), lv: 1, exp: 0, st, done: 0, failed: 0, color: Math.floor(r() * 4) };
  }
  // 大王的名片（專屬道具 kingcard，2026-11-27）：一批「看了大王的名片來的」優質應徵者：第一位一定是還沒請過的特別人選（都請過了就算了），
  // 另外兩位一般員工能力多 3 點（加起來 12～14，平常 9～11）
  function vipApplicants(stage, hiredSpecials, r = Math.random) {
    const out = [], left = Object.keys(SPECIALS).filter(k => !hiredSpecials.includes(k));
    if (left.length) out.push(newStaff(pick(left, r), true, r));
    while (out.length < 3) { const s = newStaff(pick(Object.keys(SPECIES), r), false, r); let add = 3; while (add > 0 && s.st.some(v => v < 5)) { const i = Math.floor(r() * 4); if (s.st[i] < 5) { s.st[i]++; add--; } } out.push(s); }
    out.forEach(s => { s.vip = true; }); return out;
  }
  // 應徵三位：每格 5% 是還沒請過的特殊角色
  function applicants(stage, hiredSpecials, r = Math.random, noSpecial = false) {   // noSpecial：教學那一批只有一般員工，簽約金一定付得起
    const out = [], left = noSpecial ? [] : Object.keys(SPECIALS).filter(k => !hiredSpecials.includes(k));
    for (let i = 0; i < 3; i++) {
      if (left.length && r() < .05) { const k = left.splice(Math.floor(r() * left.length), 1)[0]; out.push(newStaff(k, true, r)); }
      else out.push(newStaff(pick(Object.keys(SPECIES), r), false, r));
    }
    return out;
  }
  // 簽約金、換一批應徵：小辦公室的價錢就是最高價，之後搬家不再漲（換一批原本整層樓 $15,000、二十七樓 $45,000、大樓 $150,000）（使用者 2026-11-27：太貴了，原本整層樓 $70,000、二十七樓 $140,000、大樓 $225,000，特別人選十倍）
  // 看了大王的名片來的（vip）打一折（使用者 2026-11-27）
  const listFee = (stage, s) => s.special ? STAGES[stage].sfee : STAGES[stage].fee;
  const hireFee = (stage, s) => s.vip ? Math.round(listFee(stage, s) / 100) * 10 : listFee(stage, s);

  // ---------- 案子 ----------
  let seq = 0;
  function newCase(stage, opt = {}, r = Math.random) {
    const S = STAGES[stage], now = opt.now || Date.now();
    const durs = DURS.filter(d => d.m <= S.maxDur);
    let d = opt.m ? DURS.find(x => x.m === opt.m) : opt.easy ? DURS[Math.floor(r() * 2)] : (r() < .45 ? durs[Math.floor(r() * 2)] : pick(durs, r));   // easy：教學完第一批，3 或 12 分鐘
    const clients = Object.keys(CLIENTS).filter(k => (CLIENTS[k].minStage || 0) <= stage);
    let client = opt.client || pick(clients, r), title, seriesNo = 0;
    const sv = opt.series || {};
    if (opt.client === undefined && !opt.easy && r() < .3) {   // 三成是委託人的系列（做完前一件才會來下一件）
      const can = clients.filter(k => (sv[k] || 0) < 5 && !(opt.onBoard || []).includes(k));
      if (can.length) { client = pick(can, r); seriesNo = (sv[client] || 0) + 1; }
    }
    const C = CLIENTS[client];
    const ind = indOf(opt.ind), [J, O] = jobsOf(ind, client), IND = INDUSTRIES[ind];
    title = seriesNo ? J[seriesNo - 1] : (opt.title || pick(O, r));
    let tag = '', mult = 1;
    if (seriesNo === 5) { tag = 'big'; mult = 1.5; if (d.m < 60) d = DURS[2]; }
    else if (opt.super || (!seriesNo && !opt.easy && r() < .05 && !opt.noSuper)) { tag = 'super'; mult = 3; }
    else if (!opt.easy && r() < .2) { tag = pick(IND.tags, r); mult = 1.5; }   // 產業不同，急件／大案／要先談的比重不同
    const maxP = Math.min(S.seats, 4);
    let ppl = d.m <= 3 ? 1 : d.m <= 12 ? 1 + Math.floor(r() * 2) : d.m <= 60 ? 2 : d.m <= 240 ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 2);
    if (tag === 'big') ppl++;
    if (opt.easy) ppl = Math.min(ppl, 2);
    ppl = Math.max(1, Math.min(maxP, ppl));
    const req = [];   // 條件：某項能力 ≥ n
    if (tag === 'talk') req.push([3, 5]);
    if (d.m > 3 && !opt.easy && r() < .65) { const i = wpick(IND.w, r); /* 產業常考的能力 */ if (!req.some(q => q[0] === i)) req.push([i, 3 + Math.floor(r() * Math.min(3, 1 + stage + (tag ? 1 : 0)))]); }
    const net = S.base * d.k * d.m * ppl * mult, gross = Math.round(net / (1 - SALARY));
    return { id: 'c' + now.toString(36) + (seq++), client, title, seriesNo, m: d.m, ppl, req, tag, gross, posted: now, easy: !!opt.easy,
      expires: tag === 'super' ? now + SUPER_LIFE * 60000 : tag === 'rush' ? now + 120 * 60000 : now + 240 * 60000 };
  }
  // 教學案：雞塊、3 秒、一定成功
  const tutorialCase = now => ({ id: 'tut', client: 'nugget', title: '「不要沾醬」識別標誌', seriesNo: 0, m: .05, ppl: 1, req: [], tag: '', gross: 70, posted: now, expires: now + 864e5, tutorial: true });

  // 一組人做這件：合不合、成功率、多久
  function plan(c, team, ctx = {}) {
    const best = i => Math.max(0, ...team.map(s => s.st[i]));
    const short = c.req.map(([i, n]) => Math.max(0, n - best(i)));
    let p = c.tutorial || c.easy ? 1 : .92 - .18 * short.reduce((a, b) => a + b, 0);   // easy：教學完第一批，新手保護、一定成功
    p += team.reduce((a, s) => a + (s.lv - 1) * .01, 0) / Math.max(1, team.length);
    if (team.some(s => s.special && s.key === 'julie')) p += .15;
    if (team.some(s => s.special && s.key === 'dog')) p = 1 - (1 - p) * (top(team, 'dog') ? .8 : .9);
    p = c.tutorial || c.easy ? 1 : Math.max(.1, Math.min(.98, p));
    let m = c.m;
    const spd = team.reduce((a, s) => a + s.st[0], 0) / Math.max(1, team.length);
    m *= 1.1 - .04 * spd;
    if (team.some(s => s.special && s.key === 'xiaowu') && c.req.some(q => q[0] === 2)) m *= top(team, 'xiaowu') ? .65 : .8;
    if (team.some(s => s.special && s.key === 'captain') && c.m >= 480) m *= top(team, 'captain') ? .75 : .85;
    const mt = mastOf(team); if (mt) m *= Math.max(.7, 1 - MAST_SPEED * mt);
    const napper = team.some(s => s.special && s.key === 'julie') && !top(team, 'julie');
    return { ok: short.every(x => x === 0), short, p, m: c.tutorial ? .05 : m, napper, who: c.req.map(([i, n]) => team.find(s => s.st[i] >= n)) };
  }
  // 幫我派（2026-12-02 重寫，使用者：配得有點隨便，浣熊大王適合大案也沒放）：
  // 以前的分數只看成功率、快慢，還扣「份數」——特別角色份數 1.5，所以常被刷掉；但薪水總額是案子的三成、跟誰做無關，份數只影響怎麼分，不該扣。
  // 現在照「這組人做這件，預估公司淨賺多少」挑：成功率、做得好、雞塊早餐店、浣熊大王大案、店貓招財、蘋果鴨小費、熟練都算進去；
  // 做得快一點加一點分；特別角色的本事這件用不上（浣熊大王不是大案、雞塊不是早餐店、小吳鴨不是研究案、船長不是跨夜案、鼴鼠不是系列）就扣一點，留給用得上的案子；
  // 錢一樣的話，留能力高的人給難的案子。
  const SKILL_FITS = {
    raccoon: c => c.tag === 'big', nugget: c => !!(CLIENTS[c.client] || {}).breakfast, xiaowu: c => c.req.some(q => q[0] === 2),
    captain: c => c.m >= 480, mole: c => c.seriesNo > 0,
  };
  const skillFits = (s, c) => !s.special || !SKILL_FITS[s.key] || SKILL_FITS[s.key](c);
  function expect(c, team) {   // 預估淨賺（不算設備、紀念品：誰做都一樣）
    const pl = plan(c, team), has = k => team.some(s => s.special && s.key === k), g = c.gross, sal = g * SALARY;
    let mods = (has('julie') ? .6 : .3) * .1;
    if (has('nugget') && (CLIENTS[c.client] || {}).breakfast) mods += top(team, 'nugget') ? .4 : .2;
    if (has('raccoon') && c.tag === 'big') mods += top(team, 'raccoon') ? .3 : .15;
    if (has('cat')) mods += top(team, 'cat') ? .2 : .1;
    if (has('apple')) mods += (top(team, 'apple') ? .5 : .3) * .1;
    const mt = mastOf(team); if (mt) mods += mt * MAST_PAY;
    return { pl, ev: pl.p * (g * (1 + mods) - sal) + (1 - pl.p) * (g * FAIL_PAY - sal / 2) };
  }
  function autoPick(c, idle) {
    if (idle.length < c.ppl) return null;
    const g = Math.max(1, c.gross), score = t => { const { pl, ev } = expect(c, t);
      return ev - g * .08 * pl.m / Math.max(.05, c.m)   // 快一點好一點
        - t.filter(s => !skillFits(s, c)).length * g * .06   // 本事用不上的特別角色先留著
        - t.reduce((a, s) => a + s.st.reduce((x, y) => x + y, 0) + s.lv, 0) * g * .0005; };   // 錢一樣就留強的人
    let pool = idle;
    if (pool.length > 18) pool = idle.slice().sort((a, b) => score([b]) - score([a])).slice(0, 18);   // 人太多先挑前 18 位再排組合
    let bestTeam = null, bestScore = -Infinity;
    const n = pool.length, k = c.ppl, combo = [];
    const go = start => {
      if (combo.length === k) { const t = combo.map(i => pool[i]), sc = score(t); if (sc > bestScore) { bestScore = sc; bestTeam = t; } return; }
      for (let i = start; i <= n - (k - combo.length); i++) { combo.push(i); go(i + 1); combo.pop(); }
    };
    go(0);
    return bestTeam;
  }
  // 開工：結果開工時就決定（之後只是倒數），突發狀況可以改
  function start(c, team, now, ctx = {}, r = Math.random) {
    const pl = plan(c, team, ctx);
    let m = pl.m; const napped = pl.napper && r() < .3; if (napped) m *= 1.1;
    const ok = r() < pl.p;
    return { id: 'j' + now.toString(36) + (seq++), c, team: team.map(s => s.id), start: now, end: now + m * 60000, ok, great: ok && r() < (team.some(s => s.special && s.key === 'julie') ? .6 : .3), napped, p: pl.p, tip: team.some(s => s.special && s.key === 'apple') && r() < (top(team, 'apple') ? .5 : .3), bonus: 0 };
  }
  // 結案單
  function settle(job, team, ctx = {}) {
    const c = job.c, lines = [];
    let gross = c.gross;
    const mods = [];
    const has = k => team.some(s => s.special && s.key === k);
    if (job.ok) {
      if (job.great) mods.push([team.some(s => s.special && s.key === 'julie') ? '做得好（茱莉鴨細心）' : '做得好', .1]);
      if (has('nugget') && CLIENTS[c.client].breakfast) mods.push(['不要沾醬（雞塊）', top(team, 'nugget') ? .4 : .2]);
      if (has('raccoon') && c.tag === 'big') mods.push(['閃閃發光（浣熊大王）', top(team, 'raccoon') ? .3 : .15]);
      if (has('cat')) mods.push(['招財（店貓）', top(team, 'cat') ? .2 : .1]);
      const mt = mastOf(team); if (mt) mods.push(['熟練 ' + mt + ' 點', mt * MAST_PAY]);
      if (job.tip) mods.push(['客人給小費（蘋果鴨）', .1]);
      if (job.bonus) mods.push([job.betWon ? '突發狀況・賭贏了' : '突發狀況', job.bonus]);
      if (ctx.souvenir) mods.push(['紀念品（老客戶）', .05]);
      if (ctx.equip) mods.push(['設備', ctx.equip * EQUIP_BOOST]);
    }
    const base = job.ok ? gross : Math.round(gross * FAIL_PAY);
    const extra = mods.map(([t, k]) => [t, Math.round(gross * k)]);
    const salaryFull = Math.round(gross * SALARY), salary = job.ok ? salaryFull : Math.round(salaryFull / 2);
    const tot = team.reduce((a, s) => a + shares(s), 0) || 1;
    const per = team.map(s => [s, Math.round(salaryFull * shares(s) / tot), Math.round(salary * shares(s) / tot)]);
    const net = base + extra.reduce((a, x) => a + x[1], 0) - per.reduce((a, x) => a + x[2], 0);
    return { ok: job.ok, base, extra, salary: per.reduce((a, x) => a + x[2], 0), per, net };
  }
  // 結案後員工拿經驗、升級（能力隨機一項 +1，最多 5）
  function gainExp(s, n, r = Math.random) {
    s.exp += n; const ups = [];
    while (s.lv < MAX_LV && s.exp >= expNeed(s.lv)) { s.exp -= expNeed(s.lv); s.lv++; const can = [0, 1, 2, 3].filter(i => s.st[i] < 5); const i = can.length ? pick(can, r) : -1; if (i >= 0) s.st[i]++; else s.mast = (s.mast || 0) + 1; ups.push([s.lv, i]); }
    return ups;
  }
  const trainPrice = (stage, s) => STAGES[stage].train * s.lv;
  // 加班費：剩下多少就付多少（使用者 2026-11-27：加班的金額應該要跟著進度不同而改變）。案子的錢 × 還沒做完的比例，最少一成、進位到十塊，不超過案子的錢（2026-11-25 定的上限）。
  // 後端 companyOvertime 用同一條算（用後端的時間）
  const overtimePrice = (job, t) => { const g = job.c.gross, span = Math.max(1, job.end - job.start), left = Math.min(1, Math.max(0, (job.end - (t == null ? Date.now() : t)) / span)); return Math.min(g, Math.max(10, Math.ceil(g * Math.max(.1, left) / 10) * 10)); };
  const incidentCost = (stage, k) => Math.round(STAGES[stage].base * 60 * 3 * k * 10) / 10 > 0 ? Math.max(100, Math.round(STAGES[stage].base * 60 * 3 * k / 10) * 10) : 100;

  return { STAGES, DURS, STATS, SPECIALS, SPECIES, COLORS, CLIENTS, INCIDENTS, EQUIP, EQUIP_BOOST, SALARY, BOARD_EVERY, BOARD_MAX, SUPER_LIFE, FREE_REFRESH, MAX_LV,
    KINDS, kindOf, INDUSTRIES, IND_KEYS, indOf, jobsOf, pick, fmt, dur, clock, odds, staffName, shares, expNeed, skillFits, expect, MAST_PAY, MAST_SPEED, mastOf, top, fixMast, newStaff, applicants, vipApplicants, hireFee, listFee, newCase, tutorialCase, plan, autoPick, start, settle, gainExp, trainPrice, overtimePrice, incidentCost };
})();
