// 寵物會自己去用寵物用品（2026-12-26，還沒開放，跟寵物同一個開關；不用開 MIRROR_ON）：接在 xiaodao-pets.js 上面，要在它後面載。這一間沒有寵物用品就整支不動，跟原本一顆不差
//   貓：睡貓窩、坐紙箱（只露頭）、磨抓柱、進貓砂屋（只看到門簾晃，出來走很快）、走牆上走道、喝水吃飯、躺小墊子（白天墊子在窗光裡的話最先去）
//   狗：睡狗窩、吃飯喝水、從玩具籃叼一顆球放到地上看著你；兔子：回圍欄吃草、躺小墊子
//   貓（停電的家具，2026-12-26）：鑽進棉被堡壘（只露一條尾巴）、跳進落葉堆（只露頭，葉子飛起來）
//   貓（柑仔店，2026-12-26）：睡在櫃台空著的那一頭、睡在裝零錢的紙箱裡
//   貓（末班車，2026-12-26）：睡在置物櫃右下角開著的那一格
//   貓（家庭美髮，2026-12-26）：縮在三頂假髮旁邊睡，看起來像第四頂
//   紙箱和別的貓窩擺在一起，貓比較常選紙箱：照台灣日期加那隻貓的代號算，同一天都一樣
//   位子（spot）kind 都是 'gear'，use 是哪一種；lock 同一個就只坐得下一隻；hold 是牠佔著的地板格（別隻、小人會繞開）
//   球放在哪裡：真的算一次「狗和球有沒有被家具擋住」（iso 給的 w.vis，跟畫的時候同一張遮擋表），兩樣都看得到的空地才去；整間都沒有就不叼
//   減少動態效果：只留躺著、坐著的（窩、紙箱、墊子）
(function (root) {
  const P = root.XiaodaoPets, X = root.XiaodaoRules; if (!P || !P.kit) return;
  const { ART, rnd, claim, set, mine, edge, glide, pathTo, ck } = P.kit, GEAR = { pg1: 1, pg2: 1, pg3: 1, pg4: 1, pg5: 1, pg6: 1, pg7: 1, pg8: 1, pg10: 1, pg12: 1, pg13: 1, bo9: 1, bo12: 1, gm1: 1, gm14: 1, cer1: 1, hs10: 1, tr11: 1, kt1: 1, ah1: 1, ah2: 1, aq1: 1 }, REST = { kota: 1, bed: 1, box: 1, mat: 1, leaf: 1, fort: 1, desk: 1, till: 1, watch: 1, wig: 1, locker: 1, bunk: 1, tent: 1, sea: 1 }, NAP = { desk: 1, till: 1, wig: 1, locker: 1, bunk: 1, tent: 1 };
  const calmNow = () => { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ---------- 新的姿勢（朝左前；背面不用畫，用的時候都看得到臉）----------
  // scr：站起來，兩隻前腳搭在柱子上，一上一下
  ART.cat.scr0 = { cx: 6, y: 0, g: ['...E...E....', '...EE.EE....', '...HHHHHH...', 'P..HHHHHHH..', 'PP.HeHHeHH..', '.BBWWnWHHH..', '..BBWWWHHB..', 'PPBBCCBBBB..', '.PBBCCCBBB..', '...CCCCBBBB.', '...CCCCBBBB.', '...CCCBBBBB.', '....CBBBBBBT', '....BB.BBB.T', '....BB..BB.T', '...PPB.PPBTT'] };
  ART.cat.scr1 = { cx: 6, y: 0, g: ['............', '...E...E....', '...EE.EE....', '...HHHHHH...', '...HHHHHHH..', 'PP.HeHHeHH..', 'PPBWWnWHHH..', '..BBWWWHHB..', '...BCCBBBB..', 'PPBBCCCBBB..', 'PPBCCCCBBBB.', '...CCCBBBBB.', '....CBBBBBB.', '....BB.BBB.T', '....BB..BBTT', '...PPB.PPB.T'] };
  // wake：睡著和坐著中間那一格，頭先抬起來（0 還瞇著、1 睜開）
  [0, 1].forEach(n => { ART.cat['wake' + n] = { cx: 6, y: 0, g: ['.E..E........', 'EEHHEE.......', 'HHHHHH.......', 'HHHHHHBBBBB..', n ? 'HkHHkHBBBBBB.' : 'eeHHeeBBBBBB.', 'WWnWWHBBBBBBB', '.WWWHBBBBBBBB', '..CCCBBBBBBBB', '..CCCCBBBBTTB', '..CPPCTTTTTTB', '..PPTTTTTTTB.'] }; });
  // lap：站著低頭（吃、喝）：頭往前往下，舌頭一伸一縮；腳照走路那一套接上去
  const lap = (A, hw, hh, dx, dy) => { const m = new Map(), L = []; A.g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') L.push([x, y, ch]); })); const head = ([x, y, ch]) => 'EHWkny'.includes(ch) && x < hw && y < hh; L.filter(q => !head(q)).forEach(([x, y, ch]) => m.set(x + ',' + y, [x, y, ch])); L.filter(head).forEach(([x, y, ch]) => { if (!m.has((x + 2) + ',' + (y + dy)) && x > hw - 4) m.set((x + 1) + ',' + (y + dy), [x + 1, y + dy, 'B']); }); L.filter(head).forEach(([x, y, ch]) => m.set((x + dx) + ',' + (y + dy), [x + dx, y + dy, ch === 'k' ? 'e' : ch]));
    const V = [...m.values()], x0 = Math.min(0, ...V.map(q => q[0])), y0 = Math.min(...V.map(q => q[1])), W = Math.max(...V.map(q => q[0])) - x0 + 1, N = Math.max(...V.map(q => q[1])) - y0 + 1, g = Array.from({ length: N }, () => Array(W).fill('.')); V.forEach(([x, y, ch]) => { g[y - y0][x - x0] = ch; }); return { cx: A.cx - x0, off: -x0, y: A.y - (A.g.length - 1) + y0 + N - 1, g: g.map(r => r.join('')) }; };
  [['cat', 7, 7, 2], ['shiba', 8, 10, 3], ['mutt', 11, 9, 4]].forEach(([k, hw, hh, d]) => { ART[k].lap0 = lap(ART[k].stand, hw, hh, -1, d); ART[k].lap1 = lap(ART[k].stand, hw, hh, -1, d + 1); });

  // ---------- 位子 ----------
  const sunOf = W => (W.N || []).map(c => [c + 2.93, .87]).concat((W.W || []).map(c => [1.93, c + 1.87]));   // 窗光照在地上的中心（xiaodao-iso.js 的 lightN、lightW）
  function spots(placed, r, grid, o = {}) {
    const out = [], calm = calmNow(), free = grid.free;
    placed.forEach(t => { if (!GEAR[t.key]) return; const f = X.FURN[t.key], rot = f.kind === 'one' ? 0 : (t.rot | 0) & (f.kind === 'rug' ? 1 : 3), [x0, y0] = t.at, tf = [(u, v) => [x0 + u, y0 + v], (u, v) => [x0 + (f.h - v), y0 + u], (u, v) => [x0 + (f.w - u), y0 + (f.h - v)], (u, v) => [x0 + v, y0 + (f.w - u)]][rot], [fw, fh] = rot & 1 ? [f.h, f.w] : [f.w, f.h];
      const cell = (u, v) => tf(u, v).map(Math.floor), add = (use, forWho, at, z, ent, q = {}) => { ent = ent.filter(([a, b]) => free(a, b)); if (!ent.length || calm && !REST[use]) return; [].concat(forWho).forEach(w => out.push(Object.assign({ id: `${t.id}:${use}:${w}${q.n || ''}`, lock: t.id + ':gear', fid: t.id, kind: 'gear', use, for: w, i: at[0], j: at[1], z, ent, box: f.kind === 'pic' || f.kind === 'rug' ? null : [x0, y0, x0 + fw, y0 + fh] }, q))); };
      // 四周的格子：看得到的那兩側（+x、+y）排前面
      const ring = []; for (let k = 0; k < fw; k++) ring.push([x0 + k, y0 + fh]); for (let k = 0; k < fh; k++) ring.push([x0 + fw, y0 + k]); const front = ring.filter(([a, b]) => free(a, b)); for (let k = 0; k < fw; k++) ring.push([x0 + k, y0 - 1]); for (let k = 0; k < fh; k++) ring.push([x0 - 1, y0 + k]); const near = front.length ? front : ring;
      // 站在旁邊用的（碗、水盆、抓柱、玩具籃）：畫面上的右邊（朝左）或左邊（朝右），跟家具一樣深，臉和動作才看得到
      const beside = (use, who, g) => { const [ci, cj] = tf(f.w / 2, f.h / 2); [[1, 0], [-1, 1]].forEach(([s, dir]) => { const c = s > 0 ? [x0 + 1, y0] : [x0, y0 + 1]; add(use, who, [ci + g * s, cj - g * s], 0, [c], { dir, n: s > 0 ? 'r' : 'l', bare: 1, hold: [c] }); }); };
      if (t.key === 'pg1') add('bed', 'cat', tf(.5, .5), 2, near, { fk: 1 });
      if (t.key === 'pg7') { const d = rot & 1, [ci, cj] = tf(.5, .5), k = d ? -.08 : .08; add('box', 'cat', [ci + k, cj - k], 0, near, { fk: 1, dir: d }); }   // 頭在箱子正中間
      if (t.key === 'pg2') add('bed', 'dog', tf(1.1, .5), 2, near, { fk: 1, dir: rot === 0 || rot === 3 ? 0 : 1 });
      if (t.key === 'pg3') beside('bowl', ['cat', 'dog'], .52); if (t.key === 'pg4') beside('drink', ['cat', 'dog'], .52); if (t.key === 'pg6') beside('post', 'cat', .42); if (t.key === 'pg10') beside('basket', 'dog', .56);
      if (t.key === 'pg5' && (rot === 0 || rot === 3)) { const ax = rot === 0 ? 'j' : 'i', hole = [[.25, .75, 3.6, 9.6], [.3, .7, 9.6, 11.4]].map(([a, b, c, d]) => { const p = rot === 0 ? tf(a, 0)[0] : tf(a, 0)[1], q = rot === 0 ? tf(b, 0)[0] : tf(b, 0)[1]; return [Math.min(p, q), Math.max(p, q), c, d]; }), pl = tf(.5, .85); add('litter', 'cat', tf(.5, .3), 3.6, [cell(.5, 1.5)], { dir: rot === 0 ? 0 : 1, o: tf(.5, 1.35), st: tf(.5, 1.02), deep: tf(.5, -.05), door: { axis: ax, plane: rot === 0 ? pl[1] : pl[0], hole }, tf }); }
      if (t.key === 'pg8') add('hay', 'rabbit', tf(1.35, .55), 1, [cell(1.45, 2.4)], { fk: 1, dir: rot === 0 || rot === 3 ? 0 : 1, way: [tf(1.45, 2.25), tf(1.45, 1.75), tf(1.45, 1.15)] });
      if (t.key === 'bo9' && (rot === 0 || rot === 3)) { const n = rot ? .5 : 1.5; add('fort', 'cat', tf(n, .95), 0, [cell(.5, 2.5), cell(1.5, 2.5)], { fk: 1, way: [tf(1, 2.2), tf(1, 1.7), tf(1, 1.15)], tl: tf(rot ? .3 : 1.7, 1.52), sd: rot ? 1 : -1 }); }   // 開口看得到才進去；tl：尾巴從哪裡露出來
      if (t.key === 'kt1' && root.XiaodaoKotatsu) { const q = root.XiaodaoKotatsu.petSpot(t); add('kota', ['cat', 'dog', 'rabbit'], q.at, 0, [[x0 + 1, y0 + 2], [x0 + 2, y0 + 1], [x0, y0 + 2], [x0 + 2, y0]], { tl: q.tl, c: q.c, dir: 0 }); }   // 被爐（2026-12-26）：頭從靠鏡頭那個角探出來
      if (t.key === 'bo12') add('leaf', 'cat', tf(.41, .63), 0, near, { fk: 1 });
      if (t.key === 'gm1') add('desk', 'cat', tf(rot === 2 ? 2.72 : 2.5, rot === 2 ? 1.3 : 1.5), 15, [0, 1, 2].map(k => cell(k + .5, 2.5)).concat([cell(3.5, 1.5)]));
      if (t.key === 'cer1') { const c = [[1.5, 1.5], [1.5, -.5], [2.5, .5]].map(q => tf(...q)).filter(([a, b]) => free(Math.floor(a), Math.floor(b))).sort((p, q) => q[0] + q[1] - p[0] - p[1])[0]; if (c) { const m = tf(1.5, .5), dx = m[0] - c[0], dy = m[1] - c[1]; add('watch', 'cat', c, 0, [c.map(Math.floor)], { bare: 1, dir: dx - dy > 0 ? 1 : 0, hold: [c.map(Math.floor)] }); } }   // 拉坏機（2026-12-26）：坐在旁邊的地上看，不碰
      if (t.key === 'gm14') add('till', 'cat', tf(.5, .5), 13, near, { fk: 1 });
      if (t.key === 'aq1') { const west = X.picWest(t), at = X.picAt(t); [1, 2, 0, 3].forEach(k => { const c = west ? [1, at + k] : [at + k, 1]; add('sea', 'cat', [c[0] + .5, c[1] + .5], 0, [c], { bare: 1, dir: west ? 0 : 1, n: 'w' + k, hold: [c] }); }); }   // 大水牆（2026-12-26）：坐在前面的地上看魚（背對鏡頭，臉朝玻璃）
      if (t.key === 'ah1') add('bunk', 'cat', tf(3.5, 1.5), 12, [cell(3.5, 3.5), cell(4.5, 1.5), cell(4.5, 2.5)]);   // 大通鋪最右邊那個位子
      if (t.key === 'ah2' && (rot === 0 || rot === 3)) add('tent', 'cat', tf(1, 1.72), 1, [cell(.5, 2.5), cell(1.5, 2.5)]);   // 帳篷門口
      if (t.key === 'tr11' && (rot === 0 || rot === 3)) add('locker', 'cat', tf(1.44, .72), 3, [cell(1.5, 1.5)]);   // 置物櫃右下角開著的那一格：只露出頭和前腳
      if (t.key === 'hs10' && (rot === 0 || rot === 3)) add('wig', 'cat', tf(1.42, .74), 9, [cell(.5, 1.5), cell(1.5, 1.5), cell(2.5, .5)]);   // 蹲在右邊假人頭前面當第四頂假髮；背對鏡頭就不去
      if (t.key === 'pg13') { const cs = []; for (let a = 0; a < fw; a++) for (let b = 0; b < fh; b++) cs.push([x0 + a, y0 + b]); if (cs.every(([a, b]) => free(a, b))) { const c = tf(1, .5), W = o.wins, sun = !!W && !o.night && (!!W.open || sunOf(W).some(([a, b]) => Math.abs(a - c[0]) < 1.5 && Math.abs(b - c[1]) < .9)); add('mat', ['cat', 'dog', 'rabbit'], c, 1, cs, { hold: cs, sun, bare: 1 }); } }
      if (t.key === 'pg12') { const west = X.picWest(t), at = X.picAt(t), pl = [[5.75, 15], [17.75, 24], [29.75, 33]].map(([a, z]) => west ? [.25, at + a / 12, z] : [at + a / 12, .25, z]), c = k => west ? [0, at + k] : [at + k, 0]; add('walk', 'cat', pl[2], 33, [c(0), c(1), west ? [1, at] : [at, 1], west ? [0, at - 1] : [at - 1, 0]], { pl, bare: 1 }); } });
    return out; }

  // ---------- 挑哪一個 ----------
  const dayOf = w => { const now = w.life && w.life.now ? w.life.now() : Date.now(); return Math.floor((now / 36e5 + 8) / 24); }, codeOf = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const boxDay = (id, day) => X.hash(day % 997 + codeOf(id) * 3, codeOf(id) + day % 89) < .78;   // 今天是不是「紙箱日」：十天裡大約八天
  const WT = { bed: 1.7, box: 1.7, post: 1.3, litter: .8, walk: 1.3, mat: 1, bowl: 1, drink: .8, hay: 3, basket: 1.5, fort: 1.6, kota: 7, leaf: 1.4, desk: 1.6, till: 1.7, watch: 1.5, wig: 1.6, locker: 1.7, bunk: 1.6, tent: 1.6, sea: 2.2 }, DAYLY = { post: 1, basket: 1, walk: 1, bowl: 1 };
  function weigh(w, fs) { const nest = q => q.use === 'bed' || q.kind === 'den' || q.kind === 'plat' && !q.nap, box = w.sp === 'cat' && fs.some(q => q.use === 'box') && fs.some(nest), day = box && boxDay(w.t.id, dayOf(w));
    return fs.map(q => { let v = q.kind === 'gear' ? WT[q.use] : 1; if (q.n) v /= fs.filter(e => e.lock === q.lock && e.use === q.use).length; if (box && q.use === 'box') v *= day ? 4 : .5; if (box && nest(q)) v *= day ? .5 : 2; if (q.sun && w.sp === 'cat') v = 40; else if (w.night) v *= DAYLY[q.use] ? .35 : q.use === 'bed' || q.use === 'box' ? 1.8 : 1; if (w.last === q.lock) v *= .12; return v; }); }
  function pick(w, fs, r) { const W = weigh(w, fs); let q = r * W.reduce((a, b) => a + b, 0); for (let k = 0; k < fs.length; k++) if ((q -= W[k]) < 0) return fs[k]; return fs[fs.length - 1]; }
  // 狗和球都看得到的空地：[x, y, 臉朝哪邊]；平面圖沒有 vis，每一格都看得到
  function stage(w) { if (w.show) return w.show; const px = d => P.pixels(w.key, { act: 'happy', f: 0, dir: d }), S = [0, 1].map(d => [px(d), BALL.map(([x, y]) => [(d ? 11 : -12) + x, 1 + y])]);
    return w.show = w.cells.filter(([x, y]) => !edge(w, x, y)).map(([x, y]) => { const d = !w.vis ? 0 : [0, 1].find(q => !w.vis(x + .5, y + .5, S[q][1]) && w.vis(x + .5, y + .5, S[q][0]) <= 2); return d == null ? null : [x, y, d]; }).filter(Boolean); }
  const open2 = w => stage(w).filter(([x, y]) => mine(w, ck(x, y))), can = (w, s) => s.use === 'kota' ? root.XiaodaoKotatsu.petOn((root.XiaodaoKotatsu.clock || Date.now)()) : s.use !== 'basket' || open2(w).some(c => dist(w, c) > 1.2);
  const uses = w => w.spots.some(q => q.kind === 'gear');

  // ---------- 過去、到了、離開 ----------
  const climb = (from, L, jump, T) => L.flatMap((q, k) => [{ to: k ? L[k - 1] : from, crouch: 1, T: k ? .26 : .5 }, { to: q, jump, T }]);   // 跳之前先轉過去、蹲一下
  const hopT = w => w.sp === 'rabbit' ? { jump: 3, T: .28 } : {};
  function enter(w) { const s = w.spot; w.last = s.lock; w.redo = 0;
    if (s.use === 'box' || s.use === 'bed' && w.sp === 'cat') return glide(w, [{ to: [s.i, s.j, s.z], jump: s.use === 'box' ? 13 : 5, T: .5 }]);
    if (s.use === 'leaf') return glide(w, [{ to: [w.i, w.j, 0], crouch: 1, T: .5 }, { to: [s.i, s.j, s.z], jump: 12, T: .5 }]);
    if (s.use === 'kota') return glide(w, [{ to: [s.i + .25, s.j + .25, 0] }]);
    if (s.use === 'fort') return glide(w, s.way.map(q => ({ to: [...q, 0] })).concat({ to: [s.i, s.j, 0] }));
    if (NAP[s.use]) return glide(w, [{ to: [w.i, w.j, 0], crouch: 1, T: .5 }, { to: [s.i, s.j, s.z], jump: 8, T: .5 }]);
    if (s.use === 'walk') return glide(w, climb([w.i, w.j, 0], s.pl, 5, .5));
    if (s.use === 'litter') return glide(w, [{ to: [...s.o, 0] }, { to: [...s.st, 2], T: .25 }, { to: [s.i, s.j, s.z], door: 1 }]);
    if (s.use === 'hay') return glide(w, s.way.map((q, k) => Object.assign({ to: [...q, k ? 1 : 0] }, hopT(w))).concat(Object.assign({ to: [s.i, s.j, 1] }, hopT(w))));
    glide(w, [Object.assign({ to: [s.i, s.j, s.z] }, hopT(w))]); }
  const face = w => { const s = w.spot; if (s.dir != null) w.dir = s.dir; else if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; };
  function arrive(w) { const s = w.spot, u = s.use; if (u === 'bed' || u === 'mat' || NAP[u]) set(w, 'sleep', 18 + rnd(w) * 16); else if (u === 'box' || u === 'leaf' || u === 'watch' || u === 'sea') set(w, 'sit', 14 + rnd(w) * 12); else if (u === 'kota') set(w, 'kota', 33 + rnd(w) * 6); else if (u === 'fort') set(w, 'hide', 16 + rnd(w) * 14); else if (u === 'walk') set(w, 'sit', 7 + rnd(w) * 6); else if (u === 'post') set(w, 'scr', 3.2 + rnd(w) * 1.8); else if (u === 'litter') set(w, 'hide', 5 + rnd(w) * 2); else if (u === 'hay') set(w, 'hay', 8 + rnd(w) * 6); else if (u === 'basket') { if (w.toy) w.toy.st = 'in'; set(w, 'lap', 1.1); } else set(w, 'lap', 4 + rnd(w) * 2.5); face(w); }
  // 在位子上，這件事做完了：回 true 還要待著
  function next(w) { const s = w.spot, u = s.use; w.redo = (w.redo || 0) + 1;
    if ((u === 'box' || u === 'leaf') && w.redo < 3 && rnd(w) < .5) { set(w, 'sit', 9 + rnd(w) * 9); return true; }
    if (u === 'kota' && w.redo < 12) { const p = w.ph; set(w, 'kota', 33 + rnd(w) * 6); w.ph = p; return true; }
    if (u === 'walk' && w.redo < 2 && rnd(w) < .5) { set(w, 'sleep', 12 + rnd(w) * 10); return true; }
    if (u === 'hay' && w.redo < 3 && rnd(w) < .5) { set(w, rnd(w) < .6 ? 'hay' : 'sleep', 8 + rnd(w) * 8); face(w); return true; }
    if ((u === 'mat' || u === 'bed' || NAP[u]) && w.sp === 'cat' && w.act === 'sleep') { set(w, u === 'mat' ? 'stretch' : 'sit', 1.7); if (u !== 'mat') wake(w); return true; }
    if (u === 'basket') { if (w.toy) w.toy = null; else if (can(w, s)) w.toy = { st: 'carry', n: 0, tries: 0 }; }
    return false; }
  const wake = w => { w.wk = { a: w.act, p: w.ph }; };   // 從現在起半秒，先畫抬頭那一格
  function leave(w) { const s = w.spot; let out = s.out; if (!mine(w, ck(...out))) out = s.ent.find(([x, y]) => w.ok(ck(x, y)) && mine(w, ck(x, y))); if (!out) { w.actT = 1; return; } s.out = out; const o = [out[0] + .5, out[1] + .5, 0], u = s.use;
    if (u === 'litter') [w.i, w.j] = s.deep;   // 從最裡面開始走，門簾先掀開，才看得到頭、身體、尾巴一段一段出來
    glide(w, NAP[u] ? [{ to: o, jump: 4, T: .5 }] : u === 'fort' ? s.way.slice().reverse().map(q => ({ to: [...q, 0] })).concat({ to: o }) : u === 'leaf' ? [{ to: o, jump: 9, T: .5 }] : u === 'box' || u === 'bed' && w.sp === 'cat' ? [{ to: o, jump: u === 'box' ? 13 : 4, T: .5 }] : u === 'walk' ? climb(s.pl[2], [s.pl[1], s.pl[0], o], 3, .45) : u === 'litter' ? [{ to: [...s.deep, s.z], door: 1, T: .4 }, { to: [...s.st, 2], door: 1, T: 1.05 }, { to: [...s.o, 0], door: 1, T: .32 }, { to: o, door: 1, T: .16 }] : u === 'hay' ? s.way.slice().reverse().map((q, k) => Object.assign({ to: [...q, k < 2 ? 1 : 0] }, hopT(w))).concat(Object.assign({ to: o }, hopT(w))) : [Object.assign({ to: o }, hopT(w))], true); claim(w); }
  const mix = (w, L) => L.map(c => [rnd(w), c]).sort((a, b) => a[0] - b[0]).map(c => c[1]);
  function go(w, L) { for (const c of L.slice(0, 8)) { const p = pathTo(w, c[0], c[1]); if (p.length) { w.path = p; w.hop = 0; claim(w); return true; } } return false; }
  const dist = (w, [x, y]) => Math.abs(x + .5 - w.i) + Math.abs(y + .5 - w.j), open = w => w.cells.filter(([x, y]) => !edge(w, x, y) && mine(w, ck(x, y)));
  // 回到地上了（s 是剛剛那個位子）：從貓砂屋出來的走很快；叼著球的找一塊空地
  function gone(w, s) { if (s.use === 'litter') { w.fast = 1; w.flap = { s, n: 0 }; if (!go(w, mix(w, open(w).filter(c => dist(w, c) > 2.5 && dist(w, c) < 7)))) w.fast = 0; } else if (w.toy) carry(w); }
  function carry(w) { const T = w.toy; if (++T.tries > 5) { w.toy = null; return false; } T.st = 'carry'; const L = mix(w, open2(w).filter(c => dist(w, c) > 1.2)), near = L.filter(c => dist(w, c) < 6); if (go(w, near.concat(L.filter(c => !near.includes(c))))) return true; if (!put(w)) set(w, 'stand', .8); return true; }
  function put(w) { const T = w.toy, c = stage(w).find(([x, y]) => x === Math.floor(w.i) && y === Math.floor(w.j)); if (!c) return false; T.st = 'down'; set(w, 'happy', 6 + rnd(w) * 4); w.dir = c[2]; return true; }   // 站的這一格看不到就不放
  // 走到了（rest() 第一行）：回 true 這裡接手
  function here(w) { if (w.fast) { w.fast = 0; set(w, 'lick', 3.4); return true; } if (w.toy && !w.spot && w.toy.st !== 'home') return put(w) || (set(w, 'stand', .5), true); return false; }
  // 站在地上、事情做完了：還有球的話，再叼一次或叼回籃子
  function more(w) { if (w.fast && !w.path.length) w.fast = 0; const T = w.toy; if (!T) return false;
    if (T.st === 'carry') return carry(w); if (++T.n < 2 && rnd(w) < .5) { T.tries = 0; return carry(w); }
    const s = w.spots.filter(q => q.use === 'basket' && mine(w, q.lock)); for (const q of s) { const e = q.ent.find(([x, y]) => w.ok(ck(x, y)) && mine(w, ck(x, y))); if (!e) continue; T.st = 'home'; w.goal = q; if (e[0] === Math.floor(w.i) && e[1] === Math.floor(w.j)) { w.path = []; P.kit.enter(w); return true; } if (go(w, [e])) return true; w.goal = null; }
    w.toy = null; return false; }
  const keep = (w, o) => { w.last = o.last; w.redo = o.redo; if (w.path.length || w.move || w.spot) { w.fast = o.fast; } if (o.toy) w.toy = Object.assign({}, o.toy); };

  // ---------- 現在這一張、多畫的幾顆 ----------
  function frame(w) { const a = w.act, q = w.ph; if (a === 'kota' && !w.move) return { act: 'peek', f: q % 7 > 4.6 && !(w.sayT > 0) ? 1 : 0, dir: 0, rise: q < .7 ? 99 : q < .85 ? 5 : q < 1 ? 2 : 0 }; if (a === 'hide' && !w.move) return { act: 'sit', f: 0, dir: w.dir, rise: 99 };
    if (w.spot && w.spot.use === 'locker' && !w.move) return { act: 'peek', f: 0, dir: w.dir };
    if (w.spot && w.spot.use === 'sea' && !w.move && a === 'sit' && !(w.sayT > 0)) return { act: 'sitback', f: 0, dir: w.spot.dir };   // 看大水牆：背影
    if (w.move) { const L = w.move.legs[w.move.k]; if (L.crouch) return { act: 'crouch' + (w.move.t < .14 ? 0 : 1), f: 0, dir: w.dir }; }
    if (w.wk) { const d = q - w.wk.p; if (w.wk.a !== a || d < 0 || d > .5 || w.move) w.wk = null; else return { act: 'wake' + ((a === 'sleep') === (d < .25) ? 1 : 0), f: 0, dir: w.dir }; }
    if (w.move || w.path.length || w.sayT > 0) return null;
    if (a === 'scr') return { act: q % 1.9 > 1.5 ? 'scr0' : 'scr' + Math.floor(q * 4.4) % 2, f: 0, dir: w.dir }; if (a === 'lap') return { act: 'lap' + (q % 1.7 > 1.3 ? 0 : Math.floor(q * 3.4) % 2), f: 0, dir: w.dir };
    if (a === 'hay') return { act: 'sit', f: Math.floor(q * 4) % 2, dir: w.dir }; return null; }
  const BALL = [[0, -3, 'k'], [1, -3, 'k'], [-1, -2, 'k'], [0, -2, 'l'], [1, -2, 'm'], [2, -2, 'k'], [-1, -1, 'k'], [0, -1, 'm'], [1, -1, 'd'], [2, -1, 'k'], [0, 0, 'k'], [1, 0, 'k']], BC = { k: '#7a2e28', l: '#ee9a86', m: '#d2604e', d: '#b04a3c' };
  const noseOf = {}; ['shiba', 'mutt'].forEach(k => { const A = ART[k].stand, y = A.g.findIndex(r => r.includes('n')); noseOf[k] = [A.g[y].indexOf('n') - A.cx, A.y - A.g.length + 1 + y]; });
  // 回 [[dx, dy, 顏色, 0], ...]（跟寵物同一個原點）；iso：房間座標 → 畫面；over 是畫在自己家具上面、不管遮擋
  function extra(w, fo, iso, a, b) { const out = [];
    if (w.toy && !w.move && (w.path.length ? w.dir % 3 === 0 && w.dir < 2 || w.dir === 1 : w.toy.st === 'down' || w.act === 'sit') || w.toy && w.move && w.toy.st !== 'in' && w.dir < 2) { const s = w.dir === 1 ? 1 : -1, down = !w.path.length && !w.move, [nx, ny] = noseOf[w.sp] || [-8, -8], ox = down ? 11 * s : -nx * s, oy = down ? 1 : ny + 2; BALL.forEach(([x, y, c]) => out.push([ox + x - (s < 0 ? 1 : 0), oy + y, BC[c], 0])); }
    if (w.act === 'hay' && !w.move) { const s = w.dir === 1 ? 1 : -1, n = Math.floor(w.ph * 1.2) % 4; for (let k = 0; k < 4 - n; k++) out.push([(6 + k) * s, -4 + (k > 1 ? 1 : 0), k % 2 ? '#a39c52' : '#dccf80', 0]); }   // 嘴邊一根草，越嚼越短
    const M = w.move && w.move.out && w.spot && w.spot.use === 'litter' ? w.move : null, F = !w.spot && w.flap ? w.flap : null; if (F && ++F.n > 11) w.flap = null;
    if (w.act === 'hide' && !w.move && w.spot && w.spot.use === 'litter' || M || F) { const p = w.ph, T = w.actT, up = M ? M.k ? 1 : Math.min(1, M.t / .34) : 0, sw = M ? 0 : F ? Math.sin(F.n * .95) * (12 - F.n) / 12 * 2.2 : p < 1 ? Math.sin(p * 13) * (1 - p) * 2.4 : T < .5 ? Math.sin(T * 14) * 2 : p % 2.4 > 1.5 ? Math.sin(p * 20) * .8 : 0;   // 門簾：剛進去晃、挖的時候抖、要出來又晃
      const S0 = F ? F.s : w.spot, tf = S0.tf, seen = new Set(); for (let u = 3.5; u < 8.6; u += .5) for (let z = 4; z < 11.6; z += .5) { if (z > 8.6 && Math.hypot(u - 6, z - 8.6) > 2.35) continue; const [i, j] = tf(u / 12, .852), [sx, sy] = iso(i, j, z), X1 = Math.floor(sx), Y1 = Math.floor(sy), kk = X1 + ',' + Y1; if (seen.has(kk)) continue; seen.add(kk); const lift = Math.abs(sw) * .9 + up * 4.4, q = u - 6 - sw * (10.5 - z) / 6;
        out.push([X1 - a, Y1 - b, z < 5.4 + lift ? '#453a34' : up && z < 6.3 + lift ? '#eef6f6' : Math.abs(q) > 2.3 ? '#453a34' : u + z * .5 + sw * .8 > 8.9 && u + z * .5 + sw * .8 < 10 ? '#eef6f6' : '#a9c0c4', 0]); } out.over = true; out.pre = !!M || !!F; out.fid = S0.fid; }   // pre：畫在貓後面（牠從掀開的門簾底下出來）
    const S = w.spot;
    if (S && S.use === 'kota' && w.act === 'kota' && !w.move) { root.XiaodaoKotatsu.petPx(w, iso, a, b, tailC(w.key)).forEach(q => out.push([q[0], q[1], q[2], 0])); out.over = out.pre = true; out.fid = S.fid; }   // 被爐：後面鼓一塊、尾巴
    // 棉被堡壘：整隻在裡面，只有一條尾巴躺在門口，尾巴尖慢慢晃
    if (S && S.use === 'fort' && w.act === 'hide' && !w.move) { const [x0, y0] = iso(S.tl[0], S.tl[1], 0).map(Math.round), [B, ink] = tailC(w.key), q = Math.sin(w.ph * 1.7), up = q > .55 ? 3 : q > -.3 ? 2 : 1, T = new Map(), dot = (x, y) => T.set(x + ',' + y, [x, y]); for (let k = 0; k < 7; k++) { const y = -(k >> 1) + (k > 4 ? 1 : 0); dot(k, y); dot(k, y - 1); } for (let k = 0; k < up + 3; k++) { const x = 7 + (k < 2 ? 0 : up > 2 && k > 3 ? -1 : k > 2 ? 1 : 0), y = -2 - k; dot(x, y); dot(x + 1, y); }
      const put = (x, y, c) => out.push([x0 + x * S.sd - a, y0 + y - b, c, 0]); T.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { if (x + u >= 0 && !T.has((x + u) + ',' + (y + v))) put(x + u, y + v, ink); })); T.forEach(([x, y]) => put(x, y, B)); out.over = out.lit = true; out.fid = S.fid; }
    // 落葉堆：跳進去的那一下，葉子飛起來再飄下來
    if (S && S.use === 'leaf' && w.act === 'sit' && !w.move && w.redo < 1 && w.ph < 1.1) { const [x0, y0] = iso(S.i, S.j, 0).map(Math.round), t = w.ph; [[-1, 9, 0], [-.55, 13, 1], [.2, 15, 2], [.7, 12, 0], [1.1, 8, 1], [-.2, 11, 2]].forEach(([vx, vy, c], n) => { const x = Math.round(x0 + vx * 13 * Math.min(1, t * 1.6) + Math.sin(t * 9 + n) * 1.4), y = Math.round(y0 - 7 - vy * 4 * t * (1.05 - t)); [[0, 0], [1, 0], [n % 2, -1]].forEach(([u, v]) => out.push([x + u - a, y + v - b, ['#cf8a3e', '#c65f3a', '#e0aa4e'][c], 0])); }); }
    return out; }
  // 尾巴的顏色、外框色：從那隻貓站著的圖上拿（最右邊那一段就是尾巴）
  const tails = {}; function tailC(key) { if (tails[key]) return tails[key]; const L = P.pixels(key, { act: 'stand', f: 0, dir: 0 }), m = Math.max(...L.map(q => q[0])), ink = P.KIND[key].ink, n = {}; L.filter(q => q[0] > m - 4 && q[2] !== ink).forEach(q => { n[q[2]] = (n[q[2]] || 0) + 1; }); return tails[key] = [Object.keys(n).sort((a, b) => n[b] - n[a])[0], ink]; }
  const still = w => { if (w.act === 'hide' || w.act === 'kota') return true; if (w.spot.use === 'kota') { w.act = 'kota'; w.ph = 2; return true; } if (w.spot.use === 'fort') { w.act = 'hide'; w.ph = 1; return true; } w.act = w.spot.use === 'box' || w.spot.use === 'leaf' || w.spot.use === 'walk' || w.spot.bare && w.spot.use !== 'mat' ? 'sit' : 'sleep'; w.ph = 1; return true; };
  const SHOP = { get kota() { return root.XiaodaoKotatsu.SAY.pet; }, desk: ['（要結帳，先摸我）', '（我是店長）', '（這一格不賣）'], till: ['（找錢？明天再來）', '（在孵。快有五塊了）', '（零錢是溫的，不用謝）'], wig: ['（我是第四頂）', '（試戴一次，罐頭一個）', '（會掉毛，天然的）'], locker: ['（行李？我就是）', '（鑰匙在我肚子下面）', '（門不用關，會熱）'], bunk: ['（第四個位子，先到先睡）', '（翻身要先說）', '（腳邊最暖）'], sea: ['（那條我認識）', '（我沒有要做什麼，我在看電視）', '（玻璃擦一下，我看不清楚）'], tent: ['（進來要先給我聞）', '（外面風大，我看過了）', '（拉鍊不要拉）'] };   // 睡在櫃台上、收銀盒裡點牠
  const FORT = ['（客滿了）', '（看不到我）', '（枕頭有一顆是我的）'];   // 躲在棉被堡壘裡點牠
  const SAY = ['（裡面有人，等一下）', '（挖挖挖）', '（沙子換牌子了。我知道）'];
  const petable = p => !!p.spot && p.spot.kind === 'gear' && REST[p.spot.use] === 1 && p.sp === 'cat' && !p.move && (p.act === 'sit' || p.act === 'sleep');   // 小人摸得到正在窩裡、紙箱裡、墊子上的貓
  root.XiaodaoPetuse = { spots, uses, pick, weigh, boxDay, can, stage, wake, enter, arrive, next, leave, gone, here, more, keep, frame, extra, still, petable, SAY, FORT, SHOP, FAST: 3.1 };
})(typeof window !== 'undefined' ? window : globalThis);
