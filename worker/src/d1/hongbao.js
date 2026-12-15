// 新後端：紅包・發（2026-12-15）。玩家用自己錢包的錢發紅包，拼手氣。算法是 Code.gs 的 hbSend 那一段，讀寫見 book.js。
// 搶紅包同時動到「搶的人的錢包」（players.rev 擋）和「這包剩多少」（book.js 的 Hongbao guard 擋），同一個人搶兩次撞唯一索引。
// 相關的表一定要跟玩家在同一個 batch 讀（loadPlayer 的 extra），原因同 money.js。
import { Sheet, run, loadPlayer } from './book.js';
import { toRow, rulesWith } from './host.js';
import { sessionUser, all } from './read.js';

const R0 = rulesWith();
const hbSheet = rows => new Sheet(R0.HB_HEADERS, rows.map(toRow.hongbao));
const claimSheet = rows => new Sheet(R0.HB_CLAIM_HEADERS, rows.map(toRow.hongbaoClaims));
const who = async (env, input) => (input.session ? sessionUser(env, input.session) : null);

// 發一包：紅包碼撞到別包（主鍵）就整包重來，會換一個新的碼
export async function hbSend(env, input) {
  const me = await who(env, input);
  if (!me) return { result: 'unauthorized' };
  const load = async () => { const p = await loadPlayer(env, me, ''); p.sheets.Hongbao = hbSheet([]); return p; };
  return run(env, load, { sessionUser: () => me }, R => R.hbSend(input));
}

// 看一包（只讀，不用登入）
export async function hbOpen(env, input) {
  const me = await who(env, input), code = R0.cleanBonusCode(input.code);
  const [h, c] = (await env.DB.batch([
    env.DB.prepare('SELECT * FROM hongbao WHERE code = ?').bind(code),
    env.DB.prepare('SELECT * FROM hongbao_claims WHERE code = ? ORDER BY id').bind(code),
  ])).map(r => r.results);
  return rulesWith({ sheets: { Hongbao: h.map(toRow.hongbao), HongbaoClaims: c.map(toRow.hongbaoClaims) }, over: { sessionUser: () => me } }).hbOpen(input);
}

// 搶
export async function hbGrab(env, input) {
  const me = await who(env, input);
  if (!me) return { result: 'unauthorized' };
  const code = R0.cleanBonusCode(input.code);
  const load = async () => {
    const p = await loadPlayer(env, me, '', [
      env.DB.prepare('SELECT * FROM hongbao WHERE code = ?').bind(code),
      env.DB.prepare('SELECT * FROM hongbao_claims WHERE code = ? ORDER BY id').bind(code),
    ]);
    p.sheets.Hongbao = hbSheet(p.extra[0]);
    p.sheets.HongbaoClaims = claimSheet(p.extra[1]);
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R.hbGrab(input));
}

// 我的紅包：自己發的（順便退回過期的）、自己搶到的
export async function hbMine(env, input) {
  const me = await who(env, input);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const p = await loadPlayer(env, me, '', [
      env.DB.prepare('SELECT * FROM hongbao WHERE sender = ?1 OR code IN (SELECT code FROM hongbao_claims WHERE line_id = ?1) ORDER BY rowid').bind(me),
      env.DB.prepare('SELECT * FROM hongbao_claims WHERE line_id = ?1 OR code IN (SELECT code FROM hongbao WHERE sender = ?1) ORDER BY id').bind(me),
    ]);
    p.sheets.Hongbao = hbSheet(p.extra[0]);
    p.sheets.HongbaoClaims = claimSheet(p.extra[1]);
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R.hbMine(input));
}

// 排程（cron.js 每一輪）：過期沒搶完的退回發的人。一輪最多五包（免費版一次只能算 10 毫秒），沒有就回 null
export async function hbExpireDue(env, now) {
  const due = await all(env, "SELECT code, sender FROM hongbao WHERE status = 'open' AND expires_at <= ? ORDER BY expires_at LIMIT 5", now);
  if (!due.length) return null;
  let n = 0, back = 0;
  for (const d of due) {
    const load = async () => {
      const p = await loadPlayer(env, d.sender, '', [env.DB.prepare('SELECT * FROM hongbao WHERE code = ?').bind(d.code)]);
      p.sheets.Hongbao = hbSheet(p.extra[0]);
      return p;
    };
    const out = await run(env, load, {}, R => R.hbExpireCode(d.code));
    if (typeof out === 'number') { n++; back += out; }
  }
  return `紅包退回 ${n} 包，共 $${back}`;
}
