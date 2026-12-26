// 自己的小人：走到哪、什麼時候做什麼、被點了講什麼、睡覺穿什麼（2026-12-24，接在 xiaodao.html 的 meOpt()，開關 MIRROR_ON）。畫法在 xiaodao-avatar.js 的 pose()
//   上半：只決定「接下來做什麼」（next、tap、line、sleepWear），不管位子
//   下半：走過去再做（walker、tick、frameOf、talk），跟雇員、寵物共用同一張格子圖（XiaodaoStaff.walkGrid）和同一張「誰站在哪一格」的表（group），彼此不疊
//   說明在 docs/pages/xiaodao.md「小人照鏡子」
(function (root) {
  const X = root.XiaodaoRules || {};
  const MIN = 60e3, HOUR = 3600e3;
  const SAY = {
    wave: ['你好，我就是你，|只是比較閒', '頭髮今天很聽話。難得', '我剛剛是要去拿什麼', '繞了一圈，家裡沒有變大', '這件很貴，坐下來要小心'],   // 自己家、走路或站著。頭髮那句：戴帽子、布偶裝、麋鹿睡衣跳過；很貴那句：身上有 $20,000 以上的衣服才講
    guest: ['我沒有在等你，|只是剛好站在這裡', '你來得剛好，我剛換好衣服', '你是來看我，還是來看家具'],   // 朋友來作客、走路或站著
    tea: ['這杯是早上泡的。現在幾點了', '很燙。可是已經喝下去了'],
    phone: ['再滑一下就好。這句是一小時前說的', '在看別人的島，看完有點累'],
    pet: ['牠沒有過來，是我過去的', '手上都是毛，等一下要裝沒事'],
    'cat:rub': ['牠自己靠過來的，|這算簽收', '手先放著，|其他的牠會處理'],   // 摸貓（2026-12-25），看牠那天的反應：蹭手、翻肚子、走開
    'cat:belly': ['肚子是陷阱，|我每次都走進去', '前兩下免費，|第三下要問牠'],
    'cat:off': ['牠不是走掉，|是去那邊坐', '摸到了一秒，|今天算有摸到'],
    water: ['我對它很好，它不一定知道', '有澆就有交代，活不活看它'],
    sleep: ['……房租……收到了……', '……不要再搬家了……'],
    bed9: ['……大王，過去一點……'],   // 睡浣熊大王那張床：先講這句，再輪一般的夢話
    stretch: ['剛剛那一聲是骨頭，不是地板', '今天的運動做完了'],
    yawn: ['我沒有睏，只是嘴巴想開', '說好今天要早睡，每天都這樣說'],
  };
  // ---------- 作客（2026-12-25，開關 VISITME_ON）：自己去朋友家，被點到講的話。| 是先從這裡換行 ----------
  const GUEST = {
    here: ['我來坐一下。|坐多久還沒決定', '我看完就回去。|看得比較慢而已', '別人家的地板，|走起來比較客氣', '在別人家，|手不知道要放哪裡'],   // 島主在旁邊、走路或站著
    alone: ['有人在嗎。|沒有的話我小聲一點', '主人好像還沒照過鏡子，|所以看不到人', '我有敲門。|是門自己沒有回答', '那我自己招待自己'],   // 島主沒照過鏡子
    away: ['主人在別間，我先自己看', '這間沒有人，|我走路突然很有禮貌', '這一間，|我剛剛好像來過'],   // 島主在別間
    quiet: ['（小聲）主人在睡，|我看一下就走', '（小聲）我走路沒有聲音，|是地板有', '（小聲）這個時間來作客，|是我不對'],   // 島主在睡
    tea: ['別人家的茶，|喝完不用洗杯子', '本來只要坐一下，|茶又滿了', '第三杯了，不好意思講'],
    phone: ['在查最後一班船。|還早，再坐一下', '跟家裡說會晚一點。|家裡沒有人', '想問 Wi-Fi 密碼，|又覺得太快了'],
    pet: ['是牠先看我的，|我才過來', '想帶回去。|用想的而已', '摸一下就好。|這是第四下'],
    look: ['這個我家也想要一個', '我只看，沒有摸。|剛剛那下不算', '看得出來有在整理。|我家是看不出來的'],   // 看家具
    win: ['在找我家是哪一座島。|每一座都很像', '別人家的海，|看起來比較藍', '船還在，|那我再待一下'],   // 看窗外
    stretch: ['在別人家伸懶腰，|只敢伸一半', '坐太久了，|椅子都認得我了', '伸完了。|可以再坐一下'],
    yawn: ['這裡太舒服了，|眼皮先躺下了', '剛剛那個是深呼吸', '這個哈欠忍很久了，|還是被看到'],
    wave: ['我來坐一下。|坐多久還沒決定'],
  };
  // 兩個人一問一答：h 島主、g 客人。都是朋友之間的廢話
  const TALKS = {
    kotaHi: [[['h', '門沒鎖，自己進來'], ['g', '你不站起來一下'], ['h', '我有把頭轉過來']]], get kota() { return root.XiaodaoKotatsu ? root.XiaodaoKotatsu.DUO : this.chat; },   // 被爐（2026-12-26）
    greet: [[['h', '我沒有在等你，|只是剛好站在這裡'], ['g', '我也沒有專程來，|是船剛好開到這裡']], [['h', '你來得剛好，我剛換好衣服'], ['g', '我也換了三套，|最後穿回第一套']], [['h', '你是來看我，還是來看家具'], ['g', '都看。先看家具']]],   // 島主這三句是原本就有的
    chat: [
      [['g', '我有帶伴手禮來'], ['h', '東西呢'], ['g', '船開太久，我在路上吃完了'], ['h', '沒關係，心意有到']],
      [['g', '打掃很累吧'], ['h', '不累，|有人要來我才掃'], ['g', '所以是剛剛掃的'], ['h', '三分鐘前']],
      [['h', '你這件很好看'], ['g', '哪裡好看'], ['h', '……顏色'], ['g', '你想了很久']],
      [['g', '你平常在家都做什麼'], ['h', '從這邊走到那邊'], ['g', '然後呢'], ['h', '再走回來']],
      [['g', '下次換你來我家坐'], ['h', '你家有椅子嗎'], ['g', '有地板'], ['h', '那我自己帶椅子去']],
    ],
    tea: [
      [['g', '這是什麼茶'], ['h', '熱的'], ['g', '喝得出來']],
      [['h', '平常都是我一個人坐'], ['g', '那這個位子平常放什麼'], ['h', '洗好還沒摺的衣服']],
      [['h', '沒有話講的時候，|喝茶就好'], ['g', '那我再來一杯'], ['h', '……你也沒有話講啊']],
    ],
    win: [[['g', '你家窗外看得到海'], ['h', '我家四面都是海'], ['g', '也對，這裡是島']], [['g', '你在看什麼'], ['h', '看船有沒有把你忘記'], ['g', '忘記就算了，我再坐一下']], [['h', '這個窗戶我每天都看'], ['g', '有什麼變化嗎'], ['h', '海還在']]],
    furn: [[['g', '這個放這裡剛剛好'], ['h', '搬了七次才剛剛好']], [['g', '這個很貴吧'], ['h', '價錢我忘了，|錢包還記得']], [['g', '這個是做什麼用的'], ['h', '讓客人問的']]],
    // 客人摸寵物：看牠那次的反應講（xiaodao-mood.js 的 touch）。rub 蹭手、belly 翻肚子、off 走開、paw 搭手、butt 屁股對人
    'pet:rub': [[['h', '牠好像喜歡你'], ['g', '牠喜歡的是|我蹲得夠低']]],
    'pet:belly': [[['h', '牠的肚子只給摸兩下'], ['g', '你怎麼不早講']]],
    'pet:off': [[['h', '牠平常不太理人'], ['g', '牠現在也沒有理我']]],
    'pet:paw': [[['g', '牠會握手嗎'], ['h', '你的手已經在牠手上了']]],
    'pet:butt': [[['g', '牠怎麼背對我'], ['h', '牠對我也是這樣']]],
  };
  // ---------- 過年（2026-12-25，跟著 NEWYEAR_ON、MIRROR_ON）：pre 初一以前（準備過年）、new 初一到初五（拜年）、post 初六到元宵（收假）。| 是先從這裡換行 ----------
  const CNY = {
    own: {   // 自己家，點自己
      pre: ['春聯貼好了。|有沒有正，不敢退後看', '大掃除做完了。|東西都在櫃子裡，先不要開', '年菜的菜單想好了，|就是火鍋', '年貨買太多了，|只好先吃一點'],
      new: ['新年快樂。|練了一整年，就會這一句', '恭喜恭喜。|鏡頭前面的你也是', '過年不能掃地，|剛好', '初一就吃飽了，|後面幾天是加場'],
      post: ['年過完了。|身體有回來，心還在路上', '冰箱裡的年菜|說要陪我到元宵', '春聯還沒拆，|所以還算過年', '收假了，|先從坐著開始'],
    },
    here: {   // 作客，點自己（主人在旁邊）
      pre: ['來看看有什麼要幫忙。|先從試吃開始', '提早來，|才不會跟大家一起遲到', '年貨都買好了，|買了三次才買齊'],
      new: ['我來拜年。|坐下來就不走了', '瓜子說好只吃一顆，|一顆接一顆', '新年第一次作客，|襪子有挑過'],
      post: ['我來還保鮮盒。|裡面又裝了一點', '年過完了才來，|這叫不用排隊', '假收好了，|放在哪裡忘記了'],
    },
    alone: {   // 作客，主人沒照過鏡子
      pre: ['快過年了，|大家都去買菜了吧', '門口比我還會打扮，|看得出來要過年了', '提早來拜年，|早到沒有人在'],
      new: ['新年快樂。|對著空房間也要拜', '有人在嗎。|我來拜年，順便坐一下', '主人好像也去拜年了，|可能在我家'],
      post: ['大概去上班了吧。|我也應該要去', '來晚了，|年已經先走了', '這裡很安靜，|年真的過完了'],
    },
  };
  const CNYTALK = {   // 兩個人作揖拜年，一人一句：h 島主、g 客人
    'greet:pre': [[['h', '你來得正好，|幫我看春聯正不正'], ['g', '春聯是正的，|門也是，是我站歪了']], [['h', '我在大掃除，你先坐'], ['g', '要幫忙嗎'], ['h', '要。|你先不要動']], [['g', '提早來跟你說新年快樂'], ['h', '那過年還來嗎'], ['g', '來，今天是彩排']]],
    'greet:new': [[['g', '新年快樂，萬事如意'], ['h', '新年快樂。|茶在桌上，瓜子在路上']], [['h', '恭喜恭喜，|今年有什麼新計畫'], ['g', '把去年的做完']], [['g', '恭喜恭喜，|祝你今年到哪裡都有位子'], ['h', '那我先坐了']]],
    'greet:post': [[['h', '年過完了，你怎麼來了'], ['g', '我來確認|是不是真的過完了']], [['g', '你開工了嗎'], ['h', '人有到'], ['g', '那就算有']], [['h', '年菜還有，幫忙吃一點'], ['g', '我家也有，|我就是來躲年菜的']]],
    'chat:new': [[['g', '長輩問我最近在忙什麼'], ['h', '你怎麼回'], ['g', '說在忙著拜年'], ['h', '現在是真的了']], [['h', '長輩說這裡都沒有變'], ['g', '那很好啊'], ['h', '去年的春聯也還在']], [['g', '你除夕守歲到幾點'], ['h', '九點'], ['g', '那是早睡'], ['h', '我守得很快']]],
  };
  const cnyOf = d => d == null ? '' : d < 0 ? 'pre' : d <= 4 ? 'new' : 'post', gongDay = d => d != null && d >= -1 && d <= 4;   // d：過年第幾天（初一 0、除夕 -1），不在檔期 null。除夕到初五用作揖代替揮手
  const HI = a => a === 'wave' || a === 'gong';
  const cnyDay = now => { const y = X.cnyYear ? X.cnyYear(now) : 0; if (!y) return null; let n = 0; while (n < 31 && X.cnyYear(now - (n + 1) * 24 * HOUR) === y) n++; return n - 15; };   // 今天是過年第幾天（跟 xiaodao-newyear.js 的 dayOf 同一個算法；屋裡不用等那支檔載好）
  Object.assign(TALKS, CNYTALK);
  const SLEEP = { from: 23, to: 7, linger: 1 * MIN, mirror: 30 * MIN };   // 23 點～隔天 7 點；進門至少醒著 1 分鐘；照完鏡子 30 分鐘內不睡
  const PAJAMA = ['home1', 'home2', 'pj1', 'pj2', 'pj3', 'pj4', 'pj5', 'pj6', 'pj7', 'pj8', 'pj9', 'pj10'];   // 格紋睡衣、浴袍、睡衣和居家服十套（小人還沒畫的就跳過）
  const hourOf = now => (now / HOUR + 8) % 24, dayOf = now => Math.floor((now / HOUR + 8) / 24);   // 台灣時間
  const enter = (now, mirrorAt = -Infinity) => ({ enterAt: now, mirrorAt, hi: false, act: '', bed: null, yawnAt: -Infinity, sleepy: false, sitAt: null, petAt: {}, watered: {}, n: {}, woke: false });
  const isNight = now => { const h = hourOf(now); return h >= SLEEP.from || h < SLEEP.to; };
  const canSleep = (w, env) => isNight(env.now) && !!(env.beds || []).length && env.now - w.enterAt >= SLEEP.linger && env.now - w.mirrorAt >= SLEEP.mirror;

  // 睡覺穿什麼：有睡衣就換睡衣（身上本來就穿睡衣就不用換），沒有就穿家裡那套；只是畫出來這樣，存檔裡穿的那身不動，起床自己換回來
  function sleepWear(items, wear, drawn = (root.XiaodaoAvatar || {}).CLOTHES || PAJAMA) {
    const set = Array.isArray(wear) ? wear : wear && wear.set; if (set && PAJAMA.includes(set[0]) && drawn.includes(set[0])) return { set };
    for (const k of PAJAMA) { const t = drawn.includes(k) && (items || []).find(q => q.key === k && !(q.qty <= 0)); if (t) return { set: [k, t.c | 0] }; } return {};
  }

  function next(w, env, rnd = Math.random) {
    const { now } = env, h = hourOf(now), pick = L => L[Math.min(L.length - 1, Math.floor(rnd() * L.length))], go = o => { w.act = o.act; w.sitAt = o.sit ? w.sitAt == null ? now : w.sitAt : null; return o; };
    // 睡著的：睡到早上，或照了鏡子就起床；起床一定先伸懶腰
    if (w.act === 'sleep') { if (canSleep(w, env)) return go({ act: 'sleep', to: w.bed, secs: 60, wear: sleepWear(env.items, env.wear) }); w.bed = null; w.sleepy = false; return go({ act: 'stretch', secs: 2.5 }); }
    if (!w.hi) { w.hi = true; return go({ act: gongDay(env.cny) ? 'gong' : 'wave', secs: gongDay(env.cny) ? 2.2 : 1.7, say: env.visit ? line(w, 'guest', env) : undefined }); }   // 進門一定先醒著揮手
    // 該睡了：先打一個哈欠，再走到床邊躺下
    if (canSleep(w, env)) { if (!w.sleepy) { w.sleepy = true; w.yawnAt = now; return go({ act: 'yawn', secs: 2.5 }); } w.bed = pick(env.beds); return go({ act: 'sleep', to: w.bed, secs: 60, wear: sleepWear(env.items, env.wear) }); }
    w.sleepy = false;
    if (w.act === 'tea' || w.act === 'phone' && w.sitAt != null) {   // 坐著：40～90 秒，喝茶、滑手機輪流；坐超過一分鐘，站起來一半的機會伸懶腰
      const sat = now - w.sitAt; if (sat < 40e3 + rnd() * 50e3) return go(w.act === 'tea' || h < 6 || h >= 22 ? { act: 'phone', sit: 1, secs: 14 } : { act: 'tea', sit: 1, secs: 15.4 });
      if (sat > MIN && rnd() < .5) return go({ act: 'stretch', secs: 2.5 }); return go({ act: '', secs: 6 + rnd() * 6 }); }
    let r = rnd(); const hit = p => { const y = r < p; r -= p; return y; };
    const pets = (env.pets || []).filter(p => now - (w.petAt[p.id] || -Infinity) > 90e3), dry = h >= 6 && h < 18 ? (env.plants || []).filter(p => w.watered[p.id] !== dayOf(now)) : [];
    if (gongDay(env.cny) && now - (w.gongAt || 0) > 70e3 && hit(.14)) { w.gongAt = now; return go({ act: 'gong', secs: 2.2 }); }   // 過年：偶爾對著鏡頭拜一次
    if (pets.length && hit(.25)) { const p = pick(pets); w.petAt[p.id] = now; return go({ act: 'pet', to: p, secs: 6.8 }); }
    if (dry.length && hit(.12)) { const p = pick(dry); w.watered[p.id] = dayOf(now); return go({ act: 'water', to: p, secs: 3.9 }); }
    if ((env.seats || []).length && hit(.2)) return go({ act: h >= 6 && h < 22 ? 'tea' : 'phone', sit: 1, to: pick(env.seats), secs: 15.4 });
    if (hit(.08)) return go({ act: 'phone', secs: 5.7 + (rnd() < .5 ? 2.8 : 0) });
    if ((h >= 21 || h < SLEEP.to) && now - w.yawnAt > 40e3 && hit(.15)) { w.yawnAt = now; return go({ act: 'yawn', secs: 2.5 }); }
    return go({ act: '', secs: 3 + rnd() * 5 });
  }
  // 身上的衣服：最貴的一件多少、頭髮看不看得到
  const RICH = 20000, HAT = ['fit5', 'fit9', 'xmasc3'];   // 自己帶帽子的衣服：鴨舌帽、草帽、麋鹿連身睡衣
  const wearKeys = wear => { const w = Array.isArray(wear) ? { set: wear } : wear || {}; return ['set', 'up', 'low'].map(k => w[k] && w[k][0]).filter(Boolean); };
  const rich = wear => wearKeys(wear).some(k => { const C = X.CLOTH || {}, f = C[k] || C[k.replace(/[bf]$/, '')]; return f && f.price >= RICH; });
  const hatted = (who, wear) => { const h = who && who.acc && who.acc.hat, off = h && h[0] === 'off'; return !!(h && !off && h[0] !== 'hat7') || wearKeys(wear).some(k => (!off && HAT.includes(k)) || /^plush/.test(k)); };   // ['off']＝把衣服附的帽子拿下來了
  const linesOf = (k, env = {}) => { const p = cnyOf(env.cny), L = lines0(k, env), C = p && (env.guest ? CNY[k] : k === 'wave' || k === 'guest' ? CNY.own : null); return C ? C[p].filter(t => env.cny !== 4 || !t.startsWith('過年不能掃地')).concat(L) : L; };   // 過年檔期：應景的先講，再輪平常的
  const lines0 = (k, env = {}) => env.guest ? GUEST[k] : k !== 'wave' ? SAY[k] : SAY.wave.filter((_, i) => !(i === 1 && hatted(env.who, env.wear)) && !(i === 4 && !rich(env.wear)));
  // 穿打工制服（2026-12-26，規則檔 uniform: 1）：站著被點到，跟平常的話一句隔一句。只在自己家講
  const JOBSAY = {
    job1: ['眼睛閉一下，|水要來了', '泡泡還沒沖掉，|先不要站起來'], job2: ['蛋要半熟還是全熟？|老闆說都會熟', '這支鏟子是借的。|老闆還不知道'], job3: ['枕頭拍兩下就膨了。|第三下會破', '床底下有拖鞋，|兩隻不同雙'],
    job4: ['葉子很大一叢。|拔起來，泥巴比蘿蔔多', '指甲裡有泥巴。|去年的'], job5: ['這塊歪了，不能賣。|我先吃', '草莓要放正中間。|手抖就說是新款'], job6: ['左邊叫左舷，|右邊我再查一下', '蘿蔔撈起來了。|有一根是海草'],
    job7: ['今天挖到兩顆石頭。|有一顆是昨天那顆', '頭低一點，|上面是二十六樓'], job8: ['書是照高矮排的，|找字的要等一下', '疊到第九本就好，|第十本會有事'], job9: ['這條線往上走了。|喔，是螢幕歪了', '領帶不能打太緊，|看盤的時候要呼吸'],
    job10: ['魚都游過來了，|以為我是飼料', '水剛換好。|魚看起來沒有發現'],
    // 晚宴・走紅毯（2026-12-26，規則檔 gala: 1）
    ga1: ['拉鍊在背後，手搆不到。|剛剛請外送員幫忙', '披的那一邊比較重。|走久了會一直往左邊偏'], ga2: ['亮片掉在沙發上。|坐過的人現在都很亮', '我在找拖鞋。|裙子太窄，還沒找到第二間'], ga3: ['剛剛打了一個噴嚏。|羽毛還在飄', '裙子裡面是短褲。|還有一雙藍白拖'],
    ga4: ['肩膀可以放兩杯飲料。|左邊那杯是你的', '穿這件開冰箱，|剩菜都坐正了'], ga5: ['後面那一片夾到門了。|門外的人說很好看', '有口袋。|裡面是昨天的衛生紙'], ga6: ['等一下要去倒垃圾。|垃圾車的音樂跟這件很配', '領結是用夾的。|不要跟別人講'],
    ga7: ['站在窗戶旁邊，|對面以為我在打信號', '停電那天，|大家都站在我旁邊'], ga8: ['低頭只看得到蝴蝶結。|不確定今天有沒有穿鞋', '房東問我窗簾去哪了。|我說我也在找'], ga9: ['斗篷裡面有七個口袋。|鑰匙不在裡面', '剛剛轉身太帥，|把花瓶掃下去了'],
    ga10: ['這朵花是阿嬤繡的。|她說下一朵要收錢', '腰帶綁太緊了。|宵夜只能站著吃'],
    // 睡衣和居家服（2026-12-26，規則檔 pajama: 1）
    pj1: ['靠著枕頭會一直往下溜。|剛剛醒來在床尾', '領子燙過了。|等一下要去刷牙'], pj2: ['毛線勾到抽屜了。|我和抽屜先這樣坐一下', '標籤上寫要平放晾乾。|家裡平的地方都有東西'], pj3: ['這件是社長印多的。|他家還有十一件', '圖案洗到剩一半。|以前還看得到山頂'],
    pj4: ['洗一次要晾四天。|這四天我很冷', '吃洋芋片以前先脫掉。|上次撿了一個禮拜'], pj5: ['上下都是格子。|剛剛有人想在我背上下棋', '這件很像要去砍柴。|我去切水果'], pj6: ['這個結打得很好。|所以現在解不開', '穿這件泡茶，朋友都坐得很正。|我還沒說是茶包'],
    pj7: ['帽子拉起來就是下班。|找我請明天', '口袋裡面也是毛的。|手放進去，碗就沒有人洗了'], pj8: ['水是剛燒好的，|枸杞是昨天的', '襪子拉到這裡。|裡面還有一雙'], pj9: ['這塊是早餐，這塊是晚餐。|中間那塊看不出來', '有人約我出門。|我說我已經換好睡衣了'],
    pj10: ['要拿茶，要拿手機。|手只能出來一隻', '去開冰箱，毯子卡在門縫。|冰箱也沒有東西'] };
  const jobOf = wear => { const w = Array.isArray(wear) ? { set: wear } : wear || {}; return w.set && JOBSAY[w.set[0]]; };
  // 講哪一句：照順序輪流，不會連講兩次一樣的
  function line(w, k, env) { const J = k === 'wave' && env && !env.guest && !env.visit && jobOf(env.wear); if (J) { w.jobN = (w.jobN || 0) + 1; if (w.jobN % 2) return J[(w.jobN >> 1) % J.length]; } const L = linesOf(k, env), nk = env && env.guest ? 'g:' + k : k, n = w.n[nk] = (w.n[nk] == null ? -1 : w.n[nk]) + 1; return L[n % L.length]; }
  // 被點了：正在做事（喝茶、滑手機、摸貓狗、澆花、伸懶腰、打哈欠）繼續做、直接講；睡著的講夢話、不起床；沒在做事（走路、站著）才停下來揮手。w.going：還在走過去的路上
  function tap(w, env = {}) {
    if (env.guest) { const busy = w.act && !HI(w.act) && !w.going, k = env.mood === 'quiet' ? 'quiet' : busy && GUEST[w.act] ? w.act : env.look ? env.look === 'win' ? 'win' : 'look' : env.mood || 'here'; if (!busy && !w.going && k !== 'quiet') w.act = 'wave'; return { say: line(w, k, env), act: busy || k === 'quiet' ? null : 'wave' }; }   // 在別人家作客的自己
    if (w.act === 'sleep' && !w.going) { const b9 = w.bed && w.bed.key === 'bed9' && w.n.bed9 == null; return { say: line(w, b9 ? 'bed9' : 'sleep'), act: null }; }
    if (w.after > env.now && (!w.act || HI(w.act))) { w.after = 0; return { say: line(w, 'cat:off'), act: null }; }   // 貓剛剛走掉
    if (w.act && !HI(w.act) && !w.going) return { say: line(w, w.act === 'pet' && w.cat ? 'cat:' + w.cat : w.act), act: null };
    if (!w.going) w.act = 'wave'; return { say: line(w, env.visit ? 'guest' : 'wave', env), act: 'wave' };
  }
  const mirror = (w, now) => { (w.st || w).mirrorAt = now; };   // 關上鏡子的時候叫

  // ================= 走過去再做 =================
  // 家具座標（u 沿寬、v 從背面往正面）→ 房間格子；跟 xiaodao-iso.js 的 xform、xiaodao-pets.js 同一套
  const ck = (x, y) => x + ',' + y, SPEED = .75, ROT_DIR = [0, 3, 2, 1], NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];   // 走路速度、方向跟雇員一樣
  const tfOf = t => { const f = X.FURN[t.key], [x0, y0] = t.at, r = f.kind === 'one' ? 0 : (t.rot | 0) & 3; return [(u, v) => [x0 + u, y0 + v], (u, v) => [x0 + (f.h - v), y0 + u], (u, v) => [x0 + (f.w - u), y0 + (f.h - v)], (u, v) => [x0 + v, y0 + (f.w - u)]][r]; };
  const rotOf = t => X.FURN[t.key].kind === 'one' ? 0 : (t.rot | 0) & 3, cell = ([a, b]) => [Math.floor(a), Math.floor(b)];
  // 能坐的：u 每個位子在哪、d 坐面多深。人坐在前緣外面一點的地板上；背對鏡頭的往裡面坐一點，讓椅背擋住。desk：椅子跟書桌連在一起、面向書桌
  const SEATS = { sofa1: { u: [.5], d: 1 }, weiya2: { u: [.5], d: 1, flat: 1, v: [.82, .82] }, sofa7: { u: [.5], d: 1, face: 1 }, table4: { u: [.5], d: 1 }, table13: { u: [.5], d: 1 }, table3: { u: [.5], d: 1 }, table16: { u: [.5], d: 1 }, zs2: { u: [.5], d: 1 }, old1: { u: [.5], d: 1 }, cny4: { u: [.5], d: 1 }, xmas18: { u: [.5], d: 1 },
    sofa2: { u: [1], d: 2 }, sofa11: { u: [1], d: 2 }, sofa3: { u: [.95, 2.05], d: 2 }, nd2: { u: [.95, 2.05], d: 2 }, cd2: { u: [.95, 2.05], d: 2 }, qixi19: { u: [.95, 2.05], d: 2 }, sofa10: { u: [1.05, 2, 2.95], d: 2 }, bf1: { u: [1.05, 2, 2.95], d: 2 }, sofa4: { u: [1.08, 2.5, 3.92], d: 2 }, sofa5: { u: [1.08, 2.4], d: 2 }, nd8: { desk: 1, u: [1.45], v: [1, 1.45] },
    // 情人節（v：正面、背面各坐多深；own：正面也要問扶手、桌子有沒有擋在人前面；pop：位子在桌子後面，用滑的會穿過桌子，走到開口就直接坐下、站起來也直接回開口）
    valentine7: { u: [.5], d: 1, face: 1, v: [.85, .55] }, valentine2: { u: [1.05, 2.08, 3.1], d: 2, own: 1, v: [1.72, 1.5] }, valentine1: { u: [1.4, 2.6], d: 2.9, own: 1, pop: 1, v: [1.3, 1.25] },
    // to：椅子面向 +u（雙人套餐，左邊那張空的；右邊那張放著外套和包包，不坐）；u 是 [正面, 背面]；ent：從哪幾格走進去；flip：直放時反過來朝看得到的那邊（長椅）
    valentine5: { u: [[.7, .5]], d: 1, own: 1, pop: 1, to: 1, v: [1, 1], ent: [[.5, 2.5], [.5, -.5]] }, valentine20: { u: [.52, 1.5], d: 1, own: 1, flip: 1, v: [.8, .8] },
    bo9: { u: [1], d: 2, face: 1, own: 1, tuck: 1, v: [1.36, 1.36] },   // tuck：棉被堡壘（2026-12-26），坐在地上、抱著膝蓋
    // 柑仔店（2026-12-26）：stand 是站著的位子（櫃台後面），點了講 SHOP 那幾句
    gm1: { u: [.9], d: 1, own: 1, stand: 1, v: [.55, .55], ent: [[-.5, .5], [3.5, .5]] }, gm8: { u: [.6, 1.5, 2.4], d: 1, own: 1, flat: 1, v: [.8, .8] },
    // 家庭美髮（2026-12-26）：say 是點了講哪一組（SHOPS）；理髮椅從前面、兩邊都坐得上去
    hs2: { u: [.5], d: 2, own: 1, pop: 1, v: [1.25, .98], ent: [[.5, 2.5], [-.5, 1.5], [1.5, 1.5]] }, hs4: { u: [.5], d: 1, own: 1, say: 'hood', v: [.7, .56] }, hs6: { u: [.56, 1.5, 2.44], d: 1, own: 1, v: [.98, .6] },
    hs11: { u: [.9], d: 1, own: 1, stand: 1, say: 'salon', v: [.55, .55], ent: [[-.5, .5], [3.5, .5]] },
    aq5: { u: [1.12, 2.3], d: 1, own: 1, v: [.8, .95], say: 'fish' }, aq11: { u: [1.05], d: 1, own: 1, flat: 1, v: [.62, .62], say: 'coin' },   // 水族館：企鵝長椅坐背上（轉過去就是背對鏡頭看魚）、投幣海龜坐殼上
    ah7: { desk: 1, u: [1], v: [1.32, 1.6], say: 'radio' },   // 雪山鐵皮屋：坐在無線電前面講話
    // 末班車（2026-12-26）：L 是一張椅子上朝不同方向的位子，每個 [[正面 u, 背面 u], v, 轉幾次]（面對面座位：左邊朝右、右邊朝左）；車頭坐駕駛座，朝鏡頭的時候隔著前窗看得到臉
    tr1: { u: [1.32], d: 3, own: 1, pop: 1, say: 'drive', dz: -4, v: [2.18, 1.72], ent: [[1.3, -.5], [2.7, -.5], [-.5, .5], [4.5, .5]] },
    tr2: { L: [[[1.02, .52], .52, 1], [[1.02, .52], 1.42, 1], [[1.98, 2.48], .52, 3], [[1.98, 2.48], 1.42, 3]], own: 1, pop: 1, say: 'ride', ent: [[1.5, 2.5], [.5, 2.5], [2.5, 2.5]] },
    tr3: { u: [.56, 1.5, 2.44], d: 1, own: 1, say: 'ride', v: [.98, .6] }, tr12: { u: [.5, 1.5, 2.5], d: 1, own: 1, v: [.98, .6] },
    // 陶藝工作室（2026-12-26）：pot 是拉坏機，坐在凳子上朝著轉盤捏；長凳兩面都能坐
    cer1: { u: [.82], d: 1, own: 1, pop: 1, to: 1, pot: 1, v: [.5, .5], ent: [[.5, 1.5], [.5, -.5], [-.5, .5]] }, cer14: { u: [.62, 1.5], d: 1, own: 1, flat: 1, v: [.84, .84] } };
  // 捏的時候點他、舉著今天的杯子的時候點他（六種杯子各一句）
  const POT = ['大家都說要放鬆。|一放鬆就飛出去了', '剛剛還是圓的', '手拿開就會歪，|所以先不拿開', '衣服上的泥巴，|比轉盤上的多'], CUP = ['它一直往右邊倒。|放在桌子左邊就好', '本來在上面的，|全部跑到下面了', '中間有一個手印。|剛剛太緊張', '把手做太大了。|杯子像是送的', '說好是杯子。|放餅乾也可以', '有一個洞。|喝快一點就好'], POT_T = 20, POT_L = 15.5;
  const cupOf = now => Math.floor((now / HOUR + 8) / 24) % 6;
  const SHOP = ['五百塊喔。|有沒有小一點的？', '今天賣最多的是話梅。|都是我吃的', '先拿去沒關係，|我記在日曆後面'];
  const SHOPS = { fish: ['這條剛剛來過。|喔，那是別條', '我小聲一點，|牠好像在睡', '茶涼了。|剛剛那條真的很長'], coin: ['它說三下，|我數了兩下', '好慢。|我喜歡', '誰還有|十塊錢'], radio: ['這裡是客廳，|聽到請回答', '收到。|湯快滾了', '聽不清楚，|你走過來講好了'], drive: ['下一站，|廚房', '門要關了。|貓先進來', '前面是沙發，|請抓好拉環'], ride: ['到站叫我一下。|你也睡著就算了', '坐過頭了，|再坐回去就好', '有人的便當|是咖哩'], salon: ['三點那位|說在路上了', '三點那位又打來，|說他在找鞋子', '四點沒人。|我自己的瀏海排四點'], hood: ['你說什麼？', '我聽不到', '對，|我也這樣覺得'] };   // 家庭美髮：站玻璃磚櫃台、坐在烘髮罩底下（聽不到別人講話）
  // 能睡的：頭在哪（u, v, z）、床面多高 bz；q：床上沒有被子的，自己帶一條薄被；l：床短的，身體畫短一點。上下舖、閣樓床、吊床、掛蚊帳的竹床不睡
  const BEDS = { ah1: [.5, .66, 13, 11.4, null, 24], bed1: [.95, .85, 13], bed2: [2.05, .85, 13], nd1: [2.05, .85, 13], bf13: [2.05, .85, 13], bed3: [2.8, .85, 13], bed8: [2.8, .85, 13], bed9: [2.8, 1, 13], bed10: [2.6, 1.2, 13, 10.8, null, 27], bed11: [2.8, 1, 18, 16], bed5: [1, .7, 5.4], lj1: [1, .85, 12, 9, '#8fb0c4'] };
  // 能澆的：low 矮的站在後面澆；高的站在前面，不然葉子會把水壺擋掉。2：兩格寬
  const PLANTS = { plant1: 'low', plant4: 'low', plant2: 1, plant8: 1, ot9: 1, ot10: 1, bf6: 1, zhongqiu9: 1, plant3: 2, plant5: 2, plant6: 2, plant10: 2 };
  const KT = () => root.XiaodaoKotatsu || null;   // 被爐（2026-12-26，xiaodao-kotatsu.js 有載才坐得進去）
  function seatsOf(t) { if (t.key === 'kt1') return KT() ? KT().seats(t) : []; const S0 = SEATS[t.key]; if (!S0) return []; if (S0.L) return S0.L.flatMap(([u, v, to], n) => seatsBy(t, Object.assign({}, S0, { u: [u], v: [v, v], d: 1, to })).map(s => Object.assign(s, { id: t.id + ':s' + n, set: 1 }))); return seatsBy(t, S0); }
  function seatsBy(t, S) { const tf = tfOf(t), rot = rotOf(t), flip = !!S.flip && !!(rot & 1) || !!S.flat && ROT_DIR[rot] > 1, dir = (ROT_DIR[rot] + (S.desk || flip ? 2 : 0) + (S.to || 0)) % 4, front = dir < 2, f = X.FURN[t.key], fv = q => flip ? f.h - q : q; if (S.face && !front) return [];   // flat：圓凳沒有正反面，一律面向看得到的那一側；face：椅背太高，背對鏡頭整個人都看不到，不坐
    return S.u.map((u0, n) => { const u = Array.isArray(u0) ? u0[front ? 0 : 1] : u0, v = fv(S.v ? S.v[front ? 0 : 1] : S.d + (front ? .08 : -.45)), [i, j] = tf(u, v); return { id: t.id + ':s' + n, fid: t.id, kind: 'seat', one: S.desk || S.d === 1, u, v, i, j, dir, own: S.desk || S.own || !front, pop: S.pop, tuck: S.tuck, stand: S.stand, pot: S.pot, say: S.say, dz: S.dz && front ? S.dz : 0, foot: [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].map(([a, b]) => cell([i + a, j + b])), ent: S.desk ? [[u, f.h + .5], [-.5, 1.5], [f.w + .5, 1.5]].map(q => cell(tf(...q))) : S.ent ? S.ent.map(q => cell(tf(...q))) : [cell(tf(u, fv(S.d + .5)))] }; }); }
  // 兩個人一起坐：[左, 右]，中間留一個人的手臂寬，不貼在一起
  const PAIRS = { sofa3: [.75, 2.25], nd2: [.75, 2.25], cd2: [.75, 2.25], qixi19: [.75, 2.25], sofa4: [1.5, 3.2], sofa5: [1.2, 2.6], sofa10: [1.05, 2.95], bf1: [1.05, 2.95], valentine2: [1.05, 3.1], valentine1: [[1.05, 2.1], [2.95, 2.1]] };   // 半圓卡座：一人坐一邊，中間隔著小圓桌（[u, v]）
  function pairOf(t) { if (t.key === 'kt1') return seatsOf(t).slice(0, 2).map((s, n) => Object.assign({}, s, { id: t.id + ':p' + n })); if (t.key === 'tr2') { const L = seatsOf(t); return [L[1], L[3]].map((s, n) => Object.assign({}, s, { id: t.id + ':p' + n })); }   // 面對面坐靠走道那兩個位子
    const P = PAIRS[t.key]; if (!P) return []; const L = seatsOf(t); if (!L.length) return []; const tf = tfOf(t), S = SEATS[t.key]; return P.map((q, n) => { const s = L[0], [u, v] = Array.isArray(q) ? q : [q, s.v], [i, j] = tf(u, v); return Object.assign({}, s, { id: t.id + ':p' + n, u, v, i, j, own: s.own || t.key === 'sofa5', foot: [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].map(([a, b]) => cell([i + a, j + b])), ent: [cell(tf(u, S.d + .5))] }); }); }
  function bedOf(t) { const B = BEDS[t.key]; if (!B) return []; const tf = tfOf(t), f = X.FURN[t.key], [u0, v, z, bz = 10.8, q, l] = B, u = rotOf(t) === 2 ? f.w - u0 : u0, [i, j] = tf(u, v), ent = []; for (let n = 0; n < f.h; n++) ent.push(cell(tf(f.w + .5, n + .5)), cell(tf(-.5, n + .5))); for (let n = 0; n < f.w; n++) ent.push(cell(tf(n + .5, f.h + .5)));
    // 鐵架大通鋪（2026-12-26）：小人睡左邊三個位子其中一個，最右邊留給貓；中間都有隔板，一個位子只睡一個
    if (t.key === 'ah1') return [0, 1, 2].map(n => { const u1 = n + .5, [i1, j1] = tf(u1, v); return { id: t.id + ':b' + n, fid: t.id, key: t.key, kind: 'bed', u: u1, v, i: i1, j: j1, z, bz, q: ['#dd7238', '#4c6386', '#d9ab3f'][n], l, nw: .76, dir: ROT_DIR[rotOf(t)], own: true, ent: [cell(tf(u1, f.h + .5))].concat(ent) }; });
    return [{ id: t.id + ':b', fid: t.id, key: t.key, kind: 'bed', u, v, i, j, z, bz, q, l, dir: ROT_DIR[rotOf(t)], own: true, ent }]; }
  function plantOf(t) { const P = PLANTS[t.key]; if (!P) return []; const [x, y] = t.at, o = (dir, i, j, cells) => ({ id: t.id + ':w' + dir, pid: t.id, kind: 'plant', dir, i, j, cells, ent: [cells[0]] });
    if (P === 'low') return [o(0, x + .5, y - .55, [[x, y - 1]]), o(1, x - .55, y + .5, [[x - 1, y]])]; if (P === 2) return [o(2, x + 1, y + 2.2, [[x, y + 2], [x + 1, y + 2]]), o(3, x + 2.2, y + 1, [[x + 2, y], [x + 2, y + 1]])];
    return [o(2, x + .5, y + 1.55, [[x, y + 1]]), o(3, x + 1.55, y + .5, [[x + 1, y]])]; }
  // 這一件家具擋在人前面的零件怎麼算：[代號, [u, v, 半寬, z0, z1, 比多高的才擋]]，xiaodao-iso.js 算遮擋表的時候問
  const fronts = (t, two) => seatsOf(t).concat(two ? pairOf(t) : []).filter(s => s.own && !s.kt).map(s => [s.id, [s.u, s.v, .3, 0, 30, 9]]).concat(bedOf(t).map(b => [b.id, [b.u, .9, .3, b.bz, b.bz + 5, b.bz + 3.2]]));
  const spotsOf = (placed, busy = () => false) => { const L = placed.filter(t => X.FURN[t.key] && !X.FURN[t.key].staff); return { seats: L.flatMap(seatsOf), beds: L.filter(t => !busy(t.id)).flatMap(bedOf), plants: L.flatMap(plantOf) }; };

  // 能站在前面看的家具（正面那一排格子）和窗戶（北牆、西牆，兩格寬）：每一處兩個位子，中間空一格
  const LOOK_NO = t => { const f = X.FURN[t.key]; return !f || f.staff || f.kind === 'pic' || SEATS[t.key] || BEDS[t.key] || X.layerOf(t.key) === 'rug' || X.layerOf(t.key) === 'ceil'; };
  function viewsOf(placed, wins, free) {
    const o = [], sp = (id, what, dir) => (c, n) => ({ id: id + ':v' + n, kind: 'look', what, dir, i: c[0] + .5, j: c[1] + .5, cells: [c], ent: [c] }), ok = c => free(...c);
    const at = (id, what, dir, one, twos) => { const f = sp(id, what, dir), two = twos.find(L => L.every(ok)); if (ok(one) || two) o.push({ id, what, one: ok(one) ? f(one, 9) : f(two[0], 0), two: two ? two.map(f) : null }); };
    placed.forEach(t => { if (LOOK_NO(t)) return; const f = X.FURN[t.key], tf = tfOf(t), m = Math.floor(f.w / 2), c = u => cell(tf(u + .5, f.h + .5)); at(t.id, 'furn', (ROT_DIR[rotOf(t)] + 2) % 4, c(f.w > 1 ? m - (f.w % 2 ? 0 : 1) : 0), f.w > 2 ? [[c(m - 1), c(m + 1)]] : f.w === 2 ? [[c(0), c(2)], [c(-1), c(1)]] : [[c(-1), c(1)]]); });
    const wall = (L, id, dir, f) => (L || []).forEach(c0 => { const m = Math.floor(c0 + 1), y = ok(f(m, 0)) ? 0 : 1; at(id + m, 'win', dir, f(m, y), [0, 1].map(q => [f(m - 1, q), f(m + 1, q)])); });
    wall((wins || {}).N, 'winN', 2, (m, y) => [m, y]); wall((wins || {}).W, 'winW', 3, (m, x) => [x, m]);
    return o; }

  const byStair = (w, x, y) => { for (let b = -1; b < 4; b++) for (let a = -1; a < 4; a++) if ((Math.abs(a - b) < 2 || Math.max(a, b) < 2) && w.S.stairs.has(ck(x + a, y + b))) return true; return false; };   // 樓梯旁邊、樓梯正後方三格內（扶手會擋住人）
  const mine = (w, kk) => { const o = w.group.get(kk); return !o || o === w; };
  function claim(w) {   // 登記自己佔的格子：身體碰到的、下一步的、坐著澆著的時候腳邊那格；躺在床上不佔地板
    w.claims.forEach(kk => { if (w.group.get(kk) === w) w.group.delete(kk); }); const cs = new Set();
    if (w.seat && w.seat.kt && !w.mv) (w.hold || []).forEach(c => cs.add(ck(...c)));
    else if (!w.bed && !(w.nest && !w.nest.floor)) { [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].forEach(([a, b]) => cs.add(ck(Math.floor(w.i + a), Math.floor(w.j + b)))); if (w.path.length) cs.add(ck(...cell(w.path[0]))); (w.hold || []).forEach(c => cs.add(ck(...c))); }
    w.claims = [...cs].filter(kk => mine(w, kk)); w.claims.forEach(kk => w.group.set(kk, w)); }
  // 從現在這格走得到的每一格（只走空的、沒有別人的）；back 記從哪一格來
  function reach(w) { const from = w.base, back = new Map([[ck(...from), null]]), q = [from]; for (let k = 0; k < q.length; k++) for (const [dx, dy] of NB) { const c = [q[k][0] + dx, q[k][1] + dy], kk = ck(...c); if (back.has(kk) || !w.free(...c) || !mine(w, kk)) continue; back.set(kk, q[k]); q.push(c); } return { back, list: q }; }
  const pathOf = (R, c) => { const o = []; let k = c; while (k && R.back.get(ck(...k))) { o.unshift([k[0] + .5, k[1] + .5]); k = R.back.get(ck(...k)); } return o; };
  const near = (R, L) => { let b = null, n = 1e9; L.forEach(c => { if (!R.back.has(ck(...c))) return; const m = pathOf(R, c).length; if (m < n) { n = m; b = c; } }); return b; };
  const petOk = p => p && !(p.md && p.md.k) && !p.path.length && !p.move && !(p.sayT > 0) && !p.greet && (p.spot ? !!root.XiaodaoPetuse && root.XiaodaoPetuse.petable(p) : p.act === 'sit' || p.act === 'stand');   // 在窩裡、紙箱裡的貓也摸得到（2026-12-26）
  const petH = (sp, dir) => (sp === 'rabbit' ? -5 : -2) + (dir < 2 ? 0 : 5);   // 手伸多高：摸到頭頂；背對鏡頭的時候牠在畫面上面，手要舉高一點
  const petSpot = (w, R, p) => { const [x, y] = [Math.floor(p.i), Math.floor(p.j)], c = near(R, [[x - 1, y], [x, y - 1], [x + 1, y], [x, y + 1]]); if (!c) return null; const dx = x - c[0], dy = y - c[1], dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 0 : 2; return { id: p.t.id, kind: 'pet', pet: p, dir, i: p.i - dx * 1.2, j: p.j - dy * 1.2, ent: [c], cells: [c], over: dir < 2 ? 1.4 : 0, h: petH(p.sp, dir) }; };

  // 一位小人。me：{ who, wear, items, visit, calm 減少動態, mirrorAt, now(), keep 上一次的那位 }；ctx：{ grid, group, room, placed, pets, sleepers }。整間沒空地回 null
  function walker(me, ctx) {
    const { grid, room } = ctx, group = ctx.group || new Map(), now = me.now || Date.now, S = spotsOf(ctx.placed || [], id => !!(ctx.sleepers && ctx.sleepers[id]));
    const w = { me: true, key: 'me', t: { id: 'me', key: 'me', at: [0, 0] }, who: me.who, wear: me.wear || {}, items: me.items || [], visit: !!me.visit, calm: !!me.calm, now, room: room.id, free: grid.free, rw: room.w, rh: room.h, group, pets: ctx.pets || [], S, claims: [], hold: null,
      i: 0, j: 0, z: 0, dir: 0, base: [0, 0], path: [], block: 0, tries: 0, ph: 0, T: 0, secs: 0, act: '', sit: false, seat: null, bed: null, over: 0, h: 0, mv: null, todo: null, sayT: 0, sayAt: 0, bubble: '', said: true, st: enter(now()) }; w.cny = me.cny == null ? null : me.cny; w.hail = gongDay(w.cny) ? 'gong' : 'wave';
    if (me.guest || ctx.two) Object.assign(w, { guest: !!me.guest, mood: me.mood || '', duo: null, duty: null, still: false, look: false, kept: false }); if (ctx.two) { S.stairs = new Set((room.block || []).filter(q => !q[4] || /stair|spiral|lift/i.test(q[4])).flatMap(([x, y, a, b]) => Array.from({ length: a * b }, (_, n) => ck(x + n % a, y + Math.floor(n / a))))); S.pairs = (ctx.placed || []).flatMap(pairOf); S.views = viewsOf(ctx.placed || [], ctx.wins, grid.free); if (me.guest) { w.key = w.t.id = w.t.key = 'mine'; S.beds = []; S.plants = []; } }   // 作客：客人不睡別人的床、不碰別人的盆栽
    const o = me.keep && me.keep.room === room.id ? me.keep : null, okC = c => grid.free(...c) && mine(w, ck(...c)); if (me.keep && me.keep.st) ['watered', 'petAt', 'n', 'yawnAt', 'mirrorAt'].forEach(k => { w.st[k] = me.keep.st[k]; }); if (me.mirrorAt) w.st.mirrorAt = me.mirrorAt;   // 換到別間：今天澆過哪幾盆、講到哪一句，帶著走
    if (o) {   // 重畫房間（放大縮小、晝夜切換、搬了家具）：接著上一次的位置和動作
      if (me.mirrorAt) o.st.mirrorAt = me.mirrorAt; const same = (a, L) => a && L.find(q => q.id === a.id && Math.abs(q.i - a.i) + Math.abs(q.j - a.j) < .01 && q.dir === a.dir), seat = same(o.seat, S.seats) || same(o.seat, S.pairs), bed = same(o.bed, S.beds);
      if (o.seat ? seat && okC(o.base) : o.bed ? bed : okC(o.base) && okC([Math.floor(o.i), Math.floor(o.j)])) { ['i', 'j', 'z', 'dir', 'base', 'path', 'ph', 'T', 'secs', 'act', 'sit', 'over', 'h', 'hold', 'mv', 'todo', 'sayT', 'sayAt', 'bubble', 'said', 'st', 'night'].forEach(k => { w[k] = o[k]; }); if (ctx.two) { ['duty', 'look', 'still'].forEach(k => { w[k] = o[k]; }); w.kept = true; } w.seat = seat || null; w.bed = bed || null; w.st.bed = bed || w.st.bed; if (w.bed && !canSleep(w.st, { now: now(), beds: [bed] })) w.secs = 0;   // 剛照完鏡子：起床
        if (w.path.some(p => !grid.free(...cell(p)))) { w.path = []; fail(w); }
        if (w.todo && w.todo.spot) { const K = w.todo.spot.kind, L = K === 'seat' && S.pairs ? S.seats.concat(S.pairs) : { seat: S.seats, bed: S.beds, plant: S.plants, look: w.todo.spot.cells && w.todo.spot.cells.every(c => grid.free(...c)) ? [w.todo.spot] : [] }[K]; if (L ? !same(w.todo.spot, L) : !w.pets.some(p => p.t.id === w.todo.spot.id)) { w.path = []; w.mv = null; fail(w); center(w); } else if (!L) w.todo.spot.pet = w.pets.find(p => p.t.id === w.todo.spot.id); }
        if (w.act === 'pet' || w.act === 'water') { w.act = ''; w.secs = 0; w.hold = null; center(w); }   // 摸到一半、澆到一半：站起來重新想，位子可能變了
        claim(w); return w; }
      w.st = o.st; if (w.st.act) { w.st.act = ''; w.st.going = false; w.st.sitAt = null; w.st.bed = null; } }   // 原本那格被家具佔了：另外找地方站，不重新揮手
    const seen = new Set(); let comp = []; for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) { if (seen.has(ck(x, y)) || !okC([x, y])) continue; const q = [[x, y]]; seen.add(ck(x, y)); for (let k = 0; k < q.length; k++) for (const [dx, dy] of NB) { const c = [q[k][0] + dx, q[k][1] + dy]; if (!seen.has(ck(...c)) && okC(c)) { seen.add(ck(...c)); q.push(c); } } if (q.length > comp.length) comp = q; }
    if (!comp.length || ctx.two && ctx.min > comp.length) return null; const doors = [...grid.door].map(k => k.split(',').map(Number)), at = o ? [o.i - .5, o.j - .5] : null;
    const far = ([x, y]) => at ? Math.hypot(x - at[0], y - at[1]) : doors.length ? Math.min(...doors.map(([a, b]) => Math.hypot(a - x, b - y))) : Math.hypot(x - room.w / 2, y - room.h / 2);   // 從最大的那塊空地、離門最近的地方進來
    if (me.guest && !o) { const inC = new Set(comp.map(q => ck(...q))), full = new Set(ctx.placed.filter(t => { const f = X.FURN[t.key]; return f && f.kind !== 'pic' && X.layerOf(t.key) !== 'rug' && X.layerOf(t.key) !== 'ceil'; }).flatMap(t => X.cellsOf(t.key, t.rot).map(([a, b]) => ck(t.at[0] + a, t.at[1] + b))));   // 客人從門口那格走進來；第一次進屋走大門（最後一個），從別間過來走最近的門
      const L = me.keep && me.keep.room ? doors : doors.slice().reverse(); for (const d of L) { const n = NB.map(([a, b]) => [d[0] + a, d[1] + b]).find(q => inC.has(ck(...q))); if (!n || full.has(ck(...d)) || !mine(w, ck(...d))) continue; w.base = n; [w.i, w.j] = [d[0] + .5, d[1] + .5]; w.path = [[n[0] + .5, n[1] + .5]]; claim(w); return w; } }
    let c = comp.reduce((a, b) => far(b) < far(a) - 1e-9 ? b : a);
    if (ctx.by && !o) { const D = new Map([[ck(...ctx.by), 0]]), q = [ctx.by]; for (let k = 0; k < q.length; k++) for (const [dx, dy] of NB) { const e = [q[k][0] + dx, q[k][1] + dy], kk = ck(...e); if (!D.has(kk) && grid.free(...e)) { D.set(kk, D.get(ck(...q[k])) + 1); q.push(e); } } const cost = e => Math.abs((D.has(ck(...e)) ? D.get(ck(...e)) : 60) - 4) + (e[0] >= room.w - 2 || e[1] >= room.h - 2 ? 2 : 0) + (byStair(w, ...e) ? 4 : 0); c = comp.reduce((a, b) => cost(b) < cost(a) ? b : a); }   // 有客人來：島主本來就在屋裡，離門五步左右
    w.base = c; [w.i, w.j] = [c[0] + .5, c[1] + .5]; claim(w); return w;
  }
  const leave = w => { if (w) { w.room = null; if (w.duo) w.duo = null; } return w; };   // 出門、關掉屋內：下次進來要重新揮手
  const center = w => { [w.i, w.j] = [w.base[0] + .5, w.base[1] + .5]; w.seat = null; w.sit = false; w.over = 0; w.hold = null; if (w.look) w.look = false; };
  // 去不了：把記下來的還回去（那盆還沒澆），重新想
  function fail(w) { const o = w.todo; w.todo = null; w.st.going = false; if (o && o.act === 'water' && o.spot) delete w.st.watered[o.spot.pid]; w.st.act = ''; w.st.sitAt = null; w.st.bed = null; w.act = ''; w.sit = false; w.T = 0; w.secs = .6; }
  const mate = w => w.duo ? w.duo.h === w ? w.duo.g : w.duo.h : null, footOk = (w, s) => (s.foot || []).every(c => { if (mine(w, ck(...c))) return true; const m = mate(w), q = m && (m.seat || m.duty && m.duty.s); return !!q && !!w.duty && q.fid === s.fid && q.id !== s.id && w.group.get(ck(...c)) === m; });
  const envOf = (w, R) => { const ok = s => (s.foot || []).every(c => mine(w, ck(...c))) && (s.cells || []).every(c => w.free(...c) && mine(w, ck(...c))) && s.ent.some(c => R.back.has(ck(...c))), P = new Map(); w.S.plants.filter(ok).forEach(s => { if (!P.has(s.pid)) P.set(s.pid, { id: s.pid, spots: [] }); P.get(s.pid).spots.push(s); });
    return { now: w.now(), who: w.who, wear: w.wear, items: w.items, visit: w.visit, cny: w.cny, seats: KT() ? KT().best(w, w.S.seats.filter(ok)) : w.S.seats.filter(ok), beds: w.S.beds.filter(s => s === w.bed || ok(s)), plants: [...P.values()], pets: w.pets.filter(p => petOk(p) && !(mate(w) && mate(w).todo && mate(w).todo.spot && mate(w).todo.spot.pet === p)).map(p => petSpot(w, R, p)).filter(Boolean) }; };
  const Mood = () => root.XiaodaoMood || null, catOn = (w, s) => !!(s && s.kind === 'seat' && Mood() && Mood().onSeat(w.pets, s.fid));   // 貓會理人（xiaodao-mood.js）
  const act = (w, o) => { w.act = o.act || ''; w.low = 0; w.st.cat = ''; w.T = 0; w.secs = o.secs || 1; w.sit = !!o.sit; if (HI(o.act) || o.act === 'yawn' || o.act === 'stretch') { if (!w.seat && w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; } if (o.say) { w.bubble = o.say; w.said = false; } };
  const glide = (w, i, j) => { w.mv = { a: [w.i, w.j], b: [i, j], t: 0, d: w.seat && w.seat.pop ? .01 : Math.max(.2, Math.hypot(i - w.i, j - w.j) / 2.2) }; };
  const setPath = (w, p) => { if (p.length && Math.abs(w.i - w.base[0] - .5) + Math.abs(w.j - w.base[1] - .5) > .02) p.unshift([w.base[0] + .5, w.base[1] + .5]); w.path = p; };   // 停在兩格中間的：先回到格子中間，才不會斜著走

  const exit = w => { if (!w.seat || !w.seat.kt || mine(w, ck(...w.base)) && w.free(...w.base)) return; const c = w.seat.ent.find(e => w.free(...e) && mine(w, ck(...e))); if (c) w.base = c; };   // 被爐：本來進去的那一格站了別人，就從旁邊出來
  function decide(w, rnd) {
    if (w.day) return root.XiaodaoCatday.me(w, rnd);   // 貓當家（2026-12-26）：那天小人睡窩
    if (w.seat && w.seat.kt && w.sit && KT().stay(w, rnd)) return;   // 被爐：再五分鐘
    if (w.duo && w.duo.co && w.duo.co.decide(w, rnd)) return;   // 來坐啦（2026-12-26，xiaodao-guest.js）：被叫去坐、去摸、島主在倒茶
    if (w.duo && duoHold(w, rnd)) return;
    const R = reach(w), env = envOf(w, R), wt = w.want ? env.seats.find(q => q.fid === w.want.fid) : KT() && KT().lure(w, env.seats, rnd); if (wt || w.want && w.ph > w.want.end) w.want = null; const o = wt ? { act: 'tea', sit: 1, secs: 40, to: wt } : duoCalm(w, w.duo && duoNext(w, env, R, rnd) || next(w.st, env, rnd), rnd);
    if (w.seat && (!o.sit || wt)) { exit(w); w.todo = Object.assign({ up: 1 }, o); w.st.going = !!(o.to || !o.act); w.sit = false; w.act = ''; glide(w, w.base[0] + .5, w.base[1] + .5); return; }   // 站起來再做
    if (w.bed && o.act !== 'sleep') { const c = w.bed.ent.find(e => w.free(...e) && mine(w, ck(...e))); if (!c) { w.st.act = 'sleep'; w.st.bed = w.bed; w.secs = 2; w.T = 0; return; }   // 床邊都站了人：再躺一下
      w.bed = null; w.z = 0; w.base = c; center(w); w.st.bed = null; act(w, o); return; }
    if (w.bed) { w.act = 'sleep'; w.secs = o.secs; w.T = 0; return; }   // 接著睡
    if (w.seat) { act(w, o); return; }   // 接著坐
    go(w, o, R, rnd);
  }
  // 請他去坐那一件（停電時點棉被堡壘，2026-12-26）：坐得到才回 true；已經坐著就不動
  function goSit(w, fid) { if (w.seat && w.seat.fid === fid && w.sit) return false; if (w.guest || w.bed || w.mv || !w.S.seats.some(q => q.fid === fid)) return false; if (w.st.ktOff) w.st.ktOff = 0; const R = reach(w); if (!envOf(w, R).seats.some(q => q.fid === fid)) return false; w.want = { fid, end: w.ph + 20 }; w.st.act = 'tea'; if (w.path.length) { w.path = w.path.slice(0, 1); w.todo = null; w.st.going = false; } w.T = 0; w.secs = 0; return true; }
  function go(w, o, R, rnd) {
    if (o.to) { const s = o.to.spots ? o.to.spots[Math.min(o.to.spots.length - 1, Math.floor(rnd() * o.to.spots.length))] : o.to; const c = near(R, s.ent); if (!c) { w.todo = o; return fail(w); }
      w.todo = Object.assign({}, o, { spot: s, end: c }); w.st.going = true; setPath(w, pathOf(R, c)); w.act = ''; w.tries = 0; if (!w.path.length) arrive(w); return; }
    if (o.stay) { w.act = ''; w.T = 0; w.secs = o.secs; return; }
    if (o.act) { act(w, o); return; }
    // 走走停停：三成換個方向站著，不然走到附近一格（盡量不要停在前面矮牆邊，會被牆切到）
    w.act = ''; w.T = 0; w.secs = o.secs; if (rnd() < .3 || R.list.length < 2) { w.dir = Math.floor(rnd() * 4); return; }
    const L = R.list.filter(([x, y]) => (x !== w.base[0] || y !== w.base[1]) && Math.hypot(x - w.base[0], y - w.base[1]) < 6), L2 = L.filter(([x, y]) => x < w.rw - 1 && y < w.rh - 1), G = L2.length ? L2 : L; if (G.length) { setPath(w, pathOf(R, G[Math.min(G.length - 1, Math.floor(rnd() * G.length))])); w.secs = .8 + rnd() * 2.6; }
  }
  function arrive(w) { const o = w.todo; if (!o || !o.spot) return; const s = o.spot; if (s.kind === 'nest') return root.XiaodaoCatday.settle(w, s); if (catOn(w, s)) { w.hang = (w.hang || 0) + .001; return; } w.hang = 0;   // 貓還在椅子上：站著等牠跳下來
      // 到了位子旁邊：再看一次還在不在
    if (s.kind === 'pet') { if (!petOk(s.pet) || Math.floor(s.pet.i) !== Math.floor(s.i + (s.dir === 1 ? 1.2 : s.dir === 3 ? -1.2 : 0)) || Math.floor(s.pet.j) !== Math.floor(s.j + (s.dir === 0 ? 1.2 : s.dir === 2 ? -1.2 : 0))) return fail(w); s.pet.actT = Math.max(s.pet.actT, o.secs + 1.2); w.over = s.over; w.h = s.h; }
    if ((s.cells || []).some(c => !w.free(...c) || !mine(w, ck(...c))) || !footOk(w, s)) return fail(w);
    w.hold = s.kt ? s.foot : s.cells || [o.end].concat(s.foot || []); w.dir = s.dir; w.st.going = false; if (s.kind === 'look') w.look = s.what || false;
    if (s.kind === 'bed') { w.todo = null; w.bed = s; w.st.bed = s; w.i = s.i; w.j = s.j; w.z = s.z; w.hold = null; act(w, o); claim(w); return; }
    if (s.kind === 'seat') { w.st.sitAt = w.now(); w.seat = s; } w.todo = Object.assign({ go: 1 }, o); glide(w, s.i, s.j); }
  function tick(w, dt, rnd = Math.random) { step(w, dt, rnd); if (w.duo && w.duo.last === w) duoTick(w.duo, dt, rnd); }
  function step(w, dt, rnd) {
    w.ph += dt; if (w.glance > 0) w.glance -= dt; if (w.hang) { if (!w.todo || !w.todo.spot || w.path.length || w.mv) w.hang = 0; else { claim(w); w.hang += dt; if (!catOn(w, w.todo.spot)) arrive(w); else if (w.hang > 4) { w.hang = 0; fail(w); } return; } } if (w.sayT > 0) { w.sayT -= dt; if (!w.act || HI(w.act)) { claim(w); return; } }   // 走到一半被點：停下來揮手講話，講完接著走
    if (w.todo && w.todo.spot && w.todo.spot.kind === 'pet' && petOk(w.todo.spot.pet)) w.todo.spot.pet.actT = Math.max(w.todo.spot.pet.actT, .6);   // 走過去的路上，牠在原地等一下
    if (w.mv) { const m = w.mv; m.t += dt; const k = Math.min(1, m.t / m.d); w.i = m.a[0] + (m.b[0] - m.a[0]) * k; w.j = m.a[1] + (m.b[1] - m.a[1]) * k; if (k >= 1) { w.mv = null; const o = w.todo; w.todo = null; if (o && o.back) { center(w); decide(w, rnd); } else if (o && o.up) { center(w); w.st.going = false; go(w, o, reach(w), rnd); } else if (o && o.go) { act(w, o); if (o.act === 'pet') w.petK = o.spot.pet.sp === 'cat' ? 'off' : 'rub';   // 沒有反應的時候（減少動態）：貓是不理人、其他的是乖乖給摸
      if (o.act === 'pet' && Mood() && o.spot.pet.md) { const k = Mood().touch(o.spot.pet, w); if (k !== 'calm') w.petK = k; if (o.spot.pet.sp === 'cat' && k !== 'calm') { w.st.cat = k; if (k === 'off') w.st.after = w.now() + 14e3; } } } } claim(w); return; }
    if (w.path.length) {
      const [tx, ty] = w.path[0], nk = ck(...cell([tx, ty])), cur = ck(Math.floor(w.i), Math.floor(w.j));
      if (nk !== cur && !mine(w, nk)) {   // 前面有人：等一下；等太久就繞路，繞不過去就算了
        w.block += dt; if (w.block > .8) { w.block = 0; w.base = [Math.floor(w.i), Math.floor(w.j)]; const o = w.todo, R = reach(w), c = o && o.spot && ++w.tries < 4 ? near(R, o.spot.ent) : null; if (c) { o.end = c; w.path = [[w.base[0] + .5, w.base[1] + .5]].concat(pathOf(R, c)); } else { w.path = [[w.base[0] + .5, w.base[1] + .5]]; if (o) fail(w); w.secs = .5 + rnd() * 1.5; } } claim(w); return; }
      w.block = 0; let st = SPEED * (w.rush || (w.mood === 'quiet' ? .6 : 1)) * dt; const dx = tx - w.i, dy = ty - w.j, d = Math.hypot(dx, dy); if (d > .02) { if (Math.abs(dx) > Math.abs(dy)) w.dir = dx > 0 ? 1 : 3; else w.dir = dy > 0 ? 0 : 2; }
      if (d <= st) { w.i = tx; w.j = ty; w.base = cell([tx, ty]); w.path.shift(); w.T = 0; if (!w.path.length && w.todo) arrive(w); } else { w.i += dx / d * st; w.j += dy / d * st; }
      claim(w); return; }
    claim(w); w.T += dt; if (w.act === 'pet' && w.T > 1 && w.hold && !w.pets.some(p => Math.hypot(p.i - w.i, p.j - w.j) < 1.5)) w.T = w.secs;
    if (w.T < w.secs) return;
    if (w.act === 'pet') { const p = w.pets.find(q => Math.hypot(q.i - w.i, q.j - w.j) < 1.5); if (p && !p.md && petOk(p) && p.sp !== 'cat') { p.act = p.sp === 'rabbit' ? 'up' : 'happy'; p.actT = 2; } }   // 摸完，狗搖尾巴、兔子站起來
    if (w.hold && !w.seat && !w.duty) { w.act = ''; w.todo = { back: 1 }; glide(w, w.base[0] + .5, w.base[1] + .5); claim(w); return; }   // 摸完、澆完：先站回格子中間
    decide(w, rnd); claim(w);
  }
  // 現在這一張：給 XiaodaoAvatar.pixels 的 opt，加上 bed、fk（問哪一張遮擋表）、zz（頭上飄的 z）
  const WALK = [0, 1, 0, 3];
  function frameOf(w) {
    const df = w.day && root.XiaodaoCatday.meFrame(w); if (df) return df;
    const A = root.XiaodaoAvatar, tapped = w.sayT > 0 && w.mood !== 'quiet' && (!w.act || HI(w.act)), walking = !(w.sayT > 0 && !w.act) && !tapped && !w.block && w.path.length > 0, a = tapped ? w.hail || 'wave' : w.act, T = tapped ? 3 - w.sayT : w.T, o = { dir: w.dir, step: walking ? WALK[Math.floor(w.ph * (w.mood === 'quiet' ? 4 : 6)) % 4] : 0, sit: w.sit, h: w.h - (w.low || 0), look: w.glance > 0 && (a === 'tea' || a === 'phone') ? 1 : 0, wear: w.wear, zz: [] };
    if (tapped && o.dir > 1) o.dir = o.dir === 2 ? 1 : 0;
    if (a) { let f = A.actF(a, T, w.calm);  if (f != null) { o.act = a; o.f = f; } }   // 揮完、伸完手就放下
    if (w.bed) { o.act = 'sleep'; o.f = A.actF('sleep', w.T, w.calm); o.q = w.bed.q; o.l = w.bed.l; if (w.bed.nw) o.nw = w.bed.nw; o.wear = sleepWear(w.items, w.wear); }
    if (w.seat && w.seat.tuck && w.sit) { o.act = 'tuck'; o.f = !w.calm && w.T % 5 > 4.2 ? 1 : 0; o.sit = false; o.look = 0; o.h = 0; }   // 棉被堡壘：裡面太矮，不管在做什麼都縮著腳
    if (w.seat && w.seat.pot && w.sit) { if (w.potS !== w.seat) { w.potS = w.seat; w.potAt = w.ph; } const q = w.calm ? 9 : (w.ph - w.potAt) % POT_T; o.look = 0; o.h = 0; if (q < POT_L) { o.act = 'throw'; o.f = q < 12.6 ? Math.floor(q / 12.6 * 45) : q < 13 ? 45 : q < 13.3 ? 46 : 47; } else { o.act = 'lift'; o.f = Math.floor((q - POT_L) * 1.5) % 2; o.x = String(cupOf(w.now())); } o.top = [-22, -34, 22, -14]; }   // 拉坏機：泥和手不被機身擋住
    if (w.seat && w.seat.kt && w.sit) KT().frame(w, o); else if (w.ktY) w.ktY = 0;   // 被爐
    if (w.seat && w.seat.stand) o.sit = false;   // 站櫃台
    if (w.seat && w.seat.one) o.bagLow = 1;   // 單人椅旁邊沒有椅面：放身旁的包包改放腳邊，不要浮在空中
    const own = w.seat || w.bed; if (own && own.own) o.fk = own.id; if (own) o.fid = own.fid;
    if (!w.calm) { if (w.bed) { const c = w.T % 2.7, [sx, ox] = [[8, 2], [-12, -2], [-11, -2], [8, 2]][w.bed.dir]; [c, c - .7].forEach((q, n) => { if (q >= 0 && q < 2.1) o.zz.push([sx + Math.round(q * ox) - n, -14 - Math.floor(q * 6)]); }); } else if (o.act === 'yawn' && T > .7) o.zz.push([5, -38 - Math.floor((T - .7) * 5)]); }
    if (w.duo && w.duo.co) w.duo.co.frame(w, o);   // 來坐啦：端茶、倒茶、坐地上、只穿襪子
    return o;
  }
  // 點一下：回要講的那句（泡泡由網頁畫）；3 秒內走路、站著的會停下來揮手
  function talk(w) { if (w.seat && w.seat.kt && w.sit) return KT().say(w); if (w.seat && (w.seat.stand || w.seat.say) && w.sit && !w.guest && !w.visit) { const L = SHOPS[w.seat.say] || SHOP; w.sayT = 3; w.said = true; w.shopN = ((w.shopN == null ? -1 : w.shopN) + 1) % L.length; return L[w.shopN]; }
    if (w.seat && w.seat.pot && w.sit) { w.sayT = 3; w.said = true; if (frameOf(w).act === 'lift') return CUP[cupOf(w.now())]; w.potN = ((w.potN == null ? -1 : w.potN) + 1) % POT.length; return POT[w.potN]; }   // 拉坏機
    const o = tap(w.st, { now: w.now(), visit: w.visit, who: w.who, wear: w.wear, guest: w.guest, mood: w.mood, look: w.look, cny: w.cny }); w.sayT = 3; w.said = true; if (o.act === 'wave' && !w.path.length && !w.mv) { w.act = w.hail || 'wave'; w.T = 0; w.secs = 3; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; } return o.say; }
  // ================= 作客：兩個人（2026-12-25，開關 VISITME_ON）=================
  // 島主 h、客人 g 各自照 next() 過日子；duo 只管「一起」的事：打招呼、面對面聊天、一起坐著喝茶、一起看窗外或家具、摸貓狗時搭一句
  //   w.duty：正在一起做事，自己先不要亂跑。{ s: 位子 } 或 { wait: 1 }（站著等）
  const face2 = (w, o) => { const dx = o.i - w.i, dy = o.j - w.j; w.dir = dx - dy > 0 ? 1 : 0; };   // 轉過去：在畫面右邊的人就朝右前，左邊的就朝左前，兩張臉都看得到
  const rests = w => !w.path.length && !w.mv && !w.todo && !(w.sayT > 0), atDuty = w => !!w.duty && rests(w) && (w.duty.wait || (w.duty.s.kind === 'seat' ? w.seat === w.duty.s : !w.seat && w.base[0] === w.duty.s.cells[0][0] && w.base[1] === w.duty.s.cells[0][1]));
  const send = (w, s, o) => { const R = reach(w), c = near(R, s.ent); if (!c) return false; w.duty = { s }; w.act = ''; w.T = 0; w.hold = null; w.look = false; w.todo = Object.assign({}, o, { spot: s, end: c }); w.st.act = o.sit ? o.act : ''; w.st.going = true; w.tries = 0; setPath(w, pathOf(R, c)); if (!w.path.length) arrive(w); return true; };
  // 島主剛招呼完就低頭滑手機很失禮：客人還在旁邊（三格內）就先不滑
  function duoCalm(w, o, rnd) { const D = w.duo; if (!D || w.guest || !D.g || o.act !== 'phone' || o.sit || Math.hypot(D.g.i - w.i, D.g.j - w.j) > 3.2) return o; w.st.act = ''; return { act: '', stay: w.still, secs: 2 + rnd() * 3 }; }
  // 決定下一步以前先問：在一起做事就待著；有事要一起做就站起來等
  function duoHold(w, rnd) {
    const D = w.duo;
    if (w.duty) { if (w.seat) { act(w, { act: 'tea', sit: 1, secs: 15.4 }); w.st.act = 'tea'; return true; } w.act = ''; w.T = 0; w.secs = .4; if (w.duty.s) w.dir = w.duty.s.dir; return true; }
    if (!D.want || w.bed || D.h && D.h.bed) return false;
    if (w.seat) { if (w.now() - (w.st.sitAt || 0) < 15e3) return false; w.st.act = ''; w.st.sitAt = null; w.todo = { up: 1, act: '', stay: 1, secs: .3 }; w.sit = false; w.act = ''; glide(w, w.base[0] + .5, w.base[1] + .5); return true; }
    w.act = ''; w.st.act = ''; w.T = 0; w.secs = .4; w.ready = true; return true;
  }
  // 作客時多出來的選擇：客人到處看家具；房間太擠的時候島主不走動
  function duoNext(w, env, R, rnd) {
    if (w.still && !w.seat && !w.bed && !canSleep(w.st, env)) { if (env.seats.length && rnd() < .5) return null; if (rnd() < .4) return { act: 'phone', secs: 5.7 }; w.dir = Math.floor(rnd() * 2); return { act: '', stay: 1, secs: 3 + rnd() * 5 }; }
    if (!w.guest || w.seat || w.st.act === 'sleep') return null;
    w.st.hi = true; const V = w.S.views.filter(v => w.free(...v.one.cells[0]) && mine(w, ck(...v.one.cells[0])) && R.back.has(ck(...v.one.cells[0])) && v.id !== w.saw); if (!V.length || rnd() > (w.duo.h && !w.duo.h.bed ? .3 : .5)) return null;
    const v = V[Math.min(V.length - 1, Math.floor(rnd() * V.length))]; w.saw = v.id; return { act: '', to: v.one, secs: 3.5 + rnd() * 2.5 };
  }
  const freeFor = (w, R, s) => (s.cells || []).every(c => w.free(...c) && mine(w, ck(...c))) && (s.foot || []).every(c => mine(w, ck(...c))) && s.ent.some(c => R.back.has(ck(...c)));
  const dist = (R, s) => { const c = near(R, s.ent); return c ? pathOf(R, c).length : 99; };
  // 兩個位子怎麼分：走得少的那一種；先假裝一個人已經坐好，另一個還走得到才算
  function split(D, a, b) {
    const RH = reach(D.h), RG = reach(D.g), can = (h, g) => { if (!freeFor(D.h, RH, h) || !freeFor(D.g, RG, g)) return null; const add = (h.foot || h.cells).concat([near(RH, h.ent)]).filter(c => !D.g.group.has(ck(...c))); add.forEach(c => D.g.group.set(ck(...c), D.h)); const R2 = reach(D.g), ok = g.ent.some(c => R2.back.has(ck(...c))); add.forEach(c => D.g.group.delete(ck(...c))); if (!ok) return null; const p = dist(RH, h), q = dist(RG, g); return { h, g, far: Math.max(p, q), n: Math.max(p, q) * 1.5 + (p + q) * .3 }; };
    return [can(a, b), can(b, a)].filter(Boolean).sort((p, q) => p.n - q.n)[0] || null;
  }
  // 面對面站：畫面上一左一右、一樣高，中間隔半個人；左邊的朝右前、右邊的朝左前
  function chatSpots(D, rnd) {
    const o = [], sp = (x, y, dir) => ({ id: 'chat' + x + ',' + y, kind: 'look', dir, i: x + .5, j: y + .5, cells: [[x, y]], ent: [[x, y]] }), w = D.h, near8 = (x, y) => byStair(w, x, y), low = (x, y) => [[1, 0], [0, 1], [1, 1]].filter(([a, b]) => !w.free(x + a, y + b)).length;   // 樓梯旁邊、正後方三格內不站（扶手會擋住人）；前面有家具的少站
    for (let y = 0; y < w.rh - 1; y++) for (let x = 0; x < w.rw - 1; x++) { if (!w.free(x, y + 1) || !w.free(x + 1, y) || near8(x, y + 1) || near8(x + 1, y)) continue; const p = split(D, sp(x, y + 1, 1), sp(x + 1, y, 0)); if (p) { p.n += (low(x, y + 1) + low(x + 1, y)) * 2 + (x + 1 === w.rw - 1 || y + 1 === w.rh - 1 ? 5 : 0) + (rnd ? rnd() * 6 : 0); o.push(p); } }
    return o.sort((a, b) => a.n - b.n)[0] || null;
  }
  const pick1 = (D, k, rnd) => { const L = TALKS[k], n = D.n[k] = D.n[k] == null ? Math.floor(rnd() * L.length) : D.n[k] + 1; return L[n % L.length]; };   // 從哪一組開始隨機，之後照順序，不會連著重複
  const PET_AT = { rub: 1, belly: 3.4, off: 2.6, paw: 2.8, butt: 2.6 };   // 摸了幾秒，反應才看得出來
  const speak = (D, k, rnd) => { D.talk = { L: pick1(D, k, rnd), k: 0, t: 0, on: false }; };
  const say = (w, t) => { w.bubble = t; w.said = false; };
  function plan(D, rnd) {
    const kinds = ['tea', 'chat', 'look'].filter(k => k !== D.did).sort(() => rnd() - .5).concat(D.did ? [D.did] : []);
    for (const k of kinds) {
      let L = [];
      if (k === 'chat') { const p = chatSpots(D, rnd); if (p) L = [Object.assign(p, { say: 'chat' })]; }
      if (k === 'tea') { const by = new Map(); D.h.S.pairs.forEach(s => by.set(s.fid, (by.get(s.fid) || []).concat(s))); const P = [...by.values()], one = D.h.S.seats.filter(s => s.one && s.ent.length === 1); one.forEach((a, n) => one.slice(n + 1).forEach(b => { const d = Math.hypot(a.i - b.i, a.j - b.j); if (a.dir === b.dir && d >= 1.3 && d <= 4) P.push([a, b]); })); L = P.map(q => split(D, q[0], q[1])).filter(Boolean).map(p => Object.assign(p, { say: 'tea' })); }
      if (k === 'look') { const wh = rnd() < .5 ? 'win' : 'furn'; L = D.h.S.views.filter(v => v.two && v.id !== D.seen).map(v => { const p = split(D, v.two[0], v.two[1]); return p && Object.assign(p, { say: v.what, vid: v.id, n: p.n + (v.what === wh ? 0 : 60) + rnd() * 8 }); }).filter(Boolean); }   // 窗戶、家具各一半機會；不連看同一個
      if (!L.length) continue; const p = L.sort((a, b) => a.n - b.n)[0], o = k === 'tea' ? { act: 'tea', sit: 1, secs: 15.4 } : { act: '', secs: 1 };
      if (send(D.h, p.h, o) && send(D.g, p.g, o)) { D.kind = D.did = k; D.say = p.say; if (p.vid) D.seen = p.vid; D.ph = 1; D.t = 0; return true; } over(D, 3); return false;
    }
    return false;
  }
  // 結束（或臨時去不了）：坐著的繼續坐一下，站著的各走各的
  function over(D, cool) {
    [D.h, D.g].forEach(w => { if (!w || !w.duty) return; w.duty = null; if (w.path.length && w.todo) { w.path = w.path.slice(0, 1); w.todo = null; } w.st.going = false; if (w.seat || w.mv && w.todo && w.todo.sit) { w.st.act = 'tea'; w.st.sitAt = w.now() - 30e3; w.secs = Math.min(w.secs, w.T + 4); } else { w.st.act = ''; w.T = 0; w.secs = .5; } });
    D.kind = ''; D.talk = null; D.want = false; D.cool = cool;
  }
  // 一句一句來：網頁把上一句收掉、這一句跳出來（said）以後才開始算下一句
  function talkTick(D, dt) {
    const T = D.talk; if (!T) return; const w = D[T.L[T.k][0]], wave = q => q && q.sayT > 0; if (wave(D.h) || wave(D.g)) return;   // 有人被點到在講別的：等他講完
    if (!T.on) { say(w, T.L[T.k][1]); T.on = true; T.t = 0; return; }
    T.t += dt; if (!w.said && T.t < 7) return; if (!T.seen) { T.seen = true; T.t = 0; }
    if (T.t < 3.6) return; T.k++; T.on = T.seen = false; if (T.k >= T.L.length) D.talk = null;
  }
  function duoTick(D, dt, rnd) {
    const { h, g } = D; D.t += dt; talkTick(D, dt);
    if (g) g.mood = h ? h.bed ? 'quiet' : 'here' : D.mood;
    if (D.co && g && D.co.tick(D, dt, rnd)) return;
    if (!h || h.bed) {   // 島主不在這間、在睡、沒照過鏡子：客人自己逛，偶爾自言自語
      if (D.kind) over(D, 6); D.want = false; D.petK = ''; if (!g || g.path.length && !D.hi) return;
      if (!D.hi) { D.hi = true; D.solo = D.mood === 'alone' && !h ? 0 : g.mood === 'quiet' ? 1.5 : 4; }
      D.solo -= dt; if (D.solo <= 0 && !D.talk && g.said && !g.seat && !(g.sayT > 0) && !g.mv) { if (g.path.length) return; const first = !D.said1 && g.mood === 'alone'; D.said1 = true; D.solo = 26 + rnd() * 18; say(g, line(g.st, g.mood, { guest: true, cny: g.cny })); if (first) { g.act = g.hail; g.T = 0; g.secs = 2.2; if (g.dir > 1) g.dir = g.dir === 2 ? 1 : 0; } }
      return; }
    if (!g) return; const both = atDuty(h) && atDuty(g);
    const inK = w => w.seat && w.seat.kt && w.sit && !w.mv;
    if (!D.greeted && inK(h) && !D.kind) { if (g.path.length || D.t < 1.5) return; D.greeted = true; if (h.duty) h.duty = null; speak(D, 'kotaHi', rnd); return; }   // 島主在被爐裡：不站起來
    if (inK(h) && inK(g)) { if (!D.talk && (D.cool -= dt) <= 0) { D.cool = 26 + rnd() * 16; speak(D, 'kota', rnd); } return; }
    if (!D.greeted) {   // 進門：客人走進來，島主轉過去；走近一點，互相揮手
      if (!D.kind) { D.kind = 'greet'; D.ph = 0; D.t = 0; }
      if (D.ph === 0) { [h, g].forEach(w => { if (!w.duty && rests(w) && !w.act && !w.seat && !w.hold) w.duty = { wait: 1 }; }); D.want = !(h.duty && g.duty); if (h.duty) face2(h, g);   // 坐著的、在忙的先站起來
       
        if (!both || D.t < .8) { if (D.t > 60) { D.greeted = true; over(D, 8); } return; }
        D.want = false;
        const p = chatSpots(D); D.ph = 1; D.t = 0; if (p && p.far <= 5 && !(send(h, p.h, { act: '', secs: 1 }) && send(g, p.g, { act: '', secs: 1 }))) { h.duty = g.duty = { wait: 1 }; } return; }
      if (D.ph === 1) { const lost = [h, g].some(w => !w.duty || rests(w) && !atDuty(w)); if (!both && !lost && D.t < 16) return; if (!both) [h, g].forEach(w => { if (w.path.length) w.path = w.path.slice(0, 1); w.todo = null; w.duty = { wait: 1 }; });
        D.ph = 2; D.t = 0; return; }
      if (D.ph === 2) { if (!both) return;
        if (Math.hypot(h.i - g.i, h.j - g.j) < 1.4 && (D.back = (D.back || 0) + 1) < 4) for (const [w, o] of [[g, h], [h, g]]) { const c = reach(w).list.find(([x, y]) => { const d = Math.hypot(x + .5 - o.i, y + .5 - o.j); return d >= 1.4 && d < 3.2; }); if (c && send(w, { id: 'back', kind: 'look', dir: w.dir, i: c[0] + .5, j: c[1] + .5, cells: [c], ent: [c] }, { act: '', secs: 1 })) { D.ph = 1; D.t = 0; return; } }   // 走不到面對面的位子：至少退開一步
        [h, g].forEach((w, n) => { face2(w, n ? h : g); act(w, { act: w.hail, secs: 2.6 }); }); D.ph = 3; D.t = 0; speak(D, g.cny == null ? 'greet' : 'greet:' + cnyOf(g.cny), rnd); return; }
      if (D.talk) return; D.greeted = true; over(D, 5 + rnd() * 5); return; }
    if (D.kind) {
      const lost = [h, g].some(w => !w.duty || rests(w) && !atDuty(w));
      if (D.ph === 1) { if (both) { D.ph = 2; D.t = 0; } else if (lost || D.t > 30) over(D, 6 + rnd() * 6); return; }
      if (lost && !(h.sayT > 0 || g.sayT > 0)) { over(D, 6 + rnd() * 6); return; }
      const wait = D.kind === 'tea' ? 2.5 : .8; if (D.ph === 2) { if (D.t > wait) { speak(D, D.say === 'chat' && cnyOf(g.cny) === 'new' && rnd() < .6 ? 'chat:new' : D.say, rnd); D.ph = 3; D.t = 0; } return; }
      if (!D.talk && D.t > (D.kind === 'tea' ? 24 : D.kind === 'look' ? 9 : 0)) over(D, 14 + rnd() * 14); return; }
    [h, g].forEach(w => { if (w.duty) w.duty = null; });   // 沒有在一起做事：不該還綁著
    if (g.act !== 'pet') D.pet = false; else if (!D.pet) { D.pet = true; if (!D.talk && rnd() < .7) { D.petK = 'pet:' + g.petK; D.petT = PET_AT[g.petK] || 1; } }   // 客人在摸：等牠真的做出反應，再搭一句
    if (D.petK && (D.petT -= dt) <= 0) { if (!D.talk) speak(D, D.petK, rnd); D.petK = ''; } if (D.petK) return;
    if (D.talk) return; D.cool -= dt; if (D.cool > 0) return;
    if (h.still) { D.cool = 20 + rnd() * 10; speak(D, 'chat', rnd); return; }   // 房間太擠：原地聊
    if (!D.want) { D.want = true; D.t = 0; h.ready = g.ready = false; }
    const set = w => w.ready && rests(w) && !w.act && !w.hold && !w.seat;
    if (set(h) && set(g)) { D.want = false; if (!plan(D, rnd)) D.cool = 12; [h, g].forEach(w => { if (!w.duty) w.secs = Math.min(w.secs, w.T + .5); }); } else if (D.t > 40) { D.want = false; D.cool = 8; }
  }
  // 作客那天島主在哪一間：半夜在有床的那間睡，其他時候在客人第一次走進的那間。floors：X.floorsOf(s)；busy：客房睡著朋友的床
  function hostRoom(s, first, now, busy = () => false) { if (isNight(now)) for (const f of X.floorsOf(s)) for (const r of f.rooms) if (X.placedIn(s, r.id).some(t => BEDS[t.key] && !busy(t.id))) return r.id; return first; }
  // 兩位一起進場：host 沒有（沒照過鏡子、在別間）就只有客人；只剩一格空地就只留島主。回 [島主, 客人] 裡有的
  function visitors(host, guest, ctx) {
    const C = Object.assign({}, ctx, { two: true, group: ctx.group || new Map() }), kp = q => q && q.keep && q.keep.room === ctx.room.id, off = w => { if (w) w.claims.forEach(kk => { if (C.group.get(kk) === w) C.group.delete(kk); }); }; let h = null, g = null;
    if (host && kp(host)) h = walker(host, C); g = walker(guest, C); if (host && !h) { h = walker(host, Object.assign({ by: g && g.base }, C)); if (!h && g) { off(g); g = null; h = walker(host, C); } }
    const o = guest.keep && guest.keep.duo, both = o && (!h || h.kept) && g && g.kept, D = Object.assign({ n: {}, greeted: false, cool: 6, did: '', co: null, ord: null, mood: guest.mood || '', solo: 4, hi: false, said1: false }, o ? both ? o : { n: o.n, greeted: o.greeted, did: o.did, said1: o.said1 } : {}, { h, g, want: false, last: g || h, mood: guest.mood || '', co: guest.co || null }); if (!both) Object.assign(D, { kind: '', talk: null, t: 0, ph: 0 });
    if (!both) [h, g].forEach(w => { if (w) w.duty = null; }); if (h && !D.greeted && !both && !h.kept) h.duty = { wait: 1 }; if (h && !h.kept) h.st.hi = true;
    if (h && host.abed && !h.bed && !h.kept) { const b = h.S.beds.find(s => s.ent.some(c => h.free(...c))); if (b) { h.st.enterAt = h.now() - HOUR; if (canSleep(h.st, { now: h.now(), beds: [b] })) { h.bed = b; h.st.bed = b; h.st.act = 'sleep'; h.st.sleepy = true; h.act = 'sleep'; h.secs = 60; h.T = 3; h.i = b.i; h.j = b.j; h.z = b.z; h.dir = b.dir; h.path = []; h.duty = null; claim(h); } } }   // 半夜來的：島主早就睡了
    if (h) { const n = reach(h).list.length; h.still = n + (g ? reach(g).list.length : 0) < 18; }   // 能走的地方太少：島主待著，客人走
    [h, g].forEach(w => { if (w) w.duo = D; }); return [h, g].filter(Boolean);
  }
  // 泡泡左邊的大頭照（64×64 的圖片網址）
  const faces = new Map();
  function face(who, wear, mood = 'smile') { const id = JSON.stringify([who, wear, mood]); if (faces.has(id)) return faces.get(id); const c = root.document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); root.XiaodaoAvatar.portrait(who, wear, mood).forEach(([a, b, q]) => { x.fillStyle = q; x.fillRect(a, b, 1, 1); }); const u = c.toDataURL(); if (faces.size > 24) faces.clear(); faces.set(id, u); return u; }

  // 泡泡裡的字：放不下時只在逗號、句號後面換行，| 是先從這裡換
  const wrap = t => { const b = q => `<span style="display:inline-block">${q}</span>`; return t.split('|').map(p => b((p.match(/[^，。]+[，。]*/g) || [p]).map(b).join(''))).join(''); };

  const kit = { exit, ck, mine, reach, near, pathOf, send, glide, center, over, freeFor, chatSpots, speak, line, petOk, petSpot, act, seatsOf, pairOf, fail, claim };   // 給 xiaodao-guest.js 用
  root.XiaodaoMe = { kit, goSit, CNY, cnyDay, cnyOf, gongDay, visitors, hostRoom, GUEST, TALKS, PAIRS, wrap, SAY, JOBSAY, SLEEP, PAJAMA, SEATS, BEDS, PLANTS, enter, next, tap, line, linesOf, mirror, canSleep, sleepWear, hourOf, rich, hatted, spotsOf, fronts, walker, leave, petH, tick, frameOf, talk, face };
})(typeof window !== 'undefined' ? window : globalThis);
