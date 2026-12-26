// The material picker, on For You.
//   bun run --bun vite --config coast-next/materials/vite.config.mjs          (try it, port 4397)
//   bun run --bun vite build --config coast-next/materials/vite.config.mjs    (static copy in coast-next/materials/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4397 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
