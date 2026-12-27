// Which card is out of its row, and how someone wants that. No looks in here.
import { lasts, waits, type GrowsWay } from '../../coastal';
import { from } from '../for-you/media';
import { film, type Title } from '../search/brain/library';

export type Way = { id: GrowsWay; name: string; line: string; good: string; bad: string };
export const ways: Way[] = [
  { id: 'over', name: 'Over the row', line: 'The card grows from where it stands, over the ones beside it. Nothing else on the page moves.',
    good: 'The calmest. The row is exactly where it was when you leave.', bad: 'It covers its neighbours, so going to the next card takes a move out of it first.' },
  { id: 'apart', name: 'Row makes way', line: 'Just as large, and the cards on either side slide apart for it.',
    good: 'No card is ever hidden, and it feels alive.', bad: 'The whole row moves each time you stop somewhere.' },
  { id: 'row', name: 'In the row', line: 'It only gets wide. It stays as high as its row, and the others slide apart.',
    good: 'The smallest step, and nothing lies over the rows above and below.', bad: 'The trailer is about half as large, and words and buttons take up more of it.' },
];
/** How long someone stays on a card first, in ms. All of these are waits the kit has. */
export const patience = [{ name: 'Half a second', ms: waits.holds }, { name: '0.7 seconds', ms: waits.settles }, { name: '2 seconds', ms: lasts.brief * 1000 }];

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

export type Up = { key: number; title: Title; row: string; from: HTMLElement; through?: HTMLElement; way: GrowsWay; open: boolean };
export class Growing {
  way = $state.raw<Way>(ways[0]!);
  after = $state.raw(patience[1]!);
  /** What stands on the trailer steps aside after a while. */
  clears = $state(true);
  sound = $state(false);
  /** The one that is out, and one that is still on its way back. */
  ups = $state.raw<Up[]>([]);
  readonly up = $derived(this.ups.find(({ open }) => open));
  #key = 0;
  grow = (title: Title, row: string, from: HTMLElement, through?: HTMLElement) => {
    if (this.ups.some((one) => one.from === from)) return;
    this.shut();
    this.ups = [...this.ups, { key: ++this.#key, title, row, from, through, way: this.way.id, open: true }];
  };
  shut = () => { if (this.up) this.ups = this.ups.map((one) => (one.open ? { ...one, open: false } : one)); };
  gone = (key: number) => { this.ups = this.ups.filter((one) => one.key !== key); };
  is = (title: Title, row: string) => this.ups.some((one) => one.title.id === title.id && one.row === row);
}
