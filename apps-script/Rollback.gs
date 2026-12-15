// 退回舊後端：把新後端（Cloudflare D1）的資料整份寫回這份試算表（2026-12-14，後端搬家用）
// **平常完全不會用到**。只有切換到新後端以後 24 小時內出了大問題、要換回 Apps Script，才在編輯器選 rollbackFromD1 按「執行」。
// 步驟在 docs/plans/backend-d1/switch.md 的「退回」。搬家兩個禮拜後沒問題，這個檔案整個刪掉。
//
// 會先檢查三件事，有一件不對就停、什麼都不改：這邊還在暫停（admin 後台「搬家・暫停」）、Worker 現在用的是正式的新後端、而且新後端也暫停了。
// 寫之前先把現在的試算表備份一份到雲端硬碟。資料全部拿齊、換算完才開始寫；中間失敗可以再執行一次，會從頭重寫。
// 網頁叫不到這支：doPost 沒有接它。

// 欄位：[試算表的標題, 資料表的欄, 種類]。種類：t 時間、s 文字、n 數字、b 是不是。順序要跟 Code.gs 寫的一樣
var ROLLBACK_PLAN = {
  Sessions: ['sessions', [['created', 'created_at', 't'], ['session', 'session', 's'], ['line_id', 'line_id', 's'], ['last_used', 'last_used', 't']]],
  PerkLib: ['perk_lib', [['created', 'created_at', 't'], ['id', 'id', 's'], ['name', 'name', 's'], ['effect', 'effect', 's'], ['line', 'line', 's'], ['retired_at', 'retired_at', 't'], ['updated', 'updated_at', 't']]],
  Perks: ['perks', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['line_id', 'line_id', 's'], ['perk', 'perk', 's'], ['note', 'note', 's'], ['expires', 'expires_at', 't'], ['revoked_at', 'revoked_at', 't'], ['key', 'key', 's']]],
  Bookings: ['bookings', [['timestamp', 'created_at', 't'], ['room_name', 'room_name', 's'], ['guest_name', 'guest_name', 's'], ['phone', 'phone', 's'], ['check_in', 'check_in', 's'], ['check_out', 'check_out', 's'], ['status', 'status', 's'], ['id', 'id', 's'], ['guests', 'guests', 'n'], ['email', 'email', 's'], ['confirm_mailed', 'confirm_mailed', 't']]],
  Tickets: ['tickets', [['timestamp', 'created_at', 't'], ['booking_id', 'booking_id', 's'], ['seat', 'seat', 'n'], ['name', 'name', 's'], ['email', 'email', 's']]],
  Reviews: ['reviews', [['留言時間', 'created_at', 't'], ['姓名', 'name', 's'], ['評分', 'rating', 'n'], ['留言', 'message', 's']]],
  Bonuses: ['bonuses', [['timestamp', 'created_at', 't'], ['code', 'code', 's'], ['amount', 'amount', 'n'], ['note', 'note', 's'], ['max', 'max', 'n'], ['status', 'status', 's']]],
  BonusClaims: ['bonus_claims', [['timestamp', 'created_at', 't'], ['code', 'code', 's'], ['device', 'device', 's']]],
  Jubao: ['jubao', [['timestamp', 'created_at', 't'], ['date', 'day', 's'], ['line_id', 'line_id', 's'], ['prize', 'prize', 'n'], ['kind', 'kind', 's']]],
  JubaoGifts: ['jubao_gifts', [['timestamp', 'created_at', 't'], ['line_id', 'line_id', 's'], ['n', 'n', 'n'], ['note', 'note', 's'], ['key', 'key', 's']]],
  Policies: ['policies', [['created', 'created_at', 't'], ['id', 'id', 's'], ['line_id', 'line_id', 's'], ['plan', 'plan', 's'], ['amount', 'amount', 'n'], ['rate', 'rate', 'n'], ['start', 'start_at', 't'], ['end', 'end_at', 't'], ['status', 'status', 's'], ['closed', 'closed_at', 't'], ['payout', 'payout', 'n']]],
  Trades: ['stock_trades', [['timestamp', 'created_at', 't'], ['line_id', 'line_id', 's'], ['code', 'code', 's'], ['side', 'side', 's'], ['shares', 'shares', 'n'], ['price', 'price', 'n'], ['amount', 'amount', 'n'], ['fee', 'fee', 'n'], ['pl', 'pl', 'n'], ['kind', 'kind', 's'], ['money', 'money', 'n']]],
  News: ['news', [['day', 'day', 'n'], ['published', 'published_at', 't'], ['code', 'code', 's'], ['claim', 'claim', 's'], ['real', 'real', 's'], ['size', 'size', 'n'], ['truth', 'truth', 'b'], ['title', 'title', 's'], ['source', 'source', 's'], ['reply', 'reply', 's'], ['foot', 'foot', 's']]],
  NewsLines: ['news_lines', [['code', 'code', 's'], ['name', 'name', 's'], ['dir', 'dir', 's'], ['kind', 'kind', 's'], ['text', 'text', 's'], ['on', 'on_', 'n']]],
  CoinTrades: ['coin_trades', [['timestamp', 'created_at', 't'], ['line_id', 'line_id', 's'], ['coin', 'coin', 's'], ['kind', 'kind', 's'], ['dir', 'dir', 's'], ['lev', 'lev', 'n'], ['units', 'units', 'n'], ['price', 'price', 'n'], ['amount', 'amount', 'n'], ['fee', 'fee', 'n'], ['pl', 'pl', 'n'], ['money', 'money', 'n']]],
  SportMatches: ['sport_matches', [['id', 'id', 's'], ['no', 'no', 's'], ['date', 'date', 's'], ['time', 'time', 's'], ['start', 'start_at', 'n'], ['venue', 'venue', 's'], ['home', 'home', 's'], ['away', 'away', 's'], ['status', 'status', 's'], ['home_sets', 'home_sets', 'n'], ['away_sets', 'away_sets', 'n'], ['updated', 'updated_at', 't'], ['manual', 'manual', 's']]],
  Bets: ['bets', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['line_id', 'line_id', 's'], ['match', 'match_id', 's'], ['kind', 'kind', 's'], ['pick', 'pick', 's'], ['amount', 'amount', 'n'], ['status', 'status', 's'], ['payout', 'payout', 'n'], ['settled', 'settled_at', 't'], ['result', 'result', 's']]],
  IslandLog: ['island_log', [['timestamp', 'created_at', 't'], ['player', 'line_id', 's'], ['name', 'name', 's'], ['cat', 'cat', 's'], ['item', 'item', 's'], ['qty', 'qty', 'n'], ['amount', 'amount', 'n'], ['wallet', 'wallet', 'n']]],
  Visits: ['visits', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['day', 'day', 's'], ['host', 'host', 's'], ['guest', 'guest', 's'], ['name', 'name', 's'], ['avatar', 'avatar', 's'], ['picture', 'picture', 's'], ['msg', 'msg', 's'], ['stamp', 'stamp', 'b'], ['like', 'like_', 'b'], ['erased', 'erased', 's'], ['updated', 'updated_at', 't']]],
  Postcards: ['postcards', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['day', 'day', 's'], ['host', 'host', 's'], ['sender', 'sender', 's'], ['name', 'name', 's'], ['avatar', 'avatar', 's'], ['picture', 'picture', 's'], ['design', 'design', 's'], ['msg', 'msg', 's'], ['tossed', 'tossed', 's']]],
  Steals: ['steals', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['day', 'day', 's'], ['host', 'host', 's'], ['thief', 'thief', 's'], ['fac', 'fac', 's'], ['amount', 'amount', 'n'], ['perk', 'perk', 's']]],
  Wishes: ['wishes', [['timestamp', 'created_at', 't'], ['id', 'id', 's'], ['line_id', 'line_id', 's'], ['kind', 'kind', 's'], ['text', 'text', 's'], ['status', 'status', 's'], ['reply', 'reply', 's'], ['voters', 'voters', 's'], ['hidden', 'hidden', 'b'], ['replied_at', 'replied_at', 't']]],
  // 紅包・發（2026-12-15）
  Hongbao: ['hongbao', [['timestamp', 'created_at', 't'], ['code', 'code', 's'], ['sender', 'sender', 's'], ['name', 'name', 's'], ['avatar', 'avatar', 's'], ['picture', 'picture', 's'], ['amount', 'amount', 'n'], ['n', 'n', 'n'], ['note', 'note', 's'], ['left', 'left_amount', 'n'], ['left_n', 'left_n', 'n'], ['status', 'status', 's'], ['expires', 'expires_at', 't'], ['refund', 'refund', 'n'], ['mode', 'mode', 's']]],
  HongbaoClaims: ['hongbao_claims', [['timestamp', 'created_at', 't'], ['code', 'code', 's'], ['line_id', 'line_id', 's'], ['name', 'name', 's'], ['avatar', 'avatar', 's'], ['picture', 'picture', 's'], ['amount', 'amount', 'n']]]
};
// 打工、功德紀錄：分頁 → [work_logs 的 game, 標題]
var ROLLBACK_LOGS = {
  Washes: ['wash', WASH_HEADERS], Cleans: ['clean', CLEAN_HEADERS], Farms: ['farm', FARM_HEADERS], Wifis: ['wifi', WIFI_HEADERS], Zaocans: ['zaocan', ZAOCAN_HEADERS], Desserts: ['dessert', DESSERT_HEADERS],
  Stacks: ['stack', STACK_HEADERS], Ships: ['ship', SHIP_HEADERS], Mines: ['mine', MINE_HEADERS], Fishes: ['fish', FISH_HEADERS], Gongde: ['gongde', GONGDE_HEADERS]
};

// 文字前面加「'」：電話開頭的 0、「3:1」、日期才不會被試算表改掉；讀出來不會有那一撇
function rollbackCell(v, kind) {
  if (v === null || v === undefined || v === '') return '';
  if (kind === 't') return new Date(Number(v));
  if (kind === 'n') return Number(v);
  if (kind === 'b') return !!v;
  return "'" + String(v);
}

// 新後端的資料 → 每張分頁的列（含標題列）。只換算、不寫
function rollbackSheets(tables) {
  var list = function (name) {
    var t = tables[name]; if (!t) throw new Error('新後端少了 ' + name + ' 這張表，沒有寫回任何東西');
    return t.rows.map(function (r) { var o = {}; t.cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
  };
  var byTime = function (a, b) { return a.created_at - b.created_at; }, out = {};
  Object.keys(ROLLBACK_PLAN).forEach(function (name) {
    var plan = ROLLBACK_PLAN[name], rows = list(plan[0]);
    if (name === 'News') rows.sort(function (a, b) { return a.day - b.day || a.seq - b.seq; });
    if (name === 'BonusClaims' || name === 'Tickets') rows.sort(byTime);   // 沒有流水號的表：照時間排
    out[name] = [plan[1].map(function (c) { return c[0]; })].concat(rows.map(function (o) { return plan[1].map(function (c) { return rollbackCell(o[c[1]], c[2]); }); }));
  });
  // 玩家：收入、同步過的編號在另外兩張表
  var earned = {}, syncs = {};
  list('player_earned').forEach(function (e) { (earned[e.line_id] = earned[e.line_id] || {})[e.kind] = { times: e.times, total: e.total, best: e.best }; });
  list('wallet_syncs').sort(function (a, b) { return a.at - b.at; }).forEach(function (s) { (syncs[s.line_id] = syncs[s.line_id] || []).push(s.sid); });
  out.Players = [['created', 'line_id', 'name', 'picture', 'money', 'spent', 'earned', 'updated', 'gongde', 'shop', 'syncs', 'stock', 'nick', 'avatar', 'coin']].concat(list('players').map(function (p) {
    return [new Date(p.created_at), "'" + p.line_id, rollbackCell(p.name, 's'), rollbackCell(p.picture, 's'), p.money, p.spent, JSON.stringify(earned[p.line_id] || {}), new Date(p.updated_at), p.gongde, p.shop,
      JSON.stringify((syncs[p.line_id] || []).slice(-SYNC_IDS_KEPT)), p.stock, rollbackCell(p.nick, 's'), rollbackCell(p.avatar, 's'), p.coin];
  }));
  // 存檔：太長的切成好幾格（跟 Code.gs 一樣）
  out.Saves = [['created', 'line_id', 'game', 'rev', 'updated', 'data', 'meta', 'name', 'stage', 'earned']].concat(list('saves').map(function (s) {
    var cells = saveSplit(s.data);
    return [new Date(s.created_at), "'" + s.line_id, s.game, s.rev, new Date(s.updated_at), cells[0], s.meta, rollbackCell(s.name, 's'), s.stage, s.earned].concat(cells.slice(1));
  }));
  // 股價：一檔一欄
  out.Prices = [['slot', 'time'].concat(STOCKS.map(function (s) { return s.code + ' ' + s.name; }))].concat(list('stock_prices').sort(function (a, b) { return a.slot - b.slot; }).map(function (r) {
    var p = JSON.parse(r.prices); return [r.slot, new Date(r.at)].concat(STOCKS.map(function (s) { return p[s.code] == null ? '' : p[s.code]; }));
  }));
  // 打工、功德：照標題放，其他欄位在 data 裡
  var logs = {}; list('work_logs').forEach(function (w) { (logs[w.game] = logs[w.game] || []).push(w); });
  Object.keys(ROLLBACK_LOGS).forEach(function (name) {
    var game = ROLLBACK_LOGS[name][0], head = ROLLBACK_LOGS[name][1];
    out[name] = [head.slice()].concat((logs[game] || []).sort(byTime).map(function (w) {
      var d = JSON.parse(w.data);
      return head.map(function (h) {
        if (h === 'timestamp') return new Date(w.created_at);
        if (h === 'at') return new Date(w.at);
        if (h === 'total' && game !== 'gongde') return w.total;
        var v = h === 'line_id' || h === 'device' || h === 'grade' || h === 'mode' || h === 'ms' ? w[h] : d[h];
        if (v === null || v === undefined || v === '') return '';
        return typeof v === 'object' ? "'" + JSON.stringify(v) : typeof v === 'string' ? "'" + v : v;
      });
    }));
  });
  return out;
}

function rollbackFromD1() {
  if (!movedAt()) throw new Error('這邊沒有暫停：先在 admin 後台按「搬家・暫停」。什麼都沒改。');
  var first = workerExportPage(null, 0, true);
  if (!first.live) throw new Error('Worker 現在用的不是正式的新後端（可能是測試資料庫）。什麼都沒改。');
  if (!first.paused) throw new Error('新後端還沒暫停：Worker 的 PAUSE 要先改成 1，不然寫到一半還有人在存。什麼都沒改。');
  var tables = {}, total = 0;
  first.tables.forEach(function (name) {
    var t = tables[name] = { cols: [], rows: [] }, after = 0;
    do {
      var r = workerExportPage(name, after, true);
      if (r.cols.length) t.cols = r.cols;
      t.rows = t.rows.concat(r.rows);
      after = r.next;
    } while (after);
    total += t.rows.length;
  });
  var out = rollbackSheets(tables), ss = SpreadsheetApp.getActiveSpreadsheet();
  if (out.Players.length < 2) throw new Error('新後端一個玩家都沒有，不對勁。什麼都沒改。');
  Logger.log('先備份現在的試算表：' + backupSheet().msg);
  var report = [];
  Object.keys(out).forEach(function (name) {
    var rows = out[name], w = rows[0].length, sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    rows.slice(1).forEach(function (r) { w = Math.max(w, r.length); });
    rows = rows.map(function (r) { r = r.slice(); while (r.length < w) r.push(''); return r; });
    if (sheet.getMaxRows() < rows.length) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length - sheet.getMaxRows());
    if (sheet.getMaxColumns() < w) sheet.insertColumnsAfter(sheet.getMaxColumns(), w - sheet.getMaxColumns());
    sheet.clearContents();
    sheet.getRange(1, 1, rows.length, w).setValues(rows);
    report.push(name + ' ' + (rows.length - 1));
  });
  var board = ss.getSheetByName('Board'); if (board) board.clearContents();   // 排行榜讀到第幾列：從頭讀
  // 設定（公告、國安基金、創始執行長……）。股價的鑰匙這邊本來就有，新後端不會給
  var props = PropertiesService.getScriptProperties(), kv = {};
  tables.kv.rows.forEach(function (r) { kv[r[tables.kv.cols.indexOf('key')]] = r[tables.kv.cols.indexOf('value')]; });
  EXPORT_PROPS.forEach(function (k) { if (k === 'STOCK_SEED') return; if (kv[k] != null) props.setProperty(k, kv[k]); else props.deleteProperty(k); });
  SpreadsheetApp.flush();
  Logger.log('寫回來了，共 ' + total + ' 列：' + report.join('、') + '。等十分鐘讓快取過期，再到 admin 後台按「恢復網站」。');
  return report;
}
