// 釣魚規則檢查：每天前四次剛好四樣各一次、兩次算一樣、同一樣不會連兩天講一樣的話。node tools/xiaodao/beach/catch.js [日期]
global.window=globalThis;require(process.cwd()+'/assets/xiaodao-beach.js');const B=XiaodaoBeach,ymd=d=>new Date(Date.UTC(2026,0,1)+d*864e5).toISOString().slice(0,10);
for(let i=0;i<8;i++){const c=B.catchOf(process.argv[2]||'2026-12-27',i);console.log(i+1,c.name,'｜',c.say.replace('|',''),c.letter,c.wait+' 秒')}
let bad=0,same=0,prev={};for(let d=0;d<1500;d++){const L=[0,1,2,3].map(n=>B.catchOf(ymd(d),n));if(new Set(L.map(c=>c.key)).size!==4||L.some((c,n)=>JSON.stringify(c)!==JSON.stringify(B.catchOf(ymd(d),n))||c.wait<4||c.wait>9))bad++;const now={};L.forEach(c=>{now[c.key]=c.say+c.letter;if(prev[c.key]===now[c.key])same++});prev=now}console.log('1500 天：不對',bad,'連兩天講一樣',same)
