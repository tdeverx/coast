// Sixty numbered ideas for stats on the page of a movie, a show, a record, a book, a comic or a game. Concepts, nothing in the app uses them.
//   ITEM_STATS=/path/data.json bun run --bun vite --config coast-next/item-stats/vite.config.mjs          (try it, port 4450)
//   ITEM_STATS=/path/data.json bun run --bun vite build --config coast-next/item-stats/vite.config.mjs    (static copy in coast-next/item-stats/.preview)
// The pictures are private and never go in here. `gather.py` beside them says how they were put together.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:item-stats';
const data = { name: 'item-stats', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => { if (id !== `\0${name}`) return; if (!process.env.ITEM_STATS) throw new Error('Say where the pictures are: ITEM_STATS=/path/data.json'); return `export default JSON.parse(${JSON.stringify(readFileSync(process.env.ITEM_STATS, 'utf8'))})`; } };
export default { ...base, root: here, plugins: [...base.plugins, data], server: { ...base.server, port: 4450 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
