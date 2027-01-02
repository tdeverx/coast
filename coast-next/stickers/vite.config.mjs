// A demo of one thing: stickers made from someone's own library by rules, pulled off their sheet and slapped on a profile.
//   LIBRARY=/a/folder bun run --bun vite --config coast-next/stickers/vite.config.mjs          (try it, port 4432)
//   LIBRARY=/a/folder bun run --bun vite build --config coast-next/stickers/vite.config.mjs    (static copy in coast-next/.preview-stickers)
// LIBRARY is what make/ made. It holds real titles and artwork, so it stays outside the repository.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
// make/ loads these two as plain scripts, from a page without a server. The page here wants the same ones as modules.
const shared = { name: 'shared-drawings', transform: (code, id) => (id.endsWith('/make/themes.js') ? `${code}\nexport { drawings, themes, sketch, grounds };` : id.endsWith('/make/shapes.js') ? `${code}\nexport { shapes };` : undefined) };
export default { ...base, plugins: [shared, ...(base.plugins ?? [])], root: here, publicDir: process.env.LIBRARY ?? false, server: { ...base.server, port: 4432 }, build: { ...base.build, outDir: resolve(here, '../.preview-stickers') } };
