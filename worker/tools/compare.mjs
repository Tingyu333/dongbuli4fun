#!/usr/bin/env node
// 新舊後端比對：只讀的請求（2026-12-13）。同一份匯出的真資料、同一個時間，兩邊回的內容要一字不差。場地在 harness.mjs
//   cd worker && node tools/sheets2sql.mjs data/匯出檔.json data/import.sql
//   cd worker && node tools/compare.mjs data/匯出檔.json data/import.sql
// 每次改了 src/d1/ 或 Code.gs 都跑一次。

import { clock, T0, cache, db, askOld, askNew, diff } from './harness.mjs';

// ===== 比 =====
// 唯一允許不一樣的：排行榜舊的有快取，refreshed 看的是這次有沒有重算
const ignore = new Set(['refreshed']);
const tally = {};
let bad = 0;
async function check(label, input, query) {
  const o = askOld(input, query), n = await askNew(input, query), newText = JSON.stringify(n);
  const d = diff(o, n, ignore);
  // 欄位順序也要一樣（拿掉允許不同的再比文字）
  if (!d.length) { const t = x => JSON.stringify(x, (k, v) => (ignore.has(k) ? undefined : v)); if (t(o) !== t(n)) d.push('內容一樣但欄位順序不同'); }
  const s = (tally[label] ||= { n: 0, bad: 0, bytes: 0, err: 0 });
  s.n++; s.bytes += newText.length; if (o.result === 'error' || o.result === 'unauthorized') s.err++;
  if (d.length) { s.bad++; bad++; if (s.bad <= 3) { console.log(`✗ ${label}`); d.slice(0, 6).forEach(x => console.log('    ' + x)); } }
}
const sessions = db.prepare('SELECT session FROM sessions').all().map(r => r.session);
const fresh = () => { cache.clear(); };   // 舊後端每小時限流、快取不要影響比對

for (const back of [0, 9 * 3600e3, 17 * 3600e3]) {   // 匯出那一刻，再往前兩個時間（早上、前一天晚上出晚報後）：行情、倒數、今天許了幾個願都跟時間有關
  clock.now = T0 - back; fresh();
  if (!back) {
    await check('ping', { type: 'ping' });
    await check('首頁月曆', null, { action: 'bookings' });
    await check('留言板', null, { action: 'getReviews' });
    for (const { id } of db.prepare('SELECT id FROM bookings').all()) await check('入住券', null, { action: 'getTicket', id });
    await check('入住券（不存在）', null, { action: 'getTicket', id: 'nope' });
  }
  await check('公告', { type: 'announce' });
  // 這一格的價格還沒算出來的話（整點後還沒人開股市），舊後端會當場補算；新後端的只讀請求不補（以後交給排程），所以往前找到有價格的整點再比
  const slotNow = () => { const t = clock.now + 8 * 3600e3, d = Math.floor(t / 864e5), h = Math.floor((t % 864e5) / 3600e3); return h < 9 ? d * 16 - 1 : d * 16 + h - 9; };
  const lastSlot = db.prepare('SELECT max(slot) AS s FROM stock_prices').get().s, was = clock.now;
  while (slotNow() > lastSlot) clock.now -= 3600e3;
  if (clock.now !== was) console.log(`股市：這一格還沒有價格，往前 ${(was - clock.now) / 3600e3} 小時比`);
  await check('股市行情', { type: 'stockQuote' });
  clock.now = was;
  await check('紀念幣行情', { type: 'coinQuote' });
  await check('運動行情', { type: 'sportQuote' });
  await check('排行榜（沒登入）', { type: 'leaderboard', fresh: 1 });
  await check('許願池（沒登入）', { type: 'wishList' });
  for (const session of [...sessions, 'ffffffff-0000-0000-0000-000000000000']) {
    fresh();
    for (const [label, type] of [['排行榜', 'leaderboard'], ['許願池', 'wishList'], ['保險', 'policyList'], ['聚寶盆', 'jubaoStatus']]) await check(label, { type, session });
  }
}
console.log('');
Object.entries(tally).forEach(([k, s]) => console.log(`${s.bad ? '✗' : '✓'} ${k}：比了 ${s.n} 次${s.bad ? `，${s.bad} 次不一樣` : ''}${s.err ? `（其中 ${s.err} 次兩邊都回錯誤）` : ''}，平均 ${Math.round(s.bytes / s.n).toLocaleString()} 字`));
console.log(bad ? `\n有 ${bad} 次不一樣` : '\n全部一樣');
process.exit(bad ? 1 : 0);
