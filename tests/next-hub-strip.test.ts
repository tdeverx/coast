import { expect, test } from 'bun:test';
import { componentScript } from './fixtures/ui-script';

/** `hear` and `serve` of the hub, on their own. */
async function hub() {
  const source = await Bun.file(new URL('../src/next/hub/hub.svelte.ts', import.meta.url)).text();
  const part = (name: string) => source.match(new RegExp(`^  ${name} = .*$`, 'm'))![0].replace(/\(side: [^)]*\)/, '(side)').replace(/\(to: HubPlace, at: string\[\] = \[\]\)/, '(to, at = [])').replace('this.#through = false; ', '').replace('(run: () => void)', '(run)');
  return new Function(`return new class { locked = false; proves; may() { return { locked: this.locked }; } strip = false; open = false; place; at = []; read = 0; told() { return { refresh: () => { this.read++; } }; }\n${['#behind', 'peek', 'serve', 'hear'].map(part).join('\n')} }`)() as { locked: boolean; proves?: (run: () => void) => void; serve: () => void; strip: boolean; open: boolean; place?: string; read: number; hear: (side: string) => void };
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

test('with a PIN only, Backstage opens after they said who they are, and not before', async () => {
  for (const [strip, way] of [[true, 'serve'], [true, 'hear'], [false, 'hear']] as const) {
    const it = await hub(); let on: (() => void) | undefined;
    it.strip = strip; it.locked = true; it.proves = (run) => { on = run; };
    if (way === 'serve') it.serve(); else it.hear('backstage');
    expect([it.place, it.open, it.read]).toEqual([undefined, false, 0]);
    // Asked, and still not certain: it asks again.
    on!(); expect(it.place).toBeUndefined();
    it.locked = false; on!();
    expect(it.place).toBe('backstage');
    // What happened to themselves was never behind it.
    it.locked = true; it.hear('activity'); expect(it.place).toBe('activity');
  }
});

test('in a party the top pill brings that beside the strip, and without a strip the hub opens', async () => {
  const source = await Bun.file(new URL('../src/next/hub/hub.svelte.ts', import.meta.url)).text();
  const part = (name: string) => source.match(new RegExp(`^  ${name} = .*$`, 'm'))![0].replace('(id: string)', '(id)');
  const made = (rail: boolean) => new Function(`return new class { going = { inside: { id: 'one' } }; strips = ${rail}; open = false; who = false; place; at = []; #shut() { this.place = undefined; }\n${['press', 'flip', 'party'].map(part).join('\n')} }`)() as { press: () => void; party: (id: string) => void; open: boolean; place?: string; at: string[] };
  const beside = made(true); beside.press();
  expect(beside).toMatchObject({ open: false, place: 'party', at: ['one'] });
  beside.press();
  expect(beside.open).toBe(true);
  // Over a film there is no strip, so nothing could stand beside it.
  const film = made(false); film.press();
  expect(film.open).toBe(true); expect(film.place).toBeUndefined();
  film.press();
  expect(film.open).toBe(false);
  film.party('one');
  expect(film).toMatchObject({ open: true, place: 'party', at: ['one'] });
});

test('a page of the settings that leads straight back to the rows of the hub slides over those, and not over the settings', async () => {
  const source = await Bun.file(new URL('../src/next/hub/hub.svelte.ts', import.meta.url)).text();
  const under = (it: object) => new Function(`return ${source.match(/readonly under = \$derived\((.*)\);$/m)![1]!.replaceAll('this.#', 'this.')};`).call({ at: [], near: false, least: 0, served: false, ...it });
  expect(under({ place: 'settings', at: ['appearance'], near: true })).toBeUndefined();
  expect(under({ place: 'settings', at: ['appearance', 'theme'], near: true })).toBeUndefined();
  expect(under({ place: 'settings', at: ['library', 'taste'], least: 2 })).toBeUndefined();
  // Back leads to the settings themselves, so those wait under it.
  expect(under({ place: 'settings', at: ['appearance'] })).toBe('settings');
  expect(under({ place: 'settings' })).toBe('settings');
  expect(under({ place: 'backstage', at: ['activity'], near: true })).toBe('backstage');
  expect(under({ place: 'requests', at: ['people'], served: true })).toBe('backstage');
});
