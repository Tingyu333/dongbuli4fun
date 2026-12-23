// 新後端：只讀的請求（2026-12-13，第一批；股市、紀念幣、運動的行情搬到 stock.js、coin.js、sport.js）。資料從 D1 撈，怎麼算用 rules.gen.js（從 Code.gs 抽的）。
// 每個函式：(env, input) → 回給網頁的物件，格式要跟 Code.gs 一字不差（用 tools/compare.mjs 比）。
import { rulesWith, toRow, Utilities } from './host.js';
import { monthOf, shiftMonth, monthStart, titleMap } from './month.js';

const R0 = rulesWith();   // 只拿常數和純計算（不碰資料的）
const rows = res => res.results;
export const all = async (env, sql, ...args) => rows(await env.DB.prepare(sql).bind(...args).all());

export async function props(env, ...keys) {
  const out = {};
  (await all(env, `SELECT key, value FROM kv WHERE key IN (${keys.map(() => '?').join(',')})`, ...keys)).forEach(r => { out[r.key] = r.value; });
  return out;
}

// 通行證 → line_id。最後使用時間半天才更新一次（原本是快取 6 小時過期才寫）
const SESSION_TOUCH = 6 * 3600e3;
export async function sessionUser(env, session) {
  session = String(session || '');
  if (!/^[0-9a-f-]{20,60}$/i.test(session)) return null;
  const r = await env.DB.prepare('SELECT line_id, last_used FROM sessions WHERE session = ?').bind(session).first();
  if (!r) return null;
  if (Date.now() - r.last_used > SESSION_TOUCH) await env.DB.prepare('UPDATE sessions SET last_used = ? WHERE session = ?').bind(Date.now(), session).run();
  return r.line_id;
}

// ===== 首頁、留言板、入住券 =====
export async function bookings(env) {
  const R = rulesWith({ sheets: { Bookings: (await all(env, 'SELECT * FROM bookings ORDER BY rowid')).map(toRow.bookings) } });
  // 公開的訂房列表只給日期和狀態（首頁月曆用），電話、Email 要從後台拿
  return R.readBookings(R.bookingsSheet()).map(b => ({ check_in: b.check_in, check_out: b.check_out, status: b.status }));
}
export async function getReviews(env) {
  return rulesWith({ sheets: { Reviews: (await all(env, 'SELECT * FROM reviews ORDER BY id')).map(toRow.reviews) } }).readReviews();
}
export async function getTicket(env, input) {
  const id = String(input.id || '');
  const [b, t] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM bookings WHERE id = ?').bind(id),
    env.DB.prepare('SELECT * FROM tickets WHERE booking_id = ? ORDER BY rowid').bind(id),
  ]);
  return rulesWith({ sheets: { Bookings: rows(b).map(toRow.bookings), Tickets: rows(t).map(toRow.tickets) } }).getTicket(id);
}

export async function ping() { return { result: 'success', version: R0.BACKEND_VERSION }; }
export async function announce(env) { return rulesWith({ props: await props(env, 'ANNOUNCE') }).announceGet(); }

// ===== 許願池 =====
export async function wishList(env, input) {
  const me = input.session ? await sessionUser(env, input.session) : null;
  const [w, p] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM wishes ORDER BY rowid'),
    env.DB.prepare('SELECT line_id, name, picture, nick, avatar FROM players WHERE line_id IN (SELECT line_id FROM wishes)'),
  ]);
  return rulesWith({ sheets: { Wishes: rows(w).map(toRow.wishes), Players: rows(p).map(r => toRow.players(r)) }, over: { sessionUser: () => me } }).wishList(input);
}

// ===== 排行榜 =====
// 最佳成績讀 board_best（以後寫打工紀錄時順手更新），不用掃整張紀錄表，所以每次都當場算、不用快取
const BOARD_GAME = { Washes: 'wash', Cleans: 'clean', Wifis: 'wifi', Zaocans: 'zaocan', Ships: 'ship', Desserts: 'dessert', Stacks: 'stack', Mines: 'mine', Fishes: 'fish' };
export async function leaderboard(env, input) {
  if (input.month === 'now' || input.month === 'prev') return monthBoard(env, input);
  const me = input.session ? await sessionUser(env, input.session) : null;
  const [p, e, b, s, h, g] = await env.DB.batch([
    env.DB.prepare('SELECT line_id, name, picture, nick, avatar, money, spent, gongde, shop, created_at, updated_at FROM players ORDER BY rowid'),
    env.DB.prepare('SELECT line_id, kind, times, total, best FROM player_earned'),
    env.DB.prepare('SELECT game, line_id, best FROM board_best'),
    // 存檔很大（小島幾萬字），只拿榜用得到的：公司看 paid、ind，小島的都在 meta
    env.DB.prepare(`SELECT game, line_id, rev, meta, name, stage, earned, created_at, updated_at,
      CASE WHEN game = 'company' THEN json_object('paid', json_extract(data, '$.paid'), 'ind', json_extract(data, '$.ind')) ELSE '{}' END AS data
      FROM saves WHERE game IN ('company', 'xiaodao') ORDER BY rowid`),
    // 紅包・發（2026-12-15）：花錢・榜只要每個人發了多少、退回多少
    env.DB.prepare('SELECT sender, sum(amount) AS amount, sum(refund) AS refund FROM hongbao GROUP BY sender'),
    // 囝仔・養（2026-12-23）：畢業生的淨賺賠加起來、正在養的花了多少（花錢・榜才不會把收養費算成刮刮樂）
    env.DB.prepare(`SELECT line_id, coalesce((SELECT sum(j.value ->> '$.net') FROM json_each(saves.data, '$.grads') j), 0) AS net, coalesce(data ->> '$.kid.kid.spent', 0) AS kid
      FROM saves WHERE game = 'ginna'`),
  ]);
  const earned = {}, best = {};
  rows(e).forEach(r => { (earned[r.line_id] ||= {})[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  rows(b).forEach(r => { (best[r.game] ||= {})[r.line_id] = JSON.parse(r.best); });
  let board = null;
  const out = rulesWith({
    sheets: { Players: rows(p).map(r => toRow.players(r, earned[r.line_id])), Saves: rows(s).map(toRow.saves), Hongbao: rows(h).map(r => Object.assign(Array(15).fill(''), { 2: r.sender, 6: r.amount, 13: r.refund })) },
    props: await props(env, 'COMPANY_FOUNDER'),
    over: { ginnaBook: () => Object.fromEntries(rows(g).map(r => [r.line_id, r])), sessionUser: () => me, loadBoardState: () => ({}), saveBoardState() {}, boardCacheGet: () => null, boardCachePut(b) { board = b; }, boardScan: (st, name) => best[BOARD_GAME[name]] || {} },
  }).leaderboard(input);
  return addTitles(out, board, await titleMap(env));
}

// 稱號（2026-12-17）：月打工王。Code.gs 回的名單沒有 line_id，用算榜時的那份（順序一樣）對回去；有稱號的人才多 title 這欄
function addTitles(out, board, map) {
  if (!board || !out.players) return out;
  out.players.forEach((p, i) => { const t = map[board.players[i]?.id]; if (t) p.title = t; });
  return out;
}

// ===== 月榜（2026-12-17）=====
// { type: 'leaderboard', month: 'now' | 'prev', session? }：只有打工・榜、無盡・榜用得到。
// 用 Code.gs 同一支 leaderboard() 算，只是把錢包換成「這個月的」（現在 − 月初的底），最佳成績換成 board_month；
// 花錢、公司、小島都不給（月榜沒有這幾本）。菜園、早餐、甜點的最高分（總榜讀錢包的 best）換成這個月一輪賺最多。
const TOP_KINDS = { farm: 'farm', zaocan: 'zaocan', dessert: 'dessert' };
export async function monthBoard(env, input) {
  const me = input.session ? await sessionUser(env, input.session) : null;
  const cur = monthOf(Date.now()), month = input.month === 'prev' ? shiftMonth(cur, -1) : cur, next = shiftMonth(month, 1);
  const head = { result: 'success', month, from: monthStart(month), to: Math.min(Date.now(), monthStart(next)), at: new Date().toISOString(), refreshed: true };
  // 上個月的「月底」是這個月的底；這個月的月底還沒到，用現在的錢包
  const endSql = month === cur ? 'SELECT line_id, kind, times, total FROM player_earned' : 'SELECT line_id, kind, times, total FROM earned_base WHERE month = ?2';
  const [p, start, end, b, any] = await env.DB.batch([
    env.DB.prepare('SELECT line_id, name, picture, nick, avatar, 0 AS money, 0 AS spent, NULL AS gongde, NULL AS shop, created_at, updated_at FROM players ORDER BY rowid'),
    env.DB.prepare('SELECT line_id, kind, times, total FROM earned_base WHERE month = ?1').bind(month),
    month === cur ? env.DB.prepare(endSql) : env.DB.prepare(endSql).bind(month, next),
    env.DB.prepare('SELECT game, line_id, best, top FROM board_month WHERE month = ?').bind(month),
    env.DB.prepare('SELECT count(*) AS n FROM earned_base WHERE month = ?2').bind(month, next),
  ]);
  // 這個月沒有底（還沒開始記月榜），或上個月的月底還沒抄（換月第一輪排程還沒跑）：寫「還沒有」，不要拿總數充數
  if (!rows(start).length || (month !== cur && !rows(any)[0].n)) return { ...head, none: true, players: [] };
  const base = {};
  rows(start).forEach(r => { base[r.line_id + '|' + r.kind] = r; });
  const earned = {}, best = {}, top = {};
  rows(b).forEach(r => { (best[r.game] ||= {})[r.line_id] = JSON.parse(r.best); (top[r.line_id] ||= {})[r.game] = r.top; });
  rows(end).forEach(r => {
    const o = base[r.line_id + '|' + r.kind] || { times: 0, total: 0 }, times = r.times - o.times, total = r.total - o.total;
    if (times <= 0 && total <= 0) return;
    (earned[r.line_id] ||= {})[r.kind] = { times: Math.max(0, times), total: Math.max(0, total), best: TOP_KINDS[r.kind] ? (top[r.line_id]?.[r.kind] || 0) : 0 };
  });
  let board = null;
  const out = rulesWith({
    sheets: { Players: rows(p).map(r => toRow.players(r, earned[r.line_id])), Saves: [], Hongbao: [] },
    props: {},
    over: { sessionUser: () => me, loadBoardState: () => ({}), saveBoardState() {}, boardCacheGet: () => null, boardCachePut(x) { board = x; }, boardScan: (st, name) => best[BOARD_GAME[name]] || {} },
  }).leaderboard({});
  addTitles(out, board, await titleMap(env));
  // 月榜只有打工、無盡：花錢、公司、小島拿掉
  out.players.forEach(x => { x.spend = null; x.company = null; x.island = null; });
  return { ...out, ...head, players: out.players };
}

// ===== 保險、聚寶盆（自己的）=====
export async function policyList(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const list = await all(env, 'SELECT * FROM policies WHERE line_id = ? ORDER BY rowid', me);
  const out = rulesWith({ sheets: { Policies: list.map(toRow.policies) } }).policyBook(me, new Date());
  out.result = 'success';
  return out;
}
export async function jubaoStatus(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const [j, g] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM jubao WHERE line_id = ? AND day = ? ORDER BY id').bind(me, Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd')),
    env.DB.prepare('SELECT * FROM jubao_gifts WHERE line_id = ?').bind(me),
  ]);
  return rulesWith({ sheets: { Jubao: rows(j).map(toRow.jubao), JubaoGifts: rows(g).map(toRow.jubaoGifts) }, over: { sessionUser: () => me } }).jubaoStatus(input);
}

// 大家拿到的都一樣的東西記在這個 Worker 的記憶體。now 每次換成現在（頁面拿它校時）
const memo = new Map();
export async function remember(key, ttl, now, make) {
  const hit = memo.get(key);
  if (hit && hit.until > now) return { ...JSON.parse(hit.text), now };
  const out = await make();
  memo.set(key, { text: JSON.stringify(out), until: now + (typeof ttl === 'function' ? ttl(out) : ttl) });
  if (memo.size > 20) memo.delete(memo.keys().next().value);
  return out;
}
