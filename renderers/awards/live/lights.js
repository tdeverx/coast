import * as THREE from 'three';

// Every light is a room the award reflects and three lamps. `panels`: colour, brightness, where, and how large.
// `key`, `fill` and `rim`: colour and strength. The key goes where someone turns it, the other two go along.
// One large panel of each hangs behind whoever looks, so an award that faces them still has something to shine with.
export const lights={
  studio:{name:'Studio',key:[0xffedd6,2.8],fill:[0xffffff,0],rim:[0xffffff,0]},
  softbox:{name:'Softbox',room:0x23262b,key:[0xffffff,1.5],fill:[0xe6eeff,.7],rim:[0xffffff,.8],
    panels:[[0xf4f7ff,1.1,-2,2.5,6,13,6],[0xffffff,9,-4,3,3,4,4],[0xeaf1ff,5,4.5,0,2,2,5],[0xffffff,4,0,5,-1,6,2],[0xffffff,2,0,-5,2,6,1.4]]},
  spot:{name:'Spotlight',room:0x1b1a1e,key:[0xfff4e2,6.4],fill:[0x9db4ff,.12],rim:[0xffffff,1.6],
    panels:[[0xffe9cc,0.9,-2,2.5,6,13,6],[0xfff1dc,34,-2.2,4.4,2.6,1.3,1.3],[0xcfdcff,5,4.6,1,-2,.5,4]]},
  golden:{name:'Golden hour',room:0x7c4128,key:[0xffa95a,4.4],fill:[0x7d8cff,.6],rim:[0xff7a45,2],
    panels:[[0xffb27a,1.36,-2,2.5,6,13,6],[0xffa24d,18,-4.6,.4,2,3,3],[0xff6a3c,7,-3,-2.2,2,6,.9],[0x6f7fd8,2.4,3,4,1,6,4]]},
  moon:{name:'Moonlight',room:0x16203e,key:[0xa9c4ff,3.4],fill:[0x3a56c8,.8],rim:[0xd8e6ff,2.2],
    panels:[[0x8fb0ff,0.96,-2,2.5,6,13,6],[0xb9d0ff,14,-3,4,2.4,1.7,1.7],[0x3355cc,3,4,-1,2,3,5],[0x8aa6ff,3,0,4,-4,7,2]]},
  neon:{name:'Neon',room:0x22123f,key:[0xff3fa4,3.6],fill:[0x20d5ff,3],rim:[0x7a4dff,2.4],
    panels:[[0x8a5cff,1.12,-2,2.5,6,13,6],[0xff2f9c,18,-4.4,1,1.8,.6,6],[0x17cfff,18,4.4,-1,1.8,.6,6],[0x7a4dff,9,0,4.8,0,7,.5],[0xffffff,2,0,1,5,2.4,.3]]},
  candle:{name:'Candlelight',room:0x38180a,key:[0xff9a45,3.6],fill:[0xff6a28,.7],rim:[0xffb870,.7],flickers:true,
    panels:[[0xff9d55,1.2,-2,2.5,6,13,6],[0xffa654,26,-1.6,-2.6,3.2,.7,1.3],[0xff8a3c,16,2.4,-2.4,2.6,.5,1],[0x5a2410,2,0,4,1,7,4]]},
  gallery:{name:'Gallery',room:0x2e2a26,key:[0xfff0dc,3],fill:[0xfff0dc,.9],rim:[0xfff0dc,1.2],
    panels:[-3,-1.5,0,1.5,3].map(x=>[0xfff0d8,22,x,4.2,1.6,.55,.55]).concat([[0xf4e6d2,1.6,0,-4,3,8,3],[0xffeeda,1.04,-2,2.5,6,13,6]])}
};

export function createLights({renderer,scene,key,environment}){
  const rooms=new Map([['studio',{texture:environment}]]);
  const fill=new THREE.DirectionalLight(0xffffff,0),rim=new THREE.DirectionalLight(0xffffff,0);
  scene.add(fill,rim);
  const lamps={key,fill,rim},shines={key:0,fill:0,rim:0};
  let now;

  function room(id){
    if(rooms.has(id))return rooms.get(id).texture;
    const {room:walls,panels}=lights[id],build=new THREE.Scene(),made=[];
    const add=(geometry,material)=>{made.push(geometry,material);const mesh=new THREE.Mesh(geometry,material);build.add(mesh);return mesh;};
    add(new THREE.SphereGeometry(9,24,16),new THREE.MeshBasicMaterial({color:walls,side:THREE.BackSide}));
    for(const [colour,bright,x,y,z,w,h] of panels){
      const panel=add(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(colour).multiplyScalar(bright),side:THREE.DoubleSide}));
      panel.position.set(x,y,z);panel.lookAt(0,0,0);
    }
    const pmrem=new THREE.PMREMGenerator(renderer),target=pmrem.fromScene(build,.02);
    pmrem.dispose();for(const one of made)one.dispose();
    rooms.set(id,target);
    return target.texture;
  }
  function use(id){
    if(now===id)return;
    now=id;scene.environment=room(id);
    for(const [name,lamp] of Object.entries(lamps)){const [colour,strength]=lights[id][name];lamp.color.setHex(colour);lamp.intensity=shines[name]=strength;}
  }
  /** `turn` and `height` in degrees. */
  function aim(turn,height){
    const a=turn*Math.PI/180,up=height*Math.PI/180,far=3.936,flat=Math.cos(up)*far;
    key.position.set(-Math.cos(a)*flat,Math.sin(a)*flat,Math.sin(up)*far);
    fill.position.set(Math.cos(a)*3,-Math.sin(a)*2-.4,2.4);
    rim.position.set(Math.cos(a)*2.4,Math.sin(a)*2+1.6,-2.6);
    scene.environmentRotation.z=a;
  }
  function flicker(time,calm){
    if(!lights[now].flickers)return false;
    const much=calm?1:.86+.1*Math.sin(time*7.3)+.07*Math.sin(time*13.7+1)+.05*Math.sin(time*29.1);
    for(const [name,lamp] of Object.entries(lamps))lamp.intensity=shines[name]*much;
    scene.environmentIntensity=.55+.45*much;
    return !calm;
  }
  function settle(){scene.environmentIntensity=1;for(const [name,lamp] of Object.entries(lamps))lamp.intensity=shines[name];}
  return {use,aim,flicker,settle,destroy(){for(const [id,target] of rooms)if(id!=='studio')target.dispose();}};
}
