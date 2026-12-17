// 新後端：打工、魚缸、功德紀錄（2026-12-13，第三批）。收不收、每一欄怎麼夾範圍，用 Code.gs 原本的函式；
// 這裡負責擋重送、寫進 work_logs、順手更新最佳成績 board_best（排行榜讀它，不用掃整張紀錄表）。
import { rulesWith, limitCache } from './host.js';
import { Sheet, attempt } from './book.js';
import { sessionUser } from './read.js';
import { workRow, WORK_GAMES, WORK_COLS } from './worklog.js';
import { monthOf } from './month.js';

const R0 = rulesWith();
const INSERT = `INSERT INTO work_logs (${WORK_COLS.join(', ')}) SELECT ${WORK_COLS.map((_, i) => '?' + (i + 1)).join(', ')} WHERE NOT EXISTS (SELECT 1 FROM work_logs WHERE game = ?1 AND device = ?3 AND at = ?4)`;

const log = (type, sheetName, head) => async (env, input) => {
  const game = WORK_GAMES[sheetName], src = R0.BOARD_SOURCES[sheetName], db = env.DB;
  const me = input.session ? await sessionUser(env, input.session) : null;   // 通行證不對就當沒登入，照樣存
  const device = String(input.device || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40);
  const ats = (Array.isArray(input.recs) ? input.recs.slice(0, 20) : []).map(r => new Date(r?.at).getTime()).filter(Number.isFinite);
  let sent = null;   // 這小時送了幾次：重試不要重複算

  return attempt(env, async () => {
    const month = monthOf(Date.now());   // 月榜看後端收到的時間算哪個月（2026-12-17）
    const [had, best, mbest] = (await db.batch([
      db.prepare('SELECT at FROM work_logs WHERE game = ? AND device = ? AND at IN (SELECT value FROM json_each(?))').bind(game, device, JSON.stringify(ats)),
      db.prepare('SELECT best FROM board_best WHERE game = ? AND line_id = ?').bind(game, me || ''),
      db.prepare('SELECT best, top FROM board_month WHERE month = ? AND game = ? AND line_id = ?').bind(month, game, me || ''),
    ])).map(r => r.results);
    const seen = new Set(had.map(r => r.at)), sheet = new Sheet(R0[head]);
    const logGate = (kind, dev, hour) => {
      const key = `gate:${kind}:${dev}:${hour}`, first = sent === null;
      if (first) sent = Number(limitCache.get(key) || 0);
      return { n: sent, count() { if (first) limitCache.put(key, sent + 1, 3600); }, seen: t => seen.has(t) || !seen.add(t), save() {} };
    };
    const out = rulesWith({ sheets: { [sheetName]: sheet }, over: { sessionUser: () => me, logGate } })[type](input);

    const rows = sheet.rows.map(r => r.now);
    const sql = rows.map(cells => { const w = workRow(game, sheet.head, cells); return db.prepare(INSERT).bind(...WORK_COLS.map(c => w[c])); });
    if (rows.length && me && src) {
      const old = best[0]?.best, all = old ? { [me]: JSON.parse(old) } : {};
      rows.forEach(r => src.merge(all, r));
      const now = all[me] && JSON.stringify(all[me]);
      // 同時有人先更新了：舊的對不上就寫 NULL，整包失敗、重讀重算（跟 players.rev 同一招）
      if (now && !old) sql.push(db.prepare('INSERT INTO board_best (game, line_id, best, updated_at) VALUES (?, ?, ?, ?)').bind(game, me, now, Date.now()));
      else if (now && now !== old) sql.push(db.prepare('UPDATE board_best SET best = CASE WHEN best = ? THEN ? END, updated_at = ? WHERE game = ? AND line_id = ?').bind(old, now, Date.now(), game, me));
    }
    // 月榜：同一招再算一份「這個月的」。top 是這個月一輪賺最多（菜園、早餐、甜點的最高分），所有遊戲都記
    if (rows.length && me && game !== 'gongde') {
      const m0 = mbest[0], mall = m0 && m0.best !== '{}' ? { [me]: JSON.parse(m0.best) } : {};
      if (src) rows.forEach(r => src.merge(mall, r));
      const mnow = mall[me] ? JSON.stringify(mall[me]) : '{}';
      const top = Math.max(m0 ? m0.top : 0, ...rows.map(r => Math.round(Number(r[sheet.head.indexOf('total')]) || 0)));
      if (!m0) sql.push(db.prepare('INSERT INTO board_month (month, game, line_id, best, top, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(month, game, me, mnow, top, Date.now()));
      else if (mnow !== m0.best || top !== m0.top) sql.push(db.prepare('UPDATE board_month SET best = CASE WHEN best = ? THEN ? END, top = max(top, ?), updated_at = ? WHERE month = ? AND game = ? AND line_id = ?').bind(m0.best, mnow, top, Date.now(), month, game, me));
    }
    return { out, sql };
  });
};

export const washLog = log('washLog', 'Washes', 'WASH_HEADERS');
export const cleanLog = log('cleanLog', 'Cleans', 'CLEAN_HEADERS');
export const farmLog = log('farmLog', 'Farms', 'FARM_HEADERS');
export const wifiLog = log('wifiLog', 'Wifis', 'WIFI_HEADERS');
export const zaocanLog = log('zaocanLog', 'Zaocans', 'ZAOCAN_HEADERS');
export const dessertLog = log('dessertLog', 'Desserts', 'DESSERT_HEADERS');
export const stackLog = log('stackLog', 'Stacks', 'STACK_HEADERS');
export const mineLog = log('mineLog', 'Mines', 'MINE_HEADERS');
export const fishLog = log('fishLog', 'Fishes', 'FISH_HEADERS');
export const shipLog = log('shipLog', 'Ships', 'SHIP_HEADERS');
export const gongdeLog = log('gongdeLog', 'Gongde', 'GONGDE_HEADERS');
