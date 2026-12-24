// The full player on its own page.
//   bun run --bun vite --config coast-next/full-player/vite.config.mjs          (try it, port 4379)
//   bun run --bun vite build --config coast-next/full-player/vite.config.mjs    (static copy in coast-next/.preview-full-player)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4379 }, build: { ...base.build, outDir: resolve(here, '../.preview-full-player') } };
