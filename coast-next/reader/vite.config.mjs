// The takes on the e-book reader, on a page of their own.
//   bun run --bun vite --config coast-next/reader/vite.config.mjs          (try it, port 4391)
//   bun run --bun vite build --config coast-next/reader/vite.config.mjs    (static copy in coast-next/.preview-reader)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4391 }, build: { ...base.build, outDir: resolve(here, '../.preview-reader') } };
