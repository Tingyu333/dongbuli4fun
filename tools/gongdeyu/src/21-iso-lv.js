// ===== 功德嶼・前三階的 2.5D（2026-12-02 使用者：「這個可以，其他等級的我也想看」）=====
// 跟活菩薩同一張畫布（420 × 340）、同一個比例，島放在同一個中心：一階一階看得出廟和島在長大
function centerOn(Iw, Jd) { OX = Math.round(300 - (Iw - Jd) * 6); OY = Math.round(262 - (Iw + Jd) * 3); JOFF = 0; IOFF = 0; JB = 0; }
// 大島（第二階以後）：周圍留空地，前面中軸 stairs 有石階下海；kind：'sand' 沙土、'coral' 前面咕咾石、'stone' 前面石堤
function bigIsland(x, Iw, Jd, kind, stairs) {
  const fr = kind === 'stone' ? C.stone : kind === 'coral' ? C.coral : ['#d8c18b', '#c4ab74', '#a68f5c'], sd = kind === 'sand' ? ['#c9b07a', '#b39a64', '#957e4e'] : C.coral;
  faceF(x, 0, Iw, Jd, -16, 0, fr[1]); faceS(x, Iw, 0, Jd, -16, 0, sd[2]);
  if (kind === 'stone') { for (let z = -14; z < 0; z += 4) lineI(x, [0, Jd, z], [Iw, Jd, z], C.stone[3]); faceF(x, 0, Iw, Jd, -2, 0, C.stone[0]); }
  for (let k = 0; k < (Iw + Jd) * 14; k++) { const i = hash(k, 3) * Iw, z = -hash(3, k) * 15; const [u, v] = iso(i, Jd, z); P(x, u, v, kind === 'sand' ? fr[0] : fr[2]); const j = hash(k, 9) * Jd; const [u2, v2] = iso(Iw, j, z); P(x, u2, v2, sd[1]); }
  topQ(x, 0, Iw, 0, Jd, 0, K.g1); for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  if (kind !== 'stone') { topQ(x, 0, Iw, Jd - .6, Jd, .01, K.sand); topQ(x, Iw - .6, Iw, 0, Jd, .01, K.sand); }
  else { for (let i = 0; i < Iw; i += .25) { if (Math.abs(i - stairs[0]) < 1.1) continue; const [u, v] = iso(i, Jd - .05, 0); R(x, u, v - 4, 3, 1, C.stone[0]); if (Math.round(i * 4) % 2 === 0) R(x, u, v - 5, 2, 5, C.stone[1]); } }
  const [si] = stairs; for (let k = 0; k < 4; k++) { faceF(x, si - 1, si + 1, Jd + k * .3 + .3, -4 - k * 4, -k * 4, k % 2 ? fr[2] : fr[1]); topQ(x, si - 1, si + 1, Jd + k * .3, Jd + k * .3 + .3, -k * 4, fr[0]); }
  for (let k = 0; k < (Iw + Jd) * 3; k++) { const t = k / ((Iw + Jd) * 3); const [u, v] = t < Iw / (Iw + Jd) ? iso(t * (Iw + Jd), Jd, -16) : iso(Iw, (t * (Iw + Jd) - Iw), -16); P(x, u, v + 1, '#f4fcfa'); P(x, u + 2, v + 2, '#f4fcfa'); }
}
// 島上的庭園樹：在廟（BLOCK）以外的空地撒，避開路（avoid：[i, j, 半徑]）；種類輪流：榕、雞蛋花、龍柏、一般的樹
function gardenTrees(Iw, Jd, B, seed, avoid) {
  const out = [];
  for (let k = 0; k < 400 && out.length < Math.round(Iw * Jd / 14); k++) {
    const i = .8 + hash(k, seed) * (Iw - 1.6), j = .8 + hash(seed, k) * (Jd - 1.8);
    if (i > B[0] - .8 && i < B[2] + .8 && j > B[1] - .8 && j < B[3] + .8) continue;
    if (avoid.some(([a, b, r]) => Math.hypot(i - a, j - b) < r) || Math.abs(j - avoid[0][1]) < .9 || (Math.abs(i - avoid[1][0]) < 1.2 && j > B[3])) continue;
    if (out.some(([a, b]) => Math.hypot(i - a, j - b) < 1.7)) continue;
    out.push([i, j, ['tree', 'frangi', 'juniper', 'tree', 'banyan'][out.length % 5]]);
  }
  return out.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
}
function gardenTree(x, [i, j, k]) { if (k === 'frangi') frangiS(x, i, j); else if (k === 'juniper') juniperS(x, i, j); else if (k === 'banyan') treeS(x, i, j, 32, 15, 12, true); else treeS(x, i, j, 24, 10, 8, false); }
function frontPosts(x, i, j0, j1) { for (let j = j0 + .6; j < j1; j += 1.4) { postS(x, i - 1.3, j); postS(x, i + 1.3, j); } }
function frontPostsGlow(x, i, j0, j1) { for (let j = j0 + .6; j < j1; j += 1.4) [i - 1.3, i + 1.3].forEach(a => { const [u, v] = at(a, j); R(x, u - 2, v - 20, 5, 5, '#ffe9a8'); glow(x, u, v - 18, 6, '#f6cd72'); }); }
function skySea(x, W, H) { for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) { let c; if (b < 92) { const t = b / 92; c = t < .5 ? ((a + b) % 2 && t > .45 ? '#bfe3ec' : '#a9d8e8') : (t < .85 ? '#c9e9ef' : '#e2f3f2'); } else { const t = (b - 92) / (H - 92); c = t < .1 ? '#9ee6dc' : t < .35 ? ((a + b) % 2 && t < .14 ? '#9ee6dc' : '#5ec8d6') : t < .7 ? '#3fb0c9' : '#2b93b8'; if (hash(a, b) > .985) c = '#f4fcfa'; } P(x, a, b, c); } }
// 島：草地頂面＋側面（前兩階是沙土、第三階前面是咕咾石）
function slab(x, Iw, Jd, kind) {
  const front = kind === 'coral' ? C.coral : ['#d8c18b', '#c4ab74', '#a68f5c'], side = kind === 'coral' ? C.coral : ['#c9b07a', '#b39a64', '#957e4e'];
  faceF(x, 0, Iw, Jd, -14, 0, front[1]); faceS(x, Iw, 0, Jd, -14, 0, side[2]);
  for (let k = 0; k < Iw * Jd * 3; k++) { const i = hash(k, 3) * Iw, z = -hash(3, k) * 13; const [u, v] = iso(i, Jd, z); P(x, u, v, kind === 'coral' ? C.coral[2] : front[0]); const j = hash(k, 9) * Jd; const [u2, v2] = iso(Iw, j, z); P(x, u2, v2, kind === 'coral' ? C.coral[2] : side[1]); }
  topQ(x, 0, Iw, 0, Jd, 0, K.g1); for (let k = 0; k < Iw * Jd * 5; k++) { const i = hash(k, 7) * Iw, j = hash(7, k) * Jd; const [u, v] = iso(i, j); P(x, u, v, k % 3 ? K.g2 : K.g3); }
  // 沙灘一圈（前兩邊）
  topQ(x, 0, Iw, Jd - .5, Jd, .01, K.sand); topQ(x, Iw - .5, Iw, 0, Jd, .01, K.sand);
  for (let k = 0; k < (Iw + Jd) * 3; k++) { const t = k / ((Iw + Jd) * 3); const [u, v] = t < Iw / (Iw + Jd) ? iso(t * (Iw + Jd), Jd, -14) : iso(Iw, (t * (Iw + Jd) - Iw), -14); P(x, u, v + 1, '#f4fcfa'); P(x, u + 2, v + 2, '#f4fcfa'); }
}
function woodBridgeIso(x, j0, j1, wide) { qI(x, [[-4, j0, 0], [.2, j0, 0], [.2, j1, 0], [-4, j1, 0]], K.wood); for (let i = -4; i < .2; i += .35) lineI(x, [i, j0, .01], [i, j1, .01], K.wood2); faceF(x, -4, .2, j1, -3, 0, K.wood2); [[-3.6, j1], [-1.8, j1], [-3.6, j0], [-1.8, j0]].forEach(([i, j]) => { const [u, v] = at(i, j); R(x, u, v - 6, 2, 10, K.post); }); lineI(x, [-4, j1, 5], [.2, j1, 5], '#d9cba5'); }
function pavingIso(x, i0, i1, j0, j1, col = '#ddd5c7') { topQ(x, i0, i1, j0, j1, .01, col); for (let i = i0 + .5; i < i1; i += .5) lineI(x, [i, j0, .01], [i, j1, .01], C.stone[3]); for (let j = j0 + .5; j < j1; j += .5) lineI(x, [i0, j, .01], [i1, j, .01], C.stone[3]); }
function pathIso(x, pts) { for (let k = 0; k < pts.length - 1; k++) { const [a, b] = pts[k], [c, d] = pts[k + 1]; const n = Math.ceil(Math.hypot(c - a, d - b) / .35); for (let t = 0; t <= n; t++) { const i = a + (c - a) * t / n, j = b + (d - b) * t / n; topQ(x, i - .2, i + .2, j - .15, j + .15, .02, t % 2 ? '#d6cfc2' : C.stone[0]); } } }
function juniperS(x, i, j) { const [u, v] = at(i, j); R(x, u - 1, v - 4, 2, 4, '#6e4f33'); for (let k = 0; k < 9; k++) { const w = Math.round(3 + Math.sin(k / 8 * Math.PI) * 3); R(x, u - w, v - 6 - k * 2, w * 2, 2, k % 2 ? '#3d5f3a' : '#4e7347'); P(x, u - w, v - 6 - k * 2, '#6f9564'); } }
function frangiS(x, i, j) { treeS(x, i, j, 16, 8, 6, false); const [u, v] = at(i, j); [[-4, -14], [2, -16], [5, -12], [-1, -11], [-6, -10]].forEach(([a, b]) => { P(x, u + a, v + b, '#fbf6ea'); P(x, u + a + 1, v + b, '#f4d36b'); }); }
function nightOver(x, W, H) { x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#56679e'; x.fillRect(0, 0, W, H); x.restore(); }
const G2 = (x, i, j, z, r, col, k = 1) => { const [u, v] = iso(i, j, z); glow(x, u, v, r, col, k); };

// ---- 善信：老榕樹下的土地公祠（島 9 × 8）----
function isoLv1(id, night) {
  const { x, W, H } = make(id); const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); woodBridgeIso(x, 6, 7);
  pathIso(x, [[.2, 6.5], [3.5, 6.5], [5, 5.6], [5, 4.6]]);
  treeS(x, 2.2, 1.8, 40, 26, 22, true);   // 老榕（這一階的主角）
  juniperS(x, 7.6, 1.6);
  plinth(x, 3.3, 6.7, 2.3, 4.2, 3);
  wallBox(x, 3.5, 6.5, 2.5, 4, 3, 21, { doors: [[4.6, .8, 13]], beam: true });
  [[4.3, 4.02], [5.6, 4.02]].forEach(([i, j]) => { faceF(x, i, i + .18, j, 6, 16, C.red[1]); const [u, v] = at(i + .09, j, 12); P(x, u, v, C.nail[1]); });   // 對聯
  roof(x, 3.5, 6.5, 2.5, 4, 21, 33, C.tile, { sheng: 2, yanUp: 6, xie: false });
  { const [u, v] = at(5, 3.25, 33); R(x, u - 1, v - 5, 3, 3, C.nail[1]); P(x, u - 1, v - 5, C.nail[0]); }   // 脊中寶珠
  const FIVE5 = [3.8, 4.4, 5, 5.6, 6.2]; FIVE5.forEach(i => { const [u, v] = at(i, 4.35, 19); R(x, u - 1, v, 3, 4, C.red[1]); P(x, u, v + 4, C.nail[1]); });   // 簷下五顆小燈
  { const [u, v] = at(5, 4.9); R(x, u - 6, v - 7, 12, 2, '#7c5230'); R(x, u - 5, v - 5, 1, 5, '#5e3c22'); R(x, u + 4, v - 5, 1, 5, '#5e3c22'); [[-3, '#e46a5c'], [0, '#f2c14e'], [3, '#9fc46a']].forEach(([a, c]) => P(x, u + a, v - 8, c)); }   // 供桌、三顆水果
  { const [u, v] = at(5, 5.4); R(x, u - 2, v - 5, 5, 4, C.bronze[1]); P(x, u - 2, v - 5, C.bronze[0]); for (let k = 0; k < 9; k++) P(x, u + Math.round(Math.sin(k / 2)), v - 7 - k, 'rgba(240,236,228,.7)'); }   // 香爐
  furnaceS(x, 1.6, 2.4, 4.6, 5.4, 16);
  personS(x, 4.4, 5.8, '#7d8f5c', true);
  if (!night) return; nightOver(x, W, H);
  const LC = ['#ff8a4c', '#ff9aae', '#fff3c8', '#ffc94a', '#dff0ff']; FIVE5.forEach((i, k) => { const [u, v] = at(i, 4.35, 19); R(x, u, v + 1, 1, 2, LC[k]); G2(x, i, 4.35, 17, 6, LC[k]); });
  G2(x, 5, 4.05, 9, 8, '#fff3c8'); faceF(x, 4.6, 5.4, 4.02, 3, 16, '#ffe7a0'); G2(x, 5, 5.4, 4, 5, '#ff9a3c'); G2(x, 2, 5.4, 4, 4, '#ff8a3c');
}
// ---- 功德主：單殿小廟（島 11 × 10）----
function isoLv2(id, night) {
  const { x, W, H } = make(id); const BI = 17, BJ = 16; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'sand', [8.5, BJ]); woodBridgeIso(x, 12, 13);
  const BLOCK = [3, 3, 14, 13]; pathIso(x, [[.2, 12.5], [8.5, 12.5]]); pathIso(x, [[8.5, 13], [8.5, BJ - .3]]);
  const TREES = gardenTrees(BI, BJ, BLOCK, 17, [[8.5, 12.5, 1.6], [8.5, 14.5, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 3; JB = 3; topQ(x, 0, 11, 0, 10, .005, '#9bb070');
  treeS(x, 1.2, 1.4, 44, 26, 22, true); juniperS(x, 3, .6); juniperS(x, 8.6, .6); frangiS(x, 10, 3.4);
  pavingIso(x, 1.2, 9.8, 6, 9.2); topQ(x, 4.8, 6.2, 6, 9.5, .02, '#efe9de');
  plinth(x, 2.6, 8.4, 1.8, 4.8, 5); steps(x, 4.8, 6.2, 4.8, 3, 5);
  wallBox(x, 3, 8, 2, 4.5, 5, 34, { doors: [[4.9, 1.2, 22, true], [3.6, .8, 18], [6.6, .8, 18]], pillars: [4.6, 6.4], plaque: [5, 1], beam: true });
  roof(x, 3, 8, 2, 4.5, 34, 54, C.tile, { sheng: 3, yanUp: 8, rows: 4 });
  { const [u, v] = at(5.5, 3.25, 54); R(x, u - 1, v - 8, 3, 6, C.nail[1]); P(x, u, v - 9, C.nail[0]); dragonS(x, u - 12, v - 3, 9, 1); dragonS(x, u + 12, v - 3, 9, -1); }   // 葫蘆＋兩條小龍
  [[4.6, 5.9], [6.3, 5.9]].forEach(([i, j]) => faceF(x, i, i + .14, j, 5, 26, C.red[1])); roof(x, 4.4, 6.6, 4.6, 5.9, 26, 34, C.tile, { ov: .3, xie: false, yan: false, sheng: 1, rows: 2 });   // 拜亭（捲棚）
  lionS(x, 4.1, 6.4, false); lionS(x, 6.9, 6.4, true);
  ludingS(x, 5.5, 7.4);
  furnaceS(x, 1.4, 2.4, 6.8, 7.8, 20);
  wallBox(x, 8.6, 9.8, 6.8, 7.9, 0, 13, { doors: [[9, .5, 10]] }); roof(x, 8.6, 9.8, 6.8, 7.9, 13, 23, C.tile, { ov: .25, sheng: 1, yanUp: 5, xie: false }); [[8.8, 7.95], [9.6, 7.95]].forEach(([i, j]) => { const [u, v] = at(i, j, 11); R(x, u - 1, v, 3, 3, C.shu); });   // 福德祠（土地公遷位）
  [[1.6, 6.4], [9.4, 6.4], [1.6, 8.8], [9.4, 8.8]].forEach(([i, j]) => postS(x, i, j));
  personS(x, 5.0, 8.2, '#5f7fa3', true); personS(x, 7.2, 8.6, '#b07a52', false);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); IOFF = 3; JB = 3;
  if (!night) return; nightOver(x, W, H);
  faceF(x, 4.9, 6.1, 4.52, 5, 27, '#ffe7a0'); G2(x, 5.5, 4.6, 14, 14, '#fff3c8', 1.2);   // 光明：正殿
  G2(x, 3.4, 4.5, 24, 8, '#ff8a4c'); G2(x, 7.6, 4.5, 24, 8, '#dff0ff');                      // 太歲（左窗）、文昌（右窗）
  { const [u, v] = at(1.2, 1.4, 30); for (let k = -10; k <= 10; k++) P(x, u + k, v + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(x, u, v, 14, '#ff9aae'); }   // 月老：老榕綁紅線
  G2(x, 9.2, 7.95, 6, 10, '#ffc94a');                                                          // 財神：福德祠
  [[1.6, 6.4], [9.4, 6.4], [1.6, 8.8], [9.4, 8.8]].forEach(([i, j]) => { const [u, v] = at(i, j); glow(x, u, v - 18, 6, '#f6cd72'); });
  G2(x, 5.5, 7.4, 14, 7, '#ff9a3c'); G2(x, 1.9, 7.8, 6, 4, '#ff8a3c');
}
// ---- 大護法：三川殿＋正殿、鐘鼓樓（島 13 × 13）----
function isoLv3(id, night) {
  const { x, W, H } = make(id); const BI = 21, BJ = 20; skySea(x, W, H); centerOn(BI, BJ);
  bigIsland(x, BI, BJ, 'coral', [10.5, BJ]); woodBridgeIso(x, 15.3, 16.3);
  const BLOCK = [4, 3, 17, 16]; pathIso(x, [[.2, 15.8], [10.5, 15.8]]); pathIso(x, [[10.5, 16], [10.5, BJ - .3]]);
  const TREES = gardenTrees(BI, BJ, BLOCK, 23, [[10.5, 15.8, 1.8], [10.5, 18, 1.4]]);
  TREES.filter(t => !(t[0] > BLOCK[2] || t[1] > BLOCK[3])).forEach(t => gardenTree(x, t));
  IOFF = 4; JB = 3; topQ(x, 0, 13, 0, 13, .005, '#9bb070');
  for (let k = 0; k < 5; k++) treeS(x, 1.4 + k * 2.6, .5, 44 + (k % 2) * 8, 14, 11, false);   // 後山一排樹（有樹幹，不會浮在空中）
  treeS(x, .8, 9, 30, 16, 13, true);
  pavingIso(x, 2, 11, 5.2, 7.6, '#e4ddd0');   // 天井
  pavingIso(x, .8, 12.2, 9.2, 12.4); topQ(x, 5.8, 7.2, 9.2, 12.8, .02, '#efe9de');
  // 正殿
  plinth(x, 3.2, 9.8, 1.4, 4.4, 6); steps(x, 5.8, 7.2, 4.4, 3, 6);
  wallBox(x, 3.6, 9.4, 1.8, 4, 6, 42, { doors: [[5.9, 1.2, 26, true], [4.4, .9, 22], [7.7, .9, 22]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true });
  roof(x, 3.6, 9.4, 1.8, 4, 42, 70, C.tile, { sheng: 4, yanUp: 9, rows: 5, gold: true });
  { const [u, v] = at(6.5, 2.9, 70); pagodaS(x, u, v - 2); dragonS(x, u - 18, v - 4, 14, 1); dragonS(x, u + 18, v - 4, 14, -1); }   // 雙龍拜塔
  [[5.6, 5.4], [7.3, 5.4]].forEach(([i, j]) => faceF(x, i, i + .14, j, 6, 30, C.red[1])); roof(x, 5.4, 7.6, 4.2, 5.4, 30, 38, C.tile, { ov: .3, xie: false, yan: false, sheng: 1, rows: 2 });   // 拜亭
  // 兩側護廊
  wallBox(x, .6, 1.8, 1.6, 8, 0, 20, { win: true }); roofJ(x, .6, 1.8, 1.6, 8, 20, 30);
  wallBox(x, 11.2, 12.4, 1.6, 8, 0, 20, { win: true }); roofJ(x, 11.2, 12.4, 1.6, 8, 20, 30);
  towerS(x, 0, 1.4, 7.8, 9.2, false);   // 鼓樓（左）
  // 三川殿：中段抬高（單簷）
  plinth(x, 1.6, 11.4, 7.6, 9.6, 4); steps(x, 5.6, 7.4, 9.6, 3, 4);
  wallBox(x, 1.8, 11.2, 7.8, 9.4, 4, 34, { doors: [[5.9, 1.2, 24, true], [4.3, .9, 20, true], [7.8, .9, 20, true]], pillars: [5.6, 7.4], plaque: [6, 1], beam: true });
  roof(x, 1.8, 4.9, 7.8, 9.4, 34, 52, C.tile, { sheng: 2, yanUp: 7 }); roof(x, 8.1, 11.2, 7.8, 9.4, 34, 52, C.tile, { sheng: 2, yanUp: 7 });
  wallBox(x, 4.8, 8.2, 8, 9.2, 34, 40, {}); faceF(x, 4.8, 8.2, 9.2, 34, 40, C.ridge[1]);
  roof(x, 4.8, 8.2, 7.8, 9.4, 40, 62, C.tile, { sheng: 3, yanUp: 8, gold: true });
  { const [u, v] = at(6.5, 8.6, 62); pearlS(x, u, v - 5); dragonS(x, u - 14, v - 4, 11, 1); dragonS(x, u + 14, v - 4, 11, -1); }   // 雙龍搶珠
  const LANT3 = [3.2, 5.0, 6.5, 8.0, 9.8]; LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 2, v, 4, 6, C.red[1]); R(x, u - 2, v, 4, 1, C.nail[1]); R(x, u - 2, v + 5, 4, 1, C.nail[1]); });
  towerS(x, 11.6, 13, 7.8, 9.2, true);   // 鐘樓（右）
  lionS(x, 5.1, 10.1, false); lionS(x, 8, 10.1, true);
  ludingS(x, 6.5, 11);
  furnaceS(x, 1.6, 2.8, 10.6, 11.6, 24);
  wallBox(x, 10.4, 11.8, 10.4, 11.6, 0, 15, { doors: [[10.85, .6, 11]] }); roof(x, 10.4, 11.8, 10.4, 11.6, 15, 26, C.tile, { ov: .25, sheng: 1, yanUp: 5, xie: false }); [[10.6, 11.65], [11.5, 11.65]].forEach(([i, j]) => { const [u, v] = at(i, j, 13); R(x, u - 1, v, 3, 3, C.shu); });
  [[1, 9.8], [12, 9.8], [1, 11.6], [12, 11.6]].forEach(([i, j]) => postS(x, i, j));
  personS(x, 5.9, 11.8, '#5f7fa3', true); personS(x, 7.6, 12, '#b07a52', true); personS(x, 9.6, 10.9, '#7d8f5c', false);
  IOFF = 0; JB = 0; TREES.filter(t => t[0] > BLOCK[2] || t[1] > BLOCK[3]).forEach(t => gardenTree(x, t)); IOFF = 4; JB = 3;
  if (!night) return; nightOver(x, W, H);
  LANT3.forEach(i => { const [u, v] = at(i, 9.75, 30); R(x, u - 1, v + 1, 2, 4, '#ffd27a'); G2(x, i, 9.75, 27, 7, '#ffd27a'); });
  faceF(x, 5.9, 7.1, 9.42, 4, 27, '#ffe7a0'); G2(x, 6.5, 9.5, 14, 14, '#fff3c8', 1.2); G2(x, 6.5, 4, 40, 24, '#fff3c8', .9);   // 光明：從中門看進去＋天井往上照亮正殿
  G2(x, 3.8, 3.2, 30, 10, '#ff8a4c'); G2(x, 9.2, 3.2, 30, 10, '#dff0ff');                                                     // 太歲（正殿左）、文昌（正殿右）
  { const [u, v] = at(.8, 9, 30); for (let k = -8; k <= 8; k++) P(x, u + k, v - 4 + Math.round(Math.sin(k / 2) * 2), '#ff9aae'); glow(x, u, v - 6, 13, '#ff9aae'); G2(x, 1.2, 4.5, 14, 8, '#ff9aae'); }   // 月老：左護廊＋老榕紅線
  G2(x, 11.1, 11.65, 7, 10, '#ffc94a');   // 財神：福德祠
  [[1, 9.8], [12, 9.8], [1, 11.6], [12, 11.6]].forEach(([i, j]) => { const [u, v] = at(i, j); glow(x, u, v - 18, 6, '#f6cd72'); });
  G2(x, 6.5, 11, 14, 8, '#ff9a3c'); G2(x, 2.2, 11.6, 8, 4, '#ff8a3c');
}


