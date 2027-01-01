// The pictures there are to pick from. Some have a name and what they are from, so looking for either finds them. Others have what can be seen in them. The rest only have a number.
import { avatarPacks, pickable } from '#lib/auth/home-profile.js';
import { named, seen } from './picture-names';

export type Picture = { id: string; /** Its number in its pack. */ at: number; name: string; from: string; art: string };
/** Every one there is, the few nobody can pick too: someone may still have one. */
const whole = avatarPacks.map(({ value, label, artwork }) => {
  const called = { ...seen[value], ...named[value] };
  const pictures: Picture[] = artwork.map(({ image }, at) => { const [name, from] = called[at + 1] ?? []; return { id: `${value}-${at + 1}`, at: at + 1, name: name ?? `${label} ${at + 1}`, from: from ?? label, art: image }; });
  return { id: value, name: label, pictures };
});
export const packs = whole.map(({ id, name, pictures }) => { const there = pictures.filter(({ name, art }) => pickable({ name, image: art })); return { id, name, many: there.length, pictures: there }; });
/** Which picture someone has on, if it is one of these. */
export const wornOne = (art?: string) => whole.flatMap(({ pictures }) => pictures).find((one) => one.art === art);
export const pictures = packs.flatMap(({ pictures }) => pictures);
const listed = (lists: (typeof named)[]) => packs.flatMap(({ id, pictures }) => pictures.filter(({ at }) => lists.some((list) => list[id]?.[at])));
/** What there is before anyone looks for something. Nothing from Steam, where every picture moves and is big. */
const known = listed([named]).filter(({ id }) => !id.startsWith('Steam-'));
/** As people type it: no accents, and no mark where a keyboard has another one. */
const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’·.!-]/g, '');
const findable = listed([named, seen]).map((picture) => ({ picture, text: plain(`${picture.name} ${picture.from}`) }));
/** Finds a picture by who is in it, what it is from or what can be seen in it. */
export const find = (words: string) => { const all = plain(words).split(/\s+/).filter(Boolean); return all.length ? findable.filter(({ text }) => all.every((word) => text.includes(word))).map(({ picture }) => picture) : known; };
/** The same pictures, a row for each title they are from, and the one with most of them first. `least` leaves out the smaller ones. */
export function setsOf(all: Picture[], least = 1) {
  const sets = new Map<string, Picture[]>();
  for (const one of all) sets.set(one.from, [...(sets.get(one.from) ?? []), one]);
  return [...sets].map(([title, all]) => ({ title, all })).filter(({ all }) => all.length >= least).sort((a, b) => b.all.length - a.all.length);
}
