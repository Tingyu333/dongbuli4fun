// 家庭美髮：整組擺一間、小人坐理髮椅和烘髮椅、站櫃台、貓當第四頂假髮。
//   node tools/xiaodao/salon/hero.js room 輸出   整間（白天、晚上，另外兩套地板壁紙）
//   node tools/xiaodao/salon/hero.js sit 輸出    人和貓，四個方向（在專案根目錄跑）
const L=require('../petgear/lib.js');(async()=>{const [,,W0,out]=process.argv,o=await L.open();
if(W0==='room'){const R=await o.p.evaluate(()=>{const X=XiaodaoRules,F=[['hs1',0,0,0,0],['hs10',4,0,0,0],['hs4',6,0,0,0],['hs3',8,0,0,1],['hs2',1,2,2,0],['hs2',3,2,0,1],['hs8',2,3,0,0],['hs9',6,3,0,0],['hs5',0,4,0,0],['hs7',0,7,3,0],['hs6',0,8,3,1],['hs11',5,8,0,0],['hs14',3,5,0,0],['hs12',-1,1,3,0],['hs13',-1,8,3,0]];
 F.forEach(([k,x,y,r],i)=>{const q=X.canPlace(mk(F.slice(0,i),6,'guest'),'guest',k,x,y,r);if(!q.ok)console.log(k,q.why)});const go=(n,st,c)=>shot(mk(F.map((f,i)=>c==null?f:[...f.slice(0,4),c]),6,'guest',st),{room:'guest',night:n,t:0});return [go(0,[29,25]),go(1,[29,25]),go(0,[30,26],2),go(0,[1,0],1)]});
 await o.page('<div style="display:grid;grid-template-columns:auto auto;gap:10px;width:max-content">'+R.map(r=>`<img src="${r[0]}" style="width:${r[1]*3}px;image-rendering:pixelated">`).join('')+'</div>',out,R[0][1]*6+10)}
else{const R=await o.p.evaluate(()=>{const PT=XiaodaoPets,V=XiaodaoAvatar,X=XiaodaoRules,G='gsuite',out=[];
for(const [k,rot,night] of [['hs2',0,0],['hs2',1,0],['hs2',2,0],['hs2',3,0],['hs4',0,0],['hs4',1,0],['hs4',2,0],['hs4',3,0],['hs11',0,0],['hs11',1,0],['hs11',2,0],['hs11',3,0],['hs10',0,0],['hs10',1,0],['hs10',2,0],['hs10',3,0],['hs6',0,0],['hs6',2,0],['hs4',0,1],['hs11',0,1]]){const S=mk([[k,4,4,rot,rot%3]],10,G),fi=X.floorsOf(S).findIndex(f=>f.rooms.some(r=>r.id===G));
 const A=XiaodaoIso.render(S,fi,G,{canvas:document.createElement('canvas'),z:1,night:!!night,staff:'anim',me:{who:{hs:rot&1?'curly':'bob',hair:V.HAIRS[1],skin:V.SKINS[0],iris:'brown',eye:'lash',face:'f',acc:{}},wear:{up:['top6',1],low:['bottom3',1]},items:[]},pets:[{id:'p1',key:'pc3',room:G}]}).staffAnim,me=A.me[0],s=me.S.seats[k==='hs6'?1:0];
 if(s){me.seat=s;me.i=s.i;me.j=s.j;me.dir=s.dir;me.sit=true;me.act=rot===3&&k!=='hs11'?'phone':'';me.secs=99;me.T=0;me.path=[];me.mv=null}else{me.i=8.5;me.j=1.5}
 const w=A.pets[0],sp=w.spots.find(e=>e.use==='wig');if(sp){w.spot=sp;w.i=sp.i;w.j=sp.j;w.z=sp.z;w.act='sleep';w.ph=1;w.path=[];w.move=null;w.dir=rot&1;w.redo=1}else{w.i=1.5;w.j=9.5;w.path=[]}
 const T1=PT.tick;PT.tick=()=>{};const c=document.createElement('canvas');c.width=A.W;c.height=A.H;const x=c.getContext('2d');x.drawImage(A.base,0,0);A.prev=[];A.last=null;A.frame(x,.02,()=>{});PT.tick=T1;
 const [cx,cy]=A.iso(5,5,0).map(Math.round),d=document.createElement('canvas');d.width=76;d.height=72;d.getContext('2d').drawImage(c,38-cx,50-cy);out.push([d.toDataURL(),k,rot,!!s,!!sp])}return out});
console.log(R.map(r=>r.slice(1).join()).join(' '));await o.page('<div style="display:flex;flex-wrap:wrap;gap:6px">'+R.map(r=>`<img src="${r[0]}" style="width:380px;image-rendering:pixelated">`).join('')+'</div>',out,1560)}
console.log('錯誤',o.errs.length);await o.close()})()
