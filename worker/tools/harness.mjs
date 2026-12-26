// 新舊比對的場地（2026-12-13）：一邊是整份 Code.gs 跑在假的試算表上，一邊是這個 Worker 跑在本機 SQLite（當 D1）上，用同一份匯出的真資料。
// 時間停在匯出那一刻（改 clock.now 可以往前往後）。不會連網、不會動到線上的資料。compare.mjs、compare_wallet.mjs 共用。
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { Utilities } from '../src/d1/host.js';
import worker from '../src/index.js';

const [, , DUMP, SQL] = process.argv;
if (!DUMP || !SQL) { console.error('用法：node tools/這支.mjs <匯出的 json> <轉出來的 sql>'); process.exit(1); }
export const dump = JSON.parse(fs.readFileSync(DUMP, 'utf8'));
const at = p => fileURLToPath(new URL(p, import.meta.url));
// 舊的匯出檔沒有指令碼屬性：放幾個假的，兩邊一樣，讓公告、國安基金、創始執行長也比得到
export const T0 = dump.at;
const founder = (dump.sheets.Saves || []).find(r => r[2] === 'company')?.[1] || '';
const props = dump.props || {
  ANNOUNCE: JSON.stringify({ text: '比對用的公告', at: new Date(T0 - 3600e3).toISOString(), until: '' }), COMPANY_FOUNDER: founder, sportFullAt: String(T0 - 3600e3),
  STOCK_SEED: 'compare', STOCK_NEWS2_DAY: '1',
  // 兩次國安基金：匯出那天的，和第四天到第六天的（compare_market 會走到）
  STOCK_FUNDS: JSON.stringify([[0, 0, ['2701', '2708']], [3, 5, ['2702', '2705', '2709']]].map(([a, b, codes], i) => {
    const day = Math.floor((T0 + 8 * 3600e3) / 864e5);
    return { id: 'f' + (i + 1), at: T0 - 7200e3 + a * 864e5, codes, say: '比對用', pct: 0.04, from: (day + a) * 16 + 2, to: (day + b) * 16 + 15 };
  })),
};

// ===== 時間停住 =====
const RealDate = Date;
export const clock = { now: T0 };
globalThis.Date = class Date extends RealDate { constructor(...a) { super(...(a.length ? a : [clock.now])); } static now() { return clock.now; } };

// ===== 舊後端：假的 Google 服務 =====
const cell = v => (v && typeof v === 'object' && typeof v.$t === 'number' ? new Date(v.$t) : v);
export const sheetsData = {};
Object.entries(dump.sheets).forEach(([n, rows]) => { sheetsData[n] = rows.map(r => r.map(cell)); });
(dump.archives || []).forEach(a => { if (sheetsData[a.sheet]) sheetsData[a.sheet].splice(1, 0, ...a.rows.slice(1).map(r => r.map(cell))); });   // 封存的接回最前面
const clean = v => (v == null ? '' : typeof v === 'string' ? v.replace(/^'/, '') : v);   // 試算表會吃掉開頭的 '
function sheet(rows, name = '') {
  const grid = (r, c, n, m) => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? ''));
  const self = {
    getLastRow: () => rows.length, getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
    getDataRange: () => self.getRange(1, 1, Math.max(1, rows.length), Math.max(1, self.getLastColumn())),
    getRange: (r, c, n = 1, m = 1) => ({
      getValues: () => grid(r, c, n, m), getValue: () => grid(r, c, 1, 1)[0][0],
      setValues: v => { v.forEach((row, i) => { while (rows.length < r + i) rows.push([]); row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = clean(x); }); }); },
      setValue: v => { while (rows.length < r) rows.push([]); rows[r - 1][c - 1] = clean(v); }, clearContent() {}, setNumberFormat() { return this; },
      createTextFinder: t => ({ matchEntireCell() { return this; }, findNext: () => { for (let i = 0; i < n; i++) if (String(rows[r - 1 + i]?.[c - 1]) === String(t)) return { getRow: () => r + i }; return null; } }),
    }),
    appendRow: row => { rows.push(row.map(clean)); }, setFrozenRows() {}, deleteRow: r => rows.splice(r - 1, 1), getMaxRows: () => 1e4, getMaxColumns: () => 80, clearContents() { rows.length = 0; }, getName: () => name,
  };
  return self;
}
const book = { getId: () => 'SHEET', getSheetByName: n => (sheetsData[n] ? sheet(sheetsData[n], n) : null), insertSheet: n => sheet(sheetsData[n] = [], n), getSheets: () => Object.keys(sheetsData).map(n => sheet(sheetsData[n], n)) };
export const cache = new Map();
// 舊後端寄的信（給主人的）收在這裡，不會真的寄
export const mails = [];
export const bag = { OWNER_EMAIL: 'owner@example.invalid', ...props, STOCK_SEED: props.STOCK_SEED || 'compare', STOCK_NEWS2_DAY: props.STOCK_NEWS2_DAY || '1' };
const until = new Map(), live = k => { if (cache.has(k) && until.get(k) <= clock.now) cache.delete(k); return cache.get(k) ?? null; };   // 快取會過期（沒寫秒數是 10 分鐘）
const cacheApi = { get: live, put: (k, v, sec = 600) => { cache.set(k, v); until.set(k, clock.now + sec * 1000); }, getAll: ks => Object.fromEntries(ks.filter(k => live(k) !== null).map(k => [k, cache.get(k)])), putAll: (m, sec) => Object.entries(m).forEach(([k, v]) => cacheApi.put(k, v, sec)), remove: k => cache.delete(k) };
// 假的 TPVL 官網：web.tpvl 放一個回 { status, html } 的函式，兩邊爬到的一樣
export const web = { tpvl: () => ({ status: 503, html: '' }), gas: null };   // web.gas：test_cron 才接，其他測試連到舊後端就是錯的
const TPVL = 'https://tpvl.tw/matches';
const coinFile = url => { const m = String(url).match(/assets\/coin2\/([\w/]+\.json)$/); if (!m) throw new Error('比對時不連網：' + url); return fs.readFileSync(at('../../assets/coin2/' + m[1]), 'utf8'); };
// 假的 LINE：token 是 JSON 字串 { sub, name, picture }，不是 JSON 就當作驗證不過
const VERIFY = 'https://api.line.me/oauth2/v2.1/verify';
const lineUser = token => { try { return { aud: '2012419790', ...JSON.parse(token) }; } catch { return null; } };
const lineReply = token => { const u = lineUser(token); return { getResponseCode: () => (u ? 200 : 400), getContentText: () => JSON.stringify(u || {}) }; };
export const services = {
  SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() {} }, CacheService: { getScriptCache: () => cacheApi },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => bag[k] ?? null, setProperty: (k, v) => { bag[k] = String(v); }, deleteProperty: k => { delete bag[k]; }, getProperties: () => ({ ...bag }) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities: Object.assign(Object.create(Utilities), { sleep() {} }),
  UrlFetchApp: { fetch: (url, o) => (url === VERIFY ? lineReply(o.payload.id_token) : url === TPVL ? { getResponseCode: () => web.tpvl().status, getContentText: () => web.tpvl().html } : { getResponseCode: () => 200, getContentText: () => coinFile(url) }) },
  ContentService: { createTextOutput: t => ({ text: t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  Logger: { log() {} }, MailApp: { sendEmail: m => mails.push(m) }, DriveApp: {}, ScriptApp: {},
};
export const gas = new Function(...Object.keys(services), fs.readFileSync(at('../../apps-script/XiaodaoRules.gs'), 'utf8') + '\n' + fs.readFileSync(at('../../apps-script/Code.gs'), 'utf8') + '\n' + fs.readFileSync(at('../../apps-script/Rollback.gs'), 'utf8') + '\nreturn { doGet, doPost, backupD1, rollbackFromD1, cronNews, cronSport, cronBoard, cronMonthly, cronBackup };')(...Object.values(services));

// ===== 新後端：SQLite 當 D1 =====
export const db = new DatabaseSync(':memory:');
fs.readdirSync(at('../migrations')).filter(f => f.endsWith('.sql')).sort().forEach(f => db.exec(fs.readFileSync(at('../migrations/' + f), 'utf8')));
db.exec(fs.readFileSync(SQL, 'utf8'));
if (!dump.props) Object.entries(props).forEach(([k, v]) => db.prepare('INSERT INTO kv VALUES (?, ?, ?)').run(k, v, T0));
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a), exec: () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })) }),
  // 每次查詢都讓一下，同時送的請求才會真的交錯（跟線上一樣）
  async all() { await pause(); return this.exec(); },
  async first() { await pause(); return this.exec().results[0] ?? null; },
  async run() { await pause(); return this.exec(); },
});
const pause = () => new Promise(r => setImmediate(r));
// 跟 D1 一樣：batch 是一筆交易，中間有一句失敗就全部不算
async function batch(list) {
  await pause();
  db.exec('BEGIN');
  try { const out = list.map(s => s.exec()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export const env = { BACKEND: 'd1', GAS_URL: 'https://gas.invalid/', DB: { prepare: sql => stmt(sql), batch }};
Object.defineProperty(env, 'LIVE', { enumerable: true, get: () => env.DB });   // 正式、測試在這裡是同一個（比對工具會換掉 DB）
globalThis.fetch = async (url, o) => {
  if (url === VERIFY) { await pause(); const u = lineUser(o.body.get('id_token')); return new Response(JSON.stringify(u || {}), { status: u ? 200 : 400 }); }
  if (String(url).startsWith(env.GAS_URL)) { if (web.gas) return web.gas(o); throw new Error('測試模式不可以連到舊後端'); }
  if (url === TPVL) { await pause(); const r = web.tpvl(); return new Response(r.html, { status: r.status }); }
  return new Response(coinFile(url));
};

// 兩邊各送一次同樣的請求
export const askOld = (input, query) => JSON.parse((query ? gas.doGet({ parameter: query }) : gas.doPost({ postData: { contents: JSON.stringify(input) } })).text);
export async function askNew(input, query) {
  const res = await worker.fetch(new Request('https://w.invalid/' + (env.BACKEND === 'd1' ? '' : 'd1') + (query ? '?' + new URLSearchParams(query) : ''), query ? {} : { method: 'POST', body: JSON.stringify(input) }), env);
  if (res.headers.get('X-Backend') !== 'd1') throw new Error('沒有走新後端');
  return res.json();
}
// 哪裡不一樣（ignore 的 key 不比）
export function diff(a, b, ignore = new Set(), path = '') {
  if (Object.is(a, b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...ks].filter(k => !ignore.has(k)).flatMap(k => (k in a && k in b ? diff(a[k], b[k], ignore, `${path}.${k}`) : [`${path}.${k} 只有${k in a ? '舊' : '新'}的有`]));
  }
  return [`${path}：舊 ${JSON.stringify(a)?.slice(0, 80)}｜新 ${JSON.stringify(b)?.slice(0, 80)}`];
}

// 兩邊存的每個玩家、每一欄
export function playersDiff() {
  const J = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } }, num = v => Number(v) || 0;
  const oldState = Object.fromEntries(sheetsData.Players.slice(1).map(r => [r[1], { name: String(r[2] ?? ''), picture: String(r[3] ?? ''), money: num(r[4]), spent: num(r[5]), earned: J(r[6], {}), updated: +r[7], gongde: J(r[8], {}), shop: J(r[9], {}), stock: J(r[11], {}), nick: String(r[12] ?? ''), avatar: String(r[13] ?? ''), coin: J(r[14], {}) }]));
  const newState = {};
  db.prepare('SELECT * FROM players').all().forEach(r => { newState[r.line_id] = { name: r.name, picture: r.picture, money: r.money, spent: r.spent, earned: {}, updated: r.updated_at, gongde: J(r.gongde), shop: J(r.shop), stock: J(r.stock), nick: r.nick, avatar: r.avatar, coin: J(r.coin) }; });
  db.prepare('SELECT * FROM player_earned').all().forEach(r => { newState[r.line_id].earned[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  return { differ: diff(oldState, newState), list: Object.values(newState) };
}
