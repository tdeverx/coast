// The hero in every case it has to carry, with the featured titles of For You first.
//   bun run --bun vite --config coast-next/hero/vite.config.mjs          (try it, port 4381)
//   bun run --bun vite build --config coast-next/hero/vite.config.mjs    (static copy in coast-next/hero/.preview)
// COAST_LIBRARY=/path/library.json uses a real library made by search/prepare.py. Then the copy is private too.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4381 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
