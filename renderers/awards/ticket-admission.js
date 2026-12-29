import * as THREE from 'three';
import {sheet,type} from './print-studio.js';

// All three printed surfaces share die coordinates. Complementary cuts preserve
// the original UVs and paper holes on each moving piece.
function cutMaterial(material,part,design,shape,printed=material){
  // Three.js does not copy custom shader hooks when cloning the moving stub.
  const applyPrint=printed.onBeforeCompile;
  const printKey=printed.customProgramCacheKey();
  const {width:w,height:h=640,tearY=0}=design;
  material.onBeforeCompile=(shader,renderer)=>{
    applyPrint.call(printed,shader,renderer);
    shader.vertexShader='varying vec2 diePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndiePoint=position.xy;');
    const f=n=>Number(n).toFixed(4);
    const axis=tearY?'diePoint.x':'diePoint.y';
    const seam=tearY?f(h-tearY)+'-diePoint.y':'diePoint.x-'+f(w-384)+(shape==='splice'?'-104.0*(diePoint.y/'+f(h)+'-0.5)':'');
    shader.fragmentShader='varying vec2 diePoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float along=${axis};
      float fibre=1.8*sin(along*0.78)+1.3*sin(along*0.35)+0.9*sin(along*1.74);
      float cut=${seam}+fibre;
      if (${part==='stub'?'cut < 0.0':'cut >= 0.0'}) discard;
      if (abs(cut) < 1.9) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.76,.57),.85);
    `);
  };
  material.customProgramCacheKey=()=>[printKey,shape,part].join('/');
}

// Build the stamp on transparent paper so the ticket's own grain shows
// between letters and through the small voids left by uneven pressure.
function stampReverse(g,center,top,areaWidth,areaHeight,placement,party,dark){
  const stamp=sheet(480,134);
  const ink='#151410';
  stamp.strokeStyle=ink;stamp.lineWidth=7;stamp.lineJoin='round';
  stamp.strokeRect(9,9,462,116);stamp.textAlign='center';
  type(stamp,'ADMITTED',240,86,'900 78px sans-serif',ink,424);
  type(stamp,party.toUpperCase(),240,112,'bold 22px monospace',ink,412);
  stamp.globalCompositeOperation='destination-out';
  let seed=2749;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<2500;i++){
    stamp.globalAlpha=.28+random()*.72;
    stamp.fillRect(random()*480,random()*134,1+random()*4,1+random()*2);
  }
  // Fit the rotated ink plate before placing it, even on the narrow festival badge.
  const cos=Math.cos(placement.angle),sin=Math.abs(Math.sin(placement.angle));
  const aspect=134/480;
  const width=Math.min(420,areaWidth*.67,areaHeight*.8/(sin+aspect*cos));
  const spanX=width*(cos+aspect*sin),spanY=width*(sin+aspect*cos);
  const cx=center+(placement.x-.5)*(areaWidth-spanX);
  const cy=top+spanY/2+placement.y*(areaHeight-spanY);
  g.save();g.translate(cx,cy);g.rotate(placement.angle);g.scale(width/480,width/480);
  if(dark){
    // A fine registration edge keeps the black impression legible on Premiere stock.
    g.shadowColor='#c6baa1';g.shadowBlur=2.5;g.shadowOffsetY=1;
  }else g.globalCompositeOperation='multiply';
  g.drawImage(stamp.canvas,-240,-67);g.restore();
}

export function printAttendance(g,trim,stamp,{design,title,details,admission,dateStamp,dark,color,layout}){
  const {width:w,height:h=640,tearY}=design;
  const center=tearY?w/2:(384+w)/2;
  const width=tearY?w*.77:(w-384)*.76;
  const start=design.window?design.window[1]:h*.14;
  const room=(tearY||h)-start-42;
  const ledger=layout==='ledger',playbill=layout==='playbill';
  const left=center-width/2,right=center+width/2,x=ledger?left:center;
  trim.save();trim.strokeStyle=color;trim.fillStyle=color;
  if(ledger){
    for(const offset of [.06,.375,.56,.917])trim.fillRect(left,start+room*offset,width,2);
  }else if(playbill){
    for(const side of [-1,1]){
      const end=center+side*width*.47;
      trim.fillRect(Math.min(end,center+side*width*.28),start-2,width*.19,2);
      trim.beginPath();trim.arc(end,start-1,4,0,2*Math.PI);trim.fill();
    }
    for(const offset of [.55,.56])trim.fillRect(left+width*.12,start+room*offset,width*.76,2);
  }
  trim.restore();
  g.save();g.textAlign=ledger?'left':'center';
  type(g,'COAST   /   WATCH PARTY',x,start+room*.03,'bold 22px monospace',color,width);
  type(g,details.party,x,start+room*.16,ledger?'bold 39px monospace':playbill?'bold 49px Georgia':'italic 48px Georgia',color,width);
  type(g,title,x,start+room*.26,playbill?'italic 32px Georgia':'bold 29px sans-serif',color,width);
  if(ledger)g.textAlign='right';
  type(g,dateStamp,ledger?right:x,start+room*.34,'22px monospace',color,width);
  g.textAlign=ledger?'left':'center';
  const guestLabel=admission?'IN ATTENDANCE':'GUEST LIST';
  type(g,guestLabel+'  ·  '+details.guests.length,x,start+room*.435,'bold 19px monospace',color,width);
  type(g,details.guests.join('   ·   '),x,start+room*.52,ledger?'26px monospace':'29px Georgia',color,width);
  if(admission){
    const top=start+room*(ledger||playbill ? .575 : .55);
    const bottom=ledger?start+room*.905:start+room*.98-27;
    stampReverse(stamp,center,top,width,bottom-top,admission.stamp,details.party,dark);
  }
  type(g,details.holder.toUpperCase()+'   /   No. '+details.serial,x,start+room*.98,'22px monospace',color,width);
  g.restore();
}

export function tearTicket(model,design,shape,start){
  const {width:w,height:h=640,tearY}=design;
  model.userData.seam={w,h,tearY};
  const finalX=tearY?0:model.scale.x*192;
  const finalY=tearY?-model.scale.y*(h-tearY)*.5:0;
  // Reopening a redeemed ticket only needs the retained print and its final position.
  if(start===null){
    for(const mesh of model.children)cutMaterial(mesh.material,'keep',design,shape);
    model.position.x=finalX;
    model.position.y=finalY;
    return;
  }
  // Move the original meshes into a group without changing their print-space
  // translations. Each stub pivots at the last paper bridge on its own seam.
  const keep=new THREE.Group();
  keep.add(...model.children.slice());
  model.add(keep);
  const stub=new THREE.Group(),print=keep.clone();
  stub.position.set((tearY?w-20:w-384)-w/2,(tearY?h-tearY:26)-h/2,0);
  print.position.copy(stub.position).negate();
  for(const mesh of print.children){
    const printed=mesh.material;
    mesh.material=printed.clone();cutMaterial(mesh.material,'stub',design,shape,printed);
    mesh.material.transparent=true;
  }
  stub.add(print);model.add(stub);
  for(const mesh of keep.children)cutMaterial(mesh.material,'keep',design,shape);
  const origin=stub.position.clone();
  const duration=1200;
  return (time,reduced)=>{
    const t=reduced?1:THREE.MathUtils.clamp((time-start)/duration,0,1);
    const peel=THREE.MathUtils.smoothstep(t,0,.53),drop=THREE.MathUtils.smoothstep(t,.28,.85);
    const twist=tearY ? .12 : -.14;
    stub.rotation.set(tearY ? .47*peel : 0,tearY ? 0 : -.65*peel,twist*peel-.16*drop);
    stub.position.set(origin.x+(tearY ? -.09 : .35)*w*drop,origin.y-h*(tearY ? .55 : .19)*drop,75*peel);
    const alpha=1-THREE.MathUtils.smoothstep(t,.47,.82);
    for(const mesh of print.children)mesh.material.opacity=alpha;
    stub.visible=alpha>0;
    // Recenter the souvenir as the stub leaves the stage.
    const settled=THREE.MathUtils.smoothstep(t,.47,1);
    model.position.x=finalX*settled;
    model.position.y=finalY*settled;
    return t<1;
  };
}
