// 新後端：領紅包、聚寶盆、保險（2026-12-13，第四批）。算法是 Code.gs 原本的函式，讀寫見 book.js
// 這些都會改 Players，靠 players.rev 擋同時寫。**相關的表一定要跟玩家在同一個 batch 讀**（loadPlayer 的 extra），
// 分開讀的話，中間被別人改了會看不出來，可能同一張保單領兩次。
import { Sheet, run, loadPlayer } from './book.js';
import { toRow, rulesWith, Utilities } from './host.js';
import { sessionUser } from './read.js';

const R0 = rulesWith();
const twDay = () => Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');

// ===== 保險 =====
const policy = type => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const p = await loadPlayer(env, me, '', [env.DB.prepare('SELECT * FROM policies WHERE line_id = ? ORDER BY rowid').bind(me)]);
    p.sheets.Policies = new Sheet(R0.POLICY_HEADERS, p.extra[0].map(toRow.policies));
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R[type](input));
};
export const policyBuy = policy('policyBuy');
export const policyClaim = policy('policyClaim');
export const policyCancel = policy('policyCancel');

// ===== 聚寶盆 =====
// 一天一張：資料庫也有唯一索引（jubao_daily）擋著
export async function jubaoDraw(env, input) {
  const me = input.session ? await sessionUser(env, input.session) : null;
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const today = twDay();
    const p = await loadPlayer(env, me, '', [
      env.DB.prepare('SELECT * FROM jubao WHERE line_id = ? AND day = ? ORDER BY id').bind(me, today),
      env.DB.prepare('SELECT * FROM jubao_gifts WHERE line_id = ?').bind(me),
    ]);
    p.sheets.Jubao = new Sheet(R0.JUBAO_HEADERS, p.extra[0].map(toRow.jubao));
    p.sheets.JubaoGifts = new Sheet(R0.JUBAO_GIFT_HEADERS, p.extra[1].map(toRow.jubaoGifts));
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R.jubaoDraw(input));
}

// ===== 領紅包 =====
// 沒登入也能領（錢由手機自己加），所以不一定有玩家。份數、一支手機一次，寫的時候資料庫再檢查一遍（book.js 的 BonusClaims）
export async function bonusClaim(env, input) {
  const me = input.session ? await sessionUser(env, input.session) : null, code = R0.cleanBonusCode(input.code);
  const load = async () => {
    const p = await loadPlayer(env, me || '', '', [
      env.DB.prepare('SELECT * FROM bonuses WHERE code = ?').bind(code),
      env.DB.prepare('SELECT * FROM bonus_claims WHERE code = ?').bind(code),
    ]);
    p.sheets.Bonuses = p.extra[0].map(toRow.bonuses);
    p.sheets.BonusClaims = new Sheet(['timestamp', 'code', 'device'], p.extra[1].map(toRow.bonusClaims));
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R.bonusClaim(input));
}
