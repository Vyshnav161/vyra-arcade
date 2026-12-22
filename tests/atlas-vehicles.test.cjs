const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../games/outrun-atlas/engine.js');
const L=require('../games/outrun-atlas/landscape.js');
const Cars=require('../games/outrun-atlas/vehicles.js');
const Preview=require('../games/outrun-atlas/car-preview.js');

test('Atlas mesh indices, positions and normals remain valid at all used detail levels',()=>{
  for(let id=0;id<Cars.models.length;id++){
    let previous=Infinity;
    for(const level of id<3?[0]:[1,2]){
      const {vertices:v,indices}=Cars.build(id,level);
      assert.ok(v.every(Number.isFinite));
      assert.equal(v.length%Cars.stride,0);
      assert.equal(indices.length%3,0);
      assert.ok(indices.every(i=>i<v.length/Cars.stride));
      assert.ok(indices.length<previous);
      previous=indices.length;
      for(let k=0;k<v.length;k+=Cars.stride){
        assert.ok(Math.abs(Math.hypot(v[k+3],v[k+4],v[k+5])-1)<.0001);
      }
    }
  }
});

test('Atlas player cars have four independent wheel pivots with fixed brake carriers',()=>{
  const profiles=new Set();
  for(const id of A.cars.keys()){
    const {vertices:v,radius}=Cars.build(id);
    const hubs=new Set(),brakes=new Set();
    let ground=Infinity,high=0,wide=0;
    for(let i=0;i<v.length;i+=Cars.stride){
      const part=v[i+13],pos=[v[i+10],v[i+11],v[i+12]].join(',');
      if(part===1){
        hubs.add(pos);
        assert.ok(Math.abs(v[i+11]-radius)<.00001);
        ground=Math.min(ground,v[i+1]);
      }else if(part===2)brakes.add(pos);
      high=Math.max(high,v[i+1]);wide=Math.max(wide,v[i]);
    }
    assert.equal(hubs.size,4);assert.deepEqual(hubs,brakes);
    assert.ok(Math.abs(ground)<.002);
    profiles.add([high.toFixed(2),wide.toFixed(2)].join(','));
  }
  assert.equal(profiles.size,A.cars.length);
});

test('garage and driving projections leave margins around every car and light up on braking',()=>{
  for(const [id,model] of A.cars.entries()){
    const color=L.rgb(model.color);
    for(const garage of [true,false]){
      const {pixels,w,h}=Preview.project(id,color,garage,false);
      let painted=0;
      for(let p=0;p<w*h;p++)if(pixels[p*4+3]){
        painted++;
        if(p%w===0||p%w===w-1||p<w||p>=w*(h-1))assert.fail(model.name+' extends past image');
      }
      assert.ok(painted>w*h*.19);
      if(!garage){
        const braking=Preview.project(id,color,false,true);
        let lit=0;
        for(let p=0;p<pixels.length;p+=4)if(braking.pixels[p]>pixels[p]+50)lit++;
        assert.ok(lit>15);
      }
    }
  }
});
