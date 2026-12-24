// Adapted from upstream useActionPress (MIT; see vendor/LICENSE).
import { createPressMachine, type GlassScene, type Rect } from './vendor';
import { pointed } from '../pointed';
import { forecast, lookAhead } from './vendor/scene/ios/forecast';

function transformFor({ x, y, width, height }: Rect, w: number, h: number) {
  if (!w || !h || (!x && !y && width === w && height === h)) return '';
  return `translate3d(${x + (width - w) / 2}px,${y + (height - h) / 2}px,0) scale(${width / w},${height / h})`;
}

/** How far along something lets go: the thread of a piece that pulls away, and glass that changes size. */
export const SNAPS = 0.9;

type Way = { x: number; y: number };
type Touch = { nudge(way: Way, hit: boolean, size: { width: number; height: number }): void };
const touches = new WeakMap<Element, Touch>();
/**
 * The one bounce of glass that splits, joins or changes size, and of all the glass that goes along with it.
 * Every way is a speed in px per second. They all bounce on the spring of `lead`, the glass that sets it off,
 * so a small circle and a wide pill move as one. Glass that does not answer a hand stays still.
 * What the lead stands in (`useWhole`) is knocked the same way and gives as its own size does. `alone` leaves it out, for when that is what moves.
 */
export function bounce(lead: Element | null | undefined, ways: Iterable<readonly [Element | null | undefined, Way]>, { hit = false, alone = false } = {}) {
  if (!(lead instanceof HTMLElement)) return;
  const size = { width: lead.offsetWidth, height: lead.offsetHeight };
  for (const [glass, way] of ways) if (glass) touches.get(glass)?.nudge(way, hit, size);
  const whole = alone ? undefined : lead.parentElement?.closest<HTMLElement>('[data-whole]'), first = [...ways][0];
  if (whole && first) touches.get(whole)?.nudge(first[1], hit, { width: whole.offsetWidth, height: whole.offsetHeight });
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
      if (!machine.pressed && !frame.moving && !raised) cancelMotion();
      return frame.moving;
    }, { movesLayout: true });
  };

  const nudge: Touch['nudge'] = ({ x, y }, hit, size) => {
    if (scene.reducedMotion || scene.error) return;
    if (!stop) {
      w = node.offsetWidth;
      h = node.offsetHeight;
      if (!w || !h) return;
      machine.size(w, h);
    }
    machine.nudge(x, y, hit, size);
    if (!stop) run();
    else scene.requestFrame();
  };
  touches.set(node, { nudge });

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
  const past = pointed(node, hover);

  return { down, settle() { release(); hover(false); }, destroy() {
    touches.delete(node);
    past();
    raised = false;
    release();
    cancelMotion();
  } };
}
