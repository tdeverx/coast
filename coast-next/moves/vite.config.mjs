// Ways to go from page to page, on the core demo. A concept, nothing in the app uses it.
//   bun run --bun vite build --config coast-next/moves/vite.config.mjs --assetsInlineLimit 10000000    (static copy in coast-next/moves/.preview)
// COAST_LIBRARY and MEDIA as in ../core/vite.config.mjs. A real library never goes in here.
import { resolve } from 'node:path';
import core from '../core/vite.config.mjs';

const here = import.meta.dirname;
export default { ...core, root: here, server: { ...core.server, port: 4425 }, build: { ...core.build, outDir: resolve(here, '.preview') } };
