-- 存檔、小島（原本 Saves、IslandLog、Visits、Postcards、Steals）

-- 存檔：公司、小島……整份一列 JSON（D1 一列最多 2 MB；以前小島約 22 萬字要切成 7 格、前後加「~」，搬過來不用了）
-- 要跨玩家比的數字（身價、公司名字、階段、賺多少）拉成欄，寫存檔時順手更新
CREATE TABLE saves (
  game        TEXT NOT NULL,                    -- company、xiaodao（小島）……
  line_id     TEXT NOT NULL,
  rev         INTEGER NOT NULL DEFAULT 0,        -- 存檔版本號，舊的不能蓋新的
  data        TEXT NOT NULL,
  meta        TEXT NOT NULL DEFAULT '{}',
  name        TEXT NOT NULL DEFAULT '',
  stage       INTEGER NOT NULL DEFAULT 0,
  earned      INTEGER NOT NULL DEFAULT 0,        -- 公司・榜、身價・榜用
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (game, line_id)
) STRICT;
CREATE INDEX saves_rank ON saves (game, earned);

-- 小島帳本
CREATE TABLE island_log (
  id          INTEGER PRIMARY KEY,
  line_id     TEXT NOT NULL,                    -- 原本 player 欄
  name        TEXT NOT NULL DEFAULT '',
  cat         TEXT NOT NULL DEFAULT '',
  item        TEXT NOT NULL DEFAULT '',
  qty         INTEGER NOT NULL DEFAULT 1,
  amount      INTEGER NOT NULL DEFAULT 0,
  wallet      INTEGER,
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX island_log_line_id ON island_log (line_id, created_at);

-- 拜訪小島的訪客簿：同一個客人一天在同一座島一列（蓋章、好想住、留言都更新同一列）
-- host、guest、sender、thief 都是玩家的公開代號（playerKey，12 碼十六進位），不是 LINE 代號
CREATE TABLE visits (
  id          TEXT PRIMARY KEY,
  day         TEXT NOT NULL,                    -- 台灣的 YYYY-MM-DD
  host        TEXT NOT NULL,                    -- 島主的公開代號
  guest       TEXT NOT NULL,                    -- 客人的公開代號
  name        TEXT NOT NULL DEFAULT '',
  avatar      TEXT NOT NULL DEFAULT '',
  picture     TEXT NOT NULL DEFAULT '',
  msg         TEXT NOT NULL DEFAULT '',
  stamp       INTEGER NOT NULL DEFAULT 0,        -- 蓋章了沒
  like_       INTEGER NOT NULL DEFAULT 0,        -- 好想住（原本 like 欄，LIKE 是 SQL 的保留字）
  erased      TEXT NOT NULL DEFAULT '',          -- 主人在 admin 擦掉的紀錄
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
) STRICT;
CREATE UNIQUE INDEX visits_daily ON visits (host, guest, day);
CREATE INDEX visits_host ON visits (host, created_at);
CREATE INDEX visits_guest_day ON visits (guest, day);   -- 一個客人一天最多逛幾座島

CREATE TABLE postcards (
  id          TEXT PRIMARY KEY,
  day         TEXT NOT NULL,
  host        TEXT NOT NULL,
  sender      TEXT NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  avatar      TEXT NOT NULL DEFAULT '',
  picture     TEXT NOT NULL DEFAULT '',
  design      TEXT NOT NULL,
  msg         TEXT NOT NULL DEFAULT '',
  tossed      TEXT NOT NULL DEFAULT '',          -- 丟掉的原因和時間
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX postcards_host ON postcards (host, created_at);
CREATE INDEX postcards_sender ON postcards (sender, day);

-- 前夫的備份鑰匙：同一座島一天一次、一座島一天最多被偷 3 次
CREATE TABLE steals (
  id          TEXT PRIMARY KEY,
  day         TEXT NOT NULL,
  host        TEXT NOT NULL,
  thief       TEXT NOT NULL,
  fac         TEXT NOT NULL DEFAULT '',          -- 從哪個設施摸的
  amount      INTEGER NOT NULL,
  perk        TEXT NOT NULL DEFAULT '',          -- 用的是哪一把鑰匙
  created_at  INTEGER NOT NULL
) STRICT;
CREATE UNIQUE INDEX steals_daily ON steals (thief, host, day);
CREATE INDEX steals_host_day ON steals (host, day);
