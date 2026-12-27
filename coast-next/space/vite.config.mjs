// Every piece with something in it, together, to see that the space at the start and end of each is the same.
//   bun run --bun vite --config coast-next/space/vite.config.mjs          (try it, port 4374)
//   bun run --bun vite build --config coast-next/space/vite.config.mjs    (static copy in coast-next/space/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4374 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
