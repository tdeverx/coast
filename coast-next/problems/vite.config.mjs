// Ideas for saying that something is wrong with a title, following that and answering it, by number.
//   bun run --bun vite --config coast-next/problems/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/problems/vite.config.mjs    (static copy in coast-next/.preview-problems)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '../.preview-problems') } };
