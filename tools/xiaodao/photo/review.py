# 合照複看圖：姿勢放大四倍＋真網頁截圖。先跑 page.js 的 home、nome、visit、visitdoor，再 python3 tools/xiaodao/photo/review.py
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'redo.py'),encoding='utf8').read().split('D=run(')[0];exec(src)
R=run("""const f1={up:['top6',1],low:['bottom3',1]},m1={up:['top1',0],low:['bottom1',0]},f2={set:['cnyc2',0]},m3={set:['man3',0]},S=(w,c,k,d,m={})=>[[0,A.pixels(w,c,P.opt(k,d,m,c))]],G=(k,a,aw,b,bw)=>{const g=P.DUO.find(q=>q[0]===k)[2];return P.duo(k,a,b).map(([n,o])=>[Math.round((n-.5)*g),A.pixels(n?b:a,n?bw:aw,o)])};
console.log(JSON.stringify([[['放空・長髮',S(F,f1,'gaze',0)],['放空・短髮',S(M,m1,'gaze',1)],['放空・丸子頭',S(Q,f2,'gaze',0)],['放空・平頭',S(N,m3,'gaze',1)]],[['抱三花貓',S(F,f1,'hug',0,{pet:'pc2'})],['抱白貓',S(M,m1,'hug',1,{pet:'pc4'})],['抱黑貓',S(Q,f2,'hug',0,{pet:'pc1'})],['抱賓士貓',S(N,m3,'hug',1,{pet:'pc3'})]],[['坐・泳衣',S(Q,{set:['home5',0]},'floor',0)],['坐・泳褲',S(M,{set:['home4',0]},'floor',1)],['坐・亮片短裙',S(F,{set:['fit4',0]},'floor',0)],['坐・毛衣百褶裙',S(F,f1,'floor',0)]],[['亮片短裙・站',S(F,{set:['fit4',0]},'stand',0)],['亮片短裙・跳',S(F,{set:['fit4',0]},'jump',0)],['比 YA',S(F,f1,'ya',0)],['背靠背',G('backs',F,f1,M,m1)]]]))""")
Z=4;W,H=52,54;CW,CH=W*Z,H*Z+34;left=20+CW*4+24
shots=[('沒照過鏡子','/tmp/ph_nome_1.png'),('拍完選字','/tmp/ph_home_2.png'),('朋友家（12 倍）','/tmp/ph_visit_1.png'),('家門口（8 倍）','/tmp/ph_visitdoor_1.png')];SW,SH=375,667
im=Image.new('RGB',(left+2*(SW+14)+6,max(20+4*(CH+10),20+2*(SH+44))),'#f4efe6');d=ImageDraw.Draw(im)
for r,L in enumerate(R):
    for k,(t,l) in enumerate(L):
        x,y=20+k*CW,20+r*(CH+10);d.rectangle((x,y+32,x+CW-8,y+CH-2),fill='#d9c7a2');d.text((x+CW/2-4,y+16),t,font=f(20),fill='#4a4a4a',anchor='mm');b=spr(l,W-2,H,W//2-1).resize(((W-2)*Z,H*Z),0);im.paste(b,(x,y+32),b)
for k,(t,p) in enumerate(shots): x,y=left+k%2*(SW+14),20+k//2*(SH+44);d.text((x+SW/2,y+16),t,font=f(20),fill='#4a4a4a',anchor='mm');im.paste(Image.open(p).convert('RGB').resize((SW,SH)),(x,y+34))
im.save(O+'合照_複看.png');print(im.size)
