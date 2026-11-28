import {canvas} from './artwork.js';
import {makeHeight,sampleField,bake,finishMask} from './relief.js';
import {mintMarks} from './coin-mint.js';

const resolution=2048;
const sides=['front','back'];
const recipe=[{method:'estimated',depth:100},{method:'tone',depth:30}];
export function strike(settings) {return sides.map(side=>mintMarks(resolution,settings,side));}
export function bakeMaps(art,index,marks) {
  const layers=art?recipe.map(({method,depth})=>{
    const field=makeHeight(art,method,.5,resolution,100,undefined,undefined,sides[index]);
    return {depth,pixels:sampleField(field,resolution)};
  }):[];
  const result=bake(layers,resolution,marks[index]);
  const full=canvas(resolution), height=canvas(512);
  full.getContext('2d').putImageData(result.preview,0,0);height.getContext('2d').drawImage(full,0,0,512,512);
  full.getContext('2d').putImageData(result.normals,0,0);
  return {height,normal:full,mintMask:result.mintMask,mask:art?finishMask(art,sides[index]):null};
}
