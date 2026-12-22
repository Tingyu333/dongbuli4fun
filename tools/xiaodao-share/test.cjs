// 樣品屋規則的檢查：在專案根目錄跑 node tools/xiaodao-share/test.cjs [舊的 xiaodao-rules.js]。
// 有給舊檔就比一段「換佈置」新舊結果一樣；其他：套用後家具數量守恆、總價對、換回上一套回到原樣、再套不用錢、速度。
const fs=require('fs'),vm=require('vm'),path=require('path'),NEW=path.join(__dirname,'../../assets/xiaodao-rules.js'),BASE=process.argv[2]||NEW;
const load=t=>{const c={console,Date,Math,JSON};c.window=c;c.globalThis=c;vm.createContext(c);vm.runInContext(t+';this.__X=typeof XiaodaoRules!=="undefined"?XiaodaoRules:null',c);return c.__X};
const O=load(fs.readFileSync(BASE,'utf8')),N=load(fs.readFileSync(NEW,'utf8'));
O.setHouseMax(7);N.setHouseMax(7);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=n=>Math.floor(rnd()*n);
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('壞',m)}};
const strip=s=>JSON.stringify(s).replace(/\[\d{8},/g,'[T,').replace(/"t":\d{13}/g,'"t":0');
const keys=N.FURN_KEYS.filter(k=>!N.FURN[k].closed);
function mk(lv,rooms,per){let s=N.clean({v:1,items:N.fresh().items.filter(t=>t.key==='island').concat([{id:'f-house',key:'house',lv,in:'i1',at:'house'}])});let u=0;
 for(const rid of rooms){const rm=N.roomOf(s,rid);for(let i=0,c=0;i<per*30&&c<per;i++){const k=keys[ri(keys.length)],x=ri(rm.w+1)-1,y=ri(rm.h+1)-1,q=N.canPlace(s,rid,k,x,y,ri(4));if(q.ok){s.items.push({id:'u'+(++u),key:k,c:ri(N.FURN[k].colors.length),in:'room:'+rid,at:[x,y],rot:q.rot});c++}}}
 for(let i=0;i<20;i++){const k=keys[ri(keys.length)],c=ri(N.FURN[k].colors.length);if(!s.items.some(t=>t.id==='d-'+k+'-'+c))s.items.push({id:'d-'+k+'-'+c,key:k,c,in:'depot',qty:1+ri(3)})}return N.clean(s)}
const count=s=>{const m={};s.items.forEach(t=>{if(N.FURN[t.key])m[t.key+':'+t.c]=(m[t.key+':'+t.c]||0)+(t.in==='depot'?t.qty:1)});return m};
// 1 layload 新舊一樣
for(let i=0;i<150;i++){let s=mk(4+ri(4),['main','bed'],5+ri(25));for(const X of[O,N]){}
 let a=O.apply(s,{t:'laysave',room:'main',slot:0},0).state;const ids=a.items.filter(t=>t.in==='room:main');
 ids.slice(0,ri(ids.length)).forEach(t=>{const r=O.apply(a,{t:rnd()<.5?'stow':'stow',id:t.id},0);if(r.ok)a=r.state;if(rnd()<.4){const z=O.apply(a,{t:'sellf',k:t.key,c:t.c},0);if(z.ok)a=z.state}});
 const x=O.apply(a,{t:'layload',room:'main',slot:0},0),y=N.apply(a,{t:'layload',room:'main',slot:0},0);ok(strip(x)===strip(y),'layload '+i)}
// 2 套用：家具數量守恆、總價對、換回上一套回到原樣
let mx=0,totalT=0,n=0;
for(let i=0;i<300;i++){const src=mk(4+ri(4),['main'],5+ri(60)),m=N.showMake(src,'main');if(!m.ok)continue;const me=mk(4+ri(4),['main'],ri(40)),b=count(me),buy=rnd()<.6,before=JSON.stringify(me);
 const t=process.hrtime.bigint(),p=N.showPlan(me,m.D,{buy,fee:1000});const ms=Number(process.hrtime.bigint()-t)/1e6;mx=Math.max(mx,ms);totalT+=ms;n++;
 ok(JSON.stringify(me)===before,'不能改到原本的');if(!p.ok){ok(p.empty,'plan '+p.err);continue}
 const a=count(p.state),bought={};p.buys.forEach(e=>bought[e.k+':'+e.c]=(bought[e.k+':'+e.c]||0)+1);
 for(const k of new Set([...Object.keys(a),...Object.keys(b)]))ok((a[k]||0)===(b[k]||0)+(bought[k]||0),'數量 '+k);
 ok(p.total===p.buys.reduce((q,e)=>q+N.FURN[e.k].price,0)+p.deco+1000,'總價');ok(p.put+p.skip.length===p.n,'件數');ok(buy||!p.buys.length,'沒說要買');
 ok(strip(N.clean(p.state))===strip(p.state),'讀檔一樣');
 const bk=N.apply(p.state,{t:'layback',room:'main'},0);ok(bk.ok&&!bk.miss.length,'換回');const sig=s=>N.placedIn(s,'main').map(t=>[t.key,t.c,t.at,t.rot].join()).sort().join('|');ok(sig(bk.state)===sig(me),'換回原樣');
 const again=N.apply(bk.state,{t:'layback',room:'main'},0);ok(sig(again.state)===sig(p.state),'再換一次');
 const p2=N.showPlan(p.state,m.D,{buy:true,fee:0});ok(!buy||p2.total===0,'再套不用錢 '+p2.total)}
console.log('套用次數',n,'平均',(totalT/n).toFixed(2),'最慢',mx.toFixed(2),'ms');
// 3 最大的情況：滿家具的島
{let s=mk(7,['main','kitchen','dining','bed','study','guest','suite','closet','bath','roof','garden','tea'],70);const big=mk(7,['roof'],0);const cnt=N.furnCount(s);
 const g=mk(7,['garden'],0);let u=0;for(let y=0;y<14;y++)for(let x=0;x<20;x++){const q=N.canPlace(g,'garden','turf1',x,y,0);if(q.ok&&u<120)g.items.push({id:'u'+(++u),key:'turf1',c:0,in:'room:garden',at:[x,y],rot:0})}
 const m=N.showMake(g,'garden');const ts=[];for(let i=0;i<40;i++){const t=process.hrtime.bigint();N.showPlan(s,m.D,{buy:true,fee:0});ts.push(Number(process.hrtime.bigint()-t)/1e6)}ts.sort((a,b)=>a-b);console.log('大島',cnt,'件，套',m.D.list.length,'件：第一次以外中位',ts[20].toFixed(2),'最慢',ts[39].toFixed(2),'ms，存檔',JSON.stringify(s).length,'字')}
// 4 規矩
{const s=mk(7,['main'],3);ok(!N.showMake(s,'main').ok,'太少');ok(!N.showPlan(N.fresh(),{room:'garden',list:[{k:'turf1',c:0,at:[0,0],rot:0}]},{}).ok,'沒房間');ok(N.showPlan(s,null,{}).ok===false,'null');ok(N.showName('<b>加"班的人先坐啦啦啦')==='b加班的人先坐啦啦啦','名 '+N.showName('<b>加"班的人先坐啦啦啦'));
 const D={room:'main',list:[{k:'sofa1'},{k:'sofa5'}]};ok(N.showFee(D,0)===0&&N.showFee(D,1)===8100&&N.showCut(8100)===6480,'費 '+N.showFee(D,1));ok(N.showSame({room:'main',list:[{k:'a',at:[1,2]}]},{room:'main',list:[{k:'a',at:[1,2]}]})===100,'same')}
console.log(bad?'有 '+bad+' 個不對':'全部對');
const med=f=>{const a=[];for(let i=0;i<40;i++){const t=process.hrtime.bigint();f();a.push(Number(process.hrtime.bigint()-t)/1e6)}return a.sort((x,y)=>x-y)[20].toFixed(2)};
for(const per of [10,25,70]){const s=mk(7,['main','kitchen','dining','bed','study','guest','suite','closet','bath','roof','garden','tea'],per);const g=mk(7,['main'],25),m=N.showMake(g,'main'),id=s.items.find(t=>t.in==='room:main').id;
console.log(N.furnCount(s),'件的島：讀檔',med(()=>N.clean(JSON.parse(JSON.stringify(s)))),'收一件',med(()=>N.apply(s,{t:'stow',id},0)),'全部收回',med(()=>N.apply(s,{t:'clear',room:'main'},0)),'套25件',med(()=>N.showPlan(s,m.D,{buy:true})))}
