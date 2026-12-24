// The For You page with stopwatches in the glass, for coast-next/speed/run.ts. Nothing here ships.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

/** Puts `to` in place of `from`, and says so when the code it measures has changed. */
const swap = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`speed: this is no longer in the glass, so it cannot be timed: ${from}`);
  return code.replace(from, to);
};
const stopwatch = {
  name: 'stopwatch', enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('for-you/main.ts')) return `import '../speed/measure';\n${code}`;
    if (id.endsWith('scene/scene.ts')) return swap(code, 'capture.flush();', 'const speedAt = performance.now(); capture.flush(); (globalThis as any).speed?.capture.push(performance.now() - speedAt);');
    if (id.endsWith('render/direct.ts')) return swap(code, 'const metrics = renderer.render(frame);', `const speed = (globalThis as any).speed; const speedAt = performance.now();
      const metrics = renderer.render(frame);
      if (speed) {
        const submitted = performance.now();
        // Reading one pixel back waits for the graphics card, so this is the whole cost of the frame.
        if (speed.wait) { const gl = scratch!.getContext("webgl2")!; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
        speed.submit.push(submitted - speedAt); speed.drawn.push(performance.now() - speedAt);
      }`);
  },
};
export default {
  ...base, plugins: [stopwatch, ...base.plugins],
  build: { ...base.build, outDir: process.env.SPEED_OUT ?? resolve(import.meta.dirname, '../.speed') },
};
