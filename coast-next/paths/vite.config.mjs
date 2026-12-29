// Four gamification paths to play, by number: Explorer, Raider, Builder, Detective.
//   bun run --bun vite --config coast-next/paths/vite.config.mjs          (try it, port 4397)
//   bun run --bun vite build --config coast-next/paths/vite.config.mjs    (static copy in coast-next/.preview-paths)
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
export default { ...base, root: here, server: { ...base.server, port: 4397 }, build: { ...base.build, outDir: resolve(here, '../.preview-paths') } };
