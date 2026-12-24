// Made-up things to be in the middle of. In Coast they come from the server.
import { people } from '../hub/people';
import type { Title } from '../for-you/media';
import type { Yours } from '../card/yours.svelte';

const who = (...ids: string[]) => ids.map((id) => people.find((person) => person.id === id)!).map(({ name, face }) => ({ name, art: face }));
export type Going = { type: 'film' | 'series'; year: number; /** Which episode you are at. */ at?: string; facts: Yours };
const going: Record<string, Going> = {
  saltglass: { type: 'series', year: 2025, at: 'Season 2, episode 4', facts: { left: 24, liked: true, friends: who('june') } },
  'night-ferry': { type: 'film', year: 2024, facts: { left: 72, liked: true } },
  'amber-route': { type: 'series', year: 2023, at: 'Season 3, episode 1', facts: { queued: true, saved: true, friends: who('sol', 'rowan') } },
  understory: { type: 'series', year: 2026, at: 'Season 1, episode 9', facts: { left: 41 } },
  'parallax-motel': { type: 'film', year: 2026, facts: { saved: true, request: 'coming', match: 84 } },
  'kestrel-station': { type: 'series', year: 2022, at: 'Season 1, episode 6', facts: { left: 18, paused: true } },
  'hollow-tide': { type: 'film', year: 2021, facts: { watched: true, rating: 4.5, liked: true, friends: who('pip') } },
  emberline: { type: 'series', year: 2024, at: 'Season 4, episode 6', facts: { left: 8, friends: who('rowan') } },
  'paper-astronomers': { type: 'series', year: 2020, facts: { watched: true, rating: 5, liked: true } },
  'glasshouse-nine': { type: 'film', year: 2025, facts: { queued: true, saved: true, match: 91 } },
  'low-sun': { type: 'series', year: 2023, at: 'Season 1, episode 2', facts: { left: 33, hidden: true } },
  winterkeep: { type: 'film', year: 2019, facts: { watched: true, rating: 4, liked: true, friends: who('june', 'sol') } },
};
export const goingOf = ({ id }: Pick<Title, 'id'>): Going => going[id] ?? { type: 'film', year: 2026, facts: {} };
/** What is on your list before you touch anything, for a page that keeps that itself. */
export const savedAtFirst = Object.keys(going).filter((id) => going[id]!.facts.saved);
/** The line under it: which episode, or what it is. */
export const lineOf = ({ type, year, at }: Going, episode: boolean) => (episode && at) || `${type === 'film' ? 'Film' : 'Series'}, ${year}`;
