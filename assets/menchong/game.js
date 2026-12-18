
// 門・衝（menchong.html）的遊戲本體。說明在 docs/pages/menchong.md。
// 素材：Kenney（kenney.nl）的 Top-down Shooter、Topdown Tanks Redux、Tower Defense、UI Pack、
// Game Icons、Weapon Pack、Particle Pack、Kenney Fonts、Impact／Interface Sounds、Digital Audio，全部 CC0（assets/menchong/licenses/）
// 頁面先設好 window.MC = { real: 是不是正式（接真的錢包）, preview: 是不是試玩 } 再載這支。
(() => {
'use strict';
const MC = window.MC || { real: false, preview: true };
const BASE = 'assets/menchong/';

const W = 390, H = 844, TAU = Math.PI * 2;
const CJK = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const NUMF = 'KFuture, ' + CJK;
const DPR = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
const cv = document.getElementById('cv'), c = cv.getContext('2d');
let scale = 1;
function fit() {
  const dpr = window.devicePixelRatio || 1;
  const box = cv.parentElement.clientWidth || W;   // 外框（.mcwrap）的寬度，高度照 390:844
  scale = box / W;
  const cw = Math.round(W * scale * dpr), ch = Math.round(H * scale * dpr);
  cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px';
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }   // 大小沒變就不要重設（手機捲動網址列伸縮會一直觸發 resize）
  c.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  c.imageSmoothingQuality = 'high';
}
window.addEventListener('resize', fit); fit();

// ---------- 色票（風格規格第二節） ----------
const COL = {
  road: '#89a4a6', roadLine: 'rgba(125,150,152,0.33)', midLine: '#c9dadb',
  blueLight: '#35baf3', blue: '#1ea7e1', blueDark: '#166e93',
  redLight: '#fa4a32', red: '#e83018', redDark: '#9e1f0e',
  yellow: '#ffcc00', yellowDark: '#a88600', ink: '#2f3e46',
};

// ---------- 載入素材 ----------
const FILES = [
  'boss/tank_huge_vector5x', 'boss/tank_bigRed',
  'bullets/shotThin', 'bullets/shotLarge', 'bullets/shotOrange', 'bullets/shotRed',
  'characters/manBlue_gun', 'characters/manBlue_silencer', 'characters/manBlue_machine', 'characters/manBlue_hold', 'characters/zoimbie1_hold',
  'fx/explosion1', 'fx/explosion2', 'fx/explosion3', 'fx/explosion4', 'fx/explosion5',
  'fx/explosionSmoke1', 'fx/explosionSmoke3', 'fx/explosionSmoke4', 'fx/explosionSmoke5',
  'fx/p_circle_02', 'fx/p_circle_05', 'fx/p_dirt_01', 'fx/p_smoke_04', 'fx/p_star_06',
  'icons/multiplayer', 'icons/target', 'icons/trophy', 'icons/star', 'icons/audioOn', 'icons/audioOff',
  'ui/blue_button00', 'ui/blue_button02', 'ui/blue_button09', 'ui/green_button00', 'ui/grey_button00', 'ui/grey_button02',
  'ui/grey_panel', 'ui/red_button06_red', 'ui/red_button11_red', 'ui/yellow_button00', 'ui/yellow_button09',
  'weapons/pistol', 'weapons/shotgun', 'weapons/machinegun', 'weapons/uzi', 'weapons/sniper', 'weapons/flamethrower', 'weapons/rocketlauncher', 'bullets/ammo_rocket',
  'world/tileGrass1', 'world/tileGrass2', 'world/tileGrass_roadNorth', 'world/treeGreen_large', 'world/treeGreen_small',
  'world/bush_large', 'world/bush_small', 'world/rock_1', 'world/rock_2', 'world/rock_3', 'world/sandbagBeige',
  'world/crateWood', 'world/crateMetal', 'world/oilSpill_large', 'world/tracksSmall',
  'world/tileSand1', 'world/tileSand2', 'world/tileSand_roadNorth', 'world/barrelRed_top', 'world/barrelBlack_top', 'world/sandbagBrown',
  'boss/tank_bigRed_vector5x', 'bullets/bulletRed2_outline',
];
const IMG = {};
let loaded = 0, ready = false;
const loadImg = f => new Promise(res => { const im = new Image(); im.onload = () => { loaded++; res(); }; im.onerror = () => { loaded++; res(); }; im.src = BASE + f + '.png'; IMG[f.split('/')[1]] = im; });
const fontLoad = (window.FontFace ? new FontFace('KFuture', 'url(' + BASE + 'fonts/kfuture.ttf)').load().then(f => document.fonts.add(f)).catch(() => {}) : Promise.resolve());
Promise.all([...FILES.map(loadImg), fontLoad, document.fonts ? document.fonts.load('900 20px "Noto Sans TC"').catch(() => {}) : 0]).then(() => { prepAll(); ready = true; });

// ---------- 預先縮好、上好色的圖（每幀不做上色） ----------
function mk(w, h) {
  const e = document.createElement('canvas');
  e.width = Math.max(1, Math.ceil(w * DPR)); e.height = Math.max(1, Math.ceil(h * DPR));
  const x = e.getContext('2d'); x.scale(DPR, DPR); x.imageSmoothingQuality = 'high';
  return [e, x];
}
function hex(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function tintCanvas(e, color, mode) {
  const x = e.getContext('2d'), d = x.getImageData(0, 0, e.width, e.height), p = d.data, [r, g, b] = hex(color);
  for (let i = 0; i < p.length; i += 4) {
    if (mode === 'mul') { p[i] = p[i] * r / 255; p[i + 1] = p[i + 1] * g / 255; p[i + 2] = p[i + 2] * b / 255; }
    else if (mode === 'light') { const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / 255, k = Math.max(0, Math.min(1, (l - 0.75) / 0.25)); p[i] = r * (1 - k) + 255 * k; p[i + 1] = g * (1 - k) + 255 * k; p[i + 2] = b * (1 - k) + 255 * k; }
    else { p[i] = r; p[i + 1] = g; p[i + 2] = b; }
  }
  x.putImageData(d, 0, 0);
}
// prep(圖, 邏輯寬, { rot 弧度, tint 色, mode 'flat'|'mul'|'light' })
function prep(name, w, o = {}) {
  const im = IMG[name]; if (!im || !im.naturalWidth) return { c: mk(1, 1)[0], w: 1, h: 1 };
  const h = o.h || im.naturalHeight * w / im.naturalWidth, rot = o.rot || 0;
  const cs = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot));
  const bw = w * cs + h * sn, bh = w * sn + h * cs;
  const [e, x] = mk(bw, bh);
  x.translate(bw / 2, bh / 2); x.rotate(rot); x.drawImage(im, -w / 2, -h / 2, w, h);
  if (o.tint) tintCanvas(e, o.tint, o.mode || 'flat');
  return { c: e, w: bw, h: bh };
}
function put(s, x, y, sc, alpha, rot) {
  sc = sc || 1;
  if (alpha !== undefined && alpha < 1) { if (alpha <= 0) return; c.globalAlpha = alpha; }
  if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(s.c, -s.w * sc / 2, -s.h * sc / 2, s.w * sc, s.h * sc); c.restore(); }
  else c.drawImage(s.c, x - s.w * sc / 2, y - s.h * sc / 2, s.w * sc, s.h * sc);
  c.globalAlpha = 1;
}
// 九宮格（UI Pack 是 1 倍圖，邊框 b 原尺寸＝邏輯 px）
function nine(name, x, y, w, h, b) {
  const im = IMG[name]; if (!im || !im.naturalWidth) return;
  const sw = im.naturalWidth, sh = im.naturalHeight;
  const bx = Math.min(b, w / 2), by = Math.min(b, h / 2);
  const sx = [0, b, sw - b, sw], sy = [0, b, sh - b, sh];
  const dx = [x, x + bx, x + w - bx, x + w], dy = [y, y + by, y + h - by, y + h];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const ww = dx[i + 1] - dx[i], hh = dy[j + 1] - dy[j];
    if (ww > 0.01 && hh > 0.01) c.drawImage(im, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], ww + 0.3, hh + 0.3);
  }
}

const S = {};
function prepAll() {
  // 角色：原圖朝右，小兵轉成朝上、殭屍朝下
  S.men = ['manBlue_gun', 'manBlue_silencer', 'manBlue_silencer', 'manBlue_machine', 'manBlue_machine', 'manBlue_machine', 'manBlue_machine', 'manBlue_machine'].map(n => prep(n, 26, { rot: -Math.PI / 2 }));
  S.zombie = prep('zoimbie1_hold', 33);
  S.zombieW = prep('zoimbie1_hold', 33, { tint: '#ffffff' });
  // 殭屍（含影子）預先轉好 5 個搖擺角度，每幀不用旋轉
  const zv = white => [-0.14, -0.07, 0, 0.07, 0.14].map(a => {
    const [e, x] = mk(48, 48);
    if (!white) { x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.ellipse(26, 30, 13, 8, 0, 0, TAU); x.fill(); }
    const z = white ? S.zombieW : S.zombie; x.translate(24, 24); x.rotate(Math.PI / 2 + a); x.drawImage(z.c, -z.w / 2, -z.h / 2, z.w, z.h);
    return { c: e, w: 48, h: 48 };
  });
  S.zombieV = zv(false); S.zombieVW = zv(true);
  S.bosses = {
    huge: { s: prep('tank_huge_vector5x', 150), w: prep('tank_huge_vector5x', 150, { tint: '#ffffff' }) },
    bigRed: { s: prep('tank_bigRed_vector5x', 160), w: prep('tank_bigRed_vector5x', 160, { tint: '#ffffff' }) },
  };
  S.shell = prep('bulletRed2_outline', 14, { rot: Math.PI });
  S.bossThumb = { huge: prep('tank_huge_vector5x', 50), bigRed: prep('tank_bigRed_vector5x', 56) };
  S.bossThumbS = { huge: prep('tank_huge_vector5x', 30), bigRed: prep('tank_bigRed_vector5x', 34) };
  S.gunWhite = prep('machinegun', 28); S.targetWhite = prep('target', 22);
  S.barrel = prep('barrelRed_top', 30);
  S.saw = (() => {
    const [e, x] = mk(56, 56); x.translate(28, 28);
    x.fillStyle = '#c3ccd1'; x.strokeStyle = '#4d5a61'; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 20 : 27; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#e7ecee'; x.beginPath(); x.arc(0, 0, 14, 0, TAU); x.fill();
    x.fillStyle = '#4d5a61'; x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(77,90,97,0.6)'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); x.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); x.stroke(); }
    return { c: e, w: 56, h: 56 };
  })();
  S.barrelW = prep('barrelRed_top', 30, { tint: '#ffffff' });
  S.starOff = prep('star', 26, { tint: '#b9c2c7' });
  S.starS = prep('star', 18, { tint: COL.yellow }); S.starSOff = prep('star', 18, { tint: '#b9c2c7' });
  S.tracks = prep('tracksSmall', 30);
  S.bossIcon = prep('tank_bigRed', 34);
  S.bossIconS = prep('tank_bigRed', 36);
  S.headIcon = prep('manBlue_hold', 24, { rot: -Math.PI / 2 });
  // 子彈：shotThin 靠顏色和大小分四級；散彈、機槍預先轉好三個角度
  const bulletOf = (w, tint, angles) => angles.map(a => prep('shotThin', w, tint ? { tint, mode: 'light', rot: a } : { rot: a }));
  S.bullets = [bulletOf(4.5, null, [0]), bulletOf(5, null, [0]), bulletOf(4, '#ffe066', [0]), bulletOf(5.5, '#ff9a2e', [-0.08, 0, 0.08]), bulletOf(6.5, '#ff5a3c', [0]),
    [prep('shotThin', 4, { h: 38, tint: '#bfe8ff', mode: 'light' })], [prep('p_circle_05', 32, { tint: '#ff6a1a' })], [prep('ammo_rocket', 30, { rot: -Math.PI / 2 })]];
  S.rocketPuff = prep('p_smoke_04', 22, { tint: '#9aa0a3' });
  S.flash = ['shotLarge', 'shotLarge', 'shotLarge', 'shotOrange', 'shotRed', 'shotLarge', 'shotOrange', 'shotRed'].map(n => prep(n, 9, { rot: Math.PI }));
  S.glow = prep('p_circle_05', 16, { tint: '#ffd27a' });
  S.spark = prep('p_star_06', 22, { tint: '#fff2b0' });
  S.sparkGate = prep('p_star_06', 14, { tint: '#d8f3ff' });
  S.sparkCrate = prep('p_star_06', 16, { tint: '#ffe28a' });
  S.sparkGold = prep('p_star_06', 18, { tint: '#ffd23f' });
  S.dirt = prep('p_dirt_01', 46, { tint: '#8fd44f' });
  S.puff = prep('explosionSmoke1', 26, { tint: '#d9f7b0', mode: 'mul' });
  S.decal = prep('oilSpill_large', 30, { tint: '#4f8a2e' });
  S.ring = prep('p_circle_02', 230, { tint: '#ffe9a0' });
  S.ringBoss = prep('p_circle_02', 520, { tint: '#fff3c0' });
  S.smokeGrey = prep('p_smoke_04', 70, { tint: '#5a5a5a' });
  S.explo = [1, 2, 3, 4, 5].map(i => prep('explosion' + i, 120));
  S.smoke = [3, 4, 5].map(i => prep('explosionSmoke' + i, 120));
  S.crateSmoke = prep('explosionSmoke4', 70);
  S.crate = prep('crateWood', 62);
  S.crateMetal = prep('crateMetal', 62);
  S.chip = prep('crateWood', 16);
  // 路邊
  S.props = {
    tree: prep('treeGreen_large', 66), treeS: prep('treeGreen_small', 36), bush: prep('bush_large', 50), bushS: prep('bush_small', 22),
    rock: [1, 2, 3].map(i => prep('rock_' + i, 34)), sand: prep('sandbagBeige', 30, { rot: Math.PI / 2 }),
    sandB: prep('sandbagBrown', 30, { rot: Math.PI / 2 }), drum: prep('barrelBlack_top', 26),
  };
  // HUD 和面板的小圖
  const WN = ['pistol', 'uzi', 'shotgun', 'machinegun', 'sniper', 'flamethrower', 'rocketlauncher'];
  const small = n => n === 'pistol' || n === 'uzi';
  S.weapon = { pistol2: prep('pistol', 36, { tint: '#1b2429', mode: 'mul' }) }; S.weaponS = {}; S.weaponBig = {}; S.weaponBigShadow = {};
  WN.forEach(n => {
    S.weapon[n] = prep(n, small(n) ? 30 : 38, { tint: COL.ink, mode: 'mul' });
    S.weaponS[n] = prep(n, small(n) ? 24 : 32, { tint: COL.ink, mode: 'mul' });
    const w = small(n) ? 120 : 220; S.weaponBig[n] = prep(n, w); S.weaponBigShadow[n] = prep(n, w, { tint: '#1b2429' });
  });
  S.icon = { people: prep('multiplayer', 22), target: prep('target', 22, { tint: COL.red }), trophy: prep('trophy', 30, { tint: COL.yellow }), star: prep('star', 26, { tint: COL.yellow }), audioOn: prep('audioOn', 20), audioOff: prep('audioOff', 20) };
  // 數字門的光牆（藍、紅各一張）
  S.wall = [false, true].map(good => {
    const w = 142, h = 64, [e, x] = mk(w, h), col = hex(good ? COL.blueLight : COL.redLight);
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, `rgba(${col},0.24)`); gr.addColorStop(1, `rgba(${col},0.51)`);
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.strokeStyle = 'rgba(255,255,255,0.15)'; x.lineWidth = 6;
    for (let s = -h; s < w; s += 22) { x.beginPath(); x.moveTo(s, h); x.lineTo(s + h, 0); x.stroke(); }
    x.restore();
    x.fillStyle = good ? COL.blueDark : COL.redDark; x.globalAlpha = 0.9; x.fillRect(0, h - 4, w, 4);
    return { c: e, w, h };
  });
  // 地面＋馬路：先畫成一張 256 高的長條，每幀捲動（草地、沙漠各一張）
  const strip = (t1, t2, edge, road, line) => {
    const SH = 256, [e, x] = mk(W, SH);
    for (let ty = 0; ty < SH / 64; ty++) for (let tx = 0; tx < Math.ceil(W / 64); tx++) {
      const k = Math.abs(Math.sin((tx + 1) * 12.9898 + (ty + 1) * 78.233) * 43758.5) % 1;
      x.drawImage(IMG[k < 0.8 ? t1 : t2], tx * 64, ty * 64, 64, 64);
    }
    const L = ROAD_L - 6, R = ROAD_R + 6, rd = IMG[edge];
    x.fillStyle = road; x.fillRect(L, 0, R - L, SH);
    for (let ty = 0; ty < SH / 64; ty++) { x.drawImage(rd, 14, 0, 20, 128, L - 10, ty * 64, 10, 64); x.drawImage(rd, 94, 0, 20, 128, R - 4, ty * 64, 10, 64); }
    x.fillStyle = line; for (let lx = L + 20; lx < R - 10; lx += 36) x.fillRect(lx, 0, 2, SH);
    return { c: e, h: SH };
  };
  S.strips = {
    grass: strip('tileGrass1', 'tileGrass2', 'tileGrass_roadNorth', COL.road, COL.roadLine),
    sand: strip('tileSand1', 'tileSand2', 'tileSand_roadNorth', '#d2a46c', 'rgba(170,125,70,0.3)'),
  };
}

// ---------- 音效（Web Audio，第一次按「出發」才開） ----------
const SND_FILES = ['impactGeneric_light_000', 'impactGeneric_light_001', 'impactGeneric_light_002', 'tick_002', 'impactSoft_medium_000', 'impactSoft_medium_001',
  'impactPunch_medium_000', 'impactPunch_medium_001', 'impactWood_light_000', 'impactWood_heavy_000', 'powerUp2', 'phaserUp3', 'lowDown', 'confirmation_002',
  'impactMetal_light_000', 'impactPlate_heavy_000', 'impactBell_heavy_000', 'threeTone1', 'select_001'];
let AC = null, soundOn = true;
const BUF = {};
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
  AC = new Ctx();
  const ext = new Audio().canPlayType('audio/ogg; codecs=vorbis') ? 'ogg' : 'mp3';
  SND_FILES.forEach(n => fetch(BASE + 'audio/' + n + '.' + ext).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(buf => { BUF[n] = buf; }).catch(() => {}));
}
const lastPlays = {};
function sfx(key, files, vol, opt = {}) {
  if (!AC || !soundOn) return;
  if (opt.max) { // 每秒最多幾次
    const t = AC.currentTime, arr = lastPlays[key] || (lastPlays[key] = []);
    while (arr.length && t - arr[0] > 1) arr.shift();
    if (arr.length >= opt.max) return; arr.push(t);
  }
  const name = Array.isArray(files) ? files[Math.floor(Math.random() * files.length)] : files;
  const buf = BUF[name]; if (!buf) return;
  const src = AC.createBufferSource(), g = AC.createGain();
  src.buffer = buf; src.playbackRate.value = opt.rate || 1; g.gain.value = vol;
  src.connect(g); g.connect(AC.destination); src.start(AC.currentTime + (opt.delay || 0));
}

// ---------- 武器 ----------
const GUNS = [
  // mult：每個人的火力倍數；cap：全隊每秒最多幾發（槍越好、子彈越多）
  // jitter：亂飄的角度；speed：子彈速度；pierce：穿過幾隻；splash：爆炸半徑；life：飛多久就消失（火焰）；gateK：打門加倍
  { name: '手槍', rate: 4, shots: 1, spread: 0, mult: 1, cap: 240, icon: 'pistol', fire: 10 },
  { name: '雙槍', rate: 5, shots: 2, spread: 0, mult: 2, cap: 420, icon: 'pistol2', fire: 10 },
  { name: '衝鋒槍', rate: 10, shots: 1, spread: 0, jitter: 0.05, speed: 820, mult: 3, cap: 560, icon: 'uzi', fire: 14 },
  { name: '散彈槍', rate: 6, shots: 3, spread: 0.08, mult: 4, cap: 600, icon: 'shotgun', fire: 12 },
  { name: '機關槍', rate: 12, shots: 2, spread: 0, speed: 820, mult: 6, cap: 850, icon: 'machinegun', fire: 16 },
  { name: '狙擊槍', rate: 4, shots: 1, spread: 0, speed: 1100, pierce: 5, mult: 8, cap: 500, icon: 'sniper', fire: 8, desc: '一發穿過 5 隻' },
  { name: '火焰槍', rate: 14, shots: 1, spread: 0, jitter: 0.18, speed: 640, life: 0.85, pierce: 4, mult: 11, cap: 700, icon: 'flamethrower', fire: 12, desc: '射程短、一路燒過去' },
  { name: '火箭筒', rate: 1.5, shots: 1, spread: 0, speed: 540, splash: 60, gateK: 4, mult: 15, cap: 160, icon: 'rocketlauncher', fire: 6, desc: '打到就炸一片' },
];

// ---------- 關卡 ----------
const ROAD_L = 50, ROAD_R = 340, MID = (ROAD_L + ROAD_R) / 2;
const LANE = [(ROAD_L + MID) / 2, (MID + ROAD_R) / 2];
const SQUAD_Y = 690, SPEED = 165, START_N = 5;
// 每一關是一份資料：在哪個距離放什麼。gate 兩邊的門、crate 武器箱、zombies 殭屍群（hp 血、bite 碰到吃幾人）、
// barrels 油桶（x 位置，打爆會炸死旁邊的殭屍）、boss 魔王。stars：過關時剩幾人拿 2 星、3 星。
const LEVELS = [
  {
    name: '草地', theme: 'grass', stars: [30000, 100000],
    boss: { img: 'huge', name: '鐵甲魔王', hp: 5000000 },
    events: [
      { d: 420, crate: { lane: 0, hp: 20 } },
      { d: 700, gate: [{ op: '+', v: 3 }, { op: '-', v: 3 }] },
      { d: 960, crate: { lane: 1, hp: 40 } },
      { d: 1150, zombies: 40, hp: 4, bite: 1 },
      { d: 1550, gate: [{ op: '×', v: 2 }, { op: '+', v: 2 }] },
      { d: 1900, crate: { lane: 1, hp: 70 } },
      { d: 2300, zombies: 100, hp: 30, bite: 2 },
      { d: 2700, gate: [{ op: '-', v: 10 }, { op: '×', v: 2 }] },
      { d: 3150, zombies: 160, hp: 60, bite: 5 },
      { d: 3500, crate: { lane: 0, hp: 180, metal: true } },
      { d: 3800, gate: [{ op: '+', v: 5 }, { op: '÷', v: 2 }] },
      { d: 4250, gate: [{ op: '×', v: 2 }, { op: '-', v: 30 }] },
      { d: 4480, crate: { lane: 1, hp: 300, metal: true } },
      { d: 4700, zombies: 300, hp: 3000, bite: 20 },
      { d: 5150, gate: [{ op: '-', v: 20 }, { op: '×', v: 2 }] },
      { d: 5850, boss: true },
    ],
  },
  {
    name: '沙漠', theme: 'sand', stars: [60000, 150000], intro: '新：紅油桶打爆炸一大片，別撞上；左右跑的門要穿過',
    boss: { img: 'huge', name: '鐵甲魔王・2 號', hp: 14000000 },
    events: [
      { d: 420, crate: { lane: 1, hp: 20 } },
      { d: 700, gate: [{ op: '-', v: 4 }, { op: '+', v: 3 }] },
      { d: 950, barrels: [110, 280] },
      { d: 1050, crate: { lane: 0, hp: 45 } },
      { d: 1250, zombies: 56, hp: 6, bite: 1, barrels: [195] },
      { d: 1650, gate: [{ op: '×', v: 2 }, { op: '-', v: 6 }] },
      { d: 2000, crate: { lane: 0, hp: 80 } },
      { d: 2180, slide: { op: '×', v: 2, amp: 90, spd: 1.5 } },
      { d: 2400, zombies: 128, hp: 45, bite: 2, barrels: [90, 195, 300] },
      { d: 2800, gate: [{ op: '+', v: 6 }, { op: '×', v: 2 }] },
      { d: 3250, zombies: 184, hp: 110, bite: 6, barrels: [120, 270, 195] },
      { d: 3600, crate: { lane: 1, hp: 200, metal: true } },
      { d: 3900, gate: [{ op: '÷', v: 2 }, { op: '+', v: 6 }] },
      { d: 4300, gate: [{ op: '-', v: 40 }, { op: '×', v: 2 }] },
      { d: 4550, crate: { lane: 0, hp: 320, metal: true } },
      { d: 4800, zombies: 320, hp: 5000, bite: 25, barrels: [80, 150, 240, 310, 195] },
      { d: 5250, gate: [{ op: '×', v: 2 }, { op: '-', v: 25 }] },
      { d: 5950, boss: true },
    ],
  },
  {
    name: '黃昏', theme: 'dusk', stars: [100000, 250000], intro: '魔王開砲，看到紅圈就閃。路上有鋸片和尖刺，別碰。',
    boss: { img: 'bigRed', name: '紅色重戰車', hp: 25000000, shoot: true },
    events: [
      { d: 420, crate: { lane: 0, hp: 25 } },
      { d: 700, gate: [{ op: '+', v: 4 }, { op: '-', v: 5 }] },
      { d: 960, crate: { lane: 1, hp: 50 } },
      { d: 1150, zombies: 64, hp: 7, bite: 1, barrels: [150, 240] },
      { d: 1550, gate: [{ op: '-', v: 8 }, { op: '×', v: 2 }] },
      { d: 1900, crate: { lane: 1, hp: 90 } },
      { d: 2080, saw: { x0: 195, amp: 115, spd: 1.3 } },
      { d: 2300, zombies: 136, hp: 50, bite: 2, barrels: [195] },
      { d: 2700, gate: [{ op: '×', v: 2 }, { op: '+', v: 8 }] },
      { d: 3150, zombies: 200, hp: 120, bite: 6, barrels: [100, 290] },
      { d: 3500, crate: { lane: 0, hp: 220, metal: true } },
      { d: 3650, spikes: { x0: 52, w: 140 } },
      { d: 3800, gate: [{ op: '+', v: 6 }, { op: '÷', v: 3 }] },
      { d: 4250, gate: [{ op: '-', v: 50 }, { op: '×', v: 2 }] },
      { d: 4480, crate: { lane: 1, hp: 340, metal: true } },
      { d: 4700, zombies: 340, hp: 5500, bite: 25, barrels: [120, 270] },
      { d: 5150, gate: [{ op: '×', v: 2 }, { op: '-', v: 30 }] },
      { d: 5850, boss: true },
    ],
  },
];
const BOSS_STOP = 250, BOSS_W = 150, BOSS_H = 184;
const MAXMEN = 110;
const BARREL_R = 95, SHELL_R = 55, SLIDE_W = 110;
const ZCOL = 32;

// ---------- 存檔和錢 ----------
// 關卡進度（每關幾顆星）存在這支手機；試玩跟正式分開存。
// 升級：正式版用共用錢包買，等級存在錢包的店面升級（Wallet.shop.lv 的 mcmen、mcgun、mcgate、mcpow，跟著 LINE 帳號走，最多 10 級）；
// 試玩版用試玩錢包（存在這支手機，一開始 $30,000）。
const SAVE_KEY = MC.preview ? 'dongbuli-menchong-preview' : 'dongbuli-menchong';
let SAVE = { stars: [], trial: 30000, up: {} };
try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (v && Array.isArray(v.stars)) SAVE = Object.assign(SAVE, v); } catch (e) {}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
const SHOPKEY = { men: 'mcmen', gun: 'mcgun', gate: 'mcgate', power: 'mcpow' };
const BANK = MC.real && window.Wallet ? {
  money: () => Wallet.money,
  lv: k => (Wallet.shop.lv[SHOPKEY[k]] || 0),
  price: base => Wallet.shopPrice(base),   // 打工店的店面升級：有「全店六折」就打六折
  buy(k, price) {
    if (!Wallet.spend(price)) return false;
    const sh = Wallet.shop; sh.lv[SHOPKEY[k]] = (sh.lv[SHOPKEY[k]] || 0) + 1; sh.spent += price; Wallet.setShop(sh);
    return true;
  },
  earn: n => { if (n > 0) Wallet.earn(n, 'gate'); },
} : {
  money: () => SAVE.trial,
  lv: k => SAVE.up[k] || 0,
  price: base => base,
  buy(k, price) { if (SAVE.trial < price) return false; SAVE.trial -= price; SAVE.up[k] = (SAVE.up[k] || 0) + 1; save(); return true; },
  earn: n => { SAVE.trial += n; save(); },
};
const UP = k => BANK.lv(k);
// ---------- 第四關以後：照同一套規則自動產生，一關比一關難 ----------
// 每多一關：殭屍和魔王的血 ×DIFF、殭屍多 5%、咬人更痛、壞門扣更多、魔王開砲更快。
// 門、油桶的位置用關卡號碼當種子亂數排，所以同一關每次都一樣。
const DIFF = 1.5;
const THEMES = [{ t: 'grass', n: '草地' }, { t: 'sand', n: '沙漠' }, { t: 'dusk', n: '黃昏' }];
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const LCACHE = {};
function levelData(i) { return i < LEVELS.length ? LEVELS[i] : (LCACHE[i] || (LCACHE[i] = genLevel(i))); }
function genLevel(i) {
  // 血量成長：到第八關每關 ×1.5，之後每關 ×1.25（太陡會變成只能一直刷）
  const r = rng(i * 7919 + 17), k = i - 2, g = Math.pow(DIFF, Math.min(k, 6)) * Math.pow(1.25, Math.max(0, k - 6)), th = THEMES[i % 3];
  const pick = a => a[Math.floor(r() * a.length)];
  const pair = (a, b) => r() < 0.5 ? [a, b] : [b, a];
  const plus = () => ({ op: '+', v: 3 + Math.floor(r() * 5) + Math.floor(k / 2) });
  const minus = big => ({ op: '-', v: (big ? 25 : 5) + Math.floor(r() * (big ? 30 : 8)) + k * (big ? 8 : 2) });
  const times = () => ({ op: '×', v: 2 });
  const horde = j => {
    const [n, hp, bite] = [[64, 7, 1], [136, 50, 2], [200, 120, 6], [340, 5500, 25]][j];
    // 前面的殭屍群血量長得慢（那時候人還少），最後一群才照整關的難度
    const f = [1 + 0.3 * k, Math.pow(g, 0.6), Math.pow(g, 0.85), g][j];
    return { zombies: Math.min(320, Math.round(n * (1 + 0.05 * k))), hp: Math.round(hp * f), bite: Math.round(bite * (1 + 0.15 * k)),
      barrels: pick([[150, 240], [195], [100, 290], [80, 195, 310], [120, 270]]) };
  };
  const shoot = i % 2 === 1 || k >= 3;
  const boss = i % 2 ? { img: 'bigRed', name: '紅色重戰車・' + (i + 1) / 2 + ' 號' } : { img: 'huge', name: '鐵甲魔王・' + (i / 2 + 1) + ' 號' };
  Object.assign(boss, { hp: Math.round(25e6 * g), shoot, rate: Math.max(0.8, 1.6 - 0.07 * k) });
  // 片段洗牌：分四幕，每一幕有固定的「主菜」（門、殭屍群、武器箱），
  // 再從花樣裡抽 1～2 個（會跑的門、兩個都好的門、鋸片、尖刺）。每幕裡面的順序打亂。
  const shuffle = a => { for (let j = a.length - 1; j > 0; j--) { const q = Math.floor(r() * (j + 1)); [a[j], a[q]] = [a[q], a[j]]; } return a; };
  const extra = (safe) => {
    const t = safe ? pick(['slide', 'both']) : pick(['slide', 'both', 'saw', 'spikes', 'saw', 'spikes']);
    if (t === 'slide') return { slide: { op: '×', v: r() < 0.3 ? 3 : 2, amp: 80 + r() * 40, spd: 1.2 + r() * 0.8 }, len: 380 };
    if (t === 'both') return { gate: pair(times(), { op: '+', v: 20 + Math.floor(r() * 30) + 5 * k }), len: 400 };
    if (t === 'saw') return { saw: { x0: 150 + r() * 90, amp: 90 + r() * 40, spd: 1.1 + r() * 0.7 + k * 0.03 }, len: 330 };
    return { spikes: (() => { const w = 120 + r() * 60, x0 = r() < 0.5 ? ROAD_L + 2 : ROAD_R - w - 2; return { x0: r() < 0.25 ? MID - w / 2 : x0, w }; })(), len: 330 };
  };
  const lane = r() < 0.5 ? 0 : 1, nx = k >= 5 ? 2 : 1;
  const acts = [
    [{ gate: pair(plus(), minus(false)) }, horde(0), extra(true)],   // 第一幕人還很少，不放陷阱
    [{ gate: pair(times(), minus(false)) }, horde(1), ...Array.from({ length: nx }, () => extra(false))],
    [{ gate: pair({ op: '×', v: k >= 3 ? 3 : 2 }, plus()) }, horde(2), ...Array.from({ length: nx }, () => extra(false))],
    [{ gate: pair(plus(), { op: '÷', v: 2 }) }, { gate: pair(times(), minus(true)) }, horde(3), ...Array.from({ length: nx }, () => extra(false))],
  ];
  const crates = [{ crate: { lane, hp: 25 + 2 * k } }, { crate: { lane: 1 - lane, hp: 60 + 4 * k } }, { crate: { lane, hp: 120 + 6 * k } }, { crate: { lane: 1 - lane, hp: 220 + 10 * k, metal: true } }];
  acts[3].push({ crate: { lane, hp: 340 + 14 * k, metal: true }, len: 300 });
  const events = []; let d = 420;
  acts.forEach((act, j) => {
    if (crates[j]) { events.push({ d, ...crates[j] }); d += 300; }
    // 殭屍群固定放在這一幕最後，前面的門和花樣才有機會先讓人變多
    const hz = act.filter(it => it.zombies), rest = act.filter(it => !it.zombies);
    [...shuffle(rest), ...hz].forEach(it => { const len = it.len || (it.zombies ? 460 : 400); delete it.len; events.push({ d, ...it }); d += len; });
  });
  events.push({ d, gate: pair(times(), minus(true)) }); d += 700;
  events.push({ d, boss: true });
  return {
    name: th.n, theme: th.t, boss, stars: [Math.round(boss.hp / 150), Math.round(boss.hp / 60)],
    intro: shoot ? '魔王開砲，看到紅圈就閃。路上的花樣每關都不一樣。' : '殭屍和魔王一關比一關硬，路上的花樣每關都不一樣。',
    events,
  };
}
// 升級用錢包的錢買（錢包的店面升級最多 10 級），價錢照一級 ×1.5 往上，算到百位
const r100 = n => Math.round(n / 100) * 100;
const UPS = [
  { key: 'men', name: '開局人數', desc: lv => '開局 ' + (START_N + lv * 5) + ' 人', max: 10, cost: lv => r100(600 * Math.pow(1.5, lv)), icon: 'people' },
  { key: 'gun', name: '開局武器', desc: lv => '開局拿' + GUNS[lv].name, max: 3, cost: lv => [3000, 8000, 20000][lv], icon: 'gun' },
  { key: 'gate', name: '打門加成', desc: lv => '打門 +' + lv * 15 + '%', max: 10, cost: lv => r100(800 * Math.pow(1.5, lv)), icon: 'gate' },
  { key: 'power', name: '火力加成', desc: lv => '火力 +' + lv * 40 + '%', max: 10, cost: lv => r100(1000 * Math.pow(1.5, lv)), icon: 'power' },
];
const unlocked = i => i === 0 || (SAVE.stars[i - 1] || 0) > 0;

// 排版：殭屍群一排 10 隻、排得很密，整群的長度算得出來；
// 殭屍群前後都留空，門、箱子、陷阱不會跟殭屍疊在一起（太擠就把後面的東西往後推）
const ZROW = 10, ZGAP = 24;
const hordeLen = n => Math.ceil(n / ZROW) * ZGAP;
function layout(evs) {
  const out = evs.map(e => ({ ...e, done: false })).sort((a, b) => a.d - b.d);
  let shift = 0, free = 0, lastD = -1e9;
  for (const e of out) {
    e.d += shift;
    if (e.zombies && e.d < lastD + 220) { shift += lastD + 220 - e.d; e.d = lastD + 220; }   // 殭屍群前面留 220
    if (e.d < free) { shift += free - e.d; e.d = free; }
    if (e.zombies) free = e.d + hordeLen(e.zombies) + 220;   // 殭屍群後面也留 220
    if (!e.zombies) lastD = e.d;
  }
  return out;
}

let G;
function newGame(li = 0) {
  const L = levelData(li);
  G = {
    state: 'ready', li, L, t: 0, dist: 0, n: START_N + UP('men') * 5, cx: MID, targetX: MID, gun: UP('gun'),
    men: [], bullets: [], zombies: [], gates: [], crates: [], barrels: [], shells: [], slides: [], traps: [], walls: [], boss: null, parts: [], decals: [], pops: [], banner: null,
    reward: null,
    events: layout(L.events), fireAcc: 0, shake: 0, kills: 0, bossTouchAcc: 0, endAt: 0, flash: 0,
    lossAcc: 0, lossAt: 0, bossFxAt: 0, muzzles: 0, bossDmg: 0, bossDmgAt: 0, trapAcc: 0, phase: 'run', mult: 1, wallsBroken: 0, bonusEnd: 0,
  };
  G.bossD = G.events.find(e => e.boss).d;
  syncMen();
}
const now = () => G.t;
const rnd = (a, b) => a + Math.random() * (b - a);
const scrY = d => SQUAD_Y - (d - G.dist);
const gun = () => GUNS[G.gun];
const good = s => s.op === '+' ? s.v > 0 : s.op === '×';
const fmt = n => Math.ceil(n).toLocaleString('en-US');
const gateNum = v => { v = Math.floor(Math.abs(v)); return v < 10000 ? String(v) : short(v); };
// 大數字用萬、億（Kenney 字型的 K 看起來像 H）
const short = n => n >= 1e8 ? +(n / 1e8).toFixed(1) + '億' : n >= 1e4 ? +(n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + '萬' : String(Math.ceil(n));

function slot(i) { const r = 5.6 * Math.sqrt(i + 0.4), a = i * 2.39996; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.85 }; }
const radius = () => 5.6 * Math.sqrt(Math.min(G.n, MAXMEN)) + 10;
function syncMen(fromX, fromY) {
  const want = Math.min(G.n, MAXMEN);
  while (G.men.length < want) { const i = G.men.length, s = slot(i); G.men.push({ x: fromX !== undefined ? fromX + rnd(-30, 30) : G.cx + s.x, y: fromY !== undefined ? fromY + rnd(-10, 10) : SQUAD_Y + s.y, born: now(), ph: Math.random() * TAU, front: s.y < -2 }); }
  while (G.men.length > want) { const m = G.men.pop(); for (let k = 0; k < 3; k++) G.parts.push({ dot: COL.red, x: m.x, y: m.y, vx: rnd(-80, 80), vy: rnd(-80, 40), t: now(), life: 0.4, r: 2.5 }); }
}
function setN(v, label, isGood, x, y) {
  const before = G.n;
  G.n = Math.max(0, Math.floor(v));
  if (label) G.pops.push({ text: label, x, y, t: now(), good: isGood, size: 44 });
  if (!label && G.n < before) G.lossAcc += before - G.n;
  syncMen(G.n > before ? x : undefined, G.n > before ? y : undefined);
  if (G.n <= 0) lose();
}
function lose() { if (G.state === 'play') { G.state = 'lose'; G.endAt = now(); sfx('lose', 'lowDown', 0.6, { rate: 0.7 }); settle(false); } }
function win() { if (G.state === 'play') { G.state = 'win'; G.endAt = now(); sfx('win', 'threeTone1', 0.6, { delay: 0.6 }); settle(true); } }
// 結算：工資進錢包。一關約一分鐘，第一關 $2,000、每關多 $300（最多 $6,000），星星一顆多兩成五；
// 沒過關照跑了多遠給四成（車馬費）。
const wageBase = li => Math.min(6000, 2000 + 300 * li);
function settle(ok) {
  const st = ok ? 1 + (G.wallsBroken >= 3) + (G.wallsBroken >= 5) : 0;
  const prog = Math.min(1, G.dist / Math.max(1, G.bossD - BOSS_STOP));
  const coins = ok ? r100(wageBase(G.li) * (1 + 0.25 * (st - 1))) : r100(wageBase(G.li) * 0.4 * prog);
  const best = SAVE.stars[G.li] || 0;
  G.reward = { stars: st, coins, newBest: st > best };
  SAVE.stars[G.li] = Math.max(best, st); save();
  BANK.earn(coins);
}

// 特效小工具
function fx(sp, x, y, o) { G.parts.push(Object.assign({ sp, x, y, vx: 0, vy: 0, t: now(), life: 0.3, s0: 1, s1: 1, a0: 1, add: false, rot: 0, vr: 0 }, o)); }
function anim(x, y, w, delay, smoke) { G.parts.push({ anim: smoke ? S.smoke : S.explo, x, y, sc: w / 120, t: now() + (delay || 0), life: (smoke ? 3 : 5) * 0.04 + (smoke ? 0.8 : 0), hold: !!smoke, rot: rnd(0, TAU) }); }

// ---------- 更新 ----------
function update(dt) {
  G.t += dt;
  updateFx(dt);
  if (G.state !== 'play') return;
  const bossHold = G.boss && G.boss.hp > 0 && scrY(G.boss.d) >= BOSS_STOP;
  if (!bossHold) G.dist += SPEED * (G.phase === 'bonus' ? 1.4 : 1) * dt;
  G.cx += (G.targetX - G.cx) * Math.min(1, dt * 14);
  const rad = radius();
  G.cx = Math.max(ROAD_L + rad * 0.7, Math.min(ROAD_R - rad * 0.7, G.cx));
  G.men.forEach((m, i) => { const s = slot(i); m.x += (G.cx + s.x - m.x) * Math.min(1, dt * 8); m.y += (SQUAD_Y + s.y - m.y) * Math.min(1, dt * 8); });

  for (const e of G.events) {
    if (e.done || e.d - G.dist > 900) continue;
    e.done = true;
    if (e.gate) G.gates.push({ d: e.d, glass: e.glass || 0, sides: e.gate.map(g => ({ ...g, bump: -9, ticks: 0, hp: e.glass || 0, max: e.glass || 0, broken: false })), used: false });
    if (e.slide) G.slides.push({ d: e.d, op: e.slide.op, v: e.slide.v, amp: e.slide.amp || 95, spd: e.slide.spd || 1.5, ph: e.d * 0.01, bump: -9, ticks: 0, used: false });
    if (e.saw) G.traps.push({ type: 'saw', d: e.d, x0: e.saw.x0 || MID, amp: e.saw.amp || 100, spd: e.saw.spd || 1.4, ph: e.d * 0.013 });
    if (e.spikes) G.traps.push({ type: 'spikes', d: e.d, x0: e.spikes.x0, w: e.spikes.w || 150, ph: (e.d * 0.007) % 2 });
    if (e.crate) G.crates.push({ d: e.d, x: LANE[e.crate.lane], hp: e.crate.hp, max: e.crate.hp, metal: !!e.crate.metal, hitAt: -9 });
    // 殭屍群：一排 8 隻，一排一排往後排
    if (e.zombies) for (let k = 0; k < e.zombies; k++) G.zombies.push({ d: e.d + Math.floor(k / ZROW) * ZGAP + rnd(-4, 4), x: ROAD_L + 16 + (k % ZROW) * 28.5 + rnd(-4, 4), hp: e.hp, bite: e.bite || 1, wob: Math.floor(Math.random() * 5), ph: Math.random() * TAU, hitAt: -9, sp: rnd(8, 26), dr: rnd(-12, 12), sw: rnd(4.5, 8.5) });
    if (e.barrels) e.barrels.forEach((x, i) => G.barrels.push({ d: e.d + 20 + i * 26, x, hp: 6, hitAt: -9 }));
    if (e.boss) { const B = G.L.boss; G.boss = { d: e.d, hp: B.hp, max: B.hp, x: MID, hitAt: -9, img: B.img, name: B.name, shoot: !!B.shoot, rate: B.rate || 1.6, fireAt: 0 }; }
  }

  // 開槍：畫面上每個小兵都會開槍（每秒總數照槍有上限）。
  // 總火力＝人數 × 槍的倍數，人越多越痛；再平均分給每一發子彈
  const gn = gun();
  const men = G.men.length;
  const perMan = Math.min(gn.rate, gn.cap / Math.max(1, men * gn.shots));
  const perSec = men * perMan * gn.shots;
  const power = gn.mult * (8 + G.n) * (1 + 0.4 * UP('power'));
  const dmg = perSec ? power / perSec : 0;
  if (G.phase !== 'bonus') G.fireAcc += dt * men * perMan;   // 撞加分牆的時候不開槍，看得清楚
  G.muzzles = 0;
  if (G.fireAcc >= 1) sfx('fire', ['impactGeneric_light_000', 'impactGeneric_light_001', 'impactGeneric_light_002'], 0.15, { max: gn.fire, rate: rnd(0.9, 1.2) });
  while (G.fireAcc >= 1 && men) {
    G.fireAcc -= 1;
    const m = G.men[Math.floor(Math.random() * men)];
    for (let j = 0; j < gn.shots; j++) {
      const off = gn.shots === 1 ? 0 : j - (gn.shots - 1) / 2;
      const v = gn.spread ? j : 0, ang = off * gn.spread + (gn.jitter ? rnd(-gn.jitter, gn.jitter) : 0), sp = gn.speed || 760;
      G.bullets.push({ x: m.x + 3 + (gn.spread ? 0 : off * 6), y: m.y - 14 - rnd(0, 6), vx: Math.sin(ang) * sp, vy: -Math.cos(ang) * sp, dmg, v,
        t0: now(), life: gn.life || 0, pierce: gn.pierce || 0, splash: gn.splash || 0, gateK: gn.gateK || 1, crateK: gn.splash ? 6 : 1, g: G.gun });
    }
    if (m.front && G.muzzles < 12 && Math.random() < 0.25) { G.muzzles++; G.parts.push({ muzzle: true, man: m, t: now(), life: 0.05 }); }
  }

  // 殭屍照直排分格，子彈只檢查自己附近那幾格（殭屍一多，手機才跑得動）
  const zgrid = [];
  for (const z of G.zombies) { z.sy = scrY(z.d); if (z.sy < -30 || z.sy > H + 20) continue; const ci = Math.floor((z.x - ROAD_L + 40) / ZCOL); (zgrid[ci] || (zgrid[ci] = [])).push(z); }
  let booms = 0;
  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life && now() - b.t0 > b.life) { b.dead = true; continue; }
    if (b.splash && Math.random() < 0.4) fx(S.rocketPuff, b.x + rnd(-2, 2), b.y + 18, { life: 0.35, s0: 0.5, s1: 1.2, a0: 0.55 });
    if (b.y < -20 || b.x < ROAD_L - 10 || b.x > ROAD_R + 10) { b.dead = true; continue; }
    const col = Math.floor((b.x - ROAD_L + 40) / ZCOL); let pierced = false;
    for (let ci = col - 1; ci <= col + 1 && !b.dead && !pierced; ci++) { const list = zgrid[ci]; if (!list) continue; for (const z of list) {
      if (z.dead || z === b.lastZ) continue;
      const zy = z.sy;
      if (Math.abs(b.x - z.x) < 16 && Math.abs(b.y - zy) < 16) {
        if (b.splash) { b.dead = true; if (booms++ < 6) anim(b.x, b.y, b.splash * 1.6); splash(b.x, b.y, b.splash, b.dmg); sfx('rk', 'impactPlate_heavy_000', 0.3, { max: 6, rate: 1.3 }); break; }
        z.hp -= b.dmg; z.hitAt = now(); z.d += 3;
        if (b.pierce > 0) { b.pierce--; b.lastZ = z; pierced = true; } else b.dead = true;
        if (Math.random() < 0.3) fx(S.spark, b.x, b.y, { life: 0.08, s0: rnd(0.8, 1), s1: 0.45, add: true });
        sfx('zhit', ['impactSoft_medium_000', 'impactSoft_medium_001'], 0.3, { max: 8 });
        if (z.hp <= 0) killZombie(z, zy);
        break;
      }
    } }
    if (b.dead || pierced) continue;
    for (const br of G.barrels) {
      if (br.dead) continue;
      const by = scrY(br.d);
      if (Math.abs(b.x - br.x) < 16 && Math.abs(b.y - by) < 16) {
        br.hp -= 1; br.hitAt = now(); b.dead = true;
        if (br.hp <= 0) explodeBarrel(br, by);
        break;
      }
    }
    if (b.dead) continue;
    for (const cr of G.crates) {
      if (cr.dead) continue;
      const cy = scrY(cr.d);
      if (Math.abs(b.x - cr.x) < 32 && Math.abs(b.y - cy) < 32) {
        cr.hp -= b.crateK; cr.hitAt = now(); b.dead = true; if (b.splash) anim(b.x, b.y, 70);
        if (Math.random() < 0.2) fx(S.sparkCrate, b.x, b.y + 8, { life: 0.1, s1: 0.4, add: true });
        sfx('wood', 'impactWood_light_000', 0.3, { max: 8 });
        if (cr.hp <= 0) openCrate(cr, cy);
        break;
      }
    }
    if (b.dead) continue;
    // 會左右跑的門：只有一個，抓到才算
    for (const sl of G.slides) {
      if (sl.used) continue;
      const gy = scrY(sl.d), sx = slideX(sl);
      if (b.y > gy + 24 || b.y < gy - 40 || Math.abs(b.x - sx) > SLIDE_W / 2) continue;
      hitGateSide(sl, b.x, gy, b.gateK); b.dead = true; break;
    }
    if (b.dead) continue;
    // 數字門：一發子彈 +1，負的門一發 -1，打到變正
    for (const g of G.gates) {
      if (g.used) continue;
      const gy = scrY(g.d);
      if (b.y > gy + 24 || b.y < gy - 40) continue;
      const side = b.x < MID ? 0 : 1, s = g.sides[side];
      if (s.broken) continue;   // 碎掉的玻璃門：子彈直接穿過去
      if (g.glass) {   // 玻璃門：每一發都會裂，裂完就碎
        s.hp--; if (s.hp <= 0) { s.broken = true; for (let k = 0; k < 16; k++) fx(S.sparkGate, (side ? MID + 3 : ROAD_L) + rnd(0, 142), gy - rnd(0, 60), { vx: rnd(-160, 160), vy: rnd(-120, 120), life: 0.5, s0: 1.4, s1: 0.4, add: true }); sfx('glass', 'impactPlate_heavy_000', 0.4, { rate: 1.8 }); b.dead = true; break; }
      }
      hitGateSide(s, b.x, gy, b.gateK); if (b.splash) anim(b.x, b.y, 60);
      b.dead = true; break;
    }
    if (b.dead) continue;
    if (G.boss && G.boss.hp > 0) {
      const by = scrY(G.boss.d);
      if (Math.abs(b.x - G.boss.x) < BOSS_W / 2 - 4 && Math.abs(b.y - by) < BOSS_H / 2 - 4) {
        G.boss.hp -= b.dmg; G.boss.hitAt = now(); b.dead = true; G.bossDmg += b.dmg; if (b.splash && booms++ < 6) anim(b.x, b.y, 80);
        sfx('metal', 'impactMetal_light_000', 0.25, { max: 8 });
        if (now() - G.bossFxAt > 0.07) { G.bossFxAt = now(); anim(G.boss.x + rnd(-60, 60), by + rnd(10, 80), rnd(30, 44)); }
        if (Math.random() < 0.15) fx(S.spark, b.x, b.y, { life: 0.08, s1: 0.45, add: true });
        if (G.boss.hp <= 0) bossDie(by);
      }
    }
  }
  G.bullets = G.bullets.filter(b => !b.dead);

  for (const z of G.zombies) {
    if (z.dead) continue;
    const zy = scrY(z.d);
    if (zy > SQUAD_Y - 300) { z.d -= 60 * dt; z.x += Math.sign(G.cx - z.x) * Math.min(Math.abs(G.cx - z.x), 40 * dt); z.run = 1; }   // 近了就衝
    else if (zy > -40) {   // 一進畫面就慢慢晃過來：每隻速度、方向不一樣，偶爾換方向；走不了多遠，不會晃進前面的門
      z.d -= z.sp * dt; z.x += z.dr * dt;
      if (z.x < ROAD_L + 14) z.dr = Math.abs(z.dr); else if (z.x > ROAD_R - 14) z.dr = -Math.abs(z.dr);
      if (Math.random() < 0.6 * dt) z.dr = rnd(-12, 12);
    }
    if (zy > SQUAD_Y - rad + 6 && Math.abs(z.x - G.cx) < rad + 8) {
      z.dead = true; fx(S.dirt, z.x, zy, { life: 0.3, s0: 0.6, s1: 1, a0: 0.8 });
      setN(G.n - z.bite);
    } else if (zy > H + 40) z.dead = true;
  }
  G.zombies = G.zombies.filter(z => !z.dead);

  for (const br of G.barrels) {
    if (br.dead) continue;
    const by = scrY(br.d);
    if (by > SQUAD_Y - rad && by < SQUAD_Y + rad * 0.6 && Math.abs(br.x - G.cx) < rad + 10) { explodeBarrel(br, by); setN(G.n - Math.max(5, Math.ceil(G.n * 0.1))); }
    else if (by > H + 40) br.dead = true;
  }
  G.barrels = G.barrels.filter(br => !br.dead);
  for (const cr of G.crates) if (!cr.dead && scrY(cr.d) > H + 60) cr.dead = true;
  G.crates = G.crates.filter(cr => !cr.dead);

  for (const g of G.gates) {
    if (g.used) continue;
    const gy = scrY(g.d);
    if (gy >= SQUAD_Y - 4) {
      g.used = true;
      const side = G.cx < MID ? 0 : 1, s = g.sides[side];
      g.picked = side; g.usedAt = now();
      if (!s.broken) applyOp(s, LANE[side], SQUAD_Y - 90);
    }
  }
  for (const sl of G.slides) {
    if (sl.used) continue;
    if (scrY(sl.d) >= SQUAD_Y - 4) {
      sl.used = true; sl.usedAt = now(); const sx = slideX(sl);
      if (Math.abs(G.cx - sx) < SLIDE_W / 2 + rad * 0.3) { sl.hit = true; applyOp(sl, sx, SQUAD_Y - 90); }
      else G.pops.push({ text: '撲空', x: sx, y: SQUAD_Y - 80, t: now(), miss: true, size: 20 });
    }
  }
  G.slides = G.slides.filter(sl => !sl.used || now() - sl.usedAt < 0.5);
  // 陷阱：鋸片、尖刺。碰到就一直掉人（每秒至少 5 人，或 25%）
  let hurt = false;
  for (const tr of G.traps) {
    const ty = scrY(tr.d);
    if (ty < -60 || ty > H + 60) continue;
    if (tr.type === 'saw') {
      const sx = sawX(tr);
      for (const z of G.zombies) if (!z.dead && Math.abs(z.x - sx) < 26 && Math.abs(scrY(z.d) - ty) < 26) killZombie(z, scrY(z.d));
      if (Math.abs(ty - SQUAD_Y) < rad * 0.7 + 22 && Math.abs(sx - G.cx) < rad * 0.8 + 22) hurt = true;
    } else if (spikeState(tr) === 2 && Math.abs(ty - SQUAD_Y) < rad * 0.7 + 17 && G.cx + rad * 0.6 > tr.x0 && G.cx - rad * 0.6 < tr.x0 + tr.w) hurt = true;
  }
  if (hurt) {
    G.trapAcc += dt * Math.max(5, G.n * 0.25); G.shake = Math.max(G.shake, 2.5);
    if (G.trapAcc >= 1) { const k = Math.floor(G.trapAcc); G.trapAcc -= k; setN(G.n - k); sfx('saw', 'impactMetal_light_000', 0.3, { max: 8, rate: 1.4 }); }
  }
  G.traps = G.traps.filter(tr => scrY(tr.d) < H + 80);
  // 加分牆：剩下的人去撞，撞破一道花掉一些人，倍數往上
  if (G.phase === 'bonus') {
    for (const w of G.walls) {
      if (w.done) continue;
      if (scrY(w.d) >= SQUAD_Y - rad - 14) {
        w.done = true;
        if (G.n >= w.need) {
          w.broken = true; G.n -= w.need; syncMen(); G.mult = w.mult; G.wallsBroken++;
          anim(MID - 70, scrY(w.d), 110); anim(MID + 70, scrY(w.d), 110, 0.05);
          for (let k = 0; k < 10; k++) fx(S.chip, rnd(ROAD_L, ROAD_R), scrY(w.d), { vx: rnd(-200, 200), vy: rnd(-260, -80), life: 0.6, vr: rnd(-12, 12), rot: rnd(0, TAU) });
          G.pops.push({ text: '×' + w.mult, x: MID, y: SQUAD_Y - 120, t: now(), good: true, size: 52 });
          G.shake = 7; sfx('wall', 'impactWood_heavy_000', 0.6); sfx('wall2', 'phaserUp3', 0.4, { rate: 0.8 + w.mult * 0.06 });
        } else { win(); return; }
      }
      break;
    }
    if (G.dist > G.bonusEnd) { win(); return; }
  }
  G.gates = G.gates.filter(g => !g.used || now() - g.usedAt < 0.5);

  if (G.boss && G.boss.hp > 0) {
    const by = scrY(G.boss.d);
    // 紅色重戰車：每 1.6 秒朝小隊開一砲，砲彈 1 秒後落地，地上先出現紅圈
    if (G.boss.shoot && by > 60 && now() > G.boss.fireAt) {
      G.boss.fireAt = now() + G.boss.rate;
      const tx = Math.max(ROAD_L + 30, Math.min(ROAD_R - 30, G.cx + rnd(-25, 25)));
      G.shells.push({ x0: G.boss.x + rnd(-20, 20), y0: by + 70, tx, ty: SQUAD_Y, t0: now(), dur: 1.0 });
      sfx('cannon', 'impactPlate_heavy_000', 0.35, { rate: 1.4 });
    }
    if (bossHold) G.boss.d -= 40 * dt;
    G.boss.x += Math.sign(G.cx - G.boss.x) * Math.min(Math.abs(G.cx - G.boss.x), 22 * dt);
    if (by > SQUAD_Y - rad - BOSS_H / 2 + 10) {
      // 魔王一口吃掉的人跟著隊伍變多（每秒至少 60 人，或 20%）
      G.bossTouchAcc += dt * Math.max(60, G.n * 0.2);
      if (G.bossTouchAcc >= 1) { const k = Math.floor(G.bossTouchAcc); G.bossTouchAcc -= k; setN(G.n - k); G.shake = 5; }
    }
  }
  // 打在魔王身上的傷害，合起來跳黃字（人越多、槍越好，數字越大）
  if (G.bossDmg > 0 && now() - G.bossDmgAt > 0.25 && G.boss) {
    const by = scrY(G.boss.d);
    G.pops.push({ text: '-' + short(G.bossDmg), x: G.boss.x + rnd(-70, 70), y: by + rnd(-40, 60), t: now(), dmg: true, size: 24 });
    G.bossDmg = 0; G.bossDmgAt = now();
  }
  for (const sh of G.shells) {
    if (now() - sh.t0 < sh.dur) continue;
    sh.dead = true; anim(sh.tx, sh.ty, 110); G.shake = Math.max(G.shake, 7);
    sfx('shell', 'impactPlate_heavy_000', 0.5);
    if (Math.abs(G.cx - sh.tx) < SHELL_R + rad * 0.4) setN(G.n - Math.max(10, Math.ceil(G.n * 0.15)));
  }
  G.shells = G.shells.filter(sh => !sh.dead);
  // 扣掉的人數合併成一個紅字
  if (G.lossAcc > 0 && now() - G.lossAt > 0.45) {
    G.pops.push({ text: '-' + G.lossAcc, x: G.cx + rad * 0.6 + 20, y: SQUAD_Y - rad - 20, t: now(), good: false, size: 30 });
    G.lossAcc = 0; G.lossAt = now();
  }
}
// 子彈打到門的一邊（一般門、玻璃門、移動門共用）
function hitGateSide(s, bx, gy, k = 1) {
  const gain = gun().mult * k * (1 + 0.15 * UP('gate'));   // 一發加多少：手槍 1、雙槍 2、散彈 4、機槍 8（再乘打門加成）
  if (s.op === '+') { s.v += gain; s.bump = now(); s.ticks++; }
  else if (s.op === '-') { s.v -= gain; s.bump = now(); s.ticks++; if (s.v <= 0) { s.op = '+'; s.v = -s.v; sfx('flip', 'confirmation_002', 0.5); } }
  else s.bump = now() - 0.06;
  if (s.op === '+' || s.op === '-') sfx('tick', 'tick_002', 0.3, { max: 15, rate: 1 + Math.min(0.5, s.ticks * 0.004) });
  if (Math.random() < 0.25) fx(S.sparkGate, bx, gy + 22, { life: 0.1, s1: 0.5, add: true });
}
const slideX = sl => MID + Math.sin(G.t * sl.spd + sl.ph) * sl.amp;
const sawX = tr => tr.x0 + Math.sin(G.t * tr.spd + tr.ph) * tr.amp;
const spikeState = tr => { const p = (G.t + tr.ph) % 2.2; return p < 1.1 ? 0 : p < 1.4 ? 1 : 2; };   // 0 收起 1 快出來了 2 刺出來
function applyOp(s, x, y) {
  let v = G.n;
  if (s.op === '+') v += s.v; else if (s.op === '-') v -= s.v; else if (s.op === '×') v *= s.v; else v = v / s.v;
  const ok = good(s);
  if (ok) { G.flash = 0.12; sfx('good', 'phaserUp3', 0.5); } else sfx('bad', 'lowDown', 0.5);
  setN(v, s.op + gateNum(s.v), ok, x, y);
}
// 火箭爆炸：半徑內的殭屍都吃到傷害
function splash(x, y, r, dmg) {
  for (const z of G.zombies) { if (z.dead) continue; const zy = scrY(z.d); if (Math.abs(z.x - x) < r && Math.abs(zy - y) < r) { z.hp -= dmg; z.hitAt = now(); if (z.hp <= 0) killZombie(z, zy); } }
}
function killZombie(z, zy) {
  z.dead = true; G.kills++;
  fx(S.dirt, z.x, zy, { life: 0.35, s0: 0.8, s1: 1.3, a0: 0.9, rot: rnd(0, TAU) });
  fx(S.puff, z.x, zy, { life: 0.18, s0: 0.8, s1: 1.2 });
  G.decals.push({ d: z.d, x: z.x, s: rnd(26, 34) / 30, rot: rnd(0, TAU) });
  if (G.decals.length > 160) G.decals.shift();
  G.shake = Math.max(G.shake, 1.6);
  sfx('zdie', ['impactPunch_medium_000', 'impactPunch_medium_001'], 0.4, { max: 6 });
}
function openCrate(cr, cy) {
  cr.dead = true;
  anim(cr.x, cy, 120); fx(S.crateSmoke, cr.x - 20, cy + 14, { life: 0.6, a0: 0.85, s1: 1.3 });
  fx(S.ring, cr.x, cy, { life: 0.4, s0: 60 / 230, s1: 1, add: true });
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, sp = rnd(160, 260); fx(S.sparkGold, cr.x, cy, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, life: 0.45, s1: 0.4, add: true }); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.4, sp = rnd(180, 240); fx(S.chip, cr.x, cy, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, life: 0.6, vr: rnd(-12, 12), rot: rnd(0, TAU) }); }
  G.shake = 8; G.flash = 0.25;
  if (G.gun < GUNS.length - 1) G.gun++;
  G.banner = { gun: G.gun, t: now() };
  sfx('crate', 'impactWood_heavy_000', 0.6); sfx('powerup', 'powerUp2', 0.6, { delay: 0.1 });
}
function explodeBarrel(br, by) {
  if (br.dead) return;
  br.dead = true;
  anim(br.x, by, 150); fx(S.ring, br.x, by, { life: 0.35, s0: 0.2, s1: 0.75, add: true });
  G.shake = Math.max(G.shake, 6); sfx('barrel', 'impactPlate_heavy_000', 0.5);
  let k = 0;
  for (const z of G.zombies) { if (z.dead) continue; const zy = scrY(z.d); if (Math.hypot(z.x - br.x, zy - by) < BARREL_R) { killZombie(z, zy); k++; } }
  if (k) G.pops.push({ text: '×' + k, x: br.x, y: by - 30, t: now(), dmg: true, size: 26 });
  if (G.boss && G.boss.hp > 0 && Math.abs(G.boss.x - br.x) < 120 && Math.abs(scrY(G.boss.d) - by) < 150) G.boss.hp -= G.boss.max * 0.03;
  // 連鎖：旁邊的油桶也一起炸
  for (const o of G.barrels) if (!o.dead && Math.hypot(o.x - br.x, scrY(o.d) - by) < BARREL_R) setTimeout0(() => explodeBarrel(o, scrY(o.d)));
}
// 下一幀再炸（連鎖看起來一個接一個）
const later = [];
function setTimeout0(f) { later.push(f); }
function bossDie(by) {
  const bx = G.boss.x;
  for (let i = 0; i < 6; i++) anim(bx + rnd(-55, 55), by + rnd(-60, 60), rnd(90, 140), i * 0.08);
  anim(bx, by, 120, 0.45, true);
  fx(S.ringBoss, bx, by, { life: 0.8, s0: 60 / 520, s1: 1, add: true });
  for (let i = 0; i < 4; i++) fx(S.smokeGrey, bx + rnd(-50, 50), by + rnd(-50, 50), { life: 1.4, a0: 0.5, s0: 0.8, s1: 1.6, t: now() + 0.3 });
  G.shake = 16; G.flash = 0.35;
  sfx('boom', 'impactPlate_heavy_000', 0.8); sfx('bell', 'impactBell_heavy_000', 0.8, { delay: 0.12 });
  startBonus();
}
// 打倒魔王之後：前面五道加分牆，需要的人數照這一關的難度算
function startBonus() {
  G.phase = 'bonus'; G.shells = [];
  const s0 = G.L.stars[0], need = [0.1, 0.2, 0.35, 0.6, 1.0], mult = [2, 3, 5, 8, 10];
  G.walls = need.map((f, i) => ({ d: G.dist + 520 + i * 230, need: Math.max(10, Math.round(s0 * f)), mult: mult[i], done: false, broken: false }));
  G.bonusEnd = G.walls[4].d + 250;
  G.pops.push({ text: '衝！', x: MID, y: SQUAD_Y - 200, t: now(), good: true, size: 48, cjk: true });
}
function updateFx(dt) {
  while (later.length) later.shift()();
  for (const p of G.parts) if (p.vx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; if (p.vr) p.rot += p.vr * dt; }
  G.parts = G.parts.filter(p => now() - p.t < p.life);
  if (G.parts.length > 500) G.parts.splice(0, G.parts.length - 500);
  G.pops = G.pops.filter(p => now() - p.t < 1.1);
  G.decals = G.decals.filter(d => scrY(d.d) < H + 30);
  if (G.banner && now() - G.banner.t > 1.9) G.banner = null;
  G.shake = Math.max(0, G.shake - dt * 30);
  G.flash = Math.max(0, G.flash - dt);
}

// ---------- 畫圖 ----------
function rr(x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function text(t, x, y, size, color, o = {}) {
  c.font = (o.num ? '' : '900 ') + size + 'px ' + (o.num ? NUMF : CJK); c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  if (o.shadow) { c.fillStyle = o.shadow; if (o.stroke) { c.lineJoin = 'round'; c.lineWidth = o.sw * 2; c.strokeStyle = o.shadow; c.strokeText(t, x, y + 3); } c.fillText(t, x, y + 3); }
  if (o.stroke) { c.lineJoin = 'round'; c.lineWidth = o.sw * 2; c.strokeStyle = o.stroke; c.strokeText(t, x, y); }
  c.fillStyle = color; c.fillText(t, x, y);
}
function textW(t, size, num) { c.font = (num ? '' : '900 ') + size + 'px ' + (num ? NUMF : CJK); return c.measureText(t).width; }

function propAt(k, side) {
  const h = v => Math.abs(Math.sin(k * 12.9898 + side * 78.233 + v * 37.719) * 43758.5453) % 1;
  const d = k * 90 + h(1) * 30, kind = h(2), x = side ? 364 + h(3) * 22 : 4 + h(3) * 22;
  return { d, kind, x, s: 0.8 + h(4) * 0.2, rot: h(5) * TAU, r3: Math.floor(h(6) * 3) };
}
function drawWorld() {
  const st = S.strips[G.L.theme === 'sand' ? 'sand' : 'grass'], off = G.dist % st.h;
  for (let y = off - st.h; y < H; y += st.h) c.drawImage(st.c, 0, y, W, st.h);
  c.fillStyle = COL.midLine; for (let y = (G.dist % 60) - 60; y < H; y += 60) { rr(MID - 3, y, 6, 30, 3); c.fill(); }
  // 殭屍倒下的痕跡
  G.decals.forEach(d => put(S.decal, d.x, scrY(d.d), d.s, 0.55, d.rot));
  // 魔王的履帶痕
  if (G.boss && G.boss.hp > 0) { const by = scrY(G.boss.d); for (let y = by - 110; y > -60; y -= 52) { put(S.tracks, G.boss.x - 46, y, 1, 0.5); put(S.tracks, G.boss.x + 46, y, 1, 0.5); } }
  // 路邊的樹、樹叢、石頭、沙包
  const k0 = Math.floor((G.dist - 220) / 90), k1 = Math.ceil((G.dist + H) / 90);
  for (let side = 0; side < 2; side++) for (let k = k0; k <= k1; k++) {
    const p = propAt(k, side), y = scrY(p.d), P = S.props;
    if (y < -60 || y > H + 60) continue;
    if (G.L.theme === 'sand') {   // 沙漠：石頭、沙包、油桶
      if (p.kind < 0.35) put(P.rock[p.r3], p.x, y, p.s, 1, p.rot);
      else if (p.kind < 0.55) put(P.sandB, side ? ROAD_R + 14 : ROAD_L - 14, y);
      else if (p.kind < 0.8) put(P.bushS, p.x, y);
      continue;
    }
    if (p.kind < 0.35) put(P.tree, p.x, y, p.s, 1, p.rot);
    else if (p.kind < 0.55) put(P.bush, p.x, y, p.s);
    else if (p.kind < 0.68) put(P.rock[p.r3], p.x, y, p.s, 1, p.rot);
    else if (p.kind < 0.8) put(P.treeS, p.x, y, p.s, 1, p.rot);
    else if (p.kind < 0.9) put(P.sand, side ? ROAD_R + 14 : ROAD_L - 14, y);
    else put(P.bushS, p.x, y);
  }
}
function drawGate(g) {
  const gy = scrY(g.d);
  if (gy < -80) return;
  const fade = g.used ? 1 - (now() - g.usedAt) / 0.5 : 1;
  g.sides.forEach((s, i) => {
    if (g.used && g.picked !== i) return;
    const x0 = i ? MID + 3 : ROAD_L, w = MID - ROAD_L - 3, ok = good(s);
    c.globalAlpha = Math.max(0, fade);
    c.drawImage(S.wall[ok ? 1 : 0].c, x0, gy - 40, w, 64);
    const post = ok ? 'blue_button09' : 'red_button06_red';
    nine(post, x0 + 1, gy - 46, 12, 70, 6); nine(post, x0 + w - 13, gy - 46, 12, 70, 6);
    if (s.broken) { c.globalAlpha = 1; drawShards(x0, w, gy); return; }
    if (g.glass) drawCracks(x0, w, gy, 1 - s.hp / s.max, i + g.d);
    gatePlate(s, x0 + w / 2, gy, g.used ? (now() - g.usedAt) / 0.5 * 30 : 0, g.glass ? s.hp : -1);
    c.globalAlpha = 1;
  });
}
function gatePlate(s, cx, gy, lift, glassHp) {
  const ok = good(s), bk = Math.max(0, 1 - (now() - s.bump) / 0.12), sc = 1 + 0.12 * bk;
  const label = s.op + gateNum(s.v), tw = textW(label, 30, true);
  const pw = Math.max(104, tw + 36) * sc, ph = 46 * sc;
  nine(ok ? 'blue_button00' : 'red_button11_red', cx - pw / 2, gy - 30 - ph / 2 - lift, pw, ph, 10);
  text(label, cx, gy - 33 - lift, 30 * sc, '#fff', { num: true, stroke: ok ? COL.blueDark : COL.redDark, sw: 3 });
  if (glassHp >= 0) { nine('grey_button00', cx - 30, gy + 8, 60, 22, 6); text('玻璃 ' + glassHp, cx, gy + 18, 12, COL.ink); }
}
// 玻璃門：越打越裂
function drawCracks(x0, w, gy, k, seed) {
  if (k <= 0.05) return;
  const r = rng(Math.floor(seed * 13) + 7), n = Math.ceil(k * 9);
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < n; i++) {
    let x = x0 + 20 + r() * (w - 40), y = gy - 30 + r() * 44; c.moveTo(x, y);
    for (let j = 0; j < 3; j++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 26; c.lineTo(x, y); }
  }
  c.stroke();
}
function drawShards(x0, w, gy) {
  const post = 'grey_button02';
  nine(post, x0 + 1, gy - 46, 12, 70, 6); nine(post, x0 + w - 13, gy - 46, 12, 70, 6);
  c.fillStyle = 'rgba(200,230,245,0.5)';
  for (let i = 0; i < 6; i++) { const x = x0 + 18 + i * 20; c.beginPath(); c.moveTo(x, gy + 24); c.lineTo(x + 8, gy + 24); c.lineTo(x + 3, gy + 10 + (i % 3) * 4); c.fill(); }
}
function drawSlide(sl) {
  const gy = scrY(sl.d); if (gy < -80) return;
  if (sl.used && !sl.hit) return;
  const sx = sl.used ? slideX(sl) : slideX(sl), x0 = sx - SLIDE_W / 2, ok = good(sl);
  c.globalAlpha = sl.used ? Math.max(0, 1 - (now() - sl.usedAt) / 0.5) : 1;
  // 軌道
  if (!sl.used) { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 4; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(MID - sl.amp - SLIDE_W / 2, gy + 24); c.lineTo(MID + sl.amp + SLIDE_W / 2, gy + 24); c.stroke(); c.setLineDash([]); }
  c.drawImage(S.wall[ok ? 1 : 0].c, x0, gy - 40, SLIDE_W, 64);
  const post = ok ? 'blue_button09' : 'red_button06_red';
  nine(post, x0 + 1, gy - 46, 12, 70, 6); nine(post, x0 + SLIDE_W - 13, gy - 46, 12, 70, 6);
  gatePlate(sl, sx, gy, sl.used ? (now() - sl.usedAt) / 0.5 * 30 : 0, -1);
  text('◀', x0 - 12, gy - 10, 16, '#fff', { stroke: COL.ink, sw: 3 }); text('▶', x0 + SLIDE_W + 12, gy - 10, 16, '#fff', { stroke: COL.ink, sw: 3 });
  c.globalAlpha = 1;
}
function drawTrap(tr) {
  const y = scrY(tr.d); if (y < -60 || y > H + 60) return;
  if (tr.type === 'saw') {
    c.strokeStyle = 'rgba(40,48,52,0.55)'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(tr.x0 - tr.amp, y); c.lineTo(tr.x0 + tr.amp, y); c.stroke();
    put(S.saw, sawX(tr), y, 1, 1, G.t * 14);
  } else {
    const st = spikeState(tr), x0 = tr.x0, w = tr.w;
    c.fillStyle = st === 1 ? 'rgba(232,48,24,' + (0.35 + 0.25 * Math.sin(G.t * 40)) + ')' : 'rgba(40,48,52,0.6)';
    rr(x0, y - 16, w, 32, 6); c.fill();
    const n = Math.floor(w / 18), hh = st === 2 ? 16 : st === 1 ? 5 : 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const sx = x0 + 9 + i * 18 + (j ? 9 : 0), sy = y - 4 + j * 12;
      if (hh === 0) { c.fillStyle = '#20282c'; c.beginPath(); c.arc(sx, sy, 3, 0, TAU); c.fill(); continue; }
      c.fillStyle = '#d6dde1'; c.beginPath(); c.moveTo(sx - 5, sy + 3); c.lineTo(sx, sy + 3 - hh); c.lineTo(sx + 5, sy + 3); c.fill();
      c.fillStyle = '#8a979e'; c.beginPath(); c.moveTo(sx, sy + 3 - hh); c.lineTo(sx + 5, sy + 3); c.lineTo(sx, sy + 3); c.fill();
    }
  }
}
function drawWall(w) {
  if (w.broken) return;
  const y = scrY(w.d); if (y < -60 || y > H + 60) return;
  const L = ROAD_L - 6, R = ROAD_R + 6, can = G.n >= w.need;
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(L + 4, y - 14, R - L, 40);
  c.fillStyle = '#b9a58c'; c.fillRect(L, y - 20, R - L, 40);
  c.strokeStyle = '#8c7a63'; c.lineWidth = 2;
  for (let row = 0; row < 2; row++) { c.beginPath(); c.moveTo(L, y - 20 + row * 20); c.lineTo(R, y - 20 + row * 20); c.stroke(); for (let x = L + (row ? 18 : 0); x < R; x += 36) { c.beginPath(); c.moveTo(x, y - 20 + row * 20); c.lineTo(x, y + row * 20); c.stroke(); } }
  c.strokeRect(L, y - 20, R - L, 40);
  nine(can ? 'green_button00' : 'red_button11_red', MID - 90, y - 26, 180, 50, 10);
  text('×' + w.mult, MID - 50, y - 3, 28, '#fff', { num: true, stroke: can ? '#2f6b2a' : COL.redDark, sw: 3 });
  put(S.icon.people, MID + 4, y - 3, 0.9);
  text(short(w.need), MID + 50, y - 2, 18, '#fff', { num: true, stroke: can ? '#2f6b2a' : COL.redDark, sw: 2 });
}
function drawCrate(cr) {
  const y = scrY(cr.d); if (y < -80) return;
  const hit = now() - cr.hitAt < 0.05, jig = hit ? rnd(-2, 2) : 0;
  c.fillStyle = 'rgba(0,0,0,0.27)'; c.beginPath(); c.ellipse(cr.x + 4, y + 30, 32, 9, 0, 0, TAU); c.fill();
  put(cr.metal ? S.crateMetal : S.crate, cr.x + jig, y);
  text(String(cr.hp), cr.x + jig, y + 1, 26, '#fff', { num: true, stroke: COL.ink, sw: 3 });
  const nx = GUNS[Math.min(G.gun + 1, GUNS.length - 1)];
  nine('yellow_button00', cr.x - 52, y - 66, 104, 32, 8);
  const ic = nx.icon === 'pistol2' ? 'pistol' : nx.icon;
  put(S.weaponS[ic], cr.x - 28, y - 52, ic === 'pistol' || ic === 'uzi' ? 1 : 0.85);
  if (nx.icon === 'pistol2') put(S.weaponS.pistol, cr.x - 24, y - 48, 0.9);
  text(nx.name, cr.x + 16, y - 52, nx.name.length > 2 ? 14 : 15, COL.ink);
  c.fillStyle = COL.yellowDark; c.beginPath(); c.moveTo(cr.x - 6, y - 35); c.lineTo(cr.x + 6, y - 35); c.lineTo(cr.x, y - 29); c.fill();
}
function drawZombie(z) {
  const y = scrY(z.d); if (y < -40 || y > H + 40) return;
  const f = Math.floor((Math.sin(now() * (z.run ? 11 : z.sw) + z.ph) + 1) * 2.49);   // 左右搖：預先轉好的 5 張，每隻搖的快慢不一樣，衝的時候搖更快
  const s = S.zombieV[f];
  c.drawImage(s.c, z.x - s.w / 2, y - s.h / 2, s.w, s.h);
  if (now() - z.hitAt < 0.06) { const w = S.zombieVW[f]; c.globalAlpha = 0.35; c.drawImage(w.c, z.x - w.w / 2, y - w.h / 2, w.w, w.h); c.globalAlpha = 1; }
}
function drawBoss() {
  const b = G.boss; if (!b || b.hp <= 0) return;
  const y = scrY(b.d); if (y < -120) return;
  const hit = now() - b.hitAt < 0.04, jx = hit ? rnd(-1.5, 1.5) : 0;
  const im = S.bosses[b.img];
  c.fillStyle = 'rgba(0,0,0,0.22)'; rr(b.x - im.s.w / 2 + 5, y - im.s.h / 2 + 8, im.s.w, im.s.h - 6, 18); c.fill();
  put(im.s, b.x + jx, y);
  if (hit) put(im.w, b.x + jx, y, 1, 0.18);
  // 血條
  const bx = b.x, ty = y - BOSS_H / 2 - 30;
  nine('grey_button02', bx - 90, ty, 180, 22, 6);
  c.fillStyle = '#283034'; rr(bx - 87, ty + 3, 174, 16, 5); c.fill();
  const pw = 174 * Math.max(0, b.hp / b.max);
  if (pw > 12) nine('red_button11_red', bx - 87, ty + 3, pw, 16, 6); else if (pw > 0) { c.fillStyle = COL.red; rr(bx - 87, ty + 3, pw, 16, 4); c.fill(); }
  text(b.name, bx, ty - 16, 16, '#fff', { stroke: COL.ink, sw: 3 });
  text(fmt(b.hp), bx, ty + 11, 11, '#fff', { num: true, stroke: '#283034', sw: 2 });
}
function drawBarrel(br) {
  const y = scrY(br.d); if (y < -40 || y > H + 40) return;
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(br.x + 3, y + 5, 15, 11, 0, 0, TAU); c.fill();
  put(S.barrel, br.x, y);
  if (now() - br.hitAt < 0.05) put(S.barrelW, br.x, y, 1, 0.5);
}
function drawShells() {
  for (const sh of G.shells) {
    const k = Math.min(1, (now() - sh.t0) / sh.dur);
    // 落點的紅圈
    c.fillStyle = 'rgba(232,48,24,' + (0.12 + 0.18 * k) + ')'; c.beginPath(); c.ellipse(sh.tx, sh.ty, SHELL_R, SHELL_R * 0.72, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(232,48,24,0.85)'; c.lineWidth = 3; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(sh.tx, sh.ty, SHELL_R * (1 - k) + 2, (SHELL_R * (1 - k) + 2) * 0.72, 0, 0, TAU); c.stroke();
    const x = sh.x0 + (sh.tx - sh.x0) * k, y = sh.y0 + (sh.ty - sh.y0) * k - Math.sin(k * Math.PI) * 70;
    put(S.shell, x, y, 1.3, 1, -Math.atan2(sh.tx - sh.x0, sh.ty - sh.y0));
  }
}
function drawSquad() {
  const rad = radius();
  c.fillStyle = 'rgba(30,167,225,0.24)'; c.strokeStyle = 'rgba(53,186,243,0.8)'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(G.cx, SQUAD_Y + 8, rad + 4, (rad + 4) * 0.72, 0, 0, TAU); c.fill(); c.stroke();
  const sp = S.men[G.gun], tt = now();
  const order = G.men.slice().sort((a, b) => a.y - b.y);
  for (const m of order) {
    const k = Math.min(1, (tt - m.born) / 0.25);
    const bob = Math.sin(tt * 14 + m.ph) > 0 ? -1 : 0;
    if (k < 1) put(sp, m.x, m.y + bob, 0.4 + 0.6 * k); else c.drawImage(sp.c, m.x - sp.w / 2, m.y + bob - sp.h / 2, sp.w, sp.h);
  }
  // 人數牌
  const label = String(G.n), tw = textW(label, 22, true), pw = tw + 52, px = G.cx - pw / 2, py = SQUAD_Y - rad - 46;
  nine('blue_button00', px, py, pw, 36, 10);
  put(S.icon.people, px + 20, py + 16);
  text(label, px + 36 + tw / 2, py + 16, 22, '#fff', { num: true, stroke: COL.blueDark, sw: 2 });
}
function drawBullets() {
  for (const b of G.bullets) {
    const set = S.bullets[b.g], s = set[b.v] || set[0];
    if (b.life) {   // 火焰：越飛越大、越淡
      const k = (now() - b.t0) / b.life, sc = 0.5 + k * 1.3;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, 0.85 - k * 0.8);
      c.drawImage(s.c, b.x - s.w * sc / 2, b.y - s.h * sc / 2, s.w * sc, s.h * sc);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; continue;
    }
    c.drawImage(s.c, b.x - s.w / 2, b.y - s.h / 2, s.w, s.h);
  }
}
function drawParts(additive) {
  if (additive) c.globalCompositeOperation = 'lighter';
  const tt = now();
  for (const p of G.parts) {
    const k = (tt - p.t) / p.life; if (k < 0) continue;
    if (p.muzzle) {
      if (additive) put(S.glow, p.man.x + 3, p.man.y - 18, 1, 0.5);
      else put(S.flash[G.gun], p.man.x + 3, p.man.y - 20);
      continue;
    }
    if (p.anim) {
      if (additive) continue;
      const f = Math.min(p.anim.length - 1, Math.floor((tt - p.t) / 0.04));
      const a = p.hold ? Math.min(1, (p.life - (tt - p.t)) / 0.3) : 1;
      put(p.anim[f], p.x, p.y, p.sc, a, p.rot);
      continue;
    }
    if (p.dot) { if (additive) continue; c.globalAlpha = 1 - k; c.fillStyle = p.dot; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); c.globalAlpha = 1; continue; }
    if (!!p.add !== additive) continue;
    const sc = p.s0 + (p.s1 - p.s0) * k;
    put(p.sp, p.x, p.y, sc, p.a0 * (1 - k), p.rot);
  }
  c.globalCompositeOperation = 'source-over';
}
function drawPops() {
  G.pops.forEach(p => {
    const k = (now() - p.t) / 1.1, s = k < 0.18 ? 1.5 - k / 0.18 * 0.5 : 1;
    c.save(); c.globalAlpha = Math.max(0, 1 - k * k); c.translate(p.x, p.y - k * 50); c.scale(s, s);
    if (p.dmg) text(p.text, 0, 0, p.size, COL.yellow, { num: true, stroke: '#5a3a08', sw: 3 });
    else if (p.miss) text(p.text, 0, 0, p.size, '#e6eef2', { stroke: COL.ink, sw: 3 });
    else if (p.cjk) text(p.text, 0, 0, p.size, COL.yellow, { stroke: '#5a3a08', sw: 5, shadow: 'rgba(0,0,0,0.35)' });
    else text(p.text, 0, 0, p.size, '#fff', { num: true, stroke: p.good ? COL.blueDark : COL.redDark, sw: 4, shadow: 'rgba(0,0,0,0.35)' });
    c.restore();
  });
}
function weaponBadge(gi, x, y) {
  const icon = GUNS[gi].icon;
  if (icon === 'pistol2') { put(S.weapon.pistol2, x + 6, y + 5, 0.9); put(S.weapon.pistol, x, y, 0.9); }
  else put(S.weapon[icon], x, y, icon === 'pistol' || icon === 'uzi' ? 1 : 0.85);
}
function drawHud() {
  const total = G.bossD - BOSS_STOP, p = G.phase === 'bonus' ? 1 : Math.min(1, G.dist / total);
  text((G.li + 1) + '', 34, 23, 18, '#fff', { num: true, stroke: COL.ink, sw: 3 });
  nine('grey_button02', 58, 14, 260, 20, 6);
  if (p > 0.02) nine('blue_button02', 61, 17, Math.max(12, 254 * p), 13, 5);
  put(S.headIcon, 61 + 254 * p, 23);
  put(S.bossIcon, 338, 22);
  text('魔王', 338, 44, 11, '#fff', { stroke: COL.ink, sw: 3 });
  nine('grey_button00', 12, 56, 120, 36, 8);
  weaponBadge(G.gun, 40, 73);
  text(gun().name, 92, 73, 16, COL.ink);
  nine('grey_button00', W - 132, 56, 120, 36, 8);
  put(S.icon.target, W - 112, 73);
  text(String(G.kills), W - 56, 74, 20, COL.ink, { num: true });
  drawSoundBtn();
  if (G.banner) drawBanner();
}
function drawSoundBtn() {
  const y = G.state === 'menu' ? 108 : 100;
  nine('blue_button09', W - 44, y, 32, 32, 6);
  put(soundOn ? S.icon.audioOn : S.icon.audioOff, W - 28, y + 15);
}
function drawBanner() {
  const k = now() - G.banner.t, gn = GUNS[G.banner.gun];
  const a = Math.max(0, Math.min(1, (1.9 - k) / 0.3)), s = k < 0.15 ? 0.6 + k / 0.15 * 0.5 : Math.max(1, 1.1 - (k - 0.15));
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(30,40,46,0.6)'; c.fillRect(0, 168, W, 210);
  c.translate(W / 2, 273); c.scale(s, s); c.translate(-W / 2, -273);
  nine('yellow_button00', 40, 174, W - 80, 52, 10);
  text('武器升級', W / 2, 198, 28, COL.ink);
  if (gn.icon === 'pistol2') {
    put(S.weaponBigShadow.pistol, W / 2 - 46, 268); put(S.weaponBig.pistol, W / 2 - 50, 264);
    put(S.weaponBigShadow.pistol, W / 2 + 54, 278); put(S.weaponBig.pistol, W / 2 + 50, 274);
  } else { put(S.weaponBigShadow[gn.icon], W / 2 + 4, 270); put(S.weaponBig[gn.icon], W / 2, 266); }
  text(gn.name, W / 2, 330, 50, COL.yellow, { stroke: '#5a3a08', sw: 6, shadow: 'rgba(0,0,0,0.43)' });
  text('每人火力 ×' + gn.mult + (gn.desc ? '・' + gn.desc : ''), W / 2, 366, 18, '#fff', { stroke: '#1b2429', sw: 3 });
  c.restore();
}
// ---------- 按鈕（每幀畫的時候登記，點的時候找） ----------
let BTNS = [], menuTop = null;
function button(x, y, w, h, style, label, act, o = {}) {
  const img = { yellow: 'yellow_button00', green: 'green_button00', blue: 'blue_button00', grey: 'grey_button00' }[style];
  nine(img, x, y, w, h, 10);
  const light = style === 'green' || style === 'blue';
  text(label, x + w / 2, y + h / 2 - 2, o.size || 22, light ? '#fff' : (style === 'grey' ? '#8a979e' : COL.ink), light ? { stroke: style === 'green' ? '#2f6b2a' : COL.blueDark, sw: 2 } : {});
  if (act) BTNS.push({ x, y, w, h, act });
}
function coin(x, y, r) {
  c.fillStyle = '#c99a00'; c.beginPath(); c.arc(x, y + 1.5, r, 0, TAU); c.fill();
  c.fillStyle = COL.yellow; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = '#fff3b0'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.stroke();
}
function starsRow(n, x, y, big) {
  for (let i = 0; i < 3; i++) put(i < n ? (big ? S.icon.star : S.starS) : (big ? S.starOff : S.starSOff), x + i * (big ? 34 : 22), y, big && i === 1 ? 1.25 : 1);
}
function toMenu() { G.state = 'menu'; menuTop = null; }
function startLevel(i) { newGame(i); }
function upIcon(u, x, y) {
  nine('blue_button09', x - 18, y - 18, 36, 36, 6);
  if (u.icon === 'people') put(S.icon.people, x, y);
  else if (u.icon === 'gun') put(S.gunWhite, x, y);
  else if (u.icon === 'gate') text('+', x, y - 1, 24, '#fff', { num: true });
  else put(S.targetWhite, x, y);
}
function drawMenu() {
  const st = S.strips.grass, off = (G.t * 40) % st.h;
  for (let y = off - st.h; y < H; y += st.h) c.drawImage(st.c, 0, y, W, st.h);
  c.fillStyle = 'rgba(20,30,35,0.55)'; c.fillRect(0, 0, W, H);
  nine('blue_button00', 30, 28, W - 60, 62, 10);
  text('門・衝', W / 2, 57, 30, '#fff', { stroke: COL.blueDark, sw: 3 });
  nine('grey_button00', 140, 104, 150, 40, 8); coin(166, 123, 11);
  text('$' + fmt(BANK.money()), 230, 125, 18, COL.ink, { num: true });
  // 解鎖到第幾關；一次顯示三關，用上下鈕翻
  let maxU = 0; while (unlocked(maxU + 1)) maxU++;
  const last = maxU + 1;   // 多顯示一關「未開放」
  if (menuTop === null) menuTop = Math.max(0, maxU - 1);
  menuTop = Math.max(0, Math.min(menuTop, last - 2));
  button(24, 104, 48, 40, menuTop > 0 ? 'blue' : 'grey', '▲', menuTop > 0 ? () => { menuTop--; } : null, { size: 18 });
  button(78, 104, 48, 40, menuTop + 3 <= last ? 'blue' : 'grey', '▼', menuTop + 3 <= last ? () => { menuTop++; } : null, { size: 18 });
  [0, 1, 2].forEach(j => {
    const i = menuTop + j; if (i > last) return;
    const L = levelData(i), y = 160 + j * 104, open = unlocked(i);
    nine('grey_panel', 24, y, W - 48, 94, 8);
    put(S.bossThumb[L.boss.img], 66, y + 47);
    text('第 ' + (i + 1) + ' 關・' + L.name, 108, y + 30, 19, open ? COL.ink : '#8a979e', { align: 'left' });
    text(L.boss.name, 108, y + 56, 13, '#6b7a82', { align: 'left' });
    starsRow(SAVE.stars[i] || 0, 116, y + 78, false);
    if (open) button(W - 134, y + 22, 100, 50, SAVE.stars[i] ? 'green' : 'yellow', SAVE.stars[i] ? '再玩' : '出發', () => startLevel(i), { size: 20 });
    else { button(W - 134, y + 22, 100, 50, 'grey', '未解鎖', null, { size: 17 }); }
  });
  text('升級（永久）', 32, 486, 18, '#fff', { align: 'left', stroke: COL.ink, sw: 3 });
  text(MC.real ? '用錢包的錢買' : '試玩錢包', W - 32, 486, 13, '#d8e2e6', { align: 'right' });
  UPS.forEach((u, i) => {
    const y = 504 + i * 78, lv = UP(u.key), max = lv >= u.max;
    nine('grey_panel', 24, y, W - 48, 70, 8);
    upIcon(u, 60, y + 35);
    text(u.name, 90, y + 24, 17, COL.ink, { align: 'left' });
    text(u.desc(lv) + (max ? '' : '　→　' + u.desc(lv + 1).replace(/^開局拿|^開局 |^打門 |^火力 /, '')), 90, y + 49, 12, '#6b7a82', { align: 'left' });
    if (max) { button(W - 128, y + 14, 96, 42, 'grey', '滿級', null, { size: 16 }); return; }
    const cost = BANK.price(u.cost(lv)), can = BANK.money() >= cost;
    nine(can ? 'yellow_button00' : 'grey_button00', W - 128, y + 14, 96, 42, 10);
    coin(W - 112, y + 33, 9);
    text('$' + short(cost), W - 74, y + 34, 15, can ? COL.ink : '#8a979e', { num: true });
    if (can) BTNS.push({ x: W - 128, y: y + 14, w: 96, h: 42, act: () => { if (BANK.buy(u.key, cost)) sfx('buy', 'powerUp2', 0.5); } });
  });
}
function panel(kind) {
  c.fillStyle = 'rgba(20,30,35,0.6)'; c.fillRect(0, 0, W, H);
  const L = G.L, ph = kind === 'ready' ? 470 : 400, py = kind === 'ready' ? 150 : 180;
  nine('grey_panel', 36, py, W - 72, ph, 8);
  nine(kind === 'lose' ? 'red_button11_red' : 'blue_button00', 36, py, W - 72, 70, 10);
  const title = kind === 'ready' ? '第 ' + (G.li + 1) + ' 關・' + L.name : kind === 'win' ? '過關！' : '全軍覆沒';
  text(title, W / 2, py + 32, 30, '#fff', { stroke: kind === 'lose' ? COL.redDark : COL.blueDark, sw: 3 });
  if (kind === 'ready') {
    const R = G.li === 0
      ? [['good', '藍色的門加人'], ['bad', '紅色的門扣人'], ['plus1', '打門加數字，槍越好加越多'], ['crate', '打爆武器箱，槍會升級'], ['boss', '打倒魔王過關']]
      : [['new', L.intro], ['crate', '打爆武器箱，槍會升級'], ['boss', '打倒魔王過關'], ['plus1', '開局 ' + G.n + ' 人，拿' + gun().name]];
    let y = py + 100;
    R.forEach(([ic, t]) => {
      if (ic === 'good') { nine('blue_button09', 70, y - 17, 34, 34, 8); text('+', 87, y - 2, 22, '#fff', { num: true }); }
      else if (ic === 'bad') { nine('red_button06_red', 70, y - 17, 34, 34, 8); text('-', 87, y - 2, 22, '#fff', { num: true }); }
      else if (ic === 'plus1') { nine('yellow_button09', 70, y - 17, 34, 34, 8); text('+1', 87, y - 2, 16, COL.ink, { num: true }); }
      else if (ic === 'crate') put(S.crate, 87, y, 34 / 62);
      else if (ic === 'new') put(L.boss.shoot ? S.shell : S.barrel, 87, y, L.boss.shoot ? 1.6 : 1.1);
      else put(S.bossThumbS[L.boss.img], 87, y);
      // 長句子自動換行
      const lines = []; let cur = '';
      for (const ch of t) { if (textW(cur + ch, 17) > 210) { lines.push(cur); cur = ch; } else cur += ch; }
      lines.push(cur);
      lines.forEach((l, k) => text(l, 120, y + k * 24, 17, ic === 'new' ? COL.red : COL.ink, { align: 'left' }));
      y += 46 + (lines.length - 1) * 24;
    });
    button(W / 2 - 100, py + ph - 116, 200, 56, 'yellow', '出發', () => { audioInit(); G.state = 'play'; }, { size: 26 });
    button(W / 2 - 70, py + ph - 52, 140, 40, 'grey', '回選關', toMenu, { size: 16 });
    return;
  }
  const rw = G.reward || { stars: 0, coins: 0 };
  if (kind === 'win') starsRow(rw.stars, W / 2 - 34, py + 108, true);
  const lines = kind === 'win'
    ? [['加分牆', '×' + G.mult + '（撞破 ' + G.wallsBroken + ' 道）'], ['打倒殭屍', G.kills + ' 隻'], ['工資', '$' + fmt(rw.coins) + (MC.real ? '' : '（試玩）')]]
    : [['打倒殭屍', G.kills + ' 隻'], ['車馬費', '$' + fmt(rw.coins) + (MC.real ? '' : '（試玩）')], ['提示', '先升級再來']];
  lines.forEach(([a, b], i) => { const y = py + (kind === 'win' ? 160 : 120) + i * 40; text(a, 80, y, 17, '#6b7a82', { align: 'left' }); text(b, W - 80, y, 19, COL.ink, { align: 'right' }); });
  if (kind === 'win') {
    const next = true;
    button(W / 2 - 100, py + ph - 116, 200, 56, 'green', next ? '下一關' : '全部過關', next ? () => startLevel(G.li + 1) : toMenu, { size: 24 });
  } else button(W / 2 - 100, py + ph - 116, 200, 56, 'yellow', '再來一次', () => startLevel(G.li), { size: 24 });
  button(W / 2 - 80, py + ph - 52, 160, 40, 'grey', '選關・升級', toMenu, { size: 16 });
}
function draw() {
  BTNS = [];
  if (!ready) {
    c.fillStyle = '#2a8f55'; c.fillRect(0, 0, W, H);
    text('載入中 ' + Math.round(loaded / FILES.length * 100) + '%', W / 2, H / 2, 20, '#fff');
    return;
  }
  c.save();
  if (G.shake > 0) c.translate(rnd(-1, 1) * G.shake, rnd(-1, 1) * G.shake);
  drawWorld();
  G.traps.forEach(drawTrap);
  G.walls.forEach(drawWall);
  G.gates.forEach(drawGate);
  G.slides.forEach(drawSlide);
  G.crates.forEach(drawCrate);
  G.barrels.forEach(drawBarrel);
  G.zombies.forEach(drawZombie);
  drawBoss();
  drawBullets();
  drawSquad();
  drawParts(false);
  drawParts(true);
  drawShells();
  drawPops();
  if (G.L.theme === 'dusk') {   // 黃昏：整個畫面偏暖偏暗
    c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ffc9a0'; c.fillRect(-20, -20, W + 40, H + 40);
    c.globalCompositeOperation = 'source-over';
    const gr = c.createLinearGradient(0, 0, 0, H * 0.5); gr.addColorStop(0, 'rgba(60,30,80,0.28)'); gr.addColorStop(1, 'rgba(60,30,80,0)'); c.fillStyle = gr; c.fillRect(-20, -20, W + 40, H * 0.5);
  }
  c.restore();
  if (G.flash > 0) { c.fillStyle = 'rgba(255,255,255,' + Math.min(0.5, G.flash * 1.6) + ')'; c.fillRect(0, 0, W, H); }
  drawHud();
  if (G.state === 'menu') { drawMenu(); drawSoundBtn(); return; }
  if (G.state === 'ready') panel('ready');
  if (G.state === 'win' && now() - G.endAt > 1.4) panel('win');
  if (G.state === 'lose' && now() - G.endAt > 0.6) panel('lose');
}

// ---------- 操作 ----------
let dragging = false, lastX = 0;
function toLocal(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!ready) return;
  const p = toLocal(e);
  const sy = G.state === 'menu' ? 108 : 100;
  if (p.x > W - 50 && p.x < W - 6 && p.y > sy - 6 && p.y < sy + 38) { audioInit(); soundOn = !soundOn; sfx('ui', 'select_001', 0.5); return; }
  if (G.state !== 'play') {
    const wait = G.state === 'win' ? 1.4 : G.state === 'lose' ? 0.6 : 0;
    if (now() - G.endAt < wait) return;
    const b = BTNS.find(b => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h);
    if (b) { audioInit(); sfx('ui', 'select_001', 0.5); b.act(); }
    return;
  }
  dragging = true; lastX = p.x; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => { if (!dragging) return; const p = toLocal(e); G.targetX += (p.x - lastX) * 1.15; lastX = p.x; G.targetX = Math.max(ROAD_L, Math.min(ROAD_R, G.targetX)); });
const up = () => { dragging = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());

newGame(0); G.state = 'menu';
if (MC.preview) window.__run = { get G() { return G; }, get ready() { return ready; }, get SAVE() { return SAVE; }, step: dt => { update(dt); draw(); }, start: () => { G.state = 'play'; }, steer: x => { G.targetX = x; },
  level: i => { newGame(i); }, setUp: up => { Object.assign(SAVE.up, up); }, levelData,
  buy: key => { const u = UPS.find(u => u.key === key), lv = UP(key); if (lv >= u.max) return false; return BANK.buy(key, u.cost(lv)); },
  reset: () => { SAVE = { stars: [], trial: 30000, up: {} }; save(); }, addTrial: n => { SAVE.trial += n; save(); } };
window.MCgame = { addTrial: n => { if (!MC.real) { SAVE.trial += n; save(); } } };

// 動畫迴圈（照網站規矩）：畫布整個捲出畫面就停；沒在玩（選關、面板）每秒只畫約 20 張
let last = 0, visible = true, looping = false;
const playing = () => G.state === 'play' || (G.endAt && now() - G.endAt < 2.5);
function nextFrame() {
  if (!visible) { looping = false; return; }
  if (playing() || !ready) requestAnimationFrame(frame); else setTimeout(() => requestAnimationFrame(frame), 34);
}
function frame(ts) { const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0); last = ts; if (!window.__paused && ready) update(dt); draw(); nextFrame(); }
function startLoop() { if (looping) return; looping = true; last = 0; requestAnimationFrame(frame); }
if (window.IntersectionObserver) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) startLoop(); }).observe(cv);
startLoop();
})();
