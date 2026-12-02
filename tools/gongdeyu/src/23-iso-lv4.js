// ===== 前三階・第四輪（2026-12-02 三位審稿）：夜景改成 render()、配件換新、第二階正殿放大加廂房、第三階天井放寬 =====
function nightLamp(X, i, j, z, r, col) { const [u, v] = at(i, j, z); glow(X, u, v, r, col); }
// ---- 壹・善信：老榕樹下的土地公祠（島 9 × 8）----
function isoLv1(id, night) { render(id, night, (x, W, H) => {
  const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); woodBridgeIso(x, 6, 7);
  pathIso(x, [[.2, 6.5], [3.5, 6.5], [5, 5.6], [5, 4.6]]);
  treeS(x, 2.2, 1.8, 40, 26, 22, true);
  juniperS(x, 7.6, 1.6);
  plinth(x, 3.3, 6.7, 2.3, 4.2, 3);
  wallBox(x, 3.5, 6.5, 2.5, 4, 3, 21, { doors: [[4.6, .8, 13]], beam: true, sideWin: true });
  [[4.3, 4.02], [5.6, 4.02]].forEach(([i, j]) => { faceF(x, i, i + .18, j, 6, 16, C.red[1]); const [u, v] = at(i + .09, j, 12); P(x, u, v, C.nail[1]); });
  roof(x, 3.5, 6.5, 2.5, 4, 21, 32, C.tile, { sheng: 2, xie: false, main: true });
  { const [u, v] = at(5, 3.25, 32); R(x, u - 1, v - 7, 3, 3, C.nail[1]); P(x, u - 1, v - 7, C.nail[0]); }
  const FIVE5 = [3.8, 4.4, 5, 5.6, 6.2]; FIVE5.forEach(i => { const [u, v] = at(i, 4.35, 19); R(x, u - 1, v, 3, 4, C.red[1]); P(x, u, v + 4, C.nail[1]); });
  { const [u, v] = at(5, 4.9); R(x, u - 5, v, 12, 1, SH); R(x, u - 6, v - 7, 12, 2, '#7c5230'); R(x, u - 5, v - 5, 1, 5, '#5e3c22'); R(x, u + 4, v - 5, 1, 5, '#5e3c22'); [[-3, '#e46a5c'], [0, '#f2c14e'], [3, '#9fc46a']].forEach(([a, c]) => P(x, u + a, v - 8, c)); }
  { const [u, v] = at(5, 5.4); R(x, u - 2, v, 6, 1, SH); R(x, u - 2, v - 5, 5, 4, C.bronze[1]); P(x, u - 2, v - 5, C.bronze[0]); puffs(x, u, v - 8, 2); }
  furnaceS(x, 1.5, 2.2, 4.6, 5.3, 22);
  incensePeople(x, [[4.4, 5.8, '#7d8f5c', true]]);
  return X => {
    const LC = ['#ff8a4c', '#ff9aae', '#fff3c8', '#ffc94a', '#dff0ff']; FIVE5.forEach((i, k) => { const [u, v] = at(i, 4.35, 19); R(X, u, v + 1, 1, 2, LC[k]); nightLamp(X, i, 4.35, 17, 4, LC[k]); });
    latticeDoor(X, 4.6, .8, 4, 3, 13); nightLamp(X, 5, 4.1, 9, 6, '#fff3c8'); nightLamp(X, 5, 5.4, 5, 3, '#ff9a3c'); nightLamp(X, 1.85, 5.3, 4, 3, '#ff8a3c');
  };
}); }
// ---- 貳・功德主：單殿小廟（島 17 × 16）。審稿：跟第一階差太少 → 殿身加寬加深、兩側加廂房、拜亭、龍陛 ----
function isoLv2(id, night) { render(id, night, (x, W, H) => {
  const BI = 17, BJ = 16; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'sand', [8.5, BJ]); woodBridgeIso(x, 12, 13);
  const BLOCK = [3, 3, 14, 13]; pathIso(x, [[.2, 12.5], [8.5, 12.5]]); wideAxis(x, 8.5, 13, BJ - .2, .6);
  const TREES = gardenTrees(BI, BJ, BLOCK, 17, [[8.5, 12.5, 1.6], [8.5, 14.5, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 3; JB = 3; topQ(x, 0, 11, 0, 10, .005, '#9bb070');
  treeS(x, 1.0, 1.0, 40, 22, 18, false); juniperS(x, 9.8, .6); juniperS(x, 10.4, 1.4);
  pavingIso(x, .8, 10.2, 5.6, 9.4); topQ(x, 4.8, 6.2, 5.6, 9.6, .02, '#efe9de');
  wallBox(x, .6, 2.2, 1.6, 5.4, 0, 18, { win: true }); roofJ(x, .6, 2.2, 1.6, 5.4, 18, 28);   // 虎邊廂房
  plinth(x, 2.4, 8.6, 1.4, 4.9, 5);
  wallBox(x, 2.8, 8.2, 1.7, 4.5, 5, 36, { doors: [[4.9, 1.2, 23, true], [3.5, .9, 19], [6.6, .9, 19]], pillars: [4.6, 6.4, 3.2, 7.8], plaque: [5, 1], beam: true, sideWin: true });
  roof(x, 2.8, 8.2, 1.7, 4.5, 36, 54, C.tile, { sheng: 3, rows: 4, gold: true, main: true });
  { const [u, v] = at(5.5, 3.1, 54); R(x, u - 1, v - 10, 3, 6, C.nail[1]); P(x, u, v - 11, C.nail[0]); dragonM(x, u - 14, v - 5, 11, 1); dragonM(x, u + 14, v - 5, 11, -1); }
  wallBox(x, 8.8, 10.4, 1.6, 5.4, 0, 18, { win: true, sideWin: true }); roofJ(x, 8.8, 10.4, 1.6, 5.4, 18, 28);   // 龍邊廂房
  steps(x, 4.8, 6.2, 4.9, 3, 5, true);
  baiting(x, 4.5, 6.5, 5.0, 5.9, 0, 26, C.tile);
  lionS(x, 4.2, 6.6, false); lionS(x, 6.8, 6.6, true);
  ludingS(x, 5.5, 7.6);
  furnaceS(x, 1.3, 2.0, 7.0, 7.7, 26);
  fudeShrine(x, 8.8, 10.0, 6.9, 8.0, 13);
  [[1.4, 9], [9.6, 9]].forEach(([i, j]) => postS(x, i, j));
  incensePeople(x, [[5.0, 8.4, '#5f7fa3', true], [6.6, 8.7, '#b07a52', true], [3.4, 8.9, '#a86a6a', false]]);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t));
  return X => {
    IOFF = 3; JB = 3;
    latticeDoor(X, 4.9, 1.2, 4.5, 5, 23); nightLamp(X, 5.5, 4.6, 12, 8, '#fff3c8');                       // 光明：正殿
    faceF(X, .9, 1.4, 5.41, 7, 12, '#ff9a5c'); nightLamp(X, 1.2, 5.4, 10, 5, '#ff8a4c');                   // 太歲：虎邊廂房的窗
    faceF(X, 9.1, 9.6, 5.41, 7, 12, '#e8f4ff'); nightLamp(X, 9.4, 5.4, 10, 5, '#dff0ff');                  // 文昌：龍邊廂房的窗
    { const [u, v] = at(1, 1, 26); for (let k = -6; k <= 6; k++) P(X, u + k, v + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(X, u, v, 6, '#ff9aae'); }   // 月老：樹上的紅線
    faceF(X, 9.25, 9.55, 8.01, 0, 9, '#ffd970'); nightLamp(X, 9.4, 8, 5, 5, '#ffc94a');                     // 財神：福德祠
    [[1.4, 9], [9.6, 9]].forEach(([i, j]) => { const [u, v] = at(i, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    nightLamp(X, 5.5, 7.6, 17, 5, '#ff9a3c'); nightLamp(X, 1.65, 7.7, 4, 3, '#ff8a3c');
    IOFF = 0; JB = 0;
  };
}); }
// ---- 參・大護法：三川殿＋正殿、鐘鼓樓（島 21 × 22）。審稿：天井太窄 → 三川殿以前整排往前 2.2 格；屋頂坡度放緩 ----
function isoLv3(id, night) { render(id, night, (x, W, H) => {
  const BI = 21, BJ = 22; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'coral', [10.5, BJ]); woodBridgeIso(x, 17.5, 18.5);
  const BLOCK = [4, 3, 17, 18.2]; pathIso(x, [[.2, 18], [9.6, 18]]); wideAxis(x, 10.5, BLOCK[3], BJ - .2, .8);
  const TREES = gardenTrees(BI, BJ, BLOCK, 23, [[10.5, 18, 1.8], [10.5, 20, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 4; JB = 3; const DJ = 2.2; JOFF = 0;
  topQ(x, 0, 13, 0, 13 + DJ, .005, '#9bb070');
  for (let k = 0; k < 5; k++) { const [u, v] = iso(1.4 + k * 2.6, .1, 34 + (k % 2) * 6); canopy(x, u, v, 13, 11, LEAF); }
  pavingIso(x, 2, 11, 5.2, 7.6 + DJ, '#e4ddd0');
  wallBox(x, .6, 1.8, 1.6, 8 + DJ, 0, 20, { win: true }); roofJ(x, .6, 1.8, 1.6, 8 + DJ, 20, 30);
  wallBox(x, 11.2, 12.4, 1.6, 8 + DJ, 0, 20, { win: true, sideWin: true }); roofJ(x, 11.2, 12.4, 1.6, 8 + DJ, 20, 30);
  // 正殿
  plinth(x, 3.2, 9.8, 1.4, 4.4, 6);
  wallBox(x, 3.6, 9.4, 1.8, 4, 6, 42, { doors: [[5.9, 1.2, 26, true], [4.4, .9, 22, true], [7.7, .9, 22, true]], pillars: [5.6, 7.4, 4.2, 8.8], plaque: [6, 1], beam: true, sideWin: true });
  roof(x, 3.6, 9.4, 1.8, 4, 42, 64, C.tile, { sheng: 4, rows: 5, gold: true, main: true });
  { const [u, v] = at(6.5, 2.9, 64); pagodaS(x, u, v - 4); dragonM(x, u - 20, v - 5, 15, 1); dragonM(x, u + 20, v - 5, 15, -1); }
  steps(x, 5.8, 7.2, 4.4, 3, 6, true);
  baiting(x, 5.4, 7.6, 4.6, 5.6, 0, 30, C.tile);
  { const [u, v] = at(6.5, 6.6); R(x, u - 3, v - 6, 7, 5, C.bronze[1]); R(x, u - 3, v - 6, 7, 1, C.bronze[0]); R(x, u - 4, v - 1, 9, 2, C.stone[1]); puffs(x, u - 1, v - 9, 2); }
  treeS(x, 2.6, 6.6, 18, 8, 6, false); treeS(x, 10.4, 6.6, 18, 8, 6, false);
  JOFF = DJ;
  towerS(x, 0, 1.4, 7.8, 9.2, false);
  plinth(x, 1.6, 11.4, 7.6, 9.6, 4);
  wallBox(x, 1.8, 11.2, 7.8, 9.4, 4, 34, { doors: [[5.9, 1.2, 24, true], [4.3, .9, 20, true], [7.8, .9, 20, true]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true, sideWin: true });
  roof(x, 1.8, 4.9, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true }); roof(x, 8.1, 11.2, 7.8, 9.4, 34, 50, C.tile, { sheng: 2, gold: true, dim: true });
  wallBox(x, 4.8, 8.2, 8, 9.2, 34, 40, { brick: false }); faceF(x, 4.8, 8.2, 9.2, 34, 40, C.ridge[1]);
  roof(x, 4.8, 8.2, 7.8, 9.4, 40, 58, C.tile, { sheng: 3, gold: true, main: true });
  { const [u, v] = at(6.5, 8.6, 58); pearlS(x, u, v - 6); dragonS(x, u - 15, v - 5, 11, 1); dragonS(x, u + 15, v - 5, 11, -1); }
  steps(x, 5.6, 7.4, 9.6, 3, 4, true);
  const LANT3 = [3.2, 5.0, 6.5, 8.0, 9.8]; LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); });
  towerS(x, 11.6, 13, 7.8, 9.2, true);
  treeS(x, .2, 10.6, 26, 12, 10, false); { const [u, v] = at(.2, 10.6, 26); for (let k = -7; k <= 7; k++) P(x, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), C.shu); }   // 姻緣樹
  lionS(x, 5.1, 10.2, false); lionS(x, 8, 10.2, true);
  ludingS(x, 6.5, 11);
  furnaceS(x, 1.8, 2.6, 11, 11.8, 30);
  fudeShrine(x, 10.4, 11.8, 10.6, 11.8, 15);
  [[1, 9.9], [12, 9.9], [1, 12.2], [12, 12.2]].forEach(([i, j]) => postS(x, i, j));
  incensePeople(x, [[5.9, 11.9, '#5f7fa3', true], [7.6, 12.1, '#b07a52', true], [9.2, 11.2, '#7d8f5c', false], [4.4, 12.4, '#a86a6a', true], [3.6, 11.0, '#c9a24a', false]]);
  paifangS(x, 4.2, 8.8, 13.0);
  IOFF = 0; JB = 0; JOFF = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); frontPosts(x, 10.5, BLOCK[3], BJ - .6);
  return X => {
    IOFF = 4; JB = 3; JOFF = DJ;
    LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(X, u - 1, v + 1, 2, 4, '#ffd27a'); glow(X, u, v + 3, 6, '#ffd27a'); });
    latticeDoor(X, 5.9, 1.2, 9.4, 4, 24); nightLamp(X, 6.5, 9.5, 14, 8, '#fff3c8');
    JOFF = 0; latticeDoor(X, 5.9, 1.2, 4, 6, 26); nightLamp(X, 6.5, 4.1, 18, 9, '#fff3c8');   // 光明：正殿
    faceF(X, .8, 1.3, 8.01 + DJ, 7, 13, '#ff9a5c'); nightLamp(X, 1.1, 8 + DJ, 10, 5, '#ff8a4c');      // 太歲：虎邊護室
    faceF(X, 11.4, 11.9, 8.01 + DJ, 7, 13, '#e8f4ff'); nightLamp(X, 11.7, 8 + DJ, 10, 5, '#dff0ff');  // 文昌：龍邊護室
    JOFF = DJ; { const [u, v] = at(.2, 10.6, 26); for (let k = -7; k <= 7; k++) P(X, u + k, v - 6 + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(X, u, v - 6, 6, '#ff9aae'); }   // 月老
    faceF(X, 10.95, 11.25, 11.81, 0, 11, '#ffd970'); nightLamp(X, 11.1, 11.8, 6, 5, '#ffc94a');      // 財神
    [[1, 9.9], [12, 9.9], [1, 12.2], [12, 12.2]].forEach(([i, j]) => { const [u, v] = at(i, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
    nightLamp(X, 6.5, 11, 17, 5, '#ff9a3c'); nightLamp(X, 2.2, 11.8, 4, 3, '#ff8a3c');
    IOFF = 0; JB = 0; JOFF = 0; for (let j = BLOCK[3] + .6; j < BJ - .6; j += 1.4) [9.2, 11.8].forEach(a => { const [u, v] = at(a, j); R(X, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(X, u, v - 18, 5, '#f6cd72'); });
  };
}); }
