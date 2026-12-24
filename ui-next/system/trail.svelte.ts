// Where you are in something that has pages: a sidebar, or the whole app. It remembers how each page
// was opened, so going back undoes the same movement, and where you had scrolled to.
//
// There are three page changes, and nothing else may move a page:
//   carry   you pressed a picture, and the picture comes with you
//   push    you went one level deeper
//   focus   everything around you changed, so the page comes into focus in place
import { getContext, setContext } from 'svelte';
import { makeMoves, type Feel, type Moves } from './feel';

export type How = 'carry' | 'push' | 'focus';
export const feels: Record<How, Feel> = {
  carry: { response: .5, bounce: .22, travel: 18, step: 30, page: 'zoom' },
  push: { response: .52, bounce: .12, travel: 16, step: 44, page: 'push' },
  focus: { response: .6, bounce: 0, travel: 12, step: 90, page: 'focus' }
};
export const makeAll = (): Record<How, Moves> => ({ carry: makeMoves(feels.carry), push: makeMoves(feels.push), focus: makeMoves(feels.focus) });

export type Origin = { rect: DOMRect; radius: string };
export type Step<P> = { n: number; page: P; how: How; top: number };
type Rule<P> = (page: P, picture: boolean) => How;
let count = 0;

export class Trail<P> {
  steps = $state.raw<Step<P>[]>([]);
  /** The movement now playing, and which way: 1 is deeper, -1 is back. */
  how: How = 'focus';
  direction: 1 | -1 = 1;
  origin: Origin | null = null;
  /** Nothing has moved yet, so the first page is simply there. */
  still = true;
  #rule: Rule<P>;
  #focus: HTMLElement[] = [];
  constructor(first: P, rule: Rule<P>) { this.steps = [{ n: count++, page: first, how: 'focus', top: 0 }]; this.#rule = rule; }
  get now() { return this.steps[this.steps.length - 1]; }
  get deep() { return this.steps.length > 1; }
  /** The open page, or nothing at the start. */
  get page(): P | undefined { return this.deep ? this.now.page : undefined; }
  #start(how: How, direction: 1 | -1) { this.how = how; this.direction = direction; this.still = false; }
  #from(event?: Event) {
    const target = event?.currentTarget as HTMLElement | undefined, host = target?.closest?.('[data-art-host]');
    const art = host?.querySelector('img[data-art]') as HTMLImageElement | null | undefined;
    this.origin = art ? { rect: host!.getBoundingClientRect(), radius: getComputedStyle(host!).borderRadius } : null;
    return !!art;
  }
  go(page: P, event?: Event, how?: How) {
    const picture = this.#from(event); how ??= this.#rule(page, picture); if (how !== 'carry') this.origin = null;
    this.#focus.push(document.activeElement as HTMLElement); this.#start(how, 1);
    this.steps = [...this.steps, { n: count++, page, how, top: 0 }];
  }
  back() { if (!this.deep) return; this.origin = null; this.#start(this.now.how, -1); this.steps = this.steps.slice(0, -1); this.#focus.pop(); }
  home() { if (!this.deep) return; this.origin = null; this.#start(this.now.how, -1); this.steps = this.steps.slice(0, 1); this.#focus = []; }
  /** Start again somewhere else. */
  swap(page: P, how: How = 'focus') { this.origin = null; this.#focus = []; this.#start(how, 1); this.steps = [{ n: count++, page, how, top: 0 }]; }
}
const key = Symbol('trail');
export const setTrail = <P>(trail: Trail<P>) => setContext(key, trail);
export const useTrail = <P>() => getContext<Trail<P>>(key);
