// The Automations tab, its canvas, and what a member sees of it.
//   bun run --bun vite --config coast-next/automations/vite.config.mjs          (try it, port 4395)
//   bun run --bun vite build --config coast-next/automations/vite.config.mjs    (static copy in coast-next/automations/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4395 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
