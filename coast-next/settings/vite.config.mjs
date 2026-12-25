// For You with the settings open. `?at=you/look` or `?at=server/people` starts somewhere else.
//   bun run --bun vite --config coast-next/settings/vite.config.mjs          (try it, port 4379)
//   bun run --bun vite build --config coast-next/settings/vite.config.mjs    (static copy in coast-next/settings/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4379 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
