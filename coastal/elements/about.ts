// What stands in an `About`, and how its squares fill their rows.
import type { Snippet } from 'svelte';
import type { IconName } from './Icon.svelte';

/** One thing that is always true of it, in a square of its own. */
export type FactContent = {
  icon: IconName;
  /** What it is, like "Released". */
  label: string;
  /** What it is for this one. */
  value?: string;
  /** Leads to all there is with the same. */
  href?: string;
  /** That is outside the app. */
  away?: boolean;
  onclick?: () => void;
  /** A control in place of the value, like a `Rating`. It takes the room of two. */
  control?: Snippet;
};
/** A part of a sentence. What is only a string holds the names together and steps back, a name is bright and may lead somewhere. */
export type SaidPart = string | { text: string; href?: string; onclick?: () => void };

/** by hand: longer words than these do not fit in a square as large as a title */
const BIG = { word: 8, all: 18 };
export const isBig = (value: string) => value.length <= BIG.all && value.split(/[\s-]/).every((word) => word.length <= BIG.word);
/** by hand: more than three lines of a square */
const MUCH = 36;
/** It needs the room of two. */
export const isBroad = ({ control, value = '' }: Pick<FactContent, 'control' | 'value'>) => !!control || value.length > MUCH;

/** by hand: three rows are as high as a story beside them, and without a picture the story is wider, so there are two. Never wider than leaves room for the words */
const rows = { pictured: { high: 3, most: 4 }, plain: { high: 2, most: 5 } };
/** How many stand beside each other next to the words: as few as fit in those rows, and one more where that leaves less to fill. */
export function acrossOf(broad: readonly boolean[], pictured: boolean): number {
  const { high, most } = pictured ? rows.pictured : rows.plain, cells = broad.reduce((sum, is) => sum + (is ? 2 : 1), 0);
  const least = Math.min(most, Math.max(broad.some(Boolean) ? 2 : 1, Math.ceil(cells / high))), left = (across: number) => (across - (cells % across)) % across;
  return least < most && cells > high && left(least + 1) < left(least) ? least + 1 : least;
}
/** How many columns each of them takes, so that every row is full: what is left of a row goes to the last ones in it. One never has a row to itself if the row before can spare one. */
export function spansOf(broad: readonly boolean[], across: number): number[] {
  const rows: number[][] = [];
  let free = 0;
  for (const is of broad) {
    const needs = Math.min(across, is ? 2 : 1);
    if (needs > free) { rows.push([]); free = across; }
    rows.at(-1)!.push(needs);
    free -= needs;
  }
  const last = rows.at(-1), before = rows.at(-2);
  if (last?.length === 1 && before && before.length > 2) last.unshift(before.pop()!);
  return rows.flatMap((row, at) => {
    const left = across - row.reduce((sum, one) => sum + one, 0);
    // In the last row it goes to the first, so two rows that are not full do not look alike.
    return row.map((one, i) => { const from = at === rows.length - 1 && at ? i : row.length - 1 - i; return one + Math.floor(left / row.length) + Number(from < left % row.length); });
  });
}
