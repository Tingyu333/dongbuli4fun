// ===== 第六輪（2026-12-02 三位審稿，使用者「九條整批改」）=====
// 活菩薩三川殿：中門兩側石雕龍柱（青斗石底、淺色盤龍一圈一圈、柱頭柱腳金點）、中門彩色門神
function dragonPillar(x, a, j, z0, z1) {
  const [p, q] = [iso(a, j + .35, z0), iso(a, j + .35, z1 + 2)].map(t => t.map(Math.round));
  for (let y = q[1]; y <= p[1]; y++) { R(x, p[0] - 2, y, 4, 1, '#4a5258'); P(x, p[0] + 1, y, '#363c41'); const s = Math.round(Math.sin((y - q[1]) / 2.4) * 1.6); P(x, p[0] + s, y, '#cfd6cc'); if ((y - q[1]) % 5 === 0) P(x, p[0] + s - 1, y, '#9fb8a8'); }
  R(x, q[0] - 2, q[1] - 2, 5, 2, C.nail[1]); P(x, q[0], q[1] - 3, C.nail[0]); R(x, p[0] - 2, p[1] - 1, 5, 2, C.nail[2]);
  P(x, q[0] - 1, q[1] + 2, C.red[1]); P(x, q[0] + 1, q[1] + 2, C.red[1]);   // 龍頭（紅舌）
}
function doorGods(x, a, w, j, z0, h) {   // 兩扇門各一尊：金盔、紅臉／白臉、綠甲、紅旗
  const m = a + w / 2;
  [[a + .1, m - .04, '#e8a07a'], [m + .04, a + w - .1, '#f0d2b4']].forEach(([u0, u1, face], k) => {
    faceF(x, u0, u1, j + .015, z0 + 2, z0 + h - 2, '#b8302a');
    faceF(x, u0 + .06, u1 - .06, j + .02, z0 + h - 9, z0 + h - 4, face); faceF(x, u0 + .04, u1 - .04, j + .02, z0 + h - 4, z0 + h - 2, C.nail[1]);
    faceF(x, u0 + .04, u1 - .04, j + .02, z0 + 6, z0 + h - 10, k ? '#4f7fa8' : '#3f8f7a'); faceF(x, u0 + .1, u1 - .1, j + .02, z0 + 10, z0 + 12, C.nail[1]);
    const [fu, fv] = iso(k ? u1 - .05 : u0 + .05, j + .02, z0 + h - 2).map(Math.round); R(x, fu, fv - 3, 1, 4, '#7c5230'); R(x, fu + (k ? -3 : 1), fv - 3, 2, 2, C.red[1]);
  });
}
// 燈籠串：兩端各一根竹竿，中間一條往下垂的暗線，燈籠間隔放大；只有中間一兩顆帶光暈（審稿：一片亂撒的橘點）
function lanternString(x, i0, i1, j, z) {
  const L = [], n = Math.max(4, Math.round((i1 - i0) / .9));
  [i0, i1].forEach(i => { const [u, v] = at(i, j); R(x, u, v - z - 2, 1, z + 2, '#7c5230'); });
  let prev = null; for (let k = 0; k <= 40; k++) { const t = k / 40, i = i0 + (i1 - i0) * t, [u, v] = at(i, j, z - Math.sin(t * Math.PI) * 5); if (prev) { const [pu, pv] = prev; if (Math.abs(u - pu) + Math.abs(v - pv) > 0) lineS(x, pu, pv, u, v, '#5e2a20'); } prev = [u, v]; }
  for (let k = 1; k < n; k++) { const t = k / n, i = i0 + (i1 - i0) * t, [u, v] = at(i, j, z - Math.sin(t * Math.PI) * 5), mid = Math.abs(k - n / 2) < .6; R(x, u - 1, v + 1, 3, 3, EM(mid ? 'redlamp' : 'redsmall', C.red[1])); P(x, u, v + 4, C.nail[1]); L.push([u, v + 2]); }
  return L;
}
// 戲台（酬神戲）：台口朝廟（往 −j），玩家看到的是後台的布幕牆和側面；側面看進去是亮的台上和演員
function stageFacingTemple(x, i0, i1, j0, j1) {
  plinth(x, i0, i1, j0, j1, 8);
  faceS(x, i1 - .05, j0 + .1, j1 - .1, 8, 30, EM('stage', '#3d2a24'));   // 從側面看進去的台上（晚上是全場最亮）
  topQ(x, i0 + .2, i1 - .2, j0 + .2, j1 - .2, 8.01, '#a8423a');
  performer(x, i1 - .5, j0 + .9, 8, [C.yellow[0], C.yellow[1]], C.red[1]); performer(x, i1 - .4, j0 + 1.6, 8, ['#9fc4e0', '#4f7fa8'], '#2c2c2c');
  faceF(x, i0 + .05, i1 - .05, j1 - .1, 8, 30, '#6a2a24'); for (let i = i0 + .3; i < i1 - .2; i += .5) { lineI(x, [i, j1 - .09, 10], [i, j1 - .09, 28], '#8a3a30'); }   // 後台布幕
  faceF(x, i0 + .8, i1 - .8, j1 - .08, 20, 26, C.nail[2]); faceF(x, i0 + .9, i1 - .9, j1 - .07, 21, 25, '#26324a');   // 後台的小匾
  [[i0, j1], [i1 - .15, j1], [i1 - .15, j0 + .1]].forEach(([a, b]) => { faceF(x, a, a + .15, b, 8, 32, C.red[1]); faceS(x, a + .15, b - .15, b, 8, 32, dark(C.red[1])); });
  faceS(x, i1, j0, j1, 30, 34, C.blue[2]); for (let j = j0 + .2; j < j1; j += .4) { const [u, v] = iso(i1, j, 32); P(x, u, v, C.nail[1]); }   // 台口上方彩色橫楣（側面看到一段）
  faceF(x, i0, i1, j1, 30, 34, C.blue[1]); for (let i = i0 + .2; i < i1; i += .4) { const [u, v] = iso(i, j1, 32); P(x, u, v, C.nail[1]); }
  roof(x, i0, i1, j0, j1, 34, 46, C.tile, { sheng: 2, gold: true, wallShadow: false });
}
// ---- 廟會・肆：陣頭整隊往廟口移（神轎完整停在牌樓和天公爐之間）、戲台搬到牌樓外龍邊草地、台口朝廟 ----
function fairExtra(x) {
  const AX = 12, RED = FAIR_COL[0], YEL = FAIR_COL[1], GRN = FAIR_COL[2], items = [], add = (i, j, f) => items.push([i + j, f]);
  const ST = [[AX - 4.4, 25.4], [AX - 4.4, 26.9], [AX - 4.4, 28.4], [AX - 4.4, 29.8], [AX + 2.7, 25.4], [AX + 2.7, 27.4], [AX + 2.7, 29.4]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, GRN, YEL][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(19.5, 27.6, () => stageFacingTemple(x, 17.6, 20.6, 26.2, 28.6));
  for (let k = 0; k < 12; k++) { const i = 17.8 + (k % 4) * .75, j = 24.8 + Math.floor(k / 4) * .45; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], false)); }   // 看戲的人：站在戲台跟廟中間
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 5) * .8), j = 25 + hash(5, k) * 5.4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 5 === 0)); }
  firecrackers(x, AX - 1.1, AX + 1.1, 24.7, 25.3);
  fairDraw(items);
  if (NIGHT) ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [26.2, 28.2].forEach(j => lanternString(x, AX - 2.6, AX + 2.6, j, 32));
  return null;
}
fairExtra.plaza = function (x) {   // 廟埕裡：令旗夾著天公爐、鑼鼓、千里眼順風耳、涼傘、神轎（停在牌樓和天公爐之間）
  const AX = 12, items = [], padd = (i, j, f) => items.push([i + j, f]);
  firecrackers(x, AX - 1.6, AX + 1.6, 17.8, 18.4);
  padd(AX - 1.2, 18.7, () => flagS(x, AX - 1.2, 18.7, [C.yellow[0], C.yellow[1]])); padd(AX + 1.2, 18.7, () => flagS(x, AX + 1.2, 18.7, [C.red[0], C.red[1]]));
  // 斜看時牌樓正後方會被擋住 → 陣頭靠龍邊一點排成一列（i 比中軸大 1～1.5 格），整隊露在牌樓右邊
  padd(12.9, 19.7, () => drumCart(x, 12.6, 19.7));
  padd(13.2, 20.3, () => godPuppet(x, 13.2, 20.3, ['#7fc8a8', '#3f8f7a'], FAIR_COL[0]));
  padd(13.6, 20.8, () => godPuppet(x, 13.6, 20.8, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  padd(13.9, 21.3, () => umbrellaS(x, 13.9, 21.3)); padd(14.3, 21.9, () => sedanS(x, 14.3, 21.9));
  for (let k = 0; k < 18; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? 15.1 + hash(k, 13) * .7 : AX - 1.2 - hash(k, 13) * 2.4, j = 19.2 + hash(13, k) * 4.0; padd(i, j, () => personS(x, i, j, FAIR_PEO[(k + 3) % 6], k % 3 === 0)); }
  fairDraw(items);
};
fairExtra.avoid = [[19.1, 26.6, 3], [7.6, 27.6, 2.4], [15.4, 27.4, 1.8]];
// ---- 廟會・參：攤販往外退、中間留走道；陣頭只有令旗、鑼鼓、涼傘、神轎（千里眼順風耳留給活菩薩）----
function fairLv3(x) {
  const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 4.6, 21.6], [AX - 4.6, 23.0], [AX + 3.0, 20.4], [AX + 3.0, 21.9], [AX + 3.0, 23.3]].forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [FAIR_COL[0], FAIR_COL[2], FAIR_COL[1], FAIR_COL[0], FAIR_COL[2]][k], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .7, 20.4, () => flagS(x, AX - .7, 20.4, [C.yellow[0], C.yellow[1]])); add(AX + .7, 20.4, () => flagS(x, AX + .7, 20.4, [C.red[0], C.red[1]]));
  add(AX, 21.3, () => drumCart(x, AX - .3, 21.3)); add(AX, 22.3, () => umbrellaS(x, AX, 22.3)); add(AX, 23.2, () => sedanS(x, AX, 23.2));
  for (let k = 0; k < 24; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 31) * 1.0), j = 20.2 + hash(31, k) * 4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  fairDraw(it);
  if (NIGHT) [[AX - 4.6, 21.6], [AX - 4.6, 23.0], [AX + 3.0, 20.4], [AX + 3.0, 21.9], [AX + 3.0, 23.3]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [21.4, 23.4].forEach(j => lanternString(x, AX - 2.4, AX + 2.4, j, 30));
}
fairLv3.avoid = [[5.6, 22.3, 2], [14.2, 21.9, 2]];
// ---- 廟會・貳：神轎旁邊的攤改紅、綠（審稿：金頂跟黃條紋混在一起）----
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX - 3.8, 13.0, FAIR_COL[1]], [AX - 3.8, 14.4, FAIR_COL[0]], [AX + 2.2, 13.0, FAIR_COL[2]], [AX + 2.2, 14.4, FAIR_COL[0]]].forEach(([i, j, c], k) => add(i + .7, j + .5, () => stallS(x, i, j, c, k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 18; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.3 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firecrackers(x, AX - 1.2, AX + 1.2, 11.9, 12.6);
  fairDraw(it);
  if (NIGHT) [[AX - 3.8, 13.0], [AX - 3.8, 14.4], [AX + 2.2, 13.0], [AX + 2.2, 14.4]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [13.4].forEach(j => lanternString(x, AX - 2.2, AX + 2.2, j, 28));
}
fairLv2.avoid = [[4.6, 13.9, 1.9], [12.3, 13.9, 1.9]];
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.3, 5.7, () => stallS(x, 6.6, 5.2, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(6.9, 6.3, () => flagS(x, 6.9, 6.3, [C.red[0], C.red[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.3, 6.9], [4.0, 7.1], [5.6, 7.3], [3.2, 7.3]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firecrackers(x, 4.3, 5.7, 6.0, 7.4);
  fairDraw(it);
  if (NIGHT) { const [u, v] = at(7.3, 6.35, 10); R(x, u, v, 2, 2, EM('lamp')); }
}
fairLv1.avoid = [];

// ===== 第七輪（2026-12-02 三位審稿：廟本身可以定稿，只修廟會）=====
// 鞭炮：一小片地上的紅紙屑（約 10×5 顆、三階紅），只留兩三顆火花；晚上跟著夜色變暗紅，只留一顆火花亮
function firePatch(x, i, j) {
  const [u, v] = at(i, j);
  for (let yy = -2; yy <= 2; yy++) for (let xx = -5; xx <= 5; xx++) { if (Math.abs(xx) / 5 + Math.abs(yy) / 2.5 > 1) continue; const n = hash(u + xx, v + yy); if (n < .25) continue; P(x, u + xx, v + yy, n > .8 ? C.red[0] : n > .5 ? C.red[1] : C.red[2]); }
  [[-7, 1], [6, -1], [3, 3]].forEach(([a, b]) => P(x, u + a, v + b, C.red[1]));
  x.save(); x.globalAlpha = .45; x.fillStyle = '#efe9e0'; x.fillRect(u - 2, v - 5, 4, 2); x.fillRect(u - 1, v - 7, 3, 2); x.restore();
  P(x, u + 2, v - 3, NIGHT ? EM('redsmall') : '#ffe27a'); if (!NIGHT) P(x, u - 3, v - 2, '#fff3b0');
}
function firecrackers() {}   // 舊的「亂撒紅線」不用了
// 戲台：再往海邊退、離福德祠兩格以上；台口那一端加一塊比屋脊高的「彩牌」（紅底金框，晚上亮），看不到台口也認得出前面朝廟；演員側身朝廟
function performerL(x, i, j, z, robe, hat) { const [u, v] = at(i, j, z); R(x, u - 2, v - 8, 5, 7, robe[1]); R(x, u + 2, v - 8, 1, 7, robe[0]); R(x, u - 4, v - 7, 2, 1, '#f6f0e0'); R(x, u - 1, v - 11, 3, 3, '#f6e2cf'); P(x, u - 1, v - 10, C.red[1]); P(x, u - 1, v - 11, '#2c2c2c'); R(x, u - 2, v - 13, 5, 2, hat); P(x, u - 2, v - 15, hat); P(x, u - 3, v - 16, hat); }
function stageFacingTemple(x, i0, i1, j0, j1) {
  plinth(x, i0, i1, j0, j1, 8);
  faceS(x, i1 - .05, j0 + .1, j1 - .1, 8, 30, EM('stage', '#3d2a24'));
  topQ(x, i0 + .2, i1 - .2, j0 + .2, j1 - .2, 8.01, '#a8423a');
  performerL(x, i1 - .5, j0 + 1.0, 8, [C.yellow[0], C.yellow[1]], C.red[1]); performerL(x, i1 - .4, j0 + 1.7, 8, ['#9fc4e0', '#4f7fa8'], '#2c2c2c');
  faceF(x, i0 + .05, i1 - .05, j1 - .1, 8, 30, '#6a2a24'); for (let i = i0 + .3; i < i1 - .2; i += .5) lineI(x, [i, j1 - .09, 10], [i, j1 - .09, 28], '#8a3a30');
  [[i0, j1], [i1 - .15, j1], [i1 - .15, j0 + .1]].forEach(([a, b]) => { faceF(x, a, a + .15, b, 8, 32, C.red[1]); faceS(x, a + .15, b - .15, b, 8, 32, dark(C.red[1])); });
  // 彩牌：立在台口那一端（j0），比屋脊高；先畫，屋頂會蓋住下半截
  const bi0 = i0 + .25, bi1 = i1 - .25;
  faceF(x, bi0, bi1, j0, 30, 62, C.nail[2]); faceF(x, bi0 + .12, bi1 - .12, j0 + .005, 33, 59, '#9a2a24'); faceS(x, bi1, j0 - .12, j0, 30, 62, dark(C.nail[2]));
  for (let i = bi0 + .2; i < bi1 - .1; i += .3) { const [u, v] = iso(i, j0 + .01, 60); P(x, Math.round(u), Math.round(v), EM('redsmall', C.nail[0])); }
  for (let z = 36; z < 58; z += 4) [bi0 + .06, bi1 - .06].forEach(i => { const [u, v] = iso(i, j0 + .01, z); P(x, Math.round(u), Math.round(v), EM('redsmall', C.nail[0])); });
  faceS(x, i1, j0, j1, 30, 34, C.blue[2]); for (let j = j0 + .2; j < j1; j += .4) { const [u, v] = iso(i1, j, 32); P(x, u, v, C.nail[1]); }
  faceF(x, i0, i1, j1, 30, 34, C.blue[1]); for (let i = i0 + .2; i < i1; i += .4) { const [u, v] = iso(i, j1, 32); P(x, u, v, C.nail[1]); }
  roof(x, i0, i1, j0, j1, 34, 46, C.tile, { sheng: 2, gold: true, wallShadow: false });
}
function fairExtra(x) {
  const AX = 12, RED = FAIR_COL[0], YEL = FAIR_COL[1], GRN = FAIR_COL[2], items = [], add = (i, j, f) => items.push([i + j, f]);
  const ST = [[AX - 4.4, 25.4], [AX - 4.4, 26.9], [AX - 4.4, 28.4], [AX - 4.4, 29.8], [AX + 2.7, 25.4], [AX + 2.7, 27.4], [AX + 2.7, 29.4]];
  ST.forEach(([i, j], k) => add(i + .7, j + .5, () => stallS(x, i, j, [RED, GRN, YEL][k % 3], k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(4.2, 27.2, () => stageFacingTemple(x, 2.8, 5.6, 26.2, 28.4));   // 最後一輪：戲台搬到牌樓外虎邊的空草地，離福德祠很遠，台口照樣朝廟
  for (let k = 0; k < 10; k++) { const i = 3.0 + (k % 5) * .55, j = 24.7 + Math.floor(k / 5) * .5; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], false)); }   // 看戲的人：站在台口前面（戲台和廟中間）
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.5 + hash(k, 5) * .8), j = 25 + hash(5, k) * 5.4; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 5 === 0)); }
  fairDraw(items);
  if (NIGHT) ST.forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  [26.2, 28.2].forEach(j => lanternString(x, AX - 2.6, AX + 2.6, j, 32));
  return null;
}
fairExtra.plaza = function (x) {   // 陣頭在天公爐前橫過廟埕、往龍門走（龍進虎出）：頭（令旗）在龍邊、神轎壓隊；橫著排在斜看時會一個一個分開，不會疊成一坨
  const AX = 12, items = [], padd = (i, j, f) => items.push([i + j, f]);
  firePatch(x, 16.4, 18.9);
  padd(17.4, 19.8, () => { flagS(x, 17.2, 19.7, [C.yellow[0], C.yellow[1]]); flagS(x, 17.7, 20.0, [C.red[0], C.red[1]]); });
  padd(16.4, 20.0, () => drumCart(x, 16.1, 20.0));
  padd(15.4, 20.2, () => godPuppet(x, 15.4, 20.2, ['#7fc8a8', '#3f8f7a'], FAIR_COL[0]));
  padd(14.5, 20.4, () => godPuppet(x, 14.5, 20.4, ['#f08a6a', '#c2493a'], ['#9fc4e0', '#4f7fa8', '#355d80']));
  padd(13.6, 20.6, () => umbrellaS(x, 13.6, 20.6)); padd(12.7, 20.8, () => sedanS(x, 12.7, 20.8));
  for (let k = 0; k < 16; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? 13.0 + hash(k, 13) * 3.8 : AX - 1.6 - hash(k, 13) * 2.2, j = side > 0 ? 18.7 + hash(13, k) * .6 : 19.2 + hash(13, k) * 4.0; padd(i, j, () => personS(x, i, j, FAIR_PEO[(k + 3) % 6], k % 3 === 0)); }
  fairDraw(items);
};
fairExtra.avoid = [[4.2, 26.6, 3.2], [7.6, 27.6, 2.4], [15.4, 27.4, 1.8]];
fairExtra.noPostsR = true;
// 參：鞭炮紙一小片在牌樓裡的中軸上
const _fairLv3 = fairLv3; fairLv3 = function (x) { _fairLv3(x); }; fairLv3.avoid = _fairLv3.avoid;
fairLv3.plaza = function (x) { const AX = 10.5, it = [], add = (i, j, f) => it.push([i + j, f]); firePatch(x, AX, 18.4); for (let k = 0; k < 12; k++) { const side = k % 2 ? 1 : -1, i = side > 0 ? AX + 1.2 + hash(k, 41) * .6 : AX - 1.5 - hash(k, 41) * 1.1, j = side > 0 ? 16.4 + hash(41, k) * 1.4 : 15.6 + hash(41, k) * 3.6; add(i, j, () => personS(x, i, j, FAIR_PEO[(k + 2) % 6], k % 3 === 0)); } fairDraw(it); };
// 貳：攤販全部移到龍邊（不擋金爐口和三川殿之間），神轎旁邊沒有黃色
function fairLv2(x) {
  const AX = 8.5, it = [], add = (i, j, f) => it.push([i + j, f]);
  [[AX + 2.0, 12.8, FAIR_COL[0]], [AX + 2.0, 14.2, FAIR_COL[2]], [AX + 3.5, 13.5, FAIR_COL[0]]].forEach(([i, j, c], k) => add(i + .7, j + .5, () => stallS(x, i, j, c, k % 2 ? ['#9fc46a', '#f0d2b4', '#c9a24a'] : ['#f2c14e', '#e46a5c', '#fbf6ea'])));
  add(AX - .6, 13.0, () => flagS(x, AX - .6, 13.0, [C.yellow[0], C.yellow[1]])); add(AX + .6, 13.0, () => flagS(x, AX + .6, 13.0, [C.red[0], C.red[1]]));
  add(AX, 13.7, () => drumCart(x, AX - .3, 13.7)); add(AX, 14.4, () => umbrellaS(x, AX, 14.4)); add(AX, 15.1, () => sedanS(x, AX, 15.1));
  for (let k = 0; k < 16; k++) { const side = k % 2 ? 1 : -1, i = AX + side * (1.3 + hash(k, 21) * .6), j = 12.8 + hash(21, k) * 2.8; add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 4 === 0)); }
  firePatch(x, AX, 12.0);
  fairDraw(it);
  if (NIGHT) [[AX + 2.0, 12.8], [AX + 2.0, 14.2], [AX + 3.5, 13.5]].forEach(([i, j]) => { const [u, v] = at(i + .7, j + 1.15, 10); R(x, u, v, 2, 2, EM('lamp')); });
  lanternString(x, AX - 2.2, AX + 2.2, 13.4, 28);
}
fairLv2.avoid = [[11.2, 13.9, 2.4]];
// 壹：小攤往外移半格，不壓在祠門前
function fairLv1(x) {
  const it = [], add = (i, j, f) => it.push([i + j, f]);
  add(7.7, 6.1, () => stallS(x, 7.0, 5.6, FAIR_COL[0], ['#f2c14e', '#e46a5c', '#fbf6ea']));
  add(6.6, 6.9, () => flagS(x, 6.6, 6.9, [C.red[0], C.red[1]], 24));
  [[3.4, 5.5], [5.9, 5.9], [2.6, 6.6], [6.0, 7.3], [4.0, 7.1], [3.2, 7.3]].forEach(([i, j], k) => add(i, j, () => personS(x, i, j, FAIR_PEO[k % 6], k % 3 === 0)));
  firePatch(x, 5, 6.6);
  fairDraw(it);
  if (NIGHT) { const [u, v] = at(7.7, 6.75, 10); R(x, u, v, 2, 2, EM('lamp')); }
}
fairLv1.avoid = [];
