// Adapted from unzoid/liquid-glass under MIT (../vendor/LICENSE).
import {
  contentBlur,
  morphFrame,
  retarget,
  saveMorph,
  setFilter,
  stepMorph,
  type Morph,
} from "../vendor/motion/menu";
import type { Rect, Rgba } from "../vendor/protocol";
import type { GlassScene, GlassSurfaceHandle } from "../vendor/scene/scene";
import { forecast, lookAhead, type Ahead } from "../vendor/scene/ios/forecast";
import { pictureTools, type ToolRun } from "../compositions/tool-run";
import { glideStyle, pressAhead, pressBodies, prefersReducedMotion, runMotion } from "./motion-bridge";
import type { RefObject } from "./motion-bridge";

export type PanelGeometry = Pick<
  Parameters<typeof morphFrame>[1],
  "panel" | "button" | "side" | "drop"
>;

type MorphView = ReturnType<typeof morphFrame>;

/** Matches `GlassSelectTrigger`'s default invalid tint so the morphing trigger stays red-tinted. */
const INVALID_SELECT_TINT: Rgba = [1, 59 / 255, 48 / 255, 0.1];

export function menuBody(
  rect: Rect,
  radius: number,
  merge: number,
  alpha = 1,
  tint: Rgba | null = null,
) {
  const corner = Math.min(radius, rect.width / 2, rect.height / 2);
  return {
    role: "body" as const,
    rect,
    radii: [corner, corner, corner, corner] as const,
    lift: 0,
    magnify: 1,
    alpha,
    merge,
    tint,
    light: 0,
  };
}

/** The toolbar glass each open menu's trigger has given it. */
const given = new WeakMap<HTMLElement, ToolRun>();

export function resetTrigger(trigger: HTMLElement) {
  given.get(trigger)?.give(false);
  given.delete(trigger);
  trigger.removeAttribute("data-lg-hidden");
  trigger.style.removeProperty("--lg-menu-icon");
  trigger.style.removeProperty("--lg-menu-icon-transform");
}

/** How long a closed panel waits for the picture without it, should none come, ms. */
const HAND_BACK_MS = 100;

export function syncFaceProxy(host: HTMLElement | null, button: Rect, trigger: HTMLElement) {
  if (!host) return;
  const cs = getComputedStyle(trigger);
  host.style.left = `${button.x}px`;
  host.style.top = `${button.y}px`;
  // The portal no longer inherits the trigger's layout constraints (e.g. a
  // narrow select inside a popover). Its measured border box is authoritative.
  host.style.minWidth = host.style.minHeight = "0";
  host.style.width = `${button.width}px`;
  host.style.height = `${button.height}px`;
  host.style.padding = cs.padding;
  host.style.borderRadius = cs.borderRadius;
  host.style.color = cs.color;
  host.style.font = cs.font;
  host.style.letterSpacing = cs.letterSpacing;
  host.style.justifyContent = cs.justifyContent;
  host.style.gap = cs.gap;
  host.style.textAlign = cs.textAlign;
  for (const attr of ["data-lg-select-trigger", "data-placeholder", "data-invalid"]) {
    if (trigger.hasAttribute(attr)) host.setAttribute(attr, "");
    else host.removeAttribute(attr);
  }
  const sizeAttr = trigger.getAttribute("data-size");
  if (sizeAttr !== null) host.setAttribute("data-size", sizeAttr);
  else host.removeAttribute("data-size");
}

/**
 * Whether an opening morph is as good as done. The label spring has a long, subpixel tail. Don't
 * redraw overlapping glass underneath a submenu while the last fractions of a pixel settle.
 */
const isOpen = (state: Morph) =>
  Math.abs(state.open.value - 1) < 0.00015 &&
  Math.abs(state.open.velocity) < 0.004 &&
  Math.abs(state.scale.value - 1) < 0.0005 &&
  Math.abs(state.scale.velocity) < 0.01 &&
  Math.abs(state.kick.value) < 0.0003 &&
  Math.abs(state.round.value) < 0.001;

/** Whether a panel that has no glass to go back to has faded out. */
const gone = (state: Morph) => state.veil.value < 0.004 && state.label.value < 0.004;

/** Whether the content is where it rests, near enough to take its transform off. */
const isStill = (view: MorphView) =>
  Math.abs(view.contentScale - 1) < 0.0005 &&
  Math.abs(view.shift.x) < 0.05 &&
  Math.abs(view.shift.y) < 0.05;

// Never quite nothing: WebKit does not hand an animation with a singular scale to the compositor.
const iconTransformOf = (view: MorphView) =>
  `translate3d(${view.tx}px,${view.ty}px,0) scale(${Math.max(0.01, view.buttonScale)},${Math.max(0.01, view.buttonScaleY)})`;

/**
 * Holds back what the page paints until the glass drawn with it is on screen: the worker shows a
 * frame a little after its tick. Gives the newest value whose glass is up, or nothing if no new
 * one is.
 */
export function createGlassFollower<T>() {
  const pending: { frame: number; value: T }[] = [];
  let visible = false;
  return {
    /** Whether the worker has shown any of these frames yet. */
    get visible() {
      return visible;
    },
    push(scene: GlassScene, surface: GlassSurfaceHandle, value: T): T | undefined {
      const { next, shown } = scene.frameOf(surface.element);
      // The pacer can step the springs without posting a frame while the worker is busy, so
      // several values can have the same frame. Only the last can ever appear on the canvas.
      if (pending.at(-1)?.frame === next) pending.pop();
      pending.push({ frame: next, value });
      let latest: T | undefined;
      while (pending[0] && pending[0].frame <= shown) latest = pending.shift()!.value;
      visible ||= latest !== undefined;
      return latest;
    },
  };
}

/** How many motions are holding each panel's controls. */
const holds = new WeakMap<Element, number>();

/**
 * While a panel moves or changes shape on iOS, its glass controls keep the pictures they have:
 * drawing each of them again costs more than a frame. Returns what ends it, once.
 */
export function holdControls(scene: GlassScene | null, panel: HTMLElement): () => void {
  if (!scene?.controllers) return () => {};
  holds.set(panel, (holds.get(panel) ?? 0) + 1);
  panel.setAttribute("data-lg-revealing", "");
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    const left = holds.get(panel)! - 1;
    holds.set(panel, left);
    if (left) return;
    panel.removeAttribute("data-lg-revealing");
    scene.invalidate(panel);
  };
}

/** How far each open panel's glass was given room to overhang, px. */
const rooms = new WeakMap<GlassSurfaceHandle, number>();

/** A single clock for the merging glass bodies, the trigger face and the clipped content. */
export function animatePanelMorph({
  state,
  opening,
  geometry,
  trigger,
  mask,
  inner,
  proxy,
  scene,
  surface,
  radius,
  replace,
  run = null,
  kicked = false,
  popupTint,
  immediate = false,
  onClosed,
}: {
  state: Morph;
  opening: boolean;
  geometry: RefObject<PanelGeometry | null>;
  trigger: HTMLElement;
  mask: HTMLElement;
  inner: HTMLElement;
  proxy: RefObject<HTMLElement | null>;
  scene: GlassScene | null;
  surface: GlassSurfaceHandle | null;
  radius: number;
  replace: boolean;
  /** The toolbar glass the trigger is on: the panel comes out of all of it. */
  run?: ToolRun | null;
  /** The panel leaves a trigger that is no glass with the kick of one that is. */
  kicked?: boolean;
  popupTint?: RefObject<string | null | undefined>;
  immediate?: boolean;
  onClosed: () => void;
}) {
  if (opening && scene?.controllers && !scene.error && !surface) return;
  const instant = immediate || prefersReducedMotion() || !!scene?.error;
  retarget(state, opening, instant);
  const glass = replace && (!!run || trigger.hasAttribute("data-lg-button"));
  const bodyOf = () => (!glass ? undefined : run ? run.body() : pressBodies.get(trigger));
  const pressOf = () => (!glass ? undefined : run ? run.ahead() : pressAhead.get(trigger));
  const start = geometry.current;
  if (!start) return;
  if (surface && glass) {
    const b = start.button;
    const p = start.panel;
    const pull = bodyOf();
    const reach = pull
      ? Math.max(-pull.x, -pull.y, pull.x + pull.width - b.width, pull.y + pull.height - b.height)
      : 0;
    // Allocate once. Resizing the worker's canvas partway through the melt drops a frame, and
    // holds the content back until the new size is on screen: closing keeps the room it opened with.
    const room = Math.ceil(
      Math.max(0, -b.x, -b.y, b.x + b.width - p.width, b.y + b.height - p.height) +
        20 +
        Math.max(8, reach),
    );
    if (opening || room > (rooms.get(surface) ?? 0)) {
      rooms.set(surface, room);
      surface.update({ overhang: room });
    }
    if (run) {
      if (proxy.current) pictureTools(proxy.current, run);
      if (given.get(trigger)?.bar !== run.bar) given.get(trigger)?.give(false);
      given.set(trigger, run);
      run.give(true);
    } else trigger.setAttribute("data-lg-hidden", "");
  }
  if (glass) syncFaceProxy(proxy.current, start.button, trigger);
  const ios = scene?.controllers;
  const popover = mask.hasAttribute("data-lg-popover-clip");
  const release = popover && surface && !instant ? holdControls(scene, surface.element) : () => {};
  let faceGone = false;
  /** The frame that shows the trigger's own glass again, once the panel has closed. */
  let handBack = 0;
  let handedAt = 0;
  const begun = performance.now();
  // A popover's controls are glass themselves: they stay where they are laid out.
  const still = popover;
  const follower = createGlassFollower<MorphView>();
  let started = false;
  const viewOf = (at: PanelGeometry, pressed: Rect | undefined) =>
    morphFrame(state, { ...at, pressed, seedless: !glass, kicked, popover, radius });
  const innerStyle = (view: MorphView) => {
    const opacity = view.contentAlpha >= 0.999 ? "" : String(view.contentAlpha);
    if (still) return { opacity };
    const transform = isStill(view)
      ? ""
      : `translate3d(${view.shift.x}px,${view.shift.y}px,0) scale(${view.contentScale})`;
    return { transform, opacity };
  };
  const faceStyle = (view: MorphView) =>
    view.buttonScale > 0.01
      ? {
          opacity: view.iconAlpha < 0.01 ? "0" : String(view.iconAlpha),
          transform:
            view.buttonScale === 1 && view.buttonScaleY === 1 && !view.tx && !view.ty
              ? ""
              : iconTransformOf(view),
        }
      : { opacity: "0", transform: iconTransformOf(view) };
  /** The rest of the morph on iOS, for what the compositor moves along with the glass. */
  const lookOn = (at: PanelGeometry): Ahead<MorphView> => {
    const press = pressOf();
    const { panel: p, button: b } = at;
    const place = [p.width, p.height, b.x, b.y, b.width, b.height].join();
    return lookAhead(`${begun}:${place}:${press?.key}`, () => {
      const pressed = press?.frames();
      const held = bodyOf();
      let tick = 0;
      return forecast({ save: () => saveMorph(state) }, (dt) => {
        const moving = stepMorph(state, dt) && !(opening && isOpen(state));
        const view = viewOf(at, pressed ? (pressed[tick++] ?? pressed.at(-1))?.body : held);
        return { moving, view };
      }).map((frame) => frame.view);
    });
  };
  const apply = (final = false) => {
    const at = geometry.current;
    if (!at) return;
    const view = viewOf(at, bodyOf());
    const buttonTint =
      !popupTint?.current && trigger.hasAttribute("data-invalid") ? INVALID_SELECT_TINT : null;
    const shapes = [menuBody(view.panel, view.corner, view.merge, view.alpha)];
    if (glass && view.buttonScale > 0.01)
      shapes.push(menuBody(view.button, Infinity, view.merge, 1, buttonTint));
    surface?.setShapes(shapes, "morph");
    const playing = ios && scene && surface && !instant && !final;
    let clip: MorphView | undefined = view;
    if (playing) {
      // Growing, the content waits for the glass it lies on. Shrinking, it must not outlast it.
      if (opening) clip = follower.push(scene, surface, view);
      else if (!started) return;
      if (opening && !follower.visible) {
        // Seed the content before the first paint. On a reversal keep the
        // previous styles until the worker has presented the new direction.
        if (state.open.value !== 0) return;
        clip = view;
      }
    }
    const ahead = playing && !popover && (!opening || follower.visible) ? lookOn(at) : undefined;
    if (clip) {
      const p = clip.panel;
      const { width: w, height: h } = at.panel;
      mask.style.clipPath =
        clip.grown >= 0.998 && opening
          ? ""
          : `inset(${p.y}px ${w - p.x - p.width}px ${h - p.y - p.height}px ${p.x}px round ${clip.corner}px)`;
    }
    if (!still) {
      // What the page paints is there before its glass.
      const seen = clip ?? null;
      if (seen) setFilter(inner, contentBlur(seen.blur, seen.contentAlpha));
      glideStyle(scene, inner, innerStyle(view), ahead?.plan(innerStyle));
    } else if (clip) glideStyle(scene, popover ? mask : inner, innerStyle(clip));
    if (!replace) return;
    const iconTransform = glass && view.buttonScale > 0.01 ? iconTransformOf(view) : "";
    const iconOpacity = view.iconAlpha < 0.01 ? "0" : String(view.iconAlpha);
    const host = proxy.current;
    if (host && glass) {
      if (
        ios &&
        faceGone &&
        view.buttonScale <= 0.01 &&
        trigger.hasAttribute("data-lg-face-proxied")
      )
        return;
      faceGone = view.buttonScale <= 0.01;
      glideStyle(scene, host, faceStyle(view), ahead?.plan(faceStyle));
      // Dissolve the invalid ring before the droplet neck forms, and restore it once absorbed.
      if (host.hasAttribute("data-invalid")) {
        const ring = Math.max(0, Math.min(1, 1 - view.grown / 0.14));
        host.style.setProperty("--_lg-ring", ring < 0.01 ? "0" : String(ring));
      }
      // While the face is proxied inside the ignored host, the trigger's own face is hidden:
      // writing CSS vars onto the trigger would wake the scene's MutationObserver every frame.
      if (trigger.hasAttribute("data-lg-face-proxied")) return;
    }
    if (run) return;
    if (iconTransform) trigger.style.setProperty("--lg-menu-icon-transform", iconTransform);
    trigger.style.setProperty("--lg-menu-icon", iconOpacity);
  };
  const finish = () => {
    release();
    if (opening) {
      surface?.setShapes([], "morph");
      return;
    }
    resetTrigger(trigger);
    onClosed();
  };
  /**
   * On iOS a picture comes a refresh after its tick. The trigger takes its glass back, and the
   * panel's goes, in one of them; only then may the panel leave the page.
   */
  const giveBack = (now: number) => {
    if (!glass || !ios || !scene || !surface || scene.error) {
      finish();
      return false;
    }
    release();
    resetTrigger(trigger);
    surface.element.setAttribute("data-lg-hidden", "");
    handBack = scene.frameOf(run?.bar ?? trigger).next;
    handedAt = now;
    return true;
  };
  apply();
  if (instant) {
    finish();
    return;
  }
  let last = performance.now();
  const tick = (now: number) => {
    if (handBack) {
      if (
        scene &&
        scene.frameOf(run?.bar ?? trigger).shown < handBack &&
        now - handedAt < HAND_BACK_MS
      )
        return true;
      onClosed();
      return false;
    }
    const dt = Math.max(0, (now - last) / 1000);
    last = Math.max(now, last);
    started = true;
    const moving = stepMorph(state, dt);
    const settled = ios && opening && isOpen(state);
    if (settled) retarget(state, true, true);
    apply(!moving || !!settled);
    if (
      !moving ||
      settled ||
      (!opening &&
        (glass
          ? state.open.value <= 0.006 && Math.abs(1 - state.trigger.value) < 0.012
          : gone(state)))
    ) {
      if (!opening) return giveBack(now);
      finish();
      return false;
    }
    return true;
  };
  // Update both the DOM and the two glass bodies on the renderer's clock.
  const stop = runMotion(scene, tick, !popover && !mask.hasAttribute("data-lg-ignore"));
  return () => {
    stop();
    release();
    if (handBack) surface?.element.removeAttribute("data-lg-hidden");
  };
}
