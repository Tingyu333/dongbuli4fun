// 小島家具拆表讀寫層（2026-12-29）：
// 把原本全塞在 saves.data 的家具、地板壁紙選擇、佈置存檔拆成三張表：
//   - island_depot   （每人 1 列：倉庫家具疊加清單 + 總件數／總身價）
//   - island_rooms   （每間房 1 列：地板壁紙 + 擺著的家具 + 件數／身價／最大編號／有無衣櫃展示櫃／有無床）
//   - island_layouts （每套 1 列：5 格佈置 slot 0～4、樣品屋上一套 slot -1）
// saves.data 只留小島主檔（地塊、設施、載具、衣服、藏品、寵物、小人、deco、扭蛋數、小日記），saves.meta.split = 1 代表已拆。
// 未拆的舊存檔（沒有 split: 1）會在開島、操作或改到島主存檔時於同一筆 D1 batch 交易自動拆寫（熱更新，免停機）。
import { XiaodaoRules as R, XIAODAO_RULES_VER } from '../xiaodao.gen.js';

const ROOM_RE = /^[a-z0-9]{1,12}$/;
const UID_RE = /^u(\d{1,6})$/;

export const isSplitMeta = meta => Number(meta?.split) === 1;
export const tidyKeyOf = rev => (!XIAODAO_RULES_VER ? '' : `${XIAODAO_RULES_VER}:${Number(rev) || 0}`);
export const isTidyMeta = (meta, rev) => { const k = tidyKeyOf(rev); return Boolean(k && meta?.tidy === k); };

const parseJson = (text, fallback) => { try { return JSON.parse(text || '') ?? fallback; } catch { return fallback; } };

export function depotStats(items) {
  let furn_count = 0, furn_worth = 0;
  for (const t of items) {
    const f = R.FURN[t.key], q = Number(t.qty) || 0;
    if (!f || q <= 0) continue;
    furn_count += q;
    furn_worth += f.price * q;
  }
  return { furn_count, furn_worth };
}

export function roomStats(items) {
  let furn_count = 0, furn_worth = 0, max_uid = 0, has_holder = 0, has_bed = 0;
  for (const t of items) {
    const f = R.FURN[t.key];
    if (!f) continue;
    furn_count++;
    furn_worth += f.price;
    const m = UID_RE.exec(String(t.id));
    if (m) { const n = +m[1]; if (n > max_uid) max_uid = n; }
    if (R.HOLD[t.key]) has_holder = 1;
    if (R.sleepBed(t.key)) has_bed = 1;
  }
  return { furn_count, furn_worth, max_uid, has_holder, has_bed };
}

// 整份（或局部）存檔拆成四塊：core、depot、rooms、layouts
export function splitSave(save) {
  const coreItems = [], depot = [], rooms = new Map(), layouts = new Map();
  const roomOf = rid => {
    let r = rooms.get(rid);
    if (!r) rooms.set(rid, r = { floor: null, paper: null, items: [] });
    return r;
  };
  for (const t of (save && Array.isArray(save.items) ? save.items : [])) {
    if (!t || typeof t !== 'object') continue;
    if (t.key === '_maxu') continue;   // 局部載入時塞的防撞號標記，不進存檔
    if (R.FURN[t.key]) {
      if (t.in === 'depot') { depot.push(t); continue; }
      if (typeof t.in === 'string' && t.in.startsWith('room:')) { roomOf(t.in.slice(5)).items.push(t); continue; }
    }
    if (t.key === 'style' && typeof t.room === 'string' && ROOM_RE.test(t.room)) {
      const r = roomOf(t.room);
      r.floor = Number(t.floor) || 0;
      r.paper = Number(t.paper) || 0;
      continue;
    }
    if (t.key === 'layout' && typeof t.room === 'string' && ROOM_RE.test(t.room) && Number.isInteger(t.slot)) {
      layouts.set(`${t.room}:${t.slot}`, {
        room: t.room, slot: t.slot, name: String(t.name || ''),
        floor: Number(t.floor) || 0, paper: Number(t.paper) || 0,
        list: Array.isArray(t.list) ? t.list : [], saved_at: Number(t.t) || 0,
      });
      continue;
    }
    if (t.key === 'layback' && typeof t.room === 'string' && ROOM_RE.test(t.room)) {
      layouts.set(`${t.room}:-1`, {
        room: t.room, slot: -1, name: '',
        floor: Number(t.floor) || 0, paper: Number(t.paper) || 0,
        list: Array.isArray(t.list) ? t.list : [], saved_at: Number(t.t) || 0,
      });
      continue;
    }
    coreItems.push(t);
  }
  return { core: { v: 1, items: coreItems }, depot, rooms, layouts };
}

export function roomRowToItems(row) {
  const items = parseJson(row.items, []);
  if (row.floor != null && row.paper != null) {
    items.push({ id: 'style-' + row.room, key: 'style', room: row.room, floor: row.floor, paper: row.paper });
  }
  return items;
}

export function roomEntryToItems(rid, entry) {
  const items = entry.items.slice();
  if (entry.floor != null && entry.paper != null) {
    items.push({ id: 'style-' + rid, key: 'style', room: rid, floor: entry.floor, paper: entry.paper });
  }
  return items;
}

export function layoutRowToItem(row) {
  const list = parseJson(row.list, []);
  if (row.slot === -1) {
    const o = { id: 'layback-' + row.room, key: 'layback', room: row.room, floor: row.floor, paper: row.paper, list };
    if (row.saved_at > 0) o.t = row.saved_at;
    return o;
  }
  const o = { id: 'lay-' + row.room + '-' + row.slot, key: 'layout', room: row.room, slot: row.slot, name: row.name, floor: row.floor, paper: row.paper, list };
  if (row.saved_at > 0) o.t = row.saved_at;
  return o;
}

export function layoutEntryToItem(e) {
  if (e.slot === -1) {
    const o = { id: 'layback-' + e.room, key: 'layback', room: e.room, floor: e.floor, paper: e.paper, list: e.list };
    if (e.saved_at > 0) o.t = e.saved_at;
    return o;
  }
  const o = { id: 'lay-' + e.room + '-' + e.slot, key: 'layout', room: e.room, slot: e.slot, name: e.name, floor: e.floor, paper: e.paper, list: e.list };
  if (e.saved_at > 0) o.t = e.saved_at;
  return o;
}

// 把從三張表撈出來的列，拼回給 XiaodaoRules 或舊網頁用的 { v: 1, items: [...] }
export function assembleSave({ core, depotRow = null, roomRows = [], layoutRows = [], extraMaxUid = 0 }) {
  const items = (core && Array.isArray(core.items) ? core.items : []).slice();
  if (depotRow && depotRow.items != null) {
    for (const t of parseJson(depotRow.items, [])) items.push(t);
  }
  for (const r of roomRows) {
    for (const t of roomRowToItems(r)) items.push(t);
  }
  for (const l of layoutRows) items.push(layoutRowToItem(l));
  if (extraMaxUid > 0) items.push({ id: 'u' + extraMaxUid, key: '_maxu' });
  return { v: 1, items };
}

// 從撈出來的 D1 列建立「修改前快照」，方便後面比對只寫有變動的列
export function snapshotFromRows({ depotRow = null, roomRows = [], layoutRows = [] }) {
  const depot = depotRow && depotRow.items != null ? parseJson(depotRow.items, []) : null;
  const rooms = new Map();
  for (const r of roomRows) {
    rooms.set(r.room, {
      floor: r.floor ?? null,
      paper: r.paper ?? null,
      items: parseJson(r.items, []),
      raw: `${r.floor ?? ''}|${r.paper ?? ''}|${r.items}`,
    });
  }
  const layouts = new Map();
  for (const l of layoutRows) {
    layouts.set(`${l.room}:${l.slot}`, {
      room: l.room, slot: l.slot, name: l.name, floor: l.floor, paper: l.paper,
      list: parseJson(l.list, []), saved_at: l.saved_at,
      raw: `${l.name}|${l.floor}|${l.paper}|${l.saved_at}|${l.list}`,
    });
  }
  return { depotRaw: depotRow && depotRow.items != null ? depotRow.items : null, depot, rooms, layouts };
}

// 分析 islandAct 這批動作最少要讀哪些表／房間／佈置
export function planActs(acts) {
  const plan = {
    needDepot: false,
    needAllRooms: false,
    needHolders: false,
    needMaxUid: false,
    checkFurnCap: false,
    roomIds: new Set(),
    findItemIds: new Set(),
    layoutKeys: new Map(),   // "room:slot" -> { room, slot }
  };
  if (!Array.isArray(acts)) return plan;
  const addRoom = r => { const s = String(r || ''); if (ROOM_RE.test(s)) plan.roomIds.add(s); };
  const addLay = (r, slot) => {
    const rid = String(r || ''), sl = Math.floor(Number(slot));
    if (ROOM_RE.test(rid) && Number.isInteger(sl) && sl >= -1 && sl < 10) plan.layoutKeys.set(`${rid}:${sl}`, { room: rid, slot: sl });
  };
  for (const a of acts) {
    if (!a || typeof a !== 'object' || typeof a.t !== 'string') continue;
    const t = a.t;
    if (t === 'rent') continue;
    // 除了純收租以外，apply() 都會跑 fixHolds()，所以要把有衣櫃／展示櫃的房間一起載進來
    plan.needHolders = true;
    if (t === 'build' && String(a.k || '') === 'house') { plan.needAllRooms = true; plan.needDepot = true; }
    else if (t === 'buyf') { plan.needDepot = true; plan.checkFurnCap = true; }
    else if (t === 'sellf') { plan.needDepot = true; }
    else if (t === 'place') { plan.needDepot = true; plan.needMaxUid = true; addRoom(a.room); }
    else if (t === 'move') {
      addRoom(a.room);
      if (a.from && ROOM_RE.test(String(a.from))) addRoom(a.from);
      else if (UID_RE.test(String(a.id || ''))) plan.findItemIds.add(String(a.id));
    }
    else if (t === 'gmove' || t === 'deco') { addRoom(a.room); }
    else if (t === 'stow') {
      plan.needDepot = true;
      if (a.from && ROOM_RE.test(String(a.from))) addRoom(a.from);
      else if (UID_RE.test(String(a.id || ''))) plan.findItemIds.add(String(a.id));
    }
    else if (t === 'clear') { plan.needDepot = true; addRoom(a.room); }
    else if (t === 'laysave') { addRoom(a.room); addLay(a.room, a.slot); }
    else if (t === 'layname' || t === 'laydel') { addLay(a.room, a.slot); }
    else if (t === 'layload') { plan.needDepot = true; plan.needMaxUid = true; addRoom(a.room); addLay(a.room, a.slot); }
    else if (t === 'layback') { plan.needDepot = true; plan.needMaxUid = true; addRoom(a.room); addLay(a.room, -1); }
  }
  return plan;
}

// 依 plan 產生最少查詢的 D1 SQL（放進 loadPlayer 的同一個 batch）
export function buildRoomsQuery(db, lineId, plan) {
  if (plan.needAllRooms) return db.prepare('SELECT * FROM island_rooms WHERE line_id = ? ORDER BY room').bind(lineId);
  const conds = [], args = [lineId];
  if (plan.needHolders) conds.push('has_holder = 1');
  if (plan.roomIds.size) {
    const rs = [...plan.roomIds];
    conds.push(`room IN (${rs.map(() => '?').join(', ')})`);
    args.push(...rs);
  }
  if (plan.findItemIds.size) {
    for (const id of plan.findItemIds) {
      conds.push('instr(items, ?) > 0');
      args.push(`"id":"${id}"`);
    }
  }
  if (!conds.length) return null;
  return db.prepare(`SELECT * FROM island_rooms WHERE line_id = ? AND (${conds.join(' OR ')}) ORDER BY room`).bind(...args);
}

export function buildLayoutsQuery(db, lineId, plan) {
  if (!plan.layoutKeys.size) return null;
  const pairs = [...plan.layoutKeys.values()];
  const conds = pairs.map(() => '(room = ? AND slot = ?)').join(' OR ');
  const args = [lineId, ...pairs.flatMap(p => [p.room, p.slot])];
  return db.prepare(`SELECT * FROM island_layouts WHERE line_id = ? AND (${conds}) ORDER BY room, slot`).bind(...args);
}

export const roomSummarySql = (db, lineId) => db.prepare(
  'SELECT coalesce(sum(furn_count), 0) AS cnt, coalesce(sum(furn_worth), 0) AS worth, coalesce(max(max_uid), 0) AS max_uid FROM island_rooms WHERE line_id = ?'
).bind(lineId);

export const depotSql = (db, lineId, withItems) => db.prepare(
  withItems ? 'SELECT items, furn_count, furn_worth FROM island_depot WHERE line_id = ?' : 'SELECT furn_count, furn_worth FROM island_depot WHERE line_id = ?'
).bind(lineId);

export const fullLoadSqls = (db, lineId) => [
  db.prepare('SELECT items, furn_count, furn_worth FROM island_depot WHERE line_id = ?').bind(lineId),
  db.prepare('SELECT * FROM island_rooms WHERE line_id = ? ORDER BY room').bind(lineId),
  db.prepare('SELECT * FROM island_layouts WHERE line_id = ? ORDER BY room, slot').bind(lineId),
];

const upsertDepotSql = (db, lineId, items, now) => {
  const st = depotStats(items), raw = JSON.stringify(items);
  return db.prepare(
    'INSERT INTO island_depot (line_id, items, furn_count, furn_worth, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (line_id) DO UPDATE SET items = excluded.items, furn_count = excluded.furn_count, furn_worth = excluded.furn_worth, updated_at = excluded.updated_at'
  ).bind(lineId, raw, st.furn_count, st.furn_worth, now);
};

const upsertRoomSql = (db, lineId, rid, r, now) => {
  const st = roomStats(r.items), raw = JSON.stringify(r.items);
  return db.prepare(
    'INSERT INTO island_rooms (line_id, room, floor, paper, items, furn_count, furn_worth, max_uid, has_holder, has_bed, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (line_id, room) DO UPDATE SET floor = excluded.floor, paper = excluded.paper, items = excluded.items, furn_count = excluded.furn_count, furn_worth = excluded.furn_worth, max_uid = excluded.max_uid, has_holder = excluded.has_holder, has_bed = excluded.has_bed, updated_at = excluded.updated_at'
  ).bind(lineId, rid, r.floor, r.paper, raw, st.furn_count, st.furn_worth, st.max_uid, st.has_holder, st.has_bed, now);
};

const upsertLayoutSql = (db, lineId, e, now) => db.prepare(
  'INSERT INTO island_layouts (line_id, room, slot, name, floor, paper, list, saved_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (line_id, room, slot) DO UPDATE SET name = excluded.name, floor = excluded.floor, paper = excluded.paper, list = excluded.list, saved_at = excluded.saved_at, updated_at = excluded.updated_at'
).bind(lineId, e.room, e.slot, e.name, e.floor, e.paper, JSON.stringify(e.list), e.saved_at, now);

// 比對修改前後，只產生「真的有改動」的 SQL（以及給前端 slim 模式的 patch）
export function diffSplit(db, lineId, before, after, now, { forceAll = false, depotLoaded = false } = {}) {
  const sql = [];
  const patch = { core: after.core.items };
  let roomsChanged = null, layoutsChanged = null;

  // 1. 家具倉庫
  const afterDepotRaw = JSON.stringify(after.depot);
  if (forceAll) {
    if (after.depot.length || before?.depotRaw != null) {
      sql.push(upsertDepotSql(db, lineId, after.depot, now));
      patch.depot = after.depot;
    }
  } else if (depotLoaded && afterDepotRaw !== (before?.depotRaw ?? '[]')) {
    sql.push(upsertDepotSql(db, lineId, after.depot, now));
    patch.depot = after.depot;
  }

  // 2. 各房間擺設與地板壁紙
  const roomIds = new Set([...(before?.rooms?.keys() || []), ...after.rooms.keys()]);
  for (const rid of roomIds) {
    const b = before?.rooms?.get(rid), a = after.rooms.get(rid);
    const aEmpty = !a || (a.items.length === 0 && a.floor == null && a.paper == null);
    if (aEmpty) {
      if (b) {
        sql.push(db.prepare('DELETE FROM island_rooms WHERE line_id = ? AND room = ?').bind(lineId, rid));
        (roomsChanged ||= {})[rid] = [];
      }
      continue;
    }
    const aRaw = `${a.floor ?? ''}|${a.paper ?? ''}|${JSON.stringify(a.items)}`;
    if (forceAll || !b || aRaw !== b.raw) {
      sql.push(upsertRoomSql(db, lineId, rid, a, now));
      (roomsChanged ||= {})[rid] = roomEntryToItems(rid, a);
    }
  }
  if (roomsChanged) patch.rooms = roomsChanged;

  // 3. 佈置存檔
  const layKeys = new Set([...(before?.layouts?.keys() || []), ...after.layouts.keys()]);
  for (const k of layKeys) {
    const b = before?.layouts?.get(k), a = after.layouts.get(k);
    if (!a) {
      if (b) {
        sql.push(db.prepare('DELETE FROM island_layouts WHERE line_id = ? AND room = ? AND slot = ?').bind(lineId, b.room, b.slot));
        (layoutsChanged ||= {})[k] = null;
      }
      continue;
    }
    const aRaw = `${a.name}|${a.floor}|${a.paper}|${a.saved_at}|${JSON.stringify(a.list)}`;
    if (forceAll || !b || aRaw !== b.raw) {
      sql.push(upsertLayoutSql(db, lineId, a, now));
      (layoutsChanged ||= {})[k] = layoutEntryToItem(a);
    }
  }
  if (layoutsChanged) patch.layouts = layoutsChanged;

  return { sql, patch };
}

// 計算「沒載進記憶體」的那幾間房＋倉庫的家具總身價（補回 writeIsland 的 meta.worth）
export function calcUnloadedWorth({ roomsSum, depotSummary, loadedRooms = [], depotLoaded = false }) {
  const loadedRoomWorth = loadedRooms.reduce((n, r) => n + (Number(r.furn_worth) || 0), 0);
  const unloadedRoomsWorth = Math.max(0, (Number(roomsSum?.worth) || 0) - loadedRoomWorth);
  const unloadedDepotWorth = depotLoaded ? 0 : (Number(depotSummary?.furn_worth) || 0);
  return unloadedRoomsWorth + unloadedDepotWorth;
}
