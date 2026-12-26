// 寵物用品 13 件（2026-12-26，還沒開放，開關跟寵物同一個 PETS_ON／PETS_OPEN）：窩、碗、貓砂屋、紙箱、兔子圍欄、推車……規則裡 petgear: 1 的那些
// 地上的用 xiaodao-iso.js 的「捏塑」（sculpt）畫：先寫形狀（1 格＝12、高度 1＝1 顆，+Y 是正面），四個方向自動對；寵物窩在裡面時，前面那一段擋得到牠（sc）
// 掛牆的（pg11 照片牆、pg12 貓走道）照牆的斜度一顆一顆點；flat 是平面圖那張從正上方看的小圖
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, F = X.FURN, DEF = {}, FLAT = {}, pic = {}, PIC = {};
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), H = Math.hypot;
  const cap = (x, y, z, a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = cl(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return H(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r; };   // 兩點之間一根圓條
  const cyl = (x, y, z, cx, cy, r, z0, z1) => Math.max(H(x - cx, y - cy) - r, z - z1, z0 - z);
  const paw = (u, v, r) => H(u, v - .5 * r) < 1.15 * r || [[-1.5, -.7], [0, -1.5], [1.5, -.7]].some(([p, q]) => H(u - p * r, v - q * r) < .62 * r);   // 腳印：一塊肉墊、三個趾頭
  function build(k, c, K) {
    if (!DEF[k]) return; const f = F[k], q = DEF[k](K, f.colors[c].sw, c), gl = q.glow;
    K.parts.push({ t: 'fn', sc: k, u0: .06, v0: .06, u1: f.w - .06, v1: f.h - .06, z0: 0, z1: q.flat || q.z, u: f.w / 2, v: f.h / 2, z: 0, hit: K.hitR(.08, .08, f.w - .08, f.h - .08, q.flat || q.z), glow: null,
      draw(x, a, b, night, P) { K.sculpt(x, P, { key: k + c, geo: k, night, box: q.box || [0, 0, f.w, f.h, q.z + 1], parts: q.parts, dots: q.dots }); this.glow = gl ? g => gl(g, P) : null; } });
  }
  // ---------- 貓窩（1×1，四個方向，開口朝 +Y）：一圈鼓鼓的絨布邊，前面低後面高，後面兩隻三角耳朵；中間一塊軟墊 ----------
  DEF.pg1 = (K, sw, c) => { const m = K.velvet(sw), pad = K.velvet(['#c9938c', '#e6dac2', '#efe6d4'][c]), ink = ['#efdcd0', '#c4a988', '#c98a80'][c];
    const cz = (x, y) => 2 + 1.25 * (1 - (y - 6) / (H(x - 6, y - 6) || 1)), ring = (x, y, z) => { const c0 = cz(x, y); return H(H(x - 6, y - 6) - 4.35, z > c0 ? z - c0 : z < 1.4 ? z - 1.4 : 0) - 1.45; };
    const ear = s => (x, y, z) => K.smax(K.smax(Math.abs(x - 6 - s * 2.9) - 2.9 * (1 - (z - 4) / 5.6), Math.abs(y - 2.3) - .8, .5), 3 - z, .5);
    return { z: 12, parts: [
      { bb: [1, 1, 0, 11, 11, 2.2], d: (x, y, z) => K.smax(H(x - 6, y - 6) - 3.6, z - 1.9, .8), m: pad, mark: (x, y, z, n) => { return n.nz > .7 && Math.abs(H(x - 6, y - 6) - 1.9) < .3 ? ink : .3; } },
      { bb: [.6, 1.4, 3, 5.8, 3.3, 10.6], d: ear(-1), m, mark: (x, y, z, n) => n.n[1] > .6 && z > 4.8 && Math.abs(x - 3.1) < 1.7 * (1 - (z - 4.4) / 4) ? pad.r[3] : .3 }, { bb: [6.2, 1.4, 3, 11.4, 3.3, 10.6], d: ear(1), m, mark: (x, y, z, n) => n.n[1] > .6 && z > 4.8 && Math.abs(x - 8.9) < 1.7 * (1 - (z - 4.4) / 4) ? pad.r[3] : .3 },
      { d: ring, m, mark: (x, y, z, n) => { return n.nz > .86 ? .5 : 0; } }] }; };
  FLAT.pg1 = (R, w, h, sw, s) => { R(2, 0, 2, 2, s(sw, -.1)); R(6, 0, 2, 2, s(sw, -.1)); R(2, 1, 6, 8, sw); R(1, 2, 8, 6, sw); R(3, 1, 4, 1, s(sw, .25)); R(1, 7, 8, 1, s(sw, -.2)); R(3, 3, 4, 4, s(sw, -.32)); R(4, 4, 2, 2, s(sw, .4)); };

  // ---------- 狗窩（2×1，四個方向，開口朝 +Y）：長長一圈靠邊、前面中間凹下去好上下；左邊一根大骨頭當枕頭 ----------
  DEF.pg2 = (K, sw, c) => { const m = K.velvet(sw), pad = K.velvet(['#8f6a48', '#5f758e', '#6c7b52'][c]), bn = K.velvet('#f3ead8');
    const dip = (x, y) => y > 7 ? Math.max(0, 1 - Math.max(0, Math.abs(x - 13) - 3.4) / 2.6) * cl((y - 7) / 2, 0, 1) : 0, path = (x, y) => { const a = Math.abs(x - 12) - 9.9 + 3, b = Math.abs(y - 6) - 4 + 3; return H(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 3; };
    const ring = (x, y, z) => { const e = dip(x, y); const c0 = 2.6 - 1.3 * e + (y < 5 ? 1.1 : 0) * cl((5 - y) / 2, 0, 1); return H(path(x, y), z > c0 ? z - c0 : z < 1.3 ? z - 1.3 : 0) - 1.6 + .2 * e; }, ball = (x, y, z, a, b) => H(x - a, y - b, z - 4) - 1.25;
    return { z: 7, parts: [
      { bb: [1, 1, 0, 23, 11, 3], d: (x, y, z) => K.rbox(x, y, z, 2.4, 2.4, -1, 21.6, 9.6, 2.2, .8), m: pad, mark: (x, y, z, n) => n.nz > .7 ? (paw(x - 17.4, y - 6.6, 1) ? bn.r[3] : .2) : 0 },
      { bb: [3, 2, 1.8, 15.4, 6.6, 6.4], d: (x, y, z) => Math.min(cap(x, y, z, [5.4, 4.2, 4], [13, 4.2, 4], 1), ball(x, y, z, 4.9, 3.4), ball(x, y, z, 4.9, 5.2), ball(x, y, z, 13.5, 3.4), ball(x, y, z, 13.5, 5.2)), m: bn, mark: () => .5 },
      { d: ring, m, mark: (x, y, z, n) => { return n.nz > .86 ? .5 : 0; } }] }; };
  FLAT.pg2 = (R, w, h, sw, s) => { R(1, 1, 18, 8, sw); R(0, 2, 20, 6, sw); R(2, 1, 16, 1, s(sw, .25)); R(2, 3, 16, 5, s(sw, -.24)); R(8, 8, 7, 1, s(sw, -.1)); R(4, 4, 7, 1, '#fbf5e8'); R(3, 3, 2, 1, '#fbf5e8'); R(3, 5, 2, 1, '#fbf5e8'); R(10, 3, 2, 1, '#fbf5e8'); R(10, 5, 2, 1, '#fbf5e8'); R(1, 8, 7, 1, s(sw, -.2)); R(15, 8, 4, 1, s(sw, -.2)); };

  // ---------- 飯碗組（1×1，四個方向）：矮矮一個木架，兩個碗，左邊飼料、右邊水 ----------
  DEF.pg3 = (K, sw, c) => { const wd = K.woodRamp(['#b98a58', '#8a5f3e', '#c9a072'][c]), m = K.velvet(sw), A = 3.2, B = 8.8, Y = 6, food = K.woodRamp('#a06a3e'), wt = { r: ['#6fa3b8', '#7fb3c6', '#8fc3d4', '#9bcedd', '#aedae6', '#c6e8f0'], line: '#e8f8fb', o: '#5a8798', seam: '#7fb3c6' };
    const bowl = a => (x, y, z) => { const r = H(x - a, y - Y); return K.smax(Math.max(r - 2.45 - (z - 2.6) * .12, z - 5.2, 2.4 - z), -Math.max(r - 2.15, 3.4 - z), .2); };
    return { z: 8, parts: [
      { bb: [.2, 2.4, 0, 11.8, 9.8, 3], d: (x, y, z) => Math.max(K.rbox(x, y, z, .3, 2.6, 0, 11.7, 9.6, 3, .4), -Math.max(Math.abs(x - 6) - 3.8, z - 1.7), -Math.max(Math.abs(y - 6) - 1.9, z - 1.7)), m: wd, mark: (x, y, z, n) => n.nz > .7 ? (Math.abs(y - 7.6) < .3 ? 'seam' : .3) : 0 },
      { bb: [.3, 2.9, 2, 6.1, 9.1, 5.4], d: bowl(A), m, mark: (x, y, z, n) => z > 4.5 && n.nz > .5 ? 'line' : 0 }, { bb: [5.9, 2.9, 2, 11.8, 9.1, 5.4], d: bowl(B), m, mark: (x, y, z, n) => z > 4.5 && n.nz > .5 ? 'line' : 0 },
      { bb: [1, 3.7, 3, 5.5, 8.3, 6.4], d: (x, y, z) => { const r = H(x - A, y - Y); return Math.max(r - 2.15, (z - 6.2 + r * r * .3) * .7); }, m: food, mark: (x, y, z) => { const q = K.hash(Math.floor(x * 1.4), Math.floor(y * 1.4 + z)); return q > .66 ? '#c98f58' : q < .28 ? '#7d4e2c' : 0; } },
      { bb: [6.6, 3.7, 3, 11, 8.3, 4.7], d: (x, y, z) => Math.max(H(x - B, y - Y) - 2.15, z - 4.6), m: wt, mark: (x, y) => x - B + (y - Y) < -.9 && x - B + (y - Y) > -1.9 ? '#e8f8fb' : -.6 }] }; };
  FLAT.pg3 = (R, w, h, sw, s) => { R(0, 2, 10, 6, '#b98a58'); R(0, 2, 10, 1, '#d0a572'); R(1, 3, 4, 4, sw); R(6, 3, 3, 4, sw); R(2, 4, 2, 2, '#8a5a36'); R(7, 4, 1, 2, '#9bcedd'); };

  // ---------- 自動飲水器（1×1，四個方向，藍燈在 +Y）：圓圓的水盆，中間一朵小花一直冒水，四道水往外流；晚上一顆小藍燈 ----------
  DEF.pg4 = (K, sw, c) => { const m = K.velvet(sw), wt = { r: ['#5f97ae', '#6ba6bd', '#79b6cb', '#86c3d6', '#a3d5e3', '#c6e8f0'], line: '#eefafc', o: '#5a8798', seam: '#6ba6bd' }, fl = c === 0 ? { r: ['#7e868c', '#8f979c', '#a2a9ad', '#b4babd', '#c6cbcd', '#dde0e1'], line: '#eceff0', o: '#6d747a', seam: '#8f979c' } : K.velvet('#efe6d4');
    const rim = (x, y) => 5.2 - 2.1 * cl((y - 8.2) / 1.6, 0, 1) * cl((2.7 - Math.abs(x - 6)) / .9, 0, 1);   // 盆邊多高；正面中間低下去
    return { z: 8, parts: [
      { d: (x, y, z) => { const r = H(x - 6, y - 6); return K.smax(K.smax(r - 4.75 - z * .08, z - rim(x, y), .5), -Math.max(r - 4.5, 2.4 - z), .3); }, m, mark: (x, y, z, n) => n.n[1] > .9 && Math.abs(x - 6) < .55 && Math.abs(z - 1.6) < .55 ? '#6fb8e8' : n.nz > .5 && z > 2.6 ? 'line' : z < .9 ? 'seam' : 0 },
      { bb: [1.2, 1.2, 2, 10.8, 10.8, 4], d: (x, y, z) => Math.max(H(x - 6, y - 6) - 4.6, z - 3.1), m: wt, mark: (x, y) => { const r = H(x - 6, y - 6); return Math.abs(r - 3.5) < .3 && Math.sin(Math.atan2(y - 6, x - 6) * 3) > -.2 ? '#c6e8f0' : r > 4.1 ? -1.2 : 0; } },
      { bb: [3.4, 3.4, 2.6, 8.6, 8.6, 6], d: (x, y, z) => Math.min(K.smax(H(x - 6, y - 6) - 2.1, z - 4.6, .5), H(x - 6, y - 6, (z - 4.7) * 1.1) - 1.1), m: fl, mark: (x, y, z, n) => z > 4.9 ? '#e6f6fa' : H(x - 6, y - 6) > 1.2 && n.nz > .5 && Math.sin(Math.atan2(y - 6, x - 6) * 4) > .55 ? '#a3d5e3' : n.nz > .5 ? .5 : 0 }] ,
      glow: (g, P) => { if (P(.5, 1, 0)[1] < P(.5, 0, 0)[1]) return; const [a, b] = P(.5, .9, 1.6).map(Math.round); g.save(); g.globalCompositeOperation = 'lighter'; [[5, .1], [3, .16]].forEach(([r, al]) => { g.fillStyle = `rgba(90,180,255,${al})`; for (let v = -r; v <= r; v++) { const w = Math.round(Math.sqrt(r * r - v * v)); g.fillRect(a - w, b + v, w * 2 + 1, 1); } }); g.restore(); g.fillStyle = '#bfe6ff'; g.fillRect(a, b, 1, 1); } }; };
  FLAT.pg4 = (R, w, h, sw, s) => { R(2, 1, 6, 8, sw); R(1, 2, 8, 6, sw); R(3, 1, 4, 1, s(sw, .3)); R(1, 7, 8, 1, s(sw, -.18)); R(2, 3, 6, 4, '#8fc3d4'); R(3, 2, 4, 6, '#8fc3d4'); R(3, 3, 4, 1, '#c6e8f0'); R(4, 4, 2, 2, '#c6cbcd'); };

  // ---------- 貓砂屋（1×1，四個方向，門朝 +Y）：圓頂的小屋，下面一圈淺色底盤，門是半透明的簾子、底下留一條縫；門口一塊踏板，沾了幾顆貓砂 ----------
  DEF.pg5 = (K, sw, c) => { const m = K.velvet(sw), lo = K.velvet(c === 0 ? '#c3b6a0' : '#eae0cc');
    const arch = (x, z, g) => Math.max(Math.abs(x - 6) - 3.1 + g, z > 8.6 ? H(x - 6, z - 8.6) - 3.1 + g : -9, 3.6 + g - z);
    return { z: 17, parts: [
      { d: (x, y, z) => K.rbox(x, y, z, 1, .9, 2.6, 11, 10.2, 14.6, 2.6), m, mark: (x, y, z, n) => { if (n.n[1] > .55 && y > 9) { const q = arch(x, z, 0); if (q < 0) return z < 5.6 ? '#453a34' : q > -.75 ? sw === '#efe6d6' ? '#b7a68c' : m.seam : x + z * .5 < 10 && x + z * .5 > 8.9 ? '#eef6f6' : '#a9c0c4'; if (q < .7) return 'line'; } return z < 4.4 ? 'seam' : 0; } },
      { d: (x, y, z) => K.rbox(x, y, z, .7, .6, 0, 11.3, 10.5, 3.6, 1), m: lo, mark: (x, y, z, n) => z > 3 && n.nz > .4 ? 'line' : 0 },
      { bb: [3, 5, 13.8, 9, 7, 17], d: (x, y, z) => Math.min(cap(x, y, z, [4, 5.6, 14], [4.6, 5.6, 16], .7), cap(x, y, z, [4.6, 5.6, 16], [7.4, 5.6, 16], .7), cap(x, y, z, [7.4, 5.6, 16], [8, 5.6, 14], .7)), m: lo },
      { bb: [2.8, 10, 0, 9.2, 12, 1.5], d: (x, y, z) => K.rbox(x, y, z, 3, 9, 0, 9, 11.8, 1.3, .4), m: K.velvet('#9c948a'), mark: (x, y, z, n) => n.nz > .6 && K.hash(Math.floor(x * 1.3), Math.floor(y * 1.7)) > .74 ? '#ece4d4' : 0 }] }; };
  FLAT.pg5 = (R, w, h, sw, s) => { R(1, 0, 8, 9, sw); R(1, 0, 8, 1, s(sw, .3)); R(1, 7, 8, 1, s(sw, -.18)); R(3, 3, 4, 1, s(sw, -.3)); R(3, 8, 4, 1, '#453a34'); R(3, 9, 4, 1, '#9c948a'); };

  // ---------- 貓抓柱（1×1）：厚底座、麻繩一圈一圈繞到頂、頂上一塊圓墊，旁邊吊一顆毛球；中間那段被抓得起毛 ----------
  DEF.pg6 = (K, sw) => { const m = K.velvet(sw), rp = K.woodRamp('#e2c795'), bl = K.velvet('#c8604e');
    return { z: 24, parts: [
      { bb: [1, 1, 0, 11, 11, 2.4], d: (x, y, z) => K.rbox(x, y, z, 1.4, 1.4, 0, 10.6, 10.6, 2.2, .9), m, mark: (x, y, z, n) => n.nz > .8 ? .3 : 0 },
      { bb: [3.4, 3.4, 2, 8.6, 8.6, 21], d: (x, y, z) => { const fz = z > 7 && z < 13 ? .12 * Math.sin(z * 9 + x * 7) : 0; return cyl(x, y, z, 6, 6, 2 + fz, 1.8, 20); }, m: rp, mark: (x, y, z) => { if (z > 7 && z < 14 && K.hash(Math.floor(z), Math.floor(x - y + 40)) > .72) return '#f2e6c8'; return z / 2 % 1 < .5 ? -1 : .9; } },
      { bb: [2.4, 2.4, 19, 9.6, 9.6, 23], d: (x, y, z) => K.smax(H(x - 6, y - 6) - 3.3, Math.abs(z - 21.2) - 1.3, 1.2), m, mark: (x, y, z, n) => n.nz > .8 ? .4 : 0 },
      { bb: [8, 4.8, 10.6, 11.6, 6.8, 21.6], d: (x, y, z) => cap(x, y, z, [8.9, 5.9, 21], [10.8, 5.6, 11.6], .45), m: K.woodRamp('#a89a86') },
      { bb: [9, 4, 8.4, 12.4, 7.2, 12], d: (x, y, z) => H(x - 10.8, y - 5.6, z - 10.2) - 1.45, m: bl, mark: (x, y, z, n) => n.nz > .6 ? .8 : 0 }] }; };
  FLAT.pg6 = (R, w, h, sw, s) => { R(1, 1, 8, 8, s(sw, -.16)); R(1, 1, 8, 1, sw); R(3, 2, 4, 6, sw); R(2, 3, 6, 4, sw); R(3, 2, 4, 1, s(sw, .3)); R(7, 7, 2, 2, '#c8604e'); };

  // ---------- 紙箱（1×1，四個方向）：開著口，四片蓋子往外翻平；前後兩面各貼一張出貨單 ----------
  DEF.pg7 = (K, sw, c) => { const bx = c === 1 ? K.velvet('#ece4d4') : K.woodRamp(sw), ink = ['#8a6a50', '#a8604e', '#6a7c4e'][c], lb = c === 1 ? '#dcc09a' : '#f2ead8', inn = K.woodRamp(K.sh(c === 1 ? '#d8cbb2' : sw, -.16));
    const flap = (p, z) => { const t = cl(p / 1.9, 0, 1); return H(p - 1.9 * t, z - 8.3 + .5 * t) - .42; };
    const face = (a, z) => a > 3 && a < 8 && z > 1.4 && z < 5.6 ? (z > 2.3 && z < 3.4 && a > 4 && a < 7 ? ink : lb) : 0;   // 出貨單：貼紙上一條字
    return { z: 11, parts: [
      { d: (x, y, z) => Math.max(Math.abs(x - 6) - 4, Math.abs(y - 6) - 4, z - 8.6, -z, -Math.max(Math.abs(x - 6) - 3.3, Math.abs(y - 6) - 3.3, .8 - z)), m: bx, mark: (x, y, z, n) => { const out = Math.max(Math.abs(x - 6), Math.abs(y - 6)) > 3.55; if (!out && n.nz < .6) return inn.r[n.nx + n.ny > .5 ? 3 : 1]; if (!out) return inn.r[2]; return n.nz > .6 ? .5 : (Math.abs(n.n[1]) > .6 && face(n.n[1] > 0 ? x : 12 - x, z)) || (z < .8 ? 'seam' : 0); } },
      ...[[(x, y) => y - 10, x => x], [(x, y) => 2 - y, x => x], [(x, y) => x - 10, (x, y) => y], [(x, y) => 2 - x, (x, y) => y]].map(([p, q]) => ({ d: (x, y, z) => Math.max(flap(p(x, y), z), Math.abs(q(x, y) - 6) - 3.3), m: bx, mark: (x, y, z, n) => n.nz > .3 ? .9 : -.4 }))] }; };
  FLAT.pg7 = (R, w, h, sw, s) => { R(2, 0, 6, 10, s(sw, .18)); R(0, 2, 10, 6, s(sw, .18)); R(2, 2, 6, 6, s(sw, -.34)); R(2, 2, 6, 1, sw); R(2, 7, 6, 1, sw); R(2, 2, 1, 6, sw); R(7, 2, 1, 6, sw); };

  // ---------- 兔子圍欄和牧草架（2×2，四個方向，門朝 +Y）：一圈矮木欄杆，右前面的門往裡開著；裡面一塊草綠色的墊子、左後面一座塞滿牧草的木架、右邊欄杆上掛一支水瓶 ----------
  DEF.pg8 = (K, sw, c) => { if (c === 0) sw = K.sh(sw, -.16); const wd = Object.assign({}, c === 1 ? K.velvet(sw) : K.woodRamp(sw), { o: c === 1 ? '#b7a88f' : K.sh(sw, -.3) }), rk = c === 1 ? K.woodRamp('#c9a072') : wd, hay = { r: ['#8f8a48', '#a39c52', '#b8ae5e', '#cbbf6c', '#dccf80', '#ebe09a'], line: '#f4ecb4', o: '#7a753c', seam: '#8f8a48' }, wt = K.velvet('#b4d6e0');
    const pan = (a, p, z, a0, a1) => { const t = (a - a0) % 4.2; return Math.max(Math.abs(p) - .5, a0 - a, a - a1, Math.min(Math.abs(z - 2) - .55, Math.abs(z - 7.6) - .55, Math.max(Math.abs(t - 2.1) - .55, z - 9.4)), z - 9.4, -z); }, post = (x, y, z, a, b) => K.rbox(x, y, z, a - .9, b - .9, -1, a + .9, b + .9, 11.6, .5);
    const fm = (x, y, z, n) => n.nz > .7 ? .4 : 0;
    return { z: 13, parts: [
      { bb: [1, 1, 0, 23, 23, 1], d: (x, y, z) => K.rbox(x, y, z, 1.6, 1.6, -1, 22.4, 22.4, .8, .4), m: K.velvet('#a9b588'), mark: (x, y, z, n) => { const e = Math.min(x - 1.6, 22.4 - x, y - 1.6, 22.4 - y); return n.nz < .6 ? 0 : e > 1.1 && e < 1.7 ? '#c6cfa6' : K.hash(Math.floor(x), Math.floor(y)) > .9 ? .8 : 0; } },
      { bb: [.8, .8, 0, 23.2, 1.9, 10.4], d: (x, y, z) => pan(x, y - 1.4, z, 1.5, 22.5), m: wd, thin: 1, mark: fm }, { bb: [.8, .8, 0, 1.9, 23.2, 10.4], d: (x, y, z) => pan(y, x - 1.4, z, 1.5, 22.5), m: wd, thin: 1, mark: fm }, { bb: [22.1, .8, 0, 23.2, 23.2, 10.4], d: (x, y, z) => pan(y, x - 22.6, z, 1.5, 22.5), m: wd, thin: 1, mark: fm },
      { bb: [.8, 22.1, 0, 12.5, 23.2, 10.4], d: (x, y, z) => pan(x, y - 22.6, z, 1.5, 12), m: wd, thin: 1, mark: fm }, { bb: [11.4, 14, 0, 12.7, 22.4, 10.4], d: (x, y, z) => pan(y, x - 12, z, 14.4, 22), m: wd, thin: 1, mark: fm },
      { d: (x, y, z) => Math.min(post(x, y, z, 1.4, 1.4), post(x, y, z, 22.6, 1.4), post(x, y, z, 1.4, 22.6), post(x, y, z, 22.6, 22.6), post(x, y, z, 12, 22.6)), m: wd, thin: 1, mark: fm },
      { bb: [2.8, 2.8, 0, 11.4, 7.6, 7], d: (x, y, z) => Math.max(K.rbox(x, y, z, 3, 3, 0, 11.2, 7.4, 6.6, .3), -K.rbox(x, y, z, 3.8, 3.8, 1, 10.4, 6.6, 9, .2)), m: rk, mark: (x, y, z, n) => n.nz < .5 && z < 5.4 && Math.abs(((n.n[1] > .5 || n.n[1] < -.5 ? x : y) * 10 % 20) / 10 - 1) < .34 ? 'seam' : .2 },
      { bb: [3, 3, 3, 12, 9, 11], d: (x, y, z) => { const b = .5 * Math.sin(x * 2.3 + y) + .4 * Math.sin(y * 3.1 - x); return Math.min(Math.max(H((x - 7.1) / 1.9, (y - 5.2) * 1.05, (z - 6.2) * .62) - 2 - b * .3, 4 - z), cap(x, y, z, [9.6, 6.6, 7], [11.4, 8.4, 4.6], .5), cap(x, y, z, [5, 6.6, 7], [4.4, 8.6, 5], .5)) * .8; }, m: hay, mark: (x, y, z) => { const q = K.hash(Math.floor(x * 1.2 + z * .6), Math.floor(y * 1.1 - z * .4)); return q > .7 ? 'line' : q < .26 ? 'seam' : 0; } },
      { bb: [19.6, 7, 3, 22.2, 10, 10.6], d: (x, y, z) => Math.min(K.smax(H(x - 21, y - 8.6) - 1.25, Math.abs(z - 7.4) - 2.4, .6), cap(x, y, z, [21, 8.6, 5], [20, 9, 3.6], .45)), m: wt, mark: (x, y, z) => z > 8.9 ? '#d07a62' : z < 5 ? '#9aa0a4' : z > 7.6 ? '#eaf6f8' : 0 }] }; };
  FLAT.pg8 = (R, w, h, sw, s) => { R(1, 1, 18, 18, '#a9b588'); R(0, 0, 20, 1, sw); R(0, 0, 1, 20, sw); R(19, 0, 1, 20, s(sw, -.2)); R(0, 19, 10, 1, s(sw, -.2)); R(9, 12, 1, 7, sw); [[0, 0], [19, 0], [0, 19], [19, 19]].forEach(([a, b]) => R(a, b, 1, 1, s(sw, -.4))); R(2, 2, 8, 4, s(sw, -.2)); R(3, 3, 6, 2, '#dccf80'); R(4, 3, 2, 1, '#f4ecb4'); R(17, 6, 2, 2, '#b4d6e0'); };

  // ---------- 寵物推車（2×1，四個方向，車頭朝 +X 那頭）：方方的車身，車頭一片透氣網窗、側面一個大腳印，後半一頂遮陽棚，後面推桿上一個杯架放著咖啡；四個輪子 ----------
  DEF.pg9 = (K, sw, c) => { const m = K.velvet(sw), tr = K.velvet(['#ead9bd', '#ead9bd', '#b98a58'][c]), pi = { r: ['#6d7278', '#7e848a', '#92989e', '#a6acb2', '#bcc2c6', '#d6dadd'], line: '#eceff0', o: '#5a5f66', seam: '#6d7278' }, ty = { r: ['#454a52', '#4b5058', '#525860', '#5a6068', '#6a7078', '#7c828a'], line: '#8a9098', o: '#3c4148', seam: '#454a52' };
    const wheel = (x, y, z) => { const a = Math.min(Math.abs(x - 6.4), Math.abs(x - 18.2)) , b = Math.min(Math.abs(y - 1.7), Math.abs(y - 10.3)); return Math.max(H(a, z - 2.5) - 2.5, b - .75); };
    const hood = (x, y, z, t) => Math.max((H((x - 12.4) / (9 - t), (z - 15) / (8.4 - t)) - 1) * 7.6, Math.abs(y - 6) - 5 + t), net = { d: '#59626a', l: '#8d989e' };
    return { z: 25, parts: [
      { bb: [3.6, .8, 0, 21, 11.2, 5.2], d: wheel, m: ty, mark: (x, y, z) => { const a = Math.min(Math.abs(x - 6.4), Math.abs(x - 18.2)), r = H(a, z - 2.5); return r < .8 ? '#e6e8e8' : r < 1.5 ? '#9aa0a6' : 0; } },
      { bb: [4, 1, 2, 20, 11, 10], d: (x, y, z) => { const b = y < 6 ? 2.4 : 9.6; return Math.min(cap(x, y, z, [6.4, b, 2.6], [14.4, b, 7], .6), cap(x, y, z, [18.2, b, 2.6], [10.2, b, 7], .6)); }, m: pi },
      { bb: [3.2, .8, 6.6, 21.4, 11.2, 16.4], d: (x, y, z) => Math.max(K.rbox(x, y, z, 3.4, 1, 6.8, 21.2, 11, 19, .9), z - 16, -Math.max(K.rbox(x, y, z, 4.4, 2, 8.6, 20.2, 10, 22, .6))), m, mark: (x, y, z, n) => { if (z > 14.9) return tr.r[n.nz > .5 ? 5 : n.nx > n.ny ? 2 : 4]; if (n.n[0] > .8 && x > 20.6) { const e = Math.min(y - 1.8, 10.2 - y, z - 7.8, 14.6 - z); if (e > 0) return e < .7 ? tr.r[3] : (Math.floor(y) + Math.floor(z - y / 2 + 20)) % 2 ? net.d : net.l; } if (Math.abs(n.n[1]) > .8 && (y > 10.4 || y < 1.6) && paw(n.n[1] > 0 ? x - 15.6 : 15.6 - x, 10.9 - z, 1.55)) return tr.r[5]; return z < 7.6 ? 'seam' : 0; } },
      { bb: [3, .8, 14.8, 12.8, 11.2, 24], d: (x, y, z) => Math.max(hood(x, y, z, 0), -Math.max(hood(x, y, z, 1)), x - 12.4, 15 - z) * .8, m, mark: (x, y, z, n) => { const t = Math.atan2(z - 15, 12.4 - x) / .52; return x > 11.3 ? tr.r[n.nz > .4 ? 5 : 4] : Math.abs(t - Math.round(t)) < .09 && t > .4 ? 'seam' : 0; } },
      { bb: [.4, 1, 11, 5.4, 11, 21.6], d: (x, y, z) => { const b = y < 6 ? 2 : 10; return Math.min(cap(x, y, z, [3.3, b, 12], [1.4, b, 20], .55), cap(x, y, z, [1.4, 2, 20.2], [1.4, 10, 20.2], .8)); }, m: pi, mark: (x, y, z) => z > 19.4 && y > 2.6 && y < 9.4 ? tr.r[2] : 0 },
      { bb: [.8, 8.6, 13.6, 4, 12, 20], d: (x, y, z) => Math.min(cyl(x, y, z, 2.3, 10.6, 1.25, 14, 17.8), cyl(x, y, z, 2.3, 10.6, 1.35, 17.8, 18.6)), m: K.velvet('#f2ead8'), mark: (x, y, z) => z > 17.8 ? '#8a5a3c' : z < 15.4 ? '#7e848a' : 0 }] }; };
  FLAT.pg9 = (R, w, h, sw, s) => { [[4, 0], [14, 0], [4, 9], [14, 9]].forEach(([a, b]) => R(a, b, 4, 1, '#525860')); R(3, 1, 16, 8, sw); R(18, 2, 1, 6, '#59626a'); R(10, 2, 7, 6, s(sw, -.34)); R(3, 1, 7, 8, s(sw, .12)); R(9, 1, 1, 8, '#ead9bd'); R(3, 1, 7, 1, s(sw, .34)); R(0, 2, 1, 6, '#92989e'); R(1, 1, 2, 1, '#a6acb2'); R(1, 8, 2, 1, '#a6acb2'); };

  // ---------- 玩具籃（1×1）：編織的圓籃，球、布老鼠、骨頭、打結的繩子滿出來，一顆滾到外面 ----------
  DEF.pg10 = (K, sw, c) => { const wv = c === 1 ? K.velvet(sw) : K.woodRamp(K.sh(sw, .12)), R1 = K.velvet('#c8604e'), Y1 = K.velvet('#d9b04a'), G = K.velvet('#9aa0a6'), Bn = K.velvet('#f3ead8'), Bl = K.velvet('#6f93b4'), CX = 5.4, CY = 5.4;
    return { z: 15, parts: [
      { bb: [.4, .4, 0, 10.6, 10.6, 8.4], d: (x, y, z) => { const r = H(x - CX, y - CY); return Math.max(r - 3.9 - z * .12, z - 7.6, -z, -Math.max(r - 3.9, 6 - z)); }, m: wv, mark: (x, y, z, n) => { if (n.nz > .6) return -1; const t = Math.floor((Math.atan2(y - CY, x - CX) / 6.2832 + 1) * 20), q = Math.floor(z / 1.6); return (t + q) % 2 ? (z / 1.6 % 1 < .3 ? 'seam' : .4) : -1; } },
      { bb: [.2, .2, 6.6, 10.8, 10.8, 9], d: (x, y, z) => H(H(x - CX, y - CY) - 4.6, z - 7.8) - .75, m: wv, mark: (x, y) => Math.floor((Math.atan2(y - CY, x - CX) / 6.2832 + 1) * 26) % 2 ? .9 : -.4 },
      { bb: [1.4, 1.6, 6, 6, 6.2, 11.4], d: (x, y, z) => H(x - 3.7, y - 3.9, z - 8.9) - 2.2, m: R1, mark: (x, y, z, n) => Math.abs(x - y + .3) < .35 ? '#f0ddc8' : n.nz > .6 ? .6 : 0 },
      { bb: [5, 1.4, 6, 9.4, 5.6, 11], d: (x, y, z) => H(x - 7.3, y - 3.4, z - 8.8) - 1.9, m: Y1, mark: (x, y, z, n) => Math.abs(H(x - 8.4, z - 11) - 1.9) < .3 ? '#fbf3dc' : n.nz > .6 ? .5 : 0 },
      { bb: [5, 4.6, 7, 10, 9, 14], d: (x, y, z) => Math.min(cap(x, y, z, [7.4, 6.4, 7.6], [8, 6.2, 11.6], .8), H(x - 7.3, y - 6.2, z - 12.2) - 1.05, H(x - 8.9, y - 6.2, z - 12) - 1.05), m: Bn, mark: () => .5 },
      { bb: [1, 5, 6, 7.4, 10, 11], d: (x, y, z) => Math.min(H((x - 4.2) * .72, y - 7.4, (z - 8.7) * 1.05) - 1.5, H(x - 5, y - 6.7, z - 10.3) - .75, H(x - 5, y - 8.3, z - 10.2) - .75, cap(x, y, z, [2.4, 7.4, 8.6], [.9, 8.4, 6.2], .4)), m: G, mark: (x, y, z) => z > 9.9 && x > 4.4 ? '#d8a09a' : x < 2 ? '#d8a09a' : x > 5.9 && Math.abs(y - 7.4) < .5 ? '#6a4a48' : 0 },
      { bb: [8.4, 5, 0, 12, 9, 3], d: (x, y, z) => H(x - 10.5, y - 7, z - 1.4) - 1.4, m: Bl, mark: (x, y, z) => Math.abs(z - 1.4) < .35 ? '#efe6d4' : 0 }] }; };
  FLAT.pg10 = (R, w, h, sw, s) => { R(2, 0, 5, 9, sw); R(1, 1, 7, 7, sw); R(0, 2, 9, 5, sw); R(2, 0, 5, 1, s(sw, .3)); R(1, 7, 7, 1, s(sw, -.25)); R(2, 2, 3, 3, '#c8604e'); R(5, 2, 3, 2, '#d9b04a'); R(2, 5, 3, 2, '#9aa0a6'); R(5, 4, 1, 4, '#f3ead8'); R(8, 8, 2, 2, '#6f93b4'); };

  // ---------- 寵物照片牆（掛牆，3 格寬）：六個相框，貓、柴犬、米克斯、兔子各一張大頭照，一張只拍到後腦勺、一張只拍到尾巴 ----------
  PIC.pg11 = { a0: .05, a1: -.05, z0: 17, z1: 40 };
  pic.pg11 = (x, cx, cy, c, wl) => { const S = wl ? -1 : 1, Y = u => cy + Math.floor(u * S / 2), P = (u, v, q) => { x.fillStyle = q; x.fillRect(cx + u, Y(u) + v, 1, 1); }, fr = [['#d9b483', '#b98a58', '#8f6640'], ['#fffaf0', '#ddd2bf', '#b9ac98'], ['#8a6a50', '#6a4c38', '#54402f']][c];
    // [左, 上, 寬, 高, 哪一隻, 動作, 方向, 從那隻的左上角往右下幾顆開始取, 底色]
    [[-17, -11, 12, 12, 'pc1', 'sit', 0, 0, 0, '#cfdcd6'], [-3, -9, 11, 11, 'ps1', 'sit', 0, 0, 0, '#ecdcb8'], [10, -11, 8, 10, 'pr1', 'stand', 0, 0, 3, '#c9d6e2'], [-15, 3, 10, 9, 'pm1', 'sit', 0, 1, 1, '#d9cfe0'], [-3, 4, 11, 8, 'pc3', 'sit', 2, 0, 0, '#e8cfc6'], [10, 1, 8, 9, 'ps2', 'stand', 0, 11, 2, '#dfe2c8']].forEach(([u0, v0, w, h, k, act, dir, ox, oy, bg]) => {
      for (let i = 0; i <= w; i++) for (let j = 0; j <= h; j++) if (i === w || j === h) P(u0 + i, v0 + j, 'rgba(40,28,18,.16)');
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const e = i === 0 || j === 0 || i === w - 1 || j === h - 1; P(u0 + i, v0 + j, e ? j === 0 || i === 0 ? fr[0] : j === h - 1 || i === w - 1 ? fr[2] : fr[1] : j > h - 4 ? mixW(bg, -.1) : bg); }
      const PT = root.XiaodaoPets, px = PT ? PT.pixels(k, { act, f: 0, dir }) : []; if (!px.length) return; const mx = Math.min(...px.map(q => q[0])), my = Math.min(...px.map(q => q[1]));
      px.forEach(([a, b, q]) => { const i = a - mx - ox + 1, j = b - my - oy + 1; if (i > 0 && j > 0 && i < w - 1 && j < h - 1) P(u0 + i, v0 + j, q); }); }); };
  const mixW = (q, f) => '#' + [1, 3, 5].map(i => Math.round(parseInt(q.slice(i, i + 2), 16) * (1 + f)).toString(16).padStart(2, '0')).join('');
  FLAT.pg11 = (R, w, h, sw, s) => { [[1, 1, 7, 7, '#cfdcd6', '#d9a45c'], [10, 2, 7, 7, '#ecdcb8', '#c98a4e'], [20, 1, 6, 6, '#c9d6e2', '#f6f1e6'], [2, 9, 6, 5, '#d9cfe0', '#c9a45e'], [10, 10, 8, 5, '#e8cfc6', '#8a8078'], [20, 8, 7, 6, '#dfe2c8', '#5a5048']].forEach(([a, b, c, d, bg, q]) => { R(a, b, c, d, sw); R(a + 1, b + 1, c - 2, d - 2, bg); R(a + 2, b + 2, c - 4, d - 3, q); }); };

  // ---------- 牆上貓走道（掛牆，3 格寬）：三層木板從牆上伸出來，一階比一階高，鋪著小地毯，底下的牆有影子 ----------
  PIC.pg12 = { a0: 0, a1: 0, z0: 14, z1: 38 };
  const STEP12 = [[.5, 11, 15], [12.5, 23, 24], [24.5, 35, 33]], DEEP = 6;   // [從第幾顆, 到第幾顆, 離地多高]；伸出來 6 顆
  pic.pg12 = (x, cx, cy, c, wl) => { const wd = [['#dcb98a', '#b98a58', '#946a40', '#d0ab7a'], ['#fbf6ea', '#d9cdb8', '#b5a78f', '#efe6d4'], ['#94694a', '#6a4a34', '#54402f', '#825c42']][c], rug = [['#7f9a86', '#94ae9a', '#6b8672'], ['#c9938c', '#dcaaa2', '#b07c76'], ['#cfab58', '#dfc17a', '#b18e40']][c], ink = ['#d6e2d2', '#f6e6e0', '#7a5a34'][c];
    const P = (sx, sy, q) => { x.fillStyle = q; x.fillRect(cx + (wl ? -sx - 1 : sx), cy + sy, 1, 1); }, end = wl ? wd[1] : wd[2], face = wl ? wd[2] : wd[1];
    STEP12.forEach(([a0, a1, z]) => { const oy = 26 - z;
      [a0 + 2, a1 - 2].forEach(a => { for (let j = 0; j < 6; j++) { const w = Math.floor(a - 18), y0 = Math.floor((a - 18) / 2) + oy + 3; P(w, y0 + j, j < 5 ? '#6d747a' : '#8f979c'); if (j < 4) P(w - 4 + j, y0 + j + 1, '#5c6268'); } });   // 底下兩支三角架
      for (let sx = Math.floor(a0 - 18 - DEEP); sx < a1 - 18; sx++) { let top = null, bot = null; for (let sy = -30; sy < 30; sy++) { const p = sx + .5, q = sy + .5 - oy, u = q + p / 2 + 18 - 0, d = q - p / 2; if (d < 0 || d > DEEP) continue; const a = p + d + 18; if (a < a0 || a > a1) continue; if (top === null) top = sy; bot = sy;
          const e = Math.min(a - a0, a1 - a, d, DEEP - d), st = K12(a, d); P(sx, sy, e > 1.1 ? e < 2 ? rug[2] : z === 24 && (paw(a - 15.2, d - 3.6, .8) || paw(a - 20.2, d - 2.9, .8)) ? ink : st ? rug[1] : rug[0] : wd[e < .7 ? 0 : 3]); }
        if (bot !== null) { if (sx >= a0 - 18) for (let j = 3; j < 7; j++) P(sx, Math.max(bot, Math.floor(sx / 2) + oy + 5) + j, `rgba(40,28,18,${.26 - j * .035})`); const right = sx + .5 + DEEP + 18 > a1; for (let j = 1; j <= 2; j++) P(sx, bot + j, right ? end : j === 2 ? K12d(face) : face); } } }); };
  const K12 = (a, d) => (Math.floor(a) + Math.floor(d) * 2) % 5 === 0, K12d = q => '#' + [1, 3, 5].map(i => Math.round(parseInt(q.slice(i, i + 2), 16) * .88).toString(16).padStart(2, '0')).join('');
  FLAT.pg12 = (R, w, h, sw, s) => { [[1, 8], [10, 5], [19, 2]].forEach(([a, b]) => { R(a, b, 10, 6, sw); R(a, b, 10, 1, s(sw, .3)); R(a + 1, b + 1, 8, 3, '#7f9a86'); R(a, b + 5, 10, 1, s(sw, -.25)); }); };

  // ---------- 曬太陽的小墊子（2×1，地板層，直放橫放）：薄薄的長墊，直條紋、一圈包邊，中間織一顆太陽，兩頭有流蘇 ----------
  DEF.pg13 = (K, sw, c) => { const m = K.velvet(sw), ed = K.velvet(['#c98a5a', '#efe6d4', '#efe6d4'][c]), sun = ['#d98a3e', '#e8c05a', '#e8c05a'][c];
    return { z: 4, flat: .8, parts: [
      { d: (x, y, z) => { const e = Math.max(Math.abs(x - 12) - 9.8, Math.abs(y - 6) - 4.9); return Math.max(e, z - 1.4); }, m, mark: (x, y, z, n) => { const e = Math.min(x - 2.2, 21.8 - x, y - 1.1, 10.9 - y); if (e < 1) return ed.r[n.nx > .5 ? 2 : n.nz > .5 ? 4 : 3]; const r = H(x - 12, y - 6), t = Math.atan2(y - 6, x - 12) / .7854; if (r < 2.1 || r > 2.9 && r < 4.5 && Math.abs(t - Math.round(t)) * r * .7854 < .5) return sun; return n.nz < .6 ? 0 : r < 5.2 ? .3 : Math.abs(Math.abs(x - 12) % 3 - 1.5) < .5 ? -.9 : .3; } },
      { d: (x, y, z) => { const t = (y - 1) % 1.6 - .8; return Math.max(Math.abs(Math.abs(x - 12) - 10.3) - .8, Math.abs(t) - .5, z - .7, Math.abs(y - 6) - 4.8); }, m: ed, mark: () => .4 }] }; };
  FLAT.pg13 = (R, w, h, sw, s) => { R(1, 1, 18, 8, s(sw, .4)); R(2, 2, 16, 6, sw); for (const i of [3, 6, 13, 16]) R(i, 2, 1, 6, s(sw, -.14)); for (let j = 1; j < 9; j += 2) { R(0, j, 1, 1, s(sw, .4)); R(19, j, 1, 1, s(sw, .4)); } R(9, 4, 2, 2, '#e8c05a'); [[7, 4], [12, 5], [9, 2], [10, 7]].forEach(([a, b]) => R(a, b, 1, 1, '#e8c05a')); };

  // 寵物窩在裡面的位置 [u, v, 佔多寬, 離地, 頭頂, 0, 哪裡算前面（自己說的時候）]：iso 用這個算哪幾顆擋在牠前面
  const SIT = { pg1: [.5, .5, .04, 2, 14], pg2: [1.1, .5, .04, 2, 14], pg7: [.5, .5, .04, 1, 16, 0, (i, j, z) => Math.max(i, j) > .3 && z < 9], pg8: [1.35, .55, .04, 1, 16], pg9: [1.25, .5, .04, 9, 24], bo9: [1, 1.15, .04, 0, 30], bo12: [.41, .63, .04, 0, 14], gm14: [.5, .5, .04, 13.1, 26] };   // gm14 柑仔店的紙箱收銀盒； bo9 棉被堡壘、bo12 落葉堆：停電的家具
  root.XiaodaoPetgear = { SIT, build, pic, PIC, flat: shade => { Object.keys(FLAT).forEach(k => { const g = FLAT[k]; FLAT[k] = (R, w, h, sw, n) => g(R, w, h, sw, shade, n); }); return FLAT; } };
})(window);
