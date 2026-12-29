// Ten ways a review or a comment can look on a card, by number. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/said/vite.config.mjs          (try it, port 4433)
//   bun run --bun vite build --config coast-next/said/vite.config.mjs    (static copy in coast-next/said/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, which never goes in here. Without it the titles are made up.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4433 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
