// What the pages for all movies or shows and for what was kept know of each title. Its card is asked for once it is about to be seen.

/** `0`: never played, `1`: begun or given up, `2`: seen. Music is never behind you: that is `2` once you heard any of it. */
export type Seen = 0 | 1 | 2;
/** What someone did with it, besides giving it stars. */
export type Kept = 'liked' | 'later' | 'listed';
export type ShelfTitle = {
  id: string; name: string; year?: number;
  /** Of a show: of one episode. */
  minutes?: number;
  /** When it came into the library. */
  added: string;
  stars?: number; seen: Seen;
  /** Put away for now, or for good. */
  rest?: 'paused' | 'dropped';
  kept?: Kept[];
  /** Places in `servers` of the answer. */
  on?: number[];
  /** Whether it can be played, where not all of them can. */
  here?: boolean;
  /** They began or kept it, but it is not in their Collection, so it only shows where they ask for just that. */
  out?: boolean;
  /** Places in `genres` of the answer. */
  genres: number[];
};
/** From A to Z. */
export type ShelfAnswer = { titles: ShelfTitle[]; genres: string[]; /** The servers they are on, where that is more than one. */ servers?: { id: string; name: string }[] };

/** How far someone is in one of them. */
export type WhereTitle = {
  id: string;
  /** When they last watched, read or played it. */
  last?: string;
  /** How many minutes are left of what they are in. */
  left?: number;
  /** What they are in the middle of: an episode of it, or the title itself. */
  at?: string;
  /** What comes next, the same way. */
  next?: string;
};
export type WhereAnswer = { titles: WhereTitle[] };

export type LaterTitle = {
  id: string; name: string; kind: 'movie' | 'show'; minutes?: number;
  /** It can be played. */
  here: boolean;
  /** Not out yet, and on which day it will be if anyone knows. */
  soon: boolean; on?: string;
  /** You asked for it, and how far that is. */
  asked?: 'pending' | 'approved' | 'processing' | 'available';
};
export type LaterAnswer = { titles: LaterTitle[] };

const named = (name: string) => name.replace(/^(?:The|A|An) (?=\S)/i, '').replace(/^[^\p{L}\p{N}]+/u, '');
const near = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }), exact = new Intl.Collator('en');
/** From A to Z, by what each is found by: without the article in front. A library can have very many songs, so that is looked at once for each. */
export const inOrder = <One extends { name: string }>(all: readonly One[]): One[] => all.map((one) => ({ one, as: named(one.name) })).sort((a, b) => near.compare(a.as, b.as) || exact.compare(a.one.name, b.one.name)).map(({ one }) => one);
const firstOf = (text: string) => { const first = text.normalize('NFD').charAt(0).toUpperCase(); return /\p{L}/u.test(first) ? first : '#'; };
/** The letter it stands under. Everything that begins with something else stands under one sign. */
export const letterOf = ({ name }: { name: string }) => firstOf(named(name));
/** The same for someone. A name has no article in front: An is a name too. */
export const initialOf = (name: string) => firstOf(name.replace(/^[^\p{L}\p{N}]+/u, ''));
export const byName = (a: { name: string }, b: { name: string }) => near.compare(a.name, b.name) || exact.compare(a.name, b.name);

/** Who shows of everyone in what someone can play, and how they are put in groups. */
export const crowds = { who: ['', 'cast', 'crew'], of: ['', 'movie', 'show'], order: ['most', 'title', 'last'] } as const;
export type Crowded = { [Key in keyof typeof crowds]: (typeof crowds)[Key][number] };
/** by hand: how many of them come at once */
export const CROWD = 60;
export type CrowdAnswer = {
  /** `key`: how many titles they are in, their letter, or the month someone last saw them, like 2026-12. Empty for never. */
  groups: { key: string; many: number }[];
  /** `CROWD` of them, from the one that was asked for on, in the order of the groups. */
  people: { id: number; name: string; art?: string }[];
};
