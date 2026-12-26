// 我的小島：迷路的候鳥（2026-12-26，開關 BIRDS_ON）。每年 10/25～11/28，五週，大家同一天看到同一集。家門口的院子，用到才載
//   鳥是自己設計的：圓圓一顆、奶油色肚子、尾巴翹高高，頭上一撮毛捲成問號。純畫面：不進存檔、不送後端、不碰錢
(function (root) {
  'use strict';
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), memoM = new Map(), mix = (a, b, t) => { const id = a + b + t; let v = memoM.get(id); if (!v) { const p = hex(a), q = hex(b); memoM.set(id, v = '#' + p.map((w, i) => Math.round(w + (q[i] - w) * t).toString(16).padStart(2, '0')).join('')); } return v; }, sh = (c, d) => mix(c, d > 0 ? '#ffffff' : '#241a2c', Math.abs(d));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sin = Math.sin, PI = Math.PI;

  // ---------- 一張像素紙：(0, 0) 是腳下，y 往上是負的；兩顆是家門口的一格（跟門口的客人一樣細）----------
  function pad() {
    const m = new Map(), key = (x, y) => (y + 400) * 1000 + x + 400, P = (x, y, c) => { if (!c) return; x = Math.round(x); y = Math.round(y); m.set(key(x, y), [x, y, c]); }, has = (x, y) => m.has(key(x, y));
    const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
    const ell = (cx, cy, rx, ry, c, o = {}) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const u = (x - cx) / (rx + .25), v = (y - cy) / (ry + .25), d = u * u + v * v; if (d > 1 || o.cut && o.cut(x, y, u, v)) continue; let q = c; if (!o.flat) { const l = -u * .55 - v * .8; q = l > .5 ? sh(q, .2) : l < -.5 ? sh(q, -.16) : q; } P(x, y, q); } };
    const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) R(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w, c); };
    const ink = c => { const add = []; m.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (!has(x + a, y + b)) add.push([x + a, y + b]); })); add.forEach(([x, y]) => P(x, y, c)); };
    const on = (fn, x = 0, y = 0, c, flip) => { const q = pad(); fn(q); if (c) q.ink(c); q.list().forEach(([a, b, k]) => P((flip ? -a : a) + x, b + y, k)); };
    return { P, R, ell, line, ink, on, has, list: () => [...m.values()] }; }

  // ---------- 鳥 ----------
  const COL = [{ b: '#e98a4b', n: '柿子' }, { b: '#8bb05a', n: '毛豆' }, { b: '#6a9cc6', n: '牛仔褲' }, { b: '#b07cb4', n: '芋頭' }], CREAM = '#fdf3dc', BEAK = '#f7c948', LEG = '#d9785a', INK = '#3a2a30';
  const legs = (q, a = 0, b = 0) => { [[-4, a], [2, b]].forEach(([x, u]) => { q.R(x, -4, 1, 4 - u, LEG); q.R(x - 1, -u, 3, 1, LEG); }); };
  const curl = (q, x, y, c) => [[-2, -4], [-1, -5], [0, -5], [1, -4], [1, -3], [0, -2], [0, -1], [0, 0]].forEach(([a, b]) => { q.P(x + a, y + b, c); });   // 頭上那撮毛：一個問號
  const eye = (q, x, y, bl) => { if (bl) { q.P(x - 1, y + 1, INK); q.R(x, y + 2, 2, 1, INK); q.P(x + 2, y + 1, INK); return; } q.R(x, y, 2, 3, INK); q.P(x, y, '#ffffff'); };
  const pumpkin = (q, x, y) => { q.on(p => { p.ell(-3, 0, 3, 3.2, '#e07a2a'); p.ell(3, 0, 3, 3.2, '#c9641e'); p.ell(0, 0, 3, 3.6, '#f0913a'); p.R(0, -5, 1, 2, '#5f7a3a'); p.P(1, -6, '#5f7a3a'); p.P(-2, 0, '#5a2a14'); p.P(2, 0, '#5a2a14'); }, x, y, '#6b3010'); };
  const leaf = (q, x, y) => { q.on(p => { p.ell(0, 0, 12, 4, '#5f9a4e', { cut: (a, b) => b > 1 }); p.line(-9, 0, 9, 0, '#7fba68'); p.R(0, -5, 1, 2, '#4a7a3c'); [-6, 0, 6].forEach(a => p.line(a, -3, a, 0, '#4a8040')); }, x, y, '#2c4a28'); };
  // o：pose、f（第幾格）、blink、boss（隊長：紅領巾）、hat（南瓜帽）、leaf（下雨頂葉子）、mail（叼著信）、back（背在背上的行李）
  function bird(Q, c, o = {}) {
    const B = COL[c].b, D = sh(B, -.24), f = o.f | 0, p = o.pose || 'stand', bl = o.blink || p === 'sleep', top = (x, y) => { if (o.hat) pumpkin(Q, x, y); else if (o.leaf) leaf(Q, x, y - 1); };
    if (p === 'fly') {   // 側面往左飛，翅膀上下拍，行李掛在腳上
      if (o.back != null) { Q.line(3, 4, 3, 7, '#6b5a4a'); bag(Q, o.back, 3, 17, 1); }
      Q.on(q => { q.line(7, -2, 14, -6, D, 3); q.ell(0, 0, 9, 6.6, B); q.ell(-2, 3, 6.4, 3.6, CREAM); q.ell(-7, -4, 5, 4.6, B); q.ell(-9, -2, 2.8, 2.4, CREAM, { flat: 1 }); q.R(3, 5, 3, 1, LEG); q.R(-14, -3, 2, 1, BEAK); q.R(-15, -3, 1, 1, BEAK); q.R(-13, -4, 1, 2, BEAK); }, 0, 0, INK); eye(Q, -9, -6, bl); curl(Q, -6, -10, INK);
      Q.on(q => { if (f % 2) { q.ell(3, 5, 4, 6.4, D); q.R(2, 10, 3, 2, sh(D, -.15)); } else { q.ell(3, -8, 4, 7, D); q.R(3, -15, 3, 3, sh(D, -.15)); } }, 0, 0, INK); if (o.boss) { Q.R(-7, 1, 6, 2, '#c8382e'); } return; }
    const dy = p === 'sleep' ? 3 : p === 'walk' && f % 2 ? -1 : 0, lean = p === 'walk' ? -1 : 0, up = p === 'hang' ? -1 : 0;
    if (o.back != null && p !== 'sleep' && p !== 'hang') bag(Q, o.back, 9, -4 + dy, 1);
    Q.on(q => { if (p === 'walk') legs(q, f % 2 ? 2 : 0, f % 2 ? 0 : 2); else if (p !== 'sleep') legs(q); }, 0, 0, INK);
    Q.on(q => { if (p === 'sleep') { q.line(9, -7, 14, -9, D, 3); q.ell(0, -7, 11, 7.4, B); q.ell(-2, -5, 8, 5, CREAM); q.ell(-3, -10, 6, 3, CREAM, { flat: 1 }); }
      else { q.line(7, -11, 12, -19, D, 3); q.R(12, -20, 3, 2, CREAM); q.ell(0, -11, 9, 8.6, B); q.ell(-2, -8, 6.6, 5.4, CREAM); q.ell(-3, -14, 6, 3.6, CREAM, { flat: 1 }); } }, lean, dy + up, INK);
    const X = lean, Y = dy + up; if (p === 'sleep') { eye(Q, -8, -11, 1); eye(Q, 0, -11, 1); Q.R(-4, -8, 2, 1, BEAK); Q.R(-9, -7, 2, 1, '#f3a58c'); Q.R(2, -7, 2, 1, '#f3a58c'); } else { const ey = p === 'hang' ? -18 : -17; eye(Q, X - 7, Y + ey, bl); eye(Q, X + 1, Y + ey, bl); Q.on(q => { q.R(-1, 0, 3, 1, BEAK); q.R(0, 1, 1, 1, sh(BEAK, -.2)); if (o.talk) { q.R(-1, 1, 3, 1, '#a8433a'); q.R(0, 2, 1, 1, sh(BEAK, -.2)); } }, X - 3, Y + ey + 3); [[-8, 4], [3, 4]].forEach(([a, b]) => Q.R(X + a, Y + ey + b - 1, 2, 1, '#f3a58c')); }
    if (o.boss) { const y = p === 'sleep' ? -5 : -10 + Y; Q.R(X - 7, y, 12, 1, '#e2574a'); Q.R(X - 6, y + 1, 10, 1, '#c8382e'); Q.R(X - 3, y + 2, 4, 2, '#c8382e'); Q.R(X - 2, y + 4, 2, 1, '#a42a22'); }
    // 翅膀
    const wing = (x, y, rx, ry) => Q.on(q => q.ell(0, 0, rx, ry, D), x, y, INK);
    if (p === 'map') { const w = f % 2; Q.on(q => { q.R(-10, 0, 20, 12, '#f6ecd0'); q.R(-10, 0, 20, 1, '#fffaf0'); [-4, 3].forEach(a => q.R(a, 0, 1, 12, '#dccfa8')); q.R(-9, 7, 5, 3, '#9ccbe0'); q.R(4, 2, 5, 4, '#a9c98a'); [[-7, 3], [-5, 4], [-3, 6], [-1, 6], [1, 4], [2, 3]].forEach(([a, b]) => q.P(a, b, '#c8382e')); [[6, 7], [7, 7], [8, 7], [7, 8], [7, 9], [6, 8], [8, 8]].forEach(([a, b]) => q.P(a, b, '#c8382e')); q.R(-3, 9, 6, 1, '#6a5a4a'); q.R(-2, 10, 4, 1, '#6a5a4a'); }, -2, -11 + w, '#6a5638'); wing(-12, -6 + w, 2, 3); wing(8, -6 + w, 2, 3); }   // 標題在最下面、指北針朝下：拿反了
    else if (p === 'hang') { wing(-10, -17 - f % 2, 2, 4.4); wing(9, -17 - f % 2, 2, 4.4); }
    else if (p === 'sleep') wing(5, -5, 4, 3.4); else wing(X + 7, Y - 9, 2.6, 4.4);
    if (o.mail) Q.on(q => { q.R(0, 0, 9, 6, '#fffaf0'); q.line(0, 0, 4, 3, '#cdbfa0'); q.line(8, 0, 4, 3, '#cdbfa0'); q.R(3, 3, 2, 1, '#c8382e'); }, X - 9, Y - 13, '#7a6a52');
    if (p === 'sleep') { top(-2, -16); if (!o.hat && !o.leaf) curl(Q, -2, -14, INK); } else { top(X - 1, Y - 22); if (!o.hat && !o.leaf) curl(Q, X - 1, Y - 20, INK); } }

  // ---------- 行李五種：0 包袱、1 小皮箱、2 登機箱、3 睡袋、4 水壺。small 背在背上 ----------
  function bag(Q, k, x, y, small) { const S = small ? 0 : 1; Q.on(q => { [() => { q.ell(0, -5, 5.4 + S, 4.8 + S, '#d95b4a'); for (let b = -10; b < 0; b++) for (let a = -6; a <= 6; a++) if (q.has(a, b) && (a + 20) % 4 === 0 && (b + 20) % 3 === 0) q.R(a, b, 2, 1, '#fbe6d0'); q.R(-1, -11 - S, 2, 2, '#b5402f'); q.P(-3, -12 - S, '#d95b4a'); q.P(-2, -11 - S, '#d95b4a'); q.P(2, -11 - S, '#d95b4a'); q.P(3, -12 - S, '#d95b4a'); },
    () => { q.R(-6 - S, -9 - S, 13 + S * 2, 9 + S, '#a5693c'); q.R(-6 - S, -9 - S, 13 + S * 2, 1, '#c98a58'); q.R(-4, -9 - S, 2, 9 + S, '#e6c48a'); q.R(3, -9 - S, 2, 9 + S, '#e6c48a'); q.R(-2, -11 - S, 5, 1, '#6e4224'); q.P(-2, -10 - S, '#6e4224'); q.P(2, -10 - S, '#6e4224'); },
    () => { q.R(-4 - S, -12, 9 + S * 2, 11, '#4f86a8'); q.R(-4 - S, -12, 9 + S * 2, 1, '#8fbcd6'); [-2, 1, 4].forEach(a => q.R(a, -10, 1, 8, '#3d6c8a')); q.R(-2, -17, 1, 5, '#8a9298'); q.R(2, -17, 1, 5, '#8a9298'); q.R(-2, -17, 5, 1, '#5c646a'); q.R(-4, -1, 2, 1, '#2c2f34'); q.R(3, -1, 2, 1, '#2c2f34'); q.R(1, -8, 3, 3, '#f7c948'); },
    () => { q.ell(-5, -4, 3, 4, '#6f8f4a'); q.R(-5, -8, 11, 9, '#86a95a'); q.R(-5, -8, 11, 1, '#a9c97c'); q.ell(6, -4, 3, 4, '#a9c97c'); q.ell(6, -4, 1.6, 2.2, '#6f8f4a', { flat: 1 }); q.R(-3, -8, 1, 9, '#6b4a2c'); q.R(2, -8, 1, 9, '#6b4a2c'); },
    () => { q.ell(0, -5, 4.6, 5, '#e9b83e'); q.ell(0, -5, 2.4, 2.6, '#fbe29a', { flat: 1 }); q.R(-1, -12, 3, 3, '#8a5a2c'); q.line(-4, -8, -6, -12, '#8a5a2c'); }][k](); }, x, y, INK); }

  const SOCK = ['#d95b4a', '#5f97b8', '#f0b83a', '#7fa862', '#b07cb4', '#f3a58c'];
  const sock = (q, x, y, c, w) => { q.R(x + w, y, 3, 5, c); q.R(x - 1 + w, y + 4, 4, 2, c); q.R(x + w, y, 3, 1, '#fffaf0'); q.R(x + w, y + 2, 3, 1, sh(c, .35)); };
  const line = (Q, n, W, f) => { Q.on(q => { q.R(-W, -26, 2, 26, '#9a6f48'); q.R(W - 2, -26, 2, 26, '#9a6f48'); }, 0, 0, '#553a24'); for (let x = -W + 1; x < W; x++) Q.P(x, -25 + Math.round((1 - (x / W) ** 2) * 2), '#efe6d2'); const gap = (W * 2 - 8) / Math.max(1, n); Q.on(q => { for (let i = 0; i < n; i++) { const x = Math.round(-W + 4 + gap * (i + .3)); sock(q, x, -24 + Math.round((1 - (x / W) ** 2) * 2), SOCK[i % 6], (f + i) % 4 === 0 ? 1 : 0); } }, 0, 0, INK); };

  // 值日表：一塊小木牌，九個格子；信封：住宿心得；遠遠的小鳥：天上排箭頭用
  const sign = Q => Q.on(q => { q.R(-6, -8, 2, 8, '#8a6242'); q.R(5, -8, 2, 8, '#8a6242'); q.R(-10, -22, 21, 15, '#b98a5c'); q.R(-9, -21, 19, 13, '#fbf4e2'); q.R(-7, -20, 15, 2, '#b33a2f'); for (let i = 0; i < 9; i++) q.R(-7 + (i % 3) * 6, -16 + Math.floor(i / 3) * 3, 3, 2, i === 8 ? '#d9d0bc' : COL[i % 4].b); q.R(3, -10, 3, 1, '#b33a2f'); }, 0, 0, '#4f3320');
  const note = Q => Q.on(q => { q.R(-7, -10, 15, 10, '#fffaf0'); q.line(-7, -10, 0, -5, '#d8c8a4'); q.line(7, -10, 0, -5, '#d8c8a4'); q.R(-1, -6, 3, 3, '#b33a2f'); }, 0, 0, '#6a5638');
  const far = (Q, c, f, dir) => Q.on(q => { const B = COL[c].b, D = sh(B, -.28); q.R(-4, -2, 8, 5, B); q.R(-3, 3, 6, 1, CREAM); q.R(-2, 1, 6, 2, CREAM); q.R(-7, -2, 3, 2, D); q.R(4, -2, 3, 4, B); q.R(5, 1, 2, 1, CREAM); q.R(7, 0, 2, 1, BEAK); q.R(5, -1, 1, 1, INK); if (f % 2) { q.R(-2, 1, 4, 3, D); q.R(-1, 4, 3, 2, D); } else { q.R(-2, -5, 4, 4, D); q.R(-3, -8, 3, 3, D); } }, 0, 0, INK, dir < 0);

  // ---------- 九隻：顏色、行李 ----------
  const CREW = [['隊長', 0, 1], ['小左', 1, 0], ['小右', 2, 2], ['睡睡', 3, 3], ['襪襪', 1, 4], ['郵差', 2, 0], ['大聲', 0, 3], ['數數', 3, 1], ['隔壁隊的', 2, 4]].map(([n, c, b], id) => ({ id, n, c, b }));

  // ---------- 位子（家門口的座標，腳下）：tools/xiaodao/birds/find.js 量草地挑的，spots.js 檢查 ----------
  const AT = {
    1: { mail: [133, 112], line: [86, 78], sit: [[151, 101], [57, 85], [113, 70], [169, 101], [27, 101], [187, 112], [107, 33], [205, 104]], sign: [100, 139], pile: [40, 85], note: [134, 140] },
    2: { mail: [49, 130], line: [68, 109], sit: [[193, 137], [203, 120], [221, 127], [172, 161], [142, 178], [188, 153], [44, 114], [210, 143]], sign: [108, 167], pile: [32, 133], note: [126, 179] },
    3: { mail: [57, 149], line: [200, 168], sit: [[227, 160], [73, 122], [55, 132], [245, 156], [37, 136], [263, 150], [178, 149], [100, 177]], sign: [90, 157], pile: [122, 183], note: [188, 178] },
    4: { mail: [99, 192], line: [108, 175], sit: [[185, 193], [109, 156], [91, 154], [241, 189], [97, 137], [73, 159], [55, 176], [259, 181]], sign: [166, 232], pile: [200, 214], note: [170, 209] },
    5: { mail: [151, 216], line: [244, 187], sit: [[205, 218], [107, 129], [89, 137], [277, 177], [277, 157], [71, 145], [295, 169], [53, 153]], sign: [120, 197], pile: [64, 171], note: [248, 197] },
    6: { mail: [185, 270], line: [84, 175], sit: [[119, 239], [101, 230], [107, 156], [231, 230], [67, 213], [209, 253], [59, 192], [249, 230]], sign: [214, 220], pile: [234, 242], note: [156, 195] },
    7: { mail: [245, 300], line: [144, 207], sit: [[291, 261], [167, 178], [269, 283], [117, 221], [309, 261], [107, 204], [327, 252], [99, 223]], sign: [178, 266], pile: [294, 272], note: [216, 225] },
    8: { mail: [305, 300], line: [204, 205], sit: [[351, 261], [227, 178], [329, 283], [179, 222], [369, 261], [171, 205], [161, 222], [387, 252]], sign: [240, 267], pile: [354, 272], note: [276, 225] },
    9: { mail: [387, 205], line: [264, 121], sit: [[299, 185], [281, 176], [247, 159], [239, 138], [421, 182], [221, 140], [469, 145], [269, 61]], sign: [288, 93], pile: [444, 171], note: [334, 202] },
    10: { mail: [91, 181], line: [38, 150], sit: [[76, 175], [212, 101], [196, 92], [228, 108], [244, 117], [290, 72], [278, 56], [308, 70]], sign: [174, 81], pile: [304, 86], note: [142, 190] },
  };

  // ---------- 今天第幾天、在演什麼 ----------
  // day 1～35（10/25～11/28，台灣時間）、week 1～5、hour；fly：最後一天，''（在院子）、'wrong'（箭頭指錯）、'right'（最後一次）、'gone'（走了）
  function info(now, o = {}) { const d = new Date(now + 288e5), t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), day = o.day >= 1 && o.day <= 35 ? o.day | 0 : Math.round((t - Date.UTC(d.getUTCFullYear(), 9, 25)) / 864e5) + 1; if (day < 1 || day > 35) return null; const h = o.hour != null && o.hour >= 0 ? o.hour : d.getUTCHours() + d.getUTCMinutes() / 60;
    return { day, week: Math.ceil(day / 7), hour: h, fly: day < 35 ? '' : h >= 21 ? 'gone' : h >= 20 ? 'right' : [8, 11, 14, 17].some(q => h >= q && h < q + 2) ? 'wrong' : '' }; }
  const COUNT = [0, 1, 3, 7, 7, 8, 8, 8], countOf = d => d < 8 ? COUNT[d] : 9;   // 第一天一隻，隔天三隻，再隔天七隻，第二週起九隻
  const ORDER = [0, 1, 6, 3, 2, 4, 7, 5, 8];   // 來的順序
  // 院子裡有什麼：[{ kind, x, y, … }]，照前後排好
  function scene(lv, I, o = {}) {
    const A = AT[lv] || AT[3], L = [], add = (kind, p, q = {}) => { if (p) L.push(Object.assign({ kind, x: p[0], y: p[1] }, q)); }, w = I.week, home = !I.fly, wet = o.weather === 'rain', night = !!o.night, last = I.day === 35, pack = I.day >= 33;
    if (I.fly !== 'gone') { if (w >= 2 && I.day < 34) { const n = wet ? 0 : I.day < 9 ? 2 : I.day < 12 ? 4 : w === 2 ? 6 : I.day < 31 ? 8 : 4; add('line', A.line, { n }); } else if (I.day >= 34) add('line', A.line, { n: 1 }); if (w >= 4) add('sign', A.sign); if (w >= 2 && I.day < 33) add('pile', A.pile, { full: w > 2 }); }
    if (I.day >= 34) add('note', A.note); if (I.fly === 'gone') add('line', A.line, { n: 1 });
    if (home) { const seat = [0, 1, 2, 3, null, null, 4, 5, 6]; ORDER.slice(0, countOf(I.day)).forEach(k => { const c = CREW[k], hang = k === 4 && w >= 2 && I.day < 33 && !wet && !night, mail = k === 5 && w >= 3 && !night, free = A.sit[seat[k] == null ? (k === 4 ? 7 : 6) : seat[k]];
        let p = k === 4 ? hang ? [A.line[0] + 5, A.line[1] + 1] : A.sit[7] : k === 5 ? A.mail : free, pose = 'stand'; if (hang) pose = 'hang'; else if (k === 0) pose = 'map'; else if (night || k === 3) pose = 'sleep'; else if (k === 1 || k === 8 && w > 1) pose = 'walk';
        add('bird', p, { who: k, pose, hat: I.day === 7, leaf: wet && I.day !== 7, mail: mail && (w < 5 || !pack) ? 1 : 0, back: pose !== 'map' && (w === 1 || pack) ? c.b : null, flip: (k * 7 + w) % 3 === 0 && k !== 0, lamp: k === 0 && (night || o.weather === 'fog') }); }); }
    return L.sort((a, b) => a.y - b.y || (a.kind === 'bird' ? 1 : -1)); }

  // 這一刻每一樣長什麼樣子：id 一樣就不用重畫
  const hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  function look(e, t, calm) {
    if (e.kind === 'line') return { id: 'line' + e.n + (calm ? 0 : Math.floor(t * 1.6) % 4), dx: 0, dy: 0 }; if (e.kind !== 'bird') return { id: e.kind + (e.full ? 1 : 0), dx: 0, dy: 0 };
    const k = e.who, u = t + k * 1.7, blink = !calm && u % (3.4 + k * .23) < .24; let f = 0, dx = 0, dy = 0, flip = e.flip, pose = e.pose; if (calm) return { id: '', dx, dy, f, flip, pose, blink: false };
    if (pose === 'walk') { const T = u % 9, s = T < 2 ? T / 2 : T < 4.5 ? 1 : T < 6.5 ? 1 - (T - 4.5) / 2 : 0, mv = T < 2 || T >= 4.5 && T < 6.5; dx = Math.round((s * 2 - 1) * 5 * (k % 2 ? 1 : -1)); if (mv) { f = Math.floor(u * 4) % 2; flip = (T < 2) === (k % 2 === 1); } else pose = 'stand'; }
    else if (pose === 'map') f = Math.floor(u / 1.6) % 2; else if (pose === 'hang') f = Math.floor(u * 2) % 2; else if (pose === 'sleep') f = Math.floor(u / 1.1) % 2; else if (u % 7 < .24) dy = -5; else if (u % 7 > 4) flip = !flip;
    return { id: '', dx, dy, f, flip, pose, blink }; }
  const cvs = new Map(), Z0 = 40;
  function sprite(e, v, night) {
    const id = e.kind === 'bird' ? ['b', e.who, v.pose, v.f, v.blink ? 1 : 0, v.flip ? 1 : 0, e.hat ? 1 : 0, e.leaf ? 1 : 0, e.mail, e.back, v.talk ? 1 : 0, night ? 1 : 0].join() : v.id + (night ? 'n' : ''); let c = cvs.get(id); if (c) return c; const Q = pad();
    if (e.kind === 'line') line(Q, e.n, 28, Math.max(0, +v.id.slice(-1))); else if (e.kind === 'sign') sign(Q); else if (e.kind === 'note') note(Q); else if (e.kind === 'pile') { bag(Q, 1, -8, 0); bag(Q, 3, 7, 1); if (e.full) { bag(Q, 0, -6, -10); bag(Q, 4, 8, -8); } }
    else bird(Q, CREW[e.who].c, { pose: v.pose, f: v.f, blink: v.blink, boss: e.who === 0, hat: e.hat, leaf: e.leaf, mail: e.mail, back: e.back, talk: v.talk });
    if (e.kind === 'bird' && v.pose === 'sleep' && v.f) { [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 3], [1, 3], [2, 3]].forEach(([a, b]) => Q.P(8 + a, -22 + b, night ? '#c9d2ee' : '#ffffff')); }
    const L = Q.list(); c = root.document.createElement('canvas'); c.width = 72; c.height = 56; const g = c.getContext('2d'), dim = night && !(e.kind === 'bird' && e.lamp); L.forEach(([x, y, q]) => { g.fillStyle = dim ? mix(q, '#20284a', .5) : night ? mix(q, '#20284a', .16) : q; g.fillRect(36 + (v.flip ? -x : x), Z0 + y, 1, 1); }); if (cvs.size > 300) cvs.clear(); cvs.set(id, c); return c; }

  // 畫在一張跟家門口一樣大的紙上（兩倍細）。box 是要畫的範圍（家門口座標）
  const reach = (e, v) => e.kind === 'line' ? [-31, -29, 62, 32] : e.kind === 'pile' ? [-20, -25, 40, 29] : [v.dx - 18 - (e.lamp ? 28 : 0), v.dy - 38, 40 + (e.lamp ? 28 : 0), 42 - v.dy];   // 這一樣佔到哪裡（兩倍座標，從腳下算）
  function paint(g, L, t, o, box) {
    const V = L.map(e => { const v = look(e, t, o.calm); if (o.talk === e.who && e.kind === 'bird' && t < o.till) v.talk = Math.floor(t * 4) % 2; v.sig = [v.id, v.dx, v.dy, v.f, v.flip ? 1 : 0, v.pose, v.blink ? 1 : 0, v.talk ? 1 : 0].join(); return v; }), at = e => [Math.round((e.x - box[0]) * 2), Math.round((e.y - box[1]) * 2)];
    const old = o.was, rs = L.map((e, i) => { const [x, y] = at(e), q = reach(e, V[i]); return [x + q[0], y + q[1], q[2], q[3]]; }), hit = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1]; let dirty = null;
    if (old && old.L === L) { dirty = []; V.forEach((v, i) => { if (v.sig !== old.sig[i]) dirty.push(old.rs[i], rs[i]); }); if (!dirty.length) return false; }
    o.was = { L, sig: V.map(v => v.sig), rs }; g.save(); if (dirty) { g.beginPath(); dirty.forEach(q => g.rect(...q)); g.clip(); dirty.forEach(q => g.clearRect(...q)); } else g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    L.forEach((e, i) => { if (dirty && !dirty.some(q => hit(q, rs[i]))) return; const v = V[i], [x, y] = at(e), W = e.kind === 'pile' ? 17 : e.kind === 'line' ? 0 : e.kind === 'sign' ? 9 : 10; g.fillStyle = o.night ? 'rgba(10,14,30,.32)' : 'rgba(40,28,18,.24)'; for (let j = -2; j <= 2; j++) { const r = Math.round(W * Math.sqrt(1 - (j / 2.6) ** 2)); if (W) g.fillRect(x + v.dx - r, y + j, r * 2, 1); }
      if (e.lamp && e.pose === 'map') { const q = g.createRadialGradient(x - 14, y - 4, 1, x - 14, y - 4, 30); q.addColorStop(0, 'rgba(255,220,140,.6)'); q.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = q; g.fillRect(x - 46, y - 36, 64, 40); g.fillStyle = '#3a2a30'; g.fillRect(x - 17, y - 10, 6, 10); g.fillStyle = '#ffe9a0'; g.fillRect(x - 16, y - 8, 4, 6); }
      g.drawImage(sprite(e, v, o.night), x + v.dx - 36, y + v.dy - Z0); }); g.restore(); return true; }

  // ---------- 天上的箭頭：九隻排一個「←」，隊伍卻往右邊飛；最後一次才指對 ----------
  const ARROW = [[0, 0], [9, -9], [18, -17], [9, 9], [18, 17], [13, 0], [25, 0], [37, 0], [49, 0]], AW = 64, AH = 48, skyY = lv => lv === 10 ? 26 : lv === 9 ? 26 : 28;
  function arrow(g, t, right, night) {   // t 只看是第幾張（0、1）
    g.clearRect(0, 0, AW * 2, AH * 2); ARROW.forEach(([a, b], i) => { const Q = pad(), f = (t + i) % 2; far(Q, CREW[i].c, f, 1); const x = right ? AW - 8 - a : 8 + a, y = AH / 2 + b; Q.list().forEach(([u, v, c]) => { g.fillStyle = night ? mix(c, '#20284a', .4) : c; g.fillRect(Math.round(x * 2) + u, Math.round(y * 2) + v, 1, 1); }); }); }

  // ---------- 字（| 是先從這裡換行；畫的人先寫，還沒給文組妹妹看）：[誰, 句子]，誰 -1 是大家都可以講 ----------
  const SAY = {
    1: [[0, '休息一下就走。|請問這裡是南邊嗎'], [0, '地圖上有這座島。|名字比較長，好像是別座'], [1, '隊長說左轉。|轉了四次，又看到你家'], [2, '我叫小右。|往右邊走掉的那隻是小左'], [3, '（睡著了，行李還背在背上）'], [4, '行李先不用拆。|……襪子拿一雙出來就好'], [6, '這裡有草！|有草耶！大家快來！']],
    2: [[0, '天氣還不夠冷，|太早到南邊要排隊'], [1, '隊長叫我站左邊。|站好了，牠說是牠的左邊'], [3, '（睡著了，睡袋是別人的）'], [4, '飛的時候不穿襪子，|落地才穿，才會洗這麼多'], [5, '你的信箱好高。|我先練跳'], [7, '一二三四五六七八。|少一隻，我再數一次'], [8, '我是隔壁隊的。|跟錯隊，已經兩個禮拜了']],
    3: [[0, '開會決定下禮拜走。|上禮拜也是這樣決定的'], [4, '九隻鳥，十八隻襪子。|曬出來十七隻，先不要問'], [3, '（睡著了，有人把襪子掛在牠身上曬）'], [5, '你的信我先看過了。|我不識字，放心'], [6, '你家晚餐好香！|隊長叫我不要講！'], [7, '今天數到九隻！|……有一隻是你家信箱'], [8, '隔壁隊寫信問我在哪。|我也想知道']],
    4: [[0, '值日表排好了。|倒垃圾那格是你'], [0, '有人說地圖拿反了。|我看了一下，是島放反了'], [1, '昨天有人來問路，|我請他先休息一下'], [3, '（睡著了，旁邊多了一個枕頭）'], [5, '信我照顏色排好了。|帳單是白的，放最下面'], [6, '我今天很小聲！|這樣有沒有比較小聲！'], [7, '數了九次都是八隻，|乾脆改叫八隻隊'], [8, '隔壁隊到南邊了，寄照片來。|我的位子放了一顆椰子']],
    5: [[0, '這次真的要走。|昨天問了路，對方也迷路'], [1, '排隊的時候我站右邊。|對，我是小左'], [3, '（睡著了，已經自己排好隊）'], [4, '襪子收好了。|有一隻找不到，先送你'], [5, '以後的信要自己收了。|信箱有點高，你加油'], [6, '不要送我們！|……好，可以送到那棵樹'], [7, '九隻！|少的那隻原來是我！'], [8, '我決定跟這隊走。|反正兩隊都不知道路']],
    hat: ['帽子是路上撿的，|剛好一隻一頂', '有鬼來的話叫我們一下，|我們想問路'], back: ['剛剛那個箭頭有沒有很整齊？|方向等一下再改'], rain: ['葉子是跟你院子借的，|雨停就放回去', '地圖淋濕糊掉了。|糊了反而看得懂'], fog: ['今天什麼都看不到，|跟平常差不多'], night: ['（睡著了，在說夢話：左邊，左邊）'], star: ['我在看星星找方向。|剛剛那顆是路燈'], visit: ['你家也有一隊嗎？|那隊應該也是我們', '找主人嗎？門在那邊。|這個方向我們很確定'],
    line: ['（十七隻襪子，每一隻都不一樣）'], sock: ['（剩一隻襪子。留了夾子給你）'], pile: ['（行李拆開了，看起來會住很久）'], sign: ['（值日表：倒垃圾那格寫著你的名字）'], wrong: ['（箭頭指左邊，隊伍往右邊飛）'], right: ['（這次指對了。有一隻飛回來拿襪子，又追上去）'], note: ['（一封給主人的信，先幫他放著）'] };
  function lineFor(e, I, o) { const S = SAY, any = (id, L) => ['', nextOf(id, L)]; if (e.kind === 'sky') return any(I.fly, S[I.fly]); if (e.kind === 'line') return any(I.day >= 34 ? 'sock' : 'line', S[I.day >= 34 ? 'sock' : 'line']); if (e.kind !== 'bird') return any(e.kind, S[e.kind]);
    const k = e.who, n = CREW[k].n, W = S[I.week]; let L = null; if (o.night) L = k === 0 ? S.star : S.night; else if (I.day === 35) L = k === 3 ? null : S.back; else if (I.day === 7 && k !== 3) L = S.hat;
    if (!L) { const own = W.filter(q => q[0] === k).map(q => q[1]); L = own.length ? own.slice() : W.filter(q => q[0] < 0).map(q => q[1]).concat(S.common); if (k !== 3) { if (o.weather === 'rain') L.push(...S.rain); if (o.weather === 'fog') L.push(...S.fog); if (o.visit) L.unshift(S.visit[k % 2]); } }
    const t = nextOf(k + ':' + I.day, L); return [/^（/.test(t) ? '' : n, t]; }
  SAY.common = ['隊長說再五分鐘。|這句話上禮拜講的', '我負責看隊長。|隊長負責看地圖'];

  // ---------- 住宿心得：一張可以存的紙 ----------
  const NOTE = { title: '住宿心得', body: ['原本說休息一下，住了三十五天', '草很軟，風很會曬襪子', '信箱有點高，晚餐很香', '沒有附早餐，隊長說下次先問', '缺點是離南邊有點遠'], star: '五顆星', tail: '明年十月底，應該還會再迷路一次', sign: '九隻　敬上（數過了）' };
  function notePaint(g, o = {}) {
    const W = 1080, H = 1392, SE = "'Noto Serif TC',serif", SA = "'Noto Sans TC',sans-serif"; g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9c9a4'; g.lineWidth = 3; g.strokeRect(44, 44, W - 88, H - 88); g.lineWidth = 1; g.strokeRect(56, 56, W - 112, H - 112);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = '#2c2c2c'; g.font = `700 78px ${SE}`; g.fillText(NOTE.title, W / 2, 178); g.fillStyle = '#8e8070'; g.font = `400 30px ${SA}`; g.fillText(`${o.place || '我的小島'}・${o.date || ''}`, W / 2, 236);
    g.textAlign = 'left'; g.font = `500 44px ${SE}`; NOTE.body.forEach((t, i) => { const y = 338 + i * 84; g.fillStyle = '#3e3a36'; g.fillText(t, 132, y); g.fillStyle = 'rgba(142,128,112,.35)'; g.fillRect(120, y + 22, W - 240, 2); });
    const put = (Q, x, y, k) => Q.list().forEach(([a, b, c]) => { g.fillStyle = c; g.fillRect(x + a * k, y + b * k, k, k); }); g.fillStyle = '#3e3a36'; g.fillText(NOTE.star, 132, 790); for (let i = 0; i < 5; i++) { const Q = pad(); Q.on(q => { ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'].forEach((r, v) => [...r].forEach((c, u) => c === '#' && q.P(u, v, v < 3 ? '#fbd66a' : '#f0b83a'))); }, 0, 0, '#a8701c'); put(Q, 310 + i * 66, 752, 5); }
    CREW.forEach((c, i) => { const Q = pad(); bird(Q, c.c, { pose: i === 3 ? 'sleep' : i === 0 ? 'map' : 'stand', boss: i === 0, back: i === 0 ? null : c.b, blink: i === 6 }); put(Q, i < 4 ? 185 + i * 220 : 140 + (i - 4) * 192, i < 4 ? 985 : 1165, 5); });
    g.textAlign = 'center'; g.fillStyle = '#6f665c'; g.font = `500 34px ${SE}`; g.fillText(NOTE.tail, W / 2, 1244); g.textAlign = 'left'; g.fillStyle = '#2c2c2c'; g.font = `500 36px ${SE}`; g.fillText(NOTE.sign, 132, 1306); g.textAlign = 'right'; g.fillStyle = '#b33a2f'; g.font = `500 28px ${SE}`; g.fillText('丼步喱', W - 100, 1306); }
  let open1 = null; function openNote(o) {
    if (open1) return; css(); const box = document.createElement('div'), S9 = root.SaveImg, back = document.activeElement, d = new Date(o.now() + 288e5), date = `${d.getUTCFullYear()}.${d.getUTCMonth() + 1}.${d.getUTCDate()}`; box.id = 'bdnote'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', NOTE.title); box.innerHTML = `<canvas width="1080" height="1392" role="img" aria-label="${NOTE.title}：${NOTE.body.join('，')}，${NOTE.sign}"></canvas><div><button type="button" data-x>收起來</button><button type="button" class="m" data-s>${!S9 || S9.inApp ? '存這張' : navigator.canShare ? '分享這張' : '下載這張'}</button></div>`; document.body.appendChild(box); const cv = box.querySelector('canvas'), draw = () => notePaint(cv.getContext('2d'), { place: o.place, date }); draw(); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("700 78px 'Noto Serif TC'", NOTE.title), document.fonts.load("500 44px 'Noto Serif TC'", NOTE.body.join('') + NOTE.star + NOTE.tail + NOTE.sign + '丼步喱'), document.fonts.load("400 30px 'Noto Sans TC'", o.place + date)]).then(() => open1 && draw(), () => { });
    const mark = () => !!(history.state && history.state.bdnote), close = pop => { if (!open1) return; open1 = null; removeEventListener('popstate', onPop); removeEventListener('keydown', onKey, true); box.remove(); if (!pop && mark()) history.back(); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); }, onPop = () => { if (mark()) return; const si = document.getElementById('saveimg'); if (si) { si.remove(); history.pushState(Object.assign({}, history.state, { bdnote: 1 }), ''); return; } close(true); }, onKey = e => { if (document.getElementById('saveimg')) return; if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Tab') { const B = [...box.querySelectorAll('button')]; e.preventDefault(); B[(B.indexOf(document.activeElement) + 1) % 2].focus(); } };
    open1 = { close }; history.pushState(Object.assign({}, history.state, { bdnote: 1 }), ''); addEventListener('popstate', onPop); addEventListener('keydown', onKey, true); box.onclick = e => { if (e.target === box) close(); }; box.querySelector('[data-x]').onclick = () => close(); let busy = 0; box.querySelector('[data-s]').onclick = async () => { if (busy) return; busy = 1; try { const f = await new Promise(ok => cv.toBlob(ok, 'image/png')); await S9.save(new File([f], 'dongbuli-birds.png', { type: 'image/png' }), { title: NOTE.title, text: '九隻迷路的鳥留下來的住宿心得' }); } catch (e) { o.toast('存不起來，再按一次'); } busy = 0; }; box.querySelector('[data-s]').focus({ preventScroll: true }); }


  // ---------- 放到家門口上面。o { stage, canvas, pic（XiaodaoDoor.render 回傳的）, lv, scale, night, weather, info, visit, calm, pause, place, now, toast } ----------
  const CSS = `.bdlay{position:absolute;pointer-events:none;image-rendering:pixelated;will-change:transform;contain:strict}.bdsky{will-change:transform}
.bdbub{position:absolute;z-index:6;pointer-events:none;max-width:min(260px,calc(100% - 16px));padding:8px 13px 9px;background:#fcfaf8;color:#2c2c2c;border-radius:5px;box-shadow:0 3px 10px rgba(0,0,0,.24);font:500 15px/1.6 'Noto Serif TC',serif;letter-spacing:.03em;text-align:center}.bdbub[hidden]{display:none}.bdbub span{display:inline-block}.bdbub b{display:block;font:500 11px/1.6 'Noto Sans TC',sans-serif;color:#8e8070;letter-spacing:.1em}.bdbub::after{content:'';position:absolute;bottom:-13px;left:var(--tx,50%);margin-left:-7px;border:7px solid transparent;border-top-color:#fcfaf8}.bdbub.dn::after{bottom:auto;top:-13px;border-top-color:transparent;border-bottom-color:#fcfaf8}
#bdnote{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px 20px calc(20px + env(safe-area-inset-bottom));background:rgba(30,24,20,.82)}#bdnote canvas{max-width:100%;min-height:0;flex:0 1 auto;max-height:calc(100% - 66px);box-shadow:0 10px 30px rgba(0,0,0,.45)}#bdnote div{display:flex;gap:10px;width:100%;max-width:360px}#bdnote button{flex:1;min-height:48px;border:1px solid rgba(239,228,207,.5);border-radius:4px;background:none;color:#efe4cf;font:14px 'Noto Sans TC',sans-serif;letter-spacing:.14em;cursor:pointer}#bdnote button.m{background:#efe4cf;color:#2c2622}#bdnote button:focus-visible{outline:2px solid #d9a441;outline-offset:2px}`;
  const css = () => { if (document.getElementById('bdcss')) return; const s = document.createElement('style'); s.id = 'bdcss'; s.textContent = CSS; document.head.appendChild(s); };
  let N0 = {}; const nextOf = (id, L) => { const n = N0[id] = N0[id] == null ? 0 : N0[id] + 1; return L[n % L.length]; };
  function mount(o) {
    css(); const { stage, canvas, pic, lv, info: I } = o, L = scene(lv, I, o), z = o.scale, a = canvas.getBoundingClientRect(), b = stage.getBoundingClientRect(), X0 = a.left - b.left, Y0 = a.top - b.top, els = []; let T = 0, bub = null, bt = 0, dead = false;
    const st = { night: o.night, calm: o.calm, was: null, talk: -1, till: 0 }, now = () => performance.now() / 1000; let lay = null, box = null, sky = null;
    if (L.length) { const x0 = Math.max(0, Math.min(...L.map(e => e.x)) - 20), x1 = Math.min(pic.W, Math.max(...L.map(e => e.x)) + 20), y0 = Math.max(0, Math.min(...L.map(e => e.y)) - 21), y1 = Math.min(pic.H, Math.max(...L.map(e => e.y)) + 5); box = [Math.floor(x0), Math.floor(y0), Math.ceil(x1 - Math.floor(x0)), Math.ceil(y1 - Math.floor(y0))]; lay = document.createElement('canvas'); lay.width = box[2] * 2; lay.height = box[3] * 2; lay.className = 'bdlay'; lay.setAttribute('aria-hidden', 'true'); lay.style.cssText = `left:${X0 + box[0] * z}px;top:${Y0 + box[1] * z}px;width:${box[2] * z}px;height:${box[3] * z}px`; canvas.insertAdjacentElement('afterend', lay); els.push(lay); paint(lay.getContext('2d'), L, o.calm ? 0 : now(), st, box); }
    let ans = [];
    if (I.fly === 'wrong' || I.fly === 'right') {   // 飛過去，過一會兒又從同一邊飛出來（牠們在繞圈）。位移、拍翅膀都是瀏覽器自己的動畫，不佔手機
      const w = document.createElement('div'); w.className = 'bdlay'; w.setAttribute('aria-hidden', 'true'); w.style.cssText = `left:${X0}px;top:${Y0}px;width:${a.width}px;height:${a.height}px;overflow:hidden`; sky = document.createElement('div'); sky.className = 'bdlay bdsky'; sky.style.cssText = `left:0;top:${(skyY(lv) - AH / 2) * z}px;width:${AW * z}px;height:${AH * z}px`;
      const F = [0, 1].map(n => { const c = document.createElement('canvas'); c.width = AW * 2; c.height = AH * 2; c.className = 'bdlay'; c.style.cssText = 'left:0;top:0;width:100%;height:100%;opacity:' + (n ? 0 : 1); arrow(c.getContext('2d'), n, I.fly === 'right', o.night); sky.appendChild(c); return c; }); w.appendChild(sky); canvas.insertAdjacentElement('afterend', w); els.push(w); const go = q => `translate3d(${Math.round(q * z)}px,0,0)`; sky.style.transform = go(pic.W / 2 - AW / 2);
      if (!o.calm && sky.animate) { ans = [sky.animate([{ transform: go(-AW), offset: 0 }, { transform: go(pic.W), offset: .9 }, { transform: go(pic.W), offset: 1 }], { duration: 30000, iterations: Infinity }), ...F.map((c, n) => c.animate([{ opacity: n ? 0 : 1, easing: 'step-end' }, { opacity: n ? 1 : 0, offset: .5, easing: 'step-end' }, { opacity: n ? 1 : 0 }], { duration: 560, iterations: Infinity }))]; ans[0].currentTime = Date.now() % 30000; } }
    const skyX = () => sky ? (sky.getBoundingClientRect().left - canvas.getBoundingClientRect().left) / z : 0;
    let run = true; const tick = () => { T = 0; if (dead) return; const rest = !!(o.pause && o.pause()); if (rest === run) { run = !rest; ans.forEach(q => run ? q.play() : q.pause()); } if (!rest && lay) paint(lay.getContext('2d'), L, now(), st, box); T = setTimeout(tick, rest ? 500 : 240); }; if (!o.calm) T = setTimeout(tick, 240);   // 一秒約四張：像素小鳥夠了，手機才不會熱
    const hide = () => { clearTimeout(bt); if (bub) bub.hidden = true; };
    const say = (x, y, top, name, line) => { hide(); if (!bub) { bub = document.createElement('div'); bub.className = 'bdbub'; bub.setAttribute('role', 'status'); stage.appendChild(bub); els.push(bub); } bub.innerHTML = (name ? `<b>${name}</b>` : '') + line.split('|').map(q => `<span>${q}</span>`).join(''); bub.hidden = false; bub.style.left = '8px'; const w = bub.offsetWidth, h = bub.offsetHeight, cx = X0 + x * z, l = clamp(cx - w / 2, 8, Math.max(8, b.width - w - 8)), up = Y0 + top * z - h - 9, dn = up < 6; bub.classList.toggle('dn', dn); bub.style.left = l + 'px'; bub.style.top = (dn ? Y0 + y * z + 12 : up) + 'px'; bub.style.setProperty('--tx', clamp(cx - l, 14, w - 14) + 'px'); bt = setTimeout(hide, 4600); };
    const boxOf = e => e.kind === 'line' ? [e.x - 15, e.y - 14, 30, 14] : e.kind === 'pile' ? [e.x - 9, e.y - 12, 18, 13] : e.kind === 'sign' ? [e.x - 6, e.y - 12, 12, 13] : e.kind === 'note' ? [e.x - 5, e.y - 6, 10, 7] : [e.x - 7, e.y - 13, 14, 14];
    const find = (px, py, loose) => { let r = null, n = 99; const sx = skyX(); L.concat(sky ? [{ kind: 'sky', x: sx + AW / 2, y: skyY(lv) + AH / 2 }] : []).forEach(e => { const q = e.kind === 'sky' ? [sx, skyY(lv) - AH / 2, AW, AH] : boxOf(e), mx = loose ? Math.max(2, (44 / z - q[2]) / 2) : 1, my = loose ? Math.max(2, (44 / z - q[3]) / 2) : 1; if (px < q[0] - mx || px > q[0] + q[2] + mx || py < q[1] - my || py > q[1] + q[3] + my) return; const d = Math.hypot(px - q[0] - q[2] / 2, py - q[1] - q[3] / 2) - (e.kind === 'bird' ? 6 : 0); if (d < n) { n = d; r = e; } }); return r; };
    const tap = (px, py, loose) => { const e = find(px, py, loose); if (!e) { hide(); return false; } if (e.kind === 'note' && !o.visit) { hide(); openNote(o); return true; } const [who, line] = lineFor(e, I, o), q = e.kind === 'sky' ? [0, skyY(lv) - AH / 2] : boxOf(e); if (e.kind === 'bird') { st.talk = e.who; st.till = now() + 1.6; } say(e.x, e.kind === 'sky' ? skyY(lv) + 22 : e.y, q[1], who, line); return true; };
    return { L, tap, hide, find, state: () => ({ sx: skyX(), st, box, I }), off() { dead = true; clearTimeout(T); clearTimeout(bt); ans.forEach(q => q.cancel()); els.forEach(e => e.remove()); } }; }

  root.XiaodaoBirds = { COL, CREW, AT, SAY, NOTE, info, scene, look, paint, sprite, arrow, countOf, lineFor, mount, openNote, notePaint, bird, bag, line, sock, pad, pumpkin, leaf };
})(typeof window !== 'undefined' ? window : globalThis);
