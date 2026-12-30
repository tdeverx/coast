// A test page for trying ideas for effects on a canvas. Nothing in the app uses it.
//   bun run --bun vite --config coast-next/sfx/vite.config.mjs          (try it, port 4398)
//   bun run --bun vite build --config coast-next/sfx/vite.config.mjs    (static copy in coast-next/sfx/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4398 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
