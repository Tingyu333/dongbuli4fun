# 每一件衣服 × 坐、抱貓、累倒、跳，看裙子有沒有蓋好。python3 tools/xiaodao/photo/sweep.py [輸出.png]
import json,subprocess,sys
from PIL import Image,ImageDraw
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/sweep.png';Z=2
JS="""global.window=globalThis;const B=process.cwd()+'/assets/xiaodao-';['rules','pets','avatar','pose'].forEach(f=>require(B+f+'.js'));const A=XiaodaoAvatar,P=XiaodaoPose;const w=[...A.CLOTHES.map(k=>[k,{set:[k,0]}]),...A.LOW.map(k=>[k,{up:['top1',0],low:[k,0]}]),...A.UP.map(k=>[k,{up:[k,0],low:['bottom1',0]}])];
console.log(JSON.stringify(w.map(([n,c],i)=>[n,['floor','hug','flop','jump','gaze'].map(k=>A.pixels({hs:A.HS[i%15],hair:'#4f4a55',skin:'#f2cfae',iris:'brown',face:i%2?'m':'f'},c,P.opt(k,0,k==='hug'?{pet:'pc4'}:{},c)))])))"""
D=json.loads(subprocess.run(['node','-e',JS],capture_output=True,text=True,check=True,).stdout)
CW,CH=[34,30,42,32,30],52;S=sum(CW);per=5;im=Image.new('RGB',(S*per,CH*((len(D)+per-1)//per)),'#e2d3b4')
for i,(n,L) in enumerate(D):
    x0=(i%per)*S;y0=i//per*CH
    for k,px in enumerate(L):
        ox=x0+sum(CW[:k])+(13 if k==2 else CW[k]//2)
        for x,y,c,*_ in px:
            a,b=ox+x,y0+CH-4+y
            if 0<=a<im.width and 0<=b<im.height: im.putpixel((a,b),tuple(int(c[j:j+2],16) for j in (1,3,5)))
im=im.resize((im.width*Z,im.height*Z),0);d=ImageDraw.Draw(im)
for i,(n,_) in enumerate(D): d.text(((i%per)*S*Z+4,i//per*CH*Z+2),n,fill='#4a4a4a')
im.save(OUT);print(im.size,len(D))
