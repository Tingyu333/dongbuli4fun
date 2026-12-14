// 新後端：寄信（2026-12-14）。Worker 不能直接用主人的 Gmail，所以帶密鑰請 Apps Script 寄（Code.gs 的 workerMail）。
// **只能寄給主人自己**：這裡不送收件人，信箱是 Apps Script 的指令碼屬性 OWNER_EMAIL，每日上限也在那邊算。
// 信跟訂房存在同一筆交易（mails 表）。訂完房馬上寄，沒寄成的留著，排程每 5 分鐘再試。寄完整列刪掉（信裡有電話、Email）。
import { all } from './read.js';

const HOLD = 10 * 60e3;   // 拿去寄了多久還沒有結果，就當作斷線、可以再試

// 回一句結果（排程會記下來）。沒設密鑰就不寄，信留著
export async function sendMails(env, now = Date.now()) {
  if (!env.WORKER_KEY) return '沒有密鑰，信先留著';
  // sent_at 在這裡的意思是「什麼時候拿去寄的」：同時有兩個人來拿，一封信只會被一個拿走
  const list = await all(env, 'UPDATE mails SET sent_at = ?1 WHERE id IN (SELECT id FROM mails WHERE sent_at IS NULL OR sent_at < ?2 ORDER BY id LIMIT 10) RETURNING id, subject, body, created_at', now, now - HOLD);
  if (!list.length) return '沒有信';
  const test = env.BACKEND === 'd1' ? '' : '（測試）';   // 切換夜以前都是測試資料庫的信
  let res;
  try {
    const r = await fetch(env.GAS_URL, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: AbortSignal.timeout(40e3),
      // id 加上存的時間：資料庫重匯以後 id 會從 1 再來，不能被當成寄過的
      body: JSON.stringify({ type: 'workerMail', key: env.WORKER_KEY, mails: list.map(m => ({ id: m.id + '-' + m.created_at, subject: test + m.subject, body: m.body })) }),
    });
    res = await r.json();
  } catch (e) { res = { error: '連不上 Apps Script：' + (e?.message || e) }; }
  const done = new Set(Array.isArray(res.done) ? res.done : []), sent = [], left = [];
  list.forEach(m => (done.has(m.id + '-' + m.created_at) ? sent : left).push(m.id));
  const IDS = '(SELECT value FROM json_each(?))';
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM mails WHERE id IN ${IDS}`).bind(JSON.stringify(sent)),
    env.DB.prepare(`UPDATE mails SET sent_at = NULL WHERE id IN ${IDS}`).bind(JSON.stringify(left)),
  ]);
  if (left.length) throw new Error(`寄了 ${sent.length} 封，${left.length} 封沒寄出去：${res.error || (res.result === 'unauthorized' ? '密鑰不對' : '不知道為什麼')}`);
  return `寄了 ${sent.length} 封`;
}
