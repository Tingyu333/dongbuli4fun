// 會寫資料的請求用的「記憶體試算表」（2026-12-13）
// 1. 從 D1 撈出這次要用的列，放進 Sheet；2. 跑 Code.gs 原本的函式（rules.gen.js），它以為自己在讀寫試算表；
// 3. 跑完比對哪幾格變了，換成 SQL，用一個 batch 一次寫進 D1（D1 的 batch 是一筆交易：全部成功，或全部不算）。
//
// 舊後端用排隊（LockService）避免兩支手機同時改同一個人。這裡改用版本號：players.rev 每寫一次加一，
// 寫的時候發現 rev 跟剛才讀的不一樣（有人先寫了），就故意寫 NULL 讓整包失敗、重讀重算一次（見 run()）。
import { rulesWith, toRow } from './host.js';

const clean = v => (v == null ? '' : typeof v === 'string' ? v.replace(/^'/, '') : v);   // 試算表會把開頭的 ' 吃掉（asText 加的）
const same = (a, b) => (a instanceof Date || b instanceof Date ? +a === +b && typeof a === typeof b : a === b);

export class Sheet {
  constructor(head, rows = []) { this.head = head; this.rows = rows.map(c => ({ was: c.slice(), now: c.slice() })); }
  at(r) { if (r === 1) return this.head; while (this.rows.length < r - 1) this.rows.push({ was: null, now: [] }); return this.rows[r - 2].now; }
  getLastRow() { return this.rows.length + 1; }
  getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.now.length), this.head.length); }
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
  setFrozenRows() {}
  appendRow(cells) { this.rows.push({ was: null, now: cells.map(clean) }); return this; }
  getRange(r, c, n = 1, m = 1) {
    const sheet = this, read = (i, j) => (r + i === 1 ? sheet.head : sheet.rows[r + i - 2]?.now || [])[c - 1 + j] ?? '';
    return {
      getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => read(i, j))),
      getValue: () => read(0, 0),
      setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { sheet.at(r + i)[c - 1 + j] = clean(x); })); return this; },
      setValue(v) { sheet.at(r)[c - 1] = clean(v); return this; },
      setNumberFormat() { return this; },
    };
  }
}

// ===== 有變的格子 → SQL =====
const ms = v => (v instanceof Date ? v.getTime() : v === '' || v == null ? null : Number.isFinite(+v) ? +v : Date.parse(v));
// 錢一定要是整數：算錯變成小數、NaN 就整包不寫，不要把壞的數字存進去
const whole = v => { const n = Number(v === '' ? 0 : v); if (!Number.isSafeInteger(n)) throw new Error('錢包算出來不是整數：' + v); return n; };
const text = v => String(v ?? '');
const json = (v, d) => { try { return JSON.parse(v || '') ?? d; } catch { return d; } };
const COLS = {   // 試算表第幾欄 → [D1 欄位, 怎麼轉]
  Players: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['name', text], 3: ['picture', text], 4: ['money', whole], 5: ['spent', whole], 7: ['updated_at', ms], 8: ['gongde', v => text(v) || '{}'], 9: ['shop', v => text(v) || '{}'], 11: ['stock', v => text(v) || '{}'], 12: ['nick', text], 13: ['avatar', text], 14: ['coin', v => text(v) || '{}'] },
  Sessions: { 0: ['created_at', ms], 1: ['session', text], 2: ['line_id', text], 3: ['last_used', ms] },
  Policies: { 0: ['created_at', ms], 1: ['id', text], 2: ['line_id', text], 3: ['plan', text], 4: ['amount', whole], 5: ['rate', Number], 6: ['start_at', ms], 7: ['end_at', ms], 8: ['status', text], 9: ['closed_at', ms], 10: ['payout', whole] },
  Jubao: { 0: ['created_at', ms], 1: ['day', text], 2: ['line_id', text], 3: ['prize', whole], 4: ['kind', text] },
  JubaoGifts: { 0: ['created_at', ms], 1: ['line_id', text], 2: ['n', whole], 3: ['note', text], 4: ['key', text] },
};
// 玩家以外的分頁寫到哪張表。key：改舊的列時用哪一欄找（沒寫的只能加新的列）；insert：加的時候要多檢查的
const TABLES = {
  Sessions: { table: 'sessions' },
  Policies: { table: 'policies', key: 1 },
  Jubao: { table: 'jubao' },
  JubaoGifts: { table: 'jubao_gifts' },
  // 紅包：寫的那一刻還有剩、還沒收回才算，不然時間寫成 NULL 讓整包失敗、重讀（很多人同時搶最後一份）
  BonusClaims: { insert: (db, [at, code, device]) => db.prepare(`INSERT INTO bonus_claims (code, device, created_at) VALUES (?1, ?2,
    CASE WHEN (SELECT count(*) FROM bonus_claims WHERE code = ?1) < (SELECT max FROM bonuses WHERE code = ?1 AND status = 'open') THEN ?3 END)`).bind(code, device, ms(at)) },
};

function insert(db, table, cols, cells) {
  const use = Object.keys(cols).filter(i => cells[i] !== undefined && cells[i] !== '');
  return db.prepare(`INSERT INTO ${table} (${use.map(i => cols[i][0]).join(', ')}) VALUES (${use.map(() => '?').join(', ')})`).bind(...use.map(i => cols[i][1](cells[i])));
}

function playerSql(db, sheet, revs) {
  const out = [], C = COLS.Players;
  sheet.rows.forEach(({ was, now }) => {
    const id = text(now[1]), changed = was ? Object.keys(now).filter(i => !same(was[i] ?? '', now[i] ?? '')) : null;
    if (was && !changed.length) return;
    if (!id || (was && was[1] !== now[1])) throw new Error('玩家列的 line_id 不能改');
    if (!was) out.push(insert(db, 'players', C, now));   // 兩支手機同時第一次登入：第二個撞主鍵，整包失敗重來，就會讀到剛開好的帳號
    else {
      const set = changed.filter(i => C[i]).map(i => [C[i][0], C[i][1](now[i])]);
      const unknown = changed.filter(i => !C[i] && i !== '6' && i !== '10');
      if (unknown.length) throw new Error('玩家列改了不認得的欄：' + unknown.join());
      if (changed.includes('11')) set.push(['stock_open', json(now[11], {}).o?.length ? 1 : 0]);
      if (changed.includes('14')) set.push(['coin_open', json(now[14], {}).p?.length ? 1 : 0]);
      // 版本號對不上就寫 NULL：rev 是 NOT NULL，這句失敗，整個 batch 都不算
      out.push(db.prepare(`UPDATE players SET ${set.map(([k]) => k + ' = ?, ').join('')}rev = CASE WHEN rev = ? THEN rev + 1 END WHERE line_id = ?`).bind(...set.map(([, v]) => v), revs[id], id));
    }
    const a = json(was?.[6], {}), b = json(now[6], {});
    Object.keys(b).forEach(k => {
      if (a[k] && a[k].times === b[k].times && a[k].total === b[k].total && a[k].best === b[k].best) return;
      out.push(db.prepare('INSERT INTO player_earned (line_id, kind, times, total, best) VALUES (?, ?, ?, ?, ?) ON CONFLICT (line_id, kind) DO UPDATE SET times = excluded.times, total = excluded.total, best = excluded.best')
        .bind(id, k, whole(b[k].times), whole(b[k].total), whole(b[k].best)));
    });
    // 同步編號：主鍵是 (line_id, sid)，同一包重送最多只會成功一次，資料庫自己擋
    const had = new Set(json(was?.[10], []));
    json(now[10], []).filter(s => !had.has(s)).forEach(s => out.push(db.prepare('INSERT INTO wallet_syncs (line_id, sid, at) VALUES (?, ?, ?)').bind(id, s, Date.now())));
  });
  return out;
}
function tableSql(db, sheet, name) {
  const T = TABLES[name], C = COLS[name], out = [];
  sheet.rows.forEach(({ was, now }) => {
    if (!was) return out.push(T.insert ? T.insert(db, now) : insert(db, T.table, C, now));
    const changed = Object.keys(now).filter(i => !same(was[i] ?? '', now[i] ?? ''));
    if (!changed.length) return;
    if (T.key === undefined || changed.includes(String(T.key)) || changed.some(i => !C[i])) throw new Error(`${name} 不能改舊的列`);
    out.push(db.prepare(`UPDATE ${T.table} SET ${changed.map(i => C[i][0] + ' = ?').join(', ')} WHERE ${C[T.key][0]} = ?`).bind(...changed.map(i => C[i][1](now[i])), was[T.key]));
  });
  return out;
}

// ===== 撈一個玩家（錢包、道具）=====
const PLAYER_HEAD = ['created', 'line_id', 'name', 'picture', 'money', 'spent', 'earned', 'updated', 'gongde', 'shop', 'syncs', 'stock', 'nick', 'avatar', 'coin'];
// extra：要一起讀的其他查詢（同一個 batch 才是同一個時間點），結果放在回傳的 extra
export async function loadPlayer(env, lineId, sid, extra = []) {
  const db = env.DB, [p, e, s, k, lib, kv, ...more] = (await db.batch([
    db.prepare('SELECT * FROM players WHERE line_id = ?').bind(lineId),
    db.prepare('SELECT kind, times, total, best FROM player_earned WHERE line_id = ?').bind(lineId),
    db.prepare('SELECT sid FROM wallet_syncs WHERE line_id = ? AND sid = ?').bind(lineId, String(sid || '')),   // 只問這一包送過沒
    db.prepare('SELECT * FROM perks WHERE line_id = ? ORDER BY rowid').bind(lineId),
    db.prepare('SELECT * FROM perk_lib ORDER BY rowid'),
    db.prepare("SELECT key, value FROM kv WHERE key = 'VISIT_TESTERS'"),
    ...extra,
  ])).map(r => r.results);
  const earned = {};
  e.forEach(r => { earned[r.kind] = { times: r.times, total: r.total, best: r.best }; });
  return {
    extra: more,
    revs: Object.fromEntries(p.map(r => [r.line_id, r.rev])),
    sheets: {
      Players: new Sheet(PLAYER_HEAD, p.map(r => toRow.players(r, earned, s.map(x => x.sid)))),
      Sessions: new Sheet(['created', 'session', 'line_id', 'last_used']),
      Perks: k.map(toRow.perks), PerkLib: lib.map(toRow.perkLib),
    },
    props: Object.fromEntries(kv.map(r => [r.key, r.value])),
  };
}

// ===== 讀 → 算 → 寫 =====
// load()：撈資料，回 { revs, sheets, props }；work(R)：跑原本的函式，回要給網頁的內容；over：換掉的函式
export async function run(env, load, over, work) {
  return attempt(env, async () => {
    const { revs, sheets, props } = await load();
    const out = work(rulesWith({ sheets, props, over: { withLock: fn => fn(), ...over } }));
    return { out, sql: [...playerSql(env.DB, sheets.Players, revs), ...Object.keys(sheets).filter(n => TABLES[n] && sheets[n] instanceof Sheet).flatMap(n => tableSql(env.DB, sheets[n], n))] };
  });
}
// step()：讀、算，回 { out, sql }。有人搶先寫就整個重來，最多六次；還是不行就請網頁等一下再送（錢包、紀錄重送都不會多算）
export async function attempt(env, step) {
  for (let i = 0; i < 6; i++) {
    const { out, sql } = await step();
    if (!sql.length) return out;
    try { await env.DB.batch(sql); return out; } catch (e) {
      if (!/constraint/i.test(String(e?.message || e))) throw e;
      await new Promise(r => setTimeout(r, 15 + Math.random() * 60 * (i + 1)));
    }
  }
  return { result: 'error', error: '後端在忙，等幾秒再試一次' };
}
