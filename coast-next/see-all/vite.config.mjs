// Six ways "See all" on the progress row can work. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/see-all/vite.config.mjs          (try it, port 4423)
//   bun run --bun vite build --config coast-next/see-all/vite.config.mjs    (static copy in coast-next/see-all/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4423 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
