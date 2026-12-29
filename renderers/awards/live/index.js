import * as THREE from 'three';
import {createHandling,materialOf} from './handling.js';
import {createLights,lights} from './lights.js';
import {createSurface} from './surface.js';
import {createAir,createStars} from './sparks.js';
import {createArrival,mix,FLIES} from './arrival.js';

export {lights};
export const lightMoves={still:'Stays put',hand:'Follows the pointer',round:'Goes round'};
export const sparkColours={silver:'Silver',gold:'Gold',rose:'Rose',ice:'Ice',rainbow:'Rainbow'};
const tints={silver:[1,1,1],gold:[1,.78,.36],rose:[1,.62,.66],ice:[.6,.85,1],rainbow:[1,1,1]};
/** How an award looks before anyone changes a thing. `turn` and `height` in degrees, the rest in percent. */
export const startLook={light:'studio',moves:'still',turn:20,height:27,strength:100,warmth:0,stars:35,glitter:15,dust:0,sweep:true,colour:'silver'};

const MIDDLE=.86; // How much of the screen's height the award has while it is given.
const EVERY=5.2,PASSES=1.25; // The band of light, in seconds.
const PIXELS=.01; // Radians for every px a hand goes.

/** Hand it to `coinView`: gives an award weight, light and sparkle. The award itself stays the way it was made. */
export function live({stage,renderer,scene,camera,key,root,coin,metals,draw,signal,calm}){
  const hand=createHandling(),lamps=createLights({renderer,scene,key,environment:scene.environment}),surface=createSurface();
  const screen={liveTime:{value:0},livePixels:{value:300},liveStars:{value:0},liveDust:{value:0},liveRoot:{value:new THREE.Matrix4()}};
  const stars=createStars(surface.shared,screen),air=createAir(surface.shared,screen),arrival=createArrival(scene);
  scene.add(air.dust,air.flying);
  for(const metal of metals)metal.userData.live=true;
  let look={...startLook},form='coin',spinning=false,sway=-.5,face=0,time=0,swept=0,size={w:1,h:1},half={w:1,h:1};
  let clouds=stars.coin(coin,.06),turning=null,turn=look.turn,height=look.height,aim={turn,height},moment=null,grown=1;
  surface.dress(coin,false);
  coin.traverse(part=>{part.userData.live=part.isMesh;});

  const base=index=>form==='coin'?index*Math.PI-.29:index*Math.PI;
  const swaying=()=>form==='coin'||calm()&&!spinning?0:.36*Math.sin(sway);
  /** The nearest angle at which this side is in front. */
  const nearest=index=>base(index)+Math.round((hand.state.yaw-base(index))/(2*Math.PI))*2*Math.PI;

  function setLook(next){
    look={...look,...next};
    lamps.use(look.light);lamps.settle();
    aim={turn:look.turn,height:look.height};
    if(calm()||look.moves==='still'){turn=aim.turn;height=aim.height;}
    renderer.toneMappingExposure=look.strength/100;
    const warm=look.warmth/100;
    surface.shared.liveTint.value.set(1+.22*warm,1+.02*warm,1-.34*warm);
    surface.shared.liveColour.value.setRGB(...tints[look.colour]);
    surface.shared.liveGlitter.value.y=look.colour==='rainbow'?1:0;
    surface.shared.liveGlitter.value.x=.8*look.glitter/100;
    screen.liveStars.value=look.stars/100;screen.liveDust.value=look.dust/100;
    for(const one of clouds)one.visible=look.stars>0;
    air.dust.visible=look.dust>0;
    draw();
  }
  function dress(next,design){
    const changed=next!==form;
    form=next;
    if(changed){hand.use(materialOf[form]);hand.rest.pitch=form==='coin'?.13:.08;}
    for(const one of clouds)if(one.parent!==coin){one.geometry.dispose();one.material.dispose();}
    clouds=clouds.filter(one=>one.parent===coin);
    if(form==='coin'){half={w:1,h:1};return;}
    const award=root.children.find(one=>one!==coin);
    const turned=root.quaternion.clone();root.quaternion.identity();root.updateMatrixWorld(true);
    const box=surface.dress(award,true),wide=box.getSize(new THREE.Vector3());
    root.quaternion.copy(turned);
    half={w:wide.x/2,h:wide.y/2};
    const {seam}=award.userData,torn=!!design.admission,faces=[];
    award.traverse(part=>{if(part.isMesh&&part.material.map&&!part.material.transparent)faces.push(part);});
    const allowed=p=>!seam||!torn||(seam.tearY?p.y>seam.h-seam.tearY+12:p.x<seam.w-384-66);
    for(const one of faces){const back=one.material.side===THREE.BackSide;clouds.push(stars.on(one,back,Math.ceil(stars.many/Math.sqrt(faces.length/2)),allowed));}
    for(const one of clouds)one.visible=look.stars>0;
  }

  function reset(to=form,index=face){
    form=to;face=index;turning=null;
    hand.use(materialOf[form]);hand.rest.pitch=form==='coin'?.13:.08;
    sway=form==='card'?Math.PI/2:-.5;
    hand.place(base(index)+swaying());
    pose();
  }
  /** Turns by itself, as heavy as it is. */
  function showFace(index,now=false){
    face=index;
    // A ticket that is torn turns over on its own once the stub starts to leave.
    if(turning!==null){if(index===1)return;turning=null;}
    if(now||calm()){hand.place(nearest(index)+swaying());draw();return;}
    if(Math.abs(hand.state.yaw-nearest(index))<.5&&hand.state.goal===null)return;
    hand.turnTo(nearest(index));draw();
  }
  function flip(){
    face=Math.abs(Math.round((hand.state.yaw-base(0))/Math.PI))%2?0:1;
    if(calm())hand.place(hand.state.yaw+Math.PI);
    else hand.turnTo(base(Math.round((hand.state.yaw-base(0))/Math.PI)+1));
    draw();
  }
  function pose(){
    const s=hand.state;
    root.rotation.set(s.pitch,s.yaw,(form==='coin'?-.035:-.045)+s.lean);
    root.scale.setScalar(grown);
  }

  // What the hand does.
  let grip=null,thrown=false,onside;
  const within=e=>{const box=stage.getBoundingClientRect();return {x:THREE.MathUtils.clamp((e.clientX-box.left)/box.width*2-1,-1,1),y:THREE.MathUtils.clamp(1-(e.clientY-box.top)/box.height*2,-1,1)};};
  stage.addEventListener('pointerdown',e=>{
    if(e.button||grip||e.target.closest('button')||moment&&moment.stage!=='held')return;
    stage.setPointerCapture(e.pointerId);
    const {x,y}=within(e);
    turning=null;thrown=false;grip={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,far:0,on:{x,y}};
    hand.grab(x,y);draw();
  },{signal});
  stage.addEventListener('pointermove',e=>{
    if(look.moves==='hand'&&e.pointerType!=='touch'||look.moves==='hand'&&grip){
      const {x,y}=within(e);
      aim={turn:Math.atan2(y,-x)*180/Math.PI,height:88-58*Math.min(1,Math.hypot(x,y))};
      if(!grip)draw();
    }
    if(grip?.id!==e.pointerId)return;
    const dx=e.clientX-grip.x,dy=e.clientY-grip.y;
    grip.x=e.clientX;grip.y=e.clientY;grip.far+=Math.hypot(dx,dy);
    hand.drag(dx*PIXELS,dy*PIXELS,e.timeStamp);
    if(calm())hand.release(0,false),hand.grab(0,0);
    draw();
  },{signal});
  const letGo=e=>{
    if(grip?.id!==e.pointerId)return;
    const {far,at,on}=grip,tapped=e.type==='pointerup'&&far<6&&e.timeStamp-at<260;
    grip=null;
    hand.release(e.timeStamp,!calm()&&e.type!=='pointercancel');thrown=true;
    if(tapped&&!calm())hand.push(on.x,on.y);
    draw();
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,letGo,{signal});
  stage.addEventListener('keydown',e=>{
    if(e.target!==stage)return;
    const go={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!go)return;
    e.preventDefault();turning=null;
    if(calm())hand.place(hand.state.yaw+go[0]*.13,hand.state.pitch+go[1]*.13);
    else if(go[0]&&form!=='coin')hand.turnTo(base(Math.round(hand.state.yaw/Math.PI)+go[0]));
    else hand.nudge(go[0]*1.3,go[1]*2.4);
    draw();
  },{signal});

  // Where it stands: all of its own room, or anywhere on the screen while it is given to someone.
  function fit(at){
    const room=at??{x:0,y:0,w:size.w,h:size.h},aspect=room.w/room.h;
    camera.aspect=aspect;camera.position.z=4.85/Math.min(aspect,1);
    if(at)camera.setViewOffset(room.w,room.h,-room.x,-room.y,size.w,size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    // How many px one unit of an award is, on the canvas and on the screen.
    const unit=room.h/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.z);
    screen.livePixels.value=unit*renderer.getPixelRatio();
    return {x:room.x+room.w/2,y:room.y+room.h/2,w:half.w*unit,h:half.h*unit};
  }
  const middle=()=>({x:0,y:0,w:size.w,h:size.h*MIDDLE});
  function resized(w,h){size={w,h};fit(moment&&moment.stage!=='leaving'?middle():moment?.now);}

  /** Gives it to someone, over the whole screen. `held` once it is there. Its stage has to be as large as the screen by then. */
  function arrive(art,held){
    moment={stage:'coming',held};turning=null;
    if(grip)grip=null;
    hand.release(0,false);
    size={w:stage.clientWidth,h:stage.clientHeight};
    renderer.setSize(size.w,size.h,false);fit(middle());
    if(calm()){hand.place(nearest(face));moment.stage='held';held?.();draw();return;}
    root.visible=false;arrival.start(art,form==='coin');
    draw();
  }
  /** Puts it away. `place` says where it stands on the screen, and may move meanwhile. */
  function leave(place,gone){
    if(!moment||moment.stage==='leaving')return false;
    arrival.stop();root.visible=true;grown=1;
    moment={stage:'leaving',place,gone,time:0,from:middle(),now:middle()};
    if(calm())moment.time=FLIES;
    else hand.land(nearest(face)+2*Math.PI,false);
    draw();
    return true;
  }
  /** Back in its own room, after `leave` said it is gone. */
  function stay(){moment=null;grown=1;lit=0;arrival.light(0,size,{x:0,y:0,w:1,h:1},key.color);size={w:stage.clientWidth,h:stage.clientHeight};renderer.setSize(size.w,size.h,false);fit();pose();renderer.render(scene,camera);draw();}
  function burst(){if(calm())return;air.burst.value=0;air.flying.visible=true;draw();}

  let lit=0;
  function halo(dt,box){
    const to=moment&&moment.stage!=='leaving'&&moment.stage!=='gone'&&root.visible?1:0;
    lit+=(to-lit)*(calm()?1:Math.min(1,dt*(to?2.4:7)));
    if(Math.abs(to-lit)<.004)lit=to;
    arrival.light(lit,size,box,key.color);
    return lit!==to;
  }
  function momentStep(dt){
    if(moment.stage==='coming'){
      const box=fit(middle()),was=root.visible,{arrived,done}=arrival.step(dt,size,box);
      if(arrived&&!was){
        root.visible=true;grown=1.16;
        const to=nearest(face);hand.place(to-hand.material.turns*2*Math.PI);hand.land(to);
        burst();swept=-.5;
      }
      if(done){moment.stage='held';moment.held?.();}
      return true;
    }
    if(moment.stage==='leaving'){
      moment.time+=dt;
      const t=Math.min(1,moment.time/FLIES),e=arrival.ease(t),place=moment.place();
      moment.now=mix(moment.from,{x:place.x,y:place.y,w:place.width,h:place.height},e);
      // It lifts a little on its way, and lands without a bounce.
      moment.now.y-=Math.sin(Math.PI*e)*size.h*.045;
      fit(moment.now);
      if(t===1){const {gone}=moment;moment.stage='gone';gone?.();}
      return true;
    }
    return false;
  }

  function frame(dt){
    let more=false;
    const still=calm();
    time+=dt;
    if(moment){more=momentStep(dt)||more;more=halo(dt,fit(moment.now??middle()))||more;}
    grown+=(1-grown)*Math.min(1,dt*3.2);if(Math.abs(grown-1)<.001)grown=1;else more=true;
    if(turning!==null&&(turning-=dt)<=0){turning=null;face=1;if(still)hand.place(nearest(1));else hand.turnTo(nearest(1));}
    if(turning!==null)more=true;
    if(spinning&&!hand.held&&form!=='coin')sway+=dt*.62;
    const idle=spinning?(form==='coin'?.2:.0001):0;
    if(still){hand.step(0,{idle:0,swaying:swaying()});if(spinning&&!hand.held&&root.visible){hand.state.yaw+=form==='coin'?dt*.2:0;more=true;}}
    else if(hand.step(dt,{idle,swaying:swaying()}))more=true;
    pose();
    // The side a sheet comes to rest on is the one that is in front.
    if(thrown&&form!=='coin'&&Math.abs(hand.state.yawSpeed)<.4&&Math.abs(Math.sin(hand.state.yaw-swaying()))<.4){
      thrown=false;
      const front=Math.abs(Math.round((hand.state.yaw-swaying())/Math.PI))%2;
      if(front!==face){face=front;onside?.(front);}
    }

    // The light.
    if(look.moves==='round'&&!still){turn=(turn+dt*26)%360;height=aim.height;more=true;}
    else{
      const off=((aim.turn-turn+540)%360+360)%360-180,rise=aim.height-height,part=still?1:Math.min(1,dt*8);
      turn+=off*part;height+=rise*part;
      if(Math.abs(off)+Math.abs(rise)>.2)more=true;
      else{turn=aim.turn;height=aim.height;}
    }
    lamps.aim(turn,height);
    if(lamps.flicker(time,still))more=true;

    // What it does on the award.
    const {shared}=surface,s=hand.state;
    shared.liveBend.value.set(still?0:s.curl,still?0:s.bow,still?0:s.twist);
    shared.liveGlitter.value.z=turn*Math.PI/180;
    screen.liveTime.value=still?0:time;
    if(look.sweep&&!still){swept=(swept+dt)%EVERY;shared.liveGlitter.value.w=swept>=0&&swept<PASSES?-2.4+4.8*swept/PASSES:9;more=true;}
    else shared.liveGlitter.value.w=9;
    if(air.flying.visible){air.burst.value+=dt;if(air.burst.value>air.lasts)air.flying.visible=false;more=true;}
    if((look.stars||look.dust)&&!still)more=true;

    root.updateMatrixWorld(true);camera.updateMatrixWorld();
    screen.liveRoot.value.multiplyMatrices(camera.matrixWorldInverse,root.matrixWorld);
    shared.liveView.value.getNormalMatrix(screen.liveRoot.value);
    surface.follow(root);
    for(const one of clouds){
      const to=one.material.uniforms.liveTo.value.identity();
      for(let part=one;part&&part!==root;part=part.parent){part.updateMatrix();to.premultiply(part.matrix);}
    }
    return more&&root.visible||!!moment&&moment.stage!=='held'||more&&!!moment;
  }
  function destroy(){
    for(const one of clouds){one.geometry.dispose();one.material.dispose();}
    air.destroy();arrival.destroy();lamps.destroy();
  }
  setLook({});
  return {frame,size:resized,dress,reset,showFace,flip,redeem(){turning=.72;draw();},setMotion(value){spinning=value;draw();},setLook,
    /** Hears which side came to the front by hand. */
    set onside(hear){onside=hear;},arrive,leave,stay,burst,destroy,
    /** For tests: how it moves right now. */
    get state(){return {...hand.state,bend:surface.shared.liveBend.value.toArray(),face,stage:moment?.stage??null};}};
}
