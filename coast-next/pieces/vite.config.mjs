// The button, the segments and the cells, beside the hub that uses them.
//   bun run --bun vite --config coast-next/pieces/vite.config.mjs          (try it, port 4372)
//   bun run --bun vite build --config coast-next/pieces/vite.config.mjs    (static copy in coast-next/pieces/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4372 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
