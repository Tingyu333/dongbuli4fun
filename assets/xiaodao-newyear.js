// 我的小島・家門口過年：春聯、橫批、燈籠、金桔、鞭炮、紅紙屑、除夕的鞋子、元宵提燈（2026-12-24）。只管畫和字，不碰存檔、不碰錢。
// 家門口（xiaodao-door.js）畫到一半會叫三次：ground（地上，最先）、wall（貼在牆上、掛在屋簷下）、yard（擺在院子裡）；沒給 opt.cny 就一顆都不畫。
// dayOf(X)：今天是過年第幾天（初一 0、除夕 -1、元宵 14），不在檔期回 null；檔期照小島規則檔的新春（除夕前兩週到元宵）
(function (root) {
  'use strict';
  const DAY = 864e5;
  function dayOf(X, now) {
    const t = now != null ? now : Date.now(), y = X.cnyYear(t); if (!y) return null;
    let n = 0; while (n < 31 && X.cnyYear(t - (n + 1) * DAY) === y) n++;
    return n - 15;
  }
  // 哪幾天有什麼：整個檔期都有春聯、橫批、燈籠、金桔；其他的照日子換
  const phase = d => ({ crackers: d < 0, slippers: d === -1, scraps: d >= 0 && d <= 3 ? 1 : 0, swept: d === 4, riddle: d >= 12 });

  // 春聯：[上聯, 下聯, 橫批]，一階一副（下聯最後一個字都是平聲）
  const COUPLET = {
    1: ['四壁皆空因沒壁', '一門常啟是無門', '有貼就好'],
    2: ['木牆半夜自己響', '搖椅無人照樣搖', '應該是風'],
    3: ['種花半載全成草', '曬被一回就轉陰', '順其自然'],
    4: ['上樓忘記拿何物', '下樓想起又得爬', '當作運動'],
    5: ['海景看久只是水', '窗戶變多全要擦', '擦到元宵'],
    6: ['喊了吃飯沒人應', '搭梯逐層找半天', '都在頂樓'],
    7: ['錦鯉吃得比我好', '砂子梳得比髮齊', '誰是主人'],
    8: ['客人全都沒要走', '浴室門口排長龍', '先洗先贏'],
    9: ['登塔只為收訊號', '繞島專程借醬油', '終於滿格'],
    10: ['九次搬家人已累', '一雙拖鞋還沒丟', '不搬了吧'],
  };

  // 點「春聯」的紙條最下面一行：今天門口多了什麼
  const LINE = d => d < -1 ? '鞭炮先掛著，還沒放。' : d === -1 ? '門口多了好幾雙鞋，都是回來吃飯的。' : d <= 3 ? '地上的紅紙屑先不要掃，初五再說。' : d === 4 ? '開工第一件事：掃地。' : d < 12 ? '年過完了，春聯還黏得很牢。' : '院子裡的提燈看起來都很好吃。不能吃。';

  const LOOK = { 4: [-16, 5] };   // 紙條中間那張門口特寫往哪挪幾顆（肆的春聯貼在門廊兩根柱子上，往左才拍得到兩條）

  const RED = '#c8432f', RL = '#dc6250', RD = '#a8322a', INK = '#33211c', GOLD = '#d4a83c', GL = '#f0d27a';
  // 燈籠的身體：每一排的半寬
  const BODY = { 1: [1, 1, 1], 2: [1, 2, 2, 2, 1], 3: [2, 3, 3, 3, 3, 2], 4: [2, 3, 4, 4, 4, 4, 3, 2], 5: [3, 4, 5, 5, 5, 5, 5, 5, 4, 3] };

  // 每一階擺在哪（格子座標，跟 xiaodao-door.js 同一套）。strips：春聯 [左邊 i0, i1, z0, z1]、[右邊…]；hang：燈籠 [i, j, 掛點 z, 大小, 繩長]；pots：金桔 [i, j, z, 大小, 盆的顏色]
  // bang：鞭炮 [i, j, 掛點 z, 幾排]（pole：插一根竹竿掛）；mess：紅紙屑 [中心 i, j, 半徑 i, j, z, 幾片]；shoes：除夕的鞋子 [i, j, z]…；heap：掃成一堆 [i, j, z]；lamps：元宵提燈 [i, j, 長相]
  const M = o => Object.assign({ strips: [[4.02, 4.33, 3, 23.5], [5.57, 5.88, 3, 23.5]], head: [4.38, 5.52, 24.9, 27.9], hang: [[3.55, 5.42, 28, 5, 1], [6.8, 5.42, 28, 5, 1]], pots: [[4.05, 5.72, 0, 2, 'red'], [6.62, 5.72, 0, 2, 'red']],
    row: [[7.75, 8.65, 9.55, 10.45], 5.42, 28, 2], bang: [11.35, 5.42, 28, 9], mess: [[5.3, 5.9, 1.6, .5, .6, 66]], shoes: [[4.2, 5.5, 0], [4.87, 5.5, 0], [5.54, 5.5, 0]], heap: [7.6, 5.65, 0], lamps: [[11.9, 6.6, 'duck'], [12.9, 7.6, 'nugget'], [11.0, 11.35, 'apple']] }, o);
  const AT = {
    1: { tent: 1, hang: [], stick: [1.75, 4.95, 16, 3], pots: [[2.55, 5.0, 0, 1, 'tin'], [5.95, 4.62, 0, 0, 'tin']], bang: [7.05, 4.95, 20, 6], pole: 1, mess: [[3.9, 5.6, 1.5, .75, .2, 50]], shoes: [[4.75, 4.85, .2], [5.42, 4.85, .2]], heap: [3.1, 5.35, .2], lamps: [[1.5, 6.6, 'nugget'], [8.35, 6.7, 'apple']] },
    2: { strips: [[3.8, 4.1, 3, 18.6], [5.31, 5.61, 3, 18.6]], head: [4.27, 5.13, 14.6, 17.6], hang: [[3.35, 4.82, 23, 3, 1], [7.2, 4.82, 23, 3, 1]], pots: [[3.75, 6.0, 0, 1, 'clay'], [5.85, 6.0, 0, 1, 'clay']], bang: [3.0, 6.4, 21, 7], pole: 1, mess: [[4.75, 6.4, .8, .7, .2, 48]], shoes: [[3.35, 5.0, 2.5], [4.6, 5.0, 2.5], [5.27, 5.0, 2.5]], heap: [5.9, 6.9, 0], lamps: [[3.5, 7.1, 'duck'], [6.7, 6.5, 'nugget']] },
    3: { strips: [[4.98, 5.28, 3.4, 17.6], [6.72, 7.02, 3.4, 17.6]], head: [5.47, 6.53, 18.4, 21.4], hang: [[4.3, 5.32, 25, 4, 1], [8.6, 5.32, 25, 4, 1]], pots: [[4.4, 6.45, 0, 2, 'clay'], [7.35, 6.7, 0, 2, 'clay']], bang: [2.2, 5.32, 25, 8], mess: [[6, 7.3, .9, .8, .3, 56]], shoes: [[4.8, 5.4, 3], [5.47, 5.4, 3], [6.14, 5.4, 3]], heap: [7.6, 7.5, 0], lamps: [[4.6, 8.2, 'duck'], [8.5, 9.3, 'nugget'], [8.8, 7.3, 'apple']] },
    4: { cols: [[4.22, 4.5, 6.78, 5, 23.5], [7.92, 8.2, 6.78, 5, 23.5]], beam: [6.35, 7.7, 6.93, 24.4, 27.4], hang: [[4.0, 6.98, 27, 4, 1], [8.36, 6.0, 27, 4, 1]], pots: [[5.05, 7.35, 0, 2, 'blue'], [7.85, 7.4, 0, 2, 'blue']], bang: [5.0, 9.28, 24, 8], arm: 1, mess: [[6.2, 7.9, .9, .9, .3, 60]], shoes: [[5.35, 6.2, 2.5], [6.02, 6.2, 2.5], [6.69, 6.2, 2.5]], heap: [8.9, 8.3, 0], lamps: [[4.0, 7.6, 'duck'], [9.2, 8.3, 'nugget'], [9.9, 7.3, 'apple']] },
    5: { strips: [[5.55, 5.86, 3, 23.5], [7.14, 7.45, 3, 23.5]], head: [5.93, 7.07, 24.9, 27.9], hang: [[5.1, 5.42, 28, 5, 1], [8.35, 5.42, 28, 5, 1]], pots: [[5.6, 5.72, 0, 2, 'blue'], [8.2, 5.72, 0, 2, 'blue']], bang: [9.7, 5.42, 28, 9], mess: [[6.85, 5.9, 1.6, .5, .6, 66]], shoes: [[5.8, 5.5, 0], [6.47, 5.5, 0], [7.14, 5.5, 0]], heap: [9.1, 5.65, 0], lamps: [[11.9, 6.6, 'duck'], [12.9, 7.6, 'nugget'], [11.0, 11.35, 'apple']] },
    6: M(), 7: M(), 8: M(), 9: M(),
    10: { hang: [], pots: [], shoes: [], lamps: [] },   // 拾的家門口往西南取景，主屋的大門在畫面外：只布置大宅（GATE）
  };
  // 拾的正門在大宅東面（門廊）：另外一組
  const GATE = { strips: [[7.14, 22.03, 2.4, 16.4], [6.62, 23.2, 4, 18]], head: [7.28, 22.86, 17.4, 20.8, 13], hang: [[7.55, 21.3, 31, 4, 1], [7.0, 23.3, 31, 4, 1]], pots: [[7.8, 22.0, 0, 2, 'red'], [6.95, 24.2, 0, 2, 'red']], bang: [9.15, 21.6, 21, 8], mess: [[8.25, 23.25, .65, .5, .1, 56]], shoes: [[7.5, 22.25, .1], [7.5, 22.9, .1], [8.02, 22.5, .1]], heap: [7.6, 26.3, 0], lamps: [[7.4, 25.2, 'duck'], [4.6, 27.1, 'nugget'], [8.2, 26.3, 'apple']] };

  function begin(G) {   // G：xiaodao-door.js 給的畫法（iso、P、q 都是不換季節顏色的那一組）
    const { iso, P, hash, sh, night, snowy, lv } = G, A = AT[lv]; if (!A) return null;
    const free = (i, j) => { if (!G.man) return true; const [a, b] = iso(i, j), [c, d] = iso(G.man[0], G.man[1]); return a < c - 24 || a > c + 28 || b < d - 22 || b > d + 14; };   // 雪人站的那一塊讓出來
    const F = phase(G.day), spots = [];
    const hit = (a, b, w, h) => spots.push([Math.round(a), Math.round(b), w, h]);
    // ----- 春聯：四顆寬的紅紙，中間兩顆寬一格一格的墨字（一顆一顆看不清楚，點了再看整副）；跟著牆的斜度走 -----
    const strip = (at, z0, z1, o = {}) => {   // at(k, z)：第 k 顆（0～3）、高 z 的位置
      const W = o.w || 4, H = Math.round(z1 - z0), y1 = Math.round(z1), n = Math.min(7, Math.floor((H - 3) / 2.9)), pit = (H - 3) / n;
      for (let k = 0; k < W; k++) { const [a, b] = at(k, y1); P(a, b, k === 0 ? RL : k === W - 1 ? RD : RED, 1, H); P(a, b, GOLD); P(a, b + H - 1, GOLD); }
      for (let m = 0; m < n; m++) { const v = Math.round(1.6 + m * pit), h2 = 2, miss = Math.floor(hash(m + 3, lv * 7 + (o.s || 0)) * 5);
        for (let k = 1; k < W - 1; k++) for (let r = 0; r < h2; r++) { if (h2 === 2 && m % 3 === 1 && miss === (k - 1) + r * 2) continue; const [a, b] = at(k, y1); P(a, b + v + r, INK); } }
    };
    const strY = (i0, j, z0, z1, s) => strip((k, z) => { const [a, b] = iso(i0 + (k + .5) / 12, j, z); return [Math.floor(a), Math.round(b)]; }, z0, z1, { s });
    const strX = (i, j1, z0, z1, s, w) => strip((k, z) => { const [a, b] = iso(i, j1 - (k + .5) / 12, z); return [Math.floor(a), Math.round(b)]; }, z0, z1, { s, w });
    // 橫批：四團墨字
    const banner = (at, w, h) => { for (let k = 0; k < w; k++) { const [a, b] = at(k); P(a, b, k === 0 ? RL : k === w - 1 ? RD : RED, 1, h); P(a, b, RL); if (k === 0 || k === w - 1) P(a, b, GOLD, 1, h); }
      const pit = (w - 2) / 4; for (let m = 0; m < 4; m++) { const c = Math.round(1 + m * pit + (pit - 2) / 2); for (let k = 0; k < 2; k++) { const [a, b] = at(c + k); P(a, b + 1, INK, 1, h >= 4 ? 2 : 1); if (h === 3 && hash(m, lv + 40) > .4 === !!k) P(a, b + 2, INK); } } };
    // ----- 燈籠 -----
    const lantern = (a, b, r, lit) => { const L = BODY[r], n = L.length, cw = Math.max(1, r - 1);
      P(a - cw + (r > 1 ? 1 : 0), b, lit ? '#f6cf74' : GOLD, Math.max(1, cw * 2 - 1), 1);
      L.forEach((w, y) => { for (let u = -w; u <= w; u++) { const t = u / (w + .01), rib = r >= 4 && Math.abs(u) === 2 || r === 3 && u === 1; let c;
        if (lit) c = Math.abs(t) < .4 && y > 0 && y < n - 1 ? '#ffd48c' : Math.abs(t) < .75 ? '#ff9e58' : '#ec6440'; else c = t < -.55 ? RL : t > .6 ? RD : y === n - 1 ? '#b63a2b' : RED;
        if (rib && y > 0 && y < n - 1) c = lit ? '#f58a4c' : sh(c, -.12); P(a + u, b + 1 + y, c); } });
      if (!lit && r >= 3) P(a - L[1] + 1, b + 2, '#f3a396', 1, r >= 4 ? 2 : 1);
      P(a - cw + (r > 1 ? 1 : 0), b + 1 + n, lit ? '#f6cf74' : GOLD, Math.max(1, cw * 2 - 1), 1); P(a, b + 2 + n, lit ? '#e8a050' : r >= 5 ? RD : '#e0b04a', 1, r >= 4 ? 4 : r >= 2 ? 2 : 1); if (r >= 5) P(a - 1, b + 3 + n, lit ? '#d8663a' : RD, 3, 3); };
    const hang = (i, j, z, r, rope = 1) => { const [a0, b0] = iso(i, j, z), a = Math.round(a0), b = Math.round(b0); P(a, b, '#5a3a28', 1, rope + 1); lantern(a, b + rope, r, false);
      if (night) { G.litLater(() => lantern(a, b + rope, r, true)); G.glowLater(a, b + rope + r + 1, 6 + r * 4, '255,150,84', [0, .2, .18, .3, .3, .28][r]); } hit(a - r - 2, b, r * 2 + 5, r * 2 + 8); };
    // ----- 金桔：圓圓一叢葉子、一顆一顆兩顆寬的橘子、盆上一條紅紙 -----
    const POT = { tin: ['#b9c2c8', '#949fa8', '#77828b'], clay: ['#cf8257', '#b0663e', '#8f4f2e'], blue: ['#f4f2ec', '#dfe4ea', '#b6c0cd'], red: ['#d65a48', '#b33a2f', '#8a2b23'] };
    const pot = (i, j, z, s, kind) => { const [a0, b0] = iso(i, j, z), a = Math.round(a0), b = Math.round(b0), C = POT[kind], pw = [2, 2, 3, 4][s], ph = [3, 4, 5, 5][s], rx = [3, 4, 5, 6][s], ry = [3, 4, 5, 7][s], cy = b - ph - ry + 1;
      for (let u = -pw - 1; u <= pw + 3; u++) P(a + u, b, 'rgba(30,40,30,.22)', 1, 1); P(a - pw, b + 1, 'rgba(30,40,30,.16)', pw * 2 + 3, 1);
      for (let y = 0; y < ph; y++) { const w = y === 0 ? pw : pw - (y > ph / 2 ? 1 : 0); for (let u = -w; u <= w; u++) P(a + u, b - ph + 1 + y, u < -w * .35 ? C[0] : u > w * .4 ? C[2] : C[1]); } P(a - pw, b - ph + 1, C[0], pw * 2 + 1, 1);
      if (s >= 1) { P(a - 1, b - ph + 3, kind === 'red' ? GOLD : RED, 3, 1); if (s >= 2) { P(a - 1, b - ph + 4, kind === 'red' ? GL : RED, 3, 1); if (kind === 'blue') { P(a - pw, b - 1, '#5f86b8'); P(a + pw - 1, b - 1, '#4a6ea0'); } } }
      P(a, b - ph - 1, '#6e4528', 1, 3);
      for (let y = -ry; y <= ry; y++) for (let u = -rx; u <= rx; u++) { const e = (u * u) / (rx * rx + .5) + (y * y) / (ry * ry + .5); if (e > 1 || e > .8 && hash(u + 20, y + 20 + s) > .72) continue; const h = hash(u + 50 + i * 3, y + 50); P(a + u, cy + y, u + y < -rx * .55 ? (h > .4 ? '#7fae58' : '#6a9a4a') : u + y > rx * .6 ? '#3b5e2e' : h > .72 ? '#5e8e44' : '#4a7436'); }
      const N = [1, 4, 7, 11][s]; for (let k = 0, put = 0; k < 60 && put < N; k++) { const t = put * 2.4 + .7, d = Math.sqrt((put + .6) / N) * .82, u = Math.round(Math.cos(t) * d * (rx - 1)), y = Math.round(Math.sin(t) * d * (ry - 1)); put++; const dk = u + y > rx * .6; P(a + u, cy + y, dk ? '#d8762a' : '#f0923a', 2, 2); P(a + u, cy + y, dk ? '#f0923a' : '#ffc668'); if (s >= 2) P(a + u + 1, cy + y + 1, '#c8641e'); }
      if (snowy) for (let u = -rx + 1; u <= rx - 2; u++) { const e = Math.sqrt(1 - (u * u) / (rx * rx + .5)) * ry; P(a + u, cy - Math.round(e), night ? '#cddcfa' : '#ffffff', 1, u % 3 ? 2 : 1); }
      hit(a - rx - 1, cy - ry - 1, rx * 2 + 3, ry * 2 + ph + 2); };
    // ----- 鞭炮：兩邊一對一對的紅炮仗，中間一條引線；放過的只剩一小段焦黑的繩子 -----
    let bangAt = null;   // 放鞭炮（2026-12-25，xiaodao-bang.js）：{ a, b 掛點、n 幾排、fx, fy 正下方的地上 }
    const bang = (i, j, z, n) => { const [a0, b0] = iso(i, j, z), a = Math.round(a0), b = Math.round(b0); if (G.layer) bangAt = { a, b, n, fx: Math.round(iso(i, j, 0)[0]), fy: Math.round(iso(i, j, 0)[1]) };
      if (A.arm) { P(a - 5, b, '#8a6a48', 7, 1); }
      if (A.pole) { for (let k = 0; k <= 22; k++) P(a + 4 - Math.round(k * .18), b + 22 - k, k % 6 === 5 ? '#7a5a34' : '#c2a262', 1, 1); P(a + 1, b, '#8a6a3e', 4, 1); }
      if (G.layer) return;
      if (!F.crackers) { if (F.scraps || F.swept) { P(a, b + 1, '#6b4a3a', 1, 3); P(a, b + 4, '#2e2622', 1, 1); P(a - 1, b + 2, RD, 1, 1); } return; }
      P(a, b + 1, '#6b4a3a', 1, 1); P(a - 2, b + 2, GOLD, 5, 1); P(a - 2, b + 3, RED, 5, 2); P(a - 2, b + 3, RL, 2, 1);
      for (let k = 0; k < n; k++) { const y = b + 5 + k * 2, f = k % 2; P(a, y, '#7a2a20', 1, 2); P(a - 2, y + f, RL, 2, 1); P(a - 2, y + 1 - f, RED, 1, 1); P(a + 1, y + 1 - f, RED, 2, 1); P(a + 2, y + f, RD, 1, 1); if (k % 3 === 1) { P(a - 2, y + f, GL); P(a + 2, y + 1 - f, GOLD); } }
      P(a - 1, b + 5 + n * 2, RD, 3, 1); P(a, b + 6 + n * 2, GOLD, 1, 2); hit(a - 4, b, 9, n * 2 + 9); };
    // ----- 紅紙屑：中間密、外面疏；初五掃成一堆，旁邊一支掃把 -----
    const mess = ([ci, cj, ri, rj, z, n]) => { for (let k = 0; k < n; k++) { const t = hash(k, 71) * Math.PI * 2, d = Math.pow(hash(71, k), .55) * 1.12, [a, b] = iso(ci + Math.cos(t) * d * ri, cj + Math.sin(t) * d * rj, z), h = hash(k, 5); P(a, b, h > .86 ? GL : h > .66 ? '#f0a59a' : h > .36 ? RL : RED, hash(5, k) > .8 ? 2 : 1, 1); } };
    const heap = ([i, j, z]) => { const [a0, b0] = iso(i, j, z), a = Math.round(a0), b = Math.round(b0); P(a - 6, b + 1, 'rgba(30,40,30,.2)', 14, 1);
      [[6, 0], [5, -1], [4, -2], [2, -3]].forEach(([w, v]) => { for (let u = -w; u <= w; u++) { const h = hash(u + 9, v + 31); P(a + u, b + v, h > .9 ? GL : u + v < -2 ? (h > .4 ? RL : RED) : u > w * .5 ? RD : h > .55 ? RED : '#b63a2b'); } }); P(a - 9, b, RED, 2, 1); P(a + 9, b + 1, RL);
      for (let k = 0; k < 15; k++) P(a + 9 + Math.round(k * .28), b - 3 - k, k % 2 ? '#b98a5a' : '#a87848', 1, 1); [[0, 3], [-1, 4], [-1, 5], [-2, 5]].forEach(([u, w], y) => P(a + 8 + u, b - 3 + y, y % 2 ? '#d9b46a' : '#c89c4e', w, 1)); P(a + 8, b - 3, RED, 3, 1); };
    // ----- 除夕：門口多出來的鞋子，一雙一雙排好、鞋頭朝門（黑、白、咖啡；一隻 4×3 顆，彩色的小拖鞋縮小會像碎紙）-----
    const SHOE = [['#5a5552', '#37332f', '#24211f'], ['#fbf8f1', '#ddd6c9', '#8f877b'], ['#a06c42', '#74492a', '#3f2a1c']], SG = ['..ab', 'kaab', 'bbb.'];
    const shoes = (L, f = 1) => L.forEach(([i, j, z], k) => { const [a0, b0] = iso(i, j, z), a = Math.round(a0), b = Math.round(b0), C = SHOE[k % 3];
      [[0, 0], [4, 2]].forEach(([u, v]) => { P(a + u * f, b + v + 1, 'rgba(30,30,30,.28)', 4, 1); SG.forEach((row, y) => [...row].forEach((ch, n) => { if (ch !== '.') P(a + (f > 0 ? u + n : 3 - u - n), b + v - 2 + y, ch === 'a' ? C[0] : ch === 'b' ? C[1] : C[2]); })); }); });
    // ----- 元宵：插在院子裡的小提燈（雞塊、茱莉鴨、蘋果）-----
    const FACE = { nugget: ['..NNN..', '.NNNNN.', 'NNkNkNN', 'NNNNNNN', '.NNkNN.', '..NNN..'], duck: ['..WWW..', '.WWWWW.', '.WkWkW.', '.WOOOW.', '.WWWWW.', '..BBB..'], apple: ['...g...', '..RgR..', '.RRRRR.', 'RhRRRRR', 'RRRRRRR', '.RRRRR.', '..R.R..'] };
    const FC = { N: '#e8b24e', k: '#3a2a20', W: '#fbf8f1', O: '#f0923a', B: '#4a78c2', R: '#d64a3a', h: '#f3a396', g: '#5d8a3a' }, FL = { N: '#ffd27a', W: '#fff2d0', O: '#ff9a40', B: '#7aa0ea', R: '#ff7a5a', h: '#ffd0b0', g: '#8ac05a', k: '#5a3220' };
    const lamp = ([i, j, who]) => { const [a0, b0] = iso(i, j, 0), a = Math.round(a0), b = Math.round(b0), g = FACE[who], h = g.length; P(a - 1, b, 'rgba(30,40,30,.22)', 4, 1); for (let k = 0; k < 13; k++) P(a, b - k, k % 5 === 4 ? '#7a5a38' : '#a8845a'); P(a, b - 13, '#7a5a38', 5, 1); P(a + 4, b - 12, '#5a3a28', 1, 1);
      const dr = C => g.forEach((row, y) => [...row].forEach((ch, u) => { if (ch !== '.') P(a + 1 + u, b - 11 + y, C[ch]); })); dr(FC); if (night) { G.litLater(() => dr(FL)); G.glowLater(a + 4, b - 8, 17, '255,196,110', .42); } hit(a - 2, b - 14, 11, 16); };

    return {
      spots, day: G.day, look: F, bang: () => bangAt,
      ground() { if (F.scraps && A.mess) A.mess.forEach(mess); },
      wall() {
        if (A.tent) {   // 帳篷：春聯只能跟著帆布斜斜地貼，兩張貼成一個「八」；橫批比帳篷頂寬，兩頭用曬衣夾夾住
          const Y = 4.72, XC = 4; [-1, 1].forEach(sg => { const hw = z => 1.2 - z * .05; for (let v = 0; v < 14; v++) { const z = 15 - v, [a, b] = iso(XC + sg * hw(z), Y, z); for (let k = 0; k < 4; k++) { const A2 = Math.floor(a) - 2 + k, B2 = Math.round(b + (k - 1.5) * .5); P(A2, B2, v === 0 || v === 13 ? GOLD : k === 0 ? RL : k === 3 ? RD : (k === 1 || k === 2) && v % 3 !== 0 && !(v % 9 === 5 && k === 1) ? INK : RED); } } });
          banner(k => { const [a, b] = iso(XC - .62 + (k + .5) / 12, Y, 20.2); return [Math.floor(a), Math.round(b)]; }, 15, 4); [-.6, .6].forEach(t => { const [a, b] = iso(XC + t, Y, 21); P(a, b - 1, '#e2c08a', 1, 3); P(a + 1, b - 1, '#a8845a', 1, 3); }); }
        if (A.strips) A.strips.forEach(([i0, , z0, z1], n) => strY(i0, G.wallY, z0, z1, n));
        if (A.head) { const [i0, i1, z0, z1] = A.head, w = Math.round((i1 - i0) * 12); banner(k => { const [a, b] = iso(i0 + (k + .5) / 12, G.wallY, z1); return [Math.floor(a), Math.round(b)]; }, w, Math.round(z1 - z0)); }
      },
      eave() {
        if (A.cols) A.cols.forEach(([i0, , j, z0, z1], n) => strY(i0, j, z0, z1, n));
        if (A.beam) { const [i0, i1, j, z0, z1] = A.beam, w = Math.round((i1 - i0) * 12); banner(k => { const [a, b] = iso(i0 + (k + .5) / 12, j, z1); return [Math.floor(a), Math.round(b)]; }, w, Math.round(z1 - z0)); }
        if (A.row) A.row[0].forEach(i => hang(i, A.row[1], A.row[2], A.row[3], 1));
        if (A.bang && !A.pole && !A.arm) bang(...A.bang);
        A.hang.forEach(h => hang(...h));
      },
      // 捌起：別館玄關兩根柱子各貼一條窄窄的春條（使用者定過：別館只貼、不掛紅燈籠）
      annex(posts, j) { posts.forEach(i => { for (let k = 0; k < 2; k++) { const [a, b] = iso(i + (k - .5) / 12, j, 8.6), x0 = Math.floor(a), y0 = Math.round(b); P(x0, y0, k ? RED : RL, 1, 6); P(x0, y0 + 1 + (k ? 0 : 1), GOLD); P(x0, y0 + 3 + (k ? 1 : 0), GOLD); } }); },
      // 玖起：步道的路燈下面各吊一顆小燈籠
      walk(i, js, z) { js.forEach(j => hang(i + .2, j - .05, z, 2, 0)); },
      // 拾：大宅的門廊
      gate() {
        GATE.strips.forEach(([i, j1, z0, z1], n) => strX(i, j1 + .14, z0, z1, n));
        { const [i, j1, z0, z1, w] = GATE.head; banner(k => { const [a, b] = iso(i, j1 - (k + .5) / 12, z1); return [Math.floor(a), Math.round(b)]; }, w, Math.round(z1 - z0)); }
        GATE.hang.forEach(([i, j, z, r2, n], m) => { const [a, b] = iso(i, j, z); P(a - (m ? 0 : 5), b, '#c9a24a', 6, 1); hang(i, j, z, r2, n); });   // 掛在「絆」匾兩邊伸出來的金色短桿上
      },
      gateYard() { if (F.scraps) GATE.mess.forEach(mess); GATE.pots.forEach(p => pot(...p)); if (F.slippers) shoes(GATE.shoes, -1); A.pole = 1; bang(...GATE.bang); if (F.swept) heap(GATE.heap); if (F.riddle) GATE.lamps.filter(l => free(...l)).forEach(lamp); },
      yard() {
        if (A.stick) { const [i, j, h, r] = A.stick, [a0, b0] = iso(i, j, 0), a = Math.round(a0), b = Math.round(b0); for (let k = 0; k <= h; k++) P(a, b - k, k % 5 === 4 ? '#7a5a34' : '#c2a262'); P(a, b - h, '#8a6a3e', 5, 1); hang(i + 4 / 24, j - 4 / 24, h, r, 1); }
        if (A.bang && (A.pole || A.arm)) bang(...A.bang);
        if (F.slippers) shoes(A.shoes);
        A.pots.slice().sort((p, r) => p[0] + p[1] - r[0] - r[1]).forEach(p => pot(...p));
        if (F.swept && A.heap && free(...A.heap)) heap(A.heap);
      },
      late() { if (F.riddle) A.lamps.filter(l => free(...l)).forEach(lamp); },   // 元宵的提燈插在院子前面，最後才畫
    };
  }
  // ================= 整座島的過年院子（2026-12-25，鳥瞰圖；設計 docs/pages/xiaodao.md「過年的院子」）=================
  // isle.draw()：設施畫完之後，一次畫進底圖（燈籠、春聯、金桔、紙屑…），回傳晚上要亮的東西；isle.night()：夜景那張圖最後疊上去亮的燈籠（光暈先畫在同一張黑底圖、取最亮，不會越疊越白）；
  // isle.make()：會動的（元宵的茱莉鴨主燈、除夕初一的煙火、元宵的天燈），每張畫面疊上去；isle.ribbon()：船頭綁紅布（換一張圖，記住）
  // 座標都是島的「顆」。沒叫這裡就一顆都不畫。
  const TAU = Math.PI * 2, hs = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pen = x => (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const WOOD = ['#a87048', '#8a5a36', '#6a4226'], WHITE = '#ffffff', SHADE = 'rgba(30,40,30,.24)';
  // 設施門口的春聯：[左條, 右條（圖裡的 x）, 上緣 y, 高, 寬, 橫批 x, y, 寬]；三個數字的是木架 [中間 x, 柱腳 y, 半寬]（沒有牆的地方）
  const GATES = {
    garage: [[0, 79, 9, 13, 3, 34, 18, 13], [3, 84, 55, 12, 3, 38, 54, 13], [8, 44, 48, 9, 2, 20, 45, 13], [6, 88, 50, 9, 2, 41, 46, 13], [81, 112, 70, 12, 3, 90, 75, 15]],
    dock: [[30, 8, 12], [27, 7, 12], [57, 7, 15], [86, 11, 12], [100, 9, 12]],
    airfield: [[1, 24, 13, 9, 2, 7, 12, 13], [73, 85, 12], [125, 173, 21, 10, 2, 142, 21, 15], [17, 83, 22, 10, 2, 43, 22, 15], [81, 118, 24, 11, 3, 92, 18, 17]],
    launchpad: [[61, 91, 12], [85, 108, 12], [9, 31, 46, 24, 3, 13, 44, 17]],
    resort: [[67, 61, 12], [54, 65, 43, 9, 2, 54, 41, 13], [55, 76, 58, 10, 2, 59, 54, 15], [43, 64, 89, 10, 2, 47, 85, 15], [79, 100, 99, 10, 2, 83, 95, 15]],
    yeshi: [[29, 52, 21, 13, 2, 35, 21, 13], [30, 53, 21, 13, 2, 36, 21, 13], [0, 23, 7, 28, 2, 5, 2, 15], [0, 23, 7, 28, 2, 5, 2, 15], [0, 23, 21, 28, 2, 5, 16, 15]],
  };
  // 每個設施自己的一樣小東西（圖裡座標）；度假村是兩盆小金桔 [左 x, 右 x, y]，伍的右邊有椰子樹，只放左邊
  const EXTRA = {
    garage: [[10, 66], [12, 72], [72, 62], [110, 66], [30, 92]], dock: [[-12, 4], [-14, 3], [12, 4], [118, 9], [146, 2]], airfield: [[34, 24], [92, 84], [103, 20], [94, 30], [127, 42]],
    launchpad: [[64, 46], [57, 30], [121, 24]], resort: [[49, 85, 60], [46, 74, 56], [38, 94, 73], [25, 84, 104], [62, null, 111]],
  };
  const TOWER = [[51, 21], [44, 2], [104, 3]];   // 發射塔的塔頂（煙火從這裡放）
  // [上聯, 下聯, 橫批, 紙條最下面一行]（文組妹妹 2026-12-25 定稿）
  const FACLET = {
    garage: ['導航說已經到了', '輪胎說還能再撐', '先推回家', '洗完車就會下雨，今年先洗一半。'],
    dock: ['魚餌全被偷吃掉', '魚竿還在等魚來', '年年有餌', '架子上那排魚乾，是去市場買的。'],
    airfield: ['行李自己飛出去', '主人還在買便當', '準時誤點', '回來一箱行李，回去三箱，都是家裡塞的。'],
    launchpad: ['別人拜年到初五', '我家飛去外太空', '月球再聊', '沒下雨的話，除夕和初一晚上會放煙火。'],
    resort: ['說好只住兩三晚', '躺下就過一整週', '續住一年', '過年客滿，老闆自己睡沙灘。'],
    yeshi: ['早睡明年再開始', '雞排今晚先吃完', '不切要辣', '過年照常營業，老闆說在家會被叫去洗碗。'],
  };
  const POTSAY = ['大金桔是擺好看的，不要摘。', '有人偷摘了一顆，酸到現在臉還是皺的。'], DUCKSAY = ['主燈會慢慢轉。茱莉鴨轉到正面的時候，不要蹭網。', '茱莉鴨今天一直看著你，不要蹭網。'];
  // 燈籠的長相：紅的、元宵四色（茱莉鴨白的配藍領結、雞塊、蘋果、青菜）→ [亮邊, 本體, 暗邊, 晚上本體, 晚上中間]
  const LC = { red: [RL, RED, RD, '#e2553a', '#ffd08a'], duck: ['#ffffff', '#f6f1e6', '#d8cfbe', '#eadfca', '#fffaf0'], nugget: ['#f4cd7c', '#e3ac4c', '#bd8432', '#d99a3e', '#ffe2a0'], apple: ['#ef8070', '#d8483a', '#a8322a', '#cf4636', '#ffb79a'], leaf: ['#a9cf7e', '#76a650', '#54803a', '#5f9a48', '#d6f2a8'] }, FOUR = ['duck', 'nugget', 'apple', 'leaf'];
  const B5 = [1, 2, 2, 2, 1];
  function lamp5(P, a, b, k, lit) {   // 路燈籠：寬 5、高 5＋流蘇；a 中間、b 掛點
    const C = LC[k]; P(a - 1, b, lit ? '#e8b45a' : GOLD, 3);
    B5.forEach((w, y) => { for (let u = -w; u <= w; u++) P(a + u, b + 1 + y, lit ? C[3] : u === -w && w > 1 ? C[0] : u >= w ? C[2] : C[1]); });
    if (lit) P(a, b + 3, C[4], 1, k === 'red' ? 2 : 1); else P(a - 1, b + 2, C[0]);
    if (k === 'duck') { P(a - 1, b + 5, '#4a78c2'); P(a + 1, b + 5, '#4a78c2'); P(a, b + 3, lit ? '#ffb060' : '#f0923a', 2); }
    P(a, b + 6, lit ? '#e8b45a' : GOLD, 1, 2);
  }
  function lamp3(P, a, b, k, lit) { const C = LC[k]; P(a, b, GOLD); P(a - 1, b + 1, lit ? C[3] : C[0], 1, 3); P(a, b + 1, lit ? C[3] : C[1], 1, 3); P(a + 1, b + 1, lit ? C[3] : C[2], 1, 3); if (lit) P(a, b + 2, C[4]); if (k === 'duck') P(a, b + 3, '#4a78c2'); P(a, b + 4, GOLD); }
  function kumquat(P, a, b, big, snow) {   // 大金桔：圓環的大盆（21×29）、小島的中盆（11×17）、門口的小盆（7×11）
    const [rx, ry, pw, ph, n] = big === 2 ? [10, 10, 6, 8, 26] : big === 1 ? [5, 6, 3, 5, 8] : [3, 4, 2, 4, 4], cy = b - ph - ry + 1;
    P(a - pw + 1, b + 1, SHADE, pw * 2 + 3); P(a + pw + 1, b - 1, SHADE, 2, 2);
    for (let y = 0; y < ph; y++) { const w = y === 0 ? pw : pw - (y > ph / 2 ? 1 : 0); for (let u = -w; u <= w; u++) P(a + u, b - ph + 1 + y, y === 0 ? '#e0705f' : u < -w * .35 ? '#d65a48' : u > w * .4 ? '#8a2b23' : '#b33a2f'); }
    if (big === 2) { P(a - 2, b - 4, GOLD, 5, 3); P(a - 1, b - 4, GL, 3); P(a - 1, b - 2, '#a87a26', 3); } else P(a - 1, b - ph + 3, GOLD, 3);
    P(a - (big ? 1 : 0), b - ph - 1, '#6e4528', big ? 2 : 1, 2);
    for (let v = -ry; v <= ry; v++) for (let u = -rx; u <= rx; u++) { const e = u * u / (rx * rx + .5) + v * v / (ry * ry + .5); if (e > 1 || e > .82 && hs(u + 20, v + 20) > .74) continue; const h = hs(u + 50, v + 50); P(a + u, cy + v, u + v < -rx * .55 ? (h > .4 ? '#8ab860' : '#6f9f4c') : u + v > rx * .6 ? '#3b5e2e' : h > .74 ? '#5e8e44' : '#4a7436'); }
    const at = []; for (let i = 0; i < n; i++) { const t = i * 2.4 + .7, d = Math.sqrt((i + .6) / n) * .84, u = a + Math.round(Math.cos(t) * d * (rx - 1)), v = cy + Math.round(Math.sin(t) * d * (ry - 1)); P(u, v, (u - a) + (v - cy) > rx * .6 ? '#d8762a' : '#f0923a', 2, 2); P(u, v, '#ffc668'); if (big) P(u + 1, v + 1, '#c8641e'); at.push([u, v]); }
    if (big === 2) [[-7, -3], [5, -5], [4, 3], [-4, 4]].forEach(([u, v]) => { P(a + u, cy + v, RED, 2, 4); P(a + u, cy + v, GL, 2); });
    if (snow) for (let u = -rx + 1; u < rx; u++) { const e = Math.round(Math.sqrt(1 - u * u / (rx * rx + .5)) * ry); P(a + u, cy - e, WHITE, 1, hs(u, 3) > .5 && big ? 2 : 1); }
    return at;
  }
  const strip = (P, a, b, h, w, lit) => { P(a, b, RED, w, h); P(a, b, RL, 1, h); if (w > 2) P(a + 2, b, RD, 1, h); for (let v = 2; v < h - 1; v += 2) P(a + (w > 2 ? 1 : (v >> 1) % 2), b + v, w > 2 ? INK : GOLD); P(a, b, GOLD, w); P(a, b + h - 1, GOLD, w); };
  const board = (P, a, b, w) => { P(a, b, RED, w, 3); P(a, b, RL, w); P(a, b, GOLD, 1, 3); P(a + w - 1, b, GOLD, 1, 3); for (let i = 0; i < 4; i++) P(a + 2 + Math.round(i * (w - 5) / 3), b + 1, GL); };
  const scraps = (P, a, b, rx, ry, wet) => { for (let k = 0; k < 35; k++) { const t = hs(k, 71 + a % 7) * TAU, d = Math.pow(hs(71 + b % 5, k), .55) * 1.12, h = hs(k, 5); P(Math.round(a + Math.cos(t) * d * rx), Math.round(b + Math.sin(t) * d * ry), h > .86 ? (wet ? '#d8b45e' : GL) : h > .5 ? (wet ? '#d88a80' : '#f0a59a') : h > .2 ? (wet ? '#c9503f' : RL) : (wet ? '#b8402f' : '#d84a36'), hs(5, k) > .8 ? 2 : 1); } };
  const swept = (P, a, b) => { P(a - 3, b + 1, SHADE, 9); [[3, 0], [2, -1], [2, -2], [1, -3]].forEach(([w, v]) => { for (let u = -w; u <= w; u++) { const h = hs(u + 9, v + 31); P(a + u, b + v, h > .85 ? GL : h > .55 ? '#f0a59a' : h > .25 ? RL : RED); } }); for (let k = 0; k < 9; k++) P(a + 6 + (k >> 2), b - 2 - k, k % 2 ? '#b98a5a' : '#a87848'); P(a + 5, b - 2, '#d9b46a', 3); P(a + 4, b - 1, '#c89c4e', 4, 2); };

  // 小路上哪裡放燈籠：離路中間 10 顆、兩邊輪流；設施裡、樹旁邊、別條路上、海邊、圓環的石板上不放。大島隔 32 顆、停機坪後面那圈不放；小島隔 24 顆
  function lampSpots(o) {
    const big = o.bridges.length > 1, gap = big ? 32 : 24, all = [].concat(...o.roads.map(r => r.dots)), out = [], S0 = o.F, W = o.W;
    const land = (u, v) => S0[Math.round(v) * W + Math.round(u)] >= .56;
    o.roads.forEach(({ k, dots: D }) => { let far = 0; const last = D.length;
      for (let i = 14; i < last - 6; i += 6) { const [a, b] = D[i]; if (k === 'airfield') { const r = o.sites.airfield; if (i < last - 70 && a < r.x + r.w + 12 && b < r.y + r.h + 20) continue; }
        const [a2, b2] = D[Math.min(last - 1, i + 2)], l = Math.hypot(a2 - a, b2 - b) || 1, side = out.length % 2 ? 1 : -1;
        for (const sg of [side, -side, side * 1.3, -side * 1.3]) { const sd = Math.sign(sg), u = Math.round(a - (b2 - b) / l * 10 * sg), v = Math.round(b + (a2 - a) / l * 10 * sg) + ((a2 - a) * sd > 0 ? 4 : 0);
          if (!land(u, v) || !land(u + 5, v)) continue;
          if (o.boxes.some(q => u + 7 > q.x - 3 && u - 2 < q.x + q.w + 3 && v > q.y - 3 && (v < q.y + q.h + 3 || v - 14 < q.y + q.h - 9))) continue;
          if (all.some(d => Math.hypot(d[0] - u, d[1] - v) < 6.5) || o.lamps.some(q => Math.hypot(q[0] - u, q[1] - v) < 11) || out.some(q => Math.hypot(q[0] - u, q[1] - v) < gap)) continue;
          if (o.trees.some(([p, q, r]) => Math.hypot(p - Math.max(u, Math.min(u + 5, p)), q - Math.max(v - 13, Math.min(v, q))) < r + 3) || big && Math.hypot(o.hub[0] - u, o.hub[1] - v) < 27) continue;
          out.push([u, v]); break; } } });
    return out;
  }
  // 小島（還沒有圓環）的金桔：離木橋靠家那頭最近、不壓樹、不壓路的空地
  function potSpot(o) {
    const all = [].concat(...o.roads.map(r => r.dots)), br = o.bridges[0]; if (!br) return null; const x0 = Math.min(br.x1, br.x2), y0 = br.y1; let best = null, bd = 1e9;
    for (let v = y0 - 70; v < y0 + 60; v += 2) for (let u = x0 - 120; u < x0 + 4; u += 2) { const d = Math.hypot(u - x0, v - y0); if (d >= bd) continue;
      if ([[-9, -4], [9, -4], [-9, 4], [9, 4], [0, 5]].some(([p, q]) => !(o.F[(v + q) * o.W + u + p] >= .7))) continue;
      if (o.boxes.some(q => u + 9 > q.x && u - 9 < q.x + q.w && v > q.y - 3 && v - 19 < q.y + q.h) || all.some(q => Math.abs(q[0] - u) < 10 && q[1] > v - 19 && q[1] < v + 6) || o.lamps.some(q => Math.abs(q[0] - u) < 10 && q[1] > v - 19 && q[1] < v + 9)) continue;
      if (o.trees.some(([p, q, r]) => Math.abs(p - u) < r + 9 && q > v - 17 - r - 4 && q < v + r + 4) || o.spots.some(q => q[0] + 6 > u - 9 && q[0] < u + 9 && q[1] > v - 19 && q[1] - 14 < v + 3)) continue;
      bd = d; best = [u, v]; }
    return best;
  }
  // o：{ day, sites, lv, boxes, roads, lamps, bridges, trees, signs, F, W, H, hub（圓環中心，沒有就 null）, house（家門口下面那一點）, manor（大宅前庭兩支矮柱）, snow, rain }
  function isleDraw(x, o) {
    const P = pen(x), F = phase(o.day), d = o.day, snow = o.snow > 0, col = i => F.riddle ? FOUR[i % 4] : 'red', lit5 = [], lit3 = [], tiny = [], spotOf = {}, again = [];   // again：夜景要再畫一次的。度假村、夜市晚上另外疊一層亮的圖，會蓋掉門口的紙和金桔；紅紙屑整片調暗會變成暗紅色，像血跡
    const twice = (k, f) => { f(P); if (k === 'resort' || k === 'yeshi' || !k) again.push(f); }, dry = Q => (a, b, c, w, h) => { if (o.F[b * o.W + a] >= .5) Q(a, b, c, w, h); };   // dry：海上不撒
    const hang5 = (a, b, k) => { lamp5(P, a, b, k); lit5.push([a, b, k]); }, hang3 = (a, b, k, glow) => { lamp3(P, a, b, k); lit3.push([a, b, k, glow]); };
    const pole = (u, v, k) => { P(u + 1, v, SHADE, 5); for (let y = 0; y < 14; y++) P(u, v - y, y % 5 === 4 ? '#7a5a34' : '#c2a262'); P(u, v - 13, '#a8844a', 4); hang5(u + 3, v - 12, k); if (snow) P(u, v - 14, WHITE, 5); };
    // 橋欄杆：朝左上（亮）那一側一排小燈籠，只在海上那段
    let n = 0; const step = o.bridges.length > 1 ? 18 : 12;
    o.bridges.forEach(q => { const l = Math.hypot(q.x2 - q.x1, q.y2 - q.y1), ux = (q.x2 - q.x1) / l, uy = (q.y2 - q.y1) / l; let nx = -uy, ny = ux; if (nx + ny > 0) { nx = -nx; ny = -ny; }
      const wet = []; for (let t = 0; t <= l; t++) if (o.F[Math.round(q.y1 + uy * t) * o.W + Math.round(q.x1 + ux * t)] < .5) wet.push(t); if (!wet.length) return;
      const len = wet[wet.length - 1] - wet[0], m = Math.max(1, Math.round(len / step + .3)); for (let i = 0; i < m; i++) { const t = wet[0] + len * (i + .5) / m; hang3(Math.round(q.x1 + ux * t + nx * 4.5), Math.round(q.y1 + uy * t + ny * 4.5), col(n++)); } });
    // 小路
    const spots = lampSpots(o); spots.sort((a, b) => a[1] - b[1]).forEach(([u, v], i) => pole(u, v, col(i)));
    if (o.manor) o.manor.forEach(([u, v], i) => pole(u, v, col(i)));
    // 設施
    Object.keys(o.sites).forEach(k => { const L = o.lv[k], G = GATES[k] && GATES[k][L - 1], r = o.sites[k]; if (!G) return; let ca, cb;
      if (G.length === 3) { const cx = r.x + G[0], fy = r.y + G[1], hw = G[2]; ca = cx; cb = fy + 3; spotOf[k] = [cx, fy - 8, 48];
        [-1, 1].forEach(s => { const a = cx + s * hw - 1; P(a + 3, fy, SHADE, 3); P(a, fy - 16, WOOD[0], 1, 17); P(a + 1, fy - 16, WOOD[1], 1, 17); P(a + 2, fy - 16, WOOD[2], 1, 17); strip(P, a, fy - 13, 11, 3); });
        P(cx - hw - 4, fy - 18, WOOD[0], hw * 2 + 9); P(cx - hw - 4, fy - 17, WOOD[1], hw * 2 + 9); board(P, cx - 7, fy - 16, 15); if (snow) P(cx - hw - 4, fy - 19, WHITE, hw * 2 + 9); [-1, 1].forEach(s => hang3(cx + s * (hw + 4), fy - 16, 'red', 1));
      } else { const [l, r2, t, h, w, hx, hy, hw] = G; twice(k, Q => { strip(Q, r.x + l, r.y + t, h, w); strip(Q, r.x + r2, r.y + t, h, w); board(Q, r.x + hx, r.y + hy, hw); }); [l - 3, r2 + w + 2].forEach(u => hang3(r.x + u, r.y + t - 1, 'red', 1)); ca = r.x + Math.round((l + r2 + w) / 2); cb = r.y + t + h + 4; spotOf[k] = [r.x + (l + r2 + w) / 2, r.y + t + h / 2, Math.max(48, r2 + w - l + 14)]; }   // 春聯紙條中間那張特寫：中心、拍多寬
      const E = EXTRA[k] && EXTRA[k][L - 1];
      if (E) { const a = r.x + E[0], b = r.y + E[1];
        if (k === 'garage' && d < -1) { P(a - 1, b + 1, SHADE, 8); P(a - 2, b - 4, '#7fa8d6', 1, 5); P(a - 1, b - 4, '#5f8ec4', 3, 5); P(a + 2, b - 4, '#44699a', 2, 5); [[-3, -6, 4, 2], [0, -7, 3, 2], [2, -5, 3, 1], [5, 0, 3, 2], [8, 1, 1, 1], [-4, 1, 2, 1]].forEach(([u, v, w, h]) => { P(a + u, b + v, '#f4fafc', w, h); P(a + u + w - 1, b + v + h - 1, '#c9dcea'); }); P(a + 4, b + 1, '#e8b24e', 2, 1); }
        if (k === 'dock') { [0, 22].forEach(u => { P(a + u + 1, b, SHADE, 3); P(a + u, b - 10, WOOD[1], 1, 11); }); P(a, b - 10, '#ddd6c8', 23); if (snow) P(a, b - 11, WHITE, 23); for (let i = 0; i < 5; i++) { const u = a + 3 + i * 4; P(u, b - 9, '#c9a878', 2, 1); P(u, b - 8, '#b4bcc6', 1, 4); P(u + 1, b - 8, '#8c98a6', 1, 4); P(u, b - 7, INK); P(u - 1, b - 4, '#7c8796', 1, 1); P(u + 2, b - 4, '#7c8796', 1, 1); P(u, b - 4, '#9aa4b0', 2, 1); } }
        if (k === 'airfield' && (d >= -3 && d <= 4)) { const box = (u, v, c, c2) => { P(u + 6, v - 3, SHADE, 1, 4); P(u, v - 5, c, 6, 6); P(u + 4, v - 5, c2, 2, 6); P(u, v - 2, c2, 6, 1); P(u + 2, v - 6, '#5a4a3a', 2, 1); }; if (d < 1) box(a, b, '#4f7fb4', '#3a628e'); else { box(a + 7, b, '#4f7fb4', '#3a628e'); box(a, b, '#5f9a86', '#467566'); box(a + 3, b - 7, '#e3ac4c', '#bd8432'); } if (snow) P(a + (d < 1 ? 0 : 3), b - (d < 1 ? 6 : 13), WHITE, 6); }
        if (k === 'launchpad' && F.crackers) { P(a, b - 1, '#6b4a3a', 1, 1); P(a - 1, b, GOLD, 3); for (let i = 0; i < 9; i++) { const f = i % 2; P(a - 2, b + 1 + i * 2 + f, RL, 2); P(a + 1, b + 2 + i * 2 - f, RED, 2); P(a, b + 1 + i * 2, i % 3 === 1 ? GL : '#7a2a20', 1, 2); } P(a - 1, b + 19, GOLD, 3); }
        if (k === 'resort') [E[0], E[1]].forEach(u => { if (u != null) twice(k, Q => kumquat(Q, r.x + u, r.y + E[2], 0, snow)); }); }
      if (k === 'yeshi' && L > 2) cb += 9;   // 招牌站在兩支腳上，紙屑撒在腳邊的地上，不要撒到招牌上
      const red = k === 'garage' && L === 5; if (F.scraps && !red) twice('', Q => scraps(dry(Q), ca, k === 'dock' ? cb - 7 : cb, 14, k === 'dock' ? 4 : 5, o.rain));   // 五階車庫鋪紅地毯，不撒
      if (F.swept && !red) swept(P, ca + (G.length === 3 ? 0 : 6), k === 'dock' ? cb - 6 : cb + 2); });
    if (o.house) { if (F.scraps) twice('', Q => scraps(dry(Q), o.house[0], o.house[1], 13, 4, o.rain)); if (F.swept) swept(P, o.house[0] + 8, o.house[1] + 2); }
    // 工地牌：倒著貼的斗方
    Object.values(o.signs).forEach(q => { if (!q) return; const [a, b] = [q[0] + 4, q[1] + 2]; [0, 1, 2, 1, 0].forEach((w, y) => P(a - w, b - 2 + y, y < 2 ? RL : RED, w * 2 + 1)); P(a, b, GL); P(a - 1, b, INK); P(a, b + 1, INK); });
    // 圓環：大金桔（元宵換主燈，會動的那一層畫）；小島：木橋邊一盆中的
    let hub = null; if (o.hub) hub = { x: o.hub[0], y: o.hub[1] + 10, big: 1 }; else { const q = potSpot(Object.assign({ spots }, o)); if (q) hub = { x: q[0], y: q[1], big: 0 }; }
    if (hub) { hub.duck = hub.big && F.riddle; if (hub.duck) { for (let v = -7; v <= 7; v++) { const w = Math.round(Math.sqrt(49 - v * v)); P(hub.x - w, o.hub[1] + v, '#d6cfc2', w * 2 + 1); } } else kumquat(P, hub.x, hub.y, hub.big ? 2 : 1, snow).forEach((q, i) => { if (hub.big ? i % 3 === 1 : i % 4 === 1) tiny.push(q); }); }
    return { day: d, lit5, lit3, tiny, again, hub, spotOf, lamps: o.lamps, count: { road: spots.length, bridge: n } };
  }
  // 晚上：亮的燈籠。光暈都畫在同一張黑底的圖、重疊取最亮（lighten），最後一次加上去；離路燈 14 顆以內的、橋上的、金桔的小燈泡不加光暈
  function isleNight(x, ny) {
    const W = x.canvas.width, H = x.canvas.height, P = pen(x), g = mk(W, H), q = g.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'lighten';
    const glow = (a, b, r, al, c) => { if (ny.lamps.some(l => Math.hypot(l[0] - a, l[1] - 4 - b) < 14)) return; const G = q.createRadialGradient(a + .5, b + .5, 0, a + .5, b + .5, r), k = t => `rgb(${c.map(v => Math.round(v * al * t)).join(',')})`; G.addColorStop(0, k(1)); G.addColorStop(.5, k(.42)); G.addColorStop(1, 'rgb(0,0,0)'); q.fillStyle = G; q.fillRect(a - r, b - r, r * 2 + 1, r * 2 + 1); };
    const GC = { red: [255, 140, 84], duck: [255, 232, 196], nugget: [255, 198, 110], apple: [255, 130, 96], leaf: [190, 235, 140] };
    ny.lit5.forEach(([a, b, k]) => glow(a, b + 3, 8, .16, GC[k])); ny.lit3.forEach(([a, b, k, on]) => on && glow(a, b + 2, 7, .16, GC[k]));
    x.globalCompositeOperation = 'lighter'; x.drawImage(g, 0, 0); x.globalCompositeOperation = 'source-over';
    if (ny.again.length) { q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); const Q = pen(q); ny.again.forEach(f => f(Q)); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(18,22,58,.36)'; q.fillRect(0, 0, W, H); x.drawImage(g, 0, 0); }
    ny.lit5.forEach(([a, b, k]) => lamp5(P, a, b, k, true)); ny.lit3.forEach(([a, b, k]) => lamp3(P, a, b, k, true)); ny.tiny.forEach(([a, b]) => { P(a, b, '#ffe6a6'); P(a + 1, b, '#f0b45a'); });
  }
  // 船頭綁紅布：圖裡船頭都朝下，找最下面那一顆往上 6 顆綁；船身窄的綁小一點
  const ribs = new Map();
  function ribbon(im) {
    if (!im || !im.width) return im; if (ribs.has(im)) return ribs.get(im);
    const w = im.width, h = im.height, c = mk(w, h), x = c.getContext('2d'); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, w, h).data, P = pen(x), row = v => { let l = -1, r = -1; for (let u = 0; u < w; u++) if (D[(v * w + u) * 4 + 3] > 200) { if (l < 0) l = u; r = u; } return l < 0 ? null : [l, r]; };
    let t = h - 1; while (t > 0 && !row(t)) t--; let v = Math.max(3, t - 6), q = row(v) || [w / 2 - 2, w / 2 + 2]; const tip = row(t), a = Math.round((q[1] - q[0] > 16 ? (tip[0] + tip[1]) : (q[0] + q[1])) / 2), wide = q[1] - q[0] >= 6;
    if (wide) { P(a - 2, v - 1, RED, 2, 2); P(a + 1, v - 1, RED, 2, 2); P(a - 2, v - 1, RL); P(a + 1, v - 1, RL); P(a - 2, v + 1, RED, 1, 2); P(a + 2, v + 1, RD, 1, 2); } else { P(a - 1, v - 1, RED, 1, 1); P(a + 1, v - 1, RED, 1, 1); P(a - 1, v + 1, RED, 1, 1); P(a + 1, v + 1, RD, 1, 1); } P(a, v - 1, RL, 1, 2); P(a, v, GOLD);
    c.natKey = im.natKey; ribs.set(im, c); return c;
  }

  // ---------- 元宵的主燈：茱莉鴨（白紙糊的燈籠、骨架線、橘嘴、半瞇平眼、藍領結、紅底座），寬 25、高 33；0 正面、1 側面（朝左）、2 背面 ----------
  const DUCK = {}, DWX = 27, DHX = 35;
  function duck(f, flip, night, snow) {
    const id = f + (flip ? 'f' : '') + (night ? 'n' : '') + (snow ? 's' : ''); if (DUCK[id]) return DUCK[id];
    const c = mk(DWX, DHX), x = c.getContext('2d'), P0 = pen(x), P = (a, b, col, w = 1, h = 1) => P0(flip ? DWX - a - w : a, b, col, w, h);
    const C = night ? { w: '#fff0d2', l: '#fffaec', e: '#d9bd94', r: '#ead2aa', k: '#33211c', o: '#f0923a', od: '#cc6a22', b: '#3f6fc0', bl: '#6d98dc', lid: '#dcc49e', red: ['#d8503c', '#b33a2f', '#8a2b23'] } : { w: '#fbf8f1', l: '#ffffff', e: '#b5aa98', r: '#e4dccd', k: '#2c2c2c', o: '#f0a03a', od: '#d9862a', b: '#3d6fb6', bl: '#6a96d4', lid: '#ddd6c8', red: ['#d65a48', '#b33a2f', '#8a2b23'] };
    const ball = (cx, cy, rx, ry, lines) => { for (let v = -ry; v <= ry; v++) for (let u = -rx; u <= rx; u++) { const e = u * u / (rx * rx - .6) + v * v / (ry * ry + .6); if (e > 1) continue; const k = Math.sqrt(1 - v * v / (ry * ry + .6)), rib = lines.some(q => Math.round(q * rx * k) === u); P(cx + u, cy + v, e > .8 || u + v > (rx + ry) * .62 ? C.e : rib ? C.r : u + v < -(rx + ry) * .3 ? C.l : C.w); } };
    // 底座：紅色圓台＋金邊
    P(5, 31, 'rgba(30,40,30,.26)', 19, 3); const stand = () => { P(6, 28, C.red[1], 15, 4); P(6, 28, C.red[0], 5, 4); P(17, 28, C.red[2], 4, 4); P(5, 28, '#e8c35a', 17); P(6, 31, '#a87a26', 15); };
    if (f === 1) { for (let i = 0; i < 6; i++) { const l = 24 - i, r = 25 - (i >> 1); P(l, 12 + i, C.e, r - l + 1); if (r - l > 1) P(l + 1, 12 + i, C.w, r - l - 1); } }   // 側面：翹起來的尾巴
    ball(13, 21, 11, 7, [-.72, 0, .72]);
    if (night) { [[0, 2.6, '#fff6de'], [0, 1.4, '#fffdf4']].forEach(([, r, col]) => { for (let v = -3; v <= 3; v++) for (let u = -4; u <= 4; u++) if (u * u / (r * r * 2) + v * v / (r * r) <= 1) P(13 + u, 21 + v, col); }); }
    stand(); const hx = f === 1 ? 10 : 13; ball(hx, 8, 8, 7, f === 0 ? [] : f === 1 ? [.55] : [-.6, 0, .6]);
    if (f === 0) { [[8, 11], [15, 18]].forEach(([a]) => { P(a, 5, C.lid, 4, 2); P(a - (a < 13 ? 1 : 0), 7, C.k, 5); P(a, 8, '#ffffff', 4); P(a + 1 + (a < 13 ? 1 : 0), 8, C.k, 2); }); P(9, 10, C.o, 9, 1); P(8, 11, C.o, 11, 2); P(9, 12, C.od, 9, 1); P(10, 10, '#ffc278', 4); }
    if (f === 1) { P(5, 5, C.lid, 4, 2); P(4, 7, C.k, 5); P(5, 8, '#ffffff', 3); P(5, 8, C.k, 2); P(0, 10, C.o, 6, 1); P(0, 11, C.o, 7, 2); P(0, 12, C.od, 6, 1); P(1, 10, '#ffc278', 3); }
    // 領結：正面整個、側面在胸前、背面只剩繞過去的一條
    if (f === 0) { P(8, 15, C.b, 4, 4); P(15, 15, C.b, 4, 4); P(11, 16, C.b, 5, 2); P(12, 15, C.bl, 3, 4); P(8, 15, C.bl, 2); P(15, 15, C.bl, 2); P(11, 15, C.w); P(15, 15, C.b); } else if (f === 1) { P(5, 15, C.b, 11, 1); P(3, 15, C.b, 3, 4); P(8, 15, C.b, 3, 4); P(6, 15, C.bl, 2, 3); } else { P(7, 15, C.b, 13, 2); P(7, 15, C.bl, 4); const T = [[16, 2], [15, 2], [14, 3], [13, 3], [12, 4], [12, 4], [12, 4], [13, 2]]; T.forEach(([u, w], i) => P(u - 1, 16 + i, C.e, w + 2)); P(13, 24, C.e, 2); P(16, 15, C.e, 2); T.forEach(([u, w], i) => P(u, 16 + i, C.l, w)); P(14, 20, C.r, 1, 2); }   // 背面：一小撮往上翹的尾巴
    if (snow && !night) { P(hx - 4, 1, WHITE, 9); P(hx - 6, 2, WHITE, 3); } P(hx, 0, GOLD, 1, 1);
    return DUCK[id] = c;
  }
  let halo = null; const ring = () => { if (halo) return halo; halo = mk(41, 41); const x = halo.getContext('2d'), g = x.createRadialGradient(20.5, 20.5, 6, 20.5, 20.5, 20); g.addColorStop(0, 'rgba(255,226,170,.3)'); g.addColorStop(.5, 'rgba(255,214,150,.13)'); g.addColorStop(1, 'rgba(255,214,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 41, 41); return halo; };

  // ---------- 煙火：四種顏色、每種先畫好 8 張（每秒 12 格放兩輪慢的），一次一朵 ----------
  const BC = [['#ffd98a', '#ff9a5a', '#fff3d0'], ['#ff9a8a', '#f0d27a', '#ffe6dc'], ['#a8dcff', '#f4f8ff', '#ffffff'], ['#c8f0a0', '#ffe08a', '#f6ffe0']], BN = 8, BR = 30; const burstF = {};
  function burst(c) { if (burstF[c]) return burstF[c]; const [A, B, L] = BC[c], n = 28; return burstF[c] = Array.from({ length: BN }, (_, i) => { const im = mk(BR * 2 + 9, BR * 2 + 13), P = pen(im.getContext('2d')), u = (i + 1) / BN, k = 1 - Math.pow(1 - u, 2.4), al = u < .6 ? 1 : 1 - (u - .6) / .5;
    for (let q = 0; q < n; q++) { const out = q < 18, t = out ? q / 18 * TAU : (q - 18) / 10 * TAU + .3, r = (out ? 27 : 15) * (.94 + hs(q, c) * .12); for (let m = u < .8 ? 4 : 2; m >= 0; m--) { const kk = Math.max(0, k - m * .055 * (1.35 - u)), a = BR + 4 + Math.cos(t) * r * kk, b = BR + 4 + Math.sin(t) * r * kk + u * u * 5; im.getContext('2d').globalAlpha = Math.max(.1, al * (m ? .75 / m : 1)); const z = m === 0 && u < .75 ? 2 : 1; P(Math.round(a), Math.round(b), m === 0 && u < .5 ? L : out ? A : B, z, z); } }
    return im; }); }
  let skyIm = null; const skyLamp = () => { if (skyIm) return skyIm; skyIm = mk(9, 13); const P = pen(skyIm.getContext('2d')); [[2, 5], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [2, 5], [2, 5], [2, 5]].forEach(([a, w], y) => { for (let u = 0; u < w; u++) P(a + u, y + 1, y < 4 ? (u >= w - 2 ? '#9c4a22' : '#c0622c') : y < 7 ? (u >= w - 2 ? '#cf7432' : '#e88e40') : '#ffbe68'); }); P(4, 3, '#8a3a1c', 1, 3); P(3, 10, '#ffe9a8', 3, 1); P(4, 11, '#fff6d8', 1, 1); return skyIm; };

  // s：{ X, S（存檔）, out（XiaodaoDraw.render 回來的，out.ny 是上面 isleDraw 的）, calm（減少動態效果）, wet（下雨、起霧：不放煙火和天燈）, snow }
  function isleMake(o) {
    const { X, S, out, calm } = o, ny = out.ny, F = phase(ny.day), hub = ny.hub, W = out.W, at = (u, v) => { const i = Math.round(u), j = Math.round(v); return i < 0 || j < 0 || i >= W || j >= out.H ? 0 : out.F[j * W + i]; };
    const box = X.FAC_KEYS.filter(k => X.level(S, k)).flatMap(k => X.boxesOf(k, X.level(S, k))), fire = !calm && !o.wet && (ny.day === -1 || ny.day === 0), sky = !calm && !o.wet && F.riddle;
    // 煙火開在哪：發射台蓋好了從塔頂放，不然從沙灘放；開在海上、樹林上面，不蓋到房子
    const places = []; if (fire) { const lv = X.level(S, 'launchpad'), r = out.sites.launchpad, tw = lv && [r.x + TOWER[lv - 1][0], r.y + TOWER[lv - 1][1]], b = o.bounds;
      const calmAt = (u, v) => { let ok = 0, n = 0; for (let p = -24; p <= 24; p += 12) for (let q = -24; q <= 24; q += 12) { n++; const s0 = at(u + p, v + q) < .3, tr = !s0 && out.trees.some(t => Math.hypot(t[0] - u - p, t[1] - v - q) < t[2] + 7); if ((s0 || tr) && !box.some(k => u + p > k.x && u + p < k.x + k.w && v + q > k.y && v + q < k.y + k.h)) ok++; } return ok / n; };
      if (tw) { for (let u = -70; u <= 70; u += 14) for (let v = -62; v <= -20; v += 14) if (tw[1] + v > b.y - 20) { const k = calmAt(tw[0] + u, tw[1] + v); if (k > .55) places.push([tw[0] + u, tw[1] + v, tw[0], tw[1], k]); } }
      else for (let v = b.y; v < b.y + b.h; v += 12) for (let u = b.x + 20; u < b.x + b.w - 20; u += 14) { if (!(at(u, v) >= .4 && at(u, v) < .62 && at(u, v - 14) < .3)) continue; const k = calmAt(u, v - 40); if (k > .7) places.push([u, v - 40, u, v, k]); }
      places.sort((p, q) => q[4] - p[4]); places.length = Math.min(places.length, 14); }
    const F1 = { next: 2, t: 0, b: null, n: 0 }; let clock = 0, last = 0, dt0 = 0;
    // 天燈：內灣上空三盞，慢慢往上、頭尾淡掉
    const hi = X.level(S, 'resort') >= 4 ? 552 : 588, SK = sky ? [[330, 0], [430, 13], [512, 26]].map(([u, ph]) => ({ u, ph })) : [];
    const api = {
      hub, places, fire: F1, state: () => ({ clock, F1, places: places.length }),
      // run：false 的時候停在原地（拖動、縮放、開小窗）；煙火停的時候不畫
      paint(x, now, night, run, rocket) {
        dt0 = last ? Math.min(.12, (now - last) / 1000) : 0; last = now; if (run) clock += dt0;
        if (hub && hub.duck) { const st = calm ? 0 : Math.floor(clock / 3) % 4, im = duck([0, 1, 2, 1][st], st === 3, night, o.snow > 0); if (night) { x.globalCompositeOperation = 'lighter'; x.drawImage(ring(), hub.x - 20, hub.y - 32); x.globalCompositeOperation = 'source-over'; } x.drawImage(im, hub.x - 13, hub.y - 31); }
        if (!night) return;
        SK.forEach(({ u, ph }, i) => { const T = 39, t = (clock + ph) % T, v = hi - t * 2.4, al = Math.min(1, t / 4, (T - t) / 6); if (al <= 0) return; x.globalAlpha = al; x.drawImage(skyLamp(), Math.round(u + Math.sin(clock * .3 + i * 2) * 5) - 4, Math.round(v) - 6); x.globalAlpha = 1; });
        if (!places.length || !run || rocket) return;
        if (!F1.b) { if (clock < F1.next) return; const p = places[Math.floor(Math.random() * places.length)]; F1.b = { p, c: F1.n++ % BC.length, t: 0 }; }
        const B = F1.b, [cx, cy, sx, sy] = B.p; B.t += dt0;
        if (B.t < .55) { const u = B.t / .55, e = 1 - (1 - u) * (1 - u), a = Math.round(sx + (cx - sx) * e), b = Math.round(sy + (cy - sy) * e); x.fillStyle = 'rgba(255,200,130,.45)'; x.fillRect(Math.round(sx + (cx - sx) * Math.max(0, e - .12)), Math.round(sy + (cy - sy) * Math.max(0, e - .12)), 1, 2); x.fillStyle = '#ffe9b8'; x.fillRect(a, b, 1, 2); return; }
        const n = Math.floor((B.t - .55) * 8); if (n >= BN) { F1.b = null; F1.next = clock + 8 + Math.random() * 4; return; } x.drawImage(burst(B.c)[n], Math.round(cx) - BR - 4, Math.round(cy) - BR - 4);
      },
      hit(wx, wy, s) { if (!hub) return false; const h = hub.duck ? 31 : hub.big ? 28 : 17, w = hub.big ? 13 : 7, g = 22 / s; return Math.abs(wx - hub.x) <= Math.max(w, g) && Math.abs(wy - hub.y + h / 2) <= Math.max(h / 2, g); },
      tap() { return hub.duck ? DUCKSAY[calm ? 1 : 0] : POTSAY[(api.k = (api.k || 0) + 1) % 2 ? 0 : 1]; },
    };
    return api;
  }

  root.XiaodaoNewyear = { begin, dayOf, phase, COUPLET, LINE, LOOK, FACLET, isle: { draw: isleDraw, night: isleNight, make: isleMake, ribbon, duck, burst } };
})(typeof window !== 'undefined' ? window : this);
