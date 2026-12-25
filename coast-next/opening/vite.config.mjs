// Ways to open a title from a page, and to go on to its episodes. A concept to choose from, not a part of Coast yet.
//   bun run --bun vite --config coast-next/opening/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/opening/vite.config.mjs    (static copy in coast-next/opening/.preview)
// COAST_LIBRARY=/path/library.json uses a real library made by search/prepare.py. Then the copy is private too.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
