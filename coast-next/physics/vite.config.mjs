// How glass answers a hand, three ways, at every size. The kit is not changed: only here, three of its files are swapped for ours.
//   bun run --bun vite --config coast-next/physics/vite.config.mjs          (try it, port 4381)
//   bun run --bun vite build --config coast-next/physics/vite.config.mjs    (static copy in coast-next/physics/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, motion = resolve(here, '../../coastal/materials/liquid-glass/vendor/motion');
const stands = Object.fromEntries(['press', 'deform', 'lift'].map((name) => [resolve(motion, `${name}.ts`), resolve(here, `${name}.ts`)]));
/** Everyone but our own files, which build on the real ones. */
const swap = { name: 'physics', enforce: 'pre', async resolveId(id, from) {
  if (!from || from.startsWith(here)) return;
  const found = await this.resolve(id, from, { skipSelf: true });
  return found && stands[found.id.split('?')[0]];
} };
export default { ...base, root: here, plugins: [swap, ...base.plugins], server: { ...base.server, port: 4381 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
