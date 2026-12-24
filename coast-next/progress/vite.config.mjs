// The progress row, as For You has it and as a profile has it.
//   bun run --bun vite --config coast-next/progress/vite.config.mjs          (try it, port 4394)
//   bun run --bun vite build --config coast-next/progress/vite.config.mjs    (static copy in coast-next/progress/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4394 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
