#!/usr/bin/env node
// 試算表整份匯出（admin 後台「搬家・匯出」下載的 JSON，後端 gaExport）→ D1 的 SQL
// 2026-12-11，搬家計劃第 2 階段。對照表在 docs/plans/backend-d1/schema.md，欄位位置照 apps-script/Code.gs。
//
// 用法（在 worker/ 裡）：
//   node tools/sheets2sql.mjs data/dongbuli-export-xxxx.json data/import.sql
//   npx wrangler@4 d1 execute dongbuli --local --file data/import.sql      ← 先匯進本機的 D1 試
// 匯出檔和 SQL 都有電話、Email：只放 worker/data/（.gitignore 擋著），不要放進 repo。
//
// 產出的 SQL 會先清空要匯的表再整個重灌，可以重跑。
// D1 一句 SQL 最長 100 KB：超長的字（小島存檔一份約 22 萬字）先寫空字串，再用 UPDATE … || '一段' 一段一段接上去。
// 不認得的分頁、轉不過去的列、重複的列都會列在最後，不會默默丟掉。

import fs from 'node:fs';
import { workRow, WORK_GAMES as WORK } from '../src/d1/worklog.js';
import { rulesWith } from '../src/d1/host.js';   // 排行榜怎麼挑最佳成績、人數怎麼算，用 Code.gs 抽出來的同一份

const [, , IN, OUT] = process.argv;
if (!IN || !OUT) {
  console.error('用法：node tools/sheets2sql.mjs <匯出的 json> <要寫出的 sql>');
  process.exit(1);
}
const dump = JSON.parse(fs.readFileSync(IN, 'utf8'));
if (!dump.sheets) { console.error('這不是 gaExport 的匯出檔（沒有 sheets）'); process.exit(1); }

// ===== 格子轉換 =====
const TZ = 8 * 3600e3;   // 台灣沒有夏令時間
const isT = v => v && typeof v === 'object' && typeof v.$t === 'number';
const str = v => {
  if (v == null) return '';
  if (isT(v)) return new Date(v.$t).toISOString();
  return String(v).replace(/^'/, '');   // 試算表為了不被當公式加的 '
};
const num = v => { if (isT(v)) return v.$t; const n = Number(str(v)); return Number.isFinite(n) ? n : 0; };
const int = v => Math.round(num(v));
const intOrNull = v => (v == null || str(v) === '' ? null : int(v));
const realOrNull = v => (v == null || str(v) === '' ? null : num(v));
const bool = v => (v === true || /^(true|1|yes)$/i.test(str(v)) ? 1 : 0);
// 時間點 → UTC 毫秒。日期格子、毫秒數字、ISO 字串都吃
function ms(v) {
  if (v == null || v === '') return null;
  if (isT(v)) return v.$t;
  if (typeof v === 'number') return v > 1e11 ? Math.round(v) : null;
  const s = str(v);
  if (/^\d{12,}$/.test(s)) return Number(s);
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
// 「台灣的哪一天」→ 'YYYY-MM-DD'。試算表常把它自己轉成日期（台灣午夜），加 8 小時再取日期才不會差一天
function day(v) {
  if (v == null || v === '') return '';
  if (isT(v)) return new Date(v.$t + TZ).toISOString().slice(0, 10);
  const s = str(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t + TZ).toISOString().slice(0, 10) : s;
}
const json = (v, fallback) => {
  const s = str(v);
  if (!s) return fallback;
  try { return JSON.parse(s); } catch (e) { return fallback; }
};

const RULES = rulesWith();
// 匯出檔的格子 → Apps Script 讀到的樣子（日期換回 Date）
const cell = v => (isT(v) ? new Date(v.$t) : v);

// ===== 收集要寫的列 =====
const tables = {};      // 表名 → { cols, pk, rows: [] }
const report = { unknown: [], bad: [], dup: [] };
function table(name, cols, pk, uniq) {
  return tables[name] || (tables[name] = { cols, pk, uniq: uniq || [], rows: [], seen: new Set(), seenU: (uniq || []).map(() => new Set()) });
}
// 主鍵、唯一約束重複的列：留第一筆，其他記進報告（資料庫會直接拒絕重複的，整個檔就匯不進去）
function put(name, cols, pk, row, uniq) {
  const t = table(name, cols, pk, uniq);
  const key = pk.map(c => row[c]).join('\u0001');
  if (t.seen.has(key)) { report.dup.push(`${name} 主鍵重複：${pk.map(c => row[c]).join(' / ')}`); return; }
  for (let i = 0; i < t.uniq.length; i++) {
    const u = t.uniq[i];
    if (u.when && !u.when(row)) continue;
    const k = u.cols.map(c => row[c]).join('\u0001');
    if (t.seenU[i].has(k)) { report.dup.push(`${name} ${u.cols.join('+')} 重複：${u.cols.map(c => row[c]).join(' / ')}`); return; }
    t.seenU[i].add(k);
  }
  t.seen.add(key);
  t.rows.push(row);
}
const body = rows => (rows || []).slice(1).filter(r => r && r.some(v => str(v) !== ''));

// ===== 各分頁 =====
const now = Date.now();
const H = {};   // 分頁名 → 轉換函式（rows 含標題列）

H.Players = rows => body(rows).forEach(r => {
  const line_id = str(r[1]);
  if (!line_id) return report.bad.push('Players 沒有 line_id 的列');
  const created = ms(r[0]) ?? now, updated = ms(r[7]) ?? created;
  const stock = json(r[11], {}) || {}, coin = json(r[14], {}) || {};
  put('players', ['line_id', 'name', 'picture', 'nick', 'avatar', 'money', 'spent', 'gongde', 'shop', 'stock', 'stock_open', 'coin', 'coin_open', 'created_at', 'updated_at'], ['line_id'], {
    line_id, name: str(r[2]), picture: str(r[3]), nick: str(r[12]), avatar: str(r[13]),
    money: int(r[4]), spent: int(r[5]),
    gongde: JSON.stringify(json(r[8], {}) || {}), shop: JSON.stringify(json(r[9], {}) || {}),
    stock: JSON.stringify(stock), stock_open: Array.isArray(stock.o) && stock.o.length ? 1 : 0,
    coin: JSON.stringify(coin), coin_open: Array.isArray(coin.p) && coin.p.length ? 1 : 0,
    created_at: created, updated_at: updated,
  });
  const earned = json(r[6], {}) || {};
  Object.keys(earned).forEach(kind => {
    const e = earned[kind] || {};
    put('player_earned', ['line_id', 'kind', 'times', 'total', 'best'], ['line_id', 'kind'], { line_id, kind, times: int(e.times), total: int(e.total), best: int(e.best) });
  });
  (json(r[10], []) || []).forEach(sid => put('wallet_syncs', ['line_id', 'sid', 'at'], ['line_id', 'sid'], { line_id, sid: String(sid), at: updated }));
});

H.Sessions = rows => body(rows).forEach(r => {
  const session = str(r[1]), line_id = str(r[2]);
  if (!session || !line_id) return;
  const created = ms(r[0]) ?? now;
  put('sessions', ['session', 'line_id', 'created_at', 'last_used'], ['session'], { session, line_id, created_at: created, last_used: ms(r[3]) ?? created });
});

H.PerkLib = rows => body(rows).forEach(r => {
  const created = ms(r[0]) ?? now;
  put('perk_lib', ['id', 'name', 'effect', 'line', 'retired_at', 'created_at', 'updated_at'], ['id'], {
    id: str(r[1]), name: str(r[2]), effect: str(r[3]), line: str(r[4]), retired_at: ms(r[5]), created_at: created, updated_at: ms(r[6]) ?? created,
  });
});

H.Perks = rows => body(rows).forEach(r => put('perks', ['id', 'line_id', 'perk', 'note', 'expires_at', 'revoked_at', 'key', 'created_at'], ['id'], {
  id: str(r[1]), line_id: str(r[2]), perk: str(r[3]), note: str(r[4]), expires_at: ms(r[5]), revoked_at: ms(r[6]), key: str(r[7]), created_at: ms(r[0]) ?? now,
}));

// Bookings：A 時間、B 房名、C 姓名、D 電話、E 入住、F 退房、G 狀態、H id、I 人數、J Email、K 確認信寄出
H.Bookings = rows => body(rows).forEach(r => {
  if (!str(r[4]) || !str(r[5])) return;   // 沒有日期的空白列（後端也跳過）
  if (!str(r[7])) return report.bad.push(`Bookings 沒有 id 的訂房（${day(r[4])}）：後端讀的時候會補，先開一次首頁月曆再匯出`);
  put('bookings', ['id', 'room_name', 'guest_name', 'phone', 'email', 'guests', 'check_in', 'check_out', 'status', 'confirm_mailed', 'created_at'], ['id'], {
    id: str(r[7]), room_name: str(r[1]), guest_name: str(r[2]), phone: str(r[3]), email: str(r[9]), guests: RULES.clampGuests(cell(r[8])),
    check_in: day(r[4]), check_out: day(r[5]), status: str(r[6]) || 'confirmed', confirm_mailed: ms(r[10]), created_at: ms(r[0]) ?? now,
  });
});

H.Tickets = rows => body(rows).forEach(r => put('tickets', ['booking_id', 'seat', 'name', 'email', 'created_at'], ['booking_id', 'seat'], {
  booking_id: str(r[1]), seat: int(r[2]), name: str(r[3]), email: str(r[4]), created_at: ms(r[0]) ?? now,
}));

H.Reviews = rows => body(rows).forEach(r => {
  if (!str(r[1]) && !str(r[3])) return;
  put('reviews', ['id', 'name', 'rating', 'message', 'created_at'], ['id'], { id: (tables.reviews?.rows.length || 0) + 1, name: str(r[1]), rating: int(r[2]), message: str(r[3]), created_at: ms(r[0]) ?? now });
});

// 打工、魚缸、功德紀錄 → work_logs
const HEADS = { Washes: RULES.WASH_HEADERS, Cleans: RULES.CLEAN_HEADERS, Farms: RULES.FARM_HEADERS, Wifis: RULES.WIFI_HEADERS, Zaocans: RULES.ZAOCAN_HEADERS, Desserts: RULES.DESSERT_HEADERS, Stacks: RULES.STACK_HEADERS, Ships: RULES.SHIP_HEADERS, Mines: RULES.MINE_HEADERS, Fishes: RULES.FISH_HEADERS, Gongde: RULES.GONGDE_HEADERS };
const workRows = [];   // 先收齊（含封存的），照時間排好再給 id
const boardBest = {};    // 遊戲 → line_id → 最佳成績（排行榜用，照 Code.gs 的 BOARD_SOURCES 併，封存的也算）
function work(sheet, rows, from) {
  const game = WORK[sheet], src = RULES.BOARD_SOURCES[sheet], full = HEADS[sheet], head = rows[0].map((h, i) => (str(h).trim() ? h : full[i] || ''));   // 後來加的欄位有的沒寫標題（功德的 lamp）：照 Code.gs 的補
  if (src) body(rows).forEach(r => src.merge(boardBest[game] ||= {}, Array.from({ length: src.cols }, (_, i) => cell(r[i] ?? ''))));
  body(rows).forEach(r => {
    const w = workRow(game, head, r.map(cell));
    if (w) workRows.push(w); else report.bad.push(`${from || sheet} 沒有時間的列`);
  });
}
Object.keys(WORK).forEach(s => { H[s] = rows => work(s, rows); });

H.Bonuses = rows => body(rows).forEach(r => put('bonuses', ['code', 'amount', 'note', 'max', 'status', 'created_at'], ['code'], {
  code: str(r[1]), amount: int(r[2]), note: str(r[3]), max: int(r[4]), status: str(r[5]) || 'open', created_at: ms(r[0]) ?? now,
}));
H.BonusClaims = rows => body(rows).forEach(r => put('bonus_claims', ['code', 'device', 'created_at'], ['code', 'device'], { code: str(r[1]), device: str(r[2]), created_at: ms(r[0]) ?? now }));

// 紅包・發（2026-12-15）
H.Hongbao = rows => body(rows).forEach(r => put('hongbao', ['code', 'sender', 'name', 'avatar', 'picture', 'amount', 'n', 'note', 'left_amount', 'left_n', 'status', 'expires_at', 'refund', 'mode', 'created_at'], ['code'], {
  code: str(r[1]), sender: str(r[2]), name: str(r[3]), avatar: str(r[4]), picture: str(r[5]), amount: int(r[6]), n: int(r[7]), note: str(r[8]), left_amount: int(r[9]), left_n: int(r[10]),
  status: str(r[11]) || 'open', expires_at: ms(r[12]) ?? now, refund: int(r[13]), mode: str(r[14]) || 'luck', created_at: ms(r[0]) ?? now,
}));
H.HongbaoClaims = rows => body(rows).forEach(r => put('hongbao_claims', ['id', 'code', 'line_id', 'name', 'avatar', 'picture', 'amount', 'created_at'], ['id'], {
  id: (tables.hongbao_claims?.rows.length || 0) + 1, code: str(r[1]), line_id: str(r[2]), name: str(r[3]), avatar: str(r[4]), picture: str(r[5]), amount: int(r[6]), created_at: ms(r[0]) ?? now,
}, [{ cols: ['code', 'line_id'] }]));
H.Jubao = rows => body(rows).forEach(r => put('jubao', ['id', 'line_id', 'day', 'prize', 'kind', 'created_at'], ['id'], {
  id: (tables.jubao?.rows.length || 0) + 1, line_id: str(r[2]), day: day(r[1]), prize: int(r[3]), kind: str(r[4]), created_at: ms(r[0]) ?? now,
}, [{ cols: ['line_id', 'day'], when: x => x.kind === '' }]));
H.JubaoGifts = rows => body(rows).forEach(r => put('jubao_gifts', ['id', 'line_id', 'n', 'note', 'key', 'created_at'], ['id'], {
  id: (tables.jubao_gifts?.rows.length || 0) + 1, line_id: str(r[1]), n: int(r[2]), note: str(r[3]), key: str(r[4]), created_at: ms(r[0]) ?? now,
}));

H.Policies = rows => body(rows).forEach(r => {
  const created = ms(r[0]) ?? now;
  put('policies', ['id', 'line_id', 'plan', 'amount', 'rate', 'start_at', 'end_at', 'status', 'closed_at', 'payout', 'created_at'], ['id'], {
    id: str(r[1]), line_id: str(r[2]), plan: str(r[3]), amount: int(r[4]), rate: num(r[5]), start_at: ms(r[6]) ?? created, end_at: ms(r[7]) ?? created,
    status: str(r[8]) || 'active', closed_at: ms(r[9]), payout: intOrNull(r[10]), created_at: created,
  });
});

// Prices：A slot、B 時間，後面每欄標題是「代號 名字」
H.Prices = rows => {
  const codes = (rows[0] || []).map(h => str(h).split(' ')[0]);
  body(rows).forEach(r => {
    const prices = {};
    for (let i = 2; i < r.length; i++) if (codes[i] && str(r[i]) !== '') prices[codes[i]] = num(r[i]);
    put('stock_prices', ['slot', 'at', 'prices'], ['slot'], { slot: int(r[0]), at: ms(r[1]) ?? 0, prices: JSON.stringify(prices) });
  });
};
H.Trades = rows => body(rows).forEach(r => put('stock_trades', ['id', 'line_id', 'code', 'side', 'shares', 'price', 'amount', 'fee', 'pl', 'kind', 'money', 'created_at'], ['id'], {
  id: (tables.stock_trades?.rows.length || 0) + 1, line_id: str(r[1]), code: str(r[2]), side: str(r[3]), shares: int(r[4]), price: num(r[5]),
  amount: int(r[6]), fee: int(r[7]), pl: intOrNull(r[8]), kind: str(r[9]), money: intOrNull(r[10]), created_at: ms(r[0]) ?? now,
}));
// 晚報一天幾則，照列的順序（後端 stockReadNews 也是），seq 從 0 算
const newsSeq = {};
H.News = rows => body(rows).forEach(r => put('news', ['day', 'seq', 'published_at', 'code', 'claim', 'real', 'size', 'truth', 'title', 'source', 'reply', 'foot'], ['day', 'seq'], {
  day: int(r[0]), seq: (newsSeq[int(r[0])] = (newsSeq[int(r[0])] ?? -1) + 1), published_at: ms(r[1]) ?? 0, code: str(r[2]), claim: str(r[3]), real: str(r[4]), size: num(r[5]), truth: bool(r[6]),
  title: str(r[7]), source: str(r[8]), reply: str(r[9]), foot: str(r[10]),
}));
H.NewsLines = rows => body(rows).forEach(r => put('news_lines', ['id', 'code', 'name', 'dir', 'kind', 'text', 'on_'], ['id'], {
  id: (tables.news_lines?.rows.length || 0) + 1, code: str(r[0]), name: str(r[1]), dir: str(r[2]), kind: str(r[3]), text: str(r[4]), on_: str(r[5]) === '' ? 1 : bool(r[5]),
}));
H.CoinTrades = rows => body(rows).forEach(r => put('coin_trades', ['id', 'line_id', 'coin', 'kind', 'dir', 'lev', 'units', 'price', 'amount', 'fee', 'pl', 'money', 'created_at'], ['id'], {
  id: (tables.coin_trades?.rows.length || 0) + 1, line_id: str(r[1]), coin: str(r[2]), kind: str(r[3]), dir: str(r[4]), lev: intOrNull(r[5]), units: realOrNull(r[6]),
  price: num(r[7]), amount: int(r[8]), fee: int(r[9]), pl: intOrNull(r[10]), money: intOrNull(r[11]), created_at: ms(r[0]) ?? now,
}));

H.SportMatches = rows => body(rows).forEach(r => put('sport_matches', ['id', 'no', 'date', 'time', 'start_at', 'venue', 'home', 'away', 'status', 'home_sets', 'away_sets', 'updated_at', 'manual'], ['id'], {
  id: str(r[0]), no: str(r[1]), date: day(r[2]), time: isT(r[3]) ? new Date(r[3].$t + TZ).toISOString().slice(11, 16) : str(r[3]), start_at: ms(r[4]) ?? intOrNull(r[4]),
  venue: str(r[5]), home: str(r[6]), away: str(r[7]), status: str(r[8]), home_sets: intOrNull(r[9]), away_sets: intOrNull(r[10]), updated_at: ms(r[11]), manual: r[12] ? str(r[12]) : '',   // 後端看的是「有沒有值」，FALSE 要當作沒有
}));
H.Bets = (rows, from) => body(rows).forEach(r => {
  if (!str(r[1])) return;
  put('bets', ['id', 'line_id', 'match_id', 'kind', 'pick', 'amount', 'status', 'payout', 'settled_at', 'result', 'created_at'], ['id'], {
    id: str(r[1]), line_id: str(r[2]), match_id: str(r[3]), kind: str(r[4]), pick: str(r[5]), amount: int(r[6]), status: str(r[7]) || 'open',
    payout: int(r[8]), settled_at: ms(r[9]), result: str(r[10]), created_at: ms(r[0]) ?? now,
  });
});

// Saves：A 成立、B line_id、C game、D rev、E 更新、F 存檔（小島拆格：前後加 ~，接著 K～Z）、G meta、H 名字、I 階段、J 賺多少
H.Saves = rows => body(rows).forEach(r => {
  const line_id = str(r[1]), game = str(r[2]);
  if (!line_id || !game) return;
  let data = r[5] == null ? '' : String(r[5]);
  if (data.charAt(0) === '~') {
    let out = data.slice(1, -1);
    for (let i = 10; i < 26; i++) { const c = r[i] == null ? '' : String(r[i]); if (!c) break; out += c.slice(1, -1); }
    data = out;
  }
  try { JSON.parse(data || 'null'); } catch (e) { return report.bad.push(`Saves ${game} ${line_id.slice(0, 6)}… 存檔接不起來（不是完整的 JSON），沒有匯`); }
  const created = ms(r[0]) ?? now;
  put('saves', ['game', 'line_id', 'rev', 'data', 'meta', 'name', 'stage', 'earned', 'created_at', 'updated_at'], ['game', 'line_id'], {
    game, line_id, rev: int(r[3]), data: data || 'null', meta: str(r[6]) || '{}', name: str(r[7]), stage: int(r[8]), earned: int(r[9]), created_at: created, updated_at: ms(r[4]) ?? created,
  });
});

H.IslandLog = rows => body(rows).forEach(r => put('island_log', ['id', 'line_id', 'name', 'cat', 'item', 'qty', 'amount', 'wallet', 'created_at'], ['id'], {
  id: (tables.island_log?.rows.length || 0) + 1, line_id: str(r[1]), name: str(r[2]), cat: str(r[3]), item: str(r[4]), qty: int(r[5]) || 1, amount: int(r[6]), wallet: intOrNull(r[7]), created_at: ms(r[0]) ?? now,
}));
H.Visits = rows => body(rows).forEach(r => {
  const created = ms(r[0]) ?? now;
  put('visits', ['id', 'day', 'host', 'guest', 'name', 'avatar', 'picture', 'msg', 'stamp', 'like_', 'erased', 'created_at', 'updated_at'], ['id'], {
    id: str(r[1]), day: day(r[2]), host: str(r[3]), guest: str(r[4]), name: str(r[5]), avatar: str(r[6]), picture: str(r[7]), msg: str(r[8]),
    stamp: bool(r[9]), like_: bool(r[10]), erased: str(r[11]), created_at: created, updated_at: ms(r[12]) ?? created,
  }, [{ cols: ['host', 'guest', 'day'] }]);
});
H.Postcards = rows => body(rows).forEach(r => put('postcards', ['id', 'day', 'host', 'sender', 'name', 'avatar', 'picture', 'design', 'msg', 'tossed', 'created_at'], ['id'], {
  id: str(r[1]), day: day(r[2]), host: str(r[3]), sender: str(r[4]), name: str(r[5]), avatar: str(r[6]), picture: str(r[7]), design: str(r[8]), msg: str(r[9]), tossed: str(r[10]), created_at: ms(r[0]) ?? now,
}));
H.Steals = rows => body(rows).forEach(r => put('steals', ['id', 'day', 'host', 'thief', 'fac', 'amount', 'perk', 'created_at'], ['id'], {
  id: str(r[1]), day: day(r[2]), host: str(r[3]), thief: str(r[4]), fac: str(r[5]), amount: int(r[6]), perk: str(r[7]), created_at: ms(r[0]) ?? now,
}, [{ cols: ['thief', 'host', 'day'] }]));
H.Wishes = rows => body(rows).forEach(r => put('wishes', ['id', 'line_id', 'kind', 'text', 'status', 'reply', 'replied_at', 'voters', 'hidden', 'created_at'], ['id'], {
  id: str(r[1]), line_id: str(r[2]), kind: str(r[3]), text: str(r[4]), status: str(r[5]) || 'new', reply: str(r[6]), replied_at: ms(r[9]),
  voters: JSON.stringify(json(r[7], []) || []), hidden: bool(r[8]), created_at: ms(r[0]) ?? now,
}));

// ===== 跑每張分頁 =====
const counts = {};
Object.keys(dump.sheets).forEach(name => {
  const rows = dump.sheets[name];
  counts[name] = Math.max(0, rows.length - 1);
  if (H[name]) H[name](rows, name); else if (rows.length > 1) report.unknown.push(`${name}（${rows.length - 1} 列）`);
});
(dump.archives || []).forEach(a => {
  const from = `封存「${a.file}」的 ${a.sheet}`;
  if (WORK[a.sheet]) work(a.sheet, a.rows, from);
  else if (a.sheet === 'Bets' || a.file.includes('注單')) H.Bets(a.rows, from);
  else report.unknown.push(`${from}（${a.rows.length - 1} 列）`);
});
workRows.sort((a, b) => a.created_at - b.created_at || a.at - b.at)
  .forEach((w, i) => put('work_logs', ['id', 'game', 'line_id', 'device', 'at', 'created_at', 'total', 'grade', 'mode', 'ms', 'data'], ['id'], { id: i + 1, ...w }));

Object.entries(boardBest).forEach(([game, m]) => Object.entries(m).forEach(([line_id, best]) =>
  put('board_best', ['game', 'line_id', 'best', 'updated_at'], ['game', 'line_id'], { game, line_id, best: JSON.stringify(best), updated_at: dump.at || now })));
// 指令碼屬性裡的設定（公告、國安基金、股市的種子……，後端 2026-12-13a 起才有匯）。value 存原本的文字，讀的人自己 JSON.parse
Object.entries(dump.props || {}).forEach(([key, value]) => put('kv', ['key', 'value', 'updated_at'], ['key'], { key, value: String(value), updated_at: dump.at || now }));

// ===== 寫 SQL =====
const MAX_STMT = 90000;      // D1 一句最長 100 KB，留一點
const CHUNK = 25000;         // 超長的字一段 25,000 個字元：一個字最多 3 bytes，加上 '' 跳脫也在 75 KB 以內
const lit = v => {
  if (v == null) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return "'" + String(v).replace(/'/g, "''") + "'";
};
const bytes = s => Buffer.byteLength(s, 'utf8');
// 切字串時不要切在一個 emoji 這種兩格的字中間
function pieces(s) {
  const out = [];
  for (let i = 0; i < s.length;) {
    let j = Math.min(s.length, i + CHUNK);
    if (j < s.length && /[\uD800-\uDBFF]/.test(s[j - 1])) j--;
    out.push(s.slice(i, j)); i = j;
  }
  return out;
}
const order = ['players', 'player_earned', 'wallet_syncs', 'sessions', 'perk_lib', 'perks', 'bookings', 'tickets', 'reviews', 'work_logs', 'board_best',
  'bonuses', 'bonus_claims', 'hongbao', 'hongbao_claims', 'jubao', 'jubao_gifts', 'policies', 'stock_prices', 'stock_trades', 'news', 'news_lines', 'coin_trades',
  'sport_matches', 'bets', 'saves', 'island_log', 'visits', 'postcards', 'steals', 'wishes', ...(dump.props ? ['kv'] : [])];
// 新後端自己的表：試算表沒有，重匯就清空（測試時待寄的信才不會在切換後寄出去）
const own = ['mails', 'limits'];
const lines = [`-- 丼步喱：試算表匯出 → D1（worker/tools/sheets2sql.mjs）`, `-- 匯出時間 ${new Date(dump.at || 0).toISOString()}，後端版本 ${dump.version || '?'}`, `-- 有電話、Email：不要放進 repo`, ''];
let longStrings = 0;
own.forEach(name => lines.push(`DELETE FROM ${name};`));
order.forEach(name => {
  lines.push(`DELETE FROM ${name};`);
  const t = tables[name];
  if (!t || !t.rows.length) return;
  const head = `INSERT INTO ${name} (${t.cols.join(', ')}) VALUES\n`;
  let batch = [], size = bytes(head);
  const flush = () => { if (batch.length) lines.push(head + batch.join(',\n') + ';'); batch = []; size = bytes(head); };
  t.rows.forEach(row => {
    const later = [];
    const vals = t.cols.map(c => {
      const v = row[c];
      if (typeof v === 'string' && v.length > CHUNK) { later.push([c, v]); return "''"; }
      return lit(v);
    });
    const one = '(' + vals.join(', ') + ')', n = bytes(one) + 2;
    if (n + bytes(head) > MAX_STMT) throw new Error(`${name} 有一列太長（${n} bytes）：要把那一欄也改成分段寫`);
    if (later.length) {   // 有超長的字：這列自己一句，後面接一段一段的 UPDATE
      flush(); lines.push(head + one + ';');
      const where = t.pk.map(c => `${c} = ${lit(row[c])}`).join(' AND ');
      later.forEach(([c, v]) => { longStrings++; pieces(v).forEach(p => lines.push(`UPDATE ${name} SET ${c} = ${c} || ${lit(p)} WHERE ${where};`)); });
      return;
    }
    if (size + n > MAX_STMT) flush();
    batch.push(one); size += n;
  });
  flush();
});
const sql = lines.join('\n') + '\n';
const biggest = Math.max(...lines.map(bytes));
fs.writeFileSync(OUT, sql);

// ===== 報告 =====
const say = s => console.log(s);
say(`寫好了：${OUT}（${(bytes(sql) / 1048576).toFixed(1)} MB，最長的一句 ${(biggest / 1024).toFixed(0)} KB，分段寫的長字 ${longStrings} 個）`);
say('');
say('匯進去幾列：');
order.forEach(n => say(`  ${n.padEnd(14)} ${String(tables[n]?.rows.length || 0).padStart(7)}`));
const games = {};
(tables.work_logs?.rows || []).forEach(w => { games[w.game] = (games[w.game] || 0) + 1; });
say(`  （work_logs：${Object.entries(games).map(([g, n]) => `${g} ${n}`).join('、') || '沒有'}）`);
say('');
say('試算表每張分頁幾列：' + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join('、'));
if ((dump.archives || []).length) say('封存：' + dump.archives.map(a => `${a.file}／${a.sheet} ${a.rows.length - 1}`).join('、'));
if (!dump.props) { say(''); say('沒有指令碼屬性（公告、國安基金、創始執行長）：後端 2026-12-13a 以前匯出的檔沒有，kv 表沒動'); }
if (report.unknown.length) { say(''); say('不認得、沒有匯的：'); report.unknown.forEach(s => say('  ' + s)); }
if (report.bad.length) { say(''); say(`轉不過去的（${report.bad.length}）：`); report.bad.slice(0, 30).forEach(s => say('  ' + s)); if (report.bad.length > 30) say(`  ……還有 ${report.bad.length - 30} 筆`); }
if (report.dup.length) { say(''); say(`重複、只留第一筆的（${report.dup.length}）：`); report.dup.slice(0, 30).forEach(s => say('  ' + s)); if (report.dup.length > 30) say(`  ……還有 ${report.dup.length - 30} 筆`); }
