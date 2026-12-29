// Everything here is made up: the titles, who is in them, and what anyone has watched.
import { from } from '../for-you/media';
import type { Genre } from './world/map';

export type Title = { id: string; name: string; kind: 'Movie' | 'Show'; country: string; decade: number; genre: Genre; tall?: string; wide?: string; colour: number };
const drawn = new Map(from(0).map((one) => [one.id, one])), title = (id: string, kind: Title['kind'], country: string, decade: number, genre: Genre, colour: number): Title => { const { name, tall, wide } = drawn.get(id)!; return { id, name: name!, tall, wide, kind, country, decade, genre, colour }; };
export const titles: Title[] = [
  title('night-ferry', 'Movie', 'Japan', 1960, 'Crime', 0x7fb0e8), title('low-sun', 'Movie', 'Argentina', 1950, 'Western', 0xffb070), title('winterkeep', 'Show', 'Norway', 2010, 'Fantasy', 0x5fe0c0),
  title('amber-route', 'Movie', 'Morocco', 1970, 'Adventure', 0xff9a4a), title('understory', 'Show', 'Brazil', 2010, 'Horror', 0x86d68a), title('paper-astronomers', 'Movie', 'India', 1930, 'Fantasy', 0xf0c8a0),
  title('kestrel-station', 'Show', 'Kazakhstan', 1970, 'Sci-fi', 0x8fc4ff), title('saltglass', 'Movie', 'Ireland', 1990, 'Romance', 0xff9ab0), title('emberline', 'Movie', 'Iceland', 2000, 'Adventure', 0xff6a4a),
  title('glasshouse-nine', 'Show', 'Mexico', 1960, 'Comedy', 0x7fe0b0), title('parallax-motel', 'Movie', 'United States', 1980, 'Crime', 0xd070ff), title('hollow-tide', 'Show', 'New Zealand', 1920, 'Horror', 0x6a90ff),
];
export const byId = (id: string) => titles.find((one) => one.id === id)!;
export const says = ({ kind, country, decade, genre }: Title) => `${genre}, ${country}, ${decade}s`;

/** Who is in what. Two titles with the same person are one bridge apart. */
export const cast: Record<string, string[]> = {
  'night-ferry': ['Jun Harrow', 'Carmen Vale', 'Hugo Penn'], saltglass: ['Carmen Vale', 'Finn Oakes', 'Ines Rook'], 'low-sun': ['Hugo Penn', 'Greta Soll', 'Dov Aster'], 'amber-route': ['Dov Aster', 'Finn Oakes', 'Esi Marlow'],
  understory: ['Ines Rook', 'Kit Sable', 'Bo Lindqvist'], 'kestrel-station': ['Jun Harrow', 'Ada Quill', 'Kit Sable'], 'hollow-tide': ['Bo Lindqvist', 'Lena Frost', 'Kit Sable'], winterkeep: ['Lena Frost', 'Ada Quill', 'Esi Marlow'],
  emberline: ['Lena Frost', 'Finn Oakes', 'Oona Reyes'], 'glasshouse-nine': ['Bo Lindqvist', 'Oona Reyes', 'Milo Hart'], 'paper-astronomers': ['Greta Soll', 'Esi Marlow', 'Milo Hart'], 'parallax-motel': ['Greta Soll', 'Jun Harrow', 'Milo Hart'],
};

/** For any other country someone presses: a title without a picture. */
const first = ['The Last', 'A Quiet', 'Seven', 'The Borrowed', 'Northbound', 'Paper', 'The Second', 'Under the', 'Slow', 'The Copper'], last = ['Orchard', 'Station', 'Winter', 'Letters', 'Harbour', 'Garden', 'Witness', 'Lanterns', 'River', 'Bicycle'], all: Genre[] = ['Drama', 'Crime', 'Horror', 'Sci-fi', 'Romance', 'Fantasy', 'Western', 'Comedy', 'Adventure'];
export function madeIn(country: string, nth = 0): Title { const n = [...country].reduce((sum, one) => (sum * 33 + one.charCodeAt(0)) >>> 0, 5) + nth * 137; return { id: `${country}-${nth}`, name: `${first[n % 10]} ${last[Math.floor(n / 10) % 10]}`, kind: n % 3 ? 'Movie' : 'Show', country, decade: 1920 + Math.floor(n / 7) % 11 * 10, genre: all[Math.floor(n / 3) % 9]!, colour: 0xffd9a0 }; }
