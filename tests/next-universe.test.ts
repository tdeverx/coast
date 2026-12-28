import { expect, test } from 'bun:test';
import type { MediaView } from '../src/lib/ui/types';
import type { UniverseTitle } from '../src/lib/universes/model';
import { choicesOf, joinsOf, lineOf, mainOf, nextOf, partsOf, stateOf } from '../src/next/universe/lines';
import { rowsOf } from '../src/next/universe/rows';

const today = '2026-12-27';
const title = (key: string, more: Partial<UniverseTitle> = {}): UniverseTitle => ({ key, titleId: key.split('#')[0]!, season: null, name: key, kind: 'movie', out: '2010-01-01', weight: 'essential', strand: 'main', minutes: 120, item: null, have: true, seen: false, seenAt: null, ...more });
const strands = [{ id: 'main', name: 'Main', level: 'main' as const, hidden: false }, { id: 'side', name: 'Side', level: 'alternate' as const, hidden: false }];
const universe = (titles: UniverseTitle[], parts: Record<string, string> = {}, routes: { id: string; kind: string; name: string; description: string; keys: string[]; target?: string }[] = []) => ({ titles, strands, routes, orders: [{ id: 'release', type: 'release', name: 'Release', description: '', steps: titles.map(({ key }) => ({ key, ...(parts[key] && { part: parts[key] }) })) }] });
const parts = (u: ReturnType<typeof universe>) => { const choice = choicesOf(u)[0]!; return partsOf(choice, lineOf(choice, strands)).map(({ name, list }) => [name, ...list.map(({ key }) => key)]); };

test('the one line is the main story, and a universe without one is shown whole', () => {
  const u = universe([title('a'), title('b', { strand: 'side' }), title('c')]);
  expect(lineOf(choicesOf(u)[0]!, strands).map(({ key }) => key)).toEqual(['a', 'c']);
  expect(mainOf([strands[1]!])).toEqual([strands[1]!]);
});
test('a late season of an early phase stands in the phase around it', () => {
  const keys = ['a', 'b', 'c', 'd', 'e', 'late', 'f', 'g'];
  expect(parts(universe(keys.map((key) => title(key)), { a: 'One', b: 'One', c: 'One', late: 'One', d: 'Two', e: 'Two', f: 'Two', g: 'Two' }))).toEqual([['One', 'a', 'b', 'c'], ['Two', 'd', 'e', 'late', 'f', 'g']]);
});
test('phases that lie mixed in an order make way for decades', () => {
  const u = universe([title('a', { out: '1999-01-01' }), title('b', { out: '2001-01-01' }), title('c', { out: '2002-01-01' })], { a: 'One', b: 'Two', c: 'One' });
  expect(parts(u).map(([name]) => name)).toEqual(['1990s', '2000s']);
});
test('only what matters is a choice where that leaves something out', () => {
  expect(choicesOf(universe([title('a'), title('b'), title('c')])).map(({ value }) => value)).toEqual(['release']);
  expect(choicesOf(universe([title('a'), title('b'), title('c', { weight: 'optional' })])).map(({ value }) => value)).toEqual(['release', 'essential']);
});
test('a route says whole shows as one, and the page every season of them', () => {
  const u = universe([title('a'), title('show#1', { season: 1 }), title('show#2', { season: 2 })], {}, [{ id: 'one', kind: 'character', name: 'One', description: '', keys: ['show'] }]);
  expect(choicesOf(u).at(-1)!.list.map(({ key }) => key)).toEqual(['show#1', 'show#2']);
});
test('you are after what you saw last, not at a hole before it, and not at one that people skip', () => {
  const line = [title('a', { seen: true, seenAt: '2026-01-01' }), title('hole'), title('b', { seen: true, seenAt: '2026-02-01' }), title('skip', { weight: 'skippable' }), title('gone', { have: false }), title('c')];
  expect(nextOf(line, today)?.key).toBe('c');
  expect(nextOf(line.slice(0, 3), today)?.key).toBe('hole');
});
test('what you are in the middle of comes first', () => {
  const begun = title('begun', { seenAt: '2026-03-01', item: { kind: 'movie', progress: .4 } as MediaView });
  expect(nextOf([title('a', { seen: true, seenAt: '2026-01-01' }), title('b'), begun], today)?.key).toBe('begun');
});
test('one that is not out yet is not simply missing', () => {
  expect(stateOf({ seen: false, have: false, out: '2027-01-01' }, today)).toBe('soon');
  expect(stateOf({ seen: false, have: false, out: '2020-01-01' }, today)).toBe('away');
});
test('what leads up to a title is said at it, without what is on the line anyway', () => {
  const u = universe([title('a'), title('s', { strand: 'side' }), title('big')], {}, [{ id: 'prep', kind: 'prep', name: 'Before Big', description: '', keys: ['a', 's'], target: 'big' }]), choices = choicesOf(u), line = lineOf(choices[0]!, strands);
  expect(joinsOf(line.at(-1)!, u.routes, choices, line)).toMatchObject([{ name: 'Before Big', strand: 'side', list: [{ key: 's' }] }]);
  expect(joinsOf(line[0]!, u.routes, choices, line)).toEqual([]);
});
test('every title stands once on the page with every line', () => {
  const list = [title('early', { strand: 'side', seen: true }), title('a', { seen: true }), title('beside', { strand: 'side' }), title('b'), title('later', { strand: 'side' }), title('c')], line = list.filter(({ strand }) => strand === 'main');
  const rows = rowsOf({ list, line, parts: [{ id: 'one', name: 'One', list: line }], next: line[1]!, name: (strand) => (strand === 'main' ? undefined : 'Side') });
  expect(rows.filter(({ kind }) => kind !== 'part').flatMap(({ list }) => list.map(({ key }) => key)).sort()).toEqual(list.map(({ key }) => key).sort());
  expect(rows.map(({ kind }) => kind)).toEqual(['part', 'row', 'part', 'row', 'row', 'here', 'ahead', 'ahead']);
  expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
});
