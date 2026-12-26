// 柑仔店：站櫃台、坐長板凳、貓睡櫃台和收銀盒，四個方向。node tools/xiaodao/gama/hero.js 輸出（在專案根目錄跑）
const L=require('../petgear/lib.js');(async()=>{const o=await L.open();
const R=await o.p.evaluate(()=>{const PT=XiaodaoPets,V=XiaodaoAvatar,X=XiaodaoRules,G='gsuite',out=[];
for(const [rot,night,which] of [[0,0,0],[1,0,0],[2,0,0],[3,0,0],[0,0,1],[1,0,1],[2,0,1],[3,1,1]]){const S=mk(which?[['gm8',3,3,rot,1],['gm14',6,6,rot,0],['gm2',1,6,0,0]]:[['gm1',3,3,rot,rot%3]],10,G),fi=X.floorsOf(S).findIndex(f=>f.rooms.some(r=>r.id===G));
 const A=XiaodaoIso.render(S,fi,G,{canvas:document.createElement('canvas'),z:1,night:!!night,staff:'anim',me:{who:{hs:'bob',hair:V.HAIRS[1],skin:V.SKINS[0],iris:'brown',eye:'lash',face:'f',acc:{}},wear:{up:['top6',1],low:['bottom3',1]},items:[]},pets:[{id:'p1',key:'pc3',room:G}]}).staffAnim,me=A.me[0],s=me.S.seats[which&&rot===1?2:0];
 if(s){me.seat=s;me.i=s.i;me.j=s.j;me.dir=s.dir;me.sit=true;me.act=rot===3?'tea':'';me.secs=99;me.T=0;me.path=[];me.mv=null}
 const w=A.pets[0],sp=w.spots.find(e=>e.use===(which?'till':'desk'));if(sp){w.spot=sp;w.i=sp.i;w.j=sp.j;w.z=sp.z;w.act='sleep';w.ph=1;w.path=[];w.move=null;w.dir=rot&1;w.redo=1}
 const T1=PT.tick;PT.tick=()=>{};const c=document.createElement('canvas');c.width=A.W;c.height=A.H;const x=c.getContext('2d');x.drawImage(A.base,0,0);A.prev=[];A.last=null;A.frame(x,.02,()=>{});PT.tick=T1;
 const [cx,cy]=A.iso(which?5:4.2,which?5:4.2,0).map(Math.round),d=document.createElement('canvas');d.width=100;d.height=84;d.getContext('2d').drawImage(c,50-cx,52-cy);out.push([d.toDataURL(),rot,!!s,!!sp])}return out});
console.log(JSON.stringify(R.map(r=>r.slice(1))));await o.page('<div style="display:flex;flex-wrap:wrap;gap:6px">'+R.map(r=>`<img src="${r[0]}" style="width:400px;image-rendering:pixelated">`).join('')+'</div>',process.argv[2],1640);console.log('錯誤',o.errs.length);await o.close()})()
