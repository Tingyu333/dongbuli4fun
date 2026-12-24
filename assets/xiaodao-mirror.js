// 我的小島：小人「照鏡子」（2026-12-24，設計是排法甲）。開鏡子才載；規則在 xiaodao-rules.js（LOOK、me、mylook），畫小人在 xiaodao-avatar.js
// XiaodaoMirror.open(host, { try: [代號, 顏色] })、sync()（存檔或錢變了）、net(連不連得到)、back(e)（返回鍵）、hang(代號, 顏色, 倍數)（衣架小圖還沒畫的，先用小人的衣服那一段頂著）
//   host：{ S() 存檔, money(), act(動作) → 結果, fmt, toast, night(), closed(大頭照, 有沒有改), face(大頭照：關掉以後才畫好的), room 小房間的圖 [白天, 晚上] }
// 每點一下就是送一個動作（me），沒有「存」這顆鈕；試穿的不送。店裡那排照 X.partOf 分上身、下身、整套
// 之後要加的：
//   分頁：PAGES 加一列（現在五頁，320 寬剛好）；動作放在小房間右下角「坐」「轉身」那一排（ACTS）
//   動作（揮手、喝茶…）在小人檔 pixels 的選項；小房間要加的話放 ACTS
(function (root) {
  'use strict';
  const X = root.XiaodaoRules, A = root.XiaodaoAvatar, J = v => JSON.stringify(v), copy = v => JSON.parse(J(v)), PARTS = ['set', 'up', 'low'], NARROW = 350;
  const HAIR = [['短', [['fade', '漸層寸頭'], ['slick', '後梳油頭'], ['short', '短髮'], ['part', '旁分'], ['mid', '中分短髮']]], ['中', [['pixie', '精靈短髮'], ['comma', '逗號瀏海'], ['curly', '蓬鬆微捲'], ['bob', '及肩'], ['wolf', '狼尾']]], ['長', [['long', '長直髮'], ['waves', '大波浪'], ['pony', '馬尾'], ['lowbun', '低髮髻'], ['bun', '丸子頭']]]];
  const HN = ['黑', '深棕', '栗色', '粉紅', '銀灰', '藍紫', '酒紅', '奶金'], SN = ['淺', '中', '深'], IN = { brown: '棕', black: '黑', gray: '灰', blue: '藍', green: '綠' };
  // 店裡的場合分類（照順序，不分男女）；還沒畫、不在檔期的不出現，整類都沒有就不出標題。單件在「上身」「下身」也看得到
  const GROUPS = [['平常出門', 'fit5 cool1 cool4 fit1 fit2 fit6 fit7 cool2 cool3 bold7 bold6 idol2 idol4 idol4f idol6 idol6f idol3 dress2 dress3'], ['上台、上鏡頭', 'idol1 idol5 idol7 fit4 bold1 bold3 bold5 bold4'], ['在家不出門', 'home1 home2 home3'], ['有人請吃飯', 'fit3 fit8 bold2 fit10 bold8'], ['去海邊', 'fit9 bold9 home6 home4 home5'],
    ['逢年過節', 'cnyc2 cnyc1 cnyc3 cnyc4 cnyc5 ny1 ny2 ny3 ny4 xmasc1 xmasc2 dress1'], ['穿了會被笑', 'plush1 plush2 plush3 plush4 plush5 plush6 xmasc3'], ['可以自己配的', 'top1 top2 top3 top4 top5 top6 top7 coat1 coat2 coat3 coat4 special1 special2 bottom1 bottom2 bottom3 bottom4']].map(([n, L]) => [n, L.split(' ')]);
  const HOLD = new Set(['plush1', 'plush2', 'plush3', 'plush4', 'plush5', 'plush6', 'xmasc3', 'home4', 'home5', 'cnyc5']);   // 還在改圖、審過才拿掉（2026-12-24）：布偶裝、麋鹿睡衣、泳褲、連身泳衣、大紅內褲
  const drawn = k => { if (HOLD.has(k)) return false; const p = X.partOf(k); return p === 'up' ? A.UP.includes(k) : p === 'low' ? A.LOW.includes(k) : (X.CLOTH[k].draw || [k]).every(q => A.CLOTHES.includes(q)); };   // 小人畫好了沒
  const name = k => X.CLOTH[k].name, price = k => X.CLOTH[k].price, noteOf = v => { const f = X.CLOTH[v[0]]; return f.notes && f.notes[v[2] || 0] || f.note || ''; };

  // ---------- 畫 ----------
  // 一張大頭照在慢的手機要 0.1～0.3 秒，頭髮那頁一次十五張：交給背景執行緒（Worker）畫，畫面不會卡；畫好的存著（最多 420 張），還沒好之前先放同一格上一張
  // 不能用 Worker 的瀏覽器：在畫面這邊一張一張排隊畫。小人程式自己的快取不會清，所以背景那個每畫 150 張就換一個新的
  const art = new Map(), last = new Map(), fly = new Map(); let queue = [], raf = 0, W = null, wok = typeof Worker === 'function' && typeof Blob === 'function', did = 0, dog = 0;
  const blank = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function raster(w, h, px, a, b) { const d = new Uint32Array(w * h), m = raster.m || (raster.m = new Map()); for (const [u, v, q] of px) { const i = a + u, j = b + v; if (i < 0 || j < 0 || i >= w || j >= h) continue; let k = m.get(q); if (k == null) { const n = parseInt(q.slice(1), 16); m.set(q, k = (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0); } d[j * w + i] = k; } return d; }
  function cut(A, k, c, slot) {   // 一樣配件的小圖：同一個人有戴、沒戴各畫一張，不一樣的那些就是它（耳環只留一邊）
    const head = ['hat', 'pin', 'glass', 'ear'].includes(slot), base = { hs: 'mid', hair: A.HAIRS[1], skin: A.SKINS[0], iris: 'brown', eye: 'lash' }, f = acc => head ? A.portrait({ ...base, acc }, {}, 'normal') : A.pixels({ ...base, acc }, {}, { dir: 0 });
    const was = new Map(f({}).map(q => [q[0] + ',' + q[1], q[2]])), px = f({ [slot]: [k, c] }).filter(q => was.get(q[0] + ',' + q[1]) !== q[2] && (slot !== 'ear' || q[0] > 40)); if (!px.length) return { w: 1, h: 1, px, a: 0, b: 0 };
    let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const [x, y] of px) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { w: x1 - x0 + 1, h: y1 - y0 + 1, px, a: -x0, b: -y0 };
  }
  const toCv = (w, h, d) => { const c = blank(w, h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer), w, h), 0, 0); return c; };
  const who = l => ({ hs: l.hs, hair: A.HAIRS[l.hair], skin: A.SKINS[l.skin], iris: l.iris, eye: l.eye, glam: l.glam, lip: l.lip, face: l.face || 'f', acc: l.acc }), wearFor = w => w.set ? { set: X.drawOf(w.set) } : w;
  const ak = l => l.acc && Object.keys(l.acc).length ? J(l.acc) : '', lk = l => [l.hs, l.hair, l.skin, l.iris, l.eye, l.glam, l.lip, l.face || 'f'].join('.') + ak(l);
  const face = (l, w, mood = 'normal') => ({ id: 'f' + lk(l) + J(w) + mood, w: 64, h: 64, f: 'portrait', q: [who(l), wearFor(w), mood], a: 0, b: 0 });
  const eyes = l => ({ id: 'e' + lk({ ...l, acc: null }), w: 40, h: 14, f: 'portrait', q: [who({ ...l, acc: null }), {}, 'normal'], a: -12, b: -22 });
  const fig = (l, w, o = {}) => ({ id: 'b' + [l.hs, l.hair, l.skin, l.iris, l.face || 'f'].join('.') + ak(l) + J(w) + (o.dir || 0) + (o.sit ? 's' : ''), w: 34, h: 46, f: 'pixels', q: [who(l), wearFor(w), { dir: o.dir || 0, sit: !!o.sit }], a: 17, b: 44 });   // 左右各 17 顆：背著包包最寬 16 顆
  const icon = (k, c, box) => ({ id: 'i' + k + '.' + c, w: 1, h: 1, f: 'cut', q: [k, c, X.ACC[k].slot], box });   // 大小畫好才知道，放進 box 見方的格子
  const have = p => { const c = art.get(p.id); if (c) { art.delete(p.id); art.set(p.id, c); } return c; }, keep1 = (id, c) => { art.set(id, c); if (art.size > 420) art.delete(art.keys().next().value); return c; };
  const make = p => { let c = have(p); if (!c) { const r = p.f === 'cut' ? cut(A, ...p.q) : { w: p.w, h: p.h, px: A[p.f](...p.q), a: p.a, b: p.b }; c = keep1(p.id, toCv(r.w, r.h, raster(r.w, r.h, r.px, r.a, r.b))); } return c; };
  const show = (cv, c) => { if (cv.box) { const z = Math.min(cv.box > 40 ? 4 : 2.5, cv.box / c.width, cv.box / c.height); cv.width = c.width; cv.height = c.height; cv.style.width = c.width * z + 'px'; cv.style.height = c.height * z + 'px'; if (z < 1) cv.style.imageRendering = 'auto'; } const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(c, 0, 0); };
  const give = (t, c) => { if (t.cv && t.cv.isConnected && t.cv.pid === t.p.id) show(t.cv, c); if (t.slot) last.set(t.slot, c); if (t.fn) t.fn(c); };
  const src1 = n => { const e = document.querySelector(`script[src*="${n}.js"]`); return e ? e.src : new URL(`assets/${n}.js`, location.href).href; };
  function spawn() {
    const u = URL.createObjectURL(new Blob([`importScripts(${J(src1('xiaodao-rules'))},${J(src1('xiaodao-avatar'))});${raster};${cut};onmessage=e=>{const p=e.data,A=self.XiaodaoAvatar,r=p.f==='cut'?cut(A,...p.q):{w:p.w,h:p.h,px:A[p.f](...p.q),a:p.a,b:p.b},d=raster(r.w,r.h,r.px,r.a,r.b);postMessage([p.id,r.w,r.h,d],[d.buffer])}`], { type: 'text/javascript' }));
    W = new Worker(u); did = 0; W.onerror = e => { if (e.preventDefault) e.preventDefault(); broke(); }; W.onmessage = e => { clearTimeout(dog); const [id, w, h, d] = e.data, L = fly.get(id) || [], c = keep1(id, toCv(w, h, d)); fly.delete(id); L.forEach(t => give(t, c)); if (++did > 150 && !fly.size) stop(); else if (fly.size) watch(); pump(); };
  }
  const stop = () => { if (W) W.terminate(); W = null; }, watch = () => { clearTimeout(dog); dog = setTimeout(broke, 6000); };
  function broke() { clearTimeout(dog); wok = false; stop(); const L = [...fly.values()].flat(); fly.clear(); queue = L.concat(queue); pump(); }   // 背景那個壞了、六秒沒回：改在畫面這邊畫
  function pump() {
    while (queue.length) { const t = queue[0], c = have(t.p); if (c) { queue.shift(); give(t, c); continue; } if (!wok) break; if (fly.has(t.p.id)) { queue.shift(); fly.get(t.p.id).push(t); continue; } if (fly.size >= 3) return;
      try { if (!W) spawn(); W.postMessage(t.p); } catch (e) { return broke(); } queue.shift(); fly.set(t.p.id, [t]); watch(); }
    if (queue.length) { if (!raf) raf = requestAnimationFrame(work); } else if (!fly.size) idle();
  }
  function work() { raf = 0; const t0 = performance.now(); while (queue.length && performance.now() - t0 < 7) { const t = queue.shift(); if (t.cv && !t.cv.isConnected) continue; give(t, make(t.p)); } pump(); }
  let warm = [], idT = 0; function idle() { clearTimeout(idT); if (el && warm.length) idT = setTimeout(() => { if (!el || queue.length || fly.size) return; const p = warm.shift(); if (p && !have(p)) queue.push({ p }); pump(); }, wok ? 30 : 80); }   // 沒事的時候先把頭髮那一頁畫好，切過去就有
  let slots = []; const C = (p, css, slot) => { slots.push([p, slot]); return `<canvas width="${p.w}" height="${p.h}" style="width:${p.w * css}px;height:${p.h * css}px" data-p="${slots.length - 1}"></canvas>`; };
  function want(cv, p, slot) { cv.pid = p.id; cv.box = p.box || 0; const c = have(p); if (c) { show(cv, c); if (slot) last.set(slot, c); return; } const old = slot && last.get(slot); if (old && !p.box && old.width === cv.width) show(cv, old); queue.push({ cv, p, slot }); }
  function paint(box) {   // 選中的那格最先，再來是看得到的
    const n = queue.length; box.querySelectorAll('canvas[data-p]').forEach(cv => { const [p, slot] = slots[+cv.dataset.p]; delete cv.dataset.p; want(cv, p, slot); }); const mine = queue.splice(n);
    if (mine.length) { const v = pan().getBoundingClientRect(), seen = t => { const r = t.cv.getBoundingClientRect(); return t.cv.closest('.cell.on') ? 0 : r.bottom > v.top && r.top < v.bottom ? 1 : 2; }; queue.push(...mine.map(t => [seen(t), t]).sort((a, b) => a[0] - b[0]).map(q => q[1])); } pump();
  }

  // ---------- 狀態 ----------
  let el = null, host = null, tab = 'cloth', src = 'mine', typ = 'all', tryW = null, tryA = null, slot = 'hat', first = false, dir = 0, sit = 0, undo = [], focus = null, arm = 0, armT = 0, lock = 0, touched = false, going = 0, hop = 0, bad = false, seen = '', ask = null;
  const $ = q => el.querySelector(q), pan = () => $('.pan'), S = () => host.S(), fmt = n => host.fmt(n);
  const me = () => { const m = X.meOf(S()); return m || { ...X.LOOK.def, wear: {} }; }, cur = () => tryW || me().wear, own = v => X.hasCloth(S(), v[0], v[1]), curA = () => tryA || me().acc || {}, ownA = v => v[0] === 'off' || X.hasAcc(S(), v[0], v[1]), dressed = () => ({ ...me(), acc: curA() });
  const unpaid = () => (tryW ? PARTS.filter(p => tryW[p] && !own(tryW[p])).map(p => tryW[p]) : []).concat(tryA ? X.ACC_SLOTS.filter(p => tryA[p] && !ownA(tryA[p])).map(p => tryA[p]) : []), cost = v => X.ACC[v[0]] ? X.ACC[v[0]].price : price(v[0]);   // 還沒買的：衣服、配件一起算
  const plain = m => { const o = { hs: m.hs, hair: m.hair, skin: m.skin, iris: m.iris, eye: m.eye, glam: m.glam, lip: m.lip, face: m.face || 'f', wear: copy(m.wear), acc: copy(m.acc || {}) }; return o; };   // acc、face 一定要送：沒送的話後端當成舊網頁、留著原本的
  const put = (w, k, c, way) => { const p = X.partOf(k); if (p === 'set') return { set: way ? [k, c, way] : [k, c] }; const o = w.set ? {} : { ...w }; o[p] = [k, c]; return o; };
  const send = m => { const r = host.act({ t: 'me', ...m }); if (r) touched = true; return r; };
  const change = q => { const m = plain(me()); if (send({ ...m, ...q })) { undo.push(m); if (undo.length > 20) undo.shift(); } };   // 每改一下就存好，另外記一步給「上一步」
  const half = () => { const w = copy(cur()); if (typ === 'up' && !w.set) delete w.up; else if (typ === 'low' && !w.set) delete w.low; else return {}; return w; };   // 「家裡那套」：看上身的時候只換回上身
  const wearing = (k, c) => { const w = cur(); if (!k) return !w.set && (typ === 'low' || !w.up) && (typ === 'up' || !w.low); return PARTS.some(p => w[p] && w[p][0] === k && (c == null || w[p][1] === c)); };

  // ---------- 四個分頁 ----------
  const cell = (cls, on, im, t, sub, at) => `<button type="button" class="cell ${cls}${on ? ' on' : ''}" aria-pressed="${!!on}" ${at}><div class="im">${im}</div><span>${t}</span>${sub || ''}</button>`;
  const brk = n => { const i = n.indexOf('配'), w = Math.floor((Math.min(innerWidth, 560) - 42) / 48); return i > 0 && n.length > w && i <= w && n.length - i <= w ? `<i>${n.slice(0, i)}</i><i>${n.slice(i)}</i>` : n; };   // 一行放不下的名字從「配」前面換行；切開還是放不下就照原本的
  const tile = (k, c, sub, on, slot) => cell('', on, (on ? `<i class="wear">${!k || own([k, c]) ? '穿著' : '試穿'}</i>` : '') + C(fig(dressed(), k ? put(cur(), k, c) : half()), 2, slot), k ? brk(name(k)) : '家裡那套', sub ? `<small>${sub}</small>` : '', `data-k="${k}" data-kc="${c}"`);
  function mine() { const L = S().items.filter(t => X.CLOTH[t.key] && t.qty > 0 && drawn(t.key)), had = new Set(), out = []; L.forEach(t => { const id = t.key + '.' + t.c; if (!had.has(id)) { had.add(id); out.push([t.key, t.c]); } });   // 衣櫃、倉庫都算；一模一樣的只列一次
    return out.filter(q => typ === 'all' || X.partOf(q[0]) === typ).sort((a, b) => PARTS.indexOf(X.partOf(a[0])) - PARTS.indexOf(X.partOf(b[0]))); }
  const onSale = k => X.CLOTH[k] && drawn(k) && X.clothInfo(k).ok, colOf = k => { const w = cur(), p = X.partOf(k); if (w[p] && w[p][0] === k) return w[p][1]; const i = X.CLOTH[k].colors.findIndex((q, j) => own([k, j])); return Math.max(0, i); };
  function drawCloth() {
    const head = `<div class="row1"><div class="seg">${[['mine', '我的'], ['shop', '店裡']].map(([k, n]) => `<button type="button" class="${src === k ? 'on' : ''}" aria-pressed="${src === k}" data-src="${k}">${n}</button>`).join('')}</div><div class="chips">${[['all', '全部'], ['set', '整套'], ['up', '上身'], ['low', '下身']].map(([k, n]) => `<button type="button" class="chip ${typ === k ? 'on' : ''}" aria-pressed="${typ === k}" data-typ="${k}">${n}</button>`).join('')}</div></div>`;
    if (src === 'mine') { const L = mine(); return head + `<div class="cg">${typ === 'set' ? '' : tile('', 0, '免費', wearing(''), 'm')}${L.map(([k, c]) => tile(k, c, X.CLOTH[k].colors[c].n, wearing(k, c), 'm' + k + c)).join('')}</div>${L.length ? '' : `<p class="say none">${{ all: '衣櫃還空空的，去店裡逛一下', set: '還沒有整套的', up: '上衣和外套都還沒買過', low: '褲子和裙子都還沒買過' }[typ]}</p>`}`; }
    const t = k => { const c = colOf(k), any = X.CLOTH[k].colors.some((q, j) => own([k, j])); return tile(k, c, any ? '有了' : fmt(price(k)), wearing(k), 's' + k); };
    if (typ === 'up' || typ === 'low') return head + `<div class="cg">${GROUPS.slice().reverse().flatMap(g => g[1]).filter(k => X.partOf(k) === typ && onSale(k)).map(t).join('')}</div>`;   // 單件：平常賣的排前面
    return head + `<div class="cg">${GROUPS.map(([n, L]) => [n, L.filter(k => onSale(k) && (typ === 'all' || X.partOf(k) === typ))]).filter(g => g[1].length).map(([n, L]) => `<div class="m-gh">${n}</div>${L.map(t).join('')}`).join('')}</div>`;
  }
  const hairOf = (m, h) => face({ ...m, hs: h, acc: null }, {}), hairs = m => HAIR.flatMap(g => g[1]).map(([h]) => hairOf(m, h));   // 頭髮那頁的小圖不穿現在的衣服、不戴配件：看得清楚髮型，換衣服也不用重畫
  function drawHair() { const m = me(); return `<div class="lab">${first ? '初次見面，先挑一顆頭' : '頭髮'}<small>免費，剪壞了隨時接得回來</small></div><div class="sws" role="group" aria-label="髮色">${A.HAIRS.map((h, i) => `<button type="button" class="${m.hair === i ? 'on' : ''}" aria-pressed="${m.hair === i}" data-hair="${i}" aria-label="${HN[i]}"><i style="background:${h}"></i></button>`).join('')}</div>
    <div class="hg">${HAIR.map(([g, L]) => `<div class="m-v">${g}</div>${L.map(([h, n]) => cell('', m.hs === h, C(hairOf(m, h), 1, 'h' + h), n, '', `data-hs="${h}"`)).join('')}`).join('')}</div>`; }
  function drawFace() { const m = dressed(); return `<div class="lab">膚色</div><div class="g3">${A.SKINS.map((s, i) => cell('', m.skin === i, C(face({ ...m, skin: i }, cur()), 1, 'k' + i), SN[i], '', `data-skin="${i}"`)).join('')}</div>
    <div class="lab">眼睛</div><div class="g5">${A.IRIS.map(i => cell('eye', m.iris === i, C(eyes({ ...m, iris: i }), 1.5, 'i' + i), IN[i], '', `data-iris="${i}"`)).join('')}</div>
    <div class="lab">妝<small>走遠就看不出來了，化給自己看的</small></div><div class="g3">${[['eye', '睫毛', m.eye === 'lash', '有刷', '沒空刷'], ['lip', '口紅', m.lip, '有擦', '忘了擦'], ['glam', '舞台妝', m.glam, '有上', '素顏']].map(([k, n, v, y, z]) => `<button type="button" class="tg ${v ? 'on' : ''}" data-mk="${k}" aria-pressed="${!!v}">${n}<i>${v ? y : z}</i></button>`).join('')}</div>`; }
  // 配件：上面七格是現在戴的（點了換下面那一類），下面第一個永遠是不戴。名字、價錢在規則檔 ACC，畫法在小人檔；提醒的字都在 accTip()（文組妹妹 2026-12-24 定稿，跟 XiaodaoAvatar.accHint 不一樣的以這裡為準）
  const SLOTS = [['hat', '帽子'], ['pin', '髮飾'], ['glass', '眼鏡'], ['ear', '耳環'], ['neck', '圍巾'], ['bag', '包包'], ['hand', '手上']], ONHEAD = ['hat', 'pin', 'glass', 'ear'], SAY = { bag: ['不背', '背著', '試背', '什麼都沒背', '點一樣背背看，不用錢'], hand: ['空手', '拿著', '試拿', '兩手空空', '點一樣拿拿看，不用錢'] }, sayOf = p => SAY[p] || ['不戴', '戴著', '試戴', '什麼都沒戴', '點一樣試戴看看，不用錢'];
  const OWNHAT = ['fit5', 'fit9'], ownHat = () => { const s = cur().set; return !!s && OWNHAT.includes(s[0]); }, wrapped = () => { const s = cur().set; return !!s && (/^plush/.test(s[0]) || s[0] === 'xmasc3'); };   // 衣服自己附帽子的；整個人包住的（布偶裝、麋鹿睡衣）
  const accArt = k => (A.ACC || {})[k] || (A.BODY_ACC || {})[k], accOn = () => X.ACC_KEYS.some(accArt), accCol = k => { const v = curA()[X.ACC[k].slot]; if (v && v[0] === k) return v[1]; return Math.max(0, X.ACC[k].colors.findIndex((q, i) => X.hasAcc(S(), k, i))); };
  function accTip(k) {   // 買之前先講：回 [字, 要不要「換頭髮」]
    const p = X.ACC[k].slot, m = me(), hat = curA().hat, cap = hat && hat[0] !== 'off', bust = (accArt(k) || {}).bustOnly, hs = (cap || !hat && ownHat()) && m.hs === 'bun' ? 'lowbun' : m.hs, ears = A.earsOf ? A.earsOf(hs) : 2;
    if (wrapped() && p !== 'glass') return ['這件把整個人包住了，戴了也看不到'];
    if (p === 'ear' && !ears) return ['現在的頭髮蓋住耳朵，戴了看不到。換髮型免費，先換再買', 1]; if (p === 'ear' && ears === 1) return [bust ? '這個髮型只看得到一邊，還要照鏡子才看得到。買來自己開心的' : '這個髮型只看得到一邊。另一邊也有戴'];
    if (k === 'pin2' && hs === 'fade') return ['頭髮太短，夾不住']; if (p === 'pin' && (cap || !hat && ownHat())) return ['戴著帽子，髮飾看不到。帽子先拿下來'];
    if (p === 'hat' && m.hs === 'bun') return ['戴帽子的時候，丸子會放低盤到後面']; if (p === 'hat' && ownHat()) return ['這件衣服本來就附一頂帽子，會換成你選的這頂'];
    return [bust ? '照鏡子才看得到，在房間裡看不出來。買來自己開心的' : ''];
  }
  function drawAcc() {
    const now = curA(), hd = ONHEAD.includes(slot), v = now[slot], w = sayOf(slot), m = me(), worn = q => q && q[0] !== 'off', pic = (k, c) => { const a = { ...now, [slot]: [k, c] }; return slot === 'ear' ? C(icon(k, c, 50), 1) : hd ? C(face({ ...m, acc: a }, cur()), 1, 'a' + k) : C(fig({ ...m, acc: a }, cur()), 2, 'a' + k); };
    return `<div class="sl" role="group" aria-label="戴在哪裡">${SLOTS.map(([p, n]) => `<button type="button" class="${slot === p ? 'on' : ''}${worn(now[p]) ? ' has' : ''}" aria-pressed="${slot === p}" data-slot="${p}"><i>${worn(now[p]) ? C(icon(now[p][0], now[p][1], 36), 1) : ''}</i>${n}</button>`).join('')}</div>
      <div class="cg ag">${`<button type="button" class="cell no${hd ? ' hd' : ''}${(v ? v[0] === 'off' : slot !== 'hat' || !ownHat()) ? ' on' : ''}" aria-pressed="${v ? v[0] === 'off' : slot !== 'hat' || !ownHat()}" data-ak=""><div class="im">${w[0]}</div></button>`}${X.ACC_KEYS.filter(k => X.ACC[k].slot === slot && accArt(k)).map(k => { const c = accCol(k), on = v && v[0] === k, any = X.ACC[k].colors.some((q, i) => X.hasAcc(S(), k, i));
        return cell((hd ? 'hd' : '') + (slot === 'ear' ? ' ei' : ''), on, (on ? `<i class="wear">${w[ownA(v) ? 1 : 2]}</i>` : '') + pic(k, c), X.ACC[k].name, `<small>${any ? '有了' : fmt(X.ACC[k].price)}</small>`, `data-ak="${k}" data-ac="${c}"`); }).join('')}</div>`;
  }
  function accInfo() {
    const v = curA()[slot], w = sayOf(slot), t = SLOTS.find(q => q[0] === slot)[1]; if (!v || v[0] === 'off') return `<div class="m-info"><div class="t"><b>${t}</b><small>${slot === 'hat' && !v && ownHat() ? '衣服自己附的那頂' : w[3]}</small></div></div><div class="m-sub"><p>${w[4]}</p></div>`;
    const [k, c] = v, f = X.ACC[k], [tip, hair] = accTip(k);
    return `<div class="m-info"><div class="t"><b>${f.name}</b><small>${f.colors[c].n}${ownA(v) ? '' : '・' + fmt(f.price)}</small></div><div class="m-dots" role="group" aria-label="顏色">${f.colors.map((q, i) => `<button type="button" class="${i === c ? 'on' : ''}${X.hasAcc(S(), k, i) ? ' own' : ''}" aria-pressed="${i === c}" data-ak="${k}" data-ac="${i}" aria-label="${q.n}"><i style="background:${q.sw}"></i></button>`).join('')}</div></div><div class="m-sub">${tip ? `<p class="m-tip">${tip}</p>` : `<p>${f.note}</p>`}${hair ? '<button type="button" class="m-ln" data-tab="hair">換頭髮</button>' : ''}</div>`;
  }
  const accIt = (k, c) => {   // 戴、不戴。衣服自己附帽子：「不戴」是連那頂一起拿下來（off），再按一次戴回去
    arm = 0; const a = { ...curA() }; if (k) a[slot] = [k, c]; else if (slot === 'hat' && ownHat() && !(a.hat && a.hat[0] === 'off')) a.hat = ['off']; else delete a[slot];
    if (X.ACC_SLOTS.every(p => !a[p] || ownA(a[p]))) { tryA = null; change({ acc: a }); } else tryA = a;
  };
  const lookOf = l => ({ ...me(), hs: l.hs, hair: l.hair, eye: l.eye, glam: l.glam, lip: l.lip, acc: X.accOwn(S(), l.acc).acc }), worn = l => X.wearOwn(S(), l.wear), names = w => PARTS.filter(p => w[p]).map(p => name(w[p][0])).join('、') || '家裡那套';
  function drawLook() { const L = X.looksOf(S()); return `<p class="say">頭髮和妝也會一起掛起來。早上可以多睡五分鐘</p>${Array.from({ length: X.LOOK.slots }, (_, i) => { const l = L.find(t => t.slot === i); if (!l) return `<div class="lk e"><div class="im">空的衣架</div><div class="m"><b>第 ${i + 1} 套</b><small>還沒掛東西</small></div><button type="button" class="m-go" data-keep="${i}">掛起來</button></div>`;
    const w = worn(l); return `<div class="lk"><div class="im">${C(face(lookOf(l), w.wear), 1, 'lf' + i)}${C(fig(lookOf(l), w.wear), 1, 'lb' + i)}</div><div class="m"><b>${esc(l.name)}</b><small>${w.miss.length ? '少了一件，先拿家裡的頂著' : names(l.wear)}</small></div><button type="button" class="mo" data-more="${i}" aria-label="整理${esc(l.name)}">整理</button><button type="button" class="m-go m-main" data-put="${i}">穿上</button></div>`; }).join('')}`; }
  const PAGES = [['cloth', '衣服', drawCloth], ...(accOn() ? [['acc', '配件', drawAcc]] : []), ['hair', '頭髮', drawHair], ['face', '臉', drawFace], ['look', '搭配', drawLook]], ACTS = [['sit', () => sit ? '站' : '坐'], ['turn', () => '轉身']];
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- 外框 ----------
  function info() {
    if (tab === 'acc') return accInfo(); if (tab !== 'cloth') return ''; const w = cur(), p = focus && w[focus] ? focus : PARTS.find(q => w[q]); if (!p) return `<div class="m-info"><div class="t"><b>家裡那套</b><small>免費</small></div></div><div class="m-sub"><p>洗到領口鬆了還在穿</p></div>`;
    const v = w[p], [k, c] = v, f = X.CLOTH[k], cs = f.colors.map((q, i) => [q, i]).filter(([, i]) => src === 'shop' || own([k, i]) || i === c), mix = p !== 'set' && w.up && w.low, note = noteOf(v);
    return `<div class="m-info"><div class="t"><b>${f.name}</b><small>${f.colors[c].n}${own(v) ? mix ? `・配${name(w[p === 'up' ? 'low' : 'up'][0])}` : p !== 'set' ? '・配家裡那套' : '' : '・' + fmt(price(k)) + (p === 'set' && innerWidth >= NARROW ? '，含鞋' : '')}</small></div>${cs.length > 1 ? `<div class="m-dots" role="group" aria-label="顏色">${cs.map(([q, i]) => `<button type="button" class="${i === c ? 'on' : ''}${src === 'shop' && own([k, i]) ? ' own' : ''}" aria-pressed="${i === c}" data-dk="${k}" data-dc="${i}" aria-label="${q.n}"><i style="background:${q.sw}"></i></button>`).join('')}</div>` : ''}</div><div class="m-sub"><p>${note}</p>${f.ways ? `<div class="seg ways" role="group" aria-label="穿法">${f.ways.map((n, i) => `<button type="button" class="${(v[2] || 0) === i ? 'on' : ''}" aria-pressed="${(v[2] || 0) === i}" data-way="${i}">${n}</button>`).join('')}</div>` : ''}</div>`;
  }
  function bar() {
    const u = unpaid(); if (u.length) { const n = u.reduce((a, q) => a + cost(q), 0), ok = host.money() >= n, a = arm > performance.now(); return `<button type="button" class="m-btn" data-b="off">放回架上</button><button type="button" class="m-btn m-main${a ? ' m-arm' : ''}" data-b="buy" ${ok ? '' : 'disabled'}>${!ok ? `還差 ${fmt(n - host.money())}` : a ? `再按一次，花 ${fmt(n)}` : `買下來 ${fmt(n)}`}</button>`; }
    return `<button type="button" class="m-btn" data-b="undo" ${undo.length ? '' : 'disabled'}>上一步</button><button type="button" class="m-btn m-main" data-b="go">${first ? '先這樣，去換衣服' : '就穿這樣'}</button>`;
  }
  const stamp = () => J([X.meOf(S()), X.looksOf(S()), S().items.filter(t => X.CLOTH[t.key]).map(t => [t.key, t.c, t.qty]), X.accsOf(S())]);
  function render(keep) {
    if (!el) return; const box = pan(), top = keep ? box.scrollTop : 0, a = document.activeElement, sig = a && a !== document.body && el.contains(a) && a.tagName === 'BUTTON' ? Object.entries(a.dataset).map(([k, v]) => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${v}"]`).join('') : '';
    slots = []; queue = []; seen = stamp(); const m = dressed(), smile = first || tab === 'face' ? 'smile' : 'normal';
    $('.m-money').textContent = fmt(host.money()); $('.m-warn').hidden = !bad;
    want($('.fr canvas'), face(m, cur(), smile)); want($('.body canvas'), fig(m, cur(), { dir, sit }));
    $('.turn').innerHTML = ACTS.map(([k, n]) => `<button type="button" data-b="${k}">${n()}</button>`).join('');
    $('.inf').innerHTML = info(); $('.m-tabs').innerHTML = PAGES.map(([k, n]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('');
    box.innerHTML = PAGES.find(q => q[0] === tab)[2](); $('.m-bar').innerHTML = bar(); box.scrollTop = top; if (!keep && tab === 'cloth' && src === 'mine' && (hop || innerHeight > 620)) { const on = box.querySelector('.cell.on'), r = on && on.getBoundingClientRect(), v = box.getBoundingClientRect(); if (r && r.bottom > v.bottom) box.scrollTop = r.bottom - v.bottom + 12; } hop = 0; paint(box);   // 「我的」先捲到穿著的那格（矮手機「我的／店裡」那排沒有黏在上面，只有按「我的」才捲）
    if (sig) { const b = el.querySelector('button' + sig); if (b) b.focus({ preventScroll: true }); }
    warm = tab !== 'hair' ? hairs(m) : []; if (!queue.length && !fly.size) idle();
  }
  const wearIt = (k, c, way) => {
    arm = 0; const w = k ? put(cur(), k, c, way) : half(); focus = k ? X.partOf(k) : null; if (PARTS.every(p => !w[p] || own(w[p]))) { tryW = null; change({ wear: w }); } else tryW = w;   // 有一件沒買過：整身算試穿，不存
  };
  function buy() {
    const now = performance.now(), u = unpaid(), n = u.reduce((a, q) => a + cost(q), 0); if (now < lock || !u.length) return;
    if (n >= 20000 && arm < now) { arm = now + 4000; lock = now + 500; clearTimeout(armT); armT = setTimeout(() => { arm = 0; if (el) $('.m-bar').innerHTML = bar(); }, 4050); return; }   // 兩萬以上再按一次；前半秒連點不算
    arm = 0; lock = now + 900; const w = cur(), ac = curA(), all = u.every(q => X.ACC[q[0]]); let got = 0; for (const q of u) { if (!host.act({ t: X.ACC[q[0]] ? 'buya' : 'buyc', k: q[0], c: q[1] })) break; got++; }   // 剛買完 0.9 秒，同一個位子的按鈕按了不算
    if (!got) return; const r = X.wearOwn(S(), w); const tw = tryW, ta = tryA; tryW = tryA = null; change({ wear: r.wear, acc: X.accOwn(S(), ac).acc }); if (got === u.length) host.toast(all ? '買下來了，已經在身上' : '買下來了，已經穿在身上'); else { tryW = tw; tryA = ta; }
  }
  function click(e) {
    const b = e.target.closest('button'); if (e.target.closest('.body') && !b) { dir = (dir + 1) % 4; return render(true); } if (!b || b.disabled || going) return; const d = b.dataset, now = performance.now(); let keep = true;
    if (d.tab) { keep = d.tab === tab; tab = d.tab; } else if (d.src) { keep = d.src === src; src = d.src; hop = 1; } else if (d.typ) { keep = d.typ === typ; typ = d.typ; }
    else if (d.slot) { slot = d.slot; arm = 0; } else if (d.ak != null) accIt(d.ak, +d.ac);
    else if (d.hair) change({ hair: +d.hair }); else if (d.hs) change({ hs: d.hs }); else if (d.skin) change({ skin: +d.skin }); else if (d.iris) change({ iris: d.iris });
    else if (d.mk) { const m = me(); change(d.mk === 'eye' ? { eye: m.eye === 'lash' ? 'flat' : 'lash' } : { [d.mk]: m[d.mk] ? 0 : 1 }); }
    else if (d.k != null) wearIt(d.k, +d.kc); else if (d.dk) { const v = cur()[X.partOf(d.dk)]; wearIt(d.dk, +d.dc, v && v[2]); } else if (d.way) { const v = cur().set; wearIt(v[0], v[1], +d.way); }
    else if (d.keep) { if (!X.meOf(S()) && !send(plain(me()))) return; if (host.act({ t: 'looksave', slot: +d.keep })) host.toast('掛好了'); }
    else if (d.put) { const l = X.looksOf(S()).find(t => t.slot === +d.put); if (!l) return; const w = worn(l); tryW = tryA = null; focus = null; change({ hs: l.hs, hair: l.hair, eye: l.eye, glam: l.glam, lip: l.lip, wear: w.wear, acc: X.accOwn(S(), l.acc).acc }); host.toast(w.miss.length ? '少了一件，先拿家裡的頂著' : `換成「${l.name}」了`); }
    else if (d.more) return tidy(+d.more); else if (d.b === 'turn') dir = (dir + 1) % 4; else if (d.b === 'sit') sit = sit ? 0 : 1;
    else if (d.b === 'undo') { const u = undo.pop(); if (u) send({ ...u, wear: X.wearOwn(S(), u.wear).wear, acc: X.accOwn(S(), u.acc).acc }); } else if (d.b === 'off') { tryW = tryA = null; arm = 0; } else if (d.b === 'buy') buy();
    else if (d.b === 'go') { if (now < lock) return; if (first && b.closest('.m-bar')) { if (!X.meOf(S())) send(plain(me())); first = false; tab = 'cloth'; keep = false; } else return leave(); } else return;
    render(keep);
  }
  // ---------- 整理：改名字、換成現在這身、拿掉 ----------
  function tidy(i) {
    const at = () => X.looksOf(S()).find(t => t.slot === i); if (!at()) return; if (!ask) history.pushState({ mir: 1, ask: 1 }, '');
    const box = document.createElement('div'); box.className = 'ask'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '整理這一套'); let armed = '', ready = 0, t = 0;
    box.innerHTML = `<div class="box"><h2>整理這一套</h2><div class="m-two"><div><div class="im a"></div><small>現在掛著的</small></div><div><div class="im b"></div><small>你身上這套</small></div></div><label for="mirNm">名字</label><div class="m-nm"><input id="mirNm" maxlength="16" autocomplete="off" enterkeyhint="done"><i></i></div>
      <button type="button" class="m-btn" data-a="swap"></button><button type="button" class="m-btn" data-a="del"></button><p>只是不掛了，衣服都還在</p><button type="button" class="m-btn m-main" data-a="ok">好</button></div>`;
    el.appendChild(box); const inp = box.querySelector('input'), cnt = box.querySelector('.m-nm i'); inp.value = at().name;
    const pics = () => { const l = at(), m = me(); if (!l) return; slots = []; box.querySelector('.a').innerHTML = C(face(lookOf(l), worn(l).wear), 1) + C(fig(lookOf(l), worn(l).wear), 1); box.querySelector('.b').innerHTML = C(face(m, m.wear), 1) + C(fig(m, m.wear), 1); paint(box); };
    const btns = () => { [['swap', '掛身上這套', '再按一次，蓋掉原本掛的'], ['del', '從衣架拿掉', '再按一次就拿掉']].forEach(([k, n, z]) => { const b = box.querySelector(`[data-a=${k}]`); b.textContent = armed === k ? z : n; b.classList.toggle('m-arm', armed === k); }); };
    const cut = () => { const v = [...inp.value]; if (v.length > X.LOOK.name && !inp.composing) inp.value = v.slice(0, X.LOOK.name).join(''); cnt.textContent = Math.min(v.length, X.LOOK.name) + '／' + X.LOOK.name; };   // 注音還沒選字的時候不要切
    inp.addEventListener('compositionstart', () => { inp.composing = true; }); inp.addEventListener('compositionend', () => { inp.composing = false; cut(); }); inp.oninput = cut; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); inp.blur(); } }; pics(); btns(); cut();
    ask = { done() { clearTimeout(t); const l = at(), v = X.lookName(inp.value); if (l && v && v !== l.name) host.act({ t: 'lookname', slot: i, name: v }); box.remove(); ask = null; render(true); }, pics };   // 名字：關掉就存，不用另外按
    let out = 0; const close = () => { if (!out) { out = 1; back1(() => ask && ask.done()); } };
    box.onclick = e => { e.stopPropagation(); if (e.target === box) return close(); const b = e.target.closest('button'), a = b && b.dataset.a, now = performance.now(); if (!a || out) return; if (a === 'ok') return close();
      if (armed !== a) { armed = a; ready = now + 500; clearTimeout(t); t = setTimeout(() => { armed = ''; btns(); }, 4000); return btns(); } if (now < ready) return; clearTimeout(t); armed = ''; btns();   // 變朱色、4 秒內再按一次才算
      if (a === 'swap') { if (host.act({ t: 'looksave', slot: i, name: X.lookName(inp.value) || at().name })) { pics(); host.toast('掛好了'); } } else if (host.act({ t: 'lookdel', slot: i })) { close(); host.toast('拿掉了'); } };
  }
  // ---------- 開、關、返回鍵 ----------
  // 打開時在瀏覽紀錄多放一筆：手機的返回鍵先關「整理」，再關鏡子，最後才離開小島。畫面上的按鈕也走同一條（退一筆），紀錄才不會越疊越多
  const back1 = done => { let hit = 0; const f = () => { if (!hit) { hit = 1; done(); } }; back1.f = f; history.back(); setTimeout(() => { if (back1.f === f) back1.f = null; f(); }, 600); };   // 有的 App 內瀏覽器不會通知：0.6 秒後自己關
  function back(e) { if (!el) return; const f = back1.f, st = e && e.state || {}; back1.f = null; if (f) return f(); if (ask && !st.ask) ask.done(); if (!st.mir) shut(); }
  const leave = () => { if (going) return; going = 1; back1(shut); };
  const key = e => { if (e.key === 'Escape' && el && !e.isComposing) { e.preventDefault(); if (ask) ask.done(), history.back(); else leave(); } };
  function shut() {
    if (!el) return; if (ask) ask.done(); const tried = tryW ? '試穿的放回架上了' : tryA ? '試戴的放回架上了' : '', m = X.meOf(S()), p = m && face(m, m.wear), c = p && have(p); clearTimeout(armT); clearTimeout(idT); queue = []; warm = []; last.clear(); document.removeEventListener('keydown', key); document.documentElement.classList.remove('mir-on'); el.remove(); el = null; const h = host; host = null; const g = document.createElement('div'); g.style.cssText = 'position:fixed;inset:0;z-index:62'; document.body.appendChild(g);   // 連點「照好了」：第二下不要按到底下的「會員・我」「擺放」。房間畫完那一格才開始算 0.45 秒，慢的手機才擋得住
   
    try { h.closed(c ? c.toDataURL() : '', touched); } finally { requestAnimationFrame(() => setTimeout(() => g.remove(), 450)); setTimeout(() => g.remove(), 3000); } if (p && !c) { queue.push({ p, fn: q => h.face(q.toDataURL()) }); pump(); } setTimeout(() => { if (!el && !fly.size) stop(); }, 20000); if (tried) h.toast(tried);
  }
  function open(h, o = {}) {
    if (el) return; host = h; css(); first = !X.meOf(S()); if (first) tab = 'hair'; else if (o.try) tab = 'cloth'; src = 'mine'; typ = 'all'; tryW = tryA = null; dir = sit = arm = lock = going = 0; undo = []; focus = null; touched = bad = false;
    el = document.createElement('div'); el.id = 'mirror'; el.className = 'mirror'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '照鏡子');
    el.innerHTML = `<div class="m-app"><div class="m-top"><button type="button" data-b="go">← 照好了</button><b>照鏡子</b><span class="m-money"></span></div><div class="mir"><div class="fr"><canvas width="64" height="64" role="img" aria-label="鏡子裡的你"></canvas><p class="m-warn" role="status" hidden>還沒存好，等一下會自己再試</p></div><div class="body"><div class="bg"></div><canvas width="34" height="46" style="width:102px;height:138px"></canvas><div class="turn"></div></div></div><div class="inf"></div><div class="m-tabs" role="tablist"></div><div class="pan"></div><div class="m-bar"></div></div>`;
    document.body.appendChild(el); document.documentElement.classList.add('mir-on'); night(); el.addEventListener('click', click); document.addEventListener('keydown', key); if (!(history.state && history.state.mir)) history.pushState({ mir: 1 }, ''); else if (history.state.ask) history.replaceState({ mir: 1 }, '');
    if (o.try && !first) { const [k, c] = o.try; if (drawn(k)) { src = 'shop'; typ = X.partOf(k); wearIt(k, c); } else h.toast('這件還在改尺寸，下次再來試'); }
    render(); if (first && o.try) host.toast('先挑一顆頭，衣服等一下再試');
  }
  function night() { if (!el) return; const n = host.night(); el.classList.toggle('night', n); $('.bg').style.backgroundImage = `url(${host.room[n ? 1 : 0]})`; }
  function sync() { if (!el) return; $('.m-money').textContent = fmt(host.money()); if (stamp() !== seen) { undo = []; if (ask) ask.pics(); if ((tryW || tryA) && X.meOf(S()) && !unpaid().length) tryW = tryA = null; if (!touched) { const f = !X.meOf(S()); if (first && !f) { first = false; tab = 'cloth'; } } render(true); } else if (unpaid().length) $('.m-bar').innerHTML = bar(); }   // 另一支手機動過、後端退回：換成最新的
  const net = ok => { bad = !ok; if (el) $('.m-warn').hidden = ok; };
  const hung = new Map(); function hang(k, c, z) { const id = [k, c, z].join('|'); if (hung.has(id)) return hung.get(id); if (!drawn(k)) return ''; const p = X.partOf(k), b = make(fig(X.LOOK.def, { [p]: [k, c] })), cv = blank(24 * z, 28 * z), x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(b, 5, p === 'low' ? 18 : 13, 24, 28, 0, 0, 24 * z, 28 * z); const u = cv.toDataURL(); hung.set(id, u); return u; }

  // ---------- 樣式（只管 #mirror 裡面）----------
  function css() {
    if (document.getElementById('mirCss')) return; const SE = "'Noto Serif TC',serif", SA = "'Noto Sans TC',sans-serif", sc = t => t.replace(/([^{}]+)\{([^{}]*)\}/g, (m, s, b) => s.split(',').map(q => (q = q.trim(), q[0] === '&' ? '#mirror' + q.slice(1) : '#mirror ' + q)).join(',') + '{' + b + '}');
    const main = `
&{--mh:168px;--p:160px;--ac:112 99 85;--wood:138 106 74;--glass:236 228 214;position:fixed;inset:0;z-index:62;background:rgb(var(--wabi-bg));font-family:${SA};font-size:13px;line-height:1.5;color:rgb(var(--wabi-text));-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
&.night{--ac:201 166 107;--glass:74 70 96}
*{box-sizing:border-box}button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;touch-action:manipulation;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:2px solid rgb(var(--wabi-shu));outline-offset:1px}canvas{image-rendering:pixelated;display:block}
.m-app{height:100%;max-width:560px;margin:0 auto;display:flex;flex-direction:column}
.m-top{flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:calc(2px + env(safe-area-inset-top)) 14px 2px}.m-top button{min-height:44px;text-align:left;font-size:13px;letter-spacing:.06em;color:rgb(var(--wabi-dark))}.m-top b{font:500 17px ${SE};letter-spacing:.24em;margin-right:-.24em;color:rgb(var(--wabi-dark))}.m-top .m-money{text-align:right;color:rgb(var(--wabi-shu));font-size:14px;letter-spacing:.02em}
.mir{flex:none;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;padding:0 12px;height:var(--mh)}
.fr{position:relative;width:calc(var(--p) + 8px);height:var(--mh);border:4px solid rgb(var(--wood));border-radius:4px;background:rgb(var(--glass));overflow:hidden;display:flex;align-items:flex-end;justify-content:center}.fr canvas{width:var(--p);height:var(--p);flex:none}.m-warn{position:absolute;left:0;right:0;bottom:0;margin:0;padding:3px 4px;background:rgb(var(--wabi-bg)/.92);color:rgb(var(--wabi-shu));font-size:11px;line-height:1.45;text-align:center}.m-warn[hidden]{display:none}
.body{position:relative;height:var(--mh);border-radius:4px;overflow:hidden;cursor:pointer}.body .bg{position:absolute;left:-6px;bottom:-6px;width:396px;height:180px;background-size:396px 180px;image-rendering:pixelated}.body canvas{position:absolute;left:24px;bottom:8px}
.turn{position:absolute;right:4px;bottom:4px;display:flex;flex-direction:column;gap:4px}.turn button{width:44px;height:44px;border-radius:50%;background:rgb(var(--wabi-bg)/.9);color:rgb(var(--wabi-dark));font-size:12px;letter-spacing:.04em}
.inf{flex:none}.m-info{height:52px;display:flex;align-items:center;gap:8px;padding:4px 14px 0}.m-sub{height:40px;display:flex;align-items:center;gap:10px;padding:0 14px}.m-sub p{flex:1;min-width:0;margin:0;font:12px/16px ${SE};color:rgb(var(--wabi-text));display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.m-sub .m-tip{padding-left:9px;border-left:3px solid rgb(var(--wabi-dark));font-family:${SA};color:rgb(var(--wabi-dark))}.m-ln{flex:none;min-height:40px;padding:0 11px;border:1px solid rgb(var(--wabi-dark));border-radius:3px;font-size:13px;color:rgb(var(--wabi-dark))}.m-sub .ways{flex:none}.m-sub .ways button{min-width:56px;min-height:38px;padding:0 8px}.m-info .t{flex:1;min-width:0}.m-info b{display:block;font:500 15px/1.4 ${SE};letter-spacing:.06em;color:rgb(var(--wabi-dark));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.m-info small{display:block;font-size:12px;line-height:1.45;color:rgb(var(--ac))}
.m-dots{flex:none;display:flex}.m-dots button{width:36px;height:44px;display:flex;align-items:center;justify-content:center;position:relative}.m-dots i{width:24px;height:24px;border-radius:50%;border:1px solid rgb(var(--ac)/.6)}.m-dots .on i{box-shadow:0 0 0 2px rgb(var(--wabi-bg)),0 0 0 4px rgb(var(--wabi-dark))}.m-dots .own::after{content:'有';position:absolute;right:-1px;top:1px;font-size:11px;line-height:15px;width:15px;border-radius:2px;background:rgb(var(--wabi-dark));color:rgb(var(--wabi-bg));text-align:center}
.seg{display:flex;border:1px solid rgb(var(--wabi-dark));border-radius:4px;overflow:hidden}.seg button{flex:1;min-height:40px;padding:0 12px;font-size:13px;letter-spacing:.06em;white-space:nowrap}.seg button.on{background:rgb(var(--wabi-dark));color:rgb(var(--wabi-bg))}
.m-tabs{flex:none;display:flex;margin:2px 12px 0;padding:0;background:none;border:0;border-bottom:1px solid rgb(var(--wabi-sub))}.m-tabs button{flex:1;min-height:44px;font:15px ${SE};letter-spacing:.16em;color:rgb(var(--ac));border-bottom:2px solid transparent;margin-bottom:-1px}.m-tabs button.on{color:rgb(var(--wabi-dark));font-weight:600;border-color:rgb(var(--wabi-dark))}
.pan{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:6px 12px 12px;scrollbar-width:none}.pan::-webkit-scrollbar{display:none}
.m-bar{flex:none;display:flex;gap:8px;padding:8px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid rgb(var(--wabi-sub))}.m-btn{flex:1;min-height:48px;border:1px solid rgb(var(--ac)/.5);border-radius:3px;font-size:14px;letter-spacing:.1em;color:rgb(var(--wabi-dark))}.m-btn:disabled{opacity:.42}.m-btn.m-main{flex:2.1;background:rgb(var(--wabi-dark));border-color:rgb(var(--wabi-dark));color:rgb(var(--wabi-bg))}.m-btn.m-arm,.m-btn.m-main.m-arm{background:rgb(var(--wabi-shu));border-color:rgb(var(--wabi-shu));color:rgb(255 255 255)}&.night .m-btn.m-arm{color:rgb(var(--wabi-bg))}
.lab{display:flex;align-items:baseline;gap:8px;margin:12px 0 6px;font:500 14px ${SE};letter-spacing:.14em;color:rgb(var(--wabi-dark))}.lab:first-child{margin-top:2px}.lab small{font:12px ${SA};letter-spacing:.02em;color:rgb(var(--ac))}
.cell{position:relative;text-align:center;font-size:12px;line-height:18px;min-width:0}.cell .im{display:flex;align-items:flex-end;justify-content:center;height:64px;border-radius:4px;background:rgb(var(--glass));overflow:hidden}.cell .im canvas{flex:none}.cell.on .im{outline:2px solid rgb(var(--wabi-dark));outline-offset:0}.cell.on{color:rgb(var(--wabi-dark));font-weight:600}.cell span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cell small{display:block;font-size:12px;line-height:16px;color:rgb(var(--ac))}
.hg{display:grid;grid-template-columns:20px repeat(5,minmax(0,1fr));gap:2px 4px;align-items:start;margin-top:8px}.hg .im{height:62px}.hg .m-v{align-self:stretch;writing-mode:vertical-rl;font:13px ${SE};letter-spacing:.1em;color:rgb(var(--ac));display:flex;align-items:center;justify-content:center;border-right:1px solid rgb(var(--wabi-sub));margin-bottom:16px}
.sws{display:flex;justify-content:space-between}.sws button{width:41px;height:42px;display:flex;align-items:center;justify-content:center}.sws i{width:32px;height:32px;border-radius:50%;border:1px solid rgb(var(--ac)/.5);flex:none}.sws .on i{box-shadow:0 0 0 2px rgb(var(--wabi-bg)),0 0 0 4px rgb(var(--wabi-dark))}
.g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.g5{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.eye .im{height:44px;align-items:center}
.tg{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 10px;border:1px solid rgb(var(--wabi-sub));border-radius:4px;text-align:left;font-size:13px}.tg.on{border:2px solid rgb(var(--wabi-dark));padding:0 9px}.tg i{margin-left:auto;font-style:normal;font-size:12px;color:rgb(var(--ac))}
.row1{display:flex;gap:6px;align-items:center;margin-bottom:8px}.row1 .seg{flex:none}.chips{display:flex;gap:4px;flex:1;justify-content:flex-end}.chip{min-height:40px;padding:0 9px;border-radius:999px;border:1px solid rgb(var(--wabi-sub));font-size:13px;color:rgb(var(--ac))}.chip.on{border-color:rgb(var(--wabi-dark));color:rgb(var(--wabi-dark));font-weight:600}
.cg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 6px;align-items:start}.cg .cell>span i{font-style:normal;display:inline-block}.cg .cell>span{white-space:normal;line-height:16px;margin-top:4px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.cg .im{height:94px;padding-bottom:3px}.wear{position:absolute;left:3px;top:3px;padding:0 4px;font:11px/16px ${SE};color:rgb(var(--wabi-shu));border:1px solid rgb(var(--wabi-shu));border-radius:2px;background:rgb(var(--wabi-bg)/.92)}
.m-gh{grid-column:1/-1;font:14px ${SE};letter-spacing:.14em;color:rgb(var(--ac));margin-top:4px}.say{margin:0 0 7px;font:14px/1.7 ${SE};color:rgb(var(--wabi-text))}.say.none{margin:14px 0;text-align:center;color:rgb(var(--ac))}
.sl{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-bottom:9px}.sl button{min-height:60px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;line-height:16px;color:rgb(var(--ac))}.sl i{width:100%;max-width:44px;height:42px;border-radius:4px;border:1px dashed rgb(var(--ac)/.55);display:flex;align-items:center;justify-content:center;overflow:hidden}.sl .has i{border:1px solid transparent;background:rgb(var(--glass))}.sl .on{color:rgb(var(--wabi-dark));font-weight:600}.sl .on i{outline:2px solid rgb(var(--wabi-dark))}
.ag .hd .im{height:66px;padding:0}.ag canvas[width='1']{visibility:hidden}.ag .im{position:relative}.ag .no .im{background:none;border:1px dashed rgb(var(--ac)/.55);align-items:center;padding:0;color:rgb(var(--ac));font-size:12px}.ag .ei .im{align-items:center}
.lk{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 6px;border:1px solid rgb(var(--wabi-sub));border-radius:4px;margin-bottom:7px}.lk .im{flex:none;width:112px;height:66px;background:rgb(var(--glass));border-radius:3px;display:flex;align-items:flex-end;justify-content:center;gap:2px;overflow:hidden}.lk .m{flex:1;min-width:0}.lk .m b{display:block;font:500 15px/1.5 ${SE};color:rgb(var(--wabi-dark));overflow:hidden;text-overflow:ellipsis}.lk .m small{display:block;font-size:12px;line-height:1.5;color:rgb(var(--ac))}
.lk .m-go{flex:none;min-width:62px;min-height:44px;border:1px solid rgb(var(--wabi-dark));border-radius:3px;font-size:13px}.lk .m-go.m-main{background:rgb(var(--wabi-dark));color:rgb(var(--wabi-bg))}.lk .mo{flex:none;width:36px;min-height:44px;font-size:12px;color:rgb(var(--ac));text-decoration:underline;text-underline-offset:3px}.lk.e .im{background:none;border:1px dashed rgb(var(--ac)/.5);align-items:center;color:rgb(var(--ac));font-size:12px}
.ask{position:absolute;inset:0;z-index:2;background:rgb(0 0 0/.42);display:flex;align-items:center;justify-content:center;padding:16px}.ask .box{width:100%;max-width:343px;max-height:100%;overflow-y:auto;padding:20px 18px 18px;background:rgb(var(--wabi-bg));border-radius:10px}.ask h2{margin:0 0 12px;font:500 17px ${SE};letter-spacing:.12em;color:rgb(var(--wabi-dark))}.ask .m-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center}.ask .m-two small{font-size:12px;line-height:24px;color:rgb(var(--ac))}.ask .im{height:70px;display:flex;align-items:flex-end;justify-content:center;gap:4px;background:rgb(var(--glass));border-radius:4px;overflow:hidden}.ask label{display:block;margin-top:8px;font-size:12px;color:rgb(var(--ac))}
.ask .m-nm{display:flex;align-items:center;border-bottom:1px solid rgb(var(--ac));margin-bottom:14px}.ask input{flex:1;min-width:0;height:44px;border:0;background:none;outline:0;font:17px ${SE};color:rgb(var(--wabi-dark));-webkit-user-select:text;user-select:text}.ask .m-nm i{font-style:normal;font-size:12px;color:rgb(var(--ac))}.ask .m-btn{display:block;width:100%;min-height:46px;margin-top:8px}.ask p{margin:8px 0 4px;font-size:12px;color:rgb(var(--ac));text-align:center}`;
    const s = document.createElement('style'); s.id = 'mirCss'; s.textContent = sc(main) + `@media(min-height:621px){${sc('.row1{position:sticky;top:-6px;z-index:1;margin:-6px -12px 2px;padding:6px 12px;background:rgb(var(--wabi-bg))}')}}@media(max-height:620px){${sc('&{--mh:136px;--p:128px}')}}@media(max-width:${NARROW}px){${sc('&{--mh:136px;--p:128px}.chip{padding:0 6px}.seg button{padding:0 9px}.tg{flex-direction:column;align-items:flex-start;justify-content:center;gap:0;line-height:1.5}.tg i{margin-left:0}.lk .im{width:66px}.lk .im canvas+canvas{display:none}.m-dots button{width:34px}')}}html.mir-on .toast{top:auto!important;bottom:calc(76px + env(safe-area-inset-bottom))}`;
    document.head.appendChild(s);
  }
  root.XiaodaoMirror = { open, sync, net, back, shut, night, hang, drawn, isOpen: () => !!el, GROUPS, _state: () => ({ tab, src, typ, tryW: tryW && copy(tryW), tryA: tryA && copy(tryA), slot, first, undo: undo.length, bad, ask: !!ask, art: art.size, queue: queue.length + fly.size, worker: !!W, wok }) };
})(window);
