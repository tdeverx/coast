// Pictures to be. Each has a name of its own and what it is from, so looking for either finds it. The packs and how many are in them are Coast's, the pictures here are drawings.
import { avatarPacks } from '../../src/lib/auth/home-profile';

const files = import.meta.glob('./pictures/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export type Picture = { id: string; name: string; from: string; art: string };
const called = (words: string) => words.split('-').map((word) => word[0]!.toUpperCase() + word.slice(1)).join(' ');
export const pictures: Picture[] = Object.entries(files).map(([path, art]) => {
  const id = path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), at = id.lastIndexOf('-');
  return { id, art, name: called(id.slice(at + 1)), from: called(id.slice(0, at)) };
});
/** Whose pictures only have a number so far, because where they come from has no names for them. */
const numbered = new Set(['dp', 'one', 'playstation', 'Steam', 'sonny']);
export const packs = avatarPacks.filter(({ value }) => numbered.has(value)).map(({ value, label, artwork }) => ({ id: `pack-${value}`, name: label, many: artwork.length }));
/** Finds a picture by who is in it or what it is from. */
export const find = (words: string) => { const all = words.toLowerCase().split(/\s+/).filter(Boolean); return pictures.filter(({ name, from }) => all.every((word) => `${name} ${from}`.toLowerCase().includes(word))); };
