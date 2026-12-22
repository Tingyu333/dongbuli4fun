// 樣品屋（小島的分享佈置，2026-12-22；企劃 docs/plans/xiaodao-share/plan.md）：逛、看帳單、套用、分享、我的作品
// 只管畫面。帳單和套用算在 xiaodao-rules.js 的 showPlan；資料從 api 來（現在只有試玩的 demoApi，接後端時換成一樣形狀的）。
// XiaodaoShare(ctx).open('list' | 'make', 房間)；ctx 見 xiaodao.html 的 shareUI
(() => {
    const CSS = `
    .shr { position: fixed; inset: 0; z-index: 34; display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; background: rgb(var(--wabi-bg)); color: rgb(var(--wabi-text)); font-family: 'Noto Sans TC', sans-serif; font-size: 13px; line-height: 1.7; }
    .shr[hidden] { display: none; }
    .shr button { font-family: inherit; color: inherit; touch-action: manipulation; cursor: pointer; background: transparent; border: 0; padding: 0; }
    .shr .s-st { flex: none; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: calc(6px + env(safe-area-inset-top)) 14px 6px; border-bottom: 1px solid rgb(var(--wabi-sub)); }
    .shr .s-st b { font-family: 'Noto Serif TC', serif; font-weight: 500; font-size: 16px; letter-spacing: .2em; margin-right: -.2em; }
    .shr .s-st button { min-height: 44px; font-size: 12.5px; letter-spacing: .05em; } .shr .s-st button:first-child { text-align: left; } .shr .s-st .s-r { text-align: right; }
    .shr .s-sb { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; -webkit-overflow-scrolling: touch; padding-bottom: 20px; }
    .shr .s-sf { flex: none; padding: 10px 14px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid rgb(var(--wabi-sub)); }
    .shr .s-go { display: block; width: 100%; min-height: 48px; background: rgb(var(--wabi-dark)); color: rgb(var(--wabi-bg)); font-size: 14px; letter-spacing: .12em; border-radius: 3px; } .shr .s-go:disabled { opacity: .45; }
    .shr .s-mut { color: rgb(var(--wabi-accent)); font-size: 12px; } .shr p { margin: 0; }
    .shr .s-tabs { display: flex; gap: 6px; padding: 12px 14px 2px; overflow-x: auto; scrollbar-width: none; touch-action: pan-x; } .shr .s-tabs::-webkit-scrollbar { display: none; }
    .shr .s-tabs button { flex: none; min-height: 36px; padding: 0 13px; border: 1px solid rgb(var(--wabi-sub)); font-size: 12.5px; border-radius: 3px; } .shr .s-tabs button.on { background: rgb(var(--wabi-dark)); color: rgb(var(--wabi-bg)); border-color: rgb(var(--wabi-dark)); }
    .shr .s-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 4px 14px; } .shr .s-row button { min-height: 40px; font-size: 12px; text-decoration: underline; text-underline-offset: 4px; }
    .shr .s-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; padding: 0 14px; }
    .shr .s-card { display: block; text-align: left; border: 1px solid rgb(var(--wabi-sub)); padding: 8px; border-radius: 3px; }
    .shr .s-im { display: flex; align-items: center; justify-content: center; background: #e5ddd0; aspect-ratio: 10 / 7; overflow: hidden; } .shr .s-im img { width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated; display: block; }
    .shr .s-card b { display: block; margin-top: 7px; font-family: 'Noto Serif TC', serif; font-weight: 600; font-size: 14.5px; line-height: 1.5; } .shr .s-card span { display: block; font-size: 11.5px; line-height: 1.6; color: rgb(var(--wabi-accent)); } .shr .s-card em { font-style: normal; color: rgb(var(--wabi-text)); font-weight: 500; }
    .shr .s-big { position: relative; background: #e5ddd0; } .shr .s-big .s-im { aspect-ratio: 10 / 7; max-height: 42vh; margin: 0 auto; }
    .shr .s-seg { display: flex; border: 1px solid rgb(var(--wabi-dark)); border-radius: 3px; overflow: hidden; } .shr .s-seg button { flex: 1; min-height: 42px; font-size: 12.5px; } .shr .s-seg button.on { background: rgb(var(--wabi-dark)); color: rgb(var(--wabi-bg)); }
    .shr .s-big .s-seg { position: absolute; right: 8px; bottom: 8px; background: rgb(var(--wabi-bg)); } .shr .s-big .s-seg button { min-height: 34px; padding: 0 12px; font-size: 11.5px; }
    .shr .s-sec { padding: 12px 14px 0; } .shr h3 { margin: 0; font-family: 'Noto Serif TC', serif; font-weight: 600; font-size: 18px; }
    .shr .s-bill { margin-top: 10px; } .shr .s-bill > * { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 12px; min-height: 38px; border-bottom: 1px dotted rgb(var(--wabi-sub)); text-align: left; font-size: 13px; } .shr .s-bill span:last-child { flex: none; }
    .shr .s-bill .s-sum { border-bottom: 0; font-weight: 700; font-size: 16px; min-height: 48px; } .shr .s-bill .s-more { display: block; padding: 6px 0 8px 10px; font-size: 12px; color: rgb(var(--wabi-accent)); } .shr .s-bill .s-more i { display: flex; justify-content: space-between; font-style: normal; line-height: 1.9; }
    .shr input { width: 100%; border: 0; border-bottom: 1px solid rgb(var(--wabi-accent)); border-radius: 0; background: transparent; color: inherit; font-family: 'Noto Serif TC', serif; font-size: 17px; padding: 8px 0; outline: 0; }
    .shr .s-three { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin: 8px 0; } .shr .s-three button { min-height: 58px; border: 1px solid rgb(var(--wabi-sub)); border-radius: 3px; font-size: 12.5px; line-height: 1.6; } .shr .s-three button.on { border: 2px solid rgb(var(--wabi-shu)); } .shr .s-three b { display: block; font-size: 13.5px; }
    .shr .s-due { text-align: center; padding: 22px 14px 6px; } .shr .s-due .s-seal { display: inline-block; border: 1.5px solid rgb(var(--wabi-shu)); color: rgb(var(--wabi-shu)); font-family: 'Noto Serif TC', serif; font-weight: 600; font-size: 12px; padding: 3px 7px; transform: rotate(-4deg); } .shr .s-due strong { display: block; margin: 8px 0 2px; font-family: 'Noto Serif TC', serif; font-weight: 600; font-size: 28px; } .shr .s-due .s-go { margin-top: 12px; }
    .shr .s-li { display: flex; gap: 10px; align-items: center; padding: 10px 0; border-bottom: 1px solid rgb(var(--wabi-sub)); } .shr .s-li .s-im { flex: none; width: 88px; } .shr .s-li > div:nth-child(2) { flex: 1; min-width: 0; } .shr .s-li b { font-family: 'Noto Serif TC', serif; font-size: 14.5px; }
    .shr .s-li .s-bt { flex: none; display: flex; gap: 6px; } .shr .s-li .s-bt button { min-height: 38px; padding: 0 11px; border: 1px solid rgb(var(--wabi-sub)); border-radius: 3px; font-size: 12px; } .shr .s-li .s-bt button.arm { border-color: rgb(var(--wabi-shu)); color: rgb(var(--wabi-shu)); }
    .shr h4 { margin: 22px 0 0; font-family: 'Noto Serif TC', serif; font-weight: 600; font-size: 14px; letter-spacing: .12em; }
    .shr .s-none { padding: 48px 24px; text-align: center; color: rgb(var(--wabi-accent)); font-family: 'Noto Serif TC', serif; font-size: 14px; line-height: 2; }
    .shr .s-lend { display: block; width: calc(100% - 28px); margin: 12px 14px 0; min-height: 44px; border: 1px dashed rgb(var(--wabi-shu)); color: rgb(var(--wabi-shu)); font-size: 12.5px; border-radius: 3px; }`;

    window.XiaodaoShare = ctx => {
        const { X, RI, esc, fmt, toast, api } = ctx;
        const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        const el = document.createElement('div'); el.className = 'shr'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '樣品屋'); document.body.appendChild(el);
        const $ = q => el.querySelector(q), $$ = q => el.querySelectorAll(q);
        let view = null, tab = 'all', sort = 'new', shown = 12, scrollAt = 0, busy = false, seq = 0;

        // ----- 預覽圖：手機現場畫，捲到才畫、一張一張來、畫過的留著 -----
        const pics = new Map(), jobs = []; let ticking = false;
        const roomName = D => { const r = X.roomOf(X.showIsle(D), D.room); return r ? r.name.replace(/裡$/, '') : '房間'; };
        function draw(isle, rid) {
            try { const fi = X.floorsOf(isle).findIndex(f => f.rooms.some(r => r.id === rid)), cv = document.createElement('canvas'); RI.render(isle, fi, rid, { canvas: cv, z: 2, night: false }); return cv.toDataURL(); } catch (e) { return ''; }
        }
        const put = (box, u) => { box.innerHTML = u ? `<img src="${u}" alt="">` : ''; };
        function tick() { const j = jobs.shift(); if (!j) { ticking = false; return; } if (j.box.isConnected) { if (!pics.has(j.key)) pics.set(j.key, draw(j.isle(), j.rid)); put(j.box, pics.get(j.key)); } setTimeout(tick, 8); }
        const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); jobs.push(e.target._job); if (!ticking) { ticking = true; setTimeout(tick, 0); } } }), { rootMargin: '200px' }) : null;
        function pic(box, key, rid, isle) { if (pics.has(key)) { put(box, pics.get(key)); return; } box._job = { box, key, rid, isle }; if (io) io.observe(box); else { jobs.push(box._job); if (!ticking) { ticking = true; setTimeout(tick, 0); } } }
        const workPic = (box, w) => pic(box, 'w:' + w.id, w.D.room, () => X.showIsle(w.D));

        const feeText = n => n ? fmt(n) : '免費';
        const head = (back, title, right) => `<div class="s-st"><button type="button" data-back>← ${back}</button><b>${title}</b>${right || '<span></span>'}</div>`;
        const moneyTag = () => `<span class="s-r s-mut">${fmt(ctx.money())}</span>`;
        const myRooms = () => X.floorsOf(ctx.S()).flatMap(f => f.rooms.map(r => ({ id: r.id, name: r.name })));
        const when = t => { const d = new Date(t), n = new Date(), p = v => String(v).padStart(2, '0'); return d.toDateString() === n.toDateString() ? `今天 ${p(d.getHours())}:${p(d.getMinutes())}` : `${d.getMonth() + 1}/${d.getDate()}`; };
        const close = () => { el.hidden = true; el.innerHTML = ''; jobs.length = 0; view = null; };
        async function run(f) { if (busy) return null; busy = true; try { return await f(); } catch (e) { toast('連不到樣品屋，等一下再試'); return null; } finally { busy = false; } }

        // ----- 逛 -----
        async function list(keep) {
            const my = ++seq; view = 'list'; const rooms = myRooms(); if (!['all', 'got'].includes(tab) && !rooms.some(r => r.id === tab)) tab = 'all';
            const all = await run(() => api.list({ rooms: rooms.map(r => r.id), tab, sort })); if (!all || my !== seq) return;
            el.innerHTML = head('回房間', '樣品屋', '<button type="button" class="s-r" data-mine>我的作品</button>')
                + `<div class="s-sb">${ctx.lend ? '<button type="button" class="s-lend" data-lend>試玩：先借我一棟大一點的家</button>' : ''}
                <div class="s-tabs">${[{ id: 'all', name: '全部' }].concat(rooms, [{ id: 'got', name: '買過的' }]).map(r => `<button type="button" class="${tab === r.id ? 'on' : ''}" data-tab="${r.id}">${r.name}</button>`).join('')}</div>
                <div class="s-row"><span class="s-mut">只列你家有的房間</span><button type="button" data-sort>${sort === 'new' ? '最新' : '最多人套用'}</button></div>
                ${all.length ? `<div class="s-grid">${all.slice(0, shown).map((w, i) => `<button type="button" class="s-card" data-w="${i}"><div class="s-im"></div><b>${esc(w.name)}</b><span>${esc(w.by)}的${roomName(w.D)}・${w.D.list.length} 件</span><span>${w.uses ? `${w.uses} 人套用過` : '還沒人套用'}・<em>${w.mine ? '你的作品' : w.bought ? '買過了' : w.fee ? '設計費 ' + fmt(w.fee) : '免費'}</em></span></button>`).join('')}</div>${all.length > shown ? '<div class="s-row" style="justify-content:center"><button type="button" data-more>再看更多</button></div>' : ''}`
                    : `<p class="s-none">${tab === 'got' ? '還沒買過別人的佈置。<br>自己亂擺也是一種風格。' : '這種房間還沒有人分享。<br>你可以當第一個。'}</p>`}</div>`;
            $('[data-back]').onclick = close; $('[data-mine]').onclick = () => { scrollAt = 0; mine(); };
            if ($('[data-lend]')) $('[data-lend]').onclick = () => { ctx.lend(); list(); };
            $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; shown = 12; list(); });
            $('[data-sort]').onclick = () => { sort = sort === 'new' ? 'hot' : 'new'; list(); };
            if ($('[data-more]')) $('[data-more]').onclick = () => { scrollAt = $('.s-sb').scrollTop; shown += 12; list(true); };
            $$('[data-w]').forEach(b => { const w = all[+b.dataset.w]; workPic(b.querySelector('.s-im'), w); b.onclick = () => { scrollAt = $('.s-sb').scrollTop; one(w); }; });
            const on = $('.s-tabs .on'); if (on) $('.s-tabs').scrollLeft = Math.max(0, on.offsetLeft - 60);
            if (keep) $('.s-sb').scrollTop = scrollAt;
        }

        // ----- 看一套、看帳單 -----
        const WHY = { fit: '擺不下', shop: '現在買不到', own: '你沒有' };
        const group = a => { const m = new Map(); a.forEach(e => { const k = e.k + ':' + e.c + ':' + (e.why || ''); if (!m.has(k)) m.set(k, { e, n: 0 }); m.get(k).n++; }); return [...m.values()]; };
        function one(w, o) {
            seq++; view = 'one'; const q = Object.assign({ buy: true, home: true, open: '' }, o), free = w.mine || w.bought || !w.fee, fee = free ? 0 : w.fee;
            const p = X.showPlan(ctx.S(), w.D, { buy: q.buy, fee }), rn = roomName(w.D), here = (X.roomOf(ctx.S(), w.D.room) || { name: '房間' }).name.replace(/裡$/, ''), poor = p.ok && p.total > ctx.money();
            const line = (l, r, k) => k ? `<button type="button" data-open="${k}"><span>${l} ${q.open === k ? '▴' : '▾'}</span><span>${r}</span></button>` : `<div><span>${l}</span><span>${r}</span></div>`;
            let bill = '';
            if (p.ok) {
                bill = line(`你已經有的 ${p.own} 件`, '$0');
                if (p.buys.length) { bill += line(`要買的 ${p.buys.length} 件`, fmt(p.furn), 'buy'); if (q.open === 'buy') bill += `<div class="s-more">${group(p.buys).map(g => `<i><span>${X.FURN[g.e.k].name}${g.n > 1 ? ' ×' + g.n : ''}</span><span>${fmt(X.FURN[g.e.k].price * g.n)}</span></i>`).join('')}</div>`; }
                if (p.decoBuy.length) bill += line(p.decoBuy.join('、') + '（地板壁紙）', fmt(p.deco)); if (p.noDeco.length) bill += line(`${p.noDeco.join('、')}${q.buy ? '現在買不到' : '你沒有'}，先不換`, '—'); if (!p.decoBuy.length && !p.noDeco.length) bill += line('地板、壁紙', '有了');
                if (p.skip.length) { bill += line(`跳過 ${p.skip.length} 件，不收錢`, '—', 'skip'); if (q.open === 'skip') bill += `<div class="s-more">${group(p.skip).map(g => `<i><span>${X.FURN[g.e.k].name}${g.n > 1 ? ' ×' + g.n : ''}</span><span>${WHY[g.e.why]}</span></i>`).join('')}</div>`; }
                bill += line(w.mine ? '設計費（自己的）' : w.bought ? '設計費（付過了）' : '設計費（只付一次）', fee ? fmt(fee) : '$0');
                bill += `<div class="s-sum"><span>總共</span><span>${fmt(p.total)}</span></div>`;
            }
            const top = $('.s-sb') && o ? $('.s-sb').scrollTop : 0;
            el.innerHTML = head('樣品屋', '看這一套', moneyTag()) + `<div class="s-sb"><div class="s-big"><div class="s-im"></div>${p.ok ? `<div class="s-seg"><button type="button" class="${q.home ? '' : 'on'}" data-home="0">作品原樣</button><button type="button" class="${q.home ? 'on' : ''}" data-home="1">擺進你家</button></div>` : ''}</div>
                <div class="s-sec"><h3>${esc(w.name)}</h3><p class="s-mut">${esc(w.by)}的${rn}・${w.D.list.length} 件${p.ok ? `・你家擺${p.put === p.n ? '得下全部' : `得出 ${p.put} 件`}` : ''}</p>
                <div class="s-seg" style="margin-top:10px"><button type="button" class="${q.buy ? 'on' : ''}" data-buy="1">缺的一起買</button><button type="button" class="${q.buy ? '' : 'on'}" data-buy="0">只用我有的</button></div>
                ${p.ok ? `<div class="s-bill">${bill}</div>` : `<p class="s-none">${p.err}。</p>`}</div></div>
                <div class="s-sf"><p class="s-mut" style="margin-bottom:8px">${poor ? `錢包不夠，還差 ${fmt(p.total - ctx.money())}${q.buy && p.furn ? '。可以改選「只用我有的」' : ''}` : `你現在的${here}會先收好，隨時換得回來。`}</p><button type="button" class="s-go" data-go ${!p.ok || poor ? 'disabled' : ''}>${!p.ok ? '套不了' : p.total ? `套用，付 ${fmt(p.total)}` : '套用，不用錢'}</button></div>`;
            $('.s-sb').scrollTop = top; $('[data-back]').onclick = () => list(true);
            if (p.ok && q.home) put($('.s-big .s-im'), draw(p.state, w.D.room)); else workPic($('.s-big .s-im'), w);
            $$('[data-home]').forEach(b => b.onclick = () => one(w, Object.assign(q, { home: b.dataset.home === '1' })));
            $$('[data-buy]').forEach(b => b.onclick = () => one(w, Object.assign(q, { buy: b.dataset.buy === '1', open: '' })));
            $$('[data-open]').forEach(b => b.onclick = () => one(w, Object.assign(q, { open: q.open === b.dataset.open ? '' : b.dataset.open })));
            $('[data-go]').onclick = async () => {
                const r = await run(() => api.apply(w.id, { buy: q.buy, expect: p.total })); if (!r) return;
                if (r.err) { toast(r.err); if (r.gone) list(true); else one(r.work || w, q); return; }
                close(); ctx.applied(r.plan, w);
            };
        }

        // ----- 放進樣品屋；edit：改名字、設計費（擺法不能改） -----
        function make(rid, edit) {
            seq++; view = 'make'; const m = edit ? { ok: true, D: edit.D } : X.showMake(ctx.S(), rid), D = m.D; let tier = edit ? edit.tier : 1;
            if (!m.ok) { toast(m.err); if (el.hidden || !el.innerHTML) close(); return false; }
            const rn = roomName(D), def = `${ctx.name()}的${rn}`;
            el.hidden = false;
            el.innerHTML = head(edit ? '我的作品' : '回房間', edit ? '改這一套' : '放進樣品屋') + `<div class="s-sb"><div class="s-big"><div class="s-im"></div></div><div class="s-sec"><p class="s-mut">這套叫什麼（最多 ${X.SHOW.NAME} 個字）</p><input type="text" maxlength="${X.SHOW.NAME}" value="${edit ? esc(edit.name) : ''}" placeholder="${esc(X.showName(def))}" aria-label="作品名字">
                <p class="s-mut" style="margin-top:18px">設計費（別人套用時付給你）</p><div class="s-three"></div><p data-cut></p><p class="s-mut" style="margin-top:12px">展示櫃裡的藏品、衣櫃裡的衣服、雇員不會放上去。<br>${edit ? '買過的人不受影響。' : '放上去以後擺法不能改，名字和設計費可以改。'}</p></div></div><div class="s-sf"><button type="button" class="s-go" data-go>${edit ? '改好了' : '放進樣品屋'}</button></div>`;
            const fees = () => { $('.s-three').innerHTML = ['免費', '一般', '貴一點'].map((n, i) => `<button type="button" class="${i === tier ? 'on' : ''}" data-tier="${i}">${n}<b>${fmt(X.showFee(D, i))}</b></button>`).join(''); const f = X.showFee(D, tier); $('[data-cut]').textContent = f ? `有人套用，你拿 ${fmt(X.showCut(f))}（茱莉鴨抽兩成看屋費）` : '有人套用，你拿到的是面子。'; $$('[data-tier]').forEach(b => b.onclick = () => { tier = +b.dataset.tier; fees(); }); };
            fees(); put($('.s-big .s-im'), draw(X.showIsle(D), D.room));
            $('[data-back]').onclick = () => edit ? mine() : close();
            $('[data-go]').onclick = async () => {
                const name = X.showName($('input').value) || X.showName(def), r = await run(() => edit ? api.edit(edit.id, { name, tier }) : api.publish(rid, { name, tier })); if (!r) return;
                if (r.err) { toast(r.err); return; } toast(edit ? '改好了' : `「${name}」放進樣品屋了`); mine();
            };
            return true;
        }

        // ----- 我的作品 -----
        async function mine() {
            const my = ++seq; view = 'mine'; const r = await run(() => api.mine()); if (!r || my !== seq) return;
            const wk = id => r.works.concat(r.off || []).find(w => w.id === id);
            el.innerHTML = head('樣品屋', '我的作品', moneyTag()) + `<div class="s-sb"><div class="s-due"><span class="s-seal">設計費</span><strong>${fmt(r.due)}</strong><p class="s-mut">${r.due ? '茱莉鴨已經先抽走兩成看屋費' : '還沒有可以領的'}</p><button type="button" class="s-go" data-get ${r.due ? '' : 'disabled'}>領進錢包</button></div>
                <div class="s-sec"><h4>架上 ${r.works.length} 套</h4>${r.works.length ? r.works.map((w, i) => `<div class="s-li"><div class="s-im" data-im="${i}"></div><div><b>${esc(w.name)}</b><p class="s-mut">${roomName(w.D)}・${feeText(w.fee)}<br>${w.uses ? `${w.uses} 人套用過` : '還沒人套用'}</p></div><div class="s-bt"><button type="button" data-edit="${i}">改</button><button type="button" data-off="${i}">下架</button></div></div>`).join('') : '<p class="s-mut" style="padding:10px 0">還沒放過。在房間的「佈置」按「分享這一間」。</p>'}
                ${r.sales.length ? `<h4>誰套用了</h4>${r.sales.slice(0, 30).map(x => `<div class="s-li"><div style="flex:1"><b>${esc(x.by)}</b> 套用了「${esc((wk(x.id) || {}).name || '收掉的作品')}」<p class="s-mut">${when(x.t)}・${x.cut ? '你拿 ' + fmt(x.cut) : '免費的，謝謝捧場'}</p></div></div>`).join('')}` : ''}${r.note ? `<p class="s-mut" style="padding-top:14px">${r.note}</p>` : ''}</div></div>`;
            $('[data-back]').onclick = () => list(true);
            $$('[data-im]').forEach(b => workPic(b, r.works[+b.dataset.im]));
            $('[data-get]').onclick = async () => { const g = await run(() => api.collect()); if (g && g.got) { ctx.earned(g.got); toast(`領了 ${fmt(g.got)}`); } mine(); };
            $$('[data-edit]').forEach(b => b.onclick = () => make(null, r.works[+b.dataset.edit]));
            $$('[data-off]').forEach(b => b.onclick = async () => { if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = '確定下架'; setTimeout(() => { if (b.isConnected) { b.classList.remove('arm'); b.textContent = '下架'; } }, 4000); return; } if (await run(() => api.off(r.works[+b.dataset.off].id))) { toast('收下來了・買過的人還是能用'); mine(); } });
        }

        return { open(v, rid) { if (v === 'make') return make(rid); el.hidden = false; el.innerHTML = ''; tab = rid && myRooms().some(r => r.id === rid) ? rid : 'all'; shown = 12; scrollAt = 0; list(); return true; }, close, get on() { return !el.hidden; } };
    };

    // ----- 試玩（?preview）：假作品＋存在這支手機，不碰後端 -----
    const KEY = 'dongbuli-xiaodao-share-trial';
    window.XiaodaoShare.demoApi = ctx => {
        const { X } = ctx, DAY = 86400000; let works = null, d = null;
        try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
        d = Object.assign({ got: {}, mine: [], sales: [], due: 0 }, d);
        const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } };
        const load = async () => { if (!works) { const r = await fetch('assets/xiaodao/share-demo.json?v=20261222a'); if (!r.ok) throw new Error('demo'); works = (await r.json()).works.map(w => Object.assign(w, { t: Date.now() - w.ago * DAY - 3600000, D: X.showClean(w.D) })); } };
        const dress = w => Object.assign({}, w, { bought: !!d.got[w.id], uses: w.uses + (d.got[w.id] ? 1 : 0) }), own = () => d.mine.filter(w => w.on).map(w => Object.assign({}, w, { by: ctx.name(), mine: true }));
        const all = () => works.map(dress).concat(own());
        const GUEST = ['小吳鴨', '蘋果鴨', '店貓', '鼴鼠', '雅鴨', '雞塊'];
        return {
            async list({ rooms, tab, sort }) { await load(); return all().filter(w => rooms.includes(w.D.room) && (tab === 'all' || (tab === 'got' ? w.bought : w.D.room === tab))).sort((a, b) => sort === 'hot' ? b.uses - a.uses : b.t - a.t); },
            async apply(id, { buy, expect }) {
                await load(); const w = all().find(q => q.id === id); if (!w) return { err: '這套剛被收走了', gone: true };
                const plan = X.showPlan(ctx.S(), w.D, { buy, fee: w.mine || w.bought ? 0 : w.fee }); if (!plan.ok) return { err: plan.err };
                if (plan.total !== expect) return { err: '價錢變了，再看一次帳單', work: w }; if (plan.total > ctx.money()) return { err: '錢包不夠' };
                if (!w.mine) { d.got[id] = 1; save(); } return { plan };
            },
            async publish(rid, { name, tier }) {
                await load(); const m = X.showMake(ctx.S(), rid); if (!m.ok) return { err: m.err };
                if (d.mine.filter(w => w.on).length >= X.SHOW.ON_MAX) return { err: `架上最多 ${X.SHOW.ON_MAX} 套，先收一套下來` };
                if (d.mine.filter(w => new Date(w.t).toDateString() === new Date().toDateString()).length >= X.SHOW.DAY_MAX) return { err: `一天最多放 ${X.SHOW.DAY_MAX} 套，明天再來` };
                const like = all().find(w => X.showSame(m.D, w.D) >= X.SHOW.SAME); if (like) return { err: like.mine ? `你已經放過一樣的「${like.name}」` : `跟${like.by}的「${like.name}」太像了` };
                d.mine.push({ id: 'my' + Date.now(), name, tier, fee: X.showFee(m.D, tier), D: m.D, on: true, uses: 0, t: Date.now() }); save(); return { ok: true };
            },
            async edit(id, { name, tier }) { const w = d.mine.find(q => q.id === id); if (!w) return { err: '找不到這套' }; w.name = name; w.tier = tier; w.fee = X.showFee(w.D, tier); save(); return { ok: true }; },
            async off(id) { const w = d.mine.find(q => q.id === id); if (w) { w.on = false; save(); } return { ok: true }; },
            async mine() {   // 假客人：放上去 5 秒以後，每看一次「我的作品」來一位，一套最多三位
                const w = d.mine.find(q => q.on && q.uses < 3 && Date.now() - q.t > 5000); if (w) { const cut = X.showCut(w.fee); w.uses++; d.due += cut; d.sales.unshift({ id: w.id, by: GUEST[d.sales.length % GUEST.length], cut, t: Date.now() }); save(); }
                return { due: d.due, works: own().sort((a, b) => b.t - a.t), off: d.mine.filter(q => !q.on), sales: d.sales, note: '試玩：客人是假的，放上去幾秒後再打開這頁就會來一位。' };
            },
            async collect() { const got = d.due; d.due = 0; save(); return { got }; },
        };
    };
})();
