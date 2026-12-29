#!/usr/bin/env node
// 把還沒上線、仍停在舊格式（saves.meta 沒有 split: 1）的小島存檔，批次補搬進三張家具表（2026-12-29）。
// 熱更新上線後，活躍玩家開島或操作時會自己無感搬完；這支是給最後把潛水老帳號補搬完用的。
// 每一句都帶 ver 版本鎖，萬一剛好撞到該玩家上線操作，會安全跳過、不會互蓋。
//
// 用法（在 worker/ 裡，要先跑完 0016 結構更新並部署新版 Worker）：
//   node tools/island_split_backfill.mjs --dry             ← 讀正式資料庫、只印統計，不寫
//   node tools/island_split_backfill.mjs --local           ← 搬本機的 D1
//   node tools/island_split_backfill.mjs --remote          ← 搬正式資料庫（一次寫完）
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { XiaodaoRules as XR } from '../src/xiaodao.gen.js';
import { splitSave, depotStats, roomStats, tidyKeyOf } from '../src/d1/island_store.js';

const [, , MODE = '--dry'] = process.argv;
if (!['--remote', '--local', '--dry'].includes(MODE)) {
  console.error('用法：node tools/island_split_backfill.mjs [--dry | --local | --remote]');
  process.exit(1);
}
const where = MODE === '--local' ? '--local' : '--remote';
const DB = process.env.D1_NAME || 'dongbuli';
const d1 = args => {
  const out = execFileSync('npx', ['wrangler@4', 'd1', 'execute', DB, where, '--json', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const at = out.search(/^\[/m);
  if (at < 0) throw new Error('看不懂 wrangler 回的：' + out.slice(0, 300));
  const r = JSON.parse(out.slice(at));
  if (r.some(x => x.success === false)) throw new Error('資料庫說沒有成功');
  return r;
};
const query = sql => d1(['--command', sql])[0].results;
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const nOrNull = v => (v == null ? 'NULL' : String(Number(v)));

const rows = query("SELECT line_id, rev, ver, data, meta FROM saves WHERE game = 'xiaodao' AND coalesce(json_extract(meta, '$.split'), 0) <> 1 ORDER BY rowid");
console.log(`找到 ${rows.length} 座尚未拆表的小島`);
if (!rows.length) process.exit(0);

const now = Date.now(), sql = [];
let totalRooms = 0, totalLayouts = 0, totalDepot = 0;

for (const r of rows) {
  const cleaned = XR.clean(JSON.parse(r.data));
  const after = splitSave(cleaned);
  const meta = JSON.parse(r.meta || '{}') || {};
  meta.worth = XR.worth(cleaned);
  meta.split = 1;
  const tk = tidyKeyOf(r.rev);
  if (tk) meta.tidy = tk;

  const guard = `EXISTS (SELECT 1 FROM saves WHERE game = 'xiaodao' AND line_id = ${q(r.line_id)} AND ver = ${Number(r.ver)} AND coalesce(json_extract(meta, '$.split'), 0) <> 1)`;

  if (after.depot.length) {
    const ds = depotStats(after.depot);
    sql.push(`INSERT INTO island_depot (line_id, items, furn_count, furn_worth, updated_at) SELECT ${q(r.line_id)}, ${q(JSON.stringify(after.depot))}, ${ds.furn_count}, ${ds.furn_worth}, ${now} WHERE ${guard} ON CONFLICT (line_id) DO UPDATE SET items = excluded.items, furn_count = excluded.furn_count, furn_worth = excluded.furn_worth, updated_at = excluded.updated_at;`);
    totalDepot++;
  }
  for (const [rid, entry] of after.rooms) {
    if (!entry.items.length && entry.floor == null && entry.paper == null) continue;
    const rs = roomStats(entry.items);
    sql.push(`INSERT INTO island_rooms (line_id, room, floor, paper, items, furn_count, furn_worth, max_uid, has_holder, has_bed, updated_at) SELECT ${q(r.line_id)}, ${q(rid)}, ${nOrNull(entry.floor)}, ${nOrNull(entry.paper)}, ${q(JSON.stringify(entry.items))}, ${rs.furn_count}, ${rs.furn_worth}, ${rs.max_uid}, ${rs.has_holder}, ${rs.has_bed}, ${now} WHERE ${guard} ON CONFLICT (line_id, room) DO UPDATE SET floor = excluded.floor, paper = excluded.paper, items = excluded.items, furn_count = excluded.furn_count, furn_worth = excluded.furn_worth, max_uid = excluded.max_uid, has_holder = excluded.has_holder, has_bed = excluded.has_bed, updated_at = excluded.updated_at;`);
    totalRooms++;
  }
  for (const e of after.layouts.values()) {
    sql.push(`INSERT INTO island_layouts (line_id, room, slot, name, floor, paper, list, saved_at, updated_at) SELECT ${q(r.line_id)}, ${q(e.room)}, ${e.slot}, ${q(e.name)}, ${e.floor}, ${e.paper}, ${q(JSON.stringify(e.list))}, ${e.saved_at}, ${now} WHERE ${guard} ON CONFLICT (line_id, room, slot) DO UPDATE SET name = excluded.name, floor = excluded.floor, paper = excluded.paper, list = excluded.list, saved_at = excluded.saved_at, updated_at = excluded.updated_at;`);
    totalLayouts++;
  }
  sql.push(`UPDATE saves SET data = ${q(JSON.stringify(after.core))}, meta = ${q(JSON.stringify(meta))}, earned = ${Math.round(meta.worth)}, ver = ver + 1 WHERE game = 'xiaodao' AND line_id = ${q(r.line_id)} AND ver = ${Number(r.ver)} AND coalesce(json_extract(meta, '$.split'), 0) <> 1;`);
}

console.log(`預計寫入：倉庫 ${totalDepot} 列、房間 ${totalRooms} 列、佈置 ${totalLayouts} 列、主檔更新 ${rows.length} 列（共 ${sql.length} 句 SQL）`);
if (MODE === '--dry') process.exit(0);

fs.mkdirSync('data', { recursive: true });
const file = 'data/island-split-backfill.sql';
fs.writeFileSync(file, sql.join('\n') + '\n');
d1(['--file', file, '--yes']);
const left = query("SELECT count(*) AS n FROM saves WHERE game = 'xiaodao' AND coalesce(json_extract(meta, '$.split'), 0) <> 1")[0].n;
console.log(`搬完了（${file}），目前還沒拆的剩 ${left} 座${left ? '（剛剛好撞到玩家上線，重跑一次即可）' : ''}`);
