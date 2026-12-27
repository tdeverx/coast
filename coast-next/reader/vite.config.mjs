// The reader of the new interface, on a page of its own.
//   bun run --bun vite --config coast-next/reader/vite.config.mjs          (try it, port 4391)
//   bun run --bun vite build --config coast-next/reader/vite.config.mjs    (static copy in coast-next/.preview-reader)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, root = resolve(here, '../..');
/** What needs a server. */
const server = /^(\$app\/state|#lib\/(analytics\/reader-client|playback\/synced\/client\.svelte|playback\/client\.svelte|reading\/client\.svelte|ui\/client)\.js|\.\/client\.svelte|\.\.\/notes\/told)$/;
const standin = {
  name: 'standin', enforce: 'pre',
  resolveId(id, from) {
    if (server.test(id) && from?.startsWith(resolve(root, 'src'))) return resolve(here, 'standin.svelte.ts');
    if (from?.startsWith(resolve(root, 'src/next/player')) && /^\.\/(Among|Sets)\.svelte$/.test(id)) return resolve(here, 'Nothing.svelte');
    if (id.startsWith('#lib/')) return this.resolve(resolve(root, 'src/lib', id.slice(5).replace(/\.js$/, '')), from);
  },
};
export default { ...base, root: here, plugins: [standin, ...base.plugins], assetsInclude: ['**/*.epub', '**/*.cbz'], server: { ...base.server, port: 4391 }, build: { ...base.build, outDir: resolve(here, '../.preview-reader') } };
