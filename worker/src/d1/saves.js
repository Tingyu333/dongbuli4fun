// 新後端：公司・開、功德・山（2026-12-14，第七批）。存檔整份一列（saves 表），算法是 Code.gs 原本的函式，讀寫見 book.js。
// 會動到錢的（增資、轉進錢包、付錢、加班、廟會）：錢包和存檔在同一個 batch 讀、同一筆交易寫，
// 錢包看 players.rev、存檔看 saves.rev 和帳本，哪一個被別支手機搶先改了就整個重來。
import { Sheet, run, loadPlayer } from './book.js';
import { toRow } from './host.js';
import { sessionUser } from './read.js';

const HEAD = ['created', 'line_id', 'game', 'rev', 'updated', 'data', 'meta', 'name', 'stage', 'earned'];
const rowOf = (env, me, game) => env.DB.prepare('SELECT * FROM saves WHERE game = ? AND line_id = ?').bind(game, me);
const sheetOf = rows => new Sheet(HEAD, rows.map(toRow.saves));

// 只動存檔，不用撈錢包（公司玩的時候 5 秒就存一次，這條要最輕）
const alone = (type, game) => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const [s, kv] = (await env.DB.batch([rowOf(env, me, game), env.DB.prepare("SELECT key, value FROM kv WHERE key = 'COMPANY_FOUNDER'")])).map(r => r.results);
    return { sheets: { Saves: sheetOf(s) }, props: Object.fromEntries(kv.map(r => [r.key, r.value])) };
  };
  return run(env, load, { sessionUser: () => me }, R => R[type](input));
};
// 錢包和存檔一起
const both = (type, game) => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const p = await loadPlayer(env, me, '', [rowOf(env, me, game)]);
    p.sheets.Saves = sheetOf(p.extra[0]);
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R[type](input));
};

export const companyLoad = alone('companyLoad', 'company');
export const companySave = alone('companySave', 'company');
export const companyInject = both('companyInject', 'company');
export const companyCashOut = both('companyCashOut', 'company');
export const companyPay = both('companyPay', 'company');
export const companyOvertime = both('companyOvertime', 'company');

export const isleLoad = both('isleLoad', 'gongdeyu');
export const isleBuild = both('isleBuild', 'gongdeyu');
export const isleFair = both('isleFair', 'gongdeyu');
