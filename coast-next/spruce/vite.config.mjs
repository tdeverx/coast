// Ideas for the pages of a movie, a show and a collection, on top of what is approved for them.
//   bun run --bun vite --config coast-next/spruce/vite.config.mjs          (try it, port 4397)
//   bun run --bun vite build --config coast-next/spruce/vite.config.mjs    (static copy in coast-next/spruce/.preview)
// COAST_LIBRARY=/path/library.json and SPRUCE=/path/spruce.json put real titles and scenes in it. They are kept outside the repo, and the copy is private then.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:spruce';
const spruce = { name: 'spruce', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.SPRUCE ? readFileSync(process.env.SPRUCE, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, spruce], server: { ...base.server, port: 4397 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
