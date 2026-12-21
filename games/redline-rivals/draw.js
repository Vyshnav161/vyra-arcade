(() => {
'use strict';
const E=window.Redline, cv=document.querySelector('#world'), ctx=cv.getContext('2d');
let w,h,half,base,focal,depth,camY;
const {hash,road,clamp}=E;
function rect(x,y,a,b,c){ctx.fillStyle=c;ctx.fillRect(x|0,y|0,Math.ceil(a),Math.ceil(b));}
function poly(c,...p){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill();}
function quad(a,b,l,r,c){poly(c,a.x+a.scale*l,a.y,a.x+a.scale*r,a.y,b.x+b.scale*r,b.y,b.x+b.scale*l,b.y);}
function backdrop(s,c){
 const sky=ctx.createLinearGradient(0,0,0,h*.65);sky.addColorStop(0,c.sky);sky.addColorStop(.83,c.haze);sky.addColorStop(1,c.land);rect(0,0,w,h,sky);
 const sunX=w*.74-Math.sin(s.z/2400)*w*.06,sunY=h*.28,rad=h*.080;
 for(let i=-7;i<8;i++){const dx=Math.sqrt(Math.max(0,1-(i/7.55)**2))*rad;rect(sunX-dx,sunY+i*rad/7.5,dx*2,rad/8.3,c.sun);}
 const move=road(c,s.z).curve*5;
 for(let j=0;j<2;j++){
  const ridge=[]; for(let i=0;i<=34;i++){
   const y=base-13-j*23-16*Math.sin(i*.59+c.seed+j)-11*Math.sin(i*2.35)-hash(i,c.seed+j)*14;
   ridge.push(i*w/34+move,y);
  }
  poly(j?c.far:c.near,-100,base+26,...ridge,w+100,base+25,w+100,h,-100,h);
 }
 if(c.kind==='city')for(let i=0;i<30;i++){const x=i*w/28+move,n=hash(i,77),b=8+n*29;rect(x,base-b,w/33,b,'#202638');if(n>.36)rect(x+4,base-b+5,2,3,'#ffc87d');}
}
function sprite(kind,x,y,k,color,lean=0,extra=0,flip=false){
 if(k<2||x+k<0||x-k>w||y<0||y>h+k)return;
 ctx.save();ctx.translate(x|0,y|0);ctx.scale(k/28,k/28);ctx.rotate(lean*.34);
 if(kind==='bike'){
  rect(-17,-3,34,5,'#1c1523a9');rect(-7,-18,14,21,'#171421');rect(-4,-7,8,7,'#686170');
  poly('#14101b',-14,-20,-10,-34,10,-34,14,-20,8,-9,-8,-9);
  poly(color,-13,-25,-9,-33,9,-33,13,-25,10,-16,-10,-16);
  rect(-10,-23,20,5,'#2b2130');rect(-8,-21,16,3,'#ff5961');rect(-1,-17,7,3,'#e9d7bc');
  poly('#222039',-14,-31,-12,-40,-5,-47,7,-48,12,-40,15,-30,10,-27,-10,-27);
  poly(color,-9,-43,-6,-49,6,-49,10,-43,8,-38,-8,-38);
  rect(-6,-54,11,5,'#251c35');rect(-7,-51,14,9,color);rect(-7,-50,14,3,'#fbefce');rect(-7,-45,14,2,'#443648');
  if(extra){ctx.scale(extra,1);poly('#22192e',6,-40,20,-43,23,-40,13,-35);rect(20,-43,6,5,color);}
 }else{
  rect(-19,-1,38,4,'#171422');rect(-21,-11,42,12,'#151524');
  poly(color,-25,-6,-22,-20,-14,-30,14,-30,22,-20,25,-6);
  poly('#292638',-16,-21,-12,-28,12,-28,17,-21);rect(-23,-13,46,4,'#393344');
  rect(-20,-11,8,4,flip?'#fff3ba':'#ff716d');rect(12,-11,8,4,flip?'#fff3ba':'#ff716d');rect(-6,-9,12,3,'#e3d4bd');
 }
 ctx.restore();
}
function prop(c,x,y,k,seed){
 if(k<2||x<-k||x>w+k)return;
 if(c.kind==='coast'){
  poly('#402934',x-k*.08,y,x-k*.03,y-k*.96,x+k*.11,y-k*.96,x+k*.09,y);
  poly('#4c364f',x-k*.62,y-k*.81,x-k*.32,y-k*1.13,x+k*.08,y-k*1.06,x+k*.37,y-k*1.18,x+k*.67,y-k*.93,x+k*.14,y-k*.95,x-k*.28,y-k*.87);
 }else if(c.kind==='desert'){
  poly('#784a46',x-k*.57,y,x-k*.34,y-k*.52,x+k*.12,y-k*.73,x+k*.53,y-k*.25,x+k*.68,y);
  poly('#b07560',x-k*.34,y-k*.52,x+k*.12,y-k*.73,x+k*.53,y-k*.25,x-k*.04,y-k*.27);
 }else{
  rect(x,y-k*1.55,k*.09,k*1.55,'#2b243e');rect(x-k*.35,y-k*1.6,k*.53,k*.1,'#a88a96');rect(x-k*.33,y-k*1.57,k*.24,k*.04,'#ffd584');
 }
}
function render(s,menu=false){
 const ar=cv.clientWidth/Math.max(1,cv.clientHeight), dh=ar<1?390:400,dw=Math.round(dh*ar);
 if(cv.width!==dw||cv.height!==dh){cv.width=dw;cv.height=dh;}
 w=dw;h=dh;half=w/2;base=h*.45;focal=h*.95;depth=10;camY=3.25;
 const c=E.circuits[s.stage];backdrop(s,c);
 const anchor=road(c,s.z).hill, slope=(road(c,s.z+13).hill-anchor)/13;
 const camX=s.x*7.3;
 const pts=[];let pos=0,ang=0;
 for(let z=0;z<=360;z+=3){
  const r=road(c,s.z+z), k=focal/(z+depth);
  const y=base+clamp(slope*.28,-.08,.08)*h+(camY-(r.hill-anchor)*.26)*k;
  pts.push({z,x:half+(pos-camX)*k,y,scale:k});
  ang+=r.curve*.0032*3;pos+=ang*.38*3;
 }
 // Hills occlude all road and objects behind the crest.
 let peak=h+60;for(const p of pts){p.clip=peak;peak=Math.min(p.y,peak);}
 const a=pts[0], bottom={x:half-camX*focal/2,y:base+camY*focal/2,scale:focal/2};
 rect(0,a.y,w,h,c.land);quad(bottom,a,-7.85,7.85,c.edge);quad(bottom,a,-7.3,7.3,c.road);quad(bottom,a,-7.03,-6.95,c.line);quad(bottom,a,6.95,7.03,c.line);
 const objects=new Map();
 const insert=(z,value)=>{const d=z-s.z;if(d<0||d>351)return;const k=Math.floor(d/3); const arr=objects.get(k)||[];arr.push({...value,d});objects.set(k,arr);};
 for(let i=Math.ceil(s.z/21);i*21<s.z+351;i++){
  const rx=hash(i,c.seed); insert(i*21,{kind:'prop',x:rx>.5?1.30:-1.30});if(rx>.68)insert(i*21+5,{kind:'prop',x:-1.66});
 }
 if(!menu){
  for(const r of s.rivals)if(!r.finish)insert(r.z,{kind:'bike',x:r.x,color:r.color,lean:r.stun?Math.sin(s.time*15)*.8:0});
  for(const a of s.traffic)insert(a.z,{kind:'car',x:a.x,color:a.color,flip:a.opposite});
  insert(c.length,{kind:'finish',x:0});insert(17,{kind:'start',x:0});
 }
 for(let i=pts.length-2;i>=0;i--){
  const a=pts[i],b=pts[i+1], stripe=(Math.floor((s.z+a.z)/9)%2+2)%2;
  if(b.y<a.clip&&b.y<a.y){
   rect(0,b.y,w,Math.min(a.y,a.clip)-b.y+1,stripe?c.land:c.edge);
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,Math.max(0,a.clip+1));ctx.clip();
   quad(a,b,-7.85,7.85,stripe?'#e49978':'#442f49');quad(a,b,-7.3,7.3,stripe?c.road:c.road);
   quad(a,b,-7.05,-6.96,'#eed3a5');quad(a,b,6.96,7.05,'#eed3a5');
   if(stripe){quad(a,b,-.085,.085,c.line);if(c.kind==='city'){quad(a,b,3.5,3.56,'#e6bfb1');quad(a,b,-3.56,-3.5,'#e6bfb1');}}
   ctx.restore();
  }
  const list=objects.get(i);if(!list||i===0)continue;
  for(const v of list.sort((a,b)=>b.d-a.d)){
   const u=(v.d-a.z)/3;const p={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,scale:focal/(v.d+depth)};
   if(p.y>a.clip+1)continue;
   const x=p.x+v.x*7.3*p.scale, y=p.y,k=p.scale*.74;
   if(v.kind==='prop')prop(c,x,y,k*3,i);
   else if(v.kind==='start'||v.kind==='finish'){
    const q=7.45*p.scale;rect(p.x-q,y-3*p.scale,Math.max(1,p.scale*.12),3*p.scale,'#f7c6a5');rect(p.x+q,y-3*p.scale,Math.max(1,p.scale*.12),3*p.scale,'#f7c6a5');rect(p.x-q,y-3*p.scale,q*2,.54*p.scale,'#211b31');
    if(p.scale>3){ctx.fillStyle='#fff0c8';ctx.textAlign='center';ctx.font='bold '+Math.max(5,p.scale*.43)+'px monospace';ctx.fillText(v.kind.toUpperCase(),p.x,y-2.58*p.scale);}
   } else sprite(v.kind,x,y,k*1.75,v.color,v.lean||0,0,v.flip);
  }
 }
 const bob=s.v>5?Math.sin(s.z*.4)*s.v/125:0, bikeSize=h*.168;
 if(!s.recover||Math.floor(s.recover*10)%2) sprite('bike',half,Math.min(h*.88,base+h*.36)+bob,bikeSize,E.bikes[s.bike].color,s.lean*.72,s.swing?s.side:0);
 if(s.hit&&!menu){ctx.fillStyle='rgba(255,77,74,'+(.12*s.hit)+')';ctx.fillRect(0,0,w,h);}
}
window.RedlineDraw=render;
})();
