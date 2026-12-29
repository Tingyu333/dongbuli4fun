// 新後端：我的小島（2026-12-14，第八批；2026-12-29 家具拆成 island_depot／island_rooms／island_layouts 三張表）。
// 算法是 Code.gs 原本的函式和 XiaodaoRules.gs（xiaodao.gen.js），讀寫見 book.js、拆表見 island_store.js。
// 一次請求可能動到兩個人：客人蓋章會在島主的小日記寫一行，偷租會扣島主的金庫、加小偷的錢包。都在同一筆交易裡寫，
// 錢包看 players.rev、存檔看 saves.ver，哪一個被搶先改了就整個重來，所以不會只扣一邊。
// 舊存檔（saves.meta 還沒標 split: 1）會在開島、操作或改到島主存檔時於同一筆交易自動拆表（免停機熱更新）。
import { Sheet, run, loadPlayer } from './book.js';
import { rulesWith, toRow } from './host.js';
import { sessionUser } from './read.js';
import { XiaodaoRules as XR } from '../xiaodao.gen.js';
import {
  isSplitMeta, isTidyMeta, tidyKeyOf, splitSave, assembleSave, snapshotFromRows,
  planActs, buildRoomsQuery, buildLayoutsQuery, roomSummarySql, depotSql, fullLoadSqls,
  diffSplit, calcUnloadedWorth,
} from './island_store.js';

const R0 = rulesWith();
const keys = new Map();   // LINE 代號 → 玩家代號（算過的記著；同一個人永遠一樣）
const keyOf = id => { let k = keys.get(id); if (!k) keys.set(id, k = R0.playerKey(id)); return k; };
const SAVE_HEAD = ['created', 'line_id', 'game', 'rev', 'updated', 'data', 'meta', 'name', 'stage', 'earned'];
const sheetOf = { saves: r => new Sheet(SAVE_HEAD, r.map(toRow.saves)), visits: r => new Sheet(R0.VISIT_HEADERS, r.map(toRow.visits)), cards: r => new Sheet(R0.CARD_HEADERS, r.map(toRow.postcards)), steals: r => new Sheet(R0.STEAL_HEADERS, r.map(toRow.steals)) };
const unauthorized = { result: 'unauthorized' };
const keyIn = v => String(v ?? '').trim().toLowerCase();
const parseMeta = s => { try { return JSON.parse(s || '{}') || {}; } catch { return {}; } };

// 有島的人：{ 玩家代號: LINE 代號 }（只在後端用，不回給網頁）
const ownersSql = env => env.DB.prepare("SELECT line_id FROM saves WHERE game = 'xiaodao' ORDER BY rowid");
const indexOf = rows => Object.fromEntries(rows.map(r => [keyOf(r.line_id), r.line_id]));
const savesSql = (env, id) => env.DB.prepare("SELECT * FROM saves WHERE game IN ('xiaodao', 'gongdeyu') AND line_id = ?").bind(id);

// 從「修改後寫進 Saves 分頁的小島列」拆回三張表，並補回沒載入部分的身價與 split: 1 記號
function applySplitOnRow(db, row, ctx, now) {
  const newSave = JSON.parse(row.now[5]);
  const newMeta = parseMeta(row.now[6]);
  const after = splitSave(newSave);
  if (ctx.unloadedWorth > 0) {
    newMeta.worth = (Number(newMeta.worth) || 0) + ctx.unloadedWorth;
    row.now[9] = Math.round(newMeta.worth);
  }
  // 局部載入時如果沒把全部房間整理過，原本沒 tidy 也不要偷標 tidy
  if (ctx.partial && !ctx.wasTidy) delete newMeta.tidy;
  newMeta.split = 1;
  row.now[5] = JSON.stringify(after.core);
  row.now[6] = JSON.stringify(newMeta);
  return diffSplit(db, ctx.lineId, ctx.snap, after, now, {
    forceAll: !ctx.wasSplit,
    depotLoaded: ctx.depotLoaded,
  });
}

// ===== 開島（islandLoad）=====
export async function islandLoad(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const mine = keyOf(me), today = R0.wishDay();
  return run(env, async () => {
    const db = env.DB;
    const p = await loadPlayer(env, me, '', [
      ownersSql(env),
      savesSql(env, me),
      db.prepare('SELECT * FROM visits WHERE host = ?1 OR (guest = ?2 AND day = ?3) ORDER BY rowid').bind(mine, mine, today),
      db.prepare("SELECT * FROM postcards WHERE (host = ?1 AND (tossed = '' OR day = ?3)) OR (sender = ?2 AND day = ?3) ORDER BY rowid").bind(mine, mine, today),
      db.prepare('SELECT * FROM steals WHERE host = ?1 AND (day = ?2 OR id IN (SELECT id FROM steals WHERE host = ?1 ORDER BY created_at DESC LIMIT 20)) ORDER BY rowid').bind(mine, today),
      ...fullLoadSqls(db, me),
    ]);
    const [owners, saves, visits, cards, steals, depotRows, roomRows, layoutRows] = p.extra;
    const idx = indexOf(owners);
    const xRow = saves.find(r => r.game === 'xiaodao') || null;
    const xMeta = xRow ? parseMeta(xRow.meta) : null;
    const wasSplit = Boolean(xRow && isSplitMeta(xMeta));
    const displaySaves = saves.map(r => {
      if (r.game !== 'xiaodao' || !wasSplit) return r;
      const full = assembleSave({ core: JSON.parse(r.data), depotRow: depotRows[0] || null, roomRows, layoutRows });
      return { ...r, data: JSON.stringify(full) };
    });
    const savesSheet = sheetOf.saves(displaySaves);
    const extraSql = [];
    Object.assign(p.sheets, {
      Saves: savesSheet, Visits: sheetOf.visits(visits), Postcards: sheetOf.cards(cards),
      Steals: sheetOf.steals(steals), IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS),
    });
    p.over = { visitIndex: () => idx };
    p.more = () => extraSql;
    p._splitHook = out => {
      if (out?.result !== 'success') return;
      const now = Date.now();
      const sRow = savesSheet.rows.find(r => r.now[2] === 'xiaodao' && r.now[1] === me);
      if (!sRow) return;
      if (!sRow.was) {
        // 第一次開島：writeIsland 剛建的新列，直接標 split: 1
        const { sql } = applySplitOnRow(db, sRow, { lineId: me, wasSplit: false, snap: null, depotLoaded: true, unloadedWorth: 0, partial: false, wasTidy: true }, now);
        extraSql.push(...sql);
      } else if (!wasSplit) {
        // 舊玩家第一次上島：順手在同一筆交易裡自動拆表（不加 rev，避免別支手機誤判衝突）
        const cleaned = XR.clean(JSON.parse(xRow.data));
        const after = splitSave(cleaned);
        const m = parseMeta(xRow.meta);
        m.worth = XR.worth(cleaned);
        m.split = 1;
        const tk = tidyKeyOf(xRow.rev);
        if (tk) m.tidy = tk;
        sRow.now[5] = JSON.stringify(after.core);
        sRow.now[6] = JSON.stringify(m);
        sRow.now[9] = Math.round(m.worth);
        const { sql } = diffSplit(db, me, null, after, now, { forceAll: true, depotLoaded: true });
        extraSql.push(...sql);
      }
    };
    return p;
  }, { sessionUser: () => me }, (R, loaded) => {
    const out = R.islandLoad(input);
    loaded?._splitHook?.(out);
    return out;
  });
}

// ===== 拜訪簿、明信片、蓋章、前夫偷租 =====
async function loadSocial(env, me, host, { withHost = false, needBeds = false, id = '' } = {}) {
  const db = env.DB, mine = keyOf(me), today = R0.wishDay();
  const hostId = withHost && host !== mine ? indexOf((await ownersSql(env).all()).results)[host] : null;
  const hostExtra = hostId ? [
    savesSql(env, hostId),
    roomSummarySql(db, hostId),
    depotSql(db, hostId, false),
    db.prepare(`SELECT * FROM island_rooms WHERE line_id = ? AND (${needBeds ? 'has_holder = 1 OR has_bed = 1' : 'has_holder = 1'}) ORDER BY room`).bind(hostId),
  ] : [];
  const p = await loadPlayer(env, me, '', [
    ownersSql(env),
    savesSql(env, me),
    db.prepare('SELECT * FROM visits WHERE host = ?1 OR (guest = ?2 AND day = ?3) OR id = ?4 ORDER BY rowid').bind(host, mine, today, id),
    db.prepare("SELECT * FROM postcards WHERE (host = ?1 AND (tossed = '' OR day = ?3)) OR (sender = ?2 AND day = ?3) OR id = ?4 ORDER BY rowid").bind(host, mine, today, id),
    db.prepare('SELECT * FROM steals WHERE host = ?1 AND (day = ?2 OR id IN (SELECT id FROM steals WHERE host = ?1 ORDER BY created_at DESC LIMIT 20)) ORDER BY rowid').bind(host, today),
    ...hostExtra,
  ]);
  const [owners, saves, visits, cards, steals, hostSaves = [], hostSum = [], hostDep = [], hostRooms = []] = p.extra;
  const idx = indexOf(owners);
  let hostCtx = null;
  const displayHostSaves = hostSaves.map(r => {
    if (r.game !== 'xiaodao') return r;
    const m = parseMeta(r.meta);
    const wasSplit = isSplitMeta(m);
    if (!wasSplit) {
      hostCtx = { lineId: hostId, wasSplit: false, snap: null, depotLoaded: true, unloadedWorth: 0, partial: false, wasTidy: isTidyMeta(m, r.rev) };
      return r;
    }
    const assembled = assembleSave({ core: JSON.parse(r.data), roomRows: hostRooms });
    hostCtx = {
      lineId: hostId, wasSplit: true, snap: snapshotFromRows({ roomRows: hostRooms }), depotLoaded: false,
      unloadedWorth: calcUnloadedWorth({ roomsSum: hostSum[0], depotSummary: hostDep[0], loadedRooms: hostRooms, depotLoaded: false }),
      partial: true, wasTidy: isTidyMeta(m, r.rev),
    };
    return { ...r, data: JSON.stringify(assembled) };
  });
  const savesSheet = sheetOf.saves(saves.concat(displayHostSaves));
  const origHostRow = hostId ? savesSheet.rows.find(r => r.now[2] === 'xiaodao' && r.now[1] === hostId) : null;
  const origSnap = origHostRow ? [origHostRow.now[5], origHostRow.now[6], origHostRow.now[3], origHostRow.now[4]] : null;
  const extraSql = [];
  Object.assign(p.sheets, {
    Saves: savesSheet, Visits: sheetOf.visits(visits), Postcards: sheetOf.cards(cards),
    Steals: sheetOf.steals(steals), IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS),
  });
  p.over = { visitIndex: () => idx };
  p.more = () => extraSql;
  p._splitHook = () => {
    if (!origHostRow || !hostCtx) return;
    const touched = origHostRow.now[5] !== origSnap[0] || origHostRow.now[6] !== origSnap[1] || origHostRow.now[3] !== origSnap[2] || origHostRow.now[4] !== origSnap[3];
    if (!touched) return;
    const { sql } = applySplitOnRow(db, origHostRow, hostCtx, Date.now());
    extraSql.push(...sql);
  };
  return p;
}

const social = (type, opts) => async (env, input) => {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const own = opts?.own, host = (!own && keyIn(input.key)) || keyOf(me);
  return run(env, () => loadSocial(env, me, host, { ...opts, id: opts?.id ? String(input.id || '') : '' }), { sessionUser: () => me }, (R, loaded) => {
    const out = R[type](input);
    loaded?._splitHook?.(out);
    return out;
  });
};

export const visitBook = social('visitBook');
export const visitStamp = social('visitStamp', { withHost: true, needBeds: true });
export const visitLike = social('visitLike');
export const visitErase = social('visitErase', { own: true, id: true });
export const cardSend = social('cardSend');
export const cardList = social('cardList', { own: true });
export const cardToss = social('cardToss', { own: true, id: true });
export const islandSteal = social('islandSteal', { withHost: true });

// ===== 做事（islandAct）：只撈這次動作會碰到的房間與倉庫；支援 slim: 1 局部回傳 =====
export async function islandAct(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const wantSlim = Boolean(input.slim);
  const plan = planActs(input.acts);
  let needFullOut = false, loadedFull = false;

  const out = await run(env, async () => {
    needFullOut = false;
    loadedFull = false;
    const db = env.DB;
    const roomsQ = buildRoomsQuery(db, me, plan);
    const laysQ = buildLayoutsQuery(db, me, plan);
    const queries = [
      db.prepare("SELECT * FROM saves WHERE game = 'xiaodao' AND line_id = ?").bind(me),
      roomSummarySql(db, me),
      depotSql(db, me, plan.needDepot),
    ];
    const roomIdx = roomsQ ? queries.push(roomsQ) - 1 : -1;
    const layIdx = laysQ ? queries.push(laysQ) - 1 : -1;

    const p = await loadPlayer(env, me, '', queries);
    const xRow = p.extra[0][0] || null;
    const roomsSum = p.extra[1][0] || { cnt: 0, worth: 0, max_uid: 0 };
    let depotRow = p.extra[2][0] || null;
    let roomRows = roomIdx >= 0 ? p.extra[roomIdx] : [];
    let layoutRows = layIdx >= 0 ? p.extra[layIdx] : [];
    let depotLoaded = plan.needDepot;
    let partial = true;

    const xMeta = xRow ? parseMeta(xRow.meta) : null;
    const wasSplit = Boolean(xRow && isSplitMeta(xMeta));
    const wasTidy = Boolean(xRow && isTidyMeta(xMeta, xRow.rev));
    const actsLen = Array.isArray(input.acts) ? input.acts.length : 0;
    const nearCap = plan.checkFurnCap && (Number(roomsSum.cnt) + Number(depotRow?.furn_count || 0) + actsLen >= XR.FURN_MAX);

    let savesRows = [];
    let actCtx = null;

    if (!xRow) {
      // 還沒開島（照原本規則會建一座新島）
      actCtx = { lineId: me, wasSplit: false, snap: null, depotLoaded: true, unloadedWorth: 0, partial: false, wasTidy: true };
    } else if (!wasSplit) {
      // 舊存檔還沒拆：saves.data 裡本來就有完整資料，這次操作順手搬進三張表
      savesRows = [xRow];
      loadedFull = true;
      partial = false;
      actCtx = { lineId: me, wasSplit: false, snap: null, depotLoaded: true, unloadedWorth: 0, partial: false, wasTidy };
    } else {
      // 已拆表：規則改版或上次沒 tidy，或接近家具上限，改一次撈全整座島確保萬無一失
      if (!wasTidy || nearCap) {
        const [dFull, rFull, lFull] = (await db.batch(fullLoadSqls(db, me))).map(r => r.results);
        depotRow = dFull[0] || null;
        roomRows = rFull;
        layoutRows = lFull;
        depotLoaded = true;
        loadedFull = true;
        partial = false;
      }
      const loadedMaxUid = roomRows.reduce((m, r) => Math.max(m, Number(r.max_uid) || 0), 0);
      const extraMaxUid = partial && plan.needMaxUid && Number(roomsSum.max_uid) > loadedMaxUid ? Number(roomsSum.max_uid) : 0;
      const assembled = assembleSave({
        core: JSON.parse(xRow.data),
        depotRow: depotLoaded ? depotRow : null,
        roomRows,
        layoutRows,
        extraMaxUid,
      });
      savesRows = [{ ...xRow, data: JSON.stringify(assembled) }];
      actCtx = {
        lineId: me,
        wasSplit: true,
        snap: snapshotFromRows({ depotRow: depotLoaded ? depotRow : null, roomRows, layoutRows }),
        depotLoaded,
        unloadedWorth: partial ? calcUnloadedWorth({ roomsSum, depotSummary: depotRow, loadedRooms: roomRows, depotLoaded }) : 0,
        partial,
        wasTidy,
      };
    }

    const savesSheet = sheetOf.saves(savesRows);
    const origRow = savesSheet.rows[0] || null;
    const origSnap = origRow ? [origRow.now[5], origRow.now[6], origRow.now[3], origRow.now[4]] : null;
    const extraSql = [];
    Object.assign(p.sheets, { Saves: savesSheet, IslandLog: new Sheet(R0.ISLAND_LOG_HEADERS) });
    p.more = () => extraSql;
    p._splitHook = res => {
      if (!res || (res.result !== 'success' && res.result !== 'conflict')) return;
      const sRow = savesSheet.rows.find(r => r.now[2] === 'xiaodao' && r.now[1] === me);
      const written = Boolean(sRow && (!sRow.was || sRow.now[5] !== origSnap[0] || sRow.now[6] !== origSnap[1] || sRow.now[3] !== origSnap[2] || sRow.now[4] !== origSnap[3]));
      const okAll = res.result === 'success' && !(res.stop >= 0);

      let patch = null;
      if (written) {
        const diff = applySplitOnRow(db, sRow, actCtx, Date.now());
        extraSql.push(...diff.sql);
        patch = diff.patch;
      }
      // 拿掉回傳裡可能夾帶的防撞號標記
      if (res.save && Array.isArray(res.save.items)) {
        res.save.items = res.save.items.filter(t => t && t.key !== '_maxu');
      }

      if (wantSlim && okAll && actCtx.wasSplit) {
        // 新版網頁且全部動作成功：只回有變動的區塊（不用撈另外 32 間房跟佈置存檔）
        res.patch = patch || { core: JSON.parse(xRow.data).items };
        delete res.save;
      } else if (!loadedFull && actCtx.wasSplit) {
        // 舊版網頁、或是衝突／中途失敗要整座島重設：寫入完成後補撈完整存檔
        needFullOut = true;
      }
    };
    return p;
  }, { sessionUser: () => me }, (R, loaded) => {
    const res = R.islandAct(input);
    loaded?._splitHook?.(res);
    return res;
  });

  if (needFullOut && out && (out.result === 'success' || out.result === 'conflict')) {
    const db = env.DB;
    const [sRows, dRows, rRows, lRows] = (await db.batch([
      db.prepare("SELECT data FROM saves WHERE game = 'xiaodao' AND line_id = ?").bind(me),
      ...fullLoadSqls(db, me),
    ])).map(r => r.results);
    if (sRows[0]) {
      out.save = assembleSave({ core: JSON.parse(sRows[0].data), depotRow: dRows[0] || null, roomRows: rRows, layoutRows: lRows });
    }
  }
  return out;
}

// ===== 去逛別人的島（islandVisit）：只讀對方的 saves＋island_rooms，完全不讀倉庫與佈置存檔 =====
export async function islandVisit(env, input) {
  const me = await sessionUser(env, input.session);
  if (!me) return unauthorized;
  const p = await loadPlayer(env, me, '', [ownersSql(env), env.DB.prepare('SELECT * FROM steals WHERE day = ? ORDER BY rowid').bind(R0.wishDay())]);
  const idx = indexOf(p.extra[0]);
  const head = rulesWith({ sheets: { ...p.sheets, Steals: p.extra[1].map(toRow.steals) }, props: p.props, over: { sessionUser: () => me, visitIndex: () => idx, visitCacheGet: key => ({ key }) } }).islandVisit(input);
  if (head.result !== 'success') return head;
  const host = idx[head.key];
  const [players, saves, roomRows] = (await env.DB.batch([
    env.DB.prepare('SELECT * FROM players WHERE line_id = ?').bind(host),
    savesSql(env, host),
    env.DB.prepare('SELECT * FROM island_rooms WHERE line_id = ? ORDER BY room').bind(host),
  ])).map(r => r.results);
  const displaySaves = saves.map(r => {
    if (r.game !== 'xiaodao' || !isSplitMeta(parseMeta(r.meta))) return r;
    const full = assembleSave({ core: JSON.parse(r.data), roomRows });
    return { ...r, data: JSON.stringify(full) };
  });
  const isle = rulesWith({ sheets: { Players: players.map(r => toRow.players(r)), Saves: sheetOf.saves(displaySaves) } }).visitBuild(head.key, host);
  return isle.result ? isle : { ...head, ...isle };
}
