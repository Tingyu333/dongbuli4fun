// 新後端：我的小島（2026-12-14，第八批）——自己的島、拜訪、訪客簿、明信片、前夫的備份鑰匙。
// 算法是 Code.gs 原本的函式和 XiaodaoRules.gs（xiaodao.gen.js），讀寫見 book.js。
// 一次請求可能動到兩個人：客人蓋章會在島主的小日記寫一行，偷租會扣島主的金庫、加小偷的錢包。都在同一筆交易裡寫，
// 錢包看 players.rev、存檔看 saves.ver，哪一個被搶先改了就整個重來，所以不會只扣一邊。
// 舊後端的快取（每座島 60 秒、訪客簿 60 秒、對照表 10 分鐘）這裡都不用，剛改過馬上看得到。
import { Sheet, run, loadPlayer } from './book.js';
import { rulesWith, toRow } from './host.js';
import { sessionUser } from './read.js';

const R0 = rulesWith();
const keys = new Map();   // LINE 代號 → 玩家代號（算過的記著；同一個人永遠一樣）
const keyOf = id => { let k = keys.get(id); if (!k) keys.set(id, k = R0.playerKey(id)); return k; };
const SAVE_HEAD = ['created', 'line_id', 'game', 'rev', 'updated', 'data', 'meta', 'name', 'stage', 'earned'];
const sheetOf = { saves: r => new Sheet(SAVE_HEAD, r.map(toRow.saves)), visits: r => new Sheet(R0.VISIT_HEADERS, r.map(toRow.visits)), cards: r => new Sheet(R0.CARD_HEADERS, r.map(toRow.postcards)), steals: r => new Sheet(R0.STEAL_HEADERS, r.map(toRow.steals)) };
const unauthorized = { result: 'unauthorized' };
const keyIn = v => String(v ?? '').trim().toLowerCase();

// 有島的人：{ 玩家代號: LINE 代號 }（只在後端用，不回給網頁）
const ownersSql = env => env.DB.prepare("SELECT line_id FROM saves WHERE game = 'xiaodao' ORDER BY rowid");
const indexOf = rows => Object.fromEntries(rows.map(r => [keyOf(r.line_id), r.line_id]));
const savesSql = (env, id) => env.DB.prepare("SELECT * FROM saves WHERE game IN ('xiaodao', 'gongdeyu') AND line_id = ?").bind(id);

// 撈：自己的錢包、道具、存檔，加上這次要看的那座島（host 是玩家代號）的訪客簿、明信片、被偷紀錄。
// withHost：連島主的存檔也撈（會寫到的才要）
async function load(env, me, host, { withHost = false, id = '' } = {}) {
  const db = env.DB, mine = keyOf(me), today = R0.wishDay();
  // 島主是誰：代號反查不回來，先看有島的人
  const hostId = withHost && host !== mine ? indexOf((await ownersSql(env).all()).results)[host] : null;
  const p = await loadPlayer(env, me, '', [
    ownersSql(env),
    savesSql(env, me),
    db.prepare('SELECT * FROM visits WHERE host = ?1 OR (guest = ?2 AND day = ?3) OR id = ?4 ORDER BY rowid').bind(host, mine, today, id),
    db.prepare("SELECT * FROM postcards WHERE (host = ?1 AND (tossed = '' OR day = ?3)) OR (sender = ?2 AND day = ?3) OR id = ?4 ORDER BY rowid").bind(host, mine, today, id),
    db.prepare('SELECT * FROM steals WHERE host = ?1 AND (day = ?2 OR id IN (SELECT id FROM steals WHERE host = ?1 ORDER BY created_at DESC LIMIT 20)) ORDER BY rowid').bind(host, today),
    savesSql(env, hostId || ''),
  ]);
  const [owners, saves, visits, cards, steals, hostSaves] = p.extra, idx = indexOf(owners);
  Object.assign(p.sheets, { Saves: sheetOf.saves(saves.concat(hostSaves)), Visits: sheetOf.visits(visits), Postcards: sheetOf.cards(cards), Steals: sheetOf.steals(steals), IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS) });
  p.over = { visitIndex: () => idx };
  return p;
}
const social = (type, opts) => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const own = opts?.own, host = (!own && keyIn(input.key)) || keyOf(me);
  return run(env, () => load(env, me, host, { ...opts, id: opts?.id ? String(input.id || '') : '' }), { sessionUser: () => me }, R => R[type](input));
};

export const islandLoad = social('islandLoad', { own: true });
export const visitBook = social('visitBook');
export const visitStamp = social('visitStamp', { withHost: true });
export const visitLike = social('visitLike');
export const visitErase = social('visitErase', { own: true, id: true });
export const cardSend = social('cardSend');
export const cardList = social('cardList', { own: true });
export const cardToss = social('cardToss', { own: true, id: true });
export const islandSteal = social('islandSteal', { withHost: true });

// 做事：擺家具時會一直送，只撈自己的錢包和存檔
export async function islandAct(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  return run(env, async () => {
    const p = await loadPlayer(env, me, '', [env.DB.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").bind(me)]);
    Object.assign(p.sheets, { Saves: sheetOf.saves(p.extra[0]), IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS) });
    return p;
  }, { sessionUser: () => me }, R => R.islandAct(input));
}

// 去逛：先決定是哪一座（隨便逛是擲骰子的），再撈那座島。只讀
export async function islandVisit(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const p = await loadPlayer(env, me, '', [ownersSql(env), env.DB.prepare('SELECT * FROM steals WHERE day = ? ORDER BY rowid').bind(R0.wishDay())]);
  const idx = indexOf(p.extra[0]);
  const head = rulesWith({ sheets: { ...p.sheets, Steals: p.extra[1].map(toRow.steals) }, props: p.props, over: { sessionUser: () => me, visitIndex: () => idx, visitCacheGet: key => ({ key }) } }).islandVisit(input);
  if (head.result !== 'success') return head;
  const host = idx[head.key], [players, saves] = (await env.DB.batch([env.DB.prepare('SELECT * FROM players WHERE line_id = ?').bind(host), savesSql(env, host)])).map(r => r.results);
  const isle = rulesWith({ sheets: { Players: players.map(r => toRow.players(r)), Saves: sheetOf.saves(saves) } }).visitBuild(head.key, host);
  return isle.result ? isle : { ...head, ...isle };
}
