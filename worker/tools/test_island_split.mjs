#!/usr/bin/env node
// 小島家具拆表（0016）與第二階段局部同步（slim: 1）的專項測試（2026-12-29）：
//   1. 免停機熱搬遷（開島、操作、蓋章、前夫偷租、8 支手機同時開未拆表的舊島）
//   2. D1 讀寫量審計（確認局部操作真的只碰動到的表與列、作客不碰倉庫與佈置）
//   3. 跨房不變量（衣櫃／展示櫃 fixHolds、max_uid 防撞號、1400 件總上限、超過 54 萬字大佈置不爆）
//   4. 前端 applyPatch 局部合併（連續 500 步隨機動作，每一步跟資料庫四張表重組的結果一字不差）
//
// 用法：cd worker && node tools/test_island_split.mjs data/dongbuli-export-20261215-0933.json data/import.sql
import { createRequire } from 'node:module';
import { clock, db, env, askNew, diff } from './harness.mjs';
import { Utilities } from '../src/d1/host.js';
import { assembleSave } from '../src/d1/island_store.js';

const R = createRequire(import.meta.url)('../../assets/xiaodao-rules.js');
R.setHouseMax(8);
const fails = [];
const ok = (name, cond, more = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${more ? '：' + more : ''}`); if (!cond) fails.push(name); };
const keyOf = id => Utilities.computeHmacSha256Signature(id, 'dongbuli-player-key').map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 12);
const normSave = s => ({ v: 1, items: (s.items || []).slice().sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? ''))) });

function fullFromDb(lineId) {
  const row = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(lineId);
  const m = JSON.parse(row.meta || '{}');
  if (Number(m.split) !== 1) return JSON.parse(row.data);
  const dep = db.prepare('SELECT items, furn_count, furn_worth FROM island_depot WHERE line_id = ?').get(lineId) || null;
  const rms = db.prepare('SELECT * FROM island_rooms WHERE line_id = ? ORDER BY room').all(lineId);
  const lays = db.prepare('SELECT * FROM island_layouts WHERE line_id = ? ORDER BY room, slot').all(lineId);
  return assembleSave({ core: JSON.parse(row.data), depotRow: dep, roomRows: rms, layoutRows: lays });
}

// 跟 xiaodao.html 一模一樣的 applyPatch
function applyPatch(cur, p) {
  const hasDepot = Object.prototype.hasOwnProperty.call(p, 'depot');
  const rooms = p.rooms || null, lays = p.layouts || null;
  const keep = cur.items.filter(t => {
    if (R.FURN[t.key]) {
      if (t.in === 'depot') return !hasDepot;
      if (typeof t.in === 'string' && t.in.indexOf('room:') === 0) return !(rooms && Object.prototype.hasOwnProperty.call(rooms, t.in.slice(5)));
    }
    if (t.key === 'style') return !(rooms && Object.prototype.hasOwnProperty.call(rooms, t.room));
    if (t.key === 'layout') return !(lays && Object.prototype.hasOwnProperty.call(lays, t.room + ':' + t.slot));
    if (t.key === 'layback') return !(lays && Object.prototype.hasOwnProperty.call(lays, t.room + ':-1'));
    return false;
  });
  const add = (p.core || []).slice();
  if (hasDepot) (p.depot || []).forEach(t => add.push(t));
  if (rooms) Object.keys(rooms).forEach(rid => { (rooms[rid] || []).forEach(t => add.push(t)); });
  if (lays) Object.keys(lays).forEach(k => { if (lays[k]) add.push(lays[k]); });
  return R.trust({ v: 1, items: add.concat(keep) });
}

// 監聽 D1 查詢，統計每次請求碰了哪些表
const logSql = [];
const origPrepare = env.DB.prepare.bind(env.DB);
const origBatch = env.DB.batch.bind(env.DB);
let traceOn = false;
env.DB.prepare = sql => {
  const st = origPrepare(sql);
  const wrap = s => ({
    bind: (...a) => wrap(s.bind(...a)),
    exec: () => { if (traceOn) logSql.push(sql); return s.exec(); },
    all: () => { if (traceOn) logSql.push(sql); return s.all(); },
    first: () => { if (traceOn) logSql.push(sql); return s.first(); },
    run: () => { if (traceOn) logSql.push(sql); return s.run(); },
  });
  return wrap(st);
};
env.DB.batch = list => origBatch(list);
const trace = async fn => { logSql.length = 0; traceOn = true; try { return await fn(); } finally { traceOn = false; } };

// 挑出幾位有家具的舊存檔玩家
const people = db.prepare(`
  SELECT p.line_id, min(s.session) AS session, length(sv.data) AS sz
  FROM players p
  JOIN sessions s ON s.line_id = p.line_id
  JOIN saves sv ON sv.line_id = p.line_id AND sv.game = 'xiaodao'
  GROUP BY p.line_id ORDER BY sz DESC
`).all().map(p => ({ ...p, key: keyOf(p.line_id) }));

people.forEach(p => { db.prepare('UPDATE players SET money = 500000000 WHERE line_id = ?').run(p.line_id); });
const [pBig, pAct, pStamp, pSteal, pGuest] = people;

// 確保測試名單開通
db.prepare("INSERT INTO kv VALUES ('VISIT_TESTERS', ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(people.slice(0, 6).map(p => p.key).join(','), clock.now);
db.prepare("INSERT INTO perks (created_at, id, line_id, perk, key) VALUES (?, 'split-exkey', ?, 'exkey', ?)").run(clock.now - 864e5, pGuest.line_id, pGuest.key);

// ===== 1. 免停機熱搬遷 =====
{
  const beforeRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pBig.line_id);
  const beforeClean = R.clean(JSON.parse(beforeRow.data));
  const rs = await Promise.all(Array.from({ length: 8 }, () => askNew({ type: 'islandLoad', session: pBig.session })));
  const afterRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pBig.line_id);
  const afterMeta = JSON.parse(afterRow.meta);
  const reassembled = fullFromDb(pBig.line_id);
  ok('熱搬遷：8 支手機同時開未拆表的舊島，全部成功且只拆一次',
    rs.every(r => r.result === 'success') && afterMeta.split === 1 && afterRow.rev === beforeRow.rev && afterRow.data.length < beforeRow.data.length,
    `主檔 ${beforeRow.data.length} → ${afterRow.data.length} 字`);
  ok('熱搬遷：開島拆表後重組跟原本一字不差',
    diff(normSave(beforeClean), normSave(reassembled)).length === 0 && afterMeta.worth === R.worth(beforeClean));
}
{
  // 未拆表的舊島直接打 islandAct（沒先 islandLoad）
  const beforeRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pAct.line_id);
  const r = await askNew({ type: 'islandAct', session: pAct.session, rev: beforeRow.rev, slim: 1, acts: [{ t: 'buyf', k: 'table4', c: 0 }] });
  const afterRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pAct.line_id);
  ok('熱搬遷：未拆表舊島直接打 islandAct（帶 slim: 1）自動拆表並回完整存檔',
    r.result === 'success' && JSON.parse(afterRow.meta).split === 1 && Boolean(r.save));
}
{
  // 未拆表的舊島被朋友蓋章 → 自動拆表且家具零遺失
  const beforeRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pStamp.line_id);
  const beforeFurn = R.furnCount(R.clean(JSON.parse(beforeRow.data)));
  const r = await askNew({ type: 'visitStamp', session: pGuest.session, key: pStamp.key, msg: '熱更新蓋章測試' });
  const afterRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pStamp.line_id);
  const afterFurn = R.furnCount(fullFromDb(pStamp.line_id));
  ok('熱搬遷：未拆表舊島被朋友蓋章，自動拆表且家具一件沒少',
    r.result === 'success' && JSON.parse(afterRow.meta).split === 1 && beforeFurn === afterFurn,
    `家具 ${afterFurn} 件`);
}
{
  // 未拆表的舊島被前夫偷租 → 自動拆表且身價不變
  const beforeRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pSteal.line_id);
  const beforeWorth = R.worth(R.clean(JSON.parse(beforeRow.data)));
  db.prepare("UPDATE saves SET meta = json_set(meta, '$.rent.house.bank', 50000.0, '$.rent.house.at', ?) WHERE game = 'xiaodao' AND line_id = ?").run(clock.now, pSteal.line_id);
  const r = await askNew({ type: 'islandSteal', session: pGuest.session, key: pSteal.key });
  const afterRow = db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(pSteal.line_id);
  ok('熱搬遷：未拆表舊島被前夫偷租，自動拆表且身價精準',
    r.result === 'success' && r.amount > 0 && JSON.parse(afterRow.meta).split === 1 && JSON.parse(afterRow.meta).worth === beforeWorth,
    `偷走 $${r.amount}、身價 $${beforeWorth}`);
}

// ===== 2. 準備一座多房、有衣櫃＋衣服、展示櫃＋藏品、多套佈置的已拆表島 =====
const host = pBig;
let loadRes = await askNew({ type: 'islandLoad', session: host.session });
let S = R.clean(loadRes.save), rev = loadRes.rev;

const doSlim = async acts => {
  const r = await askNew({ type: 'islandAct', session: host.session, rev, slim: 1, acts });
  if (r.result === 'success' && !(r.stop >= 0)) {
    rev = r.rev;
    S = r.save ? R.clean(r.save) : applyPatch(S, r.patch);
  }
  return r;
};

// 確認家至少升到伍（6 間房），買一個衣櫃放 bed、一個展示櫃放 study，塞衣服與藏品
const needPlots = () => {
  while (R.level(S, 'house') < 5) {
    const info = R.facInfo(S, 'house');
    if (info.ok) return { t: 'build', k: 'house' };
    const W = R.world(), own = new Set(R.island(S).plots);
    let p = -1;
    for (let i = 0; i < W.P; i++) if (!own.has(i) && R.plotInfo(S, i).ok) { p = i; break; }
    if (p < 0) return null;
    return { t: 'plot', p };
  }
  return null;
};
for (let step = 0; step < 30; step++) {
  const a = needPlots(); if (!a) break;
  const r = await doSlim([a]); if (r.result !== 'success') break;
}

// 清空 bed、study、main 並找合法位子放衣櫃(store1)、展示櫃(store5)、靠背椅(table4)
await doSlim([{ t: 'clear', room: 'bed' }, { t: 'clear', room: 'study' }, { t: 'clear', room: 'main' }]);
await doSlim([
  { t: 'buyf', k: 'store1', c: 0 }, { t: 'buyf', k: 'store5', c: 0 },
  { t: 'buyf', k: 'table4', c: 0 }, { t: 'buyf', k: 'table4', c: 0 },
]);
const findSpot = (rid, k) => {
  const rm = R.roomOf(S, rid);
  for (let y = 0; y < rm.h; y++) for (let x = 0; x < rm.w; x++) {
    const chk = R.canPlace(S, rid, k, x, y, 0);
    if (chk.ok) return { x, y, rot: chk.rot };
  }
  throw new Error(`找不到位子放 ${k} 在 ${rid}`);
};
const spWr = findSpot('bed', 'store1'), spCase = findSpot('study', 'store5'), spCh = findSpot('main', 'table4');
await doSlim([
  { t: 'place', k: 'store1', c: 0, room: 'bed', ...spWr },
  { t: 'place', k: 'store5', c: 0, room: 'study', ...spCase },
  { t: 'place', k: 'table4', c: 0, room: 'main', ...spCh },
]);
const wrId = S.items.find(t => t.key === 'store1' && t.in === 'room:bed')?.id;
const caseId = S.items.find(t => t.key === 'store5' && t.in === 'room:study')?.id;
const chairId = S.items.find(t => t.key === 'table4' && t.in === 'room:main')?.id;
await doSlim([{ t: 'buyc', k: 'top1', c: 0 }, { t: 'gacha', n: 1 }]);
const anyColl = S.items.find(t => R.COLL[t.key] && t.in === 'depot')?.key;
if (anyColl && caseId) await doSlim([{ t: 'casein', k: anyColl, uid: caseId, i: 0 }]);
await doSlim([{ t: 'laysave', room: 'main', slot: 0, name: '測試佈置' }]);
// 先收一次租（消化第一次收租日記），再挪一次確認 tidy 有效
await doSlim([{ t: 'rent', k: 'house' }]);
const spCh2 = findSpot('main', 'table4');
await doSlim([{ t: 'move', id: chairId, from: 'main', room: 'main', ...spCh2 }]);

// ===== 3. D1 讀寫量審計 =====
{
  const hasWrite = tbl => logSql.some(s => new RegExp(`^(INSERT|UPDATE|DELETE)\\s+(INTO\\s+|FROM\\s+)?${tbl}\\b`, 'i').test(s.trim()));
  const countWrite = tbl => logSql.filter(s => new RegExp(`^(INSERT|UPDATE|DELETE)\\s+(INTO\\s+|FROM\\s+)?${tbl}\\b`, 'i').test(s.trim())).length;
  const hasRead = (tbl, re) => logSql.some(s => new RegExp(`^SELECT\\b.*\\bFROM\\s+${tbl}\\b`, 'i').test(s.trim()) && (!re || re.test(s)));

  // 3a. 純收租：不寫任何家具三表、不讀佈置、不讀房間明細
  const rRent = await trace(() => doSlim([{ t: 'rent', k: 'house' }]));
  ok('D1 審計・純收租（slim）：0 寫家具三表、不讀佈置、不讀倉庫內容',
    rRent.result === 'success' && !rRent.save && Boolean(rRent.patch)
    && !hasWrite('island_depot') && !hasWrite('island_rooms') && !hasWrite('island_layouts')
    && !hasRead('island_layouts') && !hasRead('island_depot', /\bitems\b/));

  // 3b. 同房移動家具（附 from）：只寫 1 列 island_rooms、不寫 depot/layouts、不讀 layouts
  const spCh3 = findSpot('main', 'table4');
  const rMove = await trace(() => doSlim([{ t: 'move', id: chairId, from: 'main', room: 'main', ...spCh3 }]));
  ok('D1 審計・移動家具（slim）：只寫 1 列房間、0 寫倉庫與佈置、不讀佈置',
    rMove.result === 'success' && !rMove.save && Boolean(rMove.patch?.rooms?.main) && !rMove.patch.depot
    && countWrite('island_rooms') === 1 && !hasWrite('island_depot') && !hasWrite('island_layouts') && !hasRead('island_layouts'));

  // 3c. 買家具：只寫 1 列 island_depot、0 寫房間與佈置、不讀佈置
  const rBuy = await trace(() => doSlim([{ t: 'buyf', k: 'table4', c: 0 }]));
  ok('D1 審計・買家具（slim）：只寫 1 列倉庫、0 寫房間與佈置',
    rBuy.result === 'success' && !rBuy.save && Boolean(rBuy.patch?.depot)
    && countWrite('island_depot') === 1 && !hasWrite('island_rooms') && !hasWrite('island_layouts') && !hasRead('island_layouts'));

  // 3d. 改佈置名：只寫 1 列 island_layouts、0 寫房間與倉庫
  const rLay = await trace(() => doSlim([{ t: 'layname', room: 'main', slot: 0, name: '新名字' }]));
  ok('D1 審計・改佈置名（slim）：只寫 1 列佈置、0 寫房間與倉庫',
    rLay.result === 'success' && !rLay.save && countWrite('island_layouts') === 1 && !hasWrite('island_rooms') && !hasWrite('island_depot'));

  // 3e. 套用整套佈置：不管房間換幾件，最多只寫 1 列房間＋1 列倉庫
  const rLoadLay = await trace(() => doSlim([{ t: 'layload', room: 'main', slot: 0 }]));
  ok('D1 審計・套用整套佈置（slim）：只寫房間 1 列（＋倉庫最多 1 列）、0 寫佈置',
    rLoadLay.result === 'success' && !rLoadLay.save && countWrite('island_rooms') <= 1 && countWrite('island_depot') <= 1 && !hasWrite('island_layouts'));

  // 3f. 拜訪別人的島：完全不讀對方的倉庫與佈置存檔
  const rVis = await trace(() => askNew({ type: 'islandVisit', session: pGuest.session, key: host.key }));
  ok('D1 審計・作客（islandVisit）：0 讀倉庫、0 讀佈置存檔',
    rVis.result === 'success' && !hasRead('island_depot') && !hasRead('island_layouts'));
}

// ===== 4. 跨房不變量 =====
{
  // 4a. 在 main 搬／收家具時，bed 的衣櫃衣服跟 study 的展示櫃藏品完好無缺
  const wrClothesBefore = S.items.filter(t => R.CLOTH[t.key] && t.in === 'wr:' + wrId).length;
  const caseItemsBefore = S.items.filter(t => R.COLL[t.key] && t.in === 'case:' + caseId).length;
  const spCh4 = findSpot('main', 'table4');
  await doSlim([{ t: 'place', k: 'table4', c: 0, room: 'main', ...spCh4 }]);
  const fullNow = fullFromDb(host.line_id);
  const wrClothesAfter = fullNow.items.filter(t => R.CLOTH[t.key] && t.in === 'wr:' + wrId).length;
  const caseItemsAfter = fullNow.items.filter(t => R.COLL[t.key] && t.in === 'case:' + caseId).length;
  ok('跨房不變量・在其他房動作不影響別間的衣櫃與展示櫃',
    wrClothesBefore > 0 && wrClothesBefore === wrClothesAfter && caseItemsBefore > 0 && caseItemsBefore === caseItemsAfter,
    `衣櫃 ${wrClothesAfter} 疊、展示櫃 ${caseItemsAfter} 件`);

  // 4b. max_uid 防撞號：其他房有高編號 u9999，在 main 放新家具必須拿到 u10000
  const studyRow = db.prepare("SELECT * FROM island_rooms WHERE line_id = ? AND room = 'study'").get(host.line_id);
  const studyItems = JSON.parse(studyRow.items);
  const spStudy = findSpot('study', 'table4');
  studyItems.push({ id: 'u9999', key: 'table4', c: 0, in: 'room:study', at: [spStudy.x, spStudy.y], rot: spStudy.rot });
  db.prepare("UPDATE island_rooms SET items = ?, furn_count = furn_count + 1, furn_worth = furn_worth + ?, max_uid = 9999 WHERE line_id = ? AND room = 'study'")
    .run(JSON.stringify(studyItems), R.FURN.table4.price, host.line_id);
  loadRes = await askNew({ type: 'islandLoad', session: host.session });
  S = R.clean(loadRes.save); rev = loadRes.rev;
  const spCh5 = findSpot('main', 'table4');
  const rUid = await doSlim([{ t: 'place', k: 'table4', c: 0, room: 'main', ...spCh5 }]);
  const placedMain = fullFromDb(host.line_id).items.filter(t => t.in === 'room:main');
  ok('跨房不變量・局部載入擺新家具不撞別間的 uN 編號',
    rUid.result === 'success' && placedMain.some(t => t.id === 'u10000'),
    `新編號 u10000 存在`);

  // 4c. 把 bed 的衣櫃收回倉庫 → 裡面衣服安全回倉庫、一件不少
  const totalCloth0 = R.clothCount(fullFromDb(host.line_id));
  const rStowWr = await doSlim([{ t: 'stow', id: wrId, from: 'bed' }]);
  const fullAfterWr = fullFromDb(host.line_id);
  ok('跨房不變量・收回衣櫃時衣服安全退回倉庫',
    rStowWr.result === 'success' && R.clothCount(fullAfterWr) === totalCloth0
    && !fullAfterWr.items.some(t => R.CLOTH[t.key] && t.in === 'wr:' + wrId));

  // 4d. 1400 件總上限：跨房＋倉庫塞到 1399 件，買第 1400 件成功、第 1401 件擋下
  const curCnt = R.furnCount(fullFromDb(host.line_id));
  const need = R.FURN_MAX - 1 - curCnt;
  if (need > 0) {
    const dep = db.prepare('SELECT items FROM island_depot WHERE line_id = ?').get(host.line_id);
    const arr = dep ? JSON.parse(dep.items) : [];
    arr.push({ id: 'd-rug1-0', key: 'rug1', c: 0, in: 'depot', qty: need });
    const tot = arr.reduce((a, b) => a + b.qty, 0), w = arr.reduce((a, b) => a + R.FURN[b.key].price * b.qty, 0);
    db.prepare('INSERT INTO island_depot (line_id, items, furn_count, furn_worth, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (line_id) DO UPDATE SET items = excluded.items, furn_count = excluded.furn_count, furn_worth = excluded.furn_worth').run(host.line_id, JSON.stringify(arr), tot, w, clock.now);
    loadRes = await askNew({ type: 'islandLoad', session: host.session }); S = R.clean(loadRes.save); rev = loadRes.rev;
  }
  const r1400 = await doSlim([{ t: 'buyf', k: 'table4', c: 0 }]);
  const r1401 = await doSlim([{ t: 'buyf', k: 'table4', c: 0 }]);
  ok('跨房不變量・1400 件家具總上限在拆表後依然精準擋下',
    r1400.result === 'success' && !(r1400.stop >= 0) && r1401.stop === 0 && /1400/.test(r1401.err || ''),
    `第 1400 件過、第 1401 件擋：「${r1401.err}」`);

  // 4e. 超過舊的 54 萬字上限（塞滿大量佈置存檔 > 60 萬字）：slim 操作照常過，不會報存檔太大
  const bigList = Array.from({ length: 120 }, (_, i) => ({ k: 'table4', c: 0, at: [i % 10, Math.floor(i / 10)], rot: 0, id: 'u' + (i + 1) }));
  const bigJson = JSON.stringify(bigList);
  for (let ri = 0; ri < 20; ri++) {
    for (let slot = 0; slot < 5; slot++) {
      db.prepare('INSERT INTO island_layouts (line_id, room, slot, name, floor, paper, list, saved_at, updated_at) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?) ON CONFLICT (line_id, room, slot) DO UPDATE SET list = excluded.list')
        .run(host.line_id, 'r' + ri, slot, '大佈置' + slot, bigJson, clock.now, clock.now);
    }
  }
  const fullSize = JSON.stringify(fullFromDb(host.line_id)).length;
  loadRes = await askNew({ type: 'islandLoad', session: host.session }); S = R.clean(loadRes.save); rev = loadRes.rev;
  const rBig = await doSlim([{ t: 'sellf', k: 'table4', c: 0 }]);
  ok('超大存檔突破舊 54 萬字上限：佈置塞滿照常操作不報錯',
    fullSize > 550000 && rBig.result === 'success' && !(rBig.stop >= 0) && !rBig.save && Boolean(rBig.patch),
    `總體積 ${fullSize.toLocaleString()} 字，主檔只有 ${db.prepare("SELECT length(data) n FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(host.line_id).n} 字`);

  // 清掉假的大佈置跟假塞的 rug1，順手重算 meta.worth 準備跑 500 步局部同步比對
  db.prepare("DELETE FROM island_layouts WHERE line_id = ? AND room LIKE 'r%'").run(host.line_id);
  const dep2 = db.prepare('SELECT items FROM island_depot WHERE line_id = ?').get(host.line_id);
  const arr2 = JSON.parse(dep2.items).filter(t => t.id !== 'd-rug1-0');
  const tot2 = arr2.reduce((a, b) => a + b.qty, 0), w2 = arr2.reduce((a, b) => a + R.FURN[b.key].price * b.qty, 0);
  db.prepare('UPDATE island_depot SET items = ?, furn_count = ?, furn_worth = ? WHERE line_id = ?').run(JSON.stringify(arr2), tot2, w2, host.line_id);
  const cleanWorth = R.worth(fullFromDb(host.line_id));
  db.prepare("UPDATE saves SET meta = json_set(meta, '$.worth', ?), earned = ? WHERE game = 'xiaodao' AND line_id = ?").run(cleanWorth, Math.round(cleanWorth), host.line_id);
  loadRes = await askNew({ type: 'islandLoad', session: host.session }); S = R.clean(loadRes.save); rev = loadRes.rev;
}

// ===== 5. 前端 applyPatch 連續 500 步隨機動作等價驗證 =====
{
  let seed = 20261229;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];
  const roomsOf = s => R.floorsOf(s).flatMap(f => f.rooms);
  let mismatch = -1, patchHits = 0, fullHits = 0, conflicts = 0;

  for (let i = 0; i < 500 && mismatch < 0; i++) {
    clock.now += 60000;
    const rs = roomsOf(S), rm = pick(rs);
    const depF = S.items.filter(t => R.FURN[t.key] && t.in === 'depot');
    const putF = S.items.filter(t => R.FURN[t.key] && t.in !== 'depot');
    const some = (arr, fn) => (arr.length ? fn(pick(arr)) : { t: 'rent', k: 'house' });

    const makeOne = () => pick([
      () => ({ t: 'buyf', k: pick(['table4', 'lamp1', 'rug1', 'store1', 'store5', 'bed1']), c: 0 }),
      () => some(depF, f => ({ t: 'sellf', k: f.key, c: f.c })),
      () => some(depF, f => ({ t: 'place', k: f.key, c: f.c, room: rm.id, x: int(0, rm.w - 1), y: int(0, rm.h - 1), rot: int(0, 3) })),
      () => some(putF, f => ({ t: 'move', id: f.id, ...(rnd() < 0.7 ? { from: f.in.slice(5) } : {}), room: pick(rs).id, x: int(0, rm.w - 1), y: int(0, rm.h - 1), rot: int(0, 3) })),
      () => some(putF, f => ({ t: 'stow', id: f.id, ...(rnd() < 0.7 ? { from: f.in.slice(5) } : {}) })),
      () => ({ t: 'clear', room: rm.id }),
      () => ({ t: 'deco', room: rm.id, [pick(['floor', 'paper'])]: int(0, 5) }),
      () => ({ t: 'laysave', room: rm.id, slot: int(0, 4), name: '套' + i }),
      () => ({ t: 'layname', room: rm.id, slot: int(0, 4), name: '改' + i }),
      () => ({ t: 'layload', room: rm.id, slot: int(0, 4) }),
      () => ({ t: 'laydel', room: rm.id, slot: int(0, 4) }),
      () => ({ t: 'buyc', k: 'top1', c: 0 }),
      () => ({ t: 'gacha', n: 1 }),
      () => ({ t: 'rent', k: 'house' }),
    ])();

    const batch = Array.from({ length: int(1, 3) }, makeOne);
    const badRev = rnd() < 0.04;
    const r = await askNew({ type: 'islandAct', session: host.session, rev: badRev ? rev + 9 : rev, slim: 1, acts: batch });
    if (r.result === 'conflict') {
      conflicts++;
      rev = r.rev; S = R.clean(r.save);
    } else if (r.result === 'success') {
      rev = r.rev;
      if (r.save) { fullHits++; S = R.clean(r.save); }
      else if (r.patch) { patchHits++; S = applyPatch(S, r.patch); }
      else { mismatch = i; break; }
    } else {
      mismatch = i; break;
    }
    const truth = fullFromDb(host.line_id);
    const d = diff(normSave(S), normSave(truth));
    if (d.length) {
      console.log(`✗ 第 ${i} 步局部同步偏掉：`, d.slice(0, 5));
      mismatch = i;
    }
    const dbMeta = JSON.parse(db.prepare("SELECT meta FROM saves WHERE game = 'xiaodao' AND line_id = ?").get(host.line_id).meta);
    if (dbMeta.worth !== R.worth(truth)) {
      console.log(`✗ 第 ${i} 步身價偏掉：meta=${dbMeta.worth} truth=${R.worth(truth)}`);
      mismatch = i;
    }
  }
  ok('第二階段局部同步（slim: 1）：連續 500 步與資料庫完整狀態＋身價 100% 一致',
    mismatch < 0 && patchHits > 100,
    `局部回傳 ${patchHits} 次、衝突回復 ${conflicts} 次、整包回傳 ${fullHits} 次`);
}

console.log(fails.length ? `\n沒過：${fails.join('、')}` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
