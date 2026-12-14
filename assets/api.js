// 後端網址：全站只寫在這裡（2026-12-11，搬家計劃第 0 階段，見 docs/plans/backend-d1/plan.md）。
// 每一頁在 <head> 用同步的 <script> 載入，要放在 line.js、gongde.js 和頁內程式前面；頁面直接用 API_URL，line.js 的 Line.API_URL 也是這個。
// 2026-12-11 第 1 階段：改打 Cloudflare Worker（worker/），Worker 再原封不動轉給 Apps Script。
// 要退回就把下面這行換回 Apps Script 的網址（在 worker/wrangler.toml 的 GAS_URL），再把所有頁面的 api.js?v= 換新。
var API_URL = "https://dongbuli-api.tingyu-wu-global.workers.dev/";

// 後端搬家中（2026-12-14）：line.js 收到 moving 會把原因放在 window.BACKEND_DOWN，頁面寫「連不到」的地方改寫那一句
function offline(text) { return window.BACKEND_DOWN || text; }
// 打工紀錄在手機留幾筆：最近 50 筆，加上還沒送到後端的（最多 400，後端停幾個小時也不會掉）。list 是新的在前面
function keepRecent(list, synced) { return list.filter(function (r, i) { return i < 50 || !synced || r.at > synced; }).slice(0, 400); }

// 搶先入口（2026-12-15 搬家那天用）：網址加 ?backend=early，開服前就能用新後端。**是真的錢包、真的資料**，跟下面的測試模式不一樣；關掉分頁就沒了
(function () {
    var on = false;
    try { if (/[?&]backend=early(?:&|$)/.test(location.search)) sessionStorage.setItem('dongbuli-early', '1'); on = sessionStorage.getItem('dongbuli-early') === '1'; } catch (e) { }
    if (!on) return;
    API_URL += 'early';
    document.addEventListener('DOMContentLoaded', function () {
        var tag = document.createElement('div'); tag.textContent = '搶先・真的';
        tag.setAttribute('style', 'position:fixed;left:0;top:38%;z-index:9998;padding:8px 2px;pointer-events:none;writing-mode:vertical-rl;letter-spacing:.15em;border:1px solid rgb(var(--wabi-accent));border-left:0;border-radius:0 4px 4px 0;background:rgb(var(--wabi-bg));color:rgb(var(--wabi-accent));font:11px/1.3 "Noto Sans TC",sans-serif');
        document.body.appendChild(tag);
    });
})();

// 測試模式（2026-12-13，後端搬家第 2 階段）：網址加 ?backend=d1 就改用新後端（Worker＋D1 的測試資料庫），這個分頁裡換頁也一直是，直到按「離開」或關掉分頁。
// **跟真的錢包完全分開**：localStorage 的每個名字前面都加 d1test:，所以通行證、錢包、各遊戲存檔都是另一份，
// 測試時賺的錢不會送錯地方、平常的存檔也不會被蓋掉。沒辦法分開（瀏覽器不給用 localStorage）就不進測試模式。
// 還沒搬到新後端的功能會回「新後端還沒搬這個」，不會轉給現在的後端。
(function () {
    var KEY = 'dongbuli-backend', m = /[?&]backend=(d1|gas)(?:&|$)/.exec(location.search), on = false;
    try {
        if (sessionStorage.getItem('dongbuli-early') === '1') sessionStorage.removeItem(KEY);   // 搶先入口優先
        else if (m) sessionStorage.setItem(KEY, m[1]);
        on = sessionStorage.getItem(KEY) === 'd1';
    } catch (e) { }
    if (!on) return;
    try {
        var box = window.localStorage, S = Storage.prototype, P = 'd1test:';
        var get = S.getItem, set = S.setItem, del = S.removeItem, name = function (o, k) { return o === box ? P + k : k; };
        S.getItem = function (k) { return get.call(this, name(this, k)); };
        S.setItem = function (k, v) { return set.call(this, name(this, k), v); };
        S.removeItem = function (k) { return del.call(this, name(this, k)); };
        var clear = S.clear;
        S.clear = function () {
            if (this !== box) return clear.call(this);
            Object.keys(box).forEach(function (k) { if (k.indexOf(P) === 0) del.call(box, k); });
        };
        // 真的分開了才算數
        box.setItem('check', '1');
        if (get.call(box, P + 'check') !== '1') throw new Error('localStorage 沒有分開');
        box.removeItem('check');
    } catch (e) { console.warn('進不了測試模式', e); return; }
    API_URL += 'd1';
    window.BACKEND_TEST = true;
    document.addEventListener('DOMContentLoaded', function () {
        // 平常只是貼在左邊的小標籤，點了才攤開「離開」。**不要放下面**：買賣面板、下注單的按鈕都在最下面，會被蓋住按不到（2026-12-14 踩過）
        var bar = document.createElement('div');
        bar.setAttribute('style', 'position:fixed;left:0;top:38%;z-index:9998;display:flex;align-items:center;white-space:nowrap;'
            + 'border:1px solid rgb(var(--wabi-shu));border-left:0;border-radius:0 4px 4px 0;background:rgb(var(--wabi-bg));color:rgb(var(--wabi-shu));font:11px/1.3 "Noto Sans TC",sans-serif;box-shadow:0 2px 10px rgb(0 0 0 / .15)');
        bar.innerHTML = '<button type="button" aria-expanded="false" aria-label="測試後端" style="width:18px;padding:10px 0;border:0;background:none;color:inherit;font:inherit;writing-mode:vertical-rl;letter-spacing:.15em;display:flex;align-items:center;justify-content:center">測試後端</button>'
            + '<span style="display:none;align-items:center;gap:10px;padding:8px 10px 8px 6px;font-size:12px;letter-spacing:.08em"><span>這裡的錢不是真的</span><button type="button" style="padding:8px 12px;border:0;border-radius:3px;background:rgb(var(--wabi-shu));color:rgb(var(--wabi-bg));font:inherit">離開</button></span>';
        var tab = bar.firstChild, more = bar.lastChild;
        var show = function (on) { more.style.display = on ? 'flex' : 'none'; tab.setAttribute('aria-expanded', on ? 'true' : 'false'); };
        tab.onclick = function () { show(more.style.display === 'none'); };
        document.addEventListener('click', function (e) { if (!bar.contains(e.target)) show(false); }, true);
        more.querySelector('button').onclick = function () {
            try { sessionStorage.removeItem(KEY); } catch (e) { }
            var u = new URL(location.href); u.searchParams.delete('backend'); location.replace(u.toString());
        };
        document.body.appendChild(bar);
    });
})();
