// LINE 登入（LIFF）：網站各頁共用。
// 網頁跟 LINE 拿 ID token → 送到後端 → 後端自己去問 LINE 是不是真的、是誰 → 發一張網站的通行證（session）。
// 網頁從頭到尾不知道 LINE 的使用者代號，也不跟 LINE 要 Email。
// 用法：Line.loggedIn、Line.profile（{ name, picture, sub }）、Line.login()、Line.logout()、Line.on(fn)、Line.call(body)
// Line.on 的事件：login、logout、profile（換了 LINE 大頭貼或名字，2026-12-16）
(function () {
    const LIFF_ID = '2012419790-otENqBBj';
    const API_URL = window.API_URL;   // 在 assets/api.js（每頁要先載 api.js 才載這支）
    const SDK = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
    const K = { session: 'dongbuli-session', profile: 'dongbuli-profile', off: 'dongbuli-line-off' };
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
    const listeners = [];

    // LINE 大頭貼載不到（本人換了照片、舊網址失效，2026-12-16）：換成一張寫名字第一個字的小方塊，不要留一個破圖或空白。
    // 名字從 data-initial 拿（排行榜有寫），沒有就寫「旅」。只管 LINE 的照片網址，其他圖片不動。
    document.addEventListener('error', e => {
        const img = e.target;
        if (!img || img.tagName !== 'IMG' || img.dataset.lineFallback || !/^https:\/\/[^/]*(line-scdn\.net|line\.me)\//.test(img.currentSrc || img.src || '')) return;
        img.dataset.lineFallback = '1';
        const ch = String(img.dataset.initial || '旅').slice(0, 1).replace(/[<>&"']/g, '');
        setTimeout(() => { if (img.isConnected) img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#ece7e1"/><text x="32" y="42" font-size="28" text-anchor="middle" fill="#8e8070" font-family="serif">${ch}</text></svg>`); }, 0);   // 等頁面自己的處理先跑（排行榜會換成字），還在畫面上才換
    }, true);
    let available = false;

    function emit(type, data) {
        listeners.forEach(fn => { try { fn(type, data); } catch (e) { console.error(e); } });
    }

    function loadSdk() {
        return new Promise((resolve, reject) => {
            if (window.liff) return resolve();
            const s = document.createElement('script');
            s.src = SDK;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }


    // 驗證中的畫面：後端要去問 LINE、開帳號，Apps Script 剛睡醒時要好幾秒，讓人知道還在跑
    const STEPS = [[0, '跟 LINE 確認你是你'], [1800, 'LINE 說是本人沒錯'], [3600, '幫你把錢包搬上去'], [6500, '後端剛睡醒，再等一下'], [12000, '還在等，Google 今天有點慢']];
    let busyEl = null, busyTimers = [], busyMax = null;
    function busyStyle() {
        if (document.getElementById('line-busy-css')) return;
        const st = document.createElement('style');
        st.id = 'line-busy-css';
        st.textContent = `
#line-busy{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;
  background:rgb(var(--wabi-bg,252 250 248)/.94);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .3s;
  font-family:'Noto Sans TC',sans-serif;color:rgb(var(--wabi-text,74 74 74));-webkit-user-select:none;user-select:none;touch-action:none}
#line-busy.on{opacity:1}
#line-busy .lb-seal{position:relative;width:96px;height:96px}
#line-busy .lb-ring{position:absolute;inset:0;border-radius:50%;border:1.5px dashed rgb(var(--wabi-accent,142 128 112)/.7);animation:lb-spin 7s linear infinite}
#line-busy .lb-stamp{position:absolute;inset:22px;display:flex;align-items:center;justify-content:center;border:2.5px solid rgb(var(--wabi-shu,179 58 47));border-radius:6px;
  color:rgb(var(--wabi-shu,179 58 47));font-family:'Noto Serif TC',serif;font-weight:700;font-size:30px;line-height:1;transform:rotate(-8deg);animation:lb-press 1.9s cubic-bezier(.3,1.4,.5,1) infinite}
#line-busy.done .lb-stamp{animation:lb-land .45s cubic-bezier(.3,1.6,.5,1) both}
#line-busy.done .lb-ring{animation:none;border-style:solid;border-color:rgb(var(--wabi-shu,179 58 47)/.35)}
#line-busy .lb-text{font-size:13px;letter-spacing:.2em;min-height:1.5em;text-align:center;padding:0 24px}
#line-busy .lb-dots i{display:inline-block;width:4px;height:4px;margin:0 3px;border-radius:50%;background:rgb(var(--wabi-accent,142 128 112));animation:lb-dot 1.2s ease-in-out infinite}
#line-busy .lb-dots i:nth-child(2){animation-delay:.15s}#line-busy .lb-dots i:nth-child(3){animation-delay:.3s}
#line-busy .lb-dots{margin-top:-14px}#line-busy.done .lb-dots{visibility:hidden}
@keyframes lb-spin{to{transform:rotate(360deg)}}
@keyframes lb-press{0%{transform:rotate(-8deg) scale(1.7);opacity:0}22%{transform:rotate(-8deg) scale(.92);opacity:1}30%{transform:rotate(-8deg) scale(1)}78%{opacity:1}100%{transform:rotate(-8deg) scale(1);opacity:0}}
@keyframes lb-land{0%{transform:rotate(-8deg) scale(1.7);opacity:0}100%{transform:rotate(-8deg) scale(1);opacity:1}}
@keyframes lb-dot{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){#line-busy .lb-ring,#line-busy .lb-stamp,#line-busy .lb-dots i{animation:none!important}}`;
        document.head.appendChild(st);
    }
    function busyText(t) { if (busyEl) busyEl.querySelector('.lb-text').textContent = t; }
    function showBusy(steps) {
        if (!document.body) { document.addEventListener('DOMContentLoaded', () => showBusy(steps), { once: true }); return; }
        busyStyle();
        busyTimers.forEach(clearTimeout); busyTimers = [];
        if (!busyEl) {
            busyEl = document.createElement('div');
            busyEl.id = 'line-busy';
            busyEl.setAttribute('role', 'status');
            busyEl.setAttribute('aria-live', 'polite');
            busyEl.innerHTML = '<div class="lb-seal"><div class="lb-ring"></div><div class="lb-stamp">絆</div></div><div class="lb-text"></div><div class="lb-dots"><i></i><i></i><i></i></div>';
            busyEl.addEventListener('contextmenu', e => e.preventDefault());
            document.body.appendChild(busyEl);
            requestAnimationFrame(() => busyEl && busyEl.classList.add('on'));
        }
        busyEl.classList.remove('done');
        (typeof steps === 'string' ? [[0, steps]] : steps).forEach(([ms, t]) => busyTimers.push(setTimeout(() => busyText(t), ms)));
        clearTimeout(busyMax);
        busyMax = setTimeout(() => hideBusy(), 25000);  // 怎樣都不要卡住畫面
    }
    function hideBusy(welcome) {
        busyTimers.forEach(clearTimeout); busyTimers = [];
        clearTimeout(busyMax);
        if (!busyEl) return;
        const el = busyEl;
        const out = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 320); if (busyEl === el) busyEl = null; };
        if (welcome) { el.classList.add('done'); busyText(welcome); setTimeout(out, 1000); }
        else out();
    }
    // 剛從 LINE 登入頁（或 LINE 的轉頁）回來：SDK 還沒載完就先蓋上去
    // 從 LINE 登入頁按上一頁回來（bfcache）：把「前往 LINE」拿掉
    window.addEventListener('pageshow', e => { if (e.persisted && !exchanging) hideBusy(); });
    const q = location.search;
    if (/[?&](liffClientId|liff\.state)=/.test(q) || (/[?&]code=/.test(q) && /[?&]state=/.test(q))) showBusy(STEPS);

    let movingTold = false;
    async function post(body, keepalive) {
        const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(body), keepalive: !!keepalive });
        const r = await res.json();
        // 後端搬家中（2026-12-14）：當作沒連上，錢、存檔、小島排著的動作都留在手機、等一下自己再送；紙條一頁只跳一次
        if (r && r.moving) {
            window.BACKEND_DOWN = r.error || '後端搬家中，等一下再試';
            if (!movingTold && window.showToast) showToast(r.note || '後端搬家中・先記在手機，等等補上');
            movingTold = true;
            throw new Error(window.BACKEND_DOWN);
        }
        window.BACKEND_DOWN = '';
        return r;
    }

    // 拿 LINE 的 ID token 換網站的通行證
    let exchanging = null;
    function exchange() {
        if (exchanging) return exchanging;
        exchanging = (async () => {
            const idToken = liff.getIDToken();
            if (!idToken) { hideBusy(); return false; }
            showBusy(STEPS);
            const extra = Line.beforeLogin ? Line.beforeLogin() : {};
            const r = await post({ type: 'lineLogin', idToken, ...extra });
            if (r.result !== 'success') {
                hideBusy();
                if (window.showToast) showToast(r.error === '不認得的請求' ? 'LINE 登入還沒開放，跟主人說一聲' : (r.error || 'LINE 登入失敗'));
                return false;
            }
            set(K.session, r.session);
            set(K.profile, JSON.stringify({ name: r.player.name, picture: r.player.picture, sub: tokenSub() }));
            emit('login', r);
            hideBusy(r.player.name ? `歡迎，${r.player.name}` : '登入好了');
            return true;
        })().catch(e => { console.warn(e); hideBusy(); if (window.showToast) showToast('LINE 登入失敗，等一下再試'); return false; })
            .finally(() => { exchanging = null; });
        return exchanging;
    }

    function tokenSub() { try { const t = liff.getDecodedIDToken(); return (t && t.sub) || ''; } catch (e) { return ''; } }

    // 換了 LINE 大頭貼、名字（2026-12-16，有人換大頭貼以後網站上的照片不見了）：網站存的是登入那時候的照片網址，
    // LINE 換照片以後舊網址就失效。從 LINE 打開、已經登入的人：ID token 裡的照片或名字跟存的不一樣，就默默再登入一次拿新的
    // （不蓋讀取畫面、不動錢包；後端 lineLogin 會把 Players 的名字、照片改掉）。只在確定是同一個 LINE 帳號時才換：
    // 存過 sub 就比 sub；以前登入的沒存 sub，就只有名字一樣（只換照片）才換。一個分頁同一組照片名字只試一次，失敗不重試。
    async function refreshProfile() {
        try {
            const t = liff.getDecodedIDToken(), idToken = liff.getIDToken();
            if (!t || !idToken || !(t.exp * 1000 > Date.now() + 60000)) return;
            const p = Line.profile || {}, pic = t.picture || '', name = t.name || '';
            if (pic === (p.picture || '') && name === (p.name || '')) {
                if (!p.sub && t.sub) set(K.profile, JSON.stringify({ ...p, sub: t.sub }));   // 舊的補記 sub
                return;
            }
            if (p.sub ? p.sub !== t.sub : name !== (p.name || '')) return;
            const tried = 'dongbuli-pf-try', mark = t.sub + '|' + pic + '|' + name;
            try { if (sessionStorage.getItem(tried) === mark) return; sessionStorage.setItem(tried, mark); } catch (e) { }
            const session = get(K.session);
            const r = await post({ type: 'lineLogin', idToken });
            if (r.result !== 'success' || get(K.session) !== session) return;   // 這段時間登出或換人了，不要蓋
            set(K.session, r.session);
            set(K.profile, JSON.stringify({ ...p, name: r.player.name, picture: r.player.picture, sub: t.sub }));
            emit('profile', r);
        } catch (e) { console.warn('更新 LINE 頭貼失敗', e); }
    }

    function forget() {
        set(K.session, null);
        set(K.profile, null);
    }

    const Line = {
        LIFF_ID,
        API_URL,
        get loggedIn() { return !!get(K.session); },
        get profile() { try { return JSON.parse(get(K.profile)) || null; } catch (e) { return null; } },
        get available() { return available; },
        ready: null,
        beforeLogin: null,  // 送登入時要多帶的東西（錢包用：第一次登入用這支手機的錢開帳號）
        on(fn) { listeners.push(fn); },

        // 從 LINE 打開這一頁的網址（在 LINE 裡點了會自動登入）
        liffUrl: path => `https://liff.line.me/${LIFF_ID}/${String(path || '').replace(/^\//, '')}`,

        async login() {
            set(K.off, null);
            await Line.ready;
            if (!available) {
                if (window.showToast) showToast('LINE 登入現在用不了，等一下再試');
                return false;
            }
            if (liff.isLoggedIn()) return exchange();
            showBusy('前往 LINE');
            liff.login({ redirectUri: location.href });  // 去 LINE 登入，回來時 ready 會接著換通行證
            return false;
        },

        async logout() {
            const session = get(K.session);
            forget();
            set(K.off, '1');  // 在 LINE 裡打開也不要自動再登入
            if (session) post({ type: 'lineLogout', session }).catch(() => { });
            try { if (available && liff.isLoggedIn() && !liff.isInClient()) liff.logout(); } catch (e) { }
            emit('logout', {});
        },

        // 帶通行證呼叫後端；通行證失效就當作登出
        async call(body, keepalive) {
            const session = get(K.session);
            if (!session) return { result: 'unauthorized' };
            const r = await post({ ...body, session }, keepalive);
            if (r.result === 'unauthorized' && get(K.session) === session) {
                forget();
                emit('logout', { expired: true });
            }
            return r;
        },
    };

    Line.ready = (async () => {
        try {
            await loadSdk();
            await liff.init({ liffId: LIFF_ID });
            available = true;
            // 從 LINE 點進來，或剛從 LINE 登入頁跳回來：自動登入（自己按過登出的不會）
            if (liff.isLoggedIn() && !get(K.session) && !get(K.off)) await exchange();
            else if (!exchanging) hideBusy();
            if (liff.isLoggedIn() && get(K.session) && !get(K.off)) refreshProfile();   // 不等它，頁面照常開
        } catch (e) {
            console.warn('LIFF 用不了', e);
            hideBusy();
        }
    })();

    window.Line = Line;
})();
