// The award studio with the awards Coast has today, in their own designs, with light, sparkle, weight and a reveal.
//   bun run --bun vite --config coast-next/award-studio-classic/vite.config.mjs          (try it, port 4392)
//   bun run --bun vite build --config coast-next/award-studio-classic/vite.config.mjs    (static copy in coast-next/award-studio-classic/.preview)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, root = resolve(here, '../..');
/** The real pieces ask for what belongs to Coast in its own way. */
const coast = { name: 'coast', enforce: 'pre', resolveId(id, from) { if (id.startsWith('#lib/')) return this.resolve(resolve(root, 'src/lib', id.slice(5).replace(/\.js$/, '')), from); } };
export default { ...base, root: here, plugins: [coast, ...base.plugins], server: { ...base.server, port: 4392 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
