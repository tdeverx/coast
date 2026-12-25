import type { SkyName } from '../tokens/sky';

/** What is playing, for anything that shows it. The app plays, this only says what there is to show. */
export type Playing = {
  id: string;
  title: string;
  /** Who made it, or which episode it is. */
  line?: string;
  /** A still, or the cover. It fills what it stands in. */
  art: string;
  /** Something to look at, or something to listen to. What is heard can be skipped from the smallest player. */
  kind: 'film' | 'song';
  paused?: boolean;
  /** It is on its way: light passes through its name, and the button that plays it is busy. */
  loading?: boolean;
  /** Why it does not play, in a few words that stand in place of its line. Playing then tries again. */
  wrong?: string;
  /** The weather in place of its picture, while it cannot play. */
  sky?: SkyName;
  /** Where it is, in seconds. */
  at: number;
  /** How long it is, in seconds. */
  length: number;
  /** Its parts, in order, and where each begins, in seconds. */
  chapters?: Chapter[];
  /** What it looks like there, in seconds, for whoever goes along its line. Nothing where there is no picture yet. */
  still?: (seconds: number) => string | undefined;
};
export type Chapter = { at: number; title: string };
