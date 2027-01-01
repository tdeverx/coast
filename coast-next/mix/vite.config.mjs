// A mix of someone's own on For You, in the sidebar, in the guide and in the player. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/mix/vite.config.mjs          (try it, port 4471)
//   bun run --bun vite build --config coast-next/mix/vite.config.mjs    (static copy in coast-next/mix/.preview)
// COAST_LIBRARY, MEDIA and MIX name files with a real library, which never goes in here. Without them the titles are made up.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import core from '../core/vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:mix';
const mix = { name: 'mix', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.MIX ? readFileSync(process.env.MIX, 'utf8') : 'null'}` : undefined) };
export default { ...core, root: here, plugins: [...core.plugins, mix], server: { ...core.server, port: 4471 }, build: { ...core.build, outDir: resolve(here, '.preview') } };
