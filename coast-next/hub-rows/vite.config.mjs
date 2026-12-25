// The first rows of the hub on their own page: party, requests, Backstage.
//   bun run --bun vite --config coast-next/hub-rows/vite.config.mjs          (try it, port 4377)
//   bun run --bun vite build --config coast-next/hub-rows/vite.config.mjs    (static copy in coast-next/.preview-hub-rows)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4377 }, build: { ...base.build, outDir: resolve(here, '../.preview-hub-rows') } };
