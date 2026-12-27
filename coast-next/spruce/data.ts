// What stands on the pages. Titles and scenes come from outside the repo, or are the made-up ones. How far someone is, stars, friends and when something airs are always made up.
import type { Face } from '../../coastal';
import real from 'virtual:spruce';
import { mine } from '../card/yours.svelte';
import { people as home } from '../hub/people';
import { title, titles, type Title } from '../search/brain/library';
import { pageOf } from '../title/library';
import type { Season } from '../title/pages';

const DAY = 24 * 60 * 60_000;
const has = (one: Title | undefined): one is Title => !!one;
export const wide = (one?: Title) => one?.large ?? one?.wide ?? one?.tall ?? undefined;
export const seasonsOf = (one: Title): Season[] => pageOf(one.id)?.page.seasons ?? [];
export const faceOf = (id: string): Face => { const one = home.find((person) => person.id === id)!; return { name: one.name, art: one.face! }; };

// The movie, and what it belongs to
export const movie = title(real?.movie ?? '') ?? title('night-ferry')!;
export const LONG = movie.minutes ?? 114, AT = real?.at ?? 48;
const few = titles.filter((one) => one.kind === 'movie' && one.tall && one.wide && one.id !== movie.id);
export const set = {
  name: real?.set.name ?? 'The crossings', story: real?.set.story ?? 'Everyone who ever took the last boat, and what they left on it.',
  titles: real ? real.set.ids.map(title).filter(has) : [few[0]!, movie, ...few.slice(1, 4)],
  people: real?.people ?? (pageOf(movie.id)?.page.people ?? []).slice(0, 6),
};
export const panelOf = (one: Title) => real?.panels[one.id] ?? one.wide ?? one.tall ?? undefined;
const plain = ['The gangway', 'Lights out', 'A name on the list', 'The other passenger', 'Below deck', 'Fog', 'The bell', 'Man overboard', 'Harbour lights', 'Morning'];
export const scenes = real?.scenes ?? plain.map((name, i) => { const art = wide(titles[(i * 3) % 14])!; return { name, at: Math.round((i * LONG) / plain.length), art, small: art, soft: art }; });
export const sceneAt = (at: number) => scenes.findLast((one) => one.at <= at) ?? scenes[0]!;

/** Seen the first one, halfway the second. The last ones are not here, and one of those was asked for. */
export function begin(where: 'new' | 'half' | 'seen' = 'half') {
  const [first, , , , last] = set.titles;
  mine.set(first!.id, { watched: true, rating: 5, left: undefined });
  if (last && !last.here) mine.set(last.id, { request: 'asked' });
  mine.set(movie.id, { left: where === 'half' ? LONG - AT : undefined, watched: where === 'seen', rating: undefined });
}
export const stateOf = (one: Title) => ({ ...pageOf(one.id)?.page.facts, ...mine.of(one.id) });
/** Where each begins when they are played one after another, and how far someone is in that. */
export const run = set.titles.map((one, i, all) => ({ title: one, minutes: one.minutes ?? LONG, at: all.slice(0, i).reduce((sum, { minutes }) => sum + (minutes ?? LONG), 0) }));
export const RUN = run.reduce((sum, { minutes }) => sum + minutes, 0), RAN = run[1]!.at + AT;

// The shows
export const show = title(real?.show ?? '') ?? title('kestrel-station')!;
const seen = [4.5, 4, 4, 5, 5, 4.5];
for (const [i, one] of (seasonsOf(show)[0]?.episodes ?? []).entries()) mine.set(one.id, { watched: true, rating: seen[i % seen.length], left: undefined });
export const seasonArt = (i: number) => real?.seasons[i]?.art ?? wide(titles[i * 4 + 2]);
export const seasonTall = (i: number) => real?.seasons[i]?.tall ?? show.tall ?? undefined;
/** What everyone in Coast gave each episode. */
const gave = [4.3, 4.1, 3.6, 4.7, 4.9, 4.4, 4.2, 3.8, 3.5, 4.5, 4.4, 5];
export const starsOf = seasonsOf(show).flatMap((season, s) => season.episodes.map((episode, at) => ({ season, s, at, episode, stars: gave[(s * 6 + at) % gave.length]! })));

/** One that comes out weekly: all seen up to now, the next one this Sunday. */
export const weekly = title(real?.weekly ?? '') ?? show;
const now = new Date(), sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - now.getDay()), 21);
export const airing: Season[] = seasonsOf(weekly).slice(-1).map((season) => { const next = season.episodes.length - 3; return { ...season, id: `${season.id}-weekly`, episodes: season.episodes.map((one, i) => {
  const out = new Date(+sunday + (i - next) * 7 * DAY);
  return { ...one, id: `${one.id}-weekly`, out, facts: i < next ? { watched: true } : { comes: out } };
}) }; });

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(Math.round(minutes) % 60).padStart(2, '0')}`;
export const spoken = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, Math.round(minutes) % 60 && `${Math.round(minutes) % 60} min`].filter(Boolean).join(' ') || '0 min';
/** Evenings to pick from, with who is free then. */
export const evenings = [{ at: 19 * 60 + 30, who: ['june'] }, { at: 20 * 60, who: ['june', 'sol'] }, { at: 20 * 60 + 30, who: ['june', 'sol', 'rowan'] }, { at: 21 * 60 + 15, who: ['rowan', 'pip'] }].map(({ at, who }) => ({ at, faces: who.map(faceOf) }));
export const names = (faces: Face[]) => new Intl.ListFormat('en-GB').format(faces.map(({ name }) => name));
