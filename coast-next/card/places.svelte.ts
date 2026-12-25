// How someone wants their cards, for every kind: the shape, the name under it, and which badge stands where. Every page with cards reads the same one, so a change shows everywhere at once.
import { corners, moved, type Corner, type Corners } from '../../coastal';
import { standard, type Kind } from './badges';

const same = (one: Corners, other: Corners) => corners.every((corner) => (one[corner] ?? []).join() === (other[corner] ?? []).join());

export type Shape = 'poster' | 'wide' | 'square' | 'circle';
/** The first is what it is until someone picks another. */
export const shapes: Record<Kind, Shape[]> = { film: ['poster', 'wide'], series: ['poster', 'wide'], episode: ['wide', 'poster'], album: ['square', 'circle'] };
/** What is not set goes by the row it stands in. */
export type Look = { shape?: Shape; caption?: boolean };

export class Places {
  /** Kept for as long as the page is open. In Coast this is a preference, `cardLayouts`. */
  now = $state.raw<Record<Kind, Corners>>(standard);
  looks = $state.raw<Partial<Record<Kind, Look>>>({});
  set = (kind: Kind, corner: Corner, ids: string[]) => { this.now = { ...this.now, [kind]: moved(this.now[kind], corner, ids) }; };
  shape = (kind: Kind) => this.looks[kind]?.shape ?? shapes[kind][0]!;
  /** A poster says its name itself, the other shapes mostly do not. */
  caption = (kind: Kind, asked = false) => this.looks[kind]?.caption ?? (asked || this.shape(kind) !== 'poster');
  look = (kind: Kind, part: Look) => { this.looks = { ...this.looks, [kind]: { ...this.looks[kind], ...part } }; };
  back = (kind: Kind) => { this.now = { ...this.now, [kind]: standard[kind] }; this.looks = { ...this.looks, [kind]: {} }; };
  changed = (kind: Kind) => !same(this.now[kind], standard[kind]) || Object.values(this.looks[kind] ?? {}).some((one) => one !== undefined);
}
export const places = new Places();
