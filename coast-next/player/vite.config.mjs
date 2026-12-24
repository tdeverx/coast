// The small player on its own page.
//   bun run --bun vite --config coast-next/player/vite.config.mjs          (try it, port 4378)
//   bun run --bun vite build --config coast-next/player/vite.config.mjs    (static copy in coast-next/.preview-player)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4378 }, build: { ...base.build, outDir: resolve(here, '../.preview-player') } };
