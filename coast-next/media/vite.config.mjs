// Ideas for everything that is not a movie or a show: books, comics, audiobooks, music and games.
//   bun run --bun vite --config coast-next/media/vite.config.mjs          (try it, port 4397)
//   bun run --bun vite build --config coast-next/media/vite.config.mjs    (static copy in coast-next/media/.preview)
// MEDIA=/path/media.json puts real titles in it. They are kept outside the repo, and the copy is private then.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:media';
const media = { name: 'media', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.MEDIA ? readFileSync(process.env.MEDIA, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, media], server: { ...base.server, port: 4397 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
