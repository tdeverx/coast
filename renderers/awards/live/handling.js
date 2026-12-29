// How an award feels in the hand: what it does while it is held, and once it is let go. No drawing here, so it can be tested.
// Angles in radians, time in seconds. Every material keeps its own numbers.

/**
 * `glide`: how fast a throw dies out. `face`: how hard it turns back to one of its sides, 0 for a coin, which may stop anywhere.
 * `air`: what the air takes from a flat sheet that is thrown hard. `right`/`rightDamp`: how it comes upright again.
 * `wobble`: how far a spin rocks it. `bend`/`stiff`/`calm`: how far a sheet gives, how fast it springs back and how soon that is over.
 */
export const materials={
  metal:{glide:.42,face:0,faceDamp:0,air:0,right:15,rightDamp:1.5,wobble:.021,bend:0,stiff:0,calm:0,turns:2,land:1.5},
  board:{glide:1.0,face:58,faceDamp:7.5,air:.02,right:70,rightDamp:9,wobble:0,bend:.16,stiff:900,calm:15,turns:1,land:2.2},
  paper:{glide:1.25,face:15,faceDamp:3.3,air:.085,right:20,rightDamp:3.2,wobble:0,bend:1,stiff:88,calm:4.4,turns:1,land:1.9}
};
/** Thick stock and a bound book turn like a card, thin paper like a ticket. */
export const materialOf={coin:'metal',card:'board',weekly:'board',passport:'board',postcard:'board',ticket:'paper',stamp:'paper',arcade:'paper'};

const TAU=Math.PI*2,STEP=1/240,FASTEST=26;
const clamp=(n,low,high)=>Math.min(high,Math.max(low,n));

export function createHandling(){
  let of=materials.metal,held=null,samples=[],left=0,sway=0;
  const s={
    yaw:0,pitch:0,lean:0,yawSpeed:0,pitchSpeed:0,leanSpeed:0,phase:0,
    /** How a sheet is bent right now: against the turn, along its length, across its corners. */
    curl:0,bow:0,twist:0,curlSpeed:0,bowSpeed:0,twistSpeed:0,
    /** The side it is turning to by itself, once it was asked to. */
    goal:null,landing:false
  };
  const rest={yaw:0,pitch:.13};
  /** Where the hand has it: from -1 to 1 across and up. */
  let grip={x:0,y:0};

  /** Its nearest side, front or back. */
  const nearest=()=>rest.yaw+Math.round((s.yaw-rest.yaw-s.yawSpeed*.02)/Math.PI)*Math.PI+sway;
  function use(name){of=materials[name];s.curl=s.bow=s.twist=s.curlSpeed=s.bowSpeed=s.twistSpeed=0;}
  function place(yaw,pitch=rest.pitch){
    s.yaw=yaw;s.pitch=pitch;s.lean=0;s.yawSpeed=s.pitchSpeed=s.leanSpeed=0;s.goal=null;s.landing=false;
  }
  function grab(x,y){held={turned:0};samples=[];grip={x,y};s.yawSpeed=s.pitchSpeed=0;s.goal=null;s.landing=false;}
  /** Follows the hand one to one, and remembers how fast it went. */
  function drag(yaw,pitch,now){
    if(!held)return;
    s.yaw+=yaw;s.pitch+=pitch;
    samples.push({yaw,pitch,now});
    while(samples.length&&now-samples[0].now>90)samples.shift();
    const {yawSpeed,pitchSpeed}=speed(now);
    s.handYaw=yawSpeed;s.handPitch=pitchSpeed;
  }
  function speed(now){
    // A hand that stopped before it let go did not throw.
    if(samples.length<2||now-samples.at(-1).now>60)return {yawSpeed:0,pitchSpeed:0};
    const span=Math.max(.016,(now-samples[0].now)/1000),sum=key=>samples.slice(1).reduce((n,one)=>n+one[key],0);
    return {yawSpeed:clamp(sum('yaw')/span,-FASTEST,FASTEST),pitchSpeed:clamp(sum('pitch')/span,-8,8)};
  }
  /** `throws` false leaves it where it is. */
  function release(now,throws=true){
    if(!held)return;
    const going=speed(now);held=null;
    if(throws){s.yawSpeed=going.yawSpeed;s.pitchSpeed=going.pitchSpeed;s.leanSpeed+=of.wobble*going.yawSpeed*3*Math.sign(grip.y||1);}
    s.handYaw=s.handPitch=0;
  }
  /** A tap: it gives way where it was touched. */
  function push(x,y){
    s.yawSpeed+=x*(of===materials.metal?1.5:of===materials.board?3.2:2.4);s.pitchSpeed-=y*1.5;
    s.leanSpeed-=x*y*1.1;s.twistSpeed+=x*y*of.bend*4;s.bowSpeed-=of.bend*1.6;
  }
  function nudge(yaw,pitch){s.goal=null;s.landing=false;s.yawSpeed=clamp(s.yawSpeed+yaw,-FASTEST,FASTEST);s.pitchSpeed+=pitch;}
  /** Turns to this angle by itself. */
  function turnTo(yaw){s.goal=yaw;s.landing=false;}
  /** Comes in with a spin that dies out exactly at this angle. `thrown` is at full speed from the start, without it the spin builds up first. */
  function land(yaw,thrown=true){s.goal=yaw;s.landing=true;if(thrown)s.yawSpeed=of.land*(yaw-s.yaw);}

  function step(dt,{idle=0,swaying=0}){
    left=Math.min(left+dt,.1);sway=swaying;
    while(left>=STEP){left-=STEP;tick(STEP,idle);}
    return awake(idle);
  }
  function tick(dt,idle){
    const before=s.yawSpeed;
    if(!held){
      if(s.landing){
        s.yawSpeed+=(of.land*(s.goal-s.yaw)-s.yawSpeed)*Math.min(1,9*dt);
        if(Math.abs(s.goal-s.yaw)<.012&&Math.abs(s.yawSpeed)<.05){s.landing=false;s.goal=null;}
      }else if(s.goal!==null){
        const k=of.face||26,damp=of.face?2*Math.sqrt(k)*(of===materials.paper?.52:.8):2*Math.sqrt(k);
        s.yawSpeed+=dt*(clamp(k*(s.goal+sway-s.yaw),-80,80)-damp*s.yawSpeed);
        if(Math.abs(s.goal+sway-s.yaw)<.01&&Math.abs(s.yawSpeed)<.05)s.goal=null;
      }else{
        let pull=0,damp=of.glide;
        if(of.face){
          // Hardly any pull while it spins fast, all of it once it is about to stop.
          const slow=1/(1+(s.yawSpeed/7)**2),off=s.yaw-nearest();
          pull=-of.face*.5*Math.sin(2*off)*slow;damp+=of.faceDamp*slow;
        }
        // Flat to the air it is held back, edge on it cuts through.
        const drag=of.air*Math.abs(s.yawSpeed)*Math.abs(Math.cos(s.yaw));
        const target=of.face?0:idle*Math.sign(s.yawSpeed||1);
        s.yawSpeed+=dt*(pull-(damp+drag)*(s.yawSpeed-target));
        if(!idle&&!of.face)s.yawSpeed-=Math.sign(s.yawSpeed)*Math.min(Math.abs(s.yawSpeed),.07*dt);
      }
      s.yaw+=s.yawSpeed*dt;
      s.pitchSpeed+=dt*(-of.right*(s.pitch-rest.pitch)-of.rightDamp*s.pitchSpeed);
      s.pitch+=s.pitchSpeed*dt;
    }
    else{const fades=Math.exp(-14*dt);s.handYaw=(s.handYaw||0)*fades;s.handPitch=(s.handPitch||0)*fades;}
    // A heavy disc rocks as it spins, less and less, like one on a table.
    s.phase=(s.phase+dt*(3+Math.abs(s.yawSpeed)*.55))%TAU;
    const rocks=of.wobble*clamp(Math.abs(s.yawSpeed)-1,0,9);
    s.leanSpeed+=dt*(-of.right*1.6*(s.lean-rocks*Math.sin(s.phase))-of.rightDamp*1.5*s.leanSpeed);
    s.lean+=s.leanSpeed*dt;
    if(of.bend){
      const turning=held?s.handYaw||0:s.yawSpeed,tipping=held?s.handPitch||0:s.pitchSpeed;
      const jolt=clamp(held?0:(s.yawSpeed-before)/dt,-60,60);
      // The air pushes the outer edges back, and what is heavy at them comes later.
      const curl=clamp(turning*Math.abs(turning)*.0035+turning*.020+jolt*.0016,-.34,.34);
      const bow=clamp(tipping*.045-Math.abs(turning)*.006,-.2,.2);
      const twist=clamp(turning*(held?grip.y:.22*Math.sin(s.phase))*.035,-.24,.24);
      for(const [key,to] of [['curl',curl],['bow',bow],['twist',twist]]){
        s[key+'Speed']+=dt*(of.stiff*(to*of.bend-s[key])-of.calm*s[key+'Speed']);
        s[key]+=s[key+'Speed']*dt;
      }
    }
  }
  /** Whether there is anything left to see move. */
  function awake(idle){
    if(held||s.goal!==null)return true;
    const still=Math.abs(s.yawSpeed)<.004&&Math.abs(s.pitchSpeed)<.003&&Math.abs(s.pitch-rest.pitch)<.002&&Math.abs(s.leanSpeed)<.003&&Math.abs(s.lean)<.002
      &&(!of.face||Math.abs(Math.sin(s.yaw-nearest()))<.003)&&Math.abs(s.curlSpeed)+Math.abs(s.bowSpeed)+Math.abs(s.twistSpeed)<.004;
    return !still||idle>0;
  }
  return {state:s,rest,use,place,grab,drag,release,push,nudge,turnTo,land,step,
    get held(){return !!held;},get material(){return of;},
    /** 0 at rest, 1 at a good throw. */
    get pace(){return clamp(Math.abs(held?s.handYaw||0:s.yawSpeed)/12,0,1);}};
}
