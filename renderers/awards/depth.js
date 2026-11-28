import { canvas } from './artwork.js';

let worker, idleTimer;

// The worker accepts one inference at a time. Coin and card requests can overlap.
let queue=Promise.resolve();
const requests=new WeakMap();
export function estimateDepth(frame){
  if(requests.has(frame)) return requests.get(frame);
  const result=queue.then(()=>inferDepth(frame));
  requests.set(frame,result);
  queue=result.catch(()=>requests.delete(frame));
  return result;
}

async function inferDepth(frame) {
  clearTimeout(idleTimer);
  worker ??= new Worker('/workers/award-depth.js', { type: 'module' });
  const input = canvas(Math.min(518, frame.width));
  const ctx = input.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, input.width, input.height);
  ctx.drawImage(frame, 0, 0, input.width, input.height);
  const pixels = ctx.getImageData(0, 0, input.width, input.height);
  const result = await new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      idleTimer = setTimeout(() => { worker?.terminate(); worker = null; }, 30000);
      if (data.error) reject(new Error(data.error));
      else resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      worker = null;
      reject(new Error('The depth worker could not start.'));
    };
    worker.postMessage(pixels, [pixels.data.buffer]);
  });
  const depth = canvas(result.width);
  depth.height = result.height;
  const g = depth.getContext('2d');
  const rgba = g.createImageData(depth.width, depth.height);
  for (let i = 0; i < result.values.length; i++) {
    rgba.data[i * 4] = rgba.data[i * 4 + 1] = rgba.data[i * 4 + 2] = result.values[i];
    rgba.data[i * 4 + 3] = 255;
  }
  g.putImageData(rgba, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(frame, 0, 0, depth.width, depth.height);
  return depth;
}
