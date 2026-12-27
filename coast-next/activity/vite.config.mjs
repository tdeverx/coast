// The Activity page of the hub on its own page.
//   bun run --bun vite --config coast-next/activity/vite.config.mjs          (try it, port 4376)
//   bun run --bun vite build --config coast-next/activity/vite.config.mjs    (static copy in coast-next/.preview-activity)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4376 }, build: { ...base.build, outDir: resolve(here, '../.preview-activity') } };
