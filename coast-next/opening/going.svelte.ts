// Where someone is: what they opened, over what, and from which picture. No looks in here.
import { tick } from 'svelte';
import type { OpensAs } from '../../coastal';
import { pageOf } from '../title/library';
import type { Title } from '../search/brain/library';
import { ways, type Look, type Way } from './ways';

/** What was open when it was pressed, so there is somewhere to go back to and something to go on to. */
export type Step = { key: number; id: string; episode?: string; row: string[]; name: string; from?: HTMLElement };
export type Layer = { key: number; way: Way; as: Look; open: boolean; steps: Step[] };
export type Go = { episode?: string; row?: string[]; name?: string; /** From the page itself, so it takes the place of what is open there. */ afresh?: boolean; /** Its card can open up where it is. */ widens?: boolean; as?: Look };
/** How far in someone is. */
export type Depth = 'home' | 'title' | 'episode';

const inPage = (as?: Look) => !!as && ['page', 'side', 'under', 'top', 'row'].includes(as);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const seen = (node: Element) => node.checkVisibility({ visibilityProperty: true }) && !node.closest('[inert]');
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
  /** What was open last, so that another way shows the same. */
  last = $state.raw<Omit<Step, 'key' | 'from'>>();
  /** What another way is on its way to show, so going through them fast forgets nothing. */
  #want = $state.raw<{ depth: Depth; last?: Omit<Step, 'key' | 'from'> }>();
  /** How far in, or how far in it will be once that is there. */
  readonly shows = $derived.by<Depth>(() => this.#want?.depth ?? this.depth);
  readonly depth = $derived<Depth>(!this.now ? 'home' : this.now.episode ? 'episode' : 'title');
  /** What was open last has episodes to go on to. */
  readonly deep = $derived(!!this.last && !!pageOf(this.last.id)?.page.seasons?.length);
  /** Plays what was pressed, for a way that starts with that. */
  onplay?: (step: Step) => void;
  /** Stops what a press started, when someone goes on to another way. */
  onstop?: () => void;
  /** How far down the home page was. */
  #home = 0;
  /** The last time someone asked to see it. Whatever was still on its way for the one before stops. */
  #turn = 0;

  /** The card that is open in its row: of a title on the home page, or of an episode. */
  wide = (episode: boolean) => this.up.findLast(({ as, steps }) => as === 'row' && !!steps.at(-1)!.episode === episode)?.steps.at(-1);

  over = (layer: Layer): layer is Layer & { as: OpensAs } => !inPage(layer.as);
  /** The one in the page that is open in this way. */
  in = (as: Look) => { const layer = this.top; return layer?.as === as ? layer : undefined; };

  /** Finds the picture of what was pressed, before anyone acts on it. */
  press = ({ target }: Event) => {
    const at = target instanceof Element ? target : undefined;
    this.pressed = at?.closest('.card')?.querySelector<HTMLElement>('.picture') ?? undefined;
  };
  go = (id: string, { episode, row, name = '', afresh = false, widens = false, as }: Go = {}) => {
    if (!pageOf(id)) return;
    const { way, top } = this, step: Step = { key: ++this.#key, id, episode, row: row ?? [id], name, from: this.pressed?.isConnected ? this.pressed : undefined };
    this.pressed = undefined;
    this.last = { id, episode, row: episode ? (this.last?.row ?? [id]) : step.row, name: episode ? (this.last?.name ?? '') : name };
    if (way.plays && !as) this.onplay?.(step);
    let look = as ?? (episode ? way.episode : undefined) ?? way.as;
    if (look === 'row' && !widens) look = 'grow';
    const over = (as: Look) => { this.layers = [...this.layers, { key: step.key, way, as, open: true, steps: [step] }]; };
    if (!top) { this.#home = scrollY; this.layers = this.layers.filter(this.over); return over(look); }
    const last = top.steps.at(-1)!, alike = !!episode && !!last.episode && last.id === id;
    // Pressed once more, what is wide becomes a page.
    if (top.as === 'row' && (last.episode ?? last.id) === (episode ?? id)) return over('grow');
    if (top.as === 'row' && !episode) return look === 'row' ? this.#set(top, [step]) : over(look);
    if (alike) return this.#set(top, [...top.steps.slice(0, -1), { ...step, row: last.row, name: last.name, from: last.from }]);
    if ((inPage(top.as) && !(episode && way.episode)) || (way.stays && !as)) return this.#set(top, afresh ? [step] : [...top.steps, episode ? { ...step, row: last.row, name: last.name } : step]);
    over(look);
  };
  /** The one before or after it, in the row it came from or in its season. */
  step = (by: number) => {
    const { top, now } = this;
    if (!top || !now) return;
    const at = episodeOf(now), all = at ? at.season.episodes.map(({ id }) => id) : now.row, next = all[(all.indexOf(now.episode ?? now.id) + by + all.length) % all.length]!;
    this.#set(top, [...top.steps.slice(0, -1), { ...now, key: ++this.#key, ...(at ? { episode: next } : { id: next, from: undefined }) }]);
  };
  /** For a `reel`: another one came to rest, which is no step further in. */
  reach = (layer: Layer, at: number) => { const { row, name } = layer.steps[0]!, id = row[at]; if (id && id !== layer.steps[0]!.id) { this.last = { id, row, name }; this.#set(layer, [{ ...layer.steps[0]!, id, from: undefined }]); } };
  back = () => { const { top } = this; if (!top) return; if (top.steps.length > 1) this.#set(top, top.steps.slice(0, -1)); else this.#set(top, top.steps, false); };
  shut = (layer: Layer) => this.#set(layer, layer.steps, false);
  close = () => { this.layers = this.layers.map((layer) => ({ ...layer, open: false })); };
  gone = (layer: Layer) => { this.layers = this.layers.filter(({ key }) => key !== layer.key); };
  /** The picture of a title in its row, or of an episode in its season, once that is on the page. */
  find = ({ id, episode, row, name }: Omit<Step, 'key' | 'from'>) => {
    const one = episode ? episodeOf({ id, episode }) : undefined, at = one ? one.at : row.indexOf(id), title = one ? 'Episodes' : name;
    const lists = [...document.querySelectorAll('section[aria-label] [role="group"]')].filter((list) => list.getAttribute('aria-label') === title && seen(list));
    // The newest one, and in a `reel` the one that is on the screen.
    const inSight = lists.filter((list) => { const { top, bottom } = list.getBoundingClientRect(); return top < innerHeight && bottom > 0; });
    return [...((inSight.at(-1) ?? lists.at(-1))?.children[at]?.querySelectorAll<HTMLElement>('.card .picture') ?? [])].find(seen);
  };
  /** Presses it as someone would, so it opens from its picture. */
  #show = (what: Omit<Step, 'key' | 'from'>) => {
    const { id, episode, row, name } = what, at = this.find(what);
    if (at) {
      const { top, bottom } = at.getBoundingClientRect();
      at.scrollIntoView({ block: top < 0 || bottom > innerHeight ? 'center' : 'nearest', inline: 'nearest', behavior: 'instant' });
      this.pressed = at;
    }
    this.go(id, episode ? { episode, widens: !!at } : { row, name, afresh: true, widens: !!at });
  };
  /** Goes that far in or out, with everything in between, on what was open last. */
  to = (depth: Depth) => { this.#want = undefined; return this.#to(depth, this.last); };
  #to = async (depth: Depth, first = this.last) => {
    const turn = ++this.#turn, on = async (ms: number) => { await tick(); await wait(ms); return turn === this.#turn; };
    if (depth === 'home') { this.onstop?.(); this.close(); return; }
    if (!first) return;
    if (this.depth === 'home') {
      const { id, row, name } = first;
      this.#show({ id, row, name });
      // by hand: long enough to see it arrive
      if (this.top?.as === 'row') { if (!(await on(700))) return; this.#show({ id, row, name }); }
      if (depth === 'title' || !(await on(1100))) return;
    }
    if (depth === 'title') { while (this.now?.episode) this.back(); return; }
    if (!this.deep) return;
    const seasons = pageOf(first.id)?.page.seasons ?? [], episode = first.episode ?? seasons.at(-1)?.episodes[0]?.id;
    if (episode && this.depth === 'title') this.#show({ ...first, episode });
  };
  /** Another way, or this one once more, on the same title and just as far in. It is all put back first, so the move can be seen. */
  pick = async (way: Way) => {
    const want = this.#want ?? { depth: this.depth, last: this.last }, { depth, last } = want, turn = ++this.#turn, home = depth === 'home' ? scrollY : this.#home;
    this.#want = { ...want };
    const mine = this.#want;
    this.onstop?.();
    this.layers = [];
    this.way = way;
    await tick();
    scrollTo({ top: home, behavior: 'instant' });
    if (depth === 'home') { if (this.#want === mine) this.#want = undefined; return; }
    // by hand: long enough to see where it comes from
    await wait(350);
    if (turn === this.#turn) await this.#to(depth, last);
    if (this.#want === mine) this.#want = undefined;
  };
  #set(layer: Layer, steps: Step[], open = true) { this.layers = this.layers.map((one) => (one.key === layer.key ? { ...one, steps, open } : one)); }
}
