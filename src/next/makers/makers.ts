// What the pages of people, networks and studios make of what Coast says about them. Nothing is asked from here, and nothing is a look.
import type { MakerKind, MakerPart } from '#lib/media/makers.js';
import type { PersonDetails } from '#lib/media/details.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Airing } from '#lib/recommendations/your-rows.js';
import { channelsOf } from '../for-you/cards';
import type { List } from '../library/lists';
import { day, fullDay, weekday } from '../when';
import { shownOf, type Shown } from '../titles';

export const personHref = (id: number) => `/people/${id}`;
export const castHref = (id: string) => `/media/${id}/cast`;

/** What someone was in, page by page. `known`: what most people know first. */
export const creditsOf = (id: number, which: 'known' | 'played' | 'made' | 'here'): List => {
  const [name, query] = ({ known: ['Known for', { scope: 'known', roles: 'true' }], played: ['Through the years', { department: 'acting', roles: 'true' }], made: ['Behind the camera', { department: 'crew' }], here: ['In your library', { scope: 'library', roles: 'true' }] } as const)[which];
  return { id: `person ${id} ${which}`, name, path: (page) => `people/${id}/credits?${new URLSearchParams({ ...query, page: String(page) })}` };
};
const yearOf = (item: ShelfItem) => (item.year ? String(item.year) : undefined);
/** A title by who they are in it. */
export function roleOf(item: ShelfItem): Shown {
  const shown = shownOf(item), as = item.captionSubtitle || undefined;
  return { ...shown, name: as ?? shown.name, line: [as && shown.name, yearOf(item)].filter(Boolean).join(', ') || undefined };
}
/** A title with who they are in it, and when, under it. */
export const inOf = (item: ShelfItem): Shown => ({ ...shownOf(item), line: [item.captionSubtitle, yearOf(item)].filter(Boolean).join(', ') || undefined });
export const ofYear = (item: ShelfItem): Shown => ({ ...shownOf(item), line: yearOf(item) });
export const decadeOf = ({ year }: Pick<ShelfItem, 'year'>) => (year ? Math.floor(year / 10) * 10 : undefined);
/** 1990 is 90s, and 2000 is 00s. */
export const said = (decade: number) => `${String(decade).slice(2)}s`;

const does: Record<string, string> = { Acting: 'Actor', Directing: 'Director', Writing: 'Writer', Production: 'Producer', Camera: 'Cinematographer', Editing: 'Editor' };
const born = (date: string) => { const at = new Date(`${date.slice(0, 10)}T12:00:00`); return Number.isNaN(at.getTime()) ? date : fullDay(at); };
/** What they do, when they lived and where they are from. */
export const factsOf = ({ department, birthday, deathday, birthplace }: Pick<PersonDetails, 'department' | 'birthday' | 'deathday' | 'birthplace'>) =>
  [department && (does[department] ?? department), birthday && (deathday ? `${birthday.slice(0, 4)} to ${deathday.slice(0, 4)}` : `Born ${born(birthday)}`), birthplace].filter((fact): fact is string => !!fact);
/** The same, each as a fact of its own. */
export const livesOf = ({ department, birthday, deathday, birthplace }: Pick<PersonDetails, 'department' | 'birthday' | 'deathday' | 'birthplace'>) =>
  Object.entries({ 'Known as': department && (does[department] ?? department), Born: birthday && born(birthday), Died: deathday && born(deathday), From: birthplace }).flatMap(([label, value]) => (value ? [{ label, value }] : []));
/** Their pages elsewhere. A number under zero is one only Coast has. */
export const linksOf = ({ id, imdbId, links = [] }: Pick<PersonDetails, 'id' | 'imdbId' | 'links'>) => [
  ...(id > 0 ? [{ label: 'TMDB', href: `https://www.themoviedb.org/person/${id}` }] : []), ...(imdbId ? [{ label: 'IMDb', href: `https://www.imdb.com/name/${imdbId}/` }] : []), ...links,
];

export const parts: { value: MakerPart; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'here', label: 'In your library' }, { value: 'away', label: 'Not yet' }];
export const everythingOf = (kind: MakerKind, name: string, which: MakerPart): List => ({ id: `${kind} ${name} ${which}`, name: `Everything from ${name}`, path: (page) => `makers/${kind}/titles?${new URLSearchParams({ name, which, page: String(page) })}` });
/** The next seven days, from this morning on. */
export function week(now = new Date()): { from: string; to: string } {
  const at = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString();
  return { from: at(0), to: at(7) };
}
/** A line for each day that has something on. */
export function daysOf(airing: Airing[], now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return channelsOf(airing, ({ at }) => {
    const on = new Date(at), away = Math.round((new Date(on.getFullYear(), on.getMonth(), on.getDate()).getTime() - today) / 86400000);
    return away === 0 ? 'Today' : away === 1 ? 'Tomorrow' : away < 7 ? weekday(on) : day(on, now);
  }, 'all');
}
