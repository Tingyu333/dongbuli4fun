// 後端網址：全站只寫在這裡（2026-12-11，搬家計劃第 0 階段，見 docs/plans/backend-d1/plan.md）。
// 每一頁在 <head> 用同步的 <script> 載入，要放在 line.js、gongde.js 和頁內程式前面；頁面直接用 API_URL，line.js 的 Line.API_URL 也是這個。
// 以後換成 Cloudflare Worker 只要改這一行，再把所有頁面的 api.js?v= 換新。
var API_URL = "https://script.google.com/macros/s/AKfycbz6TWDms090u7iS_Xk0lmbbz6mlpfbCoK2mffmpRootu2Hv2lYiASpDbb7n8COwnr_K/exec";
