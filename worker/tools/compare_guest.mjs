#!/usr/bin/env node
// 訂房、查訂房、取消、領票退票、留言、許願的新舊比對（2026-12-14）。最後比每個玩家、每張表、每一封給主人的信。
//   cd worker && node tools/compare_guest.mjs data/匯出檔.json data/import.sql [幾次，預設 4000]　（SEED=數字 換一組亂數）
// 名字、電話、信箱都是假的；信不會真的寄。
import { clock, db, sheetsData, mails, bag, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { Utilities } from '../src/d1/host.js';

const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(Number(process.env.SEED) || 27), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const realRandom = Math.random, realUuid = Utilities.getUuid;
const dice = seed => { Math.random = gen(seed * 7919); const g = gen(seed * 104729); Utilities.getUuid = () => Array.from({ length: 32 }, () => Math.floor(g() * 16).toString(16)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); };
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const day = n => Utilities.formatDate(new Date(clock.now + n * 864e5), 'Asia/Taipei', 'yyyy-MM-dd');
const mailsBefore = mails.length;

// ===== 1. 隨機 =====
const people = db.prepare('SELECT line_id, min(session) session FROM sessions GROUP BY line_id').all();
const NAMES = ['小明', '阿花', '茱莉', '=1+1', '@老王', "'引號", '  有空白 ', '名字真的非常非常非常非常長', '+886', 'Bob', '李'], PHONES = Array.from({ length: 12 }, (_, i) => '09' + String(12345678 + i * 1111));
const looks = p => pick([p, p, p.replace(/^(....)(...)/, '$1-$2-'), p.slice(1), '+886' + p.slice(1), ' ' + p]);
const MAILS = ['', '', '', 'a@example.com', 'b.c@example.com', '不是信箱', undefined, 'x@y', 'long' + 'g'.repeat(100) + '@example.com'];
const WORDS = ['想要養貓', '多一點刮刮樂', '=SUM(A1)', '-扣錢', "'開頭有引號", '四個字啊', '短', '第一行\n\n\n\n第二行', '很長'.repeat(110), '換行\r\n了喔', '<b>粗體</b>'];
const RUSH = [[0, 0.14], [0.14, 0.24], [0.62, 0.72], [0.72, 0.82], [0.82, 0.95], [0.24, 0.34]];   // 訂房、查、留言、許願、附議、取消
const seats = [], said = [];
const books = [], wishIds = ['wnone'];
const N = Number(process.argv[4]) || 4000, tally = {}, why = {};
clock.now += 3600e3;   // 匯出那一小時的計數，假的舊後端不知道，先走過去
for (let i = 0; i < N; i++) {
  // 每 1,000 次裡有 350 次是「一窩蜂」：時間幾乎不動、都送同一種，才撞得到每小時上限
  const rush = i % 1000 < 350 ? RUSH[Math.floor(i / 1000) % RUSH.length] : null;
  if (rush) clock.now += int(100, 4000);
  else { clock.now += maybe(0.15) ? int(1, 40) * 60000 : int(1, 60) * 1000; if (maybe(0.01)) clock.now += int(1, 30) * 3600e3; }
  bag['mailCount-owner'] = '';   // 舊後端一天只寄 50 封；新的先全部存著，寄的時候才算
  const p = pick(people), session = maybe(0.03) ? pick(['', undefined, 'ffffffff-0000-0000-0000-000000000000']) : p.session, x = rush && maybe(0.95) ? rush[0] + rnd() * (rush[1] - rush[0]) : rnd(), b = books.length && maybe(0.93) ? pick(books.slice(-12)) : { id: pick(['', 'none', null, undefined]), phone: PHONES[0] };
  let a, query;
  if (x < 0.14) {
    const from = int(maybe(0.1) ? -3 : 0, 90), n = maybe(0.06) ? int(-1, 0) : int(1, 4), phone = pick(PHONES);
    a = { room_name: '絆', guest_name: pick(NAMES), phone: looks(phone), check_in: maybe(0.03) ? pick(['', undefined]) : day(from), check_out: day(from + n), guests: pick([1, 2, 2, 3, 4, '3', 9, 0, 'x', undefined]), email: pick(MAILS) };
    if (maybe(0.5)) a.type = 'booking';
  } else if (x < 0.24) a = { type: 'lookup', phone: maybe(0.05) ? pick(['', '123', undefined]) : looks(pick(PHONES)) };
  else if (x < 0.34) a = !rush && maybe(0.75) ? { type: 'claim', id: b.id, name: pick(NAMES), email: pick(MAILS) } : { type: 'cancel', id: b.id, phone: maybe(rush ? 0.8 : 0.25) ? looks(pick(PHONES)) : b.phone };
  else if (x < 0.52) a = { type: 'claim', id: b.id, name: maybe(0.04) ? '' : pick(NAMES), email: pick(MAILS) };
  else if (x < 0.62 && seats.length && maybe(0.6)) a = { type: pick(['unclaim', 'unclaim', 'claim']), ...pick(seats.slice(-10)), email: pick(MAILS) };
  else if (x < 0.62) a = { type: 'unclaim', id: b.id, seat: pick([1, 2, 2, 3, 4, '2', 'x']), name: pick(NAMES) };
  else if (x < 0.72) a = { type: 'review', name: maybe(0.04) ? ' ' : pick(NAMES), rating: maybe(0.06) ? pick([0, 6, 'x', null]) : pick([1, 2, 3, 4, 5, '4', 4.6]), message: maybe(0.5) ? pick([...WORDS, '', '太長'.repeat(160)]) : maybe(0.3) && said.length ? pick(said.slice(-3)) : '留言 ' + i };
  if (a?.type === 'review' && maybe(0.7)) { a.name = '阿花'; said.push(a.message); }
  if (a) ;
  else if (x < 0.82) a = { type: 'wishAdd', session, kind: pick(['game', 'idea', 'bug', 'other', 'x', undefined]), text: maybe(0.4) ? pick(WORDS) : '願望 ' + i };
  else if (x < 0.95) a = { type: 'wishVote', session, id: maybe(0.05) ? pick(wishIds) : pick(wishIds.slice(-8)), ...(rush ? { session: people[0].session } : {}) };
  else if (x < 0.96) a = { type: 'wishList', session };
  else query = pick([{ action: 'getReviews' }, { action: 'getTicket', id: b.id || '' }, {}]);
  if (a && a.session === undefined) delete a.session;
  dice(i + 1); const o = askOld(a, query); dice(i + 1); const n = await askNew(a, query);
  const k = a ? a.type || 'booking' : 'GET ' + (query.action || 'bookings'), d = diff(o, n), s = (tally[k] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (Array.isArray(o) || o.result === 'success') s.yes++; else { s.no++; const e = `${k}：${o.error || o.result}`; why[e] = (why[e] || 0) + 1; }
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a || query).slice(0, 250)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  if (k === 'booking' && o.id) books.push({ id: o.id, phone: a.phone });
  if (k === 'claim' && o.seat > 1) { seats.push({ id: a.id, seat: o.seat, name: a.name }); if (o.emailKept) why['claim：Email 已經有了，不換掉'] = (why['claim：Email 已經有了，不換掉'] || 0) + 1; }
  if (k === 'wishAdd' && o.id) wishIds.push(o.id);
}
Math.random = realRandom; Utilities.getUuid = realUuid;
Object.entries(tally).forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));
if (process.env.VERBOSE) Object.entries(why).sort().forEach(([k, n]) => console.log(`    ${k} × ${n}`));

const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家，總共 $${list.reduce((t, p) => t + p.money, 0).toLocaleString()}`);
differ.slice(0, 10).forEach(x => console.log('    ' + x));
const ymd = v => (v instanceof Date ? Utilities.formatDate(v, 'Asia/Taipei', 'yyyy-MM-dd') : v);
const t = v => (v instanceof Date ? +v : typeof v === 'boolean' ? +v : v === '' || v == null ? null : v);
const same = (name, old, sql) => {
  const n = db.prepare(sql).all().map(r => JSON.stringify(Object.values(r).map(t))).sort(), o = old.map(r => JSON.stringify(r.map(t))).sort(), off = o.findIndex((x, i) => x !== n[i]);
  ok('存進去的 ' + name, o.length === n.length && off < 0, `${n.length} 列`);
  if (off >= 0) console.log('    舊', o[off].slice(0, 300), '\n    新', n[off]?.slice(0, 300));
};
const old = name => sheetsData[name].slice(1);
same('訂房', old('Bookings').filter(r => r[4]).map(r => [r[0], r[1], r[2], String(r[3]), ymd(r[4]), ymd(r[5]), r[6] || 'confirmed', r[7], Number(r[8]) || 1, r[9], r[10]]), 'SELECT created_at, room_name, guest_name, phone, check_in, check_out, status, id, guests, email, confirm_mailed FROM bookings');
same('入住券', old('Tickets').filter(r => r[1]).map(r => [r[0], r[1], r[2], String(r[3]), r[4]]), 'SELECT created_at, booking_id, seat, name, email FROM tickets');
same('留言', old('Reviews').filter(r => r[1] || r[3]).map(r => [r[0], String(r[1]), r[2], String(r[3])]), 'SELECT created_at, name, rating, message FROM reviews');
same('願望', old('Wishes').map(r => [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9]]), 'SELECT created_at, id, line_id, kind, text, status, reply, voters, hidden, replied_at FROM wishes');
same('給主人的信', mails.slice(mailsBefore).map(m => [m.subject, m.body]), 'SELECT subject, body FROM mails');

// ===== 2. 同時 =====
console.log('');
clock.now += 40 * 864e5;
const till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i))));
const won = rs => rs.filter(r => r.result === 'success'), one = (sql, ...v) => Object.values(db.prepare(sql).get(...v))[0];
db.exec("UPDATE bookings SET status = 'cancelled'; DELETE FROM mails; DELETE FROM limits");
const mk = (from, to, more) => ({ type: 'booking', room_name: '絆', guest_name: '同時', phone: '0988000111', check_in: day(from), check_out: day(to), guests: 4, email: '', ...more });
let rs = await times(12, i => mk(5 + i % 3, 8 + i % 3));
ok('12 個人同時訂重疊的日子，只訂到一個', won(rs).length === 1 && rs.filter(r => r.result === 'conflict').length === 11 && one("SELECT count(*) FROM bookings WHERE status = 'pending'") === 1 && one('SELECT count(*) FROM mails') === 1);
const id = won(rs)[0].id;
rs = await times(6, i => mk(20 + i * 2, 22 + i * 2));
ok('同時訂接著住的六段日子，都訂到', won(rs).length === 6);
rs = await times(10, i => ({ type: 'claim', id, name: '朋友' + i, email: '' }));
ok('剩 3 張票 10 個人同時領，剛好 3 個人領到不同張', won(rs).length === 3 && new Set(won(rs).map(r => r.seat)).size === 3 && rs.filter(r => r.result === 'full').length === 7);
const got = won(rs)[0], who = got.seats[got.seat - 1].name;
await times(6, () => ({ type: 'unclaim', id, seat: got.seat, name: who }));
ok('同一張票同時退 6 次，別人的票還在', one('SELECT count(*) FROM tickets WHERE booking_id = ?', id) === 3);
rs = await times(8, () => ({ type: 'claim', id, name: '同一個人', email: '' }));
ok('同一個人同時領 8 次，只佔一張', won(rs).length === 8 && one("SELECT count(*) FROM tickets WHERE booking_id = ? AND name = '同一個人'", id) === 1);
db.exec('DELETE FROM mails');
rs = await times(5, () => ({ type: 'cancel', id, phone: '0988000111' }));
ok('同一筆同時取消 5 次，只寄一封信', won(rs).length === 5 && one('SELECT count(*) FROM mails') === 1);
rs = await times(8, i => ({ type: 'cancel', id, phone: '09770000' + (10 + i) }));
ok('同一筆拿 8 支電話猜，第 6 次起擋住', rs.filter(r => /找不到/.test(r.error)).length === 5 && rs.filter(r => /試太多次/.test(r.error)).length === 3);
rs = await times(25, () => ({ type: 'lookup', phone: '0988000111' }));
ok('同一支電話同時查 25 次，只給查 10 次', won(rs).length === 10);
clock.now += 3600e3;
rs = await times(2, () => ({ type: 'lookup', phone: '0988000111' }));
ok('過一小時又可以查，舊的計數順手清掉', won(rs).length === 2 && one('SELECT count(*) FROM limits') === 2);
clock.now += 3600e3; rs = [];
for (let i = 0; i < 310; i++) rs.push(await askNew({ type: 'lookup', phone: '09' + (30000000 + i) }));
ok('換 310 支電話一直查，全站一小時只給查 300 次', won(rs).length === 300 && /查的人太多/.test(rs.at(-1).error));
rs = await times(9, () => ({ type: 'review', name: '手滑', rating: 5, message: '按了好多下' }));
ok('同一句留言同時送 9 次，只留一次', won(rs).length === 1);
const a = people[0], money = () => one('SELECT money FROM players WHERE line_id = ?', a.line_id), m0 = money();
rs = await times(9, i => ({ type: 'wishAdd', session: a.session, kind: 'idea', text: '同時許的願 ' + i }));
ok('同時許 9 個願，一天只收 3 個、獎金只給一次', won(rs).length === 3 && rs.filter(r => r.reward > 0).length === 1 && money() === m0 + rs.find(r => r.reward > 0).reward, `獎金 $${money() - m0}`);
const a2 = people[1];
await till({ type: 'wishAdd', session: a2.session, kind: 'idea', text: '今天的第一個願' });
rs = await times(9, i => ({ type: 'wishAdd', session: a2.session, kind: 'idea', text: i % 2 ? '一樣的願望' : '不一樣的願望 ' + i }));
ok('許過一個以後再同時許 9 個，只再收 2 個', won(rs).length === 2 && one("SELECT count(*) FROM wishes WHERE line_id = ? AND text LIKE '%一樣的願望%'", a2.line_id) === 2);
const wish = one('SELECT id FROM wishes WHERE line_id = ? ORDER BY rowid DESC LIMIT 1', a.line_id);
rs = await times(people.length - 1, i => ({ type: 'wishVote', session: people[i + 1].session, id: wish }));
ok(`${people.length - 1} 個人同時附議，一票都沒少`, JSON.parse(one('SELECT voters FROM wishes WHERE id = ?', wish)).length === people.length - 1 && won(rs).length === people.length - 1);

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
