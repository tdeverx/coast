import type { SurfaceOptions } from './vendor';
import { materialReach, resolveMaterial, tuneMaterial, type OpticalTuning } from './vendor/core/material';
import { mixOptics } from './optics-motion';

const stock = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
const reach = (optics: OpticalTuning) => Math.ceil(materialReach(tuneMaterial(stock, optics), 0, 3) / 16) * 16;

/** The system's answer in place, `--motion`, as a clock. None when the person wants no motion. */
function clock(node: Element) {
  const [, time, unit, easing] = /^([\d.]+)(m?s)\s*(.*)$/.exec(getComputedStyle(node).getPropertyValue('--motion').trim()) ?? [];
  const duration = Number(time) * (unit === 's' ? 1000 : 1);
  if (!duration) return;
  const run = new Animation(new KeyframeEffect(null, null, { duration, easing: easing || 'linear', fill: 'forwards' }));
  run.play();
  return { progress: () => (run.playState === 'finished' ? 1 : run.effect?.getComputedTiming().progress ?? 0), stop: () => run.cancel() };
}

/**
 * Glass that is given another look eases into it, from the look it has at that moment, also when it was
 * still on its way to a third. From the material lab, with the system's motion in place of its own.
 */
export function easedOptions(target: () => SurfaceOptions, node: () => Element | undefined) {
  let moving = $state.raw<{ readonly to: SurfaceOptions; readonly options: SurfaceOptions }>();
  let shown: SurfaceOptions | undefined;
  $effect.pre(() => {
    const to = target(), element = node();
    const from = shown?.optics, next = to.optics;
    shown = to;
    // A blur has a direction and no look to ease, and another kind of glass is another thing.
    if (!element || !from || !next || from === next || from.progressiveBlur || next.progressiveBlur) return;
    const time = clock(element);
    if (!time) return;
    // The canvas keeps the size of the larger shadow meanwhile. A new one every frame would flicker.
    const bleed = to.bleed ?? Math.max(reach(from), reach(next));
    let frame = 0;
    const step = () => {
      const t = time.progress();
      shown = t >= 1 ? to : { ...to, bleed, optics: mixOptics(from, next, t) };
      moving = t >= 1 ? undefined : { to, options: shown };
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step();
    return () => {
      cancelAnimationFrame(frame);
      time.stop();
    };
  });
  return () => {
    const to = target();
    return moving?.to === to ? moving.options : to;
  };
}
