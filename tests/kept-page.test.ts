import { expect, test } from 'bun:test';
import { createKeptPage, isAway, offlineFor, offlineList, offlineRoom } from '../src/lib/offline/kept-page';
import { filesOf, type Built } from '../scripts/offline-files';

const at = 'https://coast.example';
function world(files: Record<string, string>) {
  const held = new Map<string, Response>(), asked: { address: string; options: RequestInit }[] = [];
  const store = {
    match: async (key: RequestInfo | URL) => held.get(String(key))?.clone(),
    put: async (key: RequestInfo | URL, response: Response) => { held.set(String(key), response); },
    delete: async (key: RequestInfo | URL) => held.delete(new URL(String(key)).pathname),
    keys: async () => [...held.keys()].map(key => new Request(at + key)),
  };
  const load = async (address: string, options: RequestInit) => { asked.push({ address, options }); return address in files ? new Response(files[address]) : new Response('', { status: 404 }); };
  return { held, asked, files, page: createKeptPage({ store: async () => store, load }) };
}
const first = () => ({ [offlineList]: '["_app/a.js"]', '/offline': 'the page', '/offline/__data.json': '{}', '/_app/a.js': 'a' });
const read = async (page: ReturnType<typeof createKeptPage>, path: string) => (await page.answer(new URL(path, at)))?.text();

test('the page is kept with its files, asked for as nobody', async () => {
  const { page, asked } = world(first());
  expect(await page.ready()).toBe(false);
  await page.refresh();
  expect(await page.ready()).toBe(true);
  expect(await read(page, '/offline/offline')).toBe('the page');
  expect(await read(page, '/offline/offline/__data.json?x-sveltekit-invalidated=1')).toBe('{}');
  expect(await read(page, '/offline/_app/a.js')).toBe('a');
  expect(asked.every(({ options }) => options.credentials === 'omit')).toBe(true);
});

test('it is fetched again only when Coast has another one, and the old files go', async () => {
  const { page, asked, files, held } = world(first());
  await page.refresh();
  asked.length = 0;
  await page.refresh();
  expect(asked.map(({ address }) => address)).toEqual([offlineList]);
  Object.assign(files, { [offlineList]: '["_app/b.js"]', '/offline': 'the next page', '/_app/b.js': 'b' });
  await page.refresh();
  expect(await read(page, '/offline/offline')).toBe('the next page');
  expect([...held.keys()].sort()).toEqual([offlineList, '/offline/_app/b.js', '/offline/offline', '/offline/offline/__data.json'].sort());
});

test('one that does not come whole leaves the one before', async () => {
  const { page, files } = world(first());
  await page.refresh();
  Object.assign(files, { [offlineList]: '["_app/b.js"]', '/offline': 'the next page' });
  await page.refresh().catch(() => {});
  expect(await read(page, '/offline/offline')).toBe('the page');
  expect(await read(page, '/offline/_app/a.js')).toBe('a');
});

test('where someone wanted to go stays with the browser', () => {
  expect(offlineFor(new URL('/media/1?x=2', at))).toBe(`${offlineRoom}offline#/media/1?x=2`);
});

test('a server in front that says Coast is away is not Coast', () => {
  const says = (status: number, headers = {}) => isAway({ status, headers: new Headers(headers) });
  expect([502, 503, 504].map(status => says(status))).toEqual([true, true, true]);
  expect(says(503, { 'x-coast-request-id': '1' })).toBe(false);
  expect(says(500)).toBe(false);
  expect(says(200)).toBe(false);
});

test('the build writes down what the page needs and nothing the router only leads to', () => {
  const chunk = (fileName: string, more = {}) => ({ type: 'chunk' as const, fileName, isEntry: false, imports: [], dynamicImports: [], moduleIds: [], ...more });
  const built = Object.fromEntries([
    chunk('_app/entry/start.1.js', { isEntry: true, imports: ['_app/runtime.js'] }),
    chunk('_app/entry/app.1.js', { isEntry: true, moduleIds: ['/x/client-optimized/app.js'], dynamicImports: ['_app/nodes/0.1.js', '_app/nodes/7.1.js', '_app/nodes/9.1.js'] }),
    chunk('_app/nodes/0.1.js', { isEntry: true }), chunk('_app/runtime.js'),
    chunk('_app/nodes/7.1.js', { isEntry: true, imports: ['_app/page.js'] }),
    chunk('_app/page.js', { moduleIds: ['/x/src/routes/(away)/offline/+page.svelte'], dynamicImports: ['_app/glass.js'], viteMetadata: { importedCss: new Set(['_app/page.css']), importedAssets: new Set(['_app/font.woff2']) } }),
    chunk('_app/glass.js'), chunk('_app/nodes/9.1.js', { isEntry: true, imports: ['_app/other.js'] }), chunk('_app/other.js'),
  ].map(one => [one.fileName, one])) as Built;
  expect(filesOf('/src/routes/(away)/', built)).toEqual(['_app/entry/app.1.js', '_app/entry/start.1.js', '_app/font.woff2', '_app/glass.js', '_app/nodes/0.1.js', '_app/nodes/7.1.js', '_app/page.css', '_app/page.js', '_app/runtime.js']);
});
