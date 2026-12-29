// What opens in the player: the queue, subtitles, sound and quality, four ways and as it is today. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/queue/vite.config.mjs          (try it, port 4396)
//   bun run --bun vite build --config coast-next/queue/vite.config.mjs    (static copy in coast-next/.preview-queue)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4396 }, build: { ...base.build, outDir: resolve(here, '../.preview-queue') } };
