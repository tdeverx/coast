/**
 * The ways a few words can give way to others. `focus`: all of it at once, like everything else in glass. `roll`: only what changed rolls by, up for more and down for less.
 * `count`: past every number on the way. `crisp`: one letter after the other, sharp all the way: each letter is gone before the next one stands there.
 */
export const changingBy = ['focus', 'roll', 'count', 'crisp'] as const;
export type ChangingBy = (typeof changingBy)[number];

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
