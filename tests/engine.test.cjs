const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../engine.js');
function race(t, mode='trial', drive=true, difficulty='club'){
 const r=E.create(t,mode,E.CARS[0],{assist:true,difficulty});
 for(let i=0;i<18000&&!r.finished;i++){
  const p=r.player;
  E.step(r,drive?{gas:true,left:p.l>29,right:p.l<-29,boost:p.energy>10&&Math.abs(t.at(p.s+30).bend)<.003}:{gas:true},1/120);
 }
 return r;
}
test('three closed, distinct tracks and ordered medal targets',()=>{
 assert.equal(E.COURSES.length,3);
 for(const t of E.COURSES){
  assert.ok(t.length>2000);assert.deepEqual(t.at(0),t.at(t.length));
  assert.ok(Math.hypot(t.at(-.01).x-t.at(.01).x,t.at(-.01).y-t.at(.01).y)<.03);
  assert.ok(t.goals[0]<t.goals[1]&&t.goals[1]<t.goals[2]);
 }
});
test('boost strategy earns a medal on every trial and improves its time',()=>{
 for(const t of E.COURSES){
  const a=race(t),b=race(t,'trial',false);assert.ok(a.finished&&b.finished);assert.ok(a.time<b.time);assert.ok(E.medal(a)>=2);assert.equal(a.lap,1);
 }
});
test('every Grand Prix finishes and saves a valid position, best lap and elapsed time',()=>{
 for(const t of E.COURSES){
  const r=race(t,'race',true,'rookie');assert.ok(r.finished);assert.ok(r.position>=1&&r.position<=6);assert.equal(r.lap,t.laps);assert.ok(r.bestLap>0&&r.bestLap<r.time);assert.ok(E.medal(r)>0);
  const prior=r.time;E.step(r,{gas:true},1);assert.equal(r.time,prior);
 }
});
test('no input stands still; braking reduces speed; boost spends energy',()=>{
 const r=E.create(E.COURSES[0],'trial',E.CARS[0]);
 for(let i=0;i<120;i++)E.step(r,{},1/120);assert.equal(r.player.s,0);
 for(let i=0;i<150;i++)E.step(r,{gas:true},1/120);
 const energy=r.player.energy,speed=r.player.v;E.step(r,{gas:true,boost:true},.08);
 assert.ok(r.player.energy<energy&&r.player.v>speed);
 E.step(r,{brake:true},.08);assert.ok(r.player.v<speed);
});
test('record saving gates circuits, preserves faster times and sanitizes bad saves',()=>{
 const s=E.clean({unlocked:-83,difficulty:'???',bests:{'harbor-trial':{time:-1}}});
 assert.equal(s.unlocked,1);assert.equal(s.difficulty,'club');assert.deepEqual(s.bests,{});
 const a=race(E.COURSES[0]);assert.equal(E.record(s,a).unlocked,true);assert.equal(s.unlocked,2);
 const a2=race(E.COURSES[0],'trial',false);assert.equal(E.record(s,a2).pb,false);assert.equal(s.bests['harbor-trial'].time,a.time);
 assert.equal(E.format(59.9999),'1:00.000');
});
