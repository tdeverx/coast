// Going from one to the next by hand: a finger, a trackpad, a wheel, the keys or a press. One spring of the kit per direction, in step with the glass. A concept: the page's own piece, not in the kit yet.
import type { Attachment } from 'svelte/attachments';
import { handSpeed } from '../../coastal/materials/hand';
import { useLink } from '../../coastal/materials/linked.svelte';
import { createSpring, rubberBand, springSet, springTo, stepSpring } from '../../coastal/materials/liquid-glass/vendor';
import { moves, throws, waits } from '../../coastal/tokens/hands';
import { springOf, type MotionName } from '../../coastal/tokens/motion';

type Lay = (off: number, node: HTMLElement) => void;
export type Turn = ReturnType<typeof useTurn>;

/** `count` of them, `step` px from one to the next. `free`: a throw may pass several. */
export function useTurn({ count, step, start = 0, free = false, on = 'push', onturn }: { count: () => number; step: () => number; start?: number; free?: boolean; on?: MotionName; onturn?: (i: number) => void }) {
  const link = useLink(), spring = createSpring(), feel = springOf(on), hand = handSpeed(), laid = new Map<HTMLElement, { i: number; lay: Lay }>();
  const last = () => Math.max(0, count() - 1), within = (i: number) => Math.min(last(), Math.max(0, i));
  let at = $state(within(start)), from = 0, stop = () => {};
  springSet(spring, at);
  const write = () => { for (const [node, { i, lay }] of laid) lay(i - spring.value, node); const now = within(Math.round(spring.value)); if (now !== at) { at = now; onturn?.(now); } };
  const run = () => { stop(); stop = link.run((dt) => { const on = stepSpring(spring, dt); write(); return on; }); };
  return {
    /** The one in the middle now. */
    get at() { return at; },
    get value() { return spring.value; },
    /** Where it is going. */
    get to() { return Math.round(spring.target); },
    go(to: number, speed?: number) { if (link.still) { springSet(spring, within(to)); stop(); link.run(() => { write(); return false; }); return; } springTo(spring, within(to), feel, speed); run(); },
    by(far: number) { this.go(within(Math.round(spring.target)) + far); },
    /** There at once, for another list. */
    set(to: number) { stop(); springSet(spring, within(to)); write(); },
    grab() { stop(); from = spring.value; hand.letGo(); hand.at(spring.value); },
    move(px: number) {
      const to = from - px / step(), past = to - within(to);
      springSet(spring, within(to) + rubberBand(past, 1)); hand.at(spring.value);
      stop(); stop = link.run(() => { write(); return false; });
    },
    drop(thrown = true) {
      const speed = thrown ? hand.letGo() ?? 0 : 0, aim = Math.round(spring.value + speed * throws.row), near = Math.round(from), gone = spring.value - from;
      // Pulled a quarter of the way is far enough, unless it was thrown back.
      if (!free && aim === near && Math.abs(gone) > 0.25 && speed * gone >= 0) return this.go(near + Math.sign(gone), speed);
      this.go(free ? aim : Math.min(near + 1, Math.max(near - 1, aim)), speed);
    },
    /** Each one is told how far it is from the middle, in ones, with every step. */
    place: (i: number, lay: Lay): Attachment<HTMLElement> => (node) => { laid.set(node, { i, lay }); lay(i - spring.value, node); return () => laid.delete(node); },
    /** Lays everything out again, for another size. */
    again: () => write(),
  };
}

/** Whatever follows a hand along one way. */
export type Follows = { grab(): void; move(px: number): void; drop(thrown?: boolean): void; by?(far: number): void };

/** Takes a hand on it to `x` or `y`, whichever way it sets off. With one of them, a wheel turned either way goes there. What was dragged was not pressed. */
export function held({ x, y, wheel = true }: { x?: Follows; y?: Follows; /** `x`: a wheel only goes there, whichever way it is turned. `flat`: only one turned sideways does, the other way scrolls what is in it. */ wheel?: boolean | 'x' | 'flat' }): Attachment<HTMLElement> {
  return (node) => {
    let start: { id: number; x: number; y: number } | undefined, way: Follows | undefined, across = false, dragged = false;
    const down = (event: PointerEvent) => { dragged = false; if (event.isPrimary && event.button === 0 && !(event.target as Element).closest('[data-own-hand]')) start = { id: event.pointerId, x: event.clientX, y: event.clientY }; };
    const move = (event: PointerEvent) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!way) {
        if (Math.hypot(dx, dy) < moves.drags) return;
        across = Math.abs(dx) >= Math.abs(dy); way = across ? x : y;
        if (!way) { start = undefined; return; }
        start.x = event.clientX; start.y = event.clientY; dragged = true;
        node.setPointerCapture(event.pointerId); way.grab();
        return;
      }
      way.move(across ? dx : dy);
    };
    const up = (event: PointerEvent) => { if (way) way.drop(event.type === 'pointerup'); way = undefined; start = undefined; };
    const click = (event: Event) => { if (dragged) { event.stopPropagation(); event.preventDefault(); } dragged = false; };
    const noDrag = (event: Event) => event.preventDefault();

    // A trackpad moves it along like a finger does, and it settles once that is quiet. A wheel with notches goes one on with each.
    let rolls: Follows | undefined, far = 0, quiet: ReturnType<typeof setTimeout> | undefined, wait = 0;
    const settle = () => { if (!rolls) return; rolls.drop(false); rolls = undefined; far = 0; };
    const roll = (event: WheelEvent) => {
      if (!wheel || (event.target as Element).closest('[data-own-hand]')) return;
      const flat = Math.abs(event.deltaX) > Math.abs(event.deltaY), to = wheel === 'x' ? x : x && y ? (flat ? x : y) : flat && !x ? undefined : (x ?? y), by = flat ? event.deltaX : event.deltaY;
      if (!to || event.ctrlKey || (wheel === 'flat' && !flat)) return;
      event.preventDefault();
      const notch = event.deltaMode > 0 || (Number.isInteger(by) && Math.abs(by) >= 100 && !rolls);
      if (notch && to.by) { if (event.timeStamp - wait > waits.opens) { wait = event.timeStamp; to.by(Math.sign(by)); } return; }
      if (rolls !== to) { settle(); rolls = to; to.grab(); }
      far -= by; to.move(far);
      clearTimeout(quiet); quiet = setTimeout(settle, waits.opens);
    };
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
    node.addEventListener('click', click, true); node.addEventListener('dragstart', noDrag); node.addEventListener('wheel', roll, { passive: false });
    return () => { clearTimeout(quiet); node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); node.removeEventListener('click', click, true); node.removeEventListener('dragstart', noDrag); node.removeEventListener('wheel', roll); };
  };
}
/** The few of a long list that are near enough to be drawn. */
export const near = <T>(list: T[], at: number, far: number) => list.slice(Math.max(0, at - far), at + far + 1).map((one, k) => ({ one, i: Math.max(0, at - far) + k }));
/** Halfway between two values. */
export const mix = (from: number, to: number, share: number) => from + (to - from) * Math.min(1, Math.max(0, share));
