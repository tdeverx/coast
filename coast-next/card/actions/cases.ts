// One made-up title for every state a card's menu has something else to say in. The name of each says what it shows.
import { from } from '../../for-you/media';
import { people } from '../../hub/people';
import type { Facts, Made } from '../badges';
import type { Shown } from '../titles';
import type { Yours } from '../yours.svelte';

const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000);
const faces = (...ids: string[]) => ids.map((id) => people.find((person) => person.id === id)!).map(({ name, face }) => ({ name, art: face }));
export type Case = { title: Shown; kind: Made; /** What is known beyond the card, set once. */ yours?: Yours; away?: boolean };
type Told = { kind: Made; says: string; facts?: Facts; yours?: Yours; away?: boolean };
let count = 0;
const art = from(0);
const make = (told: Told[]): Case[] => told.map(({ kind, says, facts = {}, yours, away }) => {
  const picture = art[count++ % art.length]!;
  return { title: { ...picture, id: `case-${count}`, line: says, out: ago(300 + count), facts }, kind, yours, away };
});

export const parts: { title: string; wide?: boolean; cases: Case[] }[] = [
  { title: 'Films and series', cases: make([
    { kind: 'film', says: 'New to you', facts: { match: 92, friends: faces('rowan', 'june') } },
    { kind: 'film', says: 'Halfway', facts: { left: 38, saved: true } },
    { kind: 'film', says: 'Watched and rated', facts: { watched: true, rating: 4.5 }, yours: { last: ago(12) } },
    { kind: 'film', says: 'Watching it again', facts: { watched: true }, yours: { last: ago(90), again: ago(2) } },
    { kind: 'film', says: 'Not in the library', facts: { match: 71 }, away: true },
    { kind: 'film', says: 'Asked for, others too', facts: { request: 'asked' }, yours: { requests: [{ id: 'a', seasons: [], server: 'home', sharp: false, state: 'asked', by: 'You', yours: true }, { id: 'b', seasons: [], server: 'home', sharp: true, state: 'asked', by: 'June', yours: false }] } },
    { kind: 'film', says: 'Declined', facts: { request: 'declined' } },
    { kind: 'film', says: 'Nothing to play yet', yours: { pending: true } },
    { kind: 'series', says: 'Three behind', facts: { behind: 3, rating: 4 } },
    { kind: 'series', says: 'Some seasons asked for', facts: { request: 'coming' }, yours: { requests: [{ id: 'c', seasons: [3, 4], server: 'home', sharp: false, state: 'coming', by: 'You', yours: true }] } },
    { kind: 'series', says: 'Paused', facts: { behind: 5 }, yours: { paused: true } },
  ]) },
  { title: 'Seasons, episodes and collections', wide: true, cases: make([
    { kind: 'season', says: 'Season 2' , facts: { behind: 4 } },
    { kind: 'episode', says: 'Season 2, episode 4', facts: { left: 24 } },
    { kind: 'episode', says: 'Watched', facts: { watched: true }, yours: { last: ago(3) } },
    { kind: 'collection', says: 'Four films', facts: { match: 84 } },
  ]) },
  { title: 'Music', cases: make([
    { kind: 'album', says: 'Album', facts: { rating: 4.5 } },
    { kind: 'track', says: 'Track' },
    { kind: 'artist', says: 'Artist', facts: { match: 90 } },
    { kind: 'album', says: 'Not looked up yet', yours: { unknown: true } },
  ]) },
  { title: 'Books and comics', cases: make([
    { kind: 'book', says: 'New to you', facts: { match: 88 } },
    { kind: 'book', says: 'On page 120 of 340', yours: { reading: 'reading', page: 120, pages: 340 } },
    { kind: 'book', says: 'Finished', facts: { watched: true }, yours: { reading: 'done', page: 340, pages: 340, last: ago(20) } },
    { kind: 'comic', says: 'Issue 12, paused', yours: { reading: 'paused', page: 8, pages: 24, paused: true } },
    { kind: 'volume', says: 'A volume of issues' },
  ]) },
  { title: 'Games', cases: make([
    { kind: 'game', says: 'Not started' },
    { kind: 'game', says: 'Playing on Steam Deck', yours: { platform: 'Steam Deck', round: 'one', rounds: [{ id: 'one', platform: 'Steam Deck', state: 'playing', done: 40, since: ago(30) }] } },
    { kind: 'game', says: 'Finished, playing again', facts: { watched: true }, yours: { last: ago(200), round: 'two', rounds: [{ id: 'two', platform: 'PC', state: 'playing', done: 15, since: ago(6), again: true }, { id: 'one', platform: 'PC', state: 'done', done: 100, since: ago(260) }] } },
    { kind: 'game', says: 'Not out yet', facts: { comes: ago(-40) } },
  ]) },
];
