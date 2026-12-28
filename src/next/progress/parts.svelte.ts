// What the progress row and the page behind it share for one visit: which part someone is on, which parts have anything in them, and what of it shows. No looks in here.
import { kinds, type Of, type Setting } from '../narrow';
import { keptOn } from '../narrows.svelte';
import type { Filter, View } from './views';

class Parts {
  view = $state<View>('continue');
  /** Those with something in them. Not known until the server said so. */
  filled = $state.raw<View[]>();
  /** What someone had watched, kept and liked when that was asked. */
  counted = '';
  constructor(readonly who: string) {}
  count(filled: View[], now: string) { this.filled = filled; this.counted = now; }
}
let last: Parts | undefined;
export const partsFor = (who: string) => (last?.who === who ? last : (last = new Parts(who)));

/** What someone set on For You holds for the page behind its row too, and the other way round. */
export const watching = (who: string) => keptOn<{ kind: Of; here: '' | 'here' }>('for-you', who, { kind: '', here: '' });
type Watching = ReturnType<typeof watching>;
export const filterOf = ({ said: { kind, here } }: Watching): Filter => ({ type: kind === 'movie' ? 'film' : kind === 'show' ? 'series' : 'all', here: here === 'here' });
export const settingsOf = ({ said, set }: Watching): Setting[] => [
  { key: 'kind', label: 'Kind', icon: 'film', value: said.kind, choices: kinds, set: set('kind') },
  { key: 'here', label: 'Ready to play', icon: 'play', value: said.here, choices: [{ value: '', label: 'All of it' }, { value: 'here', label: 'Only what can play now' }], set: set('here') },
];
