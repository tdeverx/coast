/** One place in a text that counts. `reel` is all that passes there, from what stood there to what comes. A letter that stays is alone on it. */
export type Slot = {
  /** Which letter it is in the text before, and in the next one. A number that gets longer or shorter has a place that is only in one of them. */
  from?: number;
  to?: number;
  reel: string[];
};

const number = /(\d+(?:\.\d+)?)/;
/** by hand: so many digits there are */
const digits = 10;
/** by hand: a place that turns more often than twice only flickers, so it goes past what is left of that */
const most = 2 * digits;

/**
 * Every place of two texts in which only numbers are different, like 38 min and 37 min, or nothing when more than that changed.
 * Each digit goes past those between, the way a counter turns: up for more and down for less.
 */
export function slots(from: string, to: string): Slot[] | undefined {
  const old = from.split(number), next = to.split(number);
  // Every other part is a number, what stands between them has to be the same.
  if (from === to || old.length !== next.length || old.some((part, i) => i % 2 === 0 && part !== next[i])) return;
  const way = falls(from, to) ? -1 : 1;
  const all: Slot[] = [];
  let a = 0, b = 0;
  old.forEach((part, i) => {
    if (i % 2) all.push(...turning(part, next[i]!, way, a, b));
    else [...part].forEach((letter, at) => all.push({ from: a + at, to: b + at, reel: [letter] }));
    a += part.length; b += next[i]!.length;
  });
  return all;
}

/** The first number that is another one is less than before. */
export const falls = (from: string, to: string) => { const old = from.split(number), next = to.split(number), at = old.findIndex((part, i) => i % 2 === 1 && part !== next[i]); return Number(next[at]) < Number(old[at]); };

function turning(from: string, to: string, way: number, a: number, b: number): Slot[] {
  const [whole, part = ''] = from.split('.') as [string, string?], [wholeNext, partNext = ''] = to.split('.') as [string, string?];
  const found: Slot[] = [], long = Math.max(whole.length, wholeNext.length);
  for (let i = 0; i < long; i++) {
    const place = long - 1 - i, at = i - (long - whole.length), then = i - (long - wholeNext.length), size = digits ** place;
    const start = Math.floor(Number(whole) / size), end = Math.floor(Number(wholeNext) / size);
    const [had, has] = [at >= 0, then >= 0];
    // One number going the other way, like the minutes when the hour is full, turns the same way as the rest.
    const along = (end - start) * way >= 0, turns = along ? Math.abs(end - start) : (((end - start) * way) % digits + digits) % digits, steps = turns < most ? turns : digits + (turns % digits);
    const reel = Array.from({ length: steps + 1 }, (_, step) => String((((start + step * way) % digits) + digits) % digits));
    if (!had) reel[0] = '';
    if (!has) reel[reel.length - 1] = '';
    // A place that is new and starts at nothing has a step of its own.
    if (reel.length === 1 && had !== has) reel.splice(0, 1, had ? whole[at]! : '', has ? wholeNext[then]! : '');
    found.push({ from: had ? a + at : undefined, to: has ? b + then : undefined, reel });
  }
  // What comes after the point has its own places, from the point on.
  const more = Math.max(part.length && part.length + 1, partNext.length && partNext.length + 1), had = part && `.${part}`, has = partNext && `.${partNext}`;
  for (let i = 0; i < more; i++) {
    const old = had[i] ?? '', next = has[i] ?? '', both = i > 0 && old && next, steps = both ? (((Number(next) - Number(old)) * way) % digits + digits) % digits : 0;
    found.push({ from: old ? a + whole.length + i : undefined, to: next ? b + wholeNext.length + i : undefined, reel: both ? Array.from({ length: steps + 1 }, (_, step) => String((((Number(old) + step * way) % digits) + digits) % digits)) : old === next ? [old] : [old, next] });
  }
  return found;
}
