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
  root.XiaodaoNewyear = { begin, dayOf, phase, COUPLET, LINE, LOOK };
})(typeof window !== 'undefined' ? window : this);
