// Which rows For You has today, and in what order. No looks and no questions in here.
import type { RowPlan, RowSeed } from '#lib/recommendations/your-rows.js';

export type Own =
  | { row: 'left-off' } | { row: 'miss' } | { row: 'releases' } | { row: 'collections' } | { row: 'albums' } | { row: 'years' } | { row: 'stars' }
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

/**
 * `Progress` always stands above all of them. What is yours comes first, then what is new, then what is there to wander through. A row with a look of its own has a plain
 * one before or after it where there is one. Three places take turns by the day, so the page stays short and is not the same
 * every evening: what is about titles you know, the few that count most, and the library.
 */
export function spread(plan: RowPlan | undefined, day = dayOf()): Spread[] {
  if (!plan) return [{ row: 'new' }, { row: 'across' }, { row: 'friends' }, { row: 'worth' }];
  const { seeds, genres } = plan, liked = seeds.filter((seed) => seed.liked), start = (many: number) => (many ? day % many : 0);
  const because: Own[] = liked.length > 1 ? [{ row: 'because', seeds: from(liked, start(liked.length), 3) }] : [];
  const known: Own[] = [
    ...(seeds.length ? [{ row: 'like' as const, seed: from(seeds, start(seeds.length) + 3, 1)[0]! }] : []),
    ...(genres.length ? [{ row: 'genre' as const, genre: from(genres, start(genres.length), 1)[0]! }] : []),
    ...(seeds.length > 2 ? [{ row: 'meets' as const, seeds: from(seeds, start(seeds.length), 4) }] : []),
  ];
  const wander: Own[] = [...(plan.years ? [{ row: 'years' as const }] : []), ...(plan.stars.length ? [{ row: 'stars' as const }] : [])];
  return [
    { row: 'left-off' },
    { row: 'new' },
    { row: 'across' },
    ...(plan.popular ? [{ row: 'top' as const, kind: 'movie' as const }] : []),
    ...because,
    { row: 'friends' },
    ...(day % 2 && seeds.length ? [{ row: 'miss' as const }] : [{ row: 'worth' as const }]),
    ...from(known, start(known.length), 1),
    ...(plan.releases ? [{ row: 'releases' as const }] : []),
    ...from(known, start(known.length) + 1, known.length > 1 ? 1 : 0),
    ...(plan.collections ? [{ row: 'collections' as const }] : []),
    ...(plan.popular ? [{ row: 'top' as const, kind: 'show' as const }] : []),
    ...from(wander, start(wander.length), 1),
    ...(plan.albums ? [{ row: 'albums' as const }] : []),
  ];
}
