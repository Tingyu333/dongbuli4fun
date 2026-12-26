// 合照的姿勢（2026-12-26，開關 PHOTO_ON）：拍照才載，掛在 xiaodao-avatar.js 的 pose() 上，一個姿勢一張、不會動
//   座標跟 pose() 一樣用「朝左」的想：dx 負的是臉朝的那邊，y 從肩膀那排算起（腰 8、地板 23）；m 是哪一隻手（1 靠鏡頭、-1 遠的）
//   都是成年人平常拍照的樣子；裙子坐下、蹲下整片蓋過膝蓋
(function (root) {
  const both = (G, path, hand, to) => [G.near, G.far].forEach(k => { const m = k === G.near ? 1 : -1; G.arm(k, path.map(([a, b, c, d]) => [a * m, b, c * m, d]), hand.map(([a, b]) => [a * m, b]), to && [to[0] * m, to[1]]); });
  const one = (G, k, path, hand, to) => { const m = k === G.near ? 1 : -1; G.arm(k, path.map(([a, b, c, d]) => [a * m, b, c * m, d]), hand.map(([a, b]) => [a * m, b]), to && [to[0] * m, to[1]]); };
  const v2 = s => s.trim().split(/\s+/).map(q => q.split(',').map(Number));   // 'dx,y,ex,ey ...'
  const shift = (G, t, dx, dy) => { const m = []; G.cells.forEach((c, k) => { if (t(c)) { m.push(c); G.cells.delete(k); } }); m.forEach(c => { c.x += dx; c.y += dy; G.cells.set(G.key(c.x, c.y), c); }); };
  const lean = (G, d) => { const s = G.flip ? -d : d; shift(G, c => c.y < G.ty(G.T0 + 5) && !/^(hand|arm)/.test(c.part) || /^(hand|arm)/.test(c.part) && c.y < G.ty(G.T0 + 5), s, 0); shift(G, c => c.y < G.ty(G.T0), s, 0); };   // 上半身歪一點：腰以上一顆、脖子以上兩顆；d 正的是往背後
  const HIP = v2('4,0,1,0 5,1,1,0 6,2,1,0 7,3,1,0 7,4,1,0 7,5,0,1 6,6,0,1 5,6,0,1 4,6,0,1'), POCKET = v2('4,0,1,0 4,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0 5,6,1,0 4,7,1,0 4,8,1,0'), UPV = v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 7,-3,1,0 8,-4,1,0 8,-5,1,0 9,-6,1,0 9,-7,1,0');

  // 坐在地上：褲子盤腿；裙子腳收到旁邊、整片蓋到膝蓋以下；布偶裝兩隻腳往前伸
  function floor(G) {
    const { C, X, set, cells, key, plush, sh, near, far, info, CX, H, T1, skin, K, NONE, SKINC } = G, S = 10, up = [], skirt = C.coat || plush ? 0 : C.skirt, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, sl = sho.slip && !plush;
    cells.forEach(c => { if (/^(leg|shoe|boot)/.test(c.part) || c.part === 'tor' && c.y > T1 + (skirt ? 0 : C.hem || 0) || plush && c.y > 25) return; up.push(c); }); cells.clear();
    const R = (dx, y, part, c) => set(X(dx), y, part, c), shoe = (a, y, w, k) => { for (let u = 0; u < w; u++) { R(a + u, y - 1, 'shoe' + k, sl ? (u ? sho.col : skin) : sho.col); R(a + u, y, 'shoe' + k, sl ? skin : sho.sole || sho.col); } };
    if (plush) { for (let y = 27; y < 34; y++) for (let x = -7; x <= 7; x++) if (Math.abs(x) < (y < 29 ? 7 : 8)) R(x, y, 'plush', C.c); [-5, 5].forEach((q, n) => { for (let y = 29; y <= 34; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x / 3.2, (y - 31.6) / 3.2) <= 1) R(q + x, y, 'shoe' + n, C.foot || sh(C.c, y > 30 ? -.08 : .08)); }); }
    else if (skirt) { const long = skirt > .55, i = { ...info(7, 8, CX), front: false, sit: 1 }, B = 5; if (C.boot || C.sock) for (let x = 6; x < 10; x++) [32, 33].forEach(y => R(x, y, 'leg' + near, C.boot ? sho.col : G.SOCK)); else for (let x = 6; x < 10; x++) [32, 33].forEach(y => R(x, y, 'leg' + near, C.bare ? C.bare(y - 32, x, K) : skin));
      shoe(9, 34, 3, near); for (let r = 0; r <= B; r++) { const L = [-4, -6, -8, -9, -9, -8][r], Rt = [4, 5, 6, 7, long ? 8 : 7, long ? 9 : 7][r]; for (let x = L; x <= Rt; x++) { const u = Math.max(0, Math.min(6, Math.round((x - L) / (Rt - L) * 6))), c0 = C.leg(u, r === B ? 7 : r, i) || C.sc || C.c, c1 = c0 === SKINC || c0 === NONE ? C.sc || C.c : c0; R(x, 29 + r, 'leg', r > 1 && (x === -4 || x === 2) ? sh(c1, -.2) : c1); } } }
    else { const lg = C.pants || 0, pc = (k, u, v) => C.leg && C.leg(u + (k ? 3 : 0), v, { ...info(3, 13, k ? CX + 1 : CX - 3), sit: 1, near: k === near }) || C.pc, low = (k, u, v) => lg > .7 ? pc(k, u, v) : C.boot ? sho.col : C.sock && v > 8 ? G.SOCK : skin;
      if (C.coat) for (let y = 28; y < 34; y++) [-9, -8, 8, 9].forEach(x => R(x, y, 'coat', sh(C.c, -.1)));
      [[far, -1], [near, 1]].forEach(([k, m]) => { for (let t = 0; t < 8; t++) for (let u = 0; u < 3; u++) if (!(t === 7 && !u)) R(m * (t + 1), 29 + u + (t > 2 ? 1 : 0), 'leg' + k, pc(k, u, Math.min(6, t))); for (let u = -1; u < 2; u++) R(u, 29, 'leg' + k, pc(k, 1, 0)); });   // 大腿往兩邊
      [[near, 1], [far, -1]].forEach(([k, m]) => { for (let t = 0; t < 9; t++) for (let u = 0; u < 2; u++) R(m * (7 - t), 32 + u + (t > 3 ? 0 : 0), 'shin' + k, low(k, u, 6 + t)); });   // 小腿收回來交叉
      [[near, -5], [far, 3]].forEach(([k, a]) => shoe(a, 34, 3, k)); }
    up.forEach(c => { const y = c.y + S; if (y > H - 1 || c.part === 'cape' && c.y > T1) return; cells.set(key(c.x, y), { ...c, y }); }); G.setD(S);
    both(G, v2('4,0,1,0 5,1,1,0 5,2,1,0 6,3,1,0 6,4,1,0 7,5,1,0 7,6,1,0'), v2('7,7 8,7 7,8 8,8'), [7, 7]); }

  // 累倒：下巴貼著地板、手往前攤、整個人趴平（斜斜往後），腳在最後面。裙子照原本的長度蓋著
  function flop(G) {
    const { C, X, set, cells, key, plush, sh, CX, H, T0, HEAD, skin, K, NONE, SKINC, LN, info } = G, all = [...cells.values()]; G.shut();
    const hd = all.filter(c => HEAD[c.part] || c.part === 'neck0' || plush && (c.part === 'plush' || c.part === 'deck') && c.y < 13 || c.part === 'acc' && c.y < T0 - 1); cells.clear();
    const m = G.flip ? -1 : 1, OY = H - 4, skirt = plush || C.coat ? 0 : C.skirt || 0, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, end = 26, n = Math.round((LN - 2) * (plush ? 1 : C.pants || 0)), sk = skirt ? 10 + Math.round((LN - 1) * skirt) : 0, sl = C.sleeve == null ? 1 : C.sleeve, tone = c => c === SKINC ? skin : c === G.SKIND ? K.k : c === NONE || c == null ? null : c;
    const bare = (u, v) => tone(C.bare ? C.bare(u, v, K) : skin) || skin, color = (p, q) => { const aq = Math.abs(q); if (p >= 1 && p < 11 && aq <= 3.4) return ['tor', C.top && tone(C.top(Math.round(q) + 3, Math.min(8, Math.floor(p - 1)), { ...info(7, 9, CX), front: false })) || C.c];
      if (skirt && p >= 10 && p <= sk && aq <= 3.6 + (p - 10) * .08) return ['leg', tone(C.leg(Math.round(q) + 3, Math.floor(p - 10), { ...info(7, LN, CX), front: false })) || C.sc || C.c];
      if (C.coat && p >= 10 && p < 17 && aq <= 4) return ['coat', C.c]; if (p >= 10 && p <= end) { const w = plush ? 4 : 3.4; if (aq > w || aq < .6) return null; const k = q > 0 ? 1 : 0, v = Math.floor(p - 11); if (p > end - 3) return ['shoe' + k, sho.sole && p > end - 1 ? sho.sole : sho.col]; return ['leg' + k, plush ? C.c : v < n ? C.leg && !skirt && tone(C.leg(Math.min(5, Math.floor(aq) + k * 3), Math.max(0, v), info(3, 13, CX))) || C.pc || C.c : C.boot && v > 12 - C.boot ? sho.col : C.sock && v >= 12 - C.sock ? G.SOCK : bare(aq > 2 ? 0 : 1, Math.max(0, v))]; } return null; };
    const top = new Map(); for (let a = -8; a <= 34; a++) for (let b = -20; b <= 8; b++) { const A = a, B = -b * 2, p = (A + B) / 2, q = (B - A) / 2, z = color(p, q); if (z) top.set(a + ',' + b, [a, b, ...z]); }
    top.forEach(([a, b, pt, c]) => { for (let d = 0; d < 3; d++) if (!top.has(a + ',' + (b + d)) || !d) { } set(CX + a * m, OY + b, pt, sh(c, -.2)); }); top.forEach(([a, b, pt, c]) => set(CX + a * m, OY + b - 1, pt, sh(c, -.12))); top.forEach(([a, b, pt, c]) => set(CX + a * m, OY + b - 2, pt, c));   // 厚度兩顆
    // 兩隻手往前攤
    [[-3, 3, 1], [6, -1, 0]].forEach(([a0, b0, k]) => { for (let t = 0; t < 8; t++) { const a = a0 - t, b = b0 + Math.floor(t / 2) - 1, c = plush ? (t > 5 ? C.paw || C.c : C.c) : t > 5 ? C.hand || skin : t < 7 * sl ? C.c : skin; if (k || t < 5) [0, 1].forEach(u => { if (OY + b + u < H) set(CX + a * m, OY + b + u, (t > 5 ? 'hand' : 'arm') + k, c); }); } });
    hd.forEach(c => { const y = c.y + H - 12; if (y > H - 1) return; const x = c.x - 2 * m; cells.set(key(x, y), { ...c, x, y }); });
  }

  // 蹲著抱貓：o.x 的 pet 是哪一隻；貓臉朝鏡頭、兩隻手圈住
  function hug(G) {
    G.kneel(); const { C, K, skin, X, Y, glow, sh, plush, HANDC, flip } = G, key = JSON.parse(G.o.x || '{}').pet, P = root.XiaodaoPets; const sl = C.sleeve == null ? 1 : C.sleeve, ac = plush ? C.c : sl > .5 ? C.arm && C.arm(0, 5, { front: true, w: 2, h: 9, m: .5, right: false }) || C.c : skin, col = ac === G.SKINC || ac === G.NONE ? skin : ac;
    one(G, G.far, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0'), [], [6, 5]); one(G, G.near, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0'), [], [6, 5]);
    if (key && P) P.pixels(key, { act: 'sit', f: 0, dir: flip ? 1 : 0 }).filter(q => q[1] > -17 && q[1] < -4).forEach(([a, b, c, g]) => { const x = flip ? -a : a; glow(x + 0, b + 13, c, g); });
    const ink = sh(col, -.45); for (let u = -5; u <= 5; u++) { const y = 6 + (Math.abs(u) < 3 ? 1 : 0); glow(u, y - 1, ink); glow(u, y, sh(col, .1)); glow(u, y + 1, sh(col, -.14)); glow(u, y + 2, ink); } [[-1, 7], [0, 7], [-1, 8], [0, 8]].forEach(([a, b]) => glow(a, b, b > 7 ? sh(HANDC, -.12) : HANDC)); }

  const side = G => JSON.parse(G.o.x || '{}');
  const ACT = {
    // 比 YA：靠鏡頭的手舉到臉旁邊、兩根手指
    ya: G => { one(G, G.near, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,1,0 7,0,1,0 7,-1,1,0 7,-2,1,0'), G.plush ? v2('7,-4') : [], [9, -3]); if (G.plush) return; const o = G.K.o;   // 兩根手指中間要空得出來，描邊自己畫
      ['.o...o.', 'oso.oso', 'oso.oso', 'oso.oso', '.ososo.', '.ossso.', '.osssk.', '..osk..'].forEach((t, v) => [...t].forEach((c, u) => { if (c !== '.') G.glow(u + 5, v - 10, c === 'o' ? o : c === 'k' ? G.K.k : G.C.hand || G.K.b); })); },
    pocket: G => { both(G, POCKET, [], [6, 8]); if (!G.plush) [-1, 1].forEach(m => [2, 3].forEach(d => { const e = G.at(G.X(d * m), G.Y(8)); if (e && !/^(arm|hand)/.test(e.part)) e.c = G.sh(e.c, -.3); })); },
    // 雙手舉過頭，圍成一顆大愛心（手放在胸口縮小像衣服敞開，所以舉高）
    heart: G => G.plush ? (both(G, [], [], [9, -9]), ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'].forEach((t, y) => [...t].forEach((c, x) => { if (c === 'r') G.glow(x - 2, -20 + y, y < 2 && x === 1 ? '#e58a80' : '#c8524a'); }))) : both(G, v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 8,-3,1,0 9,-5,1,0 9,-6,1,0 9,-8,1,0 9,-9,1,0 8,-11,1,0 8,-12,1,0 7,-14,1,0 6,-15,0,1 5,-16,0,1 4,-16,0,1').flatMap((q, i, L) => { const n = L[i + 1]; return n && Math.abs(n[1] - q[1]) > 1 ? [q, [q[0], q[1] - 1, q[2], q[3]]] : [q]; }), v2('3,-16 2,-15 3,-15 1,-14 2,-14 1,-13'), [4, -14]),
    hips: G => both(G, HIP, v2('3,6 3,7 4,7'), [8, 5]),
    floor, hug, flop,
    // 背對鏡頭回頭：身體是背面、頭轉過來（xiaodao-avatar.js 的 hf），一隻手插口袋、一隻手舉起來揮
    turn: G => { one(G, G.far, POCKET, [], [6, 8]); one(G, G.near, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,1,0 7,0,1,0 7,-1,1,0 7,-2,1,0'), v2('7,-3 8,-3 7,-4 8,-4 9,-4 7,-5 8,-5 9,-5 7,-6 8,-6'), [9, -3]); if (!G.plush) shift(G, c => G.HEAD[c.part] && c.y < G.ty(9) || c.part === 'acc' && c.y < G.ty(9), G.flip ? 1 : -1, 0); },
    jump: G => { both(G, UPV, v2('9,-8 10,-8 9,-9 10,-9 10,-10'), [11, -6]); shift(G, () => true, 0, -7); },
    // 兩人的。x：side 朋友在自己的哪一邊（1 背後那邊、-1 臉朝的那邊）、mc 朋友的手什麼顏色
    pal: G => { const { side: s = 1, mc } = side(G), k = s > 0 ? G.near : G.far; if (side(G).cut) { G.drop(c => c.part === 'arm' + k || c.part === 'hand' + k); return; } one(G, k, v2('4,0,0,1 5,0,0,1 6,0,0,1 7,0,0,1 8,0,0,1 9,0,0,1 10,0,0,1'), [], [11, 1]); if (mc) [[3, 0], [4, 0], [5, 0], [3, 1], [4, 1], [5, 1]].forEach(([a, b]) => G.set(G.X(-a * s), G.Y(b), 'hand2', mc, 0, G.sh(mc, -.45))); },
    backs: G => { both(G, POCKET, [], [6, 8]); lean(G, 1); },
    five: G => { const s = side(G).side || -1; one(G, s > 0 ? G.near : G.far, v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 7,-3,1,0 8,-4,1,0 8,-5,1,0 9,-6,1,0'), v2('9,-7 10,-7 9,-8 10,-8 9,-9 10,-9 10,-10'), [10, -7]); },
    snap: G => { const { prop, X, set, HANDC, far } = G; one(G, far, v2('4,0,0,1 5,0,0,1 6,-1,0,1 7,-1,0,1 8,-2,0,1 9,-2,0,1 10,-3,0,1'), [], [10, -2]); prop(['kkkkk', 'klwkk', 'kllkk', 'kkkkk', 'kkkkk', 'kkkkk', 'kkkkk'], -15, -9, { k: '#59606c', l: '#2f333c', w: '#dfe6ee' }, '#2f333c'); [[-12, -3], [-11, -3], [-11, -2], [-12, -2]].forEach(([a, b]) => set(X(a), G.Y(b), 'hand' + far, HANDC)); },
    dodge: G => { G.shut(); one(G, G.far, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,1,0 7,0,1,0 6,-1,1,0 6,-2,1,0 5,-3,1,0 5,-4,1,0'), v2('4,-5 5,-5 6,-5 4,-6 5,-6 6,-6 4,-7 5,-7 6,-7 4,-8 6,-8 7,-5'), [6, -5]); one(G, G.near, HIP, v2('3,6 3,7 4,7'), [8, 5]); lean(G, 1); },
  };
  // 單人的順序、名字；dirs 朝哪（0 左前、1 右前、2 右後、3 左後）；兩人的：[左邊那位, 右邊那位, 隔幾顆]
  const SOLO = [['stand', '站好'], ['ya', '比 YA'], ['pocket', '手插口袋'], ['heart', '雙手比愛心'], ['hips', '叉腰'], ['floor', '坐在地上'], ['hug', '蹲下抱貓'], ['turn', '回頭'], ['jump', '跳起來'], ['flop', '累倒在地']];
  const DUO = [['pal', '搭肩', 14], ['backs', '背靠背', 14], ['five', '擊掌', 21], ['snap', '一個拍一個躲', 26]];
  // 給 XiaodaoAvatar.pixels 的選項。d：0 朝左、1 朝右；pet 抱哪一隻
  function opt(key, d = 0, more = {}) { const x = JSON.stringify(more); if (key === 'stand') return { dir: d }; return { act: key, f: 0, dir: key === 'turn' ? d ? 2 : 3 : d, step: key === 'jump' ? 1 : 0, x }; }
  // 兩個人：回要照順序疊的 [[0 左邊那位／1 右邊那位, 選項], ...]。搭肩要三層：兩隻手都在對方背後，所以右邊那位最後再補一次沒有手的
  function duo(key, L, R) {
    if (key === 'pal') return [[1, opt('pal', 0, { side: -1, mc: L.skin })], [0, opt('pal', 1, { side: -1, mc: R.skin })], [1, opt('pal', 0, { side: -1, cut: 1 })]];
    return { backs: [[0, opt('backs', 0)], [1, opt('backs', 1)]], five: [[0, opt('five', 1)], [1, opt('five', 0)]], snap: [[0, opt('snap', 1)], [1, opt('dodge', 0)]] }[key]; }
  root.XiaodaoPose = { ACT, SOLO, DUO, opt, duo };
})(typeof window !== 'undefined' ? window : globalThis);
