// What the pages of an album and an artist make of what Coast says about them. Nothing is asked from here, and nothing is a look.
import type { Featured } from 'coastal';
import type { AlbumAnswer, ArtistAnswer, MusicCard } from '#lib/music/pages.js';
import { long } from '../card/badges';
import { largeOf, picturesOf } from '../pictures';
import { topicFacts } from '../page/facts';
import { shownOf, type Shown } from '../titles';
import { lately, many } from '../when';

const coverOf = (item: MusicCard) => picturesOf(item, false, 'large')[0];
export function albumHero({ id, name, item, by, year, songs, story, plays, last, genres }: AlbumAnswer, now = new Date(), leads = true): Featured {
  const seconds = songs.reduce((sum, song) => sum + (song.seconds ?? 0), 0), art = coverOf(item);
  return {
    id, name, cover: art ? { art, as: 'record' } : undefined, path: by.map(({ id, name }) => (id ? { label: name, href: `/music/work/${id}` } : name)), story,
    // How long it is only counts when that is known of every song.
    facts: [year ? String(year) : '', songs.length ? many(songs.length, 'song') : '', songs.length && songs.every((song) => song.seconds) ? long(Math.max(1, Math.round(seconds / 60))) : '', ...topicFacts(genres.slice(0, 2), leads)].filter(Boolean),
    note: plays ? [many(plays, 'play'), last && `last ${lately(last, now)}`].filter(Boolean).join(', ') : undefined,
  };
}
export function artistHero({ id, name, item, story, since, plays, records }: ArtistAnswer): Featured {
  const covers = records.flatMap((one) => coverOf(one.item) ?? []);
  return {
    id, name, face: { name, art: largeOf(coverOf(item)) }, wall: covers.length ? covers : undefined, story,
    facts: [records.length ? many(records.length, 'record') : '', since ? `You since ${since}` : ''].filter(Boolean), note: plays ? `You played them ${many(plays, 'time')}` : undefined,
  };
}
/** A card with something else under its name. */
export const lined = (item: MusicCard, line?: string): Shown => ({ ...shownOf(item), line });
/** by hand: a record with no more songs than this is a single */
export const SINGLE = 3;
export const sizeOf = (songs: number) => (!songs ? undefined : songs <= SINGLE ? 'Single' : many(songs, 'song'));
