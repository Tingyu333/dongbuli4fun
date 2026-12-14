#!/usr/bin/env node
// 切換夜的對帳（2026-12-14）：匯進 Cloudflare 的資料，跟匯出檔是不是一模一樣。不印玩家的名字、電話。
//   1. npx wrangler@4 d1 export dongbuli --remote --output data/d1.sql        把線上的資料庫整份抓回來
//   2. node tools/check_import.mjs data/匯出檔.json data/import.sql data/d1.sql
// 兩種比法：①線上每張表每一列，跟 import.sql 應該匯進去的比 ②直接從匯出檔加總（不經過轉換工具），跟線上的加總比。有一項不對就不要切換。
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const [, , JSON_FILE, SQL, D1] = process.argv;
if (!D1) { console.error('用法：node tools/check_import.mjs <匯出的 json> <轉出來的 sql> <wrangler d1 export 抓回來的 sql>'); process.exit(2); }
const dump = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')), at = p => fileURLToPath(new URL(p, import.meta.url));
const want = new DatabaseSync(':memory:'), got = new DatabaseSync(':memory:');
fs.readdirSync(at('../migrations')).filter(f => f.endsWith('.sql')).sort().forEach(f => want.exec(fs.readFileSync(at('../migrations/' + f), 'utf8')));
want.exec(fs.readFileSync(SQL, 'utf8')); got.exec(fs.readFileSync(D1, 'utf8'));

let bad = 0;
const line = (ok, name, a, b) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name}：${a}${ok ? '' : `，線上是 ${b}`}`); };
const n = v => Number(v).toLocaleString('en-US');

// ===== ① 一列一列比 =====
const names = d => d.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%cf_%' AND name <> 'd1_migrations' ORDER BY name").all().map(t => t.name);
const index = d => d.prepare("SELECT name FROM sqlite_schema WHERE type = 'index' AND sql IS NOT NULL ORDER BY name").all().map(t => t.name).join(' ');
const A = names(want), B = names(got);
line(A.join() === B.join(), '有哪些表', `${A.length} 張`, B.join(' '));
line(index(want) === index(got), '索引', `${index(want).split(' ').length} 個`, index(got));
let rows = 0;
A.filter(t => B.includes(t)).forEach(t => {
  const cols = want.prepare(`SELECT name FROM pragma_table_info('${t}')`).all().map(c => c.name), list = d => d.prepare(`SELECT ${cols.join(', ')} FROM ${t}`).all().map(r => JSON.stringify(Object.values(r))).sort();
  let a, b; try { a = list(want); b = list(got); } catch (e) { return line(false, t, '欄位不一樣', e.message); }
  // 排程會自己記的東西不算：切換前 Worker 已經在跑
  if (t === 'kv') { const f = x => !/^\["(job:|cleanDay)/.test(x); a = a.filter(f); b = b.filter(f); }
  const diff = a.length === b.length ? a.filter((x, i) => x !== b[i]).length : -1; rows += a.length;
  if (diff) line(false, t, `${n(a.length)} 列`, diff < 0 ? `${n(b.length)} 列` : `${n(diff)} 列內容不一樣`);
});
console.log(`  一共比了 ${n(rows)} 列`);

// ===== ② 直接從匯出檔加總 =====
const S = name => (dump.sheets[name] || []).slice(1), sum = (list, f) => list.reduce((t, r) => t + (Number(f(r)) || 0), 0), one = (sql, ...a) => Object.values(got.prepare(sql).get(...a))[0] ?? 0;
const total = (name, a, sql, ...args) => { const b = one(sql, ...args); line(Math.abs(a - b) < 0.5, name, n(a), n(b)); };
const P = S('Players').filter(r => r[1]), arc = name => (dump.archives || []).filter(a => a.sheet === name).flatMap(a => a.rows.slice(1));
total('玩家人數', P.length, 'SELECT count(*) FROM players');
total('全部玩家的錢', sum(P, r => r[4]), 'SELECT sum(money) FROM players');
total('全部玩家花掉的', sum(P, r => r[5]), 'SELECT sum(spent) FROM players');
total('全部玩家賺過的', sum(P, r => Object.values(JSON.parse(r[6] || '{}')).reduce((t, e) => t + e.total, 0)), 'SELECT sum(total) FROM player_earned');
// 一個一個玩家的錢
{ const off = P.filter(r => one('SELECT money FROM players WHERE line_id = ?', r[1]) !== Math.round(Number(r[4]))).length; line(!off, '每個玩家各自的錢', '都一樣', `${off} 個人不一樣`); }
total('訂房', S('Bookings').filter(r => r[4] && r[5]).length, 'SELECT count(*) FROM bookings');
total('打工和功德紀錄', ['Washes', 'Cleans', 'Farms', 'Wifis', 'Zaocans', 'Desserts', 'Stacks', 'Ships', 'Mines', 'Fishes', 'Gongde'].reduce((t, k) => t + S(k).concat(arc(k)).filter(r => r[0] || r[1]).length, 0), 'SELECT count(*) FROM work_logs');
total('功德捐的錢', sum(S('Gongde').concat(arc('Gongde')), r => r[5]), "SELECT sum(total) FROM work_logs WHERE game = 'gongde'");
total('還沒到期的保單金額', sum(S('Policies').filter(r => r[8] === 'active'), r => r[4]), "SELECT sum(amount) FROM policies WHERE status = 'active'");
total('還沒開獎的注', sum(S('Bets').filter(r => r[7] === 'open'), r => r[6]), "SELECT sum(amount) FROM bets WHERE status = 'open'");
total('股市成交金額', sum(S('Trades'), r => r[6]), 'SELECT sum(amount) FROM stock_trades');
total('紀念幣成交金額', sum(S('CoinTrades'), r => r[8]), 'SELECT sum(amount) FROM coin_trades');
// 小島、公司、功德・山：每一份存檔一字不差
{
  const full = r => { const f = String(r[5] ?? ''); if (f[0] !== '~') return f || 'null'; let out = f.slice(1, -1); for (let i = 10; i < 26; i++) { const c = String(r[i] ?? ''); if (!c) break; out += c.slice(1, -1); } return out; };
  const saves = S('Saves').filter(r => r[1] && r[2]), off = saves.filter(r => got.prepare('SELECT data FROM saves WHERE game = ? AND line_id = ?').get(r[2], r[1])?.data !== full(r)).length;
  line(!off && one('SELECT count(*) FROM saves') === saves.length, '小島、公司、功德・山的存檔', `${saves.length} 份，一字不差`, `${off} 份不一樣`);
}
{ const need = ['STOCK_SEED', 'STOCK_NEWS2_DAY'].filter(k => !got.prepare('SELECT 1 FROM kv WHERE key = ?').get(k)); line(!need.length, '股價的鑰匙和晚報的設定', '都在', '少了 ' + need.join('、')); }
total('待寄的信', 0, 'SELECT count(*) FROM mails');

console.log(bad ? `\n有 ${bad} 項不對，先不要切換。` : '\n全部對得上，可以切換。');
process.exit(bad ? 1 : 0);
