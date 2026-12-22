/* Landscape chunks are indexed by world distance, independent of the camera. */
((root, factory) => {
  if(typeof module==='object' && module.exports)module.exports=factory(require('./engine.js'));
  else root.AtlasLandscape=factory(root.Atlas);
})(globalThis,A=>{
  'use strict';
  const {clamp,lerp,hash,STEP}=A;
  const colors=new Map();
  function rgb(hex){
    if(!colors.has(hex))colors.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
    return colors.get(hex);
  }
  const shade=(c,amount)=>c.map(x=>clamp(x*amount,0,1));
  const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
  const palette={
    land:['#bc8754','#73874b','#e6eff5','#696e4e','#c17746'],
    stone:['#935e3f','#746958','#798695','#665654','#b15c35'],
    edge:['#c69d74','#988976','#cad2d4','#666162','#c59772'],
    fog:['#e1aa7b','#a7c1ce','#bdd1e5','#aa9196','#e9bc96'],
    tar:['#494545','#44484b','#606875','#35384b','#4b494a'],
    light:['#ffd19c','#f2f6ef','#fff6e9','#dbcfe3','#ffe8cf']
  };
  function tone(key,weather){
    const q=palette[key];
    return mix(rgb(q[weather.from]),rgb(q[weather.to]),weather.t);
  }
  const atlas=[[14,1,463,591],[566,1,391,590],[1025,1,507,588],
    [0,608,502,394],[512,693,500,301],[1028,709,507,285]];
  const horizons=typeof Image==='undefined'?null:new Image();
  const vegetation=typeof Image==='undefined'?null:new Image();
  if(horizons){horizons.src='./horizons.webp';vegetation.src='./vegetation.webp';}
  const offsets=[0,1,2.5,4.5,7,11,17,25,37,55,80,118,171];
  function bank(seed,z,side,weather,mode){
    const ground=tone('land',weather),rock=tone('stone',weather),edge=tone('edge',weather);
    const heights=offsets.map(d=>A.terrain(seed,z,side,d,weather));
    const colors=offsets.map((d,i)=>{
      const j=Math.max(0,i-1),k=Math.min(offsets.length-1,i+1);
      const slope=(heights[k]-heights[j])/(offsets[k]-offsets[j]);
      const along=(A.terrain(seed,z+5,side,d,weather)-A.terrain(seed,z-5,side,d,weather))*.1;
      const sun=clamp((.74-.41*side*slope-.3*along)/Math.hypot(1,slope,along),0,1);
      const base=mix(ground,rock,A.mix(0,1,(Math.abs(slope)-.24)*2.5));
      const gravel=mix(edge,base,A.mix(0,1,(d-.85)*.9));
      return shade(gravel,.42+sun*.76+hash(seed,z/STEP,side*(100+i))*.075);
    });
    const idx=z/STEP, props=[];
    const random=n=>hash(seed,idx,side*(218+n));
    const region=random(1)<weather.t?weather.to:weather.from;
    // Plant at the interpolated surface of this cross-section, including on cliffs.
    function add(d,asset,h,salt){
      const j=offsets.findIndex(x=>x>d),i=j-1;
      const u=(d-offsets[i])/(offsets[j]-offsets[i]);
      const y=lerp(heights[i],heights[j],u);
      const w=h*atlas[asset][2]/atlas[asset][3];
      props.push({d,y,w,h,asset,flip:random(salt)>.5,shade:.76+.36*random(salt+1)});
    }
    const cliff=region===3&&side===1;
    if(!cliff){
      const trees=region===1||region===2||region===3;
      for(let j=0;j<4;j++){
        const d=4.2+j*j*4+random(9+j)*(3+j*4);
        if(trees && random(15+j)<[.45,.7,.84,.96][j]*(region===1?1:region===2?.74:.53)){
          add(d,region-1,(region===3?4:6)+random(24+j)*(7+j*2),31+j*2);
        }else if(random(19+j)<(trees?.20:.43)){
          add(d,region===4||region===0?4:5,.45+random(44+j)*(1.55+j*1.3),52+j*2);
        }
      }
      if(region!==2 && random(62)<.88)add(3.45+random(63)*4,3,.44+random(64)*.91,66);
    }
    return {heights,colors,props,rail:A.rail(seed,z,side,mode)};
  }
  function createCache(){
    let key='',chunks=new Map();
    return (s,index)=>{
      const id=s.seed+'-'+s.mode;
      if(id!==key){chunks.clear();key=id;}
      if(chunks.has(index))return chunks.get(index);
      const z=index*STEP,weather=A.climate(s.seed,z);
      const sample={z,road:A.road(s.seed,z,s.mode),weather,
        turn:A.road(s.seed,z+STEP*.5,s.mode).curve*STEP,
        left:bank(s.seed,z,-1,weather,s.mode),right:bank(s.seed,z,1,weather,s.mode),
        color:s.mode==='rally'?mix(rgb('#886347'),tone('edge',weather),.42):tone('tar',weather)};
      if(chunks.size>=108)chunks.delete(chunks.keys().next().value);
      chunks.set(index,sample);
      return sample;
    };
  }
  return {rgb,mix,shade,tone,atlas,horizons,vegetation,offsets,createCache};
});
