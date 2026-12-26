// 被爐.png：四邊坐滿、三個樣子、一天、寵物。node sheet.js 輸出.png
const L=require('./lib.js');(async()=>{const o=await L.open();const R=await o.p.evaluate(()=>{const Q=XiaodaoKotatsu,O={},Z=4;const V=XiaodaoAvatar;
 // 四個人照指定的樣子坐好：st 是四邊各幾秒
 const four=(c,rot,night,T,pet='pc3',w=100,h=74,z=Z)=>{const K=kota({h:night?21:15,c,rot,night,staff:[['st5',0,1,0],['st9',9,8,0]],pet,guest:true,fresh:false,m:12});const S=Q.seats(K.S.items.find(t=>t.key==='kt1')),A=K.A,me=A.me.find(w=>!w.guest),g=A.me.find(w=>w.guest);[[me,1],[g,2]].forEach(([w,n])=>{const s=w.S.seats.find(e=>e.id===S[n].id);Object.assign(w,{seat:s,sit:true,i:s.i,j:s.j,dir:s.dir,path:[],mv:null,todo:null,act:'tea',base:[7+n,7],hold:s.foot});w.st.kt={id:s.id,t0:w.ph-T[n],pre:0,end:1e9};if(w.duo){w.duo.greeted=true;w.duo.cool=99}});[[0,0],[1,3]].forEach(([k,n])=>{const w=A.walkers[k],s=S[n];Object.assign(w,{i:s.i,j:s.j,dir:s.dir,path:[],ktIn:true,pose:'',kt:{s,ph:'in',t:T[n],pre:0,n:k,r:1}})});const p=A.pets[0],sp=p.spots.find(e=>e.use==='kota');if(sp&&pet!=='none'){Object.assign(p,{spot:Object.assign({},sp,{out:sp.ent[0]}),act:'kota',ph:2,actT:30,i:sp.i,j:sp.j,path:[],move:null,goal:null,dir:0})}else p.i=p.j=9;K.step(.4,5);return K.crop(z,w,h).toDataURL()};
 O.c=[0,1,2].map(c=>four(c,c,false,[100,40,100,40])).concat([0,1,2].map(c=>four(c,c+1,true,[200,200,200,200])));O.r=[0,1,2,3].map(r=>four(r%3,r,false,[200,200,200,200],['pc1','ps1','pr1','pm1'][r]));
 O.s=[[5,5,5,5],[40,40,40,40],[70.3,70.3,70.3,70.3],[200,200,200,200]].map(T=>four(1,0,false,T,'pc2'));
 O.day=[[9,0],[12,1],[15,1],[21,1]].map(([h,p])=>{const K=kota({h,c:2,night:h>18,staff:[['st5',0,1,0],['st9',9,8,0]],pet:'pc3'});K.step(p?60:3);return K.crop(Z,100,74).toDataURL()});
 O.e=[0,1,2].map(c=>{const K=kota({h:10,c,me:false,pet:'pc1',fresh:false});K.A.pets[0].i=9;return K.crop(Z,64,50).toDataURL()});
 return O});
 const im=(u,t)=>`<div style="text-align:center;font-size:19px"><img src="${u}" style="display:block;image-rendering:pixelated;border-radius:4px">${t||''}</div>`,row=(t,s,L)=>`<div style="margin:0 0 22px"><b style="font-size:26px;letter-spacing:.12em">${t}</b> <span style="font-size:19px;color:#8e8070">${s}</span><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px">${L.join('')}</div></div>`;
 const N=['藏青小十字','磚紅格子','抹茶小花'];await o.page(`<div style="padding:26px 28px 8px;width:1636px"><div style="font-size:36px;letter-spacing:.2em;margin-bottom:4px">進得去、出不來的被爐</div><div style="font-size:19px;color:#8e8070;margin-bottom:20px">2×2・高級・$9,800・三色・還沒開放</div>`+
 row('四邊坐滿','轉四個方向都一樣坐得滿；四個人、一隻寵物',R.r.map((u,n)=>im(u,['黑貓','柴犬','白兔','黃狗'][n]+(n?'・轉 '+n+' 次':'・原本的方向'))))+
 row('三色','白天下午／晚上九點',R.c.map((u,n)=>im(u,N[n%3]+(n>2?'・晚上':'・白天'))+(n===2?'<i style="flex-basis:100%"></i>':'')))+
 row('坐久了','坐著 → 趴著 → 在被子裡轉一圈 → 只剩頭',R.s.map((u,n)=>im(u,['剛坐進去','半分鐘','一分鐘多','之後'][n])))+
 row('一天','時間到了，人就多一個',R.day.map((u,n)=>im(u,['早上：只有你','中午：多一隻貓','下午：雇員來收杯子','晚上：第二位來叫人'][n])))+
 row('空著的時候','一籃橘子跟著家具',R.e.map((u,n)=>im(u,N[n])))+'</div>',process.argv[2],1700);console.log('錯誤',o.errs.length);await o.close()})()
