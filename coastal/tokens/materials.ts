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
 * What words on a picture stand on, measured from Everyday Coast's hero as Chrome draws it (Safari draws it differently, and that is not the one). Only its strength and its dark. Of the dark, each pair says how far on its way, and how much of the page colour there is.
 * The first stretch from the foot is under the picture, see `Hero`.
 */
export const onPicture = {
  /** The most the blur reaches. How it gets there is `curve`, like every blur. */
  blur: 18,
  dark: {
    /** Up from the foot, where the words stand beside what the picture shows. In the corner under the words the blur holds on to the light, and the picture ends in a sharp edge. Towards the middle that edge goes, and from there on it runs out. */
    wide: {
      start: [[0, 0.128], [0.0122, 0.128], [0.0168, 0.128], [0.0229, 0.209], [0.0305, 0.212], [0.0412, 0.186], [0.0549, 0.128], [0.0762, 0.031], [0.1037, 0]],
      middle: [[0, 1], [0.0122, 1], [0.0168, 0.987], [0.0229, 0.913], [0.0305, 0.811], [0.0412, 0.686], [0.0549, 0.549], [0.0762, 0.432], [0.1037, 0.28], [0.1418, 0.135], [0.1951, 0.005], [0.2637, 0]],
      end: [[0, 0.76], [0.0122, 0.76], [0.0168, 0.76], [0.0229, 0.76], [0.0305, 0.868], [0.0412, 0.933], [0.0549, 0.951], [0.0762, 0.926], [0.1037, 0.893], [0.1418, 0.812], [0.1951, 0.695], [0.2637, 0.472], [0.3399, 0.237], [0.4299, 0]],
    },
    /** From the side where the words start: where the middle and the end of that take over. */
    across: {
      middle: [[0, 0], [0.0625, 0.141], [0.125, 0.438], [0.1875, 0.732], [0.25, 0.849], [0.3125, 0.938], [0.375, 0.979], [0.4583, 0.993], [0.5972, 1]],
      end: [[0.1875, 0], [0.25, 0.035], [0.3125, 0.167], [0.375, 0.288], [0.4583, 0.542], [0.5972, 0.801]],
    },
    /** Up from the foot, where the words are as wide as the picture. The last of it is behind the bar. */
    foot: [[0, 1], [0.0152, 1], [0.091, 0.962], [0.1668, 0.91], [0.2427, 0.852], [0.3559, 0.82], [0.4317, 0.798], [0.4702, 0.73], [0.545, 0.59], [0.6208, 0.437], [0.6967, 0.278], [0.7725, 0.114], [0.8109, 0.078], [0.8483, 0.161], [0.9242, 0.376], [1, 0.596]],
    /** Up from the foot, where there is no picture. */
    none: [[0, 1], [0.0122, 1], [0.4268, 0]],
  },
} as const;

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
  ...shared, ...modes.dark, ...faces.dark,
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
 * The same two on a light page. Regular has the lab's own light values. Clear has none there: it darkens over something bright, and dark words need the opposite, so it lets less of a dark picture through instead.
 */
export const byDay: { glass: OpticalTuning; clear: OpticalTuning } = {
  glass: { ...glass, ...modes.light, ...faces.light },
  clear: { ...clear, ...modes.light, blackLift: 0.6, contrast: 0.4, adaptiveTintWeight: 0 },
};

/** A large piece of glass while it is held down, like a card: it bends more and deeper in from its edge, and shines more. Over whichever finish it has. */
export const pressed: OpticalTuning = { bend: 1.45, bezel: 40, dispersion: 0.22, shine: 1.7, sheen: 1.7 };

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

/**
 * What someone can make the two finishes of instead of glass: a colour let through, with or without the browser's own blur behind it. It needs no renderer.
 * How far each slider goes and where it starts. `opacity` is in percent, and all of it is someone's own to choose. Under about 65 words over something white can no longer be read, however much of the ink there is, and with a light tint in it that is sooner.
 */
export const plain = {
  blur: { least: 0, most: 40, start: 16 },
  opacity: { least: 0, most: 100, start: 75 },
} as const;

/** How much of its colour glass has in it, in percent. It starts without. */
export const tinting = { least: 0, most: 100, start: 0 } as const;

/**
 * What a finish has besides what it does to what is behind it, whether it is glass or not: the line of light round its edge, the light that runs in from there, and its shadow.
 * Each in percent of what the glass above has.
 */
export const extras = { least: 0, most: 200, start: 100 } as const;
/**
 * The same light for a body the page draws. The measures are the renderer's own, from `LIGHTING` and `finish` in its shader: how much of each a finish that says 1 has, and how many px it is.
 * A page has no such light, so it is laid together from soft and sharp shadows, and what else is here was fitted to a picture of the glass at 2x.
 */
export const drawnLight = {
  /** Two lines on each other, since the light on the glass is stronger right at its edge. `share` of `much`. */
  shine: { much: 0.22, steps: [{ wide: 0.5, share: 0.65 }, { wide: 1, share: 0.28 }] },
  sheen: { much: 0.0825, wide: 6, soft: 4, back: 5 },
  /** `day`: how much of that there is on a light page, where the line goes all the way round. */
  outline: { much: 0.34, wide: 0.85, day: 0.3 },
  /** All of it on something large. Something small throws hardly any, see `panelAmount`. */
  shadow: { much: 0.06, wide: 24, down: 8, small: 0.2 },
} as const;
