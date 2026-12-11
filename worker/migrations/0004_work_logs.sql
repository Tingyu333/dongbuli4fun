-- 打工、魚缸、功德紀錄（原本 Washes、Cleans、Farms、Wifis、Zaocans、Desserts、Stacks、Ships、Mines、Fishes、Gongde 十一張寬表）
-- 收成一張：大家都有的欄位拉成欄，各遊戲自己的欄位（Ships 寫到 AQ 欄那些）放 data JSON，key 跟現在的欄位標題一樣。

CREATE TABLE work_logs (
  id          INTEGER PRIMARY KEY,
  game        TEXT NOT NULL,                    -- wash、clean、farm、wifi、zaocan、dessert、stack、ship、mine、fish、gongde
  line_id     TEXT NOT NULL DEFAULT '',          -- 沒登入的是空字串，只有 device
  device      TEXT NOT NULL DEFAULT '',
  at          INTEGER NOT NULL,                 -- 玩家那邊的時間（原本 at 欄）
  created_at  INTEGER NOT NULL,                 -- 後端收到的時間（原本 timestamp 欄）
  total       INTEGER NOT NULL DEFAULT 0,        -- 這一輪賺多少（功德是捐多少）
  grade       TEXT NOT NULL DEFAULT '',
  mode        TEXT NOT NULL DEFAULT '',          -- endless 或空的（排行榜分一般、無盡）
  ms          INTEGER NOT NULL DEFAULT 0,
  data        TEXT NOT NULL DEFAULT '{}'
) STRICT;
CREATE INDEX work_logs_player ON work_logs (game, line_id);
CREATE INDEX work_logs_at ON work_logs (game, at);

-- 每人每種遊戲的最佳成績：寫紀錄的時候順手更新，排行榜不用再每 5 分鐘掃整張表
-- best 是 JSON，形狀跟現在 Board 算出來的一樣（例如貨運 { normal, combo, money, far }），每個遊戲比法不同
CREATE TABLE board_best (
  game        TEXT NOT NULL,
  line_id     TEXT NOT NULL,
  best        TEXT NOT NULL DEFAULT '{}',
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (game, line_id)
) STRICT, WITHOUT ROWID;

-- 算好的排行榜（取代 CacheService 的快取）：key 例如 leaderboard，value 是整包回給網頁的 JSON
CREATE TABLE board_cache (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  INTEGER NOT NULL
) STRICT;
