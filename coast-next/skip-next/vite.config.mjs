// Skip segment and next episode ideas on a page of their own.
//   bun run --bun vite --config coast-next/skip-next/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/skip-next/vite.config.mjs    (static copy in coast-next/.preview-skip-next)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '../.preview-skip-next') } };
