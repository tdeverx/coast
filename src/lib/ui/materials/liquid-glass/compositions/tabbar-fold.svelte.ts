import { untrack } from 'svelte';
import { createSpring, springSet, springTo, stepSpring } from '../vendor';
import type { GlassScene, Radii, Rect, Shape } from '../vendor';
import { glide } from '../vendor/scene/ios/glide';
import { panelSampleHz, playTracks, springSamples } from '../vendor/scene/ios/panel';
import { localRect } from './surface-motion.svelte';

/**
 * Reshapes a bar's glass for this frame. `slots` are the resting pills of the bar's tabs, in the
 * px of `bar`, as the shapes are.
 */
export type BarFold = (
  shapes: Shape[],
  bar: Rect,
  slots: readonly Rect[],
  now: number,
  dt: number,
) => { shapes: Shape[]; moving: boolean };

/** The compact bar's box along the expanded one, px. */
interface CompactBox {
  readonly x: number;
  readonly width: number;
}

/** Close enough to rest to hand over to the resting layout: under half a px of travel. */
const REST = { progress: 0.002, speed: 0.03 };
/** Stop waiting for a frame that the renderer never reports. */
const LOST_FRAME_MS = 250;
/** Samples from before a reversal that playback starts with, to carry on from what is showing. */
const PAST_SAMPLES = 2;
const SAMPLE_MS = 1000 / panelSampleHz;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The bar's shapes at `progress` from expanded (0) to compact (1). */
export function foldShapes(
  shapes: readonly Shape[],
  bar: Rect,
  slots: readonly Rect[],
  anchor: number,
  compact: CompactBox,
  progress: number,
): Shape[] {
  const slot = slots[anchor];
  if (!slot || progress === 0) return [...shapes];
  // The compact pill keeps the end padding of the expanded bar's outer tabs.
  const inset = Math.min(...slots.map((s) => s.x));
  const body = lerp(0, compact.x, progress);
  const shrink = lerp(0, bar.width - compact.width, progress);
  const centre = compact.x + compact.width / 2;
  const scale = lerp(1, (compact.width - 2 * inset) / slot.width, progress);
  return shapes.map((s) => {
    const rect =
      s.role === "body"
        ? { ...s.rect, x: body + s.rect.x, width: s.rect.width - shrink }
        : {
            ...s.rect,
            // A previous selection can still be landing. Its remaining horizontal
            // travel must vanish as the bar converges on a single icon.
            x: lerp(s.rect.x + s.rect.width / 2, centre, progress) - (s.rect.width * scale) / 2,
            width: s.rect.width * scale,
          };
    const half = Math.min(rect.width, rect.height) / 2;
    const [a, b, c, d] = s.radii;
    const radii: Radii = [
      Math.min(a, half),
      Math.min(b, half),
      Math.min(c, half),
      Math.min(d, half),
    ];
    return { ...s, rect, radii };
  });
}

/** Read both layouts, measuring the canvas while its host still fits its last frame. */
function measureFold(bar: HTMLElement, width: string, fromCompact: boolean) {
  const from = bar.getBoundingClientRect();
  const scale = from.width / (bar.offsetWidth || 1) || 1;
  const canvas = bar.querySelector<HTMLCanvasElement>("[data-lg-canvas]");
  // On expansion the canvas still has its compact offset until the scene moves it.
  const expanded = fromCompact ? undefined : canvas?.getBoundingClientRect();
  const before = bar.style.width;
  bar.style.width = width;
  const to = bar.getBoundingClientRect();
  const box = expanded ?? canvas?.getBoundingClientRect();
  bar.style.width = before;
  return {
    compact: { x: (to.left - from.left) / scale, width: to.width / scale },
    left: from.left / scale,
    scale,
    canvas: {
      x: (box?.left ?? from.left) / scale,
      width: (box?.width ?? 0) / scale,
      pixels: canvas?.width ?? 0,
    },
  };
}

interface Piece {
  readonly icon: HTMLElement | null;
  readonly label: HTMLElement | null;
  readonly start: number;
  readonly travel: number;
  /** How far the active icon drops to the middle as its label goes, px (see the compact styles). */
  readonly drop: number;
  readonly active: boolean;
}

// The canvas and each native icon snap their left edges independently. A middle tab can
// land just shy of a half pixel after flex layout, then round the other way when alone.
// Match both painted endpoints and interpolate between them without rounding each frame.
export function iconOffsets(
  left: number,
  compactLeft: number,
  canvas: { x: number; width: number; pixels: number },
  layoutScale: number,
  dpr: number,
) {
  const scale = layoutScale * dpr;
  // DOMRects are single precision in Chromium. Preserve an exact half-device-pixel
  // tie when converting the reported CSS position back to screen pixels.
  const snap = (x: number) => Math.round(Math.fround(x * scale)) / scale;
  const native = snap(left);
  // Both edges of the canvas snap. A change in its painted width shifts the
  // rightmost icon the most, even when the left edge is perfectly aligned.
  const paintedLeft = snap(canvas.x);
  const paintedWidth = snap(canvas.x + canvas.width) - paintedLeft;
  // Ignore a stale backing store while the renderer is resizing.
  const stretch =
    canvas.pixels && Math.abs(paintedWidth * dpr - canvas.pixels) < 1.5
      ? (paintedWidth * dpr) / canvas.pixels
      : 1;
  return {
    start: paintedLeft + (left - canvas.x) * stretch - native,
    travel: snap(compactLeft) - native,
  };
}

/** Gather the tabs towards the compact bar; only the active one's icon stays. */
function tabTracks(pieces: readonly Piece[]) {
  const tracks: {
    element: HTMLElement;
    frame: (p: number) => { transform: string; opacity?: string };
  }[] = [];
  const fade = (p: number) => String(Math.min(1, Math.max(0, 1 - 2 * p)));
  for (const { icon, label, start, travel, drop, active } of pieces) {
    const x = (p: number) => lerp(start, travel, p);
    if (icon)
      tracks.push({
        element: icon,
        frame: (p) => {
          // Only horizontal travel follows the glass past its expanded width.
          const fold = Math.max(0, p);
          return active
            ? { transform: `translate(${x(p)}px,${drop * fold}px)` }
            : { transform: `translate(${x(p)}px,0px) scale(${1 - 0.3 * fold})`, opacity: fade(p) };
        },
      });
    if (label)
      tracks.push({
        element: label,
        frame: (p) => ({ transform: `translate(${x(p)}px,0px)`, opacity: fade(p) }),
      });
  }
  return tracks;
}

function releaseTabs(scene: GlassScene | null, pieces: readonly Piece[]): void {
  for (const { icon, label } of pieces)
    for (const node of [icon, label]) {
      if (!node) continue;
      scene?.glide(node, null);
      node.style.transform = node.style.opacity = node.style.willChange = "";
    }
}

interface FoldFrame {
  readonly frame: number;
  at: number;
  readonly progress: number;
}

/** The progress at `at` between frames, held before the first one. */
function progressAt(frames: readonly FoldFrame[], at: number): number {
  const next = frames.findIndex((f) => f.at > at);
  if (next < 0) return frames.at(-1)!.progress;
  const b = frames[next]!;
  const a = frames[next - 1];
  return a ? lerp(a.progress, b.progress, (at - a.at) / (b.at - a.at)) : b.progress;
}

/** The port retains the canvas, worker-frame trail and iOS compositor handoff. */
export function useTabBarFold(
  host: () => HTMLElement | undefined,
  folded: () => boolean,
  activeValue: () => string | null,
  compactWidth: string,
  getScene: () => GlassScene | undefined,
) {
  const initial = untrack(folded);
  let rest = $state<boolean | null>(initial);
  let fold: BarFold | null = null;
  const spring = createSpring(Number(initial));
  let savedPieces: Piece[] = [];
  let trail: FoldFrame[] = [];
  const folding = $derived(rest !== folded() && !!getScene() && !getScene()?.error && !getScene()?.reducedMotion);
  $effect(() => {
    const desired = folded();
    const moving = folding;
    const scene = getScene();
    const bar = host();
    const target = Number(desired);
    if (!moving || !bar || !scene) {
      fold = null;
      trail = [];
      releaseTabs(scene ?? null, savedPieces);
      savedPieces = [];
      springSet(spring, target);
      rest = desired;
      return;
    }
    const previousRest = untrack(() => rest);
    rest = null;
    const { compact, left, scale, canvas } = measureFold(bar, compactWidth, previousRest === true);
    const dpr = window.devicePixelRatio || 1;
    const active = untrack(activeValue);
    const tabs = [...bar.querySelectorAll<HTMLElement>('[data-lg-tab]')].filter((tab) => tab.closest('[data-lg-tabbar]') === bar);
    const anchor = Math.max(0, tabs.findIndex((tab) => tab.dataset.value === active));
    const list = savedPieces = tabs.map((tab, i) => {
      const rect = localRect(tab, bar);
      const icon = tab.querySelector<HTMLElement>('[data-lg-tab-icon]');
      const base = left - (icon?.offsetWidth ?? 0) / 2;
      const { start, travel } = iconOffsets(base + rect.x + rect.width / 2, base + compact.x + compact.width / 2, canvas, scale, dpr);
      return { icon, label: tab.querySelector<HTMLElement>('[data-lg-tab-label]'), start, travel,
        drop: (12 + (parseFloat(getComputedStyle(tab).rowGap) || 0)) / 2, active: i === anchor };
    });
    for (const { icon, label, start } of list) {
      icon?.style.setProperty('--_lg-tab-start', `${start}px`);
      for (const node of [icon, label]) if (node) node.style.willChange = 'transform,opacity';
    }
    const frames = trail;
    if (!frames.length) frames.push({ frame: 0, at: 0, progress: spring.value });
    const tracks = tabTracks(list);
    const placeTabs = (p: number) => {
      for (const { element, frame } of tracks) scene.glide(element, frame(p));
    };
    springTo(spring, target, desired
      ? { dampingRatio: 0.9, response: 0.38, clamp: true }
      : { dampingRatio: 0.8, response: 0.42 });
    const newest = frames.at(-1)!;
    const past = Array.from({ length: PAST_SAMPLES }, (_, i) =>
      progressAt(frames, newest.at - (PAST_SAMPLES - i) * SAMPLE_MS));
    const playback = scene.controllers
      ? playTracks(scene, tracks, [...past, ...springSamples(spring)])
      : null;
    if (!playback) placeTabs(frames[0]!.progress);
    let started = false;
    let done = false;
    fold = (shapes, barRect, slots, now, dt) => {
      if (playback && !started) {
        started = true;
        const before = now - dt * 1000;
        if (newest.frame === 0) newest.at = before;
        playback.startAt(before - PAST_SAMPLES * SAMPLE_MS + glide.latencyMs);
      }
      stepSpring(spring, dt);
      if (Math.abs(spring.value - target) < REST.progress && Math.abs(spring.velocity) < REST.speed)
        springSet(spring, target);
      if (playback || frames.at(-1)!.progress !== spring.value)
        frames.push({ frame: scene.frameOf(bar).next, at: now, progress: spring.value });
      if (playback)
        while (frames[1] && now - frames[1].at > PAST_SAMPLES * SAMPLE_MS) frames.shift();
      const moving = spring.active || (!playback && frames.length > 1);
      if (!moving && !done) { done = true; rest = desired; }
      return { shapes: foldShapes(shapes, barRect, slots, anchor, compact, spring.value), moving };
    };
    scene.requestFrame();
    if (playback) return playback.stop;
    let follower = requestAnimationFrame(function follow(now) {
      const { shown } = scene.frameOf(bar);
      let moved = false;
      while (frames[1] && (frames[1].frame <= shown || now - frames[1].at > LOST_FRAME_MS)) {
        frames.shift();
        moved = true;
      }
      if (moved) placeTabs(frames[0]!.progress);
      follower = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(follower);
  });
  return { folding: () => folding, fold: () => fold };
}
