// Six ways to lay out Backstage, next to today. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/backstage/vite.config.mjs          (try it, port 4426)
//   bun run --bun vite build --config coast-next/backstage/vite.config.mjs    (static copy in coast-next/backstage/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4426 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
