#!/usr/bin/env node
// 小人「照鏡子」的規則測試（2026-12-24）：在專案根目錄跑 node tools/xiaodao/mirror_test.mjs
// 後面可以給別的小人檔（還沒合進來的新圖）：node tools/xiaodao/mirror_test.mjs /tmp/xiaodao-avatar.js
// 規則檔跟 assets/xiaodao-avatar.js 對得上、每個動作正常和亂送、存檔整理、賣掉身上最後一件、沒開放的時候。改了衣服、髮型、膚色都要跑。
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import fs from 'node:fs';
const X = createRequire(import.meta.url)('../../assets/xiaodao-rules.js'), box = { XiaodaoRules: X }; box.window = box;
vm.runInNewContext(fs.readFileSync(process.argv[2] || fileURLToPath(new URL('../../assets/xiaodao-avatar.js', import.meta.url)), 'utf8'), box);
const A = box.XiaodaoAvatar, J = v => JSON.stringify(v), copy = v => JSON.parse(J(v)); let bad = 0, n = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) { bad++; console.log('✗ ' + name + (more ? '：' + more : '')); } };
const open = v => { X.LOOK.closed = v ? 0 : 1; X.MIRROR_KEYS.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); X.ACC_KEYS.forEach(k => { if (X.ACC[k].winter || X.ACC[k].uniform || X.ACC[k].pajama || X.ACC[k].gala) X.ACC[k].closed = v ? 0 : 1; }); };
const WC = X.MIRROR_KEYS.filter(k => X.CLOTH[k].winter), WA = X.ACC_KEYS.filter(k => X.ACC[k].winter), winter = v => { WC.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); WA.forEach(k => { X.ACC[k].closed = v ? 0 : 1; }); };   // 秋冬那批另外一個開關
const UC = X.MIRROR_KEYS.filter(k => X.CLOTH[k].uniform), UA = X.ACC_KEYS.filter(k => X.ACC[k].uniform), uniform = v => { UC.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); UA.forEach(k => { X.ACC[k].closed = v ? 0 : 1; }); };   // 打工制服那批另外一個開關
const PC = X.MIRROR_KEYS.filter(k => X.CLOTH[k].pajama), PA = X.ACC_KEYS.filter(k => X.ACC[k].pajama), pajama = v => { PC.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); PA.forEach(k => { X.ACC[k].closed = v ? 0 : 1; }); };   // 睡衣那批另外一個開關
const GC = X.MIRROR_KEYS.filter(k => X.CLOTH[k].gala), GA = X.ACC_KEYS.filter(k => X.ACC[k].gala), gala = v => { GC.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); GA.forEach(k => { X.ACC[k].closed = v ? 0 : 1; }); };   // 晚宴那批另外一個開關

// ---- 沒打開之前 ----
ok('一開始就是關的', X.LOOK.closed && X.MIRROR_KEYS.every(k => X.CLOTH[k].closed && !X.clothInfo(k).ok));
ok('新衣服不在 CLOTH_KEYS（商店、圖鑑照它列）', X.CLOTH_KEYS.length === 40 && X.MIRROR_KEYS.length === 94 && !X.CLOTH_KEYS.some(k => X.CLOTH[k].mirror));
ok('關著：四個動作、買新衣服、買配件都不行，錢和存檔不動', [{ t: 'me', wear: {} }, { t: 'looksave', slot: 0 }, { t: 'lookname', slot: 0 }, { t: 'lookdel', slot: 0 }, { t: 'buyc', k: 'fit1', c: 0 }, { t: 'buya', k: 'hat1', c: 0 }].every(a => { const s = X.fresh(), b = J(s), r = X.apply(s, a, 1e9); return !r.ok && r.err && J(s) === b; }));

// ---- 跟畫小人的檔對得上 ----
ok('髮型、瞳色、睫毛一樣，順序也一樣', J(X.LOOK.hs) === J(A.HS) && J(X.LOOK.iris) === J(A.IRIS) && J(X.LOOK.eye) === J(A.EYES));
ok('髮色、膚色幾種一樣', X.LOOK.hair === A.HAIRS.length && X.LOOK.skin === A.SKINS.length);
const art = { ...A.IDOL, ...A.FIT }, used = new Set(X.MIRROR_KEYS.flatMap(k => X.CLOTH[k].draw || [k]));
const wait = ['man1', 'man2', 'man3', 'man4', 'man5', 'man6'].filter(k => !art[k]);   // 男裝 6 套：小人檔還沒合進來就先不比，合進來自動開始比
ok('34 套加新年 4 套、男裝 6 套、春夏 10 套、秋冬 12 套、制服 10 套、睡衣 10 套、晚宴 10 套，一套都沒漏、沒有多', used.size === 96 && Object.keys(art).every(k => used.has(k)) && [...used].every(k => wait.includes(k) || art[k] && A.CLOTHES.includes(k)));
X.MIRROR_KEYS.filter(k => !wait.includes(k)).forEach(k => { const f = X.CLOTH[k]; (f.draw || [k]).forEach(q => ok(`${k}/${q} 顏色一樣`, J(f.colors.map(c => [c.n, c.sw])) === J(art[q].colors.map(c => [c.n, c.sw])))); if (f.draw) ok(`${k} 每種穿法的說明一樣`, J(f.notes) === J(f.draw.map(q => art[q].note)) && f.note === f.notes[0] && f.ways.length === f.draw.length); else ok(`${k} 名字、說明、穿法一樣`, f.name === art[k].name && f.note === art[k].note && J(f.ways) === J(art[k].ways)); });
ok('每件衣服都有位置', X.CLOTH_KEYS.concat(X.MIRROR_KEYS).every(k => ['set', 'up', 'low'].includes(X.partOf(k))) && X.MIRROR_KEYS.every(k => X.partOf(k) === 'set'));
ok('畫的代號：學院風百褶裙、團服短褲、滑下來', J(X.drawOf(['idol3', 2, 1])) === '["idol3b",2,0]' && J(X.drawOf(['idol7', 4, 1])) === '["idol7f",4,0]' && J(X.drawOf(['fit5', 1, 1])) === '["fit5",1,1]' && J(X.drawOf(['idol3', 0])) === '["idol3",0,0]');

const accArt = { ...A.BODY_ACC, ...A.ACC }, noArt = X.ACC_KEYS.filter(k => !accArt[k]);   // 配件：一樣，小人檔有了才比
X.ACC_KEYS.filter(k => accArt[k]).forEach(k => ok(`配件 ${k} 位置、名字、說明、顏色一樣`, J([accArt[k].slot, accArt[k].name, accArt[k].note, accArt[k].colors.map(c => [c.n, c.sw])]) === J([X.ACC[k].slot, X.ACC[k].name, X.ACC[k].note, X.ACC[k].colors.map(c => [c.n, c.sw])])));
ok('配件 25 樣、秋冬 5 樣、制服的帽子 3 頂、睡衣的 4 樣、晚宴的 4 樣，小人檔沒有多出來的', X.ACC_KEYS.length === 41 && Object.keys(accArt).every(k => X.ACC[k]) && X.ACC_SLOTS.length === 7 && X.ACC_KEYS.every(k => X.ACC_SLOTS.includes(X.ACC[k].slot)));
const tierOf = p => p >= 60000 ? '特別款' : p >= 20000 ? '豪華' : p >= 2000 ? '高級' : '平價';
ok('價錢都在 MIRROR_PRICE，一個不多一個不少，等級跟價錢對得上', J(Object.keys(X.MIRROR_PRICE).sort()) === J(X.MIRROR_KEYS.concat(X.ACC_KEYS).sort()) && X.MIRROR_KEYS.every(k => X.CLOTH[k].price === X.MIRROR_PRICE[k] && X.CLOTH[k].tier === tierOf(X.CLOTH[k].price)) && X.ACC_KEYS.every(k => X.ACC[k].price === X.MIRROR_PRICE[k] && X.ACC[k].tier === tierOf(X.ACC[k].price)));
ok('配件的代號沒有跟別的撞到', X.ACC_KEYS.concat('accs').every(k => !X.CLOTH[k] && !X.FURN[k] && !X.COLL[k] && !X.VEH[k] && !X.FAC[k]));

ok('染法：底色、幾種跟小人檔一樣，染不了的只有小人檔沒標位置的', J(X.LOOK.dye.map(i => A.HAIRS[i])) === J(A.DYES.map(q => q[0])) && J(X.LOOK.hs.filter(h => !X.LOOK.nodye.includes(h)).sort()) === J([...A.CANDYE].sort()));

// ---- 動作 ----
open(1); let s = X.fresh(); const go = (a, m = 1e9) => { const r = X.apply(s, a, m, () => .5); if (r.ok) { s = r.state; ok(a.t + ' 做完再整理一次一樣', J(X.clean(copy(s))) === J(s)); } return r; };
const D = { hs: 'waves', hair: 1, skin: 0, iris: 'brown', eye: 'lash', glam: 0, lip: 0 };
ok('還沒照過鏡子不能掛', !go({ t: 'looksave', slot: 0 }).ok);
let r = go({ t: 'me' }); ok('什麼都沒送：預設的樣子、家裡那套', r.ok && r.cost === 0 && J(X.meOf(s)) === J({ id: 'me', key: 'me', ...D, wear: {} }));
r = go({ t: 'me', hs: 'fade', hair: 7, skin: 2, iris: 'green', eye: 'flat', glam: 1, lip: 1, wear: {} }); ok('外表整筆換', J(X.meOf(s)) === J({ id: 'me', key: 'me', hs: 'fade', hair: 7, skin: 2, iris: 'green', eye: 'flat', glam: 1, lip: 1, wear: {} }));
for (const v of [{ hs: 'none' }, { hs: 'constructor' }, { hs: ['fade'] }, { hair: 8 }, { hair: -1 }, { hair: 1.5 }, { hair: '3' }, { skin: 3 }, { skin: NaN }, { iris: 'red' }, { eye: 1 }, { glam: 2 }, { lip: true }, { hs: null, hair: null }]) { go({ t: 'me', ...v, wear: {} }); const me = X.meOf(s); ok('沒有的外表退回預設 ' + J(v), Object.keys(v).every(k => me[k] === D[k])); }
ok('多送的欄位不會存進去', (go({ t: 'me', wear: {}, name: '<b>', id: 'i1', key: 'island', in: 'depot' }), J(Object.keys(X.meOf(s))) === J(['id', 'key', 'hs', 'hair', 'skin', 'iris', 'eye', 'glam', 'lip', 'wear'])));
const wr = w => go({ t: 'me', hs: 'bob', wear: w }), wear = () => J(X.meOf(s).wear);
ok('沒買的不能穿', wr({ up: ['top6', 2] }).err === '你還沒有這件' && wear() === '{}');
go({ t: 'buyc', k: 'top6', c: 2 }); go({ t: 'buyc', k: 'bottom3', c: 1 }); go({ t: 'buyc', k: 'fit5', c: 2 }); go({ t: 'buyc', k: 'idol3', c: 0 });
ok('買了就能穿；上身下身可以自己配', wr({ up: ['top6', 2], low: ['bottom3', 1] }).ok && wear() === '{"up":["top6",2],"low":["bottom3",1]}');
ok('只穿一半，另一半是家裡的', wr({ low: ['bottom3', 1] }).ok && wear() === '{"low":["bottom3",1]}');
ok('整套、第二種穿法', wr({ set: ['fit5', 2, 1] }).ok && wear() === '{"set":["fit5",2,1]}' && wr({ set: ['idol3', 0, 1] }).ok);
ok('沒有的穿法當第一種', wr({ set: ['fit5', 2, 9] }).ok && wear() === '{"set":["fit5",2]}');
for (const [w, why] of [[{ set: ['fit5', 2], up: ['top6', 2] }, '整套配單件'], [{ set: ['fit5', 2], low: ['bottom3', 1] }, '整套配下身'], [{ up: ['top6', 0] }, '同款不同色沒買'], [{ low: ['top6', 2] }, '放錯位置'], [{ up: ['fit5', 2] }, '整套當上身'], [{ set: ['top6', 2] }, '單件當整套'], [{ up: ['nope', 0] }, '沒有這件'], [{ up: ['constructor', 0] }, '奇怪的代號'], [{ up: ['__proto__', 0] }, '奇怪的代號'], [{ up: ['top6', 99] }, '沒有這色'], [{ up: ['top6', '2'] }, '顏色是字'], [{ up: 'top6' }, '不是一串'], [{ up: [] }, '空的'], [[], '整個是一串'], ['x', '整個是字'], [5, '整個是數字']]) { const b = J(s), q = wr(w); ok('不收：' + why, !q.ok && !!q.err && J(s) === b); }
ok('後面自己又買到：同色才算', (go({ t: 'buyc', k: 'top6', c: 0 }), wr({ up: ['top6', 0] }).ok));

// ---- 搭配 ----
wr({ up: ['top6', 2], low: ['bottom3', 1] }); r = go({ t: 'looksave', slot: 0, name: '上班', wear: { set: ['plush1', 0] }, hs: 'fade' });
ok('掛起來：掛的是身上這套，不收手機送的', r.ok && J(X.looksOf(s)[0]) === J({ id: 'mylook-0', key: 'mylook', slot: 0, name: '上班', hs: 'bob', hair: 1, eye: 'lash', glam: 0, lip: 0, wear: { up: ['top6', 2], low: ['bottom3', 1] } }));
ok('沒取名字的有預設', go({ t: 'looksave', slot: 4 }).ok && X.looksOf(s)[1].name === '第 5 套');
ok('最多五個衣架', [5, -1, 1.5, '0', null, undefined, NaN].every(q => !go({ t: 'looksave', slot: q }).ok && !go({ t: 'lookname', slot: q, name: 'x' }).ok && !go({ t: 'lookdel', slot: q }).ok));
ok('名字 8 個字、符號拿掉', go({ t: 'lookname', slot: 0, name: ' <b>一二三四五六七八九十 ' }).ok && X.looksOf(s)[0].name === 'b一二三四五六七' && go({ t: 'lookname', slot: 0, name: '' }).ok && X.looksOf(s)[0].name === '第 1 套');
ok('蓋掉：名字留著', (go({ t: 'lookname', slot: 0, name: '約會' }), wr({}), go({ t: 'looksave', slot: 0 }).ok && X.looksOf(s)[0].name === '約會' && J(X.looksOf(s)[0].wear) === '{}'));
ok('空的衣架不能改名、不能拿掉', !go({ t: 'lookname', slot: 2, name: 'x' }).ok && !go({ t: 'lookdel', slot: 2 }).ok);
ok('拿掉', go({ t: 'lookdel', slot: 0 }).ok && X.looksOf(s).length === 1);

// ---- 賣掉、收納、身價 ----
wr({ up: ['top6', 2], low: ['bottom3', 1] }); go({ t: 'looksave', slot: 0 }); go({ t: 'buyc', k: 'top6', c: 2 });
const w0 = X.worth(s), parts = X.worthParts(s), only = { v: 1, items: s.items.filter(t => t.key !== 'me' && t.key !== 'mylook') };
ok('穿著的不另外算身價、不算衣服件數', X.worth(only) === w0 && X.clothCount(only) === X.clothCount(s) && parts.cloth === s.items.reduce((m, t) => m + (X.CLOTH[t.key] ? X.CLOTH[t.key].price * t.qty : 0), 0));
r = go({ t: 'sellc', k: 'top6', c: 2 }); ok('還有一件一樣的：繼續穿', r.ok && !r.undress && wear() === '{"up":["top6",2],"low":["bottom3",1]}');
r = go({ t: 'sellc', k: 'top6', c: 2 }); ok('賣掉最後一件：只有那一半換回家裡的', r.ok && J(r.undress) === '["up"]' && wear() === '{"low":["bottom3",1]}');
ok('掛起來的還記著，少的那件看得出來', J(X.looksOf(s)[0].wear.up) === '["top6",2]' && J(X.wearOwn(s, X.looksOf(s)[0].wear)) === J({ wear: { low: ['bottom3', 1] }, miss: ['up'] }));
ok('少了一件的整套照送會被擋，先拿家裡的頂著就可以', !wr(X.looksOf(s)[0].wear).ok && wr(X.wearOwn(s, X.looksOf(s)[0].wear).wear).ok);
wr({ set: ['fit5', 2, 1] }); r = go({ t: 'sellc', k: 'fit5', c: 2 }); ok('整套賣掉：整身換回家裡那套', J(r.undress) === '["set"]' && wear() === '{}');
{ let q = X.fresh(); q.items.find(t => t.key === 'house').lv = 5; const k = 'store1', st = v => { const z = X.apply(q, v, 1e9); if (z.ok) q = z.state; return z; }; st({ t: 'buyf', k, c: 0 }); let put = null; X.floorsOf(q).flatMap(f => f.rooms).some(rm => { for (let y = 0; y < rm.h; y++) for (let x = 0; x < rm.w; x++) for (let rot = 0; rot < 4; rot++) { put = st({ t: 'place', k, c: 0, room: rm.id, x, y, rot }); if (put.ok) return true; } return false; });
  st({ t: 'buyc', k: 'top1', c: 1 }); const at = q.items.find(t => t.key === 'top1').in; ok('買了直接進衣櫃', put.ok && at === 'wr:' + put.id, at); st({ t: 'me', wear: { up: ['top1', 1] } }); ok('穿在身上，衣櫃裡還是那一件', X.wrStacks(q, put.id).length === 1 && q.items.find(t => t.key === 'top1').qty === 1);
  st({ t: 'wrout', uid: put.id, k: 'top1', c: 1 }); ok('從衣櫃拿到倉庫：還穿著', J(X.meOf(q).wear) === '{"up":["top1",1]}'); st({ t: 'wrin', uid: put.id, k: 'top1', c: 1 }); st({ t: 'stow', id: put.id }); ok('衣櫃收起來：還穿著', J(X.meOf(q).wear) === '{"up":["top1",1]}' && q.items.find(t => t.key === 'top1').in === 'depot'); }

// ---- 打工制服（2026-12-26）：照鏡子開了、制服還關著 ----
{ const s9 = s; s = X.fresh(); open(1); ok('制服 10 套、帽子 3 頂，價錢 $4,000～16,000', UC.length === 10 && UA.length === 3 && UC.every(k => X.CLOTH[k].price >= 4000 && X.CLOTH[k].price <= 16000 && X.CLOTH[k].colors.length === 3) && UA.every(k => X.ACC[k].slot === 'hat' && X.ACC[k].colors.length === 3));
  UC.concat(UA).forEach(k => ok(k + ' 打開買得到', X.apply(X.fresh(), { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9).ok));
  ok('買制服、穿制服不會自動戴帽子，衣服也沒有附帽子', UC.every(k => { let r = X.apply(X.fresh(), { t: 'buyc', k, c: 0 }, 1e9); r = X.apply(r.state, { t: 'me', hs: 'bob', wear: { set: [k, 0] } }, 1e9); const m = X.meOf(r.state); return r.ok && !m.acc && J(A.pixels({ hs: 'bob', hair: A.HAIRS[0], skin: A.SKINS[0], iris: 'brown', eye: 'lash', acc: {} }, m.wear, { dir: 0 })) === J(A.pixels({ hs: 'bob', hair: A.HAIRS[0], skin: A.SKINS[0], iris: 'brown', eye: 'lash', acc: { hat: ['off'] } }, m.wear, { dir: 0 })); }));
  go({ t: 'me', hs: 'bob' }); go({ t: 'buyc', k: 'job7', c: 1 }); go({ t: 'buya', k: 'jhat2', c: 1 }); uniform(0);
  ok('關著：制服、帽子都買不到，錢和存檔不動', UC.concat(UA).every(k => { const q = X.fresh(), b = J(q), r = X.apply(q, { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9); return !r.ok && r.err === '還沒開賣' && J(q) === b; }));
  ok('關著：別的照常買', X.apply(X.fresh(), { t: 'buyc', k: 'fit1', c: 0 }, 1e9).ok && X.apply(X.fresh(), { t: 'buya', k: 'hat1', c: 0 }, 1e9).ok);
  ok('關著：以前買的照常穿、照常戴、照常賣', X.apply(copy(s), { t: 'me', hs: 'bob', wear: { set: ['job7', 1] }, acc: { hat: ['jhat2', 1] } }, 0).ok && X.apply(copy(s), { t: 'sella', k: 'jhat2', c: 1 }, 0).ok && X.apply(copy(s), { t: 'sellc', k: 'job7', c: 1 }, 0).ok); open(1); s = s9; }

// ---- 睡衣和居家服（2026-12-26）：照鏡子開了、睡衣還關著 ----
{ const s9 = s; s = X.fresh(); open(1); ok('睡衣 10 套、配件 4 樣，價錢 $900～15,000，三色', PC.length === 10 && PA.length === 4 && PC.every(k => X.CLOTH[k].price >= 900 && X.CLOTH[k].price <= 15000 && X.CLOTH[k].colors.length === 3) && PA.every(k => X.ACC[k].colors.length === 3) && J(PA.map(k => X.ACC[k].slot)) === '["pin","pin","hat","neck"]');
  PC.concat(PA).forEach(k => ok(k + ' 打開買得到', X.apply(X.fresh(), { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9).ok));
  go({ t: 'me', hs: 'bob' }); go({ t: 'buyc', k: 'pj1', c: 1 }); go({ t: 'buya', k: 'pin3', c: 1 }); pajama(0);
  ok('關著：睡衣、配件都買不到，錢和存檔不動', PC.concat(PA).every(k => { const q = X.fresh(), b = J(q), r = X.apply(q, { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9); return !r.ok && r.err === '還沒開賣' && J(q) === b; }));
  ok('關著：別的照常買', X.apply(X.fresh(), { t: 'buyc', k: 'job1', c: 0 }, 1e9).ok && X.apply(X.fresh(), { t: 'buya', k: 'pin1', c: 0 }, 1e9).ok);
  ok('關著：以前買的照常穿、照常戴、照常賣', X.apply(copy(s), { t: 'me', hs: 'bob', wear: { set: ['pj1', 1] }, acc: { pin: ['pin3', 1] } }, 0).ok && X.apply(copy(s), { t: 'sella', k: 'pin3', c: 1 }, 0).ok && X.apply(copy(s), { t: 'sellc', k: 'pj1', c: 1 }, 0).ok); open(1); s = s9; }

// ---- 晚宴・走紅毯（2026-12-26）：照鏡子開了、晚宴還關著 ----
{ const s9 = s; s = X.fresh(); open(1); ok('晚宴 10 套、配件 4 樣，價錢 $38,000～58,000，三色', GC.length === 10 && GA.length === 4 && GC.every(k => X.CLOTH[k].price >= 38000 && X.CLOTH[k].price <= 58000 && X.CLOTH[k].colors.length === 3) && GA.every(k => X.ACC[k].colors.length === 3) && J(GA.map(k => X.ACC[k].slot)) === '["hand","bag","ear","pin"]');
  GC.concat(GA).forEach(k => ok(k + ' 打開買得到', X.apply(X.fresh(), { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9).ok));
  go({ t: 'me', hs: 'bob' }); go({ t: 'buyc', k: 'ga2', c: 1 }); go({ t: 'buya', k: 'pin5', c: 1 }); gala(0);
  ok('關著：晚宴、配件都買不到，錢和存檔不動', GC.concat(GA).every(k => { const q = X.fresh(), b = J(q), r = X.apply(q, { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9); return !r.ok && r.err === '還沒開賣' && J(q) === b; }));
  ok('關著：別的照常買', X.apply(X.fresh(), { t: 'buyc', k: 'pj1', c: 0 }, 1e9).ok && X.apply(X.fresh(), { t: 'buya', k: 'pin1', c: 0 }, 1e9).ok);
  ok('關著：以前買的照常穿、照常戴、照常賣', X.apply(copy(s), { t: 'me', hs: 'bob', wear: { set: ['ga2', 1] }, acc: { pin: ['pin5', 1] } }, 0).ok && X.apply(copy(s), { t: 'sella', k: 'pin5', c: 1 }, 0).ok && X.apply(copy(s), { t: 'sellc', k: 'ga2', c: 1 }, 0).ok); open(1); s = s9; }

// ---- 配件 ----
{ s = X.fresh(); const acc = () => J(X.meOf(s).acc), put = (a, w = {}) => go({ t: 'me', hs: 'bob', wear: w, acc: a }), buy = (k, c, m) => go({ t: 'buya', k, c }, m);
  go({ t: 'me', hs: 'bob' }); ok('沒戴配件：存檔沒有 acc 這一格', !('acc' in X.meOf(s)));
  ok('沒買戴不上，原本的不動', put({ hat: ['hat1', 0] }).err === '你還沒有這個配件' && !('acc' in X.meOf(s)));
  ok('買：扣對錢、買了不會自己戴上', (() => { const q = buy('hat1', 0); return q.ok && q.cost === X.MIRROR_PRICE.hat1 && J(X.accsOf(s)) === '["hat1.0"]' && !('acc' in X.meOf(s)); })());
  ok('有了不能再買；別的顏色要另外買', buy('hat1', 0).err === '這個已經有了' && put({ hat: ['hat1', 1] }).err === '你還沒有這個配件' && buy('hat1', 1).ok);
  ok('錢不夠、差一塊都不行，剛好可以', buy('ear4', 0, X.ACC.ear4.price - 1).err === '錢包不夠' && buy('ear4', 0, X.ACC.ear4.price).ok);
  for (const [k, c] of [['nope', 0], ['constructor', 0], ['__proto__', 0], ['top1', 0], ['ear1', 2], ['hat1', -1], ['hat1', 1.5], ['hat1', '0'], ['hat1', null], [null, 0], [['hat1'], 5]]) { const b = J(s); ok('買不到、賣不掉怪的 ' + J([k, c]), !go({ t: 'buya', k, c }).ok && !go({ t: 'sella', k, c }).ok && J(s) === b); }
  buy('sc1', 2); buy('bg3', 0); buy('um1', 1); buy('glass4', 2); buy('pin1', 0);
  const all = { neck: ['sc1', 2], bag: ['bg3', 0], hand: ['um1', 1], hat: ['hat1', 1], pin: ['pin1', 0], glass: ['glass4', 2], ear: ['ear4', 0] };
  ok('七格都戴；送來的順序不一樣，存的順序一樣', put(Object.fromEntries(Object.entries(all).reverse())).ok && acc() === J(all));
  ok('沒送 acc（舊網頁換衣服、換頭髮）：原本戴的都在', go({ t: 'me', hs: 'fade', hair: 3, wear: {} }).ok && X.meOf(s).hs === 'fade' && acc() === J(all) && go({ t: 'me', hs: 'bob', wear: {}, acc: null }).ok && acc() === J(all));
  for (const [a, why] of [[{ hat: ['sc1', 2] }, '圍巾戴在頭上'], [{ hat: ['hat1', 9] }, '沒有這色'], [{ hat: ['hat1', '1'] }, '顏色是字'], [{ hat: 'hat1' }, '不是一串'], [{ hat: [] }, '空的'], [{ neck: ['off'] }, '只有帽子能拿掉衣服附的'], [{ hat: ['constructor', 0] }, '奇怪的代號'], [{ hat: ['hat1', 1], ear: ['ear1', 0] }, '一格有買一格沒買'], [[], '整個是一串'], ['x', '整個是字'], [5, '整個是數字']]) { const b = J(s), q = put(a); ok('配件不收：' + why, !q.ok && !!q.err && J(s) === b); }
  ok('不認得的格子不會存進去', put({ hat: ['hat1', 1], tail: ['hat1', 1], evil: 1 }).ok && acc() === '{"hat":["hat1",1]}');
  ok('拿下衣服附的帽子不用買', put({ hat: ['off'], glass: ['glass4', 2] }).ok && acc() === '{"hat":["off"],"glass":["glass4",2]}');
  go({ t: 'looksave', slot: 0, name: '出門', acc: { hat: ['hat1', 0] } }); ok('搭配：配件一起掛，掛的是後端記著的', J(X.looksOf(s)[0].acc) === '{"hat":["off"],"glass":["glass4",2]}');
  ok('送 {} 是全部拿下來；掛起來的不受影響', put({}).ok && !('acc' in X.meOf(s)) && J(X.looksOf(s)[0].acc) === '{"hat":["off"],"glass":["glass4",2]}' && go({ t: 'looksave', slot: 1 }).ok && !('acc' in X.looksOf(s)[1]));
  const w1 = X.worth(s), c1 = X.worthParts(s).cloth; put(all); ok('戴著不另外算身價；買的算在衣服那一類；不佔衣服件數', X.worth(s) === w1 && c1 === X.accsOf(s).reduce((m, x) => m + X.ACC[x.split('.')[0]].price, 0) && X.clothCount(s) === 0);
  go({ t: 'looksave', slot: 2 }); let q = go({ t: 'sella', k: 'glass4', c: 2 }); ok('賣掉正戴著的：拿回一半、只有那一格拿下來', q.ok && q.cost === -Math.floor(X.ACC.glass4.price / 2) && J(q.undress) === '["glass"]' && !X.meOf(s).acc.glass && Object.keys(X.meOf(s).acc).length === 6 && X.worth(s) === w1 - X.ACC.glass4.price);
  q = go({ t: 'sella', k: 'hat1', c: 0 }); ok('賣掉同款另一色：戴著的不動', q.ok && !q.undress && J(X.meOf(s).acc.hat) === '["hat1",1]');
  ok('掛起來的還記著，少哪一格看得出來，少的拿掉就能戴', (() => { const l = X.looksOf(s).find(t => t.slot === 2), z = X.accOwn(s, l.acc); return J(l.acc.glass) === '["glass4",2]' && J(z.miss) === '["glass"]' && !put(l.acc).ok && put(z.acc).ok; })());
  open(0); ok('關著也賣得掉以前買的、戴著的還在', X.apply(s, { t: 'sella', k: 'um1', c: 1 }, 0).ok && J(X.clean(copy(s))) === J(s)); open(1);
  X.accsOf(s).slice().forEach(x => go({ t: 'sella', k: x.split('.')[0], c: +x.split('.')[1] })); ok('全部賣光：存檔不留空的', !s.items.some(t => t.key === 'accs') && !('acc' in X.meOf(s)));
  const ld = L => X.clean({ v: 1, items: X.fresh().items.concat(L) }), A1 = L => ld(L).items.filter(t => t.key === 'accs');
  ok('壞掉的配件存檔：重複、怪的拿掉，只留一筆，以後的新代號留著', J(A1([{ key: 'accs', own: ['hat1.0', 'hat1.0', 'hat1.9', 5, null, '<b>', 'constructor.0', 'zz9.1'], evil: 1 }, { key: 'accs', own: ['ear1.0'] }])) === '[{"id":"accs","key":"accs","own":["hat1.0","zz9.1"]}]' && !A1([{ key: 'accs', own: [] }]).length && !A1([{ key: 'accs', own: 'x' }]).length);
  ok('以後的新代號不算身價、不會壞', X.worth(ld([{ key: 'accs', own: ['zz9.1'] }])) === X.worth(X.fresh()));
  ok('身上戴著沒有的：拿下來（不管排在前面後面）', J(X.meOf(ld([{ key: 'me', acc: { hat: ['hat1', 0], ear: ['ear1', 0], neck: 5 } }, { key: 'accs', own: ['hat1.0'] }])).acc) === '{"hat":["hat1",0]}');
  ok('沒有配件的舊存檔：讀進來一字不差', (() => { const o = X.clean(ld([{ key: 'top6', c: 2, in: 'depot', qty: 1 }, { key: 'me', wear: { up: ['top6', 2] } }, { key: 'mylook', slot: 0, name: 'a', wear: {} }])); return !/acc/.test(J(o)) && J(X.clean(copy(o))) === J(o); })()); }

// ---- 秋冬（2026-12-26）：照鏡子開了、秋冬還關著 ----
{ s = X.fresh(); open(1); WC.concat(WA).forEach(k => ok(k + ' 打開買得到', X.apply(X.fresh(), { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9).ok));
  go({ t: 'me', hs: 'bob' }); go({ t: 'buyc', k: WC[0], c: 1 }); WA.slice(0, 1).forEach(k => go({ t: 'buya', k, c: 1 })); winter(0);
  ok('關著：衣服、配件都買不到，錢和存檔不動', WC.concat(WA).every(k => { const q = X.fresh(), b = J(q), r = X.apply(q, { t: X.ACC[k] ? 'buya' : 'buyc', k, c: 0 }, 1e9); return !r.ok && r.err === '還沒開賣' && J(q) === b; }));
  ok('關著：別的照常買', X.apply(X.fresh(), { t: 'buyc', k: 'fit1', c: 0 }, 1e9).ok && X.apply(X.fresh(), { t: 'buya', k: 'hat1', c: 0 }, 1e9).ok);
  ok('關著：以前買的照常穿、照常戴、照常賣', X.apply(copy(s), { t: 'me', hs: 'bob', wear: { set: [WC[0], 1] }, acc: Object.fromEntries(WA.slice(0, 1).map(k => [X.ACC[k].slot, [k, 1]])) }, 0).ok && WA.slice(0, 1).every(k => X.apply(copy(s), { t: 'sella', k, c: 1 }, 0).ok)); open(1); }

// ---- 臉型、男生款女生款 ----
{ s = X.fresh(); const f = () => X.meOf(s).face; go({ t: 'me', hs: 'fade' }); ok('臉型沒送：當 f，存檔不多寫一格（舊存檔一字不差）', !('face' in X.meOf(s)));
  ok('選男生', go({ t: 'me', hs: 'fade', face: 'm' }).ok && f() === 'm'); ok('沒送臉型（舊網頁換頭髮）：留著', go({ t: 'me', hs: 'bob' }).ok && f() === 'm' && go({ t: 'me', hs: 'bob', face: null }).ok && f() === 'm');
  go({ t: 'looksave', slot: 0 }); ok('掛起來的不記臉型', !('face' in X.looksOf(s)[0])); ok('換回女生', go({ t: 'me', hs: 'bob', face: 'f' }).ok && !('face' in X.meOf(s)));
  for (const v of ['x', 'M', '', 0, 1, true, ['m'], {}, 'constructor']) { const b = J(s); ok('臉型只收兩個值 ' + J(v), !go({ t: 'me', hs: 'bob', face: v }).ok && J(s) === b); }
  ok('壞掉的存檔：怪的臉型拿掉', !('face' in X.meOf(X.clean({ v: 1, items: X.fresh().items.concat({ key: 'me', face: 'zz' }) }))) && X.meOf(X.clean({ v: 1, items: X.fresh().items.concat({ key: 'me', face: 'm' }) })).face === 'm');
  const all = X.CLOTH_KEYS.concat(X.MIRROR_KEYS, X.ACC_KEYS); ok('男女名單：代號都有、沒有同時在兩邊、穿法數量對', X.SX.m.concat(X.SX.f).every(k => all.includes(k)) && !X.SX.m.some(k => X.SX.f.includes(k)) && Object.entries(X.SX.ways).every(([k, w]) => X.CLOTH[k].ways.length === w.length && w.every(q => ['', 'm', 'f'].includes(q))));
  ok('第一次的兩個開場樣子：送得進去、存下來一樣', ['m', 'f'].every(k => { const r = X.apply(X.fresh(), { t: 'me', wear: {}, ...X.LOOK.start[k] }, 0), m = X.meOf(r.state); return Object.entries(X.LOOK.start[k]).every(([a, v]) => (m[a] || (a === 'face' ? 'f' : m[a])) === v); }) && X.LOOK.start.m.eye === 'flat' && X.LOOK.start.m.hs === 'short' && A.HAIRS[X.LOOK.start.m.hair] === '#4f4a55' && A.HAIRS[X.LOOK.start.f.hair] === '#6b4a3a');
  ok('同一件兩種穿法分別標', X.sxOf('idol3') === '' && X.sxOf('idol3', 0) === '' && X.sxOf('idol3', 1) === 'f' && X.sxOf('home4') === 'm' && X.sxOf('fit5', 1) === 'f' && X.sxOf('top1') === '');
  { const b = X.apply(X.fresh(), { t: 'buyc', k: 'fit3', c: 0 }, 1e9).state; ok('標籤不擋買和穿：男生臉穿女生款', X.apply(b, { t: 'me', face: 'm', wear: { set: ['fit3', 0] } }, 0).ok); } }

// ---- 第二批（cloth2）：兩個開關都開才買得到 ----
{ const two = X.CLOTH_KEYS.filter(k => X.CLOTH[k].cloth2), was = two.map(k => X.CLOTH[k].closed), at = { xmas: '2026-12-24T12:00:00+08:00', cny: '2027-02-06T12:00:00+08:00' }, day = k => X.setNow(new Date(at[X.CLOTH[k].season] || at.xmas).getTime()), set = v => two.forEach(k => { X.CLOTH[k].closed = v; }), buy = k => { day(k); return X.apply(X.fresh(), { t: 'buyc', k, c: 0 }, 1e9); };
  ok('第二批 20 款小人都畫好了、放得對位置', two.length === 20 && two.every(k => { const p = X.partOf(k); return (p === 'up' ? A.UP : p === 'low' ? A.LOW : A.CLOTHES).includes(k); }));
  set(1); ok('只開鏡子：第二批買不到', two.every(k => !buy(k).ok)); set(0); ok('兩個都開（季節款在檔期裡）：買得到、穿得上', two.every(k => { const a = buy(k); return a.ok && X.apply(a.state, { t: 'me', wear: { [X.partOf(k)]: [k, 0] } }, 0).ok; })); two.forEach((k, i) => { X.CLOTH[k].closed = was[i]; }); X.setNow(null); }

// ---- 壞掉的存檔 ----
const load = L => X.clean({ v: 1, items: X.fresh().items.concat(L) }), one = q => load([{ id: 'cd-top6-2', key: 'top6', c: 2, in: 'depot', qty: 1 }].concat(q));
ok('只留一個小人、怪的欄位退回預設', (() => { const q = one([{ key: 'me', hs: 'x', hair: 99, wear: 'x', evil: 1 }, { key: 'me', hs: 'bob' }]); return q.items.filter(t => t.key === 'me').length === 1 && J(X.meOf(q)) === J({ id: 'me', key: 'me', ...D, wear: {} }); })());
ok('身上穿著沒有的：換回家裡的（不管排在前面後面）', J(X.meOf(one([{ key: 'me', wear: { up: ['top6', 2], low: ['bottom1', 0] } }])).wear) === '{"up":["top6",2]}' && J(X.meOf(load([{ key: 'me', wear: { up: ['top6', 2] } }, { key: 'top6', c: 2, in: 'depot', qty: 1 }])).wear) === '{"up":["top6",2]}');
ok('整套和單件混在一起：整套優先', J(X.meOf(load([{ key: 'fit5', c: 0, in: 'depot', qty: 1 }, { key: 'top6', c: 2, in: 'depot', qty: 1 }, { key: 'me', wear: { set: ['fit5', 0], up: ['top6', 2] } }])).wear) === '{"set":["fit5",0]}');
ok('搭配：重複、超過五個、怪位子的丟掉', J(X.looksOf(one([0, 0, 1, 4, 5, -1, 'x', null].map(q => ({ key: 'mylook', slot: q, name: 'a' })))).map(t => t.slot)) === '[0,1,4]');
open(0); { const q = X.fresh(); q.items.push({ id: 'me', key: 'me', ...D, wear: { set: ['fit5', 0] } }, { id: 'cd-fit5-0', key: 'fit5', c: 0, in: 'depot', qty: 1 }, { id: 'mylook-0', key: 'mylook', slot: 0, name: 'a', hs: 'bob', hair: 1, eye: 'lash', glam: 0, lip: 0, wear: { set: ['fit5', 0] } }); ok('開關關掉：小人、搭配、買過的衣服都還在', J(X.clean(copy(q))) === J(q)); }
if (wait.length || noArt.length) console.log(`（小人檔還沒有：${wait.concat(noArt).join(' ')}，圖合進來會自動開始比）`);
// ---- 第二批髮型、染髮（2026-12-26）----
{ open(1); s = X.fresh(); const HS2 = X.LOOK.hs.slice(X.LOOK.hs2), m = () => X.meOf(s), no = (a, err) => { const b = J(s), r = X.apply(s, { t: 'me', wear: {}, ...a }, 0); return !r.ok && r.err === err && J(s) === b; };
  ok('一開始是關的、新的十款', X.LOOK.closed2 === 1 && HS2.length === 10); ok('關著：新髮型、染髮都換不到，存檔不動', HS2.every(h => no({ hs: h }, '這個髮型還沒開放')) && no({ hs: 'bob', hair: 0, dye: 1 }, '染髮還沒開放'));
  ok('關著：舊髮型照常，存檔一個字都沒多', go({ t: 'me', hs: 'bob', hair: 0, dye: 0 }).ok && !('dye' in m())); X.LOOK.closed2 = 0;
  ok('開了：十款都換得到、不花錢', HS2.every(h => { const r = go({ t: 'me', hs: h, hair: 0, wear: {} }); return r.ok && r.cost === 0 && m().hs === h; }));
  ok('八種染法都染得到', X.LOOK.dye.every((h, i) => go({ t: 'me', hs: 'lob', hair: h, dye: i + 1 }).ok && m().dye === i + 1 && m().hair === h));
  for (const v of [9, -1, 1.5, '1', true, false, '', NaN, [1], {}, 'constructor']) ok('染法亂送不收 ' + J(v), no({ hs: 'bob', hair: 0, dye: v }, '這個髮型配不了這個顏色，換一個試試'));
  ok('底色不對、頭髮太短：不收', no({ hs: 'bob', hair: 1, dye: 1 }, '這個髮型配不了這個顏色，換一個試試') && no({ hs: 'fade', hair: 0, dye: 1 }, '這個髮型配不了這個顏色，換一個試試'));
  go({ t: 'me', hs: 'hipony', hair: 0, dye: 2 }); go({ t: 'looksave', slot: 0 }); ok('掛起來連染的一起記', X.looksOf(s)[0].dye === 2 && X.looksOf(s)[0].hs === 'hipony');
  ok('舊網頁換衣服、換髮型（沒送 dye）：染的還在', go({ t: 'me', hs: 'bob', hair: 0, wear: {} }).ok && m().dye === 2); ok('舊網頁換髮色：染的拿掉', go({ t: 'me', hs: 'bob', hair: 3, wear: {} }).ok && !('dye' in m()));
  go({ t: 'me', hs: 'bob', hair: 0, dye: 3 }); ok('換成寸頭（沒送）：拿掉', go({ t: 'me', hs: 'fade', hair: 0 }).ok && !('dye' in m())); go({ t: 'me', hs: 'claw', hair: 0, dye: 3 }); ok('送 0：不染', go({ t: 'me', hs: 'claw', hair: 0, dye: 0 }).ok && !('dye' in m()));
  go({ t: 'me', hs: 'claw', hair: 0, dye: 3 }); X.LOOK.closed2 = 1; const was = J(s); ok('又關掉：存著的都在', J(X.clean(copy(s))) === was); ok('又關掉：本來那款、掛起來那款照樣能用，別款不行', go({ t: 'me', hs: 'claw', hair: 0, dye: 3 }).ok && go({ t: 'me', hs: 'hipony', hair: 0, dye: 2 }).ok && no({ hs: 'rows', hair: 0 }, '這個髮型還沒開放') && no({ hs: 'hipony', hair: 0, dye: 4 }, '染髮還沒開放'));
  for (const v of [9, '2', 4.5, null, 5]) { const q = X.fresh(); q.items.push({ id: 'me', key: 'me', ...D, hs: 'bob', hair: 0, dye: v, wear: {} }); ok('存檔裡的怪染法拿掉 ' + J(v), !('dye' in X.meOf(X.clean(q)))); } open(0); }

console.log(bad ? `\n${n} 項，沒過 ${bad}` : `${n} 項全部通過`); process.exit(bad ? 1 : 0);
