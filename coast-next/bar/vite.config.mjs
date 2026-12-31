// Every way the media bar, the controls and the small player look, each on a screen of its own.
//   bun run --bun vite --config coast-next/bar/vite.config.mjs          (try one, port 4394, view.html#full-song)
//   bun run --bun vite build --config coast-next/bar/vite.config.mjs    (static copy in coast-next/.preview-bar)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4394 }, build: { ...base.build, outDir: resolve(here, '../.preview-bar'), assetsInlineLimit: 1e7, rollupOptions: { input: resolve(here, 'view.html'), output: { codeSplitting: false } } } };
