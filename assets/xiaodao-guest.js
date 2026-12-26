// 來坐啦（2026-12-26，開關 GUEST_ON，現在只有 ?preview 看得到）：去朋友家可以真的坐下來
//   點家具，自己的小人走過去坐；點貓狗走過去摸；點窗戶、魚缸走過去看；島主端茶過來倒、一起坐；屋裡沒有椅子就坐在地上喝
//   進門先脫鞋（鞋放在門口、腳上剩襪子），出門時穿回去、島主送客。自己家門口擺最近來過的朋友的鞋
//   純畫面：不存檔、不送後端、不改朋友的家具。接在 xiaodao-me.js 的 duo（D.co）上，兩個人平常怎麼聊天、走動照舊在那邊
//   說明在 docs/pages/xiaodao.md「來坐啦」
(function (root) {
  const Me = () => root.XiaodaoMe, K = () => root.XiaodaoMe.kit;

  // ---------- 台詞（| 是先從這裡換行）----------
  const SAY = {
    sit: ['坐下來才發現，|剛剛一直踮著腳', '這個角度看你家，|好像大了一點', '我坐這裡可以嗎。|已經坐了', '我坐一下就好。|外套已經掛好了'],
    floor: ['坐地上最好，|不會再掉下去', '地板擦得很滑，|我差點坐到隔壁去', '坐在地上喝茶，|好像在野餐', '東西掉了也不用撿，|本來就在地上'],
    pet: ['牠在聞我的襪子，|先不要動', '牠用頭撞我的手。|好，我繼續', '牠叫什麼名字。|我先叫牠你好', '蹲到腳麻了，|牠沒有要讓我起來', '我帶了零食。|牠早就知道了'],
    drink: ['好燙。|我先假裝在喝', '喝到茶葉了，|吞下去比較有禮貌', '這個杯子好喝。|不是，茶好喝', '我留一口，|不然又要倒', '有餅乾嗎。|我只是問問'],
    self: ['自己倒自己喝。|我對自己很客氣', '杯子在第二個櫃子，|我是猜的', '茶包只剩一包，|我泡淡一點'],   // 島主不在這間、沒照過鏡子：自己倒
    bye: ['我走囉。|這次是真的', '我先走了。|下一班船還有四十分鐘', '鞋子呢。|喔，在這裡', '不用送，|門口才三步', '我走了。|杯子放水槽，泡著'],
    pour: ['杯子洗過了。|昨天洗的', '倒太滿了。|先不要拿起來', '手先不要動，|我倒茶不太準', '家裡有兩種茶，|熱的跟放涼的', '這壺泡太久了，|顏色有點像醬油'],
    send: ['到家不用講，|我看得到你的船', '慢走。|那塊地板我也滑過', '東西都帶了嗎。|上次的雨傘還在我這裡', '下次不用按電鈴，|反正壞了', '我在這裡看你走，|比較省力'],   // 最後一句只在島主坐著的時候講
    fish: ['牠們一直看我。|到底是誰在缸裡', '有一隻躲起來了。|我也會', '這隻嘴巴一直動，|應該是在跟我說話'],
    seat: ['有貓。|那我站著好了', '這個位子有貓了。|我懂規矩'],
    mine: ['我的鞋。|等一下要記得穿回去', '左右腳沒有擺反。|我看過了'],
  };
  // 自己家門口的鞋：這雙是誰的。人已經回去了，鞋還在
  const WHOSE = {   // 每款兩句；門口有兩雙同款的，第二雙講第二句
    slip: [n => `${n}的拖鞋。穿拖鞋搭船來的，應該沒有想很久`, n => `${n}的拖鞋。有一隻被風吹翻了，我有扶正`], canvas: [n => `${n}的布鞋。鞋帶沒解開，是直接踩掉的`, n => `${n}的布鞋。鞋帶綁了蝴蝶結，兩邊不一樣大`],
    leather: [n => `${n}的皮鞋。說來坐一下，穿得像要開會`, n => `${n}的皮鞋。擦得很亮，走過草地就算了`], rain: [n => `${n}的雨鞋。那天好像沒有下雨`, n => `${n}的雨鞋。裡面是乾的，算有用`],
    sandal: [n => `${n}的涼鞋。倒出來的沙子，可以種一盆仙人掌`, n => `${n}的涼鞋。放在草地上，螞蟻已經進去看過了`], fluff: [n => `${n}的毛毛鞋。遠遠看，以為是兩隻寵物`, n => `${n}的毛毛鞋。下過雨會變兩倍大`],
  };
  const AGAIN = ['回去的時候，穿走的是我的拖鞋', '已經通知失主了，失主說先放著', '先放著，下次來就有得穿'];

  // ---------- 六款鞋：一隻一隻畫，鞋尖朝左下、鞋口在右上（鞋口的深色 d、裡面 i 都看得到）；第二隻往右下挪 ----------
  //   o 描邊、b 本色、h 亮、s 暗、w 白、d 鞋口裡面、i 鞋墊、e 鞋底
  const SHOE = {
    slip: { n: '拖鞋', c: [['#9fc3d8', '#5f8197'], ['#e2b0a4', '#9c6d62'], ['#b9cba0', '#768a5e']], i: '#efe0c2', rows: ['.....ooo.', '...ooiiio', '..obhiiio', '.obhbbiio', 'obhbbbso.', 'obbbbso..', '.eeeeo...'] },
    canvas: { n: '布鞋', c: [['#d98274', '#8f4d44'], ['#7f9fc6', '#4d6688'], ['#e0bd6a', '#95783a']], i: '#f3ead8', rows: ['.....ooo.', '....obddo', '...ohbddo', '..owhwbbo', '.wwhwbbeo', 'owwbbeeo.', '.eeeeo...'] },
    leather: { n: '皮鞋', c: [['#3d3f49', '#1d1e25'], ['#473a40', '#241b20'], ['#39455a', '#1a212e']], i: '#d9c39c', rows: ['.....ooo.', '....odiio', '..ooobiio', '.obbwwbbo', 'obwbbbbeo', 'obbbbbeo.', 'obbbbeo..', '.oooo....'] },
    rain: { n: '雨鞋', c: [['#efcf5c', '#a07e26'], ['#8fbf9d', '#517a5e'], ['#e39a86', '#98584a']], i: '#8d7a52', rows: ['....oooo.', '...obdddo', '...ohbbbo', '...ohbbso', '...ohbbso', '..obhbbso', '.obhbbbso', 'obhbbbso.', '.eeeeo...'] },
    sandal: { n: '涼鞋', c: [['#7fb5ae', '#47766f'], ['#dd98a4', '#8f5663'], ['#a7b55f', '#66722f']], i: '#f0dfbe', rows: ['.....ooo.', '....obiso', '...oiibbo', '..obbiio.', '.oibbbio.', 'oiiibbo..', '.eeeeo...'] },
    fluff: { n: '毛毛鞋', c: [['#f3e4d6', '#b59a86'], ['#ecc9cf', '#a97f88'], ['#cfd6e6', '#8089a0']], i: '#a98f7e', rows: ['....oooo..', '..oohdddo.', '.ohhbdddo.', 'ohwhbbbbso', 'obhhwbbsbo', 'obbbbbsbo.', '.obsbsoo..', '..ooo.....'] },
  };
  const KINDS = Object.keys(SHOE), PAIR = [6, 3];
  const hex = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), mix = (a, b, t) => { const p = hex(a), q = hex(b); return '#' + p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // 一雙鞋的顆 [[x, y, 色]…]：(0, 0) 是兩隻中間的地上；底下一小圈淡影子（色後面帶透明）
  const memo = new Map();
  function shoes(k, c = 0) {
    const id = k + c; if (memo.has(id)) return memo.get(id); const S = SHOE[k], [b, o] = S.c[c % S.c.length], P = { o, b, h: mix(b, '#ffffff', .42), s: mix(b, o, .42), w: '#fbf7ee', d: mix(o, '#2a2024', .35), i: S.i, e: mix(o, '#f3ead8', .5) }, h = S.rows.length, w = Math.max(...S.rows.map(r => r.length)), M = new Map(), X0 = -Math.round((w + PAIR[0]) / 2), Y0 = 3 - h - 1;
    [[0, 0], PAIR].forEach(([dx, dy]) => S.rows.forEach((r, v) => [...r].forEach((ch, u) => { if (ch !== '.') { const x = X0 + u + dx, y = Y0 + v + dy; M.set(x + ',' + y, [x, y, P[ch]]); } })));
    memo.set(id, [...M.values()]); return memo.get(id);
  }
  // 鞋底下的小踏墊（淡麻色、兩條邊線）：木地板、草地上鞋子才看得清楚
  const RUG = (() => { const o = []; for (let y = -8; y <= 8; y++) for (let x = -16; x <= 16; x++) { const p = (x / 2 + y) / 2, q = (y - x / 2) / 2, d = Math.max(Math.abs(p) / 5.6, Math.abs(q) / 3.6); if (d > 1) continue; o.push([x, y + 1, Math.abs(p) > 4.6 ? '#d9c8a4' : Math.abs(p) > 3.6 && Math.abs(p) < 4.2 ? '#b9715f' : (x + y * 3) % 4 ? '#efe4ca' : '#e4d6b6']); } return o; })();
  // 名字 → 哪一款、哪個顏色：同一個名字永遠同一雙，沒有機率。最近來過的名單裡只有名字和頭像，沒有島碼
  const clean = n => Array.from(String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 12).join('') || '旅人';
  const shoeOf = name => { let h = 2166136261; for (const ch of clean(name)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } h = Math.imul(h ^ h >>> 16, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); h = (h ^ h >>> 16) >>> 0; return { k: KINDS[h % 6], c: Math.floor(h / 6) % 3 }; };

  // ---------- 姿勢：xiaodao-avatar.js 的 pose() 會來這裡找（carry 端著茶壺、pour 倒茶、cup 端著空杯子等、ftea 坐在地上喝茶）----------
  const POT = { c: '#b0664a', h: '#d08c6c', s: '#8a4a35', k: '#e8c98a', o: '#5a2f24' };
  const DOWN = [[-4, 0, -1, 0], [-4, 1, -1, 0], [-4, 2, -1, 0], [-4, 3, -1, 0], [-5, 4, -1, 0]];
  const hand = (G, L) => L.forEach(([a, b]) => G.set(G.X(a), G.Y(b), 'hand' + G.far, G.HANDC));
  const cupAt = (G, x, y, full, f) => { G.prop([full ? '.ttt' : '.iii', '.www', 'cwww', '.www'], x, y - 1, { w: '#f3efe6', t: '#b07a42', i: '#cfc6b6', c: '#a59a8c' }); hand(G, [[x + 4, y + 1], [x + 4, y + 2], [x + 3, y + 3], [x + 2, y + 3]]); if (full && f < 2) { G.glow(x + 1 + f, y - 3, '#ffffffb0'); G.glow(x + 2 - f, y - 4, '#ffffff90'); } };
  const ACT = {
    carry(G) { const bk = G.front ? 0 : -1; G.arm(G.far, [...DOWN, [-6, 4, 0, 1], [-7, 4, 0, 1], [-8, 4, 0, 1], [-9, 4, 0, 1]], [], [-9, 5]);
      G.prop(['....k...', '..hccc..', 's.hcccss', 'schccc.s', '.scccss.', '..ssss..'], -15, bk, POT, POT.o); hand(G, [[-8, 2 + bk], [-8, 3 + bk], [-9, 5 + bk], [-10, 5 + bk]]); },
    pour(G) { const lo = G.o.h | 0, bk = (G.front ? 0 : -1) + lo, f = G.f; G.arm(G.far, [[-4, 0, -1, 0], [-4, 1, -1, 0], [-5, 1, 0, 1], [-6, 1, 0, 1], [-7, 1, 0, 1], [-8, 1, 0, 1], [-9, 1, 0, 1], [-9, 1, 0, 1], [-10, 1, 0, 1]].map(([a, b, c, d], n) => [a, b + Math.round(lo * n / 8), c, d]), [], [-10, 2]);
      G.prop(['.....ss.', '..kccc.s', '..hcccs.', '.hcccss.', 's.cccs..', 'ss.ss...'], -17, -3 + bk, POT, POT.o); hand(G, [[-10, -1 + bk], [-9, -1 + bk], [-10, 0 + bk]]);
      for (let v = 0; v < 7; v++) { G.glow(-17, 4 + v + bk, v % 3 === f ? '#e2b77e' : '#b07a42'); } },
    cup(G) { G.arm(G.far, [...DOWN, [-6, 5, 0, 1], [-7, 5, 0, 1], [-7, 5, 0, 1], [-8, 5, 0, 1]], [], [-10, 7]); cupAt(G, -11, 2 + (G.front ? 0 : -1), false, 0); },
    ftea(G) { const f = G.f, up = f === 3 ? 2 : f === 2 ? 1 : 0, y = [3, 0, -4][up], x = [-10, -9, -6][up]; if (up === 2) G.shut();
      G.arm(G.far, up === 2 ? [[-4, 0, -1, 0], [-5, 1, -1, 0], [-5, 2, -1, 0], [-6, 3, 0, 1], [-6, 2, -1, 0], [-6, 1, -1, 0], [-6, 0, -1, 0]] : [[-4, 0, -1, 0], [-5, 1, -1, 0], [-5, 2, -1, 0], [-6, 3, -1, 0], [-6, 4 - up, 0, 1], [-7, 4 - up * 2, 0, 1]], [], 0, 0, 1); cupAt(G, x, y, !G.o.empty, f); },
  };

  // ---------- 這次作客（進屋到出門）：網頁每次進屋 create() 一個，掛在客人的 co ----------
  //   entry：從哪一間進門（鞋只擺在那間）；name：自己的名字（跟朋友家門口看到的是同一雙）；calm：減少動態
  function create(o = {}) {
    const st = { entry: o.entry || null, off: false, t: 0, auto: 0, n: Object.assign({}, o.n), left: false, bye: null }, my = shoeOf(o.name), calm = !!o.calm;
    const pick = (k, ok) => { const L = SAY[k]; let t; do { st.n[k] = st.n[k] == null ? 0 : st.n[k] + 1; t = L[st.n[k] % L.length]; } while (ok && !ok(t)); return t; };
    const one = (D, who, t) => { D.talk = { L: [[who, t]], k: 0, t: 0, on: false }; };
    const awake = D => D.h && !D.h.bed && !(D.h.day), idle = w => !w.path.length && !w.mv && !w.todo;
    const at = (w, s) => !!s && idle(w) && (s.kind === 'seat' ? !!w.seat && w.seat.id === s.id : !w.seat && s.cells && w.base[0] === s.cells[0][0] && w.base[1] === s.cells[0][1]);
    // 先把手邊的事放下：坐著的站起來、蹲著的站好、走到一半的停下來。回 true 才能派去別的地方
    function drop(w) {
      if (w.sayT > 0) w.sayT = 0; if (w.mv) return false; w.g = ''; w.hang = 0;
      if (w.seat) { K().exit(w); w.duty = { wait: 1 }; w.st.act = ''; w.st.sitAt = null; w.sit = false; w.act = ''; w.todo = { up: 1, act: '', stay: 1, secs: .2 }; K().glide(w, w.base[0] + .5, w.base[1] + .5); return false; }
      if (w.hold || Math.abs(w.i - w.base[0] - .5) + Math.abs(w.j - w.base[1] - .5) > .02 && !w.path.length) { w.act = ''; w.look = false; w.hold = null; w.st.act = ''; w.duty = { wait: 1 }; w.todo = { back: 1 }; K().glide(w, w.base[0] + .5, w.base[1] + .5); return false; }
      w.path = []; w.todo = null; w.act = ''; w.st.act = ''; w.st.going = false; w.look = false; w.over = 0; w.duty = { wait: 1 }; return true;
    }
    const busy = (w, s) => s.kind === 'seat' && root.XiaodaoMood && root.XiaodaoMood.onSeat(w.pets, s.fid);
    const cost = (w, R, s) => { const c = K().near(R, s.ent); return c ? K().pathOf(R, c).length : 1e9; };
    // 這一件（或這間）能坐哪裡：島主在的話先挑兩個人都坐得下的
    function seatFor(D, fid) {
      const w = D.g, R = K().reach(w), S = w.S, ok = s => (!fid || s.fid === fid) && (w.seat && w.seat.id === s.id || K().freeFor(w, R, s)), own = w.seat && (!fid || w.seat.fid === fid) ? w.seat : null; if (own) return own;
      const kt = S.seats.filter(s => s.kt && ok(s)); if (!fid && kt.length || kt.some(s => s.fid === fid)) return kt.sort((a, b) => a.back - b.back)[0];   // 有被爐就坐被爐（2026-12-26）
      const best = L => L.filter(ok).sort((a, b) => (busy(w, a) ? 50 : 0) + cost(w, R, a) - (busy(w, b) ? 50 : 0) - cost(w, R, b))[0]; return awake(D) && best(S.pairs || []) || best(S.seats) || best(S.pairs || []);
    }
    // 坐地上：兩個人一左一右；島主不在就自己找一格
    function floorFor(D, c) {
      const w = D.g, sp = ([x, y], dir) => ({ id: 'floor' + x + ',' + y, kind: 'look', dir, i: x + .5, j: y + .5, cells: [[x, y]], ent: [[x, y]] });
      if (!c && awake(D)) { const p = K().chatSpots(D); if (p) return { s: Object.assign({}, p.g, { id: 'floor' }), h: p.h }; }
      const R = K().reach(w), okc = q => R.back.has(K().ck(...q)), L = c ? okc(c) ? [c] : [] : R.list.filter(([x, y]) => x < w.rw - 1 && y < w.rh - 1); if (!L.length) return null;
      const mid = L.slice().sort((a, b) => Math.hypot(a[0] - w.rw / 2, a[1] - w.rh / 2) - Math.hypot(b[0] - w.rw / 2, b[1] - w.rh / 2))[0]; let h = null, dir = 0;
      if (awake(D)) { const RH = K().reach(D.h); for (const [dx, dy, a, b] of [[1, -1, 1, 0], [-1, 1, 0, 1]]) { const q = [mid[0] + dx, mid[1] + dy]; if (RH.back.has(K().ck(...q))) { dir = a; h = sp(q, b); break; } } } return { s: sp(mid, dir), h };
    }
    function start(D, ord) { K().over(D, 99); D.greeted = true; D.want = false; D.petK = ''; D.pet = false; if (D.h) { D.h.g = ''; D.h.rush = 0; } D.g.g = ''; D.g.rush = D.g.mood === 'quiet' ? 0 : 1.4; D.ord = Object.assign({ ph: 'go', t: 0, hp: '', ht: 0, tries: 0 }, ord); D.g.duty = { wait: 1 }; return true; }
    function end(D, cool) { const O = D.ord; D.ord = null; [D.h, D.g].forEach(w => { if (w) { w.g = ''; w.rush = 0; w.over = 0; } }); K().over(D, cool == null ? 14 : cool); if (O && O.kind === 'pet') D.g.look = false; }
    // 島主站哪裡倒茶：客人旁邊一步，臉朝著鏡頭、不要整個疊在客人身上
    function pourSpot(D) {
      const h = D.h, g = D.ord.s, no = new Set((g.ent || []).concat(g.cells || [], g.foot || []).map(c => K().ck(...c))), R = K().reach(h), L = R.list.filter(([x, y]) => { const d = Math.hypot(x + .5 - g.i, y + .5 - g.j); return d > .95 && d < 2.3 && !no.has(K().ck(x, y)); }); if (!L.length) return null;
      const c = L.map(([x, y]) => { const dx = g.i - x - .5, dy = g.j - y - .5, flat = Math.abs(dx - dy) * 12, dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 0 : 2; return { c: [x, y], dir, n: Math.hypot(dx, dy) * 2 + (flat < 13 ? 9 : 0) + (dir > 1 ? 4 : 0) + K().pathOf(R, [x, y]).length * .15 + (x > h.rw - 2 || y > h.rh - 2 ? 2 : 0) }; }).sort((a, b) => a.n - b.n)[0];
      return { id: 'pour', kind: 'look', dir: c.dir, i: c.c[0] + .5, j: c.c[1] + .5, cells: [c.c], ent: [c.c] };
    }
    function besideSeat(D) {
      const { h, g } = D, R = K().reach(h), O = D.ord, L = (h.S.pairs || []).filter(s => g.seat && s.fid === g.seat.fid && s.id !== g.seat.id && Math.hypot(s.i - g.seat.i, s.j - g.seat.j) > 1.2).concat(h.S.seats.filter(s => !s.stand && !s.pot && Math.hypot(s.i - g.i, s.j - g.j) > (s.fid === g.seat.fid ? 1.45 : 1.25) && Math.hypot(s.i - g.i, s.j - g.j) < 5.5));
      const ok = s => s.ent.some(c => R.back.has(K().ck(...c))) && (s.foot || []).every(c => K().mine(h, K().ck(...c)) || g.seat && s.fid === g.seat.fid && h.group.get(K().ck(...c)) === g);   // 同一張沙發：中間那格是客人的腳邊，可以一起用
      return L.filter(s => ok(s) && !busy(h, s)).sort((a, b) => Math.hypot(a.i - g.i, a.j - g.j) - Math.hypot(b.i - g.i, b.j - g.j))[0] || null;
    }
    // 島主這邊：端著茶壺走過來 → 倒 → 找地方一起坐
    function hostTick(D, dt, rnd) {
      const h = D.h, g = D.g, O = D.ord; O.ht += dt; if (!awake(D)) { O.hp = 'no'; return; }
      if (O.hp === '') { if (!drop(h)) return; const s = O.kind === 'floor' && O.hs || pourSpot(D); if (!s || h.still && O.kind !== 'floor' || !K().send(h, s, { act: '', secs: 1 })) { O.hp = 'no'; h.duty = null; h.secs = .5; return; } h.g = 'carry'; h.rush = 1.4; O.hs1 = s; O.hp = 'come'; O.ht = 0; return; }
      if (O.hp === 'come') { if (at(h, O.hs1)) { h.dir = O.hs1.dir; if (O.ph !== 'on' || !O.said || D.talk || O.t < 1.2) { O.ht = 0; return; } h.rush = 0; h.over = 1.6; h.g = 'pour'; O.hp = 'pour'; O.ht = 0; one(D, 'h', pick('pour')); } else if (O.ht > 26 || idle(h) && O.ht > 1 && !(h.sayT > 0)) { O.hp = 'no'; h.g = ''; h.duty = null; } return; }
      if (O.hp === 'pour') { if (O.ht < (calm ? 1.6 : 2.6)) return; O.tea = true; O.dt = 0; h.over = 0; h.g = ''; O.hp = 'sit'; O.ht = 0; if (O.kind === 'floor') { h.g = 'ftea'; O.hp = 'with'; return; }
        O.hs2 = null; return; }
      if (O.hp === 'sit' && !O.hs2) { if (!drop(h)) return; const s = besideSeat(D); O.ht = 0; if (!s || !K().send(h, s, { act: '', sit: 1, secs: 15.4 })) { O.hp = 'stand'; return; } O.hs2 = s; return; }
      if (O.hp === 'sit') { if (at(h, O.hs2)) { O.hp = 'with'; h.g = 'tea'; O.ht = 0; } else if (O.ht > 18 || idle(h) && O.ht > 1 && !(h.sayT > 0)) { O.hp = 'stand'; h.duty = { wait: 1 }; } return; }
      if (O.hp === 'stand' && O.ht > 7) { O.hp = 'no'; h.duty = null; h.g = ''; h.secs = Math.min(h.secs, h.T + .5); }   // 沒有別的位子：站一下，去做自己的事
    }
    function tick(D, dt, rnd) {
      const g = D.g, h = D.h; if (g.day || h && h.day) return false;   // 貓當家那天聽貓的
      if (!st.entry) st.entry = g.room;
      // 出門：走到門口、蹲下來穿鞋、互相揮手
      if (st.bye) { byeTick(D, dt); return true; }
      if (!st.off) {   // 進門：走到門裡面那一格，蹲下來脫鞋
        if (g.room !== st.entry) { st.off = true; return false; } if (!idle(g) || g.sayT > 0) return !!D.ord; st.t += dt; g.duty = { wait: 1 }; g.g = 'kneel'; if (st.t < (calm ? .1 : 1.1)) return true; st.off = true; g.g = ''; g.duty = null; g.secs = Math.min(g.secs, g.T + .4); if (h && h.duty && !h.duty.wait) h.duty = null; }
      const O = D.ord;
      if (!O) {   // 沒有被點：打完招呼坐一次，之後照平常；沒有椅子的屋子，隔一陣子再坐回地上
        const ready = h && !h.bed ? D.greeted && !D.kind && !D.talk : g.said && !D.talk; if (!ready || g.sayT > 0 || h && h.sayT > 0 || g.act === 'pet') return false; st.auto += dt; const none = !g.S.seats.length; if (st.auto < (st.sat ? 45 : h && !h.bed ? 2.5 : 5) || st.sat && !none) return false; st.auto = 0; st.sat = true;
        const s = none ? null : seatFor(D); if (s && !busy(g, s)) return start(D, { kind: 'sit', s }); if (none) { const f = floorFor(D); if (f) return start(D, { kind: 'floor', s: f.s, hs: f.h }); } return false; }
      O.t += dt; if (g.look && O.kind !== 'look') g.look = false;
      if (O.ph === 'go') {
        if (O.kind === 'pet') { if (!drop(g)) return true; const R = K().reach(g), p = g.pets.find(q => q.t.id === O.pid), s = K().petOk(p) ? K().petSpot(g, R, p) : null; if (!s) { if (p && !p.spot && !p.move && !p.greet) { if (p.path.length) { p.path = p.path.slice(0, 1); p.goal = null; } else if (!(p.md && p.md.k) && !(p.sayT > 0) && p.act !== 'sleep') { p.act = 'sit'; p.actT = Math.max(p.actT, 2); } } if (O.t > 14 || !p) end(D, 3); return true; } /* 牠還在走：走完這一步就停下來等 */ O.s = s; if (K().send(g, s, { act: 'pet', secs: 6.8 })) { O.ph = 'way'; O.t = 0; } else if (++O.tries > 6) end(D, 3); return true; }
        if (O.kind === 'sit' && g.seat && g.seat.id === O.s.id && !g.mv) { O.ph = 'on'; O.t = 0; O.st = 0; g.duty = { s: O.s }; return true; }
        if (!drop(g)) return true; if (O.s.kind === 'seat' && busy(g, O.s) && O.tries) { one(D, 'g', pick('seat')); end(D, 6); return true; }
        if (!K().send(g, O.s, O.kind === 'sit' ? { act: '', sit: 1, secs: 15.4 } : { act: '', secs: 1 })) { if (++O.tries > 8) end(D, 3); return true; } O.ph = 'way'; O.t = 0; return true; }
      if (O.ph === 'way') {
        if ((O.kind === 'sit' || O.kind === 'floor') && O.t > 1.2 && awake(D) && !(O.s.stand || O.s.tuck || O.s.pot || O.s.kt)) hostTick(D, dt, rnd);
        if (O.kind === 'pet' && g.path.length < 3) { const p = O.s.pet; if (K().petOk(p) && !p.spot && p.act !== 'sleep') { p.act = 'sit'; p.actT = Math.max(p.actT, 1.2); } }   // 走到旁邊以前，牠先停下來坐好，手再伸過去
        if (O.kind === 'pet' ? g.act === 'pet' && !g.mv : at(g, O.s)) { O.ph = 'on'; O.t = 0; O.st = 0; g.rush = 0; if (O.s.kind === 'look') g.dir = O.s.dir; if (O.kind === 'floor') g.g = 'ftea'; if (O.kind === 'look') g.look = O.what === 'win' ? 'win' : 'furn'; return true; }
        if (idle(g) && !(g.sayT > 0) && O.t > .5 || O.t > 30) { if (++O.tries < 3) { O.ph = 'go'; O.t = 0; } else { if (O.s && O.s.kind === 'seat' && busy(g, O.s)) one(D, 'g', pick('seat')); end(D, 5); } } return true; }
      // 到了
      if (O.kind === 'pet') { const m = O.s.pet.md; if (m && m.by === g && m.k === 'off') { m.k = 'rub'; g.petK = g.st.cat = 'rub'; g.st.after = 0; }   // 客人摸的時候貓不走開（自己家裡照舊會走）
        if (!O.said && O.t > 1.2) { O.said = true; one(D, 'g', pick('pet')); } if (g.act !== 'pet' && O.t > 1) { const k = 'pet:' + g.petK; end(D, 8); if (awake(D) && Me().TALKS[k] && !D.talk && rnd() < .5) K().speak(D, k, rnd); } return true; }
      if (O.kind === 'look') { if (!O.said && O.t > .8) { O.said = true; one(D, 'g', O.fish ? pick('fish') : K().line(g.st, O.what === 'win' ? 'win' : 'look', { guest: true })); } if (O.t > 9 && !D.talk) end(D, 6); return true; }
      if (O.kind === 'stand') { if (O.t > 5) end(D, 4); return true; }
      // 坐著：先講一句，島主來倒茶；島主不在就自己倒
      if (!O.said && O.t > .5) { O.said = true; const quiet = g.mood === 'quiet'; one(D, 'g', quiet ? K().line(g.st, 'quiet', { guest: true }) : O.s.kt ? root.XiaodaoKotatsu.hello(rnd) : pick(O.kind === 'floor' ? 'floor' : 'sit')); O.dry = O.s.stand || O.s.tuck || O.s.pot || O.s.kt; }
      if (O.dry) { if (O.t > 40) end(D, 10); return true; }
      if (awake(D) && O.t > .9) hostTick(D, dt, rnd); else if (!awake(D)) O.hp = 'no';
      if (O.hp === 'no' && !O.tea && O.t > 4.5) { O.tea = true; O.dt = 0; O.self = true; }
      if (O.tea) { O.dt += dt; if (O.kind === 'sit') g.g = 'tea'; if (!O.sip && O.dt > (O.self ? 1 : 3.4) && !D.talk && g.mood !== 'quiet') { O.sip = true; one(D, 'g', pick(O.self ? 'self' : 'drink')); O.next = 0; } }
      if (O.sip && O.hp === 'with' && !D.talk) { O.next += dt; if (O.next > 4 && (O.chat | 0) < 2 && !(g.sayT > 0) && !(h.sayT > 0)) { O.chat = (O.chat | 0) + 1; O.next = -8; K().speak(D, rnd() < .6 ? 'tea' : 'chat', rnd); } }
      if (O.t > 75 && !D.talk) end(D, 16);
      return true;
    }
    // 這兩位站著、坐著等的時候不要自己亂跑
    function decide(w) {
      const D = w.duo, O = D.ord; if (w.day || !O && !st.bye && !w.g || !w.guest && O && O.hp === 'no') return false;
      if (w.seat) { w.act = ''; w.sit = true; w.T = 0; w.secs = 2; if (w.st.sitAt == null) w.st.sitAt = w.now(); return true; }
      if (w.act === 'pet') { w.hold = null; w.todo = { back: 1 }; K().glide(w, w.base[0] + .5, w.base[1] + .5); } w.act = ''; w.T = 0; w.secs = .4; return true;
    }
    // 現在這一張要改什麼：腳上剩襪子、端茶壺、坐在地上
    function frame(w, f) {
      if (w.guest ? st.off && !(st.bye && st.bye.on) : true) f.socks = 1;
      const D = w.duo, O = D && D.ord, k = w.g; if (O && O.kind === 'pet' && w.guest && w.act === 'pet' && w.low && w.dir < 2) f.h -= 3;   // 翻肚子：手再低一點，碰得到
      if (!k || w.bed || w.mv || w.day) return; const A = root.XiaodaoAvatar, still = calm, T = w.ph, wave = w.sayT > 0;
      if (k === 'kneel') { f.act = 'pet'; f.f = !still && Math.floor(T * 3) % 2; f.h = -5; f.look = 0; f.step = 0; return; }
      if (k === 'carry') { f.act = 'carry'; f.f = 0; return; }
      if (wave && k !== 'tea' && k !== 'ftea') return;
      if (k === 'pour') { f.act = 'pour'; f.f = still ? 0 : Math.floor(T * 7) % 3; f.h = O && O.kind === 'floor' ? 5 : 0; f.step = 0; return; }
      if (k === 'ftea') { const mt = O && !O.tea; f.act = 'ftea'; f.f = mt ? 0 : A.actF('tea', T, still); f.empty = mt ? 1 : 0; f.x = mt ? 'e' : ''; f.sit = false; f.look = 0; f.h = 0; f.step = 0; return; }
      if (k === 'tea' && w.seat && w.sit && !w.seat.tuck && !w.seat.stand && !w.seat.pot && !w.seat.kt) { f.act = 'tea'; f.f = A.actF('tea', T, still); }
    }
    // 沒有固定正面的（魚缸靠西牆、桌子）：站到旁邊最近的一格，面向它。地毯、掛的、床不用
    function beside(g, R, t) {
      const X = root.XiaodaoRules, f = X.FURN[t.key]; if (!f || f.kind === 'pic' || f.staff || Me().BEDS[t.key] || X.layerOf(t.key) !== 'obj') return null; const own = new Set(X.cellsOf(t.key, t.rot).map(([a, b]) => K().ck(t.at[0] + a, t.at[1] + b))), L = [];
      R.list.forEach(([x, y]) => [[-1, 0, 3], [0, -1, 2], [1, 0, 1], [0, 1, 0]].forEach(([a, b, dir]) => { if (own.has(K().ck(x + a, y + b))) L.push({ id: 'by' + x + ',' + y, kind: 'look', dir, i: x + .5, j: y + .5, cells: [[x, y]], ent: [[x, y]], n: K().pathOf(R, [x, y]).length + (dir < 2 ? 0 : -1) }); })); return L.sort((a, b) => a.n - b.n)[0] || null;
    }
    // ---- 被點到 ----
    //   what：{ kind: 'furn', t 那一件 }、{ kind: 'pet', id }、{ kind: 'win', id }、{ kind: 'floor', c }；回 true＝小人過去了
    function order(D, what) {
      if (!D || !D.g || D.g.day || st.bye) return false; const g = D.g, S = g.S, O = D.ord;
      if (!st.off) { st.off = true; g.g = ''; }
      if (what.kind === 'pet') return g.pets.some(p => p.t.id === what.id) && start(D, { kind: 'pet', pid: what.id });
      if (what.kind === 'furn') {
        const t = what.t; if (O && O.kind === 'sit' && O.s.fid === t.id && O.ph !== 'go') return true;
        const has = S.seats.some(s => s.fid === t.id), s = has && seatFor(D, t.id); if (s) return start(D, { kind: 'sit', s }); if (has) return false; const v = S.views.find(q => q.id === t.id), R = K().reach(g), s1 = v && K().freeFor(g, R, v.one) ? v.one : beside(g, R, t); return !!s1 && start(D, { kind: 'look', s: s1, what: 'furn', fish: t.key === 'pet4' }); }
      if (what.kind === 'win') { const R = K().reach(g), v = S.views.filter(q => q.what === 'win' && what.near(q.one) && K().freeFor(g, R, q.one))[0]; return !!v && start(D, { kind: 'look', s: v.one, what: 'win' }); }
      if (what.kind === 'floor') { if (!K().reach(g).back.has(K().ck(...what.c))) return false; if (!S.seats.length) { const f = floorFor(D, what.c); return !!f && start(D, { kind: 'floor', s: f.s, hs: f.h }); } const [x, y] = what.c; return start(D, { kind: 'stand', s: { id: 'st' + x + ',' + y, kind: 'look', dir: Math.abs(x - g.base[0]) > Math.abs(y - g.base[1]) ? 1 : 0, i: x + .5, j: y + .5, cells: [[x, y]], ent: [[x, y]] } }); }
      return false;
    }
    // ---- 出門 ----  回 false＝不用等，直接出去（不在門口那間、減少動態、已經送過一次）
    function leave(D, done) {
      if (!D || !D.g || D.g.day || calm || st.left || st.bye || !st.off || D.g.room !== st.entry || !st.at) return false; const g = D.g; D.ord = null; K().over(D, 99); D.greeted = true; [D.h, g].forEach(w => { if (w && !w.bed) { w.g = ''; w.duty = { wait: 1 }; } }); st.left = true; st.bye = { t: 0, ph: 0, done }; if (g.mood !== 'quiet') one(D, 'g', pick('bye')); return true;
    }
    function byeTick(D, dt) {
      const B = st.bye, g = D.g, h = D.h; B.t += dt; if (B.end) return; const fin = () => { if (B.end) return; B.end = true; g.rush = 0; B.done && B.done(); };
      if (h && awake(D) && !h.seat && B.ph < 2 && !idle(h)) drop(h);
      if (h && awake(D) && !h.seat && idle(h)) h.dir = h.i - g.i < h.j - g.j ? 1 : 0;
      if (B.ph === 0) { if (!drop(g)) return; const R = K().reach(g), c = K().near(R, [st.at.n]) || K().near(R, [[1, 0], [-1, 0], [0, -1], [0, 1]].map(([a, b]) => [st.at.n[0] + a, st.at.n[1] + b])); const n = c ? K().pathOf(R, c).length : 0; if (c && n) { g.rush = Math.max(1.3, Math.min(5.5, n / .75 / 1.5)); K().send(g, { id: 'bye', kind: 'look', dir: 0, i: c[0] + .5, j: c[1] + .5, cells: [c], ent: [c] }, { act: '', secs: 1 }); } B.ph = 1; return; }
      if (B.ph === 1) { if (!idle(g) && B.t < 3.4) return; g.rush = 0; g.path = []; g.todo = null; g.g = 'kneel'; B.ph = 2; B.k = B.t; if (h && awake(D)) { if (!h.seat) { h.act = h.hail || 'wave'; h.T = 0; h.secs = 9; } one(D, 'h', pick('send', t => h.seat || !/比較省力/.test(t))); } return; }
      if (B.ph === 2 && B.t > B.k + .8) { B.on = true; g.g = ''; g.dir = 0; g.act = g.hail || 'wave'; g.T = 0; g.secs = 9; B.ph = 3; return; }
      if (B.ph === 3 && B.t > B.k + (h && awake(D) ? 2.7 : 1.5)) fin();
    }
    return { st, my, tick, decide, frame, order, leave, stop: () => { if (st.bye) st.bye.end = true; }, shoeSay: () => pick('mine'),
      // 鞋擺在門口那一格旁邊：xiaodao-iso.js 畫好房間以後來問（grid 是能走的格子）。回 { i, j, px, hide() }
      lay(grid, room) { if (st.entry && st.entry !== room.id) return null; const ds = [...grid.door].map(k => k.split(',').map(Number)), L = ds.slice().reverse(); for (const d of L) for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const n = [d[0] + a, d[1] + b]; if (!grid.free(...n)) continue; const side = b ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]], s = side.find(([u, v]) => grid.free(d[0] + u, d[1] + v)) || [0, 0], i = d[0] + .5 + s[0] * .85 + a * .35, j = d[1] + .5 + s[1] * .85 + b * .35; st.at = { c: d, n, i, j }; return { i, j, rug: RUG, px: shoes(my.k, my.c), hide: () => !st.off || !!(st.bye && st.bye.on) }; } return null; } };
  }

  // ---------- 自己家門口：最近來過的朋友的鞋（最多六雙）。每一階的門口長得不一樣，位置從門腳算起，靠牆、不壓到客人坐的地方 ----------
  const VILLA = [[14, 9], [29, 16], [44, 24], [-16, -6], [-31, -13], [-46, -21]];
  const ROW = { 1: [[-20, -5], [-35, 3], [-50, 10], [-42, -7], [-27, -14], [-57, 0]], 2: [[-27, 4], [3, 19], [-41, -2], [17, 26], [-41, 11], [31, 34]], 3: [[-11, 1], [2, 8], [-2, 18], [14, 24], [-46, -3], [29, 32]], 4: [[-10, 3], [2, 11], [-3, 20], [12, 24], [-18, 13], [27, 31]], 10: [[12, 2], [29, -4], [35, 12], [10, 25], [24, 24], [-15, 30]] };
  function door(cv, o, lv, names, night) {
    const L = (names || []).slice(0, 6), w = o.walk; if (!L.length || !w) return []; const P = ROW[lv] || VILLA, g = cv.getContext('2d'), z = cv.width / o.W, out = [];
    g.save(); g.setTransform(z, 0, 0, z, 0, 0); L.map((q, n) => ({ q, at: P[n], n })).filter(e => e.at).sort((a, b) => a.at[1] - b.at[1]).forEach(({ q, at, n }) => { const s = shoeOf(q.name), x = Math.round(w.to[0] + at[0]), y = Math.round(w.to[1] + at[1]), px = shoes(s.k, s.c);
      const tone = c => night ? mix(c, '#20284a', .5) : c; g.fillStyle = night ? 'rgba(10,14,30,.28)' : 'rgba(40,28,18,.2)'; [[-6, 2, 14, 1], [-3, 3, 13, 1], [0, 4, 9, 1]].forEach(([a, b, c, d]) => g.fillRect(x + a, y + b, c, d)); px.forEach(([a, b, c]) => { g.fillStyle = tone(c); g.fillRect(x + a, y + b, 1, 1); }); out.push({ n, m: L.slice(0, n).filter(p => shoeOf(p.name).k === s.k).length, name: clean(q.name), k: s.k, r: [x - 8, y - 7, 16, 13] }); });
    g.restore(); return out;
  }
  // 點到哪一雙：離手指最近的
  const hit = (list, x, y) => { let b = null, n = 99; (list || []).forEach(e => { if (x < e.r[0] - 4 || x > e.r[0] + e.r[2] + 4 || y < e.r[1] - 3 || y > e.r[1] + e.r[3] + 5) return; const d = Math.hypot(e.r[0] + e.r[2] / 2 - x, (e.r[1] + e.r[3] / 2 - y) * 1.2); if (d < n) { n = d; b = e; } }); return b; };
  const last = { k: '', n: 0 }; const whose = e => { if (last.k === e.name + e.n) { last.n++; if (last.n % 2) return AGAIN[(last.n >> 1) % AGAIN.length]; } else { last.k = e.name + e.n; last.n = 0; } return WHOSE[e.k][e.m % 2](e.name); };

  root.XiaodaoGuest = { RUG, ACT, SAY, WHOSE, AGAIN, SHOE, KINDS, shoes, shoeOf, create, door, hit, whose, ROW };
})(typeof window !== 'undefined' ? window : globalThis);
