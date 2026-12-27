// Signing in, an invite and a new server, in three takes.
//   bun run --bun vite --config coast-next/arrival/vite.config.mjs          (try it, port 4398)
//   bun run --bun vite build --config coast-next/arrival/vite.config.mjs    (static copy in coast-next/.preview-arrival)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4398 }, build: { ...base.build, outDir: resolve(here, '../.preview-arrival') } };
