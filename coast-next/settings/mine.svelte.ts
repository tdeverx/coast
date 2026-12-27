// What is yours and not a value: who you are, your home, and what you let in. All made up, and kept for as long as the page is open.
import { from } from '../for-you/media';
import { people } from '../hub/people';
import type { Hours, Window } from '../people/hours';
import { Security } from './security.svelte';
import { jellyfinOf, type Values } from './list.svelte';

let next = 1;
export const another = (what: string) => `${what}-${next++}`;
const wide = (id: string) => from(0).find((title) => title.id === id)?.wide;
export type Token = { id: string; name: string; may: string[]; until: string };
export type Invite = { id: string; name: string; until: string; used?: string };

/** The hours someone can play in. Without a window it is any time. */
export class Times implements Hours {
  windows = $state<Window[]>([]);
  /** Whose clock the hours are read by. */
  zone = $state('Europe/London');
  constructor(windows: Window[] = []) { this.windows = windows; }
}
/** Who has some from the start. */
const hours: Record<string, Window[]> = { pip: [{ id: 'school', days: 'Weekday', from: 16, to: 19.5 }, { id: 'free', days: 'Weekend', from: 9, to: 20 }] };

export class Mine {
  /** How the rows of the settings are shown, for whoever compares them. */
  rows = $state<'plain' | 'named' | 'set'>('plain');
  /** What someone typed over, by who they are. */
  about = $state<Record<string, { name?: string; nickname?: string; bio?: string; username?: string; face?: string; pin?: boolean }>>({ morgan: { pin: true }, june: { pin: true } });
  write = (id: string, what: Mine['about'][string]) => { this.about[id] = { ...this.about[id], ...what }; };
  // All there from the start: what is first made while something reads it, tells that reader nothing of its changes.
  #safe = new Map(people.map(({ id }) => [id, new Security()]));
  /** How someone gets in, for whoever has an account of their own. */
  safe = (id: string) => this.#safe.get(id)!;
  tokens = $state<Token[]>([{ id: 'desk', name: 'Desk widget', may: ['progress:read', 'library:read'], until: 'until 14 March' }]);
  invites = $state<Invite[]>([{ id: 'ines', name: 'Ines', until: 'Sunday' }, { id: 'theo', name: 'Theo', until: '', used: 'Joined Monday' }]);
  links = $state([{ id: 'ferry', title: 'Night Ferry', art: wide('night-ferry'), until: 'Until tonight, 2 watching' }]);
  /** Which services you are signed in to. */
  logins = $state<Record<string, boolean>>({ jellyfin: true, trakt: true, seerr: true });
  /** What Coast and a service do not agree on. */
  differs = $state([{ id: 'low', title: 'Low Sun', art: wide('low-sun'), here: 'Watched', there: 'Not watched', on: 'Trakt' }, { id: 'winter', title: 'Winterkeep', art: wide('winterkeep'), here: '4 stars', there: '3 stars', on: 'Trakt' }]);
  // A plain one: what is in it tells of its own changes, and it is filled while a page is drawn.
  #jellyfin = new Map<string, Values>();
  /** What Jellyfin holds someone to, or a group. Made the first time it is asked for. */
  jellyfin = (id: string) => this.#jellyfin.get(id) ?? this.#start(id);
  #hours = new Map<string, Times>();
  /** The hours of someone, or of a group. */
  hours = (id: string) => this.#hours.get(id) ?? this.#times(id);
  #times(id: string) { const times = new Times(hours[id]); this.#hours.set(id, times); return times; }
  /** Whose hours count for a profile in a home: the home owner's, once they have some. */
  homeHours = <Owner extends { id: string }>(who: { home?: { of: string } }, owner?: Owner) => (who.home && owner && this.hours(owner.id).windows.length ? owner : undefined);
  #start(id: string) { const values = jellyfinOf(); this.#jellyfin.set(id, values); return values; }
}
