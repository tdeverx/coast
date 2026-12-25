import type { Rect } from "../protocol";

import {
  createSpring as spring,
  saveSprings,
  springTo as aim,
  stepSpring as advance,
  springSet,
  type Spring,
} from "../core/spring";

// UiUi MorphAnimationSettings, after applying the standard 0.7 speed factor.
const EJECT = { dampingRatio: 0.75, response: 0.35 };
const ABSORB = { dampingRatio: 0.8, response: 0.49 };
const KICK = { dampingRatio: 1, response: 0.14 };
const BLUR_IN = { dampingRatio: 1, response: 0.21 };
const BLUR_OUT = { dampingRatio: 0.8, response: 0.315 };
// Glass that comes out of a plain button has nothing to melt back into: it is gone in 130 ms,
// while it still shrinks. Fitted to the menus of Apple Music on iOS 27, frame by frame.
const VEIL = { dampingRatio: 1, response: 0.17 };

export interface Morph {
  readonly open: Spring;
  readonly kick: Spring;
  readonly groupKick: Spring;
  readonly scale: Spring;
  readonly round: Spring;
  readonly label: Spring;
  readonly trigger: Spring;
  readonly union: Spring;
  readonly veil: Spring;
  elapsed: number;
}

export function createMorph(): Morph {
  return {
    open: spring(),
    kick: spring(),
    groupKick: spring(),
    scale: spring(1),
    round: spring(1),
    label: spring(),
    trigger: spring(1),
    union: spring(),
    veil: spring(),
    elapsed: 0,
  };
}

export function retarget(m: Morph, opening: boolean, instant: boolean) {
  m.elapsed = 0;
  const end = Number(opening);
  const main = opening ? EJECT : ABSORB;
  aim(m.open, end, main);
  aim(m.trigger, 1 - end, main);
  aim(m.veil, end, VEIL);
  aim(m.kick, instant ? 0 : 1, KICK);
  aim(m.groupKick, instant || opening ? 0 : 1, ABSORB);
  aim(m.round, opening && instant ? 0 : 1, main);
  aim(m.scale, instant ? 1 : 2, BLUR_IN);
  aim(m.union, instant ? 0 : 20, { dampingRatio: 1, response: 0.07 });
  aim(m.label, end, opening ? BLUR_IN : { dampingRatio: 1, response: 0.114 });
  if (instant) {
    for (const s of channels(m)) springSet(s, s.target);
  }
}

const channels = (m: Morph) => [
  m.open,
  m.kick,
  m.groupKick,
  m.scale,
  m.round,
  m.label,
  m.trigger,
  m.union,
  m.veil,
];

/** Remember the motion as it is; the returned function puts it back (see `forecast`). */
export function saveMorph(m: Morph): () => void {
  const springs = saveSprings(channels(m));
  const { elapsed } = m;
  return () => {
    springs();
    m.elapsed = elapsed;
  };
}

export function stepMorph(m: Morph, dt: number): boolean {
  const opening = m.open.target === 1;
  const main = opening ? EJECT : ABSORB;
  const start = m.elapsed;
  m.elapsed += dt;
  let moving = false;
  function channel(s: Spring, delay: number, target: number, params: typeof EJECT) {
    // Split each channel at its own deadline, even when a frame spans several.
    if (start < delay && m.elapsed >= delay) {
      advance(s, delay - start);
      aim(s, target, params);
      moving = advance(s, m.elapsed - delay) || moving;
    } else moving = advance(s, dt) || moving;
  }
  for (const s of [m.open, m.label, m.trigger, m.veil]) moving = advance(s, dt) || moving;
  channel(m.kick, 0.07, 0, main);
  channel(m.groupKick, 0.105, 0, ABSORB);
  channel(m.scale, opening ? 0.084 : 0.07, 1, BLUR_OUT);
  channel(m.union, opening ? 0.21 : 0.07, 0, { dampingRatio: 1, response: 0.42 });
  channel(m.round, 0.07, opening ? 0 : 1, main);
  return moving;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export function morphFrame(
  m: Morph,
  at: {
    panel: Rect;
    button: Rect;
    pressed?: Rect;
    seedless: boolean;
    /** Without a glass button, whether the panel still leaves with the kick of one. */
    kicked?: boolean;
    /**
     * The centre of the tool in `button`, a toolbar's pill, that the panel comes out of. The
     * panel goes back to it, and the pill grows out of the panel where it lies.
     */
    drop?: { readonly x: number; readonly y: number };
    /** Leave the content where it is laid out and only fade it in. */
    popover?: boolean;
    side: "top" | "bottom" | "left" | "right";
    radius: number;
  },
) {
  const { panel: p, button: b, seedless } = at;
  const still = at.popover;
  const vertical = at.side === "top" || at.side === "bottom";
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  const from = at.drop ?? { x: bx, y: by };
  const dx = p.x + p.width / 2 - from.x;
  const dy = p.y + p.height / 2 - from.y;
  const h = Math.max(0, m.open.value);
  const seed = seedless ? 0 : (b.height * 0.5) / Math.max(1, p.width, p.height);
  const panelScale = lerp(seed, 1, h);
  const width = p.width * panelScale;
  // A replacement follows the trigger centre on both legs. Interpolate the
  // two extents directly so a wide panel cannot grow taller as it closes.
  const height = at.popover
    ? lerp(p.width * seed, p.height, h)
    : lerp(p.width, p.height, h) * panelScale;
  const travel = seedless ? 0 : 0.25 * h;
  const edge = at.side === "top" ? 1 : at.side === "bottom" ? 0 : 0.5;
  const kick =
    (seedless && !at.kicked) || !vertical || at.popover
      ? 0
      : (1 - 2 * edge) * Math.max(0.5, clamp01((p.height - 60) / 140));
  const x = from.x + dx * h - width / 2;
  const y = from.y + dy * h + 80 * kick * m.kick.value * panelScale - height / 2;
  const press = at.pressed;
  // The return impulse outlives the size spring. Land the proxy and its
  // glass together before switching back to the real button, even on a
  // skipped frame. Position-based weighting also works through reversals.
  // A pill's tail is longer: it is still growing when the drop is gone.
  const flight = seedless ? 1 : at.drop ? smooth(h / 0.06) : smooth((h - 0.06) / 0.2);
  // A pill is swallowed whole while the panel is still small, and comes out of it as late.
  const swallowed = at.drop ? 1 - clamp01(h / 0.53) ** 3 : 1;
  const remaining = lerp(1, Math.max(0, m.trigger.value), flight) * swallowed;
  const scale = remaining * (press && b.width ? press.width / b.width : 1);
  const scaleY = remaining * (press && b.height ? press.height / b.height : 1);
  const bw = b.width * scale;
  const bh = b.height * scaleY;
  const radius = Math.max(0, Math.min(width, height) / 2);
  const pressX = (press ? press.x + (press.width - b.width) / 2 : 0) * remaining;
  const pressY = (press ? press.y + (press.height - b.height) / 2 : 0) * remaining;
  let tx = dx * travel + pressX;
  let ty = dy * travel - 40 * kick * m.groupKick.value * scaleY + pressY;
  // Keep the retreating button in contact with the rounded end of the drop.
  // Weight by velocity so reversing mid-flight doesn't snap either shape.
  if (!seedless && !at.drop && scale > 0) {
    const cx = x + width / 2;
    const cy = y + radius + (height - 2 * radius) * edge;
    const vx = cx - bx - tx;
    const vy = cy - by - ty;
    const reach = 0.86 * (radius + Math.min(bw, bh) / 2);
    const join =
      clamp01(1 - reach / Math.max(1, Math.hypot(vx, vy))) * clamp01(Math.abs(m.open.velocity) / 3);
    tx += vx * join;
    ty += vy * join;
  }
  if (at.drop) tx = pressX;
  tx = lerp(pressX, tx, flight);
  ty = lerp(pressY, ty, flight);
  // Keep nested popover controls at their final layout. Menu rows ride on the panel's middle all
  // the way, through its rebound too, and swell with their blur.
  const follow = still ? 0 : 1;
  const there = clamp01(h) ** 1.2;
  return {
    panel: { x, y, width, height },
    corner: Math.min(radius, lerp(at.radius, p.width, clamp01(m.round.value)) * panelScale),
    button: { x: bx + tx - bw / 2, y: by + ty - bh / 2, width: bw, height: bh },
    buttonScale: scale,
    buttonScaleY: scaleY,
    tx,
    ty,
    merge: seedless ? 0 : Math.max(0, m.union.value) * flight,
    grown: h,
    /** How much of the panel's glass is there. */
    alpha: seedless ? there * clamp01(m.veil.value) : 1,
    iconAlpha: seedless ? 1 - clamp01(h) : clamp01(remaining),
    // The rows are never clearer than the drop they are in.
    contentAlpha: clamp01(m.label.value) * (still ? smooth((h - 0.5) / 0.45) : there),
    contentScale: 1 + 0.3 * (m.scale.value - 1) * follow,
    blur: still ? 0 : 2.5 * clamp01(m.scale.value - 1),
    shift: {
      x: (x + width / 2 - p.x - p.width / 2) * follow,
      y: (y + height / 2 - p.y - p.height / 2) * follow,
    },
  };
}

/**
 * CSS filter for content fading in as a menu or dialog opens. The radius snaps to whole
 * pixels so the blurred layer is rasterized again on a few frames of the fade, not on
 * every frame, where it stalls the compositor and the glass worker sharing the GPU.
 * Content too faint to see skips the filter.
 */
export function contentBlur(radius: number, alpha: number): string {
  if (alpha < 0.01) return "";
  const px = Math.round(radius);
  return px > 0 ? `blur(${px}px)` : "";
}

/** Writes a filter only when it changes, so a held radius never invalidates the layer. */
export function setFilter(element: HTMLElement, filter: string) {
  if (element.style.filter !== filter) element.style.filter = filter;
}
