// The library the search bar knows. COAST_LIBRARY=/path/library.json is a real one, made by prepare.py and private. Without it, the made-up titles.
import { readFileSync } from 'node:fs';

const name = 'virtual:library';
export const library = () => ({
  name: 'library',
  resolveId: (id) => (id === name ? `\0${name}` : undefined),
  load: (id) => (id === `\0${name}` ? `export default ${process.env.COAST_LIBRARY ? readFileSync(process.env.COAST_LIBRARY, 'utf8') : 'null'}` : undefined),
});
