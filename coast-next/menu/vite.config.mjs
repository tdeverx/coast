// The menu and how the library is split: nine ways, and five kinds of menu, on one page. Everything in it is made up.
//   bun run --bun vite --config coast-next/menu/vite.config.mjs          (try it, port 4402)
//   bun run --bun vite build --config coast-next/menu/vite.config.mjs    (static copy in coast-next/menu/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4402 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
