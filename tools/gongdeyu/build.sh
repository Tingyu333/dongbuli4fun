#!/bin/sh
# 功德嶼的畫圖程式：把 src/ 裡的檔案接成 assets/gongdeyu-draw.js（包在一個函式裡，不會蓋到頁面的變數）
# 樣張頁也從同一份產生：docs/plans/jiayuan/gongde-isle.html（正上方）、gongde-isle-iso.html（2.5D、廟會）
# 在專案根目錄跑：sh tools/gongdeyu/build.sh
set -e
S=tools/gongdeyu/src
D=docs/plans/jiayuan
LIB="$S/01-helpers.js $S/02-tree.js $S/03-roof.js $S/04-ripple.js $S/05-planks.js"
ISO="$S/10-top.js $S/20-iso.js $S/21-iso-lv.js $S/22-iso-v4.js $S/23-iso-lv4.js $S/24-fair.js $S/25-iso-v5.js $S/26-iso-v6.js $S/27-mountain.js $S/28-mountain-v2.js $S/29-mountain-v3.js $S/30-mountain-v4.js"
{ printf '// 功德嶼的畫圖程式（tools/gongdeyu/build.sh 產生的，不要直接改這份；改 tools/gongdeyu/src/）\n(function () {\n"use strict";\n'; cat $LIB $ISO $S/90-api.js; printf '})();\n'; } > assets/gongdeyu-draw.js
{ cat $S/page-top.html $LIB $S/10-top.js; printf "draw0('s0'); draw1('s1'); draw2('s2'); draw3('s3'); draw4('s4'); night4('night');\n</script>\n</body>\n</html>\n"; } > $D/gongde-isle.html
{ cat $S/page-iso.html $LIB $ISO; printf "isoLv1('l1'); isoLv1('l1N', true); isoLv2('l2'); isoLv2('l2N', true); isoLv3('l3'); isoLv3('l3N', true); isoScene('iso'); isoScene('isoN', true); isoLv1('fair1', false, fairLv1); isoLv1('fair1N', true, fairLv1); isoLv2('fair2', false, fairLv2); isoLv2('fair2N', true, fairLv2); isoLv3('fair3', false, fairLv3); isoLv3('fair3N', true, fairLv3); isoScene('fair', false, fairExtra); isoScene('fairN', true, fairExtra);\n"; cat $S/zoom.js; printf '</script>\n</body>\n</html>\n'; } > $D/gongde-isle-iso.html
echo "assets/gongdeyu-draw.js $(wc -c < assets/gongdeyu-draw.js) bytes"
