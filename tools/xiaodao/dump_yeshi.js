// 夜市（2026-12-22）：從設計圖 docs/plans/jiayuan/eastland/yeshi-stages.html 畫出島上用的圖（照 dump_resort.js 的做法）
// 用法（在專案根目錄，要找得到 playwright）：node tools/xiaodao/dump_yeshi.js
//   assets/xiaodao/yeshi<級>.png   白天（收攤）的圖，透明底：海和草地島自己畫
//   assets/xiaodao/yeshi<級>n.png  晚上疊上去的那一層：跟「白天那張整張調暗」不一樣的像素。只加不擦
//   tools/xiaodao/yeshi.json       每一階：size [寬, 高, 海岸線在第幾列]、at 圖的左上角（世界座標）、ax 圖的中心 x（mode 'shoreS'，ay 都是 620）、
//                                  flat 要整平的範圍 [x0, y0, x1, y1]（世界座標）、waterTop 在船繞圈那段（x 580～720）最高畫到世界 y 多少（含晚上那層）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), HTML = path.join(ROOT, 'docs/plans/jiayuan/eastland/yeshi-stages.html');
const WX = 494, WY = 572;   // 設計圖（342 × 132）的左上角在世界的哪裡
// 貳：右邊那塊高地（64～66 交界）只整平一半會切出一條直直的崖，一起整平到底
const FLAT_X1 = { 2: 720 };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!local\.test\/)/, r => r.abort());
  await p.route('**/yeshi-stages.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(HTML, 'utf8').replace('<script>', '<script>window.__EXPORT = true;') }));
  await p.goto('http://local.test/yeshi-stages.html'); await p.waitForTimeout(300);
  const out = await p.evaluate(() => {
    const R = window.YESHI, res = [], W = R.W0, H = R.H0;
    // 照 xiaodao-fx.js 的 nightify 調暗（clip：只留圖本身）
    const nightify = (x, w, h, clip) => { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5a6a9a'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(14,20,52,.18)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(clip, 0, 0); x.globalCompositeOperation = 'source-over'; };
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    R.STAGES.forEach((S, i) => {
      const day = mk(), nt = mk(); R.render(day, i + 1, false); R.render(nt, i + 1, true);
      const dim = mk(), dx = dim.getContext('2d'); dx.drawImage(day, 0, 0); nightify(dx, W, H, day);
      const D = day.getContext('2d').getImageData(0, 0, W, H).data, a = nt.getContext('2d').getImageData(0, 0, W, H).data, d0 = dx.getImageData(0, 0, W, H).data, o = new ImageData(W, H);
      let lost = 0, y0 = H, y1 = 0, top = H;
      for (let k = 0; k < a.length; k += 4) {
        const u = k / 4 % W, v = Math.floor(k / 4 / W); if (u >= S.w) continue;
        const diff = Math.abs(a[k] - d0[k]) + Math.abs(a[k + 1] - d0[k + 1]) + Math.abs(a[k + 2] - d0[k + 2]) + Math.abs(a[k + 3] - d0[k + 3]);
        const dup = D[k + 3] > 0 && D[k + 3] < 200 && a[k + 3] < 200 && a[k] + a[k + 1] + a[k + 2] < 300;   // 地上的影子：白天那張已經有了，再疊一次會變兩倍深
        if (diff > 18 && !dup) for (let c = 0; c < 4; c++) o.data[k + c] = a[k + c];
        if (D[k + 3] > 200 && a[k + 3] < 200) lost++;
        if (D[k + 3] || o.data[k + 3]) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
        if ((D[k + 3] > 40 || o.data[k + 3] > 40) && u >= 86 && u < 226) top = Math.min(top, v);
      }
      const ov = mk(); ov.getContext('2d').putImageData(o, 0, 0); y0 = Math.max(0, y0 - 1); y1 = Math.min(H - 1, y1 + 1);
      const cut = c => { const q = document.createElement('canvas'); q.width = S.w; q.height = y1 - y0 + 1; q.getContext('2d').drawImage(c, 0, -y0); return q.toDataURL(); };
      res.push({ w: S.w, h: y1 - y0 + 1, sh: R.SH - y0, y0, top, lost, day: cut(day), night: cut(ov) });
    });
    return res;
  });
  out.forEach((o, i) => { for (const [k, n] of [['day', ''], ['night', 'n']]) fs.writeFileSync(path.join(ROOT, `assets/xiaodao/yeshi${i + 1}${n}.png`), Buffer.from(o[k].split(',')[1], 'base64')); });
  const js = out.map((o, i) => ({ size: [o.w, o.h, o.sh], at: [WX, WY + o.y0], ax: WX + o.w / 2, ay: WY + 48, flat: [WX, WY + 48, FLAT_X1[i + 1] || WX + o.w, WY + o.y0 + o.h], waterTop: o.top < 132 ? WY + o.top : null }));
  js[4].flat[1] = js[4].at[1];   // 伍：岬角往北凸，整張圖的範圍都要整平
  fs.writeFileSync(path.join(__dirname, 'yeshi.json'), '[' + js.map(o => JSON.stringify(o)).join(',\n') + ']\n');
  console.log(js.map((o, i) => JSON.stringify(o) + ' 白天有晚上沒有：' + out[i].lost).join('\n'));
  console.log(errs.join(' | ') || 'no errors'); await b.close();
})();
