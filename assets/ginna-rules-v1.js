// ===== 凍結的第一版（2026-12-21）：正式版（沒有 ?preview）用這支，內容跟 2026-12-18 上線時一樣。新的內容都改在 assets/ginna-rules.js（試玩版用），使用者說「上線」時正式版才換過去，這支到時候刪掉。
// 囝仔・養（8+9 小孩養成）的規則：網頁和模擬共用（2026-12-18 開始做，企劃 docs/plans/guer/plan.md）。
// 使用者定的：孤兒院、一場玩完（6～17 歲，一年兩個行程）、菁英和階級複製兩種結局都有、上排行榜、一場花約 $1 萬、養得好會賺。
// 笑點：8+9 文化本身的梗（陣頭、宮廟、改車、講義氣），每個小孩都有隱藏天分。小孩都未成年：沒有戀愛、菸酒毒品、真的傷人的事件。
(function (root) {
    const STATS = ['study', 'body', 'craft', 'loyal', 'net', 'charm'];   // 學業、體力、手藝、義氣、人脈、魅力（另外有叛逆 rebel）
    const STAT_NAME = { study: '學業', body: '體力', craft: '手藝', loyal: '義氣', net: '人脈', charm: '魅力', rebel: '叛逆' };
    let ADOPT = 4000;              // 收養手續費（setEcon 會改）
    let SICK_FEE = 200;            // 生病看醫生
    const AGE_FROM = 6, AGE_TO = 17;   // 6 歲到 17 歲，一年兩個行程，18 歲畢業

    // 行程：cost 正的是花錢、負的是賺錢；fx 是加多少（會乘上 GAIN、個性、天分、±30% 隨機）；kind 給網頁分三排：花錢栽培、不用錢、會賺錢
    const ACTS = {
        cram:     { name: '補習班', kind: 'pay', cost: 350, fx: { study: 6, body: -1, rebel: 2 } },
        tutor:    { name: '家教', kind: 'pay', cost: 600, fx: { study: 9, rebel: 1 } },
        arts:     { name: '才藝班', kind: 'pay', cost: 300, fx: { charm: 3, craft: 2, net: 1, rebel: -1 } },
        team:     { name: '球隊', kind: 'pay', cost: 250, fx: { body: 6, loyal: 2, rebel: -2 } },
        boxing:   { name: '拳館', kind: 'pay', cost: 200, fx: { body: 5, loyal: 2, charm: 1, rebel: -1 } },
        computer: { name: '電腦班', kind: 'pay', cost: 250, fx: { craft: 4, study: 2, rebel: 1 } },
        lan:      { name: '網咖包台', kind: 'pay', cost: 60, fx: { craft: 5, net: 1, study: -1, rebel: 3 } },
        karaoke:  { name: '投幣卡拉OK', kind: 'pay', cost: 100, fx: { charm: 5, net: 1, rebel: 1 } },
        troupe:   { name: '陣頭', kind: 'earn', cost: -100, fx: { body: 4, loyal: 4, net: 1, charm: 1, study: -2, rebel: 2 } },
        scouts:   { name: '童軍團', kind: 'free', cost: 0, fx: { body: 2, loyal: 2, study: 1, rebel: -3 } },
        temple:   { name: '宮廟幫忙', kind: 'free', cost: 0, fx: { net: 4, loyal: 2, rebel: -3 } },
        free:     { name: '放生', kind: 'free', cost: 0, fx: { rebel: 3 } },   // 另外隨機一項 +4～+8
        garage:   { name: '改車行打雜', kind: 'earn', cost: -150, fx: { craft: 6, loyal: 1, study: -2, rebel: 2 } },
        market:   { name: '夜市擺攤', kind: 'earn', cost: -200, fx: { net: 4, craft: 1, charm: 1, study: -1 } },
        worksite: { name: '辦桌跑菜', kind: 'earn', cost: -250, fx: { body: 4, craft: 2, loyal: 1, study: -2, rebel: 1 } },
    };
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
    const GAIN = 0.5;              // 行程、事件加的都乘這個（模擬調出來的，見 docs/pages/ginna.md）

    // 事件（2026-12-18 加到四十個）：每年一個，三成機會再多一個。
    // min／max 幾歲；need 屬性要夠；req 要有這些記號、not 不能有；friend 只有這種死黨會遇到；w 機率權重（預設 1）
    // 選項：fx、cost、earn、set（留下記號，後面的事件、稀有結局會看）、friend（換死黨，'?' 隨機換一個）、luck（看運氣：{ p 機率, set, fx }）、say（選完說一句）
    const EVENTS = [
        // 日常
        { id: 'birthday', min: 6, max: 9, text: '孤兒院幫他過生日，大家湊錢買了一個小蛋糕。', a: { label: '許願當醫生', fx: { study: 2 }, set: ['wish_doc'] }, b: { label: '許願當老大', fx: { loyal: 2, rebel: 2 } } },
        { id: 'visit', min: 6, text: '老師來家訪。', a: { label: '院長泡茶招待', cost: 300, fx: { net: 2, rebel: -4 } }, b: { label: '假裝不在家', fx: { rebel: 3 } } },
        { id: 'flyer', min: 6, text: '補習班發傳單，送一堂體驗課。', a: { label: '去上', fx: { study: 4 } }, b: { label: '去打球', fx: { body: 3 } } },
        { id: 'library', min: 7, text: '院長整理出一整櫃舊書。', a: { label: '一本一本看', fx: { study: 4 } }, b: { label: '拿來墊桌腳', fx: { craft: 1, rebel: 1 } } },
        { id: 'typhoon', min: 7, text: '颱風天放假。', a: { label: '幫忙清廟口', fx: { loyal: 3, net: 2, rebel: -1 } }, b: { label: '在家打電動', fx: { rebel: 2, craft: 1 } } },
        { id: 'grandma', min: 8, text: '巷口的阿嬤要他幫忙搬菜。', a: { label: '幫阿嬤搬', fx: { body: 2, net: 2, loyal: 1 } }, b: { label: '裝沒聽到', fx: { rebel: 1 } } },
        { id: 'auntie', min: 8, text: '夜市阿姨要他幫忙顧攤一晚。', a: { label: '顧', earn: 300, fx: { net: 4, charm: 1 } }, b: { label: '不要', fx: { rebel: 1 } } },
        { id: 'talent', min: 8, text: '學校才藝表演缺一個節目。', a: { label: '上台唱一首', fx: { charm: 5, rebel: -1 }, set: ['stage'] }, b: { label: '在台下拍手', fx: { study: 1 } } },
        { id: 'leader', min: 9, text: '被選為班長。', a: { label: '好好當', fx: { net: 3, study: 2, rebel: -2 } }, b: { label: '推給別人', fx: { rebel: 1 } } },
        { id: 'taunt', min: 9, text: '隔壁班的在校門口嗆聲。', a: { label: '回嗆', fx: { loyal: 4, rebel: 4, charm: 1 } }, b: { label: '找老師', fx: { study: 1, loyal: -3, rebel: -2 } } },
        { id: 'fair', min: 9, text: '學校科展要交作品。', a: { label: '做改裝機車模型', fx: { craft: 5, study: 3 } }, b: { label: '抄別人的', fx: { rebel: 2 } } },
        { id: 'flu', min: 6, w: 0.7, text: '流感，躺了一個禮拜。', a: { label: '帶去看醫生', cost: 300, fx: { rebel: -1 } }, b: { label: '喝阿嬤的青草茶', luck: { p: 0.5, fx: { body: 2 }, say: '隔天就好了。院長說是青草茶有效，雅鴨老師說是剛好要好了。' }, fx: { body: -3 } } },
        { id: 'transfer', min: 10, text: '班上轉來一個新同學，很想跟他當朋友。', a: { label: '跟新同學混', friend: '?', fx: { net: 1 } }, b: { label: '還是跟原本的死黨', fx: { loyal: 2 } } },
        { id: 'volunteer', min: 10, text: '颱風過後，鄰里要找人去清淤泥。', a: { label: '扛鏟子去', fx: { loyal: 4, body: 2, rebel: -3 } }, b: { label: '在家', fx: { rebel: 1 } } },
        { id: 'scout', min: 10, need: { body: 35 }, text: '球探在操場看到他。', a: { label: '去試訓', cost: 500, fx: { body: 7, loyal: 1 }, set: ['scouted'] }, b: { label: '算了', fx: {} } },
        { id: 'math', min: 10, need: { study: 40 }, text: '老師推薦他去考數學競賽。', a: { label: '參加', cost: 200, fx: { study: 6 } }, b: { label: '不參加', fx: {} } },
        { id: 'palanquin', min: 10, text: '廟會遶境缺人舉旗，廟公來孤兒院找人。', a: { label: '去舉', fx: { body: 4, loyal: 3, study: -2 } }, b: { label: '在家讀書', fx: { study: 3, rebel: 2 } } },
        { id: 'exam', min: 11, text: '段考前一天，陣頭缺一個人跳八家將。', a: { label: '去跳', fx: { loyal: 5, body: 2, study: -4 } }, b: { label: '說要讀書', fx: { study: 4, loyal: -4 } } },
        { id: 'ev_santaizi', min: 11, text: '廟會要找人跳電音三太子。', a: { label: '套上去跳', fx: { charm: 3, body: 3, loyal: 1 } }, b: { label: '在旁邊看', fx: { net: 1 } } },
        { id: 'phone', min: 12, text: '院長買了一支二手手機給他。', a: { label: '拿來拍影片', fx: { charm: 4, net: 2 } }, b: { label: '拿來打遊戲', fx: { craft: 2, rebel: 2 } } },
        { id: 'ev_esports', min: 12, text: '網咖辦電競比賽。', a: { label: '報名', fx: { craft: 3, rebel: 3, net: 2 }, set: ['esport'] }, b: { label: '不去', fx: { study: 2 } } },
        { id: 'uncle', min: 12, text: '巷口阿伯的修車廠暑假缺人。', a: { label: '去幫忙', earn: 500, fx: { craft: 5 } }, b: { label: '去上暑期輔導', cost: 400, fx: { study: 5 } } },
        { id: 'marathon', min: 12, need: { body: 40 }, text: '城市路跑，報名費 300。', a: { label: '跑', cost: 300, fx: { body: 5, charm: 1 } }, b: { label: '在終點等', fx: {} } },
        { id: 'debate', min: 13, need: { net: 40 }, text: '學校辯論比賽缺一個辯士。', a: { label: '上台', fx: { net: 4, study: 3, charm: 2 } }, b: { label: '當計時', fx: { study: 1 } } },
        { id: 'towed', min: 13, text: '兄弟他爸的機車被拖吊，兄弟不敢講，要他陪去領。', a: { label: '挺兄弟', fx: { loyal: 6, rebel: 3 } }, b: { label: '叫他自己去', fx: { study: 2, loyal: -3 } } },
        { id: 'uniform', min: 13, text: '被抓到偷改制服。', a: { label: '照樣穿去拍畢業照', fx: { rebel: 4, net: 2, charm: 2 } }, b: { label: '改回來', fx: { rebel: -2 } } },
        { id: 'police', min: 14, text: '派出所辦少年警察體驗營。', a: { label: '報名', fx: { body: 3, loyal: 2, rebel: -4 }, set: ['duty'] }, b: { label: '不去', fx: { rebel: 1 } } },
        { id: 'senior', min: 14, w: 0.5, text: '畢業的學長回孤兒院，說要請他吃夜市牛排。', a: { label: '去吃', fx: { net: 2, loyal: 2, charm: 1 }, say: '牛排加了兩次麵。學長說，他以前也是這樣被請的。' }, b: { label: '不去', fx: { rebel: 3, study: 2 } } },
        { id: 'contest', min: 15, need: { craft: 48 }, text: '老師說他可以去考機車修護丙級證照。', a: { label: '考', cost: 400, fx: { craft: 6, study: 2 } }, b: { label: '不考', fx: {} } },
        { id: 'military', min: 16, text: '軍校來學校招生。', a: { label: '去聽說明會', fx: { body: 2, loyal: 2, rebel: -3 }, set: ['duty'] }, b: { label: '在台下睡覺', fx: { rebel: 1 } } },
        // 一連串的：機車
        { id: 'ev_scooter', min: 13, text: '回收場撿到一台不會動的機車。', a: { label: '拆來研究', fx: { craft: 6, rebel: 2 }, set: ['bike'] }, b: { label: '還給回收場阿伯', fx: { net: 3, rebel: -3 } } },
        { id: 'bike2', min: 14, req: ['bike'], w: 3, text: '那台機車被他修好了。', a: { label: '牽去給改車行老闆看', fx: { craft: 5, net: 2 }, set: ['bikeshop'] }, b: { label: '偷騎去巷口繞一圈', fx: { charm: 1, rebel: 4 }, set: ['joyride'] } },
        { id: 'bike3', min: 15, req: ['bikeshop'], w: 3, text: '改車行老闆幫他報名改裝車大賽。', a: { label: '參加', fx: { craft: 6, net: 3 }, luck: { p: 0.5, fx: { craft: 6, net: 3 }, set: ['racer'], say: '拿了冠軍，賽車隊的人來要聯絡方式。' } }, b: { label: '算了', fx: {} } },
        { id: 'ticket', min: 14, req: ['joyride'], w: 3, text: '沒駕照騎車被警察攔下來，罰單寄到孤兒院。', a: { label: '院長去繳', cost: 900, fx: { rebel: -3 } }, b: { label: '去夜市洗碗還院長', earn: 0, fx: { body: 3, craft: 1, rebel: -1 } } },
        // 一連串的：廟
        { id: 'godson', min: 8, text: '廟公說他八字輕，要給媽祖當契子。', a: { label: '好啊', fx: { net: 5, loyal: 2 }, set: ['godson'] }, b: { label: '不要', fx: {} } },
        { id: 'jiaobei', min: 12, req: ['godson'], w: 3, text: '廟公說要擲杯問媽祖，他是不是有緣人。', a: { label: '擲', luck: { p: 0.35, set: ['chosen'], fx: { net: 4, loyal: 3 }, say: '連三個聖杯。整間廟的人都安靜了。' }, fx: { net: 1 } }, b: { label: '不敢擲', fx: { study: 1 } } },
        // 一連串的：星探
        { id: 'starscout', min: 14, req: ['stage'], need: { charm: 40 }, w: 3, text: '星探在夜市聽到他唱歌。', a: { label: '簽約', fx: { charm: 3, net: 1 }, luck: { p: 0.5, fx: { charm: 6, net: 2 }, set: ['signed'], say: '經紀公司說他是今年最有潛力的新人。' } }, b: { label: '不簽', fx: { study: 1 } } },
        // 死黨才會遇到的
        { id: 'nerd_lib', min: 8, friend: 'nerd', w: 2, text: '學霸同學約他去圖書館。', a: { label: '去', fx: { study: 5 } }, b: { label: '去打球', fx: { body: 3 }, friend: 'jock' } },
        { id: 'bro_call', min: 13, friend: 'bro', w: 2, text: '兄弟說隔壁庄的要來找麻煩。', a: { label: '一起去', fx: { loyal: 5, rebel: 4 }, say: '結果對方是來問要不要一起出陣頭的。' }, b: { label: '叫他報警', fx: { loyal: -3, rebel: -2 } } },
        { id: 'mech_shop', min: 10, friend: 'mech', w: 2, text: '改車阿弟家裡的店缺人。', a: { label: '去幫忙', earn: 300, fx: { craft: 5 } }, b: { label: '不要', fx: {} } },
        { id: 'gamer_lan', min: 12, friend: 'gamer', w: 2, text: '電動咖約他週末在家連線，打到院長來關燈。', a: { label: '去', fx: { craft: 4, rebel: 4, study: -2 }, set: ['esport'] }, b: { label: '睡覺', fx: { study: 1 } } },
        { id: 'smooth_sell', min: 9, friend: 'smooth', w: 2, text: '嘴砲王拉他去夜市叫賣。', a: { label: '去', earn: 300, fx: { net: 4, charm: 3 } }, b: { label: '不去', fx: {} } },
        { id: 'jock_try', min: 10, friend: 'jock', w: 2, text: '體育班的叫他一起去練田徑。', a: { label: '去練', fx: { body: 5, loyal: 1 } }, b: { label: '不去', fx: { study: 1 } } },
    ];
    // 叛逆太高被偷換成網咖時說的話（網頁照原本選的行程換字）
    const NETCAFE_SAY = (name, act) => act === 'lan' ? `${name}包台包到忘記回家，院長去網咖把他拎回來。` : `說要去${ACTS[act].name}，結果在網咖被院長抓到。`;

    // pay：孝親費（使用者 2026-12-18 選「養得好會賺」）
    // 結局：tier 3 菁英、2 台味翻身、1 平凡是福、0 人生照舊。need 全部要到（負的是上限）；route 是哪條路線
    const ROUTES = { study: '讀書', sport: '運動', craft: '職人', biz: '生意', temple: '宮廟', troupe: '陣頭', stage: '演藝', game: '電競', duty: '公職' };
    const ENDS = [
        // 菁英
        { id: 'doctor', tier: 3, route: 'study', name: '醫生', need: { study: 90, rebel: -45 }, line: '在大醫院當主治，掛號要排兩個月。升主治那天，廟口的兄弟送了兩排花籃。' },
        { id: 'prof', tier: 3, route: 'study', name: '大學教授', need: { study: 95 }, line: '研究室門口掛著一面八家將的令旗。' },
        { id: 'lawyer', tier: 3, route: 'study', name: '律師', need: { study: 78, net: 50 }, line: '開庭前會先去廟裡拜一下。' },
        { id: 'tsmc', tier: 3, route: 'game', name: '竹科工程師', need: { study: 76, craft: 50 }, line: '在竹科畫晶片，下班還是去廟口練八家將。' },
        { id: 'pilot', tier: 3, route: 'duty', name: '機師', need: { study: 70, body: 60, rebel: -40 }, line: '機長廣播最後一句：「各位兄弟姊妹，我們平安落地了。」' },
        { id: 'athlete', tier: 3, route: 'sport', name: '國手', need: { body: 92 }, line: '拿了亞運金牌，頒獎台上喊「兄弟們我做到了」。' },
        { id: 'ceo', tier: 3, route: 'biz', name: '上市公司老闆', need: { net: 78, study: 55 }, line: '尾牙請了三團陣頭，股東會變廟會。' },
        { id: 'architect', tier: 3, route: 'craft', name: '建築師', need: { study: 66, craft: 66 }, line: '設計的大樓，頂樓留了一個小廟的位子。' },
        { id: 'chairman', tier: 3, route: 'temple', name: '廟方主委', need: { net: 82, loyal: 72, rebel: -40 }, line: '廟裡大小事都要他點頭，遶境那幾天手機沒停過。' },
        { id: 'singer', tier: 3, route: 'stage', name: '金曲歌王', nameF: '金曲歌后', need: { charm: 88, craft: 45 }, line: '得獎感言最後一句：「孤兒院的大家，我愛你們。」' },
        { id: 'racer', tier: 3, route: 'craft', name: '職業賽車手', need: { craft: 62, body: 50 }, req: ['racer'], line: '從回收場那台機車開始，一路開到賽道上。' },
        // 台味翻身
        { id: 'heritage', tier: 2, route: 'troupe', name: '國家文化資產傳承人', need: { loyal: 64, body: 52, study: 16 }, line: '八家將跳成人間國寶，帶著令旗去國外巡演。' },
        { id: 'festival', tier: 2, route: 'troupe', name: '國際藝術節表演者', need: { body: 58, charm: 48, loyal: 42 }, line: '陣頭跳上國外的藝術節，謝幕的時候外國人站起來鼓掌。' },
        { id: 'f1', tier: 2, route: 'craft', name: 'F1 技師', need: { craft: 78, study: 38 }, line: '從改車行一路改到 F1 維修站，換胎 2.1 秒。' },
        { id: 'sales', tier: 2, route: 'biz', name: '王牌業務', need: { net: 76, loyal: 35 }, line: '嗆聲練出來的口才，一個月賣掉四十台車。' },
        { id: 'brand', tier: 2, route: 'biz', name: '連鎖品牌老闆', need: { net: 58, craft: 55 }, line: '夜市的攤子開成全台八十家分店。' },
        { id: 'squire', tier: 2, route: 'temple', name: '地方仕紳', need: { net: 58, loyal: 50 }, line: '婚喪喜慶都請他坐主桌。' },
        { id: 'union', tier: 2, route: 'temple', name: '工會理事長', need: { loyal: 76, net: 46 }, line: '講義氣講到全廠的人都挺他。' },
        { id: 'baseball', tier: 2, route: 'sport', name: '職棒選手', need: { body: 78, loyal: 40 }, line: '上場曲是陣頭的鑼鼓聲，整座球場跟著喊。' },
        { id: 'variety', tier: 2, route: 'stage', name: '綜藝咖', need: { charm: 72, net: 45 }, line: '什麼節目都上過，台語最標準。' },
        { id: 'champion', tier: 2, route: 'game', name: '電競世界冠軍', need: { craft: 66, study: 22 }, line: '網咖練出來的，捧著獎盃回網咖請大家上機。' },
        { id: 'detective', tier: 2, route: 'duty', name: '刑警隊長', need: { body: 62, loyal: 62, study: 40, rebel: -40 }, line: '小時候常被院長抓去罰站，現在換他抓人。路上的兄弟都叫他學長。' },
        // 平凡是福
        { id: 'teacher', tier: 1, route: 'study', name: '補習班名師', need: { study: 60 }, line: '上課第一句：「這題不會的，放學給我留下來。」' },
        { id: 'esports', tier: 1, route: 'game', name: '電競選手', need: { craft: 50, rebel: 50 }, line: '打職業以後，終於不用再騙院長說在補習。' },
        { id: 'influencer', tier: 1, route: 'stage', name: '網紅', need: { charm: 48, net: 30 }, line: '拍「廟口少年的一天」系列，二十萬訂閱。' },
        { id: 'santaizi', tier: 1, route: 'troupe', name: '電音三太子', need: { body: 45, charm: 40 }, line: '哪裡有開幕就去哪裡跳，行程比明星還滿。' },
        { id: 'fortune', tier: 1, route: 'temple', name: '命理老師', need: { net: 45, study: 35 }, line: '在廟口擺攤看手相，生意比隔壁好。' },
        { id: 'steak', tier: 1, route: 'biz', name: '夜市牛排老闆', need: { craft: 40, net: 36 }, line: '鐵板麵加蛋不用錢。' },
        { id: 'drinks', tier: 1, route: 'biz', name: '手搖飲店長', need: { net: 38, body: 30 }, line: '全糖去冰，一天搖三百杯。' },
        { id: 'scooter', tier: 1, route: 'craft', name: '機車行老闆', need: { craft: 55 }, line: '附近的機車都是他顧的，誰的排氣管他聽一聲就知道。' },
        { id: 'claw', tier: 1, route: 'craft', name: '娃娃機台主', need: { craft: 44 }, line: '台子調得很有良心，大家都說他人很好。' },
        { id: 'coach', tier: 1, route: 'sport', name: '健身教練', need: { body: 62, charm: 30 }, line: '教課很兇，下課請大家喝蛋白飲。' },
        { id: 'courier', tier: 1, route: 'sport', name: '外送員', need: { body: 50 }, line: '外送接單王，全城的巷子他都熟，從來沒送錯過。' },
        { id: 'firefighter', tier: 1, route: 'duty', name: '消防員', need: { body: 58, loyal: 45, rebel: -50 }, line: '救火很拚，休假還是去廟口幫忙。' },
        // 人生照舊（玩家提案叫「階級複製」；什麼都沒到就看哪一項最高）
        { id: 'troupe', tier: 0, route: 'troupe', name: '陣頭全職', top: 'loyal', line: '每個週末都在廟口，平日在等週末。' },
        { id: 'apprentice', tier: 0, route: 'craft', name: '改車行學徒', top: 'craft', line: '排氣管越改越大聲。' },
        { id: 'betel', tier: 0, route: 'biz', name: '檳榔攤接班', top: 'net', line: '接了巷口阿伯的檳榔攤，招牌燈換成跑馬燈。' },
        { id: 'retake', tier: 0, route: 'study', name: '重考生', top: 'study', line: '第五年重考，補習班把他當股東。' },
        { id: 'collector', tier: 0, route: 'sport', name: '討債公司', top: 'body', line: '去收錢都被請喝茶，一毛也沒收到。' },
        { id: 'streamer', tier: 0, route: 'stage', name: '直播主', top: 'charm', line: '每天開台，三個觀眾，兩個是院長和老師。' },
        { id: 'runaway', tier: 0, route: 'duty', name: '跑路中', rebel: 82, line: '人在國外，偶爾寄一張明信片回孤兒院。' },
        { id: 'janitor', tier: 0, route: 'temple', name: '回孤兒院當工友', line: '說是捨不得走，其實是捨不得院長的滷肉飯。院長很高興。' },
    ];
    // 稀有結局（要走過特定事件、運氣也要好）
    const RARE = [
        { id: 'mazu', tier: 4, route: 'temple', name: '連三聖杯的爐主', need: { net: 55, loyal: 55 }, req: ['chosen'], line: '連三個聖杯那天起，全庄都知道他是誰了。' },
        { id: 'idol', tier: 4, route: 'stage', name: '偶像團體 C 位', need: { charm: 78 }, req: ['signed'], line: '演唱會最後一首，唱的是孤兒院的院歌。' },
        { id: 'inventor', tier: 4, route: 'craft', name: '發明家', need: { craft: 80, study: 45 }, req: ['bikeshop'], line: '改裝的油電機車拿了國際發明展金牌。' },
        { id: 'jackpot', tier: 4, route: 'biz', name: '刮中頭獎', line: '十八歲生日，院長帶他去二十七樓彩券行刮了一張，刮中頭獎。伊藤開晴拍拍他：「運氣用完了，以後要靠自己。」' },
    ];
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
            const ok = ENDS.filter(e => e.tier === tier && e.need && meets(kid, e.need) && has(kid, e.req));
            if (!ok.length) continue;
            const w = ok.map(e => 1 + Object.entries(e.need).reduce((a, [k, v]) => a + (v < 0 ? (-v - s[k]) : (s[k] - v)), 0) / 10);
            let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
            while (i < ok.length - 1 && r > w[i]) r -= w[i++];
            return finish(kid, ok[i], rnd);
        }
        if (s.rebel >= 82) return finish(kid, ENDS.find(e => e.id === 'runaway'), rnd);
        const top = STATS.slice().sort((a, b) => s[b] - s[a])[0];
        const e = s[top] < 25 ? ENDS.find(x => x.id === 'janitor') : ENDS.find(x => x.top === top);
        return finish(kid, e, rnd);
    }
    function finish(kid, end, rnd) {
        const [a, b] = TIER[end.tier].pay;
        const pay = Math.round((a + rnd() * (b - a)) / 100) * 100;
        return { end, tier: end.tier, pay, net: pay + kid.earned - kid.spent };
    }

    // 女生的文字：他 → 她、契子 → 契女（規則裡的字一律寫男生的「他」，畫面上再換）
    const P = (kid, t) => kid && kid.sex === 'f' ? String(t).replace(/他/g, '她').replace(/契子/g, '契女') : String(t);
    const endName = (kid, e) => kid && kid.sex === 'f' && e.nameF ? e.nameF : e.name;
    // ===== 經濟版本（2026-12-21 使用者：「收入對比養魚遊戲，養得好可以比養魚高，養得不好比養魚低甚至賠錢，希望拉高 M 型」）
    // 1：上線時的數字（收養 $4,000、孝親費 $200～$60,000）。2：所有花費、打工、事件的錢乘 10，孝親費拉成 M 型。
    // 魚缸真人一分鐘大約 $8,000～12,000、一場囝仔・養真人大約 5～7 分鐘 → 魚缸同樣時間約 $50,000～80,000。
    // 2 的目標淨賺：人生照舊賠 $4～9 萬、平凡是福只賺一點（比魚缸少）、台味翻身跟魚缸差不多或多一點、菁英是魚缸好幾倍、傳說更多。
    const BASE = { adopt: ADOPT, sick: SICK_FEE, acts: Object.fromEntries(Object.entries(ACTS).map(([k, a]) => [k, a.cost])), ev: EVENTS.map(e => [e.a.cost || 0, e.a.earn || 0, e.b.cost || 0, e.b.earn || 0]), tier: TIER.map(t => t.pay.slice()) };
    const ECON = {
        1: { k: 1, tier: BASE.tier },
        2: { k: 10, tier: [[5000, 25000], [40000, 70000], [120000, 170000], [330000, 420000], [600000, 800000]] },
    };
    let econ = 1;
    function setEcon(v) {
        const E = ECON[v] || ECON[1]; econ = ECON[v] ? v : 1;
        ADOPT = BASE.adopt * E.k; SICK_FEE = BASE.sick * E.k; API.ADOPT = ADOPT;
        Object.keys(ACTS).forEach(k => { ACTS[k].cost = BASE.acts[k] * E.k; });
        EVENTS.forEach((e, i) => { const b = BASE.ev[i]; if (b[0]) e.a.cost = b[0] * E.k; if (b[1]) e.a.earn = b[1] * E.k; if (b[2]) e.b.cost = b[2] * E.k; if (b[3]) e.b.earn = b[3] * E.k; });
        TIER.forEach((t, i) => { t.pay = E.tier[i].slice(); });
        return econ;
    }
    const API = { setEcon, get econ() { return econ; }, P, endName, ROUTES, STATS, STAT_NAME, ADOPT, AGE_FROM, AGE_TO, ACTS, NETCAFE, NETCAFE_SAY, PERSONA, TALENT, TALENT_AGE, FRIENDS, EVENTS, ENDS, RARE, TIER, has, newKid, grow, doAct, pickEvent, doEvent, graduate, meets };
    if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.GinnaRules = API;
})(typeof window !== 'undefined' ? window : globalThis);
