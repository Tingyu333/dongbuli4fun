// 新後端：兩個後台（2026-12-14，第十批）——預約後台（admin_login／admin_dashboard）和 admin 後台（admin.html）。算法是 Code.gs 原本的函式，讀寫見 book.js。
// 密碼放 Worker 的密鑰 ADMIN_PASSWORD、GAME_ADMIN_PASSWORD（npx wrangler secret put），兩個後台的通行證互不通用。
import { createHash, timingSafeEqual } from 'node:crypto';
import { Sheet, run, PLAYER_HEAD } from './book.js';
import { rulesWith, toRow, Utilities } from './host.js';
import { all, props } from './read.js';
import { stockReady } from './stock.js';
import { deliver } from './mail.js';
import { WORK_GAMES } from './worklog.js';

const R0 = rulesWith(), unauthorized = { result: 'unauthorized' };
const hash = v => createHash('sha256').update(String(v)).digest();

// ===== 登入、通行證 =====
// 記在 limits 表（過期的每天清掉、備份不帶），不能只放記憶體：Worker 隨時會換一台，通行證會突然失效，試錯次數也擋不住人。
// 通行證只存雜湊，看得到資料庫的人也不能拿去用
const tokenKey = (kind, token) => `${kind}:${hash(token).toString('hex')}`;
const login = (kind, name, what) => async (env, input) => {
  const want = env[name], now = Date.now(), fails = kind + 'Fails', max = R0.LOGIN_FAILS_LIMIT;
  if (!want) return { result: 'error', error: `${what}還沒設定（Worker 的密鑰 ${name}）` };
  // 先記一次再對密碼：很多個同時猜，也是一個一個算次數。鎖住以後再試不會延長時間
  const [{ n }] = await all(env, `INSERT INTO limits (key, n, until) VALUES (?1, 1, ?3) ON CONFLICT (key) DO UPDATE SET
    n = CASE WHEN until <= ?2 THEN 1 ELSE min(n + 1, ?4 + 1) END, until = CASE WHEN until > ?2 AND n >= ?4 THEN until ELSE ?3 END RETURNING n`, fails, now, now + 600e3, max);
  if (n > max) return { result: 'error', error: '試太多次了，十分鐘後再來' };
  if (!timingSafeEqual(hash(input.password || ''), hash(want))) return { result: 'error', error: '密碼不對' };
  const token = Utilities.getUuid();
  await env.DB.batch([
    env.DB.prepare('UPDATE limits SET n = n - 1 WHERE key = ?').bind(fails),   // 對了不算一次
    env.DB.prepare('INSERT INTO limits (key, n, until) VALUES (?, 1, ?)').bind(tokenKey(kind, token), now + R0.ADMIN_TOKEN_SECONDS * 1000),
  ]);
  return { result: 'success', token };
};
export const adminLogin = login('admin', 'ADMIN_PASSWORD', '後台密碼');
export const gameAdminLogin = login('gadmin', 'GAME_ADMIN_PASSWORD', 'admin 後台的密碼');

// 兩個後台的每個動作都要包這個
const only = (kind, fn) => async (env, input) => {
  const ok = input.token && (await all(env, 'SELECT 1 FROM limits WHERE key = ? AND until > ?', tokenKey(kind, input.token), Date.now())).length;
  return ok ? fn(env, input) : unauthorized;
};
const front = fn => only('admin', fn), game = fn => only('gadmin', fn);

// ===== 撈資料 =====
// 玩家：股市、紀念幣的持倉很長，後台用不到就不撈
const PLAYERS = "SELECT line_id, name, picture, money, spent, gongde, shop, nick, avatar, created_at, updated_at, '' stock, '' coin FROM players ORDER BY rowid";
const EARNED = 'SELECT * FROM player_earned';
// 投資的賺賠（2026-12-23）：跟 Code.gs 的 gaInvest 算一樣的東西，請資料庫加好。island_log 的 line_id 存的是玩家代號
const PL = c => `CASE WHEN json_valid(${c}) THEN coalesce(${c} ->> '$.pl', 0) ELSE 0 END`;
const INVEST = [
  [`SELECT line_id, 'stock' k, ${PL('stock')} v FROM players UNION ALL SELECT line_id, 'coin', ${PL('coin')} FROM players
    UNION ALL SELECT line_id, 'coin', -sum(fee) FROM coin_trades WHERE kind = 'open' GROUP BY line_id
    UNION ALL SELECT line_id, 'sport', sum(payout - amount) FROM bets WHERE status <> 'open' GROUP BY line_id
    UNION ALL SELECT line_id, 'insure', sum(coalesce(payout, 0) - amount) FROM policies WHERE status = 'surrendered' GROUP BY line_id`],
  ["SELECT line_id, sum(amount) v FROM island_log WHERE cat = '賣出' GROUP BY line_id"],
];
const investOf = (rows, isl) => {
  const line = {};
  rows.forEach(r => { const x = (line[r.line_id] ||= { stock: 0, coin: 0, sport: 0, insure: 0 }); x[r.k] += Math.round(r.v); });
  return { gaInvest: () => ({ line, isl: Object.fromEntries(isl.map(r => [r.line_id, r.v])) }) };
};
const playerRows = (players, earned) => {
  const by = {};
  earned.forEach(r => { (by[r.line_id] ||= {})[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  return players.map(r => toRow.players(r, by[r.line_id]));
};
// 一次讀好幾張（同一個時間點）
const read = async (env, ...sqls) => (await env.DB.batch(sqls.map(([q, ...a]) => env.DB.prepare(q).bind(...a)))).map(r => r.results);
const KV = (...keys) => ['SELECT key, value FROM kv WHERE key IN (SELECT value FROM json_each(?))', JSON.stringify(keys)];
const kvOf = rows => Object.fromEntries(rows.map(r => [r.key, r.value]));

// ===== 預約後台 =====
const BOOKING_HEAD = ['timestamp', 'room_name', 'guest_name', 'phone', 'check_in', 'check_out', 'status', 'id', 'guests', 'email', 'confirm_mailed'];
export const adminList = front(async env => {
  const [b, t] = await read(env, ['SELECT * FROM bookings ORDER BY rowid'], ['SELECT * FROM tickets ORDER BY rowid']);
  return rulesWith({ sheets: { Bookings: b.map(toRow.bookings), Tickets: t.map(toRow.tickets) } }).adminList();
});
// 改狀態和要寄給旅人的信存在同一筆交易，存好馬上寄。沒寄成的會留著，排程每 5 分鐘再寄（舊後端沒寄成就算了）。confirm_mailed 寄出去才寫（mail.js）
export const updateStatus = front(async (env, input) => {
  const id = String(input.id || '');
  let total = 0;
  const out = await run(env, async () => {
    const [b, t] = await read(env, ['SELECT * FROM bookings WHERE id = ?', id], ['SELECT * FROM tickets WHERE booking_id = ? ORDER BY rowid', id]);
    const sheets = { Bookings: new Sheet(BOOKING_HEAD, b.map(toRow.bookings)), Tickets: t.map(toRow.tickets), Mails: new Sheet(['timestamp', 'kind', 'subject', 'body']) }, R = rulesWith({ sheets });
    const sendGuestMail = (k, kind) => {
      const to = R.guestMailTo(k);
      total = to.length;
      to.forEach(p => sheets.Mails.appendRow([new Date(), 'guest', kind, JSON.stringify({ to: p.email, name: p.name, b: { id: k.id, check_in: k.check_in, check_out: k.check_out, guests: k.guests } })]));
      return { sent: 0, total: 0 };   // 還沒寄，寄完下面再補
    };
    return { sheets, over: { sendGuestMail } };
  }, {}, R => R.updateStatus(input));
  if (out.result !== 'success' || !out.mailKind) return out;
  const r = total ? await deliver(env, Date.now(), id) : { sent: 0 };
  out.mailed = r.sent;
  if (r.sent < total) out.mailError = `${r.error || '還在寄'}（信留著，每 5 分鐘會自動再寄一次）`;
  return out;
});

// ===== 紅包（兩個後台共用）=====
const bonus = rule => (env, input) => run(env, async () => {
  const [b, c] = await read(env, ['SELECT * FROM bonuses ORDER BY rowid'], ['SELECT * FROM bonus_claims']);
  return { sheets: { Bonuses: new Sheet(['timestamp', 'code', 'amount', 'note', 'max', 'status'], b.map(toRow.bonuses)), BonusClaims: c.map(toRow.bonusClaims) } };
}, {}, R => R[rule](input));
export const bonusList = front(bonus('bonusList')), bonusCreate = front(bonus('bonusCreate')), bonusClose = front(bonus('bonusClose'));
export const gaBonusList = game(bonus('bonusList')), gaBonusCreate = game(bonus('bonusCreate')), gaBonusClose = game(bonus('bonusClose'));

// ===== 玩家、道具 =====
// 打開玩家列表也可能會寫：道具庫少了新的效果會自動補（Code.gs 的 readLib）
const people = rule => game((env, input) => run(env, async () => {
  const [p, e, k, lib, gifts, kv, ...inv] = await read(env, [PLAYERS], [EARNED], ['SELECT * FROM perks ORDER BY rowid'], ['SELECT * FROM perk_lib ORDER BY rowid'],
    ['SELECT min(created_at) created_at, line_id, sum(n) n FROM jubao_gifts GROUP BY line_id'], KV('COMPANY_FOUNDER'), ...INVEST);
  return {
    over: investOf(...inv), props: kvOf(kv), sets: ['COMPANY_FOUNDER'],
    sheets: { Players: playerRows(p, e), Perks: new Sheet(R0.PERK_HEADERS, k.map(toRow.perks)), PerkLib: new Sheet(R0.LIB_HEADERS, lib.map(toRow.perkLib)), JubaoGifts: new Sheet(R0.JUBAO_GIFT_HEADERS, gifts.map(toRow.jubaoGifts)) },
  };
}, {}, R => R[rule](input)));
export const gaPlayers = people('gaPlayers'), gaPerkGrant = people('gaPerkGrant'), gaPerkRevoke = people('gaPerkRevoke'), gaLibSave = people('gaLibSave'), gaLibRetire = people('gaLibRetire');
export const gaJubaoGift = people('gaJubaoGift'), gaFounderSet = people('gaFounderSet');

// ===== 經濟體檢、真人工資 =====
export const gaEcon = game(async env => {
  const [p, e, ...inv] = await read(env, [PLAYERS], [EARNED], ...INVEST);
  return rulesWith({ over: investOf(...inv), sheets: { Players: playerRows(p, e) } }).gaEcon();
});
// 只拿算工資用得到的欄，排成十張分頁給原本的算法。六千多列一列一列轉太花運算（免費版一次 10 毫秒），所以請資料庫整張包成一份 JSON。
// 沒有「店面」欄的分頁不能多給，不然「沒記」會變成「沒升級」
const WAGE = (({ Washes: w, Cleans: c, Farms: f, Wifis: i, Zaocans: z, Ships: s, Desserts: d, Stacks: k, Mines: m, Fishes: x }) => [['wash', 'Washes', w], ['clean', 'Cleans', c], ['farm', 'Farms', f], ['wifi', 'Wifis', i], ['zaocan', 'Zaocans', z], ['ship', 'Ships', s], ['dessert', 'Desserts', d], ['stack', 'Stacks', k], ['mine', 'Mines', m], ['fish', 'Fishes', x]])(
  { Washes: R0.WASH_HEADERS, Cleans: R0.CLEAN_HEADERS, Farms: R0.FARM_HEADERS, Wifis: R0.WIFI_HEADERS, Zaocans: R0.ZAOCAN_HEADERS, Ships: R0.SHIP_HEADERS, Desserts: R0.DESSERT_HEADERS, Stacks: R0.STACK_HEADERS, Mines: R0.MINE_HEADERS, Fishes: R0.FISH_HEADERS })
  .map(([game, sheet, head]) => {
    const own = new Set(['total', 'ms', 'mode', 'line_id', 'device', 'at']), src = R0.ECON_SOURCES.find(s => s.sheet === sheet);
    const cols = [...own, 'len', 'shop', ...(src.money || [])].filter(c => head.includes(c));
    return { sheet, cols, at: cols.indexOf('at'), sql: `SELECT json_group_array(json_array(${cols.map(c => (own.has(c) ? c : `coalesce(data ->> '${c}', '')`)).join(', ')}) ORDER BY id) j FROM work_logs WHERE game = '${game}' AND at >= ?` };
  });
// 網頁帶 part（第幾款遊戲）就只算那一款，回 more＝下一款；一次全部算，紀錄多了會超過免費版的運算時間（2026-12-14）
export const gaWage = game(async (env, input) => {
  const part = Number.isInteger(input.part) ? Math.min(Math.max(input.part, 0), WAGE.length - 1) : -1, list = part < 0 ? WAGE : [WAGE[part]];
  const days = Math.floor(Number(input.days) || 0), since = days > 0 ? Date.now() - days * 864e5 : 0;
  const got = await read(env, ...list.map(w => [w.sql, since])), sheets = Object.fromEntries(WAGE.map(w => [w.sheet, []]));
  list.forEach((w, i) => {
    const rows = [w.cols, ...JSON.parse(got[i][0].j)];
    for (let k = 1; k < rows.length; k++) rows[k][w.at] = new Date(rows[k][w.at]);
    sheets[w.sheet] = { getLastRow: () => rows.length, getDataRange: () => ({ getValues: () => rows }) };
  });
  const out = rulesWith({ sheets }).gaWage(input);
  if (part >= 0 && part + 1 < WAGE.length) out.more = part + 1;
  return out;
});

// ===== 許願池、公告 =====
const wish = rule => game((env, input) => run(env, async () => {
  const [w, p] = await read(env, ['SELECT * FROM wishes ORDER BY rowid'], [PLAYERS]);
  return { sheets: { Wishes: new Sheet(R0.WISH_HEADERS, w.map(toRow.wishes)), Players: p.map(r => toRow.players(r)) } };
}, {}, R => R[rule](input)));
export const gaWishes = wish('adminWishes'), gaWishSet = wish('adminWishSet');
const notice = rule => game((env, input) => run(env, async () => ({ sheets: {}, props: await props(env, 'ANNOUNCE'), sets: ['ANNOUNCE'] }), {}, R => R[rule](input)));
export const gaAnnounce = notice('gaAnnounce'), gaAnnounceSet = notice('gaAnnounceSet');

// ===== 國安基金 =====
// 先把股價補到這一格，推力從下一格開始算。進場以後別台 Worker 的行情最多晚 30 秒看到（stock.js 的 world）
const fund = rule => game(async (env, input) => {
  const now = Date.now(), codes = R0.STOCKS.map(s => s.code);
  if (rule !== 'gaFund') await stockReady(env, now);
  return run(env, async () => {
    const [kv, [last]] = await read(env, KV('STOCK_FUNDS', 'ANNOUNCE', 'STOCK_SEED', 'STOCK_NEWS2_DAY'), ['SELECT slot, prices FROM stock_prices ORDER BY slot DESC LIMIT 1']), p = JSON.parse(last.prices);
    return {
      props: kvOf(kv), sets: ['STOCK_FUNDS', 'ANNOUNCE'], sheets: { Prices: new Sheet(['slot', 'time', ...codes], [[last.slot, '', ...codes.map(c => p[c])]]) },
      over: { stockNow: () => new Date(now), stockRows: () => [{ idx: last.slot, p }] },
    };
  }, {}, R => R[rule](input));
});
export const gaFund = fund('gaFund'), gaFundStart = fund('gaFundStart'), gaFundEnd = fund('gaFundEnd');

// ===== 小島：訪客簿、明信片、前夫、帳本 =====
// 只撈畫面上那一百筆，加上要擦掉、丟掉的那一筆
const island = (rule, q) => game((env, input) => run(env, async () => {
  const [p, e, rows, kv] = await read(env, [PLAYERS], [EARNED], q.sql(String(input.id || '')), KV('VISIT_TESTERS'));
  return { sheets: { Players: playerRows(p, e), [q.sheet]: new Sheet(R0[q.head], rows.map(q.row)) }, props: kvOf(kv) };
}, {}, R => R[rule](input)));
const VISITS = { sheet: 'Visits', head: 'VISIT_HEADERS', row: toRow.visits, sql: id => ["SELECT * FROM visits WHERE id = ? OR id IN (SELECT id FROM visits WHERE stamp = 1 AND (msg <> '' OR erased <> '') ORDER BY created_at DESC, rowid LIMIT ?) ORDER BY rowid", id, R0.VISIT_ADMIN_LIST] };
const CARDS = { sheet: 'Postcards', head: 'CARD_HEADERS', row: toRow.postcards, sql: id => ['SELECT * FROM postcards WHERE id = ? OR id IN (SELECT id FROM postcards ORDER BY created_at DESC, rowid LIMIT ?) ORDER BY rowid', id, R0.CARD_ADMIN_LIST] };
const STEALS = { sheet: 'Steals', head: 'STEAL_HEADERS', row: toRow.steals, sql: () => ['SELECT * FROM steals ORDER BY rowid'] };   // 要算每個人總共偷多少，全部都要
export const gaVisitList = island('gaVisitList', VISITS), gaVisitErase = island('gaVisitErase', VISITS);
export const gaCardList = island('gaCardList', CARDS), gaCardToss = island('gaCardToss', CARDS);
export const gaStealList = island('gaStealList', STEALS);
export const gaIslandLog = game(async (env, input) => {
  const key = String(input.key ?? '').trim().toLowerCase(), limit = Math.max(1, Math.min(1000, Math.floor(Number(input.limit) || 200)));
  const rows = await all(env, `SELECT * FROM island_log ${key ? 'WHERE line_id = ?1' : 'WHERE ?1 = ?1'} ORDER BY id DESC LIMIT ?2`, key, limit);
  return rulesWith({ sheets: { IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS, rows.reverse().map(toRow.islandLog)) } }).gaIslandLog(input);
});

// ===== 玩家的遊戲紀錄（2026-12-17，使用者：admin 後台查看玩家遊戲紀錄、要有時間篩選）=====
// 只有新後端有（Code.gs 沒有對應的）。十種打工的每一場，照後端收到的時間篩，新的在前。
// { key: 玩家代號（12 碼）, game: '' 或 wash…fish, from, to: 毫秒（後端收到的時間，to 不含）, before: 上一頁最後一筆的 id, limit }
// → { list: [{ id, game, at, got, money, score, sec, grade, mode, device, data }], sum: { 遊戲: { n, money, sec } }, total, more }
// 一場賺多少：坐洗、房務的 total 是爽度、乾淨度，錢照 ECON_SOURCES 的那幾欄加；其他的 total 就是錢。玩多久：坐洗、房務、蹭網看 ms，其他看 len（沒記用 fallback）
const PLAY_GAMES = Object.fromEntries(Object.entries(WORK_GAMES).filter(([, g]) => g !== 'gongde').map(([sheet, g]) => [g, R0.ECON_SOURCES.find(s => s.sheet === sheet)]));
const PLAY_IN = Object.keys(PLAY_GAMES).map(g => `'${g}'`).join(',');
const PLAY_MONEY = `CASE game ${Object.entries(PLAY_GAMES).filter(([, s]) => s.money).map(([g, s]) => `WHEN '${g}' THEN ${s.money.map(c => `coalesce(data ->> '${c}', 0)`).join(' + ')}`).join(' ')} ELSE total END`;
const PLAY_SEC = `CASE game ${Object.entries(PLAY_GAMES).map(([g, s]) => `WHEN '${g}' THEN ${s.dur === 'ms' ? 'ms / 1000.0' : `coalesce(data ->> 'len', ${s.fallback})`}`).join(' ')} END`;
export const gaPlayLog = game(async (env, input) => {
  const key = String(input.key || '').trim().toLowerCase();
  if (!/^[0-9a-f]{12}$/.test(key)) return { result: 'error', error: '要選一個玩家' };
  const who = (await all(env, 'SELECT line_id, name, nick FROM players')).find(p => R0.playerKey(p.line_id) === key);
  if (!who) return { result: 'error', error: '找不到這個玩家' };
  const g = String(input.game || ''), games = PLAY_GAMES[g] ? `'${g}'` : PLAY_IN;
  const from = Math.max(0, Math.floor(Number(input.from) || 0)), to = Math.floor(Number(input.to) || 0) || 8.64e15;
  const before = Math.floor(Number(input.before) || 0) || 9e15, limit = Math.max(1, Math.min(300, Math.floor(Number(input.limit) || 100)));
  const where = `game IN (${games}) AND line_id = ?1 AND created_at >= ?2 AND created_at < ?3`;
  const [rows, sums] = await read(env,
    [`SELECT id, game, at, created_at, total, grade, mode, ms, device, data, ${PLAY_MONEY} AS money, ${PLAY_SEC} AS sec FROM work_logs WHERE ${where} AND id < ?4 ORDER BY id DESC LIMIT ?5`, who.line_id, from, to, before, limit + 1],
    [`SELECT game, count(*) AS n, sum(${PLAY_MONEY}) AS money, sum(${PLAY_SEC}) AS sec, min(created_at) AS first, max(created_at) AS last FROM work_logs WHERE ${where} GROUP BY game`, who.line_id, from, to]);
  const more = rows.length > limit;
  const list = rows.slice(0, limit).map(r => {
    const d = JSON.parse(r.data || '{}');
    return { id: r.id, game: r.game, at: r.at, got: r.created_at, money: Math.round(r.money || 0), score: PLAY_GAMES[r.game].money ? r.total : null, sec: Math.round(r.sec || 0), grade: r.grade, mode: r.mode, device: String(r.device || '').slice(0, 6), data: d };
  });
  const sum = {};
  sums.forEach(r => { sum[r.game] = { n: r.n, money: Math.round(r.money || 0), sec: Math.round(r.sec || 0), first: r.first, last: r.last }; });
  return { result: 'success', key, name: who.nick || who.name, names: Object.fromEntries(Object.entries(PLAY_GAMES).map(([g2, s2]) => [g2, s2.name])), list, sum, more, from, to: to > 8e15 ? 0 : to };
});

// ===== 後端・況、匯出 =====
// 試算表的格數、流量、讀寫量這裡沒有（看 Cloudflare 的後台）；改回排程每一件上次的結果、每張表幾列、資料庫多大、還有幾封信沒寄
const JOBS = ['stock', 'sport', 'clean', 'mail'];
export const gaHealth = game(async env => {
  const tables = (await all(env, "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%cf_%' AND name <> 'd1_migrations' ORDER BY name")).map(t => t.name);
  const [kv, mails, counts] = await env.DB.batch([   // 列數合成一句：免費版一次請求能下的 SQL 句數有限
    env.DB.prepare('SELECT key, value, updated_at FROM kv WHERE key IN (SELECT value FROM json_each(?))').bind(JSON.stringify(JOBS.map(j => 'job:' + j))),
    env.DB.prepare('SELECT count(*) n FROM mails'),
    env.DB.prepare(`SELECT ${tables.map((t, i) => `(SELECT count(*) FROM ${t}) c${i}`).join(', ')}`),
  ]);
  const jobs = JOBS.map(name => { const r = kv.results.find(x => x.key === 'job:' + name); return { name, at: r ? r.updated_at : 0, note: r ? r.value : '' }; });
  return { result: 'success', backend: 'd1', live: env.BACKEND === 'd1', version: R0.BACKEND_VERSION, jobs, waiting: mails.results[0].n, size: counts.meta?.size_after || 0, tables: tables.map((name, i) => ({ name, rows: counts.results[0]['c' + i] })) };
});
export const gaExport = game(async () => ({ result: 'error', error: '新後端不用匯出了：每天凌晨三點會自動備份到雲端硬碟' }));
