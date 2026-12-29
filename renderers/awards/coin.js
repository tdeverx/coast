import * as THREE from 'three';
import { buildCoin } from './coin-geometry.js';
import { copyMintBorder } from './coin-mint.js';
import { coinWear } from './coin-wear.js';
import { coinMetals } from './editions.js';
import { awardModels } from './award-models.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const filmAreas={all:0,raised:1,flat:2};
const finishModes={inherit:-1,standard:0,proof:1,reverse:2,optical:3};
const finishShader=`
  uniform vec3 baseFinish;
  uniform vec3 rimFinish;
  uniform float centreEtched;
  uniform float rimEtched;
  uniform int filmArea;
  float coatingMask(float raised) {
    if(filmArea==1) return raised;
    if(filmArea==2) return 1.-raised;
    return 1.;
  }
  // Use the final finish, including artwork, inscription, etching and wear.
  float filmVisibility(float roughness) {
    return mix(1.,.08,smoothstep(.10,.67,roughness));
  }
  // Three intersecting sets of plates suggest the etched bands of meteoritic iron.
  float etchedPlate(float phase, float width) {
    float d=abs(fract(phase)-.5);
    float aa=max(fwidth(phase)*.5,.002);
    return 1.-smoothstep(width-aa,width+aa,d);
  }
  void etchIron(inout vec3 color, inout float rough, vec3 p, float amount) {
    if(amount<=0.) return;
    float a=dot(p,vec3(9.,4.,6.));
    float b=dot(p,vec3(-3.,14.,5.));
    float c=dot(p,vec3(6.,-8.,11.));
    float bands=max(etchedPlate(a,.09),max(.75*etchedPlate(b,.055),.6*etchedPlate(c,.045)));
    color*=mix(1.,.88+.40*bands,amount);
    rough+=amount*(.075*bands-.025);
  }
  // The surface carries roughness and optical groove amplitude together.
  vec2 applyFinish(vec2 surface, float metal, vec3 finish, float design) {
    if(finish.x<0.) return surface;
    if(finish.x==1. || finish.x==2.) {
      float matteMask=finish.x==1. ? design : 1.-design;
      vec2 matte=mix(surface,vec2(.67,0.),finish.y);
      vec2 shiny=mix(surface,vec2(.10,0.),finish.z);
      return mix(shiny,matte,matteMask);
    }
    vec2 strike=vec2(metal,0.);
    if(finish.x==3.) strike=vec2(mix(metal,.19,design),design);
    return mix(surface,strike,finish.y);
  }`;

function mintTexture(base){
  const {width,height}=base.normal;
  const texture=new THREE.DataTexture(base.mintMask,width,height,THREE.RGFormat);
  texture.flipY=true; // Match the canvas-based normal and artwork textures.
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

/** `extend` takes over how it moves and is lit, see `live/`. Without it an award is as it always was. */
export function coinView(stage, bases, extend) {
  const renderer = new THREE.WebGLRenderer({ canvas: stage.querySelector('canvas'), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, 1, .1, 30);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .035);
  scene.environment = environment.texture;
  room.dispose(); pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffedd6, 2.8);
  scene.add(key);
  const coin = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({
    color:0xc9a16b,metalness:.95,roughness:.34,iridescenceIOR:2.2,iridescenceThicknessRange:[180,820]
  });
  const wear=coinWear();
  const faceMetals = [];
  const relief = bases.map(base => ({
    coverage:{value:mintTexture(base)},
    base: new THREE.CanvasTexture(base.normal),
    artwork: new THREE.CanvasTexture(base.normal),
    baseHeight:{value:new THREE.CanvasTexture(base.height)},
    artworkHeight:{value:new THREE.CanvasTexture(base.height)},
    ink:{value:null},
    strength: { value: 0 },
    from: 0,
    phaseTime: 0,
    next: null,
    lastFrame: null
  }));
  const rimRoughness={value:metal.roughness};
  const centreEtched={value:0},rimEtched={value:0};
  const filmCoverage={value:new THREE.Vector2()};
  const filmArea={value:0};
  const finishes=Object.fromEntries(['base','rim','inscription','front','back'].map(target=>[target,{value:new THREE.Vector3(0,1,1)}]));
  metal.onBeforeCompile=function(shader){
    shader.uniforms.filmArea=filmArea;
    shader.uniforms.centreEtched=centreEtched;
    shader.uniforms.rimEtched=this===metal?rimEtched:centreEtched;
    shader.uniforms.baseFinish=finishes.base;
    shader.uniforms.rimFinish=finishes.rim;
    shader.vertexShader='attribute float mintCoverage;\nvarying float edgeCoverage;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nedgeCoverage=mintCoverage;');
    shader.fragmentShader=finishShader+'\nvarying float edgeCoverage;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 edgeSurface=applyFinish(vec2(roughnessFactor,0.),roughnessFactor,baseFinish,edgeCoverage);
        roughnessFactor=applyFinish(edgeSurface,roughnessFactor,rimFinish,edgeCoverage).x;
        etchIron(diffuseColor.rgb,roughnessFactor,wearPosition,rimEtched);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_IRIDESCENCE
          // Edge coverage measures reed height; the torus normal follows its raised crown.
          float edgeHeight=edgeCoverage*mix(.35,1.,abs(normalize(wearNormal).z));
          material.iridescenceThickness=mix(iridescenceThicknessMinimum,iridescenceThicknessMaximum,edgeHeight);
          material.iridescence *= filmVisibility(material.roughness);
          material.iridescence *= coatingMask(smoothstep(.02,.25,edgeHeight));
        #endif`);
    wear.apply(shader);
  };
  const centreRingMetal=metal.clone();
  centreRingMetal.onBeforeCompile=metal.onBeforeCompile;
  for (const [index,state] of relief.entries()) {
    const material = metal.clone();
    faceMetals.push(material);
    material.normalMap = state.artwork;
    material.onBeforeCompile = shader => {
      shader.uniforms.filmCoverage=filmCoverage;
      shader.uniforms.filmArea=filmArea;
      shader.uniforms.baseHeight=state.baseHeight;
      shader.uniforms.artworkHeight=state.artworkHeight;
      shader.uniforms.centreEtched=centreEtched;
      shader.uniforms.rimEtched=rimEtched;
      shader.uniforms.baseFinish=finishes.base;
      shader.uniforms.rimFinish=finishes.rim;
      shader.uniforms.inscriptionFinish=finishes.inscription;
      shader.uniforms.imageFinish=index===0?finishes.front:finishes.back;
      shader.uniforms.logoFace={value:index===0};
      shader.uniforms.dieInk=state.ink;
      shader.uniforms.mintedCoverage=state.coverage;
      shader.uniforms.collarColor = { value: metal.color };
      shader.uniforms.rimRoughness=rimRoughness;
      shader.uniforms.mintedNormal = { value: state.base };
      shader.uniforms.artworkStrength = state.strength;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normalmap_pars_fragment>', `#include <normalmap_pars_fragment>
          ${finishShader}
          uniform vec3 imageFinish;
          uniform vec2 filmCoverage;
          #ifdef USE_IRIDESCENCE
            uniform sampler2D baseHeight;
            uniform sampler2D artworkHeight;
          #endif
          uniform vec3 inscriptionFinish;
          uniform bool logoFace;
          uniform sampler2D dieInk;
          uniform sampler2D mintedCoverage;
          uniform vec3 collarColor;
          uniform float rimRoughness;
          uniform sampler2D mintedNormal;
          uniform float artworkStrength;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float collar = smoothstep(.445,.447,distance(vNormalMapUv,vec2(.5)));
          vec2 coverage=texture2D(mintedCoverage,vNormalMapUv).rg;
          float minted=coverage.r;
          float rimWeight=max(collar,minted-coverage.g);
          diffuseColor.rgb=mix(diffuseColor.rgb,collarColor,collar);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,rimRoughness,collar);
          vec2 art=texture2D(dieInk,vNormalMapUv).rg;
          vec3 fixedN=texture2D(mintedNormal,vNormalMapUv).xyz*2.-1.;
          float imageWeight=art.g*(1.-minted)*artworkStrength;
          float blurBias=3.5*(1.-artworkStrength);
          vec3 artworkDelta=texture2D(normalMap,vNormalMapUv,blurBias).xyz
                          - texture2D(mintedNormal,vNormalMapUv,blurBias).xyz;
          float design=art.r;
          if(logoFace && (imageFinish.x==1. || imageFinish.x==2.)) {
            // Give a solid logo a second finish along its sloping relief.
            design*=1.-smoothstep(.06,.4,2.*length(artworkDelta.xy));
          }
          vec2 baseSurface=applyFinish(vec2(roughnessFactor,0.),roughnessFactor,baseFinish,minted);
          vec2 surface=mix(baseSurface,applyFinish(baseSurface,roughnessFactor,rimFinish,minted),rimWeight);
          float letterFace=1.-smoothstep(.06,.4,length(fixedN.xy));
          surface=mix(surface,applyFinish(baseSurface,roughnessFactor,inscriptionFinish,letterFace),coverage.g);
          surface=mix(surface,applyFinish(surface,roughnessFactor,imageFinish,design),imageWeight);
          roughnessFactor=surface.x;
          etchIron(diffuseColor.rgb,roughnessFactor,wearPosition,mix(centreEtched,rimEtched,collar));`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          #ifdef USE_IRIDESCENCE
            float fixedHeight=texture2D(baseHeight,vNormalMapUv).r;
            float raisedHeight=texture2D(artworkHeight,vNormalMapUv,blurBias).r;
            float height=mix(fixedHeight,raisedHeight,artworkStrength);
            // The baked height map encodes the recessed field near 80 and the highest relief near 244.
            float reliefHeight=clamp((255.*height-80.)/164.,0.,1.);
            material.iridescenceThickness=mix(iridescenceThicknessMinimum,iridescenceThicknessMaximum,reliefHeight);
            material.iridescence *= mix(filmCoverage.x,filmCoverage.y,collar) * filmVisibility(material.roughness);
            // Minting rises above bare metal (100/255); artwork rises above its recessed base.
            float rise=max(fixedHeight-100./255.,height-fixedHeight);
            material.iridescence *= coatingMask(smoothstep(1./255.,6./255.,rise));
          #endif`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(
          'mapN.xy *= normalScale;',
          `mapN = fixedN + 2.0 * artworkStrength * artworkDelta;
           if(baseFinish.x==3. || rimFinish.x==3. || inscriptionFinish.x==3. || imageFinish.x==3.){
             vec2 p=vNormalMapUv-vec2(.5);
             float radial=length(p),phase=radial*520.;
             float aa=1.-smoothstep(.6,3.14,fwidth(phase));
             mapN.xy+=normalize(p+vec2(.00001))*sin(phase)*.72*surface.y*aa;
           }
           mapN.xy *= normalScale;`
        ));
      wear.apply(shader);
    };
  }
  if (bases.length) buildCoin(coin,metal,centreRingMetal,faceMetals);
  const models = awardModels(coin);
  scene.add(models.root);
  models.root.visible = false;
  const rotation = models.root.rotation;
  let currentForm = 'coin', selected = 0, cardFace = 0, tiltPhase = 0;
  let previousTicket, previousAdmission, ticketTurn=null, tearStart=null;
  let animationTime=0, previousFrame=null;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let closed = false, frame = 0, visible = true;
  const events = new AbortController();
  let spinning = !motion.matches, previous = 0, queued = false, drag = null, live;

  function animateRelief(state, time) {
    if (state.lastFrame === null) return false;
    const elapsed = Math.min(64, Math.max(0, time - state.lastFrame));
    state.lastFrame = time;
    if (state.next) {
      state.phaseTime = motion.matches ? 0 : Math.min(0, state.phaseTime + elapsed);
      const t = -state.phaseTime / 480;
      state.strength.value = state.from * t * t * (3 - 2 * t);
      if (state.phaseTime === 0) {
        state.ink.value?.dispose();
        state.ink.value=new THREE.CanvasTexture(state.next.mask);
        state.artwork.image = state.next.map;
        state.artwork.needsUpdate = true;
        state.artworkHeight.value.image=state.next.height;
        state.artworkHeight.value.needsUpdate=true;
        state.next = null;
      }
    } else {
      state.phaseTime = Math.min(720, state.phaseTime + elapsed);
      const t = state.phaseTime / 720;
      state.strength.value = t * t * (3 - 2 * t);
    }
    if (motion.matches) state.strength.value = 1;
    if (state.strength.value === 1 && !state.next) state.lastFrame = null;
    return state.lastFrame !== null;
  }
  function draw() {
    if (queued || closed || !visible || document.hidden) return;
    queued = true;
    frame = requestAnimationFrame(timestamp => {
      queued = false;
      if (closed || !visible || document.hidden) { previousFrame=null; return; }
      // Count presented frames. A cold shader compile or a hidden tab must not swallow the tear.
      const passed = previousFrame === null ? 0 : Math.min(64, Math.max(0,timestamp-previousFrame));
      animationTime += passed;
      previousFrame=timestamp;
      const time=animationTime;
      if (!live && spinning && !drag && !ticketTurn) {
        if (previous) {
          const dt = Math.min(time - previous, 80);
          if (currentForm === 'coin') rotation.y += dt * .00020;
          else {
            const last = Math.sin(tiltPhase);
            tiltPhase += dt * .00062;
            rotation.y += .36 * (Math.sin(tiltPhase) - last);
          }
        }
        previous = time;
      } else previous = 0;
      let animating = models.animateFeed(time,motion.matches);
      if (currentForm==='ticket' && !animating) tearStart=null;
      if(ticketTurn){
        const elapsed=time-ticketTurn.start;
        const t=motion.matches?1:THREE.MathUtils.smoothstep(elapsed,720,1480);
        rotation.y=ticketTurn.fromY+t*ticketTurn.deltaY;
        rotation.x=THREE.MathUtils.lerp(ticketTurn.fromX,.08,t);
        if(t===1)ticketTurn=null;
        else animating=true;
      }
      for (const state of relief) if (animateRelief(state, time)) animating = true;
      if (live?.frame(passed/1000)) animating = true;
      renderer.render(scene, camera);
      if (animating || (!live && models.root.visible && spinning && !drag)) draw();
      else previousFrame=null;
    });
  }
  function setMotion(value) { spinning = value; previous = 0; live?.setMotion(value); draw(); }
  function reset() {
    if(live){live.reset(currentForm,currentForm==='coin'?selected:currentForm==='card'?cardFace:0);draw();return;}
    ticketTurn=null;
    tiltPhase = currentForm === 'card' ? Math.PI/2 : -.5;
    if (currentForm === 'coin') rotation.set(.13,selected*Math.PI-.29,-.035);
    else rotation.set(.08,(currentForm==='card'?cardFace*Math.PI:0)+.36*Math.sin(tiltPhase),-.045);
    previous=0; draw();
  }
  function showFace(index) {
    if(currentForm==='ticket'){
      if(live){live.showFace(index);return;}
      if(index===1 && ticketTurn)return;
      reset();rotation.y+=index*Math.PI;return;
    }
    if(currentForm==='card') cardFace=index;
    else if(currentForm==='coin') selected=index;
    else return;
    if(live)live.showFace(index);
    else reset();
  }
  function illuminate(deg) {
    if(live)return;
    const a = deg * Math.PI / 180;
    key.position.set(Math.cos(a) * -3.5, Math.sin(a) * 3.5, 1.8);
    scene.environmentRotation.z = a;
    draw();
  }
  if(!extend)listen();
  function listen(){
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || drag) return;
    ticketTurn=null;
    stage.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, {signal: events.signal});
  stage.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    rotation.y += (e.clientX - drag.x) * .01;
    rotation.x += (e.clientY - drag.y) * .01;
    drag.x = e.clientX; drag.y = e.clientY; draw();
  }, {signal: events.signal});
  stage.addEventListener('lostpointercapture', () => { drag = null; previous = 0; draw(); }, {signal: events.signal});
  stage.addEventListener('keydown', e => {
    if (e.target !== stage) return;
    const delta = { ArrowLeft: [0, -.13], ArrowRight: [0, .13], ArrowUp: [-.13, 0], ArrowDown: [.13, 0] }[e.key];
    if (!delta) return;
    ticketTurn=null;
    e.preventDefault(); rotation.x += delta[0]; rotation.y += delta[1]; draw();
  }, {signal: events.signal});
  }
  const resize = new ResizeObserver(() => {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    // At a new size a canvas is empty until it is drawn on, so do that before anyone sees it.
    if (live) { live.size(width, height); renderer.render(scene, camera); draw(); return; }
    camera.aspect = width / height;
    camera.position.z = 4.85 / Math.min(camera.aspect, 1);
    camera.updateProjectionMatrix(); draw();
  });
  resize.observe(stage);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; previousFrame=null; previous = 0; draw(); });
  visibility.observe(stage);
  document.addEventListener('visibilitychange', () => { previousFrame=null; previous=0; draw(); }, {signal: events.signal});
  live=extend?.({stage,renderer,scene,camera,key,root:models.root,coin,metals:[metal,centreRingMetal,...faceMetals],draw,signal:events.signal,calm:()=>motion.matches});
  reset();
  function updateBase(state,base){
    state.coverage.value.dispose();state.coverage.value=mintTexture(base);
    state.base.image=base.normal;state.base.needsUpdate=true;
    state.baseHeight.value.image=base.height;state.baseHeight.value.needsUpdate=true;
  }
  function setMint(bases) {
    for(const [index,state] of relief.entries()){
      const base=bases[index];
      copyMintBorder(state.artwork.image,base.normal);
      state.artwork.needsUpdate=true;
      copyMintBorder(state.artworkHeight.value.image,base.height);
      state.artworkHeight.value.needsUpdate=true;
      if(state.next){
        copyMintBorder(state.next.map,base.normal);
        copyMintBorder(state.next.height,base.height);
      }
      updateBase(state,base);
    }
    draw();
  }
  function refresh(updates) {
    const now = animationTime;
    const flatten = updates.some(({ index }) => relief[index].strength.value > 0);
    for (const update of updates) {
      const state = relief[update.index];
      state.next = update;
      state.from = state.strength.value;
      state.phaseTime = flatten ? -480 : 0;
      state.lastFrame = now;
    }
    draw();
  }
  function setFinish(target,mode,strength,shine) {
    finishes[target].value.set(finishModes[mode],strength,shine);
    draw();
  }
  function setStyle(form, artwork) {
    models.root.visible = Boolean(artwork);
    if (artwork && form === 'coin') {
      const centre=coinMetals[artwork.edition],rim=coinMetals[artwork.rimMetal];
      const coatCentre=artwork.iridescence==='centre' || artwork.iridescence==='both';
      const coatRim=artwork.iridescence==='rim' || artwork.iridescence==='both';
      filmCoverage.value.set(Number(coatCentre),Number(coatRim));
      filmArea.value=filmAreas[artwork.filmArea];
      metal.iridescence=Number(coatRim);
      centreRingMetal.iridescence=Number(coatCentre);
      for(const face of faceMetals) face.iridescence=Number(coatCentre || coatRim);
      centreEtched.value=centre.etched?1:0;
      rimEtched.value=rim.etched?1:0;
      metal.color.setHex(rim.color);
      metal.roughness=rimRoughness.value=rim.roughness;
      for (const material of [centreRingMetal,...faceMetals]) {
        material.color.setHex(centre.color);
        material.roughness=centre.roughness;
      }
    }
    const ticket=form==='ticket'?artwork?.ticket:undefined;
    const admission=ticket?.admission;
    const sameTicket=!!ticket && ticket.serial===previousTicket;
    const redeeming=sameTicket && !!admission && !previousAdmission;
    if (redeeming) tearStart=animationTime;
    else if (!sameTicket || !admission) tearStart=null;
    if (artwork) models.show(form,{...artwork,tearStart,redraw:draw});
    if (artwork) live?.dress(form,artwork);
    if (form !== currentForm) {
      currentForm=form;
      reset();
    }
    // Reveal the stamped reverse only after the stub starts to leave. Manual
    // rotation takes over immediately, including during the automatic turn.
    if(live){
      if(redeeming)live.redeem();
      else if(ticket && (!sameTicket || !!admission!==!!previousAdmission))live.showFace(admission?1:0,true);
    } else if(redeeming){
      const delta=Math.PI-.14-rotation.y;
      ticketTurn={start:tearStart,fromX:rotation.x,fromY:rotation.y,deltaY:Math.atan2(Math.sin(delta),Math.cos(delta))};
    } else if(ticket && (!sameTicket || !!admission!==!!previousAdmission)){
      reset();
      if(admission)rotation.y+=Math.PI;
    }
    previousTicket=ticket?.serial;
    previousAdmission=admission;
    draw();
  }
  function flip() { if(live){live.flip();return;} ticketTurn=null;rotation.y+=Math.PI; draw(); }
  function setWear(strengths){
    wear.set(strengths);
    draw();
  }
  function destroy() {
    closed = true;
    cancelAnimationFrame(frame);
    events.abort();
    visibility.disconnect();
    resize.disconnect();
    live?.destroy();
    models.show('coin', {});
    coin.traverse(part => part.geometry?.dispose());
    for (const material of [metal, centreRingMetal, ...faceMetals]) material.dispose();
    for (const state of relief) {
      for (const texture of [state.base, state.artwork, state.coverage.value, state.baseHeight.value, state.artworkHeight.value, state.ink.value]) texture?.dispose();
    }
    wear.dispose();
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { destroy, setMotion, reset, showFace, illuminate, refresh, setMint, setFinish, setWear, setStyle, flip, live };
}
