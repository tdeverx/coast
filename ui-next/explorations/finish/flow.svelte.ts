// What happens when something ends, whichever way it is drawn: the end, an award if there is one, what's next, and off you go.
import { awardOf, cases, type Case } from './cases';
export type Origin = { left: number; top: number; width: number; height: number; radius: string };
export class Flow {
  id = $state(cases[0].id); stage = $state<'playing' | 'award' | 'after' | 'next'>('playing'); run = $state(0);
  left = $state(15); held = $state(true); stars = $state(0); kept = $state(false); saved = $state(false); climb = $state(false); origin: Origin | null = null;
  c = $derived(cases.find(x => x.id === this.id)!) as Case;
  /** The coin is the settled award. 'own' tries the other shapes. */
  shape = $state<'coin' | 'own'>('coin'); award = $derived(awardOf(this.c, this.shape));
  /** Only an ordinary next episode starts by itself. An ending, an award or a choice waits for you. */
  counting = $derived(this.stage === 'after' && !this.held);
  #timer = setInterval(() => { if (!this.counting || document.hidden || this.climb) return; this.left--; if (this.left <= 0) this.play(); }, 1000);
  finish() { if (this.stage === 'playing') { if (this.c.award && !this.kept) this.stage = 'award'; else this.after(); } }
  after() { this.stage = 'after'; this.left = 15; this.held = !this.c.next.auto; }
  hold() { this.held = true; }
  back() { this.climb = false; this.stage = 'playing'; }
  play(from: Element | null = null) { if (this.c.next.waiting) { this.saved = !this.saved; return; } if (from) { const b = from.getBoundingClientRect(); this.origin = { left: b.left, top: b.top, width: b.width, height: b.height, radius: getComputedStyle(from).borderRadius }; } else this.origin = null; this.climb = false; this.stage = 'next'; }
  restart(id = this.id) { this.id = id; this.stage = 'playing'; this.kept = this.saved = this.climb = false; this.stars = 0; this.run++; }
  stop() { clearInterval(this.#timer); }
}
