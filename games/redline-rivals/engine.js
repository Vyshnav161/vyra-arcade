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
const hash=(i,s)=>{let n=Math.imul((i+16381)|0,1597334677)^Math.imul(s|0,3812015801);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
const road=(stage,z)=>{
 const t=Math.max(0,z), r=clamp((t-85)/245,0,1), s=stage.seed;
 return {curve:(Math.sin(t/255+s)+.73*Math.sin(t/113+s*.4)+.37*Math.sin(t/66+s*.23))*1.75*stage.bend*r,
  hill:(Math.sin(t/210+s*.13)*22+Math.sin(t/89+s*.11)*8)*stage.hills*r};
};
// Portrait atlas order. Riders have individual silhouettes, helmets and racing numbers.
const riders=[
 ['Arjun','16','#ffb521',1.02], ['Kira','08','#28e0c9',.92], ['Blaze','33','#ff4334',1.14],
 ['Iris','27','#b182ff',.94], ['Mira','51','#ff397a',.97], ['Rook','95','#e04034',1.17],
 ['Vega','43','#579aff',.94], ['Hex','13','#b96afa',.95], ['Dash','25','#60dc76',.93],
 ['Sable','77','#ffe17c',1.08], ['Jett','20','#fc54a7',.95], ['Riot','64','#ff762c',1.08]
].map(([name,no,color,build],id)=>({id,name,no,color,build}));
const roster=riders.slice(0,5);
const moves={
 punch:    {wind:.12, length:.44, reach:.35, min:-1.8, max:4.4, power:48, push:.34},
 kick:     {wind:.23, length:.67, reach:.43, min:-2.5, max:4.5, power:68, push:.70},
 backhand: {wind:.16, length:.48, reach:.37, min:-4.2, max:2.4, power:54, push:.43}
};
const recovery=1.85;
const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
function actor(profile,x,z) {
 return {...profile,x,z,v:0,lean:0,bank:0,tuck:0,brake:0,attack:null,cool:0,
  health:100,hit:0,stun:0,knock:0,impulse:0,recover:0,look:0,impact:null};
}
function create(stage=0,bike=0,rider=0){
 stage=circuits[stage]?Number(stage):0; bike=bikes[bike]?Number(bike):0;const c=circuits[stage];
 return {...actor(roster[rider]||roster[0],0,0),stage,bike,time:0,done:false,rank:8,crashes:0,
  strikes:0,trafficHits:0,knockdowns:0,note:'',noteTime:0,draft:0,cameraX:0,
  rivals:riders.slice(roster.length).map((profile,i)=>({
   ...actor(profile,[-.32,.37,-.6,-.14,.66,-.4,.23][i],3+i*5.6),
   top:49+i*2.1+stage*2.15,poke:2+i*.36,finish:false
  })),
  traffic:Array.from({length:Math.floor(c.length/112)},(_,i)=>{
   const opposite=i%c.traffic===4;
   return {id:i,z:245+i*112+hash(i,c.seed)*53,v:opposite?-25:20+hash(i,45)*14,
    x:opposite?-.55:i%3===0?.39:.63,opposite,color:riders[5+i%7].color};
  })};
}
function notify(s,n){s.note=n;s.noteTime=1.15;}
function tickActor(a,dt){
 for(const key of ['hit','stun','recover','cool'])a[key]=Math.max(0,a[key]-dt);
 if(a.impact && (a.impact.age+=dt)>.38)a.impact=null;
 a.impulse=damp(a.impulse,0,4.7,dt);
}
function nearest(s,side=0,kind){
 let best=null,score=Infinity;
 for(const r of s.rivals){
  const dx=r.x-s.x,dz=r.z-s.z;
  if(r.finish||r.recover||dz< -5||dz>17||side*dx<0)continue;
  if(kind&&(r.hit||!inRange(s,r,kind)))continue;
  const dist=Math.abs(dz)+Math.abs(dx)*8;
  if(dist<score){score=dist;best=r;}
 }
 return best;
}
function inRange(a,b,kind){
 const m=moves[kind], dx=(b.x-a.x), dz=b.z-a.z;
 return !b.finish&&!b.recover&&Math.abs(dx)>.055&&Math.abs(dx)<m.reach&&dz>=m.min&&dz<=m.max;
}
// Commit to a side during wind-up. Contact is checked again when the limb extends.
function strike(s,side,kind){
 if(s.done||s.cool||s.stun||s.recover||s.attack)return false;
 const target=(kind&&nearest(s,side,kind))||nearest(s,side);
 if(!side)side=target?Math.sign(target.x-s.x)||1:s.lean<0?-1:1;
 if(!Object.hasOwn(moves,kind))kind=target&&target.z<s.z-.5?'backhand':'punch';
 startAttack(s,side,kind,false);
 return true;
}
function startAttack(a,side,kind,ai){
 const m=moves[kind],delay=ai?.18:0;
 a.attack={side,kind,t:0,wind:m.wind+delay,length:m.length+delay,resolved:false};
 a.cool=m.length+delay+.085;
}
function crash(a,side){
 a.v=0;a.recover=recovery;a.hit=recovery+.65;a.health=100;
 a.attack=null;a.impulse=0;a.knock=side||1;a.x=clamp(a.x,-.84,.84);
}
function damage(s,amount,label,side){
 if(s.hit||s.recover)return;
 s.hit=.76;s.health-=amount;s.knock=side;s.impulse=side*.37;
 s.impact={side:-side,age:0};s.attack=null;notify(s,label);
 if(s.health<=0){crash(s,side);s.crashes++;notify(s,'WIPEOUT');}
}
function combat(s,a,dt){
 const swing=a.attack;if(!swing)return;
 swing.t+=dt;
 if(swing.t>=swing.length){a.attack=null;return;}
 if(swing.t<swing.wind||swing.resolved||swing.t>swing.wind+.095)return;
 const {side,kind}=swing, m=moves[kind];
 const target=a===s?nearest(s,side,kind):s;
 if(!target||target.hit||(target.x-a.x)*side<=0||!inRange(a,target,kind))return;
 swing.resolved=true;
 if(a!==s){
  damage(s,kind==='kick'?21:14,a.name.toUpperCase()+' · '+kind.toUpperCase(),side);
  s.v*=.94;
  return;
 }
 s.strikes++;
 target.attack=null;target.health-=m.power;target.hit=.42;target.stun=.54;
 target.knock=side;target.impulse=side*m.push;target.v*=kind==='kick'?.82:.91;
 target.impact={age:0,side:-side};target.poke=1.45;
 if(target.health<=0){
  s.knockdowns++;crash(target,side);notify(s,target.name.toUpperCase()+' DOWN');
 }else notify(s,kind.toUpperCase()+' · '+target.name.toUpperCase());
}
function pose(a,braking,curve,dt){
 a.brake=damp(a.brake,braking?1:0,10,dt);
 a.tuck=damp(a.tuck,clamp((a.v-10)/47,0,1)*(1-a.brake),5,dt);
 const speed=clamp(a.v/25,0,1);
 const roll=clamp((a.lean*.81+curve*.12)*speed+a.impulse*.65,-1,1);
 a.bank=damp(a.bank,roll,a.v>50?5.6:8.8,dt);
 const glance=a.attack?a.attack.side:a.lean*.6;
 a.look=damp(a.look,glance,11,dt);
}
function ride(s,input,c,b,dt){
 const curve=road(c,s.z).curve,off=Math.abs(s.x)>.96;
 const slipstream=s.v>24&&s.rivals.some(r=>!r.finish&&!r.recover&&r.z>s.z+3&&r.z<s.z+18&&Math.abs(r.x-s.x)<.14);
 s.draft=damp(s.draft,slipstream?1:0,slipstream?2.6:4,dt);
 if(!s.recover){
  const dir=clamp(Number(input.steer)||0,-1,1);
  const thrust=input.brake?-35:input.gas?b.acc*(1-.78*(s.v/b.speed)**2)+s.draft*4.3:-4.5;
  s.v=clamp(s.v+(thrust-(off?10:0))*dt,0,b.speed);
  s.lean=damp(s.lean,dir,8.5-s.v*.019,dt);
  const steer=s.lean*.94*b.grip*Math.min(1,s.v/17)*(off?.82:1);
  const drift=curve*.21*(s.v/b.speed)**1.65;
  s.x=clamp(s.x+(steer-drift+s.impulse)*dt,-1.24,1.24);
  if(off&&s.v>28){
   s.health-=dt*9;
   if(s.health<=0){crash(s,Math.sign(s.x));s.crashes++;notify(s,'WIPEOUT');}
  }
  s.z+=s.v*dt;
 }else s.lean=damp(s.lean,0,7,dt);
 pose(s,input.brake,curve,dt);
 s.cameraX=damp(s.cameraX,s.x,7.2,dt);
}
function rivalStep(s,r,i,c,dt){
 tickActor(r,dt);
 r.poke=Math.max(0,r.poke-dt);
 const ahead=r.z-s.z,dx=r.x-s.x,side=Math.sign(dx)||1;
 const curve=road(c,r.z).curve;
 if(r.recover){r.lean=0;pose(r,false,curve,dt);return;}
 const close=Math.abs(ahead)<10&&!s.recover&&s.v>13;
 const top=r.top+3*Math.sin(r.z/275+i)+clamp(-ahead/90,0,5);
 let target=r.stun?top*.52:top;
 // Riders pace the player briefly to set up a strike, then race ahead.
 if(close&&!r.stun&&r.poke<1.35)target=mix(top,clamp(s.v-ahead*.8,top*.75,top+5),.75);
 const accel=clamp((target-r.v)*.82,-24,12.7+i*.4);
 r.v=clamp(r.v+accel*dt,0,84);
 let lane=Math.sin(r.z/146+i*2.9)*.60;
 if(close&&!r.stun&&r.poke<1.35)lane=clamp(s.x+side*.26,-.84,.84);
 const car=s.traffic.find(t=>t.z>r.z-2&&t.z<r.z+32&&Math.abs(t.x-r.x)<.35);
 if(car)lane=car.x>0?-.16:.16;
 let steer=clamp((lane-r.x)*1.65,-.86,.86);
 for(const other of s.rivals){
  if(other===r||other.finish||Math.abs(other.z-r.z)>4)continue;
  const gap=r.x-other.x;
  if(Math.abs(gap)<.23)steer+=(Math.sign(gap)||1)*(.23-Math.abs(gap))*4;
 }
 if(Math.abs(ahead)<3&&Math.abs(dx)<.21)steer+=side*(.21-Math.abs(dx))*7;
 r.lean=damp(r.lean,r.stun?0:clamp(steer,-1,1),6,dt);
 r.x=clamp(r.x+(r.lean*Math.min(1,r.v/20)+r.impulse)*dt,-.9,.9);
 const prior=r.z;r.z+=r.v*dt;
 pose(r,accel< -4,curve,dt);
 if(r.z>=c.length){r.finish=true;r.at=s.time-dt+(c.length-prior)/Math.max(1,r.v);return;}
 if(r.stun||s.recover||r.hit)return;
 if(close&&!r.poke&&!r.attack&&!s.hit&&Math.abs(dx)<.39&&Math.abs(dx)>.11&&Math.abs(ahead)<4.4){
  const kind=ahead>1?'backhand':i%2?'kick':'punch';
  startAttack(r,-side,kind,true);r.poke=2.7+i*.09;
 }
 combat(s,r,dt);
 if(Math.abs(dx)<.12&&Math.abs(ahead)<2.1&&Math.abs(r.v-s.v)>6&&!s.hit&&s.v>9){
  s.v*=.83;r.impulse=side*.53;damage(s,9,'WHEEL CONTACT',-side);
 }
}
function step(s,input={},dt=1/60){
 if(s.done)return s;
 dt=clamp(dt,0,.05);const c=circuits[s.stage],b=bikes[s.bike],prev=s.z;
 tickActor(s,dt);s.time+=dt;s.noteTime=Math.max(0,s.noteTime-dt);
 if(input.attack)strike(s,input.attack===true?0:Math.sign(input.attack),input.move);
 ride(s,input,c,b,dt);
 combat(s,s,dt);
 for(const [i,r] of s.rivals.entries())if(!r.finish)rivalStep(s,r,i,c,dt);
 for(const car of s.traffic){
  const before=car.z-prev;car.z+=car.v*dt;const after=car.z-s.z;
  if(!s.recover&&!s.hit&&Math.abs(car.x-s.x)<.25&&before>=-3&&after<=3.2&&after>-8&&s.v>Math.max(7,car.v+3)){
   s.trafficHits++;s.v*=.40;damage(s,car.opposite?58:32,'TRAFFIC HIT',Math.sign(s.x-car.x)||1);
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
return {circuits,bikes,riders,roster,moves,recovery,hash,road,create,strike,nearest,inRange,step,earn,clamp};
});
