import { afterAll, beforeAll, expect, test } from 'bun:test';
import { fileURLToPath } from 'node:url';
import { compileModule } from 'svelte/compiler';
import { eraseTypeScript } from './fixtures/ui-script';

const root = fileURLToPath(new URL('../', import.meta.url));
// The page as it is, in a bundle of its own. Only the address and what is drawn are stood in for, and Coast's server by the test.
const entry = `import { flushSync } from 'svelte'; import { titled } from '${root}src/next/title/sheet.svelte.ts';
    export async function rowsOf(detail) {
      const gone = new AbortController(), can = new Proxy({}, { get: () => true }), known = { social: {}, show() {} }, none = async () => [];
      let page; const stop = $effect.root(() => { page = titled(detail.item.id, { read: async () => detail, episodes: none, scenes: none, clips: none, insights: async () => null, crop: async () => undefined })({ known, can, me: 'me', revision: '', socialRevision: '', gone: gone.signal, up() {}, show() {} }); });
      const settle = async () => { flushSync(); await new Promise((done) => setTimeout(done)); flushSync(); };
      await settle();
      // Every row comes into view.
      for (const row of page.rows) await row.ask?.();
      await settle();
      const rows = page.rows.map(({ key, cards = [] }) => ({ key, cards: cards.map(({ title }) => title.id) }));
      gone.abort(); stop();
      return rows;
    }`;
let rowsOf: (detail: unknown) => Promise<{ key: string; cards: string[] }[]>;
beforeAll(async () => {
  const built = await Bun.build({ entrypoints: ['entry'], target: 'browser', conditions: ['browser', 'svelte'], plugins: [{ name: 'page', setup(build) {
    build.onResolve({ filter: /^entry$/ }, ({ path }) => ({ path, namespace: 'stand' }));
    build.onResolve({ filter: /^\$app\// }, ({ path }) => ({ path, namespace: 'app' }));
    build.onLoad({ filter: /.*/, namespace: 'stand' }, () => ({ contents: compileModule(entry, { filename: 'entry.svelte.js', generate: 'client' }).js.code, loader: 'js', resolveDir: root }));
    build.onLoad({ filter: /.*/, namespace: 'app' }, () => ({ contents: `export const goto = async () => {}, invalidateAll = goto, pushState = goto, replaceState = goto, beforeNavigate = goto, afterNavigate = goto, onNavigate = goto, preloadData = goto, preloadCode = goto, invalidate = goto, refreshAll = goto, browser = false, dev = false, page = { url: new URL('http://coast.test/'), params: {}, data: {}, state: {} }, navigating = {}, updated = {}, resolve = (path) => path, base = '', assets = '', version = '';`, loader: 'js' }));
    build.onResolve({ filter: /\?(?:raw|worker&inline)$/ }, ({ path }) => ({ path, namespace: 'drawn' }));
    build.onLoad({ filter: /.*/, namespace: 'drawn' }, () => ({ contents: 'export default "";', loader: 'js' }));
    build.onLoad({ filter: /\.svelte$/ }, () => ({ contents: 'export default () => {};', loader: 'js' }));
    build.onLoad({ filter: /\.svelte\.[jt]s$/ }, async ({ path }) => ({ contents: compileModule(eraseTypeScript(await Bun.file(path).text()), { filename: path, generate: 'client' }).js.code, loader: 'js' }));
  } }] });
  if (!built.success) throw new AggregateError(built.logs, 'The page was not bundled');
  ({ rowsOf } = await import(`data:text/javascript;base64,${Buffer.from(await built.outputs[0]!.text()).toString('base64')}`));
}, 30_000);

const real = globalThis.fetch;
afterAll(() => { globalThis.fetch = real; });
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const titleOf = (n: number, kind: string, title: string) => ({ id: id(n), workId: id(n), kind, title, href: `/media/${id(n)}`, available: true, genres: [] });
const detailOf = (item: ReturnType<typeof titleOf>) => ({ item, episodes: [], members: [], parents: [], next: null, seasons: [], collections: [] });

test('Two titles with one name are not the same story', async () => {
  const show = titleOf(1, 'show', 'Night Ferry'), movie = titleOf(2, 'movie', 'Night Ferry'), book = titleOf(3, 'book', 'Night Ferry');
  for (const [item, others] of [[show, [movie, book]], [movie, [show, book]]] as const) {
    const asks: string[] = [];
    globalThis.fetch = (async (path: string | URL | Request) => { asks.push(String(path)); return Response.json(String(path).includes('search') ? { items: others } : String(path).includes('/stats/') ? { years: [], times: [], on: [], stars: [], people: [] } : {}); }) as typeof fetch;
    const rows = await rowsOf(detailOf(item));
    expect(rows.map(({ key }) => key)).toContain('about');
    expect(rows.flatMap(({ cards }) => cards).filter((one) => others.some((other) => other.id === one))).toEqual([]);
    expect(asks.filter((path) => path.includes('search'))).toEqual([]);
  }
});
