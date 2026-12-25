// Picking who you are on the whole screen, in ten ways, and quickly in the sidebar in four.
//   bun run --bun vite --config coast-next/switching/vite.config.mjs          (try it, port 4392)
//   bun run --bun vite build --config coast-next/switching/vite.config.mjs    (static copy in coast-next/.preview-switching)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4392 }, build: { ...base.build, outDir: resolve(here, '../.preview-switching') } };
