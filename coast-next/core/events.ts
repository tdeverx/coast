// What happens on a day and is on no channel: a party someone planned, a movie in cinemas, and the games, books and albums that come out. What starts on a network stands on the line of that. All of it is made up around today. No looks in here.
import * as pool from '../row-styles/pool';
import { DAY_LONG, guideArt } from './data';
import { isHere } from './here';
import { albums, artists, backOf, books, games, works, type Kind, type Work } from './media';

export type Event = { id: string; name: string; line: string; art: string; /** Minutes since midnight of today, and how long it has the line. */ at: number; minutes: number; title?: string; work?: Work };
const backed = pool.screen.filter(backOf), lying = backed.length ? backed : pool.screen.filter(({ wide }) => wide), at = <One>(list: readonly One[], i: number) => list[i % list.length]!;
const watched = lying.filter(({ id, kind }) => kind === 'movie' && isHere('screen', id)), coming = lying.filter(({ id, kind }) => kind === 'movie' && !isHere('screen', id));
const workOf = (kind: Kind, id: string) => works[kind].find((one) => one.id === id)!;
/** A record has no background art, so it has who made it. A book has that of the show or movie it became. */
const faceOf = ({ by }: { by: string }) => artists.find(({ name }) => name === by)?.art;
/** The first few that have a picture, one for each maker where there are enough. */
const some = <One extends { by: string }>(all: One[], has: (one: One) => string | undefined) => { const found = all.filter(has), first = found.filter((one, i) => found.findIndex(({ by }) => by === one.by) === i); return (first.length > 2 ? first : found.length ? found : all).slice(0, 4); };
const out = [...games.slice(0, 4).map(({ id }) => ({ work: workOf('game', id), line: 'Game comes out' })), ...some(books, backOf).map((book) => ({ work: workOf('book', book.id), art: backOf(book), line: 'Book comes out' })), ...some(albums, faceOf).map((album) => ({ work: workOf('album', album.id), art: faceOf(album), line: 'Album comes out' }))] as { work: Work; art?: string; line: string }[];
/** by hand: the hours they are at, so that no two are on at once */
const HOURS = { out: 9, cinema: 17, party: 20 };
export const eventsOf = (days: number): Event[] => Array.from({ length: 2 * days + 1 }, (_, i): Event[] => {
  const day = i - days, on = i;
  const when = (hour: number) => (day * 24 + hour) * 60, { work, art, line } = at(out, on * 5 + 1), movie = at(coming, on * 3 + 2), party = at(watched, on * 7 + 4);
  return [
    { id: `event ${day} out`, name: work.name, line, art: art ?? work.wide ?? work.art, at: when(HOURS.out), minutes: 120, work },
    { id: `event ${day} cinema`, name: movie.name, line: 'In cinemas', art: guideArt(movie), at: when(HOURS.cinema), minutes: 120, title: movie.id },
    ...(on % 2 === 0 ? [] : [{ id: `event ${day} party`, name: party.name, line: `Watch party, ${3 + (on % 4)} going`, art: guideArt(party), at: when(HOURS.party), minutes: Math.min(party.minutes ?? 120, DAY_LONG - HOURS.party * 60), title: party.id }]),
  ];
}).flat();
