// What the progress row keeps for one visit: which part someone is on, and which parts have anything in them. No looks in here.
import { alone, type Type, type View } from './views';

export class Parts {
  view = $state<View>('continue');
  /** Those with something in them. Not known until the server said so. */
  filled = $state.raw<View[]>();
  /** What someone had watched, kept and liked when that was asked. */
  counted = '';
  count(filled: View[], now: string) { this.filled = filled; this.counted = now; }
}
let last = { who: '', all: new Map<string, Parts>() };
/** What is watched is one, and each other type is on a part of its own. */
export function partsFor(who: string, type: Type): Parts {
  if (last.who !== who) last = { who, all: new Map() };
  const of = alone(type) ? type : 'all', had = last.all.get(of) ?? new Parts();
  last.all.set(of, had);
  return had;
}
