// 新後端：寄信（2026-12-14）。Worker 不能直接用主人的 Gmail，所以帶密鑰請 Apps Script 寄（Code.gs 的 workerMail），每日上限也在那邊算。
// 信跟訂房、改狀態存在同一筆交易（mails 表），存好馬上寄，沒寄成的留著，排程每 5 分鐘再試。寄完整列刪掉（信裡有電話、Email）。兩種：
//   kind = owner：給主人的，subject、body 就是內容。不送收件人，只會寄到 Apps Script 的 OWNER_EMAIL
//   kind = guest：給旅人的（只有後台改狀態會有，admin.js）。subject 是 confirmed 或 cancelled，body 是 JSON { to, name, b }。
//     內容由 Apps Script 照固定模板寫，這裡不能決定寫什麼。**切換夜以前不送收件人**，Apps Script 會改寄給主人看樣子，測試不會寄到旅人
import { all } from './read.js';

const HOLD = 10 * 60e3;   // 拿去寄了多久還沒有結果，就當作斷線、可以再試
const IDS = '(SELECT value FROM json_each(?))';

// 回 { sent, left, error }（幾封）。booking：只寄這筆訂房給旅人的信
export async function deliver(env, now = Date.now(), booking = null) {
  if (!env.WORKER_KEY) return { sent: 0, left: 0, error: '沒有密鑰，信先留著' };
  // 確認信還沒寄出去、訂房又取消了：不要寄「老闆准了」
  await env.DB.prepare("DELETE FROM mails WHERE kind = 'guest' AND subject = 'confirmed' AND NOT EXISTS (SELECT 1 FROM bookings WHERE id = body ->> '$.b.id' AND status = 'confirmed')").run();
  // sent_at 在這裡的意思是「什麼時候拿去寄的」：同時有兩個人來拿，一封信只會被一個拿走
  const list = await all(env, `UPDATE mails SET sent_at = ?1 WHERE id IN (SELECT id FROM mails WHERE (sent_at IS NULL OR sent_at < ?2)
    AND (?3 IS NULL OR (kind = 'guest' AND body ->> '$.b.id' = ?3)) ORDER BY id LIMIT 10) RETURNING id, kind, subject, body, created_at`, now, now - HOLD, booking);
  if (!list.length) return { sent: 0, left: 0, error: '' };
  const live = env.BACKEND === 'd1', key = m => m.id + '-' + m.created_at;   // 加上存的時間：資料庫重匯以後 id 會從 1 再來，不能被當成寄過的
  const pack = m => {
    if (m.kind !== 'guest') return { id: key(m), subject: (live ? '' : '（測試）') + m.subject, body: m.body };
    const { to, name, b } = JSON.parse(m.body);
    return { id: key(m), guest: m.subject, name, b, ...(live ? { to } : {}) };
  };
  let res;
  try {
    const r = await fetch(env.GAS_URL, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: AbortSignal.timeout(40e3),
      body: JSON.stringify({ type: 'workerMail', key: env.WORKER_KEY, mails: list.map(pack) }),
    });
    res = await r.json();
  } catch (e) { res = { error: '連不上 Apps Script：' + (e?.message || e) }; }
  const has = k => { const s = new Set(Array.isArray(res[k]) ? res[k] : []); return list.filter(m => s.has(key(m))); };
  const done = has('done'), bad = has('bad'), left = list.filter(m => !done.includes(m) && !bad.includes(m)), ids = l => JSON.stringify(l.map(m => m.id));
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM mails WHERE id IN ${IDS}`).bind(ids(done.concat(bad))),   // bad：資料不對，再寄幾次也一樣
    env.DB.prepare(`UPDATE mails SET sent_at = NULL WHERE id IN ${IDS}`).bind(ids(left)),
    env.DB.prepare(`UPDATE bookings SET confirm_mailed = ? WHERE confirm_mailed IS NULL AND id IN ${IDS}`).bind(now, JSON.stringify(done.filter(m => m.kind === 'guest' && m.subject === 'confirmed').map(m => JSON.parse(m.body).b.id))),
  ]);
  const error = left.length || bad.length ? res.error || (res.result === 'unauthorized' ? '密鑰不對' : bad.length ? '信的資料不對' : '不知道為什麼') : '';
  return { sent: done.length, left: left.length, bad: bad.length, error };
}

// 排程和訂房之後用的：回一句結果（排程會記下來），有沒寄出去的就丟例外
export async function sendMails(env, now = Date.now()) {
  const r = await deliver(env, now);
  if (r.left || r.bad) throw new Error(`寄了 ${r.sent} 封，${r.left + r.bad} 封沒寄出去：${r.error}`);
  return r.sent ? `寄了 ${r.sent} 封` : r.error || '沒有信';
}
