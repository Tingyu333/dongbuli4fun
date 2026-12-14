#!/usr/bin/env node
// 切換夜的測試（2026-12-14）：暫停 → 匯出 → 匯入 → 新後端用一陣子 → 暫停新後端 → 退回試算表。用真資料、兩邊都跑真的程式，不連網。
//   cd worker && node tools/test_switch.mjs data/匯出檔.json data/import.sql
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { clock, db, env, gas, bag, services, cache, sheetsData, askNew, askOld, diff, web } from './harness.mjs';
import worker from '../src/index.js';
import { rulesWith } from '../src/d1/host.js';

const fails = [], ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const at = p => fileURLToPath(new URL(p, import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-'));
const SRC = fs.readFileSync(at('../../apps-script/Code.gs'), 'utf8'), KEY = 'k'.repeat(64);
console.warn = console.error = () => {};
bag.WORKER_KEY = env.WORKER_KEY = KEY; bag.GAME_ADMIN_PASSWORD = 'test-only'; env.PAUSE = '0';
const copy = v => structuredClone(v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sessions = sheetsData.Sessions.slice(1).map(r => r[1]);
const pick = a => a[Math.floor(Math.random() * a.length)], int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const day = n => new Date(clock.now + n * 864e5 + 288e5).toISOString().slice(0, 10);

const RULES = rulesWith(), KEYS = sheetsData.Players.slice(1).map(r => RULES.playerKey(r[1])), revs = {}, hit = {}, why = {};
// 隨便玩一陣子：會寫到很多張表
async function play(ask, n, seed) {
  let done = 0;
  for (let i = 0; i < n; i++) {
    clock.now += int(1000, 90000);
    const session = pick(sessions), device = 'device-0000' + int(1, 9), when = new Date(clock.now).toISOString();
    const a = pick([
      { type: 'walletSync', session, sid: `${seed}-sync-${1000 + i}`, delta: { money: int(1, 900), spent: 0, earned: { xitou: { times: 1, total: 500, best: 500 } } } },
      { type: 'washLog', session, device, recs: [{ at: when, who: '=客人', style: 'a', total: int(1, 100), grade: 'A', wage: 300, tip: 20 }] },
      { type: 'gongdeLog', session, device, recs: [{ at: when, kind: pick(['donate', 'lamp']), amount: int(1, 999), total: 5000, tier: '善信', wish: '3:1', lamp: 'caishen', oil: 10 }] },
      { type: 'mineLog', session, device, recs: [{ at: when, total: int(1, 5000), lv: int(1, 10), win: true, gain: 100 }] },
      { type: 'booking', guest_name: '=SUM(1)', phone: '0912000111', email: 'a@example.invalid', guests: 2, check_in: day(int(1, 300)), check_out: '' },
      { type: 'review', name: '-1', rating: 5, message: "'引號開頭 " + i }, { type: 'jubaoDraw', session }, { type: 'policyBuy', session, plan: pick(['d3', 'd5', 'd7']), amount: 10000 }, { type: 'policyList', session },
      { type: 'stockTrade', session, code: pick(['2701', '2707']), side: pick(['buy', 'buy', 'sell']), n: int(1, 3), idx: RULES.stockSlotAt(clock.now), slot: RULES.stockSlotAt(clock.now) }, { type: 'coinTrade', session, key: 'c1', side: 'buy', amount: 500, slot: RULES.coinSlot(clock.now) }, { type: 'coinOpen', session, key: 'c1', dir: pick(['up', 'down']), lev: 2, margin: 1000, slot: RULES.coinSlot(clock.now) }, { type: 'islandAct', session, rev: revs[session]?.island ?? 0, acts: [{ t: pick(['rent', 'land']), k: 'house' }] }, { type: 'companyLoad', session }, { type: 'islandLoad', session }, { type: 'visitStamp', session, key: pick(KEYS), msg: '=章' + i }, { type: 'visitLike', session, key: pick(KEYS) }, { type: 'cardSend', session, key: pick(KEYS), design: 'julie', msg: '007' }, { type: 'stockMine', session }, { type: 'wishAdd', session, kind: 'other', text: '3/4 的願望 ' + i }, { type: 'islandLoad', session }, { type: 'profile', session, nick: '007', avatar: '' },
    ]);
    if (a.type === 'booking') a.check_out = new Date(Date.parse(a.check_in) + 864e5).toISOString().slice(0, 10);
    const r = await ask(a); if (r.result === 'success') { done++; hit[a.type] = (hit[a.type] || 0) + 1; } else why[`${a.type} ${r.error || r.result}`] = 1; if (/^island/.test(a.type) && r.rev != null) (revs[session] ||= {}).island = r.rev;
  }
  return done;
}
// 每個玩家看得到的東西，兩邊都問一次
async function views() {
  for (const session of sessions) { askOld({ type: 'islandLoad', session }); await askNew({ type: 'islandLoad', session }); }   // 第一次上島會開存檔：先都上一次
  cache.clear(); clock.now += 600e3;
  const bad = [], skip = new Set(['now', 'refreshed', 'built', 'builtAt']);
  const list = [[null, { action: 'bookings' }], [null, { action: 'getReviews' }], [{ type: 'wishList' }], [{ type: 'announce' }], [{ type: 'leaderboard', fresh: true }]];
  sessions.forEach(session => ['profile', 'policyList', 'stockMine', 'coinMine', 'sportMine', 'islandLoad', 'companyLoad', 'visitBook', 'cardList', 'jubaoStatus', 'walletSync', 'isleLoad'].forEach(type => list.push([{ type, session }])));
  for (const [input, query] of list) { const d = diff(askOld(input, query), await askNew(input, query), skip); if (d.length) bad.push(`${input?.type || query.action} ${d.slice(0, 2).join('；')}`); }
  return { n: list.length, bad };
}
const toSql = dump => { const a = path.join(tmp, 'e.json'), b = path.join(tmp, 'e.sql'); fs.writeFileSync(a, JSON.stringify(dump)); const report = execFileSync('node', [at('sheets2sql.mjs'), a, b], { encoding: 'utf8' }); return { sql: fs.readFileSync(b, 'utf8'), report }; };
const TABLES = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map(t => t.name);
const load = (d, sql) => d.exec(sql);

try {
  // ===== 一、原本的後端用一陣子，然後暫停 =====
  ok('暫停以前照常用', await play(async a => askOld(a), 300, 'old') > 150);
  const token = askOld({ type: 'gameAdminLogin', password: 'test-only' }).token;
  ok('沒有通行證不能暫停', askOld({ type: 'gaMove', on: true }).result === 'unauthorized' && !bag.D1_LIVE);
  ok('本來沒暫停', askOld({ type: 'gaMove', token }).moved === 0);
  const on = askOld({ type: 'gaMove', token, on: true });
  ok('按了暫停', on.result === 'success' && on.moved === clock.now);
  ok('剛暫停還不能匯出', /等一分鐘/.test(askOld({ type: 'gaExport', token }).error));
  const before = copy(sheetsData), types = [...new Set([...SRC.matchAll(/type === '(\w+)'/g)].map(m => m[1]))], OPEN = new Set(['ping', 'announce', 'wishList', 'leaderboard', 'workerMail', 'gameAdminLogin', 'gaHealth', 'gaExport', 'gaMove']);
  const slipped = types.filter(t => !OPEN.has(t)).filter(type => !askOld({ type, session: sessions[0], token, password: 'x' }).moving);
  ok(`暫停中 ${types.length - OPEN.size} 種請求全部擋住`, types.length > 80 && !slipped.length, slipped.join(' '));
  ok('不寫 type 的訂房（舊網頁）也擋住', askOld({ guest_name: 'x' }).moving === true);
  await play(async a => askOld(a), 300, 'moved');
  askOld(null, { action: 'bookings' }); askOld(null, { action: 'getReviews' }); askOld({ type: 'leaderboard', fresh: true }); askOld({ type: 'wishList' });
  services.ScriptApp.getProjectTriggers = () => []; services.ScriptApp.newTrigger = () => ({ timeBased() { return this; }, at() { return this; }, everyMinutes() { return this; }, create() {} });
  ['cronNews', 'cronSport', 'cronMonthly', 'cronBoard'].forEach(f => gas[f]());
  ok('暫停中試算表一格都沒變', Object.keys(sheetsData).filter(n => n !== 'Board' && !same(sheetsData[n], before[n])).join(' ') === '');
  ok('暫停中登入也擋住、而且不會回「登入過期」', askOld({ type: 'walletSync', session: 'bad' }).moving === true && askOld({ type: 'walletSync', session: 'bad' }).result === 'error');
  ok('公告換成搬家中', /搬家/.test(askOld({ type: 'announce' }).text));
  cache.clear(); ok('快取被清掉也還是暫停', askOld({ type: 'booking' }).moving === true);

  // ===== 二、匯出 → 匯入 =====
  services.DriveApp.searchFiles = () => ({ hasNext: () => false });
  const tk2 = askOld({ type: 'gameAdminLogin', password: 'test-only' }).token; clock.now += 61e3;
  const dump = askOld({ type: 'gaExport', token: tk2 });
  ok('一分鐘後可以匯出', dump.result === 'success' && dump.sheets.Players.length === sheetsData.Players.length);
  const { sql, report } = toSql(dump);
  ok('匯入工具沒有不認得、轉不過去的', !/不認得、沒有匯的|轉不過去的/.test(report));
  load(db, sql);
  delete bag.D1_LIVE; cache.clear();   // 只為了比對：讓舊後端也回答
  let v = await views();
  ok(`匯入以後兩邊回的一樣（${v.n} 種問法）`, !v.bad.length, v.bad.slice(0, 3).join(' ／ '));
  bag.D1_LIVE = String(clock.now); cache.clear();

  // ===== 三、新後端用一陣子 =====
  ok('新後端照常用', await play(askNew, 400, 'new') > 200);
  ok('測試模式的網址動不到正式資料', /測試結束/.test((await (await worker.fetch(new Request('https://w.invalid/d1', { method: 'POST', body: '{"type":"review","name":"x","message":"y","rating":5}' }), env)).json()).error));

  // ===== 排好的維護時間：時間到自己關、自己開；搶先入口照常 =====
  {
    const hit = async (path, b, get) => (await worker.fetch(new Request('https://w.invalid' + path, get ? {} : { method: 'POST', body: JSON.stringify(b) }), env)).json(), S0 = sessions[0];
    const iso = t => new Date(t).toISOString(), from = clock.now + 36e5, to = from + 6 * 36e5; env.MAINT_FROM = iso(from); env.MAINT_TO = iso(to);
    const sync = { type: 'walletSync', session: S0, sid: 'maint-sync-0001', delta: { money: 100, spent: 0, earned: {} } }, money = () => db.prepare('SELECT sum(money) n FROM players').get().n;
    ok('維護時間還沒到：照常', (await hit('/', { type: 'stockMine', session: S0 })).result === 'success');
    clock.now = from; const m0 = money(), shut = await hit('/', sync), t = new Date(to + 288e5).toISOString().slice(11, 16);
    ok('時間一到自己關，說得出幾點開', shut.moving === true && shut.result === 'error' && shut.error.includes(t) && shut.note.includes(t) && money() === m0, shut.note);
    ok('維護中所有會寫的都擋住', (await Promise.all(types.filter(x => !OPEN.has(x) || x === 'workerMail').map(async type => (await hit('/', { type, session: S0, token: 'x' })).moving ? '' : type))).filter(Boolean).join(' ') === '');
    ok('維護中月曆、許願牆、排行榜看得到，公告換成搬家', Array.isArray(await hit('/?action=bookings', null, true)) && (await hit('/', { type: 'wishList' })).result === 'success' && (await hit('/', { type: 'leaderboard' })).result === 'success' && (await hit('/', { type: 'announce' })).text.includes(t));
    const st = await hit('/?action=maint', null, true); ok('蓋板問得到幾點開', st.from === from && st.to === to && st.now === clock.now && st.forced === false);
    const early = await hit('/early', sync); ok('搶先入口：真的寫進去，公告是平常的', early.result === 'success' && money() === m0 + 100 && !(await hit('/early', { type: 'announce' })).text.includes('搬家'));
    env.BACKEND = 'gas'; const { web } = await import('./harness.mjs'); let toOld = 0; web.gas = async () => { toOld++; return new Response('{"result":"success"}'); };
    ok('還沒切換時：搶先入口也擋住，主人的暫停、匯出照常轉過去', (await hit('/early', sync)).moving === true && toOld === 0 && (await hit('/', { type: 'gaExport' })).result === 'success' && (await hit('/', { type: 'gaMove' })).result === 'success' && toOld === 2);
    env.BACKEND = 'd1'; web.gas = null;
    clock.now = to - 1; ok('差一點還沒開', (await hit('/', sync)).moving === true); clock.now = to;
    const again = await hit('/', sync); ok('時間到自己開；手機補送的那包不會加兩次', again.dup === true && money() === m0 + 100);
    env.MAINT_FROM = env.MAINT_TO = ''; ok('沒排維護時間：照常', (await hit('/', { type: 'stockMine', session: S0 })).result === 'success');
  }

  // ===== 四、退回 =====
  let pages = 0;
  const viaWorker = async body => (await worker.fetch(new Request('https://w.invalid/d1', { method: 'POST', body }), env)).text();
  // Apps Script 的抓資料是同步的：先把每一頁都拿好
  const pre = async full => {
    const got = new Map(), ask = async b => { const k = JSON.stringify(b), t = await viaWorker(k); got.set(k, t); pages++; return JSON.parse(t); };
    const first = await ask({ type: 'workerExport', key: KEY, after: full ? 0 : undefined, full }); for (const t of first.tables || []) { let after = 0; do { after = (await ask({ type: 'workerExport', key: KEY, table: t, after, full })).next; } while (after); }
    const real = services.UrlFetchApp.fetch; services.UrlFetchApp.fetch = (url, o) => (/workers\.dev/.test(url) ? { getResponseCode: () => 200, getContentText: () => { const t = got.get(o.payload); if (t == null) throw new Error('沒準備到：' + o.payload.replace(KEY, '…')); return t; } } : real(url, o));
    return first;
  };
  const attempt = () => { try { gas.rollbackFromD1(); return ''; } catch (e) { return e.message; } }, untouched = copy(sheetsData);
  delete bag.D1_LIVE; cache.clear(); ok('舊後端沒暫停：不給退回', /這邊沒有暫停/.test(attempt())); bag.D1_LIVE = String(clock.now); cache.clear();
  await pre(true); ok('新後端沒暫停：不給退回', /新後端還沒暫停/.test(attempt()));
  ok('沒暫停時要不到通行證那張表', !JSON.parse(await viaWorker(JSON.stringify({ type: 'workerExport', key: KEY, full: true }))).tables.includes('sessions'));
  env.BACKEND = 'gas'; await pre(true); ok('Worker 還在用舊的、資料庫是測試的：不給退回', /不是正式的新後端/.test(attempt())); env.BACKEND = 'd1';
  ok('被擋的時候試算表沒動', same(untouched, sheetsData));
  env.PAUSE = '1';
  ok('新後端暫停：會寫的都擋住、看的照常', (await askNew({ type: 'walletSync', session: sessions[0] })).moving && (await askNew({ type: 'booking' })).moving && (await askNew({ type: 'wishList' })).result === 'success' && Array.isArray(await askNew(null, { action: 'bookings' })));
  const dumpAll = () => Object.fromEntries(TABLES.map(t => [t, db.prepare(`SELECT * FROM ${t}`).all().map(r => ({ ...r }))])), d1 = dumpAll();
  const quiet = await play(askNew, 100, 'paused'); await worker.scheduled({ scheduledTime: clock.now }, env);
  ok('暫停中新後端一列都沒變', quiet <= 0 && same(d1, dumpAll()));
  await pre(true);
  services.ScriptApp.getOAuthToken = () => 't'; Object.assign(services.DriveApp, { getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => folder });
  let backups = 0; const folder = { getId: () => 'f', createFile: () => { backups++; }, getFiles: () => ({ hasNext: () => false }), isTrashed: () => false };
  services.DriveApp.getFolderById = () => folder;
  { const f = services.UrlFetchApp.fetch; services.UrlFetchApp.fetch = (u, o) => (/export\?format=xlsx/.test(u) ? { getResponseCode: () => 200, getBlob: () => ({ setName() { return this; }, getBytes: () => [] }) } : f(u, o)); }
  const err = attempt();
  ok(`寫回試算表（拿了 ${pages} 頁）`, !err, err); ok('寫之前先備份了一份', backups === 1);
  env.PAUSE = '0'; delete bag.D1_LIVE; cache.clear();
  // 再從試算表匯一次，跟新後端的資料庫一列一列比
  const tk3 = askOld({ type: 'gameAdminLogin', password: 'test-only' }).token, back = new DatabaseSync(':memory:');
  fs.readdirSync(at('../migrations')).filter(f => f.endsWith('.sql')).sort().forEach(f => back.exec(fs.readFileSync(at('../migrations/' + f), 'utf8')));
  load(back, toSql(askOld({ type: 'gaExport', token: tk3 })).sql);
  // 不比的：每一列的流水號、寫過幾次、新後端自己的表；排行榜最佳成績的時間
  const DROP = { _: ['id_', 'rev_'], players: ['rev', 'updated_at'], saves: ['ver'], board_best: ['updated_at'], work_logs: ['id'], reviews: ['id'], jubao: ['id'], jubao_gifts: ['id'], stock_trades: ['id'], news_lines: ['id'], coin_trades: ['id'], island_log: ['id'], wallet_syncs: ['at'], kv: ['updated_at'] };
  const rowsOf = (d, t) => d.prepare(`SELECT * FROM ${t}`).all().map(r => { const o = { ...r }; (DROP[t] || []).forEach(c => delete o[c]); return JSON.stringify(o); }).sort();
  const off = TABLES.filter(t => !['mails', 'limits', 'board_cache', 'board_best', 'kv', 'wallet_syncs'].includes(t)).filter(t => { const a = rowsOf(db, t), b = rowsOf(back, t); if (same(a, b)) return false; if (process.env.VERBOSE) { const i = a.findIndex((x, k) => x !== b[k]), x = JSON.parse(a[i] || '{}'), y = JSON.parse(b[i] || '{}'); console.log(`${t}：新 ${a.length} 列、寫回 ${b.length} 列，不一樣的欄位：${Object.keys(x).filter(k => !same(x[k], y[k])).join(' ')}`); } /* 只印欄位名：裡面是真的玩家資料 */ return true; });
  ok('寫回去再匯一次，每張表每一列都一樣', !off.length, off.join(' '));
  v = await views();
  ok(`退回以後兩邊回的一樣（${v.n} 種問法）`, !v.bad.length, v.bad.slice(0, 3).join(' ／ '));
  const again = {}, n2 = await play(async a => { const r = askOld(a); if (r.result !== 'success') { const k = `${a.type} ${r.error || r.result}`; again[k] = (again[k] || 0) + 1; } return r; }, 200, 'again');
  ok('退回以後舊後端照常用', n2 > 60 && !Object.keys(again).some(k => /Error|搬家/.test(k)), `200 次成功 ${n2} 次${process.env.VERBOSE ? '，其他：' + JSON.stringify(again) : ''}`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (process.env.VERBOSE) console.log('成功過的：', JSON.stringify(hit), '\n沒成功的：', Object.keys(why).join('、'));
console.log(fails.length ? `\n${fails.length} 項沒過` : '\n全部通過');
process.exitCode = fails.length ? 1 : 0;
