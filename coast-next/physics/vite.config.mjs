// How glass answers a hand at every size: four ways. The kit is not changed: only here, three of its files are swapped for ours, and one gets two more lines.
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
/** Tells `words.ts` about every step of a press. */
const words = { name: 'physics-words', enforce: 'pre', transform(code, id) {
  if (!id.split('?')[0].endsWith('liquid-glass/press-surface.ts')) return;
  const add = (after, line) => { if (code.split(after).length !== 2) this.error(`press-surface.ts has changed: ${after}`); code = code.replace(after, () => after + line); };
  add('const transform = transformFor(frame.body, w, h);', ' keepWords(node, frame, w, h);');
  add('stop?.();\n    stop = undefined;', ' keepWords(node);');
  return `import { keepWords } from ${JSON.stringify(resolve(here, 'words.ts'))};\n${code}`;
} };
export default { ...base, root: here, plugins: [swap, words, ...base.plugins], server: { ...base.server, port: 4381 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
