import { describe, expect, test } from 'bun:test';
import { apartOf, placeOf, themesOf } from '../src/lib/profile/alike';
import { eitherGave, meansOf, nameOf, bothGave, pullsOf, saidOf } from '../src/next/alike/words';

const gave = (id: string, you: number | null, them: number | null) => ({ id, you, them });

describe('you and a friend', () => {
  test('the same stars come first and the farthest apart last', () => {
    const places = apartOf([gave('far', 0.5, 5), gave('same', 4, 4), gave('half', 4, 4.5), gave('one', 3, 4.5), gave('mine', 5, null), gave('three', 5, 2)], new Map());
    expect(places.map(({ apart, titles }) => [apart, titles.map(({ id }) => id)])).toEqual([[0, ['same']], [0.5, ['half']], [1, ['one']], [3, ['three']], [3.5, ['far']]]);
    expect([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4.5].map(placeOf)).toEqual([0, 0.5, 1, 1, 2, 2.5, 3, 3.5, 3.5]);
  });
  test('the one there is most to say about leads, and what a friend wrote counts before what you did', () => {
    const said = new Map([['b', { you: 'Mine' }], ['c', { them: 'Theirs' }]]);
    expect(apartOf([gave('a', 5, 5), gave('b', 3, 3), gave('c', 2, 2), gave('d', 4, 4)], said)[0]!.titles.map(({ id }) => id)).toEqual(['c', 'b', 'a', 'd']);
  });
  test('a theme needs two from each, comes before a genre, and two that hold the same are one', () => {
    const stars = [gave('a', 5, 4), gave('b', 4, 4), gave('c', 1, null), gave('d', null, 5)];
    const about = new Map([['a', ['Drama', 'Witches', 'Magic']], ['b', ['Drama', 'Witches', 'Magic']], ['c', ['Drama', 'Alone']], ['d', ['Drama', 'Alone']]]);
    const themes = themesOf(stars, about);
    expect(themes.map(({ name }) => name)).not.toContain('Alone');
    expect(themes.filter(({ name }) => ['Witches', 'Magic'].includes(name))).toHaveLength(1);
    const drama = themes.find(({ name }) => name === 'Drama')!;
    expect(drama.you).toBeCloseTo(10 / 3); expect(drama.them).toBeCloseTo(13 / 3);
    expect(themes.at(-1)!.name).toBe('Drama');
  });
  test('says who thinks what', () => {
    expect(nameOf(3, { you: 5, them: 2 }, 'June')).toBe('You would defend it. June would not');
    expect(nameOf(3, { you: 2, them: 5 }, 'June')).toBe('June would defend it. You would not');
    expect([bothGave({ you: 5, them: 5 }, 'June'), bothGave({ you: 5, them: 4.5 }, 'June')]).toEqual(['Both 5', 'You 5, June 4.5']);
    expect([eitherGave({ you: null, them: 4 }, 'June'), eitherGave({ you: 3, them: null }, 'June')]).toEqual(['June 4', 'You 3']);
    expect([saidOf(1), saidOf(4.5, 'Lovely')]).toEqual(['1 star', '4.5 stars. Lovely']);
    expect(meansOf({ you: 4.1, them: 4.6 }, 'June')).toBe('More June. You give it 4.1, June 4.6');
  });
  test('a small difference is never pulled all the way', () => {
    expect(pullsOf([{ you: 4, them: 4.5 }]).map(({ lean }) => lean)).toEqual([0.5]);
    expect(pullsOf([{ you: 1, them: 3 }, { you: 4, them: 3 }]).map(({ lean }) => lean)).toEqual([1, -0.5]);
  });
});
