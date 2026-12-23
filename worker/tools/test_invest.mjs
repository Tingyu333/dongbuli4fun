#!/usr/bin/env node
// 後台的投資賺賠、花錢・榜分出囝仔、公司轉回錢包先還本金（2026-12-23）的測試。要匯出檔（跟其他比對一樣）：
//   cd worker && node tools/test_invest.mjs data/匯出檔.json data/import.sql
import { db, env, bag, cache, askOld, askNew, diff } from './harness.mjs';

const fails = [], ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more && !cond ? '：' + more : ''}`); if (!cond) fails.push(name); };
const one = (sql, ...v) => Object.values(db.prepare(sql).get(...v) || {})[0];
bag.GAME_ADMIN_PASSWORD = env.GAME_ADMIN_PASSWORD = 'game-admin-test';
const login = { type: 'gameAdminLogin', password: 'game-admin-test' }, to = askOld(login).token, tn = (await askNew(login)).token;

// ===== 1. 後台：新舊算的一樣，加起來對得上 =====
const po = askOld({ type: 'gaPlayers', token: to }), pn = await askNew({ type: 'gaPlayers', token: tn });
let d = diff(po.players, pn.players);
ok('玩家：投資賺賠新舊一樣', pn.players.length > 0 && pn.players.every(p => p.inv) && !d.length, d.slice(0, 4).join(' / '));
const eo = askOld({ type: 'gaEcon', token: to }), en = await askNew({ type: 'gaEcon', token: tn });
d = diff(eo, en, new Set(['now']));
ok('經濟：新舊一樣', en.invest.length === 5 && !d.length, d.slice(0, 4).join(' / '));
ok('經濟的合計＝每個玩家加起來', en.invest.every(v => v.total === pn.players.reduce((t, p) => t + p.inv[v.key], 0)));
console.log('  ' + en.invest.map(v => `${v.key} ${v.total}`).join('、'));

// ===== 2. 花錢・榜：囝仔跟刮刮樂分開，總數不變 =====
const [me] = db.prepare('SELECT line_id, session FROM sessions').all();
const spend = async () => (await askNew({ type: 'leaderboard', session: me.session })).players.find(p => p.me).spend;
const parts = s => s.scratch + s.shop + s.donate + s.lamp + s.company + s.island + s.hongbao + s.ginna;
db.prepare("DELETE FROM saves WHERE game = 'ginna' AND line_id = ?").run(me.line_id);
db.prepare("DELETE FROM player_earned WHERE kind = 'ginna' AND line_id = ?").run(me.line_id);
const s0 = await spend();
db.prepare('UPDATE players SET spent = spent + 200000 WHERE line_id = ?').run(me.line_id);
const s1 = await spend();
ok('沒養過囝仔的：照舊', s0.ginna === 0 && s1.ginna === 0 && s1.scratch === s0.scratch + 200000);
db.prepare("INSERT INTO player_earned VALUES (?, 'ginna', 2, 130000, 90000)").run(me.line_id);
ok('還沒有雲端存檔：畢業的當作打平', (await spend()).ginna === 130000);
db.prepare("INSERT INTO saves (game, line_id, rev, data, meta, created_at, updated_at) VALUES ('ginna', ?, 1, ?, '{}', 1, 1)").run(me.line_id, JSON.stringify({ kid: { kid: { spent: 41000 } }, dex: {}, grads: [{ net: 50000 }, { net: -10000 }], done: [], upd: 1 }));
const s2 = await spend();   // 130000 − 40000 ＋ 41000
ok('有存檔：花掉的算得準，總數不變', s2.ginna === 131000 && s2.scratch === s1.scratch - 131000 && parts(s2) === s2.total && s2.total === s1.total, JSON.stringify(s2));
db.prepare("UPDATE player_earned SET total = 90000000 WHERE kind = 'ginna' AND line_id = ?").run(me.line_id);
const s3 = await spend();
ok('數字怪怪的也不會超過花掉的總數', s3.scratch === 0 && parts(s3) === s3.total);

// ===== 3. 公司：轉進錢包先拿回本金 =====
const money = () => one('SELECT money FROM players WHERE line_id = ?', me.line_id), got = () => one("SELECT total FROM player_earned WHERE kind = 'company' AND line_id = ?", me.line_id) || 0;
const send = async a => { const r = await askNew({ session: me.session, ...a }); if (r.result !== 'success') throw new Error(JSON.stringify(r).slice(0, 200)); return r; };
db.prepare("DELETE FROM saves WHERE game = 'company' AND line_id = ?").run(me.line_id); db.prepare("DELETE FROM player_earned WHERE kind = 'company' AND line_id = ?").run(me.line_id);
db.prepare('UPDATE players SET money = 500000 WHERE line_id = ?').run(me.line_id);
let r = await send({ type: 'companySave', rev: 0, save: { v: 1, stage: 0, acct: 0, jobsDone: 0, staff: [], board: [], jobs: [], done: [], ind: 'design', name: '測試', paid: 0 } });
r = await send({ type: 'companyInject', rev: r.rev, save: r.save, amount: 30000 });
r = await send({ type: 'companyCashOut', rev: r.rev, save: r.save, amount: 10000 });
ok('轉回一部分本金：不算賺', got() === 0 && money() === 480000 && r.ledger.owe === 20000);
r = await send({ type: 'companySave', rev: r.rev, save: { ...r.save, acct: r.save.acct + 800 } });
r = await send({ type: 'companyCashOut', rev: r.rev, save: r.save, amount: 20800 });
ok('超過本金的才算賺', got() === 800 && money() === 500800 && r.ledger.owe === 0);
const meta = () => JSON.parse(one("SELECT meta FROM saves WHERE game = 'company' AND line_id = ?", me.line_id));
ok('同一筆錢來回搬 3 次，賺過不會變多', await (async () => {
  for (let i = 0; i < 3; i++) { const m = meta(); m.injAmt = 0; db.prepare("UPDATE saves SET meta = ? WHERE game = 'company' AND line_id = ?").run(JSON.stringify(m), me.line_id); r = await send({ type: 'companyInject', rev: r.rev, save: r.save, amount: 30000 }); r = await send({ type: 'companyCashOut', rev: r.rev, save: r.save, amount: 30000 }); }
  return got() === 800 && money() === 500800;
})());
// 以前的公司（meta 沒有 back）：之前增資 50000、轉出 20000，還欠 30000 本金
const m = meta(); delete m.back; m.inj = 50000; m.out = 20000; m.injAmt = 0; m.E = m.Et = 0; m.bank = 1e6;
db.prepare("UPDATE saves SET meta = ? WHERE game = 'company' AND line_id = ?").run(JSON.stringify(m), me.line_id);
r = await send({ type: 'companyInject', rev: r.rev, save: { ...r.save, acct: 30000 }, amount: 5000 });
ok('以前的公司：先前轉出的當作還過本金，再增資照加', r.ledger.owe === 35000, String(r.ledger.owe));
r = await send({ type: 'companyCashOut', rev: r.rev, save: r.save, amount: 35000 });
ok('以前的公司：拿回本金不算賺', got() === 800 && r.ledger.owe === 0);

console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
