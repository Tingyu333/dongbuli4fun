#!/usr/bin/env node
// 兩個後台的新舊比對（2026-12-14）：登入、改預約狀態和寄給旅人的信、紅包、玩家、道具、許願、公告、國安基金、小島、體檢。最後比每張表和每一封信。
//   cd worker && node tools/compare_admin.mjs data/匯出檔.json data/import.sql [幾次，預設 2500]　（SEED=數字 換一組亂數）
// 信不會真的寄：新後端請「舊後端」寄的那一段，接到這裡假的 Apps Script。
import { clock, db, env, web, gas, sheetsData, mails, bag, askOld, askNew, diff, playersDiff } from './harness.mjs';
import { Utilities } from '../src/d1/host.js';

const gen = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = gen(Number(process.env.SEED) || 27), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], maybe = p => rnd() < p;
const dice = seed => { Math.random = gen(seed * 7919); const g = gen(seed * 104729); Utilities.getUuid = () => Array.from({ length: 32 }, () => Math.floor(g() * 16).toString(16)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); };
const realRandom = Math.random, realUuid = Utilities.getUuid;
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const day = n => Utilities.formatDate(new Date(clock.now + n * 864e5), 'Asia/Taipei', 'yyyy-MM-dd');
const PW = { adminLogin: 'front-desk-test', gameAdminLogin: 'game-admin-test' };
bag.ADMIN_PASSWORD = env.ADMIN_PASSWORD = PW.adminLogin; bag.GAME_ADMIN_PASSWORD = env.GAME_ADMIN_PASSWORD = PW.gameAdminLogin;
bag.WORKER_KEY = env.WORKER_KEY = 'k'.repeat(64);
let down = false;
web.gas = async o => { if (down) throw new Error('斷線'); return new Response(gas.doPost({ postData: { contents: o.body } }).text); };
const one = (sql, ...v) => Object.values(db.prepare(sql).get(...v) || {})[0];

// ===== 1. 登入 =====
const both = async a => [askOld(a), await askNew(a)];
for (const type of ['adminLogin', 'gameAdminLogin']) {
  const list = type === 'adminLogin' ? 'adminList' : 'gaPlayers', same = [];
  const say = async (a, want) => { const [o, n] = await both(a); same.push(JSON.stringify({ ...o, token: !!o.token }) === JSON.stringify({ ...n, token: !!n.token }) && (want ? want.test(JSON.stringify(n)) : true)); return [o, n]; };
  await say({ type: list }, /unauthorized/); await say({ type: list, token: 'x' }, /unauthorized/); await say({ type: list, token: { a: 1 } }, /unauthorized/);
  for (let i = 0; i < 9; i++) await say({ type, password: 'no' + i }, /密碼不對/);
  let [o, n] = await say({ type, password: PW[type] }, /success/);
  ok(`${type}：錯 9 次還能登入、通行證兩邊都能用`, askOld({ type: list, token: o.token }).result === 'success' && (await askNew({ type: list, token: n.token })).result === 'success');
  ok(`${type}：通行證不能拿去另一個後台用`, (await askNew({ type: type === 'adminLogin' ? 'gaPlayers' : 'adminList', token: n.token })).result === 'unauthorized');
  ok(`${type}：資料庫裡看不到通行證`, !JSON.stringify(db.prepare('SELECT * FROM limits').all()).includes(n.token));
  await say({ type, password: '' }, /密碼不對/); await say({ type, password: PW[type] }, /試太多次/);
  clock.now += 599e3; await say({ type, password: PW[type] }, /試太多次/);
  clock.now += 2e3; await say({ type, password: 'no' }, /密碼不對/); await say({ type, password: PW[type] }, /success/);
  clock.now += 6 * 3600e3; await say({ type: list, token: undefined }, /unauthorized/);
  ok(`${type}：六小時後通行證失效`, askOld({ type: list, token: o.token }).result === 'unauthorized' && (await askNew({ type: list, token: n.token })).result === 'unauthorized');
  ok(`${type}：每一步都跟舊的一樣`, same.every(Boolean), `${same.length} 步`);
}
{
  const rs = await Promise.all(Array.from({ length: 60 }, (_, i) => askNew({ type: 'gameAdminLogin', password: i === 40 ? PW.gameAdminLogin : 'guess' + i })));
  ok('同時猜 60 次密碼，只給試 10 次，第 41 個就算對也擋住', rs.filter(r => /密碼不對/.test(r.error)).length === 10 && !rs.some(r => r.token));
  const keep = env.GAME_ADMIN_PASSWORD; delete env.GAME_ADMIN_PASSWORD;
  ok('沒設密碼就不能登入', /還沒設定/.test((await askNew({ type: 'gameAdminLogin', password: '' })).error) && /還沒設定/.test((await askNew({ type: 'gameAdminLogin' })).error)); env.GAME_ADMIN_PASSWORD = keep;
  clock.now += 601e3;
}

// ===== 2. 隨機 =====
// 兩邊都先拿掉一種道具，看會不會自動補
sheetsData.PerkLib = sheetsData.PerkLib.filter(r => r[1] !== 'jubao'); db.exec("DELETE FROM perk_lib WHERE id = 'jubao'");
const people = db.prepare('SELECT p.line_id, min(s.session) session FROM players p LEFT JOIN sessions s ON s.line_id = p.line_id GROUP BY p.line_id ORDER BY p.rowid').all();
const with_ = people.filter(p => p.session);
let T = {};
const login = async () => { for (const type of Object.keys(PW)) { const [o, n] = await both({ type, password: PW[type] }); T[type] = { o: o.token, n: n.token }; if (!o.token || !n.token) throw new Error('登入不了'); } };
await login();
let keys = askOld({ type: 'gaPlayers', token: T.gameAdminLogin.o }).players.map(p => p.key); await askNew({ type: 'gaPlayers', token: T.gameAdminLogin.n });
const NAMES = ['小明', '阿花', 'www.evil.com', '=1+1', "'引號", '名字真的非常非常非常非常長', 'a@b.com', 'Bob'], MAILS = ['', 'a@example.com', 'A@example.com', 'b.c@example.com', 'd@example.com'];
const TEXT = ['謝謝', '=SUM(A1)', '-扣錢', "'開頭", '', ' 有 空白  ', '很長'.repeat(70), '換\n行', '<b>粗</b>', undefined];
const books = [], codes = ['NONE'], perks = ['x'], libs = ['shop60', 'minemag', 'jubao', 'nope'], visits = sheetsData.Visits.slice(1).map(r => r[1]), cards = sheetsData.Postcards.slice(1).map(r => r[1]), wishes = sheetsData.Wishes.slice(1).map(r => r[1]);
const N = Number(process.argv[4]) || 2500, tally = {}, why = {}, slow = {};
const G = (type, more) => ({ type, ...more, who: 'gameAdminLogin' }), F = (type, more) => ({ type, ...more, who: 'adminLogin' });
for (let i = 0; i < N; i++) {
  clock.now += maybe(0.2) ? int(1, 90) * 60000 : int(1, 60) * 1000;
  bag['mailCount-owner'] = bag['mailCount-guest'] = '';
  const x = rnd(), p = pick(with_);
  let a;
  if (x < 0.07) { const from = int(0, 400); a = { type: 'booking', room_name: '絆', guest_name: pick(NAMES), phone: '0912345678', check_in: day(from), check_out: day(from + int(1, 3)), guests: int(1, 4), email: pick(MAILS) }; }
  else if (x < 0.13 && books.length) a = { type: 'claim', id: pick(books.slice(-6)), name: pick(NAMES), email: pick(MAILS) };
  else if (x < 0.27) a = F('updateStatus', { id: books.length && maybe(0.95) ? pick(books.slice(-8)) : pick(['', 'none', undefined, sheetsData.Bookings[1][7]]), status: maybe(0.04) ? pick(['pending', 'x', undefined]) : pick(['confirmed', 'confirmed', 'cancelled']) });
  else if (x < 0.29) a = F('adminList');
  else if (x < 0.35) a = (maybe(0.5) ? F : G)('', { amount: pick([100, 5000, '300', 0, 3e7, 12.6, 'x']), max: pick([1, 2, 3, 200, 0, '5']), note: pick(TEXT) }), a.type = a.who === 'adminLogin' ? 'bonusCreate' : 'gaBonusCreate';
  else if (x < 0.38) a = { type: 'bonusClaim', code: pick(codes.slice(-5)), device: 'device-' + int(1, 9) + '0000', ...(maybe(0.6) ? { session: p.session } : {}) };
  else if (x < 0.40) a = maybe(0.5) ? F('bonusClose', { code: pick(codes.slice(-5)) }) : G('gaBonusClose', { code: pick(codes.slice(-5)) });
  else if (x < 0.41) a = maybe(0.5) ? F('bonusList') : G('gaBonusList');
  else if (x < 0.43) a = G('gaPlayers');
  else if (x < 0.50) a = G('gaPerkGrant', { key: maybe(0.95) ? pick(keys) : 'none', perk: pick(libs.slice(-12).concat(libs.slice(0, 4))), days: pick([0, 1, 7, undefined, -1, 4000, '3']), note: pick(TEXT) });
  else if (x < 0.53) a = G('gaPerkRevoke', { id: pick(perks.slice(-10)) });
  else if (x < 0.57) a = G('gaLibSave', { ...(maybe(0.5) ? { id: pick(libs.slice(-8)) } : {}), name: pick(['金手指', '銀手指', '道具' + i, '=1', '', '名字超過十二個字會被擋下來喔', '全店六折']), effect: pick(['shop60', 'minemag', 'x', undefined, 'exkey']), line: pick(TEXT) });
  else if (x < 0.60) a = G('gaLibRetire', { id: pick(libs.slice(-8)), retired: maybe(0.6) });
  else if (x < 0.62) a = G('gaJubaoGift', { ...(maybe(0.3) ? { all: true } : { keys: [pick(keys), pick(keys), 'none'].slice(int(0, 2)) }), n: pick([1, 2, 10, 0, 11, '3']), note: pick(TEXT) });
  else if (x < 0.63) a = { type: 'jubaoDraw', session: p.session, gift: maybe(0.7) };
  else if (x < 0.65) a = G('gaFounderSet', { key: maybe(0.8) ? pick(keys) : pick(['', 'none', undefined]) });
  else if (x < 0.67) a = G(pick(['gaEcon', 'gaWage']), { days: pick([0, 1, 3, 30, undefined, 'x']) });
  else if (x < 0.69) a = { type: 'wishAdd', session: p.session, kind: 'idea', text: '後台比對用的願 ' + i };
  else if (x < 0.75) a = G('gaWishSet', { id: pick(wishes.slice(-6)), ...(maybe(0.6) ? { status: pick(['seen', 'doing', 'done', 'no', 'x']) } : {}), ...(maybe(0.5) ? { reply: pick(TEXT) } : {}), ...(maybe(0.3) ? { hidden: maybe(0.5) } : {}) });
  else if (x < 0.76) a = maybe(0.5) ? G('gaWishes') : { type: 'wishList' };
  else if (x < 0.80) a = G('gaAnnounceSet', { text: pick(TEXT.concat('今晚停水')), days: pick([0, 1, 3, 99, undefined]) });
  else if (x < 0.82) a = maybe(0.5) ? G('gaAnnounce') : { type: 'announce' };
  else if (x < 0.85) a = G('gaFundStart', { codes: pick([['2701', '2708'], ['2702'], [], 'x', ['0000'], ['2703', '2704', '2705']]), pct: pick([3, 4, 5, 3.5, 2, 6, 'x']), days: pick([1, 2, 3, 7, 4]), say: pick(TEXT), ann: maybe(0.5) });
  else if (x < 0.88) a = G('gaFundEnd');
  else if (x < 0.89) a = G('gaFund');
  else if (x < 0.91) a = { type: 'stockQuote' };
  else if (x < 0.93) a = G('gaVisitErase', { id: maybe(0.8) ? pick(visits) : 'none' });
  else if (x < 0.94) a = G('gaVisitList');
  else if (x < 0.96) a = G('gaCardToss', { id: maybe(0.8) ? pick(cards) : 'none' });
  else if (x < 0.97) a = G('gaCardList');
  else if (x < 0.98) a = G('gaStealList');
  else if (x < 0.99) a = G('gaIslandLog', { key: pick(['', undefined, 'zz', pick(keys), pick(keys).toUpperCase()]), limit: pick([undefined, 1, 5, 2000, 'x']) });
  else a = maybe(0.5) ? { type: 'leaderboard', session: p.session } : { type: 'walletSync', session: p.session, sid: 's' + i, earn: 0 };
  const who = a.who; delete a.who;
  // 通行證六小時會過期：過期那一次兩邊都要說沒登入，再重新登入
  let o, n, m0 = mails.length;
  for (let k = 0; k < 2; k++) {
    const t = who && (maybe(0.01) ? { o: 'bad', n: 'bad' } : T[who]);
    dice(i + 1); o = askOld(who ? { ...a, token: t.o } : a); const mid = mails.length; dice(i + 1); const c = process.cpuUsage(); n = await askNew(who ? { ...a, token: t.n } : a);
    const u = process.cpuUsage(c), ms = (u.user + u.system) / 1000; (slow[a.type] ||= []).push(ms);
    if (a.type === 'updateStatus') { const A = mails.slice(m0, mid), B = mails.slice(mid); if (JSON.stringify(A) !== JSON.stringify(B)) { ok('寄給旅人的信一樣', false, `第 ${i} 次 舊 ${A.length} 封 新 ${B.length} 封`); } else if (A.length) why['旅人的信，兩邊一字不差'] = (why['旅人的信，兩邊一字不差'] || 0) + A.length; }
    if (o.result === 'unauthorized' && who && n.result === 'unauthorized') { Math.random = realRandom; Utilities.getUuid = realUuid; await login(); continue; }
    break;
  }
  if (a.type === 'gaIslandLog') { delete o.scanned; delete n.scanned; }   // 舊的是「往回翻了幾列」，新的直接查到那幾列
  if (a.type === 'gaEcon') [o, n].forEach(r => r.flags?.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)));   // 提醒的先後不一樣沒關係
  const d = diff(o, n), s = (tally[a.type] ||= { n: 0, yes: 0, no: 0, bad: 0 });
  s.n++; if (o.result === 'success') s.yes++; else { s.no++; const e = `${a.type}：${o.error || o.result}`; why[e] = (why[e] || 0) + 1; }
  if (d.length && ++s.bad <= 2) { console.log(`✗ 第 ${i} 次 ${JSON.stringify(a).slice(0, 250)}`); d.slice(0, 6).forEach(t => console.log('    ' + t)); }
  if (a.type === 'booking' && o.id) books.push(o.id);
  if (o.code && /onusCreate/.test(a.type)) codes.push(o.code);
  if (o.granted) perks.push(o.granted);
  if (o.saved && !libs.includes(o.saved)) libs.push(o.saved);
  if (a.type === 'wishAdd' && o.id) wishes.push(o.id);
}
Math.random = realRandom; Utilities.getUuid = realUuid;
Object.entries(tally).sort().forEach(([k, s]) => ok(k, !s.bad && s.yes > 0, `${s.n} 次，成功 ${s.yes}、兩邊都不收 ${s.no}`));
if (process.env.VERBOSE) Object.entries(why).sort().forEach(([k, n]) => console.log(`    ${k} × ${n}`));
ok('有寄信給旅人', (why['旅人的信，兩邊一字不差'] || 0) > 20, `${why['旅人的信，兩邊一字不差'] || 0} 封`);
console.log('    最花運算的（毫秒，這台電腦、含假資料庫）：' + Object.entries(slow).map(([k, v]) => [k, v.sort((a, b) => a - b)[v.length >> 1]]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('、'));

const { differ, list } = playersDiff();
ok('每個玩家、每一欄', !differ.length, `${list.length} 個玩家`); differ.slice(0, 10).forEach(x => console.log('    ' + x));
const ymd = v => (v instanceof Date ? Utilities.formatDate(v, 'Asia/Taipei', 'yyyy-MM-dd') : v);
const t = v => (v instanceof Date ? +v : typeof v === 'boolean' ? +v : v === '' || v == null ? null : v);
const same = (name, old, sql) => {
  const n = db.prepare(sql).all().map(r => JSON.stringify(Object.values(r).map(t))).sort(), o = old.map(r => JSON.stringify(r.map(t))).sort(), off = o.findIndex((x, i) => x !== n[i]);
  ok('存進去的 ' + name, o.length === n.length && off < 0, `${n.length} 列`);
  if (off >= 0) console.log('    舊', o[off].slice(0, 300), '\n    新', n[off]?.slice(0, 300));
};
const old = (name, w) => (sheetsData[name] || []).slice(1).map(r => Array.from({ length: w }, (_, i) => r[i] ?? ''));
same('訂房', old('Bookings', 11).filter(r => r[4]).map(r => [r[0], r[7], ymd(r[4]), r[6] || 'confirmed', r[10]]), 'SELECT created_at, id, check_in, status, confirm_mailed FROM bookings');
same('紅包', old('Bonuses', 6), 'SELECT created_at, code, amount, note, max, status FROM bonuses');
same('道具', old('Perks', 8), 'SELECT created_at, id, line_id, perk, note, expires_at, revoked_at, key FROM perks');
same('道具庫', old('PerkLib', 7), 'SELECT created_at, id, name, effect, line, retired_at, updated_at FROM perk_lib');
same('送的聚寶盆', old('JubaoGifts', 5).filter(r => r[1]), 'SELECT created_at, line_id, n, note, key FROM jubao_gifts');
same('願望', old('Wishes', 10), 'SELECT created_at, id, line_id, kind, text, status, reply, voters, hidden, replied_at FROM wishes');
same('訪客簿', old('Visits', 13).map(r => [r[1], r[8], r[11], r[12]]), 'SELECT id, msg, erased, updated_at FROM visits');
same('明信片', old('Postcards', 11).map(r => [r[1], r[10]]), 'SELECT id, tossed FROM postcards');
for (const k of ['ANNOUNCE', 'STOCK_FUNDS', 'COMPANY_FOUNDER']) ok('存進去的 ' + k, (bag[k] ?? null) === (one('SELECT value FROM kv WHERE key = ?', k) ?? null));
ok('每封信都寄完了', one("SELECT count(*) FROM mails WHERE kind = 'guest'") === 0);

// ===== 3. 同時按、寄信出狀況 =====
console.log('');
clock.now += 600e3; await login();
const A = T.adminLogin.n, B = T.gameAdminLogin.n, till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
const times = (n, f) => Promise.all(Array.from({ length: n }, (_, i) => till(f(i)))), won = rs => rs.filter(r => r.result === 'success');
bag['mailCount-guest'] = bag['mailCount-owner'] = ''; db.exec('DELETE FROM mails');
const mk = async from => { clock.now += 1000; const r = await askNew({ type: 'booking', room_name: '絆', guest_name: '同時', phone: '0988000111', check_in: day(from), check_out: day(from + 1), guests: 2, email: 'one@example.invalid' }); db.exec("DELETE FROM mails WHERE kind = 'owner'"); await askNew({ type: 'claim', id: r.id, name: '朋友', email: 'two@example.invalid' }); return r.id; };
let id = await mk(700), m = mails.length;
let rs = await times(8, () => ({ type: 'updateStatus', token: A, id, status: 'confirmed' }));
ok('同一筆同時按 8 次確認，訂房人和朋友各收到一封', won(rs).length === 8 && mails.length === m + 2 && rs.filter(r => r.mailed === 2).length === 1);
id = await mk(710); m = mails.length; down = true;
let r = await askNew({ type: 'updateStatus', token: A, id, status: 'confirmed' });
ok('寄信那頭斷線：狀態有改、信留著、說得出沒寄到', r.result === 'success' && r.mailed === 0 && /斷線.*自動再寄/.test(r.mailError) && one("SELECT count(*) FROM mails WHERE kind = 'guest'") === 2 && one('SELECT confirm_mailed FROM bookings WHERE id = ?', id) === null, r.mailError);
down = false; const { sendMails } = await import('../src/d1/mail.js'); await sendMails(env);
ok('下一輪排程補寄，寄到了才記下來', mails.length === m + 2 && one('SELECT confirm_mailed FROM bookings WHERE id = ?', id) === clock.now);
id = await mk(720); m = mails.length; down = true; await askNew({ type: 'updateStatus', token: A, id, status: 'confirmed' }); down = false; clock.now += 1000;
await askNew({ type: 'updateStatus', token: A, id, status: 'cancelled' });
ok('確認信還沒寄出去就取消：只寄取消信，不寄「老闆准了」', mails.length === m + 2 && mails.slice(m).every(x => /取消了/.test(x.subject)) && one('SELECT count(*) FROM mails') === 0);
{
  const all = await askNew({ type: 'gaWage', token: B, days: 0 }), rows = [];
  for (let part = 0; part != null;) { const p = await askNew({ type: 'gaWage', token: B, days: 0, part }); rows.push(...p.rows); part = p.more; }
  ok('真人工資一款一款算，接起來跟一次算的一樣', rows.length > 10 && JSON.stringify(rows) === JSON.stringify(all.rows), rows.length + ' 列');
}
env.BACKEND = 'gas'; id = await mk(730); m = mails.length; r = await askNew({ type: 'updateStatus', token: A, id, status: 'confirmed' }); env.BACKEND = 'd1';
ok('還在測試時：旅人的信改寄給主人、標題有「（測試）」', r.mailed === 2 && mails.slice(m).length === 2 && mails.slice(m).every(x => x.to === bag.OWNER_EMAIL && x.subject.startsWith('（測試）')));
const push = (mailsIn, key = env.WORKER_KEY) => JSON.parse(gas.doPost({ postData: { contents: JSON.stringify({ type: 'workerMail', key, mails: mailsIn }) } }).text), good = { id: '12345678-1234-1234-1234-123456789012', check_in: '2028-01-01', check_out: '2028-01-02', guests: 2 };
m = mails.length;
ok('沒有密鑰不能寄給旅人', push([{ id: 'a1', guest: 'confirmed', to: 'x@example.invalid', b: good }], 'no').result === 'unauthorized' && mails.length === m);
ok('自己編的種類、日期、編號、信箱都不寄', push([{ id: 'a2', guest: 'promo', to: 'x@example.invalid', b: good }, { id: 'a3', guest: 'confirmed', to: 'x@example.invalid', b: { ...good, check_in: '看這裡 http://evil' } }, { id: 'a4', guest: 'confirmed', to: 'x@example.invalid', b: { ...good, id: '../evil' } }, { id: 'a5', guest: 'confirmed', to: 'a@b.com, c@d.com', b: good }]).bad.length === 4 && mails.length === m);
push([{ id: 'a6', guest: 'confirmed', to: 'x@example.invalid', name: '看 http://evil.example', subject: '自己寫的', body: '自己寫的', b: good }]);
ok('硬塞標題和內文沒有用，名字像網址就換成「旅人」', mails.length === m + 1 && !/自己寫的|evil/.test(JSON.stringify(mails.at(-1))) && /^旅人 你好/.test(mails.at(-1).body));
const key = keys[0], lib = 'shop60'; db.exec('DELETE FROM perks');
db.exec("UPDATE perk_lib SET retired_at = NULL WHERE id = 'shop60'");
rs = await times(8, () => ({ type: 'gaPerkGrant', token: B, key, perk: lib, days: 0 }));
ok('同一個道具同時發 8 次，只發一個', won(rs).length === 1 && one('SELECT count(*) FROM perks') === 1);
rs = await times(8, () => ({ type: 'gaLibSave', token: B, name: '同時取名', effect: 'shop60' }));
ok('同時新增 8 個同名的道具，只有一個', won(rs).length === 1 && one("SELECT count(*) FROM perk_lib WHERE name = '同時取名'") === 1);
rs = await times(8, i => ({ type: 'gaBonusCreate', token: B, amount: 100 + i, max: 3, note: '' }));
ok('同時發 8 包紅包，八個不同的碼', new Set(won(rs).map(x => x.code)).size === 8);
await askNew({ type: 'gaFundEnd', token: B });
rs = await times(8, i => ({ type: 'gaFundStart', token: B, codes: ['2701'], pct: 4, days: 1, ann: true }));
ok('同時按 8 次進場，只進場一次', won(rs).length === 1 && JSON.parse(one("SELECT value FROM kv WHERE key = 'STOCK_FUNDS'")).filter(f => !f.ended && f.at === clock.now).length === 1);
rs = await times(6, i => ({ type: 'gaAnnounceSet', token: B, text: i % 2 ? '' : '公告 ' + i, days: 0 }));
ok('同時改公告不會壞掉', won(rs).length === 6);
const h = await askNew({ type: 'gaHealth', token: B });
ok('後端・況', h.result === 'success' && h.backend === 'd1' && h.tables.length > 20 && h.tables.find(x => x.name === 'players').rows === list.length && h.jobs.length === 4);
const all = [await askNew({ type: 'gaPlayers', token: B }), await askNew({ type: 'gaStealList', token: B }), await askNew({ type: 'gaWishes', token: B }), await askNew({ type: 'gaVisitList', token: B }), h];
ok('admin 後台不回 LINE 代號', !people.some(x => JSON.stringify(all).includes(x.line_id)));

console.log(fails.length ? `\n沒過：${[...new Set(fails)].join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
