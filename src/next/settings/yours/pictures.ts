// The pictures there are to pick from. Some have a name and what they are from, so looking for either finds them. The rest only have a number.
import { avatarPacks } from '#lib/auth/home-profile.js';
import { named } from './picture-names';

export type Picture = { id: string; name: string; from: string; art: string };
export const packs = avatarPacks.map(({ value, label, artwork }) => {
  const called = named[value] ?? {};
  const pictures: Picture[] = artwork.map(({ image }, at) => { const [name, from] = called[at + 1] ?? []; return { id: `${value}-${at + 1}`, name: name ?? `${label} ${at + 1}`, from: from ?? label, art: image }; });
  return { id: value, name: label, many: artwork.length, pictures };
});
export const pictures = packs.flatMap(({ pictures }) => pictures);
const known = packs.flatMap(({ id, pictures }) => pictures.filter((_, at) => named[id]?.[at + 1]));
/** Finds a picture by who is in it or what it is from. */
export const find = (words: string) => { const all = words.toLowerCase().split(/\s+/).filter(Boolean); return known.filter(({ name, from }) => all.every((word) => `${name} ${from}`.toLowerCase().includes(word))); };
/** The same pictures, a row for each title they are from, and the one with most of them first. `least` leaves out the smaller ones. */
export function setsOf(all: Picture[], least = 1) {
  const sets = new Map<string, Picture[]>();
  for (const one of all) sets.set(one.from, [...(sets.get(one.from) ?? []), one]);
  return [...sets].map(([title, all]) => ({ title, all })).filter(({ all }) => all.length >= least).sort((a, b) => b.all.length - a.all.length);
}
