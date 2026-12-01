#!/bin/sh
# 把小島的規則（assets/xiaodao-rules.js）抄一份成 apps-script/XiaodaoRules.gs（後端照同一份規則算）。
# 改了 xiaodao-rules.js 就在專案根目錄跑一次：sh tools/xiaodao/rules_to_gas.sh，再把 XiaodaoRules.gs 貼到 Apps Script（跟 Code.gs 同一個專案、另一個檔案），重新部署。
cd "$(dirname "$0")/../.." || exit 1
{
  echo "// 自動產生的，不要直接改：改 assets/xiaodao-rules.js，再跑 sh tools/xiaodao/rules_to_gas.sh。"
  echo "// 在 Apps Script 編輯器：檔案旁邊的「＋」→ 指令碼，取名 XiaodaoRules，整份貼進去（跟 Code.gs 放在同一個專案）。"
  echo "// 版本：$(git hash-object assets/xiaodao-rules.js | cut -c1-10)（後端 islandLoad 會回這個，網頁拿來比對規則是不是同一份）"
  echo "var XIAODAO_RULES_VER = '$(git hash-object assets/xiaodao-rules.js | cut -c1-10)';"
  cat assets/xiaodao-rules.js
} > apps-script/XiaodaoRules.gs
echo "寫好了 apps-script/XiaodaoRules.gs（$(wc -c < apps-script/XiaodaoRules.gs) 字元）"
