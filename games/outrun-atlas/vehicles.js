/* Parametric bodywork, wheels and trim. All lengths are in metres.
 * Build once per model and detail level. The GPU articulates the moving parts. */
((root,factory)=>{
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.AtlasCars=factory();
})(globalThis,()=>{
  'use strict';
  const {sin,cos,PI,sqrt,abs,min,max,exp}=Math,TAU=2*PI;
  const mix=(a,b,t)=>a+t*(b-a),sat=t=>max(0,min(t,1));
  const smooth=x=>{const t=sat(x);return t*t*(3-2*t);};
  const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  function normal(a,b){
    const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
    const length=Math.hypot(x,y,z);
    return length>1e-10?[x/length,y/length,z/length]:[0,1,0];
  }
  // Paint, glazing, moulded rubber, alloy, running lights, stop lamps, exhaust.
  const paint=[1,1,1,1],darkPaint=[.71,.73,.75,1],glass=[.035,.065,.089,2];
  const black=[.046,.052,.063,0],plastic=[.10,.115,.13,0],shadow=[.014,.017,.022,0];
  const tire=[.082,.085,.092,3],alloy=[.73,.75,.79,4],smoke=[.24,.26,.29,4];
  const rotor=[.39,.4,.43,4],lens=[.32,.005,.016,0],caliper=[.76,.095,.035,0];
  const led=[1,.045,.018,5],stop=[.32,.006,.008,6],fire=[.36,.72,1,7];
  const white=[.85,.87,.88,8],ink=[.042,.05,.07,8],lamp=[.94,.97,1,8];
  const bodyParts=[0,0,0,0];
  const models=[
    // half width, rear/front overhangs from origin, axle positions, tyre radius,
    // deck height, roof height, rear glass base, roof start/end, windscreen base.
    {w:.973,r:2.25,f:2.24,ax:1.337,ty:.347,h:.958,top:1.345,back:-1.76,rz:-.635,fz:.294,front:1.195},
    {w:.928,r:2.072,f:2.13,ax:1.29,ty:.365,h:1.017,top:1.54,back:-1.932,rz:-1.416,fz:.36,front:1.21},
    {w:1.015,r:2.325,f:2.36,ax:1.405,ty:.35,h:.912,top:1.236,back:-1.862,rz:-.49,fz:.305,front:1.27},
    {w:.928,r:2.248,f:2.23,ax:1.3,ty:.336,h:.984,top:1.46,back:-1.57,rz:-.79,fz:.39,front:1.21},
    {w:1.01,r:2.34,f:2.34,ax:1.42,ty:.367,h:1.06,top:1.968,back:-2.255,rz:-2.13,fz:.8,front:1.69}
  ];
  const stride=14;
  function build(model=0,lod=0){
    const {w,r,f,ax,ty,h,top,back,rz,fz,front}=models[model];
    const hatch=model===1,gt=model===2,van=model===4,sport=model===0||gt;
    const full=lod===0,near=lod<2;
    const vertices=[],indices=[];
    let pivot=bodyParts;
    function vertex(p,n,m){
      vertices.push(...p,...n,...m,...pivot);
    }
    // Generate shared vertices and smooth normals within one continuous panel.
    // Deliberate seams between panels retain a sharp stamped crease.
    function grid(cols,rows,fn,mat){
      const base=vertices.length/stride,points=[],step=cols+1;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(fn(i/cols,j/rows));
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const k=i+j*step,a=base+k;
        const du=sub(points[i<cols?k+1:k],points[i?k-1:k]);
        const dv=sub(points[j<rows?k+step:k],points[j?k-step:k]);
        vertex(points[k],normal(du,dv),mat);
        if(i<cols&&j<rows)indices.push(a,a+1,a+step,a+step,a+1,a+step+1);
      }
    }
    function quad(a,b,c,d,m){
      grid(1,1,(u,v)=>v?(u?c:d):(u?b:a),m);
    }
    // General tapered strip. Curves supply the edges, including their depth.
    function band(a,b,m,n=1){
      grid(n,1,(u,v)=>v?b(u):a(u),m);
    }
    function box(x,y,z,width,height,length,mat){
      const p=(u,v,t)=>[x+u*width/2,y+v*height/2,z+t*length/2];
      for(const s of [-1,1]){
        quad(p(s,-1,-1),p(s,1,-1),p(s,1,1),p(s,-1,1),mat);
        quad(p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1),mat);
        quad(p(-1,-1,s),p(1,-1,s),p(1,1,s),p(-1,1,s),mat);
      }
    }
    function oval(x,y,z,rx,ry,rz,mat){
      grid(full?18:8,full?9:4,(u,v)=>{
        const a=u*TAU,b=(v-.5)*3.135;
        return [x+rx*cos(a)*cos(b),y+ry*sin(b),z+rz*sin(a)*cos(b)];
      },mat);
    }
    const sill=van?.21:hatch?.199:gt?.123:.15,arch=ty+(hatch?.087:.057);
    const baseZ=t=>mix(-r,f,t);
    const crown=z=>h-(van?.01:hatch?.104:gt?.18:.155)*smooth((z+.65)/(f+.65))
      -.048*smooth((z-f+.48)/.48)+.023*sin((z+r)*PI/(r+f));
    const archWeight=z=>exp(-(((abs(z)-ax)/.564)**2));
    function width(z){
      return w*(.946+.054*archWeight(z)-.035*smooth((-z-r+.51)/.51)-.056*smooth((z-f+.51)/.51));
    }
    function deck(z,u){
      const a=abs(u);
      const hump=(gt?.133:sport?.097:.045)*archWeight(z)*exp(-(((a-.805)/.215)**2));
      const archRise=.063*archWeight(z)*smooth((z-.25)/.88)*a**5;
      const y=crown(z)+hump+archRise-.026*a*a-.121*a**12;
      const tail=smooth((-z-r+.41)/.41),nose=smooth((z-f+.405)/.405);
      return [u*width(z),y,z+(.056*a*a+.134*a**9)*(tail-nose)];
    }
    const archY=z=>ty+sqrt(max(0,arch*arch-(abs(z)-ax)**2));
    function bottom(z){
      const d=abs(abs(z)-ax);
      return d<arch?archY(z):mix(ty,sill,smooth((d-arch)/.073));
    }
    function sidePoint(s,z,y,out=0){
      const [,belt,depth]=deck(z,1),t=sat((belt-y)/(belt-sill));
      const sculpt=.016*sin(2.8*PI*t)-.058*t**3+.017*sin(PI*t);
      const concave=(gt?.061:.032)*sin(t*PI)**2*(1-archWeight(z));
      return [s*(width(z)+sculpt-concave+out),y,depth];
    }
    const skirts=full?118:near?52:20;
    grid(full?44:near?23:10,full?51:near?27:10,(u,v)=>deck(baseZ(v),2*u-1),paint);
    for(const s of [-1,1]){
      grid(skirts,full?14:near?6:3,(t,v)=>{
        const z=baseZ(t),roof=deck(z,1)[1];
        return sidePoint(s,z,mix(bottom(z),roof,v));
      },paint);
      band(t=>sidePoint(s,baseZ(t),bottom(baseZ(t))),
        t=>[s*(w-.29),bottom(baseZ(t))-.026,baseZ(t)],shadow,skirts);
      for(const end of [-1,1]){
        const z0=ax*end;
        const lip=(t,dr,dx)=>{
          const a=PI*t,z=z0+(arch+dr)*cos(a);
          return sidePoint(s,z,ty+(arch+dr)*sin(a),dx);
        };
        const slices=full?32:near?18:8;
        band(t=>lip(t,-.012,-.032),t=>lip(t,.004,.012),black,slices);
        band(t=>lip(t,.004,.012),t=>lip(t,hatch?.048:.025,.002),hatch?plastic:paint,slices);
        band(t=>lip(t,-.021,-.22),t=>lip(t,-.008,-.027),shadow,slices);
      }
      if(!near)continue;
      // Rocker moulding, door shut lines, recessed handles and side intakes.
      const trim=(t,y,offset)=>sidePoint(s,mix(-ax+arch+.036,ax-arch-.036,t),sill+y,offset);
      band(t=>trim(t,-.035,.036),t=>trim(t,.002,.045),black,8);
      band(t=>trim(t,.002,.045),t=>trim(t,.096,.009),gt?smoke:darkPaint,8);
      const seams=sport?[-.55,.786]:[-.767,-.128,.779];
      for(const z of seams){
        const seam=(t,d)=>sidePoint(s,z+d-.058*sin(PI*t),mix(sill+.092,deck(z,1)[1],t),.005);
        band(t=>seam(t,0),t=>seam(t,.008),black,19);
      }
      if(full){
        for(const z of sport?[-.39]:[-.63,.042]){
          const y=deck(z,1)[1]-.029;
          oval(...sidePoint(s,z,y,.004),.02,.023,.099,black);
          oval(...sidePoint(s,z,y+.006,.02),.011,.013,.079,gt?smoke:paint);
        }
        if(sport){
          const vent=(t,y,d)=>sidePoint(s,.652+t*.19,sill+.159+y+t*.103,d+.01);
          band(t=>vent(t,0,0),t=>vent(t,.034+t*.195,0),black,14);
          band(t=>vent(t,0,.006),t=>vent(t,.02,.006),smoke,14);
        }
      }
    }
    quad([-w*.73,sill,-r+.15],[w*.73,sill,-r+.15],[w*.73,sill,f-.2],[-w*.73,sill,f-.2],shadow);

    // Rounded end caps carry matching trim and lamp surfaces at small offsets.
    function cap(rear,u,y,out=0){
      const z=rear?-r:f,edge=sidePoint(1,z,y),a=abs(u);
      const d=.056*a*a+.134*a**9;
      const bulge=.031*sin(PI*sat((y-sill)/(crown(z)-sill)))*(1-a*a);
      return [u*edge[0],y,z+(rear?1:-1)*(d-out-bulge)];
    }
    const tail=(u,y,out)=>cap(true,u,y,out);
    const nAcross=full?46:near?21:10;
    for(const rear of [true,false]){
      const z=rear?-r:f,split=deck(z,1)[1]-.045;
      grid(nAcross,full?15:6,(t,v)=>cap(rear,t*2-1,mix(sill,split,v)),paint);
      grid(nAcross,5,(t,v)=>{
        const u=t*2-1;
        const p=blend(cap(rear,u,split),deck(z,u),v);
        p[2]+=(rear?-1:1)*.014*sin(v*PI)*(1-u**4);
        p[1]+=.012*sin(v*PI)*(1-u**4);
        return p;
      },paint);
    }
    // Windscreen, sloping rear window and roof use the same boundary curves.
    const roofX=van?.842:hatch?.711:gt?.649:.674;
    const roofEdge=(u,z)=>[u*roofX,top-.059*u**4-.028*((2*z-rz-fz)/(fz-rz))**2,z];
    const baseX=van?.89:hatch?.846:.827;
    function glassBase(rear,u){
      const z=rear?back:front;
      const lip=deck(z,u*baseX/width(z));
      lip[1]-=.011;
      lip[2]+=(rear?1:-1)*u*u*(van?.045:.165);
      return lip;
    }
    function screen(rear,u,v,out=0){
      const a=glassBase(rear,u),b=roofEdge(u,rear?rz:fz);
      const pos=blend(a,b,v),bow=sin(v*PI);
      pos[0]+=u*.028*bow;
      pos[1]+=(van?.022:.049)*bow+out;
      pos[2]+=(rear?-1:1)*(.034*bow+out);
      return pos;
    }
    const cross=full?24:near?12:6;
    for(const rear of [true,false]){
      const at=(u,v,d)=>screen(rear,u,v,d);
      grid(cross,full?12:6,(u,v)=>at(2*u-1,v,0),paint);
      if(near)grid(cross,9,(u,v)=>at((u*2-1)*.924,.032+.928*v,.005),black);
      grid(cross,near?10:5,(u,v)=>at((u*2-1)*(.876+.014*v),.071+.853*v,.011),glass);
      if(full&&rear){
        for(let k=0;k<7;k++){
          const y=.154+k*.107;
          band(t=>at((2*t-1)*.873,y,.014),t=>at((2*t-1)*.873,y+.003,.014),plastic,18);
        }
        band(t=>at((2*t-1)*.312,.842,.016),t=>at((2*t-1)*.312,.881,.016),stop,12);
        if(hatch){
          band(t=>at(-.38+t*.81,.168+t*.047,.029),t=>at(-.38+t*.81,.204+t*.047,.029),black,12);
          band(t=>at(.12-t*.31,.128+t*.05,.035),t=>at(.12-t*.31,.157+t*.05,.035),black,9);
          oval(...at(.12,.128,.039),.042,.026,.017,black);
        }
      }
    }
    grid(cross,near?12:4,(t,v)=>roofEdge(2*t-1,mix(rz,fz,v)),gt?smoke:paint);
    for(const s of [-1,1]){
      // The quarter window and door glass share a curved waist and roof rail.
      function cabin(t,v,d=0){
        const a=screen(true,s,v),b=screen(false,s,v),p=blend(a,b,t);
        p[0]+=s*(d+.03*sin(PI*t)*(1-v));
        p[1]+=sin(PI*t)*(.028*v-.022*(1-v));
        return p;
      }
      const base=t=>cabin(t,0);
      const belt=t=>{const z=base(t)[2];return deck(z,s);};
      grid(cross,5,(t,v)=>{
        const p=blend(base(t),belt(t),v);
        p[1]+=.023*sin(v*PI);
        return p;
      },paint);
      grid(cross,near?10:5,(t,v)=>cabin(t,v),paint);
      function sideGlass(t,v,d,inset){
        const rear=hatch?.056:.117;
        const corner=(1-sqrt(max(0,1-(v*2-1)**8)))*.042;
        const z=mix(rear+inset+corner,.946-inset-corner,t);
        return cabin(z,mix(.05+inset,.93-inset,v),d);
      }
      grid(cross,near?10:4,(t,v)=>sideGlass(t,v,.007,0),black);
      if(near){
        grid(cross,10,(t,v)=>sideGlass(t,v,.013,.026),glass);
        const edge=t=>sideGlass(t,0,.015,.004);
        band(edge,t=>sideGlass(t,.022,.015,.004),gt?black:smoke,cross);
        const pillar=hatch?.484:sport?.322:.443;
        band(t=>sideGlass(pillar,t,.019,.019),t=>sideGlass(pillar+.038,t,.019,.019),black,9);
        const mx=w+.089,my=crown(.66)+.077;
        box(s*(w-.002),my-.052,.667,.249,.049,.088,black);
        oval(s*mx,my,.688,.123,.071,.082,gt?smoke:paint);
        oval(s*mx,my-.011,.632,.106,.054,.039,black);
        oval(s*mx,my-.009,.61,.091,.042,.023,alloy);
      }
    }
    // Lamp graphics follow the bumper radius. The three player cars have
    // different night signatures and independent brake-light elements.
    const bar=h-.267;
    const stripe=(l,r,y0,y1,out,mat,n=cross)=>band(
      t=>tail(mix(l,r,t),y0,out),t=>tail(mix(l,r,t),y1,out),mat,n);
    stripe(-.999,.999,sill-.012,sill+.092,.019,black);
    stripe(-.903,.903,sill+.086,.364,.021,plastic);
    if(sport)stripe(-.985,.985,bar-.073,bar+.076,.023,black);
    if(gt){
      stripe(-.992,.992,bar+.008,bar+.041,.04,lens);
      stripe(-.989,.989,bar+.016,bar+.033,.046,led);
    }
    for(const s of [-1,1]){
      const line=(curve,height,mat,out=.038,n=near?22:6)=>{
        const at=(t,h)=>{const [u,y]=curve(t);return tail(s*u,y+h,out);};
        band(t=>at(t,0),t=>at(t,height),mat,n);
      };
      if(gt){
        for(let k=0;k<3;k++){
          const x=.538+k*.153;
          line(t=>[x+t*.099,bar-.061+.018*t],.042,lens);
          line(t=>[x+.009+t*.084,bar-.048+.016*t],.02,stop,.049);
        }
      }else if(hatch||van){
        line(t=>[.43+.568*t,bar-.084+t*.04],.151,black,.028);
        line(t=>[.48+.504*t,bar-.073+t*.04],.128,lens);
        line(t=>[.486+.416*t,bar+.012+.034*t],.027,led,.043);
        line(t=>[.866+.058*t,bar-.056+.023*t],.121,led,.046);
        line(t=>[.634+.278*t,bar-.052+.006*t],.023,led,.043);
        line(t=>[.512+.304*t,bar-.031+.026*t],.027,stop,.046);
      }else{
        const sig=t=>[.283+.706*t,bar-.051+.016*t+.032*t*t];
        line(sig,.097,lens);
        line(t=>[.29+.69*t,bar+.023+.038*t*t],.018,led,.048);
        line(t=>[.408+.52*t,bar-.03+.031*t],.012,led,.048);
        line(t=>[.288+.156*t,bar+.026-.055*t],.014,led,.049);
        line(t=>[.819+.129*t,bar+.001+.051*t],.018,led,.049);
        line(t=>[.462+.346*t,bar-.01+.019*t],.021,stop,.052);
      }
      // Headlamps and grille for traffic passing the player.
      band(t=>cap(false,s*(.42+t*.52),.541+.057*t,.027),
        t=>cap(false,s*(.42+t*.52),.618+.057*t,.027),lamp,near?8:3);
      if(!near)continue;
      const vent=(t,v,d)=>tail(s*(.708+.239*t),mix(.347+.016*t,bar-.125-.02*t,v),d);
      band(t=>vent(t,0,.019),t=>vent(t,1,.019),shadow,9);
      for(let i=0;i<4;i++)band(t=>vent(t,.12+i*.196,.024),t=>vent(t,.179+i*.196,.025),plastic,9);
      line(t=>[.747+.171*t,.357+.013*t],.019,lens,.026);
      line(t=>[.607+.187*t,bar-.066+.011*t],.014,rotor,.042);
      if(full){
        const cut=(t,d)=>tail(s*(.566+t*.093+d),.384+t*(bar-.458),.009);
        band(t=>cut(t,0),t=>cut(t,.007),black,12);
        const lid=(t,d)=>deck(mix(-r,back,t),s*(.72+d));
        band(t=>{const p=lid(t,0);p[1]+=.003;return p;},
          t=>{const p=lid(t,.007);p[1]+=.003;return p;},plastic,12);
      }
    }
    band(t=>cap(false,mix(-.74,.74,t),sill+.034,.02),
      t=>cap(false,mix(-.74,.74,t),.489,.02),black,cross);
    if(near){
      // Lower rolled bumper with a recessed horizontal reveal.
      stripe(-.678,.678,.343,.358,.03,black,26);
      stripe(-.681,.681,.359,.371,.029,darkPaint,26);
      const plateY=(bar+.31)/2,plateZ=-r-.052;
      box(0,plateY,plateZ,.52,.157,.04,black);
      box(0,plateY,plateZ-.023,.478,.124,.011,white);
      if(full){
        const stamp=(x1,y1,x2,y2)=>{
          const x=x2-x1,y=y2-y1,d=.008/Math.hypot(x,y);
          const q=(x,y)=>[x,plateY-.041+y,plateZ-.032];
          quad(q(x1-y*d,y1+x*d),q(x2-y*d,y2+x*d),q(x2+y*d,y2-x*d),q(x1+y*d,y1-x*d),ink);
        };
        stamp(-.169,.082,-.14,0);stamp(-.14,0,-.111,.082);
        stamp(-.082,.082,-.052,.044);stamp(-.022,.082,-.052,.044);stamp(-.052,.044,-.052,0);
        stamp(.014,0,.014,.083);stamp(.014,.078,.068,.078);stamp(.068,.078,.068,.043);
        stamp(.068,.043,.014,.043);stamp(.038,.043,.076,0);
        stamp(.103,0,.137,.082);stamp(.137,.082,.171,0);stamp(.116,.032,.159,.032);
        for(const s of [-1,1])oval(.211*s,plateY,plateZ-.032,.006,.006,.002,smoke);
        // Small winged V emblem and recessed boot release.
        const badgeY=gt?bar+.126:bar+.009;
        for(const s of [-1,1]){
          quad([0,badgeY-.028,-r-.059],[s*.074,badgeY+.02,-r-.059],
            [s*.045,badgeY+.02,-r-.059],[0,badgeY-.006,-r-.059],alloy);
        }
        stripe(-.157,.157,plateY+.085,plateY+.101,.037,black,8);
      }
      // Textured valance and fins between the tailpipes.
      for(const x of [-.45,-.302,-.152,0,.152,.302,.45]){
        if(gt&&abs(x)<.2)continue;
        box(x,sill+.047,-r+.045,.016,.142,.258,black);
      }
      const pipes=gt?[-.106,.106]:sport?[-.72,-.574,.574,.72]:[-.635,.635];
      for(const x of pipes){
        const y=sill+.092,rad=gt?.084:sport?.063:.075,z=-r-.074+.065*x*x;
        const tube=(t,size,d)=>[x+rad*size*cos(TAU*t),y+rad*size*sin(TAU*t),z+d];
        const n=full?26:10;
        band(t=>tube(t,1,.128),t=>tube(t,1,0),smoke,n);
        band(t=>tube(t,1,0),t=>tube(t,.83,-.004),alloy,n);
        band(t=>tube(t,.83,-.004),t=>tube(t,.73,.017),black,n);
        band(t=>tube(t,.73,.017),t=>tube(t,.003,.017),shadow,n);
        if(full)band(t=>tube(t,.702,.014),t=>tube(t,.005,-.31),fire,16);
      }
      if(hatch||gt){
        const y=hatch?top+.024:h+.192,z=hatch?rz-.217:-r+.162,x=gt?1.027:.764;
        for(const s of [-1,1]){
          const low=hatch?top-.074:h-.045;
          box(s*.579,(low+y)/2,z+.067,.046,y-low,.134,black);
          if(gt)box(s*x,y+.011,z,.018,.111,.246,smoke);
        }
        grid(20,6,(t,v)=>[mix(-x,x,t),y+.04*(2*t-1)**4-.028*v+.012*sin(v*PI),z+.257*(v-.5)],gt?smoke:paint);
        box(0,y-.01,z-.123,x*2,.027,.026,black);
      }else if(sport){
        const lip=(t,v)=>{
          const u=t*1.79-.895,p=deck(-r+.103*v,u);
          return [p[0],p[1]+(.046-.04*v)*(1-u**4),p[2]-.039];
        };
        grid(28,4,lip,smoke);
        band(t=>lip(t,0),t=>{const p=lip(t,0);p[1]-=.047;return p;},black,28);
      }
      if(hatch){
        box(0,top+.009,-.234,.445,.066,.258,paint);
        box(0,top+.004,-.103,.398,.037,.016,black);
      }
    }

    // The tread and rim rotate as one piece. The hub carrier and brake
    // caliper follow steering, but remain stationary around the wheel axle.
    for(const s of [-1,1])for(const end of [-1,1]){
      const depth=hatch?.225:gt?.291:.257;
      const x=w-.016,y=ty,z=end*ax,n=full?48:near?20:10;
      pivot=[s*(x-depth*.5),y,z,1];
      const wheel=(d,r,t)=>[s*(x+d),y+r*ty*sin(TAU*t),z+r*ty*cos(TAU*t)];
      function ring(d0,r0,d1,r1,m){
        band(t=>wheel(d0,r0,t),t=>wheel(d1,r1,t),m,n);
      }
      ring(-depth,.94,-depth+.024,1,tire);
      ring(-depth+.024,1,-.029,1,tire);
      ring(-.029,1,.006,.93,tire);
      const rim=hatch?.626:gt?.737:.717;
      ring(.006,.93,.013,rim+.046,tire);
      ring(.013,rim+.046,.006,rim,black);
      ring(.006,rim,.009,rim-.052,alloy);
      ring(.009,rim-.052,-.076,rim-.056,smoke);
      ring(-.077,rim-.056,-.077,.002,black);
      if(!near)continue;
      ring(-.046,rim-.115,-.046,.211,rotor);
      ring(-.045,.211,-.045,.004,plastic);
      const spokes=hatch?12:gt?7:5;
      for(let j=0;j<spokes;j++){
        const t=j/spokes;
        for(const k of hatch?[0]:[-1,1]){
          const spoke=(v,edge,raise=0)=>{
            const offset=t+v*(k*.025+.013);
            return wheel(raise-.016+.024*sin(v*2.5),mix(.119,rim-.034,v),offset+edge*mix(.026,hatch?.008:.010,v));
          };
          band(v=>spoke(v,-1),v=>spoke(v,1),hatch?alloy:smoke,4);
          band(v=>spoke(v,.33,.002),v=>spoke(v,.94,.002),alloy,4);
        }
      }
      ring(.011,.154,.011,.074,smoke);
      ring(.012,.074,.012,.001,alloy);
      if(full){
        ring(.009,.907,.01,.89,plastic);
        ring(.012,.815,.013,.802,plastic);
        for(let j=1;j<=3;j++){
          const d=-.03-j*(depth-.056)/4;
          ring(d,1.002,d+.011,1.002,shadow);
        }
        for(let j=0;j<5;j++){
          const p=wheel(.014,.121,j/5);
          box(...p,.011,.014,.014,alloy);
        }
      }
      pivot=[...pivot.slice(0,3),2];
      box(s*(x-.031),y+.03,z+.14,.018,.166,.067,caliper);
    }
    if(vertices.length/stride>65535)throw Error('Car mesh exceeds 16-bit index range');
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),radius:ty};
  }
  return {build,stride,models};
});
