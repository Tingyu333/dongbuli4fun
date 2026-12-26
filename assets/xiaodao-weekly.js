// 我的小島：島主週刊（2026-12-26，開關 WEEKLY_ON，還沒上線）。從合照裡按「登上週刊」進來，用到才載；畫小人 xiaodao-avatar.js、姿勢 xiaodao-pose.js、寵物 xiaodao-pets.js
//   六本假雜誌，封面是玩家自己的小人、家裡、寵物，標題照有的東西挑。一週一期（台灣時間禮拜一換），同一座島同一週永遠一樣：照順序輪，不是抽的
//   純畫面：不上傳、不存檔、不碰錢。存圖走 SaveImg。標題都在 LINES，要改字改這裡
//   規矩：只拿自己的東西開玩笑。不寫錢包多少、感情、身材長相、別的玩家、前夫、真的新聞；刊名、版型不能像真的雜誌。玩家不分他她，一律寫「島主」
//   XiaodaoWeekly.open(host)。host：{ S, code 島碼, now(), who, wear（沒照過鏡子是 null）, pets [{ key, name }], slip 今天釣到拖鞋沒, toast, closed(), mirror() }
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, W = 1080, H = 1440, SE = '"Noto Serif TC", serif', SA = '"Noto Sans TC", sans-serif';

  // ================= 有什麼 =================
  function facts(h) {
    const S = h.S, n = (...ks) => ks.reduce((a, k) => a + X.collCount(S, k), 0), cat = (...cs) => S.items.reduce((a, t) => a + (X.FURN[t.key] && cs.includes(X.FURN[t.key].cat) ? (t.in === 'depot' ? t.qty : 1) : 0), 0), lv = k => X.level(S, k), P = h.pets || [], sp = q => P.filter(p => X.PETS[p.key] && kind(p.key) === q);
    const wear = h.wear || {}, w = wear.set || wear.up, isle = S.items.find(t => t.key === 'island') || {}, acc = h.who && h.who.acc ? Object.keys(h.who.acc).length : 0;
    return { n, cat, lv, who: !!h.who, slip: !!h.slip, furn: X.furnCount(S), cloth: X.clothCount(S), rooms: X.floorsOf(S).reduce((a, f) => a + f.rooms.length, 0), bought: isle.bought || 0, veh: X.vehicles(S).length, acc, pets: P, cats: sp('cat'), dogs: sp('dog'), rabbits: sp('rabbit'), plush: S.items.some(t => X.CLOTH[t.key] && X.CLOTH[t.key].cat === '布偶裝'), wear: w && X.CLOTH[w[0]] ? X.CLOTH[w[0]].name : '', turn: 0 };
  }
  const kind = k => /^pc/.test(k) ? 'cat' : /^pr/.test(k) ? 'rabbit' : 'dog';
  const one = (L, F) => L[F.turn % L.length], who = (L, F) => one(L, F).name;   // 這一期輪到哪一隻
  const NUM = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十'], num = n => n <= 10 ? NUM[n] : String(n);

  // ================= 標題 =================
  // [代號, 什麼時候有（null 一直都有）, 大標, 小字（其實很無聊）]。大標、小字可以是函式。first：符合就一定當這一本的大標
  const LINES = {
    gossip: [
      ['a1', F => F.n('hm1', 'hm2', 'hm3', 'hm17') > 1, F => `獨家：島主有${num(F.n('hm1', 'hm2', 'hm3', 'hm17'))}台洗衣機`, '鄰居說晚上會一起轉，聲音像飛機要起飛'],
      ['a2', F => F.slip, '鄰居爆料：半夜還有人在釣拖鞋', '釣到一隻。另一隻還在等'],
      ['a3', null, '凌晨三點，冰箱門開了', '本人說只是看一下。看了四次'],
      ['a4', null, '沙灘出現神祕腳印', '量過了，是島主自己的拖鞋'],
      ['a5', null, '垃圾車來了，島主沒有下樓', '人在窗邊看著它開走'],
      ['a6', null, '目擊：島主出門，又走回來', '看瓦斯有沒有關。有關。看了兩次'],
      ['a7', F => F.cat('雇員') > 0, '家裡有人一直走來走去', '請來幫忙的。椅子拉好了，也都不坐'],
      ['a8', F => F.lv('garage') > 0, '車庫半夜傳出引擎聲', '人坐在車上，把那首歌聽完才下來'],
      ['a9', F => F.lv('launchpad') > 0, '火箭準備好了，島主遲遲不出發', '要等天氣，也要等衣服曬乾'],
      ['a10', F => F.lv('airfield') > 0, '直升機降落，全島出來看', '送來一箱衛生紙'],
      ['a11', F => F.n('ent1') > 0, '客廳那台夾娃娃機，夾了一整晚', '娃娃還在裡面，跟昨天同一隻'],
      ['a12', F => F.n('ent6', 'weiya7') > 0, '深夜歌聲不斷，聽過的人說話了', '「每一首都有唱完，這點很厲害」'],
      ['a13', F => F.rooms >= 8, '有人在自己家裡迷路', '要去廁所，先走到了書房'],
      ['a14', F => F.n('bf9') > 0, '純金馬桶曝光，島主只說一句話', '「請隨手關門」'],
      ['a15', F => !F.furn, '島主家裡被搬空？', '家具還在路上。路有點遠'],
      ['a16', F => !F.who, '封面人物身分不明', '本刊寄了一面鏡子過去，還沒有人照'],
      ['a17', F => F.lv('dock') > 0, '碼頭燈亮整夜，有人在等船', '船沒有來，魚來了兩次'],
    ],
    home: [
      ['b1', F => !F.furn, '極簡生活，做到底了', '什麼都沒有，所以很好整理'],
      ['b2', F => F.furn >= 60, '東西很多的人，怎麼收？', '不收，換一間房間住'],
      ['b3', F => F.cat('沙發') > 2, F => `${num(F.cat('沙發'))}張沙發，坐了一張`, '其他幾張留給客人。客人也坐那一張'],
      ['b4', F => F.n('store3', 'store4', 'store15', 'lb1', 'lb3') > 0, '家裡有書牆的人', '看過的放左邊。左邊是空的'],
      ['b5', F => F.n('hm9') > 0, '掃地機器人的一天', '上午繞這塊地毯，下午也是'],
      ['b6', F => F.cat('盆栽') > 2, F => `種了${num(F.cat('盆栽'))}盆的心得`, '長得最好的那盆，是忘記澆水的那盆'],
      ['b7', null, '收納全公開', '收到哪裡去了，本人也在找'],
      ['b8', null, '陽光最好的那個位子', '已經有衣服在坐了'],
      ['b9', null, '客人說「我到樓下了」', '全部推進房間，門關好，深呼吸'],
      ['b10', null, '一張椅子的三種用法', '坐，踩上去換燈泡，擋住牆上那塊髒的'],
      ['b11', F => F.cat('床') > 1 && F.cat('沙發') > 0, F => `床有${num(F.cat('床'))}張，睡在沙發上`, '走到一半就睏了，沙發比較近'],
      ['b12', F => F.n('bath4', 'bath5') > 0, '家裡最安靜的地方：浴缸', '手機掉進去以後，又更安靜了'],
      ['b13', F => F.cat('掛畫') > 4, '牆上沒有空位了', '有一幅是歪的。大家都看到了，沒有人去扶'],
      ['b14', F => F.cat('庭園') > 2, '院子裡的石頭怎麼擺', '擺好就不要再動，主要是搬不動'],
    ],
    pet: [
      ['c1', F => !F.pets.length, '本期封面模特兒沒有來', '位子留著，罐頭也開好了', 'first'],
      ['c2', F => F.cats.length, F => `專訪${who(F.cats, F)}：「走開」`, '（全文完）'],
      ['c3', F => F.dogs.length, F => `${who(F.dogs, F)}聽到「出去」兩個字`, '其實整句是「我出去倒垃圾」'],
      ['c4', F => F.rabbits.length, F => `${who(F.rabbits, F)}在想什麼？`, '草'],
      ['c5', F => F.pets.length > 1, F => `${num(F.pets.length)}隻都說自己還沒吃飯`, '碗是空的，嘴巴旁邊有渣'],
      ['c6', F => F.cats.length && F.n('pg1') > 0 && F.n('pg7') > 0, '買了貓窩，牠睡紙箱', '窩也沒浪費，拿來放紙箱'],
      ['c7', null, '叫牠，牠有聽到', '耳朵動了一下。今天就到這裡'],
      ['c8', null, '半夜兩點的賽跑', '選手一位，跑道是你的肚子'],
      ['c9', null, '罐頭打開的聲音，傳得多遠？', '實測：隔三個房間、關著門，都聽得到'],
      ['c10', null, '牠盯著牆角看了很久', '牆角沒有東西。我們也跟著看了很久'],
      ['c11', F => !F.pets.length, '沒養寵物的人也能看', '看別人的，不用鏟砂'],
      ['c12', F => F.n('pet4') > 0, '魚缸裡到底有幾隻？', '數到一半，牠們換位子了。重數'],
      ['c13', F => F.cats.length && F.n('pg9') > 0, '推車裡坐的是貓', '路人彎下來看寶寶，看到鬍鬚'],
      ['c14', F => F.dogs.length && F.cats.length, '貓跟狗，誰是老大？', '問了狗，狗看向貓'],
    ],
    fashion: [
      ['d1', F => F.who && F.cloth < 2, '一套衣服，走遍全島', '第二套還沒買'],
      ['d2', F => F.cloth >= 15, F => `衣服${F.cloth}件，還是不知道穿什麼`, '最後穿了最上面那件'],
      ['d3', F => F.plush, '布偶裝，正式場合怎麼穿', '目前還沒遇到那種場合'],
      ['d4', null, '睡衣穿出門的勇氣', '只走到信箱，遇到了三個人'],
      ['d5', null, '今年流行：少一隻襪子', '明年應該也是'],
      ['d6', null, '視訊穿搭，上半身就夠了', '請不要站起來'],
      ['d7', null, '顏色怎麼配才安全', '全部穿黑的，黑得也不一樣'],
      ['d8', F => F.wear, '封面這一身哪裡買的？', F => `${F.wear}。自己買的，沒有贊助`],
      ['d9', F => F.acc > 2, F => `身上掛了${num(F.acc)}樣配件`, '走路有聲音，貓先跑了'],
      ['d10', F => F.n('cl2', 'store9') > 0, '鞋櫃打開來看', '出門穿的，還是門口那雙拖鞋'],
      ['d11', F => F.n('store1', 'store2', 'rk6', 'ws1') > 1, F => `衣櫃買了${num(F.n('store1', 'store2', 'rk6', 'ws1'))}座`, '要穿的那件，永遠在另外一座'],
      ['d12', F => F.n('hm6', 'hm18') > 0, '明天要穿的，還在滴水', '已經對著它吹了兩次電風扇'],
      ['d13', F => !F.who, '神祕模特兒，不肯露臉', '連鏡子都還沒照過'],
    ],
    food: [
      ['e1', null, '剩飯的第四種吃法', '跟前三種一樣，多一顆蛋'],
      ['e2', null, '泡麵煮幾分鐘？主廚終於開口', '「看包裝背面」'],
      ['e3', null, '半夜，廚房的燈還亮著', '忘了關。既然都來了，就煮一下'],
      ['e4', null, '水果要切好，才有人吃', '切好了，也是切的人在吃'],
      ['e5', F => F.n('kitchen4', 'kitchen5') > 0, '打開島主的冰箱', '三罐醬料、半顆洋蔥、一個不敢打開的盒子'],
      ['e6', F => F.n('kitchen4', 'kitchen5') > 1, F => `${num(F.n('kitchen4', 'kitchen5'))}台冰箱，沒東西吃`, '第二台的答案跟第一台一樣'],
      ['e7', F => !F.cat('廚房'), '沒有廚房的料理課', '第一步打電話，第二步去門口等'],
      ['e8', F => F.n('kitchen8') > 0, '烤箱終於派上用場', '餅乾烤好了。形狀請不要問'],
      ['e9', F => F.n('kitchen6') > 0, '自己沖的咖啡，一杯四十分鐘', '喝的時候已經涼了，還是說好喝'],
      ['e10', F => F.n('old3') > 0, '電鍋跳起來的那一刻', '家裡最準時的就是它'],
      ['e11', F => F.n('ot12', 'zhongqiu2', 'zhongqiu3') > 0, '烤肉的人，都沒吃到', '有吃到一片，焦的'],
      ['e12', F => F.n('table8', 'table14', 'bq1', 'bf11') > 0, '長桌的坐法', '坐中間，菜看起來比較多'],
      ['e13', F => F.n('kitchen7') > 0, '微波爐年度料理', '昨天那一盤，連續得獎'],
      ['e14', null, '本刊試吃：醬油拌飯', '吃了三碗還不能確定，再一碗'],
    ],
    money: [
      ['f1', null, '專家：今天不適合做決定', '午餐吃什麼，明天再談'],
      ['f2', null, '長期持有，考驗耐心', '冰箱裡那瓶辣醬，跟著搬過兩次家'],
      ['f3', null, '雞蛋不要放在同一個籃子', '放冰箱，門邊那一排'],
      ['f4', null, '午睡的代價，算給你看', '晚上睡不著'],
      ['f5', null, '排隊半小時，值得嗎？', '排到了才想起來要買什麼'],
      ['f6', F => F.bought > 0, '島主又買地了，用途曝光', '站在上面看海'],
      ['f7', F => F.lv('garage') > 2, '車庫比客廳大，合理嗎？', '合理。車子不會忘記關燈'],
      ['f8', F => F.lv('resort') > 0, '度假村開張，老闆沒放過假', '早上收毛巾，下午收泳圈'],
      ['f9', F => F.n('cl7') > 0, '保險箱裡到底放什麼？', '備用鑰匙。保險箱的'],
      ['f10', F => F.n('bf5') > 0, '招財貓的手，舉了一整年', '本刊只關心會不會痠'],
      ['f11', F => F.furn >= 20, '家具盤點，結果出來了', '比上次多一張椅子，沒有人承認'],
      ['f12', F => F.veh > 2, F => `車船飛機共${num(F.veh)}台，出門用走的`, '找不到鑰匙'],
      ['f13', F => F.lv('house') < 2, '不動產專訪：一頂帳篷', '通風好，採光好，大門是拉鍊'],
      ['f14', F => F.lv('dock') > 2, '船停在碼頭，用途意外', '欄杆的高度，剛好曬棉被'],
      ['f15', F => F.lv('yeshi') > 0, '夜市收攤前的最後一份', '老闆說賣完了，坐下來自己吃'],
    ],
  };
  // 六本：刊名、副刊名、定價、條碼下面那句、每個禮拜一的說法
  const MAGS = [
    { k: 'gossip', n: '二十七樓週刊', sub: '樓上樓下，都有人在聽', price: '免費，因為沒人買', bar: '刷了不會有反應' },
    { k: 'home', n: '家裡很亂', sub: '拍照的時候有收', price: '借看就好', bar: '這是窗簾，不是條碼' },
    { k: 'pet', n: '牠不理你', sub: '叫了也不會來的寵物刊物', price: '罐頭一個', bar: '貓抓的，刷不過' },
    { k: 'fashion', n: '穿錯了', sub: '出門才發現的那種', price: '試穿免費', bar: '洗的時候請翻面' },
    { k: 'food', n: '冰箱剩什麼', sub: '有什麼煮什麼', price: '請自備碗筷', bar: '開封後請趁熱看' },
    { k: 'money', n: '算了', sub: '看完還是不知道怎麼辦的財經刊物', price: '算了，不收', bar: '本刊唯一會漲的是頁數' },
  ];

  // ================= 哪一期、挑哪幾句 =================
  const dayOf = now => Math.floor((now / 3600e3 + 8) / 24), weekOf = now => Math.floor((dayOf(now) + 3) / 7), W1 = Math.floor((Date.UTC(2026, 10, 30) / 864e5 + 3) / 7);   // 第一期：2026/11/30 那個禮拜
  const issueOf = now => Math.max(1, weekOf(now) - W1 + 1), monday = now => { const d = new Date((weekOf(now) * 7 - 3) * 864e5); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
  const codeN = s => [...String(s || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7), say = (v, F) => typeof v === 'function' ? v(F) : v;
  // 每本四句：第一句是大標。自己有的東西排前面，一直都有的補滿；每週往後輪，隔週不會一樣
  function pick(k, F, week, code) {
    const c = codeN(code), own = [], any = []; LINES[k].forEach((l, i) => { if (l[1] && !l[1](F)) return; (l[1] ? own : any).push([X.hash(c % 997 + i * 7, c % 89 + i), l]); });
    const turn = L => { const s = L.sort((a, b) => a[0] - b[0]).map(q => q[1]), o = s.length ? (week + c) % s.length : 0; return s.slice(o).concat(s.slice(0, o)); }, O = turn(own), A = turn(any), f = O.findIndex(l => l[4] === 'first');
    if (f > 0) O.unshift(O.splice(f, 1)[0]); if (f < 0 && O.length && O.length < 3 && A.length && (week + c) % 3 >= O.length) O.unshift(A.shift());   // 只有一兩句合用的，就跟大家都有的輪著當大標，不要每一期都一樣
    const out = O.slice(0, Math.max(2, 4 - A.length)); while (out.length < 4 && (A.length || O.length > out.length)) out.push(A.length ? A.shift() : O[out.length]);
    return out.map(l => ({ id: l[0], t: say(l[2], F), s: say(l[3], F) })); }

  // ================= 畫圖的小工具 =================
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dots = (g, px, x, y, z, col) => px.forEach(([a, b, c]) => { g.fillStyle = col || c; g.fillRect(x + a * z, y + b * z, z, z); });   // 像素照整數倍放大，邊邊才不會糊
  const rim = (g, px, x, y, z, w, col) => { g.fillStyle = col; px.forEach(([a, b]) => g.fillRect(x + a * z - w, y + b * z - w, z + w * 2, z + w * 2)); };   // 剪下來貼上去的白邊
  const font = (g, n, w, f) => { g.font = `${w} ${n}px ${f}`; };
  const BAD = '，。？！：」）、', OPEN = '「（';
  // 斷行：先切成詞（舊瀏覽器沒有 Intl.Segmenter 就一個字一個字），標點不會跑到行首；最後一行只剩一兩個字的話，往前勻一點
  let SEG = null; try { SEG = new Intl.Segmenter('zh-Hant', { granularity: 'word' }); } catch (e) { }
  const cuts = t => { const w = []; t.split('|').forEach(p => (SEG ? [...SEG.segment(p)].map(q => q.segment) : [...p]).forEach(q => { const l = w.length - 1; if (l >= 0 && ([...q].every(c => BAD.includes(c)) || OPEN.includes(w[l][w[l].length - 1]) || /[0-9]$/.test(w[l]) && !BAD.includes(q[0]))) w[l] += q; else w.push(q); })); return w; };
  const mid = t => { let b = 0, d = 99; [...t].forEach((c, i) => { if ('，：？。、'.includes(c) && i + 1 < t.length && !BAD.includes(t[i + 1])) { const m = Math.abs(i + 1 - t.length / 2); if (m < d) { d = m; b = i + 1; } } }); return b; };   // 最靠中間的標點後面
  function wrap(g, t, max) {
    const all = t.replace(/\|/g, ''), W1 = q => g.measureText(q).width; if (W1(all) <= max) return [all]; const w = cuts(t);
    const fill = lim => { const out = ['']; w.forEach(q => { const l = out.length - 1; if (out[l] && W1(out[l] + q) > lim) out.push(q); else out[l] += q; }); return out; }, wide = L => Math.max(...L.map(W1)), A = fill(max), n = A.length; if (wide(A) > max + 1) return A.concat('', '', '', '');   // 有一個詞就比一行長：當成太多行，字級再縮
    const half = mid(all); if (n === 2 && half > 1 && half < all.length) { const p = [all.slice(0, half), all.slice(half)]; if (wide(p) <= max) return p; }   // 兩行的話，斷在標點最順
    let best = A; for (let lim = max; lim > max * .4; lim -= max * .04) { const q = fill(lim); if (q.length > n) break; if (wide(q) < wide(best)) best = q; } return best; }
  let LOG = null;   // 檢查用：每一段字縮到多小、有沒有塞不下
  // 一段字：回最後一行的底。o：{ x, y 第一行的頂, w 最寬, n 字級, min, rows 最多幾行, f 字型, b 粗細, c 顏色, a 對齊, lh, sk 描邊色, sw, fat 再加粗幾顆 }
  function text(g, t, o) {
    let n = o.n, L; const F = o.f || SA, rows = o.rows || 2, hf = mid(t);
    if (rows > 1 && hf > 1 && hf < t.length) { font(g, n, o.b || 700, F); if (g.measureText(t).width > o.w) { const m = Math.max(g.measureText(t.slice(0, hf)).width, g.measureText(t.slice(hf)).width), k = Math.floor(n * Math.min(1, o.w / m)); if (k >= n * .72 && k >= (o.min || 36)) n = k; } }   // 字縮一點點就能斷在標點、剛好兩行，那就縮
    const lone = q => q.length > 1 && q[q.length - 1].length < 3 && n > (o.min || 36) + 2;   // 最後一行只剩一兩個字：再縮一點
    do { font(g, n, o.b || 700, F); L = wrap(g, t, o.w); if (L.length <= rows && !lone(L)) break; if (n - 2 < (o.min || 36)) break; n -= 2; } while (true); if (LOG) LOG.push([t, n, L.length <= rows && Math.max(...L.map(q => g.measureText(q).width)) <= o.w + 1, L.join('／')]);
    g.textAlign = o.a || 'left'; g.textBaseline = 'top'; g.lineJoin = 'round'; const lh = n * (o.lh || 1.24);
    if (o.bg) { g.fillStyle = o.bg; L.forEach((s, i) => { const w = g.measureText(s).width, x = o.a === 'center' ? o.x - w / 2 : o.a === 'right' ? o.x - w : o.x; g.fillRect(x - 14, o.y + i * lh - 6, w + 28, lh + 2); }); }
    L.forEach((s, i) => { const y = o.y + i * lh + n * .1; if (o.sk) { g.strokeStyle = o.sk; g.lineWidth = o.sw || 10; g.strokeText(s, o.x, y); } if (o.fat) { g.strokeStyle = o.c; g.lineWidth = o.fat; g.strokeText(s, o.x, y); } g.fillStyle = o.c; g.fillText(s, o.x, y); }); return o.y + L.length * lh; }
  const block = (g, l, o) => { const y = text(g, l.t, o); return text(g, l.s, Object.assign({}, o, { y: y + (o.gap || 6), w: o.w2 || o.w, n: o.sn || 36, min: 36, f: o.sf || o.f, b: o.sb || 500, c: o.sc || o.c, rows: o.sr || 3, fat: 0, lh: 1.3, bg: o.sbg, sk: o.ssk === '' ? null : o.sk })); };   // 一則：大標＋小字。w2 小字最寬、sr 小字最多幾行、sf 小字字型、ssk: '' 小字不描邊
  const space = (g, t, x, y, sp) => { [...t].forEach((c, i) => g.fillText(c, x + i * sp, y)); };
  const cover = (g, cv, fx, fy, k, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(cv, Math.round(x + w / 2 - fx * k), Math.round(y + h / 2 - fy * k), cv.width * k, cv.height * k); g.restore(); };
  function barcode(g, mag, no, ink = '#1c1c1c', paper = '#ffffff') {   // 假條碼，貼在右下角：寬窄照期數和刊名排，下面一句字（長的從逗號或中間拆兩行）
    font(g, 34, 500, SA); g.textAlign = 'center'; g.textBaseline = 'top'; const w = 276, L = wrap(g, mag.bar, w - 14), h = 122 + L.length * 42, x = W - 30 - w, y = H - 30 - h; g.fillStyle = paper; g.fillRect(x, y, w, h); g.fillStyle = ink; let a = x + 20, i = 0; const c = codeN(mag.n) + no * 13; while (a < x + w - 24) { const q = 2 + (c * (i + 3) % 7 % 4) * 2; if (i % 2 === 0) g.fillRect(a, y + 14, q, i % 10 < 2 ? 96 : 86); a += q + (i % 2 ? 0 : 1); i++; }
    L.forEach((t, k) => g.fillText(t, x + w / 2, y + 114 + k * 42)); }
  // 封面上的人：沒照過鏡子就是一團影子加問號
  const shadow = px => px.map(([a, b]) => [a, b, '#3b3f4a']);
  function figure(C, act, dir) { const A = root.XiaodaoAvatar, P = root.XiaodaoPose, w = C.h.who || { hs: 'bob', hair: A.HAIRS[0], skin: A.SKINS[0], iris: 'black', eye: 'flat', face: 'f', acc: {} }, wear = C.h.who ? C.h.wear : {}, px = A.pixels(w, wear, act === 'dodge' ? P.duo('snap', w, w)[1][1] : P.opt(act, dir || 0, {}, wear)); return C.h.who ? px : shadow(px); }
  const bust = C => { const A = root.XiaodaoAvatar, w = C.h.who || { hs: 'bob', hair: A.HAIRS[0], skin: A.SKINS[0], iris: 'black', eye: 'flat', face: 'f', acc: {} }, px = A.portrait(w, C.h.who ? C.h.wear : {}, 'normal'); return C.h.who ? px : shadow(px); };
  const ask = (g, x, y, n, c = '#f4f1ea') => { font(g, n, 700, SE); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText('？', x, y); };
  const petPx = (key, act = 'sit') => root.XiaodaoPets.pixels(key, { act, f: 0, dir: 0 });

  // ================= 六款封面 =================
  const DRAW = {
    // 八卦：家裡被拉近、壓暗，島主伸手擋鏡頭，剪下來的白邊；黃配藍，大標歪一點
    gossip(g, C) {
      const { L, mag, no, date } = C; g.fillStyle = C.room.bg; g.fillRect(0, 0, W, H); cover(g, C.room.cv, C.room.x, C.room.y, 7, 0, 0, W, H); g.fillStyle = 'rgba(18,24,60,.5)'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffdc34'; g.fillRect(0, 0, W, 232); g.fillStyle = '#1d3f94'; g.fillRect(0, 232, W, 54); font(g, 168, 700, SA); g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#1d3f94'; g.lineWidth = 7; const t = [...mag.n]; t.forEach((c, i) => { const y = 122 + (i % 2 ? 6 : -4); g.strokeText(c, 32 + i * 170, y); g.fillText(c, 32 + i * 170, y); });
      font(g, 36, 500, SA); g.fillStyle = '#fff'; g.fillText(`第 ${no} 期・${date}`, 36, 260); g.textAlign = 'right'; g.fillText(`定價：${mag.price}`, W - 36, 260);
      const z = 21, px = figure(C, C.h.who ? 'dodge' : 'stand', 0), x = 720, y = 1190; rim(g, px, x, y, z, 12, '#ffffff'); dots(g, px, x, y, z); if (!C.h.who) ask(g, x + 10, y - z * 27, 170);
      g.save(); g.translate(888, 440); g.rotate(.16); g.fillStyle = '#19a56b'; g.beginPath(); for (let i = 0; i < 28; i++) { const r = i % 2 ? 92 : 118, a = i / 28 * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); font(g, 50, 700, SA); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.h.who ? '本人' : '是誰', 0, -26); g.fillText(C.h.who ? '沒說話' : '不知道', 0, 30); g.restore();
      block(g, L[1], { x: 44, y: 330, w: 500, n: 54, c: '#ffdc34', sc: '#ffffff', rows: 2, sk: '#14204a', sw: 10 });
      block(g, L[2], { x: 44, y: 610, w: 420, n: 48, c: '#ffffff', sc: '#ffe98a', rows: 3, sk: '#14204a', sw: 10 });
      g.save(); g.translate(40, 1002); g.rotate(-.045); const y2 = text(g, L[0].t, { x: 0, y: 0, w: 960, n: 122, min: 84, rows: 2, c: '#ffdc34', sk: '#14204a', sw: 30, fat: 5, lh: 1.16 }); text(g, L[0].s, { x: 6, y: y2 + 14, w: 700, n: 42, rows: 2, c: '#14204a', b: 700, bg: '#ffffff', lh: 1.3 }); g.restore();
      barcode(g, mag, no); },
    // 居家：留很多白，照片一大張，細細的明體；小人在家裡坐著
    home(g, C) {
      const { L, mag, no, date } = C; g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, W, H); font(g, 128, 500, SE); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#4a5a48'; [...mag.n].forEach((c, i) => g.fillText(c, W / 2 + (i - 1.5) * 196, 128));
      font(g, 36, 500, SE); g.fillStyle = '#6f6552'; g.fillText(`${mag.sub}　第 ${no} 期・${date}　定價：${mag.price}`, W / 2, 226); g.fillStyle = '#4a5a48'; g.fillRect(60, 262, W - 120, 3);
      const px0 = 60, py0 = 292, pw = 744, ph = 760; g.fillStyle = C.room.bg; g.fillRect(px0, py0, pw, ph); const k = 5, fx = C.room.x * .6 + C.room.sit[0] * .4, fy = C.room.y * .6 + C.room.sit[1] * .4 - 12; cover(g, C.room.cv, fx, fy, k, px0, py0, pw, ph); const px = figure(C, C.h.who ? 'floor' : 'stand', 0), sx = Math.round(px0 + pw / 2 - fx * k) + C.room.sit[0] * k, sy = Math.round(py0 + ph / 2 - fy * k) + C.room.sit[1] * k; g.save(); g.beginPath(); g.rect(px0, py0, pw, ph); g.clip(); g.fillStyle = 'rgba(40,28,18,.22)'; g.fillRect(sx - 54, sy - 6, 114, 12); dots(g, px, sx, sy, k); if (!C.h.who) ask(g, sx + 3, sy - 27 * k, 60); g.restore();
      // 右邊直排一則
      const V = L[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; const col = (s, x, n, w, c) => { font(g, n, w, SE); g.fillStyle = c; let y = 330; [...s].forEach(ch => { if ('，。、'.includes(ch)) { g.fillText(ch, x + n * .55, y - n * .55); y += n * .45; } else { if ('「」（）'.includes(ch)) { g.save(); g.translate(x, y); g.rotate(Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); } else g.fillText(ch, x, y); y += n * 1.16; } }); };
      const vt = [...V.t], nn = Math.min(62, 720 / (vt.length * 1.16)); col(V.t, 1004, nn, 600, '#4a5a48'); const vs = [...V.s], cut = vs.length > 14 ? (() => { const m = V.s.search(/[，。]/); return m > 3 && m < 16 ? m + 1 : 13; })() : vs.length; col(V.s.slice(0, cut), 922, 38, 600, '#3f3a30'); if (cut < vs.length) col(V.s.slice(cut), 864, 38, 600, '#3f3a30');
      block(g, L[0], { x: 60, y: 1078, w: 960, w2: 690, sr: 1, n: 84, min: 60, f: SE, b: 700, c: '#33402f', sc: '#5a5244', sn: 40, sb: 500, rows: 1, gap: 4 });
      block(g, L[2], { x: 60, y: 1282, w: 690, sr: 1, n: 46, f: SE, b: 600, c: '#4a5a48', sc: '#5a5244', sb: 500, rows: 1, gap: 2 }); barcode(g, mag, no, '#4a5a48', '#f5f0e6'); },   // 字放大以後，下面只放兩則
    // 寵物：整片薄荷綠，主角坐滿中間、頭蓋住刊名一點點；沒養就是空的坐墊和打開的罐頭
    pet(g, C) {
      const { L, mag, no, date, F } = C; g.fillStyle = '#bfe0cf'; g.fillRect(0, 0, W, H); g.fillStyle = '#d6ecdf'; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) { const cx = 90 + x * 190 + (y % 2 ? 95 : 0), cy = 330 + y * 150; [[0, 0, 26], [-30, -30, 11], [-11, -44, 11], [11, -44, 11], [30, -30, 11]].forEach(([a, b, r]) => { g.beginPath(); g.arc(cx + a, cy + b, r, 0, 7); g.fill(); }); }
      const T = [...mag.n]; font(g, 226, 700, SA); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; T.forEach((c, i) => { const x = 150 + i * 260, y = 176 + (i % 2 ? 10 : 0); g.fillStyle = g.strokeStyle = '#e8663d'; if (!i) [[-1], [1]].forEach(([m]) => { g.beginPath(); g.moveTo(x + m * 96, y - 104); g.lineTo(x + m * 84, y - 160); g.lineTo(x + m * 34, y - 116); g.fill(); }); g.lineWidth = 12; g.strokeText(c, x, y); g.fillText(c, x, y); });
      const st = F.star, bx = 570, by = 1010; if (st) { const px = petPx(st.key), ys = px.map(p => p[1]), xs = px.map(p => p[0]), z = Math.floor(Math.min(590 / (Math.max(...ys) - Math.min(...ys) + 1), 520 / (Math.max(...xs) - Math.min(...xs) + 1))), ox = bx - (Math.max(...xs) + Math.min(...xs) + 1) / 2 * z, oy = by - (Math.max(...ys) + 1) * z; g.fillStyle = 'rgba(40,80,64,.22)'; g.beginPath(); g.ellipse(bx, by, 300, 34, 0, 0, 7); g.fill(); rim(g, px, ox, oy, z, 10, '#ffffff'); dots(g, px, ox, oy, z);
        C.h.pets.filter(p => p !== st).slice(0, 2).forEach((p, i) => { const q = petPx(p.key), z2 = 11; rim(g, q, i ? 930 : 170, 1010, z2, 6, '#ffffff'); dots(g, q, i ? 930 : 170, 1010, z2); }); }
      else { const z = 20, e = (cx, cy, rx, ry, c) => { for (let b = -ry; b <= ry; b++) for (let a = -rx; a <= rx; a++) if ((a / (rx + .4)) ** 2 + (b / (ry + .4)) ** 2 <= 1) { g.fillStyle = c; g.fillRect(bx + (cx + a) * z, by - 130 + (cy + b) * z, z, z); } }; e(0, 0, 14, 5, '#b8543a'); e(0, -2, 14, 5, '#e8815c'); e(0, -3, 9, 3, '#c9694a'); e(11, 4, 4, 2, '#8e9aa0'); e(11, 2, 4, 2, '#d3dadd'); e(11, 2, 3, 1, '#c08a5a'); font(g, 40, 700, SA); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('（還沒來）', bx, by - 190); }
      font(g, 36, 700, SA); g.fillStyle = '#24584a'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(mag.sub, W / 2, 334); g.textAlign = 'left'; g.fillText(`第 ${no} 期・${date}`, 40, 386); g.textAlign = 'right'; g.fillText(`定價：${mag.price}`, W - 40, 386);
      block(g, L[1], { x: 40, y: 436, w: 256, sr: 4, n: 44, min: 36, rows: 3, c: '#24584a' }); block(g, L[2], { x: W - 40, y: 436, w: 256, sr: 4, n: 44, min: 36, rows: 3, c: '#24584a', a: 'right' });
      g.fillStyle = '#e8663d'; g.fillRect(0, 1062, W, H - 1062); block(g, L[0], { x: 44, y: 1088, w: 990, w2: 700, sr: 1, n: 104, min: 72, rows: 1, c: '#ffffff', fat: 4, sn: 46, sc: '#ffe9c8', sb: 700 }); block(g, L[3], { x: 44, y: 1306, w: 700, n: 42, rows: 1, sr: 1, c: '#ffe9c8', sc: '#ffffff', gap: 2 }); barcode(g, mag, no); },
    // 時尚：單色大背景、細長的刊名在頭後面，島主插口袋站著；字很少、間距很大
    fashion(g, C) {
      const { L, mag, no, date } = C, BG = [['#a8304e', '#c85a72'], ['#24548c', '#4a83b4'], ['#94580f', '#bd8426'], ['#443474', '#7460a8']][(no + C.c) % 4], gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, BG[1]); gr.addColorStop(.72, BG[0]); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = mix(BG[0], '#141018', .28); g.fillRect(0, 1210, W, H - 1210);
      font(g, 330, 300, SE); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; [...mag.n].forEach((c, i) => g.fillText(c, 190 + i * 350, 210)); font(g, 36, 700, SA); g.textAlign = 'left'; space(g, mag.sub, 50, 412, 40);
      const z = 23, px = figure(C, C.h.who ? 'hips' : 'stand', 0), x = 520, y = 1190; g.fillStyle = 'rgba(20,14,24,.28)'; g.beginPath(); g.ellipse(x + 10, y + 22, 270, 30, 0, 0, 7); g.fill(); dots(g, px, x, y, z); if (!C.h.who) ask(g, x + 14, y - z * 27, 220);
      const SB = { n: 50, min: 38, b: 700, c: '#ffffff', sb: 700, sn: 38, sr: 4, gap: 10, rows: 3 }; block(g, L[1], { x: 50, y: 462, w: 262, ...SB }); block(g, L[2], { x: W - 50, y: 530, w: 290, a: 'right', ...SB });
      const y1 = text(g, L[0].t, { x: 50, y: 1236, w: 704, n: 88, min: 50, f: SE, b: 700, rows: 1, c: '#ffffff' }); text(g, L[0].s, { x: 52, y: y1 + 6, w: 704, n: 40, min: 36, rows: 1, b: 700, c: '#ffffff' });
      barcode(g, mag, no); font(g, 36, 700, SA); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(`第 ${no} 期・${date}`, W - 50, 412); g.fillText(`定價：${mag.price}`, W - 50, 462); },
    // 美食：格子桌布、一大碗白飯加蛋，刊名一個字一個盤子；島主在角落等開飯
    food(g, C) {
      const { L, mag, no, date } = C, q = 90; for (let y = 0; y < 16; y++) for (let x = 0; x < 12; x++) { const a = x % 2, b = y % 2; g.fillStyle = a && b ? '#e59a3c' : a || b ? '#f3c884' : '#fdf3dd'; g.fillRect(x * q, y * q, q, q); }
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, 306); g.fillStyle = '#b5562a'; g.fillRect(0, 300, W, 8); [...mag.n].forEach((c, i) => { const x = 128 + i * 206, y = 130 + (i % 2 ? 12 : 0); g.fillStyle = '#b5562a'; g.beginPath(); g.arc(x, y, 98, 0, 7); g.fill(); g.strokeStyle = '#fff3d8'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 84, 0, 7); g.stroke(); font(g, 116, 700, SE); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3d8'; g.fillText(c, x, y + 2); });
      font(g, 36, 500, SA); g.textAlign = 'left'; g.fillStyle = '#7a3a1c'; g.fillText(`第 ${no} 期・${date}`, 36, 266); g.textAlign = 'right'; g.fillText(`定價：${mag.price}`, W - 36, 266); g.textAlign = 'center'; g.fillText(mag.sub, W / 2 + 44, 266);
      const z = 18, cx = 620, cy = 730, p = (a, b, c) => { g.fillStyle = c; g.fillRect(cx + a * z, cy + b * z, z, z); }, el = (rx, ry, y0, f) => { for (let b = -Math.ceil(ry); b <= ry; b++) for (let a = -rx; a <= rx; a++) if ((a / (rx + .4)) ** 2 + (b / (ry + .4)) ** 2 <= 1) { const c = f(a, b); if (c) p(a, b + y0, c); } };
      g.fillStyle = 'rgba(110,60,20,.28)'; g.beginPath(); g.ellipse(cx + 20, cy + 238, 350, 60, 0, 0, 7); g.fill(); for (let b = 0; b < 13; b++) { const w = Math.round(20 * Math.sqrt(1 - (b / 14.5) ** 2)); for (let a = -w; a <= w; a++) p(a, b, b === 3 || b === 5 ? '#f6efe0' : a < -w + 3 ? '#6f9fc4' : a > w - 5 ? '#2f5f8c' : '#4a80ac'); } for (let a = -8; a <= 8; a++) p(a, 13, '#2f5f8c'); el(20, 5, 0, (a, b) => (a / 18.4) ** 2 + (b / 4.2) ** 2 > 1 ? '#dfe9f0' : '#2f5f8c');
      el(17, 6, -3, (a, b) => X.hash(a + 50, b + 20) > .8 ? '#e8dfca' : b > 3 ? '#efe6d2' : '#fffdf4'); el(11, 4, -6, (a, b) => (a + b * 2 + 40) % 13 === 0 && Math.abs(a) > 8 ? '#e0a860' : '#ffffff'); el(5, 2, -7, (a, b) => a < -1 && b < 0 ? '#ffe08a' : b > 0 ? '#ee9a2c' : '#f9b93e'); [[-13, -4], [-11, -1], [9, -1], [13, -4], [3, 1], [-4, 1]].forEach(([a, b]) => { p(a, b, '#5fa04a'); p(a + 1, b, '#86c068'); });
      for (let i = 0; i < 26; i++) { p(12 + i * .5, -13 + i * .32 - 2, '#a8643a'); p(14 + i * .5, -14 + i * .32 - 2, '#c47c48'); }   // 筷子架在碗上
      [[-9, 0], [0, 1], [8, 0]].forEach(([a, k]) => { for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(cx + (a + [0, 1, 1, 0, -1, -1, 0, 1, 1][(i + k * 3) % 9]) * z, cy + (-13 - i) * z, z, z); } });
      const b = bust(C), z3 = 6; rim(g, b, 44, 800, z3, 9, '#fffaf0'); dots(g, b, 44, 800, z3); if (!C.h.who) ask(g, 44 + 32 * z3, 800 + 26 * z3, 130); g.fillStyle = '#b5562a'; g.fillRect(60, 1150, 352, 56); font(g, 36, 700, SA); g.fillStyle = '#fff3d8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.h.who ? '本期試吃員：島主' : '試吃員：不肯說', 236, 1179);
      const pa = '#fffaf0'; block(g, L[1], { x: 44, y: 344, w: 370, n: 46, min: 38, rows: 3, c: '#7a3a1c', bg: pa, sbg: pa, gap: 4 }); block(g, L[2], { x: W - 44, y: 1000, w: 540, n: 44, min: 38, rows: 2, c: '#7a3a1c', a: 'right', bg: pa, sbg: pa, gap: 4 });
      g.fillStyle = '#b5562a'; g.fillRect(0, 1218, W, H - 1218); block(g, L[0], { x: 44, y: 1236, w: 706, sr: 1, n: 82, min: 50, f: SE, rows: 1, c: '#fff3d8', sn: 40, sb: 600, sc: '#ffffff', lh: 1.2 }); barcode(g, mag, no); },
    // 財經：灰綠底、格線、一條很認真的走勢圖，內容是島主幾點起床；島主半身照
    money(g, C) {
      const { L, mag, no, date } = C; g.fillStyle = '#e4ebe4'; g.fillRect(0, 0, W, H); g.fillStyle = '#17453b'; g.fillRect(0, 0, 420, H); font(g, 196, 700, SE); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e9c869'; g.fillText('算', 210, 140); g.fillText('了', 210, 340); font(g, 36, 500, SA); g.fillStyle = '#dfe9e2'; const sb = wrap(g, mag.sub, 370); sb.forEach((t, i) => g.fillText(t, 210, 486 + i * 46)); [`第 ${no} 期`, date, `定價：${mag.price}`].forEach((t, i) => g.fillText(t, 210, 502 + sb.length * 46 + i * 46));
      const x0 = 480, y0 = 90, w = 540, h = 316; g.strokeStyle = '#b8c8bc'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(x0, y0 + h * i / 4); g.lineTo(x0 + w, y0 + h * i / 4); g.stroke(); } const V = [.82, .7, .76, .52, .6, .3, .07]; font(g, 36, 500, SA); g.fillStyle = '#4a6256'; g.textAlign = 'center'; '一二三四五六日'.split('').forEach((c, i) => g.fillText(c, x0 + 72 + i * 73, y0 + h + 32)); g.textAlign = 'left'; font(g, 42, 700, SA); g.fillStyle = '#17453b'; g.fillText('走勢圖：島主幾點起床', x0, y0 - 34); font(g, 36, 500, SA); g.fillStyle = '#4a6256'; g.textBaseline = 'bottom'; g.fillText('中午', x0 + 4, y0 + h * .02 + 38); g.fillText('早上', x0 + 4, y0 + h - 2);
      g.strokeStyle = '#d0602f'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); V.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x0 + 72 + i * 73, y0 + h * v)); g.stroke(); V.forEach((v, i) => { g.fillStyle = i === 6 ? '#d0602f' : '#fff'; g.beginPath(); g.arc(x0 + 72 + i * 73, y0 + h * v, 11, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); });
      const b = bust(C), z = 9; g.save(); g.beginPath(); g.rect(420, 500, W - 420, 540); g.clip(); g.fillStyle = '#cbd8cd'; g.beginPath(); g.arc(750, 850, 290, 0, 7); g.fill(); dots(g, b, 750 - 32 * z, 1040 - 64 * z, z); g.restore(); if (!C.h.who) ask(g, 750, 1040 - 38 * z, 210);
      block(g, L[1], { x: 36, y: 744, w: 356, sr: 3, n: 44, rows: 3, c: '#e9c869', sc: '#ffffff' }); 
      g.fillStyle = '#e9c869'; g.fillRect(0, 1040, W, 236); block(g, L[0], { x: 44, y: 1054, w: 992, w2: 700, sr: 1, n: 96, min: 66, f: SE, rows: 1, c: '#17453b', fat: 3, sn: 46, sb: 700 });
      g.fillStyle = '#17453b'; g.fillRect(0, 1276, W, H - 1276); block(g, L[2], { x: 44, y: 1300, w: 700, sr: 1, n: 44, rows: 1, c: '#e9c869', sc: '#ffffff', gap: 2 }); barcode(g, mag, no); },
  };

  // 家裡的一景：家具最多的那一間（都沒有就客廳、帳篷），白天的樣子。借一隻寵物的代號只是要拿到座標，不會畫出來
  function shot(S) { let best = null, n = -1; X.floorsOf(S).forEach((f, fi) => f.rooms.forEach(q => { const c = X.placedIn(S, q.id).length; if (c > n) { n = c; best = [fi, q]; } })); const [fi, q] = best, cv = document.createElement('canvas'), o = root.XiaodaoIso.render(S, fi, q.id, { canvas: cv, z: 1, night: false, staff: 'anim', pets: [{ id: 'weekly', key: 'pc1', room: q.id }] }), [x, y] = o.staffAnim.iso(q.w / 2, q.h / 2, 8), G = root.XiaodaoStaff.walkGrid(S, q, fi), ok = (a, b) => a < q.w && b < q.h && G.free(a, b), L = [], p = cv.getContext('2d').getImageData(1, 1, 1, 1).data; for (let b = 0; b < q.h; b++) for (let a = 0; a < q.w; a++) if (ok(a, b)) L.push([Math.hypot(a + .5 - q.w / 2, b + .5 - q.h / 2) + [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]].reduce((n, [u, v]) => n + (a + u < q.w && b + v < q.h && !ok(a + u, b + v) ? 2 : 0), 0), a, b]); L.sort((a, b) => a[0] - b[0]); const at = L[0] || [0, q.w / 2 - .5, q.h / 2 - .5]; return { cv, x, y, sit: o.staffAnim.iso(at[1] + .5, at[2] + .5, 0).map(Math.round), bg: p[3] ? `rgb(${p[0]},${p[1]},${p[2]})` : '#e6ddd0' }; }
  // 畫一張：ctx 自己給；i 第幾本
  function draw(cv, i, C0) { const mag = MAGS[i], C = Object.assign({}, C0, { mag, L: C0.lines[mag.k] }); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; DRAW[mag.k](g, C); return cv; }
  function ready(h) {   // 這一期的東西先算好
    const now = h.now(), F = facts(h), week = weekOf(now), c = codeN(h.code), [y, m, d] = monday(now); F.turn = week + c; const lines = Object.fromEntries(MAGS.map(q => [q.k, pick(q.k, F, week, h.code)])), sp = { c2: F.cats, c3: F.dogs, c4: F.rabbits }[lines.pet[0].id]; F.star = F.pets.length ? one(sp || F.pets, F) : null;   // 大標在講誰，封面就坐誰
    return { h, F, c, no: issueOf(now), date: `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`, room: shot(h.S), lines }; }
  const words = C => MAGS.map(q => q.n + q.sub + q.price + q.bar).concat(Object.values(C.lines).flat().map(l => l.t + l.s)).join('') + '第期定價本人沒說話是誰不知道（還沒來）試吃員：島主不肯走勢圖幾點起床中午早上一二三四五六日？0123456789.・';
  const fonts = C => { if (!document.fonts || !document.fonts.load) return Promise.resolve(); const t = words(C); return Promise.race([Promise.all([[300, SE], [400, SE], [500, SE], [600, SE], [700, SE], [500, SA], [700, SA]].map(([w, f]) => document.fonts.load(`${w} 40px ${f}`, t))).catch(() => 0), new Promise(ok => setTimeout(ok, 6000))]); };

  // ================= 畫面 =================
  let U = null;
  function css() {
    if (document.getElementById('wkCss')) return; const s = document.createElement('style'); s.id = 'wkCss'; const A = "'Noto Sans TC',sans-serif", E = "'Noto Serif TC',serif";
    s.textContent = `
#weekly{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;background:#2c241e;color:#efe4cf;font-family:${A};-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;padding:calc(6px + env(safe-area-inset-top)) 0 calc(12px + env(safe-area-inset-bottom))}
#weekly *{box-sizing:border-box}
#weekly button{font-family:${A};touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}
#weekly .wb{position:relative;display:flex;align-items:center;justify-content:space-between;padding:0 12px;min-height:44px}
#weekly .wb b{position:absolute;left:0;right:0;text-align:center;pointer-events:none;padding-left:.3em;font:500 16px ${E};letter-spacing:.3em;color:#f3ead8}
#weekly .wx{min-width:76px;min-height:44px;border:1px solid rgba(239,228,207,.35);border-radius:999px;background:transparent;color:#efe4cf;font-size:12.5px;letter-spacing:.08em}
#weekly .wn{font-size:12.5px;letter-spacing:.06em;color:#c9b9a0}
#weekly .wr{flex:1 1 auto;min-height:0;display:flex;align-items:center;gap:14px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;touch-action:pan-x;padding:10px 0}
#weekly .wr::-webkit-scrollbar{display:none}
#weekly .wc{flex:none;scroll-snap-align:center;background:#4a4038;box-shadow:0 10px 30px rgba(0,0,0,.45)}
#weekly .wc canvas{display:block;width:100%;height:100%}
#weekly .wt{margin:0;text-align:center;font:500 16px ${E};letter-spacing:.12em;color:#f3ead8}
#weekly .wd{display:flex;justify-content:center;padding:0 0 4px}
#weekly .wd button{width:32px;height:44px;border:0;background:transparent;padding:0;display:flex;align-items:center;justify-content:center}
#weekly .wd i{width:9px;height:9px;border-radius:50%;background:rgba(239,228,207,.3)}
#weekly .wd .on i{background:#efe4cf}
#weekly .ws{display:block;width:calc(100% - 28px);max-width:420px;margin:0 auto;min-height:48px;border:0;background:#efe4cf;color:#2c241e;font-size:14px;letter-spacing:.16em}
#weekly .ws:disabled{opacity:.5}`; document.head.appendChild(s);
  }
  async function open(host) {
    if (U) return; css(); const C = ready(host), box = document.createElement('div'), S9 = root.SaveImg; let at = (C.no + C.c) % 6, off = false; const done = new Set();
    box.id = 'weekly'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '島主週刊');
    box.innerHTML = `<div class="wb"><button type="button" class="wx">← 不看了</button><b>島主週刊</b><span class="wn">第 ${C.no} 期</span></div><div class="wr">${MAGS.map(q => `<div class="wc"><canvas role="img" aria-label="${q.n}的封面"></canvas></div>`).join('')}</div><p class="wt" aria-live="polite"></p><div class="wd">${MAGS.map((q, i) => `<button type="button" data-i="${i}" aria-label="${q.n}"><i></i></button>`).join('')}</div><button type="button" class="ws">${!S9 || S9.inApp ? '存這張封面' : navigator.canShare ? '分享這張封面' : '下載這張封面'}</button>`;
    document.body.appendChild(box); const $ = q => box.querySelector(q), R = $('.wr'), K = [...box.querySelectorAll('.wc')], cvs = K.map(k => k.firstChild);
    const size = () => { const h = Math.max(200, R.clientHeight - 20), w = Math.min(h * W / H, R.clientWidth - 56), side = Math.max(0, (R.clientWidth - w) / 2); K.forEach((k, i) => { k.style.width = w + 'px'; k.style.height = w * H / W + 'px'; k.style.marginLeft = i ? 0 : side + 'px'; k.style.marginRight = i < 5 ? 0 : side + 'px'; }); };
    const paint = i => { if (i < 0 || i > 5 || done.has(i) || off || !U.font) return; done.add(i); draw(cvs[i], i, C); };
    const mark = () => { $('.wt').textContent = `《${MAGS[at].n}》`; box.querySelectorAll('.wd button').forEach((b, i) => { b.classList.toggle('on', i === at); b.setAttribute('aria-current', i === at); }); paint(at); setTimeout(() => { paint(at + 1); paint(at - 1); }, 60); };
    const go = (i, smooth) => { const k = K[i]; R.scrollTo({ left: k.offsetLeft - (R.clientWidth - k.offsetWidth) / 2, behavior: smooth && !host.calm ? 'smooth' : 'auto' }); };
    R.addEventListener('scroll', () => { const m = R.scrollLeft + R.clientWidth / 2; let b = 0, d = 1e9; K.forEach((k, i) => { const q = Math.abs(k.offsetLeft + k.offsetWidth / 2 - m); if (q < d) { d = q; b = i; } }); if (b !== at) { at = b; mark(); } }, { passive: true });
    box.querySelectorAll('.wd button').forEach(b => { b.onclick = () => go(+b.dataset.i, true); }); box.addEventListener('contextmenu', e => { if (!e.target.closest('#saveimg')) e.preventDefault(); });
    $('.ws').onclick = async () => { const b = $('.ws'), i = at; b.disabled = true; try { paint(i); const blob = await new Promise(ok => cvs[i].toBlob(ok, 'image/png')); await S9.save(new File([blob], `dongbuli-weekly-${C.no}-${MAGS[i].k}.png`, { type: 'image/png' }), { title: `《${MAGS[i].n}》第 ${C.no} 期`, text: C.lines[MAGS[i].k][0].t }); } catch (e) { host.toast('印刷廠卡紙了，再按一次'); } b.disabled = false; };
    const ro = new ResizeObserver(() => { const i = at; size(); go(i); }), key = e => { if (document.getElementById('saveimg')) return; if (e.key === 'Escape') { e.preventDefault(); leave(); } else if (e.key === 'ArrowRight' && at < 5) go(at + 1, true); else if (e.key === 'ArrowLeft' && at > 0) go(at - 1, true); };
    const shut = () => { if (off) return; off = true; ro.disconnect(); removeEventListener('keydown', key); box.remove(); U = null; host.closed(); };
    const leave = () => { if (off) return; history.back(); setTimeout(shut, 600); };   // 有的 App 內瀏覽器不會通知返回：0.6 秒後自己關
    $('.wx').onclick = leave; addEventListener('keydown', key); history.pushState({ weekly: 1 }, '');
    U = { font: false, back: () => { const si = document.getElementById('saveimg'); if (si) { si.remove(); history.pushState({ weekly: 1 }, ''); return; } shut(); }, C, go: i => go(i), cvs, paint };
    size(); go(at); ro.observe(R); $('.wt').textContent = '印刷中…'; await fonts(C); if (off) return; U.font = true; go(at); mark();
  }
  root.XiaodaoWeekly = { open, LINES, MAGS, facts, pick, ready, draw, fonts, issueOf, weekOf, log(v) { LOG = v; }, back(e) { if (U) U.back(e); }, get on() { return !!U; }, get test() { return U; } };
})(typeof window !== 'undefined' ? window : globalThis);
