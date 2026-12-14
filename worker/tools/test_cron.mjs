#!/usr/bin/env node
// 寄信、定時自動跑、備份的測試（2026-12-14）。寄信和備份兩邊都跑真的程式：Worker 和 Code.gs。不會真的寄信、不連網。
//   cd worker && node tools/test_cron.mjs data/匯出檔.json data/import.sql
import { clock, db, env, web, gas, bag, mails, services, cache, sheetsData, askNew, askOld, diff } from './harness.mjs';
import worker from '../src/index.js';
import { sendMails } from '../src/d1/mail.js';
import { clean } from '../src/d1/cron.js';
import { rulesWith } from '../src/d1/host.js';

const fails = [], ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
console.warn = console.error = () => {};   // 故意弄壞的錯誤訊息不用印
const R = rulesWith(), KEY = 'k'.repeat(64), n = (sql, ...a) => db.prepare(sql).get(...a).n, left = () => n('SELECT count(*) n FROM mails'), kv = k => db.prepare('SELECT value FROM kv WHERE key = ?').get(k)?.value;
const fail = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
const tick = async at => { clock.now = at; await worker.scheduled({ scheduledTime: at }, env); };
const put = (k = 1) => { for (let i = 0; i < k; i++, clock.now++) db.prepare("INSERT INTO mails (kind, subject, body, created_at) VALUES ('owner', ?, '內文', ?)").run('信' + i, clock.now); };
let calls = 0, mode = 'ok';
web.gas = async o => {
  calls++; await new Promise(r => setImmediate(r));
  if (mode === 'down') throw new Error('連線失敗');
  const out = gas.doPost({ postData: { contents: o.body } }).text;
  if (mode === 'lost') throw new Error('逾時');          // Apps Script 寄了，回應沒收到
  return new Response(mode === 'html' ? '<html>Google 出錯</html>' : out);
};
db.exec('DELETE FROM mails');

// ===== 寄信 =====
const book = async (d, name = '測試旅人') => {
  const jobs = [], res = await worker.fetch(new Request('https://w.invalid/', { method: 'POST', body: JSON.stringify({ type: 'booking', guest_name: name, phone: '0900000000', email: 'guest@example.invalid', guests: 2, check_in: `2028-0${d}-01`, check_out: `2028-0${d}-02` }) }), env, { waitUntil: p => jobs.push(p) });
  const out = await res.json(); await Promise.all(jobs); return out;
};
let r = await book(1);
ok('沒設密鑰：訂房照樣成功，信留著、沒有去叫 Apps Script', r.result === 'success' && left() === 1 && calls === 0);
env.WORKER_KEY = KEY;
ok('Apps Script 沒設密鑰：不寄、信留著', /密鑰不對/.test(await fail(() => sendMails(env))) && left() === 1 && !mails.length);
bag.WORKER_KEY = 'x'.repeat(64);
ok('兩邊密鑰不一樣：不寄、信留著', /密鑰不對/.test(await fail(() => sendMails(env))) && left() === 1 && !mails.length);
bag.WORKER_KEY = 'short'; env.WORKER_KEY = 'short';
ok('密鑰太短：兩邊都不收', /密鑰不對/.test(await fail(() => sendMails(env))) && (await askNew({ type: 'workerExport', key: 'short' })).result === 'unauthorized');
bag.WORKER_KEY = env.WORKER_KEY = KEY;
r = await book(2);
ok('訂房完馬上寄，之前留著的一起寄，寄完資料庫不留', r.result === 'success' && mails.length === 2 && left() === 0);
ok('只寄給主人、不會寄給旅人', mails.every(m => m.to === 'owner@example.invalid'));
ok('對方硬塞收件人也沒用', gas.doPost({ postData: { contents: JSON.stringify({ type: 'workerMail', key: KEY, to: 'evil@example.invalid', mails: [{ id: 'e1', to: 'evil@example.invalid', kind: 'guest', subject: 'a\nBcc: evil@example.invalid', body: 'b' }] }) } }) && mails.at(-1).to === 'owner@example.invalid' && !/\n/.test(mails.at(-1).subject));
ok('正式上線後標題沒有「測試」', !/測試）/.test(mails[0].subject));
clock.now++; env.BACKEND = 'gas'; put(); await sendMails(env); env.BACKEND = 'd1';
ok('還在搬家時標題有「（測試）」', mails.at(-1).subject.startsWith('（測試）'));
mode = 'down'; put(3); const before = mails.length;
ok('連不上：三封都留著', /3 封沒寄出去/.test(await fail(() => sendMails(env))) && left() === 3 && n('SELECT count(*) n FROM mails WHERE sent_at IS NOT NULL') === 0);
mode = 'html';
ok('Apps Script 回的不是資料：留著', /沒寄出去/.test(await fail(() => sendMails(env))) && left() === 3);
ok('剛才其實寄了、只是回應壞掉：再試不會寄第二次', (mode = 'ok', await sendMails(env), left() === 0) && mails.length === before + 3);
mode = 'lost'; put(2); const b2 = mails.length; await fail(() => sendMails(env)); mode = 'ok'; await sendMails(env);
ok('回應沒收到：再試也不會寄兩封', mails.length === b2 + 2 && left() === 0);
put(5); const b3 = mails.length; await Promise.all(Array.from({ length: 12 }, () => sendMails(env)));
ok('12 個人同時來寄：五封各寄一次', mails.length === b3 + 5 && left() === 0);
put(); db.prepare('UPDATE mails SET sent_at = ?').run(clock.now); const b4 = mails.length;
await sendMails(env); const held = mails.length === b4; clock.now += 11 * 60e3; await sendMails(env);
ok('寄到一半 Worker 斷掉：十分鐘後補寄', held && mails.length === b4 + 1 && left() === 0);
clock.now += 864e5; cache.clear(); const b5 = mails.length; put(60); for (let i = 0; i < 8; i++) await fail(() => sendMails(env));
ok('一天最多 50 封，其他的隔天再寄', mails.length === b5 + 50 && left() === 10);
clock.now += 864e5; await sendMails(env); ok('隔天寄完', mails.length === b5 + 60 && left() === 0);

// ===== 定時自動跑 =====
// 完全沒人打開網頁，只有排程，走十天；舊後端拿來當答案（它是有人打開就補）
const M5 = 300e3, twDay = t => Math.floor((t + 8 * 3600e3) / 864e5);
web.tpvl = () => ({ status: 503, html: '' });
const prices = () => db.prepare('SELECT * FROM stock_prices ORDER BY slot').all();
let at = Math.ceil(clock.now / M5) * M5, gap = 0, late = 0;
// 最新的資料可能剛好沒有人押著注（2026-12-14 踩過）：挑最早還沒打的那場，自己放兩注
{ const m = db.prepare("SELECT id FROM sport_matches WHERE start_at > ? AND home_sets IS NULL ORDER BY start_at LIMIT 1").get(clock.now); if (!m) throw new Error('資料裡沒有還沒打的比賽'); const p = db.prepare('SELECT line_id FROM players LIMIT 2').all(); p.forEach((x, k) => db.prepare("INSERT INTO bets (id, line_id, match_id, kind, pick, amount, created_at) VALUES (?, ?, ?, 'win', 'home', 1000, ?)").run('Btest' + k, x.line_id, m.id, clock.now)); }
const openBets = n("SELECT count(*) n FROM bets WHERE status = 'open'");
for (let i = 0; i < 288 * 10; i++, at += M5) {
  await tick(at);
  if (at % 3600e3 === 0) askOld({ type: 'stockQuote' });   // 舊後端每小時有人打開一次
  if (at % 3600e3 === 0 && n('SELECT max(slot) n FROM stock_prices') !== R.stockSlotAt(at)) gap++;
  if (at % 3600e3 === 0 && !n('SELECT count(*) n FROM news WHERE day = ?', R.stockNewsDay(at))) late++;
}
ok('十天沒人開：每個整點的股價都準時有、晚報九點準時出', gap === 0 && late === 0, `股價到第 ${n('SELECT max(slot) n FROM stock_prices')} 格`);
const codes = R.STOCKS.map(s => s.code), oldP = new Map(sheetsData.Prices.slice(1).map(x => [x[0], x])), head = sheetsData.Prices[0];
ok('排程補的股價跟舊後端一樣', prices().every(p => { const o = oldP.get(p.slot), q = JSON.parse(p.prices); return o && codes.every(c => Number(o[head.findIndex(h => h.startsWith(c + ' '))]) === Number(q[c] ?? 0)); }) && oldP.size === prices().length);
ok('沒人開也會退錢（官網一直壞掉，開賽三天沒結果）', openBets > 0 && n("SELECT count(*) n FROM bets WHERE status = 'open' AND match_id IN (SELECT id FROM sport_matches WHERE start_at < ?)", at - 3 * 864e5 - M5 * 3) === 0, `原本開著 ${openBets} 注`);
ok('每件事都有留紀錄', ['job:stock', 'job:sport', 'job:clean', 'job:mail'].every(kv), `${kv('job:clean')}｜${kv('job:mail')}`);
// 一件壞掉，信照寄
put(); const realDB = env.DB, b6 = mails.length; at = Math.ceil(at / (3 * M5)) * 3 * M5 + 3600e3;
env.DB = { ...realDB, prepare: s => { if (/FROM stock_prices/.test(s)) throw new Error('故意壞掉'); return realDB.prepare(s); } };
await tick(at); env.DB = realDB;
ok('股價那件壞掉：記下原因，信照寄', /故意壞掉/.test(kv('job:stock')) && mails.length === b6 + 1);

// ===== 清理 =====
const now = clock.now, D = 864e5; db.exec('DELETE FROM wallet_syncs; DELETE FROM limits');
const who = db.prepare('SELECT line_id id FROM players LIMIT 1').get().id, players = JSON.stringify(db.prepare('SELECT * FROM players').all());
for (const [i, d] of [1, 29, 31, 400].entries()) db.prepare('INSERT INTO wallet_syncs VALUES (?, ?, ?)').run(who, 's' + i, now - d * D);
db.exec('DELETE FROM sessions'); for (const [i, d] of [1, 89, 91].entries()) db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run('p' + i, who, now - 200 * D, now - d * D);
db.prepare('INSERT INTO limits VALUES (?, 1, ?), (?, 1, ?)').run('a', now - 1, 'b', now + 1);
put(); db.prepare('UPDATE mails SET created_at = ?').run(now - 8 * D); put();
db.exec("DELETE FROM kv WHERE key = 'cleanDay'");
const said = await Promise.all([clean(env, now), clean(env, now)]);
ok('清理：只刪過期的（流水號 30 天、通行證 90 天、次數限制、寄不出去的信 7 天）', n('SELECT count(*) n FROM wallet_syncs') === 2 && n('SELECT count(*) n FROM sessions') === 2 && n('SELECT count(*) n FROM limits') === 1 && left() === 1 && players === JSON.stringify(db.prepare('SELECT * FROM players').all()), said[0]);
ok('同一天只清一次，過了凌晨四點再清', (await clean(env, now)) === null && /清掉/.test(await clean(env, (twDay(now) + 1) * D - 4 * 3600e3 + 1)));

// ===== 備份 =====
ok('沒帶密鑰、密鑰不對：拿不到', (await askNew({ type: 'workerExport' })).result === 'unauthorized' && (await askNew({ type: 'workerExport', key: 'z'.repeat(64) })).result === 'unauthorized');
ok('表的名字亂填：拿不到', (await askNew({ type: 'workerExport', key: KEY, table: 'sessions' })).result === 'error' && (await askNew({ type: 'workerExport', key: KEY, table: 'players; DROP TABLE players' })).result === 'error');
// 先一頁一頁拿好，再讓 Code.gs 的 backupD1 照同樣順序來拿（Apps Script 的連線是同步的）
const evil = '=IMPORTXML("http://x","y")'; db.prepare("UPDATE players SET name = ? WHERE line_id = ?").run(evil, who);
const pages = new Map(), page = async (table, after) => { const body = JSON.stringify({ type: 'workerExport', key: KEY, table, after }), out = await askNew(JSON.parse(body)); pages.set(body, JSON.stringify(out)); return out; };
const { tables } = await page();
for (const t of tables) { let after = 0; do after = (await page(t, after)).next; while (after); }
const files = [], grids = {}, sheetOf = name => grids[name] && ({ getName: () => name, clearContents() { grids[name] = []; }, getMaxRows: () => 1e6, getMaxColumns: () => 99, getLastRow: () => grids[name].length, getRange: () => ({ setValues: v => { if (v.some(x => x.length !== v[0].length)) throw new Error('欄數不一樣'); if (v.flat().some(x => String(x).length > 50000)) throw new Error('一格太長'); grids[name] = v; } }), setFrozenRows() {} });
const ss = { getId: () => 'SS', getSheetByName: t => sheetOf(t) || null, insertSheet: t => { grids[t] = []; return sheetOf(t); }, getSheets: () => Object.keys(grids).map(sheetOf), deleteSheet: s => { delete grids[s.getName()]; } };
const folder = { getId: () => 'F', isTrashed: () => false, createFile: b => files.push(b), getFiles: () => { let i = 0; const list = files.map((b, k) => ({ getName: () => b.name, getDateCreated: () => new Date(k), setTrashed() { b.trash = true; } })); return { hasNext: () => i < list.length, next: () => list[i++] }; } };
Object.assign(services.SpreadsheetApp, { create: () => { grids['工作表1'] = []; return ss; }, openById: () => ss });
Object.assign(services.DriveApp, { getFolderById: () => folder, getFoldersByName: () => ({ hasNext: () => true, next: () => folder }), getFileById: () => ({ isTrashed: () => false, moveTo() {} }) });
Object.assign(services.Utilities, { newBlob: (text, type, name) => ({ text, name }), zip: (b, name) => ({ name, text: b[0].text, getBytes: () => b[0].text }) });
services.UrlFetchApp.fetch = (url, o) => { const t = pages.get(o.payload); if (!t) throw new Error('沒拿過這一頁：' + o.payload.replace(KEY, '…')); return { getResponseCode: () => 200, getContentText: () => t }; };
for (let i = 0; i < 95; i++) files.push({ name: '丼步喱新後端備份-舊' });
files.push({ name: '丼步喱備份-舊後端的' });
const out = gas.backupD1(), zip = JSON.parse(files.at(-1).text);
const bad = tables.filter(t => {
  const rows = db.prepare(`SELECT * FROM ${t}`).all().filter(x => x.key !== 'STOCK_SEED').map(x => JSON.stringify(Object.values(x))).sort();
  return diff(rows, zip.tables[t].rows.map(x => JSON.stringify(x)).sort()).length;
});
ok('備份的 zip：每張表每一列每一格都跟資料庫一樣', !bad.length, out.msg + (bad.length ? '；不一樣：' + bad : ''));
ok('備份裡沒有股價的鑰匙、通行證、待寄的信、密鑰', kv('STOCK_SEED') && !files.at(-1).text.includes('STOCK_SEED') && !tables.some(t => /session|mail/.test(t)) && !files.at(-1).text.includes(KEY));
ok('超過 90 份的舊備份才丟，舊後端的備份不動', files.filter(f => f.trash).length === 6 && !files.find(f => f.name === '丼步喱備份-舊後端的').trash);
const P = grids.players, col = c => P[0].indexOf(c), mine = P.find(x => x[col('line_id')] === "'" + who);
ok('試算表：別人取名「=…」不會變成公式、電話開頭的 0 還在、時間看得懂', mine[col('name')] === "'" + evil && grids.bookings.some(x => x.includes("'0900000000")) && /^'20\d\d-\d\d-\d\d \d\d:/.test(mine[col('updated_at')]) && !grids['工作表1']);

console.log(fails.length ? `\n有 ${fails.length} 項沒過` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
