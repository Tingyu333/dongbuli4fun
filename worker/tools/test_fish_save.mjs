#!/usr/bin/env node
// 魚缸雲端存檔（fishLoad／fishSave，2026-12-18）的測試，只跑新後端：
//   cd worker && node tools/test_fish_save.mjs data/匯出檔.json data/import.sql
// 寵物只會變多（兩支手機同時存也不會少）、第幾缸看誰新、重新開始只回到第一缸、寵物留著（舊網頁送空的來也一樣）、打工紀錄算得出帶過的寵物和過了幾缸、亂送的值擋掉。
import { clock, db, askNew } from './harness.mjs';

const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const [A, B] = db.prepare('SELECT line_id, session FROM sessions').all();
const S = (tank, pets, upd, extra = {}) => ({ tank, pets, bring: pets.slice(0, 3), best: tank, run: { t: 100 * tank, lost: 1 }, upd, ...extra });
const load = p => askNew({ type: 'fishLoad', session: p.session });
const save = (p, s, reset) => askNew({ type: 'fishSave', session: p.session, save: s, reset });
const fish = (p, recs) => askNew({ type: 'fishLog', device: 'dev-' + p.line_id.slice(-6), session: p.session, recs });

// 匯出檔裡的玩家本來就玩過魚缸：先清掉（只清這支測試用的暫時資料庫），才是「沒存過」的樣子
db.prepare("DELETE FROM work_logs WHERE game = 'fish'").run();
db.prepare("DELETE FROM saves WHERE game = 'fish'").run();

let r = await load(A);
ok('沒存過：雲端是空的', r.result === 'success' && r.save === null && r.logs.clears === 0 && r.logs.pets.length === 0);
ok('沒登入擋掉', (await askNew({ type: 'fishLoad' })).result === 'unauthorized' && (await askNew({ type: 'fishSave', save: S(1, [], 1) })).result === 'unauthorized');

// 打工紀錄：過了三缸（第一缸帶鼴鼠以前沒寵物）、帶過鼴鼠和茱莉鴨，第四缸沒過
const at = () => new Date((clock.now += 60e3)).toISOString();
await fish(A, [
  { at: at(), total: 70000, tank: 1, clear: true, len: 300, pets: '', owned: 0 },
  { at: at(), total: 100000, tank: 2, clear: true, len: 300, pets: 'mole', owned: 1 },
  { at: at(), total: 130000, tank: 3, clear: true, len: 300, pets: 'mole,julie', owned: 2 },
  { at: at(), total: 2000, tank: 4, clear: false, len: 60, pets: 'mole,julie', owned: 3 },
]);
r = await load(A);
ok('打工紀錄：帶過的寵物、過了幾缸、最後過第幾缸', JSON.stringify(r.logs) === JSON.stringify({ pets: ['mole', 'julie'], clears: 3, last: 3, all: false }), JSON.stringify(r.logs));

// 存檔：寵物聯集、第幾缸看誰新
r = await save(A, S(2, ['mole', 'nugget'], 1000));
ok('第一次存', r.result === 'success' && r.save.tank === 2 && r.save.pets.join() === 'mole,nugget');
r = await save(A, S(1, ['julie'], 500));
ok('舊手機送來比較舊的：第幾缸不變，寵物加進來', r.save.tank === 2 && r.save.pets.join() === 'mole,nugget,julie', JSON.stringify(r.save));
r = await save(A, S(3, ['mole'], 2000));
ok('比較新的：第幾缸跟著換，寵物不會變少', r.save.tank === 3 && r.save.pets.join() === 'mole,nugget,julie' && r.save.best === 3);
ok('讀回來一樣', JSON.stringify((await load(A)).save) === JSON.stringify(r.save));

// 兩支手機同時存
const both = await Promise.all([save(A, S(3, ['xiaowu'], 3000)), save(A, S(3, ['yaya'], 3001)), save(A, S(3, ['appleduck'], 2999))]);
const fin = (await load(A)).save;
ok('三支手機同時存：一個都沒少', both.every(x => x.result === 'success') && ['mole', 'nugget', 'julie', 'xiaowu', 'yaya', 'appleduck'].every(p => fin.pets.includes(p)) && fin.pets.length === 6, fin.pets.join());

// 亂送
r = await save(A, { tank: 99, pets: ['mole', 'dragon', 'mole', '<b>'], bring: ['yaya', 'x', 'mole', 'julie', 'nugget'], best: -5, run: { t: 'x', lost: 1e9 }, upd: 1e20 });   // upd 很大：當成最新的，其他值才會用到
ok('亂送的值：整理乾淨、寵物照樣不少', r.result === 'success' && r.save.pets.length === 6 && !r.save.pets.includes('dragon') && r.save.bring.every(p => r.save.pets.includes(p)) && r.save.bring.length === 3 && r.save.run.lost === 1e5 && r.save.run.t === 0 && r.save.tank === 3 && r.save.best === 3, JSON.stringify(r.save));

// 重新開始：回到第一缸、時間重算，寵物留著（這裡送的是舊網頁的樣子：寵物是空的，時間還比雲端舊）
r = await save(A, S(0, [], 9000), true);
ok('重新開始：回到第一缸、時間重算', r.result === 'success' && r.save.tank === 0 && r.save.run.t === 0 && r.save.upd === 9000);
ok('重新開始：寵物一隻都沒少', r.save.pets.length === 6, r.save.pets.join());
r = await load(A);
ok('重新開始以後：打工紀錄照樣算得到', r.save.pets.length === 6 && r.logs.clears === 3 && r.logs.pets.length === 2, JSON.stringify(r.logs));
// 這次改之前就被清掉的人：雲端是空的、記著重新開始的時間，打工紀錄還是補得回來
db.prepare("UPDATE saves SET data = ?, meta = ? WHERE game = 'fish' AND line_id = ?").run(JSON.stringify(S(0, [], 9100)), JSON.stringify({ reset_at: clock.now }), A.line_id);
r = await load(A);
ok('以前被清掉的人：紀錄補得回來', r.save.pets.length === 0 && r.logs.clears === 3 && r.logs.pets.join() === 'mole,julie');
await fish(A, [{ at: at(), total: 70000, tank: 1, clear: true, len: 200, pets: '', owned: 0 }]);
r = await load(A);
ok('重新開始以後過的缸照算', r.logs.clears === 4 && r.logs.last === 1);
r = await save(A, S(1, ['mole'], 9500));
ok('被清掉以後再存：寵物又會累積', r.save.pets.join() === 'mole' && r.save.tank === 1);

// 別人的不會混在一起
ok('另一個人看不到', (await load(B)).save === null);
// 四缸全過：最後過的是第四缸
await fish(B, [{ at: at(), total: 300000, tank: 4, clear: true, all: true, len: 900, pets: 'mole,julie,yaya', owned: 4 }]);
r = await load(B);
ok('四缸全過：all 是真的', r.logs.all === true && r.logs.last === 4 && r.logs.pets.length === 3);

console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部過了');
process.exit(fails.length ? 1 : 0);
