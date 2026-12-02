// ---- 放大縮小：兩指捏、雙擊、按鈕；放大後一指拖 ----
// 第四輪（審稿）：放大停在「一顆像素＝整數顆螢幕像素」的倍數（看 devicePixelRatio 算），像素才不會大小不一、邊緣糊；捏的時候跟手，放開吸到最近的一格
document.querySelectorAll('.zv').forEach(box => {
  const cv = box.querySelector('canvas'); let s = 1, tx = 0, ty = 0; const pts = new Map(); let pinch = null, drag = null, lastTap = 0;
  const base = () => box.clientWidth * (window.devicePixelRatio || 1) / cv.width;   // 1 倍時一顆像素占幾顆螢幕像素
  const levels = () => { const b = base(), out = [1]; for (let n = Math.floor(b) + 1; n / b <= 6; n++) out.push(n / b); return out; };
  const snap = (cx, cy, dir = 0) => { const L = levels(); let t; if (dir > 0) t = L.find(v => v > s + .01) ?? L[L.length - 1]; else if (dir < 0) t = [...L].reverse().find(v => v < s - .01) ?? 1; else t = L.reduce((a, v) => Math.abs(v - s) < Math.abs(a - s) ? v : a, 1); zoomAt(t, cx, cy); };
  const clamp = () => { const W = box.clientWidth, H = box.clientHeight; s = Math.max(1, Math.min(6, s)); tx = Math.min(0, Math.max(W - W * s, tx)); ty = Math.min(0, Math.max(H - H * s, ty)); };
  const apply = () => { clamp(); const d = window.devicePixelRatio || 1; tx = Math.round(tx * d) / d; ty = Math.round(ty * d) / d; cv.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`; box.classList.toggle('zoomed', s > 1.01); };
  const zoomAt = (ns, cx, cy) => { const k = Math.max(1, Math.min(6, ns)) / s; tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; s *= k; apply(); };
  const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.querySelector('.zb').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const W = box.clientWidth / 2, H = box.clientHeight / 2; if (b.dataset.z === 'in') snap(W, H, 1); else if (b.dataset.z === 'out') snap(W, H, -1); else { s = 1; tx = ty = 0; apply(); } });
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, local(e)); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; drag = null; } else if (s > 1.01) { drag = { x: e.clientX, y: e.clientY, tx, ty }; cv.setPointerCapture(e.pointerId); }
    const now = Date.now(); if (pts.size === 1 && now - lastTap < 300) { const [cx, cy] = local(e); if (s > 1.01) { s = 1; tx = ty = 0; apply(); } else { const L = levels(); zoomAt(L[Math.min(2, L.length - 1)], cx, cy); } lastTap = 0; } else lastTap = now; });
  cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, local(e));
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt(pinch.s * d / pinch.d, pinch.cx, pinch.cy); e.preventDefault(); }
    else if (drag) { tx = drag.tx + e.clientX - drag.x; ty = drag.ty + e.clientY - drag.y; apply(); e.preventDefault(); } });
  const up = e => { pts.delete(e.pointerId); if (pinch && pts.size < 2) { snap(pinch.cx, pinch.cy); pinch = null; } if (!pts.size) drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = local(e); snap(cx, cy, e.deltaY < 0 ? 1 : -1); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  if (cv.dataset.z0) requestAnimationFrame(() => { const L = levels(), t = +cv.dataset.z0, z = L.reduce((a, v) => Math.abs(v - t) < Math.abs(a - t) ? v : a, 1); zoomAt(z, box.clientWidth / 2, box.clientHeight * 300 / 540); });   // 第五輪（美術）：第一階的島很小，打開先放大約 2 倍，按「全圖」退回
});
