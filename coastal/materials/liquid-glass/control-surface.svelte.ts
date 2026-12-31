// Runtime bindings adapted from upstream React hooks (MIT; see vendor/LICENSE).
import { untrack } from 'svelte';
import { waits } from '../../tokens/hands';
import { useMaterialScene } from './scene-context';
import { provideSurface, rectWithin, useFallbackAppearance, useMaterialGroup } from './surface-context';
import type { Made } from '../materials';
import { resizedWhole } from '../resized';
import type { DragPadHandlers, GlassScene, GlassSurfaceHandle, Radii, Rect, Shape, SurfaceOptions } from './vendor';
import { sameSurfaceOptions } from './surface-options';
import { sameShapes } from './vendor/motion/shape';
import { injectStyles } from './vendor/scene/styles';
import { writeInline, type GlidePlan, type GlideStyle } from './vendor/scene/ios/glide';

let motionQuery: MediaQueryList | undefined;
export const reducedMotion = () => {
  if (typeof matchMedia !== 'function') return false;
  return (motionQuery ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
};
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
export const rectIn = rectWithin;
export const pointIn = (e: { clientX: number; clientY: number }, node: HTMLElement) => {
  const r = node.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * node.offsetWidth / (r.width || 1),
    y: (e.clientY - r.top) * node.offsetHeight / (r.height || 1),
  };
};
export function capture(node: HTMLElement, event: PointerEvent) {
  try { node.setPointerCapture?.(event.pointerId); } catch { /* ended, synthetic or detached */ }
}
export function clickGuard() {
  let releasedAt = -Infinity;
  return {
    mark() { releasedAt = performance.now(); },
    consume() {
      const follows = performance.now() - releasedAt < 500;
      releasedAt = -Infinity;
      return follows;
    },
  };
}

const faceInsets = new Map<HTMLElement, string>();
const flushFaces = () => {
  for (const [face, inset] of faceInsets) if (face.style.inset !== inset) face.style.inset = inset;
  faceInsets.clear();
};
export function fitThumbFace(face: HTMLElement, size: { width: number; height: number }, shapes: readonly Shape[]) {
  const rect = shapes[0]?.rect;
  const inset = rect
    ? `${rect.y}px ${size.width - rect.x - rect.width}px ${size.height - rect.y - rect.height}px ${rect.x}px`
    : '0px';
  if (!faceInsets.size) queueMicrotask(flushFaces);
  faceInsets.set(face, inset);
}
export function faceTransform(body: Rect, width: number, height: number) {
  if (!width || !height) return '';
  const dx = body.x + (body.width - width) / 2;
  const dy = body.y + (body.height - height) / 2;
  if (!dx && !dy && width === body.width && height === body.height) return '';
  return `translate3d(${dx}px,${dy}px,0) scale(${body.width / width},${body.height / height})`;
}
export function ringRadius({ width, height }: Rect, radii: Radii) {
  if (width <= 0 || height <= 0) return '';
  const axis = (length: number) => radii.map((r) => `${(r / length) * 100}%`).join(' ');
  return `${axis(width)} / ${axis(height)}`;
}
export function glideStyle(scene: GlassScene | undefined, node: HTMLElement, style: GlideStyle | null, plan?: GlidePlan) {
  if (scene) scene.glide(node, style, plan);
  else if (style) writeInline(node, style);
}

/**
 * What `draw` is given when there is no glass: the size of the thing, and nobody to draw its shapes. The size is told, not looked up:
 * every body on the page is asked in every picture, and between what the others wrote each look laid the whole page out again.
 */
function standIn(element: HTMLElement, changed: () => void): GlassSurfaceHandle {
  let size: { width: number; height: number } | undefined;
  const look = () => {
    const width = element.offsetWidth, height = element.offsetHeight;
    if (width === size?.width && height === size.height) return false;
    size = { width, height };
    return true;
  };
  // Before the screen shows the new size, so what is drawn for it is never a picture late.
  const stop = resizedWhole(() => { if (look()) changed(); }, element);
  return {
    id: 0, element, smoothing: 1, tone: 'dark',
    get size() { if (!size) look(); return size!; },
    radii: [0, 0, 0, 0], onTone: () => () => {}, setShapes() {}, update() {}, remove: stop,
  };
}

export function controlSurface(
  node: () => HTMLElement | undefined,
  /** With `plain` the renderer never hears of it: it moves the same, and `draw` gets something with its size in place of glass. */
  options: () => Made,
  draw?: (now: number, dt: number, handle?: GlassSurfaceHandle) => boolean,
  movesLayout: boolean | (() => boolean) = false,
  /** Whether its group draws it. One that changes its mind is drawn both ways until the new one is there, so it never blinks. */
  joinGroup: boolean | (() => boolean) = true,
) {
  const read = useMaterialScene();
  const group = useMaterialGroup();
  const fallback = useFallbackAppearance();
  let active = $state.raw<GlassSurfaceHandle>();
  const joins = $derived(typeof joinGroup === 'function' ? joinGroup() : joinGroup);
  /** The one before it, for as long as the new one is not there yet. */
  let before: { handle: GlassSurfaceHandle; timer: ReturnType<typeof setTimeout> } | undefined;
  const forget = () => { if (!before) return; clearTimeout(before.timer); before.handle.remove(); before = undefined; };
  $effect(() => forget);
  $effect(() => (joins ? group?.flowing() : undefined));
  provideSurface(() => active);
  let awake = true;
  let fallbackFrame = 0;
  let prepared: { handle: GlassSurfaceHandle; options: SurfaceOptions } | undefined;
  let lastShapes = new Map<string, readonly Shape[]>();
  const setShapes = (shapes: readonly Shape[], layer: string) => {
    if (!active || sameShapes(shapes, lastShapes.get(layer) ?? [])) return;
    active.setShapes(shapes, layer);
    lastShapes.set(layer, shapes);
  };
  function wake() {
    if (!draw || !node()) return;
    awake = true;
    const scene = read?.();
    if (scene) {
      scene.requestFrame();
    } else if (!fallbackFrame) {
      let last = performance.now();
      fallbackFrame = requestAnimationFrame(function frame(now) {
        fallbackFrame = 0;
        awake = draw(now, Math.max(0, Math.min(.1, (now - last) / 1000)));
        if (awake) { last = now; fallbackFrame = requestAnimationFrame(frame); }
      });
    }
  }
  $effect.pre(() => {
    const element = node();
    const appearance = fallback?.();
    const { body, appearance: own, plain } = options();
    if (plain || !appearance || !element || body === false) return;
    element.setAttribute('data-lg-fallback', '');
    element.setAttribute('data-lg-appearance', own ?? appearance);
    return () => {
      element.removeAttribute('data-lg-fallback');
      if (!element.hasAttribute('data-lg-surface')) element.removeAttribute('data-lg-appearance');
    };
  });
  const flat = $derived(!!options().plain);
  $effect(() => {
    const element = node();
    const scene = read?.();
    if (!element) return;
    injectStyles(element.ownerDocument);
    const shared = joins && group && !group.flat ? group : undefined;
    // Two of the same kind on one node would be in each other's way.
    if (before && before.handle.id < 0 === !!shared) forget();
    const initial = untrack(options);
    let step: ((now: number, dt: number) => boolean) | undefined;
    const own = scene ? flat ? standIn(element, () => { if (step?.(performance.now(), 0)) wake(); }) : (shared ?? scene).addSurface(element, initial) : undefined;
    active = own;
    lastShapes = new Map();
    prepared = own ? { handle: own, options: initial } : undefined;
    untrack(wake);
    let lastSize: GlassSurfaceHandle['size'] | undefined;
    let lastRadii: GlassSurfaceHandle['radii'] | undefined;
    step = draw && own && ((now, dt) => {
      const size = own.size;
      const radii = own.radii;
      // A group places its members itself, so nothing here changes when the page under them moves.
      if (!awake && lastSize === size && lastRadii === radii) return false;
      awake = draw(now, dt, own);
      lastSize = size;
      lastRadii = radii;
      return awake;
    });
    const stop = scene && step && scene.animate(step, { movesLayout: typeof movesLayout === 'function' ? movesLayout() : movesLayout });
    return () => {
      cancelAnimationFrame(fallbackFrame);
      fallbackFrame = 0;
      stop && stop();
      if (own && typeof joinGroup === 'function' && group) { forget(); before = { handle: own, timer: setTimeout(forget, waits.rests) }; }
      else own?.remove();
      active = undefined;
    };
  });
  $effect(() => {
    const current = active;
    const next = options();
    if (current && (!prepared || prepared.handle !== current || !sameSurfaceOptions(prepared.options, next))) {
      current.update(next);
      prepared = { handle: current, options: next };
    }
    untrack(wake);
  });
  return { wake, setShapes, group, get handle() { return active; }, get scene(): GlassScene | undefined { return read?.(); } };
}

export function controlDragPad(
  node: () => HTMLElement | undefined,
  enabled: () => boolean,
  handlers: DragPadHandlers,
) {
  const scene = useMaterialScene();
  let padded = $state(false);
  $effect(() => {
    const host = node();
    const owner = scene?.();
    const pad = host && enabled() && owner?.createDragPad(host, handlers);
    padded = !!pad;
    if (pad) host?.setAttribute('data-lg-padded', '');
    return () => {
      if (pad) {
        pad.destroy();
        host?.removeAttribute('data-lg-padded');
      }
    };
  });
  return () => padded;
}
