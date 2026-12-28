/** Selection geometry in the bar's local coordinates, projected through the platter's Flex transform. */
import type { Radii, Rect, Rgba, Shape } from "../protocol";
import type { Box, RadiusSpec } from "../core/geometry";
import { clamp, fitRadii, fromBox, resolveRadii, scaleRadii } from "../core/geometry";
import { createSpring, springSet, springTo, stepSpring } from "../core/spring";
import type { SpringParams } from "../core/spring";

import { lens as config, lensHover } from "./constants";
import { rubberBand } from "../core/rubber-band";
import { createDeform } from "./deform";
import { createLensLift } from "./lift";
import { createPressMachine, pressedHalfHeight } from "./press";
import { tabAt } from "./selection";
import { shape } from "./shape";

export interface LensLayout {
  /** The bar in its own px, usually (0, 0, width, height). */
  readonly bar: Rect;
  /** Each segment's resting pill in bar px, in order along the bar. */
  readonly segments: readonly Rect[];
  /** Segments a drag must not settle on. */
  readonly disabled?: readonly boolean[];
  /** Device pixels per CSS px. */
  readonly dpr: number;
}

export interface LensFrame {
  /** The bar, grown and stretched by the press. */
  readonly bar: Rect;
  readonly barLight: number;
  readonly pill: Rect;
  readonly pillAlpha: number;
  readonly lens: Rect;
  readonly lensAlpha: number;
  /** 0..1: how lifted the lens is (drives magnification and shadow). */
  readonly lift: number;
  readonly expansion?: number;
  /** Coast: how far the lens is stretched, for the words in it. */
  readonly give: readonly [number, number];
  /** The lens's centre magnification. */
  readonly magnify: number;
  /** The faint pill on the hovered segment, null while there is none to draw. */
  readonly hoverPill: Rect | null;
  readonly hoverAlpha: number;
  readonly selected: number;
  readonly moving: boolean;
}

export interface LensMachine {
  /** New measurements. Without a touch the lens stays on the selected segment. */
  layout(layout: LensLayout): void;
  /** A pointer hovers over segment `index`, or over none (null). */
  hover(index: number | null): void;
  /** Coast: lifts the whole bar while a pointer is over it, through a press as well. Only for "tabBar". */
  raise(on: boolean): void;
  /**
   * A finger or pointer went down on segment `index` at `point` (bar px); `now` is
   * performance.now() in ms.
   */
  press(index: number, point: { x: number; y: number }, now?: number): void;
  /** The finger moved (bar px). */
  move(point: { x: number; y: number }): void;
  /**
   * The finger lifted. With `commit` the lens settles on the nearest segment after a drag, or
   * on the pressed one after a tap; without, it returns to the selection. Returns the segment
   * now selected. `now` is performance.now() in ms.
   */
  release(commit: boolean, now?: number): number;
  /** The selection changed from outside (keyboard, a controlled value). */
  /** Coast: without `rises` it only slides there, for what follows something else, like a page that scrolls. */
  select(index: number, animate?: boolean, now?: number, rises?: boolean): void;
  /** Coast: the lens stands still in the middle of the bar, and what is chosen flows under it. It takes the size of whatever is there. */
  hold(on: boolean): void;
  /** Coast: with `hold`, what is under it moved so many px towards the start. The lens gives as if it had gone that far itself. */
  flow(by: number): void;
  /** Coast: with `hold`, clear for as long as something flows. */
  up(on: boolean, now?: number): void;
  /** Advance by `dt` seconds; `now` is performance.now() in ms. */
  advance(dt: number, now: number): LensFrame;
  readonly selected: number;
  readonly touching: boolean;
  readonly dragging: boolean;
}

/**
 * "tabBar": a floating tab bar (the bar swells, the lens trails the finger on a soft spring and
 * squashes with speed). "segmented": a segmented control with a stationary bar.
 */
export type LensProfile = "tabBar" | "segmented";

/** Coast: how much higher the lifted lens is than the pill it comes from, by the height of the bar. */
const lensRise = (bar: number, pill: number) => Math.max(0, bar * config.overBar - pill);

export function createLensMachine(
  initial: LensLayout,
  selected: number,
  options: { reducedMotion?: () => boolean; profile?: LensProfile;
    /** Coast: the bar moves like a tab bar, the lens switches like the segmented control: it rises and leaves when the finger lifts, also for a key. */
    calm?: boolean;
    /** Coast: held, it stands on one segment and goes on to the next, never between two. */
    steps?: boolean } = {},
): LensMachine {
  let layout = initial;
  const reduced = () => options.reducedMotion?.() ?? false;
  const quiet = options.profile === "segmented";
  const calm = quiet || !!options.calm;

  const lift = createLensLift(false);
  const flex = createDeform();
  const platter = createPressMachine(options);
  platter.size(layout.bar.width, layout.bar.height);
  // Coast: in a tab bar the lens grows with the size of the bar, just as much to the sides as up and down.
  const rise = (high: number) => (quiet ? 16 : lensRise(layout.bar.height, high));
  const outset = (high: number) => (quiet ? 24 : rise(high));

  const centre = (index: number): number => {
    const seg = layout.segments[clamp(index, 0, Math.max(0, layout.segments.length - 1))];
    return seg ? seg.x + seg.width / 2 : layout.bar.x + layout.bar.width / 2;
  };
  const reversed = () => centre(0) > centre(layout.segments.length - 1);
  const first = () => centre(reversed() ? layout.segments.length - 1 : 0);
  const last = () => centre(reversed() ? 0 : layout.segments.length - 1);

  /** The resting pill size and vertical centre where the lens is, interpolated between segments. */
  const faceAt = (x: number): { width: number; height: number; y: number } => {
    const segs = layout.segments;
    const fallback = {
      width: layout.bar.height,
      height: layout.bar.height,
      y: layout.bar.y + layout.bar.height / 2,
    };
    if (segs.length === 0) return fallback;
    const rtl = reversed();
    const at = (i: number) => {
      const s = segs[rtl ? segs.length - 1 - i : i] ?? segs[0]!;
      return { c: s.x + s.width / 2, width: s.width, height: s.height, y: s.y + s.height / 2 };
    };
    let lower = at(0);
    if (x <= lower.c || segs.length === 1) return lower;
    for (let i = 1; i < segs.length; i += 1) {
      const upper = at(i);
      if (x <= upper.c) {
        const t = upper.c > lower.c ? (x - lower.c) / (upper.c - lower.c) : 0;
        return {
          width: lower.width + (upper.width - lower.width) * t,
          height: lower.height + (upper.height - lower.height) * t,
          y: lower.y + (upper.y - lower.y) * t,
        };
      }
      lower = upper;
    }
    return lower;
  };

  const x = createSpring(centre(selected));
  const width = createSpring(faceAt(x.value).width);
  const hover = { index: null as number | null, alpha: createSpring(), x: createSpring(x.value) };
  let contact: { index: number; origin: number; highlighted: number; dragged: boolean } | null =
    null;
  let waitingForArrival = false;
  let held = false, flowed = 0;
  function stand() {
    springSet(x, layout.bar.x + layout.bar.width / 2);
    springSet(width, faceAt(x.value).width);
  }
  function travel(index: number, target: number, spring: SpringParams, animate = true) {
    const nextWidth = layout.segments[index]?.width ?? width.value;
    if (!animate || reduced()) {
      springSet(x, target);
      springSet(width, nextWidth);
    } else {
      if (x.target !== target || x.active) springTo(x, target, spring);
      if (width.target !== nextWidth) springTo(width, nextWidth, config.size);
    }
  }

  function hit(px: number) {
    if (!quiet) return tabAt(layout.segments, selected, px);
    let best = selected,
      distance = Infinity;
    layout.segments.forEach((r, i) => {
      const d = Math.max(r.x - px, px - r.x - r.width);
      if (d < distance) {
        best = i;
        distance = d;
      }
    });
    return best;
  }

  const hovered = (): number | null => {
    const index = hover.index;
    if (index === null || contact || lift.progress > 0.001 || index === selected)
      return null;
    if (index < 0 || index >= layout.segments.length || layout.disabled?.[index]) return null;
    return index;
  };

  const stepHover = (dt: number) => {
    const { alpha, x: hoverX } = hover;
    const index = hovered();
    if (index !== null) {
      const target = centre(index);
      // A pill fading in appears in place; a shown one slides to the next segment.
      if (reduced() || alpha.value <= 0.001) springSet(hoverX, target);
      else if (hoverX.target !== target) springTo(hoverX, target, lensHover.slide);
    }
    const shown = index === null ? 0 : 1;
    if (reduced()) springSet(alpha, shown);
    else if (alpha.target !== shown) springTo(alpha, shown, lensHover.fade);
    stepSpring(alpha, dt);
    stepSpring(hoverX, dt);
  };

  return {
    get selected() {
      return selected;
    },
    get touching() {
      return !!contact;
    },
    get dragging() {
      return contact?.dragged ?? false;
    },
    layout(next) {
      layout = next;
      platter.size(next.bar.width, next.bar.height);
      selected = clamp(selected, 0, Math.max(0, next.segments.length - 1));
      if (contact && !next.segments[contact.index]) {
        contact = null;
        platter.release();
        lift.reset(false);
        flex.reset();
      }
      if (held) stand();
      else if (!contact) travel(selected, centre(selected), config.settle, x.active || width.active);
    },
    hold(on) {
      if (held === on) return;
      held = on;
      waitingForArrival = false;
      lift.reset(false);
      flex.reset();
      if (on) stand();
      else travel(selected, centre(selected), config.settle, false);
    },
    flow(by) {
      if (held) flowed += by;
    },
    up(on, now = performance.now()) {
      if (!held || reduced()) return;
      if (on) lift.press(now);
      else lift.release(now);
    },
    hover(index) {
      hover.index = index;
    },
    raise(on) {
      if (!quiet) platter.hover(on);
    },
    press(index, point, now = performance.now()) {
      if (layout.disabled?.[index] || !layout.segments[index]) return;
      waitingForArrival = false;
      contact = { index, origin: point.x, highlighted: index, dragged: false };
      springSet(hover.alpha, 0);
      if (!quiet && !reduced())
        platter.press({ x: point.x - layout.bar.x, y: point.y - layout.bar.y });
      if (held) return;
      // Only a grab of the selected segment initiates free sliding.
      if (calm && selected !== index && !reduced()) return;
      travel(index, centre(index), config.settle);
      if (!reduced()) lift.press(now);
    },
    move(point) {
      if (!contact) return;
      const { bar } = layout;
      const delta = point.x - contact.origin;
      const next = hit(point.x);
      if (
        quiet &&
        contact.index !== selected &&
        (point.x < bar.x - 70 ||
          point.x >= bar.x + bar.width + 70 ||
          point.y < bar.y - 70 ||
          point.y >= bar.y + bar.height + 70)
      ) {
        // Only a drag that started on the selected segment can leave the tracking margin.
        contact.highlighted = -1;
        return;
      }
      if (next >= 0) contact.highlighted = next;
      if (!quiet && !reduced()) platter.move({ x: point.x - bar.x, y: point.y - bar.y });
      if (held || (calm && contact.index !== selected && !reduced())) return;
      if (delta === 0 && !contact.dragged) return;
      contact.dragged = true;
      const raw = centre(contact.index) + delta;
      const edge = clamp(raw, first(), last());
      const half = width.target / 2;
      const target = options.steps
        ? centre(contact.highlighted)
        : quiet
        ? edge + (first() === last() || reduced() ? 0 : rubberBand(raw - edge, 12))
        : clamp(raw, bar.x + half, Math.max(bar.x + half, bar.x + bar.width - half));
      travel(contact.highlighted, target, config.follow);
    },
    release(commit, now = performance.now()) {
      if (!contact) return selected;
      const { highlighted } = contact;
      contact = null;
      if (!quiet) platter.release();
      if (held) return selected;
      if (commit && !layout.disabled?.[highlighted] && layout.segments[highlighted]) {
        if (calm && selected !== highlighted && !lift.raised && !reduced()) lift.press(now);
        selected = highlighted;
      }
      travel(selected, centre(selected), config.settle);
      waitingForArrival =
        !calm && lift.raised && Math.abs(x.value - x.target) >= config.releaseDistance;
      if (!waitingForArrival) lift.release(now);
      return selected;
    },
    select(index, animate = true, now = performance.now(), up = true) {
      if (held) return void (selected = index);
      if (contact) return;
      const rises = up && !!options.calm && animate && index !== selected && !reduced();
      selected = index;
      if (rises) lift.press(now);
      travel(index, centre(index), config.settle, animate);
      if (!animate || reduced()) {
        waitingForArrival = false;
        lift.reset(false);
        flex.reset();
      } else if (rises) lift.release(now);
    },
    advance(dt, now) {
      if (reduced()) {
        waitingForArrival = false;
        lift.reset(false);
        springSet(x, x.target);
        springSet(width, width.target);
      }
      stepSpring(x, dt);
      stepSpring(width, dt);
      if (waitingForArrival && Math.abs(x.value - x.target) < config.releaseDistance) {
        waitingForArrival = false;
        lift.release(now);
      }
      lift.advance(now);
      stepHover(dt);
      const bar = layout.bar;
      const press = quiet ? null : platter.advance(dt);
      const body = press
        ? { ...press.body, x: bar.x + press.body.x, y: bar.y + press.body.y }
        : bar;
      const sx = bar.width ? body.width / bar.width : 1;
      const sy = bar.height ? body.height / bar.height : 1;
      const face = faceAt(x.value);
      const model = lift.raised ? 1 : 0;
      if (lift.raised || lift.moving)
        flex.advance(
          dt,
          body.x + (x.value + flowed - bar.x) * sx,
          width.target + outset(face.height) * model,
          face.height + rise(face.height) * model,
        );
      else flex.reset();
      const selection = fromBox({
        x: body.x + (x.value - bar.x + (held ? 0 : flex.offset)) * sx,
        y: body.y + (face.y - bar.y) * sy,
        width: (width.value + outset(face.height) * lift.expansion) * flex.sx * sx,
        height: (face.height + rise(face.height) * lift.expansion) * flex.sy * sy,
      });
      const hoverFace = faceAt(hover.x.value);
      const hoverBox: Box = {
        x: body.x + (hover.x.value - bar.x) * sx,
        y: body.y + (hoverFace.y - bar.y) * sy,
        width: hoverFace.width * sx,
        height: hoverFace.height * sy,
      };
      const progress = lift.progress;
      const hoverAlpha = clamp(hover.alpha.value, 0, 1);
      return {
        bar: body,
        barLight: press?.light ?? 0,
        pill: selection,
        lens: selection,
        pillAlpha: 1 - progress < 1 / 512 ? 0 : 1 - progress,
        lensAlpha: progress < 1 / 512 ? 0 : Math.min(1, 4 * progress),
        lift: progress,
        expansion: lift.expansion,
        give: [flex.sx, flex.sy],
        magnify: 1 + (quiet ? 0.19 : 0.16) * lift.expansion,
        hoverPill: hoverAlpha > 0.001 ? fromBox(hoverBox) : null,
        hoverAlpha,
        selected,
        moving:
          !!press?.moving ||
          x.active ||
          width.active ||
          lift.moving ||
          flex.moving ||
          waitingForArrival ||
          hover.alpha.active ||
          hover.x.active,
      };
    },
  };
}

/**
 * The shapes of one lens frame: the bar's body, the pill and the lens. A `segment` radius of
 * null makes the pill concentric with the bar: the bar's radius less the pill's inset from it.
 */
export function lensShapes(
  frame: LensFrame,
  radius: {
    bar: RadiusSpec;
    segment: RadiusSpec | null;
    restBar: Rect;
    selectionColor?: Rgba;
    selectionInks?: Shape["selectionInks"];
    /** Coast: a tint for the clear glass itself. */
    lensTint?: Rgba | null;
    tabBar?: boolean;
  },
): Shape[] {
  // Numeric corners scale with the bar's growth so its shape is kept; capsules stay capsules.
  const barRadii =
    radius.bar === "capsule"
      ? resolveRadii("capsule", frame.bar)
      : fitRadii(
          scaleRadii(
            resolveRadii(radius.bar, radius.restBar),
            Math.min(frame.bar.width, frame.bar.height) /
              Math.max(1, Math.min(radius.restBar.width, radius.restBar.height)),
          ),
          frame.bar,
        );
  const shapes: Shape[] = [
    shape("body", frame.bar, barRadii, {
      // The lifted tab catches light at the rim without whitening the whole track.
      light: radius.tabBar ? 0 : frame.barLight,
      selectionColor: radius.selectionColor,
      selectionInks: radius.selectionInks,
    }),
  ];
  // Under the selected pill, which covers it where they meet.
  if (frame.hoverPill && frame.hoverAlpha > 0.001)
    shapes.push(
      shape(
        "pill",
        frame.hoverPill,
        pillRadii(frame.bar, frame.hoverPill, barRadii, radius.segment),
        { alpha: frame.hoverAlpha * lensHover.ink },
      ),
    );
  if (frame.pillAlpha > 0.001)
    shapes.push(
      shape("pill", frame.pill, pillRadii(frame.bar, frame.pill, barRadii, radius.segment), {
        alpha: frame.pillAlpha,
      }),
    );
  if (frame.lensAlpha > 0.001)
    shapes.push(
      shape("lens", frame.lens, resolveRadii("capsule", frame.lens), {
        alpha: frame.lensAlpha,
        tint: radius.lensTint,
        lift: frame.lift,
        expansion: frame.expansion,
        magnify: frame.magnify,
        give: frame.give,
        selectionLens: radius.tabBar ? "tab" : "segment",
      }),
    );
  return shapes;
}

/** A pill's corners: as given, or the bar's less the pill's inset (concentric). */
function pillRadii(bar: Rect, pill: Rect, barRadii: Radii, segment: RadiusSpec | null): Radii {
  if (segment !== null) return resolveRadii(segment, pill);
  const inset = Math.max(0, Math.min(pill.y - bar.y, bar.y + bar.height - pill.y - pill.height));
  const half = Math.min(pill.width, pill.height) / 2;
  return [
    Math.min(half, Math.max(0, barRadii[0] - inset)),
    Math.min(half, Math.max(0, barRadii[1] - inset)),
    Math.min(half, Math.max(0, barRadii[2] - inset)),
    Math.min(half, Math.max(0, barRadii[3] - inset)),
  ];
}

/**
 * The room a lens needs around its bar: the height of the lens the surface's shadow ring is
 * sized for, and how far the lens can reach past the bar's edges at its largest.
 */
export function lensRoom(
  layout: LensLayout,
  profile: LensProfile,
  travel = Infinity,
): { lensHeight: number; overhang: number; overhangY: number } {
  const pill = Math.max(0, ...layout.segments.map((s) => s.height));
  const bar = layout.bar;
  const floating = profile === "tabBar";

  const rise = (high: number) => (floating ? lensRise(bar.height, high) : 16);
  const lensHeight = pill + rise(pill);
  // faceAt interpolates both edges between segments. The large lift is critical
  // (+16 at the reference's size), and Flex targets at most 1.15 + (1.15 - .75) / 3. Allow 1.4
  // through its spring, including a reversal from the opposite soft limit.
  const centre = bar.y + bar.height / 2;
  let half = bar.height / 2;
  for (const s of layout.segments)
    half = Math.max(half, Math.abs(s.y + s.height / 2 - centre) + (s.height + rise(s.height)) * 0.7);
  if (floating) half = pressedHalfHeight(bar.width, bar.height, half, travel);
  const widest = Math.max(0, ...layout.segments.map((s) => s.width)) + (floating ? rise(pill) : 24);
  // Allow for the Flex translation and scaling as well as end overscroll.
  const overhang = Math.max((lensHeight * 1.4 - bar.height) / 2, widest * 0.26 + 12);
  return {
    lensHeight: Math.ceil(lensHeight),
    overhangY: Math.ceil(half - bar.height / 2),
    overhang: Math.ceil(overhang + (floating ? 66 : 12)),
  };
}
