import { untrack } from 'svelte';
import { drawn, lifted } from './materials';
import { tintOf } from './answer.svelte';
import { useHighlight } from './highlight';
import { colourOf, useTheme } from './theme';
import { bodyOf, inkStyle, plainShapes, sizedShadow } from './liquid-glass/plain';
import { seenAs } from './liquid-glass/seen';
import { useMaterialScene, useRunning } from './liquid-glass/scene-context';
import { moves } from '../tokens/hands';
import { capture, clickGuard, controlDragPad, controlSurface, pointIn, rectIn, reducedMotion } from './liquid-glass/control-surface.svelte';
import { createLensMachine, lensRoom, lensShapes, type LensLayout, type LensMachine } from './liquid-glass/vendor/motion/lens';
import { resolveColor } from './liquid-glass/vendor/core/color';
import type { Rgba, Shape } from './liquid-glass/vendor/protocol';
import type { GlassSurfaceHandle, Rect } from './liquid-glass/vendor';
import { carries, laid } from './carried';
import { handSpeed } from './hand';
import { pointed } from './pointed';
import { reaches } from './reaches';
import { resized } from './resized';

type Point = { x: number; y: number };
const CLEAR: Rgba = [0, 0, 0, 0];

/**
 * The second of the two physics: clear glass that travels over a few choices. Held, it comes up out of the glass below,
 * follows the hand and colours what it passes over. At the end of its path it takes the glass below along.
 *
 * `view` is what scrolls in it when there are more than fit. Then the clear glass stands still in the middle, and the choices flow under it.
 * What a choice says is only ever in its own colour. The glass turns from the tint of the one into that of the other on its way.
 * `upright`, they stand under each other. Everything here is worked out as if they lay side by side, and turned on its way in and out.
 * `live`, a hand anywhere on it takes the clear glass there at once, and each one it comes to is chosen. What is chosen from outside then only slides.
 * `track` is the box of glass, `choices` finds what can be chosen in it, in order. Attach `answer` to the track.
 * Call it while the piece is being made.
 */
export function useJelly({ track, view, lists = () => 1, choices, colours, at, pick, flow, upright = () => false, live = () => false, joins = () => false, onhold }: {
  track: () => HTMLElement | undefined;
  view?: () => HTMLElement | undefined;
  choices: (track: HTMLElement) => HTMLElement[];
  /** How many times the same choices stand in `view`, for a row that goes round. */
  lists?: () => number;
  /** A colour of its own per choice, for while it is chosen. Without one it is `--highlight`. */
  colours?: () => (string | undefined)[];
  /** Which one is chosen, or -1. */
  at: () => number;
  pick: (index: number) => void;
  /** A mouse takes the choices along by so many px, and lets go of them at a speed, per second. A finger scrolls by itself. */
  flow?: { by: (px: number) => void; land: (speed: number) => void };
  upright?: () => boolean;
  live?: () => boolean;
  /** It flows into another glass of its group, or out of it. Only then the group draws it: what it says goes along with its own glass and not with that of a group. */
  joins?: () => boolean;
  /** A hand is on it, or has let go. */
  onhold?: (on: boolean) => void;
}) {
  /** What is up and down lies left and right in here, and the other way round. */
  const lie = <Box extends Rect>(r: Box): Box => (upright() ? { ...r, x: r.y, y: r.x, width: r.height, height: r.width } : r);
  const lieAt = (p: Point): Point => (upright() ? { x: p.y, y: p.x } : p);
  const stand = (shape: Shape): Shape => (upright() ? { ...shape, rect: lie(shape.rect), radii: [shape.radii[0], shape.radii[3], shape.radii[2], shape.radii[1]], ...(shape.give && { give: [shape.give[1], shape.give[0]] }) } : shape);
  let machine: LensMachine | undefined, layout: LensLayout | undefined, items: HTMLElement[] = [];
  /** Where the words lie in the bar. */
  let spot: Point = { x: 0, y: 0 };
  let room = $state.raw({ lensHeight: 0, overhang: 0, overhangY: 0 });
  let pointer: number | undefined, over: number | null = null, down = false, passed = -1;
  const guard = clickGuard(), highlight = useHighlight(), here = useTheme();
  $effect(() => { highlight(); untrack(() => glass.wake()); });

  /** The bar is glass or it is not, and then what travels in it is not either. */
  const bar = $derived(drawn('glass', undefined, undefined, undefined, 1, { grouped: joins(), of: here() })), flat = $derived(!!bar.plain);
  /** What comes up under a hand, and the colour what is chosen has when it has none of its own. */
  const up = $derived(lifted(here())), own = $derived.by(() => { const { kind, tint, amount, opacity } = here().controls; return tint === 'light' || tint === 'dark' || !(kind === 'glass' ? amount : opacity) ? undefined : colourOf(tint); });
  let boxes = $state.raw<ReturnType<typeof plainShapes>>();
  const pane = controlSurface(() => (up.plain ? undefined : boxes?.pane), () => ({ ...up, body: false, radius: 'capsule', steady: true, ...room }), undefined, false, false);
  $effect.pre(() => { boxes?.lens(up.plain); });
  $effect.pre(() => { const node = track(), { ink } = bar; if (node) inkStyle(node, ink); });
  $effect(() => { void [up, own]; untrack(() => glass.wake()); });
  $effect.pre(() => {
    const node = track();
    if (!node || !flat) return;
    const made = (boxes = plainShapes(node));
    return () => { boxes = undefined; made.remove(); };
  });
  /** The bar as the glass that stands over it sees it. */
  const scene = useMaterialScene(), running = useRunning();
  let sight = $state.raw<GlassSurfaceHandle>();
  $effect(() => {
    const node = track(), owner = scene?.(), whole = boxes?.whole;
    if (!node || !flat || !owner || !whole || !running()) return;
    const still = sizedShadow(whole), handle = (sight = owner.addSurface(node, { ...untrack(() => seenAs(bar.plain!, whole)), radius: 'capsule' }));
    untrack(() => glass.wake());
    return () => { still(); handle.remove(); sight = undefined; };
  });
  $effect(() => { if (sight && bar.plain && boxes) sight.update(seenAs(bar.plain, boxes.whole)); });
  $effect.pre(() => { const node = track(), least = bar.plain?.least ?? bar.least; if (bar.plain) boxes?.body(bar.plain); if (!node || least === undefined) return; node.style.setProperty('--least', `${least}%`); return () => { node.style.removeProperty('--least'); }; });

  const glass: ReturnType<typeof controlSurface> = controlSurface(track,
    () => ({ adaptive: undefined, keepsTone: undefined, ...bar, body: true, radius: 'capsule', labelsInGlass: true, steady: true, ...room }),
    (now, dt, handle) => {
      const node = track();
      if (!node || !machine || !layout || !handle) return false;
      const frame = machine.advance(dt, now);
      const own = tones(node), lead = middle(frame.lens);
      const colour = own[0]?.colour, rest = parseFloat(getComputedStyle(node).getPropertyValue('--opacity-rest')) / 100;
      const chosenInk = colour ? [colour[0], colour[1], colour[2], rest] as const : undefined;
      const shapes = lensShapes(frame, { bar: 'capsule', segment: null, restBar: layout.bar, selectionColor: chosenInk, selectionInks: upright() ? undefined : inksOf(own), lensTint: blend(own.map(({ glass }) => glass), lead), tabBar: true }).map(stand);
      // What lies on it, like snow, goes along when it grows or is pulled.
      reaches(node, shapes[0]!.rect, lie(layout.bar));
      // And so does what is said in it.
      const words = view?.();
      if (words) carries(words, handle, shapes[0]!.rect, lie(layout.bar), spot);
      // The same steps as everything else: on is one, pointed at is one more, held is three. by hand: steps, see tokens/ink.css
      const steps = down && machine.dragging ? 3 : 1 + Number(over !== null && over === machine.selected);
      const chosen = blend(own.map(({ tint }) => tint(steps)), lead), pointed = resolveColor(tintOf(1, node)!, node);
      const pills = shapes.filter(({ role }) => role === 'pill');
      const isOver = (shape: (typeof shapes)[number]) => frame.hoverPill && shape === pills[0];
      const all = shapes.map((shape) => shape.role === 'pill' ? isOver(shape) ? { ...shape, alpha: frame.hoverAlpha, tint: pointed } : { ...shape, tint: chosen }
        // On a bar of glass what is no glass is a tint in it, under the words.
        : shape.role === 'lens' && up.plain && !flat ? { ...shape, role: 'pill' as const, tint: solid(up.plain), lift: 0, magnify: 1 } : shape);
      if (flat && !up.plain) pane.setShapes(all.filter(({ role }) => role === 'lens').map((shape) => ({ ...shape, selectionLens: undefined, selectionInks: undefined })), 'jelly');
      if (flat) sight?.setShapes(all.filter(({ role }) => role === 'body'), 'jelly');
      if (flat) boxes?.draw(all.map((shape, index) => ({ shape, as: shapes[index].role === 'lens' ? (up.plain ? 'lens' : undefined) : shapes[index].role === 'body' ? 'body' : isOver(shapes[index]) ? 'hover' : 'pill' })));
      else glass.setShapes(all, 'jelly');
      return frame.moving;
    }, false, () => joins());

  /** A body that is no glass, as the one tint a glass bar takes for it. */
  const solid = (plain: NonNullable<typeof up.plain>) => resolveColor(bodyOf(plain)!, document.documentElement);
  const middle = (box: Rect) => box.x + box.width / 2;
  /** The ink of each choice while it is chosen, its tint for so many steps, and what it gives the clear glass: nothing without a colour of its own. */
  const tones = (node: HTMLElement) => {
    // Those of one colour are the same one, read once: a bar with every letter in it asked the page for each of them in every picture.
    const known = new Map<string | undefined, { colour: Rgba | null; tint: (steps: number) => Rgba | null; glass: Rgba | null }>();
    return items.map((_, index) => {
      const mine = colours?.()[index], had = known.get(mine);
      if (had) return had;
      const tints = new Map<number, Rgba | null>(), tint = (steps: number) => { let one = tints.get(steps); if (one === undefined) tints.set(steps, (one = resolveColor(tintOf(steps, node, mine ?? own)!, node))); return one; };
      // by hand: the same
      const made = { colour: resolveColor(mine ?? 'var(--highlight)', node), tint, glass: mine ? tint(3) : up.lens ? resolveColor(up.lens, node) : CLEAR };
      known.set(mine, made);
      return made;
    });
  };
  let inks: { to: number; color: Rgba }[] | undefined, known = '';
  /** Where the ink of one choice ends and that of the next begins: halfway between them. The same list as long as nothing changes. */
  function inksOf(own: ReturnType<typeof tones>) {
    if (!colours?.().some(Boolean)) return undefined;
    const order = layout!.segments.map((r, index) => ({ r, color: own[index].colour })).filter((one): one is { r: Rect; color: Rgba } => !!one.color && one.r.width > 0).sort((a, b) => a.r.x - b.r.x);
    const next = order.map(({ r, color }, i) => ({ to: i + 1 < order.length ? (r.x + r.width + order[i + 1].r.x) / 2 : layout!.bar.width, color })).filter(({ color }, i, all) => color !== all[i + 1]?.color);
    const key = JSON.stringify(next);
    if (key !== known) { known = key; inks = next; }
    return inks;
  }
  /** The colour at `x`, between those of the choices on either side of it. Weighed by how much there is of each, so nothing turns grey on the way to clear. */
  function blend(all: (Rgba | null)[], x: number): Rgba | null {
    const spots = layout!.segments.map(middle), order = spots.map((_, index) => index).sort((a, b) => spots[a] - spots[b]);
    const next = order.findIndex((index) => spots[index] >= x);
    if (next < 0) return all[order.at(-1)!];
    const b = order[next], a = order[Math.max(0, next - 1)], from = all[a], to = all[b];
    if (!from || !to || from === to) return to;
    const share = Math.max(0, (x - spots[a]) / (spots[b] - spots[a] || 1)), alpha = from[3] + (to[3] - from[3]) * share;
    const mix = (i: 0 | 1 | 2) => (alpha ? (from[i] * from[3] * (1 - share) + to[i] * to[3] * share) / alpha : 0);
    return [mix(0), mix(1), mix(2), alpha];
  }

  /** There are more than fit, so a hand on it scrolls and only a press chooses. */
  let scrolls = $state(false), left = 0;
  /** Where a mouse took hold of the row, and since when it goes along. */
  let hold: { from: number; at: number; goes: boolean } | undefined;
  const hand = handSpeed();
  const off = (item: HTMLElement | undefined) => !item || item.matches(':disabled, [aria-disabled="true"]');
  /** What is out of sight has no width, so nothing is drawn outside the glass. */
  const inSight = (r: Rect, wide: number): Rect => { const x = Math.min(wide, Math.max(0, r.x)); return { ...r, x, width: Math.max(0, Math.min(wide, r.x + r.width) - x) }; };
  /** `jump`: the same choice stands somewhere else now, and nobody should see it get there. */
  function measure(jump = false) {
    const node = track();
    if (!node?.offsetWidth) return;
    items = choices(node);
    const row = view?.();
    const up = upright();
    scrolls = !!row && (up ? row.scrollHeight / lists() > row.clientHeight + 1 : row.scrollWidth / lists() > row.clientWidth + 1);
    const long = up ? node.offsetHeight : node.offsetWidth, place = (item: HTMLElement) => lie(laid(row, rectIn(item, node)));
    if (row) spot = { x: row.offsetLeft, y: row.offsetTop };
    layout = {
      bar: lie({ x: 0, y: 0, width: node.offsetWidth, height: node.offsetHeight }),
      segments: items.map((item): Rect => (scrolls ? inSight(place(item), long) : place(item))),
      disabled: items.map(off),
      dpr: devicePixelRatio || 1,
    };
    if (!items.length) return;
    const index = Math.max(0, at()), locked = scrolls && lists() > 1, now = (up ? row?.scrollTop : row?.scrollLeft) ?? 0;
    if (!jump) machine?.flow(now - left);
    left = now;
    if (!machine) machine = createLensMachine(layout, index, { profile: 'tabBar', calm: true, steps: live(), reducedMotion });
    else {
      machine.layout(layout);
      if (index !== machine.selected || jump) machine.select(index, !jump, undefined, !live());
    }
    machine.hold(locked);
    const lying = lensRoom(layout, 'tabBar'), next = up ? { ...lying, overhang: lying.overhangY, overhangY: lying.overhang } : lying;
    if (next.lensHeight !== room.lensHeight || next.overhang !== room.overhang || next.overhangY !== room.overhangY) room = next;
    glass.wake();
  }

  const under = ({ x, y }: Point) => (y < 0 || y > (layout?.bar.height ?? 0) ? -1 : nearest(x));
  /** The gaps between and around them belong to the nearest. */
  function nearest(x: number) {
    let best = -1, far = Infinity;
    layout?.segments.forEach((r, i) => {
      const off = Math.max(r.x - x, x - r.x - r.width);
      if (off < far) { far = off; best = i; }
    });
    return best;
  }
  function start(point: Point) {
    if (!glass.scene || glass.scene.error) return false;
    measure();
    const index = nearest(point.x);
    if (!machine || index < 0 || off(items[index])) return false;
    down = true; passed = index;
    onhold?.(true);
    if (live() && !scrolls && index !== machine.selected) { machine.select(index, true, undefined, false); pick(index); }
    machine.press(index, point);
    if (scrolls && flow) {
      hold = { from: point.x, at: point.x, goes: false };
      hand.at(point.x);
      if (index === machine.selected) machine.up(true);
    }
    glass.wake();
    return true;
  }
  function move(point: Point) {
    machine?.move(point);
    if (live() && !hold && down) { const index = nearest(point.x); if (index !== passed && !off(items[index])) { passed = index; pick(index); } }
    if (hold) {
      hand.at(point.x);
      // A press that trembles is still a press.
      if (!hold.goes && Math.abs(point.x - hold.from) > moves.drags) { hold.goes = true; machine?.up(true); }
      if (hold.goes) { flow!.by(hold.at - point.x); hold.at = point.x; }
    }
    glass.wake();
  }
  function end(commit: boolean) {
    pointer = undefined; down = false;
    onhold?.(false);
    const row = hold, speed = hand.letGo() ?? 0;
    hold = undefined;
    if (!machine?.touching) return;
    if (row) {
      machine.release(false);
      if (commit) guard.mark();
      if (row.goes || !commit) flow!.land(commit ? -speed : 0); else { machine.up(false); pick(nearest(row.from)); }
      return glass.wake();
    }
    const next = machine.release(commit);
    if (commit) { guard.mark(); pick(next); } else if (live()) machine.select(Math.max(0, at()), true, undefined, false);
    glass.wake();
  }
  function point(index: number | null) {
    if (over === index) return;
    over = index;
    machine?.hover(index);
    machine?.raise(index !== null);
    glass.wake();
  }
  const padded = controlDragPad(track, () => !scrolls, { down: (spot) => start(lieAt(spot)), move: (spot) => move(lieAt(spot)), up: end });

  $effect(() => {
    const node = track();
    if (!node || !glass.handle) return;
    const sized = () => measure();
    let still = () => {};
    const watch = () => { still(); still = resized(sized, node, ...choices(node)); };
    const list = new MutationObserver(() => { watch(); measure(); });
    watch();
    list.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });
    untrack(measure);
    const stop = new AbortController(), { signal } = stop;
    // Where the mouse is, and whether that counts.
    let last: Point | undefined, near = false;
    const aim = () => { if (!last) return; const next = under(last); point(next < 0 || off(items[next]) ? null : next); };
    const mine = (event: PointerEvent) => event.pointerId === pointer;
    node.addEventListener('pointerdown', (event) => {
      // With a key held down a link opens somewhere else, and that is the browser's.
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || pointer !== undefined || ((padded() || scrolls) && event.pointerType === 'touch') || !start(lieAt(pointIn(event, node)))) return;
      pointer = event.pointerId;
      capture(node, event);
    }, { signal });
    node.addEventListener('pointermove', (event) => {
      const spot = lieAt(pointIn(event, node));
      if (mine(event)) move(spot);
      if (event.pointerType === 'mouse') { last = spot; if (near) aim(); }
    }, { signal });
    const past = pointed(node, (is) => { near = is; if (is) aim(); else { last = undefined; if (pointer === undefined) point(null); } });
    node.addEventListener('pointerup', (event) => {
      if (!mine(event)) return;
      end(true);
      if (!near) point(null);
    }, { signal });
    for (const name of ['pointercancel', 'lostpointercapture'] as const) node.addEventListener(name, (event) => { if (mine(event)) { end(false); point(null); } }, { signal });
    view?.()?.addEventListener('scroll', () => measure(), { signal, passive: true });
    return () => { stop.abort(); past(); still(); list.disconnect(); };
  });
  $effect(() => {
    const index = at();
    untrack(() => { if (machine && index >= 0 && index !== machine.selected) machine.select(index, true, undefined, !live()); glass.wake(); });
  });

  return {
    /** The chosen one stands somewhere else now, as when a row that goes round starts over. */
    place: (jump = true) => measure(jump),
    get scrolls() { return scrolls; },
    /** The choices flow under the glass, so it is clear. Or they have landed. */
    flows: (on: boolean) => { machine?.up(on); glass.wake(); },
    /** Whether this click is the tail of a press that has already chosen. */
    done: () => guard.consume(),
  };
}
