/* Native WebGL. The road, hills, cars, and scenery are meshes with depth testing.
 * Positions are relative to the player, so long runs never lose GPU precision. */
(() => {
  'use strict';
  const A=window.Atlas, canvas=document.getElementById('world'), wrapper=document.getElementById('app');
  const fallback=window.AtlasRenderer;
  const scene=document.createElement('canvas');
  scene.id=canvas.id;scene.setAttribute('aria-hidden','true');
  const gl=scene.getContext('webgl',{alpha:false,antialias:true,powerPreference:'low-power'});
  if(!gl){wrapper.dataset.graphics='compatibility';return;}
  function makeProgram(v,f){
    const program=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    return program;
  }
  let sky,mesh;
  try {
    sky=makeProgram(
      'attribute vec2 p;varying vec2 st;void main(){st=p*.5+.5;gl_Position=vec4(p,0.,1.);}',
      `precision mediump float;varying vec2 st;
      uniform vec3 zenith,haze,farHill,nearHill,plain,sun;uniform float shift,phase,aspect,horizon;
      float ridge(float x,float n){return .51+.20*sin(x*14.+n)+.15*sin(x*29.+n*1.2)+.09*sin(x*41.+n*2.3)+.05*sin(x*73.+n);}
      void main(){
        vec2 uv=st; float x=uv.x+shift, y=uv.y;
        vec3 c=mix(haze,zenith,smoothstep(horizon-.12,1.,y));
        float light=length(vec2((uv.x-.72)*aspect,y-.765));
        c=mix(c,sun,(1.-smoothstep(.022,.16,light))*.40);
        c=mix(c,sun,1.-smoothstep(.048,.051,light));
        float line=horizon+.116*ridge(x,phase);
        c=mix(c,farHill,1.-smoothstep(line-.002,line+.002,y));
        line=horizon-.013+.068*ridge(x,phase+5.9);
        c=mix(c,nearHill,1.-smoothstep(line-.002,line+.002,y));
        c=mix(c,plain,1.-smoothstep(horizon-.095,horizon-.025,y));
        gl_FragColor=vec4(c,1.);
      }`);
    mesh=makeProgram(
      `attribute vec3 p;attribute vec3 rgb;varying vec3 ink;varying float dist;
      uniform vec3 eye;uniform vec2 pitch,rot,proj;
      void main(){vec3 q=p-eye;float lateral=q.x*rot.x-q.z*rot.y;float forward=q.x*rot.y+q.z*rot.x;
        float y=q.y*pitch.x+forward*pitch.y;float z=forward*pitch.x-q.y*pitch.y;
        ink=rgb;dist=z;gl_Position=vec4(lateral*proj.x,y*proj.y,z*1.00065-.90029,z);}`,
      'precision mediump float;varying vec3 ink;varying float dist;uniform vec3 fog;void main(){gl_FragColor=vec4(mix(ink,fog,smoothstep(150.,930.,dist)*.86),1.);}');
  } catch {
    wrapper.dataset.graphics='compatibility';return;
  }
  wrapper.dataset.graphics='webgl';
  canvas.replaceWith(scene);
  function fallBack(event){
    event.preventDefault();
    if(scene.isConnected){scene.replaceWith(canvas);window.AtlasRenderer=fallback;wrapper.dataset.graphics='compatibility';}
  }
  scene.addEventListener('webglcontextlost',fallBack);
  const skyBuffer=gl.createBuffer(), buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const get=(p,n)=>gl.getUniformLocation(p,n);
  const web={sky:{p:gl.getAttribLocation(sky,'p')},mesh:{p:gl.getAttribLocation(mesh,'p'),rgb:gl.getAttribLocation(mesh,'rgb')}};
  for(const k of 'zenith haze farHill nearHill plain sun shift phase aspect horizon'.split(' '))web.sky[k]=get(sky,k);
  for(const k of 'eye pitch rot proj fog'.split(' '))web.mesh[k]=get(mesh,k);

  const {clamp,lerp,hash,STEP}=A;
  const paint=['#ec855b','#69b7dd','#d788b1','#a1bb7a','#9477c3','#d5d3d0'];
  const colorCache=new Map();
  function rgb(c){
    if(!colorCache.has(c))colorCache.set(c,[1,3,5].map(i=>Number.parseInt(c.slice(i,i+2),16)/255));
    return colorCache.get(c);
  }
  const shade=(color,m)=>color.map(x=>Math.min(1,x*m));
  let vertices=new Float32Array(6*26000), at=0;
  function tri(a,b,c,color){
    if(at+18>vertices.length){const next=new Float32Array(vertices.length*2);next.set(vertices);vertices=next;}
    for(const p of [a,b,c]){vertices[at++]=p[0];vertices[at++]=p[1];vertices[at++]=p[2];vertices[at++]=color[0];vertices[at++]=color[1];vertices[at++]=color[2];}
  }
  function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
  const p=(x,y,z)=>[x,y,z];
  function strip(a,b,l,r,c,lift=0){
    const ap=(i)=>p(a.x+Math.cos(a.yaw)*i,a.y+lift,a.z-Math.sin(a.yaw)*i);
    const bp=(i)=>p(b.x+Math.cos(b.yaw)*i,b.y+lift,b.z-Math.sin(b.yaw)*i);
    quad(ap(l),ap(r),bp(r),bp(l),c);
  }
  function locate(a,o){
    return {x:a.x+Math.cos(a.yaw)*o,y:a.y,z:a.z-Math.sin(a.yaw)*o,yaw:a.yaw};
  }
  function local(a,x,y,z){
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
    return p(a.x+c*x+s*z,a.y+y,a.z-s*x+c*z);
  }
  function bevel(a,y0,y1,x0,z0,x1,z1,color,offset=0){
    const pts=[
      local(a,-x0,y0,-z0+offset),local(a,x0,y0,-z0+offset),local(a,x0,y0,z0+offset),local(a,-x0,y0,z0+offset),
      local(a,-x1,y1,-z1+offset),local(a,x1,y1,-z1+offset),local(a,x1,y1,z1+offset),local(a,-x1,y1,z1+offset)
    ];
    for(const [j,k,l,m,f] of [[0,1,5,4,.71],[1,2,6,5,.82],[2,3,7,6,.87],[3,0,4,7,.69],[4,5,6,7,1.17]])quad(pts[j],pts[k],pts[l],pts[m],shade(color,f));
  }
  function cuboid(a,x,y,z,w,h,l,c){
    const pos=local(a,x,y,z);
    bevel({x:pos[0],y:pos[1],z:pos[2],yaw:a.yaw},0,h,w*.5,l*.5,w*.5,l*.5,c);
  }
  function cone(a,base,h,rad,c,sides=5){
    const peak=local(a,0,base+h,0);
    for(let j=0;j<sides;j++){
      const f=j*2*Math.PI/sides, q=(j+1)*2*Math.PI/sides;
      tri(local(a,Math.cos(f)*rad,base,Math.sin(f)*rad),local(a,Math.cos(q)*rad,base,Math.sin(q)*rad),peak,shade(c,.69+j/sides*.43));
    }
  }
  function car(a,body,van,boost,player){
    const ww=van?1.07:1.0, zz=van?2.08:1.92;
    const black=rgb('#191e29'), glass=rgb('#2c435b'), tire=rgb('#232632');
    // Soft-ish contact silhouette is part of the scene, not a screen overlay.
    quad(local(a,-1.28,.025,-2.22),local(a,1.28,.025,-2.22),local(a,1.25,.025,2.29),local(a,-1.25,.025,2.29),shade(rgb('#343747'),.63));
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*ww*.87,z=sz*zz*.61, r=.33;
      for(let i=0;i<9;i++){
        const u=i*Math.PI*2/9,v=(i+1)*Math.PI*2/9, cy=.33, y=cy+Math.cos(u)*r, y1=cy+Math.cos(v)*r, q=z+Math.sin(u)*r, q1=z+Math.sin(v)*r;
        quad(local(a,x-.18,y,q),local(a,x+.18,y,q),local(a,x+.18,y1,q1),local(a,x-.18,y1,q1),shade(tire,.78+(i%3)*.1));
        tri(local(a,x+sx*.18,cy,z),local(a,x+sx*.18,y,q),local(a,x+sx*.18,y1,q1),shade(tire,1.1));
      }
    }
    bevel(a,.30,.74,ww,zz,ww*.955,zz*.96,body);
    bevel(a,.74,van?1.64:1.28,ww*.84,zz*(van?.84:.56),ww*.70,zz*(van?.80:.40),glass,van?.14:.14);
    bevel(a,van?1.64:1.28,van?1.73:1.34,ww*.70,zz*(van?.80:.40),ww*.70,zz*(van?.80:.40),body,.14);
    cuboid(a,0,.33,-zz+.035,ww*1.82,.17,.15,black);
    for(const sx of [-1,1]){
      cuboid(a,sx*ww*.70,.55,-zz+.01,.43,.14,.13,rgb('#ff4063'));
      cuboid(a,sx*ww*.70,.54,zz-.04,.43,.12,.13,rgb('#fff3c8'));
    }
    cuboid(a,0,.40,-zz-.04,.40,.12,.05,rgb('#ede8ce'));
    if(player){
      for(const sx of [-1,1])cuboid(a,sx*.62,.70,-1.47,.10,.22,.15,black);
      cuboid(a,0,.90,-1.49,2.02,.09,.24,black);
    }
    if(boost)for(const sx of [-.55,.55]){
      tri(local(a,sx-.11,.33,-zz),local(a,sx+.11,.33,-zz),local(a,sx,.45,-zz-.97),rgb('#ffd370'));
      tri(local(a,sx,.27,-zz),local(a,sx,.44,-zz),local(a,sx,.40,-zz-.97),rgb('#ffa347'));
    }
  }
  function scenery(a,r,roll,size,index){
    if(r.name==='Cedar Divide'||r.surface==='Snow'){
      const wide=size*.30;
      cuboid(a,0,0,0,.23,size*.6,.23,rgb('#473a32'));
      for(let i=0;i<3;i++){
        const layer=wide*(1-.18*i), y=size*(.17+.19*i), h=size*.61;
        cone(a,y,h,layer,rgb(r.surface==='Snow'?'#537e95':'#385c54'));
        if(r.surface==='Snow')cone(a,y+h*.56,h*.45,layer*.46,rgb('#e4eef8'));
      }
    } else if(roll<.26){
      cuboid(a,0,0,0,.12,5.4,.12,rgb('#4c4147'));
      cuboid(a,-.45,5.19,0,.9,.12,.12,rgb('#4c4147'));
      cuboid(a,-.86,5.06,0,.33,.13,.23,rgb(r.flare));
    } else if(roll<.57){
      bevel(a,0,size*.40,size*.54,size*.47,size*.24,size*.31,rgb(r.hills));
      if(index%2===0)cone(a,.1,size*.28,size*.4,rgb(r.ridge),6);
    } else {
      cone(a,0,size*.37,size*.26,rgb(r.verge),5);
      const b=locate(a,-size*.25);cone(b,0,size*.26,size*.14,rgb(r.ridge),4);
    }
  }
  function checkpoint(a,width,r){
    for(const side of [-1,1])cuboid(a,side*(width+.32),0,0,.25,5.2,.25,rgb('#32394b'));
    cuboid(a,0,5.0,0,width*2+.95,.78,.34,rgb(r.stripe));
    const n=10;
    for(let i=0;i<n;i++)if(i%2===0)cuboid(a,(-(n-1)/2+i)*width*2/n,5.24,-.19,width*2/n,.29,.16,rgb('#2b2d40'));
  }
  function framePoints(s){
    const base=Math.floor(s.z/STEP)*STEP, origin=A.road(s.seed,s.z,s.mode);
    const list=new Map();
    function project(at){
      const a=A.road(s.seed,at,s.mode);
      return {x:0,y:a.height-origin.height,z:at-s.z,yaw:0,dist:at,meta:a};
    }
    const first=project(base);
    // Initial point uses the tangent through the player's longitudinal position.
    list.set(-1,{...project(base-STEP),x:0});
    list.set(0,first);
    for(let i=1;i<=76;i++){
      const d=base+i*STEP, a=project(d), prev=list.get(i-1);
      const turn=A.road(s.seed,d-STEP*.5,s.mode).curve*STEP;
      a.yaw=prev.yaw+turn;
      const yaw=prev.yaw+turn*.5;
      a.x=prev.x+Math.sin(yaw)*STEP;
      a.z=prev.z+Math.cos(yaw)*STEP;
      list.set(i,a);
    }
    return {base,list,sample(d){
      const i=Math.floor((d-base)/STEP), a=list.get(i), b=list.get(i+1);if(!a||!b)return null;
      const t=(d-a.dist)/STEP;
      return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),yaw:lerp(a.yaw,b.yaw,t)};
    }};
  }
  function resize(){
    const ratio=Math.min(window.devicePixelRatio||1,1.55), w=Math.max(1,Math.round(scene.clientWidth*ratio)),h=Math.max(1,Math.round(scene.clientHeight*ratio));
    if(w!==scene.width||h!==scene.height){scene.width=w;scene.height=h;gl.viewport(0,0,w,h);}
    return w/h;
  }
  function render(s,input,menu=false){
    if(!scene.isConnected){fallback.render(s,input,menu);return;}
    const aspect=resize(), road=A.road(s.seed,s.z,s.mode), r=A.regions[road.region], span=framePoints(s), list=span.list;
    const heading=s.heading||0, viewHeading=menu?0:heading*.26;
    const width=road.width, player=locate(span.sample(s.z),s.x);
    const dtSlope=(A.road(s.seed,s.z+24,s.mode).height-road.height)/24;
    const vy=aspect<.8?1.64:1.61, vx=Math.min(1.78,vy/aspect);
    const pitch=.115-clamp(dtSlope*.65,-.15,.15);
    const ey=[player.x+(menu?(aspect<.8?-1.6:-3.5):0),player.y+(menu?3.85:4.5),player.z-(menu?10:11.1)];
    at=0;
    const asphalt=rgb(s.mode==='rally'?'#62504c':r.surface==='Rain'?'#363c50':'#414451');
    const grass=rgb(r.field), verge=rgb(r.verge), marking=rgb(s.mode==='rally'?'#d8b99d':'#e9dcc9');
    for(let i=-1;i<76;i++){
      const a=list.get(i),b=list.get(i+1),index=Math.floor(a.dist/STEP);
      const odd=index&1;
      // Side ground follows the route; a large base plane fills beyond it.
      for(const side of [-1,1]){
        const l=side<0?-120:width+.70,rr=side<0?-width-.70:120;
        strip(a,b,l,rr,shade(odd?grass:verge,odd?.90:.96),-.05);
      }
      strip(a,b,-width-.71,width+.71,shade(verge,1.08),-.026);
      strip(a,b,-width,width,shade(asphalt,odd?.968:1.034),.012);
      for(const side of [-1,1]){
        if(s.mode!=='rally'){
          strip(a,b,side*(width-.18)-.055,side*(width-.18)+.055,marking,.029);
          if((index%3+3)%3!==1)strip(a,b,side*width/3-.045,side*width/3+.045,marking,.028);
        }else if(index%2===0)strip(a,b,side*(width-.24)-.065,side*(width-.24)+.065,marking,.027);
        const salt=side===1?112:111, roll=hash(s.seed,index,salt);
        if(roll<.45){
          const pos=locate(a,side*(width+2.4+hash(s.seed,index,salt+3)*13));
          scenery(pos,r,roll*2,1.6+hash(s.seed,index,19)*4.5,index);
          if(roll<.18 && i>2){
            const far=locate(a,side*(width+16+hash(s.seed,index,salt+1)*38));
            cone(far,0,3+hash(s.seed,index,99)*10,2+hash(s.seed,index,92)*8,rgb(r.hills));
          }
        }
        if(index%4===0){
          const post=locate(a,side*(width+.91));cuboid(post,0,0,0,.12,1.0,.12,rgb('#d5cabd'));
          cuboid(post,0,.75,-.05,.11,.13,.05,rgb(side<0?'#ea745a':'#efa954'));
        }
      }
    }
    if(!menu){
      const check=span.sample(s.nextGate);if(check)checkpoint(check,width,r);
      for(const t of s.traffic){const pos=span.sample(t.z);if(pos)car(locate(pos,t.lane*width*2/3),rgb(paint[t.color]),t.van,false,false);}
    }
    if(!menu||aspect>=.8)car({...player,yaw:player.yaw+heading},rgb(A.cars[s.car].color),false,s.boosting,!menu);
    gl.disable(gl.DEPTH_TEST);gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.disableVertexAttribArray(web.mesh.rgb);
    gl.enableVertexAttribArray(web.sky.p);gl.vertexAttribPointer(web.sky.p,2,gl.FLOAT,false,0,0);
    for(const [k,v] of Object.entries({zenith:r.sky,haze:r.fog,farHill:r.ridge,nearHill:r.hills,plain:r.field,sun:r.flare}))gl.uniform3fv(web.sky[k],rgb(v));
    gl.uniform1f(web.sky.aspect,aspect);
    gl.uniform1f(web.sky.shift,viewHeading*.9);
    gl.uniform1f(web.sky.phase,hash(s.seed,road.region,62)*13);
    gl.uniform1f(web.sky.horizon,.5+Math.sin(pitch)*vy*.5);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,at),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(web.mesh.p);gl.enableVertexAttribArray(web.mesh.rgb);
    gl.vertexAttribPointer(web.mesh.p,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(web.mesh.rgb,3,gl.FLOAT,false,24,12);
    gl.uniform3fv(web.mesh.eye,ey);gl.uniform3fv(web.mesh.fog,rgb(r.fog));
    gl.uniform2f(web.mesh.pitch,Math.cos(pitch),Math.sin(pitch));gl.uniform2f(web.mesh.rot,Math.cos(viewHeading),Math.sin(viewHeading));
    gl.uniform2f(web.mesh.proj,vx,vy);gl.drawArrays(gl.TRIANGLES,0,at/6);
  }
  window.AtlasRenderer={render};
})();
