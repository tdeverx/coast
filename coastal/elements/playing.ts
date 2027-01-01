import type { SkyName } from '../tokens/sky';
import { clock } from './note';

/** What is playing, for anything that shows it. The app plays, this only says what there is to show. */
export type Playing = {
  id: string;
  title: string;
  /** Who made it, or which episode it is. */
  line?: string;
  /** A still, or the cover. It fills what it stands in. */
  art: string;
  /** The same lying down, as large as there is, for the whole screen until a film itself is there. Without it that has `art`. */
  wide?: string;
  /** Something to look at, to listen to or to read. What is heard can be skipped from the smallest player. A book does not run by itself, and where it is counts in pages. */
  kind: 'film' | 'song' | 'book';
  paused?: boolean;
  /** It is on its way: light passes through its name, and the button that plays it is busy. */
  loading?: boolean;
  /** Why it does not play, in a few words that stand in place of its line. Playing then tries again. */
  wrong?: string;
  /** The weather in place of its picture, while it cannot play. */
  sky?: SkyName;
  /** Where it is, in seconds, or on which page. */
  at: number;
  /** How long it is, in seconds, or in pages. */
  length: number;
  /** When it is over if it plays on from here, in the words of the app, like `Over at 23:40`. Where there is no room for it, it is left out. */
  ends?: string;
  /** It is on like television, from one time of day to another, in the words of the app: those stand where the time and what is left do, and it can be held but not gone along. */
  live?: { from: string; to: string };
  /** What a song's two steps go to, when that is no song: `chapter` for a book that is read out. */
  one?: string;
  /** Its parts, in order, and where each begins, in seconds. */
  chapters?: Chapter[];
  /** Stretches of it that can be skipped, in seconds, by the names a Jellyfin server has for them. */
  segments?: Segment[];
  /** What it looks like there, in seconds, for whoever goes along its line. Nothing where there is no picture yet. */
  still?: (seconds: number) => string | undefined;
};
/** How a place in it is said, and what is left of it: a time has a minus, and what is counted is still to go. A page says it the same way. */
export const place = (kind: Playing['kind'], at: number) => (kind === 'book' ? `Page ${Math.max(1, Math.round(at))}` : clock(at));
export const left = ({ kind, at, length }: Pick<Playing, 'kind' | 'at' | 'length'>) => (kind === 'book' ? toGo(length - Math.max(1, Math.round(at)), 'page') : `−${clock(length - at)}`);
export const toGo = (many: number, one = 'one') => (many > 0 ? `${many} to go` : `The last ${one}`);
/** What is at a place on a line: its name, a word about it, how far that is and what is left from there. */
export type Place = { id: string; name: string; line?: string; /** A picture of it. */ art?: string; at: string; rest: string };
/**
 * What a page goes along and nothing plays: a movie someone is in the middle of, a show, a collection, a world, a book, a series of books or comics.
 * It counts in whatever its page does, like minutes, episodes, hours or pages, so the page says what is where.
 */
export type Going = Pick<Playing, 'id' | 'title' | 'at' | 'length' | 'chapters' | 'segments'> & {
  kind: 'page';
  what: (at: number) => Place;
  /** What is on the screen now, when that is not where someone is. The line goes along with it. */
  look?: number;
  /** What it goes along, for its two steps: an episode, so they say Previous episode and Next episode. */
  one?: string;
  /** How far an arrow key goes. */
  step?: number;
};
/** Where it is, or what is somewhere else on it: of what plays, its part there. */
export const placeIn = (on: Playing | Going, at: number): Omit<Place, 'id' | 'name' | 'rest'> & { name?: string } => (on.kind === 'page' ? on.what(at) : { name: partAt(on, at), art: on.still?.(at), at: place(on.kind, at) });
export type Chapter = { at: number; title: string };
/** `type` is one of Jellyfin's: `Intro`, `Recap`, `Preview`, `Commercial` or `Outro`. Others are left alone. */
export type Segment = { type: string; start: number; end: number };

/** A stretch that can be skipped: `name` is what it is, `label` what a press does. `last` when nothing of this one comes after it, so past it is the next one. */
export type Skippable = Segment & { name: string; label: string; last?: true };

const skips: Record<string, string> = { Intro: 'Skip intro', Recap: 'Skip recap', Preview: 'Skip preview', Commercial: 'Skip ads', Outro: 'Skip credits' };
/** How far one press goes in a film, in seconds: back, on, and a page at a time. */
// by hand: what people know from every other player
export const hops = { back: 10, on: 30, page: 60 };
/** Too short to be worth a press, and how near its end counts as the end. by hand: seconds in a film, not on the screen */
const SHORT = 3, NEAR = 2;
/** What can be skipped where it is now, what that is called and what a button for it says. Where it would only end, nothing, unless `on`: something comes after it. */
export function skippable({ at, length, segments = [] }: Pick<Playing, 'at' | 'length' | 'segments'>, on = false): Skippable | undefined {
  const now = segments.findLast(({ type, start, end }) => Object.hasOwn(skips, type) && end - start >= SHORT && at >= start && at < end && (on || end < length - NEAR));
  return now && { ...now, name: names[now.type]!, label: skips[now.type]!, ...(now.end >= length - NEAR && { last: true as const }) };
}

const names: Record<string, string> = { Intro: 'Intro', Recap: 'Recap', Preview: 'Preview', Commercial: 'Ads', Outro: 'Credits' };
type Marked = Pick<Playing, 'length' | 'chapters' | 'segments'>;
const marked = ({ length, segments = [] }: Marked) => segments.filter(({ type, start, end }) => Object.hasOwn(names, type) && end - start >= SHORT && start >= 0 && start < length);
/** What the part at this place is called: the intro and the like by what they are, the rest by its chapter. */
export const partAt = (playing: Marked, seconds: number): string | undefined => {
  const mark = marked(playing).findLast(({ start, end }) => seconds >= start && seconds < end);
  return mark ? names[mark.type] : playing.chapters?.findLast(({ at }) => at <= seconds)?.title;
};
/** More chapters than this say nothing on a line. by hand: about as many as an album or a long film has */
const MANY = 40;
/**
 * From where to where each part of its line goes: cut where a chapter begins, and where an intro and the like begin and end.
 * `least` is the shortest a part may be, in seconds. A shorter one joins what stands beside it, because made longer it would no
 * longer say the time. A chapter gives way before the end of an intro does.
 */
export function partsOf(playing: Marked, least = 0): { from: number; to: number }[] {
  const { length, chapters = [] } = playing, strong = new Set(marked(playing).flatMap(({ start, end }) => [start, end]));
  // Each cut once and in order: some files carry two chapters at the same moment, and a part is told apart by where it starts.
  const cuts = [...new Set([...(chapters.length > MANY ? [] : chapters.map(({ at }) => at)), ...strong])].filter((at) => at > 0 && at < length).sort((one, other) => one - other);
  const from = (i: number) => (i < 0 ? 0 : cuts[i]!), to = (i: number) => (i < cuts.length ? cuts[i]! : length), long = (i: number) => to(i) - from(i - 1);
  while (cuts.length) {
    // `i` is the part that ends at cut `i`, and the last one ends with all of it.
    let short = 0;
    for (let i = 1; i <= cuts.length; i++) if (long(i) < long(short)) short = i;
    if (long(short) >= least) break;
    const before = short - 1, after = short, ends = after === cuts.length;
    const goes = before < 0 ? after : ends ? before : strong.has(cuts[before]!) !== strong.has(cuts[after]!) ? (strong.has(cuts[before]!) ? after : before) : long(before) <= long(after + 1) ? before : after;
    cuts.splice(goes, 1);
  }
  return [0, ...cuts].map((start, i) => ({ from: start, to: to(i) }));
}
