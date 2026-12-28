// Six ideas for the profile page. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/profile/vite.config.mjs          (try it, port 4425)
//   bun run --bun vite build --config coast-next/profile/vite.config.mjs    (static copy in coast-next/profile/.preview)
// COAST_LIBRARY=/path/library.json draws it with a real library, COAST_MEDIA=/path/media.json with real books, music and games. Neither goes in here. Without them it is all made up.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:media';
const media = { name: 'media', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => (id === `\0${name}` ? `export default ${process.env.COAST_MEDIA ? readFileSync(process.env.COAST_MEDIA, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, media], server: { ...base.server, port: 4425 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
