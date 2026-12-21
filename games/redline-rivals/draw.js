(() => {
'use strict';
const E=window.Redline, cv=document.querySelector('#world'), ctx=cv.getContext('2d',{alpha:false});
const {hash,road,clamp}=E;
const skies=new Image();skies.src='horizon.webp';
const palette=[
 {land:'#814446',dirt:'#bd6550',asphalt:'#39313b',haze:'#ff996c',stripe:'#ffdf93',rail:'#492d37'},
 {land:'#c0774a',dirt:'#e6a463',asphalt:'#484048',haze:'#f7bd86',stripe:'#ffdb6b',rail:'#542a27'},
 {land:'#171d3a',dirt:'#334368',asphalt:'#222440',haze:'#8587c8',stripe:'#69e8ff',rail:'#192138'}
];
const halfRoad=4.55;
let w,h,mid,base,horizon,grain;
function rect(x,y,a,b,c){ctx.fillStyle=c;ctx.fillRect(x,y,a,b);}
function poly(c,...p){
 ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill();
}
function line(c,t,...p){
 ctx.lineWidth=t;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.stroke();
}
function fade(x,y,u,v,...colors){
 const g=ctx.createLinearGradient(x,y,u,v);
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
}
function asphalt(){
 const tile=document.createElement('canvas');tile.width=tile.height=128;
 const c=tile.getContext('2d'),pixels=c.createImageData(128,128);
 for(let i=0;i<pixels.data.length;i+=4){
  const v=hash(i,65);
  for(let j=0;j<3;j++)pixels.data[i+j]=v>.44?0:255;
  pixels.data[i+3]=Math.floor(hash(i,302)*13);
 }
 c.putImageData(pixels,0,0);return ctx.createPattern(tile,'repeat');
}
function backdrop(s,c,menu){
 rect(0,0,w,h,fade(0,0,0,base,c.sky,c.haze));
 if(skies.naturalWidth){
  const span=Math.max(w*1.1,(horizon+12)*3.14);
  const curve=road(c,s.z).curve;
  const focus=w/h<.95?(s.stage===0?.68:s.stage===2?.75:.52):menu?.47:.52;
  const x=clamp(w*.5-span*focus-curve*h*.04,w-span,0);
  const row=skies.naturalHeight/3;
  ctx.drawImage(skies,0,s.stage*row+3,skies.naturalWidth,row-7,x,horizon-span/3+5,span,span/3);
 }
}
function car(a,x,y,scale){
 const z=scale*.021,front=a.opposite,paint=a.color,tall=a.id%3===0?9:0;
 ctx.save();ctx.translate(x,y);ctx.scale(z,z);
 ctx.fillStyle='#09071680';ctx.beginPath();ctx.ellipse(0,0,57,6,0,0,Math.PI*2);ctx.fill();
 rect(-44,-19,14,19,'#100e18');rect(30,-19,14,19,'#100e18');
 poly('#10101a',-49,-10,-48,-39,-34,-62-tall,-24,-65-tall,24,-65-tall,34,-62-tall,48,-39,49,-10);
 poly(paint,-47,-14,-46,-38,-32,-61-tall,-24,-63-tall,24,-63-tall,32,-61-tall,46,-38,47,-14);
 poly(fade(0,-60-tall,0,-37,'#797089','#2b253b','#151827'),-38,-40,-30,-59-tall,30,-59-tall,38,-40);
 poly('#ffdfcc3d',-26,-58-tall,-9,-58-tall,5,-42,-17,-42);
 rect(-46,-39,92,4,'#fff8e650');rect(-46,-31,92,20,'#391b3255');
 rect(-47,-19,94,8,'#22202c');rect(-44,-16,88,2,'#696471');
 if(front)rect(-24,-33,48,11,'#0c0d15');
 for(const d of [-1,1]){
  rect(d*45-6,-46,12,5,'#151623');rect(d*34-11,-33,22,11,'#21121a');
  rect(d*34-10,-32,20,8,front?'#fff2b7':'#e53325');
  rect(d*34-8,-31,16,3,front?'#ffffff':'#ffa868');
  if(front)poly('#fff4b323',d*35-9,-30,d*35+9,-30,d*60+20,22,d*60-20,22);
 }
 rect(-10,-24,20,7,'#ffeac5');rect(-7,-22,14,2,'#654654');ctx.restore();
}
function palm(x,y,k,seed){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);
 const top=hash(seed,3)*.34-.17;
 poly('#21192a',-.035,0,top-.026,-.98,top+.022,-1,.052,0);
 poly('#94533d',.026,0,top+.01,-.94,top+.022,-1,.052,0);
 ctx.translate(top,-.97);
 for(let j=0;j<11;j++){
  const d=j%2?1:-1,reach=.17+.36*hash(j,seed),dy=(j-5)*.064;
  const color=j%3===0?'#352031':'#211a28';
  ctx.save();ctx.scale(d*reach,1);
  ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(.61,dy*.45-.27,1,dy);
  for(let i=10;i>0;i--){
   const t=i/11,v=t*dy-.51*t*(1-t);
   ctx.lineTo(t+.06,v+.118);ctx.lineTo(t-.015,v+.035);
  }
  ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore();
 }
 ctx.restore();
}
function prop(c,x,y,k,id,side){
 if(k<3||x< -k||x>w+k)return;
 if(c.kind==='coast'){
  palm(x,y,k*(.85+hash(id,6)*.45),id);
 }else if(c.kind==='desert'){
  if(id%3!==0){
   poly('#722f2e',x-k*.5,y,x-k*.3,y-k*.32,x+k*.14,y-k*.39,x+k*.37,y);
   poly('#a04c35',x-k*.3,y-k*.32,x+k*.14,y-k*.39,x+k*.37,y,x-k*.04,y-k*.12);
  }else{
   line('#333330',k*.086,x,y,x,y-k*.78);
   line('#333330',k*.065,x-k*.17,y-k*.52,x-k*.17,y-k*.28,x+k*.16,y-k*.36,x+k*.16,y-k*.65);
  }
 }else{
  const cx=x-side*k*.29;
  line('#151428',k*.035,x,y,x,y-k*.95,cx,y-k*1.03);
  line('#a9edff',k*.023,cx,y-k*1.03,cx-side*k*.16,y-k*1.03);
  poly('#bceeff14',cx,y-k*1.03,cx-side*k*.16,y-k*1.03,cx-side*k*.55,y,cx+k*.25*side,y);
 }
}
function banner(p,start){
 const q=halfRoad*p.k,y=p.y-3.8*p.k;
 rect(p.x-q,y,.12*p.k,3.8*p.k,'#241826');rect(p.x+q,y,.12*p.k,3.8*p.k,'#241826');
 rect(p.x-q,y,q*2+.12*p.k,.84*p.k,'#160f20');
 for(let i=0;i<6;i++)for(const d of [-1,1])for(let j=0;j<2;j++){
  if((i+j)%2)rect(p.x+d*(q-(i+.5)*.42*p.k)-p.k*.21,y+j*p.k*.42,p.k*.42,p.k*.42,'#ffe8cb');
 }
 if(p.k>3){
  ctx.fillStyle='#fff1cb';ctx.textAlign='center';ctx.font='italic bold '+p.k*.68+'px Arial,sans-serif';
  ctx.fillText(start?'START':'FINISH',p.x,y+p.k*.66);
 }
}
function quad(a,b,l,r,c){
 poly(c,a.x+a.k*l,a.y+1.65,a.x+a.k*r,a.y+1.65,b.x+b.k*r,b.y-1.45,b.x+b.k*l,b.y-1.45);
}
function scenery(s,c,pal,points){
 const city=c.kind==='city';
 const roadGradient=fade(0,base-10,0,h,pal.haze,pal.asphalt,'#24212d','#191920');
 rect(0,horizon-1,w,h,fade(0,horizon,0,h,pal.haze,pal.land,pal.rail));
 if(c.kind==='coast'){
  const sea=fade(0,horizon,0,h,'#bd6154','#65334b','#251f37');
  rect(0,horizon-1,w,h,sea);
  for(let i=0;i<125;i++){
   const d=hash(i,14),y=horizon+d*d*h*.48;
   const x=hash(i,32)*w;
   const reflected=Math.abs(x-w*.72)<w*(.06+d*.13);
   rect(x,y,(.2+hash(i,20))*h*(.015+d*.09),1+d*2,reflected?'#ffc6778f':'#ffc57937');
  }
 }
 // Fill continuous ribbons so adjacent translucent strips cannot leave horizontal seams.
 const visible=points.filter(p=>p.y<=p.clip||p===points[0]);
 function ribbon(l,r,color){
  ctx.fillStyle=color;ctx.beginPath();
  for(const p of visible)ctx.lineTo(p.x+l*p.k,p.y);
  for(let i=visible.length-1;i>=0;i--){
   const p=visible[i];ctx.lineTo(p.x+r*p.k,p.y);
  }
  ctx.closePath();ctx.fill();
 }
 ribbon(-6.35,6.35,pal.rail);
 ribbon(-6.15,6.15,pal.dirt);
 ribbon(-5.13,5.13,'#edcfac');
 ribbon(-4.85,4.85,roadGradient);
 for(const d of [-1,1]){
  ribbon(d*4.46,d*4.55,'#ffefcf');
  ribbon(d*1.78,d*2.07,'#05041618');ribbon(d*3.1,d*3.43,'#09091615');
  ribbon(d*.035,d*.094,pal.stripe);
 }
 for(let i=visible.length-2;i>=0;i--){
  const a=visible[i],b=visible[i+1],band=Math.round(a.world/3);
  if(b.y>h||b.y>=a.y||band%2)continue;
  for(const d of [-1,1]){
   quad(a,b,d*4.86,d*5.13,city?'#557fff':'#e4553a');
   if(city)quad(a,b,d*2.21,d*2.25,'#dad9ff99');
  }
 }
 rect(0,horizon,w,h*.07,fade(0,horizon,0,horizon+h*.07,pal.haze+'aa',pal.haze+'00'));
 if(!grain)grain=asphalt();
 rect(0,horizon,w,h-horizon,grain);
}
function render(s,menu=false){
 const ratio=cv.clientWidth/Math.max(1,cv.clientHeight),narrow=ratio<.94;
 const density=Math.min(2,window.devicePixelRatio||1,1000/cv.clientHeight,1750/cv.clientWidth);
 w=Math.max(1,Math.round(cv.clientWidth*density));h=Math.max(1,Math.round(cv.clientHeight*density));
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
 const c=E.circuits[s.stage],pal=palette[s.stage],speed=s.v/79;
 const mobile=menu&&cv.clientWidth<710&&ratio<1.24;
 const roadNow=road(c,s.z),curve=roadNow.curve;
 const slope=(road(c,s.z+17).hill-roadNow.hill)/17;
 const camera=s.x*.33+s.cameraX*.67;
 const scale=clamp(ratio/.95,.63,1);
 const gap=6.35+speed*.52,focus=gap*h*(.155-speed*.009)*scale;
 const baseLine=mobile?.252:menu?.445:narrow?.40:.435;
 base=h*(baseLine+clamp(slope*.16,-.052,.052)+s.brake*.014);
 mid=w*(mobile?.745:menu?.737:.5);
 const shift=clamp(s.x-camera,-.1,.1);
 const ground=h*(mobile?.405:menu?.891:narrow?.74:.856);
 const lift=(ground-base)*gap/focus;
 const start=s.z, anchor=roadNow.hill;
 function project(z,offset,hill){
  const dist=gap+z*(.54+.22*clamp(z/70,0,1));
  const k=focus/dist;
  const x=mid+(offset-(s.x-shift)*halfRoad)*k;
  return {z,world:z+start,x,y:base+(lift-(hill-anchor)*.21)*k,k};
 }
 // Keep markings fixed to the asphalt. Integrate curvature once per strip and
 // interpolate object positions on that same surface, including alongside the player.
 const pts=[project(-gap*1.78,0,anchor)], stride=3;
 let offset=0,angle=0,prev=0,peak=h+10;
 for(let z=-(start%stride);z<=368;z+=stride){
  const r=road(c,start+z),d=z-prev;
  offset+=angle*d+r.curve*.00038*d*d;angle+=r.curve*.00076*d;prev=z;
  const p=project(z,offset,r.hill);p.clip=peak;peak=Math.min(peak,p.y);pts.push(p);
 }
 pts[0].clip=2*h;horizon=peak;
 backdrop(s,c,menu);scenery(s,c,pal,pts);
 function at(z){
  if(z<=0)return project(z,0,anchor);
  const i=1+Math.floor((z+start%stride)/stride),a=pts[i],b=pts[i+1];
  const p=project(z,0,road(c,start+z).hill);
  const t=(z-a.z)/stride;
  p.x=mid+p.k*((1-t)*(a.x-mid)/a.k+t*(b.x-mid)/b.k);
  p.clip=a.clip;return p;
 }
 const items=[];
 function add(z,kind,value,x){
  if(z>=-8.8&&z<350)items.push({z,kind,value,x});
 }
 for(let i=Math.floor(start/9);i*9<start+350;i++){
  const z=i*9-start;
  for(const d of [-1,1])add(z,'post',d,d*5.97);
  const side=i%2?1:-1;
  if(i%3!==1)add(z,'prop',i,side*(6.6+hash(i,33)*2.4));
  if(i%4===0&&Math.abs(road(c,start+z).curve)>1.55)add(z,'sign',-Math.sign(road(c,start+z).curve),-Math.sign(road(c,start+z).curve)*5.7);
 }
 if(!menu){
  for(const r of s.rivals)if(!r.finish)add(r.z-s.z,'rider',r,r.x*halfRoad);
  for(const v of s.traffic)add(v.z-s.z,'car',v,v.x*halfRoad);
  add(c.length-start,'finish',false,0);add(24-start,'start',true,0);
 }
 add(0,'rider',s,s.x*halfRoad);
 for(const {z,kind,value:v,x:lane} of items.sort((a,b)=>b.z-a.z)){
  const p=at(z),k=p.k,x=p.x+lane*k,y=p.y;
  if(kind==='rider'&&z< -5.8)continue;
  if(y<0||p.clip<y-4*k)continue;
  ctx.save();
  if(p.clip<y-1){ctx.beginPath();ctx.rect(0,0,w,p.clip);ctx.clip();}
  if(z>38)ctx.globalAlpha=clamp(1-(z-38)/300,0,1);
  if(z< -3.5&&kind==='rider')ctx.globalAlpha=clamp((z+5.8)/2.3,0,1);
  switch(kind){
   case 'prop':prop(c,x,y,k*5.1,v,Math.sign(lane));break;
   case 'post':{
    const q=at(z+9);
    const u=q.x+lane*q.k;
    rect(x-.06*k,y-.68*k,.12*k,.68*k,pal.rail);
    rect(x-.058*k,y-.64*k,.116*k,.14*k,'#ffdf99');
    if(c.kind!=='desert'){
     poly(pal.rail,x,y-.5*k,u,q.y-.5*q.k,u,q.y-.27*q.k,x,y-.27*k);
     line(c.kind==='city'?'#509ded':'#ffc18b',Math.max(.6,k*.033),x,y-.5*k,u,q.y-.5*q.k);
    }break;
   }
   case 'sign':
    rect(x-.045*k,y-1.95*k,.09*k,1.95*k,pal.rail);
    rect(x-.46*k,y-2.18*k,.92*k,1.08*k,'#ffb023');
    line('#120f18',.21*k,x+v*.19*k,y-2.09*k,x-v*.2*k,y-1.64*k,x+v*.19*k,y-1.2*k);break;
   case 'rider':{
    const player=v===s;
    const size=menu?h*(mobile?.19:.459):k*2.23;
    if(x< -size||x>w+size)break;
    window.RedlineRider(v,x,y,size,player?E.bikes[s.bike].color:v.color,player?s.bike:v.id%3,s.time);
    if(!player&&z<11&&z>1.4&&Math.abs(x-mid)>size*.45&&Math.abs(x-mid)>w*.07){
     const font=clamp(size*.108,10*density,14*density);
     ctx.font='bold '+font+'px monospace';ctx.textAlign='center';
     const text=v.name.toUpperCase(),width=ctx.measureText(text).width+font;
     rect(x-width/2,y-size-font*1.95,width,font*1.4,'#0d0b16e6');
     rect(x-width/2,y-size-font*.56,width,font*.15,v.color);
     ctx.fillStyle='#fff5dc';ctx.fillText(text,x,y-size-font*.98);
    }
    break;
   }
   case 'car':car(v,x,y,k);break;
   default:banner(p,v);
  }
  ctx.restore();
 }
 if(s.hit>.34&&!menu){
  const g=ctx.createRadialGradient(w/2,h/2,h*.22,w/2,h/2,Math.max(w,h)*.62);
  g.addColorStop(0,'#ff372100');g.addColorStop(1,'#ff372195');ctx.globalAlpha=Math.min(1,s.hit-.34);
  rect(0,0,w,h,g);ctx.globalAlpha=1;
 }
}
window.RedlineDraw=render;
})();
