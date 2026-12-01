// 功德・添（gongde.html）的規則，彩券行（scratch.html）、會員中心也會讀。要放在 wallet.js 後面。
// 捐的錢、光明燈的燈油存在共用錢包（Wallet.gongde），登入 LINE 就跟著帳號走。
//
// 加持怎麼算（彩券行買票的那一刻）：
//   一　位階：賺錢率加成（2026-12-02 使用者要的，取代以前的「永久加持：沒中的票重抽」）
//       賺錢率 = 中到比票價高的獎的機率。位階加 up（善信 +2%、功德主 +4%、大護法 +6%、活菩薩 +20%）：
//       這張第一次抽到的不賺錢（沒中、中回票價、張張有獎的小獎）時，有 up/(1-賺錢率) 的機會神明把它升級成「最小的賺錢獎」。
//       只升級到最小的賺錢獎（大約兩倍票價），回收率才不會暴衝；活菩薩每一種都會變成賺錢的票（使用者選的：只有活菩薩大加成）。
//   二　光明燈：升級之後還是「沒中」的票（張張有獎的不算），一半機會（燈油夠這張票價）神明再抽一次。
//       燈油只有這種票才扣（照票價）。
//   挖金礦靠自己挖，神明不管。
// 其他燈（LAMPS，各自有燈油，存在 Wallet.gongde.oils）：
//   財神燈：刮刮樂中獎多兩成（財神加碼，兌獎時另外給），燈油照票價扣，張張有獎也算
//   太歲燈：挖金礦挖到炸彈擋一次（變啞彈），一張挖金礦用一次
//   文昌燈：坐洗部工資多兩成，一顆頭用一次
//   月老燈：坐洗部有緣人（稀有客人）來的機會兩倍（跟招牌合起來最多 2.5 倍），來了多給 $1,000 紅包，一顆頭用一次（2026-11-21 坐洗工資 5 倍，文昌燈 $300→$1,500、月老燈 $200→$1,000 一起調，點燈還是小虧）
// 換算：捐 $1、點 $1 的燈，大約換回 $0.6～0.7 的期望值，捐錢本來就該有點虧，這樣才叫功德。
(function () {
    const API_URL = (window.Line && Line.API_URL) || "https://script.google.com/macros/s/AKfycbz6TWDms090u7iS_Xk0lmbbz6mlpfbCoK2mffmpRootu2Hv2lYiASpDbb7n8COwnr_K/exec";
    const LOG_KEY = 'dongbuli-gongde-log';

    // 位階：累積捐到多少。up 是賺錢率加成（中到比票價高的獎的機率多幾成）
    const TIERS = [
        { min: 0, name: '路人', up: 0, line: '還沒捐過。神明不認識你，但神明人很好。' },
        { min: 10000, name: '善信', up: 0.02, line: '神明開始記得你的名字了。' },
        { min: 50000, name: '功德主', up: 0.04, line: '廟口的阿伯會跟你點頭。' },
        { min: 200000, name: '大護法', up: 0.06, line: '香爐的煙會往你這邊飄。' },
        { min: 1000000, name: '活菩薩', up: 0.2, line: '神明看到你會站起來。刮刮樂賺錢率多兩成。' },
    ];
    // 點燈：一盞 price 換 amount 的燈油；unit 是燈油的單位（money：照多少錢的刮刮樂；次、顆）
    // packs：一次點幾盞（點越多盞不會比較便宜，只是方便）
    const LAMPS = [
        { key: 'guangming', name: '光明燈', word: '光明', price: 1000, amount: 1500, unit: 'money', where: '彩券行', color: '#f7b733',
          fx: '沒中的刮刮樂，一半機會神明再抽一次（沒中的票才扣燈油）', left: n => `燈油 ${fmtMoney(n)}，照得到 ${fmtMoney(n)} 的刮刮樂` },
        { key: 'caishen', name: '財神燈', word: '財神', price: 1000, amount: 3000, unit: 'money', where: '彩券行', color: '#e0a526',
          fx: '刮刮樂中獎多兩成（財神加碼），張張有獎的也算', left: n => `燈油 ${fmtMoney(n)}，照得到 ${fmtMoney(n)} 的刮刮樂` },
        { key: 'taisui', name: '太歲燈', word: '太歲', price: 600, amount: 1, unit: '次', where: '挖金礦', color: '#c0392b',
          fx: '挖金礦挖到炸彈，太歲幫你擋一次（變啞彈）', left: n => `還能擋 ${n} 次` },
        { key: 'wenchang', name: '文昌燈', word: '文昌', price: 1500, amount: 1, unit: '顆頭', where: '坐洗部', color: '#5b8a72',
          fx: '坐洗部手藝加持，工資多兩成', left: n => `還有 ${n} 顆頭` },
        { key: 'yuelao', name: '月老燈', word: '月老', price: 1000, amount: 1, unit: '顆頭', where: '坐洗部', color: '#d9667a',
          fx: '有緣人（貓、狗、阿伯、墨鏡）來的機會兩倍，來了多給 $1,000 紅包', left: n => `還有 ${n} 顆頭` },
    ];
    const PACKS = [1, 5, 20];
    const LAMP_Q = 0.5, CAI = 0.2;
    const fmtMoney = n => '$' + Number(n).toLocaleString('en-US');
    const oilOf = (g, key) => key === 'guangming' ? (g.oil || 0) : ((g.oils || {})[key] || 0);

    function tierOf(donated) {
        let i = 0;
        TIERS.forEach((t, k) => { if (donated >= t.min) i = k; });
        return { ...TIERS[i], index: i, next: TIERS[i + 1] || null };
    }

    // 某一種刮刮樂現在的加持。o 是彩券行 odds() 算出來的 { win, ret, rows }（rows 的 v 是獎金，賓果的 k 是連線數），price 是票價
    // 回傳 { up 賺錢率加成, upQ 不賺錢的票被升級的機會, upTo 升級成哪一格（機率表裡的值）, profitKeys 哪些值算賺錢,
    //        profit0／profit 賺錢率（加持前後）, lampQ 光明燈重抽機會, minV, win, ret（加持後，含財神）, retBless（不含財神）,
    //        allWin, oilUse, caiUse, cai, any 有沒有任何加持 }
    function blessing(o, price, g) {
        g = g || (window.Wallet ? Wallet.gongde : { donated: 0, oil: 0 });
        const t = tierOf(g.donated);
        if (!o || o.manual) return { up: 0, upQ: 0, lampQ: 0, win: o && o.win, ret: o && o.ret, manual: true, oilUse: 0, caiUse: 0, cai: 0, shield: oilOf(g, 'taisui') > 0 };
        const allWin = o.win > 0.9999;
        const key = r => r.k || r.v;                                  // 機率表裡的值（賓果是連線數）
        const prof = o.rows.filter(r => r.v > price), nonP = o.rows.filter(r => r.v <= price);
        const profit0 = prof.reduce((s, r) => s + r.p, 0);
        const small = prof.reduce((a, r) => (!a || r.v < a.v ? r : a), null);
        const pNon = 1 - profit0, avgNon = pNon > 0 ? nonP.reduce((s, r) => s + r.v * r.p, 0) / pNon : 0;
        const up = small && pNon > 0 ? Math.min(t.up || 0, pNon) : 0;
        const upQ = up ? up / pNon : 0;
        // 升級：不賺錢的票（含沒中）有 upQ 變成最小的賺錢獎
        const winUp = allWin ? 1 : o.win + (1 - o.win) * upQ;
        const retUp = o.ret + (small ? up * (small.v - avgNon) / price : 0);
        // 光明燈：升級後還是沒中的（只有一般刮刮樂），重抽一次（照原本的機率表）
        const lampQ = allWin ? 0 : LAMP_Q * Math.min(1, (g.oil || 0) / price);
        const lose = allWin ? 0 : (1 - o.win) * (1 - upQ);
        const win = winUp + lose * lampQ * o.win;
        const retBless = retUp + lose * lampQ * o.ret;
        const profit = profit0 + up + lose * lampQ * profit0;
        const caiOil = oilOf(g, 'caishen'), cai = CAI * Math.min(1, caiOil / price);
        const minV = allWin ? Math.min(...o.rows.map(key)) : 0;
        return {
            up, upQ, upTo: small ? key(small) : null, upPrize: small ? small.v : 0, profitKeys: prof.map(key), profit0, profit,
            lampQ, q: lampQ, minV, allWin, cai, win, retBless, ret: retBless * (1 + cai),
            any: !!(up || lampQ),
            oilUse: allWin || !(g.oil > 0) ? 0 : Math.min(g.oil, price),
            caiUse: caiOil > 0 ? Math.min(caiOil, price) : 0,
        };
    }

    // ---- 紀錄：每一筆捐獻、點燈都送到後端（Gongde 分頁），沒送成功的下次再送 ----
    const read = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY)) || {}; } catch (e) { return {}; } };
    const write = v => { try { localStorage.setItem(LOG_KEY, JSON.stringify(v)); } catch (e) { } };
    function deviceId() {
        let id = '';
        try { id = localStorage.getItem('dongbuli-device') || ''; } catch (e) { }
        if (!id) {
            id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'd-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
            try { localStorage.setItem('dongbuli-device', id); } catch (e) { }
        }
        return id;
    }
    let uploading = false;
    async function upload() {
        const d = read(), queue = d.queue || [];
        if (uploading || !queue.length) return { ok: true, saved: 0 };
        uploading = true;
        const batch = queue.slice(0, 20);
        let session = null;
        try { session = localStorage.getItem('dongbuli-session'); } catch (e) { }
        try {
            const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify({ type: 'gongdeLog', device: deviceId(), session: session || undefined, recs: batch }) });
            const r = await res.json();
            if (r.result !== 'success') throw new Error(r.error || '後端沒收');
            const now = read();
            now.queue = (now.queue || []).filter(x => !batch.some(b => b.at === x.at));
            write(now);
            uploading = false;
            if (now.queue.length) return upload();
            return { ok: true, saved: r.saved };
        } catch (e) {
            uploading = false;
            return { ok: false, error: e.message };
        }
    }
    function log(rec) {
        const d = read();
        rec = { at: new Date().toISOString(), ...rec };
        d.queue = (d.queue || []).concat([rec]).slice(-200);
        d.recent = [rec].concat(d.recent || []).slice(0, 30);
        write(d);
        return upload();
    }

    // 現在亮著的燈：[{ ...燈, left: 剩多少 }]
    function lit(g) {
        g = g || (window.Wallet ? Wallet.gongde : {});
        return LAMPS.map(l => ({ ...l, oilLeft: oilOf(g, l.key) })).filter(l => l.oilLeft > 0);
    }

    window.Gongde = { TIERS, LAMPS, PACKS, LAMP_Q, CAI, tierOf, blessing, lit, oilOf, log, upload, recent: () => read().recent || [] };
    // 打開頁面時補送上次沒送成功的
    setTimeout(upload, 3000);
})();
