// The People tab: groups, one person, admins, what people ask for, and Coast as someone else sees it.
//   bun run --bun vite --config coast-next/people/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/people/vite.config.mjs    (static copy in coast-next/people/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
