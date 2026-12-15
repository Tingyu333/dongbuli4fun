// 全站維護蓋板（2026-12-14，後端搬家用，使用者要「維護的時候誰都不能玩」）。
// 時間到整頁蓋住，正在玩的也會被蓋；時間到自己重新整理。每一頁在 <head> 的 theme.js 後面載入，**後台三頁不載**（主人要進去搬家）。
// 時間寫在下面，也會問 Worker（?action=maint）：臨時延後或提早開，改 worker/wrangler.toml 的 MAINT_TO 就好，以 Worker 說的為準。
// 不蓋的：搶先入口（?backend=early，開服前主人先試，見 docs/plans/backend-d1/switch.md）。
// 下次要維護：改 FROM、TO 和 wrangler.toml 兩邊，再把每一頁的 maint.js?v= 換新。
(function () {
    var FROM = Date.parse('2026-12-15T06:00:00+08:00'), TO = Date.parse('2026-12-15T12:00:00+08:00'), DAY = 864e5;
    var URL_ = 'https://dongbuli-api.tingyu-wu-global.workers.dev/?action=maint';
    if (Math.abs(Date.now() - FROM) > DAY * 2) return;   // 前後兩天以外什麼都不做
    try { if (/[?&]backend=early(?:&|$)/.test(location.search) || sessionStorage.getItem('dongbuli-early') === '1') return; } catch (e) { }

    var from = FROM, to = TO, off = 0, forced = false, el = null, left = null, asked = 0, KEY = 'dongbuli-maint';
    // 上次問到的答案（30 分鐘內）比寫死的準：提早開服時，重新整理後才不會又照寫死的時間蓋回去、一直重新整理（2026-12-15 踩到）
    try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && Date.now() - saved.at < 18e5) { from = saved.from; to = saved.to; forced = saved.forced; } } catch (e) { }
    var now = function () { return Date.now() + off; };
    var closed = function () { return forced || (now() >= from && now() < to); };
    var hm = function (t) { return new Date(t + 288e5).toISOString().slice(11, 16); };   // 台灣時間

    // 問 Worker 現在是不是維護、幾點開（手機時鐘不準也沒關係）；問不到就照上面寫死的時間
    function ask() {
        asked = Date.now();
        fetch(URL_, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
            if (!r || r.result !== 'success' || typeof r.now !== 'number') return;
            off = r.now - Date.now(); from = r.from || 0; to = r.to || 0; forced = !!r.forced;
            try { localStorage.setItem(KEY, JSON.stringify({ from: from, to: to, forced: forced, at: Date.now() })); } catch (e) { }
            tick();
        }).catch(function () { });
    }
    function cover() {
        el = document.createElement('div');
        el.id = 'maint'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', '網站維護中');
        el.innerHTML = '<style>#maint{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:32px 28px;text-align:center;'
            + 'background:rgb(var(--wabi-bg,252 250 248));color:rgb(var(--wabi-text,74 74 74));font-family:"Noto Serif TC",serif;-webkit-user-select:none;user-select:none;touch-action:none}'
            + '#maint .mt-seal{width:64px;height:64px;display:flex;align-items:center;justify-content:center;border:2.5px solid rgb(var(--wabi-shu,179 58 47));border-radius:6px;color:rgb(var(--wabi-shu,179 58 47));font-size:34px;font-weight:700;line-height:1;transform:rotate(-7deg)}'
            + '#maint h1{margin:0;font-size:26px;font-weight:400;letter-spacing:.3em;text-indent:.3em;color:rgb(var(--wabi-dark,44 44 44))}'
            + '#maint p{margin:0;font-size:14px;line-height:2;letter-spacing:.1em}'
            + '#maint .mt-open{font-size:34px;letter-spacing:.08em;color:rgb(var(--wabi-dark,44 44 44))}'
            + '#maint .mt-left{font-family:"Noto Sans TC",sans-serif;font-size:13px;color:rgb(var(--wabi-accent,142 128 112))}</style>'
            + '<div class="mt-seal">搬</div><h1>搬家・中</h1><p>二十七樓正在搬家，<br>電梯先不停這一層。</p><div class="mt-open"></div><p class="mt-left"></p><p>錢、紀錄、訂房都在，<br>一樣也不會少。</p>';
        left = el.querySelector('.mt-left');
        document.documentElement.appendChild(el);   // 放在 body 外面，body 才能整個鎖住
        document.documentElement.style.overflow = 'hidden';
        el.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
        ['keydown', 'keyup', 'keypress'].forEach(function (k) { window.addEventListener(k, function (e) { if (el) { e.stopImmediatePropagation(); if (k === 'keydown' && !e.metaKey && !e.ctrlKey) e.preventDefault(); } }, true); });
        lock();
    }
    function lock() { if (document.body) { document.body.inert = true; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } }
    var opening = false;
    function tick() {
        if (closed()) {
            if (!el) cover();
            lock();
            el.querySelector('.mt-open').textContent = forced ? '弄好就開' : hm(to) + ' 開';
            var m = Math.ceil((to - now()) / 6e4), h = Math.floor(m / 60);
            left.textContent = forced ? '這一頁會自己重新整理' : '還有 ' + (h ? h + ' 小時 ' : '') + (m % 60 ? m % 60 + ' 分' : h ? '' : '1 分');
            if (Date.now() - asked > 6e4) ask();   // 蓋著的時候每分鐘問一次有沒有延後
        } else if (el && !opening) {
            opening = true; el.querySelector('.mt-open').textContent = '開了'; left.textContent = '電梯上來了，等一下';
            setTimeout(function () { location.reload(); }, 1000 + Math.random() * 8000);   // 錯開一點，不要全部同一秒進來
        }
    }
    tick(); ask();
    document.addEventListener('DOMContentLoaded', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); ask(); } });   // 手機放口袋再拿出來
    setInterval(tick, 1000);
})();
