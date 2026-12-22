#!/usr/bin/env node
// 囝仔・養雲端存檔（ginnaLoad／ginnaSave，2026-12-22）的測試，只跑新後端：
//   cd worker && node tools/test_ginna_save.mjs data/匯出檔.json data/import.sql
// 畢業的不會再出現（孝親費不領兩次）、同一個囝仔看誰走得遠、圖鑑和畢業生只會變多、三支手機同時存不會少、亂送的值擋掉。
import { db, askNew } from './harness.mjs';

const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more && !cond ? '：' + more : ''}`); if (!cond) fails.push(name); };
const [A, B] = db.prepare('SELECT line_id, session FROM sessions').all();
db.prepare("DELETE FROM saves WHERE game = 'ginna'").run();   // 只清這支測試用的暫時資料庫
const K = (gid, n, extra = {}) => ({ v: 1, v2: true, gid, n, at: 1, live: true, phase: 'act', queue: [], msg: null, res: null, kid: { sex: 'f', age: 10, half: 1, stats: { study: 20.5, body: 1, craft: 2, loyal: 3, net: 4, charm: 5, rebel: 30 }, persona: 'handy', talent: 'brain', friend: 'nerd', luck: 0.4, flags: ['bike'], seen: ['flu'], spent: 60000, earned: 500, name: '小婷', nick: '布丁' }, ...extra });
const G = (gid, at) => ({ gid, id: 'doctor', sex: 'm', name: '阿凱', nick: '猴子', end: '醫生', tier: 3, net: 1000, at });
const S = (kid, upd, dex = {}, grads = [], done = []) => ({ kid, dex, grads, done, upd });
const load = async p => (await askNew({ type: 'ginnaLoad', session: p.session })).save;
const save = async (p, s) => (await askNew({ type: 'ginnaSave', session: p.session, save: s }));

ok('沒存過是空的', await load(A) === null);
ok('沒登入擋掉', (await askNew({ type: 'ginnaLoad' })).result === 'unauthorized' && (await askNew({ type: 'ginnaSave', save: S(null, 1) })).result === 'unauthorized');
let r = await save(A, S(K('k1', 5), 1000));
ok('存進去、讀回來一樣', r.result === 'success' && JSON.stringify((await load(A)).kid) === JSON.stringify(r.save.kid) && r.save.kid.kid.stats.study === 20.5 && r.save.kid.kid.flags[0] === 'bike');
r = await save(A, S(K('k1', 3), 5000));
ok('同一個囝仔：走得比較少的不會蓋掉多的', r.save.kid.n === 5);
r = await save(A, S(K('k1', 9), 900));
ok('同一個囝仔：走得比較遠的留下來（手機時間不準也一樣）', r.save.kid.n === 9);
r = await save(A, S(null, 6000));
ok('新手機還沒收養：不會把雲端的囝仔清掉', r.save.kid && r.save.kid.gid === 'k1');
r = await save(A, S(null, 7000, { doctor: 1 }, [G('k1', 7000)], ['k1']));
ok('畢業：正在養的收掉、圖鑑和畢業生加上去', r.save.kid === null && r.save.dex.doctor === 1 && r.save.grads.length === 1);
r = await save(A, S(K('k1', 40), 9999));
ok('另一支手機還留著畢業的囝仔：不會再出現', r.save.kid === null && r.save.done.includes('k1'));
r = await save(A, S(K('k2', 1), 10000)); r = await save(A, S(K('k3', 1), 10001));
ok('兩支手機各收養一個：留比較新的', r.save.kid.gid === 'k3');
const all = await Promise.all([save(A, S(null, 1, { a1: 1 }, [G('g1', 11)])), save(A, S(null, 1, { a2: 2 }, [G('g2', 12)])), save(A, S(null, 1, { a3: 3 }, [G('g3', 13)]))]);
const f = await load(A);
ok('三支手機同時存：圖鑑、畢業生一個都沒少', all.every(x => x.result === 'success') && f.dex.a1 && f.dex.a2 && f.dex.a3 && f.dex.doctor && f.grads.length === 4 && f.kid.gid === 'k3');
r = await save(A, { kid: K('<b>', 1), dex: { '<x>': 5, a1: 'x', doctor: 1e12 }, grads: [{ name: 'x'.repeat(99), at: 5 }, 7, null], done: ['ok1', {}, '<i>'], upd: 'z' });
ok('亂送的值整理乾淨', r.result === 'success' && r.save.kid.gid === 'k3' && !r.save.dex['<x>'] && r.save.dex.a1 === 1 && r.save.dex.doctor === 1e5 && r.save.grads.every(g => g.name.length <= 6) && !r.save.done.includes('<i>'), JSON.stringify(r.save).slice(0, 300));
for (const bad of [null, 5, 'x', [], { kid: { gid: 'q', v2: true, phase: 'done', kid: {} } }, { kid: K('k9', 1, { phase: 'event', queue: [] }) }]) r = await save(A, bad);
ok('空的、壞的存檔不會弄壞雲端', r.result === 'success' && r.save.kid.gid === 'k3' && r.save.grads.length === 5);
const many = S(null, 1, {}, Array.from({ length: 50 }, (_, i) => G('m' + i, 100 + i)), Array.from({ length: 90 }, (_, i) => 'd' + i));
r = await save(A, many);
ok('數量有上限', r.save.grads.length === 30 && r.save.done.length === 60);
ok('別人的看不到', await load(B) === null);
console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
