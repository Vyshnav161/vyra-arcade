/* DOM, canvas artwork, input and audio. No external assets or network calls. */
(() => {
'use strict';
const E=window.Apex,{COURSES,CARS,clamp,mix}=E, $=id=>document.getElementById(id);
const view=$('world'),ctx=view.getContext('2d'), map=$('map'),mc=map.getContext('2d'),dialog=$('modal'),body=$('dialogBody');
const storeKey='vyra-apex-after-dark-v1';
let save;try{save=E.clean(JSON.parse(localStorage.getItem(storeKey)));}catch{save=E.clean();}
function persist(){try{localStorage.setItem(storeKey,JSON.stringify(save));}catch{/* private or sandboxed storage */}}
let selected=0,mode='race',state='menu',run=null,ready=0,last=performance.now(),acc=0,clock=0,cam=null,trackArt=null,returnFocus;
const input={},keys=new Set(),holds=new Map(),KEY={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'boost'};
const marks=['','BRONZE','SILVER','GOLD'];
const tips=()=>matchMedia('(pointer:coarse)').matches?'Hold GAS and steer':'Hold ↑ / W to accelerate';
function signal(value){if($('signal').textContent!==value)$('signal').textContent=value;}
function resize(){
 const w=view.clientWidth,h=view.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
 const rw=Math.max(1,Math.round(w*ratio)),rh=Math.max(1,Math.round(h*ratio));
 if(view.width!==rw||view.height!==rh){view.width=rw;view.height=rh;cam=null;}
}
new ResizeObserver(resize).observe($('app'));
function noise(seed){return()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
function linePath(g,t){g.beginPath();for(let i=0;i<t.samples.length;i++){const p=t.samples[i];if(i===0)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y);}g.closePath();}
function stroke(g,t,style,width,dash=[]){linePath(g,t);g.strokeStyle=style;g.lineWidth=width;g.lineJoin='round';g.setLineDash(dash);g.stroke();g.setLineDash([]);}
function art(t){
 const c=document.createElement('canvas');c.width=1800;c.height=1360;
 const g=c.getContext('2d'),rand=noise(487+COURSES.indexOf(t)*997);
 g.fillStyle=t.ground;g.fillRect(0,0,c.width,c.height);g.translate(300,300);
 g.lineWidth=1;
 for(let x=-288;x<1500;x+=24)for(let y=-291;y<1060;y+=24){g.fillStyle=rand()>.84?t.color+'55':'#d2ebed16';g.fillRect(x,y,1,1);}
 for(let i=0;i<330;i++){
  const x=rand()*1200,y=rand()*760,w=5+rand()*25,h=4+rand()*18,depth=Math.hypot(x-600,y-380);
  const near=t.samples.some(p=>Math.abs(p.x-x)<t.width*.5+35&&Math.abs(p.y-y)<t.width*.5+35);
  if(near)continue;
  g.fillStyle='#0004';g.fillRect(x+5,y+6,w,h);
  g.fillStyle=t.id==='harbor'?'#124350':t.id==='desert'?'#54332c':'#303b59';g.fillRect(x,y,w,h);
  if(depth>170){g.fillStyle=t.color+(rand()>.62?'77':'2c');g.fillRect(x,y,w,2);}
 }
 if(t.id==='harbor'){
  for(let i=0;i<34;i++){const x=380+rand()*490,y=315+rand()*204;g.strokeStyle='#64e6f023';g.beginPath();g.moveTo(x,y);g.lineTo(x+13+rand()*67,y);g.stroke();}
 }
 g.fillStyle=t.color+'24';g.font='italic 900 75px system-ui';g.textAlign='center';g.fillText(t.id==='harbor'?'DOCK 01':t.id==='desert'?'BASIN 02':'PASS 03',600,495);
 stroke(g,t,'#0007',t.width+25);stroke(g,t,t.color+'32',t.width+12);stroke(g,t,'#0d141d',t.width+6);stroke(g,t,t.color+'a8',t.width+2);stroke(g,t,t.road,t.width);
 stroke(g,t,'#a9c2d52a',1.1,[9,16]);
 for(let i=0;i<t.length;i+=12){
  const p=t.at(i);if(Math.abs(p.bend)<.004)continue;
  for(const side of [-1,1]){
   const q=t.at(i,side*(t.width*.5-3));g.save();g.translate(q.x,q.y);g.rotate(q.a);
   g.fillStyle=Math.floor(i/12)%2===0?'#f4e8dbcc':t.color+'ac';g.fillRect(-6,-2,12,4);g.restore();
  }
 }
 const start=t.at(0);g.save();g.translate(start.x,start.y);g.rotate(start.a);
 for(let i=0;i<2;i++)for(let j=0;j<12;j++){
  g.fillStyle=(i+j)%2===0?'#dfecef':'#111821';g.fillRect(i*5-5,j*t.width/12-t.width/2,5,t.width/12+.5);
 }
 g.restore();return c;
}
function auto(t){trackArt=art(t);}
function car(g,p,t,isSelf=false,time=0,boost=false){
 const a=t.at(p.s,p.l);g.save();g.translate(a.x,a.y);g.rotate(a.a+(p.lat||0)*.0028);
 if(boost){g.fillStyle='#ddfa6680';g.beginPath();g.moveTo(-11,-6);g.lineTo(-32-7*Math.sin(time*37),0);g.lineTo(-11,6);g.fill();}
 g.fillStyle='#0009';g.fillRect(-13,-6,28,17);
 g.fillStyle='#080e15';for(const x of [-11,7])for(const y of [-10,6])g.fillRect(x,y,6,4);
 g.fillStyle=p.color;g.beginPath();g.moveTo(-13,-8);g.lineTo(8,-8);g.lineTo(14,-5);g.lineTo(14,5);g.lineTo(8,8);g.lineTo(-13,8);g.closePath();g.fill();
 g.fillStyle='#141b28';g.fillRect(-5,-6,10,12);g.fillStyle='#8cacc1';g.fillRect(3,-5,2,10);
 g.fillStyle='#fff6cc';g.fillRect(12,-6,2,4);g.fillRect(12,2,2,4);g.fillStyle='#fc695e';g.fillRect(-14,-6,2,4);g.fillRect(-14,2,2,4);
 if(isSelf){g.rotate(-a.a-(p.lat||0)*.0028);g.fillStyle=p.color;g.beginPath();g.moveTo(0,-20);g.lineTo(-5,-27);g.lineTo(5,-27);g.fill();}
 g.restore();
}
function mini(t){
 mc.clearRect(0,0,172,116);mc.save();mc.translate(3,4);mc.scale(.138,.138);
 stroke(mc,t,'#fff4',22);stroke(mc,t,t.color+'ac',8);
 if(run){for(const p of [...run.rivals,run.player]){
  const pt=t.at(p.s);mc.beginPath();mc.arc(pt.x,pt.y,p===run.player?22:14,0,7);mc.fillStyle=p.color;mc.fill();
 }}mc.restore();
}
function render(t,dt){
 const w=view.width,h=view.height;ctx.fillStyle='#0a1118';ctx.fillRect(0,0,w,h);
 if(!trackArt)return;
 const menu=state==='menu';
 const cameraTarget=menu?{x:w/h>1.1?485:590,y:395}:t.at(run.player.s+70,0);
 const scale=menu?Math.max(w/1100,h/750)*1.02:Math.min(w/460,h/340)*1.03;
 if(!cam)cam={x:cameraTarget.x,y:cameraTarget.y};
 const speed=1-Math.exp(-dt*7);cam.x=mix(cam.x,cameraTarget.x,speed);cam.y=mix(cam.y,cameraTarget.y,speed);
 ctx.save();ctx.translate(w*(menu&&w/h>1.1?.54:.5),h*(menu?.52:.5));ctx.scale(scale,scale);ctx.translate(-cam.x,-cam.y);ctx.drawImage(trackArt,-300,-300);
 for(let i=0;i<t.pads.length;i++){
  const pad=t.pads[i],p=t.at(pad.s,pad.l),n=run?Math.floor((run.player.s-pad.s+16)/t.length):0;
  const active=menu||!run||n<0||run.padLaps[i]!==n;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);
  ctx.fillStyle=t.color+(active?'36':'15');ctx.fillRect(-16,-15,32,30);
  ctx.strokeStyle=t.color+(active?'c8':'34');ctx.lineWidth=2;
  for(const x of [-9,0,9]){ctx.beginPath();ctx.moveTo(x-4,-7);ctx.lineTo(x+3,0);ctx.lineTo(x-4,7);ctx.stroke();}
  ctx.restore();
 }
 if(menu){
  for(let i=0;i<5;i++)car(ctx,{s:clock*(105+i*8)+i*112,l:i%2?24:-18,color:i%2?t.color:'#ddfa66'},t);
 }else{
  for(const p of run.rivals)if(p.finish===null)car(ctx,p,t);
  car(ctx,run.player,t,true,clock,run.boosting&&state==='active');
 }
 ctx.restore();if(!menu)mini(t);
}
let audio,osc,gain,engineMuted;
function soundStart(){
 if(!save.sound)return;
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();osc=audio.createOscillator();gain=audio.createGain();
   const f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=290;osc.type='sawtooth';gain.gain.value=0;
   osc.connect(f).connect(gain).connect(audio.destination);osc.start();
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{});
 }catch{/* unsupported audio */}
}
function tickSound(){
 if(!audio||!osc)return;
 const on=save.sound&&state==='active'&&run.player.v>5;
 if(on){osc.frequency.setTargetAtTime(36+run.player.v*.35,audio.currentTime,.035);engineMuted=false;}
 if(on||!engineMuted){gain.gain.setTargetAtTime(on?(run.boosting?.043:.026):0,audio.currentTime,.045);engineMuted=!on;}
}
function tone(freq,duration=.14){
 if(!save.sound||!audio)return;
 const o=audio.createOscillator(),g=audio.createGain(),at=audio.currentTime;
 o.type='triangle';o.frequency.value=freq;g.gain.value=.065;g.gain.exponentialRampToValueAtTime(.001,at+duration);
 o.connect(g).connect(audio.destination);o.start();o.stop(at+duration);
}
function updateTrackButtons(){
 $('unlockCount').textContent=save.unlocked+' / '+COURSES.length+' OPEN';
 $('raceMode').setAttribute('aria-pressed',String(mode==='race'));$('trialMode').setAttribute('aria-pressed',String(mode==='trial'));
 $('start').innerHTML=(mode==='race'?'START RACE':'START TRIAL')+' <span>↗</span>';
 const t=COURSES[selected],times=E.create(t,'trial',CARS[save.car]).goals;
 $('modeInfo').textContent=mode==='race'?t.laps+' LAPS · 5 RIVALS · '+CARS[save.car].name+' SPEC':'1 LAP · GOLD '+E.format(times[0])+' · '+CARS[save.car].name+' SPEC';
 const tracks=$('tracks');tracks.innerHTML=COURSES.map((track,i)=>{
  const locked=i>=save.unlocked,best=save.bests[track.id+'-'+mode];
  const mini=track.samples.filter((_,j)=>j%5===0).map(p=>Math.round(p.x)+','+Math.round(p.y)).join(' ');
  return '<button class="track" data-track="'+i+'" aria-pressed="'+(i===selected)+'" '+(locked?'disabled':'')+'><svg viewBox="0 0 1200 760" aria-hidden="true"><polygon fill="none" stroke="'+track.color+'" stroke-width="27" points="'+mini+'"/></svg><span><strong>'+track.name+'</strong><small>'+track.region+'</small></span><span class="badge">'+(locked?'LOCKED':best?(marks[best.medal]||E.format(best.time)):'OPEN')+'</span></button>';
 }).join('');
}
function showMenu(){
 if(dialog.open)dialog.close();
 state='menu';run=null;cam=null;clearInputs();$('app').classList.remove('driving');$('menu').hidden=false;$('hud').hidden=true;
 auto(COURSES[selected]);updateTrackButtons();resize();$('start').focus({preventScroll:true});
}
function newRace(){
 if(dialog.open)dialog.close();
 clearInputs(); soundStart();cam=null;
 run=E.create(COURSES[selected],mode,CARS[save.car],save);
 state='count';ready=3.03;acc=0;
 auto(run.track);
 $('app').classList.add('driving');$('menu').hidden=true;$('hud').hidden=false;signal('3');$('tip').textContent=tips();
 resize();updateHud();$('pause').focus({preventScroll:true});
}
function updateHud(){
 const r=run,p=r.player;
 $('positionLabel').textContent=r.mode==='race'?'POSITION':'TARGET';
 $('position').textContent=r.mode==='race'?r.position+'/6':E.format(r.goals[2]).slice(0,-2);
 $('lap').textContent=r.lap+'/'+r.lapCount;
 $('timer').textContent=E.format(r.time).slice(0,-2);
 $('speed').textContent=String(Math.round(p.v*.88)).padStart(3,'0');
 $('charge').style.width=p.energy+'%';$('charge').parentElement.setAttribute('aria-valuenow',Math.round(p.energy));
 $('boostLabel').textContent=r.boosting?'BOOST ACTIVE':'BOOST';
 if(state==='active'){
  signal(r.time<.65?'GO!':'');
  $('tip').textContent=r.lastPad>0&&r.time-r.lastPad<.9?'BOOST CELL +29':r.lastHit>0&&r.time-r.lastHit<.75?'CONTACT':Math.abs(p.l)>r.track.width/2?'OFF TRACK · STEER IN':r.time<5?tips():'';
 }
}
function modal(kicker,title,content,buttons){
 returnFocus=document.activeElement;
 body.innerHTML='<p class="tag">'+kicker+'</p><h2 id="dialogTitle">'+title+'</h2>'+content+'<div class="action">'+buttons+'</div>';
 if(!dialog.open)dialog.showModal();
}
function finish(){
 state='results';clearInputs();const r=run,result=E.record(save,r);persist();tone(result.rank?784:300,.45);
 const title=result.rank?marks[result.rank]+' FINISH':r.mode==='race'?'RACE COMPLETE':'TRIAL COMPLETE';
 const sub=result.unlocked?COURSES[save.unlocked-1].name+' unlocked.':result.rank?(r.mode==='race'?'Podium recorded.':'Medal recorded.'):'Podium or clear the bronze time to unlock a circuit.';
 modal('CHECKERED FLAG',title,'<p>'+sub+(result.pb?' New personal best.':'')+'</p><div class="result-grid"><div><small>FINISH</small><strong>'+E.format(r.time)+'</strong></div><div><small>BEST LAP</small><strong>'+E.format(r.bestLap)+'</strong></div><div><small>'+(r.mode==='race'?'PLACE':'BRONZE')+'</small><strong>'+(r.mode==='race'?r.position+'/6':E.format(r.goals[2]))+'</strong></div></div>',
 (result.unlocked?'<button class="primary" data-act="next">NEXT CIRCUIT</button>':'')+'<button class="'+(result.unlocked?'quiet':'primary')+'" data-act="retry">RACE AGAIN</button><button class="quiet" data-act="menu">MAIN MENU</button>');
}
function pause(){
 if(!['active','count'].includes(state))return;
 clearInputs();state=state==='count'?'paused-count':'paused';
 modal('PIT WALL','PAUSED','<p>Race time stops here.</p>','<button class="primary" data-act="resume">RESUME</button><button class="quiet" data-act="retry">RESTART</button><button class="quiet" data-act="menu">QUIT RACE</button>');
}
function resume(){
 if(state!=='paused'&&state!=='paused-count')return;
 state=state==='paused-count'?'count':'active';if(dialog.open)dialog.close();$('pause').focus({preventScroll:true});
}
function settings(){
 if(state!=='menu')return;
 modal('GARAGE','DRIVER SETTINGS','<label>Car spec<select id="carSetting"><option value="0">ION · balanced</option><option value="1">PULSE · grip</option><option value="2">VOLT · top speed</option></select></label><label>Rival difficulty<select id="difficulty"><option value="rookie">Rookie</option><option value="club">Club</option><option value="pro">Pro</option></select></label><label>Steering assist<input id="assist" type="checkbox"></label><label>Engine &amp; race audio<input id="sound" type="checkbox"></label><p>Settings and records are saved in this browser.</p>','<button class="primary" data-act="close">DONE</button>');
 $('carSetting').value=save.car;$('difficulty').value=save.difficulty;$('assist').checked=save.assist;$('sound').checked=save.sound;
 body.onchange=e=>{
  const val=e.target.value;
  switch(e.target.id){case 'carSetting':save.car=Number(val);break;case 'difficulty':save.difficulty=val;break;case 'assist':save.assist=e.target.checked;break;case 'sound':save.sound=e.target.checked;if(save.sound){soundStart();tone(440);}break;default:return;}
  persist();updateTrackButtons();
 };
}
function guide(){
 modal('DRIVER BRIEFING','HOW TO DRIVE','<ul><li><kbd>↑</kbd> / <kbd>W</kbd> accelerate. <kbd>↓</kbd> / <kbd>S</kbd> brake.</li><li><kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> move across the track. Expect the outside of a corner to pull you wide at speed.</li><li><kbd>SPACE</kbd> spends boost while accelerating. Pick up glowing cells or hold brake while turning at speed to recharge faster.</li><li><kbd>ESC</kbd> / <kbd>P</kbd> pauses. On a phone, use the on-screen buttons; they support two thumbs.</li><li>Finish in the top three or earn a Time Trial medal to open the next circuit.</li></ul>','<button class="primary" data-act="close">BACK TO GRID</button>');
}
function applyInput(){
 for(const action of Object.values(KEY))input[action]=false;
 for(const key of keys)if(KEY[key])input[KEY[key]]=true;
 for(const action of holds.values())input[action]=true;
 for(const b of document.querySelectorAll('[data-hold]'))b.dataset.held=String(!!input[b.dataset.hold]);
}
function clearInputs(){keys.clear();holds.clear();applyInput();}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&dialog.open)return;
 if(state==='menu'||state==='results')return;
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();if(!e.repeat){if(state.startsWith('paused'))resume();else pause();}return;}
 if(KEY[e.code]&&!dialog.open){e.preventDefault();keys.add(e.code);applyInput();}
});
window.addEventListener('keyup',e=>{if(keys.delete(e.code))applyInput();});
window.addEventListener('blur',()=>{clearInputs();pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInputs();pause();}});
for(const b of document.querySelectorAll('[data-hold]')){
 b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);holds.set(e.pointerId,b.dataset.hold);applyInput();});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>{holds.delete(e.pointerId);applyInput();});
 b.addEventListener('contextmenu',e=>e.preventDefault());
}
$('tracks').addEventListener('click',e=>{const b=e.target.closest('[data-track]');if(!b||b.disabled)return;selected=Number(b.dataset.track);auto(COURSES[selected]);cam=null;updateTrackButtons();$('tracks').querySelector('[data-track="'+selected+'"]').focus({preventScroll:true});});
$('raceMode').onclick=()=>{mode='race';updateTrackButtons();};$('trialMode').onclick=()=>{mode='trial';updateTrackButtons();};
$('start').onclick=newRace;$('pause').onclick=pause;$('guide').onclick=guide;$('settings').onclick=settings;
dialog.addEventListener('cancel',e=>{if(state.startsWith('paused')){e.preventDefault();resume();}else if(state==='results'){e.preventDefault();showMenu();}});
dialog.addEventListener('close',()=>{body.onchange=null;if(state==='menu'&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
body.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;switch(b.dataset.act){
 case 'next':selected=Math.min(save.unlocked-1,selected+1);newRace();break;
 case 'retry':newRace();break;case 'menu':showMenu();break;case 'resume':resume();break;case 'close':dialog.close();break;
}});
function frame(now){
 const dt=clamp((now-last)/1000,0,.10);last=now;clock+=dt;
 if(state==='count'){
  const n=Math.ceil(ready);ready-=dt;
  if(ready<=0){state='active';tone(690,.25);}
  else{const m=Math.min(3,Math.ceil(ready));if(Math.min(3,n)!==m)tone(320);signal(String(m));}
 }
 if(state==='active'){
  acc+=dt;const step=1/120;
  while(acc>=step&&!run.finished){E.step(run,input,step);acc-=step;}
  updateHud();if(run.finished)finish();
 }
 tickSound();render(COURSES[selected],dt);requestAnimationFrame(frame);
}
showMenu();requestAnimationFrame(frame);
})();
