// 新後端：定時自動跑（2026-12-14）。wrangler.toml 只有一個每 5 分鐘的排程（免費帳號整個只能有 5 個），在這裡決定這一輪做什麼。
// 免費版一次只能算 10 毫秒，所以錯開：整點、15、30、45 分補股價，5、20、35、50 分看運動，10、25、40、55 分看要不要清理；信每一輪都看。
// 沒有跑到也沒關係：股價、晚報、派彩有人打開網頁也會補；清理隔天再做。舊後端的「算排行榜」不用了，現在是現算的。
import { stockReady } from './stock.js';
import { sportReady } from './sport.js';
import { sendMails } from './mail.js';
import { props } from './read.js';
import { hbExpireDue } from './hongbao.js';
import { monthRoll } from './month.js';

const DAY = 864e5, TW = 8 * 3600e3;
const KV = 'INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at';
const KEEP = { syncs: 30, sessions: 90, mails: 7 };   // 留幾天

// 每天清一次（凌晨四點以後的第一輪）：舊的錢包流水號、很久沒用的通行證、過期的次數限制、一個禮拜都寄不出去的信
export async function clean(env, now) {
  const day = String(Math.floor((now + TW - 4 * 3600e3) / DAY));   // 一天從凌晨四點算起
  if ((await props(env, 'cleanDay')).cleanDay === day) return null;
  const db = env.DB, del = (sql, at) => db.prepare(sql + ' RETURNING 1').bind(at);
  const out = await db.batch([
    del('DELETE FROM wallet_syncs WHERE at < ?', now - KEEP.syncs * DAY),
    del('DELETE FROM sessions WHERE last_used < ?', now - KEEP.sessions * DAY),
    del('DELETE FROM limits WHERE until < ?', now),
    del('DELETE FROM mails WHERE created_at < ?', now - KEEP.mails * DAY),
    db.prepare(KV).bind('cleanDay', day, now),
  ]);
  const [a, b, c, d] = out.map(r => r.results.length);
  return `清掉流水號 ${a}、通行證 ${b}、次數限制 ${c}、寄不出去的信 ${d}`;
}

const TURNS = [['stock', stockReady], ['sport', sportReady], ['clean', clean]];
export async function cron(env, at = Date.now()) {
  const turn = TURNS[Math.floor(at / 300e3) % 3], notes = [];
  // 一件壞掉不影響另一件；結果記在 kv 的 job:名字（時間在 updated_at）
  for (const [name, work] of [['month', monthRoll], turn, ['mail', sendMails], ['hongbao', hbExpireDue]]) {   // month：換月抄月榜的底、發打工王（2026-12-17），每一輪都看，沒換月就不記   // 紅包・發過期退回（2026-12-15）：每一輪都看，沒有就不記
    let msg;
    try { msg = await work(env, Date.now()); } catch (e) { msg = '失敗：' + (e?.message || e); console.error('排程 ' + name, e); }
    if (msg !== null) notes.push(env.DB.prepare(KV).bind('job:' + name, String(msg || 'OK').slice(0, 200), Date.now()));
  }
  if (notes.length) await env.DB.batch(notes);
}
