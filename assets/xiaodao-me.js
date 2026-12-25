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
    water: ['我對它很好，它不一定知道', '有澆就有交代，活不活看它'],
    sleep: ['……房租……收到了……', '……不要再搬家了……'],
    bed9: ['……大王，過去一點……'],   // 睡浣熊大王那張床：先講這句，再輪一般的夢話
    stretch: ['剛剛那一聲是骨頭，不是地板', '今天的運動做完了'],
    yawn: ['我沒有睏，只是嘴巴想開', '說好今天要早睡，每天都這樣說'],
  };
  const SLEEP = { from: 23, to: 7, linger: 1 * MIN, mirror: 30 * MIN };   // 23 點～隔天 7 點；進門至少醒著 1 分鐘；照完鏡子 30 分鐘內不睡
  const PAJAMA = ['home1', 'home2'];   // 格紋睡衣、浴袍（小人還沒畫的就跳過）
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
    if (!w.hi) { w.hi = true; return go({ act: 'wave', secs: 1.7, say: env.visit ? line(w, 'guest', env) : undefined }); }   // 進門一定先醒著揮手
    // 該睡了：先打一個哈欠，再走到床邊躺下
    if (canSleep(w, env)) { if (!w.sleepy) { w.sleepy = true; w.yawnAt = now; return go({ act: 'yawn', secs: 2.5 }); } w.bed = pick(env.beds); return go({ act: 'sleep', to: w.bed, secs: 60, wear: sleepWear(env.items, env.wear) }); }
    w.sleepy = false;
    if (w.act === 'tea' || w.act === 'phone' && w.sitAt != null) {   // 坐著：40～90 秒，喝茶、滑手機輪流；坐超過一分鐘，站起來一半的機會伸懶腰
      const sat = now - w.sitAt; if (sat < 40e3 + rnd() * 50e3) return go(w.act === 'tea' || h < 6 || h >= 22 ? { act: 'phone', sit: 1, secs: 14 } : { act: 'tea', sit: 1, secs: 15.4 });
      if (sat > MIN && rnd() < .5) return go({ act: 'stretch', secs: 2.5 }); return go({ act: '', secs: 6 + rnd() * 6 }); }
    let r = rnd(); const hit = p => { const y = r < p; r -= p; return y; };
    const pets = (env.pets || []).filter(p => now - (w.petAt[p.id] || -Infinity) > 90e3), dry = h >= 6 && h < 18 ? (env.plants || []).filter(p => w.watered[p.id] !== dayOf(now)) : [];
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
  const hatted = (who, wear) => { const h = who && who.acc && who.acc.hat, off = h && h[0] === 'off'; return !!(h && !off) || wearKeys(wear).some(k => (!off && HAT.includes(k)) || /^plush/.test(k)); };   // ['off']＝把衣服附的帽子拿下來了
  const linesOf = (k, env = {}) => k !== 'wave' ? SAY[k] : SAY.wave.filter((_, i) => !(i === 1 && hatted(env.who, env.wear)) && !(i === 4 && !rich(env.wear)));
  // 講哪一句：照順序輪流，不會連講兩次一樣的
  function line(w, k, env) { const L = linesOf(k, env), n = w.n[k] = (w.n[k] == null ? -1 : w.n[k]) + 1; return L[n % L.length]; }
  // 被點了：正在做事（喝茶、滑手機、摸貓狗、澆花、伸懶腰、打哈欠）繼續做、直接講；睡著的講夢話、不起床；沒在做事（走路、站著）才停下來揮手。w.going：還在走過去的路上
  function tap(w, env = {}) {
    if (w.act === 'sleep' && !w.going) { const b9 = w.bed && w.bed.key === 'bed9' && w.n.bed9 == null; return { say: line(w, b9 ? 'bed9' : 'sleep'), act: null }; }
    if (w.act && w.act !== 'wave' && !w.going) return { say: line(w, w.act), act: null };
    if (!w.going) w.act = 'wave'; return { say: line(w, env.visit ? 'guest' : 'wave', env), act: 'wave' };
  }
  const mirror = (w, now) => { (w.st || w).mirrorAt = now; };   // 關上鏡子的時候叫

  // ================= 走過去再做 =================
  // 家具座標（u 沿寬、v 從背面往正面）→ 房間格子；跟 xiaodao-iso.js 的 xform、xiaodao-pets.js 同一套
  const ck = (x, y) => x + ',' + y, SPEED = .75, ROT_DIR = [0, 3, 2, 1], NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];   // 走路速度、方向跟雇員一樣
  const tfOf = t => { const f = X.FURN[t.key], [x0, y0] = t.at, r = f.kind === 'one' ? 0 : (t.rot | 0) & 3; return [(u, v) => [x0 + u, y0 + v], (u, v) => [x0 + (f.h - v), y0 + u], (u, v) => [x0 + (f.w - u), y0 + (f.h - v)], (u, v) => [x0 + v, y0 + (f.w - u)]][r]; };
  const rotOf = t => X.FURN[t.key].kind === 'one' ? 0 : (t.rot | 0) & 3, cell = ([a, b]) => [Math.floor(a), Math.floor(b)];
  // 能坐的：u 每個位子在哪、d 坐面多深。人坐在前緣外面一點的地板上；背對鏡頭的往裡面坐一點，讓椅背擋住。desk：椅子跟書桌連在一起、面向書桌
  const SEATS = { sofa1: { u: [.5], d: 1 }, sofa7: { u: [.5], d: 1, face: 1 }, table4: { u: [.5], d: 1 }, table13: { u: [.5], d: 1 }, table3: { u: [.5], d: 1 }, table16: { u: [.5], d: 1 }, zs2: { u: [.5], d: 1 }, old1: { u: [.5], d: 1 }, cny4: { u: [.5], d: 1 }, xmas18: { u: [.5], d: 1 },
    sofa2: { u: [1], d: 2 }, sofa11: { u: [1], d: 2 }, sofa3: { u: [.95, 2.05], d: 2 }, nd2: { u: [.95, 2.05], d: 2 }, cd2: { u: [.95, 2.05], d: 2 }, qixi19: { u: [.95, 2.05], d: 2 }, sofa10: { u: [1.05, 2, 2.95], d: 2 }, bf1: { u: [1.05, 2, 2.95], d: 2 }, sofa4: { u: [1.08, 2.5, 3.92], d: 2 }, sofa5: { u: [1.08, 2.4], d: 2 }, nd8: { desk: 1, u: [1.45], v: [1, 1.45] },
    // 情人節（v：正面、背面各坐多深；own：正面也要問扶手、桌子有沒有擋在人前面；pop：位子在桌子後面，用滑的會穿過桌子，走到開口就直接坐下、站起來也直接回開口）
    valentine7: { u: [.5], d: 1, face: 1, v: [.85, .55] }, valentine2: { u: [1.05, 2.08, 3.1], d: 2, own: 1, v: [1.72, 1.5] }, valentine1: { u: [1.4, 2.6], d: 2.9, own: 1, pop: 1, v: [1.3, 1.25] },
    // to：椅子面向 +u（雙人套餐，左邊那張空的；右邊那張放著外套和包包，不坐）；u 是 [正面, 背面]；ent：從哪幾格走進去；flip：直放時反過來朝看得到的那邊（長椅）
    valentine5: { u: [[.7, .5]], d: 1, own: 1, pop: 1, to: 1, v: [1, 1], ent: [[.5, 2.5], [.5, -.5]] }, valentine20: { u: [.52, 1.5], d: 1, own: 1, flip: 1, v: [.8, .8] } };
  // 能睡的：頭在哪（u, v, z）、床面多高 bz；q：床上沒有被子的，自己帶一條薄被；l：床短的，身體畫短一點。上下舖、閣樓床、吊床、掛蚊帳的竹床不睡
  const BEDS = { bed1: [.95, .85, 13], bed2: [2.05, .85, 13], nd1: [2.05, .85, 13], bf13: [2.05, .85, 13], bed3: [2.8, .85, 13], bed8: [2.8, .85, 13], bed9: [2.8, 1, 13], bed10: [2.6, 1.2, 13, 10.8, null, 27], bed11: [2.8, 1, 18, 16], bed5: [1, .7, 5.4], lj1: [1, .85, 12, 9, '#8fb0c4'] };
  // 能澆的：low 矮的站在後面澆；高的站在前面，不然葉子會把水壺擋掉。2：兩格寬
  const PLANTS = { plant1: 'low', plant4: 'low', plant2: 1, plant8: 1, ot9: 1, ot10: 1, bf6: 1, zhongqiu9: 1, plant3: 2, plant5: 2, plant6: 2, plant10: 2 };
  function seatsOf(t) { const S = SEATS[t.key]; if (!S) return []; const tf = tfOf(t), rot = rotOf(t), flip = !!S.flip && !!(rot & 1), dir = (ROT_DIR[rot] + (S.desk || flip ? 2 : 0) + (S.to || 0)) % 4, front = dir < 2, f = X.FURN[t.key], fv = q => flip ? f.h - q : q; if (S.face && !front) return [];   // face：椅背太高，背對鏡頭整個人都看不到，不坐
    return S.u.map((u0, n) => { const u = Array.isArray(u0) ? u0[front ? 0 : 1] : u0, v = fv(S.v ? S.v[front ? 0 : 1] : S.d + (front ? .08 : -.45)), [i, j] = tf(u, v); return { id: t.id + ':s' + n, fid: t.id, kind: 'seat', one: S.desk || S.d === 1, u, v, i, j, dir, own: S.desk || S.own || !front, pop: S.pop, foot: [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].map(([a, b]) => cell([i + a, j + b])), ent: S.desk ? [[u, f.h + .5], [-.5, 1.5], [f.w + .5, 1.5]].map(q => cell(tf(...q))) : S.ent ? S.ent.map(q => cell(tf(...q))) : [cell(tf(u, fv(S.d + .5)))] }; }); }
  function bedOf(t) { const B = BEDS[t.key]; if (!B) return []; const tf = tfOf(t), f = X.FURN[t.key], [u0, v, z, bz = 10.8, q, l] = B, u = rotOf(t) === 2 ? f.w - u0 : u0, [i, j] = tf(u, v), ent = []; for (let n = 0; n < f.h; n++) ent.push(cell(tf(f.w + .5, n + .5)), cell(tf(-.5, n + .5))); for (let n = 0; n < f.w; n++) ent.push(cell(tf(n + .5, f.h + .5)));
    return [{ id: t.id + ':b', fid: t.id, key: t.key, kind: 'bed', u, v, i, j, z, bz, q, l, dir: ROT_DIR[rotOf(t)], own: true, ent }]; }
  function plantOf(t) { const P = PLANTS[t.key]; if (!P) return []; const [x, y] = t.at, o = (dir, i, j, cells) => ({ id: t.id + ':w' + dir, pid: t.id, kind: 'plant', dir, i, j, cells, ent: [cells[0]] });
    if (P === 'low') return [o(0, x + .5, y - .55, [[x, y - 1]]), o(1, x - .55, y + .5, [[x - 1, y]])]; if (P === 2) return [o(2, x + 1, y + 2.2, [[x, y + 2], [x + 1, y + 2]]), o(3, x + 2.2, y + 1, [[x + 2, y], [x + 2, y + 1]])];
    return [o(2, x + .5, y + 1.55, [[x, y + 1]]), o(3, x + 1.55, y + .5, [[x + 1, y]])]; }
  // 這一件家具擋在人前面的零件怎麼算：[代號, [u, v, 半寬, z0, z1, 比多高的才擋]]，xiaodao-iso.js 算遮擋表的時候問
  const fronts = t => seatsOf(t).filter(s => s.own).map(s => [s.id, [s.u, s.v, .3, 0, 30, 9]]).concat(bedOf(t).map(b => [b.id, [b.u, .9, .3, b.bz, b.bz + 5, b.bz + 3.2]]));
  const spotsOf = (placed, busy = () => false) => { const L = placed.filter(t => X.FURN[t.key] && !X.FURN[t.key].staff); return { seats: L.flatMap(seatsOf), beds: L.filter(t => !busy(t.id)).flatMap(bedOf), plants: L.flatMap(plantOf) }; };

  const mine = (w, kk) => { const o = w.group.get(kk); return !o || o === w; };
  function claim(w) {   // 登記自己佔的格子：身體碰到的、下一步的、坐著澆著的時候腳邊那格；躺在床上不佔地板
    w.claims.forEach(kk => { if (w.group.get(kk) === w) w.group.delete(kk); }); const cs = new Set();
    if (!w.bed) { [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]].forEach(([a, b]) => cs.add(ck(Math.floor(w.i + a), Math.floor(w.j + b)))); if (w.path.length) cs.add(ck(...cell(w.path[0]))); (w.hold || []).forEach(c => cs.add(ck(...c))); }
    w.claims = [...cs].filter(kk => mine(w, kk)); w.claims.forEach(kk => w.group.set(kk, w)); }
  // 從現在這格走得到的每一格（只走空的、沒有別人的）；back 記從哪一格來
  function reach(w) { const from = w.base, back = new Map([[ck(...from), null]]), q = [from]; for (let k = 0; k < q.length; k++) for (const [dx, dy] of NB) { const c = [q[k][0] + dx, q[k][1] + dy], kk = ck(...c); if (back.has(kk) || !w.free(...c) || !mine(w, kk)) continue; back.set(kk, q[k]); q.push(c); } return { back, list: q }; }
  const pathOf = (R, c) => { const o = []; let k = c; while (k && R.back.get(ck(...k))) { o.unshift([k[0] + .5, k[1] + .5]); k = R.back.get(ck(...k)); } return o; };
  const near = (R, L) => { let b = null, n = 1e9; L.forEach(c => { if (!R.back.has(ck(...c))) return; const m = pathOf(R, c).length; if (m < n) { n = m; b = c; } }); return b; };
  const petOk = p => p && !p.path.length && !p.move && !p.spot && !(p.sayT > 0) && !p.greet && (p.act === 'sit' || p.act === 'stand');
  const petH = (sp, dir) => (sp === 'rabbit' ? -5 : -2) + (dir < 2 ? 0 : 5);   // 手伸多高：摸到頭頂；背對鏡頭的時候牠在畫面上面，手要舉高一點
  const petSpot = (w, R, p) => { const [x, y] = [Math.floor(p.i), Math.floor(p.j)], c = near(R, [[x - 1, y], [x, y - 1], [x + 1, y], [x, y + 1]]); if (!c) return null; const dx = x - c[0], dy = y - c[1], dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 0 : 2; return { id: p.t.id, kind: 'pet', pet: p, dir, i: p.i - dx * 1.2, j: p.j - dy * 1.2, ent: [c], cells: [c], over: dir < 2 ? 1.4 : 0, h: petH(p.sp, dir) }; };

  // 一位小人。me：{ who, wear, items, visit, calm 減少動態, mirrorAt, now(), keep 上一次的那位 }；ctx：{ grid, group, room, placed, pets, sleepers }。整間沒空地回 null
  function walker(me, ctx) {
    const { grid, room } = ctx, group = ctx.group || new Map(), now = me.now || Date.now, S = spotsOf(ctx.placed || [], id => !!(ctx.sleepers && ctx.sleepers[id]));
    const w = { me: true, key: 'me', t: { id: 'me', key: 'me', at: [0, 0] }, who: me.who, wear: me.wear || {}, items: me.items || [], visit: !!me.visit, calm: !!me.calm, now, room: room.id, free: grid.free, rw: room.w, rh: room.h, group, pets: ctx.pets || [], S, claims: [], hold: null,
      i: 0, j: 0, z: 0, dir: 0, base: [0, 0], path: [], block: 0, tries: 0, ph: 0, T: 0, secs: 0, act: '', sit: false, seat: null, bed: null, over: 0, h: 0, mv: null, todo: null, sayT: 0, sayAt: 0, bubble: '', said: true, st: enter(now()) };
    const o = me.keep && me.keep.room === room.id ? me.keep : null, okC = c => grid.free(...c) && mine(w, ck(...c)); if (me.keep && me.keep.st) ['watered', 'petAt', 'n', 'yawnAt', 'mirrorAt'].forEach(k => { w.st[k] = me.keep.st[k]; }); if (me.mirrorAt) w.st.mirrorAt = me.mirrorAt;   // 換到別間：今天澆過哪幾盆、講到哪一句，帶著走
    if (o) {   // 重畫房間（放大縮小、晝夜切換、搬了家具）：接著上一次的位置和動作
      if (me.mirrorAt) o.st.mirrorAt = me.mirrorAt; const same = (a, L) => a && L.find(q => q.id === a.id && Math.abs(q.i - a.i) + Math.abs(q.j - a.j) < .01 && q.dir === a.dir), seat = same(o.seat, S.seats), bed = same(o.bed, S.beds);
      if (o.seat ? seat && okC(o.base) : o.bed ? bed : okC(o.base) && okC([Math.floor(o.i), Math.floor(o.j)])) { ['i', 'j', 'z', 'dir', 'base', 'path', 'ph', 'T', 'secs', 'act', 'sit', 'over', 'h', 'hold', 'mv', 'todo', 'sayT', 'sayAt', 'bubble', 'said', 'st', 'night'].forEach(k => { w[k] = o[k]; }); w.seat = seat || null; w.bed = bed || null; w.st.bed = bed || w.st.bed; if (w.bed && !canSleep(w.st, { now: now(), beds: [bed] })) w.secs = 0;   // 剛照完鏡子：起床
        if (w.path.some(p => !grid.free(...cell(p)))) { w.path = []; fail(w); }
        if (w.todo && w.todo.spot) { const L = { seat: S.seats, bed: S.beds, plant: S.plants }[w.todo.spot.kind]; if (L ? !same(w.todo.spot, L) : !w.pets.some(p => p.t.id === w.todo.spot.id)) { w.path = []; w.mv = null; fail(w); center(w); } else if (!L) w.todo.spot.pet = w.pets.find(p => p.t.id === w.todo.spot.id); }
        if (w.act === 'pet' || w.act === 'water') { w.act = ''; w.secs = 0; w.hold = null; center(w); }   // 摸到一半、澆到一半：站起來重新想，位子可能變了
        claim(w); return w; }
      w.st = o.st; if (w.st.act) { w.st.act = ''; w.st.going = false; w.st.sitAt = null; w.st.bed = null; } }   // 原本那格被家具佔了：另外找地方站，不重新揮手
    const seen = new Set(); let comp = []; for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) { if (seen.has(ck(x, y)) || !okC([x, y])) continue; const q = [[x, y]]; seen.add(ck(x, y)); for (let k = 0; k < q.length; k++) for (const [dx, dy] of NB) { const c = [q[k][0] + dx, q[k][1] + dy]; if (!seen.has(ck(...c)) && okC(c)) { seen.add(ck(...c)); q.push(c); } } if (q.length > comp.length) comp = q; }
    if (!comp.length) return null; const doors = [...grid.door].map(k => k.split(',').map(Number)), at = o ? [o.i - .5, o.j - .5] : null;
    const far = ([x, y]) => at ? Math.hypot(x - at[0], y - at[1]) : doors.length ? Math.min(...doors.map(([a, b]) => Math.hypot(a - x, b - y))) : Math.hypot(x - room.w / 2, y - room.h / 2);   // 從最大的那塊空地、離門最近的地方進來
    const c = comp.reduce((a, b) => far(b) < far(a) - 1e-9 ? b : a); w.base = c; [w.i, w.j] = [c[0] + .5, c[1] + .5]; claim(w); return w;
  }
  const leave = w => { if (w) w.room = null; return w; };   // 出門、關掉屋內：下次進來要重新揮手
  const center = w => { [w.i, w.j] = [w.base[0] + .5, w.base[1] + .5]; w.seat = null; w.sit = false; w.over = 0; w.hold = null; };
  // 去不了：把記下來的還回去（那盆還沒澆），重新想
  function fail(w) { const o = w.todo; w.todo = null; w.st.going = false; if (o && o.act === 'water' && o.spot) delete w.st.watered[o.spot.pid]; w.st.act = ''; w.st.sitAt = null; w.st.bed = null; w.act = ''; w.sit = false; w.T = 0; w.secs = .6; }
  const envOf = (w, R) => { const ok = s => (s.foot || []).every(c => mine(w, ck(...c))) && (s.cells || []).every(c => w.free(...c) && mine(w, ck(...c))) && s.ent.some(c => R.back.has(ck(...c))), P = new Map(); w.S.plants.filter(ok).forEach(s => { if (!P.has(s.pid)) P.set(s.pid, { id: s.pid, spots: [] }); P.get(s.pid).spots.push(s); });
    return { now: w.now(), who: w.who, wear: w.wear, items: w.items, visit: w.visit, seats: w.S.seats.filter(ok), beds: w.S.beds.filter(s => s === w.bed || ok(s)), plants: [...P.values()], pets: w.pets.filter(petOk).map(p => petSpot(w, R, p)).filter(Boolean) }; };
  const act = (w, o) => { w.act = o.act || ''; w.T = 0; w.secs = o.secs || 1; w.sit = !!o.sit; if (o.act === 'wave' || o.act === 'yawn' || o.act === 'stretch') { if (!w.seat && w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; } if (o.say) { w.bubble = o.say; w.said = false; } };
  const glide = (w, i, j) => { w.mv = { a: [w.i, w.j], b: [i, j], t: 0, d: w.seat && w.seat.pop ? .01 : Math.max(.2, Math.hypot(i - w.i, j - w.j) / 2.2) }; };
  const setPath = (w, p) => { if (p.length && Math.abs(w.i - w.base[0] - .5) + Math.abs(w.j - w.base[1] - .5) > .02) p.unshift([w.base[0] + .5, w.base[1] + .5]); w.path = p; };   // 停在兩格中間的：先回到格子中間，才不會斜著走

  function decide(w, rnd) {
    const R = reach(w), env = envOf(w, R), o = next(w.st, env, rnd);
    if (w.seat && !o.sit) { w.todo = Object.assign({ up: 1 }, o); w.st.going = !!(o.to || !o.act); w.sit = false; w.act = ''; glide(w, w.base[0] + .5, w.base[1] + .5); return; }   // 站起來再做
    if (w.bed && o.act !== 'sleep') { const c = w.bed.ent.find(e => w.free(...e) && mine(w, ck(...e))); if (!c) { w.st.act = 'sleep'; w.st.bed = w.bed; w.secs = 2; w.T = 0; return; }   // 床邊都站了人：再躺一下
      w.bed = null; w.z = 0; w.base = c; center(w); w.st.bed = null; act(w, o); return; }
    if (w.bed) { w.act = 'sleep'; w.secs = o.secs; w.T = 0; return; }   // 接著睡
    if (w.seat) { act(w, o); return; }   // 接著坐
    go(w, o, R, rnd);
  }
  function go(w, o, R, rnd) {
    if (o.to) { const s = o.to.spots ? o.to.spots[Math.min(o.to.spots.length - 1, Math.floor(rnd() * o.to.spots.length))] : o.to; const c = near(R, s.ent); if (!c) { w.todo = o; return fail(w); }
      w.todo = Object.assign({}, o, { spot: s, end: c }); w.st.going = true; setPath(w, pathOf(R, c)); w.act = ''; w.tries = 0; if (!w.path.length) arrive(w); return; }
    if (o.act) { act(w, o); return; }
    // 走走停停：三成換個方向站著，不然走到附近一格（盡量不要停在前面矮牆邊，會被牆切到）
    w.act = ''; w.T = 0; w.secs = o.secs; if (rnd() < .3 || R.list.length < 2) { w.dir = Math.floor(rnd() * 4); return; }
    const L = R.list.filter(([x, y]) => (x !== w.base[0] || y !== w.base[1]) && Math.hypot(x - w.base[0], y - w.base[1]) < 6), L2 = L.filter(([x, y]) => x < w.rw - 1 && y < w.rh - 1), G = L2.length ? L2 : L; if (G.length) { setPath(w, pathOf(R, G[Math.min(G.length - 1, Math.floor(rnd() * G.length))])); w.secs = .8 + rnd() * 2.6; }
  }
  function arrive(w) { const o = w.todo; if (!o || !o.spot) return; const s = o.spot;   // 到了位子旁邊：再看一次還在不在
    if (s.kind === 'pet') { if (!petOk(s.pet) || Math.floor(s.pet.i) !== Math.floor(s.i + (s.dir === 1 ? 1.2 : s.dir === 3 ? -1.2 : 0)) || Math.floor(s.pet.j) !== Math.floor(s.j + (s.dir === 0 ? 1.2 : s.dir === 2 ? -1.2 : 0))) return fail(w); s.pet.actT = Math.max(s.pet.actT, o.secs + 1.2); w.over = s.over; w.h = s.h; }
    if ((s.cells || []).some(c => !w.free(...c) || !mine(w, ck(...c))) || (s.foot || []).some(c => !mine(w, ck(...c)))) return fail(w);
    w.hold = s.cells || [o.end].concat(s.foot || []); w.dir = s.dir; w.st.going = false;
    if (s.kind === 'bed') { w.todo = null; w.bed = s; w.st.bed = s; w.i = s.i; w.j = s.j; w.z = s.z; w.hold = null; act(w, o); claim(w); return; }
    if (s.kind === 'seat') { w.st.sitAt = w.now(); w.seat = s; } w.todo = Object.assign({ go: 1 }, o); glide(w, s.i, s.j); }
  function tick(w, dt, rnd = Math.random) {
    w.ph += dt; if (w.sayT > 0) { w.sayT -= dt; if (!w.act || w.act === 'wave') { claim(w); return; } }   // 走到一半被點：停下來揮手講話，講完接著走
    if (w.todo && w.todo.spot && w.todo.spot.kind === 'pet' && petOk(w.todo.spot.pet)) w.todo.spot.pet.actT = Math.max(w.todo.spot.pet.actT, .6);   // 走過去的路上，牠在原地等一下
    if (w.mv) { const m = w.mv; m.t += dt; const k = Math.min(1, m.t / m.d); w.i = m.a[0] + (m.b[0] - m.a[0]) * k; w.j = m.a[1] + (m.b[1] - m.a[1]) * k; if (k >= 1) { w.mv = null; const o = w.todo; w.todo = null; if (o && o.back) { center(w); decide(w, rnd); } else if (o && o.up) { center(w); w.st.going = false; go(w, o, reach(w), rnd); } else if (o && o.go) act(w, o); } claim(w); return; }
    if (w.path.length) {
      const [tx, ty] = w.path[0], nk = ck(...cell([tx, ty])), cur = ck(Math.floor(w.i), Math.floor(w.j));
      if (nk !== cur && !mine(w, nk)) {   // 前面有人：等一下；等太久就繞路，繞不過去就算了
        w.block += dt; if (w.block > .8) { w.block = 0; w.base = [Math.floor(w.i), Math.floor(w.j)]; const o = w.todo, R = reach(w), c = o && o.spot && ++w.tries < 4 ? near(R, o.spot.ent) : null; if (c) { o.end = c; w.path = [[w.base[0] + .5, w.base[1] + .5]].concat(pathOf(R, c)); } else { w.path = [[w.base[0] + .5, w.base[1] + .5]]; if (o) fail(w); w.secs = .5 + rnd() * 1.5; } } claim(w); return; }
      w.block = 0; let st = SPEED * dt; const dx = tx - w.i, dy = ty - w.j, d = Math.hypot(dx, dy); if (d > .02) { if (Math.abs(dx) > Math.abs(dy)) w.dir = dx > 0 ? 1 : 3; else w.dir = dy > 0 ? 0 : 2; }
      if (d <= st) { w.i = tx; w.j = ty; w.base = cell([tx, ty]); w.path.shift(); w.T = 0; if (!w.path.length && w.todo) arrive(w); } else { w.i += dx / d * st; w.j += dy / d * st; }
      claim(w); return; }
    claim(w); w.T += dt; if (w.act === 'pet' && w.T > 1 && w.hold && !w.pets.some(p => Math.hypot(p.i - w.i, p.j - w.j) < 1.5)) w.T = w.secs;
    if (w.T < w.secs) return;
    if (w.act === 'pet') { const p = w.pets.find(q => Math.hypot(q.i - w.i, q.j - w.j) < 1.5); if (p && petOk(p) && p.sp !== 'cat') { p.act = p.sp === 'rabbit' ? 'up' : 'happy'; p.actT = 2; } }   // 摸完，狗搖尾巴、兔子站起來
    if (w.hold && !w.seat) { w.act = ''; w.todo = { back: 1 }; glide(w, w.base[0] + .5, w.base[1] + .5); claim(w); return; }   // 摸完、澆完：先站回格子中間
    decide(w, rnd); claim(w);
  }
  // 現在這一張：給 XiaodaoAvatar.pixels 的 opt，加上 bed、fk（問哪一張遮擋表）、zz（頭上飄的 z）
  const WALK = [0, 1, 0, 3];
  function frameOf(w) {
    const A = root.XiaodaoAvatar, tapped = w.sayT > 0 && (!w.act || w.act === 'wave'), walking = !tapped && !w.block && w.path.length > 0, a = tapped ? 'wave' : w.act, T = tapped ? 3 - w.sayT : w.T, o = { dir: w.dir, step: walking ? WALK[Math.floor(w.ph * 6) % 4] : 0, sit: w.sit, h: w.h, wear: w.wear, zz: [] };
    if (tapped && o.dir > 1) o.dir = o.dir === 2 ? 1 : 0;
    if (a) { let f = A.actF(a, T, w.calm); if (a === 'wave' && f == null) f = null; if (f != null) { o.act = a; o.f = f; } }   // 揮完、伸完手就放下
    if (w.bed) { o.act = 'sleep'; o.f = A.actF('sleep', w.T, w.calm); o.q = w.bed.q; o.l = w.bed.l; o.wear = sleepWear(w.items, w.wear); }
    if (w.seat && w.seat.one) o.bagLow = 1;   // 單人椅旁邊沒有椅面：放身旁的包包改放腳邊，不要浮在空中
    const own = w.seat || w.bed; if (own && own.own) o.fk = own.id; if (own) o.fid = own.fid;
    if (!w.calm) { if (w.bed) { const c = w.T % 2.7, [sx, ox] = [[8, 2], [-12, -2], [-11, -2], [8, 2]][w.bed.dir]; [c, c - .7].forEach((q, n) => { if (q >= 0 && q < 2.1) o.zz.push([sx + Math.round(q * ox) - n, -14 - Math.floor(q * 6)]); }); } else if (o.act === 'yawn' && T > .7) o.zz.push([5, -38 - Math.floor((T - .7) * 5)]); }
    return o;
  }
  // 點一下：回要講的那句（泡泡由網頁畫）；3 秒內走路、站著的會停下來揮手
  function talk(w) { const o = tap(w.st, { visit: w.visit, who: w.who, wear: w.wear }); w.sayT = 3; w.said = true; if (o.act === 'wave' && !w.path.length && !w.mv) { w.act = 'wave'; w.T = 0; w.secs = 3; if (w.dir > 1) w.dir = w.dir === 2 ? 1 : 0; } return o.say; }
  // 泡泡左邊的大頭照（64×64 的圖片網址）
  const faces = new Map();
  function face(who, wear, mood = 'smile') { const id = JSON.stringify([who, wear, mood]); if (faces.has(id)) return faces.get(id); const c = root.document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); root.XiaodaoAvatar.portrait(who, wear, mood).forEach(([a, b, q]) => { x.fillStyle = q; x.fillRect(a, b, 1, 1); }); const u = c.toDataURL(); if (faces.size > 24) faces.clear(); faces.set(id, u); return u; }

  // 泡泡裡的字：放不下時只在逗號、句號後面換行，| 是先從這裡換
  const wrap = t => { const b = q => `<span style="display:inline-block">${q}</span>`; return t.split('|').map(p => b((p.match(/[^，。]+[，。]*/g) || [p]).map(b).join(''))).join(''); };

  root.XiaodaoMe = { wrap, SAY, SLEEP, PAJAMA, SEATS, BEDS, PLANTS, enter, next, tap, line, linesOf, mirror, canSleep, sleepWear, hourOf, rich, hatted, spotsOf, fronts, walker, leave, petH, tick, frameOf, talk, face };
})(typeof window !== 'undefined' ? window : globalThis);
