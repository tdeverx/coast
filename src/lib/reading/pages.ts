// What the page of a book or a comic knows besides itself: the series it is in, in the order to read it.
import type { MediaCardPresentation } from '#lib/ui/types.js';
export type Issue = { id: string; card: MediaCardPresentation; number?: string; year?: number; story?: string; pages?: number };
/** `issues`: all that Coast knows of, also those someone does not have. */
export type RunAnswer = { run?: { name: string; issues: Issue[] }; /** Others by the same maker, then what is most like it. */ more: MediaCardPresentation[] };

type Placed = { number?: string | null; position?: string | null; year?: number | null; name: string; id: string };
/** `10` comes after `9`, `1.5` between `1` and `2`, and what has no number after those that do. */
export function inOrder<One extends Placed>(all: One[]): One[] {
  const at = ({ number, position }: Placed) => { const said = Number.parseFloat(number || position || ''); return Number.isFinite(said) ? said : Infinity; };
  return [...all].sort((one, other) => { const a = at(one), b = at(other); return (a === b ? 0 : a - b) || (one.year ?? Infinity) - (other.year ?? Infinity) || one.name.localeCompare(other.name) || one.id.localeCompare(other.id); });
}
