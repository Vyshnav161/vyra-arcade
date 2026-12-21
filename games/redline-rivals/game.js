(() => {
'use strict';
const E=window.Redline,draw=window.RedlineDraw,$=id=>document.getElementById(id), key='vyra-redline-rivals-1';
let saved;try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{saved={};}
let progress=E.earn(saved.progress,-1,8,0), stage=E.clamp(Number(saved.stage)||0,0,progress.unlocked)|0,bike=E.clamp(Number(saved.bike)||0,0,E.bikes.length-1)|0;
let rider=E.roster[saved.rider]?.id??0;
let mode='menu',run=null,preview=E.create(stage,bike,rider),count=0,acc=0,last=performance.now(),queued=0;
const keys=new Set(),pointers=new Map(),dialog=$('dialog'),buttons=$('dialog-body');
let audio, motor, engineGain, filter,soundOn=saved.sound===true, padState={};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function save(){try{localStorage.setItem(key,JSON.stringify({progress,stage,bike,rider,sound:soundOn}));}catch{}}
function setSound(){const b=$('sound');b.textContent=soundOn?'Sound on':'Sound off';b.setAttribute('aria-pressed',String(soundOn));}
function init(){
 if(!soundOn)return;try{
  if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();motor=audio.createOscillator();filter=audio.createBiquadFilter();engineGain=audio.createGain();engineGain.gain.value=0;motor.type='sawtooth';motor.connect(filter);filter.connect(engineGain);engineGain.connect(audio.destination);motor.start();}
  if(audio.state==='suspended')audio.resume().catch(()=>{});
 }catch{}
}
function tone(freq,dur,type,amp,fall=1){
 if(!soundOn||!audio||audio.state!=='running')return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*fall),t+dur);
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(amp,t+.016);g.gain.exponentialRampToValueAtTime(.001,t+dur);
 o.connect(g);g.connect(audio.destination);o.start();o.stop(t+dur+.005);
}
function gearbox(v){
 const gear=v<1?0:Math.min(6,1+Math.floor(v/13));
 return {gear,rpm:gear?Math.min(1,(v-(gear-1)*13)/19+.27):.17};
}
// The original arcade backing stays quieter than the engine and impact cues.
const melody=[110,220,261.63,220,98,196,246.94,196,87.31,174.61,220,174.61,98,196,293.66,196];
let lastNote=-1;
function sounds(){
 if(!audio||!motor||!engineGain)return;
 const t=audio.currentTime,{rpm}=gearbox(run?.v||0);
 motor.frequency.setTargetAtTime(37+rpm*116,t,.065);
 engineGain.gain.setTargetAtTime(mode==='drive'&&soundOn?.055:0,t,.09);
 filter.frequency.setTargetAtTime(100+rpm*380,t,.10);
 if(mode==='drive'&&soundOn){
  const beat=Math.floor(run.time/.24);
  if(beat!==lastNote){tone(melody[beat%melody.length],.19,'triangle',.014);lastNote=beat;}
 }else lastNote=-1;
}
function paintFace(node,id){
 node.style.setProperty('--face',(id%4)*100/3+'% '+Math.floor(id/4)*50+'%');
}
function selectRider(id){
 rider=id;
 const profile=E.roster[id];
 $('riderName').textContent=profile.name+'  #'+profile.no;
 $('menu').style.setProperty('--rider',profile.color);
 for(const b of $('roster').children)b.setAttribute('aria-pressed',String(b.dataset.id===String(id)));
 preview={...E.create(stage,bike,rider),z:preview.z,time:preview.time,v:29,bank:.15,tuck:.36};
}
for(const profile of E.roster){
 const b=document.createElement('button'),face=document.createElement('span');
 b.setAttribute('aria-label',profile.name+' #'+profile.no);b.title=profile.name;b.dataset.id=profile.id;
 face.className='face';paintFace(face,profile.id);b.append(face);
 b.onclick=()=>{selectRider(profile.id);save();};$('roster').append(b);
}
function profile(el,a){
 const node=$(el);
 if(node.dataset.id===String(a.id))return;
 node.dataset.id=a.id;node.style.setProperty('--paint',a.color);
 node.querySelector('strong').textContent=a.name+' #'+a.no;
 paintFace(node.querySelector('.face'),a.id);
}
const options=(select,arr,label,locked)=>{select.replaceChildren(...arr.map((a,i)=>{const o=document.createElement('option');o.value=i;o.textContent=a.name+(locked(i)?' 🔒':'');o.disabled=locked(i);o.label=o.textContent;return o;}));select.value=String(label);};
function setup(){
 options($('track'),E.circuits,stage,i=>i>progress.unlocked);
 options($('bike'),E.bikes,bike,()=>false);
 const r=progress.records[stage], c=E.circuits[stage];
 $('trackinfo').textContent=(c.length/1000).toFixed(2)+' KM · '+c.terrain+(r?' · BEST '+r.rank+'/8':'');
 $('bikeinfo').textContent=E.bikes[bike].tag+' · '+Math.round(E.bikes[bike].speed*3.6)+' KM/H';
 selectRider(rider);setSound();
}
function release(){keys.clear();pointers.clear();queued=0;for(const b of document.querySelectorAll('#touch button'))b.classList.remove('on');}
function view(s){mode=s;document.body.dataset.mode=s;$('menu').hidden=s!=='menu';$('hud').hidden=!['count','drive','pause','result'].includes(s);$('touch').hidden=!['count','drive'].includes(s);$('pause').hidden=!['drive','count'].includes(s);}
function close(){if(dialog.open)dialog.close();}
function modal(title,items,actions){
 buttons.replaceChildren();const h=document.createElement('h2');h.textContent=title;buttons.append(h);
 for(const item of items){const p=document.createElement('p');p.textContent=item;buttons.append(p);}
 for(const [label,fn] of actions){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);buttons.append(b);}
 if(!dialog.open)dialog.showModal();
}
function menu(){close();release();run=null;preview=E.create(stage,bike,rider);setup();view('menu');}
function begin(){close();release();init();run=E.create(stage,bike,rider);count=2.75;acc=0;view('count');hud('3');$('pause').focus({preventScroll:true});}
function resume(){close();release();view(count>0?'count':'drive');$('pause').focus({preventScroll:true});}
function pause(){if(!['drive','count'].includes(mode))return;release();view('pause');modal('Race paused',['Take a breather. Your position is saved for this run.'],[['Resume',resume],['Restart',begin],['Garage',menu]]);}
function showHelp(){modal('Controls',[
 'Keyboard: W / S for gas and brake, A / D to steer, or use the arrows. Esc pauses. Q and E strike left and right. Hold Shift for a kick.',
 'Z punches, X kicks and C swings a backhand at the nearest rider. Use a backhand as you pull ahead. A kick reaches farther but takes longer.',
 'Touch: hold GAS and steer with your other thumb. L HIT and R HIT strike to either side. KICK and BACK target the closest rider.',
 'Gamepad: steer with the left stick, RT for gas, LT for brake, LB / RB to strike. X punches, Y kicks, B swings back. Menu pauses.',
 'Watch the rival portrait for an incoming strike. Steer clear or land a counter first. Ride behind another bike for a speed boost. Finish in the top three to unlock the next course.'
 ],[['Back',close]]);}
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*10)%10);
function hud(force){
 const c=E.circuits[stage];$('course').textContent=c.name.toUpperCase();$('place').textContent=run.rank+' / 8';
 $('clock').textContent=stamp(run.time);$('speed').textContent=Math.round(run.v*3.6);$('trackbar').style.width=100*run.z/c.length+'%';$('health').style.width=run.health+'%';$('health').style.background=run.health<40?'#ff8172':'#7ae6c0';
 const {gear,rpm}=gearbox(run.v);
 $('gear').textContent=gear||'N';$('rpm').style.width=rpm*100+'%';
 profile('player',run);
 $('playerinfo').textContent=run.recover?'Recovering':run.draft>.52?'Slipstream':E.bikes[bike].name;
 const r=E.nearest(run);
 $('opponent').hidden=!r;
 if(r){
  profile('opponent',r);
  $('enemyhealth').style.width=r.health+'%';
  const side=r.x<run.x?'LEFT':'RIGHT';
  const danger=r.attack&&!r.attack.resolved&&r.attack.t<=r.attack.wind+.095;
  const normal=r.z<run.z-.5?'backhand':'punch';
  const cue=E.inRange(run,r,normal)?'HIT ':E.inRange(run,r,'kick')?'KICK ':E.inRange(run,r,'backhand')?'BACK ':'';
  const ready=mode==='drive'&&!run.cool&&!run.recover&&!r.hit&&cue;
  $('opponent').dataset.alert=danger?'danger':ready?'ready':'';
  $('threat').textContent=danger?side+' · '+r.attack.kind:r.stun?'Staggered':ready?cue+side:side+' · '+Math.abs(Math.round(r.z-run.z))+' M';
 }
 const message=force??(run.noteTime?run.note:'');
 if($('notice').textContent!==message)$('notice').textContent=message;
 $('notice').dataset.large=String(!!force);
}
function finish(){
 view('result');release();const old=progress.unlocked;progress=E.earn(progress,stage,run.rank,run.time);save();tone(440,.5,'triangle',.055,1.5);
 const unlocked=progress.unlocked>old, actions=[['Race again',begin]];
 if(unlocked)actions.push(['Next course',()=>{stage++;begin();}]);
 actions.push(['Garage',menu]);
 modal(run.rank===1?'Race won':run.rank<=3?'Podium finish':'Race complete',[
  'Position '+run.rank+' / 8  ·  '+stamp(run.time),
  run.strikes+' hits  ·  '+run.knockdowns+' knockdowns  ·  '+run.trafficHits+' traffic hits  ·  '+run.crashes+' wipeouts',
  unlocked?E.circuits[stage+1].name+' unlocked.':run.rank>3?'Finish in the top three to advance.':'Result saved on this device.'
 ],actions);
}
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake'};
const moves={KeyZ:'punch',KeyX:'kick',KeyC:'backhand'};
function queue(side,move){
 if(mode==='drive')queued={side:side||true,move};
}
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!dialog.open){if(mode==='drive'||mode==='count'){e.preventDefault();pause();}return;}
 if(!['drive','count'].includes(mode)||!(moves[e.code]||mapping[e.code]||e.code==='KeyQ'||e.code==='KeyE'))return;
 e.preventDefault();if(mapping[e.code])keys.add(mapping[e.code]);
 else if(!e.repeat){
  if(moves[e.code])queue(0,moves[e.code]);
  else queue(e.code==='KeyQ'?-1:1,e.shiftKey?'kick':undefined);
 }
 init();
});
document.addEventListener('keyup',e=>{if(mapping[e.code])keys.delete(mapping[e.code]);});
dialog.addEventListener('cancel',e=>{e.preventDefault();if(mode==='pause')resume();else if(mode==='result')menu();else close();});
$('touch').querySelectorAll('button').forEach(b=>{
 b.addEventListener('pointerdown',e=>{
  e.preventDefault();init();
  if(b.dataset.attack||b.dataset.move){queue(Number(b.dataset.attack)||0,b.dataset.move);return;}
  try{b.setPointerCapture(e.pointerId);}catch{}
  pointers.set(e.pointerId,b.dataset.hold);b.classList.add('on');
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{
  pointers.delete(e.pointerId);if(![...pointers.values()].includes(b.dataset.hold))b.classList.remove('on');
 });
});
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
$('sound').onclick=()=>{soundOn=!soundOn;setSound();init();save();if(soundOn)tone(392,.2,'triangle',.04);};
$('pause').onclick=pause;$('start').onclick=begin;$('help').onclick=showHelp;
$('track').onchange=()=>{stage=Number($('track').value);preview=E.create(stage,bike,rider);setup();save();};
$('bike').onchange=()=>{bike=Number($('bike').value);preview=E.create(stage,bike,rider);setup();save();};
function pad(){
 const p=navigator.getGamepads?.()?.find(Boolean);
 if(!p){if(padState.active)pause();padState={};return {};}
 padState.active=true;
 const pressed=i=>!!p.buttons[i]?.pressed, edge=i=>{const now=pressed(i), out=now&&!padState[i];padState[i]=now;return out;};
 const a=edge(4), b=edge(5), start=edge(9), go=edge(0);
 if(start&&['count','drive'].includes(mode))pause();else if(start&&mode==='pause')resume();
 if(go&&mode==='menu'&&!dialog.open)begin();
 const punch=edge(2),kick=edge(3),back=edge(1);
 if(mode==='menu'&&!dialog.open&&(a||b)){
  selectRider((rider+(a?-1:1)+E.roster.length)%E.roster.length);save();
 }else if(a||b)queue(a?-1:1);
 else if(punch||kick||back)queue(0,punch?'punch':kick?'kick':'backhand');
 const stick=p.axes[0]||0;
 return {steer:Math.abs(stick)>.15?stick:pressed(14)?-1:pressed(15)?1:0,gas:pressed(7),brake:pressed(6)};
}
function tick(now){
 const dt=E.clamp((now-last)/1000,0,.075);last=now;const p=pad();
 if(mode==='menu'){if(!reduced){
  preview.time+=dt;preview.z+=dt*15;
  preview.bank=.18*Math.cos(preview.time*.92);preview.look=preview.bank;
  preview.tuck=.39+Math.sin(preview.time*1.33)*.17;
 }draw(preview,true);}
 else if(mode==='count'){
  const prior=Math.ceil(count);count=Math.max(0,count-dt);if(Math.ceil(count)!==prior)tone(count>0?330:550,.16,'square',.019);
  if(!count)view('drive');draw(run);hud(count?String(Math.ceil(count)):'GO!');
 }else if(mode==='drive'){
  const held=new Set([...keys,...pointers.values()]);
  const input={gas:held.has('gas')||p.gas,brake:held.has('brake')||p.brake,steer:Number(held.has('right'))-Number(held.has('left'))+(p.steer||0),attack:0};
  acc+=dt;
  while(acc>=1/120&&!run.done){
   input.attack=queued?.side;input.move=queued?.move;queued=0;
   const strikes=run.strikes,oldHealth=run.health,crashes=run.crashes;
   E.step(run,input,1/120);acc-=1/120;
   if(run.strikes>strikes)tone(155,.19,'square',.035,.45);
   if(run.crashes>crashes)tone(160,.64,'sawtooth',.063,.14);
   else if(run.health<oldHealth-7)tone(114,.21,'triangle',.042,.49);
  }
  draw(run);hud(run.time<.55?'GO!':undefined);if(run.done)finish();
 }else if(run)draw(run);
 sounds();requestAnimationFrame(tick);
}
setup();view('menu');requestAnimationFrame(tick);
})();
