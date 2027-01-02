// The moment every idea is shown in: which one, what was watched, the stars given, and a clock that runs out and starts again so nothing ever stands still for a picture.
import { moments, type Moment } from './data';

/** Seconds until the next one starts by itself. */
const OVER = 20;
export class Now {
  kind = $state<Moment['kind']>('episode');
  /** Your stars for what was watched. 0 is none yet. */
  stars = $state(0);
  left = $state(OVER);
  /** Time stands still, to take a picture. */
  #held = new URLSearchParams(location.search).has('hold');
  readonly over = OVER;
  readonly it = $derived(moments[this.kind]);
  constructor() {
    const timer = setInterval(() => { if (!this.#held) this.left = this.left > 0 ? this.left - 1 : OVER; }, 1000);
    $effect(() => () => clearInterval(timer));
  }
  again = () => { this.left = OVER; };
  /** What a button says that starts the next one. */
  readonly starts = $derived(`Starts in ${this.left}`);
}
