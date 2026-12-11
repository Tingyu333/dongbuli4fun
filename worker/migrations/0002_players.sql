-- 帳號、錢包、通行證、道具（原本的 Players、Sessions、Perks、PerkLib）
-- 時間一律 UTC 毫秒（INTEGER），錢一律整數。STRICT：型別寫死，不會像試算表一樣自己轉成日期。

-- Players：一個 LINE 帳號一列。
-- earned（每種收入各賺多少）拆到 player_earned，排行榜要跨玩家加總；
-- gongde、shop、stock、coin 只有自己的頁面整包讀寫，照原則留 JSON。
CREATE TABLE players (
  line_id     TEXT PRIMARY KEY,
  name        TEXT NOT NULL DEFAULT '',
  picture     TEXT NOT NULL DEFAULT '',
  nick        TEXT NOT NULL DEFAULT '',          -- 會員中心自己取的暱稱（原本 M 欄）
  avatar      TEXT NOT NULL DEFAULT '',          -- 指定頭像 Avatar.LIST 的 key（原本 N 欄）
  money       INTEGER NOT NULL DEFAULT 0,        -- 扣錢：UPDATE … SET money = money - ? WHERE line_id = ? AND money >= ?
  spent       INTEGER NOT NULL DEFAULT 0,
  gongde      TEXT NOT NULL DEFAULT '{}',        -- 功德、燈油（Wallet.gongde）
  shop        TEXT NOT NULL DEFAULT '{}',        -- 各遊戲店面升級
  stock       TEXT NOT NULL DEFAULT '{}',        -- 股市：{ h 持股, o 掛單, notes }
  stock_open  INTEGER NOT NULL DEFAULT 0,        -- 有沒有還沒成交的掛單（排程只撈這些人，不用每個人的 JSON 都打開）
  coin        TEXT NOT NULL DEFAULT '{}',        -- 紀念幣：{ h 持有, p 放大倍數的部位, notes }
  coin_open   INTEGER NOT NULL DEFAULT 0,        -- 有沒有還開著的放大倍數部位（排程看爆倉、停利）
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX players_stock_open ON players (stock_open) WHERE stock_open = 1;
CREATE INDEX players_coin_open ON players (coin_open) WHERE coin_open = 1;

-- 每人每種收入一列（原本 Players 的 earned JSON { kind: { times, total, best } }）：打工・榜、花錢・榜用 SUM、ORDER BY
CREATE TABLE player_earned (
  line_id  TEXT NOT NULL,
  kind     TEXT NOT NULL,                       -- wash、clean、farm、fish、fair……跟現在 earned 的 key 一樣
  times    INTEGER NOT NULL DEFAULT 0,          -- 賺了幾次
  total    INTEGER NOT NULL DEFAULT 0,          -- 總共賺多少
  best     INTEGER NOT NULL DEFAULT 0,          -- 單次最多
  PRIMARY KEY (line_id, kind)
) STRICT, WITHOUT ROWID;

-- 錢包同步編號（原本 Players 的 syncs JSON，只留最近幾個）：同一個 sid 只加一次，資料庫保證
CREATE TABLE wallet_syncs (
  line_id  TEXT NOT NULL,
  sid      TEXT NOT NULL,
  at       INTEGER NOT NULL,
  PRIMARY KEY (line_id, sid)
) STRICT, WITHOUT ROWID;
-- 每月清理用：刪掉 30 天前的
CREATE INDEX wallet_syncs_at ON wallet_syncs (at);

-- 網站通行證（原本 Sessions，也取代 CacheService 裡的快取）
CREATE TABLE sessions (
  session     TEXT PRIMARY KEY,
  line_id     TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  last_used   INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_line_id ON sessions (line_id);
CREATE INDEX sessions_last_used ON sessions (last_used);

-- 道具庫（PerkLib）：主人取的名字
CREATE TABLE perk_lib (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  effect      TEXT NOT NULL,
  line        TEXT NOT NULL DEFAULT '',         -- 一句話說明
  retired_at  INTEGER,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
) STRICT;

-- 發給玩家的專屬道具（Perks）
CREATE TABLE perks (
  id          TEXT PRIMARY KEY,
  line_id     TEXT NOT NULL,
  perk        TEXT NOT NULL,                    -- perk_lib.id
  note        TEXT NOT NULL DEFAULT '',
  expires_at  INTEGER,                          -- 沒有就是永久
  revoked_at  INTEGER,
  key         TEXT NOT NULL DEFAULT '',          -- 原本的 key 欄（admin 用來分辨同一批）
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX perks_line_id ON perks (line_id);
