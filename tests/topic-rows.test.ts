import { expect, test } from 'bun:test';
import { topicRowsOf } from '../src/lib/recommendations/topic-rows';
import { bothOf, pageTopics, searchName, searchWords, topicName, topics } from '../src/lib/topics';
import { bothWords, genreWords, plain } from '../src/next/for-you/words';

const queer = topicName('queer');
let made = 0;
/** So many titles with these genres and tags. */
const some = (many: number, ...words: string[]) => Array.from({ length: many }, () => ({ id: String(made++), pages: pageTopics({ genres: words }).map(({ name }) => name) }));
const said = (page: string, titles: ReturnType<typeof some>, liking?: Parameters<typeof topicRowsOf>[2], few?: boolean) => topicRowsOf(page, titles, liking, few).map(({ genre, also }) => (also ? plain(bothWords(also, genre)) : genre));

test('a theme is made of itself with each genre and of what is narrower in it, the most first', () => {
  const titles = [...some(6, 'queer', 'horror'), ...some(5, 'queer', 'comedy'), ...some(4, 'lesbian'), ...some(2, 'queer', 'western')];
  expect(said(queer, titles)).toEqual([`${queer} horror`, `${queer} comedy`, 'Lesbian']);
});
test('a genre is made of the themes and the other genres in it', () => {
  const titles = [...some(6, 'horror', 'vampire'), ...some(5, 'horror', 'comedy'), ...some(4, 'slasher'), ...some(3, 'horror', 'queer')];
  expect(said('Horror', titles)).toEqual(['Vampire horror', 'Comedy horror', 'Slashers', `${queer} horror`]);
});
test('a row with nearly everything, too little, or what the rows before it have is left out', () => {
  expect(said(queer, [...some(9, 'lesbian'), ...some(1, 'queer')])).toEqual([]);
  expect(said(queer, [...some(2, 'queer', 'horror'), ...some(9, 'queer')])).toEqual([]);
  const same = [...some(6, 'queer', 'horror', 'mystery'), ...some(1, 'queer', 'mystery'), ...some(9, 'queer')];
  expect(said(queer, same)).toEqual([`${queer} horror`]);
});
test('drama that is mostly romance and comedy makes room for those, and never for a narrower theme', () => {
  const titles = [...some(5, 'queer', 'drama', 'romance'), ...some(4, 'queer', 'drama', 'comedy'), ...some(1, 'queer', 'drama'), ...some(6, 'lesbian')];
  expect(said(queer, titles)).toEqual(['Lesbian', 'Queer romance', `${queer} comedy`]);
});
test('what someone likes comes first, however much there is of it', () => {
  const titles = [...some(8, 'queer', 'horror'), ...some(4, 'queer', 'comedy'), ...some(4, 'lesbian')];
  expect(said(queer, titles, (_, trait) => (trait === 'genre:comedy' ? 20 : trait === 'genre:horror' ? -20 : 0))).toEqual([`${queer} comedy`, 'Lesbian', `${queer} horror`]);
});
test('two things with a name of their own are one row under that name', () => {
  const titles = [...some(4, 'queer romance'), ...some(4, 'queer', 'romance'), ...some(9, 'queer')];
  expect(topicRowsOf(queer, titles)).toEqual([{ genre: 'Romance', also: queer }]);
  expect(said(queer, titles)).toEqual(['Queer romance']);
  expect(bothOf('Romance', 'Comedy')?.name).toBe('Romantic comedy');
  expect(bothOf('Comedy', 'Comedy')).toBeUndefined();
});
test('no row is about what the page is part of, two themes, or a form', () => {
  const titles = [...some(5, 'slasher', 'vampire', 'fiction'), ...some(9, 'slasher')];
  expect(said('Slashers', titles)).toEqual([]);
});
test('a page has only so many of them, and another kind fewer', () => {
  const titles = [...['horror', 'comedy', 'drama', 'crime', 'war', 'western', 'fantasy', 'mystery'].flatMap((genre) => some(3, 'queer', genre))];
  expect(said(queer, titles)).toHaveLength(6); expect(said(queer, titles, undefined, true)).toHaveLength(2);
});
test('the name of two together leads to the one the page is not about', () => {
  const of = (page: string, other: string) => { const words = bothWords(page, other); return [plain(words), words.name]; };
  expect(of(queer, 'Horror')).toEqual([`${queer} horror`, 'horror']);
  expect(of('Horror', queer)).toEqual([`${queer} horror`, queer]);
  expect(of('Comedy', 'Vampires')).toEqual(['Vampire comedy', 'Vampire']);
  expect(of('Comedy', 'Werewolves')).toEqual(['Werewolf comedy', 'Werewolf']);
  expect(of('Comedy', 'Spies')).toEqual(['Spy comedy', 'Spy']);
  expect(of('Horror', 'History')).toEqual(['Historical horror', 'Historical']);
  expect(of('Growing up', 'Drama')).toEqual(['Coming-of-age drama', 'drama']);
  expect(of('Witches and magic', 'Comedy')).toEqual(['Comedy with witches and magic', 'Comedy']);
  expect(of('Comedy', 'Witches and magic')).toEqual(['Comedy with witches and magic', 'witches and magic']);
  expect(of('World War II', 'Drama')).toEqual(['World War II drama', 'drama']);
  expect(plain(genreWords({ row: 'genre', genre: 'Fantasy', also: queer, kind: 'book' })!)).toBe(`${queer} fantasy books`);
});
test('a topic that search finds in a wider one is not offered itself, and all its words find the wider one', () => {
  for (const { name, searchAs, words } of topics) {
    if (!searchAs) { expect(searchName(name)).toBe(name); continue; }
    expect(searchName(name)).toBe(searchAs); expect(topicName(searchAs)).toBe(searchAs);
    for (const word of words) expect(searchWords(searchAs)).toContain(word);
  }
});
test('a genre has one row for what is found in a wider theme, and the narrower ones stand on the page of that', () => {
  const titles = [...some(6, 'gay', 'horror'), ...some(5, 'lesbian', 'horror'), ...some(9, 'horror')];
  expect(said('Horror', titles)).toEqual([`${queer} horror`]);
  expect(said(queer, [...titles, ...some(4, 'queer')])).toEqual(expect.arrayContaining(['Gay', 'Lesbian']));
});
