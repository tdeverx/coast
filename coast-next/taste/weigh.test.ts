import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { people } from './people';
import { moviesFrom } from './titles';
import { tasteOf, type Person } from './weigh';

const movies = moviesFrom(readFileSync(new URL('./titles.txt', import.meta.url), 'utf8')), movie = (id: string) => movies.find((one) => one.id === id)!;
const who = (id: string) => people.find((one) => one.id === id)!;
const score = (person: Person, id: string) => tasteOf(person, movies).matchOf(movie(id)).score!;

test('every movie someone rated or looks at exists', () => { for (const { rated, look } of people) for (const id of [...Object.keys(rated), ...look]) expect(movie(id), id).toBeDefined(); });
test('Ghibli stays for someone who dislikes anime and rates it high, and other anime goes', () => {
  for (const id of ['ponyo', 'castle-in-the-sky', 'the-boy-and-the-heron', 'grave-of-the-fireflies']) expect(score(who('ghibli'), id)).toBeGreaterThanOrEqual(70);
  for (const id of ['your-name', 'jujutsu-kaisen-0', 'demon-slayer-mugen-train', 'akira']) expect(score(who('ghibli'), id)).toBeLessThan(45);
});
test('one high rating is no exception', () => { expect(tasteOf(who('once'), movies).matchOf(movie('weathering-with-you')).exception).toBeUndefined(); });
test('a hated tag wins from a loved genre', () => { const { hidden, score } = tasteOf(who('gore'), movies).matchOf(movie('saw-ii')); expect(hidden).toBeTrue(); expect(score).toBeLessThan(20); });
test('a loved studio is an exception without any rating', () => {
  const person: Person = { said: { 'tag:anime': -2, 'studio:Studio Ghibli': 2 }, rated: {} };
  expect(tasteOf(person, movies).matchOf(movie('ponyo')).hidden).toBeFalse();
  expect(score(person, 'ponyo')).toBeGreaterThan(70);
  expect(tasteOf(person, movies).matchOf(movie('akira')).hidden).toBeTrue();
});
test('ratings against it from many makers make it a question, not an exception', () => {
  expect(tasteOf(who('changed'), movies).doubts.map(({ trait }) => trait)).toEqual(['tag:superhero']);
  expect(tasteOf(who('ghibli'), movies).doubts).toEqual([]);
});
test('said nothing: the same as today', () => { const { rated } = who('ghibli'), taste = tasteOf({ said: {}, rated }, movies); for (const one of movies) { const { score, today } = taste.matchOf(one); expect(score).toBe(today); } });
test('still true: the question is gone, and what they said counts whole again', () => {
  const person = who('changed'), sure: Person = { ...person, sure: ['tag:superhero'] };
  expect(tasteOf(sure, movies).doubts).toEqual([]);
  expect(score(sure, 'thor-ragnarok')).toBeGreaterThan(score(person, 'thor-ragnarok'));
});
