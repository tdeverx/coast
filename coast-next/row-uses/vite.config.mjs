// New uses for the rows and the full-width feature, numbered, and pages that mix them.
//   bun run --bun vite --config coast-next/row-uses/vite.config.mjs          (try it, port 4422)
//   bun run --bun vite build --config coast-next/row-uses/vite.config.mjs    (static copy in coast-next/row-uses/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4422 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
