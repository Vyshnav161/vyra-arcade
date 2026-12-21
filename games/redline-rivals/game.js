(() => {
'use strict';
const E=window.Redline,draw=window.RedlineDraw,$=id=>document.getElementById(id), key='vyra-redline-rivals-1';
let saved;try{saved=JSON.parse(localStorage.getItem(key))||{};}catch{saved={};}
let progress=E.earn(saved.progress,-1,8,0), stage=E.clamp(Number(saved.stage)||0,0,progress.unlocked)|0,bike=E.clamp(Number(saved.bike)||0,0,E.bikes.length-1)|0;
let mode='menu',run=null,preview=E.create(stage,bike),count=0,acc=0,last=performance.now(),queued=0;
const keys=new Set(),pointers=new Map(),dialog=$('dialog'),buttons=$('dialog-body');
let audio, motor, engineGain, filter,soundOn=saved.sound===true, melodyClock=0,notes=0,padState={};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function save(){try{localStorage.setItem(key,JSON.stringify({progress,stage,bike,sound:soundOn}));}catch{}}
function setSound(){const b=$('sound');b.textContent=soundOn?'Sound on':'Sound off';b.setAttribute('aria-pressed',String(soundOn));}
function init(){
 if(!soundOn)return;try{
  if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();motor=audio.createOscillator();filter=audio.createBiquadFilter();engineGain=audio.createGain();engineGain.gain.value=0;motor.type='triangle';motor.connect(filter);filter.connect(engineGain);engineGain.connect(audio.destination);motor.start();}
  if(audio.state==='suspended')audio.resume().catch(()=>{});
 }catch{}
}
function tone(freq,dur,type,amp,fall=1){
 if(!soundOn||!audio||audio.state!=='running')return;const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*fall),t+dur);
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(amp,t+.016);g.gain.exponentialRampToValueAtTime(.001,t+dur);
 o.connect(g);g.connect(audio.destination);o.start();o.stop(t+dur+.005);
}
function sounds(dt){
 if(!audio||!motor||!engineGain)return;
 const v=run?.v||0,t=audio.currentTime;motor.frequency.setTargetAtTime(27+v*1.58,t,.08);
 engineGain.gain.setTargetAtTime(mode==='drive'&&soundOn?.032:0,t,.09);filter.frequency.setTargetAtTime(122+v*5,t,.12);
 if(soundOn&&mode==='drive'){melodyClock+=dt;if(melodyClock>.24){melodyClock-=.24;const melody=[110,220,261.63,220,98,196,246.94,196,87.31,174.61,220,174.61,98,196,293.66,196];tone(melody[notes++%melody.length],.19,'triangle',.022);}}
}
const options=(select,arr,label,locked)=>{select.replaceChildren(...arr.map((a,i)=>{const o=document.createElement('option');o.value=i;o.textContent=a.name+(locked(i)?' 🔒':'');o.disabled=locked(i);o.label=o.textContent;return o;}));select.value=String(label);};
function setup(){
 options($('track'),E.circuits,stage,i=>i>progress.unlocked);
 options($('bike'),E.bikes,bike,()=>false);
 const r=progress.records[stage], c=E.circuits[stage];
 $('trackinfo').textContent=(c.length/1000).toFixed(2)+' KM · '+c.terrain+(r?' · BEST '+r.rank+'/8':'');
 $('bikeinfo').textContent=E.bikes[bike].tag+' · '+Math.round(E.bikes[bike].speed*3.6)+' KM/H';
 setSound();
}
function release(){keys.clear();pointers.clear();queued=0;for(const b of document.querySelectorAll('#touch button'))b.classList.remove('on');}
function view(s){mode=s;$('menu').hidden=s!=='menu';$('hud').hidden=!['count','drive','pause','result'].includes(s);$('touch').hidden=!['count','drive'].includes(s);$('pause').hidden=!['drive','count'].includes(s);}
function close(){if(dialog.open)dialog.close();}
function modal(title,items,actions){
 buttons.replaceChildren();const h=document.createElement('h2');h.textContent=title;buttons.append(h);
 for(const item of items){const p=document.createElement('p');p.textContent=item;buttons.append(p);}
 for(const [label,fn] of actions){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',fn);buttons.append(b);}
 if(!dialog.open)dialog.showModal();
}
function menu(){close();release();run=null;preview=E.create(stage,bike);setup();view('menu');}
function begin(){close();release();init();run=E.create(stage,bike);count=2.75;acc=0;melodyClock=0;notes=0;view('count');hud('3');$('pause').focus({preventScroll:true});}
function resume(){close();release();view(count>0?'count':'drive');$('pause').focus({preventScroll:true});}
function pause(){if(!['drive','count'].includes(mode))return;release();view('pause');modal('Race paused',['Take a breather. Your position is saved for this run.'],[['Resume',resume],['Restart',begin],['Garage',menu]]);}
function showHelp(){modal('Controls',[
 'Keyboard: W / ↑ to accelerate, S / ↓ to brake, A / D or ← / → to steer. Press Q to strike left and E to strike right. Esc pauses.',
 'Touch: hold GAS while steering with your other thumb. Tap L HIT or R HIT when a rival rides alongside.',
 'Gamepad: left stick steers, RT accelerates, LT brakes, LB / RB strike left / right, Menu pauses.',
 'Get alongside rivals before striking. Avoid traffic and the shoulder. Finish in the top three to unlock the next course.'
 ],[['Back',close]]);}
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*10)%10);
function hud(force){
 const c=E.circuits[stage];$('course').textContent=c.name.toUpperCase();$('place').textContent=run.rank+' / 8';
 $('clock').textContent=stamp(run.time);$('speed').textContent=Math.round(run.v*3.6);$('trackbar').style.width=100*run.z/c.length+'%';$('health').style.width=run.health+'%';$('health').style.background=run.health<40?'#ff8172':'#7ae6c0';
 $('notice').textContent=force??(run.noteTime>0?run.note:'');
}
function finish(){
 view('result');release();const old=progress.unlocked;progress=E.earn(progress,stage,run.rank,run.time);save();tone(440,.5,'triangle',.055,1.5);
 const unlocked=progress.unlocked>old, actions=[['Race again',begin]];
 if(unlocked)actions.push(['Next course',()=>{stage++;begin();}]);
 actions.push(['Garage',menu]);
 modal(run.rank===1?'Race won':run.rank<=3?'Podium finish':'Race complete',[
  'Position '+run.rank+' / 8  ·  '+stamp(run.time),
  run.strikes+' rival hits  ·  '+run.trafficHits+' traffic hits  ·  '+run.crashes+' wipeouts',
  unlocked?E.circuits[stage+1].name+' unlocked.':run.rank>3?'Finish in the top three to advance.':'Result saved on this device.'
 ],actions);
}
const mapping={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake'};
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!dialog.open){if(mode==='drive'||mode==='count'){e.preventDefault();pause();}return;}
 if(!['drive','count'].includes(mode)||!(mapping[e.code]||e.code==='KeyQ'||e.code==='KeyE'))return;
 e.preventDefault();if(mapping[e.code])keys.add(mapping[e.code]);
 else if(!e.repeat)queued=e.code==='KeyQ'?-1:1;
 init();
});
document.addEventListener('keyup',e=>{if(mapping[e.code])keys.delete(mapping[e.code]);});
dialog.addEventListener('cancel',e=>{e.preventDefault();if(mode==='pause')resume();else if(mode==='result')menu();else close();});
$('touch').querySelectorAll('button').forEach(b=>{
 b.addEventListener('pointerdown',e=>{
  e.preventDefault();init();
  if(b.dataset.attack){queued=Number(b.dataset.attack);return;}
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
$('track').onchange=()=>{stage=Number($('track').value);preview=E.create(stage,bike);setup();save();};
$('bike').onchange=()=>{bike=Number($('bike').value);preview=E.create(stage,bike);setup();save();};
function pad(){
 const p=navigator.getGamepads?.()?.find(Boolean);
 if(!p){padState={};return {};}
 const pressed=i=>!!p.buttons[i]?.pressed, edge=i=>{const now=pressed(i), out=now&&!padState[i];padState[i]=now;return out;};
 const a=edge(4), b=edge(5), start=edge(9), go=edge(0);
 if(start&&['count','drive'].includes(mode))pause();else if(start&&mode==='pause')resume();
 if(go&&mode==='menu'&&!dialog.open)begin();
 if(a)queued=-1;else if(b)queued=1;
 const stick=p.axes[0]||0;
 return {steer:Math.abs(stick)>.15?stick:pressed(14)?-1:pressed(15)?1:0,gas:pressed(7),brake:pressed(6)};
}
function tick(now){
 const dt=E.clamp((now-last)/1000,0,.075);last=now;const p=pad();
 if(mode==='menu'){if(!reduced)preview.z+=dt*20;draw(preview,true);}
 else if(mode==='count'){
  const prior=Math.ceil(count);count=Math.max(0,count-dt);if(Math.ceil(count)!==prior)tone(count>0?330:550,.16,'square',.019);
  if(!count)view('drive');draw(run);hud(count?String(Math.ceil(count)):'GO!');
 }else if(mode==='drive'){
  const held=new Set([...keys,...pointers.values()]);
  const input={gas:held.has('gas')||p.gas,brake:held.has('brake')||p.brake,steer:Number(held.has('right'))-Number(held.has('left'))+(p.steer||0),attack:0};
  acc+=dt;
  while(acc>=1/120&&!run.done){
   input.attack=queued;queued=0;
   const strikes=run.strikes,oldHealth=run.health;
   E.step(run,input,1/120);acc-=1/120;
   if(run.strikes>strikes)tone(155,.19,'square',.035,.45);
   if(run.health<oldHealth-7)tone(114,.21,'triangle',.042,.49);
  }
  draw(run);hud(run.time<.55?'GO!':undefined);if(run.done)finish();
 }else if(run)draw(run);
 sounds(dt);requestAnimationFrame(tick);
}
setup();view('menu');requestAnimationFrame(tick);
})();
