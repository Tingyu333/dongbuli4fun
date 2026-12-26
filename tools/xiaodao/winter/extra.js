// 秋冬補看：node extra.js 輸出。短斗篷、西裝外套站坐跳；單膝蹲（空手、抱貓、摸貓、撿貝殼）；飛行外套背面；手套比 YA；深 V 毛衣
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), path = require('path'), A = path.resolve(__dirname, '../../../assets');
(async () => {
  const [, , out] = process.argv, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.setContent('<body></body>');
  for (const f of ['rules', 'avatar', 'pets', 'pose', 'beach']) await p.addScriptTag({ path: `${A}/xiaodao-${f}.js` });
  const R = await p.evaluate(() => {
    const V = XiaodaoAvatar, P = XiaodaoPose, F = { hs: 'waves', hair: V.HAIRS[1], skin: V.SKINS[0], iris: 'brown', eye: 'lash', face: 'f', acc: {} }, M = { hs: 'comma', hair: V.HAIRS[0], skin: V.SKINS[1], iris: 'black', eye: 'flat', face: 'm', acc: {} };
    const img = (px, a, b0, W, H, k, bg = '') => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); px.forEach(q => { x.fillStyle = q[2]; x.fillRect(a + q[0], b0 + q[1], 1, 1); }); return `<img src="${c.toDataURL()}" style="width:${W * k}px;image-rendering:pixelated;vertical-align:bottom;${bg}">`; };
    const w = (k, c = 0) => ({ set: [k, c] }), bust = (u, q, k = 3) => img(V.portrait(u, q, 'normal'), 0, 0, 64, 64, k, 'background:#e9e2d4;margin:4px;'), fig = (u, q, o, k = 5) => { const t = o.act === 'jump' ? 9 : 0; return img(V.pixels(u, q, o), 17, 41 + t, 34, 44 + t, k); }, pose = (u, q, a, d = 0, m = {}) => fig(u, q, P.opt(a, d, m, q)), row = (t, h) => `<div class="k"><b>${t}</b><div>${h}</div></div>`;
    const sjz = k => [0, 1, 2].map(c => fig(F, w(k, c), { dir: 0 }) + fig(F, w(k, c), { dir: 0, sit: 1 }) + pose(F, w(k, c), 'jump')).join('') ;
    const PT = Object.keys(XiaodaoPets.KIND).filter(k => /^pc/.test(k)), K = [[F, 'aw2'], [M, 'aw7'], [M, 'aw9'], [F, 'aw5'], [F, 'su3'], [F, 'fit1'], [M, 'man4'], [F, 'plush1']];
    return row('短斗篷配皮褲長靴：站、坐、跳（三色）', sjz('aw3')) + row('西裝外套當洋裝穿：站、坐、跳（三色）', sjz('aw5'))
      + row('單膝蹲，兩手放膝蓋：針織洋裝、飛行外套、深 V 毛衣、西裝外套；舊衣服：皮短裙、合身褲、短褲、布偶裝', K.map(([u, k]) => pose(u, w(k), 'hug')).join('')) + row('蹲下抱貓（照舊）', K.map(([u, k], i) => pose(u, w(k), 'hug', 0, { pet: PT[i % PT.length] })).join('')) + row('蹲下摸貓、撿貝殼', K.slice(0, 4).map(([u, k]) => fig(u, w(k), { dir: 0, act: 'pet', f: 0 }) + fig(u, w(k), { dir: 1, act: 'shell', f: 0 })).join(''))
      + row('飛行外套背面（三色）、長頭髮背面、坐著背面', [0, 1, 2].map(c => fig(M, w('aw7', c), { dir: 2 })).join('') + fig(F, w('aw7'), { dir: 3 }) + fig({ ...F, hs: 'bob' }, w('aw7', 1), { dir: 3 }) + fig(M, w('aw7'), { dir: 3, sit: 1 }) + fig(M, w('aw7'), { dir: 3, step: 1 }))
      + row('連指手套比 YA（三色）', [0, 1, 2].map(c => pose({ ...(c === 1 ? M : F), acc: { hand: ['gv1', c] } }, w(c === 1 ? 'aw7' : 'aw2', c), 'ya') + pose({ ...F, acc: { hand: ['gv1', c] } }, w('aw1', c), 'ya', 1)).join(''))
      + row('深 V 毛衣：男（三色）、女生試穿', [0, 1, 2].map(c => bust(M, w('aw9', c), 4)).join('') + bust(F, w('aw9'), 4)) + row('　', [0, 1, 2].map(c => fig(M, w('aw9', c), { dir: 0 })).join('') + fig(F, w('aw9'), { dir: 0 }) + fig(F, w('aw9', 1), { dir: 0, sit: 1 }) + fig(M, w('aw9', 1), { dir: 2 }) + pose(F, w('aw9'), 'hug'));
  });
  await p.setContent(`<style>.k{background:#dccfb8;margin:10px;padding:8px}.k b{font-size:22px}</style><body style="margin:0;background:#f4efe6;color:#4a4a4a;font-family:'Noto Sans CJK TC',sans-serif;width:1580px">${R}</body>`); await p.setViewportSize({ width: 1580, height: 300 }); await p.screenshot({ path: out, fullPage: true }); await b.close();
})();
