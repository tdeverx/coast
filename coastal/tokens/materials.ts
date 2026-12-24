import type { OpticalTuning } from '../materials/liquid-glass/vendor/core/material';

/** Taylor's Regular finish from the material lab, dark. The one glass everything uses. */
export const glass: OpticalTuning = {
  minimumFrost: 10, dispersion: 0, blurBlend: -0.2,
  shine: 1.25, sheen: 1, outline: 0.46, outlineCaps: 0,
  blackLift: 0.118, contrast: 0.83, highlightRolloff: 0.405, saturation: 1.3,
  shadow: 1.35, shadowBlur: 24, shadowY: 8,
};

const none = [0, 0, 1, 1] as const;

/**
 * The progressive blur: the same material with its rim, light and shadow taken away.
 * Strength and curve are the material lab's: balanced, flat at both ends.
 */
export const blur: OpticalTuning = {
  progressiveBlur: 24, progressiveCurve: 0,
  frost: 0, bend: 0, dispersion: 0, shine: 0, sheen: 0, shadow: 0, outline: 0, outlineCaps: 0,
  dimming: 0, blackLift: 0, contrast: 1, highlightRolloff: 0, saturation: 1,
  reflectionEdges: { top: none, right: none, bottom: none, left: none },
};
