// 後端網址：全站只寫在這裡（2026-12-11，搬家計劃第 0 階段，見 docs/plans/backend-d1/plan.md）。
// 每一頁在 <head> 用同步的 <script> 載入，要放在 line.js、gongde.js 和頁內程式前面；頁面直接用 API_URL，line.js 的 Line.API_URL 也是這個。
// 2026-12-11 第 1 階段：改打 Cloudflare Worker（worker/），Worker 再原封不動轉給 Apps Script。
// 要退回就把下面這行換回 Apps Script 的網址（在 worker/wrangler.toml 的 GAS_URL），再把所有頁面的 api.js?v= 換新。
var API_URL = "https://dongbuli-api.tingyu-wu-global.workers.dev/";
