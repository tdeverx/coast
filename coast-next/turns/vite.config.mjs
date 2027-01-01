// Ten ways for the hero to go from one title to the next. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/turns/vite.config.mjs          (try it, port 4471)
//   bun run --bun vite build --config coast-next/turns/vite.config.mjs    (static copy in coast-next/turns/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Its `featured` are the titles that take turns.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4471 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
