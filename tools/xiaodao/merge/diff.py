# 比兩邊的截圖和紀錄。python3 tools/xiaodao/merge/diff.py <main 輸出> <合併 輸出>
import sys,json,glob,os
from PIL import Image,ImageChops
a,b=sys.argv[1:3];A,B=[json.load(open(p+'/log.json')) for p in (a,b)]
for f in sorted(glob.glob(a+'/*.png')):
    n=os.path.basename(f);g=b+'/'+n
    if not os.path.exists(g): print('少了',n);continue
    p,q=Image.open(f).convert('RGB'),Image.open(g).convert('RGB');d=ImageChops.difference(p,q).getbbox() if p.size==q.size else 'size';
    if d: print('畫面不同',n,d)
print('畫面比了',len(glob.glob(a+'/*.png')),'張');t=[k for k in set(A['texts'])|set(B['texts']) if A['texts'].get(k)!=B['texts'].get(k)];print('文字比了',len(A['texts']),'段，不同',t)
for k in ('files','sent'): print({'files':'載的檔','sent':'送出去的'}[k],'多',sorted(set(B[k])-set(A[k])),'少',sorted(set(A[k])-set(B[k])),'共',len(B[k]))
print('錯誤',A['errs'],B['errs'])
