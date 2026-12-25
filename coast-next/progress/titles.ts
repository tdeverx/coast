// What the made-up titles are and where you are in each, once for every page: the row, the search and the page of the title all read it here. In Coast it comes from the server.
import { people } from '../hub/people';
import type { Title } from '../for-you/media';
import type { Yours } from '../card/yours.svelte';

const who = (...ids: string[]) => ids.map((id) => people.find((person) => person.id === id)!).map(({ name, face }) => ({ name, art: face }));
const ahead = (days: number) => new Date(Date.now() + days * 24 * 60 * 60_000);
export type Going = { type: 'film' | 'series'; year: number; /** Which episode you are at. */ at?: string; facts: Yours };
const going: Record<string, Going> = {
  saltglass: { type: 'series', year: 2025, at: 'Season 1, episode 4', facts: { left: 24, liked: true, friends: who('june') } },
  'night-ferry': { type: 'film', year: 2024, facts: { left: 72, liked: true, saved: true } },
  'amber-route': { type: 'series', year: 2023, at: 'Season 3, episode 1', facts: { added: ahead(-3), queued: true, saved: true, friends: who('sol', 'rowan') } },
  understory: { type: 'series', year: 2026, at: 'Season 1, episode 9', facts: { left: 41 } },
  'parallax-motel': { type: 'film', year: 2026, facts: { saved: true, request: 'coming', match: 84 } },
  'kestrel-station': { type: 'series', year: 2022, at: 'Season 2, episode 4', facts: { left: 18, paused: true } },
  'hollow-tide': { type: 'film', year: 2021, facts: { watched: true, rating: 4.5, liked: true, friends: who('pip') } },
  emberline: { type: 'series', year: 2024, at: 'Season 4, episode 6', facts: { left: 8, friends: who('rowan') } },
  'paper-astronomers': { type: 'series', year: 2020, facts: { watched: true, rating: 5, liked: true } },
  'glasshouse-nine': { type: 'film', year: 2025, facts: { queued: true, saved: true, match: 91 } },
  'low-sun': { type: 'series', year: 2023, at: 'Season 1, episode 2', facts: { left: 33, hidden: true } },
  winterkeep: { type: 'film', year: 2019, facts: { watched: true, rating: 4, liked: true, friends: who('june', 'sol') } },
};
/** What you have not started. They borrow a picture, and have a name of their own. */
export type Fresh = Going & { name: string; art: string; /** Not in the library, and nobody asked for it. */ away?: boolean };
const fresh = (type: Going['type'], ...all: [id: string, name: string, art: string, facts: Yours, more?: Partial<Fresh>][]) => all.map(([id, name, art, facts, more]) => [id, { type, year: 2026, name, art, facts, ...more }] as const);
export const unseen: Record<string, Fresh> = Object.fromEntries([
  ...fresh('film', ['the-keepers-son', 'The Keeper’s Son', 'hollow-tide', { match: 92, friends: who('rowan', 'june') }], ['resin', 'Resin', 'low-sun', { request: 'coming', match: 84 }], ['green-below', 'Green Below', 'glasshouse-nine', { comes: ahead(24), saved: true, friends: who('june', 'pip', 'sol') }, { year: 2027 }],
    ['checkout-time', 'Checkout Time', 'parallax-motel', { request: 'ready', friends: who('rowan') }], ['late-light', 'Late Light', 'amber-route', { added: ahead(-6) }], ['spring-tide', 'Spring Tide', 'saltglass', { request: 'declined', match: 66 }], ['ninth-platform', 'Ninth Platform', 'kestrel-station', { request: 'asked', saved: true }],
    ['star-charts', 'Star Charts', 'paper-astronomers', { match: 88 }], ['first-snow', 'First Snow', 'winterkeep', { match: 84 }, { away: true }], ['last-ember', 'The Last Ember', 'emberline', { comes: ahead(24) }, { year: 2027 }]),
  ...fresh('series', ['harbour-nights', 'Harbour Nights', 'night-ferry', { match: 95, friends: who('rowan', 'pip', 'june') }], ['long-wave', 'Long Wave', 'kestrel-station', { friends: who('sol', 'june') }], ['windfall', 'Windfall', 'understory', { request: 'coming', friends: who('june') }], ['cold-open', 'Cold Open', 'winterkeep', { match: 78, friends: who('june', 'pip', 'sol', 'rowan') }],
    ['glass-city', 'Glass City', 'glasshouse-nine', { saved: true, friends: who('sol') }], ['dust-season', 'Dust Season', 'amber-route', { comes: ahead(9), friends: who('rowan') }, { year: 2027 }], ['night-desk', 'Night Desk', 'parallax-motel', { match: 81, friends: who('pip', 'sol') }], ['paper-moon-club', 'Paper Moon Club', 'paper-astronomers', { friends: who('june') }]),
]);
export const goingOf = ({ id }: Pick<Title, 'id'>): Going => going[id] ?? unseen[id] ?? { type: 'film', year: 2026, facts: {} };
/** What is on your list before you touch anything, for a page that keeps that itself. */
export const savedAtFirst = Object.entries({ ...going, ...unseen }).filter(([, { facts }]) => facts.saved).map(([id]) => id);
/** The line under it: which episode, or what it is. */
export const lineOf = ({ type, year, at }: Going, episode: boolean) => (episode && at) || `${type === 'film' ? 'Film' : 'Series'}, ${year}`;
