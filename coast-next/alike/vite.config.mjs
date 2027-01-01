// The titles and pictures are private and stay out of the repository: ALIKE names the file, made by `pack.py` in the project's shared folder.
// bun run --bun vite build --config coast-next/alike/vite.config.mjs --assetsInlineLimit 10000000
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:alike';
const data = { name: 'alike', resolveId: (id) => (id === name ? `\0${name}` : undefined), load: (id) => (id === `\0${name}` ? `export default JSON.parse(${JSON.stringify(readFileSync(process.env.ALIKE, 'utf8'))})` : undefined) };
export default { ...base, root: here, plugins: [...base.plugins, data], server: { ...base.server, port: 4471 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
