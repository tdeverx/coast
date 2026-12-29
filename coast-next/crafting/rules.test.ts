import { expect, mock, test } from 'bun:test';
mock.module('../for-you/media', () => ({ from: () => ['saltglass', 'night-ferry', 'amber-route', 'understory', 'parallax-motel', 'kestrel-station', 'hollow-tide', 'emberline', 'paper-astronomers', 'glasshouse-nine', 'low-sun', 'winterkeep'].map((id) => ({ id, name: id, wide: '', tall: '' })) }));
const { allowed, ingredients } = await import('./ingredients');
const { boilsAt, brew, chance, dropsOf, fateAt, givesOf, juiceOf, saysOf } = await import('./rules');
const { titles } = await import('./titles');
const one = (i: number, tag = ingredients[i]!.tags[0]!) => ({ id: `d${i}`, what: ingredients[i]!, tag, from: `t${i}`, title: 'A' });

test('every tag belongs to one ingredient only', () => { const all = ingredients.flatMap(({ tags }) => tags); expect(new Set(all).size).toBe(all.length); });
test('anything brews, whatever happens to it', () => {
  const kinds = new Set<string>(), names = new Set<string>();
  for (let a = 0; a < ingredients.length; a++) for (let b = 0; b < ingredients.length; b++) for (let c = 0; c < ingredients.length; c++) for (const fate of [{ grade: 'plain' }, { grade: 'rare' }, { grade: 'cursed', curse: 'jumps' }] as const) {
    const made = brew([one(a), one(b), one(c)], { fate });
    expect(`${made.name} ${made.what} ${saysOf(made)}`).not.toContain('undefined'); expect(made.also).not.toBe(made.does); kinds.add(made.kind); names.add(made.name);
  }
  expect(kinds.size).toBe(5); expect(names.size).toBeGreaterThan(600);
});
test('stirring is a gamble: something turns up often enough, both kinds do, and it always boils over in the end', () => {
  const seen = { plain: 0, rare: 0, cursed: 0 }; let found = 0;
  for (let i = 0; i < 4000; i++) {
    const seed = `pot ${i}`, end = boilsAt(seed); expect(end).toBeGreaterThan(5); expect(end).toBeLessThan(11);
    expect(fateAt(seed, 1).grade).toBe('plain'); expect(fateAt(seed, end).grade).toBe('cursed'); expect(fateAt(seed, 3)).toEqual(fateAt(seed, 3));
    for (let turn = 2; turn < end; turn++) seen[fateAt(seed, turn).grade]++;
    if ([2, 3, 4, 5].some((turn) => fateAt(seed, turn).grade !== 'plain')) found++;
  }
  expect(found / 4000).toBeGreaterThan(0.55); expect(found / 4000).toBeLessThan(0.8); expect(seen.rare).toBeGreaterThan(seen.cursed); expect(seen.cursed * 3).toBeGreaterThan(seen.rare);
});
test('grim tags never come through, alone or in longer ones', () => {
  for (const tag of ['suicide', 'child abuse', 'Domestic Abuse', 'suicide attempt', 'self-harm', 'sexual content']) expect(allowed(tag)).toBe(false);
  expect(givesOf({ tags: ['suicide', 'snow'], genres: [], year: 2020 }).map(({ tag }) => tag)).toEqual(['snow']);
});
test('a title without tags gives its genre, and without that its decade', () => {
  expect(givesOf({ tags: ['duringcreditsstinger'], genres: ['Horror'], year: 1984 })[0]!.what.id).toBe('bramble');
  expect(givesOf({ tags: [], genres: [], year: 1984 })[0]!.what.name).toBe('Sugar from the 1980s');
});
test('every made-up title gives enough for a pot', () => { for (const title of titles) expect(new Set(dropsOf(title, 0).map(({ what }) => what.id)).size, title.id).toBeGreaterThan(3); });
test('seen again it gives something else first', () => { expect(dropsOf(titles[1]!, 1)[0]!.tag).not.toBe(dropsOf(titles[1]!, 0)[0]!.tag); });
test('what goes in last changes it most', () => { const plain = [one(4), one(9)], after = [...plain, one(15)]; expect(juiceOf(after)).not.toBe(juiceOf(plain)); expect(brew(after).name).not.toBe(brew(plain).name); });
test('chance is the same for the same thing', () => { expect(chance('a')()).toBe(chance('a')()); expect(chance('a')()).not.toBe(chance('b')()); });
