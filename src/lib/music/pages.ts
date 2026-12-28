// What the pages about music know: an album, an artist, and the rows above everything there is.
import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';

export type MusicCard = MediaView | MediaCardPresentation;
export type Named = { id: string; name: string };
export type Song = Named & {
  /** Where it stands on the album. The same song can be on it twice. */
  entry: string;
  disc: number; number: number; seconds?: number;
  /** Who sings it, where that is not only who made the album. */
  by?: string;
  plays: number;
  /** It can be played. */
  here: boolean;
};
export type AlbumAnswer = {
  kind: 'album'; id: string; name: string; item: MusicCard;
  by: Named[]; year?: number; genres: string[]; story?: string;
  /** How often its songs were played together, and when last. */
  plays: number; last?: string;
  songs: Song[];
  more: MusicCard[]; after: MusicCard[];
};
export type ArtistAnswer = {
  kind: 'artist'; id: string; name: string; item: MusicCard; story?: string;
  /** Of the first time you played them, where that is known. */
  since?: number; plays: number; here: boolean;
  songs: (Named & { plays: number; here: boolean; album?: MusicCard })[];
  /** The newest first. `songs`: how many are on it. */
  records: { item: MusicCard; year?: number; songs: number }[];
  alike: MusicCard[];
};
/** A song leads to the album it is on. */
export type MusicAnswer = AlbumAnswer | ArtistAnswer | { kind: 'track'; album: string };
export type MusicRows = { repeat: MusicCard[]; artists: MusicCard[]; singles: MusicCard[] };

/** The words of a song, and when each line comes, in seconds. Empty where there are none. */
export type SongLines = { lines: { at: number; text: string }[] };

/** The songs of each disc. */
export function discsOf(songs: Song[]): { disc: number; songs: Song[] }[] {
  const discs = new Map<number, Song[]>();
  for (const song of songs) { const had = discs.get(song.disc); if (had) had.push(song); else discs.set(song.disc, [song]); }
  return [...discs].sort(([one], [other]) => one - other).map(([disc, songs]) => ({ disc, songs }));
}
/** What each song has for a number: its own, or where it stands where those are missing or said twice. */
export function numbered(songs: Pick<Song, 'number'>[]): number[] {
  const own = songs.map(({ number }) => number), good = own.every((one) => one > 0) && new Set(own).size === own.length;
  return good ? own : own.map((_, i) => i + 1);
}
