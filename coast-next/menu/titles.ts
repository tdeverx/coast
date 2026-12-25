// A small made-up library with one of everything that is hard to place. Pictures are borrowed from the demos.
import type { IconName } from '../../coastal';
import { from } from '../for-you/media';

export type Kind = 'film' | 'series' | 'music' | 'audiobook' | 'book' | 'comic' | 'game';
export type Title = {
  id: string; name: string; kind: Kind; by?: string; tall: string; wide: string;
  /** The same book, also as an audiobook. */
  both?: boolean;
  universe?: string; collection?: string;
  /** Minutes, all of it. */
  long?: number;
  /** How far in you are, 0 to 1. */
  done?: number;
  kept?: boolean;
  /** Not in the library, or not out yet. */
  away?: boolean; soon?: boolean;
  /** Can be played with someone. */
  together?: boolean;
};
const drawn = from(0);
const make = (kind: Kind, ...all: [id: string, name: string, art: string, more?: Partial<Title>][]) => all.map(([id, name, art, more]): Title => {
  const { tall, wide } = drawn.find((one) => one.id === art)!;
  return { id, name, kind, tall, wide, ...more };
});

export const titles: Title[] = [
  ...make('film',
    ['night-ferry', 'Night Ferry', 'night-ferry', { long: 114, done: 0.6, collection: 'Night Ferry' }],
    ['night-ferry-returns', 'Night Ferry Returns', 'hollow-tide', { long: 121, collection: 'Night Ferry' }],
    ['choir-live', 'Harbour Choir, Live', 'glasshouse-nine', { long: 96, by: 'Harbour Choir' }],
    ['low-sun', 'Low Sun', 'low-sun', { long: 98, kept: true }],
    ['emberline', 'Emberline', 'emberline', { long: 132, done: 1 }],
    ['short-way', 'The Short Way', 'amber-route', { long: 24 }]),
  ...make('series',
    ['saltglass', 'Saltglass', 'saltglass', { long: 960, done: 0.4, universe: 'Saltglass' }],
    ['kestrel', 'Kestrel Station', 'kestrel-station', { long: 520 }],
    ['winterkeep', 'Winterkeep', 'winterkeep', { long: 610, kept: true }],
    ['parallax', 'Parallax Motel', 'parallax-motel', { long: 430, done: 1 }]),
  ...make('music',
    ['slow-harbour', 'Slow Harbour', 'emberline', { by: 'June Alder', long: 41 }],
    ['first-frost', 'First Frost', 'winterkeep', { by: 'Ada Finch', long: 38, done: 1 }],
    ['paper-lanterns', 'Paper Lanterns', 'paper-astronomers', { by: 'Harbour Choir', long: 52 }],
    ['saltglass-score', 'Saltglass, the Score', 'saltglass', { by: 'June Alder', long: 58, universe: 'Saltglass' }]),
  ...make('audiobook',
    ['long-mooring', 'The Long Mooring', 'hollow-tide', { by: 'Ada Finch', long: 840, done: 0.3 }],
    ['map-of-quiet', 'A Map of Quiet', 'low-sun', { by: 'Ines Marlow', long: 610 }],
    ['nine-winters', 'Nine Winters', 'winterkeep', { by: 'Tom Arden', long: 1130, kept: true }]),
  ...make('book',
    ['salt-and-lanterns', 'Salt and Lanterns', 'amber-route', { by: 'Ines Marlow', both: true, long: 720, done: 0.2 }],
    ['the-understory', 'The Understory', 'understory', { by: 'Tom Arden', long: 540 }],
    ['the-glass-keeper', 'The Glass Keeper', 'saltglass', { by: 'R. Vale', both: true, long: 690, universe: 'Saltglass' }],
    ['small-hours', 'Small Hours', 'night-ferry', { by: 'Ada Finch', long: 300, done: 1 }]),
  ...make('comic',
    ['below-the-trees', 'Below the Trees', 'understory', { long: 35 }],
    ['the-courier', 'The Courier', 'amber-route', { long: 30, done: 0.5 }],
    ['keepers-log', 'Saltglass, Keeper’s Log', 'saltglass', { long: 40, universe: 'Saltglass' }]),
  ...make('game',
    ['signal-lost', 'Signal Lost', 'kestrel-station', { long: 900, done: 0.7, together: true }],
    ['undertow', 'Undertow', 'hollow-tide', { long: 1400 }],
    ['keeper', 'Keeper', 'saltglass', { long: 600, universe: 'Saltglass' }]),
  ...make('film', ['room-nine', 'Room Nine', 'glasshouse-nine', { away: true }], ['far-shore', 'The Far Shore', 'low-sun', { soon: true }]),
  ...make('series', ['the-kiln', 'The Kiln', 'emberline', { away: true }], ['kestrel-two', 'Kestrel Station, Season 2', 'kestrel-station', { soon: true }]),
  ...make('audiobook', ['tide-tables', 'Tide Tables', 'night-ferry', { by: 'R. Vale', away: true }]),
  ...make('music', ['glass-weather', 'Glass Weather', 'glasshouse-nine', { by: 'The Low Tides', away: true }]),
];
export const here = titles.filter(({ away, soon }) => !away && !soon);
export const title = (id: string) => titles.find((one) => one.id === id)!;

export const kinds: Record<Kind, { name: string; one: string; icon: IconName }> = {
  film: { name: 'Films', one: 'Film', icon: 'film' }, series: { name: 'Series', one: 'Series', icon: 'party' }, music: { name: 'Music', one: 'Album', icon: 'music' },
  audiobook: { name: 'Audiobooks', one: 'Audiobook', icon: 'audiobook' }, book: { name: 'Books', one: 'Book', icon: 'book' }, comic: { name: 'Comics', one: 'Comic', icon: 'comic' }, game: { name: 'Games', one: 'Game', icon: 'gamepad' },
};
/** What it is and who made it, for the line under its card. */
export const about = (one: Title) => [one.both ? 'Book and audiobook' : kinds[one.kind].one, one.by].filter(Boolean).join(', ');
