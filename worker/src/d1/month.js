// 排行榜的月榜和稱號（2026-12-17）。只有新後端有（Code.gs 沒有對應的）。
// - 這個月賺多少、做幾次：player_earned（現在）− earned_base（月初抄的底）
// - 這個月的最高分、無盡：board_month（寫打工紀錄時順手更新，logs.js）
// - 稱號：月初排程把上個月打工・榜「全部」賺最多的第一名寫進 titles
import { props, sessionUser } from './read.js';
import { rulesWith } from './host.js';
import { WORK_GAMES } from './worklog.js';

const TW = 8 * 3600e3;
export const monthOf = ms => new Date(ms + TW).toISOString().slice(0, 7);
export const shiftMonth = (m, d) => { const [y, n] = m.split('-').map(Number), t = new Date(Date.UTC(y, n - 1 + d, 1)); return t.toISOString().slice(0, 7); };
// 這個月從幾點開始（毫秒，台灣時間 1 號 00:00）
export const monthStart = m => Date.parse(m + '-01T00:00:00Z') - TW;
// 打工・榜「全部」加起來的部門（跟 rank.html 的「全部」一樣）
export const WORK_KINDS = ['xitou', 'clean', 'farm', 'wifi', 'zaocan', 'ship', 'dessert', 'stack', 'mine', 'fish'];
const IN_WORK = WORK_KINDS.map(k => `'${k}'`).join(',');
const KV = 'INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at';

// 排程：換月了（台灣時間）就抄這個月的底、發上個月的稱號。全部用 SQL 做，Worker 自己幾乎不用算。
// 上個月沒有底（還沒開始記月榜）就不發稱號：沒有底的話「賺多少」會變成從開始玩到現在的總數。
export async function monthRoll(env, now) {
  const m = monthOf(now), had = (await props(env, 'boardMonth')).boardMonth;
  if (had === m) return null;
  const prev = had || shiftMonth(m, -1), db = env.DB;
  const out = await db.batch([
    db.prepare(`INSERT INTO earned_base (month, line_id, kind, times, total) SELECT ?1, line_id, kind, times, total FROM player_earned WHERE true
      ON CONFLICT DO NOTHING RETURNING 1`).bind(m),
    db.prepare(`INSERT INTO titles (line_id, month, kind, amount, created_at)
      SELECT line_id, ?1, 'work', s, ?3 FROM (
        SELECT line_id, s, max(s) OVER () AS top FROM (
          SELECT n.line_id, sum(n.total - coalesce(o.total, 0)) AS s
          FROM earned_base n LEFT JOIN earned_base o ON o.month = ?1 AND o.line_id = n.line_id AND o.kind = n.kind
          WHERE n.month = ?2 AND n.kind IN (${IN_WORK}) GROUP BY n.line_id))
      WHERE s = top AND s > 0 AND EXISTS (SELECT 1 FROM earned_base WHERE month = ?1)
      ON CONFLICT DO NOTHING RETURNING line_id`).bind(prev, m, now),
    db.prepare(KV).bind('boardMonth', m, now),
  ]);
  return `換月 ${prev} → ${m}：抄了 ${out[0].results.length} 筆底、${prev} 打工王 ${out[1].results.length} 位`;
}

// 每個人最新的稱號和收了幾個：{ line_id: { month, n } }
export async function titleMap(env) {
  const rows = (await env.DB.prepare(`SELECT line_id, max(month) AS month, count(*) AS n FROM titles GROUP BY line_id`).all()).results;
  const out = {};
  rows.forEach(r => { out[r.line_id] = { month: r.month, n: r.n }; });
  return out;
}

// 會員中心：自己的稱號（新的在前）。{ type: 'titles', session }
export async function titles(env, input) {
  const me = input.session ? await sessionUser(env, input.session) : null;
  if (!me) return { result: 'unauthorized' };
  const rows = (await env.DB.prepare('SELECT month, kind, amount FROM titles WHERE line_id = ? ORDER BY month DESC').bind(me).all()).results;
  return { result: 'success', titles: rows.map(r => ({ month: r.month, kind: r.kind, amount: r.amount })) };
}

// 一堆 work_logs 的列 → 這個月的最佳成績 { best: { game: { line_id: … } }, top: { game: { line_id: 一輪最多 } } }
// 寫紀錄時（logs.js）是一場一場合進去，結果要跟這個整個重算的一樣（tools/test_month.mjs 比過）；tools/month_rebuild.mjs 用這個補
const HEADS = { Washes: 'WASH_HEADERS', Cleans: 'CLEAN_HEADERS', Farms: 'FARM_HEADERS', Wifis: 'WIFI_HEADERS', Zaocans: 'ZAOCAN_HEADERS', Desserts: 'DESSERT_HEADERS', Stacks: 'STACK_HEADERS', Ships: 'SHIP_HEADERS', Mines: 'MINE_HEADERS', Fishes: 'FISH_HEADERS' };
const SHEET_OF = Object.fromEntries(Object.entries(WORK_GAMES).map(([s, g]) => [g, s]));
export function monthBests(list, acc = { best: {}, top: {} }) {
  const R = rulesWith();
  for (const w of list) {
    const sheet = SHEET_OF[w.game], head = R[HEADS[sheet]], src = R.BOARD_SOURCES[sheet];
    if (!head || !w.line_id) continue;
    const data = JSON.parse(w.data || '{}');
    const row = head.map(h => h === 'timestamp' ? new Date(w.created_at) : h === 'at' ? new Date(w.at) : h === 'total' ? w.total
      : ['line_id', 'device', 'grade', 'mode', 'ms'].includes(h) ? w[h] : data[h] ?? '');
    if (src) src.merge(acc.best[w.game] ||= {}, row);
    const t = acc.top[w.game] ||= {};
    t[w.line_id] = Math.max(t[w.line_id] || 0, Math.round(Number(w.total) || 0));
  }
  return acc;
}
