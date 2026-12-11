# worker/：搬家後的新後端（Cloudflare Workers＋D1）

計劃書在 `docs/plans/backend-d1/plan.md`，動這裡之前先讀那份。現在是**第 1 階段：Worker 已經部署（2026-12-11），網頁都打它，它再原封不動轉給 Apps Script**。網址 `https://dongbuli-api.tingyu-wu-global.workers.dev/`。

## 裡面有什麼

| 檔案 | 是什麼 |
| --- | --- |
| `wrangler.toml` | Worker 的設定：名字、Apps Script 網址（`GAS_URL`）、後端開關（`BACKEND`）。D1 和排程先註解起來，第 2 階段才開 |
| `src/index.js` | Worker 程式。現在只會「轉送」：收到什麼就原封不動轉給 Apps Script（第 1 階段用） |
| `migrations/` | D1 的資料表結構，一個檔一個領域，照編號跑。`0001` 是 `kv`（設定、公告、開關），`0002～0009` 是帳號、訂房、打工紀錄、紅包、股市、運動、小島、許願池（2026-12-11，還沒建到 Cloudflare 上）。哪張分頁搬到哪張表見 `docs/plans/backend-d1/schema.md` |

| `tools/sheets2sql.mjs` | 匯入工具：admin 後台「搬家・匯出」下載的整份資料 → D1 的 SQL（2026-12-11） |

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

## 規矩

- **這個資料夾會進公開的 repo：不放任何密碼、金鑰。** 密碼用 `npx wrangler secret put 名字` 放進 Cloudflare（對應現在 Apps Script 指令碼屬性的 `ADMIN_PASSWORD`、`GAME_ADMIN_PASSWORD` 等）。本機測試用的放 `.dev.vars`（已經寫在 `.gitignore`）。
- 只用 Cloudflare 免費版；遊戲幣永遠不碰真錢，搬家不加任何儲值、兌換功能。
- 回給網頁的格式要跟 Apps Script 一字不差，網頁才不用改。

## 第 0 階段：你要做的

1. 開一個 Cloudflare 帳號（免費版就好）：<https://dash.cloudflare.com/sign-up>。
2. 把 `apps-script/Code.gs` 貼到 Apps Script，部署新版本（`2026-12-11a`）。admin 後台最下面「後端・況」會多出「寫入・量」和「D1 額度・試算」。
3. 放著跑一週，看「D1 額度・試算」三行（請求數、讀取、寫入）是不是都沒變紅（一半以內）。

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
