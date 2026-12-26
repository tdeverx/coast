/**
 * The ways a few words can give way to others. `mix`: a number rolls, what stays the same stays, and the rest comes into focus.
 * `focus`: all of it at once, like everything else in glass. `roll`: only what changed rolls by, up for more and down for less.
 * `letters`: one letter after the other. `crisp`: the same, sharp all the way: each letter is gone before the next one stands there. `keep`: letters both have go to their new place. `slide`: the whole line moves on. `count`: past every number on the way.
 * `wipe`: from left to right, along a soft edge.
 */
export const wordsBy = ['mix', 'focus', 'roll', 'letters', 'crisp', 'keep', 'slide', 'count', 'wipe'] as const;
export type WordsBy = (typeof wordsBy)[number];

/** Which letters stay: pairs of where one stands now and where it goes. */
export type Stays = (readonly [from: number, to: number])[];

/** What two texts begin and end with alike. */
export function ends(from: string, to: string): Stays {
  const least = Math.min(from.length, to.length);
  let first = 0, last = 0;
  while (first < least && from[first] === to[first]) first++;
  while (last < least - first && from[from.length - 1 - last] === to[to.length - 1 - last]) last++;
  return [...Array.from({ length: first }, (_, i) => [i, i] as const), ...Array.from({ length: last }, (_, i) => [from.length - last + i, to.length - last + i] as const)];
}

/** The most letters both have in the same order. A space alone is nothing to hold on to. */
export function shared(from: string, to: string): Stays {
  const most = Array.from({ length: from.length + 1 }, () => new Array<number>(to.length + 1).fill(0));
  for (let i = from.length - 1; i >= 0; i--) for (let j = to.length - 1; j >= 0; j--) most[i]![j] = from[i] === to[j] ? most[i + 1]![j + 1]! + 1 : Math.max(most[i + 1]![j]!, most[i]![j + 1]!);
  const found: [number, number][] = [];
  for (let i = 0, j = 0; i < from.length && j < to.length;) {
    if (from[i] === to[j]) found.push([i++, j++]);
    else if (most[i + 1]![j]! >= most[i]![j + 1]!) i++;
    else j++;
  }
  return found.filter(([at]) => from[at] !== ' ');
}

const number = /\d+(?:\.\d+)?/;
/** The first number in each that is another one, or nothing when there is none in one of them. */
function numbers(from: string, to: string): [number, number] | undefined {
  const all = (text: string) => (text.match(new RegExp(number, 'g')) ?? []).map(Number), before = all(from), after = all(to);
  const i = before.findIndex((one, at) => after[at] !== undefined && after[at] !== one);
  return i < 0 ? undefined : [before[i]!, after[i]!];
}
/** Less than before, so it goes the other way. */
export const falls = (from: string, to: string) => { const both = numbers(from, to); return !!both && both[1] < both[0]; };

/** What to say on the way from one to the other, when only one number is different. Otherwise nothing, and there is nothing to count. */
export function counting(from: string, to: string): ((share: number) => string) | undefined {
  const [before, after] = [number.exec(from), number.exec(to)];
  if (!before || !after) return;
  const rest = to.slice(after.index + after[0].length), start = to.slice(0, after.index);
  if (from.slice(0, before.index) !== start || from.slice(before.index + before[0].length) !== rest) return;
  const parts = Math.max(...[before[0], after[0]].map((one) => one.split('.')[1]?.length ?? 0)), [a, b] = [Number(before[0]), Number(after[0])];
  return (share) => (share >= 1 ? to : `${start}${(a + (b - a) * Math.max(0, share)).toFixed(parts)}${rest}`);
}
