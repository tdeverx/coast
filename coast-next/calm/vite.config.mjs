// Calmer notifications, every idea by its number, on a page of their own.
//   bun run --bun vite --config coast-next/calm/vite.config.mjs          (try it, port 4398)
//   bun run --bun vite build --config coast-next/calm/vite.config.mjs    (static copy in coast-next/.preview-calm)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4398 }, build: { ...base.build, outDir: resolve(here, '../.preview-calm') } };
