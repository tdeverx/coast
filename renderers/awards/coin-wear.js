import * as THREE from 'three';
import {canvas} from './artwork.js';

export const wearStyles={hairline:'Hairline scratches',circulated:'Circulation scuffs'};

function drawWear(style,size){
  const ctx=canvas(size).getContext('2d');
  let seed=1709;
  // A given finish always puts the same marks back in the same places.
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  ctx.fillStyle='black';
  ctx.fillRect(0,0,size,size);
  ctx.lineCap='round';
  const circulated=style==='circulated';
  const count=circulated?1150:290;
  for(let i=0;i<count;i++){
    const angle=random()*Math.PI*2;
    const length=circulated?2+random()**3*54:9+random()**2*115;
    const x=random()*(size+length)-length/2,y=random()*(size+length)-length/2;
    ctx.strokeStyle='rgba(255,255,255,'+(.14+random()*.82)+')';
    ctx.lineWidth=(circulated?.7:.5)+random()*(circulated?1.8:1);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);
    ctx.stroke();
  }
  if(circulated){
    for(let i=0;i<5300;i++){
      ctx.fillStyle='rgba(255,255,255,'+(.1+random()*.5)+')';
      ctx.beginPath();ctx.ellipse(random()*size,random()*size,.6+random()*2,.4+random(),random()*Math.PI,0,2*Math.PI);
      ctx.fill();
    }
  }
  return ctx.getImageData(0,0,size,size).data;
}

function wearMap(){
  const size=768;
  const pixels=new Uint8Array(size*size*2);
  // One channel per slider lets both patterns share the same texture samples.
  for(const [channel,style] of Object.keys(wearStyles).entries()){
    const marks=drawWear(style,size);
    for(let i=0;i<size*size;i++) pixels[2*i+channel]=marks[4*i];
  }
  const texture=new THREE.DataTexture(pixels,size,size,THREE.RGFormat);
  texture.flipY=true;
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function coinWear(){
  const pattern={value:null},levels={value:new THREE.Vector2()};
  function set(strengths){
    levels.value.fromArray(strengths);
    if(!pattern.value && strengths.some(value=>value>0)) pattern.value=wearMap();
  }
  function apply(shader){
    shader.uniforms.wearMap=pattern;
    shader.uniforms.wearLevels=levels;
    shader.vertexShader='varying vec3 wearPosition;\nvarying vec3 wearNormal;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        wearPosition=position;
        wearNormal=normal;`);
    shader.fragmentShader='uniform sampler2D wearMap;\nuniform vec2 wearLevels;\nvarying vec3 wearPosition;\nvarying vec3 wearNormal;\n'+shader.fragmentShader
      .replace('#include <clearcoat_normal_fragment_begin>',`
        float wearAmount=max(wearLevels.x,wearLevels.y);
        if(wearAmount>0.){
          // Blend planar projections so fine marks also wrap the edge and raised rims.
          vec3 weights=pow(abs(normalize(wearNormal)),vec3(4.));
          weights/=dot(weights,vec3(1.));
          vec3 p=wearPosition*.46+.5;
          vec2 patterns=weights.x*texture2D(wearMap,p.yz).rg
                       +weights.y*texture2D(wearMap,p.zx).rg
                       +weights.z*texture2D(wearMap,p.xy).rg;
          float marks=dot(wearLevels,patterns);
          roughnessFactor=mix(roughnessFactor,.65,min(1.,.045*wearAmount+.60*marks));
          float height=-.0018*marks;
          vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec3 across=cross(dy,normal),along=cross(normal,dx);
          float determinant=dot(dx,across);
          vec3 gradient=dFdx(height)*across+dFdy(height)*along;
          normal=normalize(normal-sign(determinant)*gradient/max(abs(determinant),1e-8));
        }
        #include <clearcoat_normal_fragment_begin>`);
  }
  return {set,apply,dispose:()=>pattern.value?.dispose()};
}
