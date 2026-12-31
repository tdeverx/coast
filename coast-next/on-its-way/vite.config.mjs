// Takes for the row of what someone kept and asked for, while it is on its way. Nothing here is picked.
//   bun run --bun vite --config coast-next/on-its-way/vite.config.mjs          (try it, port 4427)
//   bun run --bun vite build --config coast-next/on-its-way/vite.config.mjs    (static copy in coast-next/on-its-way/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4427 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
