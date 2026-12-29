// Putting things in another order by hand, under each other or side by side, as the kit's `Lineup` does it: the one in the hand goes along, the others only make room, and the order changes once, when it is let go.
// In the app this becomes one piece that `Lineup` stands on too.
import { flushSync } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { waits } from '../../coastal';
import { springClock, useLink } from '../../coastal/materials/linked.svelte';
import { moves } from '../../coastal/tokens/hands';

type Way = 'x' | 'y';
type Clock = ReturnType<typeof springClock>;

/** Make it while a component is being made. `onmove` hears which one goes how many places on. Only those that say `item` can be moved, and only among each other. */
export function useOrder(onmove: (key: string, by: number) => void, way: Way = 'y') {
  const link = useLink(), nodes = new Map<string, HTMLElement>(), side = way === 'x';
  let held = $state<string>();
  const start = (node: Element) => { const box = node.getBoundingClientRect(); return side ? box.left : box.top; };
  const long = (node: HTMLElement) => (side ? node.offsetWidth : node.offsetHeight);
  /** In the order they stand. */
  const all = () => [...nodes].sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  // How far each is from its place, and gliding there.
  const off = new Map<HTMLElement, { from: number; to: number; clock: Clock }>();
  let runs = false;
  const now = (node: HTMLElement) => { const one = off.get(node); return one ? one.from + (one.to - one.from) * one.clock.value : 0; };
  const put = (node: HTMLElement, by: number) => { node.style.translate = Math.abs(by) < 0.05 ? '' : side ? `${by.toFixed(2)}px 0` : `0 ${by.toFixed(2)}px`; };
  function glide(node: HTMLElement, to: number, from = now(node)) {
    if (link.still) { off.delete(node); put(node, to); return; }
    if (off.get(node)?.to === to && from === now(node)) return;
    const clock = springClock('push');
    clock.to(1, node); off.set(node, { from, to, clock }); put(node, from);
    if (runs) return;
    runs = true;
    link.run((dt) => {
      let on = false;
      for (const [one, { clock: its, to: end }] of [...off]) { if (its.step(dt)) on = true; else if (!end) off.delete(one); put(one, now(one)); }
      return (runs = on);
    });
  }
  /** Changes the order, and everything glides from where it was. */
  function move(key: string, by: number) {
    const list = all().map(([, node]) => node), stood = list.map(start);
    for (const node of list) { off.delete(node); put(node, 0); }
    if (by) flushSync(() => onmove(key, by));
    list.forEach((node, i) => { const far = stood[i]! - start(node); if (Math.abs(far) > 0.5) glide(node, 0, far); });
  }

  const item = (key: string): Attachment<HTMLElement> => (node) => {
    nodes.set(key, node);
    const stop = new AbortController(), { signal } = stop;
    let pointer: number | undefined, from = { x: 0, y: 0 }, at = { x: 0, y: 0 }, wait: ReturnType<typeof setTimeout> | undefined, took = false, mine = 0, to = 0, list: { key: string; node: HTMLElement; place: number; long: number }[] = [], gap = 0, scroller: HTMLElement | undefined, base = 0, rolls = false;
    const scrolled = () => (scroller ? (side ? scroller.scrollLeft : scroller.scrollTop) : 0) - base;
    const step = () => {
      const me = list[mine]!, first = list[0]!.place, last = list.at(-1)!, low = first - me.place, high = last.place + last.long - me.place - me.long;
      const by = Math.min(high, Math.max(low, (side ? at.x - from.x : at.y - from.y) + scrolled()));
      off.delete(node); put(node, by); link.run(() => false);
      const middle = me.place + by + me.long / 2;
      to = list.reduce((sum, one, i) => sum + Number(i !== mine && one.place + one.long / 2 < middle + (i > mine ? me.long / 2 : -me.long / 2)), 0);
      list.forEach((one, i) => { if (i !== mine) glide(one.node, i > mine && i <= to ? -(me.long + gap) : i < mine && i >= to ? me.long + gap : 0); });
    };
    /** At the end of what scrolls it goes on by itself. */
    const roll = () => {
      if (rolls || !scroller) return;
      rolls = true;
      const run = () => {
        if (held !== key || !scroller) return void (rolls = false);
        const box = scroller.getBoundingClientRect(), hand = side ? at.x : at.y, low = side ? box.left : box.top, high = side ? box.right : box.bottom, near = 32;
        const by = hand < low + near ? -6 : hand > high - near ? 6 : 0;
        if (by) { if (side) scroller.scrollLeft += by; else scroller.scrollTop += by; step(); }
        requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    };
    const take = () => {
      const sorted = all();
      list = sorted.map(([its, one]) => ({ key: its, node: one, place: start(one) - now(one), long: long(one) }));
      mine = to = list.findIndex((one) => one.key === key);
      gap = list.length > 1 ? list[1]!.place - list[0]!.place - list[0]!.long : 0;
      scroller = undefined;
      for (let up = node.parentElement; up; up = up.parentElement) { const flow = getComputedStyle(up)[side ? 'overflowX' : 'overflowY']; if (flow === 'auto' || flow === 'scroll') { scroller = up; break; } }
      base = 0; base = scrolled(); took = true; held = key; step(); roll();
    };
    const drop = () => { clearTimeout(wait); pointer = undefined; if (held !== key) return; held = undefined; move(key, to - mine); };
    node.addEventListener('pointerdown', (event) => {
      if (event.button || pointer !== undefined || (event.target as Element).closest('[data-still]')) return;
      took = false; pointer = event.pointerId; from = at = { x: event.clientX, y: event.clientY };
      const grip = !!(event.target as Element).closest('[data-grip]');
      if (grip) { event.preventDefault(); take(); } else if (event.pointerType === 'touch') wait = setTimeout(take, waits.holds);
    }, { signal });
    addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      at = { x: event.clientX, y: event.clientY };
      if (held === key) return step();
      const touch = event.pointerType === 'touch';
      if (Math.hypot(at.x - from.x, at.y - from.y) > (touch ? moves.swipes : moves.drags)) (touch ? drop : take)();
    }, { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, (event) => { if (event.pointerId === pointer) drop(); }, { signal });
    // What was dragged was not pressed.
    node.addEventListener('click', (event) => { if (took) { event.preventDefault(); event.stopPropagation(); took = false; } }, { signal, capture: true });
    node.addEventListener('dragstart', (event) => event.preventDefault(), { signal });
    node.addEventListener('touchmove', (event) => { if (held === key) event.preventDefault(); }, { signal, passive: false });
    node.addEventListener('contextmenu', (event) => { if (held === key) event.preventDefault(); }, { signal, capture: true });
    return () => { stop.abort(); clearTimeout(wait); nodes.delete(key); off.delete(node); if (held === key) held = undefined; };
  };
  /** The arrow keys on its grip do the same. */
  const keys = (key: string) => (event: KeyboardEvent) => {
    const by = ({ ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 } as Record<string, number>)[event.key], list = all(), i = list.findIndex(([its]) => its === key);
    if (!by || !list[i + by]) return;
    event.preventDefault(); event.stopPropagation();
    const had = document.activeElement as HTMLElement | null;
    move(key, by); had?.focus({ preventScroll: true });
  };
  return { item, keys, move, get held() { return held; } };
}
