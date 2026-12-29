// 新後端：給 Apps Script 每天來拿的備份（2026-12-14）。要帶密鑰；一次一頁，Apps Script 拿齊了存到雲端硬碟（Code.gs 的 backupD1）。
// 不給的：通行證、股價的鑰匙、待寄的信、次數限制、錢包流水號、排行榜快取。資料庫整個不見、從備份救回來時，大家重新登入就好。
import { all } from './read.js';

const SKIP = new Set(['sessions', 'mails', 'limits', 'wallet_syncs', 'board_cache']), FULL = new Set(['sessions', 'wallet_syncs']);   // full：退回舊後端時才連這兩張一起給，而且要正式的、暫停中的
const PAGE = { saves: 15, players: 100, news_lines: 1000, island_depot: 50, island_rooms: 60, island_layouts: 40 }, ROWS = 400;   // 一頁幾列：存檔一份可能好幾萬字

export const keyOk = (env, input) => typeof env.WORKER_KEY === 'string' && env.WORKER_KEY.length >= 32 && input.key === env.WORKER_KEY;

// 不帶 table：有哪些表。帶 table 和 after（上一頁回的 next）：這一頁的列
export async function workerExport(env, input) {
  if (!keyOk(env, input)) return { result: 'unauthorized' };
  const live = env.BACKEND === 'd1', paused = live && env.PAUSE === '1', full = input.full === true && paused;
  const list = (await all(env, "SELECT name, sql FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%cf_%' AND name <> 'd1_migrations' ORDER BY name")).filter(t => !SKIP.has(t.name) || (full && FULL.has(t.name)));
  if (!input.table) return { result: 'success', at: Date.now(), live, paused, tables: list.map(t => t.name) };
  const t = list.find(x => x.name === input.table), after = Number(input.after) || 0;
  if (!t) return { result: 'error', error: '沒有這張表' };
  const size = PAGE[t.name] || ROWS, rowid = !/WITHOUT ROWID/i.test(t.sql);   // 沒有列號的表都很小，一頁一頁跳過去就好
  const rows = rowid ? await all(env, `SELECT rowid AS _row, * FROM ${t.name} WHERE rowid > ? ORDER BY rowid LIMIT ?`, after, size)
    : await all(env, `SELECT 0 AS _row, * FROM ${t.name} ORDER BY 2, 3 LIMIT ? OFFSET ?`, size, after);
  const cols = rows.length ? Object.keys(rows[0]).slice(1) : [];
  return {
    result: 'success', table: t.name, cols, next: rows.length < size ? 0 : rowid ? rows.at(-1)._row : after + size,
    rows: rows.filter(r => !(t.name === 'kv' && r.key === 'STOCK_SEED')).map(r => cols.map(c => r[c])),
  };
}
