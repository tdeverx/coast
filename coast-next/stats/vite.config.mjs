// The widgets, Stats and Calendar.
//   bun run --bun vite --config coast-next/stats/vite.config.mjs          (try it, port 4400)
//   bun run --bun vite build --config coast-next/stats/vite.config.mjs    (static copy in coast-next/stats/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4400 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
