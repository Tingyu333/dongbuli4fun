-- 紅包、聚寶盆、保險（原本 Bonuses、BonusClaims、Jubao、JubaoGifts、Policies）

CREATE TABLE bonuses (
  code        TEXT PRIMARY KEY,
  amount      INTEGER NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  max         INTEGER NOT NULL,                 -- 最多幾份
  status      TEXT NOT NULL DEFAULT 'open',      -- open、closed
  created_at  INTEGER NOT NULL
) STRICT;

-- 一個紅包一台裝置只能領一次：資料庫保證
CREATE TABLE bonus_claims (
  code        TEXT NOT NULL,
  device      TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (code, device)
) STRICT, WITHOUT ROWID;

-- 聚寶盆：每天一張（kind 空的），主人送的另外算（kind = gift）
CREATE TABLE jubao (
  id          INTEGER PRIMARY KEY,
  line_id     TEXT NOT NULL,
  day         TEXT NOT NULL,                    -- 台灣的 YYYY-MM-DD
  prize       INTEGER NOT NULL,
  kind        TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL
) STRICT;
-- 每天那張一人一天一張
CREATE UNIQUE INDEX jubao_daily ON jubao (line_id, day) WHERE kind = '';

-- 主人送的聚寶盆：n 正的是送、-1 是刮掉一張
CREATE TABLE jubao_gifts (
  id          INTEGER PRIMARY KEY,
  line_id     TEXT NOT NULL,
  n           INTEGER NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  key         TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX jubao_gifts_line_id ON jubao_gifts (line_id);

-- 儲蓄險
CREATE TABLE policies (
  id          TEXT PRIMARY KEY,
  line_id     TEXT NOT NULL,
  plan        TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  rate        REAL NOT NULL,
  start_at    INTEGER NOT NULL,
  end_at      INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',
  closed_at   INTEGER,
  payout      INTEGER,
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX policies_line_id ON policies (line_id);
