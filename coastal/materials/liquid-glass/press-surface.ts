// Adapted from upstream useActionPress (MIT; see vendor/LICENSE).
import { createPressMachine, type GlassScene, type Rect } from './vendor';
import { pointed } from '../pointed';
import { resized } from '../resized';
import { forecast, lookAhead } from './vendor/scene/ios/forecast';

function transformFor({ x, y, width, height }: Rect, w: number, h: number) {
  if (!w || !h || (!x && !y && width === w && height === h)) return '';
  return `translate3d(${x + (width - w) / 2}px,${y + (height - h) / 2}px,0) scale(${width / w},${height / h})`;
}

/** How far along the thread of glass snaps, and how far along what comes in has run into something. The same for all glass that splits, joins or changes size. */
const SNAPS = 0.9;

export type Way = { x: number; y: number };
type Size = { width: number; height: number };
/** Glass that other glass is just splitting off or flowing into, by who does. */
const met = new WeakMap<Element, Set<object>>();
/** From here on `who` splits off `glass` or flows into it. Gives back a way to say that it is done. */
export function meets(who: object, glass: Element | null | undefined) {
  if (!glass) return () => {};
  const all = met.get(glass) ?? new Set();
  met.set(glass, all.add(who));
  return () => { all.delete(who); };
}
/** On glass that other glass never moves. See `anchored` on `Surface`. */
const ANCHORED = 'data-lg-anchored';
type Touch = { pull(by: object, way: Way | undefined, size: Size): void; push(way: Way, hit: boolean, size: Size): void };
const touches = new WeakMap<Element, Touch>();

/**
 * What happens to glass at the end of a way.
 * - `leaves`: a thread holds it to what it leaves. Like a drag that pulls on both its ends, harder the longer it gets. It snaps and both let go:
 *   what is left springs back, away from the break, and what left goes on at the speed it had.
 * - `stops`: nothing holds it, like glass that has grown. It goes on a little at the speed it had, and comes back.
 * - `hits`: it runs into something, like glass that flows back or shrinks. That is squashed and gets all the speed, the way it went.
 */
type End = 'leaves' | 'stops' | 'hits';

/**
 * The one way glass bounces by what other glass does, worked out as under a finger (`vendor/motion/physics.ts`).
 * `parts` says who takes part and how far each travels for the whole way, in px. The first sets it off, and is what is left or hit: all of them
 * bounce on the spring of its size, so a small circle and a wide pill move as one. What that one stands in (`useWhole`) goes along and gives as
 * its own size does. `alone` leaves that out, for when that is what moves. Glass that does not answer a hand stays still, and so does glass
 * that is `anchored`: what leaves it or runs into it still bounces off it, it is only never moved by that itself.
 * `gives` is for glass that takes another size: while something splits off it or flows into it that is all it is knocked by, not twice for one press.
 */
export function rebound(parts: () => Iterable<readonly [Element | null | undefined, Way]>, { alone = false, gives = false } = {}) {
  let end: End | undefined, over = true, fast = 0, held = new Map<Touch, Size>();
  const by = {};
  // Heard from the watcher while it goes on: reading it here, between what else moves, would have the page laid out once more for every picture.
  const sizes = new Map<HTMLElement, { size: Size; stop: () => void }>();
  const sizeOf = (glass: HTMLElement) => {
    let known = sizes.get(glass);
    if (!known) {
      const read = () => ({ width: glass.offsetWidth, height: glass.offsetHeight }), its = { size: read(), stop: resized(() => { its.size = read(); }, glass) };
      sizes.set(glass, (known = its));
    }
    return known.size;
  };
  const forget = () => { for (const { stop } of sizes.values()) stop(); sizes.clear(); };
  const letGo = () => { for (const [touch, size] of held) touch.pull(by, undefined, size); held = new Map(); };
  /** Everyone who takes part with the speed it gets, for `speed` whole ways per second. The last says whether it is what is left or hit. */
  function* each(speed: number): Generator<[Touch, Way, Size, boolean]> {
    const all = [...parts()], lead = all[0]?.[0];
    if (!(lead instanceof HTMLElement) || (gives && met.get(lead)?.size)) return;
    const size = sizeOf(lead), times = ({ x, y }: Way) => ({ x: x * speed, y: y * speed });
    for (const [glass, way] of all) { const touch = glass && !glass.hasAttribute(ANCHORED) ? touches.get(glass) : undefined; if (touch) yield [touch, times(way), size, glass === lead]; }
    const whole = alone || lead.hasAttribute(ANCHORED) ? undefined : lead.parentElement?.closest<HTMLElement>('[data-whole]'), touch = whole && !whole.hasAttribute(ANCHORED) ? touches.get(whole) : undefined;
    if (touch) yield [touch, times(all[0][1]), sizeOf(whole!), true];
  }
  return {
    /** It sets off, or is turned round halfway: then whoever was held is let go, and only the speed it has from here on counts. */
    go(next: End, share: number) {
      if (next !== end) letGo();
      end = next; fast = 0; over = share >= SNAPS;
    },
    /** It is this far, at this speed: shares of the way it is going, so a speed back does not count. Says when it snaps, stops or hits. */
    step(share: number, speed: number) {
      if (over) return false;
      // Its spring brakes it before it is there. In glass that is what it runs into, so all the speed it had goes on.
      fast = Math.max(fast, speed);
      over = share >= SNAPS;
      if (over) letGo();
      if (over) { for (const [touch, way, size, lead] of each(fast)) if (end !== 'leaves' || !lead) touch.push(way, end === 'hits', size); }
      else if (end === 'leaves') for (const [touch, way, size, lead] of each((fast * Math.max(0, share)) / SNAPS)) {
        touch.pull(by, lead ? way : { x: -way.x, y: -way.y }, size);
        held.set(touch, size);
      }
      if (over) forget();
      return over;
    },
    stop() { letGo(); forget(); over = true; },
  };
}

/** All that moves is measured first and moved after, or the browser would lay out the page again for each. */
const lifted = new Set<() => void>();
let readAt = NaN;

/**
 * Apply the upstream elastic surface response without changing native click or scroll.
 * `like` is the size it answers as, for glass that grows and shrinks under the hand.
 */
export function pressableMaterial(node: HTMLElement, scene: GlassScene, on: () => boolean = () => true, like?: () => { width: number; height: number }) {
  const machine = createPressMachine({ reducedMotion: () => scene.reducedMotion });
  const view = node.ownerDocument.defaultView;
  let pointer: number | undefined;
  let stop: (() => void) | undefined;
  let play = false;
  let raised = false;
  const pulls = new Map<object, Way>();
  let box: DOMRect;
  let w = 0;
  let h = 0;
  const point = (event: Pick<PointerEvent, 'clientX' | 'clientY'>) => ({
    x: ((event.clientX - box.left) * w) / box.width,
    y: ((event.clientY - box.top) * h) / box.height,
  });
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    machine.move(point(event));
    scene.requestFrame();
  };
  const touch = (event: TouchEvent) => {
    if (pointer === undefined || event.targetTouches.length !== 1) return;
    const sample = event.targetTouches[0];
    if (sample) {
      machine.move(point(sample));
      scene.requestFrame();
    }
  };
  const cancelMotion = () => {
    stop?.();
    stop = undefined;
    lifted.delete(read);
    if (play) {
      scene.glide(node, null);
      node.style.removeProperty('transform');
    }
    node.style.removeProperty('--_lg-action-transform');
  };
  const release = () => {
    if (pointer === undefined) return;
    pointer = undefined;
    view?.removeEventListener('pointermove', move, true);
    view?.removeEventListener('pointerup', end, true);
    view?.removeEventListener('pointercancel', end, true);
    view?.removeEventListener('blur', release);
    node.removeEventListener('touchmove', touch);
    machine.release();
    scene.requestFrame();
  };
  function end(event: PointerEvent) {
    if (event.pointerId === pointer) release();
  }

  const down = (event: PointerEvent) => {
    if (event.defaultPrevented || !event.isPrimary || event.button !== 0 || pointer !== undefined || !on() || scene.reducedMotion || scene.error) return;
    if (node.matches(':disabled,[aria-disabled=true]')) return;
    const inner = event.target instanceof Element && event.target.closest('button,a,input,select,textarea,[role=button]');
    // Glass that stands in it answers for itself.
    const glass = event.target instanceof Element && event.target.closest('[data-lg-flex]');
    if (glass && glass !== node && node.contains(glass)) return;
    // What it holds is pressed apart from it, except the button that stands for all of it.
    if (inner && inner !== node && node.contains(inner) && !inner.hasAttribute('data-lg-whole')) return;
    cancelMotion();
    box = node.getBoundingClientRect();
    w = node.offsetWidth;
    h = node.offsetHeight;
    if (!box.width || !box.height || !w || !h) return;
    pointer = event.pointerId;
    machine.size(w, h);
    machine.like(like?.());
    machine.press(point(event));
    view?.addEventListener('pointermove', move, true);
    view?.addEventListener('pointerup', end, true);
    view?.addEventListener('pointercancel', end, true);
    view?.addEventListener('blur', release);
    if (scene.controllers && event.pointerType === 'touch') node.addEventListener('touchmove', touch, { passive: true });
    run();
  };
  /** It can grow under the pointer, and is then lifted as what it has become. */
  const read = () => {
    if (!raised || (node.offsetWidth === w && node.offsetHeight === h)) return;
    w = node.offsetWidth;
    h = node.offsetHeight;
    machine.size(w, h);
  };
  /** Moves the surface until it is at rest. */
  const run = () => {
    play = scene.controllers && !node.style.transform && !node.closest('[data-lg-menu-submenu],[data-lg-menu-subpanel]');
    lifted.add(read);
    stop = scene.animate((now, dt) => {
      if (readAt !== now) { readAt = now; for (const read of lifted) read(); }
      const frame = machine.advance(dt);
      const transform = transformFor(frame.body, w, h);
      if (play) {
        const ahead = frame.moving ? lookAhead(machine.revision, () => forecast(machine, (t) => machine.advance(t))) : undefined;
        scene.glide(node, { transform }, ahead?.plan((f) => ({ transform: transformFor(f.body, w, h) })));
      } else if (transform) {
        // Writing the same again would still count as a change and wake the glass.
        if (node.style.getPropertyValue('--_lg-action-transform') !== transform) node.style.setProperty('--_lg-action-transform', transform);
      } else {
        node.style.removeProperty('--_lg-action-transform');
      }
      if (!machine.pressed && !frame.moving && !raised && !pulls.size) cancelMotion();
      return frame.moving;
    }, { movesLayout: true });
  };

  /** Something else sets it in motion. */
  const moved = (change: () => void) => {
    if (scene.reducedMotion || scene.error) return;
    if (!stop) {
      w = node.offsetWidth;
      h = node.offsetHeight;
      if (!w || !h) return;
      machine.size(w, h);
    }
    change();
    if (!stop) run();
    else scene.requestFrame();
  };
  touches.set(node, {
    push: (way, hit, size) => moved(() => machine.push(way.x, way.y, hit, size)),
    // Several can pull at once, like notes that leave together.
    pull(by, way, size) {
      if (way) pulls.set(by, way); else if (!pulls.delete(by)) return;
      if (!way && !stop) return;
      let x = 0, y = 0;
      for (const one of pulls.values()) { x += one.x; y += one.y; }
      moved(() => (pulls.size ? machine.pull(x, y, size) : machine.letGo(size)));
    },
  });

  // The one lift under a pointer, the same for all glass that answers a hand.
  const hover = (up: boolean) => {
    if (raised === up || (up && (!on() || scene.reducedMotion || scene.error || node.matches(':disabled,[aria-disabled=true]')))) return;
    raised = up;
    if (!stop) {
      w = node.offsetWidth;
      h = node.offsetHeight;
      machine.size(w, h);
    }
    machine.like(like?.());
    machine.hover(up);
    if (!stop) run();
    else scene.requestFrame();
  };
  // What it opened stands over it and takes the pointer. It stays up until that is gone, as if it were still pointed at.
  let over = false, stays = false;
  const past = pointed(node, (is) => { over = is; hover(over || stays); });

  return { down, stay(is: boolean) { if (stays === is) return; stays = is; hover(over || stays); }, settle() { release(); hover(false); }, destroy() {
    touches.delete(node);
    past();
    raised = false;
    release();
    cancelMotion();
  } };
}
