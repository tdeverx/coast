// Which card is out of its row. No looks in here.
import { from } from '../for-you/media';
import { film, type Title } from '../search/brain/library';

const files = import.meta.glob('./clips/*.webm', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** A few have none, as in any library. They grow too, and only show their picture. */
const without = new Set(['late-light', 'windfall', 'low-sun']);
const drawn = from(0);
/** A stand-in: its own picture, moving. The bars burnt into it are where the plugin would say they are, and it is half as large as the other clip. */
export const trailerOf = ({ id, wide }: Title) => {
  const picture = drawn.find((one) => one.wide === wide)?.id, src = picture && !without.has(id) ? files[`./clips/${picture}.webm`] : undefined;
  // by hand: 960 px wide, the other one is 1280
  return src ? { src, part: { x: film.x * 0.75, y: film.y * 0.75, width: film.width * 0.75, height: film.height * 0.75 } } : undefined;
};

export type Up = { key: number; title: Title; row: string; from: HTMLElement; through?: HTMLElement; open: boolean };
export class Growing {
  sound = $state(false);
  /** The one that is out, and one that is still on its way back. */
  ups = $state.raw<Up[]>([]);
  readonly up = $derived(this.ups.find(({ open }) => open));
  #key = 0;
  grow = (title: Title, row: string, from: HTMLElement, through?: HTMLElement) => {
    if (this.ups.some((one) => one.from === from)) return;
    this.shut();
    this.ups = [...this.ups, { key: ++this.#key, title, row, from, through, open: true }];
  };
  shut = () => { if (this.up) this.ups = this.ups.map((one) => (one.open ? { ...one, open: false } : one)); };
  gone = (key: number) => { this.ups = this.ups.filter((one) => one.key !== key); };
  is = (title: Title, row: string) => this.ups.some((one) => one.title.id === title.id && one.row === row);
}
