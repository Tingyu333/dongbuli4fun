// 家的陸、柒（2026-12-08）：從設計圖 docs/plans/jiayuan/mansion/mansion-stages.html 畫出島上用的圖
// 用法（在專案根目錄，要找得到 playwright）：node tools/xiaodao/dump_mansion.js
//   assets/xiaodao/house6.png、house7.png   白天的圖（透明底：草地、沙、海島自己畫）。晚上照 xiaodao-rules.js 的 FAC.house.lights 亮
//   印出來的燈名單（[x, y, 種類]）要貼進 FAC.house.lights[5]、[6]（設計圖改了燈的位置才要重貼）
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), HTML = path.join(ROOT, 'docs/plans/jiayuan/mansion/mansion-stages.html');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!local\.test\/)/, r => r.abort());
  await p.route('**/mansion-stages.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(HTML, 'utf8').replace('<script>', '<script>window.__EXPORT = true;') }));
  await p.goto('http://local.test/mansion-stages.html'); await p.waitForTimeout(500);
  const out = await p.evaluate(() => ({ c6: document.getElementById('c6').toDataURL(), c7: document.getElementById('c7').toDataURL(), lights: window.MANSION_LIGHTS }));
  if (errs.length) { console.error(errs); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, 'assets/xiaodao/house6.png'), Buffer.from(out.c6.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(ROOT, 'assets/xiaodao/house7.png'), Buffer.from(out.c7.split(',')[1], 'base64'));
  const L = a => '[' + a.map(([x, y, t]) => `[${x},${y},'${t}']`).join(',') + ']';
  console.log('寫好了 assets/xiaodao/house6.png、house7.png。燈的名單：\n陸 ' + L(out.lights[6]) + '\n柒 ' + L(out.lights[7]));
  await b.close();
})();
