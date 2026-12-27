// Ideas for planning a party in the sidebar, over the pages it starts from. It shares its titles and scenes with coast-next/spruce.
//   bun run --bun vite --config coast-next/plan/vite.config.mjs          (try it, port 4398)
//   bun run --bun vite build --config coast-next/plan/vite.config.mjs    (static copy in coast-next/plan/.preview)
// COAST_LIBRARY and SPRUCE put real titles in it, as there. They are kept outside the repo, and the copy is private then.
import { resolve } from 'node:path';
import base from '../spruce/vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4398 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
