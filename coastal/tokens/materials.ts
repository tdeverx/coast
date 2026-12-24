import type { OpticalTuning } from '../materials/liquid-glass/vendor/core/material';

/**
 * The one place the glass is set. Every setting the material lab has works here, and a change shows on
 * everything made of it. Pieces and pages pick a finish by name and never a number.
 * What each setting does: `OpticalTuning` in materials/liquid-glass/vendor/core/material.ts.
 */
const none = [0, 0, 1, 1] as const;

/**
 * How the glass goes from nothing to full, from the material lab. The progressive blur and every darkening
 * towards an edge both follow it, so they arrive together. 0 is balanced, down to -1 is earlier, up to 1 is later.
 */
export const curve = 0;

/**
 * What words on a picture stand on, measured from Everyday Coast's hero as it is drawn. Only for that, everything else is on
 * `curve`. Of the dark, each pair says how far on its way, and how much of the page colour there is.
 */
export const onPicture = {
  /** The most the blur reaches, and how late it gets there: like `curve`. */
  blur: 18, curve: 0.5,
  dark: {
    /** Up from the foot, where the words stand beside what the picture shows. Blurred, it holds on to its light almost to the end. */
    wide: {
      start: [[0, 0.6], [0.008, 0.545], [0.016, 0.467], [0.028, 0.337], [0.043, 0.2], [0.066, 0.078], [0.089, 0.027], [0.121, 0.008], [0.159, 0]],
      middle: [[0, 0.95], [0.008, 0.828], [0.016, 0.743], [0.028, 0.645], [0.043, 0.569], [0.066, 0.472], [0.089, 0.387], [0.121, 0.277], [0.159, 0.18], [0.198, 0.11], [0.244, 0.055], [0.29, 0.024], [0.336, 0.008], [0.383, 0]],
      end: [[0, 1], [0.42, 0]],
    },
    /** From the side where the words start: where the middle and the end of that take over. */
    across: {
      middle: [[0, 0], [0.045, 0.043], [0.09, 0.156], [0.18, 0.5], [0.27, 0.844], [0.315, 0.957], [0.36, 1]],
      end: [[0.3, 0], [0.337, 0.043], [0.373, 0.156], [0.447, 0.5], [0.52, 0.844], [0.557, 0.957], [0.594, 1]],
    },
    /** Up from the foot, where the words are as wide as the picture. The last of it is behind the bar. */
    foot: [[0, 1], [0.077, 0.962], [0.154, 0.91], [0.231, 0.852], [0.346, 0.82], [0.423, 0.798], [0.462, 0.73], [0.538, 0.59], [0.615, 0.437], [0.692, 0.278], [0.769, 0.114], [0.808, 0.078], [0.846, 0.161], [0.923, 0.376], [1, 0.596]],
  },
} as const;

/** The kit is dark only. The light values are the lab's too, ready for when it is not. */
const appearance: 'dark' | 'light' = 'dark';

/** The same for every finish. */
const shared: OpticalTuning = {
  // The rim: how far it bends what is behind it. Its width follows the size of the surface.
  bend: 1, rimProfile: 0, lightAngle: 0,
  // Light along the top and the bottom only.
  reflectionEdges: { left: none, right: none }, reflectionFrost: 3,
  // Surface texture, off. Styles 0 to 11: satin, reeded, hammered, water and so on.
  // Cloudy frost is off by leaving `frostSpread` out: at 0 the frost covers nothing and the glass is sharp.
  frostTexture: 0, textureStyle: 1, textureScale: 1, textureFollowsFrost: true,
};

const modes = {
  dark: { shine: 1, sheen: 1, outline: 0.34, outlineCaps: 0, blurBlend: -0.2 },
  light: { shine: 0.75, sheen: 1.2, outline: 0.34, outlineCaps: 0.3, blurBlend: 0.4 },
} satisfies Record<string, OpticalTuning>;

const faces = {
  dark: { blackLift: 0.118, contrast: 0.83, highlightRolloff: 0.405, saturation: 1.3, outline: 0.46, shine: 1.25 },
  light: { blackLift: 0.502, contrast: 0.55, highlightRolloff: 0.06, saturation: 1.2, outline: 0.38, shine: 0.9 },
} satisfies Record<string, OpticalTuning>;

/** Taylor's Regular finish from the material lab. What the kit means by glass. */
export const glass: OpticalTuning = {
  ...shared, ...modes[appearance], ...faces[appearance],
  minimumFrost: 10, dispersion: 0, shadow: 1.35, shadowBlur: 24, shadowY: 8,
  adaptiveTintWeight: 0, adaptiveBlurWeight: 1,
};

/** The lab's Clear finish: no frost, for a control over a picture. It darkens by itself over something bright. */
export const clear: OpticalTuning = {
  ...shared, ...modes.dark,
  blackLift: 0, contrast: 1, highlightRolloff: 0, saturation: 1,
  minimumFrost: 0, dispersion: 0.22,
  adaptiveTintWeight: 1, adaptiveBlurWeight: 0,
};

/**
 * The progressive blur: the same material with its rim, light and shadow taken away.
 * The strength is the material lab's.
 */
export const blur: OpticalTuning = {
  progressiveBlur: 24, progressiveCurve: curve,
  frost: 0, bend: 0, dispersion: 0, shine: 0, sheen: 0, shadow: 0, outline: 0, outlineCaps: 0,
  dimming: 0, blackLift: 0, contrast: 1, highlightRolloff: 0, saturation: 1,
  reflectionEdges: { top: none, right: none, bottom: none, left: none },
};
