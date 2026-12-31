import { measuredReasons, type MatchReason } from '../src/lib/social/taste-reasons';
import { partsOf, type Match } from '../src/next/card/asks/words';
import type { TasteV2Signal } from '../src/lib/social/taste-v2';
import { beforeEach, describe, expect, test } from 'bun:test';
import type { Reason, Trait } from '../src/lib/social/taste-said';
import type { TasteAnswer, TasteChoice } from '../src/lib/social/taste-page';
import { aboutFits, there, topFits, type Line } from '../src/next/page/sheet';
import { day } from '../src/next/when';
import { apartOf, factOf, inOrder } from '../src/next/page/facts';
import { doubtSays, exceptSays, goneSays, openOf, sidesOf, tasteSays, whySays } from '../src/next/taste/words';
import { compileRunes, moduleUrl } from './fixtures/ui-script';

type Asked = { path: string; body?: { trait?: string; name?: string; how?: number | string | null; workId?: string; expected?: number | string | null }; done: (answer?: unknown) => void; fail: () => void };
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
test('a person page and its menu share one private read and discard late answers on a profile switch', async () => {
  const taste = new Taste();
  const stop = taste.watch('meadow')!;
  const first = taste.read();
  expect(taste.read()).toBe(first);
  expect(asked.map(ask => ask.path)).toEqual(['profile/taste/answers']);
  asked[0]!.done({ traits: { 'person:37': 1 }, titles: { dawn: -2 } });
  await first;
  expect(taste.how('person:37')).toBe(1);
  expect(taste.hidden('dawn')).toBe(true);
  expect(taste.isNot('dawn')).toBe(false);
  const change = taste.read(true);
  stop();
  asked[1]!.done({ traits: { 'person:37': 2 }, titles: { dawn: 2 } });
  await change;
  expect(taste.how('person:37')).toBeUndefined();
  expect(taste.title('dawn')).toBeUndefined();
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
  await soon();
  expect(asked[0]!.path).toBe('profile/taste/title');
  expect(asked[0]!.body).toMatchObject({ workId: 'ponyo', how: 'not' });
  asked[0]!.done({ before: 2, how: 'not' }); await turned;
  expect(said[0]!.words).toMatchObject({ line: 'Ponyo' });
  said[0]!.also!.run();
  expect(opened).toEqual(['less Ponyo']);
  const back = said[0]!.undo!();
  await soon();
  expect(asked[1]!.body).toEqual({ workId: 'ponyo', how: 2, expected: 'not' });
  asked[1]!.done({ before: 'not', how: 2 }); await back;
  expect(taste.title('ponyo')).toBe(2);
  expect(taste.isNot('ponyo')).toBe(false);
  const again = taste.refuse(about);
  await soon(); asked[2]!.fail(); await again;
  expect(taste.title('ponyo')).toBe(2);
  expect(taste.isNot('ponyo')).toBe(false);
  expect(failed).toEqual(['That']);
});

test('a late acknowledgement cannot replace a newer answer and a failed edit reverts to the last saved answer', async () => {
  const taste = new Taste();
  const first = taste.answer('dawn', 2), next = taste.answer('dawn', -2);
  expect(taste.hidden('dawn')).toBe(true);
  await soon();
  expect(asked).toHaveLength(1);
  asked[0]!.done({ before: null, how: 2 });
  await first; await soon();
  expect(taste.hidden('dawn')).toBe(true);
  asked[1]!.fail(); await next;
  expect(taste.title('dawn')).toBe(2);
  expect(taste.hidden('dawn')).toBe(false);
  expect(taste.revision).toBe(1);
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
test('a measured topic keeps its own correction, even on a wider page or under a manual name', () => {
  const signals = [
    {dimension:'genres', id:'one', name:'Sci-Fi', contribution:7},
    {dimension:'tags', id:'two', name:'Black comedy', contribution:5},
    {dimension:'genres', id:'three', name:'War & Politics', contribution:3},
    {dimension:'tags', id:'four', name:'Hidden term', contribution:2},
  ] as TasteV2Signal[];
  const reasons = measuredReasons({score:67,native:67,rule:'personal',signals},[],new Map());
  expect(reasons.map(({name,trait}) => [name,trait])).toEqual([
    ['Science fiction','genre:science fiction'], ['Dark comedy','tag:dark comedy'],
    ['War & Politics','genre:war & politics'], ['Other themes',undefined],
  ]);
  expect(reasons.reduce((total,reason) => total + reason.points!,0)).toBe(17);
});
test('the largest measured lift leads the card, About and the addition, even beside a stated love', () => {
  const signal = {works:4,rated:3,affinity:75};
  const signals = [
    {...signal,dimension:'combination',id:'pair',name:'Harbor Studio + Drama',contribution:15.13},
    {...signal,dimension:'cast',id:'tmdb:772',name:'Fable Grey',contribution:7.79},
    {...signal,dimension:'genres',id:'crime',name:'Crime',contribution:-2.92},
  ] as TasteV2Signal[];
  const core = {score:71,native:70,learned:70,rule:'personal' as const,signals};
  const said:Reason = {trait:'genre:drama',name:'Drama',short:'You love drama',how:2,good:true,line:'You said so yourself'};
  const reasons = measuredReasons(core,[said],new Map([['genre:drama',.02]]));
  expect(reasons.map(one => one.short)).toEqual(['Harbor Studio + Drama','Fable Grey','Crime','You love drama']);
  expect(reasons[1]?.trait).toBe('person:772');
  const about = whySays(71,reasons).map(one => typeof one === 'string' ? one : one.text).join('');
  expect(about).toBe('Harbor Studio and drama together usually work for you. Fable Grey usually works for you. You love drama. Against it, crime usually works less well for you.');
  const parts = partsOf({...core,base:50,reasons} as Match,'film');
  expect(parts[1].label).toBe(reasons[0].short);
  const value = (word:string) => Number(word.replace('%','').replace('−','-'));
  expect(parts.reduce((sum,part) => sum + value(part.value!),0)).toBeCloseTo(71,6);
  const zero = measuredReasons({...core,score:70},[said],new Map([['genre:drama',0]]));
  expect(zero.at(-1)?.points).toBe(0);
});
describe('why it fits, in a sentence', () => {
  const own = (trait: Trait, name: string, how: -2 | -1 | 1 | 2): MatchReason => ({ trait, name, how, good: how > 0, short: '', line: '' }), learned = (trait: Trait, name: string, like: string, good = true): MatchReason => ({ trait, name, good, short: '', line: '', like });
  const read = (score: number, ...reasons: MatchReason[]) => whySays(score, reasons).map((part) => (typeof part === 'string' ? part : `[${part.text}]`)).join('');
  const ghibli = own('studio:studio ghibli', 'Studio Ghibli', 2), fantasy = own('genre:fantasy', 'Fantasy', 2), anime = own('tag:anime', 'Anime', -1);
  test('what they said, what they rated, then what goes against it', () => {
    expect(read(87, ghibli, fantasy, anime, learned('tag:witches', 'Witches', 'Kiki'))).toBe('You love [Studio Ghibli] and [fantasy]. [Witches] is also in Kiki, which you rated high. Against it, you dislike [anime].');
    expect(read(80, ghibli, own('genre:family', 'Family', 1))).toBe('You love [Studio Ghibli] and like [family].');
  });
  test('a low number begins with what brought it down', () => {
    expect(read(20, ghibli, anime)).toBe('You dislike [anime]. Still, you love [Studio Ghibli].');
    expect(read(30, learned('genre:war', 'War', 'Dunkirk', false), learned('tag:history', 'History', 'Dunkirk', false))).toBe('[War] is also in Dunkirk, which you rated low. [History] is also in Dunkirk, which you rated low.');
  });
  test('with only the other side, or nothing at all', () => {
    expect(read(55, anime)).toBe('You dislike [anime].');
    expect(read(40, ghibli)).toBe('You love [Studio Ghibli].');
    expect(whySays(70, [])).toEqual([]);
  });
  const rated = (many: number, stars: number, best: string, bestStars = 5, usual = 3.6) => ({ many, stars, usual, best: { title: best, stars: bestStars }, worst: { title: 'The least of them', stars: 2 } });
  test('what they watched and rated is said with its numbers', () => {
    expect(read(88, { ...ghibli, ratings: rated(9, 4.6, 'Spirited Away') }, { ...learned('genre:drama', 'Drama', ''), like: undefined, seen: { many: 14, done: 12, again: 0, left: 0 } }))
      .toBe('You love [Studio Ghibli] and rate it 4.6 on average over 9 movies, above your usual 3.6. Spirited Away is your highest with 5. [Drama] is in 14 movies you watched, 12 of them to the end.');
    expect(read(80, { ...learned('studio:a24', 'A24', ''), like: undefined, ratings: rated(1, 5, 'Lady Bird') })).toBe('[A24] is also behind Lady Bird, which you gave 5 stars.');
    expect(read(20, { ...learned('genre:horror', 'Horror', '', false), like: undefined, seen: { many: 4, done: 1, again: 0, left: 3 } })).toBe('You dropped 3 of the 4 movies with [horror].');
  });
  test('after the first, others need only their number, and what they said is always among them', () => {
    const by = (trait: Trait, name: string, stars: number, points: number): MatchReason => ({ trait, name, good: true, short: '', line: '', points, ratings: rated(6, stars, 'Kiki') });
    const more = [by('person:1', 'Hayao Miyazaki', 4.7, 9), by('genre:fantasy', 'Fantasy', 4.6, 7), by('tag:witches', 'Witches', 4.5, 5)];
    expect(read(89, ...more)).toBe('You rate [Hayao Miyazaki] 4.7 on average over 6 movies, above your usual 3.6. Kiki is your highest with 5. You also rate [fantasy] 4.6 and [witches] 4.5.');
    expect(read(89, ...more, { ...ghibli, points: 3 }, { ...by('tag:anime', 'Anime', 3.5, 1), told: -2, but: { trait: 'studio:studio ghibli', name: 'Studio Ghibli' } })).toEndWith('You also rate [fantasy] 4.6. You love [Studio Ghibli]. You hate [anime], but [Studio Ghibli] is an exception for you.');
  });
  test('an exception is said as one', () => {
    expect(read(77, { ...ghibli, ratings: rated(3, 4.7, 'Spirited Away') }, { ...own('tag:anime', 'Anime', -2), but: { trait: 'studio:studio ghibli', name: 'Studio Ghibli' } })).toEndWith('Spirited Away is your highest with 5. You hate [anime], but [Studio Ghibli] is an exception for you.');
  });
  test('things without a name are only spoken of when there is nothing else', () => {
    const other: MatchReason = { name: 'Other themes', good: true, short: '', line: '', minor: true };
    expect(read(80, other, ghibli)).toBe('You love [Studio Ghibli].');
    expect(read(80, other)).toBe('The smaller things in it are ones you tend to like.');
  });
  test('a studio, a genre or someone says what you think of it', () => {
    const say = (one: Parameters<typeof tasteSays>[1]) => tasteSays({ trait: 'studio:a24', name: 'A24' }, one).map((part) => (typeof part === 'string' ? part : `[${part.text}]`)).join('');
    expect(say({ how: 2, ratings: rated(4, 4.5, 'Lady Bird') })).toBe('You love [A24] and rate it 4.5 on average over 4 titles, above your usual 3.6. Lady Bird is your highest with 5.');
    expect(say({ ratings: rated(1, 4, 'Lady Bird', 4) })).toBe('You gave Lady Bird 4 stars.');
    expect(say({ how: -1 })).toBe('You dislike [A24].');
    expect(say({})).toBe('');
  });
  test('a name leads where the page says', () => {
    expect(whySays(87, [ghibli], ({ trait }, text) => ({ text, href: `/${trait}` }))).toEqual(['You love ', { text: 'Studio Ghibli', href: '/studio:studio ghibli' }, '.']);
  });
});
test('what is short stands in a square with a sign, what someone can do and a long list stay lines', () => {
  const names = Array.from({ length: 9 }, (_, i) => `Somebody Number ${i}`).join(', '), { short, long } = apartOf([{ label: 'Pages', line: '312' }, { label: 'Writer', line: names }, { label: 'Another book', onclick: () => {} }]);
  expect(short.map(factOf)).toEqual([{ icon: 'book', label: 'Pages', value: '312', href: undefined, away: undefined }]);
  expect(long.map(({ label }) => label)).toEqual(['Writer', 'Another book']);
  expect(['First published', 'Publishers', 'Age rating', 'Something'].map((label) => factOf({ label }).icon)).toEqual(['calendar', 'collection', 'shield', 'info']);
});
test('every kind says the same things under the same names, in the same order', () => {
  const say = (...lines: Line[]) => inOrder(lines).map(({ label, value, line }) => `${label}: ${value ?? line}`);
  expect(say({ label: 'Metadata', line: 'Open Library' }, { label: 'Genre', value: 'Fantasy' }, { label: 'Pages', line: '312' }, { label: 'Authors', line: 'One, Two' }, { label: 'First published', line: '1968' }))
    .toEqual(['Released: 1968', 'Pages: 312', 'Author: One', 'Author: Two', 'Genre: Fantasy', 'Source: Open Library']);
  expect(say({ label: 'Author', line: 'Jo' }, { label: 'Authors', line: 'Jo' })).toEqual(['Author: Jo']);
  expect(say({ label: 'Developers', line: 'One, Two, Three' }, { label: 'Odd', value: 'x' }, { label: 'Released', line: '2017-02-24' }, { label: 'Typical playtime', line: '20h' })).toEqual([`Released: ${day('2017-02-24T12:00:00')}`, 'Length: 20 hr', 'Developer: One, Two, Three', 'Odd: x']);
});
test('a match stands with what is always true of a title, and leaves its own note alone', () => {
  const top = { id: 'a', name: 'A', facts: ['Movie', '2001', '2 h', 'PG'] };
  expect(topFits(top, 82, 'You love anime')).toMatchObject({ facts: ['Movie', '2001', '82% match', '2 h', 'PG'], note: 'You love anime' });
  expect(topFits({ ...top, note: '40 min left' }, 82, 'You love anime').note).toBe('40 min left');
  expect(topFits({ id: 'b', name: 'B' }, 12).facts).toEqual(['12% match']);
  const why = () => {};
  expect(topFits(top, 82, undefined, why).facts?.[2]).toEqual({ label: '82% match', onclick: why });
  const fits = { id: 'a', kind: 'film', score: 82, onwhy: why };
  expect(aboutFits({ key: 'about', as: 'about', id: 'a', details: [{ label: 'Year' }] }, fits)).toMatchObject({ fits, details: [{ label: 'Year' }] });
  expect(there(aboutFits({ key: 'about', as: 'about', id: 'a' }, fits))).toBe(true);
  const cards = { key: 'c', name: 'C', as: 'cards' as const, cards: [] };
  expect(aboutFits(cards, fits)).toBe(cards);
});
