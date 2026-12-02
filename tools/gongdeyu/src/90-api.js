// ===== 給遊戲頁用的入口（gongdeyu.html）=====
// GongdeyuDraw.draw(畫布 id, 蓋到第幾階 0～4, { night, fair })：0 是還沒登島（霧裡的小沙洲）
function isoFog(id, night) { render(id, night, (x, W, H) => {
  const Iw = 9, Jd = 8; skySea(x, W, H); centerOn(Iw, Jd);
  slab(x, Iw, Jd, 'sand'); bridgeFront(x, 5, Jd, .55, false);
  treeS(x, 2.2, 1.8, 40, 26, 22, false); juniperS(x, 7.4, 1.8);
  x.save(); x.globalAlpha = .55; x.fillStyle = NIGHT ? '#5a6488' : '#eef3f1';
  for (let b = 0; b < H; b++) for (let a = (b % 2); a < W; a += 2) x.fillRect(a, b, 1, 1);   // 霧：隔一顆蓋一層
  x.restore();
}); }
// ---- 正上方：放進小島（xiaodao.html）的海上 ----
// 畫一張 380 × 320 的正上方圖（深海透明、沒有左邊的主島和往西的橋），裁成只剩島和淺灘；回 { canvas, bx, by（橋轉角，在裁好的圖裡）, stone }
function tdFair(x, lv) {   // 今天辦過廟會：參道兩邊幾個紅白條紋小攤、一串燈籠、人
  const st = STAGES[lv], fy = FRONT[lv] + TDY, sy = lv === 4 ? NCY + Math.round(st.hh * .8) - 12 : NCY + st.hh - 4, half = lv === 4 ? 17 : lv >= 2 ? 9 : 7;
  for (let v = fy + 8, k = 0; v < sy - 6; v += 10, k++) [NCX - half - 4, NCX + half].forEach((a, q) => {
    R(x, a + 1, v + 1, 5, 4, 'rgba(30,40,30,.28)'); for (let i = 0; i < 5; i++) R(x, a + i, v, 1, 4, (i + k + q) % 2 ? '#f6efe2' : (k % 2 ? '#3f8f7a' : C.red[1]));
    P(x, a + 2 + (q ? -6 : 7), v + 2, ['#5f7fa3', '#b07a52', '#a86a6a'][k % 3]); P(x, a + 3 + (q ? -7 : 8), v + 4, ['#c9a24a', '#7d8f5c', '#5f7fa3'][k % 3]);
  });
  for (let a = NCX - half - 2; a <= NCX + half + 2; a += 2) P(x, a, fy + 4 + Math.round(Math.sin((a - NCX + half) / (2 * half + 4) * Math.PI) * 2), (a / 2) % 2 ? C.red[1] : '#5e2a20');
}
function topIsle(tier, o = {}) {
  const lv = Math.max(0, Math.min(4, tier | 0)), c = document.createElement('canvas'); c.width = 380; c.height = 320;
  EMBED = true;
  try { [draw0, draw1, draw2, draw3, draw4][lv](c); } finally { }
  const br = typeof EMBED === 'object' ? EMBED : null; EMBED = false;
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0);
  if (o.fair && lv >= 1) tdFair(x, lv);
  const st = STAGES[lv], pad = 30, x0 = Math.max(0, NCX - st.hw - pad), y0 = Math.max(0, NCY - st.hh - pad), x1 = Math.min(380, NCX + st.hw + pad), y1 = Math.min(320, Math.max(NCY + st.hh + pad, br ? br.y + 10 : 0));
  const out = document.createElement('canvas'); out.width = x1 - x0; out.height = y1 - y0; out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { canvas: out, bx: br ? br.x - x0 : out.width / 2, by: br ? br.y - y0 : out.height - 6, stone: br ? br.stone : false, cx: NCX - x0, cy: NCY - y0 };
}
// 彎的橋（2026-12-02 使用者：手機是直的，功德嶼放下面、橋從家裡出發、可以彎）：pts 是沿著橋的點（一顆像素左右一點），
// onLand(x, y) 回 true 的地方畫成路（以後那塊地買下來就是路），其他畫成橋；stone 是石橋，否則木橋
function bridgeCurve(ctx, pts, stone, onLand) {
  if (pts.length < 2) return;
  const w = stone ? 4 : 3, n = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const land = pts.map(p => onLand ? onLand(p[0], p[1]) : false);
  const top = stone ? '#ddd5c7' : K.wood, seam = stone ? C.stone[3] : K.wood2, railA = stone ? C.stone[0] : '#d9cba5', railB = stone ? C.stone[2] : '#c9b48a';
  pts.forEach((p, i) => { if (land[i]) return; for (let k = -w; k <= w; k++) P(ctx, p[0] + n[i][0] * k + 2, p[1] + n[i][1] * k + 3, 'rgba(20,40,50,.28)'); });   // 影子
  let run = 0; pts.forEach((p, i) => { if (land[i]) return; run++; if (run % 12 === 0) [-w, w].forEach(k => { const a = Math.round(p[0] + n[i][0] * k), b = Math.round(p[1] + n[i][1] * k); R(ctx, a, b, 2, 4, stone ? C.stone[2] : K.post); ripple(ctx, a - 1, b + 5, 3); }); });   // 樁
  pts.forEach((p, i) => { if (land[i]) { for (let k = -2; k <= 2; k++) P(ctx, p[0] + n[i][0] * k, p[1] + n[i][1] * k, stone ? '#d6cfc2' : '#c9b48a'); return; } for (let k = -w; k <= w; k++) P(ctx, p[0] + n[i][0] * k, p[1] + n[i][1] * k, top); });
  let s = 0; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (land[i]) continue; if (Math.floor(s / (stone ? 5 : 3)) !== Math.floor((s - 1) / (stone ? 5 : 3))) for (let k = -w + 1; k < w; k++) P(ctx, pts[i][0] + n[i][0] * k, pts[i][1] + n[i][1] * k, seam); }   // 木板／石板的縫
  pts.forEach((p, i) => { if (land[i]) return; P(ctx, p[0] + n[i][0] * -w, p[1] + n[i][1] * -w, railA); P(ctx, p[0] + n[i][0] * w, p[1] + n[i][1] * w, railB); });   // 兩邊的欄杆
}
// 往西接回小島的那一段橋（畫在小島的世界座標上）：從 x0 到 x1、高度 y
function bridgeTo(ctx, x0, x1, y, stone) { if (x1 <= x0) return; if (stone) stoneBridge(ctx, x0, x1, y); else woodBridge(ctx, x0, x1, y); }
// ---- 小島地圖上的小圖示（2026-12-02 使用者：放在小屋旁的山上、山中寺廟的感覺、小島上用簡易圖示）----
// 一座小山（三層綠、幾顆石頭、一條石階從山腳上去），山頂一座照階數變大的廟；0 是山頂一團霧。回一張 66 × 58 的畫布
function mapIcon(tier, o = {}) {
  const c = document.createElement('canvas'); c.width = 66; c.height = 58; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  // 2026-12-02 使用者：「地塊沒有融合得很好」→ 山的顏色用小島草地同一組（梯田那四層綠），山形圓一點、山腳往外抖散，跟草地接在一起
  const cx = 33, by = 54, G = ['#738d51', '#86a061', '#97ad6f', '#a5bb79', '#b3c784'], DK = '#7f9455';
  for (let yy = 0; yy < 10; yy++) for (let xx = -31; xx <= 31; xx++) if ((xx / 31) ** 2 + ((yy - 5) / 5) ** 2 <= 1 && hash(xx + 70, yy) > .35) P(x, cx + xx + 2, by - 5 + yy, 'rgba(30,40,30,.14)');
  for (let yy = -32; yy <= 0; yy++) {
    const f = 1 + yy / 32, half = Math.round(16 + 15 * Math.pow(Math.max(0, f), .8));   // 山頂平平的一塊（廟坐得下），往下慢慢變寬
    for (let xx = -half; xx <= half; xx++) {
      const edge = half - Math.abs(xx), n = hash(xx + 40, yy + 90);
      if (yy > -5 && edge < 4 && n < .5 + yy * .08) continue;   // 山腳抖散
      if (yy > -3 && n < .25) continue;
      const lit = xx < -half * .25 ? 1 : xx > half * .4 ? -1 : 0, band = yy < -24 ? 3 : yy < -12 ? 2 : 1;
      if (yy === -32 || (yy < -29 && edge < 2)) { P(x, cx + xx, by + yy - 4, '#c1d390'); continue; }   // 山頂的邊亮一點
      P(x, cx + xx, by + yy - 4, G[Math.max(0, Math.min(4, band + lit + (n > .9 ? 1 : 0)))]);
    }
    if (yy === -12 || yy === -22) for (let xx = -half + 2; xx < half - 1; xx++) if (hash(xx, yy) > .3) P(x, cx + xx, by + yy - 3, DK);   // 梯田的坎
  }
  [[-20, -6], [17, -9], [-9, -18], [13, -20]].forEach(([a, b]) => { R(x, cx + a, by + b - 4, 3, 2, '#958d80'); P(x, cx + a, by + b - 4, '#bdb6aa'); });
  [[-15, -12], [20, -3], [-24, -6], [9, -5]].forEach(([a, b]) => { R(x, cx + a - 2, by + b - 7, 5, 4, '#4f6f3a'); P(x, cx + a - 1, by + b - 7, '#7a9a55'); });   // 小樹
  for (let yy = 0; yy < 24; yy++) { const a = cx - 1 + Math.round(Math.sin(yy / 5) * 2); R(x, a, by - 6 - yy, 3, 1, yy % 2 ? '#d6cfc2' : '#c4bcae'); }   // 石階
  const top = by - 30, roof = tier >= 4 ? [C.gold[0], C.gold[1], C.gold[2]] : [C.tile[0], C.tile[1], C.tile[2]];
  const hall = (w, h, ry, col) => {   // 正面牆＋紅門＋屋頂（前坡）＋正脊兩端翹
    const l = cx - (w >> 1); R(x, l + 2, top + 2, w, h, 'rgba(30,40,30,.25)'); R(x, l, top - h + 4, w, h - 2, '#e8e0d2'); R(x, l, top + 2, w, 1, '#a39b8e');
    R(x, cx - 2, top - 2, 4, 4, C.red[1]); if (w > 14) { R(x, l + 3, top - 1, 2, 3, C.red[2]); R(x, l + w - 5, top - 1, 2, 3, C.red[2]); }
    for (let k = 0; k < ry; k++) R(x, l - 2 + Math.floor(k / 2), top - h + 4 - ry + k, w + 4 - Math.floor(k / 2) * 2, 1, k === ry - 1 ? col[2] : k % 2 ? col[1] : col[0]);
    const rl = l - 2, rr = l + w + 1, yr = top - h + 4 - ry; R(x, rl + 2, yr - 1, rr - rl - 3, 1, '#d6d1c7'); P(x, rl + 1, yr - 2, '#d6d1c7'); P(x, rr - 1, yr - 2, '#d6d1c7'); P(x, rl, yr - 3, '#efe9de'); P(x, rr, yr - 3, '#efe9de');
  };
  if (tier <= 0) { for (let k = 0; k < 60; k++) { const a = cx + Math.round((hash(k, 3) - .5) * 40), b = top - 6 + Math.round((hash(3, k) - .5) * 16); x.fillStyle = 'rgba(244,246,246,.75)'; x.fillRect(a, b, 3, 2); } return c; }
  if (tier === 1) hall(10, 8, 4, roof);
  else if (tier === 2) hall(16, 10, 5, roof);
  else if (tier === 3) { hall(20, 11, 6, roof); R(x, cx - 7, top + 4, 14, 3, C.stone[1]); R(x, cx - 6, top + 2, 12, 2, roof[1]); }
  else { hall(24, 13, 7, roof); R(x, cx - 9, top + 4, 18, 3, C.stone[1]); R(x, cx - 8, top + 1, 16, 3, C.tile[1]); R(x, cx - 8, top + 1, 16, 1, C.tile[0]); P(x, cx, top - 16, C.nail[0]); }
  if (o.fair && tier >= 1) for (let k = -3; k <= 3; k++) { P(x, cx + k * 3, top + 8 + Math.round(Math.abs(k) * .4), (k + 3) % 2 ? C.red[1] : C.nail[1]); }
  return c;
}
window.GongdeyuDraw = {
  draw(id, tier, o = {}) {
    const night = !!o.night, fair = !!o.fair;
    if (tier <= 0) return isoFog(id, night);
    if (tier === 1) return isoLv1(id, night, fair ? fairLv1 : null);
    if (tier === 2) return isoLv2(id, night, fair ? fairLv2 : null);
    if (tier === 3) return isoLv3(id, night, fair ? fairLv3 : null);
    return isoScene(id, night, fair ? fairExtra : null);
  },
  topIsle, bridgeTo, bridgeCurve, mapIcon,
};
