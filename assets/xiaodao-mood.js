// 貓會理人（2026-12-25，跟著 MIRROR_ON）：寵物被小人摸到的反應、沒人摸的時候自己做的事、來陪坐。接在 xiaodao-pets.js 上面（要在它後面載）；沒給 life 就整支不動，跟原本一顆不差
//   摸貓三種反應看那天的心情：rub 瞇著眼往手上蹭、belly 翻肚子躺下（摸兩下以後伸手拍開）、off 站起來走開兩格坐下、背對著人舔毛。日期加貓的代號算出來，同一天都一樣；只有好看，不碰數值
//   狗把手搭上來（paw）、兔子轉過去用屁股對人（butt）
//   沒人摸：伸懶腰、跳上空的椅子踩一踩再睡、在窗邊睡、坐著看牆上某一點（stare）；小人坐著喝茶、滑手機的時候走過來坐在旁邊，被看一眼就走開（near）
//   減少動態效果（life.calm）：新動作都不開始，被摸只坐著眨眼
(function (root) {
  const P = root.XiaodaoPets, X = root.XiaodaoRules; if (!P || !P.kit) return;
  const { ART, rnd, claim, set, mine, edge, leave, glide, dirOf, pathTo, ck } = P.kit, KINDS = ['rub', 'belly', 'off'], HOUR = 3600e3;

  // ---------- 新的姿勢（格子圖跟 xiaodao-pets.js 同一套字，朝左前；背面的給 dir 2、3）----------
  const T = (A, f) => { const m = new Map(); A.g.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') m.set(x + ',' + y, [x, y, ch]); })); let L = f([...m.values()].map(q => q.slice())); const x0 = Math.min(0, ...L.map(q => q[0])), y0 = Math.min(0, ...L.map(q => q[1])), W = Math.max(...L.map(q => q[0])) - x0 + 1, H = Math.max(...L.map(q => q[1])) - y0 + 1, g = Array.from({ length: H }, () => Array(W).fill('.')); L.forEach(([x, y, ch]) => { g[y - y0][x - x0] = ch; }); return { cx: A.cx - x0, y: A.y, g: g.map(r => r.join('')) }; };   // 從現有的圖改：每顆 [x, y, 字]，後面的蓋掉前面的
  const C = ART.cat, head = q => q[1] < 7 && 'EHkWn'.includes(q[2]), shutE = q => q[2] === 'k' ? [q[0], q[1], 'e'] : q, move = (L, t, dx, dy) => L.filter(q => !t(q)).concat(L.filter(t).map(([x, y, ch]) => [x + dx, y + dy, ch])), cut = (L, list) => L.filter(q => !list.some(([x, y]) => x === q[0] && y === q[1]));
  C.rub0 = T(C.sit, L => L.map(shutE));
  C.rub1 = T(C.sit, L => move(L.map(shutE), head, -1, -1).concat([[2, 6, 'C'], [3, 6, 'B'], [4, 6, 'B'], [5, 6, 'B']]));   // 整顆頭往手上頂
  const ROLL = (a, b, eyes) => ({ cx: 8, y: 0, g: ['.E..E' + (a ? '..PP.....PP.....' : '.PP....PP.......'), 'EEHHEE' + (a ? '.PP.....PP.....' : '.PP....PP......'), 'HHHHHHBPB...BPB....'.slice(0, 19), 'HHHHHHBCBCCCBCBB...', 'H' + eyes + 'HH' + eyes + 'HCCCCCCCCCBB..', 'WWnWHHCCCCCCCCCBBTT', '.WWWBCCCCCCCCCBBB.T', '..BBBBBBBBBBBBBB.TT'].map(r => r.padEnd(19, '.')) });
  C.roll0 = ROLL(0, 0, 'e'); C.roll1 = ROLL(1, 0, 'e'); C.rollk = ROLL(0, 0, 'k');
  C.swat = T(ROLL(0, 0, 'k'), L => cut(L, [[6, 0], [7, 0], [6, 1], [7, 1], [8, 0], [8, 1]]).concat([[7, 1, 'B'], [7, 0, 'B'], [6, 0, 'B'], [6, -1, 'B'], [7, -1, 'B'], [5, -2, 'P'], [6, -2, 'P'], [5, -3, 'P'], [6, -3, 'P'], [8, 1, 'P']]));   // 一隻手伸長了往上拍
  const legs = [[2, 11], [2, 12], [2, 13], [1, 14], [2, 14], [4, 12], [4, 13], [4, 14], [5, 14], [3, 11]], body = L => cut(L.map(shutE), legs).concat([[3, 11, 'B'], [4, 11, 'B'], [5, 13, 'B']]);
  C.knead0 = T(C.sit, L => body(L).concat([[2, 11, 'C'], [2, 12, 'C'], [2, 13, 'C'], [1, 14, 'P'], [2, 14, 'P'], [4, 12, 'P'], [4, 13, 'P'], [3, 12, 'P']]));
  C.knead1 = T(C.sit, L => move(body(L), head, 0, 1).concat([[2, 11, 'C'], [2, 12, 'P'], [1, 12, 'P'], [4, 12, 'C'], [4, 13, 'C'], [4, 14, 'P'], [3, 14, 'P'], [5, 14, 'P']]));
  C.wash0 = T(C.sitback, L => move(L, q => q[1] < 7, -1, 1)); C.wash1 = T(C.sitback, L => move(L, q => q[1] < 7, -2, 2).concat([[1, 7, 'B'], [0, 8, 'B']]));   // 背面舔肩膀：頭歪過去、往下點
  C.stare0 = C.sitback; C.stare1 = T(C.sitback, L => cut(L, [[6, 0]]).concat([[7, 0, 'E']]));   // 耳朵動一下
  // 兔子的背面（屁股對人）：兩隻耳朵的後面、一顆圓圓的白尾巴，沒有眼睛；給 dir 2、3
  P.KIND.pr1.c.R = '#b3a294'; P.KIND.pr2.c.R = '#8d8791';   // R：尾巴外面那一圈，白尾巴才看得出是一顆球
  ART.rabbit.butt = { cx: 6, y: 0, g: ['..EE.EE......', '..EE.EE......', '..EE.EE......', '..EE.EE......', '..EE.EE......', '.HHHHHHH.....', '.HHHHHHHH....', '.HHHHHHHBB...', 'BBBRRRBBBBB..', 'BBRTTTRBBBBB.', 'BRTTTTTRBBBB.', 'BRTTTTTRBBBB.', 'BBRTTTRBBBBB.', '.PPRRRBBPPP..'].map((r, n) => n < 8 ? r : r.replace(/^(B+|\.PP)(R.*R)(B+)/, (m, a, b, c) => a + c.slice(0, 2) + b + c.slice(2))) };
  // 垂耳兔另外一張：兩隻耳朵深一階、從頭兩邊垂下來，頭和身體中間收窄，一倍大小才不會像一顆石頭
  P.KIND.pr2.c.V = '#625c69'; ART.rabbit.buttl = { cx: 6, y: 0, g: ['....HHHHH....', '..VVHHHHHVV..', '.VVVHHHHHVVV.', '.VVVHHHHHVVV.', '.VVV.HHH.VVV.', '.VVV.BBB.VVV.', '..V.BBBBB.V..', '..BBBRRRBBB..', '.BBBRTTTRBBB.', '.BBRTTTTTRBB.', '.BBRTTTTTRBB.', '.BBBRTTTRBBB.', '..PPPRRRPPP..'] };
  const paw = (A, x, y0, tip) => T(A, L => L.filter(q => !(q[0] <= x && q[1] >= y0)).concat(tip));
  // 搭手：手臂用身體的顏色（白手才不會跟白胸口糊在一起），手抬到小人膝蓋上，一上一下輕輕拍
  const reach = (x, y, n) => [[x, y], [x - 1, y], [x - 1, y - 1], [x - 2, y - 1], [x - 3, y - 1], [x - 3, y - 2], [x - 4, y - 2], [x - 5, y - 2 - n], [x - 5, y - 3 - n], [x - 6, y - 3 - n]].map(([a, b]) => [a, b, 'B']).concat([[x - 7, y - 3 - n, 'P'], [x - 8, y - 3 - n, 'P'], [x - 7, y - 4 - n, 'P'], [x - 8, y - 4 - n, 'P'], [x - 6, y - 4 - n, 'P']]);
  const low = (x, y, n) => [[x, y], [x - 1, y], [x - 1, y - 1], [x - 2, y - 1], [x - 2, y], [x - 3, y - 1], [x - 3, y], [x - 4, y - n], [x - 4, y - 1], [x - 5, y - n], [x - 5, y - 1]].map(([a, b]) => [a, b, 'B']).concat([[x - 6, y - n, 'P'], [x - 7, y - n, 'P'], [x - 6, y - 1 - n, 'P'], [x - 7, y - 1 - n, 'P']]);   // 小人在前面（背對鏡頭）：膝蓋在畫面上比較低，手平平伸過去
  const tl = n => ART.mutt.sitTails[n].flatMap(([x, y], i, a) => i < a.length - 1 ? [[x, y + 17, 'T'], [x + 1, y + 17, 'T']] : [[x, y + 17, 'T']]);
  [[reach, 'paw'], [low, 'pawb']].forEach(([to, nm]) => [0, 1].forEach(n => { ART.shiba[nm + n] = paw(ART.shiba.sit, 4, 13, [[4, 13, 'C'], [3, 13, 'C'], [4, 14, 'P'], [4, 15, 'P'], [4, 16, 'P'], [3, 16, 'P']].concat(to(4, 12, n)));
    ART.mutt[nm + n] = paw(ART.mutt.sit, 6, 14, [[6, 14, 'P'], [6, 15, 'P'], [6, 16, 'P'], [6, 17, 'P'], [5, 17, 'P']].concat(to(5, 13, n), tl(n * 2))); }));

  // ---------- 貓可以跳上去的椅子：坐面多高（從家具零件量的）；椅背朝鏡頭的不跳，跳上去也看不到 ----------
  const SEAT = { sofa1: 8, table4: 11.5, table13: 11, table3: 9.4, table16: 8.6, zs2: 8.4, cny4: 8.8, xmas18: 9.2, sofa2: 8, sofa11: 8.8, sofa3: 8, nd2: 8, cd2: 9, qixi19: 8, sofa10: 8.8, bf1: 10, sofa4: 8, sofa5: 8, valentine2: [11.6, 8, 11.6], valentine1: 9.4 }, US = { sofa2: [1], sofa11: [1], sofa3: [.95, 2.05], nd2: [.95, 2.05], cd2: [.95, 2.05], qixi19: [.95, 2.05], sofa10: [1.05, 2, 2.95], bf1: [1.05, 2, 2.95], sofa4: [1.08, 2.5, 3.92], sofa5: [1.08, 2.4], valentine2: [1.02, 2, 2.98], valentine1: r => [r ? 3.24 : .76] }, UV = { valentine1: 1.9 };   // 三人絨布沙發兩邊鼓、中間凹；半圓卡座趴在側邊的坐墊上（看得到的那邊，桌子在中間）
  const tfOf = (t, f, r) => { const [x0, y0] = t.at; return [(u, v) => [x0 + u, y0 + v], null, null, (u, v) => [x0 + v, y0 + (f.w - u)]][r]; }, rotOf = t => X.FURN[t.key].kind === 'one' ? 0 : (t.rot | 0) & 3;
  const napsOf = t => { const z = SEAT[t.key], f = X.FURN[t.key], r = f && rotOf(t); if (!z || !f || r === 1 || r === 2) return []; const tf = tfOf(t, f, r), v = UV[t.key] || (f.h > 1 ? 1.1 : .56), us = US[t.key] || [.5]; return (typeof us === 'function' ? us(r) : us).map((u, n) => { const [i, j] = tf(u, v); return { id: t.id + ':nap' + n, u, v, i, j, z: z[n] || z, tf, f, r, t }; }); };
  // 給 crew()：這一間能跳的位子。ent 從看得到的那兩面上去
  function naps(placed, free) { return placed.flatMap(t => napsOf(t).map(q => { const cell = (u, v) => q.tf(u, v).map(Math.floor), side = q.r ? -.5 : q.f.w + .5, ent = [cell(q.u, (t.key === 'sofa5' ? 2 : q.f.h) + .5), cell(q.u - 1, (t.key === 'sofa5' ? 2 : q.f.h) + .5), cell(q.u + 1, (t.key === 'sofa5' ? 2 : q.f.h) + .5), cell(side, .5), cell(side, 1.5)].filter(([a, b], n, L) => free(a, b) && L.findIndex(e => e[0] === a && e[1] === b) === n); return ent.length ? { id: q.id, lock: q.id, fid: t.id, kind: 'plat', nap: 1, for: 'cat', i: q.i, j: q.j, z: q.z, ent } : null; }).filter(Boolean)); }
  const fronts = t => napsOf(t).map(q => [q.id, [q.u, q.v, .3, q.z, q.z + 14]]);   // xiaodao-iso.js 算「椅子自己的扶手有沒有擋住牠」

  // ---------- 心情 ----------
  const dayOf = now => Math.floor((now / HOUR + 8) / 24), codeOf = w => [...String(w.t.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const moodOf = (id, key, now) => { const d = dayOf(now), c = codeOf({ t: { id } }) + P.KEYS.indexOf(key) * 131; return KINDS[Math.floor(X.hash(d % 997 + c * 3, c + d % 89) * 3) % 3]; };
  function join(w, life, old, list) {   // walker() 建好以後叫；old：重畫以前的那隻。沒有 life（平面圖、存圖、開關關著）：只把新姿勢換回坐著
    if (w.actT > 40 && !(life && old && old.md && old.md.k) || !life && /^(roll|stare|wash|knead|paw)$/.test(w.act)) sit(w, 2); if (!life) return;
    w.life = life; w.md = { k: '', t: 0, cool: 5 + rnd(w) * 16 }; w.naps = w.sp === 'cat' ? (list || []).filter(e => e.ent.some(([x, y]) => w.ok(ck(x, y)))) : [];
    if (w.spot && w.spot.nap && !w.move) { w.md.k = 'nap'; w.md.on = true; }   // 從平面圖切回來：已經在椅子上，不用再踩一次
    if (!old || !old.md) return; w.md.cool = old.md.cool; w.md.was = old.md.was;
    if (w.spot && w.spot.nap) { w.md.k = 'nap'; w.md.t = old.md.t; w.md.on = old.md.on; return; }
    if (old.md.k && old.md.k !== 'nap') { if (w.i === old.i && w.j === old.j && !w.path.length && ['stare', 'wash'].includes(old.md.k)) { Object.assign(w.md, old.md, { by: null }); return; } w.act = 'sit'; w.actT = 2; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; }   // 正在跟人互動：人是新建的，坐好重來
  }
  const folks = w => [...new Set(w.group.values())].filter(q => q.me), wants = (p, fid) => [p.todo && p.todo.spot, p.seat, p.duty && p.duty.s].some(s => s && s.fid === fid);
  const taken = (w, fid) => folks(w).some(p => wants(p, fid)) || !!w.group.get(fid + ':sit');
  const side = (w, p) => (p.i - p.j) - (w.i - w.j) > 0 ? 1 : 0, sit = (w, T2) => { w.act = 'sit'; w.ph = .3; w.actT = T2; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; };
  const done = (w, cool = 20 + rnd(w) * 24) => { const m = w.md; m.k = ''; m.by = null; m.walk = false; m.cool = cool; sit(w, 1.5 + rnd(w) * 2.5); };
  const calmDown = w => { const m = w.md; w.actT = Math.min(w.actT, 2); m.k = ''; m.by = null; m.walk = false; m.cool = Math.max(m.cool, 8); };
  // 走到 list 裡挑一格（free 沒人、不在前面矮牆邊）；k 到了以後要做的
  function walk(w, k, cells, o = {}) { const me = [Math.floor(w.i), Math.floor(w.j)], L = cells.filter(([x, y]) => w.ok(ck(x, y)) && !edge(w, x, y) && (mine(w, ck(x, y)))); for (const c of L.slice(0, 6)) { const same = c[0] === me[0] && c[1] === me[1], p = same ? [] : pathTo(w, c[0], c[1]); if (!same && (!p.length || p.length > (o.far || 14))) continue; w.path = p; w.hop = 0; w.goal = o.goal || null; Object.assign(w.md, { k, t: 0, walk: true, to: c }, o.set || {}); if (same) there(w); claim(w); return true; } return false; }
  // 走到了
  function there(w) { const m = w.md; m.walk = false; m.t = 0;
    if (m.k === 'nap') { if (w.goal) P.kit.enter(w); else done(w, 10); return; }
    if (m.k === 'sun') { m.k = ''; m.cool = 26 + rnd(w) * 24; set(w, 'sleep', 14 + rnd(w) * 12); return; }
    if (m.k === 'stare') { w.act = 'stare'; w.dir = m.dir; w.ph = 0; m.T = 7 + rnd(w) * 6; w.actT = 99; return; }
    if (m.k === 'wash') { w.act = 'wash'; w.ph = 0; m.T = 6 + rnd(w) * 4; w.actT = 99; const p = m.by; if (p) w.dir = dirOf(w.i - p.i, w.j - p.j); return; }   // 背對著人
    if (m.k === 'near') { const p = m.by; w.dir = p.dir < 2 ? p.dir : side(w, p) ? 0 : 1; w.act = 'sit'; w.ph = .3; w.actT = 99; m.T = 6 + rnd(w) * 5; m.seen = 0; } }
  const away = (w, p, n = 2) => w.cells.filter(([x, y]) => { const d = Math.hypot(x + .5 - p.i, y + .5 - p.j), e = Math.abs(x + .5 - w.i) + Math.abs(y + .5 - w.j); return e >= 1.5 && e < n + 1.5 && d > 2; }).sort((a, b) => { const s = ([x, y]) => Math.abs(Math.abs(x + .5 - w.i) + Math.abs(y + .5 - w.j) - n) * 3 + (dirOf(x + .5 - p.i, y + .5 - p.j) > 1 ? 0 : 1) + (Math.abs((x - y) - (p.i - p.j)) < 1.3 ? 3 : 0) + ((x * 7 + y * 3) % 5) * .1; return s(a) - s(b); });   // 走開兩格，不要剛好躲在人後面；差不多的話挑背面看得到的那邊

  // 沒人摸的時候（只有貓）：一次挑一件，做完隔一陣子
  function idle(w) {
    const m = w.md, r = w.room || { w: 8, h: 8 }, day = !w.life.night, W = w.life.wins || { N: [], W: [] }, L = [];
    const by = folks(w).filter(p => !p.bed && !p.path.length && !p.mv && (p.act === 'tea' || p.act === 'phone') && !(p.glance > 0)); if (by.length) L.push(['near', 5]);
    const nl = w.naps.filter(e => mine(w, e.lock) && !taken(w, e.fid)); if (nl.length) L.push(['nap', 4]); const sun = day ? W.N.flatMap(c => [[Math.floor(c + 1), 1], [Math.floor(c + 1), 0], [Math.floor(c), 1]]).concat(W.W.flatMap(c => [[1, Math.floor(c + 1)], [0, Math.floor(c + 1)], [1, Math.floor(c)]])) : []; if (sun.length) L.push(['sun', 2]);
    if (!w.life.open) L.push(['stare', 2]); L.push(['stretch', 1.6]); const all = L.filter(q => q[0] !== m.was); if (!all.length) { m.was = ''; return false; } let q = rnd(w) * all.reduce((a, b) => a + b[1], 0), k = all[0][0]; for (const [n, v] of all) { k = n; if ((q -= v) < 0) break; } m.was = k;   // 不連著做同一件
    const mix = A => A.map(c => [rnd(w), c]).sort((a, b) => a[0] - b[0]).map(c => c[1]);
    if (k === 'stretch') { m.cool = 14 + rnd(w) * 16; set(w, 'stretch', 1.9); return true; }
    if (k === 'nap') { for (const e of mix(nl)) if (walk(w, 'nap', mix(e.ent), { goal: e })) return true; return false; }
    if (k === 'sun') return walk(w, 'sun', mix(sun));
    if (k === 'stare') { const A = w.cells.filter(([x, y]) => y === 0 || x === 0), c = mix(A)[0]; return !!c && walk(w, 'stare', [c], { set: { dir: c[1] === 0 && (c[0] || rnd(w) < .5) ? 2 : 3 } }); }
    const p = by[Math.floor(rnd(w) * by.length)], fw = p.dir % 3 ? 1 : -1, A = w.cells.filter(([x, y]) => { const d = Math.hypot(x + .5 - p.i, y + .5 - p.j); return d > .95 && d < 2.1 && !(p.base[0] === x && p.base[1] === y); }).sort((a, b) => { const s = ([x, y]) => Math.hypot(x + .5 - p.i, y + .5 - p.j) + (((x + .5 - p.i) - (y + .5 - p.j)) * fw > 0 ? 0 : .7); return s(a) - s(b); }); return walk(w, 'near', A, { set: { by: p } }); }

  // 小人摸到了（xiaodao-me.js 蹲好的那一刻叫）
  function touch(w, p) { if (!w.md) return ''; const m = w.md, nap = w.act === 'sleep' && w.spot && !w.life.calm && root.XiaodaoPetuse; w.path = []; w.goal = null; w.dir = side(w, p); w.act = 'sit'; w.ph = .3; w.actT = 99; Object.assign(m, { t: 0, by: p, walk: false, k: w.life.calm ? 'calm' : w.spot ? 'rub' : w.sp === 'cat' ? moodOf(w.t.id, w.key, w.life.now()) : w.sp === 'rabbit' ? 'butt' : 'paw' }); if (m.k === 'butt') w.dir = side(w, p); if (nap) root.XiaodaoPetuse.wake(w); return m.k; }   // 睡在窩裡：先抬頭再坐起來
  const let_go = (p, s) => { if (p && p.act === 'pet') p.secs = Math.min(p.secs, p.T + s); };   // 小人把手收回去
  // 走到定點、要挑事情做的時候（rest() 第一行）：回 true 就是這裡接手
  function here(w) { const m = w.md; if (m.walk) { if (Math.floor(w.i) === m.to[0] && Math.floor(w.j) === m.to[1]) { there(w); return true; } calmDown(w); return false; } if (m.k || w.life.calm || w.sp !== 'cat' || m.cool > 0 || w.spot || folks(w).some(p => p.todo && p.todo.spot && p.todo.spot.pet === w)) return false; if (idle(w)) return true; m.cool = 6; return false; }
  // 每一格（tick() 開頭）：回 true 就不往下走
  function tick(w, dt) {
    const m = w.md; m.t += dt; if (m.k !== 'nap') m.cool -= dt; if (w.move) return false;
    if (w.spot && w.spot.kind === 'gear') { if (m.k !== 'rub' && m.k !== 'calm') return false; const p = m.by, on = p && p.act === 'pet' && folks(w).includes(p); claim(w); if (on) m.end = m.t; else if (m.t - (m.end || 0) > 1.4) { m.k = ''; m.by = null; m.cool = 20; if (w.spot.use === 'box') sit(w, 10); else { set(w, 'sleep', 14 + rnd(w) * 8); if (!w.life.calm && root.XiaodaoPetuse) root.XiaodaoPetuse.wake(w); } } return true; }   // 在窩裡被摸（2026-12-26）：坐起來蹭兩下，摸完接著睡
    if (w.spot) { if (!w.spot.nap) return false; m.walk = false;
      if (taken(w, w.spot.fid)) { m.k = 'nap'; const L = folks(w), no = new Set(L.flatMap(p => p.path.map(q => ck(Math.floor(q[0]), Math.floor(q[1]))).concat(p.todo && p.todo.end ? [ck(...p.todo.end)] : []))), e = w.spot.ent.filter(([x, y]) => w.ok(ck(x, y)) && mine(w, ck(x, y))).sort((a, b) => no.has(ck(...a)) - no.has(ck(...b)))[0]; w.sayT = 0; if (e) { w.spot.out = e; m.on = false; m.k = ''; m.cool = 16 + rnd(w) * 16; leave(w); } claim(w); return true; }   // 有人要坐：跳下來
      if (w.sayT > 0) return false; if (!m.on) { m.on = true; m.k = 'nap'; m.cool = 30 + rnd(w) * 20; if (!w.life.calm) { w.act = 'knead'; w.ph = 0; w.actT = 3; w.dir = w.dir % 3 ? 1 : 0; } }
      if (w.act === 'knead' && w.actT - dt <= 0) { set(w, 'sleep', 18 + rnd(w) * 20); claim(w); return true; }
      if (w.actT - dt <= 0 && !mine(w, ck(...w.spot.out))) { const e = w.spot.ent.find(([x, y]) => w.ok(ck(x, y)) && mine(w, ck(x, y))); if (e) w.spot.out = e; } return false; }   // 上來那格有人：換一邊下去
    if (m.k === 'nap' || m.on) { m.on = false; if (!m.walk) m.k = ''; }
    if (w.greet || w.sayT > 0) { if (m.k) calmDown(w); return false; }
    if (m.walk) { if (!w.path.length) { calmDown(w); return false; } if (w.goal && w.goal.nap && taken(w, w.goal.fid) || m.k === 'near' && !['tea', 'phone'].includes(m.by.act)) { w.path = w.path.slice(0, 1); w.goal = null; calmDown(w); } return false; }
    if (!m.k) { if (['roll', 'stare', 'wash', 'knead'].includes(w.act)) sit(w, 2); return false; }
    const p = m.by, on = p && p.act === 'pet' && folks(w).includes(p); claim(w);
    if (m.k === 'calm') { if (!on) done(w, 10); return true; }
    if (m.k === 'rub') { if (on) m.end = m.t; else if (m.t - (m.end || 0) > 1.4) done(w); return true; }
    if (m.k === 'belly') { if (m.t > .5) w.act = 'roll'; if (on && m.t < 3.35) p.low = 5; if (on && m.t > 3.7) { p.low = 0; let_go(p, .25); } if (!on && m.t < 3.35) m.t = Math.max(m.t, 4.3); if (m.t > 7) done(w); return true; }
    if (m.k === 'off') { if (m.t < 1.5) return true; if (m.t < 2) { w.act = 'stand'; return true; } let_go(p, .5); if (!p || !walk(w, 'wash', away(w, p), { far: 6 })) { if (p && m.t < 3) return true; m.k = 'wash'; there(w); } return true; }
    if (m.k === 'wash' || m.k === 'stare') { if (m.t > m.T) { m.by = null; done(w); } return true; }
    if (m.k === 'paw') { if (m.t > 2.2 && on) w.act = 'paw'; if (!on) { calmDown(w); set(w, 'happy', 2); return false; } return true; }
    if (m.k === 'butt') { if (m.t > 1.9) { w.act = 'sit'; if (p && w.dir < 2) w.dir = side(w, p) ? 3 : 2; } if (on) m.end = m.t; else if (m.t - (m.end || 0) > 2.5) done(w); return true; }
    if (m.k === 'near') { if (!p || !folks(w).includes(p) || p.path.length || p.mv || !['tea', 'phone'].includes(p.act)) { done(w); return true; }
      if (!m.seen && m.t > m.T) { m.seen = m.t; p.glance = 2.2; if (!p.seat && p.dir < 2) p.dir = side(p, w); }   // 小人低頭看牠一眼
      if (m.seen && m.t > m.seen + 1.1) { if (!walk(w, 'wash', away(w, p, 3), { far: 8 })) { m.k = 'wash'; there(w); } } return true; }
    return true;
  }
  // 現在這一張；回 null 用原本的
  function frame(w) { const m = w.md, a = w.act, q = w.ph; if (w.move || w.path.length || w.sayT > 0) return null; const d2 = w.dir % 3 ? 1 : 0;
    if (a === 'knead') return { act: 'knead' + Math.floor(q / .34) % 2, f: 0, dir: d2 }; if (a === 'stare') return { act: q % 2.9 < .16 || q % 7 > 3.5 && q % 7 < 3.66 ? 'stare1' : 'stare0', f: 0, dir: w.dir };
    if (a === 'wash') { const f = q % 3.4 < 2.5 ? Math.floor(q * 3) % 2 : 0; return w.dir > 1 ? { act: 'wash' + f, f: 0, dir: w.dir } : { act: 'lick', f, dir: w.dir }; }
    if (a === 'roll') { const t = m.t; return { act: t > 3.35 && t < 4.3 ? Math.floor((t - 3.35) / .16) % 2 ? 'rollk' : 'swat' : t >= 4.3 ? 'rollk' : Math.floor(t / .52) % 2 ? 'roll1' : 'roll0', f: 0, dir: d2 }; }
    if (a === 'paw') return { act: (m.by && m.by.dir > 1 ? 'pawb' : 'paw') + (m.t % 1.5 < .75 ? 0 : 1), f: 0, dir: d2 };
    if (m.k === 'rub') { if (m.t < .3) return { act: 'sit', f: 0, dir: d2 }; const p = m.by, T2 = p && p.act === 'pet' ? p.T % 2.6 : 9, up = T2 > .3 && T2 < .72 || T2 > .98 && T2 < 1.6; return { act: up ? 'rub1' : 'rub0', f: 0, dir: d2 }; }
    if (m.k === 'butt' && m.t > 1.9) return { act: P.KIND[w.key].lop ? 'buttl' : 'butt', f: 0, dir: w.dir > 1 ? w.dir : 3 };
    return null; }
  const onSeat = (pets, fid) => (pets || []).some(p => p.spot && p.spot.nap && p.spot.fid === fid);

  root.XiaodaoMood = { naps, fronts, moodOf, join, touch, here, tick, frame, onSeat, SEAT };
})(typeof window !== 'undefined' ? window : globalThis);
