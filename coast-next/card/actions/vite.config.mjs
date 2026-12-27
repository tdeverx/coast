// The card's menu for every kind of title, every state and everyone who may use it.
//   bun run --bun vite --config coast-next/card/actions/vite.config.mjs          (try it, port 4386)
//   bun run --bun vite build --config coast-next/card/actions/vite.config.mjs    (static copy in coast-next/card/actions/.preview)
import { resolve } from 'node:path';
import base from '../../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4386 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
