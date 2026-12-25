/** Where everything in a list stands, whether it is there or not. */
export type Laid = {
  keys: string[];
  /** Where each one starts, and last of all where the next one would. Each counts with the gap after it. */
  at: number[];
  index: Map<string, number>;
};
/** From the first to just before the last. */
export type Window = { first: number; last: number };

export function lay(keys: string[], heightOf: (index: number) => number, gap: number): Laid {
  const at = [0], index = new Map<string, number>();
  keys.forEach((key, i) => { index.set(key, i); at.push(at[i]! + heightOf(i) + gap); });
  return { keys, at, index };
}

/** The one that stands at a height. */
export function under({ keys, at }: Laid, height: number): number {
  let low = 0, high = Math.max(0, keys.length - 1);
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (at[middle]! <= height) low = middle; else high = middle - 1;
  }
  return low;
}

/**
 * Which ones to make: what is between `top` and `bottom`, and `reach` more at either side. What was made already stays
 * until it is twice as far away, so going back and forth over an edge makes nothing.
 */
export function around(laid: Laid, top: number, bottom: number, reach: number, was?: Window): Window {
  if (!laid.keys.length) return { first: 0, last: 0 };
  const near = (far: number) => ({ first: under(laid, top - far), last: under(laid, bottom + far) + 1 });
  const wanted = near(reach), most = near(2 * reach);
  if (!was || was.last <= wanted.first || was.first >= wanted.last) return wanted;
  return { first: Math.min(wanted.first, Math.max(was.first, most.first)), last: Math.max(wanted.last, Math.min(was.last, most.last)) };
}

/** How high something is that has not been made yet: like the others of its kind, or else like all others. */
export function guesses() {
  const known = new Map<string, { sum: number; count: number }>(), all = { sum: 0, count: 0 };
  /** After this many it is known well enough, and what is not there yet stops moving about. by hand: an average hardly moves after so many */
  const enough = 24;
  const add = (to: { sum: number; count: number }, height: number) => { if (to.count < enough) { to.sum += height; to.count += 1; } };
  return {
    learn(kind: string, height: number) {
      if (!known.has(kind)) known.set(kind, { sum: 0, count: 0 });
      add(known.get(kind)!, height); add(all, height);
    },
    guess(kind: string, or: number) {
      const { sum, count } = known.get(kind) ?? all;
      return count ? sum / count : or;
    },
    forget() { known.clear(); all.sum = all.count = 0; },
  };
}
