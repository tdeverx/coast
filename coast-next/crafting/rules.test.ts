import { expect, mock, test } from 'bun:test';
mock.module('../for-you/media', () => ({ from: () => ['saltglass', 'night-ferry', 'amber-route', 'understory', 'parallax-motel', 'kestrel-station', 'hollow-tide', 'emberline', 'paper-astronomers', 'glasshouse-nine', 'low-sun', 'winterkeep'].map((id) => ({ id, name: id, wide: '', tall: '' })) }));
const { allowed, ingredients } = await import('./ingredients');
const { bake, brew, chance, dropsOf, givesOf, juiceOf, rareIn, saysOf } = await import('./rules');
const { titles } = await import('./titles');
const one = (i: number, tag = ingredients[i]!.tags[0]!) => ({ id: `d${i}`, what: ingredients[i]!, tag, from: `t${i}`, title: 'A' });

test('every tag belongs to one ingredient only', () => { const all = ingredients.flatMap(({ tags }) => tags); expect(new Set(all).size).toBe(all.length); });
test('any three things bake and any two brew', () => {
  const kinds = new Set<string>(), names = new Set<string>();
  for (let a = 0; a < ingredients.length; a++) for (let b = 0; b < ingredients.length; b++) for (let c = 0; c < ingredients.length; c++) {
    const cake = bake([one(a), one(b), one(c)], 1);
    expect(cake.name).toBeTruthy(); expect(saysOf(cake)).not.toContain('undefined'); expect(cake.also).not.toBe(cake.does);
    kinds.add(cake.kind); names.add(cake.name);
    const beer = brew([one(a), one(b), one(c)], 1);
    expect(beer.name).not.toContain('undefined'); expect(beer.also).not.toBe(beer.does); kinds.add(beer.kind);
  }
  expect(kinds.size).toBe(10); expect(names.size).toBeGreaterThan(600);
});
test('grim tags never come through, alone or in longer ones', () => {
  for (const tag of ['suicide', 'child abuse', 'Domestic Abuse', 'suicide attempt', 'self-harm', 'sexual content']) expect(allowed(tag)).toBe(false);
  expect(givesOf({ tags: ['suicide', 'snow'], genres: [], year: 2020 }).map(({ tag }) => tag)).toEqual(['snow']);
});
test('a title without tags gives its genre, and without that its decade', () => {
  expect(givesOf({ tags: ['duringcreditsstinger'], genres: ['Horror'], year: 1984 })[0]!.what.id).toBe('bramble');
  expect(givesOf({ tags: [], genres: [], year: 1984 })[0]!.what.name).toBe('Sugar from the 1980s');
});
test('every made-up title gives four different things', () => { for (const title of titles) expect(new Set(dropsOf(title, 0).map(({ what }) => what.id)).size, title.id).toBe(4); });
test('seen again it gives something else first', () => { expect(dropsOf(titles[1]!, 1)[0]!.tag).not.toBe(dropsOf(titles[1]!, 0)[0]!.tag); });
test('what is watched meanwhile changes a beer', () => {
  const plain = [one(4), one(9)], after = [...plain, one(15)];
  expect(juiceOf(after)).not.toBe(juiceOf(plain)); expect(brew(after, 1).name).not.toBe(brew(plain, 1).name);
});
test('rare is counted in the library, and chance is the same for the same thing', () => {
  const rare = rareIn(titles); expect(rare('elder')).toBe(false); expect(rare('rose')).toBe(false); expect(rare('mint')).toBe(true);
  expect(chance('a')()).toBe(chance('a')()); expect(chance('a')()).not.toBe(chance('b')());
});
