// 我的小島：會動的小動物（2026-12-24，網頁的開關 NATURE2_ON 開著才載這個檔）
// 今天有哪幾種照 XiaodaoNature.today().critters（季節、天氣、機率都在那裡）；圖是 XiaodaoNature.SPR，台詞是 XiaodaoNature.LINES
// isle(S, out, N, { b, calm })：島上的海鷗、碼頭木樁上的海鷗、海豚、鯨魚、海龜 → { step(now, 要不要動, 看得到的範圍), under(x)（海裡的，畫在船下面）, over(x)（天上的）, hit(x, y, 縮放), tap(k) }
// door(lv, o, N, { night, calm })：家門口的海鷗、麻雀、螃蟹、蝴蝶、螢火蟲 → { place(外框, 倍數), tick(毫秒), run(要不要動), hit(x, y, 縮放), tap(k), off() }
// 一次最多三種在場；每一種待一陣子就離開，過一陣子再從別的地方出來
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, N0 = root.XiaodaoNature, hash = X.hash, SPR = N0.SPR, MAX = 3;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], clamp = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // 飛起來、走路用的圖（顏色照 SPR 原本那幾隻）
  const EX = {
    sparrowUp: ['sparrow', ['....dd...', '...dda...', '.aaadda..', 'yaewwaaad', '.wwwwwwad', '...ww....']],
    sparrowDn: ['sparrow', ['.aaaa....', 'yaewwaaad', '.wwaddwad', '...add...', '....dd...']],
    gullUp: ['gullRoof', ['.........kk......', '........ggk......', '.......ggg.......', '..www.wwgg.......', '.wewwwwgww.......', 'yywwwwwwwwwwwss..', '.wwwwwwwwwwwwwwkk', '...sswwwwwwss....']],
    gullDn: ['gullRoof', ['..www............', '.wewwwwwwww......', 'yywwwwgggwwwwss..', '.wwwwwggggwwwwwkk', '...sswgggwwss....', '.......ggg.......', '.......kgg.......', '........kk.......']],
    crabB: ['crab', ['aa.........aa', 'a.a.w...w.a.a', 'aaa.e...e.aaa', '.a..a...a..a.', '..alllllllaa.', '..aallaaaaad.', '.daaaaaaaaad.', '.ddaaaaaaadd.', 'd.d.......d.d']],
    crabUp: ['crab', ['a.a.......a.a', 'aaa.w...w.aaa', '.a..e...e..a.', '.a..a...a..a.', '..alllllllaa.', '..aallaaaaad.', '.daaaaaaaaad.', 'd.daaaaaaad.d', 'd..d.....d..d']],
  };
  Object.keys(EX).forEach(k => { if (!SPR[k]) SPR[k] = { p: SPR[EX[k][0]].p, g: EX[k][1] }; });
  SPR.turtleB || (SPR.turtleB = { p: SPR.turtle.p, g: SPR.turtle.g.map((r, j) => { const w = 20, q = (r + '.'.repeat(w)).slice(0, w); if (j > 3 && j < 11) return q; return (('.' + q.slice(0, 5)) + q.slice(6, 10) + q.slice(12) + '....').slice(0, w).padEnd(w, '.'); }) });   // 划水：前腳往後收、後腳往前
  // 一種圖畫好一張小畫布（m：四周多留幾顆，放影子和描邊）
  const memo = {}, M = 3;
  function im(k, o = {}) { const id = k + (o.flip ? 'f' : '') + (o.flat ? 's' : '') + (o.rim || '') + (o.shade ? 'd' : ''); if (memo[id]) return memo[id]; const g = SPR[k].g, w = Math.max(...g.map(r => r.length)), h = g.length, c = mk(w + M * 2, h + M * 2), x = c.getContext('2d');
    N0.sprite(x, k, M + w / 2, M + h - 1, o); if (o.shade) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(20,40,50,.24)'; x.fillRect(0, 0, c.width, c.height); } c.w0 = w; c.h0 = h; return memo[id] = c; }
  const put = (x, c, a, b) => x.drawImage(c, Math.round(a - c.w0 / 2) - M, Math.round(b - c.h0 + 1) - M);   // a, b：底部中間

  // ---------- 海豚：沿著一道弧線跳出來、頭先下水；一次跳 1.7 秒，先畫好 24 張 ----------
  const DN = 24, DW = 66, DH = 34, DY = 28; let dolF = null;
  function dolphin(flip) {
    if (!dolF) { const P = SPR.dolphin.p; dolF = [0, 1].map(fl => Array.from({ length: DN }, (_, n) => {
      const c = mk(DW, DH), x = c.getContext('2d'), h = n / (DN - 1) * 1.72 - .02, at = u => [DW / 2 + 20 - 40 * u, DY + 5 - 4 * 22 * u * (1 - u)], px = (a, b, col) => { if (b < DY) { x.fillStyle = col; x.fillRect(fl ? DW - 1 - Math.round(a) : Math.round(a), Math.round(b), 1, 1); } };
      const R = s => s < .09 ? .9 + s * 5 : s < .2 ? 1.5 + (s - .09) * 21 : s < .5 ? 3.8 + Math.sin((s - .2) / .3 * Math.PI) * .7 : Math.max(.8, 3.8 * (1 - (s - .5) / .46));
      for (let i = 90; i >= 0; i--) { const s = i / 90, u = h - s * .7, [a, b] = at(u), [a2, b2] = at(u + .01), L = Math.hypot(a2 - a, b2 - b), nx = (b2 - b) / L, ny = -(a2 - a) / L, sg = ny > 0 ? -1 : 1, r = R(s);   // n：往外（背那一邊）
        if (s > .9) { for (const k of [-1, 1]) for (let q = 0; q < 4; q++) px(a + nx * sg * k * q * (s - .88) * 9, b + ny * sg * k * q * (s - .88) * 9, P.d); continue; }
        for (let k = -r; k <= r; k += .5) { const e = k / r; px(a + nx * sg * k, b + ny * sg * k, e > .45 && s < .62 ? P.l : e < -.35 && s > .1 && s < .7 ? P.w : e < -.1 && s > .7 ? P.d : P.a); }
        if (s > .42 && s < .53) for (let k = 0; k < (s - .42) * 38 && k < 3.5; k += .5) px(a + nx * sg * (r + k) , b + ny * sg * (r + k), P.d);   // 背鰭
        if (s > .3 && s < .36) for (let k = 0; k < 4; k += .5) px(a - nx * sg * (r + k * .7) + (a - a2) * k * 1.2, b - ny * sg * (r + k * .7) + (b - b2) * k * 1.2, P.d); }   // 胸鰭
      { const [a, b] = at(h - .7 * .17); const [a2, b2] = at(h - .7 * .17 + .01), L = Math.hypot(a2 - a, b2 - b); px(a, b, P.e); }
      // 出水、入水的水花
      const foam = (u, k) => { const [a] = at(u); if (k <= 0 || k >= 1) return; const r = 2 + k * 6, up = Math.sin(k * Math.PI) * 5; for (let q = 0; q < 9; q++) { const g = (q / 8 - .5) * 2, y = DY - 1 - Math.max(0, up * (1 - g * g) * (.5 + hash(q, 5) * .7)); x.fillStyle = q % 3 ? P.f : P.c; const A = a + g * r; x.fillRect(Math.round(fl ? DW - 1 - A : A), Math.round(y), q % 2 ? 1 : 2, 1); } x.fillStyle = P.f; const A = Math.round(fl ? DW - 1 - a : a); x.fillRect(A - Math.round(r), DY - 1, Math.round(r * 2), 1); x.fillStyle = P.c; x.fillRect(A - Math.round(r * .7), DY, Math.round(r * 1.4), 1); };
      foam(.05, clamp((h - .02) / .8)); foam(.95, clamp((h - .9) / .7)); return c; })); }
    return dolF[flip ? 1 : 0];
  }
  // ---------- 鯨魚：身體慢慢浮上來、噴水、沉下去 ----------
  let whaleP = null;
  function whale(x, a, b, up, sp, flip, down) {   // up 0～1 浮出來多少；sp 0～1 噴水噴到哪（0＝沒噴）
    if (!whaleP) whaleP = [0, 1].map(f => { const c = im('whale', { flip: !!f }); const w = c.w0, body = mk(w, 12), jet = mk(w, 12); body.getContext('2d').drawImage(c, -M, -M - 10); const j = jet.getContext('2d'); j.drawImage(c, -M, -M); const cut = f ? w - 25 : 25; j.clearRect(f ? 0 : cut, 0, w - 25, 12); j.clearRect(0, 10, w, 2); const tail = mk(w, 10), t = tail.getContext('2d'); t.drawImage(c, -M, -M); t.clearRect(f ? w - 25 : 0, 0, 25, 10); return { body, jet, tail, w }; });
    const P = whaleP[flip ? 1 : 0], X0 = Math.round(a - P.w / 2), Y0 = Math.round(b);
    if (up < .06) { x.fillStyle = 'rgba(244,252,250,.7)'; x.fillRect(X0 + 12, Y0 - 1, 18, 1); return; }
    // 浮上來：背先出來、再翹尾巴；沉下去：身體先下去、尾巴最後
    const d = Math.min(10, down ? Math.round((1 - up) * 20) : Math.round(Math.max(0, .6 - up) / .6 * 10)), td = down ? Math.round((1 - up) * 20) : Math.round(Math.min(1, (1 - up) / .4) * 10);
    if (d < 10) x.drawImage(P.body, 0, 0, P.w, 10 - d, X0, Y0 - 12 + d, P.w, 10 - d);
    if (down ? td < 20 : td < 10) { const h = down ? Math.min(10, 20 - td) : 10 - td; x.drawImage(P.tail, 0, 0, P.w, h, X0, Y0 - 22 + td, P.w, h); }
    x.globalAlpha = Math.min(1, up * 1.6); x.drawImage(P.body, 0, 10, P.w, 2, X0, Y0 - 2, P.w, 2); x.globalAlpha = 1;
    if (sp > 0 && sp < 1) { const h = sp < .3 ? Math.ceil(sp / .3 * 10) : 10, k = sp > .7 ? Math.round((sp - .7) / .3 * 6) : 0; x.globalAlpha = sp > .7 ? (1 - sp) / .3 : 1; if (sp < .3) { const u = flip ? P.w - 19 : 13; x.drawImage(P.jet, u, 10 - h, 6, h, X0 + u, Y0 - 12 - h, 6, h); } else x.drawImage(P.jet, 0, 0, P.w, 10 - k, X0, Y0 - 22 + k, P.w, 10 - k); x.globalAlpha = 1; }
  }

  // ---------- 島 ----------
  function isle(S, out, N, opt) {
    const has = k => N.critters.includes(k), b = opt.b, C = X.C, F = (u, v) => { const i = Math.round(u), j = Math.round(v); return i < 0 || j < 0 || i >= out.W || j >= out.H ? 0 : out.F[j * out.W + i]; };
    const facs = X.FAC_KEYS.filter(k => X.level(S, k)).map(k => X.rect(k, X.level(S, k))), sites = ['resort', 'yeshi'].filter(k => X.FAC[k] && !X.level(S, k) && !X.FAC[k].closed).map(k => X.rect(k, 5));   // 蓋好的、海上有浮標的工地
    const buy = new Set(), Wd = X.world(); (out.buyable || []).forEach(p => Wd.cells[p].forEach(q => buy.add(q))); const isBuy = (u, v) => buy.has(Math.floor(v / C) * X.GW + Math.floor(u / C));
    const act = {}, A = [], near = (q, r) => Object.values(act).some(o => o.at && Math.hypot(o.at[0] - q[0], o.at[1] - q[1]) < r);
    // 一塊夠大的海：不靠岸、離設施遠一點、不壓到能買的地；先找現在看得到的範圍
    const free = (u, v, w, h, soft) => { for (let p = -1; p <= 1; p += .5) for (let q = -1; q <= 1; q += .5) if (F(u + p * w, v + q * h) > .12 || (!soft && isBuy(u + p * w, v + q * h))) return false; return !facs.concat(sites).some(L => u > L.x - w - 8 && u < L.x + L.w + w + 8 && v > L.y - h - 8 && v < L.y + L.h + h + 14); };
    const sea = (w, h, view) => { for (const [R, n] of [[view, 160], [b, 500]]) { if (!R) continue; const x0 = Math.max(R.x, b.x - 10) + w + 4, x1 = Math.min(R.x + R.w, b.x + b.w + 10) - w - 4, y0 = Math.max(R.y, b.y - 70) + h + 16, y1 = Math.min(R.y + R.h, b.y + b.h + 70) - h - 6; if (x1 <= x0 || y1 <= y0) continue;
      for (const soft of [0, 1]) for (let k = 0; k < n; k++) { const q = [rnd(x0, x1), rnd(y0, y1)]; if (free(q[0], q[1], w, h, soft) && !near(q, 70)) return q; } } return null; };
    // 碼頭外面立兩根木樁給海鷗站（在碼頭的框外面：點碼頭還是碼頭，點木樁才是海鷗）
    const posts = []; { const lv = X.level(S, 'dock'), L = lv && has('gullPost') ? X.rect('dock', lv) : null; if (L) { const ok = (u, v) => F(u, v) < .3 && F(u, v - 8) < .3 && F(u - 6, v) < .3 && F(u + 6, v) < .3 && !facs.some(q => u > q.x - 9 && u < q.x + q.w + 9 && v > q.y - 4 && v < q.y + q.h + 18);
        for (const dx of [12, 16, 22, 30]) for (const t of [1.02, .9, .78, .62, .46]) for (const s of [0, 1]) { const q = [Math.round(s ? L.x + L.w + dx : L.x - dx), Math.round(L.y + L.h * t)]; if (posts.length < 2 && ok(...q) && !posts.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 26)) posts.push(q); }
        for (const t of [.1, .9, .3, .7]) { const q = [Math.round(L.x + L.w * t), Math.round(L.y + L.h + 20)]; if (posts.length < 2 && ok(...q) && !posts.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 26)) posts.push(q); } } }
    const post = (x, q, night) => { const P = (u, v, w, h, c) => { x.fillStyle = c; x.fillRect(q[0] + u, q[1] + v, w, h); }, k = night ? ['#1f2438', '#2a2f48', '#343a55'] : ['#5f4128', '#7f5a38', '#a57c50']; P(-4, 1, 9, 1, night ? 'rgba(150,175,220,.3)' : 'rgba(244,252,250,.6)'); P(-2, -6, 5, 8, k[1]); P(-2, -6, 1, 8, k[2]); P(2, -6, 1, 8, k[0]); P(-2, -7, 5, 1, N.snow > 0 && !night ? '#ffffff' : k[2]); };
    let t = 0, last = 0, still = !!opt.calm;
    const K = {
      gulls: { len: 0, start(v) { const R = v || b, y0 = Math.min(R.y, b.y) - 24, y1 = Math.max(R.y + R.h, b.y + b.h) + 60, s = Math.random() < .5 ? 1 : -1, cx = b.x + b.w / 2, w = b.w * rnd(.18, .42); return { a: [cx - s * w, y0], z: [cx + s * w, y1], dur: (y1 - y0) / 27, ph: rnd(0, 6), s }; },
        pos(o) { const u = o.t / o.dur, q = [o.a[0] + (o.z[0] - o.a[0]) * u + Math.sin(o.t * .42 + o.ph) * 16, o.a[1] + (o.z[1] - o.a[1]) * u]; return [[0, 0], [-24, -15], [26, -20]].map(([a, c], n) => [q[0] + a + Math.sin(o.t * .7 + n * 2) * 2, q[1] + c + Math.cos(o.t * .6 + n) * 2, n]); },
        over(x, o) { const L = K.gulls.pos(o), f = n => { const c = (o.t + n * 1.7) % 5.6; return c < 1.7 && Math.floor(c / .21) % 2 ? 'gullB' : 'gullA'; }; L.forEach(([a, c, n]) => put(x, im(f(n), { shade: 1 }), a + 8, c + 20)); L.forEach(([a, c, n]) => put(x, im(f(n)), a, c)); },
        hits(o) { return K.gulls.pos(o).map(([a, c]) => [a, c - 4, 11, 5]); }, rest: [22, 45] },
      dolphin: { start(v) { const wide = sea(66, 13, v), q = wide || sea(44, 13, v); return q && { at: q, n: wide ? 3 : 2, s: Math.random() < .5 ? 1 : -1, dur: wide ? 9.6 : 7 }; },
        jumps(o) { const L = []; for (let k = 0; k < o.n; k++) [[0, 0, 0], [.55, -15, 9]].forEach(([d, bx, by]) => { const u = (o.t - .4 - k * 2.6 - d) / 1.7; if (u >= 0 && u < 1) L.push([o.at[0] + o.s * ((k - (o.n - 1) / 2) * 38 + bx), o.at[1] + by, u]); }); return L; },
        under(x, o) { K.dolphin.jumps(o).sort((p, q) => p[1] - q[1]).forEach(([a, c, u]) => x.drawImage(dolphin(o.s > 0)[Math.floor(u * DN)], Math.round(a - DW / 2), Math.round(c - DY))); },
        hits(o) { return K.dolphin.jumps(o).map(([a, c]) => [a, c - 9, 15, 10]); }, rest: [16, 34] },
      whale: { start(v) { const q = sea(30, 17, v); return q && { at: q, s: Math.random() < .5 ? 1 : -1, dur: 19 }; },
        now(o) { const u = o.t < 3.4 ? ease(o.t / 3.4) : o.t > o.dur - 3.6 ? ease((o.dur - o.t) / 3.6) : 1, bob = u === 1 ? Math.sin((o.t - 3.4) * .9) * .05 - .05 : 0, sp = [4.2, 10.6].map(q => (o.t - q) / 2.6).find(q => q > 0 && q < 1) || 0; return [o.at[0] + o.s * (o.t - o.dur / 2) * .9, o.at[1] + 9, u + bob, sp]; },
        under(x, o) { const [a, c, u, sp] = K.whale.now(o); whale(x, a, c, u, sp, o.s > 0, o.t > o.dur / 2); }, hits(o) { const [a, c, u] = K.whale.now(o); return u > .2 ? [[a, c - 7, 22, 9]] : []; }, rest: [38, 70], calm: 8.5 },
      turtle: { start(v) { for (let k = 0; k < 12; k++) { const q = sea(24, 14, v); if (!q) return null; const th = rnd(-.45, .45), s = Math.random() < .5 ? 1 : -1, z = [q[0] + s * Math.cos(th) * 44, q[1] + Math.sin(th) * 44]; if ([.5, 1].every(u => free(q[0] + (z[0] - q[0]) * u, q[1] + (z[1] - q[1]) * u, 12, 9, 1))) return { at: q, z, s, dur: 24 }; } return null; },
        now(o) { const u = o.t / o.dur; return [o.at[0] + (o.z[0] - o.at[0]) * u, o.at[1] + (o.z[1] - o.at[1]) * u + Math.sin(o.t * .5) * 3, clamp(Math.min(o.t / 2.5, (o.dur - o.t) / 3))]; },
        under(x, o) { const [a, c, al] = K.turtle.now(o), g = o.t % 2.4; x.globalAlpha = al * .25; put(x, im('turtle', { flip: o.s < 0, shade: 1 }), a + 3, c + 12); x.globalAlpha = al * .92; put(x, im(g > 1.5 && g < 2.1 ? 'turtleB' : 'turtle', { flip: o.s < 0 }), a, c + 7); x.globalAlpha = 1; }, hits(o) { const [a, c, al] = K.turtle.now(o); return al > .3 ? [[a, c, 10, 8]] : []; }, rest: [30, 60], calm: 12 },
      gullPost: { start() { if (!posts.length) return null; const w = K.gullPost.was = K.gullPost.was == null ? Math.floor(Math.random() * posts.length) : (K.gullPost.was + 1) % posts.length, q = posts[w]; const fl = q[0] < (b.x + b.w / 2); return { at: q, fly: true, dur: rnd(26, 44), s: fl ? -1 : 1, first: !K.gullPost.n++ }; }, n: 0,
        now(o) { const T = 3.2, up = o.first && o.t < T ? 0 : o.t < T ? 1 - o.t / T : o.t > o.dur - T ? (o.t - o.dur + T) / T : 0; return [o.at[0] + o.s * up * up * 120, o.at[1] - 7 - Math.pow(up, 1.4) * 150, up]; },
        over(x, o) { const [a, c, u] = K.gullPost.now(o); if (u > .02) { const f = Math.floor(o.t / .19) % 2 ? 'gullB' : 'gullA'; x.globalAlpha = clamp(1 - u); put(x, im(f, { shade: 1 }), a + 8 * u, c + 4 + 34 * u); x.globalAlpha = 1; put(x, im(f), a, c + (u < .1 ? 0 : 3)); return; } const g = o.t % 9, hop = o.hop && o.t - o.hop < .5 ? Math.round(Math.sin((o.t - o.hop) / .5 * Math.PI) * 4) : 0; put(x, im('gullPost', { flip: (g > 5.5) !== (o.s < 0) }), a, c - hop); },
        hits(o) { const [a, c, u] = K.gullPost.now(o); return [[a, c - 6, u > .02 ? 11 : 7, 7]]; }, rest: [14, 28], calm: 8 },
    };
    // 第一次出現排開：一打開就有一隻在，其他的陸續來
    const first = { gullPost: 0, gulls: 2.5, turtle: 4, dolphin: 8, whale: 13 };
    Object.keys(K).forEach(k => { if (has(k)) A.push({ k, next: first[k] }); });
    function begin(a, v) { const o = K[a.k].start(v); if (!o) { a.next = t + 12; return; } o.t = 0; act[a.k] = o; }
    return {
      step(now, run, view, night) { const dt = last && run ? Math.min(.12, (now - last) / 1000) : 0; last = run ? now : 0; if (night) return;
        if (still) { A.forEach(a => { if (K[a.k].calm != null && !act[a.k] && a.next !== Infinity) { begin(a, view); if (act[a.k]) act[a.k].t = K[a.k].calm; a.next = Infinity; } }); return; }   // 減少動態效果：只留靜靜待著的
        t += dt; A.forEach(a => { const o = act[a.k]; if (o) { o.t += dt; if (o.t >= o.dur) { delete act[a.k]; a.next = t + rnd(...K[a.k].rest); } } });
        A.filter(a => !act[a.k] && t >= a.next).sort((p, q) => p.next - q.next).forEach(a => { if (Object.keys(act).length < MAX) begin(a, view); }); },
      under(x, night) { if (night) return; ['turtle', 'whale', 'dolphin'].forEach(k => act[k] && K[k].under(x, act[k])); },
      over(x, night) { posts.forEach(q => post(x, q, night)); if (night) return; ['gullPost', 'gulls'].forEach(k => act[k] && K[k].over(x, act[k])); },
      hit(wx, wy, s, tight) { let best = null, bd = 1e9; Object.keys(act).forEach(k => K[k].hits(act[k]).forEach(([a, c, w, h]) => { const g = tight ? 4 / s : 0, W = tight ? w + g : Math.max(w, 22 / s), H = tight ? h + g : Math.max(h, 22 / s), d = Math.hypot(wx - a, wy - c); if (Math.abs(wx - a) <= W && Math.abs(wy - c) <= H && d < bd) { bd = d; best = k; } })); return best; },
      tap(k) { const o = act[k]; if (k === 'gullPost' && o) o.hop = o.t; return say(k); },
      state: () => ({ t, act, posts, kinds: A.map(a => a.k) }),
      go(k, v) { const a = A.find(q => q.k === k); delete act[k]; if (a) begin(a, v); return !!act[k]; },   // 測試、出圖用
    };
  }
  const sayN = {}; function say(k) { const L = N0.LINES[k]; sayN[k] = sayN[k] == null ? Math.floor(Math.random() * L.length) : (sayN[k] + 1) % L.length; return L[sayN[k]]; }

  // ---------- 家門口（一倍座標，每一階一個一個挑的位置：不壓到門、信箱、小日記、客人的位子）----------
  // roof 海鷗停的地方、birds 麻雀落腳的兩處、crab 螃蟹來回走的一條線、lawn 草地上的點（蝴蝶停、螢火蟲飛）
  const AT = {
    1: { roof: [[126, 67], [84, 55]], birds: [[58, 84], [176, 113]], crab: [[26, 103], [58, 119]], lawn: [[40, 92], [66, 74], [98, 62], [54, 108], [188, 108], [168, 122], [142, 138], [38, 108]] },
    2: { roof: [[130, 59], [152, 70]], birds: [[78, 99], [34, 125]], crab: [[186, 146], [208, 135]], lawn: [[36, 122], [82, 92], [212, 118], [190, 142], [96, 160], [108, 158], [70, 104], [200, 136]] },
    3: { roof: [[134, 61], [196, 92]], birds: [[52, 120], [228, 158]], crab: [[34, 136], [60, 149]], lawn: [[40, 128], [66, 112], [92, 104], [136, 178], [166, 192], [232, 150], [250, 148], [104, 160]] },
    4: { roof: [[146, 62], [214, 95]], birds: [[92, 146], [280, 190]], crab: [[186, 206], [232, 190]], lawn: [[60, 158], [96, 140], [86, 186], [150, 208], [200, 200], [240, 190], [284, 182], [108, 184]] },
    5: { roof: [[165, 46], [126, 98]], birds: [[80, 134], [300, 168]], crab: [[238, 203], [266, 189]], lawn: [[60, 146], [96, 118], [60, 170], [118, 200], [244, 186], [290, 158], [306, 170], [210, 218]] },
    6: { roof: [[217, 91], [126, 134]], birds: [[80, 172], [302, 206]], crab: [[238, 241], [266, 227]], lawn: [[60, 184], [96, 158], [60, 208], [118, 238], [244, 224], [290, 198], [306, 208], [210, 256]] },
    7: { roof: [[278, 121], [180, 135]], birds: [[104, 222], [362, 238]], crab: [[298, 270], [326, 256]], lawn: [[60, 206], [150, 200], [170, 194], [120, 238], [300, 254], [350, 230], [366, 238], [270, 286]] },
    8: { roof: [[338, 121], [90, 193]], birds: [[186, 210], [422, 238]], crab: [[212, 276], [256, 298]], lawn: [[150, 204], [210, 200], [230, 194], [180, 238], [360, 254], [410, 230], [426, 238], [330, 286]] },
    9: { roof: [[398, 37], [150, 109]], birds: [[246, 126], [482, 154]], crab: [[272, 192], [316, 214]], lawn: [[210, 120], [270, 116], [290, 110], [130, 160], [420, 170], [470, 146], [486, 154], [390, 202]] },
    10: { roof: [[214, 39], [101, 82]], birds: [[34, 142], [250, 118]], crab: [[142, 194], [170, 180]], lawn: [[26, 140], [50, 160], [80, 178], [120, 184], [230, 100], [252, 120], [130, 190], [300, 62]] },
  };
  const PAD = 6;
  function door(lv, pic, N, opt) {
    const L = AT[lv] || AT[3], night = !!opt.night, still = !!opt.calm, W = pic.W, list = [], has = k => N.critters.includes(k), rim = N.snow > 0 ? '#a9b4bf' : '', lazy = N.weather === 'snow' ? 2.2 : 1;   // 下雪天冷，麻雀懶得動（那天家門口本來就比較吃手機）
    let host = null, z = 1, t = 0, on = true, dots = null;
    // 一隻一張小畫布，用位移搬；換了姿勢才重畫
    const body = k => { const el = mk(17 + PAD * 2, 12 + PAD * 2); el.style.cssText = 'position:absolute;left:0;top:0;display:none;image-rendering:pixelated;will-change:transform'; return { k, el, x: 0, y: 0, vis: false, id: '', pos: '' }; };
    const show = (c, k, x, y, o = {}) => { const id = k + (o.flip ? 1 : 0) + (o.flat ? 1 : 0) + (o.cut || 0); if (id !== c.id) { c.id = id; const g = c.el.getContext('2d'), m = im(k, { flip: o.flip, flat: o.flat, rim: o.rim || '' }); g.clearRect(0, 0, c.el.width, c.el.height); const a = Math.round((c.el.width - m.width) / 2), b = c.el.height - PAD - m.h0 - M; if (o.cut) g.drawImage(m, 0, 0, m.width, M + m.h0 - o.cut, a, b + o.cut, m.width, M + m.h0 - o.cut); else g.drawImage(m, a, b); }
      c.x = x; c.y = y; c.h = SPR[k].g.length; c.w = im(k).w0; if (!c.vis) { c.vis = true; c.el.style.display = 'block'; } place1(c); };
    const place1 = c => { const p = `translate3d(${(Math.round(c.x) - c.el.width / 2 + .5) * z}px,${(Math.round(c.y) - c.el.height + PAD + 1) * z}px,0)`; if (p !== c.pos) { c.pos = p; c.el.style.transform = p; } };
    const hide = c => { if (c.vis) { c.vis = false; c.el.style.display = 'none'; } };
    const fly = (c, a, b, u, up, dn, sp) => { const e = u, x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e - Math.sin(u * Math.PI) * 6; show(c, Math.floor(t / sp) % 2 ? up : dn, x, y, { flip: b[0] > a[0] }); };
    const outOf = p => [p[0] < W / 2 ? -14 : W + 14, Math.max(4, p[1] - 70 - Math.random() * 40)];
    const A = [];   // 每一種：{ k, on, next, start(), step(dt) → false 就是走了, list }
    if (!night) {
      if (has('gullRoof')) { const c = body('gullRoof'); list.push(c); let at = null, was = null, ph = 0, q = 0, T = 0, far = null, n = 0; const o = { k: 'gullRoof', next: 0, rest: [12, 26], start() { was = was == null ? Math.floor(Math.random() * L.roof.length) : (was + 1) % L.roof.length; at = L.roof[was]; far = outOf(at); ph = n++ ? 0 : 1; q = 0; T = rnd(18, 32); o.hop = 0; },
          step(dt) { q += dt; if (ph === 0) { if (q < 3) { fly(c, far, at, ease(q / 3), 'gullUp', 'gullDn', .2); return true; } ph = 1; q = 0; } if (ph === 1) { const g = q % 11, hp = o.hop > 0 ? Math.round(Math.sin(o.hop / .5 * Math.PI) * 4) : 0; o.hop = Math.max(0, o.hop - dt); show(c, 'gullRoof', at[0] + (g > 7 && g < 9 ? 1 : 0), at[1] - hp, { flip: g > 5, rim }); if (q < T) return true; ph = 2; q = 0; far = outOf(at); } if (q < 3) { fly(c, at, far, Math.pow(q / 3, 1.5), 'gullUp', 'gullDn', .2); return true; } hide(c); return false; }, tap() { if (ph === 1) o.hop = .5; }, still() { o.start(); show(c, 'gullRoof', at[0], at[1], { rim }); } }; A.push(o); }
      if (has('sparrow')) { const cs = [body('sparrow'), body('sparrow')]; list.push(...cs); let was = null, B = [], T = 0, q = 0, go = 0, far = null, home = null; const o = { k: 'sparrow', next: 1.5, rest: [10, 22], start() { was = was == null ? Math.floor(Math.random() * L.birds.length) : (was + 1) % L.birds.length; home = L.birds[was]; far = outOf(home); q = 0; go = 0; T = rnd(13, 21); B = cs.map((c, k) => ({ c, hx: home[0] + (k ? 9 : -5), x: home[0] + (k ? 9 : -5), y: home[1] + (k ? -3 : 1), f: !!k, w: rnd(.4, 1.4), h: 0, p: 0, late: k * .35 })); },
          step(dt) { q += dt; let any = false; B.forEach(s => { const a = q - s.late, pt = [s.x, s.y]; if (a < 0) { any = true; return; } if (a < 1.5) { fly(s.c, [far[0], far[1]], pt, ease(a / 1.5), 'sparrowUp', 'sparrowDn', .12); any = true; return; }
              if (!go && q > T) go = q; if (go) { const u = (q - go - s.late) / 1.3; if (u >= 0) { if (!s.far) s.far = outOf(pt); if (u >= 1) { hide(s.c); return; } any = true; fly(s.c, pt, s.far, Math.pow(u, 1.3), 'sparrowUp', 'sparrowDn', .12); return; } }
              any = true; s.w -= dt; if (s.h > 0) { s.h -= dt; s.x += (s.f ? 1 : -1) * 14 * dt; } else if (s.p > 0) s.p -= dt; else if (s.w <= 0) { s.w = rnd(.7, 2.2) * lazy; if (Math.random() < .55) { if (Math.random() < .35) s.f = !s.f; if (Math.abs(s.x + (s.f ? 6 : -6) - s.hx) > 5) s.f = s.x < s.hx; s.h = .44; } else s.p = .5; }   // 跳兩下，或低頭啄
              show(s.c, 'sparrow', s.x, s.y - (s.h > 0 ? Math.round(Math.abs(Math.sin(s.h / .22 * Math.PI)) * 3) : s.p > 0 && Math.floor(s.p / .13) % 2 ? -1 : 0), { flip: s.f, flat: s.h <= 0, rim }); }); return any; },
          tap() { if (!go && q > 1.9) go = q; }, still() { o.start(); B.forEach(s => show(s.c, 'sparrow', s.x, s.y, { flip: s.f, flat: true, rim })); } }; A.push(o); }
      if (has('crab')) { const c = body('crab'), [p, e] = L.crab, D = Math.hypot(e[0] - p[0], e[1] - p[1]); list.push(c); let u = 0, dir = 1, w = 0, q = 0, T = 0, ph = 0, up = 0; const o = { k: 'crab', next: 5, rest: [12, 26], start() { u = Math.random() < .5 ? 0 : 1; dir = u ? -1 : 1; ph = 0; q = 0; w = rnd(2, 4); T = rnd(20, 32); up = 0; },
          step(dt) { q += dt; const pos = () => [p[0] + (e[0] - p[0]) * u, p[1] + (e[1] - p[1]) * u]; if (ph !== 1) { const s = ph ? q / .9 : 1 - q / .9; if (q >= .9) { q = 0; if (ph) { hide(c); return false; } ph = 1; } else { show(c, 'crab', ...pos(), { cut: Math.max(1, Math.min(8, Math.round(s * 9))) }); return true; } }
            w -= dt; up = Math.max(0, up - dt); if (w <= 0) { if (dir) { dir = 0; w = rnd(.8, 2.4); if (Math.random() < .4) up = .9; } else { dir = q > T ? (u > .5 ? 1 : -1) : Math.random() < .5 ? 1 : -1; w = q > T ? 9 : rnd(1.6, 4.2); } }
            if (dir && !up) { u += dir * 6 * dt / D; if (u <= 0 || u >= 1) { u = clamp(u); if (q > T) { ph = 2; q = 0; return true; } dir = -dir; } } show(c, up ? (Math.floor(up / .22) % 2 ? 'crabUp' : 'crab') : dir ? (Math.floor(q / .16) % 2 ? 'crabB' : 'crab') : 'crab', ...pos(), { flat: true }); return true; },   // 橫著走幾步、停一下、有時候舉一下鉗子
          tap() { if (ph === 1) up = 1.1; }, still() { show(c, 'crab', (p[0] + e[0]) / 2, (p[1] + e[1]) / 2, { flat: true }); } }; A.push(o); }
      if (has('butterfly')) { const c = body('butterfly'), m = pic.spots && pic.spots.mail, stops = L.lawn.map(q => [q[0], q[1] - 5]); list.push(c); let at = null, to = null, q = 0, D = 1, n = 0, rest = 0, end = 0; const next = () => { const r = n++; end = 0; if (r === 4 && m) to = [m[0] + m[2] / 2, m[1] + 1]; else if (r >= 5) { to = outOf(at); end = 1; } else { const c2 = stops.filter(s => Math.hypot(s[0] - at[0], s[1] - at[1]) > 14).sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1])); to = pick(c2.slice(0, 4)); } D = Math.hypot(to[0] - at[0], to[1] - at[1]) / 15; q = 0; };
        const o = { k: 'butterfly', next: 2.5, rest: [10, 20], start() { const f = pick(stops); at = outOf(f); at[1] = Math.max(8, f[1] - 40); n = 0; rest = 0; next(); },
          step(dt) { if (rest > 0) { rest -= dt; show(c, Math.floor(t / .55) % 2 ? 'butterflyB' : 'butterflyA', at[0], at[1]); if (rest <= 0) next(); return true; } q += dt; const u = Math.min(1, q / D), e = u; show(c, Math.floor(t / .13) % 2 ? 'butterflyB' : 'butterflyA', at[0] + (to[0] - at[0]) * e + Math.sin(q * 2.1) * 4 * Math.sin(u * Math.PI), at[1] + (to[1] - at[1]) * e + Math.sin(q * 3.7) * 4 * Math.sin(u * Math.PI)); if (u >= 1) { if (end) { hide(c); return false; } at = to; rest = n === 5 ? 7 : rnd(1.6, 4); } return true; },   // 一朵一朵聞過去，最後停在信箱上，再飛走
          tap() { if (rest > 0) rest = .01; }, still() { show(c, 'butterflyA', stops[1][0], stops[1][1]); } }; A.push(o); }
    } else if (has('firefly')) {   // 螢火蟲：慢慢亮、慢慢暗，暗的時候換個地方再亮（瀏覽器自己的動畫）
      dots = Array.from({ length: 10 }, (_, k) => { const el = mk(10, 10), g = el.getContext('2d'); N0.fireflies(g, () => [4, 4], 3, 2); g.fillStyle = 'rgba(224,246,130,.4)'; el.style.cssText = 'position:absolute;left:0;top:0;image-rendering:pixelated;opacity:0'; const q = [0, 1, 2].map(n => { const s = L.lawn[(k * 3 + n * 5) % L.lawn.length]; return [s[0] + (hash(k, n + 5) - .5) * 26, s[1] - 4 - hash(n, k + 9) * 18]; }); return { el, q, an: null, T: 5200 + hash(k, 3) * 3600, d: hash(3, k) }; });
    }
    let live = 0;
    return {
      place(h, scale) { host = h; z = scale; list.forEach(c => { c.el.style.width = c.el.width * z + 'px'; c.el.style.height = c.el.height * z + 'px'; c.pos = ''; h.appendChild(c.el); if (c.vis) place1(c); });
        if (dots) dots.forEach((d, k) => { d.el.style.width = d.el.style.height = 10 * z + 'px'; h.appendChild(d.el); const at = (p, dx = 0, dy = 0) => `translate3d(${(p[0] + dx - 5) * z}px,${(p[1] + dy - 5) * z}px,0)`; if (d.an) d.an.cancel(); if (still || !d.el.animate) { d.el.style.opacity = k % 3 ? .9 : .4; d.el.style.transform = at(d.q[0]); return; }
          const F = []; d.q.forEach((p, n) => { const s = n / 3, a = hash(k, n) * 8 - 4; F.push({ offset: s, opacity: 0, transform: at(p) }, { offset: s + .1, opacity: .95, transform: at(p, a * .3, -1) }, { offset: s + .2, opacity: .7, transform: at(p, a * .7, -3) }, { offset: s + .3, opacity: 0, transform: at(p, a, -4) }, { offset: Math.min(1, s + .3332), opacity: 0, transform: at(p, a, -4) }); });
          d.an = d.el.animate(F, { duration: d.T * 3, delay: -d.d * d.T * 3, iterations: Infinity }); if (!on) d.an.pause(); });
        if (still && !live) { live = 1; A.slice(0, MAX).forEach(a => a.still()); } },
      tick(ms) { if (still || night) return; const dt = Math.min(.25, ms / 1000); t += dt; A.forEach(a => { if (a.on) { if (!a.step(dt)) { a.on = false; a.next = t + rnd(...a.rest); } } });
        A.filter(a => !a.on && t >= a.next).sort((p, q) => p.next - q.next).forEach(a => { if (A.filter(q => q.on).length < MAX) { a.on = true; a.start(); a.step(0); } }); },
      run(v) { if (v === on) return; on = v; if (dots) dots.forEach(d => d.an && (v ? d.an.play() : d.an.pause())); },
      needTick: () => !still && !night && A.length > 0,
      hit(px, py, s) { let best = null, bd = 1e9; const r = 22 / s; list.forEach(c => { if (!c.vis) return; const d = Math.hypot(px - c.x, py - (c.y - c.h / 2)); if (d < Math.max(r, c.w / 2 + 2) && d < bd) { bd = d; best = c.k; } });
        if (!best && dots && host) { const b = host.getBoundingClientRect(); dots.forEach(d => { if (+getComputedStyle(d.el).opacity < .25) return; const e = d.el.getBoundingClientRect(), dd = Math.hypot(px * s - (e.left + e.width / 2 - b.left), py * s - (e.top + e.height / 2 - b.top)); if (dd < 20) best = 'firefly'; }); } return best; },
      tap(k) { const a = A.find(q => q.k === k); if (a && a.on && a.tap) a.tap(); return say(k); },
      off() { list.forEach(c => c.el.remove()); if (dots) dots.forEach(d => { if (d.an) d.an.cancel(); d.el.remove(); }); },
      state: () => ({ t, A, list, dots }), go(k) { A.forEach(a => { a.on = a.k === k; if (a.on) a.start(); else { a.next = 1e9; } }); list.forEach(c => c.k !== k && hide(c)); },
    };
  }
  root.XiaodaoCritters = { isle, door, AT, im, whale, dolphin, EX };
})(window);
