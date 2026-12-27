// Cards that grow into a large one with the trailer when someone stays on them. A concept to choose from, not a part of Coast yet.
//   bun run --bun vite --config coast-next/trailer-cards/vite.config.mjs          (try it, port 4397)
//   bun run --bun vite build --config coast-next/trailer-cards/vite.config.mjs    (static copy in coast-next/trailer-cards/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4397 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
