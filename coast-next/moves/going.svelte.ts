// Which way is being tried, and what was pressed last. No looks in here.
import { ways, type MoveId, type Way } from './ways';
import type { Pressed } from './moves';

class Going {
  way = $state.raw<Way>(ways.find(({ id }) => id === 'layers')!);
  move = $state<MoveId>('open');
  /** A quarter of the speed, to see what happens. */
  slow = $state(false);
  /** As for someone who asked their computer for less movement. */
  calm = $state(false);
  /** For pictures of a move halfway: it only goes on by as many seconds as this holds. */
  feed: number | undefined;
  pace = (dt: number) => { if (this.feed === undefined) return dt * (this.slow ? 0.25 : 1); const by = Math.min(this.feed, 1 / 60); this.feed -= by; return by; };
  /** The next page is there at once, to get somewhere before showing a move. */
  still = false;
  pressed: Pressed | undefined;
  /** The page is on its way. */
  busy = $state(false);
}
export const going = new Going();

/** The picture of what was pressed: the nearest one round it, no further than its card or the hero it stands in. */
export function hear(event: MouseEvent) {
  const on = event.target as Element | null, target = on?.closest<HTMLElement>('button, a, [role="button"]') ?? on;
  if (!target || target.closest('[data-tries]')) return;
  let picture: HTMLImageElement | undefined;
  const head = target.closest<HTMLElement>('main > header');
  if (head) picture = [...head.querySelectorAll('img')].filter(({ offsetWidth }) => offsetWidth > 180).sort((a, b) => b.offsetWidth - a.offsetWidth)[0];
  else for (let at: HTMLElement | null = target as HTMLElement, i = 0; at && i < 9 && !at.matches('main, [role="group"], section, li, .list'); at = at.parentElement, i++) { const found = [...at.querySelectorAll('img')].find(({ offsetWidth }) => offsetWidth > 40); if (found) { picture = found; break; } }
  const box = picture?.getBoundingClientRect(), own = target.getBoundingClientRect();
  going.pressed = { x: event.detail ? event.clientX : own.x + own.width / 2, y: event.detail ? event.clientY : own.y + own.height / 2, picture, src: picture?.src, box };
}
