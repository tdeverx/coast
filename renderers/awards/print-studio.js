import * as THREE from 'three';
import {estimateDepth} from './depth.js';

// Work in print pixels for both die lines and artwork, then scale the mesh into the studio.
export function sheet(w,h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas.getContext('2d');
}

export function ink(g,color,x,y,w,h) {
  g.fillStyle=color;
  g.fillRect(x,y,w,h);
}

export function type(g,text,x,y,font,color,maxWidth) {
  g.font=font; g.fillStyle=color;
  g.fillText(text,x,y,maxWidth);
}

export function photo(g,art,x,y,w,h) {
  const frame=art.frame, srcW=frame.width*art.widthFraction, srcH=frame.height*art.heightFraction;
  const scale=Math.max(w/srcW,h/srcH);
  const sw=w/scale, sh=h/scale;
  g.drawImage(frame,(frame.width-sw)/2,(frame.height-sh)/2,sw,sh,x,y,w,h);
}

export function logo(g,art,x,y,w,h) {
  const size=Math.min(w/art.widthFraction,h/art.heightFraction);
  g.drawImage(art.frame,x+(w-size)/2,y+(h-size)/2,size,size);
}

export function tex(g,color=true) {
  const texture = new THREE.CanvasTexture(g.canvas);
  if (color) texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function print(g,options={}) {
  return new THREE.MeshStandardMaterial({map:tex(g),roughness:.76,...options});
}

export function rounded(path,x,y,w,h,r) {
  path.moveTo(x+r,y); path.lineTo(x+w-r,y); path.quadraticCurveTo(x+w,y,x+w,y+r);
  path.lineTo(x+w,y+h-r); path.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  path.lineTo(x+r,y+h); path.quadraticCurveTo(x,y+h,x,y+h-r);
  path.lineTo(x,y+r); path.quadraticCurveTo(x,y,x+r,y);
  return path;
}

export function makeSheet(outline,w,h,depth,width,front,back,edge,curveSegments=5) {
  const group=new THREE.Group();
  const body=new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments});
  // Only the walls of the die cut receive edge ink. The faces get separate prints.
  const walls=body.groups.find(g=>g.materialIndex===1);
  body.setDrawRange(walls.start,walls.count);
  group.add(new THREE.Mesh(body,new THREE.MeshStandardMaterial({color:edge,roughness:.8})));
  for (const [reverse,material] of [front,back].entries()) {
    const face=new THREE.ShapeGeometry(outline,curveSegments);
    const pos=face.attributes.position, uv=face.attributes.uv;
    for(let i=0;i<pos.count;i++) uv.setXY(i,reverse?1-pos.getX(i)/w:pos.getX(i)/w,pos.getY(i)/h);
    material.side=reverse?THREE.BackSide:THREE.FrontSide;
    const mesh=new THREE.Mesh(face,material);
    mesh.position.z=reverse?0:depth;
    group.add(mesh);
  }
  for(const mesh of group.children) mesh.position.add(new THREE.Vector3(-w/2,-h/2,-depth/2));
  group.scale.setScalar(width/w);
  return group;
}

// A repeating tile keeps paper fibres stable as the object tilts or the artwork changes.
export function paperGrain(g,x,y,w,h,linen=false) {
  const tile=sheet(96,96);
  let seed=1937;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<950;i++) {
    ink(tile,i%2?'#321d1520':'#fff7da34',random()*96,random()*96,1+random()*3,1);
  }
  if(linen) {
    for(let i=0;i<96;i+=4) {
      ink(tile,'#fff0d22a',i,0,1,96);
      ink(tile,'#32152424',0,i,96,1);
    }
  }
  ink(g,g.createPattern(tile.canvas,'repeat'),x,y,w,h);
}

// Use the scene's luminance and local edges as a two-colour print plate.
export function linePrint(g,x,y,w,h,paper,inkColor,engraved=false) {
  const pixels=g.getImageData(x,y,w,h), rgba=pixels.data;
  const luma=new Float32Array(w*h);
  for(let i=0;i<luma.length;i++) luma[i]=(.2126*rgba[i*4]+.7152*rgba[i*4+1]+.0722*rgba[i*4+2])/255;
  for(let row=0;row<h;row++) for(let col=0;col<w;col++) {
    const i=row*w+col, tone=luma[i];
    const dx=luma[row*w+Math.min(col+2,w-1)]-luma[row*w+Math.max(col-2,0)];
    const dy=luma[Math.min(row+2,h-1)*w+col]-luma[Math.max(row-2,0)*w+col];
    const wave=engraved?Math.sin(row*.023)*9:0;
    const hatch=(col+row*(engraved ? .32 : .91)+wave)%8 < (1-tone)*4.8;
    const cross=tone<.48 && (w+h+col-row*.83)%9 < (.48-tone)*6;
    const coverage=Math.min(1,Math.hypot(dx,dy)*2.9+(hatch ? .70 : 0)+(cross ? .45 : 0)+(1-tone)*.36);
    for(let k=0;k<3;k++) rgba[4*i+k]=paper[k]+(inkColor[k]-paper[k])*coverage;
  }
  g.putImageData(pixels,x,y);
}

export function tintLogo(g,low,high,foilCoverage) {
  const pixels=g.getImageData(0,0,g.canvas.width,g.canvas.height);
  const p=pixels.data;
  const coverage=foilCoverage?.createImageData(pixels.width,pixels.height);
  for(let i=0;i<p.length;i+=4) {
    const tone=Math.sqrt((p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722)/255);
    if(coverage)coverage.data[i+3]=p[i+3]*(.28+.72*tone);
    for(let k=0;k<3;k++) p[i+k]=low[k]+(high[k]-low[k])*tone;
  }
  g.putImageData(pixels,0,0);
  if(coverage)foilCoverage.putImageData(coverage,0,0);
}

export function logoMask(g) {
  const mask=sheet(g.canvas.width,g.canvas.height);
  mask.drawImage(g.canvas,0,0);
  mask.globalCompositeOperation='source-in';
  ink(mask,'white',0,0,mask.canvas.width,mask.canvas.height);
  mask.globalCompositeOperation='destination-over';
  ink(mask,'black',0,0,mask.canvas.width,mask.canvas.height);
  return mask;
}

// RGB stores clearcoat, roughness and metalness in Three's respective map channels.
const coatings={
  matte:'rgb(0,222,0)',satin:'rgb(150,103,0)',glossy:'rgb(255,32,0)',
  foil:'rgb(0,55,255)',pearl:'rgb(255,84,0)',holographic:'rgb(0,217,0)',prismatic:'rgb(0,217,0)'
};
export const finishNames=Object.keys(coatings);
const opticalInks={pearl:'#ff0000',prismatic:'#00ff00',holographic:'#0000ff'};

// In print order. The four height channels follow this order too.
const cardLayers=['stock','feature','trim','lettering'];

function printRegions(masks,colors){
  const {width,height}=masks.feature.canvas;
  const map=sheet(width,height),layer=sheet(width,height);
  ink(map,colors.stock,0,0,width,height);
  for(const key of Object.keys(masks)){
    layer.clearRect(0,0,width,height);
    layer.drawImage(masks[key].canvas,0,0);
    layer.globalCompositeOperation='source-in';
    ink(layer,colors[key],0,0,width,height);
    layer.globalCompositeOperation='source-over';
    map.drawImage(layer.canvas,0,0);
  }
  return map;
}

export function printCardFace(base,{settings,lettering,stamp,box,scene,second,logoPlate,logoInk,foilCoverage,redraw}){
  const {width,height}=base.canvas;
  const aperture=logoPlate||sheet(width,height);
  if(!logoPlate)ink(aperture,'white',...box);
  const masks={feature:aperture,...(logoInk && {logo:logoInk}),trim:stamp,lettering};
  const layers=['stock',...Object.keys(masks)];
  const finishes=layers.map(key=>settings[key].finish);
  function finishMap(palette,regions=masks){
    const colors=Object.fromEntries(layers.map(key=>[key,palette[settings[key].finish]||'black']));
    return tex(printRegions(regions,colors),false);
  }
  // Preserve the original graduated metal deposit inside ticket wordmarks.
  const packed=finishMap(coatings,foilCoverage?{...masks,logo:foilCoverage}:masks);
  const metallic=finishes.includes('foil');
  const face=new THREE.MeshPhysicalMaterial({
    map:tex(base),roughness:1,roughnessMap:packed,metalness:metallic?1:0,metalnessMap:metallic?packed:null,
    clearcoat:1,clearcoatMap:packed,clearcoatRoughness:1,clearcoatRoughnessMap:packed
  });

  if(layers.every(key=>settings[key].relief==='flat') && finishes.every(f=>!Object.hasOwn(opticalInks,f))){
    if(second)applyCardLenses(face,second.print);
    return face;
  }

  // Keep separate heights until shading so opposite strikes can coexist.
  const data=new Uint8Array(width*height*4);
  const heights=new THREE.DataTexture(data,width,height);
  heights.flipY=true;heights.minFilter=THREE.LinearMipmapLinearFilter;
  heights.magFilter=THREE.LinearFilter;heights.generateMipmaps=true;heights.anisotropy=4;
  const depths=new THREE.Vector4();
  cardLayers.forEach((key,index)=>{
    const {depth,relief}=settings[key];
    depths.setComponent(index,relief==='flat'?0:relief==='raised'?depth:-depth);
  });
  const plate=sheet(width,height);
  const secondPlate=second && sheet(width,height);
  const secondHeight=secondPlate && tex(secondPlate,false);
  function writeHeight(key,image=scene,alternateOnly=false){
    const index=cardLayers.indexOf(key);
    const colors=Object.fromEntries(layers.map(layer=>[layer,layer===key?'white':'black']));
    const mask=printRegions(masks,colors);
    ink(plate,'black',0,0,width,height);
    plate.save();plate.filter='blur(1.6px)';
    plate.drawImage(mask.canvas,0,0);plate.restore();
    if(key==='feature' && image){
      const picture=sheet(width,height);
      picture.filter='grayscale(1) blur(1px)';
      if(image.depthFrame)photo(picture,{...image,frame:image.depthFrame},...box);
      picture.globalAlpha=image.depthFrame?30/130:1;photo(picture,image,...box);
      plate.save();plate.globalCompositeOperation='multiply';
      plate.drawImage(picture.canvas,0,0);plate.restore();
    }else if(key==='stock'){
      const grain=sheet(width,height);
      ink(grain,'#aaa',0,0,width,height);paperGrain(grain,0,0,width,height);
      plate.save();plate.globalCompositeOperation='multiply';
      plate.drawImage(grain.canvas,0,0);plate.restore();
    }
    if(alternateOnly){
      secondPlate.drawImage(plate.canvas,0,0);secondHeight.needsUpdate=true;
      return;
    }
    const pixels=plate.getImageData(0,0,width,height).data;
    if(key==='logo'){
      // Logo ink and exposed stock occupy separate regions. Pack their signed
      // relief into one channel. The constant midpoint drops out of the slope.
      const stockDepth=depths.x;
      const logoDepth=(settings.logo.relief==='raised'?1:-1)*settings.logo.depth;
      for(let i=0;i<pixels.length;i+=4)data[i]=Math.round(127.5+.5*(data[i]*stockDepth+pixels[i]*logoDepth));
      depths.x=2;
    }else{
      for(let i=0;i<pixels.length;i+=4)data[i+index]=pixels[i];
    }
    heights.needsUpdate=true;
  }
  const diffraction=finishes.some(f=>f==='holographic'||f==='prismatic');
  const hasRelief=layers.some(key=>settings[key].relief!=='flat');
  for(const key of cardLayers){
    if(settings[key].relief!=='flat'||(key==='feature' && diffraction))writeHeight(key);
  }
  if(logoInk && settings.logo.relief!=='flat')writeHeight('logo');
  const pearl=finishes.includes('pearl');
  if(pearl||diffraction){
    const mask=finishMap(opticalInks);
    face.addEventListener('dispose',()=>mask.dispose());
    if(pearl){
      face.iridescence=.65;face.iridescenceMap=mask;face.iridescenceIOR=1.45;
      face.iridescenceThicknessRange=[160,380];
    }
    if(diffraction)applyDiffraction(face,mask,heights,width,height);
  }
  if(hasRelief){
    face.normalMap=heights;
    const applyFinish=face.onBeforeCompile;
    face.customProgramCacheKey=()=>diffraction?'layer-relief-diffraction':'layer-relief';
    face.onBeforeCompile=shader=>{
      applyFinish.call(face,shader);
      shader.uniforms.layerDepths={value:depths};
      shader.uniforms.layerStep={value:new THREE.Vector2(2/width,2/height)};
      shader.fragmentShader='uniform vec4 layerDepths;\nuniform vec2 layerStep;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_maps>',`
          vec2 uvHeight=vNormalMapUv;
          vec2 du=vec2(layerStep.x,0.),dv=vec2(0.,layerStep.y);
          vec4 dx=texture2D(normalMap,uvHeight-du)-texture2D(normalMap,uvHeight+du);
          vec4 dy=texture2D(normalMap,uvHeight-dv)-texture2D(normalMap,uvHeight+dv);
          normal=normalize(tbn*vec3(8.*dot(dx,layerDepths),8.*dot(dy,layerDepths),1.));
        `).replace('#include <clearcoat_normal_fragment_maps>','clearcoatNormal=normal;');
    };
  }
  let disposed=false;
  face.addEventListener('dispose',()=>{disposed=true;heights.dispose();});
  if(second){
    if(settings.feature.relief!=='flat'||diffraction)writeHeight('feature',second.scene,true);
    applyCardLenses(face,second.print,secondHeight);
  }
  function refinePicture(image,alternateOnly){
    if(!image || image.depthFrame || (settings.feature.relief==='flat' && !diffraction))return;
    estimateDepth(image.frame).then(depth=>{
      image.depthFrame=depth;
      if(!disposed){writeHeight('feature',image,alternateOnly);redraw();}
    },()=>{/* The luminance relief stays active if depth estimation is unavailable. */});
  }
  refinePicture(scene,false);
  if(second)refinePicture(second.scene,true);
  return face;
}

// The two prints share registration marks and lettering. The lenticular grooves
// select their picture ink and relief together according to the viewing angle.
function applyCardLenses(face,secondPrint,secondHeight){
  const secondMap=tex(secondPrint);
  const previous=face.onBeforeCompile,cacheKey=face.customProgramCacheKey();
  face.customProgramCacheKey=()=>cacheKey+'-lenticular';
  face.onBeforeCompile=(shader,renderer)=>{
    previous.call(face,shader,renderer);
    shader.uniforms.secondPrint={value:secondMap};
    shader.vertexShader='varying vec3 lensAxis;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lensAxis=normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.));');
    let fragment=shader.fragmentShader;
    if(secondHeight){
      shader.uniforms.secondHeight={value:secondHeight};
      fragment=fragment.replaceAll('texture2D(normalMap,','lensHeight(normalMap,')
        .replaceAll('texture2D(foilHeight,','lensHeight(foilHeight,');
      fragment=`uniform sampler2D secondHeight;
        vec4 lensHeight(sampler2D firstHeight,vec2 uv){
          vec4 sampleHeight=texture2D(firstHeight,uv);
          sampleHeight.g=mix(sampleHeight.g,texture2D(secondHeight,uv).r,lensMix);
          return sampleHeight;
        }
      `+fragment;
    }
    shader.fragmentShader='varying vec3 lensAxis;\nuniform sampler2D secondPrint;\nfloat lensMix;\n'+fragment
      .replace('#include <map_fragment>',`
        float lensAngle=dot(normalize(vViewPosition),normalize(lensAxis));
        float groove=sin(vMapUv.x*6.283185*105.0);
        lensMix=smoothstep(-0.105,0.105,lensAngle+groove*0.045);
        diffuseColor*=mix(texture2D(map,vMapUv),texture2D(secondPrint,vMapUv),lensMix);
      `);
  };
  face.addEventListener('dispose',()=>{secondMap.dispose();secondHeight?.dispose();});
}

function applyDiffraction(face,mask,heightMap,width,height){
  face.customProgramCacheKey=()=>'card-diffraction';
  face.onBeforeCompile=shader=>{
    shader.uniforms.foilHeight={value:heightMap};
    shader.uniforms.foilStep={value:new THREE.Vector2(2/width,2/height)};
    shader.uniforms.inkMask={value:mask};
    shader.vertexShader='varying vec3 foilAxis;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n foilAxis=normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.));');
    shader.fragmentShader='uniform sampler2D foilHeight;\nuniform vec2 foilStep;\nuniform sampler2D inkMask;\nvarying vec3 foilAxis;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 uv=vMapUv;
      float angle=dot(normalize(vViewPosition),normalize(foilAxis));
      float height=texture2D(foilHeight,uv).g;
      vec2 slope=vec2(texture2D(foilHeight,uv+vec2(foilStep.x,0.)).g-texture2D(foilHeight,uv-vec2(foilStep.x,0.)).g,
                      texture2D(foilHeight,uv+vec2(0.,foilStep.y)).g-texture2D(foilHeight,uv-vec2(0.,foilStep.y)).g);
      float bend=clamp(dot(slope,vec2(2.6,1.3)),-.28,.28);
      float position=uv.x*.34+uv.y*.18+height*.72+bend+angle*.96;
      vec3 regions=texture2D(inkMask,uv).rgb;
      float shine;
      if(regions.g>regions.b){
        vec2 lattice=vec2(uv.x*6.0+uv.y*2.0,uv.y*9.0)+vec2(height*.9,bend);
        vec2 cell=floor(lattice);
        float triangle=step(1.0,fract(lattice.x)+fract(lattice.y));
        float facet=fract(sin(dot(cell,vec2(17.13,61.77))+triangle*2.3)*4375.23);
        position+=facet*.85;
        shine=.03+.27*pow(.5+.5*cos(6.283*(position+angle+facet)),3.0);
      }else{
        float band=(fract(position-.62+.5)-.5)/.20;
        shine=.52*exp(-band*band);
      }
      vec3 spectrum=.5+.5*cos(6.283*(position*1.65+vec3(.0,.67,.33)));
      float exposed=regions.g+regions.b;
      float inkLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb+=exposed*shine*(.25+.75*sqrt(inkLight))*(.12+.88*spectrum);
    `);
  };
}
