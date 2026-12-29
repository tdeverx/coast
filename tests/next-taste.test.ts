import { beforeEach, expect, test } from 'bun:test';
import type { Reason, Trait } from '../src/lib/social/taste-said';
import type { TasteAnswer, TasteChoice } from '../src/lib/social/taste-page';
import { aboutFits, topFits } from '../src/next/page/sheet';
import { doubtSays, exceptSays, goneSays, openOf, sidesOf } from '../src/next/taste/words';
import { compileRunes, moduleUrl } from './fixtures/ui-script';

type Asked = { path: string; body?: { trait?: string; name?: string; how?: number | string | null; workId?: string; on?: boolean }; done: (answer?: unknown) => void; fail: () => void };
type Said = { words: { title: string; line?: string }; undo?: () => Promise<unknown>; also?: { text: string; run: () => void } };
const asked: Asked[] = [], said: Said[] = [], failed: string[] = [];
Object.assign(globalThis, { tasteTest: { asked, said, failed } });
const client = moduleUrl('export const api = (path, body) => new Promise((done, no) => globalThis.tasteTest.asked.push({ path, body, done, fail: () => no(new Error("no")) }));');
const notes = moduleUrl('export const told = { say: (words, undo, also) => globalThis.tasteTest.said.push({ words, undo, also }), failed: (what) => globalThis.tasteTest.failed.push(what) };');
const source = (await Bun.file(new URL('../src/next/taste/taste.svelte.ts', import.meta.url)).text()).replace("'#lib/ui/client.js'", JSON.stringify(client)).replace("'../notes/told'", JSON.stringify(notes));
const { Taste } = await import(moduleUrl(compileRunes(source))) as typeof import('../src/next/taste/taste.svelte');
const anime = { trait: 'tag:anime' as Trait, name: 'Anime' }, soon = () => new Promise((done) => setTimeout(done));
beforeEach(() => { asked.length = said.length = failed.length = 0; });

test('an answer is there at once, goes out one after the other, and only then counts for the matches', async () => {
  const taste = new Taste();
  taste.tell(anime, -1); taste.tell(anime, -2);
  expect(taste.how('tag:anime')).toBe(-2);
  await soon();
  expect(asked.map(({ body }) => body?.how)).toEqual([-1]);
  asked[0]!.done(); await soon();
  expect(asked.map(({ body }) => body?.how)).toEqual([-1, -2]);
  expect(taste.revision).toBe(0);
  asked[1]!.done(); await soon();
  expect(taste.revision).toBe(1);
  expect(taste.begun).toBe(true);
  // The same answer again says nothing new, and taking it back does.
  taste.tell(anime, -2); await soon();
  expect(asked).toHaveLength(2);
  taste.tell(anime); await soon();
  expect(asked[2]!.body).toEqual({ trait: 'tag:anime', name: 'Anime', how: null });
  expect(taste.how('tag:anime')).toBeUndefined();
});
test('an answer Coast did not take is not shown as if it did', async () => {
  const taste = new Taste();
  taste.tell(anime, 2); await soon();
  asked[0]!.fail(); await soon();
  expect(taste.how('tag:anime')).toBeUndefined();
  expect(failed).toEqual(['Your taste']);
});
test('what is turned down is gone at once, can come back, and says why only when asked', async () => {
  const taste = new Taste(), about = { id: 'ponyo', name: 'Ponyo', kind: 'film' }, opened: string[] = [];
  taste.open = (page, { name }) => { opened.push(`${page} ${name}`); };
  const turned = taste.refuse(about);
  expect(taste.isNot('ponyo')).toBe(true);
  expect(said).toEqual([]);
  asked[0]!.done(); await turned;
  expect(asked[0]!.body).toEqual({ workId: 'ponyo', on: true });
  expect(said[0]!.words).toMatchObject({ line: 'Ponyo' });
  said[0]!.also!.run();
  expect(opened).toEqual(['less Ponyo']);
  const back = said[0]!.undo!();
  asked[1]!.done(); await back;
  expect(taste.isNot('ponyo')).toBe(false);
  const again = taste.refuse(about);
  asked[2]!.fail(); await again;
  expect(taste.isNot('ponyo')).toBe(false);
  expect(failed).toEqual(['That']);
});

test('the words for an exception, a doubt and what goes along', () => {
  expect(exceptSays({ word: 'Studio Ghibli', many: 3, stars: 4.8333 })).toBe('Except Studio Ghibli, 3 rated 4.8');
  expect(exceptSays({ word: 'Studio Ghibli', many: 0 })).toBe('Except Studio Ghibli');
  expect(exceptSays(undefined)).toBeUndefined();
  expect(doubtSays({ trait: 'tag:superhero', how: 2, many: 6, stars: 2, word: 'superheroes' })).toEqual({ label: 'You like superheroes', line: 'But you gave 6 of them 2 stars on average' });
  expect([goneSays(0), goneSays(1), goneSays(4)]).toEqual(['Others move down, none go', '1 other suggestion goes too', '4 other suggestions go too']);
});
test('a few reasons on either side, and a few things of each group to begin with', () => {
  const reason = (good: boolean, i: number): Reason => ({ trait: `tag:${i}`, name: '', good, short: String(i), line: '' }), { good, bad } = sidesOf([...Array.from({ length: 9 }, (_, i) => reason(true, i)), reason(false, 9)]);
  expect([good.length, bad.map(({ short }) => short)]).toEqual([4, ['9']]);
  const one = (trait: string): TasteChoice => ({ trait: trait as Trait, name: trait, word: trait }), all: TasteAnswer = { said: [], doubts: [], groups: [{ name: 'Genres', all: ['genre:a', 'genre:b', 'genre:c', 'genre:d'].map(one) }, { name: 'Themes', all: ['tag:a', 'tag:b'].map(one) }] };
  expect(openOf(all, (trait) => trait === 'genre:a').map(({ trait }) => trait)).toEqual(['genre:b', 'genre:c', 'genre:d', 'tag:a', 'tag:b']);
});
test('a match stands with what is always true of a title, and leaves its own note alone', () => {
  const top = { id: 'a', name: 'A', facts: ['Movie', '2001', '2 h', 'PG'] };
  expect(topFits(top, 82, 'You love anime')).toMatchObject({ facts: ['Movie', '2001', '82% match', '2 h', 'PG'], note: 'You love anime' });
  expect(topFits({ ...top, note: '40 min left' }, 82, 'You love anime').note).toBe('40 min left');
  expect(topFits({ id: 'b', name: 'B' }, 12).facts).toEqual(['12% match']);
  const why = () => {};
  expect(topFits(top, 82, undefined, why).facts?.[2]).toEqual({ label: '82% match', onclick: why });
  expect(aboutFits({ key: 'about', as: 'about', id: 'a', details: [{ label: 'Year' }] }, 82, 'Why')).toMatchObject({ details: [{ label: 'Match', value: '82%', line: 'Why' }, { label: 'Year' }] });
  const cards = { key: 'c', name: 'C', as: 'cards' as const, cards: [] };
  expect(aboutFits(cards, 82)).toBe(cards);
});
