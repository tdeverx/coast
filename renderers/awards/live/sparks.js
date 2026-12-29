import * as THREE from 'three';
import {bendShader} from './bend.js';

const STARS=110,DUST=130,BURST=320;
let seed=7;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

const starShape=`
  // Four long rays and a bright middle.
  float liveStar(vec2 p){
    vec2 q=abs(p);
    float ray=(exp(-q.y*34.)*pow(max(0.,1.-q.x),2.2)+exp(-q.x*34.)*pow(max(0.,1.-q.y),2.2));
    return ray*.95+1.3*exp(-dot(p,p)*46.)+.16*exp(-dot(p,p)*7.);
  }`;
const base={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};

/** Stars that light up on an award where it catches the light. They lie on it and bend and turn with it. */
export function createStars(shared,screen){
  const uniforms=()=>({...shared,...screen,liveTo:{value:new THREE.Matrix4()}});
  function material(){
    return new THREE.ShaderMaterial({...base,depthTest:false,uniforms:uniforms(),
      vertexShader:`
        attribute vec4 star; // how it lies, and its own number
        uniform mat4 liveTo,liveRoot;uniform vec4 liveGlitter;uniform mat3 liveView;
        uniform float liveStars,liveTime,livePixels;
        varying float glow;varying float number;
        ${bendShader}
        void main(){
          vec3 p=(liveTo*vec4(position,1.)).xyz;
          vec3 n=normalize(liveBentNormal(p,vec3(0.,0.,normal.z)));
          vec3 at=liveBent(p)+n*.004;
          vec4 seen=liveRoot*vec4(at,1.);
          vec3 facing=normalize(liveView*(n+star.xyz*.7)),eye=normalize(-seen.xyz);
          float flash=0.;
          for(int i=0;i<5;i++){
            float a=liveGlitter.z+float(i)*1.2566;
            flash+=pow(max(dot(facing,normalize(vec3(-cos(a)*.75,sin(a)*.75,.35+.3*float(i))+eye)),0.),90.);
          }
          float turn=sin(liveTime*(.5+star.w*.9)+star.w*71.);
          glow=min(1.,flash*(.7+.3*sin(liveTime*7.+star.w*50.))+pow(max(turn,0.),40.)*.85);
          glow*=smoothstep(.02,.3,dot(normalize(liveView*n),eye))*step(fract(star.w*13.7),liveStars);
          number=star.w;
          gl_Position=projectionMatrix*seen;
          gl_PointSize=glow<.03?0.:livePixels*(.11+.34*pow(fract(star.w*5.3),2.5))*(.4+.6*glow);
        }`,
      fragmentShader:`
        uniform vec3 liveColour;uniform vec4 liveGlitter;varying float glow;varying float number;
        ${starShape}
        void main(){
          float light=liveStar(gl_PointCoord*2.-1.)*glow;
          if(light<.004)discard;
          vec3 colour=mix(liveColour,.55+.45*cos(6.283*(number*3.+vec3(0.,.67,.33))),liveGlitter.y);
          gl_FragColor=vec4(mix(colour,vec3(1.),min(1.,light*.75)),min(1.,light));
        }`});
  }
  /** `allowed` says whether a point is still on the award, for a ticket with a piece torn off. */
  function on(face,back,many,allowed){
    const from=face.geometry.attributes.position,points=[],areas=[];
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    let all=0;
    for(let i=0;i<from.count;i+=3){
      a.fromBufferAttribute(from,i);b.fromBufferAttribute(from,i+1).sub(a);c.fromBufferAttribute(from,i+2).sub(a);
      areas.push(all+=b.cross(c).length());
    }
    for(let tries=0;points.length<many&&tries<many*6;tries++){
      const want=random()*all,i=3*areas.findIndex(sum=>sum>=want);
      if(i<0)continue;
      let u=random(),v=random();
      if(u+v>1){u=1-u;v=1-v;}
      a.fromBufferAttribute(from,i);b.fromBufferAttribute(from,i+1).sub(a);c.fromBufferAttribute(from,i+2).sub(a);
      a.addScaledVector(b,u).addScaledVector(c,v);
      if(allowed(a))points.push(a.clone());
    }
    return cloud(points,back,face.parent,face.position);
  }
  function cloud(points,back,parent,offset){
    const geometry=new THREE.BufferGeometry().setFromPoints(points);
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(points.flatMap(()=>[0,0,back?-1:1]),3));
    geometry.setAttribute('star',new THREE.Float32BufferAttribute(points.flatMap(()=>[random()-.5,random()-.5,random()-.5,random()]),4));
    const stars=new THREE.Points(geometry,material());
    stars.frustumCulled=false;stars.renderOrder=2;
    if(offset)stars.position.copy(offset);
    parent.add(stars);
    return stars;
  }
  const disc=(z,many)=>Array.from({length:many},()=>{const r=.97*Math.sqrt(random()),a=random()*Math.PI*2;return new THREE.Vector3(r*Math.cos(a),r*Math.sin(a),z);});
  return {on,coin:(coin,z)=>[cloud(disc(z,STARS),false,coin),cloud(disc(-z,STARS),true,coin)],many:STARS};
}

/** What hangs in the air round an award, and what flies off when it arrives. */
export function createAir(shared,screen){
  const place=many=>{
    const geometry=new THREE.BufferGeometry(),at=[],own=[];
    for(let i=0;i<many;i++){
      at.push(random()*2-1,random()*2-1,random()*2-1);
      own.push(random(),random(),random(),random());
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
    geometry.setAttribute('own',new THREE.Float32BufferAttribute(own,4));
    return geometry;
  };
  const burst={value:-1};
  const dust=new THREE.Points(place(DUST),new THREE.ShaderMaterial({...base,uniforms:{...shared,...screen},
    vertexShader:`
      attribute vec4 own;uniform float liveTime,liveDust,livePixels;varying float glow;varying float number;
      void main(){
        float t=liveTime*(.02+.035*own.x);
        vec3 p=vec3(position.x*2.1+.16*sin(t*5.+own.y*20.),mod(position.y+t+1.,2.)*1.7-1.7,position.z*1.25+.12*cos(t*4.+own.z*20.));
        vec4 seen=viewMatrix*vec4(p,1.);
        float edge=smoothstep(1.7,1.2,abs(p.y));
        glow=edge*(.18+.82*pow(.5+.5*sin(liveTime*(.6+1.5*own.y)+own.w*40.),5.))*step(own.w,liveDust);
        number=own.z;
        gl_Position=projectionMatrix*seen;
        gl_PointSize=glow<.01?0.:livePixels*(.012+.026*own.x*own.x)*4.85/-seen.z;
      }`,
    fragmentShader:`
      uniform vec3 liveColour;uniform vec3 liveTint;uniform vec4 liveGlitter;varying float glow;varying float number;
      void main(){
        float light=glow*exp(-dot(gl_PointCoord*2.-1.,gl_PointCoord*2.-1.)*4.);
        if(light<.01)discard;
        gl_FragColor=vec4(liveTint*mix(liveColour,.55+.45*cos(6.283*(number+vec3(0.,.67,.33))),liveGlitter.y),light);
      }`}));
  const flying=new THREE.Points(place(BURST),new THREE.ShaderMaterial({...base,uniforms:{...shared,...screen,burst},
    vertexShader:`
      attribute vec4 own;uniform float burst,livePixels;varying float glow;varying float number;varying float turn;
      void main(){
        vec3 way=normalize(vec3(position.xy,position.z*.6)+.001);
        float speed=2.2+5.2*own.x*own.x,slows=2.1+1.4*own.y;
        // Thrown out, held back by the air, and then it sinks.
        vec3 p=way*(.55+speed*(1.-exp(-slows*burst))/slows);
        p.y-=.42*burst*burst*(.5+.5*own.z);
        p.x+=.05*sin(burst*6.+own.w*30.);
        vec4 seen=viewMatrix*vec4(p,1.);
        float lasts=1.4+1.5*own.w;
        glow=(1.-smoothstep(lasts*.5,lasts,burst))*(.3+.7*abs(sin(burst*(5.+9.*own.z)+own.w*30.)));
        number=own.y;turn=own.w*6.283+burst*3.;
        gl_Position=projectionMatrix*seen;
        gl_PointSize=glow<.01?0.:livePixels*(.03+.15*own.z*own.z*own.z)*4.85/max(.6,-seen.z);
      }`,
    fragmentShader:`
      uniform vec3 liveColour;uniform vec4 liveGlitter;varying float glow;varying float number;varying float turn;
      ${starShape}
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
        float light=max(liveStar(p),1.-smoothstep(.2,.34,max(abs(p.x)*1.6,abs(p.y))))*glow;
        if(light<.01||length(p)>1.)discard;
        vec3 colour=mix(liveColour,.55+.45*cos(6.283*(number+vec3(0.,.67,.33))),liveGlitter.y);
        gl_FragColor=vec4(mix(colour,vec3(1.),.35*light),min(1.,light));
      }`}));
  for(const one of [dust,flying]){one.frustumCulled=false;one.renderOrder=3;one.visible=false;}
  return {dust,flying,burst,lasts:2.9,destroy(){for(const one of [dust,flying]){one.geometry.dispose();one.material.dispose();}}};
}
