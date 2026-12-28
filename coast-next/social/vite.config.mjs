// Ideas for the social page: what friends watch, rate and say, who is on, parties and clubs.
//   bun run --bun vite --config coast-next/social/vite.config.mjs          (try it, port 4431)
//   bun run --bun vite build --config coast-next/social/vite.config.mjs    (static copy in coast-next/social/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up. The friends always are.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4431 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
