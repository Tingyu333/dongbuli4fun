// 我的小島：進得去、出不來的被爐（kt1，2026-12-26，開關 KOTATSU_ON）。家具本身在 xiaodao-iso.js 的 HM.kt1，這支只管坐進去的人
//   三個樣子（stage）：0 坐著、1 趴在桌上、2 整個人縮進去只剩頭。坐在靠牆那兩邊的看得到臉；靠鏡頭那兩邊本來是背影，縮進去的時候在被子裡轉一圈，換成臉朝外
//   小人和雇員的身體是同一種尺寸（35 排、第 11 排是肩膀），所以拿他們站著的那一張來剪：剪掉桌子以下、手重新擺、縮進去就補一塊鼓起來的被子
//   純畫面：不進存檔、不送後端、不碰錢
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), memo = new Map(), mix = (a, b, t) => { const id = a + b + t; let v = memo.get(id); if (!v) { const p = hex(a), q = hex(b); memo.set(id, v = '#' + p.map((w, i) => Math.round(w + (q[i] - w) * t).toString(16).padStart(2, '0')).join('')); } return v; }, sh = (c, d) => mix(c, d > 0 ? '#ffffff' : '#1a1420', Math.abs(d)), lum = c => { const [r, g, b] = hex(c); return r * .3 + g * .59 + b * .11; };
  const KT = () => root.XiaodaoIso.KT;

  // ---------- 一張像素紙（u 往負的方向是桌子那邊；(0, 0) 是坐的那一點）----------
  function pad() { const m = new Map(), key = (x, y) => (y + 200) * 512 + x + 200, P = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c) m.set(key(x, y), [x, y, c]); }, has = (x, y) => m.has(key(x, y)), get = (x, y) => m.get(key(x, y));
    const ink = (f, no) => { const add = new Map(); m.forEach(([x, y, c]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (!has(x + a, y + b) && !(no && no(x + a, y + b))) add.set(key(x + a, y + b), [x + a, y + b, f(c)]); })); add.forEach(q => P(...q)); };
    return { m, P, has, get, ink, del: (x, y) => m.delete(key(x, y)), list: () => [...m.values()] }; }
  const dark = c => lum(c) > 200 ? mix(c, '#6e5140', .5) : sh(c, -.45);
  // 一條手臂：兩節，粗兩顆，外面描一圈
  function limb(Q, pts, col, hand) { const q = pad(); for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), st = Math.abs(b[1] - a[1]) >= Math.abs(b[0] - a[0]); for (let i = 0; i <= n; i++) { const x = Math.round(a[0] + (b[0] - a[0]) * i / n), y = Math.round(a[1] + (b[1] - a[1]) * i / n); for (let w = 0; w < 3; w++) q.P(st ? x + w - 1 : x, st ? y : y + w - 1, w === 0 ? sh(col, .12) : w === 2 ? sh(col, -.14) : col); } }
    const e = pts[pts.length - 1]; if (hand) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (!(a === 0 && b === 0 || a === 0 && b === 2)) q.P(e[0] - a, e[1] + b - 1, b === 2 ? hand.k : a === 1 && !b ? hand.l : hand.b); q.ink(dark); q.list().forEach(p => Q.P(...p)); }
  // 鼓起來的一塊被子：橢圓，花樣照棉被的，上緣一圈布邊
  //   o.soft 上半邊只深一點，不描黑邊，看起來還是同一床被子；o.hem 下緣一圈布邊
  function mound(Q, c, cx, cy, rx, ry, cut, o = {}) { const K = KT().pal(c), q = pad(); for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const a = (x - cx) / (rx + .3), b = (y - cy) / (ry + .3), d = a * a + b * b; if (d > 1 || cut && cut(x, y)) continue; const l = -a * .5 - b * .75, col = KT().quilt(c, x + 40, y + 41 + (o.r | 0)); q.P(x, y, o.hem && b > .1 && d > .62 ? b > .75 ? sh(K.hem, -.2) : K.hem : l > .5 ? sh(col, .14) : l < -.42 ? sh(col, -.15) : col); } if (o.soft) { const add = new Map(); q.m.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { if (!q.has(x + a, y + b) && !(cut && cut(x + a, y + b))) add.set((x + a) + ',' + (y + b), [x + a, y + b]); })); add.forEach(([x, y]) => q.P(x, y, sh(K.q, y > cy ? -.5 : -.24))); } else q.ink(() => sh(K.q, -.5), cut); q.list().forEach(p => Q.P(...p)); }

  // ---------- 剪一位 ----------
  // who：{ px 站著正面、bk 站著背面（[[x, y, 顏色]]，腳底 y = 0）, K 膚色 { b, l, k }, eyes 眼睛在第幾排 [上, 下], shut 可不可以閉眼 }
  //   side：'back' 靠牆那兩邊（看得到臉）、'front' 靠鏡頭那兩邊；t：桌子在畫面的左邊 -1、右邊 1；stage、f（第幾格）、c 棉被顏色
  const TB = (x, y) => y < -12.2 - x * .5;   // 靠鏡頭那兩邊看過去，桌面和桌沿在這條線上面
  const EDGE = u => u > 2 ? 0 : -3.4 + .5 * u, AT = { back: -.05, front: 2.06 };
  function sit(who, side, t, stage, f, c) {
    const Q = pad(), back = side === 'front', out = stage === 2 || !back, src = out ? who.px : who.bk, edge = new Set(src.slice(0, src.edge || 0).map(q => q[2])), L = src.map(([x, y, q]) => [x * -(out && back ? -t : t), y, q]), cut = back ? () => false : (u, y) => y > EDGE(u), K = who.K;
    const at = new Map(L.map(q => [q[0] + ',' + q[1], q[2]])), hairC = who.plush ? new Set() : new Set(L.filter(q => q[1] < -30).map(q => q[2])), pickS = S => { const n = new Map(); for (let y = -20; y < -15; y++) for (let x = 4; x < 9; x++) { const k = (a, b) => (x * S + a) + ',' + (y + b), q = at.get(k(0, 0)); if (!q || hairC.has(q) || edge.has(q) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => at.has(k(a, b)))) continue; n.set(q, (n.get(q) || 0) + 1); } return [...n].sort((p, q) => q[1] - p[1]).map(q => q[0])[0] || null; }, slv0 = pickS(1), slv2 = pickS(-1) || slv0 || K.b, slv = slv0 || slv2, HEAD = r => r <= 11;
    const put = (test, du, dy, clip) => L.forEach(([u, y, q]) => { const r = y + 34; if (!test(r, u)) return; const v = y + (typeof dy === 'function' ? dy(r) : dy), x = u + (typeof du === 'function' ? du(r) : du); if (!cut(x, v) && !(clip && clip(x, v))) Q.P(x, v, q); });
    const shut = (du, dy) => { if (!who.shut) return; const [a, b] = who.eyes, EC = lum(K.b) < 150 ? '#2f1f20' : '#472e30'; [5, 6, 9, 10].forEach(k => { for (let r = a; r <= b; r++) { const x = k - 8 + du, y = r - 34 + dy; if (!cut(x, y) && Q.has(x, y)) Q.P(x, y, r === b ? EC : K.b); } }); };
    // 瞇著眼（上面那排蓋掉）、臉頰紅一點
    const doze = (du, dy) => { const [a, b] = who.eyes, sk = new Set([K.b, K.l, K.k]), red = mix(K.b, '#e0655a', .42); if (who.shut) [5, 6, 9, 10].forEach(k => { const x = k - 8 + du, y = a - 34 + dy; if (!cut(x, y) && Q.has(x, y)) Q.P(x, y, K.b); }); [4, 5, 10, 11].forEach(k => { const x = k - 8 + du, y = b + 1 - 34 + dy, q = Q.get(x, y); if (q && sk.has(q[2])) Q.P(x, y, red); }); };
    // 棉被的邊拉到下巴：臉兩旁高一點、中間剛好蓋住下巴，最上面一圈米白的布邊；y0 是下巴那一排、dn 往下蓋幾排
    const snug = (cx, y0, w, dn) => { const P1 = KT().pal(c), q = pad(), top = x => { const d = Math.abs(x - cx); return y0 - (d > 7 ? 1 : d > 5 ? 3 : d > 4 ? 1 : 0); }; for (let x = cx - w; x <= cx + w; x++) { const d = Math.abs(x - cx), bot = y0 + dn - (d > w - 1 ? 3 : d > w - 3 ? 1 : 0); for (let y = top(x) + (d === w ? 1 : 0); y <= bot; y++) { if (cut(x, y)) continue; const n = y - top(x), col = KT().quilt(c, x + 40, y + 42); q.P(x, y, n < 2 ? n ? sh(P1.hem, -.12) : P1.hem : x < cx - w + 3 ? sh(col, .12) : x > cx + w - 3 || y === bot ? sh(col, -.16) : col); } } q.ink(() => sh(P1.q, -.45), (x, y) => cut(x, y) || y < top(x) + 1 && Math.abs(x - cx) < 6); q.list().forEach(e => Q.P(...e)); };
    const pillow = (cx, y0, w) => { const z = KT().pal(c).zab; [w - 1, w, w - 1].forEach((n, k) => { for (let x = cx - n; x <= cx + n; x++) Q.P(x, y0 + k, k === 2 || Math.abs(x - cx) === n ? sh(z, -.4) : k ? z : sh(z, .18)); }); };
    const torso = (r, u) => r >= 11 && r <= 22 && Math.abs(u) <= (r < 15 ? 6 : 3);
    if (f < 0) { mound(Q, c, back ? -1 : 1, back ? -6 : -5, 8 - (f === -2 ? 1 : 0), 4 + (f === -2 ? 1 : 0), back ? TB : cut, { soft: back }); return Q.list(); }   // 在被子裡轉身：只看到一團在動
    const lap = () => mound(Q, c, 2, -1, 8, 4, cut, { r: 2 });   // 被子蓋到腰
    if (!back) {
      if (stage === 0) { put(torso, 0, 13); lap(); limb(Q, [[-5, -8], [-7, -4]], slv2, K); if (f !== 2) limb(Q, [[5, -9], [4, -5], [-1, -3]], slv, K); put(HEAD, f === 1 ? -1 : 0, 13 + (f === 1 ? 1 : 0)); if (f === 1) shut(-1, 14); if (f === 2) { limb(Q, [[5, -8], [4, -5], [0, -8]], slv, K); [[-3, -10], [-2, -10], [-3, -9], [-2, -9]].forEach(([a, b], k) => Q.P(a, b, k === 0 ? '#ffc27a' : '#f0963a')); } }
      else if (stage === 1) { put(torso, 1, 15); lap(); limb(Q, [[6, -6], [5, -2], [0, -2]], slv, null); limb(Q, [[-6, -7], [-8, -4], [-2, -2]], slv2, null); put(HEAD, -1, 19 + (f ? 1 : 0)); shut(-1, 19 + (f ? 1 : 0)); limb(Q, [[2, -1], [-4, -2]], slv, K); }
else { mound(Q, c, 1, -5, 8, 5, cut); put(r => r <= 10, 0, 18 + (f ? 1 : 0)); doze(0, 18 + (f ? 1 : 0)); if (f) shut(0, 19); snug(0, -5, 8, 6); } }
    else {
      if (stage < 2) { const z = KT().pal(c).zab; [[-7, 7, -.0], [-8, 8, .0], [-8, 8, .16], [-7, 7, -.12], [-5, 5, -.3]].forEach(([a, b, q], n) => { for (let x = a; x <= b; x++) Q.P(x + 1, n, Math.abs(x) === b ? sh(z, -.45) : n === 4 ? sh(z, -.45) : q ? sh(z, q) : z); }); }   // 屁股底下的坐墊
      if (stage === 0) { put((r, u) => r > 10 && r <= 18 && (Math.abs(u) <= 3 || r <= 14) && r <= 16, 1, 19); put(r => r <= 10, f === 1 ? 0 : 1, 19 + (f === 1 ? 1 : 0)); }
      else if (stage === 1) { const b = r => -Math.round((22 - r) / 5); put((r, u) => r > 10 && r <= 18 && (Math.abs(u) <= 3 || r <= 14) && r <= 16, b, 19); put(r => r <= 10, -2, 23 + (f ? 1 : 0)); }
      else { mound(Q, c, -1, -8, 7, 4, TB, { soft: 1 }); pillow(0, 1, 8); put(r => r <= 10, 0, 19 + (f ? 1 : 0)); doze(0, 19 + (f ? 1 : 0)); if (f) shut(0, 20); snug(0, -4, 8, 5); } }
    return Q.list();
  }
  const cache = new Map();
  function px(kind, d, dir, stage, f, c) {   // kind 'me'（d：{ who, wear }）或 'staff'（d：{ key, c }）；dir 坐的方向 0～3
    const back = dir > 1, t = dir === 0 || dir === 3 ? -1 : 1, id = [kind, kind === 'me' ? JSON.stringify([d.who, d.wear]) : d.key + d.c, dir, stage, f, c].join('|'); let o = cache.get(id); if (o) return o;
    // 臉朝鏡頭的那一張：臉朝左還是朝右要跟縮進去以後一樣；翻面交給 sit()
    const fd = back ? dir === 2 ? 0 : 1 : dir, bd = dir; let who;
    if (kind === 'me') { const A = root.XiaodaoAvatar, w = Object.assign({}, d.who, d.who.acc ? { acc: Object.assign({}, d.who.acc, { hand: null, bag: null }) } : null); if (w.acc) { delete w.acc.hand; delete w.acc.bag; } who = { px: A.pixels(w, d.wear, { dir: fd, step: 0 }), bk: back ? A.pixels(w, d.wear, { dir: bd, step: 0 }) : null, eyes: [5, 6], shut: !(w.acc && w.acc.glass), plush: JSON.stringify(d.wear || 0).includes('plush'), K: root.XiaodaoStaff.skinOf(w.skin) }; }
    else { const S = root.XiaodaoStaff, f0 = X.FURN[d.key], col = f0.colors[d.c] || f0.colors[0]; who = { px: S.pixels(d.key, d.c, { dir: fd, step: 0, pose: 'off' }), bk: back ? S.pixels(d.key, d.c, { dir: bd, step: 0, pose: 'off' }) : null, eyes: [6, 7], shut: true, K: S.skinOf(col.skin || '#f2cfae') }; }
    const T = back ? t : t; o = sit(who, back ? 'front' : 'back', T, stage, f, c).map(([u, y, q]) => [u * -T, y, q, 0]); if (cache.size > 400) cache.clear(); cache.set(id, o); return o;
  }

  // ---------- 四邊的位子（不管家具轉哪個方向，四邊都一樣）----------
  // s0、s1 靠牆那兩邊（看得到臉）、s2、s3 靠鏡頭那兩邊。每個位子一把鎖（foot 裡的 ['kt代號', 家具]），所以不會兩個人坐同一邊
  const SIDES = [[1, AT.back, 0, [[0, -1], [1, -1], [-1, 0], [2, 0]]], [AT.back, 1, 1, [[-1, 0], [-1, 1], [0, -1], [0, 2]]], [1, AT.front, 2, [[0, 2], [1, 2], [-1, 1], [2, 1]]], [AT.front, 1, 3, [[2, 0], [2, 1], [1, -1], [1, 2]]]];
  const seats = t => SIDES.map(([a, b, dir, E], n) => ({ id: t.id + ':s' + n, fid: t.id, kind: 'seat', one: false, i: t.at[0] + a, j: t.at[1] + b, u: a, v: b, dir, own: 1, pop: 1, kt: 1, c: t.c | 0, back: dir > 1, foot: [['kt' + n, t.id]], ent: E.map(([x, y]) => [t.at[0] + x, t.at[1] + y]) }));
  const free = (w, s) => { const o = w.group.get(s.foot[0].join()); return !o || o === w; };

  // ---------- 坐多久變成什麼樣子 ----------
  const T1 = 26, T2 = 70, TURN = .45, HEADS = 2, hourOf = now => Math.floor((now / 36e5 + 8) % 24), monthOf = now => new Date(now + 288e5).getUTCMonth() + 1, cold = now => { const m = monthOf(now); return m > 10 || m < 4; }, hot = now => { const m = monthOf(now); return m > 4 && m < 10; };
  const stageOf = T => T < T1 ? 0 : T < T2 ? 1 : 2, preOf = h => h >= 5 && h < 12 ? 0 : h >= 12 && h < 17 ? T1 + 4 : T2 + TURN + 1;   // 一打開房間就已經在裡面的：早上坐著、下午趴著、晚上只剩頭
  // 同一張被爐現在坐著誰：看四個位子的鎖在誰手上。每個人自己記 hd：從什麼時候開始只剩頭
  const sat = (g, fid) => [0, 1, 2, 3].map(n => g.get('kt' + n + ',' + fid)).filter(o => o && (o.ktIn ? o.kt : o.seat && o.seat.kt && o.sit && o.st.kt)).map(o => ({ w: o, K: o.ktIn ? o.kt : o.st.kt }));
  // 最多兩個人同時只剩頭，其他人趴著；一次只有一個人在被子裡轉。靠牆那兩邊不用轉，直接滑下去
  function stageAt(w, K, s, T) { if (T < T1) { K.hd = null; return 0; } if (K.hd != null) return 2; if (T < T2) return 1;
    const L = sat(w.group, s.fid).filter(e => e.K !== K && e.K.hd != null); if (L.length >= HEADS || L.some(e => e.w.ph - e.K.hd < TURN + .3)) return 1; K.hd = w.ph - (K.pre > T2 ? 9 : 0); return 2; }
  function look(w, K, s, T, calm) { const st = stageAt(w, K, s, T), ph = w.ph, talk = w.sayT > 0; K.now = st; let f = 0; if (calm) return [st, 0]; if (st === 2 && s.back && ph - K.hd < TURN) return [2, Math.floor((ph - K.hd) * 9) % 2 ? -2 : -1]; const q = (ph + s.dir * 2.7) % 11; if (st === 0) f = talk ? 0 : q > 9.4 ? 1 : q > 4.6 && q < 6.6 ? 2 : 0; else if (st === 1) f = talk ? 0 : Math.floor((ph + s.dir) * .55) % 2; else f = talk || q < 5 ? 0 : 1; return [st, f]; }
  const TALL = [29, 23, 21];
  // 小人：w.st.kt 記從什麼時候開始坐（重畫房間會跟著走）
  const mineK = (w, rnd) => { const s = w.seat; let k = w.st.kt; if (!k || k.id !== s.id) { k = w.st.kt = { id: s.id, t0: w.ph, pre: 0, end: 480 + (rnd ? rnd() : .5) * 300 }; } return k; }, timeK = w => { const k = mineK(w); return w.ph - k.t0 + k.pre; };
  // 坐著的時候每次要想下一件事就先問這裡：回 true 繼續待著（再五分鐘）
  function stay(w, rnd) { const s = w.seat, k = mineK(w, rnd); if (w.want && w.want.fid !== s.fid) { w.st.kt = null; return false; } if (timeK(w) > k.end) { w.st.kt = null; w.st.ktOff = w.now() + 15e4; return false; } w.act = 'tea'; w.st.act = 'tea'; w.st.going = false; if (w.st.sitAt == null) w.st.sitAt = w.now(); w.sit = true; w.T = 0; w.secs = 3; return true; }
  // 走過去坐：冬天很常，夏天偶爾。先挑看得到臉的那兩邊
  function lure(w, L, rnd) { if (w.bed || w.seat || w.guest || (w.st.ktOff || 0) > w.now() || !w.st.hi || w.st.sleepy) return null; const S = L.filter(s => s.kt); return S.length && rnd() < (cold(w.now()) ? .4 : .08) ? S[Math.min(S.length - 1, Math.floor(rnd() * S.length))] : null; }
  const best = (w, L) => { const K = L.filter(s => s.kt); if (!K.length) return L; if ((w.st.ktOff || 0) > w.now()) return L.filter(s => !s.kt); const b = K.filter(s => !s.back); return b.length ? L.filter(s => !s.kt || !s.back) : L; };
  const Z4 = (st, ph) => { const o = [], c = ph % 2.9; [c].forEach((q, n) => { if (q >= 0 && q < 2.1) o.push([6 + Math.round(q * 2) - n, -(st === 1 ? 20 : 16) - Math.floor(q * 5)]); }); return o; };
  function frame(w, o) { const T = timeK(w), s = w.seat, [st, f] = look(w, mineK(w), s, T, w.calm); o.px = px('me', { who: w.who, wear: o.wear }, s.dir, st, f, s.c); o.act = ''; o.sit = false; o.step = 0; o.zz = !w.calm && !(w.sayT > 0) && f === 1 && st === 2 ? Z4(st, w.ph) : []; w.ktY = TALL[st]; }

  // ---------- 雇員：下午走過來收杯子，然後也坐進去；晚上第二位來叫他回去上班 ----------
  function join(A, o) {
    const list = (o.placed || []).filter(t => t.key === 'kt1'); if (A.day || !root.XiaodaoStaff) return null; const kp = o.keep, now = o.now, calm = !!o.calm;
    const at = (w, s) => { w.i = s.i; w.j = s.j; w.dir = s.dir; w.path = []; w.pose = ''; w.poseT = 0; }, lock = w => { w.claims.forEach(kk => { if (w.group.get(kk) === w) w.group.delete(kk); }); w.claims = [w.kt.s.foot[0].join()]; w.claims.forEach(kk => w.group.set(kk, w)); };
    const all = () => list.flatMap(seats), openS = w => { const S = all().filter(s => free(w, s)); return S.sort((a, b) => a.back - b.back); }, h0 = hourOf(now()), max = h => h >= 5 && h < 14 ? 0 : h >= 18 || h < 5 ? 2 : 1, okW = w => !w.lent && !w.day && !w.seat && !/^st[4]$/.test('') && w.key;
    A.walkers.forEach(w => { const q = kp && kp.get(w.t.id); if (!q || !q.kt || q.key !== w.key) return; const s = all().find(e => e.id === q.kt.s.id && Math.abs(e.i - q.kt.s.i) + Math.abs(e.j - q.kt.s.j) < .01); if (!s || !free(w, s)) return; if (q.kt.ph !== 'in') return; w.kt = Object.assign({}, q.kt, { s }); w.ph = q.ph; w.sayT = q.sayT; w.ktIn = true; at(w, s); lock(w); });
    const cd = list.length && cold(now());   // 一打開房間：照現在幾點，該在裡面的已經在裡面（小人的程式晚一點才載好，所以分開看）
    if (o.was && o.was.seat && o.was.seat.kt && !(A.me || []).some(w => w.guest)) { const me = (A.me || [])[0], q = me && me.S.seats.find(e => e.id === o.was.seat.id), c = q && free(me, q) && q.ent.find(e => me.free(...e)); if (c) { Object.assign(me, { base: c, seat: q, i: q.i, j: q.j, dir: q.dir, path: [], sit: true, act: 'tea', secs: 3, ph: o.was.ph, hold: q.foot.slice() }); Object.assign(me.st, { hi: true, act: 'tea', sitAt: now(), kt: Object.assign({}, o.was.st.kt) }); root.XiaodaoMe.kit.claim(me); } }   // 停電（重新建一間黑的）：本來坐在裡面的照樣坐著
    if (o.freshMe && cd) { const me = (A.me || []).find(w => !w.guest && !w.day), M = root.XiaodaoMe; if (me && !me.kept && !me.bed && !(h0 < 7) && !me.duo) { const s = openS(me)[0], c = s && s.ent.find(e => me.free(...e) && !(me.group.get(e.join()) && me.group.get(e.join()) !== me)); if (s && c) { const q = me.S.seats.find(e => e.id === s.id); if (q) { me.base = c; me.seat = q; me.i = q.i; me.j = q.j; me.dir = q.dir; me.path = []; me.sit = true; me.st.hi = true; me.st.act = me.act = 'tea'; me.st.sitAt = now(); me.secs = 3; me.hold = q.foot.slice(); me.st.kt = { id: q.id, t0: me.ph, pre: preOf(h0), end: preOf(h0) + 480 }; M.kit.claim(me); } } } }
    if (o.fresh && cd) { const n = h0 >= 5 && h0 < 15 ? 0 : h0 >= 19 || h0 < 5 ? 2 : 1; A.walkers.filter(w => okW(w) && !w.kt).slice(0, n).forEach((w, k) => { const s = openS(w)[0]; if (!s || k && A.guest) return; w.kt = { s, ph: 'in', t: 0, pre: Math.max(T1 + 4, preOf(h0)) + k, n: k, r: 1 }; w.ktIn = true; at(w, s); lock(w); }); }
    let wait = o.fresh ? 5 : 2.5;
    const route = (w, s) => { const g = [Math.floor(w.i), Math.floor(w.j)], B = new Map([[g.join(), null]]), q = [g], own = c => { const e = w.group.get(c.join()); return !e || e === w; }; for (let k = 0; k < q.length; k++) { if (s.ent.some(e => e[0] === q[k][0] && e[1] === q[k][1])) { const p = []; let c = q[k]; while (B.get(c.join())) { p.unshift([c[0] + .5, c[1] + .5]); c = B.get(c.join()); } return p; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = [q[k][0] + a, q[k][1] + b]; if (!B.has(c.join()) && o.grid.free(...c) && own(c)) { B.set(c.join(), q[k]); q.push(c); } } } return null; };
    return { list,
      tick(dt) { if (!list.length) return; wait -= dt; if (wait > 0) return; wait = 1.5; const on = A.walkers.filter(w => w.kt); if (on.length >= max(hourOf(now())) || on.some(w => w.kt.ph !== 'in') || !all().some(s => (A.me || []).some(m => m.seat && m.seat.id === s.id && m.sit)) && !on.length) return;   // 有人坐著才有杯子可以收
        for (const w of A.walkers) { if (!okW(w) || w.kt || w.sayT > 0 || w.goSeat) continue; for (const s of openS(w)) { const p = route(w, s); if (!p) continue; w.kt = { s, ph: 'go', t: 0, pre: 0, n: on.length, tries: 0 }; w.pose = ''; w.path = p; w.wait = 9; return; } } },
      step(w, dt) { const K = w.kt; if (!K) return false; K.t += dt;
        if (K.ph === 'in') { w.ph += dt; if (w.sayT > 0) w.sayT -= dt; lock(w); if (!K.r && K.t > 2.2) { K.r = 1; w.bubble = SAY.staffIn[K.n ? 1 : 0]; w.said = false; } return true; }
        if (!all().some(s => s.id === K.s.id) || !free(w, K.s) || K.t > 45) { w.kt = null; return false; }
        if (K.ph === 'go') { if (w.path.length || w.sayT > 0) return false; const c = [Math.floor(w.i), Math.floor(w.j)]; if (K.s.ent.some(e => e[0] === c[0] && e[1] === c[1])) { K.ph = 'cup'; K.t = 0; w.i = c[0] + .5; w.j = c[1] + .5; const a = K.s.fid && list.find(t => t.id === K.s.fid), dx = a.at[0] + 1 - w.i, dy = a.at[1] + 1 - w.j; w.dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 0 : 2; w.bubble = SAY.staffCome[K.n ? 1 : 0]; w.said = false; } else { const p = ++K.tries < 6 && route(w, K.s); if (p && p.length) { w.path = p; w.wait = 9; } else w.kt = null; } return false; }
        w.wait = 2; if (K.t > (calm ? 1 : 3.6) && !(w.sayT > 0)) { K.ph = 'in'; K.t = 0; w.ph = 0; w.ktIn = true; at(w, K.s); lock(w); return true; } return false; } };
  }
  function staffFrame(w, night, calm) { const K = w.kt, T = K.t + K.pre, [st, f] = look(w, K, K.s, T, calm); w.ktY = TALL[st]; return { px: px('staff', { key: w.key, c: w.c }, K.s.dir, st, f, K.s.c), fk: K.s.id, fid: K.s.fid, zz: !calm && !(w.sayT > 0) && f === 1 && st === 2 ? Z4(st, w.ph) : [], wear: null }; }

  // ---------- 寵物：從靠鏡頭那個角探出頭，尾巴從右邊那個角露出來 ----------
  const petSpot = t => ({ at: [t.at[0] + 1.9, t.at[1] + 1.9], tl: [t.at[0] + 1.86, t.at[1] + .3], c: t.c | 0 }), petOn = now => { const h = hourOf(now); return h >= 11 || h < 5; };
  // 回 [畫在寵物後面的, 畫在前面的]：後面鼓起來的被子和尾巴、頭頂蓋著一點布邊
  function petPx(w, iso, a, b, tail) { const S = w.spot, Q = pad(), t = w.ph, K = KT().pal(S.c), wig = t < .7 ? Math.floor(t * 9) % 2 : 0; mound(Q, S.c, 0, -6, 7 - wig, 4 + wig, (x, y) => y > 0 || y < Math.abs(x) * .5 - 13, { r: 4, soft: 1 }); const on = n => w.group.has('kt' + n + ',' + S.fid), side = !on(0) && !on(3) ? 1 : !on(1) && !on(2) ? -1 : 0, [x0, y0] = (side < 0 ? iso(S.tl[0] - 1.56, S.tl[1] + 1.56, 0) : iso(S.tl[0], S.tl[1], 0)).map(Math.round), [B, ink] = tail, q = Math.sin(t * 1.6), up = t < 1 ? 0 : q > .55 ? 3 : q > -.3 ? 2 : 1, T = pad();
    if (t > .8 && side) { if (w.sp === 'rabbit') { for (let y = -3; y <= 1; y++) for (let x = 0; x < 5; x++) if (Math.hypot(x - 2, y + 1) < 2.6) T.P(x, y, B); } else { for (let k = 0; k < 6; k++) { const y = -(k >> 1) + 1; T.P(k, y, B); T.P(k, y - 1, B); } for (let k = 0; k < up + 3; k++) { const x = 6 + (k < 2 ? 0 : up > 2 && k > 3 ? -1 : k > 2 ? 1 : 0), y = -1 - k; T.P(x, y, B); T.P(x + 1, y, B); } } T.ink(() => ink, x => x < 0); T.list().forEach(([x, y, c]) => Q.P(x0 + x * side - a, y0 + y - b, c)); }   // 右邊有坐人，尾巴就從左邊出來；兩邊都有人就收在裡面（不然像那個人的尾巴）
    void K; return Q.list(); }

  // ---------- 句子（底稿 docs/plans/jiayuan/kotatsu-copy.md；| 是先從這裡換行）----------
  const SAY = {
    me: [['再五分鐘。|剛剛那個不算', '我只是路過，|坐一下就走', '橘子剝好了。|誰去丟皮', '面紙在那邊。|差一點點就拿得到'],
      ['桌子涼涼的。|另外半邊臉等一下換', '有人敲門。|我用喊的請他進來', '我有在聽，|眼睛閉著比較專心', '手機在響。|響完我再看是誰'],
      ['我起來了。|（沒有起來）', '再五分鐘。|這次是真的五分鐘', '拖鞋少一隻。|等春天再找', '在想晚餐要吃什麼。|想好了再想誰去煮', '脖子以下，|今天都休息']],
    hot: ['熱，|可是不想動', '沒有插電。|現在它是一張很厚的桌子', '冷氣開十八度，|這樣剛好', '棉被五月就該收了。|要收的人得先站起來'],
    host: ['要走了喔？|我就不起來送了', '外套掛那邊。|對，我下巴指的那邊', '杯子在廚房。|你比較靠近廚房'],
    guest: ['我本來只是|來借一支螺絲起子', '我鞋子都朝外擺好了。|隨時可以走', '下一班船幾點？|那班不用等我', '這個橘子很甜。|我帶來的那袋先不要拿出來'], guestHot: ['你家冷氣好強。|難怪沒有人要出來'],
    staffCome: ['杯子我收走喔', '我來叫他|回去上班'], staffIn: ['我坐一下，|杯子等一下再收', '他說再五分鐘。|我坐著等他'],
    staff: ['有一杯還沒喝完，|我等', '我有站起來過。|腳麻，又坐回來了', '他說他去拿橘子。|他沒有動'], staffHot: ['冰塊拿來了。|放桌上，我先坐'],
    pet: ['（再五分鐘）', '（裡面腳太多，我出來透氣）', '（尾巴放外面，散熱）'], tap: ['橘子皮疊得比橘子高，籃子快看不到了', '溫度開在「弱」，沒有人敢碰「強」', '棉被裡找到一支遙控器，是隔壁的'] };
  const DUO = [[['g', '幾點了'], ['h', '時鐘在你後面'], ['g', '要轉頭，算了']], [['h', '再五分鐘去煮晚餐'], ['g', '你剛剛也這樣說'], ['h', '剛剛說的是午餐']], [['g', '橘子剩一顆'], ['h', '拿了就要去補'], ['g', '我不餓']], [['g', '門是不是沒關'], ['h', '有風嗎'], ['g', '有'], ['h', '那就是沒關']]];
  const turnL = (w, k, L) => { const N = w.ktN || (w.ktN = {}); N[k] = ((N[k] == null ? -1 : N[k]) + 1) % L.length; return L[N[k]]; };   // 照順序輪
  function say(w) { const now = w.now(), H = hot(now), T = mineK(w).now | 0; w.ktS = (w.ktS | 0) + 1; w.sayT = 3; w.said = true; if (w.guest) return H && w.ktS % 3 === 0 ? turnL(w, 'gh', SAY.guestHot) : turnL(w, 'g', SAY.guest); if (H && w.ktS % 2) return turnL(w, 'hot', SAY.hot); if (w.duo && w.ktS % 2 === 0) return turnL(w, 'host', SAY.host); return turnL(w, 'm' + T, SAY.me[T]); }
  function staffSay(w, now) { w.sayT = 3; w.ktS = (w.ktS | 0) + 1; const L = SAY.staff; return hot(now) && w.ktS % 2 ? turnL(w, 'sh', SAY.staffHot) : w.kt.n && w.ktS % 3 === 1 ? SAY.staffIn[1] : turnL(w, 's', L); }
  const hello = rnd => SAY.guest[Math.min(SAY.guest.length - 1, Math.floor(rnd() * SAY.guest.length))];   // 朋友剛坐進去講的
  let tapN = -1; const tap = now => { const L = SAY.tap.filter(t => !(hot(now) && t.startsWith('溫度'))); return L[tapN = (tapN + 1) % L.length]; };   // 夏天不講溫度
  root.XiaodaoKotatsu = { px, sit, AT, seats, free, stay, lure, best, frame, stageOf, timeK, join, staffFrame, staffSay, hello, petSpot, petOn, petPx, say, tap, SAY, DUO, T1, T2, TURN, sat, cold, hot, on: false };
})(typeof window !== 'undefined' ? window : globalThis);
