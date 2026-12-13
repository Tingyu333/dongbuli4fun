// 打工、功德紀錄：試算表的一列 → work_logs 的一列（2026-12-13）。匯入工具和新後端共用，存出來的樣子才會一樣
const COMMON = new Set(['timestamp', 'at', 'line_id', 'device', 'grade', 'mode', 'ms']);
const str = v => (v == null ? '' : v instanceof Date ? v.toISOString() : String(v).replace(/^'/, ''));
const int = v => { const n = v instanceof Date ? +v : Number(str(v)); return Number.isFinite(n) ? Math.round(n) : 0; };
const time = v => { const t = v == null || v === '' ? NaN : typeof v === 'number' ? (v > 1e11 ? Math.round(v) : NaN) : +new Date(v); return Number.isFinite(t) ? t : null; };

export const WORK_GAMES = { Washes: 'wash', Cleans: 'clean', Farms: 'farm', Wifis: 'wifi', Zaocans: 'zaocan', Desserts: 'dessert', Stacks: 'stack', Ships: 'ship', Mines: 'mine', Fishes: 'fish', Gongde: 'gongde' };
export const WORK_COLS = ['game', 'line_id', 'device', 'at', 'created_at', 'total', 'grade', 'mode', 'ms', 'data'];
// head 是標題列（欄位常常往後加，用標題對比較穩）；沒有時間的列回 null
export function workRow(game, head, cells) {
  const o = {}, data = {};
  head.forEach((h, i) => { h = str(h).trim(); if (h) o[h] = cells[i]; });
  const created = time(o.timestamp), at = time(o.at) ?? created;
  if (created == null && at == null) return null;
  Object.keys(o).forEach(k => {
    if (COMMON.has(k) || (k === 'total' && game !== 'gongde')) return;
    const v = o[k];
    data[k] = v instanceof Date ? +v : v === '' ? undefined : v;
  });
  return { game, line_id: str(o.line_id), device: str(o.device), at: at ?? created, created_at: created ?? at,
    total: int(game === 'gongde' ? o.amount : o.total), grade: str(o.grade), mode: str(o.mode), ms: int(o.ms), data: JSON.stringify(data) };
}
