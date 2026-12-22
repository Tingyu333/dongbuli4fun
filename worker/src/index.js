// 丼步喱的後端 Worker（2026-12-11 上線，搬家計劃 docs/plans/backend-d1/plan.md）
// 平常只當「前門」，網頁送來什麼就原封不動轉給 Apps Script，回什麼就回給網頁。
// 第 2 階段（2026-12-13 開始）：測試模式（網址是 …/d1 或帶 ?backend=d1）只用新後端：下面 D1_POST、D1_GET 列的請求讀寫 D1，
// 還沒搬的直接回錯誤，**不會轉給 Apps Script**，測試才不會動到玩家真的資料。
// 回應的 X-Backend 標頭寫這次是誰回的（gas 或 d1）。切換夜把 env.BACKEND 改成 d1 就全部走新的。
//
// 網頁那邊（assets/api.js）：
//   POST 帶 JSON 字串（沒有設 Content-Type，瀏覽器當 text/plain 送，不會先送 OPTIONS）
//   GET  ?action=bookings / getReviews / getTicket（首頁月曆、留言板、入住券）
// Apps Script 會先回 302 轉址到 googleusercontent.com，fetch 預設跟著走（POST 轉址後變 GET，跟瀏覽器一樣，Apps Script 本來就是這樣設計的）。

import * as read from './d1/read.js';
import * as account from './d1/account.js';
import * as logs from './d1/logs.js';
import * as money from './d1/money.js';
import * as stock from './d1/stock.js';
import * as coin from './d1/coin.js';
import * as sport from './d1/sport.js';
import * as guest from './d1/guest.js';
import * as saves from './d1/saves.js';
import * as island from './d1/island.js';
import * as admin from './d1/admin.js';
import * as hongbao from './d1/hongbao.js';
import { titles } from './d1/month.js';
import { fishLoad, fishSave } from './d1/fish.js';
import { ginnaLoad, ginnaSave } from './d1/ginna.js';
import { sendMails } from './d1/mail.js';
import { cron } from './d1/cron.js';
import { workerExport } from './d1/backup.js';

// 已經搬過去的請求（改 Code.gs 的這幾個，要重跑 tools/gen_rules.mjs）
const D1_POST = {
  ping: read.ping, announce: read.announce, wishList: read.wishList, leaderboard: read.leaderboard, policyList: read.policyList, jubaoStatus: read.jubaoStatus,
  lineLogin: account.lineLogin, lineLogout: account.lineLogout, profile: account.profile, walletSync: account.walletSync,
  ...logs, ...money,
  stockQuote: stock.stockQuote, stockMine: stock.stockMine, stockTrade: stock.stockTrade, stockCancel: stock.stockCancel,
  ...coin,
  sportQuote: sport.sportQuote, sportMine: sport.sportMine, sportBet: sport.sportBet,
  ...guest, ...saves, ...island, ...admin,
  hbSend: hongbao.hbSend, hbOpen: hongbao.hbOpen, hbGrab: hongbao.hbGrab, hbMine: hongbao.hbMine,   // 紅包・發（2026-12-15）
  titles,   // 月榜的稱號（2026-12-17，會員中心看自己的）
  fishLoad, fishSave,   // 魚缸的雲端存檔（2026-12-18）
  ginnaLoad, ginnaSave,   // 囝仔・養的雲端存檔（2026-12-22）
  workerExport,   // 只有 Apps Script 帶密鑰叫得到（每天備份）
};
// 新後端暫停（PAUSE = "1"，只有退回舊後端那一下會用到）：只收這幾種，其他回「搬家中」，網頁會把東西留在手機
const READ_ONLY = new Set(['ping', 'announce', 'wishList', 'leaderboard', 'titles', 'fishLoad', 'ginnaLoad', 'workerExport', 'gameAdminLogin', 'gaHealth']);
const MOVING = { result: 'error', moving: true, error: '後端搬家中，等一下再試（一直看到這句就重新整理）' };
// 正式用的是 dongbuli（LIVE），測試模式用 dongbuli-test（DB）：後面的程式都只認 env.DB
const pickDb = env => (env.BACKEND === 'd1' ? { ...env, DB: env.LIVE } : env);
const paused = env => env.BACKEND === 'd1' && env.PAUSE === '1';
// 排好的維護時間（wrangler.toml 的 MAINT_FROM～MAINT_TO）：時間到自己關、自己開，不用有人按。
// 這段時間只能看，兩種後端都一樣；只有主人搬家要用的（匯出、暫停）和「搶先入口」…/early（新後端開服前先試）照常。
const maint = env => { const n = Date.now(); return n >= Date.parse(env.MAINT_FROM) && n < Date.parse(env.MAINT_TO); };
const EARLY = /^\/early\/?$/, MAINT_OK = new Set([...READ_ONLY, 'gaMove', 'gaExport']);
function maintReply(env, url, body) {
  if (EARLY.test(url.pathname) && env.BACKEND === 'd1') return null;
  if (/^\/d1\/?$/.test(url.pathname) && env.BACKEND !== 'd1') return null;   // 測試資料庫，跟玩家無關
  let type = ''; try { type = JSON.parse(body)?.type; } catch (e) { }
  const t = new Date(Date.parse(env.MAINT_TO) + 288e5).toISOString().slice(11, 16);
  if (type === 'announce') return jsonOk({ result: 'success', text: `搬家維護中，${t} 開。錢、紀錄、訂房都在，一樣也不會少。`, at: '' });
  if (MAINT_OK.has(type)) return null;
  return jsonOk({ result: 'error', moving: true, error: `後端搬家中，${t} 開`, note: `搬家中・${t} 開・先記在手機` });
}
const MAILING = new Set(['booking', 'cancel']);   // 這兩種會留信給主人：回完網頁馬上寄，玩家不用等
const D1_GET = { bookings: read.bookings, getReviews: read.getReviews, getTicket: read.getTicket };
const own = (map, key) => (Object.hasOwn(map, key) ? map[key] : null);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'X-Backend',
  'Access-Control-Max-Age': '86400',
};

function withCors(res, extra) {
  const h = new Headers(res.headers);
  Object.entries(CORS).forEach(([k, v]) => h.set(k, v));
  Object.entries(extra || {}).forEach(([k, v]) => h.set(k, v));
  return new Response(res.body, { status: res.status, headers: h });
}

function jsonError(msg, status) {
  return new Response(JSON.stringify({ result: 'error', error: msg }), {
    status: status || 502,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function jsonOk(data) {
  return new Response(JSON.stringify(data), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Backend': 'd1' } });
}

// 新後端
async function toD1(request, env, url, body, ctx) {
  let fn, input;
  if (request.method === 'GET') {
    input = Object.fromEntries(url.searchParams);
    fn = own(D1_GET, input.action || 'bookings');
  } else {
    try { input = JSON.parse(body); } catch (e) { return jsonOk({ result: 'error', error: String(e) }); }
    fn = input && typeof input === 'object' ? own(D1_POST, input.type || 'booking') : null;   // 訂房不帶 type（相容舊版）
  }
  if (request.method === 'POST' && paused(env) && !READ_ONLY.has(input?.type)) return jsonOk(MOVING);
  // 正式切換以後 …/d1 只剩 Apps Script 來拿備份用：還停在測試模式的分頁不能動到真資料
  if (env.BACKEND === 'd1' && url.pathname.startsWith('/d1') && input?.type !== 'workerExport') return jsonOk({ result: 'error', error: '測試結束了，按左邊的「測試後端」離開' });
  if (!fn) return jsonOk({ result: 'error', error: '新後端還沒搬這個：' + String(input?.type || input?.action || 'booking').slice(0, 40) });
  try {
    const out = await fn(env, input);
    if (request.method === 'POST' && out.result === 'success' && MAILING.has(input.type || 'booking')) ctx?.waitUntil(sendMails(env).catch(e => console.error('寄信：' + e)));
    return jsonOk(out);
  } catch (e) {
    console.error(e);
    return jsonOk({ result: 'error', error: String(e) });   // 跟 Code.gs 一樣：出錯也是 200，內容寫 error
  }
}

async function toGas(request, env, body) {
  const url = new URL(request.url), target = new URL(env.GAS_URL);
  url.searchParams.forEach((v, k) => { if (k !== 'backend') target.searchParams.set(k, v); });
  const init = { method: request.method, redirect: 'follow' };
  if (request.method === 'POST') {
    init.body = body;
    init.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
  }
  const res = await fetch(target.toString(), init);
  // 轉址後的 googleusercontent 會帶自己的 CORS、快取標頭，換成我們的；不讓瀏覽器或 Cloudflare 快取
  return withCors(res, { 'Cache-Control': 'no-store', 'X-Backend': 'gas' });
}

export default {
  async fetch(request, env0, ctx) {
    const env = pickDb(env0);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET' && request.method !== 'POST') return jsonError('只收 GET、POST', 405);
    try {
      const url = new URL(request.url), body = request.method === 'POST' ? await request.text() : null;
      // 網頁的測試模式用 …/d1（assets/api.js），手動試可以用 ?backend=d1
      // 全站蓋板（assets/maint.js）來問現在是不是維護、幾點開
      if (body == null && url.searchParams.get('action') === 'maint') return jsonOk({ result: 'success', now: Date.now(), from: Date.parse(env.MAINT_FROM) || 0, to: Date.parse(env.MAINT_TO) || 0, forced: paused(env) });
      const closed = body != null && maint(env) && maintReply(env, url, body);
      if (closed) return closed;
      const d1 = env.BACKEND === 'd1' || /^\/d1\/?$/.test(url.pathname) || url.searchParams.get('backend') === 'd1';
      return d1 ? await toD1(request, env, url, body, ctx) : await toGas(request, env, body);
    } catch (e) {
      return jsonError('後端連不上，等一下再試（' + (e && e.message || e) + '）');
    }
  },
  // 每 5 分鐘（wrangler.toml 的 crons）
  async scheduled(event, env) { if (!paused(env)) await cron(pickDb(env), event.scheduledTime); },
};
