// What someone did with one title, as plain numbers. What those are called and how they are drawn is for whoever shows them. What is not known is not there.
/** Someone who shares it with whoever looks. */
export type Someone = { id: string; name: string; art?: string };
/** One time someone went through it. Without `who` it is you. `open`: they are still in it. */
export type Time = { who?: string; from?: string; to?: string; open?: boolean; stars?: number };
export type Stats = {
  kind: 'movie' | 'show' | 'album' | 'book' | 'comic' | 'game';
  /** Everyone named below. */
  people: Someone[];
  /** In which years, and how often in each: times for a movie, episodes, plays, issues, or days with a game. */
  years: { year: number; times: number }[];
  times: Time[];
  /** How much of all of its sort this was: minutes, plays or pages. */
  share?: { mine: number; all: number };
  /** The stars you gave each of its episodes. */
  stars?: Record<string, number>;
  /** How far each friend is: in which part, and how much of that, from 0 to 1. */
  on?: { who: string; in: string; far: number }[];
  /** How many minutes you were in each issue. */
  spent?: Record<string, number>;
  /** What you put on right after it, most often first. */
  after?: { id: string; name: string; art?: string; times: number }[];
  /** How often or how many minutes each, most first. Without `who` it is you. */
  most?: { who?: string; much: number }[];
};
