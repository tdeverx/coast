// A demo of collecting: coins, packs, cards, decks, trading, stickers and a streak, over a few pretend evenings.
//   bun run --bun vite --config coast-next/collecting/vite.config.mjs          (try it, port 4431)
//   bun run --bun vite build --config coast-next/collecting/vite.config.mjs    (static copy in coast-next/.preview-collecting)
// The pictures are painted by `paint/`, see there.
import { resolve } from 'node:path';
import base from '../vite.config.mjs';

const here = import.meta.dirname;
/** The collector card is used as it is. Only its two words for what something is are the ones Coast says today. */
const words = { name: 'words', enforce: 'pre', transform(code, id) {
  if (!id.includes('renderers/awards/achievement-card.js')) return;
  const said = code.replace("'Series':'Film'", "'Show':'Movie'").replace("'TELEVISION COLLECTION':'FILM COLLECTION'", "'SHOW COLLECTION':'MOVIE COLLECTION'");
  if ((said.match(/'SHOW COLLECTION'|'Show'/g) ?? []).length !== 2) throw new Error('The collector card says something else now');
  return said;
} };
// The pictures go in with the code, so the copy is a handful of files.
export default { ...base, root: here, plugins: [words, ...base.plugins], server: { ...base.server, port: 4431 }, build: { ...base.build, assetsInlineLimit: (file) => /\.(webp|svg)$/.test(file), outDir: resolve(here, '../.preview-collecting') } };
