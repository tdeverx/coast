import { canvas } from './artwork.js';

const referenceSize = 512;
// Two chamfer passes approximate the distance to the nearest transparent pixel,
// including holes in letters. Distances are measured in source pixels.
function bevelDistances(source, size) {
  const distances = new Float32Array(size * size);
  for (let i = 0; i < distances.length; i++) {
    distances[i] = source[i * 4 + 3] < 128 ? 0 : size;
  }
  for (const step of [1, -1]) {
    for (let row = 0; row < size; row++) {
      const y = step === 1 ? row : size - 1 - row;
      for (let col = 0; col < size; col++) {
        const x = step === 1 ? col : size - 1 - col;
        const i = y * size + x;
        if (!distances[i]) continue;
        const prev = i - step * size;
        distances[i] = Math.min(distances[i],
          (col ? distances[i - step] : 0) + 1,
          (row ? distances[prev] : 0) + 1,
          (row && col ? distances[prev - step] : 0) + Math.SQRT2,
          (row && col + 1 < size ? distances[prev + step] : 0) + Math.SQRT2);
      }
    }
  }
  return distances;
}

export function makeHeight(art, method, soften, resolution, scalePercent, bands, profile, side = 'back') {
  const size = Math.min(resolution, art.frame.width);
  const shape = canvas(size);
  const ctx = shape.getContext('2d', { willReadFrequently: true });
  if (method !== 'estimated' || art.depthFrame) {
    ctx.drawImage(method === 'estimated' ? art.depthFrame : art.frame, 0, 0, size, size);
  }
  const source = ctx.getImageData(0, 0, size, size).data;
  const tone = new Float32Array(size * size);
  for (let i = 0; i < tone.length; i++) {
    const j = i * 4;
    tone[i] = (.2126 * source[j] + .7152 * source[j + 1] + .0722 * source[j + 2]) * source[j + 3] / 255;
  }
  const distances = method === 'distance' ? bevelDistances(source, size) : null;
  const bevelWidth = Math.max(1, size * 0.035);
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < tone.length; i++) {
    let value = tone[i];
    if (distances) {
      const t = Math.min(1, distances[i] / bevelWidth);
      value = 255 * (profile === 'round' ? Math.sqrt(t * (2 - t)) : t);
    }
    if (method === 'steps') value = 255 * Math.round(tone[i] * (bands - 1) / 255) / (bands - 1);
    if (method === 'mask') value = source[i * 4 + 3];
    if (method === 'edges') {
      const x = i % size, y = Math.floor(i / size);
      const dx = tone[Math.min(i + 1, y * size + size - 1)] - tone[Math.max(i - 1, y * size)];
      const dy = tone[Math.min(y + 1, size - 1) * size + x] - tone[Math.max(y - 1, 0) * size + x];
      value = Math.min(255, 2 * Math.hypot(dx, dy));
    }
    pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = value;
    pixels.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const field = canvas(resolution);
  const g = field.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  g.fillRect(0, 0, resolution, resolution);
  g.filter = 'blur(' + (soften * resolution / referenceSize) + 'px)';
  g.translate(resolution/2,resolution/2);g.scale(scalePercent/100,scalePercent/100);g.translate(-resolution/2,-resolution/2);
  g.drawImage(shape,...artBox(art,side,resolution));
  return field;
}

// Position both the relief and finish mask from the same source rectangle.
function artBox(art,side,size){
  const front=side==='front';
  const width=.78*(front?.94:1.04)/(front?art.fitFraction:art.fillFraction);
  const inset=size*(1-width)/2;
  return [inset,inset,size*width,size*width];
}

export function finishMask(art,side){
  const size=512,surface=canvas(size),g=surface.getContext('2d',{willReadFrequently:true});
  g.filter=side==='front'?'brightness(0) invert(1)':'grayscale(1)';
  g.drawImage(art.frame,...artBox(art,side,size));
  const pixels=g.getImageData(0,0,size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const weight=(x-256)**2+(y-256)**2<(size*.39)**2?1:0;
    // Red carries the design tone. Green separates black artwork from bare metal.
    pixels.data[i+1]=pixels.data[i+3]*weight;
    pixels.data[i+2]=0;
    pixels.data[i+3]=255;
  }
  g.putImageData(pixels,0,0);return surface;
}

export function sampleField(field, size) {
  let surface = field;
  if (field.width !== size) {
    surface = canvas(size);
    const ctx = surface.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(field, 0, 0, size, size);
  }
  return surface.getContext('2d').getImageData(0, 0, size, size).data;
}

export function bake(layers, size, {marks,lettering}) {
  const gradientScale = 0.5 * size / referenceSize;
  const heights = new Float32Array(size * size);
  const normals = new ImageData(size, size);
  const preview = new ImageData(size, size);
  const mintMask=layers.length===0?new Uint8Array(size*size*2):null;
  const markGain=1.6/255;
  for (const layer of layers) {
    const strength = (layer.incuse ? -1 : 1) * layer.depth * .14 / 255;
    for (let i = 0; i < heights.length; i++) heights[i] += strength * layer.pixels[i * 4];
  }
  const centre = size / 2;
  const radius = size * 0.39;
  const radiusSquared = radius ** 2;
  const bevelWidth = size * 0.008;
  const bevelStartSquared = (radius - bevelWidth) ** 2;
  for (let y = 0; y < size; y++) {
    const rowDistance = (y + 0.5 - centre) ** 2;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const radiusAtPixelSquared = rowDistance + (x + 0.5 - centre) ** 2;
      const inside = radiusAtPixelSquared <= radiusSquared;
      const left = y * size + Math.max(0, x - 1), right = y * size + Math.min(size - 1, x + 1);
      const top = Math.max(y - 1, 0) * size + x, bottom = Math.min(y + 1, size - 1) * size + x;
      // Mask after differentiating, so a crop edge never acts like a step in height.
      let dx = inside ? gradientScale*(heights[left]-heights[right]) : 0;
      let dy = inside ? gradientScale*(heights[bottom]-heights[top]) : 0;
      let h = inside ? heights[i] : 0;
      if (inside) {
        // A smooth recessed shoulder meets the flat metal tangentially at both ends.
        const recess = 2.2;
        if (radiusAtPixelSquared > bevelStartSquared) {
          const r = Math.sqrt(radiusAtPixelSquared);
          const t = (radius - r) / bevelWidth;
          const blend = t * t * (3 - 2 * t);
          const slope = recess * 6 * t * (1 - t) * size / (referenceSize * bevelWidth);
          dx = dx * blend - slope * (x + 0.5 - centre) / r;
          dy = dy * blend + slope * (y + 0.5 - centre) / r;
          h = (h - recess) * blend;
        } else h -= recess;
      }
      if(!inside){
        dx+=gradientScale*(marks[left]-marks[right])*markGain;
        dy+=gradientScale*(marks[bottom]-marks[top])*markGain;
        h+=marks[i]*markGain;
      }
      if(mintMask){
        // Slopes pick up the bevel; the die impression fills flat-topped letters and grooves.
        const impression=marks[i]/255;
        mintMask[2*i]=Math.round(255*Math.min(1,Math.max(impression,4*(dx*dx+dy*dy))));
        if(!inside){
          const lx=gradientScale*markGain*(lettering[left]-lettering[right]);
          const ly=gradientScale*markGain*(lettering[bottom]-lettering[top]);
          mintMask[2*i+1]=Math.round(255*Math.min(1,Math.max(lettering[i]/255,4*(lx*lx+ly*ly))));
        }
      }
      preview.data[i * 4] = preview.data[i * 4 + 1] = preview.data[i * 4 + 2] = 100 + h * 9;
      preview.data[i * 4 + 3] = 255;
      const length = Math.sqrt(dx * dx + dy * dy + 1);
      normals.data[i * 4] = 127.5 * (1 + dx / length);
      normals.data[i * 4 + 1] = 127.5 * (1 + dy / length);
      normals.data[i * 4 + 2] = 127.5 * (1 + 1 / length);
      normals.data[i * 4 + 3] = 255;
    }
  }
  return { normals, preview, mintMask };
}
