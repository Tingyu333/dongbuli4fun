-- 許願池（原本 Wishes）
CREATE TABLE wishes (
  id          TEXT PRIMARY KEY,
  line_id     TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT '',
  text        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new',
  reply       TEXT NOT NULL DEFAULT '',
  replied_at  INTEGER,
  voters      TEXT NOT NULL DEFAULT '[]',        -- 投票的人（最多留 2000 個），只有這一頁整包用
  hidden      INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX wishes_status ON wishes (status, created_at);
CREATE INDEX wishes_line_id ON wishes (line_id, created_at);
