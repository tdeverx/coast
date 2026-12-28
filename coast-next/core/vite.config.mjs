// The way round Coast: what stands at the top left, what stands at the foot, and every page as rows or as the grid. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/core/vite.config.mjs          (try it, port 4424)
//   bun run --bun vite build --config coast-next/core/vite.config.mjs    (static copy in coast-next/core/.preview)
// COAST_LIBRARY=/path/library.json and MEDIA=/path/media.json draw it with a real library, which never goes in here. Without them the titles are made up.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:media';
const media = { name: 'media', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.MEDIA ? readFileSync(process.env.MEDIA, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, media], server: { ...base.server, port: 4424 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
