// 貓當家（2026-12-26，開關 CATDAY_ON，每年 4/1 一天）：那天貓是島主、人是寵物。純畫面：不進存檔、不動後端、不碰錢；過了那天這支檔就不會被叫到
//   貓坐主位（貴的、大的椅子優先，坐中間那格；沒有椅子就坐一塊紅坐墊），坐一陣子會走過去把小人拍醒；這一間沒有貓就由店貓代班
//   小人睡貓窩、狗窩、坐紙箱（xiaodao-petgear.js 的 pg1、pg2、pg7），都沒有就睡地上小墊子；穿的照自己平常那身，不加任何東西
//   雇員：第一位端魚、第二位搧風，輪流換；只有一位就自己輪；第三位以後照平常走
//   接在 xiaodao-pets.js、xiaodao-me.js、xiaodao-staff.js 上面：每位多一個 w.day，各自的 tick／frameOf 第一行先問這裡。沒有 w.day 就完全不會走到
//   減少動態：貓坐著、小人睡著、雇員端著盤子，停在那一格
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, P = root.XiaodaoPets, ck = (x, y) => x + ',' + y; if (!P || !P.kit) return;
  const { set, mine, pathTo, claim } = P.kit;
  const on = now => { const d = new Date(now + 288e5); return d.getUTCMonth() === 3 && d.getUTCDate() === 1; };
  // 店貓（代班）：跟貓跳台上那隻同一隻，橘虎斑、白嘴巴
  P.KIND.cs = { sp: 'cat', n: '店貓', note: '今天來代班', c: { B: '#e0a058', W: '#f7ecd9', C: '#f7ecd9', P: '#f7ecd9', k: '#4a3a2a', n: '#e08a80', i: '#f0c0a8', e: '#7a4a26' }, ink: '#7a4a28',
    at: (ch, u, v) => ch === 'H' ? (v < .45 && Math.abs(u - .3) % .3 < .1 ? '#b97532' : null) : ch === 'B' ? (Math.floor(u * 9 + v * 1.5) % 3 === 0 && v < .7 ? '#c07c38' : null) : ch === 'T' ? (Math.floor(v * 5) % 2 ? '#b97532' : null) : null, say: ['喵。'] };

  // ---------- 講的話（文字先放著，等文組妹妹看）| 是先從這裡換行 ----------
  const SAY = {
    boss: ['今天我當家。|你先坐地上', '飯晚了三分鐘。|我有在看時鐘', '沙發今天不外借', '帳單放那邊，|我會坐在上面', '明天還你。|毛就留給你'],
    shop: ['我來代班的，|薪水算罐頭', '島主說坐著就好。|這個我會', '這間沒有貓，|所以派我來', '沙發我試過了，|可以上班', '今天有事找我，|明天有事找島主'],
    nest: ['今天不用當島主，|我先躺', '牠說這裡|我可以躺到晚上', '原來牠每天|都看這個角度', '開飯再叫我', '這個窩比我的床|還會包'],
    box: ['紙箱坐進來，|就不太想出去', '我只是進來看看，|看了半小時', '這裡剛剛好，|不要幫我換大的', '先不要封箱，|我還在裡面'],
    mat: ['家裡沒有貓窩，|我睡這塊墊子就好', '地板今天是我的', '墊子有點短，|腳先借放地板', '鋪好的時候，|牠先踩了兩下'],
    up: ['我的沙發|今天有人坐了', '剛剛在躺，|換一個地方躺', '我在等開飯。|不知道有沒有我的', '今天的家事|是曬太陽'],
    woke: ['好，我起來了', '你坐回去，|我換一個地方', '再五分鐘。|好，沒有五分鐘'],
    serve: ['魚挑過刺了，|請慢用', '牠看我一眼，|應該是說謝謝', '魚是牠的。|我只是拿著', '長約上沒有寫到貓，|我先端過來'],
    fan: ['風這樣可以嗎。|牠沒有說不可以', '牠的毛往左邊倒，|表示風有到', '搧左邊，牠看左邊。|搧右邊，牠看我', '應徵的時候，|沒有問會不會搧風'],
    idle: ['今天的班表|是貓排的', '島主在睡覺。|對，睡在那裡面', '牠一直看我。|應該是在看魚', '黑色的褲子，|今天不適合穿'],
  };
  const PHOTO = ['今天的島主坐中間', '貓當家，全島都聽牠的', '只有牠沒在看鏡頭'];
  // 沒坐沙發就不講沙發；小人不在窩裡就不講他睡在裡面
  const line = (w, k) => { const D = w.day || {}, L = SAY[k].filter(t => (D.sofa || !/沙發/.test(t)) && (D.me && D.me.nest || !/睡在那裡面/.test(t))), n = w.dayN = w.dayN || {}; n[k] = n[k] == null ? 0 : n[k] + 1; return L[n[k] % L.length]; };

  // ---------- 小人側躺縮成一團（掛在 xiaodao-pose.js 上）----------
  // 頭在後面那一端枕著、膝蓋收到前面，身上一條小毯子；毯子和窩都太小，腳從前面那一端伸出來
  // p：順著身體（頭 0 → 腳 28）、q：往鏡頭這邊是正的；兩個都是地板上的方向（跟格子一樣斜），h 是離地幾顆
  const RUG = { c: '#d4705f', s: '#f2e4c8', f: '#f7ecd6' };
  function curl(G) {
    const { C, set, cells, plush, sh, CX, H, HEAD, skin, K, NONE, SKINC, ty, LN, info } = G, m = G.flip ? -1 : 1; G.shut(); const all = [...cells.values()]; cells.clear();
    const tone = c => c === SKINC ? skin : c === NONE || c == null ? null : c, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, put = (a, b, part, c, fx, ol) => set(CX + a * m, H - 1 + b, part, c, fx, ol);
    const cloth = (u, v) => plush ? C.c : C.top && tone(C.top(Math.max(0, Math.min(6, u)), Math.max(0, Math.min(8, v)), { ...info(7, 9, CX), front: false })) || C.c, long = plush ? 1 : C.skirt && !C.coat ? C.skirt : C.pants || 0, shin = plush ? C.c : long > .7 ? !C.skirt && C.leg && tone(C.leg(1, 8, info(3, 13, CX))) || C.pc || C.sc || C.c : C.boot ? sho.col : C.sock ? G.SOCK : tone(C.bare ? C.bare(1, 8, K) : skin) || skin;
    const hump = (p, q, p0, q0, rp, rq, h) => { const d = 1 - ((p - p0) / rp) ** 2 - ((q - q0) / rq) ** 2; return d > 0 ? h * Math.sqrt(d) : 0; };
    const PARTS = [
      ['tor', (p, q) => p > 5 ? hump(p, q, 9, 0, 5, 5.2, 6.4) : 0, (p, q) => cloth(3 + Math.round(q / 2), Math.round(p - 6))],   // 肩膀、背
      ['shin1', (p, q) => p > 20 ? hump(p, q, 22.5, 3.4, 4, 1.7, 3) : 0, () => shin], ['shin0', (p, q) => p > 20 ? hump(p, q, 21.5, .2, 4, 1.7, 3) : 0, () => sh(shin, -.12)],   // 小腿從毯子底下伸出來
      ['shoe1', (p, q) => hump(p, q, 27, 3.6, 2.6, 1.9, 4), (p, q) => sho.slip && !plush && p < 26.4 ? skin : p > 28.4 && sho.sole || sho.col], ['shoe0', (p, q) => hump(p, q, 26, .2, 2.6, 1.9, 4), (p, q) => sh(sho.slip && !plush && p < 25.4 ? skin : sho.col, -.1)],
      ['towel', (p, q) => p < 8.6 || p > 22 ? 0 : Math.max(hump(p, q, 14.5, .4, 8.4, 6.4, 7.2), hump(p, q, 13, 5.6, 5.4, 4.2, 5)) || 0, (p, q) => p < 9.8 ? RUG.f : (Math.round(p) + 40) % 6 < 2 ? RUG.s : (Math.round(q) + 41) % 7 === 0 ? '#dd8a78' : RUG.c]];   // 毯子：背一團、膝蓋一團
    const buf = new Map(); PARTS.forEach(([part, fh, fc]) => { for (let p = 0; p <= 30; p += .5) for (let q = -8; q <= 11; q += .5) { const h = fh(p, q); if (!h) continue; const a = Math.round((p - 13) - (q - 1.5)), y0 = (p - 13 + q - 1.5) / 2, b = Math.round(y0 - h), k = a + ',' + b, d = y0 + h * .3, v = buf.get(k); if (v && v.d > d) continue; const nx = (fh(p + 1, q) || 0) - (fh(p - 1, q) || 0), ny = (fh(p, q + 1) || 0) - (fh(p, q - 1) || 0), l = m > 0 ? nx * .5 - ny * .12 : ny * .5 + nx * -.12; buf.set(k, { a, b, d, part, c: sh(fc(p, q), l > .75 ? .16 : l < -.95 ? -.24 : l < -.35 ? -.12 : 0) }); } });
    buf.forEach(({ a, b, part, c }) => put(a, b, part, c));
    // 頭：轉九十度枕在地上（跟躺在床上同一個算法），臉朝鏡頭
    const cy = 6, OX = -12, OY = -9; all.filter(c => HEAD[c.part] || plush && (c.part === 'plush' || c.part === 'deck') && c.y < ty(13) || c.part === 'acc' && c.y < ty(11)).forEach(c => { const x = (c.x - CX) * m, y = c.y - ty(0); if (y > 12) return; const a = -(cy - y), b = x + Math.round((y - cy) * .2); put(a + OX, b + OY, c.part, c.c, 1, c.ol); });
  }
  const Pose = root.XiaodaoPose; if (Pose) Pose.ACT.curl = curl;

  // ---------- 東西：魚盤、扇子、地上的坐墊和小墊子 ----------
  const art = (rows, pal, x0, y0) => rows.flatMap((r, y) => [...r].map((c, x) => pal[c] ? [x0 + x, y0 + y, pal[c], 0] : null).filter(Boolean));
  const PLATE = art(['....kkk..k.', '...kFFfkkfk', '..kFeFFfffk', '...kFFfkkfk', 'kwwwkkkwwwk', '.kwwwwwwwk.', '..kkkkkkk..'], { k: '#5a5048', w: '#f6f3ec', F: '#8fb4c4', f: '#6a93a8', e: '#2c2c2c' }, -13, -24);
  const FAN = [art(['..kkkk..', '.kggGgk.', 'kgGgggGk', 'kggggGgk', 'kGggggdk', '.kgGgdk.', '..kkkk..', '...oo...', '...oo...'], { k: '#4d6048', g: '#a8c48a', G: '#c6dba8', d: '#8aa870', o: '#a87a4a' }, -9, -25), art(['.kkkk...', 'kgGgdk..', 'kggGgdk.', 'kGgggdk.', '.kggGgk.', '..kkkook', '.....oo.'], { k: '#4d6048', g: '#a8c48a', G: '#c6dba8', d: '#8aa870', o: '#a87a4a' }, -11, -23)];
  const flipX = L => L.map(([x, y, c, g]) => [-x, y, c, g]), PLATE2 = flipX(PLATE), FAN2 = FAN.map(flipX);
  // 斜斜的一塊墊子：w 半寬（格）、兩層厚
  function pad(r, c, edge, dark, tuft) { const o = []; for (let y = -14; y <= 14; y++) for (let x = -28; x <= 28; x++) { const u = (x / 12 + y / 6) / 2, v = (y / 6 - x / 12) / 2, d = Math.max(Math.abs(u), Math.abs(v)); if (d > r) continue; o.push([x, y - 2, d > r - .1 ? edge : tuft && (Math.abs(u) + Math.abs(v) < .07) ? edge : (Math.round((u - v) * 10) & 3) === 0 && !tuft ? edge : c]); } const top = new Set(o.map(q => ck(q[0], q[1]))); o.slice().forEach(([x, y]) => [1, 2].forEach(d => { if (!top.has(ck(x, y + d))) { top.add(ck(x, y + d)); o.push([x, y + d, dark]); } })); return o; }
  const CUSHION = pad(.42, '#c4483c', '#e0a848', '#8a2c26', true), MAT = pad(.62, '#9db4c6', '#c9d8e2', '#6f8799', false);

  // ---------- 一間房間 ----------
  // A：xiaodao-iso.js 的 staffAnim；o：{ placed, grid, room, vis, calm, keep, guest, night, paint(格子 i, j, 顆) 畫在底圖上 }
  function join(A, o) {
    const pets = A.pets || [], cats = pets.filter(p => p.sp === 'cat'), b = cats.find(p => o.keep && (o.keep.get(p.t.id) || {}).boss) || cats[0], D = { A, o, boss: b || null, t: 0, wake: false }; if (!b) return null;
    const free = o.grid.free, R = o.room, inside = ([x, y]) => x < R.w - 1 && y < R.h - 1, all = []; for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) if (free(x, y)) all.push([x, y]);
    // 連在一起最大的那塊空地（貓、小人、雇員都在這裡走）
    const comp = new Map(); let big = []; all.forEach(c => { if (comp.has(ck(...c))) return; const q = [c]; comp.set(ck(...c), 1); for (let k = 0; k < q.length; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const e = [q[k][0] + u, q[k][1] + v]; if (!comp.has(ck(...e)) && free(...e)) { comp.set(ck(...e), 1); q.push(e); } }); if (q.length > big.length) big = q; });
    const reach = new Set(big.map(c => ck(...c))), box = (w, h) => { const L = []; for (let y = -h; y <= 0; y += 2) for (let x = -w; x <= w; x += 2) L.push([x, y]); return L; }, hid = (i, j, L) => o.vis(i, j, L) / L.length, ring = c => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([u, v]) => reach.has(ck(c[0] + u, c[1] + v))).length;
    // 主位：貴的、大的椅子優先，坐中間那格；看得到貓才算
    const naps = root.XiaodaoMood ? root.XiaodaoMood.naps(o.placed, free).filter(q => q.ent.some(c => reach.has(ck(...c)))) : [], F = q => X.FURN[(o.placed.find(t => t.id === q.fid) || {}).key] || { w: 1, price: 0 }, val = q => { const f = F(q), S = naps.filter(e => e.fid === q.fid), n = S.indexOf(q); return (f.w > 1 ? 1e6 : 0) + (f.price || 0) - Math.abs(n - (S.length - 1) / 2) * 10; };
    const old = o.keep && o.keep.get(b.t.id), was = old && old.boss ? old : null; let seat = naps.filter(q => o.vis(q.i, q.j, [[0, 0]]) >= 0).sort((p, q) => val(q) - val(p))[0] || null, cush = null;
    const open = big.filter(c => inside(c) && ring(c) > 3), midd = c => Math.hypot(c[0] + .5 - R.w * .42, c[1] + .5 - R.h * .42), lap = (i, j, p, q) => { const x = Math.abs((i - j) - (p - q)), y = Math.abs((i + j) - (p + q)); return x < 2.1 && y < 6 ? (2.1 - x) * 3 + (6 - y) * .4 : 0; }, beds = o.placed.filter(t => /^pg[127]$/.test(t.key)).map(t => { const f = X.FURN[t.key], s = (t.rot | 0) & 1; return [t.at[0] + (s ? f.h : f.w) / 2, t.at[1] + (s ? f.w : f.h) / 2]; }), clash = c => beds.reduce((a, [p, q]) => a + lap(c[0] + .5, c[1] + .5, p, q), 0);   // lap：畫面上會不會疊在一起（人比較高，前後要留遠一點）
    if (!seat) { const c = open.concat(big).filter(c => hid(c[0] + .5, c[1] + .5, box(8, 16)) < .1).sort((p, q) => midd(p) + clash(p) - midd(q) - clash(q))[0] || big[0]; if (!c) return null; cush = { floor: 1, i: c[0] + .5, j: c[1] + .5, z: 3, ent: [c] }; o.paint(cush.i, cush.j, CUSHION); }
    if (seat) { const t = o.placed.find(q => q.id === seat.fid), f = X.FURN[t.key], rot = (t.rot | 0) & 3; if (f.w > 1 && f.h > 1) seat = Object.assign({}, seat, rot === 0 ? { id: seat.id + ':mid', i: t.at[0] + f.w / 2 } : rot === 3 ? { id: seat.id + ':mid', j: t.at[1] + f.w / 2 } : {}); }   // 坐正中間（換一個代號：不用原本那個位子的扶手遮擋表）
    D.sofa = !!seat && /沙發/.test((X.FURN[(o.placed.find(q => q.id === seat.fid) || {}).key] || {}).name || '');
    const T = D.throne = seat || cush, tc = [T.i, T.j], dT = c => Math.hypot(c[0] + .5 - T.i, c[1] + .5 - T.j);
    // 雇員站的地方：主位的左右兩邊（畫面上），不擋住貓、自己也看得到
    const slot = s => big.filter(c => { const sx = (c[0] - c[1]) - (T.i - T.j), sy = (c[0] + c[1] + 1) - (T.i + T.j); return s * sx >= 1.1 && s * sx <= 3.6 && sy > -1.6 && sy < 2.6 && dT(c) < 3 && !(cush && ck(...c) === ck(...cush.ent[0])); }).map(c => [hid(c[0] + .5, c[1] + .5, box(5, 32)) * 6 + Math.abs(Math.abs((c[0] - c[1]) - (T.i - T.j)) - 1.5) * .7 + Math.abs((c[0] + c[1] + 1) - (T.i + T.j) - .4) * .6 + (inside(c) ? 0 : 3), c]).sort((p, q) => p[0] - q[0]).slice(0, 4).map(q => q[1]);
    D.slots = [slot(1), slot(-1)];
    // 小人的窩
    const me = !o.guest && (A.me || [])[0] || null, nests = [];
    o.placed.forEach(t => { const f = X.FURN[t.key], rot = (t.rot | 0) & 3, [x0, y0] = t.at, w2 = rot & 1 ? f.h : f.w, h2 = rot & 1 ? f.w : f.h, ent = []; if (!/^pg[127]$/.test(t.key)) return; for (let k = 0; k < w2; k++) ent.push([x0 + k, y0 + h2]); for (let k = 0; k < h2; k++) ent.push([x0 + w2, y0 + k]); for (let k = 0; k < w2; k++) ent.push([x0 + k, y0 - 1]); for (let k = 0; k < h2; k++) ent.push([x0 - 1, y0 + k]);
      const e = ent.filter(c => reach.has(ck(...c))); if (e.length) nests.push({ id: 'n' + t.id, kind: 'nest', use: t.key === 'pg7' ? 'box' : 'nest', fid: t.id, i: x0 + w2 / 2, j: y0 + h2 / 2, z: t.key === 'pg7' ? 1 : 3, dir: rot & 1, ent: e }); });
    nests.forEach(n => { n.hid = hid(n.i, n.j, box(11, 14).map(([x, y]) => [x, y - 6])); }); nests.sort((p, q) => (p.hid > .3) - (q.hid > .3)); if (nests.length && nests[0].hid <= .3) while (nests[nests.length - 1].hid > .3) nests.pop();   // 被樓梯擋住的窩不去
    if (me && !nests.length) { const Q = box(13, 12), c = open.concat(big).filter(c => !(cush && dT(c) < 1.9) && !(D.slots[0].concat(D.slots[1]).slice(0, 5).some(s => ck(...s) === ck(...c))) && !(seat && dT(c) < 1.6)).map(c => [hid(c[0] + .5, c[1] + .5, Q) * 9 + Math.abs(dT(c) - 2.8) * .5 + midd(c) * .15 + lap(c[0] + .5, c[1] + .5, T.i, T.j) * .6, c]).sort((p, q) => p[0] - q[0])[0]; if (c) { const [x, y] = c[1]; nests.push({ id: 'mat', kind: 'nest', use: 'mat', floor: 1, i: x + .5, j: y + .5, z: 2, dir: x + .5 - y - .5 > T.i - T.j ? 0 : 1, ent: [[x, y]] }); o.paint(x + .5, y + .5, MAT); } }
    D.nests = nests; D.reach = reach; D.open = open;

    // --- 貓上座 ---
    b.boss = true; b.day = D; b.md = null; b.naps = []; b.greet = ''; b.ok = kk => reach.has(kk) || cush && kk === ck(...cush.ent[0]); b.cells = big; if (seat) { seat = T; b.spots = [T]; } else b.spots = [];
    const near = was && was.throne && Math.abs(was.throne.i - T.i) + Math.abs(was.throne.j - T.j) < .01; b.throne = T;
    if (near) { ['i', 'j', 'z', 'dir', 'act', 'actT', 'ph', 'n', 'sayT', 'phase', 'tour', 'step2', 'dayN'].forEach(k => { b[k] = was[k]; }); b.path = was.path.filter(([x, y]) => b.ok(ck(Math.floor(x), Math.floor(y)))); if (b.path.length !== was.path.length) b.path = []; b.goal = b.path.length && was.goal ? T : null; b.move = was.move; b.spot = was.spot ? T : null; if (b.spot && seat) { T.out = was.spot.out; b.group.set(T.lock, b); } }
    else { b.path = []; b.goal = b.move = null; b.phase = 'throne'; b.tour = 14; b.step2 = 0; b.i = T.i; b.j = T.j; b.z = T.z; b.dir = 0; b.sayT = 0; if (seat) { b.spot = T; T.out = T.ent.find(c => reach.has(ck(...c))); b.group.set(T.lock, b); } else b.spot = null; set(b, 'sit', 6); }
    if (b.key === 'cs' && A.stills) A.stills = A.stills.filter(w => w.t.key !== 'pet1');   // 店貓下來代班，貓跳台上面就空著
    claim(b); if (cush) b.hold2 = cush.ent;

    // --- 小人 ---
    if (me && nests.length) { me.day = D; D.me = me; me.pets = []; const k = o.keepMe && o.keepMe !== me && o.keepMe.nest && nests.find(n => n.id === o.keepMe.nest.id); me.dayN = o.keepMe && o.keepMe.dayN || {}; me.mph = o.keepMe && o.keepMe.mph || '';
      if (k) { ['T', 'secs', 'ph', 'sayT', 'nest0'].forEach(q => { me[q] = o.keepMe[q]; }); lay(me, k, true); } else if (!me.mph) lay(me, nests[0]);
      else { const m0 = o.keepMe, s0 = m0.todo && m0.todo.spot && nests.find(n => n.id === m0.todo.spot.id); if (m0.room === me.room && reach.has(ck(Math.floor(m0.i), Math.floor(m0.j)))) { ['i', 'j', 'dir', 'base', 'ph', 'act', 'T', 'secs', 'sayT', 'last', 'idle'].forEach(q => { me[q] = m0[q]; }); me.path = m0.path.filter(([x, y]) => reach.has(ck(Math.floor(x), Math.floor(y)))); me.mv = null; me.todo = s0 && me.path.length === m0.path.length ? { act: 'nest', spot: s0, end: m0.todo.end } : null; } } }   // 走到一半：接著走
    // --- 雇員：走得到整間 ---
    (A.walkers || []).forEach((w, n) => { const o9 = o.keep && o.keep.get(w.t.id); if (o9 && o9.kind && o9.key === w.key && n < 2 && reach.has(ck(Math.floor(o9.i), Math.floor(o9.j)))) { ['i', 'j', 'dir', 'ph', 'sayT'].forEach(k => { w[k] = o9[k]; }); w.path = o9.path.filter(([x, y]) => reach.has(ck(Math.floor(x), Math.floor(y)))); w.claims.forEach(k => { if (w.group.get(k) === w) w.group.delete(k); }); w.claims = []; }   // 主位離他擺的地方比較遠：重畫的時候照樣留在貓旁邊
      const here = ck(Math.floor(w.i), Math.floor(w.j)); w.day = D; w.dayK = n; if (!reach.has(here) || w.seat || n > 1) return; w.ok = kk => reach.has(kk); const ow = o.keep && o.keep.get(w.t.id); w.job = ow && ow.job || null; w.dayN = ow && ow.dayN || {}; w.rest = ow && ow.rest != null ? ow.rest : n * 1.5; w.kind = ow && ow.kind || (n ? 'fan' : 'serve');
      if (o.calm) { const c = D.slots[n].concat(D.slots[1 - n])[0]; if (c) { w.i = c[0] + .5; w.j = c[1] + .5; w.job = { c, st: 'do', t: 99 }; w.dir = faceT(D, w); w.path = []; } } });
    return D;
  }
  const faceT = (D, w) => (w.i - w.j) > (D.throne.i - D.throne.j) ? 0 : 1;   // 在主位右邊的朝左、左邊的朝右，盤子和扇子都在貓那一側

  // ---------- 貓 ----------
  function cat(w, dt) {   // 回 true：這一格這裡做完了；false：照平常走路、跳
    const D = w.day; if (D.o.calm) { w.ph = 1; return true; } D.t += dt; if (w.move || w.path.length || w.sayT > 0) return false;
    w.actT -= dt; claim(w); if (w.hold2 && w.phase === 'throne') w.hold2.forEach(c => { const k = ck(...c); if (mine(w, k)) { w.group.set(k, w); if (!w.claims.includes(k)) w.claims.push(k); } });
    if (w.phase === 'throne') { w.tour -= dt; const eat = (D.A.walkers || []).some(q => q.job && q.job.st === 'do' && q.kind === 'serve' && !(q.sayT > 0)), me = D.me;
      if (eat && w.act !== 'lap' && !(w.fed > 0)) { set(w, 'lap', 5); w.dir = eatDir(D); w.fed = 12; return true; } if (w.fed > 0) w.fed -= dt;
      if (w.actT > 0) return true;
      if (w.tour <= 0 && me && me.nest && me.mph === 'nest' && me.T > 5) { const L = side(D, me.nest).filter(c => mine(w, ck(...c)) || true); if (L.length) { w.phase = 'go'; w.step2 = 0; if (w.spot) { P.kit.leave(w); if (!w.move) { w.phase = 'throne'; w.actT = 1; } } return true; } w.tour = 8; }
      w.step2 = (w.step2 + 1) % 5; const a = ['sit', 'lick', 'sit', 'sleep', 'lick'][w.step2]; set(w, a, { sit: 5, lick: 3.4, sleep: 9 }[a]); return true; }
    if (w.phase === 'pat' && w.act === 'scr' && w.actT < 1.2) D.wake = true;   // 拍一下子才醒
    if (w.actT > 0) return true;
    if (w.phase === 'go') { const n = D.me && D.me.nest, L = n ? side(D, n) : []; w.z = 0; for (const c of L) { if (Math.floor(w.i) === c[0] && Math.floor(w.j) === c[1]) { here(w); return true; } const p = pathTo(w, c[0], c[1]); if (p.length) { w.path = p; return true; } } w.phase = 'home'; return true; }
    if (w.phase === 'pat') { if (D.me && D.me.nest && (w.pat = (w.pat || 0) + 1) < 4) { set(w, 'sit', 1); return true; } w.pat = 0; w.phase = 'home'; }
    if (w.phase === 'home') { const T = w.throne; for (const c of T.ent) { if (!w.ok(ck(...c)) || !mine(w, ck(...c))) continue; if (Math.floor(w.i) === c[0] && Math.floor(w.j) === c[1]) { arrive(w); return true; } const p = pathTo(w, c[0], c[1]); if (p.length) { w.path = p; return true; } } set(w, 'sit', 1.5); return true; }
    return false; }
  const eatDir = D => { const q = (D.A.walkers || []).find(e => e.job && e.kind === 'serve'); return q && (q.i - q.j) > (D.throne.i - D.throne.j) ? 1 : 0; };
  const side = (D, n) => { const L = n.floor ? [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([u, v]) => [Math.floor(n.i) + u, Math.floor(n.j) + v]) : n.ent; return L.filter(c => D.reach.has(ck(...c))).sort((p, q) => Math.abs((p[0] - p[1]) - (n.i - n.j)) > Math.abs((q[0] - q[1]) - (n.i - n.j)) ? -1 : 1); };
  function arrive(w) { const T = w.throne; w.phase = 'throne'; w.tour = 26 + (w.n % 3) * 7; if (T.floor) { w.path = []; w.i = T.i; w.j = T.j; w.z = T.z; w.dir = 0; set(w, 'sit', 6); } else { w.goal = T; P.kit.enter(w); } }
  // 走到了（xiaodao-pets.js 的 rest 先問）
  function here(w) { const D = w.day; if (w.phase === 'go') { const n = D.me && D.me.nest; if (!n) { w.phase = 'home'; set(w, 'stand', .4); return true; } w.phase = 'pat'; w.pat = 0; set(w, 'scr', 2.6); w.dir = (n.i - n.j) > (w.i - w.j) ? 1 : 0; return true; } if (w.phase === 'home') { arrive(w); return true; } set(w, 'sit', 3); return true; }
  const catFrame = w => w.sayT > 0 && !w.move && !w.path.length ? { act: w.act === 'sleep' ? 'sleep' : 'sit', f: 0, dir: w.dir } : null;

  // ---------- 小人 ----------
  function lay(w, s, kept) { w.nest = s; w.mv = null; w.path = []; w.todo = null; w.seat = w.bed = null; w.sit = false; w.hold = null; if (s.fid) w.group.set(s.fid + ':gear', w); w.i = s.i; w.j = s.j; w.z = s.z; w.dir = s.dir; w.act = 'nest'; w.st.act = ''; w.st.going = false; w.mph = 'nest'; w.over = .2; if (!kept) { w.T = 0; w.secs = 1; w.ph = 0; w.nest0 = s.id; } }
  function me(w, rnd) { const D = w.day;   // xiaodao-me.js 的 decide 先問這裡（每次事情做完）
    if (w.nest) { if (D.o.calm) { w.secs = 1e9; return; }
      if (w.mph === 'nest') { if (D.wake || w.T > 95) { D.wake = false; w.mph = 'woke'; w.T = 0; w.secs = 2.2; w.bubble = line(w, 'woke'); w.said = false; return; } w.secs = w.T + .3; return; }
      const c = w.nest.ent.find(e => D.reach.has(ck(...e)) && (!w.group.get(ck(...e)) || w.group.get(ck(...e)) === w)); if (!c) { w.T = 0; w.secs = .6; return; }
      w.last = w.nest.id; if (w.nest.fid) w.group.delete(w.nest.fid + ':gear'); w.nest = null; w.hold = null; w.over = 0; w.z = 0; w.base = c; w.i = c[0] + .5; w.j = c[1] + .5; w.dir = 0; w.act = 'stretch'; w.T = 0; w.secs = 2.5; w.mph = 'up'; w.idle = 1 + Math.floor(rnd() * 2); return; }
    // 起來以後：在旁邊晃一下，再挑另一個窩（只有一個就回同一個）
    const R = walkable(w), near = L => L.map(c => [R.get(ck(...c)), c]).filter(q => q[0]).sort((p, q) => p[0].length - q[0].length)[0];
    w.act = ''; w.T = 0; if (w.idle > 0) { w.idle--; const L = D.open.filter(c => R.has(ck(...c)) && Math.hypot(c[0] + .5 - w.i, c[1] + .5 - w.j) < 4 && !D.slots.some(s => s[0] && ck(...s[0]) === ck(...c))); if (L.length) { w.path = R.get(ck(...L[Math.floor(rnd() * L.length)])).slice(); w.secs = 3; return; } }
    const L = D.nests.filter(n => D.nests.length < 2 || n.id !== w.last).sort(() => rnd() - .5); for (const s of L) { const e = near(s.ent), g = s.fid && w.group.get(s.fid + ':gear'); if (!e || g && g !== w) continue; w.todo = { act: 'nest', spot: s, end: e[1] }; w.path = e[0].slice(); w.secs = 1; if (!w.path.length) lay(w, s); return; } w.secs = 2; }
  function walkable(w) { const from = w.base, D = w.day, back = new Map([[ck(...from), []]]), q = [from]; for (let k = 0; k < q.length; k++) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = [q[k][0] + u, q[k][1] + v], kk = ck(...c), o = w.group.get(kk); if (back.has(kk) || !D.reach.has(kk) || o && o !== w) continue; back.set(kk, back.get(ck(...q[k])).concat([[c[0] + .5, c[1] + .5]])); q.push(c); } return back; }
  function meFrame(w) { if (!w.nest) return null; const u = w.nest.use, up = w.mph === 'woke' || w.sayT > 0 && u !== 'box', k = u === 'box' || up ? 'floor' : 'curl', wear = w.wear, Q = root.XiaodaoPose, f = { act: k, f: 0, dir: w.nest.dir, step: 0, wear, zz: [], zb: 1, x: JSON.stringify(Q && (k === 'floor' ? Q.brief : Q.light)(wear) ? { towel: 1 } : {}) };
    if (w.nest.fid) { f.fk = f.fid = w.nest.fid; } if (k === 'curl' && !w.calm) { const s = w.nest.dir ? 1 : -1; [0, 1.2].forEach((d, n) => { const c = (w.ph + d) % 2.6; if (c < 2) f.zz.push([s * (9 + Math.floor(c * 2)) + (n ? 2 : -3), -22 - Math.floor(c * 6)]); }); } return f; }

  // ---------- 雇員 ----------
  const S = () => root.XiaodaoStaff;
  function staff(w, dt) { const D = w.day; if (w.dayK > 1 || !w.kind || w.seat) return false; if (D.o.calm) return true; if (w.sayT > 0) return false; const J = w.job;
    if (!J) { w.rest -= dt; if (w.rest > 0 || w.path.length) return false; const L = D.slots[w.dayK % 2].concat(D.slots[1 - w.dayK % 2]); for (const c of L) { if (!mineS(w, ck(...c))) continue; const p = pathS(w, c); if (!p) continue; w.pose = ''; w.path = p; w.job = { c, st: 'go', t: 0, n: 0 }; return !p.length ? (start(w), true) : false; } w.rest = 3; return false; }
    if (J.st === 'go') { if (w.path.length) return false; if (Math.floor(w.i) === J.c[0] && Math.floor(w.j) === J.c[1]) { start(w); return true; } w.job = null; w.rest = 1.5; return false; }
    w.ph += dt; J.t -= dt; if (J.t > 0 || D.boss.phase !== 'throne' && J.t > -12) return true; w.job = null; w.rest = 7 + (w.n % 4) * 2; w.n++; w.wait = .4; w.kind = w.kind === 'serve' ? 'fan' : 'serve'; if ((D.A.walkers || []).filter(q => q.kind).length > 1) { const o = D.A.walkers.find(q => q !== w && q.kind); if (o && o.job && o.kind === w.kind) w.kind = w.kind === 'serve' ? 'fan' : 'serve'; } return false; }
  function start(w) { w.job.st = 'do'; w.job.t = w.kind === 'serve' ? 8 : 14; w.path = []; w.pose = ''; w.dir = faceT(w.day, w); }
  const mineS = (w, k) => { const o = w.group.get(k); return !o || o === w; };
  function pathS(w, c) { const from = [Math.floor(w.i), Math.floor(w.j)], prev = new Map([[ck(...from), null]]), q = [from]; for (let k = 0; k < q.length; k++) { if (q[k][0] === c[0] && q[k][1] === c[1]) break; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = [q[k][0] + u, q[k][1] + v], kk = ck(...e); if (prev.has(kk) || !w.day.reach.has(kk) || !mineS(w, kk)) continue; prev.set(kk, q[k]); q.push(e); } } if (!prev.has(ck(...c))) return null; const out = []; let k = c; while (k && prev.get(ck(...k))) { out.unshift([k[0] + .5, k[1] + .5]); k = prev.get(ck(...k)); } return out; }
  function staffPx(w) { if (!w.job || w.dayK > 1 || w.dir > 1) return null; const f = w.dir === 1; if (w.kind === 'serve') return f ? PLATE2 : PLATE; if (w.job.st !== 'do') return (f ? FAN2 : FAN)[0]; return (f ? FAN2 : FAN)[w.day.o.calm ? 0 : Math.floor(w.ph * 2.6) % 2]; }

  // ---------- 點一下 ----------
  function talk(w) { if (w.boss) { w.sayT = 2.6; return line(w, w.key === 'cs' ? 'shop' : 'boss'); } if (w.me) { w.sayT = 3; w.said = true; return line(w, w.nest ? w.nest.use : 'up'); } w.sayT = 3; if (!(w.job && w.job.st === 'do')) { if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; } return line(w, w.job && w.job.st === 'do' ? w.kind : 'idle'); }

  // 門口掛的小木牌（貓臉）、合照的坐墊
  const BOARD = art(['...k.....k...', '..k.......k..', 'bbbbbbbbbbbbb', 'bccocccccoccb', 'bccooooooooc'.padEnd(12, 'c') + 'b', 'bcooeoooeooocb'.slice(0, 13), 'bcoooonooooccb'.slice(0, 13), 'bccoowwwoocccb'.slice(0, 13), 'bbbbbbbbbbbbb'], { k: '#5b4030', b: '#7a5538', c: '#f3e6c8', o: '#e0a058', e: '#3a2a20', n: '#c8605a', w: '#fff6e6' }, -6, 0);
  // 走到窩旁邊（xiaodao-me.js 的 arrive）
  function settle(w, s) { const g = s.fid && w.group.get(s.fid + ':gear'); if (g && g !== w) { w.todo = null; w.act = ''; w.T = 0; w.secs = .5; return; } lay(w, s); }
  root.XiaodaoCatday = { on, settle, join, cat, here, catFrame, me, lay, meFrame, staff, staffPx, talk, SAY, PHOTO, BOARD, CUSHION, line };
})(typeof window !== 'undefined' ? window : globalThis);
