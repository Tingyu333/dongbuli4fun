-- 排行榜的月榜（2026-12-17，使用者：打工・榜、無盡・榜要有月榜和總榜；12 月從 12/1 算；月榜打工「全部」賺最多第一名有稱號、永久收藏）
-- 只有新後端有，舊的試算表沒有對應的分頁（退回舊後端的話月榜、稱號會不見，總榜照舊）。

-- 每個月初每個人錢包 earned 的底（賺多少、做幾次）：這個月賺多少＝現在的 − 月初的
-- 月初第一輪排程（台灣時間 00:00 以後）把 player_earned 整份抄一份；2026-12 的是從 12/1 的試算表備份匯進來的（tools/month_base.mjs）
CREATE TABLE earned_base (
  month       TEXT NOT NULL,                    -- 2026-12（台灣時間）
  line_id     TEXT NOT NULL,
  kind        TEXT NOT NULL,                    -- 跟 player_earned 的 kind 一樣（xitou、clean…）
  times       INTEGER NOT NULL DEFAULT 0,
  total       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (month, line_id, kind)
) STRICT, WITHOUT ROWID;

-- 每個月每個人每種遊戲的最佳成績：跟 board_best 一樣，寫打工紀錄時順手更新（看後端收到的時間算哪個月）
-- best 的形狀跟 board_best 一樣；top 是這個月一輪賺最多（菜園、早餐、甜點的「最高分」用，總榜是讀錢包的 best）
CREATE TABLE board_month (
  month       TEXT NOT NULL,
  game        TEXT NOT NULL,
  line_id     TEXT NOT NULL,
  best        TEXT NOT NULL DEFAULT '{}',
  top         INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (month, game, line_id)
) STRICT, WITHOUT ROWID;

-- 稱號：每個月打工・榜「全部」賺最多第一名（同分都算），月初排程發，永久留著
CREATE TABLE titles (
  line_id     TEXT NOT NULL,
  month       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'work',
  amount      INTEGER NOT NULL DEFAULT 0,        -- 那個月賺多少
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (line_id, month, kind)
) STRICT, WITHOUT ROWID;

-- 排程記得「現在是哪個月」：換月那一輪才抄底、發稱號。一開始就是 2026-12，免得部署當下把 12/17 的錢當成 12 月的底
INSERT INTO kv (key, value, updated_at) VALUES ('boardMonth', '2026-12', 0)
  ON CONFLICT (key) DO NOTHING;
