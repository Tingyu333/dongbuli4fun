// 給 rules.gen.js（從 Code.gs 抽出來的規則）用的替身：試算表、指令碼屬性、Google 的小工具（2026-12-13）
// 資料先從 D1 撈好，排成跟試算表一樣的列（欄位順序照 Code.gs 的說明），規則那邊完全不知道換了資料庫。
import { createHmac } from 'node:crypto';
import { makeRules, HOST } from '../rules.gen.js';
import { XiaodaoRules, XIAODAO_RULES_VER } from '../xiaodao.gen.js';

// 暖身：Worker 剛醒來第一次跑小島的規則要久一倍（算整張地圖、程式還沒編譯好），免費版一次請求只有 10 毫秒。
// 啟動的時間另外算，所以先拿一座擺滿東西的假島跑幾十次。只算不存，跟玩家的資料無關。
(function warmUp(R) {
  let s = R.fresh(), n = 0;
  s.items = s.items.filter(t => t.key !== 'house').concat({ id: 'f-house', key: 'house', lv: 5 });
  R.ROOMS[5].forEach(f => f.rooms.forEach(r => { for (let y = 0; y < r.h; y += 2) for (let x = 0; x < r.w; x += 2) s.items.push({ id: 'u' + ++n, key: R.FURN_KEYS[n % R.FURN_KEYS.length], c: 0, in: 'room:' + r.id, at: [x, y], rot: 0 }); }));
  R.FURN_KEYS.slice(0, 90).concat(R.COLL_KEYS).forEach(key => s.items.push({ key, c: 0, in: 'depot', qty: 2 }));
  s = R.clean(s);
  for (let i = 0; i < 40; i++) { const r = R.apply(s, i % 2 ? { t: 'buyf', k: R.FURN_KEYS[i], c: 0 } : { t: 'gacha', n: 1 }, 1e9, () => 0.5); if (r.ok) s = r.state; R.worth(s); R.rentSettle({}, s, 1); s = R.clean(JSON.parse(JSON.stringify(s))); }
})(XiaodaoRules);

const TW = 8 * 3600e3;   // 台灣沒有夏令時間
const p2 = n => String(n).padStart(2, '0');

export const Utilities = {
  formatDate(date, tz, fmt) {
    if (tz !== 'Asia/Taipei') throw new Error('只支援台灣時間：' + tz);
    const d = new Date(date.getTime() + TW);
    const part = { yyyy: d.getUTCFullYear(), MM: p2(d.getUTCMonth() + 1), dd: p2(d.getUTCDate()), HH: p2(d.getUTCHours()), mm: p2(d.getUTCMinutes()), ss: p2(d.getUTCSeconds()), u: d.getUTCDay() || 7 };
    return fmt.replace(/yyyy|MM|dd|HH|mm|ss|u/g, k => part[k]);
  },
  // Apps Script 回的是有正負號的 byte（-128～127）
  computeHmacSha256Signature(text, key) { return [...new Int8Array(createHmac('sha256', String(key)).update(String(text), 'utf8').digest())]; },
  getUuid() { return crypto.randomUUID(); },
};

// 一張唯讀的假分頁：rows 不含標題列
function fakeSheet(rows) {
  const all = [[]].concat(rows);
  return {
    getDataRange: () => ({ getValues: () => all.map(r => r.slice()) }),
    getLastRow: () => all.length,
    getLastColumn: () => all.reduce((m, r) => Math.max(m, r.length), 1),
    getRange: (row, col, n = 1, m = 1) => ({
      getValues: () => all.slice(row - 1, row - 1 + n).map(r => Array.from({ length: m }, (_, i) => r[col - 1 + i] ?? '')),
      setValue() { throw new Error('新後端不能寫假分頁'); },
    }),
  };
}

// CacheService 的替身：只留「每小時最多幾次」的計數，其他一律當作沒有（D1 很快，直接讀）。
// 計數記在這個 Worker 的記憶體，重開就歸零、各地分開算：只是防網頁出錯時一直狂送，不用很準。
const LIMIT = /^(walletSync|lineLogins|profile|policy|bonusTries|gate|stockops|coinops|sportops|wishVotes|company|island|lim|[a-z]+Rows):/, counts = new Map();
export const limitCache = {
  get: k => { const c = LIMIT.test(k) && counts.get(k); return c && c.until > Date.now() ? c.v : null; },
  put(k, v, sec) { if (!LIMIT.test(k)) return; if (counts.size > 2000) counts.clear(); counts.set(k, { v: String(v), until: Date.now() + (sec || 600) * 1000 }); },
  getAll: () => ({}), putAll() {}, remove: k => { counts.delete(k); },
};

// sheets：{ 分頁名: 列（唯讀），或 book.js 的可寫分頁 }；props：{ 屬性: 文字 }（kv 表）；over：換掉 HOST 清單裡的函式
// setProp(屬性, 文字或 null)：可以改的屬性（book.js 的 run），沒給就不能改
// cache(key)：先算好要給規則當「快取」的東西（紀念幣行情、這小時幾筆訂房），cache.put(key, 值, 秒) 有收下就不放記憶體；web：UrlFetchApp 的替身（內容要先抓好，規則裡不能等網路）
// 沒給的分頁、函式一用到就丟例外，漏撈資料會馬上發現，不會安靜地回空的
export function rulesWith({ sheets = {}, props = {}, over = {}, cache, web, setProp } = {}) {
  const missing = name => () => { throw new Error('新後端沒有準備 ' + name); };
  const host = {
    Utilities, XiaodaoRules, XIAODAO_RULES_VER,
    // 資料庫一列放得下整份存檔，不用像試算表拆成很多格
    saveSplit: text => [text].concat(Array(16).fill('')), saveJoin: v => String(v[5] ?? ''),
    visitCacheGet: () => null, visitCachePut() {},
    gaInvest: () => ({ line: {}, isl: {} }), ginnaBook: () => ({}),   // 後台的投資賺賠（admin.js）、花錢・榜的囝仔（read.js）：用得到的地方自己給，其他地方不用撈
    CacheService: { getScriptCache: () => (cache ? { ...limitCache, get: k => cache(k) ?? limitCache.get(k), put(k, v, sec) { if (!cache.put?.(k, v, sec)) limitCache.put(k, v, sec); } } : limitCache) },
    UrlFetchApp: web || { fetch: missing('UrlFetchApp') },
    stockNow: () => new Date(), sportNow: () => new Date(),
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: setProp || missing('setProperty'), deleteProperty: setProp ? k => setProp(k, null) : missing('deleteProperty') }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => { if (!sheets[n]) throw new Error('新後端沒有準備分頁 ' + n); return Array.isArray(sheets[n]) ? fakeSheet(sheets[n]) : sheets[n]; } }) },
  };
  HOST.forEach(n => { host[n] = over[n] || host[n] || missing(n); });
  return makeRules(host);
}

// ===== D1 的列 → 試算表的列（sheets2sql.mjs 的反方向）=====
const date = v => (v == null ? '' : new Date(v));
const blank = v => (v == null ? '' : v);
export const toRow = {
  // earned 是另外從 player_earned 組的 { kind: { times, total, best } }
  players: (r, earned, syncs) => [date(r.created_at), r.line_id, r.name, r.picture, r.money, r.spent, JSON.stringify(earned || {}), date(r.updated_at), r.gongde ?? '{}', r.shop ?? '{}', JSON.stringify(syncs || []), r.stock ?? '{}', r.nick, r.avatar, r.coin ?? '{}'],
  perks: r => [date(r.created_at), r.id, r.line_id, r.perk, r.note, date(r.expires_at), date(r.revoked_at), r.key],
  perkLib: r => [date(r.created_at), r.id, r.name, r.effect, r.line, date(r.retired_at), date(r.updated_at)],
  bookings: r => [date(r.created_at), r.room_name, r.guest_name, r.phone, r.check_in, r.check_out, r.status, r.id, r.guests, r.email, date(r.confirm_mailed)],
  tickets: r => [date(r.created_at), r.booking_id, r.seat, r.name, r.email],
  reviews: r => [date(r.created_at), r.name, r.rating, r.message],
  wishes: r => [date(r.created_at), r.id, r.line_id, r.kind, r.text, r.status, r.reply, r.voters, !!r.hidden, date(r.replied_at)],
  policies: r => [date(r.created_at), r.id, r.line_id, r.plan, r.amount, r.rate, date(r.start_at), date(r.end_at), r.status, date(r.closed_at), blank(r.payout)],
  bonuses: r => [date(r.created_at), r.code, r.amount, r.note, r.max, r.status],
  bonusClaims: r => [date(r.created_at), r.code, r.device],
  jubao: r => [date(r.created_at), r.day, r.line_id, r.prize, r.kind],
  jubaoGifts: r => [date(r.created_at), r.line_id, r.n],
  islandLog: r => [date(r.created_at), r.line_id, r.name, r.cat, r.item, r.qty, r.amount, blank(r.wallet)],
  matches: r => [r.id, r.no, r.date, r.time, r.start_at, r.venue, r.home, r.away, r.status, blank(r.home_sets), blank(r.away_sets), date(r.updated_at), r.manual],
  bets: r => [date(r.created_at), r.id, r.line_id, r.match_id, r.kind, r.pick, r.amount, r.status, r.payout, date(r.settled_at), r.result],
  // ver 放在第 27 格：試算表版的存檔最多用到 Z（第 26 格），規則看不到它
  saves: r => Object.assign([date(r.created_at), r.line_id, r.game, r.rev, date(r.updated_at), r.data, r.meta, r.name, r.stage, r.earned].concat(Array(16).fill('')), { 26: r.ver }),
  visits: r => [date(r.created_at), r.id, r.day, r.host, r.guest, r.name, r.avatar, r.picture, r.msg, !!r.stamp, !!r.like_, r.erased, date(r.updated_at)],
  postcards: r => [date(r.created_at), r.id, r.day, r.host, r.sender, r.name, r.avatar, r.picture, r.design, r.msg, r.tossed],
  steals: r => [date(r.created_at), r.id, r.day, r.host, r.thief, r.fac, r.amount, r.perk],
  hongbao: r => [date(r.created_at), r.code, r.sender, r.name, r.avatar, r.picture, r.amount, r.n, r.note, r.left_amount, r.left_n, r.status, date(r.expires_at), r.refund, r.mode],
  hongbaoClaims: r => [date(r.created_at), r.code, r.line_id, r.name, r.avatar, r.picture, r.amount],
};
