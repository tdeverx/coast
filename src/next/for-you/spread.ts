// Which rows For You has today, and in what order. No looks and no questions in here.
import type { BrowseVariant, DynamicRow } from '#lib/recommendations/model.js';
import type { RowPlan, RowSeed } from '#lib/recommendations/your-rows.js';

export type Kind = 'movie' | 'show';

export type Own =
  | { row: 'collection'; day: number } | { row: 'left-off' } | { row: 'miss' } | { row: 'releases' } | { row: 'before'; at: number } | { row: 'collections' } | { row: 'albums' } | { row: 'years' } | { row: 'stars' }
  | { row: 'in-time' } | { row: 'tonight' } | { row: 'networks' } | { row: 'studios' } | { row: 'nights' } | { row: 'worlds' } | { row: 'loved' }
  | { row: 'top'; kind: 'movie' | 'show' }
  | { row: 'because'; seeds: RowSeed[] } | { row: 'like'; seed: RowSeed } | { row: 'meets'; seeds: RowSeed[] }
  | { row: 'genre'; genre: string; kind?: Kind; reason?: string; here?: boolean }
  | { row: 'by'; of: 'network' | 'studio'; name: string } | { row: 'here'; kind: Kind }
  | { row: 'found'; kind: Kind; variant: BrowseVariant; genre?: string };
/** The ones that were there before: what is new, what friends watch, and the few worth finding out about. */
export type Fixed = { row: 'new' } | { row: 'across' } | { row: 'friends' } | { row: 'worth' };
export type Spread = Own | Fixed;
/** Walls of what someone made. Each leads to its page. */
export const makes = (own: Own) => own.row === 'networks' || own.row === 'studios';
export const keyOf = (one: Spread) => [one.row, 'kind' in one && one.kind, 'variant' in one && one.variant, 'genre' in one && one.genre, 'here' in one && 'here', 'name' in one && `${one.of} ${one.name}`, 'at' in one && one.at > 0 && one.at, 'seed' in one && one.seed.item.id, 'seeds' in one && one.seeds.map(({ item }) => item.id).join()].filter(Boolean).join(' ');

/** The same for a whole day, so coming back to the page does not shuffle it. */
export const dayOf = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
const from = <Item>(all: Item[], start: number, many: number) => Array.from({ length: Math.min(many, all.length) }, (_, i) => all[(start + i) % all.length]!);

/** by hand: fewer than this many who made something is no row of walls */
const WALLS = 3;
/** by hand: when someone still has an evening to fill, in hours */
const EVENING = [17, 23] as const;

/**
 * `Progress` always stands above all of them. What is yours comes first, then what is new, what friends do, and what there is
 * to wander through. A row with a look of its own has a plain one before and after it. None is held back: the day says which come
 * first of those about titles you know and of those about the library, so it is not the same page every evening.
 */
export function spread(plan: RowPlan | undefined, day = dayOf(), hour = new Date().getHours()): Spread[] {
  if (!plan) return [{ row: 'new' }, { row: 'across' }, { row: 'friends' }, { row: 'worth' }];
  const { seeds, genres } = plan, liked = seeds.filter((seed) => seed.liked), start = (many: number) => (many ? day % many : 0);
  const known: Own[] = [
    ...(seeds.length ? [{ row: 'like' as const, seed: from(seeds, start(seeds.length) + 3, 1)[0]! }] : []),
    ...(genres.length ? [{ row: 'genre' as const, genre: from(genres, start(genres.length), 1)[0]! }] : []),
    ...(seeds.length > 2 ? [{ row: 'meets' as const, seeds: from(seeds, start(seeds.length), 4) }] : []),
  ];
  const library: Own[] = [
    ...(plan.worlds ? [{ row: 'worlds' as const }] : []), ...(plan.collections ? [{ row: 'collections' as const }] : []), ...(plan.years ? [{ row: 'years' as const }] : []),
    ...(plan.networks.length >= WALLS ? [{ row: 'networks' as const }] : []), ...(plan.stars.length ? [{ row: 'stars' as const }] : []), ...(plan.studios.length >= WALLS ? [{ row: 'studios' as const }] : []),
  ];
  const [knownOne, knownTwo, knownThree] = from(known, start(known.length), 3), [one, two, ...others] = from(library, start(library.length), library.length);
  const when = <Item>(is: unknown, item: Item): Item[] => (is ? [item] : []);
  return [
    { row: 'left-off' },
    ...when(hour >= EVENING[0] && hour < EVENING[1], { row: 'in-time' as const }),
    { row: 'new' },
    { row: 'across' },
    ...when(plan.popular, { row: 'top' as const, kind: 'movie' as const }),
    ...when(liked.length > 1, { row: 'because' as const, seeds: from(liked, start(liked.length), 3) }),
    { row: 'friends' },
    ...when(plan.nights, { row: 'nights' as const }),
    { row: 'worth' },
    ...(knownOne ? [knownOne] : []),
    ...when(plan.collections, { row: 'collection' as const, day }),
    ...when(plan.loved, { row: 'loved' as const }),
    { row: 'tonight' },
    ...when(plan.releases, { row: 'releases' as const }),
    ...when(plan.before, { row: 'before' as const, at: 0 }),
    ...(one ? [one] : []),
    ...when(plan.popular, { row: 'top' as const, kind: 'show' as const }),
    ...(knownTwo ? [knownTwo] : []),
    ...(two ? [two] : []),
    ...when(seeds.length, { row: 'miss' as const }),
    ...(others[0] ? [others[0]] : []),
    ...when(plan.albums, { row: 'albums' as const }),
    ...(knownThree ? [knownThree] : []),
    ...others.slice(1),
  ];
}

/** A row out of what Coast's server says someone may like, for further down. Nothing for one the page has already, or has another way. */
export function heard(one: DynamicRow, seeds: RowSeed[]): Own | undefined {
  const kind = 'kind' in one && (one.kind === 'movie' || one.kind === 'show') ? one.kind : undefined;
  if (one.surface === 'seed') { const seed = seeds.find(({ item }) => item.id === one.workId); return seed && { row: 'like', seed }; }
  if (!kind) return undefined;
  if (one.surface === 'recommendations') return one.available ? { row: 'here', kind } : undefined;
  if (one.surface === 'genre') return { row: 'genre', genre: one.genre, kind, reason: one.reason, ...(one.available && { here: true }) };
  if (one.surface === 'browse') return { row: 'found', kind, variant: one.variant, ...(one.genre && { genre: one.genre }) };
  return undefined;
}
/** by hand: this many plain rows, and then one about who made them or about two you know */
const PLAIN = 2;
/** One round of what comes after all of `spread`: what the server says, with what you know and who made it in between. `round` counts from 0, and each has another order. */
export function onward(plan: RowPlan | undefined, said: DynamicRow[], round: number): Own[] {
  const seeds = plan?.seeds ?? [], rows = said.flatMap((one) => heard(one, seeds) ?? []), known = new Set(rows.map(keyOf));
  // The server knows more than the page can draw a title for, so the ones it can are all in.
  rows.push(...seeds.map((seed) => ({ row: 'like' as const, seed })).filter((one) => !known.has(keyOf(one))));
  const meets = Array.from({ length: Math.floor(seeds.length / 4) }, (_, i) => ({ row: 'meets' as const, seeds: from(seeds, i * 4 + round + 1, 4) }));
  const by = [(plan?.networks ?? []).map((name) => ({ row: 'by' as const, of: 'network' as const, name })), (plan?.studios ?? []).map((name) => ({ row: 'by' as const, of: 'studio' as const, name })), meets, Array.from({ length: Math.max(0, (plan?.before ?? 0) - 1) }, (_, i) => ({ row: 'before' as const, at: i + 1 }))], between: Own[] = [];
  for (let i = 0; i < Math.max(...by.map(({ length }) => length)); i++) for (const all of by) if (all.length > i) between.push(all[(i + round) % all.length]!);
  const all: Own[] = [];
  while (rows.length || between.length) { all.push(...rows.splice(0, PLAIN)); const next = between.shift(); if (next) all.push(next); }
  return all;
}
