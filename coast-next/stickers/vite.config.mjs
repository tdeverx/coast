// A demo of one thing: pulling a sticker off its sheet and slapping it on a profile. The stickers are the ones `collecting/` painted.
//   bun run --bun vite --config coast-next/stickers/vite.config.mjs          (try it, port 4432)
//   bun run --bun vite build --config coast-next/stickers/vite.config.mjs    (static copy in coast-next/.preview-stickers)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4432 }, build: { ...base.build, assetsInlineLimit: (file) => /\.(webp|svg)$/.test(file), outDir: resolve(here, '../.preview-stickers') } };
