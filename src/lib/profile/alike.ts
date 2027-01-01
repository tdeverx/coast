// What two friends make of the same titles: how far apart their stars are, and which themes each likes more. Only numbers and their order, no looks and no database.
import { pageTopic } from '#lib/topics.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** What both gave a title. `words`: what each wrote about it, as far as the reader may see that. */
export type Both<T = ShelfItem> = { item: T; you: number; them: number; words: { you?: string; them?: string } };
/** One or both of them gave it stars. */
export type Either<T = ShelfItem> = { item: T; you: number | null; them: number | null };
export type Alike<T = ShelfItem> = {
  friend: { id: string; username: string; name: string; avatar: string | null };
  /** How many titles both gave stars. */
  shared: number;
  /** From the same stars to the farthest apart. The first in each is the one there is most to say about. */
  apart: { apart: number; titles: Both<T>[] }[];
  /** From what both like as much to what only one does. */
  themes: { name: string; you: number; them: number; titles: Either<T>[] }[];
  /** What neither has seen, by whoever would like it least. */
  tonight?: { item: T; you: number; them: number; /** The friend shares what they have seen, so it is known to be new to them. */ fresh: boolean };
};

type Stars = { id: string; you: number | null; them: number | null };
/** by hand: as many as a row of cards takes, as many themes as are on the screen at once, and how many of a theme each has to know for it to say something */
const ROW = 20, THEMES = 10, KNOWN = 2;

/** Close distances are one place on the line, so there are never more than a handful. */
export const placeOf = (apart: number) => (apart >= 3.5 ? 3.5 : apart >= 2 ? Math.round(apart * 2) / 2 : apart >= 1 ? 1 : apart > 0 ? 0.5 : 0);

/** `said`: what was written about a title. What the friend wrote counts before what you did. */
export function apartOf(stars: Stars[], said: Map<string, Both['words']>) {
  const both = stars.flatMap(({ id, you, them }) => (you === null || them === null ? [] : [{ id, you, them, apart: Math.abs(you - them), words: said.get(id) ?? {} }]));
  const worth = ({ words }: (typeof both)[number]) => (words.them ? 2 : 0) + (words.you ? 1 : 0);
  return [...Map.groupBy(both, ({ apart }) => placeOf(apart))].sort(([a], [b]) => a - b).map(([apart, all]) => ({
    apart, titles: all.sort((a, b) => worth(b) - worth(a) || a.apart - b.apart || b.you + b.them - a.you - a.them || a.id.localeCompare(b.id)).slice(0, ROW),
  }));
}

const mean = (all: (number | null)[]) => { const given = all.filter((one) => one !== null); return given.length < KNOWN ? undefined : given.reduce((sum, one) => sum + one, 0) / given.length; };

/** `about`: what each title is about, by name. What it is about comes before which kind it is, and of two that hold the same titles one is enough. */
export function themesOf(stars: Stars[], about: Map<string, string[]>) {
  const held = new Map<string, Stars[]>();
  for (const one of stars) for (const name of about.get(one.id) ?? []) { const all = held.get(name); if (all) all.push(one); else held.set(name, [one]); }
  const theme = (name: string) => !!pageTopic(name)?.trait.startsWith('tag:'), seen = new Set<string>();
  return [...held].flatMap(([name, all]) => { const you = mean(all.map((one) => one.you)), them = mean(all.map((one) => one.them)); return you === undefined || them === undefined ? [] : [{ name, you, them, all }]; })
    .sort((a, b) => Number(theme(b.name)) - Number(theme(a.name)) || b.all.length - a.all.length || a.name.localeCompare(b.name))
    .filter(({ all }) => { const same = all.map(({ id }) => id).sort().join(); return !seen.has(same) && !!seen.add(same); })
    .slice(0, THEMES)
    .map(({ all, ...one }) => ({ ...one, titles: all.toSorted((a, b) => (b.you ?? 0) + (b.them ?? 0) - (a.you ?? 0) - (a.them ?? 0) || a.id.localeCompare(b.id)).slice(0, ROW) }))
    .sort((a, b) => Math.abs(a.you - a.them) - Math.abs(b.you - b.them) || b.you + b.them - a.you - a.them || a.name.localeCompare(b.name));
}
