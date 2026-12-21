// Rear-view articulated riders. Positions are measured from the tyre contact patch.
// Each limb has its own joint positions, with a separate frame for chassis roll.
(() => {
'use strict';
const ctx=document.querySelector('#world').getContext('2d');
const {clamp,recovery}=window.Redline;
const ink='#0b0c14', leather='#21242d', metal='#727887', ivory='#fff4d8';
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const mirrored=fn=>{for(const d of [-1,1]){ctx.save();ctx.scale(d,1);fn(d);ctx.restore();}};
function path(points){
 ctx.beginPath();ctx.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
}
function fill(color,...p){path(p);ctx.closePath();ctx.fillStyle=color;ctx.fill();}
function line(color,width,...p){path(p);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
function oval(color,x,y,w,h){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
}
function grad(x,y,w,h,...colors){
 const g=ctx.createLinearGradient(x,y,x+w,y+h);
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
function lamp(x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ff220000');
 oval(g,x,y,r,r*.78);
}
// Tapered armoured leather between two joints, with a raised seam and a coloured inset.
function segment(x,y,u,v,w,end,paint,stripe){
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x)-Math.PI/2);
 const len=Math.hypot(v-y,u-x);
 line(ink,2*end+3,0,0,0,len);oval(ink,0,0,w+1,w+1);
 fill(ink,-w-1,0,w+1,0,end+1,len,-end-1,len);
 const shade=grad(-w,0,2*w,0,'#343749','#171922','#090912','#2f303a','#65606a');
 fill(shade,-w,0,w,0,end,len,-end,len);
 oval(leather,0,0,w,w);oval('#1c202b',0,len,end,end);
 if(paint){
  fill(paint,-w,0,-w*.42,-w*.6,w*.68,-w*.22,w*.9,len*.33,end*.2,len*.47,-end*.67,len*.29);
  fill('#ffffff47',-w,0,-w*.42,-w*.6,0,-w*.36,-w*.66,len*.21);
 }
 if(stripe)fill(ivory,-end,len*.52,end,len*.68,end,len*.78,-end,len*.62);
 line('#ffffff38',1.4,w*.85,1,end*.81,len*.86);
 ctx.restore();
}
function tyre(a,yaw,paint){
 const off=yaw*9;
 oval(ink,off,-42,21,44);
 line('#454a58',4,off-16,-63,off-16,-20,0,-10,off+16,-20,off+16,-63);
 line(paint,2,off-17,-52,off-16,-22,0,-10,off+16,-22,off+17,-52);
 ctx.save();ctx.transform(1,0,-yaw*.10,1,0,0);
 const rubber=grad(-16,0,32,0,ink,'#292a33','#464854','#282a34','#12131b','#070810');
 ctx.beginPath();ctx.roundRect(-16,-75,32,76,[14,14,10,10]);ctx.fillStyle=rubber;ctx.fill();
 ctx.clip();
 for(let t=-70+(a.z*70)%14;t<10;t+=14){
  line('#0b0d157d',1.8,-17,t+3,-11,t+2,-3,t-4);
  line('#0a091283',1.8,17,t+9,11,t+7,5,t+2);
 }
 line('#d0c9bc33',1,-6,-68,-6,-1);ctx.restore();
}
function machine(a,yaw,paint,model){
 const wide=[0,-2,3][model];
 line(ink,12,-20,-47,-18,-93,18,-93,20,-47);
 mirrored(d=>{
  line(metal,5,18,-42,21,-74,31,-88);
  line(ink,7,19,-68,41,-58);
  line('#76717a',2,19,-70,41,-60);
  fill('#070811',12,-93,33,-106,41,-93,38,-70,27,-52,15,-64);
  fill(paint,25,-100,37,-99,39,-84,31,-74,35,-91);
  // Handlebars, brake levers and mirrors.
  line(ink,5,15,-110,41,-128,57,-125);
  line('#939199',1.4,41,-130,56,-127);
  line(ink,3.5,37,-123,47,-144,58,-146);
  fill(ink,46,-147,54,-152,67,-151,64,-143,54,-141,48,-143);
  fill('#af9fa1',49,-146,55,-150,64,-149,61,-145,54,-144);
  if(d===1||model===2){
   ctx.translate(28+wide,-38);ctx.rotate(.23);
   line('#080912',17,-4,-29,0,0);
   fill(grad(-8,0,16,0,'#12121a','#9497a0','#d6c8b7','#4c4f58','#171721'),-12,-32,3,-29,10,0,-10,0);
   oval('#100e16',0,0,11,10);oval('#c1b4a5',0,-1,9,8);
   oval('#262535',0,0,7.5,6);oval('#090911',0,1,5,4);
  }else{
   line('#090a0e',9,19,-36,24,-60);oval(metal,19,-35,4,4);oval(ink,19,-35,2,2);
  }
 });
}
function tail(a,paint,model){
 const brake=a.brake>.18;
 ctx.save();ctx.scale([1,.93,1.1][model],1);
 fill(ink,-30,-99,-20,-105,20,-105,30,-99,23,-72,10,-57,-10,-57,-23,-72);
 fill(grad(0,-101,0,32,'#494451','#101018','#292936'),-27,-98,27,-98,22,-77,0,-62,-22,-77);
 mirrored(()=>{
  fill(paint,0,-92,21,-104,32,-99,24,-80,8,-74,20,-89);
  fill('#fff9e893',20,-102,31,-99,26,-96,14,-94);
  fill('#09071462',31,-97,24,-80,14,-76,26,-89);
  line(ink,4,13,-73,31,-72);oval('#ff8934',30,-72,4,2.4);
 });
 fill(ink,-23,-100,23,-100,17,-92,-17,-92);
 fill('#3a3541',-18,-98,18,-98,9,-95,-9,-95);
 fill('#570e1a',-22,-91,22,-91,14,-78,-14,-78);
 lamp(0,-85,brake?56:28,brake?'#ff2c10f0':'#fa130aab');
 if(model===1){
  oval('#ff2b19',-10,-85,8,5);oval('#ff2b19',10,-85,8,5);
  oval(ivory,-10,-86,5,2.5);oval(ivory,10,-86,5,2.5);
 }else{
  fill('#ff3227',-21,-90,21,-90,14,-80,0,-79,-14,-80);
  line(brake?ivory:'#ffb374',brake?5:2.3,-17,-88,-12,-84,12,-84,17,-88);
 }
 fill('#090911',-14,-73,14,-73,12,-57,-12,-57);
 fill('#f1e3ba',-12,-71,12,-71,10,-60,-10,-60);
 ctx.fillStyle='#151224';ctx.font='900 9px monospace';ctx.textAlign='center';ctx.fillText('V'+a.no,0,-62.5);
 ctx.restore();
}
function helmet(a,x,y,roll){
 ctx.save();ctx.translate(x,y);ctx.rotate(roll);
 const c=a.color,style=a.id%3;
 oval(ink,0,0,21.8,23);
 oval(c,0,-1,20,21);
 ctx.save();ctx.beginPath();ctx.ellipse(0,-1,20,21,0,0,Math.PI*2);ctx.clip();
 ctx.translate(a.look*5,0);
 if(style===0){
  fill(ink,-13,-24,13,-24,8,-8,4,0,-4,0,-8,-8);
  fill(ivory,-6,-24,6,-24,2,-6,-2,-6);
 }else if(style===1){
  fill(ivory,-22,-16,0,-10,22,-16,20,-9,0,-4,-20,-9);
  fill(ink,-22,-12,0,-6,22,-12,20,-7,0,-1,-20,-7);
 }else{
  fill(ink,-22,-15,-7,-8,-1,-20,6,-11,22,-19,12,-1,-15,-2);
  fill(ivory,-14,-11,-4,-9,3,-18,2,-7,13,-9,-2,3);
 }
 mirrored(()=>{
  fill(leather,17,-13,25,-11,25,15,12,15,12,9,19,0);
  line(ivory,2,20,-4,11,4,6,4);
 });
 fill('#11111a',-24,-2,-11,1,11,1,23,-2,17,5,10,7,-10,7,-18,4);
 line('#686675',1.5,-15,1,0,3,15,1);
 fill(ink,-20,8,0,13,20,8,20,25,-20,25);
 line(c,1.8,-17,11,0,16,17,11);
 const gloss=ctx.createRadialGradient(-8,-13,1,0,0,22);
 gloss.addColorStop(0,'#fffff9ae');gloss.addColorStop(.41,'#ffffff09');gloss.addColorStop(.79,'#130c243d');gloss.addColorStop(1,'#070610dc');
 oval(gloss,0,0,29,27);
 ctx.restore();line('#fff4d8bf',1.8,-16,-12,-12,-17,-6,-20,0,-21);ctx.restore();
}
function pilot(a,yaw,fall,time){
 const swing=a.attack, side=swing?.side||0, kick=swing?.kind==='kick',back=swing?.kind==='backhand';
 const t=swing?.t||0,wind=swing?.wind||1;
 const load=ease(t/(wind*.6))*(1-ease((t-wind*.58)/(wind*.42)));
 const extend=swing?ease((t-wind*.46)/(wind*.64))*(1-ease((t-wind-.07)/(swing.length-wind-.08))):0;
 const jab=kick?0:extend,boot=kick?extend:0;
 const recoil=a.impact?a.knock*Math.sin(a.impact.age*8.2)*(1-a.impact.age*2.2):0;
 const shift=yaw*12+side*(jab*11-boot*5-load*6)+recoil*23;
 const hip=yaw*6+side*boot*7,waist=-100;
 const chest=-157+a.tuck*18+Math.sin(time*3.8+a.id)*1.1-a.brake*3-jab*7;
 const c=a.color;
 for(const d of [-1,1]){
  const reach=side===d?boot:0, toeDown=d===-1?1-ease(a.v/6):0;
  const lift=side===d&&kick?load:0;
  const knee=(38+Math.max(0,d*yaw)*13+reach*30+lift*9)*d;
  const kneeY=-86-16*reach-14*lift+toeDown*14;
  const foot=(36+reach*78+toeDown*18+lift*13)*d,footY=-49-45*reach-15*lift+toeDown*39;
  segment(hip+d*14,waist-6,knee,kneeY,15,11,c,false);
  segment(knee,kneeY,foot,footY,11,8,null,true);
  oval('#383b49',knee,kneeY,10,10);oval(ink,knee,kneeY,7,8);
  line(c,3,knee+d*6,kneeY-5,knee+d*6,kneeY+5);
  ctx.save();ctx.translate(foot,footY);ctx.rotate(d*(.12+reach*1.25));
  fill(ink,-10,-12,9,-12,12,6,8,11,-10,11,-12,5);
  fill('#383840',-8,-9,7,-9,9,2,-8,3);line(c,2,-7,-5,7,-6);line('#757078',2,-8,8,8,8);ctx.restore();
 }
 // The shoulders move independently of the pelvis. The outside hand stays on its grip.
 for(const d of [-1,1]){
  const action=d===side?jab:0,windup=d===side&&!kick?load:0;
  const sx=shift+26*a.build*d,sy=chest-3*d*yaw+action*4;
  const ex=mix(shift*.65+d*(51+windup*10),sx+36*d,action);
  const ey=mix(-116+a.tuck*5-12*windup,sy+(back?12:-5),action);
  const gx=mix(47*d+yaw*4,d*(back?99:112)+shift*.4,action)-windup*d*6;
  const gy=mix(-126-17*windup,sy+(back?19:-14),action);
  segment(ex,ey,gx,gy,10,8,c,true);
  segment(sx,sy,ex,ey,13*a.build,10,c,true);
  oval('#141622',ex,ey,9,9);line('#797281',1.6,ex-6,ey-3,ex,ey-6,ex+6,ey-4);
  oval(ink,gx,gy,10+action*2,10+action*2);oval(c,gx,gy-3,8,6);
  for(let n=-1;n<=1;n++)line('#26222b',2,gx+n*4,gy-5,gx+n*4,gy-1);
 }
 ctx.save();ctx.translate(hip,waist);ctx.transform(a.build,0,(shift-hip)/(chest-waist),(waist-chest)/56,0,0);
 const suit=grad(-33,0,66,0,ink,'#454858','#232531','#171823','#0c0c18','#494754');
 fill(ink,-25,4,-35,-45,-28,-59,-13,-66,13,-66,28,-59,35,-45,25,4);
 fill(suit,-23,3,-33,-47,-26,-58,-12,-63,12,-63,26,-58,33,-47,23,3);
 mirrored(d=>{
  fill(c,0,-50,13,-65,30,-58,34,-48,25,-43,26,-28,17,-39,0,-44);
  fill('#fff8d853',14,-63,28,-57,30,-54,18,-56);
  fill(ivory,26,-42,31,-45,25,-15,13,-9,21,-19);
  fill(c,24,-21,27,-24,24,-5,9,-4);
  line('#ffffff2f',1.5,19,-37,19,-23,14,-16);
 });
 fill('#0c0d15',-23,2,-26,-8,0,-6,26,-8,23,2);
 line(c,2,-21,-5,0,-3,21,-5);
 ctx.fillStyle=ivory;ctx.font='italic bold 27px Arial,sans-serif';ctx.textAlign='center';
 ctx.fillText(a.no,0,-17,33);ctx.restore();
 oval(ink,shift,chest-4,18,11);
 helmet(a,shift+yaw*4+recoil*7,chest-24+fall*4,-yaw*.22+recoil*.5);
}
function drawRider(a,x,y,height,paint,model,time){
 if(height<4)return;
 ctx.save();ctx.translate(x,y);ctx.scale(height/204,height/204);ctx.lineJoin='round';ctx.lineCap='round';
 const p=a.recover?1-a.recover/recovery:0,side=a.knock||1;
 const fall=ease(p/.25)*(1-ease((p-.64)/.31));
 const wobble=a.stun?Math.sin(time*24)*a.stun*.49:0;
 const yaw=a.bank+wobble;
 const angle=yaw*.36+fall*side*1.39;
 oval('#0b09175c',-15,0,76,12);oval('#0908109e',0,-2,42,8);
 if(height<26){
  line(ink,31,0,-2,0,-114);line(paint,52,0,-76,0,-94);
  line(ink,65,0,-115,angle*140,-148);oval(a.color,angle*168,-168,24,23);
  line('#ff4b21',11,-17,-81,17,-81);ctx.restore();return;
 }
 if(a.brake>.5&&a.v>16||fall){
  line('#14131d73',20,0,0,-yaw*26,90);line('#14131d42',13,-yaw*26,90,-yaw*36,154);
 }
 ctx.save();ctx.translate(0,-fall*22);ctx.rotate(angle);
 tyre(a,yaw,paint);
 const bump=Math.sin(a.z*.61)*Math.min(1,a.v/25)*(Math.abs(a.x)>.96?4:1.15);
 ctx.translate(yaw*2,a.brake*4+bump);
 machine(a,yaw,paint,model);
 if(!fall)pilot(a,yaw,0,time);
 tail(a,paint,model);ctx.restore();
 if(fall){
  const jump=Math.sin(Math.min(1,p/.42)*Math.PI)*65;
  const slide=fall*side*-96;
  oval('#0908125f',slide,0,76*fall,9);
  ctx.save();ctx.translate(slide,-112+fall*68-jump);
  ctx.rotate(yaw*.32-side*fall*1.43);ctx.translate(0,112);
  pilot(a,yaw,fall,time);ctx.restore();
 }
 if(a.impact||fall>.5){
  const t=a.impact?a.impact.age/.38:(p*12)%1;
  const sign=a.impact?a.impact.side:side;
  const px=sign*(fall?115:49),py=fall?-12:-132;
  for(let i=0;i<10;i++){
   const r=i*2.4+t*.6,len=(15+(i*7)%29)*t;
   const u=Math.cos(r),v=Math.sin(r);
   line(i%2?'#ffe58d':'#ff7130',3*(1-t)+.4,px+len*u,py+len*v,px+(len+14)*u,py+(len+14)*v);
  }
 }
 ctx.restore();
}
window.RedlineRider=drawRider;
})();
