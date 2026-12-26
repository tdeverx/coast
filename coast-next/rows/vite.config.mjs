// Ideas for new kinds of rows: ranked ones, other ones, titles that say why a row is there, and today's rows next to a better one.
//   bun run --bun vite --config coast-next/rows/vite.config.mjs          (try it, port 4394)
//   bun run --bun vite build --config coast-next/rows/vite.config.mjs    (static copy in coast-next/rows/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4394 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
