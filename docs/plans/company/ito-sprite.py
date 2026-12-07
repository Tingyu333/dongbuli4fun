# 伊藤開晴（中頭獎以後的土撥鼠）的像素圖（assets/company/ito.png）：python3 docs/plans/company/ito-sprite.py assets/company/ito.png
# 2026-12-07：坐在一堆金幣上，白頭巾＋兩圈黑頭箍、深咖啡斗篷鑲金邊＋白長袍、大門牙，右手把黑卡高高舉起來（使用者：公司的開晴要高舉黑卡）、手腕金錶。
import math, sys
from PIL import Image
W, H = 52, 62
C = dict(fur='#b88456', fur2='#93633d', furo='#5e3c22', mz='#f0d8b4', mzo='#5e3c22',
         cl='#fbfaf7', cl2='#dcd4c8', clo='#6e6253', ag='#1d1b22', ag2='#4a4754',
         cp='#4a3429', cp2='#36251d', cpo='#1f1410', th='#f7f3ec', gd='#e8b93a', gd2='#c8941f', gdo='#7a5410',
         ink='#2a1d16', pk='#f0a0a0', tooth='#fffdf4', card='#fff6df', cardo='#5e3c22', red='#c0392b', slv='#c4c5cf')
OL = {C['fur']: C['furo'], C['fur2']: C['furo'], C['mz']: C['mzo'], C['cl']: C['clo'], C['cl2']: C['clo'], C['cp']: C['cpo'], C['cp2']: C['cpo'],
      C['gd']: C['gdo'], C['gd2']: C['gdo'], C['th']: C['clo'], C['card']: C['cardo'], C['red']: C['cardo'], C['slv']: C['cardo'], '#26232c': '#0e0c11', '#3b3843': '#0e0c11'}
def E(L, cx, cy, rx, ry, col, th=0, only=None, cond=None):
    cs, sn = math.cos(th), math.sin(th); m = int(max(rx, ry)) + 2
    for j in range(int(cy - m), int(cy + m) + 1):
        for i in range(int(cx - m), int(cx + m) + 1):
            dx, dy = i + .5 - cx, j + .5 - cy; u = (dx * cs + dy * sn) / rx; v = (-dx * sn + dy * cs) / ry
            if u * u + v * v <= 1 and 0 <= i < W and 0 <= j < H and (only is None or L.get((i, j)) == only) and (cond is None or cond(i, j)): L[(i, j)] = col
def R(L, x, y, w, h, col):
    for j in range(y, y + h):
        for i in range(x, x + w): L[(i, j)] = col
def outline(L):
    add = []
    for j in range(H):
        for i in range(W):
            if (i, j) in L: continue
            for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                n = L.get((i + dx, j + dy))
                if n in OL: add.append((i, j, OL[n])); break
    for i, j, c in add: L[(i, j)] = c
    return L

# 金幣堆（座位）＋旁邊滾出來的兩枚
S = {}
E(S, 25, 54, 16, 5, C['gd']); E(S, 25, 51.5, 12, 3.2, C['gd'])
E(S, 25, 50.6, 9, 1.6, '#f7d873', only=C['gd'])
for (i, j) in [(13, 55), (17, 53), (21, 56), (29, 54), (33, 56), (37, 53), (25, 57), (19, 50), (31, 50)]: S[(i, j)] = C['gd2']
for (i, j) in [(14, 54), (22, 55), (30, 53), (36, 55), (26, 49)]: S[(i, j)] = '#fff1b0'
E(S, 6.5, 57.5, 2.4, 1.6, C['gd']); E(S, 44, 58, 2.4, 1.6, C['gd'])
outline(S)
# 金幣堆表面：一枚一枚帶邊的金幣（妹妹：要看得出是金幣，不是坐墊）
for (cx, cy) in [(14.5, 54.2), (20, 51.6), (29.5, 51.2), (35.5, 53.6), (24.5, 56.2), (10, 57.4), (40, 57)]:
    for i in range(int(cx - 2.5), int(cx + 3)):
        for j in range(int(cy - 1.5), int(cy + 2)):
            dx, dy = (i + .5 - cx) / 2.5, (j + .5 - cy) / 1.4
            d = dx * dx + dy * dy
            if d <= 1: S[(i, j)] = '#f7d873' if d < .35 else C['gd']
            elif d <= 1.9 and (i, j) in S: S[(i, j)] = C['gd2']
    S[(int(cx - 1), int(cy - 1))] = '#fff1b0'

# 身體：深咖啡斗篷，中間白長袍、兩條金邊
D = {}
E(D, 25, 42, 13.5, 9.5, C['cp'])
E(D, 25, 48, 12, 2.6, C['cp2'], only=C['cp'])
for j in range(33, 51):
    half = 2 + (j - 33) * 3 // 17
    for i in range(25 - half, 25 + half + 1):
        if (i, j) in D: D[(i, j)] = C['th']
    if (25 - half - 1, j) in D: D[(25 - half - 1, j)] = C['gd']
    if (25 + half + 1, j) in D: D[(25 + half + 1, j)] = C['gd']
for (i, j) in [(25, 37), (25, 41)]: D[(i, j)] = C['gd2']
# 腳
E(D, 20, 51.2, 2.4, 1, C['fur2']); E(D, 30, 51.2, 2.4, 1, C['fur2'])
outline(D)

# 頭巾：一整塊白布，從頭頂垂到肩膀
G = {}
E(G, 25, 22, 13.6, 12.4, C['cl'])
E(G, 13.8, 30.5, 3.2, 7, C['cl']); E(G, 36.2, 30.5, 3.2, 7, C['cl'])
E(G, 13, 33, 1.4, 4.6, C['cl2'], only=C['cl']); E(G, 37, 33, 1.4, 4.6, C['cl2'], only=C['cl'])
outline(G)

# 臉（從頭巾中間露出來；額頭那條邊中間微微往下尖）
F = {}
E(F, 25, 27.8, 11.2, 9.2, C['fur'], cond=lambda i, j: j >= 20 + (1 if abs(i + .5 - 25) <= 1.5 else 0))
E(F, 25, 30.6, 6.8, 4.3, C['mz'], only=C['fur'])

# 高高舉起來的右手（斗篷袖子，幾乎直的）＋手掌
A = {}
E(A, 41.8, 27.8, 7.6, 2.4, C['cp'], -1.3)
E(A, 44.2, 19.4, 2.3, 2.1, C['fur'])
outline(A)

# 黑卡（舉在頭頂上方）：橫的一張，金色晶片、一條淡金線、上緣一點反光
K = {}
R(K, 39, 8, 11, 8, '#26232c')
R(K, 39, 8, 11, 1, '#3b3843')
R(K, 41, 10, 3, 2, C['gd'])
for i in range(41, 48): K[(i, 14)] = C['gd2']
for (i, j) in [(45, 9), (46, 9), (47, 9), (48, 9)]: K[(i, j)] = '#6a6676'
outline(K)

L = {}
for lay in (S, D, G, K, A): L.update(lay)
# 臉蓋在頭巾上（不描外框：頭巾的邊就是臉的邊）
L.update(F)
# 手掌包住刮刮樂下緣
for (i, j) in [(43, 16), (44, 16), (45, 16), (43, 17)]: L[(i, j)] = C['fur']
# 袖口金邊、金錶
for (i, j) in [(42, 22), (43, 22), (41, 22), (42, 23)]: L[(i, j)] = C['gd']
L[(43, 23)] = '#fff1b0'

# 頭箍：兩圈黑繩繞在頭上（前面半圈）
for base in (12.6, 15.6):
    for i in range(12, 38):
        t = (i + .5 - 25) / 12.6
        if abs(t) >= 1: continue
        j = int(round(base + 2.2 * math.sqrt(1 - t * t)))
        if L.get((i, j)) in (C['cl'], C['cl2']): L[(i, j)] = C['ag']
for (i, j) in [(16, 14), (17, 14), (16, 17), (17, 17)]:
    if L.get((i, j)) == C['ag']: L[(i, j)] = C['ag2']

# 眼睛：笑眼「^」（妹妹：平的一條像在生氣）
for ex in (20, 29):
    L[(ex, 26)] = C['ink']; L[(ex - 1, 27)] = C['ink']; L[(ex + 1, 27)] = C['ink']
# 腮紅
for (i, j) in [(16, 29), (17, 29), (32, 29), (33, 29)]: L[(i, j)] = C['pk']
# 鼻子
L[(24, 28)] = C['ink']; L[(25, 28)] = C['ink']; L[(24, 27)] = '#7a5546'
# 嘴（小小的一條）和兩顆大門牙
for (i, j) in [(22, 30), (23, 30), (26, 30), (27, 30), (21, 29), (28, 29)]: L[(i, j)] = C['ink']
for (i, j) in [(24, 30), (25, 30), (24, 31), (25, 31), (24, 32), (25, 32)]: L[(i, j)] = C['tooth']
for (i, j) in [(23, 31), (23, 32), (26, 31), (26, 32), (24, 33), (25, 33)]: L[(i, j)] = C['mzo']
# 鬍鬚點點
for (i, j) in [(21, 32), (20, 31), (29, 32), (30, 31)]: L[(i, j)] = '#9a7656'

im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
for (i, j), c in L.items():
    if 0 <= i < W and 0 <= j < H: im.putpixel((i, j), tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,))
# 黑卡旁邊的金色閃光
for (i, j) in [(37, 5), (36, 6), (37, 6), (38, 6), (37, 7), (51, 6), (51, 17)]: im.putpixel((i, j), (255, 211, 106, 255))
bb = im.getbbox(); im = im.crop((0, bb[1], W, bb[3]))
im.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/ito.png'); print(im.size, bb)
