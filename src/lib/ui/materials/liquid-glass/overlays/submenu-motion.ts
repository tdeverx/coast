// Adapted from unzoid/liquid-glass under MIT (../vendor/LICENSE).
import { cubicBezier, springSet, stepSpring, type Spring } from "../vendor/core/spring";
import type { Rect } from "../vendor/protocol";
import type { GlassScene, GlassSurfaceHandle } from "../vendor/scene/scene";
import { runMotion } from "./motion-bridge";
import { createGlassFollower, menuBody, type PanelGeometry } from "./panel-morph";
import type { RefObject } from "./motion-bridge";

/** Where a side submenu starts growing from: this share of its size. */
export const SEED = 0.4;
/** How far a stacked submenu starts inside the menu's edges, px. */
export const STACK_INSET = 6;
/** How long choosing a row takes to put the whole stack away, ms. */
export const DISMISS_MS = 84;
const RECEDE = 0.03125;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

export interface SubmenuFrame {
  /** The glass, in the panel's px. */
  readonly box: Rect;
  readonly corner: number;
  readonly alpha: number;
  /** How visible its rows are. */
  readonly rows: number;
}

/** A submenu at `p` of its way open: a stacked one unrolls, one beside its row grows out of it. */
export function submenuFrame(
  p: number,
  { panel, side }: PanelGeometry,
  stacked: boolean,
  radius: number,
): SubmenuFrame {
  const { width, height } = panel;
  if (stacked) {
    const start = Math.min(64, height);
    const inset = (1 - p) * STACK_INSET;
    return {
      box: { x: inset, y: 0, width: width - 2 * inset, height: start + (height - start) * p },
      corner: radius,
      alpha: clamp01(p * 2.5),
      rows: clamp01(p * 4),
    };
  }
  const scale = SEED + (1 - SEED) * p;
  const box = { y: 0, width: width * scale, height: height * scale };
  return {
    box: { x: side === "left" ? width - box.width : 0, ...box },
    corner: radius * scale,
    alpha: clamp01(p * 2.2),
    // Late enough that the glass covers most of them.
    rows: smooth((p - 0.55) / 0.4),
  };
}

/** The menu a stacked submenu lies on, set back a little and dimmed. */
export function recede(parent: HTMLElement | null, labels: HTMLElement | null, p: number) {
  if (parent) parent.style.scale = String(1 - RECEDE * p);
  if (labels) labels.style.opacity = String(1 - 0.5 * p);
}

/**
 * Open or close a submenu on iOS. The page paints at half the glass's rate there, so only the
 * submenu's glass moves, drawn live; its rows fade in where they are, clipped to it. The menu
 * under a stacked one keeps its picture while it steps back: 3% smaller, it is not worth drawing
 * all of its glass again on every frame.
 */
export function animateSubmenu({
  state,
  opening,
  dismissing,
  stacked,
  geometry,
  scene,
  surface,
  mask,
  parent,
  labels,
  row,
  radius,
  onClosed,
}: {
  /** Already on its way to where it goes. */
  state: Spring;
  opening: boolean;
  /** A row was chosen, so the stack goes away as a whole. */
  dismissing: boolean;
  stacked: boolean;
  geometry: RefObject<PanelGeometry | null>;
  scene: GlassScene;
  surface: GlassSurfaceHandle;
  mask: HTMLElement;
  parent: HTMLElement | null;
  labels: HTMLElement | null;
  /** The row a stacked submenu repeats at its top: one fades as the other comes. */
  row: HTMLElement | null;
  radius: number;
  onClosed: () => void;
}): () => void {
  parent?.setAttribute("data-lg-receding", "");
  const rowOpacity = row?.style.opacity ?? "";
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    if (labels) labels.style.opacity = "";
    if (row) row.style.opacity = rowOpacity;
    if (!parent) return;
    parent.style.scale = "";
    parent.removeAttribute("data-lg-receding");
    scene.invalidate(parent);
  };
  const follower = createGlassFollower<SubmenuFrame>();
  const draw = (frame: SubmenuFrame) => {
    const at = geometry.current;
    if (!at) return;
    surface.setShapes([menuBody(frame.box, frame.corner, 0, frame.alpha)], "stack");
    // Growing, the rows wait for the glass they lie on. Shrinking, they must not outlast it.
    let shown: SubmenuFrame | undefined = frame;
    if (opening) {
      shown = follower.push(scene, surface, frame);
      if (!follower.visible) shown = frame;
    }
    if (!shown) return;
    const { x, y, width, height } = shown.box;
    const { panel } = at;
    mask.style.opacity = String(shown.rows);
    // Not quite in the same place, so they overlap only briefly.
    if (row) row.style.opacity = String(clamp01(1 - 2 * shown.rows));
    mask.style.clipPath = `inset(${y}px ${panel.width - x - width}px ${panel.height - y - height}px ${x}px round ${shown.corner}px)`;
  };
  const frameAt = (p: number) =>
    geometry.current && submenuFrame(p, geometry.current, stacked, radius);
  const finish = () => {
    release();
    if (opening) {
      surface.setShapes([], "stack");
      mask.style.clipPath = mask.style.opacity = "";
    } else onClosed();
  };
  let last = performance.now();
  let tick: (now: number) => boolean;
  if (dismissing) {
    const start = last;
    const depth = clamp01(state.value);
    const from = frameAt(depth);
    tick = (now) => {
      const t = clamp01((now - start) / DISMISS_MS);
      const ease = cubicBezier([0.22, 0.62, 0.34, 1], t);
      const scale = 1 - 0.16 * ease;
      if (from && geometry.current) {
        // About a point near its top, and up a little.
        const { width, height } = geometry.current.panel;
        const { box } = from;
        draw({
          box: {
            x: width * 0.5 + (box.x - width * 0.5) * scale,
            y: height * 0.3 + (box.y - height * 0.3) * scale - 10 * ease,
            width: box.width * scale,
            height: box.height * scale,
          },
          corner: from.corner * scale,
          alpha: from.alpha * (1 - ease),
          rows: from.rows * (1 - ease),
        });
      }
      if (parent) parent.style.scale = String(1 - depth * RECEDE * (1 - t));
      if (labels) labels.style.opacity = String((1 - depth * 0.5) * (1 - t));
      if (t < 1) return true;
      springSet(state, 0);
      finish();
      return false;
    };
    tick(start);
  } else {
    const apply = () => {
      recede(parent, labels, state.value);
      const frame = frameAt(state.value);
      if (frame) draw(frame);
    };
    tick = (now) => {
      const moving = stepSpring(state, Math.max(0, (now - last) / 1000));
      last = Math.max(last, now);
      apply();
      if (!moving) finish();
      return moving;
    };
    apply();
  }
  const stop = runMotion(scene, tick);
  return () => {
    stop();
    release();
  };
}
