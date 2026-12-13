// 新後端：只讀的請求（2026-12-13，第一批）。資料從 D1 撈，怎麼算用 rules.gen.js（從 Code.gs 抽的）。
// 每個函式：(env, input) → 回給網頁的物件，格式要跟 Code.gs 一字不差（用 tools/compare.mjs 比）。
import { rulesWith, toRow, Utilities } from './host.js';

const R0 = rulesWith();   // 只拿常數和純計算（不碰資料的）
const rows = res => res.results;
const all = async (env, sql, ...args) => rows(await env.DB.prepare(sql).bind(...args).all());

async function props(env, ...keys) {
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
  const me = input.session ? await sessionUser(env, input.session) : null;
  const [p, e, b, s] = await env.DB.batch([
    env.DB.prepare('SELECT line_id, name, picture, nick, avatar, money, spent, gongde, shop, created_at, updated_at FROM players ORDER BY rowid'),
    env.DB.prepare('SELECT line_id, kind, times, total, best FROM player_earned'),
    env.DB.prepare('SELECT game, line_id, best FROM board_best'),
    // 存檔很大（小島幾萬字），只拿榜用得到的：公司看 paid、ind，小島的都在 meta
    env.DB.prepare(`SELECT game, line_id, rev, meta, name, stage, earned, created_at, updated_at,
      CASE WHEN game = 'company' THEN json_object('paid', json_extract(data, '$.paid'), 'ind', json_extract(data, '$.ind')) ELSE '{}' END AS data
      FROM saves WHERE game IN ('company', 'xiaodao') ORDER BY rowid`),
  ]);
  const earned = {}, best = {};
  rows(e).forEach(r => { (earned[r.line_id] ||= {})[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  rows(b).forEach(r => { (best[r.game] ||= {})[r.line_id] = JSON.parse(r.best); });
  return rulesWith({
    sheets: { Players: rows(p).map(r => toRow.players(r, earned[r.line_id])), Saves: rows(s).map(toRow.saves) },
    props: await props(env, 'COMPANY_FOUNDER'),
    over: { sessionUser: () => me, loadBoardState: () => ({}), saveBoardState() {}, boardCacheGet: () => null, boardCachePut() {}, boardScan: (st, name) => best[BOARD_GAME[name]] || {} },
  }).leaderboard(input);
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

// ===== 行情（公開）=====
// 行情大家拿到的都一樣：記在這個 Worker 的記憶體，股市 30 秒、紀念幣到下一次跳價。now 每次換成現在（頁面拿它校時）
const memo = new Map();
async function remember(key, ttl, now, make) {
  const hit = memo.get(key);
  if (hit && hit.until > now) return { ...JSON.parse(hit.text), now };
  const out = await make();
  memo.set(key, { text: JSON.stringify(out), until: now + (typeof ttl === 'function' ? ttl(out) : ttl) });
  if (memo.size > 20) memo.delete(memo.keys().next().value);
  return out;
}

// 價格、晚報這裡只讀：補價格、出晚報（stockEnsure）以後交給每 5 分鐘的排程
export async function stockQuote(env) {
  const now = R0.stockNow().getTime(), cur = R0.stockSlotAt(now), newsDay = R0.stockNewsDay(now), today = R0.stockSlotDay(cur);
  const out = await remember(`stock:${cur}:${newsDay}`, 30e3, now, async () => {
    const [p, n, pr] = await Promise.all([
      // 只要畫面用得到的：今天每一格、前面每天的收盤（一天的最後一格）、最新那一格（價格還沒補到今天時用）。整個月都拿要拆 497 份 JSON，太花運算時間
      all(env, `SELECT slot, prices FROM stock_prices WHERE slot <= ?1 AND slot > ?1 - ?2 AND (slot >= ?3 * ?4 OR slot % ?4 = ?4 - 1 OR slot = (SELECT max(slot) FROM stock_prices WHERE slot <= ?1)) ORDER BY slot DESC`,
        cur, R0.STOCK_SLOTS * (R0.STOCK_HISTORY_DAYS + 1) + 1, today, R0.STOCK_SLOTS),
      all(env, 'SELECT * FROM news WHERE day IN (?, ?) ORDER BY day, seq', today, newsDay),
      props(env, 'STOCK_FUNDS'),
    ]);
    const prices = p.reverse().map(r => { const o = JSON.parse(r.prices), q = {}; R0.STOCKS.forEach(s => { q[s.code] = Number(o[s.code] ?? 0); }); return { idx: r.slot, p: q }; });
    const news = {};
    n.forEach(r => { (news[r.day] ||= []).push({ day: r.day, published: new Date(r.published_at).toISOString(), code: r.code, claim: r.claim, real: r.real, title: r.title, source: r.source, reply: r.reply, foot: r.foot }); });
    return rulesWith({ props: pr, over: { stockRows: () => prices, stockReadNews: () => news } }).stockQuoteData(now);
  });
  out.result = 'success';
  return out;
}

// 紀念幣的價格檔在 GitHub Pages（assets/coin/）。行情只用到收盤價（檔案最前面的 c），最高最低不拆：一次要開十個檔，全拆會超過免費版一次 10 毫秒的運算時間
const chunks = new Map();
async function coinChunkLoad(c, k) {
  const id = `${c.key}/m${k}`;
  if (chunks.has(id)) return;
  const res = await fetch(`${R0.COIN_DATA_URL}${id}.json`, { cf: { cacheTtl: 21600, cacheEverything: true } });
  if (!res.ok) throw new Error(`紀念幣的價格檔讀不到（${res.status}）`);
  const text = await res.text(), end = text.indexOf(']');   // { "c":[…],"h":[…],"l":[…] }
  if (!/^\s*\{\s*"c"\s*:\s*\[/.test(text.slice(0, 20))) throw new Error('紀念幣的價格檔格式變了：' + id);
  const cs = JSON.parse(text.slice(text.indexOf('['), end + 1));
  for (let i = 1; i < cs.length; i++) cs[i] += cs[i - 1];
  if (chunks.size > 20) chunks.delete(chunks.keys().next().value);
  chunks.set(id, { c: cs, h: [], l: [] });
}
export async function coinQuote() {
  const now = R0.stockNow().getTime();
  const out = await remember(`coin:${Math.floor(now / R0.COIN_META.q1)}`, o => Math.max(1000, o.next - now), now, async () => {
    const need = [];
    R0.COINS.forEach(c => { const i = R0.coinIdx(c, now); [i, i - R0.COIN_DAY, 0].forEach(x => { if (x >= 0 && (x || i < R0.COIN_DAY)) need.push([c, Math.floor(x / R0.COIN_META.chunk1)]); }); });
    const uniq = new Map(need.map(([c, k]) => [c.key + k, [c, k]]));
    await Promise.all([...uniq.values()].map(([c, k]) => coinChunkLoad(c, k)));
    return rulesWith({ over: { coinChunk: (c, k) => { const d = chunks.get(`${c.key}/m${k}`); if (!d) throw new Error('新後端沒有準備價格檔 ' + c.key + ' ' + k); return d; } } }).coinQuoteData(now);
  });
  out.result = 'success';
  return out;
}

// 賽程、比分、派彩以後交給排程；這裡只讀
export async function sportQuote(env) {
  const now = R0.sportNow().getTime(), from = now - R0.SPORT_SHOW_PAST_MS, to = now + R0.SPORT_SHOW_NEXT_MS;
  const [m, b] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM sport_matches WHERE start_at > ? AND start_at < ? ORDER BY rowid').bind(from, to),
    env.DB.prepare('SELECT * FROM bets WHERE match_id IN (SELECT id FROM sport_matches WHERE start_at > ? AND start_at < ?)').bind(from, to),
  ]);
  const R = rulesWith({ sheets: { SportMatches: rows(m).map(toRow.matches), Bets: rows(b).map(toRow.bets) }, props: await props(env, 'sportFullAt', 'sportError') });
  const out = R.sportQuoteData(R.sportReadMatchesSheet(), R.sportReadBetsSheet(), now);
  out.result = 'success';
  return out;
}
