-- 訂房、留言、許願搬家用（2026-12-14，第六批）

-- 待寄的信：跟訂房、取消寫在同一筆交易，不會訂到了卻沒有通知。sent_at 空的是還沒寄。
-- 現在**沒有人寄**（寄信入口是搬家第 4 階段，還是由 Apps Script 用 Gmail 寄、照舊有每日上限）。
-- 主人的信箱不存在這裡。信裡有電話、Email：寄完要清掉，切換夜重匯時也會整張清空，測試的信不會寄出去。
CREATE TABLE mails (
  id          INTEGER PRIMARY KEY,
  kind        TEXT NOT NULL,                    -- owner：寄給主人自己
  subject     TEXT NOT NULL,
  body        TEXT NOT NULL,
  sent_at     INTEGER,
  created_at  INTEGER NOT NULL
) STRICT;

-- 每小時最多幾次：只給「拿電話查訂房、取消訂房」用，防別人一直猜電話，所以要記在資料庫，不能只記在 Worker 的記憶體（各地分開算）。
-- 其他的限流防的是網頁出錯狂送，記在記憶體就好（host.js 的 limitCache）。
CREATE TABLE limits (
  key    TEXT PRIMARY KEY,                      -- lim:lookupAll:年月日時 ……（跟 Code.gs 的快取名字一樣）
  n      INTEGER NOT NULL,
  until  INTEGER NOT NULL                       -- 過了就可以刪（寫的時候順手刪）
) STRICT, WITHOUT ROWID;
