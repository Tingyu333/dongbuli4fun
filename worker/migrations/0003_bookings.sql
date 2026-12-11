-- 訂房、入住券、留言（原本 Bookings、Tickets、Reviews）
-- 入住、退房是「台灣的哪一天」，不是時間點，存 'YYYY-MM-DD' 文字（以前試算表會把它轉成日期、差一天）

CREATE TABLE bookings (
  id              TEXT PRIMARY KEY,
  room_name       TEXT NOT NULL DEFAULT '',
  guest_name      TEXT NOT NULL,
  phone           TEXT NOT NULL DEFAULT '',     -- 文字，09 開頭的 0 不會不見
  email           TEXT NOT NULL DEFAULT '',
  guests          INTEGER NOT NULL DEFAULT 1,
  check_in        TEXT NOT NULL,                -- YYYY-MM-DD
  check_out       TEXT NOT NULL,                -- YYYY-MM-DD
  status          TEXT NOT NULL DEFAULT 'pending',
  confirm_mailed  INTEGER,                      -- 確認信寄出的時間
  created_at      INTEGER NOT NULL
) STRICT;
CREATE INDEX bookings_check_in ON bookings (check_in);

-- 入住券：一筆訂房幾個座位，誰領了哪一個（同一筆訂房同一個座位只有一張）
CREATE TABLE tickets (
  booking_id  TEXT NOT NULL,
  seat        INTEGER NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  email       TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (booking_id, seat)
) STRICT;

CREATE TABLE reviews (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  rating      INTEGER NOT NULL,
  message     TEXT NOT NULL,
  created_at  INTEGER NOT NULL
) STRICT;
