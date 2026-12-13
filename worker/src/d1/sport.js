// 新後端：運動・押（2026-12-14，第五批）：行情、我的注、下注，爬賽程和比分、派彩。算法是 Code.gs 原本的函式。
// 跟舊後端一樣「有人打開就看要不要爬、要不要派彩」（sportReady）；以後排程每天也叫一次。
import { Sheet, run, attempt, loadPlayer, sqlOf, PLAYER_HEAD } from './book.js';
import { rulesWith, toRow } from './host.js';
import { sessionUser, all, props } from './read.js';

const R0 = rulesWith();
const matchSheet = list => new Sheet(R0.SPORT_MATCH_HEADERS, list.map(toRow.matches));
const betSheet = list => new Sheet(R0.SPORT_BET_HEADERS, list.map(toRow.bets));
const KV = 'INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at';

// ===== 爬賽程 =====
async function crawl(env, now) {
  const db = env.DB, [m, kv] = (await db.batch([
    db.prepare('SELECT * FROM sport_matches ORDER BY rowid'),
    db.prepare("SELECT key, value FROM kv WHERE key IN ('sportFullAt', 'sportTriedAt')"),
  ])).map(r => r.results);
  const sheets = { SportMatches: matchSheet(m) }, keys = Object.fromEntries(kv.map(r => [r.key, r.value]));
  const plain = rulesWith({ sheets, props: keys });
  if (!plain.sportNeedFetch(plain.sportReadMatchesSheet(), now)) return;
  // 搶到的那一個請求才去爬：15 分鐘內已經有人記了時間，這句就不會動到任何一列
  const mine = await all(env, KV + ' WHERE CAST(kv.value AS INTEGER) <= ?4 RETURNING key', 'sportTriedAt', String(now), now, now - R0.SPORT_RESULT_MS);
  if (!mine.length) return;
  try {
    const res = await fetch(R0.SPORT_TPVL + '/matches', { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DongBuLi)', 'Accept-Language': 'zh-TW,zh;q=0.9' }, signal: AbortSignal.timeout(10e3) });
    const html = await res.text(), page = { getResponseCode: () => res.status, getContentText: () => html };
    const R = rulesWith({ sheets, props: keys, web: { fetch: () => page } });
    R.sportUpsert(R.sportFetchTpvl(), now);
    await db.batch([...sqlOf(db, sheets), db.prepare(KV).bind('sportFullAt', String(now), now), db.prepare("DELETE FROM kv WHERE key = 'sportError'")]);
  } catch (e) {
    console.warn('運動・押爬賽程失敗：' + e);
    await db.prepare(KV).bind('sportError', String(e?.message || e).slice(0, 200), now).run();
  }
}

// ===== 派彩 =====
// 還沒開獎的注，它們的比賽、同一場全部的注（算彩池）、押的人，一起讀一起寫。兩個人同時派：第二個撞版本號重來，就會看到已經派完了
const OPEN = "SELECT match_id FROM bets WHERE status = 'open'";
function settle(env, now) {
  const db = env.DB;
  return attempt(env, async () => {
    const [m, b, p] = (await db.batch([
      db.prepare(`SELECT * FROM sport_matches WHERE id IN (${OPEN}) ORDER BY rowid`),
      db.prepare(`SELECT * FROM bets WHERE match_id IN (${OPEN}) ORDER BY rowid`),
      db.prepare("SELECT * FROM players WHERE line_id IN (SELECT line_id FROM bets WHERE status = 'open') ORDER BY rowid"),
    ])).map(r => r.results);
    if (!b.length) return { out: null, sql: [] };
    const sheets = { SportMatches: matchSheet(m), Bets: betSheet(b), Players: new Sheet(PLAYER_HEAD, p.map(r => toRow.players(r))) };
    const R = rulesWith({ sheets });
    R.sportSettle(R.sportReadMatchesSheet(), now, true);
    return { out: null, sql: sqlOf(db, sheets, Object.fromEntries(p.map(r => [r.line_id, r.rev]))) };
  });
}
export async function sportReady(env, now) {
  await crawl(env, now);
  const r = await settle(env, now);
  if (r) throw new Error(r.error);
}

// ===== 行情、我的注、下注 =====
const SEEN = 'SELECT id FROM sport_matches WHERE start_at > ? AND start_at < ?';   // 畫面列的那幾場（前 7 天、後 21 天）
const span = now => [now - R0.SPORT_SHOW_PAST_MS, now + R0.SPORT_SHOW_NEXT_MS];
export async function sportQuote(env) {
  const now = Date.now(), w = span(now);
  await sportReady(env, now);
  const [m, b] = (await env.DB.batch([
    env.DB.prepare(`SELECT * FROM sport_matches WHERE id IN (${SEEN}) ORDER BY rowid`).bind(...w),
    env.DB.prepare(`SELECT * FROM bets WHERE match_id IN (${SEEN}) ORDER BY rowid`).bind(...w),
  ])).map(r => r.results);
  const R = rulesWith({ sheets: { SportMatches: m.map(toRow.matches), Bets: b.map(toRow.bets) }, props: await props(env, 'sportFullAt', 'sportError') });
  const out = R.sportQuoteData(R.sportReadMatchesSheet(), R.sportReadBetsSheet(), now);
  out.result = 'success';
  return out;
}
const sport = type => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const now = Date.now(), w = span(now), db = env.DB;
    await sportReady(env, now);
    const p = await loadPlayer(env, me, '', [
      db.prepare(`SELECT * FROM sport_matches WHERE id IN (${SEEN}) OR id = ? ORDER BY rowid`).bind(...w, String(input.match || '')),
      db.prepare(`SELECT * FROM bets WHERE line_id = ? OR match_id IN (${SEEN}) ORDER BY rowid`).bind(me, ...w),
      db.prepare("SELECT key, value FROM kv WHERE key IN ('sportFullAt', 'sportError')"),
    ]);
    p.sheets.SportMatches = p.extra[0].map(toRow.matches);
    p.sheets.Bets = betSheet(p.extra[1]);
    p.extra[2].forEach(r => { p.props[r.key] = r.value; });
    const list = rulesWith({ sheets: p.sheets }).sportReadMatchesSheet();
    p.over = { sportNow: () => new Date(now), sportSync: () => list };
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R[type](input));
};
export const sportMine = sport('sportMine');
export const sportBet = sport('sportBet');
