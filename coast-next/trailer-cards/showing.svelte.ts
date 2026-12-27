// A trailer on a card: whether it plays, and whether what stands on it has stepped aside.
import { lasts } from '../../coastal';

export class Showing {
  /** It has been shown to its end. */
  over = $state(false);
  /** Nobody has moved for a while, so there is only the film. */
  clear = $state(false);
  #plays = false; #timer = 0; #spot = { x: 0, y: 0 };
  #may: () => boolean;
  constructor(may: () => boolean) { this.#may = may; $effect(() => () => clearTimeout(this.#timer)); }
  starts = () => { this.#plays = true; this.#wait(); };
  ends = () => { this.#plays = false; this.over = true; this.stir(); };
  /** Stopped, and the next time from its start. */
  stops = () => { this.#plays = this.over = false; this.stir(); };
  /** A hand moved, so what can be pressed comes back. */
  stir = (event?: PointerEvent) => {
    if (event) { if (Math.hypot(event.clientX - this.#spot.x, event.clientY - this.#spot.y) < 1) return; this.#spot = { x: event.clientX, y: event.clientY }; }
    this.clear = false;
    this.#wait();
  };
  #wait() { clearTimeout(this.#timer); if (this.#plays) this.#timer = window.setTimeout(() => { if (this.#plays && this.#may()) this.clear = true; }, lasts.glance * 1000); }
}
