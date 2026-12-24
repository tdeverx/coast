// Adapted from unzoid/liquid-glass under MIT (../vendor/LICENSE).
import type { GlassScene, GlassSurfaceHandle, Rect, Shape } from '../vendor';
import { forecastSprings, lookAhead } from '../vendor/scene/ios/forecast';
import { springSet, springTo, stepSpring, type Spring } from '../vendor/core/spring';
import { calloutShapes, tipRect } from './geometry';
import { createGlassFollower, holdControls, type PanelGeometry } from './panel-morph';
import { glideStyle, prefersReducedMotion, runMotion, type RefObject } from './motion-bridge';
/** A standard popover grows from this share of its size, about its trigger. */
const SEED = 0.16;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const grownBy = (v: number, from: number) => Math.max(0.01, from + (1 - from) * v);

/** `rect` with everything `scale` times as far from `origin`. */
const scaled = (rect: Rect, origin: { x: number; y: number }, scale: number): Rect => ({
  x: origin.x + (rect.x - origin.x) * scale,
  y: origin.y + (rect.y - origin.y) * scale,
  width: rect.width * scale,
  height: rect.height * scale,
});

/** The popover's glass at `v` of its way open. */
export function growingCallout(
  v: number,
  { panel, button }: PanelGeometry,
  radius: number,
  arrow: boolean,
): Shape[] {
  const scale = grownBy(v, SEED);
  const origin = { x: button.x + button.width / 2, y: button.y + button.height / 2 };
  const corner = Math.min(radius, panel.width / 2, panel.height / 2);
  const tip = arrow ? tipRect(panel, radius, button) : null;
  return calloutShapes(panel, [corner, corner, corner, corner], tip).map((shape) => ({
    ...shape,
    rect: scaled(shape.rect, origin, scale),
    radii: shape.radii.map((r) => r * scale) as unknown as Shape["radii"],
    merge: shape.merge * scale,
    alpha: clamp01(v * 2),
  }));
}

/** Late enough that the glass is nearly there: the content does not move with it. */
const contentAlpha = (v: number) => {
  const t = clamp01((v - 0.55) / 0.4);
  return t * t * (3 - 2 * t);
};

export function animatePopover({
  open, panel, mask, inner, trigger, geometry, surface, held,
  radius, arrow, replace, scene, spring, onClosed,
}: {
  open: boolean; panel: HTMLElement; mask: HTMLElement; inner: HTMLElement; trigger: HTMLElement;
  geometry: RefObject<PanelGeometry | null>; surface: GlassSurfaceHandle | null;
  held: RefObject<Shape[] | null>; radius: number; arrow: boolean; replace: boolean;
  scene: GlassScene | null; spring: Spring; onClosed: () => void;
}) {
  const live = !replace && !!scene?.controllers && !scene.error && !!surface;
  let release: (() => void) | undefined;
  let follower: ReturnType<typeof createGlassFollower<number>> | undefined;
  const rest = () => {
    follower = undefined;
    const at = geometry.current;
    if (held.current && surface?.element.isConnected)
      surface.setShapes(at && arrow ? growingCallout(1, at, radius, true) : [], 'callout');
    held.current = null;
    release?.();
    release = undefined;
    mask.style.clipPath = mask.style.opacity = '';
  };

  const drawLive = (v: number) => {
    const at = geometry.current;
    if (!at || !scene || !surface) return;
    if (open && v === 1) { rest(); return; }
    let shown: number | undefined = v;
    release ??= holdControls(scene, surface.element);
    held.current = growingCallout(v, at, radius, arrow);
    surface.setShapes(held.current, 'callout');
    if (open) {
      const following = follower ??= createGlassFollower<number>();
      shown = following.push(scene, surface, v);
      if (!following.visible) shown = v;
    } else follower = undefined;
    if (shown === undefined) return;
    const scale = grownBy(shown, SEED);
    const body = growingCallout(shown, at, radius, false)[0]!.rect;
    const { width, height } = at.panel;
    mask.style.opacity = String(contentAlpha(shown));
    mask.style.clipPath = open && shown >= 0.998 ? '' :
      `inset(${body.y}px ${width - body.x - body.width}px ${height - body.y - body.height}px ${body.x}px round ${radius * scale}px)`;
  };
  const draw = (v: number) => {
    if (live) { drawLive(v); return; }
    let transform = `scale(${grownBy(v, SEED)})`;
    const at = geometry.current;
    if (replace && at) {
      const { button, panel: box } = at;
      const sx = grownBy(v, button.width / (box.width || 1));
      const sy = grownBy(v, button.height / (box.height || 1));
      transform = `translate(${button.x * (1-v)}px,${button.y * (1-v)}px) scale(${sx},${sy})`;
    }
    const a = clamp01(v * (replace ? 5 : 2));
    glideStyle(scene, inner, { opacity: String(clamp01((v - 0.3) * 2)) });
    glideStyle(scene, panel, { transform: v === 1 ? '' : transform, opacity: String(a) });
    if (replace) {
      trigger.toggleAttribute('data-lg-hidden', a === 1);
      trigger.style.setProperty('--_lg-source-opacity', String(1-a));
    }
  };
  const target = Number(open);
  if (prefersReducedMotion() || (!spring.active && spring.value === target)) {
    springSet(spring, target); draw(target);
    if (!open) { rest(); onClosed(); }
    return;
  }
  springTo(spring, target, { dampingRatio: open ? (replace ? .74 : .82) : .94, response: open ? (replace ? .36 : .38) : .28 });
  let last = performance.now();
  const start = last;
  const ahead = () => scene?.controllers ? lookAhead(start, () => forecastSprings([spring], () => spring.value).map((f) => f.value)) : undefined;
  draw(spring.value);
  const stop = runMotion(scene, (now) => {
    const moving = stepSpring(spring, Math.max(0, now - last) / 1000);
    last = Math.max(last, now);
    const future = moving ? ahead() : undefined;
    draw(spring.value);
    // Preserve the upstream spring timeline even on devices whose paint is decoupled.
    if (future && !live) glideStyle(scene, inner, { opacity: String(clamp01((spring.value - .3) * 2)) },
      future.plan((v) => ({ opacity: String(clamp01((v - .3) * 2)) })));
    if (!moving && !open) { rest(); onClosed(); }
    return moving;
  }, !live);
  return () => { stop(); release?.(); };
}
