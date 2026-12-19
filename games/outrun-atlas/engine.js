/* Outrun Atlas: deterministic road and driving rules, independent of the browser. */
((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Atlas = factory();
})(globalThis, () => {
  'use strict';
  const STEP = 12, SECTOR = 1800, LANES = 3;
  const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
  const lerp = (a,b,t) => a+(b-a)*t;
  const smooth = t => t*t*(3-2*t);
  const mix = (a,b,t) => lerp(a,b,smooth(clamp(t,0,1)));
  function hash(seed, i, salt=0) {
    let x = (seed ^ Math.imul(i|0, 0x9e3779b1) ^ Math.imul(salt|0, 0x85ebca6b))|0;
    x = Math.imul(x^(x>>>16), 0x21f0aaad); x = Math.imul(x^(x>>>15), 0x735a2d97);
    return ((x^(x>>>15))>>>0)/4294967296;
  }
  function seedOf(s){
    let n = 2166136261;
    for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    return n>>>0;
  }
  const regions = [
    {name:'Sunscar Basin', surface:'Dry', sky:'#62537b', fog:'#f9ad81', ridge:'#513447', hills:'#a65a55', verge:'#916451', field:'#724637', stripe:'#f8ca87', flare:'#ffd6a4'},
    {name:'Cedar Divide', surface:'Cool', sky:'#26395e', fog:'#91afb1', ridge:'#253d50', hills:'#3d5e62', verge:'#466b60', field:'#304f45', stripe:'#e0e8af', flare:'#d1f5d4'},
    {name:'Frostline Pass', surface:'Snow', sky:'#424e78', fog:'#caccdf', ridge:'#4f5474', hills:'#788da9', verge:'#94b1c4', field:'#718ea6', stripe:'#f1ecbd', flare:'#eef3ff'},
    {name:'Afterglow Coast', surface:'Rain', sky:'#242540', fog:'#bc6997', ridge:'#383052', hills:'#574861', verge:'#55516a', field:'#373647', stripe:'#f8afcd', flare:'#ffc0da'},
    {name:'Copper Mesa', surface:'Dry', sky:'#55415c', fog:'#ff9e62', ridge:'#6e4048', hills:'#a96a5c', verge:'#ac7757', field:'#895548', stripe:'#fff0b4', flare:'#ffde91'}
  ];
  const cars = [
    {name:'Kestrel RS',tag:'BALANCED',color:'#ffd466',max:65,acc:14,grip:1.04,boost:19},
    {name:'Gravel Fox',tag:'RALLY GRIP',color:'#78ffcc',max:59,acc:15,grip:1.28,boost:17},
    {name:'Nightline GT',tag:'TOP SPEED',color:'#ffa1c9',max:73,acc:12,grip:.92,boost:22}
  ];
  const modes = {
    highway:{name:'Highway Rush',traffic:1,timed:false,damage:true},
    rally:{name:'Checkpoint Rally',traffic:.38,timed:true,damage:true},
    free:{name:'Free Drive',traffic:.53,timed:false,damage:false}
  };
  function regionIndex(seed, s) {
    const n=Math.max(0,Math.floor(s/SECTOR)), group=Math.floor(n/regions.length), slot=n%regions.length;
    // Permute each block of five; prevent identical neighboring regions at block boundaries.
    const initial=Math.floor(hash(seed,0,80)*5), stride=[1,2,3,4][Math.floor(hash(seed,0,81)*4)];
    return (initial+stride*slot+group*(stride+5))%5;
  }
  function wave(seed,z,size,salt){
    const p=z/size, i=Math.floor(p);
    return mix(hash(seed,i,salt)*2-1,hash(seed,i+1,salt)*2-1,p-i);
  }
  function road(seed,z,mode='highway'){
    const t=Math.max(0,z), ramp=smooth(clamp((t-100)/360,0,1));
    const wild=mode==='rally'?1.33:1;
    const steer=(wave(seed,t,205,4)*.0017+wave(seed,t,91,6)*.00068)*wild*ramp;
    const hills=(wave(seed,t,360,9)*18+wave(seed,t,135,16)*7)*wild*ramp;
    const ri=regionIndex(seed,t);
    return {curve:steer,height:hills,region:ri,width:mode==='rally'?5.85:7.1,segment:Math.floor(t/STEP)};
  }
  function create(seed,mode='highway',car=0){
    mode=modes[mode]?mode:'highway'; car=cars[car]?car:0;
    return {seed:seed>>>0,mode,car,z:0,x:0,v:0,heading:0,time:0,points:0,health:100,nitro:68,
      remaining:modes[mode].timed?30:Infinity,nextGate:750,gates:0,passed:0,combo:0,comboTime:0,
      overtakes:0,near:0,hit:0,boosting:false,traffic:[],nextSpawn:150,spawnId:0,ended:null,notice:null,noticeTime:0};
  }
  function notice(s,text,sec=2){s.notice=text;s.noticeTime=sec;}
  function spawn(s){
    const i=s.spawnId++, mode=modes[s.mode], chance=hash(s.seed,i,31);
    if(chance<=mode.traffic){
      let lane=Math.floor(hash(s.seed,i,23)*LANES)-1;
      const v=14+hash(s.seed,i,24)*23;
      const at=s.nextSpawn+45;
      if(s.traffic.some(t=>t.lane===lane && Math.abs(t.z-at)<50)) lane=lane===1?-1:lane+1;
      if(!s.traffic.some(t=>t.lane===lane && Math.abs(t.z-at)<50)){
        s.traffic.push({id:i,lane,z:at,v,color:Math.floor(hash(s.seed,i,25)*6),van:hash(s.seed,i,26)<.23,passed:false,contact:false});
      }
    }
    s.nextSpawn+=51+hash(s.seed,i,30)*(s.mode==='highway'?45:75);
  }
  function step(s,input,dt){
    if(s.ended)return s;
    dt=clamp(dt,0,.05);
    const cfg=modes[s.mode], car=cars[s.car], route=road(s.seed,s.z,s.mode);
    const terrain=regions[route.region].surface;
    const wet=terrain==='Rain'?.83:terrain==='Snow'?.73:1;
    const off=Math.abs(s.x)>route.width-.75, boost=!!input.boost && s.nitro>1 && s.v>6 && !input.brake;
    s.boosting=boost;
    while(s.nextSpawn<s.z+440)spawn(s);
    const oldZ=s.z;
    const target=(input.throttle?1:0);
    const brake=input.brake?1:0;
    const turn=clamp(Number(input.steer)||0,-1,1);
    const drag=.62+1.9*(s.v/car.max)**2+(off?5+(Math.abs(s.x)-route.width)*.03:0);
    s.v=clamp(s.v+(target*car.acc*(1-.64*(s.v/car.max)**2)+(boost?car.boost:0)-brake*27-drag)*dt,0,car.max*(boost?1.18:1.06));
    s.nitro=clamp(s.nitro+(boost?-23:(off?0:1.15))*dt,0,100);
    const desired=turn*(.075+.16*clamp(s.v/40,0,1))*car.grip*wet;
    s.heading=lerp(s.heading,desired,1-Math.exp(-dt*(off?3:6)));
    s.x+=s.v*(s.heading-route.curve*s.v*1.65)*dt;
    s.x=clamp(s.x,-route.width*1.78,route.width*1.78);
    s.z+=s.v*dt;
    s.time+=dt;
    s.hit=Math.max(0,s.hit-dt);
    s.noticeTime=Math.max(0,s.noticeTime-dt);
    s.comboTime=Math.max(0,s.comboTime-dt);
    if(!s.comboTime)s.combo=0;
    if(cfg.damage && off && s.v>27) s.health=Math.max(0,s.health-(s.v-25)*dt*.085);
    for(const t of s.traffic){
      const before=t.z-oldZ;
      t.z+=t.v*dt;
      const after=t.z-s.z, lateral=Math.abs(s.x-t.lane*route.width*2/3);
      if(!t.contact && s.hit<=0 && s.v>t.v+1 && after<6 && before>-4 && after>-7 && lateral<(t.van?2.03:1.79)){
        t.contact=true;
        s.v=Math.max(8,t.v*.73);
        s.hit=.85;
        s.combo=0; s.comboTime=0;
        if(cfg.damage)s.health=Math.max(0,s.health-(t.van?24:18));
        notice(s,cfg.damage?'CONTACT · WATCH YOUR LINE':'CONTACT',1.25);
      }
      if(!t.passed && (before>0 && after<=0)){
        t.passed=true;
        if(!t.contact && s.v>t.v+1){
          s.overtakes++; s.points+=35;
          if(lateral<3.35){s.near++;s.combo=Math.min(8,s.combo+1);s.comboTime=6;s.points+=75*s.combo;s.nitro=Math.min(100,s.nitro+10);notice(s,'NEAR MISS ×'+s.combo,1.45);}
        }
      }
    }
    s.traffic=s.traffic.filter(t=>t.z>s.z-40);
    s.points+=(s.z-oldZ)*.12;
    if(s.z>=s.nextGate){
      s.gates++; s.nextGate+=820+Math.min(420,s.gates*35);
      s.health=Math.min(100,s.health+12); s.nitro=Math.min(100,s.nitro+32);
      s.points+=150;
      if(cfg.timed)s.remaining+=22;
      notice(s,cfg.timed?'CHECKPOINT · +22 SEC':'CHECKPOINT · CAR SERVICED',2);
    }
    if(cfg.timed){s.remaining=Math.max(0,s.remaining-dt); if(!s.remaining)s.ended='Time up';}
    if(s.health<=0)s.ended='Car retired';
    if(!Number.isFinite(s.x)||!Number.isFinite(s.z))throw Error('Invalid run state');
    return s;
  }
  return {STEP,SECTOR,LANES,cars,modes,regions,clamp,lerp,mix,hash,seedOf,regionIndex,road,create,step};
});
