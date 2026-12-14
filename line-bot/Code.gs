// 丼步喱・絆 LINE bot（獨立的 Apps Script 專案，不是網站後端那個）
// 這份是備份與版本紀錄：貼到 bot 專案的編輯器，再「部署 → 管理部署作業 → 編輯 → 新版本」才會生效。
//
// 兩條規則讓它不用擔心資安（Apps Script 讀不到 X-Line-Signature，沒辦法驗證請求真的來自 LINE）：
// 1. 只讀：房況問網站後端的公開 API（跟首頁月曆同一份，只有日期和狀態），不開訂房 Sheet，也沒有任何寫入的呼叫。
//    之後加功能也要守住：要寫入的事（訂房、改狀態）一律回網站連結，不在 bot 裡做。
// 2. 只回覆：只用 Reply API 回應別人傳來的訊息，不主動推播。偽造的請求拿不到 LINE 發的回覆權杖，回不了任何人；
//    Reply 也不算進免費方案每月 200 則的推播額度。
// 不回任何個資：名字、電話、Email 都不碰。
//
// 指令碼屬性（專案設定 → 指令碼屬性）：
//   LINE_CHANNEL_ACCESS_TOKEN  LINE Developers 的 Channel access token（long-lived）
//   WEBHOOK_KEY                自己取的一串暗號，webhook 網址後面加 ?key=暗號，對不上的請求直接丟掉

var SITE_URL = 'https://tingyu333.github.io/dongbuli4fun/';
var API_URL = 'https://dongbuli-api.tingyu-wu-global.workers.dev/'; // 網站後端，跟網站的 assets/api.js 同一個
var SPLIT_URL = 'https://liff.line.me/2012419790-HYQOWzgM'; // 老闆做的分帳 LIFF
// 網站的會員中心（小遊戲入口），走網站的 LIFF：在 LINE 裡點開會自動用 LINE 登入，錢包跟著帳號
var GAMES_URL = 'https://liff.line.me/2012419790-otENqBBj/member.html';
var DAYS_AHEAD = 30;

// 關鍵字：只認訊息開頭。群組裡被 @ 時，會先把 @bot 那段拿掉再判斷（「@丼步喱 空房」也算）
var COMMANDS = [
  { words: ['空房', '房況'], run: replyAvailability },
  { words: ['擲杯', '擲筊', '跋杯'], run: replyJiaobei },
  { words: ['抽籤', '御神籤'], run: replyOmikuji },
  { words: ['天氣', '氣象'], run: replyWeather },
  { words: ['訂房'], run: replyBooking },
  { words: ['說明', '指令'], run: replyHelp },
  { words: ['分帳', '拆帳', '算帳', '記帳', '誰欠誰', 'AA'], run: replySplit },
  { words: ['空氣', '紫外線', 'UV', 'uv'], run: replyAir },
  { words: ['月亮', '月相', '農曆'], run: replyMoon },
  { words: ['節氣'], run: replySolarTerm },
  { words: ['日出', '日落', '夕陽'], run: replySun },
  { words: ['放假', '連假', '假日'], run: replyHoliday },
  { words: ['油價', '汽油', '柴油'], run: replyOil },
  { words: ['股價', '股票', '股'], run: replyStock },
  { words: ['吃什麼', '要吃什麼', '吃啥'], run: replyEat },
  { words: ['喝什麼', '要喝什麼', '喝啥', '喝甚麼', '飲料'], run: replyDrink },
  { words: ['匯率'], run: replyFx },
  { words: ['排球', 'TPVL', 'tpvl'], run: replyVolley }, // 長的放前面，「股票 2330」才不會被切成「票 2330」
  // 狗、貓只認整句（「狗屎運」「貓咪好可愛」不會在群組裡突然冒出一張圖）
  { words: ['狗', '汪', '狗狗', '汪汪'], exact: true, run: replyDog },
  { words: ['貓', '喵', '貓貓', '貓咪', '喵喵'], exact: true, run: replyCat },
  { words: ['隱藏指令', '彩蛋'], run: replySecrets }
];

// --- 收訊息 ---

function doPost(e) {
  var key = prop('WEBHOOK_KEY');
  if (!key || (e.parameter || {}).key !== key) return ok(); // 暗號不對，當作沒收到

  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return ok();
  }

  (body.events || []).forEach(function (ev) {
    if (!ev.replyToken) return;
    try {
      var text = null;
      if (ev.type === 'follow' || ev.type === 'join') text = welcomeText(ev.type);
      if (ev.type === 'message' && ev.message) text = handleMessage(ev.message, ev.source || {});
      if (text) reply(ev.replyToken, text);
    } catch (err) {
      console.error('處理訊息失敗', err);
    }
  });
  return ok();
}

// 用 GET 打開 webhook 網址時給個回應，確認部署成功
function doGet() {
  return ContentService.createTextOutput('丼步喱・絆 LINE bot 醒著。');
}

// 一對一：不是指令就回一句廢話。群組：只有被 @ 才回廢話，平常聊天不插話
function handleMessage(message, source) {
  var oneOnOne = source.type === 'user';
  if (message.type === 'sticker') return oneOnOne ? nonsense(source, STICKER_LINES) : null;
  if (message.type !== 'text') return null;

  var mentioned = false;
  var text = String(message.text || '');
  var mentionees = (message.mention && message.mention.mentionees) || [];
  // 從後面往前切，前面的位置才不會跑掉
  mentionees.slice().sort(function (a, b) { return b.index - a.index; }).forEach(function (m) {
    if (!m.isSelf) return;
    mentioned = true;
    text = text.slice(0, m.index) + text.slice(m.index + m.length);
  });
  text = text.trim();

  for (var i = 0; i < COMMANDS.length; i++) {
    for (var j = 0; j < COMMANDS[i].words.length; j++) {
      var word = COMMANDS[i].words[j];
      var hit = COMMANDS[i].exact ? text.replace(/[!！~～。.?？]+$/, '') === word : text.indexOf(word) === 0;
      if (hit) return COMMANDS[i].run(text.slice(word.length).trim(), source);
    }
  }
  return oneOnOne || mentioned ? nonsense(source, NONSENSE_LINES) : null;
}

// --- 廢話（聽君一席話，如聽一席話） ---

var NONSENSE_LINES = [
  '聽君一席話，如聽一席話。',
  '你說的很有道理，因為你說了。',
  '這件事，你不說我也不知道。',
  '如果你不知道，那你就是不知道。',
  '二十七樓的風景很好，因為它在二十七樓。',
  '二十七樓比二十六樓高一樓。',
  '電梯往上的時候，就是在上樓。',
  '吃丼飯的時候，就是在吃丼飯。',
  '人生就像一碗丼飯，吃完就沒了。',
  '一個人住叫獨居，兩個人住叫兩個人住。',
  '明天的事明天再說，因為今天還是今天。',
  '退房的那一天，就是退房日。',
  '每一個晚上，都是晚上。',
  '十二點一過，就是半夜了。',
  '一天有二十四小時，晚上也算在裡面。',
  '想睡就去睡，睡著了就睡著了。',
  '早起的人，起得比較早。',
  '喝醉的人，通常都喝了酒。',
  '只要不下雨，就不會下雨。',
  '你的問題很好，好在它是一個問題。',
  '這個問題問得好，問完了。',
  '我聽懂了，你在說話。',
  '你傳的這句話我收到了，它是一句話。',
  '我想了很久，終於想完了。',
  '等一下，就是等一下。',
  '有空的時候，就是有空。',
  '時間會證明一切，因為時間一直在過。',
  '房間很安靜，因為沒有聲音。',
  '門關著的時候，是關著的。',
  '冰箱是空的，因為裡面沒有東西。',
  '錢包裡的錢，花掉就沒有了。',
  '老闆說房價八千八，因為它是八千八。',
  '老闆今天不在，因為他不在這裡。',
  '前夫的指紋，只有前夫有。',
  '羈絆之所以是羈絆，是因為它是羈絆。',
  '認真的人，都很認真。',
  '你說的我都同意，除了我不同意的那些。',
  '每次我閉上眼睛，就什麼都看不到了。',
  '走著走著，就走了。',
  '沒有人住的房間，就是空房。',
  '神明說，你可以擲個杯，因為你可以擲個杯。',
  '這句話很重要，所以我說了一次。',
  '凡事都有第一次，第二次是在第一次之後。',
  '你現在在看這句話，因為你在看這句話。'
];

var STICKER_LINES = [
  '這張貼圖，我看到了，它是一張貼圖。',
  '你傳了一張貼圖，所以我收到了一張貼圖。',
  '貼圖很可愛，因為它長得很可愛。',
  '收到。這是一張你傳來的貼圖。'
];

// 同一個聊天室不連續回同一句
function nonsense(source, lines) {
  var cache = CacheService.getScriptCache();
  var key = 'last:' + (source.groupId || source.roomId || source.userId || 'anon');
  var last = Number(cache.get(key));
  var i;
  do { i = Math.floor(Math.random() * lines.length); } while (lines.length > 1 && i === last);
  cache.put(key, String(i), 6 * 60 * 60);
  return lines[i];
}

// --- 空房 ---

// 空房回一張月曆卡片（Flex Message）；通知和聊天列表顯示的預覽文字是文字版房況
function replyAvailability() {
  var today = todayStr();
  var weekday = new Date(today + 'T00:00:00Z').getUTCDay();
  var gridStart = addDays(today, -weekday);                      // 這週日
  var weeks = Math.ceil((weekday + DAYS_AHEAD) / 7);             // 5～6 週，蓋得到接下來 30 天
  var gridEnd = addDays(gridStart, weeks * 7);
  var booked = bookedNights(today, gridEnd);
  if (!booked) return '房況讀不到，等一下再問一次。急的話看網站的月曆：\n' + SITE_URL;
  return {
    type: 'flex',
    altText: availabilityText(today, booked).slice(0, 400),
    contents: calendarBubble(today, gridStart, weeks, booked)
  };
}

// 從 from 到 to（不含）哪幾晚有人：入住日到退房前一晚算有人，跟網站一樣。讀不到回 null
function bookedNights(from, to) {
  var ranges = readBookedRanges(), booked = {};
  if (!ranges) return null;
  ranges.forEach(function (r) {
    for (var night = r.check_in; night < r.check_out; night = addDays(night, 1)) {
      if (night >= from && night < to) booked[night] = true;
    }
  });
  return booked;
}

// 文字版（卡片的預覽文字，也是看不到卡片的舊版 LINE 會顯示的內容）
function availabilityText(today, booked) {
  var end = addDays(today, DAYS_AHEAD);
  var stretches = [];
  for (var d = today; d < end; d = addDays(d, 1)) {
    if (!booked[d]) continue;
    var last = stretches[stretches.length - 1];
    if (last && addDays(last.to, 1) === d) last.to = d;
    else stretches.push({ from: d, to: d });
  }

  var lines = ['二十七樓・房況', '今晚：' + (booked[today] ? '有人了' : '空著')];
  if (!stretches.length) {
    lines.push('接下來 ' + DAYS_AHEAD + ' 天每一晚都空著，揪團吧。');
  } else {
    lines.push('有人的晚上：');
    stretches.forEach(function (s) {
      var n = nightsBetween(s.from, s.to) + 1;
      lines.push('・' + shortDay(s.from) + (n > 1 ? '～' + shortDay(s.to) + '（' + n + ' 晚）' : ''));
    });
  }
  return lines.join('\n');
}

// --- 月曆卡片（顏色跟網站白天一樣：米白紙、枯茶、墨色。Flex 不會跟著晝夜切換） ---

var COLOR = { bg: '#fcfaf8', ink: '#2c2c2c', text: '#4a4a4a', accent: '#8e8070', sub: '#dcdcdc', faded: '#c9c3ba', white: '#ffffff', shu: '#b33a2f' };

function calendarBubble(today, gridStart, weeks, booked) {
  var tonight = booked[today];
  var rows = [];
  for (var w = 0; w < weeks; w++) {
    var cells = [];
    for (var i = 0; i < 7; i++) cells.push(dayCell(addDays(gridStart, w * 7 + i), today, booked));
    rows.push({ type: 'box', layout: 'horizontal', spacing: 'xs', contents: cells });
  }

  var headerCells = '日一二三四五六'.split('').map(function (c) {
    return { type: 'text', text: c, size: 'xxs', color: COLOR.accent, align: 'center', flex: 1 };
  });

  return {
    type: 'bubble',
    styles: { body: { backgroundColor: COLOR.bg }, footer: { backgroundColor: COLOR.bg } },
    body: {
      type: 'box',
      layout: 'vertical',
      paddingAll: '20px',
      contents: [
        { type: 'text', text: 'ROOM STATUS', size: 'xxs', color: COLOR.accent },
        { type: 'text', text: '二十七樓・房況', size: 'lg', color: COLOR.ink, margin: 'sm' },
        {
          type: 'box', layout: 'horizontal', margin: 'md', contents: [
            { type: 'text', text: '今晚', size: 'sm', color: COLOR.accent, flex: 0 },
            { type: 'text', text: tonight ? '有人了' : '空著，來吧', size: 'sm', color: COLOR.ink, margin: 'md' }
          ]
        },
        { type: 'separator', margin: 'lg', color: COLOR.sub },
        { type: 'box', layout: 'horizontal', margin: 'lg', contents: headerCells },
        { type: 'box', layout: 'vertical', margin: 'sm', spacing: 'xs', contents: rows },
        {
          // 圖例：整列垂直置中（不要用 offsetTop 推圓點，會超出邊界被 LINE 裁掉）
          type: 'box', layout: 'horizontal', margin: 'lg', spacing: 'sm', alignItems: 'center', contents: [
            { type: 'box', layout: 'vertical', width: '12px', height: '12px', cornerRadius: '6px', backgroundColor: COLOR.accent, contents: [] },
            { type: 'text', text: '有人住', size: 'xxs', color: COLOR.text, flex: 0 },
            { type: 'box', layout: 'vertical', width: '12px', height: '12px', cornerRadius: '6px', borderWidth: '1px', borderColor: COLOR.ink, contents: [], margin: 'md' },
            { type: 'text', text: '今天', size: 'xxs', color: COLOR.text, flex: 0 }
          ]
        }
      ]
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      paddingTop: '0px',
      contents: [{
        type: 'button',
        style: 'primary',
        color: COLOR.ink,
        height: 'sm',
        action: { type: 'uri', label: '去訂房', uri: SITE_URL }
      }]
    }
  };
}

// 一格：有人住填枯茶色、今天加圈、過去的日子變淡；每個月 1 號（和第一格）標月份
function dayCell(day, today, booked) {
  var d = new Date(day + 'T00:00:00Z');
  var label = d.getUTCDate() === 1 || day === addDays(today, -new Date(today + 'T00:00:00Z').getUTCDay())
    ? (d.getUTCMonth() + 1) + '/' + d.getUTCDate()
    : String(d.getUTCDate());
  var past = day < today;
  var isBooked = !past && booked[day];
  // 外層撐滿一格、裡面放固定 30×30 的正圓：格子變寬時圈才不會被拉成橢圓
  var dot = {
    type: 'box',
    layout: 'vertical',
    width: '30px',
    height: '30px',
    justifyContent: 'center',
    alignItems: 'center',
    cornerRadius: '15px',
    contents: [{
      type: 'text',
      text: label,
      size: label.length > 2 ? 'xxs' : 'xs',
      align: 'center',
      color: past ? COLOR.faded : isBooked ? COLOR.white : COLOR.ink
    }]
  };
  if (isBooked) dot.backgroundColor = COLOR.accent;
  if (day === today) {
    dot.borderWidth = '2px';
    dot.borderColor = COLOR.ink;
  }
  return { type: 'box', layout: 'vertical', flex: 1, alignItems: 'center', contents: [dot] };
}

// 編輯器上方選這個函式按「執行」：用真的訂房資料印出卡片 JSON，
// 貼到 LINE 的 Flex Message Simulator（https://developers.line.biz/flex-simulator/）就能預覽
function printAvailabilityFlex() {
  var r = replyAvailability();
  console.log(typeof r === 'string' ? r : JSON.stringify(r.contents, null, 2));
}

// 網站公開的訂房列表（首頁月曆用的那份）：[{ check_in, check_out, status }]，沒有名字電話。
// 2026-12-14 從直接讀訂房 Sheet 改的：後端搬家以後這裡不用再動。讀不到回 null，不能當成「沒有人訂」
function readBookedRanges() {
  var rows;
  try {
    var res = UrlFetchApp.fetch(API_URL + '?action=bookings', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
    rows = JSON.parse(res.getContentText());
    if (!Array.isArray(rows)) throw new Error('回的不是列表');
  } catch (err) {
    console.error('房況讀不到', err);
    return null;
  }
  var day = /^\d{4}-\d{2}-\d{2}$/;
  return rows.filter(function (r) {
    return r && day.test(r.check_in) && day.test(r.check_out) && r.status !== 'cancelled';
  }).map(function (r) { return { check_in: r.check_in, check_out: r.check_out }; });
}

// --- 擲杯（台詞跟網站 jiaobei.html 一樣） ---

var JIAOBEI_LINES = {
  聖杯: ['神明點頭了。', '准。這個不錯。', '老闆說的不算，神明說的算。', '准了，神明覺得ｏｋ。'],
  笑杯: ['神明笑而不語。', '問題太好笑，神明笑到沒辦法回答。', '神明在笑你，換個問法吧。', '你心裡早就有答案了吧。'],
  陰杯: ['神明說：不要。', '這題神明不想回答。', '再問下去，神明要收香油錢了。', '神明搖頭，老闆也搖頭。']
};

// 「擲杯 今晚要續攤嗎」：同一個聊天室問同一個問題，連續三個聖杯才算數（記 6 小時）
function replyJiaobei(question, source) {
  var cache = CacheService.getScriptCache();
  var key = 'streak:' + (source.groupId || source.roomId || source.userId || 'anon');
  var saved = {};
  try { saved = JSON.parse(cache.get(key) || '{}'); } catch (err) { }
  var streak = saved.q === question && saved.n < 3 ? saved.n : 0; // 換了問題、或上一輪已經定案，就重新算

  // 每支筊杯平面朝上的機率一半：聖杯 1/2、笑杯 1/4、陰杯 1/4；另外 1/88 會立起來
  var name, line;
  if (Math.random() < 1 / 88) {
    name = '立杯';
    line = '神明有話要當面說，請親自上二十七樓。';
    streak = 0;
  } else {
    var a = Math.random() < 0.5, b = Math.random() < 0.5;
    name = a !== b ? '聖杯' : a ? '笑杯' : '陰杯';
    streak = name === '聖杯' ? streak + 1 : 0;
    line = streak === 3 ? '三聖杯。就這麼定了，不能反悔。' : pick(JIAOBEI_LINES[name]);
  }
  cache.put(key, JSON.stringify({ q: question, n: streak }), 6 * 60 * 60);

  var marks = '聖'.repeat(streak) + '・'.repeat(3 - streak);
  var head = question ? '問：' + question.slice(0, 30) + '\n\n' : '';
  return head + '【' + name + '】\n' + line + '\n\n三聖杯：' + marks +
    (streak === 3 ? '\n——定——' : streak ? '\n再擲一次，同一個問題。' : '');
}

// --- 抽籤（跟網站首頁的御神籤一樣） ---

var FORTUNES = [
  { rank: '大吉', lines: ['今晚前夫不在', '宜直衝二十七樓'] },
  { rank: '中吉', lines: ['友情小船平穩航行', '忌提起當年那件事'] },
  { rank: '小吉', lines: ['明早有手工早餐', '前提是你自己做'] },
  { rank: '吉', lines: ['網路可能會斷', '但羈絆不會'] },
  { rank: '吉', lines: ['客房服務已就位', '服務人員是你'] },
  { rank: '末吉', lines: ['房價毫無折扣', '宜先存八千八'] },
  { rank: '凶', lines: ['宜叫外送', '忌自己下廚'] },
  { rank: '大凶', lines: ['指紋比對失敗', '請找前夫開門'] }
];

// 回一張籤紙卡片：吉用朱色大字（被神明蓋章的東西才用朱色），凶用墨色。同一個聊天室不連續抽到同一支
function replyOmikuji(args, source) {
  var cache = CacheService.getScriptCache();
  var key = 'omikuji:' + (source.groupId || source.roomId || source.userId || 'anon');
  var last = Number(cache.get(key));
  var i;
  do { i = Math.floor(Math.random() * FORTUNES.length); } while (i === last);
  cache.put(key, String(i), 6 * 60 * 60);
  var f = FORTUNES[i];
  var unlucky = f.rank.indexOf('凶') !== -1;

  return {
    type: 'flex',
    altText: '今晚的籤：' + f.rank + '｜' + f.lines[0] + '，' + f.lines[1],
    contents: {
      type: 'bubble',
      size: 'kilo',
      styles: { body: { backgroundColor: COLOR.bg }, footer: { backgroundColor: COLOR.bg } },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '24px',
        contents: [
          { type: 'text', text: 'OMIKUJI', size: 'xxs', color: COLOR.accent, align: 'center' },
          { type: 'text', text: '今晚的籤', size: 'sm', color: COLOR.text, align: 'center', margin: 'sm' },
          { type: 'text', text: f.rank, size: '5xl', weight: 'bold', align: 'center', margin: 'xl', color: unlucky ? COLOR.ink : COLOR.shu },
          { type: 'separator', margin: 'xl', color: COLOR.sub },
          { type: 'text', text: f.lines[0], size: 'md', color: COLOR.ink, align: 'center', margin: 'xl', wrap: true },
          { type: 'text', text: f.lines[1], size: 'md', color: COLOR.ink, align: 'center', margin: 'sm', wrap: true },
          { type: 'text', text: '二十七樓・御神籤', size: 'xxs', color: COLOR.faded, align: 'center', margin: 'xxl' }
        ]
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        paddingTop: '0px',
        contents: [{ type: 'button', style: 'link', color: COLOR.accent, height: 'sm', action: { type: 'message', label: '再抽一支', text: '抽籤' } }]
      }
    }
  };
}

// --- 天氣（Open-Meteo：免費、不用申請金鑰，非商業用途一天約一萬次） ---
// 地點放指令碼屬性 WEATHER_PLACE、WEATHER_LAT、WEATHER_LON，沒設定就用台北

var WEATHER_CODES = [
  [0, '晴'], [1, '大致晴朗'], [2, '晴時多雲'], [3, '陰'], [45, '有霧'], [48, '有霧'],
  [51, '毛毛雨'], [53, '毛毛雨'], [55, '毛毛雨'], [56, '凍雨'], [57, '凍雨'],
  [61, '小雨'], [63, '下雨'], [65, '大雨'], [66, '凍雨'], [67, '凍雨'],
  [71, '小雪'], [73, '下雪'], [75, '大雪'], [77, '飄雪'],
  [80, '陣雨'], [81, '陣雨'], [82, '大陣雨'], [85, '陣雪'], [86, '陣雪'],
  [95, '雷雨'], [96, '雷雨'], [99, '雷雨']
];

function weatherName(code) {
  for (var i = 0; i < WEATHER_CODES.length; i++) if (WEATHER_CODES[i][0] === code) return WEATHER_CODES[i][1];
  return '天氣很難說';
}

function replyWeather() {
  var w = fetchWeather();
  if (!w) return '天氣讀不到，看一下窗外比較快。';
  var place = prop('WEATHER_PLACE') || '台北';
  var now = Math.round(w.current.temperature_2m);
  var feels = Math.round(w.current.apparent_temperature);
  var sky = weatherName(w.current.weather_code);
  var day = function (i) {
    return {
      hi: Math.round(w.daily.temperature_2m_max[i]),
      lo: Math.round(w.daily.temperature_2m_min[i]),
      rain: w.daily.precipitation_probability_max[i] || 0,
      sky: weatherName(w.daily.weather_code[i])
    };
  };
  var today = day(0), tomorrow = day(1);
  var tip = weatherTip(today, w.current.weather_code);
  var air = fetchAir(); // 讀不到就不放這行

  var dayRow = function (label, d) {
    return {
      type: 'box', layout: 'horizontal', margin: 'md', contents: [
        { type: 'text', text: label, size: 'sm', color: COLOR.accent, flex: 2 },
        { type: 'text', text: d.sky, size: 'sm', color: COLOR.ink, flex: 3 },
        { type: 'text', text: d.lo + '～' + d.hi + '°', size: 'sm', color: COLOR.ink, flex: 3, align: 'end' },
        { type: 'text', text: '雨 ' + d.rain + '%', size: 'sm', color: COLOR.text, flex: 3, align: 'end' }
      ]
    };
  };

  return {
    type: 'flex',
    altText: place + ' ' + now + '°，' + sky + '。今天 ' + today.lo + '～' + today.hi + '°，降雨 ' + today.rain + '%',
    contents: {
      type: 'bubble',
      styles: { body: { backgroundColor: COLOR.bg } },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '20px',
        contents: [
          { type: 'text', text: 'WEATHER', size: 'xxs', color: COLOR.accent },
          { type: 'text', text: '二十七樓・天氣', size: 'lg', color: COLOR.ink, margin: 'sm' },
          { type: 'text', text: place, size: 'xs', color: COLOR.text, margin: 'xs' },
          {
            type: 'box', layout: 'horizontal', margin: 'lg', alignItems: 'flex-end', contents: [
              { type: 'text', text: now + '°', size: '4xl', color: COLOR.ink, flex: 0 },
              {
                type: 'box', layout: 'vertical', margin: 'lg', paddingBottom: '6px', contents: [
                  { type: 'text', text: sky, size: 'md', color: COLOR.ink },
                  { type: 'text', text: '體感 ' + feels + '°', size: 'xs', color: COLOR.text }
                ]
              }
            ]
          },
          { type: 'separator', margin: 'lg', color: COLOR.sub },
          dayRow('今天', today),
          dayRow('明天', tomorrow)
        ].concat(air ? [{
          type: 'box', layout: 'horizontal', margin: 'md', contents: [
            { type: 'text', text: '空氣', size: 'sm', color: COLOR.accent, flex: 2 },
            { type: 'text', text: aqiLevel(air.aqi) + '・紫外線最高 ' + air.uvMax + '（' + uvLevel(air.uvMax) + '）', size: 'sm', color: COLOR.ink, flex: 9, wrap: true }
          ]
        }] : []).concat([
          { type: 'text', text: tip, size: 'sm', color: COLOR.accent, margin: 'xl', wrap: true }
        ])
      }
    }
  };
}

// 一句廢話式的建議
function weatherTip(today, code) {
  if (code >= 95) return '會打雷。打雷的時候，會有雷聲。';
  if (today.rain >= 60) return '帶傘。下雨的時候，地會濕。';
  if (today.rain >= 30) return '可能會下雨，也可能不會。';
  if (today.hi >= 32) return '很熱，因為溫度很高。宜待在二十七樓吹冷氣。';
  if (today.lo <= 15) return '有點冷，冷的時候要穿外套。';
  return '天氣很好，好在它是天氣。';
}

// 拿 Open-Meteo 的天氣，存 30 分鐘；失敗回 null
function fetchWeather() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('weather');
  if (cached) return JSON.parse(cached);
  var lat = prop('WEATHER_LAT') || '25.0330';
  var lon = prop('WEATHER_LON') || '121.5654';
  var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) +
    '&current=temperature_2m,apparent_temperature,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=Asia%2FTaipei&forecast_days=2';
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) {
      console.error('天氣讀取失敗', res.getResponseCode(), res.getContentText());
      return null;
    }
    var data = JSON.parse(res.getContentText());
    if (!data.current || !data.daily) return null;
    cache.put('weather', JSON.stringify({ current: data.current, daily: data.daily }), 30 * 60);
    return data;
  } catch (err) {
    console.error('天氣讀取失敗', err);
    return null;
  }
}

// =====================================================================
// --- 隱藏指令 ---
// 空氣、月相、節氣、日出日落、放假。只有空氣和放假要上網抓，其他都是自己算的（不用網路、不會壞）
// =====================================================================

// 卡片的共用外框：英文小標、「二十七樓・XX」、內容
function hiddenCard(altText, label, title, contents) {
  return {
    type: 'flex',
    altText: altText.slice(0, 400),
    contents: {
      type: 'bubble',
      size: 'kilo',
      styles: { body: { backgroundColor: COLOR.bg } },
      body: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '20px',
        contents: [
          { type: 'text', text: label, size: 'xxs', color: COLOR.accent },
          { type: 'text', text: '二十七樓・' + title, size: 'md', color: COLOR.ink, margin: 'sm' }
        ].concat(contents)
      }
    }
  };
}

// LINE 不接受空字串的文字（整則回覆會被退回，bot 就像沒反應），沒有標籤的那行只放右邊的值
function cardRow(label, value) {
  if (!label) return { type: 'text', text: value, size: 'sm', color: COLOR.ink, margin: 'sm', align: 'end', wrap: true };
  return {
    type: 'box', layout: 'horizontal', margin: 'md', contents: [
      { type: 'text', text: label, size: 'sm', color: COLOR.accent, flex: 4 },
      { type: 'text', text: value, size: 'sm', color: COLOR.ink, flex: 6, align: 'end', wrap: true }
    ]
  };
}

function cardBig(text, color) {
  return { type: 'text', text: text, size: '3xl', color: color || COLOR.ink, margin: 'xl', align: 'center', wrap: true };
}

function cardSub(text) {
  return { type: 'text', text: text, size: 'xs', color: COLOR.text, margin: 'sm', align: 'center', wrap: true };
}

function cardTip(text) {
  return { type: 'text', text: text, size: 'sm', color: COLOR.accent, margin: 'xl', wrap: true };
}

function cardLine() {
  return { type: 'separator', margin: 'xl', color: COLOR.sub };
}

// --- 空氣和紫外線（Open-Meteo 的空氣品質 API，跟天氣同一家，也不用金鑰） ---

var AQI_LEVELS = [[50, '良好'], [100, '普通'], [150, '對敏感族群不健康'], [200, '對所有族群不健康'], [300, '非常不健康'], [Infinity, '危害']];
var UV_LEVELS = [[2, '低量'], [5, '中量'], [7, '高量'], [10, '過量'], [Infinity, '危險']];

function levelOf(levels, value) {
  for (var i = 0; i < levels.length; i++) if (value <= levels[i][0]) return levels[i][1];
}
function aqiLevel(aqi) { return levelOf(AQI_LEVELS, aqi); }
function uvLevel(uv) { return levelOf(UV_LEVELS, uv); }

function replyAir() {
  var air = fetchAir();
  if (!air) return '空氣讀不到。深呼吸一次，你就知道了。';
  var place = prop('WEATHER_PLACE') || '台北';
  var tip = air.aqi > 100 ? '空氣不太好，宜關窗，待在二十七樓。'
    : air.uvMax >= 8 ? '太陽很大，因為它是太陽。出門記得防曬。'
      : air.uvMax >= 6 ? '紫外線偏高，撐傘不只是為了下雨。'
        : '空氣還可以，可以放心呼吸，一次一口就好。';
  return hiddenCard(
    place + ' 空氣' + aqiLevel(air.aqi) + '（AQI ' + air.aqi + '），紫外線最高 ' + air.uvMax + '（' + uvLevel(air.uvMax) + '）',
    'AIR', '空氣', [
      { type: 'text', text: place, size: 'xs', color: COLOR.text, margin: 'xs' },
      cardBig(aqiLevel(air.aqi), air.aqi > 100 ? COLOR.shu : COLOR.ink),
      cardSub('空氣品質指標 AQI ' + air.aqi),
      cardLine(),
      cardRow('PM2.5', air.pm25 + ' μg/m³'),
      cardRow('紫外線', '現在 ' + air.uvNow + '（' + uvLevel(air.uvNow) + '）'),
      cardRow('', '今天最高 ' + air.uvMax + '（' + uvLevel(air.uvMax) + '）'),
      cardTip(tip)
    ]);
}

// 存 30 分鐘；失敗回 null。回傳整理過的 { aqi, pm25, uvNow, uvMax }
function fetchAir() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('air');
  if (cached) return JSON.parse(cached);
  var lat = prop('WEATHER_LAT') || '25.0330';
  var lon = prop('WEATHER_LON') || '121.5654';
  var url = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) +
    '&current=us_aqi,pm2_5,uv_index&hourly=uv_index&timezone=Asia%2FTaipei&forecast_days=1';
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) {
      console.error('空氣讀取失敗', res.getResponseCode(), res.getContentText());
      return null;
    }
    var data = JSON.parse(res.getContentText());
    var c = data.current || {};
    if (c.us_aqi == null) return null;
    var uvs = ((data.hourly || {}).uv_index || []).filter(function (v) { return v != null; });
    var air = {
      aqi: Math.round(c.us_aqi),
      pm25: Math.round(c.pm2_5 || 0),
      uvNow: Math.round(c.uv_index || 0),
      uvMax: Math.round(Math.max.apply(null, uvs.concat([c.uv_index || 0])))
    };
    cache.put('air', JSON.stringify(air), 30 * 60);
    return air;
  } catch (err) {
    console.error('空氣讀取失敗', err);
    return null;
  }
}

// --- 天文：太陽、月亮的位置（Meeus《Astronomical Algorithms》的簡化公式） ---
// 太陽黃經誤差約 0.01 度（節氣時間差十幾分鐘）、月亮約 0.05 度，判斷「哪一天」夠用了。
// 台灣沒有日光節約，台灣時間一律用 UTC+8 算。

var RAD = Math.PI / 180;
var TAIPEI = 8 * 3600000;

function norm360(x) {
  x %= 360;
  return x < 0 ? x + 360 : x;
}

function sinD(x) { return Math.sin(x * RAD); }
function cosD(x) { return Math.cos(x * RAD); }

// 從 J2000 起算的儒略世紀（加 69 秒把世界時換成力學時）
function centuries(ms) {
  return (ms / 86400000 + 2440587.5 - 2451545 + 69 / 86400) / 36525;
}

function sunLongitude(ms) {
  var T = centuries(ms);
  var L0 = 280.46646 + 36000.76983 * T;
  var M = 357.52911 + 35999.05029 * T;
  var C = (1.914602 - 0.004817 * T) * sinD(M) + (0.019993 - 0.000101 * T) * sinD(2 * M) + 0.000289 * sinD(3 * M);
  return norm360(L0 + C - 0.00569 - 0.00478 * sinD(125.04 - 1934.136 * T));
}

// 月亮黃經：主要的 24 項（單位百萬分之一度）。[D, M, M', F, 係數]
var MOON_TERMS = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036]
];

function moonLongitude(ms) {
  var T = centuries(ms);
  var L = 218.3164477 + 481267.88123421 * T;
  var D = 297.8501921 + 445267.1114034 * T;
  var M = 357.5291092 + 35999.0502909 * T;
  var Mp = 134.9633964 + 477198.8675055 * T;
  var F = 93.2720950 + 483202.0175233 * T;
  var sum = 0;
  for (var i = 0; i < MOON_TERMS.length; i++) {
    var t = MOON_TERMS[i];
    sum += t[4] * sinD(t[0] * D + t[1] * M + t[2] * Mp + t[3] * F);
  }
  return norm360(L + sum / 1e6 - 0.00478 * sinD(125.04 - 1934.136 * T));
}

// 月亮領先太陽幾度：0 新月、90 上弦、180 滿月、270 下弦
function moonElongation(ms) {
  return norm360(moonLongitude(ms) - sunLongitude(ms));
}

// 台灣時間 yyyy-MM-dd 那天的 00:00 是哪個時刻
function taipeiMidnight(str) {
  var p = str.split('-');
  return Date.UTC(+p[0], +p[1] - 1, +p[2]) - TAIPEI;
}

// 這一天（台灣時間）裡，角度 fn 有沒有走過 step 的整數倍；有的話回傳是第幾個（0 起算），沒有回 -1
function crossingOn(str, fn, step) {
  var start = taipeiMidnight(str);
  var a = fn(start), b = fn(start + 86400000);
  var target = norm360(Math.ceil(a / step - 1e-9) * step);
  return norm360(target - a) < norm360(b - a) ? Math.round(target / step) % Math.round(360 / step) : -1;
}

function formatTime(ms) {
  var d = new Date(ms + TAIPEI);
  return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
}

// --- 月相 ---

var PHASE_EVENTS = ['新月', '上弦月', '滿月', '下弦月'];
var LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];

var MOON_TIPS = {
  '新月': '看不到月亮，但它一直都在。',
  '眉月': '月亮細細的，像沒睡飽的眼睛。',
  '上弦月': '月亮剩一半，另一半還在路上。',
  '盈凸月': '月亮快圓了，再等幾天。',
  '滿月': '月亮很圓，因為今天是滿月。宜上陽台。',
  '虧凸月': '月亮開始變瘦，比你先開始。',
  '下弦月': '月亮剩一半，另一半先回家了。',
  '殘月': '月亮快沒了，下個月還會再來。'
};

// 今天的月相：這天裡剛好經過新月、上弦、滿月、下弦，就叫那個名字；其他照角度分
function moonPhaseOn(str) {
  var event = crossingOn(str, moonElongation, 90);
  if (event !== -1) return PHASE_EVENTS[event];
  var e = moonElongation(taipeiMidnight(str) + 12 * 3600000);
  return e < 90 ? '眉月' : e < 180 ? '盈凸月' : e < 270 ? '虧凸月' : '殘月';
}

// 往前或往後找月相事件（0 新月、2 滿月），回傳 yyyy-MM-dd
function findMoonEvent(from, which, dir) {
  for (var i = 0; i <= 31; i++) {
    var day = addDays(from, i * dir);
    if (crossingOn(day, moonElongation, 90) === which) return day;
  }
  return null;
}

// 農曆初幾：新月那天是初一（農曆用的就是台灣時間）
function lunarDay(str) {
  var newMoon = findMoonEvent(str, 0, -1);
  return newMoon ? LUNAR_DAYS[nightsBetween(newMoon, str)] : null;
}

function replyMoon() {
  var today = todayStr();
  var phase = moonPhaseOn(today);
  var lit = Math.round((1 - cosD(moonElongation(Date.now()))) / 2 * 100);
  var lunar = lunarDay(today);
  var full = findMoonEvent(addDays(today, 1), 2, 1);
  var next = findMoonEvent(addDays(today, 1), 0, 1);
  return hiddenCard(
    '今晚' + phase + '，農曆' + lunar + '，亮了 ' + lit + '%。下次滿月 ' + shortDay(full) + '。',
    'MOON', '月相', [
      cardBig(phase),
      cardSub('農曆' + lunar + '・亮了 ' + lit + '%'),
      cardLine(),
      cardRow('下次滿月', shortDay(full) + '・' + nightsBetween(today, full) + ' 天'),
      cardRow('下次新月', shortDay(next) + '・' + nightsBetween(today, next) + ' 天'),
      cardTip(MOON_TIPS[phase])
    ]);
}

// --- 節氣（太陽黃經每 15 度一個，春分是 0 度） ---

var SOLAR_TERMS = ['春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至', '小暑', '大暑', '立秋', '處暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒', '立春', '雨水', '驚蟄'];

var SOLAR_TERM_LINES = {
  '立春': '春天開始了，冬天可能還不知道。',
  '雨水': '開始下雨了，雨是水做的。',
  '驚蟄': '蟲醒了，你也該醒了。',
  '春分': '白天和晚上一樣長，跟昨天差不多。',
  '清明': '天氣清明，心情盡量。',
  '穀雨': '雨是下給穀子的，你不用接。',
  '立夏': '夏天開始了，冷氣要開始努力了。',
  '小滿': '小小的滿足，也是滿足。',
  '芒種': '該播種了，至少播個訂房。',
  '夏至': '一年白天最長的一天，宜曬棉被，忌加班。',
  '小暑': '有點熱，大熱還在後面。',
  '大暑': '很熱，熱到熱本身都覺得熱。',
  '立秋': '秋天開始了，天氣還沒收到通知。',
  '處暑': '暑氣到這裡為止，理論上。',
  '白露': '早上有露水，露水很白。',
  '秋分': '晝夜又一樣長了，宜早點睡。',
  '寒露': '露水變冷了，你也多穿一件。',
  '霜降': '開始下霜了，台北通常沒有。',
  '立冬': '冬天開始了，宜吃補，忌減肥。',
  '小雪': '小雪。台灣不太會下。',
  '大雪': '大雪。台灣還是不太會下。',
  '冬至': '一年夜晚最長的一天，宜吃湯圓，宜留宿二十七樓。',
  '小寒': '冷，但還不是最冷。',
  '大寒': '最冷的時候。熬過去，就是春天。'
};

function solarTermOn(str) {
  var i = crossingOn(str, sunLongitude, 15);
  return i === -1 ? null : SOLAR_TERMS[i];
}

// 往前或往後找下一個節氣，回傳 { name, date }
function findSolarTerm(from, dir) {
  for (var i = 0; i <= 20; i++) {
    var day = addDays(from, i * dir);
    var name = solarTermOn(day);
    if (name) return { name: name, date: day };
  }
  return null;
}

function replySolarTerm() {
  var today = todayStr();
  var now = findSolarTerm(today, -1);
  var next = findSolarTerm(addDays(today, 1), 1);
  var nth = nightsBetween(now.date, today) + 1;
  return hiddenCard(
    '現在是' + now.name + '，' + shortDay(now.date) + '起。下一個是' + next.name + '，' + shortDay(next.date) + '。',
    'SOLAR TERM', '節氣', [
      cardBig(now.name),
      cardSub(nth === 1 ? '今天交節' : shortDay(now.date) + ' 起・第 ' + nth + ' 天'),
      cardTip(SOLAR_TERM_LINES[now.name]),
      cardLine(),
      cardRow('下一個', next.name + '・' + shortDay(next.date)),
      cardRow('', '還有 ' + nightsBetween(today, next.date) + ' 天')
    ]);
}

// --- 日出日落（太陽高度角公式，跟中央氣象署的時間差一兩分鐘） ---

// 某天太陽到某個天頂角的時刻（ms）：zenith 90.833 是日出日落，96 是民用曙暮光（天還亮著的最後一刻）
function sunEvent(str, zenith, rising) {
  var lat = Number(prop('WEATHER_LAT') || '25.0330');
  var lon = Number(prop('WEATHER_LON') || '121.5654');
  var p = str.split('-');
  var t = Date.UTC(+p[0], +p[1] - 1, +p[2], 12) - lon / 15 * 3600000; // 先猜當地正午
  for (var i = 0; i < 3; i++) { // 用猜的時刻算太陽位置，再修正兩次
    var T = centuries(t);
    var lambda = sunLongitude(t);
    var eps = 23.4393 - 0.013 * T;
    var dec = Math.asin(sinD(eps) * sinD(lambda)) / RAD;
    var ra = norm360(Math.atan2(cosD(eps) * sinD(lambda), cosD(lambda)) / RAD);
    var L0 = norm360(280.46646 + 36000.76983 * T);
    var eot = ((L0 - 0.0057183 - ra + 540) % 360) - 180; // 均時差（度）
    var noon = Date.UTC(+p[0], +p[1] - 1, +p[2]) + (720 - 4 * lon - 4 * eot) * 60000;
    var cosH = (cosD(zenith) - sinD(lat) * sinD(dec)) / (cosD(lat) * cosD(dec));
    if (cosH > 1 || cosH < -1) return null; // 極圈才會發生
    var H = Math.acos(cosH) / RAD;
    t = noon + (rising ? -1 : 1) * 4 * H * 60000;
  }
  return t;
}

function replySun() {
  var today = todayStr();
  var now = Date.now();
  var rise = sunEvent(today, 90.833, true);
  var set = sunEvent(today, 90.833, false);
  var dusk = sunEvent(today, 96, false);
  var tomorrowRise = sunEvent(addDays(today, 1), 90.833, true);
  var length = Math.round((set - rise) / 60000);

  var big, sub, tip;
  if (now < rise) {
    big = '日出 ' + formatTime(rise); sub = '還有 ' + Math.ceil((rise - now) / 60000) + ' 分鐘';
    tip = '太陽還在睡，你呢？';
  } else if (now < set) {
    var left = Math.ceil((set - now) / 60000);
    big = '日落 ' + formatTime(set); sub = left >= 60 ? '還有 ' + Math.floor(left / 60) + ' 小時 ' + left % 60 + ' 分' : '還有 ' + left + ' 分鐘';
    tip = left <= 90 ? '快日落了，二十七樓陽台幫你留了位置。' : '太陽還在上班，你也是。';
  } else {
    big = '明天日出 ' + formatTime(tomorrowRise); sub = '今天已經日落了';
    tip = '太陽下班了，明天 ' + formatTime(tomorrowRise) + ' 再上班。';
  }

  return hiddenCard(
    '今天日出 ' + formatTime(rise) + '、日落 ' + formatTime(set) + '，天黑前的魔幻時刻到 ' + formatTime(dusk) + '。',
    'SUN', '日出日落', [
      { type: 'text', text: prop('WEATHER_PLACE') || '台北', size: 'xs', color: COLOR.text, margin: 'xs' },
      cardBig(big),
      cardSub(sub),
      cardLine(),
      cardRow('日出', formatTime(rise)),
      cardRow('日落', formatTime(set)),
      cardRow('魔幻時刻', formatTime(set) + '～' + formatTime(dusk)),
      cardRow('白天', Math.floor(length / 60) + ' 小時 ' + length % 60 + ' 分'),
      cardTip(tip)
    ]);
}

// --- 放假和連假（行政院辦公日曆，ruyut/TaiwanCalendar 整理成 JSON，透過 jsDelivr 抓） ---

var HOLIDAY_URL = 'https://cdn.jsdelivr.net/gh/ruyut/TaiwanCalendar/data/';

// 抓今年和明年，整理成 { off: { yyyy-MM-dd: 名稱或 '' }, makeup: [補班的週末], last: 資料最後一天 }，存 6 小時
function fetchHolidays() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('holidays');
  if (cached) return JSON.parse(cached);
  var year = Number(todayStr().slice(0, 4));
  var cal = { off: {}, makeup: [], last: null };
  [year, year + 1].forEach(function (y) {
    try {
      var res = UrlFetchApp.fetch(HOLIDAY_URL + y + '.json', { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return; // 明年的還沒公布
      JSON.parse(res.getContentText()).forEach(function (d) {
        var date = d.date.slice(0, 4) + '-' + d.date.slice(4, 6) + '-' + d.date.slice(6, 8);
        if (d.isHoliday) cal.off[date] = d.description || '';
        else if (d.week === '六' || d.week === '日') cal.makeup.push(date);
        if (!cal.last || date > cal.last) cal.last = date;
      });
    } catch (err) {
      console.error('行事曆讀取失敗', y, err);
    }
  });
  if (!cal.last) return null;
  cache.put('holidays', JSON.stringify(cal), 6 * 60 * 60);
  return cal;
}

// 一段連續放假的日子叫什麼：有春節就叫春節，不然用第一個有名字、不是補假的
function blockName(cal, from, to) {
  var names = [];
  for (var d = from; d <= to; d = addDays(d, 1)) {
    var n = cal.off[d];
    if (n && n !== '補假' && n !== '小年夜' && n !== '農曆除夕') names.push(n.split('/')[0]);
  }
  if (names.indexOf('春節') !== -1) return '春節';
  return names[0] || '連假';
}

// 從 from 開始往後找放假的區段，回傳 [{ from, to, days, name }]，最多 limit 段
function holidayBlocks(cal, from, minDays, limit) {
  var blocks = [];
  var d = from;
  while (d <= cal.last && blocks.length < limit) {
    if (cal.off[d] === undefined) { d = addDays(d, 1); continue; }
    var start = d;
    while (cal.off[addDays(d, 1)] !== undefined) d = addDays(d, 1);
    var days = nightsBetween(start, d) + 1;
    if (days >= minDays) blocks.push({ from: start, to: d, days: days, name: blockName(cal, start, d) });
    d = addDays(d, 1);
  }
  return blocks;
}

function replyHoliday() {
  var cal = fetchHolidays();
  if (!cal) return '行事曆讀不到。保險起見，今天先當作要上班。';
  var today = todayStr();

  // 今天
  var status;
  if (cal.off[today] !== undefined) status = '今天放假' + (cal.off[today] ? '（' + cal.off[today] + '）' : '') + '。';
  else if (cal.makeup.indexOf(today) !== -1) status = '今天補班。辛苦了。';
  else status = '今天要上班。';

  // 連假：如果今天就在連假裡，從這段的第一天算起
  var start = today;
  while (cal.off[addDays(start, -1)] !== undefined && cal.off[start] !== undefined) start = addDays(start, -1);
  var blocks = holidayBlocks(cal, start, 3, 3);
  var next = blocks[0];

  // 下一個有名字的假日（不管有沒有連假）
  var named = null;
  for (var d = addDays(today, 1); d <= cal.last; d = addDays(d, 1)) {
    var n = cal.off[d];
    if (n && n !== '補假' && n !== '小年夜') { named = { date: d, name: n.split('/')[0] }; break; }
  }

  var makeup = cal.makeup.filter(function (m) { return m > today && nightsBetween(today, m) <= 60; })[0];

  var contents = [{ type: 'text', text: status, size: 'xs', color: COLOR.text, margin: 'xs' }];
  var alt = status;
  if (next) {
    var inside = next.from <= today;
    contents.push(
      { type: 'text', text: '下一個連假', size: 'xs', color: COLOR.accent, margin: 'xl', align: 'center' },
      { type: 'text', text: next.name, size: next.name.length > 4 ? 'xxl' : '3xl', color: COLOR.ink, margin: 'sm', align: 'center', wrap: true },
      cardSub(shortDay(next.from) + '～' + shortDay(next.to) + '・放 ' + next.days + ' 天'),
      cardSub(inside ? '就是現在，還剩 ' + (nightsBetween(today, next.to) + 1) + ' 天' : '還有 ' + nightsBetween(today, next.from) + ' 天')
    );
    alt += '下一個連假：' + next.name + '，' + shortDay(next.from) + '～' + shortDay(next.to) + '，放 ' + next.days + ' 天。';
  } else {
    contents.push(cardBig('明年的行事曆還沒公布'));
  }
  contents.push(cardLine());
  if (named && (!next || named.date < next.from)) contents.push(cardRow('下一個假日', named.name + '・' + shortDay(named.date)));
  if (blocks.length > 1) contents.push({ type: 'text', text: '之後的連假', size: 'xs', color: COLOR.accent, margin: 'lg' });
  blocks.slice(1).forEach(function (b) {
    contents.push(cardRow(shortDay(b.from), b.name + '・' + b.days + ' 天'));
  });
  if (makeup) contents.push(cardRow('補班', shortDay(makeup) + '，記得設鬧鐘'));
  contents.push(cardTip(next && next.from > today
    ? '距離下一次光明正大不上班，還有 ' + nightsBetween(today, next.from) + ' 天。宜先訂房。'
    : '放假的時候，就是在放假。'));

  return hiddenCard(alt, 'HOLIDAY', '放假', contents);
}

// --- 狗、貓（免費的隨機圖片 API：bot 只回圖片網址，LINE 的伺服器自己去抓圖） ---
// LINE 圖片訊息的規定：HTTPS、JPEG 或 PNG、原圖 10MB 以內、縮圖 1MB 以內

var DOG_BREEDS = {
  shiba: '柴犬', husky: '哈士奇', corgi: '柯基', 'corgi-cardigan': '柯基', pembroke: '柯基', pug: '巴哥',
  'retriever-golden': '黃金獵犬', labrador: '拉不拉多', 'retriever-labrador': '拉不拉多',
  'poodle-toy': '貴賓', 'poodle-miniature': '貴賓', 'poodle-standard': '標準貴賓', poodle: '貴賓',
  chihuahua: '吉娃娃', beagle: '米格魯', 'bulldog-french': '法鬥', 'bulldog-english': '英國鬥牛犬', bulldog: '鬥牛犬',
  dachshund: '臘腸狗', samoyed: '薩摩耶', malamute: '阿拉斯加', germanshepherd: '德國牧羊犬',
  'collie-border': '邊境牧羊犬', collie: '牧羊犬', pomeranian: '博美', maltese: '瑪爾濟斯', shihtzu: '西施',
  akita: '秋田犬', 'schnauzer-miniature': '雪納瑞', schnauzer: '雪納瑞', dalmatian: '大麥町', doberman: '杜賓',
  rottweiler: '羅威納', chow: '鬆獅犬', 'terrier-yorkshire': '約克夏', 'frise-bichon': '比熊', papillon: '蝴蝶犬',
  greyhound: '靈緹', 'greyhound-italian': '義大利靈緹', mix: '米克斯', 'spaniel-cocker': '可卡',
  'sheepdog-shetland': '喜樂蒂', 'mountain-bernese': '伯恩山', stbernard: '聖伯納', newfoundland: '紐芬蘭',
  'terrier-jack-russell': '傑克羅素', 'terrier-westhighland': '西高地白㹴', 'terrier-boston': '波士頓㹴', boxer: '拳師犬'
};

var DOG_LINES = [
  '牠今天也沒有上班。',
  '比你還會撒嬌。',
  '看了三秒，心情好了一點點。',
  '牠不知道你在看牠，這樣比較好。',
  '汪。（翻譯：給我零食）',
  '二十七樓不能養狗，所以只能看圖。'
];

var CAT_LINES = [
  '牠不在乎你，這就是貓。',
  '喵。（翻譯：你可以走了）',
  '今天的貓已送達，請簽收。',
  '牠睡了十六個小時，比你努力。',
  '你看牠，牠不看你。',
  '二十七樓不能養貓，所以只能看圖。'
];

function imageMessage(url) {
  return { type: 'image', originalContentUrl: url, previewImageUrl: url };
}

function isLineImage(url) {
  return /^https:\/\/\S+\.(jpe?g|png)(\?\S*)?$/i.test(String(url || '')) && url.length <= 2000;
}

function fetchJson(url) {
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) {
      console.error('讀取失敗', url, res.getResponseCode());
      return null;
    }
    return JSON.parse(res.getContentText());
  } catch (err) {
    console.error('讀取失敗', url, err);
    return null;
  }
}

// dog.ceo：{ message: 'https://images.dog.ceo/breeds/shiba/xxx.jpg', status: 'success' }，網址裡有品種
function replyDog() {
  for (var i = 0; i < 2; i++) { // 偶爾抽到 LINE 不收的格式，再抽一次
    var data = fetchJson('https://dog.ceo/api/breeds/image/random');
    var url = data && data.status === 'success' ? data.message : null;
    if (!isLineImage(url)) continue;
    var m = url.match(/\/breeds\/([^/]+)\//);
    var breed = m ? (DOG_BREEDS[m[1]] || DOG_BREEDS[m[1].split('-')[0]] || '某種狗') : '某種狗';
    return [imageMessage(url), '今日之犬：' + breed + '。' + pick(DOG_LINES)];
  }
  return '狗跑掉了，等一下再叫一次。';
}

// The Cat API：[{ id, url, width, height }]；抓不到再換 cataas（先要編號，網址才會每次不一樣，LINE 才不會一直給同一隻）
function replyCat() {
  for (var i = 0; i < 2; i++) {
    var list = fetchJson('https://api.thecatapi.com/v1/images/search');
    var url = list && list[0] && list[0].url;
    if (isLineImage(url)) return [imageMessage(url), pick(CAT_LINES)];
  }
  var cat = fetchJson('https://cataas.com/cat?json=true');
  var id = cat && (cat.id || cat._id);
  if (id) return [imageMessage('https://cataas.com/cat/' + encodeURIComponent(id)), pick(CAT_LINES)];
  return '貓不想理你。（讀不到，等一下再叫一次）';
}

// --- 油價（中油官方的牌價服務，不用金鑰） ---
// 每個產品的歷史牌價（含已公告、還沒生效的下週價格），存 3 小時

var OIL_URL = 'https://vipmbr.cpc.com.tw/cpcstn/listpricewebservice.asmx/';
var OIL_PRODUCTS = [
  { id: 1, name: '92 無鉛' },
  { id: 2, name: '95 無鉛' },
  { id: 3, name: '98 無鉛' },
  { id: 4, name: '超級柴油' }
];

// 中油回的是 .NET DataSet 的 XML：裡面一筆一筆有「產品名」「參考牌價」「牌價生效時間」「計價單位」
// 欄位名稱各版本不太一樣，所以用「名字裡有什麼字」來認，不寫死
function oilRecords(text) {
  var root = XmlService.parse(text).getRootElement();
  // 用 GET 呼叫時，結果可能被包在 <string> 裡面當文字
  if (root.getChildren().length === 0 && /^\s*</.test(root.getText())) return oilRecords(root.getText());
  var out = [];
  (function walk(el) {
    var kids = el.getChildren();
    if (kids.length && kids.every(function (k) { return k.getChildren().length === 0; })) {
      var rec = {};
      kids.forEach(function (k) { rec[k.getName()] = k.getText(); });
      var keys = Object.keys(rec);
      var priceKey = keys.filter(function (k) { return k.indexOf('牌價') !== -1 && k.indexOf('時間') === -1; })[0];
      var timeKey = keys.filter(function (k) { return k.indexOf('生效') !== -1 || k.indexOf('時間') !== -1; })[0];
      if (priceKey) {
        out.push({
          name: rec[keys.filter(function (k) { return k.indexOf('產品') !== -1; })[0]] || '',
          price: Number(rec[priceKey]),
          time: timeKey ? new Date(rec[timeKey]).getTime() : NaN,
          unit: rec[keys.filter(function (k) { return k.indexOf('單位') !== -1; })[0]] || '元/公升'
        });
        return;
      }
    }
    kids.forEach(walk);
  })(root);
  return out.filter(function (r) { return !isNaN(r.price); });
}

// 回傳 [{ name, now, prev, next, since, nextAt }]：now 現在的價、prev 上一次、next 已公告還沒生效的
function fetchOil() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('oil');
  if (cached) return JSON.parse(cached);
  var now = Date.now();
  var result = [];
  OIL_PRODUCTS.forEach(function (p) {
    try {
      var res = UrlFetchApp.fetch(OIL_URL + 'getCPCMainProdListPrice_Historical?prodid=' + p.id, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return console.error('油價讀取失敗', p.id, res.getResponseCode());
      var recs = oilRecords(res.getContentText())
        .filter(function (r) { return !isNaN(r.time); })
        .sort(function (a, b) { return a.time - b.time; });
      var past = recs.filter(function (r) { return r.time <= now; });
      var future = recs.filter(function (r) { return r.time > now; });
      if (!past.length) return;
      var cur = past[past.length - 1];
      var before = past.length > 1 ? past[past.length - 2] : null;
      result.push({
        name: p.name,
        now: cur.price,
        prev: before ? before.price : null,
        next: future.length ? future[0].price : null,
        since: cur.time,
        nextAt: future.length ? future[0].time : null
      });
    } catch (err) {
      console.error('油價讀取失敗', p.id, err);
    }
  });
  if (!result.length) return null;
  cache.put('oil', JSON.stringify(result), 3 * 60 * 60);
  return result;
}

function oilDiff(d) {
  if (d === null || d === undefined || isNaN(d)) return '';
  d = Math.round(d * 10) / 10;
  return d > 0 ? '漲 ' + d.toFixed(1) : d < 0 ? '降 ' + (-d).toFixed(1) : '不變';
}

function shortDayMs(ms) {
  return shortDay(Utilities.formatDate(new Date(ms), 'Asia/Taipei', 'yyyy-MM-dd'));
}

function replyOil() {
  var oil = fetchOil();
  if (!oil) return '油價讀不到。保險起見，先騎腳踏車。';
  var gas = oil.filter(function (o) { return o.name.indexOf('無鉛') !== -1; })[0] || oil[0];
  var diesel = oil.filter(function (o) { return o.name.indexOf('柴油') !== -1; })[0];
  var upcoming = oil.some(function (o) { return o.next !== null; });

  // 頭條：有公告下週價格就講下週，沒有就講這週比上週
  function change(o) { return o ? (upcoming ? (o.next === null ? 0 : o.next - o.now) : (o.prev === null ? null : o.now - o.prev)) : null; }
  var g = change(gas), dz = change(diesel);
  var when = upcoming ? shortDayMs(gas.nextAt || diesel.nextAt) + '起' : '這週';
  var gasLine = '汽油' + (oilDiff(g) || '—');
  var dieselLine = diesel ? '柴油' + (oilDiff(dz) || '—') : '';
  var headline = when + gasLine + (dieselLine ? '、' + dieselLine : '');
  var tip = g > 0 ? '漲了。宜騎腳踏車，宜在二十七樓待著不出門。'
    : g < 0 ? '降了。宜加滿，宜出去兜風再回二十七樓。'
      : '油價沒什麼變，跟你一樣。';

  var rows = oil.map(function (o) {
    var d = upcoming ? (o.next === null ? null : o.next - o.now) : (o.prev === null ? null : o.now - o.prev);
    var label = upcoming && o.next !== null ? o.now.toFixed(1) + ' → ' + o.next.toFixed(1) : o.now.toFixed(1);
    return {
      type: 'box', layout: 'horizontal', margin: 'md', contents: [
        { type: 'text', text: o.name, size: 'sm', color: COLOR.accent, flex: 4 },
        { type: 'text', text: label, size: 'sm', color: COLOR.ink, flex: 5, align: 'end' },
        { type: 'text', text: oilDiff(d) || '—', size: 'xs', color: d > 0 ? COLOR.shu : COLOR.text, flex: 3, align: 'end', gravity: 'center' }
      ]
    };
  });

  return hiddenCard(
    headline + '。' + oil.map(function (o) { return o.name + ' ' + o.now.toFixed(1); }).join('、') + '（元/公升）',
    'OIL', '油價', [
      { type: 'text', text: when, size: 'xs', color: COLOR.accent, margin: 'xl', align: 'center' },
      { type: 'text', text: gasLine, size: 'xxl', color: g > 0 ? COLOR.shu : COLOR.ink, margin: 'sm', align: 'center' },
      cardSub(dieselLine || '中油的汽油價'),
      cardLine(),
      { type: 'text', text: '中油牌價・元/公升・現價 ' + shortDayMs(gas.since) + '生效', size: 'xxs', color: COLOR.text, margin: 'md', wrap: true }
    ].concat(rows).concat([cardTip(tip)]));
}

// --- 股價（證交所、櫃買中心的 OpenAPI，不用金鑰；都是最近一個交易日的收盤資料，不是即時） ---
// 證交所 STOCK_DAY_ALL 約 1,400 檔；櫃買中心的表很大（含權證、債券，上萬筆），所以先查上市，找不到才查上櫃
// 查到的那一檔存 20 分鐘

var TWSE_URL = 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL';
var TPEX_URL = 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes';
var STOCK_DOWN = '#4f7a5c'; // 台股跌是綠色（漲是朱色）

function stockNum(v) {
  var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/[,\s+]/g, ''));
  return isNaN(n) ? null : n;
}

// 民國日期 1151111 → 2026-11-11
function rocDate(v) {
  var m = String(v || '').trim().match(/^(\d{2,3})(\d{2})(\d{2})$/);
  return m ? (Number(m[1]) + 1911) + '-' + m[2] + '-' + m[3] : null;
}

// 兩邊的欄位名稱不一樣，整理成同一種
function normalizeStock(row, market) {
  var code = String(row.Code || row.SecuritiesCompanyCode || '').trim();
  var name = String(row.Name || row.CompanyName || row.CompanyAbbreviation || '').trim();
  return {
    market: market,
    code: code,
    name: name,
    date: rocDate(row.Date),
    close: stockNum(row.ClosingPrice !== undefined ? row.ClosingPrice : row.Close),
    change: stockNum(row.Change),
    open: stockNum(row.OpeningPrice !== undefined ? row.OpeningPrice : row.Open),
    high: stockNum(row.HighestPrice !== undefined ? row.HighestPrice : row.High),
    low: stockNum(row.LowestPrice !== undefined ? row.LowestPrice : row.Low),
    volume: stockNum(row.TradeVolume !== undefined ? row.TradeVolume : row.TradingShares) // 股
  };
}

// 代號完全一樣 > 名稱完全一樣 > 名稱包含（取最短的，「台積」→ 台積電）
function findStock(rows, market, query) {
  var list = rows.map(function (r) { return normalizeStock(r, market); }).filter(function (r) { return r.code; });
  var q = query.toUpperCase();
  var hit = list.filter(function (r) { return r.code.toUpperCase() === q; })[0] ||
    list.filter(function (r) { return r.name === query; })[0];
  if (hit) return hit;
  if (/^\d+[A-Z]?$/.test(q)) return null; // 打代號就只認代號
  return list.filter(function (r) { return r.name.indexOf(query) !== -1; })
    .sort(function (a, b) { return a.name.length - b.name.length; })[0] || null;
}

function lookupStock(query) {
  var cache = CacheService.getScriptCache();
  var key = 'stock:' + query;
  var cached = cache.get(key);
  if (cached) return JSON.parse(cached);
  var sources = [[TWSE_URL, '上市'], [TPEX_URL, '上櫃']];
  var anyLoaded = false;
  for (var i = 0; i < sources.length; i++) {
    var rows = fetchJson(sources[i][0]);
    if (!Array.isArray(rows)) continue;
    anyLoaded = true;
    var hit = findStock(rows, sources[i][1], query);
    if (hit && hit.close !== null) {
      cache.put(key, JSON.stringify(hit), 20 * 60);
      return hit;
    }
  }
  return anyLoaded ? { notFound: true } : null;
}

function stockFmt(n, digits) {
  if (n === null || n === undefined) return '—';
  var d = digits === undefined ? 2 : digits; // ETF 一檔 0.05，所以都留兩位，再把多的 0 拿掉
  var parts = n.toFixed(d).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.').replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

function replyStock(arg, source) {
  var query = String(arg || '').replace(/^[:：\s]+/, '').trim();
  var quiet = source && source.type !== 'user'; // 群組裡「股市今天好慘」這種不是在查股價，查不到就安靜
  if (!query) return quiet ? null : '要查哪一支？例如「股 2330」或「股 台積電」。';
  if (query.length > 12) return quiet ? null : '名字太長了，打代號比較快，例如「股 2330」。';
  var s = lookupStock(query);
  if (!s) return quiet ? null : '證交所讀不到。股市不會因為你沒看就不動，但我也沒辦法。';
  if (s.notFound) return quiet ? null : '找不到「' + query + '」。打代號最準，例如「股 2330」。';

  var prevClose = s.change !== null ? s.close - s.change : null;
  var pct = prevClose ? s.change / prevClose * 100 : null;
  var up = s.change > 0, down = s.change < 0;
  var color = up ? COLOR.shu : down ? STOCK_DOWN : COLOR.ink;
  var changeText = s.change === null ? '—' : s.change === 0 ? '平盤'
    : (up ? '▲ ' : down ? '▼ ' : '') + stockFmt(Math.abs(s.change)) + (pct === null ? '' : '（' + (up ? '+' : down ? '−' : '') + Math.abs(pct).toFixed(2) + '%）');
  var tip = pct === null ? '股價是收盤價，不是神明的旨意。'
    : pct >= 3 ? '漲很多。今晚二十七樓你請。'
      : pct > 0 ? '小漲。可以多加一顆滷蛋。'
        : pct === 0 ? '不動如山。跟你的存款一樣。'
          : pct > -3 ? '小跌。沒關係，二十七樓的房價不會跌（因為不賣）。'
            : '跌很多。宜擲杯問神明要不要攤平。';
  var day = s.date ? shortDay(s.date) + '收盤' : '最近一個交易日收盤';

  return hiddenCard(
    s.name + '（' + s.code + '）' + day + ' ' + stockFmt(s.close) + '，' + changeText,
    'STOCK', '股價', [
      { type: 'text', text: s.name + '　' + s.code + '・' + s.market, size: 'sm', color: COLOR.text, margin: 'lg', align: 'center' },
      { type: 'text', text: stockFmt(s.close), size: '3xl', color: color, margin: 'sm', align: 'center' },
      { type: 'text', text: changeText, size: 'sm', color: color, margin: 'xs', align: 'center' },
      cardLine(),
      cardRow('開盤', stockFmt(s.open)),
      cardRow('最高', stockFmt(s.high)),
      cardRow('最低', stockFmt(s.low)),
      cardRow('成交量', s.volume === null ? '—' : stockFmt(Math.round(s.volume / 1000), 0) + ' 張'),
      { type: 'text', text: day + '・非即時，非投資建議', size: 'xxs', color: COLOR.text, margin: 'lg', wrap: true },
      cardTip(tip)
    ]);
}

// --- 排球（TPVL 台灣職業排球聯盟） ---
// 官網沒有公開 API（/api/* 要認證），資料是從網頁裡挖出來的：
// 官網是 Next.js App Router，資料藏在 HTML 的 self.__next_f.push([...])（RSC flight payload），
// 每場比賽、每隊戰績都標了 "data-field":"xxx","data-value":"yyy"。解析方式參考 github.com/ichendong/tpvl-skill（MIT）。
// 官網改版就可能壞；壞了只會回一句讀不到。賽程、戰績各存 30 分鐘。

var TPVL_URL = 'https://tpvl.tw';
var TPVL_TEAMS = {
  'taichung-winstreak': '臺中連莊',
  'tsg-skyhawks': '台鋼天鷹',
  'taipei-east-power': '臺北伊斯特',
  'taoyuan-leopards': '桃園雲豹飛將',
  'hsinchu-collie-engineers': '新竹可利工程師'
};
var TPVL_ALIASES = [
  [['台中', '臺中', '連莊', 'winstreak'], '臺中連莊'],
  [['台鋼', '天鷹', 'tsg', 'skyhawks', '高雄'], '台鋼天鷹'],
  [['台北', '臺北', '伊斯特', 'east', 'power'], '臺北伊斯特'],
  [['桃園', '雲豹', '飛將', 'leopards'], '桃園雲豹飛將'],
  [['新竹', '可利', '工程師', 'collie'], '新竹可利工程師']
];
var TPVL_STATUS = { final: 'COMPLETED', completed: 'COMPLETED', scheduled: 'SCHEDULED', postponed: 'POSTPONED', live: 'LIVE', in_progress: 'LIVE' };

// 把 self.__next_f.push([1,"..."]) 一段一段接起來
function tpvlPayload(path) {
  var res = UrlFetchApp.fetch(TPVL_URL + path, {
    muteHttpExceptions: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DongBuLi-LINE-bot)', 'Accept-Language': 'zh-TW,zh;q=0.9' }
  });
  if (res.getResponseCode() !== 200) throw new Error('TPVL ' + path + ' ' + res.getResponseCode());
  var html = res.getContentText();
  var parts = [];
  var re = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;
  var m;
  while ((m = re.exec(html))) {
    try {
      var arr = JSON.parse(m[1]);
      if (Array.isArray(arr) && typeof arr[1] === 'string') parts.push(arr[1]);
    } catch (err) { /* 不是 JSON 的段落跳過 */ }
  }
  if (!parts.length) throw new Error('TPVL ' + path + ' 沒有 flight payload（官網可能改版了）');
  return parts.join('');
}

// RSC 用「行首 id:」定義區塊，元件用 "$L<id>" 參照
function tpvlDefs(payload) {
  var marks = [];
  var re = /(?:^|\n)([0-9a-f]+):/g;
  var m;
  while ((m = re.exec(payload))) marks.push([m.index, m[1]]);
  var defs = {};
  for (var i = 0; i < marks.length; i++) {
    var end = i + 1 < marks.length ? marks[i + 1][0] : payload.length;
    var text = payload.slice(marks[i][0], end).replace(/^\n/, '');
    defs[marks[i][1]] = text.slice(text.indexOf(':') + 1);
  }
  return defs;
}

function tpvlResolve(text, defs) {
  for (var i = 0; i < 2; i++) {
    var next = text.replace(/"\$L([0-9a-f]+)"/g, function (all, id) { return defs[id] !== undefined ? defs[id] : all; });
    if (next === text) break;
    text = next;
  }
  return text;
}

// 每個欄位取第一次出現的值（後面的可能是別列的）
function tpvlFields(segment) {
  var out = {};
  var re = /"data-field":"([a-z_0-9]+)","data-value":"([^"]*)"/g;
  var m;
  while ((m = re.exec(segment))) if (!(m[1] in out)) out[m[1]] = m[2];
  return out;
}

// 依標記切段；中間會插 lazy 定義，所以每段有長度上限
function tpvlRows(payload, marker, maxLen) {
  var idx = [];
  var pos = payload.indexOf(marker);
  while (pos !== -1) {
    idx.push(pos);
    pos = payload.indexOf(marker, pos + marker.length);
  }
  return idx.map(function (start, i) {
    var end = i + 1 < idx.length ? idx[i + 1] : payload.length;
    return payload.slice(start, Math.min(end, start + maxLen));
  });
}

function tpvlTeam(slug, segment) {
  if (TPVL_TEAMS[slug]) return TPVL_TEAMS[slug];
  var m = segment && segment.match(new RegExp('href":"/teams/' + slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '","children":"([^"]+)"'));
  return m ? m[1] : slug;
}

function tpvlInt(v) {
  var n = parseInt(v, 10);
  return isNaN(n) ? null : n;
}

// 時間：有帶時區（Z、+00:00）就換成台灣時間；沒帶就當台灣時間
function tpvlWhen(start) {
  start = String(start || '');
  if (!start) return { date: '', time: '' };
  if (/(Z|[+-]\d\d:?\d\d)$/.test(start) && !/\+08:?00$/.test(start)) {
    var d = new Date(start);
    if (!isNaN(d)) {
      var tw = new Date(d.getTime() + 8 * 3600000).toISOString();
      return { date: tw.slice(0, 10), time: tw.slice(11, 16) };
    }
  }
  return { date: start.slice(0, 10), time: start.length > 11 ? start.slice(11, 16) : '' };
}

function tpvlMatch(segment) {
  var f = tpvlFields(segment);
  var status = TPVL_STATUS[f.status] || String(f.status || '').toUpperCase() || 'UNKNOWN';
  var when = tpvlWhen(f.start_time);
  var venue = (segment.match(/"data-field":"venue"[\s\S]*?"children":"([^"]+)"/) || [])[1] || f.venue || '';
  var done = status === 'COMPLETED';
  return {
    no: f.match_no || '',
    status: status,
    date: when.date,
    time: when.time,
    venue: venue,
    home: tpvlTeam(f.home_team || '', segment),
    away: tpvlTeam(f.away_team || '', segment),
    homeSets: done ? tpvlInt(f.home_sets) : null, // 沒打完的列有時會撿到別場的比分，清掉
    awaySets: done ? tpvlInt(f.away_sets) : null
  };
}

function fetchTpvlMatches() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('tpvl:matches');
  if (cached) return JSON.parse(cached);
  try {
    var payload = tpvlPayload('/matches');
    var defs = tpvlDefs(payload);
    var seen = {};
    var list = tpvlRows(payload, 'className":"tp-mrow"', 8000)
      .map(function (seg) { return tpvlMatch(tpvlResolve(seg, defs)); })
      .filter(function (m) {
        var key = m.no + '|' + m.date;
        if (!m.date || !m.home || seen[key]) return false;
        seen[key] = true;
        return true;
      })
      .sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; });
    if (!list.length) throw new Error('TPVL /matches 解析不到比賽（官網可能改版了）');
    cache.put('tpvl:matches', JSON.stringify(list), 30 * 60);
    return list;
  } catch (err) {
    console.error('排球賽程讀取失敗', err);
    return null;
  }
}

function fetchTpvlStandings() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('tpvl:standings');
  if (cached) return JSON.parse(cached);
  try {
    var payload = tpvlPayload('/standings');
    var defs = tpvlDefs(payload);
    var list = [];
    tpvlRows(payload, 'className":"tp-sx-row"', 3500).forEach(function (seg) {
      var full = tpvlResolve(seg, defs);
      var f = tpvlFields(full);
      if (!f.team || tpvlInt(f.matches_played) === null) return;
      if (list.some(function (t) { return t.slug === f.team; })) return;
      list.push({
        slug: f.team,
        team: tpvlTeam(f.team, full),
        played: tpvlInt(f.matches_played),
        wins: tpvlInt(f.wins),
        losses: tpvlInt(f.losses),
        points: tpvlInt(f.points)
      });
    });
    if (!list.length) throw new Error('TPVL /standings 解析不到戰績（官網可能改版了）');
    cache.put('tpvl:standings', JSON.stringify(list), 30 * 60); // 官網已經照規程排好了
    return list;
  } catch (err) {
    console.error('排球戰績讀取失敗', err);
    return null;
  }
}

function tpvlResolveTeam(query) {
  var q = String(query || '').trim().toLowerCase();
  if (!q) return null;
  var names = Object.keys(TPVL_TEAMS).map(function (k) { return TPVL_TEAMS[k]; });
  for (var i = 0; i < names.length; i++) if (names[i] === query.trim() || names[i].indexOf(query.trim()) !== -1) return names[i];
  for (var j = 0; j < TPVL_ALIASES.length; j++) {
    if (TPVL_ALIASES[j][0].some(function (a) { return q.indexOf(a) !== -1; })) return TPVL_ALIASES[j][1];
  }
  return null;
}

// 隊名太長，卡片上用短的
function tpvlShort(name) {
  return { '桃園雲豹飛將': '桃園雲豹', '新竹可利工程師': '新竹可利' }[name] || name;
}

function tpvlNowKey() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', "yyyy-MM-dd'T'HH:mm");
}

function tpvlKey(m) { return m.date + 'T' + (m.time || '00:00'); }

// 一場比賽：上面小字日期時間，下面對戰（橫排的話隊名會被切成兩行）
function matchMini(m, text) {
  return {
    type: 'box', layout: 'vertical', margin: 'md', contents: [
      { type: 'text', text: matchLine(m) + (m.venue ? '・' + m.venue : ''), size: 'xxs', color: COLOR.accent, wrap: true },
      { type: 'text', text: text, size: 'sm', color: COLOR.ink, wrap: true }
    ]
  };
}

function matchLine(m) {
  return shortDay(m.date) + (m.time ? ' ' + m.time : '');
}

var VOLLEY_TIPS = [
  '球是圓的，網是平的，人生是斜的。',
  '殺球的時候，記得把煩惱一起殺掉。',
  '看排球的好處：至少有人在幫你接球。',
  '三局拿下的叫實力，五局拿下的叫心臟。',
  '二十七樓沒有排球場，但有沙發可以看轉播。'
];

function volleyFooter() {
  return {
    type: 'box', layout: 'vertical', paddingTop: '0px', contents: [{
      type: 'button', style: 'link', height: 'sm', color: COLOR.accent,
      action: { type: 'uri', label: '看完整賽程', uri: TPVL_URL + '/matches' }
    }]
  };
}

function withFooter(card) {
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = volleyFooter();
  return card;
}

function replyVolley(arg, source) {
  var query = String(arg || '').trim();
  var quiet = source && source.type !== 'user';
  if (/^(戰績|排名|積分|排行)/.test(query)) return replyVolleyStandings(quiet);
  var cat = volleyCategory(query);
  if (cat) return replyVolleyLeaders(cat, quiet);
  var who = query.match(/^球員\s*(.*)$/);
  if (who) return replyVolleyPlayer(who[1].trim(), quiet);
  var squad = query.match(/^(.+?)\s*球員$/);
  if (squad && tpvlResolveTeam(squad[1])) return replyVolleyTeamPlayers(tpvlResolveTeam(squad[1]), quiet);
  if (query) {
    var team = tpvlResolveTeam(query);
    if (!team) return quiet ? null : '認不得「' + query + '」。可以打雲豹、連莊、天鷹、伊斯特、可利，或「排球 戰績」。';
    return replyVolleyTeam(team, quiet);
  }

  var list = fetchTpvlMatches();
  if (!list) return quiet ? null : '排球賽程讀不到，官網可能在休息（或改版了）。';
  var now = tpvlNowKey();
  var live = list.filter(function (m) { return m.status === 'LIVE'; });
  var upcoming = list.filter(function (m) { return m.status !== 'COMPLETED' && m.status !== 'LIVE' && tpvlKey(m) >= now.slice(0, 10) + 'T00:00'; });
  var done = list.filter(function (m) { return m.status === 'COMPLETED'; });
  var next = upcoming[0];
  var last = done[done.length - 1];
  var contents = [];
  var alt = [];

  if (live.length) {
    contents.push({ type: 'text', text: '進行中', size: 'xs', color: COLOR.shu, margin: 'xl' });
    live.forEach(function (m) {
      contents.push({ type: 'text', text: tpvlShort(m.home) + ' vs ' + tpvlShort(m.away), size: 'md', color: COLOR.ink, margin: 'sm', wrap: true });
    });
    alt.push('進行中：' + live.map(function (m) { return m.home + ' vs ' + m.away; }).join('、'));
  }
  if (next) {
    contents.push(
      { type: 'text', text: '下一場' + (next.no ? '・Game ' + next.no : ''), size: 'xs', color: COLOR.accent, margin: 'xl' },
      { type: 'text', text: matchLine(next), size: 'xl', color: COLOR.ink, margin: 'sm' },
      { type: 'text', text: tpvlShort(next.home) + '  vs  ' + tpvlShort(next.away), size: 'md', color: COLOR.ink, margin: 'sm', wrap: true },
      { type: 'text', text: next.venue || ' ', size: 'xs', color: COLOR.text, margin: 'xs', wrap: true }
    );
    alt.push('下一場 ' + matchLine(next) + ' ' + next.home + ' vs ' + next.away + (next.venue ? '（' + next.venue + '）' : ''));
    var after = upcoming.slice(1, 3);
    if (after.length) {
      contents.push({ type: 'text', text: '再來', size: 'xs', color: COLOR.accent, margin: 'lg' });
      after.forEach(function (m) { contents.push(matchMini(m, tpvlShort(m.home) + ' vs ' + tpvlShort(m.away))); });
    }
  } else {
    contents.push({ type: 'text', text: '接下來沒有排定的比賽，球員也要休息。', size: 'sm', color: COLOR.text, margin: 'xl', wrap: true });
  }
  if (last) {
    var homeWin = last.homeSets > last.awaySets;
    contents.push(cardLine(),
      { type: 'text', text: '最近一場・' + matchLine(last), size: 'xs', color: COLOR.accent, margin: 'lg' },
      {
        type: 'box', layout: 'horizontal', margin: 'md', contents: [
          { type: 'text', text: tpvlShort(last.home), size: 'sm', color: homeWin ? COLOR.ink : COLOR.text, weight: homeWin ? 'bold' : 'regular', flex: 4, wrap: true },
          { type: 'text', text: last.homeSets + ' : ' + last.awaySets, size: 'lg', color: COLOR.shu, flex: 3, align: 'center' },
          { type: 'text', text: tpvlShort(last.away), size: 'sm', color: homeWin ? COLOR.text : COLOR.ink, weight: homeWin ? 'regular' : 'bold', flex: 4, align: 'end', wrap: true }
        ]
      });
    alt.push('最近一場 ' + last.home + ' ' + last.homeSets + ':' + last.awaySets + ' ' + last.away);
  }
  contents.push(cardTip(pick(VOLLEY_TIPS)));
  return withFooter(hiddenCard(alt.join('。'), 'VOLLEYBALL', '排球', contents));
}

function replyVolleyTeam(team, quiet) {
  var list = fetchTpvlMatches();
  if (!list) return quiet ? null : '排球賽程讀不到，官網可能在休息（或改版了）。';
  var mine = list.filter(function (m) { return m.home === team || m.away === team; });
  var today = tpvlNowKey().slice(0, 10) + 'T00:00';
  var upcoming = mine.filter(function (m) { return m.status !== 'COMPLETED' && tpvlKey(m) >= today; }).slice(0, 3);
  var done = mine.filter(function (m) { return m.status === 'COMPLETED'; }).slice(-3).reverse();
  var contents = [{ type: 'text', text: team, size: 'xl', color: COLOR.ink, margin: 'lg' }];
  var alt = [team];

  contents.push({ type: 'text', text: '接下來', size: 'xs', color: COLOR.accent, margin: 'lg' });
  if (upcoming.length) {
    upcoming.forEach(function (m) {
      var home = m.home === team;
      contents.push(matchMini(m, (home ? '主場 vs ' : '客場 @ ') + tpvlShort(home ? m.away : m.home)));
    });
    alt.push('下一場 ' + matchLine(upcoming[0]) + ' vs ' + (upcoming[0].home === team ? upcoming[0].away : upcoming[0].home));
  } else {
    contents.push({ type: 'text', text: '目前沒有排定的比賽', size: 'sm', color: COLOR.text, margin: 'sm' });
  }

  contents.push({ type: 'text', text: '最近', size: 'xs', color: COLOR.accent, margin: 'lg' });
  var wins = 0;
  if (done.length) {
    done.forEach(function (m) {
      var home = m.home === team;
      var mySets = home ? m.homeSets : m.awaySets;
      var theirSets = home ? m.awaySets : m.homeSets;
      var won = mySets > theirSets;
      if (won) wins++;
      contents.push({
        type: 'box', layout: 'horizontal', margin: 'md', contents: [
          { type: 'text', text: shortDay(m.date), size: 'sm', color: COLOR.accent, flex: 4 },
          { type: 'text', text: 'vs ' + tpvlShort(home ? m.away : m.home), size: 'sm', color: COLOR.ink, flex: 4 },
          { type: 'text', text: (won ? '勝 ' : '敗 ') + mySets + ':' + theirSets, size: 'sm', color: won ? COLOR.shu : COLOR.text, flex: 3, align: 'end' }
        ]
      });
    });
    alt.push('最近 ' + done.map(function (m) {
      var home = m.home === team;
      var my = home ? m.homeSets : m.awaySets, their = home ? m.awaySets : m.homeSets;
      return (my > their ? '勝' : '敗') + my + ':' + their;
    }).join('、'));
  } else {
    contents.push({ type: 'text', text: '這季還沒打過', size: 'sm', color: COLOR.text, margin: 'sm' });
  }
  var tip = !done.length ? '還沒開打，什麼都有可能。'
    : wins === done.length ? '最近全勝。今晚可以大聲一點。'
      : wins === 0 ? '最近都輸。沒關係，二十七樓永遠支持你。'
        : '有輸有贏，這就是運動，也是人生。';
  contents.push(cardTip(tip));
  return withFooter(hiddenCard(alt.join('。'), 'VOLLEYBALL', '排球・' + tpvlShort(team), contents));
}

function replyVolleyStandings(quiet) {
  var list = fetchTpvlStandings();
  if (!list) return quiet ? null : '排球戰績讀不到，官網可能在休息（或改版了）。';
  var header = {
    type: 'box', layout: 'horizontal', margin: 'xl', contents: [
      { type: 'text', text: '#', size: 'xxs', color: COLOR.accent, flex: 1 },
      { type: 'text', text: '球隊', size: 'xxs', color: COLOR.accent, flex: 5 },
      { type: 'text', text: '勝－敗', size: 'xxs', color: COLOR.accent, flex: 3, align: 'center' },
      { type: 'text', text: '積分', size: 'xxs', color: COLOR.accent, flex: 2, align: 'end' }
    ]
  };
  var rows = list.map(function (t, i) {
    return {
      type: 'box', layout: 'horizontal', margin: 'md', contents: [
        { type: 'text', text: String(i + 1), size: 'sm', color: i === 0 ? COLOR.shu : COLOR.text, flex: 1 },
        { type: 'text', text: tpvlShort(t.team), size: 'sm', color: COLOR.ink, flex: 5 },
        { type: 'text', text: (t.wins === null ? '—' : t.wins) + '－' + (t.losses === null ? '—' : t.losses), size: 'sm', color: COLOR.ink, flex: 3, align: 'center' },
        { type: 'text', text: t.points === null ? '—' : String(t.points), size: 'sm', color: i === 0 ? COLOR.shu : COLOR.ink, flex: 2, align: 'end' }
      ]
    };
  });
  var top = list[0];
  var card = hiddenCard(
    '排球戰績：' + list.map(function (t, i) { return (i + 1) + '. ' + t.team + ' ' + t.wins + '勝' + t.losses + '敗 ' + t.points + '分'; }).join('、'),
    'VOLLEYBALL', '排球・戰績', [header].concat(rows).concat([cardTip(tpvlShort(top.team) + '暫時第一。暫時兩個字很重要。')]));
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = {
    type: 'box', layout: 'vertical', paddingTop: '0px', contents: [{
      type: 'button', style: 'link', height: 'sm', color: COLOR.accent,
      action: { type: 'uri', label: '看完整戰績', uri: TPVL_URL + '/standings' }
    }]
  };
  return card;
}

// --- 排球：球員數據（/stats/players，一樣是 RSC payload） ---
// 每種排行抓一頁 ?m=<類別>&sort=<類別>&order=desc，再照那個欄位自己排一次；每頁存 1 小時
// 每位球員的欄位全部留著（得分頁是 points，技能頁是 success／success_rate／per_set）

// 網址是官網上真的網址：得分在 /stats/players，其他技能排行在 /stats/players/skills（頁面上的連結少了 /skills，是瀏覽器端轉過去的）。得分頁的數字欄位是 points；
// 其他「技能」頁（skill=…）一列一位球員，數字欄位是 success（次數）、success_rate（成功率）、per_set（每局）
var VOLLEY_CATEGORIES = [
  { key: 'points', label: '得分', title: '得分王', path: '/stats/players', query: 'm=points&sort=points&order=desc', fields: ['points'], extra: ['points_per_set', '每局'], words: ['得分王', '得分', '總得分'] },
  { key: 'attack', path: '/stats/players/skills', label: '攻擊得分', title: '攻擊', query: 'm=attack_points&skill=attack&ssort=success&sorder=desc', fields: ['success', 'attack_points'], extra: ['success_rate', '成功率'], words: ['攻擊得分', '攻擊'] },
  { key: 'block', path: '/stats/players/skills', label: '攔網得分', title: '攔網', query: 'm=block_points&skill=block&ssort=success&sorder=desc', fields: ['success', 'block_points'], extra: ['per_set', '每局'], words: ['攔網得分', '攔網'] },
  { key: 'serve', path: '/stats/players/skills', label: '發球得分', title: '發球', query: 'm=serve_points&skill=serve&ssort=success&sorder=desc', fields: ['success', 'serve_points'], extra: ['per_set', '每局'], words: ['發球得分', '發球'] },
  { key: 'reception', path: '/stats/players/skills', label: '接發到位', title: '接發', query: 'm=reception_success&skill=reception&ssort=success&sorder=desc', fields: ['success', 'reception_excellent'], extra: ['success_rate', '到位率'], words: ['接發球', '接發'] },
  { key: 'dig', path: '/stats/players/skills', label: '防守到位', title: '防守', query: 'm=dig_success&skill=dig&ssort=success&sorder=desc', fields: ['success', 'dig_excellent'], extra: ['success_rate', '到位率'], words: ['防守'] },
  { key: 'setting', path: '/stats/players/skills', label: '舉球成功', title: '舉球', query: 'm=setting_success&skill=setting&ssort=success&sorder=desc', fields: ['success', 'setting_excellent'], extra: ['per_set', '每局'], words: ['舉球', '二傳'] }
];

function volleyCategory(query) {
  for (var i = 0; i < VOLLEY_CATEGORIES.length; i++) {
    var c = VOLLEY_CATEGORIES[i];
    if (c.words.some(function (w) { return query === w || query.indexOf(w) === 0 && /^(王|榜|排行)?$/.test(query.slice(w.length)); })) return c;
  }
  return null;
}

function tpvlNum(v) {
  if (v === undefined || v === null || v === '') return null;
  var n = Number(String(v).replace(/[,%\s]/g, ''));
  return isNaN(n) ? null : n;
}

function tpvlPlayers(payload) {
  var defs = tpvlDefs(payload);
  var marker = '"data-field":"player","data-value":"';
  var seen = {};
  var out = [];
  tpvlRows(payload, marker, 4000).forEach(function (raw) {
    var seg = tpvlResolve(raw, defs);
    var f = tpvlFields(seg);
    var slug = f.player;
    if (!slug || seen[slug]) return;
    seen[slug] = true;
    var esc = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var name = (seg.match(new RegExp('href":"/players/' + esc + '","children":"([^"]+)"')) || [])[1] || slug;
    var pos = (seg.match(/"data-taxonomy":"position"[^}]*?"children":"([^"]+)"/) || [])[1] || '';
    var stats = {};
    Object.keys(f).forEach(function (k) { if (k !== 'player' && k !== 'team') stats[k] = tpvlNum(f[k]); });
    out.push({ slug: slug, name: name, team: tpvlTeam(f.team || '', seg), position: pos, stats: stats });
  });
  return out;
}

function fetchTpvlPlayers(cat) {
  var key = 'tpvl:players:' + cat.key;
  var cache = CacheService.getScriptCache();
  var cached = cache.get(key);
  if (cached) return JSON.parse(cached);
  try {
    var list = tpvlPlayers(tpvlPayload(cat.path + '?' + cat.query));
    if (!list.length) throw new Error('TPVL /stats/players 解析不到球員（官網可能改版了）');
    var text = JSON.stringify(list);
    if (text.length < 95000) cache.put(key, text, 60 * 60); // CacheService 一格最多 100KB
    return list;
  } catch (err) {
    console.error('排球球員讀取失敗', cat.key, err);
    return null;
  }
}

// 照某個欄位排，0 和沒有的拿掉
// 官網實際的欄位：每局得分叫 points_per_set（開源專案寫的是 per_set），兩個都認
function perSet(p) {
  var v = p.stats.points_per_set !== undefined && p.stats.points_per_set !== null ? p.stats.points_per_set : p.stats.per_set;
  return v === undefined ? null : v;
}

function volleyRank(list, field) {
  return list.filter(function (p) { return p.stats[field]; })
    .sort(function (a, b) { return b.stats[field] - a.stats[field]; });
}

function statFmt(v) {
  if (v === null || v === undefined) return '—';
  return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
}

function playerRowBox(i, p, value, extra) {
  return {
    type: 'box', layout: 'horizontal', margin: 'md', contents: [
      { type: 'text', text: String(i + 1), size: 'sm', color: i === 0 ? COLOR.shu : COLOR.text, flex: 1 },
      {
        type: 'box', layout: 'vertical', flex: 7, contents: [
          { type: 'text', text: p.name, size: 'sm', color: COLOR.ink, wrap: true },
          { type: 'text', text: tpvlShort(p.team) + (p.position ? '・' + p.position : ''), size: 'xxs', color: COLOR.text }
        ]
      },
      { type: 'text', text: value, size: 'md', color: i === 0 ? COLOR.shu : COLOR.ink, flex: 3, align: 'end', gravity: 'center' },
      { type: 'text', text: extra || ' ', size: 'xxs', color: COLOR.text, flex: 3, align: 'end', gravity: 'center' }
    ]
  };
}

function playersFooter(card, path) {
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = {
    type: 'box', layout: 'vertical', paddingTop: '0px', contents: [{
      type: 'button', style: 'link', height: 'sm', color: COLOR.accent,
      action: { type: 'uri', label: '看完整數據', uri: TPVL_URL + (path || '/stats/players') }
    }]
  };
  return card;
}

// 這頁真的有的數字欄位（第一個有人有值的）
function leaderField(list, cat) {
  for (var i = 0; i < cat.fields.length; i++) {
    var f = cat.fields[i];
    if (list.some(function (p) { return p.stats[f]; })) return f;
  }
  return null;
}

// 成功率、到位率：0.48 → 48%，48.2 → 48.2%
function rateFmt(v) {
  if (v === null || v === undefined) return '';
  return (v <= 1 ? Math.round(v * 1000) / 10 : Math.round(v * 10) / 10) + '%';
}

function replyVolleyLeaders(cat, quiet) {
  var list = fetchTpvlPlayers(cat);
  if (!list) return quiet ? null : '排球球員數據讀不到，官網可能在休息（或改版了）。';
  var field = leaderField(list, cat);
  // 找不到數字欄位（官網改版之類）：老實說，附連結
  if (!field) return quiet ? null : '官網的' + cat.title + '排行讀不到數字，可能改版了。先看「排球 得分王」，或點這裡：' + TPVL_URL + cat.path + '?' + cat.query;
  var top = volleyRank(list, field).slice(0, 5);
  var extraKey = cat.extra[0];
  var extraOf = function (p) {
    var v = extraKey === 'points_per_set' ? perSet(p) : p.stats[extraKey];
    if (v === null || v === undefined) return '';
    return extraKey === 'success_rate' ? rateFmt(v) : statFmt(v);
  };
  var hasExtra = top.some(function (p) { return extraOf(p); });
  var rows = top.map(function (p, i) { return playerRowBox(i, p, statFmt(p.stats[field]), hasExtra ? extraOf(p) : ''); });
  var header = {
    type: 'box', layout: 'horizontal', margin: 'xl', contents: [
      { type: 'text', text: '#', size: 'xxs', color: COLOR.accent, flex: 1 },
      { type: 'text', text: '球員', size: 'xxs', color: COLOR.accent, flex: 7 },
      { type: 'text', text: cat.label, size: 'xxs', color: COLOR.accent, flex: 3, align: 'end' },
      { type: 'text', text: hasExtra ? cat.extra[1] : ' ', size: 'xxs', color: COLOR.accent, flex: 3, align: 'end' }
    ]
  };
  var king = top[0];
  var card = hiddenCard(
    '排球' + cat.title + '：' + top.map(function (p, i) { return (i + 1) + '. ' + p.name + '（' + tpvlShort(p.team) + '）' + statFmt(p.stats[field]); }).join('、'),
    'VOLLEYBALL', '排球・' + cat.title, [header].concat(rows).concat([cardTip(king.name + '目前第一。' + pick(['請收下二十七樓的掌聲。', '這不是普通的手，是神的手。', '二十七樓決定頒發一顆滷蛋。']))]));
  return playersFooter(card, cat.path + '?' + cat.query);
}

function replyVolleyPlayer(name, quiet) {
  if (!name) return quiet ? null : '要查哪位？例如「排球 球員 某某」，名字打一部分也可以。';
  var points = VOLLEY_CATEGORIES[0];
  var list = fetchTpvlPlayers(points);
  if (!list) return quiet ? null : '排球球員數據讀不到，官網可能在休息（或改版了）。';
  var exact = list.filter(function (p) { return p.name === name; });
  var hits = exact.length ? exact : list.filter(function (p) { return p.name.indexOf(name) !== -1 || p.slug.toLowerCase().indexOf(name.toLowerCase()) !== -1; });
  if (!hits.length) return quiet ? null : '找不到「' + name + '」。名字打一部分也可以，例如「排球 球員 ' + name.slice(0, 1) + '」。';
  if (hits.length > 1) {
    return '有好幾位：' + hits.slice(0, 8).map(function (p) { return p.name + '（' + tpvlShort(p.team) + '）'; }).join('、') +
      (hits.length > 8 ? '…' : '') + '。打完整一點的名字再查一次。';
  }
  var p = hits[0];
  var rank = volleyRank(list, 'points').indexOf(p) + 1;
  var rowsDef = [
    ['出賽', 'matches_played', '場'], ['總得分', 'points', ''], ['每局得分', 'points_per_set', ''], ['每局得分', 'per_set', ''], ['單場最高', 'high_points', '分'],
    ['攻擊得分', 'attack_points', ''], ['攔網得分', 'block_points', ''], ['發球得分', 'serve_points', ''],
    ['接發到位', 'reception_excellent', ''], ['防守到位', 'dig_excellent', ''], ['成功率', 'success_rate', '']
  ];
  var usedLabels = {};
  var rows = rowsDef.filter(function (r) {
    if (p.stats[r[1]] === null || p.stats[r[1]] === undefined || usedLabels[r[0]]) return false;
    usedLabels[r[0]] = true; // 每局得分兩種名字只放一次
    return true;
  }).map(function (r) {
    var v = p.stats[r[1]];
    var shown = r[1] === 'success_rate' ? rateFmt(v) : statFmt(v) + (r[2] ? ' ' + r[2] : '');
    return cardRow(r[0], shown);
  });
  var tip = rank === 1 ? '目前得分王。二十七樓幫你留了一張沙發。'
    : rank > 0 && rank <= 5 ? '得分前五。很強，強到可以不用洗碗。'
      : '每一分都算數，包括你看比賽的那一分。';
  return playersFooter(hiddenCard(
    p.name + '（' + p.team + (p.position ? '・' + p.position : '') + '）總得分 ' + statFmt(p.stats.points) + (rank ? '，得分第 ' + rank + ' 名' : ''),
    'VOLLEYBALL', '排球・球員', [
      { type: 'text', text: p.name, size: 'xl', color: COLOR.ink, margin: 'lg', wrap: true },
      { type: 'text', text: p.team + (p.position ? '・' + p.position : '') + (rank ? '・得分第 ' + rank + ' 名' : ''), size: 'xs', color: COLOR.text, margin: 'xs', wrap: true },
      cardLine()
    ].concat(rows.length ? rows : [{ type: 'text', text: '還沒有數據', size: 'sm', color: COLOR.text, margin: 'md' }]).concat([cardTip(tip)])), '/players/' + p.slug);
}

function replyVolleyTeamPlayers(team, quiet) {
  var points = VOLLEY_CATEGORIES[0];
  var list = fetchTpvlPlayers(points);
  if (!list) return quiet ? null : '排球球員數據讀不到，官網可能在休息（或改版了）。';
  var mine = volleyRank(list.filter(function (p) { return p.team === team; }), 'points').slice(0, 5);
  if (!mine.length) return quiet ? null : tpvlShort(team) + '還沒有球員數據，可能賽季還沒開始。';
  var rows = mine.map(function (p, i) {
    return playerRowBox(i, p, statFmt(p.stats.points), perSet(p) !== null ? '每局 ' + statFmt(perSet(p)) : '');
  });
  return playersFooter(hiddenCard(
    team + '得分前' + mine.length + '名：' + mine.map(function (p) { return p.name + ' ' + statFmt(p.stats.points); }).join('、'),
    'VOLLEYBALL', '排球・' + tpvlShort(team) + '球員', [
      { type: 'text', text: team + '・得分', size: 'xs', color: COLOR.accent, margin: 'lg' }
    ].concat(rows).concat([cardTip(mine[0].name + '是隊上的得分擔當。其他人也很努力，只是比較低調。')])));
}

// 除錯用：印出球員數據頁實際有哪些欄位，給 Claude 看（官網的欄位名稱跟開源專案寫的不一樣時用）
// 在編輯器選這個函式按「執行」，把執行記錄整段貼回來
function debugTpvlPlayers() {
  ['points', 'block_points', 'setting', 'reception'].forEach(function (m) {
    try {
      var payload = tpvlPayload('/stats/players?m=' + m + '&sort=' + m + '&order=desc');
      var counts = {};
      var re = /"data-field":"([^"]+)"/g, x;
      while ((x = re.exec(payload))) counts[x[1]] = (counts[x[1]] || 0) + 1;
      var tax = {};
      var re2 = /"data-taxonomy":"([^"]+)"/g;
      while ((x = re2.exec(payload))) tax[x[1]] = (tax[x[1]] || 0) + 1;
      var first = payload.indexOf('"data-field":"player"');
      console.log('m=' + m + '｜payload ' + payload.length + ' 字｜data-field：' + JSON.stringify(counts) + '｜data-taxonomy：' + JSON.stringify(tax));
      console.log('m=' + m + '｜第一位球員附近：' + payload.slice(Math.max(0, first - 300), first + 2200));
    } catch (err) {
      console.log('m=' + m + ' 讀取失敗：' + err);
    }
  });
}

// 除錯用（第二輪）：找出攔網、舉球這些數字到底在哪個網址
// 印出排行頁裡所有 /stats/players?... 連結、欄位的 class（tp-c-xxx）、再抓第一位球員的個人頁看有哪些欄位
function debugTpvlLinks() {
  try {
    var payload = tpvlPayload('/stats/players');
    var links = {}, cols = {}, x;
    var re = /"href":"(\/stats\/[^"]*)"/g;
    while ((x = re.exec(payload))) links[x[1]] = (links[x[1]] || 0) + 1;
    var re2 = /tp-c-([a-z_0-9]+)/g;
    while ((x = re2.exec(payload))) cols[x[1]] = (cols[x[1]] || 0) + 1;
    console.log('排行頁連結：' + JSON.stringify(Object.keys(links)));
    console.log('欄位 class：' + JSON.stringify(cols));
    var tabs = payload.match(/"children":"(攔網|發球|接發|防守|舉球|攻擊)[^"]*"/g);
    console.log('分頁文字：' + JSON.stringify(tabs));
    var at = payload.search(/攔網/);
    if (at !== -1) console.log('「攔網」附近：' + payload.slice(Math.max(0, at - 600), at + 400));
    var slug = (payload.match(/"data-field":"player","data-value":"([^"]+)"/) || [])[1];
    if (slug) {
      var pp = tpvlPayload('/players/' + slug);
      var counts = {};
      var re3 = /"data-field":"([^"]+)"/g;
      while ((x = re3.exec(pp))) counts[x[1]] = (counts[x[1]] || 0) + 1;
      console.log('球員頁 /players/' + slug + '｜' + pp.length + ' 字｜data-field：' + JSON.stringify(counts));
      var b = pp.search(/攔網|block/);
      if (b !== -1) console.log('球員頁「攔網」附近：' + pp.slice(Math.max(0, b - 400), b + 1200));
    }
  } catch (err) {
    console.log('讀取失敗：' + err);
  }
}

// 在編輯器選這個函式按「執行」，確認外面的來源都抓得到（看「執行記錄」）
function testHiddenSources() {
  CacheService.getScriptCache().removeAll(['air', 'holidays', 'oil', 'stock:2330', 'stock:6488', 'tpvl:matches', 'tpvl:standings',
    'tpvl:players:points', 'tpvl:players:block', 'tpvl:players:setting']);
  var ps = fetchTpvlPlayers(VOLLEY_CATEGORIES[0]);
  console.log('排球球員（得分）', ps ? ps.length + ' 位，第一位 ' + JSON.stringify(ps[0]) : '抓不到');
  [2, 6].forEach(function (i) { // 攔網、舉球
    var c = VOLLEY_CATEGORIES[i];
    var st = fetchTpvlPlayers(c);
    var keys = {};
    (st || []).forEach(function (p) { Object.keys(p.stats).forEach(function (k) { keys[k] = (keys[k] || 0) + 1; }); });
    console.log('排球球員（' + c.title + '）', st ? st.length + ' 位，用欄位 ' + leaderField(st, c) + '，欄位 ' + JSON.stringify(keys) + '，前兩位 ' + JSON.stringify(st.slice(0, 2)) : '抓不到');
  });
  var vb = fetchTpvlMatches();
  console.log('排球賽程', vb ? vb.length + ' 場，前三場 ' + JSON.stringify(vb.slice(0, 3)) : '抓不到');
  console.log('排球戰績', JSON.stringify(fetchTpvlStandings()));
  console.log('股價（上市）', JSON.stringify(lookupStock('2330')));
  console.log('股價（上櫃）', JSON.stringify(lookupStock('6488')));
  console.log('狗', JSON.stringify(replyDog()));
  console.log('貓', JSON.stringify(replyCat()));
  console.log('油價', JSON.stringify(fetchOil()));
  console.log('空氣', JSON.stringify(fetchAir()));
  var cal = fetchHolidays();
  console.log('行事曆', cal ? '抓到了，資料到 ' + cal.last + '，放假 ' + Object.keys(cal.off).length + ' 天' : '抓不到');
  console.log('月相', moonPhaseOn(todayStr()), '農曆' + lunarDay(todayStr()), '節氣', JSON.stringify(findSolarTerm(todayStr(), -1)));
  console.log('日出日落', formatTime(sunEvent(todayStr(), 90.833, true)), formatTime(sunEvent(todayStr(), 90.833, false)));
}

// 以前藏起來的指令現在都寫進「說明」了，有人來找彩蛋就給他說明
function replySecrets() {
  return '已經沒有藏了，全部都在這裡。\n\n' + replyHelp();
}

// --- 吃什麼（不用網路，神明幫你抽） ---
// 「吃什麼」照現在幾點挑早餐／午餐／下午茶／晚餐／宵夜；後面可以接餐別（宵夜、甜點…）和「不要火鍋」「火鍋以外」。
// 群組裡「吃什麼都好啦我隨便」這種長句不是在問 bot，就不回。

var EAT_MENUS = {
  '早餐': ['蛋餅', '蘿蔔糕加蛋', '飯糰', '燒餅油條', '鐵板麵', '鹹豆漿', '火腿蛋吐司', '小籠包', '水煎包', '肉粥', '厚片吐司', '大冰奶配什麼都好'],
  '午餐': ['雞腿便當', '排骨飯', '牛肉麵', '滷肉飯', '鍋燒意麵', '炒飯', '水餃', '自助餐', '拉麵', '咖哩飯', '丼飯', '越南河粉', '麻醬涼麵', '海南雞飯', '酸辣粉', '健康餐盒'],
  '下午茶': ['雞排', '豆花', '車輪餅', '珍珠奶茶', '地瓜球', '雞蛋糕', '鬆餅', '蔥油餅', '紅豆餅', '剉冰'],
  '晚餐': ['火鍋', '燒肉', '熱炒', '麻辣鍋', '羊肉爐', '薑母鴨', '牛排', '披薩', '韓式炸雞', '泰式料理', '壽司', '義大利麵', '港式燒臘', '居酒屋', '印度咖哩', '牛肉麵', '丼飯'],
  '宵夜': ['鹹酥雞', '滷味', '泡麵加蛋', '永和豆漿', '清粥小菜', '麥當勞', '烤肉串', '臭豆腐', '超商關東煮', '鍋貼', '沙茶炒麵', '雞排'],
  '甜點': ['豆花', '芒果冰', '布丁', '蛋塔', '冰淇淋', '仙草', '湯圓', '舒芙蕾', '鬆餅', '車輪餅']
};
var EAT_WORDS = { '早餐': '早餐', '早午餐': '早餐', '午餐': '午餐', '中餐': '午餐', '中午': '午餐', '下午茶': '下午茶', '點心': '下午茶',
  '晚餐': '晚餐', '晚上': '晚餐', '宵夜': '宵夜', '消夜': '宵夜', '半夜': '宵夜', '甜點': '甜點', '甜的': '甜點' };
var EAT_TIPS = ['神明抽的，不要問我。', '抽到就吃，不准重抽。（可以重抽）', '這不是建議，是命運。', '二十七樓不負責結帳。',
  '跟上次一樣也沒關係，人生本來就一直重複。', '吃飽了，才有力氣決定下一餐。', '先吃再說，減肥明天的事。', '分帳的事，吃完再說。'];

function eatMealNow() {
  var h = Number(Utilities.formatDate(new Date(), 'Asia/Taipei', 'H'));
  return h >= 5 && h < 10 ? '早餐' : h < 14 && h >= 10 ? '午餐' : h >= 14 && h < 17 ? '下午茶' : h >= 17 && h < 21 ? '晚餐' : '宵夜';
}

function replyEat(arg, source) {
  var rest = String(arg || '').replace(/^[:：\s]+/, '');
  var meal = null;
  Object.keys(EAT_WORDS).sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
    if (!meal && rest.indexOf(w) !== -1) { meal = EAT_WORDS[w]; rest = rest.replace(w, ' '); }
  });
  var bans = [];
  rest = rest.replace(/(?:不要|不想吃|不吃)\s*([^\s，,、。]+)/g, function (m, x) { bans.push(x); return ' '; })
    .replace(/([^\s，,、。]+?)\s*以外/g, function (m, x) { bans.push(x); return ' '; });
  var leftover = rest.replace(/[\s，,、。!！?？~～好呢啊啦了的勒咧]/g, '');
  if (source && source.type !== 'user' && leftover.length > 4) return null;

  meal = meal || eatMealNow();
  var pool = EAT_MENUS[meal].filter(function (f) { return !bans.some(function (b) { return f.indexOf(b) !== -1 || b.indexOf(f) !== -1; }); });
  if (!pool.length) return '這個不要、那個也不要，那就喝水吧。';
  var food = pool[Math.floor(Math.random() * pool.length)];
  var tip = food === '布丁' ? '這次記得留一個給別人。' : food === '丼飯' ? '二十七樓的招牌，不吃說不過去。' : EAT_TIPS[Math.floor(Math.random() * EAT_TIPS.length)];

  var card = hiddenCard(meal + '吃' + food + '。' + tip, 'EAT', '吃什麼', [
    cardBig(food),
    cardSub(meal + (bans.length ? '・不要' + bans.join('、') : '')),
    cardTip(tip)
  ]);
  var again = ('吃什麼 ' + meal + (bans.length ? ' 不要' + bans.join(' 不要') : '')).slice(0, 300);
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = {
    type: 'box', layout: 'vertical', paddingTop: '0px',
    contents: [{ type: 'button', style: 'link', color: COLOR.accent, height: 'sm', action: { type: 'message', label: '再抽一次', text: again } }]
  };
  return card;
}

// --- 喝什麼（不用網路，神明幫你點飲料） ---
// 先照時間挑一類（早上咖啡豆漿多、晚上才有酒），再挑一杯，最後照那一類的規矩配甜度、冰塊、加料、大小。
// 名字後面的 # 是限制：#熱 只能熱的、#冰 只能冰的、#冷熱 只有冰跟熱、#料 已經有料不再加。
// 後面可以接種類（咖啡、奶茶、果汁、古早味、超商、酒…）、熱的／冰的、無糖，和「不要珍珠」「咖啡以外」。
// 天氣有快取的話（有人剛問過「天氣」）冷天多給熱的、熱天多給冰的，不另外抓網路。

var DRINK_KINDS = [
  { key: 'tea', name: '手搖純茶', opt: 'shake', items: ['紅茶', '綠茶', '青茶', '烏龍茶', '四季春', '金萱', '翡翠綠茶', '阿薩姆紅茶', '鐵觀音', '東方美人',
    '蜜香紅茶', '高山青', '碧螺春', '文山包種', '桂花烏龍', '茉莉綠茶', '玄米煎茶', '焙茶', '白桃烏龍', '荔枝紅茶', '伯爵紅茶', '炭焙烏龍',
    '冬片仙', '日月潭紅玉', '蕎麥茶#冷熱', '黃金烏龍', '錫蘭紅茶', '大麥紅茶', '梔子花綠茶', '春烏龍'] },
  { key: 'milk', name: '奶茶', opt: 'shake', items: ['珍珠奶茶#料', '波霸奶茶#料', '奶茶', '鐵觀音奶茶', '伯爵奶茶', '阿薩姆奶茶', '四季春奶茶', '烏龍奶茶',
    '紅茶拿鐵', '烏龍拿鐵', '焙茶拿鐵', '抹茶拿鐵', '鐵觀音拿鐵', '黑糖珍珠鮮奶#料', '芋頭鮮奶', '紫米鮮奶', '可可芭蕾', '阿華田', '厚奶茶',
    '泰式奶茶#冰', '港式奶茶#冷熱', '鴛鴦奶茶#冷熱', '粉粿奶茶#料', '仙草凍奶茶#料', '布丁奶茶#料', '椰香奶茶', '黑糖鮮奶', '桂花奶茶',
    '玫瑰奶茶', '杏仁奶茶', '奶綠', '茉香奶綠', '蜜香奶茶', '大麥奶茶', '奶蓋綠茶#料'] },
  { key: 'fruit', name: '果茶', opt: 'fruit', items: ['百香綠茶', '百香雙響炮#料', '柳橙綠茶', '葡萄柚綠茶', '檸檬綠茶', '檸檬紅茶', '金桔檸檬', '多多綠茶',
    '冬瓜檸檬', '蜂蜜檸檬#冷熱', '鳳梨冰茶', '芒果綠茶', '荔枝烏龍', '水蜜桃紅茶', '草莓果粒茶', '柚子茶#冷熱', '梅子綠茶', '蔓越莓綠茶', '青梅冰茶',
    '甘蔗青茶', '楊枝甘露#料', '鮮榨柳橙綠', '檸檬多多', '芭樂綠茶', '紅柚翡翠', '香橙烏龍', '奇異果綠茶', '桑椹烏龍', '洛神烏梅茶', '一顆檸檬綠'] },
  { key: 'special', name: '特調', opt: 'shake', items: ['芝士奶蓋四季春#料', '海鹽奶蓋紅茶#料', '黑糖奶霜鐵觀音#料', '冬瓜奶蓋#料', '杏仁凍奶茶#料',
    '布蕾奶茶#料', '奧利奧奶茶#料', '黑糖粉粿鮮奶#料', '手炒黑糖鮮奶', '芋泥波波鮮奶#料', '冬瓜青茶', '冬瓜鮮奶', '仙草凍飲#料', '愛玉檸檬#料',
    '紅豆鮮奶#料', '綠豆沙牛奶#冰', '雪花冰沙奶茶#冰', '燕麥奶茶#料', '黑芝麻鮮奶', '桂圓紅棗鮮奶#冷熱', '焦糖奶茶', '蜂蜜鮮奶#冷熱'] },
  { key: 'coffee', name: '咖啡', opt: 'coffee', items: ['美式', '拿鐵', '卡布奇諾#冷熱', '澳白#熱', '摩卡', '焦糖瑪奇朵', '冰滴咖啡#冰', '手沖耶加雪菲',
    '西西里咖啡#冰', '燕麥拿鐵', '黑糖拿鐵', '海鹽焦糖拿鐵', '義式濃縮#熱', '阿芙佳朵#冰', '越南滴漏#冷熱', '鴛鴦咖啡#冷熱', '柳橙美式#冰',
    '氣泡美式#冰', '椰子美式#冰', '冷萃咖啡#冰', '手沖藝伎', '榛果拿鐵', '香草拿鐵', '肉桂拿鐵#冷熱', '黑糖燕麥拿鐵', '咖啡牛奶#冰', '濃縮通寧#冰',
    '超商大杯美式', '超商大杯拿鐵', '加了三份濃縮的美式'] },
  { key: 'juice', name: '果汁・冰沙', opt: 'juice', items: ['西瓜汁', '木瓜牛奶', '芒果冰沙', '奇異果汁', '鳳梨汁', '柳橙汁', '芭樂汁', '蘋果牛奶',
    '香蕉牛奶', '酪梨牛奶', '綜合果汁', '火龍果冰沙', '草莓牛奶', '藍莓優格冰沙', '番茄汁', '胡蘿蔔汁', '蓮霧汁', '葡萄汁', '檸檬汁',
    '百香果汁', '鳳梨苦瓜汁', '精力湯', '香蕉巧克力冰沙', '芒果優格', '荔枝冰沙', '紅心芭樂牛奶', '哈密瓜牛奶', '西瓜鳳梨', '水蜜桃冰沙'] },
  { key: 'old', name: '古早味', opt: 'old', items: ['青草茶#冰', '冬瓜茶#冰', '楊桃汁#冰', '酸梅湯#冰', '杏仁茶#冷熱', '豆漿#冷熱', '米漿#冷熱', '仙草蜜#冰',
    '黑豆漿#冷熱', '麥茶#冰', '紅茶牛奶#冰', '桂圓紅棗茶#熱', '老薑茶#熱', '黑糖薑茶#熱', '菊花茶#冷熱', '洛神花茶#冷熱', '決明子茶#冰', '苦茶#熱',
    '蘆筍汁#冰', '甘蔗汁#冰', '花生湯#熱', '燒仙草#熱', '熱豆花水#熱', '鹹豆漿#熱', '紅豆湯#熱', '綠豆湯#冰', '黑糖粉圓冰#冰', '檸檬愛玉#冰',
    '酸梅汁加冰塊#冰', '麵茶#熱', '四物飲#冷熱'] },
  { key: 'store', name: '超商', opt: 'store', items: ['麥香紅茶', '麥香奶茶', '麥香綠茶', '蜜豆奶', '養樂多', '罐裝咖啡', '陽光豆漿', '果菜汁', '舒跑',
    '寶礦力', '沙士', '蘋果西打', '可爾必思', '御茶園', '茶裏王', '純喫茶', '午後紅茶', '鮮奶', '保久乳', '維他露P', '彈珠汽水', '運動飲料',
    '可樂', '雪碧', '椰子水', '燕麥奶', '巧克力牛奶', '黑麥汁', '芒果青', '冬瓜茶鋁箔包', '統一布丁奶茶#料'] },
  { key: 'bar', name: '酒', opt: 'bar', items: ['台啤十八天', '金牌台啤', '水果啤酒', '梅酒', '檸檬沙瓦', '高球', '紅酒', '白酒', '清酒', '燒酎', '高粱',
    '威士忌', '琴通寧', '莫西多', '長島冰茶', '自由古巴', '螺絲起子', '柚子酒', '馬格利', '米酒加養樂多', '精釀啤酒', '香檳', '熱紅酒#熱', '啤酒塔',
    '一杯就倒的那種'] },
  { key: 'water', name: '水', opt: 'water', items: ['白開水', '溫開水#熱', '熱水#熱', '冰水#冰', '氣泡水#冰', '檸檬水', '鹽水（不是）'] }
];
// 每一類的權重：照時段調，酒只有晚上、或指定「酒」才會出現；水很少，但神明偶爾會覺得你需要水
var DRINK_WEIGHTS = {
  morning: { tea: 2, milk: 3, fruit: 1, special: 1, coffee: 5, juice: 2, old: 4, store: 2, bar: 0, water: 0.3 },
  day: { tea: 4, milk: 4, fruit: 4, special: 3, coffee: 3, juice: 3, old: 2, store: 1, bar: 0, water: 0.3 },
  night: { tea: 3, milk: 3, fruit: 3, special: 2, coffee: 1, juice: 2, old: 2, store: 1.5, bar: 2, water: 0.3 },
  late: { tea: 1, milk: 2, fruit: 1, special: 1, coffee: 0.5, juice: 1, old: 2, store: 3, bar: 3, water: 0.5 }
};
var DRINK_WORDS = { '手搖': ['tea', 'milk', 'fruit', 'special'], '純茶': ['tea'], '茶': ['tea', 'fruit'], '奶茶': ['milk'], '鮮奶': ['milk', 'special'], '拿鐵': ['milk', 'coffee'],
  '果茶': ['fruit'], '特調': ['special'], '奶蓋': ['special'], '咖啡': ['coffee'], '提神': ['coffee', 'tea'], '果汁': ['juice'], '冰沙': ['juice'],
  '水果': ['juice', 'fruit'], '古早味': ['old'], '傳統': ['old'], '超商': ['store'], '便利商店': ['store'], '小七': ['store'], '全家': ['store'],
  '酒': ['bar'], '喝酒': ['bar'], '啤酒': ['bar'], '調酒': ['bar'], '微醺': ['bar'], '水': ['water'] };
var DRINK_SUGAR = ['無糖', '一分糖', '微糖', '半糖', '少糖', '正常糖'];
var DRINK_ICE = ['去冰', '微冰', '少冰', '正常冰'];
var DRINK_HOT = ['溫', '熱'];
var DRINK_TOPPINGS = ['珍珠', '波霸', '小珍珠', '白玉珍珠', '黑糖珍珠', '椰果', '仙草凍', '布丁', '芋圓', '地瓜圓', '粉粿', '寒天晶球', '蘆薈', '愛玉',
  '茶凍', '咖啡凍', '紅豆', '芋泥', '奶霜', '芝士奶蓋', '杏仁凍', '燕麥', '蒟蒻', '桂花凍', '西米露', '粉條', '綠豆', '黑糖粉粿', '珍珠＋椰果（QQ）'];
var DRINK_COFFEE_ADD = ['加一份濃縮', '換燕麥奶', '換豆奶', '加香草糖漿', '加焦糖醬', '加榛果糖漿', '加奶泡', '換低咖啡因', '多加奶', '少奶'];
var DRINK_BAR_ADD = ['加冰塊', '不加冰', '加檸檬', '一杯就好', '兩杯起跳', '小酌', '乾杯', '配鹹酥雞', '配滷味'];
var DRINK_TIPS = ['神明點的，不要問我。', '不要再看菜單了，就這杯。', '甜度冰塊是神明決定的，店員問就照念。', '二十七樓不負責結帳。',
  '喝完記得回收，杯子跟吸管分開。', '點錯了也是一種緣分。', '多喝水沒事，多喝這杯也沒事。', '這不是建議，是命運。',
  '排隊太久就換一家，神明不會怪你。', '幫隔壁那個也點一杯吧。', '喝完再抽一杯是不行的，你會睡不著。'];
var DRINK_SPECIAL_TIPS = {
  '珍珠奶茶': '台灣之光，不用解釋。', '波霸奶茶': '珍珠的大哥，吸的時候小心噎到。', '白開水': '神明說你需要水。', '溫開水': '多喝溫開水，什麼病都會好（不會）。',
  '熱水': '神明覺得你需要熱水，不要問為什麼。', '鹽水（不是）': '神明開玩笑的，去喝點正常的。', '一杯就倒的那種': '酒量就是一杯，這樣很好，省錢。',
  '加了三份濃縮的美式': '今晚就是你跟天花板的事了。', '米酒加養樂多': '台灣人才懂的調酒，不要跟外國人解釋。', '苦茶': '人生已經夠苦了，你確定？（確定）',
  '四物飲': '喝了不會變漂亮，但神明說可以。', '精力湯': '健康的味道，喝完一整天都在打嗝。', '鹹豆漿': '這是喝的還是吃的？是喝的，用湯匙喝。'
};

function drinkPart() {
  var h = Number(Utilities.formatDate(new Date(), 'Asia/Taipei', 'H'));
  return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 18 ? 'day' : h >= 18 && h < 23 ? 'night' : 'late';
}

// 天氣快取裡的氣溫（有人剛問過「天氣」才有），沒有就 null，不另外抓
function drinkTemp() {
  try {
    var c = CacheService.getScriptCache().get('weather');
    var t = c && JSON.parse(c).current && JSON.parse(c).current.temperature_2m;
    return typeof t === 'number' ? t : null;
  } catch (err) { return null; }
}

function pickOne(list) { return list[Math.floor(Math.random() * list.length)]; }

function pickWeighted(pairs) {
  var sum = pairs.reduce(function (s, p) { return s + p[1]; }, 0);
  var r = Math.random() * sum;
  for (var i = 0; i < pairs.length; i++) { r -= pairs[i][1]; if (r < 0) return pairs[i][0]; }
  return pairs[pairs.length - 1][0];
}

function drinkName(item) { return item.split('#')[0]; }
function drinkRule(item) { return item.split('#')[1] || ''; }

// 這杯能不能冰、能不能熱
function drinkCan(kind, item, want) {
  var rule = drinkRule(item);
  if (want === 'hot') {
    if (rule === '冰') return false;
    if (rule === '熱' || rule === '冷熱') return true;
    return kind.opt === 'shake' || kind.opt === 'coffee' || kind.opt === 'water' || (kind.opt === 'fruit' && /檸檬|柚子|金桔/.test(item));
  }
  if (want === 'cold') return rule !== '熱';
  return true;
}

// 配甜度、冰塊、加料、大小，回傳 ['大杯', '半糖', '少冰', '加珍珠'] 這樣的一串
function drinkOptions(kind, item, f, temp) {
  var rule = drinkRule(item), name = drinkName(item);
  var hotOk = drinkCan(kind, item, 'hot'), coldOk = drinkCan(kind, item, 'cold');
  // 冷熱：指定的照指定，不然看天氣，再不然大多數冰的
  var pHot = rule === '熱' ? 1 : !hotOk ? 0 : f.temp === 'hot' ? 1 : f.temp === 'cold' ? 0 : temp == null ? 0.2 : temp < 16 ? 0.7 : temp < 21 ? 0.4 : temp > 29 ? 0.05 : 0.2;
  if (!coldOk) pHot = 1;
  var hot = Math.random() < pHot;
  var out = [];
  var ICE = f.noIce ? ['去冰'] : DRINK_ICE;
  if (kind.opt === 'shake' || kind.opt === 'fruit') {
    out.push(Math.random() < 0.55 ? '大杯' : '中杯');
    var sugars = kind.opt === 'fruit' ? DRINK_SUGAR.slice(1) : DRINK_SUGAR;
    out.push(f.sugarFree ? '無糖' : pickOne(sugars));
    out.push(hot ? pickOne(DRINK_HOT) : pickOne(rule === '冰' ? ICE : ICE.concat(['常溫'])));
    var tops = DRINK_TOPPINGS.filter(function (t) {
      return name.indexOf(t) === -1 && !f.bans.some(function (b) { return t.indexOf(b) !== -1; }) && !(f.sugarFree && /黑糖|布丁|芋泥|西米露/.test(t));
    });
    var n = rule === '料' ? (Math.random() < 0.2 ? 1 : 0) : pickWeighted([[0, 3], [1, 4], [2, 2], [3, 0.5]]);
    for (var i = 0; i < n && tops.length; i++) out.push('加' + tops.splice(Math.floor(Math.random() * tops.length), 1)[0]);
  } else if (kind.opt === 'coffee') {
    if (rule !== '熱' || Math.random() < 0.5) out.push(Math.random() < 0.5 ? '大杯' : '中杯');
    out.push(hot ? '熱' : f.noIce ? '去冰' : pickOne(['正常冰', '少冰', '去冰']));
    out.push(f.sugarFree ? '無糖' : pickWeighted([['無糖', 4], ['微糖', 2], ['半糖', 2], ['正常糖', 1]]));
    if (Math.random() < 0.45) out.push(pickOne(DRINK_COFFEE_ADD.filter(function (a) { return !(name.indexOf('燕麥') !== -1 && a === '換燕麥奶'); })));
  } else if (kind.opt === 'juice') {
    out.push(Math.random() < 0.5 ? '大杯' : '中杯');
    if (name.indexOf('冰沙') === -1) out.push(f.noIce ? '去冰' : pickOne(['正常冰', '少冰', '去冰']));
    out.push(f.sugarFree ? '不加糖' : pickOne(['不加糖', '微糖', '正常']));
    if (Math.random() < 0.25) out.push(pickOne(['加椰果', '加蘆薈', '加寒天', '加優格', '加蜂蜜', '加檸檬']));
  } else if (kind.opt === 'old') {
    out.push(hot ? '熱的' : f.noIce ? '去冰' : pickOne(['冰的', '少冰', '去冰']));
    if (/豆漿|米漿|杏仁茶|麥茶|冬瓜茶|紅茶牛奶/.test(name)) out.push(f.sugarFree ? '無糖' : pickOne(['無糖', '微糖', '半糖', '正常甜']));
    if (Math.random() < 0.3) out.push(pickOne(['大杯', '一大壺', '外帶一袋（綁吸管那種）', '小杯']));
  } else if (kind.opt === 'store') {
    out.push(pickOne(['冰的', '冰的', '常溫']));
    if (Math.random() < 0.35) out.push(pickOne(['第二件六折', '買一送一', '集點貼紙記得拿', '大瓶的', '鋁箔包', '兩瓶']));
  } else if (kind.opt === 'bar') {
    out.push(hot ? '熱的' : pickOne(DRINK_BAR_ADD));
  } else if (kind.opt === 'water') {
    out.push(hot ? pickOne(['溫的', '熱的', '溫溫的一大杯']) : pickOne(['一大杯', '小口小口喝', '一口氣喝完', '加片檸檬']));
  }
  return { opts: out, hot: hot };
}

function replyDrink(arg, source) {
  var rest = String(arg || '').replace(/^[:：\s]+/, '');
  var f = { kinds: null, temp: null, sugarFree: false, noIce: false, bans: [] };
  // 甜度、冰塊的說法先認掉，不然「不要糖」「不要冰」會被當成不要某種飲料
  if (/無糖|不要甜|不甜|不加糖|不要糖|健康/.test(rest)) { f.sugarFree = true; rest = rest.replace(/無糖|不要甜|不甜|不加糖|不要糖|健康/g, ' '); }
  if (/去冰|不要冰(?![水沙])|不加冰/.test(rest)) { f.noIce = true; rest = rest.replace(/去冰|不要冰(?![水沙])|不加冰/g, ' '); }
  rest = rest.replace(/(?:不要|不想喝|不喝|不加)\s*([^\s，,、。]+)/g, function (m, x) { f.bans.push(x); return ' '; })
    .replace(/([^\s，,、。]+?)\s*以外/g, function (m, x) { f.bans.push(x); return ' '; });
  if (/熱的|熱飲|熱|暖|溫的/.test(rest)) { f.temp = 'hot'; rest = rest.replace(/熱的|熱飲|熱|暖|溫的/g, ' '); }
  else if (/冰的|冰涼|涼的|冷飲|消暑/.test(rest)) { f.temp = 'cold'; rest = rest.replace(/冰的|冰涼|涼的|冷飲|消暑/g, ' '); }
  Object.keys(DRINK_WORDS).sort(function (a, b) { return b.length - a.length; }).forEach(function (w) {
    if (rest.indexOf(w) === -1) return;
    rest = rest.split(w).join(' ');
    f.kinds = (f.kinds || []).concat(DRINK_WORDS[w].filter(function (k) { return !(f.kinds || []).includes(k); }));
  });
  var leftover = rest.replace(/[\s，,、。!！?？~～好呢啊啦了的勒咧要點杯喝]/g, '');
  if (source && source.type !== 'user' && leftover.length > 4) return null;

  // 「不要咖啡」「不要酒」也能整類拿掉
  var banKinds = [];
  f.bans.forEach(function (b) { if (DRINK_WORDS[b]) banKinds = banKinds.concat(DRINK_WORDS[b]); });
  var part = drinkPart(), temp = drinkTemp();
  var pairs = [];
  DRINK_KINDS.forEach(function (kind) {
    if (f.kinds ? f.kinds.indexOf(kind.key) === -1 : banKinds.indexOf(kind.key) !== -1) return;
    var items = kind.items.filter(function (it) {
      var n = drinkName(it);
      if (f.bans.some(function (b) { return n.indexOf(b) !== -1; })) return false;
      if (f.temp && !drinkCan(kind, it, f.temp)) return false;
      if (f.sugarFree && /珍珠|波霸|黑糖|焦糖|可可|蜜|布丁|奧利奧|布蕾|芋泥|仙草蜜|酸梅|冬瓜|汽水|可樂|雪碧|西打|沙士|養樂多|多多|可爾必思|甘蔗|麥香|奶茶$/.test(n)) return false;
      return true;
    });
    var w = f.kinds ? 1 : DRINK_WEIGHTS[part][kind.key];
    if (items.length && w > 0) pairs.push([{ kind: kind, items: items }, w * Math.sqrt(items.length / 20)]);
  });
  if (!pairs.length) return '這個不要、那個也不要，那就喝白開水吧。';
  var got = pickWeighted(pairs);
  var item = pickOne(got.items), name = drinkName(item);
  var o = drinkOptions(got.kind, item, f, temp);

  var tip = DRINK_SPECIAL_TIPS[name] ||
    (got.kind.key === 'bar' ? pickOne(['喝酒不開車，開車不喝酒。', '喝完不要傳訊息給前任。', '二十七樓的電梯還記得你上次喝醉的樣子。', '乾杯之前先想好誰送誰回家。']) :
      got.kind.key === 'coffee' && (part === 'night' || part === 'late') ? '這個時間喝咖啡，今晚就是你跟天花板的事了。' :
      o.hot && temp != null && temp < 18 ? '外面' + Math.round(temp) + '度，捧著熱的比較好。' :
      !o.hot && temp != null && temp > 30 ? '外面' + Math.round(temp) + '度，冰的才是正義。' :
      o.opts.some(function (x) { return x === '正常糖'; }) ? '正常糖，今天就放過自己吧。' :
      pickOne(DRINK_TIPS));

  var card = hiddenCard(name + (o.opts.length ? '，' + o.opts.join('、') : '') + '。' + tip, 'DRINK', '喝什麼', [
    cardBig(name),
    cardSub(o.opts.join('・') || got.kind.name),
    cardSub(got.kind.name + (f.bans.length ? '・不要' + f.bans.join('、') : '')),
    cardTip(tip)
  ]);
  var words = (f.kinds ? Object.keys(DRINK_WORDS).filter(function (w) {
    return String(arg).indexOf(w) !== -1 && !Object.keys(DRINK_WORDS).some(function (v) { return v !== w && v.indexOf(w) !== -1 && String(arg).indexOf(v) !== -1; });
  }) : []);
  var again = ('喝什麼 ' + words.join(' ') + (f.temp === 'hot' ? ' 熱的' : f.temp === 'cold' ? ' 冰的' : '') + (f.sugarFree ? ' 無糖' : '') + (f.noIce ? ' 去冰' : '') +
    (f.bans.length ? ' 不要' + f.bans.join(' 不要') : '')).replace(/\s+/g, ' ').trim().slice(0, 300);
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = {
    type: 'box', layout: 'vertical', paddingTop: '0px',
    contents: [{ type: 'button', style: 'link', color: COLOR.accent, height: 'sm', action: { type: 'message', label: '再抽一杯', text: again } }]
  };
  return card;
}

// 總共可以抽出幾種不同的組合（給 testDrink() 印出來看，不影響回覆）
function drinkCombos() {
  var total = 0, tops = DRINK_TOPPINGS.length;
  var topCombos = 1 + tops + tops * (tops - 1) / 2 + tops * (tops - 1) * (tops - 2) / 6;
  DRINK_KINDS.forEach(function (kind) {
    kind.items.forEach(function (it) {
      var rule = drinkRule(it), temps = (drinkCan(kind, it, 'cold') ? 1 : 0) + (drinkCan(kind, it, 'hot') ? 1 : 0);
      if (kind.opt === 'shake' || kind.opt === 'fruit') total += 2 * (kind.opt === 'fruit' ? 5 : 6) * ((rule === '冰' ? 4 : 5) + (drinkCan(kind, it, 'hot') ? 2 : 0)) * (rule === '料' ? 1 + tops : topCombos);
      else if (kind.opt === 'coffee') total += 2 * 4 * temps * 2 * (1 + DRINK_COFFEE_ADD.length);
      else total += 10 * temps;
    });
  });
  return total;
}

// --- 匯率（臺灣銀行牌告匯率，CSV 不用金鑰） ---
// 一列一種外幣：幣別, 本行買入, 現金, 即期, 遠期…, 本行賣出, 現金, 即期, 遠期…（沒有現金的填 0）
// 「換外幣要付多少台幣」看本行賣出的現金價；沒有現金價的（瑞典幣這種）用即期。存 30 分鐘。

var FX_URL = 'https://rate.bot.com.tw/xrt/flcsv/0/day';
// 臺銀讀不到時的備援：ExchangeRate-API 的免費版（不用金鑰，一天更新一次，是國際參考價、不是銀行牌告）
var FX_BACKUP_URL = 'https://open.er-api.com/v6/latest/TWD';
var FX_FETCH_OPT = { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (DongBuLi LINE bot)', 'Accept': 'text/csv,*/*' } };
var FX_NAMES = [
  { code: 'JPY', name: '日圓', unit: 10000, words: ['日圓', '日幣', '日元', '日本', '円', 'JPY'] },
  { code: 'USD', name: '美金', unit: 100, words: ['美金', '美元', '美國', 'USD'] },
  { code: 'KRW', name: '韓元', unit: 10000, words: ['韓元', '韓幣', '韓國', 'KRW'] },
  { code: 'EUR', name: '歐元', unit: 100, words: ['歐元', '歐洲', 'EUR'] },
  { code: 'CNY', name: '人民幣', unit: 100, words: ['人民幣', '中國', 'RMB', 'CNY'] },
  { code: 'HKD', name: '港幣', unit: 100, words: ['港幣', '香港', 'HKD'] },
  { code: 'THB', name: '泰銖', unit: 1000, words: ['泰銖', '泰國', 'THB'] },
  { code: 'GBP', name: '英鎊', unit: 100, words: ['英鎊', '英國', 'GBP'] },
  { code: 'AUD', name: '澳幣', unit: 100, words: ['澳幣', '澳元', '澳洲', 'AUD'] },
  { code: 'SGD', name: '新加坡幣', unit: 100, words: ['新加坡', '新幣', 'SGD'] },
  { code: 'VND', name: '越南盾', unit: 100000, words: ['越南', 'VND'] },
  { code: 'CAD', name: '加幣', unit: 100, words: ['加幣', '加拿大', 'CAD'] },
  { code: 'NZD', name: '紐幣', unit: 100, words: ['紐幣', '紐西蘭', 'NZD'] },
  { code: 'MYR', name: '馬幣', unit: 100, words: ['馬幣', '令吉', '馬來西亞', 'MYR'] },
  { code: 'PHP', name: '菲律賓披索', unit: 1000, words: ['披索', '菲律賓', 'PHP'] },
  { code: 'IDR', name: '印尼盾', unit: 100000, words: ['印尼', 'IDR'] },
  { code: 'CHF', name: '瑞士法郎', unit: 100, words: ['瑞士', '法郎', 'CHF'] }
];
var FX_DEFAULT = ['JPY', 'USD', 'KRW', 'EUR', 'CNY', 'HKD', 'THB'];

function fxRates(csv) {
  var out = {};
  String(csv || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (line) {
    var c = line.split(',');
    var b = c.indexOf('本行買入'), s = c.indexOf('本行賣出');
    if (!/^[A-Z]{3}$/.test(c[0]) || b < 0 || s < 0) return;
    var n = function (i) { var v = parseFloat(c[i]); return isFinite(v) && v > 0 ? v : null; };
    out[c[0]] = { cashBuy: n(b + 1), spotBuy: n(b + 2), cashSell: n(s + 1), spotSell: n(s + 2) };
  });
  return out;
}

// 臺銀的牌告：讀到回 { rates }，讀不到回 { error: '原因' }
function fetchBotFx() {
  try {
    var res = UrlFetchApp.fetch(FX_URL, FX_FETCH_OPT);
    if (res.getResponseCode() !== 200) return { error: '臺銀回 ' + res.getResponseCode() };
    var rates = fxRates(res.getContentText('UTF-8'));
    if (!Object.keys(rates).length) rates = fxRates(res.getContentText('Big5'));  // 萬一編碼換了
    if (!Object.keys(rates).length) return { error: '臺銀的檔案解析不到（開頭：' + res.getContentText('UTF-8').slice(0, 80) + '）' };
    return { rates: rates };
  } catch (err) {
    return { error: '臺銀連不上：' + err };
  }
}

// 備援：國際參考價（1 台幣換多少外幣 → 倒過來變成 1 外幣多少台幣，買賣同價）
function fetchBackupFx() {
  try {
    var res = UrlFetchApp.fetch(FX_BACKUP_URL, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return { error: '備援回 ' + res.getResponseCode() };
    var j = JSON.parse(res.getContentText());
    if (j.result !== 'success' || !j.rates) return { error: '備援沒回匯率' };
    var out = {};
    FX_NAMES.forEach(function (f) {
      var v = Number(j.rates[f.code]);
      if (v > 0) out[f.code] = { cashBuy: null, spotBuy: 1 / v, cashSell: null, spotSell: 1 / v };
    });
    return Object.keys(out).length ? { rates: out } : { error: '備援解析不到' };
  } catch (err) {
    return { error: '備援連不上：' + err };
  }
}

function fetchFx() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('fx');
  if (cached) return JSON.parse(cached);
  var bot = fetchBotFx(), data = null;
  if (bot.rates) data = { at: Date.now(), rates: bot.rates, source: 'bot' };
  else {
    console.error('匯率：' + bot.error + '，改用備援');
    var bk = fetchBackupFx();
    if (bk.rates) data = { at: Date.now(), rates: bk.rates, source: 'backup' };
    else console.error('匯率備援也失敗：' + bk.error);
  }
  if (!data) return null;
  cache.put('fx', JSON.stringify(data), data.source === 'bot' ? 1800 : 3600);  // 用備援的話一小時後再試一次臺銀（臺銀擋 Google 的機器，回的是一頁網頁）
  return data;
}

// 在編輯器選這個按「執行」：看臺銀和備援讀不讀得到（執行紀錄會寫原因）
function testFx() {
  CacheService.getScriptCache().remove('fx');
  var bot = fetchBotFx();
  Logger.log('臺灣銀行：' + (bot.rates ? '讀得到 ' + Object.keys(bot.rates).length + ' 種幣，日圓現金賣出 ' + fxSell(bot.rates.JPY) : '讀不到，' + bot.error));
  var bk = fetchBackupFx();
  Logger.log('備援（國際參考價）：' + (bk.rates ? '讀得到 ' + Object.keys(bk.rates).length + ' 種幣，日圓 ' + fxSell(bk.rates.JPY) : '讀不到，' + bk.error));
}

function fxSell(r) { return r && (r.cashSell || r.spotSell); }
function fxBuy(r) { return r && (r.cashBuy || r.spotBuy); }
function fxRate(n) { return n >= 1 ? n.toFixed(3) : n >= 0.01 ? n.toFixed(4) : n.toFixed(5); }
function fxMoney(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function fxUnit(u) { return u >= 10000 ? (u / 10000) + ' 萬' : String(u); }

// 「3萬」「1.5萬」「5000」「2k」
function fxAmount(text) {
  var m = String(text).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(萬|千|k|K)?/);
  if (!m) return null;
  var v = parseFloat(m[1]) * (m[2] === '萬' ? 10000 : m[2] === '千' || m[2] === 'k' || m[2] === 'K' ? 1000 : 1);
  return v > 0 && v < 1e12 ? v : null;
}

function replyFx(arg) {
  var q = String(arg || '').replace(/^[:：\s]+/, '');
  var cur = null;
  FX_NAMES.forEach(function (f) { if (!cur && f.words.some(function (w) { return q.toUpperCase().indexOf(w.toUpperCase()) !== -1; })) cur = f; });
  var fx = fetchFx();
  if (!fx) return '臺灣銀行讀不到匯率。錢先放著，它不會跑掉。';
  var when = Utilities.formatDate(new Date(fx.at), 'Asia/Taipei', 'M/d HH:mm');
  var bk = fx.source === 'backup';  // 臺銀讀不到，用的是國際參考價

  if (!cur) {
    var rows = FX_DEFAULT.map(function (code) {
      var f = FX_NAMES.filter(function (x) { return x.code === code; })[0], r = fx.rates[code], sell = fxSell(r);
      if (!sell) return null;
      return {
        type: 'box', layout: 'horizontal', margin: 'md', contents: [
          { type: 'text', text: f.name, size: 'sm', color: COLOR.accent, flex: 3 },
          { type: 'text', text: fxRate(sell), size: 'sm', color: COLOR.ink, flex: 3, align: 'end' },
          { type: 'text', text: fxUnit(f.unit) + '≈$' + fxMoney(sell * f.unit), size: 'xs', color: COLOR.text, flex: 5, align: 'end', gravity: 'center' }
        ]
      };
    }).filter(Boolean);
    var jpy = fxSell(fx.rates.JPY);
    return hiddenCard('今天換外幣（' + (bk ? '國際參考價' : '臺銀現金賣出') + '）：' + FX_DEFAULT.map(function (c) { var r = fxSell(fx.rates[c]); return r ? c + ' ' + fxRate(r) : ''; }).join('、'),
      'FX', '匯率', [cardSub(bk ? '換一塊外幣大約多少台幣・國際參考價（臺銀今天讀不到）' : '換一塊外幣要付多少台幣・臺灣銀行現金賣出')].concat(rows).concat([
        cardLine(),
        cardTip(jpy && jpy < 0.21 ? '日圓還是很便宜。宜飛，宜回來帶伴手禮。' : '換之前先想想，二十七樓也很好玩。'),
        cardSub(when + (bk ? ' 的參考價・銀行實際會再貴一點' : ' 的牌告') + '・打「匯率 日圓 3萬」幫你算')
      ]));
  }

  var r = fx.rates[cur.code], sell = fxSell(r), buy = fxBuy(r);
  if (!sell) return (bk ? '今天查不到' : '臺灣銀行今天沒有') + cur.name + '的' + (bk ? '匯率。' : '牌告。');
  var amount = fxAmount(q.replace(new RegExp(cur.words.join('|'), 'i'), ' '));
  var toForeign = /台幣|臺幣|NT|TWD/i.test(q); // 「台幣5000 換日圓」：給台幣，算換得到多少外幣
  var big, sub;
  if (amount && toForeign) {
    big = fxMoney(amount / sell) + ' ' + cur.name;
    sub = '台幣 $' + fxMoney(amount) + ' 大約換得到';
  } else if (amount) {
    big = '$' + fxMoney(amount * sell);
    sub = fxMoney(amount) + ' ' + cur.name + ' 大約要付台幣';
  } else {
    big = fxUnit(cur.unit) + ' ≈ $' + fxMoney(sell * cur.unit);
    sub = fxUnit(cur.unit) + ' ' + cur.name + '大約要付台幣';
  }
  return hiddenCard(sub + ' ' + big + '（' + (bk ? '國際參考價 ' : '臺銀' + (r.cashSell ? '現金' : '即期') + '賣出 ') + fxRate(sell) + '）', 'FX', '匯率・' + cur.name, [
    cardBig(big),
    cardSub(sub),
    cardLine(),
    cardRow('換' + cur.name + (bk ? '（參考價）' : r.cashSell ? '現金' : '（即期）'), fxRate(sell)),
    !bk && r.spotSell && r.cashSell ? cardRow('換' + cur.name + '（即期）', fxRate(r.spotSell)) : null,
    !bk && buy ? cardRow('換回台幣', fxRate(buy)) : null,
    cardSub(when + (bk ? ' 國際參考價（臺銀讀不到）・銀行實際會再貴一點' : ' 臺灣銀行牌告・實際以銀行為準'))
  ].filter(Boolean));
}

// --- 分帳（老闆自己做的 LIFF，bot 只給連結） ---

function replySplit() {
  var card = hiddenCard('分帳在這裡：' + SPLIT_URL, 'SPLIT', '分帳', [
    cardBig('分帳・算'),
    cardSub('一起出去玩，錢的事交給它'),
    cardTip('朋友之間不談錢。要談的話，用這個談。')
  ]);
  card.contents.styles.footer = { backgroundColor: COLOR.bg };
  card.contents.footer = {
    type: 'box',
    layout: 'vertical',
    paddingTop: '0px',
    contents: [{
      type: 'button',
      style: 'primary',
      color: COLOR.ink,
      height: 'sm',
      action: { type: 'uri', label: '打開分帳', uri: SPLIT_URL }
    }]
  };
  return card;
}

// --- 其他 ---

function replyBooking() {
  return '訂房在網站上：\n' + SITE_URL + '\n\n多人訂房可以「發票給同學」，大家各領一張入住券。';
}

function replyHelp() {
  return '丼步喱・絆 聽得懂這些：\n\n' +
    '【二十七樓】\n' +
    '空房　接下來 30 天哪幾晚有人\n' +
    '訂房　網站連結\n\n' +
    '【問神明】\n' +
    '擲杯　後面可以接問題，例如「擲杯 今晚續攤嗎」\n' +
    '抽籤　抽一支今晚的運勢\n\n' +
    '【看天】\n' +
    '天氣　今天、明天的天氣\n' +
    '空氣　空氣品質和紫外線\n' +
    '夕陽　日出、日落、魔幻時刻\n' +
    '月亮　今晚的月相、農曆初幾\n' +
    '節氣　現在是什麼節氣\n\n' +
    '【過日子】\n' +
    '放假　下一個連假還有幾天\n' +
    '分帳　出去玩誰欠誰，打開就算（打記帳、拆帳、AA 也可以）\n' +
    '油價　這週的油價，下週漲還是跌\n' +
    '股　　收盤價，例如「股 2330」「股 台積電」\n' +
    '吃什麼　幫你決定這一餐，例如「吃什麼 宵夜」「吃什麼 不要火鍋」\n' +
    '喝什麼　幫你點一杯飲料，甜度冰塊加料都幫你決定，例如「喝什麼 咖啡」「喝什麼 熱的 無糖」「喝什麼 不要珍珠」\n' +
    '匯率　換外幣要多少台幣，例如「匯率 日圓」「匯率 日圓 3萬」「匯率 台幣5000 韓元」\n\n' +
    '【看排球】TPVL\n' +
    '排球　下一場、最近一場比分\n' +
    '排球 雲豹　一隊的賽程和勝敗（連莊、天鷹、伊斯特、可利也可以）\n' +
    '排球 戰績　五隊排名\n' +
    '排球 得分王　得分前五名（換成攔網、攻擊、發球、接發、防守、舉球就是其他排行）\n' +
    '排球 球員 名字　一位球員的數據\n' +
    '排球 雲豹 球員　隊上得分前五名\n\n' +
    '【沒有用】\n' +
    '狗、貓　隨機一張，只打一個字才會出現\n\n' +
    '其他的話，我也會回，只是回得沒什麼用。群組裡要 @我 才回。';
}

function welcomeText(type) {
  return (type === 'join' ? '二十七樓的神明來群組了。' : '歡迎來到丼步喱・絆。') + '\n\n' + replyHelp();
}

// --- 圖文選單（四個分頁） ---
// 上面一排分頁（二十七樓／看天／過日子／看排球），點了 LINE app 自己換成那一頁的選單（richmenuswitch），不經過 bot。
// 換分頁時 LINE 會送一個 postback 事件過來，doPost 只處理 message／follow／join，所以不會回話。
// 圖在網站上（line-bot/richmenu-*.png），改圖或改格子後在編輯器執行一次 setupRichMenus() 就會整組重建。
// 這不是寫入 Sheet、也不是推播：只是跟 LINE 說「選單長這樣」，跟在 Official Account Manager 按建立一樣。
// 不想用了：執行 removeRichMenus()，會回到 Official Account Manager 裡設定的那個選單。
// 每一格的順序跟圖一樣：上排左到右、下排左到右。

var RICH_MENU_VERSION = 5; // 換圖時加一，LINE 才不會拿到快取的舊圖
var RICH_MENUS = [
  { alias: 'dbl-27', tab: '二十七樓', bar: '選單・二十七樓', image: 'line-bot/richmenu-27.png', items: [
      { type: 'message', label: '空房', text: '空房' },
      { type: 'uri', label: '訂房', uri: SITE_URL },
      { type: 'message', label: '擲杯', text: '擲杯' },
      { type: 'message', label: '抽籤', text: '抽籤' },
      { type: 'uri', label: '小遊戲', uri: GAMES_URL },
      { type: 'message', label: '說明', text: '說明' }
    ] },
  { alias: 'dbl-sky', tab: '看天', bar: '選單・看天', image: 'line-bot/richmenu-sky.png', items: [
      { type: 'message', label: '天氣', text: '天氣' },
      { type: 'message', label: '空氣', text: '空氣' },
      { type: 'message', label: '夕陽', text: '夕陽' },
      { type: 'message', label: '月亮', text: '月亮' },
      { type: 'message', label: '節氣', text: '節氣' },
      { type: 'message', label: '放假', text: '放假' }
    ] },
  { alias: 'dbl-life', tab: '過日子', bar: '選單・過日子', image: 'line-bot/richmenu-life.png', items: [
      { type: 'message', label: '油價', text: '油價' },
      { type: 'message', label: '吃什麼', text: '吃什麼' },
      { type: 'message', label: '喝什麼', text: '喝什麼' },
      { type: 'uri', label: '分帳', uri: SPLIT_URL },
      { type: 'message', label: '狗狗', text: '狗' },
      { type: 'message', label: '貓咪', text: '貓' }
    ] },
  { alias: 'dbl-volley', tab: '看排球', bar: '選單・看排球', image: 'line-bot/richmenu-volley.png', items: [
      { type: 'message', label: '比分', text: '排球' },
      { type: 'message', label: '戰績', text: '排球 戰績' },
      { type: 'message', label: '得分王', text: '排球 得分王' },
      { type: 'message', label: '攔網', text: '排球 攔網' },
      { type: 'message', label: '攻擊', text: '排球 攻擊' },
      { type: 'message', label: '吳宗軒', text: '排球 球員 吳宗軒' }
    ] }
];

var RM_W = 2500, RM_H = 1686, RM_TAB = 250, RM_COLS = [0, 833, 1666, 2500], RM_TABS = [0, 625, 1250, 1875, 2500];

function richMenuBody(menu) {
  var areas = [];
  RICH_MENUS.forEach(function (m, i) {
    areas.push({
      bounds: { x: RM_TABS[i], y: 0, width: RM_TABS[i + 1] - RM_TABS[i], height: RM_TAB },
      action: { type: 'richmenuswitch', richMenuAliasId: m.alias, data: 'tab=' + m.alias }
    });
  });
  var rowH = (RM_H - RM_TAB) / 2;
  menu.items.forEach(function (action, i) {
    var col = i % 3, row = Math.floor(i / 3);
    areas.push({
      bounds: { x: RM_COLS[col], y: RM_TAB + row * rowH, width: RM_COLS[col + 1] - RM_COLS[col], height: rowH },
      action: action
    });
  });
  return { size: { width: RM_W, height: RM_H }, selected: true, name: menu.alias, chatBarText: menu.bar, areas: areas };
}

function lineApi(method, path, body, host) {
  var token = prop('LINE_CHANNEL_ACCESS_TOKEN');
  if (!token) throw new Error('沒設定 LINE_CHANNEL_ACCESS_TOKEN');
  var opt = { method: method, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (body && body.getBytes) { opt.contentType = body.getContentType() || 'image/png'; opt.payload = body.getBytes(); }
  else if (body) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  var res = UrlFetchApp.fetch((host || 'https://api.line.me') + path, opt);
  var text = res.getContentText();
  return { code: res.getResponseCode(), data: text ? JSON.parse(text) : {} , text: text };
}

function mustOk(r, what) {
  if (r.code !== 200) throw new Error(what + '失敗（' + r.code + '）：' + r.text);
  return r.data;
}

// 在編輯器選這個函式按「執行」
function setupRichMenus() {
  // 先全部驗證過，有一個不對就整組不動
  RICH_MENUS.forEach(function (m) { mustOk(lineApi('post', '/v2/bot/richmenu/validate', richMenuBody(m)), '檢查 ' + m.tab); });

  // 圖也先抓好（網站還沒更新就停在這裡，不會建一半）
  var images = RICH_MENUS.map(function (m) {
    var img = UrlFetchApp.fetch(SITE_URL + m.image + '?v=' + RICH_MENU_VERSION, { muteHttpExceptions: true });
    if (img.getResponseCode() !== 200) throw new Error('抓不到圖 ' + m.image + '（' + img.getResponseCode() + '），網站更新了嗎？');
    return img.getBlob().setContentType('image/png');
  });

  var mine = function (rm) { return /^dbl-/.test(rm.name); };
  var old = (mustOk(lineApi('get', '/v2/bot/richmenu/list'), '讀舊選單').richmenus || []).filter(mine);

  var ids = RICH_MENUS.map(function (m, i) {
    var id = mustOk(lineApi('post', '/v2/bot/richmenu', richMenuBody(m)), '建立 ' + m.tab).richMenuId;
    mustOk(lineApi('post', '/v2/bot/richmenu/' + id + '/content', images[i], 'https://api-data.line.me'), '上傳圖 ' + m.tab);
    console.log('建好 ' + m.tab + '：' + id);
    return id;
  });

  var aliases = (mustOk(lineApi('get', '/v2/bot/richmenu/alias/list'), '讀分頁代號').aliases || []).map(function (a) { return a.richMenuAliasId; });
  RICH_MENUS.forEach(function (m, i) {
    if (aliases.indexOf(m.alias) >= 0) mustOk(lineApi('post', '/v2/bot/richmenu/alias/' + m.alias, { richMenuId: ids[i] }), '更新分頁 ' + m.alias);
    else mustOk(lineApi('post', '/v2/bot/richmenu/alias', { richMenuAliasId: m.alias, richMenuId: ids[i] }), '建立分頁 ' + m.alias);
  });

  mustOk(lineApi('post', '/v2/bot/user/all/richmenu/' + ids[0]), '設成預設選單');
  old.forEach(function (rm) { lineApi('delete', '/v2/bot/richmenu/' + rm.richMenuId); });
  console.log('好了。打開跟 bot 的聊天室看看（可能要關掉聊天室再進來一次）。舊的刪了 ' + old.length + ' 個。');
}

// 拿掉這組選單，回到 Official Account Manager 裡設定的那個
function removeRichMenus() {
  lineApi('delete', '/v2/bot/user/all/richmenu');
  RICH_MENUS.forEach(function (m) { lineApi('delete', '/v2/bot/richmenu/alias/' + m.alias); });
  var list = (lineApi('get', '/v2/bot/richmenu/list').data.richmenus || []).filter(function (rm) { return /^dbl-/.test(rm.name); });
  list.forEach(function (rm) { lineApi('delete', '/v2/bot/richmenu/' + rm.richMenuId); });
  console.log('拿掉了 ' + list.length + ' 個選單。');
}

// --- LINE ---

// message 可以是文字，或是組好的訊息物件（例如空房的月曆卡片）
// message 可以是文字、一則訊息物件，或一次好幾則（陣列，最多 5 則）
function reply(replyToken, message) {
  var messages = (Array.isArray(message) ? message : [message]).slice(0, 5).map(function (m) {
    return typeof m === 'string' ? { type: 'text', text: m.slice(0, 5000) } : m;
  });
  var token = prop('LINE_CHANNEL_ACCESS_TOKEN');
  if (!token) return console.error('沒設定 LINE_CHANNEL_ACCESS_TOKEN');
  var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ replyToken: replyToken, messages: messages }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) console.error('LINE 回覆失敗', res.getResponseCode(), res.getContentText());
}

function ok() {
  return ContentService.createTextOutput('OK');
}

// --- 工具 ---

function prop(name) {
  return PropertiesService.getScriptProperties().getProperty(name);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function todayStr() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
}

// yyyy-MM-dd 的加減一律用 UTC 算，不會被時區或日光節約搞亂
function addDays(str, n) {
  var d = new Date(str + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function nightsBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

function shortDay(str) {
  var d = new Date(str + 'T00:00:00Z');
  return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日一二三四五六'.charAt(d.getUTCDay()) + '）';
}
