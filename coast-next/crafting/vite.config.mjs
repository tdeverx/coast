// Crafting from what you watch: ingredients, a bakery, a brewery and a movie night. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/crafting/vite.config.mjs          (try it, port 4431)
//   bun run --bun vite build --config coast-next/crafting/vite.config.mjs    (static copy in coast-next/crafting/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4431 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
