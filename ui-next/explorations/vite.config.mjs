// The new-UI side runs on its own. It never loads the live app's routes or data.
//   bun run --bun vite --config ui-next/explorations/vite.config.mjs          (try it)
//   bun run --bun vite build --config ui-next/explorations/vite.config.mjs    (static copy)
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwind from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { geometry } from '../styles/geometry.mjs';

const here = import.meta.dirname;
const repo = resolve(here, '../..');
export default {
  root: resolve(here, process.env.EXPLORATION ?? 'sidebar'), base: './', publicDir: false, configFile: false,
  css: { postcss: { plugins: [geometry] } },
  resolve: { alias: { '@static': resolve(repo, 'static') } },
  plugins: [
    { name: 'coast-local-assets', enforce: 'pre',
      transform(code, file) {
        if (/\.(css|svelte)(\?|$)/.test(file)) return code
          .replaceAll("url('/fonts/", "url('@static/fonts/").replaceAll("url('/coast-mark.png')", "url('@static/coast-mark.png')");
      },
      resolveId(id) { if (['$app/navigation', '$app/state', '$app/forms'].includes(id)) return resolve(here, 'fixture.svelte.js'); } },
    svelte({ configFile: false, preprocess: vitePreprocess() }), tailwind()
  ],
  server: { port: 4360, host: '127.0.0.1', fs: { allow: [repo] } },
  build: { outDir: resolve(repo, 'ui-next/.preview'), emptyOutDir: true, target: 'esnext', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, rollupOptions: { output: { manualChunks: id => /universe\/art\/(marvel|dc|star-wars)-/.exec(id)?.[1], entryFileNames: 'assets/[name].js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' } } }
};
