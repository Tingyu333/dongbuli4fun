// 度假村（2026-12-07）：從設計圖 docs/plans/jiayuan/resort-stages.html 畫出島上用的圖
// 用法（在專案根目錄，要找得到 playwright）：node tools/xiaodao/dump_resort.js
//   assets/xiaodao/resort<級>.png   白天的圖（透明底：海和草地島自己畫；度假村自己的沙地照畫；小客人、蒸氣不畫，島上由 xiaodao-fx.js 畫成會動的）
//   assets/xiaodao/resort<級>n.png  晚上疊上去的那一層：設計圖晚上的樣子跟「整張調暗」不一樣的像素（亮的窗、燈籠、燈的光暈、水上的倒影、暖簾、泳池、風呂）
//   tools/xiaodao/resort.json      每一階的大小、海岸線在第幾列、小客人和蒸氣的位置（寫進 xiaodao-rules.js 的 FAC.resort）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), HTML = path.join(ROOT, 'docs/plans/jiayuan/resort-stages.html');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!local\.test\/)/, r => r.abort());
  await p.route('**/resort-stages.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(HTML, 'utf8').replace('<script>', '<script>window.__EXPORT = true;') }));
  await p.goto('http://local.test/resort-stages.html'); await p.waitForTimeout(500);
  const out = await p.evaluate(() => {
    const R = window.RESORT, res = [];
    // 照 xiaodao-fx.js 的 nightify 調暗（clip：只留圖本身）
    const nightify = (x, w, h, clip) => { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5a6a9a'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(14,20,52,.18)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(clip, 0, 0); x.globalCompositeOperation = 'source-over'; };
    R.STAGES.forEach((S, i) => {
      const day = document.createElement('canvas'), info = R.render(day, i, { bg: false, noLive: true });
      const nt = document.createElement('canvas'); R.render(nt, i, { bg: false, night: true, noLive: true });
      const dim = document.createElement('canvas'); dim.width = S.w; dim.height = S.h; const dx = dim.getContext('2d'); dx.drawImage(day, 0, 0); nightify(dx, S.w, S.h, day);
      const a = nt.getContext('2d').getImageData(0, 0, S.w, S.h), d0 = dx.getImageData(0, 0, S.w, S.h), o = new ImageData(S.w, S.h);
      for (let k = 0; k < a.data.length; k += 4) {
        const diff = Math.abs(a.data[k] - d0.data[k]) + Math.abs(a.data[k + 1] - d0.data[k + 1]) + Math.abs(a.data[k + 2] - d0.data[k + 2]) + Math.abs(a.data[k + 3] - d0.data[k + 3]);
        if (diff > 18) for (let c = 0; c < 4; c++) o.data[k + c] = a.data[k + c];
      }
      const ov = document.createElement('canvas'); ov.width = S.w; ov.height = S.h; ov.getContext('2d').putImageData(o, 0, 0);
      res.push({ w: S.w, h: S.h, sh: S.sh, day: day.toDataURL(), night: ov.toDataURL(), guests: info.guests, steam: info.steam });
    });
    return res;
  });
  out.forEach((o, i) => {
    fs.writeFileSync(path.join(ROOT, `assets/xiaodao/resort${i + 1}.png`), Buffer.from(o.day.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(ROOT, `assets/xiaodao/resort${i + 1}n.png`), Buffer.from(o.night.split(',')[1], 'base64'));
  });
  fs.writeFileSync(path.join(__dirname, 'resort.json'), JSON.stringify(out.map(o => ({ size: [o.w, o.h, o.sh], guests: o.guests.map(g => g.slice(0, 3)), steam: o.steam }))));
  console.log(out.map(o => `${o.w}x${o.h} sh ${o.sh}・客人 ${o.guests.length}・蒸氣 ${o.steam.length}`).join('\n'));
  console.log(errs.join(' | ') || 'no errors'); await b.close();
})();
