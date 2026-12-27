// Made-up things to know about made-up titles, so every badge can be seen. In Coast they come with the title.
import type { Face } from '../../coastal';
import { from, type Title } from '../for-you/media';
import { people } from '../hub/people';
import type { Facts, Kind, Made } from './badges';

const who = (...ids: string[]): Face[] => ids.map((id) => people.find((person) => person.id === id)!).map(({ name, face }) => ({ name, art: face }));
const ahead = (days: number) => new Date(Date.now() + days * 24 * 60 * 60_000);
type Known = { facts: Facts; /** Which episode, or who made it. */ line?: string };

const known: Record<Kind, Known[]> = {
  film: [
    { facts: { match: 92, friends: who('rowan', 'june') } },
    { facts: { rating: 4.5, watched: true, friends: who('sol') } },
    { facts: { request: 'coming', match: 84 } },
    { facts: { comes: ahead(24), saved: true, friends: who('june', 'pip', 'sol') } },
    { facts: { left: 38, match: 71, saved: true } },
    { facts: { request: 'ready', friends: who('rowan') } },
    { facts: {} },
    { facts: { rating: 3, watched: true, friends: who('june', 'pip', 'sol', 'rowan') } },
    { facts: { request: 'declined', match: 66 } },
    { facts: { request: 'asked', saved: true } },
    { facts: { match: 88 } },
    { facts: { rating: 5, watched: true } },
  ],
  series: [
    { facts: { behind: 3, rating: 4, friends: who('sol', 'june') } },
    { facts: { match: 95, friends: who('rowan', 'pip', 'june') } },
    { facts: { behind: 12, match: 78 } },
    { facts: { comes: ahead(9), rating: 5, watched: true } },
    { facts: { request: 'coming', friends: who('june') } },
    { facts: { behind: 1, rating: 3.5, saved: true } },
    { facts: {} },
    { facts: { match: 81, saved: true } },
  ],
  episode: [
    { line: 'Season 2, episode 4', facts: { left: 24, friends: who('june') } },
    { line: 'Season 1, episode 9', facts: { left: 41 } },
    { line: 'Season 3, episode 1', facts: { comes: ahead(5), friends: who('sol', 'rowan') } },
    { line: 'Season 1, episode 2', facts: { rating: 4, watched: true, friends: who('pip', 'june', 'sol') } },
    { line: 'Movie', facts: { left: 72 } },
    { line: 'Season 4, episode 6', facts: { left: 8, friends: who('rowan') } },
    { line: 'Season 2, episode 1', facts: {} },
  ],
  album: [
    { line: 'June Alder', facts: { rating: 4.5, friends: who('morgan') } },
    { line: 'The Low Tides', facts: { match: 90 } },
    { line: 'Harbour Choir', facts: { friends: who('sol', 'pip') } },
    { line: 'Ada Finch', facts: { comes: ahead(40), saved: true } },
    { line: 'Kestrel', facts: { request: 'asked', match: 76 } },
    { line: 'Winter Parish', facts: { rating: 4 } },
  ],
};
export type Shown = Title & Known & { /** The day it came out. */ out?: Date; /** Its name as a picture, for a large card. */ logo?: string };
/** What it is called to have it behind you, and to do it again. */
const seen = { done: 'watched', mark: 'Mark as watched', again: 'Rewatch', start: 'Start rewatch', end: 'End rewatch', plan: 'Plan to watch', verb: 'Watch' };
const heard = { ...seen, done: 'listened to', mark: 'Log listen', plan: 'Plan to listen' };
const read = { done: 'read', mark: 'Mark as read', again: 'Reread', start: 'Start reread', end: 'End reread', plan: 'Plan to read', verb: 'Read' };
export const words: Record<Made, typeof seen> = {
  film: seen, series: seen, season: seen, episode: seen, collection: seen,
  album: { ...heard, mark: 'Log album' }, track: heard, artist: heard,
  book: read, comic: read, volume: read,
  game: { done: 'played', mark: 'Mark as played', again: 'Replay', start: 'Start replay', end: 'Stop replay', plan: 'Plan to play', verb: 'Play' },
};
/** What a series and an album are made of, to check in to. */
export const episodes = ['Season 2, episode 4', 'Season 2, episode 5', 'Season 2, episode 6'], songs = ['Slow Harbour', 'Glass Weather', 'Paper Lanterns'];
/** A row of one kind, each with something else to know. `fits` keeps what cannot be in it out, like a film you have seen among the new ones. */
export const row = (kind: Kind, titles: Title[] = from(0), fits: (facts: Facts) => boolean = () => true): Shown[] => {
  const all = known[kind].filter(({ facts }) => fits(facts));
  return titles.map((title, i) => ({ ...title, out: ahead(-300 - 40 * i), ...all[i % all.length]! }));
};
const some: Record<string, Facts> = { new: { match: 84 }, seen: { watched: true, rating: 4 }, asked: { request: 'asked' }, coming: { request: 'coming' }, soon: { comes: ahead(24), saved: true }, bare: {} };
/** What a card can be looked at with while it is set up. The first has something to say in every corner. */
export const samples: { id: string; label: string }[] = [
  { id: 'all', label: 'Everything at once' }, { id: 'new', label: 'New to you' }, { id: 'seen', label: 'Behind you' }, { id: 'asked', label: 'Asked for' }, { id: 'coming', label: 'On its way' }, { id: 'soon', label: 'Not out yet' }, { id: 'bare', label: 'Nothing to say' },
];
export const sample = (kind: Kind, which = 'all'): Shown => ({ ...from(kind === 'album' ? 6 : 1)[0], id: `sample-${kind}-${which}`, line: known[kind][0].line, facts: some[which] ?? {
  ...(kind === 'episode' ? { left: 24 } : kind === 'series' ? { behind: 3 } : kind === 'film' ? { left: 38 } : { request: 'coming' }), rating: 4.5, match: 92, watched: true, saved: true, friends: who('rowan', 'june'),
} });
