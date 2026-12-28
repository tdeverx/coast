import { expect, test } from 'bun:test';
import { componentScript } from './fixtures/ui-script';

/** `hear` and `serve` of the hub, on their own. */
async function hub() {
  const source = await Bun.file(new URL('../src/next/hub/hub.svelte.ts', import.meta.url)).text();
  const part = (name: string) => source.match(new RegExp(`^  ${name} = .*$`, 'm'))![0].replace(/\(side: [^)]*\)/, '(side)').replace(/\(to: HubPlace, at: string\[\] = \[\]\)/, '(to, at = [])').replace('this.#through = false; ', '');
  return new Function(`return new class { strip = false; open = false; place; at = []; read = 0; told() { return { refresh: () => { this.read++; } }; }\n${['peek', 'serve', 'hear'].map(part).join('\n')} }`)() as { strip: boolean; open: boolean; place?: string; read: number; hear: (side: string) => void };
}

test('what is about the server opens beside the strip, and in the hub without one', async () => {
  const one = await hub();
  one.strip = true; one.hear('backstage');
  expect(one).toMatchObject({ open: false, place: 'backstage', read: 1 });
  // Said again while it is there, it stays.
  one.hear('backstage');
  expect(one.place).toBe('backstage');
  one.hear('activity');
  expect(one).toMatchObject({ open: true, place: 'activity' });
  const other = await hub(); other.hear('backstage');
  expect(other).toMatchObject({ open: true, place: 'backstage' });
});
test('the top pill leaves what is about the server to the strip only while that is there', async () => {
  expect(await componentScript('src/next/hub/HubPill.svelte')).toContain('hub.strip ? told?.said.activity : told?.notes');
  expect(await Bun.file(new URL('../src/next/hub/HubRail.svelte', import.meta.url)).text()).toContain('news={told?.said.backstage}');
});
test('what is about the server is said by the very same piece as what is yours', async () => {
  const rail = await Bun.file(new URL('../coastal/layout/Rail.svelte', import.meta.url)).text();
  expect(rail).toContain('<Pill foot upright notes={shown ? news : []} {onleave}');
  expect(rail).not.toContain('useSaying');
});
