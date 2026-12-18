// 囝仔・養的畫法（2026-12-18 使用者要「角色好看」：照 avatar.js 茱莉鴨、小吳鴨的精緻度重畫：漸層、亮點、光從左上來）
// GinnaDraw.scene(ctx, kid, { night, grown, W, H })：畫房間＋小孩（kid 為 null 只畫房間）
// 小孩會變：年紀越大越高、頭身比越大；叛逆高頭髮染咖啡、染金、刺刺的、穿藍白拖；13 歲以後衣服照最高那項；手上拿的、牆上的獎狀也照最高那項
(function (root) {
    const TAU = Math.PI * 2;
    const rad = (c, x0, y0, r0, x1, y1, r1, a, b) => { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    const lin = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
    const rr = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
    const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); };
    const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    const LINE = 'rgba(70,45,30,.55)';
    const STATS = ['study', 'body', 'craft', 'loyal', 'net', 'charm'];
    const topOf = k => STATS.slice().sort((a, b) => k.stats[b] - k.stats[a])[0];

    // ---------- 房間 ----------
    function room(c, W, H, night, kid) {
        const floorY = H * 0.78;
        c.fillStyle = lin(c, 0, 0, 0, floorY, night ? [[0, '#3b3732'], [1, '#2f2c28']] : [[0, '#f4ede3'], [1, '#e9dfd1']]);
        c.fillRect(0, 0, W, floorY);
        // 護牆板
        c.fillStyle = night ? '#35302a' : '#ddcfbb'; c.fillRect(0, floorY - 46, W, 46);
        c.fillStyle = night ? '#4a433b' : '#cbb9a1'; c.fillRect(0, floorY - 48, W, 3);
        for (let x = 20; x < W; x += 60) { c.fillStyle = night ? 'rgba(0,0,0,.15)' : 'rgba(120,95,70,.12)'; c.fillRect(x, floorY - 44, 2, 44); }
        // 木地板
        c.fillStyle = lin(c, 0, floorY, 0, H, night ? [[0, '#3a3129'], [1, '#2b241e']] : [[0, '#c9a37a'], [1, '#b48d64']]);
        c.fillRect(0, floorY, W, H - floorY);
        c.strokeStyle = night ? 'rgba(0,0,0,.25)' : 'rgba(110,75,45,.25)'; c.lineWidth = 1.5;
        for (let i = 1; i < 4; i++) { const y = floorY + (H - floorY) * i / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        for (let i = 0; i < 12; i++) { const y = floorY + (H - floorY) * (i % 4) / 4, x = (i * 97) % W; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + (H - floorY) / 4); c.stroke(); }
        // 窗：窗外天空、窗簾
        const wx = 36, wy = 34, ww = 120, wh = 96;
        c.fillStyle = night ? lin(c, 0, wy, 0, wy + wh, [[0, '#18233a'], [1, '#2b3a55']]) : lin(c, 0, wy, 0, wy + wh, [[0, '#a9cde6'], [1, '#e0eef6']]);
        c.fillRect(wx, wy, ww, wh);
        if (night) { c.fillStyle = '#f6ebc0'; dot(c, wx + 88, wy + 26, 11); c.fillStyle = night ? '#18233a' : '#fff'; dot(c, wx + 93, wy + 23, 9); c.fillStyle = 'rgba(255,255,255,.7)'; [[20, 18], [50, 40], [30, 60], [100, 70]].forEach(([a, b]) => dot(c, wx + a, wy + b, 1.2)); }
        else { c.fillStyle = 'rgba(255,255,255,.85)'; ell(c, wx + 40, wy + 30, 18, 7); c.fill(); ell(c, wx + 55, wy + 26, 12, 8); c.fill(); }
        // 遠方的二十七樓剪影
        c.fillStyle = night ? '#121a2a' : '#c4d5e2'; c.fillRect(wx + 8, wy + wh - 30, 18, 30); c.fillRect(wx + 30, wy + wh - 44, 14, 44); c.fillRect(wx + 78, wy + wh - 24, 22, 24);
        if (night) { c.fillStyle = '#e9cf7a'; [[34, 50], [38, 60], [12, 74], [84, 78]].forEach(([a, b]) => c.fillRect(wx + a, wy + b, 3, 3)); }
        c.strokeStyle = night ? '#6e655a' : '#f8f4ee'; c.lineWidth = 6; c.strokeRect(wx, wy, ww, wh);
        c.lineWidth = 3; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
        c.fillStyle = night ? '#5d5146' : '#e9e1d4'; c.fillRect(wx - 8, wy + wh + 2, ww + 16, 7);   // 窗台
        // 窗簾（兩邊、有摺）
        [[wx - 14, 1], [wx + ww - 8, -1]].forEach(([x]) => {
            c.fillStyle = lin(c, x, 0, x + 22, 0, night ? [[0, '#6b3e36'], [.5, '#82503f'], [1, '#6b3e36']] : [[0, '#c9796a'], [.5, '#de9584'], [1, '#c9796a']]);
            c.beginPath(); c.moveTo(x, wy - 10); c.lineTo(x + 22, wy - 10); c.quadraticCurveTo(x + 14, wy + 60, x + 22, wy + wh + 8); c.lineTo(x, wy + wh + 8); c.closePath(); c.fill();
        });
        c.fillStyle = night ? '#5d5146' : '#a8896a'; c.fillRect(wx - 20, wy - 14, ww + 40, 5);   // 窗簾桿

        // 牆上的獎狀（照最高那項，35 以上）
        if (kid) {
            const t = topOf(kid);
            if (kid.stats[t] >= 35) {
                c.save(); c.translate(178, 50); c.rotate(-0.04);
                c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(3, 4, 74, 54);
                c.fillStyle = '#fcfaf8'; c.fillRect(0, 0, 74, 54);
                c.strokeStyle = '#c8a44a'; c.lineWidth = 2; c.strokeRect(4, 4, 66, 46);
                c.fillStyle = '#4a4a4a'; c.font = '600 14px "Noto Serif TC", serif'; c.textAlign = 'center';
                c.fillText({ study: '模範生', body: '運動會', craft: '科展', loyal: '陣頭', net: '班長', charm: '才藝' }[t], 37, 32);
                c.fillStyle = '#b33a2f'; dot(c, 58, 42, 5);
                c.fillStyle = '#9a8f80'; dot(c, 37, 2, 2.4);   // 圖釘
                c.restore();
            }
        }
        // 上下舖（木頭、被子、枕頭）
        const bx = W - 150, bw = 126;
        const wood = night ? '#5b4a3b' : '#9b744f', woodL = night ? '#6e5a47' : '#b58b62';
        [[bx, 0], [bx + bw - 10, 0]].forEach(([x]) => { c.fillStyle = lin(c, x, 0, x + 10, 0, [[0, woodL], [1, wood]]); c.fillRect(x, 62, 10, floorY - 56); });
        [[118, 'up'], [floorY - 30, 'down']].forEach(([y, which]) => {
            c.fillStyle = night ? '#5d6c7e' : '#c3d4e6'; rr(c, bx + 8, y - 14, bw - 16, 16, 5); c.fill();   // 床墊＋被子
            c.fillStyle = night ? '#4b5869' : '#a9bfd6'; rr(c, bx + 40, y - 18, bw - 50, 18, 6); c.fill();   // 棉被
            c.fillStyle = night ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.45)'; c.fillRect(bx + 44, y - 15, bw - 60, 3);
            c.fillStyle = night ? '#8a8578' : '#fbfaf6'; rr(c, bx + 12, y - 20, 28, 12, 5); c.fill();   // 枕頭
            c.fillStyle = lin(c, 0, y, 0, y + 8, [[0, woodL], [1, wood]]); c.fillRect(bx, y + 2, bw, 8);
        });
        c.fillStyle = wood; c.fillRect(bx + 2, 62, bw - 4, 6);
        // 梯子
        c.strokeStyle = woodL; c.lineWidth = 3; for (let y = 134; y < floorY - 40; y += 18) { c.beginPath(); c.moveTo(bx + bw - 10, y); c.lineTo(bx + bw + 6, y); c.stroke(); }
        // 地上的書包
        c.fillStyle = night ? '#3c4a63' : '#4f6a96'; rr(c, bx - 40, floorY - 6, 30, 26, 6); c.fill();
        c.fillStyle = night ? '#2d3a50' : '#3f5880'; c.fillRect(bx - 40, floorY + 2, 30, 4);
        return floorY;
    }

    // ---------- 小孩 ----------
    // 原點在兩腳中間的地上；畫的時候頭身比照年紀：6 歲頭大身短、17 歲比較長
    function kid(c, k, grown) {
        const age = Math.min(18, k.age);
        const t = topOf(k), reb = k.stats.rebel;
        const teen = age >= 13, mid = age >= 10;
        const legH = 46 + (age - 6) * 3.2, bodyH = 54 + (age - 6) * 2.4, headR = 38;
        const hipY = -legH, shY = hipY - bodyH, headY = shY - headR + 6;
        const skin = '#f5cfa9', skinD = '#e0aa82', skinH = '#fde6cf';
        const slippers = age >= 12 && reb >= 45;
        const girl = k.sex === 'f';
        const tough = teen && (t === 'loyal' || (reb >= 60 && t !== 'study'));
        const tank = tough && !girl;          // 男生：白色吊嘎
        const tee = tough && girl;            // 女生：白 T（未成年，不穿細肩帶）
        const skirt = girl && (!teen || t === 'study');   // 制服裙（到膝蓋）
        // 影子
        c.fillStyle = 'rgba(60,40,20,.18)'; ell(c, 0, 2, 46, 8); c.fill();

        // 腿
        const pants = !teen ? '#2f4a7a' : tank || tee ? '#26262a' : t === 'craft' ? '#5b6b74' : '#38507a';
        const shorts = !teen || tank || tee || t === 'body';
        const legTop = shorts ? hipY + 26 : hipY;
        [-13, 13].forEach(x => {
            c.fillStyle = rad(c, x - 3, legTop + 10, 2, x, legTop + 20, 30, skinH, skin);
            rr(c, x - 8, legTop, 16, -legTop - 6, 6); c.fill();
            if (!shorts) { c.fillStyle = lin(c, x - 9, 0, x + 9, 0, [[0, pants], [1, shade(pants, -18)]]); rr(c, x - 9, hipY, 18, -hipY - 8, 5); c.fill(); }
            // 鞋：藍白拖 or 白球鞋
            if (slippers) {
                c.fillStyle = '#f4f4f2'; rr(c, x - 13, -6, 26, 6, 3); c.fill();
                c.fillStyle = '#3e6fb8'; rr(c, x - 9, -11, 18, 6, 3); c.fill();
                c.fillStyle = skin; rr(c, x - 7, -10, 14, 5, 3); c.fill();
            } else {
                c.fillStyle = '#fbfbf8'; c.strokeStyle = LINE; c.lineWidth = 1.2; rr(c, x - 12, -12, 25, 12, 6); c.fill(); c.stroke();
                c.fillStyle = '#c94a3e'; c.fillRect(x - 8, -5, 17, 2);
                if (!teen) { c.fillStyle = '#fff'; c.fillRect(x - 8, -20, 16, 8); }   // 白襪
            }
        });
        // 褲子／短褲／制服裙
        const pg = lin(c, -30, 0, 30, 0, [[0, shade(pants, 10)], [1, shade(pants, -16)]]);
        if (skirt) {
            c.fillStyle = lin(c, -32, 0, 32, 0, [[0, '#3a5687'], [1, '#26406b']]);
            c.beginPath(); c.moveTo(-24, hipY - 6); c.lineTo(24, hipY - 6); c.lineTo(32, hipY + 32); c.lineTo(-32, hipY + 32); c.closePath(); c.fill();
            c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1.2; [-16, -6, 4, 14].forEach(x => { c.beginPath(); c.moveTo(x * 0.8, hipY - 4); c.lineTo(x * 1.15, hipY + 31); c.stroke(); });
        } else { c.fillStyle = pg; rr(c, -26, hipY - 6, 52, shorts ? 34 : 18, 8); c.fill(); }
        if (t === 'body' && teen) { c.fillStyle = '#fff'; c.fillRect(-26, hipY + 14, 52, 3); }

        // 身體／上衣
        let shirt = '#fdfdfb', trim = girl ? '#c8463c' : '#3d5d93';
        if (teen) {
            if (tank || tee) shirt = '#fbfbf7';
            else if (t === 'body') shirt = '#c8463c';
            else if (t === 'craft') shirt = '#6f7f88';
            else if (t === 'charm') shirt = '#efbd45';
            else if (t === 'net') shirt = '#3f7360';
            else if (t === 'study') shirt = '#fdfdfb';
        }
        const bw = 30 + (age - 6) * 0.6;
        // 手臂（在身體後面先畫左手、右手在前）
        const armY = shY + 6, armL = bodyH - 6;
        const sleeve = !tank;
        const arm = (side) => {
            const x = side * (bw + 3);
            c.save(); c.translate(x, armY); c.rotate(-side * 0.16);
            c.fillStyle = rad(c, -3, 10, 2, 0, armL / 2, armL, skinH, skin); rr(c, -7, 0, 14, armL, 7); c.fill();
            if (sleeve) { c.fillStyle = lin(c, -9, 0, 9, 0, [[0, shirt], [1, shade(shirt, -14)]]); rr(c, -9, -2, 18, teen && t === 'craft' ? armL - 6 : 22, 7); c.fill(); }
            c.fillStyle = skin; dot(c, 0, armL + 2, 8);   // 手
            c.restore();
            return { x: x + side * Math.sin(0.16) * (armL + 2), y: armY + Math.cos(0.16) * (armL + 2) };
        };
        const hairCol = reb >= 70 && age >= 12 ? '#e3b84c' : reb >= 55 && age >= 12 ? '#8c5a2e' : '#2b2522';
        // 女生頭髮後面那層（畫在頭後面）：小時候綁兩束、大了馬尾；叛逆高咖啡長髮、金色大波浪
                if (girl) {
            c.fillStyle = rad(c, -10, headY - 10, 2, 0, headY + 10, headR + 30, shade(hairCol, 30), hairCol);
            if (reb >= 55 && age >= 12) {   // 長髮披到肩膀以下
                c.beginPath(); c.moveTo(-headR - 4, headY - 6); c.quadraticCurveTo(-headR - 10, headY + 50, -headR + 2, headY + 66 + (reb >= 70 ? 8 : 0));
                c.lineTo(headR - 2, headY + 66 + (reb >= 70 ? 8 : 0)); c.quadraticCurveTo(headR + 10, headY + 50, headR + 4, headY - 6); c.closePath(); c.fill();
                if (reb >= 70) { c.strokeStyle = shade(hairCol, -24); c.lineWidth = 1.5; [-30, -18, 18, 30].forEach(x => { c.beginPath(); c.moveTo(x, headY + 20); c.quadraticCurveTo(x + 6, headY + 44, x, headY + 70); c.stroke(); }); }
            } else if (age < 10) {   // 兩束
                [-1, 1].forEach(sd => { ell(c, sd * (headR + 6), headY + 14, 9, 20, sd * -0.3); c.fill(); });
                c.fillStyle = '#c8463c'; [-1, 1].forEach(sd => dot(c, sd * (headR + 2), headY - 4, 4));
            } else {   // 馬尾
                c.save(); c.translate(headR - 4, headY - 18); c.rotate(0.5); ell(c, 10, 22, 11, 26); c.fill(); c.restore();
                c.fillStyle = '#c8463c'; dot(c, headR - 2, headY - 18, 4.5);
            }
        }
        const hl = arm(-1);
        c.fillStyle = lin(c, -bw, shY, bw, hipY, [[0, shade(shirt, 6)], [1, shade(shirt, -14)]]);
        c.strokeStyle = LINE; c.lineWidth = 1.2;
        rr(c, -bw, shY, bw * 2, bodyH, [14, 14, 8, 8]); c.fill(); c.stroke();
        if (tank) {   // 吊嘎：肩帶、露出的肩膀
            c.fillStyle = skin; c.beginPath(); c.moveTo(-bw, shY); c.lineTo(-bw + 9, shY); c.quadraticCurveTo(0, shY + 26, bw - 9, shY); c.lineTo(bw, shY); c.lineTo(bw, shY + 16); c.lineTo(bw - 12, shY + 16); c.quadraticCurveTo(0, shY + 34, -bw + 12, shY + 16); c.lineTo(-bw, shY + 16); c.closePath(); c.fill();
        } else if (tee) {   // 女生的白 T：胸口一個朱色「義」
            c.fillStyle = '#c8463c'; c.font = '700 16px "Noto Serif TC", serif'; c.textAlign = 'center'; c.fillText('義', 0, shY + 32);
        } else if (!teen || t === 'study') {   // 制服：領子＋領帶（女生是蝴蝶結）
            c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-14, shY); c.lineTo(0, shY + 14); c.lineTo(14, shY); c.lineTo(10, shY + 2); c.lineTo(0, shY + 10); c.lineTo(-10, shY + 2); c.closePath(); c.fill();
            c.fillStyle = trim;
            if (girl) { c.beginPath(); c.moveTo(0, shY + 13); c.lineTo(-11, shY + 7); c.lineTo(-11, shY + 19); c.closePath(); c.moveTo(0, shY + 13); c.lineTo(11, shY + 7); c.lineTo(11, shY + 19); c.closePath(); c.fill(); dot(c, 0, shY + 13, 3.2); }
            else { c.beginPath(); c.moveTo(-4, shY + 10); c.lineTo(4, shY + 10); c.lineTo(6, shY + 34); c.lineTo(0, shY + 40); c.lineTo(-6, shY + 34); c.closePath(); c.fill(); }
            c.fillStyle = '#3d5d93'; c.font = '700 9px "Noto Sans TC", sans-serif'; c.textAlign = 'center';
            c.fillText('27', -bw + 12, shY + 24);   // 學號繡在胸口
        } else if (t === 'body') {   // 球衣號碼
            c.fillStyle = '#fff'; c.font = '700 26px "Noto Sans TC", sans-serif'; c.textAlign = 'center'; c.fillText('27', 0, shY + 36);
        } else if (t === 'craft') {   // 工作服：口袋、油漬
            c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.5; c.strokeRect(-14, shY + 18, 16, 14); c.beginPath(); c.moveTo(0, shY); c.lineTo(0, hipY); c.stroke();
            c.fillStyle = 'rgba(40,30,20,.35)'; ell(c, 12, shY + 34, 6, 4, .4); c.fill();
        } else if (t === 'charm') {   // 花襯衫
            c.fillStyle = 'rgba(200,70,60,.55)'; [[-14, 14], [10, 22], [-6, 36], [16, 42]].forEach(([a, b]) => { dot(c, a, shY + b, 4); });
        } else if (t === 'net') {   // polo 領
            c.fillStyle = shade(shirt, 18); c.beginPath(); c.moveTo(-14, shY); c.lineTo(0, shY + 12); c.lineTo(14, shY); c.closePath(); c.fill();
        }
        // 衣服的亮面
        c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, -bw + 5, shY + 6, 8, bodyH - 16, 4); c.fill();
        if ((t === 'net' && k.stats.net >= 40) || ((tank || tee) && reb >= 70)) {   // 金項鍊
            c.strokeStyle = lin(c, -14, 0, 14, 0, [[0, '#b88a22'], [.5, '#f3d27a'], [1, '#b88a22']]); c.lineWidth = 3.4;
            c.beginPath(); c.arc(0, shY - 2, 16, 0.35, Math.PI - 0.35); c.stroke();
        }
        const hr = arm(1);

        // 手上拿的（最高那項 40 以上）
        if (k.stats[t] >= 40) {
            if (t === 'craft') {   // 扳手
                c.save(); c.translate(hr.x, hr.y); c.rotate(-0.6);
                c.fillStyle = lin(c, -4, 0, 4, 0, [[0, '#c9cdd2'], [1, '#7f868d']]); rr(c, -4, -44, 8, 40, 3); c.fill();
                c.beginPath(); c.arc(0, -48, 10, 0.9, TAU - 0.9 + Math.PI * 2 * 0); c.lineWidth = 6; c.strokeStyle = '#a7adb3'; c.stroke(); c.restore();
            } else if (t === 'charm') {   // 麥克風
                c.fillStyle = '#2c2c2c'; rr(c, hr.x - 3, hr.y - 30, 6, 28, 3); c.fill();
                c.fillStyle = rad(c, hr.x - 3, hr.y - 38, 1, hr.x, hr.y - 34, 9, '#f0f0f0', '#8d8d8d'); dot(c, hr.x, hr.y - 34, 8.5);
            } else if (t === 'study') {   // 書
                c.fillStyle = '#b33a2f'; rr(c, hl.x - 12, hl.y - 22, 22, 28, 2); c.fill(); c.fillStyle = '#fcfaf8'; c.fillRect(hl.x - 8, hl.y - 19, 3, 22);
                c.fillStyle = '#e9d9a8'; c.fillRect(hl.x - 3, hl.y - 14, 11, 2);
            } else if (t === 'body') {   // 棒球手套＋球
                c.fillStyle = rad(c, hl.x - 4, hl.y - 4, 2, hl.x, hl.y, 14, '#c98a52', '#8f5a2e'); ell(c, hl.x, hl.y, 13, 12); c.fill();
                c.fillStyle = '#fbfbf8'; dot(c, hl.x + 2, hl.y - 4, 6); c.strokeStyle = '#c94a3e'; c.lineWidth = 1; c.beginPath(); c.arc(hl.x + 2, hl.y - 4, 4, -1, 1); c.stroke();
            } else if (t === 'loyal') {   // 令旗
                c.fillStyle = '#7a5a3a'; c.fillRect(hr.x - 2, hr.y - 74, 4, 82);
                c.fillStyle = lin(c, hr.x, 0, hr.x + 30, 0, [[0, '#c84034'], [1, '#a82e24']]);
                c.beginPath(); c.moveTo(hr.x + 2, hr.y - 74); c.lineTo(hr.x + 32, hr.y - 64); c.lineTo(hr.x + 2, hr.y - 46); c.closePath(); c.fill();
                c.fillStyle = '#f3d27a'; c.font = '700 10px "Noto Serif TC", serif'; c.textAlign = 'center'; c.fillText('令', hr.x + 13, hr.y - 58);
            } else if (t === 'net') {   // 名片
                c.fillStyle = '#fcfaf8'; c.strokeStyle = LINE; c.lineWidth = 1; rr(c, hr.x - 2, hr.y - 22, 22, 14, 2); c.fill(); c.stroke();
                c.fillStyle = '#8e8070'; c.fillRect(hr.x + 2, hr.y - 17, 12, 2); c.fillRect(hr.x + 2, hr.y - 13, 8, 2);
            }
        }

        // 脖子、頭
        c.fillStyle = skinD; rr(c, -8, shY - 12, 16, 16, 5); c.fill();
        const hy = headY;
        // 耳朵
        [-1, 1].forEach(s => { c.fillStyle = rad(c, s * 36, hy + 2, 1, s * 37, hy + 4, 9, '#f8c7a4', skinD); dot(c, s * 37, hy + 4, 8); });
        c.fillStyle = rad(c, -14, hy - 16, 4, 0, hy, headR + 4, skinH, skin); c.strokeStyle = LINE; c.lineWidth = 1.3;
        ell(c, 0, hy, headR, headR - 2); c.fill(); c.stroke();

        // 頭髮
        const hair = hairCol;
        const hairH = shade(hair, 34), hairD = shade(hair, -20);
        c.fillStyle = rad(c, -12, hy - 34, 2, 0, hy - 20, headR + 10, hairH, hair);
        c.beginPath();
        if (girl) {   // 女生：齊瀏海＋包住耳朵
            c.moveTo(-headR - 3, hy + 14); c.quadraticCurveTo(-headR - 4, hy - headR - 6, 0, hy - headR - 5); c.quadraticCurveTo(headR + 4, hy - headR - 6, headR + 3, hy + 14);
            c.lineTo(headR - 6, hy + 12); c.quadraticCurveTo(headR - 4, hy - 10, headR - 12, hy - 12);
            for (let i = 0; i <= 6; i++) { const x = headR - 12 - i * ((headR * 2 - 24) / 6); c.lineTo(x, hy - (i % 2 ? 9 : 13)); }
            c.quadraticCurveTo(-headR + 4, hy - 10, -headR + 6, hy + 12); c.closePath();
        } else if (reb >= 70 && age >= 12) {   // 刺刺的金毛
            c.moveTo(-headR - 2, hy - 2);
            const n = 9; for (let i = 0; i <= n; i++) { const a = Math.PI + i * Math.PI / n, r = i % 2 ? headR + 18 : headR + 2; c.lineTo(Math.cos(a) * r, hy - 6 + Math.sin(a) * (r + 2)); }
            c.lineTo(headR + 2, hy - 2); c.quadraticCurveTo(0, hy - 20, -headR - 2, hy - 2);
        } else if (reb >= 55 && age >= 12) {   // 中分飛機頭
            c.moveTo(-headR - 1, hy + 2); c.quadraticCurveTo(-headR - 4, hy - headR - 6, 0, hy - headR - 10); c.quadraticCurveTo(headR + 6, hy - headR - 4, headR + 1, hy + 2);
            c.quadraticCurveTo(headR - 8, hy - 18, 4, hy - 22); c.quadraticCurveTo(-6, hy - 14, -headR + 6, hy - 14); c.closePath();
        } else {   // 乖乖的西瓜皮／旁分
            c.moveTo(-headR - 1, hy + 4); c.quadraticCurveTo(-headR - 2, hy - headR - 4, 0, hy - headR - 4); c.quadraticCurveTo(headR + 2, hy - headR - 4, headR + 1, hy + 4);
            c.quadraticCurveTo(headR - 4, hy - 14, 10, hy - 16); c.lineTo(4, hy - 10); c.lineTo(-2, hy - 16); c.quadraticCurveTo(-headR + 4, hy - 16, -headR - 1, hy + 4); c.closePath();
        }
        c.fill();
        // 頭髮的亮點
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.arc(-6, hy - 10, headR - 6, Math.PI * 1.18, Math.PI * 1.42); c.stroke();
        c.strokeStyle = hairD; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, hy - headR + 2); c.quadraticCurveTo(10, hy - 26, 8, hy - 18); c.stroke();
        // 頭巾（運動）
        if (t === 'body' && k.stats.body >= 40) {
            c.fillStyle = lin(c, 0, hy - 30, 0, hy - 20, [[0, '#fdfdfb'], [1, '#e6e3dc']]);
            c.beginPath(); c.moveTo(-headR - 1, hy - 20); c.quadraticCurveTo(0, hy - 34, headR + 1, hy - 20); c.lineTo(headR, hy - 12); c.quadraticCurveTo(0, hy - 25, -headR, hy - 12); c.closePath(); c.fill();
            c.fillStyle = '#c8463c'; dot(c, 0, hy - 24, 4.5);
        }

        // 臉：眉、眼（有亮點）、嘴、腮紅
        const ey = hy + 4, ex = 14;
        const tilt = reb >= 60 ? 4 : reb >= 45 ? 2 : -1;
        c.strokeStyle = shade(hair, -10 > 0 ? 0 : -10); c.strokeStyle = '#3a2a22'; c.lineWidth = girl ? 2.2 : 3.2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-ex - 8, ey - 13 - tilt); c.lineTo(-ex + 5, ey - 11 + tilt); c.moveTo(ex + 8, ey - 13 - tilt); c.lineTo(ex - 5, ey - 11 + tilt); c.stroke();
        [-ex, ex].forEach(x => {
            const squint = reb >= 65 && !grown;
            if (squint) { c.fillStyle = '#2c2420'; ell(c, x, ey + 1, 6, 3.2); c.fill(); c.fillStyle = '#fff'; dot(c, x - 2, ey, 1.2); return; }
            c.fillStyle = '#2c2420'; ell(c, x, ey, 5.6, 6.6); c.fill();
            c.fillStyle = 'rgba(120,80,60,.9)'; ell(c, x, ey + 2.5, 3.6, 3); c.fill();
            c.fillStyle = '#fff'; dot(c, x - 2, ey - 2.4, 2); dot(c, x + 2, ey + 2.4, 0.9);
            if (girl) { const o = x < 0 ? -1 : 1; c.strokeStyle = '#2c2420'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + o * 5, ey - 4); c.lineTo(x + o * 9, ey - 7); c.moveTo(x + o * 5.5, ey - 1); c.lineTo(x + o * 9.5, ey - 2.5); c.stroke(); }
        });
        if (t === 'study' && k.stats.study >= 40) {   // 眼鏡
            c.strokeStyle = '#3a3a3a'; c.lineWidth = 2;
            c.beginPath(); c.arc(-ex, ey, 10, 0, TAU); c.moveTo(ex + 10, ey); c.arc(ex, ey, 10, 0, TAU); c.moveTo(-ex + 10, ey); c.lineTo(ex - 10, ey); c.stroke();
            c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(-ex, ey, 7, 3.7, 4.4); c.arc(ex, ey, 7, 3.7, 4.4); c.stroke();
        }
        if (t === 'loyal' && k.stats.loyal >= 45 && age >= 10) {   // 八家將的臉譜：兩頰三道、額頭一點
            c.strokeStyle = '#b33a2f'; c.lineWidth = 2.6;
            [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * 20, ey + 10 + i * 4); c.lineTo(s * 30, ey + 8 + i * 4); c.stroke(); } });
            c.fillStyle = '#b33a2f'; dot(c, 0, hy - 14, 3);
        }
        c.fillStyle = 'rgba(240,120,110,.28)'; ell(c, -24, ey + 12, 7, 4.5); c.fill(); ell(c, 24, ey + 12, 7, 4.5); c.fill();
        c.fillStyle = 'rgba(200,120,90,.5)'; dot(c, 0, ey + 10, 1.8);   // 鼻子
        c.strokeStyle = '#7a3f30'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
        const my = ey + 19;
        if (grown) { c.fillStyle = '#8f3d30'; c.moveTo(-10, my - 2); c.quadraticCurveTo(0, my + 12, 10, my - 2); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(-7, my - 2, 14, 3); }
        else if (reb >= 65) { c.moveTo(-8, my + 1); c.quadraticCurveTo(2, my - 3, 10, my - 2); c.stroke(); }   // 歪嘴
        else if (reb >= 45) { c.moveTo(-6, my); c.lineTo(6, my); c.stroke(); }
        else { c.arc(0, my - 4, 7, 0.35, Math.PI - 0.35); c.stroke(); }
        // OK 繃（叛逆高、愛衝的）
        if (reb >= 60 && age >= 10) { c.save(); c.translate(22, hy - 16); c.rotate(.6); c.fillStyle = '#e8c39c'; rr(c, -9, -3.5, 18, 7, 3); c.fill(); c.fillStyle = '#d6aa7f'; c.fillRect(-3, -3.5, 6, 7); c.restore(); }
    }
    function shade(hex, amt) {
        const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + amt));
        return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
    }

    function scene(c, k, o = {}) {
        const W = o.W || 600, H = o.H || 300;
        c.save(); c.clearRect(0, 0, W, H);
        const floorY = room(c, W, H, !!o.night, k);
        if (k) {
            const age = Math.min(18, k.age), sc = 0.74 + (age - 6) / 12 * 0.16;
            c.translate(W * 0.53, floorY + 18); c.scale(sc, sc);
            kid(c, k, !!o.grown);
        }
        c.restore();
    }
    const API = { scene };
    if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.GinnaDraw = API;
})(typeof window !== 'undefined' ? window : globalThis);
