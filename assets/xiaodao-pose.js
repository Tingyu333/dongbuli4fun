// 合照的姿勢（2026-12-26，開關 PHOTO_ON）：拍照才載，掛在 xiaodao-avatar.js 的 pose() 上，一個姿勢一張、不會動
//   座標跟 pose() 一樣用「朝左」的想：dx 負的是臉朝的那邊，y 從肩膀那排算起（腰 8、地板 23）；m 是哪一隻手（1 靠鏡頭、-1 遠的）
//   都是成年人平常拍照的樣子；裙子坐下、蹲下整片蓋過膝蓋
(function (root) {
  const both = (G, path, hand, to) => [G.near, G.far].forEach(k => { const m = k === G.near ? 1 : -1; G.arm(k, path.map(([a, b, c, d]) => [a * m, b, c * m, d]), hand.map(([a, b]) => [a * m, b]), to && [to[0] * m, to[1]]); });
  const one = (G, k, path, hand, to) => { const m = k === G.near ? 1 : -1; G.arm(k, path.map(([a, b, c, d]) => [a * m, b, c * m, d]), hand.map(([a, b]) => [a * m, b]), to && [to[0] * m, to[1]]); };
  const v2 = s => s.trim().split(/\s+/).map(q => q.split(',').map(Number));   // 'dx,y,ex,ey ...'
  const shift = (G, t, dx, dy) => { const m = []; G.cells.forEach((c, k) => { if (t(c)) { m.push(c); G.cells.delete(k); } }); m.forEach(c => { c.x += dx; c.y += dy; G.cells.set(G.key(c.x, c.y), c); }); };
  const lean = (G, d) => { const s = G.flip ? -d : d; shift(G, c => c.y < G.ty(G.T0 + 5) && !/^(hand|arm)/.test(c.part) || /^(hand|arm)/.test(c.part) && c.y < G.ty(G.T0 + 5), s, 0); shift(G, c => c.y < G.ty(G.T0), s, 0); };   // 上半身歪一點：腰以上一顆、脖子以上兩顆；d 正的是往背後
  const BEHIND = v2('4,0,1,0 4,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0 4,6,1,0 4,7,0,0'), HIP = v2('4,0,1,0 5,1,1,0 6,2,1,0 7,3,1,0 7,4,1,0 7,5,0,1 6,6,0,1 5,6,0,1 4,6,0,1'), POCKET = v2('4,0,1,0 4,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0 5,6,1,0 4,7,1,0 4,8,1,0'), UPV = v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 7,-3,1,0 8,-4,1,0 8,-5,1,0 9,-6,1,0 9,-7,1,0');

  // 大毛巾：米白底、一條一條淺藍
  const TOWEL = (p, q, sh) => { const c = Math.floor(p) % 6 === 4 ? '#7fa3b8' : '#f3eee2'; return Math.abs(q) > 4.2 ? sh(c, -.1) : c; };

  // 坐在地上：褲子盤腿；裙子腳收到旁邊、整片蓋到膝蓋以下；布偶裝兩隻腳往前伸
  function floor(G) {
    const { C, X, set, cells, key, plush, sh, near, far, info, CX, H, T1, skin, K, NONE, SKINC } = G, S = 10, up = [], skirt = C.coat || plush ? 0 : C.skirt, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, sl = sho.slip && !plush;
    cells.forEach(c => { if (/^(leg|shoe|boot)/.test(c.part) || c.part === 'tor' && c.y > T1 + (skirt ? 0 : C.hem || 0) || plush && c.y > 25) return; up.push(c); }); cells.clear();
    const R = (dx, y, part, c) => set(X(dx), y, part, c), shoe = (a, y, w, k) => { for (let u = 0; u < w; u++) { R(a + u, y - 1, 'shoe' + k, sl ? (u ? sho.col : skin) : sho.col); R(a + u, y, 'shoe' + k, sl ? skin : sho.sole || sho.col); } };
    if (plush) { for (let y = 27; y < 34; y++) for (let x = -7; x <= 7; x++) if (Math.abs(x) < (y < 29 ? 7 : 8)) R(x, y, 'plush', C.c); [-5, 5].forEach((q, n) => { for (let y = 29; y <= 34; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x / 3.2, (y - 31.6) / 3.2) <= 1) R(q + x, y, 'shoe' + n, C.foot || sh(C.c, y > 30 ? -.08 : .08)); }); }
    else if (skirt) { const long = skirt > .55, i = { ...info(7, 8, CX), front: false, sit: 1 }, B = 5; if (C.boot || C.sock) for (let x = 6; x < 10; x++) [32, 33].forEach(y => R(x, y, 'leg' + near, C.boot ? sho.col : G.SOCK)); else for (let x = 6; x < 10; x++) [32, 33].forEach(y => R(x, y, 'leg' + near, C.bare ? C.bare(y - 32, x, K) : skin));
      shoe(9, 34, 3, near); for (let r = 0; r <= B; r++) { const L = [-4, -6, -8, -9, -9, -8][r], Rt = [4, 5, 6, 7, long ? 8 : 7, long ? 9 : 7][r]; for (let x = L; x <= Rt; x++) { const u = Math.max(0, Math.min(6, Math.round((x - L) / (Rt - L) * 6))), c0 = C.leg(u, r === B ? 7 : r, i) || C.sc || C.c, c1 = c0 === SKINC || c0 === NONE ? C.sc || C.c : c0; R(x, 29 + r, 'leg', r > 1 && (x === -4 || x === 2) ? sh(c1, -.2) : c1); } } }
    else { const lg = C.pants || 0, pc = (k, u, v) => C.leg && C.leg(u + (k ? 3 : 0), v, { ...info(3, 13, k ? CX + 1 : CX - 3), sit: 1, near: k === near }) || C.pc, low = (k, u, v) => lg > .7 ? pc(k, u, v) : C.boot ? sho.col : C.sock && v > 8 ? G.SOCK : skin;
      if (C.coat && !C.apron) for (let y = 28; y < 34; y++) [-9, -8, 8, 9].forEach(x => R(x, y, 'coat', sh(C.c, -.1)));
      [[far, -1], [near, 1]].forEach(([k, m]) => { for (let t = 0; t < 8; t++) for (let u = 0; u < 3; u++) if (!(t === 7 && !u)) R(m * (t + 1), 29 + u + (t > 2 ? 1 : 0), 'leg' + k, pc(k, u, Math.min(6, t))); for (let u = -1; u < 2; u++) R(u, 29, 'leg' + k, pc(k, 1, 0)); });   // 大腿往兩邊
      [[near, 1], [far, -1]].forEach(([k, m]) => { for (let t = 0; t < 9; t++) for (let u = 0; u < 2; u++) R(m * (7 - t), 32 + u + (t > 3 ? 0 : 0), 'shin' + k, low(k, u, 6 + t)); });   // 小腿收回來交叉
      [[near, -5], [far, 3]].forEach(([k, a]) => shoe(a, 34, 3, k)); }
    const tw = !!JSON.parse(G.o.x || '{}').towel; if (tw) for (let r = 0; r < 6; r++) { const w = [4, 5, 5, 6, 6, 6][r]; for (let x = -w; x <= w; x++) set(X(x), 29 + r, 'towel', r === 4 ? '#7fa3b8' : r === 5 ? (x % 2 ? '#d3c9b5' : '#f3eee2') : r && (x === 1 - r || x === r + 1) ? '#d9d0bd' : '#f3eee2'); }   // 毛巾從大腿垂到地板，比膝蓋窄一點；兩道摺痕、下面一條藍線、一排流蘇
    up.forEach(c => { const y = c.y + S; if (y > H - 1 || c.part === 'cape' && c.y > T1) return; cells.set(key(c.x, y), { ...c, y }); }); G.setD(S);
    if (tw) both(G, v2('4,0,1,0 5,1,1,0 5,2,1,0 6,3,1,0 6,4,1,0 5,5,1,0 5,6,1,0 4,7,0,1'), v2('3,8 2,8 3,9 2,9'), [5, 7]); else both(G, v2('4,0,1,0 5,1,1,0 5,2,1,0 6,3,1,0 6,4,1,0 7,5,1,0 7,6,1,0'), v2('7,7 8,7 7,8 8,8'), [7, 7]); }

  // 累倒：下巴貼著地板、手往前攤、整個人趴平（斜斜往後），腳在最後面。裙子照原本的長度蓋著
  function flop(G) {
    const { C, X, set, cells, key, plush, sh, CX, H, T0, HEAD, skin, K, NONE, SKINC, LN, info } = G, all = [...cells.values()]; G.shut();
    const hd = all.filter(c => HEAD[c.part] || c.part === 'neck0' || plush && (c.part === 'plush' || c.part === 'deck') && c.y < 13 || c.part === 'acc' && c.y < T0 - 1); cells.clear();
    const m = G.flip ? -1 : 1, OY = H - 4, skirt = plush || C.coat ? 0 : C.skirt || 0, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, end = 26, n = Math.round((LN - 2) * (plush ? 1 : C.pants || 0)), sk = skirt ? 10 + Math.round((LN - 1) * skirt) : 0, sl = C.sleeve == null ? 1 : C.sleeve, tone = c => c === SKINC ? skin : c === G.SKIND ? K.k : c === NONE || c == null ? null : c;
    const bare = (u, v) => tone(C.bare ? C.bare(u, v, K) : skin) || skin, towel = !!JSON.parse(G.o.x || '{}').towel, color = (p, q) => { const aq = Math.abs(q); if (towel && p >= 4 && p < 22 && aq <= 5) return ['towel', TOWEL(p, q, sh)]; if (p >= 1 && p < 11 && aq <= 3.4) return ['tor', C.top && tone(C.top(Math.round(q) + 3, Math.min(8, Math.floor(p - 1)), { ...info(7, 9, CX), front: false })) || C.c];
      if (skirt && p >= 10 && p <= sk && aq <= 3.6 + (p - 10) * .08) return ['leg', tone(C.leg(Math.round(q) + 3, Math.floor(p - 10), { ...info(7, LN, CX), front: false })) || C.sc || C.c];
      if (C.coat && !C.apron && p >= 10 && p < 17 && aq <= 4) return ['coat', C.c]; if (p >= 10 && p <= end) { const w = plush ? 4 : 3.4; if (aq > w || aq < .6) return null; const k = q > 0 ? 1 : 0, v = Math.floor(p - 11); if (p > end - 3) return ['shoe' + k, sho.sole && p > end - 1 ? sho.sole : sho.col]; return ['leg' + k, plush ? C.c : v < n ? C.leg && !skirt && tone(C.leg(Math.min(5, Math.floor(aq) + k * 3), Math.max(0, v), info(3, 13, CX))) || C.pc || C.c : C.boot && v > 12 - C.boot ? sho.col : C.sock && v >= 12 - C.sock ? G.SOCK : bare(aq > 2 ? 0 : 1, Math.max(0, v))]; } return null; };
    const top = new Map(); for (let a = -8; a <= 34; a++) for (let b = -20; b <= 8; b++) { const A = a, B = -b * 2, p = (A + B) / 2, q = (B - A) / 2, z = color(p, q); if (z) top.set(a + ',' + b, [a, b, ...z]); }
    top.forEach(([a, b, pt, c]) => { for (let d = 0; d < 3; d++) if (!top.has(a + ',' + (b + d)) || !d) { } set(CX + a * m, OY + b, pt, sh(c, -.2)); }); top.forEach(([a, b, pt, c]) => set(CX + a * m, OY + b - 1, pt, sh(c, -.12))); top.forEach(([a, b, pt, c]) => set(CX + a * m, OY + b - 2, pt, c));   // 厚度兩顆
    // 兩隻手往前攤
    [[-3, 3, 1], [6, -1, 0]].forEach(([a0, b0, k]) => { for (let t = 0; t < 8; t++) { const a = a0 - t, b = b0 + Math.floor(t / 2) - 1, c = plush ? (t > 5 ? C.paw || C.c : C.c) : t > 5 ? C.hand || skin : t < 7 * sl ? C.c : skin; if (k || t < 5) [0, 1].forEach(u => { if (OY + b + u < H) set(CX + a * m, OY + b + u, (t > 5 ? 'hand' : 'arm') + k, c); }); } });
    hd.forEach(c => { const y = c.y + H - 12; if (y > H - 1) return; const x = c.x - 2 * m; cells.set(key(x, y), { ...c, x, y }); });
  }

  // 蹲著抱貓：o.x 的 pet 是哪一隻；貓臉朝鏡頭、兩隻手圈住
  function hug(G) {
    G.kneel(); const { C, K, skin, X, Y, glow, sh, plush, HANDC, flip } = G, key = JSON.parse(G.o.x || '{}').pet, P = root.XiaodaoPets; const sl = C.sleeve == null ? 1 : C.sleeve, ac = plush ? C.c : sl > .78 ? C.arm && C.arm(0, 5, { front: true, w: 2, h: 9, m: .5, right: false }) || C.c : skin, col = ac === G.SKINC || ac === G.NONE ? skin : ac;
    if (!key || !P) { const dn = plush ? 0 : 1;   // 沒有貓：兩隻手放在立起來的膝蓋上
      G.arm(G.far, v2('-4,0,-1,0 -5,1,-1,0 -5,2,-1,0 -5,3,-1,0 -5,4,-1,0 -6,5,-1,0 -6,6,-1,0'), v2('-7,7 -6,7 -7,8 -6,8'), [-7, 7]); G.arm(G.near, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 4,4,1,0 3,5,0,1 2,5,0,1 1,6,0,1 0,6,0,1 -1,6,0,1'), dn ? v2('-4,7 -3,7 -2,7 -4,8 -3,8') : [], [-3, 7]); return; }
    one(G, G.far, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0 5,6,1,0 5,7,1,0'), [], [6, 7]); one(G, G.near, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 5,5,1,0 5,6,1,0 5,7,1,0'), [], [6, 7]);
    if (key && P) { const K9 = P.KIND[key], c0 = K9.c, dark = parseInt(c0.B.slice(1, 3), 16) < 100, rim = dark ? '#a3a9b8' : key === 'pc4' ? '#b5a698' : '#4a3a32', q = P.pixels(key, { act: 'sit', f: 0, dir: flip ? 1 : 0 }).filter(q => q[1] > -17 && q[1] < -5).map(([a, b, c, g]) => [flip ? -a : a, b + 14, c, g]), has = new Set(q.map(([a, b]) => a + ',' + b));   // 黑的貓外面描亮的、白的描淡的，臉和耳朵才看得出來
      // 屁股坐在立起來的那條大腿上，一隻後腳垂在膝蓋外側、尾巴翹起來（不能垂在兩腿中間：白貓、賓士貓會像內褲，文組妹妹 2026-12-26）
      const T9 = c0.T || (K9.at && K9.at('T', .6, .5)) || c0.B, HIP = ['.TT........', 'TT.T.......', 'T..T.......', '...T..BBBBB', '...T.BBBBBB', '...TTBBBBBB', '....BBHHBBB', '....BHBBHBB', '....BHBBB..', '.....HBB...', '...PPBBB...', '..PPPPP....'], at9 = (a, b) => HIP[b] && HIP[b][a] && HIP[b][a] !== '.'; HIP.forEach((r, b) => [...r].forEach((h, a) => { if (h !== '.') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { if (!at9(a + u, b + v)) glow(a - 14 + u, b + 4 + v, rim); }); })); HIP.forEach((r, b) => [...r].forEach((h, a) => { if (h !== '.') glow(a - 14, b + 4, h === 'T' ? T9 : h === 'P' ? c0.P || c0.B : h === 'H' ? sh(c0.B, dark ? .2 : -.16) : K9.at && K9.at('B', (a - 4) / 7, (b - 3) / 6) || c0.B); }));
      q.forEach(([a, b]) => [[1, 0], [-1, 0], [0, -1]].forEach(([u, v]) => { if (!has.has((a + u) + ',' + (b + v)) && b + v < 9 && b + v > -3) glow(a + u, b + v, rim); })); q.forEach(z => glow(...z)); }
    // 兩隻前臂各自從手肘往中間斜下來、手掌疊在一起：光手臂用膚色的描邊，長袖照衣服；兩隻手中間一條深的分開
    const ho = plush || C.hand ? sh(HANDC, -.45) : K.o, ink = col === skin ? K.o : sh(col, -.45), hy = [9, 9, 10, 10, 10]; for (const m of [-1, 1]) for (let u = 5; u >= 1; u--) { const h = u < 3, y = hy[5 - u], c = h ? HANDC : col, k = h ? ho : ink; glow(u * m, y - 1, k); glow(u * m, y, h ? c : sh(c, .1)); glow(u * m, y + 1, h && c === skin ? K.k : sh(c, -.14)); glow(u * m, y + 2, k); if (u === 3 && col !== skin) { glow(u * m, y, sh(c, -.22)); glow(u * m, y + 1, sh(c, -.3)); } } for (let y = 9; y <= 12; y++) glow(0, y, ho); }

  const side = G => JSON.parse(G.o.x || '{}');
  const ACT = {
    // 比 YA：靠鏡頭的手舉到臉旁邊、兩根手指
    ya: G => { one(G, G.near, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,1,0 7,0,1,0 7,-1,1,0 7,-2,1,0'), G.plush ? v2('7,-4') : [], [9, -3]); if (G.plush) return; const o = G.K.o;   // 兩根手指中間要空得出來，描邊自己畫
      if (G.C.mitt) { const c = G.HANDC, q = { o: G.sh(c, -.45), k: G.sh(c, -.2), c, h: G.sh(c, .22), w: '#f4efe4', W: '#d8cfbd' }; ['..ooo..', '.ohcco.', '.occcko', 'oocccko', 'occccko', 'okkkko.', '.owwWo.'].forEach((t, v) => [...t].forEach((e, u) => { if (e !== '.') G.glow(u + 4, v - 7, q[e]); })); return; }   // 連指手套：圓圓一團加一根拇指
      ['ok.ko', 'ok.ko', 'oksko', 'ossso', '.osk.', '..ok.'].forEach((t, v) => [...t].forEach((c, u) => { if (c !== '.') G.glow(u + 5, v - 8, c === 'o' ? o : c === 'k' ? G.K.k : G.C.hand || G.K.b); })); },
    // 放輕鬆：褲子手插口袋；裙子、洋裝沒有口袋，手放背後
    pocket: G => { if (G.C.skirt && !G.C.coat && !G.plush) { both(G, BEHIND, []); return; } both(G, POCKET, [], [6, 8]); if (!G.plush) [-1, 1].forEach(m => [2, 3].forEach(d => { const e = G.at(G.X(d * m), G.Y(8)); if (e && !/^(arm|hand)/.test(e.part)) e.c = G.sh(e.c, -.3); })); },
    // 雙手舉過頭，圍成一顆大愛心（手放在胸口縮小像衣服敞開，所以舉高）
    heart: G => G.plush ? (both(G, [], [], [9, -9]), ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'].forEach((t, y) => [...t].forEach((c, x) => { if (c === 'r') G.glow(x - 2, -20 + y, y < 2 && x === 1 ? '#e58a80' : '#c8524a'); }))) : both(G, v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 8,-3,1,0 9,-5,1,0 9,-6,1,0 9,-8,1,0 9,-9,1,0 8,-11,1,0 8,-12,1,0 7,-14,1,0 6,-15,0,1 5,-16,0,1 4,-16,0,1').flatMap((q, i, L) => { const n = L[i + 1]; return n && Math.abs(n[1] - q[1]) > 1 ? [q, [q[0], q[1] - 1, q[2], q[3]]] : [q]; }), v2('3,-16 2,-15 3,-15 1,-14 2,-14 1,-13'), [4, -14]),
    hips: G => both(G, HIP, v2('3,6 3,7 4,7'), [8, 5]),
    floor, hug, flop,
    // 放空看窗外：側身站著（背面朝我們）、手背在後面，只看得到一點側臉
    gaze: G => { const { cells, plush, K, ty, flip, CX, who, HEAD } = G; [G.near, G.far].forEach(k => { const m = k === G.near ? 1 : -1; one(G, k, v2('4,0,1,0 5,1,1,0 5,2,1,0 5,3,1,0 5,4,1,0 4,5,0,1 3,6,0,1'), v2(m > 0 ? '2,6 1,6 2,7 1,7' : '1,7 0,7 1,8 0,8'), [1, 7]); }); if (plush) return;
      const L = [...cells.values()].filter(c => HEAD[c.part]), hair = L.filter(c => c.part === 'hair'), long = hair.some(c => c.y > ty(11)), HC = G.hairOf(who.hair), ends = y => { const q = [...cells.values()].filter(c => HEAD[c.part] && c.y === ty(y)).map(c => c.x); return q.length ? [Math.min(...q), Math.max(...q)] : null; }, skin = (x, y, c) => cells.set(G.key(x, ty(y)), { x, y: ty(y), part: 'face', c, fx: true, ol: K.o });
      if (!long) for (let y = 2; y <= 8; y++) { const e = ends(y); if (e) for (let x = e[0]; x <= e[1]; x++) { const q = cells.get(G.key(x, ty(y))); if (!q || q.part !== 'hair') cells.set(G.key(x, ty(y)), { x, y: ty(y), part: 'hair', c: x > e[1] - 2 || y > 7 ? HC.d : HC.h, fx: true, ol: HC.o }); } }   // 短髮、丸子頭：後腦勺整片都是頭髮
      const top = ends(4), far = (y, k = flip ? 1 : 0) => { const q = ends(y); return q && top ? (q[k] - top[k]) * (flip ? 1 : -1) : 0; }, over = long && far(7) > 1;   // 頭髮整片撥到臉的這一邊（單邊編髮）：臉照頭頂的寬度放，臉前面的頭髮拿掉
      if (over) L.forEach(c => { if (c.part === 'hair' && c.y >= ty(4) && c.y <= ty(9) && (flip ? c.x > top[1] : c.x < top[0])) cells.delete(G.key(c.x, c.y)); });
      for (let y = long ? 4 : 5; y <= (long ? 9 : 8); y++) { const q = over ? top : ends(y); if (!q) continue; const e = flip ? q[1] : q[0], d = flip ? -1 : 1, w = long ? (y < 5 || y > 8 ? 2 : 3) : y < 6 ? 1 : 2;
        for (let u = 0; u < w; u++) skin(e + d * u, y, long && (y === 5 || y === 6) && u === 1 ? '#47302e' : u === w - 1 ? K.k : K.b); if (!long && (y === 6 || y === 7)) skin(e + d * 3, y, y === 6 ? K.b : K.k); } },   // 短髮只露一點臉頰，後面一顆耳朵
    jump: G => { both(G, UPV, v2('9,-8 10,-8 9,-9 10,-9 10,-10'), [11, -6]); shift(G, () => true, 0, -7); },   // 裙子的腳併攏（opt 的 step），裙襬不飄
    // 兩人的。x：side 朋友在自己的哪一邊（1 背後那邊、-1 臉朝的那邊）、mc 朋友的手什麼顏色
    // 搭肩：手從對方背後繞過去，只看得到對方肩膀上的手；手臂微彎，中間露出一小截
    pal: G => { const { side: s = 1, mc, cut } = side(G), k = s > 0 ? G.near : G.far; if (cut) G.drop(c => c.part === 'arm' + k || c.part === 'hand' + k); else one(G, k, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,0,1 8,1,0,1'), [], [9, 3]);
      if (mc) (G.plush ? [[5, 3], [6, 3], [7, 3], [5, 4], [6, 4], [7, 4]] : [[4, 0], [5, 0], [4, 1], [5, 1], [4, 2], [5, 2]]).forEach(([a, b]) => G.set(G.X(-a * s), G.Y(b), 'hand2', mc, 0, G.sh(mc, -.45))); },
    // 背靠背：一個朝左前、一個朝右前，兩個人都抱胸；頭往外一顆，背才貼得起來
    backs: G => { if (G.plush) { G.arm(G.near, [], [], [-2, 5]); G.arm(G.far, [], [], [2, 6]); return; }
      G.arm(G.far, v2('-4,0,-1,0 -5,1,-1,0 -5,2,-1,0 -5,3,-1,0 -4,4,-1,0 -3,5,0,1 -2,5,0,1 -1,5,0,1 0,5,0,1 1,5,0,1'), v2('2,5 2,6')); G.arm(G.near, v2('4,0,1,0 5,1,1,0 5,2,1,0 4,3,1,0 3,4,0,1 2,4,0,1 1,4,0,1 0,3,0,1 -1,3,0,1 -2,3,0,1'), v2('-3,3 -4,3 -3,4 -4,4')); for (let u = -3; u <= 3; u++) { const e = G.at(G.X(u), G.Y(5)); if (e && !/^hand/.test(e.part)) { e.c = G.sh(e.c, -.34); e.fx = true; } }   // 兩隻手臂中間一條深色線
      shift(G, c => (G.HEAD[c.part] || c.part === 'neck' || c.part === 'acc') && c.y < G.ty(G.T0), G.flip ? 1 : -1, 0); },
    five: G => { const s = side(G).side || -1; one(G, s > 0 ? G.near : G.far, v2('4,0,0,1 5,0,0,1 6,-1,1,0 7,-2,1,0 7,-3,1,0 8,-4,1,0 8,-5,1,0 9,-6,1,0'), v2('9,-7 10,-7 9,-8 10,-8 9,-9 10,-9 10,-10'), [10, -7]); },
    snap: G => { const { prop, X, set, HANDC, far } = G; one(G, far, v2('4,0,0,1 5,0,0,1 6,-1,0,1 7,-1,0,1 8,-2,0,1 9,-2,0,1 10,-3,0,1'), [], [10, -2]); prop(['kkkkk', 'klwkk', 'kllkk', 'kkkkk', 'kkkkk', 'kkkkk', 'kkkkk'], -15, -9, { k: '#59606c', l: '#2f333c', w: '#dfe6ee' }, '#2f333c'); [[-12, -3], [-11, -3], [-11, -2], [-12, -2]].forEach(([a, b]) => set(X(a), G.Y(b), 'hand' + far, HANDC)); },
    dodge: G => { G.shut(); one(G, G.far, v2('4,1,0,1 5,2,0,1 6,2,0,1 7,1,1,0 7,0,1,0 6,-1,1,0 6,-2,1,0 5,-3,1,0 5,-4,1,0'), v2('4,-5 5,-5 6,-5 4,-6 5,-6 6,-6 4,-7 5,-7 6,-7 4,-8 6,-8 7,-5'), [6, -5]); one(G, G.near, HIP, v2('3,6 3,7 4,7'), [8, 5]); lean(G, 1); },
  };
  // 單人的順序、名字；dirs 朝哪（0 左前、1 右前、2 右後、3 左後）；兩人的：[左邊那位, 右邊那位, 隔幾顆]
  const SOLO = [['stand', '站好'], ['ya', '比 YA'], ['pocket', '放輕鬆'], ['heart', '雙手比愛心'], ['hips', '叉腰'], ['floor', '坐在地上'], ['hug', '蹲下抱貓'], ['gaze', '放空看窗外'], ['jump', '跳起來'], ['flop', '累倒在地']];
  const DUO = [['pal', '搭肩', 13], ['backs', '背靠背', 11], ['five', '擊掌', 21], ['snap', '一拍一躲', 26]];
  // 給 XiaodaoAvatar.pixels 的選項。d：0 朝左、1 朝右；pet 抱哪一隻
  const cut = wear => root.XiaodaoAvatar.cutOf(wear), red = wear => !!(wear.low && wear.low[0] === 'cnyc5') || !!(wear.set && /^home[45]$/.test(wear.set[0])), light = wear => { const c = cut(wear); return !c.plush && (c.skirt ? c.skirt < .6 : c.pants < .5 || red(wear)); }, brief = wear => { const c = cut(wear); return !c.plush && (c.skirt ? c.skirt < .5 : c.pants < .3 || red(wear)); };   // light 趴下要蓋毛巾的；brief 坐下也要蓋的（泳衣、很短的裙子褲子）
  function opt(key, d = 0, more = {}, wear) { if (key === 'stand') return { dir: d }; const x = JSON.stringify(wear && (key === 'floor' ? brief : light)(wear) ? { ...more, towel: 1 } : more); return { act: key, f: 0, dir: key === 'gaze' ? d ? 2 : 3 : d, step: key === 'jump' && !(wear && cut(wear).skirt) ? 1 : 0, x }; }
  // 兩個人：回要照順序疊的 [[0 左邊那位／1 右邊那位, 選項], ...]。搭肩：左邊那位先畫，手臂被右邊那位蓋住
  function duo(key, L, R) {
    if (key === 'pal') return [[0, opt('pal', 1, { side: -1, mc: R.skin })], [1, opt('pal', 0, { side: -1, mc: L.skin, cut: 1 })]];
    return { backs: [[0, opt('backs', 0)], [1, opt('backs', 1)]], five: [[0, opt('five', 1)], [1, opt('five', 0)]], snap: [[0, opt('snap', 1)], [1, opt('dodge', 0)]] }[key]; }
  root.XiaodaoPose = { ACT, SOLO, DUO, opt, duo, light, brief };
})(typeof window !== 'undefined' ? window : globalThis);
