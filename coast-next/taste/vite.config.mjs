// How people can teach Coast their taste, by number. A concept, nothing in the app uses it.
//   bun run --bun vite --config coast-next/taste/vite.config.mjs          (try it, port 4431)
//   bun run --bun vite build --config coast-next/taste/vite.config.mjs    (static copy in coast-next/taste/.preview)
//   bun coast-next/taste/try.ts                                           (the numbers alone)
// POSTERS=/path is a folder with a picture for each movie, `knives-out.jpg`. They are not ours, so they never go in here. Without it the cards say their names.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname, name = 'virtual:posters', from = process.env.POSTERS;
const posters = {
  name: 'posters', resolveId: (id) => (id === name ? `\0${name}` : undefined),
  load: (id) => (id === `\0${name}` ? `export default ${JSON.stringify(Object.fromEntries(from ? readdirSync(from).filter((file) => file.endsWith('.jpg')).map((file) => [file.slice(0, -4), `data:image/jpeg;base64,${readFileSync(join(from, file), 'base64')}`]) : []))}` : undefined),
};
export default { ...base, root: here, plugins: [...base.plugins, posters], server: { ...base.server, port: 4431 }, build: { ...base.build, outDir: resolve(here, '.preview') } };
