import type { SurfaceOptions } from './vendor';
import { materialReach, resolveMaterial, tuneMaterial, type OpticalTuning } from './vendor/core/material';
import { parseColor } from './vendor/core/color';
import { answerClock, type Link } from '../linked.svelte';
import { mixOptics } from './optics-motion';

const stock = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
const reach = (optics: OpticalTuning) => Math.ceil(materialReach(tuneMaterial(stock, optics), 0, 3) / 16) * 16;

/** Looks that someone else is moving already, picture by picture. */
const moved = new WeakSet<OpticalTuning>();
/** Glass that comes or goes by a share its piece hands in. It is drawn as it is, with room for all of its shadow from the start. */
export function onItsWay(options: SurfaceOptions, whole: OpticalTuning): SurfaceOptions {
  if (options.optics) moved.add(options.optics);
  return { ...options, bleed: reach(whole) };
}

/** A tint on its way to another. One that comes or goes only changes in strength. */
function mixTint(before: string | null | undefined, after: string | null | undefined, t: number) {
  const a = before ? parseColor(before) : null, b = after ? parseColor(after) : null;
  if (!a && !b) return after;
  const from = a ?? [b![0], b![1], b![2], 0], to = b ?? [a![0], a![1], a![2], 0];
  const [red, green, blue, alpha] = from.map((value, i) => value + (to[i] - value) * t);
  return alpha < 0.0005 ? null : `rgb(${red * 255} ${green * 255} ${blue * 255} / ${alpha.toFixed(4)})`;
}

/**
 * Glass that is given another look or tint eases into it, from the look it has at that moment, also when it
 * was still on its way to a third. From the material lab, with the system's motion in place of its own.
 */
export function easedOptions(target: () => SurfaceOptions, node: () => Element | undefined, link: Link) {
  let moving = $state.raw<{ readonly to: SurfaceOptions; readonly options: SurfaceOptions }>();
  let shown: SurfaceOptions | undefined;
  $effect.pre(() => {
    const to = target(), element = node(), before = shown;
    shown = to;
    const from = before?.optics, next = to.optics;
    // A blur has a direction and no look to ease, and another kind of glass is another thing.
    if (!element || !before || !from || !next || from.progressiveBlur || next.progressiveBlur || moved.has(from) || moved.has(next) || link.still) return;
    if (from === next && (before.tint ?? null) === (to.tint ?? null)) return;
    // The canvas keeps the size of the larger shadow meanwhile. A new one every frame would flicker.
    const bleed = from === next ? to.bleed : to.bleed ?? Math.max(reach(from), reach(next));
    const clock = answerClock();
    clock.to(1, element);
    const step = (dt: number) => {
      const on = clock.step(dt), t = clock.value;
      shown = on ? { ...to, bleed, optics: from === next ? next : mixOptics(from, next, t), tint: mixTint(before.tint, to.tint, t) } : to;
      moving = on ? { to, options: shown } : undefined;
      return on;
    };
    step(0);
    return link.run(step, { places: false });
  });
  return () => {
    const to = target();
    return moving?.to === to ? moving.options : to;
  };
}
