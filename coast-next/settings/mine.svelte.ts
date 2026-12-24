// What is yours and not a value: who you are, your home, and what you let in. All made up, and kept for as long as the page is open.
import { from } from '../for-you/media';
import { jellyfinOf, type Values } from './list.svelte';

let next = 1;
export const another = (what: string) => `${what}-${next++}`;
const wide = (id: string) => from(0).find((title) => title.id === id)?.wide;
export type Token = { id: string; name: string; may: string[]; until: string };
export type Invite = { id: string; name: string; until: string; used?: string };

export class Mine {
  /** What someone typed over, by who they are. */
  about = $state<Record<string, { name?: string; username?: string; email?: string; pin?: boolean }>>({});
  tokens = $state<Token[]>([{ id: 'desk', name: 'Desk widget', may: ['progress:read', 'library:read'], until: '14 March' }]);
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
  #start(id: string) { const values = jellyfinOf(); this.#jellyfin.set(id, values); return values; }
}
