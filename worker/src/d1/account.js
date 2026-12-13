// 新後端：LINE 登入、登出、暱稱頭像、錢包同步（2026-12-13，第二批）。算法是 Code.gs 原本的函式，讀寫見 book.js
import { run, loadPlayer } from './book.js';
import { sessionUser } from './read.js';
import { rulesWith } from './host.js';

const R0 = rulesWith();

// 問 LINE 這張 ID token 是不是真的、是誰的（跟 Code.gs 的 verifyLineToken 同一套規則，只是要等網路）
async function verifyLineToken(idToken) {
  if (!idToken || idToken.length > 4000) return null;
  const res = await fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'POST', body: new URLSearchParams({ id_token: idToken, client_id: R0.LINE_LOGIN_CHANNEL_ID }) });
  if (res.status !== 200) return null;
  const p = await res.json();
  if (String(p.aud) !== R0.LINE_LOGIN_CHANNEL_ID || !p.sub) return null;
  return { sub: String(p.sub), name: String(p.name || '旅人').slice(0, 20), picture: /^https:\/\//.test(p.picture || '') ? String(p.picture) : '' };
}

export async function lineLogin(env, input) {
  const who = await verifyLineToken(String(input.idToken || ''));
  if (!who) return { result: 'error', error: 'LINE 登入驗證不過，再試一次' };
  return run(env, () => loadPlayer(env, who.sub), { verifyLineToken: () => who }, R => R.lineLogin(input));
}

export async function lineLogout(env, input) {
  const session = String(input.session || '');
  if (/^[0-9a-f-]{20,60}$/i.test(session)) await env.DB.prepare('DELETE FROM sessions WHERE session = ?').bind(session).run();
  return { result: 'success' };
}

const mine = name => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  return run(env, () => loadPlayer(env, me, input.sid), { sessionUser: () => me }, R => R[name](input));
};
export const walletSync = mine('walletSync');
export const profile = mine('profileSet');
