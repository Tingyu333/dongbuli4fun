// 正式流程的假後端：真的 worker/src 程式＋一個空的本機資料庫，塞兩個假玩家。給 official.mjs 用。不連網、不碰線上
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { DatabaseSync } from 'node:sqlite';
export async function backend(ROOT, NOW) {
  const real = Date; const db = new DatabaseSync(':memory:'), M = path.join(ROOT, 'worker/migrations'); fs.readdirSync(M).filter(f => f.endsWith('.sql')).sort().forEach(f => db.exec(fs.readFileSync(path.join(M, f), 'utf8')));
  globalThis.Date = class extends real { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
  const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), exec: () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })) }), async all() { return this.exec(); }, async first() { return this.exec().results[0] ?? null; }, async run() { return this.exec(); } });
  const batch = async list => { db.exec('BEGIN'); try { const o = list.map(s => s.exec()); db.exec('COMMIT'); return o; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const env = { BACKEND: 'd1', PAUSE: '0', MAINT_FROM: '', MAINT_TO: '', GAS_URL: 'https://gas.invalid/', WORKER_KEY: 'test', DB: { prepare: s => stmt(s), batch } }; env.LIVE = env.DB;
  const worker = (await import(pathToFileURL(path.join(ROOT, 'worker/src/index.js')))).default, log = [];
  const ask = async body => { const r = await worker.fetch(new Request('https://w.invalid/', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), env, { waitUntil() { } }); return r.json(); };
  for (const [id, name, s] of [['Uaaa', '測試員', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'], ['Ubbb', '茱莉鴨', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']]) { db.prepare('INSERT INTO players (line_id, name, money, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, name, 5e7, NOW - 1e9, NOW); db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').run(s, id, NOW - 1e7, NOW); }
  return { db, ask, log };
}
