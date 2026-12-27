// Ideas for the pages that are missing: a person, a network or a studio, Discover, a profile, everyone in a title, more like it.
//   bun run --bun vite --config coast-next/more-pages/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/more-pages/vite.config.mjs    (static copy in coast-next/more-pages/.preview)
// COAST_LIBRARY=/path/library.json and PAGES=/path/pages.json put real titles and people in it. They are kept outside the repo, and the copy is private then.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, found = 'virtual:pages';
const pages = { name: 'pages', resolveId: (id) => (id === found ? `\0${found}` : undefined), load: (id) => (id === `\0${found}` ? `export default ${process.env.PAGES ? readFileSync(process.env.PAGES, 'utf8') : 'null'}` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, pages], server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
