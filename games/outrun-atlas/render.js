/* Canvas compatibility view shares the same road and scenery chunks as WebGL. */
(() => {
  'use strict';
  const A=window.Atlas, {STEP,clamp,lerp,hash}=A, drawCount=83;
  const L=window.AtlasLandscape,chunk=L.createCache();
  const colors=['#f9a467','#8cd2f3','#f6d4e3','#bdffa6','#ceacff','#f2f1fb'];
  const canvas=document.querySelector('#world'), g=canvas.getContext('2d',{alpha:false});
  let w=0,h=0,dpr=1;
  const polygon=(c, coords, ctx=g)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let k=2;k<coords.length;k+=2)ctx.lineTo(coords[k],coords[k+1]);ctx.closePath();ctx.fill();
  };
  function size(){
    const cw=canvas.clientWidth,ch=canvas.clientHeight;
    const r=Math.min(1.6,window.devicePixelRatio||1);
    if(cw===w&&ch===h&&dpr===r)return;
    w=Math.max(1,cw); h=Math.max(1,ch); dpr=r;canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
    g.setTransform(r,0,0,r,0,0);
  }
  const css=c=>'rgb('+c.map(v=>Math.round(v*255)).join(',')+')';
  function backdrop(weather,hy,offset){
    const sky=L.horizons,top=css(L.tone('fog',weather));
    g.fillStyle=top;g.fillRect(0,0,w,h);
    if(!sky.naturalWidth)return;
    const span=clamp(w/h*.51,.36,.97)*sky.width;
    const left=clamp((sky.width-span)*.5+offset,0,sky.width-span);
    const draw=i=>g.drawImage(sky,left,(i+.014)*sky.height/5,span,sky.height*.194,0,0,w,hy*1.04);
    draw(weather.from);
    g.globalAlpha=weather.t;draw(weather.to);g.globalAlpha=1;
  }
  function quad(c,a,b,off,wid){
    polygon(c,[a.x+(off-wid)*a.f,a.y,a.x+(off+wid)*a.f,a.y,b.x+(off+wid)*b.f,b.y,b.x+(off-wid)*b.f,b.y]);
  }
  function roadside(a,b,bank,side,width){
    const x=side*(width+1.95);
    if(bank.rail){
      polygon('#79838d',[a.x+x*a.f,a.y-.45*a.f,b.x+x*b.f,b.y-.45*b.f,b.x+x*b.f,b.y-.78*b.f,a.x+x*a.f,a.y-.78*a.f]);
      g.fillStyle='#505358';g.fillRect(a.x+x*a.f,a.y-.79*a.f,.12*a.f,.81*a.f);
    }
    if(!L.vegetation.naturalWidth)return;
    for(const p of bank.props){
      const pw=p.w*a.f,ph=p.h*a.f,x=a.x+(width+p.d)*side*a.f,y=a.y-p.y*a.f;
      if(x+pw*.5<0||x-pw*.5>w||ph<2)continue;
      g.drawImage(L.vegetation,...L.atlas[p.asset],x-pw*.5,y-.96*ph,pw,ph);
    }
  }
  function trafficCar(x,y,ww,color,van){
    if(x< -ww||x>w+ww||ww<2||y<0)return;
    g.save();g.translate(x,y);g.scale(ww/100,ww/100);
    const roof=van?-86:-65;
    g.fillStyle='#080d17aa';g.beginPath();g.ellipse(0,0,59,9,0,0,Math.PI*2);g.fill();
    g.fillStyle='#111422';g.fillRect(-48,-19,13,20);g.fillRect(35,-19,13,20);
    polygon(color,[-50,-12,-49,-41,-42,-44,-35,roof,-27,roof-2,29,roof-2,36,roof,43,-44,49,-39,49,-11,41,-5,-43,-5]);
    polygon('#203043',[-33,roof+3,32,roof+3,38,-43,-38,-43]);
    polygon('#95b0c161',[-32,roof+4,32,roof+4,34,roof+9,-33,roof+12]);
    g.fillStyle='#141921';g.fillRect(-44,-16,88,11);g.fillRect(-48,-36,96,10);
    g.fillStyle='#ff4935';g.fillRect(-47,-34,29,4);g.fillRect(18,-34,29,4);
    g.fillStyle='#e7e2d5';g.fillRect(-10,-24,20,6);g.restore();
  }
  function playerCar(s,menu,x,y,ww){
    const car=window.AtlasPreview.picture(s.car,L.rgb(A.cars[s.car].color),menu,s.braking);
    const scale=ww/car.width,hh=scale*car.height;
    g.save();g.translate(x,y);g.rotate(-s.lean*.125);
    g.fillStyle='#090a11aa';g.beginPath();g.ellipse(-ww*.02,-hh*.11,ww*.51,hh*.14,0,0,2*Math.PI);g.fill();
    g.drawImage(car,-ww/2,-hh,ww,hh);
    if(s.boosting){
      for(const side of [-1,1]){
        const dx=ww*(s.car===2?.046:.263)*side;
        polygon('#7cdaffcd',[dx-ww*.025,-hh*.07,dx+ww*.025,-hh*.07,dx,hh*.093]);
      }
    }
    g.restore();
  }
  function gate(p,width,r){
    const f=p.f, x=p.x, y=p.y;
    if(f<.5 || f>57)return;
    const line=Math.max(1.15,f*.24), top=y-f*6.3, lx=x-f*(width+.45), rx=x+f*(width+.45);
    g.fillStyle='#272532';g.fillRect(lx,top,line,y-top);g.fillRect(rx-line,top,line,y-top);
    g.fillStyle=r.stripe;g.fillRect(lx,top-1,rx-lx,Math.max(1,f*.56));
    g.fillStyle='#19212a';g.fillRect(lx+f*.8,top+f*.10,Math.max(1,rx-lx-f*1.6),Math.max(1,f*.33));
    if(f>3){g.fillStyle='#fff6e2';g.font='bold '+Math.min(44,f*.33)+'px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('◆  CHECKPOINT  ◆',x,top+f*.26);}
  }
  function render(s,input,menu=false){
    size();
    const z=s.z, seed=s.seed, mode=s.mode, now=A.road(seed,z,mode), r=A.regions[now.region];
    const narrow=w<h*.76, hy=h*(narrow?.425:.385), focal=Math.min(w*.72,h*.82);
    const carY=h*(narrow?.77:.858), carWidth=clamp(w*(narrow?.23:.134),68,164);
    const cameraZ=8.7, baseCam=now.height+cameraZ*(carY-hy)/focal;
    const slope=(A.road(seed,z+8,mode).height-now.height)/8;
    const weather=A.climate(seed,z);
    const mid=menu&&w>720?w*.72:w*.5;
    backdrop(weather,hy,s.heading*130);
    const baseIndex=Math.floor((z-cameraZ+1.4)/STEP), zs=baseIndex*STEP;
    let worldX=0, yaw=0;
    const out=[];
    for(let i=0;i<=drawCount;i++){
      const loc=i===0?z-cameraZ+1.4:zs+i*STEP, d=loc-z+cameraZ, q=A.road(seed,loc,mode);
      if(i>0){const span=loc-out[i-1].loc;const k=A.road(seed,loc-span*.5,mode).curve;worldX+=yaw*span+k*span*span*.5;yaw+=k*span;}
      const f=focal/Math.max(1,d);
      out.push({x:mid+(worldX-s.x)*f,y:hy+(baseCam-q.height+clamp(slope,-.13,.13)*(loc-z)*.62)*f,f,d,loc,q});
    }
    const spriteMap=new Map();
    if(!menu)for(const t of s.traffic){
      const j=Math.floor((t.z-zs)/STEP);
      if(j<0||j>=drawCount)continue;
      if(!spriteMap.has(j))spriteMap.set(j,[]);
      spriteMap.get(j).push(t);
    }
    const getPoint=(j,loc)=>{
      const a=out[j],b=out[j+1],d=loc-z+cameraZ;if(d<cameraZ-2)return null;
      const u=clamp((loc-a.loc)/(b.loc-a.loc),0,1), f=focal/d;
      return {x:w*.5+lerp((a.x-w*.5)/a.f,(b.x-w*.5)/b.f,u)*f,y:hy+lerp((a.y-hy)/a.f,(b.y-hy)/b.f,u)*f,f};
    };
    const rally=mode==='rally';
    for(let i=drawCount-1;i>=0;i--){
      const a=out[i],b=out[i+1];
      if(a.d<1||a.y<b.y-.7)continue;
      const width=a.q.width;
      const idx=baseIndex+i,part=chunk(s,idx),next=chunk(s,idx+1);
      g.fillStyle=css(L.tone('land',part.weather));g.fillRect(0,b.y,w,Math.max(0,a.y-b.y+1));
      for(const side of [-1,1]){
        const key=side===1?'right':'left',u=part[key],v=next[key];
        const pt=(p,bank,k)=>[p.x+p.f*side*(width+L.offsets[k]),p.y-p.f*bank.heights[k]];
        for(let k=L.offsets.length-1;k>0;k--){
          polygon(css(u.colors[k]),[...pt(a,u,k),...pt(b,v,k),...pt(b,v,k-1),...pt(a,u,k-1)]);
        }
      }
      quad(css(part.color),a,b,0,width);
      for(const side of [-1,1]){
        if(!rally){
          quad('#ede6cd',a,b,side*(width-.25),.076);
          const dash={x:lerp(a.x,b.x,.42),y:lerp(a.y,b.y,.42),f:lerp(a.f,b.f,.42)};
          quad('#f4edd9',a,dash,side*width/3,.073);
        }
        quad('#17172120',a,b,side*.81,.19);
        roadside(a,b,side===1?part.right:part.left,side,width);
      }
      if(i>20){
        g.globalAlpha=clamp((i-20)*.015,0,.78);g.fillStyle=css(L.tone('fog',weather));
        g.fillRect(0,b.y,w,Math.max(0,a.y-b.y+1));g.globalAlpha=1;
      }
      if(!menu&&s.nextGate>=a.loc&&s.nextGate<b.loc){
        const p=getPoint(i,s.nextGate);if(p)gate(p,width,r);
      }
      const objects=spriteMap.get(i);
      if(objects)for(const t of objects.sort((a,b)=>b.z-a.z)){
        const p=getPoint(i,t.z);
        if(p)trafficCar(p.x+t.lane*width*2/3*p.f,p.y,(t.van?2.24:2.01)*p.f,colors[t.color],t.van);
      }
    }
    playerCar(s,menu,mid+input.steer*5,carY,menu?Math.min(w*.426,h*.72):carWidth*1.16);
  }
  window.AtlasRenderer={render};
})();
