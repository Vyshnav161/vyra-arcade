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
  // Share the same transition between the tyres, road materials and sky.
  function climate(seed,z){
    const boundary=Math.round(z/SECTOR)*SECTOR;
    const from=regionIndex(seed,boundary-1), to=regionIndex(seed,boundary);
    const t=mix(0,1,(z-boundary+155)/310);
    const weight=i=>lerp(+(from===i),+(to===i),t);
    const rain=weight(3),snow=weight(2);
    return {from,to,t,rain,snow,grip:1-.16*rain-.27*snow};
  }
  function grade(seed,z,mode){
    return (road(seed,z+6,mode).height-road(seed,z-6,mode).height)/12;
  }
  // Height relative to the road edge. The first two metres are a graded shoulder.
  function terrain(seed,z,side,offset,weather=climate(seed,z)){
    if(offset<=0)return 0;
    const d=Math.max(0,offset-2);
    const verge=-.035*Math.min(2,offset);
    if(!d)return verge;
    const bank=wave(seed,z,105,side*42);
    const ridge=wave(seed,z+d*.7,183,side*51);
    const rock=wave(seed,z-d*.45,31,side*45);
    const detail=wave(seed,z,17,side*(75+Math.floor(d*1.5)));
    function relief(i){
      const profile=[.12,.31,.53,.42,.39][i];
      if(i===3 && side===1)return -Math.min(13,d*.52)+rock*Math.min(d*.09,.8);
      const cut=profile*(.35+bank*1.45+ridge*.62);
      const high=profile*(.6+ridge*.94);
      const ramp=mix(cut,high,d/85);
      return (ramp+profile*(rock*.33+detail*.15))*Math.min(d,68);
    }
    return verge+lerp(relief(weather.from),relief(weather.to),weather.t);
  }
  // Delimit the exposed side of steep cuts and the outside of fast bends.
  function rail(seed,z,side,mode){
    const mid=(Math.floor(z/STEP)+.5)*STEP;
    return road(seed,mid,mode).curve*side<-.0009 || terrain(seed,mid,side,13)<-2.1;
  }
  const shifts=[.225,.379,.558,.74,.91,1.24];
  function drivetrain(s,car,dt,throttle){
    const fraction=s.v/car.max;
    s.shiftTime=Math.max(0,s.shiftTime-dt);
    if(!s.shiftTime){
      if(s.gear<6 && fraction>shifts[s.gear-1]){
        s.gear++;s.shiftTime=.16;
      }else if(s.gear>1 && fraction<shifts[s.gear-2]-.045){
        s.gear--;s.shiftTime=.11;
      }
    }
    const rpm=clamp(900+fraction/shifts[s.gear-1]*6200+(throttle?260:0),900,7700);
    s.rpm=lerp(s.rpm,rpm,1-Math.exp(-dt*15));
  }
  function create(seed,mode='highway',car=0){
    mode=modes[mode]?mode:'highway'; car=cars[car]?car:0;
    return {seed:seed>>>0,mode,car,z:0,x:0,v:0,heading:0,bearing:0,time:0,points:0,health:100,nitro:68,
      gear:1,rpm:900,shiftTime:0,accel:0,lean:0,braking:false,offroad:false,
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
    const weather=climate(s.seed,s.z);
    const off=Math.abs(s.x)>route.width-.75;
    const loose=s.mode==='rally';
    const traction=weather.grip*(off?.61:loose?.89:1);
    const boost=!!input.boost && s.nitro>1 && s.v>6 && !input.brake;
    s.boosting=boost;s.braking=!!input.brake;s.offroad=off;
    while(s.nextSpawn<s.z+440)spawn(s);
    const oldZ=s.z, oldSpeed=s.v;
    const target=!!input.throttle && !s.braking;
    drivetrain(s,car,dt,target);
    const turn=clamp(Number(input.steer)||0,-1,1);
    const speed=s.v/car.max, gradeNow=grade(s.seed,s.z,s.mode);
    const resistance=.57+speed*speed*(loose?4:3.55)+(off?2.6+s.v*.116:0);
    const power=target?car.acc*Math.max(0,1-.68*speed*speed)*(s.shiftTime?.39:1):0;
    const drive=Math.min(power,14*traction*car.grip)+(boost?car.boost:0);
    const brake=s.braking?16.8*traction:0;
    // Air resistance and engine braking bleed off boost speed without a sudden limiter.
    const overrun=boost?0:Math.max(0,speed-1)*33;
    const gravity=9.81*gradeNow/Math.hypot(1,gradeNow);
    s.v=clamp(s.v+(drive-brake-resistance-overrun-gravity)*dt,0,car.max*1.18);
    if(!target&&!boost&&oldSpeed===0)s.v=0;
    s.accel=lerp(s.accel,(s.v-oldSpeed)/Math.max(dt,.001),1-Math.exp(-dt*7));
    s.nitro=clamp(s.nitro+(boost?-23:(off?0:1.15))*dt,0,100);
    const grip=traction*car.grip;
    const response=1-Math.exp(-dt*(4.1+grip*4.8));
    const desired=turn*(.24-.076*clamp(speed,0,1))*Math.sqrt(grip);
    s.heading=lerp(s.heading,desired,response);
    s.lean=lerp(s.lean,(s.heading*1.7+route.curve*s.v)*speed,1-Math.exp(-dt*5.2));
    const slip=route.curve*s.v*.85/Math.sqrt(grip);
    s.x+=s.v*(s.heading-slip)*dt;
    s.bearing+=route.curve*s.v*dt;
    s.z+=s.v*dt;
    const side=Math.sign(s.x)||1;
    if(Math.abs(s.x)>route.width+.78 && rail(s.seed,s.z,side,s.mode)){
      s.x=side*(route.width+.78);
      if(s.heading*side>0)s.heading*=-.22;
      if(!s.hit && s.v>7){
        s.v*=.84;s.hit=.65;s.combo=0;s.comboTime=0;
        if(cfg.damage)s.health=Math.max(0,s.health-6);
        notice(s,'GUARDRAIL',.85);
      }
    }
    s.x=clamp(s.x,-route.width-2.1,route.width+2.1);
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
  return {STEP,SECTOR,LANES,cars,modes,regions,clamp,lerp,mix,hash,seedOf,regionIndex,road,climate,grade,terrain,rail,create,step};
});
