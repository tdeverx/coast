// Which badge stands where, for every kind of card. Every page with cards reads the same one, so a change shows everywhere at once.
import { corners, moved, type Corner, type Corners } from '../../coastal';
import { standard, type Kind } from './badges';

const same = (one: Corners, other: Corners) => corners.every((corner) => (one[corner] ?? []).join() === (other[corner] ?? []).join());

export class Places {
  /** Kept for as long as the page is open. In Coast this is a preference, `cardLayouts`. */
  now = $state.raw<Record<Kind, Corners>>(standard);
  set = (kind: Kind, corner: Corner, ids: string[]) => { this.now = { ...this.now, [kind]: moved(this.now[kind], corner, ids) }; };
  back = (kind: Kind) => { this.now = { ...this.now, [kind]: standard[kind] }; };
  changed = (kind: Kind) => !same(this.now[kind], standard[kind]);
}
export const places = new Places();
