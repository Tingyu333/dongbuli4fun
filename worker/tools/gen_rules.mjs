#!/usr/bin/env node
// 從 apps-script/Code.gs 把「怎麼算」的函式和常數原封不動抽出來 → worker/src/rules.gen.js（2026-12-13，搬家第 2 階段）
// 搬家期間規則只有一份（Code.gs）：改了 Code.gs 就重跑這支，新後端的算法跟著換，不用手抄。
//
//   cd worker && node tools/gen_rules.mjs           產生
//   cd worker && node tools/gen_rules.mjs --check   只檢查是不是最新的（不是就失敗）
//
// 從 ROOTS 開始，用到誰就一起抽（函式、最外層的 var）。HOST 裡的不抽，由 Worker 給（讀資料、Google 的服務）。
// 要搬新的請求：把它的函式名加進 ROOTS；如果冒出「會寫試算表」的函式，就加進 HOST 改用 D1 做。

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOTS = [
  'readReviews', 'readBookings', 'bookingsSheet', 'getTicket', 'announceGet', 'wishList', 'leaderboard', 'BOARD_SOURCES',
  'stockQuoteData', 'stockSlotAt', 'stockNewsDay', 'stockSlotDay', 'STOCK_SLOTS', 'STOCK_HISTORY_DAYS', 'STOCKS',
  'coinQuoteData', 'coinIdx', 'COINS', 'COIN_META', 'COIN_DATA_URL', 'COIN_DAY',
  'sportQuoteData', 'sportReadMatchesSheet', 'sportReadBetsSheet', 'SPORT_SHOW_PAST_MS', 'SPORT_SHOW_NEXT_MS',
  'policyBook', 'jubaoStatus', 'clampGuests', 'BACKEND_VERSION',
  'walletSync', 'lineLogin', 'lineLogout', 'profileSet', 'playersSheet', 'LINE_LOGIN_CHANNEL_ID',
  'washLog', 'cleanLog', 'farmLog', 'wifiLog', 'zaocanLog', 'dessertLog', 'stackLog', 'mineLog', 'fishLog', 'shipLog', 'gongdeLog',
  'bonusClaim', 'cleanBonusCode', 'jubaoDraw', 'JUBAO_HEADERS', 'JUBAO_GIFT_HEADERS', 'policyBuy', 'policyClaim', 'policyCancel', 'POLICY_HEADERS',
  'stockMine', 'stockTrade', 'stockCancel', 'stockSync', 'stockMakeNews', 'stockSlotMs', 'STOCK_TRADE_HEADERS',
  'coinMine', 'coinTrade', 'coinOpen', 'coinClose', 'coinAdd', 'coinSetTp', 'coinSlot', 'coinParse', 'coinOf',
  'sportMine', 'sportBet', 'sportFetchTpvl', 'sportUpsert', 'sportNeedFetch', 'sportSettle', 'SPORT_MATCH_HEADERS', 'SPORT_BET_HEADERS', 'SPORT_RESULT_MS', 'SPORT_TPVL',
  'addBooking', 'addReview', 'lookupBookings', 'cancelBooking', 'claimTicket', 'unclaimTicket', 'normalizePhone', 'cleanName', 'wishAdd', 'wishVote', 'WISH_HEADERS',
  'companyLoad', 'companySave', 'companyInject', 'companyCashOut', 'companyPay', 'companyOvertime', 'isleLoad', 'isleBuild', 'isleFair',
  'wishDay', 'islandLoad', 'islandAct', 'islandVisit', 'visitBuild', 'visitBook', 'visitStamp', 'visitLike', 'visitErase', 'cardSend', 'cardList', 'cardToss', 'islandSteal', 'playerKey',
  'HOUSE_OPEN_MAX', 'VISIT_HEADERS', 'CARD_HEADERS', 'STEAL_HEADERS', 'ISLAND_LOG_HEADERS',
  'WASH_HEADERS', 'CLEAN_HEADERS', 'FARM_HEADERS', 'WIFI_HEADERS', 'ZAOCAN_HEADERS', 'DESSERT_HEADERS', 'STACK_HEADERS', 'MINE_HEADERS', 'FISH_HEADERS', 'SHIP_HEADERS', 'GONGDE_HEADERS',
  'adminList', 'updateStatus', 'guestMailTo', 'bonusList', 'bonusCreate', 'bonusClose',
  'gaPlayers', 'gaPerkGrant', 'gaPerkRevoke', 'gaLibSave', 'gaLibRetire', 'gaJubaoGift', 'gaFounderSet', 'gaEcon', 'gaWage', 'ECON_SOURCES', 'gaVisitList', 'gaVisitErase', 'gaCardList', 'gaCardToss', 'gaStealList', 'gaIslandLog',
  'adminWishes', 'adminWishSet', 'gaAnnounce', 'gaAnnounceSet', 'gaFund', 'gaFundStart', 'gaFundEnd',
  'hbSend', 'hbOpen', 'hbGrab', 'hbMine', 'hbExpireCode', 'HB_HEADERS', 'HB_CLAIM_HEADERS',
  'PERK_HEADERS', 'LIB_HEADERS', 'VISIT_ADMIN_LIST', 'CARD_ADMIN_LIST', 'LOGIN_FAILS_LIMIT', 'ADMIN_TOKEN_SECONDS', 'MAIL_LIMITS',
];
// Worker 給的：Google 的服務、會讀寫試算表又不能照搬的
const SERVICES = ['XiaodaoRules', 'XIAODAO_RULES_VER', 'SpreadsheetApp', 'CacheService', 'PropertiesService', 'LockService', 'UrlFetchApp', 'Utilities'];
const HOST = ['sessionUser', 'loadBoardState', 'boardScan', 'saveBoardState', 'boardCacheGet', 'boardCachePut', 'stockRows', 'stockReadNews', 'coinChunk', 'withLock', 'verifyLineToken', 'dropSession', 'logGate',
  'stockNow', 'sportNow', 'stockEnsure', 'sportSync', 'sendOwnerMail', 'sendGuestMail', 'visitIndex', 'visitCacheGet', 'visitCachePut', 'saveSplit', 'saveJoin'];

const SRC = fileURLToPath(new URL('../../apps-script/Code.gs', import.meta.url));
const OUT = fileURLToPath(new URL('../src/rules.gen.js', import.meta.url));
const lines = fs.readFileSync(SRC, 'utf8').split('\n');

const parses = t => { try { new Function(t); return true; } catch { return false; } };
// 拿掉註解、字串、正規表示式，只留程式（找用到誰用的）。正規表示式要先認出來：/^'/ 裡的單引號不是字串開頭
const bare = t => t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|(?<=(?:[(,=:[!&|?{};\n]|\breturn)\s*)\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[a-z]*/g, m => (/^\/[/*]/.test(m) ? ' ' : "''"));

// 切成一塊一塊的最外層宣告：從 function／var 那行開始，一行一行加到語法完整為止
const blocks = [], owner = {};
for (let i = 0; i < lines.length; i++) {
  if (!/^(function|var)\s/.test(lines[i])) continue;
  let j = i, text = lines[i];
  while (!parses(text)) { if (++j >= lines.length) throw new Error(`第 ${i + 1} 行的宣告切不完整：${lines[i].slice(0, 60)}`); text += '\n' + lines[j]; }
  const code = bare(text);
  let flat = code, was; do { was = flat; flat = flat.replace(/\([^()[\]{}]*\)|\[[^()[\]{}]*\]|\{[^()[\]{}]*\}/g, '#'); } while (flat !== was);   // 括號裡的宣告不是最外層的
  const names = code.startsWith('function') ? [code.match(/^function\s+([\w$]+)/)[1]] : [...flat.matchAll(/(?:^var|,)\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map(m => m[1]);
  const b = { line: i + 1, text, names, uses: new Set([...code.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)/g)].map(m => m[1])) };
  blocks.push(b); names.forEach(n => { owner[n] = b; });
  i = j;
}

const want = new Set(), skip = new Set([...HOST, ...SERVICES, '_rc', '_wv', '_w1', '_wn', '_wc']);
const visit = name => {
  const b = owner[name];
  if (!b || want.has(b)) return;
  want.add(b);
  b.uses.forEach(u => { if (!skip.has(u)) visit(u); });
};
[...ROOTS, ...HOST].forEach(n => { if (!owner[n]) throw new Error(`Code.gs 裡找不到 ${n}（改名了？）`); });
ROOTS.forEach(visit);

const picked = blocks.filter(b => want.has(b));
// 讀取量的埋點拿掉、寫入量的換成什麼都不做的（makeRules 開頭那行）：D1 的用量看 Cloudflare 自己的統計
const body = picked.map(b => b.text.replace(/\._rc\('[^']*'\)/g, '')).join('\n');
if (/\b(DriveApp|MailApp|GmailApp|LockService)\b/.test(bare(body))) console.warn('注意：抽出來的程式裡有用到 Google 的服務，看一下是不是該放進 HOST');

const version = JSON.parse(`"${owner.BACKEND_VERSION.text.match(/'([^']+)'/)[1]}"`);
const out = `// 自動產生的，不要直接改：改 apps-script/Code.gs，再到 worker/ 跑 node tools/gen_rules.mjs。
// 來源：Code.gs ${version}，${picked.length} 段。函式跟 Code.gs 一字不差，只拿掉了讀寫量的埋點。
// makeRules(host)：host 給 Google 服務的替身和讀資料的函式（src/d1/host.js）。
/* eslint-disable */
export const HOST = ${JSON.stringify(HOST)};
export function makeRules(host) {
var _wv = function (v) { return v; }, _w1 = _wv, _wn = _wv, _wc = function () {};
var ${[...SERVICES, ...HOST].map(n => `${n} = host.${n}`).join(', ')};
${body}
return { ${ROOTS.join(', ')} };
}
`;
// ===== 小島的規則（XiaodaoRules.gs）=====
// 整份照抄成一個模組。免費版一次請求只有 10 毫秒，家具多的島光整理存檔就超過，所以下面幾段換成比較快、結果一樣的寫法（tools/compare_island.mjs 會跟原本的比）。
// 原本那段改過就會找不到、產生失敗：到時候照新的再寫一次快的。
const XSRC = fileURLToPath(new URL('../../apps-script/XiaodaoRules.gs', import.meta.url)), XOUT = fileURLToPath(new URL('../src/xiaodao.gen.js', import.meta.url));
const FASTER = [
  // 先比房間再查是不是家具，少做很多次查表
  ["const placedIn = (s, rid) => s.items.filter(t => FURN[t.key] && t.in === 'room:' + rid && !t._skip);",
    "const placedIn = (s, rid) => { const w = 'room:' + rid; return s.items.filter(t => t.in === w && !t._skip && FURN[t.key]); };"],
  // 一件一件檢查擺得下嗎：canPlace 只看家的等級和同一間、前面已經放好的家具。每間各放一份，檢查到才放進去，不用每件都翻整座島，也不用做記號（_skip）
  ["placed.forEach(t => { t._skip = true; });\n    placed.forEach(t => { delete t._skip; const rid = t.in.slice(5), chk = canPlace(tmp, rid,",
    "const near = new Map(), home = items.filter(t => t.key === 'house');\n    placed.forEach(t => { let sub = near.get(t.in); if (!sub) near.set(t.in, sub = { v: 1, items: home.slice() }); sub.items.push(t); const rid = t.in.slice(5), chk = canPlace(sub, rid,"],
  ["if (!chk.ok) { tmp.items = tmp.items.filter(q => q !== t); addStack(", "if (!chk.ok) { sub.items.pop(); tmp.items = tmp.items.filter(q => q !== t); addStack("],
  // 疊數量：記在表裡直接拿，不用每一筆都從頭找
  ["const W = world(), isl = s.items.find(i => i && i.key === 'island');",
    "const W = world(), isl = s.items.find(i => i && i.key === 'island'), piles = new Map();\n    const addStack = (items, key, c, q) => { const k = key + '|' + c; let st = piles.get(k); if (!st) { st = { id: 'd-' + key + '-' + c, key, c, in: 'depot', qty: 0 }; items.push(st); piles.set(k, st); } st.qty = Math.min(99, st.qty + q); };"],
  // 剛整理過、還沒人動過的存檔（TIDY）再整理一次還是一樣，做動作時複製就好；小日記會直接寫在存檔上，寫了就不算
  ["  function clean(s) {", "  const TIDY = new WeakSet(), dup = v => { if (Array.isArray(v)) return v.map(dup); if (!v || typeof v !== 'object') return v; const o = {}; for (const k in v) o[k] = dup(v[k]); return o; };\n  function clean(s) {"],
  ["fixHolds(tmp);\n    return { v: 1, items: tmp.items };", "fixHolds(tmp);\n    const done = { v: 1, items: tmp.items }; TIDY.add(done); return done;"],
  ["items.push(i);   // 之後的東西", "items.push(dup(i));   // 之後的東西"],
  ["const s = clean(JSON.parse(JSON.stringify(s0)));", "const s = TIDY.has(s0) ? dup(s0) : clean(s0);"],
  ['function diaryOf(s) { let d', 'function diaryOf(s) { TIDY.delete(s); let d'],
  // 結算收租：每種設施都要看一遍車船，先把設施和車船挑出來
  ["function rentSettle(rent, s, now) {\n    const out = {};", "function rentSettle(rent, s, now) {\n    const out = {}; s = { items: s.items.filter(t => VEH[t.key] || FAC[t.key]) };"],
  // 衣櫃、展示櫃：先翻一遍看有沒有要收回倉庫的，通常沒有；有問題才照原本的一步一步做
  ["  function fixHolds(s) {\n", `  function holdsOk(s) {
    const box = new Map(), used = new Map(), inside = [];
    for (const t of s.items) { if (t.in === 'depot') continue; if (FURN[t.key] && HOLD[t.key]) { if (box.has(t.id)) return false; box.set(t.id, HOLD[t.key]); } else if (CLOTH[t.key] || COLL[t.key]) inside.push(t); }
    for (const t of inside) { const c = CLOTH[t.key], id = t.in.slice(c ? 3 : 5), h = box.get(id); if (!h || h.t !== (c ? 'wr' : 'case')) return false;
      if (c) { const n = (used.get(id) || 0) + 1; if (n > h.n) return false; used.set(id, n); } else if (!(t.at >= 0 && t.at < h.n)) return false; }
    return true;
  }
  function fixHolds(s) {
    if (holdsOk(s)) return;
`],
  ["})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);", "})(ROOT);"],
];
let xcode = fs.readFileSync(XSRC, 'utf8');
FASTER.forEach(([a, b]) => { if (xcode.split(a).length !== 2) throw new Error('XiaodaoRules.gs 這段改過了，gen_rules.mjs 的 FASTER 要跟著改：' + a.slice(0, 60)); xcode = xcode.replace(a, () => b); });
const xout = `// 自動產生的，不要直接改：改 assets/xiaodao-rules.js → sh tools/xiaodao/rules_to_gas.sh → 到 worker/ 跑 node tools/gen_rules.mjs。
/* eslint-disable */
const ROOT = {}, module = undefined;
${xcode}
export const XiaodaoRules = ROOT.XiaodaoRules;
export { XIAODAO_RULES_VER };
`;
const xold = fs.existsSync(XOUT) ? fs.readFileSync(XOUT, 'utf8') : '';

const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (process.argv.includes('--check')) {
  if (old !== out || xold !== xout) { console.error(`${old !== out ? 'rules.gen.js' : 'xiaodao.gen.js'} 不是最新的：${old !== out ? 'Code.gs' : 'XiaodaoRules.gs'} 改過了，跑 node tools/gen_rules.mjs`); process.exit(1); }
  console.log(`rules.gen.js 是最新的（${version}）`);
} else {
  fs.writeFileSync(OUT, out); fs.writeFileSync(XOUT, xout);
  console.log(`寫好了 src/rules.gen.js：Code.gs ${version}，抽了 ${picked.length} 段、${(out.length / 1024).toFixed(0)} KB${old === out ? '（沒有變）' : ''}`);
  console.log(picked.map(b => b.names.join('/')).join(' '));
}
