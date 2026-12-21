const test=require('node:test'), assert=require('node:assert/strict'), E=require('../games/redline-rivals/engine.js');
test('three distinct, deterministic point-to-point roads',()=>{
 assert.deepEqual(E.circuits.map(x=>x.length),[3350,4050,4650]);
 assert.deepEqual(E.road(E.circuits[0],620),E.road(E.circuits[0],620));
 assert.notDeepEqual(E.road(E.circuits[0],620),E.road(E.circuits[1],620));
});
test('bikes accelerate, steer and brake with bounded speed',()=>{
 const s=E.create(0,1);s.rivals=[];s.traffic=[];
 for(let i=0;i<240;i++)E.step(s,{gas:true},1/120);
 assert.ok(s.v>24&&s.z>25);const v=s.v;
 for(let i=0;i<40;i++)E.step(s,{brake:true,steer:1},1/120);
 assert.ok(s.v<v&&s.x>0);
});
function duel(dx=.25,dz=1){
 const s=E.create(),r=s.rivals[0];
 s.rivals=[r];s.traffic=[];s.v=40;r.v=40;r.x=dx;r.z=dz;
 return {s,r};
}
function ride(s,seconds,input={gas:true}){
 for(let i=0;i<Math.round(seconds*120);i++)E.step(s,input,1/120);
}
test('portraits, numbers and playable profiles persist on each grid',()=>{
 assert.equal(E.roster.length,5);
 assert.equal(new Set(E.riders.map(r=>r.no)).size,12);
 for(const rider of E.roster){
  const s=E.create(0,1,rider.id);
  assert.equal(s.no,rider.no);
  assert.equal(new Set([s,...s.rivals].map(r=>r.id)).size,8);
  assert.equal(s.rivals.length,7);
 }
});
test('wrong side misses, contact waits for extension, slows the rival and lands only once',()=>{
 const miss=duel();E.strike(miss.s,-1);ride(miss.s,.4);
 assert.equal(miss.s.strikes,0);assert.equal(miss.r.health,100);
 const {s,r}=duel();
 assert.equal(E.strike(s,1),true);ride(s,.10);
 assert.equal(s.strikes,0);assert.equal(r.health,100);
 const v=r.v;ride(s,.05);
 assert.equal(s.strikes,1);assert.ok(r.stun>0);assert.ok(r.v<v);
 assert.equal(E.strike(s,1),false);
 ride(s,.34);assert.equal(s.strikes,1);assert.equal(r.health,52);
});
test('a dodge during wind-up can avoid a kick',()=>{
 const {s,r}=duel();
 E.strike(s,1,'kick');ride(s,.16);r.x=.85;ride(s,.2);
 assert.equal(s.strikes,0);assert.equal(r.health,100);
});
test('kicks reach farther and backhands cover the rear',()=>{
 const {s,r}=duel(.39,1);
 assert.equal(E.inRange(s,r,'punch'),false);
 assert.equal(E.inRange(s,r,'kick'),true);
 r.x=-.24;r.z=-3;
 assert.equal(E.inRange(s,r,'punch'),false);
 assert.equal(E.inRange(s,r,'backhand'),true);
 E.step(s,{attack:-1},1/120);
 assert.equal(s.attack.kind,'backhand');ride(s,.18);assert.equal(s.strikes,1);
});
test('rivals wind up before damage and can be interrupted',()=>{
 for(const counter of [true,false]){
  const {s,r}=duel(.25,.5);r.poke=0;
  ride(s,.04);assert.ok(r.attack);assert.equal(s.health,100);
  if(counter)E.strike(s,1,'punch');
  ride(s,.4);
  if(counter){assert.equal(s.health,100);assert.equal(r.attack,null);}
  else {assert.ok(s.health<100);assert.ok(s.impact);}
 }
});
test('a knockdown dismounts a rival, then they rejoin',()=>{
 const {s,r}=duel();r.health=30;
 E.strike(s,1,'kick');ride(s,.28);
 assert.equal(s.knockdowns,1);assert.ok(r.recover);assert.equal(E.nearest(s),null);
 ride(s,2.3);assert.equal(r.recover,0);assert.ok(r.v>0);
});
test('banking needs speed, braking lifts the torso, drafting helps acceleration',()=>{
 const {s,r}=duel(.02,10);r.poke=5;
 const isolated=E.create();isolated.rivals=[];isolated.v=s.v;
 ride(s,.44);ride(isolated,.44);assert.ok(s.draft>.6&&s.v>isolated.v);
 const t=s.tuck;ride(s,.4,{brake:true,steer:1});assert.ok(s.tuck<t&&s.bank>.3);
 const idle=E.create();ride(idle,.4,{steer:1});assert.equal(idle.bank,0);
});
test('traffic hit reduces speed and a wipeout recovers',()=>{
 const s=E.create();s.rivals=[];s.z=240;s.v=50;s.health=30;
 s.traffic=[{z:245,v:-24,x:0,opposite:true}];E.step(s,{gas:true},.05);
 assert.equal(s.trafficHits,1);assert.equal(s.crashes,1);assert.ok(s.recover>0);
 s.traffic=[];for(let i=0;i<120;i++)E.step(s,{gas:true},.025);
 assert.equal(s.recover,0);assert.ok(s.v>0);
});
test('all courses can be completed with a podium using standard physics',()=>{
 for(let j=0;j<E.circuits.length;j++){
  const s=E.create(j,j>0?2:0), b=E.bikes[s.bike], c=E.circuits[j];
  for(let i=0;i<120*140&&!s.done;i++){
   const car=s.traffic.find(a=>a.z>s.z-5&&a.z<s.z+Math.max(29,s.v*.96)&&Math.abs(a.x)<.8&&a.v<s.v);
   const lane=car&&car.x>.10?-.25:car?.x<-.1?.27:0;
   const steer=E.clamp(E.road(c,s.z).curve*.21*(s.v/b.speed)**1.65/(.94*b.grip)+2.2*(lane-s.x),-1,1);
   const r=s.rivals.find(r=>r.z-s.z>-5&&r.z-s.z<15&&Math.abs(r.x-s.x)>.12&&Math.abs(r.x-s.x)<.72);
   E.step(s,{gas:true,steer,attack:r?Math.sign(r.x-s.x):0},1/120);
  }
  assert.ok(s.done, c.name);assert.ok(s.rank<=3,c.name+' rank '+s.rank);assert.ok(s.time>25&&s.time<140);
 }
});
test('only a podium opens courses; records prefer rank then time',()=>{
 let p=E.earn(null,0,4,41);assert.equal(p.unlocked,0);
 p=E.earn(p,0,3,42);assert.equal(p.unlocked,1);
 p=E.earn(p,0,4,39);assert.deepEqual(p.records[0],{rank:3,time:42});
 p=E.earn(p,1,2,61);assert.equal(p.unlocked,2);
});
