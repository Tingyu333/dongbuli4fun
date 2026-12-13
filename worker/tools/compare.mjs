#!/usr/bin/env node
// 新舊後端比對（2026-12-13）：同一份匯出的真資料、同一個時間，一邊跑整份 Code.gs（假的試算表），一邊跑這個 Worker（本機 SQLite 當 D1），回的內容要一字不差。
//   cd worker && node tools/sheets2sql.mjs data/匯出檔.json data/import.sql
//   cd worker && node tools/compare.mjs data/匯出檔.json data/import.sql
// 時間停在匯出那一刻。不會連網、不會動到線上的資料。每次改了 src/d1/ 或 Code.gs 都跑一次。

import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { Utilities } from '../src/d1/host.js';
import worker from '../src/index.js';

const [, , DUMP, SQL] = process.argv;
if (!DUMP || !SQL) { console.error('用法：node tools/compare.mjs <匯出的 json> <轉出來的 sql>'); process.exit(1); }
const at = p => fileURLToPath(new URL(p, import.meta.url));
const dump = JSON.parse(fs.readFileSync(DUMP, 'utf8'));
// 舊的匯出檔沒有指令碼屬性：放幾個假的，兩邊一樣，讓公告、國安基金、創始執行長也比得到
const T0 = dump.at, founder = (dump.sheets.Saves || []).find(r => r[2] === 'company')?.[1] || '';
const props = dump.props || {
  ANNOUNCE: JSON.stringify({ text: '比對用的公告', at: new Date(T0 - 3600e3).toISOString(), until: '' }), COMPANY_FOUNDER: founder, sportFullAt: String(T0 - 3600e3),
  STOCK_FUNDS: JSON.stringify([{ id: 'f1', at: T0 - 7200e3, codes: ['2701', '2708'], say: '比對用', pct: 0.04, from: Math.floor((T0 + 8 * 3600e3) / 864e5) * 16 + 2, to: Math.floor((T0 + 8 * 3600e3) / 864e5) * 16 + 15 }]),
};

// ===== 時間停住 =====
const RealDate = Date;
let NOW = T0;
globalThis.Date = class Date extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };

// ===== 舊後端：假的 Google 服務 =====
const cell = v => (v && typeof v === 'object' && typeof v.$t === 'number' ? new Date(v.$t) : v);
const sheetsData = {};
Object.entries(dump.sheets).forEach(([n, rows]) => { sheetsData[n] = rows.map(r => r.map(cell)); });
(dump.archives || []).forEach(a => { if (sheetsData[a.sheet]) sheetsData[a.sheet].splice(1, 0, ...a.rows.slice(1).map(r => r.map(cell))); });   // 封存的接回最前面
function sheet(rows) {
  const grid = (r, c, n, m) => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? ''));
  const self = {
    getLastRow: () => rows.length, getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
    getDataRange: () => self.getRange(1, 1, Math.max(1, rows.length), Math.max(1, self.getLastColumn())),
    getRange: (r, c, n = 1, m = 1) => ({
      getValues: () => grid(r, c, n, m), getValue: () => grid(r, c, 1, 1)[0][0],
      setValues: v => { v.forEach((row, i) => { while (rows.length < r + i) rows.push([]); row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); }); },
      setValue: v => { while (rows.length < r) rows.push([]); rows[r - 1][c - 1] = v; }, clearContent() {}, setNumberFormat() { return this; },
      createTextFinder: t => ({ matchEntireCell() { return this; }, findNext: () => { for (let i = 0; i < n; i++) if (String(rows[r - 1 + i]?.[c - 1]) === String(t)) return { getRow: () => r + i }; return null; } }),
    }),
    appendRow: row => { rows.push(row.slice()); }, setFrozenRows() {}, deleteRow: r => rows.splice(r - 1, 1), getMaxRows: () => 1e4,
  };
  return self;
}
const book = { getSheetByName: n => (sheetsData[n] ? sheet(sheetsData[n]) : null), insertSheet: n => sheet(sheetsData[n] = []), getSheets: () => [] };
const cache = new Map(), bag = { ...props, STOCK_SEED: props.STOCK_SEED || 'compare', STOCK_NEWS2_DAY: props.STOCK_NEWS2_DAY || '1' };
const cacheApi = { get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), getAll: ks => Object.fromEntries(ks.filter(k => cache.has(k)).map(k => [k, cache.get(k)])), putAll: m => Object.entries(m).forEach(([k, v]) => cache.set(k, v)), remove: k => cache.delete(k) };
const coinFile = url => { const m = String(url).match(/assets\/coin\/([\w/]+\.json)$/); if (!m) throw new Error('比對時不連網：' + url); return fs.readFileSync(at('../../assets/coin/' + m[1]), 'utf8'); };
const services = {
  SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() {} }, CacheService: { getScriptCache: () => cacheApi },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => bag[k] ?? null, setProperty: (k, v) => { bag[k] = String(v); }, deleteProperty: k => { delete bag[k]; }, getProperties: () => ({ ...bag }) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities,
  UrlFetchApp: { fetch: url => ({ getResponseCode: () => 200, getContentText: () => coinFile(url) }) },
  ContentService: { createTextOutput: t => ({ text: t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  Logger: { log() {} },
};
const gas = new Function(...Object.keys(services), fs.readFileSync(at('../../apps-script/XiaodaoRules.gs'), 'utf8') + '\n' + fs.readFileSync(at('../../apps-script/Code.gs'), 'utf8') + '\nreturn { doGet, doPost };')(...Object.values(services));

// ===== 新後端：SQLite 當 D1 =====
const db = new DatabaseSync(':memory:');
fs.readdirSync(at('../migrations')).filter(f => f.endsWith('.sql')).sort().forEach(f => db.exec(fs.readFileSync(at('../migrations/' + f), 'utf8')));
db.exec(fs.readFileSync(SQL, 'utf8'));
if (!dump.props) Object.entries(props).forEach(([k, v]) => db.prepare('INSERT INTO kv VALUES (?, ?, ?)').run(k, v, T0));
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a), all: async () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })) }),
  first: async () => { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; }, run: async () => db.prepare(sql).run(...args),
});
let gasCalls = 0;
const env = { BACKEND: 'd1', GAS_URL: 'https://gas.invalid/', DB: { prepare: sql => stmt(sql), batch: async list => { const out = []; for (const s of list) out.push(await s.all()); return out; } } };
globalThis.fetch = async url => { if (String(url).startsWith(env.GAS_URL)) { gasCalls++; return new Response('{"result":"轉給舊後端"}'); } return new Response(coinFile(url)); };

// ===== 比 =====
// 唯一允許不一樣的：排行榜舊的有快取，refreshed 看的是這次有沒有重算
const ignore = new Set(['refreshed']);
function diff(a, b, path = '') {
  if (Object.is(a, b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...ks].filter(k => !ignore.has(k)).flatMap(k => (k in a && k in b ? diff(a[k], b[k], `${path}.${k}`) : [`${path}.${k} 只有${k in a ? '舊' : '新'}的有`]));
  }
  return [`${path}：舊 ${JSON.stringify(a)?.slice(0, 80)}｜新 ${JSON.stringify(b)?.slice(0, 80)}`];
}
const tally = {};
let bad = 0;
async function check(label, input, query) {
  const oldText = query ? gas.doGet({ parameter: query }).text : gas.doPost({ postData: { contents: JSON.stringify(input) } }).text;
  const url = 'https://w.invalid/' + (query ? '?' + new URLSearchParams(query) : '');
  const res = await worker.fetch(new Request(url, query ? {} : { method: 'POST', body: JSON.stringify(input) }), env);
  const newText = await res.text(), o = JSON.parse(oldText), n = JSON.parse(newText);
  const d = res.headers.get('X-Backend') !== 'd1' ? ['沒有走新後端'] : diff(o, n);
  // 欄位順序也要一樣（拿掉允許不同的再比文字）
  if (!d.length) { const t = x => JSON.stringify(x, (k, v) => (ignore.has(k) ? undefined : v)); if (t(o) !== t(n)) d.push('內容一樣但欄位順序不同'); }
  const s = (tally[label] ||= { n: 0, bad: 0, bytes: 0, err: 0 });
  s.n++; s.bytes += newText.length; if (o.result === 'error' || o.result === 'unauthorized') s.err++;
  if (d.length) { s.bad++; bad++; if (s.bad <= 3) { console.log(`✗ ${label}`); d.slice(0, 6).forEach(x => console.log('    ' + x)); } }
}
const sessions = db.prepare('SELECT session FROM sessions').all().map(r => r.session);
const fresh = () => { cache.clear(); };   // 舊後端每小時限流、快取不要影響比對

for (const back of [0, 9 * 3600e3, 17 * 3600e3]) {   // 匯出那一刻，再往前兩個時間（早上、前一天晚上出晚報後）：行情、倒數、今天許了幾個願都跟時間有關
  NOW = T0 - back; fresh();
  if (!back) {
    await check('ping', { type: 'ping' });
    await check('首頁月曆', null, { action: 'bookings' });
    await check('留言板', null, { action: 'getReviews' });
    for (const { id } of db.prepare('SELECT id FROM bookings').all()) await check('入住券', null, { action: 'getTicket', id });
    await check('入住券（不存在）', null, { action: 'getTicket', id: 'nope' });
  }
  await check('公告', { type: 'announce' });
  // 這一格的價格還沒算出來的話（整點後還沒人開股市），舊後端會當場補算；新後端的只讀請求不補（以後交給排程），所以往前找到有價格的整點再比
  const slotNow = () => { const t = NOW + 8 * 3600e3, d = Math.floor(t / 864e5), h = Math.floor((t % 864e5) / 3600e3); return h < 9 ? d * 16 - 1 : d * 16 + h - 9; };
  const lastSlot = db.prepare('SELECT max(slot) AS s FROM stock_prices').get().s, was = NOW;
  while (slotNow() > lastSlot) NOW -= 3600e3;
  if (NOW !== was) console.log(`股市：這一格還沒有價格，往前 ${(was - NOW) / 3600e3} 小時比`);
  await check('股市行情', { type: 'stockQuote' });
  NOW = was;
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
if (gasCalls) console.log(`有 ${gasCalls} 次還沒搬、轉給舊後端`);
console.log(bad ? `\n有 ${bad} 次不一樣` : '\n全部一樣');
process.exit(bad ? 1 : 0);
