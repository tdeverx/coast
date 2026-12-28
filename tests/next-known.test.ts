import { expect, test } from 'bun:test';
import { compileRunes, moduleUrl, svelteUrl } from './fixtures/ui-script';

const read = (path: string) => Bun.file(new URL(`../src/${path}`, import.meta.url)).text();
/** What the server was asked, and whether the page took it back. */
const asked: { path: string; signal: AbortSignal; answer: () => void }[] = [];
(globalThis as { coastAsked?: unknown }).coastAsked = (path: string, signal: AbortSignal) => new Promise((done) => {
  const ids = path.split('ids=')[1]!.split(',');
  asked.push({ path, signal, answer: () => done(Object.fromEntries(ids.map((id) => [id, { friends: [], total: 1 }]))) });
});
const client = moduleUrl('export const api = (path, body, method, { signal }) => globalThis.coastAsked(path, signal);');
const enrichment = moduleUrl(compileRunes(await read('lib/ui/social-enrichment.ts')));
const known = moduleUrl(compileRunes(await read('next/card/known.svelte.ts'))
  .replace('#lib/ui/client.js', client).replace('#lib/ui/social-enrichment.js', enrichment)
  .replace('#lib/ui/card-taste-batch.js', moduleUrl('export const createCardTasteBatch = () => ({ watch: () => () => {}, dispose() {} });')));
const { Known }: typeof import('../src/next/card/known.svelte') = await import(known);
const { rig } = await import(moduleUrl(compileRunes(`import { flushSync } from 'svelte';
export function rig(Known, ids) {
  let data = $state.raw({ social: true, scope: 's1' });
  const known = new Known(() => ({ friends: !!data.social, taste: false, scope: data.scope }));
  const stop = $effect.root(() => { $effect(() => known.show(ids)); });
  flushSync();
  return { known, stop, set(next) { data = next; flushSync(); } };
}`).replace(/(['"])svelte\1/, JSON.stringify(new URL('index-client.js', svelteUrl).href))));

test('the session check that comes every minute asks for no card again and takes nothing back', async () => {
  asked.length = 0;
  const id = '10000000-0000-4000-8000-000000000001', { known, stop, set } = rig(Known, [id]);
  expect(asked).toHaveLength(1);
  set({ social: true, scope: 's1' });
  expect(asked[0]!.signal.aborted).toBeFalse();
  asked[0]!.answer(); await Bun.sleep(0);
  expect(known.social[id]?.total).toBe(1);
  set({ social: true, scope: 's1' });
  expect(asked).toHaveLength(1);
  expect(known.social[id]?.total).toBe(1);
  // Something a friend did is asked for, and without friends there is nothing to ask.
  set({ social: true, scope: 's2' });
  expect(asked).toHaveLength(2);
  asked[1]!.answer(); await Bun.sleep(0);
  set({ social: false, scope: 's2' });
  expect(asked).toHaveLength(2);
  expect(known.social).toEqual({});
  stop();
});
