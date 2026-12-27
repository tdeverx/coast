// Ideas for asking for a title, following it and answering it, by number, in the sidebar.
//   bun run --bun vite --config coast-next/asking/vite.config.mjs          (try it, port 4392)
//   bun run --bun vite build --config coast-next/asking/vite.config.mjs    (static copy in coast-next/.preview-asking)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4392 }, build: { ...base.build, outDir: resolve(here, '../.preview-asking') } };
