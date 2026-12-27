// The page of a film or a series, in every case it has to carry.
//   bun run --bun vite --config coast-next/title/vite.config.mjs          (try it, port 4390)
//   bun run --bun vite build --config coast-next/title/vite.config.mjs    (static copy in coast-next/title/.preview)
// COAST_LIBRARY=/path/library.json uses a real library made by search/prepare.py. Then the copy is private too.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4390 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
