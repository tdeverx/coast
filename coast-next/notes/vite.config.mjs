// The pill, Caption and the shared note, on a page of their own.
//   bun run --bun vite --config coast-next/notes/vite.config.mjs
//   bun run --bun vite build --config coast-next/notes/vite.config.mjs --assetsInlineLimit 10000000
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

export default { ...base, root: import.meta.dirname, build: { ...base.build, outDir: resolve(import.meta.dirname, '.preview') } };
