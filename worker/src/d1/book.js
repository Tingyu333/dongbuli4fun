// 會寫資料的請求用的「記憶體試算表」（2026-12-13）
// 1. 從 D1 撈出這次要用的列，放進 Sheet；2. 跑 Code.gs 原本的函式（rules.gen.js），它以為自己在讀寫試算表；
// 3. 跑完比對哪幾格變了，換成 SQL，用一個 batch 一次寫進 D1（D1 的 batch 是一筆交易：全部成功，或全部不算）。
//
// 舊後端用排隊（LockService）避免兩支手機同時改同一個人。這裡改用版本號：players.rev 每寫一次加一，
// 寫的時候發現 rev 跟剛才讀的不一樣（有人先寫了），就故意寫 NULL 讓整包失敗、重讀重算一次（見 run()）。
import { rulesWith, toRow } from './host.js';

const R0 = rulesWith();
const clean = v => (v == null ? '' : typeof v === 'string' ? v.replace(/^'/, '') : v);   // 試算表會把開頭的 ' 吃掉（asText 加的）
const same = (a, b) => (a instanceof Date || b instanceof Date ? +a === +b && typeof a === typeof b : a === b);

export class Sheet {
  constructor(head, rows = []) { this.head = head; this.gone = []; this.rows = rows.map(c => ({ was: c.slice(), now: c.slice() })); }
  at(r) { if (r === 1) return this.head; while (this.rows.length < r - 1) this.rows.push({ was: null, now: [] }); return this.rows[r - 2].now; }
  // 回到剛讀進來的樣子（算到一半發現少一個檔，抓回來要重算）
  reset() { this.rows = this.rows.concat(this.gone).filter(r => r.was).map(r => ({ was: r.was, now: r.was.slice() })); }
  getLastRow() { return this.rows.length + 1; }
  getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.now.length), this.head.length); }
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
  setFrozenRows() {}
  getMaxColumns() { return 26; }   // 夠寬了，規則不用自己加欄
  deleteRow(r) { this.gone.push(...this.rows.splice(r - 2, 1)); }
  appendRow(cells) { this.rows.push({ was: null, now: cells.map(clean) }); return this; }
  getRange(r, c, n = 1, m = 1) {
    const sheet = this, read = (i, j) => (r + i === 1 ? sheet.head : sheet.rows[r + i - 2]?.now || [])[c - 1 + j] ?? '';
    return {
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => read(i, j))),
      getValue: () => read(0, 0),
      setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { sheet.at(r + i)[c - 1 + j] = clean(x); })); return this; },
      setValue(v) { sheet.at(r)[c - 1] = clean(v); return this; },
      setNumberFormat() { return this; },
    };
  }
}

// ===== 有變的格子 → SQL =====
const ms = v => (v instanceof Date ? v.getTime() : v === '' || v == null ? null : Number.isFinite(+v) ? +v : Date.parse(v));
// 錢一定要是整數：算錯變成小數、NaN 就整包不寫，不要把壞的數字存進去
const whole = v => { const n = Number(v === '' ? 0 : v); if (!Number.isSafeInteger(n)) throw new Error('錢包算出來不是整數：' + v); return n; };
const text = v => String(v ?? '');
const json = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } };
const flag = v => (v ? 1 : 0);
const setsOf = v => (v === '' || v == null ? null : whole(v));   // 還沒比完是空的，不是 0 局
const COLS = {   // 試算表第幾欄 → [D1 欄位, 怎麼轉]
  Players: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['name', text], 3: ['picture', text], 4: ['money', whole], 5: ['spent', whole], 7: ['updated_at', ms], 8: ['gongde', v => text(v) || '{}'], 9: ['shop', v => text(v) || '{}'], 11: ['stock', v => text(v) || '{}'], 12: ['nick', text], 13: ['avatar', text], 14: ['coin', v => text(v) || '{}'] },
  Sessions: { 0: ['created_at', ms], 1: ['session', text], 2: ['line_id', text], 3: ['last_used', ms] },
  Policies: { 0: ['created_at', ms], 1: ['id', text], 2: ['line_id', text], 3: ['plan', text], 4: ['amount', whole], 5: ['rate', Number], 6: ['start_at', ms], 7: ['end_at', ms], 8: ['status', text], 9: ['closed_at', ms], 10: ['payout', whole] },
  Jubao: { 0: ['created_at', ms], 1: ['day', text], 2: ['line_id', text], 3: ['prize', whole], 4: ['kind', text] },
  Perks: { 0: ['created_at', ms], 1: ['id', text], 2: ['line_id', text], 3: ['perk', text], 4: ['note', text], 5: ['expires_at', ms], 6: ['revoked_at', ms], 7: ['key', text] },
  PerkLib: { 0: ['created_at', ms], 1: ['id', text], 2: ['name', text], 3: ['effect', text], 4: ['line', text], 5: ['retired_at', ms], 6: ['updated_at', ms] },
  Bonuses: { 0: ['created_at', ms], 1: ['code', text], 2: ['amount', whole], 3: ['note', text], 4: ['max', whole], 5: ['status', text] },
  Trades: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['code', text], 3: ['side', text], 4: ['shares', whole], 5: ['price', Number], 6: ['amount', whole], 7: ['fee', whole], 8: ['pl', whole], 9: ['kind', text], 10: ['money', whole] },
  CoinTrades: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['coin', text], 3: ['kind', text], 4: ['dir', text], 5: ['lev', whole], 6: ['units', Number], 7: ['price', Number], 8: ['amount', whole], 9: ['fee', whole], 10: ['pl', whole], 11: ['money', whole] },
  Bookings: { 6: ['status', text], 10: ['confirm_mailed', ms] },   // 只有這兩格會改，加新的看 TABLES
  Tickets: { 0: ['created_at', ms], 1: ['booking_id', text], 2: ['seat', whole], 3: ['name', text], 4: ['email', text] },
  Wishes: { 5: ['status', text], 6: ['reply', text], 7: ['voters', text], 8: ['hidden', v => (v ? 1 : 0)], 9: ['replied_at', ms] },
  Mails: { 0: ['created_at', ms], 1: ['kind', text], 2: ['subject', text], 3: ['body', text] },
  // 存檔：整份一列。K～Z 是試算表放不下才拆的格子，這裡用不到
  Saves: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['game', text], 3: ['rev', whole], 4: ['updated_at', ms], 5: ['data', text], 6: ['meta', text], 7: ['name', text], 8: ['stage', whole], 9: ['earned', whole] },
  Visits: { 0: ['created_at', ms], 1: ['id', text], 2: ['day', text], 3: ['host', text], 4: ['guest', text], 5: ['name', text], 6: ['avatar', text], 7: ['picture', text], 8: ['msg', text], 9: ['stamp', flag], 10: ['like_', flag], 11: ['erased', text], 12: ['updated_at', ms] },
  Postcards: { 0: ['created_at', ms], 1: ['id', text], 2: ['day', text], 3: ['host', text], 4: ['sender', text], 5: ['name', text], 6: ['avatar', text], 7: ['picture', text], 8: ['design', text], 9: ['msg', text], 10: ['tossed', text] },
  Steals: { 0: ['created_at', ms], 1: ['id', text], 2: ['day', text], 3: ['host', text], 4: ['thief', text], 5: ['fac', text], 6: ['amount', whole], 7: ['perk', text] },
  SportMatches: { 0: ['id', text], 1: ['no', text], 2: ['date', text], 3: ['time', text], 4: ['start_at', ms], 5: ['venue', text], 6: ['home', text], 7: ['away', text], 8: ['status', text], 9: ['home_sets', setsOf], 10: ['away_sets', setsOf], 11: ['updated_at', ms], 12: ['manual', text] },
  Bets: { 0: ['created_at', ms], 1: ['id', text], 2: ['line_id', text], 3: ['match_id', text], 4: ['kind', text], 5: ['pick', text], 6: ['amount', whole], 7: ['status', text], 8: ['payout', whole], 9: ['settled_at', ms], 10: ['result', text] },
  // 紅包・發（2026-12-15）
  Hongbao: { 0: ['created_at', ms], 1: ['code', text], 2: ['sender', text], 3: ['name', text], 4: ['avatar', text], 5: ['picture', text], 6: ['amount', whole], 7: ['n', whole], 8: ['note', text], 9: ['left_amount', whole], 10: ['left_n', whole], 11: ['status', text], 12: ['expires_at', ms], 13: ['refund', whole], 14: ['mode', text] },
  HongbaoClaims: { 0: ['created_at', ms], 1: ['code', text], 2: ['line_id', text], 3: ['name', text], 4: ['avatar', text], 5: ['picture', text], 6: ['amount', whole] },
};
// 玩家以外的分頁寫到哪張表。key：改舊的列時用哪幾欄找（沒寫的只能加新的列）；insert：加的時候要多檢查的；
// guard：沒有跟著玩家的版本號一起擋的欄，寫的時候要還是剛才讀到的那個值，不然寫成 NULL 讓整包失敗、重讀（這幾欄都是 NOT NULL）
const TABLES = {
  Sessions: { table: 'sessions' },
  Policies: { table: 'policies', key: [1] },
  Jubao: { table: 'jubao' },
  // 送給很多人的時候一次好幾十列，用一句寫完
  JubaoGifts: { bulk: (db, rows) => db.prepare(`INSERT INTO jubao_gifts (created_at, line_id, n, note, key)
    SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4 FROM json_each(?) ORDER BY key`).bind(JSON.stringify(rows.map(([at, id, n, note, key]) => [ms(at), id, whole(n), text(note), text(key)]))) },
  // 發道具：這個人的這個道具還是剛才讀到的那幾筆才算，按兩下才不會發兩個
  Perks: { table: 'perks', key: [1], insert: (db, v, sheet) => limited(db, 'perks', 'Perks', v, sheet, [[2, 3]]) },
  // 道具庫：同名的還是剛才讀到的那幾個才能加
  PerkLib: { table: 'perk_lib', key: [1], insert: (db, v, sheet) => limited(db, 'perk_lib', 'PerkLib', v, sheet, [[2]]) },
  Bonuses: { table: 'bonuses', key: [1] },
  // 紅包・發：剩多少錢、剩幾份、狀態寫的那一刻要還是剛才讀到的（很多人同時搶，第二個重讀就會拿到新的剩餘）；同一個人搶兩次撞唯一索引
  Hongbao: { table: 'hongbao', key: [1], guard: [9, 10, 11] },
  HongbaoClaims: { table: 'hongbao_claims' },
  Trades: { table: 'stock_trades' },
  CoinTrades: { table: 'coin_trades' },
  SportMatches: { table: 'sport_matches', key: [0] },
  Bets: { table: 'bets', key: [1] },
  Mails: { table: 'mails' },
  // 存檔：ver（寫過幾次）還是剛才讀到的才能蓋。不能看 rev：客人蓋章、前夫偷租會改島主的存檔但不加 rev
  Saves: { table: 'saves', key: [2, 1], ver: 26 },
  // 訪客簿：一人一天一座島一列（資料庫有唯一索引）。加的時候今天的人數、逛過幾座還是剛才數的才算
  Visits: { table: 'visits', key: [1], guard: [8, 9, 10, 11], insert: (db, v, sheet) => limited(db, 'visits', 'Visits', v, sheet, [[2, 4], [2, 3]]) },
  // 明信片：一天一座島一張、一天十張，同樣看剛才數的
  Postcards: { table: 'postcards', key: [1], guard: [10], insert: (db, v, sheet) => limited(db, 'postcards', 'Postcards', v, sheet, [[2, 4], [2, 3]]) },
  // 備份鑰匙：一座島一天最多三次
  Steals: { table: 'steals', insert: (db, v, sheet) => limited(db, 'steals', 'Steals', v, sheet, [[2, 3]]) },
  // 小島帳本：一次最多四十筆，用一句寫完（免費版一次請求能下的 SQL 句數有限）
  IslandLog: { bulk: (db, rows) => db.prepare(`INSERT INTO island_log (created_at, line_id, name, cat, item, qty, amount, wallet)
    SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4, value ->> 5, value ->> 6, value ->> 7 FROM json_each(?) ORDER BY key`).bind(JSON.stringify(rows.map(([at, key, name, cat, item, ...n]) => [ms(at), key, text(name), cat, item, ...n.map(whole)]))) },
  // 訂房：寫的那一刻還是沒有撞期才算，不然日期寫成 NULL 重來一次，就會看到撞期了
  Bookings: { table: 'bookings', key: [7], guard: [6], insert: (db, [at, room, guest, phone, from, to, status, id, guests, email]) => db.prepare(`INSERT INTO bookings (created_at, room_name, guest_name, phone, check_in, check_out, status, id, guests, email) VALUES (?1, ?2, ?3, ?4,
    CASE WHEN NOT EXISTS (SELECT 1 FROM bookings WHERE status <> 'cancelled' AND check_out > ?5 AND check_in < ?6) THEN ?5 END, ?6, ?7, ?8, ?9, ?10)`).bind(ms(at), text(room), text(guest), text(phone), text(from), text(to), status, id, whole(guests), text(email)) },
  // 入住券：主鍵是 (訂房, 第幾張)，兩個人同時領同一張，第二個重來就會拿到下一張
  Tickets: { table: 'tickets', key: [1, 2], guard: [4] },
  // 留言：同一句十分鐘內只留一次
  Reviews: { insert: (db, [at, name, rating, message]) => db.prepare(`INSERT INTO reviews (created_at, name, rating, message) VALUES (
    CASE WHEN NOT EXISTS (SELECT 1 FROM reviews WHERE name = ?2 AND message = ?4 AND created_at > ?1 - 600000) THEN ?1 END, ?2, ?3, ?4)`).bind(ms(at), text(name), whole(rating), text(message)) },
  // 願望：這個人的願望數還是剛才讀到的才算（一天三個、同一個願望不能許兩次，都是看讀到的算的）
  Wishes: { table: 'wishes', key: [1], guard: [7], insert: (db, [at, id, me, kind, wish], sheet) => db.prepare(`INSERT INTO wishes (created_at, id, line_id, kind, text) VALUES (
    CASE WHEN (SELECT count(*) FROM wishes WHERE line_id = ?3) = ?6 THEN ?1 END, ?2, ?3, ?4, ?5)`).bind(ms(at), id, me, kind, text(wish), sheet.rows.filter(r => r.was && r.was[2] === me).length) },
  // 股價、晚報：主鍵是時段、(哪天, 第幾則)。兩個人同時補，第二個撞主鍵、整包重來，就會看到已經補好了
  Prices: { insert: (db, [slot, , ...p]) => db.prepare('INSERT INTO stock_prices (slot, at, prices) VALUES (?, ?, ?)').bind(slot, R0.stockSlotMs(slot), JSON.stringify(Object.fromEntries(R0.STOCKS.map((s, i) => [s.code, p[i]])))) },
  News: { insert: (db, [day, at, code, claim, real, size, truth, ...t], sheet, i) => db.prepare('INSERT INTO news (day, seq, published_at, code, claim, real, size, truth, title, source, reply, foot) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(day, sheet.rows.slice(0, i).filter(r => r.now[0] === day).length, ms(at), code, claim, real, size, truth === 'true' ? 1 : 0, ...t.map(text)) },
  // 紅包：寫的那一刻還有剩、還沒收回才算，不然時間寫成 NULL 讓整包失敗、重讀（很多人同時搶最後一份）
  BonusClaims: { insert: (db, [at, code, device]) => db.prepare(`INSERT INTO bonus_claims (code, device, created_at) VALUES (?1, ?2,
    CASE WHEN (SELECT count(*) FROM bonus_claims WHERE code = ?1) < (SELECT max FROM bonuses WHERE code = ?1 AND status = 'open') THEN ?3 END)`).bind(code, device, ms(at)) },
};

// 加一列，但「同一天、同一個人（或同一座島）已經有幾列」要跟剛才讀到的一樣，不然時間寫成 NULL 讓整包失敗、重讀。by：每一種「同一個」看哪幾欄
function limited(db, table, name, cells, sheet, by) {
  const C = COLS[name], use = Object.keys(C), args = use.map(i => C[i][1](cells[i])), n = args.length;
  const same = by.map((is, j) => `(SELECT count(*) FROM ${table} WHERE ${is.map(i => `${C[i][0]} = ?${use.indexOf(String(i)) + 1}`).join(' AND ')}) = ?${n + j + 1}`).join(' AND ');
  return db.prepare(`INSERT INTO ${table} (${use.map(i => C[i][0]).join(', ')}) VALUES (${use.map((_, j) => (j ? `?${j + 1}` : `CASE WHEN ${same} THEN ?1 END`)).join(', ')})`)
    .bind(...args, ...by.map(is => sheet.rows.filter(r => r.was && is.every(i => r.was[i] === cells[i])).length));
}

function insert(db, table, cols, cells) {
  const use = Object.keys(cols).filter(i => cells[i] !== undefined && cells[i] !== '');
  return db.prepare(`INSERT INTO ${table} (${use.map(i => cols[i][0]).join(', ')}) VALUES (${use.map(() => '?').join(', ')})`).bind(...use.map(i => cols[i][1](cells[i])));
}

function playerSql(db, sheet, revs) {
  const out = [], C = COLS.Players;
  sheet.rows.forEach(({ was, now }) => {
    const id = text(now[1]), changed = was ? Object.keys(now).filter(i => !same(was[i] ?? '', now[i] ?? '')) : null;
    if (was && !changed.length) return;
    if (!id || (was && was[1] !== now[1])) throw new Error('玩家列的 line_id 不能改');
    if (!was) out.push(insert(db, 'players', C, now));   // 兩支手機同時第一次登入：第二個撞主鍵，整包失敗重來，就會讀到剛開好的帳號
    else {
      const set = changed.filter(i => C[i]).map(i => [C[i][0], C[i][1](now[i])]);
      const unknown = changed.filter(i => !C[i] && i !== '6' && i !== '10');
      if (unknown.length) throw new Error('玩家列改了不認得的欄：' + unknown.join());
      if (changed.includes('11')) set.push(['stock_open', json(now[11], {}).o?.length ? 1 : 0]);
      if (changed.includes('14')) set.push(['coin_open', json(now[14], {}).p?.length ? 1 : 0]);
      // 版本號對不上就寫 NULL：rev 是 NOT NULL，這句失敗，整個 batch 都不算
      out.push(db.prepare(`UPDATE players SET ${set.map(([k]) => k + ' = ?, ').join('')}rev = CASE WHEN rev = ? THEN rev + 1 END WHERE line_id = ?`).bind(...set.map(([, v]) => v), revs[id], id));
    }
    const a = json(was?.[6], {}), b = json(now[6], {});
    Object.keys(b).forEach(k => {
      if (a[k] && a[k].times === b[k].times && a[k].total === b[k].total && a[k].best === b[k].best) return;
      out.push(db.prepare('INSERT INTO player_earned (line_id, kind, times, total, best) VALUES (?, ?, ?, ?, ?) ON CONFLICT (line_id, kind) DO UPDATE SET times = excluded.times, total = excluded.total, best = excluded.best')
        .bind(id, k, whole(b[k].times), whole(b[k].total), whole(b[k].best)));
    });
    // 同步編號：主鍵是 (line_id, sid)，同一包重送最多只會成功一次，資料庫自己擋
    const had = new Set(json(was?.[10], []));
    json(now[10], []).filter(s => !had.has(s)).forEach(s => out.push(db.prepare('INSERT INTO wallet_syncs (line_id, sid, at) VALUES (?, ?, ?)').bind(id, s, Date.now())));
  });
  return out;
}
function tableSql(db, sheet, name) {
  const T = TABLES[name], C = COLS[name], out = [], where = T.key?.map(k => C[k]?.[0] || 'id');
  sheet.gone.filter(r => r.was).forEach(({ was }) => out.push(db.prepare(`DELETE FROM ${T.table} WHERE ${where.map(k => k + ' = ?').join(' AND ')}`).bind(...T.key.map(k => was[k]))));
  if (T.bulk) { const add = sheet.rows.filter(r => !r.was).map(r => r.now); return add.length ? [T.bulk(db, add)] : []; }
  sheet.rows.forEach(({ was, now }, i) => {
    if (!was) return out.push(T.insert ? T.insert(db, now, sheet, i) : insert(db, T.table, C, now));
    const changed = Object.keys(now).filter(i => !same(was[i] ?? '', now[i] ?? ''));
    if (!changed.length) return;
    if (!T.key || changed.some(i => T.key.includes(+i) || !C[i])) throw new Error(`${name} 不能改舊的列`);
    const held = i => T.guard?.includes(+i);
    out.push(db.prepare(`UPDATE ${T.table} SET ${T.ver ? 'ver = CASE WHEN ver = ? THEN ver + 1 END, ' : ''}${changed.map(i => C[i][0] + (held(i) ? ` = CASE WHEN ${C[i][0]} = ? THEN ? END` : ' = ?')).join(', ')} WHERE ${where.map(k => k + ' = ?').join(' AND ')}`)
      .bind(...(T.ver ? [was[T.ver]] : []), ...changed.flatMap(i => (held(i) ? [C[i][1](was[i]), C[i][1](now[i])] : [C[i][1](now[i])])), ...T.key.map(k => was[k])));
  });
  return out;
}

// ===== 撈一個玩家（錢包、道具）=====
export const PLAYER_HEAD = ['created', 'line_id', 'name', 'picture', 'money', 'spent', 'earned', 'updated', 'gongde', 'shop', 'syncs', 'stock', 'nick', 'avatar', 'coin'];
// extra：要一起讀的其他查詢（同一個 batch 才是同一個時間點），結果放在回傳的 extra
export async function loadPlayer(env, lineId, sid, extra = []) {
  const db = env.DB, [p, e, s, k, lib, kv, ...more] = (await db.batch([
    db.prepare('SELECT * FROM players WHERE line_id = ?').bind(lineId),
    db.prepare('SELECT kind, times, total, best FROM player_earned WHERE line_id = ?').bind(lineId),
    db.prepare('SELECT sid FROM wallet_syncs WHERE line_id = ? AND sid = ?').bind(lineId, String(sid || '')),   // 只問這一包送過沒
    db.prepare('SELECT * FROM perks WHERE line_id = ? ORDER BY rowid').bind(lineId),
    db.prepare('SELECT * FROM perk_lib ORDER BY rowid'),
    db.prepare("SELECT key, value FROM kv WHERE key = 'VISIT_TESTERS'"),
    ...extra,
  ])).map(r => r.results);
  const earned = {};
  e.forEach(r => { earned[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  return {
    extra: more,
    revs: Object.fromEntries(p.map(r => [r.line_id, r.rev])),
    sheets: {
      Players: new Sheet(PLAYER_HEAD, p.map(r => toRow.players(r, earned, s.map(x => x.sid)))),
      Sessions: new Sheet(['created', 'session', 'line_id', 'last_used']),
      Perks: k.map(toRow.perks), PerkLib: lib.map(toRow.perkLib),
    },
    props: Object.fromEntries(kv.map(r => [r.key, r.value])),
  };
}

// ===== 讀 → 算 → 寫 =====
export const sqlOf = (db, sheets, revs) => [...(sheets.Players instanceof Sheet ? playerSql(db, sheets.Players, revs) : []), ...Object.keys(sheets).filter(n => TABLES[n] && sheets[n] instanceof Sheet).flatMap(n => tableSql(db, sheets[n], n))];
// 規則算到一半發現少一個檔（紀念幣的價格檔）就丟這個：抓回來、分頁回到剛讀進來的樣子、重算一次
export class NeedFile extends Error { constructor(id, fetchIt) { super('少一個檔：' + id); this.fetchIt = fetchIt; } }

// 改指令碼屬性 → kv 表。寫的時候要還是剛才讀到的值，不然寫成 NULL 讓整包失敗、重讀
const propSql = (db, was, now) => Object.keys(now).filter(k => now[k] !== (was[k] ?? null)).flatMap(k => [
  db.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = CASE WHEN value IS ?4 THEN ?2 END, updated_at = ?3').bind(k, now[k] ?? '', Date.now(), was[k] ?? null),
  ...(now[k] === null ? [db.prepare('DELETE FROM kv WHERE key = ?').bind(k)] : []),
]);

// load()：撈資料，回 { revs, sheets, props, sets, over, cache, more }（sets：可以改的屬性名字；more()：要多寫的 SQL）；work(R)：跑原本的函式，回要給網頁的內容；over：換掉的函式
export async function run(env, load, over, work) {
  return attempt(env, async () => {
    const loaded = await load();
    const { revs, sheets, props = {}, sets, over: swap, cache, more } = loaded;
    let out, set;
    for (let i = 0; ; i++) {
      const now = { ...props }, setProp = sets && ((k, v) => { if (!sets.includes(k)) throw new Error('新後端沒有準備改屬性 ' + k); set[k] = now[k] = v === null ? null : String(v); });
      set = {};
      try { out = work(rulesWith({ sheets, props: now, setProp, cache, over: { withLock: fn => fn(), ...over, ...swap } }), loaded); break; } catch (e) {
        if (!(e instanceof NeedFile) || i >= 30) throw e;
        await e.fetchIt();
        Object.values(sheets).forEach(s => { if (s instanceof Sheet) s.reset(); });
      }
    }
    return { out, sql: [...sqlOf(env.DB, sheets, revs), ...propSql(env.DB, props, set), ...(more ? more() : [])] };
  });
}
// step()：讀、算，回 { out, sql }。有人搶先寫就整個重來，最多六次；還是不行就請網頁等一下再送（錢包、紀錄重送都不會多算）
export async function attempt(env, step) {
  for (let i = 0; i < 6; i++) {
    const { out, sql } = await step();
    if (!sql.length) return out;
    try { await env.DB.batch(sql); return out; } catch (e) {
      if (!/constraint/i.test(String(e?.message || e))) throw e;
      await new Promise(r => setTimeout(r, 15 + Math.random() * 60 * (i + 1)));
    }
  }
  return { result: 'error', error: '後端在忙，等幾秒再試一次' };
}
