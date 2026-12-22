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
const L=require('../games/outrun-atlas/landscape.js');
test('regenerating distant terrain retains its seed, weather, plants and guardrails',()=>{
  const read=L.createCache(),s=A.create(A.seedOf('CANYON'),'rally');
  const first=read(s,50237);
  for(let n=1;n<140;n++)read(s,50237+n);
  assert.deepEqual(read(s,50237),first);
  assert.notDeepEqual(read({...s,seed:s.seed+100},50237),first);
  assert.notDeepEqual(read({...s,mode:'highway'},50237),first);
  assert.equal(first.left.heights[0],0);
  assert.equal(first.right.heights[0],0);
  assert.notDeepEqual(first.left.heights,first.right.heights);
  for(const p of first.left.props)assert.ok(p.w>0&&p.h>0&&Number.isFinite(p.y));
});
test('terrain heights and tyre grip stay continuous across sector transitions',()=>{
  const seed=A.seedOf('VYRA');
  for(let i=1;i<=15;i++){
    const z=A.SECTOR*i;
    for(const at of [z-155,z,z+155,z+900]){
      const a=A.climate(seed,at-.001),b=A.climate(seed,at+.001);
      assert.ok(Math.abs(a.grip-b.grip)<.00001);
      for(const side of [-1,1])for(const d of L.offsets){
        assert.ok(Math.abs(A.terrain(seed,at-.001,side,d)-A.terrain(seed,at+.001,side,d))<.01);
      }
    }
  }
});
test('braking distances increase on wet, snowy and loose roads',()=>{
  function stop(label,mode='free'){
    const s=A.create(A.seedOf(label),mode);s.v=35;
    for(let i=0;i<1000 && s.v>0;i++)A.step(s,{brake:true},1/120);
    assert.equal(s.v,0);return s.z;
  }
  const dry=stop('CANYON'),wet=stop('GOA'),snow=stop('VYRA');
  assert.ok(dry<wet&&wet<snow&&dry<stop('CANYON','rally'));
});
test('coasting responds to grade, gears shift and a boost release preserves momentum',()=>{
  function coast(z){
    const s=A.create(1,'free');s.z=z;s.v=32;
    A.step(s,{},.05);return s.v;
  }
  const zs=Array.from({length:500},(_,i)=>i*10);
  const rise=zs.find(z=>A.grade(1,z,'free')>.06),drop=zs.find(z=>A.grade(1,z,'free')<-.06);
  assert.ok(coast(rise)<coast(0)&&coast(0)<coast(drop));
  const s=A.create(1,'free');s.v=A.cars[0].max*1.18;
  const before=s.v;
  A.step(s,{throttle:true},1/120);
  assert.ok(before-s.v<.25);
  for(let i=0;i<60;i++)A.step(s,{throttle:true},1/120);
  assert.ok(s.gear>1&&s.rpm>900);
});
test('guardrails keep the car on the shoulder and retain free drive protection',()=>{
  for(const mode of ['highway','free']){
    const s=A.create(A.seedOf('GOA'),mode);
    const width=A.road(s.seed,0,mode).width;
    assert.equal(A.rail(s.seed,0,1,mode),true);
    s.x=width+1;s.v=32;s.heading=.1;A.step(s,{},1/120);
    assert.ok(s.x<=width+.78&&s.heading<0);
    assert.equal(s.health,mode==='free'?100:94);
  }
});
