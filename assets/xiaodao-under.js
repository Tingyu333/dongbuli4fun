// 沙發底下（2026-12-26，開關 UNDER_ON）：每天一次，沙發旁邊有一小團灰塵，點了小人趴下去撈
(function (root) {
  const calm = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- 趴著伸手撈：身體跟家具平行、頭在靠鏡頭這一端，臉頰貼地板朝我們；遠的那隻手伸進去看不到。
  //   p 是肩膀往腳、q 是往家具那邊（12 是一格）；朝左下趴（家具在左上）是 dir 0，朝右下趴（家具在右上）是 dir 1
  //   f：0～3 撈（身體一頂一頂、兩隻腳輪流踢），4 撈到了、手縮回來，5 發呆。o.x：{ e: 家具邊離身體中間幾顆 }
  function reach(G) {
    const { C, set, cells, key, plush, sh, CX, H, T0, HEAD, skin, K, NONE, SKINC, LN, info, f, front } = G, P = JSON.parse(G.o.x || '{}'), E = P.e || 9, m = G.flip ? -1 : 1, OY = H - 4;
    if (f === 1 || f === 3) G.shut();   // 用力的那一下閉眼
    const hd = [...cells.values()].filter(c => HEAD[c.part] || plush && (c.part === 'plush' || c.part === 'deck') && c.y < 13 || c.part === 'acc' && c.y < T0 - 1); cells.clear();
    const skirt = plush || C.coat ? 0 : C.skirt || 0, sho = plush ? { col: C.foot || C.c } : C.shoe || G.SLP, long = plush || skirt > .7, tone = c => c === SKINC ? skin : c === G.SKIND ? K.k : c === NONE || c == null ? null : c;
    const pn = plush ? 1 : C.pants || 0, n = skirt ? 0 : Math.max(5, Math.round((LN - 2) * pn)), KN = 19, sk = skirt ? long ? 23 : 18 : 0, bare = (u, v) => tone(C.bare ? C.bare(u, v, K) : skin) || skin, sl = C.sleeve == null ? 1 : C.sleeve;
    const push = f < 4 ? [0, -1, 0, -1][f] : 0, legc = (u, v, k) => plush ? C.c : v < n ? C.leg && !skirt && tone(C.leg(Math.min(5, u + k * 3), Math.max(0, v), info(3, 13, CX))) || C.pc || C.c : C.boot && v > 12 - C.boot ? sho.col : C.sock && v >= 12 - C.sock ? G.SOCK : bare(u > 1 ? 0 : 1, Math.max(0, v));
    const kick = long || f > 3 ? [0, 0] : [[1, 0], [1, 1], [0, 1], [1, 1]][f];   // 0 是靠鏡頭那隻
    const color = (p, q) => { const aq = Math.abs(q), w = plush ? 4.4 : 3.6; if (p >= 0 && p < 11 && aq <= w - (p < 1 ? 1 : 0)) return ['tor', plush ? C.c : C.top && tone(C.top(Math.max(0, Math.min(6, Math.round(q) + 3)), Math.min(8, Math.max(0, Math.floor(p - 1))), { ...info(7, 9, CX), front: false })) || C.c];
      if (skirt && p >= 10 && p <= sk && aq <= w + (p - 10) * .07) return ['leg', tone(C.leg(Math.max(0, Math.min(6, Math.round(q) + 3)), Math.floor(p - 10), { ...info(7, LN, CX), front: false })) || C.sc || C.c];
      if (C.coat && !C.apron && p >= 10 && p < 17 && aq <= w) return ['coat', C.c];
      if (p >= 10) { const k = q > 0 ? 1 : 0; if (aq > w || p > 14 && aq < .6) return null; if (p > (kick[k] ? KN : 26)) return null; if (!kick[k] && p > 23) return ['shoe' + k, sho.slip && !plush && p < 25 ? skin : sho.col]; return ['leg' + k, legc(Math.floor(aq), Math.floor(p - 11), k)]; } return null; };
    const at = (a, b, part, c) => set(CX + a * m, OY + b, part, c), T = plush ? 4 : 3, top = [];
    // 遠的那隻手：從肩膀伸到家具邊，伸進去的看不到
    const armc = t => plush ? (t > .8 && C.paw || C.c) : t < sl ? C.c : skin, L = 12;
    const arm = (P0, k, tag, th = 2) => P0.forEach(([p, q], i) => { const a = Math.round(p - q), b = Math.round(-(p + q) / 2), h = !!k && i >= P0.length - 2; for (let u = 0; u < th; u++) at(a, b - u, (h ? 'hand' : 'arm') + tag, h ? G.HANDC : u ? armc(i / L) : sh(armc(i / L), -.16)); });
    const line = (p0, q0, p1, q1, n) => Array.from({ length: n + 1 }, (_, i) => [p0 + (p1 - p0) * i / n, q0 + (q1 - q0) * i / n]);
    if (f < 4) { [0, 1].forEach(w => arm(line(3 + w, 3, 7 + w + push, E, 12), 0, 1, plush ? 3 : 2)); }
    for (let a = -9; a <= 36; a++) for (let b = -20; b <= 8; b++) { const p = (a - 2 * b) / 2, q = (-2 * b - a) / 2, z = color(p, q); if (z) top.push([a + (p < 12 ? push : 0), b, ...z]); }
    for (let d = 0; d < T; d++) top.forEach(([a, b, pt, c]) => at(a, b - d, pt, d === T - 1 ? c : sh(c, d ? -.12 : -.2)));
    // 膝蓋以下往上踢：兩隻輪流
    [1, 0].forEach(k => { if (!kick[k]) return; const q = k ? 2 : -2, a = Math.round(KN - q), b = Math.round(-(KN + q) / 2) - 1, hi = f === 1 || f === 3 ? 6 : 8; for (let y = 0; y < hi; y++) for (let u = 0; u < (plush ? 4 : 3); u++) { const c = legc(u, 9 + Math.floor(y * 5 / hi), k); at(a - 1 + u + (y > 4 ? 1 : 0), b - y, 'leg' + k, u ? c : sh(c, .06)); } for (let y = 0; y < 2; y++) for (let u = 0; u < (y ? 5 : 4); u++) at(a - 1 + u + 1, b - hi - y, 'shoe' + k, y && sho.sole ? sho.sole : sho.col); });
    // 頭：整顆轉九十度，臉頰貼地板。頭頂朝身體外面
    const xs = hd.map(c => c.x), fc = hd.filter(c => c.part === 'face' || c.part === 'rim'), cx = CX, cy = T0 - 1, low = Math.max(...hd.filter(c => c.y < T0 + 1).map(c => (c.x - cx) * (G.flip ? 1 : 1)));
    const R = hd.map(c => { const u = cy - c.y, v = (c.x - cx) * m; return { c, a: -u - 1, b: v }; });   // 頭頂 → 往外；左邊臉 → 朝上
    const bot = Math.max(...R.filter(r => r.a < -2).map(r => r.b)); R.forEach(({ c, a, b }) => { const x = CX + (a + push) * m, y = OY + 3 + b - bot; if (y > H - 1) return; cells.set(key(x, y), { ...c, x, y }); });
    // 靠鏡頭的手：手肘撐開、手掌平貼地板
    if (f !== 5) arm([...line(3, -3, 5, -6, 4), ...line(4, -7, -1, -7.5, 5)], 1, 0, plush ? 3 : 2); else arm([...line(3, -3, 5, -6, 4), ...line(4, -7, -1, -7.5, 5)], 1, 0, 2);
  }

  const hook = () => { if (root.XiaodaoPose) root.XiaodaoPose.ACT.reach = reach; };

  // ---- 撈得到的東西：21 樣，照日期輪，大家同一天一樣。say 是撈到的時候那一句
  const ITEM = [
    ['note', '去年的紙條', '上面寫今天要早睡。|看字的樣子，是凌晨寫的'],
    ['caps', '七個瓶蓋', '店貓收的。|我數完，牠又數一次'],
    ['screw', '一顆螺絲', '多出來的。|家具都還站著，先不要問'],
    ['puzzle', '一片拼圖', '最後一片。|那盒去年就送人了'],
    ['tape', '捲尺', '本來要量放不放得進去。|它自己先進去了'],
    ['spoon', '布丁湯匙', '還沒拆。|那天應該是直接用倒的'],
    ['ear', '左邊的耳機', '右邊那個，|上禮拜才丟掉'],
    ['card', '黑桃七', '難怪那副牌，|一直玩不完'],
    ['car', '小汽車', '停得很正。|旁邊還有留開門的位子'],
    ['clip', '一排髮夾', '每次都說，|只是掉了一支'],
    ['manual', '冷氣說明書', '第一頁寫，|請妥善保存'],
    ['ball', '彈力球', '放在地上，|自己又滾回去了'],
    ['coaster', '杯墊', '桌上那一圈，|就是在等它'],
    ['plug', '轉接頭', '這是第一個。|家裡現在有四個'],
    ['thermo', '體溫計', '三十六度五。|底下今天沒有發燒'],
    ['bands', '橡皮筋一把', '便當留下來的。|算得出來吃了幾個'],
    ['nail', '指甲刀', '剪完左手以後，|就沒看過它'],
    ['ticket', '船票', '去對面島的，過期了。|那天大家都在找這張'],
    ['eraser', '橡皮擦', '有咬過。|看起來不像貓的牙齒'],
    ['cap', '筆蓋', '那枝筆，|上個月乾掉了'],
    ['fluff', '一團毛', '戳了一下。|沒有動，放心'],
  ].map(([k, n, say]) => ({ k, n, say })), N = ITEM.length, of = day => ITEM[((day % N) + N) % N];
  const TALK = { sofa: '趴下來了。|看不到，先用摸的', bed: '床底下比想像中遠。|再伸一點', mat: '踏墊掀起來看看。|先用摸的', got: '摸到了。|不知道是什麼', dog: '牠也把頭伸進去了。|沒有比較快', take: '等一下，|那是我先摸到的', back: '牠看完了，還我。|有一點濕', again: '這個撈過了。|看起來它比較喜歡底下' };

  // 小圖：R(顏色, x, y, 寬, 高)，外面自動描一圈
  const ART = {
    note(R) { R('#f3e6a6', 0, 0, 18, 15); R('#e2cf82', 0, 0, 18, 2); R('#fbf3cc', 14, 11, 4, 4); R('#d3bd6c', 14, 11, 1, 4); R('#d3bd6c', 14, 11, 4, 1); ['##.#.###', '.#.##.#.', '#.##.##'].forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') R('#6b6256', 3 + x + (x > 3 ? 1 : 0), 4 + y * 3, 1, 2); })); R('#b33a2f', 3, 13, 8, 1); },
    caps(R) { [[0, 8, '#c8524a'], [7, 9, '#4f86a8'], [14, 8, '#d9a53c'], [3, 3, '#5d8f5f'], [10, 4, '#c9c4ba'], [16, 2, '#c8524a'], [8, -2, '#d9a53c']].forEach(([x, y, c]) => { R(mix(c, '#33262a', .5), x - 1, y + 1, 8, 4); R(mix(c, '#33262a', .2), x, y + 3, 6, 1); R(c, x, y, 6, 3); R(c, x + 1, y - 1, 4, 5); R(mix(c, '#ffffff', .5), x + 1, y, 2, 1); [0, 2, 4].forEach(i => R(mix(c, '#33262a', .35), x + i, y + 4, 1, 1)); }); },
    screw(R) { R('#c6cbd0', 0, 0, 10, 3); R('#e8ecef', 1, 0, 6, 1); R('#6a7178', 4, 0, 2, 2); R('#9aa1a8', 1, 3, 8, 1); for (let y = 0; y < 5; y++) { R('#b4bac0', 3, 4 + y * 2, 4, 1); R('#7d848b', 3, 5 + y * 2, 4, 1); R('#dfe3e6', 3, 4 + y * 2, 1, 1); } R('#9aa1a8', 4, 14, 2, 2); },
    puzzle(R) { R('#7fb0c9', 0, 4, 14, 12); R('#a9cfe0', 0, 4, 14, 1); R('#5c8ba4', 0, 15, 14, 1); R('#7fb0c9', 5, 0, 4, 4); R('#a9cfe0', 5, 0, 4, 1); R('#7fb0c9', 14, 8, 4, 4); R('#f1eadb', 2, 7, 5, 2); R('#f1eadb', 3, 6, 3, 1); R('#6f9a5a', 0, 12, 14, 3); R('#86b06f', 3, 11, 6, 1); },
    tape(R) { R('#e0b23a', 0, 0, 13, 12); R('#f3d272', 1, 0, 10, 1); R('#b98a24', 0, 11, 13, 1); R('#4a4e54', 3, 3, 7, 6); R('#70767d', 4, 3, 5, 1); R('#e8ecef', 5, 5, 3, 2); R('#f4ecd0', 13, 9, 11, 3); for (let i = 0; i < 5; i++) R('#7a6d58', 14 + i * 2, 9, 1, i % 2 ? 1 : 2); R('#9aa1a8', 23, 8, 2, 5); },
    spoon(R) { R('#dfeaf0', 0, 2, 26, 9); R('#f4fafc', 0, 2, 26, 1); R('#bfd0da', 0, 10, 26, 1); [0, 25].forEach(x => [2, 4, 6, 8, 10].forEach(y => R('#aebfca', x, y, 1, 1))); R('#fffdf6', 3, 4, 7, 5); R('#fffdf6', 4, 3, 5, 7); R('#d9d2c2', 5, 5, 3, 3); R('#fffdf6', 10, 6, 12, 2); R('#d9d2c2', 10, 8, 12, 1); },
    ear(R) { R('#f6f4ef', 2, 0, 8, 8); R('#f6f4ef', 1, 1, 10, 6); R('#ffffff', 3, 1, 3, 2); R('#cfcac0', 2, 7, 8, 1); R('#5a5650', 1, 3, 2, 3); R('#8a857c', 0, 3, 1, 3); R('#f6f4ef', 7, 7, 4, 9); R('#dcd7cd', 10, 7, 1, 9); R('#a9a49a', 7, 15, 4, 1); R('#8e8070', 7, 10, 2, 1); },
    card(R) { R('#fbf8f0', 0, 0, 15, 20); R('#e4dccb', 14, 1, 1, 19); R('#e4dccb', 0, 19, 15, 1); const sp = (x, y) => { R('#2f3036', x + 1, y, 1, 1); R('#2f3036', x, y + 1, 3, 1); R('#2f3036', x + 1, y + 2, 1, 1); }; R('#2f3036', 1, 1, 3, 1); R('#2f3036', 3, 2, 1, 1); R('#2f3036', 2, 3, 1, 2); [[4, 3], [9, 3], [6.5, 6], [4, 9], [9, 9], [4, 14], [9, 14]].forEach(([x, y]) => sp(Math.floor(x), y)); },
    car(R) { R('#c8524a', 0, 5, 24, 6); R('#e58a80', 1, 5, 21, 1); R('#9a3a34', 0, 10, 24, 1); R('#c8524a', 5, 0, 12, 5); R('#e58a80', 6, 0, 9, 1); R('#bfe0ea', 6, 2, 4, 3); R('#bfe0ea', 12, 2, 4, 3); R('#f6e08a', 0, 7, 2, 2); R('#f3eee4', 22, 7, 2, 2); [3, 16].forEach(x => { R('#3a3a40', x, 9, 5, 5); R('#c9c4ba', x + 2, 11, 1, 1); }); },
    clip(R) { R('#efe5d2', 0, 0, 24, 18); R('#fbf5e8', 0, 0, 24, 1); R('#d8caaf', 0, 17, 24, 1); ['#4a4250', '#b98a24', '#c8788a', '#4a4250', '#5c8ba4'].forEach((c, i) => { if (i === 3) return; R(c, 2 + i * 4.4, 3, 1, 12); R(c, 4 + i * 4.4, 3, 1, 11); R(c, 3 + i * 4.4, 2, 1, 1); R(mix(c, '#ffffff', .4), 2 + i * 4.4, 4, 1, 2); }); R('#d8caaf', 16, 4, 1, 10); R('#d8caaf', 17, 3, 1, 1); },
    manual(R) { R('#f1eee6', 0, 0, 17, 21); R('#5c8ba4', 0, 0, 17, 5); R('#7fb0c9', 0, 0, 17, 1); R('#f1eee6', 3, 2, 9, 1); R('#dfe5e8', 3, 8, 11, 5); R('#ffffff', 3, 8, 11, 1); R('#8b979e', 4, 11, 9, 1); [4, 7, 10].forEach(x => R('#a9cfe0', x, 14, 1, 2)); R('#c9c2b2', 3, 18, 9, 1); R('#d8d2c4', 16, 1, 1, 20); R('#e2dccd', 12, 16, 5, 5); R('#c9c2b2', 12, 16, 1, 5); },
    ball(R) { const r = 7.5; for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const d = Math.hypot(x - 7, y - 7); if (d > r - .3) continue; const s = (x * .8 + y + Math.sin(x * .7) * 2) % 9; R(s < 3 ? '#e58a80' : s < 6 ? '#f3d272' : '#7fb0c9', x, y); if (d > 5.6 && y > 8) R(mix(s < 3 ? '#e58a80' : s < 6 ? '#f3d272' : '#7fb0c9', '#33262a', .22), x, y); } R('#ffffff', 4, 3, 3, 2); R('#ffffff', 3, 4, 1, 2); },
    coaster(R) { for (let y = 0; y < 17; y++) for (let x = 0; x < 20; x++) { const d = Math.hypot((x - 9.5) / 10, (y - 8) / 8.5); if (d > 1) continue; R(d > .86 ? '#a47a4c' : (x + y) % 4 === 0 ? '#c69c69' : '#d4ad7c', x, y); if (d > .5 && d < .62) R('#a8835a', x, y); } R('#e6c79c', 4, 3, 5, 1); },
    plug(R) { R('#f3eee4', 0, 3, 14, 13); R('#fffdf8', 0, 3, 14, 1); R('#cfc8ba', 0, 15, 14, 1); R('#cfc8ba', 13, 4, 1, 12); [3, 9].forEach(x => { R('#b98a24', x, -2, 2, 5); R('#e6c46a', x, -2, 1, 5); }); R('#5a5650', 3, 7, 2, 4); R('#5a5650', 9, 7, 2, 4); R('#5a5650', 6, 12, 2, 2); },
    thermo(R) { R('#f6f4ef', 0, 2, 20, 7); R('#ffffff', 0, 2, 20, 1); R('#cfcac0', 0, 8, 20, 1); R('#8fb9a6', 0, 2, 3, 7); R('#cfe0c8', 6, 4, 10, 3); [[7, 4], [10, 4], [13, 4]].forEach(([x, y]) => R('#4c6a52', x, y, 2, 3)); R('#cfe0c8', 7, 5, 1, 1); R('#4c6a52', 12, 6, 1, 1); R('#dcd7cd', 20, 4, 5, 3); R('#9aa1a8', 25, 4, 3, 3); R('#e8ecef', 25, 4, 3, 1); },
    bands(R) { const O = (cx, cy, a, b, c) => { for (let t = 0; t < 90; t++) R(c, cx + Math.cos(t / 90 * 6.283) * a, cy + Math.sin(t / 90 * 6.283) * b); }; O(8, 8, 7, 5, '#d8a24a'); O(12, 6, 6, 6, '#c8524a'); O(13, 10, 8, 4, '#e0b56a'); O(7, 5, 5, 4, '#6f9a5a'); O(11, 9, 4, 6, '#d8a24a'); },
    nail(R) { R('#c6cbd0', 0, 7, 22, 3); R('#e8ecef', 0, 7, 20, 1); R('#8b9299', 0, 10, 22, 1); R('#c6cbd0', 0, 12, 20, 2); R('#8b9299', 0, 14, 20, 1); R('#c6cbd0', 0, 8, 2, 6); R('#6a7178', 20, 9, 2, 1); R('#9aa1a8', 17, 5, 3, 8); R('#c8524a', 2, 3, 15, 2); R('#e58a80', 2, 3, 13, 1); R('#c8524a', 13, 4, 5, 2); },
    ticket(R) { R('#dcebee', 0, 0, 26, 14); R('#f4fafb', 0, 0, 26, 1); R('#4f86a8', 0, 0, 5, 14); R('#7fb0c9', 0, 0, 5, 1); [1, 4, 7, 10].forEach(y => R('#a9bfc6', 19, y, 1, 2)); R('#4f86a8', 8, 8, 9, 2); R('#4f86a8', 9, 10, 7, 1); R('#f3eee4', 10, 5, 4, 3); R('#c8524a', 12, 3, 2, 2); R('#a9bfc6', 7, 12, 11, 1); R('#b33a2f', 21, 4, 3, 1); R('#b33a2f', 21, 6, 3, 1); R('#b33a2f', 21, 8, 3, 1); },
    eraser(R) { R('#4f86a8', 6, 2, 15, 10); R('#7fb0c9', 6, 2, 15, 1); R('#f6f4ef', 6, 5, 15, 3); R('#365f78', 6, 11, 15, 1); R('#f7f2ea', 0, 2, 6, 10); R('#d9d1c4', 0, 11, 6, 1); [[-0, 2], [0, 5], [0, 8]].forEach(([x, y]) => R('#c4b9a8', x, y, 2, 1)); R('#c4b9a8', 2, 4, 1, 2); R('#c4b9a8', 3, 8, 1, 2); R('#8d8c90', 0, 10, 2, 2); },
    cap(R) { R('#365f78', 0, 2, 19, 6); R('#5c8ba4', 1, 2, 16, 2); R('#274657', 0, 7, 19, 1); R('#22303a', 18, 3, 2, 4); R('#c9c4ba', 0, 2, 2, 6); R('#d8b45a', 2, 0, 13, 1); R('#d8b45a', 2, 0, 1, 2); R('#a8842f', 14, 0, 2, 2); },
    fluff(R) { for (let y = 0; y < 14; y++) for (let x = 0; x < 20; x++) { const d = Math.hypot((x - 9.5) / 9.5, (y - 7.5) / 6.8), n = (x * 7 + y * 13 + x * y) % 5; if (d > .78 + n * .055) continue; R(n === 0 ? '#a49c92' : n === 1 ? '#c9c2b8' : d > .6 ? '#aea69c' : '#bab2a8', x, y); } [[2, 0], [17, 1], [-1, 8], [20, 10], [11, -1]].forEach(([x, y]) => R('#a49c92', x, y)); R('#e2ddd4', 6, 4, 4, 1); R('#d8a24a', 13, 9, 3, 1); },
  };
  const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => { const p = hx(a), q = hx(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const memo = {}; function cells(k) { if (memo[k]) return memo[k]; const M = new Map(), R = (c, x, y, w = 1, h = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = Math.round(x) + i, b = Math.round(y) + j; M.set(a + ',' + b, [a, b, c]); } }; ART[k](R); const E = new Map(); M.forEach(([a, b, c]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const id = (a + u) + ',' + (b + v); if (!M.has(id)) E.set(id, [a + u, b + v, mix(c, '#33262a', .62)]); })); const L = [...E.values(), ...M.values()], x0 = Math.min(...L.map(q => q[0])), y0 = Math.min(...L.map(q => q[1])); L.forEach(q => { q[0] -= x0; q[1] -= y0; }); return memo[k] = { L, w: Math.max(...L.map(q => q[0])) + 1, h: Math.max(...L.map(q => q[1])) + 1 }; }
  function icon(k, z = 2) { const { L, w, h } = cells(k), c = root.document.createElement('canvas'); c.width = w * z; c.height = h * z; const g = c.getContext('2d'); L.forEach(([a, b, q]) => { g.fillStyle = q; g.fillRect(a * z, b * z, z, z); }); return c; }
  // 畫在房間裡的小小一個：抽樣縮成七顆寬
  const minis = {}; function mini(k) { if (minis[k]) return minis[k]; const { L, w, h } = cells(k), s = Math.max(w / 7, h / 6), M = new Map(L.map(q => [q[0] + ',' + q[1], q[2]])), o = [], W = Math.round(w / s), H = Math.round(h / s); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = M.get(Math.floor((x + .5) * s) + ',' + Math.floor((y + .5) * s)); if (c) o.push([x - (W >> 1), y - H + 1, c]); } const S = new Set(o.map(q => q[0] + ',' + q[1])), e = []; o.forEach(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v]) => { const id = (x + u) + ',' + (y + v); if (!S.has(id)) { S.add(id); e.push([x + u, y + v, '#4a3f3a']); } })); return minis[k] = e.concat(o); }

  // ---- 在哪裡：這一間的沙發；整棟都沒有沙發找床；都沒有就大門的踏墊
  const NOT = { bb1: 1, bed6: 1, bed7: 1, lamp1: 1, rk3: 1, store12: 1, bf14: 1, cl6: 1 }, kindOf = (X, k) => { const f = X.FURN[k]; return !f || NOT[k] || !/^[a-z]/.test(k) ? '' : /沙發/.test(f.name) ? 'sofa' : /床|大通鋪/.test(f.name) ? 'bed' : ''; };
  const HEADPX = Array.from({ length: 48 }, (_, i) => [(i % 6) * 3 - 8, -2 * (i / 6 | 0)]), seen = (vis, i, j) => !vis || vis(i, j, HEADPX) < 14;   // 趴下去那顆頭看不看得到
  const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  function spotOf(S, X, ST, fi, r, busy, vis) {   // busy：有人坐著的格子；vis(i, j, 顆) 被家具擋住幾顆
    const L0 = dustPx(0), hide = (i, j) => (vis ? vis(i, j, L0) / L0.length * 60 : 0) + ((busy || []).some(([a, b]) => { const d = a + b + 1 - i - j, e = a - b - i + j; return d > .2 && d < 5 && Math.abs(e) < 2; }) ? 60 : 0);
    const fls = X.floorsOf(S), all = fls.flatMap(f => f.rooms.flatMap(q => X.placedIn(S, q.id))), kind0 = ['sofa', 'bed'].find(n => all.some(t => kindOf(X, t.key) === n)) || 'mat';
    const g0 = ST.walkGrid(S, r, fi), g = { door: g0.door, free: (x, y) => g0.free(x, y) && !(busy || []).some(c => c[0] === x && c[1] === y) }; const door = () => { if (fi || r.id !== 'main') return null; const x = Math.max(0, Math.min(r.w - 3, Math.round(r.w / 2 - 1.43))), e = r.h - 1.6, ok = (a, b) => g.free(a, b) || g.door.has(a + ',' + b), f = [0, 1, 2].every(k => ok(x + k, r.h - 1)) && [0, 1].every(k => ok(x + k, r.h - 2) && ok(x + k, r.h - 3)) && seen(vis, x + 2.9, e + .85); if (!f && !ok(x + 1, r.h - 2)) return null; return { kind: 'mat', id: 'mat', side: 'j', s0: x, edge: e, body: f, i: x + 1.43, j: e + .22 }; }; if (kind0 === 'mat') return door();
    let best = null; X.placedIn(S, r.id).forEach(t => { if (kindOf(X, t.key) !== kind0) return; const C = new Set(X.cellsOf(t.key, t.rot).map(([a, b]) => (t.at[0] + a) + ',' + (t.at[1] + b))), fr = FRONT[(t.rot | 0) & 3];
      [...C].forEach(q => { const [x, y] = q.split(',').map(Number); [['j', 0, 1], ['i', 1, 0]].forEach(([side, dx, dy]) => { if (C.has((x + dx) + ',' + (y + dy)) || !g.free(x + dx, y + dy)) return; const j = side === 'j', s = (j ? x : y) - 1, at = k => j ? [s + k, y + 1] : [x + 1, s + k], run = k => C.has(j ? (s + k) + ',' + y : x + ',' + (s + k)), body = [0, 1, 2].every(k => g.free(...at(k))) && (j ? seen(vis, s + 2.9, y + 1.85) : seen(vis, x + 1.85, s + 2.9));
        const h = hide(j ? s + 1.43 : x + 1.22, j ? y + 1.22 : s + 1.43), sc = (body ? 100 : 0) + (fr[0] === dx && fr[1] === dy ? 20 : 0) + (run(0) ? 3 : 0) + (run(2) ? 3 : 0) + (run(3) ? 1 : 0) + ([0, 1, 2].every(k => { const [a, b] = at(k); return g.free(a + dx, b + dy); }) ? 4 : 0) - h; if (!best || sc > best.sc) { const e = (j ? y : x) + 1; best = { kind: kind0, hid: h, id: t.id, key: t.key, side, s0: s, edge: e, body, sc, r3: run(3), i: j ? s + 1.43 : e + .22, j: j ? e + .22 : s + 1.43 }; } }); }); });
    return best && best.hid >= 40 ? door() || best : best; }   // 整團被擋住：改放門口踏墊
  const pt = (sp, s, o) => sp.side === 'j' ? { i: sp.s0 + s, j: sp.edge + o } : { i: sp.edge + o, j: sp.s0 + s };

  // 房間裡的一小團灰塵（還沒撈）、一個小紙箱（今天撈過了）、踏墊
  const DUST = [['...aa..a..', '..accb....', '.abccccba.', 'abcccbcbba', '.abbbbbba.'], ['..aa...a..', '..abccb...', '.abcccccb.', 'abbccbcbba', '.abbbbbba.']], DC = { a: '#958c82', b: '#b9b0a6', c: '#ece7de' };
  const rows = (R, P, ox, oy) => R.flatMap((r, y) => [...r].map((c, x) => c === '.' ? null : [x + ox, y + oy, P[c]]).filter(Boolean));
  const DN = { a: '#e6ded2', b: '#ffffff', c: '#ffffff' }, dustPx = (f, nt) => Array.from({ length: 8 }, (_, a) => [a - 4, 1, '#6f6257']).concat(rows(DUST[f % 2], nt ? DN : DC, -5, -4));
  const BOX = ['.kkkkkkkkkk.', 'klllllllllhk', 'kmmmmmmmmmmk', 'kbbbbttbbbbk', 'kbbbbttbbbbk', 'kbbbbttbbbbk', 'kddddttddddk', '.kkkkkkkkkk.'], boxPx = () => rows(BOX, { k: '#6d4c30', l: '#e2bd8a', h: '#f0d3a6', m: '#a97e50', b: '#c99a66', d: '#b98956', t: '#eadfc4' }, -6, -7);
  function matPx(up) { const o = []; for (let v = 0; v < 12; v++) for (let u = 0; u < 24; u++) { const a = u - v, b = Math.floor((u + v) / 2); o.push([a, b, (u < 2 || u > 21 || v < 1 || v > 10) ? '#7a5a3a' : (u + v) % 3 ? '#a88457' : '#957248']); } o.slice().forEach(([a, b, c]) => { const e = o.find(q => q[0] === a && q[1] === b + 1); if (!e) o.push([a, b + 1, '#5d442c']); }); return up ? o.map(([a, b, c]) => [a, b - (a > -4 && a < 6 && b > 8 ? 2 : 0), c]) : o; }
  const prop = (p, px, r = 14, top = 20) => Object.assign({ prop: true, z: 0, r, top, px }, p);
  function attach(A, sp, done) { const c = calm(), L = [prop(pt(sp, 1.43, .24), () => done ? boxPx() : dustPx(c ? 0 : Math.floor(performance.now() / 520), A.night), 8, 10)]; if (sp.kind === 'mat') L.unshift(prop({ i: sp.s0 + .5, j: sp.edge - 1, over: -3 }, () => MAT, 26, 6)); A.props = (A.props || []).concat(L); return { sp, done, at: pt(sp, 1.43, .24) }; }
  const MAT = matPx(0);
  const hit = (A, w, x, y, k) => { const [a, b] = A.iso(w.at.i, w.at.j, 0), dx = (x - a) * k, dy = (y - (b - 3)) * k; return Math.abs(dx) <= 23 && Math.abs(dy) <= 23 ? Math.hypot(dx, dy) : null; };

  // ---- 記在這支手機：got 是撈過哪幾樣（代號 → 哪一天），換帳號就換一份
  function store(key, who) { const read = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }, me = () => { const a = read(); return a[who()] || { d: -1, got: {} }; };
    return { get: me, add: (day, k) => { const a = read(), m = me(), old = m.got[k] != null; m.d = day; if (!old) m.got[k] = day; a[who()] = m; try { localStorage.setItem(key, JSON.stringify(a)); } catch (e) { /* 存不了就只看這一次 */ } return old; } }; }

  // ---- 撈的畫面
  const CSS = `.und{position:fixed;inset:0;z-index:150;background:rgba(30,26,24,.72);display:flex;align-items:center;justify-content:center;padding:16px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.und-c{width:100%;max-width:344px;background:rgb(var(--wabi-bg));color:rgb(var(--wabi-text));box-shadow:0 12px 40px rgba(0,0,0,.35);max-height:100%;display:flex;flex-direction:column}
.und-s{position:relative;display:block;width:100%;aspect-ratio:86/62;overflow:hidden;cursor:pointer;background:#cbb591}.und-s canvas{width:100%;height:100%;display:block;image-rendering:pixelated}
.und-t{min-height:112px;display:flex;align-items:center;gap:14px;padding:14px 18px;font-family:'Noto Serif TC',serif;font-size:16px;line-height:1.75;letter-spacing:.04em}
.und-i{flex:none;width:84px;height:84px;display:flex;align-items:center;justify-content:center;background:rgb(var(--wabi-sub) / .4)}.und-i canvas,.und-g canvas{image-rendering:pixelated;max-width:84%}
.und-t b{display:block;font-weight:500;font-size:13px;letter-spacing:.12em;color:rgb(var(--wabi-accent));font-family:'Noto Sans TC',sans-serif}
.und-b{display:flex;gap:10px;padding:0 18px 18px}.und-b button{flex:1;min-height:46px;border:1px solid rgb(var(--wabi-accent) / .6);background:none;color:inherit;font:14px 'Noto Sans TC',sans-serif;letter-spacing:.1em}.und-b button.und-m{background:rgb(var(--wabi-text));color:rgb(var(--wabi-bg));border-color:transparent}.und-b[data-off]{visibility:hidden}
.und-h{padding:22px 18px 6px;text-align:center;font:500 18px 'Noto Serif TC',serif;letter-spacing:.14em}.und-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px 18px;overflow-y:auto;overscroll-behavior:contain;min-height:0;align-content:start}
.und-g button,.und-g div{box-sizing:border-box;height:96px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:10px 2px 8px;background:rgb(var(--wabi-sub) / .35);border:1px solid transparent;color:inherit;font:12px 'Noto Sans TC',sans-serif;letter-spacing:.04em}.und-g button>span:first-child,.und-g div>span:first-child{flex:1;display:flex;align-items:center;justify-content:center;width:100%}.und-g button[aria-pressed=true]{border-color:rgb(var(--wabi-accent))}.und-g div{background:none;border:1px dashed rgb(var(--wabi-accent) / .45);color:rgb(var(--wabi-accent))}
.und-l{min-height:74px;padding:10px 18px;text-align:center;font:15px/1.75 'Noto Serif TC',serif;display:flex;align-items:center;justify-content:center}@media(max-width:340px){.und-t{font-size:15px;padding:12px 14px;gap:11px}.und-i{width:72px;height:72px}}.und-t .und-n,.und-l .und-n{display:inline-block}`;
  const wrap = t => t.split('|').map(q => `<span class="und-n">${q}</span>`).join(''), CW = 86, CH = 62;
  let cur = null;

  // 只看得到一隻手：從畫面下面伸過來（沒照過鏡子、或地方太小趴不下）
  function armPx(sp, f, off = 0, cut = 0) { const m = sp.side === 'j' ? 1 : -1, k = [0, 2, 1, 3][f % 4] - off, o = [], put = (x, y, c) => { const v = y - cut * 6; if (cut ? v > 0 : y <= 10 && y >= -10 + (x * m - 19) / 2) o.push([x + cut * 12 * m, v, c]); };
    for (let i = 0; i < 90; i++) { const x = (25 - i) * m, y = Math.floor((i - 25) / 2), t = i + k; if (t < 0) continue; const sl = t > 34, h = t < 9 ? [2, 3, 3, 4, 4, 4, 3, 3, 3][t] : sl ? 4 : 3; for (let u = -h; u <= h; u++) { const e = Math.abs(u) === h; put(x, y + u - 2, sl ? e || t === 35 ? '#4d6670' : u > 1 ? '#6d8f99' : t % 9 < 2 ? '#a3c0c8' : '#86aab4' : e || t === 0 ? '#8a5a42' : u > 1 ? '#d9a680' : u < -1 ? '#f8dcc0' : '#efc6a0'); } } return o; }

  function open(o) {
    if (cur) return; const D = root.document, el = D.createElement('div'), slow = calm(), item = o.item; if (!D.getElementById('undCss')) { const c = D.createElement('style'); c.id = 'undCss'; c.textContent = CSS; D.head.appendChild(c); }
    el.className = 'und'; el.id = 'under'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); D.body.appendChild(el);
    let raf = 0, dead = false, leaving = false, was = D.activeElement; cur = { back: () => close(), el, skip: () => { }, step: () => { } };
    const close = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); root.removeEventListener('keydown', esc); el.remove(); cur = null; if (was && was.focus) try { was.focus({ preventScroll: true }); } catch (e) { /* 原本那顆不在了 */ } o.closed && o.closed(); };
    const leave = () => { if (leaving || dead) return; leaving = true; if (history.state && history.state.under) { history.back(); setTimeout(close, 600); } else close(); }, esc = e => { if (e.key === 'Escape') leave(); }; root.addEventListener('keydown', esc);
    history.pushState({ under: 1 }, ''); el.addEventListener('click', e => { if (e.target === el) leave(); });

    // 「沒有要用，但先留著」
    function page() { cancelAnimationFrame(raf); const got = o.store.get().got, L = ITEM.filter(q => got[q.k] != null).sort((a, b) => got[b.k] - got[a.k]); el.innerHTML = `<div class="und-c"><div class="und-h">沒有要用，但先留著</div><div class="und-g">${L.map((q, i) => `<button type="button" data-k="${q.k}" aria-pressed="${!i}"><span></span><span>${q.n}</span></button>`).join('')}${L.length < N ? '<div><span></span><span>明天再撈</span></div>' : ''}</div><div class="und-l"></div><div class="und-b"><button type="button" data-u="save">${o.saveText || '存圖'}</button><button type="button" class="und-m" data-u="x">收好</button></div></div>`;
      const line = q => { el.querySelector('.und-l').innerHTML = `<span>${wrap(q.say)}</span>`; }; el.querySelectorAll('.und-g button').forEach(b => { b.firstChild.appendChild(icon(b.dataset.k, 2)); b.onclick = () => { el.querySelectorAll('.und-g button').forEach(q => q.setAttribute('aria-pressed', q === b)); line(ITEM.find(q => q.k === b.dataset.k)); }; });
      const d = el.querySelector('.und-g div'); if (d) { const c = D.createElement('canvas'); c.width = 24; c.height = 16; const g = c.getContext('2d'); rows(DUST[0], DC, 0, 0).forEach(([a, b, q]) => { g.fillStyle = q; g.fillRect(a * 4, b * 4, 4, 4); }); d.firstChild.appendChild(c); }
      line(L[0] || ITEM[0]); el.querySelector('[data-u=x]').onclick = leave; const sv = el.querySelector('[data-u=save]'); sv.onclick = () => { sv.disabled = true; Promise.resolve(o.save(sheet(L, o.name))).catch(() => { }).then(() => { sv.disabled = false; }); }; sv.focus({ preventScroll: true }); }
    if (o.page) { page(); return cur; }

    el.innerHTML = `<div class="und-c"><div class="und-s"><canvas width="${CW * 4}" height="${CH * 4}"></canvas></div><div class="und-t" aria-live="polite"></div><div class="und-b" data-off><button type="button" data-u="page">看收起來的</button><button type="button" class="und-m" data-u="x">先留著</button></div></div>`;
    const box = el.querySelector('.und-s'), cv = box.firstChild, g = cv.getContext('2d'), tx = el.querySelector('.und-t'), sp = o.spot, E = o.scene(), A = E.A, me = o.me && sp.body ? o.me : null, PT = root.XiaodaoPets, cat = o.cat, dog = o.dog, dir = sp.side === 'j' ? 1 : 0, inDir = sp.side === 'j' ? 2 : 3, m = dir ? 1 : -1; g.imageSmoothingEnabled = false;
    A.walkers = []; A.pets = []; A.me = []; let said = '', T = 0, last = 0, done = false; const say = k => { if (said === k) return; said = k; tx.innerHTML = `<span>${wrap(TALK[k])}</span>`; };
    const F = (t, n) => Math.floor(t * n), P = [], S0 = { grab: cat ? 4.5 : 0, end: cat ? 9.4 : 4.4 }, PULL = 3.3, hand = me ? pt(sp, 2.5, 1.72) : pt(sp, 1.43, .7), far = me ? pt(sp, 4.6, 5) : pt(sp, 4.2, 4.6);
    if (sp.kind === 'mat') P.push(prop({ i: sp.s0 + .5, j: sp.edge - 1, over: -3 }, () => T < PULL ? MATUP : MAT, 26, 8));
    if (me) { root.XiaodaoUnder.hook(); P.push(prop(pt(sp, 2.1, .85), () => { const f = T < .5 ? 5 : T < PULL ? (slow ? 0 : F(T, 4.5) % 4) : 4, L = root.XiaodaoAvatar.pixels(me.who, me.wear, { dir, act: 'reach', f, x: '{"e":10}' }); return f < 4 ? [...slit(), ...L] : L; }, 46, 44)); }
    else P.push(prop({ ...pt(sp, 1.43, 1.6), over: 6 }, () => T < PULL ? [...slit(), ...armPx(sp, slow ? 0 : F(T, 4.5))] : armPx(sp, 0, 9), 90, 30), prop({ ...pt(sp, 1.43, 3.4), over: 6 }, () => armPx(sp, T < PULL ? slow ? 0 : F(T, 4.5) : 0, T < PULL ? 0 : 9, 1.8), 90, 0));
    function slit() { const L = [], p0 = me ? pt(sp, 2.1, .85) : pt(sp, 1.43, 1.6), q = pt(sp, 1.43, 0), [a0, b0] = A.iso(p0.i, p0.j, 0), [a1, b1] = A.iso(q.i, q.j, 0); for (let i = -5; i <= 5; i++) { const x = Math.round(a1 - a0) + i, y = Math.round(b1 - b0 + i * m / 2); L.push([x, y - 1, '#2b2422'], [x, y, '#3a302c']); if (Math.abs(i) < 4) L.push([x, y - 2, '#2b2422']); } return L; }
    const lerp = (a, b, k) => ({ i: a.i + (b.i - a.i) * k, j: a.j + (b.j - a.j) * k }), clamp = v => Math.max(0, Math.min(1, v));
    const it = prop({ ...hand, over: 9 }, () => T >= PULL && !(cat && T >= S0.grab && T < 8.2) ? mini(item.k) : [], 10, 12); P.push(it);
    if (dog) { const ds = sp.r3 || sp.kind === 'mat' ? 3.5 : 3.25, a = pt(sp, ds, 4.5), b = pt(sp, ds, .45), w = prop({ ...a }, () => { const k = clamp((T - .7) / 1.1), q = lerp(a, b, k); w.i = q.i; w.j = q.j; const L = PT.pixels(dog, { act: k < 1 ? 'walk' : 'eat', f: slow ? 0 : F(T, k < 1 ? 9 : 5), dir: k < 1 ? inDir : dir }); return k < 1 ? L : L.filter(q2 => q2[0] * m < 4).concat([0, 1, 2, 3, 4, 5].flatMap(n => [-3, -2, -1].slice(n > 4 ? 1 : 0).map(v => [(3 + n) * m, v + (n >> 1), '#2b2422']))); }, 20, 26); P.push(w); }
    if (cat) { const st = me ? pt(sp, 3.1, 1.9) : pt(sp, 2.2, 1), w = prop({ ...far }, () => { const inT = clamp((T - 3.5) / .9), outT = clamp((T - 5) / .8), bk = clamp((T - 7.3) / .9), k = T < 5 ? inT : T < 7.3 ? 1 - outT : bk, q = lerp(far, st, k), walk = k > 0 && k < 1; w.i = q.i; w.j = q.j; if (k <= 0) return []; const away = T >= 5 && T < 7.3, d = away ? (sp.side === 'j' ? 0 : 1) : inDir, act = walk ? 'walk' : T < 5 ? 'eat' : 'sit', L = PT.pixels(cat, { act: act === 'sit' ? 'sit' : act, f: slow ? 0 : F(T, act === 'walk' ? 12 : 4), dir: act === 'walk' ? d : 1 - dir }); const mo = T >= S0.grab && T < 8.2; if (!mo) return L; const X0 = act === 'walk' ? (d === 1 || d === 2 ? 1 : -1) : dir ? -1 : 1; return L.concat(mini(item.k).map(([a, b, c]) => [a + X0 * 9, b - 4, c])); }, 26, 28); P.push(w); }
    A.props = (A.props || []).concat(P);
    const mid = me ? A.iso(pt(sp, 1.75, .75).i, pt(sp, 1.75, .75).j, 9) : A.iso(pt(sp, 1.6, .6).i, pt(sp, 1.6, .6).j, 8), W = E.cv.width, H = E.cv.height, cx = Math.round(Math.max(0, Math.min(W - CW, mid[0] - CW / 2))), cy = Math.round(Math.max(0, Math.min(H - CH, mid[1] - CH / 2))), ec = E.cv.getContext('2d');
    const paint = () => { A.frame(ec, T); g.fillStyle = o.night ? '#1d2030' : '#cbb591'; g.fillRect(0, 0, CW * 4, CH * 4); g.drawImage(E.cv, cx, cy, CW, CH, 0, 0, CW * 4, CH * 4); };
    function finish() { done = true; const old = o.gotNow(item); tx.innerHTML = ''; const i = D.createElement('span'); i.className = 'und-i'; i.appendChild(icon(item.k, 3)); tx.appendChild(i); const s = D.createElement('span'); s.innerHTML = `<b>${item.n}</b>${wrap(old ? TALK.again : item.say)}`; tx.appendChild(s); const b = el.querySelector('.und-b'); b.removeAttribute('data-off'); b.querySelector('[data-u=x]').focus({ preventScroll: true }); }
    const lines = () => { if (done) return; say(T < 1.9 ? sp.kind : T < PULL - .4 ? (dog ? 'dog' : sp.kind) : !cat || T < S0.grab ? 'got' : T < 8.2 ? 'take' : 'back'); };
    const step = t => { T = t; lines(); paint(); if (T >= S0.end && !done) finish(); }; cur.step = step; cur.len = S0.end; cur.skip = () => { if (!done && T > .4) { T = S0.end; step(T); } };
    box.onclick = () => cur.skip(); el.querySelector('[data-u=x]').onclick = leave; el.querySelector('[data-u=page]').onclick = page; let k0 = -1; step(0);
    const loop = n => { if (dead) return; raf = requestAnimationFrame(loop); if (cur.hold || D.visibilityState !== 'visible') { last = n; return; } const dt = Math.min(.1, (n - (last || n)) / 1000); last = n; T += dt; const k = Math.floor(T * 14); if (k === k0) return; k0 = k; if (done && (slow || T > S0.end + 1)) { cancelAnimationFrame(raf); return; } step(T); };
    raf = requestAnimationFrame(loop); return cur;
  }
  const MATUP = matPx(1);

  // 存成一張圖
  function sheet(L, name) { const D = root.document, cols = L.length > 6 ? 2 : 1, rowsN = Math.max(1, Math.ceil(L.length / cols)), RH = 180, W = 1080, H = 230 + rowsN * RH + 130, c = D.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), SE = "'Noto Serif TC',serif", SA = "'Noto Sans TC',sans-serif"; g.fillStyle = '#efe3cd'; g.fillRect(0, 0, W, H); g.fillStyle = '#c99a66'; g.fillRect(0, 0, W, 26); g.fillRect(0, H - 26, W, 26); g.fillStyle = '#eadfc4'; g.fillRect(W / 2 - 50, 0, 100, 26); g.fillRect(W / 2 - 50, H - 26, 100, 26);
    g.fillStyle = '#4a4037'; g.textAlign = 'center'; g.font = `500 58px ${SE}`; g.fillText('沒有要用，但先留著', W / 2, 150); g.imageSmoothingEnabled = false; const cw = (W - 104) / cols; L.forEach((q, i) => { const x = 60 + (i % cols) * cw, y = 220 + Math.floor(i / cols) * RH, z = cols === 1 ? 5 : 4, ic = icon(q.k, z), bw = cols === 1 ? 170 : 128; g.fillStyle = '#f8f1e2'; g.fillRect(x, y, cw - 16, RH - 16); g.drawImage(ic, Math.round(x + 14 + (bw - ic.width) / 2), Math.round(y + (RH - 16 - ic.height) / 2)); g.textAlign = 'left'; const tx = x + bw + 32; g.fillStyle = '#8e7a5e'; g.font = `400 ${cols === 1 ? 28 : 22}px ${SA}`; g.fillText(q.n, tx, y + 52); g.fillStyle = '#4a4037'; const fs = cols === 1 ? 36 : 25; g.font = `400 ${fs}px ${SE}`; const lim = x + cw - 26 - tx; let ln = 0; q.say.split('|').forEach(s => { let b = ''; [...s].forEach(ch => { if (g.measureText(b + ch).width > lim && !/[。，]/.test(ch)) { g.fillText(b, tx, y + 94 + ln++ * fs * 1.35); b = ''; } b += ch; }); g.fillText(b, tx, y + 94 + ln++ * fs * 1.35); }); });
    g.textAlign = 'center'; g.fillStyle = '#8e7a5e'; g.font = `400 26px ${SA}`; g.fillText((name ? name + '・' : '') + '丼步喱・絆　我的小島', W / 2, H - 62); return c; }

  const back = () => { if (cur) cur.back(); };
  root.XiaodaoUnder = { hook, reach, ITEM, N, of, TALK, ART, cells, icon, mini, kindOf, spotOf, attach, hit, store, open, back, sheet, get cur() { return cur; } };
})(typeof window !== 'undefined' ? window : globalThis);
