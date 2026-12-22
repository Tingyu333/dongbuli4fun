# D1 資料表設計（第 2 階段第一步，2026-12-11）

結構檔在 `worker/migrations/0001～0009`，一個領域一個檔。這份說「試算表哪張分頁搬到哪張表」和「跟計劃書不一樣的地方」。改了結構就改這份。

用本機的 SQLite 3.54 從頭跑過全部 9 個檔：31 張表、28 個索引都建得起來。也試過四個規則：錢不夠扣不下去、同一個同步編號只加一次、每天那張聚寶盆刮第二次會被擋、錢包欄位塞文字會被拒絕。

## 共同規矩

- 每張表都是 `STRICT`：型別寫死，塞錯型別直接失敗，不會像試算表那樣自己轉成日期。
- 時間點一律存 UTC 毫秒（`INTEGER`，欄名 `…_at`）；「台灣的哪一天」（入住日、訪客簿的 day、聚寶盆的 day）存 `'YYYY-MM-DD'` 文字。
- 錢一律整數。扣錢寫 `UPDATE players SET money = money - ? WHERE line_id = ? AND money >= ?`，改到 0 列就是錢不夠。
- 「一天一次」「一人一次」用唯一索引，交給資料庫擋，不靠程式先讀再判斷。
- 欄名撞到 SQL 保留字的加底線：`news_lines.on_`、`visits.like_`。
- 只有自己頁面整包讀寫的存 JSON（`TEXT`，欄名照舊），要跨玩家查、加總、排序的才拉成欄。

## 分頁 → 資料表

| 試算表分頁 | D1 | 檔案 | 備註 |
| --- | --- | --- | --- |
| Players | `players`、`player_earned`、`wallet_syncs` | 0002 | `earned` JSON（`{ kind: { times, total, best } }`）拆成每人每種一列；`syncs` 拆成 `wallet_syncs`（主鍵就是不重複）；`gongde`、`shop`、`stock`、`coin` 留 JSON；M、N 欄的暱稱、頭像變成 `nick`、`avatar`；0010 多一欄 `rev`（每寫一次加一，擋兩支手機同時寫，見 `worker/src/d1/book.js`） |
| Sessions | `sessions` | 0002 | 也取代 CacheService 裡的通行證快取 |
| PerkLib、Perks | `perk_lib`、`perks` | 0002 | |
| Bookings | `bookings` | 0003 | 入住、退房存文字日期；電話存文字（不用再加「'」） |
| Tickets | `tickets` | 0003 | 主鍵 `(booking_id, seat)` |
| Reviews | `reviews` | 0003 | |
| Washes、Cleans、Farms、Wifis、Zaocans、Desserts、Stacks、Ships、Mines、Fishes、Gongde | `work_logs` | 0004 | 多一欄 `game`；共同欄位（`line_id`、`device`、`at`、`total`、`grade`、`mode`、`ms`）拉成欄，其他放 `data` JSON，key 照原本的欄位標題；0011 多一個索引給擋重送用（遊戲＋手機＋時間） |
| （新後端才有） | `saves` 的 `game = 'fish'` 那一列 | 0008 | 魚缸雲端存檔（2026-12-18）：不用新表，舊後端不認得 `fishLoad`，退回去就照舊只存手機 |
| （新後端才有） | `saves` 的 `game = 'ginna'` 那一列 | 0008 | 囝仔・養雲端存檔（2026-12-22）：不用新表，舊後端不認得 `ginnaLoad`，退回去就照舊只存手機 |
| （新後端才有） | `earned_base`、`board_month`、`titles` | 0015 | 月榜和打工王稱號（2026-12-17）：月初的錢包底、這個月的最佳成績、稱號。試算表沒有對應的分頁，退回舊後端會不見，見 `worker/README.md`「月榜」 |
| Board | `board_best`、`board_cache` | 0004 | 不再記「讀到第幾列」；匯入時 `sheets2sql.mjs` 用同一套比法從整份紀錄（含封存的）重算；寫紀錄時順手更新每人每遊戲的最佳成績，`best` JSON 形狀跟現在 `BOARD_SOURCES` 算出來的一樣 |
| 封存的舊紀錄（另一份試算表，`archiveLogs()` 搬過去的） | `work_logs` | 0004 | 匯入時一起匯，D1 有 500 MB，不用再封存 |
| Bonuses、BonusClaims | `bonuses`、`bonus_claims` | 0005 | 主鍵 `(code, device)`＝一台裝置只能領一次 |
| Hongbao、HongbaoClaims | `hongbao`、`hongbao_claims` | 0014 | 紅包・發（2026-12-15）。搶一次的唯一索引 `(code, line_id)` |
| Jubao、JubaoGifts | `jubao`、`jubao_gifts` | 0005 | 每天那張用部分唯一索引 `(line_id, day) WHERE kind = ''` |
| Policies | `policies` | 0005 | |
| Prices | `stock_prices` | 0006 | 一個時段一列，十檔價錢放 JSON |
| Trades | `stock_trades` | 0006 | |
| News、NewsLines | `news`、`news_lines` | 0006 | 晚報一天兩則（兩檔各一則），主鍵 `(day, seq)`，seq 是當天第幾則（照原本列的順序）。第一版設計成一天一篇，真資料匯出來才發現 |
| CoinTrades | `coin_trades` | 0006 | |
| SportMatches、Bets | `sport_matches`、`bets` | 0007 | `Bets` 的封存分頁也一起匯 |
| Saves | `saves` | 0008、0013 | 整份一列 JSON，不用再切 7 格、加「~」；主鍵 `(game, line_id)`。`ver` 是寫過幾次（防同時寫，試算表沒有這欄） |
| IslandLog | `island_log` | 0008 | |
| Visits、Postcards、Steals | `visits`、`postcards`、`steals` | 0008 | `host`、`guest`、`sender`、`thief` 是玩家的公開代號（12 碼），不是 LINE 代號；訪客簿 `(host, guest, day)`、前夫 `(thief, host, day)` 唯一 |
| Wishes | `wishes` | 0009 | |
| （試算表沒有，新後端自己的） | `mails`、`limits` | 0012 | 待寄的信（寄完整列刪掉；`sent_at` 是「什麼時候拿去寄的」）、拿電話查訂房的次數限制，還有後台的通行證（只存雜湊）和登入錯幾次（2026-12-14）。都有個資（電話、Email），重匯時整張清空 |
| （指令碼屬性裡不是密碼的：公告、開關、統計、國安基金……） | `kv` | 0001 | 後端 `2026-12-13a` 起 `gaExport` 會匯（`EXPORT_PROPS` 那幾個），`value` 存屬性原本的文字；密碼放 Worker secret |
| 對帳（`econReport()` 每次重寫的報表） | 不搬 | | 搬過去改成 admin 後台直接用 SQL 算 |

## 跟計劃書不一樣的地方

- **31 張表，不是約 25 張**：計劃書的表沒列 `news_lines`、`perk_lib`、`board_cache` 這種小表，大領域的分法沒變。
- **股市持股、掛單先不拆表**：計劃書寫拆成 `stock_holdings`、`stock_orders`。照「存 JSON 還是拆成表」的原則，持股只有股市頁整包讀寫，留在 `players.stock`；排程要找「有掛單的人」用 `players.stock_open` 這一欄（有索引）就好，不用打開每個人的 JSON。紀念幣同理（`coin`、`coin_open`）。以後真的要跨玩家統計持股再拆。
- **報價一個時段一列**：計劃書寫索引 `(code, at)`，那是「每檔每時段一列」。D1 照列數算額度，讀最近 n 個時段會變成 10 倍的列數，所以改成一個時段一列、十檔放 JSON。

## 還沒定、寫程式時再確認

- `work_logs.data` 裡哪些欄位排行榜要用：照 `BOARD_SOURCES` 一個遊戲一個遊戲搬，搬的時候順便把要用的寫進 `board_best`。
- 每個遊戲的 `total` 意思不完全一樣（功德是捐多少），照原本欄位搬，不換算。
## 匯入工具（2026-12-11）

不用一張一張匯出 CSV：後端 `gaExport`（admin 才叫得到）一次回整份分頁＋封存的舊紀錄，admin 後台「搬家・匯出」下載成 JSON，`worker/tools/sheets2sql.mjs` 照這份對照轉成 SQL，`wrangler d1 execute --file` 匯進去。步驟在 `worker/README.md`。

- 日期格子匯出成 `{ $t: 毫秒 }`，工具才分得出是時間點還是「台灣的哪一天」（加 8 小時再取日期）。
- 打工紀錄照標題列對欄位（欄位常常往後加）；其他分頁照 `Code.gs` 的欄位位置。
- 小島存檔：F 欄前後有「~」就接上 K～Z 欄，接完確認是完整的 JSON 才匯。
- 主鍵、唯一約束重複的列留第一筆，其他列在報告裡（例如以前同一天刮了兩張聚寶盆）。
- 用假資料測過（29 萬字、夾 emoji 和單引號的小島存檔、試算表轉成日期的入住日、封存的打工紀錄和注單）：SQLite 和 Cloudflare 本機 D1 都匯得進去，存檔接回來一字不差，入住日沒有差一天。**2026-12-11 用真資料跑過**：2.7 MB 的匯出檔，除了晚報（改成一天多則）以外一次就過；本機 D1 和 Cloudflare 上的 `dongbuli-test` 都匯進去了，十個總數跟試算表一樣。現在存檔最大一份 2.8 萬字，還沒有拆格的。整份匯一次 Cloudflare 算寫入 2.4 萬列（約一天額度的四分之一），不要每天重匯。
