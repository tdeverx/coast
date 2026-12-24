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
  /** Where it is, in seconds. */
  at: number;
  /** How long it is, in seconds. */
  length: number;
  /** Its parts, in order, and where each begins, in seconds. */
  chapters?: Chapter[];
};
export type Chapter = { at: number; title: string };
