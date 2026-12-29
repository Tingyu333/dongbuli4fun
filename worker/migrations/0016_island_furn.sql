-- 我的小島家具拆表（2026-12-29）：原本全塞在 saves.data，家具與房間變多後拆成三張獨立表。
-- 採免停機熱更新：舊玩家 saves.meta 還沒標 split: 1 時照舊讀，開島或首次操作於同一筆交易自動拆寫。
-- 三張表都不加 WITHOUT ROWID，讓 backup.js 直接用 rowid 分頁匯出，不漏不重。

-- 1. 家具倉庫（方式甲：每人 1 列，存疊加後的清單）
CREATE TABLE island_depot (
  line_id     TEXT PRIMARY KEY,
  items       TEXT NOT NULL DEFAULT '[]',       -- [{ id, key, c, in: 'depot', qty }, ...]
  furn_count  INTEGER NOT NULL DEFAULT 0,       -- 倉庫家具總件數（查上限免拆 JSON）
  furn_worth  INTEGER NOT NULL DEFAULT 0,       -- 倉庫家具總身價（算身價免拆 JSON）
  updated_at  INTEGER NOT NULL
) STRICT;

-- 2. 各房間擺設與地板壁紙（每間房 1 列）
CREATE TABLE island_rooms (
  line_id     TEXT NOT NULL,
  room        TEXT NOT NULL,                    -- 房間代號（main、kitchen、garden…）
  floor       INTEGER,                          -- 自訂地板編號；NULL 代表沒改過、用預設
  paper       INTEGER,                          -- 自訂壁紙編號；NULL 代表沒改過、用預設
  items       TEXT NOT NULL DEFAULT '[]',       -- 這間擺著的家具 [{ id, key, c, in: 'room:…', at, rot }, ...]
  furn_count  INTEGER NOT NULL DEFAULT 0,       -- 這間擺幾件家具
  furn_worth  INTEGER NOT NULL DEFAULT 0,       -- 這間家具總身價
  max_uid     INTEGER NOT NULL DEFAULT 0,       -- 這間擺著的家具最大 uN 編號（局部載入時防撞號）
  has_holder  INTEGER NOT NULL DEFAULT 0,       -- 這間有沒有衣櫃或展示櫃（1/0）
  has_bed     INTEGER NOT NULL DEFAULT 0,       -- 這間有沒有可睡朋友的床（1/0，蓋章日記用）
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (line_id, room)
) STRICT;

-- 3. 房間佈置存檔（每套 1 列；slot 0～4 為五格佈置，slot -1 為樣品屋「上一套」layback）
CREATE TABLE island_layouts (
  line_id     TEXT NOT NULL,
  room        TEXT NOT NULL,
  slot        INTEGER NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  floor       INTEGER NOT NULL DEFAULT 0,
  paper       INTEGER NOT NULL DEFAULT 0,
  list        TEXT NOT NULL DEFAULT '[]',       -- [{ k, c, at, rot, id? }, ...]
  saved_at    INTEGER NOT NULL DEFAULT 0,       -- 存的時間（毫秒）
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (line_id, room, slot)
) STRICT;
