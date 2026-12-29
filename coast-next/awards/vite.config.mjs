// Ten looks for awards without 3D: small, large, in the sidebar and as they are earned. Concepts only.
//   bun run --bun vite --config coast-next/awards/vite.config.mjs          (try it, port 4441)
//   bun run --bun vite build --config coast-next/awards/vite.config.mjs    (static copy in coast-next/awards/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4441 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
