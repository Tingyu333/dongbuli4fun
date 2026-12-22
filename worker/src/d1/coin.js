// 新後端：紀念幣（2026-12-14，第五批）：行情、直接買賣、放大倍數、補錢、目標價。算法（含爆倉檢查）是 Code.gs 原本的函式。
// 價格檔在 GitHub Pages（assets/coin/）。規則裡不能等網路，所以先抓好再算；少抓了會丟 NeedFile，抓回來重算（book.js）。
import { Sheet, run, loadPlayer, NeedFile } from './book.js';
import { rulesWith } from './host.js';
import { sessionUser, remember } from './read.js';

const R0 = rulesWith(), M = R0.COIN_META;

async function coinFile(id) {
  const res = await fetch(`${R0.COIN_DATA_URL}${id}.json`, { cf: { cacheTtl: 21600, cacheEverything: true } });
  if (!res.ok) throw new Error(`紀念幣的價格檔讀不到（${res.status}）`);
  return res.text();
}
const keep = (map, max, id, v) => { if (map.size >= max) map.delete(map.keys().next().value); map.set(id, v); };
const sum = cs => { for (let i = 1; i < cs.length; i++) cs[i] += cs[i - 1]; return cs; };

// ===== 行情（公開）=====
// 只用到收盤價（檔案最前面的 c），最高最低不拆：一次要開十個檔，全拆會超過免費版一次 10 毫秒的運算時間
const closes = new Map();
async function loadCloses(id) {
  if (closes.has(id)) return;
  const text = await coinFile(id), end = text.indexOf(']');   // { "c":[…],"h":[…],"l":[…] }
  if (!/^\s*\{\s*"c"\s*:\s*\[/.test(text.slice(0, 20))) throw new Error('紀念幣的價格檔格式變了：' + id);
  keep(closes, 21, id, { c: sum(JSON.parse(text.slice(text.indexOf('['), end + 1))), h: [], l: [] });
}
const fineId = (c, idx) => `${c.key}/m${Math.floor(idx / M.chunk1)}`;
function quoteAt(now) {
  return remember(`coin:${R0.coinSlot(now)}`, o => Math.max(1000, o.next - now), now, async () => {
    const need = new Set();
    R0.COINS.forEach(c => { const i = R0.coinIdx(c, now); [i, i - R0.COIN_DAY, 0].forEach(x => { if (x >= 0 && (x || i < R0.COIN_DAY)) need.add(fineId(c, x)); }); });
    await Promise.all([...need].map(loadCloses));
    return rulesWith({ over: { coinChunk: (c, k) => { const d = closes.get(`${c.key}/m${k}`); if (!d) throw new Error('新後端沒有準備價格檔 ' + c.key + ' ' + k); return d; } } }).coinQuoteData(now);
  });
}
export async function coinQuote() {
  const out = await quoteAt(Date.now());
  out.result = 'success';
  return out;
}

// ===== 自己的帳、買賣、開單 =====
// 這裡要看爆倉，一定要用有最高最低的完整檔（上面那種只有收盤的不能拿來用，會漏掉爆倉）
const full = new Map();
async function loadFull(id) {
  if (full.has(id)) return;
  const raw = JSON.parse(await coinFile(id)), c = sum(raw.c);
  if (raw.h?.length !== c.length || raw.l?.length !== c.length) throw new Error('紀念幣的價格檔格式變了：' + id);
  for (let i = 0; i < c.length; i++) { raw.h[i] = c[i] + raw.h[i]; raw.l[i] = c[i] - raw.l[i]; }
  keep(full, 60, id, { c, h: raw.h, l: raw.l });
}
const coinChunk = (c, k, fine) => { const id = `${c.key}/${fine ? 'm' : ''}${k}`, d = full.get(id); if (!d) throw new NeedFile(id, () => loadFull(id)); return d; };
// 大概會用到哪些檔，先一起抓：要買賣的那種現在這一分鐘；開著的單、有目標價的，從上次檢查到現在（頭尾用一分鐘的檔，中間用 15 分鐘的）
function files(st, input, now) {
  const ids = new Set(), c0 = R0.coinOf(String(input.key || ''));
  if (c0 && R0.coinIdx(c0, now) >= 0) ids.add(fineId(c0, R0.coinIdx(c0, now)));
  [...st.p, ...Object.entries(st.h).filter(([, h]) => h.tp).map(([key, h]) => ({ key, chk: h.chk }))].forEach(({ key, chk }) => {
    const c = R0.coinOf(key); if (!c) return;
    const cur = R0.coinIdx(c, now), from = Math.min(cur, chk + 1);
    ids.add(fineId(c, cur)); ids.add(fineId(c, from));
    if (cur - from >= 15) for (let k = Math.floor(from / 15 / M.chunk); k <= Math.floor(cur / 15 / M.chunk); k++) ids.add(`${key}/${k}`);
  });
  return [...ids];
}
const coin = type => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const now = Date.now(), slot = 'coinq:v2:' + R0.coinSlot(now), [quote, p] = await Promise.all([quoteAt(now), loadPlayer(env, me, '')]);
    const row = p.sheets.Players.rows[0];
    if (row) await Promise.all(files(R0.coinParse(row.now[14]), input, now).map(loadFull));
    p.sheets.CoinTrades = new Sheet(['timestamp']);
    p.over = { stockNow: () => new Date(now), coinChunk };
    p.cache = k => (k === slot ? JSON.stringify(quote) : null);   // coinQuoteData 先看快取：行情已經算好了
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R[type](input));
};
export const coinMine = coin('coinMine');
export const coinTrade = coin('coinTrade');
export const coinOpen = coin('coinOpen');
export const coinClose = coin('coinClose');
export const coinAdd = coin('coinAdd');
export const coinSetTp = coin('coinSetTp');

// 買賣明細（2026-12-22，只有新後端有）：自己的每一筆，新的在前，一次 30 筆，只讀。
// { type: 'coinHist', session, key（只看一種，可以不給）, before（上一頁最後一筆的 [t, id]，可以不給） } → { list: [{ id, t, key, kind, dir, lev, u, price, amount, fee, pl }], more }
const HIST = 30;
export async function coinHist(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const key = R0.coinOf(String(input.key || '')) ? String(input.key) : '';
  const b = Array.isArray(input.before) && input.before.length === 2 && input.before.every(Number.isSafeInteger) ? input.before : [Number.MAX_SAFE_INTEGER, 0];
  const rows = (await env.DB.prepare(`SELECT id, coin, kind, dir, lev, units, price, amount, fee, pl, created_at FROM coin_trades
    WHERE line_id = ?1 AND (created_at, id) < (?2, ?3) AND (?4 = '' OR coin = ?4) ORDER BY created_at DESC, id DESC LIMIT ${HIST + 1}`).bind(me, b[0], b[1], key).all()).results;
  return {
    result: 'success', more: rows.length > HIST,
    list: rows.slice(0, HIST).map(r => ({ id: r.id, t: r.created_at, key: r.coin, kind: r.kind, dir: r.dir, lev: r.lev, u: r.units, price: r.price, amount: r.amount, fee: r.fee, pl: r.pl || 0 })),
  };
}
