// Ten numbered ideas for the stats page and the calendar. Concepts, nothing in the app uses them.
//   sh coast-next/time/art.sh                                              (once, draws the pictures)
//   bun run --bun vite --config coast-next/time/vite.config.mjs            (try it, port 4440)
//   bun run --bun vite build --config coast-next/time/vite.config.mjs      (static copy in coast-next/time/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4440 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
