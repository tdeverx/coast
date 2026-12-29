// Four shapes for the cards of the library, by number, in the real grid. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/card-shapes/vite.config.mjs          (try it, port 4431)
//   bun run --bun vite build --config coast-next/card-shapes/vite.config.mjs    (static copy in coast-next/card-shapes/.preview)
// COAST_LIBRARY=/path/library.json and MEDIA=/path/media.json draw it with a real library, which never goes in here. Without them the titles are made up.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:media';
const media = { name: 'media', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.MEDIA ? readFileSync(process.env.MEDIA, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, media], server: { ...base.server, port: 4431 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
