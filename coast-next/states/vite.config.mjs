// Loading, empty and wrong, for every part of For You.
//   bun run --bun vite --config coast-next/states/vite.config.mjs          (try it, port 4390)
//   bun run --bun vite build --config coast-next/states/vite.config.mjs    (static copy in coast-next/states/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4390 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
