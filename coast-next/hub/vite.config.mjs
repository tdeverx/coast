// The top of the hub on its own page.
//   bun run --bun vite --config coast-next/hub/vite.config.mjs          (try it, port 4371)
//   bun run --bun vite build --config coast-next/hub/vite.config.mjs    (static copy in coast-next/.preview-hub)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4371 }, build: { ...base.build, outDir: resolve(here, '../.preview-hub') } };
