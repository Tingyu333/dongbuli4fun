#!/usr/bin/env node
// 紀念幣買賣明細（coinHist，2026-12-22）的測試，只跑新後端。不用匯出檔，自己開一個空的資料庫：
//   cd worker && node tools/test_coin_hist.mjs
// 只看得到自己的、新的在前、分頁不重複不漏（同一毫秒的也是）、只看一種、亂送的值不會壞、有用到索引。
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../src/index.js';

const db = new DatabaseSync(':memory:'), dir = new URL('../migrations/', import.meta.url);
readdirSync(dir).filter(f => f.endsWith('.sql')).sort().forEach(f => db.exec(readFileSync(new URL(f, dir), 'utf8')));
let lastSql = '';
const DB = { prepare(sql) { let a = []; const s = { bind: (...x) => { a = x; return s; }, all: async () => { lastSql = sql; return { results: db.prepare(sql).all(...a) }; }, first: async () => db.prepare(sql).get(...a) || null, run: async () => db.prepare(sql).run(...a) }; return s; } };
const env = { BACKEND: 'd1', LIVE: DB, DB };
const ask = async body => (await worker.fetch(new Request('https://x.test/', { method: 'POST', body: JSON.stringify(body) }), env)).json();

const fails = [], ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more && !cond ? '：' + more : ''}`); if (!cond) fails.push(name); };
const SA = '11111111-1111-1111-1111-111111111111', SB = '22222222-2222-2222-2222-222222222222', now = Date.now();
db.exec('PRAGMA foreign_keys = OFF');
const cols = db.prepare('PRAGMA table_info(sessions)').all().filter(c => c.notnull && c.dflt_value === null && !['session', 'line_id', 'last_used'].includes(c.name)).map(c => c.name);
[[SA, 'Ua'], [SB, 'Ub']].forEach(([s, u]) => db.prepare(`INSERT INTO sessions (session, line_id, last_used${cols.map(c => ', ' + c).join('')}) VALUES (?, ?, ?${cols.map(() => ', ?').join('')})`).run(s, u, now, ...cols.map(() => now)));
const put = db.prepare('INSERT INTO coin_trades (line_id, coin, kind, dir, lev, units, price, amount, fee, pl, money, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
for (let i = 0; i < 75; i++) put.run('Ua', i % 3 ? 'c1' : 'c4', i % 2 ? 'buy' : 'open', i % 2 ? '' : 'up', i % 2 ? null : 10, i % 2 ? 1.5 : null, 100 + i, 1000 + i, 5, i % 5 ? 0 : null, 9, now - 1e6 + Math.floor(i / 4));   // 每 4 筆同一毫秒
put.run('Ub', 'c1', 'boom', 'up', 100, null, 99, 500, 0, -500, null, now);

ok('沒登入擋掉', (await ask({ type: 'coinHist' })).result === 'unauthorized');
const p1 = await ask({ type: 'coinHist', session: SA });
ok('一頁 30 筆、新的在前', p1.list.length === 30 && p1.more && p1.list[0].amount === 1074, JSON.stringify(p1).slice(0, 200));
let got = [], before, r, n = 0;
do { r = await ask({ type: 'coinHist', session: SA, before }); got.push(...r.list); const z = r.list.at(-1); before = [z.t, z.id]; } while (r.more && ++n < 9);
ok('翻到底不重複、不漏', got.length === 75 && new Set(got.map(x => x.id)).size === 75 && got.every((x, i) => !i || got[i - 1].t >= x.t), String(got.length));
r = await ask({ type: 'coinHist', session: SA, key: 'c4' });
ok('只看一種', r.list.length === 25 && !r.more && r.list.every(x => x.key === 'c4'));
r = await ask({ type: 'coinHist', session: SB });
ok('只看得到自己的', r.list.length === 1 && r.list[0].kind === 'boom' && r.list[0].pl === -500);
ok('不回錢包餘額和 line_id', !('money' in r.list[0]) && !JSON.stringify(r).includes('Ub'));
for (const bad of [5, 'x', [1], ['a', 'b'], [1e99, 0], {}, null]) { r = await ask({ type: 'coinHist', session: SA, before: bad, key: "c1' OR 1=1" }); if (r.result !== 'success' || r.list.length !== 30) break; }
ok('亂送的值當作沒給', r.result === 'success' && r.list.length === 30, JSON.stringify(r).slice(0, 200));
const plan = db.prepare('EXPLAIN QUERY PLAN ' + lastSql).all('Ua', now, 0, '').map(x => x.detail).join(' ');
ok('有用到索引、不用另外排序', /coin_trades_line_id/.test(plan) && !/TEMP B-TREE/.test(plan), plan);
console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
