// Thirty numbered ideas for what stands under the small player once the credits roll. Concepts, nothing in the app uses them.
//   POST_PLAY=/path/data.json bun run --bun vite --config coast-next/post-play/vite.config.mjs          (try it, port 4460)
//   POST_PLAY=/path/data.json bun run --bun vite build --config coast-next/post-play/vite.config.mjs --assetsInlineLimit 10000000   (static copy in coast-next/post-play/.preview)
// The pictures are private and never go in here. `gather.py` beside them says how they were put together.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:post-play';
const data = { name: 'post-play', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => { if (id !== `\0${name}`) return; if (!process.env.POST_PLAY) throw new Error('Say where the pictures are: POST_PLAY=/path/data.json'); return `export default JSON.parse(${JSON.stringify(readFileSync(process.env.POST_PLAY, 'utf8'))})`; } };
export default { ...base, root: here, plugins: [...base.plugins, data], server: { ...base.server, port: 4460 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
