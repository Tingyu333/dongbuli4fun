// 我的小島：合照（2026-12-26，開關 PHOTO_ON）。按相機才載；姿勢在 xiaodao-pose.js，畫小人在 xiaodao-avatar.js
//   照片只存在玩家自己的手機：不上傳、不存檔、不碰錢。存圖一律走 SaveImg（LINE 裡會放大讓人長按）
//   XiaodaoPhoto.open(host)。host：{ kind 'room'／'door', people: [{ who, wear, name }]（自己排第一個；沒照過鏡子就沒有自己）, dark(ctx, 寬, 高, 燈) 停電的晚上把照片變暗、words 換一組字、pose0 一開始的姿勢、hint／back／nomeSay 換掉海邊那幾句（賞櫻用）、關掉以後 host.took 是有沒有拍, nome 還沒照過鏡子, mirror() 去照鏡子（朋友家沒有）, scene() 回要拍的畫面, family() 去拍全家福（自己家才有）, place 島名, visit 在朋友家（照片下面印入鏡的人的名字）, night, calm, now(), toast, closed() }
//     weekly() 有給的話，快門旁邊多一顆「登上週刊」（島主週刊，2026-12-26）
//     scene()（屋裡）：{ cv, A 走動那一層, free(x, y), w, h, at 人原本站哪, stairs 樓梯佔的 [x, y, 寬, 高] }；（家門口、海邊）：{ cv, foot 站的地方, move(x, y) 點這裡可以站到哪、person(…) 自己畫小人（海邊用，顏色跟著黃昏、晚上） }，都是一倍，放大在這裡做
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, RI = root.XiaodaoIso, PW = 984, PH = 1104, M = 48, BOT = 240, OW = PW + M * 2, OH = M + PH + BOT;   // 照片裡面、白邊、下緣；整張 1080 × 1392
  const LEVELS = { room: [2, 3, 4, 6, 8, 12], door: [2, 3, 4, 6, 8], beach: [3, 4, 6, 8, 12], hanami: [3, 4, 6, 8, 12] };   // 一顆放大幾倍：都是整數，才不會糊
  // 照片下緣的字（文組妹妹 2026-12-26 給的）：看照片裡有誰才出現
  const WORDS = { friend: ['難得到齊，先拍再說', '說好自然一點，就變這樣了', '這張誰都不准先傳', '朋友是真的，姿勢是硬擺的'], solo: ['一個人拍，構圖比較好喬', '本人比較會動', '背景很努力，我負責在場', '存起來，以後再笑自己'], pet: ['牠只答應拍一張', '主角是牠，我是來撐場的', '拍完牠就走了，很有效率', '牠沒有同意，但也沒有走'] };
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }, esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const hex = c => { const n = parseInt(c.slice(1, 7), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  function sprite(px, w, h, ox, oy, night) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); px.forEach(([a, b, q]) => { const x = a + ox, y = b + oy; if (x < 0 || y < 0 || x >= w || y >= h) return; g.fillStyle = q; g.fillRect(x, y, 1, 1); }); if (night) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,22,58,.3)'; g.fillRect(0, 0, w, h); } return c; }

  let U = null;
  function css() {
    if (document.getElementById('phCss')) return; const s = el('style'); s.id = 'phCss'; const SA = "'Noto Sans TC',sans-serif", SE = "'Noto Serif TC',serif";
    s.textContent = `
#photo{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;background:#2c241e;color:#efe4cf;font-family:${SA};touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;padding:calc(6px + env(safe-area-inset-top)) 0 calc(8px + env(safe-area-inset-bottom))}
#photo *{box-sizing:border-box}
#photo .pb{position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px;min-height:44px}
#photo .pb b{position:absolute;left:0;right:0;text-align:center;pointer-events:none;padding-left:.3em;font:500 16px ${SE};letter-spacing:.3em;color:#f3ead8}
#photo button{font-family:${SA};touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}
#photo .pl{min-width:76px;min-height:40px;border:1px solid rgba(239,228,207,.35);border-radius:999px;background:transparent;color:#efe4cf;font-size:12.5px;letter-spacing:.08em}
#photo .ps{position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center}
#photo .pf{position:relative;background:#fcfaf8;box-shadow:0 10px 34px rgba(0,0,0,.45);border-radius:2px}
#photo .pf canvas{display:block;width:100%;height:100%;border-radius:2px}
#photo .pz{display:flex;gap:8px}
#photo .pz button{width:44px;height:44px;border-radius:50%;border:1px solid rgba(243,234,216,.4);background:transparent;color:#f3ead8;font-size:20px;line-height:1;padding:0}
#photo .pz button:disabled{opacity:.3}
#photo .pc{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font:500 96px ${SE};color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.55);z-index:3}
#photo .pw{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:4}
#photo .pw.fl{animation:phw .5s ease-out}@keyframes phw{0%{opacity:.92}100%{opacity:0}}
#photo .ph{margin:0;padding:2px 14px 0;text-align:center;font-size:12px;letter-spacing:.06em;color:#c9b9a0;min-height:20px}
#photo .pt{display:flex;gap:6px;justify-content:center;padding:6px 12px 0}
#photo .pt button{min-height:36px;padding:0 14px;border-radius:999px;border:1px solid rgba(239,228,207,.3);background:transparent;color:#efe4cf;font-size:12.5px;letter-spacing:.06em;max-width:40vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#photo .pt button.on{background:rgba(239,228,207,.92);color:#2c241e}
#photo .pr{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;touch-action:pan-x;scrollbar-width:none}#photo .pr::-webkit-scrollbar{display:none}
#photo .more{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}
#photo .pr button{flex:none;width:74px;padding:4px 0 6px;border:1px solid rgba(239,228,207,.22);border-radius:6px;background:rgba(239,228,207,.08);color:#efe4cf;font-size:11.5px;letter-spacing:.02em}
#photo .pr.two button{width:82px}
#photo .pr button.on{background:#e9dfcb;color:#2c241e;border-color:#e9dfcb}
#photo .pr canvas{display:block;margin:0 auto 2px;width:58px;height:56px;image-rendering:pixelated}
#photo .go{display:block;margin:2px auto 0;width:64px;height:64px;border-radius:50%;border:4px solid #efe4cf;background:#b33a2f;box-shadow:inset 0 0 0 3px #2c241e;color:transparent;font-size:0}
#photo .go:disabled{opacity:.45}
#photo .gw{position:relative}
#photo .wk{position:absolute;right:14px;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:6px;min-height:44px;padding:0 11px;border-radius:999px;border:1px solid rgba(239,228,207,.4);background:transparent;color:#efe4cf;font-size:12.5px;letter-spacing:.04em;white-space:nowrap}
#photo .wk svg{width:13.5px;height:16.5px}
#photo .wd{display:flex;gap:6px;overflow-x:auto;padding:8px 12px 0;touch-action:pan-x;scrollbar-width:none}#photo .wd::-webkit-scrollbar{display:none}
#photo .wd button{flex:none;height:36px;white-space:nowrap;padding:0 11px;border-radius:999px;border:1px solid rgba(239,228,207,.3);background:transparent;color:#efe4cf;font:13px ${SE};letter-spacing:.03em}
#photo .wd button.on{background:rgba(239,228,207,.92);color:#2c241e}
#photo .pe{display:flex;gap:8px;padding:10px 14px 0}
#photo .pe button{flex:1;min-height:48px;border:1px solid rgba(239,228,207,.45);background:transparent;color:#efe4cf;font-size:13.5px;letter-spacing:.16em}
#photo .pe .main{flex:1.6;background:#efe4cf;color:#2c241e;border-color:#efe4cf}
#photo .ph button{display:inline-block;min-height:44px;margin:4px 0 0 10px;padding:0 16px;border-radius:999px;border:0;background:#efe4cf;color:#2c241e;font-size:13px;letter-spacing:.08em}
#photo [hidden]{display:none!important}`; document.head.appendChild(s);
  }

  function open(host) {
    if (U) return; css(); const P = root.XiaodaoPose, A9 = root.XiaodaoAvatar, ppl = host.people || [], two = ppl.length > 1, sea = host.kind === 'beach' || host.kind === 'hanami', door = host.kind === 'door' || sea, LV = LEVELS[host.kind], sc = host.scene(), A = sc.A || null, cv = sc.cv, SW = cv.width, SH = cv.height, box = el('div'), day = Math.floor((host.now() / 3600e3 + 8) / 24);
    const inHut = w => w.act === 'hide', cats = A ? (A.pets || []).filter(w => w.sp === 'cat').sort((a, b) => inHut(a) - inHut(b)) : [], all = A ? (A.pets || []).slice() : [];
    const G = { pose: ppl.map(() => 'stand'), flip: ppl.map(() => 0), duo: '', tab: two ? 'duo' : 0, cat: 0, c: null, k: 0, x: 0, y: 0, busy: false, shot: null, word: null, tms: [] };
    if (two) G.pose = ['ya', 'stand']; else if (host.dark && ppl.length) G.pose = ['torch']; else if (host.pose0) G.pose = ppl.map(() => host.pose0);   // 停電的晚上：預設手電筒往上照
    const base = door ? cv : null, bg = cv.getContext('2d').getImageData(0, 0, 1, 1).data, BG = bg[3] ? `rgb(${bg[0]},${bg[1]},${bg[2]})` : host.night ? '#2b2836' : '#e6ddd0', view = document.createElement('canvas'); view.width = SW; view.height = SH; const vx = view.getContext('2d');
    if (A) A.still = true;

    // ---------- 站哪裡 ----------
    const gap = () => !two ? 0 : host.catday ? 34 : G.duo ? P.DUO.find(q => q[0] === G.duo)[2] : G.pose.includes('flop') ? 34 : G.pose.some(k => k === 'jump' || k === 'heart' || k === 'floor' || k === 'ya') ? 25 : 21;
    const offs = () => { const d = gap() / 48; return two ? [[-d, d], [d, -d]] : [[0, 0]]; };   // 畫面上一左一右、一樣高
    const taken = (x, y) => (A.walkers || []).concat(all.filter(w => w !== hugCat() && !(w.z > 8))).some(w => Math.floor(w.i) === x && Math.floor(w.j) === y);
    // 躺在日光墊上的也算佔著（墊子不佔格子，不然人會站到牠身上，2026-12-26）；在牆上走道的不算
    const stair = (x, y) => (sc.stairs || []).some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
    function spots(want) {   // 空位照好壞排：離 want 近、前面不會被擋住；身後兩格有樓梯的往後排
      const L = [], ok = (i, j) => { const x = Math.floor(i), y = Math.floor(j); return x >= 0 && y >= 0 && x < sc.w && y < sc.h && sc.free(x, y) && !taken(x, y); }, O = offs(), h = two ? 0 : .5;
      for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) { const i = x + (two ? 1 : h), j = y + (two ? 1 : h); if (!O.every(([a, b]) => ok(i + a, j + b)) || bossOf() && !ok(i + CAT_AT, j + CAT_AT)) continue; let n = Math.hypot(i - want[0], j - want[1]); if (bossOf() && all.concat(A.walkers || []).some(w => !w.boss && !(w.z > 8) && Math.hypot(w.i - i - CAT_AT, w.j - j - CAT_AT) < 1.5)) n += 6; if (bossOf()) (A.walkers || []).forEach(w => { const x = Math.abs((w.i - w.j) - (i - j)), y = (i + j) - (w.i + w.j); if (x < 2.3 && y > -2 && y < 5) n += (2.3 - x) * 3 + (5 - y) * .4; }); if (bossOf()) [[-1, -1], [-1, 0], [0, -1]].forEach(([p, q]) => { const u = Math.floor(i) + p, v = Math.floor(j) + q; if (u >= 0 && v >= 0 && !sc.free(u, v)) n += 1.6; }); for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (Math.floor(i) + p < sc.w && Math.floor(j) + q < sc.h && !(Math.floor(i) + p >= 0 && Math.floor(j) + q >= 0 && sc.free(Math.floor(i) + p, Math.floor(j) + q))) n += .3; O.forEach(([a, b]) => { const u = Math.floor(i + a), v = Math.floor(j + b); if (u >= sc.w - 1 || v >= sc.h - 1) n += 3; if ([[1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 1], [1, 2], [2, 2]].some(([p, q]) => stair(u - p, v - q))) n += 6; [[1, 1, 2.2], [1, 0, 1.4], [0, 1, 1.4], [2, 2, 1.8], [2, 1, 1.2], [1, 2, 1.2], [3, 3, .8]].forEach(([p, q, c]) => { if (u + p < sc.w && v + q < sc.h && !sc.free(u + p, v + q)) n += c; }); }); L.push([n, i, j]); }
      return L.sort((a, b) => a[0] - b[0]).map(q => q.slice(1)); }
    const spot = want => spots(want)[0] || null;
    function clear(want) {   // 一打開站哪裡：照順序真的畫一次，看人有沒有被家具擋住，露出九成五以上就站那裡
      const g = cv.getContext('2d', { willReadFrequently: true }), L = spots(want).slice(0, 30), ask = layers(), all0 = ask.reduce((a, [n, o]) => a + A9.pixels(ppl[n].who, ppl[n].wear, o).length, 0), O = offs(); let top = null, most = -1; A.me = []; A.frame(g, 0); const base = document.createElement('canvas'); base.width = SW; base.height = SH; const bx = base.getContext('2d', { willReadFrequently: true }); bx.drawImage(cv, 0, 0);
      for (const c of L) { G.c = c; body(O); A.frame(g, 0); const [a, b] = A.iso(c[0], c[1], 0), x = Math.max(0, Math.round(a) - 40), y = Math.max(0, Math.round(b) - 52), w = Math.min(80, SW - x), h = Math.min(56, SH - y); if (w < 1 || h < 1) continue; const p = g.getImageData(x, y, w, h).data, q = bx.getImageData(x, y, w, h).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] !== q[i] || p[i + 1] !== q[i + 1] || p[i + 2] !== q[i + 2]) n++; if (n > most) { most = n; top = c; } if (n >= all0 * .95) return c; }
      return top; }
    // 貓當家（host.catday，2026-12-26）：坐主位的那隻搬到人的正前方，坐在紅坐墊上
    const CD = host.catday && root.XiaodaoCatday, bossOf = () => CD && A ? all.find(w => w.boss) || null : null, cen = () => { const b = bossOf(); return b && b !== hugCat() && G.c ? b : null; }, CAT_AT = two ? .3 : .62;
    const hugCat = () => cats.length && ppl.some((_, n) => G.pose[n] === 'hug' && !G.duo) ? cats[G.cat % cats.length] : null;

    // ---------- 畫 ----------
    function layers() {   // [[第幾位, 選項], ...]，照順序疊
      if (!ppl.length) return []; if (two && G.duo) return P.duo(G.duo, ppl[0].who, ppl[1].who); const h = hugCat();
      return ppl.map((p, n) => { const d = (two ? n ? 0 : 1 : 0) ^ G.flip[n], k = G.pose[n]; return [n, P.opt(k, d, k === 'hug' ? { pet: h ? h.key : '' } : {}, p.wear)]; }); }
    const body = O => { A.me = layers().map(([n, o], z) => ({ me: true, i: G.c[0] + O[n][0], j: G.c[1] + O[n][1], z: 0, over: z * .01, who: ppl[n].who, wear: ppl[n].wear, photo: { zz: [], wear: ppl[n].wear, ...o } })); };
    function paint() {
      if (A) { if (ppl.length && !G.c) { const m = [sc.w * .45, sc.h * .45], w = sc.at ? [m[0] * .65 + sc.at[0] * .35, m[1] * .65 + sc.at[1] * .35] : m; G.c = clear(w) || w; } const h = hugCat(), b = cen(); A.pets = all.filter(w => w !== h && w !== b); if (b) A.pets.push({ pet: true, photoCat: true, t: b.t, key: b.key, sp: 'cat', i: G.c[0] + CAT_AT, j: G.c[1] + CAT_AT, z: 3, dir: 0, ph: 1, act: 'sit', sayT: 0, path: [], move: null, spot: null, claims: [], under: CD.CUSHION }); body(offs()); A.frame(cv.getContext('2d'), 0); vx.clearRect(0, 0, SW, SH); vx.drawImage(cv, 0, 0); }
      else { vx.clearRect(0, 0, SW, SH); vx.drawImage(cv, 0, 0); if (ppl.length && sc.foot) { const g = gap(); layers().forEach(([n, o]) => { const x = Math.round(sc.foot[0] + (two ? (n - .5) * g : 0)), y = Math.round(sc.foot[1]); if (sc.person) return sc.person(vx, ppl[n].who, ppl[n].wear, o, x, y); vx.fillStyle = 'rgba(30,36,40,.24)'; for (let v = -1; v <= 1; v++) vx.fillRect(x - 6 + Math.abs(v) * 2, y + v, 13 - Math.abs(v) * 4, 1); vx.drawImage(sprite(A9.pixels(ppl[n].who, ppl[n].wear, o), 90, 80, 45, 70, host.night), x - 45, y - 70); }); } }
      if (CD && !A && sc.foot && host.catday.key) { const f = [Math.round(sc.foot[0]), Math.round(sc.foot[1]) + 7]; vx.drawImage(sprite(CD.CUSHION, 60, 40, 30, 20, host.night), f[0] - 30, f[1] - 17); vx.drawImage(sprite(root.XiaodaoPets.pixels(host.catday.key, { act: 'sit', f: 0, dir: 0 }), 60, 50, 30, 40, host.night), f[0] - 30, f[1] - 40); }
      if (host.dark) { const at = ppl.map((_, n) => { const [a, b] = A ? A.iso(G.c[0] + offs()[n][0], G.c[1] + offs()[n][1], 0) : sc.foot; return { x: a, y: b - (G.pose[n] === 'torch' ? 27 : 22), r: G.pose[n] === 'torch' ? 34 : 42 }; }); host.dark(vx, SW, SH, at.length ? at : [{ x: SW / 2, y: SH * .6, r: 60 }]); }
      show(); }
    const mid = () => { if (sc.mid) return sc.mid.slice(); if (door && sc.foot && ppl.length) return [sc.foot[0], sc.foot[1] - (host.kind === 'hanami' ? 62 : sea ? 52 : 22)]; if (A && G.c) { const [a, b] = A.iso(G.c[0], G.c[1], 0); return [a, b - 22]; } return [SW / 2, SH / 2]; }, aim = () => { [G.x, G.y] = mid(); if (CD && A && G.c) { const w2 = PW / G.k / 2, h2 = PH / G.k / 2, foot = A.iso(G.c[0] + CAT_AT, G.c[1] + CAT_AT, 0)[1] + 7, low = foot - h2; let y = G.y; (A.walkers || []).forEach(w => { const [a, b] = A.iso(w.i, w.j, 0); if (Math.abs(a - G.x) < w2 + 6 && b > G.y - h2 + 4) y = Math.min(y, b - 38 + h2); }); G.cut = y < low; G.y = Math.max(Math.min(G.y, low), y); } };   // 貓當家：後面雇員的頭要在框裡，坐墊也不能切掉   // 人的正中間（腳往上 22 顆）
    const inn = () => { const x0 = G.x - PW / G.k / 2, y0 = G.y - PH / G.k / 2, O = offs(); return ppl.filter((_, n) => { const [a, b] = A ? A.iso(G.c[0] + O[n][0], G.c[1] + O[n][1], 0) : [sc.foot[0] + (two ? (n - .5) * gap() : 0), sc.foot[1]]; return a > x0 && a < x0 + PW / G.k && b - 22 > y0 && b - 22 < y0 + PH / G.k; }); };   // 真的在照片裡的人（拖到外面的不算）
    const clamp = () => { G.x = Math.max(0, Math.min(SW, G.x)); G.y = Math.max(0, Math.min(SH, G.y)); };
    // 照片：out 是 2d 畫布；預覽、存檔同一支，看到什麼就存什麼
    function photo(g, word) {
      g.fillStyle = '#fcfaf8'; g.fillRect(0, 0, OW, OH); g.fillStyle = BG; g.fillRect(M, M, PW, PH); g.save(); g.beginPath(); g.rect(M, M, PW, PH); g.clip(); g.imageSmoothingEnabled = false; const k = G.k, x0 = Math.round(G.x - PW / k / 2), y0 = Math.round(G.y - PH / k / 2); g.drawImage(G.shot || view, M - x0 * k, M - y0 * k, SW * k, SH * k); g.restore();
      const SE = '"Noto Serif TC", serif', SA = '"Noto Sans TC", sans-serif', fit = (t, n, w, f, W) => { do { g.font = `${W} ${n}px ${f}`; n -= 1; } while (g.measureText(t).width > w && n > 16); }; g.textBaseline = 'middle'; g.textAlign = 'center'; const y1 = M + PH, cx = OW / 2, d = new Date(host.now() + 8 * 3600e3), date = `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`;
      if (word) { g.fillStyle = '#2c2c2c'; fit(word, 46, PW - 40, SE, 500); g.fillText(word, cx, y1 + 76); }
      const t = `${date}・${host.place}`; g.fillStyle = '#6f665c'; fit(t, 28, PW - 60, SA, 400); g.fillText(t, cx, y1 + (word ? 140 : 92)); const names = host.visit ? inn().map(p => p.name).reverse().join('和') : ''; if (names) { fit(names, 27, PW - 280, SA, 400); g.fillText(names, cx, y1 + (word ? 188 : 142)); }
      g.textAlign = 'right'; g.fillStyle = '#b33a2f'; g.font = `500 26px ${SE}`; g.fillText('丼步喱', OW - M - 4, OH - 34); }
    const pcv = document.createElement('canvas'); pcv.width = OW; pcv.height = OH; pcv.setAttribute('role', 'img'); pcv.setAttribute('aria-label', '取景的畫面');
    const show = () => { clamp(); photo(pcv.getContext('2d'), G.shot ? G.word : ''); box.querySelector('[data-z="1"]').disabled = G.k >= LV[LV.length - 1]; box.querySelector('[data-z="-1"]').disabled = G.k <= LV[0]; };
    const zoom = d => { const i = LV.indexOf(G.k) + d; if (i < 0 || i >= LV.length || G.shot) return; G.k = LV[i]; show(); };

    // ---------- 畫面 ----------
    box.id = 'photo'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '合照');
    box.innerHTML = `<div class="pb"><button type="button" class="pl" data-x>← 不拍了</button><b>合照</b><div class="pz"><button type="button" data-z="-1" aria-label="縮小">－</button><button type="button" data-z="1" aria-label="放大">＋</button></div></div><div class="ps"><div class="pf"><div class="pw"></div><div class="pc" aria-live="assertive"></div></div></div>
<div data-a><p class="ph"></p><div class="pt"></div><div class="pr"></div><div class="gw"><button type="button" class="go" aria-label="拍照">拍照</button>${host.weekly ? '<button type="button" class="wk"><svg viewBox="0 0 9 11" shape-rendering="crispEdges" aria-hidden="true"><path fill="#efe4cf" d="M0 0h9v11H0z"/><path fill="#b33a2f" d="M1 1h7v2H1z"/><path fill="#5a7f96" d="M3 5h3v2H3zM2 7h5v3H2z"/><path fill="#c9b9a0" d="M8 1h1v10H8z"/></svg>登上週刊</button>' : ''}</div></div><div data-b hidden><div class="wd"></div><div class="pe"><button type="button" data-re>重拍</button><button type="button" class="main" data-sv></button></div></div>`;
    const $ = q => box.querySelector(q), pf = $('.pf'), stage = $('.ps'); pf.insertBefore(pcv, pf.firstChild); document.body.appendChild(box); U = { back: e => back(e) };
    const S9 = root.SaveImg; $('[data-sv]').textContent = !S9 ? '存照片' : S9.inApp ? '存照片' : navigator.canShare ? '分享照片' : '下載照片';
    const size = () => { const r = stage.getBoundingClientRect(), h = Math.max(160, r.height - 12), w = Math.min(h * OW / OH, r.width - 28); pf.style.width = w + 'px'; pf.style.height = w * OH / OW + 'px'; }, ro = new ResizeObserver(size); ro.observe(stage);
    const more = q => { const f = () => q.classList.toggle('more', q.scrollLeft + q.clientWidth < q.scrollWidth - 4); q.onscroll = f; f(); };   // 右邊還有就淡出
    const say = t => { if (host.nome) { const p = $('.ph'); p.textContent = sea && !ppl.length ? host.nomeSay || '你還沒照過鏡子，這張先拍海。' : !host.visit ? '你還沒照過鏡子，這張先拍家裡。' : ppl.length ? `你還沒照過鏡子，這張先幫${ppl[0].name}拍。` : '你們都還沒照過鏡子，這張先拍房子。'; if (host.mirror) { const b = el('button', '', '去照鏡子'); b.type = 'button'; b.onclick = () => { if (!G.busy) leave(host.mirror); }; p.append(b); } if (!t) return; }
      $('.ph').textContent = t || (ppl.length ? door && !sc.move ? '拖動畫面取景' : sea ? host.hint || '拖動取景・點沙灘換位置' : '拖動取景・點地板換位置' : '拖動畫面取景'); };
    
    function tabs() { if (host.family && !two) { const T = $('.pt'); T.hidden = false; T.innerHTML = '<button type="button" class="on">自己拍</button><button type="button" data-fam>全家福</button>'; T.querySelector('[data-fam]').onclick = () => { if (!G.busy) leave(host.family); }; return; } const L = !ppl.length ? [] : two ? [['duo', '一起擺'], [0, ppl[0].tag], [1, ppl[1].tag]] : []; $('.pt').innerHTML = L.map(([k, n]) => `<button type="button" data-t="${k}" class="${String(G.tab) === String(k) ? 'on' : ''}">${esc(n)}</button>`).join(''); $('.pt').hidden = !L.length; box.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { G.tab = b.dataset.t === 'duo' ? 'duo' : +b.dataset.t; tabs(); row(); }; }); }
    function row() {
      const R = $('.pr'); R.hidden = !ppl.length; if (!ppl.length) return; R.innerHTML = ''; R.scrollLeft = 0; const du = G.tab === 'duo', n = du ? 0 : G.tab, L = du ? P.DUO : (host.dark ? [['torch', '手電筒往上照']] : []).concat(P.SOLO).filter(([k]) => k !== 'hug' || cats.length); R.classList.toggle('two', du);
      L.forEach(([k, nm]) => { const b = el('button', (du ? G.duo === k : !G.duo && G.pose[n] === k) ? 'on' : ''); b.type = 'button'; const c = document.createElement('canvas'); c.width = 58; c.height = 56; const g = c.getContext('2d');
        if (du) { const gp = P.DUO.find(q => q[0] === k)[2]; P.duo(k, ppl[0].who, ppl[1].who).forEach(([m, o]) => g.drawImage(sprite(A9.pixels(ppl[m].who, ppl[m].wear, o), 58, 56, 29 + Math.round((m - .5) * gp), 52), 0, 0)); }
        else { const h = cats.length && cats[G.cat % cats.length]; g.drawImage(sprite(A9.pixels(ppl[n].who, ppl[n].wear, P.opt(k, 0, k === 'hug' ? { pet: h.key } : {}, ppl[n].wear)), 58, 56, k === 'flop' ? 18 : 29, k === 'jump' ? 55 : 52), 0, 0); }
        b.append(c, nm); b.onclick = () => { if (G.busy) return; const was = gap(); if (du) { G.duo = G.duo === k ? '' : k; } else if (!G.duo && G.pose[n] === k) { if (k === 'hug' && cats.length > 1) G.cat++; else G.flip[n] ^= 1; } else { G.duo = ''; G.pose[n] = k; if (k === 'hug' && two && G.pose[1 - n] === 'hug') G.pose[1 - n] = 'stand'; }   // 再點一次：轉身；抱貓是換一隻
          if (A && gap() !== was) { const c0 = G.c; G.c = spot(c0) || c0; if (G.c !== c0) aim(); } const s = R.scrollLeft; row(); R.scrollLeft = s; paint(); }; R.appendChild(b); }); more(R); }

    // ---------- 拖、放大、點地板 ----------
    const pts = new Map(); let moved = 0, pin = 0; const scale = () => pf.getBoundingClientRect().width / OW;
    pf.addEventListener('pointerdown', e => { if (G.busy || G.shot) return; pf.setPointerCapture && pf.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
    pf.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > pin * 1.28) { zoom(1); pin = d; } else if (d < pin / 1.28) { zoom(-1); pin = d; } return; }
      moved += Math.hypot(dx, dy); if (moved < 6) return; const k = G.k * scale(); G.x -= dx / k; G.y -= dy / k; show(); });
    const up = e => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p || e.type !== 'pointerup' || moved >= 6 || pts.size || !A && !sc.move || !ppl.length || G.busy || G.shot) return;
      const r = pf.getBoundingClientRect(), s = scale(), px = (e.clientX - r.left) / s - M, py = (e.clientY - r.top) / s - M; if (px < 0 || py < 0 || px > PW || py > PH) return; const sx = Math.round(G.x - PW / G.k / 2) + px / G.k, sy = Math.round(G.y - PH / G.k / 2) + py / G.k; if (!A) { const q = sc.move(sx, sy); if (q) { sc.foot = q; aim(); say(); paint(); } return; } const [a0, b0] = A.iso(0, 0, 0), u = (sx - a0) / RI.TW, v = (sy - b0) / RI.TH, i = (u + v) / 2, j = (v - u) / 2; if (i < -.5 || j < -.5 || i > sc.w + .5 || j > sc.h + .5) return;
      const c = spot([i, j]); if (!c) return; if (Math.hypot(c[0] - i, c[1] - j) > 3.4) { say('那邊站不下，換一個地方'); return; } G.c = c; aim(); say(); paint(); };   // 鏡頭跟過去
    pf.addEventListener('pointerup', up); pf.addEventListener('pointercancel', up); pf.addEventListener('wheel', e => { e.preventDefault(); if (Date.now() - (G.wh || 0) > 180) { G.wh = Date.now(); zoom(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
    box.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => { if (!G.busy) zoom(+b.dataset.z); }; }); box.addEventListener('contextmenu', e => e.preventDefault());

    // ---------- 快門 ----------
    // 貓不一定配合：看日期和牠的代號，有的剛好閉眼睛、有的剛好走過去（同一天都一樣，不是抽獎）
    function catsDo() { cats.forEach(w => { if (w === hugCat() || w.spot || w.move) return; const c = [...String(w.t.id)].reduce((a, q) => (a * 31 + q.charCodeAt(0)) % 9973, 7), n = Math.floor(X.hash(day % 991 + c * 5, c + day % 83) * 4) % 4; w.md = null;
      if (n === 1) { w.path = []; w.act = 'sit'; w.sayT = 0; w.ph = 0; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; }   // 閉眼
      else if (n === 2 && G.c) { const L = [[1.6, 1], [1, 1.6], [2.1, .5], [.5, 2.1], [1.9, 1.2], [1.2, 1.9]].map(([a, b]) => [G.c[0] + a, G.c[1] + b]).filter(([i, j]) => i < sc.w - 1 && j < sc.h - 1 && sc.free(Math.floor(i), Math.floor(j))); if (!L.length || G.walk) return; G.walk = true; [w.i, w.j] = L[0]; w.z = 0; w.sayT = 0; w.block = 0; w.dir = c % 2; w.path = [[w.i, w.j]]; } }); }   // 走過去：剛好在鏡頭前面，離鞋子一小段，不會像有人踩在貓背上
    const wait = (f, ms) => G.tms.push(setTimeout(f, ms));
    function shoot() { if (G.busy) return; G.busy = true; $('.go').disabled = true; const C = $('.pc'); [3, 2, 1].forEach((n, i) => wait(() => { C.textContent = n; }, i * 1000)); wait(() => { C.textContent = ''; if (A) { catsDo(); paint(); } const s = document.createElement('canvas'); s.width = SW; s.height = SH; s.getContext('2d').drawImage(view, 0, 0); G.shot = s; G.took = true; G.busy = false; history.pushState({ photo: 2 }, ''); if (!host.calm) { const w = $('.pw'); w.classList.remove('fl'); void w.offsetWidth; w.classList.add('fl'); } after(); }, 3000); }
    const seen = () => { const x0 = G.x - PW / G.k / 2, y0 = G.y - PH / G.k / 2, inn = w => { const [a, b] = A.iso(w.i, w.j, w.z || 0); return a > x0 + 4 && a < x0 + PW / G.k - 4 && b > y0 + 8 && b < y0 + PH / G.k; }; return !!hugCat() || !!A && (A.pets || []).some(w => !inHut(w) && inn(w)); };   // 躲在貓砂屋裡的不算入鏡
    function after() {   // 先幫忙放一句（看日期輪流），不要的人按「不寫字」；重拍以後那句還適用就留著
      $('[data-a]').hidden = true; $('[data-b]').hidden = false; $('.pz').hidden = true; $('[data-x]').textContent = sea ? host.back || '← 回海邊' : door ? '← 回門口' : '← 回屋裡';
      const pet = seen() ? ppl.length ? WORDS.pet : [WORDS.pet[0], WORDS.pet[2], WORDS.pet[3]] : [], who = inn(), man = who.length > 1 ? WORDS.friend : !who.length ? [] : who[0] !== ppl[0] || host.nome ? [WORDS.friend[1], WORDS.friend[3]] : host.words || WORDS.solo, turn = q => q.map((_, i) => q[(i + day) % q.length]), L = host.words && G.pose[0] === 'torch' ? turn(man).concat(turn(pet)) : CD && (cen() || !A) ? turn(CD.PHOTO).concat(turn(man)) : hugCat() || G.walk ? turn(pet).concat(turn(man)) : turn(man).concat(turn(pet)), D = $('.wd');
      if (G.word == null || G.word && !L.includes(G.word)) G.word = L[0] || ''; D.hidden = !L.length; D.innerHTML = [''].concat(L).map(t => `<button type="button" data-w="${esc(t)}" class="${t === G.word ? 'on' : ''}">${esc(t) || '不寫字'}</button>`).join('');
      D.querySelectorAll('button').forEach(b => { b.onclick = () => { G.word = b.dataset.w; D.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); show(); }; }); const on = D.querySelector('.on'); D.scrollLeft = on && L.indexOf(G.word) > 0 ? on.offsetLeft - 40 : 0; more(D); size(); show(); }
    function again() { G.shot = null; G.walk = false; $('[data-a]').hidden = false; $('[data-b]').hidden = true; $('.pz').hidden = false; $('[data-x]').textContent = '← 不拍了'; $('.go').disabled = false; size(); if (A) paint(); else show(); }
    async function save() { const b = $('[data-sv]'); b.disabled = true; try { if (document.fonts && document.fonts.load) await Promise.all(['500 46px "Noto Serif TC"', '400 28px "Noto Sans TC"'].map(f => document.fonts.load(f, G.word + host.place + ppl.map(p => p.name).join('') + '和丼步喱'))).catch(() => 0); show(); const blob = await new Promise(ok => pcv.toBlob(ok, 'image/png')); await S9.save(new File([blob], 'dongbuli-photo.png', { type: 'image/png' }), { title: '合照', text: G.word || `在${host.place}拍的` }); } catch (e) { host.toast('照片洗到一半卡住了，再按一次'); } b.disabled = false; }
    function shut() { if (!U) return; host.took = !!G.took; G.tms.forEach(clearTimeout); ro.disconnect(); removeEventListener('keydown', key); box.remove(); U = null; host.closed(); }
    // 手機的返回鍵：打開時多記一筆（跟照鏡子一樣），拍完再記一筆。拍完按返回是重拍，取景時按返回是不拍了
    let wait1 = null, going = 0; const step = (n, done) => { if (wait1) return; const f = () => { if (wait1 === f) { wait1 = null; done(); } }; wait1 = f; history.go(-n); setTimeout(f, 600); };   // 有的 App 內瀏覽器不會通知：0.6 秒後自己來
    const leave = then => { if (going) return; if (wait1) wait1(); going = 1; step(G.shot ? 2 : 1, () => { shut(); if (typeof then === 'function') then(); }); };
    function back(e) { if (wait1) return wait1(); const st = e && e.state || {}, si = document.getElementById('saveimg'); if (G.shot && st.photo === 2) return; if (G.shot && si) { si.remove(); history.pushState({ photo: 2 }, ''); return; } if (!st.photo) shut(); else if (G.shot) again(); }
    const key = e => { if (e.key === 'Escape' && !document.getElementById('saveimg')) { e.preventDefault(); leave(); } }; addEventListener('keydown', key);
    $('[data-x]').onclick = () => leave(); if (host.weekly) $('.wk').onclick = () => { if (!G.busy) leave(host.weekly); }; $('.go').onclick = shoot; $('[data-re]').onclick = () => step(1, again); $('[data-sv]').onclick = save;

    say(); tabs(); row(); G.k = LV[0]; paint(); { const want = ppl.length || sc.mid ? sea ? 6 : door ? 8 : 12 : LV.find(k => k * SW >= PW * 1.15) || LV[0]; G.k = LV.includes(want) ? want : LV[0]; aim(); if (G.cut && LV.indexOf(G.k) > 0) { G.k = LV[LV.indexOf(G.k) - 1]; aim(); } } if (history.state && history.state.photo) history.replaceState({ photo: 1 }, ''); else history.pushState({ photo: 1 }, ''); size(); show();
    U.test = { G, shoot, paint, photo: () => pcv, A, spot };
  }
  root.XiaodaoPhoto = { open, css, el, esc, WORDS, back(e) { if (U) U.back(e); }, get on() { return !!U; }, get test() { return U && U.test; } };
})(typeof window !== 'undefined' ? window : globalThis);
