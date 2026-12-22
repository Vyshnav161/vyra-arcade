(() => {
  'use strict';
  const A=window.Atlas, R=window.AtlasRenderer, $=id=>document.getElementById(id), D=$('dialog'), modal=$('modalBody'), app=$('app');
  const key='vyra-outrun-atlas-v1', defaultPrefs={mode:'highway',car:0,sound:false,records:{}};
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key))||{}; } catch { saved={}; }
  const o={...defaultPrefs,...saved};
  o.mode=Object.hasOwn(A.modes,o.mode)?o.mode:'highway';
  o.car=Number.isInteger(Number(o.car))&&A.cars[o.car]?Number(o.car):0;
  o.records=o.records&&typeof o.records==='object'?o.records:{};
  o.sound=o.sound===true;
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(o));}catch{}};
  const pad=(x,n)=>String(x).padStart(n,'0');
  const routeInput=$('seed');
  const newSeed=()=>Math.random().toString(36).slice(2,8).toUpperCase().padEnd(6,'7');
  const initialSeed=new URLSearchParams(location.search).get('seed');
  routeInput.value=(initialSeed||newSeed()).slice(0,22);
  let state='menu', run=null, last=performance.now(), accumulator=0, shown=0, lastFocus=null, count=0;
  let menuDemo=A.create(A.seedOf(routeInput.value.toUpperCase()),o.mode,o.car), prevSeed=routeInput.value, menuShift=0;
  const keys=new Set(), held=new Map(), zero={steer:0};
  const codes={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let audio=null,gain=null,filter=null,eng=null,harmonic=null;
  function initSound(){
    if(!o.sound)return;
    try{
      if(!audio){
        const Ctx=window.AudioContext||window.webkitAudioContext;
        if(!Ctx)return;
        audio=new Ctx();gain=audio.createGain();gain.gain.value=0;
        filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;
        eng=audio.createOscillator();eng.type='sawtooth';eng.frequency.value=34;
        harmonic=audio.createOscillator();harmonic.type='triangle';
        eng.connect(filter);harmonic.connect(filter);filter.connect(gain);
        gain.connect(audio.destination);eng.start();harmonic.start();
      }
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    }catch{}
  }
  function audioFrame(active){
    if(!audio||!eng||!filter||!gain)return;
    const rpm=run?.rpm||900,t=audio.currentTime;
    const load=run?.boosting?1:run?.accel>0?.74:.32;
    eng.frequency.setTargetAtTime(rpm/40,t,.044);
    harmonic.frequency.setTargetAtTime(rpm/19.94,t,.05);
    filter.frequency.setTargetAtTime(100+rpm*(.031+.057*load),t,.1);
    gain.gain.setTargetAtTime(active && o.sound ? .012+load*.015 : 0,t,.07);
  }
  function soundUI(){
    $('sound').textContent=o.sound?'SOUND ON':'SOUND OFF';
    $('sound').setAttribute('aria-pressed',String(o.sound));
  }
  function updateSetup(){
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===o.mode)));
    document.querySelectorAll('[data-car]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.car===o.car)));
    const b=o.records[o.mode];
    $('best').textContent=b&&Number.isFinite(b.score)&&Number.isFinite(b.km)?'BEST  '+b.score.toLocaleString()+' PTS  ·  '+b.km.toFixed(2)+' KM':'BEST  ·  NO RUN RECORDED';
    previewLabel();
    menuDemo.mode=o.mode;menuDemo.car=o.car;
    soundUI();
  }
  A.cars.forEach((c,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.car=i;b.style.setProperty('--paint',c.color);
    const swatch=document.createElement('i'), title=document.createElement('strong'), subtitle=document.createElement('small');
    title.textContent=c.name;subtitle.textContent=c.tag;b.append(swatch,title,subtitle);$('cars').append(b);
    b.addEventListener('click',()=>{o.car=i;save();updateSetup();});
  });
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{o.mode=b.dataset.mode;save();updateSetup();}));
  $('sound').addEventListener('click',()=>{o.sound=!o.sound;save();soundUI();initSound();audioFrame(state==='drive');});
  $('reroll').addEventListener('click',()=>{routeInput.value=newSeed();resetDemo();});
  function previewLabel(){
    $('previewLocation').textContent=A.regions[A.regionIndex(menuDemo.seed,0)].name;
  }
  function resetDemo(){
    prevSeed=routeInput.value.toUpperCase().trim().replace(/[^A-Z0-9 _-]/g,'');
    menuDemo=A.create(A.seedOf(prevSeed.toUpperCase()),o.mode,o.car);menuShift=0;previewLabel();
  }
  routeInput.addEventListener('input',resetDemo);
  function release(){
    keys.clear();held.clear();document.querySelectorAll('[data-held=true]').forEach(b=>b.dataset.held='false');
  }
  function getInput(){
    const all=new Set([...keys,...held.values()]);
    return {steer:+all.has('right')-(+all.has('left')),throttle:all.has('gas'),brake:all.has('brake'),boost:all.has('boost')};
  }
  document.querySelectorAll('[data-hold]').forEach(b=>{
    const on=e=>{
      if(state!=='drive'&&state!=='count')return;
      e.preventDefault();initSound();
      try{b.setPointerCapture(e.pointerId);}catch{}
      held.set(e.pointerId,b.dataset.hold);b.dataset.held='true';
    };
    const off=e=>{
      held.delete(e.pointerId);
      b.dataset.held=String([...held.values()].includes(b.dataset.hold));
    };
    b.addEventListener('pointerdown',on);
    b.addEventListener('pointerup',off);
    b.addEventListener('pointercancel',off);
    b.addEventListener('lostpointercapture',off);
  });
  const view = (v)=>{
    $('menu').hidden=v!=='menu';$('foot').hidden=v!=='menu';
    $('hud').hidden=v==='menu';$('pause').hidden=v!=='running';
    app.classList.toggle('driving',v!=='menu');
    if(v!=='menu')window.scrollTo(0,0);
  };
  const cleanSeed = () => {
    const x=routeInput.value.trim().toUpperCase().replace(/[^A-Z0-9 _-]/g,'').slice(0,22)||newSeed();
    routeInput.value=x;
    return x;
  };
  function start(){
    if(D.open)D.close();
    release();initSound();
    const seed=cleanSeed();
    if(seed!==prevSeed)resetDemo();
    run=A.create(A.seedOf(seed),o.mode,o.car);run.label=seed;
    state='count';count=2.5;accumulator=0;shown=0;
    view('running');hud('READY');
    $('pause').focus({preventScroll:true});
  }
  function home(){
    if(D.open)D.close();
    release();state='menu';run=null;redraw=true;
    view('menu');updateSetup();audioFrame(false);
    $('start').focus({preventScroll:true});
  }
  function hud(override){
    if(!run)return;
    const r=A.regions[A.regionIndex(run.seed,run.z)];
    $('modeLabel').textContent=A.modes[run.mode].name.toUpperCase();
    $('region').textContent=r.name;$('surface').textContent=(run.offroad?'SHOULDER':(run.mode==='rally'?'GRAVEL':'ASPHALT')+' · '+r.surface.toUpperCase());
    $('distance').textContent=(run.z/1000).toFixed(2);
    $('score').textContent=Math.floor(run.points);
    $('goalLabel').textContent=A.modes[run.mode].timed?'TIME LEFT':'NEXT GATE';
    $('goal').textContent=A.modes[run.mode].timed?Math.ceil(run.remaining)+' s':Math.ceil(Math.max(0,run.nextGate-run.z))+' m';
    $('speed').textContent=pad(Math.round(run.v*3.6),3);
    $('gear').textContent=run.v<.4?'N':'D'+run.gear;
    $('rpm').value=run.rpm;
    $('health').value=run.health;$('boost').value=run.nitro;
    const n=override ?? (run.noticeTime>0?run.notice:'');
    if($('notice').textContent!==n)$('notice').textContent=n;
  }
  function reveal(title,body,buttons){
    lastFocus=document.activeElement;modal.replaceChildren();
    const label=document.createElement('div'),h=document.createElement('h2');
    label.className='kicker';label.textContent='OUTRUN ATLAS';h.id='modalTitle';h.textContent=title;
    modal.append(label,h);
    const p=document.createElement('p');p.textContent=body;modal.append(p);
    if(title==='How to drive'){
      const ul=document.createElement('ul');for(const x of [
        'Accelerate with W or ↑ and brake with S or ↓. The car shifts automatically.',
        'Brake earlier on descents, gravel and wet or snowy roads. Watch the yellow chevrons for tight bends.',
        'Steer with A/D or ←/→. Hold Space or Shift for boost.',
        'On a phone, hold ACCEL and steer with the other thumb.',
        'Pass close without touching traffic for a combo. Checkpoints restore condition and boost, or add time in Rally.',
        'Press P or Esc to pause. Road seeds can be shared with ?seed=CODE.'
      ]){const li=document.createElement('li');li.textContent=x;ul.append(li);}modal.append(ul);
    }
    const actions=document.createElement('div');actions.className='modal-actions';
    buttons.forEach(([text,call],i)=>{const b=document.createElement('button');b.type='button';b.className=i===0?'primary':'quiet';b.textContent=text;b.addEventListener('click',call);actions.append(b);});
    modal.append(actions);D.showModal();
  }
  function closeOnly(){
    D.close();if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  }
  function resume(){
    if(D.open)D.close();
    state=count>0?'count':'drive';last=performance.now();release();initSound();
    $('pause').focus({preventScroll:true});
  }
  function pause(){
    if(state!=='drive'&&state!=='count')return;
    state='paused';redraw=true;release();audioFrame(false);
    const actions=[['Resume',resume],['Restart route',start]];
    if(run.z>0)actions.push(['Finish run',()=>{D.close();run.ended='Run finished';end();}]);
    actions.push(['Garage',home]);
    reveal('Paused','Route '+run.label+' · '+(run.z/1000).toFixed(2)+' km',actions);
  }
  function end(){
    state='end';redraw=true;release();audioFrame(false);view('ended');hud('');
    const score=Math.floor(run.points), km=run.z/1000, old=o.records[run.mode];
    const best=!old||!Number.isFinite(old.score)||score>old.score;
    if(best){o.records[run.mode]={score,km};save();}
    reveal(run.ended,(best?'Personal best! ': '')+km.toFixed(2)+' km · '+score.toLocaleString()+' points · '+run.overtakes+' passes · '+run.gates+' checkpoints.',[['Try again',start],['Garage',home]]);
  }
  $('start').addEventListener('click',start);
  $('pause').addEventListener('click',pause);
  $('guide').addEventListener('click',()=>reveal('How to drive','Three modes, one endless road. Your chosen seed sets the route.',[['Back to garage',closeOnly]]));
  D.addEventListener('cancel',e=>{
    e.preventDefault();if(state==='paused')resume();else if(state==='menu')closeOnly();else if(state==='end')home();
  });
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='KeyP'||e.code==='Escape'){
      if((state==='drive'||state==='count')&&!D.open){e.preventDefault();if(!e.repeat)pause();}
      else if(state==='paused'&&e.code==='KeyP'&&!e.repeat){e.preventDefault();resume();}
      return;
    }
    if((state!=='drive'&&state!=='count')||!codes[e.code])return;
    e.preventDefault();keys.add(codes[e.code]);initSound();
  });
  window.addEventListener('keyup',e=>{if(codes[e.code])keys.delete(codes[e.code]);});
  window.addEventListener('blur',()=>{release();if(state==='drive'||state==='count')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){release();pause();}});
  const overlay=$('weather'),ctx=overlay.getContext('2d');
  let painted=false;
  function effects(s){
    const weather=A.climate(s.seed,s.z);
    if(!weather.rain&&!weather.snow&&!s.hit&&!painted)return;
    const w=overlay.clientWidth,h=overlay.clientHeight;
    if(w!==overlay.width||h!==overlay.height){overlay.width=w;overlay.height=h;}
    ctx.clearRect(0,0,w,h);
    painted=!!(weather.rain||weather.snow||s.hit);
    if(s.hit>.48){
      const glow=ctx.createRadialGradient(w*.5,h*.5,h*.22,w*.5,h*.5,Math.hypot(w,h)/2);
      glow.addColorStop(0,'#e5544200');glow.addColorStop(1,'#ed49377d');
      ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    }
    for(const snow of [true,false]){
      const amount=snow?weather.snow:weather.rain;
      if(!amount)continue;
      ctx.strokeStyle=snow?'#f4faff':'#dfeffc';
      ctx.globalAlpha=amount*(snow?.65:.26);
      ctx.lineWidth=snow?1.9:1;
      ctx.beginPath();
      const n=Math.min(390,Math.max(85,w*h/4250));
      for(let i=0;i<n;i++){
        const depth=A.hash(s.seed,i,90),dy=(snow?63:595)*(.64+depth*.7);
        const t=s.time+12.5, lane=A.hash(s.seed,i,89);
        const x=(lane*w+t*(snow?17:86)+s.z*(lane-.5)*1.7+1e3*w)%w;
        const y=(A.hash(s.seed,i,91)*h+t*dy+s.z*depth*1.3)%h;
        const spread=(x-w*.5)*s.v*.00016;
        ctx.moveTo(x,y);
        ctx.lineTo(x+(snow?.6:2.6)+spread,y+(snow?1.7:9+depth*9));
      }
      ctx.stroke();ctx.globalAlpha=1;
    }
  }
  let redraw=true;
  const invalidate=()=>{redraw=true;};
  window.addEventListener('resize',invalidate);
  for(const image of [window.AtlasLandscape.horizons,window.AtlasLandscape.vegetation]){
    image.addEventListener('load',invalidate);
  }
  app.addEventListener('click',invalidate);
  routeInput.addEventListener('input',invalidate);
  function frame(now){
    // Avoid rebuilding a still scene. Keep driving at the display refresh rate.
    const idle=state==='paused'||state==='end'||(state==='menu'&&reduced.matches);
    if(!redraw && (idle || (state==='menu'&&now-last<32))){
      requestAnimationFrame(frame);return;
    }
    redraw=false;
    const elapsed=Math.min(.11,Math.max(0,(now-last)/1000));last=now;
    const controls=getInput();
    if(state==='menu'){
      if(!reduced.matches)menuShift+=elapsed*6.4;
      menuDemo.z=menuShift;menuDemo.time=menuShift/6.4;
      R.render(menuDemo,zero,true);
    }else if(state==='count'){
      count=Math.max(0,count-elapsed);R.render(run,controls);
      hud(count>.45?String(Math.ceil(count-.45)):'GO!');
      if(count<=0){state='drive';run.notice='GO!';run.noticeTime=.65;}
    }else{
      if(state==='drive'){
        accumulator+=elapsed;
        while(accumulator>=1/120){A.step(run,controls,1/120);accumulator-=1/120;}
        shown+=elapsed;
        if(shown>=.07){hud();shown=0;}
        if(run.ended)end();
      }
      if(run)R.render(run,state==='drive'?controls:zero);
    }
    effects(state==='menu'?menuDemo:run);
    audioFrame(state==='drive' || state==='count');
    requestAnimationFrame(frame);
  }
  updateSetup();view('menu');requestAnimationFrame(frame);
})();
