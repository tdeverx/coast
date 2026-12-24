// Four takes on the bar at the top left. Same rules as For You: made of Coastal, never loads the live app.
//   bun run --bun vite --config coast-next/search/vite.config.mjs          (try it, port 4371)
//   bun run --bun vite build --config coast-next/search/vite.config.mjs    (static copy in coast-next/.preview-search)
// COAST_LIBRARY=/path/library.json uses a real library made by prepare.py. Without it, the made-up titles.
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const here = import.meta.dirname, name = 'virtual:library', real = process.env.COAST_LIBRARY;
export default {
  root: here, base: './', publicDir: false, configFile: false,
  plugins: [
    svelte({ configFile: false, preprocess: vitePreprocess() }),
    { name: 'library', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => (id === `\0${name}` ? `export default ${real ? readFileSync(real, 'utf8') : 'null'}` : undefined) },
  ],
  server: { port: 4371, host: '127.0.0.1', fs: { allow: [resolve(here, '../..')] } },
  build: { outDir: resolve(here, '../.preview-search'), emptyOutDir: true, target: 'esnext', assetsInlineLimit: 10_000_000, chunkSizeWarningLimit: 20_000,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('virtual:library') ? 'library' : undefined) } } },
};
