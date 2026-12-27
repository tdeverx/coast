// Ideas for the page someone gets who opens a link to one movie, episode, comic or song.
//   bun run --bun vite --config coast-next/shared-link/vite.config.mjs          (try it, port 4398)
//   bun run --bun vite build --config coast-next/shared-link/vite.config.mjs    (static copy in coast-next/shared-link/.preview)
// COAST_LIBRARY=/path/library.json and SHARED=/path/shared.json put real titles in it. They are kept outside the repo, and the copy is private then.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:shared';
const shared = { name: 'shared', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.SHARED ? readFileSync(process.env.SHARED, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, shared], server: { ...base.server, port: 4398 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
