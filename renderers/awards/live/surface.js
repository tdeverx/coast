import * as THREE from 'three';
import {bendShader,suppleGeometry} from './bend.js';

// What light does on an award besides its own finish: loose glitter, a band of light that passes, and the warmth of the lamp.
// It is added to whatever a material already is, so a print or a metal stays what it was.
const glitterShader=`
  uniform vec3 liveTint;
  uniform vec4 liveGlitter; // how much, how much of the rainbow, the angle of the light, the band of light
  uniform vec3 liveColour;
  uniform mat3 liveView;
  varying vec3 livePoint;
  varying vec3 liveNormal;
  vec3 liveHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yxz+33.33);
    return fract((q.xxy+q.yzz)*q.zyx);
  }
  vec3 liveFlakes(vec2 at,vec3 normal,vec3 eye,float seed){
    vec2 cell=floor(at),inside=fract(at)-.5;
    vec3 h=liveHash(cell+seed);
    float there=step(h.z,liveGlitter.x);
    float r=.10+.20*h.y*h.y;
    // As small as a pixel it would only flicker, so there it fades.
    float blur=max(fwidth(at.x),fwidth(at.y));
    // Cut from foil, so it has corners: every flake is turned its own way.
    vec2 d=inside-(h.xy-.5)*.55;
    float a0=h.x*6.283;d=abs(mat2(cos(a0),-sin(a0),sin(a0),cos(a0))*d);
    float flake=(1.-smoothstep(r-blur,r+blur*.6,max(d.x*.866+d.y*.5,d.y)))*(1.-smoothstep(.45,.95,blur));
    if(there*flake<=0.)return vec3(0.);
    vec3 lie=liveHash(cell+seed+17.)-.5;
    vec3 facing=normalize(liveView*(normal+lie*1.15));
    float flash=0.;
    for(int i=0;i<5;i++){
      float a=liveGlitter.z+float(i)*1.2566;
      vec3 half_=normalize(vec3(-cos(a)*.75,sin(a)*.75,.35+.3*float(i))+eye);
      flash+=pow(max(dot(facing,half_),0.),520.);
    }
    vec3 colour=mix(liveColour,.5+.5*cos(6.283*(h.x+h.y+dot(facing.xy,vec2(1.4))+vec3(0.,.67,.33))),liveGlitter.y);
    // Most lie dark. The few that face the light are as bright as it.
    return colour*(.018+8.*flash)*flake;
  }`;
const glitterLight=`
  {
    vec3 n=normalize(liveNormal);
    #ifdef FLIP_SIDED
      n=-n;
    #endif
    vec3 eye=normalize(vViewPosition);
    outgoingLight*=liveTint;
    if(liveGlitter.x>0.){
      // Round the edge of a coin it lies along the edge.
      vec2 at=abs(n.z)>.5?livePoint.xy:vec2(atan(livePoint.y,livePoint.x),livePoint.z);
      float side=n.z<0.?91.:0.;
      outgoingLight+=liveFlakes(at*47.,n,eye,side)+.8*liveFlakes(at*83.+7.3,n,eye,side+41.);
    }
    if(abs(liveGlitter.w)<3.){
      float away=(livePoint.x*sign(n.z+.001)+livePoint.y*.45-liveGlitter.w)/.17;
      float band=exp(-away*away)+.35*exp(-pow(away-3.,2.)*3.);
      outgoingLight+=band*(outgoingLight*1.1+liveTint*.13);
    }
  }`;

export function createSurface(){
  const shared={liveBend:{value:new THREE.Vector3()},liveTint:{value:new THREE.Vector3(1,1,1)},
    liveGlitter:{value:new THREE.Vector4(0,0,0,9)},liveColour:{value:new THREE.Color(1,1,1)},liveView:{value:new THREE.Matrix3()}};
  const done=new WeakSet();
  let pieces=[];
  const place={liveTo:new THREE.Matrix4(),liveFrom:new THREE.Matrix4()};

  function coat(material,own){
    if(done.has(material))return;
    done.add(material);
    const before=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,shared,own);
      shader.vertexShader=`uniform mat4 liveTo;\nuniform mat4 liveFrom;\nvarying vec3 livePoint;\nvarying vec3 liveNormal;\n${bendShader}\n`+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          livePoint=(liveTo*vec4(position,1.)).xyz;
          liveNormal=normalize(mat3(liveTo)*objectNormal);
          objectNormal=normalize(mat3(liveFrom)*liveBentNormal(livePoint,liveNormal));`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          if(dot(liveBend,liveBend)>0.)transformed=(liveFrom*vec4(liveBent(livePoint),1.)).xyz;`);
      shader.fragmentShader=glitterShader+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',glitterLight+'\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey=()=>key+'/live';
    material.needsUpdate=true;
  }
  const own=()=>({liveTo:{value:new THREE.Matrix4()},liveFrom:{value:new THREE.Matrix4()}});
  /** `flat` is a sheet, which gets the triangles to bend with. */
  function dress(object,flat){
    pieces=pieces.filter(({part})=>part.parent&&!flat);
    object.updateWorldMatrix(true,true);
    const box=new THREE.Box3();
    object.traverse(part=>{
      if(!part.isMesh||part.userData.live)return;
      part.geometry.computeBoundingBox();
      if(flat){
        const {min,max}=part.geometry.boundingBox,supple=suppleGeometry(part.geometry,Math.min(max.x-min.x,max.y-min.y));
        part.geometry.dispose();part.geometry=supple;
        part.frustumCulled=false;
      }
      const at=own();
      coat(part.material,at);
      pieces.push({part,at});
      box.expandByObject(part);
    });
    return box;
  }
  /** Where every piece is in the award right now. */
  function follow(root){
    for(const {part,at} of pieces){
      place.liveTo.identity();
      for(let one=part;one&&one!==root;one=one.parent){one.updateMatrix();place.liveTo.premultiply(one.matrix);}
      at.liveTo.value.copy(place.liveTo);
      at.liveFrom.value.copy(place.liveTo).invert();
    }
  }
  return {shared,coat,dress,follow};
}
