// The reference: every piece side by side, with its docs.
//   bun run --bun vite --config coastal/reference/vite.config.mjs          (try it, port 4380)
//   bun run --bun vite build --config coastal/reference/vite.config.mjs    (static copy in coastal/reference/.preview)
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { coastal } from './read';

const here = import.meta.dirname;
export default {
  root: here, base: './', publicDir: false, configFile: false,
  plugins: [svelte({ configFile: false, preprocess: vitePreprocess() }), coastal()],
  server: { port: 4380, host: '127.0.0.1', fs: { allow: [resolve(here, '../..')] } },
  build: { outDir: resolve(here, '.preview'), emptyOutDir: true, target: 'esnext', chunkSizeWarningLimit: 4000, rolldownOptions: { input: { index: resolve(here, 'index.html'), screen: resolve(here, 'screen.html') } } },
};
