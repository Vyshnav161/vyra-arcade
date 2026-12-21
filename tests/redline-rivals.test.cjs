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
test('correct side matters, and a successful strike slows the rival',()=>{
 const s=E.create(), r=s.rivals[0];s.z=100;s.v=55;r.z=106;r.x=.38;r.v=50;
 assert.equal(E.strike(s,-1),false);s.cool=0;
 assert.equal(E.strike(s,1),true);assert.equal(s.strikes,1);assert.ok(r.stun>0);
 E.step(s,{gas:true},.05);assert.ok(r.v<50);assert.equal(E.strike(s,1),false);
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
