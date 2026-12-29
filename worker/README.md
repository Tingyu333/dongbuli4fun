# worker/：搬家後的新後端（Cloudflare Workers＋D1）

計劃書在 `docs/plans/backend-d1/plan.md`，動這裡之前先讀那份。現在是**第 1 階段：Worker 已經部署（2026-12-11），網頁都打它，它再原封不動轉給 Apps Script**。網址 `https://dongbuli-api.tingyu-wu-global.workers.dev/`。

## 裡面有什麼

| 檔案 | 是什麼 |
| --- | --- |
| `wrangler.toml` | Worker 的設定：名字、Apps Script 網址（`GAS_URL`）、後端開關（`BACKEND`）、暫停（`PAUSE`，退回時用）、排好的維護時間（`MAINT_FROM`～`MAINT_TO`，時間到自己關、自己開，見 `docs/plans/backend-d1/switch.md`）、兩個 D1：測試用的 `dongbuli-test`（`DB`）和正式的 `dongbuli`（`LIVE`，2026-12-14 建的，`BACKEND` 是 `d1` 才會用到）、每 5 分鐘一次的排程 |
| `src/index.js` | Worker 程式。平常收到什麼就原封不動轉給 Apps Script；網址是 `…/d1`（網頁的測試模式）或帶 `?backend=d1` 時，`D1_POST`、`D1_GET` 列的請求改用 D1；還沒搬的回「新後端還沒搬這個」，**不會轉給 Apps Script**，測試才不會動到真資料。回應的 `X-Backend` 標頭寫是誰回的 |
| `src/d1/read.js` | 新後端的只讀請求（2026-12-13 第一批）：從 D1 撈資料 |
| `src/d1/account.js` | LINE 登入、登出、暱稱頭像、錢包同步（2026-12-13 第二批） |
| `src/d1/logs.js` | 十種打工、魚缸紀錄和功德紀錄（2026-12-13 第三批）：擋重送、寫進 `work_logs`、順手更新 `board_best` |
| `src/d1/hongbao.js` | 紅包・發（2026-12-15）：發、看、搶、我的紅包，排程的過期退回 `hbExpireDue()`。搶的時候「這包剩多少」靠 `book.js` 的 guard 擋同時搶 |
| `src/d1/money.js` | 領紅包、聚寶盆、保險（2026-12-13 第四批）。相關的表要跟玩家在同一個 batch 讀，原因寫在檔案最上面 |
| `src/d1/stock.js` | 股市（2026-12-14 第五批）：行情、持股、買賣、取消委託。`stockReady()` 把股價、晚報、掛單成交補到現在（有人打開就補，排程每 15 分鐘也叫它）。要 `kv` 有 `STOCK_SEED`、`STOCK_NEWS2_DAY`，沒有就報錯，不會自己產生新的 |
| `src/d1/coin.js` | 紀念幣（第五批）：行情、直接買賣、放大倍數、補錢、目標價。價格檔先抓好再算；查爆倉一定用有最高最低的完整檔，行情用只有收盤價的（省運算）。`coinHist` 買賣明細（2026-12-22）只有新後端有 |
| `src/d1/sport.js` | 運動（第五批）：行情、我的注、下注。`sportReady()` 看要不要爬 TPVL（15 分鐘最多一次，只有搶到的那個請求會去爬）、要不要派彩 |
| `src/d1/guest.js` | 訂房、查訂房、取消、領票退票、留言、許願和附議（2026-12-14 第六批）。通知主人的信先放進 `mails` 表，由 `mail.js` 寄。拿電話查、取消的次數限制記在 `limits` 表（防猜電話，不能只記在記憶體） |
| `src/d1/island.js` | 我的小島（2026-12-14 第八批；2026-12-29 家具拆表）：自己的島、拜訪、訪客簿、明信片、備份鑰匙。客人蓋章、前夫偷租會同時動到兩個人，都在同一筆交易寫；存檔靠 `saves.ver`（寫過幾次）擋同時寫；支援 `slim: 1` 局部同步 |
| `src/d1/island_store.js` | 小島家具拆表讀寫層（2026-12-29）：把家具倉庫（`island_depot`）、各房間擺設（`island_rooms`）、佈置存檔（`island_layouts`）從 `saves.data` 拆出，自動熱搬遷並只讀寫變動的列 |
| `src/d1/saves.js` | 公司・開、功德・山（2026-12-14 第七批）：存檔整份一列（`saves`）。會動到錢的，錢包和存檔同一筆交易寫；`companySave` 玩的時候 5 秒一次，不撈錢包 |
| `src/d1/mail.js` | 寄信（2026-12-14 第九批）：帶密鑰請 Apps Script 用主人的 Gmail 寄（`Code.gs` 的 `workerMail`）。給主人的只會寄到 `OWNER_EMAIL`；給旅人的只有確認信、取消信，內容由 Apps Script 照固定模板寫，**還沒切換以前一律改寄給主人**。存好馬上寄，沒寄成的留著，排程每 5 分鐘再試；寄完整列刪掉。還沒切換以前標題會加「（測試）」 |
| `src/d1/admin.js` | 兩個後台（2026-12-14 第十批；2026-12-17 加了 admin 後台的「遊戲紀錄」`gaPlayLog`，只有新後端有）：登入、預約狀態、紅包、玩家、道具、許願、公告、國安基金、小島、經濟體檢、後端・況。每個動作都包在 `front()`（預約後台）或 `game()`（admin 後台）裡檢查通行證，**新加的也一定要包**。通行證、登入錯幾次記在 `limits` 表 |
| `src/d1/cron.js` | 定時自動跑（第九批）：每 5 分鐘一輪，錯開做：補股價和晚報、爬比分和派彩、每天凌晨四點後清舊資料。結果記在 `kv` 的 `job:名字` |
| `src/d1/backup.js` | 給 Apps Script 每天來拿的備份（第九批），要帶密鑰，一次一頁 |
| `src/d1/ginna.js` | 囝仔・養的雲端存檔（2026-12-22）：`ginnaLoad`、`ginnaSave`，存在 `saves` 表 `game = 'ginna'`。只有新後端有，見 `docs/pages/ginna.md`「雲端存檔」 |
| `src/d1/fish.js` | 魚缸・養的雲端存檔（2026-12-18）：`fishLoad`、`fishSave`，存在 `saves` 表 `game = 'fish'`。只有新後端有，見 `docs/pages/yugang.md`「雲端存檔」 |
| `src/d1/month.js` | 月榜和打工王稱號（2026-12-17）：月初的底 `earned_base`、這個月的最佳成績 `board_month`（`logs.js` 寫紀錄時順手更新）、換月時排程抄底和發稱號 `monthRoll()`、會員中心看自己的稱號 `titles`。只有新後端有，`Code.gs` 沒有對應的 |
| `src/d1/worklog.js` | 試算表的一列 → `work_logs` 的一列，匯入工具和新後端共用 |
| `src/d1/book.js` | 會寫資料的請求共用的：撈資料 → 跑 `Code.gs` 原本的函式 → 有變的格子換成 SQL，一筆交易寫進 D1。兩支手機同時寫靠 `players.rev` 版本號，撞到就重讀重算。**所有會改 `players` 的程式都要經過這裡** |
| `src/d1/host.js` | 把 D1 的列排成試算表的樣子，餵給 `rules.gen.js` |
| `src/xiaodao.gen.js` | **自動產生的**：小島的規則，從 `apps-script/XiaodaoRules.gs` 抄的，只換掉最後一行（快的寫法 2026-12-22 起直接寫在 `assets/xiaodao-rules.js`） |
| `src/rules.gen.js` | **自動產生的，不要直接改**：從 `apps-script/Code.gs` 原封不動抽出來的算法和常數 |
| `migrations/` | D1 的資料表結構，一個檔一個領域，照編號跑。`0001` 是 `kv`（設定、公告、開關），`0002～0009` 是帳號、訂房、打工紀錄、紅包、股市、運動、小島、許願池（2026-12-11，還沒建到 Cloudflare 上）。哪張分頁搬到哪張表見 `docs/plans/backend-d1/schema.md` |

| `tools/sheets2sql.mjs` | 匯入工具：admin 後台「搬家・匯出」下載的整份資料 → D1 的 SQL（2026-12-11） |
| `tools/gen_rules.mjs` | 產生 `src/rules.gen.js`、`src/xiaodao.gen.js`。**改了 `Code.gs` 或 `XiaodaoRules.gs` 就要重跑**；說「FASTER 要跟著改」就是小島規則的最後一行改過了，照新的再寫一次；`--check` 只檢查是不是最新的 |
| `tools/harness.mjs` | 比對用的場地：假試算表跑整份 `Code.gs`，本機 SQLite 跑這個 Worker |
| `tools/compare_wallet.mjs` | 登入、錢包的新舊比對：隨機送幾千包，最後每個玩家存進去的每一欄都比；再測同時送、重送、寫到一半失敗 |
| `tools/compare_logs.mjs` | 打工、功德紀錄的新舊比對：中途一直比整個排行榜，最後比存進去的每一筆；再測同時送、隔很久重送 |
| `tools/compare_hongbao.mjs` | 紅包・發的新舊比對（2026-12-15）：隨機發搶、過期退回（舊的靠「我的紅包」、新的靠排程）、同時發、很多人同時搶同一包、自己搶自己 |
| `tools/compare_money.mjs` | 領紅包、聚寶盆、保險的新舊比對：亂數兩邊用同一顆種子；再測同時投保、同時領、搶紅包 |
| `tools/compare_guest.mjs` | 訂房、入住券、留言、許願的新舊比對，連給主人的信的內容都比；後半是同時按的測試。`SEED=數字` 換一組亂數、`VERBOSE=1` 印出被拒絕的原因 |
| `tools/compare_island.mjs` | 小島的新舊比對：先比兩份規則一不一樣、記著「整理過」的存檔是不是真的整理過（`docs/pages/xiaodao.md`「存檔檢查加速」），再隨機玩、互相串門子，後半是同時按的測試 |
| `tools/test_island_split.mjs` | 小島家具拆表（`0016`）與 `slim: 1` 局部同步的專項測試（2026-12-29）：熱搬遷、8 支手機同時開舊島、`D1` 讀寫審計、衣櫃展示櫃／`max_uid`／1,400 件上限／破 54 萬字、連續 500 步局部合併等價 |
| `tools/island_split_backfill.mjs` | 把還沒上線、仍停在舊格式的小島存檔批次補搬進 `island_depot`／`island_rooms`／`island_layouts`（支援 `--dry`／`--local`／`--remote`，帶 `ver` 版本鎖） |
| `tools/compare_saves.mjs` | 公司、功德・山的新舊比對：每個玩家兩支手機輪流存（會拿舊版本來存、會亂改帳戶），後半是同時按的測試 |
| `tools/compare_market.mjs`、`compare_market_race.mjs` | 股市、紀念幣、運動的新舊比對：時間一直往前走兩百多天，用假的 TPVL 官網；第二支是同時按的測試，由第一支叫。`SEED=數字` 換一組亂數 |
| `tools/compare_admin.mjs` | 兩個後台的新舊比對：隨機按每一種動作，寄給旅人的信也一字一字比；再測猜密碼、通行證過期、同時按、寄信斷線 |
| `tools/test_cron.mjs` | 寄信、定時自動跑、備份的測試：斷線、重複寄、密鑰不對、十天沒人開網頁、備份跟資料庫一格一格比 |
| `tools/check_import.mjs` | 切換夜的對帳（2026-12-14）：線上資料庫整份抓回來，一列一列跟匯出檔比，再把人數、錢、存檔直接從匯出檔加總一次。少一列、差一塊都會說 |
| `tools/test_switch.mjs` | 暫停、匯入、退回整圈的測試（2026-12-14），步驟在 `docs/plans/backend-d1/switch.md` |
| `tools/test_ginna_save.mjs` | 囝仔・養雲端存檔（2026-12-22，只跑新後端）：畢業的不會再出現、同一個囝仔看誰走得遠、圖鑑和畢業生只會變多、亂送的值擋掉 |
| `tools/test_coin_hist.mjs` | 紀念幣買賣明細（2026-12-22）：只看得到自己的、分頁不重複不漏、亂送的值擋掉。自己開空的資料庫，**不用匯出檔** |
| `tools/test_invest.mjs` | 後台投資賺賠（新舊算的一樣）、花錢・榜分出囝仔、公司轉進錢包先還本金（2026-12-23）。要匯出檔 |
| `tools/test_fish_save.mjs` | 魚缸雲端存檔（`fishLoad`／`fishSave`，2026-12-18，只跑新後端）：寵物只會變多（三支手機同時存也不少）、第幾缸看誰新、重新開始回到第一缸、寵物留著、打工紀錄算得出帶過的寵物和過了幾缸、亂送的值整理乾淨 |
| `tools/test_playlog.mjs` | admin 後台「遊戲紀錄」（`gaPlayLog`，2026-12-17，只跑新後端）的測試：各種時間、遊戲、分頁查出來的，跟直接從 `work_logs` 算的一筆一筆比；沒通行證、亂給代號要擋；回的東西不能有 LINE 帳號 |
| `tools/test_month.mjs` | 月榜、稱號的測試（2026-12-17，只跑新後端）：一場一場合的月最佳成績跟整個月重算的一樣、賺多少＝現在 − 月初、總榜照舊、換月發稱號（同分都發、不重發、上個月沒有底不發） |
| `tools/month_base.mjs` | 從舊後端的試算表備份（.xlsx）抓每個人的錢包，寫成某個月的底（只有 2026-12 要用） |
| `tools/month_rebuild.mjs` | 從 `work_logs` 整個月重算 `board_month`（2026-12 要補一次；哪個月算錯了也可以重跑） |
| `tools/compare.mjs` | 只讀請求的新舊比對：同一份真資料、同一個時間，整份 `Code.gs` 和這個 Worker 各跑一次，回的內容要一字不差。不連網、不動線上資料 |

## 把試算表匯進 D1（本機先試）

1. admin 後台最下面「搬家・匯出」按「下載整份資料」，把下載的 `dongbuli-export-日期.json` 放進 `worker/data/`。**裡面有訂房的電話、Email**，`data/` 已經寫在 `.gitignore`，不要搬到別的地方、不要上傳。
2. 轉成 SQL（會印出每張表幾列、不認得的分頁、轉不過去和重複的列）：

```bash
cd worker && node tools/sheets2sql.mjs data/dongbuli-export-日期.json data/import.sql
```

3. 匯進本機的 D1 先試（`wrangler.toml` 已經設好測試用的 `dongbuli-test`，2026-12-11 建的）：

```bash
npx wrangler@4 d1 migrations apply dongbuli-test --local
```

```bash
npx wrangler@4 d1 execute dongbuli-test --local --file data/import.sql
```

4. 沒問題再匯到 Cloudflare 上的（把 `--local` 換成 `--remote`）。**整份匯一次 Cloudflare 算寫入約 2.4 萬列（一天額度的四分之一），重匯還要加上清空的份，不要每天匯。**

產出的 SQL 會先清空再整個重灌，可以重跑。D1 一句 SQL 最長 100 KB，小島存檔這種超長的字工具會自動分段接。

## 改了 `Code.gs` 之後（搬家期間）

已經搬過去的請求：`ping`、`announce`、`wishList`、`leaderboard`、`stockQuote`、`coinQuote`、`sportQuote`、`policyList`、`jubaoStatus`、`lineLogin`、`lineLogout`、`profile`、`walletSync`、`washLog` 等十種打工和魚缸紀錄、`gongdeLog`、`bonusClaim`、`hbSend`／`hbOpen`／`hbGrab`／`hbMine`、`jubaoDraw`、`policyBuy`、`policyClaim`、`policyCancel`、`stockMine`／`stockTrade`／`stockCancel`、`coinMine`／`coinTrade`／`coinOpen`／`coinClose`／`coinAdd`／`coinSetTp`、`sportMine`／`sportBet`、`booking`／`lookup`／`cancel`／`claim`／`unclaim`、`review`、`wishAdd`／`wishVote`、`companyLoad`／`companySave`／`companyInject`／`companyCashOut`／`companyPay`／`companyOvertime`、`isleLoad`／`isleBuild`／`isleFair`、`islandLoad`／`islandAct`／`islandVisit`／`islandSteal`、`visitBook`／`visitStamp`／`visitLike`／`visitErase`、`cardSend`／`cardList`／`cardToss`，兩個後台的 `adminLogin`、`adminList`、`updateStatus`、`bonusList`／`bonusCreate`／`bonusClose`、`gameAdminLogin` 和所有 `ga` 開頭的，和 GET 的 `bookings`、`getReviews`、`getTicket`（清單以 `src/index.js` 的 `D1_POST`、`D1_GET` 為準）。動到它們，或動到它們用的常數，跑這幾行，再重新部署 Worker：

```bash
cd worker && node tools/gen_rules.mjs
```

```bash
cd worker && node tools/compare.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_wallet.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_logs.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_money.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_hongbao.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_market.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_guest.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_saves.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_island.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/compare_admin.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/test_cron.mjs data/dongbuli-export-日期.json data/import.sql
```

```bash
cd worker && node tools/test_switch.mjs data/dongbuli-export-日期.json data/import.sql
```

多了分頁或欄位的話，`apps-script/Rollback.gs` 的對照表也要加（`test_switch` 會抓到）。

算法會自己跟上；多了欄位、分頁、指令碼屬性的話，還要改 `migrations/`、`tools/sheets2sql.mjs`、`src/d1/`。

部署先上預覽版（不接玩家的流量）測過再換正式：`npx wrangler@4 versions upload` 會給一個預覽網址，沒問題再 `npx wrangler@4 versions deploy 版本編號@100%`。改了 `wrangler.toml` 的排程要再跑一次 `npx wrangler@4 triggers deploy`。

## 密鑰 `WORKER_KEY`（寄信、備份用）

Worker 請 Apps Script 寄信、Apps Script 跟 Worker 拿備份，都要帶同一組密鑰。兩邊都要放，**不要寫進程式、不要貼給別人**（沒設的話信會先留在資料庫，不會不見；一個禮拜都沒寄出去才會清掉）：

1. 產生一組，直接放進剪貼簿（畫面上不會印出來）：

```bash
openssl rand -hex 32 | tr -d '\n' | pbcopy
```

2. Apps Script「專案設定 → 指令碼屬性」新增 `WORKER_KEY`，值按貼上，儲存。
3. 放進 Cloudflare，問 `Enter a secret value` 時按貼上、Enter（打的字不會顯示）：

```bash
cd /Users/elite-tu/dongbuli4fun/worker && npx --yes wrangler@4 secret put WORKER_KEY
```

要換密鑰就三步重做一次，兩邊一起換。

## 後台的兩組密碼

新後端的後台密碼也放 Cloudflare，跟 Apps Script 指令碼屬性裡的用一樣的就好。沒放就登入不了（會說還沒設定）。各跑一行，問 `Enter a secret value` 時貼上密碼、Enter（打的字不會顯示）：

```bash
cd /Users/elite-tu/dongbuli4fun/worker && npx --yes wrangler@4 secret put ADMIN_PASSWORD
```

```bash
cd /Users/elite-tu/dongbuli4fun/worker && npx --yes wrangler@4 secret put GAME_ADMIN_PASSWORD
```

## 測試模式（`?backend=d1`）

網站任何一頁網址後面加 `?backend=d1`（例如 `member.html?backend=d1`），這個分頁就改用新後端和測試資料庫，換頁也一直是，畫面左邊貼著一個小標籤「測試後端」，點它再按「離開」就回來（2026-12-14 從下面搬到左邊：放下面會蓋住買賣面板的「賣出」「全部賣掉」和運動的下注鈕，按不到）。寫在 `assets/api.js`：

- 手機上的存檔整份分開（`localStorage` 每個名字前面加 `d1test:`），所以要重新 LINE 登入，真的錢包、存檔不會動到。
- 錢是最後一次匯入那天的數字，重匯就蓋掉。
- 後台也有測試模式：`admin_login.html?backend=d1`、`admin.html?backend=d1`，要另外登入，改的是測試資料庫。按確認、取消不會寄信給旅人，會改寄給主人、標題有「（測試）」。**看左邊有沒有「測試後端」的標籤**，沒有就是真的後台。
- **搶先入口 `?backend=early`**（2026-12-14）跟測試模式不一樣：維護時間內、已經切到新後端時，開服前先用**真的錢包**試。平常沒有作用。
- 正式切換以後（`BACKEND` 是 `d1`）測試模式就關了：`/d1` 只剩 Apps Script 來拿備份，其他回「測試結束了」。
- LINE bot 沒有測試模式：它問的是平常的網址（`?action=bookings`），切換以後自動變成新後端。
- 測試模式訂房、取消也會寄通知信給主人，標題開頭有「（測試）」（兩邊都設好 `WORKER_KEY` 以後）。

## 規矩

- **這個資料夾會進公開的 repo：不放任何密碼、金鑰。** 密碼用 `npx wrangler secret put 名字` 放進 Cloudflare（對應現在 Apps Script 指令碼屬性的 `ADMIN_PASSWORD`、`GAME_ADMIN_PASSWORD` 等）。本機測試用的放 `.dev.vars`（已經寫在 `.gitignore`）。
- 只用 Cloudflare 免費版；遊戲幣永遠不碰真錢，搬家不加任何儲值、兌換功能。
- 回給網頁的格式要跟 Apps Script 一字不差，網頁才不用改。

## 第 0 階段：你要做的

1. 開一個 Cloudflare 帳號（免費版就好）：<https://dash.cloudflare.com/sign-up>。
2. 把 `apps-script/Code.gs` 貼到 Apps Script，部署新版本（`2026-12-11a`）。admin 後台最下面「後端・況」會多出「寫入・量」和「D1 額度・試算」。
3. 放著跑一週，看「D1 額度・試算」三行（請求數、讀取、寫入）是不是都沒變紅（一半以內）。

## GitHub 自動部署（2026-12-15）

`.github/workflows/worker-deploy.yml`：推到 `main`、動到 `worker/` 或 `apps-script/Code.gs`、`XiaodaoRules.gs` 時，GitHub 自己跑：

1. `node tools/gen_rules.mjs --check`：`Code.gs`、`XiaodaoRules.gs` 改了卻沒重新產生，或小島規則最後一行（`FASTER`）要跟著改，就失敗、不部署。
2. 動到 `worker/src` 裡自動產生（`rules.gen.js`、`xiaodao.gen.js`）以外的程式、或 `migrations/`，就**停下來不部署**：這種要在自己電腦跑上面「改了 `Code.gs` 之後」的新舊比對（要用有個資的匯出檔，不能放上 GitHub），沒問題再自己部署，或到 GitHub 的 Actions → `worker-deploy` → Run workflow，勾「已經在自己電腦跑過新舊比對」。資料表結構有改，部署前還要先跑 `d1 migrations apply`。
3. 只改規則的資料（加家具、改價錢、開關）：重新產生的 `*.gen.js` 一起推上去，就自動 `wrangler deploy`。

所以平常的流程：改 `Code.gs`／`xiaodao-rules.js` → `sh tools/xiaodao/rules_to_gas.sh`（小島規則才要）→ `cd worker && node tools/gen_rules.mjs` → 連同產生的檔一起 commit、push → 到 GitHub 的 Actions 看有沒有綠勾。

### 第一次要設定的（只做一次，使用者做）

1. Cloudflare 後台 → 右上角頭像 → My Profile → API Tokens → Create Token → 選範本「Edit Cloudflare Workers」→ 在 Permissions 多加一行「Account → D1 → Edit」（這個 Worker 綁了兩個 D1，範本預設沒有 D1 的權限，少了部署可能會失敗）→ Account Resources 選自己的帳號、Zone Resources 選 All zones → Continue → Create Token，**複製那串金鑰**（只顯示一次）。
2. Cloudflare 後台 → Workers & Pages，右邊欄看得到 Account ID，複製。
3. GitHub 的 `Tingyu333/dongbuli4fun` → Settings → Secrets and variables → Actions → New repository secret，放兩個：`CLOUDFLARE_API_TOKEN`（第 1 步的金鑰）、`CLOUDFLARE_ACCOUNT_ID`（第 2 步的編號）。
4. 金鑰只放在 GitHub 的密鑰，**不要貼進程式碼、聊天或 issue**（repo 是公開的）。要作廢就回 Cloudflare 的 API Tokens 按 Roll 或 Delete。

自己電腦部署（下面那段）照舊可以用，兩邊不衝突。

## 月榜（2026-12-17）

打工・榜、無盡・榜多了「本月」（後端也算得出上個月，網頁沒放），每個月打工・榜「全部」賺最多的第一名拿「X月打工王」稱號（永久收藏）。2026-12-17 15:27 正式開放（`rank.html`、`member.html` 的 `MONTH_OPEN`，要下架兩個一起改 `false`）。

- **這個月賺多少、做幾次**＝錢包現在的 `player_earned` − 月初抄的 `earned_base`。月初第一輪排程（台灣時間 1 號 00:00 以後，最多晚 5 分鐘）把 `player_earned` 整份抄成新月份的底，同一批 SQL 把上個月的打工王寫進 `titles`（上個月沒有底就不發，不然會拿總數當成一個月）。`kv` 的 `boardMonth` 記現在是哪個月，0015 一開始就寫 `2026-12`。
- **這個月的最高分、無盡**：`board_month`，寫打工紀錄時跟 `board_best` 一起更新，看**後端收到的時間**算哪個月。比法是 `Code.gs` 的 `BOARD_SOURCES`（跟總榜同一份）；`top` 是這個月一輪賺最多，菜園、早餐、甜點的最高分用它（總榜讀錢包的 `best`）。
- **算榜**：`leaderboard` 帶 `month: 'now' | 'prev'`，用 `Code.gs` 同一支 `leaderboard()`，只是錢包換成這個月的、最佳成績換成 `board_month`；花錢、公司、小島給 `null`。回的多 `month`（2026-12）、`from`、`to`，還沒有資料是 `none: true`。
- **稱號**：總榜、月榜每個有稱號的人多 `title: { month: 最新的月份, n: 收了幾個 }`（沒有就沒這欄，所以跟舊後端比對照樣一樣，直到 2027-01 發出第一個）。會員中心 `{ type: 'titles', session }` → `{ titles: [{ month, kind, amount }] }`，新的在前。
- 退回舊後端的話月榜、稱號會不見（試算表沒有這幾張），總榜照舊。

**第一次上線（使用者在自己的 Mac 做）**：動到 `src`、`migrations`，GitHub 不會自動部署。

```bash
cd worker && node tools/test_month.mjs data/匯出檔.json data/import.sql
```

```bash
npx wrangler@4 d1 migrations apply dongbuli --remote
```

```bash
npx wrangler@4 deploy
```

12 月的底：到雲端硬碟「丼步喱備份」下載 `丼步喱備份-2026-12-01-0300.xlsx`（12/1 凌晨三點的，最接近月初）放進 `worker/data/`：

```bash
node tools/month_base.mjs data/丼步喱備份-2026-12-01-0300.xlsx 2026-12 data/base-2026-12.sql
```

```bash
npx wrangler@4 d1 execute dongbuli --remote --file data/base-2026-12.sql -y
```

12 月部署以前的那幾天的最佳成績（要在部署之後跑）：

```bash
node tools/month_rebuild.mjs 2026-12 --remote
```

12/1 00:00～03:00 賺的錢會算在 11 月（底是三點抄的），差一點點。

## 部署、重新部署

改了 `src/index.js` 或 `wrangler.toml` 就要重新部署。wrangler 4 要 Node.js v22 以上（這台 Mac 2026-12-11 用 nvm 升到 v26 長期支援版，預設 `lts/*`）：

```bash
cd worker && npx wrangler@4 deploy
```

第一次部署（2026-12-11 做過了）的步驟，留著參考。在專案根目錄的終端機：

```bash
cd worker
```

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

部署完會印出網址，`assets/api.js` 指到它、把所有頁面的 `api.js?v=` 換新。**要退回**就把 `assets/api.js` 改回 Apps Script 的網址（`wrangler.toml` 的 `GAS_URL`），再把所有頁面的 `api.js?v=` 換新。

本機先試（不用部署）：

```bash
npx wrangler dev
```

然後開 `http://localhost:8787/?action=getReviews`，看得到留言板的資料就是轉送成功。
