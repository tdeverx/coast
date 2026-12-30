import type { Attachment } from 'svelte/attachments';
import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
import { rebound, type Way } from '../materials/liquid-glass/press-surface';
import { handSpeed } from '../materials/hand';
import { useLink } from '../materials/linked.svelte';
import { moves, waits } from '../tokens/hands';
import { springOf } from '../tokens/motion';
import { landing, standing, stepped, type Room, type Spot } from './afloat';

/**
 * Lets something be dragged away from what it stands with, to a side of the screen, and back. It writes how far it is from its own place to `--x` and `--y`.
 * Until it is pulled far enough it only stretches, as any glass under a hand. Then it comes off, catches up with the hand and goes along with it. Let go it goes on at the speed it had and lands where `landing` says, on push.
 * Back home it runs into what it came from, by the one rule for that (`rebound`). Call it while the piece is being made.
 */
export function useAfloat(of: {
  /** It can be taken now. */
  may: () => boolean;
  /** It is there at all. While it isn't it goes home, and keeps its place for when it is back. */
  there: () => boolean;
  /** Where it may stand, once that is known. */
  room: () => Room | undefined;
  /** Where it stands by itself, across. */
  home: () => number;
  /** Closer to home than this it goes back, in px. */
  near: () => number;
  /** The glass it comes off and flows back into. Nothing while it isn't with that. */
  from: () => Element | null | undefined;
}) {
  const link = useLink(), x = createSpring(), y = createSpring(), behind = createSpring(), push = springOf('push', 'px');
  let spot = $state.raw<Spot>(), held = $state(false);
  const apart = $derived(of.there() && (held || !!spot));

  const drags: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, hand = { x: handSpeed(), y: handSpeed() };
    const write = () => { node.style.setProperty('--x', `${x.value.toFixed(2)}px`); node.style.setProperty('--y', `${y.value.toFixed(2)}px`); };
    /** Where the hand took it, where it was then, and how far the hand had gone when it came off. */
    let pointer: number | undefined, start: Way = { x: 0, y: 0 }, grab: Way = { x: 0, y: 0 }, gap: Way = { x: 0, y: 0 }, now: Way = { x: 0, y: 0 }, dragged = false, halt = () => {};
    let fresh = true, way: Way = { x: 0, y: 0 }, speed: Way | undefined;
    const bounce = rebound(() => [[of.from(), way] as const]);

    $effect(() => {
      const room = of.room(), to = !room || held ? undefined : apart && spot ? standing(spot, room) : { x: of.home(), y: 0 };
      if (!to) return;
      if (fresh || link.still) { fresh = false; bounce.stop(); springSet(x, to.x); springSet(y, to.y); return write(); }
      const far = Math.hypot(x.value - to.x, y.value - to.y), hits = !apart && far > moves.turns && !!of.from();
      way = { x: to.x - x.value, y: to.y - y.value };
      if (hits) bounce.go('hits', 0); else bounce.stop();
      springTo(x, to.x, push, speed?.x); springTo(y, to.y, push, speed?.y);
      speed = undefined;
      return link.run((dt) => {
        const before = Math.hypot(x.value - to.x, y.value - to.y), on = [stepSpring(x, dt), stepSpring(y, dt)].some(Boolean), left = Math.hypot(x.value - to.x, y.value - to.y);
        write();
        if (hits && dt) bounce.step(1 - left / far, (before - left) / far / dt);
        return on;
      });
    });

    /** With the hand, less what it still has to catch up. */
    const follow = () => {
      const step = (dt: number) => {
        const on = stepSpring(behind, dt);
        springSet(x, grab.x + now.x - gap.x * behind.value); springSet(y, grab.y + now.y - gap.y * behind.value);
        write();
        return on;
      };
      halt(); halt = link.run(step);
    };
    /** Let go, with the time on the event itself, so a page that is busy doesn't take the speed out of a throw. */
    const drop = (when?: number) => {
      if (pointer === undefined) return;
      const room = of.room();
      pointer = undefined; halt();
      // The press that comes with letting go is none. It comes right after, or not at all.
      setTimeout(() => { dragged = false; }, waits.rests);
      if (!held) return;
      const at = { x: grab.x + now.x, y: grab.y + now.y }, fast = { x: hand.x.letGo(when) ?? 0, y: hand.y.letGo(when) ?? 0 };
      if (when !== undefined && room) { speed = fast; spot = landing(at, fast, room, { x: of.home(), y: 0 }, of.near()); }
      held = false;
    };
    node.addEventListener('pointerdown', (event) => {
      if (event.button || !event.isPrimary || pointer !== undefined || !of.may()) return;
      const on = (event.target as Element).closest('button, a, [role="slider"], [data-pill]');
      if (on && !on.hasAttribute('data-lg-whole')) return;
      pointer = event.pointerId; dragged = false; start = { x: event.clientX, y: event.clientY };
    }, { signal });
    // On the window, so a fast hand never loses it.
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      now = { x: event.clientX - start.x, y: event.clientY - start.y };
      hand.x.at(now.x, event.timeStamp); hand.y.at(now.y, event.timeStamp);
      if (!held) {
        const gone = Math.hypot(now.x, now.y);
        if (gone < (event.pointerType === 'touch' ? moves.swipes : moves.drags)) return;
        dragged = true;
        // Alone it goes along at once. From what it stands with it has to be pulled off.
        if (of.from() && !apart && gone < moves.turns) return;
        if (!of.may()) return void (pointer = undefined);
        grab = { x: x.value, y: y.value }; gap = now;
        springSet(behind, 1); springTo(behind, 0, springOf('carry'));
        node.setPointerCapture(event.pointerId);
        // It gives no more under the hand, now that it goes along with it.
        window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: true }));
        held = true;
      }
      follow();
    }, { signal, capture: true });
    window.addEventListener('pointerup', (event) => { if (event.pointerId === pointer) drop(event.timeStamp); }, { signal });
    window.addEventListener('pointercancel', (event) => { if (event.isTrusted && event.pointerId === pointer) drop(event.timeStamp); }, { signal });
    node.addEventListener('click', (event) => { if (!dragged) return; dragged = false; event.preventDefault(); event.stopImmediatePropagation(); }, { signal, capture: true });
    node.addEventListener('keydown', (event) => {
      const next = of.may() && (event.target as Element).hasAttribute('data-lg-whole') ? stepped(spot, event.key) : undefined;
      if (next) { event.preventDefault(); spot = next.to; }
    }, { signal });
    $effect(() => { if (!of.there()) drop(); });
    return () => { stop.abort(); halt(); bounce.stop(); };
  };
  return {
    drags,
    /** It stands by itself, or is in the hand. */
    get apart() { return apart; },
    get held() { return held; },
    /** Where it stands, or will once it is there again, from its own place. */
    get place(): Way { const room = of.room(); return spot && room ? standing(spot, room) : { x: of.home(), y: 0 }; },
    back() { spot = undefined; },
  };
}
