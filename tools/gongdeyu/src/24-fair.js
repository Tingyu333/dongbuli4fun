// ===== 廟會（2026-12-02 使用者：「可以辦廟會、獲得香油錢」；活菩薩一天 $88,888）=====
// 畫在活菩薩的島上：參道兩邊攤販紅棚、參道上的陣頭（千里眼順風耳、涼傘、神轎、鑼鼓、旗）、石階前放鞭炮、香客多一倍
function stallS(x, i, j, col, goods) {
  const i1 = i + 1.4, j1 = j + 1;
  groundShadow(x, i, i1, j, j1, .3);
  faceS(x, i1, j, j1, 0, 6, '#7c5230'); faceF(x, i, i1, j1, 0, 6, '#946640'); topQ(x, i, i1, j, j1, 6, '#b98a5c');
  for (let k = 0; k < 6; k++) { const [u, v] = at(i + .2 + hash(k, i * 9) * 1, j + .2 + hash(i * 9, k) * .6, 6); P(x, u, v - 1, goods[k % goods.length]); P(x, u + 1, v - 1, goods[(k + 1) % goods.length]); }
  [[i, j1], [i1, j1], [i1, j]].forEach(([a, b]) => { const [u, v] = at(a, b); R(x, u, v - 16, 1, 16, '#5e3c22'); });
  qI(x, [[i - .15, j - .15, 16], [i1 + .15, j - .15, 16], [i1 + .15, j1 + .15, 14], [i - .15, j1 + .15, 14]], col[1]);
  for (let a = i - .15; a < i1 + .15; a += .35) lineI(x, [a, j - .15, 16], [a, j1 + .15, 14], '#f6efe2');
  faceF(x, i - .15, i1 + .15, j1 + .15, 12, 14, col[2]); for (let a = i; a < i1 + .15; a += .3) { const [u, v] = at(a, j1 + .15, 12); P(x, u, v + 1, col[2]); }
}
function flagS(x, i, j, col, h = 30) { const [u, v] = at(i, j); R(x, u, v, 3, 1, SH); R(x, u, v - h, 1, h, '#7c5230'); for (let k = 0; k < 9; k++) R(x, u + 1, v - h + 1 + k, 9 - k, 1, k % 4 === 0 ? col[0] : col[1]); P(x, u, v - h - 1, C.nail[1]); }
function godPuppet(x, i, j, face, robe) {   // 神將：比人高兩倍，大頭、寬袍、兩隻垂下來的長袖
  const [u, v] = at(i, j); R(x, u - 4, v, 11, 2, SH);
  R(x, u - 1, v - 3, 1, 3, '#3d3d3d'); R(x, u + 2, v - 3, 1, 3, '#3d3d3d');
  R(x, u - 4, v - 18, 9, 15, robe[1]); R(x, u - 4, v - 18, 2, 15, robe[0]); R(x, u + 3, v - 18, 2, 15, robe[2]); R(x, u - 4, v - 12, 9, 2, C.nail[1]);
  R(x, u - 6, v - 17, 2, 11, robe[1]); R(x, u + 5, v - 17, 2, 11, robe[2]);
  R(x, u - 3, v - 25, 7, 7, face[1]); R(x, u - 3, v - 25, 7, 1, face[0]); P(x, u - 2, v - 22, '#f6f0e0'); P(x, u + 2, v - 22, '#f6f0e0'); P(x, u - 2, v - 21, '#1f1f1f'); P(x, u + 2, v - 21, '#1f1f1f'); R(x, u - 1, v - 19, 3, 1, C.red[2]);
  R(x, u - 4, v - 28, 9, 3, C.nail[1]); P(x, u, v - 29, C.red[1]); P(x, u - 3, v - 29, C.nail[0]); P(x, u + 3, v - 29, C.nail[0]);
}
function umbrellaS(x, i, j) { const [u, v] = at(i, j); personS(x, i, j, '#c9a24a', false); R(x, u + 2, v - 26, 1, 18, '#7c5230'); for (let k = -6; k <= 6; k++) { R(x, u + 2 + k, v - 27 + Math.round(Math.abs(k) * .4), 1, 3, Math.abs(k) % 3 ? C.red[1] : C.nail[1]); P(x, u + 2 + k, v - 24 + Math.round(Math.abs(k) * .4), C.nail[1]); } }
function sedanS(x, i, j) {   // 神轎：四個人扛、金頂紅身
  [[-.5, -.3], [.6, -.3], [-.5, .5], [.6, .5]].forEach(([a, b], k) => k < 2 && personS(x, i + a, j + b, '#f0ece4', false));
  const i0 = i - .45, i1 = i + .55, j0 = j - .3, j1 = j + .4;
  groundShadow(x, i0, i1, j0, j1, .5); lineI(x, [i - .9, j - .3, 8], [i + 1, j - .3, 8], '#7c5230'); lineI(x, [i - .9, j + .5, 8], [i + 1, j + .5, 8], '#7c5230');
  faceS(x, i1, j0, j1, 8, 20, C.red[2]); faceF(x, i0, i1, j1, 8, 20, C.red[1]); faceF(x, i0 + .25, i1 - .25, j1 + .01, 11, 18, '#ffd970');
  roof(x, i0, i1, j0, j1, 20, 26, C.gold, { ov: .12, sheng: 1, rows: 1, gold: true, wallShadow: false, yan: false, xie: false, gable: C.gold[2] });
  [[-.5, .5], [.6, .5]].forEach(([a, b]) => personS(x, i + a, j + b, '#f0ece4', false));
}
function drumCart(x, i, j) { const [u, v] = at(i, j); R(x, u - 6, v, 14, 2, SH); R(x, u - 6, v - 6, 13, 4, '#7c5230'); circ(x, u - 4, v - 1, 2, '#3d3d3d'); circ(x, u + 5, v - 1, 2, '#3d3d3d'); R(x, u - 4, v - 15, 9, 9, C.red[1]); R(x, u - 4, v - 15, 9, 2, '#efe2c8'); R(x, u - 4, v - 7, 9, 1, C.nail[1]); personS(x, i + .8, j + .3, '#5f7fa3', false); }
function firecrackers(x, i0, i1, j0, j1) {
  for (let k = 0; k < 160; k++) { const [u, v] = at(i0 + hash(k, 41) * (i1 - i0), j0 + hash(41, k) * (j1 - j0)); P(x, u, v, hash(k, k) > .3 ? C.red[1] : C.red[2]); }
  for (let k = 0; k < 4; k++) { const [u, v] = at(i0 + (k + .5) * (i1 - i0) / 4, j0 + hash(k, 7) * (j1 - j0)); x.save(); x.globalAlpha = .55; x.fillStyle = '#efe9e0'; for (let q = 0; q < 14; q++) x.fillRect(u - 5 + Math.round(hash(q, k) * 10), v - 4 - Math.round(hash(k, q) * 12), 3, 2); x.restore(); [[0, -6], [3, -9], [-3, -11]].forEach(([a, b]) => P(x, u + a, v + b, '#ffe27a')); }
}
function lanternString(x, i0, i1, j, z) { const L = []; for (let i = i0; i <= i1; i += .45) { const t = (i - i0) / (i1 - i0), zz = z - Math.sin(t * Math.PI) * 4, [u, v] = at(i, j, zz); P(x, u, v, '#5e3c22'); if (Math.round((i - i0) / .45) % 2 === 0) { R(x, u - 1, v + 1, 3, 3, EM('redlamp', C.red[1])); P(x, u, v + 4, C.nail[1]); L.push([u, v + 2]); } } return L; }
function fairExtra(x) {
  const AX = 13.5, J0 = 21.2, RED = [C.red[0], C.red[1], C.red[2]], YEL = ['#fbe39a', '#f2c14e', '#c99a2e'], GRN = ['#bfe0a8', '#7fae5c', '#557a3c'];
  const items = [], add = (i, j, f) => items.push([i + j, f]);
  // 攤販：參道兩邊各一排，退到宮燈柱外面，讓出中間給陣頭（左邊那排避開往橋的小路）
  const ST = [[AX - 4.4, 21.0], [AX - 4.4, 24.0], [AX - 4.4, 25.5], [AX + 2.6, 21.0], [AX + 2.6, 22.5], [AX + 2.6, 24.0], [AX + 2.6, 25.5]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, YEL, GRN][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  // 陣頭：由廟往外走（j 越大越前面）：鑼鼓 → 旗 → 千里眼、順風耳 → 涼傘 → 神轎
  add(AX - .6, 21.4, () => drumCart(x, AX - .6, 21.4)); add(AX + .7, 21.6, () => flagS(x, AX + .7, 21.6, [C.yellow[0], C.yellow[1]]));
  add(AX - .7, 22.7, () => godPuppet(x, AX - .7, 22.7, ['#7fc8a8', '#3f8f7a'], RED));                              // 千里眼（綠臉）
  add(AX + .7, 22.9, () => godPuppet(x, AX + .7, 22.9, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));   // 順風耳（紅臉）
  add(AX - 1.1, 23.6, () => flagS(x, AX - 1.1, 23.6, [C.red[0], C.red[1]])); add(AX + .1, 23.9, () => umbrellaS(x, AX + .1, 23.9));
  add(AX, 24.8, () => sedanS(x, AX, 24.8)); add(AX + 1.1, 25.6, () => flagS(x, AX + 1.1, 25.6, [C.green[0], C.green[1]], 26));
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.6 + hash(k, 5) * .9), j = J0 + hash(5, k) * 5.2, c = ['#5f7fa3', '#b07a52', '#7d8f5c', '#a86a6a', '#c9a24a', '#8a6a9a'][k % 6]; add(i, j, () => personS(x, i, j, c, k % 4 === 0)); }
  firecrackers(x, AX - 1.4, AX + 1.4, 26.1, 26.9);
  items.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  const strings = [lanternString(x, AX - 2.2, AX + 2.2, 22.0, 32), lanternString(x, AX - 2.2, AX + 2.2, 24.4, 32)];
  return X => {   // 晚上：攤販棚下一顆燈泡、燈籠串亮
    ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + .5, 13); R(X, u, v, 2, 2, '#fff0b8'); glow(X, u, v + 3, 6, '#ffcf7a'); });
    strings.flat().forEach(([u, v]) => { R(X, u - 1, v, 2, 2, '#ffd27a'); glow(X, u, v, 3, '#ff9a5c', .8); });
  };
}
