// Universe hubs, seven ideas on one page.
//   bun run --bun vite --config coast-next/universe/vite.config.mjs    (try it, port 4394)
//   bun run --bun vite build --config coast-next/universe/vite.config.mjs --assetsInlineLimit 10000000    (one page, in .preview/universe)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4394 }, build: { ...base.build, outDir: resolve(here, '../.preview/universe') } };
