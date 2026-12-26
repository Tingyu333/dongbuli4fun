# 合照的姿勢總表（男女各一、三套衣服）。在專案根目錄跑：python3 tools/xiaodao/photo/sheet.py [輸出.png]
import json,subprocess,sys,os
from PIL import Image,ImageDraw,ImageFont
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/work/out/合照_姿勢.png';Z=4
JS="""global.window=globalThis;const B=process.cwd()+'/assets/xiaodao-';['rules','pets','avatar','pose'].forEach(f=>require(B+f+'.js'));const A=XiaodaoAvatar,P=XiaodaoPose;
const W=[[{who:{hs:'long',hair:'#4f4a55',skin:'#f2cfae',iris:'brown',face:'f'},wear:{up:['top6',1],low:['bottom3',1]}},{who:{hs:'short',hair:'#6b4a3a',skin:'#f2cfae',iris:'brown',face:'m'},wear:{up:['top1',0],low:['bottom1',0]}}],
[{who:{hs:'bun',hair:'#6b4a3a',skin:'#dcaa80',iris:'brown',face:'f'},wear:{set:['cnyc2',0]}},{who:{hs:'fade',hair:'#4f4a55',skin:'#dcaa80',iris:'brown',face:'m'},wear:{up:['coat2',0],low:['bottom1',0]}}],
[{who:{hs:'bob',hair:'#4f4a55',skin:'#f2cfae',iris:'brown',face:'f'},wear:{set:['plush2',0]}},{who:{hs:'mid',hair:'#4f4a55',skin:'#a8714a',iris:'brown',face:'m'},wear:{set:['man3',0]}}]];
const solo=W.map(p=>p.map((q,n)=>P.SOLO.map(([k])=>A.pixels(q.who,q.wear,P.opt(k,n,k==='hug'?{pet:['pc2','pc4'][n]}:{},q.wear)))));const duo=W.map(p=>P.DUO.map(([k,,g])=>{return{g,L:P.duo(k,p[0].who,p[1].who).map(([n,o])=>[n,A.pixels(p[n].who,p[n].wear,o)])}}));console.log(JSON.stringify({solo,duo,SN:P.SOLO.map(q=>q[1]),DN:P.DUO.map(q=>q[1])}))"""
D=json.loads(subprocess.run(['node','-e',JS],capture_output=True,text=True,check=True).stdout)
def put(im,px,ox,oy):
    for x,y,c,*_ in px:
        a,b=ox+x,oy+y
        if 0<=a<im.width and 0<=b<im.height: im.putpixel((a,b),tuple(int(c[i:i+2],16) for i in (1,3,5)))
f=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',s,index=3)
CW,CH=44,54;n=len(D['SN']);W0=n*CW;rows=[]
for s in range(3):
    for g in range(2):
        im=Image.new('RGB',(W0,CH),'#e9dfcb' if g==0 else '#e2d6bf')
        for k in range(n): put(im,D['solo'][s][g][k],k*CW+(22 if k!=n-1 else (12 if g==0 else 32)),CH-5)
        rows.append(im)
for s in range(3):
    im=Image.new('RGB',(W0,CH),'#e9dfcb')
    for k,d in enumerate(D['duo'][s]): c=k*W0//4+W0//8;h=d['g']//2;[put(im,q,c-h+n*d['g'],CH-5) for n,q in d['L']]
    rows.append(im)
T=Image.new('RGB',(W0*Z,(CH*Z+6)*9+90),'#f4efe6');dr=ImageDraw.Draw(T);y=44
for k,t in enumerate(D['SN']): dr.text((k*CW*Z+CW*Z/2,22),t,font=f(24),fill='#4a4a4a',anchor='mm')
for i,im in enumerate(rows):
    if i==6:
        for k,t in enumerate(D['DN']): dr.text((k*W0*Z/4+W0*Z/8,y+20),t,font=f(24),fill='#4a4a4a',anchor='mm')
        y+=44
    T.paste(im.resize((im.width*Z,im.height*Z),0),(0,y));y+=CH*Z+6
T.save(OUT);print(T.size)
