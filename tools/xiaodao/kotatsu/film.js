// 被爐.gif：從早到晚慢慢坐滿。node film.js 輸出.gif
const L=require('./lib.js'),{spawnSync}=require('child_process'),FPS=8;(async()=>{const o=await L.open();const F=await o.p.evaluate(FPS=>{const Z=5,W=112,H=84,out=[];seed(5);const K=kota({h:9,fresh:false,c:0,staff:[['st5',0,1,0],['st9',9,8,0]],pet:'pc3'});K.log=[];const A=()=>K.A,me=()=>(A().me||[]).find(w=>!w.guest),gu=()=>(A().me||[]).find(w=>w.guest),st=k=>A().walkers.find(w=>w.key===k),pet=()=>A().pets[0];
 let cap='',say='',sayN=0;const shot=()=>{const n=K.log.length;while(sayN<n){const [w,t]=K.log[sayN++];say=t.replace('|','');shot.t=26;}const c=K.crop(Z,W,H),x=c.getContext('2d');x.font='500 19px "Noto Sans CJK TC",sans-serif';x.textBaseline='middle';const tag=(t,X,Y,bg,fg)=>{const w=x.measureText(t).width+22;x.fillStyle=bg;x.fillRect(X,Y,w,32);x.fillStyle=fg;x.fillText(t,X+11,Y+17)};tag(cap,12,12,'rgba(44,44,44,.86)','#fcfaf8');if(shot.t-->0&&say)tag('「'+say+'」',12,H*Z-46,'rgba(252,250,248,.94)','#4a4a4a');return c.toDataURL('image/png')};
 const until=(f,pre,post,sp=2,max=1500)=>{const ring=[];for(let n=0;n<max&&!f();n++){K.step(sp/FPS,FPS/sp);ring.push(shot());if(ring.length>pre*FPS/1)ring.shift()}out.push(...ring);for(let n=0;n<post*FPS;n++){K.step(sp/FPS,FPS/sp);out.push(shot())}},pass=s=>{K.step(s,5);sayN=K.log.length;say='';shot.t=0};
 const tap=t=>{K.log.push(['我',t])};
 cap='早上 9:00';until(()=>me().seat&&me().sit,1.5,2);tap('再五分鐘。剛剛那個不算');until(()=>0,3,0,2,24);pass(26);
 cap='早上 10:40';until(()=>0,3,0,2,20);K.setH(12,10);sayN=K.log.length;
 cap='中午 12:10';until(()=>pet().act==='kota',1.8,3);K.setH(14,30);sayN=K.log.length;
 cap='下午 2:30';until(()=>st('st5').ktIn,4,4.5);pass(40);K.setH(16,20);K.call();
 cap='下午 4:20・朋友來了';until(()=>gu()&&gu().seat&&gu().seat.kt&&gu().sit,3,3);pass(60);K.setH(18,30);K.dark();sayN=K.log.length;
 cap='晚上 6:30';until(()=>st('st9').ktIn,4,4);pass(80);K.setH(21,0);
 cap='晚上 9:00';tap('我起來了。（沒有起來）');until(()=>0,6,0,1.4,48);return [out,K.who(),K.log]},FPS);
 console.log(F[0].length,JSON.stringify(F[1]),F[2].map(q=>q.join('：')).join('／'));const buf=Buffer.concat(F[0].map(u=>Buffer.from(u.split(',')[1],'base64')));const r=spawnSync('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(FPS),'-c:v','png','-i','-','-vf','split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle','-loop','0',process.argv[2]],{input:buf,maxBuffer:1e9});console.log(String(r.stderr));await o.close()})()
