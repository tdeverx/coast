// Which rows For You has today, and in what order. No looks and no questions in here.
import type { RowPlan, RowSeed } from '#lib/recommendations/your-rows.js';

export type Own =
  | { row: 'left-off' } | { row: 'miss' } | { row: 'releases' } | { row: 'before' } | { row: 'collections' } | { row: 'albums' } | { row: 'years' } | { row: 'stars' }
  | { row: 'in-time' } | { row: 'tonight' } | { row: 'networks' } | { row: 'nights' }
  | { row: 'top'; kind: 'movie' | 'show' }
  | { row: 'because'; seeds: RowSeed[] } | { row: 'like'; seed: RowSeed } | { row: 'meets'; seeds: RowSeed[] }
  | { row: 'genre'; genre: string };
/** The ones that were there before: what is new, what friends watch, and the few worth finding out about. */
export type Fixed = { row: 'new' } | { row: 'across' } | { row: 'friends' } | { row: 'worth' };
export type Spread = Own | Fixed;
export const keyOf = (one: Spread) => `${one.row} ${'kind' in one ? one.kind : 'genre' in one ? one.genre : 'seed' in one ? one.seed.item.id : ''}`;

/** The same for a whole day, so coming back to the page does not shuffle it. */
export const dayOf = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
const from = <Item>(all: Item[], start: number, many: number) => Array.from({ length: Math.min(many, all.length) }, (_, i) => all[(start + i) % all.length]!);

/** by hand: when someone still has an evening to fill, in hours */
const EVENING = [17, 23] as const;

/**
 * `Progress` always stands above all of them. What is yours comes first, then what is new, what friends do, and what there is
 * to wander through. A row with a look of its own has a plain one before and after it. Four places take turns by the day, so
 * the page stays short and is not the same every evening: two about titles you know, and two about the library.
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
    ...(plan.collections ? [{ row: 'collections' as const }] : []), ...(plan.years ? [{ row: 'years' as const }] : []),
    ...(plan.networks ? [{ row: 'networks' as const }] : []), ...(plan.stars.length ? [{ row: 'stars' as const }] : []),
  ];
  const [knownOne, knownTwo] = from(known, start(known.length), 2), [one, two] = from(library, start(library.length), 2);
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
    day % 2 && seeds.length ? { row: 'miss' } : { row: 'worth' },
    ...(knownOne ? [knownOne] : []),
    { row: 'tonight' },
    ...when(plan.releases, { row: 'releases' as const }),
    ...when(plan.before, { row: 'before' as const }),
    ...(one ? [one] : []),
    ...when(plan.popular, { row: 'top' as const, kind: 'show' as const }),
    ...(knownTwo ? [knownTwo] : []),
    ...(two ? [two] : []),
    ...when(plan.albums, { row: 'albums' as const }),
  ];
}
