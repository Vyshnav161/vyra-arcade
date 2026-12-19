/* Procedural pseudo-3D artwork. Everything is drawn in Canvas, no external art. */
(() => {
  'use strict';
  const A=window.Atlas, {STEP,clamp,lerp,hash}=A, drawCount=83;
  const colors=['#f9a467','#8cd2f3','#f6d4e3','#bdffa6','#ceacff','#f2f1fb'];
  const canvas=document.querySelector('#world'), g=canvas.getContext('2d',{alpha:false});
  const layers=document.createElement('canvas'), bg=layers.getContext('2d',{alpha:false});
  let w=0,h=0,dpr=1, cache='';
  const polygon=(c, coords, ctx=g)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let k=2;k<coords.length;k+=2)ctx.lineTo(coords[k],coords[k+1]);ctx.closePath();ctx.fill();
  };
  function size(){
    const cw=canvas.clientWidth,ch=canvas.clientHeight;
    const r=Math.min(1.6,window.devicePixelRatio||1);
    if(cw===w&&ch===h&&dpr===r)return;
    w=Math.max(1,cw); h=Math.max(1,ch); dpr=r;canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
    layers.width=Math.max(1,Math.round(w));layers.height=Math.max(1,Math.round(h));cache='';
    g.setTransform(r,0,0,r,0,0);
  }
  function backdrop(seed,region,hy,offset){
    const r=A.regions[region], key=seed+':'+region+':'+Math.round(hy);
    if(key!==cache){
      cache=key;
      const sky=bg.createLinearGradient(0,0,0,Math.max(1,hy*1.29));
      sky.addColorStop(0,r.sky);sky.addColorStop(.78,r.fog);sky.addColorStop(1,r.field);
      bg.fillStyle=sky;bg.fillRect(0,0,w,h);
      const sx=w*.73,sy=hy*.61,sr=Math.max(17,Math.min(w,h)*.068);
      if(r.surface==='Rain'){
        for(let i=0;i<18;i++){const x=hash(seed,i,77)*w,y=hash(seed,i,78)*hy*.65;bg.fillStyle='#f4e3fc70';bg.fillRect(x,y,1,1);}
      }
      const halo=bg.createRadialGradient(sx,sy,sr*.3,sx,sy,sr*2.5);
      halo.addColorStop(0,r.flare+'a0');halo.addColorStop(1,r.flare+'00');
      bg.fillStyle=halo;bg.fillRect(sx-sr*2.5,sy-sr*2.5,sr*5,sr*5);
      bg.fillStyle=r.flare;bg.beginPath();bg.arc(sx,sy,sr,0,Math.PI*2);bg.fill();
      for(let d=0;d<3;d++){
        const range=[.27,.18,.105][d]*(r.surface==='Snow'?1.34:1);
        const step=w/30, pts=[-step,h];
        for(let i=-1;i<=31;i++){
          const crag=(.12+hash(seed+region*73,i,d+6)*.88)*h*range;
          const slope=Math.sin(i*.32+d*2)*h*.032;
          pts.push(i*step,hy+h*d*.021-crag-slope+h*.042);
        }
        pts.push(w+step,h);
        polygon([r.ridge,r.hills,r.verge][d],pts,bg);
      }
    }
    // Wrap the backdrop texture to add a little yaw parallax.
    const slide=clamp(offset,-w*.12,w*.12);
    if(slide>0)g.drawImage(layers,slide-w,0,w,h);else if(slide<0)g.drawImage(layers,slide+w,0,w,h);
    g.drawImage(layers,slide,0,w,h);
  }
  function quad(c,a,b,off,wid){
    polygon(c,[a.x+(off-wid)*a.f,a.y,a.x+(off+wid)*a.f,a.y,b.x+(off+wid)*b.f,b.y,b.x+(off-wid)*b.f,b.y]);
  }
  function roadside(x,y,f,type,t,r){
    const scale=Math.min(f,95), ph=(1.8+t*2.3)*scale;
    if(scale<.7||x< -ph||x>w+ph)return;
    if(r.name==='Cedar Divide'||r.surface==='Snow'){
      g.fillStyle='#303239';g.fillRect(x-scale*.09,y-ph*.46,scale*.18,ph*.46);
      for(let j=0;j<3;j++){
        const bot=y-ph*(.17+j*.18), ww=scale*(.77-j*.14);
        polygon(j===2?r.hills:r.ridge,[x-ww,bot,x,bot-ph*.44,x+ww,bot]);
        if(r.surface==='Snow')polygon('#e3eef2',[x,bot-ph*.44,x+ww*.48,bot-ph*.20,x+ww*.16,bot-ph*.23,x-ww*.25,bot-ph*.17]);
      }
    }else if(type<.37){
      g.fillStyle='#434350';g.fillRect(x-scale*.08,y-ph,scale*.16,ph);
      g.fillStyle=r.flare;g.fillRect(x-scale*.32,y-ph,scale*.64,Math.max(1,scale*.12));
      if(r.surface==='Rain'){
        const halo=g.createRadialGradient(x,y-ph,0,x,y-ph,scale*.85);
        halo.addColorStop(0,r.flare+'9a');halo.addColorStop(1,r.flare+'00');g.fillStyle=halo;g.fillRect(x-scale*.9,y-ph-scale*.9,scale*1.8,scale*1.8);
      }
    }else if(type<.65){
      const k=ph*.48;
      polygon(r.ridge,[x-k*.71,y,x-k*.59,y-k*.38,x-k*.24,y-k*.63,x+k*.36,y-k*.57,x+k*.92,y]);
      polygon(r.hills,[x-k*.59,y-k*.38,x-k*.24,y-k*.63,x+k*.36,y-k*.57,x+k*.05,y-k*.38]);
    }else{
      const k=ph*.4; polygon(r.ridge,[x-k*.7,y,x-k*.38,y-k*.46,x-k*.1,y-k*.28,x+k*.11,y-k*.57,x+k*.42,y-k*.38,x+k*.74,y]);
    }
  }
  function car(x,y,ww,color,van=false,tilt=0,player=false,boost=false){
    if(x<-ww*1.3||x>w+ww*1.3||ww<2||y<0)return;
    const u=ww/100;
    g.save();g.translate(x,y);g.rotate(tilt);g.scale(u,u);
    g.fillStyle='#0b101b98';g.beginPath();g.ellipse(0,0,53,9,0,0,Math.PI*2);g.fill();
    polygon('#111422',[-47,-22,-36,-23,-34,2,-49,2]);polygon('#111422',[47,-22,36,-23,34,2,49,2]);
    if(boost){
      polygon('#f9a43fa0',[-31,-3,-13,-3,-23,16,-27,20]);polygon('#ffdac4',[-27,-2,-18,-2,-23,12]);
      polygon('#f9a43fa0',[31,-3,13,-3,23,16,27,20]);polygon('#ffdac4',[27,-2,18,-2,23,12]);
    }
    const top=van?-73:-48, shoulder=van?-44:-28;
    polygon(color,[-49,-10,-49,shoulder,-36,shoulder-4,-31,top,32,top,38,shoulder-5,50,shoulder,50,-10,44,-3,-43,-3]);
    polygon('#12182c',[-30,top+4,30,top+4,36,shoulder-3,-36,shoulder-3]);
    polygon('#95b0c166',[-27,top+7,28,top+7,32,top+13,-30,top+13]);
    polygon('#2e233d',[-44,-20,44,-20,42,-5,-42,-5]);
    polygon('#ff547e',[-43,-23,-23,-23,-23,-15,-42,-15]);polygon('#ff547e',[43,-23,23,-23,23,-15,42,-15]);
    g.fillStyle='#ffcfdb';g.fillRect(-42,-22,15,2);g.fillRect(27,-22,15,2);
    g.fillStyle=player?'#f3e8bf':'#c5c6cf';g.fillRect(-8,-16,16,5);
    if(player){g.fillStyle='#221d30';g.fillRect(-49,-33,98,4);g.fillRect(-41,-32,5,8);g.fillRect(36,-32,5,8);}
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
    backdrop(seed,now.region,hy,-input.steer*w*.018);
    const baseIndex=Math.floor((z-cameraZ+1.4)/STEP), zs=baseIndex*STEP;
    let worldX=0, yaw=0;
    const out=[];
    for(let i=0;i<=drawCount;i++){
      const loc=i===0?z-cameraZ+1.4:zs+i*STEP, d=loc-z+cameraZ, q=A.road(seed,loc,mode);
      if(i>0){const span=loc-out[i-1].loc;const k=A.road(seed,loc-span*.5,mode).curve;worldX+=yaw*span+k*span*span*.5;yaw+=k*span;}
      const f=focal/Math.max(1,d);
      out.push({x:w*.5+(worldX-s.x)*f,y:hy+(baseCam-q.height+clamp(slope,-.13,.13)*(loc-z)*.62)*f,f,d,loc,q});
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
    const rally=mode==='rally', asphalt=rally?['#4c4547','#51484a']:r.surface==='Rain'?['#303646','#373d50']:['#373b46','#3b404c'];
    for(let i=drawCount-1;i>=0;i--){
      const a=out[i],b=out[i+1];
      if(a.d<1||a.y<b.y-.7)continue;
      const width=a.q.width;
      const idx=baseIndex+i, odd=idx%2;
      const crossY=Math.min(a.y,h+5);
      g.fillStyle=odd?r.field:r.verge;g.fillRect(0,Math.max(0,b.y),w,Math.max(0,crossY-b.y+1));
      quad(odd?'#393843':'#edb787',a,b,0,width+.24);
      quad(asphalt[odd],a,b,0,width);
      if(!rally){
        if(idx%3!==1){for(const v of [-1,1])quad('#fff1bbad',a,b,v*width/3,.051);}
        for(const v of [-1,1])quad('#ede6cfa6',a,b,v*(width-.20),.048);
      }else if(idx%3===0){
        for(const v of [-1,1])quad('#d0b99c55',a,b,v*width*.64,.06);
      }
      if(i>24){
        g.fillStyle=r.fog+Math.round(clamp((i-24)*1.85,0,109)).toString(16).padStart(2,'0');
        g.fillRect(0,Math.max(0,b.y),w,Math.max(0,crossY-b.y+1));
      }
      for(const side of [-1,1]){
        const rng=hash(seed,idx,side===1?111:112);
        if(rng<.49 && i>1){
          const off=(width+1.6+hash(seed,idx,side===1?113:114)*8)*side;
          roadside(a.x+off*a.f,a.y,a.f,rng*2,hash(seed,idx,60),r);
        }
      }
      if(!menu&&s.nextGate>=a.loc&&s.nextGate<b.loc){
        const p=getPoint(i,s.nextGate);if(p)gate(p,width,r);
      }
      const objects=spriteMap.get(i);
      if(objects)for(const t of objects.sort((a,b)=>b.z-a.z)){
        const p=getPoint(i,t.z);
        if(p)car(p.x+t.lane*width*2/3*p.f,p.y,(t.van?2.24:2.01)*p.f,colors[t.color],t.van);
      }
    }
    if(!menu){
      if(r.surface==='Rain'||r.surface==='Snow'){
        g.strokeStyle=r.surface==='Rain'?'#f7def74d':'#e9faff89';g.lineWidth=1;g.beginPath();
        for(let i=0;i<33;i++){
          const velocity=r.surface==='Rain'?280:43, x=(hash(seed,i,124)*w+s.time*(r.surface==='Rain'?120:21))%w,y=(hash(seed,i,121)*h+s.time*velocity)%h;
          g.moveTo(x,y);g.lineTo(x+(r.surface==='Rain'?6:2),y+(r.surface==='Rain'?17:2));
        }g.stroke();
      }
      if(s.hit>0 && Math.floor(s.hit*14)%2){g.fillStyle='#f5636940';g.fillRect(0,0,w,h);}
      car(w*.5+input.steer*5,carY,carWidth,A.cars[s.car].color,false,-s.heading*.55,true,s.boosting);
    }
  }
  window.AtlasRenderer={render};
})();
