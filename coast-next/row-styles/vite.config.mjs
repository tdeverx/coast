// Every approved row style, with its looks and where it can appear.
//   bun run --bun vite --config coast-next/row-styles/vite.config.mjs          (try it, port 4421)
//   bun run --bun vite build --config coast-next/row-styles/vite.config.mjs    (static copy in coast-next/row-styles/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4421 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
