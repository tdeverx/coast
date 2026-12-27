// The For You page with stopwatches in the glass, for coast-next/speed/run.ts. Nothing here ships.
// SPEED_PAGE=weather or full-player times that page instead. Then run it with `--only weather` or `--only player`.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

/** Puts `to` in place of `from`, and says so when the code it measures has changed. */
const swap = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`speed: this is no longer in the glass, so it cannot be timed: ${from}`);
  return code.replace(from, to);
};
const items = Number(process.env.SPEED_ITEMS ?? 0);
const page = process.env.SPEED_PAGE ?? 'for-you';
const stopwatch = {
  name: 'stopwatch', enforce: 'pre',
  transform(code, id) {
    if (id.endsWith(`${page}/main.ts`)) return `import '../speed/measure';\n${code}`;
    // A history as long as a real one gets. The same made-up notes over and over, further and further back.
    if (items && id.endsWith('activity/history.svelte.ts')) return swap(code, 'this.moments = past.map(([ago, id]) => this.#moment(kinds.get(id)!, this.now - ago * minute));',
      `this.moments = Array.from({ length: ${items} }, (_, i) => { const [ago, id] = past[i % past.length]!, kind = kinds.get(id)!, turn = Math.floor(i / past.length);
        const moment = this.#moment(kind, this.now - (ago + turn * 9000) * minute); return turn ? { ...moment, waits: false, note: { ...moment.note, id: id + turn, actions: undefined } } : moment; });`);
    if (id.endsWith('effects/Weather.svelte')) return swap(swap(code, 'const covers = ledges.read();', 'const speedAt = performance.now(); const covers = ledges.read();'), 'ink, ground);', 'ink, ground); (globalThis as any).speed?.weather.push(performance.now() - speedAt);');
    if (id.endsWith('scene/scene.ts')) return swap(code, 'capture.flush();', 'const speedAt = performance.now(); capture.flush(); (globalThis as any).speed?.capture.push(performance.now() - speedAt);');
    if (id.endsWith('render/direct.ts')) return swap(code, 'const metrics = renderer.render(options.telemetry.tracing ? { ...frame, trace: true } : frame);', `const speed = (globalThis as any).speed; const speedAt = performance.now();
      const metrics = renderer.render(options.telemetry.tracing ? { ...frame, trace: true } : frame);
      if (speed) {
        const submitted = performance.now();
        // Reading one pixel back waits for the graphics card, so this is the whole cost of the frame.
        if (speed.wait) { const gl = scratch!.getContext("webgl2")!; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
        speed.submit.push(submitted - speedAt); speed.drawn.push(performance.now() - speedAt);
      }`);
  },
};
export default {
  ...base, root: resolve(import.meta.dirname, '..', page), plugins: [stopwatch, ...base.plugins],
  build: { ...base.build, outDir: process.env.SPEED_OUT ?? resolve(import.meta.dirname, '../.speed'), minify: !process.env.SPEED_NAMES },
};
