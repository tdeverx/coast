// Where someone is: what they opened, over what, and from which picture. No looks in here.
import type { OpensAs } from '../../coastal';
import { pageOf } from '../title/library';
import type { Title } from '../search/brain/library';
import { ways, type Look, type Way } from './ways';

/** What was open when it was pressed, so there is somewhere to go back to and something to go on to. */
export type Step = { key: number; id: string; episode?: string; row: string[]; name: string; from?: HTMLElement };
export type Layer = { key: number; way: Way; as: Look; open: boolean; steps: Step[] };
export type Go = { episode?: string; row?: string[]; name?: string; /** From the page itself, so it takes the place of what is open there. */ afresh?: boolean; as?: OpensAs };

const inPage = (as: Look) => as === 'page' || as === 'side' || as === 'under' || as === 'top';
export const titleOf = (id: string): Title => pageOf(id)!.title;
/** The episode with its season, as everything that plays or shows one wants it. */
export const episodeOf = ({ id, episode }: Pick<Step, 'id' | 'episode'>) => pageOf(id)?.page.seasons?.flatMap((season) => season.episodes.map((one, at) => ({ season, at, episode: one }))).find((one) => one.episode.id === episode);
export const nameOf = (step: Step) => episodeOf(step)?.episode.name ?? titleOf(step.id).name;

export class Going {
  way = $state.raw<Way>(ways[0]!);
  layers = $state.raw<Layer[]>([]);
  readonly up = $derived(this.layers.filter(({ open }) => open));
  readonly top = $derived(this.up.at(-1));
  readonly now = $derived(this.top?.steps.at(-1));
  /** All the way in, across everything that is open. */
  readonly trail = $derived(this.up.flatMap(({ steps }) => steps));
  /** What was pressed last, while the press is on its way. */
  pressed: HTMLElement | undefined;
  #key = 0;

  over = (layer: Layer): layer is Layer & { as: OpensAs } => !inPage(layer.as);
  /** The one in the page that is open in this way. */
  in = (as: Look) => { const layer = this.top; return layer?.as === as ? layer : undefined; };

  /** Finds the picture of what was pressed, before anyone acts on it. */
  press = ({ target }: Event) => {
    const at = target instanceof Element ? target : undefined;
    this.pressed = at?.closest('.card')?.querySelector<HTMLElement>('.picture') ?? at?.closest('header[data-place="card"]')?.querySelector<HTMLElement>('.scene') ?? undefined;
  };
  go = (id: string, { episode, row, name = '', afresh = false, as }: Go = {}) => {
    if (!pageOf(id)) return;
    const { way, top } = this, step: Step = { key: ++this.#key, id, episode, row: row ?? [id], name, from: this.pressed?.isConnected ? this.pressed : undefined };
    this.pressed = undefined;
    if (!top) { this.layers = [...this.layers.filter(this.over), { key: step.key, way, as: as ?? way.as, open: true, steps: [step] }]; return; }
    const last = top.steps.at(-1)!, alike = !!episode && !!last.episode && last.id === id;
    if (alike) return this.#set(top, [...top.steps.slice(0, -1), { ...step, row: last.row, name: last.name, from: last.from }]);
    if (inPage(top.as) || (way.stays && !as)) return this.#set(top, afresh ? [step] : [...top.steps, episode ? { ...step, row: last.row, name: last.name } : step]);
    this.layers = [...this.layers, { key: step.key, way, as: as ?? (episode ? way.episode : undefined) ?? way.as, open: true, steps: [step] }];
  };
  /** The one before or after it, in the row it came from or in its season. */
  step = (by: number) => {
    const { top, now } = this;
    if (!top || !now) return;
    const at = episodeOf(now), all = at ? at.season.episodes.map(({ id }) => id) : now.row, next = all[(all.indexOf(now.episode ?? now.id) + by + all.length) % all.length]!;
    this.#set(top, [...top.steps.slice(0, -1), { ...now, key: ++this.#key, ...(at ? { episode: next } : { id: next, from: undefined }) }]);
  };
  back = () => { const { top } = this; if (!top) return; if (top.steps.length > 1) this.#set(top, top.steps.slice(0, -1)); else this.#set(top, top.steps, false); };
  shut = (layer: Layer) => this.#set(layer, layer.steps, false);
  close = () => { this.layers = this.layers.map((layer) => ({ ...layer, open: false })); };
  gone = (layer: Layer) => { this.layers = this.layers.filter(({ key }) => key !== layer.key); };
  pick = (way: Way) => { if (way.id === this.way.id) return; this.close(); this.way = way; };
  #set(layer: Layer, steps: Step[], open = true) { this.layers = this.layers.map((one) => (one.key === layer.key ? { ...one, steps, open } : one)); }
}
