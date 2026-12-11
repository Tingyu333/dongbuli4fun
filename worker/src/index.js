// 丼步喱的後端 Worker（2026-12-11 第 0 階段建的骨架，還沒部署）
// 第 1 階段：只當「前門」，網頁送來什麼就原封不動轉給 Apps Script，回什麼就回給網頁。
// 第 2 階段以後：BACKEND 切成 d1 的請求改由這裡讀寫 D1（還沒寫）。
//
// 網頁那邊（assets/api.js）：
//   POST 帶 JSON 字串（沒有設 Content-Type，瀏覽器當 text/plain 送，不會先送 OPTIONS）
//   GET  ?action=bookings / getReviews / getTicket（首頁月曆、留言板、入住券）
// Apps Script 會先回 302 轉址到 googleusercontent.com，fetch 預設跟著走（POST 轉址後變 GET，跟瀏覽器一樣，Apps Script 本來就是這樣設計的）。

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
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

async function toGas(request, env) {
  const url = new URL(request.url), target = new URL(env.GAS_URL);
  url.searchParams.forEach((v, k) => { if (k !== 'backend') target.searchParams.set(k, v); });
  const init = { method: request.method, redirect: 'follow' };
  if (request.method === 'POST') {
    init.body = await request.text();
    init.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
  }
  const res = await fetch(target.toString(), init);
  // 轉址後的 googleusercontent 會帶自己的 CORS、快取標頭，換成我們的；不讓瀏覽器或 Cloudflare 快取
  return withCors(res, { 'Cache-Control': 'no-store' });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET' && request.method !== 'POST') return jsonError('只收 GET、POST', 405);
    try {
      // 第 2 階段：網址帶 ?backend=d1（只有主人自己試）或 env.BACKEND === 'd1' 時改走新後端，現在還沒有
      return await toGas(request, env);
    } catch (e) {
      return jsonError('後端連不上，等一下再試（' + (e && e.message || e) + '）');
    }
  },
};
