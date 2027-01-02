// Five numbered ideas for the page where one person sees their own stats, 11 to 15. Concepts, nothing in the app uses them.
//   STATS_PAGE=/path/data.json bun run --bun vite --config coast-next/stats-page/vite.config.mjs          (try it, port 4460)
//   STATS_PAGE=/path/data.json bun run --bun vite build --config coast-next/stats-page/vite.config.mjs    (static copy in coast-next/stats-page/.preview)
// The pictures and titles are private and never go in here. `gather.py` beside them says how they were put together.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:stats-page';
const data = { name: 'stats-page', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => { if (id !== `\0${name}`) return; if (!process.env.STATS_PAGE) throw new Error('Say where the pictures are: STATS_PAGE=/path/data.json'); return `export default JSON.parse(${JSON.stringify(readFileSync(process.env.STATS_PAGE, 'utf8'))})`; } };
export default { ...base, root: here, plugins: [...base.plugins, data], server: { ...base.server, port: 4460 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
