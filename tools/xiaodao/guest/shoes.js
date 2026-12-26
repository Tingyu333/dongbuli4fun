// 來坐啦：六款鞋放大、原寸。node tools/xiaodao/guest/shoes.js 輸出（在專案根目錄跑）
const L=require('../photo/lib.js');(async()=>{const o=await L.open(process.cwd(),['rules','avatar','me','guest']);
const u=await o.p.evaluate(()=>{const G=XiaodaoGuest,c=document.createElement('canvas');c.width=1320;c.height=620;const x=c.getContext('2d');x.fillStyle='#d8c3a0';x.fillRect(0,0,1320,620);x.font='22px sans-serif';
G.KINDS.forEach((k,n)=>{[0,1,2].forEach(q=>{const z=q?5:10,cx=n*220+110,cy=q?300+(q-1)*110:130;G.shoes(k,q).forEach(([a,b,col])=>{x.fillStyle=col;x.fillRect(cx+a*z-(q?20:0),cy+b*z,z,z)})});G.shoes(k,0).forEach(([a,b,col])=>{x.fillStyle=col;x.fillRect(n*220+80+a*2,520+b*2,2,2);x.fillRect(n*220+140+a,520+b,1,1)});x.fillStyle='#4a4a4a';x.fillText(G.SHOE[k].n,n*220+80,590)});return c.toDataURL()});
o.save(u,process.argv[2]);await o.close()})()
