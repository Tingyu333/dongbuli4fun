function planks(x, a, b, w, h, vertical = true, dark = false) {   // 木板：vertical 表示木板直的（棧橋往海裡伸）
  R(x, a + 2, b + 3, w, h, 'rgba(20,40,50,.28)');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = vertical ? i : j; let c = k % 4 === 3 ? K.wood2 : k % 4 === 0 ? K.wood3 : K.wood; if (dark) c = k % 4 === 3 ? '#5e3c22' : k % 4 === 0 ? '#8a5a34' : '#74492a'; if (hash(a + i, b + j) > .96) c = K.wood2; P(x, a + i, b + j, c); }
}
