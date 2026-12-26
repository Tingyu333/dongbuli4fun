// 拜訪小島的試玩假資料（2026-12-05）：用規則照順序蓋兩座範例島，存成 assets/xiaodao/visit-demo.json
// 只給 xiaodao.html?preview&visit=… 用（試玩看參觀畫面、截圖、審稿），不碰後端。
// 存檔照後端 islandVisit 的 visitSave() 一樣只留畫畫要的（拿掉佈置存檔、小日記、倉庫的東西）。
// 用法：在專案根目錄跑 node tools/xiaodao/visit_demo.js
const fs = require('fs'), path = require('path');
const X = require('../../assets/xiaodao-rules.js');
X.setNow(Date.parse('2026-12-05T12:00:00+08:00'));   // 聖誕家具 12 月才買得到

function builder() {
  let S = X.fresh(); const MONEY = 1e12;
  const go = a => { const r = X.apply(S, a, MONEY, () => 0.5); if (!r.ok) throw new Error(JSON.stringify(a) + ' ' + r.err); S = r.state; return r; };
  const W = X.world();
  // 離 (tx, ty) 最近、現在買得到的那一塊
  const near = (tx, ty) => { let q = null, best = 1e9; for (let p = 0; p < W.P; p++) { if (!X.plotInfo(S, p).ok) continue; const d = Math.hypot(W.center[p][0] - tx, W.center[p][1] - ty); if (d < best) { best = d; q = p; } } return q; };
  const houseAt = () => { const r = X.rect('house', X.level(S, 'house') || 1); return [r.x + r.w / 2, r.y + r.h / 2]; };
  // 把設施蓋到 lv：缺地就買（缺的那塊買不到就買離它最近的）、島等級不夠就在家附近多買地
  function build(k, lv) {
    for (let guard = 0; guard < 400 && X.level(S, k) < lv; guard++) {
      const i = X.facInfo(S, k);
      if (i.ok) { go({ t: 'build', k }); continue; }
      if (i.miss && i.miss.length) { const q = i.miss.find(p => X.plotInfo(S, p).ok); const p = q != null ? q : near(...W.center[i.miss[0]]); go({ t: 'plot', p }); continue; }
      if (i.needTier != null) { go({ t: 'plot', p: near(...houseAt()) }); continue; }
      throw new Error(k + ' 蓋不了：' + i.why);
    }
  }
  // 擺一件：先試指定的位子，不行就整間找一個放得下的
  function place(k, c, room, x, y, rot) {
    go({ t: 'buyf', k, c });
    const tryAt = (x2, y2, r2) => { const chk = X.canPlace(S, room, k, x2, y2, r2); if (!chk.ok) return false; go({ t: 'place', k, c, room, x: x2, y: y2, rot: chk.rot }); return true; };
    if (x != null && tryAt(x, y, rot || 0)) return lastId(k);
    const R = X.roomOf(S, room);
    for (let yy = -1; yy < R.h; yy++) for (let xx = -1; xx < R.w; xx++) for (let rr = 0; rr < 4; rr++) if (tryAt(xx, yy, rr)) return lastId(k);
    throw new Error(k + ' 擺不進 ' + room);
  }
  const lastId = k => S.items.filter(t => t.key === k && /^room:/.test(t.in)).slice(-1)[0].id;
  const coll = keys => keys.forEach(k => { const it = S.items.find(t => t.key === k && t.in === 'depot'); if (it) it.qty++; else S.items.push({ key: k, in: 'depot', qty: 1 }); });
  return { go, build, place, coll, get S() { return S; } };
}

// 跟後端 visitSave() 一樣
function visitSave(save) {
  const s = X.clean(save), out = [];
  s.items.forEach(t => {
    if (t.key === 'island' || X.FAC[t.key] || t.key === 'style') return out.push(t);
    if (X.VEH[t.key]) { if (t.in !== 'depot') out.push(t); return; }
    if (X.FURN[t.key]) { if (String(t.in || '').startsWith('room:')) out.push(t); return; }
    if (X.CLOTH[t.key]) return out.push(t);
    if (X.COLL[t.key]) { if (String(t.in || '').startsWith('case:')) out.push(t); return; }
    if (t.key === 'deco') { const d = { id: 'deco', key: 'deco', floors: [], papers: [] }; if (t.stair) { d.stairs = [t.stair]; d.stair = t.stair; } out.push(d); }
  });
  return { v: 1, items: out };
}

// 第一座：茱莉鴨（兩層洋房、車庫、碼頭、直升機坪，屋裡擺滿）
function julie() {
  const b = builder();
  b.build('house', 4); b.build('garage', 3); b.build('dock', 3); b.build('airfield', 2);
  ['bike1', 'moto2', 'sedan2', 'sport2'].forEach(k => b.go({ t: 'buyv', k }));
  ['row1', 'motor2', 'sail1'].forEach(k => b.go({ t: 'buyv', k }));
  b.go({ t: 'buyv', k: 'heli2' }); b.go({ t: 'buyv', k: 'fly1' });
  // 一樓客廳
  b.place('rug1', 1, 'main', 4, 5, 0); b.place('sofa4', 1, 'main', 4, 8, 0); b.place('table6', 0, 'main', 5, 5, 0);
  b.place('tv2', 0, 'main', 4, 0, 0); b.place('plant3', 0, 'main', 0, 9); b.place('lamp3', 0, 'main', 10, 9);
  b.place('pic1', 0, 'main', 1, -1, 0);
  const gold = b.place('store6', 0, 'main', 10, 0, 0);
  b.coll(['c_julie', 'c_appleduck', 'c_raccoon', 'c_diamond', 'c_meteor', 'c_coral', 'c_goldcarrot', 'c_key']);
  ['c_julie', 'c_appleduck', 'c_raccoon', 'c_diamond', 'c_meteor', 'c_coral', 'c_goldcarrot', 'c_key'].forEach((k, i) => b.go({ t: 'casein', k, uid: gold, i }));
  // 廚房
  b.place('kitchen1', 0, 'kitchen', 0, 0, 0); b.place('kitchen3', 0, 'kitchen', 3, 0, 0); b.place('kitchen5', 0, 'kitchen', 6, 0, 0);
  b.place('table7', 0, 'kitchen', 2, 5); b.place('plant1', 0, 'kitchen', 8, 11);
  // 二樓臥室
  b.place('bed2', 0, 'bed', 1, 1, 0); b.place('lamp1', 0, 'bed', 4, 0, 0); b.place('rug2', 0, 'bed', 5, 6);
  b.place('pic2', 0, 'bed', 6, -1, 0); b.place('table10', 0, 'bed', 9, 0, 0);
  const wr = b.place('store2', 0, 'bed', 0, 11, 2);
  [['top1', 0], ['top3', 1], ['coat2', 0], ['dress1', 1], ['bottom2', 0], ['special1', 0], ['dress2', 0]].forEach(([k, c]) => b.go({ t: 'buyc', k, c }));
  // 書房
  b.place('table1', 0, 'study', 3, 0, 0); b.place('table4', 0, 'study', 4, 1, 2); b.place('store4', 0, 'study', 0, 4, 3);
  const glass = b.place('store5', 0, 'study', 7, 11, 2); b.place('plant2', 0, 'study', 8, 1);
  b.coll(['c_shell', 'c_bottle', 'c_daruma']); ['c_shell', 'c_bottle', 'c_daruma'].forEach((k, i) => b.go({ t: 'casein', k, uid: glass, i }));
  // 地板壁紙、樓梯
  b.go({ t: 'deco', room: 'main', floor: 2 }); b.go({ t: 'deco', room: 'main', paper: 2 });
  b.go({ t: 'deco', room: 'bed', paper: 1 }); b.go({ t: 'deco', room: 'study', paper: 20 });
  b.go({ t: 'stair', i: 3 });
  // 佈置存檔、扭蛋（後端不會給，這裡也拿掉，確認參觀畫面沒用到）
  b.go({ t: 'laysave', room: 'main', slot: 0 });
  return { key: 'demojulie000', name: '茱莉鴨', avatar: 'julie', picture: '', save: b.S, isle: { built: 2, fairToday: true }, wr };
}

// 第二座：小吳鴨（平房、小車庫、小碼頭，書比較多）
function xiaowu() {
  const b = builder();
  b.build('house', 3); b.build('garage', 2); b.build('dock', 2);
  ['bike4', 'moto5'].forEach(k => b.go({ t: 'buyv', k })); b.go({ t: 'buyv', k: 'row2' }); b.go({ t: 'buyv', k: 'motor1' });
  b.place('store3', 0, 'main', 0, 0, 0); b.place('store4', 0, 'main', 3, 0, 0); b.place('table5', 0, 'main', 4, 4, 0);
  b.place('sofa3', 0, 'main', 3, 6, 0); b.place('lamp4', 0, 'main', 8, 6); b.place('rug4', 0, 'main', 3, 3, 0); b.place('pic3', 0, 'main', 8, -1, 0);
  const glass = b.place('store5', 0, 'main', 8, 0, 0);
  b.coll(['c_xiaowu', 'c_router', 'c_oldticket', 'c_tower']); ['c_xiaowu', 'c_router', 'c_oldticket', 'c_tower'].forEach((k, i) => b.go({ t: 'casein', k, uid: glass, i }));
  b.place('bed1', 0, 'bed', 1, 1, 0); b.place('store1', 0, 'bed', 5, 0, 0); b.place('plant4', 0, 'bed', 6, 6);
  [['top2', 0], ['coat1', 0], ['bottom1', 0]].forEach(([k, c]) => b.go({ t: 'buyc', k, c }));
  b.go({ t: 'deco', room: 'main', floor: 5 }); b.go({ t: 'deco', room: 'main', paper: 4 });
  return { key: 'demoxiaowu00', name: '小吳鴨', avatar: 'xiaowu', picture: '', save: b.S, isle: { built: 0, fairToday: false } };
}

// 訪客簿的假資料（拜訪小島第二階段，2026-12-05）：作客時看到的、島主自己的（hostBook，給 ?preview&bookdemo 用：有長留言、被擋掉的網址、擦掉的）
const T = (d, h, m) => Date.parse(`2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+08:00`);
// vk：那位客人的島的代號（回訪用；有島才有，範例裡只有茱莉鴨、小吳鴨有島，其他人點了會說「島還沒蓋好」）
const VK = { 茱莉鴨: 'demojulie000', 小吳鴨: 'demoxiaowu00' };
const E = (id, at, name, avatar, msg, extra) => Object.assign({ id, at, day: new Date(at + 8 * 3600e3).toISOString().slice(0, 10), name, avatar, picture: '', msg, like: false, vk: VK[name] || '' }, extra || {});
const BOOKS = {
  demojulie000: { likes: 12, entries: [
    E('vd01', T(5, 9, 12), '店貓', 'cat', '沙發被我睡了一個窩，不好意思。', { like: true }),
    E('vd02', T(4, 21, 3), '雞塊', 'nugget', '展示櫃裡那把鑰匙到底開哪扇門？'),
    E('vd06', T(4, 18, 20), '小吳鴨', 'xiaowu', '書房的書牆借我拍了一張照。'),
    E('vd03', T(4, 15, 40), '浣熊大王', 'raccoon', '金蘿蔔借我看一下就好，真的。', { like: true }),
    E('vd04', T(3, 11, 8), '鼴鼠', 'mole', ''),
    E('vd05', T(2, 18, 30), '青江菜船長', 'captain', '碼頭的繩子綁得不錯，船長認證。') ] },
  demoxiaowu00: { likes: 3, entries: [
    E('vd13', T(5, 11, 40), '茱莉鴨', 'julie', '你家的榻榻米好好睡。'),
    E('vd11', T(5, 8, 2), '蘋果鴨', 'appleduck', '書比我家的蘋果還多。'),
    E('vd12', T(4, 13, 50), '坐洗部的狗', 'dog', '') ] },
};
const hostBook = { likes: 7, entries: [
  E('vh01', T(5, 10, 31), '茱莉鴨', 'julie', '你家的帳篷好像比我家的別墅還舒服，今天就先借住一晚，明天再搭船回去，拜託。', { like: true }),
  E('vh02', T(5, 9, 5), '浣熊大王', 'raccoon', '（這句被海風吹走了）'),
  E('vh03', T(4, 22, 18), '小吳鴨', 'xiaowu', '帶了兩本書來，放在門口的木箱上。'),
  E('vh04', T(4, 16, 0), '雞塊', 'nugget', '', { like: true }),
  E('vh05', T(3, 12, 45), '店貓', 'cat', '', { erased: 1 }) ] };
// 明信片的假資料（第三階段，給 ?preview&bookdemo 的信箱用）：原本 6 款都有一張、再加兩張節慶款、有長字、有被海風吹走的、有沒寫字的
const C = (id, at, name, avatar, design, msg) => ({ id, at, day: new Date(at + 8 * 3600e3).toISOString().slice(0, 10), name, avatar, picture: '', design, msg, vk: VK[name] || '' });
const hostCards = [
  C('cd01', T(5, 10, 40), '茱莉鴨', 'julie', 'julie', '你家的帳篷門口好適合睡午覺，下次帶吊床過來，順便把我的領結還我。'),
  C('cd02', T(5, 8, 15), '小吳鴨', 'xiaowu', 'night27', '昨天在 27 樓看夜景，想到你的島，寄一張給你。'),
  C('cd03', T(4, 20, 2), '浣熊大王', 'raccoon', 'fireworks', '（這句被海風吹走了）'),
  C('cd04', T(4, 9, 30), '店貓', 'cat', 'boat', ''),
  C('cd05', T(3, 6, 12), '雞塊', 'nugget', 'sunrise', '早安，日出很香，像剛炸好。'),
  C('cd06', T(2, 17, 45), '青江菜船長', 'captain', 'temple', '上山拜拜，求你家碼頭風平浪靜。'),
  C('cd07', Date.parse('2026-09-24T20:10:00+08:00'), '青江菜船長', 'captain', 'moon', '中秋快樂。月亮在煙後面，肉在盤子裡。'), C('cd08', Date.parse('2026-08-03T09:20:00+08:00'), '茱莉鴨', 'julie', 'typhoon', '') ];   // 節慶款（2026-12-26）：過了節日照樣看得到
const islands = [julie(), xiaowu()].map(d => ({ key: d.key, name: d.name, avatar: d.avatar, picture: d.picture, save: visitSave(d.save), worth: Math.round(X.worth(d.save)), isle: d.isle, book: BOOKS[d.key] }));
const out = path.join(__dirname, '../../assets/xiaodao/visit-demo.json');
fs.writeFileSync(out, JSON.stringify({ note: '拜訪小島的試玩假資料（tools/xiaodao/visit_demo.js 產生的），只給 ?preview 用', islands, hostBook, hostCards }));
islands.forEach(d => console.log(d.name, '房子', X.FAC.house.levels[X.level(d.save, 'house') - 1], '地', X.island(d.save).plots.length, '身價', d.worth, '存檔', JSON.stringify(d.save).length, '字'));
