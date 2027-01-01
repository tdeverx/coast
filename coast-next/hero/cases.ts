// What a hero has to carry: every kind, names of every length, with and without a logo, a picture and a trailer.
import type { Featured } from '../../coastal';
import { featured, heroOf, titles, type Title } from '../search/brain/library';

// Picked by what they are like and never by name: a real library is private, and this file is not.
const first = (is: (item: Title) => boolean) => titles.find(is);
const seen = titles.filter((item) => item.medium === 'watch' && item.large);
const lengths = (from: Title[]) => from.toSorted((a, b) => a.name.length - b.name.length);
const one = (name: string, item?: Title, more?: Partial<Title>) => (item ? [{ name, titles: [heroOf({ ...item, ...more })] }] : []);
const plain = { logo: null }, wild = seen.at(-1);
const named = lengths(titles.filter((item) => item.medium === 'watch' && item.here));
const long = seen.find((item) => item.name.length > 30 && item.name.length < 50), longest = named.at(-1);

export const cases: { name: string; titles: Featured[] }[] = [
  { name: 'For You', titles: featured.map((item) => heroOf(item, { note: item.why })) },
  { name: 'All sorts', titles: [first((item) => item.kind === 'album'), featured[0], first((item) => item.kind === 'comic')].flatMap((item) => (item ? [heroOf(item)] : [])) },
  ...one('Short', lengths(seen)[0], plain),
  ...one('Long', long ?? seen[0], { ...plain, ...(!long && { name: 'The Last Winter of the Night Ferry' }) }),
  ...one('Very long', longest, { ...plain, large: longest?.large ?? wild?.large ?? null, tint: longest?.large ? longest.tint : wild?.tint, ...(longest && longest.name.length < 60 && { name: 'The Last Winter of the Night Ferry and of Everyone Who Was Not on Board' }) }),
  ...one('Long logo', named.filter((item) => item.logo).at(-1)),
  ...one('Game', first((item) => item.kind === 'game' && !!item.large)),
  ...one('Album', first((item) => item.kind === 'album')),
  ...one('Comic', first((item) => item.kind === 'comic')),
];
