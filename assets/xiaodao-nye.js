// 我的小島・跨年夜（2026-12-26）：12/31 18:00 到 1/1 8:00。島上的倒數牌、對岸 27 樓一層一層亮、小路和碼頭的金色燈泡、零點海上的煙火、元旦日出；夜市街也用這裡的 27 樓、煙火和台詞。
// 只管畫和字：不碰規則、不碰存檔、不碰錢、不送東西。xiaodao.html 的 NYE_ON 開著、而且在這段時間裡才載這個檔。
// XiaodaoNye.at(毫秒) → { y: 新的那一年, s: 離零點幾秒（之前是負的） }，不在這段時間回 null
// XiaodaoNye.make({ X, S, out, b, calm }) → 島上的東西：back()（海平線、天空、27 樓、煙火、太陽，畫在島後面）、front()（燈泡、倒數牌）、hit()、tap()
// 煙火什麼時候放只看離零點幾秒（burstsAt），所以大家的手機、島和夜市街看到的是同一場；中途切出去再回來也接得上。
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, hs = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }, clamp = v => Math.max(0, Math.min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, pen = x => (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); }, dim = c => { const [r, g, b] = hex(c); return `rgb(${Math.round(r * .36 + 3)},${Math.round(g * .42 + 4)},${Math.round(b * .6 + 9)})`; };
  // ---------- 時間（秒，零點是 0）----------
  const FROM = -6 * 3600, TO = 8 * 3600, LAMPS = -600, DARK = [-1800, 1860], SHOW = 60, END = 1800, SUN = [22800, 25800];   // SUN：6:20～7:10
  function at(ms) { const d = new Date(ms + 288e5 + 12 * 3600e3), y = d.getUTCFullYear(), s = (ms - (Date.UTC(y, 0, 1) - 288e5)) / 1000; return s >= FROM && s < TO ? { y, s } : null; }
  const floorsAt = s => Math.max(1, Math.min(27, 27 + Math.floor(s / 60)));   // 23:35 起一分鐘亮一層（23:35 亮第二層），零點亮到 27 樓；之前只有一樓大廳
  const sunAt = s => (s - SUN[0]) / (SUN[1] - SUN[0]);

  // ---------- 字 ----------
  const GL = {"倒": [".#.........#", ".#.#####.#.#", "##..#....#.#", "##.#..#..#.#", ".#.#####.#.#", ".#...#...#.#", ".#.#####.#.#", ".#...#...#.#", ".#...#.....#", ".#.#####...#", ".#........##"], "數": ["...#....#...", ".#####..#...", ".#.#.#.#####", "#######.#.#.", ".#.#.#.#..#.", ".#####..#.#.", "..#.....#.#.", "#######..#..", ".#..#...###.", "..##...#..#.", "##..##.#...#"], "跨": [".####..#....", ".#..#######.", ".#..#.#..#..", ".##########.", "...#........", ".#.########.", ".#.#..#.....", ".#.#..#####.", ".####.....#.", ".###.....##.", ".......###.."], "年": ["...#........", "...#........", "..#########.", ".##...#.....", ".##########.", "..##..#.....", "..##..#.....", "..##..#.....", "############", "......#.....", "......#.....", "......#....."], "新": ["...#.....##.", ".#####.###..", "....#..#....", "..#.#..#....", ".#####.#####", "...#...#.#..", ".#####.#.#..", "...#...#.#..", ".#.#####.#..", ".#.#.##..#..", "...#..#..#..", "...#..#..#.."], "絆": ["...#......#.....", "...#...#..##..#.", "..##...#..##.##.", "..#..#..#.##.#..", ".##.#...#.####..", ".####.....##....", "...#...########.", "..####....##....", ".##.##....##....", ".#####....##....", "......#########.", ".#.#.#....##....", ".#.#.#....##....", ".#.#.#....##....", ".#.#......##....", "..........#....."]};
  const NUM = ['01110,10001,10011,10101,11001,10001,01110', '00100,01100,00100,00100,00100,00100,01110', '01110,10001,00001,00110,01000,10000,11111', '11110,00001,00001,01110,00001,00001,11110', '00010,00110,01010,10010,11111,00010,00010', '11111,10000,11110,00001,00001,10001,01110', '00110,01000,10000,11110,10001,10001,01110', '11111,00001,00010,00100,01000,01000,01000', '01110,10001,10001,01110,10001,10001,01110', '01110,10001,10001,01111,00001,00010,01100'].map(r => r.split(','));
  const SAY = {
    board: (y, s) => { const r = Math.ceil(-s); if (s >= 0) return `${y} 年了。牌子放到早上八點，燈泡還沒壞就先不拆。`; if (r <= 60) return `剩 ${r} 秒。別看我，看海那邊。`; const m = Math.floor(r / 60), h = Math.floor(m / 60); return `還有${h ? ` ${h} 小時` : ''}${m % 60 ? ` ${m % 60} 分` : '整'}。牌子有插電，人不用一直盯著。`; },
    tower: (n, s) => s >= SUN[0] ? '燈都關了。管理員又走了一趟。' : n < 2 ? '十一點三十五分起，一分鐘亮一層。現在只有一樓大廳。' : n < 26 ? `亮到 ${n} 樓了，還有 ${27 - n} 分鐘。管理員是走樓梯上去按的。` : n < 27 ? '剩最後一層。管理員在 26 樓，先喘一下。' : '27 層都亮了。電費單下個月再看。',
    eve: ['對面 27 樓，23:35 起一分鐘亮一層。亮到頂，就是明年。', '對面那棟 27 樓在倒數。亮到頂，就是明年。'],   // 當晚第一次打開島；23:35 以後換後面那句
    dn: '跨年這一段先放夜景，零點半以後再換。',
    zero: '新年快樂', sun: ['天快亮了。太陽會從右邊的海上來。', '元旦的太陽，跟昨天是同一顆。早。'],
  };
  // 夜市街：before 零點以前、after 零點以後（老闆一攤一句，路人輪流）
  const STREET = {
    before: { boss: { nugget: '油鍋劈哩啪啦的，是煙火在彩排。', sausage: '倒數的時候，我也不會眨眼。', tea: '跨年限定：新年全糖，舊年去冰。', books: '今年沒看完的，明年再繼續不看。', chair: '我會致詞到零點。大家已經開始倒數了。' }, folk: ['先吃宵夜，再跨年。順序不能錯。', '等對面那棟亮到頂，我就不吃了。真的。', '這條隊伍很長，可能會排到明年。', '大家在等零點，老闆在等我點餐。', '說好早點回去。每年都這樣說。'] },
    after: { boss: { yam: '新年第一條地瓜。去年就開始烤了。', braise: '新的一年，先夾再許願。', dessert: '布丁說它跨年了，還是布丁。' }, folk: ['去年買的雞排，今年才吃完。', '新年願望是再來一份，要辣。', '煙火看完了，脖子也酸了。'] },
  };

  // ---------- 天空：上到下五個顏色，直的一小條（有網點）橫向鋪滿；照螢幕的點畫，不跟著島放大（1.46 倍這種倍數會把網點拉成一格一格深淺的方塊，2026-12-26 修）----------
  const NIGHT = ['#0a1838', '#0e2250', '#152c62', '#223a78', '#3c4a88'], DAY = ['#5fb2d4', '#86c6dd', '#aed9e2', '#d2e8e0', '#eef0dc'];
  const DAWN = [[0, NIGHT], [.16, ['#1c1c50', '#34296a', '#5e3c80', '#93527f', '#c06c78']], [.44, ['#364686', '#6a5a9c', '#b87094', '#f09a6e', '#ffcf86']], [.72, ['#5c8cbc', '#94a8c4', '#dcb8b0', '#fbd098', '#ffe8a8']], [1, DAY]];
  const dawn = u => { u = clamp(u); let i = 0; while (i < DAWN.length - 2 && u > DAWN[i + 1][0]) i++; const [a, p] = DAWN[i], [b, q] = DAWN[i + 1], t = (u - a) / (b - a); return p.map((c, k) => mix(c, q[k], t)); };
  const SH = 260, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function skyTile(C, N) { const c = mk(8, N), P = pen(c.getContext('2d')); for (let j = 0; j < N; j++) { const t = Math.pow(j / (N - 1), 1.3) * (C.length - 1), k = Math.min(C.length - 2, Math.floor(t)), f = t - k; for (let i = 0; i < 8; i++) P(i, j, C[k + (f * 16 > BAYER[(j & 3) * 4 + (i & 3)] + .5 ? 1 : 0)]); } return c; }

  // ---------- 對岸那棟 27 樓：一層四顆高、五扇窗；屋頂一塊朱色的「絆」 ----------
  const FH = 4, TW = 27;
  function tower(P, x, y, night, fh = FH) {   // x 中間、y 地面、fh 一層幾顆高（夜市街遠一點，用 2）；畫暗的樓（窗都沒亮）
    const c = night ? ['#46537f', '#35406a', '#28325a', '#1d2648'] : ['#f1ede4', '#dcd6ca', '#bdb6aa', '#8fb0c0'], l = x - (TW >> 1), t = y - 27 * fh - 3;
    P(l, t, c[1], TW, 27 * fh + 3); P(l, t, c[0], 2, 27 * fh + 3); P(l + TW - 5, t, c[2], 5, 27 * fh + 3); P(l - 1, t - 2, c[0], TW + 2, 2); P(l - 1, t, c[2], TW + 2);
    for (let f = 1; f <= 27; f++) windows(P, x, y, f, () => c[3], fh);
    P(l - 3, y - 4, c[2], TW + 6, 4); P(l - 3, y - 5, c[0], TW + 6);
    P(x - 8, t - 6, night ? '#2a3154' : '#8a8378', 1, 5); P(x + 7, t - 6, night ? '#2a3154' : '#8a8378', 1, 5); sign(P, x, t, night ? '#5a2a30' : '#b33a2f', night ? '#8a6a68' : '#fdf5e4');
  }
  const windows = (P, x, y, f, col, fh) => { const l = x - (TW >> 1), v = y - f * fh - 2; if (f === 1) { P(l + 9, v + 1, col(0), 9, fh - 1); return; } for (let i = 0; i < 5; i++) P(l + 3 + i * 4, v + 1, col(i), 3, fh >> 1); };
  const sign = (P, x, t, bg, ink) => { P(x - 11, t - 25, bg, 22, 21); GL['絆'].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') P(x - 8 + i, t - 23 + j, ink); })); };
  const WIN = ['#ffdf94', '#ffd27a', '#ffe9b4', '#ffcf86'];
  function towerLit(P, x, y, n, fh = FH) { const t = y - 27 * fh - 3; for (let f = 1; f <= n; f++) windows(P, x, y, f, i => WIN[Math.floor(hs(f, i + 3) * 4)], fh); if (n >= 27) { sign(P, x, t, '#c8432f', '#fff6e0'); P(x - 11, t - 25, '#ffd98a', 22); P(x - 11, t - 5, '#ffd98a', 22); } }

  // ---------- 煙火：金、銀、藍，加兩種過年用過的紅、綠；都是一顆一顆的點，先畫好每一張 ----------
  // [半徑, 種類, 主色, 副色, 亮心]；willow 會往下垂、double 兩圈
  const KIND = [[78, 'willow', '#ffc23e', '#e07a2c', '#fff0bc'], [68, 'ring', '#f2f6ff', '#9db4dc', '#ffffff'], [68, 'ring', '#5fa6ff', '#2f66dc', '#dcebff'], [60, 'double', '#ffc84e', '#f4f6fb', '#fff6dc'], [56, 'double', '#6fb0ff', '#ffd25a', '#eaf3ff'], [54, 'ring', '#ffb63c', '#f0703c', '#fff0c4'], [42, 'ring', '#ff7a66', '#ffc05a', '#ffe6dc'], [42, 'ring', '#9fe07e', '#ffe08a', '#f2ffe0'], [104, 'big', '#ffc23e', '#ff8a3c', '#fff6d4']];   // 最後一種特別大：零點第一朵、之後每十朵一朵
  const BN = 11, FPS = 7, RISE = .55, LIFE = RISE + BN / FPS, frames = KIND.map(() => []);
  function frame(k, i) { if (frames[k][i]) return frames[k][i]; const [R, type, A, B, L] = KIND[k], big = type === 'big', wil = big || type === 'willow', m = R + 8, c = mk(m * 2, m * 2 + 24), x = c.getContext('2d'), P = pen(x), u = (i + 1) / BN, e = v => 1 - Math.pow(1 - v, 3.2), al = u < .6 ? 1 : 1 - (u - .6) / .46;
    const rings = big ? [[1, 40, A], [.8, 32, B], [.6, 26, '#fff0c8'], [.38, 16, A], [.18, 8, L]] : type === 'double' ? [[1, 32, A], [.8, 24, A], [.5, 18, B], [.26, 9, B]] : wil ? [[1, 32, A], [.8, 26, A], [.56, 18, B], [.3, 10, A]] : R < 50 ? [[1, 24, A], [.72, 17, A], [.42, 11, B]] : [[1, 34, A], [.8, 26, A], [.56, 18, B], [.3, 10, L]], tail = wil ? 11 : 7;
    const h = R * e(u) * 1.05, g = x.createRadialGradient(m, m, 0, m, m, h), ha = .3 * clamp(al) * Math.min(1, (i + 2) / 4), rgb = hex(A).join(); g.addColorStop(0, `rgba(${rgb},${ha})`); g.addColorStop(.6, `rgba(${rgb},${ha * .5})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, m * 2, m * 2);   // 裡面淡淡一團同色的光，中間才不會空空的
    rings.slice(0, i ? 9 : 2).forEach(([rr, n, col], q) => { for (let p = i ? 0 : q; p < n; p += i ? 1 : 2) { const t = (p + q * .5) / n * TAU, r = R * rr * (.93 + hs(p, k * 7 + q) * .12); for (let z = i ? tail : 3; z >= 0; z--) { const v = Math.max(.02, u - z * .034), a = m + Math.cos(t) * r * e(v), b = m + Math.sin(t) * r * e(v) + v * v * (wil ? 26 : 8); x.globalAlpha = Math.max(.05, clamp(al) * (z ? .95 / Math.pow(z, .45) : 1)); const s = z === 0 ? (big && i && u < .5 ? 4 : i && u < .85 ? 3 : 2) : z < 3 && i > 1 && R > 50 && u < .7 ? 3 : z < 7 && u < .9 ? 2 : 1; P(Math.round(a), Math.round(b), z === 0 ? (u < .3 || p % 4 === i % 4 ? L : col) : z < 4 ? col : B, s, s); } } });
    return frames[k][i] = c; }
  let made = 0; const warm = () => { if (made >= KIND.length * BN) return false; frame(Math.floor(made / BN), made % BN); made++; return true; };   // 零點以前先一張一張畫好，零點才不會頓
  // 現在天上有哪幾朵：[第幾朵, 種類, 左右 0～1, 高低 0～1, 放了幾秒]。前一分鐘每 .54 秒一朵（一秒不到兩朵、同時最多四朵），之後 14 秒左右一朵，00:30 停
  const STEP = .54, N1 = Math.floor((SHOW - LIFE) / STEP);
  function kindOf(k, t) { const r = hs(k, 5); if (k < 500 && k % 10 === 0 || k === 107) return 8; if (k < 4) return [0, 1, 2, 0][k]; if (t < 18) return [0, 1, 2, 3, 5][Math.floor(r * 5)]; if (t < 36) return [1, 2, 4, 2, 1][Math.floor(r * 5)]; if (t < 48) return Math.floor(r * 8); return k % 3 === 0 ? 0 : k % 3; }
  function burstsAt(s) { const L = []; if (s < -RISE || s > END) return L; const add = (n, t0, t) => { const g = s - t0 + (n < 500 ? RISE : 0); if (g >= 0 && g < LIFE) { const k = kindOf(n, t), q = n < 4 ? [.5, .15, .84, .3][n] : .06 + ((n * .382) % 1) * .88; L.push([n, k, k === 8 ? .5 + (q - .5) * .72 : q, n ? hs(n, 23) : .5, g]); } };   // 提早升空：零點整剛好炸開第一朵（最大的金色，在 27 樓旁邊）；特別大的往中間靠，不要被切掉
    if (s < SHOW) for (let n = Math.max(0, Math.floor((s + RISE - LIFE) / STEP)); n <= Math.min(N1, (s + RISE) / STEP); n++) add(n, n * STEP, n * STEP);
    else { const q = Math.floor((s - SHOW) / 14); for (const n of [q - 1, q]) if (n >= 0 && n < 124) add(500 + n, SHOW + n * 14 + 2 + hs(n, 9) * 7, 40); } return L; }
  const STILL = [900, 0, .55, .5, RISE + 4.5 / FPS];   // 減少動態效果：靜靜的一朵
  function burstDraw(x, [n, k, , , g], cx, cy, y0) { if (k === 8) cy += (y0 - cy) * .18; cx = Math.round(cx); cy = Math.round(cy); if (g < RISE) { const u = g / RISE, e = 1 - (1 - u) * (1 - u), b = Math.round(y0 + (cy - y0) * e); x.fillStyle = 'rgba(255,214,150,.4)'; x.fillRect(cx, b + 3, 1, 5); x.fillStyle = '#fff0c4'; x.fillRect(cx, b, 1, 3); return; } const c = frame(k, Math.min(BN - 1, Math.floor((g - RISE) * FPS))); x.drawImage(c, cx - c.width / 2, cy - c.width / 2); }

  // ---------- 倒數牌（還有一小時以上是「時：分」，最後一小時是「分：秒」）：木架、燈泡排的字；沒有圓環的島擺在中間海上的木筏 ----------
  const BW = 92, BH = 66, boards = new Map();
  const faceText = (y, s) => { if (s >= 0) return String(y); const r = Math.ceil(-s); const p2 = n => String(n).padStart(2, '0'); if (r < 3600) return p2(Math.floor(r / 60)) + ':' + p2(r % 60); const m = Math.floor(r / 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  function board(text, ph, night, raft, head) { const id = [text, ph, night, raft].join(); if (boards.has(id)) return boards.get(id); if (boards.size > 24) boards.clear();
    const c = mk(BW, BH), x = c.getContext('2d'), P0 = pen(x), P = (a, b, q, w, h) => P0(a, b, night && q[0] === '#' ? dim(q) : q, w, h), cx = BW >> 1, ft = BH - (raft ? 9 : 5), W1 = '#a87048', W2 = '#8a5a36', W3 = '#6a4226';
    if (raft) { P(6, ft + 6, 'rgba(20,40,60,.3)', BW - 10, 3); for (let i = 0; i < 4; i++) { P(4, ft - 2 + i * 2, i % 2 ? W2 : W1, BW - 8, 2); P(4, ft - 1 + i * 2, W3, BW - 8); } for (let i = 14; i < BW - 8; i += 21) P(i, ft - 2, '#d9cba5', 2, 8); P0(1, ft + 5, night ? 'rgba(150,180,225,.4)' : 'rgba(244,252,250,.8)', 9); P0(BW - 11, ft + 6, night ? 'rgba(150,180,225,.4)' : 'rgba(244,252,250,.8)', 9); }
    else P(cx - 32, ft + 1, 'rgba(30,40,30,.26)', 68, 3);
    [cx - 27, cx + 24].forEach(a => { P(a, 13, W1, 1, ft - 12); P(a + 1, 13, W2, 1, ft - 12); P(a + 2, 13, W3, 1, ft - 12); P(a - 3, ft - 1, W2, 9, 2); P(a - 3, ft - 1, W1, 9); });
    for (let i = 0; i < 9; i++) { P(cx - 36 + i, ft - i, W2, 2); P(cx + 34 - i, ft - i, W3, 2); }
    // 上面一小塊木牌：倒數／新年
    P(cx - 16, 0, W3, 32, 15); P0(cx - 15, 1, night ? '#c79a5c' : '#d9b98a', 30, 13); P0(cx - 15, 1, night ? '#e0b878' : '#ecd5ae', 30); [...head].forEach((ch, k) => GL[ch].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') P0(cx - 13 + k * 13 + i, 1 + j, '#3a2114'); })));
    // 牌面
    P(cx - 34, 16, W3, 69, 30); P(cx - 33, 17, W1, 67, 28); P(cx - 31, 19, '#2b2733', 63, 24);
    for (let i = 0; i < 17; i++) for (const v of [17, 43]) { const on = (i + ph) % 2 === 0; P0(cx - 32 + i * 4, v, on ? '#ffe08a' : night ? '#a8793a' : '#c99a4a', 2, 2); if (on) P0(cx - 32 + i * 4, v, '#fff6d4'); } for (let j = 0; j < 6; j++) for (const u of [cx - 33, cx + 32]) P0(u, 21 + j * 4, (j + ph) % 2 ? '#ffe08a' : night ? '#a8793a' : '#c99a4a', 2, 2);
    const wd = [...text].reduce((a, ch) => a + (ch === ':' ? 6 : 12), -2); let u = cx - (wd >> 1); const lit = night ? '#ffe28e' : '#ffd766', off = '#413a46';
    for (const ch of text) { if (ch === ':') { P0(u, 27, lit, 2, 2); P0(u, 33, lit, 2, 2); u += 6; continue; } NUM[+ch].forEach((r, j) => [...r].forEach((q, i) => { P0(u + i * 2, 24 + j * 2, q === '1' ? lit : off, q === '1' ? 2 : 1, q === '1' ? 2 : 1); if (q === '1') P0(u + i * 2, 24 + j * 2, '#fff4c8'); })); u += 12; }
    boards.set(id, c); return c; }

  // ---------- 島 ----------
  function make(o) {
    const { X, S, out, b, calm } = o, W = out.W, H = out.H, F = out.F, Wd = X.world(), hub = X.tierOf(S) >= 4 && X.island(S).plots.includes(Wd.islet);
    const f = (u, v) => { u = Math.round(u); v = Math.round(v); return u < 0 || v < 0 || u >= W || v >= H ? 0 : F[v * W + u]; };
    const hy = Math.round(b.y - 56), tx = Math.round(b.x + b.w * .36), sx = Math.round(b.x + b.w - 96), raft = !hub && f(462, 384) < .5, bp = hub ? [462, 343] : [462, 392], fy = hy - 74, fh = 112;
    // 小路上的金色燈泡：從家往外排；碼頭前面拉一條，最後才亮
    const bulbs = [], posts = [], boxes = X.FAC_KEYS.filter(k => X.level(S, k)).flatMap(k => X.boxesOf(k, X.level(S, k))), roads = (out.paths || []).length ? out.paths : (() => { const d = XiaodaoDraw.doorOf('house', X.level(S, 'house')), q = (out.bridges || [])[0], n = 48; return q ? [{ dots: Array.from({ length: n + 1 }, (_, i) => [d[0] + (q.x1 + 6 - d[0]) * i / n, d[1] + (q.y1 - d[1]) * i / n]) }] : []; })(), all = roads.flatMap(p => p.dots);   // 只有家的島還沒有路：家門口到橋頭
    roads.forEach(p => { const D = p.dots; for (let i = 10, n = 0; i < D.length - 4; i += 11) { const [a, c] = D[i], [a2, c2] = D[Math.min(D.length - 1, i + 2)], l = Math.hypot(a2 - a, c2 - c) || 1, sd = n % 2 ? 1 : -1, u = Math.round(a - (c2 - c) / l * 7 * sd), v = Math.round(c + (a2 - a) / l * 7 * sd);
      if (f(u, v) < .56 || boxes.some(q => u > q.x - 2 && u < q.x + q.w + 2 && v > q.y - 1 && v < q.y + q.h + 1) || all.some(d => Math.hypot(d[0] - u, d[1] - v) < 5) || out.lamps.some(q => Math.hypot(q[0] - u, q[1] - v) < 7) || bulbs.some(q => Math.hypot(q[0] - u, q[1] - v) < 9) || hub && Math.hypot(462 - u, 319 - v) < 24) continue; bulbs.push([u, v - 4, i]); posts.push([u, v]); n++; } });
    bulbs.sort((p, q) => p[2] - q[2]); const rope = [];
    { const r = out.sites.dock; if (r) { const y = r.shore - 4, xs = [], n = Math.max(1, Math.round(r.w / 62)); for (let i = 0; i <= n; i++) xs.push(Math.round(r.x + 3 + (r.w - 6) * i / n)); xs.forEach(u => posts.push([u, y, 1])); for (let i = 0; i < n; i++) { const a = xs[i], c = xs[i + 1]; for (let u = a; u <= c; u++) { const t = (u - a) / (c - a), v = Math.round(y - 15 + Math.sin(t * Math.PI) * 5); rope.push([u, v]); if ((u - a) % 7 === 4 && u < c - 2) bulbs.push([u, v + 1, 1e6 + u]); } } } }
    const deco = night => { const k = night ? 'dn' : 'dd'; if (api[k]) return api[k]; const c = mk(W, H), P0 = pen(c.getContext('2d')), P = (a, q, col, w, h) => P0(a, q, night && col[0] === '#' ? dim(col) : col, w, h); posts.forEach(([u, v, tall]) => { P(u + 1, v, 'rgba(30,40,30,.24)', 2); if (tall) { P(u, v - 16, '#8a5a36', 1, 17); P(u + 1, v - 16, '#6a4226', 1, 17); } else P(u, v - 3, '#7a6a58', 1, 4); }); rope.forEach(([u, v]) => P(u, v, '#5e5048')); bulbs.forEach(([u, v]) => { P(u, v, '#d8cdb8', 2, 2); P(u + 1, v + 1, '#a89c88'); }); return api[k] = c; };
    let litC = null, litN = 0, sky = null, skyId = '', hill = {}, warmed = false;
    const litTo = n => { if (!litC) litC = mk(W, H); if (n < litN) { litC.getContext('2d').clearRect(0, 0, W, H); litN = 0; } const x = litC.getContext('2d'); for (; litN < n; litN++) { const [u, v] = bulbs[litN], g = x.createRadialGradient(u + 1, v + 1, 0, u + 1, v + 1, 7); g.addColorStop(0, 'rgba(255,214,120,.5)'); g.addColorStop(1, 'rgba(255,214,120,0)'); x.fillStyle = g; x.fillRect(u - 6, v - 6, 14, 14); x.fillStyle = '#ffe08a'; x.fillRect(u, v, 2, 2); x.fillStyle = '#fffbe4'; x.fillRect(u, v, 1, 1); } return litC; };
    const litAt = s => s < LAMPS || s > SUN[0] + 900 ? 0 : Math.min(bulbs.length, Math.ceil(bulbs.length * (s - LAMPS) / 590));
    // 對岸：一座矮矮的小島，27 樓站在上面
    const shore = night => { const k = night ? 'n' : 'd'; if (hill[k]) return hill[k]; const c = mk(180, 170), P = pen(c.getContext('2d')), q = night ? ['#22365a', '#1a2b4c', '#14223e'] : ['#8fae72', '#7a9c60', '#64864e']; for (let a = 0; a < 180; a++) { const e = Math.sin((a + .5) / 180 * Math.PI), h = Math.round(Math.sqrt(e) * (8 + hs(a >> 3, 4) * 5 + Math.sin(a / 9) * 2)); for (let j = 0; j < h; j++) P(a, 166 - j, j > h - 3 ? q[0] : hs(a, j) > .8 ? q[2] : q[1]); } tower(P, 90, 161, night); return hill[k] = c; };
    const api = {
      hy, bulbs: bulbs.length, hub, raft, bp, tx,
      // v：看得到的範圍 { x, y, w, h }；night：現在畫的是不是夜景；u：日出 0～1（不是那段時間 null）
      back(x, v, night, T, now) { const s = T.s, u = sunAt(s), rising = u >= 0 && u < 1, top = v.y - 2; if (!warmed && s > LAMPS && s < 0) warmed = !warm();
        if (top < hy) { const m = x.getTransform(), d = Math.max(1, Math.round(m.a)), N = Math.round(SH * m.a / d), id = (rising ? 'r' + Math.floor(u * 60) : night ? 'n' : 'd') + N; if (id !== skyId) { skyId = id; const C = rising ? dawn(u) : night ? NIGHT : DAY; sky = { t: skyTile(C, N), top: C[0], low: C[4], pat: null }; }
          if (!sky.pat) sky.pat = x.createPattern(sky.t, 'repeat'); const t0 = Math.round(hy * m.d + m.f) - N * d, cw = x.canvas.width; x.save(); x.setTransform(d, 0, 0, d, 0, t0); x.fillStyle = sky.pat; x.fillRect(0, 0, Math.ceil(cw / d), N); x.setTransform(1, 0, 0, 1, 0, 0); if (t0 > 0) { x.fillStyle = sky.top; x.fillRect(0, 0, cw, t0); } x.restore();
          const st = night && !rising ? 1 : rising ? clamp(1 - u * 3) : 0; if (st > .02) { x.globalAlpha = st; for (let k = 0; k < 74; k++) { const a = v.x + hs(k, 5) * v.w, c = hy - 24 - Math.pow(hs(5, k), .8) * 240; if (c < top) continue; const tw = !calm && k % 6 === 0 && Math.floor(now / 900 + k) % 3 === 0; x.fillStyle = tw ? '#7f8ab8' : k % 3 ? '#a9b2d8' : '#fff3cf'; x.fillRect(Math.round(a), Math.round(c), k % 9 ? 1 : 2, k % 9 ? 1 : 2); } x.globalAlpha = 1; }
          if (!night && !rising) for (const [a, c, w] of [[.12, 96, 60], [.5, 150, 74], [.86, 74, 50]]) { const l = Math.round(v.x + v.w * a - w / 2), y = hy - c; x.fillStyle = '#f7f8f1'; x.fillRect(l + 6, y - 5, w - 22, 3); x.fillRect(l, y - 2, w, 4); x.fillStyle = '#dbe9e8'; x.fillRect(l + 5, y + 2, w - 8, 2); }
          // 太陽：六點四十從海面冒出來
          if (u > .36) { const r = 24, k = clamp((u - .4) / .6), cy = hy + r - 4 - k * 92 - (u > 1 ? Math.min(1, u - 1) * 40 : 0), g = x.createRadialGradient(sx, Math.min(hy, cy), 4, sx, Math.min(hy, cy), 120); if (!night || rising) { g.addColorStop(0, 'rgba(255,236,170,.55)'); g.addColorStop(.4, 'rgba(255,196,120,.2)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.globalAlpha = clamp((u - .36) * 6); x.fillRect(sx - 120, hy - 130 - k * 60, 240, 130 + k * 60); x.globalAlpha = 1; const c1 = mix('#ff8a4a', '#ffe28a', k), c2 = mix('#ffb06a', '#fff6cc', k); for (let j = -r; j <= r; j++) { const yy = Math.round(cy + j); if (yy >= hy) break; const w = Math.round(Math.sqrt(r * r - j * j)); x.fillStyle = c1; x.fillRect(sx - w, yy, w * 2 + 1, 1); const w2 = Math.round(Math.sqrt(Math.max(0, (r - 5) * (r - 5) - j * j))); if (w2) { x.fillStyle = c2; x.fillRect(sx - w2, yy, w2 * 2 + 1, 1); } } } }
          // 煙火在樓的後面
          const on = s >= (calm ? 0 : -RISE) && s <= END ? calm ? [STILL] : burstsAt(s) : [], pos = q => [b.x + 34 + q[2] * (b.w - 68), fy - q[3] * fh]; if (night) on.forEach(q => { const [a, c] = pos(q); burstDraw(x, q, a, c, hy); });
          const nt = night; if (rising) { x.drawImage(shore(true), tx - 90, hy - 166); x.globalAlpha = clamp((u - .2) / .5); x.drawImage(shore(false), tx - 90, hy - 166); x.globalAlpha = 1; } else x.drawImage(shore(nt), tx - 90, hy - 166); if (nt) { if (s < SUN[0]) towerLit((a, c, q, w = 1, h = 1) => { x.fillStyle = q; x.fillRect(a, c, w, h); }, tx, hy - 5, floorsAt(s)); }
          // 海平線：一條亮邊、往下淡掉
          const g = x.createLinearGradient(0, hy, 0, hy + 60); g.addColorStop(0, sky.low + 'b0'); g.addColorStop(1, sky.low + '00'); x.fillStyle = g; x.fillRect(v.x - 2, hy, v.w + 4, 60); x.fillStyle = rising ? '#ffe0a8' : night ? '#5a6ca4' : '#f4fbf6'; x.globalAlpha = .7; x.fillRect(v.x - 2, hy, v.w + 4, 1); x.globalAlpha = 1;
          // 海上的倒影：樓、煙火、太陽，一段一段短橫線
          const wave = (cx, n, wd, col, al, seed) => { x.fillStyle = col; for (let j = 0; j < n; j++) { const y = hy + 4 + j * 4, p = calm ? 0 : Math.floor(now / 380 + j * .7) % 3 - 1, w = wd * (.35 + hs(j, seed) * .65) * (1 + j * .02), a = Math.round(cx + (hs(seed, j) - .5) * wd * .5 + p - w / 2); if (f(cx, y) > .4) break; x.globalAlpha = al * (1 - j / n); x.fillRect(a, y, Math.round(w), 1); } x.globalAlpha = 1; };
          if (night && s < SUN[0]) wave(tx, 4 + Math.round(floorsAt(s) * .5), 24, '#ffd58a', .55, 3); if (night) on.forEach(q => { if (q[4] > RISE) wave(pos(q)[0], 14, 60, KIND[q[1]][2], .5 * clamp(1.5 - (q[4] - RISE) / 1.2), q[0] % 40 + 7); }); if (u > .4 && (rising || !night)) wave(sx, 62, 52, u < .7 ? '#ffc27a' : '#fff0b8', .75 * clamp((u - .4) * 5), 11); }
      },
      // 日出：一層從右邊來的顏色蓋在整座島上
      wash(x, v, T) { const u = sunAt(T.s); if (!(u >= 0 && u < 1)) return; const g = x.createLinearGradient(b.x, 0, b.x + b.w, 0), a = Math.sin(Math.PI * clamp(u * 1.05)); g.addColorStop(0, `rgba(96,44,110,${(.2 * a).toFixed(3)})`); g.addColorStop(.45, `rgba(190,80,70,${(.2 * a).toFixed(3)})`); g.addColorStop(1, `rgba(255,130,46,${(.3 * a).toFixed(3)})`); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(v.x - 2, Math.max(hy, v.y - 2), v.w + 4, v.h + 4); x.globalCompositeOperation = 'source-over'; },
      front(x, night, T, now) { const s = T.s; x.drawImage(deco(night), 0, 0); const n = litAt(s); if (n) x.drawImage(litTo(n), 0, 0);
        const ph = calm ? 0 : Math.floor(now / (s > -60 && s < SHOW ? 400 : 1100)) % 2, c = board(faceText(T.y, s), ph, night, raft, s < 0 ? '倒數' : '新年'), l = bp[0] - (BW >> 1), t = bp[1] - BH; x.drawImage(c, l, t); if (night) { const g = x.createRadialGradient(bp[0], t + 31, 6, bp[0], t + 31, 48); g.addColorStop(0, 'rgba(255,214,120,.26)'); g.addColorStop(1, 'rgba(255,214,120,0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(bp[0] - 48, t - 17, 96, 96); x.globalCompositeOperation = 'source-over'; } },
      hit(wx, wy, sc) { const g = 22 / sc; if (Math.abs(wx - bp[0]) < Math.max(36, g) && Math.abs(wy - bp[1] + 34) < Math.max(34, g)) return 'board'; if (Math.abs(wx - tx) < Math.max(18, g) && wy < hy + 4 && wy > hy - 146) return 'tower'; return ''; },
      tap: (k, T) => k === 'board' ? SAY.board(T.y, T.s) : SAY.tower(floorsAt(T.s), T.s),
      extra: 206,   // 看全島的時候，上面多留這麼高給天空
    };
    return api;
  }
  const dark = s => s >= DARK[0] && s < DARK[1], hold = s => s >= -900 && s < 1860;   // dark：一定是夜景；hold：開著頁面跨過零點先不重畫整座島（會頓一秒），零點半過後再換成元旦的天氣
  root.XiaodaoNye = { at, make, dark, hold, sunAt, SUN, SAY, STREET, floorsAt, tower, towerLit, burstsAt, burstDraw, STILL, warm, RISE, LIFE, END, KIND, frame, board };
})(window);
