// The A to Z jumper beside a long library, four versions by number, on a page of their own.
//   bun run --bun vite --config coast-next/letters/vite.config.mjs          (try it, port 4401)
//   bun run --bun vite build --config coast-next/letters/vite.config.mjs    (static copy in coast-next/.preview-letters)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, lib = resolve(here, '../../src/lib');
/** The app's own rules for groups, which name each other by a path only the app knows. */
const paths = { name: 'paths', enforce: 'pre', resolveId(id, from) { if (id.startsWith('#lib/')) return this.resolve(resolve(lib, id.slice(5).replace(/\.js$/, '')), from); } };
export default { ...base, root: here, plugins: [paths, ...base.plugins], server: { ...base.server, port: 4401 }, build: { ...base.build, outDir: resolve(here, '../.preview-letters') } };
