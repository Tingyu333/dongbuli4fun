// 我的小島・家門口放鞭炮（2026-12-25，跟著 NEWYEAR_ON、MIRROR_ON）：除夕晚上和初一，自己的小人站在院子裡，點一下鞭炮就蹲下點火、跑開、摀耳朵；鞭炮一節一節炸開、冒煙、地上多紅紙屑
//   只有好看：不要錢、不給錢、不存檔，一天可以放很多次。沒有聲音。沒照過鏡子的人看不到小人，鞭炮自己炸
//   閃光只有鞭炮旁邊一小圈、慢慢暗下去，一節隔 0.42 秒（一秒最多兩次多），不會整個畫面閃。減少動態效果（calm）：不閃、不跑、不飛，只有冒煙和紙屑
//   畫在家門口那張圖上面另一塊小畫布（跟客人一樣用「半顆」畫，小人才跟門差不多高）。手機上小人太小的時候（家很大），放的時候把這一角拉近
(function (root) {
  'use strict';
  const RED = '#c8432f', RL = '#dc6250', RD = '#a8322a', GOLD = '#d4a83c', GL = '#f0d27a', BITS = [RL, RED, RL, '#f0a59a', RED, GL, RD];
  const Z = 4, H = 2, VW = 150, VH = 104, UP = 66, GAP = .42;   // 一倍的一顆畫 Z 顆；小人一顆畫 H 顆；這塊多寬多高（一倍）、鞭炮正下方上面留多高；一節隔幾秒
  // 每一階站哪裡（從鞭炮正下方算，一倍的顆數）：s 平常站的、l 蹲下點火的、r 跑過去躲的；d 點火時朝哪（0 左前、1 右前）
  const AT = { 1: { s: [14, 11], l: [8, 6], r: [34, 0], d: 0 }, 2: { s: [12, 18], l: [8, 6], r: [10, 29], d: 0 }, 3: { s: [-3, 16], l: [-8, 6], r: [-40, 3], d: 1 }, 4: { s: [13, 3], l: [8, 6], r: [30, -5], d: 0 }, 5: { s: [18, 14], l: [10, 6], r: [44, 3], d: 0 }, 6: { s: [14, 12], l: [8, 6], r: [39, 0], d: 0 }, 10: { s: [-11, 4], l: [-8, 6], r: [-25, 15], d: 1 } };
  AT[7] = AT[8] = AT[9] = AT[6];
  const SAY = {   // 小人講的。eve 除夕、day 初一、done 放完；none 沒有小人的時候（放完的紙條）
    eve: ['先說好，|我點完就跑', '這串我掛了三次，|才掛成直的', '等一下會很吵。|想像一下'],
    day: ['新年第一件事，|跑', '昨天的還在耳朵裡', '門口越紅越好，|先不要掃'],
    done: ['好，再一串', '跑得比去年快了一點', '地上這些不是垃圾，|是成果', '耳朵還在，|就是有點遠'],
    none: ['鞭炮放完了・門口只剩煙', '紅紙屑飛了一地・初五再掃', '沒有人點，它自己先響了・去照個鏡子，就有人可以跑了'],
  };
  // 旁邊的店貓、坐洗部的狗：放的時候眼睛瞇緊（畫在 xiaodao-door.js 的 guest() 上面，座標跟那邊一樣是「半顆」）。wipe 先蓋掉的 [i, j, 寬, 高]、ink 瞇緊的那幾顆、eye 本來眼睛在哪（拿來確定沒被別的東西擋住，也順便拿顏色）、skin 臉的顏色從哪拿
  const SQ = { cat: { wipe: [[-5, -19, 3, 3], [2, -19, 3, 3]], ink: [[-5, -19], [-4, -18], [-5, -17], [4, -19], [3, -18], [4, -17]], eye: [-4, -18], skin: [0, -20] }, dog: { wipe: [[-4, -18, 2, 2], [2, -18, 2, 2]], ink: [[-4, -19], [-3, -18], [-4, -17], [3, -19], [2, -18], [3, -17]], eye: [-3, -17], skin: [0, -20] } };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = t => Math.max(0, Math.min(1, t));

  // o：{ guests 旁邊坐著誰（xiaodao-door.js 回的 guests）、cv 家門口那張、at 掛在哪（xiaodao-door.js 回的 bang）、lv、who、wear（沒照過鏡子給 null）、night、calm、day、say(字, 有沒有小人) }
  function create(o) {
    const A = AT[o.lv] || AT[6], B = o.at, X0 = B.fx - VW / 2, Y0 = B.fy - UP, box = document.createElement('div'), cv = document.createElement('canvas'), x = cv.getContext('2d'), n = B.n, me = !!(o.who && root.XiaodaoAvatar);
    cv.width = VW * Z; cv.height = VH * Z; cv.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated'; box.style.cssText = 'position:absolute;pointer-events:none;overflow:hidden;transform-origin:0 0;z-index:2'; box.setAttribute('aria-hidden', 'true'); box.appendChild(cv);
    const S = { st: 'idle', t: 0, pos: A.s.slice(), dir: A.d, act: '', ph: 0, left: n, hang: 1, fuse: 0, pops: [], bits: [], smoke: [], scr: (o.keep && o.keep.scr) || [], glow: 0, next: 0, rest: 5, said: (o.keep && o.keep.said) || {}, near: 0 }; let raf = 0, tm = 0, last = 0, on = false, geo = null, zoom = 1;
    const rnd = (a, b) => a + Math.random() * (b - a), sp = new Map();
    const bottom = () => B.b - Y0 + 5 + S.left * 2;   // 這串現在最下面在哪（這塊的一倍座標）
    const bx = B.a - X0, gx = VW / 2, gy = UP;
    // 店貓、狗瞇眼：在這塊裡面的跟著一起畫，太遠的另外貼一小張在原地
    const sq = (o.guests || []).filter(g => SQ[g.k]).map(g => { const a = Math.round((g.r[0] + 6) * 2) / 2, b = Math.round((g.r[1] + 17) * 2) / 2, q = { g: SQ[g.k], a, b, c: null }; if (a - 3 < X0 || a + 3 > X0 + VW || b - 10 < Y0 || b - 8 > Y0 + VH) { q.c = document.createElement('canvas'); q.c.width = 12 * H; q.c.height = 4 * H; q.c.style.cssText = 'position:absolute;pointer-events:none;image-rendering:pixelated;z-index:2;display:none'; q.c.setAttribute('aria-hidden', 'true'); } return q; });
    function tint(q) { const k = o.cv.width / o.at.W, g = o.cv.getContext('2d'), at = ([i, j]) => { const d = g.getImageData(Math.floor((q.a + i / 2 + .25) * k), Math.floor((q.b + j / 2 + .25) * k), 1, 1).data; return [d[0], d[1], d[2]]; }, e = at(q.g.eye), f = at(q.g.skin), l = v => v[0] * .3 + v[1] * .6 + v[2] * .1; return l(f) - l(e) > 50 ? [`rgb(${f})`, `rgb(${e})`] : null; }
    function squint() { const v = S.st === 'pop' || S.st === 'done' && S.t < .7 || S.st === 'fuse' && S.t > .3; sq.forEach(q => { if (v && !q.on) q.col = tint(q); q.on = v; if (q.c) q.c.style.display = v && q.col ? 'block' : 'none'; if (!v || !q.col) return; const g = q.c ? q.c.getContext('2d') : x, u = q.c ? H : Z / 2, ox = q.c ? 6 * H : (q.a - X0) * Z, oy = q.c ? 20 * H : (q.b - Y0) * Z; if (q.c) g.clearRect(0, 0, q.c.width, q.c.height);
      g.fillStyle = q.col[0]; q.g.wipe.forEach(([i, j, w, h]) => g.fillRect(ox + i * u, oy + j * u, w * u, h * u)); g.fillStyle = q.col[1]; q.g.ink.forEach(([i, j]) => g.fillRect(ox + i * u, oy + j * u, u, u)); }); }
    // 小人：畫好的存起來；晚上蓋一層夜色，鞭炮亮的時候不跟著閃
    function man(opt) { const k = JSON.stringify(opt); if (sp.has(k)) return sp.get(k); const c = document.createElement('canvas'); c.width = 48 * H; c.height = 52 * H; const g = c.getContext('2d'); root.XiaodaoAvatar.pixels(o.who, o.wear, opt).forEach(([a, b, q]) => { g.fillStyle = q; g.fillRect((a + 24) * H, (b + 48) * H, H, H); }); if (o.night) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,22,58,.3)'; g.fillRect(0, 0, c.width, c.height); } sp.set(k, c); return c; }
    const P = (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a * 2) * Z / 2, Math.round(b * 2) * Z / 2, w * Z, h * Z); };
    const dim = c => { if (!o.night) return c; const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), m = [16, 22, 58]; return '#' + v.map((q, i) => Math.round(q * .62 + m[i] * .38).toString(16).padStart(2, '0')).join(''); };
    function crackers() {   // 跟 xiaodao-newyear.js 同一種畫法，只畫剩下的幾排；放完剩一小段焦黑的繩子
      const a = bx, b = B.b - Y0 - Math.round((1 - S.hang) * 6), D = dim; if (S.hang <= 0) return; x.globalAlpha = S.hang;
      if (!S.left) { P(a, b + 1, D('#6b4a3a'), 1, 3); P(a, b + 4, D('#2e2622')); P(a - 1, b + 2, D(RD)); x.globalAlpha = 1; return; }
      P(a, b + 1, D('#6b4a3a')); P(a - 2, b + 2, D(GOLD), 5, 1); P(a - 2, b + 3, D(RED), 5, 2); P(a - 2, b + 3, D(RL), 2, 1);
      for (let k = 0; k < S.left; k++) { const y = b + 5 + k * 2, f = k % 2; P(a, y, D('#7a2a20'), 1, 2); P(a - 2, y + f, D(RL), 2, 1); P(a - 2, y + 1 - f, D(RED)); P(a + 1, y + 1 - f, D(RED), 2, 1); P(a + 2, y + f, D(RD)); if (k % 3 === 1) { P(a - 2, y + f, D(GL)); P(a + 2, y + 1 - f, D(GOLD)); } }
      if (S.left === n) { P(a - 1, b + 5 + n * 2, D(RD), 3, 1); P(a, b + 6 + n * 2, D(GOLD), 1, S.fuse > .5 ? 1 : 2); } x.globalAlpha = 1; }
    function pop() {   // 炸一節
      S.left--; const y = bottom() + 1; if (!o.calm) { S.pops.push({ y, t: 0, r: rnd(0, 6) }); S.glow = 1; }
      for (let k = 0; k < 9; k++) { const ex = gx + rnd(-1, 1) * rnd(3, 25), ey = gy + rnd(-2, 8), c = BITS[Math.floor(rnd(0, BITS.length))], w = Math.random() < .3 ? 1.5 : 1; if (o.calm) land(ex, ey, c, w); else S.bits.push({ x: bx, y, ex, ey, h: rnd(5, 15), t: -rnd(0, .08), d: rnd(.5, .95), c, w }); }
      for (let k = 0; k < 4; k++) S.smoke.push({ x: bx + rnd(-4, 4), y: y + rnd(-2, 3), v: rnd(5, 9), dx: rnd(-2.5, 3.5), t: 0, d: rnd(1.6, 2.8), s: rnd(2, 4) }); }
    const land = (a, b, c, w) => { S.scr.push([a, b, c, w]); if (S.scr.length > 320) S.scr.splice(0, S.scr.length - 320); };
    // 走路、跑：直直過去，朝走的方向
    function go(to, v, dt) { const dx = to[0] - S.pos[0], dy = to[1] - S.pos[1], d = Math.hypot(dx, dy); if (d < .01) return true; S.dir = dy >= -Math.abs(dx) * .35 ? dx < 0 ? 0 : 1 : dx < 0 ? 3 : 2; const s = Math.min(d, v * dt); S.pos[0] += dx / d * s; S.pos[1] += dy / d * s; S.ph += dt * v / 22; return s >= d; }
    const set = st => { S.st = st; S.t = 0; }, face = () => { S.dir = S.pos[0] > 0 ? 0 : 1; };
    const L = (k, i) => { const q = SAY[k], m = S.said[k] = S.said[k] == null ? 0 : S.said[k] + 1; return q[m % q.length]; };
    function step(dt) {
      S.t += dt; const walk = !o.calm;
      if (S.st === 'idle') { S.act = ''; if (me && walk && o.day != null && (S.rest -= dt) < 0) { S.rest = rnd(9, 15); set('gong'); } }
      else if (S.st === 'gong') { S.act = 'gong'; if (S.t > 2.2) { S.act = ''; set('idle'); } }
      else if (S.st === 'to') { S.act = ''; if (!walk || go(A.l, 24, dt)) { S.pos = (walk ? A.l : A.r).slice(); S.dir = A.d; set(walk ? 'light' : 'fuse'); if (!walk) face(); } }
      else if (S.st === 'light') { S.act = 'pet'; if (S.t > .7) S.fuse = Math.max(S.fuse, .01); if (S.t > 1.15) set('run'); }
      else if (S.st === 'run') { S.act = ''; if (go(A.r, 46, dt)) { face(); set('fuse'); } }
      else if (S.st === 'fuse') { S.act = me ? 'ears' : ''; if (S.t > .55) { set('pop'); S.next = 0; } }
      else if (S.st === 'pop') { S.act = me ? 'ears' : ''; if ((S.next -= dt) <= 0) { if (S.left > 0) { pop(); S.next = GAP; } else set('done'); } }
      else if (S.st === 'done') { if (S.t > .9) S.act = ''; if (S.t > 1.3 && !S.told) { S.told = true; const k = me ? 'done' : 'none'; o.say(L(k), me); } if (S.t > (me ? 4 : 2.4)) { S.told = false; S.near = 0; set('back'); } }
      else if (S.st === 'back') { S.act = ''; if (!me || !walk || go(A.s, 24, dt)) { S.pos = A.s.slice(); S.dir = A.d; S.hang = 0; S.left = n; S.fuse = 0; set('new'); } }
      else if (S.st === 'new') { S.hang = o.calm ? 1 : clamp(S.t / .5); if (S.hang >= 1) { S.rest = 4; set('idle'); } }
      if (S.fuse) S.fuse += dt; S.glow = Math.max(0, S.glow - dt / .4);
      S.pops = S.pops.filter(p => (p.t += dt) < .2); S.smoke = S.smoke.filter(p => (p.t += dt) < p.d); S.bits = S.bits.filter(p => { p.t += dt; if (p.t < p.d) return true; land(p.ex, p.ey, p.c, p.w); return false; });
    }
    function draw() {
      x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
      if (zoom > 1.01) { const k = o.cv.width / o.at.W; x.drawImage(o.cv, X0 * k, Y0 * k, VW * k, VH * k, 0, 0, cv.width, cv.height); }
      squint(); S.scr.forEach(([a, b, c, w]) => P(a, b, dim(c), w, .5));
      if (S.glow > 0) { const gyy = bottom() + 1, r = 17, e = S.glow * S.glow, g = x.createRadialGradient(bx * Z, gyy * Z, 0, bx * Z, gyy * Z, r * Z); g.addColorStop(0, `rgba(255,206,130,${(o.night ? .34 : .26) * e})`); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.fillRect((bx - r) * Z, (gyy - r) * Z, r * 2 * Z, r * 2 * Z); }
      const body = () => { if (!me) return; const a = gx + S.pos[0], b = gy + S.pos[1], walking = S.st === 'to' || S.st === 'run' || S.st === 'back', opt = { dir: S.dir, step: walking && !o.calm ? [0, 1, 0, 3][Math.floor(S.ph * 6) % 4] : 0 };
        if (S.act) { const f = root.XiaodaoAvatar.actF(S.act, S.t, o.calm); if (f != null) { opt.act = S.act; opt.f = f; if (S.act === 'pet') { opt.h = 3; opt.low = 1; } } }
        x.fillStyle = 'rgba(30,36,40,.24)'; [[-3, 6], [-4, 8], [-3, 6]].forEach(([u, w], v) => x.fillRect((a + u) * Z, (b - .5 + v * .5) * Z, w * Z, Z / 2)); x.drawImage(man(opt), Math.round((a * Z - 24 * H) / 2) * 2, Math.round((b * Z - 48 * H) / 2) * 2);
        if (S.act === 'pet') { const m = S.dir ? 1 : -1, hx = a + 7 * m, hy = b - 5.5; for (let k = 0; k < 5; k++) P(hx + m * k * .5, hy - k * .5, dim('#b3703a'), .5, .5); P(hx + m * 2.5, hy - 2.5, '#ff9a4a', .5, .5); } };   // 拿一支線香
      const front = S.pos[1] > 0; if (!front) body(); crackers(); if (front) body();
      if (S.fuse && S.left === n) { const y = bottom() + 2, k = Math.floor(S.fuse * 9); P(bx, y, '#fff0c0'); if (!o.calm) [[1, -1], [-1, 0], [1, 1], [-1, -1]].forEach(([u, v], i) => { if ((i + k) % 3 === 0) P(bx + u, y + v, '#f6b24a', .5, .5); }); }
      S.pops.forEach(p => { const r = p.t < .1 ? 3 : 4.5; if (p.t < .1) P(bx - 1, p.y - 1, '#fff0c0', 3, 3); for (let k = 0; k < 7; k++) { const q = p.r + k * .9; P(bx + Math.cos(q) * r, p.y + Math.sin(q) * r * .85, k % 2 ? '#ffd98a' : '#f6a44a', p.t < .1 ? 1 : .5, p.t < .1 ? 1 : .5); } });
      S.smoke.forEach((p, k) => { const u = p.t / p.d, s = p.s * (1 + u), a = p.x + p.dx * p.t, b = p.y - p.v * p.t; x.globalAlpha = Math.round((1 - u) * (o.night ? 5 : 7)) / 10; const c = o.night ? '#a4abc2' : k % 3 ? '#f4f2ee' : '#d9d5cf'; P(a - s / 2, b - s / 2, c, s, s * .7); P(a - s / 2 + .5, b - s / 2 - .5, c, Math.max(.5, s - 1), .5); P(a - s / 2 + .5, b + s * .2, c, Math.max(.5, s - 1), .5); x.globalAlpha = 1; });
      S.bits.forEach(p => { if (p.t < 0) return; const u = p.t / p.d; P(lerp(p.x, p.ex, u), lerp(p.y, p.ey, u * u) - Math.sin(u * Math.PI) * p.h * (1 - u * .4), p.c, Math.floor(p.t * 14) % 2 ? p.w : .5, .5); });
    }
    const busy = () => S.st !== 'idle' || S.bits.length || S.smoke.length;
    function frame(now) { raf = 0; if (!on) return; const dt = last ? Math.min(.12, (now - last) / 1000) : .03; last = now; step(dt); look(); draw(); loop(); }
    function loop() { if (!on || raf || tm) return; const act = busy(); if (!act && (o.calm || !me)) { last = 0; return; } tm = setTimeout(() => { tm = 0; raf = requestAnimationFrame(frame); }, act ? 62 : 400); }   // 沒事的時候一秒只畫兩次多（等下一次作揖）
    // 位置、拉近：院子在螢幕上太小（家大、手機窄）就放大到小人約 38px 高，放完再縮回去
    function look() { if (!geo) return; const big = Math.min(3.4, 1.9 / geo.k), want = S.near && big > 1.4 ? big : 1; if (Math.abs(want - zoom) < .01) { if (zoom !== want) zoom = want; } else zoom = o.calm ? want : lerp(zoom, want, .22); if (Math.abs(want - zoom) < .02) zoom = want;
      const w = VW * geo.k, h = VH * geo.k, l0 = geo.l + X0 * geo.k, t0 = geo.t + Y0 * geo.k, u = clamp((zoom - 1) / .5), W = w * zoom, HH = h * zoom, l1 = Math.max(6, lerp(l0, (geo.W - W) / 2, u)), t1 = Math.max(6, Math.min(geo.H - HH - 6, t0 + h / 2 - HH / 2));
      box.style.width = w + 'px'; box.style.height = h + 'px'; box.style.left = (zoom > 1 ? l1 : l0) + 'px'; box.style.top = (zoom > 1 ? t1 : t0) + 'px'; box.style.transform = zoom > 1 ? `scale(${zoom})` : ''; box.style.boxShadow = u ? `0 0 0 ${2 / zoom}px ${o.night ? '#6a6072' : 'rgb(var(--wabi-bg))'},0 ${6 / zoom}px ${18 / zoom}px rgb(0 0 0 / ${.28 * u})` : ''; box.style.borderRadius = u ? 8 / zoom + 'px' : ''; box.style.zIndex = u ? 6 : 2;
      sq.forEach(q => { if (!q.c) return; if (!q.c.parentNode && box.parentNode) box.parentNode.appendChild(q.c); q.c.style.width = 6 * geo.k + 'px'; q.c.style.height = 2 * geo.k + 'px'; q.c.style.left = geo.l + (q.a - 3) * geo.k + 'px'; q.c.style.top = geo.t + (q.b - 10) * geo.k + 'px'; }); }
    return {
      el: box, key: o.key, S,
      place(g) { geo = g; look(); draw(); },   // g：{ k 一倍的一顆在螢幕上幾 px、l、t 家門口那張圖在框裡的位置、W、H 框多大 }
      run(v) { v = !!v; if (v === on) return; on = v; last = 0; if (!on) { cancelAnimationFrame(raf); clearTimeout(tm); raf = tm = 0; } else loop(); },
      hit(px, py, k) { const g = Math.max(2, 11 / k), a = px - B.a, b = py - (B.b + 4 + n), c = px - B.fx - S.pos[0], d = py - B.fy - S.pos[1], cr = Math.abs(a) < 4 + g && Math.abs(b) < n + 5 + g / 2, m = me && Math.abs(c) < 5 + g / 2 && d < 3 && d > -23; return cr && m ? Math.abs(a) <= Math.abs(c) ? 'bang' : 'me' : cr ? 'bang' : m ? 'me' : null; },   // 靠很近的時候看點在誰那邊
      pt: k => k === 'me' ? [B.fx + S.pos[0], B.fy + S.pos[1] - 10] : [B.a, B.b + 8 + n],
      busy: () => S.st !== 'idle' && S.st !== 'gong',
      tap(k) { if (S.st !== 'idle' && S.st !== 'gong') return; if (k === 'me') { S.rest = 8; set('gong'); o.say(L(o.day < 0 ? 'eve' : 'day'), true); } else { S.near = 1; S.act = ''; if (me) set('to'); else { S.fuse = .01; set('fuse'); S.t = -.6; } } loop(); if (tm && on) { clearTimeout(tm); tm = 0; raf = raf || requestAnimationFrame(frame); } },
      step, draw, off() { on = false; cancelAnimationFrame(raf); clearTimeout(tm); box.remove(); sq.forEach(q => q.c && q.c.remove()); return { scr: S.scr, said: S.said }; },
    };
  }
  root.XiaodaoBang = { create, AT, SAY };
})(typeof window !== 'undefined' ? window : this);
