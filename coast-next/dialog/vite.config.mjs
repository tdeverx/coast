// The dialog in every case Coast has for it, each behind its own button.
//   bun run --bun vite --config coast-next/dialog/vite.config.mjs          (try it, port 4384)
//   bun run --bun vite build --config coast-next/dialog/vite.config.mjs    (static copy in coast-next/dialog/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4384 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
