/* Apex After Dark — deterministic course geometry and fixed-step driving. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
const wrap=(n,m)=>((n%m)+m)%m;
const TRACKS=[
{id:'harbor',name:'Harbor Lights',region:'01 / DOCKLANDS',color:'#61e8f0',ground:'#102930',road:'#232e39',width:100,laps:2,points:[[320,620],[695,620],[1000,560],[1060,365],[930,220],[733,272],[590,171],[331,158],[146,273],[133,481]]},
{id:'desert',name:'Ember Basin',region:'02 / BADLANDS',color:'#ffa468',ground:'#38241e',road:'#322b34',width:91,laps:2,points:[[280,608],[527,642],[727,625],[981,536],[1049,362],[911,302],[722,383],[597,354],[601,189],[438,137],[218,204],[117,394]]},
{id:'summit',name:'Aurora Pass',region:'03 / HIGH COUNTRY',color:'#b5a5ff',ground:'#1b253c',road:'#252c42',width:87,laps:3,points:[[330,637],[631,642],[943,619],[1065,461],[950,385],[800,450],[661,425],[624,321],[808,236],[748,129],[456,134],[190,185],[119,380],[221,444],[367,390],[452,452]]}
];
const CARS=[
{name:'ION',color:'#ddfa66',top:310,acc:153,grip:1},
{name:'PULSE',color:'#62e9f0',top:289,acc:177,grip:1.18},
{name:'VOLT',color:'#ff93b7',top:329,acc:139,grip:.88}
];
function course(track){
 const p=track.points, samples=[]; let length=0;
 for(let i=0;i<p.length;i++)for(let k=0;k<32;k++){
  const [a,b,c,d]=[-1,0,1,2].map(j=>p[wrap(i+j,p.length)]),t=k/32;
  const cat=(j)=>.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t*t*t);
  const x=cat(0),y=cat(1),last=samples.at(-1); if(last)length+=Math.hypot(x-last.x,y-last.y);samples.push({x,y,s:length});
 }
 const start=samples[0],last=samples.at(-1);length+=Math.hypot(start.x-last.x,start.y-last.y);
 const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 for(let i=0;i<samples.length;i++){const cur=samples[i],a=samples[wrap(i-3,samples.length)],b=samples[wrap(i+3,samples.length)];cur.a=angle(a,b);cur.bend=wrap(angle(cur,b)-angle(a,cur)+Math.PI,2*Math.PI)-Math.PI;cur.bend/=Math.max(12,Math.hypot(b.x-a.x,b.y-a.y));}
 function at(distance,lateral=0){
  const z=wrap(distance,length);let low=0,high=samples.length;
  while(low+1<high){const m=(high+low)>>1;if(samples[m].s<=z)low=m;else high=m;}
  const a=samples[low],b=samples[high%samples.length],t=(z-a.s)/((high===samples.length?length:b.s)-a.s);
  const heading=a.a+(wrap(b.a-a.a+Math.PI,Math.PI*2)-Math.PI)*t;
  return {x:mix(a.x,b.x,t)-Math.sin(heading)*lateral,y:mix(a.y,b.y,t)+Math.cos(heading)*lateral,a:heading,bend:mix(a.bend,b.bend,t)};
 }
 return {...track,samples,length,at,pads:[{s:length*.27,l:-track.width*.21},{s:length*.52,l:track.width*.22},{s:length*.77,l:-track.width*.15}],goals:[length/320+.38,length/300+.36,length/255+.55]};
}
const COURSES=TRACKS.map(course);
const names=['NYX','ROOK','FUSE','ECHO','MICA'], colors=['#fb75ac','#ff9c62','#7aa7ff','#c39aff','#63ebee'];
function create(track,mode,car,options={}){
 const player={name:'YOU',s:0,l:0,v:0,lat:0,energy:39,color:car.color,car,slow:0,flash:0};
 const rivals=mode==='race'?names.map((name,i)=>({name,color:colors[i],s:70-i*11,l:i%2===0?-22:25,v:0,finish:null})): [];
 const lapCount=mode==='race'?track.laps:1;
 return {track,mode,options,player,rivals,lapCount,time:0,bestLap:0,lastLap:0,lap:1,position:rivals.length+1,padLaps:{},lastHit:0,lastPad:0,finished:false,boosting:false,finishDistance:lapCount*track.length,goals:track.goals};
}
function step(r,input,dt){
 if(r.finished)return;
 const {player:p,track:t,options:o}=r;
 r.time+=dt;p.slow=Math.max(0,p.slow-dt);p.flash=Math.max(0,p.flash-dt);
 const road=Math.abs(p.l)<t.width*.5, steer=Number(!!input.right)-Number(!!input.left), grip=p.car.grip*(o.assist===false?1:1.5);
 r.boosting=!!input.boost&&p.energy>1&&p.v>90&&road&&input.gas&&!input.brake;
 const edge=t.at(p.s+15).bend, lateralTarget=steer*(85+p.v*.35)*grip - edge*p.v*p.v*(o.assist===false?.064:.038)/p.car.grip;
 const balanced=o.assist!==false&&!steer? -p.l*(road?.65:1.2):0;
 p.lat=mix(p.lat,clamp(lateralTarget+balanced,-215,215),1-Math.exp(-dt*(input.brake?10:6)));
 p.l=clamp(p.l+p.lat*dt*clamp(p.v/85,0,1),-t.width*.77,t.width*.77);
 const top=(r.boosting?p.car.top+92:p.car.top)*(road?1:.47)*(p.slow?.8:1);
 const acc=input.brake?-395:input.gas?p.car.acc*(r.boosting?2:1):(-37-p.v*.18);
 p.v=clamp(p.v+(acc-Math.max(0,p.v-top)*6.5)*dt,0,p.car.top+100);
 if(input.brake)p.v=Math.max(0,p.v);
 p.energy=clamp(p.energy+dt*(r.boosting?-39:(Math.abs(edge)>.003&&input.brake&&steer&&p.v>90?25:road?4:0)),0,100);
 const prev=p.s;p.s+=p.v*dt;
 t.pads.forEach((pad,i)=>{
  const n=Math.floor((p.s-pad.s+16)/t.length);
  if(n<0||r.padLaps[i]===n||Math.abs(p.s-(n*t.length+pad.s))>16||Math.abs(p.l-pad.l)>19)return;
  r.padLaps[i]=n;p.energy=Math.min(100,p.energy+29);r.lastPad=r.time;
 });
 for(let i=0;i<r.rivals.length;i++){
  const a=r.rivals[i], speedFactor=o.difficulty==='pro'?1:o.difficulty==='rookie'?.80:.91;
  const b=t.at(a.s+43).bend,target=(359-i*10+Math.sin(a.s*.004+i)*12-Math.min(58,Math.abs(b)*3900))*speedFactor;
  a.v=mix(a.v,target,1-Math.exp(-dt*(i===0?1.26:1.12)));
  const targetLane=(i%2===0?-19:21)+Math.sin(a.s/t.length*9+i*.91)*11;
  a.l=mix(a.l,targetLane,Math.min(1,dt*2));
  if(a.finish===null){
   a.s+=a.v*dt;
   if(a.s>=r.finishDistance){a.finish=r.time;a.s=r.finishDistance;}
   if(Math.abs(a.s-p.s)<23 && Math.abs(a.l-p.l)<12 && p.flash===0){
    p.v*=.80;p.slow=.55;p.flash=.75;r.lastHit=r.time;
    p.l=clamp(p.l+(p.l<=a.l?-15:15),-t.width*.77,t.width*.77);
   }
  }
 }
 if(Math.floor(prev/t.length)!==Math.floor(p.s/t.length)){
  const crossing=r.time-dt*(p.s%t.length)/Math.max(.001,p.s-prev);
  const lapTime=crossing-r.lastLap;
  r.bestLap=r.bestLap===0?lapTime:Math.min(r.bestLap,lapTime);r.lastLap=crossing;
  if(p.s>=r.finishDistance){r.finished=true;r.time=crossing;p.s=r.finishDistance;}
 }
 r.lap=Math.min(r.lapCount,Math.floor(p.s/t.length)+1);
 r.position=1+r.rivals.filter(a=>a.finish!==null||a.s>p.s).length;
}
function medal(r){if(!r.finished)return 0;if(r.mode==='race')return Math.max(0,4-r.position);return r.time<=r.goals[0]?3:r.time<=r.goals[1]?2:r.time<=r.goals[2]?1:0;}
function format(t){if(!Number.isFinite(t))return '—';const ms=Math.max(0,Math.round(t*1000));return Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');}
function clean(v){
 const data={unlocked:1,assist:true,sound:true,difficulty:'club',car:0,bests:{}};
 if(!v||typeof v!=='object')return data;
 data.unlocked=Number.isInteger(v.unlocked)?clamp(v.unlocked,1,COURSES.length):1;
 if(typeof v.assist==='boolean')data.assist=v.assist;if(typeof v.sound==='boolean')data.sound=v.sound;
 if(['rookie','club','pro'].includes(v.difficulty))data.difficulty=v.difficulty;
 if(Number.isInteger(v.car))data.car=clamp(v.car,0,CARS.length-1);
 for(const c of COURSES)for(const mode of ['race','trial']){
  const key=c.id+'-'+mode,a=v.bests?.[key];if(!a||!Number.isFinite(a.time)||a.time<=0)continue;
  data.bests[key]={time:a.time,medal:Number.isInteger(a.medal)?clamp(a.medal,0,3):0};
 }
 return data;
}
function record(data,r){
 const key=r.track.id+'-'+r.mode,old=data.bests[key],rank=medal(r),pb=!old||r.time<old.time;
 if(!r.finished)return {rank:0,pb:false,unlocked:false};
 data.bests[key]={time:pb?r.time:old.time,medal:Math.max(old?.medal||0,rank)};
 const idx=COURSES.findIndex(x=>x.id===r.track.id),previous=data.unlocked;
 if(rank>0&&idx>=0)data.unlocked=Math.max(previous,Math.min(COURSES.length,idx+2));
 return {rank,pb,unlocked:data.unlocked>previous};
}
const api={clamp,mix,wrap,COURSES,CARS,create,step,medal,format,clean,record};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Apex=api;
})(globalThis);
