import { expect, test } from 'bun:test';
import { nextOf, type Episode, type Season } from './pages';

const season = (id: string, ...facts: Episode['facts'][]): Season => ({ id, name: id, episodes: facts.map((facts, i) => ({ id: `${id}e${i + 1}`, name: '', facts })) });
const next = (...seasons: Season[]) => nextOf(seasons, ({ facts }) => facts)?.episode.id;

test('starts at the first one', () => expect(next(season('1', {}, {}))).toBe('1e1'));
test('goes on in the middle of one, even with later ones seen', () => expect(next(season('1', { watched: true }, { left: 12 }, { watched: true }, {}))).toBe('1e2'));
test('goes on after the last one seen, into the next season', () => expect(next(season('1', { watched: true }, { watched: true }), season('2', {}, {}))).toBe('2e1'));
test('one that was skipped does not hold it back', () => expect(next(season('1', { watched: true }, {}, { watched: true }, {}))).toBe('1e4'));
test('has nothing to go on with once all is seen', () => expect(next(season('1', { watched: true }))).toBeUndefined());
test('does not go on with one that is not out', () => {
  const now = new Date('2026-12-24'), one = season('1', { watched: true }, {});
  one.episodes[1]!.out = new Date('2027-01-02');
  expect(nextOf([one], ({ facts }) => facts, now)).toBeUndefined();
});
