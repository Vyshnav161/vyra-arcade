/* WebGL 1. Positions stay relative to the current road tangent, even on long runs. */
(()=>{
  'use strict';
  const A=window.Atlas,L=window.AtlasLandscape,{clamp,lerp,STEP}=A;
  const {rgb,mix,shade,tone,atlas,offsets}=L,chunk=L.createCache();
  const canvas=document.getElementById('world'), app=document.getElementById('app');
  const fallback=window.AtlasRenderer,scene=document.createElement('canvas');
  scene.id=canvas.id;scene.setAttribute('aria-hidden','true');
  const gl=scene.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl){app.dataset.graphics='compatibility';return;}
  function shader(v,f,attributes,uniforms){
    const program=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const result={program};
    for(const k of attributes.split(' '))result[k]=gl.getAttribLocation(program,k);
    for(const k of uniforms.split(' '))result[k]=gl.getUniformLocation(program,k);
    return result;
  }
  const atmosphere=`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D views;
    uniform vec3 climate;
    vec3 viewAt(vec2 pos){
      vec2 uv=vec2(clamp(pos.x,.001,.999),(.014+.971*clamp(pos.y,0.,1.))*.2);
      vec3 a=texture2D(views,uv+vec2(0.,climate.x*.2)).rgb;
      vec3 b=texture2D(views,uv+vec2(0.,climate.y*.2)).rgb;
      return mix(a,b,climate.z);
    }`;
  let sky,mesh,car;
  try{
    sky=shader(
      'attribute vec2 p;varying mediump vec2 st;void main(){st=p*.5+.5;gl_Position=vec4(p,0.,1.);}',
      atmosphere+`
      varying mediump vec2 st;
      uniform vec4 framing;
      uniform float coast;
      uniform vec3 fog;
      void main(){
        vec2 uv=vec2(.5+(st.x-.5)*framing.x+framing.y,1.+(framing.z-st.y)*framing.w);
        vec3 c=viewAt(uv);
        // Continue the waterline down past the edge of the distant panorama.
        vec3 water=viewAt(vec2(uv.x,.972+.023*sin(uv.y*156.+sin(uv.x*51.))));
        vec3 below=mix(fog,water,coast);
        c=mix(c,below,smoothstep(.95,1.015,uv.y));
        gl_FragColor=vec4(c,1.);
      }`,'p','views climate fog framing coast');
    mesh=shader(
      `attribute vec3 p,rgb,tex;
      varying mediump vec3 ink;
      varying mediump float dist;
      varying highp vec3 coord;
      uniform vec3 eye;
      uniform vec2 rot,pitch,proj,pan;
      void main(){
        vec3 q=p-eye;
        float lateral=q.x*rot.x-q.z*rot.y;
        float forward=q.x*rot.y+q.z*rot.x;
        float y=q.y*pitch.x+forward*pitch.y;
        float z=forward*pitch.x-q.y*pitch.y;
        ink=rgb;dist=z;coord=tex;
        gl_Position=vec4(vec2(lateral,y)*proj+pan*z,z*1.0006-.6401,z);
      }`,
      atmosphere+`
      varying mediump vec3 ink;
      varying mediump float dist;
      varying highp vec3 coord;
      uniform sampler2D plants,grain;
      uniform vec3 fog;
      uniform vec2 wet;
      uniform float lane;
      void main(){
        vec3 c=ink;
        vec2 uv=coord.xy;
        float material=coord.z;
        float alpha=1.;
        if(material>.5 && material<3.5){
          vec3 noise=texture2D(grain,uv/12.).rgb-.5;
          vec3 variation=texture2D(grain,uv/60.).rgb-.5;
          if(material<1.5){
            c*=1.+.45*noise.r+.36*noise.g+.32*variation.b+.21*variation.g;
          }else{
            float gravel=step(2.5,material);
            float x=abs(fract(uv.x/lane+.5)-.5)*lane;
            float wheel=1.-smoothstep(.08,.56,abs(x-.79)+noise.g*.046);
            float rut=texture2D(grain,uv*vec2(.25,.0208333333)).g-.5;
            c*=1.+(.52+.36*gravel)*noise.r+.15*noise.g+variation.b*.145+rut*.21-wheel*(.135+.09*gravel);
            float damp=wet.x*clamp(.53+variation.b*.8-wheel*.21+noise.g*.18,.05,.81);
            vec3 reflected=viewAt(vec2(.51+uv.x*.052+noise.g*.025,.42+smoothstep(2.,49.,dist)*.54+variation.g*.055));
            c=mix(c,reflected,damp);
            float snow=wet.y*smoothstep(.92,1.7,x+.58*variation.b+.25*noise.g);
            c=mix(c,vec3(.79,.84,.9)+noise.r*.22,snow*.81);
            c=mix(c,fog,(.05+.07*wet.x)*smoothstep(5.,80.,dist));
          }
        }else if(material<4.5 && material>3.5){
          vec4 leaf=texture2D(plants,uv);
          if(leaf.a<.43)discard;
          c*=leaf.rgb;
        }else if(material>4.5 && material<5.5){
          alpha=(1.-smoothstep(.42,1.,length(uv)))*.72;
        }else if(material>7.5){
          c*=.96+(texture2D(grain,uv/12.).r-.5)*.34;
        }
        float haze=smoothstep(35.,710.-wet.x*160.,dist);
        if(material>.5 && material<1.5){
          float edge=smoothstep(65.,176.,abs(uv.x));
          haze=mix(haze,1.,edge*(1.-wet.x));
          // Sea recedes into the same horizon as the backdrop.
          if(wet.x>0. && uv.x>19.){
            vec2 ripple=texture2D(grain,uv*vec2(.051,.008333333)).gb-.5;
            vec3 sea=viewAt(vec2(.72+ripple.y*.09,.977+ripple.x*.032));
            c=mix(c,sea,wet.x*smoothstep(19.,33.,uv.x));
          }
        }
        gl_FragColor=vec4(mix(c,fog,haze),alpha);
      }`,'p rgb tex','views climate eye rot pitch proj pan fog plants grain wet lane');
    car=shader(
      `attribute vec3 position,normal;
      attribute vec4 surface,hub;
      uniform vec3 eye,origin;
      uniform vec2 rot,pitch,proj,pan,orientation,spin,steering;
      uniform vec4 suspension;
      uniform float flare;
      varying mediump vec3 norm,toEye;
      varying mediump vec4 layer;
      varying mediump float dist;
      vec2 turn(vec2 a,vec2 t){return vec2(a.x*t.x+a.y*t.y,a.y*t.x-a.x*t.y);}
      void main(){
        vec3 p=position,n=normal;
        if(hub.w>.5){
          p-=hub.xyz;
          if(hub.w<1.5){
            p.yz=turn(p.yz,spin);
            n.yz=turn(n.yz,spin);
          }
          if(hub.z>0.){
            p.xz=turn(p.xz,steering);n.xz=turn(n.xz,steering);
          }
          p+=hub.xyz;
        }else{
          p.y+=suspension.w+p.x*suspension.x+p.z*suspension.y;
          n.xz-=n.y*suspension.xy;
        }
        if(surface.w>6.5 && surface.w<7.5)p.z+=flare*max(0.,-p.z-2.3);
        p.y+=p.z*suspension.z;
        n.z-=n.y*suspension.z;
        p.xz=turn(p.xz,orientation);n.xz=turn(n.xz,orientation);
        vec3 q=p+origin-eye;
        norm=n;toEye=-q;layer=surface;
        vec2 flatPos=turn(q.xz,vec2(rot.x,-rot.y));
        vec2 yz=turn(vec2(q.y,flatPos.y),pitch);
        dist=yz.y;
        gl_Position=vec4(vec2(flatPos.x,yz.x)*proj+pan*dist,dist*1.0006-.6401,dist);
      }`,
      atmosphere+`
      varying mediump vec3 norm,toEye;
      varying mediump vec4 layer;
      varying mediump float dist;
      uniform vec3 paint,light,fog;
      uniform vec4 signals;
      uniform float bearing;
      // Sample the same distant environment as the road, with a ground
      // hemisphere and a sharper grazing reflection for glass and clearcoat.
      vec3 environment(vec3 r){
        float a=.43*r.x+.31*r.z+bearing;
        vec2 uv=vec2(.5+.483*sin(3.14*a),.94-r.y*1.22);
        vec3 sky=viewAt(uv);
        float h=smoothstep(-.12,.09,r.y);
        vec3 ground=mix(vec3(.057,.063,.083),fog*.33,smoothstep(-.65,.02,r.y));
        return mix(ground,sky,h);
      }
      void main(){
        vec3 v=normalize(toEye),n=normalize(norm);
        if(dot(n,v)<0.)n=-n;
        vec3 r=reflect(-v,n);
        vec3 sun=normalize(vec3(-.63,.73,-.32));
        vec3 env=environment(r);
        float sky=.5+.5*n.y;
        float diffuse=max(0.,dot(n,sun));
        float fresnel=pow(1.-clamp(dot(v,n),0.,1.),4.);
        float gloss=max(0.,dot(r,sun));
        float spec=pow(gloss,95.);
        float material=layer.w;
        vec3 c=layer.rgb;
        if(material<.5){
          c*=.57+.42*sky+.29*diffuse;
          c+=env*(.055+.102*fresnel);
        }else if(material<1.5){
          vec3 hue=paint*paint*.57+paint*.43;
          float intensity=.22+.48*sky+.35*diffuse;
          vec3 pigment=hue*layer.rgb*intensity*mix(vec3(1.),light,.69);
          float shine=.11+signals.z*.095+.37*fresnel;
          vec3 rim=light*(.13*pow(gloss,9.)+.79*spec);
          float flank=smoothstep(-.16,.12,r.y);
          c=pigment*(.76+.22*flank)+env*shine+rim;
          c+=env*hue*(.17+.12*pow(gloss,4.));
        }else if(material<2.5){
          c=c*.6+env*(.31+.52*fresnel)+spec*light*.78;
        }else if(material<3.5){
          c*=.57+.32*diffuse+.25*sky;
        }else if(material<4.5){
          c*=.3+.22*diffuse+env*.79;
          c+=light*spec*.51;
        }else if(material<5.5){
          c+=vec3(.12,.16,.108)*(.46+signals.x*2.6);
        }else if(material<6.5){
          c=mix(c,vec3(1.,.244,.115),signals.x);
        }else if(material<7.5){
          if(signals.y<.5)discard;
          c=mix(c,vec3(.83,.95,1.),abs(n.z));
        }
        gl_FragColor=vec4(mix(c,fog,smoothstep(35.,710.-signals.z*160.,dist)),1.);
      }`,'position normal surface hub','views climate eye rot pitch proj pan fog origin orientation spin steering suspension paint light signals bearing flare');
  }catch(e){
    console.warn('3D renderer unavailable',e);app.dataset.graphics='compatibility';return;
  }
  app.dataset.graphics='webgl';canvas.replaceWith(scene);
  scene.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    if(scene.isConnected){
      scene.replaceWith(canvas);window.AtlasRenderer=fallback;app.dataset.graphics='compatibility';
      window.dispatchEvent(new Event('resize'));
    }
  });
  function texture(unit,image){
    const tex=gl.createTexture();
    function bind(){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);}
    bind();
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(image){
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([157,182,206,0]));
      const upload=()=>{bind();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);};
      if(image.naturalWidth)upload();else image.addEventListener('load',upload,{once:true});
    }else{
      // Three octaves of tileable aggregate for asphalt, gravel and rock.
      const n=512,data=new Uint8Array(n*n*4);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const idx=(j*n+i)*4;
        for(let k=0;k<3;k++){
          const scale=[1,8,64][k],m=n/scale,x=Math.floor(i/scale),y=Math.floor(j/scale);
          const value=(u,v)=>A.hash(103+k,(u%m)+m*(v%m));
          const row=v=>A.mix(value(x,v),value(x+1,v),(i%scale)/scale);
          data[idx+k]=255*A.mix(row(y),row(y+1),(j%scale)/scale);
        }
        data[idx+3]=255;
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    }
  }
  texture(0,L.horizons);texture(1,L.vegetation);texture(2,null);
  const skyBuffer=gl.createBuffer(),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  let data=new Float32Array(9*66000),at=0;
  function vertex(p,color,material=0){
    if(at>=data.length){const next=new Float32Array(data.length*2);next.set(data);data=next;}
    data[at++]=p[0];data[at++]=p[1];data[at++]=p[2];
    data[at++]=color[0];data[at++]=color[1];data[at++]=color[2];
    data[at++]=p[3]??0;data[at++]=p[4]??0;data[at++]=material;
  }
  function tri(a,b,c,color,m){vertex(a,color,m);vertex(b,color,m);vertex(c,color,m);}
  function quad(a,b,c,d,color,m){tri(a,b,c,color,m);tri(a,c,d,color,m);}
  function face(a,b,c,d,ca,cb,cc,cd,m){
    vertex(a,ca,m);vertex(b,cb,m);vertex(c,cc,m);
    vertex(a,ca,m);vertex(c,cc,m);vertex(d,cd,m);
  }
  function locate(a,x){
    return {...a,x:a.x+Math.cos(a.yaw)*x,z:a.z-Math.sin(a.yaw)*x};
  }
  function point(a,x,y=0,z=0){
    return [a.x+a.cos*x+a.sin*z,a.y+y,a.z-a.sin*x+a.cos*z,x,a.uv+z];
  }
  function strip(a,b,x1,x2,y,ca,cb,m){
    face(point(a,x1,y),point(a,x2,y),point(b,x2,y),point(b,x1,y),ca,ca,cb,cb,m);
  }
  function roadSection(a,b,width,rally){
    strip(a,b,-width,width,0,a.chunk.color,b.chunk.color,rally?3:2);
    const white=rgb('#f5eee0');
    for(const side of [-1,1]){
      const edge=width*side;
      const key=side<0?'left':'right',u=a.chunk[key],v=b.chunk[key];
      let pa=point(a,edge),pb=point(b,edge);
      for(let j=1;j<offsets.length;j++){
        const d=side*(width+offsets[j]);
        const qa=point(a,d,u.heights[j]),qb=point(b,d,v.heights[j]);
        face(pa,qa,qb,pb,u.colors[j-1],u.colors[j],v.colors[j],v.colors[j-1],1);
        pa=qa;pb=qb;
      }
      if(!rally){
        const line=edge-side*.29, lane=edge/3, end=between(a,b,.355);
        strip(a,b,line-.081,line+.081,.017,white,white,8);
        strip(a,end,lane-.083,lane+.083,.018,white,white,8);
      }
      if(u.rail){
        const x=side*(width+1.95);
        for(const [lo,hi,c] of [[.46,.57,'#616674'],[.57,.69,'#abb3bb'],[.69,.76,'#e2e3e1']]){
          quad(point(a,x,lo),point(b,x,lo),point(b,x,hi),point(a,x,hi),rgb(c));
        }
        for(const t of [0,.5]){
          const post=between(a,b,t);
          quad(point(post,x-.08,-.1),point(post,x+.08,-.1),point(post,x+.08,.78),point(post,x-.08,.78),rgb('#63636b'));
        }
      }
      if(a.index%3===0){
        const x=side*(width+(u.rail?1.82:3.35));
        const post=(y,h,c,w=.092)=>quad(point(a,x-w,y),point(a,x+w,y),point(a,x+w,h),point(a,x-w,h),rgb(c));
        post(-.1,1.04,'#edece1');post(.61,.95,'#23222a');post(.69,.85,side<0?'#ff6c38':'#ffd570',.065);
        if(a.chunk.turn*side<-.014){
          const x=side*(width+2.4);
          const p=(u,v,z=0)=>point(a,x+u*side,v,z);
          quad(p(-.05,-.12),p(.05,-.12),p(.05,2),p(-.05,2),rgb('#636469'));
          quad(p(-.54,1.19),p(.54,1.19),p(.54,2.38),p(-.54,2.38),rgb('#ffc233'));
          for(const y of [1.22,2.35])quad(p(-.43,1.79,-.018),p(.08,1.79,-.018),p(.52,y,-.018),p(.01,y,-.018),rgb('#1b1c22'));
        }
      }
    }
  }
  function shadow(a,x,y,w,h){
    const p=(u,v)=>[a.x+x+w*u,a.y+y+v*h*a.grade,a.z+h*v,u,v];
    quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),rgb('#110f17'),5);
  }
  function plants(a,width,shadows){
    for(const side of [-1,1]){
      const bank=side<0?a.chunk.left:a.chunk.right;
      for(const plant of bank.props){
        const {w,h,asset,flip}=plant;
        if(a.z>135 && h<1.8)continue;
        const pos=locate(a,(width+plant.d)*side);
        if(pos.z< -7 || pos.z>555)continue;
        if(shadows){if(pos.z<95)shadow(pos,-w*.18,plant.y+.09,w*.73,.48+w*.23);continue;}
        const [x,y,u,v]=atlas[asset];
        const p=(i,j)=>[pos.x+(i-.5)*w,pos.y+plant.y+h*(j-.039),pos.z,(x+u*(flip?1-i:i))/1536,(y+(1-j)*v)/1024];
        quad(p(0,0),p(1,0),p(1,1),p(0,1),shade(a.light,plant.shade),4);
      }
    }
  }
  function checkpoint(a,width){
    const steel=rgb('#272b31'),amber=rgb('#ffc250');
    for(const side of [-1,1]){
      const x=side*(width+3.39);
      quad(point(a,x-.14,-.1),point(a,x+.14,-.1),point(a,x+.14,5.9),point(a,x-.14,5.9),steel);
    }
    const w=width+3.55;
    quad(point(a,-w,4.8),point(a,w,4.8),point(a,w,6),point(a,-w,6),amber);
    for(let i=-12;i<12;i++){
      const x=i*w/12, r=x+w/12,y=4.88+.51*(i&1);
      quad(point(a,x,y,-.03),point(a,r,y,-.03),point(a,r,y+.51,-.03),point(a,x,y+.51,-.03),steel);
    }
  }
  function between(a,b,t){
    const yaw=lerp(a.yaw,b.yaw,t);
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),yaw,
      cos:Math.cos(yaw),sin:Math.sin(yaw),uv:lerp(a.uv,b.uv,t),grade:(b.y-a.y)/STEP};
  }
  function path(s){
    const base=Math.floor(s.z/STEP),frac=s.z/STEP-base;
    const rows=[];
    for(let i=-2;i<=65;i++){
      const index=base+i,q=chunk(s,index);
      rows.push({index,chunk:q,y:q.road.height,uv:(base%240+i)*STEP,light:tone('light',q.weather)});
    }
    const a=rows[2], b=rows[3], height=lerp(a.y,b.y,frac);
    a.yaw=-a.chunk.turn*frac;
    a.x=-Math.sin(a.yaw+a.chunk.turn/2)*frac*STEP;
    a.z=-Math.cos(a.yaw+a.chunk.turn/2)*frac*STEP;
    for(let i=0;i<rows.length;i++){
      const j=i===0?1:i===1?0:i,r=rows[j];
      if(j!==2){
        const dir=j<2?-1:1,prev=rows[j-dir],turn=(dir===1?prev:r).chunk.turn*dir;
        r.yaw=prev.yaw+turn;
        r.x=prev.x+Math.sin(prev.yaw+turn*.5)*dir*STEP;
        r.z=prev.z+Math.cos(prev.yaw+turn*.5)*dir*STEP;
      }
      r.cos=Math.cos(r.yaw);r.sin=Math.sin(r.yaw);r.y-=height;
    }
    for(let j=0;j<rows.length-1;j++)rows[j].grade=(rows[j+1].y-rows[j].y)/STEP;
    return {rows,sample(z){
      const t=z/STEP-base+2,index=Math.floor(t);
      if(index<0||index>=rows.length-1)return null;
      return between(rows[index],rows[index+1],t-index);
    }};
  }
  // Static vertex and element buffers are shared by traffic of the same type.
  const meshes=new Map();
  function getCar(model,lod){
    const key=model*3+lod;
    if(!meshes.has(key)){
      const {vertices,indices,radius}=window.AtlasCars.build(model,lod);
      const v=gl.createBuffer(),i=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      meshes.set(key,{v,i,count:indices.length,radius});
    }
    return meshes.get(key);
  }
  function drawVehicle(vehicle,s,menu,rain){
    const {pose,model,color,player}=vehicle;
    const obj=getCar(model,player?0:pose.z<44?1:2);
    gl.bindBuffer(gl.ARRAY_BUFFER,obj.v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,obj.i);
    for(const [loc,n,start] of [[car.position,3,0],[car.normal,3,3],[car.surface,4,6],[car.hub,4,10]]){
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,n,gl.FLOAT,false,window.AtlasCars.stride*4,start*4);
    }
    const wheel=-vehicle.travel/obj.radius,steer=player?s.heading*.86:0;
    const nod=player?clamp(s.accel*.00155,-.026,.021):0;
    const roll=player?clamp(s.lean*.093,-.038,.038):0;
    const bounce=player&&!menu?(s.offroad?.013:s.mode==='rally'?.008:.002)*Math.sin(s.z*1.21)*Math.min(1,s.v/20):0;
    gl.uniform3fv(car.paint,color);
    gl.uniform3f(car.origin,pose.x,pose.y,pose.z);
    gl.uniform2f(car.orientation,Math.cos(pose.yaw),Math.sin(pose.yaw));
    gl.uniform2f(car.spin,Math.cos(wheel),Math.sin(wheel));
    gl.uniform2f(car.steering,Math.cos(steer),Math.sin(steer));
    gl.uniform4f(car.suspension,roll,nod,pose.grade,bounce);
    gl.uniform4f(car.signals,player&&s.braking?1:0,player&&s.boosting?1:0,rain,0);
    gl.uniform1f(car.flare,Math.sin(s.time*87)*.27);
    gl.drawElements(gl.TRIANGLES,obj.count,gl.UNSIGNED_SHORT,0);
  }
  const trafficPaint=['#cb4f31','#4883b2','#c6cad1','#708865','#665781','#f5efe4'];
  function render(s,input,menu=false){
    if(!scene.isConnected){fallback.render(s,input,menu);return;}
    const ratio=Math.min(window.devicePixelRatio||1,1.65);
    const w=Math.max(1,Math.round(scene.clientWidth*ratio)),h=Math.max(1,Math.round(scene.clientHeight*ratio));
    if(scene.width!==w||scene.height!==h){scene.width=w;scene.height=h;gl.viewport(0,0,w,h);}
    const aspect=w/h,small=scene.clientWidth<=720;
    const route=path(s),rows=route.rows,position=route.sample(s.z),width=rows[2].chunk.road.width;
    const weather=A.climate(s.seed,s.z),fog=tone('fog',weather),light=tone('light',weather);
    const player=locate(position,s.x);
    player.yaw+=s.heading;player.grade=A.grade(s.seed,s.z,s.mode);player.y-=Math.max(0,Math.abs(s.x)-width)*.035;
    const speed=clamp(s.v/85,0,1);
    const yaw=menu?.51:s.heading*.26+rows[2].chunk.turn*.68;
    const vy=menu?Math.min(aspect*(small?1.38:1.24),2.26):Math.min(1.94-speed*.23,aspect*2.7);
    const vx=vy/aspect;
    const pan=menu?(small?.045:clamp(502/scene.clientWidth,.30,.475)):0;
    const vertical=menu?0:-.067*clamp((.78-aspect)/.32,0,1);
    const cameraSlope=player.grade;
    const pitch=(menu?.069:.104)-Math.atan(cameraSlope)*.86;
    const setback=menu?(small?6.55:6.83):8.64;
    const bounce=menu?0:(s.offroad?.035:s.mode==='rally'?.016:.004)*Math.sin(s.z*1.13)*speed;
    const eye=[player.x-Math.sin(yaw)*setback,player.y+(menu?1.78:2.76)+bounce-
      cameraSlope*setback,player.z-Math.cos(yaw)*setback];
    const exposure=(shader)=>{
      gl.useProgram(shader.program);gl.uniform1i(shader.views,0);
      gl.uniform3f(shader.climate,weather.from,weather.to,weather.t);gl.uniform3fv(shader.fog,fog);
    };
    at=0;
    for(let j=0;j<rows.length-1;j++)roadSection(rows[j],rows[j+1],width,s.mode==='rally');
    const vehicles=[{pose:player,color:rgb(A.cars[s.car].color),model:s.car,travel:s.z,player:true}];
    if(!menu)for(const t of s.traffic){
      const pos=route.sample(t.z);
      if(!pos||t.z<s.z-3.25||t.z>s.z+520)continue;
      vehicles.push({pose:locate(pos,t.lane*width*2/3),color:rgb(trafficPaint[t.color]),model:t.van?4:3,travel:t.z,player:false});
    }
    const shadowStart=at/9;
    for(let j=1;j<13;j++)plants(rows[j],width,true);
    for(const v of vehicles){
      shadow(v.pose,-.18,.069,2.1,3.81);
      if(v.pose.z<45)shadow(v.pose,0,.079,1.53,3.16);
    }
    const shadowEnd=at/9;
    for(let j=1;j<50;j++)plants(rows[j],width,false);
    if(!menu){
      const gate=route.sample(s.nextGate);
      if(gate)checkpoint(gate,width);
    }
    gl.disable(gl.DEPTH_TEST);
    exposure(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);
    for(const loc of [mesh.p,mesh.rgb,mesh.tex])gl.disableVertexAttribArray(loc);
    gl.enableVertexAttribArray(sky.p);gl.vertexAttribPointer(sky.p,2,gl.FLOAT,false,0,0);
    const span=clamp(aspect*.5,.275,.97);
    const shift=(menu?.42:1)*yaw*.34+Math.sin(s.bearing||0)*.069;
    gl.uniform1f(sky.coast,weather.rain);
    gl.uniform4f(sky.framing,span,clamp(shift,-(1-span)*.49,(1-span)*.49),.5+(Math.tan(pitch)*vy+vertical)*.5,
      Math.min(2.5,4*span/aspect));
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    exposure(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,at),gl.DYNAMIC_DRAW);
    for(const [i,loc] of [mesh.p,mesh.rgb,mesh.tex].entries()){
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,12*i);
    }
    gl.uniform1i(mesh.plants,1);gl.uniform1i(mesh.grain,2);
    gl.uniform2f(mesh.wet,weather.rain,weather.snow);gl.uniform1f(mesh.lane,width*2/3);
    gl.uniform3fv(mesh.eye,eye);gl.uniform2f(mesh.pan,pan,vertical);
    gl.uniform2f(mesh.pitch,Math.cos(pitch),Math.sin(pitch));
    gl.uniform2f(mesh.rot,Math.cos(yaw),Math.sin(yaw));gl.uniform2f(mesh.proj,vx,vy);
    gl.drawArrays(gl.TRIANGLES,0,shadowStart);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,shadowStart,shadowEnd-shadowStart);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,shadowEnd,at/9-shadowEnd);
    for(const loc of [mesh.p,mesh.rgb,mesh.tex])gl.disableVertexAttribArray(loc);
    exposure(car);
    gl.uniform3fv(car.eye,eye);gl.uniform3fv(car.light,light);
    gl.uniform2f(car.pitch,Math.cos(pitch),Math.sin(pitch));
    gl.uniform2f(car.rot,Math.cos(yaw),Math.sin(yaw));
    gl.uniform2f(car.proj,vx,vy);gl.uniform2f(car.pan,pan,vertical);
    gl.uniform1f(car.bearing,Math.sin(s.bearing||0)*.22);
    for(const v of vehicles)drawVehicle(v,s,menu,weather.rain);
    for(const loc of [car.position,car.normal,car.surface,car.hub])gl.disableVertexAttribArray(loc);
  }
  window.AtlasRenderer={render};
})();
