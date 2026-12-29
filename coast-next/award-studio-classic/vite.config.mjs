// The award studio with the awards Coast has today, in their own designs, with light, sparkle, weight and a reveal.
//   bun run --bun vite --config coast-next/award-studio-classic/vite.config.mjs          (try it, port 4392)
//   bun run --bun vite build --config coast-next/award-studio-classic/vite.config.mjs    (static copy in coast-next/award-studio-classic/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4392 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
