import * as THREE from 'three';

export function buildCoin(coin,metal,centreRingMetal,faces) {
  const depth=.113;
  const edge=new THREE.CylinderGeometry(1,1,depth,720,1,true);
  edge.rotateX(Math.PI/2);
  const pos=edge.attributes.position;
  const edgeCoverage=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    const reed=Math.cos(180*Math.atan2(y,x));
    edgeCoverage[i]=.5+.5*reed;
    const scale=1+.008*reed/Math.hypot(x,y);
    pos.setXY(i,x*scale,y*scale);
  }
  edge.setAttribute('mintCoverage',new THREE.BufferAttribute(edgeCoverage,1));
  edge.computeVertexNormals();
  coin.add(new THREE.Mesh(edge,metal));
  for(const [i,side] of [1,-1].entries()){
    const surface=new THREE.CircleGeometry(.994,180);
    surface.computeVertexNormals();
    const face=new THREE.Mesh(surface,faces[i]);
    face.position.z=side*(depth/2+.0005);
    if(side<0) face.rotation.y=Math.PI;
    coin.add(face);
    const rims=[[.987,.017,metal],[.88,.004,centreRingMetal]];
    for(const [radius,gauge,material] of rims){
      const geometry=new THREE.TorusGeometry(radius,gauge,10,200);
      geometry.setAttribute('mintCoverage',new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(1),1));
      geometry.computeVertexNormals();
      const rim=new THREE.Mesh(geometry,material);
      rim.position.z=side*(depth/2+.0015);
      coin.add(rim);
    }
  }
}
