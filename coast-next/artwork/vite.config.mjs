// Choosing the artwork of one title on the shared canvas. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/artwork/vite.config.mjs          (try it, port 4472)
//   bun run --bun vite build --config coast-next/artwork/vite.config.mjs    (static copy in coast-next/artwork/.preview)
// ARTWORK names a folder with real artwork, which never goes in here: titles.json, and packs/ with the pictures it names. Without it the titles are made up.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:artwork', from = process.env.ARTWORK;
const artwork = { name: 'artwork', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${from ? readFileSync(resolve(from, 'titles.json'), 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, publicDir: from ? resolve(from, 'public') : false, plugins: [...base.plugins, artwork], server: { ...base.server, port: 4472 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
