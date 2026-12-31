// What the ideas are drawn with: real titles, brought in from outside the repo, and what someone did with them, which is made up. No looks in here.
import real from 'virtual:item-stats';
import { friends as all } from '../../friends/who';
import { people } from '../../hub/people';

export type Face = { name: string; art?: string };
type Cast = Face & { as: string };
type Head = { name: string; year: number; story: string; certificate: string; genres: string[]; large: string; wide: string; tall: string; logo?: string; tint?: string };
export type Scene = { name: string; at: number; art: string };
export type Episode = { name: string; season: number; number: number; art: string; out: string };
type Real = {
  movie: Head & { minutes: number; scenes: Scene[]; cast: Cast[]; colours: string[][] };
  show: Head & { seasons: { art: string; tall: string }[]; episodes: Episode[]; cast: Cast[] };
  titles: { id: string; name: string; art: string }[];
  albums: { id: string; name: string; by: string; year: number; art: string }[];
  tracks: { name: string; long: number }[];
  books: { id: string; name: string; by: string; year: number; pages: number; hours: number; series: string; part: number; page: number; art: string; tint: string }[];
  issues: { number: number; arc: string; name: string; year: number; art: string }[];
  comics: { name: string; art: string }[];
  games: { id: string; name: string; year: number; hours: number; left: number; tall: string; wide: string; logo?: string }[];
  dots: { album: string[]; issues: string[][]; game: string[] };
};
export const { movie, show, titles, albums, tracks, books, issues, comics, games, dots } = real as Real;
export const album = albums[0]!, book = books.find(({ id }) => id === 'magicians')!, game = games[0]!;
export const you: Face = { name: 'You', art: people[0]!.face };
export const friends: Face[] = all.map(({ name, art }) => ({ name, art }));
export const face = (name: string): Face => (name === 'You' ? you : friends.find((one) => one.name === name)!);
