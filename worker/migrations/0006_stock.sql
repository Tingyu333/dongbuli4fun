-- 股市、紀念幣（原本 Prices、Trades、News、NewsLines、CoinTrades）

-- 報價：每一個時段一列，十檔的價錢放一包 JSON { "2701": 128.5, … }
-- （拆成「每檔每時段一列」的話，讀最近 n 個時段要讀 10 倍的列數，D1 是照列數算額度）
CREATE TABLE stock_prices (
  slot    INTEGER PRIMARY KEY,                  -- 第幾個時段（原本 slot 欄）
  at      INTEGER NOT NULL,
  prices  TEXT NOT NULL
) STRICT;

CREATE TABLE stock_trades (
  id          INTEGER PRIMARY KEY,
  line_id     TEXT NOT NULL,
  code        TEXT NOT NULL,
  side        TEXT NOT NULL,                    -- buy、sell
  shares      INTEGER NOT NULL,
  price       REAL NOT NULL,
  amount      INTEGER NOT NULL,
  fee         INTEGER NOT NULL DEFAULT 0,
  pl          INTEGER,                          -- 賣出才有損益
  kind        TEXT NOT NULL DEFAULT '',          -- 直接買、掛單成交……
  money       INTEGER,                          -- 成交後錢包剩多少
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX stock_trades_line_id ON stock_trades (line_id, created_at);

-- 晚報：一天幾則（現在兩則，兩檔股票各一則），照 seq 的順序
CREATE TABLE news (
  day           INTEGER NOT NULL,               -- 原本 day 欄（第幾天）
  seq           INTEGER NOT NULL,               -- 當天第幾則（0 開始，原本是列的順序）
  published_at  INTEGER NOT NULL,
  code          TEXT NOT NULL,
  claim         TEXT NOT NULL,
  real          TEXT NOT NULL,
  size          REAL NOT NULL,
  truth         INTEGER NOT NULL,               -- 0、1
  title         TEXT NOT NULL DEFAULT '',
  source        TEXT NOT NULL DEFAULT '',
  reply         TEXT NOT NULL DEFAULT '',
  foot          TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (day, seq)
) STRICT;

-- 晚報的句子庫
CREATE TABLE news_lines (
  id    INTEGER PRIMARY KEY,
  code  TEXT NOT NULL,
  name  TEXT NOT NULL DEFAULT '',
  dir   TEXT NOT NULL DEFAULT '',
  kind  TEXT NOT NULL DEFAULT '',
  text  TEXT NOT NULL,
  on_   INTEGER NOT NULL DEFAULT 1              -- 原本 on 欄（on 是 SQL 的保留字）
) STRICT;

CREATE TABLE coin_trades (
  id          INTEGER PRIMARY KEY,
  line_id     TEXT NOT NULL,
  coin        TEXT NOT NULL,
  kind        TEXT NOT NULL,
  dir         TEXT NOT NULL DEFAULT '',          -- 看漲、看跌（放大倍數才有）
  lev         INTEGER,
  units       REAL,
  price       REAL NOT NULL,
  amount      INTEGER NOT NULL,
  fee         INTEGER NOT NULL DEFAULT 0,
  pl          INTEGER,
  money       INTEGER,
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX coin_trades_line_id ON coin_trades (line_id, created_at);
