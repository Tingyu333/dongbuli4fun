// 丼步喱・絆 後端（Google Apps Script，綁在訂房的 Google Sheet 上）
// 這份是備份與版本紀錄：改完貼到 Apps Script 編輯器，再「部署 → 管理部署作業 → 編輯 → 新版本」才會生效。
//
// Bookings 欄位: A=timestamp, B=room_name, C=guest_name, D=phone, E=check_in, F=check_out, G=status, H=id, I=guests,
//               J=email（選填）, K=confirm_mailed（確認信寄出的時間，寄過就不再寄）
// Tickets  欄位: A=timestamp, B=booking_id, C=seat, D=name, E=email（選填）（入住券：誰領了第幾張，第 1 張是訂房的人）
// Reviews  欄位: A=timestamp, B=name, C=rating, D=message
// Bonuses  欄位: A=timestamp, B=code, C=amount, D=note, E=max, F=status（主人從後台發的紅包：小遊戲的錢，不是真的錢）
// BonusClaims 欄位: A=timestamp, B=code, C=device（哪支手機領了哪一包；device 是手機自己產生的亂數，不是個資）
// Players  欄位: A=created, B=line_id, C=name, D=picture, E=money, F=spent, G=earned（JSON）, H=updated
//               （用 LINE 登入的玩家和小遊戲錢包。line_id 是 LINE 給的使用者代號，只存在這裡、不回給任何人）
//
// status: pending（待確認）/ confirmed（已確認）/ cancelled（已取消）。舊資料沒填的當作 confirmed。
//
// 資安（會寄信給別人，所以這裡不能從簡）：
// - 後台密碼放在「專案設定 → 指令碼屬性」的 ADMIN_PASSWORD，不寫在程式碼裡（這份檔案在公開的 GitHub 上）。
//   通知信寄給自己的信箱也放在指令碼屬性 OWNER_EMAIL。
// - 後台登入換一張 6 小時的通行證，改狀態、讀完整名單（含電話、Email）都要帶通行證。
// - 公開的 API 不回電話和 Email；公開的動作（訂房、領票、取消）不寄信給別人，
//   寄給旅人的信只有「老闆在後台按確認」這一種，陌生人沒辦法拿這裡當寄垃圾信的跳板。
// - 寄信、訂房、登入失敗都有上限。
// - LINE 登入：網頁送來的 ID token 一定要拿去問 LINE（verifyLineToken），不能相信網頁自己說的使用者代號。
//   第一次加上這段要在編輯器執行 authorizeLine() 授權「連到外部服務」。

var SITE_URL = 'https://tingyu333.github.io/dongbuli4fun/';
var ADMIN_URL = SITE_URL + 'admin_dashboard.html';
var STATUSES = ['pending', 'confirmed', 'cancelled'];
var COL_STATUS = 7; // G
var COL_ID = 8;     // H
var COL_GUESTS = 9; // I
var COL_EMAIL = 10; // J
var COL_CONFIRM_MAILED = 11; // K
var MAX_GUESTS = 8; // 27 樓的地板只有這麼大
var MAIL_LIMITS = { owner: 50, guest: 40 }; // 每天最多寄幾封（Gmail 個人帳號一天只能寄給 100 人）
var BOOKINGS_PER_HOUR = 20;  // 全站每小時最多幾筆新訂房，擋洗版
var REVIEWS_PER_HOUR = 30;   // 全站每小時最多幾則新留言
var REVIEW_MAX_LENGTH = 300; // 一則留言最多幾個字
var LOGIN_FAILS_LIMIT = 10;  // 十分鐘內登入失敗幾次就先鎖起來
var ADMIN_TOKEN_SECONDS = 6 * 60 * 60;
var BONUS_MAX_AMOUNT = 20000000; // 一包紅包每人最多發多少（小遊戲的錢，不是真的錢）
var BONUS_MAX_CLAIMS = 100;      // 一包最多幾個人領
var BONUS_TRIES_PER_HOUR = 120;  // 全站每小時最多試幾次紅包碼，擋亂猜
var LINE_LOGIN_CHANNEL_ID = '2012419790'; // LINE Login channel ID（公開的，不是密碼；channel secret 用不到，不要放進來）
var LINE_LOGINS_PER_HOUR = 300;  // 全站每小時最多驗證幾次 LINE 登入（每次都要打 LINE 的 API）
var WALLET_SYNCS_PER_HOUR = 1200; // 一個玩家每小時最多同步幾次錢包
var WALLET_MAX = 100000000000000;  // 錢包上限一百兆（小遊戲的錢，不是真的錢）。2026-12-26 有人存到一兆，從一兆調高。不要超過 999 兆：試算表備份的數字只準到 15 位
var WALLET_START = 1000;         // 第一次來的錢
var GONGDE_LOGS_PER_HOUR = 60;   // 一支手機每小時最多送幾次功德紀錄
var GONGDE_ROWS_PER_HOUR = 1000; // 全站每小時最多記幾筆功德
var WASH_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次洗頭紀錄（一次最多 20 顆）
var WASH_ROWS_PER_HOUR = 2000;   // 全站每小時最多存幾顆頭
var CLEAN_LOGS_PER_HOUR = 60;    // 一支手機每小時最多送幾次打掃紀錄（一次最多 20 間）
var CLEAN_ROWS_PER_HOUR = 2000;  // 全站每小時最多存幾間
var FARM_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次菜園紀錄
var FARM_ROWS_PER_HOUR = 2000;   // 全站每小時最多存幾輪
var WIFI_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次蹭網紀錄
var WIFI_ROWS_PER_HOUR = 2000;   // 全站每小時最多存幾輪
var ZAOCAN_LOGS_PER_HOUR = 60;   // 一支手機每小時最多送幾次早餐店紀錄
var ZAOCAN_ROWS_PER_HOUR = 2000; // 全站每小時最多存幾天（一輪 75 秒算一天）
var DESSERT_LOGS_PER_HOUR = 60;  // 一支手機每小時最多送幾次甜點店紀錄
var DESSERT_ROWS_PER_HOUR = 2000;
var STACK_LOGS_PER_HOUR = 60;    // 一支手機每小時最多送幾次疊巢紀錄
var STACK_ROWS_PER_HOUR = 2000;
var MINE_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次礦坑紀錄（一關一筆，一次最多 20 關）
var MINE_ROWS_PER_HOUR = 3000;
var FISH_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次魚缸紀錄（一缸一筆，2026-12-04 先準備好，網頁還沒接）
var FISH_ROWS_PER_HOUR = 2000;
var SHIP_LOGS_PER_HOUR = 60;     // 一支手機每小時最多送幾次貨運紀錄
var SHIP_ROWS_PER_HOUR = 2000;   // 全站每小時最多存幾趟

// doPost 用於接收資料：訂房、留言、後台改狀態
// 要排隊的動作：會「先讀再寫、讀到的決定寫什麼」的（撞期、領第幾張票、紅包還剩幾份、改狀態）。
// 以前每個 POST 都排同一個隊，所有人一個一個來，洗頭、刮刮樂的人一多後台就擠不進來。
// 現在只有這些整個排隊；錢包同步、LINE 登入只在寫 Players 那一下排隊（withLock）；
// 洗頭紀錄、留言用 appendRow（Google 自己保證不會蓋到別人那列），讀資料的完全不排隊。
// 後端版本：每次改 Code.gs 要部署的時候換新（日期＋字母），admin_dashboard.html 的 BACKEND_EXPECT 一起換。
// 後台會比對，看得出部署的是不是新版（2026-11-18 加的）
var BACKEND_VERSION = '2026-12-27a';

var LOCKED_TYPES = { hbSend: 1, hbGrab: 1, hbMine: 1, jubaoDraw: 1, gaJubaoGift: 1, booking: 1, cancel: 1, claim: 1, unclaim: 1, bonusClaim: 1, updateStatus: 1, bonusCreate: 1, bonusClose: 1, policyBuy: 1, policyClaim: 1, policyCancel: 1, stockTrade: 1, stockCancel: 1, sportBet: 1, wishAdd: 1, wishVote: 1, adminWishSet: 1, gaPerkGrant: 1, gaPerkRevoke: 1, gaLibSave: 1, gaLibRetire: 1, gaBonusCreate: 1, gaBonusClose: 1, gaFundStart: 1, gaFundEnd: 1, coinTrade: 1, coinOpen: 1, coinClose: 1, coinAdd: 1, coinSetTp: 1 };

function withLock(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { result: 'error', error: '後端在忙，等幾秒再試一次' };
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// 打工、功德紀錄的限流和擋重送：每支手機每種紀錄只佔一筆快取（這小時送了幾次＋最近送過的 80 輪時間）。
// 以前一輪一筆、一小時一筆，人一多會把快取（總共最多 1,000 筆）塞滿，把通行證、排行榜的快取擠掉（2026-11-18 改）
function logGate(kind, device, hour) {
  var cache = CacheService.getScriptCache(), key = 'gate:' + kind + ':' + device, d = null;
  try { d = JSON.parse(cache.get(key) || 'null'); } catch (e) { }
  if (!d || !Array.isArray(d.t)) d = { h: hour, n: 0, t: [] };
  if (d.h !== hour) { d.h = hour; d.n = 0; }
  var seen = {};
  d.t.forEach(function (x) { seen[x] = 1; });
  return {
    n: d.n,
    count: function () { d.n++; this.save(); },
    seen: function (t) { if (seen[t]) return true; seen[t] = 1; d.t.push(t); return false; },
    save: function () { d.t = d.t.slice(-80); try { cache.put(key, JSON.stringify(d), 6 * 3600); } catch (e) { } }
  };
}

// ===== 搬家中：只能看（2026-12-14，後端搬家的切換夜用）=====
// admin 後台「搬家・暫停」按下去，指令碼屬性 D1_LIVE 記下時間：這個後端只剩 MOVED_OK 這幾種請求會做事，其他一律回「搬家中」，什麼都不改；
// 會改資料的排程也停。匯出、搬到新後端以後**一直開著**，舊網頁才不會把資料寫到這裡。要退回來再按一次「恢復」。
// 網頁收到「搬家中」跟沒網路一樣：錢、打工紀錄留在手機，之後自己補送（moving: true 是給 assets/line.js 認的）。
// 開關先看快取（每個請求都查指令碼屬性會用掉每天的次數），最多慢 5 分鐘；按按鈕的時候快取一起換，馬上生效。
var MOVED_OK = { ping: 1, announce: 1, wishList: 1, leaderboard: 1, workerMail: 1, gameAdminLogin: 1, gaHealth: 1, gaExport: 1, gaMove: 1 };
var MOVED_MSG = '後端搬家中，等一下再試（一直看到這句就重新整理）', MOVED_WAIT = 60000;   // 暫停以後等一分鐘才能匯出：還在路上的請求先做完
function movedAt() {
  var cache = CacheService.getScriptCache(), hit = cache.get('moved');
  if (hit !== null) return Number(hit) || 0;
  var at = Number(PropertiesService.getScriptProperties().getProperty('D1_LIVE')) || 0;
  cache.put('moved', String(at), 300);
  return at;
}
// { type: 'gaMove', token }：看開關；帶 on: true 暫停、on: false 恢復
function gaMove(input) {
  var props = PropertiesService.getScriptProperties();
  if (typeof input.on === 'boolean') {
    if (!input.on) props.deleteProperty('D1_LIVE');
    else if (!props.getProperty('D1_LIVE')) props.setProperty('D1_LIVE', String(Date.now()));
    Utilities.sleep(2000);   // 別的請求可能剛讀到舊的開關、正要寫進快取：等它寫完再換成新的
    CacheService.getScriptCache().put('moved', String(Number(props.getProperty('D1_LIVE')) || 0), 300);
  }
  return { result: 'success', moved: movedAt(), now: Date.now(), wait: MOVED_WAIT };
}

function doPost(e) {
  try {
    var input = JSON.parse(e.postData.contents);
    var type = input.type || 'booking'; // 預設為 booking (相容舊版)
    countHit(type);
    if (!MOVED_OK[type] && movedAt()) return json({ result: 'error', moving: true, error: MOVED_MSG });
    costStart();
    var out = LOCKED_TYPES[type] ? withLock(function () { return route(type, input); }) : route(type, input);
    costEnd(type);
    return json(out);
  } catch (err) {
    if (COST) costEnd(String(type || 'unknown') + ':err');   // 出錯之前寫進去的列也要算
    return json({ result: 'error', error: err.toString() });
  }
}

function route(type, input) {
    if (type === 'booking') return addBooking(input);
    if (type === 'review') return addReview(input);
    if (type === 'lookup') return lookupBookings(input);
    if (type === 'cancel') return cancelBooking(input);
    if (type === 'claim') return claimTicket(input);
    if (type === 'unclaim') return unclaimTicket(input);
    if (type === 'adminLogin') return adminLogin(input);
    if (type === 'bonusClaim') return bonusClaim(input);
    if (type === 'jubaoDraw') return jubaoDraw(input);
    if (type === 'hbSend') return hbSend(input);   // 紅包・發（2026-12-15）
    if (type === 'hbOpen') return hbOpen(input);
    if (type === 'hbGrab') return hbGrab(input);
    if (type === 'hbMine') return hbMine(input);
    if (type === 'jubaoStatus') return jubaoStatus(input);
    if (type === 'lineLogin') return lineLogin(input);
    if (type === 'lineLogout') return lineLogout(input);
    if (type === 'profile') return profileSet(input);
    if (type === 'walletSync') return walletSync(input);
    if (type === 'washLog') return washLog(input);
    if (type === 'cleanLog') return cleanLog(input);
    if (type === 'farmLog') return farmLog(input);
    if (type === 'wifiLog') return wifiLog(input);
    if (type === 'zaocanLog') return zaocanLog(input);
    if (type === 'dessertLog') return dessertLog(input);
    if (type === 'stackLog') return stackLog(input);
    if (type === 'mineLog') return mineLog(input);
    if (type === 'fishLog') return fishLog(input);
    if (type === 'shipLog') return shipLog(input);
    if (type === 'gongdeLog') return gongdeLog(input);
    if (type === 'leaderboard') return leaderboard(input);
    if (type === 'policyList') return policyList(input);
    if (type === 'policyBuy') return policyBuy(input);
    if (type === 'policyClaim') return policyClaim(input);
    if (type === 'policyCancel') return policyCancel(input);
    if (type === 'stockQuote') return stockQuote(input);
    if (type === 'stockMine') return stockMine(input);
    if (type === 'stockTrade') return stockTrade(input);
    if (type === 'stockCancel') return stockCancel(input);
    if (type === 'coinQuote') return coinQuote();            // 紀念幣・炒（2026-11-26）
    if (type === 'coinMine') return coinMine(input);
    if (type === 'coinTrade') return coinTrade(input);
    if (type === 'coinOpen') return coinOpen(input);
    if (type === 'coinClose') return coinClose(input);
    if (type === 'coinAdd') return coinAdd(input);
    if (type === 'coinSetTp') return coinSetTp(input);        // 目標價（止盈，2026-11-27）            // 補錢救單（2026-11-27）
    if (type === 'sportQuote') return sportQuote(input);
    if (type === 'sportMine') return sportMine(input);
    if (type === 'sportBet') return sportBet(input);
    if (type === 'wishList') return wishList(input);
    if (type === 'wishAdd') return wishAdd(input);
    if (type === 'wishVote') return wishVote(input);
    if (type === 'isleLoad') return isleLoad(input);         // 功德・山（2026-12-02，原本叫功德・嶼）：擴建、辦廟會自己在裡面排隊
    if (type === 'isleBuild') return isleBuild(input);
    if (type === 'isleFair') return isleFair(input);
    if (type === 'announce') return announceGet();
    if (type === 'companyLoad') return companyLoad(input);     // 公司・開（2026-11-26）：會改錢、改存檔的自己在裡面排隊
    if (type === 'companySave') return companySave(input);
    if (type === 'companyInject') return companyInject(input);
    if (type === 'companyCashOut') return companyCashOut(input);
    if (type === 'companyOvertime') return companyOvertime(input);
    if (type === 'companyPay') return companyPay(input);
    if (type === 'islandLoad') return islandLoad(input);       // 我的小島（2026-12-01）：做事、收租自己在裡面排隊
    if (type === 'islandAct') return islandAct(input);
    if (type === 'islandVisit') return islandVisit(input);
    if (type === 'visitBook') return visitBook(input);       // 拜訪小島第二階段（2026-12-05）：訪客簿、蓋章、好想住（會寫的自己在裡面排隊）
    if (type === 'visitStamp') return visitStamp(input);
    if (type === 'visitLike') return visitLike(input);
    if (type === 'visitErase') return visitErase(input);
    if (type === 'cardSend') return cardSend(input);         // 拜訪小島第三階段（2026-12-05）：明信片
    if (type === 'cardList') return cardList(input);
    if (type === 'cardToss') return cardToss(input);
    if (type === 'islandSteal') return islandSteal(input);   // 前夫的備份鑰匙（2026-12-07；STEAL_OPEN 關著時只有 VISIT_TESTERS 的人叫得到）   // 拜訪小島（2026-12-05 第一階段，只能看；VISIT_OPEN 關著時只有 VISIT_TESTERS 的人叫得到）

    if (type === 'workerMail') return workerMail(input);      // 新後端（Cloudflare Worker）請這邊用 Gmail 寄給主人（2026-12-14，要帶密鑰）
    if (type === 'ping') return { result: 'success', version: BACKEND_VERSION };   // 公開：只回版本

    // admin 後台（admin.html，2026-11-20）：另一組密碼 GAME_ADMIN_PASSWORD、另一種通行證，跟預約後台互不通用
    if (type === 'gameAdminLogin') return gameAdminLogin(input);
    if (/^ga[A-Z]/.test(type)) {
      if (!isGameAdmin(input.token)) return { result: 'unauthorized' };
      if (type === 'gaPlayers') return gaPlayers();
      if (type === 'gaPerkGrant') return gaPerkGrant(input);
      if (type === 'gaJubaoGift') return gaJubaoGift(input);   // 送聚寶盆（2026-12-08）
      if (type === 'gaFounderSet') return gaFounderSet(input);   // 公司・開的創始執行長（2026-11-26）
      if (type === 'gaPerkRevoke') return gaPerkRevoke(input);
      if (type === 'gaLibSave') return gaLibSave(input);
      if (type === 'gaLibRetire') return gaLibRetire(input);
      if (type === 'gaEcon') return gaEcon();
      if (type === 'gaWage') return gaWage(input);
      if (type === 'gaVisitList') return gaVisitList();      // 拜訪小島的訪客簿（2026-12-05）：全站最新留言、主人可以擦
      if (type === 'gaVisitErase') return gaVisitErase(input);
      if (type === 'gaStealList') return gaStealList();
      if (type === 'gaIslandLog') return gaIslandLog(input);   // 小島帳本（2026-12-08）：玩家在小島的花費明細        // 前夫紀錄（2026-12-07）：真名只在 admin 後台
      if (type === 'gaCardList') return gaCardList();          // 明信片（2026-12-05）：全站最新、主人可以丟掉
      if (type === 'gaCardToss') return gaCardToss(input);
      if (type === 'gaWishes') return adminWishes();        // 許願池 2026-11-21 從預約後台搬過來
      if (type === 'gaWishSet') return adminWishSet(input);
      if (type === 'gaAnnounce') return gaAnnounce();
      if (type === 'gaAnnounceSet') return gaAnnounceSet(input);
      if (type === 'gaBonusList') return bonusList();           // 發紅包 2026-11-21：admin 後台也能發（跟預約後台同一份 Bonuses，兩邊都看得到）
      if (type === 'gaBonusCreate') return bonusCreate(input);
      if (type === 'gaBonusClose') return bonusClose(input);
      if (type === 'gaMove') return gaMove(input);               // 搬家・暫停（2026-12-14）
      if (type === 'gaExport') return gaExport();                // 整份匯出給新後端 D1（2026-12-11，搬家第 2 階段）
      if (type === 'gaHealth') return adminHealth();             // 後端・況（2026-12-01 從預約後台搬到 admin 後台）
      if (type === 'gaFund') return gaFund();                   // 國安基金（2026-11-26）：股市拉抬
      if (type === 'gaFundStart') return gaFundStart(input);
      if (type === 'gaFundEnd') return gaFundEnd();
      return { result: 'error', error: '不認得的請求' };
    }

    // 以下只有後台能用，要帶登入拿到的通行證
    if (type === 'updateStatus' || type === 'adminList' || type === 'bonusCreate' || type === 'bonusList' || type === 'bonusClose') {
      if (!isAdmin(input.token)) return { result: 'unauthorized' };
      if (type === 'updateStatus') return updateStatus(input);
      if (type === 'bonusCreate') return bonusCreate(input);
      if (type === 'bonusList') return bonusList();
      if (type === 'bonusClose') return bonusClose(input);
      return adminList();
    }
    return { result: 'error', error: '不認得的請求' };
}

// doGet 用於獲取資料 (訂房狀況 + 留言列表)
function doGet(e) {
  var kind = 'GET:' + (e.parameter.action || 'bookings');
  countHit(kind);
  costStart();
  var out;
  if (e.parameter.action === 'getReviews') out = readReviews();
  else if (e.parameter.action === 'getTicket') out = getTicket(e.parameter.id);
  else {
    // 公開的訂房列表只給日期和狀態（首頁月曆用），電話、Email 要從後台拿
    out = readBookings(bookingsSheet()).map(function (b) {
      return { check_in: b.check_in, check_out: b.check_out, status: b.status };
    });
  }
  costEnd(kind);
  return json(out);
}

// --- 後台 ---

// 密碼對了發一張通行證（存在 CacheService，6 小時後失效）
function adminLogin(input) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('loginFails') || 0);
  if (fails >= LOGIN_FAILS_LIMIT) return { result: 'error', error: '試太多次了，十分鐘後再來' };

  var password = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!password) return { result: 'error', error: '後台密碼還沒設定（指令碼屬性 ADMIN_PASSWORD）' };
  if (String(input.password || '') !== password) {
    cache.put('loginFails', String(fails + 1), 600);
    return { result: 'error', error: '密碼不對' };
  }

  var token = Utilities.getUuid();
  cache.put('admin:' + token, '1', ADMIN_TOKEN_SECONDS);
  return { result: 'success', token: token };
}

function isAdmin(token) {
  return !!token && CacheService.getScriptCache().get('admin:' + token) === '1';
}

// 後台的完整名單：含電話、Email、已經領票的人
// 後台「後端・況」：版本、排程上次／下次、每張分頁幾列、試算表用了幾 %、今天寄了幾封信
// ===== 流量（2026-12-01，admin 後台「後端・況」看）=====
// 每個請求在 CacheService 記一筆（每小時、每種請求一個計數，6 小時後自己消失），
// cronBoard 每 5 分鐘把「比上次多出來的」加進 PropertiesService 的每日統計 TR:yyyyMMdd = { t: { 種類: 次數 }, h: [24 小時的總數] }，留 8 天。
// 計數不是原子操作，同一瞬間很多人叫可能少算幾次；快取被清掉也會漏一點，所以是「大概」的數字。
var TRAFFIC_DAYS = 8, TRAFFIC_TTL = 21600, TRAFFIC_MAX_TYPES = 120;
function trafficHour(d) { return Utilities.formatDate(d || new Date(), 'Asia/Taipei', 'yyyyMMddHH'); }
function countHit(type) {
  try {
    type = String(type || '').replace(/[^\w:]/g, '').slice(0, 40) || 'unknown';
    var c = CacheService.getScriptCache(), h = trafficHour(), k = 'hit:' + h + ':' + type;
    var n = Number(c.get(k) || 0) + 1;
    if (n === 1) {   // 這個小時第一次看到這種請求：記進種類清單
      var tk = 'hitT:' + h, ts = c.get(tk) || '', list = ts ? ts.split(',') : [];
      if (list.indexOf(type) < 0) {
        if (list.length >= TRAFFIC_MAX_TYPES) { type = 'other'; k = 'hit:' + h + ':other'; n = Number(c.get(k) || 0) + 1; if (list.indexOf('other') < 0) list.push('other'); }
        else list.push(type);
        c.put(tk, list.join(','), TRAFFIC_TTL);
      }
    }
    c.put(k, String(n), TRAFFIC_TTL);
  } catch (e) { }
}
function flushTraffic() {
  var c = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties(), now = new Date();
  [new Date(now.getTime() - 3600000), now].forEach(function (d) {
    var h = trafficHour(d), day = h.slice(0, 8), hr = Number(h.slice(8));
    var ts = String(c.get('hitT:' + h) || '').split(',').filter(String);
    if (!ts.length) return;
    var keys = []; ts.forEach(function (t) { keys.push('hit:' + h + ':' + t, 'hitF:' + h + ':' + t); });
    var got = c.getAll(keys), put = {}, add = {}, sum = 0;
    ts.forEach(function (t) {
      var n = Number(got['hit:' + h + ':' + t] || 0), f = Number(got['hitF:' + h + ':' + t] || 0);
      if (n > f) { add[t] = n - f; sum += n - f; put['hitF:' + h + ':' + t] = String(n); }
    });
    if (!sum) return;
    var pk = 'TR:' + day, rec = null;
    try { rec = JSON.parse(props.getProperty(pk) || 'null'); } catch (e) { }
    rec = rec || { t: {}, h: [] };
    Object.keys(add).forEach(function (t) { rec.t[t] = (rec.t[t] || 0) + add[t]; });
    rec.h[hr] = (rec.h[hr] || 0) + sum;
    props.setProperty(pk, JSON.stringify(rec));
    c.putAll(put, TRAFFIC_TTL);
  });
  var keep = {};
  for (var i = 0; i < TRAFFIC_DAYS; i++) keep['TR:' + Utilities.formatDate(new Date(now.getTime() - i * 86400000), 'Asia/Taipei', 'yyyyMMdd')] = 1;
  props.getKeys().forEach(function (k) { if (k.indexOf('TR:') === 0 && !keep[k]) props.deleteProperty(k); });
}
function trafficSummary() {
  var props = PropertiesService.getScriptProperties(), now = new Date(), days = [];
  for (var i = 0; i < 7; i++) {
    var d = Utilities.formatDate(new Date(now.getTime() - i * 86400000), 'Asia/Taipei', 'yyyyMMdd'), rec = null;
    try { rec = JSON.parse(props.getProperty('TR:' + d) || 'null'); } catch (e) { }
    rec = rec || { t: {}, h: [] };
    var total = 0; Object.keys(rec.t).forEach(function (t) { total += rec.t[t]; });
    var hours = []; for (var j = 0; j < 24; j++) hours.push(rec.h[j] || 0);
    days.push({ day: d, total: total, types: rec.t, hours: hours });
  }
  return { days: days, at: now.toISOString() };
}

// ===== 讀取量（2026-12-08，使用者要先埋點，評估要不要搬到有資料庫的後端）=====
// 每個讀表的地方寫成 xxx.getValues()._rc('函式名')：記這次請求讀了幾次表、共幾列、哪個函式讀的。
// 新寫的讀表也要接 ._rc('函式名')，不然不會算進去；getValue() 讀單格的不算。
// doPost、doGet、cronBoard、cronRun 進來 costStart()、出去 costEnd(種類)：在 CacheService 每小時、每種一筆
//   cost:yyyyMMddHH:種類 = { n 次數, r 列數, c 讀表次數, ms 總毫秒, mx 最慢, L: { 函式: 列數 } }，種類清單 costT:yyyyMMddHH（最多 120 種），2 小時後消失。
// cronBoard 每 5 分鐘 flushCost()：過完的小時整個加進 PropertiesService 的 RC:yyyyMMdd = { t: { 種類: [次數, 列數, 讀表次數, 總毫秒, 最慢] }, h: [24 小時列數], L: { 函式: 列數 }, f: [已加過的小時] }，留 8 天。
// 這個小時（和還沒加過的上一小時）在 costSummary 從快取現算。不是原子操作，同一種請求同時進來會少算一點，看趨勢和比例夠用。
// 毫秒只算後端程式本身，不含 Google 開機和轉址，手機上實際等的會更久。
// 寫入量（2026-12-11，搬家第 0 階段，見 docs/plans/backend-d1/plan.md）：每個寫表的地方包一層
//   .setValues(_wv(陣列, '函式名'))＝寫了陣列那麼多列；.setValue(_w1(值, '函式名'))、.appendRow(_w1(列, …))、.deleteRow(_w1(第幾列, …))＝一列；
//   .deleteRows(起點, _wn(幾列, '函式名'))＝那麼多列。新寫的寫表也要包，不然不會算進去。
//   同一列分好幾次 setValue 會算好幾列（D1 會是一次 UPDATE），所以是「偏多」的數字，拿來估 D1 每天 10 萬列的寫入額度剛好保守。
//   每小時的快取多 w（列數）、wc（寫幾次）、W（函式: 列數）；每天另存一個屬性 WC:yyyyMMdd = { t: { 種類: [列數, 寫幾次] }, h: [24 小時列數], L: { 函式: 列數 } }，
//   跟 RC 一起在 flushCost 加（哪些小時加過看 RC 的 f），留 8 天。
var COST = null, COST_TTL = 7200, COST_MAX_TYPES = 120, COST_MAX_LABELS = 80;
try {
  if (!Array.prototype._rc) Object.defineProperty(Array.prototype, '_rc', {
    enumerable: false, configurable: true, writable: true,
    value: function (label) {
      if (COST) { COST.c++; COST.r += this.length; COST.L[label] = (COST.L[label] || 0) + this.length; }
      return this;
    }
  });
} catch (e) { }
function costStart() { COST = { t: Date.now(), r: 0, c: 0, L: {}, w: 0, wc: 0, W: {} }; }
function _wc(n, label) {
  if (!COST) return;
  n = Number(n) || 0;
  COST.w += n; COST.wc++; COST.W[label] = (COST.W[label] || 0) + n;
}
function _wv(v, label) { _wc(v && v.length, label); return v; }   // setValues：二維陣列幾列就算幾列
function _w1(v, label) { _wc(1, label); return v; }                // setValue、appendRow、deleteRow：一列
function _wn(n, label) { _wc(n, label); return n; }                // deleteRows 的列數
function costEnd(type) {
  var m = COST; COST = null;
  if (!m) return;
  try {
    type = String(type || '').replace(/[^\w:]/g, '').slice(0, 40) || 'unknown';
    var ms = Date.now() - m.t, c = CacheService.getScriptCache(), h = trafficHour(), k = 'cost:' + h + ':' + type, tk = 'costT:' + h;
    var got = c.getAll([k, tk]), cur = null;
    try { cur = JSON.parse(got[k] || 'null'); } catch (e) { }
    var put = {};
    if (!cur) {
      var list = got[tk] ? String(got[tk]).split(',') : [];
      if (list.indexOf(type) < 0) {
        if (list.length >= COST_MAX_TYPES) { type = 'other'; k = 'cost:' + h + ':other'; try { cur = JSON.parse(c.get(k) || 'null'); } catch (e) { } }
        if (list.indexOf(type) < 0) { list.push(type); put[tk] = list.join(','); }
      }
    }
    cur = cur || { n: 0, r: 0, c: 0, ms: 0, mx: 0, L: {} };
    if (!cur.W) { cur.w = 0; cur.wc = 0; cur.W = {}; }
    cur.n++; cur.r += m.r; cur.c += m.c; cur.ms += ms; if (ms > cur.mx) cur.mx = ms;
    cur.w += m.w; cur.wc += m.wc;
    Object.keys(m.L).forEach(function (l) { cur.L[l] = (cur.L[l] || 0) + m.L[l]; });
    Object.keys(m.W).forEach(function (l) { cur.W[l] = (cur.W[l] || 0) + m.W[l]; });
    put[k] = JSON.stringify(cur);
    c.putAll(put, COST_TTL);
  } catch (e) { }
}
function costHour(c, h) {
  var ts = String(c.get('costT:' + h) || '').split(',').filter(String), out = {};
  if (!ts.length) return out;
  var got = c.getAll(ts.map(function (t) { return 'cost:' + h + ':' + t; }));
  ts.forEach(function (t) { try { var v = JSON.parse(got['cost:' + h + ':' + t] || 'null'); if (v) out[t] = v; } catch (e) { } });
  return out;
}
function costAdd(rec, hr, hour, wrec) {
  Object.keys(hour).forEach(function (t) {
    var v = hour[t], a = rec.t[t] || [0, 0, 0, 0, 0];
    a[0] += v.n; a[1] += v.r; a[2] += v.c; a[3] += v.ms; a[4] = Math.max(a[4], v.mx);
    rec.t[t] = a; rec.h[hr] = (rec.h[hr] || 0) + v.r;
    Object.keys(v.L || {}).forEach(function (l) { rec.L[l] = (rec.L[l] || 0) + v.L[l]; });
    if (wrec && v.wc) {
      var b = wrec.t[t] || [0, 0];
      b[0] += v.w || 0; b[1] += v.wc;
      wrec.t[t] = b; wrec.h[hr] = (wrec.h[hr] || 0) + (v.w || 0);
      Object.keys(v.W || {}).forEach(function (l) { wrec.L[l] = (wrec.L[l] || 0) + v.W[l]; });
    }
  });
}
function costTrim(rec, max) {   // 一個屬性最多 9KB：函式只留讀（寫）最多的幾個
  max = max || COST_MAX_LABELS;
  var ls = Object.keys(rec.L).sort(function (a, b) { return rec.L[b] - rec.L[a]; });
  if (ls.length > max) { var keep = {}; ls.slice(0, max).forEach(function (l) { keep[l] = rec.L[l]; }); rec.L = keep; }
  return rec;
}
function costReadW(props, day) {
  var w = null;
  try { w = JSON.parse(props.getProperty('WC:' + day) || 'null'); } catch (e) { }
  return w || { t: {}, h: [], L: {} };
}
function flushCost() {
  var c = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties(), now = Date.now();
  [2, 1].forEach(function (back) {   // 前兩個小時（已經過完的）各加一次
    var h = trafficHour(new Date(now - back * 3600000)), day = h.slice(0, 8), hr = Number(h.slice(8));
    var pk = 'RC:' + day, rec = null;
    try { rec = JSON.parse(props.getProperty(pk) || 'null'); } catch (e) { }
    rec = rec || { t: {}, h: [], L: {}, f: [] };
    if (rec.f.indexOf(hr) >= 0) return;
    var hour = costHour(c, h), wrec = costReadW(props, day);
    costAdd(rec, hr, hour, wrec);
    rec.f.push(hr);
    props.setProperty('WC:' + day, JSON.stringify(costTrim(wrec, 50)));
    props.setProperty(pk, JSON.stringify(costTrim(rec)));
  });
  var keep = {};
  for (var i = 0; i < TRAFFIC_DAYS; i++) {
    var dk = Utilities.formatDate(new Date(now - i * 86400000), 'Asia/Taipei', 'yyyyMMdd');
    keep['RC:' + dk] = 1; keep['WC:' + dk] = 1;
  }
  props.getKeys().forEach(function (k) { if ((k.indexOf('RC:') === 0 || k.indexOf('WC:') === 0) && !keep[k]) props.deleteProperty(k); });
}
function costSummary() {
  var props = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache(), now = Date.now(), days = [];
  for (var i = 0; i < 7; i++) {
    var d = Utilities.formatDate(new Date(now - i * 86400000), 'Asia/Taipei', 'yyyyMMdd'), rec = null;
    try { rec = JSON.parse(props.getProperty('RC:' + d) || 'null'); } catch (e) { }
    rec = rec || { t: {}, h: [], L: {}, f: [] };
    var wrec = costReadW(props, d);
    if (i === 0) [1, 0].forEach(function (back) {   // 還沒收進來的小時從快取現算
      var h = trafficHour(new Date(now - back * 3600000));
      if (h.slice(0, 8) !== d || rec.f.indexOf(Number(h.slice(8))) >= 0) return;
      costAdd(rec, Number(h.slice(8)), costHour(c, h), wrec);
    });
    var rows = 0; Object.keys(rec.t).forEach(function (t) { rows += rec.t[t][1]; });
    var wrows = 0; Object.keys(wrec.t).forEach(function (t) { wrows += wrec.t[t][0]; });
    var hours = [], whours = []; for (var j = 0; j < 24; j++) { hours.push(rec.h[j] || 0); whours.push(wrec.h[j] || 0); }
    // 寫入是 2026-12-11 才開始記的：那天以前沒有 WC，wrows 是 null（不是 0）
    var hasW = !!props.getProperty('WC:' + d) || Object.keys(wrec.t).length > 0;
    days.push({ day: d, rows: rows, types: rec.t, hours: hours, labels: rec.L,
      wrows: hasW ? wrows : null, wtypes: wrec.t, whours: whours, wlabels: wrec.L });
  }
  return { days: days, at: new Date(now).toISOString() };
}

function adminHealth() {
  var props = PropertiesService.getScriptProperties(), ss = SpreadsheetApp.getActiveSpreadsheet(), total = 0, sheets = [];
  ss.getSheets().forEach(function (sh) { total += sh.getMaxRows() * sh.getMaxColumns(); sheets.push({ name: sh.getName(), rows: Math.max(0, sh.getLastRow() - 1) }); });
  var crons = Object.keys(CRON_DAILY).map(function (fn) {
    var next = Number(props.getProperty('cron:' + fn) || 0);
    return { fn: fn, next: next ? new Date(next).toISOString() : '', last: props.getProperty('cronLast:' + fn) || '' };
  });
  var triggers = [];
  try { triggers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { }
  var today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  var mails = ['owner', 'guest'].map(function (k) { var v = String(props.getProperty('mailCount-' + k) || '').split('|'); return v[0] === today ? Number(v[1]) || 0 : 0; });
  var traffic = null;
  try { flushTraffic(); traffic = trafficSummary(); } catch (e) { }
  var cost = null;
  try { flushCost(); cost = costSummary(); } catch (e) { }
  return { result: 'success', version: BACKEND_VERSION, crons: crons, triggers: triggers, sheets: sheets, cells: total, cellLimit: CELL_LIMIT, traffic: traffic, cost: cost,
    mails: { owner: mails[0], guest: mails[1], ownerMax: MAIL_LIMITS.owner, guestMax: MAIL_LIMITS.guest } };
}

// ===== 整份匯出（2026-12-11，搬家計劃第 2 階段：worker/tools/sheets2sql.mjs 把它轉成 D1 的 SQL）=====
// 回 { sheets: { 分頁名: 二維陣列（含標題列）}, archives: [{ file, sheet, rows }], at, version }
// 日期格子換成 { $t: UTC 毫秒 }，轉的時候才知道是時間點還是「台灣的哪一天」。
// 含電話、Email，只有 admin（GAME_ADMIN_PASSWORD）叫得到；admin 後台按鈕下載成檔案，檔案不要上傳、不要放進 repo。
// 封存：打工紀錄每次 archiveLogs 開一份「丼步喱紀錄封存 日期」（沒記 id，用名字找）、注單封存一份（BETS_ARCHIVE_ID）。
// 不匯出：Board（D1 改成 board_best，從紀錄重算）、對帳（econReport 每次重寫的報表）。其他分頁全部匯出，轉的時候不認得的會列出來、不會亂轉。
var EXPORT_SKIP = { Board: 1, '對帳': 1 };
function exportValues(sheet) {
  var lr = sheet.getLastRow(), lc = sheet.getLastColumn();
  if (lr < 1 || lc < 1) return [];
  var rows = sheet.getRange(1, 1, lr, lc).getValues()._rc('gaExport');
  for (var i = 0; i < rows.length; i++) for (var j = 0; j < rows[i].length; j++) {
    var v = rows[i][j];
    if (Object.prototype.toString.call(v) === '[object Date]') rows[i][j] = { $t: v.getTime() };
  }
  return rows;
}
// 指令碼屬性只匯這幾個設定（2026-12-13）；密碼、信箱、資料夾 id 不匯。STOCK_SEED 是股價怎麼走的種子，新後端要接著用同一個
var EXPORT_PROPS = ['ANNOUNCE', 'STOCK_FUNDS', 'STOCK_SEED', 'STOCK_NEWS2_DAY', 'COMPANY_FOUNDER', 'VISIT_TESTERS', 'sportFullAt', 'sportTriedAt', 'sportError'];
function gaExport() {
  var moved = movedAt();
  if (moved && Date.now() - moved < MOVED_WAIT) return { result: 'error', error: '剛按暫停，等一分鐘再匯出' };
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheets = {}, archives = [];
  ss.getSheets().forEach(function (sh) { var n = sh.getName(); if (!EXPORT_SKIP[n]) sheets[n] = exportValues(sh); });
  var files = [];
  try {
    var it = DriveApp.searchFiles('title contains "丼步喱紀錄封存" and mimeType = "application/vnd.google-apps.spreadsheet" and trashed = false');
    while (it.hasNext()) files.push(it.next().getId());
  } catch (e) { }
  var betsId = PropertiesService.getScriptProperties().getProperty('BETS_ARCHIVE_ID');
  if (betsId && files.indexOf(betsId) < 0) files.push(betsId);
  files.forEach(function (id) {
    try {
      var a = SpreadsheetApp.openById(id);
      a.getSheets().forEach(function (sh) { var rows = exportValues(sh); if (rows.length > 1) archives.push({ file: a.getName(), sheet: sh.getName(), rows: rows }); });
    } catch (e) { }
  });
  var all = PropertiesService.getScriptProperties().getProperties(), props = {};
  EXPORT_PROPS.forEach(function (k) { if (all[k] != null) props[k] = all[k]; });
  return { result: 'success', version: BACKEND_VERSION, at: Date.now(), sheets: sheets, archives: archives, props: props };
}

function adminList() {
  var tickets = readTickets();
  var bookings = readBookings(bookingsSheet()).map(function (b) {
    return {
      id: b.id, guest_name: b.guest_name, phone: b.phone, email: b.email,
      check_in: b.check_in, check_out: b.check_out, status: b.status, guests: b.guests,
      confirm_mailed: !!b.confirm_mailed,
      next: nextStatuses(b),
      travelers: seatsOf(b, tickets).map(function (s) { return s.name; }).filter(String)
    };
  });
  return { result: 'success', bookings: bookings };
}

// --- 訂房 ---

function addBooking(input) {
  var checkIn = input.check_in;
  var checkOut = input.check_out;
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return { result: 'error', error: '日期不正確' };
  }
  var email = cleanEmail(input.email);
  if (input.email && !email) return { result: 'error', error: 'Email 格式不太對' };
  if (overHourlyBookings()) return { result: 'error', error: '今天太熱門了，晚點再來' };

  var sheet = bookingsSheet();
  if (hasConflict(readBookings(sheet), checkIn, checkOut, null)) {
    return { result: 'conflict' };
  }

  var id = Utilities.getUuid();
  var guests = clampGuests(input.guests);
  // 舊表沒有這幾欄的標題就補上
  [[COL_GUESTS, 'guests'], [COL_EMAIL, 'email'], [COL_CONFIRM_MAILED, 'confirm_mailed']].forEach(function (c) {
    if (!sheet.getRange(1, c[0]).getValue()) sheet.getRange(1, c[0]).setValue(_w1(c[1], 'addBooking'));
  });
  sheet.appendRow(_w1([
    new Date(),
    input.room_name,
    input.guest_name,
    "'" + input.phone, // 前面加 ' 讓 Sheet 當文字存，09 開頭的 0 才不會不見
    checkIn,
    checkOut,
    'pending',
    id,
    guests,
    email,
    ''
  ], 'addBooking'));
  // 人數那格強制用數字格式：欄位被設成日期時，4 會變成 1900/1/3
  sheet.getRange(sheet.getLastRow(), COL_GUESTS).setNumberFormat('0');
  countHourlyBooking();
  // 第 1 張票是訂房的人自己的
  ticketsSheet().appendRow(_w1([new Date(), id, 1, cleanName(input.guest_name) || '訂房人', email], 'addBooking'));

  input.guests = guests;
  input.email = email;
  notifyOwner(input);
  return { result: 'success', id: id, guests: guests };
}

// 後台改狀態，只能往前走、不能回頭：
//   待確認 → 已確認（寄確認信）／已取消（婉拒，不寄信：陌生人亂填的信箱也會被婉拒，寄了就變成垃圾信）
//   已確認 → 已取消（寄取消通知：確認過的訂房，信箱才算可信）
//   已取消是終點；入住日當天起整筆鎖住。真的按錯，老闆直接改 Sheet 的 G 欄。
function updateStatus(input) {
  if (STATUSES.indexOf(input.status) === -1) {
    return { result: 'error', error: '狀態不正確' };
  }

  var sheet = bookingsSheet();
  var b = readBookings(sheet).filter(function (x) { return x.id === input.id; })[0];
  if (!b) return { result: 'error', error: '找不到這筆預約' };
  if (input.status === b.status) return { result: 'success', mailed: 0, next: nextStatuses(b) };
  if (nextStatuses(b).indexOf(input.status) === -1) {
    return { result: 'error', error: b.check_in <= todayStr() ? '已經入住或住過的預約不能改' : '這個狀態不能改回去' };
  }

  var from = b.status;
  sheet.getRange(b.row, COL_STATUS).setValue(_w1(input.status, 'updateStatus'));
  b.status = input.status;

  var view = { result: 'success', mailed: 0, next: nextStatuses(b) };
  var mail = null;
  if (input.status === 'confirmed' && !b.confirm_mailed) {
    mail = sendGuestMail(b, 'confirmed');
    if (mail.sent) sheet.getRange(b.row, COL_CONFIRM_MAILED).setValue(_w1(new Date(), 'updateStatus'));
  }
  if (input.status === 'cancelled' && from === 'confirmed') {
    mail = sendGuestMail(b, 'cancelled');
  }
  if (mail) {
    view.mailed = mail.sent;
    view.mailKind = input.status;
    if (mail.sent < mail.total) view.mailError = lastMailError || '有信沒寄出去'; // 後台跳出來給老闆看
  }
  return view;
}

// 這筆預約還能改成哪些狀態（後台的下拉選單也照這個列）
function nextStatuses(b) {
  if (b.check_in <= todayStr()) return [];
  if (b.status === 'pending') return ['confirmed', 'cancelled'];
  if (b.status === 'confirmed') return ['cancelled'];
  return [];
}

// 用電話查預約、取消的次數上限（2026-11-18：以前沒有限制，知道別人電話就能一直查、一直試）
// 同一支電話每小時查 10 次、取消 5 次；同一筆預約電話打錯每小時 5 次；全站每小時查 300 次
var LOOKUP_PER_PHONE = 10, LOOKUP_ALL = 300, CANCEL_PER_PHONE = 5, CANCEL_FAILS_PER_BOOKING = 5;
function overHourLimit(key, max) {
  var cache = CacheService.getScriptCache(), k = 'lim:' + key + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(k) || 0);
  if (n >= max) return true;
  cache.put(k, String(n + 1), 3600);
  return false;
}

// 朋友用訂房時留的電話查自己的預約（只回日期和狀態，不含別人的資料）
function lookupBookings(input) {
  var phone = normalizePhone(input.phone);
  if (phone.length < 8) return { result: 'error', error: '電話號碼不完整' };
  if (overHourLimit('lookupAll', LOOKUP_ALL)) return { result: 'error', error: '這小時查的人太多了，晚點再來' };
  if (overHourLimit('lookup:' + phone, LOOKUP_PER_PHONE)) return { result: 'error', error: '這支電話這小時查太多次了，晚點再查' };
  var tickets = readTickets();

  var mine = readBookings(bookingsSheet())
    .filter(function (b) { return normalizePhone(b.phone) === phone; })
    .map(function (b) {
      var claimed = seatsOf(b, tickets).filter(function (s) { return s.name; }).length;
      return { id: b.id, check_in: b.check_in, check_out: b.check_out, status: b.status, guests: b.guests, claimed: claimed };
    });
  return { result: 'success', bookings: mine };
}

// 朋友自己取消：電話要對得上，已經入住或住過的不能取消
function cancelBooking(input) {
  var phone = normalizePhone(input.phone), id = String(input.id || '').slice(0, 40);
  if (overHourLimit('cancel:' + phone, CANCEL_PER_PHONE)) return { result: 'error', error: '這支電話這小時取消太多次了，晚點再試' };
  var cache = CacheService.getScriptCache(), failKey = 'lim:cancelFail:' + id + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= CANCEL_FAILS_PER_BOOKING) return { result: 'error', error: '試太多次了，晚點再來' };
  var sheet = bookingsSheet();
  var b = readBookings(sheet).filter(function (x) { return x.id === id; })[0];
  if (!b || normalizePhone(b.phone) !== phone) {
    cache.put(failKey, String(fails + 1), 3600);
    return { result: 'error', error: '找不到這筆預約' };
  }
  if (b.status === 'cancelled') return { result: 'success' };
  if (b.check_in <= todayStr()) return { result: 'error', error: '已經入住或住過的預約不能取消' };

  sheet.getRange(b.row, COL_STATUS).setValue(_w1('cancelled', 'cancelBooking'));
  sendOwnerMail(
    '【丼步喱】取消訂房：' + b.guest_name + '　' + b.check_in + '～' + b.check_out,
    b.guest_name + ' 自己取消了預約。\n\n' +
    '入住：' + b.check_in + '\n' +
    '退房：' + b.check_out + '\n\n' +
    '後台：' + ADMIN_URL
  );
  return { result: 'success' };
}

// 只比對數字的後 9 碼：舊資料的電話被 Sheet 吃掉開頭的 0，也能對上
function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-9);
}

function todayStr() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
}

// 退房當天可以讓下一組入住，所以用 < 和 > 判斷重疊（yyyy-MM-dd 字串可以直接比大小）
function hasConflict(bookings, checkIn, checkOut, ignoreId) {
  return bookings.some(function (b) {
    return b.id !== ignoreId && b.status !== 'cancelled' && checkIn < b.check_out && checkOut > b.check_in;
  });
}

function readBookings(sheet) {
  var rows = sheet.getDataRange().getValues()._rc('readBookings');
  var data = [];

  // 從第 2 行開始讀 (跳過標題)
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    if (!row[4] || !row[5]) continue; // 沒有日期的空白列

    var id = row[7];
    if (!id) { // 舊資料沒有 id，補一個寫回去，後台才能改它的狀態
      id = Utilities.getUuid();
      sheet.getRange(i + 1, COL_ID).setValue(_w1(id, 'readBookings'));
    }

    data.push({
      id: id,
      row: i + 1,
      guest_name: row[2],
      phone: String(row[3]),
      check_in: toDateStr(row[4]),
      check_out: toDateStr(row[5]),
      status: row[6] || 'confirmed',
      guests: clampGuests(row[8]), // 舊資料沒填人數的當作 1 人
      email: String(row[9] || ''),
      confirm_mailed: row[10] || ''
    });
  }
  return data;
}

function bookingsSheet() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Bookings');
}

// 新訂房寄信給自己（部署的 Google 帳號）
function notifyOwner(b) {
  sendOwnerMail(
    '【丼步喱】新訂房：' + b.guest_name + '　' + b.check_in + '～' + b.check_out,
    '有人訂房了！\n\n' +
    '姓名：' + b.guest_name + '\n' +
    '電話：' + b.phone + '\n' +
    'Email：' + (b.email || '沒留') + '\n' +
    '人數：' + b.guests + ' 人\n' +
    '入住：' + b.check_in + '\n' +
    '退房：' + b.check_out + '\n\n' +
    '到後台確認：' + ADMIN_URL
  );
}

// 寄給自己：收件信箱放在指令碼屬性 OWNER_EMAIL。
// 沒設定就試著讀部署帳號的信箱（需要 userinfo.email 權限，沒有就跳過）。寄信出問題不影響訂房或取消。
function sendOwnerMail(subject, body) {
  var to = ownerEmail();
  if (to) sendMail('owner', to, subject, body);
}

function ownerEmail() {
  var email = PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL');
  if (email) return email;
  try {
    return Session.getEffectiveUser().getEmail();
  } catch (err) {
    console.error('拿不到部署帳號的信箱，請在指令碼屬性加上 OWNER_EMAIL', err);
    return '';
  }
}

var MAIL_FOOTER = '\n\n——\n丼步喱・絆\n不想再收到這種信，跟老闆說一聲就好。';

function ticketLink(b) {
  return SITE_URL + 'ticket.html?id=' + encodeURIComponent(b.id);
}

// 寄給旅人的信只有這兩種，內容固定，只換名字和日期。新後端請這邊寄的時候也走這裡（workerMail），所以拿到密鑰也不能自己寫內容
function guestMailText(kind, b, name) {
  if (kind === 'confirmed') return {
    subject: '【丼步喱・絆】老闆准了：' + formatDay(b.check_in) + ' 入住',
    body: mailName(name) + ' 你好：\n\n' +
      '你在丼步喱・絆的預約，老闆蓋章了。\n\n' +
      '入住：' + formatDay(b.check_in) + '\n' +
      '退房：' + formatDay(b.check_out) + '\n' +
      '人數：' + b.guests + ' 人\n\n' +
      '票夾（誰領了票、你的入住券）：\n' + ticketLink(b) + '\n\n' +
      '二十七樓見。' + MAIL_FOOTER
  };
  if (kind === 'cancelled') return {
    subject: '【丼步喱・絆】這趟取消了：' + formatDay(b.check_in) + ' 入住',
    body: mailName(name) + ' 你好：\n\n' +
      '很可惜，丼步喱・絆 ' + formatDay(b.check_in) + '～' + formatDay(b.check_out) + ' 這趟取消了。\n\n' +
      '票夾已經蓋上「作廢」：\n' + ticketLink(b) + '\n\n' +
      '下次再約。' + MAIL_FOOTER
  };
  return null;
}
// 這趟的信要寄給誰：訂房人和領票時有留 Email 的人，同一個信箱只寄一次。[{ email, name }]
function guestMailTo(b) {
  var seen = {}, out = [];
  var add = function (email, name) {
    var key = String(email || '').toLowerCase();
    if (!key || seen[key]) return;
    seen[key] = true;
    out.push({ email: email, name: name });
  };
  add(b.email, b.guest_name);
  readTickets().forEach(function (t) {
    if (t.booking_id === b.id && t.seat <= b.guests) add(t.email, t.name);
  });
  return out;
}
// 只能由後台的動作呼叫。kind：confirmed、cancelled（新後端換成先存起來，見 worker/src/d1/admin.js）
function sendGuestMail(b, kind) {
  var sent = 0, to = guestMailTo(b);
  lastMailError = '';
  to.forEach(function (r) {
    var t = guestMailText(kind, b, r.name);
    if (sendMail('guest', r.email, t.subject, t.body)) sent++;
  });
  return { sent: sent, total: to.length };
}

var lastMailError = ''; // 這次請求裡最後一次寄信失敗的原因

// 編輯器上方選這個函式按「執行」：檢查寄信設定、寄一封測試信給自己。
// 這裡故意不接住錯誤，有問題會直接顯示在下方「執行記錄」；第一次執行也會跳出授權視窗。
function debugMail() {
  var props = PropertiesService.getScriptProperties();
  var to = props.getProperty('OWNER_EMAIL');
  console.log('OWNER_EMAIL：' + (to || '（沒設定）'));
  console.log('Gmail 今天還能寄給幾人：' + MailApp.getRemainingDailyQuota());
  console.log('今天網站寄了幾封：寄給自己 ' + (props.getProperty('mailCount-owner') || '0') +
    '、寄給旅人 ' + (props.getProperty('mailCount-guest') || '0') + '（格式：日期|封數）');
  if (!to) throw new Error('請先到「專案設定 → 指令碼屬性」加上 OWNER_EMAIL');
  MailApp.sendEmail({ to: to, subject: '【丼步喱】寄信測試', body: '收到這封信，代表網站寄信沒問題。', name: '丼步喱・絆' });
  console.log('測試信已寄到 ' + to + '，沒看到記得找一下垃圾信匣');
}

// 所有寄信都走這裡：超過每日上限就不寄；寄信失敗不影響訂房或改狀態
function sendMail(kind, to, subject, body) {
  var props = PropertiesService.getScriptProperties();
  var key = 'mailCount-' + kind;
  var today = todayStr();
  var record = String(props.getProperty(key) || '').split('|');
  var count = record[0] === today ? Number(record[1]) || 0 : 0;
  if (count >= MAIL_LIMITS[kind]) {
    lastMailError = '今天的寄信上限到了';
    console.warn('今天的' + kind + '信件已達上限，不寄：' + subject);
    return false;
  }
  try {
    MailApp.sendEmail({ to: to, subject: subject, body: body, name: '丼步喱・絆' });
    props.setProperty(key, today + '|' + (count + 1));
    return true;
  } catch (err) {
    lastMailError = String(err.message || err);
    console.error('寄信失敗', err);
    return false;
  }
}

// 新後端（Cloudflare Worker）請這邊寄信（2026-12-14，搬家計劃 docs/plans/backend-d1/plan.md）。
// 要帶密鑰：指令碼屬性 WORKER_KEY，跟 Worker 的密鑰一樣（沒設定就一律拒絕）。每天的上限照 sendMail。
// 寄過的記 6 小時，Worker 沒收到回應再送一次也不會寄兩封。mails 每一封是兩種之一：
//   { id, subject, body }：給主人的，只會寄到 OWNER_EMAIL，對方說要寄給誰都不理
//   { id, guest: 'confirmed'｜'cancelled', to, name, b: { id, check_in, check_out, guests } }：給旅人的（後台改狀態才有），
//     內容只能是 guestMailText 那兩種。沒有 to 就是測試資料庫的：改寄給主人看樣子，不會寄給旅人
function workerKeyOk(input) {
  var key = PropertiesService.getScriptProperties().getProperty('WORKER_KEY') || '';
  return key.length >= 32 && input.key === key;
}
function workerMail(input) {
  if (!workerKeyOk(input)) return { result: 'unauthorized' };
  return withLock(function () {
    var to = ownerEmail(), cache = CacheService.getScriptCache(), done = [], bad = [];
    if (!to) return { result: 'error', error: '指令碼屬性沒有 OWNER_EMAIL', done: [], bad: [] };
    lastMailError = '';
    (Array.isArray(input.mails) ? input.mails : []).slice(0, 10).forEach(function (m) {
      var id = String(m && m.id || '').slice(0, 60), key = 'workerMail:' + id, ok;
      if (!id) return;
      if (!cache.get(key)) {
        if (m.guest) {
          var b = workerBooking(m.b), email = m.to ? cleanEmail(m.to) : '', t = b && guestMailText(String(m.guest), b, m.name);
          if (!t || (m.to && !email)) { bad.push(id); return; }   // 資料不對，重送也沒用
          ok = email ? sendMail('guest', email, t.subject, t.body) : sendMail('owner', to, '（測試）' + t.subject, '（測試資料庫的信，正式的會寄給旅人）\n\n' + t.body);
        } else ok = sendMail('owner', to, String(m.subject || '').replace(/\s+/g, ' ').slice(0, 200), String(m.body || '').slice(0, 5000));
        if (!ok) return;
        cache.put(key, '1', 6 * 3600);
      }
      done.push(id);
    });
    return { result: 'success', done: done, bad: bad, error: lastMailError };
  });
}
// 信裡用得到的訂房資料：格式不對就不寄（會放進連結和內文）
function workerBooking(b) {
  var day = /^\d{4}-\d\d-\d\d$/;
  if (!b || !/^[0-9a-f-]{20,40}$/i.test(String(b.id)) || !day.test(String(b.check_in)) || !day.test(String(b.check_out))) return null;
  return { id: String(b.id), check_in: String(b.check_in), check_out: String(b.check_out), guests: clampGuests(b.guests) };
}

// 名字是使用者填的：像網址或信箱的就不放進信裡，免得變成釣魚連結
function mailName(name) {
  var n = cleanName(name);
  return !n || /[.\/@:]/.test(n) ? '旅人' : n;
}

function formatDay(str) {
  var d = new Date(str + 'T00:00:00+08:00');
  if (isNaN(d.getTime())) return str;
  var weekday = '日一二三四五六'.charAt(Number(Utilities.formatDate(d, 'Asia/Taipei', 'u')) % 7);
  return Utilities.formatDate(d, 'Asia/Taipei', 'yyyy-MM-dd') + '（' + weekday + '）';
}

// 全站每小時的新訂房數，存在 CacheService
function hourKey() {
  return 'bookings:' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
}

function overHourlyBookings() {
  return Number(CacheService.getScriptCache().get(hourKey()) || 0) >= BOOKINGS_PER_HOUR;
}

function countHourlyBooking() {
  var cache = CacheService.getScriptCache();
  cache.put(hourKey(), String(Number(cache.get(hourKey()) || 0) + 1), 3600);
}

// 第一次貼上後，在編輯器上方選這個函式按「執行」：授權寄信權限，並收到一封測試信
function testNotify() {
  notifyOwner({ guest_name: '測試旅人', phone: '0900000000', email: '', guests: 2, check_in: '2026-01-01', check_out: '2026-01-02' });
}

// --- 入住券 ---
// 訂房的人把票夾連結（ticket.html?id=訂房 id）丟到群組，朋友輸入名字領下一張空票。
// 沒有帳號：同一個名字再領一次，就當作是同一個人換了手機，把原本那張還給他。

// 票夾：訂房資訊（不含電話）＋每張票誰領了
function getTicket(id) {
  var b = findBooking(id);
  if (!b) return { result: 'error', error: '找不到這張票' };
  return ticketView(b, readTickets());
}

function claimTicket(input) {
  var b = findBooking(input.id);
  if (!b) return { result: 'error', error: '找不到這張票' };
  if (b.status === 'cancelled') return { result: 'error', error: '這趟已經取消了' };
  if (b.check_out < todayStr()) return { result: 'error', error: '這趟已經結束了' };
  var name = cleanName(input.name);
  if (!name) return { result: 'error', error: '請寫上名字' };
  var email = cleanEmail(input.email);
  if (input.email && !email) return { result: 'error', error: 'Email 格式不太對' };

  var tickets = readTickets();
  var seats = seatsOf(b, tickets);
  var mine = seats.filter(function (s) { return s.name === name; })[0];
  if (mine) { // 已經領過，同一張還給他；之前沒留 Email、這次有留才補上。已經有的不蓋掉（2026-11-18：以前用同一個名字再領一次就能把別人的 Email 換掉）
    var t = tickets.filter(function (x) { return x.booking_id === b.id && x.seat === mine.seat && x.name === name; })[0];
    var view = ticketView(b, tickets, mine.seat);
    if (email && t && !t.email) ticketsSheet().getRange(t.row, 5).setValue(_w1(email, 'claimTicket'));
    else if (email && t && t.email && t.email !== email) view.emailKept = true;
    return view;
  }

  var free = seats.filter(function (s) { return !s.name; })[0];
  if (!free) return { result: 'full' };

  ticketsSheet().appendRow(_w1([new Date(), b.id, free.seat, name, email], 'claimTicket'));
  return ticketView(b, readTickets(), free.seat);
}

// 退票：名字要對得上；第 1 張是訂房的人，不能退（要退就整筆取消）
function unclaimTicket(input) {
  var seat = Number(input.seat);
  if (seat === 1) return { result: 'error', error: '訂房的人不能退票' };
  var name = cleanName(input.name);
  var tickets = readTickets();
  var t = tickets.filter(function (x) { return x.booking_id === input.id && x.seat === seat && x.name === name; })[0];
  if (!t) return { result: 'error', error: '找不到這張票' };

  ticketsSheet().deleteRow(_w1(t.row, 'unclaimTicket'));
  var b = findBooking(input.id);
  return b ? ticketView(b, readTickets()) : { result: 'success' };
}

function ticketView(b, tickets, seat) {
  var view = {
    result: 'success',
    booking: { id: b.id, host: b.guest_name, check_in: b.check_in, check_out: b.check_out, status: b.status, guests: b.guests },
    seats: seatsOf(b, tickets)
  };
  if (seat) view.seat = seat;
  return view;
}

// 這筆訂房的每一張票（1～guests），沒人領的 name 是空字串；人數改少時多出來的票不算
function seatsOf(b, tickets) {
  var seats = [];
  for (var n = 1; n <= b.guests; n++) seats.push({ seat: n, name: '' });
  tickets.forEach(function (t) {
    if (t.booking_id === b.id && t.seat >= 1 && t.seat <= b.guests && !seats[t.seat - 1].name) {
      seats[t.seat - 1].name = t.name;
    }
  });
  return seats;
}

function readTickets() {
  var rows = ticketsSheet().getDataRange().getValues()._rc('readTickets');
  var data = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][1]) continue;
    data.push({ row: i + 1, booking_id: String(rows[i][1]), seat: Number(rows[i][2]), name: String(rows[i][3]), email: String(rows[i][4] || '') });
  }
  return data;
}

// 沒有 Tickets 分頁就自動建一個
function ticketsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Tickets');
  if (!sheet) {
    sheet = ss.insertSheet('Tickets');
    sheet.appendRow(_w1(['timestamp', 'booking_id', 'seat', 'name', 'email'], 'ticketsSheet'));
  }
  return sheet;
}

function findBooking(id) {
  if (!id) return null;
  return readBookings(bookingsSheet()).filter(function (b) { return b.id === id; })[0] || null;
}

function clampGuests(value) {
  // 欄位被設成日期格式時讀出來是 Date（4 會變成 1900/1/3），換算回試算表的日期序號
  if (Object.prototype.toString.call(value) === '[object Date]') value = Math.round((value.getTime() - new Date(1899, 11, 30).getTime()) / 86400000);
  var n = parseInt(value, 10);
  if (!(n >= 1)) return 1;
  return Math.min(n, MAX_GUESTS);
}

// 選填的 Email：格式不對回空字串
function cleanEmail(value) {
  var s = String(value || '').trim();
  return s.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}

function cleanName(name) {
  return String(name || '').trim().slice(0, 12);
}

// --- 留言 ---

function addReview(input) {
  var name = cleanName(input.name);
  var message = String(input.message || '').trim();
  var rating = Math.round(Number(input.rating));
  if (!name) return { result: 'error', error: '要寫名字' };
  if (!message) return { result: 'error', error: '留言是空的' };
  if (message.length > REVIEW_MAX_LENGTH) return { result: 'error', error: '留言最多 ' + REVIEW_MAX_LENGTH + ' 字' };
  if (!(rating >= 1 && rating <= 5)) return { result: 'error', error: '評分要 1～5 顆星' };

  var cache = CacheService.getScriptCache();
  var hourKey = 'reviews:' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var count = Number(cache.get(hourKey) || 0);
  if (count >= REVIEWS_PER_HOUR) return { result: 'error', error: '這小時留言太多了，晚點再來' };
  // 同一句話剛剛才留過（手滑按兩次、網路慢重送）就不再寫一次
  var sameKey = 'review-last:' + name + ':' + message;
  if (cache.get(sameKey)) return { result: 'error', error: '這句剛剛留過了' };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Reviews');
  if (!sheet) sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet('Reviews');
  var now = new Date();
  // 開頭是 = + - @ 的話 Sheet 會當成公式，前面加 ' 當純文字存
  sheet.appendRow(_w1([now, asText(name), rating, asText(message)], 'addReview'));
  cache.put(hourKey, String(count + 1), 3600);
  cache.put(sameKey, '1', 10 * 60);
  return { result: 'success', type: 'review', review: { name: name, rating: rating, message: message, timestamp: now.toISOString() } };
}

function asText(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

// 新的在前面；空白列跳過；Sheet 裡被加了 ' 的不會讀到 '（Sheet 自己吃掉）
function readReviews() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Reviews');
  if (!sheet) return [];

  var rows = sheet.getDataRange().getValues()._rc('readReviews');
  var data = [];
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    if (!row[1] && !row[3]) continue;
    var time = row[0];
    data.push({
      timestamp: Object.prototype.toString.call(time) === '[object Date]' ? time.toISOString() : time,
      name: String(row[1] || ''),
      rating: Number(row[2]) || 5,
      message: String(row[3] || '')
    });
  }
  return data.reverse();
}

// --- 紅包：主人從後台發小遊戲的錢，旅人用紅包碼領進自己手機的錢包 ---
// Bonuses：A timestamp、B code、C amount（每人）、D note、E max（幾份）、F status（open／closed）
// BonusClaims：A timestamp、B code、C device（手機自己產生的亂數代號，不是個資）

function bonusSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Bonuses');
  if (!sheet) {
    sheet = ss.insertSheet('Bonuses');
    sheet.appendRow(_w1(['timestamp', 'code', 'amount', 'note', 'max', 'status'], 'bonusSheet'));
  }
  return sheet;
}

function bonusClaimsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('BonusClaims');
  if (!sheet) {
    sheet = ss.insertSheet('BonusClaims');
    sheet.appendRow(_w1(['timestamp', 'code', 'device'], 'bonusClaimsSheet'));
  }
  return sheet;
}

function readBonuses() {
  var rows = bonusSheet().getDataRange().getValues()._rc('readBonuses');
  var data = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][1]) continue;
    var time = rows[i][0];
    data.push({
      row: i + 1,
      timestamp: Object.prototype.toString.call(time) === '[object Date]' ? time.toISOString() : time,
      code: String(rows[i][1]), amount: Number(rows[i][2]) || 0, note: String(rows[i][3] || ''),
      max: Number(rows[i][4]) || 1, status: rows[i][5] === 'closed' ? 'closed' : 'open'
    });
  }
  return data;
}

function readBonusClaims() {
  var rows = bonusClaimsSheet().getDataRange().getValues()._rc('readBonusClaims');
  var data = [];
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][1]) data.push({ code: String(rows[i][1]), device: String(rows[i][2]) });
  }
  return data;
}

// 紅包碼只留大寫英數（旅人可能手打，小寫、空白都幫忙整理）
function cleanBonusCode(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

// 六碼，不用 0 O 1 I 這些長得像的
function newBonusCode(taken) {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    var code = '';
    for (var i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    if (taken.indexOf(code) < 0) return code;
  }
}

// 後台：全部的紅包，新的在前面，含已經領了幾份
function bonusList() {
  var claims = readBonusClaims();
  var bonuses = readBonuses().map(function (b) {
    return {
      code: b.code, amount: b.amount, note: b.note, max: b.max, status: b.status, timestamp: b.timestamp,
      claimed: claims.filter(function (c) { return c.code === b.code; }).length
    };
  });
  return { result: 'success', bonuses: bonuses.reverse() };
}

// 後台：發一包。amount 是每個人領到的金額，max 是幾份
function bonusCreate(input) {
  var amount = Math.round(Number(input.amount));
  var max = Math.round(Number(input.max));
  var note = String(input.note || '').trim().slice(0, 30);
  if (!(amount >= 1 && amount <= BONUS_MAX_AMOUNT)) return { result: 'error', error: '金額要 1 到 ' + BONUS_MAX_AMOUNT };
  if (!(max >= 1 && max <= BONUS_MAX_CLAIMS)) return { result: 'error', error: '份數要 1 到 ' + BONUS_MAX_CLAIMS };

  var code = newBonusCode(readBonuses().map(function (b) { return b.code; }));
  bonusSheet().appendRow(_w1([new Date(), code, amount, asText(note), max, 'open'], 'bonusCreate'));
  var list = bonusList();
  list.code = code;
  return list;
}

// 後台：收回（還沒領的份就不能領了，已經領走的不會扣回來）
function bonusClose(input) {
  var code = cleanBonusCode(input.code);
  var b = readBonuses().filter(function (x) { return x.code === code; })[0];
  if (!b) return { result: 'error', error: '找不到這包紅包' };
  bonusSheet().getRange(b.row, 6).setValue(_w1('closed', 'bonusClose'));
  return bonusList();
}

// 公開：用紅包碼領。一支手機（device）一包只能領一次，領完 max 份就沒了。不回任何個資、不寄信
function bonusClaim(input) {
  var cache = CacheService.getScriptCache();
  var triesKey = 'bonusTries:' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var tries = Number(cache.get(triesKey) || 0);
  if (tries >= BONUS_TRIES_PER_HOUR) return { result: 'error', error: '這小時太多人在領紅包了，晚點再來' };
  cache.put(triesKey, String(tries + 1), 3600);

  var code = cleanBonusCode(input.code);
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (!code) return { result: 'error', error: '要輸入紅包碼' };
  if (device.length < 8) return { result: 'error', error: '這支手機領不了（沒有裝置代號）' };

  var b = readBonuses().filter(function (x) { return x.code === code; })[0];
  if (!b) return { result: 'error', error: '沒有這個紅包碼' };
  if (b.status === 'closed') return { result: 'error', error: '這包紅包被主人收回去了' };

  var claims = readBonusClaims().filter(function (c) { return c.code === code; });
  if (claims.some(function (c) { return c.device === device; })) return { result: 'claimed' };
  if (claims.length >= b.max) return { result: 'empty' };

  bonusClaimsSheet().appendRow(_w1([new Date(), code, device], 'bonusClaim'));
  var out = { result: 'success', amount: b.amount, note: b.note, left: b.max - claims.length - 1 };
  // 登入了：同一次排隊直接把錢加進帳號（2026-11-18；以前手機領到再送一次錢包同步，大家同時領會排兩次隊、後面的人「後端在忙」）
  var lineId = input.session ? sessionUser(input.session) : null, p = lineId ? findPlayer(lineId) : null;
  if (p) {
    p.money = Math.min(WALLET_MAX, p.money + b.amount);
    p.earned = addEarned(p.earned, { bonus: { times: 1, total: b.amount, best: b.amount } });
    writeWallet(p);
    out.credited = true; out.wallet = walletView(p);
  }
  return out;
}

// --- 紅包・發（2026-12-15，玩家用自己錢包的錢發紅包，hongbao.html）---
// 使用者定的：拼手氣（每份金額隨機）、一包不設上限（錢包有多少都能發）、發出去算「花掉」上花錢・榜；沒領完的 24 小時後退回發的人（使用者沒選，先這樣做）。
// 發的時候錢直接從帳號扣（spent 也加），網頁拿回來的錢包 Wallet.adopt()；搶到的直接加進帳號（earned.hongbao）。退回的時候 spent 扣回來。
// 自己不能搶自己的（不然發給自己就能刷花錢・榜）。一個 LINE 帳號一包只能搶一次。要 LINE 登入。
// 還沒開放（HB_OPEN = false）的時候只有指令碼屬性 VISIT_TESTERS 名單的人發得了；連結拿到的人照樣搶得了（反正只有名單的人發得出來）。
// Hongbao：A timestamp、B code、C sender（line_id）、D name、E avatar、F picture（發的時候的暱稱頭像）、G amount（總額）、H n（幾份）、I note、
//          J left（還剩多少錢）、K left_n（還剩幾份）、L status（open／done 搶完／back 過期退回）、M expires、N refund（退回多少）、O mode（luck）
// HongbaoClaims：A timestamp、B code、C line_id、D name、E avatar、F picture、G amount
var HB_OPEN = true;    // 2026-12-15 16:21 使用者說「上線，有問題再說」。改 false 就只有 VISIT_TESTERS 名單的人發得了（已經發出去的照樣能搶）
var HB_HEADERS = ['timestamp', 'code', 'sender', 'name', 'avatar', 'picture', 'amount', 'n', 'note', 'left', 'left_n', 'status', 'expires', 'refund', 'mode'];
var HB_CLAIM_HEADERS = ['timestamp', 'code', 'line_id', 'name', 'avatar', 'picture', 'amount'];
var HB_MAX_N = 100;            // 一包最多分幾份
var HB_HOURS = 24;             // 幾小時沒搶完就退回
var HB_SEND_PER_HOUR = 30;     // 一個人每小時最多發幾包
var HB_GRAB_PER_HOUR = 120;    // 一個人每小時最多搶幾次（含搶不到的）
var HB_LIST = 20;              // 我的紅包：發的、搶到的各列最近幾包
function hbSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Hongbao');
  if (!sheet) { sheet = ss.insertSheet('Hongbao'); sheet.appendRow(_w1(HB_HEADERS, 'hbSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function hbClaimSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('HongbaoClaims');
  if (!sheet) { sheet = ss.insertSheet('HongbaoClaims'); sheet.appendRow(_w1(HB_CLAIM_HEADERS, 'hbClaimSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function hbRows() {
  var rows = hbSheet().getDataRange().getValues()._rc('hbRows'), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i]; if (!r[1]) continue;
    out.push({ row: i + 1, at: r[0], code: String(r[1]), sender: String(r[2]), name: String(r[3] || '旅人'), avatar: String(r[4] || ''), picture: String(r[5] || ''),
      amount: Number(r[6]) || 0, n: Number(r[7]) || 1, note: String(r[8] || ''), left: Number(r[9]) || 0, leftN: Number(r[10]) || 0,
      status: String(r[11] || 'open'), expires: r[12] instanceof Date ? r[12].getTime() : Number(r[12]) || 0, refund: Number(r[13]) || 0, mode: String(r[14] || 'luck') });
  }
  return out;
}
function hbClaimRows() {
  var rows = hbClaimSheet().getDataRange().getValues()._rc('hbClaimRows'), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i]; if (!r[1]) continue;
    out.push({ at: r[0], code: String(r[1]), lineId: String(r[2]), name: String(r[3] || '旅人'), avatar: String(r[4] || ''), picture: String(r[5] || ''), amount: Number(r[6]) || 0 });
  }
  return out;
}
function hbIso(t) { return t instanceof Date ? t.toISOString() : t ? new Date(t).toISOString() : ''; }
// 給網頁看的一包：不回任何人的 line_id。搶完了標手氣最佳（同額取先搶的）
function hbView(h, claims, me) {
  var list = claims.filter(function (c) { return c.code === h.code; });
  var expired = h.status === 'open' && h.expires <= Date.now();
  var best = -1;
  if (h.status === 'done' && list.length > 1) list.forEach(function (c, i) { if (best < 0 || c.amount > list[best].amount) best = i; });
  var mine = list.filter(function (c) { return me && c.lineId === me; })[0];
  return { code: h.code, name: h.name, avatar: h.avatar, picture: h.picture, amount: h.amount, n: h.n, note: h.note, leftN: h.leftN,
    status: expired ? 'expired' : h.status, at: hbIso(h.at), expires: hbIso(h.expires), refund: h.refund, own: !!me && h.sender === me,
    mine: mine ? mine.amount : null,
    claims: list.map(function (c, i) { return { name: c.name, avatar: c.avatar, picture: c.picture, amount: c.amount, at: hbIso(c.at), best: i === best, me: !!me && c.lineId === me }; }) };
}
function hbLimit(kind, lineId, max) {   // 每小時幾次；超過回 true
  var cache = CacheService.getScriptCache(), key = 'lim:' + kind + ':' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= max) return true;
  cache.put(key, String(n + 1), 3600);
  return false;
}
function hbCanSend(lineId) { return HB_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 拼手氣：每次在 1 ～ 剩下平均的兩倍之間隨機（最後一份拿剩下的），每份至少 $1
function hbShare(left, leftN) {
  if (leftN <= 1) return left;
  var cap = Math.floor(left / leftN * 2), share = Math.max(1, Math.floor(Math.random() * cap));
  return Math.min(share, left - (leftN - 1));
}
// 過期沒搶完的：剩下的錢退回發的人（spent 扣回來），狀態改 back。回退了多少（沒退回 0）
function hbExpire(h) {
  if (h.status !== 'open' || h.expires > Date.now()) return 0;
  var back = h.left, p = findPlayer(h.sender);
  if (back > 0 && p) {
    p.money = Math.min(WALLET_MAX, p.money + back);
    p.spent = Math.max(0, p.spent - back);
    writeWallet(p);
  }
  hbSheet().getRange(h.row, 10, 1, 3).setValues(_wv([[0, h.leftN, 'back']], 'hbExpire'));
  hbSheet().getRange(h.row, 14).setValue(_w1(back, 'hbExpire'));
  h.left = 0; h.status = 'back'; h.refund = back;
  return back;
}
// 排程：全部過期的退回（舊後端的 cronBoard 叫；新後端在 worker 的排程一包一包叫 hbExpireCode）
function hbExpireAll() {
  var n = 0;
  hbRows().forEach(function (h) { if (h.status === 'open' && h.expires <= Date.now()) { hbExpire(h); n++; } });
  return n;
}
function hbExpireCode(code) {
  var h = hbRows().filter(function (x) { return x.code === code; })[0];
  return h ? hbExpire(h) : 0;
}

// 網頁：{ type: 'hbSend', session, amount（總額）, n（幾份）, note } → { result: 'success', code, hb, wallet }
function hbSend(input) {
  var lineId = input.session ? sessionUser(input.session) : null;
  if (!lineId) return { result: 'unauthorized' };
  if (!hbCanSend(lineId)) return { result: 'error', error: '紅包・發還沒開放' };
  var amount = Math.floor(Number(input.amount)), n = Math.floor(Number(input.n));
  var note = String(input.note == null ? '' : input.note).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 30);
  if (!(n >= 1 && n <= HB_MAX_N)) return { result: 'error', error: '份數要 1 到 ' + HB_MAX_N };
  if (!(amount >= n && amount <= WALLET_MAX)) return { result: 'error', error: '每份至少 $1，總額至少要跟份數一樣多' };
  if (hbLimit('hbsend', lineId, HB_SEND_PER_HOUR)) return { result: 'error', error: '這小時發太多包了，晚點再發' };
  var p = findPlayer(lineId);
  if (!p) return { result: 'error', error: '找不到這個帳號的錢包，先去會員中心登入一次' };
  if (p.money < amount) return { result: 'error', error: '錢包不夠', wallet: walletView(p) };
  var who = visitWho(lineId), now = new Date();
  var code = newBonusCode(hbRows().map(function (h) { return h.code; }));
  p.money -= amount;
  p.spent = Math.min(WALLET_MAX, p.spent + amount);
  writeWallet(p);
  var row = [now, code, lineId, asText(who.name), who.avatar, who.picture, amount, n, note ? asText(note) : '', amount, n, 'open', new Date(now.getTime() + HB_HOURS * 3600000), 0, 'luck'];
  hbSheet().appendRow(_w1(row, 'hbSend'));
  var h = { at: now, code: code, sender: lineId, name: who.name, avatar: who.avatar, picture: who.picture, amount: amount, n: n, note: note, left: amount, leftN: n, status: 'open', expires: now.getTime() + HB_HOURS * 3600000, refund: 0, mode: 'luck' };
  return { result: 'success', code: code, hb: hbView(h, [], lineId), wallet: walletView(p) };
}
// 網頁：{ type: 'hbOpen', code, session? } → { result: 'success', hb } ／ missing。只讀，不用登入（先看是誰發的、剩幾份）
function hbOpen(input) {
  var code = cleanBonusCode(input.code), me = input.session ? sessionUser(input.session) : null;
  var h = hbRows().filter(function (x) { return x.code === code; })[0];
  if (!h) return { result: 'missing' };
  return { result: 'success', hb: hbView(h, hbClaimRows(), me) };
}
// 網頁：{ type: 'hbGrab', session, code } → success { amount, hb, wallet } ／ claimed（搶過了）／ empty（搶完了）／ expired（過期退回了）／ self（自己發的）／ missing ／ error
function hbGrab(input) {
  var lineId = input.session ? sessionUser(input.session) : null;
  if (!lineId) return { result: 'unauthorized' };
  var code = cleanBonusCode(input.code);
  if (hbLimit('hbgrab', lineId, HB_GRAB_PER_HOUR)) return { result: 'error', error: '這小時搶太多次了，晚點再來' };
  var h = hbRows().filter(function (x) { return x.code === code; })[0];
  if (!h) return { result: 'missing' };
  var claims = hbClaimRows().filter(function (c) { return c.code === code; });
  var view = function () { return hbView(h, claims, lineId); };
  if (h.sender === lineId) return { result: 'self', hb: view() };
  if (claims.some(function (c) { return c.lineId === lineId; })) return { result: 'claimed', hb: view() };
  if (h.status === 'back' || (h.status === 'open' && h.expires <= Date.now())) return { result: 'expired', hb: view() };
  if (h.status !== 'open' || h.leftN <= 0) return { result: 'empty', hb: view() };
  var p = findPlayer(lineId);
  if (!p) return { result: 'error', error: '找不到這個帳號的錢包，先去會員中心登入一次' };
  var share = hbShare(h.left, h.leftN), who = visitWho(lineId), now = new Date();
  h.left -= share; h.leftN -= 1; if (h.leftN <= 0) h.status = 'done';
  hbSheet().getRange(h.row, 10, 1, 3).setValues(_wv([[h.left, h.leftN, h.status]], 'hbGrab'));
  hbClaimSheet().appendRow(_w1([now, code, lineId, asText(who.name), who.avatar, who.picture, share], 'hbGrab'));
  claims.push({ at: now, code: code, lineId: lineId, name: who.name, avatar: who.avatar, picture: who.picture, amount: share });
  p.money = Math.min(WALLET_MAX, p.money + share);
  p.earned = addEarned(p.earned, { hongbao: { times: 1, total: share, best: share } });
  writeWallet(p);
  return { result: 'success', amount: share, hb: view(), wallet: walletView(p) };
}
// 網頁：{ type: 'hbMine', session } → { result: 'success', sent: [hb…], got: [{ code, name, avatar, picture, note, amount, at }…], refunded, total（發出去總共，扣掉退回的）, open（發得了嗎）, wallet? }
// 順便把自己過期的退回（refunded 退了多少；有退才回 wallet）
function hbMine(input) {
  var lineId = input.session ? sessionUser(input.session) : null;
  if (!lineId) return { result: 'unauthorized' };
  var all = hbRows(), claims = hbClaimRows(), refunded = 0;
  all.filter(function (h) { return h.sender === lineId; }).forEach(function (h) { refunded += hbExpire(h); });
  var byCode = {}; all.forEach(function (h) { byCode[h.code] = h; });
  var sent = all.filter(function (h) { return h.sender === lineId; }).slice(-HB_LIST).reverse().map(function (h) { return hbView(h, claims, lineId); });
  var got = claims.filter(function (c) { return c.lineId === lineId && byCode[c.code]; }).slice(-HB_LIST).reverse().map(function (c) {
    var h = byCode[c.code];
    return { code: c.code, name: h.name, avatar: h.avatar, picture: h.picture, note: h.note, amount: c.amount, at: hbIso(c.at) };
  });
  var total = all.reduce(function (t, h) { return t + (h.sender === lineId ? h.amount - h.refund : 0); }, 0);   // 發出去的總共（扣掉退回的），會員中心「花掉」拆帳用
  var out = { result: 'success', sent: sent, got: got, refunded: refunded, total: total, open: hbCanSend(lineId) };
  if (refunded > 0) { var p = findPlayer(lineId); if (p) out.wallet = walletView(p); }
  return out;
}
// 花錢・榜：每個人發出去的紅包（扣掉退回的）。{ line_id: 金額 }
function hbSpent() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Hongbao'), out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 14).getValues()._rc('hbSpent').forEach(function (r) {
    var id = String(r[2] || ''); if (id) out[id] = (out[id] || 0) + (Number(r[6]) || 0) - (Number(r[13]) || 0);
  });
  return out;
}

// 囝仔・養每個人的帳 { line_id: { net 畢業生的淨賺賠加起來, kid 正在養的花了多少 } }：雲端存檔只有新後端有（worker/src/d1/read.js 給），這裡沒有資料
function ginnaBook() { return {}; }

// --- 聚寶盆（2026-12-08）：有道具的人每天免費刮一張票價 $100,000 的刮刮樂 ---
// 刮刮樂本身是純前端，但這張是白拿的，開獎放後端：一個帳號一天（台灣時間）一張，錢直接加進帳號（earned.jubao），網頁照開出來的獎金畫票面讓人刮。
// 獎金表：回收率 88%（跟其他刮刮樂差不多），中獎率約 64%；表要跟 scratch.html 的 GAMES.jubao.table 一樣（網頁的獎金表、機率顯示用那份）。
var JUBAO_TABLE = [[30000000, 0.0005], [5000000, 0.002], [1000000, 0.01], [500000, 0.02], [200000, 0.06], [100000, 0.15], [50000, 0.2], [30000, 0.2]];
var JUBAO_HEADERS = ['timestamp', 'date', 'line_id', 'prize', 'kind'];   // kind：空的是每天那張、gift 是主人送的那張
function jubaoSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Jubao');
  if (!sheet) { sheet = ss.insertSheet('Jubao'); sheet.appendRow(_w1(JUBAO_HEADERS, 'jubaoSheet')); sheet.setFrozenRows(1); }
  else if (sheet.getLastColumn() < JUBAO_HEADERS.length) sheet.getRange(1, 1, 1, JUBAO_HEADERS.length).setValues(_wv([JUBAO_HEADERS], 'jubaoSheet'));
  return sheet;
}
function jubaoRoll() {
  var r = Math.random();
  for (var i = 0; i < JUBAO_TABLE.length; i++) { if (r < JUBAO_TABLE[i][1]) return JUBAO_TABLE[i][0]; r -= JUBAO_TABLE[i][1]; }
  return 0;
}
// --- 主人送聚寶盆（2026-12-08，使用者：「用後台發票價 10 萬的刮刮樂，勾選玩家發放」；選了「就用聚寶盆那張」）---
// 一次性的：送幾張就能刮幾張，不佔「每天一張」、不用有聚寶盆道具。Sheet JubaoGifts：A timestamp、B line_id、C n（送 +N、刮掉 -1）、D note、E key
var JUBAO_GIFT_HEADERS = ['timestamp', 'line_id', 'n', 'note', 'key'];
function jubaoGiftSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('JubaoGifts');
  if (!sheet) { sheet = ss.insertSheet('JubaoGifts'); sheet.appendRow(_w1(JUBAO_GIFT_HEADERS, 'jubaoGiftSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function jubaoGiftLeft() {   // { line_id: 還沒刮的張數 }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('JubaoGifts'), left = {};
  if (!sheet || sheet.getLastRow() < 2) return left;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues()._rc('jubaoGiftLeft').forEach(function (r) { var id = String(r[1] || ''); if (id) left[id] = (left[id] || 0) + (Number(r[2]) || 0); });
  return left;
}
// admin：{ type: 'gaJubaoGift', token, keys: [玩家代號…] 或 all: true, n（每人幾張 1～10）, note } → gaPlayers() ＋ gifted（送了幾個人）
function gaJubaoGift(input) {
  var n = Math.floor(Number(input.n) || 0);
  if (n < 1 || n > 10) return { result: 'error', error: '每人送 1～10 張' };
  var keys = Array.isArray(input.keys) ? input.keys.map(String) : [], all = input.all === true;
  var who = gaPlayerRows().filter(function (p) { return all || keys.indexOf(p.key) >= 0; });
  if (!who.length) return { result: 'error', error: '沒有選到人' };
  var note = String(input.note || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60), now = new Date();
  var rows = who.map(function (p) { return [now, p.lineId, n, note ? asText(note) : '', p.key]; });
  var sheet = jubaoGiftSheet();
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(_wv(rows, 'gaJubaoGift'));
  var out = gaPlayers(); out.gifted = who.length; return out;
}
// 網頁（刮刮樂打開時、登入了才問）：{ type: 'jubaoStatus', session } → { gifts（主人送的還剩幾張）, done（今天那張刮過了沒，有道具才有意義）, date }
function jubaoStatus(input) {
  var lineId = input.session ? sessionUser(input.session) : null;
  if (!lineId) return { result: 'unauthorized' };
  return { result: 'success', gifts: Math.max(0, jubaoGiftLeft()[lineId] || 0), done: jubaoDoneToday(lineId) !== null, date: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd') };
}
// 今天（台灣時間）每天那張刮了多少；沒刮回 null（主人送的那幾張不算）
function jubaoDoneToday(lineId) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jubao');
  if (!sheet || sheet.getLastRow() < 2) return null;
  var today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'), last = sheet.getLastRow();
  var from = Math.max(2, last - 499), cols = Math.min(5, sheet.getLastColumn()), rows = sheet.getRange(from, 1, last - from + 1, cols).getValues()._rc('jubaoDoneToday');   // 只看最近 500 筆就夠
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][4] || '') === 'gift') continue;
    var d = rows[i][1] instanceof Date ? Utilities.formatDate(rows[i][1], 'Asia/Taipei', 'yyyy-MM-dd') : String(rows[i][1]);
    if (d === today && String(rows[i][2]) === lineId) return Number(rows[i][3]) || 0;
  }
  return null;
}
// 網頁：{ type: 'jubaoDraw', session, gift? } → success { prize, date, wallet, gifts } ／ done { prize, date }（今天刮過了）／ error
// gift: true 是刮主人送的那張（要還有剩），不然是每天那張（要有聚寶盆道具、今天還沒刮）
function jubaoDraw(input) {
  var lineId = input.session ? sessionUser(input.session) : null;
  if (!lineId) return { result: 'unauthorized' };
  var gift = input.gift === true, today = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'), left = 0;
  if (gift) {
    left = jubaoGiftLeft()[lineId] || 0;
    if (left <= 0) return { result: 'error', error: '主人送的聚寶盆刮完了' };
  } else {
    if (!perksFor(lineId).some(function (x) { return x.perk === 'jubao'; })) return { result: 'error', error: '沒有聚寶盆' };
    var done = jubaoDoneToday(lineId);
    if (done !== null) return { result: 'done', prize: done, date: today };
  }
  var p = findPlayer(lineId);
  if (!p) return { result: 'error', error: '找不到這個帳號的錢包，先去會員中心登入一次' };
  var prize = jubaoRoll();
  p.money = Math.min(WALLET_MAX, p.money + prize);
  p.earned = addEarned(p.earned, { jubao: { times: 1, total: prize, best: prize } });
  writeWallet(p);
  jubaoSheet().appendRow(_w1([new Date(), "'" + today, lineId, prize, gift ? 'gift' : ''], 'jubaoDraw'));
  if (gift) jubaoGiftSheet().appendRow(_w1([new Date(), lineId, -1, '刮掉一張', ''], 'jubaoDraw'));
  return { result: 'success', prize: prize, date: today, wallet: walletView(p), gifts: gift ? left - 1 : undefined };
}

// --- LINE 登入、小遊戲錢包 ---
// 網頁用 LIFF 拿到 LINE 的 ID token，送來這裡；這裡拿去問 LINE 是不是真的、是誰，
// 驗過了才發一張網站自己的通行證（session）。不能相信網頁自己說的使用者代號。

function playersSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Players');
  if (!sheet) {
    sheet = ss.insertSheet('Players');
    sheet.appendRow(_w1(['created', 'line_id', 'name', 'picture', 'money', 'spent', 'earned', 'updated', 'gongde', 'shop', 'syncs'], 'playersSheet'));
  }
  return sheet;
}

// 坐洗部店面升級：{ lv: { shampoo: 2, … }, spent }，存在 Players 的 J 欄（JSON）。等級只升不降，合併時每一項取高的
function cleanShop(s) {
  s = s && typeof s === 'object' ? s : {};
  var lv = {}, raw = s.lv && typeof s.lv === 'object' && !Array.isArray(s.lv) ? s.lv : {}, keys = Object.keys(raw);
  if (keys.length > 80) return null;  // 六家店合起來 40 項（2026-11-17 從 40 調到 80），留空間給之後的店
  for (var i = 0; i < keys.length; i++) {
    var n = cleanMoney(raw[keys[i]] || 0, 0, 10);
    if (!/^[a-z]{1,16}$/.test(keys[i]) || n === null) return null;
    if (n) lv[keys[i]] = n;
  }
  var spent = cleanMoney(s.spent || 0, 0, WALLET_MAX);
  if (spent === null) return null;
  return { lv: lv, spent: spent };
}

function mergeShop(a, b) {
  var out = { lv: {}, spent: Math.max(a.spent || 0, b.spent || 0) };
  [a.lv || {}, b.lv || {}].forEach(function (lv) {
    Object.keys(lv).forEach(function (k) { out.lv[k] = Math.max(out.lv[k] || 0, lv[k]); });
  });
  return out;
}

// 功德：{ donated 累積捐了多少, oil 光明燈剩多少燈油, oils 其他燈剩多少 { caishen, taisui, wenchang, yuelao }, lamps 點過幾盞, lit 點燈花了多少 }，存在 Players 的 I 欄（JSON）
function cleanGongde(g, allowNegative) {
  g = g && typeof g === 'object' ? g : {};
  var lo = allowNegative ? -WALLET_MAX : 0;
  var donated = cleanMoney(g.donated || 0, 0, WALLET_MAX);
  var oil = cleanMoney(g.oil || 0, lo, WALLET_MAX);
  var lamps = cleanMoney(g.lamps || 0, 0, 1000000);
  var lit = cleanMoney(g.lit || 0, 0, WALLET_MAX);
  if (donated === null || oil === null || lamps === null || lit === null) return null;
  // 其他種燈的燈油（財神、太歲、文昌、月老…）：小寫英文 key，最多 10 種
  var oils = {}, raw = g.oils && typeof g.oils === 'object' && !Array.isArray(g.oils) ? g.oils : {}, keys = Object.keys(raw);
  if (keys.length > 10) return null;
  for (var i = 0; i < keys.length; i++) {
    var v = cleanMoney(raw[keys[i]] || 0, lo, WALLET_MAX);
    if (!/^[a-z]{1,16}$/.test(keys[i]) || v === null) return null;
    if (v) oils[keys[i]] = v;
  }
  return { donated: donated, oil: oil, lamps: lamps, lit: lit, oils: oils };
}

function findPlayer(lineId) {
  var rows = playersSheet().getDataRange().getValues()._rc('findPlayer');
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) !== lineId) continue;
    var earned = {}, gongde = {}, shop = {};
    try { earned = JSON.parse(rows[i][6] || '{}') || {}; } catch (e) { }
    try { gongde = JSON.parse(rows[i][8] || '{}') || {}; } catch (e) { }
    try { shop = JSON.parse(rows[i][9] || '{}') || {}; } catch (e) { }
    var syncs = [];
    try { syncs = JSON.parse(rows[i][10] || '[]') || []; } catch (e) { }
    return {
      row: i + 1, lineId: lineId, name: String(rows[i][2] || ''), picture: String(rows[i][3] || ''),
      money: Number(rows[i][4]) || 0, spent: Number(rows[i][5]) || 0, earned: cleanEarned(earned) || {},
      gongde: cleanGongde(gongde) || { donated: 0, oil: 0, lamps: 0, lit: 0, oils: {} },
      shop: cleanShop(shop) || { lv: {}, spent: 0 },
      syncs: Array.isArray(syncs) ? syncs.slice(-SYNC_IDS_KEPT) : []
    };
  }
  return null;
}

// 問 LINE 這張 ID token 是不是真的、是誰的。不是真的回 null
function verifyLineToken(idToken) {
  if (!idToken || idToken.length > 4000) return null;
  var res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'post',
    payload: { id_token: idToken, client_id: LINE_LOGIN_CHANNEL_ID },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return null;
  var p = JSON.parse(res.getContentText());
  if (String(p.aud) !== LINE_LOGIN_CHANNEL_ID || !p.sub) return null;
  return { sub: String(p.sub), name: String(p.name || '旅人').slice(0, 20), picture: /^https:\/\//.test(p.picture || '') ? String(p.picture) : '' };
}

// 第一次貼上後，在編輯器選這個函式按「執行」：授權「連到外部服務」（跟 LINE 驗證要用）
function authorizeLine() {
  var res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'post', payload: { id_token: 'test', client_id: LINE_LOGIN_CHANNEL_ID }, muteHttpExceptions: true
  });
  Logger.log('連得到 LINE（這次用假的 token，回 400 是正常的）：' + res.getResponseCode());
}

// --- 登入通行證：存在 Sessions 分頁 ---
// 以前存在指令碼屬性 sess:<uuid>，可是指令碼屬性總共只能放 500 KB（大約 6,700 張），只有登出才會刪，滿了所有人都登入不了。
// Sessions：A created、B session、C line_id、D last_used（最多六小時記一次）。查的時候先看 CacheService（六小時），沒有才翻分頁。
// 舊的 sess: 屬性照樣認得（還沒搬的人不會被登出）；在編輯器執行 migrateSessions() 一次搬完，搬完指令碼屬性就空出來了。
var SESSION_CACHE_SEC = 21600;
function sessionsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Sessions');
  if (!sheet) {
    sheet = ss.insertSheet('Sessions');
    sheet.appendRow(_w1(['created', 'session', 'line_id', 'last_used'], 'sessionsSheet'));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 2, 1000, 2).setNumberFormat('@');  // 通行證、LINE 代號當文字存，不要被 Sheet 猜成數字或日期
  }
  return sheet;
}
function findSessionRow(sheet, session) {
  var n = sheet.getLastRow() - 1;
  if (n < 1) return 0;
  var ids = sheet.getRange(2, 2, n, 1).getValues()._rc('findSessionRow');
  for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === session) return i + 2;  // 新的在下面，從下面找
  return 0;
}
function sessionUser(session) {
  session = String(session || '');
  if (!/^[0-9a-f-]{20,60}$/i.test(session)) return null;
  var cache = CacheService.getScriptCache(), key = 'sess:' + session, hit = cache.get(key);
  if (hit) return hit === '-' ? null : hit;
  var sheet = sessionsSheet(), row = findSessionRow(sheet, session), id = null;
  if (row) {
    id = String(sheet.getRange(row, 3).getValue() || '') || null;
    if (id) sheet.getRange(row, 4).setValue(_w1(new Date(), 'sessionUser'));
  } else {
    id = PropertiesService.getScriptProperties().getProperty(key);  // 還沒搬的舊通行證
  }
  cache.put(key, id || '-', id ? SESSION_CACHE_SEC : 300);
  return id;
}
function newSession(lineId) {
  var session = Utilities.getUuid(), now = new Date();
  sessionsSheet().appendRow(_w1([now, session, lineId, now], 'newSession'));
  CacheService.getScriptCache().put('sess:' + session, lineId, SESSION_CACHE_SEC);
  return session;
}
function dropSession(session) {
  session = String(session || '');
  if (!/^[0-9a-f-]{20,60}$/i.test(session)) return;
  var sheet = sessionsSheet(), row = findSessionRow(sheet, session);
  if (row) sheet.deleteRow(_w1(row, 'dropSession'));
  PropertiesService.getScriptProperties().deleteProperty('sess:' + session);
  CacheService.getScriptCache().put('sess:' + session, '-', 300);
}

// 在編輯器選這個按「執行」：把指令碼屬性裡的舊通行證（sess:…）全部搬到 Sessions 分頁，搬完刪掉。可以重複執行。
function migrateSessions() {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties(), sheet = sessionsSheet();
  var have = {}, n = sheet.getLastRow() - 1;
  if (n > 0) sheet.getRange(2, 2, n, 1).getValues()._rc('migrateSessions').forEach(function (r) { have[String(r[0])] = true; });
  var rows = [], keys = Object.keys(all).filter(function (k) { return k.indexOf('sess:') === 0; }), bytes = 0;
  Object.keys(all).forEach(function (k) { bytes += k.length + String(all[k]).length; });
  keys.forEach(function (k) {
    var session = k.slice(5);
    if (!have[session] && all[k]) rows.push([new Date(), session, all[k], '']);
  });
  if (rows.length) {
    var start = sheet.getLastRow() + 1;
    sheet.getRange(start, 2, rows.length, 2).setNumberFormat('@');
    sheet.getRange(start, 1, rows.length, 4).setValues(_wv(rows, 'migrateSessions'));
  }
  keys.forEach(function (k) { props.deleteProperty(k); });
  Logger.log('指令碼屬性原本用了大約 ' + Math.round(bytes / 1024) + ' KB（上限 500 KB），裡面有 ' + keys.length + ' 張舊通行證。' +
    '搬了 ' + rows.length + ' 張到 Sessions 分頁，指令碼屬性裡的都刪掉了。Sessions 分頁現在有 ' + (sheet.getLastRow() - 1) + ' 張。');
}

// 網頁送來的錢包數字：都要是合理範圍的整數，不對就整包不收
function cleanMoney(v, min, max) {
  var n = Number(v);
  if (!isFinite(n) || Math.round(n) !== n || n < min || n > max) return null;
  return n;
}

function cleanEarned(earned) {
  if (!earned || typeof earned !== 'object' || Array.isArray(earned)) return null;
  var out = {}, keys = Object.keys(earned);
  if (keys.length > 40) return null;   // 2026-12-04 從 20 放寬：賺錢的來源已經 18 種（加了魚缸），超過會整包錢包同步被擋
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i], e = earned[k];
    if (!/^[a-z]{1,16}$/.test(k) || !e || typeof e !== 'object') return null;
    var times = cleanMoney(e.times, 0, 1000000), total = cleanMoney(e.total, 0, WALLET_MAX), best = cleanMoney(e.best, 0, WALLET_MAX);
    if (times === null || total === null || best === null) return null;
    out[k] = { times: times, total: total, best: best };
  }
  return out;
}

function addEarned(base, more) {
  Object.keys(more).forEach(function (k) {
    var b = base[k] || (base[k] = { times: 0, total: 0, best: 0 });
    b.times += more[k].times;
    b.total = Math.min(WALLET_MAX, b.total + more[k].total);
    b.best = Math.max(b.best, more[k].best);
  });
  return base;
}

function walletView(p) {
  return { money: p.money, spent: p.spent, earned: p.earned, gongde: p.gongde, shop: p.shop, perks: perksFor(p.lineId) };
}

function writeWallet(p) {
  playersSheet().getRange(p.row, 5, 1, 7).setValues(_wv([[p.money, p.spent, JSON.stringify(p.earned), new Date(), JSON.stringify(p.gongde), JSON.stringify(p.shop), JSON.stringify(p.syncs || [])]], 'writeWallet'));
}

// 錢包同步的「這包變化」編號：手機沒收到回覆會用同一個編號再送，後端看過就不再加一次
// （iPhone 上回覆常常收不到，以前同一包會被加兩三次，錢被扣到 0）。存在 Players 的 K 欄，留最近 SYNC_IDS_KEPT 個
var SYNC_IDS_KEPT = 40;
function cleanSyncId(v) {
  v = String(v || '');
  return /^[A-Za-z0-9-]{8,40}$/.test(v) ? v : '';
}

// 公開：LINE 登入。第一次登入的人，用這支手機原本的錢包開帳號
function lineLogin(input) {
  var cache = CacheService.getScriptCache();
  var hourKey = 'lineLogins:' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var count = Number(cache.get(hourKey) || 0);
  if (count >= LINE_LOGINS_PER_HOUR) return { result: 'error', error: '這小時登入的人太多了，晚點再來' };
  cache.put(hourKey, String(count + 1), 3600);

  var who = verifyLineToken(String(input.idToken || ''));
  if (!who) return { result: 'error', error: 'LINE 登入驗證不過，再試一次' };

  // 問 LINE 那段比較慢，不排隊；只有查帳號、開帳號這一下排隊（同一個人兩支手機同時登入才不會開出兩個帳號）
  var isNew = false;
  var p = withLock(function () {
    var sheet = playersSheet();
    if (!sheet.getRange(1, 9).getValue()) sheet.getRange(1, 9).setValue(_w1('gongde', 'lineLogin')); // 舊表補上功德、店面那兩欄的標題
    if (!sheet.getRange(1, 10).getValue()) sheet.getRange(1, 10).setValue(_w1('shop', 'lineLogin'));
    if (!sheet.getRange(1, 11).getValue()) sheet.getRange(1, 11).setValue(_w1('syncs', 'lineLogin'));
    var localShop = cleanShop((input.wallet || {}).shop);
    var found = findPlayer(who.sub);
    if (found) {
      playersSheet().getRange(found.row, 3, 1, 2).setValues(_wv([[asText(who.name), who.picture]], 'lineLogin'));
      // 這支手機登入前買過的店面升級，併進帳號
      if (localShop && Object.keys(localShop.lv).length) {
        found.shop = mergeShop(found.shop, localShop);
        playersSheet().getRange(found.row, 10).setValue(_w1(JSON.stringify(found.shop), 'lineLogin'));
      }
      return found;
    }
    isNew = true;
    var w = input.wallet || {};
    var money = cleanMoney(w.money, 0, WALLET_MAX), spent = cleanMoney(w.spent, 0, WALLET_MAX), earned = cleanEarned(w.earned);
    var gongde = cleanGongde(w.gongde) || { donated: 0, oil: 0, lamps: 0, lit: 0, oils: {} };
    playersSheet().appendRow(_w1([new Date(), who.sub, asText(who.name), who.picture,
      money === null ? WALLET_START : money, spent === null ? 0 : spent, JSON.stringify(earned || {}), new Date(), JSON.stringify(gongde),
      JSON.stringify(localShop || { lv: {}, spent: 0 })], 'lineLogin'));
    return findPlayer(who.sub);
  });
  if (!p) return { result: 'error', error: '帳號開不起來，再試一次' };
  if (p.result) return p;  // 排不到隊

  var session = newSession(who.sub);
  var player = walletView(p);
  player.name = who.name;
  player.picture = who.picture;
  var pf = playerProfile(p.row);
  player.nick = pf.nick; player.avatar = pf.avatar;
  player.isNew = isNew;
  return { result: 'success', session: session, player: player };
}

// --- 暱稱、指定頭像（Players 的 M nick、N avatar）---
// LINE 的名字、大頭貼（C、D）不動，登入時照樣更新；有暱稱或指定頭像就優先顯示它（排行榜），沒有才用 LINE 的。
// 頭像只能從網站的角色挑（AVATAR_KEYS，網頁 assets/avatar.js 畫），不收上傳的圖。
var AVATAR_KEYS = ['julie', 'appleduck', 'raccoon', 'captain', 'cat', 'dog', 'mole', 'nugget', 'xiaowu', 'yaya', 'ito'];
var PROFILE_OPS_PER_HOUR = 60;
function playerProfile(row) {
  var v = playersSheet().getRange(row, 13, 1, 2).getValues()._rc('playerProfile')[0];
  var nick = String(v[0] || '').replace(/^'/, '').trim().slice(0, 12), avatar = String(v[1] || '');
  return { nick: nick, avatar: AVATAR_KEYS.indexOf(avatar) >= 0 ? avatar : '' };
}
// { type: 'profile', session, nick?, avatar? }：有帶的欄位才改（空字串＝清掉、改回用 LINE 的），沒帶就只是讀
function profileSet(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var cache = CacheService.getScriptCache(), key = 'profile:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= PROFILE_OPS_PER_HOUR) return { result: 'error', error: '這小時改太多次了，晚點再來' };
  cache.put(key, String(n + 1), 3600);
  var p = findPlayer(lineId);
  if (!p) return { result: 'unauthorized' };
  var sheet = playersSheet();
  if (input.nick !== undefined || input.avatar !== undefined) {
    var head = sheet.getRange(1, 13, 1, 2).getValues()._rc('profileSet')[0];
    if (!head[0] || !head[1]) sheet.getRange(1, 13, 1, 2).setValues(_wv([['nick', 'avatar']], 'profileSet'));
  }
  if (input.nick !== undefined) {
    var nick = String(input.nick == null ? '' : input.nick).replace(/[\r\n\t]/g, ' ').trim().slice(0, 12);
    sheet.getRange(p.row, 13).setValue(_w1(nick ? asText(nick) : '', 'profileSet'));
  }
  if (input.avatar !== undefined) {
    var av = String(input.avatar || '');
    if (av && AVATAR_KEYS.indexOf(av) < 0) return { result: 'error', error: '沒有這個頭像' };
    sheet.getRange(p.row, 14).setValue(_w1(av, 'profileSet'));
  }
  var pf = playerProfile(p.row);
  return { result: 'success', profile: { name: p.name, picture: p.picture, nick: pf.nick, avatar: pf.avatar } };
}

function lineLogout(input) {
  if (sessionUser(input.session)) dropSession(input.session);
  return { result: 'success' };
}

// 要登入：把這支手機剛剛賺的、花的（delta）加進帳號，回傳帳號現在的錢包。delta 全是 0 就是單純讀一次
// 送的是「變了多少」不是「現在多少」，兩支手機同時玩才不會互相蓋掉
function walletSync(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };

  var cache = CacheService.getScriptCache();
  var hourKey = 'walletSync:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var count = Number(cache.get(hourKey) || 0);
  if (count >= WALLET_SYNCS_PER_HOUR) return { result: 'error', error: '同步太多次了，晚點再來' };
  cache.put(hourKey, String(count + 1), 3600);

  var d = input.delta || {};
  var money = cleanMoney(d.money || 0, -WALLET_MAX, WALLET_MAX), spent = cleanMoney(d.spent || 0, 0, WALLET_MAX), earned = cleanEarned(d.earned || {});
  var gd = cleanGongde(d.gongde, true);  // 燈油可以是負的（刮刮樂用掉的）
  var shop = d.shop ? cleanShop(d.shop) : null;  // 店面送的是整份，不是變化量
  if (money === null || spent === null || earned === null || gd === null || (d.shop && !shop)) return { result: 'error', error: '錢包的數字不對' };

  var changed = money || spent || Object.keys(earned).length || gd.donated || gd.oil || gd.lamps || gd.lit || Object.keys(gd.oils).length || !!shop;
  var sid = cleanSyncId(input.sid);
  // 單純讀不用排隊；有加減錢才排隊（讀出來、加上去、寫回去要一口氣做完，兩支手機同時送才不會少算）
  var read = function () {
    var p = findPlayer(lineId);
    if (!p) return { result: 'unauthorized' };
    // 同一包已經加過了（上次的回覆手機沒收到）：不再加，直接回現在的錢包
    if (changed && sid && p.syncs.indexOf(sid) >= 0) return { result: 'success', wallet: walletView(p), dup: true };
    if (changed) {
      if (sid) { p.syncs.push(sid); p.syncs = p.syncs.slice(-SYNC_IDS_KEPT); }
      p.money = Math.max(0, Math.min(WALLET_MAX, p.money + money));
      p.spent = Math.min(WALLET_MAX, p.spent + spent);
      p.earned = addEarned(p.earned, earned);
      p.gongde = {
        donated: Math.min(WALLET_MAX, p.gongde.donated + gd.donated),
        oil: Math.max(0, Math.min(WALLET_MAX, p.gongde.oil + gd.oil)),
        lamps: p.gongde.lamps + gd.lamps,
        lit: Math.min(WALLET_MAX, p.gongde.lit + gd.lit),
        oils: p.gongde.oils
      };
      Object.keys(gd.oils).forEach(function (k) {
        var v = Math.max(0, Math.min(WALLET_MAX, (p.gongde.oils[k] || 0) + gd.oils[k]));
        if (v) p.gongde.oils[k] = v; else delete p.gongde.oils[k];
      });
      if (Object.keys(p.gongde.oils).length > 10) return { result: 'error', error: '燈太多種了' };
      if (shop) p.shop = mergeShop(p.shop, shop);
      writeWallet(p);
    }
    return { result: 'success', wallet: walletView(p) };
  };
  return changed ? withLock(read) : read();
}

// --- 工具 ---

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// Sheet 會把日期字串轉成 Date，這裡轉回台灣時間的 yyyy-MM-dd，避免時區差一天
function toDateStr(value) {
  return value instanceof Date ? Utilities.formatDate(value, 'Asia/Taipei', 'yyyy-MM-dd') : value;
}

// --- 坐洗・泡：每一顆頭的紀錄 ---
// 洗完網頁送上來，一列一顆頭，存在 Washes 分頁（之後排行榜、圖鑑用）。
// 有登入 LINE 的記 line_id（不回給任何人）；沒登入的只有手機代號（亂數，不是個資）。
// 不寄信、不回任何資料，只回存了幾顆。網頁送的數字改得動（朋友間玩，不防），這裡只擋格式和數量。

var WASH_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'who', 'style', 'total', 'grade',
  'squeeze', 'rub', 'scratch', 'style_score', 'pat', 'pumps', 'want', 'drip', 'coverage', 'rub_ms',
  'hits', 'force', 'shape', 'strokes', 'pat_marks', 'face_pokes', 'ear_pokes', 'order', 'order_done',
  'wage', 'tip', 'order_tip', 'ms', 'login', 'extra'];

function washesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Washes');
  if (!sheet) {
    sheet = ss.insertSheet('Washes');
    sheet.appendRow(_w1(WASH_HEADERS, 'washesSheet'));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function washNum(v, min, max) {
  var n = Number(v);
  if (!isFinite(n)) return '';
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

function washText(v, max) {
  return asText(String(v == null ? '' : v).replace(/[\r\n\t]/g, ' ').slice(0, max));
}

function washKey(v) {
  v = String(v || '');
  return /^[a-z]{1,12}$/.test(v) ? v : '';
}

// 一顆頭變成一列；格式不對回 null（整顆不收）
function washRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var parts = r.parts || {}, pay = r.pay || {}, pokes = r.pokes || {}, order = r.order || null;
  var want = Array.isArray(r.want) ? r.want.slice(0, 2).map(function (x) { return washNum(x, 0, 20); }).join('-') : '';
  var extra = { cat: !!r.cat, dog: !!r.dog, glasses: washKey(r.glasses), mustache: !!r.mustache, freckles: !!r.freckles };
  return [
    now, at, lineId || '', device,
    washText(r.who, 30), washKey(r.style), washNum(r.total, 0, 100), washText(r.grade, 2),
    washNum(parts.squeeze, 0, 15), washNum(parts.rub, 0, 25), washNum(parts.scratch, 0, 30), washNum(parts.style, 0, 10), washNum(parts.pat, 0, 20),
    washNum(r.pumps, 0, 20), want, !!r.drip, washNum(r.coverage, 0, 1), r.rubMs == null ? '' : washNum(r.rubMs, 0, 60000),
    washNum(r.hits, 0, 14), washText(r.force, 20), washKey(r.shape), washNum(r.strokes, 0, 200), washText(r.patMarks, 8),
    washNum(pokes.face, 0, 999), washNum(pokes.ear, 0, 999),
    order ? washKey(order.id) : '', order ? !!order.done : '',
    washNum(pay.wage, 0, 100000), washNum(pay.tip, 0, 100000), washNum(pay.order, 0, 100000),
    washNum(r.ms, 0, 3600000), !!r.login, JSON.stringify(extra)
  ];
}

// 在編輯器選這個按「執行」：先把 Washes 分頁建出來，順便確認編輯器裡是新的程式
function setupWashes() {
  var sheet = washesSheet();
  Logger.log('Washes 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 顆頭。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function washLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'washRows' + ':' + hour, gate = logGate('wash', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= WASH_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > WASH_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站洗太多頭了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;  // 通行證不對就當沒登入，照樣存
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = washRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    // appendRow 不排隊也不會兩個人寫到同一列（一次通常只有一顆）
    var sheet = washesSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'washLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}


// --- 排行榜（rank.html：打工・榜、花錢・榜）---
// 只有用 LINE 登入過的玩家：賺多少、做幾次從 Players 的 earned 讀，單場最高分從 Washes／Cleans 讀（同分比快）。
// 花錢：Players 的 spent（全部花掉的）拆成店面升級（shop.spent，洗頭店＋菜園農具＋早餐店）、捐香油錢（gongde.donated）、點燈（gongde.lit），剩下的算刮刮樂。
// 公開：回 LINE 名字和大頭貼，不回 line_id；有帶 session 的話把自己那列標 me。算好的榜存 CacheService 5 分鐘。

// 排行榜：排程 cronBoard() 每 5 分鐘先算好存快取（2026-11-18，使用者定的），打開排行榜只讀現成的。
// 快取一筆最多 100KB，榜大了就切成好幾段存（BOARD_CHUNK 個字一段，中文一字最多 3 bytes 也放得下）。
// 存 10 分鐘：排程哪天停了，過期後有人打開就當場算（跟以前一樣），不會壞。
var BOARD_CACHE_KEY = 'board:v18', BOARD_CACHE_SEC = 600, BOARD_CHUNK = 30000;
function boardCachePut(board) {
  var s = JSON.stringify(board), n = Math.ceil(s.length / BOARD_CHUNK), m = {};
  for (var i = 0; i < n; i++) m[BOARD_CACHE_KEY + ':' + i] = s.slice(i * BOARD_CHUNK, (i + 1) * BOARD_CHUNK);
  m[BOARD_CACHE_KEY] = String(n);
  try { CacheService.getScriptCache().putAll(m, BOARD_CACHE_SEC); } catch (e) { console.warn('排行榜存不進快取：' + e); }
}
function boardCacheGet() {
  var cache = CacheService.getScriptCache(), n = Number(cache.get(BOARD_CACHE_KEY));
  if (!n) return null;
  var keys = [];
  for (var i = 0; i < n; i++) keys.push(BOARD_CACHE_KEY + ':' + i);
  var got = cache.getAll(keys), parts = [];
  for (var j = 0; j < n; j++) { if (got[keys[j]] == null) return null; parts.push(got[keys[j]]); }
  try { return JSON.parse(parts.join('')); } catch (e) { return null; }
}

// 每張紀錄表怎麼併成「每個人最好的一場」：cols 讀幾欄，merge(best, row) 把一列併進去（best 用 line_id 當 key）
// 單場最高分（Washes G total／AE ms、Cleans F total／AA ms）：分數高的贏，同分比快
function mergeTopScore(totalCol, msCol) {
  return function (best, r) {
    var id = String(r[2] || ''), total = Number(r[totalCol]), ms = Number(r[msCol]) || 0;
    if (!id || r[totalCol] === '' || !isFinite(total)) return;
    var b = best[id];
    if (!b || total > b.score || (total === b.score && ms && (!b.ms || ms < b.ms))) best[id] = { score: total, ms: ms };
  };
}
var BOARD_SOURCES = {
  // 貨運：一般模式最長的連撈（K max_combo，一樣長比運費多 E total）和一趟最多賺多少；
  // 無盡模式（AO mode = endless）航最遠（AQ dist，百分之一海里，同樣遠比運費）和一趟最多賺多少
  Ships: { cols: 43, merge: function (best, r) {
    var id = String(r[2] || '');
    if (!id) return;
    var total = Number(r[4]) || 0, n = Number(r[10]) || 0;
    var b = best[id] || (best[id] = { normal: null, combo: null, money: null, far: null });
    if (r[40] !== 'endless') {
      if (b.normal == null || total > b.normal) b.normal = total;
      if (n && (!b.combo || n > b.combo.n || (n === b.combo.n && total > b.combo.total))) b.combo = { n: n, total: total, picked: Number(r[9]) || 0 };
      return;
    }
    var dist = Number(r[42]) || 0, zone = Number(r[41]) || 1, ms = Number(r[37]) || 0;
    if (!b.far || dist > b.far.dist || (dist === b.far.dist && total > b.far.total)) b.far = { dist: dist, zone: zone, total: total, ms: ms };
    if (!b.money || total > b.money.total) b.money = { total: total, ms: ms, zone: zone, dist: dist };
  } },
  Washes: { cols: 31, merge: mergeTopScore(6, 30) },
  Cleans: { cols: 27, merge: mergeTopScore(5, 26) },
  // 蹭網：一般模式一輪最多省多少（E total）；無盡模式撐最久的一輪和一輪最多省多少（G wifi_ms、Q ms、U mode、V season）
  // 部署新版之前送上來的那幾輪沒有 U、V（舊版沒存），不過一般模式最多 60 秒，超過 61 秒的一定是無盡模式，季數用秒數算
  // 撐最久比的是真的連著 28 樓的時間（G wifi_ms），放著掛機的時間不算；all 是那輪總共撐多久
  Wifis: { cols: 22, merge: function (best, r) {
    var id = String(r[2] || ''), ms = Number(r[16]) || 0, mode = r[20] || '', total = Number(r[4]) || 0;
    if (!id) return;
    var b = best[id] || (best[id] = { normal: null, alive: null, money: null });
    if (mode !== 'endless' && !(mode === '' && ms > 61000)) {
      if (b.normal == null || total > b.normal) b.normal = total;
      return;
    }
    if (!ms) return;
    var season = Number(r[21]) || Math.floor(ms / 30000) + 1, wifi = Number(r[6]) || 0;
    if (!b.alive || wifi > b.alive.ms) b.alive = { ms: wifi, all: ms, season: season, total: total };
    if (!b.money || total > b.money.total) b.money = { total: total, ms: ms, season: season };
  } },
  // 早餐店：每個 line_id 出餐最多的一天（I served），同樣多比氣走少（J）、再比賺多（E）
  Zaocans: { cols: 11, merge: function (best, r) {
    var id = String(r[2] || ''), served = Number(r[8]) || 0, angry = Number(r[9]) || 0, total = Number(r[4]) || 0;
    if (!id || !served) return;
    var b = best[id];
    if (!b || served > b.n || (served === b.n && (angry < b.angry || (angry === b.angry && total > b.total)))) best[id] = { n: served, items: Number(r[10]) || 0, angry: angry, total: total };
  } },
  // 疊巢：一般模式疊最高的一場（F layers，一樣高比「正」多 G perfect、再比賺多 E total）和一場最多賺多少（best）；
  // 無盡模式（S mode = endless）另外記疊最高（far）和一場最多賺多少（money），上無盡・榜
  // 2026-11-18b 那版記的是 { n, perfect, total }（還沒有無盡模式），讀到就當一般模式
  Stacks: { cols: 19, merge: function (best, r) {
    var id = String(r[2] || ''), layers = Number(r[5]) || 0, perfect = Number(r[6]) || 0, total = Number(r[4]) || 0, ms = Number(r[15]) || 0;
    if (!id) return;
    var b = best[id];
    if (b && b.normal === undefined) b = { normal: b.n ? { n: b.n, perfect: b.perfect, total: b.total } : null, best: b.total || null, far: null, money: null };
    b = best[id] = b || { normal: null, best: null, far: null, money: null };
    var better = function (o) { return !o || layers > o.n || (layers === o.n && (perfect > o.perfect || (perfect === o.perfect && total > o.total))); };
    if (r[18] !== 'endless') {
      if (b.best == null || total > b.best) b.best = total;
      if (layers && better(b.normal)) b.normal = { n: layers, perfect: perfect, total: total };
      return;
    }
    if (layers && better(b.far)) b.far = { n: layers, perfect: perfect, total: total, ms: ms };
    if (!b.money || total > b.money.total) b.money = { total: total, n: layers, ms: ms };
  } },
  // 礦坑：每個 line_id 挖最深的一次（G win 的 F lv 最大，一樣深比 I liang 那時累積的兩多），破關幾次（T final）
  // 監修中試玩不送紀錄，所以這裡只會有正式開工後的
  Mines: { cols: 20, merge: function (best, r) {
    var id = String(r[2] || ''), lv = Number(r[5]) || 0, liang = Number(r[8]) || 0;
    if (!id || r[6] !== true) return;
    var b = best[id] = best[id] || { lv: 0, liang: 0, clears: 0 };
    if (lv > b.lv || (lv === b.lv && liang > b.liang)) { b.lv = lv; b.liang = liang; }
    if (r[19] === true) b.clears++;
  } },
  // 魚缸（2026-12-04 使用者：打工・榜多一個魚缸部，最高分比「養最快」）：四缸全過（H all）那一輪最短的 R run_len，
  // 一樣快比 S run_lost 送走少；deep 是過到第幾缸（G clear 的 F tank 最大），clears 是全過幾次。網頁還沒上線，現在不會有紀錄
  Fishes: { cols: 19, merge: function (best, r) {
    var id = String(r[2] || ''), tank = Number(r[5]) || 0;
    if (!id || r[6] !== true) return;
    var b = best[id] = best[id] || { fast: null, deep: 0, clears: 0 };
    if (tank > b.deep) b.deep = tank;
    if (r[7] !== true) return;
    b.clears++;
    var len = Number(r[17]) || 0, lost = Number(r[18]) || 0;
    if (len > 0 && (!b.fast || len < b.fast.len || (len === b.fast.len && lost < b.fast.lost))) b.fast = { len: len, lost: lost };
  } },
  // 甜點店：每個 line_id 出餐最多的一輪（I served），同樣多比氣走少（J angry）、再比報廢少（K scrapped）、再比賺多（E total）
  Desserts: { cols: 11, merge: function (best, r) {
    var id = String(r[2] || ''), served = Number(r[8]) || 0, angry = Number(r[9]) || 0, scrapped = Number(r[10]) || 0, total = Number(r[4]) || 0;
    if (!id || !served) return;
    var b = best[id];
    if (!b || served > b.n || (served === b.n && (angry < b.angry || (angry === b.angry && (scrapped < b.scrapped || (scrapped === b.scrapped && total > b.total)))))) best[id] = { n: served, angry: angry, scrapped: scrapped, total: total };
  } },
};

// --- 排行榜只讀新的列 ---
// 以前每次算榜都把紀錄表從頭讀到尾，表越大越慢。現在每個人最好的成績記在 Board 分頁（每張表一格 JSON：{ row 讀到第幾列, best }），
// 下次只讀 row 後面新增的列、跟記下的比。紀錄被 archiveLogs() 搬走也沒關係：成績已經記在 Board，搬走幾列 row 就減幾。
// 改了 merge 的規則要重算：把 BOARD_STATE_VERSION 加一（會從頭讀一次；已經封存走的紀錄就不算了，要小心）。
var BOARD_STATE_VERSION = 3;  // 2：多了 Ships（欄位位置變了，從頭讀一次）；3：一般模式、無盡模式分開記（無盡・榜）
var BOARD_STATE_COLS = ['Washes', 'Cleans', 'Wifis', 'Zaocans', 'Ships', 'Desserts', 'Stacks', 'Mines', 'Fishes'];
// Board 分頁照第一列的標題找欄（加新的表只多一欄，舊的照樣接著讀，不用從頭讀）
function boardStateSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Board');
  if (!sheet) {
    sheet = ss.insertSheet('Board');
    sheet.appendRow(_w1(BOARD_STATE_COLS.concat(['version', 'epoch']), 'boardStateSheet'));
  }
  return sheet;
}
// epoch：archiveLogs() 每搬一次加一。算榜算到一半剛好有人封存，存回去之前看 epoch 變了就不存（不然列數會對不上）
function boardStateRow() {
  var sheet = boardStateSheet(), w = Math.max(sheet.getLastColumn(), 1), rows = sheet.getRange(1, 1, 2, w).getValues()._rc('boardStateRow'), m = {};
  rows[0].forEach(function (h, i) { if (h) m[String(h)] = rows[1][i]; });
  return m;
}
function loadBoardState() {
  var m = boardStateRow();
  var st = { epoch: Number(m.epoch) || 0 };
  if (Number(m.version) !== BOARD_STATE_VERSION) return st;  // 版本不對：從頭讀
  BOARD_STATE_COLS.forEach(function (name) {
    try { var v = JSON.parse(m[name] || 'null'); if (v && typeof v.row === 'number' && v.best) st[name] = v; } catch (e) { }
  });
  return st;
}
function writeBoardState(st) {
  var row = BOARD_STATE_COLS.map(function (name) { return JSON.stringify(st[name] || { row: 1, best: {} }); });
  if (row.some(function (v) { return v.length > 49000; })) return false;  // 一格最多五萬字，放不下就不存（下次照樣從頭讀，只是慢）
  var sheet = boardStateSheet();
  if (sheet.getLastColumn() > row.length + 2) sheet.getRange(1, row.length + 3, 2, sheet.getLastColumn() - row.length - 2).clearContent();
  sheet.getRange(1, 1, 1, row.length + 2).setValues(_wv([BOARD_STATE_COLS.concat(['version', 'epoch'])], 'writeBoardState'));
  sheet.getRange(2, 1, 1, row.length + 2).setValues(_wv([row.concat([BOARD_STATE_VERSION, st.epoch || 0])], 'writeBoardState'));
  return true;
}
// 算榜後存回去：排隊，存之前確認沒有人剛封存過
function saveBoardState(st) {
  return withLock(function () {
    var now = Number(boardStateRow().epoch) || 0;
    if (now !== (st.epoch || 0)) return false;
    return writeBoardState(st);
  });
}
// 把一張紀錄表新增的列併進 state[name]，回傳 best
function boardScan(st, name) {
  var src = BOARD_SOURCES[name], sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  var cur = st[name] || { row: 1, best: {} };
  if (!sheet) { st[name] = cur; return cur.best; }
  var last = sheet.getLastRow();
  if (last < cur.row) cur.row = last;  // 有人直接在 Sheet 刪了列：記下的成績留著，從現在最後一列接著讀
  if (last > cur.row) {
    sheet.getRange(cur.row + 1, 1, last - cur.row, src.cols).getValues()._rc('boardScan').forEach(function (r) { src.merge(cur.best, r); });
    cur.row = last;
  }
  st[name] = cur;
  return cur.best;
}

// --- 紀錄表太大的時候 ---
// 一份試算表最多 1,000 萬格。在編輯器執行 logSize() 看現在用了多少；
// 執行 archiveLogs() 把 90 天以前的紀錄搬到新的一份試算表（檔名「丼步喱紀錄封存 日期」，在你的雲端硬碟），這份裡的刪掉。
// 排行榜的最好成績先記進 Board 再搬，所以搬走的那幾場還是算數。第一次執行會跳出授權（要能建新的試算表）。
var CELL_LIMIT = 10000000;
var ARCHIVE_SHEETS = ['Washes', 'Cleans', 'Farms', 'Wifis', 'Zaocans', 'Ships', 'Desserts', 'Stacks', 'Mines', 'Fishes', 'Gongde'];
function logSize() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), total = 0, lines = [];
  ss.getSheets().forEach(function (sh) {
    var cells = sh.getMaxRows() * sh.getMaxColumns();
    total += cells;
    lines.push(sh.getName() + '：' + (sh.getLastRow() - 1) + ' 列（佔 ' + cells + ' 格）');
  });
  Logger.log(lines.join('\n') + '\n合計 ' + total + ' 格，上限 ' + CELL_LIMIT + ' 格，用了 ' + Math.round(total / CELL_LIMIT * 1000) / 10 + '%。');
  return total;
}
function archiveLogs(days) {
  days = typeof days === 'number' && days > 0 ? days : 90;
  var cutoff = Date.now() - days * 864e5, ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = withLock(function () {
    var st = loadBoardState();
    BOARD_STATE_COLS.forEach(function (name) { boardScan(st, name); });  // 先把成績記進 Board（讀到現在最後一列）
    var archive = null, moved = [];
    ARCHIVE_SHEETS.forEach(function (name) {
      var sheet = ss.getSheetByName(name);
      if (!sheet || sheet.getLastRow() < 2) return;
      // 紀錄是照時間往下加的：從第 2 列往下數，數到第一列不夠舊的
      var times = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues()._rc('archiveLogs'), k = 0;
      while (k < times.length && Object.prototype.toString.call(times[k][0]) === '[object Date]' && times[k][0].getTime() < cutoff) k++;
      if (!k) return;
      var cols = sheet.getLastColumn(), rows = sheet.getRange(2, 1, k, cols).getValues()._rc('archiveLogs');
      if (!archive) archive = SpreadsheetApp.create('丼步喱紀錄封存 ' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd'));
      var dest = archive.insertSheet(name);
      dest.getRange(1, 1, 1, cols).setValues(_wv(sheet.getRange(1, 1, 1, cols).getValues()._rc('archiveLogs'), 'archiveLogs'));
      dest.getRange(2, 1, k, cols).setValues(_wv(rows, 'archiveLogs'));
      sheet.deleteRows(2, _wn(k, 'archiveLogs'));
      if (st[name]) st[name].row = Math.max(1, st[name].row - k);
      moved.push(name + ' ' + k + ' 列');
    });
    st.epoch = (st.epoch || 0) + 1;
    writeBoardState(st);
    return { moved: moved, url: archive ? archive.getUrl() : '' };
  });
  if (out.result) { Logger.log(out.error); return; }
  Logger.log(out.moved.length ? '搬了：' + out.moved.join('、') + '。封存檔：' + out.url : days + ' 天以前的紀錄一列都沒有，不用搬。');
  logSize();
}

function buildBoard() {
  var st = loadBoardState();
  var washBest = boardScan(st, 'Washes'), cleanBest = boardScan(st, 'Cleans'), wifis = boardScan(st, 'Wifis'), served = boardScan(st, 'Zaocans'), ships = boardScan(st, 'Ships'), desserts = boardScan(st, 'Desserts'), stacks = boardScan(st, 'Stacks'), mines = boardScan(st, 'Mines'), fishes = boardScan(st, 'Fishes');
  try { saveBoardState(st); } catch (e) { console.warn('Board 分頁存不進去：' + e); }
  var rows = playersSheet().getDataRange().getValues()._rc('buildBoard'), out = [], cos = companyBoard(), isl = islandBoard(), hbs = hbSpent(), gin = ginnaBook();
  for (var i = 1; i < rows.length; i++) {
    var id = String(rows[i][1] || '');
    if (!id) continue;
    var co = cos[id] || null;   // 公司・榜（2026-11-26）：沒開公司是 null
    var il = isl[id] || null;   // 身價・榜（2026-12-01）：沒有島是 null
    var earned = {};
    try { earned = JSON.parse(rows[i][6] || '{}') || {}; } catch (e) { }
    var part = function (src, best) {
      var e = earned[src] || {}, b = best[id] || {};
      return { n: Number(e.times) || 0, money: Number(e.total) || 0, best: b.score == null ? null : b.score, ms: b.ms || 0 };
    };
    var x = part('xitou', washBest), c = part('clean', cleanBest);
    var fe = earned.farm || {};  // 菜園：最高的一輪就是 earned 的 best（一輪賣多少錢）
    var fm = { n: Number(fe.times) || 0, money: Number(fe.total) || 0, best: fe.best ? Number(fe.best) : null, ms: 0 };
    var we = earned.wifi || {}, wb = wifis[id] || {};  // 蹭網：最高分只算一般模式（從 Wifis 算）；無盡模式另外放 endless（無盡・榜）
    var wf = { n: Number(we.times) || 0, money: Number(we.total) || 0, best: wb.normal || null, ms: 0, alive: wb.alive || null,
      endless: { money: wb.money || null, alive: wb.alive || null } };
    var ze = earned.zaocan || {};  // 早餐店：最高的一天是 earned 的 best；served 是出餐最多的一天
    var zc = { n: Number(ze.times) || 0, money: Number(ze.total) || 0, best: ze.best ? Number(ze.best) : null, ms: 0, served: served[id] || null };
    var de = earned.dessert || {};  // 甜點店：最高的一輪是 earned 的 best；served 是出餐最多的一輪
    var ds = { n: Number(de.times) || 0, money: Number(de.total) || 0, best: de.best ? Number(de.best) : null, ms: 0, served: desserts[id] || null };
    var ke = earned.stack || {}, kb = stacks[id] || {};  // 疊巢：最高分、疊最高只算一般模式（從 Stacks 算）；無盡模式疊最高、一場最多放 endless
    if (kb.normal === undefined && kb.n) kb = { normal: { n: kb.n, perfect: kb.perfect, total: kb.total }, best: kb.total };  // 2026-11-18b 的舊格式
    var sk = { n: Number(ke.times) || 0, money: Number(ke.total) || 0, best: kb.best || null, ms: 0, layers: kb.normal || null,
      endless: { far: kb.far || null, money: kb.money || null } };
    var me = earned.mine || {}, mb = mines[id] || {};  // 礦坑：挖最深（從 Mines 算），破關幾次
    var mn = { n: Number(me.times) || 0, money: Number(me.total) || 0, best: mb.lv || null, ms: 0, deep: mb.lv ? { lv: mb.lv, liang: mb.liang } : null, clears: mb.clears || 0 };
    var fe2 = earned.fish || {}, fb = fishes[id] || {};  // 魚缸：養最快（四缸全過最快的一輪，秒），過到第幾缸、全過幾次
    var fi = { n: Number(fe2.times) || 0, money: Number(fe2.total) || 0, best: fb.fast ? fb.fast.len : null, ms: 0, fast: fb.fast || null, deep: fb.deep || 0, clears: fb.clears || 0 };
    var se = earned.ship || {}, sb = ships[id] || {};  // 貨運：最高分、最長連撈只算一般模式；無盡模式航最遠、一趟最多放 endless
    var sh = { n: Number(se.times) || 0, money: Number(se.total) || 0, best: sb.normal || null, ms: 0, combo: sb.combo || null,
      endless: { money: sb.money || null, far: sb.far || null } };
    var gd = {}, shop = {};
    try { gd = JSON.parse(rows[i][8] || '{}') || {}; } catch (e) { }
    try { shop = JSON.parse(rows[i][9] || '{}') || {}; } catch (e) { }
    var num = function (v) { v = Number(v); return isFinite(v) && v > 0 ? Math.round(v) : 0; };
    var sp = { total: num(rows[i][5]), shop: num(shop.spent), donate: num(gd.donated), lamp: num(gd.lit), company: co ? co.paid : 0, island: il ? il.paid : 0, hongbao: Math.max(0, hbs[id] || 0) };   // hongbao：發出去的紅包（2026-12-15）
    // 囝仔・養（2026-12-23）：收養費、學費以前全算成刮刮樂。花掉的＝畢業拿回來的總共 − 每個畢業生的淨賺賠 ＋ 正在養的那個花的；查不到淨賺賠的當作打平
    var gn = gin[id] || {};
    sp.ginna = Math.round(Math.max(0, Math.min(sp.total - sp.shop - sp.donate - sp.lamp - sp.company - sp.island - sp.hongbao, num((earned.ginna || {}).total) - (Number(gn.net) || 0) + (Number(gn.kid) || 0))));
    sp.scratch = Math.max(0, sp.total - sp.shop - sp.donate - sp.lamp - sp.company - sp.island - sp.hongbao - sp.ginna);   // 發紅包也不算刮刮樂（2026-12-15）   // 小島用錢包買的也不算刮刮樂（2026-12-01）   // 公司用錢包付的（簽約金、設備、加班費…，存檔的 paid）不算刮刮樂（2026-11-26）
    sp.won = num((earned.scratch || {}).total) + num((earned.caishen || {}).total);  // 刮中的（含財神加碼）
    if (!x.n && !c.n && !fm.n && !wf.n && !zc.n && !sh.n && !ds.n && !sk.n && !mn.n && !fi.n && x.best == null && c.best == null && !sp.total && !co && !il) continue;
    // 有暱稱、指定頭像就用它，沒有才用 LINE 的
    var nick = String(rows[i][12] || '').replace(/^'/, '').trim().slice(0, 12), avatar = String(rows[i][13] || '');
    if (AVATAR_KEYS.indexOf(avatar) < 0) avatar = '';
    out.push({ id: id, name: nick || String(rows[i][2] || '旅人').slice(0, 20), avatar: avatar,
      picture: !avatar && /^https:\/\//.test(rows[i][3] || '') ? String(rows[i][3]) : '', xitou: x, clean: c, farm: fm, wifi: wf, zaocan: zc, ship: sh, dessert: ds, stack: sk, mine: mn, fish: fi, spend: sp, company: co ? { name: co.name, stage: co.stage, earned: co.earned, days: co.days, ind: co.ind, founder: co.founder } : null, island: il ? { worth: il.worth, tier: il.tier, plots: il.plots, house: il.house, key: playerKey(id) } : null });   // key：玩家代號，身價・榜的「去逛逛」用（拜訪小島，2026-12-05）；不回 line_id
  }
  return { at: new Date().toISOString(), players: out };
}

function leaderboard(input) {
  // 排行榜頁按「刷新」（fresh）：當場重算存回快取。後端不擋次數（使用者 2026-11-18 定的：只擋同一支手機一分鐘一次，在網頁那邊擋）
  var board = null, refreshed = false;
  if (input && input.fresh) { board = buildBoard(); boardCachePut(board); refreshed = true; }
  if (!board) board = boardCacheGet();
  if (!board) { board = buildBoard(); boardCachePut(board); refreshed = true; }   // 排程沒算到（剛部署、排程停了）才當場算
  var me = input && input.session ? sessionUser(input.session) : null;
  return {
    result: 'success', at: board.at, refreshed: refreshed,
    players: board.players.map(function (p) {
      return { name: p.name, picture: p.picture, avatar: p.avatar || '', xitou: p.xitou, clean: p.clean, farm: p.farm, wifi: p.wifi, zaocan: p.zaocan, ship: p.ship, dessert: p.dessert, stack: p.stack, mine: p.mine, fish: p.fish || null, spend: p.spend, company: p.company || null, island: p.island || null, me: !!me && p.id === me };   // island：身價・榜（2026-12-03 補：之前榜單有算、回給網頁時漏了這欄，身價・榜一直沒出現）
    })
  };
}


// --- 保險・存（baoxian.html）：丼步喱人壽的儲蓄險 ---
// 要 LINE 登入。投保、領滿期金、解約都直接改 Players 的錢（排隊做），時間用後端的時鐘，手機調時間沒有用。
// 投保扣的錢不算 spent（錢只是鎖起來）；領滿期金時利息記在 earned.insure；解約少拿的部分不算 spent。

var POLICY_PLANS = {
  d3: { name: '三日・安', days: 3, rate: 0.10 },
  d5: { name: '五日・穩', days: 5, rate: 0.25 },
  d7: { name: '七日・久', days: 7, rate: 0.40 }
};
var POLICY_MIN = 10000, POLICY_MAX = 1000000, POLICY_ACTIVE_MAX = 10,   // 2026-12-04 使用者：使用率偏低，3 張 → 10 張、$10 萬 → $100 萬
    POLICY_SURRENDER_BASE = 0.7, POLICY_OPS_PER_HOUR = 120;
var POLICY_HEADERS = ['created', 'id', 'line_id', 'plan', 'amount', 'rate', 'start', 'end', 'status', 'closed', 'payout'];

function policiesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Policies');
  if (!sheet) {
    sheet = ss.insertSheet('Policies');
    sheet.appendRow(_w1(POLICY_HEADERS, 'policiesSheet'));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function policyRows(lineId) {
  var rows = policiesSheet().getDataRange().getValues()._rc('policyRows'), out = [];
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) !== lineId) continue;
    out.push({
      row: i + 1, id: String(rows[i][1]), plan: String(rows[i][3]), amount: Number(rows[i][4]) || 0, rate: Number(rows[i][5]) || 0,
      start: new Date(rows[i][6]), end: new Date(rows[i][7]), status: String(rows[i][8] || 'active'),
      closed: rows[i][9] ? new Date(rows[i][9]) : null, payout: Number(rows[i][10]) || 0
    });
  }
  return out;
}

function policyDue(p) { return p.amount + Math.round(p.amount * p.rate); }

// 現在解約拿回多少：剛投保 7 成，越接近滿期越多（沒有利息）
function policySurrender(p, now) {
  var span = p.end.getTime() - p.start.getTime();
  var prog = span > 0 ? Math.max(0, Math.min(1, (now.getTime() - p.start.getTime()) / span)) : 1;
  return Math.floor(p.amount * (POLICY_SURRENDER_BASE + (1 - POLICY_SURRENDER_BASE) * prog));
}

function policyView(p, now) {
  var plan = POLICY_PLANS[p.plan] || { name: p.plan, days: 0 };
  return {
    id: p.id, plan: p.plan, name: plan.name, days: plan.days, amount: p.amount, rate: p.rate,
    start: p.start.toISOString(), end: p.end.toISOString(), status: p.status,
    closed: p.closed ? p.closed.toISOString() : '', payout: p.payout, due: policyDue(p),
    surrender: p.status === 'active' && now < p.end ? policySurrender(p, now) : 0
  };
}

// 回給網頁的：還在保的全部 + 最近 10 張結束的，加上現在時間和規則
function policyBook(lineId, now) {
  var all = policyRows(lineId);
  var active = all.filter(function (p) { return p.status === 'active'; });
  var done = all.filter(function (p) { return p.status !== 'active'; }).sort(function (a, b) { return (b.closed || 0) - (a.closed || 0); }).slice(0, 10);
  var plans = Object.keys(POLICY_PLANS).map(function (k) { var x = POLICY_PLANS[k]; return { key: k, name: x.name, days: x.days, rate: x.rate }; });
  return {
    now: now.toISOString(), policies: active.concat(done).map(function (p) { return policyView(p, now); }),
    rules: { plans: plans, min: POLICY_MIN, max: POLICY_MAX, activeMax: POLICY_ACTIVE_MAX, surrenderBase: POLICY_SURRENDER_BASE }
  };
}

function policyGuard(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache();
  var key = 'policy:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= POLICY_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時跑保險公司太多次了，晚點再來' } };
  cache.put(key, String(n + 1), 3600);
  return { lineId: lineId };
}

function policyList(input) {
  var g = policyGuard(input);
  if (g.error) return g.error;
  var out = policyBook(g.lineId, new Date());
  out.result = 'success';
  return out;
}

function policyBuy(input) {
  var g = policyGuard(input);
  if (g.error) return g.error;
  var plan = POLICY_PLANS[String(input.plan || '')];
  var amount = cleanMoney(input.amount, POLICY_MIN, POLICY_MAX);
  if (!plan) return { result: 'error', error: '沒有這種保單' };
  if (amount === null) return { result: 'error', error: '保額要是 $' + POLICY_MIN + '～$' + POLICY_MAX + ' 的整數' };
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  var active = policyRows(g.lineId).filter(function (x) { return x.status === 'active'; });
  if (active.length >= POLICY_ACTIVE_MAX) return { result: 'error', error: '同時最多 ' + POLICY_ACTIVE_MAX + ' 張保單' };
  if (p.money < amount) return { result: 'error', error: '錢包不夠' };
  p.money -= amount;
  writeWallet(p);
  var now = new Date(), end = new Date(now.getTime() + plan.days * 86400000);
  var id = 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase();
  policiesSheet().appendRow(_w1([now, id, g.lineId, String(input.plan), amount, plan.rate, now, end, 'active', '', ''], 'policyBuy'));
  var out = policyBook(g.lineId, now);
  out.result = 'success'; out.id = id; out.wallet = walletView(p);
  return out;
}

function policyFind(lineId, id) {
  var list = policyRows(lineId);
  for (var i = 0; i < list.length; i++) if (list[i].id === String(id || '')) return list[i];
  return null;
}

function policyClose(p, status, payout, now) {
  policiesSheet().getRange(p.row, 9, 1, 3).setValues(_wv([[status, now, payout]], 'policyClose'));
}

function policyClaim(input) {
  var g = policyGuard(input);
  if (g.error) return g.error;
  var pol = policyFind(g.lineId, input.id), now = new Date();
  if (!pol) return { result: 'error', error: '找不到這張保單' };
  if (pol.status !== 'active') return { result: 'error', error: '這張保單已經結束了' };
  if (now < pol.end) return { result: 'error', error: '還沒滿期' };
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  var due = policyDue(pol), interest = due - pol.amount;
  p.money = Math.min(WALLET_MAX, p.money + due);
  p.earned = addEarned(p.earned, { insure: { times: 1, total: interest, best: interest } });
  writeWallet(p);
  policyClose(pol, 'matured', due, now);
  var out = policyBook(g.lineId, now);
  out.result = 'success'; out.payout = due; out.interest = interest; out.wallet = walletView(p);
  return out;
}

function policyCancel(input) {
  var g = policyGuard(input);
  if (g.error) return g.error;
  var pol = policyFind(g.lineId, input.id), now = new Date();
  if (!pol) return { result: 'error', error: '找不到這張保單' };
  if (pol.status !== 'active') return { result: 'error', error: '這張保單已經結束了' };
  if (now >= pol.end) return { result: 'error', error: '已經滿期了，直接領滿期金' };
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  var back = policySurrender(pol, now);
  p.money = Math.min(WALLET_MAX, p.money + back);
  writeWallet(p);
  policyClose(pol, 'surrendered', back, now);
  var out = policyBook(g.lineId, now);
  out.result = 'success'; out.payout = back; out.wallet = walletView(p);
  return out;
}

// 在編輯器選這個按「執行」：先把 Policies 分頁建出來
function setupPolicies() {
  var sheet = policiesSheet();
  Logger.log('Policies 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 張保單。網頁要能投保，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

// --- 股市・炒（gushi.html）：二十七樓證券交易所 ---
// 價格不用排程：每一格（每天 9:00～24:00 的整點）的漲跌用祕密鑰匙（指令碼屬性 STOCK_SEED，沒有就自己產生一把）
// 加上「股票代號、日期、幾點」算 HMAC，換成 0～1 的數字。同一把鑰匙、同一格，算出來永遠一樣；沒有鑰匙算不出明天。
// 算過的每一格存在 Prices 分頁（A 第幾格、B 時間、C～I 七檔的價格），下一格接著上一格算，改了規則也不會改到過去。
// 整點過後第一個來看行情的人（排隊）把新的格子補上，順便處理排隊的委託單（跌停掛賣、漲停掛買，打開才成交）。
// 晚報：每天 21:00 出明天的。明天哪一檔上新聞、真正往哪走、走多少、晚報說真話還是說反話，都用同一把鑰匙事先算好；
// 句子從 NewsLines 分頁抽（使用者自己匯入，A code、B name、C dir、D kind、E text、F on），抽好的存進 News，之後不再變。
// 持股、委託、損益存在 Players 的 L 欄（JSON）。手續費、損益都不算 spent、不算 earned（花錢榜、打工榜不受影響）。

var STOCKS = [
  { code: '2701', name: '長蘿貨運', base: 128 },
  { code: '2702', name: '麥克早餐', base: 64.5 },
  { code: '2703', name: '丼步喱人壽', base: 210 },
  { code: '2704', name: '伊藤彩券', base: 45.2 },
  { code: '2705', name: '茱莉鴨電信', base: 88 },
  { code: '2706', name: '雅雅沙龍', base: 156 },
  { code: '2707', name: 'San Farm', base: 37.4 },
  // 妖股（2026-11-17）：漲跌停 ±20%、每小時亂晃大好幾倍、會連續好幾天漲停再崩；不上晚報、也不會被挑去「突發」
  { code: '2708', name: '浣熊海盜控股', base: 18.5, yao: true },
  { code: '2709', name: '伊藤明牌投顧', base: 27.7, yao: true },
  { code: '2710', name: '鼴鼠區塊鏈', base: 8.8, yao: true }
];
var STOCK_NORMAL = STOCKS.filter(function (s) { return !s.yao; });   // 晚報、突發只從這七檔挑（加了妖股，原本七檔的走勢一點都不變）
var YAO_LIMIT = 0.20;                             // 妖股漲跌停
var YAO_NOISE = 0.04;                             // 妖股每小時亂晃 ±4%
var YAO_REVERT = 0.002;                           // 妖股往起始價拉回（照倍數的對數算：漲到兩倍，每小時拉回 0.14%；再大就變成「跌深了買」穩賺）
// 妖股每天在三種狀態之間換：平（亂晃）、炒（大漲，多半漲停）、殺（大跌，多半跌停）。
// 炒的隔天：再炒、被殺的機會一樣大（YAO_KEEP），所以漲停隔天追進去平均不賺不賠（還要付手續費），連續漲停是運氣
var YAO_START = 0.08;                             // 平的時候，隔天開始炒（或開始殺）的機率，各一份
var YAO_KEEP = 0.45, YAO_FLIP = 0.45;              // 炒／殺的隔天：繼續、反過來的機率（剩下回到平）
var YAO_SIZE = [0.18, 0.34];                      // 炒／殺那天整天推多少（超過 20% 就鎖漲停／跌停）
var YAO_BLOCK = 32;                               // 每 32 天從「平」重新算起（不用存狀態，哪一天叫都算得出一樣的）
var STOCK_OPEN = 9, STOCK_SLOTS = 16;            // 一天 16 格：9:00（＝昨收）、10:00～24:00 跳 15 次
var STOCK_NEWS_HOUR = 21;                         // 每晚幾點出明天的晚報
var STOCK_LIMIT = 0.10;                           // 漲跌停
var STOCK_NOISE = 0.012;                          // 每小時亂晃 ±1.2%
var STOCK_NEWS_SIZE = [0.03, 0.05];               // 上新聞那檔隔天整天往真正方向推多少
var STOCK_TRUTH = 0.73;                           // 晚報說真話的機率（加上亂晃蓋過推力，整體說中大約七成）
var STOCK_NEWS_COUNT = 2;                         // 一份晚報幾則（2026-11-17 從 1 則改 2 則；兩則各自七成說中，不會是同一檔）
var STOCK_DRIFT = 0.006;                          // 沒上新聞的每天也有一點點方向（±0.6%）
var STOCK_REVERT = 0.004;                         // 每小時往起始價拉回：偏離 50% 就拉 0.2%
var STOCK_SHOCK = 0.10, STOCK_SHOCK_SIZE = [0.09, 0.16];  // 沒有晚報預告的突發大漲大跌：每天 10% 機會挑一檔（不是上新聞那檔）
var STOCK_FEE = 0.01;                             // 買、賣各 1%（零頭進位）
// 持股上限：2026-11-24 使用者說「改不限額」，拿掉了（以前一檔 $50 萬、全部 $200 萬）；只看錢包夠不夠
var STOCK_HISTORY_DAYS = 30;                      // 第一次開市假裝上市幾天了
var STOCK_OPS_PER_HOUR = 300;
var STOCK_TRADE_HEADERS = ['timestamp', 'line_id', 'code', 'side', 'shares', 'price', 'amount', 'fee', 'pl', 'kind', 'money'];

// 晚報句子 NewsLines 是空的時候用（正式句子在使用者自己的 Sheet，不放公開的程式碼）
var STOCK_FALLBACK = {
  title: {
    '2701': ['長蘿號傳出加開夜航', '長蘿號又撞上浣熊的木盆'], '2702': ['大冰奶第二杯半價，隊伍排到大橋頭', '雞塊老闆被拍到在別家吃早餐'],
    '2703': ['法說會釋利多：宣告利率不降反升', '傳出現金增資計畫，股東皺眉'], '2704': ['伊藤宣布：「這週的明牌，我拿命押了。」', '伊藤承認明牌筆記是擲杯擲出來的'],
    '2705': ['28 樓路由器又重開，全棟改用茱莉鴨網路', '茱莉鴨顧湯太專心，被蹭了整整一季'], '2706': ['店貓登上雜誌封面，預約排到下個月', '客人投訴泡泡流到眼睛'],
    '2707': ['巨型蘿蔔出土，農會到場拍照', '鼴鼠在菜園開了分店']
  },
  source: ['鄰居阿伯在電梯裡說的'], reply: ['公司不願回應，只回了一張貼圖。'], foot: ['本報消息大約七成準確。投資一定有風險，看報紙更有。']
};

function stockNow() { return new Date(); }

// 台灣時間：第幾天（從 1970-01-01 算）、幾點
function stockClock(ms) {
  var t = ms + 8 * 3600000;
  return { day: Math.floor(t / 86400000), hour: Math.floor((t % 86400000) / 3600000) };
}
function stockDayStr(day) { return new Date(day * 86400000).toISOString().slice(0, 10); }
function stockDayMs(day, hour) { return day * 86400000 + (hour - 8) * 3600000; }  // 台灣 day 的 hour 點是 UTC 幾毫秒
// 現在是第幾格：0:00～9:00 還是昨天收盤那格（24 點）
function stockSlotAt(ms) {
  var c = stockClock(ms);
  return c.hour < STOCK_OPEN ? (c.day - 1) * STOCK_SLOTS + STOCK_SLOTS - 1 : c.day * STOCK_SLOTS + (c.hour - STOCK_OPEN);
}
function stockSlotDay(idx) { return Math.floor(idx / STOCK_SLOTS); }
function stockSlotHour(idx) { return idx % STOCK_SLOTS + STOCK_OPEN; }
function stockSlotLabel(idx) { var h = stockSlotHour(idx); return stockDayStr(stockSlotDay(idx)) + ' ' + (h < 10 ? '0' : '') + h + ':00'; }
// 下一次跳價：0:00～10:00 是 10:00，其他是下一個整點
function stockNextJump(ms) {
  var c = stockClock(ms);
  if (c.hour < STOCK_OPEN + 1) return stockDayMs(c.day, STOCK_OPEN + 1);
  return stockDayMs(c.day, c.hour + 1);
}
// 下一次 9:00 開盤（今天買的要等到這時候才能賣）
function stockNextOpen(ms) {
  var c = stockClock(ms);
  return stockDayMs(c.hour < STOCK_OPEN ? c.day : c.day + 1, STOCK_OPEN);
}

function stockSeed() {
  var props = PropertiesService.getScriptProperties(), s = props.getProperty('STOCK_SEED');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('STOCK_SEED', s); }
  return s;
}
// 果汁機：一樣的材料一定打出一樣的 0～1，沒有鑰匙猜不到
function stockRand(seed, text) {
  var b = Utilities.computeHmacSha256Signature(text, seed);
  return (((b[0] & 255) * 16777216) + ((b[1] & 255) << 16 >>> 0) + ((b[2] & 255) << 8) + (b[3] & 255)) / 4294967296;
}

// 台股的升降單位
function stockTick(p) { return p < 10 ? 0.01 : p < 50 ? 0.05 : p < 100 ? 0.1 : p < 500 ? 0.5 : p < 1000 ? 1 : 5; }
function stockFix(p) { return Math.round(p * 100) / 100; }
function stockRound(p) { var t = stockTick(p); return stockFix(Math.round(p / t) * t); }
function stockLimits(prev, s) {
  var L = s && s.yao ? YAO_LIMIT : STOCK_LIMIT;
  var up = prev * (1 + L), dn = prev * (1 - L);
  var tu = stockTick(up), td = stockTick(dn);
  return { up: stockFix(Math.floor(up / tu + 1e-9) * tu), down: stockFix(Math.ceil(dn / td - 1e-9) * td) };
}

// 第 day 天的新聞：哪一檔、真正往哪走、走多少、晚報說真話嗎（晚報說的方向 claim）
// 第一則用原本的鑰匙（以前的日子算出來一樣），第二則在剩下的六檔裡挑、用另一組鑰匙
function stockNewsPlans(seed, day) {
  var d = stockDayStr(day), out = [], n = stockNewsCount(day);
  for (var k = 0; k < n; k++) {
    var sfx = k ? String(k + 1) : '';
    var pool = STOCK_NORMAL.filter(function (s) { return !out.some(function (p) { return p.code === s.code; }); });
    var idx = Math.min(pool.length - 1, Math.floor(stockRand(seed, 'news' + sfx + '|' + d) * pool.length));
    var up = stockRand(seed, 'dir' + sfx + '|' + d) < 0.5;
    var size = STOCK_NEWS_SIZE[0] + stockRand(seed, 'size' + sfx + '|' + d) * (STOCK_NEWS_SIZE[1] - STOCK_NEWS_SIZE[0]);
    var truth = stockRand(seed, 'truth' + sfx + '|' + d) < STOCK_TRUTH;
    out.push({ day: day, n: k, code: pool[idx].code, up: up, size: size, truth: truth, claimUp: truth ? up : !up });
  }
  return out;
}
function stockNewsPlan(seed, day) { return stockNewsPlans(seed, day)[0]; }
// 從哪一天的晚報開始出兩則：新版第一次跑的時候記下「還沒出刊的下一份」，已經出了一則的那幾天照舊（價格才對得上晚報）
var stockNews2Cache = null;
function stockNews2Day() {
  if (stockNews2Cache !== null) return stockNews2Cache;
  var props = PropertiesService.getScriptProperties(), v = props.getProperty('STOCK_NEWS2_DAY');
  if (!v) { v = String(stockNewsDay(stockNow().getTime()) + 1); props.setProperty('STOCK_NEWS2_DAY', v); }
  stockNews2Cache = Number(v);
  return stockNews2Cache;
}
function stockNewsCount(day) { return day >= stockNews2Day() ? STOCK_NEWS_COUNT : 1; }

// 這一天每檔每小時的推力
function stockShock(seed, day, newsCodes) {
  var d = stockDayStr(day);
  if (stockRand(seed, 'shock|' + d) >= STOCK_SHOCK) return null;
  var others = STOCK_NORMAL.filter(function (s) { return newsCodes.indexOf(s.code) < 0; });
  var s = others[Math.min(others.length - 1, Math.floor(stockRand(seed, 'shockwho|' + d) * others.length))];
  var size = STOCK_SHOCK_SIZE[0] + stockRand(seed, 'shocksize|' + d) * (STOCK_SHOCK_SIZE[1] - STOCK_SHOCK_SIZE[0]);
  return { code: s.code, move: stockRand(seed, 'shockdir|' + d) < 0.5 ? size : -size };
}

function stockDrifts(seed, day) {
  var plans = stockNewsPlans(seed, day), codes = plans.map(function (p) { return p.code; });
  var shock = stockShock(seed, day, codes), d = stockDayStr(day), out = {};
  STOCKS.forEach(function (s) {
    if (s.yao) { out[s.code] = stockYaoDrift(seed, s, day) / (STOCK_SLOTS - 1); return; }
    var plan = plans[codes.indexOf(s.code)];
    var daily = plan ? (plan.up ? plan.size : -plan.size)
      : shock && shock.code === s.code ? shock.move
      : (stockRand(seed, 'drift|' + s.code + '|' + d) - 0.5) * 2 * STOCK_DRIFT;
    out[s.code] = daily / (STOCK_SLOTS - 1);
  });
  return out;
}

// 妖股這一天的狀態：0 平、1 炒、-1 殺。從這一段（YAO_BLOCK 天）的第一天「平」開始，一天一天照機率換過來
function stockYaoState(seed, s, day) {
  var st = 0;
  for (var d = Math.floor(day / YAO_BLOCK) * YAO_BLOCK + 1; d <= day; d++) {
    var r = stockRand(seed, 'yao|' + s.code + '|' + stockDayStr(d));
    if (st === 0) st = r < YAO_START ? 1 : r < 2 * YAO_START ? -1 : 0;
    else st = r < YAO_KEEP ? st : r < YAO_KEEP + YAO_FLIP ? -st : 0;
  }
  return st;
}
// 妖股這一天整天往哪推
function stockYaoDrift(seed, s, day) {
  var st = stockYaoState(seed, s, day), k = stockRand(seed, 'yaosize|' + s.code + '|' + stockDayStr(day));
  if (!st) return (k - 0.5) * 0.06;
  return st * (YAO_SIZE[0] + k * (YAO_SIZE[1] - YAO_SIZE[0]));
}

// 從 prev 那一格的價格算出 idx 這一格（idx 不是 9 點那格）
function stockStep(seed, s, idx, price, prevClose, drift) {
  var d = stockDayStr(stockSlotDay(idx)), h = stockSlotHour(idx);
  var noise = (stockRand(seed, s.code + '|' + d + '|' + h) - 0.5) * 2 * (s.yao ? YAO_NOISE : STOCK_NOISE);
  var revert = s.yao ? YAO_REVERT * Math.log(s.base / price) : STOCK_REVERT * (s.base - price) / s.base;
  var lim = stockLimits(prevClose, s);
  // 妖股用指數（對數空間對稱）：漲跌那麼大的時候，用 1+x 會一直往下滑（漲 20% 再跌 20% 剩 96%）
  var next = stockRound(s.yao ? price * Math.exp(drift + revert + noise) : price * (1 + drift + revert + noise));
  return Math.max(lim.down, Math.min(lim.up, next));
}

function stockSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(_w1(headers, 'stockSheet'));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
function pricesSheet() { return stockSheet('Prices', ['slot', 'time'].concat(STOCKS.map(function (s) { return s.code + ' ' + s.name; }))); }
function newsSheet() { return stockSheet('News', ['day', 'published', 'code', 'claim', 'real', 'size', 'truth', 'title', 'source', 'reply', 'foot']); }
function tradesSheet() { return stockSheet('Trades', STOCK_TRADE_HEADERS); }
function newsLinesSheet() { return stockSheet('NewsLines', ['code', 'name', 'dir', 'kind', 'text', 'on']); }

// Prices 最後 n 列：[{ idx, p: { code: price } }]
function stockRows(n) {
  var sheet = pricesSheet(), last = sheet.getLastRow();
  if (last < 2) return [];
  var from = Math.max(2, last - n + 1);
  return sheet.getRange(from, 1, last - from + 1, 2 + STOCKS.length).getValues()._rc('stockRows').map(function (r) {
    var p = {};
    STOCKS.forEach(function (s, i) { p[s.code] = Number(r[2 + i]); });
    return { idx: Number(r[0]), p: p };
  }).filter(function (r) { return isFinite(r.idx) && r.idx > 0; });
}

// 新加的股票（妖股）：Prices 已經有的那幾百列，這幾檔的欄是空的。從第一列的起始價照規則一格一格補上（要在排隊裡叫）
function stockBackfill(seed, sheet) {
  var want = ['slot', 'time'].concat(STOCKS.map(function (s) { return s.code + ' ' + s.name; }));
  var head = sheet.getRange(1, 1, 1, want.length).getValues()._rc('stockBackfill')[0];
  var missing = [];
  STOCKS.forEach(function (s, i) { if (String(head[2 + i] || '').indexOf(s.code) !== 0) missing.push(i); });
  if (!missing.length) return 0;
  sheet.getRange(1, 1, 1, want.length).setValues(_wv([want], 'stockBackfill'));
  var last = sheet.getLastRow();
  if (last < 2) return missing.length;
  var idxs = sheet.getRange(2, 1, last - 1, 1).getValues()._rc('stockBackfill').map(function (r) { return Number(r[0]); });
  missing.forEach(function (i) {
    var s = STOCKS[i], price = s.base, prev = s.base, dday = -1, drift = 0, out = [];
    idxs.forEach(function (idx, k) {
      if (k > 0) {
        if (idx % STOCK_SLOTS === 0) prev = price;   // 9:00 開盤＝昨收，不跳
        else {
          var day = stockSlotDay(idx);
          if (day !== dday) { drift = stockYaoDrift(seed, s, day) / (STOCK_SLOTS - 1); dday = day; }
          price = stockStep(seed, s, idx, price, prev, s.yao ? drift : 0);
        }
      }
      out.push([price]);
    });
    sheet.getRange(2, 3 + i, out.length, 1).setValues(_wv(out, 'stockBackfill'));
  });
  return missing.length;
}

// 把 Prices 補到現在這一格（要在排隊裡叫）。回傳新補的格子
function stockSync(nowMs) {
  var seed = stockSeed(), sheet = pricesSheet(), cur = stockSlotAt(nowMs);
  stockBackfill(seed, sheet);
  var tail = stockRows(STOCK_SLOTS + 1), last = tail[tail.length - 1];
  var rows = [], made = [];
  var price = {}, prevClose = {}, idx;
  if (!last) {
    // 第一次開市：假裝 30 天前上市，從起始價開始
    idx = (stockClock(nowMs).day - STOCK_HISTORY_DAYS) * STOCK_SLOTS;
    STOCKS.forEach(function (s) { price[s.code] = s.base; prevClose[s.code] = s.base; });
    rows.push([idx, stockSlotLabel(idx)].concat(STOCKS.map(function (s) { return s.base; })));
    made.push({ idx: idx, p: Object.assign({}, price) });
  } else {
    idx = last.idx;
    price = Object.assign({}, last.p);
    var open = tail.filter(function (r) { return r.idx === stockSlotDay(idx) * STOCK_SLOTS; })[0];
    STOCKS.forEach(function (s) { prevClose[s.code] = open ? open.p[s.code] : price[s.code]; });
  }
  if (idx > cur) return [];
  var drifts = null, driftDay = -1, funds = stockFunds();
  for (var i = idx + 1; i <= cur; i++) {
    var day = stockSlotDay(i);
    if (i % STOCK_SLOTS === 0) {
      STOCKS.forEach(function (s) { prevClose[s.code] = price[s.code]; });  // 9:00 開盤＝昨收，不跳
    } else {
      if (driftDay !== day) { drifts = stockDrifts(seed, day); driftDay = day; }
      STOCKS.forEach(function (s) { price[s.code] = stockStep(seed, s, i, price[s.code], prevClose[s.code], drifts[s.code] + stockFundPush(funds, s.code, i)); });
    }
    rows.push([i, stockSlotLabel(i)].concat(STOCKS.map(function (s) { return price[s.code]; })));
    made.push({ idx: i, p: Object.assign({}, price), prev: Object.assign({}, prevClose) });
  }
  if (rows.length) sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(_wv(rows, 'stockSync'));
  if (made.length) stockSettleOrders(made);
  return made;
}

// --- 國安基金（2026-11-26，admin 後台按「進場」）---
// 主人勾幾檔、定一天拉抬幾 %（3～5%）、護幾天。從按下去的「下一格」開始，每格多推 pct／15（一天跳 15 次加起來就是 pct），
// 漲跌停、亂晃照舊。已經跳過的價格不改（Prices 裡有的就是有了）。
// 存在指令碼屬性 STOCK_FUNDS（JSON 陣列，留最近 30 次）：{ id, codes, pct, from, to（第幾格到第幾格有推力）, at（按下去的毫秒）, ended（提早退場的毫秒，沒有是 0）, say, ann }。
// 補價格的時候照「那一格在不在某一次的 from～to 裡」算，所以晚一點才有人打開、一次補很多格也一樣。
// 公開的行情只說「進場了、護哪幾檔、官方說法」，不說拉抬幾 %、護到什麼時候（使用者 2026-11-26 說不要講護到啥時）。
var STOCK_FUND_PCT = [0.03, 0.05];
var STOCK_FUND_DAYS = [1, 2, 3, 7];               // 到今天收盤、到明天收盤、3 天、7 天（照收盤算）
var STOCK_FUND_KEEP = 30;
var STOCK_FUND_SAY = ['市場過度恐慌，國安基金不會坐視', '基本面良好，請投資人不要追殺', '國安基金子彈充足，隨時準備進場', '二十七樓經濟穩健，請勿聽信謠言', '這不是護盤，是對二十七樓有信心'];
var stockFundsCache = null;
function stockFunds() {
  if (stockFundsCache) return stockFundsCache;
  var raw = PropertiesService.getScriptProperties().getProperty('STOCK_FUNDS'), list = [];
  try { list = raw ? JSON.parse(raw) : []; } catch (e) { list = []; }
  stockFundsCache = Array.isArray(list) ? list : [];
  return stockFundsCache;
}
function stockFundsSave(list) {
  list = list.slice(-STOCK_FUND_KEEP);
  PropertiesService.getScriptProperties().setProperty('STOCK_FUNDS', JSON.stringify(list));
  stockFundsCache = list;
}
// idx 這一格，國安基金往上推多少
function stockFundPush(funds, code, idx) {
  var t = 0;
  funds.forEach(function (f) { if (idx >= f.from && idx <= f.to && f.codes.indexOf(code) >= 0) t += f.pct / (STOCK_SLOTS - 1); });
  return t;
}
function stockSlotMs(idx) { return stockDayMs(stockSlotDay(idx), stockSlotHour(idx)); }   // 這一格什麼時候跳（24:00 那格是隔天 0:00）
function stockFundEnd(f) { return f.ended || stockSlotMs(f.to); }
function stockFundOn(f, nowMs) { return !f.ended && nowMs < stockSlotMs(f.to); }
function stockFundActive(nowMs) { return stockFunds().filter(function (f) { return stockFundOn(f, nowMs); })[0] || null; }
// 行情快取要跟著換：進場、退場都會改最後一筆
function stockFundVer() { var l = stockFunds(), f = l[l.length - 1]; return f ? f.id + '.' + (f.ended || 0) : '0'; }
// 公開的：進場中 { on: true, codes, say, at }；退場 24 小時內 { on: false, codes, at, end }；不給 pct、to
function stockFundPublic(nowMs) {
  var list = stockFunds();
  for (var i = list.length - 1; i >= 0; i--) {
    var f = list[i];
    if (f.at > nowMs) continue;
    if (stockFundOn(f, nowMs)) return { on: true, codes: f.codes, say: f.say, at: f.at };
    var end = stockFundEnd(f);
    if (end <= nowMs && nowMs - end < 86400000 && f.to >= f.from) return { on: false, codes: f.codes, say: f.say, at: f.at, end: end };
    return null;
  }
  return null;
}

// admin 後台：{ type: 'gaFund' } → 現在在場上的、最近 10 次、十檔股票
function gaFundView(f, nowMs) {
  return { id: f.id, codes: f.codes, pct: f.pct, say: f.say, at: f.at, ended: f.ended || 0, on: stockFundOn(f, nowMs), end: stockFundEnd(f),
    from: stockSlotLabel(f.from), to: stockSlotLabel(f.to), slots: Math.max(0, f.to - f.from + 1 - (Math.floor(f.to / STOCK_SLOTS) - Math.floor((f.from - 1) / STOCK_SLOTS))) };
}
function gaFund() {
  var now = stockNow().getTime(), list = stockFunds(), act = stockFundActive(now);
  return {
    result: 'success', now: now, slot: stockSlotLabel(stockSlotAt(now)),
    stocks: STOCKS.map(function (s) { return { code: s.code, name: s.name, yao: !!s.yao }; }),
    active: act ? gaFundView(act, now) : null,
    history: list.slice(-10).reverse().map(function (f) { return gaFundView(f, now); }),
    rules: { pct: STOCK_FUND_PCT, days: STOCK_FUND_DAYS, say: STOCK_FUND_SAY }
  };
}
// { type: 'gaFundStart', codes: ['2701', …], pct: 3～5（%）, days: 1|2|3|7, say?, ann? }（在 LOCKED_TYPES）
function gaFundStart(input) {
  var now = stockNow().getTime();
  var codes = Array.isArray(input.codes) ? input.codes.map(String) : [];
  codes = STOCKS.map(function (s) { return s.code; }).filter(function (c) { return codes.indexOf(c) >= 0; });
  if (!codes.length) return { result: 'error', error: '至少勾一檔' };
  var pct = Math.round(Number(input.pct) * 10) / 1000;
  if (!(pct >= STOCK_FUND_PCT[0] - 1e-9 && pct <= STOCK_FUND_PCT[1] + 1e-9)) return { result: 'error', error: '拉抬要 3% 到 5%' };
  var days = Math.floor(Number(input.days));
  if (STOCK_FUND_DAYS.indexOf(days) < 0) return { result: 'error', error: '期間不對' };
  var say = cleanAnnounce(input.say).slice(0, 30) || STOCK_FUND_SAY[Math.floor(Math.random() * STOCK_FUND_SAY.length)];
  if (stockFundActive(now)) return { result: 'error', error: '國安基金已經在場上了，要先退場' };
  stockSync(now);   // 已經到的格子先照原本的算好，推力從下一格開始
  var cur = stockSlotAt(now), from = cur + 1, to = (stockSlotDay(from) + days - 1) * STOCK_SLOTS + STOCK_SLOTS - 1;
  var f = { id: 'F' + now.toString(36), codes: codes, pct: pct, from: from, to: to, at: now, ended: 0, say: say, ann: !!input.ann };
  stockFundsSave(stockFunds().concat([f]));
  if (f.ann) {
    PropertiesService.getScriptProperties().setProperty('ANNOUNCE', JSON.stringify({ text: '號外：國安基金宣布進場護盤！「' + say + '」', at: new Date(now).toISOString(), until: new Date(stockSlotMs(to)).toISOString(), fund: f.id }));
    CacheService.getScriptCache().remove('announce:v1');
  }
  return gaFund();
}
// { type: 'gaFundEnd' }：提早退場。這一格以後就不推了（在 LOCKED_TYPES）
function gaFundEnd() {
  var now = stockNow().getTime(), act = stockFundActive(now);
  if (!act) return { result: 'error', error: '國安基金現在不在場上' };
  stockSync(now);
  var list = stockFunds().map(function (f) {
    if (f.id !== act.id) return f;
    return Object.assign({}, f, { to: Math.min(f.to, stockSlotAt(now)), ended: now });
  });
  stockFundsSave(list);
  var a = readAnnounce();
  if (a && a.fund === act.id) { PropertiesService.getScriptProperties().deleteProperty('ANNOUNCE'); CacheService.getScriptCache().remove('announce:v1'); }
  return gaFund();
}

// --- 晚報 ---
function stockNewsLines() {
  var sheet = newsLinesSheet(), last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, 6).getValues()._rc('stockNewsLines').map(function (r) {
    return { code: String(r[0]).trim(), dir: String(r[2]).trim(), kind: String(r[3]).trim(), text: String(r[4]).trim(), on: String(r[5]).trim() };
  }).filter(function (x) { return x.text && x.on !== '0'; });
}
function stockPick(seed, list, key) { return list.length ? list[Math.min(list.length - 1, Math.floor(stockRand(seed, key) * list.length))] : ''; }

// { day: [第一則, 第二則] }：同一天幾則就幾列，照列的順序
function stockReadNews() {
  var rows = newsSheet().getDataRange().getValues()._rc('stockReadNews'), out = {};
  for (var i = 1; i < rows.length; i++) {
    var day = Number(rows[i][0]);
    if (!isFinite(day) || day <= 0) continue;
    (out[day] = out[day] || []).push({ day: day, published: rows[i][1] instanceof Date ? rows[i][1].toISOString() : String(rows[i][1]), code: String(rows[i][2]), claim: String(rows[i][3]),
      real: String(rows[i][4]), title: String(rows[i][7]), source: String(rows[i][8]), reply: String(rows[i][9]), foot: String(rows[i][10]) });
  }
  return out;
}

// 第 day 天的晚報（前一天 21:00 出），還沒有就抽句子存起來（要在排隊裡叫）
function stockMakeNews(day, have) {
  if (have[day]) return have[day];
  var seed = stockSeed(), lines = stockNewsLines(), d = stockDayStr(day);
  have[day] = stockNewsPlans(seed, day).map(function (plan) { return stockMakeOne(seed, lines, d, day, plan); });
  return have[day];
}
function stockMakeOne(seed, lines, d, day, plan) {
  var claim = plan.claimUp ? 'up' : 'down', k = plan.n ? String(plan.n + 1) : '';
  var titles = lines.filter(function (x) { return x.kind === 'title' && x.code === plan.code && x.dir === claim; }).map(function (x) { return x.text; });
  if (!titles.length) titles = [STOCK_FALLBACK.title[plan.code][plan.claimUp ? 0 : 1]];
  var pickKind = function (kind) {
    var list = lines.filter(function (x) { return x.kind === kind && (x.code === 'all' || x.code === plan.code); }).map(function (x) { return x.text; });
    return list.length ? list : STOCK_FALLBACK[kind];
  };
  var rec = {
    day: day, published: new Date(stockDayMs(day - 1, STOCK_NEWS_HOUR)).toISOString(), code: plan.code, claim: claim, real: plan.up ? 'up' : 'down',
    title: stockPick(seed, titles, 'nt' + k + '|' + d), source: stockPick(seed, pickKind('source'), 'ns' + k + '|' + d),
    reply: stockPick(seed, pickKind('reply'), 'nr' + k + '|' + d), foot: stockPick(seed, pickKind('foot'), 'nf|' + d)
  };
  newsSheet().appendRow(_w1([day, new Date(stockDayMs(day - 1, STOCK_NEWS_HOUR)), plan.code, claim, rec.real, Math.round(plan.size * 1000) / 10, plan.truth ? 'true' : 'false',
    asText(rec.title), asText(rec.source), asText(rec.reply), asText(rec.foot)], 'stockMakeOne'));
  return rec;
}

// 現在看得到的晚報：21:00 以後是明天的，之前是今天的（昨晚出的）
function stockNewsDay(ms) { var c = stockClock(ms); return c.hour >= STOCK_NEWS_HOUR ? c.day + 1 : c.day; }
function stockPublicList(list) { return (list || []).map(stockPublicNews); }
function stockPublicNews(rec) {
  return rec ? { day: stockDayStr(rec.day), published: rec.published, code: rec.code, claim: rec.claim, title: rec.title, source: rec.source, reply: rec.reply, foot: rec.foot } : null;
}

// 補價格、補晚報。需要寫才排隊
function stockEnsure(nowMs, locked) {
  var cur = stockSlotAt(nowMs), newsDay = stockNewsDay(nowMs);
  var cache = CacheService.getScriptCache(), key = 'stockok:v2:' + cur + ':' + newsDay;
  if (cache.get(key)) return;
  var work = function () {
    stockSync(nowMs);
    var have = stockReadNews();
    stockMakeNews(newsDay, have);
    stockMakeNews(stockSlotDay(cur), have);
    cache.put(key, '1', 3600);
  };
  if (locked) return work();
  var tail = stockRows(1), news = stockReadNews();
  var full = tail.length && STOCKS.every(function (s) { return tail[0].p[s.code] > 0; });   // 新加的股票還沒補歷史就要排隊補
  if (full && tail[0].idx >= cur && news[newsDay] && news[stockSlotDay(cur)]) { cache.put(key, '1', 3600); return; }
  var r = withLock(function () { work(); return null; });
  if (r && r.result === 'error') throw new Error(r.error);
}

// 公開的行情（不用登入）。存快取 3 分鐘
function stockQuoteData(nowMs) {
  var cur = stockSlotAt(nowMs), newsDay = stockNewsDay(nowMs), today = stockSlotDay(cur);
  var cache = CacheService.getScriptCache(), key = 'stockq:v4:' + cur + ':' + newsDay + ':' + stockFundVer(), hit = cache.get(key);   // v4：多了國安基金
  if (hit) { var h = JSON.parse(hit); h.now = nowMs; return h; }   // now 不能用快取裡的（頁面拿它校時，2026-11-27 紀念幣顯示慢好幾分鐘）
  var rows = stockRows(STOCK_SLOTS * (STOCK_HISTORY_DAYS + 1) + 1).filter(function (r) { return r.idx <= cur; });
  var dayRows = rows.filter(function (r) { return stockSlotDay(r.idx) === today; });
  var closes = rows.filter(function (r) { return r.idx % STOCK_SLOTS === STOCK_SLOTS - 1 && stockSlotDay(r.idx) < today; }).slice(-STOCK_HISTORY_DAYS);
  var news = stockReadNews();
  var stocks = STOCKS.map(function (s) {
    var prev = dayRows.length ? dayRows[0].p[s.code] : s.base, price = rows.length ? rows[rows.length - 1].p[s.code] : s.base, lim = stockLimits(prev, s);
    return {
      code: s.code, name: s.name, yao: !!s.yao, limit: s.yao ? YAO_LIMIT : STOCK_LIMIT, price: price, prev: prev, up: lim.up, down: lim.down,
      state: price >= lim.up ? 'up' : price <= lim.down ? 'down' : '',
      day: dayRows.map(function (r) { return r.p[s.code]; }),
      month: closes.map(function (r) { return r.p[s.code]; }).concat([price])
    };
  });
  var c = stockClock(nowMs);
  var out = {
    now: nowMs, slot: cur, label: stockSlotLabel(cur), day: stockDayStr(today), open: c.hour >= STOCK_OPEN, next: stockNextJump(nowMs),
    // news／newsNow 是第一則（舊頁面用），newsList／newsNowList 是整份（一則或兩則）
    stocks: stocks, news: stockPublicNews((news[newsDay] || [])[0]), newsNow: stockPublicNews((news[today] || [])[0]),
    newsList: stockPublicList(news[newsDay]), newsNowList: stockPublicList(news[today]),
    rules: { fee: STOCK_FEE, capOne: null, capAll: null, limit: STOCK_LIMIT, newsHour: STOCK_NEWS_HOUR },
    fund: stockFundPublic(nowMs)   // 國安基金（2026-11-26）：進場中、或退場 24 小時內；沒有是 null
  };
  cache.put(key, JSON.stringify(out), 180);
  return out;
}

function stockQuote(input) {
  var now = stockNow().getTime();
  stockEnsure(now, false);
  var out = stockQuoteData(now);
  out.result = 'success';
  return out;
}

// --- 持股（Players 的 L 欄）---
// { h: { code: { n 股數, cost 成本（含買進手續費）, lock 還不能賣的股數, until 幾點解鎖 } },
//   o: [{ id, code, side, n, price, day, at, reserve }] 排隊的委託, pl 已實現損益, fee 手續費合計, notes: 還沒看的成交／取消通知 }
function stockBlank() { return { h: {}, o: [], pl: 0, fee: 0, notes: [] }; }
function stockParse(raw) {
  var s = stockBlank();
  try { var x = JSON.parse(raw || '{}') || {}; Object.keys(s).forEach(function (k) { if (x[k] !== undefined) s[k] = x[k]; }); } catch (e) { }
  if (!s.h || typeof s.h !== 'object') s.h = {};
  if (!Array.isArray(s.o)) s.o = [];
  if (!Array.isArray(s.notes)) s.notes = [];
  return s;
}
function stockLoad(p) {
  var sheet = playersSheet();
  if (!sheet.getRange(1, 12).getValue()) sheet.getRange(1, 12).setValue(_w1('stock', 'stockLoad'));
  p.stock = stockParse(sheet.getRange(p.row, 12).getValue());
  return p;
}
function stockSave(p) {
  writeWallet(p);
  playersSheet().getRange(p.row, 12).setValue(_w1(JSON.stringify(p.stock), 'stockSave'));
}
function stockNote(st, note) { st.notes.push(note); if (st.notes.length > 10) st.notes = st.notes.slice(-10); }
function stockLocked(h, nowMs) { return h && h.until && nowMs < h.until ? h.lock : 0; }
function stockQueued(st, code, side) { return st.o.filter(function (o) { return o.code === code && o.side === side; }).reduce(function (t, o) { return t + o.n; }, 0); }
function stockCostAll(st) {
  var t = 0;
  Object.keys(st.h).forEach(function (k) { t += st.h[k].cost; });
  st.o.forEach(function (o) { if (o.side === 'buy') t += o.reserve; });
  return t;
}
// 委託算哪一天：收盤後（0:00～9:00，現在是昨天 24:00 那格）掛的算下一個交易日
function stockOrderDay(slot) { return stockSlotDay(slot) + (slot % STOCK_SLOTS === STOCK_SLOTS - 1 ? 1 : 0); }
function stockAmount(price, n) { var a = Math.round(price * n); return { amount: a, fee: Math.ceil(a * STOCK_FEE) }; }

function stockLog(lineId, code, side, n, price, amt, pl, kind, money) {
  tradesSheet().appendRow(_w1([new Date(), lineId, code, side, n, price, amt.amount, amt.fee, pl, kind, money], 'stockLog'));
}

// 買進成交：錢已經扣好（或預留好）了，這裡只加股數
function stockAddShares(st, code, n, cost, nowMs) {
  var h = st.h[code] || (st.h[code] = { n: 0, cost: 0, lock: 0, until: 0 });
  if (!h.until || nowMs >= h.until) h.lock = 0;
  h.n += n; h.cost += cost; h.lock += n; h.until = stockNextOpen(nowMs);
}
// 賣出成交：回傳這次的損益
function stockRemoveShares(st, code, n, proceeds) {
  var h = st.h[code], part = Math.round(h.cost * n / h.n), pl = proceeds - part;
  h.n -= n; h.cost -= part;
  if (h.lock > h.n) h.lock = h.n;
  if (h.n <= 0) delete st.h[code];
  st.pl += pl;
  return pl;
}

// 新補上的格子：跌停打開就成交排隊的賣單（用跌停價），漲停打開就成交買單（用漲停價）；過了那一天還沒成交就取消
function stockSettleOrders(made) {
  var sheet = playersSheet(), last = sheet.getLastRow();
  if (last < 2) return;
  var cells = sheet.getRange(2, 12, last - 1, 1).getValues()._rc('stockSettleOrders'), ids = sheet.getRange(2, 2, last - 1, 1).getValues()._rc('stockSettleOrders');
  for (var i = 0; i < cells.length; i++) {
    if (!cells[i][0] || String(cells[i][0]).indexOf('"side"') < 0) continue;
    var st = stockParse(cells[i][0]);
    if (!st.o.length) continue;
    var p = findPlayer(String(ids[i][0]));
    if (!p) continue;
    p.stock = st;
    var changed = false;
    made.forEach(function (m) {
      var at = stockDayMs(stockSlotDay(m.idx), stockSlotHour(m.idx));
      st.o = st.o.filter(function (o) {
        if (stockSlotDay(m.idx) > o.day) {  // 那一天收盤了還沒成交：取消，買單把預留的錢還回去
          if (o.side === 'buy') p.money = Math.min(WALLET_MAX, p.money + o.reserve);
          stockNote(st, { at: at, kind: 'expire', code: o.code, side: o.side, n: o.n, price: o.price });
          changed = true;
          return false;
        }
        if (stockSlotDay(m.idx) !== o.day || m.idx % STOCK_SLOTS === 0) return true;
        var price = m.p[o.code];
        var opened = o.side === 'sell' ? price > o.price : price < o.price;
        if (!opened) return true;
        var amt = stockAmount(o.price, o.n);
        if (o.side === 'sell') {
          var back = amt.amount - amt.fee;
          p.money = Math.min(WALLET_MAX, p.money + back);
          var pl = stockRemoveShares(st, o.code, o.n, back);
          st.fee += amt.fee;
          stockNote(st, { at: at, kind: 'fill', code: o.code, side: 'sell', n: o.n, price: o.price, pl: pl });
          stockLog(p.lineId, o.code, 'sell', o.n, o.price, amt, pl, 'order', p.money);
        } else {
          p.money = Math.min(WALLET_MAX, p.money + o.reserve - amt.amount - amt.fee);
          stockAddShares(st, o.code, o.n, amt.amount + amt.fee, at);
          st.fee += amt.fee;
          stockNote(st, { at: at, kind: 'fill', code: o.code, side: 'buy', n: o.n, price: o.price });
          stockLog(p.lineId, o.code, 'buy', o.n, o.price, amt, 0, 'order', p.money);
        }
        changed = true;
        return false;
      });
    });
    if (changed) stockSave(p);
  }
}

function stockView(st, quote, nowMs) {
  var price = {};
  quote.stocks.forEach(function (s) { price[s.code] = s; });
  var hold = Object.keys(st.h).map(function (code) {
    var h = st.h[code], q = price[code] || { price: 0 }, locked = stockLocked(h, nowMs), queued = stockQueued(st, code, 'sell');
    return { code: code, n: h.n, cost: h.cost, avg: h.n ? Math.round(h.cost / h.n * 100) / 100 : 0, value: Math.round(q.price * h.n),
      locked: locked, until: locked ? h.until : 0, queued: queued, sellable: Math.max(0, h.n - locked - queued) };
  });
  return { hold: hold, orders: st.o.map(function (o) { return { id: o.id, code: o.code, side: o.side, n: o.n, price: o.price, at: o.at }; }),
    pl: st.pl, fee: st.fee, notes: st.notes, cost: stockCostAll(st) };
}

function stockGuard(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache();
  var key = 'stockops:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= STOCK_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時進出號子太多次了，晚點再來' } };
  cache.put(key, String(n + 1), 3600);
  var p = findPlayer(lineId);
  if (!p) return { error: { result: 'unauthorized' } };
  return { lineId: lineId, p: p };
}

function stockReply(p, nowMs, extra) {
  var quote = stockQuoteData(nowMs);
  var out = { result: 'success', quote: quote, mine: stockView(p.stock, quote, nowMs), wallet: walletView(p) };
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}

// 我的持股（要登入）。只是讀不排隊（2026-11-18：以前整個排隊，21:00 晚報一出大家同時開會塞住）；
// 要補價格、寫晚報 stockEnsure 自己排隊；有通知要清（看過就清掉）才排隊，排進去重讀一次再清
function stockMine(input) {
  var g = stockGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime();
  stockEnsure(now, false);
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  p = stockLoad(p);
  var out = stockReply(p, now), seen = p.stock.notes.length;
  if (seen) withLock(function () {
    var q = stockLoad(findPlayer(g.lineId));
    q.stock.notes = q.stock.notes.slice(seen);   // 排隊時剛好有新的通知（成交、取消）留著，下次再給
    stockSave(q);
  });
  return out;
}

// 買賣：{ code, side: 'buy'|'sell', n, slot 網頁看到的是第幾格 }。漲停買、跌停賣變成排隊的委託
function stockTrade(input) {
  var g = stockGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime();
  stockEnsure(now, true);
  var p = stockLoad(findPlayer(g.lineId)), st = p.stock;
  var code = String(input.code || ''), side = String(input.side || ''), n = cleanMoney(input.n, 1, 1000000);
  var s = STOCKS.filter(function (x) { return x.code === code; })[0];
  if (!s) return { result: 'error', error: '沒有這檔股票' };
  if (side !== 'buy' && side !== 'sell') return { result: 'error', error: '要買還是要賣？' };
  if (n === null) return { result: 'error', error: '股數要是 1 以上的整數' };
  var quote = stockQuoteData(now), q = quote.stocks.filter(function (x) { return x.code === code; })[0];
  if (Number(input.slot) !== quote.slot) return stockReply(p, now, { result: 'moved', error: '價格剛跳了，再看一次' });
  var amt = stockAmount(q.price, n);
  if (side === 'buy') {
    if (p.money < amt.amount + amt.fee) return { result: 'error', error: '錢包不夠' };
    p.money -= amt.amount + amt.fee;
    if (q.state === 'up') {
      var id = 'O' + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase();
      st.o.push({ id: id, code: code, side: 'buy', n: n, price: q.price, day: stockOrderDay(quote.slot), at: now, reserve: amt.amount + amt.fee });
      stockSave(p);
      return stockReply(p, now, { done: 'queued', side: 'buy', code: code, n: n, price: q.price });
    }
    stockAddShares(st, code, n, amt.amount + amt.fee, now);
    st.fee += amt.fee;
    stockSave(p);
    stockLog(g.lineId, code, 'buy', n, q.price, amt, 0, 'market', p.money);
    return stockReply(p, now, { done: 'filled', side: 'buy', code: code, n: n, price: q.price, amount: amt.amount, fee: amt.fee });
  }
  var h = st.h[code];
  var sellable = h ? h.n - stockLocked(h, now) - stockQueued(st, code, 'sell') : 0;
  if (!h || !h.n) return { result: 'error', error: '你沒有這一檔' };
  if (n > sellable) return { result: 'error', error: sellable > 0 ? '現在最多只能賣 ' + sellable + ' 股' : '今天買的要等明天 9:00 開盤後才能賣' };
  if (q.state === 'down') {
    var oid = 'O' + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase();
    st.o.push({ id: oid, code: code, side: 'sell', n: n, price: q.price, day: stockOrderDay(quote.slot), at: now, reserve: 0 });
    stockSave(p);
    return stockReply(p, now, { done: 'queued', side: 'sell', code: code, n: n, price: q.price });
  }
  var back = amt.amount - amt.fee;
  p.money = Math.min(WALLET_MAX, p.money + back);
  var pl = stockRemoveShares(st, code, n, back);
  st.fee += amt.fee;
  stockSave(p);
  stockLog(g.lineId, code, 'sell', n, q.price, amt, pl, 'market', p.money);
  return stockReply(p, now, { done: 'filled', side: 'sell', code: code, n: n, price: q.price, amount: amt.amount, fee: amt.fee, pl: pl });
}

// 取消委託：買單把預留的錢還回去
function stockCancel(input) {
  var g = stockGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime();
  stockEnsure(now, true);
  var p = stockLoad(findPlayer(g.lineId)), st = p.stock, id = String(input.id || '');
  var o = st.o.filter(function (x) { return x.id === id; })[0];
  if (!o) return stockReply(p, now, { result: 'error', error: '這張委託已經成交或取消了' });
  st.o = st.o.filter(function (x) { return x.id !== id; });
  if (o.side === 'buy') p.money = Math.min(WALLET_MAX, p.money + o.reserve);
  stockSave(p);
  return stockReply(p, now, { done: 'cancelled', side: o.side, code: o.code, n: o.n });
}

// 在編輯器選這個按「執行」：建好 Prices（含 30 天的歷史）、News、NewsLines、Trades 分頁
function setupStocks() {
  stockSeed();
  newsLinesSheet(); tradesSheet();
  var now = stockNow().getTime();
  var made = withLock(function () { var m = stockSync(now); var have = stockReadNews(); stockMakeNews(stockNewsDay(now), have); stockMakeNews(stockSlotDay(stockSlotAt(now)), have); return m; });
  var n = newsLinesSheet().getLastRow() - 1;
  Logger.log('股市開張了：Prices 補了 ' + (made.length || 0) + ' 格。NewsLines 有 ' + Math.max(0, n) + ' 句' + (n > 0 ? '' : '（是空的，晚報先用程式裡的幾句備用，記得匯入句庫）') + '。');
}


// --- 運彩・押（yuncai.html）：TPVL 排球，彩池分錢 ---
// 只押誰贏（win：home／away）和局數比分（score：3:0、3:1、3:2、2:3、1:3、0:3），每一種各自一個彩池。
// 彩池：押中的人照押的比例分「整個彩池」；二十七樓運彩在每個選項先放 SPORT_SEED（保底，讓一個人玩也有得賺），
// 保底那份押中了就消失（運彩不抽成）。開賽就不能押。比完自動派彩，錢直接加進 Players 的錢包（不算 earned、押的不算 spent，跟股市一樣）。
// 賽程存在 SportMatches 分頁，不用每次都去爬官網：一天爬一次賽程；有比賽開打兩小時後還沒結果，才每 15 分鐘去看一次比分。
// 比賽都在週末，平常幾乎不會去爬。官網改版爬不到的時候，可以在編輯器用 sportSetResult()／sportVoid() 手動開獎、退錢。
var SPORT_SEED = 1000000;   // 2026-11-23 使用者說底池改 100 萬（2026-11-22 是 10 萬、11-17 是 1 萬、更早 1,000）
var SPORT_MIN = 100, SPORT_MAX = 10000000, SPORT_MATCH_MAX = 10000000;   // 2026-11-23 使用者說上限改 1,000 萬（11-22 是 50 萬，更早一注 5 萬、一場 20 萬）
var SPORT_OPS_PER_HOUR = 300;
var SPORT_PICKS = { win: ['home', 'away'], score: ['3:0', '3:1', '3:2', '2:3', '1:3', '0:3'] };
var SPORT_FULL_MS = 24 * 3600000;       // 賽程多久重爬一次
var SPORT_RESULT_MS = 15 * 60000;       // 等比分的時候多久去看一次
var SPORT_AFTER_MS = 2 * 3600000;       // 開賽多久以後開始等比分
var SPORT_VOID_MS = 3 * 24 * 3600000;   // 開賽三天還沒結果就退錢
var SPORT_SHOW_PAST_MS = 7 * 24 * 3600000, SPORT_SHOW_NEXT_MS = 21 * 24 * 3600000;
var SPORT_TPVL = 'https://tpvl.tw';
var SPORT_TEAMS = {
  'taichung-winstreak': '臺中連莊', 'tsg-skyhawks': '台鋼天鷹', 'taipei-east-power': '臺北伊斯特',
  'taoyuan-leopards': '桃園雲豹飛將', 'hsinchu-collie-engineers': '新竹可利工程師'
};
var SPORT_STATUS = { final: 'COMPLETED', completed: 'COMPLETED', scheduled: 'SCHEDULED', postponed: 'POSTPONED', live: 'LIVE', in_progress: 'LIVE', cancelled: 'CANCELLED', canceled: 'CANCELLED' };
var SPORT_MATCH_HEADERS = ['id', 'no', 'date', 'time', 'start', 'venue', 'home', 'away', 'status', 'home_sets', 'away_sets', 'updated', 'manual'];
var SPORT_BET_HEADERS = ['timestamp', 'id', 'line_id', 'match', 'kind', 'pick', 'amount', 'status', 'payout', 'settled', 'result'];

function sportNow() { return new Date(); }
// 一週是週一到週日（台灣時間），只能押這週的比賽；下週以後的只列賽程、不能押、不算倍數
function sportWeekEnd(now) {
  var d = new Date(now + 8 * 3600000), dow = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow + 7) - 8 * 3600000;
}
function sportOpen(m, now) { return m.status === 'SCHEDULED' && now < m.start && m.start < sportWeekEnd(now); }
function sportSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName(name);
  if (!sheet) { sheet = ss.insertSheet(name); sheet.appendRow(_w1(headers, 'sportSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function sportMatchesSheet() { return sportSheet('SportMatches', SPORT_MATCH_HEADERS); }
function sportBetsSheet() { return sportSheet('Bets', SPORT_BET_HEADERS); }

// 官網的資料藏在 self.__next_f.push([1,"..."])（Next.js 的 RSC payload），每場比賽標了 "data-field":"x","data-value":"y"
// （跟 LINE bot 的排球指令同一套解析，參考 github.com/ichendong/tpvl-skill，MIT）
function sportFetchTpvl() {
  var res = UrlFetchApp.fetch(SPORT_TPVL + '/matches', { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DongBuLi)', 'Accept-Language': 'zh-TW,zh;q=0.9' } });
  if (res.getResponseCode() !== 200) throw new Error('TPVL /matches ' + res.getResponseCode());
  var html = res.getContentText(), parts = [], re = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g, m;
  while ((m = re.exec(html))) { try { var arr = JSON.parse(m[1]); if (Array.isArray(arr) && typeof arr[1] === 'string') parts.push(arr[1]); } catch (e) { } }
  var payload = parts.join('');
  if (!payload) throw new Error('TPVL 沒有 flight payload（官網可能改版了）');
  // "$L<id>" 是延後載入的區塊，展開兩層
  var marks = [], dre = /(?:^|\n)([0-9a-f]+):/g, d;
  while ((d = dre.exec(payload))) marks.push([d.index, d[1]]);
  var defs = {};
  for (var i = 0; i < marks.length; i++) {
    var text = payload.slice(marks[i][0], i + 1 < marks.length ? marks[i + 1][0] : payload.length).replace(/^\n/, '');
    defs[marks[i][1]] = text.slice(text.indexOf(':') + 1);
  }
  var resolve = function (t) { for (var k = 0; k < 2; k++) { var n = t.replace(/"\$L([0-9a-f]+)"/g, function (all, id) { return defs[id] !== undefined ? defs[id] : all; }); if (n === t) break; t = n; } return t; };
  var marker = 'className":"tp-mrow"', idx = [], pos = payload.indexOf(marker);
  while (pos !== -1) { idx.push(pos); pos = payload.indexOf(marker, pos + marker.length); }
  var out = [], seen = {};
  idx.forEach(function (start, j) {
    var seg = resolve(payload.slice(start, Math.min(j + 1 < idx.length ? idx[j + 1] : payload.length, start + 8000)));
    var f = {}, fre = /"data-field":"([a-z_0-9]+)","data-value":"([^"]*)"/g, x;
    while ((x = fre.exec(seg))) if (!(x[1] in f)) f[x[1]] = x[2];
    var team = function (slug) {
      if (SPORT_TEAMS[slug]) return SPORT_TEAMS[slug];
      var t = seg.match(new RegExp('href":"/teams/' + String(slug).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '","children":"([^"]+)"'));
      return t ? t[1] : String(slug || '');
    };
    var when = sportWhen(f.start_time), status = SPORT_STATUS[f.status] || String(f.status || '').toUpperCase() || 'UNKNOWN';
    var done = status === 'COMPLETED', hs = parseInt(f.home_sets, 10), as = parseInt(f.away_sets, 10);
    var venue = (seg.match(/"data-field":"venue"[\s\S]*?"children":"([^"]+)"/) || [])[1] || f.venue || '';
    var id = String(f.league_match_id || '') || (f.match_no ? f.match_no + '-' + when.date : '');
    if (!id || !when.date || !f.home_team || seen[id]) return;
    seen[id] = true;
    out.push({ id: id.slice(0, 40), no: String(f.match_no || '').slice(0, 10), date: when.date, time: when.time, venue: String(venue).slice(0, 40),
      home: team(f.home_team).slice(0, 20), away: team(f.away_team).slice(0, 20), status: status,
      homeSets: done && !isNaN(hs) ? hs : null, awaySets: done && !isNaN(as) ? as : null });
  });
  if (!out.length) throw new Error('TPVL /matches 解析不到比賽（官網可能改版了）');
  return out;
}
// 有帶時區就換成台灣時間，沒帶當台灣時間
function sportWhen(start) {
  start = String(start || '');
  if (!start) return { date: '', time: '' };
  if (/(Z|[+-]\d\d:?\d\d)$/.test(start) && !/\+08:?00$/.test(start)) {
    var d = new Date(start);
    if (!isNaN(d)) { var tw = new Date(d.getTime() + 8 * 3600000).toISOString(); return { date: tw.slice(0, 10), time: tw.slice(11, 16) }; }
  }
  return { date: start.slice(0, 10), time: start.length > 11 ? start.slice(11, 16) : '' };
}
function sportStartMs(date, time) {
  var t = Date.parse(date + 'T' + (/^\d\d:\d\d$/.test(time || '') ? time : '00:00') + ':00+08:00');
  return isNaN(t) ? 0 : t;
}

// 讀分頁很慢（一次幾百毫秒），賽程和注都先放 CacheService：一個版本號 sportver，寫入 SportMatches／Bets 就換版本號（sportBump），舊的自然不用
// 會照 row 寫回分頁的地方（併賽程、派彩、手動開獎、清注）一律 fresh 讀分頁，不用快取
function sportVer() {
  var c = CacheService.getScriptCache(), v = c.get('sportver');
  if (!v) { v = String(Date.now()); c.put('sportver', v, 21600); }
  return v;
}
function sportBump() { CacheService.getScriptCache().put('sportver', Utilities.getUuid().slice(0, 8), 21600); }
function sportCached(name, fresh, read) {
  if (fresh) return read();
  var c = CacheService.getScriptCache(), key = 'sport' + name + ':' + sportVer(), hit = c.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) { } }
  var v = read(), str = JSON.stringify(v);
  if (str.length < 95000) c.put(key, str, 21600);   // 一格最多 100KB，太大就每次讀分頁
  return v;
}
function sportReadMatches(fresh) { return sportCached('m', fresh, sportReadMatchesSheet); }
function sportReadBets(fresh) { return sportCached('b', fresh, sportReadBetsSheet); }
function sportReadMatchesSheet() {
  var rows = sportMatchesSheet().getDataRange().getValues()._rc('sportReadMatchesSheet'), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[0]) continue;
    var dateStr = r[2] instanceof Date ? Utilities.formatDate(r[2], 'Asia/Taipei', 'yyyy-MM-dd') : String(r[2]).replace(/^'/, '');
    out.push({ row: i + 1, id: String(r[0]), no: String(r[1] || ''), date: dateStr, time: String(r[3] || '').replace(/^'/, ''), start: Number(r[4]) || 0,
      venue: String(r[5] || ''), home: String(r[6] || ''), away: String(r[7] || ''), status: String(r[8] || ''),
      homeSets: r[9] === '' || r[9] == null ? null : Number(r[9]), awaySets: r[10] === '' || r[10] == null ? null : Number(r[10]), manual: !!r[12] });
  }
  return out;
}
// 爬到的賽程併進 SportMatches：新的加一列，舊的更新（手動開獎過的不動）
function sportUpsert(list, now) {
  var sheet = sportMatchesSheet(), have = {};
  sportReadMatches(true).forEach(function (m) { have[m.id] = m; });
  list.forEach(function (m) {
    var start = sportStartMs(m.date, m.time);
    var row = [m.id, m.no, "'" + m.date, "'" + (m.time || ''), start, m.venue, m.home, m.away, m.status, m.homeSets == null ? '' : m.homeSets, m.awaySets == null ? '' : m.awaySets, new Date(now)];
    var old = have[m.id];
    if (!old) { sheet.appendRow(_w1(row.concat(['']), 'sportUpsert')); return; }
    if (old.manual) return;
    sheet.getRange(old.row, 1, 1, row.length).setValues(_wv([row], 'sportUpsert'));
  });
  sportBump();
}
// 要不要去爬：一天一次賽程；有比賽開打兩小時以後還沒結果，每 15 分鐘看一次
function sportNeedFetch(matches, now) {
  var props = PropertiesService.getScriptProperties();
  var full = Number(props.getProperty('sportFullAt') || 0), tried = Number(props.getProperty('sportTriedAt') || 0);
  if (now - tried < SPORT_RESULT_MS) return false;
  if (now - full > SPORT_FULL_MS) return true;
  return matches.some(function (m) { return sportWaiting(m, now); });
}
function sportWaiting(m, now) {
  return !m.manual && (m.status === 'SCHEDULED' || m.status === 'LIVE' || m.status === 'UNKNOWN') && m.start && now > m.start + SPORT_AFTER_MS && now < m.start + SPORT_VOID_MS;
}
// 讀賽程（要爬就爬一次、有比完的就派彩）。force 是編輯器手動更新用的；locked 是已經在排隊裡（不要再排一次）
function sportSync(now, force, locked) {
  var matches = sportReadMatches();
  if (force || sportNeedFetch(matches, now)) {
    var work = function () {
      var props = PropertiesService.getScriptProperties();
      if (!force && !sportNeedFetch(sportReadMatches(true), now)) return;  // 排隊的時候別人剛爬過
      props.setProperty('sportTriedAt', String(now));
      try {
        sportUpsert(sportFetchTpvl(), now);
        props.setProperty('sportFullAt', String(now));
        props.deleteProperty('sportError');
      } catch (e) {
        props.setProperty('sportError', String(e && e.message || e).slice(0, 200));
        console.warn('運動・押爬賽程失敗：' + e);
      }
    };
    if (locked) work(); else withLock(work);
    matches = sportReadMatches();
  }
  if (sportSettle(matches, now, locked)) sportBump();
  return matches;
}

// 這場比完了嗎：{ win: 'home'|'away', score: '3:1' } 或 'void'（延賽、取消、三天沒結果）或 null（還沒）
function sportOutcome(m, now) {
  if (m.status === 'VOID' || m.status === 'POSTPONED' || m.status === 'CANCELLED') return 'void';
  var h = m.homeSets, a = m.awaySets;
  if (m.status === 'COMPLETED' && h != null && a != null && ((h === 3 && a >= 0 && a <= 2) || (a === 3 && h >= 0 && h <= 2))) {
    return { win: h > a ? 'home' : 'away', score: h + ':' + a };
  }
  if (m.start && now > m.start + SPORT_VOID_MS) return 'void';
  return null;
}
function sportReadBetsSheet() {
  var rows = sportBetsSheet().getDataRange().getValues()._rc('sportReadBetsSheet'), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[1]) continue;
    out.push({ row: i + 1, at: r[0] instanceof Date ? r[0].getTime() : Number(new Date(r[0])) || 0, id: String(r[1]), lineId: String(r[2]), match: String(r[3]),
      kind: String(r[4]), pick: String(r[5]).replace(/^'/, ''), amount: Number(r[6]) || 0, status: String(r[7] || 'open'), payout: Number(r[8]) || 0,
      settled: r[9] instanceof Date ? r[9].getTime() : 0, result: String(r[10] || '').replace(/^'/, '') });
  }
  return out;
}
// 每一場、每一種的彩池：{ matchId: { win: { home: 押了多少, away: … }, score: {…} } }（不含保底）
function sportPools(bets) {
  var pools = {};
  bets.forEach(function (b) {
    if (b.status === 'refund' || !SPORT_PICKS[b.kind]) return;
    var p = pools[b.match] || (pools[b.match] = { win: {}, score: {} });
    p[b.kind][b.pick] = (p[b.kind][b.pick] || 0) + b.amount;
  });
  return pools;
}
// 派彩：比完的場次，還沒結算的注全部算掉；押中的照比例分整個彩池（含保底），零頭捨去
function sportSettle(matches, now, locked) {
  var byId = {}, ready = {};
  matches.forEach(function (m) { byId[m.id] = m; });
  var bets = sportReadBets(), open = bets.filter(function (b) { return b.status === 'open'; });
  open.forEach(function (b) { if (!(b.match in ready)) ready[b.match] = byId[b.match] ? sportOutcome(byId[b.match], now) : null; });
  if (!open.some(function (b) { return ready[b.match]; })) return 0;
  var work = function () {
    bets = sportReadBets(true);
    var pools = sportPools(bets), credit = {}, sheet = sportBetsSheet(), stamp = new Date(now), n = 0;
    bets.forEach(function (b) {
      var o = ready[b.match];
      if (b.status !== 'open' || !o) return;
      var status, payout = 0, result = '';
      if (o === 'void') { status = 'refund'; payout = b.amount; result = 'void'; }
      else {
        result = o.score;
        var want = b.kind === 'win' ? o.win : o.score, pool = pools[b.match][b.kind], opts = SPORT_PICKS[b.kind];
        var total = opts.reduce(function (t, k) { return t + (pool[k] || 0) + SPORT_SEED; }, 0), on = (pool[want] || 0) + SPORT_SEED;
        if (b.pick === want) { status = 'won'; payout = Math.floor(b.amount * total / on); } else status = 'lost';
      }
      sheet.getRange(b.row, 8, 1, 4).setValues(_wv([[status, payout, stamp, "'" + result]], 'sportSettle'));
      if (payout) credit[b.lineId] = (credit[b.lineId] || 0) + payout;
      n++;
    });
    Object.keys(credit).forEach(function (id) {
      var p = findPlayer(id);
      if (!p) return;
      p.money = Math.min(WALLET_MAX, p.money + credit[id]);
      playersSheet().getRange(p.row, 5).setValue(_w1(p.money, 'sportSettle'));
    });
    if (n) sportBump();
    return n;
  };
  var r = locked ? work() : withLock(work);
  return typeof r === 'number' ? r : 0;
}

function sportOdds(pool, kind) {
  var opts = SPORT_PICKS[kind], total = opts.reduce(function (t, k) { return t + (pool[k] || 0) + SPORT_SEED; }, 0), out = {};
  opts.forEach(function (k) { out[k] = { pool: pool[k] || 0, odds: Math.floor(total / ((pool[k] || 0) + SPORT_SEED) * 100) / 100 }; });
  return { total: total - SPORT_SEED * opts.length, opts: out };
}
function sportQuoteData(matches, bets, now) {
  var pools = sportPools(bets), props = PropertiesService.getScriptProperties();
  var list = matches.filter(function (m) { return m.start && m.start > now - SPORT_SHOW_PAST_MS && m.start < now + SPORT_SHOW_NEXT_MS; })
    .sort(function (a, b) { return a.start - b.start; })
    .map(function (m) {
      var p = pools[m.id] || { win: {}, score: {} }, o = sportOutcome(m, now);
      return { id: m.id, no: m.no, date: m.date, time: m.time, start: m.start, venue: m.venue, home: m.home, away: m.away, status: m.status,
        homeSets: m.homeSets, awaySets: m.awaySets, open: sportOpen(m, now), later: m.start >= sportWeekEnd(now),
        result: o === 'void' ? 'void' : o ? o.score : null, win: sportOdds(p.win, 'win'), score: sportOdds(p.score, 'score') };
    });
  return { now: now, weekEnd: sportWeekEnd(now), matches: list, fetchedAt: Number(props.getProperty('sportFullAt') || 0), error: props.getProperty('sportError') || '',
    rules: { seed: SPORT_SEED, min: SPORT_MIN, max: SPORT_MAX, matchMax: SPORT_MATCH_MAX, picks: SPORT_PICKS } };
}
// 行情（公開）
function sportQuote() {
  var now = sportNow().getTime(), matches = sportSync(now, false);
  var out = sportQuoteData(matches, sportReadBets(), now);   // 沒有變動的話兩個都是快取
  out.result = 'success';
  return out;
}
function sportGuard(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache(), key = 'sportops:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= SPORT_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時看太多次了，晚點再來' } };
  cache.put(key, String(n + 1), 3600);
  return { lineId: lineId };
}
function sportReply(lineId, now, matches, extra) {
  var bets = sportReadBets(), p = findPlayer(lineId);
  if (!p) return { result: 'unauthorized' };
  var mine = bets.filter(function (b) { return b.lineId === lineId; });
  var out = { result: 'success', quote: sportQuoteData(matches, bets, now), wallet: walletView(p),
    mine: { bets: mine.slice(-60).reverse().map(function (b) { return { id: b.id, match: b.match, kind: b.kind, pick: b.pick, amount: b.amount, status: b.status, payout: b.payout, at: b.at, settled: b.settled, result: b.result }; }),
      staked: mine.reduce(function (t, b) { return t + (b.status === 'refund' ? 0 : b.amount); }, 0),
      paid: mine.reduce(function (t, b) { return t + (b.status === 'won' ? b.payout : 0); }, 0) } };
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}
// 我的彩票（要登入、排隊；順便派彩）
function sportMine(input) {
  var g = sportGuard(input);
  if (g.error) return g.error;
  var now = sportNow().getTime();
  return sportReply(g.lineId, now, sportSync(now, false, false));   // 只是讀：不排隊（要爬賽程、要派彩的時候 sportSync 自己排隊）
}
// 下注（要登入、排隊）：{ match, kind: 'win'|'score', pick, amount }
function sportBet(input) {
  var g = sportGuard(input);
  if (g.error) return g.error;
  var now = sportNow().getTime(), matches = sportSync(now, false, true);
  var m = matches.filter(function (x) { return x.id === String(input.match || ''); })[0];
  var kind = String(input.kind || ''), pick = String(input.pick || ''), amount = cleanMoney(input.amount, SPORT_MIN, SPORT_MAX);
  if (!m) return { result: 'error', error: '找不到這場比賽' };
  if (m.status === 'SCHEDULED' && now < m.start && m.start >= sportWeekEnd(now)) return { result: 'error', error: '這場是下週以後的，週一開放才能押' };
  if (!sportOpen(m, now)) return { result: 'error', error: '這場已經開打，不能押了' };
  if (!SPORT_PICKS[kind] || SPORT_PICKS[kind].indexOf(pick) < 0) return { result: 'error', error: '沒有這個選項' };
  if (amount === null) return { result: 'error', error: '一注要 $' + SPORT_MIN + '～$' + SPORT_MAX.toLocaleString() + ' 的整數' };
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  var already = sportReadBets(true).filter(function (b) { return b.lineId === g.lineId && b.match === m.id && b.status !== 'refund'; }).reduce(function (t, b) { return t + b.amount; }, 0);
  if (already + amount > SPORT_MATCH_MAX) return { result: 'error', error: '一場最多押 $' + SPORT_MATCH_MAX.toLocaleString() + '（這場已經押了 $' + already.toLocaleString() + '）' };
  if (p.money < amount) return { result: 'error', error: '錢包不夠' };
  p.money -= amount;
  playersSheet().getRange(p.row, 5).setValue(_w1(p.money, 'sportBet'));
  var id = 'B' + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase();
  sportBetsSheet().appendRow(_w1([new Date(now), id, g.lineId, m.id, kind, "'" + pick, amount, 'open', 0, '', ''], 'sportBet'));
  sportBump();
  return sportReply(g.lineId, now, matches, { done: id });
}

// 在編輯器選這個按「執行」：先把 SportMatches、Bets 分頁建好，爬一次賽程
function setupSport() {
  sportBetsSheet();
  var now = Date.now(), list = withLock(function () { return sportSync(now, true, true); });
  var err = PropertiesService.getScriptProperties().getProperty('sportError');
  Logger.log(err ? '爬賽程失敗：' + err : '運動・押開張：SportMatches 有 ' + (list.length || 0) + ' 場。網頁要能用，還要「部署 → 管理部署作業 → 編輯 → 新版本」。');
}
// 官網爬不到比分的時候手動開獎：sportSetResult('17013', 3, 1)（主隊 3、客隊 1），比賽 id 看 SportMatches 的 A 欄
function sportSetResult(id, homeSets, awaySets) {
  var m = sportReadMatches(true).filter(function (x) { return x.id === String(id); })[0];
  if (!m) { Logger.log('找不到 ' + id); return; }
  sportMatchesSheet().getRange(m.row, 9, 1, 5).setValues(_wv([['COMPLETED', homeSets, awaySets, new Date(), 'manual']], 'sportSetResult'));
  sportBump();
  var n = sportSettle(sportReadMatches(true), Date.now());
  Logger.log(m.home + ' ' + homeSets + ':' + awaySets + ' ' + m.away + '，結算了 ' + n + ' 注。');
}
// 清掉測試的注：還沒開獎的把押的錢退回錢包，然後把 Bets 分頁除了標題全部刪掉（已經開獎派過的錢不收回）。
// 在編輯器選這個按「執行」就好，不用重新部署。正式開放以後不要再跑（會把大家的注一起清掉）。
function sportClearBets() {
  var out = withLock(function () {
    var bets = sportReadBets(true), refund = {}, n = 0;
    bets.forEach(function (b) { if (b.status === 'open') { refund[b.lineId] = (refund[b.lineId] || 0) + b.amount; n++; } });
    Object.keys(refund).forEach(function (id) {
      var p = findPlayer(id);
      if (!p) return;
      p.money = Math.min(WALLET_MAX, p.money + refund[id]);
      playersSheet().getRange(p.row, 5).setValue(_w1(p.money, 'sportClearBets'));
    });
    var sheet = sportBetsSheet(), last = sheet.getLastRow();
    if (last > 1) sheet.deleteRows(2, _wn(last - 1, 'sportClearBets'));
    sportBump();
    return { all: bets.length, open: n, money: Object.keys(refund).reduce(function (t, k) { return t + refund[k]; }, 0) };
  });
  if (out.result) { Logger.log(out.error); return; }
  Logger.log('清掉 ' + out.all + ' 注，其中 ' + out.open + ' 注還沒開獎，退回 $' + out.money.toLocaleString() + '。');
}

// 這場不算了，全部退錢：sportVoid('17013')
function sportVoid(id) {
  var m = sportReadMatches(true).filter(function (x) { return x.id === String(id); })[0];
  if (!m) { Logger.log('找不到 ' + id); return; }
  sportMatchesSheet().getRange(m.row, 9, 1, 5).setValues(_wv([['VOID', '', '', new Date(), 'manual']], 'sportVoid'));
  sportBump();
  var n = sportSettle(sportReadMatches(true), Date.now());
  Logger.log(m.home + ' vs ' + m.away + ' 不算了，退了 ' + n + ' 注。');
}


// --- 菜園・拔：每一輪的收成 ---
// 跟洗頭、打掃紀錄一樣：拔完網頁送上來，一列一輪，存在 Farms 分頁。不寄信、不回資料。

var FARM_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'sales', 'bonus', 'grade',
  'small', 'mid', 'big', 'giant', 'heart', 'snapped', 'bent', 'sweet', 'ticket', 'mole', 'wiggles', 'helpers', 'ms', 'login', 'mole_free', 'len', 'shop', 'stall'];

function farmsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Farms');
  if (!sheet) {
    sheet = ss.insertSheet('Farms');
    sheet.appendRow(_w1(FARM_HEADERS, 'farmsSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < FARM_HEADERS.length) {
    // 舊分頁後來加了欄位（W mole_free）：把標題補上
    sheet.getRange(1, 1, 1, FARM_HEADERS.length).setValues(_wv([FARM_HEADERS], 'farmsSheet'));
  }
  return sheet;
}

function farmRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var shop = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,16}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), washNum(r.sales, -10000, 100000), washNum(r.bonus, 0, 10000), washText(r.grade, 2),
    n(r.small), n(r.mid), n(r.big), n(r.giant), n(r.heart), n(r.snapped), n(r.bent), n(r.sweet), n(r.ticket), n(r.mole),
    washNum(r.wiggles, 0, 100000), washNum(r.helpers, 0, 10), washNum(r.ms, 0, 3600000), !!r.login, n(r.mole_free),
    washNum(r.len, 0, 3600), JSON.stringify(shop), washNum(r.stall, 0, 100000)
  ];
}

// 在編輯器選這個按「執行」：先把 Farms 分頁建出來
function setupFarms() {
  var sheet = farmsSheet();
  Logger.log('Farms 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 輪。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function farmLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'farmRows' + ':' + hour, gate = logGate('farm', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= FARM_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > FARM_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站拔太多輪了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = farmRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = farmsSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'farmLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}


// --- 蹭・網（cengwang.html）：每一輪的紀錄 ---
// 跟菜園紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。
var WIFI_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'sales', 'wifi_ms', 'episodes', 'drama', 'strikes',
  'looks', 'dodged', 'fakes', 'connects', 'perfect', 'grade', 'ms', 'login', 'boost_ms', 'max_mult', 'mode', 'season',
  'recovered', 'phones', 'glances', 'routers', 'idle_end', 'shop', 'breads', 'antenna', 'fine', 'rices'];

function wifisSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Wifis');
  if (!sheet) {
    sheet = ss.insertSheet('Wifis');
    sheet.appendRow(_w1(WIFI_HEADERS, 'wifisSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < WIFI_HEADERS.length) {
    // 舊分頁後來加了欄位（U mode、V season，W～AE 無盡模式的細節和道具）：把標題補上
    sheet.getRange(1, 1, 1, WIFI_HEADERS.length).setValues(_wv([WIFI_HEADERS], 'wifisSheet'));
  }
  return sheet;
}

function wifiRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var shop = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,16}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), washNum(r.sales, -10000, 100000), washNum(r.wifi_ms, 0, 3600000), n(r.episodes), washText(r.drama, 20),
    n(r.strikes), n(r.looks), n(r.dodged), n(r.fakes), n(r.connects), !!r.perfect, washText(r.grade, 2), washNum(r.ms, 0, 3600000), !!r.login,
    washNum(r.boost_ms, 0, 3600000), Math.round(washNum((r.max_mult || 1) * 10, 10, 50)) / 10,
    r.mode === 'endless' ? 'endless' : 'normal', n(r.season),
    n(r.recovered), n(r.phones), n(r.glances), n(r.routers), !!r.idle_end,
    JSON.stringify(shop), n(r.breads), washNum(r.antenna, 0, 100000), washNum(r.fine, -100000, 0), n(r.rices)
  ];
}

// 在編輯器選這個按「執行」：先把 Wifis 分頁建出來
function setupWifis() {
  var sheet = wifisSheet();
  Logger.log('Wifis 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 輪。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function wifiLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'wifiRows' + ':' + hour, gate = logGate('wifi', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= WIFI_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > WIFI_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站蹭太多輪了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = wifiRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = wifisSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'wifiLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 早餐・煎（zaocan.html）：每一輪（開店一天）的紀錄 ---
// 跟蹭網紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。
// 欄位收齊一點，之後排行榜（最多錢、出餐最多、最快出餐、零氣走…）都從這裡算。
var ZAOCAN_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'sales', 'grade',
  'customers', 'served', 'angry', 'items', 'tips', 'ito', 'quality', 'burnt', 'spilled', 'wrong', 'trashed',
  'rolls_nice', 'rolls_messy', 'drinks_perfect', 'drinks_short', 'eggs_half', 'eggs_full', 'flips',
  'fastest_ms', 'avg_wait_ms', 'ex', 'ito_wins', 'specials', 'menu', 'shop', 'ms', 'len', 'login'];
var ZAOCAN_MENU = ['egg', 'bacon', 'cake', 'roll', 'noodle', 'milk', 'tea', 'soy'];
var ZAOCAN_SPECIALS = ['duck', 'ito', 'ex', 'dog'];

function zaocansSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Zaocans');
  if (!sheet) {
    sheet = ss.insertSheet('Zaocans');
    sheet.appendRow(_w1(ZAOCAN_HEADERS, 'zaocansSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < ZAOCAN_HEADERS.length) {
    sheet.getRange(1, 1, 1, ZAOCAN_HEADERS.length).setValues(_wv([ZAOCAN_HEADERS], 'zaocansSheet'));
  }
  return sheet;
}

// 只收認得的 key、數字限範圍，存成 JSON（menu：每種賣幾份；shop：之後的升級等級）
function zaocanCounts(obj, keys, max) {
  var out = {};
  if (!obj || typeof obj !== 'object') return '{}';
  keys.forEach(function (k) { var v = washNum(obj[k], 0, max); if (v) out[k] = v; });
  return JSON.stringify(out);
}

function zaocanRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var shop = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,12}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), washNum(r.sales, -10000, 100000), washText(r.grade, 2),
    n(r.customers), n(r.served), n(r.angry), n(r.items), washNum(r.tips, 0, 100000), washNum(r.ito, 0, 100000), washNum(r.quality, 0, 100000),
    n(r.burnt), n(r.spilled), n(r.wrong), n(r.trashed),
    n(r.rolls_nice), n(r.rolls_messy), n(r.drinks_perfect), n(r.drinks_short), n(r.eggs_half), n(r.eggs_full), n(r.flips),
    washNum(r.fastest_ms, 0, 600000), washNum(r.avg_wait_ms, 0, 600000), n(r.ex), n(r.ito_wins),
    zaocanCounts(r.specials, ZAOCAN_SPECIALS, 99), zaocanCounts(r.menu, ZAOCAN_MENU, 999), JSON.stringify(shop),
    washNum(r.ms, 0, 3600000), washNum(r.len, 0, 3600), !!r.login
  ];
}

// 在編輯器選這個按「執行」：先把 Zaocans 分頁建出來
function setupZaocans() {
  var sheet = zaocansSheet();
  Logger.log('Zaocans 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 天。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function zaocanLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'zaocanRows' + ':' + hour, gate = logGate('zaocan', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= ZAOCAN_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > ZAOCAN_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站開太多次店了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = zaocanRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = zaocansSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'zaocanLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 甜點・轉（tiandian.html）：蘋果鴨甜點店，每一輪的紀錄 ---
// 跟早餐店紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。
var DESSERT_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'sales', 'grade',
  'customers', 'served', 'angry', 'scrapped', 'wrong', 'missed', 'tips', 'ito', 'bubbles', 'pauses', 'rewinds', 'staff',
  'fastest_ms', 'avg_wait_ms', 'specials', 'menu', 'shop', 'ms', 'len', 'login', 'ito_wins', 'overlap'];
var DESSERT_MENU = ['cookie', 'cake', 'bread', 'choco', 'cream', 'pudding', 'fruit', 'sprinkle', 'whip', 'sauce', 'berry'];
var DESSERT_SPECIALS = ['duck', 'ito', 'dog'];

function dessertsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Desserts');
  if (!sheet) {
    sheet = ss.insertSheet('Desserts');
    sheet.appendRow(_w1(DESSERT_HEADERS, 'dessertsSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < DESSERT_HEADERS.length) {
    sheet.getRange(1, 1, 1, DESSERT_HEADERS.length).setValues(_wv([DESSERT_HEADERS], 'dessertsSheet'));
  }
  return sheet;
}

function dessertRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var shop = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,16}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), washNum(r.sales, -10000, 100000), washText(r.grade, 2),
    n(r.customers), n(r.served), n(r.angry), n(r.scrapped), n(r.wrong), n(r.missed),
    washNum(r.tips, 0, 100000), washNum(r.ito, 0, 100000), n(r.bubbles), n(r.pauses), n(r.rewinds), n(r.staff),
    washNum(r.fastest_ms, 0, 600000), washNum(r.avg_wait_ms, 0, 600000),
    zaocanCounts(r.specials, DESSERT_SPECIALS, 99), zaocanCounts(r.menu, DESSERT_MENU, 999), JSON.stringify(shop),
    washNum(r.ms, 0, 3600000), washNum(r.len, 0, 3600), !!r.login, n(r.ito_wins), n(r.overlap)
  ];
}

// 在編輯器選這個按「執行」：先把 Desserts 分頁建出來
function setupDesserts() {
  var sheet = dessertsSheet();
  Logger.log('Desserts 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 輪。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function dessertLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };
  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'dessertRows' + ':' + hour, gate = logGate('dessert', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= DESSERT_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > DESSERT_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站開太多次店了' };
  gate.count();
  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = dessertRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = dessertsSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'dessertLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 疊・巢（diechao.html）：小吳鴨疊書，每一場的紀錄 ---
// 跟甜點店紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。
var STACK_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'layers', 'perfect', 'miss', 'rollback', 'tutor',
  'max_streak', 'min_w', 'stage', 'last', 'stuck', 'ms', 'len', 'login', 'mode'];

function stacksSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Stacks');
  if (!sheet) {
    sheet = ss.insertSheet('Stacks');
    sheet.appendRow(_w1(STACK_HEADERS, 'stacksSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < STACK_HEADERS.length) {
    sheet.getRange(1, 1, 1, STACK_HEADERS.length).setValues(_wv([STACK_HEADERS], 'stacksSheet'));
  }
  return sheet;
}

function stackRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), n(r.layers), n(r.perfect), n(r.miss), n(r.rollback), n(r.tutor),
    n(r.max_streak), washNum(r.min_w, 0, 400), washText(r.stage, 6), washText(r.last, 24), washText(r.stuck, 24),
    washNum(r.ms, 0, 3600000), washNum(r.len, 0, 3600), !!r.login, r.mode === 'endless' ? 'endless' : 'normal'
  ];
}

// 在編輯器選這個按「執行」：先把 Stacks 分頁建出來
function setupStacks() {
  var sheet = stacksSheet();
  Logger.log('Stacks 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 場。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function stackLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };
  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'stackRows' + ':' + hour, gate = logGate('stack', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= STACK_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > STACK_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站疊太多次了' };
  gate.count();
  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = stackRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一場，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = stacksSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'stackLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 礦坑・挖（kuangkeng.html）：每一關的紀錄 ---
// 跟疊巢紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。一關一筆（過關、沒挖夠都記）。
// total 是那關發的工資（真人工資表用），liang 是那關結束時累積的兩（排行榜挖最深用），final 是這關打完破了十關。
var MINE_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'lv', 'win', 'gain', 'liang', 'target',
  'lost', 'dyn_used', 'dyn_left', 'items', 'buff', 'haul', 'shop', 'ms', 'len', 'final', 'login'];

function minesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Mines');
  if (!sheet) {
    sheet = ss.insertSheet('Mines');
    sheet.appendRow(_w1(MINE_HEADERS, 'minesSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < MINE_HEADERS.length) {
    sheet.getRange(1, 1, 1, MINE_HEADERS.length).setValues(_wv([MINE_HEADERS], 'minesSheet'));
  }
  return sheet;
}

var MINE_HAUL = ['gold1', 'gold2', 'gold3', 'gold4', 'nugget', 'rock1', 'rock2', 'diamond', 'cat', 'bag', 'skull', 'bone', 'barrel'];
function mineRow(r, now, lineId, device) {
  // total 上限 2026-11-21 從 10000 調到 100000（工資四倍，一關最多約 $14,400）
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var lv = washNum(r.lv, 1, 10), win = !!r.win;
  var shop = {}, haul = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,16}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  if (r.haul && typeof r.haul === 'object') MINE_HAUL.forEach(function (k) { if (r.haul[k]) haul[k] = n(r.haul[k]); });
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 100000), lv, win, washNum(r.gain, 0, 100000), washNum(r.liang, 0, 1000000), washNum(r.target, 0, 1000000),
    washNum(r.lost, 0, 10000), n(r.dyn_used), n(r.dyn_left), n(r.items), washText(r.buff, 24), JSON.stringify(haul), JSON.stringify(shop),
    washNum(r.ms, 0, 3600000), washNum(r.len, 0, 3600), win && lv === 10 && !!r.final, !!r.login
  ];
}

// 在編輯器選這個按「執行」：先把 Mines 分頁建出來
function setupMines() {
  var sheet = minesSheet();
  Logger.log('Mines 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 關。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function mineLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };
  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'mineRows' + ':' + hour, gate = logGate('mine', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= MINE_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > MINE_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站挖太多次了' };
  gate.count();
  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = mineRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一關，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = minesSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'mineLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 魚缸・養（yugang.html）：每一缸的紀錄（2026-12-04 先準備好，網頁上線時才接）---
// 跟礦坑紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。一缸一筆（過缸、魚缸空了都記）。
// total 是那缸發的工資（過缸 $60,000～$160,000、四缸全過再加 $100,000；沒過是出勤費，最多 $20,000），真人工資表用；
// tank 第幾缸（1～4）、clear 有沒有過、all 這缸打完四缸全過、len 玩了幾秒、lost 送走幾條魚、boss 有沒有打倒那缸的王、
// pets 帶進缸的寵物（逗號分開，只收認得的）、owned 有幾隻寵物、run_len / run_lost 這一輪四缸加起來（結業證書上的數字，排行榜之後可以用）。
var FISH_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'tank', 'clear', 'all', 'len', 'lost',
  'boss', 'eggs', 'fish', 'koi', 'money', 'pets', 'owned', 'run_len', 'run_lost', 'login'];
var FISH_PETS = ['mole', 'julie', 'nugget', 'xiaowu', 'appleduck', 'yaya'];

function fishesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Fishes');
  if (!sheet) {
    sheet = ss.insertSheet('Fishes');
    sheet.appendRow(_w1(FISH_HEADERS, 'fishesSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < FISH_HEADERS.length) {
    sheet.getRange(1, 1, 1, FISH_HEADERS.length).setValues(_wv([FISH_HEADERS], 'fishesSheet'));
  }
  return sheet;
}

function fishRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var tank = washNum(r.tank, 1, 4), clear = !!r.clear;
  var pets = String(r.pets || '').split(',').filter(function (k) { return FISH_PETS.indexOf(k) >= 0; }).slice(0, 3).join(',');
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 300000), tank, clear, clear && tank === 4 && !!r.all, washNum(r.len, 0, 7200), washNum(r.lost, 0, 9999),
    !!r.boss, washNum(r.eggs, 0, 3), washNum(r.fish, 0, 99), washNum(r.koi, 0, 99), washNum(r.money, 0, 10000000), pets, washNum(r.owned, 0, 6),
    washNum(r.run_len, 0, 36000), washNum(r.run_lost, 0, 99999), !!r.login
  ];
}

// 在編輯器選這個按「執行」：先把 Fishes 分頁建出來
function setupFishes() {
  var sheet = fishesSheet();
  Logger.log('Fishes 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 缸。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function fishLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };
  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'fishRows' + ':' + hour, gate = logGate('fish', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= FISH_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > FISH_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站養太多缸了' };
  gate.count();
  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = fishRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一缸，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = fishesSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'fishLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 貨運・航（huoyun.html）：每一趟的紀錄 ---
// 跟早餐店紀錄一樣：公開、appendRow 不排隊、不寄信不回資料；session 對就記 line_id。欄位收齊，之後排行榜、升級都從這裡算。
var SHIP_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'total', 'sales', 'grade', 'sank', 'hull',
  'picked', 'max_combo', 'combo_bonus', 'small', 'big', 'crate', 'gold', 'bottles', 'ito_wins', 'dogs', 'ducks', 'duck_hits',
  'trash', 'pet', 'bag', 'router', 'reefs', 'ships', 'gulls', 'gull_shoo', 'gull_steals',
  'raccoons', 'raccoon_shoo', 'raccoon_steals', 'stolen', 'lanes', 'events', 'shop', 'ms', 'len', 'login',
  'mode', 'zone', 'dist', 'whirls', 'gusts', 'whale_hits', 'buoys', 'rush'];

function shipsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Ships');
  if (!sheet) {
    sheet = ss.insertSheet('Ships');
    sheet.appendRow(_w1(SHIP_HEADERS, 'shipsSheet'));
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < SHIP_HEADERS.length) {
    sheet.getRange(1, 1, 1, SHIP_HEADERS.length).setValues(_wv([SHIP_HEADERS], 'shipsSheet'));
  }
  return sheet;
}

function shipRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var n = function (v) { return washNum(v, 0, 999); };
  var shop = {};
  if (r.shop && typeof r.shop === 'object') Object.keys(r.shop).slice(0, 20).forEach(function (k) { if (/^[a-z]{1,12}$/.test(k)) shop[k] = washNum(r.shop[k], 0, 10); });
  var events = String(r.events || '').split(',').filter(function (e) { return /^[a-z]{1,8}$/.test(e); }).slice(0, 6).join(',');
  return [
    now, at, lineId || '', device,
    washNum(r.total, 0, 1000000), washNum(r.sales, -100000, 1000000), washText(r.grade, 2), !!r.sank, washNum(r.hull, 0, 9),
    n(r.picked), n(r.max_combo), washNum(r.combo_bonus, 0, 100000), n(r.small), n(r.big), n(r.crate), n(r.gold),
    n(r.bottles), n(r.ito_wins), n(r.dogs), n(r.ducks), n(r.duck_hits),
    n(r.trash), n(r.pet), n(r.bag), n(r.router), n(r.reefs), n(r.ships), n(r.gulls), n(r.gull_shoo), n(r.gull_steals),
    n(r.raccoons), n(r.raccoon_shoo), n(r.raccoon_steals), washNum(r.stolen, 0, 100000), n(r.lanes), events, JSON.stringify(shop),
    washNum(r.ms, 0, 7200000), washNum(r.len, 0, 7200), !!r.login,
    r.mode === 'endless' ? 'endless' : 'normal', washNum(r.zone, 0, 999), washNum(r.dist, 0, 10000000),
    n(r.whirls), n(r.gusts), n(r.whale_hits), n(r.buoys), Math.round(washNum((r.rush || 1) * 100, 100, 250)) / 100
  ];
}

// 在編輯器選這個按「執行」：先把 Ships 分頁建出來
function setupShips() {
  var sheet = shipsSheet();
  Logger.log('Ships 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 趟。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function shipLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'shipRows' + ':' + hour, gate = logGate('ship', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= SHIP_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > SHIP_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站出航太多次了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = shipRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = shipsSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'shipLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}

// --- 房務・淨：每一間房的打掃紀錄 ---
// 跟洗頭紀錄一樣：打掃完網頁送上來，一列一間，存在 Cleans 分頁。不寄信、不回資料，只擋格式和數量。

var CLEAN_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'guest', 'total', 'grade',
  'sort', 'wipe', 'bed', 'find', 'run', 'sort_right', 'wrong', 'cleaned', 'wipe_ms',
  'corners', 'pillows', 'peeks', 'hidden', 'found', 'made', 'floor',
  'fee', 'lost_bonus', 'star', 'ms', 'login'];

function cleansSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Cleans');
  if (!sheet) {
    sheet = ss.insertSheet('Cleans');
    sheet.appendRow(_w1(CLEAN_HEADERS, 'cleansSheet'));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// 一間房變成一列；格式不對回 null（整間不收）
function cleanRow(r, now, lineId, device) {
  if (!r || typeof r !== 'object') return null;
  var at = new Date(r.at);
  if (isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) return null;
  var parts = r.parts || {}, pay = r.pay || {};
  // 分錯的：「名字:丟哪>要丟哪」，最多 12 件
  var wrong = Array.isArray(r.wrong) ? r.wrong.slice(0, 12).map(function (w) { return String(w).replace(/[\r\n\t,]/g, ' ').slice(0, 24); }).join(', ') : '';
  var found = Array.isArray(r.found) ? r.found.slice(0, 6).map(washKey).filter(String).join(', ') : '';
  return [
    now, at, lineId || '', device,
    washKey(r.guest), washNum(r.total, 0, 100), washText(r.grade, 2),
    washNum(parts.sort, 0, 25), washNum(parts.wipe, 0, 20), washNum(parts.bed, 0, 15), washNum(parts.find, 0, 15), washNum(parts.run, 0, 25),
    washNum(r.sort_right, 0, 12), washText(wrong, 300), washNum(r.cleaned, 0, 100), r.wipe_ms == null ? '' : washNum(r.wipe_ms, 0, 60000),
    washNum(r.corners, 0, 4), washNum(r.pillows, 0, 2), washNum(r.peeks, 0, 6), washNum(r.hidden, 0, 6), found, !!r.made, washNum(r.floor, 1, 27),
    washNum(pay.base, 0, 100000), washNum(pay.lost, 0, 100000), washNum(pay.star, 0, 100000),
    washNum(r.ms, 0, 3600000), !!r.login
  ];
}

// 在編輯器選這個按「執行」：先把 Cleans 分頁建出來
function setupCleans() {
  var sheet = cleansSheet();
  Logger.log('Cleans 分頁好了，目前有 ' + (sheet.getLastRow() - 1) + ' 間房。網頁要能存，還要「部署 → 管理部署作業 → 編輯 → 版本選新版本 → 部署」。');
}

function cleanLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'cleanRows' + ':' + hour, gate = logGate('clean', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= CLEAN_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > CLEAN_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站打掃太多間了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), rows = [], skipped = 0;
  recs.forEach(function (r) {
    var row = cleanRow(r, now, lineId, device);
    if (!row) { skipped++; return; }
    if (gate.seen(row[1].getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    rows.push(row);
  });
  if (rows.length) {
    var sheet = cleansSheet();
    rows.forEach(function (row) { sheet.appendRow(_w1(row, 'cleanLog')); });
    cache.put(allKey, String(allCount + rows.length), 3600);
  }
  gate.save();
  return { result: 'success', saved: rows.length, skipped: skipped };
}


// --- 功德・添：每一筆捐獻、點燈的紀錄 ---
// 網頁捐了就送上來，一列一筆，存在 Gongde 分頁（之後功德榜用）。有登入 LINE 的記 line_id（不回給任何人）。
// 跟洗頭紀錄一樣：不寄信、不回資料，只擋格式和數量；錢是手機算的（朋友間玩，不防）。

var GONGDE_HEADERS = ['timestamp', 'at', 'line_id', 'device', 'kind', 'amount', 'oil', 'total', 'tier', 'wish', 'lamp'];

function gongdeSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Gongde');
  if (!sheet) {
    sheet = ss.insertSheet('Gongde');
    sheet.appendRow(_w1(GONGDE_HEADERS, 'gongdeSheet'));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function gongdeLog(input) {
  var device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  if (device.length < 8) return { result: 'error', error: '沒有裝置代號' };
  var recs = Array.isArray(input.recs) ? input.recs.slice(0, 20) : [];
  if (!recs.length) return { result: 'success', saved: 0 };

  var cache = CacheService.getScriptCache();
  var hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var allKey = 'gongdeRows' + ':' + hour, gate = logGate('gongde', device, hour);
  var devCount = gate.n, allCount = Number(cache.get(allKey) || 0);
  if (devCount >= GONGDE_LOGS_PER_HOUR) return { result: 'error', error: '這小時送太多次了' };
  if (allCount + recs.length > GONGDE_ROWS_PER_HOUR) return { result: 'error', error: '這小時全站捐太多了' };
  gate.count();

  var lineId = input.session ? sessionUser(input.session) : null;
  var now = new Date(), saved = 0, skipped = 0, sheet = null;
  recs.forEach(function (r) {
    var at = new Date(r && r.at);
    var kind = r && (r.kind === 'donate' || r.kind === 'lamp') ? r.kind : null;
    var amount = cleanMoney(r && r.amount, 1, WALLET_MAX);
    if (!kind || amount === null || isNaN(at.getTime()) || at.getTime() > now.getTime() + 86400000 || at.getTime() < now.getTime() - 90 * 86400000) { skipped++; return; }
    if (gate.seen(at.getTime())) { skipped++; return; }   // 同一支手機重送的同一輪，不要存兩次
    sheet = sheet || gongdeSheet();
    sheet.appendRow(_w1([now, at, lineId || '', device, kind, amount, washNum(r.oil, 0, WALLET_MAX), washNum(r.total, 0, WALLET_MAX),
      washText(r.tier, 6), washText(r.wish, 30), kind === 'lamp' ? washKey(r.lamp || 'guangming') : ''], 'gongdeLog'));
    saved++;
  });
  if (saved) cache.put(allKey, String(allCount + saved), 3600);
  gate.save();
  return { result: 'success', saved: saved, skipped: skipped };
}


// ===== 排程（2026-11-18，使用者定的時間；都是台灣時間）=====
// 在 Apps Script 編輯器選 setupTriggers 按「執行」一次就設好（第一次會跳授權：要多「管理觸發器」和「存檔到雲端硬碟」）。
// 看下次什麼時候跑：執行 cronStatus()，結果在「執行紀錄」。
//   cronBoard   每 5 分鐘：先算好排行榜存快取；順便檢查下面三個每日排程還在不在（不在就補排）
//   cronNews    每天 20:58：先把 21:00 要出的晚報寫好（21:00 以前公開的 API 只給今天的，所以不會提早曝光）
//   cronSport   每天 00:00：去 TPVL 官網抓比分，比完的派彩（有人打開運動頁時也照樣會抓、會派）
//   cronBackup  每天 03:00：整份試算表匯出成 .xlsx 存到雲端硬碟「丼步喱備份」資料夾，只留最近 90 份（舊的丟垃圾桶，30 天內還救得回來）
// 每日排程用「指定時間跑一次」的觸發器，跑的時候先排好明天的（Google 每日觸發器只能準到前後 15 分鐘）。
// Google 不保證準到秒，通常晚幾十秒到幾分鐘。
var CRON_DAILY = { cronNews: [20, 58], cronSport: [0, 0], cronBackup: [3, 0], cronMonthly: [4, 0, 1] };   // [時, 分, 每月幾號（沒寫就是每天）]
var BACKUP_FOLDER = '丼步喱備份', BACKUP_PREFIX = '丼步喱備份-', BACKUP_KEEP = 90;

function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === 'cronBoard' || CRON_DAILY[fn]) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('cronBoard').timeBased().everyMinutes(5).create();
  Object.keys(CRON_DAILY).forEach(function (fn) { cronSchedule(fn); });
  backupFolder();   // 先建好資料夾，順便讓授權一次問完
  cronStatus();
}
function cronStatus() {
  var props = PropertiesService.getScriptProperties(), lines = [];
  ScriptApp.getProjectTriggers().forEach(function (t) { lines.push('觸發器：' + t.getHandlerFunction()); });
  Object.keys(CRON_DAILY).forEach(function (fn) {
    var next = Number(props.getProperty('cron:' + fn) || 0), last = props.getProperty('cronLast:' + fn) || '還沒跑過';
    lines.push(fn + ' 下次 ' + (next ? Utilities.formatDate(new Date(next), 'Asia/Taipei', 'yyyy-MM-dd HH:mm') : '沒排') + '｜上次 ' + last);
  });
  Logger.log(lines.join('\n'));
}
// 下一個台灣時間 h:m（已經過了或一分鐘內就排明天）；有 dom 就是每月 dom 號
function cronNextAt(h, m, nowMs, dom) {
  var tpe = new Date(nowMs + 8 * 3600000);
  if (dom) {
    var y = tpe.getUTCFullYear(), mo = tpe.getUTCMonth(), t2 = Date.UTC(y, mo, dom, h, m) - 8 * 3600000;
    while (t2 <= nowMs + 60000) { mo++; t2 = Date.UTC(y, mo, dom, h, m) - 8 * 3600000; }
    return t2;
  }
  var t = Date.UTC(tpe.getUTCFullYear(), tpe.getUTCMonth(), tpe.getUTCDate(), h, m) - 8 * 3600000;
  while (t <= nowMs + 60000) t += 86400000;
  return t;
}
// 把 fn 的觸發器換成下一次的時間，記在指令碼屬性 cron:fn
function cronSchedule(fn) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === fn) ScriptApp.deleteTrigger(t); });
  var at = cronNextAt(CRON_DAILY[fn][0], CRON_DAILY[fn][1], Date.now(), CRON_DAILY[fn][2]);
  ScriptApp.newTrigger(fn).timeBased().at(new Date(at)).create();
  PropertiesService.getScriptProperties().setProperty('cron:' + fn, String(at));
}
// 每日排程跑的時候：先排明天（後面出錯也不會斷），跑完記一下
function cronRun(fn, work) {
  try { cronSchedule(fn); } catch (e) { console.warn(fn + ' 排明天失敗：' + e); }
  var msg = 'OK';
  costStart();
  try { var r = work(); if (r && r.result === 'error') msg = r.error; else if (r && r.msg) msg = r.msg; }
  catch (e) { msg = '失敗：' + (e && e.message || e); console.warn(fn + ' ' + msg); }
  costEnd('cron:' + fn);
  PropertiesService.getScriptProperties().setProperty('cronLast:' + fn, Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm') + ' ' + String(msg).slice(0, 120));
}

function cronBoard() {
  try { flushTraffic(); } catch (e) { console.warn('流量統計寫不進去：' + e); }
  try { flushCost(); } catch (e) { console.warn('讀取量統計寫不進去：' + e); }
  if (!movedAt()) {   // 搬到新後端以後不用算
    costStart();
    boardCachePut(buildBoard());
    costEnd('cron:cronBoard');
  }
  // 看門狗：每日排程該跑卻超過 15 分鐘沒跑（觸發器不見了），補排
  var props = PropertiesService.getScriptProperties(), now = Date.now();
  Object.keys(CRON_DAILY).forEach(function (fn) {
    var next = Number(props.getProperty('cron:' + fn) || 0);
    if (next && now > next + 15 * 60000) { try { cronSchedule(fn); } catch (e) { console.warn('補排 ' + fn + ' 失敗：' + e); } }
  });
}
function cronNews() {
  if (movedAt()) return cronRun('cronNews', function () { return { msg: '搬到新後端了，不用跑' }; });
  cronRun('cronNews', function () {
    var now = stockNow().getTime(), day = stockNewsDay(now + 30 * 60000);   // 20:58 跑：算的是 21:00 以後那份（明天的）
    return withLock(function () { stockSync(now); var have = stockReadNews(); stockMakeNews(day, have); return { msg: '第 ' + stockDayStr(day) + ' 的晚報好了' }; });
  });
}
function cronSport() {
  if (movedAt()) return cronRun('cronSport', function () { return { msg: '搬到新後端了，不用跑' }; });
  cronRun('cronSport', function () { sportSync(Date.now(), true, false); return { msg: PropertiesService.getScriptProperties().getProperty('sportError') || 'OK' }; });
}
// 搬到新後端以後（admin 後台按過「搬家・暫停」，指令碼屬性有 D1_LIVE）就改成備份新後端的資料
function cronBackup() { cronRun('cronBackup', movedAt() ? backupD1 : backupSheet); }
// 每月 1 號 04:00：運動舊注單搬家、舊通行證清掉。打工紀錄不封存（使用者 2026-11-18：資料量還不大，要的話在編輯器手動跑 archiveLogs）
function cronMonthly() {
  if (movedAt()) return cronRun('cronMonthly', function () { return { msg: '搬到新後端了，不用跑' }; });
  cronRun('cronMonthly', function () { var a = archiveBets(), b = pruneSessions(); return { msg: '運動注單搬走 ' + a + ' 張、通行證清掉 ' + b + ' 張' }; });
}

// 開獎（或退錢）超過 BETS_KEEP_DAYS 天的注單，搬到「丼步喱注單封存」這份試算表（只有一份，id 記在指令碼屬性 BETS_ARCHIVE_ID，被刪了會重建）。
// 還沒開獎的一張都不動。運動頁只顯示最近 7 天開獎的，玩家看不出差別；Bets 不會一直變長，快取才放得下
var BETS_KEEP_DAYS = 60, SESSIONS_KEEP_DAYS = 90;
function isDate(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }
function betsArchiveSheet() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('BETS_ARCHIVE_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create('丼步喱注單封存'); props.setProperty('BETS_ARCHIVE_ID', ss.getId()); }
  var sheet = ss.getSheetByName('Bets') || ss.insertSheet('Bets');
  if (sheet.getLastRow() < 1) sheet.appendRow(_w1(SPORT_BET_HEADERS, 'betsArchiveSheet'));
  return sheet;
}
// 把 rows 裡要刪的列（第幾列，從 1 算）一段一段從下往上刪：新加在最下面的列不會被刪到
function deleteRowList(sheet, list) {
  list = list.slice().sort(function (a, b) { return b - a; });
  for (var i = 0; i < list.length;) {
    var end = list[i], start = end;
    while (i + 1 < list.length && list[i + 1] === start - 1) { i++; start--; }
    sheet.deleteRows(start, _wn(end - start + 1, 'deleteRowList'));
    i++;
  }
}
function archiveBets(days) {
  days = typeof days === 'number' && days > 0 ? days : BETS_KEEP_DAYS;
  var cutoff = Date.now() - days * 864e5;
  var r = withLock(function () {
    var sheet = sportBetsSheet(), rows = sheet.getDataRange().getValues()._rc('archiveBets'), move = [], rowNos = [];
    for (var i = 1; i < rows.length; i++) {
      var st = String(rows[i][7] || 'open'), settled = isDate(rows[i][9]) ? rows[i][9].getTime() : 0;
      if (st !== 'open' && settled && settled < cutoff) { move.push(rows[i]); rowNos.push(i + 1); }
    }
    if (!move.length) return 0;
    var arc = betsArchiveSheet(), at = arc.getLastRow() + 1;
    arc.getRange(at, 1, move.length, SPORT_BET_HEADERS.length).setNumberFormat('@');   // 「3:1」不要被當成時間
    arc.getRange(at, 1, move.length, SPORT_BET_HEADERS.length).setValues(_wv(move.map(function (x) { return x.slice(0, SPORT_BET_HEADERS.length).map(function (v) { return isDate(v) ? Utilities.formatDate(v, 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss') : v; }); }), 'archiveBets'));
    deleteRowList(sheet, rowNos);
    sportBump();
    return move.length;
  });
  if (r && r.result === 'error') throw new Error(r.error);
  return r;
}
// 超過 SESSIONS_KEEP_DAYS 天沒用的通行證刪掉（那支手機下次要重新登入；錢都在後端，不會不見）
function pruneSessions(days) {
  days = typeof days === 'number' && days > 0 ? days : SESSIONS_KEEP_DAYS;
  var cutoff = Date.now() - days * 864e5, sheet = sessionsSheet(), n = sheet.getLastRow() - 1;
  if (n < 1) return 0;
  var rows = sheet.getRange(2, 1, n, 4).getValues()._rc('pruneSessions'), del = [];
  rows.forEach(function (r, i) {
    var used = isDate(r[3]) ? r[3].getTime() : isDate(r[0]) ? r[0].getTime() : 0;
    if (used && used < cutoff) del.push(i + 2);
  });
  if (del.length) deleteRowList(sheet, del);
  return del.length;
}

function backupFolder() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { } }
  var it = DriveApp.getFoldersByName(BACKUP_FOLDER), folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}
// 整份試算表匯出成 .xlsx（只有資料，不會連程式、指令碼屬性一起複製），存進備份資料夾；超過 BACKUP_KEEP 份的舊檔丟垃圾桶
// 備份裡有電話、Email、大家的錢：資料夾不要分享給別人
function backupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), folder = backupFolder();
  var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('匯出失敗 HTTP ' + res.getResponseCode());
  var name = BACKUP_PREFIX + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd-HHmm') + '.xlsx';
  folder.createFile(res.getBlob().setName(name));
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf(BACKUP_PREFIX) === 0) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
  return { msg: name + '（' + Math.round(res.getBlob().getBytes().length / 1024) + ' KB，資料夾裡 ' + Math.min(files.length, BACKUP_KEEP) + ' 份）' };
}


// ===== 備份新後端（2026-12-14）=====
// 跟 Worker 一頁一頁拿（要指令碼屬性 WORKER_KEY），存兩份到同一個備份資料夾：
//   1. 「丼步喱新後端備份-日期.zip」：完整的資料，救資料用這份，留最近 90 份
//   2. 試算表「丼步喱資料（每天更新，只能看）」：給主人看的，每次整份重寫，改了也不會影響網站
// 在編輯器選 backupD1 按「執行」可以馬上備份一次。裡面有電話、Email：不要分享給別人
var WORKER_URL = 'https://dongbuli-api.tingyu-wu-global.workers.dev/d1', D1_BACKUP_PREFIX = '丼步喱新後端備份-', D1_MIRROR = '丼步喱資料（每天更新，只能看）';
function workerExportPage(table, after, full) {   // full：連通行證、錢包流水號一起拿，只有退回舊後端（Rollback.gs）用
  var key = PropertiesService.getScriptProperties().getProperty('WORKER_KEY');
  if (!key) throw new Error('指令碼屬性沒有 WORKER_KEY');
  var res = UrlFetchApp.fetch(WORKER_URL, { method: 'post', contentType: 'text/plain', payload: JSON.stringify({ type: 'workerExport', key: key, table: table || undefined, after: after, full: full }), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('跟 Worker 拿資料失敗 HTTP ' + res.getResponseCode());
  var r = JSON.parse(res.getContentText());
  if (r.result !== 'success') throw new Error(r.result === 'unauthorized' ? '密鑰跟 Worker 的不一樣' : r.error);
  return r;
}
function backupD1() {
  var first = workerExportPage(), all = { at: first.at, live: first.live, tables: {} }, total = 0;
  first.tables.forEach(function (name) {
    var t = all.tables[name] = { cols: [], rows: [] }, after = 0;
    do {
      var r = workerExportPage(name, after);
      if (r.cols.length) t.cols = r.cols;
      t.rows = t.rows.concat(r.rows);
      after = r.next;
    } while (after);
    total += t.rows.length;
  });
  var folder = backupFolder(), name = D1_BACKUP_PREFIX + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd-HHmm');
  var zip = Utilities.zip([Utilities.newBlob(JSON.stringify(all), 'application/json', name + '.json')], name + '.zip');
  folder.createFile(zip);   // 先存完整的，下面試算表寫失敗也還有這份
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf(D1_BACKUP_PREFIX) === 0) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
  d1Mirror(all, folder);
  return { msg: name + '.zip（' + total + ' 列，' + Math.round(zip.getBytes().length / 1024) + ' KB' + (all.live ? '' : '，測試資料庫') + '）' };
}
function d1Mirror(all, folder) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('D1_MIRROR_ID'), ss = null;
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) ss = SpreadsheetApp.openById(id); } catch (e) { } }
  if (!ss) {
    ss = SpreadsheetApp.create(D1_MIRROR);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    props.setProperty('D1_MIRROR_ID', ss.getId());
  }
  Object.keys(all.tables).forEach(function (name) {
    var t = all.tables[name], sheet = ss.getSheetByName(name) || ss.insertSheet(name), w = t.cols.length;
    sheet.clearContents();
    if (!w) return;
    var isTime = t.cols.map(function (c) { return /(^|_)at$|^last_used$/.test(c); });
    var out = [t.cols].concat(t.rows.map(function (r) { return r.map(function (v, i) { return d1Cell(v, isTime[i]); }); }));
    if (sheet.getMaxRows() < out.length) sheet.insertRowsAfter(sheet.getMaxRows(), out.length - sheet.getMaxRows());
    if (sheet.getMaxColumns() < w) sheet.insertColumnsAfter(sheet.getMaxColumns(), w - sheet.getMaxColumns());
    sheet.getRange(1, 1, out.length, w).setValues(out);
    sheet.setFrozenRows(1);
  });
  // 新開的試算表自己帶的空白分頁
  ss.getSheets().forEach(function (s) { if (!all.tables[s.getName()] && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });
}
// 一格：時間換成台灣時間；文字前面加「'」當純文字（電話開頭的 0 不會不見，別人取名「=…」也不會變成公式）；太長的截斷（一格最多五萬字）
function d1Cell(v, isTime) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return isTime && v > 1e12 ? "'" + Utilities.formatDate(new Date(v), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss') : v;
  v = String(v);
  return !v ? '' : "'" + (v.length > 45000 ? v.slice(0, 45000) + '…（太長，完整的在 zip 裡）' : v);
}


// ===== 真人工資對帳表（2026-11-18）=====
// 在編輯器選 econReport 按「執行」：讀七個打工的紀錄分頁，算真人「一分鐘賺多少」，寫進「對帳」分頁（每次整頁重寫）。
// 用中位數（不被一兩個特別快、特別慢的人拉偏）；一輪不到 10 秒的（沒玩完、亂按）不算。之後調工資照這張，不再只看機器人模擬。
// econReport(30) 只算最近 30 天。只讀紀錄，不改任何東西，不用部署。
var ECON_SOURCES = [
  // 坐洗、房務的 total 是爽度（0～100）不是錢：照工資那幾欄加起來（2026-11-21 以前算錯，真人工資表上只有一百多）
  { sheet: 'Washes', name: '坐洗・泡', dur: 'ms', fallback: 0, money: ['wage', 'tip', 'order_tip'] },
  { sheet: 'Cleans', name: '房務・淨', dur: 'ms', fallback: 0, money: ['fee', 'lost_bonus', 'star'] },
  { sheet: 'Farms', name: '菜園・拔', dur: 'len', fallback: 60 },
  { sheet: 'Wifis', name: '蹭・網', dur: 'ms', fallback: 0, mode: true },
  { sheet: 'Zaocans', name: '早餐・煎', dur: 'len', fallback: 75 },
  { sheet: 'Ships', name: '貨運・航', dur: 'len', fallback: 60, mode: true },
  { sheet: 'Desserts', name: '甜點・轉', dur: 'len', fallback: 75 },
  { sheet: 'Stacks', name: '疊・巢', dur: 'len', fallback: 60 },
  { sheet: 'Mines', name: '礦坑・挖', dur: 'len', fallback: 60 },
  { sheet: 'Fishes', name: '魚缸・養', dur: 'len', fallback: 300 }
];
function econMedian(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); var m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function econPct(a, p) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; }
function econReport(days) {
  var r = econCompute(days), ss = SpreadsheetApp.getActiveSpreadsheet(), out = r.out, since = r.since;
  var sheet = ss.getSheetByName('對帳') || ss.insertSheet('對帳');
  sheet.clearContents();
  var head = ECON_HEAD;
  sheet.getRange(1, 1, 1, head.length).setValues(_wv([head], 'econReport'));
  if (out.length) sheet.getRange(2, 1, out.length, head.length).setValues(_wv(out, 'econReport'));
  sheet.getRange(out.length + 3, 1, 1, 1).setValue(_w1('算的時間：' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm') + (since ? '（最近 ' + days + ' 天）' : '（全部）') + '。輪數少於 20 的那列參考就好。', 'econReport'));
  sheet.setFrozenRows(1);
  Logger.log(r.log.join('\n') || '沒有紀錄');
  return out;
}
var ECON_HEAD = ['打工', '模式', '升級程度', '輪數', '幾個人', '每分鐘（中位數）', '每輪（中位數）', '每輪（前 10% 的門檻）', '一輪幾秒（中位數）', '期間'];
// 只算、不寫（admin 後台的「真人工資」也用這個）
function econCompute(days) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), since = typeof days === 'number' && days > 0 ? Date.now() - days * 864e5 : 0, out = [], log = [];
  ECON_SOURCES.forEach(function (src) {
    var sheet = ss.getSheetByName(src.sheet);
    if (!sheet || sheet.getLastRow() < 2) return;
    var rows = sheet.getDataRange().getValues()._rc('econCompute'), head = rows[0].map(String), col = function (n) { return head.indexOf(n); };
    var cTotal = col('total'), cDur = col(src.dur), cMs = col('ms'), cShop = col('shop'), cMode = col('mode'), cLine = col('line_id'), cDev = col('device'), cAt = col('at');
    var groups = {};
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], total = Number(r[cTotal]);
      if (src.money) { var cols = src.money.map(col).filter(function (c) { return c >= 0; }); if (cols.length) total = cols.reduce(function (t, c) { return t + (Number(r[c]) || 0); }, 0); }
      if (!isFinite(total)) continue;
      var at = r[cAt] instanceof Date ? r[cAt].getTime() : 0;
      if (since && at && at < since) continue;
      var sec = src.dur === 'len' ? Number(r[cDur]) || 0 : (Number(r[cDur]) || 0) / 1000;
      if (!sec && cMs >= 0 && src.dur === 'len') sec = (Number(r[cMs]) || 0) / 1000;
      if (!sec) sec = src.fallback;
      if (sec < 10) continue;
      var lv = 0;
      if (cShop >= 0) { try { var sh = JSON.parse(r[cShop] || '{}') || {}; Object.keys(sh).forEach(function (k) { lv += Number(sh[k]) || 0; }); } catch (e) { } }
      var mode = src.mode && cMode >= 0 && String(r[cMode]) === 'endless' ? '無盡' : '一般';
      var tier = cShop < 0 ? '（沒記）' : lv === 0 ? '沒升級' : lv <= 3 ? '升 1～3 級' : lv <= 7 ? '升 4～7 級' : '升 8 級以上';
      var key = mode + '|' + tier, g = groups[key] || (groups[key] = { mode: mode, tier: tier, lv: lv, perMin: [], perRound: [], secs: [], who: {}, first: at, last: at });
      g.perMin.push(total / sec * 60); g.perRound.push(total); g.secs.push(sec);
      g.who[String(cLine >= 0 && r[cLine] || (cDev >= 0 ? r[cDev] : '') || '?')] = 1;
      if (at) { g.first = g.first ? Math.min(g.first, at) : at; g.last = Math.max(g.last || 0, at); }
    }
    var order = ['沒升級', '升 1～3 級', '升 4～7 級', '升 8 級以上', '（沒記）'];
    Object.keys(groups).map(function (k) { return groups[k]; })
      .sort(function (a, b) { return a.mode === b.mode ? order.indexOf(a.tier) - order.indexOf(b.tier) : a.mode === '一般' ? -1 : 1; })
      .forEach(function (g) {
        var day = function (t) { return t ? Utilities.formatDate(new Date(t), 'Asia/Taipei', 'yyyy-MM-dd') : ''; };
        out.push([src.name, src.mode ? g.mode : '', g.tier, g.perRound.length, Object.keys(g.who).length,
          Math.round(econMedian(g.perMin)), Math.round(econMedian(g.perRound)), Math.round(econPct(g.perRound, 0.9)), Math.round(econMedian(g.secs)), day(g.first) + '～' + day(g.last)]);
        log.push(src.name + (src.mode ? ' ' + g.mode : '') + ' ' + g.tier + '：' + g.perRound.length + ' 輪，每分鐘中位數 $' + Math.round(econMedian(g.perMin)));
      });
  });
  return { out: out, log: log, since: since };
}


// --- 許願池（2026-11-19）---
// 旅人用 LINE 登入許願（網站想多什麼、哪裡壞了），每天第一個願望 +$1,000 直接加進帳號（earned.wish）。
// 願望牆公開（暱稱、頭像、內容、主人的回覆、幾個人也想要），不回 line_id；主人在後台改狀態、回一句話、藏起來。
// 不寄信（公開的動作不寄信給別人，也不寄給主人：願望在後台看）。
// Wishes：A timestamp、B id、C line_id、D kind、E text、F status、G reply、H voters（JSON，line_id 陣列）、I hidden、J replied_at
var WISH_REWARD_MIN = 3000, WISH_REWARD_MAX = 6666;   // 每天第一個願望的獎金，隨機（遊戲幣；2026-11-19 使用者定的：$1,000 → $3,000 → 隨機 3,000～6,666，網頁上不寫金額）
var WISH_PER_DAY = 3;            // 一個人一天最多許幾個（只有第一個有獎金）
var WISH_MIN = 4, WISH_MAX = 200;
var WISH_PER_HOUR = 60;          // 全站每小時最多幾個願望
var WISH_VOTES_PER_HOUR = 60;    // 一個人每小時最多按幾次「我也想要」
var WISH_LIST_MAX = 80;          // 願望牆最多回幾個
var WISH_KINDS = ['game', 'idea', 'bug', 'other'];             // 新遊戲、點子、抓蟲、其他
var WISH_STATUS = ['new', 'seen', 'doing', 'done', 'no'];      // 剛投、收到了、在做了、實現了、不行
var WISH_HEADERS = ['timestamp', 'id', 'line_id', 'kind', 'text', 'status', 'reply', 'voters', 'hidden', 'replied_at'];

function wishesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Wishes');
  if (!sheet) { sheet = ss.insertSheet('Wishes'); sheet.appendRow(_w1(WISH_HEADERS, 'wishesSheet')); }
  return sheet;
}

function readWishes() {
  var rows = wishesSheet().getDataRange().getValues()._rc('readWishes'), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[1]) continue;
    var voters = [];
    try { voters = JSON.parse(r[7] || '[]') || []; } catch (e) { }
    var t = r[0], rt = r[9];
    out.push({
      row: i + 1, id: String(r[1]), lineId: String(r[2] || ''),
      kind: WISH_KINDS.indexOf(r[3]) >= 0 ? r[3] : 'other',
      text: String(r[4] || '').replace(/^'/, ''), status: WISH_STATUS.indexOf(r[5]) >= 0 ? r[5] : 'new',
      reply: String(r[6] || '').replace(/^'/, ''), voters: Array.isArray(voters) ? voters : [],
      hidden: r[8] === true || r[8] === 'TRUE' || r[8] === 'true',
      at: t instanceof Date ? t.toISOString() : String(t || ''),
      repliedAt: rt instanceof Date ? rt.toISOString() : String(rt || '')
    });
  }
  return out;
}

// line_id → 顯示的名字、頭像（暱稱、指定頭像優先，跟排行榜一樣）
function wishPeople() {
  var rows = playersSheet().getDataRange().getValues()._rc('wishPeople'), map = {};
  for (var i = 1; i < rows.length; i++) {
    var nick = String(rows[i][12] || '').replace(/^'/, '').trim().slice(0, 12), av = String(rows[i][13] || '');
    map[String(rows[i][1])] = { name: nick || String(rows[i][2] || '') || '旅人', picture: String(rows[i][3] || ''), avatar: AVATAR_KEYS.indexOf(av) >= 0 ? av : '' };
  }
  return map;
}

function wishDay(iso) { return Utilities.formatDate(iso ? new Date(iso) : new Date(), 'Asia/Taipei', 'yyyy-MM-dd'); }

function wishView(w, people, me) {
  var who = people[w.lineId] || { name: '旅人', picture: '', avatar: '' };
  return {
    id: w.id, at: w.at, kind: w.kind, text: w.text, status: w.status, reply: w.reply, repliedAt: w.repliedAt,
    votes: w.voters.length, name: who.name, picture: who.picture, avatar: who.avatar,
    mine: !!me && w.lineId === me, voted: !!me && w.voters.indexOf(me) >= 0
  };
}

// 我今天許了幾個、拿過獎金沒
function wishMe(all, me) {
  if (!me) return null;
  var today = wishDay(), n = all.filter(function (w) { return w.lineId === me && wishDay(w.at) === today; }).length;
  return { today: n, left: Math.max(0, WISH_PER_DAY - n), rewarded: n > 0, perDay: WISH_PER_DAY };
}

// 公開：願望牆。{ type: 'wishList', session? }
function wishList(input) {
  var me = input.session ? sessionUser(input.session) : null;
  var all = readWishes(), people = wishPeople();
  var shown = all.filter(function (w) { return !w.hidden; });
  var list = shown.slice(-WISH_LIST_MAX).reverse().map(function (w) { return wishView(w, people, me); });
  return {
    result: 'success', wishes: list, total: shown.length, done: shown.filter(function (w) { return w.status === 'done'; }).length,
    me: wishMe(all, me), rules: { perDay: WISH_PER_DAY, min: WISH_MIN, max: WISH_MAX, kinds: WISH_KINDS }
  };
}

function cleanWishText(v) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

// 要登入（排隊）：{ type: 'wishAdd', session, kind, text }
function wishAdd(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var p = findPlayer(lineId);
  if (!p) return { result: 'unauthorized' };
  var text = cleanWishText(input.text), kind = WISH_KINDS.indexOf(input.kind) >= 0 ? input.kind : 'other';
  if (text.length < WISH_MIN) return { result: 'error', error: '願望太短了，多說一點（至少 ' + WISH_MIN + ' 個字）' };
  if (text.length > WISH_MAX) return { result: 'error', error: '願望太長了，' + WISH_MAX + ' 個字以內' };
  var cache = CacheService.getScriptCache(), hourKey = 'wishes:' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var hour = Number(cache.get(hourKey) || 0);
  if (hour >= WISH_PER_HOUR) return { result: 'error', error: '池子這小時收太多願望了，晚點再來' };
  var all = readWishes(), today = wishDay();
  var mineToday = all.filter(function (w) { return w.lineId === lineId && wishDay(w.at) === today; });
  if (mineToday.length >= WISH_PER_DAY) return { result: 'error', error: '今天許了 ' + WISH_PER_DAY + ' 個了，神明也要休息，明天再來' };
  if (all.some(function (w) { return w.lineId === lineId && w.text === text; })) return { result: 'error', error: '這個願望你許過了，池子記得' };
  cache.put(hourKey, String(hour + 1), 3600);

  var id = 'w' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), now = new Date();
  wishesSheet().appendRow(_w1([now, id, lineId, kind, asText(text), 'new', '', '[]', false, ''], 'wishAdd'));
  var reward = mineToday.length === 0 ? WISH_REWARD_MIN + Math.floor(Math.random() * (WISH_REWARD_MAX - WISH_REWARD_MIN + 1)) : 0, out = { result: 'success', id: id, reward: reward };
  if (reward) {
    p.money = Math.min(WALLET_MAX, p.money + reward);
    p.earned = addEarned(p.earned, { wish: { times: 1, total: reward, best: reward } });
    writeWallet(p);
  }
  out.wallet = walletView(p);
  out.me = { today: mineToday.length + 1, left: Math.max(0, WISH_PER_DAY - mineToday.length - 1), rewarded: true, perDay: WISH_PER_DAY };
  return out;
}

// 要登入（排隊）：{ type: 'wishVote', session, id }：「我也想要」，再按一次收回；自己的不能按
function wishVote(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var cache = CacheService.getScriptCache(), key = 'wishVotes:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= WISH_VOTES_PER_HOUR) return { result: 'error', error: '按太多次了，晚點再來' };
  var w = readWishes().filter(function (x) { return x.id === String(input.id || '') && !x.hidden; })[0];
  if (!w) return { result: 'error', error: '找不到這個願望' };
  if (w.lineId === lineId) return { result: 'error', error: '自己的願望不用自己附議' };
  cache.put(key, String(n + 1), 3600);
  var i = w.voters.indexOf(lineId);
  if (i >= 0) w.voters.splice(i, 1); else w.voters.push(lineId);
  wishesSheet().getRange(w.row, 8).setValue(_w1(JSON.stringify(w.voters.slice(-2000)), 'wishVote'));
  return { result: 'success', id: w.id, votes: w.voters.length, voted: i < 0 };
}

// 後台：全部的願望（含藏起來的），新的在前面
function adminWishes() {
  var people = wishPeople();
  return { result: 'success', wishes: readWishes().reverse().map(function (w) { var v = wishView(w, people, null); v.hidden = w.hidden; return v; }) };
}

// admin 後台：{ type: 'gaWishSet', token, id, status?, reply?, hidden? }（2026-11-21 以前是預約後台的 adminWishSet；通行證是 admin 後台的）
function adminWishSet(input) {
  var w = readWishes().filter(function (x) { return x.id === String(input.id || ''); })[0];
  if (!w) return { result: 'error', error: '找不到這個願望' };
  var sheet = wishesSheet();
  if (input.status !== undefined) {
    if (WISH_STATUS.indexOf(input.status) < 0) return { result: 'error', error: '狀態不對' };
    sheet.getRange(w.row, 6).setValue(_w1(input.status, 'adminWishSet'));
  }
  if (input.reply !== undefined) {
    var reply = cleanWishText(input.reply).slice(0, WISH_MAX);
    sheet.getRange(w.row, 7).setValue(_w1(reply ? asText(reply) : '', 'adminWishSet'));
    sheet.getRange(w.row, 10).setValue(_w1(reply ? new Date() : '', 'adminWishSet'));
  }
  if (input.hidden !== undefined) sheet.getRange(w.row, 9).setValue(_w1(!!input.hidden, 'adminWishSet'));
  return adminWishes();
}


// ===== 紀念幣・炒（coin.html，2026-11-26）=====
// 五檔「二十七樓紀念幣」，價格是真實的歷史走勢（Binance K 線，每檔挑一段 3 年、縮放過、沒有日期），照真實時間播：**每分鐘跳一次**（2026-11-27 從 15 分鐘改的）、24 小時不收盤。
// 兩份檔：每分鐘 <key>/m<k>.json（每 2880 根＝2 天一個檔，下單、收回、行情用）和每 15 分鐘 <key>/<k>.json（每 2976 根一個檔，檢查爆倉時整段 15 分鐘用它，少抓很多檔）。
// 兩份同一個縮放、時間對齊：第 j 根 15 分鐘＝第 15j～15j＋14 根 1 分鐘（最高最低、最後收盤都一樣）。
// 資料在 repo 的 assets/coin2/（GitHub Actions coin-data 產的，見 tools/coin/），後端從 GitHub Pages 抓（COIN_DATA_URL），存快取 6 小時。
// 檔案格式：每檔每 2976 根一個檔 <key>/<k>.json：{ c: 收盤（第一個是整數價，後面是差）, h: 最高−收盤, l: 收盤−最低 }，價格＝整數 ÷ 10^digits。
// 時間 t 的格子 g＝floor((t−launch)/15 分)，看得到的是第 pre＋g−1 根（剛收完那根）。
// 玩法：現貨（用錢買、0.5% 手續費）、合約（看漲／看跌、2～100 倍、開倉收倉位 0.1%，價格反方向走 1/倍數 就爆倉，用 15 分鐘內最高最低算，插針也會爆）。
// 持有、倉位、損益存 Players 的 O 欄 coin（JSON）。手續費、損益都不算 spent、不算 earned（跟股市一樣）。
var COIN_DATA_URL = 'https://tingyu333.github.io/dongbuli4fun/assets/coin2/';   // 2026-12-26 從 assets/coin/ 換過來：雞塊幣 18:30 以後換成更細的價格
var COIN_META = { launch: 1795708800000, q: 900000, chunk: 2976, q1: 60000, chunk1: 2880 };   // 跟 assets/coin2/meta.json 一樣（2026-11-27 00:00 台灣開市）
// pre／n 是 15 分鐘的根數，pre1／n1 是 1 分鐘的（pre1 ＝ pre × 15）
var COINS = [
  { key: 'c1', name: '丼幣', tk: 'DON', digits: 1, pre: 2880, n: 108096, pre1: 43200, n1: 1621440 },
  { key: 'c2', name: '茱莉鴨幣', tk: 'DUCK', digits: 2, pre: 2880, n: 108096, pre1: 43200, n1: 1621440 },
  { key: 'c3', name: '浣熊幣', tk: 'RACC', digits: 4, pre: 2880, n: 108096, pre1: 43200, n1: 1621440 },
  { key: 'c4', name: '蘿蔔幣', tk: 'RDSH', digits: 3, pre: 2880, n: 108096, pre1: 43200, n1: 1621440 },
  { key: 'c5', name: '雞塊幣', tk: 'NUGT', digits: 6, pre: 0, n: 105216, pre1: 0, n1: 1578240 }
];
var COIN_FEE = 0.005;          // 現貨買賣各 0.5%（零頭進位）
var COIN_OPEN_FEE = 0.001;     // 合約開倉：倉位（保證金 × 倍數）的 0.1%
var COIN_LEVS = [2, 5, 10, 25, 50, 100];
var COIN_MIN = 10, COIN_MARGIN_MIN = 100;
var COIN_POS_MAX = 20;
var COIN_OPS_PER_HOUR = 300;
var COIN_DAY = 1440;            // 一天幾根（1 分鐘）
var COIN_SLOT_LATE = 2;        // 下單時畫面上的價格最多可以晚幾格（分鐘），晚一點照樣用現在的價格成交

function coinOf(key) { return COINS.filter(function (c) { return c.key === key; })[0] || null; }
// 以下的格子、根數都是 1 分鐘的
function coinSlot(ms) { return Math.floor((ms - COIN_META.launch) / COIN_META.q1); }
function coinIdx(c, ms) { return Math.min(c.n1 - 1, c.pre1 + coinSlot(ms) - 1); }   // -1 是還沒上市
function coinNext(ms) { return COIN_META.launch + (coinSlot(ms) + 1) * COIN_META.q1; }
function coinIdxMs(c, idx) { return COIN_META.launch + (idx - c.pre1 + 1) * COIN_META.q1; }   // 這一根什麼時候收

// 一個檔：{ c, h, l } 都是整數（已經從差分還原）。同一次執行記在記憶體，跨執行用快取
var coinChunkMem = {};
function coinChunk(c, k, fine) {   // fine：1 分鐘的檔（m<k>.json）
  var id = c.key + ':' + (fine ? 'm' : '') + k;
  if (coinChunkMem[id]) return coinChunkMem[id];
  var cache = CacheService.getScriptCache(), ck = 'coinc:v1:' + id, text = cache.get(ck);
  if (!text) {
    var res = UrlFetchApp.fetch(COIN_DATA_URL + c.key + '/' + (fine ? 'm' : '') + k + '.json', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('紀念幣的價格檔讀不到（' + res.getResponseCode() + '）');
    text = res.getContentText();
    try { cache.put(ck, text, 21600); } catch (e) { }
  }
  var raw = JSON.parse(text), cs = [], acc = 0;
  for (var i = 0; i < raw.c.length; i++) { acc += raw.c[i]; cs.push(acc); }
  var out = { c: cs, h: cs.map(function (v, i) { return v + raw.h[i]; }), l: cs.map(function (v, i) { return v - raw.l[i]; }) };
  coinChunkMem[id] = out;
  return out;
}
function coinBar(c, idx) {   // 1 分鐘的第 idx 根
  if (idx < 0) return null;
  var k = Math.floor(idx / COIN_META.chunk1), d = coinChunk(c, k, true), i = idx - k * COIN_META.chunk1;
  return { c: d.c[i], h: d.h[i], l: d.l[i] };
}
function coinBar15(c, j) {   // 15 分鐘的第 j 根（＝1 分鐘的 15j～15j＋14）
  var k = Math.floor(j / COIN_META.chunk), d = coinChunk(c, k, false), i = j - k * COIN_META.chunk;
  return { c: d.c[i], h: d.h[i], l: d.l[i] };
}
// 第 a～b 根（1 分鐘）裡，第一根碰到 liq 的是哪一根（看漲看最低、看跌看最高），沒有回 -1。
// 整段 15 分鐘先看 15 分鐘那根，碰到了才打開那 15 根找是哪一分鐘；頭尾不滿 15 根的用 1 分鐘
function coinFirstHit(c, a, b, dir, liq) {
  var hit = function (x) { return dir === 'up' ? x.l <= liq : x.h >= liq; };
  for (var i = a; i <= b;) {
    if (i % 15 === 0 && i + 14 <= b) {
      if (hit(coinBar15(c, i / 15))) { for (var k = i; k < i + 15; k++) if (hit(coinBar(c, k))) return k; }
      i += 15;
    } else { if (hit(coinBar(c, i))) return i; i++; }
  }
  return -1;
}
function coinPx(c, v) { return v / Math.pow(10, c.digits); }

// 公開的行情：{ now, slot, next, coins: [{ key, name, tk, idx, price, prev（24 小時前）, listed }] }。快取到下一次跳價
function coinQuoteData(nowMs) {
  var slot = coinSlot(nowMs), cache = CacheService.getScriptCache(), key = 'coinq:v2:' + slot, hit = cache.get(key);   // v2：每分鐘
  if (hit) { var h = JSON.parse(hit); h.now = nowMs; return h; }   // now 不能用快取裡的（頁面拿它校時，2026-11-27 顯示的時間慢好幾分鐘）
  var out = {
    now: nowMs, slot: slot, next: coinNext(nowMs), launch: COIN_META.launch, q: COIN_META.q1,
    coins: COINS.map(function (c) {
      var idx = coinIdx(c, nowMs), b = coinBar(c, idx), p = idx >= COIN_DAY ? coinBar(c, idx - COIN_DAY) : coinBar(c, 0);
      return { key: c.key, name: c.name, tk: c.tk, digits: c.digits, pre: c.pre1, idx: idx, listed: idx >= 0, price: b ? coinPx(c, b.c) : 0, prev: p ? coinPx(c, p.c) : 0, ended: idx >= c.n1 - 1 };
    }),
    rules: { fee: COIN_FEE, openFee: COIN_OPEN_FEE, levs: COIN_LEVS, min: COIN_MIN, marginMin: COIN_MARGIN_MIN, posMax: COIN_POS_MAX }
  };
  cache.put(key, JSON.stringify(out), Math.max(5, Math.min(60, Math.ceil((out.next - nowMs) / 1000))));
  return out;
}
function coinQuote() { var out = coinQuoteData(stockNow().getTime()); out.result = 'success'; return out; }

// --- 帳戶（Players 的 O 欄）---
// { h: { key: { u 顆數, cost 成本（含手續費） } }, p: [倉位], pl 已實現損益, fee 手續費合計, notes, boom 爆過幾次, lost 爆掉多少 }
// 倉位：{ id, key, dir: 'up'|'down', lev, m 保證金, e 開倉價（整數）, liq 爆倉價（整數，可以有小數）, at 開倉那根, chk 檢查到哪根, t 開倉毫秒, f 開倉手續費 }
function coinBlank() { return { h: {}, p: [], pl: 0, fee: 0, notes: [], boom: 0, lost: 0 }; }
function coinParse(raw) {
  var s = coinBlank();
  try { var x = JSON.parse(raw || '{}') || {}; Object.keys(s).forEach(function (k) { if (x[k] !== undefined) s[k] = x[k]; }); } catch (e) { }
  if (!s.h || typeof s.h !== 'object') s.h = {};
  if (!Array.isArray(s.p)) s.p = [];
  if (!Array.isArray(s.notes)) s.notes = [];
  // 2026-11-27 改成每分鐘：以前的單 at／chk 是 15 分鐘的第幾根，換成 1 分鐘的（那根的最後一分鐘），g:1 表示換過了
  s.p.forEach(function (pos) { if (pos.g !== 1) { pos.at = (pos.at + 1) * 15 - 1; pos.chk = (pos.chk + 1) * 15 - 1; pos.g = 1; } });
  return s;
}
function coinLoad(p) {
  var sheet = playersSheet();
  if (!sheet.getRange(1, 15).getValue()) sheet.getRange(1, 15).setValue(_w1('coin', 'coinLoad'));
  p.coin = coinParse(sheet.getRange(p.row, 15).getValue());
  return p;
}
function coinSave(p) {
  writeWallet(p);
  playersSheet().getRange(p.row, 15).setValue(_w1(JSON.stringify(p.coin), 'coinSave'));
}
function coinNote(st, note) { st.notes.push(note); if (st.notes.length > 10) st.notes = st.notes.slice(-10); }
function coinLog(lineId, key, kind, dir, lev, units, price, amount, fee, pl, money) {
  stockSheet('CoinTrades', ['timestamp', 'line_id', 'coin', 'kind', 'dir', 'lev', 'units', 'price', 'amount', 'fee', 'pl', 'money'])
    .appendRow(_w1([new Date(), lineId, key, kind, dir || '', lev || '', units || '', price, amount, fee, pl, money], 'coinLog'));
}

// 爆倉檢查：從上次檢查到的那根往後看到現在，最低（看漲）或最高（看跌）碰到爆倉價就爆。回傳有沒有改東西
// 檢查爆倉和目標價（止盈，2026-11-27）：從上次檢查到的那根往後看到現在。回傳有沒有改東西。目標價成交會把錢放回錢包（p.money）。
// 放大倍數的單：哪一分鐘先碰到就算哪個；同一分鐘裡爆倉價和目標價都碰到，算先爆（保守）。目標價用目標價成交，收回不收錢。
// 直接買的：最高價碰到目標價就全部賣掉，用目標價、扣 0.5% 手續費。
function coinSettle(p, nowMs, lineId) {
  var st = p.coin, changed = false;
  st.p = st.p.filter(function (pos) {
    var c = coinOf(pos.key); if (!c) return true;
    var cur = coinIdx(c, nowMs);
    if (cur <= pos.chk) return true;
    var iL = coinFirstHit(c, pos.chk + 1, cur, pos.dir, pos.liq);
    // 目標價：看漲看最高 ≥ 目標（coinFirstHit 的 'down' 是看最高）、看跌看最低 ≤ 目標；只找爆倉之前的分鐘
    var iT = pos.tp ? coinFirstHit(c, pos.chk + 1, iL >= 0 ? iL - 1 : cur, pos.dir === 'up' ? 'down' : 'up', pos.tp) : -1;
    if (iT >= 0) {
      var back = coinPosValue(pos, pos.tp), pl = back - pos.m;
      p.money = Math.min(WALLET_MAX, p.money + back); st.pl += pl;
      coinNote(st, { kind: 'tp', id: pos.id, key: pos.key, dir: pos.dir, lev: pos.lev, m: pos.m, e: coinPx(c, pos.e), tp: coinPx(c, pos.tp), back: back, pl: pl, at: coinIdxMs(c, iT), t: pos.t });
      if (lineId) coinLog(lineId, pos.key, 'tp', pos.dir, pos.lev, '', coinPx(c, pos.tp), back, 0, pl, p.money);
      changed = true;
      return false;
    }
    if (iL >= 0) {
      st.pl -= pos.m; st.boom = (st.boom || 0) + 1; st.lost = (st.lost || 0) + pos.m;
      coinNote(st, { kind: 'boom', id: pos.id, key: pos.key, dir: pos.dir, lev: pos.lev, m: pos.m, e: coinPx(c, pos.e), liq: coinPx(c, pos.liq), at: coinIdxMs(c, iL), t: pos.t });
      if (lineId) coinLog(lineId, pos.key, 'boom', pos.dir, pos.lev, '', coinPx(c, pos.liq), pos.m, 0, -pos.m, '');
      changed = true;
      return false;
    }
    pos.chk = cur; changed = true;
    return true;
  });
  Object.keys(st.h).forEach(function (k) {
    var h = st.h[k], c = coinOf(k);
    if (!h.tp || !c) return;
    var cur = coinIdx(c, nowMs);
    if (cur <= h.chk) return;
    var i = coinFirstHit(c, h.chk + 1, cur, 'down', h.tp);
    changed = true;
    if (i < 0) { h.chk = cur; return; }
    var price = coinPx(c, h.tp), gross = Math.floor(h.u * price), fee = Math.ceil(gross * COIN_FEE), back = gross - fee, pl = back - h.cost;
    p.money = Math.min(WALLET_MAX, p.money + back); st.fee += fee; st.pl += pl;
    coinNote(st, { kind: 'tps', key: k, u: h.u, tp: price, back: back, fee: fee, pl: pl, at: coinIdxMs(c, i) });
    if (lineId) coinLog(lineId, k, 'tpsell', '', '', h.u, price, gross, fee, pl, p.money);
    delete st.h[k];
  });
  return changed;
}
// 有沒有東西要檢查（單、通知、設了目標價的直接買）
function coinNeedsSettle(st) { return st.p.length || st.notes.length || Object.keys(st.h).some(function (k) { return st.h[k].tp; }); }

// 設目標價：{ type: 'coinSetTp', id（放大倍數的單）或 key（直接買的那一種）, tp（價格；0 是取消）}（在 LOCKED_TYPES）
// 看漲、直接買的目標要比現價高；看跌的要比現價低。從現在這一分鐘之後開始看
function coinSetTp(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinFresh(g.lineId, now), st = p.coin, tp = Number(input.tp) || 0;
  var pos = input.id ? st.p.filter(function (x) { return x.id === String(input.id); })[0] : null;
  var key = pos ? pos.key : String(input.key || ''), h = pos ? null : st.h[key], c = coinOf(key);
  if (!c || (input.id ? !pos : !h)) return coinReply(p, now, { result: 'error', error: input.id ? '找不到這張單（可能已經收掉或爆了）' : '你沒有這一種' });
  var target = pos || h, idx = coinIdx(c, now), cur = coinBar(c, idx).c;
  if (!tp) { delete target.tp; coinSave(p); return coinReply(p, now, { done: 'tp', tp: 0 }); }
  var v = Math.round(tp * Math.pow(10, c.digits) * 10000) / 10000, down = pos && pos.dir === 'down';
  if (!(v > 0)) return coinReply(p, now, { result: 'error', error: '目標價不對' });
  if (down ? v >= cur : v <= cur) return coinReply(p, now, { result: 'error', error: down ? '看跌的目標價要比現在的價格低' : '目標價要比現在的價格高' });
  target.tp = v;
  if (!pos) h.chk = idx;   // 直接買的從現在開始看（放大倍數的單本來就有 chk）
  coinSave(p);
  return coinReply(p, now, { done: 'tp', tp: coinPx(c, v) });
}
// 倉位現在值多少：保證金＋損益（最少 0）
// n 是倉位大小（押的 × 倍數，下單時定好，補錢不會變）；舊的單沒有 n 就用 m × lev
function coinPosN(pos) { return pos.n || pos.m * pos.lev; }
function coinPosValue(pos, price) {
  var r = price / pos.e - 1;
  return Math.max(0, Math.round(pos.m + coinPosN(pos) * (pos.dir === 'up' ? r : -r)));
}
// 爆倉價：押的錢剛好賠光的價格。看漲 e ×（1 − m/n），看跌 e ×（1 ＋ m/n）
function coinLiqOf(pos) {
  var k = pos.m / coinPosN(pos);
  return Math.round(pos.e * (pos.dir === 'up' ? 1 - k : 1 + k) * 10000) / 10000;
}
function coinView(st, quote) {
  var pmap = {};
  quote.coins.forEach(function (x) { pmap[x.key] = x; });
  return {
    hold: Object.keys(st.h).map(function (k) { var h = st.h[k], q = pmap[k], c = coinOf(k); return { key: k, u: h.u, cost: h.cost, value: Math.floor(h.u * (q ? q.price : 0)), tp: h.tp && c ? coinPx(c, h.tp) : 0 }; }),
    pos: st.p.map(function (pos) {
      var c = coinOf(pos.key), q = pmap[pos.key], v = q ? coinPosValue(pos, Math.round(q.price * Math.pow(10, c.digits))) : pos.m;
      return { id: pos.id, key: pos.key, dir: pos.dir, lev: pos.lev, m: pos.m, n: coinPosN(pos), ad: pos.ad || 0, e: coinPx(c, pos.e), liq: coinPx(c, pos.liq), value: v, pnl: v - pos.m, t: pos.t, f: pos.f, tp: pos.tp ? coinPx(c, pos.tp) : 0 };
    }),
    pl: st.pl, fee: st.fee, notes: st.notes, boom: st.boom || 0, lost: st.lost || 0
  };
}
// 讀帳、先檢查爆倉；有爆就先存起來（不然下一步出錯沒存，爆倉紀錄會重複記）
function coinFresh(lineId, nowMs) {
  var p = coinLoad(findPlayer(lineId));
  if (coinSettle(p, nowMs, lineId)) coinSave(p);
  return p;
}
function coinGuard(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache();
  var key = 'coinops:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= COIN_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時進出太多次了，晚點再來' } };
  cache.put(key, String(n + 1), 3600);
  var p = findPlayer(lineId);
  if (!p) return { error: { result: 'unauthorized' } };
  return { lineId: lineId, p: p };
}
function coinReply(p, nowMs, extra) {
  var quote = coinQuoteData(nowMs);
  var out = { result: 'success', quote: quote, mine: coinView(p.coin, quote), wallet: walletView(p) };
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}

// { type: 'coinMine', session }：行情＋自己的帳。有倉位就先排隊檢查爆倉；通知回一次就清掉
function coinMine(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinLoad(g.p);
  if (coinNeedsSettle(p.coin)) {
    var r = withLock(function () {
      var q = coinLoad(findPlayer(g.lineId)), changed = coinSettle(q, now, g.lineId);
      var out = coinReply(q, now);
      if (q.coin.notes.length) { q.coin.notes = []; changed = true; }
      if (changed) coinSave(q);
      return out;
    });
    return r;
  }
  return coinReply(p, now);
}

// 現貨：{ type: 'coinTrade', key, side: 'buy', amount（含手續費的錢）, slot } 或 { side: 'sell', frac（0～1，賣幾成；1 是全部）, slot }（在 LOCKED_TYPES）
function coinTrade(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinFresh(g.lineId, now), st = p.coin;
  var c = coinOf(String(input.key || '')), side = String(input.side || '');
  if (!c) return { result: 'error', error: '沒有這種紀念幣' };
  if (!(coinSlot(now) - Number(input.slot) <= COIN_SLOT_LATE)) return coinReply(p, now, { result: 'moved', error: '價格已經跳了好幾次，再看一次' });   // 晚 2 分鐘內照樣用現在的價格成交
  var idx = coinIdx(c, now);
  if (idx < 0) return { result: 'error', error: '還沒發行' };
  var pi = coinBar(c, idx).c, price = coinPx(c, pi);
  if (side === 'buy') {
    var amount = cleanMoney(input.amount, COIN_MIN, WALLET_MAX);
    if (amount === null) return { result: 'error', error: '最少買 $' + COIN_MIN };
    if (p.money < amount) return { result: 'error', error: '錢包不夠' };
    var fee = Math.ceil(amount * COIN_FEE), u = Math.floor((amount - fee) / price * 1e8) / 1e8;
    var h = st.h[c.key] || (st.h[c.key] = { u: 0, cost: 0 });
    h.u = Math.round((h.u + u) * 1e8) / 1e8; h.cost += amount;
    p.money -= amount; st.fee += fee;
    coinSave(p);
    coinLog(g.lineId, c.key, 'buy', '', '', u, price, amount, fee, 0, p.money);
    return coinReply(p, now, { done: 'buy', key: c.key, u: u, price: price, amount: amount, fee: fee });
  }
  if (side === 'sell') {
    var hs = st.h[c.key], frac = Number(input.frac);
    if (!hs || !(hs.u > 0)) return { result: 'error', error: '你沒有這一種' };
    if (!(frac > 0 && frac <= 1)) return { result: 'error', error: '要賣幾成？' };
    var su = frac >= 1 ? hs.u : Math.floor(hs.u * frac * 1e8) / 1e8, gross = Math.floor(su * price);
    if (gross < 1) return { result: 'error', error: '太少了，賣不到 $1' };
    var sfee = Math.ceil(gross * COIN_FEE), back = gross - sfee, part = frac >= 1 ? hs.cost : Math.round(hs.cost * su / hs.u), pl = back - part;
    hs.u = Math.round((hs.u - su) * 1e8) / 1e8; hs.cost -= part;
    if (frac >= 1 || hs.u <= 0) delete st.h[c.key];
    p.money = Math.min(WALLET_MAX, p.money + back); st.fee += sfee; st.pl += pl;
    coinSave(p);
    coinLog(g.lineId, c.key, 'sell', '', '', su, price, gross, sfee, pl, p.money);
    return coinReply(p, now, { done: 'sell', key: c.key, u: su, price: price, amount: gross, fee: sfee, back: back, pl: pl });
  }
  return { result: 'error', error: '要買還是要賣？' };
}

// 合約開倉：{ type: 'coinOpen', key, dir: 'up'|'down', lev, margin, slot }（在 LOCKED_TYPES）
function coinOpen(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinFresh(g.lineId, now), st = p.coin;
  var c = coinOf(String(input.key || '')), dir = String(input.dir || ''), lev = Number(input.lev);
  if (!c) return { result: 'error', error: '沒有這種紀念幣' };
  if (dir !== 'up' && dir !== 'down') return { result: 'error', error: '看漲還是看跌？' };
  if (COIN_LEVS.indexOf(lev) < 0) return { result: 'error', error: '沒有這種倍數' };
  var m = cleanMoney(input.margin, COIN_MARGIN_MIN, WALLET_MAX);
  if (m === null) return { result: 'error', error: '保證金最少 $' + COIN_MARGIN_MIN };
  if (st.p.length >= COIN_POS_MAX) return { result: 'error', error: '同時最多 ' + COIN_POS_MAX + ' 張單' };
  if (!(coinSlot(now) - Number(input.slot) <= COIN_SLOT_LATE)) return coinReply(p, now, { result: 'moved', error: '價格已經跳了好幾次，再看一次' });   // 晚 2 分鐘內照樣用現在的價格成交
  var idx = coinIdx(c, now);
  if (idx < 0) return { result: 'error', error: '還沒發行' };
  if (idx >= c.n1 - 1) return { result: 'error', error: '這種紀念幣停止交易了' };
  var e = coinBar(c, idx).c, fee = Math.ceil(m * lev * COIN_OPEN_FEE);
  if (p.money < m + fee) return { result: 'error', error: '錢包不夠（保證金＋開倉費 $' + (m + fee).toLocaleString() + '）' };
  var liq = Math.round(e * (dir === 'up' ? 1 - 1 / lev : 1 + 1 / lev) * 10000) / 10000;
  var id = 'P' + Utilities.getUuid().replace(/-/g, '').slice(0, 7).toUpperCase();
  st.p.push({ id: id, key: c.key, dir: dir, lev: lev, m: m, n: m * lev, ad: 0, e: e, liq: liq, at: idx, chk: idx, t: now, f: fee, g: 1 });
  p.money -= m + fee; st.fee += fee;
  coinSave(p);
  coinLog(g.lineId, c.key, 'open', dir, lev, '', coinPx(c, e), m, fee, 0, p.money);
  return coinReply(p, now, { done: 'open', id: id, key: c.key, dir: dir, lev: lev, m: m, fee: fee, price: coinPx(c, e), liq: coinPx(c, liq) });
}

// 補錢救單：{ type: 'coinAdd', id, amount }（在 LOCKED_TYPES，2026-11-27 使用者要的「逐倉」功能，畫面上叫「補錢」）。
// 倉位大小 n 不變，押的錢 m 變多 → 實際倍數變小、爆倉價離遠一點。不收手續費。最多補到 m ＝ n（等於沒有放大，看漲就不會爆了）。
// 補進去的錢一樣在那張單裡：收回時一起拿回，爆了也一起沒了。先檢查爆倉，爆了就沒得補
function coinAdd(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinFresh(g.lineId, now), st = p.coin;
  var pos = st.p.filter(function (x) { return x.id === String(input.id || ''); })[0];
  if (!pos) return coinReply(p, now, { result: 'error', error: '找不到這張單（可能已經爆倉了）' });
  var c = coinOf(pos.key), room = Math.max(0, Math.floor(coinPosN(pos) - pos.m));
  if (room < COIN_MIN) return coinReply(p, now, { result: 'error', error: '這張單已經補到頂了（沒有放大了）' });
  var a = cleanMoney(input.amount, COIN_MIN, WALLET_MAX);
  if (a === null) return coinReply(p, now, { result: 'error', error: '最少補 $' + COIN_MIN });
  a = Math.min(a, room);
  if (p.money < a) return coinReply(p, now, { result: 'error', error: '錢包不夠' });
  var before = pos.liq;
  pos.n = coinPosN(pos); pos.m += a; pos.ad = (pos.ad || 0) + a; pos.liq = coinLiqOf(pos);
  p.money -= a;
  coinSave(p);
  coinLog(g.lineId, pos.key, 'add', pos.dir, pos.lev, '', coinPx(c, pos.liq), a, 0, 0, p.money);
  return coinReply(p, now, { done: 'add', id: pos.id, key: pos.key, amount: a, before: coinPx(c, before), liq: coinPx(c, pos.liq), lev: Math.round(pos.n / pos.m * 10) / 10 });
}

// 合約平倉：{ type: 'coinClose', id }（在 LOCKED_TYPES）。用現在的價格，沒有手續費。先檢查爆倉，爆了就沒得平
function coinClose(input) {
  var g = coinGuard(input);
  if (g.error) return g.error;
  var now = stockNow().getTime(), p = coinFresh(g.lineId, now), st = p.coin;
  var pos = st.p.filter(function (x) { return x.id === String(input.id || ''); })[0];
  if (!pos) {
    var boomed = st.notes.some(function (n) { return n.kind === 'boom' && n.t && String(input.id || '') && n.id === String(input.id); });
    return coinReply(p, now, { result: 'error', error: boomed ? '來不及了，已經爆倉' : '找不到這張單（可能已經爆倉了）' });
  }
  var c = coinOf(pos.key), price = coinBar(c, coinIdx(c, now)).c, back = coinPosValue(pos, price), pl = back - pos.m;
  st.p = st.p.filter(function (x) { return x !== pos; });
  p.money = Math.min(WALLET_MAX, p.money + back); st.pl += pl;
  coinSave(p);
  coinLog(g.lineId, pos.key, 'close', pos.dir, pos.lev, '', coinPx(c, price), back, 0, pl, p.money);
  return coinReply(p, now, { done: 'close', id: pos.id, key: pos.key, back: back, pl: pl, price: coinPx(c, price) });
}

// ===== 公告（2026-11-21）=====
// 會員中心（member.html）的跑馬燈，只有一條（一開始放首頁，使用者說只放會員・我）。admin 後台設定（gaAnnounceSet），存在指令碼屬性 ANNOUNCE（JSON：text、at、until）。
// 公開的 announce 只回字和時間；until 到了就當作沒有。字只給主人寫，但頁面一律用 textContent 放，不當 HTML。
var ANNOUNCE_MAX = 80;
function readAnnounce() {
  var raw = PropertiesService.getScriptProperties().getProperty('ANNOUNCE'), a = null;
  try { a = raw ? JSON.parse(raw) : null; } catch (e) { a = null; }
  return a && a.text ? a : null;
}
function announceLive(a) { return !!a && (!a.until || new Date(a.until).getTime() > Date.now()); }
function cleanAnnounce(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}
// 公開：{ type: 'announce' } → { text, at }（沒有就是空字串）
function announceGet() {
  if (movedAt()) return { result: 'success', text: '後端正在搬家，打工照常，錢先記在手機裡，搬好會自己補上。', at: '' };
  var cache = CacheService.getScriptCache(), hit = cache.get('announce:v1');
  if (hit) { var c = JSON.parse(hit); if (!c.until || new Date(c.until).getTime() > Date.now()) return { result: 'success', text: c.text, at: c.at }; return { result: 'success', text: '', at: '' }; }
  var a = readAnnounce(), out = announceLive(a) ? { text: a.text, at: a.at, until: a.until || '' } : { text: '', at: '', until: '' };
  cache.put('announce:v1', JSON.stringify(out), 600);
  return { result: 'success', text: out.text, at: out.at };
}
// admin 後台：看現在掛的（含已經過期的）
function gaAnnounce() {
  var a = readAnnounce();
  return { result: 'success', announce: a ? { text: a.text, at: a.at, until: a.until || '', live: announceLive(a) } : null, max: ANNOUNCE_MAX };
}
// admin 後台：{ type: 'gaAnnounceSet', token, text, days }：text 空的就撤下；days 0 是不自動下架，1～30 天後自己下架。新的直接蓋掉舊的（只有一條）
function gaAnnounceSet(input) {
  var text = cleanAnnounce(input.text), props = PropertiesService.getScriptProperties();
  if (text.length > ANNOUNCE_MAX) return { result: 'error', error: '公告最多 ' + ANNOUNCE_MAX + ' 個字' };
  if (!text) props.deleteProperty('ANNOUNCE');
  else {
    var days = Math.max(0, Math.min(30, Math.floor(Number(input.days) || 0))), now = new Date();
    props.setProperty('ANNOUNCE', JSON.stringify({ text: text, at: now.toISOString(), until: days ? new Date(now.getTime() + days * 86400000).toISOString() : '' }));
  }
  CacheService.getScriptCache().remove('announce:v1');
  return gaAnnounce();
}

// ===== admin 後台（admin.html，2026-11-20）=====
// 使用者要的「另一個後台」：玩家列表、專屬道具（先做架子：發、收回、到期，還沒有效果）、經濟體檢。
// 密碼是另一組：指令碼屬性 GAME_ADMIN_PASSWORD（跟預約後台的 ADMIN_PASSWORD 分開），通行證也分開（cache 'gadmin:'）。
// 不回 line_id：玩家用 key（line_id 的雜湊，前 12 碼）認，發道具時後端再對回 line_id。
// Perks：A timestamp、B id、C line_id、D perk（道具庫的 id；舊的直接寫效果 key）、E note、F expires（空白＝永久）、G revoked_at、H key
// 道具庫（2026-11-20c）：主人自己取名字的道具，每一個掛一種「效果」（PERK_TYPES）。發道具是從道具庫挑。
// PerkLib：A created、B id、C name（12 字）、D effect、E line（給拿到的人看的一句話，30 字）、F retired_at（停用：不能再發，已經發的照樣有效）、G updated
// PERK_TYPES 是「效果」：寫在程式裡，有程式才有效果；名字是道具庫取的
var PERK_TYPES = {
  shop60: { name: '全店六折', desc: '八家打工店面升級打六折（刮刮樂、功德、股市、保險照原價）', live: true },   // 2026-11-20b 起生效；live: false 的只記錄、不送給玩家
  // 2026-11-21d：解鎖隱藏商品。平常店面看不到，有這個道具才出現（$1、不打折）；道具到期或收回就藏起來、效果也停
  minemag: { name: '磁力夾', desc: '礦坑・挖的店面出現「磁力夾」（$1）：金塊、鑽石靠近鉤子就吸過來', live: true },
  shiplamp: { name: '探照燈', desc: '貨運・航的船廠出現「探照燈」（$1）：夜航船頭燈照得又遠又寬', live: true },
  // 2026-11-27：公司・開的兩種專屬道具（給「得志的浣熊大王」）
  kingcave: { name: '大王的山洞', desc: '公司・開的公司名字分對內、對外：公司裡面寫對內的（預設「大王的山洞」，可以免費改），排行榜和名片寫對外的', live: true },
  kingcard: { name: '大王的名片', desc: '公司・開的應徵每天可以遞一次大王的名片：來一批優質求職者（一定有一位特別人選、其他人能力比較好）', live: true },
  // 2026-12-07：前夫的備份鑰匙。有就能一直用（使用者：「有道具就能一直開」，不會用掉）；拜訪別人的小島時在家門口用，規則見下面「前夫的備份鑰匙」那一段
  // 2026-12-08：聚寶盆。有就每天可以免費刮一張「票價 10 萬」的聚寶盆刮刮樂（使用者：「持有道具可以天天刮價值 10 萬的刮刮樂」，選了「票價 10 萬、有輸有贏」）。
  // 開獎在後端（jubaoDraw），一天一張（台灣時間），錢直接加進帳號；網頁只負責刮開
  jubao: { name: '聚寶盆', desc: '刮刮樂每天可以免費刮一張票價 $100,000 的「聚寶盆」（有輸有贏，頭獎 $3,000 萬）', live: true },
  exkey: { name: '前夫的備份鑰匙', desc: '拜訪別人的小島時，在家門口用備份鑰匙摸走島主還沒收的租金 $2,000～$5,000（不會用掉；同一座島一天一次）', live: true }
};
var PERK_HEADERS = ['timestamp', 'id', 'line_id', 'perk', 'note', 'expires', 'revoked_at', 'key'];
var LIB_HEADERS = ['created', 'id', 'name', 'effect', 'line', 'retired_at', 'updated'];
var LIB_NAME_MAX = 12, LIB_LINE_MAX = 30;

function gameAdminLogin(input) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('gaLoginFails') || 0);
  if (fails >= LOGIN_FAILS_LIMIT) return { result: 'error', error: '試太多次了，十分鐘後再來' };
  var password = PropertiesService.getScriptProperties().getProperty('GAME_ADMIN_PASSWORD');
  if (!password) return { result: 'error', error: 'admin 後台的密碼還沒設定（指令碼屬性 GAME_ADMIN_PASSWORD）' };
  if (String(input.password || '') !== password) {
    cache.put('gaLoginFails', String(fails + 1), 600);
    return { result: 'error', error: '密碼不對' };
  }
  var token = Utilities.getUuid();
  cache.put('gadmin:' + token, '1', ADMIN_TOKEN_SECONDS);
  return { result: 'success', token: token };
}

function isGameAdmin(token) {
  return !!token && CacheService.getScriptCache().get('gadmin:' + String(token)) === '1';
}

function playerKey(lineId) {
  return Utilities.computeHmacSha256Signature(String(lineId), 'dongbuli-player-key')
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 12);
}

function perksSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Perks');
  if (!sheet) { sheet = ss.insertSheet('Perks'); sheet.appendRow(_w1(PERK_HEADERS, 'perksSheet')); }
  return sheet;
}

function readPerks() {
  var rows = perksSheet().getDataRange().getValues()._rc('readPerks'), now = Date.now(), out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (!r[1]) continue;
    var ex = r[5] instanceof Date ? r[5].getTime() : (r[5] ? Date.parse(r[5]) : 0), rv = r[6] instanceof Date ? r[6].getTime() : (r[6] ? Date.parse(r[6]) : 0);
    var at = r[0] instanceof Date ? r[0].getTime() : Date.parse(r[0]) || 0;
    out.push({ row: i + 1, id: String(r[1]), lineId: String(r[2]), perk: String(r[3]), note: String(r[4] || '').replace(/^'/, ''),
      at: at, expires: ex || 0, revokedAt: rv || 0, key: String(r[7] || ''),
      active: !rv && (!ex || ex > now) });
  }
  return out;
}

// 道具庫分頁：第一次用的時候開，順便把原本的「全店六折」放進去（id 就叫 shop60，以前發的 perk 欄就是 shop60，直接對得上）
function libSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('PerkLib');
  if (!sheet) {
    sheet = ss.insertSheet('PerkLib'); sheet.appendRow(_w1(LIB_HEADERS, 'libSheet'));
    var now = new Date();
    Object.keys(PERK_TYPES).forEach(function (k) { sheet.appendRow(_w1([now, k, PERK_TYPES[k].name, k, '', '', now], 'libSheet')); });
  }
  return sheet;
}

function libClean(v, max) {
  return String(v == null ? '' : v).replace(/^'/, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

// { id: { row, id, name, effect, line, retiredAt, created } }；create=false 時分頁還沒有就用 PERK_TYPES 當預設（玩家同步時不要開分頁）
function readLib(create) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = create ? libSheet() : ss.getSheetByName('PerkLib'), out = {};
  if (!sheet) {
    Object.keys(PERK_TYPES).forEach(function (k) { out[k] = { row: 0, id: k, name: PERK_TYPES[k].name, effect: k, line: '', retiredAt: 0, created: 0 }; });
    return out;
  }
  var rows = sheet.getDataRange().getValues()._rc('readLib'), t = function (v) { return v instanceof Date ? v.getTime() : (v ? Date.parse(v) || 0 : 0); };
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i], id = String(r[1] || '');
    if (!id) continue;
    out[id] = { row: i + 1, id: id, name: libClean(r[2], LIB_NAME_MAX) || id, effect: String(r[3] || ''), line: libClean(r[4], LIB_LINE_MAX),
      retiredAt: t(r[5]), created: t(r[0]) };
  }
  // 新加的效果（2026-11-21d 磁力夾、探照燈）：道具庫裡還沒有這種效果的，自動放一個同名的進去，admin 後台打開就能發
  if (create) {
    var have = {}; Object.keys(out).forEach(function (id) { have[out[id].effect] = 1; have[id] = 1; });
    Object.keys(PERK_TYPES).forEach(function (k) {
      if (have[k]) return;
      var now = new Date(); sheet.appendRow(_w1([now, k, PERK_TYPES[k].name, k, '', '', now], 'readLib'));
      out[k] = { row: sheet.getLastRow(), id: k, name: PERK_TYPES[k].name, effect: k, line: '', retiredAt: 0, created: now.getTime() };
    });
  }
  return out;
}

// 發出去的那筆是什麼：道具庫有就用道具庫的名字；沒有（舊資料）就看是不是效果 key
function perkInfo(perk, lib) {
  var x = lib[perk];
  if (x) return { name: x.name, effect: x.effect, line: x.line };
  if (PERK_TYPES[perk]) return { name: PERK_TYPES[perk].name, effect: perk, line: '' };
  return { name: perk, effect: '', line: '' };
}

// 投資的賺賠（2026-12-23 使用者：後台的賺過、花過缺資料）：這幾種刻意不算進 earned、spent（排行榜才不受影響），後台另外列。都是已經結束的，手上還沒賣的不算。
// { line: { line_id: { stock, coin, sport, insure } }, isl: { 玩家代號: 小島賣東西拿回來的 } }。新後端用 SQL 算同樣的東西（worker/src/d1/admin.js 的 INVEST）
function gaInvest() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), line = {}, isl = {};
  var rowsOf = function (name) { var s = ss.getSheetByName(name); return s && s.getLastRow() > 1 ? s.getDataRange().getValues()._rc('gaInvest').slice(1) : []; };
  var add = function (id, k, v) { id = String(id || ''); if (!id) return; var x = line[id] || (line[id] = { stock: 0, coin: 0, sport: 0, insure: 0 }); x[k] += Math.round(Number(v) || 0); };
  rowsOf('Players').forEach(function (r) { add(r[1], 'stock', stockParse(r[11]).pl); add(r[1], 'coin', coinParse(r[14]).pl); });
  rowsOf('CoinTrades').forEach(function (r) { if (r[3] === 'open') add(r[1], 'coin', -(Number(r[9]) || 0)); });   // 放大倍數下單的手續費不在 pl 裡，另外扣
  rowsOf('Bets').forEach(function (r) { if (r[7] !== 'open') add(r[2], 'sport', (Number(r[8]) || 0) - (Number(r[6]) || 0)); });
  rowsOf('Policies').forEach(function (r) { if (r[8] === 'surrendered') add(r[2], 'insure', (Number(r[10]) || 0) - (Number(r[4]) || 0)); });
  rowsOf('IslandLog').forEach(function (r) { if (r[3] === '賣出') isl[String(r[1])] = (isl[String(r[1])] || 0) + (Number(r[6]) || 0); });
  return { line: line, isl: isl };
}

// 玩家：暱稱、頭像、錢、賺、花、店面、功德、最近同步；外加他身上的道具
function gaPlayerRows() {
  var rows = playersSheet().getDataRange().getValues()._rc('gaPlayerRows'), out = [], iv = gaInvest();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i], lineId = String(r[1] || '');
    if (!lineId) continue;
    var earned = {}, gongde = {}, shop = {};
    try { earned = cleanEarned(JSON.parse(r[6] || '{}')) || {}; } catch (e) { }
    try { gongde = JSON.parse(r[8] || '{}') || {}; } catch (e) { }
    try { shop = JSON.parse(r[9] || '{}') || {}; } catch (e) { }
    var earnedTotal = 0, bySource = {};
    Object.keys(earned).forEach(function (k) { var t = Number(earned[k] && earned[k].total) || 0; earnedTotal += t; bySource[k] = { total: t, times: Number(earned[k].times) || 0, best: Number(earned[k].best) || 0 }; });
    var lv = 0, items = 0; Object.keys(shop.lv || {}).forEach(function (k) { lv += Number(shop.lv[k]) || 0; items++; });
    var li = iv.line[lineId] || {}, inv = { stock: li.stock || 0, coin: li.coin || 0, sport: li.sport || 0, insure: li.insure || 0, island: iv.isl[playerKey(lineId)] || 0 };
    var nick = String(r[12] || '').replace(/^'/, '').trim().slice(0, 12), av = String(r[13] || '');
    var t = function (v) { return v instanceof Date ? v.getTime() : (Date.parse(v) || 0); };
    out.push({ lineId: lineId, key: playerKey(lineId), name: nick || String(r[2] || '') || '旅人', lineName: String(r[2] || ''), nick: nick,
      picture: String(r[3] || ''), avatar: AVATAR_KEYS.indexOf(av) >= 0 ? av : '',
      money: Number(r[4]) || 0, spent: Number(r[5]) || 0, earned: earnedTotal, sources: bySource, inv: inv,
      shopLv: lv, shopItems: items, shopSpent: Number(shop.spent) || 0, donated: Number(gongde.donated) || 0, lit: Number(gongde.lit) || 0,
      created: t(r[0]), updated: t(r[7]) });
  }
  return out;
}

function gaPerkView(x, names, lib) {
  var info = perkInfo(x.perk, lib), t = PERK_TYPES[info.effect] || { name: '（沒有這種效果）', live: false };
  return { id: x.id, key: x.key, who: names[x.lineId] || '（找不到這個玩家）', perk: x.perk, perkName: info.name, effect: info.effect, effectName: t.name, live: !!t.live, note: x.note,
    at: x.at, expires: x.expires, revokedAt: x.revokedAt, active: x.active };
}

function gaPlayers() {
  var players = gaPlayerRows(), perks = readPerks(), lib = readLib(true), names = {}, founder = PropertiesService.getScriptProperties().getProperty('COMPANY_FOUNDER') || '';
  players.forEach(function (p) { names[p.lineId] = p.name; });
  var gifts = jubaoGiftLeft();   // 主人送的聚寶盆還剩幾張（2026-12-08）
  var active = {}, count = {};
  perks.forEach(function (x) {
    var c = count[x.perk] || (count[x.perk] = { active: 0, total: 0 }); c.total++;
    if (x.active) { c.active++; (active[x.lineId] = active[x.lineId] || []).push(perkInfo(x.perk, lib).name); }
  });
  var effects = Object.keys(PERK_TYPES).map(function (k) { return { key: k, name: PERK_TYPES[k].name, desc: PERK_TYPES[k].desc, live: !!PERK_TYPES[k].live }; });
  return {
    result: 'success', now: Date.now(),
    players: players.map(function (p) { var o = {}; Object.keys(p).forEach(function (k) { if (k !== 'lineId') o[k] = p[k]; }); o.perks = active[p.lineId] || []; o.founder = !!founder && p.lineId === founder; o.jubaoGifts = Math.max(0, gifts[p.lineId] || 0); return o; }),
    perks: perks.slice().reverse().map(function (x) { return gaPerkView(x, names, lib); }),
    lib: Object.keys(lib).map(function (id) {
      var x = lib[id], t = PERK_TYPES[x.effect] || { name: '（沒有這種效果）', desc: '', live: false }, c = count[id] || { active: 0, total: 0 };
      return { id: id, name: x.name, effect: x.effect, effectName: t.name, effectDesc: t.desc, live: !!t.live, line: x.line, retired: !!x.retiredAt, created: x.created, active: c.active, total: c.total };
    }).sort(function (a, b) { return (a.retired - b.retired) || (a.created - b.created); }),
    effects: effects,
    perkTypes: effects   // 舊版 admin.html 用的
  };
}

// 道具庫：新增或改名 { id?, name, effect（新增才看）, line? }。名字 1～12 字、不能跟其他還在用的撞名；效果建了就不能改（發出去的會跟著變）
function gaLibSave(input) {
  var lib = readLib(true), id = String(input.id || ''), name = libClean(input.name, 40), line = libClean(input.line, 40);
  if (!name) return { result: 'error', error: '道具要有名字' };
  if (name.length > LIB_NAME_MAX) return { result: 'error', error: '名字最多 ' + LIB_NAME_MAX + ' 個字' };
  if (line.length > LIB_LINE_MAX) return { result: 'error', error: '那句話最多 ' + LIB_LINE_MAX + ' 個字' };
  var clash = Object.keys(lib).some(function (k) { return k !== id && !lib[k].retiredAt && lib[k].name === name; });
  if (clash) return { result: 'error', error: '道具庫已經有「' + name + '」了' };
  var sheet = libSheet(), now = new Date(), out;
  if (id) {
    var x = lib[id];
    if (!x || !x.row) return { result: 'error', error: '道具庫找不到這個道具' };
    sheet.getRange(x.row, 3).setValue(_w1(asText(name), 'gaLibSave'));
    sheet.getRange(x.row, 5).setValue(_w1(line ? asText(line) : '', 'gaLibSave'));
    sheet.getRange(x.row, 7).setValue(_w1(now, 'gaLibSave'));
    CacheService.getScriptCache().remove('perks:v1');   // 改名：拿到的人下次同步就看到新名字
    out = gaPlayers(); out.saved = id; return out;
  }
  if (!PERK_TYPES[input.effect]) return { result: 'error', error: '沒有這種效果' };
  if (Object.keys(lib).length >= 100) return { result: 'error', error: '道具庫最多 100 個' };
  id = 'p' + Utilities.getUuid().replace(/-/g, '').slice(0, 9);
  sheet.appendRow(_w1([now, id, asText(name), input.effect, line ? asText(line) : '', '', now], 'gaLibSave'));
  out = gaPlayers(); out.saved = id; return out;
}

// 停用／恢復 { id, retired }：停用的不能再發，已經發出去的照樣有效（要收回去「道具」那邊收）
function gaLibRetire(input) {
  var lib = readLib(true), x = lib[String(input.id || '')];
  if (!x || !x.row) return { result: 'error', error: '道具庫找不到這個道具' };
  if (!input.retired && Object.keys(lib).some(function (k) { return k !== x.id && !lib[k].retiredAt && lib[k].name === x.name; })) return { result: 'error', error: '道具庫已經有同名的「' + x.name + '」，先改名再恢復' };
  libSheet().getRange(x.row, 6).setValue(_w1(input.retired ? new Date() : '', 'gaLibRetire'));
  return gaPlayers();
}

// 發道具：{ key（玩家）, perk（道具庫的 id）, days（0 或沒帶＝永久，最多 3650）, note? }。同一個人同一個道具還有效的話不重發
function gaPerkGrant(input) {
  var lib = readLib(true), item = lib[String(input.perk || '')];
  if (!item || !PERK_TYPES[item.effect]) return { result: 'error', error: '道具庫沒有這個道具' };
  if (item.retiredAt) return { result: 'error', error: '「' + item.name + '」停用了，不能再發' };
  var key = String(input.key || ''), who = null;
  gaPlayerRows().forEach(function (p) { if (p.key === key) who = p; });
  if (!who) return { result: 'error', error: '找不到這個玩家' };
  if (readPerks().some(function (x) { return x.active && x.lineId === who.lineId && x.perk === item.id; })) return { result: 'error', error: who.name + ' 已經有「' + item.name + '」了' };
  var days = Math.floor(Number(input.days) || 0);
  if (days < 0 || days > 3650) return { result: 'error', error: '期限要在 0～3650 天' };
  var note = String(input.note || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60);
  var now = new Date(), id = 'k' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  perksSheet().appendRow(_w1([now, id, who.lineId, item.id, note ? asText(note) : '', days ? new Date(now.getTime() + days * 864e5) : '', '', who.key], 'gaPerkGrant'));
  CacheService.getScriptCache().remove('perks:v1');
  var out = gaPlayers(); out.granted = id; return out;
}

// 玩家自己的道具（錢包回傳時帶著，只給本人）：[{ perk（效果 key）, name（道具庫的名字）, line, expires }]，只回 live 的、還沒過期的。
// 整份名單快取 10 分鐘（'perks:v1'），發、收回時清掉；Perks 分頁還沒有就是沒有人有
function perksFor(lineId) {
  if (!lineId) return [];
  var cache = CacheService.getScriptCache(), map = null, raw = cache.get('perks:v1');
  if (raw) { try { map = JSON.parse(raw); } catch (e) { } }
  if (!map) {
    map = {};
    if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Perks')) {
      var lib = readLib(false);
      readPerks().forEach(function (x) {
        if (!x.active) return;
        var info = perkInfo(x.perk, lib);
        (map[x.lineId] = map[x.lineId] || []).push({ perk: info.effect, name: info.name, line: info.line, expires: x.expires });
      });
    }
    try { cache.put('perks:v1', JSON.stringify(map), 600); } catch (e) { }
  }
  var now = Date.now();
  var stealOk = null;
  return (map[lineId] || []).filter(function (x) {
    if (x.perk === 'exkey') { if (stealOk === null) stealOk = stealAllowed(lineId); if (!stealOk) return false; }   // 前夫的備份鑰匙：沒開放、不在試玩名單就先不給（網頁才不會跳「口袋裡多了一把」）
    return PERK_TYPES[x.perk] && PERK_TYPES[x.perk].live && (!x.expires || x.expires > now);
  });
}

function gaPerkRevoke(input) {
  var x = readPerks().filter(function (y) { return y.id === String(input.id || ''); })[0];
  if (!x) return { result: 'error', error: '找不到這筆道具' };
  if (!x.revokedAt) perksSheet().getRange(x.row, 7).setValue(_w1(new Date(), 'gaPerkRevoke'));
  CacheService.getScriptCache().remove('perks:v1');
  return gaPlayers();
}

// 經濟體檢：只讀 Players，很快
function gaEcon() {
  var ps = gaPlayerRows(), now = Date.now(), sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
  var money = ps.map(function (p) { return p.money; }), med = econMedian(money);
  var sources = {};
  ps.forEach(function (p) { Object.keys(p.sources).forEach(function (k) { var s = sources[k] || (sources[k] = { total: 0, times: 0, people: 0, bests: [] }); s.total += p.sources[k].total; s.times += p.sources[k].times; if (p.sources[k].total) s.people++; if (p.sources[k].best) s.bests.push(p.sources[k].best); }); });
  var top = ps.slice().sort(function (a, b) { return b.money - a.money; }).slice(0, 5).map(function (p) { return { name: p.name, money: p.money, earned: p.earned, spent: p.spent }; });
  var flags = [];
  ps.forEach(function (p) {
    if (p.money >= WALLET_MAX * 0.9) flags.push({ name: p.name, why: '錢包快到上限（一百兆）' });
    else if (med > 0 && p.money > med * 10 && p.money > 100000) flags.push({ name: p.name, why: '錢是全站中位數的 ' + Math.round(p.money / med) + ' 倍' });
    Object.keys(p.sources).forEach(function (k) {
      var b = p.sources[k].best, mb = econMedian(sources[k].bests);
      if (sources[k].bests.length >= 3 && mb > 0 && b > mb * 4 && b > 20000) flags.push({ name: p.name, why: (ECON_NAMES[k] || k) + ' 一場賺 $' + Math.round(b) + '，是大家中位數的 ' + Math.round(b / mb) + ' 倍' });
    });
  });
  var earnedAll = sum(ps.map(function (p) { return p.earned; }));
  return {
    result: 'success', now: now,
    players: ps.length, active7: ps.filter(function (p) { return p.updated && now - p.updated < 7 * 864e5; }).length,
    active1: ps.filter(function (p) { return p.updated && now - p.updated < 864e5; }).length,
    money: sum(money), median: med, topRatio: med > 0 ? Math.round(Math.max.apply(null, money) / med * 10) / 10 : 0,
    earned: earnedAll, spent: sum(ps.map(function (p) { return p.spent; })),
    shopSpent: sum(ps.map(function (p) { return p.shopSpent; })), donated: sum(ps.map(function (p) { return p.donated; })), lit: sum(ps.map(function (p) { return p.lit; })),
    sources: Object.keys(sources).map(function (k) { return { key: k, name: ECON_NAMES[k] || k, total: sources[k].total, times: sources[k].times, people: sources[k].people, share: earnedAll ? Math.round(sources[k].total / earnedAll * 1000) / 10 : 0 }; })
      .sort(function (a, b) { return b.total - a.total; }),
    invest: ['stock', 'coin', 'sport', 'insure', 'island'].map(function (k) {   // 每一種全站總共賺賠、幾個人賺、幾個人賠
      var v = ps.map(function (p) { return p.inv[k]; });
      return { key: k, total: sum(v), win: v.filter(function (x) { return x > 0; }).length, lose: v.filter(function (x) { return x < 0; }).length };
    }),
    top: top, flags: flags.slice(0, 30)
  };
}
var ECON_NAMES = { xitou: '坐洗・泡', clean: '房務・淨', farm: '菜園・拔', wifi: '蹭・網', zaocan: '早餐・煎', ship: '貨運・航', dessert: '甜點・轉', stack: '疊・巢', mine: '礦坑・挖', fish: '魚缸・養',
  scratch: '刮刮樂', bonus: '紅包', caishen: '財神燈', insure: '保險', wish: '許願池', company: '公司・開', island: '小島收租', fair: '功德山廟會', steal: '前夫的外快', jubao: '聚寶盆', hongbao: '朋友的紅包', ginna: '囝仔・養' };

// 真人工資：照紀錄分頁算（跟 econReport 一樣，但只回傳、不寫「對帳」分頁）。{ days?: 30 }
function gaWage(input) {
  var days = Math.floor(Number(input.days) || 0);
  var r = econCompute(days > 0 ? days : 0);
  return { result: 'success', head: ECON_HEAD, rows: r.out, days: days };
}


// --- 公司・開（company.html，2026-11-26）：存檔、執行長增資、轉進錢包、加班費 ---
// 做法 C（使用者 2026-11-26 選的）：遊戲在手機上跑，存檔整份存在這裡；錢跨出公司的那一步（增資、轉進錢包、加班費）由後端一次做完。
// Saves 分頁：A created、B line_id、C game（'company'）、D rev（第幾版）、E updated、F data（存檔 JSON）、G meta（帳本 JSON）、H name、I stage、J earned（累計淨賺，排行榜用）。
// - rev：手機送存檔要帶「我是從第幾版改的」。後端已經有更新的版本（另一支手機存過）就回 conflict，附上後端那份，兩支手機不會互蓋。
// - 增資、轉進錢包、加班費要帶整份存檔，跟存檔同一次排隊做完：錢包和公司帳戶一起改、版本加一。舊版本來轉錢會被擋，不會重複領。
// - 賺錢速度：累計淨賺 E ＝ 公司帳戶 ＋ 轉出 − 增資 ＋ 搬家花掉的。E 減掉「加班費 × COMPANY_OT_K」（加班是用錢買時間）就是靠時間賺的，
//   不能超過 bank：bank 每小時加「當階最快速度 × COMPANY_RATE_K」，最多比上次多存 COMPANY_BANK_HOURS 小時（放著不玩不會一直累積）。
//   超過就不收這份存檔（回 rejected＋後端那份），帳本 flags 加一，admin 經濟體檢看得到。
// 規則的數字跟 assets/company-rules.js 的 STAGES 一樣（改那邊記得改這裡）。
var COMPANY_STAGES = [
  { seats: 3, base: 14.3, cost: 0, inject: 33000 },
  { seats: 5, base: 21.8, cost: 20000, inject: 110000 },
  { seats: 8, base: 33.8, cost: 350000, inject: 280000 },
  { seats: 12, base: 43.5, cost: 1300000, inject: 560000 },
  { seats: 20, base: 42.7, cost: 3300000, inject: 900000 }
];
var COMPANY_SAVE_MAX = 45000;     // 存檔最多幾個字（Sheet 一格最多五萬字）
var COMPANY_OPS_PER_HOUR = 1200;  // 一個玩家每小時最多幾次（手機有改過就 5 秒內存一次、沒改每分鐘一次）
var COMPANY_RATE_K = 3;           // 速度上限＝每人每分鐘基本價 × 3 分鐘案子的倍數 3.5 × 60 × 位子 × 這個（各種加成全開也到不了）
var COMPANY_BANK_HOURS = 24;      // 沒用到的額度最多留幾小時（最長的案子 12 小時，回來一次收也放得下）
var COMPANY_OT_K = 2;             // 加班費每 $1 給幾塊額度（加班做完的案子，淨賺最多大約是加班費的 1.7 倍）
var COMPANY_START_BANK = 5000;    // 新公司一開始的額度（教學案 $70）
// 灰色產業（2026-12-03 上線）：案子多三成，酒店再加營業時段三成、指名小費兩成五，速度上限放寬一點，正常玩不會被擋
var COMPANY_GRAY = { gang: 1, loan: 1, club: 1, host: 1 }, COMPANY_GRAY_K = 1.6;

// 存檔拆格（2026-12-08，小島家具上限 300 → 600）：一格最多五萬字，而且備份匯出成 .xlsx 時一格超過 32,767 字會被截斷，
//   所以存檔超過 SAVE_CHUNK 字就切段：第一段放 F 欄、其他段依序放 K～Z（SAVE_EXTRA_COL 起 SAVE_EXTRA_N 欄，公司・開、功德・山都沒用到）；
//   切段的每一格前後各加一個「~」（Sheet 才不會把「=…」「123」當公式、數字，也不會吃掉開頭結尾的空白），沒切段的照舊是原本的 JSON。
//   讀（saveJoin）：F 欄開頭是「~」就把 F、K、L…接起來；寫（saveSplit）：一定寫滿 F 和 K～Z，用不到的寫空字串（存檔變小以後才不會接到舊的尾巴）。讀寫都是一次整列
var SAVE_CHUNK = 32000, SAVE_EXTRA_COL = 11, SAVE_EXTRA_N = 16, SAVES_W = SAVE_EXTRA_COL + SAVE_EXTRA_N - 1;   // SAVES_W：一列讀寫到第幾欄（Z = 26）
function saveSplit(text) {
  var cells = []; for (var i = 0; i <= SAVE_EXTRA_N; i++) cells.push('');
  if (text.length <= SAVE_CHUNK) { cells[0] = text; return cells; }
  var n = Math.ceil(text.length / SAVE_CHUNK); if (n > SAVE_EXTRA_N + 1) throw new Error('存檔太大了（' + text.length + ' 字）');
  for (var k = 0; k < n; k++) cells[k] = '~' + text.slice(k * SAVE_CHUNK, (k + 1) * SAVE_CHUNK) + '~';
  return cells;   // [F, K, L, …, Z]
}
function saveJoin(v) {   // v：整列（至少 SAVES_W 欄）
  var f = v[5] == null ? '' : String(v[5]);
  if (f.charAt(0) !== '~') return f;
  var out = f.slice(1, -1);
  for (var i = SAVE_EXTRA_COL - 1; i < SAVES_W; i++) { var c = v[i] == null ? '' : String(v[i]); if (!c) break; out += c.slice(1, -1); }
  return out;
}

function savesSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Saves');
  if (!sheet) {
    sheet = ss.insertSheet('Saves');
    sheet.appendRow(_w1(['created', 'line_id', 'game', 'rev', 'updated', 'data', 'meta', 'name', 'stage', 'earned'], 'savesSheet'));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 2, 1000, 1).setNumberFormat('@');
  }
  if (sheet.getMaxColumns() < SAVES_W) sheet.insertColumnsAfter(sheet.getMaxColumns(), SAVES_W - sheet.getMaxColumns());   // 拆格要用到 Z 欄
  return sheet;
}

function findSave(lineId, game) {
  var sheet = savesSheet(), n = sheet.getLastRow() - 1;
  if (n < 1) return null;
  var keys = sheet.getRange(2, 2, n, 2).getValues()._rc('findSave');
  for (var i = 0; i < keys.length; i++) {
    if (String(keys[i][0]) !== lineId || String(keys[i][1]) !== game) continue;
    var row = i + 2, v = sheet.getRange(row, 1, 1, SAVES_W).getValues()._rc('findSave')[0], data = null, meta = {};   // 一次讀整列（存檔可能拆到 K～Z）
    try { data = JSON.parse(saveJoin(v) || 'null'); } catch (e) { }
    try { meta = JSON.parse(v[6] || '{}') || {}; } catch (e) { }
    return { row: row, rev: Number(v[3]) || 0, data: data, meta: meta, created: v[0] };
  }
  return null;
}

function writeSave(lineId, game, rec) {
  var sheet = savesSheet(), now = new Date(), d = rec.data || {};
  // A 欄成立時間：用帳本記的 meta.created（2026-11-30 修：以前每次存檔都被蓋成現在，排行榜的「第 N 天」永遠是 1）
  var made = rec.meta && rec.meta.created ? new Date(rec.meta.created) : (rec.created || now);
  var vals = [made, lineId, game, rec.rev, now, JSON.stringify(rec.data), JSON.stringify(rec.meta), String(d.name || ''), Number(d.stage) || 0, Math.round(rec.meta.E || 0)];
  if (rec.row) sheet.getRange(rec.row, 1, 1, 10).setValues(_wv([vals], 'writeSave'));
  else { sheet.appendRow(_w1(vals, 'writeSave')); rec.row = sheet.getLastRow(); sheet.getRange(rec.row, 2).setNumberFormat('@'); }
}

// 網頁送來的存檔：只檢查會影響錢的欄位，其他照存（畫面、員工、委託都在手機上算）
function cleanCompanySave(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  var text = JSON.stringify(s);
  if (text.length > COMPANY_SAVE_MAX) return { error: '存檔太大了（' + text.length + ' 字）' };
  if (cleanMoney(s.stage, 0, COMPANY_STAGES.length - 1) === null) return { error: '公司階段不對' };
  if (cleanMoney(s.acct, -WALLET_MAX, WALLET_MAX) === null) return { error: '公司帳戶的數字不對' };
  if (typeof s.name !== 'string' || !s.name.trim() || s.name.length > 24) return { error: '公司名字不對' };
  if (!Array.isArray(s.jobs) || !Array.isArray(s.staff)) return { error: '存檔格式不對' };
  return { save: JSON.parse(text) };
}

function companyRate(stage) {   // 每小時最多賺多少（寬鬆的上限）
  var st = COMPANY_STAGES[stage] || COMPANY_STAGES[0];
  return st.base * 3.5 * 60 * st.seats * COMPANY_RATE_K;
}
function companyMoves(stage) {  // 搬到這一階總共花掉多少
  var n = 0;
  for (var i = 1; i <= stage && i < COMPANY_STAGES.length; i++) n += COMPANY_STAGES[i].cost;
  return n;
}
// 增資還有多少本金沒拿回來（2026-12-23）：轉進錢包先算拿回本金、不算賺，超過的才進 earned.company。meta.back＝已經拿回的本金。
// 以前的公司沒有 back：之前轉出去的當作先還本金（那些已經整筆算進「賺過」了，不回頭改，也不會再多算一次）
function companyOwe(m) {
  if (m.back === undefined) m.back = Math.min(m.inj || 0, m.out || 0);
  return Math.max(0, (m.inj || 0) - m.back);
}
function companyEarned(save, meta) { return save.acct + (meta.out || 0) - (meta.inj || 0) + companyMoves(save.stage); }

function companyGuard(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache();
  var key = 'company:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= COMPANY_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時跑公司太多次了，休息一下' } };
  cache.put(key, String(n + 1), 3600);
  return { lineId: lineId };
}

function companyOut(rec, extra) {
  var out = { result: 'success', save: rec ? rec.data : null, rev: rec ? rec.rev : 0, now: Date.now() };
  if (rec && rec.meta) { out.inject = { d: rec.meta.injD || '', amt: rec.meta.injAmt || 0 }; out.ledger = { inj: rec.meta.inj || 0, out: rec.meta.out || 0, ot: rec.meta.ot || 0, owe: companyOwe(rec.meta) }; }   // ledger：會員中心錢包的帳用
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}

// 收一份新的存檔（還沒寫進 Sheet）：版本對不上回 conflict、賺太快回 rejected，都附上後端那份
function companyAccept(lineId, input) {
  var c = cleanCompanySave(input.save);
  if (!c) return { fail: { result: 'error', error: '存檔格式不對' } };
  if (c.error) return { fail: { result: 'error', error: c.error } };
  var save = c.save, rec = findSave(lineId, 'company'), rev = cleanMoney(input.rev, 0, 1e9), now = Date.now();
  if (rev === null) return { fail: { result: 'error', error: '版本號不對' } };
  if (!rec) {
    if (rev !== 0) return { fail: companyOut(null, { result: 'conflict' }) };   // 後端沒有這家公司（被主人刪了？）：手機重新開
    rec = { row: 0, rev: 0, created: new Date(), data: null,
      meta: { created: now, at: now, bank: COMPANY_START_BANK, Et: 0, E: 0, ot: 0, out: 0, inj: 0, stage: 0, injD: '', injAmt: 0, flags: 0 } };
  } else if (rev !== rec.rev) {
    return { fail: companyOut(rec, { result: 'conflict' }) };
  }
  var m = rec.meta, r = companyRate(m.stage || 0) * (COMPANY_GRAY[save.ind] ? COMPANY_GRAY_K : 1);
  var hours = Math.max(0, Math.min(COMPANY_BANK_HOURS, (now - (m.at || now)) / 3600000));
  m.bank = Math.min((m.bank || 0) + r * hours, (m.Et || 0) + r * COMPANY_BANK_HOURS);
  m.at = now;
  var E = companyEarned(save, m), Et = E - (m.ot || 0) * COMPANY_OT_K;
  if (Et > m.bank + 1000) {
    m.flags = (m.flags || 0) + 1; m.flagAt = now; m.flagOver = Math.round(Et - m.bank);
    if (rec.row) writeSave(lineId, 'company', rec);
    return { fail: rec.row ? companyOut(rec, { result: 'rejected' }) : { result: 'error', error: '新公司的帳不對' } };
  }
  m.Et = Et; m.E = E; m.stage = save.stage;
  rec.data = save; rec.rev = (rec.rev || 0) + 1;
  return { rec: rec };
}

// 讀存檔（打開頁面時）。沒有公司回 save: null
function companyLoad(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  var founder = PropertiesService.getScriptProperties().getProperty('COMPANY_FOUNDER') || '';
  return companyOut(findSave(g.lineId, 'company'), { founder: !!founder && founder === g.lineId });   // 創始執行長：公司頁只有他寫「創始執行長」，其他人寫「執行長」
}

// 存檔：{ save, rev }
function companySave(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  return withLock(function () {
    var a = companyAccept(g.lineId, input);
    if (a.fail) return a.fail;
    writeSave(g.lineId, 'company', a.rec);
    return companyOut(a.rec);
  });
}

// 執行長增資：錢包 → 公司帳戶。{ save, rev, amount }，每天（台灣日期）最多當階的 inject
function companyInject(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  var amount = cleanMoney(input.amount, 1, WALLET_MAX);
  if (amount === null) return { result: 'error', error: '金額不對' };
  return withLock(function () {
    var a = companyAccept(g.lineId, input);
    if (a.fail) return a.fail;
    var rec = a.rec, m = rec.meta, s = rec.data, day = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
    if (m.injD !== day) { m.injD = day; m.injAmt = 0; }
    var left = COMPANY_STAGES[s.stage].inject - m.injAmt;
    if (amount > left) return { result: 'error', error: left > 0 ? '今天只能再增資 $' + left : '今天的增資額度用完了' };
    var p = findPlayer(g.lineId);
    if (!p) return { result: 'unauthorized' };
    if (p.money < amount) return { result: 'error', error: '錢包不夠' };
    p.money -= amount;          // 搬錢，不算花掉（跟保險一樣不加 spent）
    companyOwe(m);              // 以前的公司先補好 back，再加這次的本金
    s.acct += amount; m.inj = (m.inj || 0) + amount; m.injAmt += amount;
    s.inject = { d: day, amt: m.injAmt };
    m.E = companyEarned(s, m);  // 帳戶和增資一起加，累計淨賺不變
    writeWallet(p);
    writeSave(g.lineId, 'company', rec);
    return companyOut(rec, { wallet: walletView(p), amount: amount });
  });
}

// 轉進錢包：公司帳戶 → 錢包。{ save, rev, amount }。先拿回增資的本金（不算賺），超過的算在錢包的 earned.company（2026-12-23，以前整筆都算賺）
function companyCashOut(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  var amount = cleanMoney(input.amount, 1, WALLET_MAX);
  if (amount === null) return { result: 'error', error: '金額不對' };
  return withLock(function () {
    var a = companyAccept(g.lineId, input);
    if (a.fail) return a.fail;
    var rec = a.rec, m = rec.meta, s = rec.data;
    if (amount > s.acct) return { result: 'error', error: '公司帳戶沒有那麼多' };
    var p = findPlayer(g.lineId);
    if (!p) return { result: 'unauthorized' };
    var back = Math.min(amount, companyOwe(m)), profit = amount - back;
    s.acct -= amount; m.out = (m.out || 0) + amount; m.back += back;
    m.E = companyEarned(s, m);
    p.money = Math.min(WALLET_MAX, p.money + amount);
    p.earned = addEarned(p.earned, { company: { times: 1, total: profit, best: profit } });
    writeWallet(p);
    writeSave(g.lineId, 'company', rec);
    return companyOut(rec, { wallet: walletView(p), amount: amount });
  });
}

// 用錢包付的東西（簽約金、換一批應徵、訓練、設備、廣告）：{ save（已經把買到的東西放進去了）, rev, amount, what }
// 跟存檔同一次做完：錢包扣錢、存檔（有新員工、新設備…）一起寫進去，不會「錢扣了、東西沒了」（2026-11-26 使用者：A 手機請了人，B 手機沒看到又請一次，錢扣兩份、人都不見）
function companyPay(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  var amount = cleanMoney(input.amount, 1, WALLET_MAX);
  if (amount === null) return { result: 'error', error: '金額不對' };
  return withLock(function () {
    var a = companyAccept(g.lineId, input);
    if (a.fail) return a.fail;
    var rec = a.rec, s = rec.data;
    var p = findPlayer(g.lineId);
    if (!p) return { result: 'unauthorized' };
    if (p.money < amount) return { result: 'error', error: '錢包不夠' };
    p.money -= amount; p.spent += amount;
    s.paid = (s.paid || 0) + amount;
    writeWallet(p);
    writeSave(g.lineId, 'company', rec);
    return companyOut(rec, { wallet: walletView(p), amount: amount });
  });
}

// 加班費：錢包付那件案子還沒做完的那部分（最少一成），案子馬上做完。{ save, rev, job: 案子 id }
function companyOvertime(input) {
  var g = companyGuard(input);
  if (g.error) return g.error;
  return withLock(function () {
    var a = companyAccept(g.lineId, input);
    if (a.fail) return a.fail;
    var rec = a.rec, m = rec.meta, s = rec.data, id = String(input.job || ''), j = null;
    for (var i = 0; i < s.jobs.length; i++) if (s.jobs[i] && s.jobs[i].id === id) j = s.jobs[i];
    if (!j || j.fin) return { result: 'error', error: '這件已經做完了' };
    var st = COMPANY_STAGES[s.stage], gross = cleanMoney(j.c && j.c.gross, 1, Math.ceil(st.base * 720 * st.seats * 3 / 0.7));
    if (gross === null) return { result: 'error', error: '這件的價錢不對' };
    // 剩下多少就付多少（2026-11-27）：案子的錢 × 還沒做完的比例（用後端的時間），最少一成、進位到十塊，不超過案子的錢。跟 assets/company-rules.js 的 overtimePrice 一樣
    var span = Math.max(1, Number(j.end) - Number(j.start)), left = Math.min(1, Math.max(0, (Number(j.end) - Date.now()) / span));
    if (!isFinite(left)) left = 1;
    var price = Math.min(gross, Math.max(10, Math.ceil(gross * Math.max(0.1, left) / 10) * 10));
    var p = findPlayer(g.lineId);
    if (!p) return { result: 'unauthorized' };
    if (p.money < price) return { result: 'error', error: '錢包不夠' };
    p.money -= price; p.spent += price;
    m.ot = (m.ot || 0) + price; s.paid = (s.paid || 0) + price;
    j.end = Date.now();
    writeWallet(p);
    writeSave(g.lineId, 'company', rec);
    return companyOut(rec, { wallet: walletView(p), job: id, price: price });
  });
}

// 公司・榜（2026-11-26）：Saves 裡每家公司的名字、現在第幾階、累計淨賺（J 欄，扣完薪水；增資、轉出不算，搬家花掉的照算）、開幾天了
// 許願「創一家公司」的人（指令碼屬性 COMPANY_FOUNDER，LINE 代號）多一個 founder，排行榜寫「創始執行長」
function companyPaid(json) {   // 存檔裡記的「用錢包付了多少」（花錢・榜拆開用，只影響怎麼分類）
  try { var d = JSON.parse(json || '{}'); var n = Number(d && d.paid); return isFinite(n) && n > 0 ? Math.round(n) : 0; } catch (e) { return 0; }
}
function companyBoard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Saves'), out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  var founder = PropertiesService.getScriptProperties().getProperty('COMPANY_FOUNDER') || '';
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues()._rc('companyBoard'), now = Date.now();
  rows.forEach(function (r) {
    var id = String(r[1] || '');
    if (!id || String(r[2]) !== 'company' || !String(r[7] || '').trim()) return;
    var meta = {}; try { meta = JSON.parse(r[6] || '{}') || {}; } catch (e) { }
    var d = {}; try { d = JSON.parse(r[5] || '{}') || {}; } catch (e) { }
    var ind = /^[a-z]{2,10}$/.test(String(d.ind || '')) ? String(d.ind) : 'design';   // 產業（2026-12-02 使用者：排行榜要顯示產業）；舊存檔沒有就是設計工作室
    var t = Number(meta.created) || (r[0] instanceof Date ? r[0].getTime() : Date.parse(r[0]));   // 成立時間看帳本（A 欄以前會被蓋掉）
    out[id] = { name: String(r[7]).replace(/^'/, '').slice(0, 24), stage: Math.max(0, Math.min(COMPANY_STAGES.length - 1, Number(r[8]) || 0)),
      earned: Math.max(0, Math.round(Number(r[9]) || 0)), days: isFinite(t) ? Math.floor((now - t) / 864e5) + 1 : 1, founder: !!founder && id === founder, paid: isFinite(Number(d.paid)) && Number(d.paid) > 0 ? Math.round(Number(d.paid)) : 0, ind: ind };
  });
  return out;
}

// admin 後台「玩家」：把某個玩家設成公司・開的創始執行長（只有一位；key 空的就是取消）。許了這個願的人不一定在許願池裡，所以直接在後台點人
function gaFounderSet(input) {
  var key = String(input.key || ''), props = PropertiesService.getScriptProperties();
  if (!key) props.deleteProperty('COMPANY_FOUNDER');
  else {
    var who = null;
    gaPlayerRows().forEach(function (p) { if (p.key === key) who = p; });
    if (!who) return { result: 'error', error: '找不到這個玩家' };
    props.setProperty('COMPANY_FOUNDER', who.lineId);
  }
  CacheService.getScriptCache().remove(BOARD_CACHE_KEY);   // 排行榜下次打開就重算
  return gaPlayers();
}

// 在編輯器選這個按「執行」：從許願池找「創一家公司、當執行長」那個願，把許願的人記成創始執行長（指令碼屬性 COMPANY_FOUNDER）。
// 找到不只一個就不改，把每個都列出來：再到「專案設定 → 指令碼屬性」把 COMPANY_FOUNDER 填成那一行的 line_id。
function setCompanyFounder() {
  var hits = readWishes().filter(function (w) { return /公司/.test(w.text) && /執行長|CEO/i.test(w.text) && w.lineId; });
  hits.forEach(function (w) { Logger.log(w.at + '　' + w.id + '　line_id=' + w.lineId + '　' + w.text); });
  if (hits.length !== 1) { Logger.log(hits.length ? '找到 ' + hits.length + ' 個，請自己把 COMPANY_FOUNDER 填成其中一個 line_id' : '沒找到這個願'); return; }
  PropertiesService.getScriptProperties().setProperty('COMPANY_FOUNDER', hits[0].lineId);
  CacheService.getScriptCache().remove(BOARD_CACHE_KEY);
  Logger.log('創始執行長設好了（排行榜最多五分鐘後更新）');
}

// --- 我的小島（xiaodao.html，2026-12-01）：存檔、照規則買賣、收租、身價・榜 ---
// 做法：規則整份放在另一個檔案 XiaodaoRules.gs（tools/xiaodao/rules_to_gas.sh 從 assets/xiaodao-rules.js 抄的，網頁跟後端同一份）。
// 網頁每做一件事（買地、蓋、買車、停車、擺家具、扭蛋…）都送到這裡，後端照同一份規則再做一次、從真的錢包扣錢；手機只是先畫出來給你看。
// 所以存檔不用驗算：網頁送的只有「做什麼」，存檔永遠是後端做出來的。扭蛋的亂數也在這裡擲。
// Saves 分頁同一張（game = 'xiaodao'）：D rev、F data（存檔）、G meta（{ created, rent: { 設施: { at, bank } }, paid 用錢包買了多少, rentGot 收過多少租,
//   worth, tier, plots, house }）、I 島第幾級、J 身價（排行榜用）。
// 收租：每個設施各自的金庫，最多存 12 小時；每次動作、讀存檔之前先照「動作前」的設施和停的車結算到現在（後端的時鐘）。
var ISLAND_OPS_PER_HOUR = 1500;   // 一個玩家每小時最多幾次（擺家具會一直送）
var ISLAND_ACTS_MAX = 40;         // 一次最多送幾個動作
var ISLAND_SAVE_MAX = SAVE_CHUNK * (SAVE_EXTRA_N + 1);   // 存檔最多幾個字：拆成 F＋K～Z 十七格，每格 32,000 字，約 54 萬字（2026-12-08 以前一格 45,000；家具上限 600 件＋每間 5 格佈置存滿實測約 22 萬字）
// 度假村（2026-12-07，第六個設施，規則在 XiaodaoRules.gs 的 FAC.resort）：還沒開放。關著的時候只有指令碼屬性 VISIT_TESTERS 名單的人蓋得了（拜訪小島的試玩名單）；
//   開放時改 true、重新部署，網頁 xiaodao.html 的 RESORT_OPEN 一起改。蓋好的照常收租、算身價、前夫偷得到
var RESORT_OPEN = false;
function resortAllowed(lineId) { return RESORT_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 夜市（2026-12-22，第七個設施，規則 FAC.yeshi，要先有度假村第三階）：還沒開放。開放時改 true，網頁 xiaodao.html 的 YESHI_OPEN 一起改；度假村（RESORT_OPEN）要先開或一起開
var YESHI_OPEN = false;
function yeshiAllowed(lineId) { return YESHI_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 家的陸「三層豪宅」、柒「山海莊園」（2026-12-08，企劃 docs/plans/jiayuan/mansion/mansion.md）：HOUSE_OPEN_MAX 是所有人最高能蓋到家的第幾階（2026-12-09 使用者：柒先緩緩，先準備陸）。
//   5：陸、柒都關；6：陸開、柒關；7：柒也開；8：捌「客滿莊園」也開（2026-12-16 做好、2026-12-27 開放）。指令碼屬性 VISIT_TESTERS（逗號分隔的玩家代號）名單裡的人一路到 8。網頁 xiaodao.html 的 HOUSE_OPEN_MAX 要一樣。
//   規則 setHouseMax()：FAC.house.closedFrom、電梯外觀後面十款（跟陸）、陸的家具和地板壁紙（m6）、柒的（m7，例如苔庭）。已經蓋到、買到的照常收租、算身價、擺
var HOUSE_OPEN_MAX = 8;   // 2026-12-10 18:06 陸開；2026-12-18 19:49 使用者說「上線」：柒也開；2026-12-27 使用者說「一起上線」：捌也開
//   2026-12-18：玖「望樓宅邸」、拾「絆・大宅」接進遊戲（還沒開放），試玩名單的人一路到 10（陸那一級島、m9／m10 的家具跟著開）。一般人照舊 HOUSE_OPEN_MAX。
function houseMaxFor(lineId) { return visitTesters().indexOf(playerKey(lineId)) >= 0 ? 10 : HOUSE_OPEN_MAX; }
// 屏風一批（2026-12-07，規則 XiaodaoRules.gs 的 FURN 裡帶 screen: 1）：2026-12-08 15:57 使用者說「上線」開賣；改 false 就只有 VISIT_TESTERS 名單的人買得到，網頁 xiaodao.html 的 SCREEN_ON 一起改。已經買了的照常擺
var SCREEN_OPEN = true;
// 雇員（2026-12-11，規則 XiaodaoRules.gs 的 FURN 裡帶 staff: 1，跟著開的家具帶 staffGear: 1）：2026-12-17 使用者說上線（「我想上 僱員」）；改 false 就只有 VISIT_TESTERS 名單的人買得到，網頁 xiaodao.html 的 STAFF_ON 一起改。已經買了的照常擺
var STAFF_OPEN = true;
function staffAllowed(lineId) { return STAFF_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
function screenAllowed(lineId) { return SCREEN_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 寵物（2026-12-23，規則 PETS）：還沒開放，只有 VISIT_TESTERS 名單的人能領養；使用者說「上線」改 true，網頁 xiaodao.html 的 PETS_ON 一起改。已經養的照常
var PETS_OPEN = false;
function petsAllowed(lineId) { return PETS_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 第二批衣服 20 款（2026-12-23，規則 CLOTH 裡帶 cloth2: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 CLOTH2_ON 一起改
var CLOTH2_OPEN = false;
function cloth2Allowed(lineId) { return CLOTH2_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 小人「照鏡子」（2026-12-24，規則 LOOK、MIRROR_KEYS：動作 me、looksave、lookname、lookdel，42 款新衣服，25 樣配件 buya、sella）：還沒開放，只有 VISIT_TESTERS 名單的人能用、買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 MIRROR_ON 晚一點再改（後端先上）
var MIRROR_OPEN = false;
function mirrorAllowed(lineId) { return MIRROR_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 柑仔店家具（2026-12-26，規則裡 gama: 1 的 14 件）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 GAMA_ON 一起改（後端先）
var GAMA_OPEN = false;
function gamaAllowed(lineId) { return GAMA_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 陶藝工作室（2026-12-26，規則裡 pottery: 1 的 14 件家具、地板和壁紙各一款）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 POTTERY_ON 晚一點再改
var POTTERY_OPEN = false;
function potteryAllowed(lineId) { return POTTERY_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 家庭美髮（2026-12-26，規則裡 salon: 1 的 14 件家具、地板壁紙各 2 款）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 SALON_ON 一起改（後端先）
var SALON_OPEN = false;
function salonAllowed(lineId) { return SALON_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 末班車（2026-12-26，規則裡 train: 1 的 14 件家具、地板壁紙各 2 款）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 TRAIN_ON 一起改（後端先）
var TRAIN_OPEN = false;
function trainAllowed(lineId) { return TRAIN_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 雪山鐵皮屋（2026-12-26，規則裡 hut: 1 的 14 件家具、地板壁紙各一款）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 HUT_ON 一起改（後端先）
var HUT_OPEN = false;
function hutAllowed(lineId) { return HUT_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 打烊後的水族館（2026-12-26，規則裡 aqua: 1 的 14 件家具、地板壁紙各一款）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 AQUA_ON 一起改（後端先）
var AQUA_OPEN = false;
function aquaAllowed(lineId) { return AQUA_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 被爐（2026-12-26，規則裡 kotatsu: 1 的 1 件家具）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 KOTATSU_ON 一起改（後端先）
var KOTATSU_OPEN = false;
function kotatsuAllowed(lineId) { return KOTATSU_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 春夏衣服（2026-12-26，規則 MIRROR_CLOTH 裡帶 summer: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 SUMMER_ON 晚一點再改
var SUMMER_OPEN = false;
function summerAllowed(lineId) { return SUMMER_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 打工制服 10 套、帽子 3 頂（2026-12-26，規則 MIRROR_CLOTH、ACC 裡帶 uniform: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 UNIFORM_ON 晚一點再改。已經買了的照常穿、照常賣
var UNIFORM_OPEN = false;
function uniformAllowed(lineId) { return UNIFORM_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 睡衣和居家服 10 套、配件 4 樣（2026-12-26，規則 MIRROR_CLOTH、ACC 裡帶 pajama: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 PAJAMA_ON 晚一點再改。已經買了的照常穿、照常賣
var PAJAMA_OPEN = false;
function pajamaAllowed(lineId) { return PAJAMA_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 晚宴・走紅毯 10 套、配件 4 樣（2026-12-26，規則 MIRROR_CLOTH、ACC 裡帶 gala: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 GALA_ON 晚一點再改。已經買了的照常穿、照常賣
var GALA_OPEN = false;
function galaAllowed(lineId) { return GALA_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 秋冬衣服、配件（2026-12-26，規則 MIRROR_CLOTH、ACC 裡帶 winter: 1）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 WINTER_ON 晚一點再改。已經買了的照常穿、照常賣
var WINTER_OPEN = false;
function winterAllowed(lineId) { return WINTER_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 第二批髮型十款、染髮（2026-12-26，規則 LOOK.closed2）：還沒開放，只有 VISIT_TESTERS 名單的人換得到，免費；使用者說「上線」改 true（照鏡子要先開），網頁 xiaodao.html 的 HAIR2_ON 晚一點再改
var HAIR2_OPEN = false;
function hair2Allowed(lineId) { return HAIR2_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 情人節系列（2026-12-25，規則裡 season: 'valentine' 的 21 件家具、2 款地板、2 款壁紙，每年 2/1～2/20）：還沒開放，只有 VISIT_TESTERS 名單的人在檔期內買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 VALENTINE_ON 一起改。已經買了的照常擺
var VALENTINE_OPEN = false;
function valentineAllowed(lineId) { return VALENTINE_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 尾牙系列（2026-12-26，規則裡 season: 'weiya' 的家具，每年 1/10～1/31）：還沒開放，只有 VISIT_TESTERS 名單的人在檔期內買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 WEIYA_ON 一起改
var WEIYA_OPEN = false;
function weiyaAllowed(lineId) { return WEIYA_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 停電的晚上・家具（2026-12-26，規則裡 blackout: 1 的 12 件）：還沒開放，只有 VISIT_TESTERS 名單的人買得到；使用者說「上線」改 true，網頁 xiaodao.html 的 BLACKOUT_ON 一起改（後端先）
var BLACKOUT_OPEN = false;
function blackoutAllowed(lineId) { return BLACKOUT_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 佈置的「全部收回」（2026-12-18，規則的 clear 動作，一次把一間的家具收回倉庫）：還沒開放，只有 VISIT_TESTERS 名單的人用得了；使用者說「上線」改 true，網頁 xiaodao.html 的 CLEAR_ON 一起改
var CLEAR_OPEN = true;   // 2026-12-18 22:39 使用者說「上線」
function clearAllowed(lineId) { return CLEAR_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }

function islandGuard(input) {
  if (typeof XiaodaoRules === 'undefined') return { error: { result: 'error', error: '後端還沒有小島的規則（XiaodaoRules.gs）' } };
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var cache = CacheService.getScriptCache();
  var key = 'island:' + lineId + ':' + Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  var n = Number(cache.get(key) || 0);
  if (n >= ISLAND_OPS_PER_HOUR) return { error: { result: 'error', error: '這小時在島上忙太多次了，休息一下' } };
  cache.put(key, String(n + 1), 3600);
  return { lineId: lineId };
}

// 存檔都是後端自己寫的：寫進去的時候已經用這一版規則整理過，帳本記 tidy＝「規則版本:存檔版本號」；讀出來對得上就直接用，不用再把整座島的家具檢查一遍
// （2026-12-22，1000 件的島檢查一遍要三十幾毫秒，新後端免費版一次只有 10 毫秒）。規則改版、舊程式寫的、小日記剛被寫過的都對不上，照舊整份整理。
function islandTidyKey(rev) { return typeof XIAODAO_RULES_VER === 'undefined' || !XIAODAO_RULES_VER ? '' : XIAODAO_RULES_VER + ':' + (Number(rev) || 0); }
function islandTidy(rec) {
  var R = XiaodaoRules, key = islandTidyKey(rec.rev);
  return R.trust && key && (rec.meta || {}).tidy === key ? R.trust(rec.data) : R.clean(rec.data);
}

function islandRec(lineId) {
  var R = XiaodaoRules, rec = findSave(lineId, 'xiaodao'), now = Date.now();
  if (!rec) return { row: 0, rev: 0, created: new Date(), data: R.fresh(), meta: { created: now, rent: {}, paid: 0, rentGot: 0 } };
  rec.meta = rec.meta || {};
  rec.data = islandTidy(rec);
  if (!rec.meta.rent) rec.meta.rent = {};
  return rec;
}

function writeIsland(lineId, rec) {
  var R = XiaodaoRules, s = rec.data, m = rec.meta, house = R.level(s, 'house');
  m.worth = R.worth(s); m.tier = R.tierOf(s); m.plots = R.island(s).plots.length; m.house = house ? R.FAC.house.levels[house - 1] : '';
  var tidy = R.isTidy && R.isTidy(s) ? islandTidyKey(rec.rev) : ''; if (tidy) m.tidy = tidy; else delete m.tidy;
  var text = JSON.stringify(s);
  if (text.length > ISLAND_SAVE_MAX) throw new Error('小島的存檔太大了（' + text.length + ' 字）');
  var sheet = savesSheet(), now = new Date(), made = m.created ? new Date(m.created) : (rec.created || now);
  var cells = saveSplit(text), vals = [made, lineId, 'xiaodao', rec.rev, now, cells[0], JSON.stringify(m), '', m.tier, Math.round(m.worth)].concat(cells.slice(1));   // 拆格：F＋K～Z 一次寫整列，用不到的寫空字串
  if (rec.row) sheet.getRange(rec.row, 1, 1, SAVES_W).setValues(_wv([vals], 'writeIsland'));
  else { sheet.appendRow(_w1(vals, 'writeIsland')); rec.row = sheet.getLastRow(); sheet.getRange(rec.row, 2).setNumberFormat('@'); }
}

function islandOut(rec, extra) {
  var out = { result: 'success', save: rec.data, rev: rec.rev, now: Date.now(), rent: rec.meta.rent || {}, rulesVer: typeof XIAODAO_RULES_VER === 'undefined' ? '' : XIAODAO_RULES_VER,
    ledger: { paid: rec.meta.paid || 0, rentGot: rec.meta.rentGot || 0 }, trace: rec.meta.trace || {} };   // trace：被前夫摸過的設施（{ 設施: 時間 }），收一次那個設施的租就擦掉
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}

// 讀存檔（打開頁面時）。還沒有島：回一座新的（還沒寫進 Sheet，第一次做事才寫）
function islandLoad(input) {
  var g = islandGuard(input);
  if (g.error) return g.error;
  var p = findPlayer(g.lineId);
  if (!p) return { result: 'unauthorized' };
  var rec = islandRec(g.lineId);
  if (!rec.row) {   // 第一次來：先把新的島寫進去（送的帳篷從現在開始收租）
    var made = withLock(function () { var r2 = islandRec(g.lineId); if (!r2.row) { r2.meta.rent = XiaodaoRules.rentSettle({}, r2.data, Date.now()); writeIsland(g.lineId, r2); } return r2; });
    if (made && made.result) return made;
    rec = made;
  }
  rec.meta.rent = XiaodaoRules.rentSettle(rec.meta.rent, rec.data, Date.now());   // 只是給網頁看，不寫回去
  var ir = isleRec(g.lineId);   // 功德・山（2026-12-02）：小島家後面的山坡要畫它蓋到第幾階、今天辦過廟會沒
  // key：自己的玩家代號（拜訪小島「寄船票給朋友」的連結用，2026-12-05）；不是 LINE 代號
  var book = null; try { book = visitAllowed(g.lineId) ? visitSummary(playerKey(g.lineId)) : null; } catch (e) { }
  if (book) { try { book.stolen = stealSummary(playerKey(g.lineId)); } catch (e) { } }   // 前夫的備份鑰匙（2026-12-07）：最近被摸走的（時間、金額、設施），沒有是誰   // 訪客簿（2026-12-05）：家門口「訪客簿」的紅點、好想住幾個；拜訪小島沒開放、不在試玩名單就不給
  return islandOut(rec, { key: playerKey(g.lineId), book: book, wallet: walletView(p), isle: { built: ir.data.built, fairToday: ir.meta.fair === wishDay(), eligible: isleEligible(p) } });   // eligible：功德位階（2026-12-02g，小島知道能不能擴建）
}

// 做事：{ acts: [動作…], rev }。動作照 XiaodaoRules.apply 的格式；另外 { t: 'rent', k } 收某個設施的租。
// 一個一個照順序做，做到不行的那一個就停（前面做好的照樣存），回 { results: [每個動作的結果], stop: 第幾個停下來、err }。
// rev 不是後端現在的版本（另一支手機動過）→ conflict，附上後端那份，這次一個都不做。
function islandAct(input) {
  var g = islandGuard(input);
  if (g.error) return g.error;
  var acts = input.acts;
  if (!Array.isArray(acts) || !acts.length || acts.length > ISLAND_ACTS_MAX) return { result: 'error', error: '動作的格式不對' };
  var rev = cleanMoney(input.rev, 0, 1e9);
  if (rev === null) return { result: 'error', error: '版本號不對' };
  return withLock(function () {
    var R = XiaodaoRules, rec = islandRec(g.lineId), m = rec.meta, now = Date.now();
    var p = findPlayer(g.lineId);
    if (!p) return { result: 'unauthorized' };
    if (rev !== rec.rev) { m.rent = R.rentSettle(m.rent, rec.data, now); return islandOut(rec, { result: 'conflict', wallet: walletView(p) }); }
    if (R.FAC.resort) R.FAC.resort.closed = !resortAllowed(g.lineId);
    if (R.FAC.yeshi) R.FAC.yeshi.closed = !yeshiAllowed(g.lineId);
    var houseMax = R.setHouseMax(houseMaxFor(g.lineId));   // 家最高開放到第幾階（2026-12-09）：closedFrom、電梯外觀後面十款、陸柒的家具和地板壁紙
    { var scrShut = !screenAllowed(g.lineId); R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].screen) R.FURN[k].closed = scrShut; }); }
    { var stShut = !staffAllowed(g.lineId); R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].staff || R.FURN[k].staffGear) R.FURN[k].closed = stShut; }); }
    R.shutSeason('weiya', !weiyaAllowed(g.lineId));   // 尾牙還沒開放
    R.shutSeason('valentine', !valentineAllowed(g.lineId));   // 情人節還沒開放：買不到（檔期另外看 seasonOpen）
    { var ptShut = petsAllowed(g.lineId) ? 0 : 1; R.PET.closed = ptShut; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].petgear) R.FURN[k].closed = ptShut; }); }   // 寵物、寵物用品（2026-12-26）同一個開關
    { var boShut = blackoutAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].blackout) R.FURN[k].closed = boShut; }); }   // 停電的家具（2026-12-26）
    { var c2Shut = !cloth2Allowed(g.lineId); R.CLOTH_KEYS.forEach(function (k) { if (R.CLOTH[k].cloth2) R.CLOTH[k].closed = c2Shut; }); }
    { var gmShut = gamaAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].gama) R.FURN[k].closed = gmShut; }); }   // 柑仔店家具（2026-12-26）
    R.shutPottery(!potteryAllowed(g.lineId));   // 陶藝工作室（2026-12-26）
    { var slShut = salonAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].salon) R.FURN[k].closed = slShut; }); [R.FLOORS, R.PAPERS].forEach(function (L) { L.forEach(function (q) { if (q.salon) q.closed = slShut; }); }); }   // 家庭美髮（2026-12-26）
    { var ktShut = kotatsuAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].kotatsu) R.FURN[k].closed = ktShut; }); }   // 被爐（2026-12-26）
    { var tnShut = trainAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].train) R.FURN[k].closed = tnShut; }); [R.FLOORS, R.PAPERS].forEach(function (L) { L.forEach(function (q) { if (q.train) q.closed = tnShut; }); }); }   // 末班車（2026-12-26）
    { var htShut = hutAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].hut) R.FURN[k].closed = htShut; }); [R.FLOORS, R.PAPERS].forEach(function (L) { L.forEach(function (q) { if (q.hut) q.closed = htShut; }); }); }   // 雪山鐵皮屋（2026-12-26）
    { var aqShut = aquaAllowed(g.lineId) ? 0 : 1; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].aqua) R.FURN[k].closed = aqShut; }); [R.FLOORS, R.PAPERS].forEach(function (L) { L.forEach(function (q) { if (q.aqua) q.closed = aqShut; }); }); }   // 打烊後的水族館（2026-12-26）
    { var mirShut = mirrorAllowed(g.lineId) ? 0 : 1; R.LOOK.closed = mirShut; R.LOOK.closed2 = hair2Allowed(g.lineId) ? 0 : 1; var suShut = mirShut || !summerAllowed(g.lineId) ? 1 : 0, wiShut = mirShut || !winterAllowed(g.lineId) ? 1 : 0; R.MIRROR_KEYS.forEach(function (k) { R.CLOTH[k].closed = R.CLOTH[k].summer ? suShut : R.CLOTH[k].winter ? wiShut : mirShut; }); R.ACC_KEYS.forEach(function (k) { if (R.ACC[k].winter) R.ACC[k].closed = wiShut; }); }   // 春夏、秋冬衣服：照鏡子開了、SUMMER_OPEN（WINTER_OPEN）也開了才買得到
    { var unShut = mirrorAllowed(g.lineId) && uniformAllowed(g.lineId) ? 0 : 1; R.MIRROR_KEYS.forEach(function (k) { if (R.CLOTH[k].uniform) R.CLOTH[k].closed = unShut; }); R.ACC_KEYS.forEach(function (k) { if (R.ACC[k].uniform) R.ACC[k].closed = unShut; }); }   // 打工制服：照鏡子開了、UNIFORM_OPEN 也開了才買得到
    { var pjShut = mirrorAllowed(g.lineId) && pajamaAllowed(g.lineId) ? 0 : 1; R.MIRROR_KEYS.forEach(function (k) { if (R.CLOTH[k].pajama) R.CLOTH[k].closed = pjShut; }); R.ACC_KEYS.forEach(function (k) { if (R.ACC[k].pajama) R.ACC[k].closed = pjShut; }); }   // 睡衣和居家服：照鏡子開了、PAJAMA_OPEN 也開了才買得到
    { var gaShut = mirrorAllowed(g.lineId) && galaAllowed(g.lineId) ? 0 : 1; R.MIRROR_KEYS.forEach(function (k) { if (R.CLOTH[k].gala) R.CLOTH[k].closed = gaShut; }); R.ACC_KEYS.forEach(function (k) { if (R.ACC[k].gala) R.ACC[k].closed = gaShut; }); }   // 晚宴・走紅毯：照鏡子開了、GALA_OPEN 也開了才買得到
    { var s3Shut = visitTesters().indexOf(playerKey(g.lineId)) < 0; R.FURN_KEYS.forEach(function (k) { if (R.FURN[k].set3) R.FURN[k].closed = s3Shut; R.FURN[k].colors.forEach(function (cc) { if (cc.set3) cc.closed = s3Shut; }); }); }   // 還沒上線的成套家具（rules 裡還有 set3: 1 的）：只有試玩名單買得到（2026-12-15）；上線的那件把 set3 拿掉   // 雇員還沒開放：規則的 furnInfo 回「還沒開賣」（已經買的照常擺、賣）   // 屏風還沒開賣：規則的 furnInfo 回「還沒開賣」   // 度假村沒開放、不在試玩名單：規則當它不存在（不能蓋、小日記不寫「可以插陽傘了」）；已經蓋了的照常
    var results = [], stop = -1, err = '', got = 0, spentNow = 0, logs = [];   // logs：小島帳本（2026-12-08）這次要記的列，最後一次寫進 IslandLog
    for (var i = 0; i < acts.length; i++) {
      var a = acts[i];
      if (!a || typeof a !== 'object' || typeof a.t !== 'string') { stop = i; err = '看不懂要做什麼'; break; }
      m.rent = R.rentSettle(m.rent, rec.data, now);   // 先照動作前的設施、停的車結算
      if (a.t === 'rent') {
        if (!R.level(rec.data, String(a.k || ''))) { stop = i; err = '還沒蓋這個設施'; break; }
        var c = R.rentCollect(m.rent, rec.data, String(a.k), now);
        m.rent = c.rent;
        if (m.trace && m.trace[String(a.k)]) delete m.trace[String(a.k)];   // 收租順便把前夫的腳印擦掉
        if (c.amount > 0) { p.money = Math.min(WALLET_MAX, p.money + c.amount); got += c.amount; m.rentGot = (m.rentGot || 0) + c.amount; }
        results.push({ ok: true, t: 'rent', k: String(a.k), amount: c.amount });
        continue;
      }
      if (a.t === 'build' && String(a.k || '') === 'resort' && !resortAllowed(g.lineId)) { stop = i; err = '度假村還沒開放'; break; }
      if (a.t === 'build' && String(a.k || '') === 'yeshi' && !yeshiAllowed(g.lineId)) { stop = i; err = '夜市還沒開放'; break; }
      if (a.t === 'clear' && !clearAllowed(g.lineId)) { stop = i; err = '全部收回還沒開放'; break; }
      if (a.t === 'build' && String(a.k || '') === 'house' && R.level(rec.data, 'house') >= 5 && R.level(rec.data, 'house') >= houseMax && R.level(rec.data, 'house') < R.FAC.house.levels.length) { stop = i; err = '家的下一階還沒開放'; break; }
      var r = R.apply(rec.data, a, p.money, Math.random);
      if (!r.ok) { stop = i; err = r.err || '做不到'; break; }
      var cost = Math.round(Number(r.cost) || 0);
      if (cost > 0) { p.money -= cost; p.spent += cost; spentNow += cost; m.paid = (m.paid || 0) + cost; }
      else if (cost < 0) p.money = Math.min(WALLET_MAX, p.money - cost);   // 賣掉：拿回買價的一半（不算賺）
      if (cost !== 0) { try { logs.push(islandLogLine(rec.data, r.state, a, r, cost, p.money)); } catch (e) { console.warn('小島帳本這一筆寫不出來：' + e); } }   // 花錢或賣出拿回錢的才記（收租、前夫偷的不記）
      rec.data = r.state;
      var keep = { ok: true, t: a.t, cost: cost };
      ['got', 'lv', 'built', 'parked', 'bumped', 'stowed', 'into', 'tierUp', 'cleared', 'staffOff'].forEach(function (k) { if (r[k] !== undefined) keep[k] = r[k]; });
      results.push(keep);
      m.rent = R.rentSettle(m.rent, rec.data, now);   // 新蓋的設施從現在開始存
    }
    if (results.length) {
      if (got > 0) p.earned = addEarned(p.earned, { island: { times: results.filter(function (x) { return x.t === 'rent' && x.amount > 0; }).length, total: got, best: got } });
      rec.rev = (rec.rev || 0) + 1;
      writeWallet(p);
      writeIsland(g.lineId, rec);
      if (logs.length) { try { islandLogWrite(g.lineId, p, logs, now); } catch (e) { console.warn('小島帳本寫不進去：' + e); } }   // 帳本寫不進去也不影響這次的動作
    }
    return islandOut(rec, { wallet: walletView(p), results: results, stop: stop, err: err });
  });
}

// ===== 小島帳本（2026-12-08，使用者要看「玩家在小島的花費明細」，只在 admin 後台看）=====
// islandAct 每個花錢（cost > 0）或賣出拿回錢（cost < 0）的動作記一列；收租、前夫偷的不記。一次 islandAct 的所有列最後用一次 setValues 寫進去。
// 部署這一版以前的花費查不回來（以前只記總數 Saves 帳本的 paid）。
// Sheet IslandLog（自動建）：A timestamp、B player（玩家代號 playerKey，不存 LINE 代號）、C name（當下的暱稱或 LINE 名字）、D cat（類別）、E item（品項，中文）、F qty、G amount（正數；類別「賣出」是拿回來的）、H wallet（這一筆做完的錢包餘額）
var ISLAND_LOG_HEADERS = ['timestamp', 'player', 'name', 'cat', 'item', 'qty', 'amount', 'wallet'];
var ISLAND_LOG_SCAN = 5000;   // gaIslandLog 最多往回讀幾列（表很大的時候只讀最後面）
var ISLAND_LOG_CATS = ['買地', '蓋設施', '車船飛機', '家具', '衣服', '扭蛋', '地板壁紙', '樓梯', '其他', '賣出'];
var ISLAND_LV_NAME = ['壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖', '拾'];

function islandLogSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('IslandLog');
  if (!sheet) { sheet = ss.insertSheet('IslandLog'); sheet.appendRow(_w1(ISLAND_LOG_HEADERS, 'islandLogSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
// 一個動作 → { cat, item, qty, amount, wallet }。before／after 是動作前後的存檔；cost 照 XiaodaoRules.apply（賣出是負的）；wallet 是做完的錢包
function islandLogLine(before, after, a, r, cost, wallet) {
  var R = XiaodaoRules, k = String(a.k || ''), c = Math.floor(Number(a.c) || 0), cat = '其他', item = String(a.t || ''), qty = 1;
  var colorOf = function (def) { var col = def && def.colors && def.colors[c]; return col && col.n ? '（' + col.n + '）' : ''; };
  if (a.t === 'plot') {
    var had = {}; R.island(before).plots.forEach(function (q) { had[q] = 1; });
    var got = R.island(after).plots.filter(function (q) { return !had[q]; });
    cat = '買地'; qty = got.length || 1;
    item = '地 ' + (got.length ? got.map(function (q) { return '#' + q; }).join('、') : '#' + Math.floor(Number(a.p)));
    if (got.length > 1) item += '（一次 ' + got.length + ' 塊）';
    if (r.tierUp) item += '・島升到「' + (R.TIERS[r.tierUp] ? R.TIERS[r.tierUp].name : r.tierUp) + '」';
  } else if (a.t === 'build') {
    var f = R.FAC[k], lv = Number(r.lv) || R.level(after, k);
    cat = '蓋設施'; item = (f ? f.name : k) + ' → ' + (f && f.levels[lv - 1] ? f.levels[lv - 1] : '') + '（第' + (ISLAND_LV_NAME[lv - 1] || lv) + '階）';
  } else if (a.t === 'buyv') { cat = '車船飛機'; item = R.VEH[k] ? R.VEH[k].name : k; }
  else if (a.t === 'buyf') { cat = R.FURN[k] && R.FURN[k].staff ? '雇員' : '家具'; item = (R.FURN[k] ? R.FURN[k].name : k) + colorOf(R.FURN[k]); }   // 雇員（2026-12-11）自己一類
  else if (a.t === 'buyc') { cat = '衣服'; item = (R.CLOTH[k] ? R.CLOTH[k].name : k) + colorOf(R.CLOTH[k]); }
  else if (a.t === 'buya') { cat = '衣服'; item = (R.ACC[k] ? R.ACC[k].name : k) + colorOf(R.ACC[k]) + '（配件）'; }   // 照鏡子的配件（2026-12-24）
  else if (a.t === 'adopt') { cat = '寵物'; item = '領養' + (R.PETS[k] ? R.PETS[k].name : k) + (R.petName(a.nm) ? '「' + R.petName(a.nm) + '」' : ''); }
  else if (a.t === 'gacha') {
    qty = a.n === 10 ? 10 : 1; cat = '扭蛋';
    var names = (r.got || []).map(function (x) { return R.COLL[x.k] ? R.COLL[x.k].name || R.COLL[x.k].n || x.k : x.k; });
    item = (qty === 10 ? '扭蛋十連' : '扭蛋一次') + (names.length ? '：' + names.join('、') : '');
    if (item.length > 120) item = item.slice(0, 118) + '⋯';
  } else if (a.t === 'deco') {
    var isF = a.floor != null, li = Math.floor(Number(isF ? a.floor : a.paper)), list = isF ? R.FLOORS : R.PAPERS;
    cat = '地板壁紙'; item = (isF ? '地板' : '壁紙') + '「' + (list[li] ? list[li].n : li) + '」';
  } else if (a.t === 'stair') { var si = Math.floor(Number(a.i)); cat = '樓梯'; item = '樓梯「' + (R.STAIRS[si] ? R.STAIRS[si].n : si) + '」'; }
  else if (a.t === 'lift') { var li = Math.floor(Number(a.i)); cat = '樓梯'; item = '換電梯外觀：買「' + (R.LIFTS && R.LIFTS[li] ? R.LIFTS[li].n : li) + '」'; }   // 陸以上（2026-12-08）；換款不花錢不記，只有買新款（cost > 0）才記
  else if (a.t === 'sell') { cat = '賣出'; item = '賣掉 ' + (R.VEH[k] ? R.VEH[k].name : k) + '（車船飛機）'; }
  else if (a.t === 'sellf') { cat = '賣出'; item = '賣掉 ' + (R.FURN[k] ? R.FURN[k].name : k) + colorOf(R.FURN[k]) + (R.FURN[k] && R.FURN[k].staff ? '（雇員）' : '（家具）'); }
  else if (a.t === 'sellc') { cat = '賣出'; item = '賣掉 ' + (R.CLOTH[k] ? R.CLOTH[k].name : k) + colorOf(R.CLOTH[k]) + '（衣服）'; }
  else if (a.t === 'sella') { cat = '賣出'; item = '賣掉 ' + (R.ACC[k] ? R.ACC[k].name : k) + colorOf(R.ACC[k]) + '（配件）'; }
  if (cost < 0 && cat !== '賣出') { cat = '賣出'; item = '拿回：' + item; }
  return { cat: cat, item: item, qty: qty, amount: Math.abs(Math.round(cost)), wallet: Math.round(Number(wallet) || 0) };
}
// 一次寫完（不要一列一列 appendRow）
function islandLogWrite(lineId, p, logs, now) {
  var pf = null; try { pf = playerProfile(p.row); } catch (e) { }
  var name = String((pf && pf.nick) || p.name || '旅人').slice(0, 20), key = playerKey(lineId), sheet = islandLogSheet(), at = new Date(now || Date.now());
  var rows = logs.map(function (x) { return [at, key, name, x.cat, x.item, x.qty, x.amount, x.wallet]; });
  var start = sheet.getLastRow() + 1;
  sheet.getRange(start, 1, rows.length, ISLAND_LOG_HEADERS.length).setValues(_wv(rows, 'islandLogWrite'));
  sheet.getRange(start, 2, rows.length, 1).setNumberFormat('@');   // 玩家代號是十六進位，不要被當成數字
}
// admin：{ type: 'gaIslandLog', token, key?（玩家代號，空的就是全站）, limit?（預設 200、最多 1000）}
// 回最新在前的明細＋這幾筆裡各類別的加總、總花費、總賣出（拿回來的）。只讀表最後面 ISLAND_LOG_SCAN 列。
function gaIslandLog(input) {
  var key = String(input.key == null ? '' : input.key).trim().toLowerCase();
  if (key && !/^[0-9a-f]{12}$/.test(key)) return { result: 'error', error: '玩家代號不對（12 碼）' };
  var limit = Math.floor(Number(input.limit) || 200); limit = Math.max(1, Math.min(1000, limit));
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('IslandLog'), out = [], scanned = 0, more = false;
  if (sheet) {
    var last = sheet.getLastRow(), first = Math.max(2, last - ISLAND_LOG_SCAN + 1);
    more = first > 2;
    if (last >= first) {
      var vals = sheet.getRange(first, 1, last - first + 1, ISLAND_LOG_HEADERS.length).getValues()._rc('gaIslandLog'); scanned = vals.length;
      for (var i = vals.length - 1; i >= 0 && out.length < limit; i--) {
        var v = vals[i], who = String(v[1] == null ? '' : v[1]).replace(/^'/, '').toLowerCase();
        if (!who || (key && who !== key)) continue;
        out.push({ at: v[0] instanceof Date ? v[0].getTime() : (Date.parse(v[0]) || 0), key: who, name: String(v[2] || ''), cat: String(v[3] || ''), item: String(v[4] || ''), qty: Number(v[5]) || 0, amount: Number(v[6]) || 0, wallet: Number(v[7]) || 0 });
      }
      if (out.length >= limit) more = true;
    }
  }
  var sum = {}, spent = 0, sold = 0;
  out.forEach(function (x) { var s2 = sum[x.cat] || (sum[x.cat] = { n: 0, amount: 0 }); s2.n++; s2.amount += x.amount; if (x.cat === '賣出') sold += x.amount; else spent += x.amount; });
  return { result: 'success', key: key, list: out, sum: sum, cats: ISLAND_LOG_CATS, spent: spent, sold: sold, count: out.length, limit: limit, scanned: scanned, more: more,
    from: out.length ? out[out.length - 1].at : 0, to: out.length ? out[0].at : 0 };
}

// 身價・榜（2026-12-01）：Saves 裡每座島的身價（J 欄）、島第幾級、幾塊地、家蓋到哪；paid 是用錢包買小島東西花的（花錢・榜拆開用）
function islandBoard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Saves'), out = {};
  if (!sheet || sheet.getLastRow() < 2) return out;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues()._rc('islandBoard');
  rows.forEach(function (r) {
    var id = String(r[1] || '');
    if (!id || String(r[2]) !== 'xiaodao') return;
    var meta = {}; try { meta = JSON.parse(r[6] || '{}') || {}; } catch (e) { }
    out[id] = { worth: Math.max(0, Math.round(Number(r[9]) || 0)), tier: Math.max(0, Math.min(4, Number(r[8]) || 0)), plots: Number(meta.plots) || 0, house: String(meta.house || '').slice(0, 12), paid: Math.max(0, Math.round(Number(meta.paid) || 0)) };
  });
  return out;
}

// ===== 拜訪小島（2026-12-05 第一階段：去別人的島逛逛，只能看）=====
// { type: 'islandVisit', session, key, not? }：key 是玩家代號（playerKey，12 碼），空的或 'random' 就是「搭船隨便逛」（隨機挑一座有島、不是自己的；not 是現在看的那座，換一座時不要又抽到它）。
// 回 { result, key, name, avatar, picture, save（只有畫畫需要的）, worth, isle: { built, fairToday }, now, rulesVer, mine（是不是自己的島） }。
// 不回：LINE 代號、錢包、帳本、金庫、收租數字、佈置存檔（layout）、小日記（第二階段再決定）、倉庫裡的東西。名字照排行榜（暱稱優先）。
// 逛別人的島沒有任何獎勵、不碰錢包。每座島快取 60 秒（VISIT_CACHE_SEC）；每人每小時最多 VISIT_PER_HOUR 次。
// 第二階段（訪客簿、好想住）、第三階段（明信片）之後接在這裡：回傳的 key 就是那座島的代號，訪客簿用它記。
var VISIT_OPEN = true;       // 2026-12-07 10:51 使用者說「上線」。以前：      // 還沒開放（使用者 2026-12-05：做完不開放）。關著的時候只有指令碼屬性 VISIT_TESTERS（逗號分隔的玩家代號）裡的人叫得到；開放時改 true、重新部署
var VISIT_PER_HOUR = 120;    // 一個人每小時最多逛幾次（換一座也算一次）
var VISIT_CACHE_SEC = 60;    // 每座島的快取（剛改過的島最多 60 秒後才看得到）
var VISIT_INDEX_SEC = 600;   // 「玩家代號 → 誰」的對照表快取（只在後端，不回給網頁）

function visitTesters() {
  var v = PropertiesService.getScriptProperties().getProperty('VISIT_TESTERS') || '';
  return v.split(/[\s,，、]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(function (x) { return /^[0-9a-f]{12}$/.test(x); });
}

// 有島的人：{ 玩家代號: line_id }（Saves 裡 game = xiaodao 的）
function visitIndex(force) {
  var cache = CacheService.getScriptCache(), ck = 'visit:idx:v1';
  if (!force) { var c = cache.get(ck); if (c) { try { return JSON.parse(c); } catch (e) { } } }
  var sheet = savesSheet(), n = sheet.getLastRow() - 1, map = {};
  if (n >= 1) sheet.getRange(2, 2, n, 2).getValues()._rc('visitIndex').forEach(function (r) { var id = String(r[0] || ''); if (id && String(r[1]) === 'xiaodao') map[playerKey(id)] = id; });
  var text = JSON.stringify(map);
  if (text.length < 90000) { try { cache.put(ck, text, VISIT_INDEX_SEC); } catch (e) { } }
  return map;
}

// 快取一筆最多 100KB：大的切段存（跟排行榜一樣），少一段就當沒快取
function visitCachePut(key, obj) {
  var s = JSON.stringify(obj), parts = Math.ceil(s.length / 30000), m = {}, ck = 'visit:isl:' + key;
  if (parts > 8) return;   // 太大就不快取（一段 30,000 字，中文最多約 90KB，守住一筆 100KB；拜訪的存檔不含佈置存檔，600 件家具也到不了 8 段）
  for (var i = 0; i < parts; i++) m[ck + ':' + i] = s.slice(i * 30000, (i + 1) * 30000);
  m[ck] = String(parts);
  try { CacheService.getScriptCache().putAll(m, VISIT_CACHE_SEC); } catch (e) { console.warn('小島存不進快取：' + e); }
}
function visitCacheGet(key) {
  var cache = CacheService.getScriptCache(), ck = 'visit:isl:' + key, n = Number(cache.get(ck));
  if (!n) return null;
  var keys = []; for (var i = 0; i < n; i++) keys.push(ck + ':' + i);
  var got = cache.getAll(keys), s = '';
  for (var j = 0; j < n; j++) { if (got[keys[j]] == null) return null; s += got[keys[j]]; }
  try { return JSON.parse(s); } catch (e) { return null; }
}

// 只留畫畫需要的：地、設施、停著的車船、擺著的家具、衣服（衣櫃和曬衣繩）、展示櫃裡的藏品、地板壁紙、樓梯樣式
function visitSave(rec) {
  var s = islandTidy(rec), R = XiaodaoRules, out = [];
  s.items.forEach(function (t) {
    if (t.key === 'island' || R.FAC[t.key] || t.key === 'style') { out.push(t); return; }
    if (R.VEH[t.key]) { if (t.in !== 'depot') out.push(t); return; }
    if (R.FURN[t.key]) { if (String(t.in || '').indexOf('room:') === 0) out.push(t); return; }
    if (R.CLOTH[t.key]) { out.push(t); return; }
    if (t.key === 'pet') { if (t.in !== 'depot') out.push(t); return; }   // 寵物（2026-12-23）：在家的才給，名字作客的人看得到
    if (t.key === 'me') { out.push(t);
      var worn = R.ACC_SLOTS.map(function (p) { return (t.acc || {})[p]; }).filter(function (v) { return v && v[0] !== 'off'; }).map(function (v) { return v[0] + '.' + v[1]; });
      if (worn.length) out.push({ id: 'accs', key: 'accs', own: worn });   // 配件只給身上戴著的那幾樣：網頁整理存檔時要看得到「有買」，不然會拿下來
      return; }   // 小人現在的樣子（2026-12-24）：作客的人看得到（連身上戴著的配件 acc）；掛起來的搭配 mylook、沒戴著的配件不給
    if (R.COLL[t.key]) { if (String(t.in || '').indexOf('case:') === 0) out.push(t); return; }
    if (t.key === 'deco') { var d = { id: 'deco', key: 'deco', floors: [], papers: [] }; if (t.stair) { d.stairs = [t.stair]; d.stair = t.stair; }   // 只留現在用的樓梯（買過哪些不用給）
      var used = {}; if (t.lift) used[t.lift] = 1; if (t.liftFl) Object.keys(t.liftFl).forEach(function (k) { used[t.liftFl[k]] = 1; });   // 電梯外觀（2026-12-08，每一層各自選）：只給現在用著的那幾款和每一層用哪款
      var ul = Object.keys(used).map(Number).filter(function (v) { return v > 0; }); if (ul.length) d.lifts = ul; if (t.lift) d.lift = t.lift; if (t.liftFl) d.liftFl = t.liftFl;
      out.push(d); return; }
    // mylook（掛起來的搭配）、layout（佈置存檔）、diary（小日記）、gstat（扭過幾次）、倉庫裡的東西：不給
  });
  return { v: 1, items: out };
}

function visitBuild(key, lineId) {
  var rec = findSave(lineId, 'xiaodao'), p = findPlayer(lineId);
  if (!rec || !p) return { result: 'error', error: '找不到這座島', missing: true };
  var pf = playerProfile(p.row), ir = isleRec(lineId), avatar = pf.avatar;
  return { key: key, name: pf.nick || String(p.name || '旅人').slice(0, 20) || '旅人', avatar: avatar,
    picture: !avatar && /^https:\/\//.test(p.picture || '') ? String(p.picture) : '',
    save: visitSave(rec), worth: Math.max(0, Math.round(Number((rec.meta || {}).worth) || 0)),
    isle: { built: ir.data.built, fairToday: ir.meta.fair === wishDay() },
    rulesVer: typeof XIAODAO_RULES_VER === 'undefined' ? '' : XIAODAO_RULES_VER };
}

function islandVisit(input) {
  if (typeof XiaodaoRules === 'undefined') return { result: 'error', error: '後端還沒有小島的規則（XiaodaoRules.gs）' };
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var me = playerKey(lineId);
  if (!VISIT_OPEN && visitTesters().indexOf(me) < 0) return { result: 'error', error: '拜訪小島還沒開放', closed: true };
  if (overHourLimit('visit:' + lineId, VISIT_PER_HOUR)) return { result: 'error', error: '這小時逛太多座島了，休息一下再搭船' };
  var want = String(input.key == null ? '' : input.key).trim().toLowerCase(), not = String(input.not || '').trim().toLowerCase();
  var idx = visitIndex(false), key = '';
  if (!want || want === 'random') {
    var pick = function () { var all = Object.keys(idx).filter(function (k) { return k !== me; }), pool = all.filter(function (k) { return k !== not; }); return pool.length ? pool : all; };
    var pool = pick();
    if (!pool.length) { idx = visitIndex(true); pool = pick(); }
    if (!pool.length) return { result: 'error', error: '附近海上還沒有別人的島', empty: true };
    key = pool[Math.floor(Math.random() * pool.length)];
  } else {
    if (!/^[0-9a-f]{12}$/.test(want)) return { result: 'error', error: '這座島的代號不對', missing: true };
    key = want;
    if (!idx[key]) idx = visitIndex(true);   // 剛開的島還不在快取的對照表裡
    if (!idx[key]) return { result: 'error', error: '找不到這座島（主人可能還沒上過島）', missing: true };
  }
  var data = visitCacheGet(key);
  if (!data) {
    data = visitBuild(key, idx[key]);
    if (data.result) return data;
    visitCachePut(key, data);
  }
  var out = { result: 'success', now: Date.now(), mine: key === me };
  Object.keys(data).forEach(function (k) { out[k] = data[k]; });
  if (key !== me && stealAllowed(lineId)) { try { out.exkey = !!stealKey(lineId); if (out.exkey) out.steal = stealState(me, key); } catch (e) { out.exkey = false; } }   // steal：這座島今天還能不能偷（ok／again 今天來過了／busy 這座島今天太多前夫了）   // 自己有沒有前夫的備份鑰匙（只給本人；不開放、不在名單就不給）
  return out;
}

// ===== 拜訪小島・第二階段：留下足跡（2026-12-05）=====
// 作客的人每天在同一座島可以「蓋章」一次（「來過」章），順便留一句話（選填，最多 40 字，可以當天改）；每天可以按一次「好想住」。
// 有人第一次蓋章（那天）島主的小日記多一行（XiaodaoRules.diaryGuest：同一天前 3 位各一行，之後合併成一行「今天又來了 N 位朋友」）。
// 不給任何獎勵、不碰錢包、不寄信。開關跟拜訪小島同一個（VISIT_OPEN、VISIT_TESTERS）。
// Sheet Visits（自動建）：一人一天一座島一列。A timestamp、B id、C day（台灣日期）、D host（島主的玩家代號）、E guest（訪客的玩家代號）、F name、G avatar、H picture（蓋章當下的，照排行榜：暱稱優先）、
//   I msg、J stamp（蓋了沒）、K like（好想住）、L erased（被擦掉：host／admin＋時間）、M updated。只存玩家代號，不存 LINE 代號；公開的回應也不回代號。
var VISIT_HEADERS = ['timestamp', 'id', 'day', 'host', 'guest', 'name', 'avatar', 'picture', 'msg', 'stamp', 'like', 'erased', 'updated'];
var VISIT_MSG_MAX = 40;            // 留言最多幾個字
var VISIT_ISLANDS_PER_DAY = 30;    // 一個人一天最多在幾座島蓋章／按好想住
var VISIT_GUESTS_PER_DAY = 100;    // 一座島一天最多收幾位客人（防洗版）
var VISIT_EDITS_PER_HOUR = 30;     // 改留言每人每小時幾次
var VISIT_BOOK_PER_HOUR = 300;     // 看訪客簿每人每小時幾次
var VISIT_BOOK_GUEST = 20, VISIT_BOOK_HOST = 50, VISIT_ADMIN_LIST = 100;
var VISIT_BLOWN = '（這句被海風吹走了）';   // 像網址的整句換掉（照 mailName() 的精神：不放使用者給的連結）

function visitsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Visits');
  if (!sheet) { sheet = ss.insertSheet('Visits'); sheet.appendRow(_w1(VISIT_HEADERS, 'visitsSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function visitRows() {
  var sheet = visitsSheet(), n = sheet.getLastRow() - 1, out = [];
  if (n < 1) return out;
  var t = function (v) { return v instanceof Date ? v.getTime() : (Date.parse(v) || 0); }, str = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };
  sheet.getRange(2, 1, n, VISIT_HEADERS.length).getValues()._rc('visitRows').forEach(function (r, i) {
    if (!r[1]) return;
    out.push({ row: i + 2, at: t(r[0]), id: String(r[1]), day: str(r[2] instanceof Date ? Utilities.formatDate(r[2], 'Asia/Taipei', 'yyyy-MM-dd') : r[2]), host: str(r[3]), guest: str(r[4]), name: str(r[5]), avatar: str(r[6]), picture: str(r[7]),
      msg: str(r[8]), stamp: r[9] === true || r[9] === 'TRUE', like: r[10] === true || r[10] === 'TRUE', erased: str(r[11]), updated: t(r[12]) });
  });
  return out;
}
function visitWrite(x) {
  var vals = [new Date(x.at), x.id, x.day, x.host, x.guest, asText(x.name), x.avatar, x.picture, x.msg ? asText(x.msg) : '', !!x.stamp, !!x.like, x.erased || '', new Date()];
  var sheet = visitsSheet();
  if (x.row) sheet.getRange(x.row, 1, 1, vals.length).setValues(_wv([vals], 'visitWrite'));
  else { sheet.appendRow(_w1(vals, 'visitWrite')); x.row = sheet.getLastRow(); sheet.getRange(x.row, 3).setNumberFormat('@'); }
}
// 留言：去控制字元、換行、連續空白；最多 40 字（超過回錯誤）；像網址的整句換成「（這句被海風吹走了）」
function visitMsg(v, max) {   // max：明信片 60 字（CARD_MSG_MAX），訪客簿 40 字
  max = max || VISIT_MSG_MAX;
  var m = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
  if (m.length > max) return { error: (max === VISIT_MSG_MAX ? '留言' : '明信片') + '最多 ' + max + ' 個字' };
  if (/https?:|www\.|:\/\/|line\.me|lin\.ee|[a-z0-9-]+\.(com|net|org|tw|io|me|ly|cc|co|xyz|app|link|info|shop|top|gl|gg)\b/i.test(m)) m = VISIT_BLOWN;
  return { msg: m };
}
function visitAllowed(lineId) { return VISIT_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 要登入、拜訪小島開著（或在試玩名單）；host 給了就檢查是一座存在的島、不是自己的
function visitGate(input, needHost) {
  if (typeof XiaodaoRules === 'undefined') return { error: { result: 'error', error: '後端還沒有小島的規則（XiaodaoRules.gs）' } };
  var lineId = sessionUser(input.session);
  if (!lineId) return { error: { result: 'unauthorized' } };
  var me = playerKey(lineId);
  if (!visitAllowed(lineId)) return { error: { result: 'error', error: '拜訪小島還沒開放', closed: true } };
  var key = String(input.key == null ? '' : input.key).trim().toLowerCase();
  if (!key) key = me;
  if (!/^[0-9a-f]{12}$/.test(key)) return { error: { result: 'error', error: '這座島的代號不對', missing: true } };
  if (needHost && key === me) return { error: { result: 'error', error: '自己的島不用蓋章啦', own: true } };
  if (key !== me) { var idx = visitIndex(false); if (!idx[key]) idx = visitIndex(true); if (!idx[key]) return { error: { result: 'error', error: '找不到這座島', missing: true } }; }
  return { lineId: lineId, me: me, key: key };
}
function visitWho(lineId) {
  var p = findPlayer(lineId); if (!p) return { name: '旅人', avatar: '', picture: '' };
  var pf = playerProfile(p.row);
  return { name: (pf.nick || String(p.name || '旅人')).slice(0, 12) || '旅人', avatar: pf.avatar, picture: !pf.avatar && /^https:\/\//.test(p.picture || '') ? String(p.picture) : '' };
}
// 一座島的訪客簿（快取 60 秒，寫了就清）：list 有蓋章的（新的在前，最多 50），likes 好想住累計，last 最後一次蓋章，today 今天每位客人的狀態（只在後端）
function visitData(host) {
  var cache = CacheService.getScriptCache(), ck = 'vbook:v1:' + host, c = cache.get(ck);
  if (c) { try { return JSON.parse(c); } catch (e) { } }
  var today = wishDay(), rows = visitRows().filter(function (r) { return r.host === host; }), d = { host: host, list: [], likes: 0, last: 0, stamps: 0, today: {}, recent: [] }, idx = visitIndex(false);
  rows.forEach(function (r) {
    if (r.like) d.likes++;
    if (r.stamp) { d.stamps++; d.last = Math.max(d.last, r.at); }
    if (r.day === today) d.today[r.guest] = { stamp: r.stamp, like: r.like, msg: r.msg };
  });
  d.list = rows.filter(function (r) { return r.stamp; }).sort(function (a, b) { return b.at - a.at; }).slice(0, VISIT_BOOK_HOST)
    .map(function (r) { return { id: r.id, at: r.at, day: r.day, name: r.name, avatar: r.avatar, picture: r.picture, msg: r.msg, like: r.like, erased: r.erased ? 1 : 0, guest: r.guest, vk: idx[r.guest] ? r.guest : '' }; });
  d.recent = d.list.map(function (e) { return e.at; }).slice(0, 50);   // 島主進島時算「有 N 位客人來蓋過章」（比這支手機記的看過時間新的幾個）
  var text = JSON.stringify(d);
  if (text.length < 90000) { try { cache.put(ck, text, 60); } catch (e) { } }
  return d;
}
function visitDrop(host) { CacheService.getScriptCache().remove('vbook:v1:' + host); }
// 睡著的朋友（捌「客滿莊園」，2026-12-16）：蓋章那天整天、到隔天 06:00 還在睡的客人（最多 8 位，2026-12-23 客房變多；這座島睡得下幾位由網頁照家的階數排：名字、頭像），規則 XiaodaoRules.sleepGuests；島主的 islandLoad（book.sleep）、作客的 visitBook（sleep）都給
function visitSleep(d) { try { return XiaodaoRules.sleepGuests ? XiaodaoRules.sleepGuests(d.list, Date.now()) : []; } catch (e) { return []; } }
// 拾的蓋章牆（2026-12-18）：最近來蓋過章的 8 位（名字、畫哪個角色），規則 XiaodaoRules.stampWall；島主的 islandLoad（book.wall）、作客的 visitBook（wall）都給。訪客簿本來就有，不多存
function visitWall(d) { try { return XiaodaoRules.stampWall ? XiaodaoRules.stampWall(d.list) : []; } catch (e) { return []; } }
function visitSummary(host) { var d = visitData(host), c = cardRows().filter(function (r) { return r.host === host && !r.tossed; }); return { sleep: visitSleep(d), wall: visitWall(d), last: d.last, lastName: d.list.length ? String(d.list[0].name || '') : '', likes: d.likes, stamps: d.stamps, recent: d.recent || [], cards: c.length, cardRecent: c.map(function (r) { return r.at; }).sort(function (a, b) { return b - a; }).slice(0, CARD_BOX_MAX) }; }   // cards、cardRecent：信箱裡幾張、每張的時間（第三階段：家門口小旗子、進島紙條）
// 回給網頁的：島主看得到 id（擦掉用）、最多 50 筆；客人最多 20 筆、沒有 id，自己那筆 mine: true 排最上面。
// 回訪（第二階段第一輪審稿）：每筆多 vk＝那位客人的島的代號（有島才給、沒島是空的）。用的就是玩家代號：有島的人的代號本來就在排行榜 leaderboard 的 island.key 公開，
//   多給在這裡不會多洩漏什麼；沒島的人不給（他的代號不會因為來蓋章被公開）。拿得到代號也只能「去逛」，islandVisit 一樣要登入、要開放或在試玩名單。
function visitOut(d, owner, me, extra) {
  var list = d.list.slice(0, owner ? VISIT_BOOK_HOST : VISIT_BOOK_GUEST + 1);
  if (!owner) { var mi = -1; d.list.forEach(function (e, i) { if (mi < 0 && e.guest === me) mi = i; }); if (mi >= 0) list = [d.list[mi]].concat(d.list.filter(function (e, i) { return i !== mi; })).slice(0, VISIT_BOOK_GUEST); else list = list.slice(0, VISIT_BOOK_GUEST); }
  var out = { result: 'success', owner: owner, likes: d.likes, stamps: d.stamps, last: d.last, max: VISIT_MSG_MAX, sleep: visitSleep(d), wall: visitWall(d),
    entries: list.map(function (e) { var o = { at: e.at, day: e.day, name: e.name, avatar: e.avatar, picture: e.picture, msg: e.msg, like: e.like, vk: e.vk || '' }; if (owner) { o.id = e.id; o.erased = e.erased; } else if (e.guest === me) { o.mine = true; o.vk = ''; } return o; }) };
  if (!owner) { var t = d.today[me] || {}; out.me = { stamped: !!t.stamp, liked: !!t.like, msg: t.msg || '' }; try { out.me.card = cardSentToday(d.host || '', me); } catch (e) { out.me.card = false; } }   // card：今天寄過明信片給這座島了沒（第三階段）
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}
// { type: 'visitBook', session, key? }：key 空的或自己的＝島主看自己的；別人的＝作客時看那座島的
function visitBook(input) {
  var g = visitGate(input, false); if (g.error) return g.error;
  if (overHourLimit('vbook:' + g.lineId, VISIT_BOOK_PER_HOUR)) return { result: 'error', error: '這小時翻太多次訪客簿了，休息一下' };
  return visitOut(visitData(g.key), g.key === g.me, g.me);
}
// 找今天這位客人在這座島的那一列；沒有就看兩個上限（客人一天幾座島、島一天幾位客人）再開一列
function visitTodayRow(rows, host, guest, today) {
  for (var i = 0; i < rows.length; i++) if (rows[i].day === today && rows[i].host === host && rows[i].guest === guest) return rows[i];
  return null;
}
function visitNewRow(rows, g, today) {
  if (rows.filter(function (r) { return r.day === today && r.guest === g.me; }).length >= VISIT_ISLANDS_PER_DAY) return { error: { result: 'error', error: '今天已經逛了 ' + VISIT_ISLANDS_PER_DAY + ' 座島，明天再搭船' } };
  if (rows.filter(function (r) { return r.day === today && r.host === g.key; }).length >= VISIT_GUESTS_PER_DAY) return { error: { result: 'error', error: '這座島今天客人太多了，明天再來' } };
  var who = visitWho(g.lineId);
  return { row: 0, at: Date.now(), id: 'v' + Utilities.getUuid().replace(/-/g, '').slice(-12), day: today, host: g.key, guest: g.me, name: who.name, avatar: who.avatar, picture: who.picture, msg: '', stamp: false, like: false, erased: '' };
}
// 有人那天第一次蓋章：島主的小日記多一行（不加存檔版本號，島主的手機不會跳「另一支手機動過」；下次送動作或同步時一起拿到）
function visitDiary(hostKey, name) {
  var hostId = visitIndex(false)[hostKey]; if (!hostId) return;
  var rec = findSave(hostId, 'xiaodao'); if (!rec || !XiaodaoRules.diaryGuest) return;
  rec = islandRec(hostId);
  var wrote = XiaodaoRules.diaryGuest(rec.data, Date.now(), name, Math.floor(Math.random() * 6));
  if (XiaodaoRules.diarySleep && XiaodaoRules.diarySleep(rec.data, Date.now())) wrote = true;   // 捌：第一次有朋友住下來（家是捌、客房裡有床；2026-12-16）
  if (XiaodaoRules.diaryNoBed && XiaodaoRules.diaryNoBed(rec.data, Date.now())) wrote = true;   // 捌：朋友想住下來、客房卻沒有床（一天最多一次；2026-12-16）
  if (XiaodaoRules.diaryWall && XiaodaoRules.diaryWall(rec.data, Date.now(), name)) wrote = true;   // 拾：第一次有朋友被掛上蓋章牆（2026-12-18）
  if (wrote) writeIsland(hostId, rec);
}
// { type: 'visitStamp', session, key, msg? }：蓋章（今天第一次）或改留言（今天蓋過了）
function visitStamp(input) {
  var g = visitGate(input, true); if (g.error) return g.error;
  var m = visitMsg(input.msg); if (m.error) return { result: 'error', error: m.error };
  return withLock(function () {
    var today = wishDay(), rows = visitRows(), r = visitTodayRow(rows, g.key, g.me, today), edited = false, first = false;
    if (r && r.stamp) {
      if (r.msg === m.msg) return visitOut(visitData(g.key), false, g.me, { edited: false });
      if (overHourLimit('vmsg:' + g.lineId, VISIT_EDITS_PER_HOUR)) return { result: 'error', error: '這小時改太多次留言了，休息一下' };
      r.msg = m.msg; r.erased = ''; edited = true;
    } else {
      if (!r) { r = visitNewRow(rows, g, today); if (r.error) return r.error; }
      var who = visitWho(g.lineId); r.name = who.name; r.avatar = who.avatar; r.picture = who.picture;
      r.stamp = true; r.msg = m.msg; r.at = Date.now(); first = true;
    }
    visitWrite(r);
    if (first) { try { visitDiary(g.key, r.name); } catch (e) { console.warn('小日記寫不進去：' + e); } }
    visitDrop(g.key);
    return visitOut(visitData(g.key), false, g.me, { edited: edited, stamped: first });
  });
}
// { type: 'visitLike', session, key }：好想住，每人每天每座島一次；數字只在那座島上顯示，不上排行榜
function visitLike(input) {
  var g = visitGate(input, true); if (g.error) return g.error;
  return withLock(function () {
    var today = wishDay(), rows = visitRows(), r = visitTodayRow(rows, g.key, g.me, today);
    if (r && r.like) return { result: 'error', error: '今天已經說過好想住了，明天再來' };
    if (!r) { r = visitNewRow(rows, g, today); if (r.error) return r.error; }
    r.like = true; visitWrite(r); visitDrop(g.key);
    return visitOut(visitData(g.key), false, g.me, { liked: true });
  });
}
// { type: 'visitErase', session, id }：島主擦掉自己島上的一則留言（章留著，只清留言）
function visitErase(input) {
  var g = visitGate(input, false); if (g.error) return g.error;
  var id = String(input.id || '');
  return withLock(function () {
    var r = visitRows().filter(function (x) { return x.id === id; })[0];
    if (!r) return { result: 'error', error: '找不到這則留言' };
    if (r.host !== g.me) return { result: 'error', error: '只能擦自己島上的留言' };
    r.msg = ''; r.erased = 'host ' + new Date().toISOString(); visitWrite(r); visitDrop(r.host);
    return visitOut(visitData(g.me), true, g.me, { erasedId: id });
  });
}
// admin 後台：全站最新的留言（有字的、或被擦過的），寫島主和客人的名字；主人可以擦
function gaVisitList() {
  var names = {};
  playersSheet().getDataRange().getValues()._rc('gaVisitList').slice(1).forEach(function (r) { if (r[1]) names[playerKey(String(r[1]))] = String(r[12] || '').replace(/^'/, '').trim() || String(r[2] || '旅人'); });
  var rows = visitRows().filter(function (r) { return r.stamp && (r.msg || r.erased); }).sort(function (a, b) { return b.at - a.at; }).slice(0, VISIT_ADMIN_LIST);
  return { result: 'success', open: VISIT_OPEN, testers: visitTesters().length,
    list: rows.map(function (r) { return { id: r.id, at: r.at, day: r.day, host: r.host, hostName: names[r.host] || '（找不到）', guest: r.guest, guestName: r.name || names[r.guest] || '旅人', msg: r.msg, erased: r.erased }; }) };
}
function gaVisitErase(input) {
  var id = String(input.id || '');
  var out = withLock(function () {
    var r = visitRows().filter(function (x) { return x.id === id; })[0];
    if (!r) return { result: 'error', error: '找不到這則留言' };
    r.msg = ''; r.erased = 'admin ' + new Date().toISOString(); visitWrite(r); visitDrop(r.host);
    return null;
  });
  return out || gaVisitList();
}

// ===== 拜訪小島・第三階段：明信片（2026-12-05）=====
// 作客的人在家門口的信箱寄一張明信片給島主：從固定的 6 款圖案挑（CARD_DESIGNS，網頁 assets/xiaodao-card.js 畫，兩邊要一樣；節慶款是 CARDS2_DESIGNS，2026-12-26），背面一句話（選填，最多 60 字，規則跟訪客簿一樣）。
// 每人每天對同一座島 1 張、一天全部最多 10 張；一座島信箱最多 60 張，滿了最舊的自動丟掉（tossed 記 full）。不給獎勵、不碰錢包、不寄 email。
// 只有島主看得到自己信箱裡的明信片（cardList），別人看不到。開關跟拜訪小島一樣（VISIT_OPEN、VISIT_TESTERS）。
// Sheet Postcards（自動建）：A timestamp、B id（c＋12 碼）、C day、D host（島主的玩家代號）、E sender（寄件人的玩家代號）、F name、G avatar、H picture（寄的當下，暱稱優先）、
//   I design、J msg、K tossed（host／admin／full＋時間）。只存玩家代號，不存 LINE 代號；回應不回寄件人的代號（只回 vk：寄件人有島才給，回訪用，理由見訪客簿）。
var CARD_HEADERS = ['timestamp', 'id', 'day', 'host', 'sender', 'name', 'avatar', 'picture', 'design', 'msg', 'tossed'];
var CARD_DESIGNS = ['night27', 'sunrise', 'boat', 'temple', 'julie', 'fireworks'];
// 節慶款 10 張（2026-12-26，網頁 assets/xiaodao-card.js 的 MORE，代號兩邊要一樣）：還沒開放，關著的時候一律不收。使用者說「上線」改 true（先部署後端），網頁 xiaodao.html 的 CARDS2_ON 再改。
// 只有那個節日前後可以寄（規則檔 XiaodaoRules.gs 的 CARD_DAYS，生日一直都可以）；收到的不受影響
var CARDS2_OPEN = false;
var CARDS2_DESIGNS = ['cny', 'yuanxiao', 'solo', 'sakura', 'dragon', 'rain', 'moon', 'xmas', 'nye', 'birthday'];
var CARD_MSG_MAX = 60, CARD_PER_DAY = 10, CARD_BOX_MAX = 60, CARD_ADMIN_LIST = 100;
function cardsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Postcards');
  if (!sheet) { sheet = ss.insertSheet('Postcards'); sheet.appendRow(_w1(CARD_HEADERS, 'cardsSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function cardRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Postcards');   // 讀的時候沒有這張分頁就當沒有（不要為了讀去開分頁）
  if (!sheet) return [];
  var n = sheet.getLastRow() - 1, out = [];
  if (n < 1) return out;
  var t = function (v) { return v instanceof Date ? v.getTime() : (Date.parse(v) || 0); }, str = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };
  sheet.getRange(2, 1, n, CARD_HEADERS.length).getValues()._rc('cardRows').forEach(function (r, i) {
    if (!r[1]) return;
    out.push({ row: i + 2, at: t(r[0]), id: String(r[1]), day: str(r[2] instanceof Date ? Utilities.formatDate(r[2], 'Asia/Taipei', 'yyyy-MM-dd') : r[2]), host: str(r[3]), sender: str(r[4]),
      name: str(r[5]), avatar: str(r[6]), picture: str(r[7]), design: str(r[8]), msg: str(r[9]), tossed: str(r[10]) });
  });
  return out;
}
function cardSetTossed(row, why) { cardsSheet().getRange(row, 11).setValue(_w1(why + ' ' + new Date().toISOString(), 'cardSetTossed')); }
// 今天寄給這座島的那張（作客時「你今天寄的」唯讀小窗用）：{ design, msg, day } 或 false
function cardSentToday(host, me) { var today = wishDay(), r = cardRows().filter(function (x) { return x.day === today && x.host === host && x.sender === me; })[0]; return r ? { design: r.design, msg: r.msg, day: r.day, at: r.at } : false; }
// 島主的信箱（新的在前，最多 60 張，丟掉的不算）
function cardOut(host, extra) {
  var idx = visitIndex(false);
  var list = cardRows().filter(function (r) { return r.host === host && !r.tossed; }).sort(function (a, b) { return b.at - a.at || b.row - a.row; }).slice(0, CARD_BOX_MAX)
    .map(function (r) { return { id: r.id, at: r.at, day: r.day, name: r.name, avatar: r.avatar, picture: r.picture, design: r.design, msg: r.msg, vk: idx[r.sender] ? r.sender : '' }; });
  var out = { result: 'success', cards: list, max: CARD_MSG_MAX, box: CARD_BOX_MAX, to: extra && extra.to || '' };   // to：島主的名字（背面「寄給 ○○」，暱稱優先）
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}
// { type: 'cardSend', session, key, design, msg? }
function cardSend(input) {
  var g = visitGate(input, true); if (g.error) return g.error.own ? { result: 'error', error: '自己的島不用寄明信片啦', own: true } : g.error;
  var design = String(input.design || '');
  if (CARD_DESIGNS.indexOf(design) < 0) {
    if (!CARDS2_OPEN || CARDS2_DESIGNS.indexOf(design) < 0) return { result: 'error', error: '沒有這款明信片' };
    if (!XiaodaoRules.cardOpen(design, Date.now())) return { result: 'error', error: '這款明信片只有' + XiaodaoRules.CARD_DAYS[design].when + '寄得出去，換一款吧' };
  }
  var m = visitMsg(input.msg, CARD_MSG_MAX); if (m.error) return { result: 'error', error: m.error };
  return withLock(function () {
    var today = wishDay(), rows = cardRows();
    if (rows.some(function (r) { return r.day === today && r.host === g.key && r.sender === g.me; })) return { result: 'error', error: '今天已經寄過一張給這座島了，明天再寄', sentToday: true };
    if (rows.filter(function (r) { return r.day === today && r.sender === g.me; }).length >= CARD_PER_DAY) return { result: 'error', error: '今天已經寄了 ' + CARD_PER_DAY + ' 張明信片，郵差明天再來' };
    var who = visitWho(g.lineId), id = 'c' + Utilities.getUuid().replace(/-/g, '').slice(-12);
    var sheet = cardsSheet();
    sheet.appendRow(_w1([new Date(Date.now()), id, today, g.key, g.me, asText(who.name), who.avatar, who.picture, design, m.msg ? asText(m.msg) : '', ''], 'cardSend'));
    sheet.getRange(sheet.getLastRow(), 3).setNumberFormat('@');
    // 信箱滿了：最舊的丟掉（只算還在信箱裡的）
    var box = cardRows().filter(function (r) { return r.host === g.key && !r.tossed; }).sort(function (a, b) { return b.at - a.at || b.row - a.row; });
    box.slice(CARD_BOX_MAX).forEach(function (r) { cardSetTossed(r.row, 'full'); });
    visitDrop(g.key);
    return { result: 'success', sent: true, id: id, design: design, msg: m.msg, me: { card: { design: design, msg: m.msg, day: today, at: Date.now() } } };
  });
}
// { type: 'cardList', session }：只看得到自己的信箱
function cardList(input) {
  var g = visitGate({ session: input.session }, false); if (g.error) return g.error;
  if (overHourLimit('cardls:' + g.lineId, VISIT_BOOK_PER_HOUR)) return { result: 'error', error: '這小時翻太多次信箱了，休息一下' };
  return cardOut(g.me, { to: visitWho(g.lineId).name });
}
// { type: 'cardToss', session, id }：島主丟掉自己信箱裡的一張
function cardToss(input) {
  var g = visitGate({ session: input.session }, false); if (g.error) return g.error;
  var id = String(input.id || '');
  return withLock(function () {
    var r = cardRows().filter(function (x) { return x.id === id; })[0];
    if (!r || r.tossed) return { result: 'error', error: '找不到這張明信片' };
    if (r.host !== g.me) return { result: 'error', error: '只能丟掉自己信箱裡的明信片' };
    cardSetTossed(r.row, 'host'); visitDrop(g.me);
    return cardOut(g.me, { tossedId: id, to: visitWho(g.lineId).name });
  });
}
function gaCardList() {
  var names = {};
  playersSheet().getDataRange().getValues()._rc('gaCardList').slice(1).forEach(function (r) { if (r[1]) names[playerKey(String(r[1]))] = String(r[12] || '').replace(/^'/, '').trim() || String(r[2] || '旅人'); });
  var rows = cardRows().sort(function (a, b) { return b.at - a.at; }).slice(0, CARD_ADMIN_LIST);
  return { result: 'success', open: VISIT_OPEN, list: rows.map(function (r) { return { id: r.id, at: r.at, day: r.day, hostName: names[r.host] || '（找不到）', senderName: r.name || names[r.sender] || '旅人', design: r.design, msg: r.msg, tossed: r.tossed }; }) };
}
function gaCardToss(input) {
  var id = String(input.id || '');
  var out = withLock(function () {
    var r = cardRows().filter(function (x) { return x.id === id; })[0];
    if (!r) return { result: 'error', error: '找不到這張明信片' };
    if (!r.tossed) { cardSetTossed(r.row, 'admin'); visitDrop(r.host); }
    return null;
  });
  return out || gaCardList();
}

// ===== 前夫的備份鑰匙（2026-12-07，使用者要的「讓前夫偷他拜訪的小島收益，不會太多就幾千，主要有趣」）=====
// 道具：PERK_TYPES.exkey（只能由 admin 後台發、可以收回，跟其他專屬道具一樣「有／沒有」；商店不賣）。**不會用掉**（使用者 2026-12-07：「有道具就能一直開」）。
//   有沒有放在 islandVisit 回的 exkey（只給本人）。
// 作客時在家門口「用備份鑰匙」：後端先把島主每個設施的金庫照時間補到現在（跟 rentCollect 一樣的 rentSettle），挑最多的那個，
//   偷 min(金庫, 隨機 $2,000～$5,000)；金庫都不到 $1,000 → 白跑一趟（不記、不算今天那一次）。
// 上限：同一人同一座島一天一次；同一座島一天最多被偷 STEAL_HOST_DAY 次（第 4 次擋下、不消耗）。不能偷自己的島。島主沒辦法防（只能勤收租）。
// 錢進小偷錢包，記 earned.steal（會員中心「前夫的外快」），不算打工・榜、不算身價；島主那筆從金庫扣（不寫 rentGot），金庫上留腳印（meta.trace）到下次收那個設施的租。
// 身分：島主那邊一律是「前夫」。Steals 分頁存小偷的玩家代號（給 admin 看真名），任何公開回應、島主的回應、小日記都不放小偷的名字或代號。
// Sheet Steals（自動建）：A timestamp、B id、C day（台灣日期）、D host（島主的玩家代號）、E thief（小偷的玩家代號）、F fac（設施）、G amount、H perk（用的是哪一筆 Perks 的鑰匙）
var STEAL_OPEN = true;             // 2026-12-07 15:44 使用者說「上線」（要下架跟 xiaodao.html 的 STEAL_OPEN 一起改 false）。以前：關著的時候只有 VISIT_TESTERS 名單裡的人用得到；admin 發鑰匙不受開關限制
var STEAL_HEADERS = ['timestamp', 'id', 'day', 'host', 'thief', 'fac', 'amount', 'perk'];
var STEAL_MIN = 2000, STEAL_MAX = 5000, STEAL_FLOOR = 1000;   // 偷 $2,000～$5,000（不超過金庫）；金庫最多的那個不到 $1,000 就白跑一趟
var STEAL_HOST_DAY = 3;            // 同一座島一天最多被偷幾次
var STEAL_PER_HOUR = 30;           // 每人每小時最多按幾次
var STEAL_FAC_NAME = { house: '家', garage: '車庫', dock: '碼頭', airfield: '停機坪', launchpad: '發射台', resort: '度假村', yeshi: '夜市' };   // 「從車庫的金庫摸到」用的
var STEAL_RECENT = 20;             // 島主進島時回最近幾筆（只有時間、金額、設施）

function stealSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Steals');
  if (!sheet) { sheet = ss.insertSheet('Steals'); sheet.appendRow(_w1(STEAL_HEADERS, 'stealSheet')); sheet.setFrozenRows(1); }
  return sheet;
}
function stealRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = ss.getSheetByName('Steals'), out = [];
  if (!sheet) return out;
  var n = sheet.getLastRow() - 1; if (n < 1) return out;
  var t = function (v) { return v instanceof Date ? v.getTime() : (Date.parse(v) || 0); }, str = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };
  sheet.getRange(2, 1, n, STEAL_HEADERS.length).getValues()._rc('stealRows').forEach(function (r, i) {
    if (!r[1]) return;
    out.push({ row: i + 2, at: t(r[0]), id: String(r[1]), day: str(r[2] instanceof Date ? Utilities.formatDate(r[2], 'Asia/Taipei', 'yyyy-MM-dd') : r[2]), host: str(r[3]), thief: str(r[4]), fac: str(r[5]), amount: Number(r[6]) || 0, perk: str(r[7]) });
  });
  return out;
}
function stealState(me, hostKey) {
  var today = wishDay(), rows = stealRows().filter(function (r) { return r.day === today && r.host === hostKey; });
  return rows.some(function (r) { return r.thief === me; }) ? 'again' : rows.length >= STEAL_HOST_DAY ? 'busy' : 'ok';
}
function stealAllowed(lineId) { return STEAL_OPEN || visitTesters().indexOf(playerKey(lineId)) >= 0; }
// 這個人有沒有備份鑰匙（Perks 裡效果是 exkey、沒收回、沒過期的那一筆；沒有回 null）
function stealKey(lineId) {
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Perks')) return null;
  var lib = readLib(false);
  return readPerks().filter(function (x) { return x.active && x.lineId === lineId && perkInfo(x.perk, lib).effect === 'exkey'; })[0] || null;
}
// 島主進島時：最近被偷的（時間、金額、設施），網頁拿來跳「前夫來過」的紙條；沒有小偷是誰
function stealSummary(hostKey) {
  return stealRows().filter(function (r) { return r.host === hostKey; }).sort(function (a, b) { return b.at - a.at; }).slice(0, STEAL_RECENT)
    .map(function (r) { return { at: r.at, amount: r.amount, k: r.fac }; });
}

// { type: 'islandSteal', session, key }：用備份鑰匙偷 key 那座島（鑰匙不會用掉）
function islandSteal(input) {
  var g = visitGate(input, true);
  if (g.error) { if (g.error.own) return { result: 'error', error: '自己的島不用偷啦，直接收租就好', own: true }; return g.error; }
  if (!stealAllowed(g.lineId)) return { result: 'error', error: '備份鑰匙還沒開放', closed: true };
  if (overHourLimit('steal:' + g.lineId, STEAL_PER_HOUR)) return { result: 'error', error: '這小時鑰匙轉太多次了，休息一下' };
  var hostId = visitIndex(false)[g.key]; if (!hostId) return { result: 'error', error: '找不到這座島', missing: true };
  return withLock(function () {
    var key = stealKey(g.lineId);
    if (!key) return { result: 'error', error: '你身上沒有備份鑰匙', nokey: true };
    var today = wishDay(), rows = stealRows().filter(function (r) { return r.day === today && r.host === g.key; });
    if (rows.some(function (r) { return r.thief === g.me; })) return { result: 'error', error: '今天已經摸進這座島一次了，明天再來', again: true };
    if (rows.length >= STEAL_HOST_DAY) return { result: 'error', error: '這座島今天被前夫光顧太多次了', busy: true };
    var R = XiaodaoRules, rec = islandRec(hostId), m = rec.meta, now = Date.now();
    if (!rec.row) return { result: 'error', error: '找不到這座島', missing: true };
    m.rent = R.rentSettle(m.rent, rec.data, now);   // 跟收租一樣：先照時間把金庫補到現在
    var best = '', bank = 0;
    Object.keys(m.rent).forEach(function (k) { if (!R.level(rec.data, k)) return; var b = Number(m.rent[k].bank) || 0; if (b > bank) { bank = b; best = k; } });
    if (!best || bank < STEAL_FLOOR) return { result: 'success', empty: true, amount: 0 };   // 白跑一趟：不記、不算今天那一次
    var amount = Math.min(Math.floor(bank), STEAL_MIN + Math.floor(Math.random() * (STEAL_MAX - STEAL_MIN + 1)));
    var p = findPlayer(g.lineId); if (!p) return { result: 'unauthorized' };
    // 島主：金庫扣掉、留腳印、小日記一行（不加存檔版本號，跟訪客簿的小日記一樣）
    m.rent[best].bank = Math.max(0, (Number(m.rent[best].bank) || 0) - amount);
    m.trace = m.trace || {}; var tr0 = m.trace[best]; m.trace[best] = { at: now, amt: (tr0 && typeof tr0 === 'object' ? Number(tr0.amt) || 0 : 0) + amount };   // 腳印：點了寫「從○○摸走 $X」（收那個設施的租就擦掉）
    m.stolen = (m.stolen || 0) + amount;
    if (R.diaryThief) R.diaryThief(rec.data, now, best, amount, Math.floor(Math.random() * 4));
    writeIsland(hostId, rec);
    // 小偷：錢進錢包（earned.steal，不算打工・榜、不算身價）
    p.money = Math.min(WALLET_MAX, p.money + amount);
    p.earned = addEarned(p.earned, { steal: { times: 1, total: amount, best: amount } });
    writeWallet(p);
    stealSheet().appendRow(_w1([new Date(now), 's' + Utilities.getUuid().replace(/-/g, '').slice(-12), today, g.key, g.me, best, amount, key.id], 'islandSteal'));
    stealSheet().getRange(stealSheet().getLastRow(), 3).setNumberFormat('@');
    return { result: 'success', amount: amount, k: best, fac: STEAL_FAC_NAME[best] || '', wallet: walletView(p) };
  });
}

// admin：前夫紀錄（真名只在這裡）。最新 100 筆＋每個人偷了多少、每座島被偷多少
function gaStealList() {
  var rows = stealRows().sort(function (a, b) { return b.at - a.at; }), names = {};
  gaPlayerRows().forEach(function (p) { names[p.key] = p.name; });
  var by = {}, total = 0;
  rows.forEach(function (r) { var t = by[r.thief] || (by[r.thief] = { key: r.thief, name: names[r.thief] || '（找不到這個玩家）', times: 0, total: 0 }); t.times++; t.total += r.amount; total += r.amount; });
  return { result: 'success', total: total, times: rows.length,
    thieves: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.total - a.total; }),
    list: rows.slice(0, VISIT_ADMIN_LIST).map(function (r) { return { id: r.id, at: r.at, day: r.day, thiefKey: r.thief, thiefName: names[r.thief] || '（找不到這個玩家）', hostKey: r.host, hostName: names[r.host] || '（找不到這座島的主人）', k: r.fac, fac: STEAL_FAC_NAME[r.fac] || r.fac, amount: r.amount }; }) };
}

// ===== 功德・山（2026-12-02，原本是海上的功德・嶼，同一天改成家後面的山上；API 名字照舊 isle*）=====
// 小島外海的聯外島，廟跟著功德位階長大：位階到了才「可以」擴建，要不要擴建玩家自己按（免費，一次升一階）。
// 每天（台灣日期）可以辦一次廟會，香油錢照「蓋到哪一階」直接加進帳號（earned.fair），不算進功德累計（不然會循環升階）。
// Saves 分頁同一張（game = 'gongdeyu'）：D rev、F data { built, stage }、G meta { created, fair（最後辦的日期）, fairs, E（廟會累計拿多少）}、I 蓋到第幾階、J 廟會累計。
var ISLE_TIERS = [0, 10000, 50000, 200000, 1000000];   // 跟 assets/gongde.js 的 TIERS 一樣（路人、善信、功德主、大護法、活菩薩）
var ISLE_FAIR = [0, 6666, 16888, 36888, 88888];         // 每階一天的廟會香油錢（使用者 2026-12-02 定的吉祥數）
var ISLE_NAMES = ['路人', '善信', '功德主', '大護法', '活菩薩'];

function isleEligible(p) {
  var d = Number((p.gongde || {}).donated) || 0, t = 0;
  for (var i = 0; i < ISLE_TIERS.length; i++) if (d >= ISLE_TIERS[i]) t = i;
  return t;
}
function isleRec(lineId) {
  var rec = findSave(lineId, 'gongdeyu');
  if (!rec) return { row: 0, rev: 0, created: new Date(), data: { built: 0, stage: 0 }, meta: { created: Date.now(), fair: '', fairs: 0, E: 0 } };
  var b = Math.round(Number((rec.data || {}).built) || 0);
  rec.data = { built: Math.max(0, Math.min(4, b)), stage: 0 };
  rec.data.stage = rec.data.built;
  rec.meta = rec.meta || {};
  return rec;
}
function isleOut(p, rec, extra) {
  var built = rec.data.built, today = wishDay();
  var out = { result: 'success', built: built, eligible: isleEligible(p), donated: Number((p.gongde || {}).donated) || 0,
    fairToday: rec.meta.fair === today, fairAmount: ISLE_FAIR[built], fairs: rec.meta.fairs || 0, fairGot: rec.meta.E || 0,
    tiers: ISLE_TIERS, fair: ISLE_FAIR, wallet: walletView(p) };
  Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
  return out;
}
// 讀：{ type: 'isleLoad', session }
function isleLoad(input) {
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var p = findPlayer(lineId);
  if (!p) return { result: 'unauthorized' };
  return isleOut(p, isleRec(lineId));
}
// 功德・山還沒開放（使用者 2026-12-02：「先下架，我還沒說要上」）：擴建、辦廟會都擋掉，讀可以。開放時改 true、重新部署
var ISLE_OPEN = true;   // 2026-12-02 17:16 使用者：「上線」
// 擴建：{ type: 'isleBuild', session, to }，to 只能是現在的下一階，而且位階要到
function isleBuild(input) {
  if (!ISLE_OPEN) return { result: 'error', error: '功德・山還沒開放' };
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  var to = Math.round(Number(input.to));
  if (!(to >= 1 && to <= 4)) return { result: 'error', error: '要蓋到哪一階看不懂' };
  return withLock(function () {
    var p = findPlayer(lineId);
    if (!p) return { result: 'unauthorized' };
    var rec = isleRec(lineId), el = isleEligible(p);
    if (to !== rec.data.built + 1) return isleOut(p, rec, { result: 'error', error: '一次蓋一階就好（現在是第 ' + rec.data.built + ' 階）' });
    if (to > el) return isleOut(p, rec, { result: 'error', error: '功德還不夠：要到「' + ISLE_NAMES[to] + '」才蓋得了' });
    rec.data = { built: to, stage: to };
    rec.rev = (rec.rev || 0) + 1;
    writeSave(lineId, 'gongdeyu', rec);
    return isleOut(p, rec, { builtNow: to });
  });
}
// 辦廟會：{ type: 'isleFair', session }，一天一次，香油錢直接加進帳號
function isleFair(input) {
  if (!ISLE_OPEN) return { result: 'error', error: '功德・山還沒開放' };
  var lineId = sessionUser(input.session);
  if (!lineId) return { result: 'unauthorized' };
  return withLock(function () {
    var p = findPlayer(lineId);
    if (!p) return { result: 'unauthorized' };
    var rec = isleRec(lineId), today = wishDay(), built = rec.data.built;
    if (built < 1) return isleOut(p, rec, { result: 'error', error: '山上還沒有廟，先擴建' });
    if (rec.meta.fair === today) return isleOut(p, rec, { result: 'error', error: '今天的廟會辦過了，明天再來' });
    var reward = ISLE_FAIR[built];
    p.money = Math.min(WALLET_MAX, p.money + reward);
    p.earned = addEarned(p.earned, { fair: { times: 1, total: reward, best: reward } });
    writeWallet(p);
    rec.meta.fair = today; rec.meta.fairs = (rec.meta.fairs || 0) + 1; rec.meta.E = (rec.meta.E || 0) + reward;
    rec.rev = (rec.rev || 0) + 1;
    writeSave(lineId, 'gongdeyu', rec);
    return isleOut(p, rec, { reward: reward });
  });
}
