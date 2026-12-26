# 重畫的幾個姿勢，一倍和三倍；另一張：輕便衣服 × 跳、趴、坐。python3 tools/xiaodao/photo/redo.py
import json,subprocess
from PIL import Image,ImageDraw,ImageFont
O='/home/claude/work/out/'
HEAD="global.window=globalThis;const B=process.cwd()+'/assets/xiaodao-';['rules','pets','avatar','pose'].forEach(f=>require(B+f+'.js'));const A=XiaodaoAvatar,P=XiaodaoPose;const F={hs:'long',hair:'#4f4a55',skin:'#f2cfae',iris:'brown',face:'f'},M={hs:'short',hair:'#6b4a3a',skin:'#f2cfae',iris:'brown',face:'m'},Q={hs:'bun',hair:'#6b4a3a',skin:'#dcaa80',iris:'brown',face:'f'},N={hs:'fade',hair:'#4f4a55',skin:'#a8714a',iris:'brown',face:'m'};"
def run(js): return json.loads(subprocess.run(['node','-e',HEAD+js],capture_output=True,text=True,check=True).stdout)
def spr(layers,w,h,ox):
    s=Image.new('RGBA',(w,h))
    for dx,px in layers:
        for x,y,c,*_ in px:
            a,b=ox+dx+x,h-4+y
            if 0<=a<w and 0<=b<h: s.putpixel((a,b),tuple(int(c[i:i+2],16) for i in (1,3,5))+(255,))
    return s
f=lambda s:ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',s,index=3)
D=run("""const f1={up:['top6',1],low:['bottom3',1]},m1={up:['top1',0],low:['bottom1',0]},f2={set:['cnyc2',0]},m2={up:['coat2',0],low:['bottom1',0]},f3={set:['plush2',0]},m3={set:['man3',0]};const S=(w,c,k,d,m={})=>[[0,A.pixels(w,c,P.opt(k,d,m,c))]];const G=(k,a,aw,b,bw)=>{const g=P.DUO.find(q=>q[0]===k)[2];return P.duo(k,a,b).map(([n,o])=>[Math.round((n-.5)*g),A.pixels(n?b:a,n?bw:aw,o)])};
console.log(JSON.stringify([['比 YA',S(F,f1,'ya',0),S(M,m1,'ya',1),S(Q,f2,'ya',0),S(N,m3,'ya',1)],['放空看窗外',S(F,f1,'gaze',0),S(M,m1,'gaze',1),S(Q,f2,'gaze',0),S(N,m3,'gaze',1)],['放輕鬆',S(F,f1,'pocket',0),S(M,m1,'pocket',1),S(Q,f2,'pocket',0),S(N,m3,'pocket',1)],['蹲下抱貓',S(F,f1,'hug',0,{pet:'pc2'}),S(M,m1,'hug',1,{pet:'pc4'}),S(Q,f2,'hug',0,{pet:'pc1'}),S(N,m3,'hug',1,{pet:'pc3'})],['背靠背',G('backs',F,f1,M,m1),G('backs',Q,f2,N,m2),G('backs',F,f3,N,m3),G('backs',M,m1,N,m3)],['搭肩',G('pal',F,f1,M,m1),G('pal',Q,f2,N,m2),G('pal',F,f3,N,m3),G('pal',M,m1,N,m3)]]))""")
W,H=46,50;im=Image.new('RGB',(1000,60+len(D)*(H*3+14)),'#f4efe6');d=ImageDraw.Draw(im);d.text((420,30),'三倍',font=f(22),fill='#6a645c',anchor='mm');d.text((860,30),'一倍',font=f(22),fill='#6a645c',anchor='mm')
for r,(t,*L) in enumerate(D):
    y=54+r*(H*3+14);d.text((64,y+H*3/2),t,font=f(20),fill='#4a4a4a',anchor='mm');d.rectangle((130,y,130+W*3*4+8,y+H*3),fill='#e9dfcb');d.rectangle((740,y,740+W*4+48,y+H),fill='#e9dfcb')
    for k,l in enumerate(L): s=spr(l,W,H,W//2);b=s.resize((W*3,H*3),0);im.paste(b,(134+k*W*3,y),b);im.paste(s,(744+k*(W+12),y),s)
im.save(O+'合照_姿勢_重畫.png')
C=run("""const L=[['bold1','音樂祭牛仔裝',F],['bold4','流蘇亮片短洋裝',Q],['fit4','單袖亮片短裙',F],['home5','連身泳衣',Q],['home4','泳褲',M],['cnyc5','大紅內褲',N]];console.log(JSON.stringify(L.map(([k,n,w])=>{const c=A.LOW.includes(k)?{up:['top3',0],low:[k,0]}:{set:[k,0]};return[n,...[['stand'],['jump'],['flop'],['floor']].map(([p])=>[[0,A.pixels(w,c,P.opt(p,0,{},c))]])]})))""")
W,H=[34,40,50,36],60;im=Image.new('RGB',(170+sum(W)*4+20,60+len(C)*(H*4-40+8)),'#f4efe6');d=ImageDraw.Draw(im);x=170
for w,t in zip(W,['站好','跳起來','累倒在地','坐在地上']): d.text((x+w*2,30),t,font=f(22),fill='#6a645c',anchor='mm');x+=w*4
for r,(t,*L) in enumerate(C):
    y=54+r*(H*4-32);d.text((84,y+100),t,font=f(20),fill='#4a4a4a',anchor='mm');d.rectangle((170,y,170+sum(W)*4,y+H*4-40),fill='#e9dfcb');x=170
    for w,l in zip(W,L): s=spr(l,w,H,14 if w==50 else w//2).resize((w*4,H*4),0).crop((0,40,w*4,H*4));im.paste(s,(x,y),s);x+=w*4
im.save(O+'合照_姿勢_輕便衣服.png')
