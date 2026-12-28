import type { Link } from './linked.svelte';
import { handSpeed } from './hand';
import { exact, LINE } from './liquid-glass/linked-scroll';
import { createSpring, springTo, stepSpring } from './liquid-glass/vendor';
import { springOf } from '../tokens/motion';
import { moves, throws } from '../tokens/hands';

/** Where a sheet lies: the middle of its top, in px of what it is seen in, and how big it is drawn. */
export type Lies = { x: number; y: number; zoom: number };
type Box = { x: number; y: number; width: number; height: number };

/** As small and as big as it gets. by hand: how small a sheet can still be told apart */
const LEAST = 0.2, MOST = 2;
export const within = (zoom: number) => Math.min(MOST, Math.max(LEAST, zoom));

/** So a part of the sheet stands in the middle of the room there is, never bigger than life. `part` goes by the sheet's own px, from the middle of its top. */
export function fits(part: Box, room: Box): Lies {
  const zoom = within(Math.min(1, room.width / part.width, room.height / part.height));
  return { x: room.x + room.width / 2 - zoom * (part.x + part.width / 2), y: room.y + room.height / 2 - zoom * (part.y + part.height / 2), zoom };
}
/** Bigger or smaller, with what is under this point still under it. */
export function zoomed(lies: Lies, to: number, at: { x: number; y: number }): Lies {
  const zoom = within(to), by = zoom / lies.zoom;
  return { x: at.x + (lies.x - at.x) * by, y: at.y + (lies.y - at.y) * by, zoom };
}
const between = (from: Lies, to: Lies, share: number): Lies => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, zoom: from.zoom + (to.zoom - from.zoom) * share });

/**
 * Lets a hand move a sheet that has no end in every direction, and zoom it: drag, two fingers, a wheel, a pinch on a trackpad and the keyboard.
 * Until someone does, it lies where `aim` says, also when that changes, and stays put when that says nothing. `put` writes down where it lies. `taken` hears that a hand has it now.
 * `go` glides back to where `aim` says, on push. `again` is for a step that changes the room: the glass draws after that by itself.
 */
export function roam(link: Link, view: HTMLElement, { aim, put, taken }: { aim: () => Lies | undefined; put: (lies: Lies) => void; taken: () => void }) {
  const stop = new AbortController(), { signal } = stop;
  let lies = aim() ?? { x: 0, y: 0, zoom: 1 }, follows = true, halt: (() => void) | undefined, waits: (() => void) | undefined;
  put(lies);
  const place = (next: Lies) => { lies = next; put(lies); };
  /** What a hand does is drawn with the next picture, with the glass over it. */
  const move = (next: Lies) => { lies = next; waits ??= link.run(() => { waits = undefined; put(lies); return false; }); };
  const glide = (to: () => Lies, on: 'push' | 'refocus', speed?: number) => {
    halt?.(); halt = undefined;
    if (link.still) return move(to());
    const from = lies, spring = createSpring();
    springTo(spring, 1, springOf(on), speed);
    halt = link.run((dt) => { const more = stepSpring(spring, dt); place(more ? between(from, to(), spring.value) : to()); if (!more) halt = undefined; return more; });
  };
  const take = () => { halt?.(); halt = undefined; if (follows) { follows = false; taken(); } };
  let heading: Lies | undefined;
  /** On to somewhere by itself, after a hand said so. Told again on the way, it adds up. */
  const send = (how: (from: Lies) => Lies, on: 'push' | 'refocus' = 'push', speed?: number) => {
    const to = how(halt && heading ? heading : lies);
    take(); heading = to; glide(() => to, on, speed);
  };
  const point = ({ clientX, clientY }: { clientX: number; clientY: number }) => { const box = view.getBoundingClientRect(); return { x: clientX - box.left, y: clientY - box.top }; };
  const middle = () => ({ x: view.clientWidth / 2, y: view.clientHeight / 2 });

  const fingers = new Map<number, { x: number; y: number }>(), across = handSpeed(), down = handSpeed();
  let last = { x: 0, y: 0, apart: 0 }, began = { x: 0, y: 0 }, holds = false, moved = false;
  const now = () => { const [a, b] = [...fingers.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, apart: 0 }; };
  view.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button > 1) return;
    if (!fingers.size) { holds = moved = false; began = point(event); }
    fingers.set(event.pointerId, point(event));
    last = now();
    across.letGo(); down.letGo();
  }, { signal });
  view.addEventListener('pointermove', (event) => {
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, point(event));
    const { x, y, apart } = now();
    if (!holds) {
      if (fingers.size < 2 && Math.hypot(x - began.x, y - began.y) < moves.swipes) return;
      // Whatever was being pressed under the finger no longer is.
      if (event.target !== view) event.target?.dispatchEvent(new PointerEvent('pointercancel', { pointerId: event.pointerId, bubbles: false }));
      holds = moved = true; last = { x, y, apart };
      take();
      for (const id of fingers.keys()) view.setPointerCapture(id);
      view.dataset.held = '';
      return;
    }
    const next = apart && last.apart ? zoomed(lies, lies.zoom * (apart / last.apart), last) : lies;
    move({ ...next, x: next.x + x - last.x, y: next.y + y - last.y });
    if (!apart) { across.at(x, event.timeStamp); down.at(y, event.timeStamp); }
    last = { x, y, apart };
  }, { signal });
  for (const name of ['pointerup', 'pointercancel'] as const) view.addEventListener(name, (event) => {
    if (!fingers.delete(event.pointerId)) return;
    if (fingers.size) { last = now(); across.letGo(); down.letGo(); return; }
    delete view.dataset.held;
    if (!holds) return;
    holds = false;
    const x = across.speed(event.timeStamp) * throws.free, y = down.speed(event.timeStamp) * throws.free;
    across.letGo(); down.letGo();
    if (name === 'pointerup' && Math.hypot(x, y) > moves.swipes) send((from) => ({ ...from, x: from.x + x, y: from.y + y }), 'refocus', 1 / throws.free);
  }, { signal });
  // What was moved was not pressed.
  view.addEventListener('click', (event) => { if (moved) { event.stopPropagation(); event.preventDefault(); } moved = false; }, { signal, capture: true });

  view.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) { take(); return move(zoomed(lies, lies.zoom * Math.exp(-Math.max(-LINE, Math.min(LINE, event.deltaY)) / 100), point(event))); }
    const px = event.deltaMode ? LINE : 1, turned = event.shiftKey && !event.deltaX, x = px * (turned ? event.deltaY : event.deltaX), y = turned ? 0 : px * event.deltaY;
    const on = (from: Lies) => ({ ...from, x: from.x - x, y: from.y - y });
    if (exact(event)) { take(); move(on(lies)); } else send(on);
  }, { signal, passive: false });
  // Safari tells of a pinch on a trackpad in its own way.
  let was = 1;
  view.addEventListener('gesturestart', (event) => { event.preventDefault(); was = 1; }, { signal });
  view.addEventListener('gesturechange', (event) => {
    event.preventDefault();
    if (fingers.size) return;
    const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
    take(); move(zoomed(lies, lies.zoom * (scale / was), point({ clientX, clientY }))); was = scale;
  }, { signal });

  view.addEventListener('keydown', (event) => {
    if (event.target !== view || event.ctrlKey || event.metaKey || event.altKey) return;
    const steps: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }, step = steps[event.key];
    if (step) send((from) => ({ ...from, x: from.x + step[0] * 2 * LINE, y: from.y + step[1] * 2 * LINE }));
    // by hand: a quarter bigger
    else if (event.key === '+' || event.key === '=') send((from) => zoomed(from, from.zoom * 1.25, middle()));
    // by hand: and back
    else if (event.key === '-') send((from) => zoomed(from, from.zoom / 1.25, middle()));
    else return;
    event.preventDefault();
  }, { signal });

  return {
    /** Lies this much further at once, for when what is on it moved the other way. */
    shift(x: number, y: number) { if (!halt && (x || y)) place({ ...lies, x: lies.x + x, y: lies.y + y }); },
    go() { follows = true; if (aim()) glide(() => aim() ?? lies, 'push'); },
    again() { const to = follows && !halt ? aim() : undefined; if (to) place(to); },
    /** Brings something in it into the room, when it is not there. For whoever goes through it with the keyboard. */
    show(node: Element, room: Box) {
      const { x, y } = point({ clientX: node.getBoundingClientRect().left, clientY: node.getBoundingClientRect().top }), { width, height } = node.getBoundingClientRect();
      const off = (start: number, size: number, first: number, all: number) => (start < first ? first - start : start + size > first + all ? Math.max(first - start, first + all - start - size) : 0);
      const by = { x: off(x, width, room.x, room.width), y: off(y, height, room.y, room.height) };
      if (by.x || by.y) send(() => ({ ...lies, x: lies.x + by.x, y: lies.y + by.y }));
    },
    stop() { stop.abort(); halt?.(); waits?.(); },
  };
}
