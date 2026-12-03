# 雅鴨的像素圖（assets/company/yaya.png）：EV=B python3 docs/plans/company/yaya-sprite.py assets/company/yaya.png（2026-12-03，妹妹看兩輪後定稿）
import math, sys
from PIL import Image
W,H=52,60
C=dict(bd='#f5eefc',bd2='#e2d2f2',bdo='#a08fc0',bk='#f59a7c',bk2='#dc775c',bko='#a24f3a',rb='#9c74de',rb2='#7b55c4',rbo='#4c3184',
       ht='#b88af2',ht2='#8c5ad8',hto='#55308f',st='#ddd5ea',sto='#8f84a6',seat='#a888dc',seat2='#8a68c6',seato='#4c3184',ch='#c9d2da',ch2='#9fb0c0',cho='#5d6f80',
       ink='#2a2433',pk='#f7a8b8',ft='#f59a7c',ftd='#a24f3a',card='#f6eaff',cardo='#7b55c4')
OL={C['bd']:C['bdo'],C['bd2']:C['bdo'],C['bk']:C['bko'],C['bk2']:C['bko'],C['rb']:C['rbo'],C['rb2']:C['rbo'],C['ht']:C['hto'],C['ht2']:C['hto'],
    C['st']:C['sto'],C['seat']:C['seato'],C['seat2']:C['seato'],C['ch']:C['cho'],C['ch2']:C['cho'],C['ft']:C['ftd']}
def layer(): return {}
def E(L,cx,cy,rx,ry,col,th=0,only=None):
  cs,sn=math.cos(th),math.sin(th); m=int(max(rx,ry))+2
  for j in range(int(cy-m),int(cy+m)+1):
    for i in range(int(cx-m),int(cx+m)+1):
      dx,dy=i+.5-cx,j+.5-cy; u=(dx*cs+dy*sn)/rx; v=(-dx*sn+dy*cs)/ry
      if u*u+v*v<=1 and 0<=i<W and 0<=j<H and (only is None or L.get((i,j))==only): L[(i,j)]=col
def R(L,x,y,w,h,col):
  for j in range(y,y+h):
    for i in range(x,x+w): L[(i,j)]=col
def outline(L):
  add=[]
  for j in range(H):
    for i in range(W):
      if (i,j) in L: continue
      for dx,dy in ((0,1),(0,-1),(1,0),(-1,0)):
        n=L.get((i+dx,j+dy))
        if n in OL: add.append((i,j,OL[n])); break
  for i,j,c in add: L[(i,j)]=c
  return L
# 小圓凳
S=layer(); E(S,24,52.2,11,2.4,C['seat']); E(S,24,52.8,9.5,1.3,C['seat2'],only=C['seat']); R(S,23,55,3,3,C['ch']); R(S,25,55,1,3,C['ch2']); E(S,24.5,58.5,6,1.3,C['ch']); outline(S)
# 身體＋頭（頭大、身體圓、頭直接坐在身體上）
D=layer()
E(D,26,43,13.5,8,C['bd']); E(D,38.5,38,4.2,2.4,C['bd'],-.8); E(D,41,35,2.2,1.5,C['bd'],-1.1)
E(D,19,28.4,10.4,10.4,C['bd'])
E(D,27.5,47.6,11,2.3,C['bd2'],only=C['bd'])
E(D,7.6,31,4.4,2.2,C['bk'],.05); E(D,8.2,32.6,3.4,1,C['bk2'],.05)
E(D,20,50.6,2.3,.9,C['ft']); E(D,28,50.6,2.3,.9,C['ft'])
outline(D)
# 舉起來的翅膀（胸口這邊，往右上舉）
Wg=layer(); E(Wg,31,34,6.4,3.1,C['bd'],-1.0); E(Wg,31.8,35.2,4.6,1.6,C['bd2'],-1.0,only=C['bd']); outline(Wg)
# 應援燈：棒子從翅膀尖出發、短一點、微微往外斜
Sk=layer()
for k in range(11): R(Sk,34+(k*3)//11,28-k,2,1,C['st'])
HT=['.XX.XX.','XXXXXXX','XXXXXXX','XXXXXXX','.XXXXX.','..XXX..','...X...']
for j,row in enumerate(HT):
  for i,ch in enumerate(row):
    if ch=='X': Sk[(33+i,10+j)]=C['ht']
for (i,j) in [(38,12),(38,13),(37,14),(38,14),(36,15),(37,15)]: Sk[(i,j)]=C['ht2']
outline(Sk)
# 蝴蝶結（縮小）＋中間 3×3 的結
B=layer(); E(B,14.8,18.2,3.8,2.4,C['rb'],.35); E(B,23.6,18.2,3.8,2.4,C['rb'],-.35); R(B,18,17,3,3,C['rb'])
E(B,14,18.8,1.8,1,C['rb2'],.35,only=C['rb']); E(B,24.4,18.8,1.8,1,C['rb2'],-.35,only=C['rb'])
for (i,j) in [(18,20),(17,21),(20,20),(21,21)]: B[(i,j)]=C['rb']
outline(B)
L={}
for lay in (S,D,Sk,Wg,B): L.update(lay)
# 翅膀尖包住棒子下端
for (i,j) in [(34,28),(35,28),(34,29)]: L[(i,j)]=C['bd']
# 珍珠：2×2 白，一格淡紫陰影，外圈是結的深紫
L[(19,18)]='#ffffff'; L[(18,18)]='#ffffff'; L[(18,17)]='#ffffff'; L[(19,17)]='#ece2f8'
for (i,j) in [(17,16),(18,16),(19,16),(20,16),(17,19),(18,19),(19,19),(20,19),(17,17),(17,18),(20,17),(20,18)]: L[(i,j)]=C['rbo']
# 眼睛（2×3 完整、亮點在裡面左上）、睫毛（外側貼著眼睛上角）、腮紅
import os
EV=os.environ.get('EV','A')
for ex in (15,21):
  for j in range(27,30):
    for i in (ex,ex+1): L[(i,j)]=C['ink']
  if EV=='B': L[(ex+1,27)]='#ffffff'
  if EV in ('C','D'): L[(ex,27)]='#ffffff' if EV=='D' else C['ink']
if EV=='C': L[(14,26)]=C['ink']; L[(23,26)]=C['ink']
if EV=='D': L[(14,26)]=C['ink']; L[(23,26)]=C['ink']
L[(13,31)]=C['pk']; L[(14,31)]=C['pk']; L[(23,31)]=C['pk']; L[(24,31)]=C['pk']
# 掛繩（胸前 U 字，跟脖子外框分開）＋卡套（淡粉紫、紫色小愛心、左下一點粉紅）
for (i,j) in [(14,35),(15,36),(16,37),(23,35),(22,36),(21,37)]: L[(i,j)]=C['rb2']
for j in range(38,44):
  for i in range(15,22): L[(i,j)]=C['cardo'] if (i in (15,21) or j in (38,43)) else C['card']
for (i,j) in [(17,39),(19,39),(17,40),(18,40),(19,40),(18,41),(20,39),(20,40),(19,41)]: pass
for (i,j) in [(17,39),(19,39),(16,40),(17,40),(18,40),(19,40),(20,40),(17,41),(18,41),(19,41),(18,42)]: L[(i,j)]='#ee7fa6'
L[(17,40)]='#ffc3d6'
# 愛心亮點、光暈、星星
L[(34,11)]='#ffffff'; L[(34,12)]='#ffffff'; L[(35,11)]='#ffffff'
im=Image.new('RGBA',(W,H),(0,0,0,0))
glow=[(32,9),(40,9),(31,12),(41,12),(32,15),(40,15),(36,8),(36,18),(33,8),(39,8)]
for (i,j) in glow:
  if (i,j) not in L: im.putpixel((i,j),(196,160,255,110))
for (i,j),c in L.items():
  if 0<=i<W and 0<=j<H: im.putpixel((i,j),tuple(int(c[k:k+2],16) for k in (1,3,5))+(255,))
for (i,j,c) in [(44,6,(255,211,106,255)),(43,7,(255,211,106,255)),(44,7,(255,211,106,255)),(45,7,(255,211,106,255)),(44,8,(255,211,106,255)),(30,9,(201,176,255,255)),(45,16,(201,176,255,255))]: im.putpixel((i,j),c)
bb=im.getbbox(); im=im.crop((0,bb[1],W,bb[3]))
im.save(sys.argv[1] if len(sys.argv)>1 else '/tmp/ya/yaya.png'); print(im.size, bb)
