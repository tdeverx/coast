// What the progress row and the page behind it share for one visit: which part someone is on, which parts have anything in them, and what of it shows. No looks in here.
import { kinds, type Any, type Choice, type Setting } from '../narrow';
import { keptOn } from '../narrows.svelte';
import { alone, type Filter, type Type, type View } from './views';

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

/** What someone set on For You holds for the page behind its row too, and the other way round. */
export const watching = (who: string) => keptOn<{ kind: Any; here: '' | 'here' }>('for-you', who, { kind: '', here: '' });
type Watching = ReturnType<typeof watching>;
export const filterOf = ({ said: { kind, here } }: Watching): Filter => ({ type: kind === 'movie' ? 'film' : kind === 'show' ? 'series' : 'all', here: here === 'here' });
/** `all`: every kind the page has. One it has not, like music on the page of this row, counts as nothing set there. */
export const settingsOf = ({ said, set }: Watching, all: readonly Choice<Any>[] = kinds): Setting[] => [
  { key: 'kind', label: 'Kind', icon: 'film', value: all.some(({ value }) => value === said.kind) ? said.kind : '', choices: all, set: set('kind') },
  { key: 'here', label: 'Ready to play', icon: 'play', value: said.here, choices: [{ value: '', label: 'All of it' }, { value: 'here', label: 'Only what can play now' }], set: set('here') },
];
