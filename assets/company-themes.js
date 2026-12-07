// 公司・開：灰色產業的主題（2026-12-03 使用者：切換到強盜集團、地下錢莊、牛郎俱樂部、酒店經營時，場景、介面、員工服裝、用詞全換）
// 樣張階段，只在試玩版用（company.html 的 thOn()）。先做酒店經營（金招財大酒店），方向對了再做另外三行。
(function () {
  'use strict';
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // 用詞：長的放前面（「委託人」要比「委託」先換）
  const WORDS = {
    club: [['幫我派', '幫我帶位'], ['委託人', '客人'], ['委託板', '包廂表'], ['委託', '包廂'], ['辦公室', '大廳'], ['請員工', '招募公關'], ['員工', '公關'], ['派人', '帶位'],
      ['全部收款', '全部結帳'], ['收款', '結帳'], ['結案單', '帳單'], ['薪水', '檯費'], ['公司帳戶', '金庫'], ['帳戶', '金庫'], ['案子的三成', '檯錢的三成'], ['搬家', '開分店'], ['應徵', '面試'], ['加班費', '續攤費'], ['加班', '續攤'],
      ['做砸了', '被客訴了'], ['開工', '開檯'], ['進行中', '包廂裡'], ['案子', '檯'], ['公司・開', '酒店・開'], ['今天賺', '今晚營收'], ['公司', '酒店']],
    gang: [['幫我派', '幫我分工'], ['委託人', '雇主'], ['委託板', '目標板'], ['委託', '目標'], ['辦公室', '據點'], ['請員工', '招兵買馬'], ['員工', '組員'],
      ['全部收款', '全部分贓'], ['收款', '分贓'], ['結案單', '分贓單'], ['薪水', '分紅'], ['公司帳戶', '藏寶箱'], ['帳戶', '藏寶箱'], ['搬家', '換據點'], ['應徵', '入夥'], ['加班費', '強攻費'], ['加班', '強攻'],
      ['做砸了', '失手了'], ['開工', '行動'], ['進行中', '行動中'], ['打廣告', '放風聲'], ['公司・開', '據點・開'], ['今天賺', '今天得手'], ['公司', '集團']],
    loan: [['幫我派', '幫我排班'], ['委託人', '借款人'], ['委託板', '借據簿'], ['委託', '借據'], ['辦公室', '帳房'], ['請員工', '招夥計'], ['員工', '夥計'],
      ['全部收款', '全部收帳'], ['收款', '收帳'], ['結案單', '收據'], ['薪水', '工錢'], ['公司帳戶', '錢櫃'], ['帳戶', '錢櫃'], ['搬家', '開分號'], ['加班費', '催收費'], ['加班', '催收'],
      ['做砸了', '變呆帳了'], ['開工', '開帳'], ['進行中', '辦理中'], ['打廣告', '貼紅單'], ['公司・開', '錢莊・開'], ['今天賺', '今日進帳'], ['公司', '錢莊']],
    // 物流用詞（2026-12-04 物流專家看過：員工要涵蓋路海空改「物流員」；收款是「請款」、結案拿「簽收回單」；派單看「調度板」；在途、貨損、跑業務、今日運費都是行話）
    logi: [['幫我派', '幫我派單'], ['委託人', '貨主'], ['委託板', '調度板'], ['委託', '訂單'], ['辦公室', '倉庫'], ['請員工', '招人手'], ['員工', '物流員'],
      ['全部收款', '全部請款'], ['收款', '請款'], ['結案單', '簽收回單'], ['薪水', '工資'], ['搬家', '擴倉'], ['加班費', '加急費'], ['加班', '加急'],
      ['做砸了', '貨損了'], ['開工', '發貨'], ['進行中', '在途'], ['打廣告', '跑業務'], ['公司・開', '物流・開'], ['今天賺', '今日運費'], ['公司', '物流']],
  };

  // ===== 酒店經營：整個場景重畫成「金招財大酒店」的大廳（不是換色）=====
  // 只留原本辦公室的大小和座位（角色坐的位置），其他全部蓋掉：天花板、絨布牆、酒櫃、招牌、舞台、地毯、每個位子一張沙發、兩位子中間一張小桌
  const CL = { ink: '#120a06', ceil: '#24140a', ceil2: '#3a2210', wall0: '#3d0e0c', wall1: '#58140f', wall2: '#6e1c16', dam: '#7d2a1c', au0: '#7a5520', au1: '#c99a3e', au2: '#f0d27a', au3: '#fff1bc',
    wd0: '#1e0f06', wd1: '#3a1e0c', wd2: '#55301a', cp0: '#2a0808', cp1: '#4a0f0c', cp2: '#5e1812', sofa0: '#4a0a10', sofa1: '#7a1420', sofa2: '#a32a32', sofa3: '#c94a4a',
    mb0: '#bfb6a8', mb1: '#e8e2d6', mb2: '#ffffff', glass: '#cfe8ef', gold: '#e0b84a', bt: ['#2f5e2a', '#5a1a24', '#d9b25a', '#2a3a5e', '#7a4a1a', '#cfd8d0', '#8a2030'] };
  function kit(cv) {
    const x = cv.getContext('2d');
    const px = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); };
    // 像素字：用畫布寫一次再把邊邊去掉，變成一格一格的
    // 2026-12-03 使用者：實際看字沒有置中——以前只照「左右」的實際筆畫置中，上下是照字型的 top 基準線（手機字型不同就偏）、暫存畫布也可能太窄切到字。
    // 現在用寬的暫存畫布寫一次，量出筆畫實際的上下左右，再把筆畫的正中間對準 (cx, top + size / 2)；給 maxW 的話太寬會自動縮小字
    const raster = (str, size) => {
      const tw = Math.ceil(size * (Array.from(str).length * 1.6 + 2)), th = Math.ceil(size * 2.4), t = document.createElement('canvas'); t.width = tw; t.height = th; const tx = t.getContext('2d');
      tx.font = '700 ' + size + "px 'Noto Serif TC', 'Noto Sans', 'Noto Sans Symbols 2', 'Noto Sans Math', 'Noto Sans Vai', 'Noto Sans Canadian Aboriginal', 'Noto Sans Kannada', 'Noto Sans Thai', serif"; /* 公司名字可能有顏文字（2026-12-04 修：以前註解寫在這行中間，把後面寫字的程式吃掉了，招牌都沒字）*/ tx.textBaseline = 'middle'; tx.fillStyle = '#000'; tx.fillText(str, size, th / 2);
      const d = tx.getImageData(0, 0, tw, th).data; let x0 = tw, x1 = -1, y0 = th, y1 = -1; const on = [];
      for (let i = 0; i < tw * th; i++) if (d[i * 4 + 3] > 110) { const xx = i % tw, yy = (i / tw) | 0; on.push(xx, yy); if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      return { on, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    };
    const measure = (str, size) => { const r = raster(str, size); return r.w > 0 ? r.w : 0; };
    const text = (str, cx, top, size, col, glow, maxW) => {
      let r = raster(str, size); while (maxW && r.w > maxW && size > 7) { size--; r = raster(str, size); }
      if (r.w <= 0) return 0;
      const ox = Math.round(cx - r.w / 2) - r.x0, oy = Math.round(top + size / 2 - r.h / 2) - r.y0;
      if (glow) { x.fillStyle = glow; for (let i = 0; i < r.on.length; i += 2) x.fillRect(ox + r.on[i] + 1, oy + r.on[i + 1] + 1, 1, 1); }
      x.fillStyle = col; for (let i = 0; i < r.on.length; i += 2) x.fillRect(ox + r.on[i], oy + r.on[i + 1], 1, 1);
      return r.w;
    };
    return { x, px, text, measure };
  }
  function chandelier(px, cx, top, big) {
    const s = big ? 1.5 : 1, R = v => Math.round(v * s);
    px(cx, top, 1, R(6), CL.au1);
    px(cx - R(10), top + R(6), R(21), 2, CL.au2); px(cx - R(10), top + R(6) + 2, R(21), 1, CL.au0); px(cx - R(5), top + R(5), R(11), 1, CL.au1);
    for (let a = -R(9); a <= R(9); a += R(6)) { px(cx + a, top + R(2), 1, R(4), CL.mb2); px(cx + a, top + R(1), 1, 1, '#ffd27a'); }
    for (let a = -R(9), k = 0; a <= R(9); a += 2, k++) { const L = 3 + (k % 3); px(cx + a, top + R(6) + 3, 1, L, '#f7efd8'); px(cx + a, top + R(6) + 3 + L, 1, 1, CL.glass); }
    px(cx - 1, top + R(6) + 3, 3, R(7), '#f7efd8'); px(cx, top + R(6) + 3 + R(7), 1, 2, CL.glass);
  }
  function bottleShelf(px, x0, y0, w, h) {   // 牆上的酒櫃：金框、背光、三層酒瓶
    px(x0 - 2, y0 - 2, w + 4, h + 4, CL.au0); px(x0 - 1, y0 - 1, w + 2, h + 2, CL.au1); px(x0, y0, w, h, '#2a1608');
    for (let yy = 0; yy < h; yy++) { const a = 1 - Math.abs(yy / h - .5) * 1.4; px(x0, y0 + yy, w, 1, `rgba(255,190,110,${(.12 + .22 * a).toFixed(2)})`); }
    const rows = 3, rh = Math.floor(h / rows);
    for (let r = 0; r < rows; r++) { const by = y0 + (r + 1) * rh; px(x0, by - 1, w, 1, CL.au1);
      for (let bx = x0 + 2, k = r * 3; bx < x0 + w - 3; bx += 4 + (k % 2), k++) { const c = CL.bt[k % CL.bt.length], bh = rh - 4 - (k % 3); px(bx, by - 1 - bh, 3, bh, c); px(bx + 1, by - 2 - bh - 2, 1, 3, c); px(bx + 1, by - 3 - bh, 1, 1, CL.au2); px(bx, by - bh, 1, bh - 2, 'rgba(255,255,255,.25)'); } }
  }
  function sign(K, cx, y0, txt = '金招財', w = 62, maxW) {   // 招牌：金框燈箱「金招財」，四周一圈燈泡（燈泡會閃，在 overlay 畫）；自己的大樓大廳是公司名字（w 給 0：照字的寬度，最多 maxW）
    const { px, text, measure } = K, h = 20;
    if (!w) w = Math.min(maxW || 220, Math.max(62, measure(txt, 13) + 22));
    const x0 = Math.round(cx - w / 2);
    px(x0 - 3, y0 - 3, w + 6, h + 6, CL.au0); px(x0 - 2, y0 - 2, w + 4, h + 4, CL.au2); px(x0 - 1, y0 - 1, w + 2, h + 2, CL.au0); px(x0, y0, w, h, '#1a0806');
    for (let yy = 0; yy < h; yy++) px(x0, y0 + yy, w, 1, `rgba(179,30,30,${(.35 + .25 * Math.sin(yy / h * Math.PI)).toFixed(2)})`);
    text(txt, cx, y0 + 3, 13, CL.au3, '#7a1a10', w - 12);
    return [x0 - 3, y0 - 3, w + 6, h + 6];
  }
  function stage(K, x0, w, floorY, H) {   // 小舞台：紅布幕、金框、麥克風
    const { px } = K, top = 16;
    px(x0, top, w, 3, CL.au1); px(x0, top + 3, w, 1, CL.au0);
    px(x0 + 2, top + 4, w - 4, floorY - top - 4, '#140806');
    for (let i = 0; i < 12; i++) { const cw = Math.round(w * .2) - (i % 3 === 0 ? 0 : 1); px(x0 + 2, top + 4 + i * 2, cw - i, 2, i % 2 ? CL.sofa1 : CL.sofa2); px(x0 + w - 2 - cw + i, top + 4 + i * 2, cw - i, 2, i % 2 ? CL.sofa1 : CL.sofa2); }
    px(x0 + 2, top + 4, Math.round(w * .2), floorY - top - 4 - 22, CL.sofa1); px(x0 + w - 2 - Math.round(w * .2), top + 4, Math.round(w * .2), floorY - top - 4 - 22, CL.sofa1);
    for (let i = 0; i < Math.round(w * .2); i += 3) { px(x0 + 3 + i, top + 4, 1, floorY - top - 26, CL.sofa0); px(x0 + w - 4 - i, top + 4, 1, floorY - top - 26, CL.sofa0); }
    px(x0 + 2, top + 4, w - 4, 5, CL.sofa2); for (let i = 0; i < w - 4; i += 6) px(x0 + 4 + i, top + 9, 3, 2, CL.sofa2);   // 上面的垂幔
    px(x0 - 2, floorY - 6, w + 4, 6, CL.wd2); px(x0 - 2, floorY - 6, w + 4, 1, CL.au2); px(x0 - 2, floorY - 1, w + 4, 1, CL.wd0);
    const mx = x0 + Math.round(w / 2); px(mx, floorY - 30, 1, 24, '#9aa0a8'); px(mx - 3, floorY - 7, 7, 1, '#9aa0a8'); px(mx - 1, floorY - 33, 3, 4, '#2c3038'); px(mx - 1, floorY - 33, 1, 1, '#9aa0a8');
    return [x0, w, floorY];
  }
  function sofa(px, cx, sy) {   // 位子後面一張紅絨布卡座（角色坐在上面）
    const w = 40, x0 = cx - w / 2, top = sy - 20;
    px(x0 + 2, top, w - 4, 1, CL.au1); px(x0 + 1, top + 1, w - 2, 15, CL.sofa1); px(x0, top + 3, w, 13, CL.sofa1);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const bx = x0 + 6 + i * 9 + (j ? 4 : 0), by = top + 4 + j * 5; px(bx, by, 1, 1, CL.sofa0); px(bx - 1, by + 1, 3, 1, CL.sofa2); }
    px(x0 + 1, top + 1, w - 2, 1, CL.sofa3); px(x0 - 2, top + 6, 4, 14, CL.sofa2); px(x0 + w - 2, top + 6, 4, 14, CL.sofa2); px(x0 - 2, top + 6, 4, 1, CL.au1); px(x0 + w - 2, top + 6, 4, 1, CL.au1);
    px(x0, sy - 4, w, 5, CL.sofa2); px(x0, sy - 4, w, 1, CL.sofa3); px(x0, sy + 1, w, 2, CL.sofa0); px(x0 + 1, sy + 3, 2, 2, CL.au0); px(x0 + w - 3, sy + 3, 2, 2, CL.au0);
  }
  function table(px, cx, sy, k) {   // 兩個位子中間的小圓桌：大理石桌面、香檳桶、酒杯
    const w = 16, x0 = cx - w / 2, ty = sy - 2;
    px(x0, ty, w, 2, CL.mb1); px(x0, ty, w, 1, CL.mb2); px(x0 + 3, ty + 1, 3, 1, CL.mb0); px(x0 + 1, ty + 2, w - 2, 1, CL.au1);
    px(cx - 1, ty + 3, 2, 7, CL.au1); px(cx - 4, ty + 10, 8, 1, CL.au0);
    px(x0 + 2, ty - 6, 6, 6, '#a9b2ba'); px(x0 + 2, ty - 6, 6, 1, '#dfe5ea'); px(x0 + 3, ty - 5, 1, 4, '#dfe5ea');   // 冰桶
    px(x0 + 4, ty - 13, 2, 8, k % 2 ? CL.bt[0] : CL.bt[1]); px(x0 + 4, ty - 15, 2, 2, CL.au2);   // 酒瓶
    [x0 + 10, x0 + 13].forEach(gx => { px(gx, ty - 6, 2, 3, CL.glass); px(gx, ty - 5, 2, 1, '#f0d27a'); px(gx + 0.5, ty - 3, 1, 3, CL.glass); });
  }
  let CLUB = {};   // 畫好之後記下招牌、舞台、燈的位置給 overlay 用
  // ===== 二十七樓整層（2026-12-03 使用者：兩種整層要好好設計一下）=====
  // 整層樓是一般樓層；二十七樓整層是高樓：牆換成一整排落地窗，看得到夜景（遠近兩層大樓、亮著的窗、月亮、塔頂紅燈會閃），右邊空地各家放自己的招牌擺設
  function skyline(px, x0, y0, w, h, frame, seed, day) {
    if (day) {   // 白天版（物流）：藍天、雲、太陽、灰藍大樓，窗戶反光，沒有會閃的燈
      for (let yy = 0; yy < h; yy++) { const t = yy / h; px(x0, y0 + yy, w, 1, `rgb(${Math.round(118 + 100 * t)},${Math.round(176 + 60 * t)},${Math.round(226 + 22 * t)})`); }
      const sx = x0 + Math.round(w * .8); px(sx - 3, y0 + 4, 7, 7, '#fff6d0'); px(sx - 2, y0 + 3, 5, 9, '#fff6d0'); px(sx - 4, y0 + 5, 9, 5, '#fff6d0');
      for (let k = 0; k < Math.ceil(w / 90); k++) { const cx = x0 + ((k * 97 + seed * 13) % Math.max(20, w - 30)), cy = y0 + 6 + (k * 7) % 10; px(cx, cy, 22, 4, '#ffffff'); px(cx + 4, cy - 3, 12, 3, '#ffffff'); px(cx + 2, cy + 4, 18, 1, '#e4eef6'); }
      for (let bx = 0, k = 0; bx < w; k++) { const bw = 10 + (k * 7 + seed) % 12, bh = Math.round(h * (.25 + ((k * 13 + seed) % 7) / 20)); px(x0 + bx, y0 + h - bh, Math.min(bw, w - bx), bh, '#a9b8c9');
        for (let wy = y0 + h - bh + 3; wy < y0 + h - 2; wy += 4) for (let wx = x0 + bx + 2; wx < x0 + Math.min(w, bx + bw) - 2; wx += 3) px(wx, wy, 1, 2, '#cfe0ee'); bx += bw + 2; }
      for (let bx = 0, k = 0; bx < w; k++) { const bw = 14 + (k * 11 + seed) % 16, bh = Math.round(h * (.18 + ((k * 5 + seed) % 5) / 22)); px(x0 + bx, y0 + h - bh, Math.min(bw, w - bx), bh, '#8796ab');
        for (let wy = y0 + h - bh + 2; wy < y0 + h - 1; wy += 3) for (let wx = x0 + bx + 1; wx < x0 + Math.min(w, bx + bw) - 1; wx += 3) px(wx, wy, 2, 1, '#b8d0e4'); bx += bw + 1; }
      for (let i = 0; i < w; i += 44) { px(x0 + i, y0, 2, h, frame[0]); px(x0 + i + 2, y0, 1, h, frame[1]); }
      px(x0 - 2, y0 - 2, w + 4, 2, frame[0]); px(x0 - 2, y0 + h, w + 4, 3, frame[0]); px(x0 - 2, y0 - 2, 2, h + 4, frame[0]); px(x0 + w, y0 - 2, 2, h + 4, frame[0]);
      for (let i = 6; i < w; i += 44) { px(x0 + i, y0 + 2, 1, 10, 'rgba(255,255,255,.5)'); px(x0 + i + 3, y0 + 2, 1, 6, 'rgba(255,255,255,.35)'); }
      return { r: [x0, y0, w, h], lit: [], tower: null };
    }
    for (let yy = 0; yy < h; yy++) { const t = yy / h, u = t * t; px(x0, y0 + yy, w, 1, `rgb(${Math.round(14 + 150 * u)},${Math.round(18 + 80 * u)},${Math.round(48 + 60 * u)})`); }   // 越靠地平線越亮（城市的光）
    for (let i = 0; i < w / 6; i++) px(x0 + (i * 37 + seed) % w, y0 + 2 + (i * 23) % Math.max(4, Math.round(h * .45)), 1, 1, i % 4 ? '#8a94b8' : '#e8ecf8');
    px(x0 + Math.round(w * .78), y0 + 5, 6, 6, '#f3ecd0'); px(x0 + Math.round(w * .78) + 1, y0 + 4, 4, 1, '#f3ecd0'); px(x0 + Math.round(w * .78) + 1, y0 + 11, 4, 1, '#f3ecd0'); px(x0 + Math.round(w * .78) + 2, y0 + 6, 2, 2, '#d8d0b0');
    const lit = [], far = '#232a4c', near = '#0b0e1c';
    for (let bx = 0, k = 0; bx < w; k++) { const bw = 10 + (k * 7 + seed) % 12, bh = Math.round(h * (.25 + ((k * 13 + seed) % 7) / 20)); px(x0 + bx, y0 + h - bh, Math.min(bw, w - bx), bh, far);
      for (let wy = y0 + h - bh + 3; wy < y0 + h - 2; wy += 4) for (let wx = x0 + bx + 2; wx < x0 + Math.min(w, bx + bw) - 2; wx += 3) if ((wx * 7 + wy * 3 + seed) % 4 === 0) { px(wx, wy, 1, 1, '#d8b870'); lit.push([wx, wy]); }
      bx += bw + 2; }
    const tx = x0 + Math.round(w * .32), th = Math.round(h * .85); px(tx, y0 + h - th, 8, th, '#2c3460'); px(tx + 2, y0 + h - th - 8, 4, 8, '#2c3460'); px(tx + 3, y0 + h - th - 14, 2, 6, '#2c3460');   // 遠方一座高塔
    for (let i = 0; i < th; i += 6) px(tx + 1, y0 + h - th + i, 6, 1, '#4a5490');
    for (let bx = 0, k = 0; bx < w; k++) { const bw = 14 + (k * 11 + seed) % 16, bh = Math.round(h * (.18 + ((k * 5 + seed) % 5) / 22)); px(x0 + bx, y0 + h - bh, Math.min(bw, w - bx), bh, near);
      for (let wy = y0 + h - bh + 2; wy < y0 + h - 1; wy += 3) for (let wx = x0 + bx + 1; wx < x0 + Math.min(w, bx + bw) - 1; wx += 3) if ((wx * 3 + wy * 5 + seed) % 3 === 0) { px(wx, wy, 2, 1, '#ffd880'); lit.push([wx, wy]); }
      bx += bw + 1; }
    for (let i = 0; i < w; i += 44) { px(x0 + i, y0, 2, h, frame[0]); px(x0 + i + 2, y0, 1, h, frame[1]); }   // 窗框
    px(x0 - 2, y0 - 2, w + 4, 2, frame[0]); px(x0 - 2, y0 + h, w + 4, 3, frame[0]); px(x0 - 2, y0 - 2, 2, h + 4, frame[0]); px(x0 + w, y0 - 2, 2, h + 4, frame[0]); px(x0, y0 + h, w, 1, frame[1]);
    for (let i = 6; i < w; i += 44) { px(x0 + i, y0 + 2, 1, 8, 'rgba(255,255,255,.12)'); px(x0 + i + 2, y0 + 2, 1, 4, 'rgba(255,255,255,.08)'); }   // 玻璃反光
    return { r: [x0, y0, w, h], lit, tower: [tx + 4, y0 + h - th - 14] };
  }
  // 自己的大樓（L === 4，寬 1160）：左邊 0～240 是一樓大廳（門在 25），兩塊辦公區 248～556、718～1020 上面是落地窗夜景，中間 562～712、右邊 1026～ 各放一樣招牌擺設
  const TOWER = { lobby: [0, 240], mid: [562, 712], right: [1026, 1160], wins: [[252, 552], [722, 1016]] };
  function skyFx(x, sky, T) {   // 夜景：窗戶的燈偶爾一亮一暗、塔頂紅燈閃
    if (!sky) return; if (Array.isArray(sky)) return sky.forEach(k => skyFx(x, k, T));
    sky.lit.forEach(([a, b], i) => { if (Math.floor(T * .7 + i * 1.37) % 11 === 0) { x.fillStyle = 'rgba(16,20,42,.85)'; x.fillRect(a, b, 1, 1); } else if (i % 9 === 0 && Math.floor(T * 1.3 + i) % 4 === 0) { x.fillStyle = '#fff3c4'; x.fillRect(a, b, 1, 1); } });
    if (sky.tower && Math.floor(T * 1.2) % 2 === 0) { const [a, b] = sky.tower; x.fillStyle = '#ff4a3a'; x.fillRect(a - 1, b - 1, 2, 2); x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(a, b, 0, a, b, 6); g.addColorStop(0, 'rgba(255,80,60,.6)'); g.addColorStop(1, 'rgba(255,80,60,0)'); x.fillStyle = g; x.fillRect(a - 6, b - 6, 12, 12); x.restore(); }
  }
  function curtain(px, x0, y0, h, w, flip) {   // 綁起來的紅絨布窗簾
    for (let yy = 0; yy < h; yy++) { const t = yy / h, cw = Math.round(w * (t < .55 ? 1 - t * .9 : .5 + (t - .55) * 1.1)), sx = flip ? x0 + w - cw : x0;
      px(sx, y0 + yy, cw, 1, CL.sofa1); for (let i = 2; i < cw; i += 4) px(sx + i, y0 + yy, 1, 1, CL.sofa0); px(flip ? sx : sx + cw - 1, y0 + yy, 1, 1, CL.sofa2); }
    const ty = y0 + Math.round(h * .55); px(x0, ty, w, 2, CL.au1); px(x0 + (flip ? 1 : w - 3), ty + 2, 2, 4, CL.au2);
  }
  function bar(K, x0, w, fy) {   // 吧台：背光酒櫃、金邊吧台、紅皮高腳椅
    const { px } = K; bottleShelf(px, x0 + 6, fy - 64, w - 12, 34);
    px(x0, fy - 20, w, 3, '#3a1e0c'); px(x0, fy - 20, w, 1, CL.au2); px(x0 + 1, fy - 17, w - 2, 15, CL.sofa1); for (let i = 4; i < w - 2; i += 8) px(x0 + i, fy - 15, 1, 11, CL.sofa0); px(x0, fy - 3, w, 2, CL.au0);
    for (let i = 0; i < 3; i++) { const gx = x0 + 10 + i * 14; px(gx, fy - 24, 2, 4, CL.glass); px(gx, fy - 23, 2, 1, '#f0d27a'); }
    px(x0 + w - 18, fy - 30, 3, 10, CL.bt[0]); px(x0 + w - 18, fy - 32, 3, 2, CL.au2);
    for (let i = 0; i < 3; i++) { const sx = x0 + 12 + i * Math.round((w - 24) / 2); px(sx - 5, fy + 2, 11, 3, CL.sofa2); px(sx - 5, fy + 2, 11, 1, CL.sofa3); px(sx, fy + 5, 1, 10, CL.au1); px(sx - 4, fy + 14, 9, 1, CL.au0); }
  }
  function piano(px, x0, fy) {   // 平台鋼琴（蓋子打開）
    px(x0, fy - 16, 34, 8, '#0e0a08'); px(x0, fy - 16, 34, 1, '#4a3a30'); px(x0 + 4, fy - 30, 2, 14, '#2a2220'); px(x0 + 4, fy - 30, 26, 2, '#0e0a08'); px(x0 + 6, fy - 28, 22, 1, '#3a2e28');
    px(x0 + 2, fy - 9, 14, 2, '#f3ecd8'); for (let i = 3; i < 16; i += 2) px(x0 + i, fy - 9, 1, 1, '#0e0a08');
    px(x0 + 3, fy - 8, 2, 10, '#0e0a08'); px(x0 + 28, fy - 8, 2, 10, '#0e0a08'); px(x0 + 6, fy - 2, 8, 2, '#3a2420');
  }
  function paintClub(cv, seats, door, L, name) {
    const K = kit(cv), { x, px } = K, W = cv.width, H = cv.height;
    const sMin = seats.length ? Math.min(...seats.map(s => s[1])) : 150, floorY = sMin - 28;
    // 天花板
    px(0, 0, W, 14, CL.ceil); for (let i = 0; i < W; i += 24) { px(i, 2, 22, 9, CL.ceil2); px(i + 1, 3, 20, 1, '#4a2c14'); }
    px(0, 13, W, 1, CL.au1); px(0, 14, W, 1, CL.au0);
    // 絨布牆＋暗花
    for (let yy = 15; yy < floorY; yy++) px(0, yy, W, 1, yy < 22 ? CL.wall0 : CL.wall1);
    for (let yy = 20; yy < floorY - 14; yy += 8) for (let xx = (yy / 8 % 2) * 6; xx < W; xx += 12) { px(xx, yy, 1, 1, CL.dam); px(xx - 1, yy + 1, 3, 1, CL.dam); px(xx, yy + 2, 1, 1, CL.dam); }
    // 護牆板
    px(0, floorY - 14, W, 14, CL.wd1); px(0, floorY - 14, W, 1, CL.au1); for (let i = 4; i < W; i += 20) { px(i, floorY - 11, 16, 8, CL.wd2); px(i, floorY - 11, 16, 1, CL.wd0); }
    // 地毯：酒紅底、金色菱格，越前面越亮一點
    for (let yy = floorY; yy < H; yy++) px(0, yy, W, 1, yy < floorY + 4 ? CL.cp0 : (yy - floorY) % 2 ? CL.cp1 : CL.cp2);
    for (let yy = floorY + 6, r = 0; yy < H - 12; yy += 10, r++) for (let xx = (r % 2) * 14; xx < W; xx += 28) { px(xx, yy, 1, 1, CL.au0); px(xx - 2, yy + 2, 5, 1, CL.au0); px(xx, yy + 4, 1, 1, CL.au0); px(xx, yy + 2, 1, 1, CL.au1); }
    px(0, floorY, W, 1, CL.au0);
    // 哪裡沒有位子（放舞台、酒櫃）
    const free = []; let run = null; for (let xx = 0; xx < W; xx++) { const ok = !seats.some(([sx]) => Math.abs(sx - xx) < 30) && Math.abs(xx - (door || -99)) > 18; if (ok && !run) run = [xx, xx]; if (ok) run[1] = xx; if (!ok && run) { free.push(run); run = null; } } if (run) free.push(run);
    const big = free.filter(r => r[1] - r[0] >= 60).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    CLUB = { stage: null, sign: null, lights: [], floorY, W, sky: null };
    const high = L === 3, tower = L === 4;   // 二十七樓：空中酒廊；自己的大樓：金招財大酒店本館
    if (tower) {   // 大樓：兩塊落地窗夜景＋窗簾；大廳有「金招財大酒店」大招牌、櫃台、香檳塔；中間大舞台；右邊吧台
      CLUB.sky = TOWER.wins.map(([a, b], k) => { const sk = skyline(px, a, 22, b - a, floorY - 38, [CL.au0, CL.au1], 5 + k * 6); curtain(px, a - 4, 18, floorY - 30, 14, false); curtain(px, b - 10, 18, floorY - 30, 14, true); return sk; });
      px(0, 15, W, 4, CL.sofa1); for (let i = 0; i < W; i += 12) px(i, 19, 8, 2, CL.sofa2);
      const [m0, m1] = TOWER.mid; CLUB.stage = stage(K, m0 + 4, m1 - m0 - 8, floorY + 8, H);
      bar(K, TOWER.right[0] + 8, 110, floorY + 10);
      // 大廳的分隔柱（粗、金邊）
      px(240, 15, 10, floorY - 15, CL.wall0); px(240, 15, 1, floorY - 15, CL.au2); px(249, 15, 1, floorY - 15, CL.au0); px(238, 15, 14, 4, CL.au1); px(238, floorY - 18, 14, 4, CL.au1);
      // 櫃台（大理石＋金邊、服務鈴、小檯燈）
      const dx0 = 70; px(dx0, floorY - 4, 70, 18, CL.mb1); px(dx0, floorY - 4, 70, 2, CL.mb2); px(dx0, floorY - 2, 70, 1, CL.au1); for (let i = 6; i < 70; i += 14) px(dx0 + i, floorY + 1, 8, 10, CL.mb0); px(dx0, floorY + 13, 70, 2, CL.au0);
      px(dx0 + 12, floorY - 8, 5, 3, CL.au2); px(dx0 + 14, floorY - 9, 1, 1, CL.au3); px(dx0 + 52, floorY - 16, 2, 12, CL.au0); px(dx0 + 48, floorY - 20, 10, 5, '#f3e2b0'); CLUB.lights.push([dx0 + 53, floorY - 17]);
      // 香檳塔（圓桌上四層酒杯）
      const cx = 196, ty = floorY + 22; px(cx - 16, ty, 32, 3, CL.mb1); px(cx - 16, ty, 32, 1, CL.mb2); px(cx - 1, ty + 3, 3, 12, CL.au1); px(cx - 8, ty + 15, 17, 2, CL.au0);
      for (let r = 0; r < 4; r++) for (let k = 0; k <= 3 - r; k++) { const gx = cx - (3 - r) * 4 + k * 8 - 2, gy = ty - 6 - r * 7; px(gx, gy, 5, 3, CL.glass); px(gx + 1, gy + 1, 3, 1, '#f0d27a'); px(gx + 2, gy + 3, 1, 3, CL.glass); px(gx, gy + 6, 5, 1, CL.glass); }
      CLUB.champ = [cx, ty - 30];
      const ry = floorY + 40; px(0, ry, 238, 14, '#9e1f1a'); px(0, ry, 238, 1, CL.au1); px(0, ry + 13, 238, 1, CL.au1); for (let i = 4; i < 236; i += 10) { px(i, ry + 6, 3, 1, CL.au0); px(i + 1, ry + 5, 1, 3, CL.au0); }   // 從門口鋪進來的紅地毯
      [[20, 0], [226, 1]].forEach(([gx]) => { px(gx - 1, floorY + 4, 3, 30, CL.au1); px(gx - 3, floorY + 33, 7, 2, CL.au0); px(gx - 4, floorY + 2, 9, 3, CL.au2); });   // 紅龍柱（金色欄杆柱）
      CLUB.sign2 = sign(K, 132, 24, (name || '').trim() || '金招財大酒店', 0, 200);   // 2026-12-03 使用者：大廳招牌改放公司名
    }
    if (high) {
      const wx0 = (door ?? 0) + 24, wx1 = W - 8; CLUB.sky = skyline(px, wx0, 22, wx1 - wx0, floorY - 38, [CL.au0, CL.au1], 7);
      for (let i = 0; i < wx1 - wx0; i += 132) { curtain(px, wx0 + i - 2, 18, floorY - 30, 14, false); if (i + 132 < wx1 - wx0 + 10) curtain(px, wx0 + Math.min(i + 118, wx1 - wx0 - 12), 18, floorY - 30, 14, true); }
      px(0, 15, W, 4, CL.sofa1); for (let i = 0; i < W; i += 12) px(i, 19, 8, 2, CL.sofa2);   // 上面的垂幔
      const st = big[0]; if (st) { const bw = Math.min(100, st[1] - st[0] - 46); bar(K, st[0] + 6, bw, floorY + 10); if (st[1] - st[0] - bw >= 44) piano(px, st[0] + bw + 14, floorY + 14); }
    }
    const st = !high && !tower && big[0]; if (st) { const w = Math.min(96, st[1] - st[0] - 8); CLUB.stage = stage(K, Math.round((st[0] + st[1]) / 2 - w / 2), w, floorY + 8, H); }
    // 柱子（金邊）
    const pil = []; for (let xx = 0; xx < W; xx += 92) pil.push(xx + 46);
    if (!high) pil.forEach(cx => { if (tower && !(cx > TOWER.mid[0] && cx < TOWER.mid[1] || cx > TOWER.right[0])) return; if (CLUB.stage && cx > CLUB.stage[0] - 8 && cx < CLUB.stage[0] + CLUB.stage[1] + 8) return; px(cx - 4, 15, 8, floorY - 15, CL.wall0); px(cx - 4, 15, 1, floorY - 15, CL.au1); px(cx + 3, 15, 1, floorY - 15, CL.au0); px(cx - 5, 15, 10, 3, CL.au1); px(cx - 5, floorY - 16, 10, 2, CL.au1);
      px(cx - 2, 30, 4, 6, CL.au0); px(cx - 1, 27, 2, 3, '#ffe9b0'); CLUB.lights.push([cx, 28]); });   // 壁燈
    // 酒櫃（左邊的牆）、招牌（中間）
    const seatMid = seats.length ? (Math.min(...seats.map(s => s[0])) + Math.max(...seats.map(s => s[0]))) / 2 : W / 2;
    const shelfX = (door || 0) + 22; if (!high && !tower && (!CLUB.stage || shelfX + 60 < CLUB.stage[0])) bottleShelf(px, shelfX, 26, 54, Math.max(26, floorY - 46));
    CLUB.sign = tower ? sign(K, Math.round((TOWER.right[0] + W) / 2), 28) : sign(K, Math.round(seatMid + 20), high ? 28 : 22);   // 二十七樓：招牌掛在落地窗前；大樓：吧台上面
    // 大門（金色雙開門）
    if (door != null) { const dx = door - 9, dy = floorY - 40; px(dx - 2, dy - 2, 22, 42, CL.au1); px(dx, dy, 18, 40, CL.wd1); px(dx + 1, dy + 1, 7, 38, CL.wd2); px(dx + 10, dy + 1, 7, 38, CL.wd2); px(dx + 7, dy + 18, 1, 4, CL.au2); px(dx + 10, dy + 18, 1, 4, CL.au2); px(dx - 2, dy - 5, 22, 3, CL.au2); }
    // 水晶燈
    CLUB.chand = []; const sgx = CLUB.sign[0] + CLUB.sign[2] / 2; for (let k = 0, n = Math.max(2, Math.round(W / 125)); k < n; k++) { let cx = Math.round((k + .5) * W / n); if (Math.abs(cx - sgx) < 48) cx = Math.round(sgx + (cx < sgx ? -48 : 48));  /* 別擋到招牌 */ if (CLUB.sign2 && cx > CLUB.sign2[0] - 14 && cx < CLUB.sign2[0] + CLUB.sign2[2] + 14) continue;   /* 大廳招牌那段不掛水晶燈 */ chandelier(px, cx, 14, true); CLUB.chand.push(cx); }
    // 每個位子：卡座；同一排兩個位子中間：小桌
    const rows = {}; seats.forEach(s => (rows[s[1]] = rows[s[1]] || []).push(s[0]));
    Object.keys(rows).sort((a, b) => a - b).forEach(y => { const xs = rows[y].sort((a, b) => a - b); xs.forEach(sx => sofa(px, sx, +y)); xs.forEach((sx, i) => { const nx = xs[i + 1]; if (nx && nx - sx <= 84) table(px, Math.round((sx + nx) / 2), +y, i); }); });
    // 整間壓暗一點（燈的地方 overlay 再打亮），角色畫在上面不會跟著變暗
    x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(176,146,138)'; x.fillRect(0, 0, W, H); x.restore();
    // 最前面的紅地毯（金邊）
    px(0, H - 12, W, 1, CL.au1); px(0, H - 11, W, 7, '#9e1f1a'); for (let i = 0; i < W; i += 6) px(i, H - 9, 3, 1, '#b8352c'); px(0, H - 4, W, 1, CL.au1); px(0, H - 3, W, 3, CL.ink);
  }
  // ===== 強盜集團：整個場景重畫成「秘密據點」（倉庫改的，晚上）=====
  // 磚牆、作戰板（藍圖＋紅線＋圖釘）、懸賞單、窗外月亮和探照燈、大金庫、贓物堆（蘿蔔、金幣袋、木箱），每個位子一個木箱凳、兩位子中間一個木桶當桌子
  const GG = { sky: '#0b1020', br0: '#161a26', br1: '#232838', br2: '#2c3346', mort: '#11141d', fl0: '#14171f', fl1: '#1b1f2a', fl2: '#232836', wd0: '#3a2512', wd1: '#5e3d1e', wd2: '#7d5530', wd3: '#9c6e40',
    bp0: '#1d3f78', bp1: '#3264a8', bpl: '#a9c8ee', red: '#c9473a', au: '#e8c25a', au0: '#8a6a20', st0: '#4a5266', st1: '#6e778d', st2: '#9aa3b8', pap: '#e9dfc2', pap0: '#b8a77e', rad: '#e8eef2', leaf: '#4f9a5a', moon: '#f3ecd0' };
  let GANG = {};
  function crate(px, x0, y0, w, h) { px(x0, y0, w, h, GG.wd1); px(x0, y0, w, 1, GG.wd3); px(x0, y0 + h - 1, w, 1, GG.wd0); px(x0, y0, 1, h, GG.wd2); px(x0 + w - 1, y0, 1, h, GG.wd0);
    for (let i = 3; i < h - 1; i += 4) px(x0 + 1, y0 + i, w - 2, 1, GG.wd0); px(x0 + 2, y0 + 1, 1, h - 2, GG.wd2); px(x0 + w - 3, y0 + 1, 1, h - 2, GG.wd2); }
  function barrel(px, cx, by, k) {   // 木桶當桌子，上面一張地圖、一支手電筒或一袋金幣
    const w = 14, x0 = cx - 7, y0 = by - 12; px(x0 + 1, y0, w - 2, 12, GG.wd1); px(x0, y0 + 2, w, 8, GG.wd1); px(x0 + 3, y0 + 1, 2, 10, GG.wd2); px(x0, y0 + 3, w, 1, GG.st1); px(x0, y0 + 8, w, 1, GG.st1); px(x0 + 1, y0, w - 2, 1, GG.wd3);
    if (k % 2) { px(x0 - 1, y0 - 2, w + 2, 2, GG.pap); px(x0 + 2, y0 - 2, 3, 1, GG.red); px(x0 + 8, y0 - 1, 2, 1, GG.bp1); }
    else { px(x0 + 2, y0 - 5, 6, 5, '#c9a35a'); px(x0 + 3, y0 - 6, 4, 1, '#8a6a20'); px(x0 + 4, y0 - 4, 2, 2, GG.au); px(x0 + 9, y0 - 2, 5, 2, GG.st0); px(x0 + 13, y0 - 2, 1, 2, '#fff6c8'); }
  }
  function corkboard(K, x0, y0, w, h) {   // 作戰板：軟木板上一張藍圖，紅線連著圖釘
    const { px, x } = K; px(x0 - 2, y0 - 2, w + 4, h + 4, GG.wd0); px(x0 - 1, y0 - 1, w + 2, h + 2, GG.wd2); px(x0, y0, w, h, '#8a6a42');
    for (let i = 0; i < w * h / 10; i++) { const a = (i * 37) % w, b = (i * 53) % h; px(x0 + a, y0 + b, 1, 1, i % 2 ? '#7a5c36' : '#9c7b50'); }
    const bx = x0 + 4, by = y0 + 4, bw = Math.round(w * .55), bh = h - 9; px(bx, by, bw, bh, GG.bp0); for (let i = 3; i < bw; i += 5) px(bx + i, by, 1, bh, GG.bp1); for (let i = 3; i < bh; i += 5) px(bx, by + i, bw, 1, GG.bp1);
    px(bx + 4, by + 4, bw - 8, 1, GG.bpl); px(bx + 4, by + bh - 5, bw - 8, 1, GG.bpl); px(bx + 4, by + 4, 1, bh - 8, GG.bpl); px(bx + bw - 5, by + 4, 1, bh - 8, GG.bpl); px(bx + Math.round(bw / 2), by + 4, 1, bh - 12, GG.bpl); px(bx + bw - 10, by + bh - 9, 4, 4, GG.red);   // 平面圖＋目標（紅點）
    const pins = [[x0 + w - 12, y0 + 6], [x0 + w - 6, y0 + h - 10], [x0 + w - 16, y0 + h - 7], [bx + bw - 8, by + bh - 7]];
    px(pins[0][0] - 4, pins[0][1] + 1, 9, 7, GG.pap); px(pins[2][0] - 3, pins[2][1] - 1, 7, 6, '#f2e6a8');   // 兩張小紙條
    x.strokeStyle = GG.red; x.lineWidth = 1; x.beginPath(); pins.forEach(([a, b], i) => i ? x.lineTo(a + .5, b + .5) : x.moveTo(a + .5, b + .5)); x.lineTo(pins[0][0] + .5, pins[0][1] + .5); x.stroke();
    pins.forEach(([a, b]) => { px(a - 1, b - 1, 2, 2, GG.red); px(a - 1, b - 1, 1, 1, '#ff9a8a'); });
  }
  function poster(K, x0, y0, k) {   // 懸賞單：黃紙、剪影、「懸賞」兩個字
    const { px, text } = K, w = 22, h = 28; px(x0, y0, w, h, GG.pap); px(x0, y0 + h - 1, w, 1, GG.pap0); px(x0 + w - 1, y0, 1, h, GG.pap0); px(x0 + 1, y0 + 1, w - 2, 11, '#8c2f24'); text('懸賞', x0 + w / 2, y0 + 1, 9, '#f3ecd0');
    px(x0 + 5, y0 + 13, w - 10, 9, '#cbbd98'); px(x0 + 9, y0 + 14, 4, 4, '#3a2a14'); px(x0 + 8, y0 + 18, 6, 4, '#3a2a14'); px(x0 + 3, y0 + 24, w - 6, 1, '#7a6a48'); px(x0 + 6, y0 + 26, w - 12, 1, '#7a6a48');
    px(x0 + w / 2 - 1, y0 - 1, 2, 2, k % 2 ? GG.red : GG.st2);
  }
  function safe(K, x0, fy) {   // 大金庫：鐵灰、轉盤、把手
    const { px } = K, w = 36, h = 40, y0 = fy - h; px(x0 - 1, y0 - 1, w + 2, h + 2, GG.br0); px(x0, y0, w, h, GG.st0); px(x0, y0, w, 1, GG.st2); px(x0, y0, 1, h, GG.st1); px(x0 + 3, y0 + 3, w - 6, h - 8, GG.st1); px(x0 + 4, y0 + 4, w - 8, h - 10, GG.st0);
    const cx = x0 + w / 2, cy = y0 + 18; for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; px(cx + Math.round(Math.cos(t) * 6), cy + Math.round(Math.sin(t) * 6), 1, 1, GG.st2); }
    px(cx - 3, cy - 3, 6, 6, GG.st1); px(cx - 1, cy - 1, 2, 2, GG.au); px(cx - 1, cy - 6, 2, 2, GG.au);
    px(x0 + w - 8, y0 + 12, 2, 12, GG.st2); px(x0 + 4, y0 + h - 4, 5, 4, GG.br0); px(x0 + w - 9, y0 + h - 4, 5, 4, GG.br0);
    return [cx, cy];
  }
  function loot(px, x0, fy) {   // 贓物堆：蘿蔔、金幣袋、木箱（通常偷錯，所以是蘿蔔）
    crate(px, x0, fy - 14, 18, 14); crate(px, x0 + 14, fy - 24, 16, 12); px(x0 + 20, fy - 19, 4, 2, GG.pap);
    [[x0 + 2, fy - 20], [x0 + 7, fy - 22], [x0 + 12, fy - 19]].forEach(([a, b]) => { px(a, b, 4, 6, GG.rad); px(a + 1, b + 6, 2, 2, GG.rad); px(a + 1, b - 3, 1, 3, GG.leaf); px(a + 2, b - 2, 1, 2, GG.leaf); });
    px(x0 + 32, fy - 10, 10, 10, '#c9a35a'); px(x0 + 34, fy - 12, 6, 2, '#8a6a20'); px(x0 + 35, fy - 7, 4, 4, GG.au); px(x0 + 36, fy - 6, 2, 2, '#fff1b0');
    [[x0 - 4, fy - 1], [x0 + 44, fy - 1], [x0 + 26, fy - 1]].forEach(([a, b]) => { px(a, b, 3, 1, GG.au); px(a + 1, b - 1, 1, 1, '#fff1b0'); });
  }
  function laserVault(K, cx, fy) {   // 展示台：玻璃罩裡一顆大寶石（今晚的目標），前面紅外線在 overlay 閃
    const { px } = K; px(cx - 12, fy - 18, 24, 18, GG.st0); px(cx - 12, fy - 18, 24, 1, GG.st2); px(cx - 10, fy - 15, 20, 1, GG.st1); px(cx - 14, fy - 2, 28, 2, GG.st1);
    px(cx - 9, fy - 40, 18, 22, 'rgba(180,210,240,.16)'); px(cx - 9, fy - 40, 18, 1, '#cfe0f0'); px(cx - 9, fy - 40, 1, 22, 'rgba(207,224,240,.6)'); px(cx + 8, fy - 40, 1, 22, 'rgba(207,224,240,.35)'); px(cx - 6, fy - 37, 1, 6, 'rgba(255,255,255,.5)');
    px(cx - 4, fy - 28, 8, 2, '#7fd8ff'); px(cx - 5, fy - 26, 10, 2, '#4fb8f0'); px(cx - 3, fy - 24, 6, 2, '#2f88d0'); px(cx - 1, fy - 22, 2, 2, '#1f68b0'); px(cx - 2, fy - 28, 2, 1, '#e8f8ff');
    px(cx - 6, fy - 20, 12, 2, '#8a2030');   // 紅絨墊
    return [cx, fy - 26];
  }
  function paintGang(cv, seats, door, L) {
    const K = kit(cv), { x, px } = K, W = cv.width, H = cv.height;
    const sMin = seats.length ? Math.min(...seats.map(s => s[1])) : 150, floorY = sMin - 28;
    // 磚牆
    for (let yy = 0; yy < floorY; yy++) px(0, yy, W, 1, GG.br1);
    for (let yy = 0, r = 0; yy < floorY; yy += 5, r++) { px(0, yy, W, 1, GG.mort); for (let xx = (r % 2) * 6; xx < W; xx += 12) { px(xx, yy + 1, 1, 4, GG.mort); if ((xx * 7 + r * 13) % 5 === 0) px(xx + 2, yy + 1, 8, 4, GG.br2); if ((xx * 3 + r * 11) % 7 === 0) px(xx + 2, yy + 1, 8, 4, GG.br0); } }
    // 天花板的鐵樑
    px(0, 0, W, 6, GG.br0); px(0, 6, W, 1, GG.st0); for (let i = 8; i < W; i += 40) { px(i, 0, 3, 7, GG.st0); }
    // 地板：水泥，有輪胎痕和一些髒點
    for (let yy = floorY; yy < H; yy++) px(0, yy, W, 1, (yy - floorY) % 9 === 0 ? GG.fl0 : (yy - floorY) % 2 ? GG.fl1 : GG.fl2);
    for (let i = 0; i < W; i += 3) { const a = (i * 29) % 17; if (a < 3) px(i, floorY + 6 + (i * 7) % (H - floorY - 14), 2, 1, GG.fl0); }
    px(0, floorY, W, 1, '#0a0c12'); px(0, floorY - 4, W, 4, GG.br0);
    // 哪裡沒有位子
    const free = []; let run = null; for (let xx = 0; xx < W; xx++) { const ok = !seats.some(([sx]) => Math.abs(sx - xx) < 30) && Math.abs(xx - (door ?? -99)) > 18; if (ok && !run) run = [xx, xx]; if (ok) run[1] = xx; if (!ok && run) { free.push(run); run = null; } } if (run) free.push(run);
    const big = free.filter(r => r[1] - r[0] >= 56).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    GANG = { lamps: [], win: null, safe: null, floorY, W, sky: null, lasers: null, gem: null, beams: [] };
    const high = L === 3, tower = L === 4;   // 二十七樓：頂樓據點（落地窗、夜景、探照燈在城市上空掃、雷射展示台）；自己的大樓：集團總部
    // 窗戶（月亮、窗外的探照燈在 overlay 掃）
    const seatMid = seats.length ? (Math.min(...seats.map(s => s[0])) + Math.max(...seats.map(s => s[0]))) / 2 : W / 2;
    const cbx = (door ?? 0) + 24, cbw = Math.min(70, Math.max(50, Math.round(W * .16)));
    if (tower) {   // 大樓：一樓是車庫（逃跑用的小貨車、監視器牆、作戰板）；兩塊落地窗夜景＋探照燈；中間雷射展示台；右邊大金庫＋贓物山
      GANG.sky = TOWER.wins.map(([a, b], k) => skyline(px, a, 10, b - a, floorY - 26, [GG.st0, GG.st1], 3 + k * 8)); GANG.beams = TOWER.wins.flatMap(([a, b]) => [[a + 60, a, b], [a + Math.round((b - a) * .65), a, b]]);
      px(240, 0, 8, floorY, GG.st0); px(240, 0, 1, floorY, GG.st2);   // 車庫和辦公區中間的鐵柱
      GANG.mons = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const mx = 60 + k * 30, my = 12 + r * 24; px(mx - 2, my - 2, 28, 22, '#2a2e38'); px(mx, my, 24, 18, '#0a1a12'); px(mx, my, 24, 1, '#1c3a28'); GANG.mons.push([mx, my, 24, 18, r * 3 + k]); }
      px(58, 60, 92, 3, GG.st0);
      corkboard(K, 160, 12, 70, Math.max(32, floorY - 40));
      // 逃跑用的小貨車
      const vx = 56, vy = floorY + 30; px(vx, vy - 26, 64, 22, '#e8e2d0'); px(vx + 44, vy - 34, 26, 30, '#e8e2d0'); px(vx + 48, vy - 31, 18, 11, '#4a6a8a'); px(vx + 49, vy - 30, 5, 3, 'rgba(255,255,255,.4)');
      px(vx, vy - 26, 64, 2, '#fff'); px(vx + 4, vy - 18, 36, 5, '#c9473a'); px(vx + 66, vy - 12, 4, 3, '#ffe08a'); px(vx, vy - 6, 70, 2, '#3a3a40');
      [vx + 12, vx + 54].forEach(wx => { px(wx - 6, vy - 6, 12, 10, '#121418'); px(wx - 3, vy - 3, 6, 4, '#9aa3b8'); });
      GANG.headl = [vx + 68, vy - 11];
      const [m0, m1] = TOWER.mid, mm = Math.round((m0 + m1) / 2); GANG.gem = laserVault(K, mm, floorY + 12); GANG.lasers = [mm - 30, mm + 30, floorY - 32, floorY + 12];
      poster(K, m0 + 6, 14, 0); poster(K, m1 - 28, 18, 1);
      const [r0] = TOWER.right; GANG.safe = safe(K, r0 + 4, floorY + 10); loot(px, r0 + 52, floorY + 10); loot(px, r0 + 70, floorY + 26);
    }
    if (high) {
      corkboard(K, cbx, 12, cbw, Math.max(32, floorY - 34));
      const wx0 = cbx + cbw + 12, wx1 = W - 8; GANG.sky = [skyline(px, wx0, 10, wx1 - wx0, floorY - 26, [GG.st0, GG.st1], 3)]; GANG.beams = [[wx0 + 40, wx0, wx1], [wx0 + Math.round((wx1 - wx0) * .6), wx0, wx1]];
      const st = big[0]; if (st) { const m = Math.round((st[0] + st[1]) / 2); GANG.gem = laserVault(K, m, floorY + 12); GANG.lasers = [m - 26, m + 26, floorY - 30, floorY + 12]; if (st[1] - st[0] > 120) { GANG.safe = safe(K, st[0] + 6, floorY + 10); loot(px, st[1] - 50, floorY + 10); } }
    }
    const wx = Math.round(seatMid + 34), wy = 12, ww = 46, wh = Math.max(30, floorY - 40);
    if (!high && !tower) { px(wx - 3, wy - 3, ww + 6, wh + 6, GG.st0); px(wx, wy, ww, wh, GG.sky); for (let yy = 0; yy < wh; yy++) px(wx, wy + yy, ww, 1, `rgba(40,60,110,${(yy / wh * .5).toFixed(2)})`);
    px(wx + ww - 14, wy + 5, 8, 8, GG.moon); px(wx + ww - 12, wy + 4, 4, 1, GG.moon); px(wx + ww - 12, wy + 13, 4, 1, GG.moon); px(wx + ww - 15, wy + 7, 1, 4, GG.moon); px(wx + ww - 6, wy + 7, 1, 4, GG.moon); px(wx + ww - 11, wy + 7, 2, 2, '#d8d0b0');
    for (let i = 0; i < 6; i++) px(wx + (i * 13) % ww, wy + 3 + (i * 7) % 14, 1, 1, '#cfd6e8');
    px(wx, wy + wh - 10, ww, 10, '#121a2c'); for (let i = 0; i < ww; i += 7) px(wx + i, wy + wh - 10 - (i % 3) * 3, 6, 10 + (i % 3) * 3, '#0e1424');   // 遠方的大樓
    for (let i = 1; i < 3; i++) px(wx + Math.round(ww * i / 3), wy, 1, wh, GG.st0); px(wx, wy + Math.round(wh / 2), ww, 1, GG.st0);
    for (let i = 0; i < ww; i += 6) px(wx + i + 2, wy, 1, wh, 'rgba(10,12,18,.55)');   // 窗外的鐵窗
    GANG.win = [wx, wy, ww, wh];
    // 作戰板（左邊）、懸賞單
    if (cbx + cbw < wx - 6) corkboard(K, cbx, 12, cbw, Math.max(32, floorY - 34));
    const px0 = wx + ww + 10; for (let k = 0; k < 3 && px0 + k * 27 + 22 < W - 4; k++) poster(K, px0 + k * 27, 14 + (k % 2) * 5, k); }
    // 金庫、贓物堆（擺在沒位子的地方）
    if (!high && !tower && big[0]) { const r = big[0], mid = Math.round((r[0] + r[1]) / 2); GANG.safe = safe(K, mid - 30, floorY + 10); loot(px, mid + 10, floorY + 10); }
    if (!high && !tower && big[1] && big[1][1] - big[1][0] >= 60) loot(px, Math.round((big[1][0] + big[1][1]) / 2) - 20, floorY + 10);
    // 大門：鐵捲門
    if (door != null) { const dx = door - 11, dy = floorY - 42; px(dx - 2, dy - 2, 26, 44, GG.st0); for (let i = 0; i < 40; i += 2) px(dx, dy + i, 22, 1, i % 4 ? GG.st1 : GG.st2); px(dx + 9, dy + 34, 4, 2, GG.br0); }
    // 每個位子：木箱凳；同一排兩個位子中間：木桶
    const rows = {}; seats.forEach(s => (rows[s[1]] = rows[s[1]] || []).push(s[0]));
    Object.keys(rows).sort((a, b) => a - b).forEach(y => { const xs = rows[y].sort((a, b) => a - b); xs.forEach(sx => crate(px, sx - 12, +y - 6, 24, 10)); xs.forEach((sx, i) => { const nx = xs[i + 1]; if (nx && nx - sx <= 84) barrel(px, Math.round((sx + nx) / 2), +y + 4, i); }); });
    // 燈泡：每兩個位子上面吊一顆（會晃，在 overlay 畫）
    for (let k = 0, n = Math.max(2, Math.round(W / 110)); k < n; k++) GANG.lamps.push(Math.round((k + .5) * W / n));
    // 地上的腳印（一路走到金庫）
    for (let i = 0; i < 9; i++) { const fx = 30 + i * Math.round((W - 60) / 9), fy = H - 18 - (i % 2) * 3; px(fx, fy, 2, 3, '#0e1018'); px(fx, fy - 1, 1, 1, '#0e1018'); }
    px(0, H - 3, W, 3, '#07080c');
    x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(150,160,196)'; x.fillRect(0, 0, W, H); x.restore();   // 整間壓暗偏藍（角色畫在上面，不會跟著變暗）
  }
  // ===== 物流倉儲（2026-12-04 使用者：幫物流也設計風格；先畫樣張，只在試玩版）：夜班倉庫 =====
  // 浪板牆、高架貨架（藍立柱、橘橫樑、紙箱、棧板）、捲門月台（黃黑斜紋框、號碼、紅綠燈）、「出貨區」燈箱、黃色走道線；
  // 空地放堆高機和輸送帶（箱子在 overlay 上跑），每個位子靠著一疊紙箱坐、兩位子中間一張打包台（膠帶台、掃碼槍）；
  // 二十七樓：落地窗夜景＋空拍機送貨；自己的大樓：一樓是卸貨月台（倒車進來的貨車）、中間自動分揀線、右邊貨架＋堆高機
  const LG = { w0: '#8e9aa8', w1: '#c3ccd6', w2: '#d6dde5', rib: '#a7b2be', cn0: '#a9adb3', cn1: '#b7bbc1', cn2: '#c6cacf', ln: '#e8b628', ln0: '#8a6a14', bl: '#2f5f9e', bl2: '#4a7fc0', or: '#e8741c', or2: '#f59a4a',
    kr0: '#7a5630', kr1: '#a87a48', kr2: '#c99a62', tp: '#d8c08a', wd: '#7a5a32', wd2: '#9a7642', st0: '#5a6370', st1: '#7a8490', st2: '#a8b2be', yl: '#f2c230', bk: '#15171a', red: '#d9432f', grn: '#3fbf6a', wh: '#e8e6e0' };
  let LOGI = {};
  function box(px, x0, y0, w, h, k) { px(x0, y0, w, h, k % 3 === 1 ? LG.kr2 : k % 3 === 2 ? LG.kr0 : LG.kr1); px(x0, y0, w, 1, LG.kr2); px(x0 + w - 1, y0, 1, h, LG.kr0); px(x0 + Math.floor(w / 2) - 1, y0, 2, h, LG.tp);
    if (w >= 8 && h >= 6) { px(x0 + 1, y0 + h - 4, 4, 3, LG.wh); px(x0 + 2, y0 + h - 3, 2, 1, '#333'); } }
  function pallet(px, x0, y0, w) { px(x0, y0, w, 2, LG.wd2); px(x0, y0 + 2, 2, 2, LG.wd); px(x0 + Math.floor(w / 2) - 1, y0 + 2, 2, 2, LG.wd); px(x0 + w - 2, y0 + 2, 2, 2, LG.wd); px(x0, y0 + 4, w, 1, LG.wd); }
  function rack(px, x0, top, w, fy) {   // 高架貨架：藍立柱、橘橫樑、每層一個棧板＋紙箱
    const lv = 3, lh = Math.floor((fy - top) / lv);
    for (let i = 0; i <= Math.floor(w / 34); i++) { const ux = x0 + Math.min(i * 34, w - 3); px(ux, top, 3, fy - top, LG.bl); px(ux, top, 1, fy - top, LG.bl2); for (let y = top + 3; y < fy; y += 6) px(ux + 1, y, 1, 2, '#1a3a66'); }
    for (let l = 1; l <= lv; l++) { const by = top + l * lh - 3; px(x0, by, w, 3, LG.or); px(x0, by, w, 1, LG.or2);
      for (let bx = x0 + 4, k = l; bx < x0 + w - 12; bx += 34, k++) { pallet(px, bx, by - 5, 26); const bh = Math.min(lh - 10, 8 + (k * 5) % 9); box(px, bx + 1, by - 5 - bh, 12, bh, k); box(px, bx + 13, by - 5 - Math.max(6, bh - 4), 12, Math.max(6, bh - 4), k + 1); } }
  }
  function dock(K, x0, fy, n) {   // 捲門月台：黃黑斜紋框、捲門、上面號碼和燈
    const { px, text } = K, w = 40, h = 46, y0 = fy - h;
    for (let i = 0; i < w + 8; i++) for (let j = 0; j < 4; j++) px(x0 - 4 + i, y0 - 4 + j, 1, 1, ((i + j) >> 2) % 2 ? LG.yl : LG.bk);
    for (let j = 0; j < h; j++) for (let i = 0; i < 4; i++) { px(x0 - 4 + i, y0 + j, 1, 1, ((i + j) >> 2) % 2 ? LG.yl : LG.bk); px(x0 + w + i, y0 + j, 1, 1, ((i + j) >> 2) % 2 ? LG.yl : LG.bk); }
    px(x0, y0, w, h, LG.st1); for (let j = 0; j < h; j += 3) { px(x0, y0 + j, w, 1, LG.st2); px(x0, y0 + j + 2, w, 1, LG.st0); }
    px(x0 + w / 2 - 4, y0 + h - 5, 8, 2, LG.bk); px(x0 - 6, fy - 2, w + 12, 4, LG.st0); px(x0 - 6, fy - 2, w + 12, 1, LG.yl);
    px(x0 + w / 2 - 7, y0 - 15, 14, 9, LG.bk); text(String(n), x0 + w / 2, y0 - 15, 8, LG.yl);
    return [x0 + w + 8, y0 - 10];
  }
  function forklift(px, x0, fy) {   // 堆高機（叉著一棧板紙箱）
    px(x0 + 14, fy - 18, 22, 12, LG.yl); px(x0 + 14, fy - 18, 22, 1, '#ffe27a'); px(x0 + 22, fy - 32, 2, 14, LG.bk); px(x0 + 34, fy - 32, 2, 14, LG.bk); px(x0 + 22, fy - 33, 14, 2, LG.bk); px(x0 + 26, fy - 26, 8, 7, '#2a3a4a');
    px(x0 + 10, fy - 36, 3, 34, LG.bk); px(x0 + 12, fy - 36, 1, 34, '#3a3d42'); px(x0, fy - 6, 13, 2, '#9aa4b0');
    pallet(px, x0, fy - 11, 12); box(px, x0, fy - 25, 12, 14, 1);
    [x0 + 18, x0 + 32].forEach(wx => { px(wx - 3, fy - 6, 7, 6, LG.bk); px(wx - 1, fy - 4, 3, 2, '#6a7480'); });
    px(x0 + 30, fy - 37, 3, 2, LG.or);   // 頂燈（overlay 讓它閃）
    return [x0 + 31, fy - 36];
  }
  function conveyor(px, x0, w, fy) {   // 輸送帶（箱子在 overlay 上面跑）
    const y = fy - 10; px(x0, y, w, 4, LG.st1); px(x0, y, w, 1, LG.st2); for (let i = 0; i < w; i += 4) px(x0 + i, y + 2, 2, 1, LG.st0);
    for (let i = 4; i < w; i += 24) { px(x0 + i, y + 4, 2, 6, LG.st0); } px(x0, y + 9, w, 1, LG.st0);
    px(x0 - 4, y - 6, 6, 16, LG.st0); px(x0 + w - 2, y - 6, 6, 16, LG.st0); px(x0 + w - 1, y - 4, 3, 2, LG.grn);
    return [x0, y, w];
  }
  function packTable(px, cx, sy, k) {   // 打包台：膠帶台、掃碼槍、一個小紙箱
    const w = 18, x0 = cx - 9, ty = sy - 1; px(x0, ty, w, 2, LG.st2); px(x0, ty + 2, w, 1, LG.st0); px(x0 + 1, ty + 3, 2, 8, LG.st0); px(x0 + w - 3, ty + 3, 2, 8, LG.st0);
    if (k % 2) { px(x0 + 2, ty - 4, 7, 4, LG.tp); px(x0 + 3, ty - 5, 5, 1, LG.or); px(x0 + 11, ty - 3, 5, 3, LG.bk); px(x0 + 15, ty - 4, 1, 1, LG.red); }
    else { box(px, x0 + 2, ty - 7, 9, 7, k); px(x0 + 12, ty - 4, 4, 2, '#2a2e33'); px(x0 + 12, ty - 2, 1, 2, '#2a2e33'); px(x0 + 15, ty - 4, 1, 1, LG.red); }
  }
  function seatBoxes(px, cx, sy, k) {   // 位子：坐在棧板上、背後一疊紙箱
    pallet(px, cx - 14, sy - 1, 28); box(px, cx - 13, sy - 20, 13, 10, k); box(px, cx, sy - 18, 13, 8, k + 1); box(px, cx - 10, sy - 30, 12, 10, k + 2);
  }
  function truck(K, x0, fy, label) {   // 倒車進月台的貨車（側面，車頭朝左）
    const { px, text } = K; px(x0 + 30, fy - 46, 96, 38, LG.wh); px(x0 + 30, fy - 46, 96, 1, '#ffffff'); px(x0 + 30, fy - 9, 96, 2, '#9aa4b0'); px(x0 + 30, fy - 30, 96, 6, LG.or); text(label, x0 + 78, fy - 43, 10, '#2a2e33');
    px(x0, fy - 32, 30, 24, LG.or); px(x0 + 4, fy - 30, 16, 10, '#2a3a4a'); px(x0 + 5, fy - 29, 5, 3, 'rgba(255,255,255,.35)'); px(x0, fy - 12, 32, 4, '#3a3d42'); px(x0 - 2, fy - 14, 3, 3, LG.yl);
    [x0 + 12, x0 + 62, x0 + 110].forEach(wx => { px(wx - 6, fy - 9, 13, 11, LG.bk); px(wx - 2, fy - 6, 5, 5, '#6a7480'); });
    return [x0 - 1, fy - 13];
  }
  function worldMap(px, x0, y0, w, h) {   // 世界地圖：淺藍底、幾塊陸地、紅圖釘（港口、機場）
    px(x0 - 1, y0 - 1, w + 2, h + 2, LG.st0); px(x0, y0, w, h, '#cfe3f2');
    [[.08, .2, .22, .35], [.12, .55, .12, .3], [.42, .15, .2, .3], [.45, .48, .12, .35], [.62, .12, .3, .35], [.8, .62, .12, .2]].forEach(([a, b, c, d]) => px(x0 + Math.round(w * a), y0 + Math.round(h * b), Math.round(w * c), Math.round(h * d), '#9cc28a'));
    [[.18, .3], [.5, .25], [.72, .3], [.85, .7]].forEach(([a, b]) => { px(x0 + Math.round(w * a), y0 + Math.round(h * b), 2, 2, LG.red); px(x0 + Math.round(w * a), y0 + Math.round(h * b) + 2, 1, 2, '#6a1a10'); });
    px(x0 + Math.round(w * .18) + 1, y0 + Math.round(h * .3) + 1, Math.round(w * .32), 1, 'rgba(217,67,47,.6)'); px(x0 + Math.round(w * .5) + 1, y0 + Math.round(h * .25) + 1, Math.round(w * .22), 1, 'rgba(217,67,47,.6)');
  }
  function palletJack(px, x0, fy) {   // 油壓拖板車：橘色把手、兩根叉子
    px(x0, fy - 4, 22, 2, LG.st1); px(x0, fy - 2, 22, 1, LG.st0); px(x0 + 22, fy - 8, 4, 6, LG.or); for (let i = 0; i < 10; i++) px(x0 + 24 + (i >> 1), fy - 9 - i, 2, 1, LG.or); px(x0 + 28, fy - 20, 5, 2, LG.bk);
    px(x0 + 2, fy - 1, 3, 2, LG.bk); px(x0 + 17, fy - 1, 3, 2, LG.bk); px(x0 + 23, fy - 2, 3, 3, LG.bk);
  }
  function container20(K, x0, fy, col, open, label) {   // 二十呎貨櫃：直條瓦楞紋、右邊門上兩根鎖桿；open＝半開、看得到裡面的紙箱
    const { px, text } = K, w = 60, h = 28, y0 = fy - h; px(x0, y0, w, h, col); px(x0, y0, w, 2, 'rgba(255,255,255,.25)'); px(x0, y0 + h - 2, w, 2, 'rgba(0,0,0,.3)');
    for (let i = 3; i < w; i += 3) px(x0 + i, y0 + 2, 1, h - 4, 'rgba(0,0,0,.18)');
    const dx = x0 + w - 16; px(dx, y0 + 2, 1, h - 4, 'rgba(0,0,0,.4)'); px(dx + 5, y0 + 3, 1, h - 6, '#c8ccd2'); px(dx + 10, y0 + 3, 1, h - 6, '#c8ccd2');
    if (open) { px(dx + 1, y0 + 2, 14, h - 4, '#2a2018'); box(px, dx + 2, y0 + h - 12, 8, 10, 1); box(px, dx + 6, y0 + h - 20, 8, 8, 2); px(x0 + w, y0 + 1, 5, h - 2, col); px(x0 + w + 1, y0 + 3, 1, h - 6, '#c8ccd2'); }
    if (label) text(label, x0 + 22, y0 + 9, 9, '#ffffff', null, 38);
  }
  function uld(px, x0, fy) {   // 航空貨櫃（ULD）：銀灰色、一側斜角切掉
    const w = 30, h = 22, y0 = fy - h; for (let j = 0; j < h; j++) { const cut = Math.max(0, 8 - j); px(x0 + cut, y0 + j, w - cut, 1, j % 4 === 0 ? '#c8ced6' : '#b0b8c2'); }
    for (let i = 10; i < w; i += 5) px(x0 + i, y0 + 1, 1, h - 2, '#98a0aa'); px(x0, fy - 1, w, 2, LG.st0); px(x0 + 16, y0 + 8, 10, 8, '#e8e6e0'); px(x0 + 17, y0 + 10, 8, 1, '#333'); px(x0 + 17, y0 + 12, 5, 1, '#333');
  }
  function airPallet(px, x0, fy) {   // 空運集貨盤：鋁板上堆貨、罩綠色網子
    px(x0, fy - 3, 52, 3, '#c8ced6'); px(x0, fy - 3, 52, 1, '#e8eef4'); box(px, x0 + 3, fy - 17, 14, 14, 0); box(px, x0 + 18, fy - 21, 16, 18, 1); box(px, x0 + 35, fy - 15, 14, 12, 2); box(px, x0 + 10, fy - 29, 14, 12, 2); box(px, x0 + 26, fy - 31, 12, 10, 0);
    for (let i = -30; i < 52; i += 6) for (let j = 0; j < 30; j++) { const a = x0 + i + j, b = x0 + i + 30 - j; if (a >= x0 + 2 && a < x0 + 50) px(a, fy - 3 - j, 1, 1, 'rgba(40,140,70,.85)'); if (b >= x0 + 2 && b < x0 + 50) px(b, fy - 3 - j, 1, 1, 'rgba(40,140,70,.85)'); }
  }
  function customs(px, x0, fy) {   // 海關查驗台：不鏽鋼桌、打開的箱子、放大鏡
    px(x0, fy - 12, 44, 3, LG.st2); px(x0, fy - 9, 44, 1, LG.st0); px(x0 + 2, fy - 9, 2, 9, LG.st0); px(x0 + 40, fy - 9, 2, 9, LG.st0);
    box(px, x0 + 6, fy - 22, 14, 10, 1); px(x0 + 6, fy - 24, 14, 2, LG.kr2); px(x0 + 26, fy - 18, 5, 5, '#2a2e33'); px(x0 + 27, fy - 17, 3, 3, '#cfe3f2'); px(x0 + 31, fy - 14, 4, 2, '#2a2e33');
  }
  function smallTruck(K, x0, fy) {   // 3.5 噸小貨車：白車頭、藍色貨斗（車頭朝右）
    const { px } = K; px(x0, fy - 30, 50, 22, '#3a6fb0'); px(x0, fy - 30, 50, 1, '#5a8fd0'); for (let i = 6; i < 50; i += 8) px(x0 + i, fy - 28, 1, 18, '#2a5a94');
    px(x0 + 50, fy - 24, 18, 16, '#e8e6e0'); px(x0 + 56, fy - 22, 10, 7, '#2a3a4a'); px(x0 + 57, fy - 21, 3, 2, 'rgba(255,255,255,.4)'); px(x0, fy - 9, 70, 3, '#3a3d42'); px(x0 + 67, fy - 12, 3, 2, LG.yl);
    [x0 + 12, x0 + 58].forEach(wx => { px(wx - 5, fy - 7, 11, 9, LG.bk); px(wx - 2, fy - 4, 5, 4, '#6a7480'); });
    return [x0 + 68, fy - 11];
  }
  function tractor(K, x0, fy, label) {   // 曳引車拖四十呎貨櫃（車頭朝左），櫃子側面印公司名字
    const { px, text } = K; px(x0 + 30, fy - 46, 150, 36, '#c9542e'); for (let i = 3; i < 150; i += 3) px(x0 + 30 + i, fy - 44, 1, 32, 'rgba(0,0,0,.16)'); px(x0 + 30, fy - 46, 150, 2, 'rgba(255,255,255,.25)');
    px(x0 + 70, fy - 38, 72, 16, 'rgba(255,255,255,.85)'); text(label, x0 + 106, fy - 37, 11, '#7a2a14', null, 68);
    px(x0 + 30, fy - 10, 150, 3, '#3a3d42'); px(x0, fy - 36, 30, 28, '#2f5f9e'); px(x0 + 3, fy - 33, 16, 11, '#2a3a4a'); px(x0 + 4, fy - 32, 5, 3, 'rgba(255,255,255,.35)'); px(x0, fy - 10, 32, 3, '#3a3d42'); px(x0 - 2, fy - 13, 3, 3, LG.yl); px(x0 + 24, fy - 44, 3, 10, '#9aa4b0');
    [x0 + 12, x0 + 44, x0 + 140, x0 + 160].forEach(wx => { px(wx - 6, fy - 8, 13, 10, LG.bk); px(wx - 2, fy - 5, 5, 4, '#6a7480'); });
    return [x0 - 1, fy - 12];
  }
  function portView(px, r) {   // 窗外遠景：港口的岸橋吊車（紅白「ㄇ」形）和一艘疊滿貨櫃的貨輪，畫在窗戶下緣
    const [x0, y0, w, h] = r, by = y0 + h - 4, cx = x0 + Math.round(w * .62);
    if (w < 120) return;
    px(x0, by, w, 4, '#7d8aa0');   // 港邊的水
    const sx = x0 + Math.round(w * .5); px(sx, by - 6, 60, 6, '#2a3a5a'); px(sx + 52, by - 10, 8, 4, '#e8e6e0'); const cs = ['#c9542e', '#2f6fae', '#e0b84a', '#3f9a5a', '#e8e6e0'];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) px(sx + 4 + i * 5, by - 9 - j * 3, 4, 3, cs[(i * 3 + j) % 5]);
    [cx + 34, cx + 52].forEach(gx => { if (gx + 12 > x0 + w) return; for (let j = 0; j < 22; j++) { const c = (j >> 2) % 2 ? '#d9432f' : '#f4f2ec'; px(gx, by - j, 1, 1, c); px(gx + 10, by - j, 1, 1, c); } px(gx - 8, by - 22, 26, 2, '#d9432f'); px(gx - 8, by - 23, 26, 1, '#f4f2ec'); px(gx + 4, by - 20, 2, 4, '#2a2e33'); });
  }
  function paintLogi(cv, seats, door, L, name) {
    const K = kit(cv), { x, px, text } = K, W = cv.width, H = cv.height;
    const sMin = seats.length ? Math.min(...seats.map(s => s[1])) : 150, floorY = sMin - 28;
    // 浪板牆＋鋼樑
    for (let yy = 0; yy < floorY; yy++) px(0, yy, W, 1, yy < 8 ? LG.w0 : LG.w1);
    for (let xx = 0; xx < W; xx += 4) { px(xx, 8, 1, floorY - 22, LG.rib); px(xx + 2, 8, 1, floorY - 22, LG.w2); }
    px(0, 0, W, 6, '#e8eef4'); for (let i = 0; i < W; i += 60) { px(i + 10, 1, 36, 4, '#bfe0f6'); px(i + 10, 1, 36, 1, '#ffffff'); } for (let i = 0; i < W; i += 30) { px(i, 0, 2, 7, LG.st0); } px(0, 6, W, 1, LG.st0);   // 屋頂天窗
    px(0, floorY - 14, W, 14, LG.cn1); px(0, floorY - 14, W, 1, LG.cn2); for (let i = 0; i < W; i += 46) px(i, floorY - 13, 1, 13, LG.cn0);
    // 水泥地：拋光、黃色走道線、箭頭
    for (let yy = floorY; yy < H; yy++) px(0, yy, W, 1, (yy - floorY) % 2 ? LG.cn0 : LG.cn1);
    for (let i = 0; i < W * 2; i++) { const a = (i * 53) % W, b = floorY + 3 + (i * 29) % (H - floorY - 6); if (i % 7 === 0) px(a, b, 3, 1, LG.cn2); }
    px(0, floorY + 2, W, 1, LG.ln); px(0, H - 14, W, 2, LG.ln); for (let i = 20; i < W; i += 90) { px(i, H - 22, 8, 2, LG.ln); px(i + 6, H - 24, 2, 6, LG.ln); px(i + 8, H - 23, 1, 4, LG.ln); }
    const free = []; let run = null; for (let xx = 0; xx < W; xx++) { const ok = !seats.some(([sx]) => Math.abs(sx - xx) < 30) && Math.abs(xx - (door ?? -99)) > 18; if (ok && !run) run = [xx, xx]; if (ok) run[1] = xx; if (!ok && run) { free.push(run); run = null; } } if (run) free.push(run);
    const big = free.filter(r => r[1] - r[0] >= 56).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    const seatMid = seats.length ? (Math.min(...seats.map(s => s[0])) + Math.max(...seats.map(s => s[0]))) / 2 : W / 2;
    LOGI = { lamps: [], belts: [], beacons: [], docks: [], sky: null, drone: null, plane: null, hwy: [], floorY, W };
    const high = L === 3, tower = L === 4;
    const rx = (door ?? 0) + 22;
    // 路、海、空都要有（2026-12-04 使用者：希望有路、海、空的；擺設和標示照物流專家的建議）
    const sign = (cx, y, t, w) => { w = w || Math.max(30, t.length * 10 + 8); px(cx - w / 2 - 1, y - 1, w + 2, 13, LG.bk); px(cx - w / 2, y, w, 11, LG.yl); text(t, cx, y + 1, 9, LG.bk, null, w - 4); };
    if (tower) {   // 大樓：一樓大廳分三段——左邊陸運（月台、曳引車拖四十呎貨櫃）、中間海運（海關查驗台、待通關貨櫃）、右邊空運（集貨盤罩綠網、航空貨櫃）；辦公區上面是落地窗
      LOGI.sky = TOWER.wins.map(([a, b], k) => skyline(px, a, 10, b - a, floorY - 30, [LG.st0, LG.st1], 17 + k * 4, true)); LOGI.sky.forEach(sk => portView(px, sk.r)); LOGI.plane = TOWER.wins[1]; LOGI.hwy = TOWER.wins.map(([a, b]) => [a, b, floorY - 22]);
      px(240, 0, 8, floorY, LG.st0); px(240, 0, 1, floorY, LG.st2);
      LOGI.docks.push(dock(K, 160, floorY, 3)); sign(180, 8, '月台 3'); sign(60, 8, '限高 3.8M', 64);
      LOGI.beacons.push(tractor(K, 22, floorY + 36, (name || '').trim() || '物流'));
      const [m0, m1] = TOWER.mid, mm = Math.round((m0 + m1) / 2); container20(K, m0 + 6, floorY + 10, '#2f6fae', false, '待通關'); customs(px, m1 - 50, floorY + 14); sign(mm, 8, '貨櫃場', 50);
      const r0 = TOWER.right[0]; airPallet(px, r0 + 8, floorY + 16); uld(px, r0 + 66, floorY + 14); sign(Math.round((r0 + W) / 2), 8, '空運集貨', 54); palletJack(px, r0 + 100, floorY + 30);
    } else if (high) {   // 二十七樓：窗外看得到港口（岸橋吊車、貨輪）、高架橋上的貨櫃車、偶爾一架貨機飛過；室內一只航空貨櫃
      rack(px, rx, 14, 70, floorY - 2);
      const wx0 = rx + 82, wx1 = W - 8; LOGI.sky = [skyline(px, wx0, 10, wx1 - wx0, floorY - 30, [LG.st0, LG.st1], 13, true)]; portView(px, LOGI.sky[0].r); LOGI.drone = [wx0, wx1]; LOGI.plane = [wx0, wx1]; LOGI.hwy = [[wx0, wx1, floorY - 22]];
      const st = big[0]; if (st) { const bw = Math.min(90, st[1] - st[0] - 76); if (bw > 30) LOGI.belts.push(conveyor(px, st[0] + 6, bw, floorY + 12)); uld(px, st[1] - 62, floorY + 14); sign(st[1] - 46, floorY - 26, '空運集貨', 54); }
    } else {
      const rw = Math.min(96, Math.max(60, Math.round(W * .22))); rack(px, rx, 12, rw, floorY - 2);
      if (L === 0) { worldMap(px, Math.round(seatMid + 30), 12, 64, 36); }   // 車庫：牆上一張世界地圖，紅圖釘標港口和機場（以後要做路海空）
      else { const dx0 = Math.round(seatMid + 16); LOGI.docks.push(dock(K, dx0, floorY, 1)); const two = L >= 2 && dx0 + 104 < W - 10; if (two) LOGI.docks.push(dock(K, dx0 + 58, floorY, 2));
        sign(dx0 + (two ? 49 : 20), 8, '出貨區', 44); if (L >= 2 && dx0 + 170 < W) sign(dx0 + 140, 8, '退貨區', 44); }
      const st = big[0]; if (st) { const w = st[1] - st[0];
        if (L === 0) { palletJack(px, st[0] + 10, floorY + 30); pallet(px, st[0] + 34, floorY + 20, 28); box(px, st[0] + 35, floorY + 8, 13, 12, 0); box(px, st[0] + 48, floorY + 10, 13, 10, 1); }
        else if (L === 1) { LOGI.beacons.push(smallTruck(K, st[0] + 4, floorY + 34)); }
        else if (w >= 120) { container20(K, st[0] + 4, floorY + 10, '#b5402e', true); LOGI.beacons.push(forklift(px, st[1] - 48, floorY + 30)); }
        else LOGI.beacons.push(forklift(px, Math.round((st[0] + st[1]) / 2) - 20, floorY + 30)); }
      if (big[1]) { const m = Math.round((big[1][0] + big[1][1]) / 2); pallet(px, m - 14, floorY + 20, 28); box(px, m - 13, floorY + 8, 13, 12, 0); box(px, m, floorY + 10, 13, 10, 1); box(px, m - 8, floorY - 1, 13, 9, 2); }
    }
    // 大門：鐵捲門（小）
    if (door != null) { const ddx = door - 10, ddy = floorY - 40; px(ddx - 2, ddy - 2, 24, 42, LG.st0); for (let i = 0; i < 38; i += 2) px(ddx, ddy + i, 20, 1, i % 4 ? LG.st1 : LG.st2); px(ddx + 8, ddy + 30, 4, 2, LG.bk); }
    // 位子：棧板＋紙箱；兩位子中間：打包台
    const rows = {}; seats.forEach(s => (rows[s[1]] = rows[s[1]] || []).push(s[0]));
    Object.keys(rows).sort((a, b) => a - b).forEach(y => { const xs = rows[y].sort((a, b) => a - b); xs.forEach((sx, i) => seatBoxes(px, sx, +y, i)); xs.forEach((sx, i) => { const nx = xs[i + 1]; if (nx && nx - sx <= 84) packTable(px, Math.round((sx + nx) / 2), +y + 4, i); }); });
    // 高天井燈（overlay 打光）
    for (let k = 0, n = Math.max(2, Math.round(W / 100)); k < n; k++) { const lx = Math.round((k + .5) * W / n); px(lx, 6, 1, 6, LG.st0); px(lx - 5, 12, 11, 3, LG.st1); px(lx - 3, 15, 7, 1, '#ffe8b0'); LOGI.lamps.push(lx); }
    px(0, H - 3, W, 3, '#7a8088');
    x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(236,238,242)'; x.fillRect(0, 0, W, H); x.restore();   // 白天：只壓一點點
    LOGI.sun = [];
    for (let i = 0; i < W; i += 60) LOGI.sun.push(i + 28);
  }
  function overlayLogi(x, cv, T) {
    const glow = (cx, cy, r, a, c) => { const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
    skyFx(x, LOGI.sky, T);
    LOGI.belts.forEach(([bx, by, bw], k) => { for (let i = 0; i < 4; i++) { const p = ((T * 14 + i * bw / 4 + k * 30) % bw); const px0 = Math.round(bx + p); if (px0 + 9 > bx + bw) continue; x.fillStyle = i % 2 ? '#a87a48' : '#c99a62'; x.fillRect(px0, by - 7, 9, 7); x.fillStyle = '#d8c08a'; x.fillRect(px0 + 4, by - 7, 1, 7); x.fillStyle = '#e8e6e0'; x.fillRect(px0 + 1, by - 3, 3, 2); } });
    if (LOGI.plane) { const [a, b] = LOGI.plane, span = b - a + 60, t = (T * 9) % (span * 1.6);   // 貨機從窗外飛過（機身白、沒有一排窗、尾巴紅燈閃）
      if (t < span) { const px0 = Math.round(b + 20 - t), py = 16 + Math.round(Math.sin(T * .5) * 2); x.save(); x.beginPath(); x.rect(a, 10, b - a, 40); x.clip();
        x.fillStyle = '#f4f6f8'; x.fillRect(px0, py, 22, 4); x.fillRect(px0 - 2, py + 1, 2, 2); x.fillStyle = '#c8ced6'; x.fillRect(px0 + 8, py + 4, 8, 2); x.fillRect(px0 + 10, py - 2, 5, 2); x.fillRect(px0 + 18, py - 4, 4, 4);
        x.fillStyle = Math.floor(T * 3) % 2 ? '#ff4a3a' : '#f4f6f8'; x.fillRect(px0 + 21, py - 4, 1, 1); x.restore(); } }
    if (LOGI.drone) { const [a, b] = LOGI.drone, dx = Math.round(a + ((T * 18) % (b - a + 40)) - 20), dy = 22 + Math.round(Math.sin(T * 3) * 3);   // 空拍機送貨，從窗外飛過
      if (dx > a && dx < b - 10) { x.fillStyle = '#2a2e33'; x.fillRect(dx, dy, 10, 2); x.fillRect(dx - 2, dy - 1, 4, 1); x.fillRect(dx + 8, dy - 1, 4, 1); x.fillStyle = '#c99a62'; x.fillRect(dx + 3, dy + 3, 5, 4); x.fillStyle = Math.floor(T * 4) % 2 ? '#ff5a4a' : '#3fbf6a'; x.fillRect(dx + 4, dy + 1, 2, 1); } }
    x.save(); x.globalCompositeOperation = 'lighter';
    (LOGI.sun || []).forEach((sx, k) => { const a = .07 + .015 * Math.sin(T * .8 + k); x.fillStyle = `rgba(255,250,225,${a.toFixed(3)})`; x.beginPath(); x.moveTo(sx - 18, 6); x.lineTo(sx + 18, 6); x.lineTo(sx + 34, LOGI.floorY + 50); x.lineTo(sx - 2, LOGI.floorY + 50); x.fill(); });   // 天窗照下來的光
    LOGI.lamps.forEach((lx, k) => glow(lx, 16, 26, .12, '255,236,190'));
    LOGI.beacons.forEach(([bx, by], k) => { if (Math.floor(T * 2.5 + k) % 2) glow(bx, by, 14, .55, '255,150,40'); });   // 堆高機、貨車的警示燈
    LOGI.docks.forEach(([dx, dy], k) => { const on = (T + k * 3) % 8 < 4; glow(dx, dy, 8, .6, on ? '80,255,120' : '255,70,60'); x.fillStyle = on ? '#3fbf6a' : '#d9432f'; x.fillRect(dx - 1, dy - 1, 3, 3); });   // 月台燈：綠＝可以靠、紅＝裝貨中
    x.restore();
  }
  // ===== 地下錢莊・教室版（2026-12-05 使用者：想改地下錢莊風格——教室當背景、黑板寫「不良一族」、要有球棍）=====
  // 晚上的教室（夜間部）：上半米白牆、下半淺綠護牆板、磨石子地；正中間大黑板（粉筆寫「不良一族」、板擦和粉筆）、
  // 公布欄、後面置物櫃、靠牆和桶子裡的球棍；每個位子一張學生椅、兩位子中間一張課桌（課本、球棍、塗鴉）；
  // 天花板吊扇會轉、日光燈；二十七樓窗外夜景；自己的大樓一樓是鞋櫃和獎盃櫃
  const CR = { cl: '#dcd6e6', w0: '#cdc6da', w1: '#bdb4cc', gn0: '#3f7a78', gn1: '#4f8f8a', gn2: '#2f6060', tz0: '#b8bcb4', tz1: '#c6cac0', tzs: ['#9aa098', '#d8dcd2', '#8a9088', '#a8ac9e'],
    bd: '#2e4a3a', bd2: '#3a5a48', bdf: '#a9aeb2', chalk: '#f2f2ea', wd0: '#7a5a36', wd1: '#a07a48', wd2: '#c49a62', mt: '#8a9096', mt2: '#b8bec4', bat: '#c9a06a', bat0: '#8a6a3a', red: '#c8402e' };
  function bat(px, x0, y0, len, metal, lean) {   // 球棍：握把細、越上面越粗；lean＝往右斜幾格
    for (let i = 0; i < len; i++) { const t = i / len, w = t < .3 ? 2 : t < .55 ? 3 : 4, xx = x0 + Math.round(lean * (1 - t)); px(xx, y0 + len - i, w, 1, metal ? (i % 5 ? CR.mt2 : CR.mt) : (i % 6 ? CR.bat : CR.bat0)); px(xx + w - 1, y0 + len - i, 1, 1, metal ? CR.mt : CR.bat0); if (t > .6) px(xx, y0 + len - i, 1, 1, metal ? '#e8eef2' : '#e8c890'); }
    px(x0 + lean - 1, y0 + len, 3, 2, metal ? '#2a2e33' : '#3a2a18');   // 握把尾端
    if (!metal) px(x0 + Math.round(lean * .25) + 1, y0 + Math.round(len * .2), 1, 3, '#e8c890');
  }
  function crossedBats(px, cx, cy) {   // 牆上交叉掛的兩支球棍（像獎盃那樣掛著）
    for (let i = 0; i < 34; i++) { const t = i / 34, w = t < .3 ? 2 : t < .55 ? 3 : 4; px(cx - 17 + i, cy + 17 - i, w, w, i % 6 ? CR.bat : CR.bat0); px(cx + 17 - i, cy + 17 - i, w, w, i % 5 ? CR.mt2 : CR.mt); }
    px(cx - 2, cy - 2, 6, 6, CR.red); px(cx - 1, cy - 1, 4, 4, '#e8604a');   // 綁在中間的紅布
  }
  function chair(px, cx, sy) {   // 學生椅：木頭椅背、鐵腳
    px(cx - 10, sy - 18, 20, 9, CR.wd1); px(cx - 10, sy - 18, 20, 1, CR.wd2); px(cx - 9, sy - 9, 1, 8, CR.mt); px(cx + 8, sy - 9, 1, 8, CR.mt);
    px(cx - 11, sy - 2, 22, 3, CR.wd1); px(cx - 11, sy - 2, 22, 1, CR.wd2); px(cx - 10, sy + 1, 1, 6, CR.mt); px(cx + 9, sy + 1, 1, 6, CR.mt);
  }
  function desk(px, cx, sy, k) {   // 課桌：木頭桌面、鐵架、抽屜；上面放課本或一支球棍，桌面有塗鴉
    const w = 22, x0 = cx - 11, ty = sy - 2; px(x0, ty, w, 3, CR.wd1); px(x0, ty, w, 1, CR.wd2); px(x0 + 2, ty + 3, w - 4, 4, '#5a6066'); px(x0 + 1, ty + 7, 1, 7, CR.mt); px(x0 + w - 2, ty + 7, 1, 7, CR.mt);
    px(x0 + 4, ty + 1, 5, 1, '#3a2a18');   // 刻在桌上的字
    if (k % 3 === 0) { px(x0 + 1, ty - 1, 20, 1, CR.bat); px(x0 + 15, ty - 2, 5, 2, CR.bat); px(x0 + 1, ty - 1, 3, 1, '#3a2a18'); }   // 橫放在桌上的球棍
    else if (k % 3 === 1) { px(x0 + 2, ty - 3, 11, 3, '#efe6c8'); px(x0 + 3, ty - 4, 11, 1, '#efe6c8'); px(x0 + 3, ty - 2, 7, 1, 'rgba(60,40,20,.5)'); px(x0 + 10, ty - 3, 3, 2, CR.red); px(x0 + 15, ty - 6, 5, 6, '#3a6fb0'); px(x0 + 15, ty - 6, 5, 1, '#5a8fd0'); }   // 借據（蓋了紅印）、課本
    else { px(x0 + 2, ty - 4, 10, 4, CR.wd0); px(x0 + 3, ty - 3, 8, 2, '#1e2a20'); for (let i = 0; i < 4; i++) px(x0 + 4 + i * 2, ty - 3 + (i % 2), 1, 1, '#e8d6a8'); for (let j = 0; j < 3; j++) px(x0 + 14, ty - 2 - j * 2, 5, 2, j % 2 ? '#c99a3e' : '#e0b84a'); }   // 小算盤、一疊銅板
  }
  function chalkboard(K, cx, y0, w, h) {   // 大黑板：鋁框、深綠板、粉筆寫「不良一族」、粉筆槽（粉筆、板擦）
    const { px, x } = K, x0 = Math.round(cx - w / 2);
    px(x0 - 3, y0 - 3, w + 6, h + 6, CR.bdf); px(x0 - 2, y0 - 2, w + 4, h + 4, '#8a9096'); px(x0, y0, w, h, CR.bd);
    for (let i = 0; i < w * h / 14; i++) { const a = (i * 37) % w, b = (i * 61) % h; px(x0 + a, y0 + b, 2, 1, i % 3 ? CR.bd2 : '#35503f'); }   // 擦不乾淨的粉筆灰
    for (let i = 0; i < 3; i++) px(x0 + 8 + i * 40 % (w - 30), y0 + 4 + i * 9 % (h - 10), 22, 3, 'rgba(220,230,220,.08)');
    // 粉筆字：寫一次，再隨機少掉一些點，像粉筆寫的
    const t = document.createElement('canvas'), tw = w, th = h; t.width = tw; t.height = th; const tx = t.getContext('2d');
    const size = Math.min(Math.floor(h * .74), Math.floor((w - 16) / 4.3));
    tx.font = '900 ' + size + "px 'Noto Sans TC', 'Noto Serif TC', sans-serif"; tx.textAlign = 'center'; tx.textBaseline = 'middle'; tx.fillStyle = '#000'; tx.fillText('不良一族', tw / 2, th / 2 + 1);
    const d = tx.getImageData(0, 0, tw, th).data; let seed = 7;
    const dots = []; for (let i = 0; i < tw * th; i++) if (d[i * 4 + 3] > 120) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; if (seed % 100 < 14) continue; dots.push(i % tw, (i / tw) | 0, seed % 100 < 30); }
    LOAN.post.push(() => { for (let i = 0; i < dots.length; i += 3) px(x0 + dots[i], y0 + dots[i + 1], 1, 1, dots[i + 2] ? '#e4e8de' : '#fbfbf4'); });   // 粉筆字壓暗之後才畫，才看得清楚
    const ZH = ['#####', '..#..', '#.###', '#.#..', '#####'], zh = (zx, zy, n) => ZH.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#' && (n > 4 || j * 5 + i < n * 6)) px(zx + i, zy + j, 1, 1, '#f0a0a8'); }));
    [5, 5, 3].forEach((n, k) => zh(x0 + 6 + k * 8, y0 + h - 9, n));   // 左下角：粉紅粉筆畫「正」字，算今天還有幾筆沒收
    px(x0 - 4, y0 + h + 2, w + 8, 3, CR.mt2); px(x0 - 4, y0 + h + 5, w + 8, 1, CR.mt);   // 粉筆槽
    [[8, CR.chalk], [14, '#f0d860'], [20, '#f0a0a8'], [27, CR.chalk]].forEach(([dx, c]) => px(x0 + dx, y0 + h + 1, 4, 1, c));
    px(x0 + w - 20, y0 + h, 9, 3, '#3a3a40'); px(x0 + w - 20, y0 + h, 9, 1, '#6a5a4a');   // 板擦
    return [x0, y0, w, h];
  }
  function cubbies(px, x0, y0, w, h) {   // 後面的置物櫃：灰色一格一格
    px(x0, y0, w, h, CR.mt); const cw = 12, rh = Math.floor(h / 3);
    for (let r = 0; r < 3; r++) for (let c = 0; c * cw < w - 2; c++) { const bx = x0 + 1 + c * cw, by = y0 + 1 + r * rh; px(bx, by, cw - 2, rh - 2, '#5a6066'); if ((r * 5 + c) % 3) px(bx + 1, by + rh - 7, cw - 4, 4, ['#c8402e', '#3a6fb0', '#e0b84a', '#4f9a5a', '#e8e6e0'][(r + c) % 5]); }
  }
  function bulletin(px, x0, y0, w, h) {   // 公布欄（催收公告）：軟木、上面一條紅紙、幾張借據都蓋了紅印
    px(x0 - 2, y0 - 2, w + 4, h + 4, CR.wd0); px(x0, y0, w, h, '#b48a5a');
    [[3, 3, 12, 14, '#f4f2ec'], [18, 5, 10, 12, '#f0d860'], [31, 2, 13, 16, '#f4f2ec'], [6, 20, 16, 10, '#f0a0a8'], [26, 21, 14, 9, '#cfe3f2']].forEach(([a, b, c, dd, col]) => { if (a + c < w && b + dd < h) { px(x0 + a, y0 + b, c, dd, col); px(x0 + a + Math.floor(c / 2), y0 + b, 1, 1, CR.red); for (let l = b + 3; l < b + dd - 1; l += 2) px(x0 + a + 2, y0 + l, c - 4, 1, 'rgba(60,60,60,.35)'); if (dd >= 12) { px(x0 + a + c - 5, y0 + b + dd - 5, 4, 4, CR.red); px(x0 + a + c - 4, y0 + b + dd - 4, 2, 2, '#e8604a'); } } });   // 每張都蓋紅印
  }
  function batBucket(px, x0, fy) {   // 球棍桶：鐵桶裡插了四支
    [[2, 30, false, 2], [7, 34, true, -1], [11, 28, false, 3], [15, 32, true, 1]].forEach(([dx, len, m, l]) => bat(px, x0 + dx, fy - 12 - len, len, m, l));
    px(x0, fy - 14, 22, 14, '#6a7480'); px(x0, fy - 14, 22, 2, '#9aa4b0'); px(x0, fy - 8, 22, 1, '#4a525e');
  }
  function podium(px, x0, fy) {   // 講桌
    px(x0, fy - 26, 40, 4, CR.wd2); px(x0 + 2, fy - 22, 36, 22, CR.wd1); px(x0 + 6, fy - 18, 28, 14, CR.wd0); px(x0 + 16, fy - 13, 8, 2, CR.wd2);
    px(x0 + 1, fy - 32, 16, 6, CR.wd0); px(x0 + 2, fy - 31, 14, 4, '#1e2a20'); for (let i = 0; i < 6; i++) { px(x0 + 3 + i * 2, fy - 31, 1, 4, '#6a5a40'); px(x0 + 3 + i * 2, fy - 31 + (i * 3) % 3, 1, 1, '#e8d6a8'); }   // 算盤
    for (let j = 0; j < 3; j++) px(x0 + 34, fy - 28 - j * 2, 5, 2, j % 2 ? '#c99a3e' : '#e0b84a');
    LOAN.cat = luckyCat(px, x0 + 25, fy - 26);   // 招財貓坐在講桌上
    LOAN.kpodium = [x0 + 20, fy - 17];
  }
  function plaque(K, cx, y0) {   // 班訓的位置改掛霓虹招牌「有借有還」：黑底、粉紅霓虹字、外框一圈霓虹管（光暈在 overlay）
    const { px, text } = K, w = 54, h = 13, x0 = Math.round(cx - w / 2);
    px(x0 - 1, y0 - 1, w + 2, h + 2, '#2a2234'); px(x0, y0, w, h, '#120e1a'); px(x0 + 2, y0 - 3, 1, 2, CR.mt); px(x0 + w - 3, y0 - 3, 1, 2, CR.mt);
    LOAN.post.push(() => { px(x0 + 1, y0 + 1, w - 2, 1, '#ff6ab8'); px(x0 + 1, y0 + h - 2, w - 2, 1, '#ff6ab8'); px(x0 + 1, y0 + 1, 1, h - 2, '#ff6ab8'); px(x0 + w - 2, y0 + 1, 1, h - 2, '#ff6ab8');
      text('有借有還', cx, y0 + 2, 9, '#ffe0f0', '#ff2a90'); });   // 霓虹的部分等整體壓暗之後才畫，才會亮
    LOAN.neon.push([cx, y0 + h / 2, 36, '255,60,160']);
  }
  function spray(K, cx, top, str, col, sh, size) {   // 牆上噴漆塗鴉（直的寫），霓虹色
    LOAN.post.push(() => Array.from(str).forEach((ch, i) => K.text(ch, cx, top + i * (size + 1), size, col, sh)));
  }
  function speaker(px, x0, y0) {   // 教室的廣播喇叭（拿來催收廣播）
    LOAN.spk = [x0 < 40 ? x0 + 15 : x0 - 2, y0 + 5, x0 < 40 ? 1 : -1];
    px(x0, y0, 14, 11, '#d8d4c8'); px(x0, y0, 14, 1, '#f0ece0'); px(x0 + 2, y0 + 2, 10, 7, '#6a6e66'); for (let i = 0; i < 3; i++) px(x0 + 3, y0 + 3 + i * 2, 8, 1, '#3a3e38'); px(x0 + 6, y0 - 3, 2, 3, CR.mt);
  }
  function locker(px, x0, fy) {   // 教室後面的鐵櫃改成金庫：灰綠鐵櫃、轉盤鎖、門縫露出金幣；旁邊抵押品：蘿蔔筐、金幣罐
    const w = 30, h = 40, y0 = fy - h; px(x0 - 1, y0 - 1, w + 2, h + 2, '#4a5048'); px(x0, y0, w, h, '#7a8a7a'); px(x0, y0, w, 1, '#a8b8a8'); px(x0 + 14, y0 + 2, 1, h - 4, '#4a5048');
    for (let i = 0; i < 3; i++) { px(x0 + 3, y0 + 4 + i * 2, 8, 1, '#5a6a5a'); px(x0 + 18, y0 + 4 + i * 2, 8, 1, '#5a6a5a'); }
    const cx = x0 + 22, cy = y0 + 20; for (let a = 0; a < 10; a++) { const t = a / 10 * Math.PI * 2; px(cx + Math.round(Math.cos(t) * 4), cy + Math.round(Math.sin(t) * 4), 1, 1, '#d8dcd2'); } px(cx - 1, cy - 1, 3, 3, '#e0b84a');
    for (let i = 0; i < h - 8; i += 3) px(x0 + 14, y0 + 4 + i, 1, 2, i % 2 ? '#e0b84a' : '#fff1b0');   // 門縫裡的金幣光
    const bx = x0 + w + 4; px(bx, fy - 9, 18, 9, '#a07a40'); for (let i = 0; i < 18; i += 3) px(bx + i, fy - 9, 1, 9, '#7a5a2a'); px(bx, fy - 9, 18, 1, '#c09a5a');
    for (let i = 0; i < 4; i++) { const a = bx + 1 + i * 4; px(a, fy - 13, 4, 5, '#e8eef2'); px(a + 1, fy - 17, 1, 4, '#4f9a5a'); px(a + 2, fy - 16, 1, 3, '#4f9a5a'); }
    px(bx + 21, fy - 12, 9, 12, 'rgba(200,220,230,.4)'); px(bx + 21, fy - 13, 9, 2, '#5a6064'); for (let i = 0; i < 5; i++) px(bx + 22 + (i % 3) * 2, fy - 3 - Math.floor(i / 3) * 2 - (i % 2), 2, 2, '#e0b84a');
  }
  function luckyCat(px, cx, fy) {   // 招財貓（坐在置物櫃／獎盃櫃上，手在 overlay 招）
    const cy = fy; px(cx - 6, cy - 12, 12, 12, '#f3ecd8'); px(cx - 5, cy - 19, 10, 8, '#f3ecd8'); px(cx - 5, cy - 21, 3, 3, '#f3ecd8'); px(cx + 2, cy - 21, 3, 3, '#f3ecd8'); px(cx - 4, cy - 20, 1, 1, '#e88a8a'); px(cx + 3, cy - 20, 1, 1, '#e88a8a');
    px(cx - 3, cy - 16, 1, 1, '#2a2014'); px(cx + 2, cy - 16, 1, 1, '#2a2014'); px(cx - 1, cy - 14, 2, 1, '#e88a8a'); px(cx - 6, cy - 11, 12, 1, CR.red); px(cx - 1, cy - 10, 2, 2, '#e0b84a'); px(cx - 3, cy - 6, 6, 5, '#e0b84a'); px(cx - 2, cy - 5, 4, 1, '#fff1b0');
    return [cx + 6, cy - 12];
  }
  function paintLoanClass(cv, seats, door, L) {
    const K = kit(cv), { x, px } = K, W = cv.width, H = cv.height;
    const sMin = seats.length ? Math.min(...seats.map(s => s[1])) : 150, floorY = sMin - 28, wy = floorY - 22;
    px(0, 0, W, 6, CR.cl); px(0, 6, W, 1, '#c8c2b0');
    for (let yy = 7; yy < wy; yy++) px(0, yy, W, 1, CR.w0);
    for (let i = 0; i < W; i += 5) { const a = (i * 31) % 29; if (a < 3) px(i, 10 + (i * 13) % Math.max(6, wy - 16), 2, 1, CR.w1); }
    px(0, wy, W, floorY - wy, CR.gn1); px(0, wy, W, 2, CR.gn2); for (let i = 0; i < W; i += 40) px(i, wy + 2, 1, floorY - wy - 2, CR.gn0);
    for (let yy = floorY; yy < H; yy++) px(0, yy, W, 1, (yy - floorY) % 2 ? CR.tz0 : CR.tz1);
    for (let i = 0; i < W * (H - floorY) / 9; i++) { const a = (i * 97) % W, b = floorY + 2 + (i * 61) % (H - floorY - 4); px(a, b, 1, 1, CR.tzs[i % 4]); }
    for (let xx = 0; xx < W; xx += 48) px(xx, floorY, 1, H - floorY, '#8a8e86'); px(0, floorY, W, 1, '#7a7e76');
    const free = []; let run = null; for (let xx = 0; xx < W; xx++) { const ok = !seats.some(([sx]) => Math.abs(sx - xx) < 30) && Math.abs(xx - (door ?? -99)) > 18; if (ok && !run) run = [xx, xx]; if (ok) run[1] = xx; if (!ok && run) { free.push(run); run = null; } } if (run) free.push(run);
    const big = free.filter(r => r[1] - r[0] >= 50).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    const seatMid = seats.length ? (Math.min(...seats.map(s => s[0])) + Math.max(...seats.map(s => s[0]))) / 2 : W / 2;
    LOAN = { fans: [], lamps: [], cat: null, floorY, W, tube: [], sky: null, board: null, neon: [], tags: [], post: [] };
    const high = L === 3, tower = L === 4;
    let bcx = Math.round(seatMid + 8), bw = Math.min(170, Math.max(110, Math.round(W * .42)));
    if (tower) { bcx = Math.round((TOWER.wins[0][0] + TOWER.wins[1][1]) / 2); bw = 190; }
    // 窗戶：一般教室右邊一扇鋁窗（晚上）；二十七樓、大樓是一排落地窗夜景
    if (high) { const bx0 = bcx - bw / 2 - 8; if (bx0 > 90) LOAN.sky = [skyline(px, (door ?? 0) + 24, 9, bx0 - (door ?? 0) - 34, wy - 14, [CR.mt, CR.mt2], 21)]; const ax = bcx + bw / 2 + 12; if (W - 8 - ax > 60) LOAN.sky = (LOAN.sky || []).concat([skyline(px, ax, 9, W - 8 - ax, wy - 14, [CR.mt, CR.mt2], 9)]); }
    else if (tower) { LOAN.sky = [skyline(px, TOWER.wins[0][0], 9, 120, wy - 14, [CR.mt, CR.mt2], 5), skyline(px, TOWER.wins[1][1] - 120, 9, 120, wy - 14, [CR.mt, CR.mt2], 15)]; }
    else { const wx = bcx + bw / 2 + 16, ww = Math.min(70, W - 10 - wx); if (ww > 30) { px(wx - 2, 10, ww + 4, wy - 18, CR.mt2); px(wx, 12, ww, wy - 22, '#1a2440'); for (let yy = 0; yy < wy - 22; yy++) px(wx, 12 + yy, ww, 1, `rgba(60,80,130,${(yy / (wy - 22) * .5).toFixed(2)})`); px(wx + ww - 14, 16, 6, 6, '#f3ecd0'); for (let i = 0; i < 5; i++) px(wx + (i * 13) % ww, 15 + (i * 7) % 12, 1, 1, '#cfd6e8'); px(wx + Math.round(ww / 2), 12, 2, wy - 22, CR.mt2); px(wx, 12 + Math.round((wy - 22) / 2), ww, 2, CR.mt2); } }
    plaque(K, bcx, 8);   // 黑板上面，平常掛班訓的地方
    LOAN.board = chalkboard(K, bcx, 24, bw, Math.max(30, wy - 41));
    { const [bx, by, bw2, bh] = LOAN.board, c = '#7ff6ff'; LOAN.post.push(() => { px(bx - 5, by - 5, bw2 + 10, 1, c); px(bx - 5, by + bh + 7, bw2 + 10, 1, c); px(bx - 5, by - 5, 1, bh + 13, c); px(bx + bw2 + 4, by - 5, 1, bh + 13, c); }); }   // 黑板外面一圈青色霓虹管
    { const sx = tower ? TOWER.wins[1][1] + 8 : Math.min(W - 18, bcx + bw / 2 + 4); if (!tower) speaker(px, (door ?? 0) + 2 > 30 ? 6 : W - 18, 10); else speaker(px, sx, 10); }
    { const cx = tower ? 232 : (door != null ? door + 20 : -99); if (cx > 0 && cx + 7 < bcx - bw / 2 - 16) { spray(K, cx, 22, '夜露死苦', '#b4ff8a', '#1f7a2a', 10); LOAN.tags.push([cx, 22, 46, '120,255,110']); } }   // 門邊噴漆「夜露死苦」（不良的「請多指教」）
    // 黑板兩邊靠著的球棍、公布欄、置物櫃
    bat(px, bcx - bw / 2 - 14, floorY - 50, 48, false, 5); bat(px, bcx + bw / 2 + 6, floorY - 46, 44, true, -4);
    { const lx = bcx - bw / 2 - 30; if (!tower && lx > (door ?? 0) + 30 && !high) crossedBats(px, lx, 24); else if (tower) crossedBats(px, 128, 26); }
    const lb = (door ?? 0) + 40; if (!high && !tower && lb + 44 < bcx - bw / 2 - 52) bulletin(px, lb, 14, Math.min(50, bcx - bw / 2 - 56 - lb), 32);
    if (tower) { const [r0] = TOWER.right; cubbies(px, r0 + 6, 16, W - r0 - 14, wy - 22); }
    // 大樓一樓：鞋櫃、獎盃櫃
    if (tower) { px(240, 0, 8, floorY, '#c8c2b0'); px(240, 0, 1, floorY, '#e8e2cc');
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const bx = 60 + c * 14, by = floorY - 52 + r * 12; px(bx, by, 13, 11, CR.wd0); px(bx + 1, by + 1, 11, 9, '#4a3a28'); if ((r + c) % 2) { px(bx + 2, by + 6, 4, 3, '#e8e6e0'); px(bx + 6, by + 6, 4, 3, '#e8e6e0'); } }
      px(160, 14, 60, floorY - 30, CR.wd0); px(162, 16, 56, floorY - 34, 'rgba(180,210,230,.25)'); for (let r = 0; r < 3; r++) { px(162, 30 + r * 18, 56, 1, CR.wd1); [168, 184, 200].forEach((gx, k) => { if (r === 1) { for (let j = 0; j < 3 + k % 2; j++) px(gx, 27 + r * 18 - j * 2, 6, 2, j % 2 ? '#c99a3e' : '#e0b84a'); return; } if (r === 2 && k === 2) return; px(gx, 22 + r * 18, 6, 6, '#e0b84a'); px(gx + 2, 28 + r * 18, 2, 2, '#c99a3e'); px(gx - 1, 22 + r * 18, 8, 1, '#f5d98a'); }); } }
    // 空地：講桌、球棍桶
    const zA = tower ? TOWER.mid : big[0], zB = tower ? [TOWER.right[0], W] : big[1];
    if (zA && !tower) { const m = Math.round((zA[0] + zA[1]) / 2); podium(px, m - 30, floorY + 14); { const [a, b] = LOAN.kpodium; LOAN.post.push(() => K.text('上等', a, b, 9, '#ff9ad0', '#a01060')); } batBucket(px, m + 16, floorY + 16); }
    if (tower) { podium(px, TOWER.mid[0] + 20, floorY + 14); LOAN.post.push(() => K.text('上等', LOAN.kpodium[0], LOAN.kpodium[1], 9, '#ff9ad0', '#a01060')); batBucket(px, TOWER.mid[1] - 40, floorY + 16); batBucket(px, TOWER.right[0] + 30, floorY + 30); }
    if (zB && !tower) { const m = Math.round((zB[0] + zB[1]) / 2); if (zB[1] - zB[0] >= 80) { locker(px, m - 34, floorY + 12); } else batBucket(px, m - 10, floorY + 20); }
    else if (!zB && !tower && zA && zA[1] - zA[0] >= 150) { locker(px, zA[1] - 66, floorY + 12); }
    if (tower) { locker(px, TOWER.mid[0] + 72, floorY + 12); }
    // 門：教室的木門（上面一塊玻璃）
    if (door != null) { const ddx = door - 10, ddy = floorY - 42; px(ddx - 2, ddy - 2, 24, 44, CR.mt2); px(ddx, ddy, 20, 40, CR.wd1); px(ddx + 4, ddy + 4, 12, 10, '#4a5a70'); px(ddx + 15, ddy + 22, 3, 2, CR.mt); }
    // 每個位子：學生椅；兩位子中間：課桌
    const rows = {}; seats.forEach(s => (rows[s[1]] = rows[s[1]] || []).push(s[0]));
    Object.keys(rows).sort((a, b) => a - b).forEach(y => { const xs = rows[y].sort((a, b) => a - b); xs.forEach(sx => chair(px, sx, +y)); xs.forEach((sx, i) => { const nx = xs[i + 1]; if (nx && nx - sx <= 84) desk(px, Math.round((sx + nx) / 2), +y + 4, i + +y); }); });
    // 天花板：吊扇（overlay 轉）和日光燈
    for (let k = 0, n = Math.max(2, Math.round(W / 130)); k < n; k++) { let fx = Math.round((k + .5) * W / n); if (Math.abs(fx - bcx) < 48) fx = fx < bcx ? bcx - 48 : bcx + 48; LOAN.fans.push(fx); px(fx, 6, 1, 5, CR.mt); }
    for (let k = 0, n = Math.max(2, Math.round(W / 90)); k < n; k++) { const lx = Math.round((k + .5) * W / n) - 12; if (Math.abs(lx + 12 - bcx) < 42) continue; px(lx, 6, 24, 2, '#f8f8f0'); px(lx, 8, 24, 1, '#c8c8c0'); LOAN.tube.push(lx + 12); }
    px(0, H - 3, W, 3, '#6a6e66');
    x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgb(150,140,190)'; x.fillRect(0, 0, W, H); x.restore();   // 晚上的教室：壓成紫色的夜，讓霓虹跳出來
    LOAN.post.forEach(f => f());   // 霓虹管、霓虹字、噴漆：壓暗之後才畫
  }
  function overlayLoanClass(x, cv, T) {
    const glow = (cx, cy, r, a, c) => { const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
    skyFx(x, LOAN.sky, T);
    LOAN.fans.forEach((fx, k) => { const a = T * 2.6 + k; x.fillStyle = '#7a8088'; for (let b = 0; b < 2; b++) { const L = Math.round(Math.abs(Math.cos(a + b * Math.PI / 2)) * 15) + 2; x.fillRect(fx - L, 12 + b, L * 2 + 1, 1); } x.fillStyle = '#5a6066'; x.fillRect(fx - 2, 10, 5, 3); });
    if (LOAN.cat) { const [cx, cy] = LOAN.cat, up = Math.round((Math.sin(T * 4) + 1) * 2);   // 招財貓的手一直招
      x.fillStyle = '#f3ecd8'; x.fillRect(cx - 1, cy - 4 - up, 3, 5 + up); x.fillRect(cx - 1, cy - 6 - up, 4, 3); x.fillStyle = '#e88a8a'; x.fillRect(cx, cy - 5 - up, 2, 1); }
    if (LOAN.spk && (T % 11) < 2.4) { const [sx, sy, dir] = LOAN.spk; x.fillStyle = 'rgba(240,240,230,.7)'; for (let r = 0; r < 3; r++) if (Math.floor(T * 5) % 3 >= r) { const d = 4 + r * 4; x.fillRect(sx + dir * d, sy - 2 - r, 1, 5 + r * 2); } }   // 催收廣播：喇叭偶爾響
    x.save(); x.globalCompositeOperation = 'lighter';
    const NC = ['255,80,180', '80,220,255', '170,110,255'];
    LOAN.tube.forEach((lx, k) => { const fl = (Math.floor(T * 7 + k * 13) % 97 === 0) ? .02 : .12; glow(lx, 9, 46, fl, NC[k % 3]); });   // 日光燈換成霓虹色（偶爾閃一下）
    (LOAN.neon || []).forEach(([cx, cy, r, c], k) => { const blink = (T % 7) > 6.7 && Math.floor(T * 20) % 2 ? .1 : .5; glow(cx, cy, r, blink, c); glow(cx, LOAN.floorY + 24, r * 1.4, blink * .25, c); });   // 霓虹招牌：偶爾接觸不良閃兩下；地板上有倒影
    if (LOAN.board) { const [bx, by, bw2, bh] = LOAN.board, a = .16 + .04 * Math.sin(T * 3); x.fillStyle = `rgba(80,230,255,${a.toFixed(3)})`; [[bx - 7, by - 7, bw2 + 14, 5], [bx - 7, by + bh + 5, bw2 + 14, 5], [bx - 7, by - 7, 5, bh + 17], [bx + bw2 + 2, by - 7, 5, bh + 17]].forEach(r => x.fillRect(...r)); glow(bx + bw2 / 2, LOAN.floorY + 20, bw2 * .5, .08, '80,230,255'); }
    (LOAN.tags || []).forEach(([cx, top, h, c]) => glow(cx, top + h / 2, 20, .22 + .05 * Math.sin(T * 2), c));
    if (LOAN.kpodium) glow(LOAN.kpodium[0], LOAN.kpodium[1] + 5, 16, .25, '255,90,180');
    x.restore();
  }

  function reskin(cv, ind, L, seats, door, name) { if (ind === 'logi') return paintLogi(cv, seats || [], door, L, name); if (ind === 'club') paintClub(cv, seats || [], door, L, name); else if (ind === 'gang') paintGang(cv, seats || [], door, L); else if (ind === 'loan') paintLoanClass(cv, seats || [], door, L); }

  let LOAN = {};   // 地下錢莊（教室版）的燈、吊扇、霓虹位置

  // 疊在場景上、會動的：水晶燈光暈和閃光、招牌四周的燈泡、壁燈、舞台的聚光燈
  function overlayGang(x, cv, T) {
    const W = cv.width, H = cv.height, glow = (cx, cy, r, a, c) => { const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
    skyFx(x, GANG.sky, T);
    (GANG.sky || []).forEach((sk, si) => { const [wx, wy, ww, wh] = sk.r; x.save(); x.beginPath(); x.rect(wx, wy, ww, wh); x.clip(); x.globalCompositeOperation = 'lighter';   // 城市上空兩支探照燈交叉掃
      GANG.beams.filter(([bx]) => bx >= wx && bx <= wx + ww).forEach(([bx], k0) => { const k = k0 + si * 2; const a = Math.sin(T * (.45 + k * .17) + k * 2) * .7, L = wh * 1.6, ex = bx + Math.sin(a) * L, ey = wy + wh - Math.cos(a) * L;
        x.fillStyle = 'rgba(255,248,210,.16)'; x.beginPath(); x.moveTo(bx - 2, wy + wh); x.lineTo(bx + 2, wy + wh); x.lineTo(ex + 14, ey); x.lineTo(ex - 14, ey); x.fill(); });
      if ((T % 14) < 1.6) { const on = Math.floor(T * 6) % 2; x.fillStyle = on ? 'rgba(255,60,60,.12)' : 'rgba(70,110,255,.12)'; x.fillRect(wx, wy + wh * .6, ww, wh * .4); }
      x.restore(); });
    (GANG.mons || []).forEach(([mx, my, mw, mh, k]) => {   // 監視器牆：綠色畫面，有一條掃描線往下跑、一個紅點在閃
      x.fillStyle = 'rgba(80,255,140,.16)'; x.fillRect(mx, my, mw, mh); const sy = my + Math.floor((T * 9 + k * 5) % mh); x.fillStyle = 'rgba(140,255,180,.5)'; x.fillRect(mx, sy, mw, 1);
      x.fillStyle = 'rgba(120,255,160,.6)'; x.fillRect(mx + 3, my + 4 + (k % 3) * 3, 8 + k, 1); x.fillRect(mx + 3, my + 11, 12 - k, 1); if (Math.floor(T * 2 + k) % 2) { x.fillStyle = '#ff4a3a'; x.fillRect(mx + 16 + (k % 2) * 3, my + 6 + (k % 3) * 2, 2, 2); } });
    if (GANG.headl && (T % 9) < .5) { const [hx, hy] = GANG.headl; x.save(); x.globalCompositeOperation = 'lighter'; glow(hx, hy, 22, .5, '255,230,150'); x.restore(); }   // 小貨車偶爾閃一下大燈
    if (GANG.lasers) { const [x0, x1, y0, y1] = GANG.lasers; x.save(); x.globalCompositeOperation = 'lighter';   // 展示台前的紅外線，會一條一條換位置
      for (let k = 0; k < 4; k++) { const ph = (T * .6 + k * .25) % 1, ya = y0 + (y1 - y0) * ((k * .27 + ph * .5) % 1), yb = y0 + (y1 - y0) * ((k * .41 + .5 - ph * .4 + 1) % 1);
        x.strokeStyle = `rgba(255,50,40,${(.55 + .3 * Math.sin(T * 9 + k)).toFixed(2)})`; x.lineWidth = 1; x.beginPath(); x.moveTo(x0, ya + .5); x.lineTo(x1, yb + .5); x.stroke(); }
      x.restore(); x.fillStyle = '#ff5a4a'; x.fillRect(x0 - 1, y0 - 1, 2, y1 - y0 + 2); x.fillRect(x1 - 1, y0 - 1, 2, y1 - y0 + 2); }
    if (GANG.gem && Math.floor(T * 3) % 5 === 0) { const [gx, gy] = GANG.gem; x.fillStyle = '#ffffff'; x.fillRect(gx + 2, gy - 3, 1, 3); x.fillRect(gx + 1, gy - 2, 3, 1); }
    if (GANG.win && !GANG.sky) { const [wx, wy, ww, wh] = GANG.win, sx = wx + ww / 2 + Math.sin(T * .6) * ww * .9;   // 窗外探照燈掃過，光從窗戶斜斜打進來
      x.save(); x.beginPath(); x.rect(wx, wy, ww, wh); x.clip(); x.fillStyle = 'rgba(255,248,210,.35)'; x.beginPath(); x.moveTo(sx - 4, wy + wh); x.lineTo(sx + 4, wy + wh); x.lineTo(sx + 30, wy); x.lineTo(sx + 14, wy); x.fill(); x.restore();
      const inside = Math.max(0, 1 - Math.abs(Math.sin(T * .6)) * 1.1); if (inside > 0) { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,244,200,${(.16 * inside).toFixed(2)})`; x.beginPath(); x.moveTo(wx + 4, wy + wh); x.lineTo(wx + ww - 4, wy + wh); x.lineTo(wx + ww + 30 + Math.sin(T * .6) * 40, GANG.floorY + 30); x.lineTo(wx - 30 + Math.sin(T * .6) * 40, GANG.floorY + 30); x.fill(); x.restore(); }
      if ((T % 14) < 1.6) { const on = Math.floor(T * 6) % 2; x.save(); x.globalCompositeOperation = 'lighter'; glow(wx + ww / 2, wy + wh / 2, 40, .28, on ? '255,60,60' : '70,110,255'); x.restore(); } }   // 偶爾警車經過，窗外紅藍閃
    x.save(); x.globalCompositeOperation = 'lighter';
    GANG.lamps.forEach((cx, k) => { const sw = Math.sin(T * 1.3 + k) * 3, lx = Math.round(cx + sw), ly = 26;
      x.restore(); x.strokeStyle = '#3a3f4c'; x.beginPath(); x.moveTo(cx + .5, 6); x.lineTo(lx + .5, ly - 3); x.stroke(); x.fillStyle = '#3a3f4c'; x.fillRect(lx - 3, ly - 4, 7, 3); x.fillStyle = '#fff0b0'; x.fillRect(lx - 1, ly - 1, 3, 3);
      x.save(); x.globalCompositeOperation = 'lighter'; glow(lx, ly, 46, .2 + .03 * Math.sin(T * 5 + k), '255,214,130'); x.fillStyle = 'rgba(255,220,150,.06)'; x.beginPath(); x.moveTo(lx - 2, ly); x.lineTo(lx + 2, ly); x.lineTo(lx + 26, GANG.floorY + 40); x.lineTo(lx - 26, GANG.floorY + 40); x.fill(); });
    if (GANG.safe) { const [cx, cy] = GANG.safe; if (Math.floor(T * 2) % 6 === 0) glow(cx, cy, 10, .5, '255,230,140'); }
    x.restore();
  }
  function overlay(x, cv, ind, T) {
    if (ind === 'logi') return LOGI.lamps && overlayLogi(x, cv, T);
    if (ind === 'loan') return LOAN.fans && overlayLoanClass(x, cv, T);
    if (ind === 'gang') return GANG.lamps && overlayGang(x, cv, T);
    if (ind !== 'club' || !CLUB.chand) return;
    skyFx(x, CLUB.sky, T);
    const W = cv.width;
    x.save(); x.globalCompositeOperation = 'lighter';
    const glow = (cx, cy, r, a, c) => { const g = x.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
    CLUB.chand.forEach((cx, k) => { glow(cx, 26, 60, .26 + .05 * Math.sin(T * 2 + k), '255,214,140');
      for (let j = 0; j < 6; j++) if (Math.floor(T * 5 + j * 1.7 + k * 3) % 7 === 0) { const sx = cx - 12 + j * 5, sy = 27 + (j % 3) * 2; x.fillStyle = 'rgba(255,255,240,.95)'; x.fillRect(sx, sy - 1, 1, 3); x.fillRect(sx - 1, sy, 3, 1); } });
    CLUB.lights.forEach(([cx, cy], k) => glow(cx, cy, 16, .3 + .05 * Math.sin(T * 3 + k * 2), '255,200,120'));
    [CLUB.sign, CLUB.sign2].filter(Boolean).forEach(([sx, sy, sw, sh]) => glow(sx + sw / 2, sy + sh / 2, 46, .22, '255,90,60'));
    if (CLUB.champ) { const [cx, cy] = CLUB.champ; glow(cx, cy + 14, 30, .22, '255,236,170'); for (let j = 0; j < 4; j++) if (Math.floor(T * 4 + j * 2.3) % 5 === 0) { x.fillStyle = '#fffbe8'; const sx = cx - 10 + j * 7, sy = cy + 4 + (j % 2) * 8; x.fillRect(sx, sy - 1, 1, 3); x.fillRect(sx - 1, sy, 3, 1); } }   // 香檳塔一閃一閃
    if (CLUB.stage) { const [x0, w, fy] = CLUB.stage, sx = x0 + w / 2 + Math.sin(T * .9) * w * .28;   // 聚光燈：從天花板斜斜打下來、左右慢慢掃
      x.fillStyle = 'rgba(255,240,200,.13)'; x.beginPath(); x.moveTo(x0 + w / 2 - 3, 15); x.lineTo(x0 + w / 2 + 3, 15); x.lineTo(sx + 14, fy); x.lineTo(sx - 14, fy); x.closePath(); x.fill();
      glow(sx, fy - 3, 18, .3, '255,236,190'); }
    x.restore();
    [CLUB.sign, CLUB.sign2].filter(Boolean).forEach(([sx, sy, sw, sh]) => { const ph = Math.floor(T * 6); let k = 0;   // 招牌燈泡一圈追著跑
      const b = (bx, by) => { x.fillStyle = (k++ + ph) % 3 === 0 ? '#fff6c8' : '#8a6420'; x.fillRect(bx, by, 1, 1); };
      for (let i = 2; i < sw - 1; i += 3) { b(sx + i, sy + 1); } for (let i = 2; i < sh - 1; i += 3) b(sx + sw - 2, sy + i); for (let i = sw - 3; i > 1; i -= 3) b(sx + i, sy + sh - 2); for (let i = sh - 3; i > 1; i -= 3) b(sx + 1, sy + i); });
    for (let i = 3, k = 0; i < W; i += 7, k++) { x.fillStyle = (k + Math.floor(T * 6)) % 3 === 0 ? '#fff1b0' : '#6a4a18'; x.fillRect(i, 0, 2, 1); }   // 天花板邊的跑馬燈
  }

  // 員工換裝：酒店是少爺的黑領結（金色結）。位置是每隻角色圖上脖子的地方（圖的像素座標）
  const NECK = { pigeon: [13, 17], sparrow: [16, 21], squirrel: [14, 25], hamster: [17, 24], rabbit: [16, 27], hedgehog: [13, 25], frog: [17, 17], turtle: [8, 13], apple: [14, 31], raccoon: [22, 34],
    captain: [17, 47], cat: [27, 22], dog: [21, 35], mole: [17, 27], xiaowu: [21, 32], nugget: [27, 26], julie: [32, 19], 'julie-sleep': [26, 33], yaya: [19, 29], ito: [25, 29] };
  function outfit(x, key, ox, oy, ind) {
    const n = NECK[key.replace(/-c\d$/, '')]; if (!n) return; const cx = ox + n[0], cy = oy + n[1];
    if (ind === 'logi') {   // 物流：反光背心（兩條橘色肩帶＋一條銀色反光條）
      x.fillStyle = '#f08a24'; for (let r = 0; r < 6; r++) { x.fillRect(cx - 4 - (r >> 1), cy + r, 2, 1); x.fillRect(cx + 3 + (r >> 1), cy + r, 2, 1); }
      x.fillStyle = '#e8eef2'; x.fillRect(cx - 6, cy + 4, 3, 1); x.fillRect(cx + 4, cy + 4, 3, 1); return;
    }
    if (ind === 'loan') {   // 地下錢莊：袖套（不好畫）改成胸前別一枝紅筆＋一顆金色算盤珠胸針
      x.fillStyle = '#a8281e'; x.fillRect(cx + 2, cy + 1, 1, 5); x.fillStyle = '#f3ecd0'; x.fillRect(cx + 2, cy, 1, 1); x.fillStyle = '#8a5a2e'; x.fillRect(cx - 3, cy + 1, 3, 2); x.fillStyle = '#e0b84a'; x.fillRect(cx - 2, cy + 1, 1, 1); return;
    }
    if (ind === 'gang') {   // 強盜：紅白點點的領巾，綁在脖子上，三角形往下垂
      [[-4, 9], [-3, 7], [-2, 5], [-1, 3], [0, 1]].forEach(([dx, w], r) => { x.fillStyle = '#c9473a'; x.fillRect(cx + dx, cy - 1 + r, w, 1); });
      x.fillStyle = '#f3ecd0'; x.fillRect(cx - 2, cy, 1, 1); x.fillRect(cx + 2, cy, 1, 1); x.fillRect(cx, cy + 2, 1, 1); x.fillStyle = '#7a1e18'; x.fillRect(cx + 4, cy - 2, 2, 2); return;
    }
    if (ind !== 'club') return;
    x.fillStyle = '#16100c'; x.fillRect(cx - 3, cy - 1, 2, 3); x.fillRect(cx + 2, cy - 1, 2, 3); x.fillRect(cx - 1, cy, 3, 1);
    x.fillStyle = '#e0b84a'; x.fillRect(cx, cy, 1, 1);
  }

  // 畫縮圖會蓋掉「現在這間」記下的燈、招牌位置：畫之前 snap() 存起來、畫完 restore() 放回去（2026-12-03 縮圖也換主題）
  const snap = () => ({ CLUB, GANG, LOAN, LOGI }), restore = s => { if (s) { CLUB = s.CLUB; GANG = s.GANG; LOAN = s.LOAN; LOGI = s.LOGI; } };
  window.CompanyThemes = { preview: { logi: true }, has: ind => ind === 'club' || ind === 'gang' || ind === 'loan' || ind === 'logi', WORDS, reskin, overlay, outfit, NECK, snap, restore };
})();
