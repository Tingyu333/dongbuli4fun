// 新後端：訂房、查訂房、取消、領票退票、留言、許願（2026-12-14，第六批）。算法是 Code.gs 原本的函式，讀寫見 book.js。
// 除了許願拿獎金，這些都不會動到玩家，沒有版本號可以擋同時寫，所以在寫的那一句 SQL 裡再檢查一次（book.js 的 TABLES）。
import { Sheet, run, loadPlayer } from './book.js';
import { rulesWith, toRow, Utilities } from './host.js';
import { all, sessionUser } from './read.js';

const R0 = rulesWith(), HOUR = 3600e3;
const BOOKING_HEAD = ['timestamp', 'room_name', 'guest_name', 'phone', 'check_in', 'check_out', 'status', 'id', 'guests', 'email', 'confirm_mailed'];
const TICKET_HEAD = ['timestamp', 'booking_id', 'seat', 'name', 'email'];
const hourStart = () => Math.floor(Date.now() / HOUR) * HOUR;   // 台灣差整整 8 小時，整點一樣
const id40 = v => String(v || '').slice(0, 40);

// 「這小時幾筆了」直接數資料庫，不用另外記
const counted = (prefix, n) => k => (k.startsWith(prefix) ? String(n) : null);

// 拿電話查、取消的次數限制：記在 limits 表。兩個人同時加，第二個發現數字變了會重來
function limitsOf(db, rows) {
  const was = new Map(rows.map(r => [r.key, r.n])), now = new Map(was);
  const cache = k => (k.startsWith('lim:') ? String(now.get(k) ?? 0) : null);
  cache.put = (k, v) => k.startsWith('lim:') && !!now.set(k, Number(v));
  const more = () => {
    const changed = [...now].filter(([k, n]) => was.get(k) !== n);
    return changed.length ? [db.prepare('DELETE FROM limits WHERE until < ?').bind(Date.now()), ...changed.map(([k, n]) => db.prepare(
      'INSERT INTO limits (key, n, until) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET n = CASE WHEN n = ?4 THEN ?2 END').bind(k, n, hourStart() + HOUR, was.get(k) ?? 0))] : [];
  };
  return { cache, more };
}
const limitRows = (db, ...names) => {
  const hour = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyyMMddHH');
  return db.prepare('SELECT key, n FROM limits WHERE key IN (SELECT value FROM json_each(?))').bind(JSON.stringify(names.map(n => `lim:${n}:${hour}`)));
};

// 給主人的通知信先放進 mails 表，跟訂房同一筆交易；誰去寄、每日上限是之後的事（migrations/0012）
const outbox = sheets => { const s = sheets.Mails = new Sheet(['timestamp', 'kind', 'subject', 'body']); return { sendOwnerMail: (subject, body) => { s.appendRow([new Date(), 'owner', subject, body]); } }; };

// ===== 訂房 =====
export async function booking(env, input) {
  // 試算表會自己把「2026-1-5」整理成日期，資料庫不會，比撞期會比錯，所以只收 YYYY-MM-DD（網頁本來就這樣送）
  if (![input.check_in, input.check_out].every(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d))) return { result: 'error', error: '日期不正確' };
  const load = async () => {
    const list = await all(env, 'SELECT * FROM bookings ORDER BY rowid');
    const sheets = { Bookings: new Sheet(BOOKING_HEAD, list.map(toRow.bookings)), Tickets: new Sheet(TICKET_HEAD) }, over = outbox(sheets);
    return { sheets, over, cache: counted('bookings:', list.filter(b => b.created_at >= hourStart()).length) };
  };
  return run(env, load, {}, R => R.addBooking({ ...input }));
}
export async function lookup(env, input) {
  const db = env.DB, phone = R0.normalizePhone(input.phone);
  const load = async () => {
    const [b, t, l] = (await db.batch([
      db.prepare('SELECT * FROM bookings ORDER BY rowid'), db.prepare('SELECT * FROM tickets ORDER BY rowid'), limitRows(db, 'lookupAll', 'lookup:' + phone),
    ])).map(r => r.results);
    return { sheets: { Bookings: b.map(toRow.bookings), Tickets: t.map(toRow.tickets) }, ...limitsOf(db, l) };
  };
  return run(env, load, {}, R => R.lookupBookings(input));
}
export async function cancel(env, input) {
  const db = env.DB, phone = R0.normalizePhone(input.phone), id = id40(input.id);
  const load = async () => {
    const [b, l] = (await db.batch([db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id), limitRows(db, 'cancel:' + phone, 'cancelFail:' + id)])).map(r => r.results);
    const sheets = { Bookings: new Sheet(BOOKING_HEAD, b.map(toRow.bookings)) }, over = outbox(sheets);
    return { sheets, over, ...limitsOf(db, l) };
  };
  return run(env, load, {}, R => R.cancelBooking(input));
}

// ===== 入住券 =====
const ticket = rule => async (env, input) => {
  const db = env.DB, id = String(input.id || '');
  const load = async () => {
    const [b, t] = (await db.batch([db.prepare('SELECT * FROM bookings WHERE id = ?').bind(id), db.prepare('SELECT * FROM tickets WHERE booking_id = ? ORDER BY rowid').bind(id)])).map(r => r.results);
    return { sheets: { Bookings: b.map(toRow.bookings), Tickets: new Sheet(TICKET_HEAD, t.map(toRow.tickets)) } };
  };
  return run(env, load, {}, R => R[rule](input));
};
export const claim = ticket('claimTicket');
export const unclaim = ticket('unclaimTicket');

// ===== 留言板 =====
export async function review(env, input) {
  const name = R0.cleanName(input.name).replace(/^'/, ''), message = String(input.message || '').trim().replace(/^'/, '');   // 存進去的樣子：開頭的 ' 會被吃掉（跟試算表一樣）
  const load = async () => {
    const now = Date.now(), list = await all(env, 'SELECT * FROM reviews WHERE created_at > ? ORDER BY id', Math.min(hourStart() - 1, now - 600e3));
    const again = list.some(r => r.created_at > now - 600e3 && r.name === name && r.message === message);
    const count = counted('reviews:', list.filter(r => r.created_at >= hourStart()).length);
    return { sheets: { Reviews: new Sheet(['timestamp', 'name', 'rating', 'message']) }, cache: k => count(k) ?? (again && k.startsWith('review-last:') ? '1' : null) };
  };
  return run(env, load, {}, R => R.addReview(input));
}

// ===== 許願池 =====
export async function wishAdd(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => {
    const p = await loadPlayer(env, me, '', [env.DB.prepare('SELECT * FROM wishes WHERE line_id = ? OR created_at >= ? ORDER BY rowid').bind(me, hourStart())]), list = p.extra[0];
    p.sheets.Wishes = new Sheet(R0.WISH_HEADERS, list.map(toRow.wishes));
    p.cache = counted('wishes:', list.filter(w => w.created_at >= hourStart()).length);
    return p;
  };
  return run(env, load, { sessionUser: () => me }, R => R.wishAdd(input));
}
export async function wishVote(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return { result: 'unauthorized' };
  const load = async () => ({ sheets: { Wishes: new Sheet(R0.WISH_HEADERS, (await all(env, 'SELECT * FROM wishes WHERE id = ?', String(input.id || ''))).map(toRow.wishes)) } });
  return run(env, load, { sessionUser: () => me }, R => R.wishVote(input));
}
