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
window.GongdeyuDraw = {
  draw(id, tier, o = {}) {
    const night = !!o.night, fair = !!o.fair;
    if (tier <= 0) return isoFog(id, night);
    if (tier === 1) return isoLv1(id, night, fair ? fairLv1 : null);
    if (tier === 2) return isoLv2(id, night, fair ? fairLv2 : null);
    if (tier === 3) return isoLv3(id, night, fair ? fairLv3 : null);
    return isoScene(id, night, fair ? fairExtra : null);
  },
};
