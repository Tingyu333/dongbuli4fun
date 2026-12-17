<!-- 從 CLAUDE.md 拆出來的（2026-11-17）。改了這部分的功能，記得一起改這份。 -->

# API 約定（Google Apps Script）

> 2026-12-15 起正式後端是 Cloudflare Worker＋D1（`worker/`），請求和回傳的格式照這份不變；資料表對照在 `docs/plans/backend-d1/schema.md`。下面寫的「Sheet」「分頁」現在對應 D1 的資料表；排程在 `worker/src/d1/cron.js`。

- Sheet `Bookings` 欄位：A `timestamp`、B `room_name`、C `guest_name`、D `phone`、E `check_in`、F `check_out`、G `status`、H `id`、I `guests`（1～8，舊資料空白當 1 人）、J `email`（選填）、K `confirm_mailed`（確認信寄出的時間，有值就不再寄）。`Tickets`（入住券，沒有這個分頁後端會自動建）：A `timestamp`、B `booking_id`、C `seat`（第幾張，1 是訂房人，訂房時自動寫入）、D `name`、E `email`（選填）。`Reviews`：A `timestamp`、B `name`、C `rating`、D `message`。
- `status`：`pending`（待確認，新訂房預設）/ `confirmed`（已確認，舊資料沒填也當作這個）/ `cancelled`（已取消，不佔日期）。
- `GET API_URL` → 公開的訂房陣列，只有 `{ check_in, check_out, status }`（首頁月曆用），日期是台灣時間 `yyyy-MM-dd`。
- `GET API_URL?action=getReviews` → 回傳留言陣列，欄位 `name`、`rating`、`message`、`timestamp`。
- `GET API_URL?action=getTicket&id=` → `{ result: 'success', booking: { id, host, check_in, check_out, status, guests }, seats: [{ seat, name }] }`（不含電話；沒人領的 `name` 是空字串）。
- `POST API_URL`，body 為 JSON 字串：
  - 訂房：`{ room_name, guest_name, phone, check_in, check_out, guests, email }` → `{ result: 'success', id, guests }`、`{ result: 'conflict' }`（撞期）或 `{ result: 'error', error }`（日期、Email 格式不對、全站每小時超過 20 筆）。後端會檢查撞期（退房日可接下一組入住）並寄通知信給部署帳號。`type` 不認得會回 `error`，不會被當成訂房。
  - 後台登入：`{ type: 'adminLogin', password }` → `{ result: 'success', token }`（6 小時）或 `error`（密碼不對、十分鐘內失敗 10 次先鎖、還沒設定 `ADMIN_PASSWORD`）。
  - 以下要帶 `token`，沒帶或過期回 `{ result: 'unauthorized' }`：
    - 後台名單：`{ type: 'adminList', token }` → `{ result: 'success', bookings: [{ id, guest_name, phone, email, check_in, check_out, status, guests, confirm_mailed, next, travelers }] }`（`travelers` 是已領票的名字；`next` 是還能改成的狀態，後台下拉選單照這個列）。
    - 改狀態：`{ type: 'updateStatus', id, status, token }` → `{ result: 'success', mailed, mailKind, mailError?, next }` 或 `error`（不允許的改法）。**狀態只能往前走**（`nextStatuses()`）：`pending` → `confirmed`／`cancelled`；`confirmed` → `cancelled`；`cancelled` 是終點；入住日當天起整筆鎖住。按錯只能由老闆直接改 Sheet 的 G 欄。寄信：第一次改成 `confirmed` 寄確認信；`confirmed` → `cancelled` 寄取消通知；`pending` → `cancelled`（婉拒）**不寄**（沒確認過的信箱可能是陌生人亂填的）。收件人是訂房人和領票時留 Email 的人（同信箱寄一次），`mailed` 是寄出幾封。
  - 查自己的預約（首頁「我的預約」）：`{ type: 'lookup', phone }` → `{ result: 'success', bookings: [{ id, check_in, check_out, status, guests, claimed }] }`。電話只比對數字後 9 碼（舊資料開頭的 0 被 Sheet 吃掉也對得上）。
  - 自己取消：`{ type: 'cancel', id, phone }` → `success` / `error`。電話要對得上，入住日當天或之後不能取消；取消會寄信通知部署帳號。
  - 領票：`{ type: 'claim', id, name, email }` → 跟 getTicket 一樣的內容再加 `seat`（領到第幾張）、`{ result: 'full' }`（發完了）或 `error`（已取消、已結束、沒寫名字）。名字去頭尾空白、最多 12 字。同名拿回原本那張時，有帶 Email 就補上。
  - 退票：`{ type: 'unclaim', id, seat, name }` → 跟 getTicket 一樣的內容，或 `error`（名字對不上、第 1 張）。
  - 留言：`{ type: 'review', name, rating, message }` → `{ result: 'success', review: { name, rating, message, timestamp } }` 或 `error`（沒名字、沒內容、超過 300 字、評分不是 1～5、同一句十分鐘內重送、全站每小時超過 30 則）。名字照 `cleanName()`（12 字）；開頭是 `= + - @` 的存進 Sheet 前加 `'`，不會變成公式。不寄信。`getReviews` 回傳新的在前面、`timestamp` 是 ISO 字串、空白列跳過。
  - 領紅包（公開，`scratch.html`）：`{ type: 'bonusClaim', code, device }` → `{ result: 'success', amount, note, left }`、`{ result: 'claimed' }`（這支手機領過）、`{ result: 'empty' }`（領完了）或 `error`（沒有這個碼、被收回、沒帶裝置代號、全站每小時試超過 120 次）。紅包碼不分大小寫、會去掉空白。不回個資、不寄信。
  - 暱稱、指定頭像（要帶 `session`）：`{ type: 'profile', nick?, avatar? }` → `{ result: 'success', profile: { name, picture, nick, avatar } }`。有帶的欄位才改：`nick` 去頭尾空白、換行，最多 12 字（`asText`），空字串＝清掉；`avatar` 要是 `AVATAR_KEYS` 裡的或空字串，不然回「沒有這個頭像」；都沒帶就只是讀。每人每小時 60 次，不排隊。存在 `Players` 的 M `nick`、N `avatar`（第一次改會補標題）；**C `name`、D `picture` 照舊是 LINE 的，登入時照樣更新，不動**。規則：有暱稱或指定頭像就優先顯示它，沒有才用 LINE 的（排行榜 `buildBoard()` 換好：`name` = 暱稱或 LINE 名字、`avatar` 有值時 `picture` 給空的）。`lineLogin` 回的 `player` 也多 `nick`、`avatar`。
  - LINE 登入（公開）：`{ type: 'lineLogin', idToken, wallet? }` → `{ result: 'success', session, player: { name, picture, money, spent, earned, isNew } }` 或 `error`（驗證不過、全站每小時超過 300 次）。新玩家用 `wallet`（這支手機的錢包，數字不合理就用 $1,000）開帳號，舊玩家不看 `wallet`、更新名字和大頭貼。`{ type: 'lineLogout', session }` → 刪掉這張通行證。
  - 錢包同步（要帶 `session`，沒帶或失效回 `unauthorized`）：`{ type: 'walletSync', session, sid?, delta: { money, spent, earned, gongde?, shop? } }`（`sid` 8～40 個英數字或 `-`，同一個 `sid` 只加一次）→ `{ result: 'success', wallet: { money, spent, earned, gongde, shop } }`（`shop` 是整份 `{ lv: { key: 0～10 }, spent }`，後端取高的合併，key 小寫英文最多 80 項（2026-11-17 從 40 調高））（`gongde: { donated, oil, oils: { caishen, taisui, … }, lamps, lit }`，delta 裡只有 `oil`、`oils` 可以是負的，存回去時燈油最少 0、用完的燈從 `oils` 拿掉；`oils` 的 key 要小寫英文、最多 10 種）。`delta` 是這支手機上次同步後變了多少（`money` 可以是負的），全是 0 就是單純讀；數字不是整數、超過範圍、`earned` 的 key 不是小寫英文就整包不收（`error`）。錢最少 0、最多一兆。每個玩家每小時最多 1200 次。Sheet `Players`：A `created`、B `line_id`、C `name`、D `picture`、E `money`、F `spent`、G `earned`（JSON）、H `updated`、I `gongde`（JSON）、J `shop`（店面升級 JSON；舊表登入時自動補 I、J、K 的標題）、K `syncs`（最近 40 個同步編號 JSON，`walletSync` 帶 `sid` 用來擋重送）、L `stock`（股市持股 JSON）、M `nick`（暱稱）、N `avatar`（指定頭像的 key）。`lineLogin` 新玩家也帶 `wallet.gongde`、`wallet.shop` 開帳號；舊玩家不看 `wallet` 的錢，但 `wallet.shop` 會併進帳號（每一項取高的）。回傳的 `player` 多了 `gongde`、`shop`。
  - 功德・山（2026-12-02，`gongdeyu.html`；一開始叫功德・嶼，API 名字沿用 `isle*`；`ISLE_OPEN`（2026-12-02 17:16 開放，改 `false` 就下架）是 `false` 時 `isleBuild`、`isleFair` 回 `{ result: 'error', error: '功德・山還沒開放' }`，要登入）：`{ type: 'isleLoad', session }`、`{ type: 'isleBuild', session, to }`（`to` 只能是現在的下一階，位階要到；免費；排隊）、`{ type: 'isleFair', session }`（一天一次，台灣日期；香油錢直接加進帳號 `earned.fair`；排隊）→ `{ result, built, eligible, donated, fairToday, fairAmount, fairs, fairGot, tiers, fair, wallet, builtNow?, reward? }`，錯誤也回同一包（`result: 'error'`、`error`）。位階照 `Players` I 欄 `gongde.donated` 算（`ISLE_TIERS` 跟 `Gongde.TIERS` 一樣），香油錢 `ISLE_FAIR`。`islandLoad` 也多回 `isle: { built, fairToday, eligible }`（`eligible` 是功德位階，2026-12-02g 加的）（小島上畫功德・山的小圖示用）。存在 `Saves`（game `gongdeyu`）：F `{ built, stage }`、G `{ created, fair（最後辦的日期）, fairs, E（廟會累計）}`、I 蓋到第幾階、J 廟會累計。
  - 功德紀錄（公開，`gongde.html`）：`{ type: 'gongdeLog', device, session?, recs: [{ at, kind: 'donate'|'lamp', amount, oil?, total, tier, wish? }] }`（最多 20 筆）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 1000 筆）。跟洗頭紀錄一樣：`session` 對就記 `line_id`、格式不對跳過、同一支手機同一個 `at` 不存兩次、`appendRow` 不排隊、不寄信不回資料。Sheet `Gongde`（自動建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `kind`、F `amount`、G `oil`、H `total`（累積捐了多少）、I `tier`、J `wish`（許願，`asText`）、K `lamp`（點哪種燈；舊分頁沒有這欄的標題，資料照樣寫在 K）。
  - 洗頭紀錄（公開，`xitou.html`）：`{ type: 'washLog', device, session?, recs: [一顆頭的紀錄…] }`（最多 20 顆，格式同 `XitouStats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 顆）。`session` 對的話記 `line_id`（不回給任何人），不對或沒帶就當訪客照存。時間不合理（超過 90 天前、超過一天後）、格式不對的那顆跳過；同一支手機同一個 `at` 六小時內重送不會存兩次。字串去換行、限長、開頭 `= + - @` 加 `'`。不寄信、不回資料。Sheet `Washes`（沒有會自動建、凍結第一列）：A `timestamp`、B `at`（手機上洗完的時間）、C `line_id`、D `device`、E `who`、F `style`、G `total`、H `grade`、I～M 五道工序分數（`squeeze`、`rub`、`scratch`、`style_score`、`pat`）、N `pumps`、O `want`（如 `2-3`）、P `drip`、Q `coverage`、R `rub_ms`、S `hits`、T `force`、U `shape`、V `strokes`、W `pat_marks`、X `face_pokes`、Y `ear_pokes`、Z `order`、AA `order_done`、AB `wage`、AC `tip`、AD `order_tip`、AE `ms`、AF `login`、AG `extra`（JSON：貓、狗、眼鏡、鬍子、雀斑）。
  - 打掃紀錄（公開，`fangwu.html`）：`{ type: 'cleanLog', device, session?, recs: [一間房的紀錄…] }`（最多 20 間，格式同 `dongbuli-fangwu-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 間）。規則跟洗頭紀錄一樣（`session` 對就記 `line_id`、時間不合理跳過、同一支手機同一個 `at` 不存兩次、`appendRow` 不排隊、不寄信不回資料）。Sheet `Cleans`（自動建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `guest`、F `total`、G `grade`、H～L 五道工序分數（`sort`、`wipe`、`bed`、`find`、`run`）、M `sort_right`、N `wrong`（分錯的「名字:丟哪>要丟哪」，逗號分開）、O `cleaned`（擦掉幾 %）、P `wipe_ms`、Q `corners`、R `pillows`、S `peeks`、T `hidden`（藏了幾件）、U `found`（找到的遺失物 key）、V `made`（趕上垃圾車）、W `floor`、X `fee`、Y `lost_bonus`、Z `star`、AA `ms`、AB `login`。
  - 菜園紀錄（公開，`caiyuan.html`）：`{ type: 'farmLog', device, session?, recs: [一輪的紀錄…] }`（最多 20 輪，格式同 `dongbuli-caiyuan-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 輪）。規則跟打掃紀錄一樣。Sheet `Farms`（自動建，`setupFarms()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`（拿到多少）、F `sales`、G `bonus`、H `grade`、I～L `small`／`mid`／`big`／`giant`、M `heart`、N `snapped`、O `bent`、P `sweet`、Q `ticket`、R `mole`、S `wiggles`（搖了幾下）、T `helpers`（巨型蘿蔔叫了幾個幫手）、U `ms`、V `login`、W `mole_free`（放過幾隻鼴鼠）、X `len`（一輪幾秒）、Y `shop`（JSON，農具等級）、Z `stall`（菜攤加價；X～Z 2026-11-17 加的；舊分頁沒有這些欄標題，`farmsSheet()` 會補）。
  - 蹭網紀錄（公開，`cengwang.html`）：`{ type: 'wifiLog', device, session?, recs: [一輪的紀錄…] }`（最多 20 輪，格式同 `dongbuli-cengwang-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 輪）。規則跟菜園紀錄一樣。Sheet `Wifis`（自動建，`setupWifis()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`、F `sales`、G `wifi_ms`（連著 28 樓幾毫秒）、H `episodes`、I `drama`、J `strikes`（被抓幾次）、K `looks`（真的轉頭幾次）、L `dodged`（轉頭時已經放開幾次）、M `fakes`、N `connects`（按了幾次）、O `perfect`、P `grade`、Q `ms`、R `login`、S `boost_ms`（加速多出來的毫秒）、T `max_mult`（最快到幾倍）、U `mode`（`normal`／`endless`）、V `season`（無盡模式撐到第幾季）、W `recovered`、X `phones`、Y `glances`、Z `routers`、AA `idle_end`、AB `shop`（JSON，道具等級）、AC `breads`（丟了幾片麵包）、AD `antenna`（天線加成多賺的）、AE `fine`（網路使用費，負的）（W～AE 是 2026-11-17 加的，之前手機有送、後端沒存；舊分頁 `wifisSheet()` 會補標題）、AF `rices`（電鍋叮了幾次，2026-11-17 加的）。
  - 早餐店紀錄（公開，`zaocan.html`）：`{ type: 'zaocanLog', device, session?, recs: [一輪的紀錄…] }`（最多 20 輪，格式同 `dongbuli-zaocan-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 輪）。規則跟蹭網紀錄一樣。Sheet `Zaocans`（自動建，`setupZaocans()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`、F `sales`、G `grade`、H `customers`（來了幾位）、I `served`、J `angry`、K `items`（賣出幾份）、L `tips`、M `ito`（伊藤刮中的小費）、N `quality`（漂亮加給）、O `burnt`、P `spilled`、Q `wrong`（送錯）、R `trashed`、S `rolls_nice`、T `rolls_messy`、U `drinks_perfect`、V `drinks_short`、W `eggs_half`、X `eggs_full`、Y `flips`、Z `fastest_ms`（最快出餐）、AA `avg_wait_ms`、AB `ex`（前夫來了幾次）、AC `ito_wins`、AD `specials`（JSON：duck／ito／ex／dog 各來幾次）、AE `menu`（JSON：每種賣幾份）、AF `shop`（JSON，之後的升級等級）、AG `ms`、AH `len`（一輪幾秒）、AI `login`。
  - 貨運紀錄（公開，`huoyun.html`）：`{ type: 'shipLog', device, session?, recs: [一趟的紀錄…] }`（最多 20 趟，格式同 `dongbuli-huoyun-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 趟）。規則跟早餐店紀錄一樣。Sheet `Ships`（自動建，`setupShips()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`、F `sales`、G `grade`、H `sank`、I `hull`（剩幾格）、J `picked`、K `max_combo`、L `combo_bonus`、M～P `small`／`big`／`crate`／`gold`、Q `bottles`、R `ito_wins`、S `dogs`、T `ducks`（點頭）、U `duck_hits`、V `trash`、W～Y `pet`／`bag`／`router`、Z `reefs`、AA `ships`（撞到貨輪）、AB `gulls`、AC `gull_shoo`、AD `gull_steals`、AE `raccoons`、AF `raccoon_shoo`、AG `raccoon_steals`、AH `stolen`（被偷多少錢）、AI `lanes`（換了幾次航道）、AJ `events`（`fog,wind,gull`）、AK `shop`（JSON，之後的升級）、AL `ms`、AM `len`、AN `login`、AO `mode`（`normal`／`endless`）、AP `zone`（無盡模式開到第幾海域）、AQ `dist`（航程，百分之一海里）、AR `whirls`、AS `gusts`、AT `whale_hits`、AU `buoys`、AV `rush`（無盡模式最快幾倍，2026-11-17 加的）（舊分頁 `shipsSheet()` 會補標題）。
  - 甜點店紀錄（公開，`tiandian.html`）：`{ type: 'dessertLog', device, session?, recs: [一輪的紀錄…] }`（最多 20 輪，格式同 `dongbuli-tiandian-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次、全站每小時超過 2000 輪）。規則跟早餐店紀錄一樣。Sheet `Desserts`（自動建，`setupDesserts()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`、F `sales`、G `grade`、H `customers`、I `served`、J `angry`、K `scrapped`（報廢幾盤）、L `wrong`（放錯）、M `missed`（漏放）、N `tips`、O `ito`、P `bubbles`、Q `pauses`、R `rewinds`（倒轉把手用了幾次；2026-11-17 拿掉了，之後都是 0）、S `staff`（店員幫放幾次）、T `fastest_ms`、U `avg_wait_ms`、V `specials`（JSON：duck／ito／dog）、W `menu`（JSON：每種料放了幾次）、X `shop`（JSON）、Y `ms`、Z `len`、AA `login`、AB `ito_wins`（伊藤刮中幾次，2026-11-17 加的）、AC `overlap`（翻桌：前一盤還在轉盤上就跟著上去的盤數，2026-11-17 加的）。
  - 疊巢紀錄（公開，`diechao.html`，2026-11-18）：`{ type: 'stackLog', device, session?, recs: [一場的紀錄…] }`（最多 20 場，格式同 `dongbuli-diechao-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次（`STACK_LOGS_PER_HOUR`）、全站每小時超過 2000 場）。規則跟甜點店紀錄一樣（`logGate('stack', …)`、同一場重送不存兩次）。Sheet `Stacks`（自動建，`setupStacks()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`、F `layers`（疊幾層）、G `perfect`（「正」幾次）、H `miss`（沒疊到）、I `rollback`（回滾用了幾次）、J `tutor`（補習用了幾次）、K `max_streak`（最長連續「正」）、L `min_w`（最窄剩幾 px）、M `stage`（走到哪個階段）、N `last`（最後疊好的書）、O `stuck`（時間到時手上那本）、P `ms`、Q `len`（無盡模式是撐了幾秒）、R `login`、S `mode`（`normal`／`endless`，2026-11-18c 加的）。
  - 礦坑紀錄（公開，`kuangkeng.html`，2026-11-20d）：`{ type: 'mineLog', device, session?, recs: [一關的紀錄…] }`（最多 20 關，格式同 `dongbuli-kuangkeng-stats` 的 `recent`）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次（`MINE_LOGS_PER_HOUR`）、全站每小時超過 3000 關）。規則跟疊巢紀錄一樣（`logGate('mine', …)`、同一關重送不存兩次）。監修中試玩不送。Sheet `Mines`（自動建，`setupMines()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`（那關的工資）、F `lv`、G `win`、H `gain`（那關挖到的兩）、I `liang`（結束時累積的兩）、J `target`、K `lost`、L `dyn_used`、M `dyn_left`、N `items`、O `buff`、P `haul`（JSON，只收認得的東西 `MINE_HAUL`）、Q `shop`（JSON，店面各項幾級）、R `ms`、S `len`、T `final`（`win` 而且第 10 關才會是 true）、U `login`。
  - 魚缸紀錄（公開，`yugang.html`，2026-12-04b 先準備好，**網頁還沒接**，上線時才送）：`{ type: 'fishLog', device, session?, recs: [一缸的紀錄…] }`（最多 20 缸）→ `{ result: 'success', saved, skipped }` 或 `error`（沒裝置代號、一支手機每小時超過 60 次（`FISH_LOGS_PER_HOUR`）、全站每小時超過 2000 缸）。規則跟礦坑紀錄一樣（`logGate('fish', …)`、同一缸重送不存兩次）。Sheet `Fishes`（自動建，`setupFishes()` 可以先建）：A `timestamp`、B `at`、C `line_id`、D `device`、E `total`（那缸的工資或出勤費，上限 300000）、F `tank`（1～4）、G `clear`、H `all`（`clear` 而且第 4 缸、四缸全過才是 true）、I `len`（秒）、J `lost`（送走幾條魚）、K `boss`（打倒那缸的王）、L `eggs`、M `fish`（結束時幾條魚）、N `koi`（幾條招財錦鯉）、O `money`（結束時缸裡的錢）、P `pets`（帶進缸的，逗號分開，只收 `FISH_PETS`）、Q `owned`（有幾隻寵物）、R `run_len`、S `run_lost`（這一輪四缸加起來，結業證書上的數字）、T `login`。
  - 排行榜（公開，`rank.html`）：`{ type: 'leaderboard', session? }` → `{ result: 'success', at, players: [{ name, picture, avatar, xitou: { n, money, best, ms }, clean: { … }, farm: { n, money, best }, wifi: { n, money, best, alive: { ms, all, season, total } | null, endless: { money: { total, ms, season } | null, alive } }, zaocan: { n, money, best, served: { n, items, angry, total } | null }, dessert: { n, money, best, served: { n, angry, scrapped, total } | null }, stack: { n, money, best, layers: { n, perfect, total } | null, endless: { far: { n, perfect, total, ms } | null, money: { total, n, ms } | null } }, mine: { n, money, best, deep: { lv, liang } | null, clears }, ship: { n, money, best, combo: { n, total, picked } | null, endless: { money: { total, ms, zone, dist } | null, far: { dist, zone, total, ms } | null } }, spend: { total, scratch, donate, lamp, shop, won }, me }] }`。只有 `Players` 裡的人（LINE 登入過），沒打過工也沒花過錢的不列；`spend.total` 是 F 欄 `spent`，`shop` 是 J 欄的 `shop.spent`，`donate`／`lamp` 是 I 欄的 `gongde.donated`／`lit`，`scratch` = 剩下的（跟會員中心「花掉」的拆法一樣），`won` 是 `earned.scratch`＋`earned.caishen` 的 `total`；`n`、`money` 是 `earned` 的 `times`、`total`，`best` 是 `Washes`／`Cleans` 裡這個 `line_id` 最高的 `total`（沒有是 `null`），`ms` 是那場花多久（同分取快的）。**不回 `line_id`**，有帶 `session` 的話自己那列 `me: true`。`farm`、`wifi`、`zaocan`、`ship` 從 `earned.farm`／`earned.wifi`／`earned.zaocan`／`earned.ship` 讀（`zaocan.served` 是 `Zaocans` 裡出餐最多的一天，`ship.combo` 是 `Ships` 裡最長的連撈）（`best` 是一輪最多拿多少錢；蹭網、貨運的 `best` 例外，見下面），**`wifi.best`、`ship.best`、`ship.combo` 只算一般模式**（從 `Wifis`／`Ships` 算，不是 `earned` 的 best；`Ships` 的 AO `mode` 不是 `endless` 都算一般），`ship.endless.far` 是無盡模式航最遠的一趟（AQ `dist`，一樣遠比運費）、`endless.money` 是無盡模式最多的一趟／一輪。`wifi.alive`（＝`wifi.endless.alive`，舊頁面用）是 `Wifis` 裡這個 `line_id` 無盡模式**連著 28 樓最久**的那輪（`boardAlive()`，比 G `wifi_ms`，放著掛機的時間不算；`{ ms: 連線毫秒, all: 那輪總共毫秒, season, total }`；部署新版前送上來的列沒有 U `mode`，`ms` 超過 61 秒的也當無盡模式，季數用秒數算）。**排程 `cronBoard()` 每 5 分鐘先算好**（`buildBoard()`，2026-11-18 使用者定的；以前是有人打開才算、存 1 分鐘，所以大多數人要等約 4 秒），存 CacheService `board:v14` 10 分鐘（`BOARD_CACHE_SEC` 600；**切段存**：`boardCachePut()`／`boardCacheGet()` 每段 `BOARD_CHUNK` 30,000 字，因為快取一筆最多 100KB，玩家多了整份榜放不下；少一段就當沒快取；改了回傳格式要把版本加一）。打開排行榜只讀快取；沒有（剛部署、排程停了）才當場算再存，所以剛打完工最多約 5 分鐘才上榜。**刷新**：帶 `fresh: true` 就當場重算、存回快取，後端不擋次數（使用者 2026-11-18 定的：只在網頁擋同一支手機一分鐘一次）；回傳多 `refreshed`（true 重算了／false 給快取；舊後端沒有這欄）。**只讀新的列**：每個人在 Washes／Cleans／Wifis／Zaocans／Ships／Desserts／Stacks 最好的那場記在 Sheet `Board`（第 1 列是標題、第 2 列每張表一格 JSON `{ row 讀到第幾列, best }`，再來 `version`、`epoch`；**照標題找欄**（`boardStateRow()`），所以加一張新的表只是多一欄、其他表接著讀，不用從頭讀；`BOARD_STATE_VERSION` 3（2 是加了 Ships、3 是一般和無盡模式分開記，都從頭讀過）；`BOARD_SOURCES` 每張表的 `merge()` 規則，`boardScan()` 只讀 `row` 後面新增的列），表再大算榜也一樣快；改了 `merge` 規則要把 `BOARD_STATE_VERSION` 加一（會從頭讀，已經封存走的不算了）。存回去用 `saveBoardState()` 排隊、`epoch` 變了（剛好有人封存）就不存；有人直接在 Sheet 刪列，成績留著、從現在最後一列接著讀。不排隊（只有存 Board 那一下排隊）。**紀錄表太大**（一份試算表最多 1,000 萬格）：編輯器執行 `logSize()` 看用了幾 %；`archiveLogs()` 把 90 天以前的 Washes、Cleans、Farms、Wifis、Zaocans、Ships、Desserts、Stacks、Gongde 搬到新的一份試算表「丼步喱紀錄封存 日期」再刪掉（先把成績記進 Board，`row` 減掉搬走的列數、`epoch` 加一），排行榜的最好成績照樣算數。
    - **月榜（2026-12-17，只有新後端）**：多帶 `month: 'now' | 'prev'` → 同樣的 `players`，但錢、次數是這個月的（現在 − 月初的底），最高分、無盡是這個月的；`spend`、`company`、`island` 是 `null`；多 `month`（`2026-12`）、`from`、`to`，那個月沒有底是 `none: true`。有稱號的人（總榜、月榜都是）多 `title: { month, n }`。會員中心的 `{ type: 'titles', session }` → `{ titles: [{ month, kind: 'work', amount }] }`。細節、資料表在 `worker/README.md`「月榜」。
  - 保險（要帶 `session`，`baoxian.html`）：`{ type: 'policyList' }` → `{ result: 'success', now, policies: [{ id, plan, name, days, amount, rate, start, end, status, closed, payout, due, surrender }], rules: { plans: [{ key, name, days, rate }], min, max, activeMax, surrenderBase } }`（還在保的全部＋最近 10 張結束的；`status` 是 `active`／`matured`（領了滿期金）／`surrendered`（解約），`due` 是滿期金，`surrender` 是現在解約拿回多少）。`{ type: 'policyBuy', plan: 'd3'|'d5'|'d7', amount }` → 同上再加 `id`、`wallet`（從 `Players` 的錢扣，不加 `spent`；錯誤：沒有這種保單、保額不是 1 萬～10 萬的整數、已經 3 張、錢包不夠）。`{ type: 'policyClaim', id }` → 加 `payout`、`interest`、`wallet`（要滿期才能領，利息加進 `earned.insure`）。`{ type: 'policyCancel', id }` → 加 `payout`、`wallet`（滿期前才能解，拿回 `floor(保額 × (0.7 + 0.3 × 經過比例))`，少拿的不算 `spent`）。三個會改錢的在 `LOCKED_TYPES`；別人的保單找不到；一個玩家每小時最多 120 次。時間都用後端的。Sheet `Policies`（自動建，`setupPolicies()` 可以先建）：A `created`、B `id`（`P` + 7 碼）、C `line_id`、D `plan`、E `amount`、F `rate`、G `start`、H `end`、I `status`、J `closed`、K `payout`。
  - 公司・開（要帶 `session`，`company.html`，2026-11-26 做法 C）：遊戲在手機跑、存檔整份存在 Sheet `Saves`，錢跨出公司的那一步由後端一次做完。都不在 `LOCKED_TYPES`，讀寫存檔那一段自己 `withLock()`；一個玩家每小時最多 600 次（`COMPANY_OPS_PER_HOUR`）。
    - `{ type: 'companyLoad' }` → `{ result: 'success', save（沒開過公司是 null）, rev, now, inject: { d, amt }, founder（是不是創始執行長，2026-11-26d） }`。
    - `{ type: 'companySave', save, rev }` → `{ result: 'success', save, rev }`（`rev` 加一）。`rev` 不是後端現在的版本（另一支手機存過）→ `{ result: 'conflict', save: 後端那份, rev }`；賺太快 → `{ result: 'rejected', save: 後端那份, rev }`，帳本 `flags` 加一（灰色產業 `save.ind` 是 `gang`／`loan`／`club`／`host` 的速度上限多乘 `COMPANY_GRAY_K` 1.6，2026-12-03c）。存檔最多 45,000 字；只檢查 `stage`（0～4）、`acct`（整數）、`name`、`jobs`／`staff` 是陣列，其他照存。第一次（`rev: 0`）開新公司，已經有了回 `conflict`。
    - `{ type: 'companyInject', save, rev, amount }`：先照 `companySave` 收存檔，再從 `Players` 的錢扣 `amount`、加進 `save.acct`，存檔版本加一（**不加 `spent`**，跟保險一樣是搬錢）。每天（台灣日期）最多當階的 `inject`（車庫 $33,000…大樓 $900,000，`COMPANY_STAGES` 要跟 `assets/company-rules.js` 一樣）。回 `{ result, save, rev, wallet, amount }`。
    - `{ type: 'companyCashOut', save, rev, amount }`：公司帳戶 → 錢包，加進 `earned.company`。`amount` 不能超過 `save.acct`。
    - `{ type: 'companyPay', save, rev, amount, what }`（2026-11-26f）：用錢包買東西（簽約金、換一批應徵、訓練、設備、廣告）。網頁先把買到的東西放進存檔再送，後端收存檔、從錢包扣 `amount`（算 `spent`）、`save.paid` 加上去，一起寫進去；版本不對回 `conflict` 不扣錢。以前是網頁自己扣錢包、存檔 30 秒後才送，換手機時存檔還沒送到，錢扣了東西卻不見（使用者 2026-11-26 回報請員工被扣兩次、人都不見）。
    - `{ type: 'companyOvertime', save, rev, job }`：錢包付那件還沒做完的那部分（`c.gross` × `(end − 現在) / (end − start)`，最少一成、進位到十塊，2026-11-27e；算 `spent`），那件的 `end` 改成現在，帳本 `ot` 加上去。
    - **賺錢速度**：累計淨賺 E ＝ 公司帳戶 ＋ 轉出 − 增資 ＋ 搬家花掉的；E − 加班費 × 2（`COMPANY_OT_K`）不能超過額度 `bank`。`bank` 每小時加「基本價 × 3.5 × 60 × 位子 × 3」（`COMPANY_RATE_K`，各種加成全開也到不了：車庫約 $2.7 萬／小時、大樓約 $53.8 萬），最多比上次多存 24 小時（`COMPANY_BANK_HOURS`，放著不玩不會一直累積）；新公司一開始 $5,000。
    - Sheet `Saves`（自動建）：A `created`（成立時間，寫的時候用帳本的 `meta.created`；2026-11-30 以前每次存檔都被蓋成現在，所以公司・榜的天數看 `meta.created`）、B `line_id`、C `game`（`company`；之後小島也放這裡）、D `rev`、E `updated`、F `data`（存檔 JSON）、G `meta`（帳本 JSON：`created`、`at`、`bank`、`Et`、`E`、`ot`、`out`、`inj`、`stage`、`injD`、`injAmt`、`flags`、`flagAt`、`flagOver`）、H `name`、I `stage`、J `earned`（E，之後公司・榜用）。 **K～Z**（2026-12-08）：存檔拆格用（見下面小島），公司・開、功德・山不用。
    - 公司的回應都多 `ledger: { inj, out, ot }`（累計增資、轉出、加班費，會員中心的帳用）。`leaderboard` 的 `spend` 多 `company`（存檔裡的 `paid`：用錢包付的簽約金、設備、加班費…），`scratch` 會扣掉它（2026-11-26e）。
    - **公司・榜**（2026-11-26）：`leaderboard` 每個人多 `company: { name, stage, earned（Saves 的 J 欄）, days（開幾天）, ind（產業，2026-12-02；存檔沒有就是 design）, founder }`，沒開公司是 `null`；只有公司、沒打工也沒花錢的人也上榜（`companyBoard()`）。快取版本 `board:v15`。**創始執行長**：指令碼屬性 `COMPANY_FOUNDER`（許願的人的 LINE 代號）；主人在 admin 後台「玩家」每張卡片下面按「設為公司・開的創始執行長」（`{ type: 'gaFounderSet', token, key }`，`key` 是玩家卡片的 `key`，空的就是取消；只有一位，設別人就換人；回 `gaPlayers()` 的內容，每個玩家多 `founder`），2026-11-26 使用者說這個願不在許願池裡。`setCompanyFounder()`（編輯器執行，從許願池找）還留著。
    - 測試：`apps-script` 外面用模擬的 Apps Script 跑過（開公司、兩支手機同時開、舊版本存檔、灌錢被擋、增資額度、轉出、舊版本重複轉出、加班費、搬家、放三天、太大的存檔）。
  - 我的小島（要帶 `session`，`xiaodao.html`，2026-12-01）：規則整份在 `apps-script/XiaodaoRules.gs`（`sh tools/xiaodao/rules_to_gas.sh` 從 `assets/xiaodao-rules.js` 抄的，**在 Apps Script 是另一個檔案，跟 Code.gs 一起貼**）。網頁送的只有「做什麼」，後端照同一份規則做、扣真的錢包，存檔永遠是後端做出來的。一個玩家每小時最多 1,500 次（`ISLAND_OPS_PER_HOUR`）。
    - `{ type: 'islandLoad' }` → `{ result: 'success', save, rev, now, rent: { 設施: { at, bank } }（已經結算到現在）, wallet, ledger: { paid, rentGot }, rulesVer }`。第一次來先寫一座新的島（送的帳篷從現在開始收租）。
    - `{ type: 'islandAct', acts: [動作…]（最多 40 個）, rev }`（自己 `withLock()`）：動作照 `XiaodaoRules.apply` 的格式（`plot`、`build`、`buyv`、`park`、`depot`、`sell`、`buyf`、`place`、`move`、`stow`、`sellf`、`deco`、`buyc`、`sellc`、`wrin`、`wrout`、`casein`、`caseout`、`gacha`），另外 `{ t: 'rent', k }` 收某個設施的租。照順序做，每個動作前先把金庫照「動作前」的島結算到現在。花錢的算 `spent`、記帳本 `paid`；賣掉拿回買價一半（不算賺）；收租加進錢包、`earned.island`（不算 `spent`）。回 `{ result, save, rev, now, rent, wallet, ledger, results: [{ ok, t, cost, got?, lv?, amount?… }], stop（做不到的那一個是第幾個，都做好是 -1）, err }`；做到一半做不到就停，前面的照樣存。`rev` 不是後端現在的版本 → `{ result: 'conflict', save: 後端那份, … }`，一個都不做。
    - Sheet `Saves` 同一張（`game = 'xiaodao'`）：F 存檔、G 帳本（`{ created, rent, paid, rentGot, worth, tier, plots, house }`）、I 島第幾級、J 身價。**存檔拆格**（2026-12-08，家具上限 300 → 600）：存檔超過 `SAVE_CHUNK`（32,000 字；一格最多五萬字，備份匯出 .xlsx 一格超過 32,767 字會被截）就切段，第一段放 F、其他依序放 K～Z（`SAVE_EXTRA_COL` = 11 起 `SAVE_EXTRA_N` = 16 欄），切段的每一格前後各加一個「~」（Sheet 才不會把「=…」「123」當公式或數字）；沒切段的照舊是原本的 JSON（舊存檔照常讀）。`saveJoin(列)` 讀、`saveSplit(字串)` 寫；`findSave` 一次讀整列 A～Z（`SAVES_W` = 26），`writeIsland` 一次寫整列、用不到的格寫空字串（存檔變小以後不會接到舊的尾巴）。`savesSheet()` 欄數不夠 Z 會自己補。存檔最多 `ISLAND_SAVE_MAX` = 544,000 字（17 格 × 32,000）；600 件家具＋每間 5 格佈置存滿＋小日記滿實測約 22 萬字（7 格），每次 `islandLoad`／`islandAct` 回傳約 22 萬字、gzip 約 14KB。所有讀小島存檔的地方（`islandLoad`、`islandAct`、`islandVisit`、訪客簿寫島主小日記、前夫）都經過 `findSave`；排行榜（`islandBoard`）只讀 A～J。拜訪的快取（`visitCachePut`）一段 30,000 字、最多 8 段（中文最多約 90KB，守住 CacheService 一筆 100KB）。存檔裡有一筆 `{ key: 'diary' }` 是小日記（2026-12-01，最多 60 條代號，規則檔 `apply()` 和 `rentCollect()` 自己寫，後端不用另外做事）。
    - `leaderboard`：有島的人多 `island: { worth, tier, plots, house }`（只有島的人也上榜）；`spend` 多 `island`（小島用錢包付的），`scratch` 會扣掉它。快取版本 `board:v16`。
    - 測試：模擬的 Apps Script 跑過（新玩家、一次好幾個、conflict、金庫最多 12 小時、收租、錢不夠停下來、扭蛋、擋不能蓋的、沒登入、排行榜）。
    - **拜訪小島**（2026-12-05 第一階段，只能看；**還沒開放**）：`{ type: 'islandVisit', session, key, not? }`。`key` 是玩家代號（`playerKey()` 那 12 碼），空的或 `'random'` 是搭船隨便逛（隨機挑一座有島、不是自己的；`not` 是現在看的那座，盡量不要又抽到）。回 `{ result: 'success', key, name, avatar, picture, save, worth, isle: { built, fairToday }, now, rulesVer, mine }`：名字照排行榜（暱稱優先、指定頭像有的話 `picture` 給空的）；`save` 只留畫畫要的（`visitSave()`：地、設施、停著的車船、擺著的家具、衣服、展示櫃裡的藏品、地板壁紙、現在用的樓梯），**不給**佈置存檔（`layout`）、小日記、扭蛋次數、倉庫裡的東西；`worth` 是 `Saves` 帳本的身價（存檔瘦身過，網頁自己算會少）；`mine` 是不是自己的島。**不回** LINE 代號、錢包、帳本、金庫、收租數字、版本號。錯誤都是 `result: 'error'`：`closed: true`「拜訪小島還沒開放」、`missing: true`（代號格式不對、找不到這座島）、`empty: true`（附近海上還沒有別人的島）、每人每小時 `VISIT_PER_HOUR` 120 次。沒登入回 `unauthorized`。不排隊、不寫 Sheet、不碰錢包、沒有獎勵。
      - **開關**：`VISIT_OPEN = false` 的時候只有指令碼屬性 `VISIT_TESTERS`（逗號分隔的玩家代號，大小寫、全形逗號都認得）裡的人叫得到。開放時改 `true`、部署新版本（網頁 `xiaodao.html`、`rank.html` 的 `VISIT_OPEN` 也一起開）。
      - **快取**：每座島 `visit:isl:<代號>` 60 秒（`VISIT_CACHE_SEC`，主人剛改的最多 60 秒後才看得到；切段存，一段 30,000 字，超過 4 段就不快取）；「玩家代號 → 誰」的對照表 `visit:idx:v1` 10 分鐘（只在後端，找不到的代號會重查一次，剛上島的人也找得到）。
      - `islandLoad` 多回 `key`（自己的玩家代號，「寄船票給朋友」的連結用）。船票只帶代號；朋友沒登入時，網頁用公開的 `leaderboard`（`island.key`）找主人的名字。`leaderboard` 的 `island` 多 `key`（身價・榜的「去逛逛」用），快取版本 `board:v18`。admin 後台玩家卡片顯示玩家代號（`gaPlayers` 本來就有 `key`）。
      - 第二階段（訪客簿、好想住）、第三階段（明信片）之後接在 `islandVisit` 旁邊，用同一個 `key` 認島。
      - 測試：模擬的 Apps Script（`/home/claude/work/visit/test_visit.js`）：沒登入、不在試玩名單被擋、在名單成功（名字、頭像、大頭貼）、不回敏感欄位（整包找不到 LINE 代號、沒有佈置存檔／日記／倉庫）、自己的島、找不到、代號格式不對、隨機 40 次不抽到自己、`not`、快取 60 秒內看到舊的、過期看到新的、7 萬字切 3 段、少一段當沒快取、剛上島的人、每小時上限、`VISIT_OPEN` 打開、排行榜有 `key` 沒有 LINE 代號、admin 玩家有 `key`。
    - **拜訪小島・第二階段：留下足跡**（2026-12-05，還沒開放，開關跟上面一樣：`VISIT_OPEN`、`VISIT_TESTERS`；不給任何獎勵、不碰錢包、不寄信）：都要帶 `session`，關著時不在試玩名單回 `{ result: 'error', error: '拜訪小島還沒開放', closed: true }`。
      - `{ type: 'visitBook', key? }`：`key` 空的或自己的代號＝島主看自己的（最多 50 筆，每筆有 `id`、`erased`）；別人的＝作客看那座島（最多 20 筆，沒有 `id`，多 `me: { stamped, liked, msg }` 今天自己的狀態）。回 `{ result, owner, likes, stamps, last, max: 40, entries: [{ at, day, name, avatar, picture, msg, like, id?, erased? }], me? }`。每人每小時 300 次。
      - `{ type: 'visitStamp', key, msg? }`：在別人的島蓋章（自己的島回 `own: true`）。今天第一次＝蓋章（`stamped: true`），島主的小日記多一行（`XiaodaoRules.diaryGuest`，同一天第 4 位起合併；**不加存檔版本號**）；今天蓋過了＝改留言（`edited: true`，每人每小時 30 次）。留言 `visitMsg()`：去控制字元和換行、最多 40 字（超過回錯誤）、像網址的整句換成「（這句被海風吹走了）」。回跟 `visitBook` 一樣（作客那種）。
      - `{ type: 'visitLike', key }`：好想住，每人每天每座島一次（第二次回「今天已經說過好想住了」）；只在那座島上顯示，不上排行榜。
      - `{ type: 'visitErase', id }`：島主擦掉自己島上的一則留言（只清 `msg`、章留著，`erased` 記 `host 時間`）；別人島上的回「只能擦自己島上的留言」。回島主的 `visitBook`。
      - 上限：一個人一天最多在 `VISIT_ISLANDS_PER_DAY` 30 座島蓋章／按好想住；一座島一天最多收 `VISIT_GUESTS_PER_DAY` 100 位客人。蓋章、好想住、擦掉都在 `withLock()` 裡（不在 `LOCKED_TYPES`）。
      - **回訪**（第二階段第一輪審稿）：`visitBook` 每筆多 `vk`＝那位客人的島的代號（就是他的玩家代號；有島才給，沒島是空字串）。作客看的時候自己那筆 `mine: true`、排最上面、`vk` 是空的。**為什麼直接給玩家代號**：有島的人的代號本來就在 `leaderboard` 的 `island.key` 公開（身價・榜「去逛逛」就是用它），多給在這裡不會多洩漏；沒島的人不給，他的代號不會因為去蓋章被公開；拿到代號也只能「去逛」，`islandVisit` 一樣要登入、要開放或在試玩名單。所以沒有另外做一組 HMAC 代號。
      - `islandLoad` 多回 `book: { last（最後一次有人蓋章）, likes, stamps, recent（最近 50 個章的時間，網頁算「有 N 位客人來蓋過章」） }`（拜訪小島關著、自己不在試玩名單是 `null`），家門口「訪客簿」紅點和「好想住 N」用。
      - Sheet `Visits`（自動建）：一人一天一座島一列。A `timestamp`、B `id`（`v`＋12 碼）、C `day`（台灣日期）、D `host`（島主的玩家代號）、E `guest`（客人的玩家代號）、F `name`、G `avatar`、H `picture`（蓋章當下的，照排行榜：暱稱優先）、I `msg`、J `stamp`、K `like`、L `erased`、M `updated`。**只存玩家代號，不存 LINE 代號**；公開的回應連玩家代號都不回。每座島的訪客簿快取 `vbook:v1:<代號>` 60 秒，寫了就清。不封存、不備份以外的處理（量小）。
      - admin 後台（要 `GAME_ADMIN_PASSWORD` 的通行證）：`{ type: 'gaVisitList' }` → `{ open, testers（試玩名單幾人）, list: [{ id, at, day, host, hostName, guest, guestName, msg, erased }] }`（全站最新 100 則有留言或被擦過的）；`{ type: 'gaVisitErase', id }` 擦掉一則（`erased` 記 `admin 時間`），回 `gaVisitList`。
      - 測試：模擬的 Apps Script（`/home/claude/work/visit/test_visit2.js`，42 項）：沒登入、不在名單、自己蓋自己的島、一天兩次（第二次改留言、不多一列）、40 字上限、網址被換掉、`=` 開頭加 `'`、好想住一天一次（隔天可以）、好想住跟蓋章同一列、島主擦、別人不能擦、admin 擦、admin 沒通行證、小日記多一行（同一天第 4 位起合併）、寫小日記不加版本號、島主送動作照常、一座島一天客人上限、一個人一天島數上限、找不到的島、錢包沒動、回應沒有 LINE 代號也沒有客人的玩家代號。
    - **拜訪小島・第三階段：明信片**（2026-12-05，還沒開放，開關一樣；不給獎勵、不碰錢包、不寄 email）：都要帶 `session`。
      - `{ type: 'cardSend', key, design, msg? }`：寄一張給那座島（自己的島回 `own: true`）。`design` 要是 `CARD_DESIGNS`（`night27`、`sunrise`、`boat`、`temple`、`julie`、`fireworks`，跟網頁 `assets/xiaodao-card.js` 一樣）；`msg` 走 `visitMsg(msg, 60)`（最多 60 字、像網址的整句被海風吹走）。每人每天對同一座島 1 張（第二張回 `sentToday: true`）、一天全部最多 `CARD_PER_DAY` 10 張；一座島信箱最多 `CARD_BOX_MAX` 60 張，滿了最舊的自動丟掉（`tossed` 記 `full`）。回 `{ result, sent, id, design, msg, me: { card: { design, msg, day, at } } }`（網頁拿來顯示唯讀的「你今天寄的」）。`withLock()`。
      - `{ type: 'cardList' }`：只看得到自己的信箱（新的在前，最多 60 張）→ `{ result, cards: [{ id, at, day, name, avatar, picture, design, msg, vk }], max: 60, box: 60, to }`（`to`：島主自己的名字，明信片背面「寄給 ○○」用，暱稱優先、跟排行榜一樣）。`vk` 跟訪客簿一樣：寄件人有島才給（回訪用），沒島是空的；不回 LINE 代號。每人每小時 300 次。
      - `{ type: 'cardToss', id }`：島主丟掉自己信箱裡的一張（別人的回「只能丟掉自己信箱裡的明信片」），回 `cardList` 那包再加 `tossedId`。
      - `visitBook`（作客）的 `me` 多 `card`（今天寄過這座島了沒）；`islandLoad` 的 `book` 多 `cards`（信箱幾張）、`cardRecent`（每張的時間，家門口小旗子、進島紙條用）。
      - Sheet `Postcards`（自動建；讀的時候沒有這張分頁就當沒有）：A `timestamp`、B `id`（`c`＋12 碼）、C `day`、D `host`（島主的玩家代號）、E `sender`（寄件人的玩家代號）、F `name`、G `avatar`、H `picture`（寄的當下，暱稱優先）、I `design`、J `msg`、K `tossed`（`host`／`admin`／`full`＋時間）。只存玩家代號。
      - admin 後台：`{ type: 'gaCardList' }` → `{ open, list: [{ id, at, day, hostName, senderName, design, msg, tossed }] }`（全站最新 100 張，含丟掉的）；`{ type: 'gaCardToss', id }` 丟掉一張（`tossed` 記 `admin`），回 `gaCardList`。
      - 測試：模擬的 Apps Script（`/home/claude/work/visit/test_visit3.js`，31 項）：沒登入、不在名單、寄給自己、不認得的款式、61 字、寄出、同一天同一座島第二張、網址被海風吹走、60 字剛好、沒島的人也能寄、島主看信箱、回訪的 `vk`、回應沒有 LINE 代號、別人只看得到自己的、`visitBook` 的 `me.card`（今天寄的那張 `{ design, msg, day, at }`，沒寄是 `false`）、`cardList` 的 `to`、`islandLoad` 的摘要、別人丟不掉、島主丟、丟過的再丟、admin 看和丟、一天全部上限、信箱滿了丟最舊的（記 `full`）、錢包沒動。
    - **前夫的備份鑰匙**（2026-12-07，**還沒開放**：`STEAL_OPEN = false`，關著的時候只有 `VISIT_TESTERS` 裡的人用得到；也要拜訪小島開著）：都要帶 `session`。不寄 email、不給島主看小偷是誰。
      - 道具：`PERK_TYPES.exkey`「前夫的備份鑰匙」（只能 admin 後台發、可以收回；跟其他專屬道具一樣「有／沒有」，**不會用掉**，使用者：「有道具就能一直開」）。道具庫打開 admin 時自動放進去。錢包的 `perks` 有它（`perk: 'exkey'`），但 `STEAL_OPEN` 關著時只給試玩名單裡的人。
      - `islandVisit` 多回 `exkey: true|false`（只給本人；逛自己的島、沒開放、不在名單就沒有這欄），有鑰匙再多 `steal`：`ok`（今天還能偷）、`again`（今天偷過這座島了）、`busy`（這座島今天被偷滿 3 次）。網頁拿來決定按鈕灰不灰、島上的小鑰匙記號。
      - `{ type: 'islandSteal', key }`：在那座島的家門口用備份鑰匙。`withLock()` 裡：沒鑰匙回 `nokey`；同一人同一座島一天一次（`again`）；同一座島一天最多被偷 `STEAL_HOST_DAY` 3 次（第 4 次 `busy`「這座島今天被前夫光顧太多次了」）；偷自己的島回 `own`。先照時間把島主每個設施的金庫補到現在（`XiaodaoRules.rentSettle`，跟收租一樣），挑金庫最多的那個，偷 `min(金庫, 隨機 $2,000～$5,000)`；最多的那個不到 `STEAL_FLOOR` $1,000 → `{ result: 'success', empty: true, amount: 0 }`（白跑一趟，不記、不算今天那一次）。成功：島主那個設施的金庫扣掉（不加存檔版本號）、`meta.trace[設施] = { at, amt }`（地上的腳印；amt 是這個設施被摸走的累計，點腳印寫「從○○摸走 $X」；收一次那個設施的租就擦掉）、`meta.stolen` 累計、小日記一行（`XiaodaoRules.diaryThief`，同一天合併）；小偷錢包加錢、記 `earned.steal`（不算打工・榜、不算身價）；Steals 記一列。回 `{ result, amount, k（設施）, fac（「家」「車庫」「碼頭」「停機坪」「發射台」）, wallet }`。每人每小時 30 次。
      - 島主：`islandLoad` 的 `book.stolen`（最近 20 筆 `{ at, amount, k }`，沒有是誰）；`islandLoad`／`islandAct` 回的 `trace`（`{ 設施: { at, amt } }`）；`islandAct` 收某個設施的租時把那個設施的 `trace` 擦掉。
      - Sheet `Steals`（自動建）：A `timestamp`、B `id`（`s`＋12 碼）、C `day`（台灣日期）、D `host`（島主的玩家代號）、E `thief`（小偷的玩家代號）、F `fac`、G `amount`、H `perk`（用的是哪一筆 Perks）。只存玩家代號；任何公開回應、島主的回應、小日記都不放小偷的名字或代號。
      - admin 後台：`{ type: 'gaStealList' }` → `{ total, times, thieves: [{ key, name, times, total }], list: [{ id, at, day, thiefKey, thiefName, hostKey, hostName, k, fac, amount }] }`（最新 100 筆）。真名只在這裡。
      - 測試：模擬的 Apps Script（`/home/claude/work/visit/test_steal.js`，40 項）：開關關著非名單被擋、沒鑰匙、admin 發（不受開關限制）、`islandVisit` 的 `exkey` 和 `steal`（ok／again／busy）、錢包 `perks` 只給名單裡的人、不能重發、不能偷自己、金庫空白跑一趟不記、偷成功兩邊對得上、`earned.steal`、鑰匙不會用掉、一天一次、一座島一天三次、島主看到的和公開回應裡沒有小偷、小日記合併、腳印、收租擦掉腳印、島主收租少了被偷的、不算打工・榜、不算身價、admin 看得到真名、收回鑰匙就不能偷。
    - **小島帳本**（2026-12-08，使用者要看「玩家在小島的花費明細」；只在 admin 後台看，玩家看不到；不用開關）：
      - `islandAct` 每個花錢（`cost > 0`）或賣出拿回錢（`cost < 0`）的動作記一列；收租（`t: 'rent'`）、前夫偷的不記。做到一半停下來的只記做成功的那幾個。一次 `islandAct` 的所有列在最後（`writeIsland` 之後）用**一次** `setValues` 寫進去（`islandLogWrite`），不是一列一列 `appendRow`。帳本寫不進去只 `console.warn`，不影響這次的動作（錢包、存檔照常）。
      - 類別（`ISLAND_LOG_CATS`）：買地、蓋設施、車船飛機、家具、衣服、扭蛋、地板壁紙、樓梯、其他、賣出。品項是中文：`地 #48`（工地一次買好幾塊寫 `地 #47、#48（一次 2 塊）`，島升級加 `・島升到「參」`）、`家 → 海景別墅（第伍階）`、家具和衣服加顏色 `單人木床（胡桃木・綠）`、`扭蛋十連：扭到的名字…`、`地板「格子磁磚」`、`樓梯「大理石」`；賣出寫 `賣掉 ○○（家具／衣服／車船飛機）`，金額記正數（是拿回來的）。
      - Sheet `IslandLog`（自動建）：A `timestamp`、B `player`（玩家代號 `playerKey()`，**不存 LINE 代號**，格式設成文字）、C `name`（當下的暱稱，沒有就 LINE 名字）、D `cat`、E `item`、F `qty`（買地是塊數、扭蛋是 1 或 10，其他 1）、G `amount`（正數）、H `wallet`（這一筆做完的錢包餘額）。部署 `2026-12-08b` 以前的花費查不回來（以前只記總數：`Saves` 帳本的 `paid`）。
      - admin 後台（要 `GAME_ADMIN_PASSWORD` 的通行證）：`{ type: 'gaIslandLog', key?, limit? }`。`key` 是 12 碼玩家代號（空的＝全站），`limit` 預設 200、最多 1000。只讀表最後面 `ISLAND_LOG_SCAN` 5,000 列。回 `{ key, list: [{ at, key, name, cat, item, qty, amount, wallet }]（最新在前）, sum: { 類別: { n, amount } }, cats, spent（不含賣出）, sold（賣出拿回）, count, limit, scanned, more（還有更早的沒列出來）, from, to }`；加總只算這次回的這幾筆。回應裡沒有 LINE 代號。
      - 測試：模擬的 Apps Script（`/home/claude/work/visit/test_islandlog.js`，40 項）：買地、蓋、買家具、賣出各記一列、金額和每列的餘額對得上；做到一半停下來只記成功的；收租不記；扭蛋十連；沒通行證、亂寫的通行證拿不到；回應和 Sheet 裡沒有 LINE 代號；加總、找人、筆數上限、表很大只讀最後 5,000 列；跟關掉帳本的世界比，錢包、存檔、`spent`、`paid` 一模一樣；帳本寫壞了動作照樣成功；三筆一次寫（`setValues` 1 次、`appendRow` 0 次）；車船飛機、賣掉車。
    - **度假村**（2026-12-07，第六個設施，**還沒開放**：`RESORT_OPEN = false`）：規則在 `XiaodaoRules.gs` 的 `FAC.resort`（五階、要碼頭第 4 階、島的等級參以上、地塊 61～63）。`islandAct` 送 `{ t: 'build', k: 'resort' }` 時，開關關著又不在 `VISIT_TESTERS` 名單就停下來回「度假村還沒開放」（`resortAllowed()`）。每次 `islandAct` 也照名單設 `XiaodaoRules.FAC.resort.closed`（規則把沒蓋的當不存在：不能蓋、小日記不寫 `resortok`；已經蓋了的照常升級）。小日記多一種 `resortok`（碼頭、島的等級、南岸的地第一次湊齊，只寫一次）。已經蓋好的收租、身價、前夫都不看開關。`STEAL_FAC_NAME.resort` 是「度假村」。`islandLoad` 的 `book` 多一欄 `lastName`（最近一位來蓋章的客人的名字，就是訪客簿上本來就看得到的名字；只給島主自己，沙灘上那位睡著的客人用）。
    - **家的陸「三層豪宅」、柒「山海莊園」**（2026-12-08，**還沒開放**：`MANSION_OPEN = false`）：規則在 `XiaodaoRules.gs` 的 `FAC.house`（陸 $800,000、柒 $3,000,000，島的等級肆的 `cap.house` 是 7；租金每小時 $9,000、$15,000）。`islandAct` 每次照 `mansionAllowed()`（開關打開或在 `VISIT_TESTERS` 名單）設 `XiaodaoRules.FAC.house.closedFrom`（不行就是 6：規則把伍當最高，`facInfo` 回「已經是最高級了」；已經蓋到陸的照常升柒），送 `{ t: 'build', k: 'house' }` 時家是伍又不行就停下來回「家的下一階還沒開放」。陸以上屋裡的樓梯換成電梯：新動作 `{ t: 'lift', i }`（電梯外觀 0 不鏽鋼免費、1 木紋 $18,000、2 金色 $48,000；買過樓梯樣式的人第一款免費，存在 `deco.liftGift`），陸以上送 `stair` 會被擋。 **2026-12-08f**：電梯外觀變十三款（`LIFTS` 第 3～12 款，每款有一句說明 `d`），後面十款跟陸、柒的開關一起（`islandAct` 照 `mansionAllowed()` 設 `XiaodaoRules.LIFTS.closed`，關著時買第 3 款以後回「這款電梯外觀還沒開放」）；**每一層各自選**：`{ t: 'lift', i, fl }` 帶 `fl`（第幾層）只換那一層、存在 `deco.liftFl`（`{ 層: 款 }`），不帶 `fl` 是每一層都換成這款（`deco.lift` 整棟預設、清掉 `liftFl`）；買過的每一層都能用，換款不花錢；舊存檔只有 `deco.lift` 就是每一層都用那一款。`visitSave` 的 deco 多給 `lift`、`liftFl` 和用著的那幾款 `lifts`（拜訪別人的島每一層顯示對的款）。帳本 `IslandLog` 的類別「樓梯」、品項「換電梯外觀：買「金色」」（只有買新款才記，換款不花錢不記）；蓋房子照舊是「家」→「家 → 三層豪宅（第陸階）」。
  - 股市（`gushi.html`）：**價格不用排程**。每一格（第幾天 × 16 + 幾點−9，`stockSlotAt()`；0:00～9:00 還是昨天 24:00 那格）的漲跌用祕密鑰匙（指令碼屬性 `STOCK_SEED`，沒有會自己產生，**不要外流也不要換**，換了之後的走勢就不一樣了）加「代號｜日期｜幾點」算 HMAC-SHA256（`stockRand()`）換成 0～1：漲跌 ＝ 當天推力／15 ＋ 往起始價拉回（`STOCK_REVERT`）＋ 亂晃 ±1.2%（`STOCK_NOISE`），照台股升降單位四捨五入（`stockTick()`），夾在漲跌停裡（`stockLimits(prev, s)`，照昨收 ±10%，妖股 ±20%）。**妖股**（`STOCKS` 裡 `yao: true`；`STOCK_NORMAL` 是另外七檔，晚報、突發只從七檔挑，所以加了妖股原本七檔的走勢一點都沒變）：漲跌停 `YAO_LIMIT` 20%、亂晃 `YAO_NOISE` ±4%、用 `exp()` 算（漲跌那麼大，用 1+x 會一直往下滑）、往起始價拉回 `YAO_REVERT` 0.002 × ln(起始價／現價)（再大就變成「跌深了買」穩賺）；每天的推力看狀態（`stockYaoState()`：平／炒／殺，平的隔天各 `YAO_START` 8% 開始炒或殺，炒／殺的隔天 `YAO_KEEP` 45% 繼續、`YAO_FLIP` 45% 反過來、10% 回到平；不存狀態，每 `YAO_BLOCK` 32 天從平重新一天一天算），炒／殺那天推 `YAO_SIZE` 18～34%（超過 20% 就鎖漲停／跌停）。**漲停隔天再漲停和直接跌停的機會一樣**，所以追漲停平均不賺不賠還要付手續費。模擬（`/home/claude/tw/yao_sim.js`）：一天漲跌標準差約 15%、漲停天數約 17%、跌停約 12%、連續兩天以上漲停（或跌停）每檔每月約一次、最長 6 天、價格大多在起始價的 0.15～2.6 倍；漲停隔天買、跌停隔天買、跌到六成以下買、漲到 1.6 倍以上買，扣手續費平均都在 −2%～+0.6%。推力（`stockDrifts()`）：上新聞的 ±3～5%（`stockNewsPlans()`：**一天兩則、兩檔不同**（`STOCK_NEWS_COUNT` 2；第一則用原本的鑰匙 `news|日期`，第二則在剩下六檔裡挑、鑰匙加 `2`），每則各自有真正方向、幅度、晚報說真話嗎 `STOCK_TRUTH` 0.73、晚報說的方向 `claim`；**從哪一天開始兩則**記在指令碼屬性 `STOCK_NEWS2_DAY`（新版第一次跑時寫入「還沒出刊的下一份」，之前已經出一則的日子照舊，價格才對得上晚報，`stockNewsCount()`））；沒上新聞的 ±0.6% 以內；每天 10% 機會（`STOCK_SHOCK`）挑一檔沒上新聞的突發 ±9～16%（`stockShock()`，沒有晚報預告，漲跌停大多是它造成的）。算過的格子存在 Sheet `Prices`（A `slot` 第幾格、B `time`、C～L 十檔價格；**新加的股票**（妖股）`stockBackfill()` 在 `stockSync()` 一開始檢查標題，沒有那一欄就從第一列的起始價照規則一格一格補完已經有的幾百列，跟一開始就有十檔算出來的一模一樣，`yao_backfill_test.js` 驗過），下一格接著上一格算（`stockSync()`），所以改參數不會改到過去；第一次開市（或在編輯器執行 `setupStocks()`）會假裝 30 天前上市、補 480 格。晚報：21:00 以後看得到明天的（`stockNewsDay()`），第一次有人看時從 `NewsLines`（使用者自己匯入的句庫，A `code`（`all` 是共用）、B `name`、C `dir`（`up`／`down`／`any`）、D `kind`（`title`／`source`／`reply`／`foot`）、E `text`、F `on`（0 不用）；**句庫不放進公開的 repo**，2026-11-17 給使用者一個 1279 列的 CSV：7 檔 × 漲跌各 80 句標題、消息來源 76、公司回應 71、提醒 12）用鑰匙抽句子，存進 `News`（同一天幾則就幾列；A `day`、B `published`、C `code`、D `claim`、E `real`、F `size`（%）、G `truth`、H～K 句子），之後不再變；`News` 寫著答案，只有部署者看得到，公開的 API 只回 `claim` 和句子。`NewsLines` 空的時候用程式裡的 `STOCK_FALLBACK`。
    - 行情（公開）：`{ type: 'stockQuote' }` → `{ result, now, slot, label, day, open, next（下一次跳價的毫秒）, stocks: [{ code, name, yao, limit, price, prev, up, down, state: 'up'|'down'|'', day: [今天每一格], month: [30 天收盤＋現在] }], news（現在看得到的晚報的第一則，舊頁面用）, newsNow（今天這一天的晚報第一則）, newsList, newsNowList（整份，一則或兩則）, rules: { fee, capOne: null, capAll: null（2026-11-24 起不限額）, limit, newsHour } }`（`news` 是 `{ day, published, code, claim, title, source, reply, foot }`）。CacheService `stockq:v3:<格>:<晚報日>` 3 分鐘。
    - 要帶 `session`（`unauthorized` 就是沒登入），每人每小時最多 300 次：`{ type: 'stockMine' }` → `{ result, quote, mine: { hold: [{ code, n, cost, avg, value, locked, until, queued, sellable }], orders: [{ id, code, side, n, price, at }], pl 已實現損益, fee 付過的手續費, notes: 委託成交／取消的通知（回一次就清掉）, cost 持股成本合計（含掛買單預留） }, wallet }`；`{ type: 'stockTrade', code, side: 'buy'|'sell', n, slot }` → 同上再加 `done: 'filled'|'queued'`、`n`、`price`、`amount`、`fee`、`pl`（賣出）；`slot` 跟現在不一樣回 `{ result: 'moved', quote, mine, wallet }`（價格剛跳）；錯誤：沒有這檔、股數不對、錢包不夠、超過上限、今天買的不能賣、可以賣的不夠。`{ type: 'stockCancel', id }` → 加 `done: 'cancelled'`（買單把預留的錢還回去）。錢直接改 `Players` 的 E 欄（`writeWallet()`），持股存 `Players` 的 L 欄 `stock`（JSON `{ h: { code: { n, cost, lock, until } }, o: [委託], pl, fee, notes }`，`stockLoad()` 會補 L 欄標題）。委託成交（`stockSettleOrders()`）在補新格子時處理：當天那一格價格離開跌停（賣單）／漲停（買單）就用掛的價格成交，過了那一天就取消；所以沒打開頁面也會成交。每一筆成交記在 `Trades`（A `timestamp`、B `line_id`、C `code`、D `side`、E `shares`、F `price`、G `amount`、H `fee`、I `pl`、J `kind`（`market`／`order`）、K `money`）。
  - 國安基金（2026-11-26，股市拉抬，admin 後台「國安」分頁）：存在指令碼屬性 `STOCK_FUNDS`（JSON 陣列，留最近 30 次 `STOCK_FUND_KEEP`）：`{ id（'F'＋毫秒 36 進位）, codes, pct（0.03～0.05）, from, to（第幾格到第幾格有推力，`stockSlotAt()` 的格子編號）, at（按下去的毫秒）, ended（提早退場的毫秒，沒有是 0）, say, ann }`。`stockSync()` 補每一格時，那一格在某一次的 `from`～`to` 裡、而且勾了那檔，漲跌就多加 `pct / 15`（`stockFundPush()`，跟當天推力加在一起再過 `stockStep()`，所以漲跌停照樣夾住）；照格子編號算，所以沒人打開、晚一點一次補很多格也一樣。`from` 是按下去那一格的下一格；`to` 照天數算到那天 24:00 那格（`STOCK_FUND_DAYS` 1 今天收盤／2 明天收盤／3／7）。在場上：沒有 `ended` 而且還沒到 `to` 那格的時間（`stockFundOn()`）。
    - `{ type: 'gaFund', token }` → `{ result, now, slot, stocks: [{ code, name, yao }], active（在場上的那次或 null）, history（最近 10 次，新的在前）, rules: { pct, days, say } }`；每一次是 `{ id, codes, pct, say, at, ended, on, end（退場的毫秒）, from, to（格子的文字「2026-11-26 15:00」）, slots（推幾次跳價，不算 9:00）}`。
    - `{ type: 'gaFundStart', token, codes, pct（3～5，單位 %，取到小數一位）, days, say?, ann? }`（在 `LOCKED_TYPES`）：先 `stockSync(now)` 把已經到的格子照原本算好，再存。錯誤：至少勾一檔、拉抬要 3% 到 5%、期間不對、已經在場上了。`ann: true` 會把會員中心的公告（`ANNOUNCE`）換成「號外：國安基金宣布進場護盤！「官方說法」」，`until` 是退場時間，多一欄 `fund`（這次的 `id`）。`say` 沒寫就從 `STOCK_FUND_SAY` 隨機抽一句。回 `gaFund()`。
    - `{ type: 'gaFundEnd', token }`（在 `LOCKED_TYPES`）：先 `stockSync(now)`，`to` 改成現在這一格、`ended` 記現在；公告還是這次掛的（`ANNOUNCE.fund` 一樣）就撤掉。不在場上回錯誤。
    - 公開的：`stockQuote`（和 `stockMine` 的 `quote`）多一欄 `fund`：在場上 `{ on: true, codes, say, at }`；退場 24 小時內 `{ on: false, codes, say, at, end }`；其他 `null`。**不回 `pct`、`to`**（使用者說不要讓玩家知道護到什麼時候）。行情快取的 key 改成 `stockq:v4:<格>:<晚報日>:<stockFundVer()>`（最後一次的 `id`＋`ended`），進場、退場馬上換。
    - 測試：`apps-script` 外面用模擬的 Apps Script 跑過（同一把鑰匙比有沒有進場：沒勾的七檔三天後價格一模一樣；勾的照比例往上；提早退場、重複進場被擋、拉抬超過 5% 被擋、跑馬燈掛上和撤下）。
  - 紀念幣（`coin.html`，2026-11-26；**2026-11-27 起每分鐘跳一次**：`COIN_META.q1` 1 分、`chunk1` 2880，`COINS` 多 `pre1`／`n1`；格子 `coinSlot()`、根數 `coinIdx()`、`coinBar()` 都改成 1 分鐘的，讀 `m<k>.json`；`coinBar15()` 讀 15 分鐘的檔。爆倉 `coinFirstHit()`：整段 15 分鐘先看 15 分鐘那根，碰到才打開那 15 根找是哪一分鐘，頭尾不滿 15 根的用 1 分鐘，少抓很多檔（跟一根一根找比對過五種情況都一樣）。行情快取 `coinq:v2:<分>`（快取裡的 `now` 不用，回傳前換成現在的時間；`stockQuote` 也一樣，2026-11-27c）。下單的 `slot` 晚 `COIN_SLOT_LATE`（2）格以內照樣用現在的價格成交，晚更多回 `moved`。以前的單 `at`／`chk` 是 15 分鐘的根數，`coinParse()` 讀到沒有 `g: 1` 的會換成 1 分鐘的（那根的最後一分鐘），新單都有 `g: 1`）：價格是 repo 裡 `assets/coin/` 的真實歷史走勢（見 `docs/pages/coin.md`），後端用 `UrlFetchApp` 從 GitHub Pages 抓（`COIN_DATA_URL`），每個檔存 CacheService `coinc:v1:<key>:<k>` 6 小時（一個檔約 27KB），同一次執行記在記憶體。`COIN_META`（`launch` 2026-11-27 00:00 台灣、`q` 15 分、`chunk` 2976）和 `COINS`（`key`、`name`、`tk`、`digits`、`pre`、`n`）要跟 `assets/coin/meta.json` 一樣。格子 `coinSlot(t)` ＝ floor((t − launch) / 15 分)，每種的第幾根 `coinIdx()` ＝ pre ＋ 格子 − 1（-1 是還沒發行，最多到 n − 1）。
    - 行情（公開）：`{ type: 'coinQuote' }` → `{ result, now, slot, next, launch, q, coins: [{ key, name, tk, digits, pre, idx, listed, price, prev（24 小時前）, ended }], rules: { fee, openFee, levs, min, marginMin, posMax } }`。CacheService `coinq:v1:<格子>` 存到下一次跳價。
    - 要帶 `session`，每人每小時最多 300 次（`COIN_OPS_PER_HOUR`）：`{ type: 'coinMine' }` → `{ result, quote, mine: { hold: [{ key, u 顆數, cost, value }], pos: [{ id, key, dir: 'up'|'down', lev, m 押的錢, e 下單價, liq 爆倉價, value 現在值多少, pnl, t, f 手續費 }], pl 已實現損益, fee, notes（爆倉通知，回一次就清掉）, boom 爆過幾次, lost 爆掉多少 }, wallet }`（有單或有通知就排隊檢查爆倉）。`{ type: 'coinTrade', key, side: 'buy', amount（含手續費，最少 $10）, slot }`／`{ side: 'sell', frac（0～1，1 是全部）, slot }` → 同上再加 `done`、`u`、`price`、`amount`、`fee`（賣出多 `back`、`pl`）。`{ type: 'coinOpen', key, dir, lev（2／5／10／25／50／100）, margin（最少 $100）, slot }` → 加 `done: 'open'`、`id`、`price`、`liq`、`fee`（錢包扣押的錢＋倉位 0.1%）。`{ type: 'coinClose', id }` → 加 `back`、`pl`。`{ type: 'coinSetTp', id（放大倍數的單）或 key（直接買的那一種）, tp（價格，0 是取消）}`（2026-11-27，目標價／止盈，在 `LOCKED_TYPES`）→ 加 `done: 'tp'`、`tp`；看漲、直接買要比現價高，看跌要比現價低；直接買的從現在這一分鐘開始看（持有多一欄 `chk`）。`coinSettle(p, …)`（改成傳整個玩家，因為目標價成交要加錢包）：放大倍數的單先找爆倉那一分鐘 iL，再找 iL 之前第一次碰到目標價的分鐘（看漲最高 ≥ 目標、看跌最低 ≤ 目標，用 `coinFirstHit()` 反方向），有就用目標價收回（`coinPosValue(pos, tp)`，不收錢，`notes` 記 `{ kind: 'tp', id, key, dir, lev, m, e, tp, back, pl, at }`，`CoinTrades` 記 `tp`），沒有才看爆倉；直接買的最高 ≥ 目標就全部用目標價賣掉、扣 0.5%（`notes` 記 `{ kind: 'tps', key, u, tp, back, fee, pl, at }`，`CoinTrades` 記 `tpsell`）。`coinMine` 有單、有通知或有設目標價的直接買時才排隊檢查（`coinNeedsSettle()`）。`mine.hold`、`mine.pos` 多一欄 `tp`（0 是沒設）。用一分鐘一分鐘找對照過：目標價收回、先爆、直接買賣掉的時間都一樣。`{ type: 'coinAdd', id, amount }`（2026-11-27，補錢救單）→ 加 `done: 'add'`、`amount`（實際補的，最多補到 `m = n`）、`before`、`liq`（新的爆倉價）、`lev`（現在的實際倍數）；錯誤：找不到這張單、已經補到頂、最少 $10、錢包不夠。倉位多兩欄：`n` 倉位大小（下單時 `m × lev`，補錢不變；舊的單沒有就用 `m × lev`）、`ad` 補過多少；價值 ＝ `max(0, m ＋ n × 漲跌幅)`，爆倉價 ＝ `e ×（1 ∓ m/n）`（`coinLiqOf()`），`CoinTrades` 記 `add`。`slot` 跟後端不一樣回 `{ result: 'moved', quote, mine, wallet }`。四個會改錢的（含 `coinAdd`）在 `LOCKED_TYPES`。錯誤：沒有這種紀念幣、還沒發行、錢包不夠、最少多少、同時最多 20 張、找不到這張單（可能已經爆倉了）。
    - **爆倉**（`coinSettle()`）：每張單記 `chk`（檢查到第幾根），每次讀帳、下單時從 `chk + 1` 看到現在，看漲的那根最低 ≤ 爆倉價、看跌的最高 ≥ 爆倉價就爆（押的錢歸零、記 `notes`、`CoinTrades` 記一筆 `boom`）；所以沒打開頁面也會照真的時間點爆。爆倉價：看漲 下單價 ×（1 − 1/倍數），看跌 ×（1 ＋ 1/倍數）。收回拿 `max(0, 押的 ＋ 押的 × 倍數 × 漲跌幅)`，沒有手續費。
    - 帳存在 `Players` 的 **O 欄 `coin`**（JSON `{ h: { key: { u, cost } }, p: [{ id, key, dir, lev, m, e（整數價）, liq, at, chk, t, f }], pl, fee, notes, boom, lost }`，`coinLoad()` 會補 O 欄標題）。錢直接改 E 欄（`writeWallet()`），不算 `spent`、`earned`。每一筆記在 `CoinTrades`（自動建）：A `timestamp`、B `line_id`、C `coin`、D `kind`（`buy`／`sell`／`open`／`close`／`boom`）、E `dir`、F `lev`、G `units`、H `price`、I `amount`、J `fee`、K `pl`、L `money`。
    - 測試：模擬的 Apps Script 跑過（買、賣一半、全部賣、價格剛跳、100 倍 6 小時內爆倉、5 倍看跌一天後收回、開市前雞塊幣還沒發行）。
  - 運彩（`yuncai.html`）：**賽程存在 Sheet，不用一直爬**（使用者提的：比賽都在週末、只要比分）。`SportMatches`（A `id`（官網的 `league_match_id`，沒有就 `match_no-日期`）、B `no`、C `date`、D `time`（都存文字）、E `start`（毫秒）、F `venue`、G `home`、H `away`、I `status`（`SCHEDULED`／`LIVE`／`COMPLETED`／`POSTPONED`／`CANCELLED`／手動的 `VOID`）、J `home_sets`、K `away_sets`、L `updated`、M `manual`（手動開獎過的，之後爬到也不蓋））。什麼時候去爬 `https://tpvl.tw/matches`（`sportNeedFetch()`）：**一天一次**更新賽程（`SPORT_FULL_MS`，指令碼屬性 `sportFullAt`），加上有比賽**開打兩小時後還沒結果**（`sportWaiting()`）才每 15 分鐘看一次比分（`sportTriedAt`）；平常週間幾乎不爬。解析跟 LINE bot 的排球同一套（`sportFetchTpvl()`：RSC flight payload、`"$L"` 展開、`tp-mrow` 切段、`data-field`），只是後端另外一份（兩個 Apps Script 專案不共用程式碼）。爬不到記在 `sportError`，照樣用 Sheet 裡的。`Bets`（A `timestamp`、B `id`（`B`＋7 碼）、C `line_id`、D `match`、E `kind`、F `pick`（文字，`3:1` 不然會變時間）、G `amount`、H `status`（`open`／`won`／`lost`／`refund`）、I `payout`、J `settled`、K `result`）。**派彩**（`sportSettle()`，每次 `sportQuote`／`sportMine`／`sportBet` 都會看一下，有比完的才排隊）：押中拿 `floor(押的 × 整個彩池含保底 ÷ 押中那格含保底)`，錢直接加 `Players` 的 E 欄；延賽、取消、開賽三天還沒結果（`SPORT_VOID_MS`）全部退錢。官網爬不到時在編輯器執行 `sportSetResult('17013', 3, 1)`（主隊 3、客隊 1）手動開獎、`sportVoid('17013')` 退錢；`setupSport()` 建分頁、爬第一次；`sportClearBets()` 清掉測試的注（還沒開獎的退錢，再把 `Bets` 除了標題全部刪掉，已經派過的錢不收回；正式開放後不要跑）。**快取**（2026-11-17）：`sportReadMatches()`／`sportReadBets()` 先看 CacheService（`sportCached()`，key 是 `sportm:`／`sportb:` 加版本號 `sportver`，6 小時，超過 95KB 就不放），寫進 SportMatches 或 Bets 的地方（`sportUpsert`、`sportBet`、派彩、`sportSetResult`、`sportVoid`、`sportClearBets`）都叫 `sportBump()` 換版本號；要照 `row` 寫回分頁的地方一律 `fresh` 讀分頁。看盤不碰分頁，從每次 3 秒多變約 1 秒。`sportMine` 不排隊了（只是讀；要爬、要派彩時 `sportSync()` 自己排隊）。`{ type: 'sportQuote' }`（公開）→ `{ result, now, matches: [{ id, no, date, time, start, venue, home, away, status, homeSets, awaySets, open, result（'3:1'／'void'／null）, win: { total, opts: { home: { pool, odds }, away } }, score: { total, opts: { '3:0': …} } }], fetchedAt, error, rules: { seed, min, max, matchMax, picks } }`（前七天到後三週）。要帶 `session`（`sportBet` 在 `LOCKED_TYPES`，`sportMine` 不在；每人每小時 300 次）：`{ type: 'sportMine' }` → `{ result, quote, wallet, mine: { bets: [{ id, match, kind, pick, amount, status, payout, at, settled, result }]（最近 60 注）, staked, paid } }`；`{ type: 'sportBet', match, kind, pick, amount }` → 同上再加 `done`（注的 id）；錯誤：找不到比賽、已經開打、沒有這個選項、金額不對、一場超過上限（`SPORT_MAX`／`SPORT_MATCH_MAX` 都是 $1,000 萬，2026-11-23；保底 `SPORT_SEED` $100 萬）、錢包不夠。押的錢從 `Players` 的 E 欄扣，不算 `spent`。
  - 發紅包（要帶 `token`）：`{ type: 'bonusCreate', amount, max, note, token }`（`amount` 每人 1～2000 萬、`max` 1～100 份、`note` 最多 30 字）→ `{ result: 'success', code, bonuses }`；`{ type: 'bonusList', token }` → `{ result: 'success', bonuses: [{ code, amount, note, max, claimed, status, timestamp }] }`（新的在前面）；`{ type: 'bonusClose', code, token }` → 收回（`status` 變 `closed`，已經領走的不扣回），回新的 `bonuses`。**admin 後台也能發**（2026-11-21c）：`gaBonusList`／`gaBonusCreate`／`gaBonusClose`，參數、回傳跟上面一樣，只是帶 admin 後台的通行證（`gameAdminLogin` 拿的），兩組通行證互不通用；讀寫同一份 `Bonuses`。Sheet `Bonuses`：A `timestamp`、B `code`、C `amount`、D `note`、E `max`、F `status`；`BonusClaims`：A `timestamp`、B `code`、C `device`（沒有分頁會自動建）。
- **排隊（`LockService` 的 script lock）只給需要的動作**：`LOCKED_TYPES`（訂房、取消、領票、退票、領紅包、改狀態、發紅包、收紅包（兩個後台都是：`bonusCreate`／`bonusClose`、`gaBonusCreate`／`gaBonusClose`）、投保、領滿期金、解約）整個請求排隊（`withLock()`，等 15 秒排不到回「後端在忙」）；`lineLogin` 問 LINE 不排隊，只有查／開帳號那一下排隊；`walletSync` 有加減錢才排隊（讀、加、寫要一口氣），單純讀不排；`washLog`、`cleanLog`、`farmLog`、`wifiLog`、`zaocanLog`、`shipLog`、`dessertLog`、`stackLog`、`gongdeLog`、留言用 `appendRow`，讀資料的（`adminList`、`lookup`、`bonusList`、`adminLogin`）都不排隊。股市：`stockMine`、`stockTrade`、`stockCancel` 整個排隊（在 `LOCKED_TYPES`）；運彩：`sportBet` 整個排隊，`sportMine`、`sportQuote` 只有要爬或要派彩時才排隊；`stockQuote` 只有要補新的格子或晚報時才排隊（`stockEnsure()`）。以前每個 POST 都排同一個隊，洗頭、刮刮樂的人一多後台就擠不進來。新增會「先讀再決定寫什麼」的動作，記得加進 `LOCKED_TYPES` 或包 `withLock()`。額度（免費帳號、整個 Google 帳號共用，含 LINE bot）：同時執行 30 個、指令碼屬性讀寫每天 5 萬次、外部網址每天 2 萬次、寄信每天 100 人。
- 所有頁面的 POST **都不用 `no-cors`**，直接 `fetch(API_URL, { method: 'POST', body: JSON.stringify(...) })`：字串 body 是 `text/plain`，不會觸發 CORS 預檢，GAS 轉址後的回應讀得到。不要加 `Content-Type: application/json`（會觸發預檢而失敗）。
- 寄信上限（每天，存在指令碼屬性 `mailCount-*`）：寄給部署者 50 封、寄給旅人 40 封（Gmail 個人帳號一天只能寄給 100 人）。超過就不寄、不影響訂房或改狀態。
- 若要改 API 欄位，記得 `apps-script/Code.gs` 也要同步修改並請使用者重新部署，且十五個頁面（`index`、`reviews`、`ticket`、`scratch`、`xitou`、`fangwu`、`caiyuan`、`cengwang`、`zaocan`、`huoyun`、`tiandian`、`gushi`、`yuncai`、`admin_login`、`admin_dashboard`）的 `API_URL` 要一起更新（`assets/line.js`、`assets/gongde.js` 裡也各有一份）。

## 排程（2026-11-18）

使用者定的時間（台灣時間）。在 Apps Script 編輯器執行一次 `setupTriggers()` 就設好（第一次要授權「管理觸發器」「存檔到雲端硬碟」）；`cronStatus()` 在執行紀錄印出每個排程下次、上次（上次的結果記在指令碼屬性 `cronLast:函式名`）。**觸發器跑的是存檔的程式，不是部署的版本**，所以只改排程的程式不用發新版本。

| 函式 | 什麼時候 | 做什麼 |
| --- | --- | --- |
| `cronBoard` | 每 5 分鐘（`everyMinutes(5)`） | 先算好排行榜存快取；順便當看門狗：每日排程超過該跑的時間 15 分鐘還沒跑（觸發器不見了）就補排 |
| `cronNews` | 每天 20:58 | 補價格、寫好 21:00 要出的晚報（`stockNewsDay(現在＋30 分)`）。21:00 以前 `stockQuote` 只給今天的，不會提早曝光；21:00 第一個看的人不用再等寫晚報 |
| `cronSport` | 每天 00:00 | `sportSync(現在, force)`：去 TPVL 官網抓比分、比完的派彩。有人打開運動頁時照樣會抓（最多 15 分鐘一次）、會派 |
| `cronBackup` | 每天 03:00 | `backupSheet()`：整份試算表用 `export?format=xlsx`（帶 `ScriptApp.getOAuthToken()`）匯出成 `.xlsx`，存進雲端硬碟資料夾「丼步喱備份」（id 記在指令碼屬性 `BACKUP_FOLDER_ID`，被刪了會重建），檔名 `丼步喱備份-yyyy-MM-dd-HHmm.xlsx`，只留最新 `BACKUP_KEEP` 90 份，舊的丟垃圾桶（30 天內救得回來）。匯出只有資料，不會連程式、指令碼屬性一起複製。**備份有電話、Email、大家的錢，資料夾不要分享** |

每日的三個用「指定時間跑一次」的觸發器（`at()`）：跑的時候 `cronRun()` 先 `cronSchedule()` 排好明天的（記在指令碼屬性 `cron:函式名`），再做事，出錯也不會斷。不用 `atHour().nearMinute()` 是因為 Google 的每日觸發器只準到前後 15 分鐘。`at()` 也不保證準到秒，通常晚幾十秒到幾分鐘。觸發器每天總執行時間上限 90 分鐘（免費帳號），`cronBoard` 一天 288 次、每次幾秒，大約 10～20 分鐘。測試：`/home/claude/tw/cron_test.js`。

**新後端的寄信和備份（2026-12-14，`2026-12-14a`）**：都要帶密鑰（指令碼屬性 `WORKER_KEY`，至少 32 個字，跟 Worker 的 secret 一樣；沒設定就一律回 `unauthorized`）。

- `{ type: 'workerMail', key, mails }` → `{ result, done: [寄好的 id], bad: [資料不對、再送也沒用的 id], error }`：Worker 請這邊用 Gmail 寄，一次最多 10 封，寄過的 id 記 6 小時，重送不會寄兩封。每一封是兩種之一：
  - `{ id, subject, body }`：**只寄給 `OWNER_EMAIL`**，走 `sendMail('owner')`（每天 50 封跟網站自己的合起來算）。
  - `{ id, guest: 'confirmed'｜'cancelled', to, name, b: { id, check_in, check_out, guests } }`（`2026-12-14b`）：給旅人的確認信、取消信，走 `sendMail('guest')`（每天 40 封）。**內容只能是 `guestMailText()` 的兩種模板**，名字過 `mailName()`，日期、訂房編號格式不對就不寄。沒有 `to`（切換以前的 Worker 都不給）就改寄給主人、標題加「（測試）」。
- `backupD1()`：跟 Worker 的 `{ type: 'workerExport', key, table?, after?, full? }`（`full` 只有退回用：新後端暫停中才會連通行證、錢包編號一起給） 一頁一頁拿，存成 `丼步喱新後端備份-日期.zip`（留 90 份）和試算表「丼步喱資料（每天更新，只能看）」，都在「丼步喱備份」資料夾。指令碼屬性 `D1_LIVE` = `1` 時 `cronBackup` 改跑它；也可以在編輯器手動跑。

## 2026-11-18 第二批（版本 `2026-11-18a`）

- **後端版本**：`BACKEND_VERSION`（Code.gs 最上面）；公開 `{ type: 'ping' }` → `{ result, version }`（只回版本）。admin 後台 `{ type: 'gaHealth', token }`（2026-12-01 以前是預約後台的 `adminHealth`，搬到 admin 後台後拿掉了；要 admin 後台的通行證） → `{ version, crons: [{ fn, next, last }], triggers: [函式名], sheets: [{ name, rows }], cells, cellLimit, traffic, cost, mails: { owner, guest, ownerMax, guestMax } }`，`admin.html` 最下面「後端・況」顯示，跟頁內 `BACKEND_EXPECT` 比對。
- **流量統計**（2026-12-01）：`doPost`、`doGet` 一進來就 `countHit(種類)`（`doGet` 記成 `GET:動作`），在 CacheService 每小時、每種一個計數（`hit:yyyyMMddHH:種類`，種類清單 `hitT:yyyyMMddHH`，一小時最多 120 種，多的算 `other`，6 小時後消失）。`cronBoard` 每 5 分鐘（和打開「後端・況」時）`flushTraffic()`：上一小時和這一小時「比上次多出來的」加進 PropertiesService 的 `TR:yyyyMMdd` = `{ t: { 種類: 次數 }, h: [24 小時總數] }`（已加過的記在 `hitF:`），留 8 天。`gaHealth` 多回 `traffic: { days: [{ day, total, types, hours }]×7, at }`。計數不是原子操作，同一瞬間很多人叫會少算幾次，是大概的數字。
- **讀取量**（2026-12-08，使用者要先埋點，評估要不要搬到有關聯式資料庫的後端，例如 Cloudflare Workers＋D1）：每個讀表的地方寫成 `xxx.getValues()._rc('函式名')`（`Array.prototype._rc`，不可列舉），**新寫的讀表也要接 `._rc('函式名')`**，不然不會算；`getValue()` 讀單格的不算。`doPost`、`doGet`、`cronBoard`、`cronRun` 進來 `costStart()`、出去 `costEnd(種類)`（排程記成 `cron:函式`），在 CacheService 每小時、每種一筆 `cost:yyyyMMddHH:種類` = `{ n 次數, r 列數, c 讀表次數, ms 總毫秒, mx 最慢, L: { 函式: 列數 } }`，種類清單 `costT:yyyyMMddHH`（最多 120 種），2 小時後消失。`cronBoard` 每 5 分鐘 `flushCost()`：過完的小時整個加進 PropertiesService 的 `RC:yyyyMMdd` = `{ t: { 種類: [次數, 列數, 讀表次數, 總毫秒, 最慢] }, h: [24 小時列數], L: { 函式: 列數 }（只留前 80 個）, f: [已加過的小時] }`，留 8 天；這個小時在 `costSummary()` 從快取現算。`gaHealth` 多回 `cost: { days: [{ day, rows, types, hours, labels }]×7, at }`。毫秒只算後端程式本身，不含 Google 開機和轉址。一樣是大概的數字。
- **寫入量**（2026-12-11，搬家計劃第 0 階段）：每個寫表的地方包一層：`.setValues(_wv(陣列, '函式名'))` 算陣列那麼多列，`.setValue(_w1(值, …))`、`.appendRow(_w1(列, …))`、`.deleteRow(_w1(第幾列, …))` 算一列，`.deleteRows(起點, _wn(幾列, …))` 算那麼多列。**新寫的寫表也要包**，不然不會算。記在同一個 `COST`（`w` 列數、`wc` 寫幾次、`W: { 函式: 列數 }`），快取 `cost:yyyyMMddHH:種類` 多這三個欄位；`flushCost()` 另存 PropertiesService 的 `WC:yyyyMMdd` = `{ t: { 種類: [列數, 寫幾次] }, h: [24 小時列數], L: { 函式: 列數 }（前 50 個） }`，哪些小時加過看 `RC` 的 `f`，留 8 天。`gaHealth` 的 `cost.days[]` 多 `wrows`（那天還沒開始記是 `null`）、`wtypes`、`whours`、`wlabels`。同一列分好幾次 `setValue` 會算好幾列，所以偏多。`doPost` 出錯（丟例外）時也會 `costEnd('種類:err')`，出錯前寫的列照算。
- **搬家・暫停 `gaMove`**（2026-12-14，`2026-12-14c`）：admin 通行證才叫得到。`{ on: true／false }` 改開關，不帶 `on` 只看現在。回 `{ moved（什麼時候暫停的，沒有是 0）, now, wait }`。時間記在指令碼屬性 `D1_LIVE`，`movedAt()` 讀（快取 300 秒）。
  - 暫停中 `doPost` 在排隊、檢查通行證**以前**就擋：只收 `MOVED_OK` 那幾種（讀公告、許願牆、排行榜、`workerMail`、admin 登入、後端・況、匯出），其他一律回 `{ result: 'error', moving: true, error }`，不會回 `unauthorized` 把人登出。GET 照常。
  - 定時的晚報、派彩、每月清理、排行榜都不跑；每天備份改備份新後端。
  - 剛暫停的 60 秒內 `gaExport` 不給（等還在跑的請求跑完）。
  - **搬走以後一直開著**，還開著舊網頁的人才不會寫到這邊。
  - 網頁那邊：`line.js` 的 `post()` 看到 `moving` 就當沒連上（丟例外），錢包、打工紀錄、公司存檔、小島的動作都會留著再送。
- **整份匯出 `gaExport`**（2026-12-11，`2026-12-11b`，搬家第 2 階段）：admin 通行證才叫得到。回 `{ sheets: { 分頁名: 二維陣列（含標題列）}, archives: [{ file, sheet, rows }], at, version }`，日期格子換成 `{ $t: UTC 毫秒 }`。不匯 `Board`、`對帳`（`EXPORT_SKIP`）。封存：用名字找雲端硬碟裡的「丼步喱紀錄封存」（`archiveLogs` 沒記 id），加上 `BETS_ARCHIVE_ID` 的注單封存。含電話、Email。轉成 SQL 用 `worker/tools/sheets2sql.mjs`。 2026-12-13（`2026-12-13a`）多回 `props`：指令碼屬性裡的設定（`EXPORT_PROPS`：公告、國安基金、股市種子、創始執行長……），不含密碼和信箱；`STOCK_SEED` 看得出之後的股價，檔案不要給別人。
- **新後端（搬家中，2026-12-13）**：Worker 網址是 `…/d1` 或帶 `?backend=d1` 時改用 D1：只讀的 12 種，加上 `lineLogin`、`lineLogout`、`profile`、`walletSync`、十種打工和魚缸紀錄（`washLog`～`fishLog`）、`gongdeLog`、`bonusClaim`、`jubaoDraw`、`policyBuy`／`policyClaim`／`policyCancel`，2026-12-14 再加上股市（`stockMine`／`stockTrade`／`stockCancel`）、紀念幣（`coinMine`／`coinTrade`／`coinOpen`／`coinClose`／`coinAdd`／`coinSetTp`）、運動（`sportMine`／`sportBet`）、訂房（`booking`／`lookup`／`cancel`／`claim`／`unclaim`）、留言（`review`）、許願（`wishAdd`／`wishVote`）、公司・開（`company*` 六個）、功德・山（`isle*` 三個）、我的小島（`island*`、`visit*`、`card*`）；還沒搬的回錯誤，不轉給 Apps Script。清單、網頁的測試模式、改 `Code.gs` 之後要跑的指令在 `worker/README.md`。玩家平常還是走 Apps Script。
- **紀錄的限流和擋重送**（`logGate(kind, device, hour)`）：七個打工和功德紀錄，每支手機每種紀錄只佔一筆快取 `gate:<種類>:<裝置>`（`{ h: 這小時, n: 送了幾次, t: 最近 80 輪的時間 }`，6 小時）。以前一輪一筆 `wash:<裝置>:<時間>`、一小時一筆 `washLog:<裝置>:<小時>`，人多會把 CacheService（總共最多 1,000 筆）塞滿、把通行證和排行榜的快取擠掉。全站每小時的計數（`washRows:<小時>` 等）照舊。
- **紅包只排一次隊**：`bonusClaim` 帶 `session`（登入了）就在同一次排隊直接把錢加進 `Players`（`earned.bonus`），回傳多 `credited: true`、`wallet`；網頁 `Wallet.adopt(wallet)`、不再 `Wallet.earn`，所以不用再送一次錢包同步。沒登入、通行證不對的照舊（手機自己加）。
- **看持股不排隊**：`stockMine` 拿出 `LOCKED_TYPES`。`stockEnsure(now, false)`（要補價格、寫晚報才自己排隊）；有通知要清才排隊，排進去重讀一次、只清掉看過的那幾則（`slice(seen)`）。
- **真人工資對帳表**：編輯器執行 `econReport()`（或 `econReport(30)` 只算最近 30 天），讀 Washes／Cleans／Farms／Wifis／Zaocans／Ships／Desserts，照「打工 × 模式（蹭網、貨運分一般／無盡）× 升級程度（shop 等級加總：沒升級、1～3、4～7、8 以上；坐洗、房務沒記）」分組，算輪數、幾個人、每分鐘（中位數）、每輪（中位數、前 10% 門檻）、一輪幾秒，整頁重寫「對帳」分頁。一輪幾秒：有 `len` 用 `len`，沒有用 `ms`，都沒有用預設（菜園 60、早餐甜點 75、貨運 60）；不到 10 秒的不算。只讀不改，不用部署。**坐洗、房務的 `total` 是爽度／乾淨度（0～100）不是錢**：`ECON_SOURCES` 的 `money` 寫要加哪幾欄（Washes `wage`＋`tip`＋`order_tip`、Cleans `fee`＋`lost_bonus`＋`star`），2026-11-21e 以前沒這樣算，兩個遊戲在表上只有每分鐘一百多（測試 `econ_wash_test.js`）。
- **每月 1 號 04:00 `cronMonthly`**（`CRON_DAILY` 第三個數字是每月幾號，`cronNextAt(h, m, now, dom)`）：`archiveBets()` 把開獎或退錢超過 `BETS_KEEP_DAYS` 60 天的注單搬到「丼步喱注單封存」（只有一份，id 在指令碼屬性 `BETS_ARCHIVE_ID`，被刪會重建；搬過去的格子設成文字，「3:1」不會變時間），還沒開獎的不動，排隊做、做完 `sportBump()`；`pruneSessions()` 把 `last_used`（沒有就 `created`）超過 `SESSIONS_KEEP_DAYS` 90 天的通行證刪掉（那支手機要重新登入）。刪列用 `deleteRowList()` 一段一段從下往上刪，剛好新加在最下面的列不會被刪到。**打工紀錄不自動封存**（使用者 2026-11-18：資料量還不大），要的話手動 `archiveLogs()`。
- **查預約、取消的次數上限**（`overHourLimit(key, max)`，快取 `lim:<key>:<小時>`）：同一支電話每小時查 `LOOKUP_PER_PHONE` 10 次、全站 `LOOKUP_ALL` 300 次；同一支電話每小時取消 `CANCEL_PER_PHONE` 5 次；同一筆預約電話打錯每小時 `CANCEL_FAILS_PER_BOOKING` 5 次（超過連對的也先擋）。
- **領票不覆蓋 Email**：`claim` 同一個名字再領，之前沒留 Email 才補上；已經有的不換，回傳多 `emailKept: true`（票夾跳紙條「這張票之前已經留過 Email，沒有換掉」）。
- 測試：`/home/claude/tw/econ_test.js`、`bonus_credit_test.js`、`hb_login_e2e.js`、`monthly_test.js`、`health_test.js`、`guard_test.js`、`cron_test.js`。


## 2026-11-18 第三批（版本 `2026-11-18b`）

- **疊・巢**：新的 `stackLog` 和 `Stacks` 分頁（欄位見上面）。排行榜每個人多 `stack`：`n`、`money`、`best` 讀 `earned.stack`（`best` 是一場賺最多），`layers` 是 `Stacks` 裡疊最高的一場（`BOARD_SOURCES.Stacks`：比 F `layers`，一樣高比 G `perfect` 多、再比 E `total`）。`Board` 分頁多一欄 `Stacks`（照標題找欄，其他表接著讀）。快取鍵換成 `board:v14`。`econReport()` 多「疊・巢」（`len` 60）。`archiveLogs()` 也搬 `Stacks`。
- **小吳鴨頭像**：`AVATAR_KEYS` 加 `xiaowu`（網頁 `Avatar.LIST` 一起加）。
- 錢包的 `earned` 多一個來源 `stack`（`cleanEarned()` 最多收 20 個來源，目前還夠）。

## 2026-11-18 第四批（版本 `2026-11-18c`）

- **疊・巢無盡模式**：`Stacks` 多 S 欄 `mode`。`BOARD_SOURCES.Stacks` 改成一般、無盡分開記：`{ normal: { n, perfect, total }, best: 一般模式一場最多, far: 無盡模式疊最高 { n, perfect, total, ms }, money: 無盡模式一場最多 { total, n, ms } }`；`2026-11-18b` 存在 Board 的舊格式 `{ n, perfect, total }` 讀到就當一般模式（不用加 `BOARD_STATE_VERSION`）。排行榜 `stack.best` 改成只算一般模式（以前讀 `earned.stack.best`，會混到無盡模式），`stack.layers` 一般模式疊最高，`stack.endless` 給無盡・榜。

## 2026-11-19 許願池（版本 `2026-11-19a`）

- **`Wishes`**：A `timestamp`、B `id`（`w`＋10 碼）、C `line_id`、D `kind`（`game`／`idea`／`bug`／`other`）、E `text`（過 `asText()`）、F `status`（`new`／`seen`／`doing`／`done`／`no`）、G `reply`、H `voters`（JSON，按「我也想要」的 line_id）、I `hidden`、J `replied_at`。不備份、不封存（量很小）。
- `wishList`（公開，帶 `session` 會多 `me` 和每個願望的 `mine`／`voted`）：最近 80 個沒藏的，新的在前；`{ wishes: [{ id, at, kind, text, status, reply, repliedAt, votes, name, picture, avatar, mine, voted }], total, done, me: { today, left, rewarded, reward, perDay } | null, rules }`。名字、頭像跟排行榜一樣暱稱、指定頭像優先，**不回 line_id**。
- `wishAdd`（要登入、排隊）：`{ kind, text }`，4～200 字、一天 3 個、同樣的字不能兩次、全站每小時 60 個；當天第一個 `reward` 隨機 $3,000～6,666（2026-11-19c 起；a 版 $1,000、b 版 $3,000），`wishList` 和 `me` 不回金額加進帳號 `earned.wish`，回 `{ id, reward, wallet, me }`。
- `wishVote`（要登入、排隊）：`{ id }` 切換「我也想要」，自己的、藏起來的不能按，一人每小時 60 次；回 `{ votes, voted }`。
- 後台（帶 `token`）：`adminWishes`（全部含藏起來的，多 `hidden`）、`adminWishSet`（`{ id, status?, reply?, hidden? }`，有帶才改，回覆存了記 `replied_at`；回傳整份 `adminWishes`）。
- **2026-11-21a 搬家**：上面兩個改名 `gaWishes`、`gaWishSet`，要 admin 後台（`gameAdminLogin`、`GAME_ADMIN_PASSWORD`）的通行證；預約後台的 `adminWishes`／`adminWishSet` 拿掉了（回「不認得的請求」）。
- 都不寄信。

## 2026-11-20 admin 後台（版本 `2026-11-20a`）

- **另一組密碼**：`{ type: 'gameAdminLogin', password }`，對指令碼屬性 `GAME_ADMIN_PASSWORD`（沒設定回「還沒設定」），錯十次鎖十分鐘（`gaLoginFails`）→ `{ token }`（cache `gadmin:`，6 小時）。`ga` 開頭的請求都要帶這張 `token`（`isGameAdmin()`），預約後台的 `adminToken` 不能用，反過來也一樣。
- `gaPlayers` → `{ players: [{ key, name, lineName, nick, picture, avatar, money, spent, earned（各來源加總）, sources: { 來源: { total, times, best } }, shopLv, shopItems, shopSpent, donated, lit, created, updated, perks: [還有效的道具名] }], perks: [{ id, key, who, perk, perkName, live, note, at, expires, revokedAt, active }]（新的在前）, perkTypes }`。**不回 line_id**；`key` = line_id 的 HMAC-SHA256（金鑰 `dongbuli-player-key`）前 12 碼（`playerKey()`）。
- `gaPerkGrant`（排隊）：`{ key, perk, days（0＝永久，最多 3650）, note? }`，同一人同一種還有效的不能重發 → 跟 `gaPlayers` 一樣再加 `granted`。`gaPerkRevoke`（排隊）：`{ id }` 記 `revoked_at`。**`Perks`** 分頁：A `timestamp`、B `id`、C `line_id`（之後做效果要用）、D `perk`、E `note`、F `expires`（空白＝永久）、G `revoked_at`、H `key`。`PERK_TYPES` 現在只有 `shop60`（全店六折；`live: false` 的種類＝效果還沒做，不會送到前端）。
- `gaEcon`：只讀 `Players`，回玩家數、上線數、錢的總量和中位數、第一名對中位數倍數、賺／花、店面升級、功德、各來源（`ECON_NAMES`）、前五名、要看一下的帳號（`flags`）。
- `gaWage`：`{ days? }` → `{ head, rows }`，`econReport()` 拆成 `econCompute()`（算）＋寫「對帳」分頁；`gaWage` 只用前面那段，不寫分頁。

## 2026-11-20 專屬道具生效（版本 `2026-11-20b`）

- `walletView()`（`lineLogin` 的 `player`、`walletSync` 的 `wallet`）多一個 `perks: [{ perk, expires（0＝永久） }]`：**只有本人的**、只有 `PERK_TYPES` 裡 `live: true` 而且還沒過期、沒收回的（`perksFor(line_id)`）。整張 `Perks` 讀一次做成 `{ line_id: [...] }` 放 cache `perks:v1` 10 分鐘，`gaPerkGrant`／`gaPerkRevoke` 寫完就清掉，所以發了下一次同步就有；快取裡的也會再看一次到期。沒有 `Perks` 分頁就是空的。
- 後端不管價錢（店面升級的錢本來就是前端扣、`walletSync` 送差額），六折只在前端算。

## 2026-11-20 道具庫（版本 `2026-11-20c`）

- **`PerkLib`** 分頁：A `created`、B `id`（`p` + 9 碼；預設的那個叫 `shop60`）、C `name`（12 字，`asText`）、D `effect`（`PERK_TYPES` 的 key）、E `line`（30 字）、F `retired_at`（停用）、G `updated`。第一次用（`libSheet()`）自動開，把 `PERK_TYPES` 每一種放一個進去。`Perks` 的 D 欄 `perk` 現在寫道具庫的 id；舊資料寫效果 key 的也認（`perkInfo()`：道具庫有就用道具庫的，沒有就看是不是效果 key）。
- `gaPlayers` 多回 `lib: [{ id, name, effect, effectName, effectDesc, live, line, retired, created, active, total }]`（還在用的在前）、`effects`（＝`PERK_TYPES`；`perkTypes` 留著給舊版頁面）；`perks` 每筆多 `effect`、`effectName`，`perkName` 是道具庫的名字；玩家卡上的道具也是道具庫的名字。
- `gaLibSave`（排隊）：`{ id?, name, effect（新增才看）, line? }`，沒 `id` 是新增（最多 100 個），有 `id` 是改名字和那句話（效果不能改）。名字不能跟還在用的撞。→ 跟 `gaPlayers` 一樣再加 `saved`。改名會清 `perks:v1`。
- `gaLibRetire`（排隊）：`{ id, retired }` 停用／恢復；恢復時撞名就擋。
- `gaPerkGrant` 的 `perk` 改成道具庫的 id，停用的不能發；同一人同一個道具還有效不能重發（不同名字、同效果可以）。
- 錢包的 `perks` 每筆多 `name`、`line`（`perk` 還是效果 key，前端照效果判斷）。玩家同步時不會開 `PerkLib` 分頁（`readLib(false)`，沒有就用預設）。

## 2026-11-20 礦坑・挖上線（監修中）（版本 `2026-11-20d`）

- **礦坑・挖**：新的 `mineLog` 和 `Mines` 分頁（欄位見上面）。排行榜每個人多 `mine`：`n`、`money` 讀 `earned.mine`，`deep` 是 `Mines` 裡過到最深的一關（`BOARD_SOURCES.Mines`：只看 G `win` 是 true 的列，比 F `lv`，一樣深比 I `liang`），`best` 就是 `deep.lv`，`clears` 是 T `final` 的列數（破關幾次）。只有 `mine` 有紀錄、別的都沒有的人也會上榜。
- `BOARD_STATE_COLS` 加 `Mines`（Board 分頁多一欄，舊的照樣接著讀，不用從頭讀，`BOARD_STATE_VERSION` 不用加）；`ARCHIVE_SHEETS` 加 `Mines`；`ECON_SOURCES` 加「礦坑・挖」（`len` 算時間，真人工資表、admin 經濟體檢都有）；`ECON_NAMES.mine`。
- `PERK_TYPES.shop60` 的說明改成「八家打工店」。

## 2026-11-21 公告（版本 `2026-11-21b`）

- 公告只顯示在會員中心（`member.html`）的跑馬燈（一開始放首頁，同一天改了）。

- 公開：`{ type: 'announce' }` → `{ result: 'success', text, at }`（沒有公告或過期了 `text` 是空字串）。快取 `announce:v1` 10 分鐘，存公告時清掉；快取裡也會看下架時間。
- admin 後台（`ga` 開頭，要 `GAME_ADMIN_PASSWORD` 的通行證）：`gaAnnounce` → `{ announce: { text, at, until, live } | null, max: 80 }`；`gaAnnounceSet { text, days }`：`text` 把控制字元、換行、連續空白變成一個空格，最多 80 字（超過回錯誤），空的就撤下；`days` 0 是不自動下架，1～30 天。只有一條，新的蓋掉舊的。
- 存在指令碼屬性 `ANNOUNCE`（JSON：`text`、`at`、`until`），不用新分頁。

## 2026-11-21e

- 工資調漲（貨運、甜點、坐洗、房務 ×1.4，菜園 ×2.2，蹭網 ×2.3，早餐 ×3，礦坑 ×4；疊・巢不動）。前端各頁自己算，後端只動兩個地方：
- `mineRow` 的 `total` 上限從 10000 調到 100000（礦坑一關最多約 $14,400，舊上限會把紀錄切掉）。
- `econCompute()`：坐洗、房務照工資欄算錢（見上面「真人工資對帳表」），admin 經濟體檢的真人工資跟著對了。
- 同一天坐洗、房務再改成原本的 5 倍（一場約 $9,000）：Washes、Cleans 的工資欄上限都是 100000，後端不用改。

## 2026-12-01 我的小島接後端、收租（版本 `2026-12-01a`）

- 新增 `islandLoad`、`islandAct`（見上面「我的小島」），`leaderboard` 多 `island`、`spend.island`（快取 `board:v16`）。
- **要多貼一個檔案**：Apps Script 編輯器「檔案」旁邊的「＋」→ 指令碼，取名 `XiaodaoRules`，把 `apps-script/XiaodaoRules.gs` 整份貼進去；`Code.gs` 也換成新的，再部署新版本。


## 2026-12-04 魚缸・養的後端先準備好（版本 `2026-12-04b`）

- 新增 `fishLog` 和 `Fishes` 分頁（欄位見上面）。網頁還是試玩、還沒送；部署了也不會有人送，先放著等上線。
- `ECON_SOURCES` 加「魚缸・養」（`len` 算時間，真人工資表、admin 經濟體檢都會有）；`ECON_NAMES.fish`；`ARCHIVE_SHEETS` 加 `Fishes`。
- 錢包 `earned` 的種類上限從 20 放寬到 40（`cleanEarned`）：賺錢的來源加上魚缸已經 18 種，超過 20 整包錢包同步會被擋。
- 排行榜還沒做（使用者還沒決定要不要上、比什麼），`BOARD_SOURCES`、`BOARD_STATE_COLS` 沒動。

## 2026-12-04 魚缸部排行榜（版本 `2026-12-04c`）

- 使用者定的：打工・榜多一個魚缸部，最高分比「養最快」。`BOARD_SOURCES.Fishes`：每個 line_id 四缸全過（H `all`）那一輪最短的 R `run_len`（一樣快比 S `run_lost` 少），`deep` 是過到第幾缸（G `clear` 的 F `tank` 最大），`clears` 是全過幾次。`BOARD_STATE_COLS` 加 `Fishes`（Board 分頁多一欄，`BOARD_STATE_VERSION` 不用加）。
- `leaderboard` 每個人多 `fish`：`{ n, money（讀 earned.fish）, best（最快的秒數）, ms: 0, fast: { len, lost } | null, deep, clears }`。只有 `fish` 有紀錄的人也會上榜。
- 魚缸・養還沒上線，現在不會有紀錄；網頁 `rank.html` 的魚缸部也還藏著（`FISH_OPEN = false`，網址帶 `?fish` 才看得到）。

## 2026-12-05 拜訪小島・第一階段（版本 `2026-12-05a`；2026-12-07 開放）

- 新增 `islandVisit`（見上面「我的小島」的「拜訪小島」）、`VISIT_OPEN`（`false`）、指令碼屬性 `VISIT_TESTERS`。
- `islandLoad` 多回 `key`；`leaderboard` 的 `island` 多 `key`，排行榜快取 `board:v18`。
- 只改 `Code.gs`，`XiaodaoRules.gs` 不用重貼。

## 2026-12-05 拜訪小島・第二階段：留下足跡（版本 `2026-12-05b`；2026-12-07 開放）

- 新增 `visitBook`、`visitStamp`、`visitLike`、`visitErase`、admin 的 `gaVisitList`、`gaVisitErase`，Sheet `Visits`（見上面「我的小島」）。`islandLoad` 多回 `book`。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（小日記多了 `guest`、`guests` 兩種），再部署新版本。

## 2026-12-05 拜訪小島・第三階段：明信片（版本 `2026-12-05c`；2026-12-07 開放）

- 新增 `cardSend`、`cardList`、`cardToss`、admin 的 `gaCardList`、`gaCardToss`，Sheet `Postcards`（見上面「我的小島」）。`visitMsg()` 多一個字數上限參數；`visitBook` 的 `me` 多 `card`、`islandLoad` 的 `book` 多 `cards`、`cardRecent`。
- 只改 `Code.gs`，`XiaodaoRules.gs` 不用重貼。

## 2026-12-07 前夫的備份鑰匙（版本 `2026-12-07b`；2026-12-07 15:44 開放，版本 `2026-12-07c`）

- 新增 `islandSteal`、admin 的 `gaStealList`、道具效果 `exkey`、Sheet `Steals`（見上面「我的小島」）；`islandVisit` 多 `exkey`、`islandLoad` 的 `book` 多 `stolen`、`islandOut` 多 `trace`、收租擦掉 `trace`；`earned.steal`（經濟體檢的名字「前夫的外快」）。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（小日記多了 `thief`，`clean()` 讓它多留兩格），再部署新版本。開關 `STEAL_OPEN` 先關著。

## 2026-12-07 屏風一批（版本 `2026-12-07e`；還沒開賣）

- 新增 `SCREEN_OPEN`（`false`）、`screenAllowed()`（關著時只有 `VISIT_TESTERS` 名單的人買得到）；`islandAct` 每次照名單設 `XiaodaoRules.FURN[k].closed`（`screen: 1` 的屏風，2026-12-07 定稿 11 款），規則的 `furnInfo` 遇到 `closed` 回「還沒開賣」，已經買的照常擺。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（多了 11 款屏風（後來拿掉絆字書法、前夫止步、換衣三款，加黑漆螺鈿、刺繡花鳥座屏）、`furnInfo` 的 `closed`），再部署新版本。

## 2026-12-07 度假村（版本 `2026-12-07d`；還沒開放）

- 新增 `RESORT_OPEN`（`false`）、`resortAllowed()`；`islandAct` 擋沒開放時蓋度假村；`STEAL_FAC_NAME` 多 `resort`；`islandLoad` 的 `book` 多 `lastName`。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（多了 `FAC.resort`、`RENT.resort`；第二輪審稿又加了 `closed`、`site: 'max'`、小日記 `resortok`），再部署新版本。

## 2026-12-08 聚寶盆（版本 `2026-12-08a`）

- 道具效果 `PERK_TYPES.jubao`「聚寶盆」：刮刮樂每天可以免費刮一張票價 $100,000 的聚寶盆。admin 後台道具庫用這個效果建道具、發給人（跟其他道具一樣有期限、可收回，不會用掉）。
- `jubaoDraw`（`LOCKED_TYPES`，排隊）：`{ type: 'jubaoDraw', session }` → 沒登入 `unauthorized`；沒道具 `error`；今天（台灣時間）刮過了 `{ result: 'done', prize, date }`；不然後端照 `JUBAO_TABLE` 開獎、錢直接加進帳號（`earned.jubao`，沒中也記一次 `times`），回 `{ result: 'success', prize, date, wallet }`。
- Sheet `Jubao`（自動建）：A `timestamp`、B `date`（台灣日期文字）、C `line_id`、D `prize`。查今天刮過沒只看最後 500 筆。
- `JUBAO_TABLE` 要跟 `scratch.html` 的 `GAMES.jubao.table` 一樣：回收率 88%、中獎率 64.25%、頭獎 $3,000 萬（0.05%）。`ECON_NAMES.jubao`＝「聚寶盆」。

## 2026-12-08 小島帳本（版本 `2026-12-08b`）

- 新增 Sheet `IslandLog`（自動建）、`islandLogLine()`、`islandLogWrite()`、admin 的 `gaIslandLog`（見上面「我的小島」）；`islandAct` 多記帳本（錢包、存檔的算法沒變）。
- 只改 `Code.gs`，`XiaodaoRules.gs` 不用重貼。不用開關，部署就生效。

## 2026-12-08 主人送聚寶盆（版本 `2026-12-08c`）

- 使用者：「用後台發票價 10 萬的刮刮樂，每人一張或勾選玩家發放」；選了「勾選玩家直接送」「就用聚寶盆那張」。一次性的：送幾張刮幾張，不用有聚寶盆道具、不佔每天那張。
- `gaJubaoGift`（admin，`LOCKED_TYPES`）：`{ token, keys: [玩家代號…] 或 all: true, n（每人 1～10 張）, note }` → `gaPlayers()` 再加 `gifted`（送了幾個人）。`gaPlayers` 每個玩家多 `jubaoGifts`（還剩幾張）。
- Sheet `JubaoGifts`（自動建）：A `timestamp`、B `line_id`、C `n`（送 +N、刮掉一張 -1）、D `note`、E `key`。剩幾張＝同一個 line_id 的 C 加總。
- `jubaoStatus`（公開，要 `session`）：`{ gifts, done, date }`，刮刮樂打開、登入時問一次。
- `jubaoDraw` 多 `gift: true`：刮送的那張（還有剩才行，回 `gifts` 剩幾張）；沒帶就是每天那張（要道具、今天沒刮）。`Jubao` 分頁多 E 欄 `kind`（`gift` 是送的；查「今天刮過沒」不算送的）。

## 2026-12-08 屏風開賣（版本 `2026-12-08d`）

- `SCREEN_OPEN` 改 `true`（2026-12-08 15:57 使用者說「上線」）：11 款屏風所有人都買得到。網頁 `xiaodao.html` 的 `SCREEN_ON` 一起改 `true`。要下架兩個一起關，關著時又變成只有 `VISIT_TESTERS` 名單的人買得到。

## 2026-12-08 家的陸、柒（版本 `2026-12-08e`；還沒開放）

- 新增 `MANSION_OPEN`（`false`）、`mansionAllowed()`；`islandAct` 照名單設 `FAC.house.closedFrom`、擋沒開放時把家從伍升到陸；`islandLogLine` 多 `lift`（電梯外觀）。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（`FAC.house` 多兩階、`RENT.house`、`ROOMS[6]`、`ROOMS[7]`、房子附的東西 `block` 的種類、只能放浮在水上的家具、`LIFTS`、`lift` 動作），再部署新版本。

## 2026-12-08 電梯外觀十三款、每一層各自選（版本 `2026-12-08f`；跟陸、柒一樣還沒開放）

- `islandAct` 設 `R.LIFTS.closed`；`islandLogLine` 的電梯品項改成「換電梯外觀：買「…」」；`visitSave` 的 deco 多 `lift`、`liftFl`、`lifts`。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`（`LIFTS` 十三款、`liftOf(s, 層)`、`lift` 動作的 `fl`、`clean` 留 `liftFl`）。

## 2026-12-08 小島家具上限 600 件、存檔拆格（版本 `2026-12-08g`）

- 規則 `FURN_MAX` 300 → 600（所有人一樣、不分家的等級，沒有開關）。
- `Saves` 存檔拆格：`SAVE_CHUNK`、`SAVE_EXTRA_COL`、`SAVE_EXTRA_N`、`SAVES_W`、`saveSplit()`、`saveJoin()`；`findSave` 讀整列 A～Z、`writeIsland` 寫整列；`ISLAND_SAVE_MAX` 45,000 → 544,000；`visitCachePut` 最多 4 段 → 8 段。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`，再部署新版本。

## 2026-12-09 家的開關改成數字、陸的家具（版本 `2026-12-09a`）

- `MANSION_OPEN`、`mansionAllowed()` 拿掉，改成 `HOUSE_OPEN_MAX`（現在 5）和 `houseMaxFor(lineId)`（試玩名單是 7）。`islandAct` 每次呼叫規則 `setHouseMax(houseMaxFor(...))`：家的 `closedFrom`、電梯外觀後面十款（`LIFTS.closed`，跟陸）、陸的家具和地板壁紙（`m6`）、柒的（`m7`）。家蓋到開放的那一階以後送 `build house` 回「家的下一階還沒開放」。
- 規則 `FURN` 多 18 件（`ot1`～`ot11`、`cl1`～`cl7`，帶 `m6`）、`HOLD` 多 `cl1`（藏品 6）、`cl4`（衣服 12）、`FLOORS` 23 柚木甲板、`PAPERS` 22 大理石牆；`deco` 動作對還沒開賣的（`closed`）回「還沒開賣」。
- **兩個檔案都要重貼**：`Code.gs` 和 `XiaodaoRules.gs`。


## 2026-12-10 家・陸開放（版本 `2026-12-10a`）

- `HOUSE_OPEN_MAX` 改 `6`（2026-12-10 18:06 使用者說「上線」）：所有人都能把家升到陸「三層豪宅」，十款電梯外觀、陸的 20 件新家具和柚木甲板、大理石牆一起開賣。柒「山海莊園」照舊只有 `VISIT_TESTERS` 名單的人能蓋。網頁 `xiaodao.html` 的 `HOUSE_OPEN_MAX` 一起改 `6`。

### 雇員（2026-12-11，`BACKEND_VERSION` `2026-12-11c`，還沒開放）

- 新增 `STAFF_OPEN`（`false`）、`staffAllowed()`（關著時只有 `VISIT_TESTERS` 名單的人買得到）；`islandAct` 每次照名單設 `XiaodaoRules.FURN[k].closed`（`staff: 1` 的八款），規則的 `furnInfo` 回「還沒開賣」。已經買了的照常擺、移、收、賣。
- 小島帳本：買雇員記成類別「雇員」（不是「家具」），賣出的品項後面寫「（雇員）」。
- 上線：`STAFF_OPEN` 改 `true`，網頁 `xiaodao.html` 的 `STAFF_ON` 一起改 `true`；要下架兩個一起關。
- 2026-12-11d（第一輪審稿）：`XiaodaoRules.gs` 加一間最多 12 位雇員（`STAFF_ROOM_MAX`，`canPlace` 擋「這間再多就擠不下了。」），`Code.gs` 只換版本號；要重新貼兩個檔案。

## 2026-12-15 紅包・發（版本 `2026-12-15a`）

玩家用自己錢包的錢發紅包（`hongbao.html`，說明 `docs/pages/hongbao.md`）。**還沒開放**：`HB_OPEN = false` 時只有 `VISIT_TESTERS` 名單的人發得了。新後端 `worker/src/d1/hongbao.js`。

- `{ type: 'hbSend', session, amount（總額）, n（1～100）, note（30 字） }` → `{ result: 'success', code, hb, wallet }`。錢從帳號扣、`spent` 加；錢包不夠回 `error`（多帶 `wallet`）。每人每小時 30 包。紅包碼六碼（跟主人的紅包同一套字）。
- `{ type: 'hbOpen', code, session? }` → `{ result: 'success', hb }` ／ `missing`。只讀、不用登入。
- `{ type: 'hbGrab', session, code }` → `success { amount, hb, wallet }` ／ `claimed` ／ `empty` ／ `expired` ／ `self`（自己發的）／ `missing`，後面幾種也帶 `hb`。拼手氣：每份在 $1～剩下平均的兩倍之間隨機，最後一份拿剩下的。搶到的加進 `earned.hongbao`。每人每小時 120 次。
- `{ type: 'hbMine', session }` → `{ result, sent: [hb…最近 20], got: [{ code, name, avatar, picture, note, amount, at }…最近 20], refunded, total, open, wallet? }`。順便把自己過期的退回（`refunded` 退了多少，有退才回 `wallet`）；`total` 發出去總共（扣掉退回的）；`open` 這個人發得了嗎。
- `hb`：`{ code, name, avatar, picture, amount, n, note, leftN, status（open／done／back／expired）, at, expires, refund, own, mine（我搶到多少，沒搶是 null）, claims: [{ name, avatar, picture, amount, at, best（手氣最佳）, me }] }`。**不回任何人的 line_id**。
- 過期退回：`hbExpire()`，錢回發的人、`spent` 扣回、狀態 `back`、`refund` 記退多少。新後端 `cron.js` 每一輪叫 `hbExpireDue()`（一輪最多 5 包，結果記在 `kv` 的 `job:hongbao`）；舊後端沒接排程（已經暫停）。
- 排行榜：`spend.hongbao`（每個人發的總額減退回，`hbSpent()`），`spend.scratch` 也扣掉它。`ECON_NAMES.hongbao`＝「朋友的紅包」。
- 分頁（舊後端）／資料表（新後端）：`Hongbao`／`hongbao`：A `timestamp`、B `code`、C `sender`、D `name`、E `avatar`、F `picture`（發的時候的暱稱頭像）、G `amount`、H `n`、I `note`、J `left`（`left_amount`）、K `left_n`、L `status`、M `expires`、N `refund`、O `mode`（`luck`）。`HongbaoClaims`／`hongbao_claims`：A `timestamp`、B `code`、C `line_id`、D `name`、E `avatar`、F `picture`、G `amount`；資料庫唯一索引 `(code, line_id)`。新後端搶的時候 `left_amount`、`left_n`、`status` 寫的那一刻要還是剛才讀到的（`book.js` 的 guard），很多人同時搶不會超發。

