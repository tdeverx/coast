import { untrack } from 'svelte';
import { materialReach, resolveMaterial, tuneMaterial } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/core/material';
import { mixLabOptics, OPTICS_MOTION_MS, type LabOpticalFrame } from './optics-motion';
import { neutralFace } from './finish-presets';

const stock = resolveMaterial({ kind: 'clear', appearance: 'dark', width: 200, height: 120, tint: null });
export const baseShadow = stock.shadow;
export const opticalDefaults = {
  bezel: stock.bezel, bend: 1, dispersion: stock.dispersion, rimProfile: 0,
  shine: 1, sheen: 1, lightAngle: 0, outline: stock.hairline, outlineCaps: stock.hairlineCap,
  ...neutralFace, dimming: 0, blurBlend: -0.2,
  shadow: 1, shadowX: baseShadow?.x ?? 0, shadowY: baseShadow?.y ?? 0,
  shadowBlur: baseShadow?.blur ?? 0, shadowSpread: baseShadow?.spread ?? 0,
};

export function animateLabPreview(target: () => LabOpticalFrame, enabled: () => boolean = () => true) {
  let animated = $state.raw<LabOpticalFrame>();
  // Do not change canvas dimensions when an ordinary shadow animates.
  let bleed = $state(48);
  let lastOpticsEditAt = -Infinity;
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  $effect(() => {
    if (!enabled()) return;
    const next = target();
    const current = untrack(() => animated);
    const required = materialReach(tuneMaterial(stock, next.optics), 0, 3);
    untrack(() => { bleed = Math.max(bleed, Math.ceil(required / 16) * 16); });
    if (!current || reduced?.matches) {
      animated = next;
      return;
    }
    let frame = 0;
    const started = performance.now();
    const scrubbing = started - lastOpticsEditAt < 90;
    lastOpticsEditAt = started;
    const duration = scrubbing ? 90 : OPTICS_MOTION_MS;
    const update = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - started) / duration));
      const t = scrubbing ? 1 - (1 - progress) ** 3 : progress * progress * (3 - 2 * progress);
      animated = mixLabOptics(current, next, t);
      if (progress < 1) frame = requestAnimationFrame(update);
    };
    // Retarget from what is actually on screen, including during slider scrubbing.
    frame = requestAnimationFrame(update);
    const onMotionPreference = () => {
      if (reduced?.matches) {
        cancelAnimationFrame(frame);
        animated = next;
      }
    };
    reduced?.addEventListener('change', onMotionPreference);
    return () => {
      cancelAnimationFrame(frame);
      reduced?.removeEventListener('change', onMotionPreference);
    };
  });
  return { frame: () => animated ?? target(), bleed: () => bleed };
}
