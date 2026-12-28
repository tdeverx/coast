// What happens on a day and is not a channel: a party someone planned, a premiere, and what comes out of every type. All of it is made up around today. No looks in here.
import * as pool from '../row-styles/pool';
import { DAY_LONG } from './data';
import { isHere } from './here';
import { albums, books, games, works, type Kind, type Work } from './media';

export type Event = { id: string; name: string; line: string; art: string; /** Minutes since midnight of today, and how long it has the line. */ at: number; minutes: number; title?: string; work?: Work };
const lying = pool.screen.filter(({ wide }) => wide), at = <One>(list: readonly One[], i: number) => list[i % list.length]!;
const watched = lying.filter(({ id, kind }) => kind === 'movie' && isHere('screen', id)), coming = lying.filter(({ id }) => !isHere('screen', id));
const workOf = (kind: Kind, id: string) => works[kind].find((one) => one.id === id)!;
const out = [...games.slice(0, 4).map(({ id }) => ({ work: workOf('game', id), line: 'Game comes out' })), ...books.slice(3, 7).map(({ id }) => ({ work: workOf('book', id), line: 'Book comes out' })), ...albums.slice(2, 6).map(({ id }) => ({ work: workOf('album', id), line: 'Album comes out' }))];
/** by hand: the hours they are at, so that no two are on at once */
const HOURS = { out: 9, premiere: 17, party: 20 };
export const eventsOf = (days: number): Event[] => Array.from({ length: days }, (_, day): Event[] => {
  const when = (hour: number) => (day * 24 + hour) * 60, { work, line } = at(out, day * 5 + 1), premiere = at(coming, day * 3 + 2), party = at(watched, day * 7 + 4);
  return [
    { id: `event ${day} out`, name: work.name, line, art: work.wide ?? work.art, at: when(HOURS.out), minutes: 120, work },
    { id: `event ${day} premiere`, name: premiere.name, line: premiere.kind === 'show' ? 'Season premiere' : 'Premiere', art: pool.wideOf(premiere), at: when(HOURS.premiere), minutes: 120, title: premiere.id },
    ...(day % 2 ? [] : [{ id: `event ${day} party`, name: party.name, line: `Watch party, ${3 + (day % 4)} going`, art: pool.wideOf(party), at: when(HOURS.party), minutes: Math.min(party.minutes ?? 120, DAY_LONG - HOURS.party * 60), title: party.id }]),
  ];
}).flat();
