// The sleep timer without anything that plays: what someone can choose, and when that is over. No looks in here.
import type { Playing } from 'coastal';
import { long } from '../card/badges';

/** by hand: minutes, as people know them from every other player */
export const naps = [15, 30, 45, 60].map((minutes) => ({ minutes, label: long(minutes) }));
/** At a time, or at the end of what plays then. `minutes` is what was chosen, for its tick. */
export type Rest = { at: number; minutes: number } | 'end';

/** What ends, for a choice that says so: `End of chapter`. Nothing for a book without any, which stops at its end by itself. */
export function endOf({ kind, one, chapters }: Pick<Playing, 'kind' | 'one' | 'chapters'>, episode = false): string | undefined {
  if (kind === 'book' || (one && !chapters)) return;
  return `End of ${one ?? (kind === 'song' ? 'song' : episode ? 'episode' : 'movie')}`;
}
/** Seconds left until that end. */
export function leftIn({ at, length, one, chapters }: Pick<Playing, 'at' | 'length' | 'one' | 'chapters'>): number {
  const next = one ? chapters?.find((chapter) => chapter.at > at)?.at : undefined;
  return Math.max(0, (next ?? length) - at);
}
/** by hand: seconds between two looks at where a book is. More than this is somebody who went elsewhere in it */
const LOOKS = 3;
/** It has come to the next chapter by itself, and that is where it begins. Someone who goes there themselves wants to hear it. */
export function came(before: number, now: number, chapters: Playing['chapters'] = []): number | undefined {
  return now > before && now - before < LOOKS ? chapters.find(({ at }) => at > before && at <= now)?.at : undefined;
}
