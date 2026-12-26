// 我的小島・明信片（拜訪小島第三階段，2026-12-05；第一輪美術審稿後重畫）：6 款正面，像素風、跟小島同一個世界；2026-12-26 加節慶款 10 張（MORE）。
// 六張都是同一個原始畫布 160 × 100、同一個整數倍放大（Z = 3），每張至少前中遠三層＋一個亮點；右下角小字編號 No.01～No.06。
// 用法：XiaodaoCard.LIST（原本六款 [{ k, name, no }]）、XiaodaoCard.MORE（節慶款，多一個 say）、XiaodaoCard.draw(canvas, k)、XiaodaoCard.url(k)（圖片網址，記住）、XiaodaoCard.name(k)
// 後端 Code.gs 的 CARD_DESIGNS 要跟 LIST 的 k 一樣（k 不改，只改名字）。只用網站自己的角色：茱莉鴨借 XiaodaoDoor.guest 畫（沒載就畫簡單版）。
(function (root) {
  const W = 160, H = 100, Z = 3;
  const LIST = [
    { k: 'night27', name: '二十七樓的夜' },
    { k: 'sunrise', name: '海上的日出' },
    { k: 'boat', name: '碼頭的小船' },
    { k: 'temple', name: '山上的廟' },
    { k: 'julie', name: '茱莉鴨的午覺' },
    { k: 'fireworks', name: '島上的煙火' },
  ].map((c, i) => Object.assign(c, { no: 'No.' + String(i + 1).padStart(2, '0') }));
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  // ===== 節慶款 10 張（2026-12-26，還沒開放：網頁 CARDS2_ON、後端 CARDS2_OPEN）：No.07～No.16，一樣 160 × 100、同一個放大倍數、前中遠三層 =====
  // 什麼時候可以寄在規則檔 xiaodao-rules.js 的 CARD_DAYS（網頁、後端同一份）；收到的照樣看得到。say 是「借這句」的那句話
  // 角色借 Avatar.art（縮小成一顆一顆的）和 XiaodaoDoor.guest；兩支沒載到就少畫角色，不會壞
  const MORE = [
    { k: 'cny', name: '門口都是鞋子', say: '過年好。人都到了，回家的時候鞋子慢慢找。' },
    { k: 'yuanxiao', name: '湯圓多一顆', say: '元宵快樂。會笑的那顆先不要咬。' },
    { k: 'solo', name: '旁邊放包包', say: '情人節快樂。爆米花是雙人份，一個人吃剛好。' },
    { k: 'sakura', name: '船長撈花瓣', say: '花開了。船長說今天撈到三十斤，都不能吃。' },
    { k: 'dragon', name: '有一個划反了', say: '端午快樂。我們很努力，船一直在原地。' },
    { k: 'rain', name: '衣服還在外面', say: '下大雨了。剛洗好的衣服，又洗了一次。' },
    { k: 'moon', name: '月亮被煙擋住', say: '中秋快樂。月亮在煙後面，肉快好了。' },
    { k: 'xmas', name: '煙囪蓋太小了', say: '聖誕快樂。我卡在煙囪裡，禮物先放屋頂。' },
    { k: 'nye', name: '零點在十四樓', say: '新年快樂。倒數的時候，電梯剛好停在十四樓。' },
    { k: 'birthday', name: '蛋糕後面有人', say: '生日快樂。上面那顆蘋果不是裝飾，先不要切。' },
  ].map((c, i) => Object.assign(c, { more: 1, no: 'No.' + String(LIST.length + i + 1).padStart(2, '0') })), ALL = LIST.concat(MORE), DARK = { night27: 1, fireworks: 1, solo: 1, moon: 1, nye: 1, yuanxiao: 1 };
  const GL = { 人: '............|............|.....##.....|.....##.....|.....##.....|.....##.....|....###.....|....#..#....|...##..##...|..##....##..|.##......##.|............', 都: '............|...#........|..#########.|..####.#..#.|...###.#.#..|.#####.#.#..|..####.#.#..|.##..#.#..#.|..####.#..#.|..#..#.####.|..####.#....|..#....#....', 到: '............|............|.######...#.|..##.#.##.#.|..#..#.##.#.|..#######.#.|....#..##.#.|.########.#.|....#..##.#.|...####...#.|.####...###.|............', 了: '............|............|..########..|........##..|.......##...|.....##.....|.....##.....|.....##.....|.....##.....|.....##.....|....###.....|....##......',
    快: '............|..#....#....|..#....#....|..##.#####..|.####..#.#..|.##....#.#..|..#.#######.|..#...###...|..#...#.##..|..#..##..#..|..#.##...##.|............', 上: '............|.....#......|.....#......|.....#......|.....#......|.....#####..|.....#......|.....#......|.....#......|.....#......|.##########.|............', 來: '............|............|.....##.....|.##########.|...#.##.#...|...#.##.#...|..########..|.##.####....|....####....|..##.##.##..|.##..##..##.|............', 吧: '............|............|.###.######.|.###.#.##.#.|.#.#.#.##.#.|.#.#.#.##.#.|.#.#.######.|.###.##..##.|.###.#......|.#...#....#.|.....######.|............', 坐: '............|............|...#.##.#...|..##.##.#...|..##.#####..|.##.####.##.|.#...##...#.|..########..|.....##.....|.....##.....|.##########.|............' };
  const sprC = new Map();
  // 角色縮成 s 顆大的一張小圖（透明度只有有、沒有兩種，才跟其他像素一樣硬邊）
  // hard：一顆只取正中間的顏色、相近的併成同一色、外面描一圈深的，跟龍舟那張手點的一樣利（大隻的漸層角色用）
  function sprite(key, s, hard) { const id = key + s + (hard ? 'h' : ''); if (sprC.has(id)) return sprC.get(id); const A = root.Avatar; if (!A || !A.art) return null; const c = document.createElement('canvas'), n = s + 6; c.width = c.height = n; const g = c.getContext('2d'); g.translate(n / 2, n / 2); if (hard) { const q = 5, b = document.createElement('canvas'); b.width = b.height = n * q; const u = b.getContext('2d', { willReadFrequently: true }); u.translate(n * q / 2, n * q / 2); u.scale(s * q / 96, s * q / 96); try { A.art(u, key); } catch (e) { return null; } const S = u.getImageData(0, 0, n * q, n * q).data, o = g.createImageData(n, n), O = o.data, pal = []; const on = (a, b) => a >= 0 && b >= 0 && a < n && b < n && S[((b * q + 2) * n * q + a * q + 2) * 4 + 3] > 120;
      for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { if (!on(a, b)) continue; const i = ((b * q + 2) * n * q + a * q + 2) * 4, c = [S[i], S[i + 1], S[i + 2]]; let p = null, near = 34; pal.forEach(v => { const f = Math.abs(v[0] - c[0]) + Math.abs(v[1] - c[1]) + Math.abs(v[2] - c[2]) + Math.abs(v[0] - v[2] - c[0] + c[2]) * 1.5; if (f < near) { near = f; p = v; } }); if (!p) pal.push(p = c); const e = !on(a - 1, b) || !on(a + 1, b) || !on(a, b - 1) || !on(a, b + 1), k = (b * n + a) * 4; p.forEach((v, m) => { O[k + m] = e ? v * .5 : v; }); O[k + 3] = 255; } g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(o, 0, 0); sprC.set(id, c); return c; }
    g.scale(s / 96, s / 96); try { A.art(g, key); } catch (e) { return null; }
    const d = g.getImageData(0, 0, n, n), D = d.data; for (let i = 0; i < D.length; i += 4) { if (D[i + 3] > 120) { const f = 255; D[i + 3] = f; } else D[i + 3] = 0; } g.putImageData(d, 0, 0); sprC.set(id, c); return c; }
  const PAINT = {
    // 過年：二十七樓的門口。門開一條縫，開晴探頭；地上的鞋子看得出是誰的，店貓佔了一個鞋盒
    cny(t) { const { P, bands, glyph, spr, ell, ln, hash } = t;
      bands(['#ead9bd', '#e6d3b4', '#e2cdab'], 0, 66); for (let i = 0; i < W; i += 20) P('#dcc6a2', i, 0, 1, 62); P('#a9805a', 0, 61, W, 4); P('#c49a70', 0, 61, W, 1);
      bands(['#b9a28c', '#ae9680', '#a48c76'], 65, H); for (let y = 65, k = 0; y < H; y += 7 + k, k++) P('#978069', 0, y, W, 1); for (let i = -6; i <= 6; i++) ln(80 + i * 14, 65, 80 + i * 30, 99, '#978069');
      P('#6e4a34', 54, 14, 52, 51); P('#8a5f44', 56, 16, 48, 49); P('#ffe3a4', 57, 17, 46, 48); P('#f6cf86', 57, 44, 46, 21);   // 門框、屋裡的光
      spr('ito', 34, 70, 43); P('#a34a38', 78, 16, 26, 49); P('#bb5c48', 78, 16, 26, 1); P('#7f3428', 78, 16, 2, 49); P('#8d3d2e', 83, 21, 17, 17); P('#b2533f', 84, 22, 15, 15); P('#8d3d2e', 83, 43, 17, 18); P('#b2533f', 84, 44, 15, 16); P('#e0b85a', 81, 41, 2, 3);
      for (let i = 0; i < 9; i++) P('rgba(255,227,164,.3)', 57 - i, 65 + i, 21 + i, 1);
      const strip = (x, s) => { P('#8f2a20', x, 9, 15, 54); P('#c4402f', x, 8, 14, 54); P('#d95f4b', x, 8, 14, 1); [...s].forEach((c, i) => glyph(c, x + 1, 9 + i * 13, '#33211c')); };
      strip(35, '人都到了'); strip(110, '快上來吧'); P('#8f2a20', 65, 1, 31, 13); P('#c4402f', 64, 0, 31, 13); glyph('來', 66, 0, '#33211c'); glyph('坐', 80, 0, '#33211c');   // 都從左邊讀：人都到了、快上來吧，橫批來坐

      // 金桔
      P('#7d5340', 137, 55, 13, 12); P('#97684f', 137, 55, 13, 2); P('#6e4a34', 142, 42, 2, 13); ell(143, 35, 12, 13, '#3f6e3c'); ell(140, 31, 8, 8, '#57894c'); [[134, 34], [139, 26], [146, 30], [151, 38], [142, 40], [136, 43], [148, 45], [143, 20]].forEach(([a, b]) => { P('#d97f22', a, b, 3, 3); P('#f6b14a', a, b, 2, 2); }); P('#c4402f', 139, 57, 9, 5);
      // 鞋子一雙一雙：橘拖鞋、紫高跟、大王的紅靴、藍布鞋、黃拖鞋
      const S = { low: ['......####....', '....##oooo#...', '..###oooooo#..', '.#cccooooooc#.', '#ccccccooccc#.', '#hccccccccccc#', '#sssssssssss#.'], heel: ['.........###..', '........#oo#..', '......##ooo#..', '...###ccccc#..', '.##ccccccc##..', '#hccccc###s#..', '#######..##...'], slip: ['....####......', '..##cccc##....', '.#cchccccc###.', '#cccccccc#ooo#', '#ccccccc#oooo#', '#sssssssssss#.', '.###########..'], boot: ['.....#######..', '.....#fffff#..', '.....#ccccc#..', '.....#cccyc#..', '.....#ccccc#..', '...###ccccc#..', '.##ccccccccc#.', '#hcccccccccc#.', '#sssssssssss#.'] };
      const shoe = (k, x, y, c, d, h) => { P('rgba(50,34,24,.25)', x + 1, y + 1, 14, 2); S[k].forEach((q, n) => [...q].forEach((ch, m) => { const col = { '#': t.sh(d, -.35), c, o: '#4a352b', h, s: d, f: '#f6efe2', y: '#f0c24a' }[ch]; if (col) P(col, x + m, y - S[k].length + 1 + n); })); }, two = (k, x, y, c, d, h) => { shoe(k, x + 6, y - 4, c, d, h); shoe(k, x, y, c, d, h); };
      two('slip', 5, 79, '#f0a04b', '#c97a2e', '#ffd09a'); two('heel', 33, 80, '#8f76c0', '#66508f', '#c9b8ea'); two('boot', 62, 80, '#c4402f', '#8f2a20', '#ec8a78'); two('low', 14, 95, '#5b86c4', '#365a92', '#a9c4e8'); two('slip', 48, 96, '#f0c23a', '#b98a20', '#fff0b0');
      P('rgba(50,34,24,.28)', 82, 96, 46, 3); spr('cat', 34, 103, 78, 86); P('#b98a5c', 82, 85, 43, 12); P('#d2a676', 82, 85, 43, 2); P('#9a6f46', 82, 96, 43, 1); P('#f4ead6', 96, 89, 15, 5); P('#8a6a50', 98, 91, 11, 1); },
    // 元宵：從上面看一碗湯圓，七顆是湯圓、一顆是雞塊
    yuanxiao(t) { const { P, bands, ell, spr, hash, ln } = t;
      bands(['#7a4e36', '#71472f', '#69412b'], 0, H); for (let y = 4; y < H; y += 12) { P('#5d3824', 0, y, W, 1); for (let i = 0; i < 6; i++) P('#80553b', Math.floor(hash(i, y) * W), y + 2 + Math.floor(hash(y, i) * 8), 9 + Math.floor(hash(i, 3) * 14), 1); }
      ell(78, 60, 66, 40, 'rgba(30,16,10,.35)'); ell(72, 54, 65, 43, '#cfd8dc'); ell(72, 53, 65, 43, '#f4f6f4'); for (let a = 0; a < 60; a++) { const q = a / 60 * Math.PI * 2; ell(72 + Math.cos(q) * 60, 53 + Math.sin(q) * 39, 1.4, 1.2, a % 3 ? '#7fa5cc' : '#4f7db0'); }
      ell(72, 53, 55, 35, '#dfe6e6'); ell(72, 55, 53, 33, '#d99a54'); ell(72, 56, 51, 31, '#e8b46c'); ell(60, 46, 26, 11, '#f0c484');
      const ball = (x, y, r, c, d, l) => { ell(x + 1, y + 2, r + .6, r * .92, '#bd7f42'); ell(x, y, r, r * .94, d); ell(x - .7, y - .8, r - 1, r * .82, c); ell(x - r * .35, y - r * .4, r * .32, r * .22, l); };
      const wt = ['#fbf6ec', '#ddd2c0', '#ffffff'], pk = ['#f3b3ac', '#d98f8a', '#fbd6d0'];
      [[42, 44, 10, wt], [64, 36, 9.5, pk], [88, 38, 10, wt], [50, 66, 10.5, pk], [104, 54, 10, pk], [73, 77, 9.5, wt], [95, 72, 10, wt]].forEach(([x, y, r, c]) => ball(x, y, r, ...c));
      ell(73, 59, 13, 11, '#bd7f42'); spr('nugget', 30, 72, 58);
      // 湯匙、猜燈謎的紙條、燈籠的光
      ell(116, 63, 9, 7, '#b9c4ca'); ell(115, 62, 8.5, 6.5, '#e9eef0'); ell(115, 62, 6, 4.4, '#dca866');
      for (let i = 0; i < 40; i++) P('#e9eef0', 118 + i * .8, 60 - i * .9, 6, 5); for (let i = 0; i < 40; i++) P('#b9c4ca', 122 + i * .8, 63 - i * .9, 3, 2);
      P('rgba(30,16,10,.3)', 131, 71, 24, 21); P('#f6ecd2', 129, 69, 24, 21); P('#c4402f', 129, 69, 24, 3); P('#8a6a50', 133, 76, 15, 1); P('#8a6a50', 133, 80, 12, 1); P('#8a6a50', 133, 84, 8, 1);
      [[50, 16], [96, 12]].forEach(([x, y], n) => { for (let i = 0; i < 15; i++) P('rgba(255,250,240,.32)', x + Math.sin(i / 2.4 + n) * 4, y + 20 - i * 2, 3, 2); }); },
    // 情人節：從最後一排看過去的電影院。小吳鴨坐中間，左邊爆米花、右邊包包
    solo(t) { const { P, bands, ell, spr, hash, hill } = t;
      bands(['#241d2e', '#2a2234', '#31283a'], 0, H); P('#12101a', 24, 4, 112, 44); bands(['#7fa9c4', '#a7c4cc', '#d8d6c0', '#ecd0a0'], 6, 35, 26, 108); ell(104, 29, 8, 8, '#fff0c4');
      for (let x = 26; x < 134; x++) { const y = 31 - Math.round(4 * Math.sin((x - 20) / 17)); if (x < 86) P('#5d7a86', x, y, 1, 46 - y); } bands(['#6f98a8', '#5d8798', '#4f7687'], 34, 46, 26, 108); for (let i = 0; i < 7; i++) P('#f2dfb0', 98 + (i % 3) * 2, 34 + i * 2 - (i > 5 ? 2 : 0), 10 - i, 1);
      P('#8a5f44', 54, 36, 16, 3); P('#6a4632', 56, 39, 12, 1); P('#f4f0e6', 61, 26, 1, 10); for (let r = 0; r < 8; r++) P('#f4f0e6', 63, 27 + r, 1 + r * .8, 1);
      for (let i = 0; i < 26; i++) { P('rgba(255,240,205,.05)', 24 - i, 48 + i, 112 + i * 2, 2); }
      const seat = (x, y, w, h, c, l, d) => { P(d, x + 1, y + 1, w, h); P(c, x, y + 1, w, h); P(c, x + 2, y, w - 4, 1); P(l, x + 2, y + 1, w - 4, 1); P(l, x, y + 2, 1, h - 4); };
      [[52, 13, 9, 11, 4], [58, 17, 11, 9, 0]].forEach(([y, w, h, n, o]) => { for (let i = 0; i < n; i++) seat(o + i * (w + 2) - 2, y, w, h, '#5a2a34', '#74404a', '#3c1c26'); });
      seat(-6, 70, 40, 34, '#8c3440', '#b0545c', '#5a2029');
      // 爆米花（左邊的位子）
      const pop = (x, y) => { [[-9, 0], [-4, -4], [2, -5], [7, -2], [11, 0], [-6, 2], [0, 0], [5, 2], [-1, -8], [4, -8]].forEach(([a, b], i) => { ell(x + a, y + b, 3.6, 3, i % 3 ? '#fbeec4' : '#f3d88a'); P('#fffaf0', x + a - 2, y + b - 2, 2, 1); }); for (let r = 0; r < 26; r++) { const w = 24 - r * .28; for (let i = 0; i < 6; i++) P(i % 2 ? '#f6efe2' : '#c9473c', x - w / 2 + i * w / 6 + 1, y + 3 + r, w / 6 + 1, 1); } };
      pop(49, 58); spr('xiaowu', 52, 84, 57); 
      // 包包和圍巾（右邊的位子）
      P('#54707c', 112, 52, 26, 26); P('#6b8a96', 112, 52, 26, 2); P('#3f5560', 112, 62, 26, 2); P('#e2b23a', 123, 61, 4, 4); P('#3f5560', 118, 43, 2, 10); P('#3f5560', 130, 43, 2, 10); P('#3f5560', 119, 42, 12, 2); P('#d9a84a', 131, 52, 7, 22); for (let i = 0; i < 4; i++) P('#b98630', 131, 55 + i * 5, 7, 1);
      seat(30, 78, 34, 26, '#a03c48', '#c96a70', '#661f2a'); seat(66, 78, 34, 26, '#a03c48', '#c96a70', '#661f2a'); seat(102, 78, 38, 26, '#a03c48', '#c96a70', '#661f2a'); seat(142, 74, 40, 34, '#8c3440', '#b0545c', '#5a2029'); },
    // 春天：從上面斜看一條被花瓣塞住的河，青江菜船長撐著小船
    sakura(t) { const { P, bands, ell, spr, hash, ln } = t;
      const mid = y => 96 - y * .52 + Math.sin(y / 15) * 7, hw = y => 25 + y * .16;
      for (let y = 0; y < H; y++) { const m = mid(y), w = hw(y); P('#a3c47e', 0, y, W, 1); P('#7fa862', m - w - 3, y, 3, 1); P('#7fa862', m + w, y, 4, 1); P('#cbb78e', m - w - 1, y, 2, 1); P('#cbb78e', m + w - 1, y, 2, 1); P(y % 9 < 1 ? '#8cc7cf' : '#79b9c6', m - w + 1, y, w * 2 - 2, 1); }
      for (let i = 0; i < 70; i++) { const x = Math.floor(hash(i, 21) * W), y = Math.floor(hash(21, i) * H); if (Math.abs(x - mid(y)) > hw(y) + 5) { P('#8bb069', x, y, 1, 2); P('#b6d392', x + 1, y); } }
      // 花筏：越靠近船越密
      for (let i = 0; i < 1500; i++) { const y = hash(i, 31) * H, w = hw(y) - 3, x = mid(y) + (hash(31, i) * 2 - 1) * w, n = Math.sin(x / 7 + y / 11) + Math.sin(y / 6 - x / 13); if (n < -.55) continue; P(['#f6cdd4', '#fbe2e5', '#eeb0bd', '#fff2f2'][Math.floor(hash(i, 7) * 4)], x, y, hash(i, 9) > .5 ? 2 : 1, 1); }
      // 船走過的水路
      for (let i = 0; i < 34; i++) { const y = 64 + i; P('#79b9c6', mid(y) - 6 + (i % 3), y, 9 - i * .1, 1); if (i % 5 === 0) P('#c9e9ec', mid(y) - 7, y, 3, 1); }
      const bx = 62, by = 60; ell(bx + 1, by + 6, 25, 9, 'rgba(40,80,90,.3)'); ell(bx, by + 3, 24, 9, '#6e4a34'); ell(bx, by + 1, 24, 8, '#a8784f'); ell(bx, by + 1, 20, 6, '#7d5439'); P('#c4956a', bx - 22, by - 2, 4, 2); P('#8a5f44', bx + 9, by - 1, 3, 6);
      ln(bx - 32, by - 24, bx - 23, by + 24, '#5b4030', 2); ln(bx - 32, by - 24, bx - 23, by + 24, '#a8825c'); for (let i = 0; i < 2; i++) P('#e6f7f7', bx - 28 - i * 2, by + 21 + i * 2, 9 + i * 2, 1);   // 竹竿插在船旁邊，不在頭後面

      spr('captain', 44, bx - 3, by - 18); ell(bx, by + 6, 23, 5, '#8a5f44'); P('#b98a60', bx - 21, by + 3, 43, 1); for (let i = 0; i < 26; i++) P(['#f6cdd4', '#fbe2e5', '#eeb0bd'][i % 3], bx - 19 + hash(i, 3) * 38, by + 2 + hash(3, i) * 4, 2, 1); [[-13, -37], [-4, -40], [6, -36], [-9, -33], [1, -36]].forEach(([a, b]) => P('#fbe2e5', bx + a, by + b, 2, 1));
      // 網子：撈了一堆
      ln(bx + 13, by - 12, bx + 27, by - 5, '#5b4030', 1); ell(bx + 32, by - 1, 7, 4, '#e9e4d6'); ell(bx + 32, by - 2, 6, 3, '#f3b9c5'); [[29, -4], [33, -5], [36, -2]].forEach(([a, b]) => P('#fff2f2', bx + a, by + b, 2, 1));
      // 櫻花樹：左上一大叢、右下角一枝
      const bl = (x, y, r, n) => { ell(x + 1, y + 2, r, r * .8, '#d791a3'); ell(x, y, r, r * .8, '#f0b4c1'); ell(x - r * .25, y - r * .25, r * .6, r * .45, '#fad5dc'); for (let i = 0; i < r * 1.4; i++) { const a = hash(i, n) * 6.28, d = Math.sqrt(hash(n, i)) * r * .85; P(i % 2 ? '#fff0f2' : '#e298aa', x + Math.cos(a) * d, y + Math.sin(a) * d * .8, 2, 1); } };
      ln(0, 34, 30, 14, '#5b4030', 3); ln(14, 26, 20, 4, '#5b4030', 2); [[6, 8, 14], [28, 6, 13], [14, 22, 12], [40, 14, 8], [2, 34, 9]].forEach(([x, y, r], n) => bl(x, y, r, n + 3));
      ln(160, 78, 128, 88, '#5b4030', 3); ln(146, 82, 138, 96, '#5b4030', 2); [[150, 74, 12], [132, 86, 10], [154, 92, 13], [140, 98, 9]].forEach(([x, y, r], n) => bl(x, y, r, n + 11));
      [[58, 22], [120, 30], [46, 50], [104, 14], [122, 62], [30, 72], [18, 58], [112, 84]].forEach(([x, y]) => { P('#eeb0bd', x, y, 2, 1); P('#fbe2e5', x + 1, y - 1); }); },
    // 端午：一條長長的龍舟，浣熊大王打鼓，其中一位臉朝後面、槳也往後
    dragon(t) { const { P, bands, hill, ell, guest, ln, hash, glints, cloud } = t;
      bands(['#bfe3ea', '#cfeaec', '#e0f1ea'], 0, 34); cloud(14, 5, 1); cloud(112, 9, 1); hill(30, 5, .05, 2, '#93bd9a', '#aacfad', 42); hill(35, 4, .09, 4, '#6fa370', '#88ba82', 44);
      for (let i = 0; i < 22; i++) { const x = 6 + i * 7 + hash(i, 2) * 3; P(['#d8574a', '#f0c24a', '#5b86c4', '#f4f1e8', '#8a6fb8'][i % 5], x, 38, 3, 4); P('#f0c9a0', x, 36, 3, 2); } P('#a08a6a', 0, 42, W, 2); P('#c4ad88', 0, 42, W, 1);
      bands(['#7cc4c8', '#5fb0bc', '#4a9fb0', '#3d90a4'], 44, H); glints(47, 99, 46, 'rgba(255,255,255,.4)', 15);
      ell(80, 80, 74, 5, 'rgba(20,70,85,.35)');
      const G = [[121, 'raccoon'], [91, 'julie'], [71, 'appleduck'], [51, 'dog'], [31, 'captain']];
      G.forEach(([x, k]) => guest(k, x, k === 'raccoon' ? 66 : 70));
      // 鼓和鼓棒
      P('#7f3428', 101, 57, 11, 10); P('#c4402f', 102, 57, 9, 10); P('#f0c24a', 101, 59, 11, 1); ell(106.5, 56, 6, 2.4, '#f4ead6'); ln(114, 50, 108, 55, '#7a5030'); ln(131, 54, 136, 43, '#7a5030');
      // 船身（龍鱗）、龍頭、龍尾、旗子
      for (let y = 0; y < 13; y++) { const a = 14 + y * 1.1, b = 142 - y * 1.6; P(y < 2 ? '#f0c24a' : y < 10 ? '#3f8f6a' : '#2f7054', a, 66 + y, b - a, 1); } for (let x = 20; x < 120; x += 7) for (let r = 0; r < 2; r++) { const a = x + r * 3; P('#6fc090', a, 70 + r * 4, 4, 1); P('#2f7054', a, 72 + r * 4, 4, 1); P('#2f7054', a + 4, 70 + r * 4, 1, 2); } P('#c4402f', 27, 78, 98, 1);
      ell(143, 60, 10, 8, '#3f8f6a'); ell(141, 57, 8, 5, '#57ab80'); P('#3f8f6a', 134, 62, 9, 8); P('#3f8f6a', 146, 60, 11, 5); P('#57ab80', 146, 59, 11, 2); P('#c4402f', 147, 64, 9, 2); P('#fff', 148, 63, 1, 2); P('#fff', 152, 63, 1, 2); ell(144, 55, 3, 3, '#ffffff'); P('#2c2c2c', 145, 55, 2, 2); P('#f0c24a', 137, 47, 2, 7); P('#f0c24a', 141, 46, 2, 6); P('#f0c24a', 135, 46, 3, 2); P('#f0c24a', 142, 45, 3, 2); P('#c4402f', 131, 56, 4, 3); P('#c4402f', 129, 61, 4, 3); ln(156, 60, 159, 55, '#f0c24a');
      [[14, 67], [10, 63], [7, 58], [6, 52], [8, 47]].forEach(([x, y], i) => ell(x, y, 5 - i * .6, 5 - i * .4, i % 2 ? '#57ab80' : '#3f8f6a')); P('#f0c24a', 8, 42, 2, 4); P('#f0c24a', 11, 44, 3, 2);
      // 槳：三支往同一邊，船長那支往另一邊，水花特別大
      const oar = (x0, y0, x1, y1) => { ln(x0, y0, x1, y1, '#6e4a34', 2); ln(x0, y0, x1, y1, '#c4956a'); ell(x1, y1 + 2, 2.4, 4, '#c4956a'); P('#6e4a34', x1 - 2, y1 + 5, 5, 1); }, sp = (x, y) => [[0, 0], [-4, -3], [4, -4], [-7, 0], [7, -1], [1, -7]].forEach(([a, b]) => P('#f2fbfb', x + a, y + b, 2, 2));
      [[93, 67], [73, 67], [53, 67]].forEach(([x, y]) => { oar(x, y, x + 12, 84); P('#e6f7f7', x + 4, 89, 15, 1); });
      oar(27, 67, 15, 84); P('#e6f7f7', 4, 89, 22, 1); [[15, 84], [10, 79], [20, 78]].forEach(([x, y]) => sp(x, y));
      for (let i = 0; i < 6; i++) P('#e6f7f7', 128 + i * 4, 80 + (i % 2), 6, 1); },
    // 夏天午後大雨：窗外的曬衣繩忘了收，上衣和褲子濕透了；茱莉鴨抱著空的洗衣籃看
    rain(t) { const { P, bands, ell, spr, ln, hash } = t;
      bands(['#b79f7e', '#af9674', '#a68d6b'], 0, 76); for (let i = 6; i < W; i += 14) P('#9d8463', i, 0, 1, 76); P('#8a7154', 0, 75, W, 3); P('#c9b28f', 0, 75, W, 1); bands(['#a47f58', '#98744f', '#8b6946'], 78, H); for (let y = 84; y < H; y += 7) P('#7d5d3d', 0, y, W, 1);
      const wx = 10, wy = 6, ww = 100, wh = 60, X2 = wx + ww, Y2 = wy + wh, clip = (c, x, y, w = 1, h = 1) => { const a = Math.max(wx, Math.round(x)), b = Math.max(wy, Math.round(y)), e = Math.min(X2, Math.round(x) + w), f = Math.min(Y2, Math.round(y) + h); if (e > a && f > b) P(c, a, b, e - a, f - b); };
      P('#7b644b', wx - 5, wy - 5, ww + 10, wh + 12); P('#efe4cd', wx - 4, wy - 4, ww + 8, wh + 8);
      // 天空、遠的樹、草地和水窪
      ['#8fa9b0', '#9cb5b9', '#aac1c1', '#b8cbc7'].forEach((c, n) => clip(c, wx, wy + n * 10, ww, 10)); [[16, 4, 26], [50, 7, 30], [86, 3, 24]].forEach(([x, y, w]) => { clip('#7f989f', x - 3, wy + y + 2, w + 6, 3); clip('#7f989f', x, wy + y, w, 6); });
      for (let x = wx; x < X2; x++) { const h = 13 + Math.round(3 * Math.sin(x / 6) + 2 * Math.sin(x / 2.7 + 1)); clip('#5f8c5c', x, 48 - h, 1, h); clip('#7aa56c', x, 48 - h, 1, 2); } for (let i = 0; i < 26; i++) clip('#4d774d', wx + hash(i, 5) * ww, 38 + hash(5, i) * 9, 3, 1);
      clip('#83b068', wx, 47, ww, 19); clip('#9ac47c', wx, 47, ww, 1); for (let i = 0; i < 30; i++) clip('#6d9a55', wx + hash(i, 8) * ww, 49 + hash(8, i) * 16, 1, 2);
      [[30, 58, 16], [74, 61, 21], [98, 54, 9]].forEach(([x, y, w]) => { for (let r = -2; r <= 2; r++) { const e = Math.round(w * Math.sqrt(1 - r * r / 9)); clip(r < 0 ? '#a9c6c8' : '#8fb0b6', x - e / 2, y + r, e, 1); } });
      // 曬衣繩：兩根竿子、一條被衣服壓低的繩子
      const py = x => 17 + Math.round(5 * Math.sin((x - 18) / 84 * Math.PI)); [18, 102].forEach(x => { clip('#6e4a34', x - 1, 13, 3, 46); clip('#94694a', x - 1, 13, 1, 46); clip('#6e4a34', x - 4, 15, 9, 2); }); for (let x = 18; x < 103; x++) clip('#f3ecdc', x, py(x), 1, 1);
      // 濕透的上衣（橫條）、褲子：邊緣一圈深色，往下滴水
      const cloth = (x, y, rows, pal) => rows.forEach((q, n) => [...q].forEach((c, m) => { if (pal[c]) clip(pal[c], x + m, y + n); }));
      cloth(28, 20, ['....#####..#####....', '..##cccc####cccc##..', '.#cccccccccccccccc#.', '#cccccccccccccccccd#', '#rrrrrrrrrrrrrrrrrs#', '#cc#ccccccccccccd#d#', '#cc#ccccccccccccd#d#', '#rr#rrrrrrrrrrrrs#s#', '.##.#ccccccccccdd##.', '....#ccccccccccdd#..', '....#rrrrrrrrrrss#..', '....#cccccccccddd#..', '....#ccccccccdddd#..', '....#rrrrrrrrssss#..', '....#ccccccdddddd#..', '....#cccccddddddd#..', '....#rrrrsssssss#...', '.....#ccc###ddd#....', '......###...###.....'], { '#': '#5a3a36', c: '#f4ead9', d: '#d3c6b2', r: '#cf5a4a', s: '#a84336' });
      cloth(68, 21, ['##############', '#yyyyyyyyyyyy#', '#bbbbbbbbbbbd#', '#blbbbbbbbbdd#', '#blbbbbbbbbdd#', '#blbbb##bbbdd#', '#blbbb##bbbdd#', '#blbbd##bbbdd#', '#blbbd##bbddd#', '#blbbd##bbddd#', '#bbbdd##bbddd#', '#bbbdd##bbddd#', '#bbddd##bdddd#', '#bbddd##bdddd#', '#bdddd##bdddd#', '#bdddd##ddddd#', '#ddddd##ddddd#', '.#####..#####.'], { '#': '#23385a', y: '#7f9ccb', b: '#5679b0', l: '#7fa0d2', d: '#3e5f94' });
      [[33, 18], [45, 20], [70, 20], [79, 19]].forEach(([x, y]) => { clip('#e8b23a', x, y, 2, 4); clip('#b9862a', x + 1, y + 2, 1, 2); });
      // 雨：直直的，近的亮、遠的淡；地上濺起來
      for (let i = 0; i < 84; i++) { const x = wx + Math.floor(hash(i, 41) * ww), y = wy - 4 + hash(41, i) * wh, n = i % 4 ? 5 : 8; clip(i % 4 ? '#cfe0e2' : '#f4fbfb', x, y, 1, n); }
      [[35, 40], [40, 42], [43, 39], [70, 41], [76, 43], [79, 40]].forEach(([x, y]) => { clip('#e9f6f8', x, y, 1, 2); clip('#e9f6f8', x, y + 6, 1, 2); }); for (let i = 0; i < 15; i++) { const x = Math.round(wx + 4 + i * 6.6), y = 51 + (i * 5) % 13; clip('#eef8f8', x - 2, y - 1); clip('#eef8f8', x + 2, y - 1); clip('#eef8f8', x, y - 2); clip('#d5e8ea', x - 1, y, 3, 1); }
      P('#efe4cd', wx + ww / 2 - 2, wy, 4, wh); P('#d0c0a2', wx + ww / 2 + 1, wy, 1, wh); P('#d0c0a2', wx, wy, ww, 1); P('#fbf4e4', wx - 7, Y2 + 3, ww + 14, 3); P('#cbb894', wx - 7, Y2 + 6, ww + 14, 2);
      // 窗台下：一盆小草、一雙拖鞋
      P('#7d5d3d', 18, 95, 21, 2); P('#8f4f38', 20, 86, 15, 9); P('#b46a4c', 20, 86, 12, 9); P('#c98262', 19, 84, 17, 3); [[27, 77, 7], [22, 80, 5], [32, 80, 5]].forEach(([x, y, r]) => { ell(x, y, r, r, '#3f6e3c'); ell(x - 1, y - 1, r * .65, r * .6, '#6a9f58'); });
      [[58, 90], [70, 92]].forEach(([x, y]) => { P('#7d5d3d', x, y + 3, 11, 2); P('#c97a2e', x, y, 10, 4); P('#f0a04b', x, y - 1, 10, 3); P('#b3642a', x + 4, y - 2, 5, 3); });
      // 茱莉鴨和空的洗衣籃
      ell(134, 92, 26, 3, '#6f5236'); spr('julie', 52, 134, 57);
      const bx = 110; for (let r = 0; r < 15; r++) { const i = Math.floor(r / 4); P('#6a87a8', bx + i, 77 + r, 48 - i * 2, 1); P('#8fb0cf', bx + i + 1, 77 + r, 44 - i * 2, 1); } for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { P('#45607f', bx + 5 + i * 4.4, 81 + r * 5, 2, 3); } P('#45607f', bx - 2, 74, 52, 4); P('#b7d0e6', bx - 2, 74, 51, 3); P('#dcebf6', bx - 2, 74, 51, 1); [[118, 71], [141, 71], [146, 72]].forEach(([x, y]) => { P('#e8b23a', x, y, 2, 4); P('#b9862a', x + 1, y, 1, 4); }); },
    // 中秋：頂樓烤肉，月亮很大，煙更大。店貓坐在水塔上，青江菜船長離烤肉架很遠
    moon(t) { const { P, bands, ell, spr, guest, hash, ln, ring } = t;
      bands(['#141c3a', '#1a2446', '#212e54', '#2a3a62', '#34466e'], 0, 76); for (let i = 0; i < 46; i++) P(i % 5 ? '#93a2cc' : '#fff3cf', hash(i, 51) * W, hash(51, i) * 56);
      ell(98, 36, 36, 36, 'rgba(255,236,180,.1)'); ell(98, 36, 32, 32, 'rgba(255,236,180,.14)'); ell(98, 36, 28, 28, '#f6e4ae'); ell(96, 34, 25, 25, '#fbefc6'); [[86, 28, 6], [104, 44, 7], [108, 26, 4], [90, 50, 4]].forEach(([x, y, r]) => ell(x, y, r, r * .8, '#ecd796'));
      for (let i = 0, a = 0; a < W; i++) { const w = 8 + Math.floor(hash(i, 54) * 10), h = 6 + Math.floor(hash(54, i) * 13); P('#1c2645', a, 72 - h, w, h + 4); for (let y = 74 - h; y < 72; y += 3) for (let x = a + 1; x < a + w - 1; x += 3) if (hash(x, y) > .7) P('#e8c26a', x, y); a += w + 1; }
      // 水塔
      P('#58607a', 120, 34, 26, 25); P('#747d98', 120, 34, 7, 25); P('#3f465e', 140, 34, 6, 25); ell(133, 34, 13, 3, '#8a93ac'); P('#3f465e', 120, 42, 26, 1); P('#3f465e', 120, 51, 26, 1); [[121, 59], [132, 59], [143, 59]].forEach(([x, y]) => P('#333a52', x, y, 2, 17)); ln(122, 74, 143, 61, '#333a52'); guest('cat', 133, 34);
      // 頂樓地板、矮牆
      P('#6a5a58', 0, 72, W, 7); P('#857270', 0, 72, W, 2); bands(['#94604c', '#885643', '#7b4c3b'], 78, H); for (let y = 78, k = 0; y < H; y += 6 + k, k++) P('#6b4133', 0, y, W, 1); for (let i = -7; i <= 7; i++) ln(70 + i * 13, 78, 70 + i * 24, 99, '#6b4133');
      // 雅鴨顧爐子
      ell(24, 94, 19, 4, 'rgba(20,14,20,.35)'); spr('yaya', 46, 22, 76, 0, 1); 
      ell(63, 96, 20, 4, 'rgba(20,14,20,.35)'); [[48, 84], [77, 84]].forEach(([x, y]) => P('#3a3f4a', x, y, 2, 13)); ell(63.5, 82, 19, 7, '#3a3f4a'); ell(63.5, 79, 19, 6, '#5a606c'); ell(63.5, 79, 17, 5, '#7a2e20'); for (let i = 0; i < 26; i++) P(i % 2 ? '#ff9a4a' : '#ffcf6a', 49 + hash(i, 3) * 28, 76 + hash(3, i) * 6, 2, 1); for (let i = 0; i < 9; i++) P('#2f343e', 48 + i * 4, 76, 1, 7);
      [[52, 76], [61, 78], [70, 76]].forEach(([x, y]) => { P('#d9b98a', x - 5, y + 1, 16, 1); P('#b0603a', x - 1, y - 1, 4, 4); P('#6fa352', x + 3, y - 1, 2, 4); P('#d88a50', x + 5, y - 1, 4, 4); });
      // 煙：從爐子一路往右上，剛好蓋住月亮
      { const L = []; for (let i = 0; i < 13; i++) { const q = i / 12; L.push([62 + q * 42 + Math.sin(i * 1.7) * 5, 69 - q * 44, 3.5 + q * 11]); } L.forEach(([x, y, r]) => ell(x + 1, y + 1, r + 1, r * .78 + 1, '#6c7794')); L.forEach(([x, y, r]) => ell(x, y, r, r * .78, '#a3acc0')); L.forEach(([x, y, r]) => ell(x - r * .15, y - r * .16, r * .74, r * .56, '#c6ccd9')); L.forEach(([x, y, r], i) => { if (i % 2) ell(x - r * .3, y - r * .3, r * .4, r * .26, '#e6e9ef'); }); }
      // 船長站很遠；柚子
      guest('captain', 147, 91); ell(110, 92, 5, 5, '#7f9a3a'); ell(109, 91, 4, 4, '#a5bf58'); P('#5a4030', 109, 86, 1, 2); ell(119, 95, 4.5, 4, '#7f9a3a'); ell(118, 94, 3.6, 3.2, '#a5bf58'); },
    // 聖誕：雪夜的屋頂，浣熊大王只進得去一半，禮物一路滾下來
    xmas(t) { const { P, bands, ell, spr, hash, ln, hill } = t;
      bands(['#16244a', '#1d2f58', '#263b66', '#304874'], 0, 80); ell(140, 15, 11, 11, 'rgba(255,244,214,.14)'); ell(140, 15, 7, 7, '#fbf0cc'); hill(66, 5, .06, 3, '#2b4365', '#3d5a80', H);
      for (let i = 0; i < 11; i++) { const x = 92 + i * 7, y = 66 + (i % 3) * 3; for (let r = 0; r < 13; r++) P(r % 4 === 0 ? '#dfe9f2' : '#22405a', x - r * .35, y - 13 + r, 1 + r * .7, 1); }
      // 屋頂斜面（往右下）、雪
      const ry = x => 46 + x * .29; for (let x = 0; x < W; x++) { const y = Math.round(ry(x)); P('#7d3a34', x, y, 1, H - y); if (x % 1 === 0) for (let k = 0; y + 12 + k * 9 < H; k++) P((x + k * 5) % 10 < 1 ? '#5e2923' : '#6a2f29', x, y + 12 + k * 9, 1, 1 + ((x + k * 5) % 10 < 1 ? 5 : 0)); const d = 8 + Math.round(2 * Math.sin(x / 7) + 1.5 * Math.sin(x / 3)); P('#f2f7fb', x, y - 2, 1, d + 2); P('#c6d6e6', x, y + d, 1, 2); P('#ffffff', x, y - 2, 1, 2); }
      // 煙囪（磚），浣熊大王卡在上面
      const cx = 30, cy = 43; spr('raccoon', 58, cx + 20, cy - 12, cy, 1);
      P('#8d4337', cx, cy, 40, 30); P('#a8564a', cx, cy, 28, 30); for (let k = 0; k < 5; k++) { P('#c98a78', cx, cy + 5 + k * 5, 28, 1); P('#a56a5c', cx + 28, cy + 5 + k * 5, 12, 1); for (let i = 0; i < 5; i++) { const bx = 5 + i * 9 + (k % 2) * 4; if (bx < 40) P(bx < 28 ? '#c98a78' : '#a56a5c', cx + bx, cy + 1 + k * 5, 1, 4); } } P('#e6eef5', cx - 3, cy - 3, 46, 5); P('#ffffff', cx - 3, cy - 4, 46, 2); P('#c6d6e6', cx - 3, cy + 2, 46, 1); [[0, 4], [7, 3], [19, 5], [31, 3], [39, 4]].forEach(([a, h]) => P('#e6eef5', cx - 2 + a, cy + 2, 3, h));
      for (let x = 20; x < 80; x++) { const y = Math.round(ry(x)), h = Math.round(11 * Math.pow(Math.sin((x - 20) / 60 * Math.PI), .45) + 1.4 * Math.sin(x / 3)); if (h > 0) { P('#f2f7fb', x, y + 10 - h, 1, h); P('#ffffff', x, y + 10 - h, 1, 1); } }
      // 滾下去的禮物
      const gift = (x, y, w, h, c, d, b) => { P('rgba(60,90,120,.35)', x, y + h, w + 2, 2); P(d, x, y, w, h); P(c, x, y, w - 2, h); P(b, x + w / 2 - 1, y, 2, h); P(b, x, y + h / 2 - 1, w, 2); P(b, x + w / 2 - 4, y - 3, 3, 2); P(b, x + w / 2 + 1, y - 3, 3, 2); };
      gift(84, 60, 13, 11, '#4f8f6a', '#3a6e50', '#f0c24a'); gift(107, 67, 11, 10, '#5b86c4', '#3f659c', '#f6efe2'); gift(127, 71, 14, 12, '#c4402f', '#962e22', '#f0c24a'); for (let i = 0; i < 4; i++) { P('#c6d6e6', 99 + i * 2, 76 + i, 3, 1); P('#c6d6e6', 120 + i * 2, 82 + i, 3, 1); }
      for (let i = 0; i < 60; i++) P('#f2f7fb', hash(i, 61) * W, hash(61, i) * H, i % 4 ? 1 : 2, i % 4 ? 1 : 2); },
    // 跨年：大樓切開來看，電梯剛好停在十三樓半，外面在放煙火
    nye(t) { const { P, bands, ell, spr, guest, hash, ring, disc } = t;
      bands(['#0f1836', '#142043', '#1a2950', '#22345e'], 0, H); for (let i = 0; i < 40; i++) P('#93a2cc', hash(i, 71) * W, hash(71, i) * H);
      const burst = (cx, cy, r, c, l) => { for (let a = 0; a < 20; a++) { const q = a / 20 * Math.PI * 2 + r; for (let d = 4; d <= r; d += 2) P(d > r - 4 ? l : c, cx + Math.cos(q) * d, cy + Math.sin(q) * d); } P('#ffffff', cx - 1, cy - 1, 2, 2); };
      burst(16, 24, 17, '#e9b04a', '#fff0c0'); burst(146, 20, 15, '#6fa8e8', '#e0eeff'); burst(141, 66, 17, '#e07a70', '#ffe0d8'); burst(12, 72, 13, '#c9d3e4', '#ffffff');
      // 樓：左右外牆、樓板、電梯井
      P('#7d8194', 34, 0, 92, H); P('#9a9eb0', 34, 0, 3, H); P('#5a5e72', 122, 0, 4, H); P('#2a2d3c', 46, 0, 68, H); for (let y = 0; y < H; y += 5) { P('#343848', 46, y, 68, 1); }
      const lev = (y, a, b) => { P('#9a9eb0', 37, y, 9, 4); P('#6c7084', 37, y + 4, 9, 1); P('#9a9eb0', 114, y, 8, 4); P('#6c7084', 114, y + 4, 8, 1); }; [4, 94].forEach(y => lev(y)); lev(49);
      [[38, 14], [38, 30], [38, 60], [38, 76], [115, 14], [115, 30], [115, 60], [115, 76]].forEach(([x, y], i) => { P('#4a4e62', x, y, 6, 10); P(i % 3 === 1 ? '#ffd98a' : '#343848', x + 1, y + 1, 4, 8); });
      [[60, 0], [98, 0]].forEach(([x]) => { P('#12141e', x, 0, 2, 26); P('#6c7084', x, 0, 1, 26); }); P('#6c7084', 50, 0, 2, H); P('#6c7084', 108, 0, 2, H);
      // 車廂
      P('#b9bcc8', 53, 24, 54, 57); P('#d9dbe2', 53, 24, 54, 2); P('#7d8194', 53, 78, 54, 4); P('#5a5e72', 53, 81, 54, 2); P('#f4e2b8', 56, 28, 48, 50); P('#fff4d2', 56, 28, 48, 5); P('#e2cc9a', 56, 62, 48, 16); P('#c9b07c', 56, 62, 48, 1); P('#b98a5c', 56, 74, 48, 4);
      // 樓層燈：14
      P('#23252f', 70, 26, 20, 11); const N = { 1: ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'], 4: ['#..#', '#..#', '#..#', '####', '...#', '...#', '...#'] }; N[1].forEach((q, j) => [...q].forEach((c, i) => { if (c === '#') P('#ff6a4a', 74 + i, 28 + j); })); N[4].forEach((q, j) => [...q].forEach((c, i) => { if (c === '#') P('#ff6a4a', 79 + i, 28 + j); })); P('#ff6a4a', 86, 30); P('#ff6a4a', 85, 31, 3, 1); P('#ff6a4a', 86, 32, 1, 3);
      spr('yaya', 42, 73, 58, 78); guest('appleduck', 94, 75); guest('cat', 83, 79);
      P('#b9bcc8', 53, 28, 3, 50); P('#b9bcc8', 104, 28, 3, 50); P('#d9dbe2', 53, 28, 1, 50); P('#8a8ea0', 106, 28, 1, 50); P('#7d8194', 53, 78, 54, 4); P('#9a9eb0', 53, 78, 54, 1); },
    // 生日：很近很近的蛋糕，後面只露出一顆蘋果和兩隻眼睛
    birthday(t) { const { P, bands, ell, spr, hash, ln } = t;
      bands(['#f3dcc4', '#f0d5ba', '#ebccae'], 0, 74); for (let i = 0; i < 9; i++) P('#e6c5a4', i * 20 + 4, 0, 6, 74); P('#d8b48e', 0, 72, W, 2);
      for (let x = 0; x < W; x++) { const y = 5 + Math.round(Math.sin((x % 54) / 54 * Math.PI) * 9); P('#a07a5c', x, y); } for (let i = 0; i < 15; i++) { const x = 4 + i * 11, y = 6 + Math.round(Math.sin((x % 54) / 54 * Math.PI) * 9), c = ['#d8574a', '#f0c24a', '#5b86c4', '#6fa870', '#f4f1e8'][i % 5]; for (let r = 0; r < 7; r++) P(c, x - 3 + r * .5, y + r, 7 - r, 1); }
      bands(['#e9e1d2', '#ded4c2', '#d2c6b2'], 74, H); P('#f7f2e8', 0, 74, W, 1); for (let x = 0; x < W; x += 12) for (let y = 77; y < H; y += 8) P('#cdbfa8', x + (y % 16 ? 0 : 6), y, 2, 1);
      spr('appleduck', 62, 116, 48);
      // 蛋糕
      ell(74, 92, 60, 7, 'rgba(90,60,40,.25)'); ell(72, 89, 58, 8, '#f7f4ee'); ell(72, 88, 54, 6.6, '#dcd5c8');
      for (let y = 0; y < 30; y++) { P('#d9a868', 26, 57 + y, 92, 1); } for (let x = 26; x < 118; x++) { const e = Math.abs(x - 72) / 46, c = e > .82 ? '#c08c50' : x < 62 ? '#e8bd80' : '#dcae6e'; P(c, x, 58, 1, 29 + Math.round(3 * Math.sqrt(1 - e * e))); P(x < 62 ? '#fbf3e6' : '#efe3d0', x, 70, 1, 4 + Math.round(2 * Math.sqrt(1 - e * e))); if (x % 9 < 4) P('#d8574a', x, 71 + Math.round(2 * Math.sqrt(1 - e * e)), 1, 2); }
      ell(72, 57, 46, 9, '#fffaf0'); ell(72, 56, 43, 7.4, '#fdf3e2'); for (let x = 26; x < 118; x++) { const e = Math.abs(x - 72) / 46, b = 57 + 9 * Math.sqrt(1 - e * e), d = 3 + Math.round(2.6 * Math.sin(x / 3.4) + 2 * Math.sin(x / 7.7)); P(x > 100 ? '#eadcc6' : '#fffaf0', x, b - 1, 1, Math.max(2, d + 2)); P('#e2cfae', x, b + Math.max(1, d + 1), 1, 1); }
      const berry = (x, y) => { ell(x, y + 3, 5, 2, '#e9d9bf'); ell(x, y, 4.2, 4.6, '#b8342a'); ell(x - .6, y - .6, 3.4, 3.8, '#dc4f42'); P('#ffd0a8', x - 2, y - 1); P('#ffd0a8', x + 1, y + 1); P('#ffd0a8', x, y - 2); P('#5f9a4a', x - 2, y - 5, 5, 1); P('#5f9a4a', x, y - 6, 1, 2); };
      [[40, 53], [56, 58], [74, 60], [92, 57], [60, 50]].forEach(([x, y]) => berry(x, y));
      // 蠟燭：剛被吹熄一根
      const cd = (x, c, d) => { for (let i = 0; i < 18; i++) P(i % 5 < 2 ? c : '#fff6e8', x, 33 + i, 4, 1); P(d, x + 3, 33, 1, 18); P('#5a4030', x + 1, 30, 1, 3); }; cd(44, '#5b86c4', '#cfd8e4'); cd(76, '#e88aa0', '#ead0d4'); ell(45.8, 26, 2.6, 4.6, '#ffb84a'); ell(45.8, 27, 1.4, 3, '#fff2c0'); ell(46, 26, 9, 10, 'rgba(255,214,120,.2)'); for (let i = 0; i < 12; i++) P('rgba(130,120,116,.55)', 77 + Math.sin(i / 1.8) * 2.4, 28 - i * 1.7, i % 3 ? 1 : 2, 1);
      // 叉子
      P('#a9b1b8', 140, 84, 2, 14); P('#a9b1b8', 137, 78, 8, 6); P('#d2c6b2', 139, 77, 1, 5); P('#d2c6b2', 142, 77, 1, 5); },
  };
  function draw(cv, k) {
    cv.width = W * Z; cv.height = H * Z;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.setTransform(Z, 0, 0, Z, 0, 0);
    const P = (c, a, b, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); };
    const bands = (cols, y0, y1, x0 = 0, w = W) => { const n = cols.length; for (let y = y0; y < y1; y++) P(cols[Math.min(n - 1, Math.floor((y - y0) / (y1 - y0) * n))], x0, y, w, 1); };
    const disc = (cx, cy, r, c) => { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); P(c, cx - w, cy + j, w * 2 + 1, 1); } };
    const ring = (cx, cy, r, c) => { for (let a = 0; a < 72; a++) { const t = a / 72 * Math.PI * 2; P(c, Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r)); } };
    // 起伏的山或丘（x0～x1 欄），top 給一條亮邊
    const hill = (y0, amp, f, ph, col, top, y1 = H, x0 = 0, x1 = W) => { for (let i = x0; i < x1; i++) { const t = Math.round(y0 - amp * (Math.sin(i * f + ph) * .6 + Math.sin(i * f * 2.3 + ph * 1.7) * .4)); P(col, i, t, 1, y1 - t); if (top) P(top, i, t, 1, 1); } };
    const cloud = (a, b, s, c1 = '#ffffff', c2 = '#e6eff2') => { P(c1, a + 3 * s, b, 7 * s, 2 * s); P(c1, a, b + 2 * s, 13 * s, 2 * s); P(c2, a + s, b + 4 * s, 11 * s, s); };
    const glints = (y0, y1, n, c, seed, x0 = 0, w = W) => { for (let i = 0; i < n; i++) P(c, x0 + Math.floor(hash(i, seed) * w), y0 + Math.floor(hash(seed, i) * (y1 - y0)), 2 + Math.floor(hash(i, seed + 1) * 3), 1); };
    if (k === 'night27') {
      // 遠：夜空、星星、月亮（亮點：月亮一圈光暈）
      bands(['#0b1430', '#101b3d', '#16234b', '#1d2c59', '#24346a'], 0, 78);
      for (let i = 0; i < 70; i++) P(hash(i, 2) > .85 ? '#fff6d8' : '#aebbe0', Math.floor(hash(i, 1) * W), Math.floor(hash(1, i) * 48));
      ring(130, 16, 11, 'rgba(244,236,208,.18)'); ring(130, 16, 9, 'rgba(244,236,208,.3)'); disc(130, 16, 7, '#f4ecd0'); disc(133, 14, 6, '#16234b');
      // 中：遠處的城市，藍灰剪影，零星的燈
      for (let i = 0, a = 0; a < W; i++) { const w = 7 + Math.floor(hash(i, 4) * 9), t = 40 + Math.floor(hash(4, i) * 16); P('#27355e', a, t, w, 78 - t); P('#33446f', a, t, w, 1); for (let yy = t + 3; yy < 68; yy += 3) for (let xx = a + 1; xx < a + w - 1; xx += 2) if (hash(xx * 7 + i, yy) > .86) P('#d9c27a', xx, yy); a += w + 1; }
      // 近：旁邊幾棟比較暗的樓、正中間那棟二十七樓那一排亮著
      [[4, 52, 20], [26, 58, 14], [108, 54, 18], [128, 48, 26]].forEach(([a, t, w], n) => { P('#141c30', a, t, w, 78 - t); P('#2a3450', a, t, w, 1); P('#10172a', a + w - 2, t, 2, 78 - t); for (let yy = t + 3; yy < 76; yy += 3) for (let xx = a + 2; xx < a + w - 3; xx += 3) if (hash(xx + n * 31, yy) > .62) P('#ffd98a', xx, yy, 2, 1); });
      P('#1a2236', 60, 14, 40, 64); P('#2f3a56', 60, 14, 40, 1); P('#121928', 96, 14, 4, 64);
      // 窗戶：只有二十七樓那一排暖色亮燈（第二輪審稿：拿掉半透明灰帶），其他層暗暗的、偶爾一格冷色；屋頂天線頂端一格朱色小燈
      for (let f = 0; f < 20; f++) { const yy = 17 + f * 3; for (let xx = 63; xx < 94; xx += 4) P(f === 4 ? '#ffd98a' : hash(xx, yy) > .9 ? '#55638a' : '#252f48', xx, yy, 3, 2); }
      for (let xx = 63; xx < 94; xx += 4) P('#fff0c2', xx, 29, 3, 1);
      P('#3a4258', 80, 10, 1, 4); P('#b33a2f', 80, 9);
      // 前：河岸、倒影
      bands(['#0c1428', '#0f1a33', '#101d39'], 78, H); P('#2a3350', 0, 78, W, 1);
      for (let i = 0; i < 26; i++) P(i % 3 ? 'rgba(255,217,138,.5)' : 'rgba(255,231,168,.75)', 62 + Math.floor(hash(i, 5) * 34), 80 + Math.floor(hash(5, i) * 18), 2 + (i % 3), 1);
      glints(82, 99, 14, 'rgba(174,187,224,.25)', 6);
    } else if (k === 'sunrise') {
      // 遠：天空、太陽（亮點：一圈一圈的光）
      bands(['#f7d9b8', '#f8cfa2', '#f6c08c', '#f3ad7a', '#ef9d70'], 0, 56);
      ring(84, 56, 22, 'rgba(255,240,200,.22)'); ring(84, 56, 18, 'rgba(255,240,200,.35)'); disc(84, 56, 14, '#ffe2a0'); disc(84, 56, 10, '#fff2cf');
      cloud(14, 14, 1, '#fde8cf', '#f2c39a'); cloud(116, 22, 1, '#fde8cf', '#f2c39a'); cloud(52, 8, 1, '#fff0dc', '#f6cfa8');
      // 中：遠處的小島剪影（亮邊）
      P('#b06d62', 0, 50, 34, 6); P('#c47e6e', 0, 50, 34, 1); P('#b06d62', 4, 47, 20, 3); P('#c47e6e', 4, 47, 20, 1);
      P('#a8665c', 128, 51, 32, 5); P('#bd776a', 128, 51, 32, 1);
      // 海：遠處映著天色、近的深；太陽的倒影一條一條
      bands(['#f2b48c', '#7ccbd3', '#4fb5ca', '#3a9fbe', '#2b8fb3'], 56, H);
      for (let i = 0; i < 14; i++) P(i % 2 ? '#ffe7a8' : '#fff3d0', 78 - (i % 4), 59 + i * 3, 13 + (i % 3) * 2, 1);
      glints(62, 99, 26, 'rgba(255,255,255,.35)', 3);
      // 前：左下的岩岸和椰子樹（深色但有輪廓、亮邊）
      P('#3f5a4a', 0, 82, 36, 18); P('#5b7d63', 0, 82, 36, 1);
      [[4, 86, 7, 4], [14, 90, 9, 5], [26, 84, 5, 3], [2, 94, 8, 4], [20, 96, 7, 3]].forEach(([a, b, w, h]) => { P('#4f6e5a', a, b, w, h); P('#6a8f72', a, b, w, 1); P('#33493d', a, b + h, w, 1); });   // 岩石一塊一塊
      P('#3a5244', 0, 78, 20, 4); P('#5f8468', 0, 78, 20, 1); P('#2f463a', 30, 86, 10, 14); P('#4e6c58', 30, 86, 10, 1);
      for (let i = 0; i < 26; i++) { const xx = 18 + Math.round(Math.sin(i / 6) * 2); P('#6e4a2e', xx, 78 - i, 2, 1); P('#8a5f3b', xx, 78 - i, 1, 1); }
      [[-10, 2], [-7, -2], [7, -2], [10, 2], [-4, -5], [4, -5]].forEach(([dx, dy]) => { const n = Math.abs(dx); for (let i = 0; i <= n; i++) { P('#2f6b3a', 19 + Math.round(dx * i / n), 52 + Math.round(dy * i / n + (i * i) / (n * 2.5)), 2, 1); P('#5a9a5a', 19 + Math.round(dx * i / n), 51 + Math.round(dy * i / n + (i * i) / (n * 2.5)), 1, 1); } });
      [[112, 26], [122, 20], [130, 28]].forEach(([a, b]) => { P('#6b4f45', a, b, 3, 1); P('#6b4f45', a - 1, b + 1); P('#6b4f45', a + 3, b + 1); });
    } else if (k === 'boat') {
      // 遠：天空、太陽、雲、遠處的島
      bands(['#a9dcea', '#bfe5ee', '#d4eef1', '#e3f4f2'], 0, 48);
      ring(138, 12, 8, 'rgba(255,248,214,.45)'); disc(138, 12, 5, '#fff6d6');
      cloud(16, 10, 1); cloud(90, 16, 1); cloud(60, 6, 1);
      P('#7fae9a', 100, 42, 44, 6); P('#9cc7b0', 100, 42, 44, 1); P('#8bbda4', 110, 39, 22, 3); P('#a6d0b8', 110, 39, 22, 1);
      // 中：海、帆船（亮點：白帆、朱旗、浪花）
      bands(['#9ee6dc', '#6fd0d8', '#4fb8cc', '#3aa2c0', '#2b8fb3'], 48, H);
      glints(52, 98, 34, 'rgba(255,255,255,.45)', 8);
      const bx = 92, by = 66;
      P('rgba(20,60,80,.25)', bx + 2, by + 6, 34, 2);
      P('#5b4a3a', bx - 1, by - 5, 36, 1); P('#f6f1e6', bx, by - 4, 34, 4); P('#ffffff', bx, by - 4, 34, 1); P('#b33a2f', bx, by, 34, 2); P('#d9cdb4', bx + 2, by + 2, 30, 2); P('#5b4a3a', bx + 2, by + 4, 30, 1);
      P('#5b4a3a', bx + 16, by - 34, 2, 30);
      for (let r = 0; r < 26; r++) { const w = Math.floor(r * .62) + 1; P('#8c7f6c', bx + 18, by - 32 + r, w + 1, 1); P('#fbf8f2', bx + 18, by - 32 + r, w, 1); }
      for (let r = 0; r < 18; r++) { const w = Math.floor(r * .5) + 1; P('#8c7f6c', bx + 15 - w - 1, by - 24 + r, w + 1, 1); P('#efe6d6', bx + 15 - w, by - 24 + r, w, 1); }
      P('#b33a2f', bx + 18, by - 38, 7, 4); P('#d65a4d', bx + 18, by - 38, 7, 1);
      P('#f4fcfa', bx - 4, by + 4, 4, 1); P('#f4fcfa', bx + 34, by + 3, 5, 1);
      // 前：木棧橋（一片一片木板、柱子、繫船柱、繩子、海鷗）
      for (let i = 0; i < 8; i++) { const yy = 70 + i * 4, w = 84 - i * 3; P('#b07d4f', 0, yy, w, 3); P('#c99a66', 0, yy, w, 1); P('#7f5634', 0, yy + 3, w, 1); for (let s = 6 + (i % 2) * 5; s < w - 2; s += 11) P('#8a5f3b', s, yy + 1); }
      for (let a = 6; a < 80; a += 16) { P('#6e4a2e', a, 64, 4, 7); P('#8a5f3b', a, 64, 4, 1); }
      P('#5b4a3a', 74, 60, 5, 6); P('#7a6450', 74, 60, 5, 1); P('#e9e1d2', 78, 62, bx - 78, 1);
      P('#ffffff', 22, 58, 5, 2); P('#d8d4cc', 22, 60, 4, 1); P('#f0a04b', 27, 59); P('#4a4a4a', 25, 58);
    } else if (k === 'temple') {
      // 遠：天空、太陽、一層一層遠山（越遠越藍越淡）
      bands(['#cfe7ee', '#dcedf0', '#e8f2ee', '#f1f5ea'], 0, 60);
      ring(28, 18, 9, 'rgba(255,246,210,.5)'); disc(28, 18, 6, '#fff3cf');
      cloud(104, 8, 1);
      hill(46, 8, .045, 1, '#a9c6c9', '#bfd6d6', 80); hill(54, 7, .06, 3, '#8fb39f', '#a6c6ad', 82);
      // 中：山坡、石階
      hill(66, 5, .05, 5, '#7fae58', '#93c06a');
      for (let i = 0; i < 9; i++) { const yy = 74 + i * 3, w = 18 + i * 3; P('#c9c2b6', 80 - w / 2, yy, w, 2); P('#ded8cc', 80 - w / 2, yy, w, 1); P('#a39b8e', 80 - w / 2, yy + 2, w, 1); }
      // 主角：紅瓦燕尾的廟（亮點：兩盞燈籠、屋脊的金色寶珠）
      const tx = 50, ty = 34;
      P('#d9cfc2', tx - 2, ty + 34, 64, 4); P('#ebe4d8', tx - 2, ty + 34, 64, 1); P('#bdb3a6', tx - 2, ty + 37, 64, 1);   // 台基
      P('#a6574a', tx + 4, ty + 16, 52, 18); P('#8a483d', tx + 4, ty + 16, 52, 2);                                         // 紅牆
      for (let c = 0; c < 4; c++) { P('#7a2f27', tx + 8 + c * 14, ty + 18, 3, 16); P('#a8473b', tx + 8 + c * 14, ty + 18, 1, 16); }   // 柱子
      P('#4a2a22', tx + 24, ty + 22, 12, 12); P('#6a3a2e', tx + 25, ty + 23, 10, 11); P('#4a2a22', tx + 30, ty + 23, 1, 11); P('#d4a83c', tx + 28, ty + 28, 1, 2); P('#d4a83c', tx + 32, ty + 28, 1, 2);   // 門
      for (let r = 0; r < 12; r++) { const w = 62 + r * 1.2; P(r % 3 === 0 ? '#c4553f' : '#d86a4e', tx + 30 - w / 2, ty + 4 + r, w, 1); }   // 屋頂（一排一排瓦）
      P('#9a3a2c', tx - 4, ty + 15, 70, 2);
      for (let i = 0; i < 10; i++) { P('#d86a4e', tx - 6 - i * .6, ty + 4 - i * .9, 3, 1); P('#d86a4e', tx + 63 + i * .6, ty + 4 - i * .9, 3, 1); }   // 燕尾往上翹
      P('#b8442f', tx - 2, ty + 2, 64, 2); P('#e88a72', tx - 2, ty + 2, 64, 1);         // 屋脊
      disc(tx + 30, ty - 1, 2, '#e9c13f'); P('#fff1c4', tx + 29, ty - 2);                 // 寶珠
      [[tx + 2, ty + 20], [tx + 56, ty + 20]].forEach(([a, b]) => { disc(a, b + 2, 5, 'rgba(255,180,120,.3)'); P('#5b4a3a', a, b - 3, 1, 2); P('#c83a2c', a - 2, b - 1, 5, 6); P('#e85a44', a - 1, b, 3, 4); P('#ffd27a', a, b + 1, 1, 2); });
      for (let i = 0; i < 10; i++) P('rgba(255,255,255,.65)', tx + 30 + Math.round(Math.sin(i / 2) * 2), ty - 4 - i * 2.4, 1, 1);   // 香煙
      // 前：兩邊的樹框住畫面
      [[8, 70, 14, '#3e6f3a', '#58904c'], [150, 66, 16, '#3e6f3a', '#58904c'], [22, 84, 10, '#4a7f42', '#67a05a']].forEach(([a, b, r, c1, c2]) => { P('#6e4a2e', a - 1, b, 3, 20); disc(a, b - 4, r, c1); disc(a - 3, b - 7, Math.round(r * .6), c2); });
    } else if (k === 'julie') {
      // 遠：天空、太陽（亮點：一圈亮邊）、雲
      bands(['#a3d8e8', '#b6e0ec', '#c8e8ef', '#d9efef'], 0, 50);
      ring(136, 16, 11, 'rgba(255,246,200,.35)'); ring(136, 16, 9, 'rgba(255,246,200,.6)'); disc(136, 16, 7, '#fff1b8'); disc(135, 15, 4, '#fffbe6');
      cloud(16, 12, 1); cloud(70, 6, 1);
      // 中：遠處的山丘、大樹
      hill(50, 4, .05, 2, '#9cc98a', '#b2d89c', 60); hill(56, 4, .07, 4, '#86bb70', '#9ccd84', 64);
      P('#6e4a2e', 30, 28, 5, 34); P('#8a5f3b', 30, 28, 1, 34);
      disc(32, 24, 17, '#3f7a3c'); disc(28, 19, 12, '#4f8c46'); disc(24, 15, 6, '#68a85a'); disc(42, 28, 8, '#467f40');
      // 近：草地三層（深淺、草叢、小花）
      bands(['#8fc46e', '#82b862', '#74aa56', '#68a04d'], 60, H);
      for (let i = 0; i < 90; i++) { const a = Math.floor(hash(i, 4) * W), b = 62 + Math.floor(hash(4, i) * 37); P(b > 85 ? '#5a8f43' : '#6c9e50', a, b, 1, 2); P('#9cd07c', a + 1, b, 1, 1); }
      [[8, 92, '#fbf8f2'], [140, 90, '#f3d36a'], [120, 96, '#fbf8f2'], [150, 80, '#f3a6a0'], [60, 95, '#f3d36a']].forEach(([a, b, c]) => { P(c, a, b, 2, 2); P('#e7b84a', a, b); });
      for (let j = 0; j < 6; j++) { const w = Math.round(26 * Math.sqrt(1 - ((j - 2.5) / 3) ** 2)); P('rgba(30,50,30,.14)', 34 - w, 62 + j, w * 2, 1); }   // 樹蔭（橢圓）
      // 野餐墊：紅白格子、深色邊、流蘇（透視成梯形）
      const my0 = 70, my1 = 92;
      for (let y = my0; y < my1; y++) { const t = (y - my0) / (my1 - my0), l = Math.round(50 - t * 8), r = Math.round(116 + t * 8); for (let xx = l; xx < r; xx++) { const u = Math.floor((xx - l) / ((r - l) / 10)), v = Math.floor((y - my0) / 3); P((u + v) % 2 ? '#f6efe2' : '#d9574a', xx, y); if ((u % 2) && (v % 2)) P('#e9a196', xx, y); } P('#a33b30', l, y); P('#a33b30', r - 1, y); }
      P('#a33b30', 50, my0, 66, 1); P('#a33b30', 42, my1 - 1, 82, 1);
      for (let xx = 43; xx < 124; xx += 2) P('#f6efe2', xx, my1, 1, 2);   // 流蘇
      P('rgba(40,50,30,.2)', 44, my1 + 2, 80, 2);
      // 野餐籃
      P('#a8784a', 58, 76, 12, 7); P('#c9955f', 58, 76, 12, 1); P('#7c5230', 58, 82, 12, 1); P('#7c5230', 61, 72, 6, 1); P('#7c5230', 61, 72, 1, 4); P('#7c5230', 66, 72, 1, 4); P('#d9574a', 60, 75, 3, 1);
      // 茱莉鴨在墊子上睡午覺
      const D = root.XiaodaoDoor;
      if (D && D.guest) { x.save(); x.translate(86, 86); x.scale(1.5, 1.5); try { D.guest(x, 'julie', 0, 0); } catch (e) { } x.restore(); }
      else { disc(86, 78, 9, '#f8f6f1'); disc(86, 64, 8, '#f8f6f1'); P('#f0a04b', 82, 66, 8, 3); P('#3d6fb6', 83, 72, 6, 2); }
      // Z：5×5 的 Z 字（上排滿、中間斜三格、下排滿），三個大小不同，從茱莉鴨頭上斜著往上；深灰藍（第二輪審稿）
      const zz = (a, b, s, c) => { for (let i = 0; i < 5; i++) { P(c, a + i * s, b, s, s); P(c, a + i * s, b + 4 * s, s, s); } [[3, 1], [2, 2], [1, 3]].forEach(([i, j]) => P(c, a + i * s, b + j * s, s, s)); };
      zz(98, 56, 1, '#3a4a66'); zz(103, 42, 2, '#34425a'); zz(110, 22, 3, '#2c3648');
    } else if (k === 'fireworks') {
      // 遠：夜空、星星；亮點：三朵煙火
      bands(['#0c1530', '#111c3d', '#16234b', '#1c2b58'], 0, 62);
      for (let i = 0; i < 40; i++) P('#aebbe0', Math.floor(hash(i, 9) * W), Math.floor(hash(9, i) * 50));
      const burst = (cx, cy, r, c1, c2) => { ring(cx, cy, r + 4, 'rgba(255,255,255,.07)'); for (let a = 0; a < 18; a++) { const t = a / 18 * Math.PI * 2; for (let d = 3; d <= r; d += 2) P(d > r - 3 ? c2 : c1, Math.round(cx + Math.cos(t) * d), Math.round(cy + Math.sin(t) * d * .92)); } P('#ffffff', cx, cy); };
      burst(76, 22, 15, '#ffd98a', '#fff4d6'); burst(118, 16, 11, '#f3a6a0', '#ffd8d0'); burst(142, 38, 8, '#9ee6dc', '#e0fbf6');
      for (let i = 0; i < 12; i++) P('rgba(255,217,138,.55)', 76, 40 + i * 2);   // 上升的尾巴
      // 中：海面映著煙火
      bands(['#1b2a55', '#17244a', '#121d3d', '#0f1934'], 62, H);
      for (let i = 0; i < 24; i++) P(['rgba(255,217,138,.55)', 'rgba(243,166,160,.5)', 'rgba(158,230,220,.45)'][i % 3], 64 + Math.floor(hash(i, 11) * 92), 64 + Math.floor(hash(11, i) * 34), 2 + (i % 3), 1);
      // 前：左邊的小山丘（兩層綠、亮邊、樹、一棟亮燈的小屋、兩個坐著看煙火的人）
      hill(60, 5, .09, 1, '#24433a', '#3f6656', H, 0, 64);
      hill(78, 4, .12, 2, '#2c5244', '#4a7462', H, 0, 70);
      P('#3b3f52', 18, 56, 18, 10); P('#555a72', 18, 56, 18, 1); P('#2c3040', 34, 56, 2, 10);
      for (let r = 0; r < 6; r++) P(r === 0 ? '#9a5a4e' : '#6b3a33', 16 + r, 50 + r, 22 - r * 2, 1);
      P('#ffd98a', 22, 59, 3, 3); P('#ffd98a', 29, 59, 3, 3); P('rgba(255,217,138,.22)', 19, 57, 16, 8);
      [[48, 62, 7], [8, 66, 6], [58, 74, 5]].forEach(([a, b, r]) => { P('#3a2e1e', a - 1, b, 2, 8); disc(a, b - 2, r, '#24453a'); disc(a - 2, b - 4, Math.round(r * .5), '#36604e'); P('#4f7c66', a - 3, b - 6, 2, 1); });
      P('#3a3f4a', 36, 86, 3, 4); P('#e9c9a8', 36, 84, 3, 2); P('#3a3f4a', 41, 86, 3, 4); P('#e9c9a8', 41, 84, 3, 2); P('#b33a2f', 41, 86, 3, 1);
      P('rgba(255,217,138,.18)', 34, 82, 12, 2);   // 煙火照在人身上
    } else if (PAINT[k]) {
      const ell = (cx, cy, rx, ry, c) => { x.fillStyle = c; for (let j = Math.floor(cy - ry); j <= cy + ry; j++) { const v = (j + .5 - cy) / ry, w = 1 - v * v; if (w <= 0) continue; const h = Math.sqrt(w) * rx, a = Math.round(cx - h), b = Math.round(cx + h); if (b > a) x.fillRect(a, j, b - a, 1); } };
      const ln = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) P(c, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, w); };
      const spr = (key, s, cx, cy, bot, hard) => { const im = sprite(key, s, hard); if (!im) return; const a = Math.round(cx - im.width / 2), b = Math.round(cy - im.height / 2), h = Math.min(im.height, (bot || H) - b); if (h > 0) x.drawImage(im, 0, 0, im.width, h, a, b, im.width, h); };   // bot：畫到這一排為止（站在箱子、煙囪、電梯裡）
      const guest = (key, a, b, flip) => { const D = root.XiaodaoDoor; if (!D || !D.guest || !D.GUEST_KEYS.includes(key)) return; x.save(); x.translate(a, b); x.scale(flip ? -2 : 2, 2); try { D.guest(x, key, 0, 0); } catch (e) { } x.restore(); };
      const tint = (c, f) => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)).toString(16).padStart(2, '0'); }).join('');
      const glyph = (ch, a, b, c) => (GL[ch] || '').split('|').forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') P(c, a + i, b + j); }));
      PAINT[k]({ x, P, bands, disc, ring, hill, cloud, glints, hash, sh: tint, ell, ln, spr, guest, glyph });
    }
    // 右下角小字編號
    x.setTransform(1, 0, 0, 1, 0, 0);
    const c = ALL.find(q => q.k === k);
    if (c) {
      x.font = `600 ${4 * Z}px "Noto Sans TC", sans-serif`; x.textAlign = 'right'; x.textBaseline = 'bottom';
      const dark = DARK[k];
      x.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.5)'; x.fillText(c.no, W * Z - 4 * Z + 1, H * Z - 2 * Z + 1);
      x.fillStyle = dark ? 'rgba(243,234,216,.85)' : 'rgba(60,50,40,.75)'; x.fillText(c.no, W * Z - 4 * Z, H * Z - 2 * Z);
    }
    return cv;
  }
  const cache = new Map();
  function url(k) { if (!cache.has(k)) cache.set(k, draw(document.createElement('canvas'), k).toDataURL()); return cache.get(k); }
  root.XiaodaoCard = { LIST, MORE, W, H, Z, draw, url, name: k => (ALL.find(c => c.k === k) || {}).name || '明信片', no: k => (ALL.find(c => c.k === k) || {}).no || '' };
})(typeof window !== 'undefined' ? window : this);
