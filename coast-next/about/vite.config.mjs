// Seven ways About can look at the foot of a title's page, by number. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/about/vite.config.mjs          (try it, port 4434)
//   bun run --bun vite build --config coast-next/about/vite.config.mjs    (static copy in coast-next/about/.preview)
// COAST_LIBRARY=/path/library.json has its pictures (`still`, and `more` for the row under it), which never go in here. Without it there are none.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4434 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
