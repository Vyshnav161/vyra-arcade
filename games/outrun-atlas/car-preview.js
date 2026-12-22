/* Software projection for the 2D compatibility renderer. Cache just the
 * selected car's garage and driving poses, never rebuild on every frame. */
((root,factory)=>{
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./vehicles.js'));
  else root.AtlasPreview=factory(root.AtlasCars);
})(globalThis,Cars=>{
  'use strict';
  const {min,max,floor,ceil,abs,sin,cos,hypot}=Math;
  function project(model,paint,garage,braking=false){
    const {vertices,indices}=Cars.build(model);
    const yaw=garage?.51:0,cs=cos(yaw),sn=sin(yaw);
    const eye=garage?1.78:2.76,distance=garage?6.83:8.64;
    const w=garage?600:312,h=garage?366:263,focal=garage?904:871;
    const points=[],pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h).fill(Infinity);
    for(let i=0;i<vertices.length;i+=Cars.stride){
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
      const d=distance+x*sn+z*cs;
      const xp=w*(garage?.413:.5)+(x*cs-z*sn)*focal/d,yp=(eye-y)*focal/d-(garage?17:model===1?106:121);
      let nx=vertices[i+3],ny=vertices[i+4],nz=vertices[i+5];
      const vx=-distance*sn-x,vy=eye-y,vz=-distance*cs-z;
      let dot=(nx*vx+ny*vy+nz*vz)/hypot(vx,vy,vz);
      if(dot<0){nx=-nx;ny=-ny;nz=-nz;dot=-dot;}
      const light=max(0,-nx*.62+ny*.71-nz*.33);
      const reflect=ny*2*dot-vy/hypot(vx,vy,vz);
      const glint=max(0,2*dot*light-(-vx*.62+vy*.71-vz*.33)/hypot(vx,vy,vz))**55;
      const shine=max(0,min(1,.5+reflect*4));
      const kind=vertices[i+9],color=[0,0,0];
      for(let j=0;j<3;j++){
        const c=vertices[i+6+j],env=.085+(.5+j*.09)*shine;
        let value=c;
        if(kind===1)value=c*paint[j]*(.33+ny*.244+light*.35+shine*.16)+env*(.11+.32*(1-dot)**4)+.72*glint;
        if(kind===2)value=.02+env*(.29+.3*(1-dot)**4);
        if(kind===0||kind===3)value=c*(.75+light*.27+ny*.16)+env*.045;
        if(kind===4)value=c*(.42+env*.8)+glint*.36;
        if(kind===5)value=c+(braking?.31:.11);
        if(kind===6&&braking)value=[1,.24,.1][j];
        color[j]=min(255,max(0,value*255));
      }
      points.push([xp,yp,d,...color,kind]);
    }
    for(let i=0;i<indices.length;i+=3){
      const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
      if(a[6]===7)continue;
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
      if(abs(det)<.0001)continue;
      const x0=max(0,floor(min(a[0],b[0],c[0]))),x1=min(w-1,ceil(max(a[0],b[0],c[0])));
      const y0=max(0,floor(min(a[1],b[1],c[1]))),y1=min(h-1,ceil(max(a[1],b[1],c[1])));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((x-a[0])*cy-(y-a[1])*cx)/det,v=((y-a[1])*bx-(x-a[0])*by)/det;
        if(u<0||v<0||u+v>1)continue;
        const z=a[2]*(1-u-v)+b[2]*u+c[2]*v,p=y*w+x;
        if(depth[p]<z)continue;
        depth[p]=z;
        for(let j=0;j<3;j++)pixels[4*p+j]=a[j+3]*(1-u-v)+b[j+3]*u+c[j+3]*v;
        pixels[4*p+3]=255;
      }
    }
    return {w,h,pixels};
  }
  let cachedModel=-1;
  const frames=new Map();
  function picture(model,paint,garage,braking){
    if(model!==cachedModel){frames.clear();cachedModel=model;}
    const key=garage?0:braking?1:2;
    if(!frames.has(key)){
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      const {w,h,pixels}=project(model,paint,garage,braking);
      c.width=w;c.height=h;
      const frame=ctx.createImageData(w,h);frame.data.set(pixels);ctx.putImageData(frame,0,0);
      frames.set(key,c);
    }
    return frames.get(key);
  }
  return {picture,project};
});
