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
  // 2026-12-02 第二版（三位審稿，使用者「整批改」）：看得出隆起的小山丘——左上亮、右下暗，影子沿著山的輪廓走、山頂一圈亮邊，
  // 山腳抖散進草地（不再有硬邊的方塊）；樹用島上那套圓樹；廟改成看得到屋頂的紅瓦燕尾小廟（金頂只給第四階），右下有影子
  const cx = 33, BY = 46, RX = 30, H = 27, FLAT = 9;
  const GR = { hi: '#c1d390', lit: '#b3c784', l2: '#a5bb79', mid: '#97ad6f', m2: '#86a061', dk: '#7a9358', sh: '#6c8250' };
  const topAt = dx => { const a = Math.max(0, Math.abs(dx) - FLAT) / (RX - FLAT); return a >= 1 ? BY : Math.round(BY - H * Math.pow(1 - a * a, .55)); };
  const botAt = dx => Math.round(BY + 6 * Math.sqrt(Math.max(0, 1 - (dx / RX) ** 2)));
  // 地上的影子：山腳南邊和右邊往外 2～3 顆半透明的暗（畫在島的草地上）
  for (let dx = -RX + 4; dx <= RX + 3; dx++) { const b = botAt(Math.min(RX, dx)), f = Math.max(0, (dx + RX * .4) / (RX * 1.4)); for (let k = 1; k <= 3; k++) { x.fillStyle = `rgba(40,60,30,${(.28 - k * .07) * (.4 + f * .6)})`; x.fillRect(cx + dx, b + k, 1, 1); } }
  for (let y = BY - 12; y <= BY + 4; y++) for (let k = 1; k <= 3; k++) { x.fillStyle = `rgba(40,60,30,${.24 - k * .06})`; x.fillRect(cx + RX + k - 1, y, 1, 1); }
  for (let dx = -RX; dx <= RX; dx++) {
    const t = topAt(dx), b = botAt(dx);
    for (let y = t; y <= b; y++) {
      const nx = dx / RX, ny = (y - t) / Math.max(1, b - t), n = hash(dx + 40, y + 90);
      const edge = Math.min(RX - Math.abs(dx), b - y);
      if (edge < 3 && y > BY - 4 && n < .55 - edge * .15) continue;   // 山腳抖散進草地
      const l = nx * 1.1 - (1 - ny) * .7 + ny * .6 + (n - .5) * .25;   // 光從左上來（l 越小越亮：左邊、上面亮）
      let col = l < -.9 ? GR.lit : l < -.35 ? GR.l2 : l < .15 ? GR.mid : l < .55 ? GR.m2 : GR.dk;
      if (dx > -RX * .2 && (RX - Math.abs(dx) < 3 || b - y < 3) && n > .2) col = GR.sh;   // 右邊、下緣沿著輪廓壓 2～3 顆暗邊
      if (y - t < 3 && dx < -2 && dx > -RX * .7 && n > .25) col = GR.hi;   // 山頂靠左上一小塊亮面（不是一條細弧）
      P(x, cx + dx, y, col);
    }
    if (t < BY - 1) P(x, cx + dx, t - 1, dx < 0 ? '#86a061' : '#7a9358');   // 山的上緣一道比草地深一階的稜線
  }
  // 坡上幾顆露出來的石頭
  [[-17, 39], [19, 41], [-7, 30]].forEach(([a, b]) => { R(x, cx + a, b, 3, 2, '#958d80'); P(x, cx + a, b, '#bdb6aa'); P(x, cx + a + 2, b + 1, '#7d766b'); });
  // 石階：從山腳中間彎上去到廟前
  let top = BY - H + 3;
  for (let y = BY + 4; y > top + 6; y--) { const a = cx - 1 + Math.round(Math.sin((y - top) / 4.5) * 2.2); R(x, a, y, 3, 1, y % 2 ? '#d6cfc2' : '#c4bcae'); P(x, a + 3, y, GR.sh); }
  // 圓樹（島上那套：暗底、本色、亮面、左上一點高光）
  const rtree = (a, b, r) => { const dot = (u, v, rr, col) => { for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr + rr * .6) P(x, u + xx, v + yy, col); };
    dot(a + 1, b + 1, r, 'rgba(60,80,50,.35)'); dot(a, b, r, '#4a6634'); dot(a - .4, b - .4, r - 1, '#5d7c43'); dot(a - 1, b - 1, Math.max(1, r - 2), '#7a9a55'); P(x, a - Math.ceil(r / 2), b - Math.ceil(r / 2), '#9cb96f'); };
  const TR = [[-22, 38, 3], [-14, 43, 3], [21, 37, 3], [15, 44, 3], [-25, 44, 2], [25, 44, 2], [-18, 31, 2], [19, 30, 2], [-10, 36, 2], [10, 38, 2]];
  TR.filter(([a, b]) => b > top + 4).forEach(([a, b, r]) => rtree(cx + a, b, r));
  if (tier <= 0) {   // 霧：一層一層軟軟的白雲蓋在山頂（不是碎方塊）
    const strip = (u, v, len, al) => { for (let xx = 0; xx < len; xx++) { const f = Math.min(xx, len - 1 - xx); if (f < 4 && (xx + v) % 2) continue; if (f < 2 && xx % 3) continue; x.fillStyle = `rgba(248,250,250,${al})`; x.fillRect(u + xx, v, 1, 1); if (f > 3 && xx % 4 !== 1) x.fillRect(u + xx, v + 1, 1, 1); } };
    strip(cx - 20, top - 1, 24, .4); strip(cx - 4, top + 4, 22, .35); strip(cx - 14, top + 9, 16, .3);   // 細細的薄霧，兩端用棋盤格抖散、長短錯開
    c.lights = []; return c;
  }
  // 小廟（看得到屋頂的斜俯視）：台基 → 牆和紅門 → 屋頂（後坡一窄條、正脊和燕尾、前坡） → 右下影子
  const hall = (w, d, by, roof, door = true) => {
    const l = cx - (w >> 1), r = l + w - 1, wallH = Math.max(2, Math.round(d * .45));
    R(x, l + 2, by + 1, w, 2, GR.sh); R(x, r + 1, by - wallH - d + 2, 2, wallH + d, 'rgba(70,90,60,.45)');   // 右下影子
    R(x, l - 1, by, w + 2, 1, '#c9c0b1');   // 台基
    R(x, l, by - wallH, w, wallH, '#e8e0d2'); if (door) { R(x, cx - 1, by - wallH + 1, 3, wallH - 1, C.red[1]); P(x, cx, by - wallH + 1, C.nail[1]); }
    const ry = by - wallH - d;   // 正脊那一列
    R(x, l + 1, ry - 1, w - 2, 1, roof[2]);   // 後坡露出來一窄條
    for (let k = 1; k <= d; k++) R(x, l - (k > d - 1 ? 1 : 0), ry + k, w + (k > d - 1 ? 2 : 0), 1, k === d ? roof[2] : k === 1 ? roof[0] : k % 2 ? roof[1] : shade(roof[1], .06));
    R(x, l, ry, w, 1, '#d8cfc0');   // 正脊
    P(x, l - 1, ry - 1, '#f1ece2'); P(x, l - 2, ry - 2, '#f1ece2'); P(x, r + 1, ry - 1, '#f1ece2'); P(x, r + 2, ry - 2, '#f1ece2');   // 燕尾
    return ry;
  };
  const tile = [C.tile[0], C.tile[1], C.tile[2]], gold = [C.gold[0], C.gold[1], C.gold[2]];
  let lamp = null;
  if (tier === 1) { const ry = hall(7, 3, top + 6, tile); P(x, cx, ry - 1, C.nail[1]); lamp = [cx, top + 5]; rtree(cx - 8, top + 1, 3); }
  else if (tier === 2) { hall(11, 4, top + 6, tile); lamp = [cx, top + 5]; }
  else if (tier === 3) { hall(13, 4, top + 2, tile, false); hall(9, 3, top + 8, tile); lamp = [cx, top + 7]; R(x, cx - 6, top + 9, 1, 1, C.red[1]); R(x, cx + 6, top + 9, 1, 1, C.red[1]); }
  else {   // 活菩薩（往前挪三顆，屋頂不要碰到沙灘）：兩側護廊（紅瓦細長）、中間金頂正殿、前面紅瓦三川殿；整座縮到大約原本的七成
    const top0 = top; top = top0 + 3;
    [-8, 7].forEach(a => { R(x, cx + a, top - 1, 2, 9, '#e8e0d2'); R(x, cx + a, top - 2, 2, 7, C.tile[1]); P(x, cx + a, top - 2, C.tile[0]); R(x, cx + a + 2, top - 1, 1, 9, 'rgba(70,90,60,.45)'); });
    hall(11, 5, top + 2, gold, false); hall(11, 3, top + 8, tile); lamp = [cx, top + 7];
  }
  if (o.fair && tier >= 1) { const y0 = top + 10 + (tier >= 3 ? 2 : 0); for (let k = -4; k <= 4; k++) { const yy = y0 + Math.round(Math.abs(k) * .35); P(x, cx + k * 2, yy, k % 2 ? C.nail[1] : C.red[1]); P(x, cx + k * 2, yy + 1, C.red[2]); } R(x, cx + 9, y0 + 2, 3, 2, C.red[1]); R(x, cx + 9, y0 + 1, 3, 1, '#f2c14e'); R(x, cx - 12, y0 + 2, 3, 2, '#3f8a63'); R(x, cx - 12, y0 + 1, 3, 1, '#fbf6ea'); }
  c.lights = lamp ? [lamp] : [];   // 晚上山頂點一顆暖燈（小島那邊調暗以後再畫上去）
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
