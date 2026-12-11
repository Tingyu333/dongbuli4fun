-- 運動・押（原本 SportMatches、Bets）

CREATE TABLE sport_matches (
  id          TEXT PRIMARY KEY,
  no          TEXT NOT NULL DEFAULT '',         -- 第幾場（原本存成文字）
  date        TEXT NOT NULL,                    -- 台灣的 YYYY-MM-DD
  time        TEXT NOT NULL DEFAULT '',
  start_at    INTEGER,
  venue       TEXT NOT NULL DEFAULT '',
  home        TEXT NOT NULL,
  away        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT '',
  home_sets   INTEGER,
  away_sets   INTEGER,
  updated_at  INTEGER,
  manual      TEXT NOT NULL DEFAULT ''           -- 主人手動改過比分
) STRICT;
CREATE INDEX sport_matches_date ON sport_matches (date);

CREATE TABLE bets (
  id          TEXT PRIMARY KEY,
  line_id     TEXT NOT NULL,
  match_id    TEXT NOT NULL,
  kind        TEXT NOT NULL,
  pick        TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  payout      INTEGER NOT NULL DEFAULT 0,
  settled_at  INTEGER,
  result      TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL
) STRICT;
CREATE INDEX bets_match ON bets (match_id, status);
CREATE INDEX bets_line_id ON bets (line_id, created_at);
