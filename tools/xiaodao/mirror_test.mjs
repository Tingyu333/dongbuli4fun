#!/usr/bin/env node
// 小人「照鏡子」的規則測試（2026-12-24）：在專案根目錄跑 node tools/xiaodao/mirror_test.mjs
// 規則檔跟 assets/xiaodao-avatar.js 對得上、每個動作正常和亂送、存檔整理、賣掉身上最後一件、沒開放的時候。改了衣服、髮型、膚色都要跑。
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import fs from 'node:fs';
const X = createRequire(import.meta.url)('../../assets/xiaodao-rules.js'), box = { XiaodaoRules: X }; box.window = box;
vm.runInNewContext(fs.readFileSync(fileURLToPath(new URL('../../assets/xiaodao-avatar.js', import.meta.url)), 'utf8'), box);
const A = box.XiaodaoAvatar, J = v => JSON.stringify(v), copy = v => JSON.parse(J(v)); let bad = 0, n = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) { bad++; console.log('✗ ' + name + (more ? '：' + more : '')); } };
const open = v => { X.LOOK.closed = v ? 0 : 1; X.MIRROR_KEYS.forEach(k => { X.CLOTH[k].closed = v ? 0 : 1; }); };

// ---- 沒打開之前 ----
ok('一開始就是關的', X.LOOK.closed && X.MIRROR_KEYS.every(k => X.CLOTH[k].closed && !X.clothInfo(k).ok));
ok('新衣服不在 CLOTH_KEYS（商店、圖鑑照它列）', X.CLOTH_KEYS.length === 40 && !X.CLOTH_KEYS.some(k => X.CLOTH[k].mirror));
ok('關著：四個動作、買新衣服都不行，錢和存檔不動', [{ t: 'me', wear: {} }, { t: 'looksave', slot: 0 }, { t: 'lookname', slot: 0 }, { t: 'lookdel', slot: 0 }, { t: 'buyc', k: 'fit1', c: 0 }].every(a => { const s = X.fresh(), b = J(s), r = X.apply(s, a, 1e9); return !r.ok && r.err && J(s) === b; }));

// ---- 跟畫小人的檔對得上 ----
ok('髮型、瞳色、睫毛一樣，順序也一樣', J(X.LOOK.hs) === J(A.HS) && J(X.LOOK.iris) === J(A.IRIS) && J(X.LOOK.eye) === J(A.EYES));
ok('髮色、膚色幾種一樣', X.LOOK.hair === A.HAIRS.length && X.LOOK.skin === A.SKINS.length);
const art = { ...A.IDOL, ...A.FIT }, used = new Set(X.MIRROR_KEYS.flatMap(k => X.CLOTH[k].draw || [k]));
ok('34 套一套都沒漏、沒有多', used.size === 34 && Object.keys(art).every(k => used.has(k)) && [...used].every(k => art[k] && A.CLOTHES.includes(k)));
X.MIRROR_KEYS.forEach(k => { const f = X.CLOTH[k]; (f.draw || [k]).forEach(q => ok(`${k}/${q} 顏色一樣`, J(f.colors.map(c => [c.n, c.sw])) === J(art[q].colors.map(c => [c.n, c.sw])))); if (k === 'idol3') ok('學院風外套：放平常出門、兩種穿法各一句（字以這裡為準，小人檔裡的還是舊名字）', f.name === '學院風外套' && f.cat === '平常出門' && f.ways.length === 2 && f.notes.length === 2 && f.note === f.notes[0]); else if (f.draw) ok(`${k} 每種穿法的說明一樣`, J(f.notes) === J(f.draw.map(q => art[q].note)) && f.note === f.notes[0] && f.ways.length === f.draw.length); else ok(`${k} 名字、說明、穿法一樣`, f.name === art[k].name && f.note === art[k].note && J(f.ways) === J(art[k].ways)); });
ok('每件衣服都有位置', X.CLOTH_KEYS.concat(X.MIRROR_KEYS).every(k => ['set', 'up', 'low'].includes(X.partOf(k))) && X.MIRROR_KEYS.every(k => X.partOf(k) === 'set'));
ok('畫的代號：學院風百褶裙、團服短褲、滑下來', J(X.drawOf(['idol3', 2, 1])) === '["idol3b",2,0]' && J(X.drawOf(['idol7', 4, 1])) === '["idol7f",4,0]' && J(X.drawOf(['fit5', 1, 1])) === '["fit5",1,1]' && J(X.drawOf(['idol3', 0])) === '["idol3",0,0]');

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

// ---- 壞掉的存檔 ----
const load = L => X.clean({ v: 1, items: X.fresh().items.concat(L) }), one = q => load([{ id: 'cd-top6-2', key: 'top6', c: 2, in: 'depot', qty: 1 }].concat(q));
ok('只留一個小人、怪的欄位退回預設', (() => { const q = one([{ key: 'me', hs: 'x', hair: 99, wear: 'x', evil: 1 }, { key: 'me', hs: 'bob' }]); return q.items.filter(t => t.key === 'me').length === 1 && J(X.meOf(q)) === J({ id: 'me', key: 'me', ...D, wear: {} }); })());
ok('身上穿著沒有的：換回家裡的（不管排在前面後面）', J(X.meOf(one([{ key: 'me', wear: { up: ['top6', 2], low: ['bottom1', 0] } }])).wear) === '{"up":["top6",2]}' && J(X.meOf(load([{ key: 'me', wear: { up: ['top6', 2] } }, { key: 'top6', c: 2, in: 'depot', qty: 1 }])).wear) === '{"up":["top6",2]}');
ok('整套和單件混在一起：整套優先', J(X.meOf(load([{ key: 'fit5', c: 0, in: 'depot', qty: 1 }, { key: 'top6', c: 2, in: 'depot', qty: 1 }, { key: 'me', wear: { set: ['fit5', 0], up: ['top6', 2] } }])).wear) === '{"set":["fit5",0]}');
ok('搭配：重複、超過五個、怪位子的丟掉', J(X.looksOf(one([0, 0, 1, 4, 5, -1, 'x', null].map(q => ({ key: 'mylook', slot: q, name: 'a' })))).map(t => t.slot)) === '[0,1,4]');
open(0); { const q = X.fresh(); q.items.push({ id: 'me', key: 'me', ...D, wear: { set: ['fit5', 0] } }, { id: 'cd-fit5-0', key: 'fit5', c: 0, in: 'depot', qty: 1 }, { id: 'mylook-0', key: 'mylook', slot: 0, name: 'a', hs: 'bob', hair: 1, eye: 'lash', glam: 0, lip: 0, wear: { set: ['fit5', 0] } }); ok('開關關掉：小人、搭配、買過的衣服都還在', J(X.clean(copy(q))) === J(q)); }
console.log(bad ? `\n${n} 項，沒過 ${bad}` : `${n} 項全部通過`); process.exit(bad ? 1 : 0);
