// For You with Security open in the sidebar. `?at=profile` starts somewhere else.
//   bun run --bun vite --config coast-next/security/vite.config.mjs          (try it, port 4411)
//   bun run --bun vite build --config coast-next/security/vite.config.mjs    (static copy in coast-next/security/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4411 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
