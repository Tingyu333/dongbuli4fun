#!/usr/bin/env node
// 月榜的最佳成績 board_month：從 work_logs 整個月重算一次（2026-12-17）。
// 平常不用：寫打工紀錄時會順手更新。只有 2026-12（新程式部署以前的那幾天）要補，之後哪個月算錯了也可以重跑。
// 用後端收到的時間（created_at）算哪個月，跟 logs.js 一樣。比法用 Code.gs 的 BOARD_SOURCES（跟總榜同一份）。
//
// 用法（在 worker/ 裡，要先部署好新程式、跑完 0015 的資料表）：
//   node tools/month_rebuild.mjs 2026-12 --remote          ← 讀正式資料庫、算好、寫回去
//   node tools/month_rebuild.mjs 2026-12 --local           ← 本機的 D1
//   node tools/month_rebuild.mjs 2026-12 --dry             ← 只印結果，不寫（還是讀正式資料庫）
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { monthStart, shiftMonth, monthBests } from '../src/d1/month.js';

const [, , MONTH, MODE = '--remote'] = process.argv;
if (!/^\d{4}-\d{2}$/.test(MONTH || '') || !['--remote', '--local', '--dry'].includes(MODE)) {
  console.error('用法：node tools/month_rebuild.mjs <月份 2026-12> [--remote | --local | --dry]');
  process.exit(1);
}
const where = MODE === '--local' ? '--local' : '--remote';
const DB = process.env.D1_NAME || 'dongbuli';
// 用 --file 的時候，wrangler 會在 JSON 前面印上傳進度（├ Checking if file…），從單獨一行的 [ 開始讀（2026-12-17）
const d1 = (args) => {
  const out = execFileSync('npx', ['wrangler@4', 'd1', 'execute', DB, where, '--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }), at = out.search(/^\[/m);
  if (at < 0) throw new Error('看不懂 wrangler 回的：' + out.slice(0, 300));
  const r = JSON.parse(out.slice(at));
  if (r.some(x => x.success === false)) throw new Error('資料庫說沒有成功');
  return r;
};
const query = sql => d1(['--command', sql])[0].results;

const from = monthStart(MONTH), to = monthStart(shiftMonth(MONTH, 1)), acc = { best: {}, top: {} };
let last = 0, n = 0;
for (;;) {
  const page = query(`SELECT id, game, line_id, device, at, created_at, total, grade, mode, ms, data FROM work_logs
    WHERE created_at >= ${from} AND created_at < ${to} AND line_id != '' AND game != 'gongde' AND id > ${last} ORDER BY id LIMIT 2000`);
  if (!page.length) break;
  monthBests(page, acc);
  n += page.length;
  last = page[page.length - 1].id;
}
const { best, top } = acc;

const q = s => "'" + String(s).replace(/'/g, "''") + "'", now = Date.now(), sql = [`DELETE FROM board_month WHERE month = ${q(MONTH)};`];
let people = 0;
for (const game of Object.keys(top)) for (const id of Object.keys(top[game])) {
  const b = best[game]?.[id];
  sql.push(`INSERT INTO board_month (month, game, line_id, best, top, updated_at) VALUES (${q(MONTH)}, ${q(game)}, ${q(id)}, ${q(b ? JSON.stringify(b) : '{}')}, ${top[game][id]}, ${now});`);
  people++;
}
console.log(`${MONTH}：讀了 ${n} 筆紀錄，${people} 筆最佳成績`);
if (MODE === '--dry') { console.log(sql.slice(1, 6).join('\n')); process.exit(0); }
fs.mkdirSync('data', { recursive: true });
const file = `data/board-month-${MONTH}.sql`;
fs.writeFileSync(file, sql.join('\n') + '\n');
d1(['--file', file, '--yes']);
console.log(`寫回去了（${file}）`);
