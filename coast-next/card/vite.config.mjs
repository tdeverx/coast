// A card of every kind to set up: its shape, its name and which badge goes where.
//   bun run --bun vite --config coast-next/card/vite.config.mjs          (try it, port 4385)
//   bun run --bun vite build --config coast-next/card/vite.config.mjs    (static copy in coast-next/card/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4385 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
