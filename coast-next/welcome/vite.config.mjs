// Welcome back, as one briefing in two forms, on a page of its own.
//   bun run --bun vite --config coast-next/welcome/vite.config.mjs          (try it, port 4412)
//   bun run --bun vite build --config coast-next/welcome/vite.config.mjs    (static copy in coast-next/.preview-welcome)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4412 }, build: { ...base.build, outDir: resolve(here, '../.preview-welcome') } };
