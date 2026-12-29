// The movies the made-up people have seen, or not yet. No looks in here.
import type { TasteV2Features } from '../../src/lib/social/taste-v2';
import list from './titles.txt?raw';

export type Movie = { id: string; name: string; year: number; genres: string[]; tags: string[]; studio: string; by: string; features: TasteV2Features };
export const idOf = (name: string) => name.toLowerCase().replaceAll("'", '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const named = (names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));
export const moviesFrom = (text: string): Movie[] => text.split('\n').filter((line) => line && !line.startsWith('#')).map((line) => {
  const [name = '', year = '', genres = '', tags = '', studio = '', by = ''] = line.split('|');
  const all = { genres: genres.split(','), tags: tags.split(',') };
  return { id: idOf(name), name, year: Number(year), ...all, studio, by, features: { genres: named(all.genres), tags: named(all.tags), studios: named([studio]), directors: named([by]) } };
});
export const movies = moviesFrom(list);
