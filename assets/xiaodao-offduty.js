// 我的小島：雇員被抓包（2026-12-26，開關 OFFDUTY_ON）。一開門，雇員正在很認真地做怪事，發現你了，馬上裝忙。屋裡有雇員才載
//   演 4.2 秒 → 頭上驚嘆號 .7 秒 → 手忙腳亂裝忙 1.5 秒 → 平常。同一間房每 3 小時一段，照日期和時段輪（不抽籤）
//   雇員的走位、動作、台詞（xiaodao-staff.js）完全沒動：演的時候把他從 A.walkers 拿出來，用 staffAnim.props 畫；演完放回去，照原本的走
//   純畫面：不進存檔、不送後端、不碰錢；存證照只存在玩家的手機（SaveImg）
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, ST = root.XiaodaoStaff, TACT = 4.2, TBANG = .7, TBUSY = 1.5, TOTAL = TACT + TBANG + TBUSY, SHADOW = (46 << 24 | 18 << 16 | 28 << 8 | 40) >>> 0;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), memoM = new Map(), mix = (a, b, t) => { const id = a + b + t; let v = memoM.get(id); if (!v) { const p = hex(a), q = hex(b); memoM.set(id, v = '#' + p.map((w, i) => Math.round(w + (q[i] - w) * t).toString(16).padStart(2, '0')).join('')); } return v; }, sh = (c, d) => mix(c, d > 0 ? '#ffffff' : '#1a1420', Math.abs(d));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sin = Math.sin, PI = Math.PI;

  // ---------- 一張像素紙：(0, 0) 是腳下，y 往上是負的 ----------
  function pad() {
    const m = new Map(), key = (x, y) => (y + 400) * 1000 + x + 400, P = (x, y, c) => { if (c == null) return; x = Math.round(x); y = Math.round(y); m.set(key(x, y), [x, y, c]); }, has = (x, y) => m.has(key(x, y));
    const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
    const ell = (cx, cy, rx, ry, c, o = {}) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const u = (x - cx) / (rx + .25), v = (y - cy) / (ry + .25), d = u * u + v * v; if (d > 1 || o.cut && o.cut(x, y, u, v)) continue; let q = typeof c === 'function' ? c(x, y, u, v) : c; if (!q) continue; const l = -u * .55 - v * .8; if (!o.flat) q = l > .52 ? sh(q, .16) : l < -.5 ? sh(q, -.17) : q; P(x, y, q); } };
    const art = (rows, x, y, pal) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) P(x + i, y + j, pal[ch]); }));
    const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) P(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
    const ink = c => { const add = []; m.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (!has(x + a, y + b)) add.push([x + a, y + b]); })); add.forEach(([x, y]) => P(x, y, c)); };
    const on = (fn, x = 0, y = 0, c) => { const q = pad(); fn(q); if (c) q.ink(c); q.list().forEach(([a, b, k]) => P(a + x, b + y, k)); };
    const shadow = (cx, cy, rx) => { for (let y = -2; y <= 2; y++) for (let x = -Math.ceil(rx); x <= rx; x++) if ((x / rx) ** 2 + (y / 2.4) ** 2 <= 1 && !has(Math.round(cx + x), Math.round(cy + y))) P(cx + x, cy + y, SHADOW); };
    return { P, R, ell, art, line, ink, on, has, shadow, m, list: () => [...m.values()] }; }

  // ---------- 一位雇員：身體用原本的畫法，兩隻手可以自己擺 ----------
  // L、R 是畫面上左邊、右邊那隻手：[[手肘 x, y], [手 x, y]]，沒給就照原本垂著；behind 手畫在身體後面
  const colorsOf = (k, c) => { const f = X.FURN[k]; return f.colors[c] || f.colors[0]; };
  const bodies = new Map();
  function body(k, c, dir, step, cutL, cutR) {
    const id = [k, c, dir, step, cutL, cutR].join(); let v = bodies.get(id); if (v) return v; const men = +k[2] < 5, kim = k === 'st9', drop = step === 1 ? 1 : 0, L = ST.pixels(k, c, { dir, step, pose: 'off' }), hair = new Set(L.filter(q => q[1] < -31 + drop).map(q => q[2])), out = [], add = [];
    const lim = r => men ? r >= 11 && r <= 22 ? 4 : 99 : r === 12 || r === 14 ? 4 : r === 13 || r >= 15 && r <= (kim ? 19 : 18) ? 3 : kim && (r === 20 || r === 21) ? 4 : 99, edge = r => men ? r >= 12 && r <= 16 : r >= 12 && r <= 15 || kim && r <= 20 && r > 15;
    L.forEach(q => { const r = q[1] + 34 - drop, a = Math.abs(q[0]); if (a >= lim(r) && (q[0] < 0 ? cutL : cutR) && !(r < 20 && !men && !kim && hair.has(q[2])) && !(r < 12 && hair.has(q[2]))) return; out.push([q[0], q[1], q[2]]); });
    const at = new Map(out.map(q => [q[0] + ',' + q[1], q[2]])); for (let r = 12; r <= 20; r++) if (edge(r)) [-1, 1].forEach(s => { if (!(s < 0 ? cutL : cutR)) return; const n = lim(r), y = r - 34 + drop, c0 = at.get((n - 1) * s + ',' + y); if (c0 && !at.has(n * s + ',' + y)) add.push([n * s, y, sh(c0, -.45)]); });
    v = out.concat(add); bodies.set(id, v); return v; }
  function arm(Q, k, c, side, E, H, o = {}) { const men = +k[2] < 5, K = ST.skinOf(colorsOf(k, c).skin), kim = colorsOf(k, c).kimono, S = [side * (men ? 5 : 3), -21], sl = k === 'st4' ? '#2f3239' : kim || K.b, w = men ? 3 : 2;
    Q.on(q => { const seg = (a, b, col) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), steep = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]); for (let i = 0; i <= n; i++) { const x = Math.round(a[0] + (b[0] - a[0]) * i / n), y = Math.round(a[1] + (b[1] - a[1]) * i / n); for (let u = 0; u < w; u++) { const col2 = u === 0 ? sh(col, .12) : u === w - 1 ? sh(col, -.13) : col; if (steep) q.P(x + u - 1, y, col2); else q.P(x, y + u - 1, col2); } } };
      if (kim) { for (let v = 0; v < 6; v++) q.R(Math.round((E[0] + H[0]) / 2) - 1, Math.round((E[1] + H[1]) / 2) + v, 3, 1, sh(kim, -.1)); }
      seg(S, E, sl); seg(E, H, sl); if (k === 'st1' || k === 'st4') { const x = H[0] - Math.sign(H[0] - E[0]), y = H[1] - Math.sign(H[1] - E[1]); q.R(x - 1, y - 1, 3, 2, '#f6f3ec'); } const hc = k === 'st4' ? '#fbf8f0' : K.b; if (o.noHand) return; q.R(H[0] - 1, H[1] - 1, men ? 3 : 2, 3, hc); q.P(H[0] - 1, H[1] - 1, sh(hc, .2)); }, 0, 0, k === 'st4' ? '#17181c' : kim ? sh(kim, -.5) : K.o); }
  function man(Q, x, y, k, c, o = {}) { const q = pad(), b = o.behind || ''; if (o.L && b.includes('L')) arm(q, k, c, -1, ...o.L); if (o.R && b.includes('R')) arm(q, k, c, 1, ...o.R); if (o.mid0) o.mid0(q); body(k, c, o.dir | 0, o.step | 0, !!o.L, !!o.R).forEach(p => q.P(...p)); if (o.face) o.face(q, face(q, k, c, o.dir | 0)); if (o.mid) o.mid(q); if (o.L && !b.includes('L')) arm(q, k, c, -1, ...o.L); if (o.R && !b.includes('R')) arm(q, k, c, 1, ...o.R); if (o.top) o.top(q); const up = o.up || 0; q.list().forEach(([a, d, e]) => Q.P(x + a, y + d - up, e)); Q.shadow(x, y + 1, 7); }
  // 臉：欄 c 是朝左前那張的第幾欄（5～6、9～10 眼睛，7～8 嘴）
  function face(q, k, c, dir) { const K = ST.skinOf(colorsOf(k, c).skin), f = dir === 1 ? -1 : 1, set = (col, r, v) => q.P((col - 8) * f, r - 34, v); return { K, set, skin: () => { [5, 6, 9, 10].forEach(u => { set(u, 6, K.b); set(u, 7, K.b); }); }, shut: () => { [5, 6, 9, 10].forEach(u => { set(u, 6, K.b); set(u, 7, '#472e30'); }); }, wide: () => { [5, 9].forEach(u => { set(u, 6, '#ffffff'); set(u + 1, 6, '#ffffff'); set(u, 7, '#ffffff'); set(u + 1, 7, '#ffffff'); set(u + (u === 5 ? 1 : 0), 7, '#2f2024'); }); }, mouth: (rows, y = 9) => rows.forEach((r, j) => [...r].forEach((ch, i) => { const v = { d: '#7a2c30', w: '#ffffff', l: '#c8515a', s: K.b, k: K.k }[ch]; if (v) set(6 + i, y + j, v); })) }; }

  // ---------- 小道具 ----------
  const TRAY = (Q, x, y, w = 8) => Q.on(q => { q.R(-w, 0, w * 2 + 1, 1, '#e4e8ea'); q.R(-w + 1, 1, w * 2 - 1, 1, '#a4abb0'); }, x, y, '#5f666c');
  const glass = (Q, x, y, c = '#a8d4e8') => Q.on(q => { q.R(-1, -4, 3, 4, '#eef6f8'); q.R(-1, -2, 3, 2, c); q.P(-1, -4, '#ffffff'); }, x, y, '#6f8894');
  const spark = (Q, x, y, c = '#fff6c8') => { [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => Q.P(x + a, y + b, c)); };
  const bang = (Q, x, y, s = 0) => Q.on(q => { q.R(-1, -8 - s, 3, 6 + s, '#d23a30'); q.R(-1, -1, 3, 2, '#d23a30'); q.R(-1, -8 - s, 1, 6 + s, '#ee7a68'); }, x, y, '#ffffff');
  const speed = (Q, x, y, t, c = '#ffffff') => { for (let n = 0; n < 3; n++) { const k = (t * 14 + n * 5) % 12; Q.R(x + k, y - n * 4, 4 - (n % 2), 1, c); } };
  const cloud = (Q, x, y, w, h, fn) => Q.on(q => { q.R(-(w >> 1), -h, w, h, '#fcfaf8'); q.R(-1, 0, 3, 1, '#fcfaf8'); q.P(0, 1, '#fcfaf8'); fn(q); }, x, y, '#6a5f56');
  const sweat = (Q, x, y, t) => { if (Math.floor(t * 8) % 2) return; [[0, 0], [0, 1], [1, 1]].forEach(([a, b]) => Q.P(x + a, y + b, '#8fd0ea')); };

  // ---------- 十一段。p：0 在演、2 裝忙；t 這一段的秒數；驚嘆號那 .7 秒是在演的最後一張定住再跳一下 ----------
  const SCARF = ['#c4463c', '#f3e6c4'];
  const floorScarf = (Q, n, x0, y0) => { for (let i = 0; i < n; i++) { const a = i / 7.5, x = x0 - i * .52 + sin(a) * 3, y = y0 + sin(a * 1.1) * 4.4 + i * .02; Q.on(q => q.R(0, 0, 4, 3, SCARF[Math.floor(i / 5) % 2]), x, y); Q.P(x, y + 3, '#7a2a26'); } };
  const cups = (Q, x, n, lean) => { for (let i = 0; i < n; i++) Q.on(q => { q.R(-3, -4, 7, 4, '#dff0f5'); q.R(-3, -4, 7, 1, '#ffffff'); q.R(-2, -3, 1, 3, '#ffffff'); q.R(3, -3, 1, 3, '#a9cbd6'); }, x + Math.round(lean * i * i / 40), -i * 4, '#7598a6'); };
  const RAG = (Q, x, y, f) => Q.on(q => { q.R(-5, -1, 10, 3, '#f7f4ec'); q.R(-5, 0, 10, 1, '#7fa9cf'); q.R(-4 + (f ? 1 : 0), -2, 7, 1, '#ffffff'); }, x, y, '#8b8578');
  const HANDS = [['.ooo.', 'ooooo', 'ooooo', '.ooo.'], ['o...o', '.o.o.', '.ooo.', '.ooo.'], ['o.o.o', 'ooooo', 'ooooo', '.ooo.']];   // 石頭、剪刀、布
  const SMILE = [['.....', 's...s', '.sss.'], ['sssss', 'swwws', '.sss.'], ['.....', '....s', 'sss..'], ['sssss', 'srrrs', '.sss.'], ['.....', 'sssss', '.....']];
  const bagT = (Q, x, y) => Q.on(q => { q.ell(0, -6, 7, 6.6, '#4a5560'); q.ell(2, -4, 4, 3.6, '#3d4751', { flat: 1 }); q.R(-2, -14, 5, 2, '#4a5560'); q.P(-3, -15, '#4a5560'); q.P(3, -15, '#4a5560'); q.R(-4, -9, 2, 3, '#7d8a96'); }, x, y, '#232a30');
  const binoc = (q, x, y) => q.on(b => { b.R(-5, -2, 4, 5, '#f0b83a'); b.R(1, -2, 4, 5, '#f0b83a'); b.R(-5, -2, 4, 1, '#ffdc7c'); b.R(1, -2, 4, 1, '#ffdc7c'); b.R(-1, -1, 2, 2, '#a87414'); b.R(-5, 1, 4, 2, '#9fd4ea'); b.R(1, 1, 4, 2, '#9fd4ea'); b.P(-5, 1, '#ffffff'); b.P(1, 1, '#ffffff'); }, x, y, '#4a3208');
  const remote = (q, x, y, v) => q.on(b => { v ? b.R(0, 0, 3, 8, '#e9e4d6') : b.R(0, 0, 9, 3, '#e9e4d6'); b.P(1, 1, '#e0503f'); if (v) { [3, 5].forEach(n => { b.P(0, n, '#5d6670'); b.P(2, n, '#5d6670'); }); } else [3, 5, 7].forEach(n => b.P(n, 1, '#5d6670')); }, x, y, '#3a3630');
  const yarn = (Q, x, y) => Q.on(q => { q.ell(0, -4, 4.4, 4.4, '#c4463c'); q.line(-3, -5, 2, -2, '#e0796c'); q.line(-2, -2, 3, -6, '#e0796c'); }, x, y, '#6e2320');
  const shaker = (q, x, y) => q.on(b => { b.R(-2, -4, 5, 9, '#c3c8c9'); b.R(-2, -4, 2, 9, '#eef2f3'); b.R(2, -4, 1, 9, '#8e9396'); b.R(-1, -7, 3, 3, '#aab0b3'); }, x, y, '#50565a');
  const ringH = (Q, dy, half) => Q.on(q => q.ell(0, -13, 12, 5, (x, y, u, v) => (v > -.12) === half && u * u + v * v > .3 ? Math.floor((Math.atan2(v, u) + PI) / (PI / 4)) % 2 ? '#e8542f' : '#f6f3ec' : null), 0, dy, '#8a2f1c');
  const goggle = (f, y) => { for (let u = 3; u <= 12; u++) f.set(u, y, '#2f3a46'); [5, 9].forEach(u => { f.set(u, y, '#8fd8ee'); f.set(u + 1, y, '#5cb4d4'); f.set(u, y + 1, '#5cb4d4'); f.set(u + 1, y + 1, '#5cb4d4'); }); };
  const lookUp = (q, f) => { f.skin(); [5, 9].forEach(v => { f.set(v, 5, '#ffffff'); f.set(v + 1, 5, '#2f2024'); }); };
  const ACTS = {
    // 1 侍者：頭頂托盤，一個一個往上疊；裝忙：猛擦托盤，頭上還留一個
    1: { by: 'st1', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const n = Math.min(4, 1 + Math.floor(t / .95)), w = sin(t * 3.2), l = Math.round(w * 1.4); man(Q, 0, 0, k, c, { L: [[-9, -19 - l], [-14, -20 - l * 2]], R: [[9, -19 + l], [13, -20 + l * 2]], face: (q, f) => f.mouth(['.kk.']) }); TRAY(Q, l, -38); for (let i = 0; i < n; i++) { const drop = i === n - 1 ? Math.max(0, .18 - t % .95) * 40 : 0; glass(Q, l + Math.round(w * i * .8), -38 - i * 5 - drop); } return; }
        const a = t * 26; man(Q, 0, 0, k, c, { L: [[-8, -16], [-9, -20]], R: [[7, -16], [-1 + Math.round(Math.cos(a) * 3), -23 + Math.round(sin(a) * 2)]], face: (q, f) => f.wide(), top: q => { q.on(b => { b.ell(0, 0, 6, 3, '#d7dcdf'); b.ell(0, 0, 4, 1.8, '#eef2f4', { flat: 1 }); }, -7, -23, '#5f666c'); q.on(b => b.R(-2, -1, 5, 3, '#f0c84a'), -5 + Math.cos(a) * 3, -23 + sin(a) * 1.6, '#8a6a20'); } }); glass(Q, 0, -36); sweat(Q, 7, -32, t); } },
    // 2 調酒師：雪克杯照瀏海；裝忙：亂搖，蓋子飛出去
    2: { by: 'st2', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const s = Math.floor(t * 4) % 4, h = [0, 1, 2, 1][s]; man(Q, t % 2.1 > 1.05 ? -1 : 0, 0, k, c, { L: [[-9, -18], [-11, -25]], R: [[9, -20], [8 - h, -29]], top: q => { shaker(q, -12, -30); q.on(b => { b.R(0, 0, 9, 2, '#8fdcca'); [0, 2, 4, 6, 8].forEach(i => b.R(i, 2, 1, 2, '#5fb8a4')); }, -h, -35, '#1f5a4e'); } }); if (t % 1.05 > .5) spark(Q, -15, -37); return; }
        const u = Math.floor(t * 20) % 2, y = [-22, -32][u], x = [-9, 8][Math.floor(t * 10) % 2]; man(Q, 0, u, k, c, { L: [[-8, -20], [x - 2, y + 2]], R: [[8, -20], [x + 2, y - 1]], face: (q, f) => f.wide(), top: q => shaker(q, x, y) }); Q.on(b => b.R(-1, -1, 3, 3, '#aab0b3'), 14 - t * 5, -36 - sin(Math.min(1, t / 1.3) * PI) * 14, '#50565a'); [[-15, y], [14, y + 3]].forEach(([a, b]) => Q.line(a, b, a, b + 5, '#ffffff')); sweat(Q, 7, -34, t); } },
    // 3 救生員：泳圈套好，在沒有水的地方划；裝忙：吹哨子指揮
    3: { by: 'st3', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const a = t * 4.4, A1 = [-6 + Math.cos(a) * 8, -22 - sin(a) * 9], B1 = [6 + Math.cos(a) * 8, -22 + sin(a) * 9], bob = Math.round(sin(t * 4.4)); ringH(Q, -bob, false); man(Q, 0, -bob, k, c, { L: [[-9, -20], A1.map(Math.round)], R: [[9, -20], B1.map(Math.round)], face: (q, f) => { goggle(f, 6); f.mouth(t % 1.4 > .7 ? ['.dd.'] : ['.kk.']); } }); ringH(Q, -bob, true); return; }
        const u = Math.floor(t * 7) % 2, m = u ? 1 : -1; ringH(Q, 0, false); man(Q, 0, 0, k, c, { dir: u, L: u ? [[-8, -25], [-8, -33]] : [[-10, -21], [-16, -22]], R: u ? [[10, -21], [15, -22]] : [[8, -25], [7, -33]], face: (q, f) => { goggle(f, 3); f.set(7, 9, '#e8c35a'); f.set(6, 9, '#e8c35a'); f.set(5, 9, '#c99a30'); } }); ringH(Q, 0, true); [[6, -28], [8, -26], [7, -23]].forEach(([a, b]) => Q.R(m * a - (m < 0 ? 2 : 0), b, 3, 1, '#ffffff')); } },
    // 4 管家：圍巾越打越長；裝忙：整條掛在手臂上當毛巾，毛線球滾走了
    4: { by: 'st4', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const u = Math.floor(t * 7) % 2, n = 34 + Math.floor(t * 9); floorScarf(Q, n, -6, 3); yarn(Q, 13, 3 + (t % 1.1 > .9 ? -1 : 0)); Q.line(12, -3, 4, -15, '#c4463c'); man(Q, 0, 0, k, c, { L: [[-9, -15], [-4, -16 - u]], R: [[9, -15], [3, -17 + u]], face: (q, f) => f.shut(), top: q => { q.on(b => { for (let j = 0; j < 17; j++) b.R(-3 + (j > 11 ? -1 : 0), j, 6, 1, SCARF[Math.floor(j / 4) % 2]); }, -1, -15, '#6e2320'); q.line(-9, -21 + u, 4, -14, '#e8d9a8'); q.line(8, -21 - u, -4, -14, '#fff6d8'); } }); return; }
        const b0 = Math.floor(t * 9) % 2; floorScarf(Q, 56, -9, 3); man(Q, 0, b0, k, c, { L: [[-9, -17], [-15, -19]], R: [[8, -17], [4, -20]], face: (q, f) => { if (b0) f.shut(); }, top: q => q.on(b => { for (let j = 0; j < 18; j++) b.R(-4 + (j % 5 === 4 ? 1 : 0), j, 9, 1, SCARF[Math.floor(j / 4) % 2]); b.R(-3, -2, 7, 2, SCARF[0]); }, -12, -19, '#6e2320') }); yarn(Q, 13 + t * 5, 3); sweat(Q, 7, -31, t); } },
    // 5 美女侍者：托盤當方向盤；裝忙：端回來，水杯在上面滑
    5: { by: 'st5', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const a = sin(t * 2.3) * 1.05, ln = Math.round(sin(t * 2.3) * 2), hx = d => [Math.round(-1 + Math.cos(a + d) * 7), Math.round(-15 + sin(a + d) * 7)]; speed(Q, 9, -5, t); speed(Q, -20, -9, t + .4); man(Q, ln, Math.floor(t * 12) % 2 ? 0 : -1, k, c, { L: [[-7, -17], hx(PI)], R: [[7, -17], hx(0)], face: (q, f) => f.mouth(['.kk.']), mid: q => q.on(b => { b.ell(0, 0, 7, 6.4, '#cfd5d8'); b.ell(0, 0, 5, 5, '#e9edef', { flat: 1 }); b.line(Math.cos(a) * 5, sin(a) * 5, -Math.cos(a) * 5, -sin(a) * 5, '#aeb5b9'); b.line(0, 0, Math.cos(a + PI / 2) * 5, sin(a + PI / 2) * 5, '#aeb5b9'); b.R(-1, -1, 3, 3, '#8e9396'); }, -1, -15, '#5f666c') }); if (t % 2.1 < .3) [[-14, -26], [-16, -23], [-14, -20]].forEach(([x, y]) => Q.R(x, y, 3, 1, '#ffffff')); return; }
        const s = Math.round(sin(t * 13) * 5); man(Q, 0, 0, k, c, { L: [[-7, -16], [-9, -19]], R: [[6, -21], [-6 + s, -26]], face: (q, f) => f.wide() }); TRAY(Q, -9 + Math.round(s / 3), -21, 7); glass(Q, -9 + s, -21); sweat(Q, 6, -31, t); } },
    // 6 美女調酒師：杯子塔比她高；裝忙：站到前面擋，塔還是比頭高
    6: { by: 'st6', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const n = 7 + Math.min(3, Math.floor(t / 1.05)), q0 = t % 1.05, up = n > 8 ? 2 : 0, l = sin(t * 3) * 1.6, top = -n * 4; cups(Q, -14, n, l); const hold = t < 3.15, hy = hold ? clamp(top - 2 - (q0 < .8 ? 5 - q0 * 6 : 0), -46, -20) : -20; man(Q, 1, 0, k, c, { up, L: [[-7, hold ? -25 : -18], [-10, Math.round(hy) + up]], R: [[6, -17], [5, -13]], face: (q, f) => f.mouth(['.kk.']) }); if (hold) glass(Q, -11, hy + 1, '#dff0f5'); if (up) { Q.R(-1, -1, 2, 2, '#232323'); Q.R(2, -1, 2, 2, '#232323'); } return; }
        const l = sin(t * 11) * 5; cups(Q, -12, 11, l); man(Q, -11, 2, k, c, { L: [[-8, -20], [-12, -17]], R: [[7, -20], [11, -17]], face: (q, f) => { f.wide(); f.mouth(['wwww']); } }); sweat(Q, -4, -31, t); } },
    // 7 美女接待：練五種微笑，第五種很累；裝忙：接電話，線沒有插
    7: { by: 'st7', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const n = Math.min(4, Math.floor(t / .84)), M = [['k..k', '.kk.'], ['wwww', '.ll.'], ['..kk', '.k..'], ['dddd', '.ll.'], ['kkkk', '....']][n]; man(Q, 0, n === 4 ? 1 : 0, k, c, { L: [[-7, -18], [-9, -24]], face: (q, f) => { f.mouth(M); if (n === 3) f.shut(); if (n === 4) [5, 6, 9, 10].forEach(u => { f.set(u, 6, f.K.k); f.set(u, 8, f.K.k); }); }, top: q => q.on(b => { b.R(0, 4, 1, 4, '#c99a30'); b.ell(0, 0, 3.4, 4, '#e8c35a'); b.ell(0, 0, 2.2, 2.8, '#cfe8f0', { flat: 1 }); b.P(-1, -1, '#ffffff'); }, -11, -30, '#7a5a1c') }); cloud(Q, 2, -40, 21, 17, q => { q.on(b => { b.ell(0, 0, 5, 5, n === 4 ? '#e6dcae' : '#f6d264', { flat: 1 }); if (n === 3 || n === 1) { b.line(-3, -1, -2, -2, '#5a3a20'); b.line(2, -2, 3, -1, '#5a3a20'); } else { b.R(-3, -2, 2, n === 4 ? 1 : 2, '#5a3a20'); b.R(2, -2, 2, n === 4 ? 1 : 2, '#5a3a20'); } SMILE[n].forEach((r, j) => [...r].forEach((ch, i) => { const v = { s: '#5a3a20', w: '#ffffff', r: '#c8515a' }[ch]; if (v) b.P(i - 2, 1 + j, v); })); }, 0, -10, '#a8842c'); for (let i = 0; i < 5; i++) q.R(-7 + i * 3, -3, 2, 2, i <= n ? '#b33a2f' : '#d8d0c4'); }); return; }
        const u = Math.floor(t * 8) % 2; man(Q, 0, u, k, c, { L: [[-7, -17], [-9, -19]], R: [[7, -22], [6, -27]], face: (q, f) => f.mouth(u ? ['.dd.'] : ['.kk.']), top: q => { q.on(b => { b.R(0, 0, 2, 7, '#34476e'); b.R(-2, 0, 3, 2, '#34476e'); b.R(-2, 5, 3, 2, '#34476e'); }, 5, -30, '#1c2740'); q.on(b => { b.R(0, 0, 5, 6, '#f6f3ec'); b.R(1, 2, 3, 1, '#8f887c'); }, -13, -23, '#6a5f56'); } }); for (let i = 0; i < 26; i++) Q.P(7 + sin(i * 1.3) * 1.6 + i * .16, -23 + i, '#34476e'); Q.on(b => { b.R(0, 0, 3, 3, '#34476e'); b.R(0, 3, 1, 2, '#c9ced2'); b.R(2, 3, 1, 2, '#c9ced2'); }, 11, 1, '#1c2740'); } },
    // 8 美女救生員：望遠鏡找遙控器，遙控器在頭上；裝忙：拿遙控器當無線電
    8: { by: 'st8', play(Q, p, t, S) { const [k, c] = S.who[0]; if (!p) { const d = Math.floor(t / 1.05) % 2, m = d ? 1 : -1; man(Q, 0, 0, k, c, { dir: d, L: [[-7, -21], [m * 3 - 4, -26]], R: [[7, -21], [m * 3 + 4, -26]], mid: q => binoc(q, m * 2, -28) }); remote(Q, -4 + m, -38 - (t % 1.05 < .1 ? 1 : 0), 0); return; }
        const u = Math.floor(t * 9) % 2; man(Q, 0, 0, k, c, { L: [[-7, -20], [-6, -25]], R: [[7, -17], [8, -24 - u * 3]], face: (q, f) => f.mouth(u ? ['.dd.'] : ['.kk.']), mid: q => { q.line(-2, -22, -1, -17, '#3a3f48'); q.line(3, -22, 2, -17, '#3a3f48'); binoc(q, 0, -16); }, top: q => remote(q, -8, -32, 1) }); [[-11, -29], [-13, -27], [-11, -25]].forEach(([x, y]) => Q.R(x - u, y, 2, 1, '#ffffff')); } },
    // 9 女將：跟抹布賽跑（走得開才真的跑，擠的話原地）；裝忙：擦空氣
    9: { by: 'st9', run: 3, play(Q, p, t, S) { const [k, c] = S.who[0], d = S.dir | 0, m = d ? 1 : -1; if (!p) { const st = [1, 0, 2, 0][Math.floor(t * 9) % 4], u = Math.floor(t * 9) % 2, e = S.run ? clamp((t - .2) / 3.2, 0, 1) : 0, gap = 13 + Math.round(S.run ? sin(e * PI) * 5 : sin(t * 4) * 4), fin = S.run && t >= 3.4; man(Q, 0, u && !fin ? -1 : 0, k, c, { dir: d, step: fin ? 0 : st, L: [[-7, -17 - u * 2], [-7 + m * 3, -21 - u * 3]], R: [[7, -19 + u * 2], [7 + m * 3, -24 + u * 3]], face: (q, f) => f.mouth(['.kk.']) }); RAG(Q, m * gap, Math.round(3 + gap * .38), u); if (!fin) speed(Q, -m * 10 - (m > 0 ? 12 : 0), -3, t); else Q.on(q => { q.R(0, -13, 1, 12, '#8a6242'); q.R(1, -13, 6, 5, '#d23a30'); q.R(3, -12, 1, 3, '#ffffff'); }, m * gap, Math.round(3 + gap * .38), '#5a1f1a'); return; }
        const a = t * 24, hx = -10 + Math.round(Math.cos(a) * 4), hy = -24 + Math.round(sin(a) * 4); man(Q, 0, 0, k, c, { L: [[-7, -20], [hx, hy]], R: [[6, -17], [3, -15]], face: (q, f) => f.shut(), top: q => q.on(b => { b.R(-3, -3, 7, 7, '#f7f4ec'); b.R(-3, 0, 7, 1, '#7fa9cf'); }, hx - 2, hy - 1, '#8b8578') }); if (Math.floor(t * 6) % 2) spark(Q, -18, -31, '#ffffff'); } },
    // 10 雙人：猜拳決定誰倒垃圾，一直平手；裝忙：搶著一起提
    10: { two: 1, play(Q, p, t, S) { const [a, b] = S.who, G = 14; if (!p) { const n = Math.floor(t / 1.05), u = t % 1.05, go = u < .55 ? Math.round(Math.abs(sin(u / .55 * PI * 2)) * 4) : 0, H = [0, 2, 1, 0][n % 4]; bagT(Q, 0, 6); man(Q, -G, 0, ...a, { dir: 1, R: [[8, -16], [9, -20 - go]], face: (q, f) => u > .55 && f.wide() }); man(Q, G, 0, ...b, { dir: 0, L: [[-8, -16], [-9, -20 - go]], face: (q, f) => u > .55 && f.wide() }); if (u > .55) [-G - 1, G + 1].forEach(x => cloud(Q, x, -39, 11, 9, q => q.art(HANDS[H], -2, -7, { o: '#4a4038' }))); return; }
        const s = Math.floor(t * 14) % 2 ? 1 : -1; man(Q, -G + s, 0, ...a, { dir: 1, R: [[8, -15], [11, -16]], face: (q, f) => f.wide() }); man(Q, G + s, 0, ...b, { dir: 0, L: [[-8, -15], [-11, -16]], face: (q, f) => f.wide() }); bagT(Q, s * 2, -3); sweat(Q, -G - 7, -31, t); sweat(Q, G + 7, -31, t + .1); } },
    // 11 雙人：背靠背比身高，兩個都偷偷踮腳；裝忙：一起看天花板
    11: { two: 1, play(Q, p, t, S) { const [a, b] = S.who; if (!p) { const n = Math.min(5, Math.floor(t / .7)), h1 = [0, 0, 2, 2, 4, 4][n], h2 = [0, 1, 1, 3, 3, 5][n], toe = (x, h) => { if (h) { Q.R(x - 2, -h, 2, h + 1, '#6a5a4c'); Q.R(x + 1, -h, 2, h + 1, '#6a5a4c'); } }; toe(-6, h1); toe(6, h2); man(Q, 6, 0, ...b, { dir: 1, up: h2, R: [[7, -17], [5, -13]] }); man(Q, -6, 0, ...a, { dir: 0, up: h1, R: [[7, -30], [6, -38]], L: [[-7, -17], [-5, -13]] }); Q.on(q => q.R(0, 0, 13, 1, '#ffffff'), -7, -39 - Math.max(h1, h2), '#8b8578'); return; }
        const G = 6 + Math.round(clamp(t / .4, 0, 1) * 7), u = Math.floor(t * 7) % 2; man(Q, G, 0, ...b, { dir: 0, L: [[-6, -28], [-7, -36 - u]], face: lookUp }); man(Q, -G, 0, ...a, { dir: 1, R: [[6, -28], [7, -36 + u]], face: lookUp }); if (u) spark(Q, 0, -47); } } };

  // 一張圖：n 第幾段、e 從開始到現在幾秒、S { who: [[款, 顏色], …], dir, run }
  const cache = new Map(), TOP = { 1: -62, 6: -42, 7: -60, 8: -43, 10: -53, 11: -48 };
  function pixels(n, e, S) { e = Math.floor(clamp(e, 0, TOTAL - .01) * 12) / 12; const id = [n, e, S.who, S.dir | 0, S.run ? 1 : 0].join('|'); let v = cache.get(id); if (v) return v; const Q = pad(), A = ACTS[n], p = e < TACT ? 0 : e < TACT + TBANG ? 1 : 2;
    if (p === 1) { const u = e - TACT, up = u < .09 ? 2 : u < .25 ? 4 : u < .34 ? 2 : 0; Q.on(q => A.play(q, 0, TACT - .02, S), 0, -up); (A.two ? n === 11 ? [-7, 7] : [-14, 14] : [n === 6 ? 2 : 0]).forEach(x => bang(Q, x, (TOP[n] || -41) - up, u < .2 ? 2 : 0)); } else A.play(Q, p, p ? e - TACT - TBANG : e, S);
    v = Q.list(); cache.set(id, v); if (cache.size > 260) cache.delete(cache.keys().next().value); return v; }

  // ---------- 字（| 是先從這裡換行；畫的人先寫，還沒給文組妹妹看）：cap 照片下面那一句（可以選），say 裝忙完講的藉口 ----------
  const SAY = {
    1: { cap: ['目前的紀錄是四個杯子', '他說頭頂比較平'], say: ['這個托盤要放高一點，|才不會沾到灰。', '頭上還有一個嗎？|那個是備用的。'] },
    2: { cap: ['雪克杯照得到瀏海', '左邊那撮今天不合作'], say: ['我在看裡面的冰塊融了沒。', '杯子擦到會反光，|我順便看一下。'] },
    3: { cap: ['有泳圈，有蛙鏡，就差水', '他有先暖身'], say: ['地板剛拖過，|我先下來試水深。', '那邊那位，不要奔跑！|……沒有人嗎，好。'] },
    4: { cap: ['圍巾目前比走廊長', '說好先打一個杯墊'], say: ['這是毛巾。|今天這條比較長。', '天氣要變冷了，|整棟樓都會用到。'] },
    5: { cap: ['前面沒有車，她還是有禮讓', '她剛剛有打方向燈'], say: ['您的水來了。|它自己在滑。', '我在練轉彎，|這樣水才不會灑。'] },
    6: { cap: ['再一個就好，她說第六次了', '這座塔沒有申請建照'], say: ['後面沒有東西。|您先不要走過來。', '請小聲一點，|最上面那個會聽到。'] },
    7: { cap: ['第五種是禮拜五用的', '第三種跟第四種，差在牙齒'], say: ['喂，您好。|電話剛好響了，線等一下再插。', '好的，我幫您轉接。|轉給我自己。'] },
    8: { cap: ['遙控器在頭上，大家都看到了', '她找過沙發、冰箱、三公里外'], say: ['報告，遙控器找到了。|它自己回來的。', '我在看遠方。|遠方有一台電視。'] },
    9: { cap: ['抹布贏了，領先半條地板', '這是第三回合，抹布都沒喘'], say: ['地板很乾淨，|剛剛有人跑過去。', '這裡的空氣，|我再擦一遍。'] },
    10: { cap: ['平手十七次，垃圾還在', '兩個人都出一樣的，很有默契'], say: ['我們決定一起倒。|從剛剛就是這樣決定的。', '垃圾很輕，|我們想多陪它一下。'] },
    11: { cap: ['兩個人都有踮腳', '差一公分，吵了一個早上'], say: ['我們在看燈。|燈很高，沒有別的意思。', '天花板沒事。|我們兩個都確認過了。'] },
    guest: ['您什麼都沒看到。|請往這邊走，沙發在那裡。', '您什麼都沒看到。|我們家平常都站得很直。', '您什麼都沒看到。|要不要先喝杯水？'] };

  // ---------- 這個時段輪到哪一段：台灣時間每 3 小時換一段，同一間房照順序輪 ----------
  const slotOf = now => Math.floor((now + 288e5) / 108e5), sum = s => [...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0), ck = (x, y) => x + ',' + y;
  const canPlay = (n, L) => ACTS[n].two ? L.length > 1 : L.some(w => w.key === ACTS[n].by);
  function order(L, now, rid) { const a = Object.keys(ACTS).map(Number).filter(n => canPlay(n, L)); if (!a.length) return []; const k = (slotOf(now) + sum(rid)) % a.length; return a.slice(k).concat(a.slice(0, k)); }
  // 站在哪裡：從他走得到的格子裡挑一格，看得清楚、不擠到別人；都被家具擋住就回 null（換下一段）
  const SAMPLE = {}; const sample = (n, S) => SAMPLE[n] || (SAMPLE[n] = [1, 3.4].flatMap(e => pixels(n, e, S)).filter((q, i) => i % 9 === 0 && typeof q[2] === 'string').map(q => [q[0], q[1]]));
  function place(A, G, r, n, W, S) {
    const act = ACTS[n], grp = W[0].group, own = kk => { const o = grp.get(kk); return !o || W.includes(o); }, can = (w, x, y) => G.free(x, y) && own(ck(x, y)) && (w.cells.some(c => c[0] === x && c[1] === y)), PX = sample(n, S); let best = null;
    const take = (x, y, dir, run, cells, seat) => { const ex = seat[0], ey = seat[1], hid = A.vis(ex, ey, PX) / PX.length; if (hid > .3) return; let s = hid * 30 + Math.hypot(ex - r.w * .5, ey - r.h * .55) * .5 + (run ? 0 : act.run ? 9 : 0); (A.props || []).forEach(p => { s += Math.max(0, 5 - Math.hypot(p.i - ex, p.j - ey)) * 3; }); if (grp) grp.forEach((o, kk) => { if (W.includes(o)) return; const [a, b] = kk.split(',').map(Number); const u = a + .5 - ex, v = b + .5 - ey; if (Math.abs(u - v) < (act.two ? 3 : 1.9) && u + v > -.5 && u + v < 8) s += 9; else if (Math.hypot(u, v) < 1.9) s += 2; }); if (!best || s < best.s - 1e-9) best = { s, x, y, dir, run, cells, i: ex, j: ey }; };
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      if (act.two) { const hit = [[0, 1], [1, 0]].find(([a, b]) => can(W[a], x, y) && can(W[b], x + 1, y - 1)); if (hit) take(x, y, 0, 0, [[x, y], [x + 1, y - 1]], [x + 1, y]); continue; }
      if (!can(W[0], x, y)) continue; take(x, y, 0, 0, [[x, y]], [x + .5, y + .5]);
      if (act.run) [[0, 1], [1, 0]].forEach(([a, b], d) => { const L = [0, 1, 2, 3, 4].map(k => [x + a * k, y + b * k]); if (L.slice(0, 4).every(c => can(W[0], ...c)) && G.free(...L[4]) && own(ck(...L[4]))) take(x, y, d, act.run, L, [x + .5, y + .5]); }); }
    return best; }

  // 開始演。A 是 staffAnim；o { S, r, fi, now, force 指定第幾段（試玩）, calm, keep 重畫房間時接著上一次的 }。沒有人能演就回 null，什麼都不動
  const Z = 8;   // 往下挪八顆，地上的圍巾、抹布才不會被重貼的範圍切掉
  function attach(A, o) {
    if (!A || !A.vis) return null; const G = ST.walkGrid(o.S, o.r, o.fi), k = o.keep, all = A.walkers.filter(w => !w.day); const L = k ? [k.n] : o.force ? [o.force] : order(all, o.now, o.r.id);
    for (const n of L) {
      const act = ACTS[n]; if (!act) continue; let T;   // T：可以演的人（雙人的一對一對試，湊得到相鄰兩格才算）
      if (k) { T = [k.W.map(w => all.find(q => q.t.id === w.t.id) || w.lent && lend(A, G, o.r, w.key))]; if (T[0].some(w => !w) || !k.q.cells.every(c => G.free(...c))) return null; return start(A, n, T[0], k.S, k.q, k.e, o, k.slot); }
      if (act.two) { T = []; all.forEach((a, x) => all.slice(x + 1).forEach(b => T.push([a, b]))); const m = T.length && (slotOf(o.now) + sum(o.r.id)) % T.length; T = T.slice(m).concat(T.slice(0, m)); }
      else T = all.filter(w => w.key === act.by).slice(0, 3).map(w => [w]);
      for (let turn = 0; turn < (o.force ? 2 : 1); turn++) { if (turn) { const w = act.two ? [lend(A, G, o.r, 'st1'), lend(A, G, o.r, 'st7')] : [lend(A, G, o.r, act.by)]; T = w.some(q => !q) ? [] : [w]; }
        for (let W of T) { const S = { who: W.map(w => [w.key, w.c]), dir: 0, run: 0 }, q = place(A, G, o.r, n, W, S); if (!q) continue; const at = (w, x, y) => w.cells.some(c => c[0] === x && c[1] === y); if (act.two && !(at(W[0], q.x, q.y) && at(W[1], q.x + 1, q.y - 1))) { W = [W[1], W[0]]; S.who.reverse(); } S.dir = q.dir; S.run = q.run; return start(A, n, W, S, q, 0, o, slotOf(o.now)); } } }
    return null; }
  // 試玩指定的那一段缺人：先借一位（不在存檔裡，重畫房間就不見）
  let lentN = 0; function lend(A, G, r, key) { const grp = ((A.walkers[0] || (A.me || [])[0] || (A.pets || [])[0] || {}).group) || new Map(), C = []; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (G.free(x, y) && !grp.has(ck(x, y))) C.push([x, y]); if (!C.length) return null; const c = C[C.length >> 1], w = ST.walker({ id: 'lent' + (++lentN), key, c: 0, rot: 0, at: c }, G, { group: grp, night: A.night }); w.lent = true; w.cells = C; return w; }
  function start(A, n, W, S, q, e0, o, slot) {
    const act = ACTS[n], grp = W[0].group, still = o.calm, w = { prop: true, key: 'offduty', n, W, S, q, e: e0, z: -Z, r: n === 4 ? 54 : 40, top: 86, last: null, A, over: false, slot,
      get i() { return q.i + (S.run && S.dir === 1 ? go() : 0); }, get j() { return q.j + (S.run && S.dir === 0 ? go() : 0); },
      px() { const t = A.last || 0; if (!A.still && w.last != null) w.e += clamp(t - w.last, 0, .25); w.last = t; hold(); if (w.e >= (still ? TACT : TOTAL)) w.over = true; const L = pixels(n, w.shown = still ? 3.6 : w.e, S); if (w.src !== L) { w.src = L; w.out = L.map(([x, y, c]) => [x, y - Z, c]); } return w.out; } };
    const go = () => S.run * clamp((Math.floor(clamp(still ? 3.6 : w.e, 0, TACT) * 12) / 12 - .2) / 3.2, 0, 1);
    const hold = () => { if (grp) q.cells.forEach(c => { if (!grp.has(ck(...c))) grp.set(ck(...c), w); }); };
    W.forEach(m => { m.claims.forEach(kk => { if (grp.get(kk) === m) grp.delete(kk); }); m.claims = []; }); A.walkers = A.walkers.filter(m => !W.includes(m)); A.props = (A.props || []).concat(w); hold(); return w; }
  // 演完：把人放回 A.walkers，站在原地面向你。回傳 { w 講話的那一位, line }
  function finish(w, visit, seen = 0) { const { A, W, q, S } = w, grp = W[0].group, L = visit ? SAY.guest : SAY[w.n].say, m = seen % L.length, who = W[ACTS[w.n].two ? m % 2 : 0]; if (grp) [...grp].forEach(([kk, o]) => { if (o === w) grp.delete(kk); }); A.props = A.props.filter(p => p !== w); if (!w.e) return null; 
    const end = S.run ? go2(w) : 0; W.forEach((p, k) => { const c = ACTS[w.n].two ? [q.x + k + .5 + (k ? .19 : -.19), q.y - k + .5 + (k ? -.19 : .19)] : [Math.round(q.i + (S.dir === 1 ? end : 0) - .5) + .5, Math.round(q.j + (S.dir === 0 ? end : 0) - .5) + .5]; p.i = c[0]; p.j = c[1]; p.path = []; p.seat = p.goSeat = null; p.pose = ''; p.poseT = p.block = 0; p.wait = 1.2 + k; p.dir = ACTS[w.n].two ? k ? 0 : 1 : S.run ? S.dir : 0; p.sayT = 3.6; }); A.walkers = A.walkers.concat(W); return { w: who, line: L[m] }; }
  const go2 = w => w.S.run * clamp((w.e - .2) / 3.2, 0, 1);
  const hit = (A, w, px, py) => { const [a, b] = A.iso(w.i, w.j, 0), x = px - a, y = py - b, W = ACTS[w.n].two ? 24 : 13; return Math.abs(x) < W && y > -42 && y < 6; };
  const caught = w => { if (w.e < TACT) w.e = TACT; };   // 還在演就點他：馬上發現你

  // ---------- 存證：一張直的照片，右下角一顆朱色「證據」。只存在這支手機 ----------
  const OW = 1080, OH = 1392, M = 60, IN = 960, SE = "'Noto Serif TC',serif", SA = "'Noto Sans TC',sans-serif", CSS = `
#offev{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;background:#26211d;color:#efe4cf;font-family:${SA};touch-action:manipulation}
#offev .ob{position:relative;display:flex;align-items:center;min-height:52px;padding:0 8px;padding-top:env(safe-area-inset-top)}#offev .ob b{position:absolute;left:0;right:0;text-align:center;pointer-events:none;font:500 16px ${SE};letter-spacing:.3em;padding-left:.3em}
#offev button{min-height:44px;border:1px solid rgba(239,228,207,.35);border-radius:4px;background:none;color:inherit;font:14px ${SA};letter-spacing:.06em;cursor:pointer;-webkit-tap-highlight-color:transparent}#offev .ob button{border:0;padding:0 12px;position:relative;z-index:1}
#offev .os{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:4px 16px}#offev canvas{max-width:100%;max-height:100%;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#offev .oc{display:flex;flex-direction:column;gap:8px;padding:10px 16px 4px}#offev .oc button{padding:6px 12px;color:#cfc0a8}#offev .oc button[aria-pressed=true]{border-color:#d9a441;color:#fff3d8;background:rgba(217,164,65,.14)}
#offev .og{padding:8px 16px calc(14px + env(safe-area-inset-bottom))}#offev .og button{width:100%;min-height:48px;background:#efe4cf;color:#2c2622;border-color:#efe4cf;letter-spacing:.2em}#offev button:focus-visible{outline:2px solid #d9a441;outline-offset:2px}`;
  const KEY = 'dongbuli-isle-evidence', count = () => { try { return Math.max(0, Math.floor(+localStorage.getItem(KEY)) || 0); } catch (e) { return 0; } };
  function shot(w, cv, z, no, night) {   // 從房間畫布裁一塊：人站在中間偏下，前面放一張黃色的號碼牌
    const { A, n } = w, [a, b] = A.iso(w.i, w.j, 0).map(Math.round), T = 96, k = IN / T, x0 = a - (n === 4 ? 56 : 48), y0 = b - 78, c = document.createElement('canvas'); c.width = c.height = IN; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = night ? '#2b2836' : '#e6ddd0'; g.fillRect(0, 0, IN, IN); g.drawImage(cv, x0 * z, y0 * z, T * z, T * z, 0, 0, IN, IN);
    const Q = pad(), D = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'], t = String(no % 100), W0 = Math.max(9, t.length * 4 + 5); Q.on(q => { q.R(0, 0, W0, 9, '#f2c230'); q.R(0, 0, W0, 1, '#ffe07a'); q.R(1, 9, W0 - 2, 2, '#b98a18'); [...t].forEach((d, i) => [...D[+d]].forEach((v, u) => { if (v === '1') q.P((W0 - t.length * 4 + 1 >> 1) + i * 4 + u % 3, 2 + Math.floor(u / 3), '#2c2420'); })); }, 7, 82, '#4a3408'); Q.list().forEach(([x, y, q]) => { g.fillStyle = q; g.fillRect(x * k, y * k, k, k); }); return c; }
  function paint(g, pic, word, line) {
    g.fillStyle = '#f7f2e8'; g.fillRect(0, 0, OW, OH); g.drawImage(pic, M, M); g.strokeStyle = 'rgba(60,48,38,.25)'; g.lineWidth = 2; g.strokeRect(M, M, IN, IN); const fit = (t, px, w, f, wt) => { do g.font = `${wt} ${px}px ${f}`; while (g.measureText(t).width > w && px-- > 20); };
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#2c2c2c'; fit(word, 50, 700, SE, 500); g.fillText(word, M + 6, M + IN + 118); g.fillStyle = '#6f665c'; fit(line, 28, 690, SA, 400); g.fillText(line, M + 6, M + IN + 186);
    g.save(); g.translate(OW - M - 116, M + IN + 92); g.rotate(-.12); g.fillStyle = g.strokeStyle = '#b33a2f'; g.lineWidth = 9; g.strokeRect(-104, -74, 208, 148); g.lineWidth = 3; g.strokeRect(-91, -61, 182, 122); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 76px ${SE}`; g.fillText('證據', 0, 5); g.restore();
    g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = '#b33a2f'; g.font = `500 26px ${SE}`; g.fillText('丼步喱', OW - M - 4, OH - 34); }
  // host { canvas, z, night, place, now, toast, closed }
  let ev = null; const mark = () => !!(history.state && history.state.offev);
  async function open(w, host) {
    if (ev) return; const no = count() + 1, pic = shot(w, host.canvas, host.z, no, host.night), d = new Date(host.now() + 288e5), P2 = v => String(v).padStart(2, '0'), names = w.W.map(m => X.FURN[m.key].name), line = `${d.getUTCFullYear()}.${P2(d.getUTCMonth() + 1)}.${P2(d.getUTCDate())} ${P2(d.getUTCHours())}:${P2(d.getUTCMinutes())}・${host.place}`, who = names[0] === names[1] ? '兩位' + names[0] : names.join('、'), caps = SAY[w.n].cap, back = document.activeElement;
    if (!document.getElementById('offevcss')) { const s = document.createElement('style'); s.id = 'offevcss'; s.textContent = CSS; document.head.appendChild(s); }
    const box = document.createElement('div'); box.id = 'offev'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '存證'); const S9 = root.SaveImg, lab = !S9 || S9.inApp ? '存照片' : navigator.canShare ? '分享照片' : '下載照片';
    box.innerHTML = `<div class="ob"><button type="button" data-x>關掉</button><b>存證</b></div><div class="os"><canvas width="${OW}" height="${OH}" role="img"></canvas></div><div class="oc">${caps.map((c, i) => `<button type="button" data-c="${i}">${c}</button>`).join('')}</div><div class="og"><button type="button" data-s>${lab}</button></div>`; document.body.appendChild(box);
    const cv = box.querySelector('canvas'), g = cv.getContext('2d'); let n = 0, busy = 0; const show = () => { paint(g, pic, caps[n], `證物 ${no} 號・${who}・${line}`); cv.setAttribute('aria-label', caps[n]); box.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.c === n))); };
    const close = pop => { if (!ev) return; ev = null; removeEventListener('popstate', onPop); removeEventListener('keydown', onKey, true); box.remove(); if (!pop && mark()) history.back(); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); host.closed(); }, onPop = () => { if (mark()) return; const si = document.getElementById('saveimg'); if (si) { si.remove(); history.pushState(Object.assign({}, history.state, { offev: 1 }), ''); return; } close(true); }, onKey = e => { if (document.getElementById('saveimg')) return; if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'Tab') { const L = [...box.querySelectorAll('button')], a = L.indexOf(document.activeElement), t = L[(a + (e.shiftKey ? -1 : 1) + L.length) % L.length]; e.preventDefault(); t.focus(); } };
    ev = { close, no }; api.on = true; const c0 = host.closed; host = Object.assign({}, host, { closed: () => { api.on = false; c0(); } });
    history.pushState(Object.assign({}, history.state, { offev: 1 }), ''); addEventListener('popstate', onPop); addEventListener('keydown', onKey, true); box.querySelector('[data-x]').onclick = () => close(); box.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { n = +b.dataset.c; show(); }; });
    box.querySelector('[data-s]').onclick = async () => { if (busy) return; busy = 1; try { const blob = await new Promise(ok => cv.toBlob(ok, 'image/png')); try { localStorage.setItem(KEY, String(no)); } catch (e) { } await S9.save(new File([blob], 'dongbuli-evidence.png', { type: 'image/png' }), { title: '存證', text: `${who}：${caps[n]}` }); } catch (e) { host.toast('照片卡住了・再按一次'); } busy = 0; };
    show(); box.querySelector('[data-s]').focus({ preventScroll: true }); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load(`700 76px 'Noto Serif TC'`, '證據'), document.fonts.load(`500 50px 'Noto Serif TC'`, caps.join('') + '丼步喱'), document.fonts.load(`400 28px 'Noto Sans TC'`, line + who + '證物號')]).then(() => { if (ev) show(); }, () => { }); }

  const api = root.XiaodaoOffduty = { ACTS, SAY, pixels, TACT, TBANG, TBUSY, TOTAL, slotOf, order, attach, finish, hit, caught, open, shot, paint, on: false };
})(typeof window !== 'undefined' ? window : globalThis);
