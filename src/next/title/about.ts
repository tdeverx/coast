// What the foot of a title's page says: who made it and who is in it, what others think of it, and what there is to know. Nothing is asked from here, and nothing is a look.
import type { MediaInsights, Review } from '#lib/media/details.js';
import type { CastMember } from '#lib/providers/contracts.js';
import { type Detail } from './pages';
import { long as lasting } from '../card/badges';
import { FEW } from '../page/facts';
import { day } from '../when';

/** Who counts as a maker, the most important first. Everyone else who worked on it is on their own page. */
const makes = [{ as: 'Creator', of: ['Creator'] }, { as: 'Director', of: ['Director'] }, { as: 'Writer', of: ['Writer', 'Screenplay', 'Teleplay', 'Author'] }];
/** by hand: enough to see who is in it, few enough to scroll past */
const most = { makers: 4, cast: 20 };

export type Person = { id: number; name: string; as: string; art?: string };
/** The makers first, then who is in it. `crew` knows their faces, and comes later than the rest or not at all. */
export function peopleOf({ cast = [], credits = [] }: Pick<Detail, 'cast' | 'credits'>, crew: CastMember[] = []): Person[] {
  const did = new Map<number, { name: string; jobs: Set<string> }>();
  const add = (id: number, name: string, job: string) => { if (Number.isSafeInteger(id)) (did.get(id) ?? did.set(id, { name, jobs: new Set() }).get(id)!).jobs.add(job); };
  if (credits.length) for (const { id, name, role } of credits) add(Number(id), name, role);
  else for (const { id, name, character } of crew) for (const job of character.split(' · ')) add(id, name, job);
  const faces = new Map([...cast, ...crew].flatMap(({ id, portrait }) => (portrait ? [[id, portrait] as const] : [])));
  const makers = [...did].flatMap(([id, { name, jobs }]) => {
    const as = makes.filter(({ of }) => of.some((job) => jobs.has(job))).map((one) => one.as);
    return as.length ? [{ id, name, as: as.join(', '), art: faces.get(id), rank: makes.findIndex((one) => one.as === as[0]) }] : [];
  }).sort((a, b) => a.rank - b.rank).slice(0, most.makers).map(({ rank: _, ...one }) => one);
  const taken = new Set(makers.map(({ id }) => id));
  const others = cast.filter(({ id }) => !taken.has(id) && !!taken.add(id)).slice(0, most.cast);
  return [...makers, ...others.map(({ id, name, character, portrait }) => ({ id, name, as: character, art: portrait }))];
}

/** Each on the scale its own site uses. */
export function scoresOf(tmdb?: MediaInsights | null, trakt?: MediaInsights | null) {
  return [
    ...(tmdb?.rating ? [{ from: 'TMDB', value: tmdb.rating.toFixed(1), href: tmdb.url || undefined }] : []),
    ...(trakt?.rating ? [{ from: 'Trakt', value: `${Math.round(trakt.rating * 10)}%`, href: trakt.url || undefined }] : []),
  ];
}

export type Said = { id: string; by: string; says: string; value?: string; /** Not for someone who came by a link. */ href?: string };
/** by hand: a few lines of each, the rest is where it was written */
const long = 280;
/** Some of what people wrote. What gives something away says only that. */
export function reviewsOf(...from: (MediaInsights | null | undefined)[]): Said[] {
  const each = from.filter((one) => !!one).map((one) => one.reviews.filter(({ text }) => text.trim()).slice(0, 3).map((review) => said(review, one.source)));
  return each.flat();
}
function said({ id, author, text, rating, spoiler, url }: Review, source: MediaInsights['source']): Said {
  const plain = text.replace(/<[^>]*>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();
  const cut = plain.length > long ? `${plain.slice(0, long).replace(/\s+\S*$/, '')}…` : plain;
  // TMDB does not know which of its reviews give something away, so there the mark says nothing.
  return { id: `${source}-${id}`, by: author, says: spoiler && source === 'Trakt' ? 'Gives something away. Read it on Trakt.' : cut, value: rating ? String(rating / 2) : undefined, href: url || undefined };
}

export type Fact = { label: string; value: string };
const few = (names = '') => names.split(', ').filter(Boolean).slice(0, FEW);
/** What whoever knows it calls where a show stands. */
const stands: Record<string, string> = { 'Returning Series': 'Still going', 'In Production': 'Still going', Ended: 'Ended', Canceled: 'Cancelled' };
/** Who thought it up, or for a movie who made it, each with the way to their page. */
export const makersOf = (people: readonly Person[], kind: string) => { const label = kind === 'show' ? 'Creator' : 'Director'; return people.filter(({ as }) => as.split(', ').includes(label)).slice(0, FEW).map(({ id, name }) => ({ label, value: name, id })); };
/** What is always true of it, and which copy there is. */
export function detailsOf({ item, availability = [], seasons = [] }: Pick<Detail, 'item' | 'availability'> & Partial<Pick<Detail, 'seasons'>>, tmdb?: MediaInsights | null, now = new Date()): Fact[] {
  const told = new Map(tmdb?.facts.map(({ label, value }) => [label, value])), all: Fact[] = [];
  const add = (label: string, value?: string | number | null) => { if (value) all.push({ label, value: String(value) }); };
  const date = (value?: string | Date | null) => { const at = value ? new Date(value) : undefined; return at && !Number.isNaN(+at) ? day(at, now) : undefined; };
  add(item.kind === 'show' ? 'First aired' : item.kind === 'episode' ? 'Aired' : 'Released', date(item.releaseDate ?? told.get('Released')));
  if (item.kind === 'show') {
    const count = seasons.filter(({ seasonNumber }) => seasonNumber > 0).length;
    add('Last aired', date(told.get('Last aired'))); add('Status', stands[told.get('Status') ?? '']);
    add('Seasons', told.get('Seasons') ?? count); add('Episodes', told.get('Episodes'));
  } else if (item.runtimeMinutes) add('Length', lasting(item.runtimeMinutes));
  add('Age rating', item.certification);
  add('Language', few(told.get('Languages')).join(', '));
  for (const name of few(told.get('Network'))) add('Network', name);
  for (const name of few(told.get('Production'))) add('Studio', name);
  const width = Math.max(0, ...availability.map(({ width }) => width ?? 0));
  // By its width, since black bars that were cut off make it less high.
  add('Your copy', !width ? undefined : width >= 3200 ? '4K' : width >= 1800 ? '1080p' : width >= 1200 ? '720p' : 'Standard');
  return all;
}
