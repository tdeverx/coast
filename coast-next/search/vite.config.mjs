// Four takes on the bar at the top left. Same rules as For You: made of Coastal, never loads the live app.
//   bun run --bun vite --config coast-next/search/vite.config.mjs          (try it, port 4371)
//   bun run --bun vite build --config coast-next/search/vite.config.mjs    (static copy in coast-next/.preview-search)
// COAST_LIBRARY=/path/library.json uses a real library made by prepare.py. Without it, the made-up titles.
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { library } from './library.mjs';

const here = import.meta.dirname;
export default {
  root: here, base: './', publicDir: false, configFile: false,
  plugins: [svelte({ configFile: false, preprocess: vitePreprocess() }), library()],
  server: { port: 4371, host: '127.0.0.1', fs: { allow: [resolve(here, '../..')] } },
  build: { outDir: resolve(here, '../.preview-search'), emptyOutDir: true, target: 'esnext', assetsInlineLimit: 10_000_000, chunkSizeWarningLimit: 20_000,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('virtual:library') ? 'library' : undefined) } } },
};
