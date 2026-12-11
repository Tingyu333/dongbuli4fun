-- 第一張表：設定、公告、開關（取代 Apps Script 的 PropertiesService 裡不是密碼的那些）
-- 其他資料表（players、sessions、work_logs……）第 2 階段照 docs/plans/backend-d1/plan.md 的「資料庫設計」一張一張加，一個 migration 檔一個領域。
-- 密碼不放這裡：放 Worker secret（npx wrangler secret put）。
CREATE TABLE IF NOT EXISTS kv (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,          -- JSON 字串
  updated_at INTEGER NOT NULL        -- UTC 毫秒
);
