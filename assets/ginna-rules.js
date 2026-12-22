// 囝仔・養（8+9 小孩養成）的規則：網頁和模擬共用（2026-12-18 開始做，企劃 docs/plans/guer/plan.md）。
// 2026-12-21 起這支是「第二版」：只有試玩（?preview）用；正式版用凍結的 assets/ginna-rules-v1.js，使用者說「上線」才換。
// 使用者定的：孤兒院、一場玩完（6～17 歲，一年兩個行程）、菁英和階級複製兩種結局都有、上排行榜、一場花約 $1 萬、養得好會賺。
// 笑點：8+9 文化本身的梗（陣頭、宮廟、改車、講義氣），每個小孩都有隱藏天分。小孩都未成年：沒有戀愛、菸酒毒品、真的傷人的事件。
(function (root) {
    const STATS = ['study', 'body', 'craft', 'loyal', 'net', 'charm'];   // 學業、體力、手藝、義氣、人脈、魅力（另外有叛逆 rebel）
    const STAT_NAME = { study: '學業', body: '體力', craft: '手藝', loyal: '義氣', net: '人脈', charm: '魅力', rebel: '叛逆' };
    let ADOPT = 4000;              // 收養手續費（setEcon 會改）
    let SICK_FEE = 200;            // 生病看醫生
    const AGE_FROM = 6, AGE_TO = 17;   // 6 歲到 17 歲，一年兩個行程，18 歲畢業

    // 行程：cost 正的是花錢、負的是賺錢；fx 是加多少（會乘上 GAIN、個性、天分、±30% 隨機）；kind 給網頁分三排：花錢栽培、不用錢、會賺錢
    // min／max：幾歲可以排（2026-12-21 企劃提案 B1「行程分年齡」，使用者選了做）：小時候、國小高年級、國中、高中的菜單不一樣，大約三年換一輪
    const ACTS = {
        // 小時候
        daycare:  { name: '安親班', kind: 'pay', cost: 200, min: 6, max: 11, fx: { study: 4, loyal: 1, rebel: 1 } },
        arts:     { name: '才藝班', kind: 'pay', cost: 300, min: 6, max: 13, fx: { charm: 3, craft: 2, net: 1, rebel: -1 } },
        park:     { name: '公園玩沙', kind: 'free', cost: 0, min: 6, max: 9, fx: { body: 3, craft: 2, rebel: 1 } },
        lotus:    { name: '跟院長一起摺紙蓮花', kind: 'earn', cost: -50, min: 6, max: 11, fx: { craft: 3, loyal: 2, rebel: -2 } },
        chess:    { name: '跟廟口阿伯下象棋', kind: 'free', cost: 0, min: 6, max: 12, fx: { study: 2, net: 3, loyal: 1 } },
        karaoke:  { name: '投幣卡拉OK', kind: 'pay', cost: 100, min: 7, max: 15, fx: { charm: 5, net: 1, rebel: 1 } },
        scouts:   { name: '童軍團', kind: 'free', cost: 0, min: 8, max: 14, fx: { body: 2, loyal: 2, study: 1, rebel: -3 } },
        team:     { name: '球隊', kind: 'pay', cost: 250, min: 8, fx: { body: 6, loyal: 2, rebel: -2 } },
        temple:   { name: '宮廟幫忙', kind: 'free', cost: 0, min: 8, fx: { net: 4, loyal: 2, rebel: -3 } },
        free:     { name: '放生', kind: 'free', cost: 0, fx: { rebel: 3 } },   // 另外隨機一項 +4～+8
        // 國小高年級起
        cram:     { name: '補習班', kind: 'pay', cost: 350, min: 10, fx: { study: 6, body: -1, rebel: 2 } },
        tutor:    { name: '家教', kind: 'pay', cost: 600, min: 11, fx: { study: 9, rebel: 1 } },
        boxing:   { name: '拳館', kind: 'pay', cost: 200, min: 10, fx: { body: 5, loyal: 2, charm: 1, rebel: -1 } },
        computer: { name: '電腦班', kind: 'pay', cost: 250, min: 10, max: 15, fx: { craft: 4, study: 2, rebel: 1 } },
        troupe:   { name: '陣頭', kind: 'earn', cost: -100, min: 10, fx: { body: 4, loyal: 4, net: 1, charm: 1, study: -2, rebel: 2 } },
        market:   { name: '夜市擺攤', kind: 'earn', cost: -200, min: 11, fx: { net: 4, craft: 1, charm: 1, study: -1 } },
        // 國中起
        lan:      { name: '網咖包台', kind: 'pay', cost: 60, min: 12, fx: { craft: 5, net: 1, study: -1, rebel: 3 } },
        worksite: { name: '辦桌跑菜', kind: 'earn', cost: -250, min: 15, fx: { body: 4, craft: 2, loyal: 1, study: -2, rebel: 1 } },
        garage:   { name: '改車行打雜', kind: 'earn', cost: -150, min: 15, fx: { craft: 6, loyal: 1, study: -2, rebel: 2 } },
        // 高中起
        gym:      { name: '社區運動中心', kind: 'pay', cost: 300, min: 14, fx: { body: 6, charm: 2 } },
        live:     { name: '開直播', kind: 'free', cost: 0, min: 14, fx: { charm: 4, net: 2, study: -1, rebel: 1 } },
        cert:     { name: '證照班', kind: 'pay', cost: 400, min: 15, fx: { craft: 6, study: 3, rebel: -1 } },
        coop:     { name: '建教合作', kind: 'earn', cost: -300, min: 15, fx: { craft: 5, body: 2, loyal: 1, study: -1 } },
        sprint:   { name: '學測衝刺班', kind: 'pay', cost: 800, min: 16, fx: { study: 11, body: -2, charm: -1, rebel: 2 } },
    };
    const actOpen = (key, age) => { const A = ACTS[key]; return age >= (A.min || 0) && age <= (A.max || 99); };
    const NETCAFE = { name: '跑去網咖', cost: 0, fx: { study: -3, rebel: 2, craft: 1 } };   // 叛逆太高，行程被偷換

    // 天生個性（看得到）：某些屬性長得快或慢
    const PERSONA = {
        active:  { name: '好動', mul: { body: 1.4, study: 0.85 } },
        sleepy:  { name: '愛睡', mul: { study: 0.9, body: 0.9, craft: 0.9, loyal: 0.9, net: 0.9, charm: 0.9 }, rebelMul: 0.5 },
        sweet:   { name: '嘴很甜', mul: { net: 1.4, charm: 1.3 } },
        fighter: { name: '很敢衝', mul: { body: 1.3, loyal: 1.3, study: 0.9 }, rebelAdd: 1 },
        money:   { name: '很會算錢', mul: { study: 1.15, net: 1.1 }, earnMul: 2 },
        handy:   { name: '手很巧', mul: { craft: 1.5 } },
        showoff: { name: '愛現', mul: { charm: 1.5, study: 0.9 } },
    };
    // 隱藏天分（12 歲揭曉）：一項屬性從小就長得快
    const TALENT = {
        brain: { name: '讀書腦', stat: 'study', mul: 1.4 },
        might: { name: '天生神力', stat: 'body', mul: 1.5 },
        hands: { name: '一雙巧手', stat: 'craft', mul: 1.5 },
        heart: { name: '義氣王', stat: 'loyal', mul: 1.5 },
        mouth: { name: '天生好人緣', stat: 'net', mul: 1.5 },
        voice: { name: '金嗓子', stat: 'charm', mul: 1.5 },
    };
    const TALENT_AGE = 12;
    // 死黨（2026-12-18 使用者：「變數多一點」）：一開始隨機一個，會被事件換掉；影響長得快的屬性和遇到的事件
    const FRIENDS = {
        nerd:   { name: '學霸同學', mul: { study: 1.25 }, rebelMul: 0.8 },
        bro:    { name: '陣頭兄弟', mul: { loyal: 1.25, body: 1.15 }, rebelAdd: 0.5 },
        mech:   { name: '改車阿弟', mul: { craft: 1.25 } },
        gamer:  { name: '電動咖', mul: { craft: 1.15, study: 0.9 }, cafe: 0.08 },
        smooth: { name: '嘴砲王', mul: { net: 1.2, charm: 1.2 } },
        jock:   { name: '體育班的', mul: { body: 1.25 }, rebelMul: 0.9 },
    };
    const GAIN = 0.55;             // 行程、事件加的都乘這個（模擬調出來的，見 docs/pages/ginna.md）

    // 事件：每年一個，三成機會再多一個。
    // min／max 幾歲；need 屬性要夠；req 要有這些記號、not 不能有；friend 只有這種死黨會遇到；w 機率權重（預設 1）
    // 選項 a、b、c（c 可以沒有）：fx、cost、earn、set（留下記號，後面的事件、稀有結局會看）、friend（換死黨，'?' 隨機換一個）、luck（看運氣：{ p 機率, fx, set, say }，中了用 luck.fx，沒中用 fx）、say（選完說一句）
    // 2026-12-21（使用者：「想要讓選擇跟結局多更多」、企劃提案 A2「修掉假選擇」）：每個選項都有收穫（不再有「算了」什麼都沒有）、很多事件加了第三個選項、新增事件和事件鏈
    const EVENTS = [
        // ── 小時候
        { id: 'birthday', min: 6, max: 9, text: '孤兒院幫他過生日，大家湊錢買了一個小蛋糕。', a: { label: '許願當醫生', fx: { study: 2 }, set: ['wish_doc'] }, b: { label: '許願當老大', fx: { loyal: 2, rebel: 2 } }, c: { label: '許願每天都有蛋糕', fx: { charm: 2, net: 1 }, say: '院長說這個願望最難。' } },
        { id: 'visit', min: 6, text: '老師來家訪。', a: { label: '院長泡茶招待', cost: 300, fx: { net: 2, rebel: -4 } }, b: { label: '假裝不在家', fx: { rebel: 3, charm: 1 } }, c: { label: '表演翻跟斗給老師看', fx: { body: 2, charm: 2 } } },
        { id: 'flyer', min: 6, text: '補習班發傳單，送一堂體驗課。', a: { label: '去上', fx: { study: 4 } }, b: { label: '去打球', fx: { body: 3 } }, c: { label: '把傳單摺成紙飛機', fx: { craft: 3, rebel: 1 } } },
        { id: 'library', min: 7, text: '院長整理出一整櫃舊書。', a: { label: '一本一本看', fx: { study: 4 } }, b: { label: '拿來墊桌腳', fx: { craft: 2, rebel: 1 } }, c: { label: '拿去二手書店換錢', earn: 100, fx: { net: 2 } } },
        { id: 'typhoon', min: 7, text: '颱風天放假。', a: { label: '幫忙清廟口', fx: { loyal: 3, net: 2, rebel: -1 } }, b: { label: '在家打電動', fx: { rebel: 2, craft: 2 } }, c: { label: '對著電視學氣象主播', fx: { charm: 3, study: 1 } } },
        { id: 'grandma', min: 8, text: '巷口的阿嬤要他幫忙搬菜。', a: { label: '幫阿嬤搬', fx: { body: 2, net: 2, loyal: 1 } }, b: { label: '陪阿嬤去市場幫忙殺價', fx: { net: 3, charm: 1 } }, c: { label: '裝沒聽到', fx: { rebel: 2, body: 1 } } },
        { id: 'auntie', min: 8, w: 2, text: '夜市阿姨要他幫忙顧攤一晚。', a: { label: '顧', earn: 300, fx: { net: 4, charm: 1 }, set: ['stall'] }, b: { label: '去隔壁攤學捏飯糰', fx: { craft: 4 }, set: ['stall'] }, c: { label: '不要', fx: { study: 2 } } },
        { id: 'talent', min: 8, text: '學校才藝表演缺一個節目。', a: { label: '上台唱一首', fx: { charm: 5, rebel: -1 }, set: ['stage'] }, b: { label: '表演扯鈴', fx: { craft: 3, body: 2 } }, c: { label: '在台下拍手', fx: { study: 1, loyal: 2 } } },
        { id: 'lantern', min: 6, max: 12, text: '元宵節，院長帶大家去提燈籠。', a: { label: '自己做一個燈籠', fx: { craft: 4 } }, b: { label: '猜燈謎', fx: { study: 3, net: 1 } }, c: { label: '去看炮城', fx: { charm: 2, rebel: 2 }, say: '站得遠遠的，院長一直拉著他的衣服。' } },
        { id: 'ghost', min: 7, max: 15, text: '中元普渡，孤兒院也要擺供桌。', a: { label: '幫院長擺供品', fx: { loyal: 3, craft: 1, rebel: -1 } }, b: { label: '負責顧香', fx: { net: 2, loyal: 1 } }, c: { label: '偷吃供桌上的乖乖', fx: { rebel: 3, charm: 1 }, say: '院長說要等好兄弟先吃，拜完整包都是他的。' } },
        { id: 'redenv', min: 6, max: 16, text: '過年，廟公包了一個紅包給他。', a: { label: '存起來', earn: 300, fx: { study: 1 } }, b: { label: '拿去夜市套圈圈', fx: { charm: 2, rebel: 1 }, luck: { p: 0.4, fx: { charm: 3, net: 2 }, say: '套中一隻大熊，抱回孤兒院給弟弟妹妹。' } }, c: { label: '拿去買文具給大家', fx: { loyal: 3, net: 2 } } },
        { id: 'leader', min: 9, text: '被選為班長。', a: { label: '好好當', fx: { net: 3, study: 2, rebel: -2 } }, b: { label: '當成小老大', fx: { loyal: 3, net: 2, rebel: 2 } }, c: { label: '推給別人', fx: { rebel: 1, charm: 1 } } },
        { id: 'taunt', min: 9, text: '隔壁班的在校門口嗆聲。', a: { label: '回嗆', fx: { loyal: 4, rebel: 4, charm: 1 } }, b: { label: '找老師', fx: { study: 2, loyal: -3, rebel: -2 } }, c: { label: '約他放學比賽跑步', fx: { body: 4, loyal: 2 }, say: '跑完兩個人一起去吃剉冰。' } },
        { id: 'fair', min: 9, text: '學校科展要交作品。', a: { label: '做改裝機車模型', fx: { craft: 5, study: 3 } }, b: { label: '研究擲筊為什麼常常是笑杯', fx: { study: 4, net: 1 } }, c: { label: '抄別人的', fx: { rebel: 2, net: 1 } } },
        { id: 'flu', min: 6, w: 0.7, text: '流感，躺了一個禮拜。', a: { label: '帶去看醫生', cost: 300, fx: { rebel: -1, study: 1 } }, b: { label: '喝阿嬤的青草茶', luck: { p: 0.5, fx: { body: 2 }, say: '隔天就好了。院長說是青草茶有效，雅鴨老師說是剛好要好了。' }, fx: { body: -3 } } },
        { id: 'transfer', min: 10, text: '班上轉來一個新同學，很想跟新同學當朋友。', a: { label: '跟新同學混', friend: '?', fx: { net: 1 } }, b: { label: '還是跟原本的死黨', fx: { loyal: 2 } }, c: { label: '三個人一起混', fx: { net: 2, charm: 1 } } },
        { id: 'volunteer', min: 10, text: '颱風過後，鄰里要找人去清淤泥。', a: { label: '扛鏟子去', fx: { loyal: 4, body: 2, rebel: -3 } }, b: { label: '幫里長發便當', fx: { net: 3, loyal: 1, rebel: -2 }, set: ['lizhang'] }, c: { label: '在家', fx: { rebel: 1, study: 1 } } },
        { id: 'scout', min: 10, need: { body: 35 }, text: '球探在操場看到他。', a: { label: '去試訓', cost: 500, fx: { body: 7, loyal: 1 }, set: ['scouted'] }, b: { label: '留在陣頭', fx: { loyal: 3, body: 2 } }, c: { label: '叫球探順便教他投球', fx: { body: 3, charm: 1, net: 1 } } },
        { id: 'math', min: 10, need: { study: 40 }, w: 2, text: '老師推薦他去考數學競賽。', a: { label: '參加', cost: 200, fx: { study: 6 }, set: ['math'] }, b: { label: '跟老師說想學程式', fx: { craft: 3, study: 2 } }, c: { label: '不參加，去廟口幫忙算帳', fx: { net: 3, study: 1 } } },
        { id: 'palanquin', min: 8, max: 12, w: 2, text: '媽祖遶境缺人舉旗，廟公來孤兒院找人。', a: { label: '去舉', fx: { body: 4, loyal: 3, study: -2 }, set: ['flag'] }, b: { label: '在路邊發平安符', fx: { net: 3, loyal: 1 } }, c: { label: '在家讀書', fx: { study: 3, rebel: 2 } } },
        { id: 'exam', min: 11, w: 2, text: '段考前一天，陣頭缺一個人跳八家將。', a: { label: '去跳', fx: { loyal: 5, body: 2, study: -4 }, set: ['jj'] }, b: { label: '說要讀書', fx: { study: 4, loyal: -4 } }, c: { label: '跳完回來熬夜讀', fx: { loyal: 3, study: 2, body: -2 }, set: ['jj'] } },
        { id: 'ev_santaizi', min: 11, text: '廟會要找人跳電音三太子。', a: { label: '套上去跳', fx: { charm: 3, body: 3, loyal: 1 } }, b: { label: '幫忙放音樂', fx: { craft: 2, net: 2 } }, c: { label: '在旁邊看', fx: { net: 1, study: 1 } } },
        { id: 'phone', min: 12, text: '院長買了一支二手手機給他。', a: { label: '拿來拍影片', fx: { charm: 4, net: 2 } }, b: { label: '拿來打遊戲', fx: { craft: 2, rebel: 2 } }, c: { label: '拿來查單字', fx: { study: 3 } } },
        { id: 'ev_esports', min: 12, w: 3, text: '網咖辦電競比賽。', a: { label: '報名', fx: { craft: 3, rebel: 3, net: 2 }, set: ['esport'] }, b: { label: '當主播講評', fx: { charm: 3, net: 2 } }, c: { label: '不去', fx: { study: 2 } } },
        { id: 'uncle', min: 15, text: '巷口阿伯的修車廠暑假缺人。', a: { label: '去幫忙', earn: 500, fx: { craft: 5 } }, b: { label: '去上暑期輔導', cost: 400, fx: { study: 5 } }, c: { label: '去游泳池幫忙發浮板', earn: 300, fx: { body: 4 } } },
        { id: 'marathon', min: 12, need: { body: 40 }, text: '城市路跑，要繳報名費。', a: { label: '跑', cost: 300, fx: { body: 5, charm: 1 } }, b: { label: '在補給站發水', fx: { net: 3, loyal: 1 } }, c: { label: '騎腳踏車陪院長跑完全程', fx: { body: 2, loyal: 2 } } },
        { id: 'debate', min: 13, need: { net: 40 }, text: '學校辯論比賽缺一個辯士。', a: { label: '上台', fx: { net: 4, study: 3, charm: 2 } }, b: { label: '幫隊友寫稿', fx: { study: 4 } }, c: { label: '當計時', fx: { study: 1, loyal: 1 } } },
        { id: 'towed', min: 13, text: '兄弟老爸的機車被拖吊，兄弟不敢講，要他陪去領。', a: { label: '挺兄弟', fx: { loyal: 6, rebel: 3 } }, b: { label: '叫兄弟自己去', fx: { study: 2, loyal: -3 } }, c: { label: '陪兄弟回家跟老爸講', fx: { loyal: 3, net: 2, rebel: -2 }, say: '兄弟的老爸沒罵人，還請兩個人吃了一碗麵。' } },
        { id: 'uniform', min: 13, text: '被抓到偷改制服。', a: { label: '照樣穿去拍班級照', fx: { rebel: 4, net: 2, charm: 2 } }, b: { label: '改回來', fx: { rebel: -2, study: 1 } }, c: { label: '說是要參加服裝設計比賽', fx: { craft: 3, charm: 2 }, luck: { p: 0.35, fx: { craft: 5, charm: 3 }, say: '真的拿了佳作。' } } },
        { id: 'police', min: 14, text: '派出所辦少年警察體驗營。', a: { label: '報名', fx: { body: 3, loyal: 2, rebel: -4 }, set: ['duty'] }, b: { label: '去當義消小幫手', fx: { body: 3, loyal: 2 }, set: ['firemate'] }, c: { label: '不去', fx: { rebel: 1, net: 1 } } },
        { id: 'senior', min: 14, w: 0.5, text: '畢業的學長回孤兒院，說要請他吃夜市牛排。', a: { label: '去吃', fx: { net: 2, loyal: 2, charm: 1 }, say: '牛排加了兩次麵。學長說，以前也有學長這樣請過自己。' }, b: { label: '請學長教他怎麼找工作', fx: { net: 3, study: 1 } }, c: { label: '不去', fx: { rebel: 3, study: 2 } } },
        { id: 'contest', min: 15, need: { craft: 48 }, text: '老師說他可以去考機車修護丙級證照。', a: { label: '考', cost: 400, fx: { craft: 6, study: 2 } }, b: { label: '改考室內配線', cost: 400, fx: { craft: 5, study: 2 }, set: ['wiring'] }, c: { label: '不考，直接去車行學', earn: 300, fx: { craft: 4 } } },
        { id: 'military', min: 16, text: '軍校來學校招生。', a: { label: '去聽說明會', fx: { body: 2, loyal: 2, rebel: -3 }, set: ['duty'] }, b: { label: '問有沒有飛行員班', fx: { study: 2, body: 1 }, set: ['sky'] }, c: { label: '在台下睡覺', fx: { rebel: 1 } } },
        { id: 'grad_trip', min: 14, max: 14, text: '國中畢業旅行，要去遊樂園。', a: { label: '去', cost: 600, fx: { charm: 2, net: 3, loyal: 2 } }, b: { label: '不去，留下來幫院長油漆', fx: { craft: 3, body: 2, loyal: 1 } }, c: { label: '跟院長說想帶弟弟妹妹一起去', fx: { loyal: 4, net: 1 }, say: '院長說明年辦一次孤兒院自己的畢業旅行。' } },
        { id: 'blind_test', min: 17, max: 17, text: '學測前一個月。', a: { label: '拚了', fx: { study: 6, body: -2, rebel: -1 } }, b: { label: '去廟裡拜文昌帝君', fx: { study: 2, loyal: 2 } }, c: { label: '早就決定不考', fx: { craft: 2, body: 2, rebel: 2 } } },
        // ── 一連串的：機車
        { id: 'ev_scooter', min: 13, w: 3, text: '回收場撿到一台不會動的機車。', a: { label: '拆來研究', fx: { craft: 6, rebel: 2 }, set: ['bike'] }, b: { label: '還給回收場阿伯', fx: { net: 3, rebel: -3 } }, c: { label: '拿零件去賣', earn: 400, fx: { net: 2 } } },
        { id: 'bike2', min: 14, req: ['bike'], w: 8, text: '那台機車被他修好了。', a: { label: '牽去給改車行老闆看', fx: { craft: 5, net: 2 }, set: ['bikeshop'] }, b: { label: '偷騎去巷口繞一圈', fx: { charm: 1, rebel: 4 }, set: ['joyride'] }, c: { label: '改成油電的', fx: { craft: 4, study: 3 }, set: ['bikeshop'] } },
        { id: 'bike3', min: 15, req: ['bikeshop'], w: 8, text: '改車行老闆幫他報名改裝車大賽。', a: { label: '參加', fx: { craft: 6, net: 3 }, luck: { p: 0.5, fx: { craft: 6, net: 3 }, set: ['racer'], say: '拿了冠軍，賽車隊的人來要聯絡方式。' } }, b: { label: '把車借給學長參加', fx: { loyal: 4, net: 2 } }, c: { label: '去當裁判助理', fx: { study: 2, craft: 3 } } },
        { id: 'ticket', min: 14, req: ['joyride'], w: 3, text: '沒駕照騎車被警察攔下來，罰單寄到孤兒院。', a: { label: '院長去繳', cost: 900, fx: { rebel: -3 } }, b: { label: '去夜市洗碗還院長', fx: { body: 3, craft: 1, rebel: -1 } } },
        // ── 一連串的：廟
        { id: 'godson', min: 8, text: '廟公說他八字輕，要給媽祖當契子。', a: { label: '好啊', fx: { net: 5, loyal: 2 }, set: ['godson'] }, b: { label: '先問院長', fx: { loyal: 2, rebel: -2 } }, c: { label: '問媽祖考試能不能保佑', fx: { study: 2, net: 2 } } },
        { id: 'jiaobei', min: 12, req: ['godson'], w: 3, text: '廟公說要擲杯問媽祖，他是不是有緣人。', a: { label: '擲', luck: { p: 0.35, set: ['chosen'], fx: { net: 4, loyal: 3 }, say: '連三個聖杯。整間廟的人都安靜了。' }, fx: { net: 1 } }, b: { label: '不敢擲', fx: { study: 1, loyal: 1 } } },
        // ── 一連串的：遶境、八家將、人間國寶
        { id: 'jj2', min: 13, req: ['flag', 'jj'], w: 8, text: '八家將的老師傅說他步伐很穩，要教他開臉。', a: { label: '跟師傅學', fx: { loyal: 4, craft: 3, body: 2 }, set: ['jj2'] }, b: { label: '只想跳就好', fx: { body: 3, charm: 1 } } },
        { id: 'jj3', min: 15, req: ['jj2'], w: 8, text: '國外的藝術節來邀請廟裡的八家將出國表演。', a: { label: '跟團出國', cost: 800, fx: { loyal: 3, charm: 3, net: 2 }, luck: { p: 0.55, fx: { loyal: 5, charm: 4, net: 2 }, set: ['treasure'], say: '謝幕的時候全場站起來，主辦單位說明年還要請。' } }, b: { label: '留下來教學弟', fx: { loyal: 4, net: 2 } } },
        // ── 一連串的：夜市、美食節目
        { id: 'stall2', min: 13, req: ['stall'], w: 6, text: '夜市阿姨說過幾年要退休，想把攤子留給他。', a: { label: '假日跟阿姨學手藝', cost: 500, fx: { net: 4, craft: 4 }, set: ['stall2'] }, b: { label: '幫阿姨顧到畢業', earn: 400, fx: { net: 2, loyal: 2 } } },
        { id: 'tvshow', min: 15, req: ['stall2'], w: 8, text: '美食節目來夜市拍攝，主持人停在他的攤子前面。', a: { label: '推招牌', fx: { craft: 3, net: 3 }, luck: { p: 0.5, fx: { craft: 4, net: 5, charm: 2 }, set: ['tv'], say: '節目播出隔天，攤子前面排到巷口。' } }, b: { label: '請主持人吃免費的', fx: { net: 4, charm: 2 } } },
        // ── 一連串的：電競
        { id: 'tryout', min: 14, req: ['esport'], need: { craft: 46 }, w: 8, text: '職業戰隊找他去試訓。', a: { label: '去', fx: { craft: 4, net: 2 }, luck: { p: 0.6, fx: { craft: 6, net: 3 }, set: ['proteam'], say: '試訓第三天就被留下來了。' } }, b: { label: '先把書讀完', fx: { study: 4 } } },
        { id: 'worlds', min: 16, req: ['proteam'], w: 10, text: '戰隊打進世界賽，要出國比賽。', a: { label: '上場', fx: { craft: 5, charm: 3 }, luck: { p: 0.55, fx: { craft: 7, charm: 4, net: 2 }, set: ['worldwin'], say: '最後一波團戰贏了，回國的時候網咖全部的人在機場等他。' } }, b: { label: '當替補幫隊友看比賽', fx: { study: 2, loyal: 4 } } },
        // ── 一連串的：數學競賽、奧林匹亞
        { id: 'olymp', min: 13, req: ['math'], need: { study: 60 }, w: 3, text: '數學競賽拿了名次，國家隊的培訓營寄來邀請。', a: { label: '去培訓營', cost: 500, fx: { study: 6 }, luck: { p: 0.4, fx: { study: 8, net: 2 }, set: ['olymp'], say: '選上國家代表隊了。院長把報紙貼在孤兒院門口。' } }, b: { label: '把名額讓給學霸同學', fx: { loyal: 4, net: 2 } } },
        // ── 一連串的：里長
        { id: 'lizhang2', min: 14, req: ['lizhang'], w: 2, text: '里長說他很會跟阿伯阿嬤聊天，請他幫忙辦里民活動。', a: { label: '辦卡拉OK大賽', fx: { net: 4, charm: 3 } }, b: { label: '辦淨灘', fx: { net: 3, loyal: 3, body: 1 } }, c: { label: '辦里民健檢', fx: { net: 3, study: 2 } } },
        // ── 一連串的：星探
        { id: 'starscout', min: 14, req: ['stage'], need: { charm: 40 }, w: 3, text: '星探在夜市聽到他唱歌。', a: { label: '簽約', fx: { charm: 3, net: 1 }, luck: { p: 0.5, fx: { charm: 6, net: 2 }, set: ['signed'], say: '經紀公司說他是今年最有潛力的新人。' } }, b: { label: '先問院長', fx: { loyal: 2, study: 1 } }, c: { label: '說自己比較想當主持人', fx: { net: 3, charm: 2 } } },
        // ── 叛逆高才會遇到的（企劃說叛逆只有壞處，加幾個叛逆也能翻身的）
        { id: 'rebel_design', min: 13, need: { rebel: 60 }, w: 2, text: '他亂畫的課本被美術老師看到。', a: { label: '去報設計比賽', fx: { craft: 5, charm: 2, rebel: -2 } }, b: { label: '繼續畫在別人的課本上', fx: { charm: 2, net: 2, rebel: 2 } } },
        { id: 'rebel_mouth', min: 13, need: { rebel: 60 }, w: 2, text: '他嗆老師嗆得很有邏輯，辯論社指導老師來找他。', a: { label: '加入辯論社', fx: { net: 4, study: 3, rebel: -3 } }, b: { label: '嗆回去', fx: { charm: 3, rebel: 3 } } },
        { id: 'rebel_run', min: 12, need: { rebel: 60 }, w: 2, text: '他翹課被生教組長追，跑贏了田徑隊。', a: { label: '加入田徑隊', fx: { body: 6, loyal: 1, rebel: -3 } }, b: { label: '下次跑更遠', fx: { body: 3, rebel: 3 } } },
        // ── 死黨才會遇到的
        { id: 'nerd_lib', min: 8, friend: 'nerd', w: 2, text: '學霸同學約他去圖書館。', a: { label: '去', fx: { study: 5 } }, b: { label: '去打球', fx: { body: 3 }, friend: 'jock' }, c: { label: '跟學霸交換：功課換電動', fx: { study: 3, craft: 2, loyal: 1 } } },
        { id: 'bro_call', min: 13, friend: 'bro', w: 2, text: '兄弟說隔壁庄的要來找麻煩。', a: { label: '一起去', fx: { loyal: 5, rebel: 4 }, say: '結果對方是來問要不要一起出陣頭的。' }, b: { label: '叫兄弟先去派出所問一下', fx: { loyal: -3, rebel: -2, study: 1 } }, c: { label: '約兩邊去廟口喝飲料談', fx: { net: 4, loyal: 2 } } },
        { id: 'mech_shop', min: 10, friend: 'mech', w: 2, text: '改車阿弟找他去家裡開的機車行玩。', a: { label: '蹲在旁邊看師傅修車', fx: { craft: 5 } }, b: { label: '幫店裡拍介紹影片', fx: { charm: 3, net: 2 } } },
        { id: 'gamer_lan', min: 12, friend: 'gamer', w: 2, text: '電動咖約他週末在家連線，打到院長來關燈。', a: { label: '去', fx: { craft: 4, rebel: 4, study: -2 }, set: ['esport'] }, b: { label: '睡覺', fx: { study: 1, body: 1 } } },
        { id: 'smooth_sell', min: 9, friend: 'smooth', w: 2, text: '嘴砲王拉他去夜市叫賣。', a: { label: '去', earn: 300, fx: { net: 4, charm: 3 }, set: ['stall'] }, b: { label: '幫嘴砲王寫叫賣的台詞', fx: { study: 2, charm: 2 } } },
        { id: 'jock_try', min: 10, friend: 'jock', w: 2, text: '體育班的叫他一起去練田徑。', a: { label: '去練', fx: { body: 5, loyal: 1 } }, b: { label: '去當田徑隊的經理', fx: { net: 3, loyal: 2 } } },
    ];
    // 叛逆太高被偷換成網咖時說的話（網頁照原本選的行程換字）
    const NETCAFE_SAY = (name, act) => act === 'free' ? `說好放生，${name}就一路放生到網咖，最後還是院長去接回來。` : act === 'lan' ? `${name}包台包到忘記回家，院長去網咖把他拎回來。` : `說要去${ACTS[act].name}，結果在網咖被院長抓到。`;

    // pay：孝親費（使用者 2026-12-18 選「養得好會賺」）
    // 結局：tier 3 菁英、2 台味翻身、1 平凡是福、0 人生照舊。need 全部要到（負的是上限）；route 是哪條路線
    const ROUTES = { study: '讀書', sport: '運動', craft: '職人', biz: '生意', temple: '宮廟', troupe: '陣頭', stage: '演藝', game: '電競', duty: '公職' };
    // 2026-12-21（使用者：「想要讓選擇跟結局多更多」）：結局從 46 加到 70 多種；冷門的門檻降一點、太常出現的拉高（企劃提案 A6）
    // mustTop：這一項要是全身最高的才拿得到（外送員本來哪條路都會冒出來）；人生照舊同一項最高有兩種，隨機給一種
    const ENDS = [
        // 菁英
        { id: 'doctor', tier: 3, route: 'study', name: '醫生', need: { study: 90, rebel: -45 }, line: '在大醫院當主治，掛號要排兩個月。升主治那天，廟口的兄弟送了兩排花籃。' },
        { id: 'prof', tier: 3, route: 'study', name: '大學教授', need: { study: 95 }, line: '研究室門口掛著一面八家將的令旗。' },
        { id: 'lawyer', tier: 3, route: 'study', name: '律師', need: { study: 78, net: 50 }, line: '開庭前會先去廟裡拜一下。' },
        { id: 'diplomat', tier: 3, route: 'duty', name: '外交官', need: { study: 70, charm: 50, net: 40 }, line: '國宴上用台語敬酒，外國大使學會了說「乾啦」。' },
        { id: 'tsmc', tier: 3, route: 'game', name: '竹科工程師', need: { study: 76, craft: 50 }, line: '在竹科畫晶片，下班還是去廟口練八家將。' },
        { id: 'gamedev', tier: 3, route: 'game', name: '遊戲公司創辦人', need: { craft: 74, net: 55 }, line: '公司第一款遊戲叫《陣頭大亂鬥》，全球下載一千萬。' },
        { id: 'pilot', tier: 3, route: 'duty', name: '機師', need: { study: 68, body: 58, rebel: -40 }, line: '機長廣播最後一句：「各位兄弟姊妹，我們平安落地了。」' },
        { id: 'athlete', tier: 3, route: 'sport', name: '國手', need: { body: 92 }, line: '拿了亞運金牌，頒獎台上喊「兄弟們我做到了」。' },
        { id: 'natcoach', tier: 3, route: 'sport', name: '國家隊總教練', need: { body: 70, loyal: 62, net: 40 }, line: '賽前精神喊話用的是陣頭的口號。' },
        { id: 'ceo', tier: 3, route: 'biz', name: '上市公司老闆', need: { net: 74, study: 50 }, line: '尾牙請了三團陣頭，股東會變廟會。' },
        { id: 'architect', tier: 3, route: 'craft', name: '建築師', need: { study: 62, craft: 62 }, line: '設計的大樓，頂樓留了一個小廟的位子。' },
        { id: 'chairman', tier: 3, route: 'temple', name: '廟方主委', need: { net: 78, loyal: 66, rebel: -40 }, line: '廟裡大小事都要他點頭，遶境那幾天手機沒停過。' },
        { id: 'singer', tier: 3, route: 'stage', name: '金曲歌王', nameF: '金曲歌后', need: { charm: 82, craft: 40 }, line: '得獎感言最後一句：「孤兒院的大家，我愛你們。」' },
        { id: 'tuner', tier: 3, route: 'craft', name: '國際改裝車廠老闆', need: { craft: 87 }, line: '國外車隊排隊等他調引擎。試車那天，院長還是說太吵。' },
        { id: 'racer', tier: 3, route: 'craft', name: '職業賽車手', need: { craft: 54, body: 38 }, req: ['racer'], line: '從回收場那台機車開始，一路開到賽道上。' },
        // 台味翻身
        { id: 'heritage', tier: 2, route: 'troupe', name: '八家將老師傅', need: { loyal: 64, body: 52, study: 16 }, line: '八家將帶進國小社團，教了一整個世代。' },
        { id: 'festival', tier: 2, route: 'troupe', name: '國際藝術節表演者', need: { body: 58, charm: 48, loyal: 42 }, line: '陣頭跳上國外的藝術節，謝幕的時候外國人站起來鼓掌。' },
        { id: 'puppeteer', tier: 2, route: 'troupe', name: '布袋戲主演', need: { craft: 60, charm: 55 }, line: '一個人配十八個角色，連院長的口氣都學得很像。' },
        { id: 'carver', tier: 2, route: 'craft', name: '神轎木雕師傅', need: { craft: 76 }, line: '廟裡那頂神轎是他刻的，遶境那天他跟在後面，一路盯著看有沒有被刮到。' },
        { id: 'f1', tier: 2, route: 'craft', name: 'F1 技師', need: { craft: 74, study: 34 }, line: '從改車行一路改到 F1 維修站，換胎 2.1 秒。' },
        { id: 'chef', tier: 2, route: 'biz', name: '辦桌總舖師', need: { craft: 62, net: 52 }, line: '一個晚上出三百桌，佛跳牆是孤兒院的口味。' },
        { id: 'sales', tier: 2, route: 'biz', name: '王牌業務', need: { net: 76, loyal: 35 }, line: '嗆聲練出來的口才，一個月賣掉四十台車。' },
        { id: 'brand', tier: 2, route: 'biz', name: '連鎖品牌老闆', need: { net: 58, craft: 55 }, line: '夜市的攤子開成全台八十家分店。' },
        { id: 'squire', tier: 2, route: 'temple', name: '地方仕紳', need: { net: 62, loyal: 54 }, line: '婚喪喜慶都請他坐主桌。' },
        { id: 'lizhang', tier: 2, route: 'temple', name: '里長', need: { net: 64, loyal: 52, charm: 40 }, line: '里民活動辦得像夜市，連隔壁里的阿嬤都跑來參加。' },
        { id: 'union', tier: 2, route: 'temple', name: '工會理事長', need: { loyal: 70, net: 42 }, line: '講義氣講到全廠的人都挺他。' },
        { id: 'baseball', tier: 2, route: 'sport', name: '職棒選手', need: { body: 78, loyal: 40 }, line: '上場曲是陣頭的鑼鼓聲，整座球場跟著喊。' },
        { id: 'mma', tier: 2, route: 'sport', name: '綜合格鬥冠軍', need: { body: 76, loyal: 50 }, line: '比賽前先跟對手鞠躬，比完請對手吃滷肉飯。' },
        { id: 'variety', tier: 2, route: 'stage', name: '綜藝咖', need: { charm: 72, net: 45 }, line: '什麼節目都上過，台語最標準。' },
        { id: 'host', tier: 2, route: 'stage', name: '尾牙主持天王', nameF: '尾牙主持天后', need: { charm: 66, net: 58 }, line: '十二月的週末全部被訂滿，抽獎環節他最會炒氣氛。' },
        { id: 'champion', tier: 2, route: 'game', name: '電競職業隊長', need: { craft: 70, study: 26, net: 30 }, line: '網咖練出來的，捧著獎盃回網咖請大家上機。' },
        { id: 'drone', tier: 2, route: 'game', name: '無人機燈光秀總監', need: { craft: 70, charm: 40 }, line: '跨年夜，五百台無人機在天上排出孤兒院的院徽。' },
        { id: 'detective', tier: 2, route: 'duty', name: '刑警隊長', need: { body: 58, loyal: 58, study: 36, rebel: -45 }, line: '小時候常被院長抓去罰站，現在換他抓人。廟口的兄弟看到他都會先立正。' },
        { id: 'captain', tier: 2, route: 'duty', name: '消防分隊長', need: { body: 60, loyal: 50, rebel: -45 }, req: ['firemate'], line: '從義消小幫手做到分隊長，消防車上貼著平安符。' },
        // 平凡是福
        { id: 'teacher', tier: 1, route: 'study', name: '補習班名師', need: { study: 60 }, line: '上課第一句：「這題不會的，下課給我留下來。」' },
        { id: 'schoolteacher', tier: 1, route: 'study', name: '國中老師', need: { study: 55, loyal: 40, rebel: -50 }, line: '最會抓翹課的學生，因為他以前都躲在同一個地方。' },
        { id: 'esports', tier: 1, route: 'game', name: '電競選手', need: { craft: 50, rebel: 50 }, line: '打職業以後，終於不用再騙院長說在補習。' },
        { id: 'netadmin', tier: 1, route: 'game', name: '網咖店長', need: { craft: 48, net: 38 }, line: '網咖裡最好的那台留給孤兒院的弟弟妹妹。' },
        { id: 'influencer', tier: 1, route: 'stage', name: '網紅', need: { charm: 48, net: 30 }, line: '拍「廟口少年的一天」系列，二十萬訂閱。' },
        { id: 'mascot', tier: 1, route: 'stage', name: '吉祥物裡面的人', need: { body: 48, charm: 35 }, line: '球場的吉祥物都是他，小朋友都不知道他是誰。' },
        { id: 'santaizi', tier: 1, route: 'troupe', name: '電音三太子', need: { body: 45, charm: 40 }, line: '哪裡有開幕就去哪裡跳，行程比明星還滿。' },
        { id: 'fortune', tier: 1, route: 'temple', name: '命理老師', need: { net: 45, study: 35 }, line: '在廟口擺攤看手相，生意比隔壁好。' },
        { id: 'funeral', tier: 1, route: 'temple', name: '禮儀師', need: { loyal: 50, net: 40, rebel: -50 }, line: '做事很細心，家屬都說有他在就安心。' },
        { id: 'steak', tier: 1, route: 'biz', name: '夜市牛排老闆', need: { craft: 40, net: 36 }, line: '鐵板麵加蛋不用錢。' },
        { id: 'drinks', tier: 1, route: 'biz', name: '手搖飲店長', need: { net: 38, body: 30 }, line: '客人點微糖，他手一抖還是全糖，結果生意最好。' },
        { id: 'taxi', tier: 1, route: 'biz', name: '計程車司機', need: { net: 40, body: 35, loyal: 30 }, line: '車上放著陣頭的音樂，客人下車都跟著哼。' },
        { id: 'scooter', tier: 1, route: 'craft', name: '機車行老闆', need: { craft: 55 }, line: '附近的機車都是他顧的，誰的排氣管他聽一聲就知道。' },
        { id: 'plumber', tier: 1, route: 'craft', name: '水電師傅', need: { craft: 50, body: 40 }, line: '整條街的水管都是他接的，半夜打給他也會來。' },
        { id: 'aircon', tier: 1, route: 'craft', name: '冷氣師傅', need: { craft: 46, study: 30 }, line: '夏天排到下個月，孤兒院的冷氣他免費保養。' },
        { id: 'claw', tier: 1, route: 'craft', name: '娃娃機台主', need: { craft: 44 }, line: '台子調得太佛心，月底一算都在做公益。他說沒關係，小朋友夾到有笑就好。' },
        { id: 'coach', tier: 1, route: 'sport', name: '健身教練', need: { body: 62, charm: 30 }, line: '教課很兇，下課請大家喝蛋白飲。' },
        { id: 'courier', tier: 1, route: 'sport', name: '外送員', need: { body: 50 }, mustTop: 'body', line: '外送接單王，全城的巷子他都熟，從來沒送錯過。' },
        { id: 'firefighter', tier: 1, route: 'duty', name: '消防員', need: { body: 58, loyal: 45, rebel: -50 }, line: '救火很拚，休假還是去廟口幫忙。' },
        { id: 'guard', tier: 1, route: 'duty', name: '保全隊長', need: { body: 48, loyal: 48 }, line: '巡邏走的是八家將的步伐，小偷看到都繞路。住戶的包裹也都請他代收。' },
        // 人生照舊（玩家提案叫「階級複製」；什麼都沒到就看哪一項最高，同一項有兩種隨機給）
        { id: 'troupe', tier: 0, route: 'troupe', name: '陣頭全職', top: 'loyal', line: '每個週末都在廟口，平日在等週末。' },
        { id: 'templeguard', tier: 0, route: 'temple', name: '廟口顧香爐', top: 'loyal', line: '香爐顧得亮晶晶，香客都說這間廟的爐最旺。' },
        { id: 'apprentice', tier: 0, route: 'craft', name: '改車行學徒', top: 'craft', line: '排氣管越改越大聲。' },
        { id: 'fixer', tier: 0, route: 'craft', name: '夾娃娃機補貨員', top: 'craft', line: '每天補娃娃，自己一隻都沒夾到過。' },
        { id: 'betel', tier: 0, route: 'biz', name: '檳榔攤接班', top: 'net', line: '接了巷口阿伯的檳榔攤，招牌燈換成跑馬燈。' },
        { id: 'flyerboy', tier: 0, route: 'biz', name: '路口舉牌', top: 'net', line: '舉建案的牌子，站得比八家將還穩，路過的阿嬤都會塞一瓶水給他。' },
        { id: 'retake', tier: 0, route: 'study', name: '重考生', top: 'study', line: '第五年重考，補習班把他當股東。' },
        { id: 'quiz', tier: 0, route: 'study', name: '益智節目常客', top: 'study', line: '每一季都去報名，每一季都在第三題出局。' },
        { id: 'collector', tier: 0, route: 'sport', name: '討債公司', top: 'body', line: '去收錢都被請喝茶，一毛也沒收到。' },
        { id: 'mover', tier: 0, route: 'sport', name: '搬家公司', top: 'body', line: '冰箱一個人扛上五樓，下來的時候說「小意思」。' },
        { id: 'streamer', tier: 0, route: 'stage', name: '直播主', top: 'charm', line: '每天開台，三個觀眾，兩個是院長和老師。' },
        { id: 'busker', tier: 0, route: 'stage', name: '街頭藝人', top: 'charm', line: '在捷運站唱歌，帽子裡的錢剛好夠吃晚餐。' },
        { id: 'runaway', tier: 0, route: 'duty', name: '跑路中', rebel: 82, line: '人在國外，偶爾寄一張明信片回孤兒院。' },
        { id: 'janitor', tier: 0, route: 'temple', name: '回孤兒院當工友', line: '說是捨不得走，其實是捨不得院長的滷肉飯。院長很高興。' },
    ];
    // 稀有結局（傳說）：要走完特定的事件鏈、運氣也要好；hint 給圖鑑看的提示
    const RARE = [
        { id: 'mazu', tier: 4, route: 'temple', name: '連三聖杯的爐主', need: { net: 55, loyal: 55 }, req: ['chosen'], hint: '跟媽祖很有緣的人', line: '連三個聖杯那天起，全庄都知道他是誰了。' },
        { id: 'idol', tier: 4, route: 'stage', name: '偶像團體 C 位', need: { charm: 76 }, req: ['signed'], hint: '在夜市被星探聽見的歌聲', line: '演唱會最後一首，唱的是孤兒院的院歌。' },
        { id: 'inventor', tier: 4, route: 'craft', name: '發明家', need: { craft: 78, study: 42 }, req: ['bikeshop'], hint: '回收場撿來的那台機車', line: '改裝的油電機車拿了國際發明展金牌。' },
        { id: 'treasure', tier: 4, route: 'troupe', name: '人間國寶', need: { loyal: 68, body: 55 }, req: ['treasure'], hint: '從舉旗開始，一路跳到國外', line: '八家將的臉譜進了博物館，旁邊寫著他的名字。' },
        { id: 'bib', tier: 4, route: 'biz', name: '夜市排隊名攤', need: { craft: 55, net: 55 }, req: ['tv'], hint: '夜市阿姨交給他的攤子', line: '攤子上了美食指南，招牌還是阿姨手寫的那塊。' },
        { id: 'worlds', tier: 4, route: 'game', name: '世界賽總冠軍', need: { craft: 72 }, req: ['worldwin'], hint: '從網咖一路打到世界的舞台', line: '捧著獎盃的照片，掛在孤兒院跟網咖的牆上各一張。' },
        { id: 'olympiad', tier: 4, route: 'study', name: '奧林匹亞金牌', need: { study: 85 }, req: ['olymp'], hint: '數學競賽之後的那封邀請', line: '頒獎完打給院長，第一句是「今天的滷肉飯有沒有留給我」。' },
        { id: 'jackpot', tier: 4, route: 'biz', name: '刮中頭獎', hint: '只能看運氣', line: '十八歲生日，院長帶他去二十七樓彩券行刮了一張，刮中頭獎。伊藤開晴拍拍他：「運氣用完了，以後要靠自己。」' },
    ];
    // 圖鑑的稱號（企劃提案 A1）：一條路線的結局全收齊給一個；全部收齊、傳說收齊各一個。稱號只在這個遊戲裡顯示
    const TITLES = {
        study: '狀元推手', sport: '金牌教練', craft: '黑手宗師', biz: '頭家製造機', temple: '廟口大家長',
        troupe: '陣頭總教頭', stage: '星探之眼', game: '網咖出頭天', duty: '鐵飯碗發放處',
        legend: '傳說製造機', all: '二十七樓院長',
    };
    const TIER = [
        { name: '人生照舊', pay: [200, 800] },
        { name: '平凡是福', pay: [3000, 8000] },
        { name: '台味翻身', pay: [8000, 14000] },
        { name: '菁英', pay: [25000, 40000] },
        { name: '傳說', pay: [40000, 60000] },
    ];

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    const pickKey = (o, rnd, not) => { const k = Object.keys(o).filter(x => x !== not); return k[Math.floor(rnd() * k.length)]; };
    function newKid(rnd) {
        const s = {};
        STATS.forEach(k => { s[k] = 5 + Math.floor(rnd() * 14); });
        s.rebel = 20 + Math.floor(rnd() * 20);
        // sex：m 男生、f 女生（2026-12-18 使用者問「只有男生？」→ 一半一半；只影響名字、畫法、文字裡的他／她，不影響屬性）
        return { sex: rnd() < 0.5 ? 'm' : 'f', age: AGE_FROM, half: 0, stats: s, persona: pickKey(PERSONA, rnd), talent: pickKey(TALENT, rnd), friend: pickKey(FRIENDS, rnd),
            luck: rnd(), flags: [], seen: [], spent: ADOPT, earned: 0 };
    }
    // 加屬性：乘上 GAIN、個性、天分、死黨、±30% 隨機；越高越難長
    function grow(kid, fx, rnd, jitter = true) {
        const P = PERSONA[kid.persona], T = TALENT[kid.talent], F = FRIENDS[kid.friend];
        Object.entries(fx || {}).forEach(([k, v]) => {
            if (k === 'rebel') { kid.stats.rebel = clamp(kid.stats.rebel + (v > 0 ? v * (P.rebelMul || 1) * (F.rebelMul || 1) : v), 0, 100); return; }
            let d = v;
            if (v > 0) {
                d *= GAIN * (P.mul[k] || 1) * (T.stat === k ? T.mul : 1) * (F.mul[k] || 1) * (jitter ? 0.7 + rnd() * 0.6 : 1);
                if (kid.stats[k] >= 80) d *= 0.4; else if (kid.stats[k] >= 60) d *= 0.7;
            }
            kid.stats[k] = clamp(Math.round((kid.stats[k] + d) * 10) / 10, 0, 100);
        });
    }
    // 排一個行程：生病（運氣差的比較常）就躺著；叛逆太高可能被偷換成網咖。回傳實際做了什麼
    function doAct(kid, key, rnd) {
        if (rnd() < 0.04 * (1.4 - kid.luck)) { kid.spent += SICK_FEE; return 'sick'; }
        const F = FRIENDS[kid.friend];
        let A = ACTS[key], real = key;
        if (kid.stats.rebel > 55 && rnd() < (kid.stats.rebel - 55) / 60 + (F.cafe || 0)) { A = NETCAFE; real = 'netcafe'; }
        const P = PERSONA[kid.persona];
        const cost = real === 'netcafe' ? 0 : A.cost < 0 ? A.cost * (P.earnMul || 1) : A.cost;
        if (cost > 0) kid.spent += cost; else kid.earned -= cost;
        grow(kid, A.fx, rnd);
        if (real === 'free') { const k = STATS[Math.floor(rnd() * STATS.length)]; grow(kid, { [k]: 4 + rnd() * 4 }, rnd, false); }
        if (P.rebelAdd) grow(kid, { rebel: P.rebelAdd }, rnd);
        if (F.rebelAdd) grow(kid, { rebel: F.rebelAdd }, rnd);
        return real;
    }
    const meets = (kid, need) => Object.entries(need || {}).every(([k, v]) => v < 0 ? kid.stats[k] <= -v : kid.stats[k] >= v);
    const has = (kid, list) => (list || []).every(f => kid.flags.includes(f));
    function pickEvent(kid, rnd) {
        const ok = EVENTS.filter(e => kid.age >= e.min && kid.age <= (e.max || 99) && !kid.seen.includes(e.id) && meets(kid, e.need) && has(kid, e.req) && (!e.friend || e.friend === kid.friend));
        if (!ok.length) return null;
        let r = rnd() * ok.reduce((a, e) => a + (e.w || 1), 0), i = 0;
        while (i < ok.length - 1 && r > (ok[i].w || 1)) r -= ok[i++].w || 1;
        kid.seen.push(ok[i].id);
        return ok[i];
    }
    // 選了一邊：回傳要說的話（有的話）
    function doEvent(kid, e, side, rnd) {
        const c = e[side];
        if (c.cost) kid.spent += c.cost;
        if (c.earn) kid.earned += c.earn;
        let say = c.say || '';
        // 看運氣的選項：中了換成 luck.fx（還會留下記號），沒中照 fx
        if (c.luck && rnd() < c.luck.p + (kid.luck - 0.5) * 0.3) {
            grow(kid, c.luck.fx, rnd);
            (c.luck.set || []).forEach(f => { if (!kid.flags.includes(f)) kid.flags.push(f); });
            say = c.luck.say || say;
        } else grow(kid, c.fx, rnd);
        (c.set || []).forEach(f => { if (!kid.flags.includes(f)) kid.flags.push(f); });
        if (c.friend) kid.friend = c.friend === '?' ? pickKey(FRIENDS, rnd, kid.friend) : c.friend;
        return say;
    }
    // 畢業：先看稀有結局，再從菁英往下找；同一層裡條件超出越多越容易抽到
    function graduate(kid, rnd) {
        const s = kid.stats;
        kid.helper = rnd() < 0.05 + kid.luck * 0.1;   // 畢業前遇到貴人：最高的兩項各 +12
        if (kid.helper) STATS.slice().sort((a, b) => s[b] - s[a]).slice(0, 2).forEach(k => { s[k] = clamp(s[k] + 12, 0, 100); });
        if (rnd() < 0.004) return finish(kid, RARE.find(e => e.id === 'jackpot'), rnd);
        const rare = RARE.filter(e => e.req && has(kid, e.req) && meets(kid, e.need));
        if (rare.length) return finish(kid, rare[0], rnd);
        for (let tier = 3; tier >= 1; tier--) {
            const top0 = STATS.slice().sort((a, b) => s[b] - s[a])[0];
            const ok = ENDS.filter(e => e.tier === tier && e.need && meets(kid, e.need) && has(kid, e.req) && (!e.mustTop || e.mustTop === top0));
            if (!ok.length) continue;
            const w = ok.map(e => 1 + Object.entries(e.need).reduce((a, [k, v]) => a + (v < 0 ? (-v - s[k]) : (s[k] - v)), 0) / 10);
            let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
            while (i < ok.length - 1 && r > w[i]) r -= w[i++];
            return finish(kid, ok[i], rnd);
        }
        if (s.rebel >= 82) return finish(kid, ENDS.find(e => e.id === 'runaway'), rnd);
        const top = STATS.slice().sort((a, b) => s[b] - s[a])[0];
        const tops = ENDS.filter(x => x.top === top);
        const e = s[top] < 34 ? ENDS.find(x => x.id === 'janitor') : tops[Math.floor(rnd() * tops.length)];
        return finish(kid, e, rnd);
    }
    // 政府補助（2026-12-21 使用者：「賠大於 10,000 的都多一個名目，叫政府補助，補到他賠只剩 10,000」）：一場最多賠 LOSS_CAP
    const LOSS_CAP = 10000;
    function finish(kid, end, rnd) {
        const [a, b] = TIER[end.tier].pay;
        const pay = Math.round((a + rnd() * (b - a)) / 100) * 100;
        const raw = pay + kid.earned - kid.spent;
        const subsidy = raw < -LOSS_CAP ? -LOSS_CAP - raw : 0;
        return { end, tier: end.tier, pay, subsidy, net: raw + subsidy };
    }

    // 女生的文字：他 → 她、契子 → 契女（規則裡的字一律寫男生的「他」，畫面上再換）
    const P = (kid, t) => kid && kid.sex === 'f' ? String(t).replace(/他/g, '她').replace(/契子/g, '契女') : String(t);
    const endName = (kid, e) => kid && kid.sex === 'f' && e.nameF ? e.nameF : e.name;
    // ===== 經濟版本（2026-12-21 使用者：「收入對比養魚遊戲，養得好可以比養魚高，養得不好比養魚低甚至賠錢，希望拉高 M 型」）
    // 1：上線時的數字（收養 $4,000、孝親費 $200～$60,000）。2：所有花費、打工、事件的錢乘 10，孝親費拉成 M 型。
    // 魚缸真人一分鐘大約 $8,000～12,000、一場囝仔・養真人大約 5～7 分鐘 → 魚缸同樣時間約 $50,000～80,000。
    // 2 的目標淨賺：人生照舊賠 $4～9 萬、平凡是福只賺一點（比魚缸少）、台味翻身跟魚缸差不多或多一點、菁英是魚缸好幾倍、傳說更多。
    const BASE = { adopt: ADOPT, sick: SICK_FEE, acts: Object.fromEntries(Object.entries(ACTS).map(([k, a]) => [k, a.cost])), ev: EVENTS.map(e => ['a', 'b', 'c'].map(k => e[k] ? [e[k].cost || 0, e[k].earn || 0] : [0, 0])), tier: TIER.map(t => t.pay.slice()) };
    const ECON = {
        1: { k: 1, tier: BASE.tier },
        2: { k: 10, tier: [[5000, 25000], [40000, 70000], [120000, 170000], [330000, 420000], [600000, 800000]] },
    };
    let econ = 1;
    function setEcon(v) {
        const E = ECON[v] || ECON[1]; econ = ECON[v] ? v : 1;
        ADOPT = BASE.adopt * E.k; SICK_FEE = BASE.sick * E.k; API.ADOPT = ADOPT;
        Object.keys(ACTS).forEach(k => { ACTS[k].cost = BASE.acts[k] * E.k; });
        EVENTS.forEach((e, i) => ['a', 'b', 'c'].forEach((k, j) => { const [c, n] = BASE.ev[i][j]; if (c) e[k].cost = c * E.k; if (n) e[k].earn = n * E.k; }));
        TIER.forEach((t, i) => { t.pay = E.tier[i].slice(); });
        return econ;
    }
    const API = { LOSS_CAP, actOpen, TITLES, setEcon, get econ() { return econ; }, P, endName, ROUTES, STATS, STAT_NAME, ADOPT, AGE_FROM, AGE_TO, ACTS, NETCAFE, NETCAFE_SAY, PERSONA, TALENT, TALENT_AGE, FRIENDS, EVENTS, ENDS, RARE, TIER, has, newKid, grow, doAct, pickEvent, doEvent, graduate, meets };
    if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.GinnaRules = API;
})(typeof window !== 'undefined' ? window : globalThis);
