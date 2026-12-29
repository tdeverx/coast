import * as THREE from 'three';

// One curve for a whole award, in the space it turns in, so sheets that hang together bend as one.
// x: its outer edges stay behind the turn. y: it bows along its height. z: its corners twist.
export const bendShader=`
  uniform vec3 liveBend;
  vec3 liveBent(vec3 p){
    float far=abs(p.x);
    p.z+=liveBend.x*p.x*far+liveBend.y*(p.y*p.y-.3)+liveBend.z*p.x*p.y;
    // Paper gets no longer by bending.
    p.x-=.667*liveBend.x*liveBend.x*p.x*far*far;
    p.y-=.667*liveBend.y*liveBend.y*p.y*p.y*p.y;
    return p;
  }
  vec3 liveBentNormal(vec3 p,vec3 n){
    n.x-=n.z*(2.*liveBend.x*abs(p.x)+liveBend.z*p.y);
    n.y-=n.z*(2.*liveBend.y*p.y+liveBend.z*p.x);
    return n;
  }`;

/** A flat print is a few long triangles. Cuts them small enough to bend, with the same outline and the same print on them. */
export function suppleGeometry(geometry,width){
  let flat=geometry.index?geometry.toNonIndexed():geometry.clone();
  const {start,count}=geometry.drawRange;
  if(Number.isFinite(count)){
    const part=new THREE.BufferGeometry();
    for(const [name,all] of Object.entries(flat.attributes))part.setAttribute(name,new THREE.BufferAttribute(all.array.slice(start*all.itemSize,(start+count)*all.itemSize),all.itemSize));
    flat.dispose();flat=part;
  }
  flat.clearGroups();
  const supple=halved(flat,width/11);
  flat.dispose();
  return supple;
}

/** Halves the longest side of every triangle until none is longer than this. Two triangles always share the very same middle, so no gap opens between them. */
function halved(geometry,longest){
  const names=Object.keys(geometry.attributes),sizes=names.map(name=>geometry.attributes[name].itemSize),total=sizes.reduce((sum,size)=>sum+size,0);
  const corner=i=>names.flatMap((name,at)=>Array.from(geometry.attributes[name].array.subarray(i*sizes[at],(i+1)*sizes[at])));
  // Every corner is one list of numbers. Its place comes first.
  const first=names.slice(0,names.indexOf('position')).reduce((sum,_,at)=>sum+sizes[at],0);
  const far=(a,b)=>(a[first]-b[first])**2+(a[first+1]-b[first+1])**2+(a[first+2]-b[first+2])**2;
  const middle=(a,b)=>a.map((n,i)=>(n+b[i])/2);
  const open=[],done=[];
  for(let i=0;i<geometry.attributes.position.count;i+=3)open.push([corner(i),corner(i+1),corner(i+2)]);
  while(open.length){
    const [a,b,c]=open.pop(),ab=far(a,b),bc=far(b,c),ca=far(c,a),most=Math.max(ab,bc,ca);
    if(most<=longest*longest)done.push(a,b,c);
    else if(most===ab){const m=middle(a,b);open.push([a,m,c],[m,b,c]);}
    else if(most===bc){const m=middle(b,c);open.push([a,b,m],[a,m,c]);}
    else{const m=middle(c,a);open.push([a,b,m],[m,b,c]);}
  }
  const all=new Float32Array(done.length*total);
  done.forEach((one,i)=>all.set(one,i*total));
  const supple=new THREE.BufferGeometry(),packed=new THREE.InterleavedBuffer(all,total);
  let from=0;
  names.forEach((name,at)=>{supple.setAttribute(name,new THREE.InterleavedBufferAttribute(packed,sizes[at],from));from+=sizes[at];});
  return supple;
}
