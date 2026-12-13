// 新後端：股市（2026-12-14，第五批）：行情、持股、買賣、取消委託，補價格、出晚報、掛單成交。算法是 Code.gs 原本的函式。
// 跟舊後端一樣「有人打開就補到現在」（stockReady），不用等排程；以後排程每 5 分鐘也叫它，讓沒人開的時候也會跳。
import { Sheet, run, attempt, loadPlayer, sqlOf, PLAYER_HEAD } from './book.js';
import { rulesWith, toRow } from './host.js';
import { sessionUser, all, props, remember } from './read.js';

const R0 = rulesWith();
const FILL = 32;   // 一次最多補幾格（兩天）：每格要算上百次雜湊，分開寫，補很多天也不會前功盡棄
const toPrices = r => { const o = JSON.parse(r.prices), p = {}; R0.STOCKS.forEach(s => { p[s.code] = Number(o[s.code] ?? 0); }); return { idx: r.slot, p }; };

// ===== 補價格、晚報、掛單成交（原本的 stockEnsure）=====
let ready = '';   // 這個 Worker 已經確認補到哪一格、哪一天的晚報
export async function stockReady(env, now) {
  const cur = R0.stockSlotAt(now), newsDay = R0.stockNewsDay(now), today = R0.stockSlotDay(cur), key = cur + ':' + newsDay, db = env.DB;
  for (let i = 0; ready !== key; i++) {
    const done = await attempt(env, async () => {
      // 價格和有掛單的人要同一個時間點讀：別人先補了，寫的時候會撞主鍵或版本號，整包重來
      const [tail, news, kv, players] = (await db.batch([
        db.prepare('SELECT slot, prices FROM stock_prices ORDER BY slot DESC LIMIT ?').bind(R0.STOCK_SLOTS + 1),
        db.prepare('SELECT DISTINCT day FROM news WHERE day IN (?, ?)').bind(today, newsDay),
        db.prepare("SELECT key, value FROM kv WHERE key IN ('STOCK_SEED', 'STOCK_NEWS2_DAY', 'STOCK_FUNDS')"),
        db.prepare('SELECT * FROM players WHERE stock_open = 1 ORDER BY rowid'),
      ])).map(r => r.results);
      if (!tail.length) throw new Error('stock_prices 是空的：要先匯入原本的價格');
      const have = Object.fromEntries(news.map(r => [r.day, true])), want = [newsDay, today].filter(d => !have[d]), last = tail[0].slot;
      if (last >= cur && !want.length) return { out: true, sql: [] };
      const keys = Object.fromEntries(kv.map(r => [r.key, r.value]));
      if (!keys.STOCK_SEED || !keys.STOCK_NEWS2_DAY) throw new Error('kv 沒有 STOCK_SEED 或 STOCK_NEWS2_DAY：要先匯入指令碼屬性');   // 不自己產生：鑰匙換了，走勢會跟晚報對不上
      const to = Math.min(cur, last + FILL), prices = tail.reverse().map(toPrices), codes = R0.STOCKS.map(s => s.code);
      const sheets = {
        Prices: new Sheet(['slot', 'time', ...codes], prices.map(r => [r.idx, '', ...codes.map(c => r.p[c])])),
        News: new Sheet(['day']), Trades: new Sheet(R0.STOCK_TRADE_HEADERS),
        Players: new Sheet(PLAYER_HEAD, players.map(r => toRow.players(r))),
      };
      if (to === cur && want.length) sheets.NewsLines = (await all(env, 'SELECT * FROM news_lines ORDER BY id')).map(r => [r.code, r.name, r.dir, r.kind, r.text, String(r.on_)]);
      const R = rulesWith({ sheets, props: keys, over: { stockRows: n => prices.slice(-n) } });
      if (to > last) R.stockSync(to === cur ? now : R0.stockSlotMs(to));
      if (to === cur) want.forEach(d => R.stockMakeNews(d, have));
      return { out: to === cur, sql: sqlOf(db, sheets, Object.fromEntries(players.map(r => [r.line_id, r.rev]))) };
    });
    if (done === true) ready = key;
    else if (done !== false || i > 60) throw new Error(done.error || '股價補不完');
  }
}

// ===== 行情 =====
// 畫面用得到的價格和晚報：一格裡面不會變，記 30 秒（國安基金進場、退場最多晚 30 秒看到）
async function world(env, now) {
  await stockReady(env, now);
  const cur = R0.stockSlotAt(now), newsDay = R0.stockNewsDay(now), today = R0.stockSlotDay(cur);
  return remember(`stock:${cur}:${newsDay}`, 30e3, now, async () => {
    const [p, n, pr] = await Promise.all([
      // 只要畫面用得到的：今天每一格、前面每天的收盤（一天的最後一格）。整個月都拿要拆 497 份 JSON，太花運算時間
      all(env, 'SELECT slot, prices FROM stock_prices WHERE slot <= ?1 AND slot > ?1 - ?2 AND (slot >= ?3 * ?4 OR slot % ?4 = ?4 - 1) ORDER BY slot',
        cur, R0.STOCK_SLOTS * (R0.STOCK_HISTORY_DAYS + 1) + 1, today, R0.STOCK_SLOTS),
      all(env, 'SELECT * FROM news WHERE day IN (?, ?) ORDER BY day, seq', today, newsDay),
      props(env, 'STOCK_FUNDS'),
    ]);
    const news = {};
    n.forEach(r => { (news[r.day] ||= []).push({ day: r.day, published: new Date(r.published_at).toISOString(), code: r.code, claim: r.claim, real: r.real, title: r.title, source: r.source, reply: r.reply, foot: r.foot }); });
    return { prices: p.map(toPrices), news, props: pr };
  });
}
export async function stockQuote(env) {
  const now = Date.now(), w = await world(env, now);
  const out = rulesWith({ props: w.props, over: { stockRows: () => w.prices, stockReadNews: () => w.news } }).stockQuoteData(now);
  out.result = 'success';
  return out;
}

// ===== 持股、買賣、取消 =====
const stock = type => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const now = Date.now(), w = await world(env, now), p = await loadPlayer(env, me, '');   // 先補到現在（掛單可能剛成交），再讀玩家
    p.sheets.Trades = new Sheet(R0.STOCK_TRADE_HEADERS);
    Object.assign(p.props, w.props);
    p.over = { stockNow: () => new Date(now), stockRows: () => w.prices, stockReadNews: () => w.news };
    return p;
  };
  return run(env, load, { sessionUser: () => me, stockEnsure() {} }, R => R[type](input));
};
export const stockMine = stock('stockMine');
export const stockTrade = stock('stockTrade');
export const stockCancel = stock('stockCancel');
