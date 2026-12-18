// 魚缸・養的雲端存檔（2026-12-18，使用者：換裝置玩寵物會不見 → 存到後端；「有玩過就不要有沒寵物的情形」）。
// 只有新後端有（Code.gs 沒有對應的，退回舊後端就回到只存在手機）。存在 saves 表 game = 'fish' 那一列：
//   data：{ tank, pets, bring, best, run: { t, lost }, upd }（跟 yugang.html 的 SAVE 一樣，upd 是手機存的時間）
//   meta：{ reset_at }（按「從第一缸重新開始」的時間；之前的紀錄不拿來補寵物）
// 寵物只會變多：存的時候跟後端那份合起來（除非是重新開始）；第幾缸、這一輪的時間看誰比較新（upd）。
// 讀的時候另外給打工紀錄（work_logs 的 fish）算出來的：帶過哪些寵物、過了幾缸、最後過的是第幾缸，讓沒有雲端存檔的人也補得回寵物。
import { sessionUser } from './read.js';

export const FISH_PETS = ['mole', 'julie', 'nugget', 'xiaowu', 'appleduck', 'yaya'];
const TANKS = 4, BRING = 3;
const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v) || 0)));

// 手機送來的存檔整理乾淨（亂送的值不能進資料庫）
export function cleanSave(s) {
  s = s && typeof s === 'object' ? s : {};
  const pets = [...new Set((Array.isArray(s.pets) ? s.pets : []).filter(p => FISH_PETS.includes(p)))];
  const bring = [...new Set((Array.isArray(s.bring) ? s.bring : []).filter(p => FISH_PETS.includes(p)))];   // 有沒有這隻寵物、最多帶三隻，合起來以後再看（mergeSave）
  const run = s.run && typeof s.run === 'object' ? s.run : {};
  return { tank: int(s.tank, 0, TANKS - 1), pets, bring, best: int(s.best, 0, TANKS), run: { t: Math.max(0, Math.min(1e6, Number(run.t) || 0)), lost: int(run.lost, 0, 1e5) }, upd: int(s.upd, 0, 9e15) };
}
// 後端那份和新送來的合起來：寵物聯集（舊的在前）；其他的看 upd 誰新
export function mergeSave(old, neu) {
  const newer = !old || neu.upd >= old.upd ? neu : old;
  const pets = old ? [...old.pets, ...neu.pets.filter(p => !old.pets.includes(p))] : neu.pets;
  return { ...newer, pets, bring: newer.bring.filter(p => pets.includes(p)).slice(0, BRING), best: Math.max(old ? old.best : 0, neu.best) };
}

const rowSql = (env, me) => env.DB.prepare("SELECT data, meta, rev FROM saves WHERE game = 'fish' AND line_id = ?").bind(me);
const readRow = r => r ? { save: cleanSave(JSON.parse(r.data || '{}')), meta: JSON.parse(r.meta || '{}'), rev: r.rev } : null;

// { type: 'fishLoad', session } → { save: 雲端存檔或 null, logs: { pets: 帶過的寵物, clears: 過了幾缸, last: 最後過的是第幾缸（1～4，沒有是 0）, all: 最後那次是不是四缸全過 } }
export async function fishLoad(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const row = readRow((await rowSql(env, me).first()));
  const since = (row && Number(row.meta.reset_at)) || 0;
  const [brought, cnt] = (await env.DB.batch([
    env.DB.prepare("SELECT DISTINCT data ->> 'pets' AS p FROM work_logs WHERE game = 'fish' AND line_id = ?1 AND created_at > ?2").bind(me, since),
    env.DB.prepare(`SELECT count(*) AS n, (SELECT data ->> 'tank' || ',' || coalesce(data ->> 'all', 0) FROM work_logs WHERE game = 'fish' AND line_id = ?1 AND created_at > ?2 AND data ->> 'clear' IN (1, 'true') ORDER BY id DESC LIMIT 1) AS last
      FROM work_logs WHERE game = 'fish' AND line_id = ?1 AND created_at > ?2 AND data ->> 'clear' IN (1, 'true')`).bind(me, since),
  ])).map(r => r.results);
  const pets = [];
  brought.forEach(r => String(r.p || '').split(',').forEach(p => { if (FISH_PETS.includes(p) && !pets.includes(p)) pets.push(p); }));
  const [lt, la] = String(cnt[0]?.last || '0,0').split(',');
  return { result: 'success', save: row ? row.save : null, logs: { pets, clears: cnt[0]?.n || 0, last: int(lt, 0, TANKS), all: la === '1' || la === 'true' } };
}

// { type: 'fishSave', session, save, reset? } → { save: 合起來以後的 }。reset：按了重新開始，整份換掉、記下時間
export async function fishSave(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const neu = cleanSave(input.save);
  for (let i = 0; i < 4; i++) {
    const now = Date.now(), row = readRow(await rowSql(env, me).first());
    const save = mergeSave(input.reset ? null : row && row.save, neu);
    const meta = JSON.stringify(input.reset ? { reset_at: now } : (row ? row.meta : {}));
    const sql = row
      ? env.DB.prepare("UPDATE saves SET data = ?, meta = ?, rev = rev + 1, updated_at = ? WHERE game = 'fish' AND line_id = ? AND rev = ? RETURNING 1").bind(JSON.stringify(save), meta, now, me, row.rev)
      : env.DB.prepare("INSERT INTO saves (game, line_id, rev, data, meta, created_at, updated_at) VALUES ('fish', ?, 1, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING 1").bind(me, JSON.stringify(save), meta, now, now);
    const r = await sql.all();   // RETURNING 1：真的寫進去才有一列（D1 和測試用的 SQLite 都一樣）
    if (r.results.length) return { result: 'success', save };
  }
  return { result: 'error', error: '存檔一直被別支手機搶先改，稍後再試' };
}
