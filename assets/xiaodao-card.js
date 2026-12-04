// 我的小島・明信片（拜訪小島第三階段，2026-12-05；第一輪美術審稿後重畫）：6 款正面，像素風、跟小島同一個世界。
// 六張都是同一個原始畫布 160 × 100、同一個整數倍放大（Z = 3），每張至少前中遠三層＋一個亮點；右下角小字編號 No.01～No.06。
// 用法：XiaodaoCard.LIST（[{ k, name, no }]）、XiaodaoCard.draw(canvas, k)、XiaodaoCard.url(k)（圖片網址，記住）、XiaodaoCard.name(k)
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
    }
    // 右下角小字編號
    x.setTransform(1, 0, 0, 1, 0, 0);
    const c = LIST.find(q => q.k === k);
    if (c) {
      x.font = `600 ${4 * Z}px "Noto Sans TC", sans-serif`; x.textAlign = 'right'; x.textBaseline = 'bottom';
      const dark = k === 'night27' || k === 'fireworks';
      x.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.5)'; x.fillText(c.no, W * Z - 4 * Z + 1, H * Z - 2 * Z + 1);
      x.fillStyle = dark ? 'rgba(243,234,216,.85)' : 'rgba(60,50,40,.75)'; x.fillText(c.no, W * Z - 4 * Z, H * Z - 2 * Z);
    }
    return cv;
  }
  const cache = new Map();
  function url(k) { if (!cache.has(k)) cache.set(k, draw(document.createElement('canvas'), k).toDataURL()); return cache.get(k); }
  root.XiaodaoCard = { LIST, W, H, Z, draw, url, name: k => (LIST.find(c => c.k === k) || {}).name || '明信片', no: k => (LIST.find(c => c.k === k) || {}).no || '' };
})(typeof window !== 'undefined' ? window : this);
