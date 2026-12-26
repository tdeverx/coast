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
  /** Its parts, in order, and where each begins, in seconds. */
  chapters?: Chapter[];
  /** Stretches of it that can be skipped, in seconds, by the names a Jellyfin server has for them. */
  segments?: Segment[];
  /** What it looks like there, in seconds, for whoever goes along its line. Nothing where there is no picture yet. */
  still?: (seconds: number) => string | undefined;
};
/** How a place in it is said, and what is left of it. */
export const place = (kind: Playing['kind'], at: number) => (kind === 'book' ? `Page ${Math.max(1, Math.round(at))}` : clock(at));
export const left = ({ kind, at, length }: Pick<Playing, 'kind' | 'at' | 'length'>) => (kind === 'book' ? `of ${length}` : `−${clock(length - at)}`);
export type Chapter = { at: number; title: string };
/** `type` is one of Jellyfin's: `Intro`, `Recap`, `Preview`, `Commercial` or `Outro`. Others are left alone. */
export type Segment = { type: string; start: number; end: number };

const skips: Record<string, string> = { Intro: 'Skip intro', Recap: 'Skip recap', Preview: 'Skip preview', Commercial: 'Skip ads', Outro: 'Skip credits' };
/** How far one press goes in a film, in seconds: back, on, and a page at a time. */
// by hand: what people know from every other player
export const hops = { back: 10, on: 30, page: 60 };
/** Too short to be worth a press, and how near its end counts as the end. by hand: seconds in a film, not on the screen */
const SHORT = 3, NEAR = 2;
/** What can be skipped where it is now, and what a button for that says. Nothing where it would only end: what comes next is offered in its own way. */
export function skippable({ at, length, segments = [] }: Pick<Playing, 'at' | 'length' | 'segments'>): (Segment & { label: string }) | undefined {
  const now = segments.findLast(({ type, start, end }) => Object.hasOwn(skips, type) && end - start >= SHORT && at >= start && at < end && end < length - NEAR);
  return now && { ...now, label: skips[now.type]! };
}
