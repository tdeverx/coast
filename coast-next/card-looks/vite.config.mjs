// Ideas for how the media card looks: every style on every shape, in every state and in every place, and a pass on its badges.
//   bun run --bun vite --config coast-next/card-looks/vite.config.mjs          (try it, port 4392)
//   bun run --bun vite build --config coast-next/card-looks/vite.config.mjs    (static copy in coast-next/card-looks/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4392 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
