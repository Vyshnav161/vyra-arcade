((root,factory)=>{const engine=factory();if(typeof module==='object'&&module.exports)module.exports=engine;else root.Redline=engine;})(globalThis,()=>{
'use strict';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const circuits=[
 {name:'Ember Coast',terrain:'COASTAL HIGHWAY',length:3350,seed:85,bend:1,hills:.75,traffic:10,sky:'#32234c',haze:'#ef725d',far:'#674363',near:'#7d5664',land:'#715160',edge:'#996c74',road:'#39313d',line:'#ffd789',sun:'#ffc483',kind:'coast'},
 {name:'Copper Divide',terrain:'DESERT RIDGELINE',length:4050,seed:42,bend:1.35,hills:1.1,traffic:9,sky:'#4d283c',haze:'#e19452',far:'#754243',near:'#9b533e',land:'#7d4736',edge:'#ad6b49',road:'#4b383c',line:'#ffdf97',sun:'#ffce82',kind:'desert'},
 {name:'Midnight Run',terrain:'AFTER-HOURS EXPRESSWAY',length:4650,seed:123,bend:1.6,hills:1.25,traffic:8,sky:'#0b1834',haze:'#56637d',far:'#26344d',near:'#38344c',land:'#242e47',edge:'#4a536e',road:'#252a3d',line:'#f2ba72',sun:'#e6c7c1',kind:'city'}
];
const bikes=[
 {name:'Mako 650',tag:'BALANCED',speed:70,acc:14.5,grip:1.07,color:'#ffc84f'},
 {name:'Sparrow XR',tag:'QUICK HANDLING',speed:68,acc:16.8,grip:1.27,color:'#63e7cd'},
 {name:'Vandal 900',tag:'TOP SPEED',speed:79,acc:15.1,grip:.96,color:'#ff7192'}
];
const names=['Rook','Vega','Hex','Dash','Sable','Jett','Riot'];
const paints=['#df745f','#b9d5ff','#c17cff','#6ee0c0','#ead995','#ed77ba','#fd9553'];
const hash=(i,s)=>{let n=Math.imul((i+16381)|0,1597334677)^Math.imul(s|0,3812015801);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
const road=(stage,z)=>{
 const t=Math.max(0,z), r=clamp((t-85)/245,0,1), s=stage.seed;
 return {curve:(Math.sin(t/255+s)+.73*Math.sin(t/113+s*.4)+.37*Math.sin(t/66+s*.23))*1.75*stage.bend*r,
  hill:(Math.sin(t/210+s*.13)*22+Math.sin(t/89+s*.11)*8)*stage.hills*r};
};
function create(stage=0,bike=0){
 stage=circuits[stage]?Number(stage):0; bike=bikes[bike]?Number(bike):0; const c=circuits[stage];
 return {stage,bike,z:0,x:0,v:0,lean:0,health:100,time:0,hit:0,recover:0,swing:0,side:0,cool:0,queued:0,done:false,rank:8,crashes:0,strikes:0,trafficHits:0,note:'',noteTime:0,
  rivals:names.map((name,i)=>({name,color:paints[i],z:11+i*13,x:[-.57,.32,.64,-.35,.18,-.69,.47][i],v:4,top:47+i*2.12+stage*2.2,stun:0,knock:0,poke:1.8+i*.41,finish:false})),
  traffic:Array.from({length:Math.floor(c.length/112)},(_,i)=>({id:i,z:245+i*112+hash(i,c.seed)*53,v:i%c.traffic===4?-25:20+hash(i,45)*14,x:i%c.traffic===4?-.55:i%3===0?.39:.63,opposite:i%c.traffic===4,color:paints[i%paints.length]}))};
}
function notify(s,n){s.note=n;s.noteTime=1.55;}
function strike(s,side){
 if(s.done||s.cool>0||s.recover>0)return false;
 s.side=side;s.swing=.36;s.cool=.65;
 const r=s.rivals.filter(r=>!r.finish&&!r.stun&&r.z-s.z>=-5&&r.z-s.z<=15&&(r.x-s.x)*side>.11&&(r.x-s.x)*side<.72)
  .sort((a,b)=>Math.abs(a.z-s.z)-Math.abs(b.z-s.z))[0];
 if(r){r.stun=2.25;r.knock=side;s.strikes++;notify(s,r.name.toUpperCase()+' STAGGERED');return true;}
 return false;
}
function crash(s,label){
 s.health=100;s.v=0;s.recover=1.55;s.hit=2.15;s.crashes++;s.x=clamp(s.x,-.82,.82);notify(s,label);
}
function damage(s,amount,label){
 if(s.hit>0||s.recover>0)return;
 s.hit=.85;s.health-=amount;notify(s,label);
 if(s.health<=0)crash(s,'WIPEOUT · BACK ON THE BIKE');
}
function step(s,input={},dt=1/60){
 if(s.done)return s;
 dt=clamp(dt,0,.05);const c=circuits[s.stage], b=bikes[s.bike], prev=s.z;
 for(const k of ['hit','recover','swing','cool','noteTime'])s[k]=Math.max(0,s[k]-dt);
 s.time+=dt;
 if(s.recover<=0){
  const off=Math.abs(s.x)>.96, dir=clamp(Number(input.steer)||0,-1,1), curve=road(c,s.z).curve;
  s.v=clamp(s.v+((input.brake?-35:input.gas?b.acc*(1-.78*(s.v/b.speed)**2):-4.5)-(off?10:0))*dt,0,b.speed);
  s.lean=mix(s.lean,dir,1-Math.exp(-dt*8));
  s.x=clamp(s.x+(s.lean*.94*b.grip*Math.min(1,s.v/17)-curve*.21*(s.v/b.speed)**1.65)*dt,-1.36,1.36);
  if(off&&s.v>28){s.health-=dt*9;if(s.health<=0)crash(s,'WIPEOUT · BACK ON THE BIKE');}
  s.z+=s.v*dt;
 } else s.lean*=.9;
 if(input.attack)strike(s,input.attack);
 for(const [i,r] of s.rivals.entries()){
  if(r.finish)continue;
  const prior=r.z;
  r.poke=Math.max(0,r.poke-dt);r.stun=Math.max(0,r.stun-dt);
  const desire=r.stun?r.top*.40:r.top+3*Math.sin(r.z/275+i)+Math.min(3.7,Math.max(0,(s.z-r.z)/270));
  r.v=mix(r.v,desire,1-Math.exp(-dt*(r.stun?3.9:.48)));
  r.z+=r.v*dt;
  r.x=clamp(mix(r.x, r.stun?r.knock*.87:Math.sin(r.z/146+i*2.9)*.60,dt*(r.stun?3.2:.7)),-.9,.9);
  if(r.z>=c.length){r.finish=true;r.at=s.time-dt+(c.length-prior)/Math.max(1,r.v);}
  const dz=r.z-s.z, dx=Math.abs(r.x-s.x);
  if(!r.stun&&r.poke===0&&dz<8&&dz>-4&&dx>.14&&dx<.54&&s.v>15){r.poke=3.4+i*.05;damage(s,15,'RIVAL BUMP · FIGHT BACK');}
  if(!r.stun&&dx<.12&&Math.abs(dz)<3&&Math.abs(r.v-s.v)>6&&s.hit===0&&s.recover===0){s.v=Math.max(8,s.v*.83);damage(s,9,'WHEEL CONTACT');}
 }
 for(const car of s.traffic){
  const before=car.z-prev;car.z+=car.v*dt;const after=car.z-s.z;
  if(s.recover===0&&s.hit===0&&Math.abs(car.x-s.x)<.25&&before>=-3&&after<=4&&after>-8&&s.v>Math.max(7,car.v+3)){
   s.trafficHits++;s.v*=.40;damage(s,car.opposite?58:32,'TRAFFIC HIT');
  }
 }
 s.rank=1+s.rivals.filter(r=>r.finish||r.z>s.z).length;
 if(s.z>=c.length){
  const at=s.time-dt+(c.length-prev)/Math.max(1,s.v);
  s.z=c.length;s.time=at;s.rank=1+s.rivals.filter(r=>r.finish&&r.at<at).length;s.done=true;
 }
 return s;
}
function earn(previous,stage,rank,time){
 const old=previous||{}, unlocked=clamp(Number(old.unlocked)||0,0,2);
 const records=Array.isArray(old.records)?old.records.slice(0,3):[];
 if(!Number.isFinite(time)||time<=0||stage<0||stage>=circuits.length||rank<1||rank>8)return {unlocked,records};
 if(!records[stage]||rank<records[stage].rank||(rank===records[stage].rank&&time<records[stage].time))records[stage]={time,rank};
 return {unlocked:rank<=3?Math.max(unlocked,Math.min(stage+1,2)):unlocked,records};
}
return {circuits,bikes,hash,road,create,strike,step,earn,clamp};
});
