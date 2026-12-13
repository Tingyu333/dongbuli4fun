# 丼步喱後端搬家計劃書：Apps Script → Cloudflare Workers＋D1

2026-12-10 寫，2026-12-11 從 Claude 文件轉進 repo（原稿：https://claude.ai/artifact/6U6ZAStfjwis6THkQcvCyT ；之後以這份為準，改了計劃就改這份）。

> 給之後的 Claude：開始搬家的任何一步前先讀完這份，也要照 `CLAUDE.md` 的規則（回覆只用繁體中文、密碼只放 Worker secret 和 Apps Script 指令碼屬性、repo 是公開的）。

## 摘要

建議把後端從 Apps Script＋Google Sheets 搬到 Cloudflare Workers＋D1，分五個階段做，全程用免費方案。實測 12/9 一整天讀了試算表 55,711 列，只佔 D1 免費額度（一天 500 萬列）的 1.1%，讀取量不是問題。

- **為什麼搬**：Apps Script 每次請求都有固定的等待時間，而且會整個卡住，12/10 下午就發生過，玩家只能對著讀取畫面等，我們這邊也修不了。
- **怎麼搬**：先讓 Worker 當「前門」，原封不動轉給 Apps Script，網頁改成都打 Worker。新後端蓋好、平行測過之後，在 Worker 裡切一個開關就換過去，網頁不用再改，要退回也是切回開關。
- **留在 Google 的**：用 Gmail 寄信、每天備份到雲端硬碟，這兩件 Apps Script 做得最順，繼續由它做。
- **最大的工作**：101 種請求、37 張分頁、約 7,600 行後端程式要改寫成 SQL。粗估 3～5 週，照「Claude 寫、你審、你部署」的節奏。
- **最大的風險**：Workers 免費版每次請求只有 10 毫秒 CPU、每天 10 萬次請求、D1 每天只能寫 10 萬列。寫入量和請求數還沒量過，第 0 階段要先量。

## 現況

現在的後端是一支 Apps Script，資料全部放在一份 Google 試算表裡。網站越做越大，每次請求都要等 Apps Script 開機、再把整張分頁讀進來找資料。

| 項目 | 數量 |
| --- | --- |
| 後端程式 | `Code.gs` 6,202 行＋`XiaodaoRules.gs`，共約 7,600 行 |
| 請求種類 | 101 種（`doPost` 的 `type`，加上 `doGet` 3 種） |
| 試算表分頁 | 37 張（Players、Saves、Sessions、各遊戲紀錄、股市、運動、小島…） |
| 寫死 `API_URL` 的網頁 | 24 頁，加上 `assets/line.js` |
| 用到的 Google 服務 | 試算表、CacheService（72 處）、PropertiesService（40 處）、LockService、UrlFetchApp（5 處）、MailApp（3 處）、DriveApp、觸發器 |
| 讀取量（實測） | 12/9 全天 55,711 列；12/10 到下午 3 點 26,584 列 |
| 寫入量 | 還沒量（寫入的地方有 144 處） |
| 一天請求數 | 看 admin 後台「流量」，還沒整理進來 |

**慢的原因**有兩個：Apps Script 每次請求本身就要等一段時間，冷啟動更久；另外有 20 處把整張分頁讀進來再找，列數越多越慢。**不穩的原因**是 Google 那邊偶爾整個卡住，例如 12/10 下午後台和公司頁都卡在讀取中，Apps Script 的統計頁也讀不到，這種時候我們什麼都不能做。

**外部連線**（搬家後要在 Worker 裡重做）：LINE 登入驗證（2 處）、TPVL 比分、紀念幣價格檔、匯出 xlsx 備份。

## 目標架構

網頁照舊放在 GitHub Pages，所有請求改打一支 Cloudflare Worker，資料放在 D1（SQLite）。Apps Script 只留下寄信和備份兩件事，由 Worker 或排程呼叫。

```
手機網頁（GitHub Pages，api.js 指到 Worker）──所有請求──▶ ┌──────────────────────┐ ──寄信──▶ Apps Script（只會寄信、每天備份）
LINE bot（只讀、只回覆）────────────公開房況──▶ │ Cloudflare Worker    │ ◀─拉匯出檔─     │            │
                                                │ 101 種請求            │                 ▼            ▼
                                                │ 每 5 分鐘一個排程     │               Gmail   雲端硬碟（唯讀鏡像）
                                                │ 密碼放 secret         │
                                                └──────────┬───────────┘ ──fetch──▶ 外部服務（LINE 登入驗證、TPVL 比分、價格檔）
                                                           │ SQL
                                                    D1（SQLite，約 25 張資料表，可還原 7 天內）
```

網頁和 LINE bot 都只認 Worker；Worker 讀寫 D1，需要寄信時叫 Apps Script，Apps Script 每天從 Worker 拉一份資料存成雲端硬碟裡的試算表。

**免費額度**（2026-12 查的 Cloudflare 官方文件）

| 項目 | 免費額度 | 我們的情況 |
| --- | --- | --- |
| Worker 請求數 | 每天 10 萬次 | 待量（看「流量」） |
| Worker CPU | 每次請求 10 毫秒（等資料庫、等網路不算） | 規則計算、排行榜要小心 |
| 對外連線＋D1 查詢 | 每次請求 50 次 | 一般請求 1～5 次，夠 |
| 排程（Cron Trigger） | 整個帳號 5 個，時間是 UTC | 現在剛好 5 個排程，要合併 |
| D1 讀取 | 每天 500 萬列 | 12/9 用 5.6 萬列（1.1%） |
| D1 寫入 | 每天 10 萬列 | 待量 |
| D1 容量 | 每個資料庫 500 MB，帳號共 5 GB | 試算表全部資料遠小於這個 |
| D1 時光倒流（還原到某個時間點） | 7 天 | 當作第一層備份 |

免費額度每天台灣時間早上 8 點（UTC 0 點）重置，超過就整天不能用到重置為止。

**每項 Google 服務的替代方案**

| 現在用的 | 搬家後 |
| --- | --- |
| 試算表分頁 | D1 資料表 |
| LockService（排隊） | D1 一次只有一個寫入者；扣錢用「有夠才扣」的條件式 UPDATE，多筆寫入用 `batch()`（全部成功或全部不算） |
| CacheService（通行證、排行榜、計數） | 通行證放 D1 `sessions` 表；排行榜放 D1 `board_cache` 表；限流計數改用 Cloudflare 內建統計 |
| PropertiesService（密碼） | Worker 的 secret（`wrangler secret put`），不進程式碼也不進 repo |
| PropertiesService（公告、開關、統計） | D1 `kv` 表 |
| UrlFetchApp（LINE、TPVL、價格檔） | Worker 的 `fetch()` |
| MailApp（用 Gmail 寄信） | 留在 Apps Script：Worker 帶密鑰呼叫它的 `doPost`，它只負責照模板寄信、照舊有每日上限 |
| 觸發器（排程） | Cron Trigger，一個每 5 分鐘的排程裡看時間分派晚報、派彩、每月清理 |
| 每天備份成 xlsx 到雲端硬碟 | 留在 Apps Script：每天去 Worker 拿一份匯出資料，寫成雲端硬碟裡的試算表（也當作你平常看資料用的唯讀鏡像） |
| LINE bot 讀 Bookings | LINE bot 改呼叫 Worker 的公開房況 API（本來就只讀公開資料） |

## 資料庫設計

37 張分頁收成約 25 張資料表。最大的改變是十一種打工、魚缸、功德紀錄併成一張 `work_logs`，排行榜不再每 5 分鐘掃整張表，改成寫紀錄時順手更新 `board_best`。

| 領域 | 現在的分頁 | D1 資料表 | 主要索引 |
| --- | --- | --- | --- |
| 帳號、錢包 | Players、Sessions | `players`、`sessions`、`player_earned`（每人每種收入一列）、`wallet_syncs`（同步編號不可重複） | `line_id`、`session` |
| 道具 | Perks、PerkLib | `perks`、`perk_lib` | `line_id` |
| 存檔（公司、小島） | Saves | `saves`（存檔 JSON 放一欄，一列最多 2 MB，不用再拆成很多格） | `(game, line_id)` |
| 打工、魚缸、功德紀錄 | Washes、Cleans、Farms、Wifis、Zaocans、Desserts、Stacks、Ships、Mines、Fishes、Gongde | `work_logs`（多一欄 `game`） | `(game, line_id)`、`(game, at)` |
| 排行榜 | Board | `board_best`（每人每遊戲一列最佳成績）、`board_cache` | `(game, best)` |
| 訂房 | Bookings、Tickets、Reviews | `bookings`、`tickets`、`reviews` | `check_in`、`booking_id` |
| 紅包、聚寶盆 | Bonuses、BonusClaims、Jubao、JubaoGifts | `bonuses`、`bonus_claims`、`jubao`、`jubao_gifts` | `(code, line_id)`、`(line_id, date)` |
| 股市 | Prices、Trades、News、NewsLines | `stock_prices`、`stock_trades`、`stock_holdings`、`stock_orders`、`news`、`news_lines` | `(code, at)`、`line_id` |
| 紀念幣 | CoinTrades | `coin_trades` | `line_id` |
| 運動、保險 | SportMatches、Bets、Policies | `sport_matches`、`bets`、`policies` | `match_id`、`line_id` |
| 小島社交 | Visits、Postcards、Steals、IslandLog | `visits`、`postcards`、`steals`、`island_log` | `(host, at)`、`line_id` |
| 許願池 | Wishes | `wishes` | `status` |
| 設定、公告、開關 | （指令碼屬性） | `kv` | `key` |

**設計原則**

- 每張表都有 `line_id` 索引：現在找一個人的資料要掃整張表，改成直接查到。
- 錢一律用整數存，扣錢寫成 `UPDATE players SET money = money - ? WHERE line_id = ? AND money >= ?`，扣不到就是錢不夠，不用另外排隊。
- 時間一律存 UTC 的毫秒數，顯示時再轉台灣時間，避免現在試算表自動把字串轉成日期、差一天的問題。
- 遊戲各自不同的欄位放進 `data` JSON 欄，不用每種遊戲開一張表；要排名的數字才拉成獨立欄位。
- 結構用 migration 檔管理，放在 repo 的 `worker/migrations/`，可以重跑、可以在本機先試。

### 從試算表搬過來要改掉的寫法

現在很多存法是為了遷就試算表的限制，搬到 D1 以後這些限制都沒了。

| 現在怎麼存 | 問題 | 改成 |
| --- | --- | --- |
| `Players` 一列塞 `earned`、`gongde`、`shop`、`syncs`、`stock` 五包 JSON | 改一個數字也要整包讀出來再寫回去；沒辦法用條件查 | 拆成 `player_earned`、`stock_holdings`、`stock_orders` 等小表；`gongde`、`shop` 這種只有自己頁面整包用的可以留 JSON |
| 小島存檔約 22 萬字，切成 7 格、每格前後加「\~」 | 一格最多 5 萬字、匯出 xlsx 會截斷、怕被當公式 | 整份放一欄 JSON（D1 一列可放 2 MB），不再拆格、不再加「\~」 |
| `Board` 分頁記每張紀錄表「讀到第幾列」，每 5 分鐘掃新的列；90 天前的紀錄搬去另一份試算表 | 繞一大圈；封存以後要靠 `Board` 記住成績 | 寫紀錄時順手更新 `board_best`，排行榜用索引查前幾名；D1 有 500 MB，不用封存 |
| 十一種打工紀錄各一張寬表，`Ships` 寫到 AQ 欄 | 每加一個遊戲就多一張表、多一套讀法 | 一張 `work_logs`：共同欄位獨立成欄，各遊戲特有的放 `data` JSON |
| 試算表自動轉型：日期差一天、玩家代號要設成文字、「=」開頭當公式 | 每個地方都要記得防 | 欄位型別寫死：時間存 UTC 毫秒數、代號存文字 |
| 「每天一次」「一人一次」「同一個同步編號只加一次」都靠程式先讀再判斷 | 人多同時送要排隊，漏了一個地方就會重複 | 加唯一約束，例如 `(line_id, 日期)`、`(code, line_id)`、`sid`，資料庫保證不重複 |

### 存 JSON 還是拆成表

**原則：一次整份讀、整份寫，而且只有一個頁面用的，存 JSON；要跨玩家查詢、加總、排序的，才拆成表。**

D1 是照「列數」計算額度，不是照資料大小。整份存檔存成一列 JSON，讀一次、寫一次都只算 1 列，不管裡面有多少字。

**小島存檔先維持一列 JSON。** 教科書的做法是拆成家具型錄、每件家具一列，展示櫃再用一張對照表記哪一格放哪件藏品。但這樣有 600 件家具的島，每開一次就要讀 600 列；一天開 2,000 次就是 120 萬列，佔每天讀取額度的四分之一。小島規則（`XiaodaoRules`）和網頁本來就整份存檔一起算、一起畫，拆開也不會變快。

- 要跨玩家比的數字另外拉成欄位，寫存檔時順手更新：身價、家具件數、收藏了幾款。
- 以後真的需要「全站每款家具賣了幾件」這種統計，再加型錄表和明細表，從 JSON 補建。

## 搬家步驟

五個階段，每個階段結束時網站都是好的，可以停在那裡。重點是第 1 階段就把網頁改打 Worker，之後的切換和退回都在 Worker 裡做，不用等 LINE 內建瀏覽器的舊快取退掉。

**不分領域逐步搬的原因**：幾乎每種請求都會動到錢包（`players`），如果一半在 D1、一半在試算表，錢會對不上。所以資料一次整個搬，但拆成「先換前門、再蓋新家、最後一晚切換」。

1. **第 0 階段：準備**（玩家感覺不到）
   - 埋點多記「寫了幾列」，和流量一起看一週，確認每天請求數和寫入量都在免費額度的一半以內。
   - 24 頁寫死的 `API_URL` 收成一支 `assets/api.js`，以後換網址只改一個地方。
   - 你開 Cloudflare 帳號；repo 新增 `worker/` 資料夾（Worker 程式、資料表結構、匯入工具）。
   - 過關條件：額度算得過來；全部頁面用 `api.js` 一切正常。
   - **進度（2026-12-11）**：寫入量埋點（`Code.gs` 139 處寫表包上 `_wv`／`_w1`／`_wn`，後端 `2026-12-11a`）、admin 後台「D1 額度・試算」「寫入・量」、`assets/api.js`（28 頁改載它，網址只剩這一處）、`worker/` 骨架（轉送用的 `src/index.js`、`wrangler.toml`、`migrations/0001_kv.sql`、`README.md`）都做好了。還要：你部署新版 Apps Script、開 Cloudflare 帳號，然後看一週數字。後端 `2026-12-11a` 12/11 上午部署好了，Cloudflare 帳號也開了。
2. **第 1 階段：換前門**
   - 部署一支只會轉送的 Worker：收到什麼就原封不動轉給 Apps Script。
   - `api.js` 改打 Worker，所有 `?v=` 換新。
   - 過關條件：跑一週，錯誤率和現在一樣；LINE 內建瀏覽器都拿到新版。
   - **進度（2026-12-11）**：使用者選「部署好後端就做」，沒等第 0 階段看滿一週（轉送用的 Worker 不寫 D1，只佔請求數）。Worker 部署在 `https://dongbuli-api.tingyu-wu-global.workers.dev/`，POST、GET、OPTIONS 都測過；`assets/api.js` 改打它（`api.js?v=20261211b`）。實測直接打 Apps Script 和透過 Worker 都是 2～3 秒，多一站沒有明顯變慢。wrangler 4 要 Node v22 以上；這台 Mac 原本預設 v20，第一次部署借了 Homebrew 的 Node，之後用 nvm 把預設升到 v26 長期支援版（`lts/*`）。
3. **第 2 階段：蓋新家**（工作量最大）
   - 依領域把 101 種請求改寫成 Worker＋D1，回傳格式跟現在一字不差。
   - 匯入工具：試算表每張分頁匯出成 CSV，轉成 SQL 匯進 D1。
   - 測試用的 D1 匯一份真資料；網址加 `?backend=d1` 就打新後端，只有你試。**不要每天重匯**（2026-12-11 量的：整份匯一次寫 2.4 萬列，先清空再匯要再加上刪除的份，約佔一天寫入額度的一半，正式上線後跟網站共用額度），需要新資料時才重匯。
   - 影子比對：只讀的請求（排行榜、報價、存檔讀取）Worker 同時問新舊兩邊，結果不一樣就記下來。
   - 過關條件：影子比對連續 3 天沒有差異；你用 `?backend=d1` 每個遊戲都玩過一輪。
   - **進度（2026-12-11）**：使用者估寫入不會超過 5%，不等一週就開始。資料表結構寫好了（`worker/migrations/0002～0009`，31 張表），分頁對照和跟這份不一樣的地方寫在 `docs/plans/backend-d1/schema.md`。下一步：匯入工具。
   - **進度（2026-12-11 下午）**：匯入工具做好了：後端 `gaExport`（`2026-12-11b`）、admin 後台「搬家・匯出」、`worker/tools/sheets2sql.mjs`，用假資料測過（見 `schema.md`）。還沒用真資料跑。下一步：在 Cloudflare 建測試用的 D1，匯一份真資料；然後開始一個領域一個領域改寫請求。
   - **進度（2026-12-11 15:00）**：後端 `2026-12-11b` 部署了，真資料匯出 2.7 MB → SQL 3.9 MB。第一次轉發現晚報是一天兩則（設計成一天一篇是錯的），改成主鍵 `(day, seq)`。Cloudflare 上建了 `dongbuli-test`（`wrangler.toml` 的 `DB`），31 張表建好、真資料匯進去：玩家 18、打工紀錄 6,188、存檔 15……對帳十個數字（玩家數、錢包總額、花掉、賺到、紀錄筆數、打工總收入、存檔字數和份數、押注總額、股價筆數）跟試算表完全一樣。資料 9,888 列、Cloudflare 算寫入 23,998 列（索引約 2.4 倍，admin 後台估 ×3 夠保守）。下一步：一個領域一個領域改寫請求，先從只讀的開始。
   - **額度（2026-12-13）**：量了兩天，寫入 12/11 1,159 列、12/12 1,123 列，約佔 D1 免費額度 3.5%（已估 ×3），其中大半是排行榜每 5 分鐘的排程，搬家後會消失。
   - **進度（2026-12-13）**：只讀的第一批搬好了，12 種：首頁月曆、留言板、入住券、公告、許願池、排行榜、股市／紀念幣／運動行情、保險、聚寶盆、ping。網址帶 `?backend=d1` 才走新的，網頁還沒接。算法用 `worker/tools/gen_rules.mjs` 從 `Code.gs` 自動抽，搬家期間規則只有一份。`worker/tools/compare.mjs` 用真資料比了五百多次，一字不差。新的約 0.4～1 秒，舊的 2～4 秒。
   - **進度（2026-12-13 下午）**：登入、登出、暱稱頭像、錢包同步搬好了（`worker/src/d1/account.js`、`book.js`）。真資料隨機送 12,000 包，新舊回的內容和最後存進去的每一欄都一樣；40 包同時送一塊沒少、同一包送 25 次只加一次、8 支手機同時第一次登入只開一個帳號；線上的測試資料庫也實測過。網頁加了測試模式（`assets/api.js`，`?backend=d1`），存檔跟真的完全分開。**改了原本的計劃**：測試模式下還沒搬的請求直接回錯誤，不轉給 Apps Script，不然測試會動到真資料。
   - **手機實測（2026-12-13）**：使用者用測試模式真的登入 LINE 成功，對到原本的帳號、沒有多開一個。打一場坐洗・泡，錢包和坐洗部的總額加的數字一樣、次數加一，其他欄和其他玩家都沒動。登入和錢包這一批算過關。
   - **進度（2026-12-13 傍晚）**：打工、魚缸、功德紀錄（11 種）搬好了（`worker/src/d1/logs.js`）。隨機送 10,000 次，存進去的 10,422 筆每一欄、中途比的 100 次排行榜都一樣；同時破紀錄、同時送同一場也對。排行榜改成寫紀錄時順手更新，不用再等 5 分鐘的排程。使用者用手機在測試模式打了一場蹭・網：紀錄存了一筆、工資和錢包對得上、排行榜有動。
   - **舊資料裡的重複**：有 14 場打工紀錄隔幾小時到幾天重送、存了兩次（舊後端只記 6 小時）。匯入照原樣留著；新後端查資料庫，隔多久都擋得住。
   - **還沒做、之後要處理的**：
     - 紀錄的「每小時最多幾次」記在 Worker 的記憶體，各地分開算，只能防網頁出錯狂送。
     - `wallet_syncs` 只加不刪，排程搬過去時要加一條：刪掉 30 天以前的。
     - 同一個人同一秒擠進十幾包時，重讀重算會用到 12～24 毫秒（單獨一包大多 2～4 毫秒）；平常不會發生，沒被 Cloudflare 擋過。
     - 新後端的股價、晚報、賽程只讀不補，要等排程搬過去；在那之前測試資料庫停在最後一次匯入。
     - 運算時間大多 1～6 毫秒，但 Worker 剛醒來的第一次會到 12～18 毫秒，超過免費版的 10 毫秒（2026-12-13 量的時候都沒被擋）。排行榜最重，接正式流量前要再壓，例如算好存 `board_cache`。
     - 自己的股票、紀念幣、彩票（`stockMine` 等）讀的時候會順便清通知、結算，跟交易一起搬。
4. **第 3 階段：切換夜**（挑人最少的凌晨，約 1 小時）
   - Apps Script 開「搬家中」維護模式：只能讀，寫入都回「搬家中，等一下」。手機上的紀錄會留著等補送。
   - 匯出、匯入、對帳：每張表的列數、全部玩家的錢總和、幾個指定玩家的存檔，兩邊要一樣。
   - Worker 開關切到 D1，維護模式關掉。
   - 退回：24 小時內發現大問題，開關切回 Apps Script；這段時間寫進 D1 的資料用反向匯出工具寫回試算表。
5. **第 4 階段：收尾**
   - Apps Script 只留寄信、每天備份（結果就是雲端硬碟裡的唯讀試算表）。
   - LINE bot 改讀 Worker。
   - 兩週沒問題就拿掉「轉送給 Apps Script」的路；`CLAUDE.md`、`docs/api.md` 改成新架構。

**搬家期間的規矩**：第 2 階段這幾週，後端的新功能先少做。每改一次 `Code.gs`，Worker 那邊就要跟著改一次，不然切換夜會少功能。

## 風險與對策

最需要提防的是免費額度是硬上限：超過不會收錢，而是整個網站到台灣早上 8 點都不能用。

| 風險 | 會怎樣 | 對策 |
| --- | --- | --- |
| D1 寫入超過一天 10 萬列 | 所有寫入失敗到早上 8 點 | 第 0 階段先量；不在 D1 記每個請求的計數（改看 Cloudflare 內建統計）；用量過一半就在 admin 後台標紅 |
| Worker 請求超過一天 10 萬次 | 網站叫不到後端到早上 8 點 | 比對「流量」的每日請求數；前端減少重複同步（例如錢包同步合併） |
| 每次請求 CPU 只有 10 毫秒 | 超過會回「Worker exceeded resource limits」 | 等資料庫不算 CPU；排行榜、經濟體檢交給 SQL 的 `GROUP BY` 算；小島規則先測 CPU 時間，太重的部分結果快取 |
| 排程只有 5 個，而且是 UTC 時間 | 晚報、派彩時間錯開 | 只用一個每 5 分鐘的排程，在裡面換算台灣時間決定要跑哪一個 |
| 寄信 | Worker 不能直接用你的 Gmail | Apps Script 留一個只會寄信的入口，Worker 帶密鑰呼叫；「公開動作不寄信給別人」的規則照舊 |
| 密碼外洩 | repo 是公開的 | 密碼只放 Worker secret 和 Apps Script 指令碼屬性；`worker/` 裡不放任何密鑰 |
| 切換後發現少功能或算錯錢 | 玩家錢包不對 | 切換前影子比對；切換夜對帳；24 小時內可切回；D1 時光倒流可還原到 7 天內任一時間點 |
| 你看不到資料 | 以前開試算表就能看 | 每天備份出來的唯讀試算表；要查即時的用 Cloudflare 控制台的 D1 查詢 |
| Cloudflare 自己出狀況 | 網站一樣不能用 | 無法完全避免；前端加「超過 15 秒就告訴玩家等一下」的提示，玩家端紀錄照舊留著補送 |
| 遊戲幣規則 | 換了後端不能變成碰真錢 | 搬家不加任何儲值、兌換功能；Cloudflare 只用免費版 |

## 工作量估計與待決定事項

粗估 3～5 週，其中第 2 階段（改寫 101 種請求）佔大半。下表是照「Claude 寫、你審、你部署」的節奏估的工作天，不是連續的日曆天。

| 階段 | 主要工作 | 粗估 | 你要做的 |
| --- | --- | --- | --- |
| 0 準備 | 量寫入量、收攏 `api.js`、建 `worker/` 骨架 | 2～3 天（含觀察一週） | 開 Cloudflare 帳號、部署新版 Apps Script |
| 1 換前門 | 轉送用的 Worker、網頁改打 Worker | 1 天（再觀察一週） | 第一次部署 Worker（照步驟貼指令） |
| 2 蓋新家 | 25 張表的結構、101 種請求、匯入工具、影子比對 | 2～3 週 | 每個領域做完用 `?backend=d1` 玩一輪 |
| 3 切換夜 | 維護模式、匯出匯入、對帳、切開關 | 1 個晚上 | 挑時間、在場看對帳結果 |
| 4 收尾 | 寄信入口、備份鏡像、LINE bot、說明文件 | 2～3 天 | 部署精簡後的 Apps Script 和 LINE bot |

**待決定**

- [ ] 要不要開始？開始的話先做第 0 階段，它本身也有用（`api.js` 收攏、多量寫入量），之後決定不搬也不浪費。
- [ ] 切換夜挑哪一天、幾點（建議平日凌晨 2～4 點）。
- [ ] 第 2 階段期間，後端新功能要不要暫停。
- [ ] 免費額度真的不夠時的備案：每月 5 美元的 Workers 付費版會解除每天上限，要不要列為可接受的選項。

**資料來源**（2026-12 查的 Cloudflare 官方文件）

- [Workers 限制](https://developers.cloudflare.com/workers/platform/limits)
- [Workers 價格與 CPU 時間](https://developers.cloudflare.com/workers/about/pricing)
- [D1 價格（每日讀寫額度）](https://developers.cloudflare.com/d1/platform/pricing/)
- [D1 限制（容量、每次查詢數、時光倒流）](https://developers.cloudflare.com/d1/platform/limits)
- [D1 超過免費額度的處理](https://developers.cloudflare.com/d1/reference/faq)
