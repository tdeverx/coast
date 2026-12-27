// Rain and snow over For You.
//   bun run --bun vite --config coast-next/weather/vite.config.mjs          (try it, port 4384)
//   bun run --bun vite build --config coast-next/weather/vite.config.mjs    (static copy in coast-next/weather/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4384 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
