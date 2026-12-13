// 丼步喱的後端 Worker（2026-12-11 上線，搬家計劃 docs/plans/backend-d1/plan.md）
// 平常只當「前門」，網頁送來什麼就原封不動轉給 Apps Script，回什麼就回給網頁。
// 第 2 階段（2026-12-13 開始）：網址帶 ?backend=d1 時，下面 D1_POST、D1_GET 列的請求改讀 D1，還沒搬的照舊轉給 Apps Script。
// 回應的 X-Backend 標頭寫這次是誰回的（gas 或 d1）。切換夜把 env.BACKEND 改成 d1 就全部走新的。
//
// 網頁那邊（assets/api.js）：
//   POST 帶 JSON 字串（沒有設 Content-Type，瀏覽器當 text/plain 送，不會先送 OPTIONS）
//   GET  ?action=bookings / getReviews / getTicket（首頁月曆、留言板、入住券）
// Apps Script 會先回 302 轉址到 googleusercontent.com，fetch 預設跟著走（POST 轉址後變 GET，跟瀏覽器一樣，Apps Script 本來就是這樣設計的）。

import * as read from './d1/read.js';

// 已經搬過去的請求（改 Code.gs 的這幾個，要重跑 tools/gen_rules.mjs）
const D1_POST = {
  ping: read.ping, announce: read.announce, wishList: read.wishList, leaderboard: read.leaderboard, policyList: read.policyList, jubaoStatus: read.jubaoStatus,
  stockQuote: read.stockQuote, coinQuote: read.coinQuote, sportQuote: read.sportQuote,
};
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

// 新後端。這個請求還沒搬就回 null，交給 toGas
async function toD1(request, env, url, body) {
  let fn, input;
  if (request.method === 'GET') {
    input = Object.fromEntries(url.searchParams);
    fn = own(D1_GET, input.action || 'bookings');
  } else {
    try { input = JSON.parse(body); } catch (e) { return null; }
    fn = input && typeof input === 'object' ? own(D1_POST, input.type) : null;
  }
  if (!fn) return null;
  try { return jsonOk(await fn(env, input)); } catch (e) {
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
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET' && request.method !== 'POST') return jsonError('只收 GET、POST', 405);
    try {
      const url = new URL(request.url), body = request.method === 'POST' ? await request.text() : null;
      const which = url.searchParams.get('backend') || env.BACKEND;
      return (which === 'd1' && await toD1(request, env, url, body)) || await toGas(request, env, body);
    } catch (e) {
      return jsonError('後端連不上，等一下再試（' + (e && e.message || e) + '）');
    }
  },
};
