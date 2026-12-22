/* Cross-sections run from rear bumper to nose. Dimensions are in metres. */
window.AtlasVehicle=({quad,tri},pose,body,van,player,state,light)=>{
  const {rgb,shade}=window.AtlasLandscape;
  const cs=Math.cos(pose.yaw),sn=Math.sin(pose.yaw),detailed=player||pose.z<45;
  const hatch=player&&state.car===1,gt=player&&state.car===2;
  const roll=player?state.lean*.115:0,nod=player?state.accel*.0028:0;
  const lift=hatch?.069:0;
  const p=(x,y,z,u=.5+x*.32,v=.94-y*.41,fixed=false)=>[
    pose.x+cs*x+sn*z,pose.y+y+z*pose.grade+(fixed?0:lift-x*roll+z*nod),pose.z-sn*x+cs*z,u,v
  ];
  const black=rgb('#12131b'),tire=rgb('#18191b'),gun=rgb('#343942'),silver=rgb('#a7aeb5');
  const glass=rgb('#071221'),paint=body.map((v,i)=>v*(light[i]*.6+.4));
  const lit=player&&state.braking;
  const panel=(x,y,z,w,h,c,m=0)=>quad(p(x-w/2,y,z),p(x+w/2,y,z),p(x+w/2,y+h,z),p(x-w/2,y+h,z),c,m);
  const roof=(y,x1,z1,x2,z2,c,m=0)=>quad(p(x1,y,z1),p(x2,y,z1),p(x2,y,z2),p(x1,y,z2),c,m);
  // Each station has a rolled sill, two shoulder facets and a crowned deck.
  const sections=[[-2.18,.88,.87],[-2.02,.994,.96],[-1.49,1.025,.99],[-.88,.978,.91],
    [.04,.95,.85],[.97,.99,.84],[1.43,1.005,.85],[1.95,.958,.73],[2.18,.81,.65]];
  function ring([z,w,h]){
    const pts=[[-.90,.21],[-.98,.36],[-1,h-.19],[-.97,h-.08],[-.87,h],[-.64,h+.014],
      [0,h+.026],[.64,h+.014],[.87,h],[.97,h-.08],[1,h-.19],[.98,.36],[.90,.21]];
    return pts.map(([x,y])=>p(x*w,y,z,.5+x*.37,.92-(y-.21)*.71));
  }
  let prev=ring(sections[0]);
  const levels=[.36,.56,.8,1.1,.97,.84,.87,1.15,1.19,.85,.63,.36];
  for(let j=1;j<sections.length;j++){
    const next=ring(sections[j]);
    for(let k=0;k<12;k++){
      const color=shade(paint,levels[k]*(j===1?.78:1));
      quad(prev[k],prev[k+1],next[k+1],next[k],color,6);
    }
    prev=next;
  }
  for(const j of [0,sections.length-1]){
    const [z,,h]=sections[j],pts=ring(sections[j]);
    for(let k=0;k<12;k++)tri(pts[k],pts[k+1],p(0,.21,z),shade(paint,.65+k%2*.025),6);
    panel(0,.22,z+.005,1.5,.15,black);
    if(j>0)for(const side of [-1,1])panel(.55*side,h-.16,z+.012,.39,.077,rgb('#fff6cc'));
  }
  // Tapered window belt, A/C pillars, wraparound glass and roof skin.
  const rear=van?-1.86:hatch?-1.67:-1.56,front=1.21;
  const top=van?1.98:hatch?1.54:gt?1.285:1.375;
  const backZ=van?-1.81:hatch?-1.3:gt?-.5:-.61,topZ=van?.76:hatch?.57:.41;
  const base=van?.91:.97,rw=van?.86:.68;
  const glassEdge=van?.86:.808;
  for(const side of [-1,1]){
    const q=(x,y,z)=>p(x*side,y,z);
    quad(q(.91,base-.1,rear),q(.90,.8,front),q(rw,top,topZ),q(rw,top,backZ),shade(paint,.74),6);
    quad(q(.921,base+.024,rear+.22),q(.912,.903,front-.16),q(rw+.036,top-.063,topZ-.024),
      q(rw+.036,top-.063,backZ+.12),glass,7);
    if(hatch||van)quad(q(.941,base+.03,-.34),q(.941,base+.03,-.26),q(rw+.055,top-.066,-.23),q(rw+.055,top-.066,-.31),black);
    if(detailed){
      quad(q(1.004,.2,-1.05),q(1.004,.18,1.04),q(.99,.29,1.04),q(.99,.29,-1.05),black);
      quad(q(.977,.28,-.93),q(.969,.36,.71),q(.987,.39,.71),q(.99,.39,-.93),shade(paint,1.18));
      panel(side*.954,.935,.63,.24,.039,black);
      panel(side*1.066,.95,.61,.216,.107,shade(paint,.7),6);
      panel(side*1.066,.966,.602,.178,.067,glass,7);
    }
  }
  quad(p(-.91,base,rear),p(.91,base,rear),p(rw,top,backZ),p(-rw,top,backZ),paint,6);
  function rearWindow(x,t,inset=0){
    return p(x*(glassEdge+(rw-.057-glassEdge)*t),base+(top-base)*t+.012,
      rear+(backZ-rear)*t-.016-inset,.5+x*.35,.94-t*.69);
  }
  quad(rearWindow(-1,.045),rearWindow(1,.045),rearWindow(1,.95),rearWindow(-1,.95),glass,7);
  if(detailed)for(const t of [.15,.29,.43,.57,.71,.85]){
    quad(rearWindow(-.98,t,.005),rearWindow(.98,t,.005),rearWindow(.98,t+.009,.005),rearWindow(-.98,t+.009,.005),gun);
  }
  quad(p(-.9,.812,front),p(.9,.812,front),p(rw,top,topZ),p(-rw,top,topZ),glass,7);
  roof(top,-rw,backZ,rw,topZ,gt?gun:paint,6);
  panel(0,top-.036,backZ-.03,rw*2,.047,shade(paint,1.08),6);
  panel(0,.43,-2.19,1.772,.315,black);
  if(detailed){
    panel(0,.763,-2.19,.094,.045,gun);
    panel(0,.775,-2.194,.072,.018,silver);
    panel(0,.178,-2.203,1.59,.048,black);
  }
  panel(0,.215,-2.193,1.59,.115,black);
  panel(0,.36,-2.195,1.64,.062,shade(paint,.89),6);
  panel(0,.645,-2.201,1.63,.026,lit?rgb('#ff6942'):rgb('#a6211f'));
  for(const side of [-1,1]){
    const q=(x,y,z=-2.208)=>p(side*x,y,z);
    quad(q(.34,.627),q(.858,.637),q(.837,.766),q(.26,.716),rgb(lit?'#ff321d':'#bd1021'));
    quad(q(.31,.675),q(.828,.689),q(.832,.739),q(.29,.702),rgb(lit?'#fffbc9':'#ff624d'));
    panel(side*.69,.55,-2.204,.258,.025,silver);
    if(!detailed){panel(side*.847,.008,-1.52,.31,.35,tire);continue;}
    for(const sz of [-1,1]){
      const z=sz*1.342,rad=hatch?.392:.362;
      const spoke=player?(state.z/rad)%(Math.PI*2):0;
      const hub=(x,r,t)=>p(side*x,rad+Math.sin(t)*r,z+Math.cos(t)*r,0,0,true);
      const n=player?24:12;
      for(let k=0;k<n;k++){
        const u=k*Math.PI*2/n,v=(k+1)*Math.PI*2/n;
        quad(hub(.729,rad,u),hub(1.045,rad,u),hub(1.045,rad,v),hub(.729,rad,v),shade(tire,.7+.39*Math.sin(u)));
        quad(hub(1.045,rad,u),hub(1.045,rad,v),hub(1.049,rad*.686,v),hub(1.049,rad*.686,u),tire);
        tri(hub(1.051,0,u),hub(1.051,rad*.69,u),hub(1.051,rad*.69,v),gun);
        if(player){
          quad(hub(1.054,rad*.69,u),hub(1.054,rad*.69,v),hub(1.054,rad*.63,v),hub(1.054,rad*.63,u),silver);
          if(k%3===0)tri(hub(1.055,.012,u),hub(1.055,rad*.66,u+spoke),hub(1.055,rad*.66,v+spoke),silver);
        }
      }
    }
    for(let k=0;k<10;k++){
      const ex=(t,r)=>p(side*.62+Math.cos(t)*r,.291+Math.sin(t)*r,-2.22);
      const a=k*.62832,b=a+.62832;
      quad(ex(a,.085),ex(b,.085),ex(b,.063),ex(a,.063),silver);
      tri(ex(0,0),ex(a,.064),ex(b,.064),player&&state.boosting?rgb('#e8faff'):black);
    }
    if(player&&state.boosting){
      const len=.59+.17*Math.sin(state.time*87);
      tri(q(.537,.29,-2.23),q(.703,.29,-2.23),q(.62,.29,-2.23-len),rgb('#64cbff'));
      tri(q(.62,.215,-2.23),q(.62,.36,-2.23),q(.62,.29,-2.23-len*.8),rgb('#e2ffff'));
    }
  }
  panel(0,.445,-2.216,.435,.146,rgb('#f5e8c9'));
  if(detailed){
    // Small stamped plate and diffuser fins.
    const stamp=(x1,y1,x2,y2)=>{
      const x=x2-x1,y=y2-y1,d=.009/Math.hypot(x,y);
      const q=(x,y)=>p(x,.472+y,-2.223);
      quad(q(x1-y*d,y1+x*d),q(x2-y*d,y2+x*d),q(x2+y*d,y2-x*d),q(x1+y*d,y1-x*d),black);
    };
    stamp(-.172,.092,-.14,0);stamp(-.14,0,-.108,.092);
    stamp(-.08,.092,-.05,.047);stamp(-.02,.092,-.05,.047);stamp(-.05,.047,-.05,0);
    stamp(.014,0,.014,.092);stamp(.014,.086,.072,.086);stamp(.07,.086,.07,.048);
    stamp(.07,.048,.014,.048);stamp(.038,.048,.078,0);
    stamp(.105,0,.14,.092);stamp(.14,.092,.173,0);stamp(.116,.033,.161,.033);
    for(const x of [-.39,-.2,0,.2,.39])panel(x,.18,-2.204,.024,.134,gun);
    if(lit)panel(0,top-.077,backZ-.104,.48,.027,rgb('#ff3d22'));
    if(player){
      const y=hatch?top+.039:gt?1.135:1.03,z=hatch?-1.54:-1.99,w=hatch?.768:gt?1.08:.97;
      for(const side of [-1,1]){
        panel(side*.568,y-(hatch?.081:.23),z+.044,.063,hatch?.09:.24,black);
        panel(side*w,y-.056,z-.135,.036,.128,gun);
      }
      roof(y,-w,z-.135,w,z+.132,gt?gun:shade(paint,.89),6);
      panel(0,y-.037,z-.135,w*2,.046,black);
    }
  }
};
