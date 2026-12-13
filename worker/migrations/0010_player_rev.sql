-- 玩家的版本號（2026-12-13）：每寫一次加一。兩支手機同時改同一個人，後寫的會發現版本不對、整包重讀重算，取代 Apps Script 的排隊
-- 用法見 worker/src/d1/book.js。所有會改 players 的程式都要經過那裡，不要自己寫 UPDATE players
ALTER TABLE players ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
