// 我的小島下面四顆按鈕的圖示（ui-icons.html）：各畫一張 24×24 存成 assets/xiaodao/icon-*.png
// 用法（在專案根目錄）：node tools/xiaodao/dump_icons.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../docs/plans/jiayuan/'), OUT = path.join(__dirname, '../../assets/xiaodao/');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIR + 'ui-icons.html'); await p.waitForTimeout(400);
  const list = await p.evaluate(() => window.__icons);
  list.forEach(([k, url]) => fs.writeFileSync(OUT + 'icon-' + k + '.png', Buffer.from(url.split(',')[1], 'base64')));
  console.log('icons', list.length, errs.join(' | ') || 'no errors'); await b.close();
})();
