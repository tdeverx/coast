import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { GlassScene } from './liquid-glass/vendor';
import { useMaterialScene } from './liquid-glass/scene-context';
import { moves } from '../tokens/hands';
import { createSpring, cubicBezier, springSet, springTo, stepSpring } from './liquid-glass/vendor';
import { scrolled } from './pointed';
import { blurring } from './blurring';
import { stretched } from './liquid-glass/vendor/motion/physics';
import { rebound, type Way } from './liquid-glass/press-surface';
import { handSpeed } from './hand';
import { joinedTo, placeOf } from './liquid-glass/surface-context';
import { blursBehind, partly } from './liquid-glass/plain';
import { motions, springOf, type MotionName, type Moves } from '../tokens/motion';

/** Moves something on by `dt` seconds and writes it down. Returns whether it goes on. */
export type Step = (dt: number) => boolean;
export type Link = ReturnType<typeof linkTo>;

/** How far each scroller was shifted in all, by `link.shift`. Whoever is scrolling it meanwhile goes along. */
const shifts = new WeakMap<Element, number>();
export const shifted = (scroller: Element) => shifts.get(scroller) ?? 0;

/** by hand: how many pictures in a row a place has to stand still for, before a glide that `settles` lets go of it. */
const SETTLED = 12;

/** One step for every picture the screen shows, with no glass drawn along. Also for what only watches, like `watchDevice`. */
export function frames(step: Step) {
  let last = performance.now();
  const tick = (now: number) => {
    const on = step(Math.max(0, now - last) / 1000);
    last = now;
    if (on) frame = requestAnimationFrame(tick);
  };
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/**
 * The one way anything moves here. A CSS transition is run by the browser on its own, and the glass, which
 * draws what it reads from the page, comes after it. A step linked to the glass is taken first, then the glass
 * reads the page and draws, all before the screen shows either. So the two are always the same moment.
 */
export function linkTo(scene: () => GlassScene | undefined) {
  const link = {
    /** The person asked for no movement. */
    get still() { return scene()?.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches; },
    /** There is glass to stay in step with. */
    get drawn() { const glass = scene(); return !!glass && !glass.error && !glass.resting; },
    /**
     * Takes a step with every picture of the glass until it is done. Gives back a way to stop early.
     * `places` is false for one that changes how something looks and not where anything is, which is less work.
     */
    run(step: Step, { places = true } = {}) {
      const glass = scene();
      if (glass) {
        const stop = glass.animate((_, dt) => {
          const on = step(dt);
          if (!on) stop();
          return on;
        }, { movesLayout: places });
        return stop;
      }
      // Until there is glass, or when there is none, only the page moves.
      return frames(step);
    },
    /** For a scroll: this has just been scrolled, draw the glass there now. */
    moved(scrollers: Element[]) {
      const glass = scene();
      for (const scroller of scrollers) scrolled(scroller);
      if (glass && !glass.error) glass.syncScroll(scrollers);
    },
    /** What stands above has another height, so the scroller goes along and nobody sees anything move. A glide on its way goes on from there. */
    shift(scroller: Element, by: number) {
      const from = scroller.scrollTop;
      scroller.scrollTo({ top: from + by, behavior: 'instant' });
      shifts.set(scroller, shifted(scroller) + scroller.scrollTop - from);
      link.moved([scroller]);
    },
    /** For a scroll that glides: each step scrolls and then says `moved`, which draws the glass. */
    glide: frames,
    /**
     * Scrolls down or up to a place, on push. `to` is asked again with every step, for a place that moves meanwhile. Someone else who scrolls takes over. `done` hears when it has stopped by itself. Gives back a way to stop early. With `settles` it stays with a place that goes on moving once it is there, until that stands still, for a page still growing to its height.
     */
    glideTo(scroller: HTMLElement, to: () => number, done = () => {}, settles = false) {
      let from = scroller.scrollTop, before = shifted(scroller);
      const clock = springClock('push');
      const place = (top: number) => { scroller.scrollTo({ top, behavior: 'instant' }); link.moved([scroller]); return scroller.scrollTop; };
      if (link.still && !settles) { place(to()); done(); return () => {}; }
      let quiet = 0;
      if (link.still) clock.set(1);
      clock.to(1, scroller);
      let at = from;
      return frames((dt) => {
        const by = shifted(scroller) - before;
        before += by; from += by; at += by;
        if (Math.abs(scroller.scrollTop - at) > 1) { done(); return false; }
        const last = at, moving = clock.step(dt);
        at = place(from + (to() - from) * clock.value);
        quiet = moving || Math.abs(at - last) > 0.5 ? 0 : quiet + 1;
        const on = moving || (settles && quiet < SETTLED);
        if (!on) done();
        return on;
      });
    },
  };
  return link;
}

/** The link to the glass a piece stands in. Call it while the piece is being made. */
export const useLink = () => linkTo(useMaterialScene() ?? (() => undefined));

/** How something gets from 0 to 1. Turned round halfway, it carries on from where it is. `speed` is that of a finger that let go of it. */
export type Clock = { readonly value: number; readonly speed: number; to(target: number, node: Element, speed?: number): void; set(value: number): void; step(dt: number): boolean };

export function springClock(name: MotionName, moves?: Moves): Clock {
  const feel = springOf(name, moves), spring = createSpring();
  return {
    get value() { return spring.value; },
    get speed() { return spring.velocity; },
    to: (target, _, speed) => springTo(spring, target, feel, speed),
    set: (value) => springSet(spring, value),
    step: (dt) => stepSpring(spring, dt),
  };
}

/** `--motion`, for an answer in place, like the tint of glass. Nothing comes or goes on it. */
export function answerClock(): Clock {
  let value = 0, from = 0, target = 0, passed = 0, length = 0;
  let curve: [number, number, number, number] = [0, 0, 1, 1];
  return {
    get value() { return value; },
    speed: 0,
    to(next, node) {
      const token = getComputedStyle(node).getPropertyValue('--motion');
      const [, time, unit] = /([\d.]+)(m?s)/.exec(token) ?? [];
      const points = /cubic-bezier\(([^)]+)\)/.exec(token)?.[1].split(',').map(Number);
      length = Number(time ?? 0) / (unit === 'ms' ? 1000 : 1);
      // by hand: a curve has four numbers
      if (points?.length === 4) curve = points as typeof curve;
      from = value; target = next; passed = 0;
    },
    set(next) { value = target = next; },
    step(dt) {
      passed += dt;
      value = passed >= length ? target : from + (target - from) * cubicBezier(curve, passed / length);
      return value !== target;
    },
  };
}

/** `start` is asked where it sets off from: how far it is by now, and what it said the last time. `rest` clears what only counts on the way. */
type Write = { start(node: HTMLElement, value: number, last: unknown): unknown; between(node: HTMLElement, share: number, away: unknown): void; rest?(away: unknown): void; property: string };
const within = (share: number) => Math.min(1, Math.max(0, share));

/** The place in its CSS, one part per direction, each a number and its unit. */
const slide: Write = {
  property: 'translate',
  start: (node, value, last) => (value ? last : getComputedStyle(node).translate.split(' ').map((part) => [parseFloat(part) || 0, /[a-z%]+$/.exec(part)?.[0] ?? 'px'] as const)),
  between(node, share, away) {
    const parts = away as (readonly [number, string])[];
    node.style.translate = parts.map(([far, unit]) => `${(far * (1 - share)).toFixed(3)}${unit}`).join(' ');
  },
};
const fade: Write = {
  property: 'opacity',
  start: (node, _, last) => { if (last) fade.rest!(last); return blursBehind(node) ? partly(node) : undefined; },
  between(node, share, parts) { if (isPartly(parts)) parts.at(within(share)); else node.style.opacity = within(share).toFixed(4); },
  rest(parts) { if (isPartly(parts)) parts.clear(); },
};

/** Hands how far it is, from 0 to 1, to its CSS (`--here`) and to whoever draws it. */
const deepen = (hear: (share: number) => void): Write => ({
  property: '--here',
  start: () => undefined,
  between(node, share) {
    const now = within(share);
    node.style.setProperty('--here', now.toFixed(4));
    hear(now);
  },
});

/** How far out of focus something is, by as far as refocus travels. 1 is sharp. */
export function outOfFocus(share: number) {
  const off = Math.max(0, 1 - share) * motions.refocus.travel;
  return off < 0.05 ? 'none' : `blur(${off.toFixed(2)}px)`;
}
const GLASS = '[data-coast-liquid-material]';
/** What can go out of focus in something: never glass itself, only what stands in it or beside it. */
function soft(node: HTMLElement): HTMLElement[] {
  if (node.matches('canvas, [data-lg-ignore]')) return [];
  if (!node.matches(GLASS) && !node.querySelector(GLASS)) return [node];
  return [...node.children].flatMap((part) => (part instanceof HTMLElement ? soft(part) : []));
}
/** Comes and goes as a whole, glass and all, and what is not glass is out of focus meanwhile. */
type Partly = ReturnType<typeof partly>;
const isPartly = (parts: unknown): parts is Partly => !!parts && typeof parts === 'object' && 'clear' in parts;
const focus: Write = {
  property: 'opacity',
  start: (node, _, last) => { if (last) focus.rest!(last); return blursBehind(node) ? partly(node) : soft(node); },
  between(node, share, parts) {
    const blur = outOfFocus(share);
    if (isPartly(parts)) return parts.at(within(share), blur);
    // Text and icons ease their own blur when they are pressed. Here it is told with every picture.
    for (const part of parts as HTMLElement[]) { if (part.dataset.share !== undefined) part.style.transition = 'none'; blurring(part, blur); }
    node.style.opacity = within(share).toFixed(4);
  },
  rest(parts) { if (isPartly(parts)) parts.clear(); else for (const part of parts as HTMLElement[]) for (const name of ['filter', 'will-change', 'transition']) part.style.removeProperty(name); },
};
/** The same for whoever has a clock of their own, like two pages that change places. */
export const inFocus = focus;

/**
 * One after the other: whatever in it says `data-arrives` and is in sight comes from a little lower, each a step after
 * the one before. How far and how long after belongs to the movement. For a page or a side that comes in as a whole.
 */
function inOrder(link: Link, view: HTMLElement, name: MotionName) {
  const { travel, step } = motions[name];
  let rows: { node: HTMLElement; clock: Clock; wait: number; parts?: Partly }[] | undefined, passed = 0;
  const clear = (node: HTMLElement) => { for (const style of ['translate', 'opacity']) node.style.removeProperty(style); };
  const stop = link.run((dt) => {
    // Asked once it moves: until then it may still be scrolling to where it starts.
    rows ??= [...view.querySelectorAll<HTMLElement>('[data-arrives]')]
      .filter((node) => { const { top, bottom } = node.getBoundingClientRect(); return bottom > 0 && top < innerHeight && node.checkVisibility({ visibilityProperty: true }); })
      .map((node, i) => { const clock = springClock(name, 'look'); clock.to(1, node); return { node, clock, wait: (i * step) / 1000, parts: blursBehind(node) ? partly(node) : undefined }; });
    passed += dt;
    rows = rows.filter(({ node, clock, wait, parts }) => {
      const on = passed < wait || clock.step(Math.min(dt, passed - wait));
      if (!on) { clear(node); parts?.clear(); return false; }
      node.style.translate = `0 ${((1 - clock.value) * travel).toFixed(2)}px`;
      if (parts) parts.at(within(clock.value)); else node.style.opacity = within(clock.value).toFixed(4);
      return true;
    });
    return rows.length > 0;
  });
  return () => { stop(); rows?.forEach(({ node, parts }) => { clear(node); parts?.clear(); }); };
}

/** `came` hears when it stands in its place, `gone` when it is out of sight. `rows` lets what is in it arrive in order. */
type Also = { came?: () => void; gone?: () => void; rows?: boolean };

/** Here, away, or held somewhere between the two by a finger, from 0 to 1. Let go, it carries on from there. */
export type Here = boolean | number;

function comeAndGo(link: Link, on: MotionName, write: Write, here: () => Here, { came, gone, rows }: Also = {}): Attachment<HTMLElement> {
  return (node) => {
    const clock = springClock(on, write === slide ? 'way' : 'look'), hand = handSpeed();
    let away: unknown, fresh = true, begun = false, halt = () => {};
    const rest = (there: boolean) => {
      begun = there;
      // Away, its CSS has the say again, so a screen that changes size meanwhile changes nothing here.
      if (!there) for (const name of [write.property, 'opacity', 'visibility']) node.style.removeProperty(name);
      write.rest?.(away);
      node.style.removeProperty('will-change');
      (there ? came : gone)?.();
    };
    $effect(() => {
      const target = Number(here()), there = target > 0;
      if (!there && clock.value === 0) {
        fresh = false;
        // Sent away again before its first picture: nothing moves, so nothing else would say that it is gone, and all of it would stay on the page unseen.
        if (begun) rest(false);
        return;
      }
      const anew = clock.value === 0;
      away = write.start(node, clock.value, away);
      node.style.visibility = 'visible';
      begun = true;
      if (target > 0 && target < 1) {
        clock.set(target); hand.at(target);
        return link.run(() => { write.between(node, target, away); return false; });
      }
      if (fresh || link.still) {
        fresh = false;
        clock.set(target);
        write.between(node, target, away);
        return rest(there);
      }
      // Told so, the browser takes it for see-through already, and what blurs in it would stop.
      if (!isPartly(away)) node.style.willChange = write.property;
      if (rows && anew) { halt(); halt = inOrder(link, node, on); }
      clock.to(target, node, hand.letGo());
      return link.run((dt) => {
        const on = clock.step(dt);
        write.between(node, clock.value, away);
        if (!on) rest(there);
        return on;
      });
    });
    return () => halt();
  };
}

/**
 * A page of something that has pages, on push. 0 is here, 1 is away on the right, where a deeper one comes from, and -1 is
 * under a deeper one: a step to the left and faded. Going back undoes the same. What hears that it is `gone` is made anew the next time, so it comes from the right again,
 * or from under the one that leaves when `back` says so. `lies` hears that it is out of sight under a deeper one.
 */
function pageOf(link: Link, where: () => -1 | 0 | 1, gone?: () => void, back?: () => boolean, lies?: () => void): Attachment<HTMLElement> {
  return (node) => {
    const clock = springClock('push'), { over, under } = motions.push;
    let fresh = true, halt = () => {}, parts: Partly | undefined;
    const write = () => {
      const at = clock.value;
      node.style.translate = `${(at * (at > 0 ? over : under) * 100).toFixed(3)}%`;
      // by hand: all there a little before it lies still
      const share = within((1 + at) * 1.25);
      if (parts) parts.at(share); else node.style.opacity = share.toFixed(4);
    };
    const rest = (to: number) => {
      parts?.clear(); parts = undefined;
      for (const name of ['will-change', 'translate', ...(to ? ['opacity', 'visibility'] : [])]) node.style.removeProperty(name);
      if (to < 0) lies?.();
      if (to && gone) { clock.set(1); gone(); }
    };
    $effect(() => {
      const to = where();
      if (to && Math.abs(clock.value) === 1) { fresh = false; if (to < 0) lies?.(); return; }
      if (!to && clock.value === 1 && back?.()) clock.set(-1);
      node.style.visibility = 'visible';
      parts?.clear(); parts = blursBehind(node) ? partly(node) : undefined;
      if (fresh || link.still) { fresh = false; clock.set(to); write(); return rest(to); }
      node.style.willChange = parts ? 'translate' : 'translate, opacity';
      if (clock.value === 1) { halt(); halt = inOrder(link, node, 'push'); }
      clock.to(to, node);
      return link.run((dt) => { const on = clock.step(dt); write(); if (!on) rest(to); return on; });
    });
    return () => halt();
  };
}

/** Something new: from the moment it is made it comes into focus where it is, on refocus. */
const arrive = (link: Link, late: () => boolean, grows = false): Attachment<HTMLElement> => (node) => untrack(() => {
  if (link.still || !late()) return;
  const clock = springClock('refocus', grows ? 'way' : 'look');
  clock.to(1, node);
  const parts = focus.start(node, 0, undefined);
  const write = () => { focus.between(node, clock.value, parts); if (grows) node.style.scale = within(clock.value).toFixed(4); };
  write();
  return link.run((dt) => {
    const on = clock.step(dt);
    if (on) write();
    else { focus.rest!(parts); for (const name of ['opacity', 'scale']) node.style.removeProperty(name); }
    return on;
  });
});

/** One that is gone from a list, as a picture of it that goes out of focus and small where it stood. Nobody can press it. */
function leaves(link: Link, node: HTMLElement) {
  if (link.still) return node.remove();
  const clock = springClock('refocus', 'look'), parts = focus.start(node, 1, undefined);
  clock.set(1); clock.to(0, node);
  link.run((dt) => {
    const on = clock.step(dt) && node.isConnected;
    if (on) { focus.between(node, clock.value, parts); node.style.scale = within(clock.value).toFixed(4); } else node.remove();
    return on;
  });
}

/**
 * Things in a list that stand elsewhere after it changed: each glides there from where it was, on push. `stood` says where each is on the screen
 * right now, asked before the change, and `go` brings them from there. `moved` hears every step, for what stands next to one of them.
 */
function shifting(link: Link, moved?: () => void) {
  const off = new Map<HTMLElement, { by: number; clock: Clock }>();
  const top = (node: HTMLElement) => node.getBoundingClientRect().top;
  let stop = () => {}, runs = false;
  const place = (node: HTMLElement) => { const one = off.get(node); node.style.translate = one ? `0 ${(one.by * (1 - one.clock.value)).toFixed(2)}px` : ''; };
  return {
    stood: (nodes: Iterable<HTMLElement>) => new Map([...nodes].map((node) => [node, top(node)])),
    go(stood: ReadonlyMap<HTMLElement, number>) {
      if (link.still) return;
      const nodes = [...stood.keys()].filter((node) => node.isConnected), now = nodes.map((node) => { const one = off.get(node); return top(node) - (one ? one.by * (1 - one.clock.value) : 0); });
      nodes.forEach((node, i) => {
        const by = stood.get(node)! - now[i]!;
        if (Math.abs(by) < 0.5) { if (off.delete(node)) place(node); return; }
        const clock = springClock('push');
        clock.to(1, node); off.set(node, { by, clock }); place(node);
      });
      if (runs || !off.size) return;
      runs = true;
      stop = link.run((dt) => {
        for (const [node, { clock }] of [...off]) { if (!clock.step(dt) || !node.isConnected) off.delete(node); place(node); }
        moved?.();
        runs = off.size > 0;
        return runs;
      });
    },
    stop: () => stop(),
  };
}

type Follows = { there?: () => void; pushes?: () => Iterable<Element> };

/**
 * Hands a number to its CSS and glides there whenever it changes. `there` hears when it has got there. `pushes` is the glass that goes along,
 * down by as many px: it stops like glass that has grown, and goes on a little the way it went (`rebound`).
 */
function follow(link: Link, clock: Clock, name: `--${string}`, read: () => number | undefined, unit: 'px' | 'deg' | '', { there, pushes }: Follows = {}): Attachment<HTMLElement> {
  return (node) => {
    let fresh = true, far = 0;
    const bounce = rebound(() => [...(pushes?.() ?? [])].map((glass) => [glass, { x: 0, y: far }] as const));
    // by hand: decimals
    const write = () => node.style.setProperty(name, `${clock.value.toFixed(unit ? 2 : 4)}${unit}`);
    $effect(() => {
      const next = read();
      // Nothing to follow: whatever comes next is there at once.
      if (next === undefined) return void (fresh = true);
      if (fresh || link.still) { const first = fresh; fresh = false; bounce.stop(); clock.set(next); write(); return first ? undefined : untrack(() => there?.()); }
      if (clock.value === next) return;
      const from = clock.value;
      far = next - from;
      if (pushes) bounce.go('stops', 0);
      clock.to(next, node);
      return link.run((dt) => {
        const on = clock.step(dt);
        write();
        if (pushes) bounce.step((clock.value - from) / far, clock.speed / far);
        if (!on) there?.();
        return on;
      });
    });
    return () => bounce.stop();
  };
}

/**
 * Hands its CSS a share from 0 to 1, to work out any length with, and glides there. A spring may go a little past either.
 * `hear` is told the share on the way, `gone` that it is back at 0. `carries` is glass that stands in it: it bounces the way glass does that
 * something splits off or joins (`rebound`). It gets the speed the middle of this had: growing it is carried on, shrinking it is hit.
 * `parts` is glass that is one at 1 and comes apart towards 0, all of it at once: `one` is what it is together, `of` what it comes apart into. It bounces
 * as any split and join, each by its own way: a thread pulls on them till it snaps, and back they run into `one` from both sides.
 * What moves inside glass has to carry the share itself: on something around the glass, the glass takes it for its own move and keeps the old picture.
 */
function share(link: Link, clock: Clock, name: `--${string}`, there: () => Here, { gone, hear, carries, parts }: { gone?: () => void; hear?: (share: number) => void; carries?: () => Element | null | undefined; parts?: () => { one: HTMLElement; of: HTMLElement[] } | undefined } = {}): Attachment<HTMLElement> {
  return (node) => {
    let fresh = true, held: boolean | undefined, way: Way = { x: 0, y: 0 }, pieces: (readonly [HTMLElement, Way])[] = [], one: HTMLElement | undefined;
    const hand = handSpeed(), write = (value = clock.value) => node.style.setProperty(name, value.toFixed(4)), tell = () => {
      write();
      for (const piece of parts?.()?.of ?? []) joinedTo.set(piece.closest<HTMLElement>('[data-lg-piece]') ?? piece, clock.value);
      hear?.(clock.value);
    };
    /** To 1, or back to 0. */
    let out = false;
    const bounce = rebound(() => {
      if (one) return out ? pieces.map(([, to]) => [one, { x: -to.x, y: -to.y }] as const) : [[one, { x: 0, y: 0 }] as const, ...pieces];
      const lead = carries?.(), to = out ? way : { x: -way.x, y: -way.y };
      return [lead, ...along(lead)].map((glass) => [glass, to] as const);
    }, { alone: true });
    const far = () => (out ? clock.value : 1 - clock.value);
    const go = (next: boolean) => {
      out = next;
      const split = parts?.();
      one = split?.one;
      if (split) {
        write(1); const from = split.of.map(middle); write(0); const to = split.of.map(middle); write();
        // The two that stand opposite each other come after each other: what one pushes, the other takes back, so what they run into is only squashed.
        const pair = (at: number) => Math.min(at, split.of.length - 1 - at);
        pieces = split.of.map((piece, at) => ({ piece, at })).sort((a, b) => pair(a.at) - pair(b.at)).map(({ piece, at }) => [piece, between(from[at], to[at])] as const);
        return bounce.go(out ? 'hits' : 'leaves', far());
      }
      if (!carries?.()) return bounce.stop();
      write(0); const from = middle(node); write(1); way = between(from, middle(node)); write();
      bounce.go(out ? 'stops' : 'hits', far());
    };
    const step = (speed: number) => { if (carries || parts) bounce.step(far(), out ? speed : -speed); };
    $effect(() => {
      const target = Number(there());
      // Held somewhere between the two by a finger.
      if (target > 0 && target < 1) {
        fresh = false; hand.at(target);
        if (target !== clock.value && held !== target > clock.value) untrack(() => go((held = target > clock.value)));
        clock.set(target);
        untrack(() => step(hand.speed()));
        return link.run(() => { tell(); return false; });
      }
      // What `gone` reads is no reason to come here again: it would hear that it has gone while it is about to come.
      if (fresh || link.still) { fresh = false; bounce.stop(); clock.set(target); tell(); if (!target) untrack(() => gone?.()); return; }
      held = undefined;
      untrack(() => go(!!target));
      clock.to(target, node, hand.letGo());
      return link.run((dt) => {
        const on = clock.step(dt);
        tell();
        step(clock.speed);
        if (!on && !target) gone?.();
        return on;
      });
    });
    return () => bounce.stop();
  };
}

const middle = (node: HTMLElement) => { const { x, y, width, height } = placeOf(node); return { x: x + width / 2, y: y + height / 2 }; };
const between = (from: Way, to: Way) => ({ x: to.x - from.x, y: to.y - from.y });

type Size = { wide: number; high: number };

/** The way glass goes when it takes another size: along each side by all it gains or loses there, to where its middle goes. Held in the middle, it goes nowhere. */
const grows = (moved: Way, more: Way): Way => {
  const by = (moved: number, more: number) => (Math.abs(moved) < 1 ? 0 : Math.sign(moved) * Math.abs(more));
  return { x: by(moved.x, more.x), y: by(moved.y, more.y) };
};

/** Glass that stands on its own and moves as one with this: what is in its group. */
function along(glass: Element | null | undefined) {
  const others = glass?.closest('[data-lg-group]')?.querySelectorAll<HTMLElement>('[data-lg-member]') ?? [];
  return [...others].filter((other) => other !== glass && !glass!.contains(other) && !other.contains(glass!) && !other.closest('[data-connected="true"]'));
}

/**
 * Hands its size to its CSS (`--own-wide`, `--own-high`, which nothing in it sees: see `tokens/base.css`) and moves there like glass that splits and joins: on push, and the glass round it
 * bounces by it (`rebound`). Grown, it goes on a little the way it grew, and shrunk it is hit the way it
 * came back. That way is what its middle does, so nobody has to say where it is held.
 * Glass that moves as one with it and is moved along the way bounces with it, the way it travels and on the same spring, whatever its own size is.
 */
function resize(link: Link, read: () => Size | undefined): Attachment<HTMLElement> {
  return (node) => {
    const feel = springOf('push', 'px'), wide = createSpring(), high = createSpring();
    /** The glass it stands in, if that answers a hand: a field does not bounce with every letter that changes the list under it. */
    const own = () => node.closest<HTMLElement>('[data-coast-liquid-material]')?.closest<HTMLElement>('[data-lg-flex]');
    const write = (size = { wide: wide.value, high: high.value }) => { node.style.setProperty('--own-wide', `${size.wide.toFixed(2)}px`); node.style.setProperty('--own-high', `${size.high.toFixed(2)}px`); };
    let fresh = true, ways: (readonly [Element, Way])[] = [];
    /** What stands in it is held at the same corner as the glass, and stretches with it as it does under a hand. What is held `beside` something keeps its place next to that. */
    const hold = (parts: readonly { node: HTMLElement; own: Size }[], on: boolean) => {
      for (const { node, own } of parts) node.style.scale = on ? `${(wide.target ? stretched(wide.value, own.wide, own.wide, own.high) : 1).toFixed(4)} ${stretched(high.value, own.high, own.wide, own.high).toFixed(4)}` : '';
    };
    const bounce = rebound(() => ways, { gives: true });
    $effect(() => {
      const next = read();
      if (!next) return;
      if (fresh || link.still) { fresh = false; bounce.stop(); springSet(wide, next.wide); springSet(high, next.high); return write(); }
      const more = { x: next.wide - wide.value, y: next.high - high.value }, long = Math.abs(more.x) > Math.abs(more.y) ? wide : high, from = long.value, far = long === wide ? more.x : more.y;
      const glass = untrack(own), parts = (node.closest('[data-coast-liquid-material]') ? [...node.children] : []).filter((part): part is HTMLElement => part instanceof HTMLElement && part.dataset.stands !== 'beside').map((node) => { const { width, height } = getComputedStyle(node); return { node, own: { wide: parseFloat(width) || node.offsetWidth, high: parseFloat(height) || node.offsetHeight } }; });
      if (glass && far) {
        // Where all of it will stand, asked before it sets off.
        const all = [glass, ...along(glass)], places = all.map(middle);
        write(next);
        ways = all.map((one, i) => [one, grows(between(places[i], middle(one)), more)] as const).filter(([, way], i) => !i || way.x || way.y);
        write();
        bounce.go(far > 0 ? 'stops' : 'hits', 0);
      } else bounce.stop();
      springTo(wide, next.wide, feel); springTo(high, next.high, feel);
      return link.run((dt) => {
        const on = [stepSpring(wide, dt), stepSpring(high, dt)].some(Boolean);
        write(); hold(parts, on);
        if (far) bounce.step((long.value - from) / far, long.velocity / far);
        return on;
      });
    });
    return () => bounce.stop();
  };
}

/**
 * Follows a finger down, and lets go past half of its own height. Let go sooner, it springs back.
 * Up is for what glass holds: the glass itself stretches along, so nothing in it has to move.
 */
function pullAway(link: Link, here: () => boolean, away: () => void, way: 'down' | 'up'): Attachment<HTMLElement> {
  return (node) => {
    const spring = createSpring();
    let start: number | undefined, held = false, pulled = false, stop = () => {};
    const write = (step: Step) => { stop(); stop = link.run((dt) => { const on = step(dt); if (way === 'down') node.style.translate = `0 ${spring.value.toFixed(2)}px`; return on; }); };
    const down = (event: PointerEvent) => { pulled = false; if (event.isPrimary && event.button === 0) start = event.clientY - (way === 'down' ? spring.value : 0); };
    const move = (event: PointerEvent) => {
      if (start === undefined) return;
      const far = way === 'up' ? start - event.clientY : event.clientY - start;
      // A press that trembles is still a press. by hand: a share of its own height, so small things need less
      if (!held && far > node.offsetHeight / 8) { held = true; node.setPointerCapture(event.pointerId); }
      if (held) { springSet(spring, Math.max(0, far)); write(() => false); }
    };
    const up = (event: PointerEvent) => {
      if (held && event.type === 'pointerup' && spring.value > node.offsetHeight / 2) away();
      else if (held) { springTo(spring, 0, springOf('carry', 'px')); write((dt) => stepSpring(spring, dt)); }
      pulled = held; start = undefined; held = false;
    };
    // What was pulled was not pressed.
    const click = (event: Event) => { if (pulled) event.stopPropagation(); pulled = false; };
    node.addEventListener('click', click, true); node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move);
    for (const name of ['pointerup', 'pointercancel'] as const) node.addEventListener(name, up);
    // The next time it is back in its place.
    $effect(() => { if (here()) { stop(); springSet(spring, 0); node.style.removeProperty('translate'); } });
    return () => {
      stop(); node.removeEventListener('click', click, true); node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move);
      for (const name of ['pointerup', 'pointercancel'] as const) node.removeEventListener(name, up);
    };
  };
}

/** What takes a finger sideways for itself: a row that scrolls, a line to drag along, or anything that keeps the finger. */
function takesSideways(from: Element, until: Element) {
  for (let at: Element | null = from; at && at !== until; at = at.parentElement) {
    if (at.matches('input, [role=slider], [role=radiogroup], [role=switch]')) return true;
    const { touchAction, overflowX } = getComputedStyle(at);
    if (touchAction === 'none' || touchAction === 'pan-x' || (touchAction === 'pan-y' && overflowX === 'visible')) return true;
    if (/auto|scroll/.test(overflowX) && at.scrollWidth > at.clientWidth + 1) return true;
  }
  return false;
}

/**
 * Follows a finger to the right, back to where a side came from. `held` hears how far of the way that is, from 0 to 1, for
 * everything that comes and goes along with it. Let go past a third of its width, or with a flick, it goes away.
 * Or down, for something that has the whole screen: the same with its height.
 */
function swipeAway(held: (share: number) => void, away: () => void, way: 'right' | 'down'): Attachment<HTMLElement> {
  return (node) => {
    const stop = new AbortController(), { signal } = stop, down = way === 'down', size = () => (down ? node.offsetHeight : node.offsetWidth);
    const along = (event: PointerEvent) => (down ? event.clientY : event.clientX);
    let start: { id: number; x: number; y: number; from: number; far: number } | undefined, holds = false, swiped = false;
    const hand = handSpeed();
    /** How far away its place in the CSS is. */
    const whole = () => {
      if (down) return size();
      const now = node.style.translate;
      node.style.removeProperty('translate');
      const far = parseFloat(getComputedStyle(node).translate) || node.offsetWidth;
      node.style.translate = now;
      return far;
    };
    node.addEventListener('pointerdown', (event) => {
      swiped = false;
      if (event.pointerType === 'mouse' || !event.isPrimary || takesSideways(event.target as Element, node)) return;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, from: along(event), far: whole() };
      hand.letGo();
    }, { signal });
    node.addEventListener('pointermove', (event) => {
      if (start?.id !== event.pointerId) return;
      const x = event.clientX - start.x, y = event.clientY - start.y;
      if (!holds) {
        if (Math.hypot(x, y) < moves.swipes) return;
        if (down ? y < 2 * Math.abs(x) : x < 2 * Math.abs(y)) return void (start = undefined);
        // Whatever was being pressed under the finger no longer is.
        if (event.target !== node) event.target?.dispatchEvent(new PointerEvent('pointercancel', { pointerId: event.pointerId, bubbles: false }));
        holds = true;
        start.from = along(event);
        hand.at(along(event), event.timeStamp);
        node.setPointerCapture(event.pointerId);
        return;
      }
      hand.at(along(event), event.timeStamp);
      // by hand: never quite away while it is held
      held(Math.min(0.999, Math.max(0, (along(event) - start.from) / start.far)));
    }, { signal });
    for (const name of ['pointerup', 'pointercancel'] as const) node.addEventListener(name, (event) => {
      if (start?.id !== event.pointerId) return;
      const by = along(event) - start.from, speed = hand.speed(event.timeStamp) / 1000;
      start = undefined;
      if (!holds) return;
      holds = false; swiped = true;
      // by hand: a third of the way, or a flick, in px per ms. Going back a little faster than a tremble takes it back
      if (name === 'pointerup' && speed > -0.2 && (by > size() / 3 || speed > 0.5)) away();
      held(0);
    }, { signal });
    // What was swiped was not pressed.
    node.addEventListener('click', (event) => { if (swiped) { event.stopPropagation(); event.preventDefault(); } swiped = false; }, { signal, capture: true });
    return () => stop.abort();
  };
}

/** Scrolls something sideways to a place, or `down` to it, with the glass over it. Gives back how to stop. */
function sideways(link: Link, view: HTMLElement, by: number, done: () => void, speed?: number, down = false) {
  const along = down ? 'scrollTop' : 'scrollLeft', spring = createSpring(), from = view[along];
  const put = (far: number) => { view[along] = from + far; link.moved([view]); };
  if (link.still) { put(by); done(); return () => {}; }
  springTo(spring, by, springOf('push', 'px'), speed);
  return link.glide((dt) => { const on = stepSpring(spring, dt); put(spring.value); if (!on) done(); return on; });
}

/**
 * Comings and goings, in step with the glass. Call it while the piece is being made, then attach what it gives:
 * `slide` comes from the place the piece has in its CSS (`translate`), `focus` comes into focus where it is, on refocus, or
 * in glass on push, together with the glass, and `fade` comes up from nothing, for a picture or a shade, which has nothing
 * to focus on. All on one of the three springs, by its name. `page` is a page over another one, on push. With `rows` what is in it and says `data-arrives` comes one after the other. `pull` lets a finger pull something away, down or up, `follow` keeps a length, an angle or a plain number in its CSS that something
 * else decides, hears when it is there and lets the glass it pushes along bounce, `scroll` brings a row to a place by so many px, from the speed a hand gave it, and `size` moves its own size there the way glass splits and joins. `gone` hears when it is out of sight.
 * `deepen` hands on how far it is, on refocus, for what words come into focus on.
 * `share` hands its CSS a part of the way, from 0 to 1, for a shape that is worked out from several lengths. With `little` that is only how something looks, or a way of a few px, so it has arrived sooner.
 * `swipe` lets a finger push a side back to where it came from, or pull down what has the whole screen: hand `slide` or `share` what it hears, as how far it still is here.
 * `arrive` is for one more in a list that is already there, like a result while someone types. With `grows` it also comes from nothing to its size, and `leave` undoes that, for a picture of it.
 * `shifts` brings what stands elsewhere in a list to its new place.
 * The CSS holds how it is when away: its place, and `visibility: hidden`.
 */
export function useMotion() {
  const link = useLink();
  return {
    size: (read: () => Size | undefined) => resize(link, read),
    slide: (here: () => Here, on: MotionName, also?: Also) => comeAndGo(link, on, slide, here, also),
    fade: (here: () => Here, on: MotionName, also?: Also) => comeAndGo(link, on, fade, here, also),
    focus: (here: () => boolean, on: MotionName = 'refocus', also?: Also) => comeAndGo(link, on, focus, here, also),
    page: (where: () => -1 | 0 | 1, gone?: () => void, back?: () => boolean, lies?: () => void) => pageOf(link, where, gone, back, lies),
    deepen: (here: () => boolean, hear: (share: number) => void) => comeAndGo(link, 'refocus', deepen(hear), here),
    pull: (here: () => boolean, away: () => void, way: 'down' | 'up' = 'down') => pullAway(link, here, away, way),
    arrive: (late: () => boolean = () => true, grows = false) => arrive(link, late, grows),
    leave: (node: HTMLElement) => leaves(link, node),
    shifts: (moved?: () => void) => shifting(link, moved),
    follow: (name: `--${string}`, read: () => number | undefined, on: MotionName = 'refocus', unit: 'px' | 'deg' | '' = 'px', also?: Follows) => follow(link, springClock(on, unit ? 'px' : 'way'), name, read, unit, also),
    scroll: (view: HTMLElement, by: number, done: () => void, speed?: number, down?: boolean) => sideways(link, view, by, done, speed, down),
    swipe: (held: (share: number) => void, away: () => void, way: 'right' | 'down' = 'right') => swipeAway(held, away, way),
    share: (name: `--${string}`, there: () => Here, on: MotionName = 'push', also?: Parameters<typeof share>[4] & { little?: boolean }) => share(link, springClock(on, also?.little ? 'look' : 'way'), name, there, also),
  };
}
