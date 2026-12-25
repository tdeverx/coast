// The new front end on its own. It never loads the live app's routes or data.
//   bun run --bun vite --config coast-next/vite.config.mjs          (try it, port 4370)
//   bun run --bun vite build --config coast-next/vite.config.mjs    (static copy in coast-next/.preview)
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { library } from './search/library.mjs';

const here = import.meta.dirname;
export default {
  root: resolve(here, 'for-you'), base: './', publicDir: false, configFile: false,
  plugins: [svelte({ configFile: false, preprocess: vitePreprocess() }), library()],
  server: { port: 4370, host: '127.0.0.1', fs: { allow: [resolve(here, '..')] } },
  build: { outDir: resolve(here, '.preview'), emptyOutDir: true, target: 'esnext', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
};
