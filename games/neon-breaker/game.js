(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('board'), ctx = canvas.getContext('2d');
  const W = 520, H = 430, PY = 397, PH = 11, R = 6;
  const KEY = 'vyra.arcade.neon-breaker.best.v1';
  const stages = [
    {name:'First Contact', speed:250, paddle:104, rows:[
      ' 111111 ', '11111111', '11111111', ' 111111 '
    ]},
    {name:'Signal Stack', speed:285, paddle:93, rows:[
      '1 1221 1', '11122111', ' 111111 ', '  1111  ', '   11   '
    ]},
    {name:'Core Array', speed:320, paddle:86, rows:[
      '12122121','21111112','11222211','12111121',' 112211 '
    ]}
  ];
  const colors = ['#d29cff','#97adff','#70edff','#63f8cf','#fbde91'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const movement = {left:false,right:false};
  const ball = {x:W/2,y:PY-R-1,vx:0,vy:0};
  const clamp = (x,l,h) => Math.max(l,Math.min(h,x));
  let phase = 'intro', index = 0, score = 0, lives = 3, px = W/2, bricks = [], sparks = [];
  let pointer = null, target = null, previous = 0, acc = 0, best = 0, serve = 1;
  try { best = Math.max(0,parseInt(localStorage.getItem(KEY),10)||0); } catch {}
  function stats() {
    $('score').textContent = String(score).padStart(5,'0');
    $('best').textContent = String(best).padStart(5,'0');
    $('stage').textContent = (index+1) + '/' + stages.length;
    $('lives').textContent = lives;
  }
  function build() {
    bricks = stages[index].rows.flatMap((row,y) => [...row].flatMap((s,x) => {
      if (s === ' ') return [];
      return [{x:22+x*60,y:37+y*28,w:56,h:19,hp:Number(s),color:colors[y]}];
    }));
    sparks = [];
    dock();
  }
  function dock() {
    px = W/2;
    target = null;
    ball.x = px;
    ball.y = PY-R-1;
    ball.vx = ball.vy = 0;
  }
  function phaseTo(next) {
    phase = next;
    const active = next === 'playing';
    $('overlay').hidden = active;
    $('action').disabled = active;
    $('pause').disabled = !active && next !== 'paused';
    $('pause').textContent = next === 'paused' ? 'Resume' : 'Pause';
    $('reset').disabled = next === 'intro';
    if (active) return;
    const labels = {
      intro:['READY TO PLAY','Break the grid.','Clear all three stages with three lives. Bright, marked bricks take two hits.','Start & launch'],
      ready:['STAGE ' + (index+1),stages[index].name,'Aim from the paddle, then launch.','Launch ball'],
      paused:['PAUSED','Taking a break?','Your current run is safe until you resume or leave this page.','Resume game'],
      over:['RUN COMPLETE','Out of lives.','Final score: ' + score + '. Give it another shot.','Play again'],
      victory:['ALL STAGES CLEARED','Grid cleared.','Final score: ' + score + '. You cracked all three stages.','Play again']
    };
    const [eyebrow,title,desc,label] = labels[next];
    $('overline').textContent = eyebrow;
    $('message').textContent = title;
    $('detail').textContent = desc;
    $('action').textContent = label;
  }
  function newRun() {
    index = score = 0;
    lives = 3;
    serve = 1;
    build();
    stats();
    phaseTo('ready');
  }
  function takeAction(ev) {
    if (phase === 'playing') return;
    const keyboardButton = ev?.type === 'click' && ev.detail === 0;
    if (phase === 'paused') phaseTo('playing');
    else {
      if (phase !== 'ready') newRun();
      const speed = stages[index].speed;
      ball.vx = serve * speed * 0.38;
      serve *= -1;
      ball.vy = -Math.sqrt(speed ** 2 - ball.vx ** 2);
      phaseTo('playing');
    }
    if (keyboardButton) $('pause').focus();
  }
  function toggle() {
    if (phase === 'playing') phaseTo('paused');
    else if (phase === 'paused') phaseTo('playing');
  }
  function award(value) {
    score += value;
    if (score > best) {
      best = score;
      try { localStorage.setItem(KEY,String(best)); } catch {}
    }
    stats();
  }
  function burst(brick) {
    if (reduced) return;
    for (let j=0;j<12;j++) {
      const angle = Math.random()*Math.PI*2;
      const speed = 25+Math.random()*96;
      sparks.push({x:ball.x,y:ball.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,color:brick.color,age:.22+Math.random()*.23});
    }
  }
  function hitBrick(x0,y0) {
    for (const b of bricks) {
      if (b.hp <= 0 || ball.x+R<b.x || ball.x-R>b.x+b.w || ball.y+R<b.y || ball.y-R>b.y+b.h) continue;
      // Substeps are short enough that the ball cannot skip across a brick.
      const dx = ball.x-x0, dy = ball.y-y0;
      const tx = !dx ? -Infinity : ((dx>0?b.x-R:b.x+b.w+R)-x0)/dx;
      const ty = !dy ? -Infinity : ((dy>0?b.y-R:b.y+b.h+R)-y0)/dy;
      if (tx>ty) {
        ball.x = dx>0 ? b.x-R-.02 : b.x+b.w+R+.02;
        ball.vx = -ball.vx;
      } else {
        ball.y = dy>0 ? b.y-R-.02 : b.y+b.h+R+.02;
        ball.vy = -ball.vy;
      }
      b.hp--;
      burst(b);
      award(b.hp ? 35 : 100);
      if (bricks.every(brick => brick.hp === 0)) {
        award(250*(index+1));
        if (index+1===stages.length) phaseTo('victory');
        else { index++; build(); stats(); phaseTo('ready'); }
      }
      return;
    }
  }
  function update(dt) {
    const stage = stages[index];
    const axis = Number(movement.right)-Number(movement.left);
    if (axis) { target = null; px += axis*500*dt; }
    else if (target !== null) px += clamp(target-px,-720*dt,720*dt);
    px = clamp(px,stage.paddle/2+4,W-stage.paddle/2-4);
    if (phase !== 'playing') {
      if (phase === 'ready') ball.x = px;
      return;
    }
    const x0 = ball.x, y0 = ball.y;
    ball.x += ball.vx*dt;
    ball.y += ball.vy*dt;
    if (ball.x < R) { ball.x=R; ball.vx=Math.abs(ball.vx); }
    if (ball.x > W-R) { ball.x=W-R; ball.vx=-Math.abs(ball.vx); }
    if (ball.y < R) { ball.y=R; ball.vy=Math.abs(ball.vy); }
    if (ball.vy>0 && y0+R<=PY+.01 && ball.y+R>=PY && Math.abs(ball.x-px)<=stage.paddle/2+R) {
      const offset = clamp((ball.x-px)/(stage.paddle/2),-1,1);
      const speed = Math.min(stage.speed+130,Math.hypot(ball.vx,ball.vy)+7);
      let angle = offset*1.07;
      if (Math.abs(angle)<.13) angle = Math.sign(angle || ball.vx || 1)*.13;
      ball.vx = speed*Math.sin(angle);
      ball.vy = -speed*Math.cos(angle);
      ball.y = PY-R-.02;
    }
    if (ball.y-R>H) {
      lives--;
      dock();
      stats();
      phaseTo(lives ? 'ready' : 'over');
      if (lives) {
        $('overline').textContent = 'BALL LOST';
        $('detail').textContent = lives + (lives === 1 ? ' life left.' : ' lives left.') + ' Launch when ready.';
      }
      return;
    }
    hitBrick(x0,y0);
    sparks = sparks.filter(s => (s.age-=dt)>0);
    for (const s of sparks) { s.x+=s.vx*dt; s.y+=s.vy*dt; }
  }
  function draw() {
    const dpr = Math.min(window.devicePixelRatio||1,2);
    const width=Math.round(W*dpr), height=Math.round(H*dpr);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const bg = ctx.createRadialGradient(260,105,15,260,155,385);
    bg.addColorStop(0,'#192243');bg.addColorStop(1,'#070b17');
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#93b0fa16';ctx.lineWidth=1;ctx.beginPath();
    for(let x=20;x<W;x+=24){ctx.moveTo(x,0);ctx.lineTo(x,H);}
    for(let y=13;y<H;y+=24){ctx.moveTo(0,y);ctx.lineTo(W,y);}
    ctx.stroke();
    for(const b of bricks) {
      if(b.hp<=0) continue;
      ctx.fillStyle=b.color;ctx.shadowBlur=reduced?0:10;ctx.shadowColor=b.color;
      ctx.fillRect(b.x,b.y,b.w,b.h);ctx.shadowBlur=0;
      ctx.fillStyle='#0a1120';ctx.globalAlpha=b.hp===2?.38:.17;
      ctx.fillRect(b.x+2,b.y+2,b.w-4,b.h-4);ctx.globalAlpha=1;
      if(b.hp===2){ctx.fillStyle='#080e20';ctx.fillRect(b.x+b.w/2-6,b.y+7,4,5);ctx.fillRect(b.x+b.w/2+2,b.y+7,4,5);}
    }
    for(const s of sparks) {
      ctx.globalAlpha=Math.min(1,s.age*4);ctx.fillStyle=s.color;ctx.fillRect(s.x,s.y,2.5,2.5);
    }
    ctx.globalAlpha=1;
    const p=stages[index].paddle, beam=ctx.createLinearGradient(px-p/2,0,px+p/2,0);
    beam.addColorStop(0,'#71aaff');beam.addColorStop(.5,'#f3fffe');beam.addColorStop(1,'#6ff8d5');
    ctx.shadowBlur=reduced?0:18;ctx.shadowColor='#65f8da';ctx.fillStyle=beam;
    ctx.fillRect(px-p/2,PY,p,PH);
    if (phase !== 'over' && phase !== 'victory') {
      ctx.beginPath();ctx.arc(ball.x,ball.y,R,0,Math.PI*2);ctx.fillStyle='#f4fff8';ctx.fill();
    }
    ctx.shadowBlur=0;
  }
  function frame(t) {
    if(previous) acc += Math.min(.035,(t-previous)/1000);
    previous=t;
    while(acc>=1/180) {
      if(phase==='playing'||phase==='ready') update(1/180);
      acc-=1/180;
    }
    draw();
    requestAnimationFrame(frame);
  }
  const arrows = {ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right'};
  window.addEventListener('keydown', e => {
    if (e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea')) return;
    if (arrows[e.code] && (phase==='playing'||phase==='ready')) {
      e.preventDefault();movement[arrows[e.code]]=true;
    }
    if(e.code==='Space' && (!e.target.closest('button,a') || e.target.disabled) && phase!=='playing') {
      e.preventDefault();if(!e.repeat) takeAction();
    }
    if((e.code==='Escape'||e.code==='KeyP') && !e.repeat) toggle();
  });
  window.addEventListener('keyup', e => {if(arrows[e.code]) movement[arrows[e.code]]=false;});
  function stop() {
    movement.left=movement.right=false;
    pointer=null;target=null;
    if(phase==='playing') phaseTo('paused');
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  function aim(e) {
    const r=canvas.getBoundingClientRect();
    target=clamp((e.clientX-r.left)/r.width*W,0,W);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    if(phase==='playing'||phase==='ready'){
      pointer=e.pointerId;canvas.setPointerCapture(pointer);aim(e);
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(phase!=='playing'&&phase!=='ready') return;
    if(e.pointerId===pointer || (e.pointerType==='mouse' && pointer===null)) aim(e);
  });
  const release=e=>{if(e.pointerId===pointer) pointer=null;};
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('lostpointercapture',release);
  $('action').addEventListener('click',takeAction);
  $('pause').addEventListener('click',toggle);
  $('reset').addEventListener('click',()=>{newRun();$('action').focus();});
  build();
  stats();
  requestAnimationFrame(frame);
})();
