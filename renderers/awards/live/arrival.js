import * as THREE from 'three';

// The moment an award is given: a picture has the whole screen, closes round the award until it is the award, and later that flies to its place.
// All times in seconds.
const COMES=.4,STANDS=.55,CLOSES=.95,TURNS=.18;
export const FLIES=1.05;
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const part=(t,from,lasts)=>THREE.MathUtils.clamp((t-from)/lasts,0,1);
export const mix=(a,b,t)=>Object.fromEntries(Object.keys(a).map(key=>[key,a[key]+(b[key]-a[key])*t]));

export function createArrival(scene){
  const uniforms={art:{value:null},screen:{value:new THREE.Vector2(1,1)},box:{value:new THREE.Vector4()},round:{value:0},power:{value:4},
    cover:{value:new THREE.Vector2(1,1)},shown:{value:0},metal:{value:0}};
  const picture=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`uniform vec4 box;uniform vec2 screen;varying vec2 at;
      void main(){at=position.xy;vec2 p=(box.xy+vec2(position.x,-position.y)*box.zw)/screen*2.-1.;gl_Position=vec4(p.x,-p.y,0.,1.);}`,
    fragmentShader:`uniform sampler2D art;uniform vec4 box;uniform vec2 cover;uniform float round,power,shown,metal;varying vec2 at;
      void main(){
        // Continuous corners, which on a coin close to a circle.
        vec2 q=max(abs(at)*box.zw-box.zw+round,0.);
        float edge=pow(pow(q.x,power)+pow(q.y,power),1./power)-round;
        vec3 colour=texture2D(art,.5+at*.5*cover).rgb;
        float grey=dot(colour,vec3(.3,.59,.11));
        colour=mix(colour,vec3(min(1.,(grey-.5)*1.15+.58)),metal);
        gl_FragColor=vec4(colour,shown*(1.-smoothstep(-1.,1.,edge)));
      }`}));
  picture.frustumCulled=false;picture.renderOrder=10;picture.visible=false;
  // The light it stands in, so it is not given in the dark.
  const halo={screen:uniforms.screen,middle:{value:new THREE.Vector4()},colour:{value:new THREE.Color()},shown:{value:0}};
  const glow=new THREE.Mesh(picture.geometry,new THREE.ShaderMaterial({uniforms:halo,transparent:true,depthWrite:false,
    // As far away as anything can be, so the award stands in front of it.
    vertexShader:'varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader:`uniform vec2 screen;uniform vec4 middle;uniform vec3 colour;uniform float shown;varying vec2 at;
      void main(){
        vec2 p=(at*vec2(.5,-.5)+.5)*screen-middle.xy;
        float far=length(p)/max(middle.z,middle.w);
        // A little noise, or the dark would show in steps.
        float grain=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
        gl_FragColor=vec4(colour,max(0.,shown*(.34*exp(-far*far*.75)+.10*exp(-far*.9))+grain*shown));
      }`}));
  glow.frustumCulled=false;glow.renderOrder=-10;glow.visible=false;
  scene.add(glow);
  /** `much` from 0 to 1. */
  function light(much,screen,box,colour){
    glow.visible=much>0;halo.shown.value=much;halo.colour.value.copy(colour);
    halo.screen.value.set(screen.w,screen.h);halo.middle.value.set(box.x,box.y,box.w,box.h);
  }
  scene.add(picture);
  let time=0,art,round=false;

  function start(frame,isRound){
    uniforms.art.value?.dispose();
    art=frame;round=isRound;time=0;
    uniforms.art.value=new THREE.CanvasTexture(frame);
    picture.visible=true;
  }
  /** `box`: where the award is on the screen, its middle and half its size. Says where in the moment it is. */
  function step(dt,screen,box){
    time+=dt;
    const t=ease(part(time,COMES+STANDS,CLOSES)),gone=part(time,COMES+STANDS+CLOSES-.12,TURNS);
    const full={x:screen.w/2,y:screen.h/2,w:screen.w/2,h:screen.h/2},now=mix(full,box,t);
    uniforms.screen.value.set(screen.w,screen.h);
    uniforms.box.value.set(now.x,now.y,now.w,now.h);
    uniforms.round.value=Math.max(.01,t*(round?Math.min(box.w,box.h):Math.min(box.w,box.h)*.06));
    uniforms.power.value=round?2+2*(1-t):4;
    const a=now.w/now.h,b=art.width/art.height;
    uniforms.cover.value.set(Math.min(1,a/b),Math.min(1,b/a));
    uniforms.metal.value=round?t:0;
    uniforms.shown.value=part(time,0,COMES)*(1-gone);
    const arrived=time>=COMES+STANDS+CLOSES-.12;
    if(gone===1)stop();
    return {arrived,done:gone===1};
  }
  function stop(){picture.visible=false;uniforms.art.value?.dispose();uniforms.art.value=null;}
  return {start,step,stop,light,ease,destroy(){stop();scene.remove(picture,glow);glow.material.dispose();picture.geometry.dispose();picture.material.dispose();}};
}
