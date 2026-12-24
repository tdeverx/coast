// Your friends, all made up, and what each is on. The rows in the hub, their pages and the search all read this one list.
import type { IconName } from '../../coastal';
import { from } from '../for-you/media';

const pictures = import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const drawn = from(0), art = (id: string) => drawn.find((title) => title.id === id)!.wide;

/** What someone is on right now. */
export type Doing = { id: string; name: string; art: string; medium: 'watch' | 'read' | 'play'; /** Minutes to go. */ left?: number };
export type Did = { id: string; name: string; art: string; line: string };
/** `seen` is for someone who is not here. */
export type Friend = { id: string; name: string; art?: string; how: 'open' | 'online' | 'away' | 'busy' | 'offline'; doing?: Doing; seen?: string; match: number; lately: Did[] };

export const signs: Record<Doing['medium'], IconName> = { watch: 'film', read: 'book', play: 'gamepad' };
const did = (id: string, line: string): Did => { const { name, wide } = drawn.find((title) => title.id === id)!; return { id, name, art: wide, line }; };
const watches = (id: string, left: number): Doing => ({ id, name: drawn.find((title) => title.id === id)!.name, art: art(id), medium: 'watch', left });
const friend = (name: string, how: Friend['how'], match: number, lately: Did[], more: Partial<Friend> = {}): Friend => ({ id: name.toLowerCase(), name, art: pictures[`../notes/faces/${name.toLowerCase()}.svg`], how, match, lately, ...more });

export const friends: Friend[] = [
  friend('Mira', 'open', 88, [did('winterkeep', 'Watched yesterday'), did('hollow-tide', 'Rated 9 out of 10'), did('understory', 'Saved for later')], { doing: watches('saltglass', 24) }),
  friend('Joss', 'online', 81, [did('low-sun', 'Watched on Monday'), did('amber-route', 'Started')], { doing: watches('night-ferry', 72) }),
  friend('Devi', 'online', 76, [did('low-sun', 'Rated 8 out of 10'), did('kestrel-station', 'Season 3, episode 6')], { doing: watches('night-ferry', 72) }),
  friend('Ana', 'away', 92, [did('paper-astronomers', 'Watched on Sunday'), did('saltglass', 'Rated 10 out of 10')], { doing: { id: 'below-the-trees', name: 'Below the Trees', art: art('understory'), medium: 'read' } }),
  friend('Oskar', 'busy', 64, [did('emberline', 'Season 4, episode 6')], { doing: { id: 'undertow', name: 'Undertow', art: art('hollow-tide'), medium: 'play' } }),
  friend('Theo', 'online', 79, [did('understory', 'Rated 9 out of 10'), did('parallax-motel', 'Watched last week')]),
  friend('Wren', 'away', 70, [did('glasshouse-nine', 'Saved for later')]),
  friend('Noor', 'offline', 85, [did('kestrel-station', 'Watched last night')], { seen: 'Here 2 hours ago' }),
  friend('Elio', 'offline', 58, [], { seen: 'Here yesterday' }),
  friend('Saskia', 'offline', 73, [did('hollow-tide', 'Watched last week')], { seen: 'Here on Sunday' }),
];
