// 魚缸・養（yugang.html）的畫法：粉彩粗描邊（使用者 2026-12-04 選的「丁」，精緻版）。
// 樣張和每一版的意見在 docs/plans/yugang/。角色借 assets/avatar.js 的 Avatar.art（不帶底色圓），外面包一圈貼紙描邊。
// 會動的東西（魚、硬幣、店貓…）先畫成暫存小圖（YD.sprite 快取），遊戲每一張只貼圖，手機才跑得動。
(function () {
  const TAU = Math.PI * 2;
  const OUT = '#5b4336';          // 描邊：暖深咖啡
  const LW = 2.4;                 // 畫面上的描邊粗細（px），縮放後也維持一樣粗
  let DPR = 2;

  // ---------- 小工具 ----------
  const ell = (c, x, y, rx, ry, r = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), r, 0, TAU); };
  const lin = (c, x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const rg = (c, x0, y0, r0, x1, y1, r1, st) => { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); st.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const ink = (c, s = 1, w = LW) => { c.save(); c.strokeStyle = OUT; c.lineWidth = w / s; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); c.restore(); };
  const shine = (c, x, y, rx, ry, r = -0.35, a = .75) => { c.fillStyle = `rgba(255,255,255,${a})`; ell(c, x, y, rx, ry, r); c.fill(); };
  const blush = (c, x, y, r = 3.4) => { c.fillStyle = rg(c, x, y, 0, x, y, r, [[0, 'rgba(255,128,140,.65)'], [1, 'rgba(255,128,140,0)']]); ell(c, x, y, r * 1.2, r * .8); c.fill(); };
  function eye(c, x, y, r, half) {
    c.fillStyle = '#fff'; ell(c, x, y, r, r * 1.05); c.fill(); ink(c, 1, 1.2);
    c.fillStyle = rg(c, x, y - r * .3, 0, x, y, r * .8, [[0, '#6b4a3a'], [1, '#2a1c16']]); ell(c, x + r * .12, y + r * .05, r * .68, r * .74); c.fill();
    c.fillStyle = '#fff'; ell(c, x + r * .32, y - r * .28, r * .26, r * .26); c.fill(); ell(c, x - r * .12, y + r * .32, r * .12, r * .12); c.fill();
    if (half) { c.fillStyle = 'rgba(200,214,170,1)'; c.beginPath(); c.ellipse(x, y, r * 1.1, r * 1.15, 0, Math.PI, TAU); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke(); }
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * DPR); c.height = Math.ceil(h * DPR); return c; };

  // 貼紙描邊：把 draw 畫到暫存畫布，外面描一圈深咖啡
  function stickerCanvas(w, h, draw, ow = LW) {
    const off = canvas(w, h), o = off.getContext('2d'); o.scale(DPR, DPR); o.translate(w / 2, h / 2); draw(o);
    const out = canvas(w, h), so = out.getContext('2d');
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; so.drawImage(off, Math.cos(a) * ow * DPR, Math.sin(a) * ow * DPR); }
    so.globalCompositeOperation = 'source-in'; so.fillStyle = OUT; so.fillRect(0, 0, out.width, out.height);
    so.globalCompositeOperation = 'source-over'; so.drawImage(off, 0, 0);
    return out;
  }
  // 快取的小圖：同一個 key 只畫一次；貼的時候以 (x, y) 為中心
  const CACHE = new Map();
  function sprite(key, w, h, draw) {
    let s = CACHE.get(key);
    if (!s) { const cv = canvas(w, h), o = cv.getContext('2d'); o.scale(DPR, DPR); o.translate(w / 2, h / 2); draw(o); s = { cv, w, h }; CACHE.set(key, s); }
    return s;
  }
  function blit(c, s, x, y, o = {}) {
    c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); const k = o.scale || 1; c.scale((o.flip ? -1 : 1) * k, (o.flipY ? -1 : 1) * k); if (o.alpha != null) c.globalAlpha = o.alpha;
    c.drawImage(s.cv, -s.w / 2, -s.h / 2, s.w, s.h); c.restore();
  }

  // ---------- 魚（預設臉朝右，往左游就整張翻過來）----------
  function guppy(c, s, hungry) {
    c.save(); c.scale(s, s);
    const T = hungry ? ['#e3ebc4', '#c9d7a0', '#aebf86'] : ['#ffb39b', '#c9a3ef', '#8fcdf2'];
    const tail = () => { c.beginPath(); c.moveTo(-11, -2); c.bezierCurveTo(-22, -20, -40, -24, -46, -12); c.quadraticCurveTo(-42, 0, -46, 12); c.bezierCurveTo(-40, 24, -22, 20, -11, 2); c.closePath(); };
    tail(); c.fillStyle = lin(c, -10, 0, -46, 0, [[0, T[0]], [.55, T[1]], [1, T[2]]]); c.fill();
    c.save(); tail(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .9 / s; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-28, k * 3.6, -46, k * 5.2); c.stroke(); }
    if (!hungry) { c.fillStyle = 'rgba(120,80,190,.35)'; [[-30, -8, 2], [-36, 4, 2.4], [-27, 9, 1.6], [-40, -4, 1.8], [-33, -14, 1.5]].forEach(([a, b, r]) => { ell(c, a, b, r, r); c.fill(); }); }
    c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, -30, -10, 10, 4, -0.5); c.fill();
    c.restore(); tail(); ink(c, s);
    c.beginPath(); c.moveTo(-6, -8); c.bezierCurveTo(-8, -20, 2, -22, 6, -9); c.closePath(); c.fillStyle = lin(c, 0, -8, 0, -22, [[0, T[0]], [1, T[1]]]); c.fill(); ink(c, s);
    ell(c, 0, 0, 15, 10.5);
    c.fillStyle = hungry ? rg(c, 3, -5, 1, 0, 0, 17, [[0, '#f4f7e2'], [.6, '#d7e2b0'], [1, '#b9c98e']]) : rg(c, 3, -5, 1, 0, 0, 17, [[0, '#fff7ea'], [.6, '#ffd9bd'], [1, '#ffb594']]); c.fill();
    c.save(); ell(c, 0, 0, 15, 10.5); c.clip();
    c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, 2, 7, 12, 4); c.fill();
    c.strokeStyle = 'rgba(230,140,110,.35)'; c.lineWidth = .8 / s; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(-6 + i * 5, -3 + j * 5, 2.6, -0.9, 0.9); c.stroke(); }
    c.restore(); ell(c, 0, 0, 15, 10.5); ink(c, s);
    c.beginPath(); c.moveTo(-1, 9); c.quadraticCurveTo(1, 15, 6, 13); c.quadraticCurveTo(5, 10, 4, 9); c.fillStyle = T[1]; c.fill(); ink(c, s, 1.6);
    eye(c, 7.5, -2, 4.2, hungry); blush(c, 7, 4.6);
    c.strokeStyle = OUT; c.lineWidth = 1.3 / s; c.lineCap = 'round';
    if (hungry) { c.fillStyle = '#8a5a4a'; ell(c, 13.4, 3, 1.6, 2); c.fill(); } else { c.beginPath(); c.arc(12.6, 2.4, 1.6, 0.3, 2.6); c.stroke(); }
    shine(c, -3, -6, 6, 2.2);
    c.restore();
  }
  function koi(c, s, hungry) {
    c.save(); c.scale(s, s);
    const tail = () => { c.beginPath(); c.moveTo(-18, -2); c.bezierCurveTo(-30, -18, -46, -18, -50, -8); c.quadraticCurveTo(-40, 0, -50, 10); c.bezierCurveTo(-46, 20, -30, 18, -18, 2); c.closePath(); };
    tail(); c.fillStyle = lin(c, -18, 0, -50, 0, [[0, 'rgba(255,250,245,.95)'], [1, hungry ? 'rgba(220,232,190,.9)' : 'rgba(255,214,200,.85)']]); c.fill();
    c.save(); tail(); c.clip(); c.strokeStyle = 'rgba(232,110,90,.35)'; c.lineWidth = .9 / s; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(-19, 0); c.quadraticCurveTo(-34, k * 4, -50, k * 5.5); c.stroke(); } c.restore();
    tail(); ink(c, s);
    c.beginPath(); c.moveTo(4, 7); c.quadraticCurveTo(-2, 18, -10, 16); c.quadraticCurveTo(-6, 9, -2, 7); c.fillStyle = 'rgba(255,245,238,.95)'; c.fill(); ink(c, s, 1.6);
    const body = () => { c.beginPath(); c.moveTo(24, 0); c.bezierCurveTo(22, -11, 6, -13, -6, -11); c.bezierCurveTo(-16, -9, -20, -4, -20, 0); c.bezierCurveTo(-20, 4, -16, 9, -6, 11); c.bezierCurveTo(6, 13, 22, 11, 24, 0); c.closePath(); };
    body(); c.fillStyle = hungry ? rg(c, 4, -6, 1, 0, 0, 26, [[0, '#f6f8ea'], [1, '#d8e2b8']]) : rg(c, 4, -6, 1, 0, 0, 26, [[0, '#ffffff'], [.7, '#fbf6f1'], [1, '#efe4da']]); c.fill();
    c.save(); body(); c.clip();
    c.fillStyle = hungry ? '#c9a07a' : '#e8503a'; ell(c, -4, -7, 9, 7, .3); c.fill(); ell(c, 12, -8, 7, 5, -.2); c.fill(); ell(c, -14, 4, 5, 4.5); c.fill();
    c.fillStyle = 'rgba(255,214,120,.35)'; ell(c, 2, -9, 16, 3); c.fill();
    c.strokeStyle = 'rgba(200,150,130,.3)'; c.lineWidth = .7 / s; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(-8 + i * 6, -2 + j * 6, 3, -0.9, 0.9); c.stroke(); }
    c.restore(); body(); ink(c, s);
    c.beginPath(); c.moveTo(-8, -10.5); c.quadraticCurveTo(-2, -19, 8, -12); c.fillStyle = 'rgba(255,240,232,.95)'; c.fill(); ink(c, s, 1.6);
    eye(c, 14, -2, 3.4, hungry); blush(c, 13, 4);
    c.strokeStyle = OUT; c.lineWidth = 1.2 / s; c.beginPath(); c.moveTo(22, 3); c.quadraticCurveTo(28, 6, 26, 11); c.stroke();
    shine(c, 2, -6, 9, 2.2, -0.1);
    c.restore();
  }
  function piranha(c, s, hungry) {
    c.save(); c.scale(s, s);
    c.beginPath(); c.moveTo(-15, 0); c.lineTo(-32, -14); c.quadraticCurveTo(-27, 0, -32, 14); c.closePath(); c.fillStyle = lin(c, -15, 0, -32, 0, [[0, '#3c6a58'], [1, '#2a4d40']]); c.fill(); ink(c, s);
    c.beginPath(); c.moveTo(-8, -13); c.quadraticCurveTo(-3, -25, 7, -13); c.closePath(); c.fillStyle = '#2f5546'; c.fill(); ink(c, s);
    ell(c, 0, 0, 20, 16); c.fillStyle = hungry ? rg(c, -2, -8, 2, 0, 0, 22, [[0, '#a7bf9a'], [1, '#6f8a64']]) : rg(c, -2, -8, 2, 0, 0, 22, [[0, '#7fae96'], [.6, '#4c8069'], [1, '#335c4b']]); c.fill();
    c.save(); ell(c, 0, 0, 20, 16); c.clip();
    c.fillStyle = lin(c, 0, 4, 0, 16, [[0, '#f0644a'], [1, '#c43c2c']]); ell(c, 3, 13, 18, 9); c.fill();
    c.fillStyle = 'rgba(220,240,230,.55)'; [[-8, -4], [-3, -9], [2, -3], [-10, 3], [6, -8]].forEach(([a, b]) => { ell(c, a, b, 1.1, 1.1); c.fill(); });
    c.restore(); ell(c, 0, 0, 20, 16); ink(c, s);
    c.beginPath(); c.moveTo(20, -2); c.lineTo(9, 3); c.lineTo(19, 8); c.closePath(); c.fillStyle = '#3a1814'; c.fill(); ink(c, s, 1.6);
    c.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(11.5 + k * 2.8, 2.2); c.lineTo(12.8 + k * 2.8, 5.4); c.lineTo(14.2 + k * 2.8, 2.6); c.closePath(); c.fill(); }
    c.fillStyle = '#ffe14a'; ell(c, 9, -5, 4.4, 4.4); c.fill(); ink(c, s, 1.4);
    c.fillStyle = '#2a1c16'; ell(c, 10, -4.6, 2.2, 2.6); c.fill(); c.fillStyle = '#fff'; ell(c, 10.8, -5.6, .8, .8); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 2.6 / s; c.lineCap = 'round'; c.beginPath(); c.moveTo(3.5, -11); c.lineTo(14, -8); c.stroke();
    shine(c, -5, -9, 7, 2.4, -0.25, .5);
    c.restore();
  }
  // 頭上冒「餓」
  function hungryMark(c, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#fff'; ell(c, 0, 0, 8, 7); c.fill(); ink(c, 1, 1.4);
    c.beginPath(); c.moveTo(-3, 6); c.lineTo(-5, 10); c.lineTo(1, 6.5); c.fill();
    c.fillStyle = OUT; c.font = "700 9px 'Noto Sans TC', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('餓', 0, .5);
    c.restore();
  }

  // ---------- 硬幣、寶石、飼料、泡泡 ----------
  function coin(c, kind) {
    if (kind === 'chest') { chest(c); return; }
    if (kind === 'pearl') {   // 珍珠（點貝殼養出來的）
      c.fillStyle = rg(c, -4, -4, 1, 0, 0, 10, [[0, '#ffffff'], [.5, '#f6eefa'], [1, '#d8c8e8']]); ell(c, 0, 0, 9.5, 9.5); c.fill(); ink(c);
      c.fillStyle = 'rgba(255,200,230,.5)'; ell(c, 3, 3, 4, 3); c.fill(); c.fillStyle = '#fff'; ell(c, -3.4, -3.6, 2.6, 1.8); c.fill();
      return;
    }
    if (kind === 'gem') {
      c.beginPath(); c.moveTo(0, -13); c.lineTo(11, -4); c.lineTo(0, 14); c.lineTo(-11, -4); c.closePath();
      c.fillStyle = lin(c, -10, -12, 10, 12, [[0, '#e8fdff'], [.45, '#6fdcf0'], [1, '#2b93c9']]); c.fill(); ink(c);
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-11, -4); c.lineTo(11, -4); c.moveTo(-5, -4); c.lineTo(0, 14); c.lineTo(5, -4); c.moveTo(-5, -4); c.lineTo(0, -13); c.lineTo(5, -4); c.stroke();
    } else {
      const G = kind === 'gold' ? { r: 13, rim: '#c98a1c', face: [[0, '#fff6c4'], [.55, '#ffd24a'], [1, '#e9a826']], txt: '#a86a10', t: '金' }
                                 : { r: 11.5, rim: '#7f93a8', face: [[0, '#ffffff'], [.55, '#dfe8f2'], [1, '#a9bccf']], txt: '#5f7488', t: '銀' };
      const r = G.r;
      c.fillStyle = G.rim; ell(c, 0, 2.2, r, r); c.fill(); ell(c, 0, 2.2, r, r); ink(c);
      c.fillStyle = rg(c, -4, -5, 1, 0, 0, r, G.face); ell(c, 0, 0, r, r); c.fill(); ink(c);
      c.strokeStyle = G.rim; c.lineWidth = 1.2; ell(c, 0, 0, r - 3.2, r - 3.2); c.stroke();
      c.fillStyle = G.txt; c.font = `700 ${kind === 'gold' ? 11 : 10}px 'Noto Serif TC', serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(G.t, 0, 1);
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r - 1.6, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
    }
    c.fillStyle = '#fff'; c.save(); c.translate(kind === 'gem' ? 8 : 9, -9);
    c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(.6, -.6, 5, 0); c.quadraticCurveTo(.6, .6, 0, 5); c.quadraticCurveTo(-.6, .6, -5, 0); c.quadraticCurveTo(-.6, -.6, 0, -5); c.fill();
    c.restore();
  }
  function pellet(c, x, y, lv = 1) {
    const col = lv >= 3 ? ['#ffd08a', '#d9852f'] : lv === 2 ? ['#f0c07e', '#b8742c'] : ['#e2ab6c', '#a66a34'];
    ell(c, x, y, 3.6, 3.2); c.fillStyle = rg(c, x - 1, y - 1, .3, x, y, 3.6, [[0, col[0]], [1, col[1]]]); c.fill(); ink(c, 1, 1.2);
    c.fillStyle = 'rgba(255,255,255,.75)'; ell(c, x - 1.1, y - 1.1, 1, .8); c.fill();
    if (lv >= 2) { c.fillStyle = '#fff6c0'; ell(c, x + 1.4, y + .8, .9, .9); c.fill(); }
  }
  const bubble = (c, x, y, r) => { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; ell(c, x, y, r, r); c.stroke(); c.fillStyle = 'rgba(255,255,255,.75)'; ell(c, x - r * .35, y - r * .35, r * .28, r * .22, -0.6); c.fill(); };

  // ---------- 魚缸背景（只畫一次）----------
  function caustic(x, y) {
    let px = x * 0.03 - 250, py = y * 0.03 - 250, ix = px, iy = py, cc = 1;
    for (let n = 0; n < 5; n++) {
      const t = 7.3 * (1 - 3.5 / (n + 1));
      const nx = px + Math.cos(t - ix) + Math.sin(t + iy), ny = py + Math.sin(t - iy) + Math.cos(t + ix);
      ix = nx; iy = ny; cc += 1 / Math.hypot(px / (Math.sin(ix + t) / .005), py / (Math.cos(iy + t) / .005));
    }
    cc /= 5; cc = 1.17 - Math.pow(cc, 1.4);
    return Math.min(1, Math.pow(Math.abs(cc), 8));
  }
  function causticLayer(W, y0, y1, fade) {
    const k = 2, w = Math.ceil(W / k), h = Math.ceil((y1 - y0) / k);
    const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d');
    const d = ox.createImageData(w, h), a = d.data;
    for (let j = 0; j < h; j++) { const yy = y0 + j * k, f = fade(yy); for (let i = 0; i < w; i++) { const v = caustic(i * k, yy) * f, q = (j * w + i) * 4; a[q] = 255; a[q + 1] = 255; a[q + 2] = 240; a[q + 3] = Math.round(Math.min(1, v) * 255); } }
    ox.putImageData(d, 0, 0); return o;
  }
  function soft(W, H, blur, draw) {
    const a = canvas(W, H), ax = a.getContext('2d'); ax.scale(DPR, DPR); draw(ax);
    const b = canvas(W, H), bx = b.getContext('2d'); bx.filter = `blur(${blur * DPR}px)`; bx.drawImage(a, 0, 0); return b;
  }
  function weed(c, x, y, h, n) {
    for (let k = 0; k < n; k++) {
      const dx = (k - (n - 1) / 2) * 9, hh = h * (0.72 + 0.28 * ((k * 37) % 10) / 10), sw = k % 2 ? 1 : -1;
      const leaf = () => { c.beginPath(); c.moveTo(x + dx - 5, y); c.bezierCurveTo(x + dx + 12 * sw - 5, y - hh * .35, x + dx - 16 * sw - 4, y - hh * .68, x + dx + 4 * sw, y - hh); c.bezierCurveTo(x + dx - 10 * sw + 9, y - hh * .66, x + dx + 18 * sw + 8, y - hh * .34, x + dx + 6, y); c.closePath(); };
      leaf(); c.fillStyle = lin(c, 0, y - hh, 0, y, [[0, '#b8f0b4'], [.5, '#7fd690'], [1, '#4fb57c']]); c.fill(); leaf(); ink(c);
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + dx, y - 4); c.bezierCurveTo(x + dx + 10 * sw, y - hh * .35, x + dx - 10 * sw, y - hh * .66, x + dx + 3 * sw, y - hh + 6); c.stroke();
    }
  }
  function coral(c, x, y) {
    c.save(); c.translate(x, y);
    const br = (a, l, w) => { c.save(); c.rotate(a); c.beginPath(); c.roundRect(-w / 2, -l, w, l, w / 2); c.restore(); };
    [[-0.5, 30, 7], [0.1, 40, 8], [0.6, 28, 7], [-0.15, 22, 6]].forEach(([a, l, w]) => { br(a, l, w); c.fillStyle = lin(c, 0, -40, 0, 0, [[0, '#ffc2c8'], [1, '#f2899a']]); c.fill(); br(a, l, w); ink(c); });
    c.fillStyle = 'rgba(255,255,255,.7)'; [[-12, -24], [3, -36], [15, -22]].forEach(([a, b]) => { ell(c, a, b, 1.4, 1.4); c.fill(); });
    c.restore();
  }
  function shell(c, x, y) {
    c.save(); c.translate(x, y);
    const sh = () => { c.beginPath(); c.moveTo(-8, 3); c.quadraticCurveTo(-9, -8, 0, -9); c.quadraticCurveTo(9, -8, 8, 3); c.quadraticCurveTo(0, 6, -8, 3); };
    sh(); c.fillStyle = lin(c, 0, -9, 0, 4, [[0, '#fff1ec'], [1, '#f6b9b0']]); c.fill(); sh(); ink(c, 1, 1.6);
    c.strokeStyle = 'rgba(220,130,120,.7)'; c.lineWidth = .9; [-5, -2.5, 0, 2.5, 5].forEach(k => { c.beginPath(); c.moveTo(0, 3); c.lineTo(k * 1.4, -7); c.stroke(); });
    c.restore();
  }
  function star(c, x, y) {
    c.save(); c.translate(x, y); c.rotate(.3);
    const st = () => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.6 : 8.5, a = i / 10 * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
    st(); c.fillStyle = rg(c, -2, -2, 1, 0, 0, 9, [[0, '#ffd59a'], [1, '#f59c5a']]); c.fill(); st(); ink(c, 1, 1.6);
    c.restore();
  }
  function torii(c, x, y) {
    c.save(); c.translate(x, y);
    ell(c, 0, 2, 34, 6); c.fillStyle = 'rgba(150,110,70,.25)'; c.fill();
    const red = () => lin(c, -30, 0, 30, 0, [[0, '#e0573f'], [1, '#bf3a2a']]);
    [-20, 20].forEach(px => { c.beginPath(); c.roundRect(px - 4.5, -48, 9, 50, 2); c.fillStyle = red(); c.fill(); ink(c); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(px - 3, -46, 2, 44); });
    c.beginPath(); c.roundRect(-28, -38, 56, 6, 2); c.fillStyle = red(); c.fill(); ink(c);
    c.beginPath(); c.roundRect(-5, -46, 10, 9, 1.5); c.fillStyle = '#2c2420'; c.fill(); ink(c, 1, 1.4);
    const top = () => { c.beginPath(); c.moveTo(-36, -55); c.quadraticCurveTo(0, -50, 36, -55); c.lineTo(34, -47); c.quadraticCurveTo(0, -44, -34, -47); c.closePath(); };
    top(); c.fillStyle = '#2c2420'; c.fill(); top(); ink(c);
    c.beginPath(); c.roundRect(-31, -48, 62, 5, 1.5); c.fillStyle = red(); c.fill(); ink(c, 1, 1.6);
    c.restore();
  }
  // 背景：水、光柱、焦散、遠景、缸口、沙、擺設；tint 是每一缸不同的水色（0～3）
  const TINTS = [
    [[0, '#eafcf6'], [.08, '#c6f3ec'], [.3, '#93e2e4'], [.6, '#62cde0'], [.84, '#48bcdb'], [1, '#4cc2cf']],
    [[0, '#f0fbf2'], [.08, '#cdf3e0'], [.3, '#9de3d2'], [.6, '#66cfc6'], [.84, '#4bbcb8'], [1, '#52c0b0']],
    [[0, '#f2f7fd'], [.08, '#d3ecfb'], [.3, '#a3d6f3'], [.6, '#70bde9'], [.84, '#55a9de'], [1, '#5eb3d6']],
    [[0, '#fff6fb'], [.08, '#fbe1f1'], [.3, '#ecc8f1'], [.6, '#cdb5f3'], [.84, '#ae9ff0'], [1, '#b7a6e6']],
  ];
  function background(W, H, SURF, SAND, tint = 0) {
    const out = canvas(W, H), c = out.getContext('2d'); c.scale(DPR, DPR);
    c.fillStyle = lin(c, 0, 0, 0, H, TINTS[tint % TINTS.length]); c.fillRect(0, 0, W, H);
    c.fillStyle = lin(c, 0, 0, W, 0, [[0, 'rgba(30,120,150,.1)'], [.16, 'rgba(30,120,150,0)'], [.84, 'rgba(30,120,150,0)'], [1, 'rgba(30,120,150,.1)']]); c.fillRect(0, 0, W, H);
    c.drawImage(soft(W, H, 3.5, x => {
      x.fillStyle = 'rgba(60,160,180,.28)';
      x.beginPath(); x.moveTo(0, SAND - 30); x.quadraticCurveTo(50, SAND - 100, 110, SAND - 46); x.quadraticCurveTo(160, SAND - 20, 200, SAND - 64); x.quadraticCurveTo(250, SAND - 118, 300, SAND - 52); x.quadraticCurveTo(334, SAND - 30, W, SAND - 80); x.lineTo(W, SAND + 10); x.lineTo(0, SAND + 10); x.fill();
      x.strokeStyle = 'rgba(60,170,150,.35)'; x.lineCap = 'round';
      [[60, 150, 5], [76, 120, 4], [250, 170, 5], [268, 130, 4], [190, 100, 4]].forEach(([bx, hh, lw]) => { x.lineWidth = lw; x.beginPath(); x.moveTo(bx, SAND); x.bezierCurveTo(bx + 14, SAND - hh * .4, bx - 12, SAND - hh * .7, bx + 6, SAND - hh); x.stroke(); });
    }), 0, 0, W, H);
    c.save(); c.globalCompositeOperation = 'screen';
    c.drawImage(soft(W, H, 9, x => {
      [[18, 34, .30], [96, 16, .22], [150, 46, .26], [238, 22, .2], [292, 38, .28], [340, 12, .16]].forEach(([sx, w, a]) => {
        x.fillStyle = lin(x, 0, SURF, 0, SAND, [[0, `rgba(255,250,215,${a * 1.3})`], [.55, `rgba(255,250,215,${a * .5})`], [1, 'rgba(255,250,215,0)']]);
        x.beginPath(); x.moveTo(sx, SURF); x.lineTo(sx + w, SURF); x.lineTo(sx + w * 1.8 + 60, SAND); x.lineTo(sx + 60, SAND); x.fill();
      });
    }), 0, 0, W, H);
    c.globalAlpha = .9; c.drawImage(causticLayer(W, SURF, SAND, yy => Math.max(0, 1 - (yy - SURF) / 320) * .95 + .1), 0, SURF, W, SAND - SURF);
    c.restore();
    c.fillStyle = lin(c, 0, SURF - 4, 0, SURF + 26, [[0, 'rgba(255,255,255,.75)'], [.35, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, SURF - 4, W, 30);
    c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 30; i++) { ell(c, (i * 131 + 7) % W, SURF + 24 + (i * 71) % (SAND - SURF - 40), .7, .7); c.fill(); }
    // 缸口：木框＋水面
    c.fillStyle = lin(c, 0, 0, 0, SURF - 8, [[0, '#f6efe3'], [1, '#ece2d2']]); c.fillRect(0, 0, W, SURF - 8);
    c.fillStyle = lin(c, 0, SURF - 12, 0, SURF - 4, [[0, '#d9b98f'], [1, '#b68f62']]); c.fillRect(0, SURF - 12, W, 8);
    c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(0, SURF - 12); c.lineTo(W, SURF - 12); c.moveTo(0, SURF - 4); c.lineTo(W, SURF - 4); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, SURF - 10); c.lineTo(W, SURF - 10); c.stroke();
    // 沙
    const sand = () => { c.beginPath(); c.moveTo(-4, SAND); for (let x = 0; x <= W; x += 8) c.lineTo(x, SAND + Math.sin(x / 38) * 4 - Math.sin(x / 90) * 3); c.lineTo(W + 4, SAND); c.lineTo(W + 4, H + 4); c.lineTo(-4, H + 4); c.closePath(); };
    sand(); c.fillStyle = lin(c, 0, SAND - 8, 0, H, [[0, '#fbebd2'], [1, '#efd0ad']]); c.fill(); sand(); ink(c);
    c.strokeStyle = 'rgba(200,150,110,.35)'; c.lineWidth = 1.2; for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = 10 + r * 30; x < W - 10; x += 6) { const y = SAND + 20 + r * 16 + Math.sin(x / 22 + r) * 2.5; x === 10 + r * 30 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(190,140,100,.4)'; for (let i = 0; i < 60; i++) { ell(c, (i * 97 + 13) % W, SAND + 12 + (i * 53) % (H - SAND - 14), 1.1, .9); c.fill(); }
    [[44, SAND + 22, 6, 4, '#d8cfc4'], [300, SAND + 30, 7, 4.5, '#cfc6bb'], [190, SAND + 40, 5, 3.5, '#e2d9cf']].forEach(([x, y, rx, ry, col]) => { ell(c, x, y, rx, ry); c.fillStyle = col; c.fill(); ink(c, 1, 1.6); shine(c, x - rx * .3, y - ry * .35, rx * .35, ry * .25, -0.2, .7); });
    shell(c, 252, SAND + 34); star(c, 112, SAND + 40);
    const rock = (x, y, rx, ry) => { ell(c, x, y, rx, ry); c.fillStyle = rg(c, x - rx * .35, y - ry * .5, 2, x, y, rx, [[0, '#e6e1d9'], [.7, '#bdb5aa'], [1, '#a39a8e']]); c.fill(); ink(c); shine(c, x - rx * .35, y - ry * .45, rx * .3, ry * .18, -0.15, .6); };
    rock(292, SAND + 2, 30, 18); rock(328, SAND + 10, 16, 10);
    weed(c, 22, SAND + 8, 128, 3); weed(c, 344, SAND + 8, 104, 3); weed(c, 158, SAND + 10, 58, 2);
    coral(c, 64, SAND + 6); torii(c, 212, SAND + 4);
    ell(c, 96, SAND + 4, 10, 5.5); c.fillStyle = '#8f857a'; c.fill(); ink(c, 1, 1.6);
    // 沙在水裡：蓋一層淡淡的水色；沙上的光網；一點暗角
    c.save(); c.beginPath(); c.rect(0, SAND - 10, W, H - SAND + 10); c.clip(); c.globalCompositeOperation = 'multiply';
    c.fillStyle = lin(c, 0, SAND - 10, 0, H, [[0, 'rgba(150,215,220,.45)'], [.4, 'rgba(195,232,232,.28)'], [1, 'rgba(220,240,238,.18)']]); c.fillRect(0, SAND - 10, W, H - SAND + 10); c.restore();
    c.save(); c.beginPath(); c.rect(0, SAND - 6, W, H - SAND + 6); c.clip(); c.globalCompositeOperation = 'screen'; c.globalAlpha = .6;
    c.drawImage(causticLayer(W, SAND - 6, H, () => .9), 0, SAND - 6, W, H - SAND + 6); c.restore();
    c.fillStyle = rg(c, W / 2, H * .46, H * .32, W / 2, H * .5, H * .78, [[0, 'rgba(20,110,140,0)'], [1, 'rgba(20,110,140,.08)']]); c.fillRect(0, SURF, W, H - SURF);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(12, SURF + 6); c.lineTo(26, SURF + 6); c.lineTo(10, SAND - 40); c.lineTo(4, SAND - 40); c.fill();
    return out;
  }
  // 會飄動的光網（疊在背景上慢慢移，水看起來在動）
  const shimmer = (W, SURF, SAND) => causticLayer(W, SURF, SAND, yy => Math.max(0, 1 - (yy - SURF) / 220) * .8);

  // ---------- 角色 ----------
  const art = (o, key) => { if (window.Avatar && Avatar.art) Avatar.art(o, key); };
  // 店貓：戴潛水鏡、咬呼吸管、憋氣，整隻下水（臉朝左）
  function catDiver() {
    return stickerCanvas(190, 130, o => {
      o.beginPath(); o.moveTo(44, -2); o.bezierCurveTo(62, -6, 70, -26, 62, -40); o.bezierCurveTo(58, -44, 52, -42, 54, -36); o.bezierCurveTo(60, -24, 52, -10, 40, -8); o.closePath();
      o.fillStyle = lin(o, 40, 0, 66, -40, [[0, '#efa95c'], [1, '#f6c27f']]); o.fill();
      o.fillStyle = 'rgba(184,104,40,.55)'; [[56, -18], [60, -30]].forEach(([a, b]) => { o.beginPath(); o.ellipse(a, b, 5, 2.2, .9, 0, TAU); o.fill(); });
      [[30, 16, .6], [40, 12, .9]].forEach(([a, b, r]) => { o.beginPath(); o.ellipse(a + 8, b + 6, 11, 6, r, 0, TAU); o.fillStyle = '#eda45a'; o.fill(); o.fillStyle = '#fbefe0'; o.beginPath(); o.ellipse(a + 15, b + 11, 4.5, 3.5, r, 0, TAU); o.fill(); });
      o.beginPath(); o.ellipse(14, 4, 36, 20, -0.06, 0, TAU); o.fillStyle = rg(o, 6, -8, 4, 14, 4, 40, [[0, '#f8c887'], [.7, '#eea65a'], [1, '#df964b']]); o.fill();
      o.save(); o.beginPath(); o.ellipse(14, 4, 36, 20, -0.06, 0, TAU); o.clip();
      o.fillStyle = '#fbefe0'; o.beginPath(); o.ellipse(10, 20, 30, 10, 0, 0, TAU); o.fill();
      o.fillStyle = 'rgba(184,104,40,.55)'; [[4, -18], [16, -19], [28, -16], [38, -10]].forEach(([a, b]) => { o.beginPath(); o.ellipse(a, b, 3, 8, .15, 0, TAU); o.fill(); });
      o.fillStyle = 'rgba(255,255,255,.35)'; o.beginPath(); o.ellipse(6, -10, 18, 4, -0.1, 0, TAU); o.fill();
      o.restore();
      [[-14, 18, -.5], [-4, 20, -.2]].forEach(([a, b, r]) => { o.beginPath(); o.ellipse(a - 8, b + 2, 10, 6, r, 0, TAU); o.fillStyle = '#efa95c'; o.fill(); o.fillStyle = '#fbefe0'; o.beginPath(); o.ellipse(a - 15, b + 4, 4.5, 3.6, r, 0, TAU); o.fill(); });
      o.save(); o.translate(-36, -6); o.scale(.62, .62);
      o.save(); o.beginPath(); o.arc(0, 0, 41, 0, TAU); o.clip(); art(o, 'cat'); o.restore();
      blush(o, -20, 15, 7); blush(o, 20, 15, 7);
      o.strokeStyle = '#2d3a46'; o.lineWidth = 5; o.beginPath(); o.moveTo(20, -4); o.quadraticCurveTo(38, -8, 40, 4); o.stroke();
      o.beginPath(); o.roundRect(-24, -12, 48, 24, 11); o.fillStyle = '#ffcf4a'; o.fill(); o.strokeStyle = OUT; o.lineWidth = 3; o.stroke();
      o.beginPath(); o.roundRect(-20, -8.5, 40, 17, 8); o.fillStyle = lin(o, 0, -8, 0, 9, [[0, 'rgba(210,245,255,.95)'], [1, 'rgba(120,205,235,.9)']]); o.fill(); o.lineWidth = 2; o.stroke();
      o.fillStyle = '#2a1c16'; [[-9, 0], [9, 0]].forEach(([a, b]) => { o.beginPath(); o.ellipse(a, b, 3.4, 4, 0, 0, TAU); o.fill(); });
      o.fillStyle = '#fff'; [[-8, -1.6], [10, -1.6]].forEach(([a, b]) => { o.beginPath(); o.ellipse(a, b, 1.3, 1.3, 0, 0, TAU); o.fill(); });
      o.fillStyle = 'rgba(255,255,255,.85)'; o.beginPath(); o.moveTo(-16, -6); o.lineTo(-10, -6); o.lineTo(-15, 4); o.lineTo(-18, 4); o.closePath(); o.fill();
      o.beginPath(); o.moveTo(14, 22); o.quadraticCurveTo(30, 18, 30, 0); o.lineTo(30, -44); o.quadraticCurveTo(30, -52, 22, -52);
      o.strokeStyle = OUT; o.lineWidth = 10; o.lineCap = 'round'; o.stroke(); o.strokeStyle = '#ffcf4a'; o.lineWidth = 6.4; o.stroke();
      o.strokeStyle = 'rgba(255,255,255,.6)'; o.lineWidth = 1.6; o.beginPath(); o.moveTo(28, -6); o.lineTo(28, -40); o.stroke();
      o.beginPath(); o.ellipse(10, 21, 6, 4.4, 0, 0, TAU); o.fillStyle = '#3c3a44'; o.fill(); o.strokeStyle = OUT; o.lineWidth = 2; o.stroke();
      o.restore();
    });
  }
  // 浣熊大王的頭（趴在缸口）
  const raccoonHead = () => stickerCanvas(100, 100, o => { o.save(); o.beginPath(); o.arc(0, 0, 44, 0, TAU); o.clip(); o.scale(.92, .92); art(o, 'raccoon'); o.restore(); blush(o, -20, 16, 5); blush(o, 20, 16, 5); });
  // 釣竿、釣線、鉤子、「剪」（live 畫，鉤子位置一直變）；head 是快取的頭
  function raccoonRig(c, head, hx, hy, cutHint) {
    c.save(); c.translate(92, 8); c.rotate(0.9);
    const tail = () => { c.beginPath(); c.ellipse(0, -18, 10, 22, 0, 0, TAU); };
    tail(); c.fillStyle = '#9a96a0'; c.fill();
    c.save(); tail(); c.clip(); c.fillStyle = '#3d3a44'; [-34, -22, -10, 2].forEach(yy => c.fillRect(-12, yy, 24, 5)); c.restore();
    tail(); ink(c); c.restore();
    c.strokeStyle = OUT; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(70, 44); c.quadraticCurveTo(140, 2, 214, 8); c.stroke();
    c.strokeStyle = '#a8794c'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(70, 44); c.quadraticCurveTo(140, 2, 214, 8); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(214, 8); c.lineTo(hx, hy - 16); c.stroke();
    const hook = () => { c.beginPath(); c.moveTo(hx, hy - 16); c.lineTo(hx, hy); c.arc(hx - 5, hy, 5, 0, Math.PI * .9); };
    c.lineCap = 'round'; hook(); c.strokeStyle = OUT; c.lineWidth = 3.4; c.stroke(); hook(); c.strokeStyle = '#c9d2da'; c.lineWidth = 1.6; c.stroke();
    if (cutHint) {
      const t = .62, mx = 214 + (hx - 214) * t, my = 8 + (hy - 16 - 8) * t;
      c.fillStyle = 'rgba(255,255,255,.92)'; ell(c, mx, my, 15, 15); c.fill(); c.setLineDash([3.5, 3]); c.strokeStyle = '#b33a2f'; c.lineWidth = 2; ell(c, mx, my, 15, 15); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#b33a2f'; c.font = "700 13px 'Noto Sans TC', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('剪', mx, my + .5);
    }
    c.save(); c.beginPath(); c.rect(-10, -20, 150, 96); c.clip(); c.drawImage(head.cv ? head.cv : head, 46 - 50, 34 - 50, 100, 100); c.restore();   // 妹妹：只露半顆頭像在偷看 → 整顆頭露出來
    ell(c, 84, 37, 6, 5); c.fillStyle = '#c9c3cb'; c.fill(); ell(c, 84, 37, 6, 5); ink(c, 1, 1.6);
    ell(c, 72, 42, 8, 7); c.fillStyle = '#8b8792'; c.fill(); ell(c, 72, 42, 8, 7); ink(c); ell(c, 74, 43, 3.4, 2.8); c.fillStyle = '#3c3940'; c.fill();
  }
  const mole = () => stickerCanvas(70, 70, o => { o.save(); o.beginPath(); o.arc(0, 0, 30, 0, TAU); o.clip(); o.scale(.62, .62); art(o, 'mole'); o.restore(); blush(o, -13, 9, 4); blush(o, 13, 9, 4); });
  const nugget = () => stickerCanvas(64, 64, o => { o.save(); o.beginPath(); o.arc(0, 0, 27, 0, TAU); o.clip(); o.scale(.56, .56); art(o, 'nugget'); o.restore(); });
  const julie = () => stickerCanvas(100, 100, o => {
    o.translate(0, 4);
    o.beginPath(); o.ellipse(4, 14, 30, 17, 0, 0, TAU); o.fillStyle = rg(o, -6, 6, 2, 4, 14, 32, [[0, '#ffffff'], [1, '#e9e6df']]); o.fill();
    o.beginPath(); o.moveTo(28, 6); o.quadraticCurveTo(42, -4, 38, 12); o.closePath(); o.fill();
    o.fillStyle = '#f1eee7'; o.beginPath(); o.ellipse(10, 10, 14, 7, -0.25, 0, TAU); o.fill();
    o.strokeStyle = 'rgba(160,150,135,.6)'; o.lineWidth = 1; o.beginPath(); o.ellipse(10, 10, 14, 7, -0.25, 0, TAU); o.stroke();
    o.save(); o.translate(-14, -12); o.scale(.5, .5); o.beginPath(); o.arc(0, 0, 40, 0, TAU); o.clip(); art(o, 'julie'); o.restore();
    o.save(); o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(150,210,225,.55)'; o.fillRect(-60, 20, 120, 40); o.restore();
  });

  // ---------- 商店小圖 ----------
  function icon(x, k) {
    if (k === 'guppy') { x.save(); x.translate(28, 16); guppy(x, .54); x.restore(); }   // 2026-12-05 使用者：尾巴被格子左邊切掉 → 往右移、小一點
    if (k === 'food') {
      x.save(); x.translate(18, 17);
      const b = () => { x.beginPath(); x.moveTo(-8, -7); x.lineTo(8, -7); x.lineTo(10, 10); x.quadraticCurveTo(0, 12, -10, 10); x.closePath(); };
      b(); x.fillStyle = lin(x, 0, -7, 0, 10, [[0, '#f4dcb4'], [1, '#d9b27a']]); x.fill(); b(); ink(x);
      x.beginPath(); x.moveTo(-8, -7); x.lineTo(-6, -11); x.lineTo(6, -11); x.lineTo(8, -7); x.closePath(); x.fillStyle = '#e8c690'; x.fill(); ink(x, 1, 1.6);
      x.fillStyle = '#fff'; ell(x, 0, 2, 5.5, 3.6); x.fill(); x.fillStyle = '#ffb594'; ell(x, .8, 2, 3, 2); x.fill(); x.beginPath(); x.moveTo(-2, 2); x.lineTo(-4.5, 0); x.lineTo(-4.5, 4); x.fill();
      x.restore();
      x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2 : 5, a = i / 10 * TAU - Math.PI / 2; x.lineTo(31 + Math.cos(a) * r, 9 + Math.sin(a) * r); } x.closePath(); x.fillStyle = '#ffd24a'; x.fill(); ink(x, 1, 1.2);
    }
    if (k === 'more') { pellet(x, 12, 18); pellet(x, 19, 13); x.fillStyle = '#b33a2f'; x.font = "700 11px 'Noto Sans TC', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('+1', 30, 17); }
    if (k === 'piranha') { x.save(); x.translate(21, 16); piranha(x, .5); x.restore(); }
    if (k === 'breeder') { x.save(); x.translate(23, 17); breeder(x, .52); x.restore(); }
    if (k === 'arowana') { x.save(); x.translate(22, 17); arowana(x, .33); x.restore(); }   // 原本碰到格子右邊
    if (k === 'swat') {   // 藍白拖（2026-12-04 使用者選的，取代「趕壞人」）
      x.save(); x.translate(19, 17); x.rotate(-0.5);
      const sole = () => { x.beginPath(); x.ellipse(0, 0, 15, 6.5, 0, 0, TAU); };
      sole(); x.fillStyle = '#f4f2ec'; x.fill(); sole(); ink(x, 1, 1.6);
      x.fillStyle = '#3f7fd0'; x.beginPath(); x.ellipse(0, 0, 15, 6.5, 0, 0, TAU); x.save(); x.clip(); x.fillRect(-16, 2.5, 32, 6); x.restore();
      x.beginPath(); x.moveTo(-2, -6); x.quadraticCurveTo(3, 0, -2, 6); x.lineTo(4, 6); x.quadraticCurveTo(9, 0, 4, -6); x.closePath(); x.fillStyle = '#3f7fd0'; x.fill(); ink(x, 1, 1.4);
      x.restore();
      x.strokeStyle = OUT; x.lineWidth = 1.4; x.lineCap = 'round'; [[31, 5, 35, 2], [33, 11, 38, 11], [31, 17, 35, 20]].forEach(([a, b, cc, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(cc, d); x.stroke(); });
    }
    if (k === 'egg') {
      x.save(); x.translate(20, 16); x.rotate(-0.08);
      x.beginPath(); x.roundRect(-13, -9, 26, 18, 2.5); x.fillStyle = '#fffaf4'; x.fill(); x.strokeStyle = '#b33a2f'; x.lineWidth = 1.6; x.stroke();
      x.setLineDash([2, 2]); x.beginPath(); x.moveTo(5, -9); x.lineTo(5, 9); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#b33a2f'; x.font = "700 8px 'Noto Serif TC', serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('換', -4, -2.5); x.fillText('缸', -4, 5);
      x.beginPath(); x.arc(9.5, 0, 2.2, 0, TAU); x.fill();
      x.restore();
    }
  }


  // ---------- 2026-12-04 加的原作內容 ----------
  // 魚媽媽（原作的 Breeder）：圓滾滾的大肚子、粉紅頭巾、長睫毛，吃飽了會生小孔雀魚
  function breeder(c, s, hungry) {
    c.save(); c.scale(s, s);
    const T = hungry ? ['#e3ebc4', '#c9d7a0'] : ['#ffc6d8', '#f29cbc'];
    const tail = () => { c.beginPath(); c.moveTo(-13, -2); c.bezierCurveTo(-22, -14, -34, -16, -38, -8); c.quadraticCurveTo(-34, 0, -38, 8); c.bezierCurveTo(-34, 16, -22, 14, -13, 2); c.closePath(); };
    tail(); c.fillStyle = lin(c, -13, 0, -38, 0, [[0, T[0]], [1, T[1]]]); c.fill(); tail(); ink(c, s);
    ell(c, 0, 1, 17, 14.5);
    c.fillStyle = hungry ? rg(c, 3, -5, 1, 0, 0, 19, [[0, '#f4f7e2'], [1, '#c9d7a0']]) : rg(c, 3, -5, 1, 0, 0, 19, [[0, '#fff4f7'], [.6, '#ffd6e3'], [1, '#f7aec8']]); c.fill();
    c.save(); ell(c, 0, 1, 17, 14.5); c.clip(); c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, 1, 10, 13, 6); c.fill(); c.restore();
    ell(c, 0, 1, 17, 14.5); ink(c, s);
    // 頭巾（粉紅底白點，蝴蝶結在後腦）
    c.beginPath(); c.moveTo(-3, -12); c.quadraticCurveTo(6, -19, 14, -8); c.quadraticCurveTo(6, -10, -3, -12); c.closePath(); c.fillStyle = '#ff8fb1'; c.fill(); ink(c, s, 1.6);
    c.fillStyle = '#fff'; [[3, -13], [8, -12]].forEach(([a, b]) => { ell(c, a, b, .9, .9); c.fill(); });
    // 蝴蝶結（妹妹：太小看不出是媽媽 → 放大、立在頭上）
    c.beginPath(); c.ellipse(-4, -20, 7, 4.2, -0.7, 0, TAU); c.fillStyle = '#ff8fb1'; c.fill(); ink(c, s, 1.5);
    c.beginPath(); c.ellipse(-12, -12, 7, 4.2, 0.4, 0, TAU); c.fillStyle = '#ff8fb1'; c.fill(); ink(c, s, 1.5);
    ell(c, -7, -15, 2.8, 2.8); c.fillStyle = '#ff6f9c'; c.fill(); ink(c, s, 1.3);
    c.fillStyle = '#fff'; ell(c, -4, -21, 1.4, .9); c.fill();
    eye(c, 8, -1, 4.4, hungry); blush(c, 7, 6, 4);
    if (!hungry) { c.strokeStyle = OUT; c.lineWidth = 1.2 / s; [[-1, -6], [1, -6.5], [3, -6]].forEach(([a, b]) => { c.beginPath(); c.moveTo(8 + a * 1.4, -1 - 4); c.lineTo(8 + a * 2.2, b - 1); c.stroke(); }); }
    c.strokeStyle = OUT; c.lineWidth = 1.3 / s; c.beginPath(); c.arc(14, 4, 1.6, 0.3, 2.6); c.stroke();
    c.beginPath(); c.moveTo(-2, 13); c.quadraticCurveTo(1, 19, 6, 16); c.quadraticCurveTo(4, 13, 3, 12); c.fillStyle = T[1]; c.fill(); ink(c, s, 1.4);
    shine(c, -4, -6, 6, 2.2);
    c.restore();
  }
  // 紅龍（原作的 Ultravore）：長長扁扁的紅龍魚，大片金紅鱗、嘴巴往上翹、下巴兩根鬚，背鰭臀鰭長在尾巴附近；
  // 眼睛半睜（妹妹最喜歡的一臉厭世）。只吃食人魚，吃了吐寶箱。2026-12-04 水族玩家：石斑是海水魚不會跟孔雀魚同缸 → 使用者說改紅龍
  function arowana(c, s, hungry) {
    c.save(); c.scale(s, s);
    const C = hungry ? { a: '#eef2d8', b: '#c9d7a0', c: '#aebd84', fin: '#b9c493', sc: 'rgba(120,130,80,.5)' }
                     : { a: '#ffe3b0', b: '#f08a52', c: '#d2452f', fin: '#e0573f', sc: 'rgba(150,40,20,.55)' };
    const body = () => { c.beginPath(); c.moveTo(38, -3); c.quadraticCurveTo(34, -13, 18, -13); c.bezierCurveTo(0, -14, -20, -12, -32, -7); c.quadraticCurveTo(-36, 0, -32, 7); c.bezierCurveTo(-20, 12, 0, 13, 18, 12); c.quadraticCurveTo(34, 11, 38, -3); c.closePath(); };
    // 尾巴（大扇子）、背鰭臀鰭（長在後面、貼著尾巴）
    const tail = () => { c.beginPath(); c.moveTo(-31, -4); c.bezierCurveTo(-40, -16, -52, -16, -54, -8); c.quadraticCurveTo(-50, 0, -54, 8); c.bezierCurveTo(-52, 16, -40, 16, -31, 4); c.closePath(); };
    tail(); c.fillStyle = lin(c, -31, 0, -54, 0, [[0, C.b], [1, C.fin]]); c.fill(); tail(); ink(c, s);
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1 / s; [-8, -3, 3, 8].forEach(t => { c.beginPath(); c.moveTo(-34, t * .3); c.lineTo(-50, t * 1.3); c.stroke(); });
    const dorsal = () => { c.beginPath(); c.moveTo(-6, -12); c.quadraticCurveTo(-18, -22, -30, -12); c.quadraticCurveTo(-22, -10, -6, -12); c.closePath(); };
    const anal = () => { c.beginPath(); c.moveTo(-2, 11); c.quadraticCurveTo(-16, 22, -30, 11); c.quadraticCurveTo(-18, 9, -2, 11); c.closePath(); };
    [dorsal, anal].forEach(f => { f(); c.fillStyle = C.fin; c.fill(); f(); ink(c, s); });
    body(); c.fillStyle = lin(c, 0, -13, 0, 12, [[0, C.c], [.35, C.b], [.75, C.a], [1, C.a]]); c.fill();
    // 大片鱗（一排一排的半圓）
    c.save(); body(); c.clip(); c.strokeStyle = C.sc; c.lineWidth = 1.1 / s;
    for (let r = 0; r < 4; r++) for (let x = -30 + (r % 2) * 4; x < 14; x += 8) { c.beginPath(); c.arc(x, -9 + r * 6, 4.2, -Math.PI / 2, Math.PI / 2); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, -6, -7, 20, 2.4); c.fill();
    c.restore(); body(); ink(c, s);
    // 鰓蓋、胸鰭
    c.strokeStyle = OUT; c.lineWidth = 1.4 / s; c.beginPath(); c.moveTo(18, -11); c.quadraticCurveTo(12, 0, 18, 10); c.stroke();
    c.beginPath(); c.moveTo(12, 6); c.quadraticCurveTo(6, 16, -2, 15); c.quadraticCurveTo(4, 10, 8, 5); c.fillStyle = C.fin; c.fill(); ink(c, s, 1.4);
    // 往上翹的大嘴＋下巴兩根鬚
    c.beginPath(); c.moveTo(38, -3); c.lineTo(27, -1); c.stroke();
    c.lineCap = 'round'; c.lineWidth = 1.8 / s; c.beginPath(); c.moveTo(36, 0); c.quadraticCurveTo(44, 2, 46, -3); c.stroke(); c.beginPath(); c.moveTo(35, 1); c.quadraticCurveTo(42, 6, 46, 3); c.stroke();
    c.strokeStyle = '#ffd24a'; c.lineWidth = .9 / s; c.beginPath(); c.moveTo(36, 0); c.quadraticCurveTo(44, 2, 46, -3); c.stroke(); c.beginPath(); c.moveTo(35, 1); c.quadraticCurveTo(42, 6, 46, 3); c.stroke();
    // 半睜的眼睛：眼皮跟身體同色
    eye(c, 26, -6, 4.6);
    c.fillStyle = hungry ? C.b : C.c; c.beginPath(); c.ellipse(26, -6, 5.1, 5.1, 0, Math.PI, TAU); c.fill();
    c.strokeStyle = OUT; c.lineWidth = 1.4 / s; c.beginPath(); c.moveTo(21, -6); c.lineTo(31, -6); c.stroke();
    blush(c, 24, 3, 3.6);
    shine(c, -4, -9, 14, 2, -0.05, .55);
    c.restore();
  }
  // 寶箱（紅龍吐的）
  function chest(c) {
    c.save();
    c.beginPath(); c.roundRect(-13, -4, 26, 14, 2.5); c.fillStyle = lin(c, 0, -4, 0, 10, [[0, '#c48a4e'], [1, '#93602f']]); c.fill(); ink(c);
    c.beginPath(); c.moveTo(-13, -4); c.quadraticCurveTo(-13, -14, 0, -14); c.quadraticCurveTo(13, -14, 13, -4); c.closePath(); c.fillStyle = lin(c, 0, -14, 0, -4, [[0, '#d9a066'], [1, '#b0773e']]); c.fill(); ink(c);
    c.fillStyle = '#ffd24a'; c.fillRect(-2.5, -14, 5, 24); c.fillRect(-13, -5, 26, 2.6);
    c.beginPath(); c.roundRect(-3.5, -3, 7, 6, 1.5); c.fillStyle = '#ffe48a'; c.fill(); ink(c, 1, 1.2);
    c.fillStyle = '#6fdcf0'; ell(c, 0, -9, 2, 2); c.fill();
    c.fillStyle = '#fff'; c.translate(10, -12);
    c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(.6, -.6, 5, 0); c.quadraticCurveTo(.6, .6, 0, 5); c.quadraticCurveTo(-.6, .6, -5, 0); c.quadraticCurveTo(-.6, -.6, 0, -5); c.fill();
    c.restore();
  }
  // 坐洗部的狗（原作的 Gus）：頭上頂著洗頭泡泡、圍著圍兜、嘴巴張開，只吃東西、不怕打（臉朝左）
  function dogDiver() {
    return stickerCanvas(180, 130, o => {
      o.beginPath(); o.moveTo(40, 0); o.bezierCurveTo(56, -2, 62, -16, 56, -24); o.bezierCurveTo(52, -26, 48, -22, 50, -18); o.bezierCurveTo(54, -12, 48, -6, 38, -6); o.closePath(); o.fillStyle = '#e2c08a'; o.fill();
      [[30, 16, .6], [40, 12, .9]].forEach(([a, b, r]) => { o.beginPath(); o.ellipse(a + 8, b + 6, 11, 6, r, 0, TAU); o.fillStyle = '#e8c992'; o.fill(); });
      o.beginPath(); o.ellipse(14, 4, 34, 21, -0.06, 0, TAU); o.fillStyle = rg(o, 6, -8, 4, 14, 4, 40, [[0, '#fff2d6'], [.7, '#ecd2a0'], [1, '#d9b47a']]); o.fill();
      o.save(); o.beginPath(); o.ellipse(14, 4, 34, 21, -0.06, 0, TAU); o.clip(); o.fillStyle = 'rgba(255,255,255,.4)'; o.beginPath(); o.ellipse(6, -10, 18, 4, -0.1, 0, TAU); o.fill(); o.restore();
      [[-14, 18, -.5], [-4, 20, -.2]].forEach(([a, b, r]) => { o.beginPath(); o.ellipse(a - 8, b + 2, 10, 6, r, 0, TAU); o.fillStyle = '#ecd2a0'; o.fill(); });
      o.save(); o.translate(-34, -8); o.scale(.66, .66);
      o.save(); o.beginPath(); o.arc(0, 0, 44, 0, TAU); o.clip(); art(o, 'dog'); o.restore();
      // 圍兜（白底朱色滾邊，寫「食」）
      o.beginPath(); o.moveTo(-22, 30); o.quadraticCurveTo(0, 46, 22, 30); o.lineTo(18, 54); o.quadraticCurveTo(0, 62, -18, 54); o.closePath();
      o.fillStyle = '#fffdf8'; o.fill(); o.strokeStyle = '#b33a2f'; o.lineWidth = 3; o.stroke();
      o.fillStyle = '#b33a2f'; o.font = "700 15px 'Noto Serif TC', serif"; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('食', 0, 46);
      o.restore();
    });
  }
  // 大隻店貓：同一隻店貓放大，加生氣的青筋（用 blit 放大，這裡只畫青筋）
  function angryMark(c, x, y) {
    c.save(); c.translate(x, y); c.strokeStyle = '#e0573f'; c.lineWidth = 2.4; c.lineCap = 'round';
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a * 2 + b * 2, b * 2 - a * 2); c.quadraticCurveTo(a * 6, b * 6, a * 7 - b * 3, b * 7 + a * 3); c.stroke(); });
    c.restore();
  }
  // 青江菜船長的小船（在水面），臉朝左；錨
  function boat() {
    return stickerCanvas(120, 90, o => {
      o.save(); o.translate(0, 8);
      o.save(); o.beginPath(); o.arc(4, -20, 26, 0, TAU); o.clip(); o.scale(.56, .56); o.translate(0, -36); art(o, 'captain'); o.restore();
      o.restore();
      o.beginPath(); o.moveTo(-46, 6); o.quadraticCurveTo(-40, 30, 0, 30); o.quadraticCurveTo(40, 30, 48, 4); o.closePath();
      o.fillStyle = lin(o, 0, 6, 0, 30, [[0, '#d9a066'], [1, '#a8713a']]); o.fill();
      o.fillStyle = '#f6efe3'; o.fillRect(-44, 4, 92, 5);
      o.strokeStyle = 'rgba(120,70,30,.5)'; o.lineWidth = 1.4; [16, 22].forEach(yy => { o.beginPath(); o.moveTo(-40, yy); o.quadraticCurveTo(0, yy + 6, 42, yy - 2); o.stroke(); });
      o.fillStyle = '#b33a2f'; o.beginPath(); o.arc(-30, 16, 4, 0, TAU); o.fill(); o.fillStyle = '#fff'; o.beginPath(); o.arc(-30, 16, 1.6, 0, TAU); o.fill();
    });
  }
  function anchor(c) {
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); c.moveTo(0, -12); c.lineTo(0, 10); c.moveTo(-6, -6); c.lineTo(6, -6); c.moveTo(-11, 2); c.quadraticCurveTo(-10, 12, 0, 12); c.quadraticCurveTo(10, 12, 11, 2); };
    path(); c.strokeStyle = OUT; c.lineWidth = 6; c.stroke(); path(); c.strokeStyle = '#8a97a6'; c.lineWidth = 3.4; c.stroke();
    ell(c, 0, -15, 4, 4); c.strokeStyle = OUT; c.lineWidth = 4; c.stroke(); ell(c, 0, -15, 4, 4); c.strokeStyle = '#8a97a6'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(-14, 0); c.lineTo(-10, 4); c.lineTo(-8, -1); c.closePath(); c.fillStyle = '#8a97a6'; c.fill(); ink(c, 1, 1.2);
    c.beginPath(); c.moveTo(14, 0); c.lineTo(10, 4); c.lineTo(8, -1); c.closePath(); c.fill(); ink(c, 1, 1.2);
    c.restore();
  }
  // 寵物頭像（圓形貼紙）：小吳鴨、蘋果鴨、雅鴨
  const petHead = key => stickerCanvas(66, 66, o => { o.save(); o.beginPath(); o.arc(0, 0, 28, 0, TAU); o.clip(); o.scale(.6, .6); art(o, key); o.restore(); blush(o, -12, 10, 4); blush(o, 12, 10, 4); });
  // 魚缸空了：鼴鼠哭哭（兩條淚、一滴往下掉）
  function tears(c, x, y, t) {
    c.save(); c.translate(x, y);
    [-1, 1].forEach(k => {
      c.beginPath(); c.moveTo(k * 7, -2); c.quadraticCurveTo(k * 9, 6, k * 8, 12); c.strokeStyle = 'rgba(120,200,235,.95)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.stroke();
      const d = (t * 1.4 + (k > 0 ? .5 : 0)) % 1;
      c.beginPath(); c.ellipse(k * 8, 12 + d * 16, 2.2, 3, 0, 0, TAU); c.fillStyle = `rgba(150,215,240,${1 - d})`; c.fill();
    });
    c.restore();
  }

  // ---------- 每缸的王（2026-12-04 使用者：每缸一隻 BOSS）----------
  // 一缸：浣熊大王親自下水（戴玻璃潛水頭盔、紅披風在水裡飄），臉朝左
  function raccoonDiver() {
    return stickerCanvas(180, 150, o => {
      // 尾巴（一圈一圈）
      // 蓬蓬的大尾巴（妹妹：一截一截的像吸塵器管子 → 改成往上翹、一節比一節粗的蓬尾巴）
      o.save(); o.translate(40, 8); o.rotate(-.95);
      const tailP = () => { o.beginPath(); o.moveTo(0, -7); o.bezierCurveTo(14, -12, 34, -15, 44, -6); o.quadraticCurveTo(48, 0, 44, 6); o.bezierCurveTo(34, 15, 14, 12, 0, 7); o.closePath(); };
      tailP(); o.fillStyle = lin(o, 0, 0, 46, 0, [[0, '#bdb6af'], [1, '#d6d0c9']]); o.fill();
      o.save(); tailP(); o.clip(); o.fillStyle = '#4a4442'; [12, 26, 39].forEach(a => { o.beginPath(); o.ellipse(a, 0, 4.5, 16, 0, 0, TAU); o.fill(); }); o.restore();
      o.restore();
      // 紅披風（往後飄）
      o.beginPath(); o.moveTo(-18, -10); o.bezierCurveTo(10, -26, 44, -18, 62, -30); o.quadraticCurveTo(58, -6, 66, 10); o.bezierCurveTo(40, 6, 16, 14, -6, 10); o.closePath();
      o.fillStyle = lin(o, -18, -10, 66, 0, [[0, '#d8443a'], [1, '#a92c24']]); o.fill();
      o.strokeStyle = 'rgba(255,255,255,.3)'; o.lineWidth = 1.4; [[0, -12, 50, -20], [4, 2, 56, 2]].forEach(([a, b, x2, y2]) => { o.beginPath(); o.moveTo(a, b); o.quadraticCurveTo(28, b - 6, x2, y2); o.stroke(); });
      // 身體、手腳
      o.beginPath(); o.ellipse(10, 8, 30, 20, -0.05, 0, TAU); o.fillStyle = rg(o, 2, -2, 4, 10, 8, 34, [[0, '#cfc9c2'], [.7, '#a39c95'], [1, '#8b847e']]); o.fill();
      o.save(); o.beginPath(); o.ellipse(10, 8, 30, 20, -0.05, 0, TAU); o.clip(); o.fillStyle = '#efe9e2'; o.beginPath(); o.ellipse(6, 22, 24, 9, 0, 0, TAU); o.fill(); o.restore();
      [[-12, 24, -.4], [24, 26, .3], [36, 20, .6]].forEach(([a, b, r]) => { o.beginPath(); o.ellipse(a, b, 9, 5.5, r, 0, TAU); o.fillStyle = '#4a4442'; o.fill(); });
      // 白毛領
      [-22, -16, -10, -4].forEach((a, i) => { o.beginPath(); o.arc(a + 4, -10 + (i % 2) * 3, 6, 0, TAU); o.fillStyle = '#fffaf2'; o.fill(); });
      // 頭（網站的浣熊大王）＋玻璃潛水頭盔
      o.save(); o.translate(-40, -14); o.scale(.62, .62);
      o.save(); o.beginPath(); o.arc(0, 0, 44, 0, TAU); o.clip(); art(o, 'raccoon'); o.restore();
      o.restore();
      o.beginPath(); o.arc(-40, -16, 34, 0, TAU); o.fillStyle = 'rgba(190,235,255,.28)'; o.fill(); o.strokeStyle = 'rgba(255,255,255,.95)'; o.lineWidth = 2.4; o.stroke();
      o.strokeStyle = 'rgba(255,255,255,.75)'; o.lineWidth = 3; o.lineCap = 'round'; o.beginPath(); o.arc(-40, -16, 27, 3.6, 4.4); o.stroke();
      o.beginPath(); o.ellipse(-36, 16, 24, 6, 0, 0, TAU); o.fillStyle = lin(o, -60, 0, -12, 0, [[0, '#d9a64a'], [.5, '#ffe08a'], [1, '#b8862e']]); o.fill(); o.strokeStyle = OUT; o.lineWidth = 2; o.stroke();
      [-52, -36, -20].forEach(a => { o.fillStyle = '#8a6a2a'; ell(o, a, 16, 1.6, 1.6); o.fill(); });
    });
  }
  // 三缸：青江菜船長的潛水艇（黃色、圓窗看得到船長、潛望鏡、後面螺旋槳），臉朝左
  function submarine() {
    return stickerCanvas(180, 120, o => {
      // 潛望鏡、艦橋
      o.beginPath(); o.roundRect(8, -50, 6, 26, 2); o.fillStyle = '#c9a43a'; o.fill(); o.beginPath(); o.roundRect(-2, -54, 16, 8, 3); o.fill();
      o.beginPath(); o.roundRect(-10, -34, 40, 20, 8); o.fillStyle = lin(o, 0, -34, 0, -14, [[0, '#ffe27a'], [1, '#f0bd32']]); o.fill(); o.strokeStyle = OUT; o.lineWidth = 2; o.stroke();
      // 船身
      o.beginPath(); o.ellipse(4, 2, 62, 26, 0, 0, TAU); o.fillStyle = rg(o, -14, -12, 4, 4, 2, 66, [[0, '#fff2a8'], [.6, '#ffd24a'], [1, '#e2a321']]); o.fill();
      o.save(); o.beginPath(); o.ellipse(4, 2, 62, 26, 0, 0, TAU); o.clip();
      o.fillStyle = '#7fbf5a'; o.fillRect(-60, 12, 130, 20);   // 青江菜綠的船底
      o.fillStyle = 'rgba(255,255,255,.45)'; o.beginPath(); o.ellipse(-6, -14, 40, 5, -0.05, 0, TAU); o.fill(); o.restore();
      o.beginPath(); o.ellipse(4, 2, 62, 26, 0, 0, TAU); o.strokeStyle = OUT; o.lineWidth = 2; o.stroke();
      [16, 34].forEach(a => { o.fillStyle = '#c9a43a'; ell(o, a, 2, 3.2, 3.2); o.fill(); });
      // 螺旋槳
      o.save(); o.translate(68, 2); [[0, -12], [0, 12]].forEach(([a, b]) => { o.beginPath(); o.ellipse(a, b * .7, 5, 9, 0, 0, TAU); o.fillStyle = '#b8862e'; o.fill(); o.strokeStyle = OUT; o.lineWidth = 1.6; o.stroke(); }); o.restore();
      // 圓窗：船長
      o.beginPath(); o.arc(-28, 0, 22, 0, TAU); o.fillStyle = '#d7f2fb'; o.fill();
      o.save(); o.beginPath(); o.arc(-28, 0, 19.5, 0, TAU); o.clip(); o.translate(-28, 9); o.scale(.56, .56); art(o, 'captain'); o.restore();   // 妹妹：船長太小看不清楚 → 放大
      o.beginPath(); o.arc(-28, 0, 20.5, 0, TAU); o.strokeStyle = '#b8862e'; o.lineWidth = 4; o.stroke(); o.beginPath(); o.arc(-28, 0, 22.5, 0, TAU); o.strokeStyle = OUT; o.lineWidth = 1.6; o.stroke();
      o.strokeStyle = 'rgba(255,255,255,.85)'; o.lineWidth = 2; o.lineCap = 'round'; o.beginPath(); o.arc(-28, 0, 13, 3.7, 4.5); o.stroke();
      o.fillStyle = '#b33a2f'; o.font = "700 12px 'Noto Serif TC', serif"; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('絆', 26, -24);
    });
  }
  // 魚雷：灰色、紅頭（臉朝右，畫的時候轉方向）
  function torpedo(c) {
    c.save();
    c.beginPath(); c.roundRect(-12, -4.5, 22, 9, 4.5); c.fillStyle = lin(c, 0, -5, 0, 5, [[0, '#e6edf2'], [1, '#93a3b0']]); c.fill(); ink(c, 1, 1.6);
    c.beginPath(); c.arc(9, 0, 4.6, -Math.PI / 2, Math.PI / 2); c.fillStyle = '#e0573f'; c.fill(); ink(c, 1, 1.4);
    c.beginPath(); c.moveTo(-12, 0); c.lineTo(-17, -5); c.lineTo(-17, 5); c.closePath(); c.fillStyle = '#93a3b0'; c.fill(); ink(c, 1, 1.4);
    c.restore();
  }
  // 四缸：店貓變臉時頭上的紅臉（「怒」字印）
  function oniMark(c, x, y, a, sc = 1) {
    c.save(); c.translate(x, y); c.rotate(-0.12); c.scale(sc, sc); c.globalAlpha = a;
    c.fillStyle = '#fffaf4'; c.beginPath(); c.roundRect(-13, -13, 26, 26, 3); c.fill(); c.strokeStyle = '#b33a2f'; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = '#b33a2f'; c.font = "700 16px 'Noto Serif TC', serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('怒', 0, 1);
    c.restore();
  }

  // ---------- 魚缸擺設可以點（2026-12-04 使用者）----------
  // 石頭後面探頭的小螃蟹（只畫上半身）
  function crab(c, x, y, wave) {
    c.save(); c.translate(x, y);
    [[-1, 1], [1, 1]].forEach(([s]) => { c.save(); c.translate(s * 12, -6); c.rotate(s * (.5 + wave * .4)); c.beginPath(); c.ellipse(0, -8, 5, 7, 0, 0, TAU); c.fillStyle = '#f2785a'; c.fill(); ink(c, 1, 1.4); c.beginPath(); c.moveTo(-2, -14); c.lineTo(0, -9); c.lineTo(2, -14); c.strokeStyle = OUT; c.lineWidth = 1.4; c.stroke(); c.restore(); });
    c.beginPath(); c.ellipse(0, 2, 14, 9, 0, Math.PI, TAU); c.closePath(); c.fillStyle = rg(c, -4, -4, 1, 0, 0, 14, [[0, '#ffb08f'], [1, '#e85f40']]); c.fill(); ink(c, 1, 1.6);
    [[-5, -9], [5, -9]].forEach(([a, b]) => { c.strokeStyle = OUT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(a, -5); c.lineTo(a, b); c.stroke(); c.fillStyle = '#fff'; ell(c, a, b - 1, 2.6, 2.6); c.fill(); ink(c, 1, 1.1); c.fillStyle = OUT; ell(c, a + .4, b - .8, 1.2, 1.3); c.fill(); });
    blush(c, -7, -1, 2.4); blush(c, 7, -1, 2.4);
    c.restore();
  }
  // 打開的貝殼（上蓋翻起來）
  function shellOpen(c, x, y) {
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(-9, 3); c.quadraticCurveTo(0, 8, 9, 3); c.quadraticCurveTo(0, 1, -9, 3); c.fillStyle = '#f6b9b0'; c.fill(); ink(c, 1, 1.4);
    c.save(); c.translate(0, 1); c.rotate(-0.1); c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-10, -16, 0, -17); c.quadraticCurveTo(10, -16, 9, 0); c.quadraticCurveTo(0, -3, -9, 0); c.fillStyle = lin(c, 0, -17, 0, 0, [[0, '#fff1ec'], [1, '#f6b9b0']]); c.fill(); ink(c, 1, 1.6); c.restore();
    c.restore();
  }
  // 籤紙（點鳥居抽的）
  function kuji(c, x, y, word, a) {
    c.save(); c.translate(x, y); c.globalAlpha = a; c.rotate(-0.06);
    c.fillStyle = '#fffdf8'; c.beginPath(); c.roundRect(-13, -26, 26, 52, 2); c.fill(); c.strokeStyle = OUT; c.lineWidth = 1.6; c.stroke();
    c.strokeStyle = '#b33a2f'; c.lineWidth = 1; c.strokeRect(-9, -22, 18, 44);
    c.fillStyle = word[0] === '大' || word === '吉' || word[1] === '吉' ? '#b33a2f' : '#4a4a4a'; c.font = "700 13px 'Noto Serif TC', serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...word].forEach((ch, i, arr) => c.fillText(ch, 0, (i - (arr.length - 1) / 2) * 15));
    c.restore();
  }

  window.YD = {
    OUT, TAU, setDPR: d => { DPR = d; CACHE.clear(); }, ell, ink, lin, rg, sprite, blit, stickerCanvas,
    guppy, koi, piranha, hungryMark, coin, pellet, bubble, background, shimmer,
    catDiver, raccoonHead, raccoonRig, mole, nugget, julie, icon, tears,
    breeder, arowana, chest, dogDiver, angryMark, boat, anchor, petHead,
    raccoonDiver, submarine, torpedo, oniMark, crab, shellOpen, kuji, star, shell,
  };
})();
