-- 存檔多一個「寫過幾次」（2026-12-14）。rev 是給手機看的版本，客人蓋章（小日記多一行）、前夫偷租會改島主的存檔但不加 rev，
-- 所以防「兩邊同時寫」要另外記：每寫一次加一，寫的時候發現跟剛才讀的不一樣就整包重來。
ALTER TABLE saves ADD COLUMN ver INTEGER NOT NULL DEFAULT 0;
