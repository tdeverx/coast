import adapter from '@sveltejs/adapter-bun';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { offlineFiles } from './scripts/offline-files.ts';

export default defineConfig({
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: vitePreprocess(),
      // Fits a 5 MB profile image once encoded. Signed-out requests keep the usual 512 KB limit in hooks.server.ts.
      adapter: adapter({ precompress: true, serverOptions: { maxRequestBodySize: 8 * 1024 * 1024 } }),
      output: { linkHeaderPreload: false },
      // The new interface starts it itself, see src/next/kept.ts.
      serviceWorker: { register: false }
    }),
    offlineFiles('/src/routes/(away)/', '_app/offline.json')
  ],
  resolve: {
    alias: { '#coast-browser-assets': fileURLToPath(new URL('./scripts/browser-asset-retention.ts', import.meta.url)) }
  },
  server: { fs: { strict: true } }
});
