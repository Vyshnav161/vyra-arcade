const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../games/outrun-atlas/engine.js');
test('seeds produce reproducible, distinct roads at any distance',()=>{
  const seed=A.seedOf('WEST'), another=A.seedOf('EAST');
  const sample=(value)=>Array.from({length:600},(_,i)=>A.road(value,i*5000,'rally'));
  assert.deepEqual(sample(seed),sample(seed));
  assert.notDeepEqual(sample(seed),sample(another));
  assert.equal(new Set(sample(seed).map(r=>r.region)).size,5);
  assert.ok(sample(seed).every(r=>Number.isFinite(r.curve)&&Number.isFinite(r.height)));
  assert.notEqual(A.road(seed,2900,'rally').width,A.road(seed,2900,'highway').width);
});
test('acceleration, boost and braking change driving state',()=>{
  const s=A.create(42,'free');
  for(let i=0;i<150;i++)A.step(s,{throttle:true},1/120);
  const before=s.v, fuel=s.nitro;
  assert.ok(s.z>0);
  for(let i=0;i<150;i++)A.step(s,{throttle:true,boost:true},1/120);
  assert.ok(s.v>before);assert.ok(s.nitro<fuel);
  const boosted=s.v;
  for(let i=0;i<150;i++)A.step(s,{brake:true},1/120);
  assert.ok(s.v<boosted);
});
test('checkpoint restores the car, extends rally time and spawns the next gate',()=>{
  const s=A.create(114,'rally');
  s.z=749;s.v=45;s.remaining=7;s.health=50;
  for(let i=0;i<10;i++)A.step(s,{throttle:true},1/120);
  assert.equal(s.gates,1);assert.ok(s.health>=62);assert.ok(s.remaining>28);assert.ok(s.nextGate>1500);
  s.remaining=.001;A.step(s,{},1/120);assert.equal(s.ended,'Time up');
});
test('traffic contact damages scored modes, free drive is protected',()=>{
  for(const mode of ['highway','free']){
    const s=A.create(42,mode);
    s.v=40;s.traffic=[{z:3,v:18,lane:0}];
    A.step(s,{throttle:true},1/120);
    assert.equal(s.health,mode==='free'?100:82);
    assert.ok(s.hit>0);
  }
});
test('a clean close pass awards a combo, score and nitro',()=>{
  const s=A.create(42,'highway');
  s.v=47;s.x=2.6;s.traffic=[{z:.1,v:18,lane:0}];
  const before=s.nitro;
  A.step(s,{throttle:true},1/120);
  assert.equal(s.overtakes,1);assert.equal(s.combo,1);assert.equal(s.near,1);
  assert.ok(s.points>100);assert.ok(s.nitro>before);
});
