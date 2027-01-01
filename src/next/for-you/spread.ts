// Which rows For You has today, and in what order. No looks and no questions in here.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { BrowseVariant, DynamicKind, DynamicMedium, DynamicRow } from '#lib/recommendations/model.js';
import { providerGenreKey, providerGenres, type ProviderGenre } from '#lib/recommendations/row-catalog.js';
import type { RowPlan, RowSeed } from '#lib/recommendations/your-rows.js';

export type Kind = DynamicKind;
/** The ones to watch. */
export type Watched = 'movie' | 'show';
export const kindsOf: Record<DynamicMedium, readonly Kind[]> = { screen: ['movie', 'show'], music: ['album'], reading: ['book', 'comic'], game: ['game'] };
export const mediumOf = (kind: Kind) => (Object.keys(kindsOf) as DynamicMedium[]).find((medium) => kindsOf[medium].includes(kind))!;
/** What it is by the catalogue, whichever server its card came from. */
export const idOf = (item: ShelfItem) => ('workId' in item && item.workId) || item.id;

export type Own =
  | { row: 'collection'; day: number } | { row: 'miss' } | /** What comes out, whoever follows it. */ { row: 'releases'; kind: Watched } | { row: 'before'; at: number } | { row: 'collections' } | { row: 'albums' } | { row: 'years' } | { row: 'stars' }
  | { row: 'in-time' } | { row: 'tonight' } | { row: 'networks' } | { row: 'studios' } | { row: 'nights' } | { row: 'worlds' } | { row: 'loved' }
  | { row: 'top'; kind: 'movie' | 'show' }
  | { row: 'because'; seed: RowSeed<ShelfItem> } | { row: 'like'; seed: RowSeed<ShelfItem> } | { row: 'meets'; seeds: RowSeed[] }
  | { row: 'genre'; genre: string; /** Only what is about this too: the page it stands on. */ also?: string; /** It begins with what stands in none of the rows above it. */ fresh?: boolean; kind?: Kind; reason?: string; here?: boolean; /** Picked for everyone, not for you. */ general?: boolean }
  | { row: 'by'; of: 'network' | 'studio'; name: string } | { row: 'here'; kind: Kind }
  | { row: 'found'; kind: Kind; variant: BrowseVariant; genre?: string; general?: boolean }
  /** What you listen to: what you had on this week, who you play, and what has one song only. For the page about music. */
  | { row: 'music'; of: 'repeat' | 'artists' | 'singles' }
  /** What friends are into, what is talked about or just out, and the newest there is. */
  | { row: 'friendly'; medium: DynamicMedium } | { row: 'out'; medium: DynamicMedium; section: 'trending' | 'recent' } | { row: 'newest'; kind: Kind }
  /** One genre in more than one medium, side by side. */
  | { row: 'mixed'; genre: ProviderGenre; parts: Part[] };
/** One medium's share of a mixed row, under that medium's own name for the genre. */
export type Part = { kind: Kind; genre: string; reason?: string; general?: boolean };
/** The ones that were there before: what is new, what friends watch, and the few worth finding out about. */
export type Fixed = { row: 'new' } | { row: 'across' } | { row: 'friends' } | { row: 'worth' };
export type Spread = Own | Fixed;
/** Walls of what someone made. Each leads to its page. */
export const makes = (own: Own) => own.row === 'networks' || own.row === 'studios';
export const keyOf = (one: Spread) => [one.row, 'medium' in one && one.medium, 'section' in one && one.section, 'kind' in one && one.kind, 'variant' in one && one.variant, 'genre' in one && one.genre, 'also' in one && one.also, 'here' in one && 'here', 'of' in one && one.of, 'name' in one && one.name, 'at' in one && one.at > 0 && one.at, 'seed' in one && idOf(one.seed.item), 'seeds' in one && one.seeds.map(({ item }) => item.id).join()].filter(Boolean).join(' ');

/** What stands above all albums. For You has none of these. */
export const listened: Own[] = [{ row: 'music', of: 'repeat' }, { row: 'music', of: 'artists' }, { row: 'music', of: 'singles' }];

/** What a row is about. */
export function aboutOf(one: Spread): readonly Kind[] {
  if ('medium' in one) return kindsOf[one.medium];
  if (one.row === 'mixed') return one.parts.map(({ kind }) => kind);
  if ('kind' in one && one.kind) return [one.kind];
  if ('seed' in one) return kindsOf[mediumOf(one.seed.item.kind as Kind) ?? 'screen'];
  return one.row === 'albums' || one.row === 'music' ? kindsOf.music : one.row === 'networks' || (one.row === 'by' && one.of === 'network') || one.row === 'tonight' ? ['show'] : one.row === 'studios' || one.row === 'by' ? ['movie'] : kindsOf.screen;
}

/** The same for a whole day, so coming back to the page does not shuffle it. */
export const dayOf = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
const from = <Item>(all: Item[], start: number, many: number) => Array.from({ length: Math.min(many, all.length) }, (_, i) => all[(start + i) % all.length]!);

/** by hand: fewer than this many who made something is no row of walls */
const WALLS = 3;
/** by hand: when someone still has an evening to fill, in hours */
const EVENING = [17, 23] as const;
/** by hand: after how many rows the first one about something other than movies and shows comes, and how many go between two of those */
const OTHERS = { from: 4, every: 3 };
/** One row for each other medium, about something you like of it, or else what friends are into. */
const firstOf = (plan: RowPlan, day: number): Own[] => plan.media.flatMap(({ medium, seeds }): Own[] => {
  if (medium === 'screen') return [];
  const liked = seeds.filter((one) => one.liked), seed = from(liked.length ? liked : seeds, day, 1)[0];
  return seed ? [{ row: seed.liked ? 'because' : 'like', seed }] : plan.social ? [{ row: 'friendly', medium }] : [];
});

/**
 * `Progress` always stands above all of them. What is new comes first, then what friends do, and what there is
 * to wander through. A row with a look of its own has a plain one before and after it. None is held back: the day says which come
 * first of those about titles you know and of those about the library, so it is not the same page every evening.
 */
export function spread(plan: RowPlan | undefined, day = dayOf(), hour = new Date().getHours()): Spread[] {
  if (!plan) return [{ row: 'new' }, { row: 'across' }, { row: 'friends' }, { row: 'worth' }];
  const { seeds, genres } = plan, liked = seeds.filter((seed) => seed.liked), start = (many: number) => (many ? day % many : 0);
  const like = from(seeds, start(seeds.length) + 3, 1)[0], because = liked.filter((seed) => seed !== like);
  const known: Own[] = [
    ...(like ? [{ row: 'like' as const, seed: like }] : []),
    ...(genres.length ? [{ row: 'genre' as const, genre: from(genres, start(genres.length), 1)[0]! }] : []),
    ...(seeds.length > 2 ? [{ row: 'meets' as const, seeds: from(seeds, start(seeds.length), 4) }] : []),
  ];
  const library: Own[] = [
    ...(plan.worlds ? [{ row: 'worlds' as const }] : []), ...(plan.collections ? [{ row: 'collections' as const }] : []), ...(plan.years ? [{ row: 'years' as const }] : []),
    ...(plan.networks.length >= WALLS ? [{ row: 'networks' as const }] : []), ...(plan.stars.length ? [{ row: 'stars' as const }] : []), ...(plan.studios.length >= WALLS ? [{ row: 'studios' as const }] : []),
  ];
  const [knownOne, knownTwo, knownThree] = from(known, start(known.length), 3), [one, two, ...others] = from(library, start(library.length), library.length);
  const when = <Item>(is: unknown, item: Item): Item[] => (is ? [item] : []);
  const elsewhere = firstOf(plan, day);
  if (!plan.media.some(({ medium }) => medium === 'screen')) return [{ row: 'new' }, ...elsewhere, ...when(plan.albums, { row: 'albums' as const })];
  const rows: Spread[] = [
    ...when(hour >= EVENING[0] && hour < EVENING[1], { row: 'in-time' as const }),
    { row: 'new' },
    { row: 'across' },
    ...when(plan.popular, { row: 'top' as const, kind: 'movie' as const }),
    ...from(because, start(because.length), 1).map((seed) => ({ row: 'because' as const, seed })),
    { row: 'friends' },
    ...when(plan.nights, { row: 'nights' as const }),
    { row: 'worth' },
    ...(knownOne ? [knownOne] : []),
    ...when(plan.collections, { row: 'collection' as const, day }),
    ...when(plan.loved, { row: 'loved' as const }),
    { row: 'tonight' },
    { row: 'releases', kind: 'movie' },
    { row: 'releases', kind: 'show' },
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
  elsewhere.forEach((one, i) => rows.splice(OTHERS.from + i * (OTHERS.every + 1), 0, one));
  return rows;
}

/**
 * For You: only what someone saved, follows or is in the middle of, and what they did. What there is to find out about comes under it, in a visit of its own.
 * What to watch before the next one comes out, the collection someone is in, the evenings with friends and what they rated.
 */
export function yours(plan: RowPlan | undefined, day = dayOf(), hour = new Date().getHours()): Own[] {
  if (!plan) return [];
  const when = <Item>(is: unknown, item: Item): Item[] => (is ? [item] : []);
  return [
    ...when(hour >= EVENING[0] && hour < EVENING[1], { row: 'in-time' as const }),
    ...Array.from({ length: plan.before ?? 0 }, (_, at) => ({ row: 'before' as const, at })),
    ...when(plan.collections, { row: 'collection' as const, day }),
    ...when(plan.nights, { row: 'nights' as const }),
    ...when(plan.stars.length, { row: 'stars' as const }),
  ];
}

/** Which rows For You has of its own, so they are not there again in the rows that follow. */
export const ofYours: ReadonlySet<Spread['row']> = new Set<Own['row']>(['in-time', 'before', 'collection', 'nights', 'stars']);
/** Whether a page about one kind has this one: what is across the page, with friends or worth a look is about movies and shows. */
export const fixedFor = ({ row }: Fixed, kind: Kind) => row === 'new' || kind === 'movie' || kind === 'show';

/** What Coast's server says further down: `yours` comes from what you like, `general` is the same for everyone. */
export type Said = { yours: DynamicRow[]; general: DynamicRow[] };
/** A row out of what Coast's server says, for further down. Nothing for one the page has already, or has another way. */
export function heard(one: DynamicRow, seeds: RowSeed<ShelfItem>[], general = false): Own | undefined {
  const kind = 'kind' in one ? one.kind : undefined, all = general && { general };
  if (one.surface === 'seed') { const seed = seeds.find(({ item }) => idOf(item) === one.workId); return seed && { row: 'like', seed }; }
  // What friends do is asked for by medium, see `onward`.
  if (one.surface === 'popular') return undefined;
  if (one.surface === 'discovery') return { row: 'out', medium: one.category, section: one.section };
  if (!kind) return undefined;
  if (one.surface === 'recommendations') return general ? { row: 'newest', kind } : one.available ? { row: 'here', kind } : undefined;
  if (one.surface === 'genre') return { row: 'genre', genre: one.genre, kind, reason: one.reason, ...(one.available && { here: true }), ...all };
  return { row: 'found', kind, variant: one.variant, ...(one.genre && { genre: one.genre }), ...all };
}

/** Several lists as one, each as often as its share says and none of them in a lump. */
export function shared<Item>(lists: { all: Item[]; share: number }[]): Item[] {
  const left = lists.filter(({ all }) => all.length).map(({ all, share }) => ({ all: [...all], share, due: 0 })), one: Item[] = [];
  while (left.some(({ all }) => all.length)) {
    const going = left.filter(({ all }) => all.length), sum = going.reduce((much, { share }) => much + share, 0);
    for (const list of going) list.due += list.share;
    const next = going.reduce((a, b) => (b.due > a.due ? b : a));
    next.due -= sum; one.push(next.all.shift()!);
  }
  return one;
}
/** by hand: how the sorts of rows take turns further down. One that has run out leaves its turn to the next. */
const TURNS = ['yours', 'yours', 'general', 'between', 'yours', 'general', 'friends', 'mixed'] as const;
/** The genres more than one medium has something of. Each medium calls them something else, so they meet by the name Coast has for them. */
export function mixedOf(rows: Own[]): Own[] {
  const found = new Map<ProviderGenre, Part[]>();
  for (const one of rows) {
    if (one.row !== 'genre' || !one.kind || one.here) continue;
    const { kind, genre, reason, general } = one, key = providerGenreKey(genre, kind === 'comic' ? 'book' : kind), parts = key && (found.get(key) ?? []);
    if (!key || !parts || parts.some((part) => part.kind === kind)) continue;
    found.set(key, [...parts, { kind, genre, reason, ...(general && { general }) }]);
  }
  return [...found].flatMap(([genre, parts]) => (new Set(parts.map(({ kind }) => mediumOf(kind))).size > 1 ? [{ row: 'mixed' as const, genre, parts }] : []));
}
/** The same row about the same thing, whatever it is filled with: two of those are not next to each other while there is another. */
const lookOf = (own: Own) => `${own.row} ${aboutOf(own).join()}`;
/**
 * One round of what comes after all of `spread`: rows about you, rows for everyone and rows about your friends take turns, for every
 * medium that is switched on. A medium you do more with comes more often, and none is left out. `round` counts from 0, and each has another order.
 */
export function onward(plan: RowPlan | undefined, said: Said, round: number): Own[] {
  const media = plan?.media ?? [], seeds: RowSeed<ShelfItem>[] = [...(plan?.seeds ?? []), ...media.flatMap((one) => one.seeds)];
  const yours = said.yours.flatMap((one) => heard(one, seeds) ?? []), known = new Set(yours.map(keyOf));
  // The server knows more than the page can draw a title for, so the ones it can are all in.
  yours.push(...seeds.map((seed) => ({ row: 'like' as const, seed })).filter((one) => !known.has(keyOf(one))));
  const share = new Map(media.map(({ medium, much }) => [medium, 1 + Math.sqrt(much)]));
  const general = shared([...new Set(said.general.map(({ category }) => category))].map((medium) => ({ share: share.get(medium) ?? 1, all: said.general.filter(({ category }) => category === medium).flatMap((one) => heard(one, seeds, true) ?? []) })));
  const friends: Own[] = plan?.social ? media.filter(({ medium }) => medium !== 'screen').map(({ medium }) => ({ row: 'friendly' as const, medium })) : [];
  const own = plan?.seeds ?? [], meets = Array.from({ length: Math.floor(own.length / 4) }, (_, i) => ({ row: 'meets' as const, seeds: from(own, i * 4 + round + 1, 4) }));
  const by = [(plan?.networks ?? []).map((name) => ({ row: 'by' as const, of: 'network' as const, name })), (plan?.studios ?? []).map((name) => ({ row: 'by' as const, of: 'studio' as const, name })), meets, Array.from({ length: Math.max(0, (plan?.before ?? 0) - 1) }, (_, i) => ({ row: 'before' as const, at: i + 1 }))], between: Own[] = [];
  for (let i = 0; i < Math.max(...by.map(({ length }) => length)); i++) for (const all of by) if (all.length > i) between.push(all[(i + round) % all.length]!);
  const left = { yours, general, between, friends, mixed: mixedOf([...yours, ...general]) }, all: Own[] = [];
  for (let turn = 0; Object.values(left).some(({ length }) => length); turn++) {
    const list = left[TURNS[turn % TURNS.length]!];
    if (!list.length) continue;
    const last = all.at(-1), other = last ? list.findIndex((one) => lookOf(one) !== lookOf(last)) : 0;
    all.push(...list.splice(Math.max(0, other), 1));
  }
  // What is for you and for everyone alike is there once.
  return [...new Map(all.map((one) => [keyOf(one), one])).values()];
}

/** by hand: how many genres each kind of what is not out yet has a row for */
const SOON = 4;
/**
 * The same list for a page about what is not out yet, once through: what comes in each kind, and then by genre, yours first.
 * Only what the server says it can answer is asked for, and one medium does not take the whole page.
 */
export function soon(plan: RowPlan | undefined, { yours, general }: Said): Own[] {
  const seeds = plan?.media.flatMap((one) => one.seeds) ?? [], mine = yours.flatMap((one) => heard(one, seeds) ?? []), all = general.flatMap((one) => heard(one, seeds, true) ?? []);
  const kinds = [...new Set(all.flatMap((one) => ('kind' in one && one.kind ? [one.kind] : [])))];
  const lists = kinds.map((kind) => {
    const found = all.filter((one) => one.row === 'found' && one.kind === kind && !one.genre && (one.variant === 'provider-upcoming' || one.variant === 'upcoming'));
    // Only who says what comes out anywhere also says it by genre.
    if (!found.some((one) => one.row === 'found' && one.variant === 'provider-upcoming')) return found;
    const genres = new Map<ProviderGenre, boolean>();
    for (const [from, everyone] of [[mine, false], [all, true]] as const) for (const one of from) {
      const key = 'genre' in one && 'kind' in one && one.kind === kind && one.genre ? (Object.hasOwn(providerGenres, one.genre) ? one.genre as ProviderGenre : providerGenreKey(one.genre, kind)) : undefined;
      if (key && !genres.has(key)) genres.set(key, everyone);
    }
    return [...found, ...[...genres].slice(0, SOON).map(([genre, everyone]) => ({ row: 'found' as const, kind, variant: 'provider-upcoming' as const, genre, ...(everyone && { general: true }) }))];
  });
  return shared(lists.map((all) => ({ all, share: 1 })));
}
