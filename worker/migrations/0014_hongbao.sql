-- 紅包・發（2026-12-15）：玩家用自己錢包的錢發紅包，拼手氣。原本的分頁 Hongbao、HongbaoClaims（Code.gs 的 hbSend 那一段）

CREATE TABLE hongbao (
  code        TEXT PRIMARY KEY,
  sender      TEXT NOT NULL,                    -- 發的人的 line_id（不回給網頁）
  name        TEXT NOT NULL DEFAULT '',         -- 發的時候的暱稱、頭像
  avatar      TEXT NOT NULL DEFAULT '',
  picture     TEXT NOT NULL DEFAULT '',
  amount      INTEGER NOT NULL,                 -- 總額
  n           INTEGER NOT NULL,                 -- 幾份
  note        TEXT NOT NULL DEFAULT '',
  left_amount INTEGER NOT NULL,                 -- 還剩多少錢
  left_n      INTEGER NOT NULL,                 -- 還剩幾份
  status      TEXT NOT NULL DEFAULT 'open',     -- open、done（搶完）、back（過期退回）
  expires_at  INTEGER NOT NULL,
  refund      INTEGER NOT NULL DEFAULT 0,       -- 退回多少
  mode        TEXT NOT NULL DEFAULT 'luck',
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX hongbao_sender ON hongbao (sender);
-- 排程找過期沒搶完的
CREATE INDEX hongbao_open ON hongbao (expires_at) WHERE status = 'open';

-- 誰搶到多少。一個人一包只能搶一次：資料庫保證
CREATE TABLE hongbao_claims (
  id          INTEGER PRIMARY KEY,
  code        TEXT NOT NULL,
  line_id     TEXT NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  avatar      TEXT NOT NULL DEFAULT '',
  picture     TEXT NOT NULL DEFAULT '',
  amount      INTEGER NOT NULL,
  created_at  INTEGER NOT NULL
) STRICT;
CREATE UNIQUE INDEX hongbao_claims_once ON hongbao_claims (code, line_id);
CREATE INDEX hongbao_claims_line_id ON hongbao_claims (line_id);
