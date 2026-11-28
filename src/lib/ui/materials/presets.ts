export const blendModes = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity', 'plus-lighter', 'plus-darker'] as const;
export type BlendMode = typeof blendModes[number];
export const blendOptions = blendModes.map(value => ({ value, label: value.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ') }));

/** Glass materials, each paired with its blur fallback. */
const clear = {
  noiseOpacity: 0,
  noiseScale: 1,
  noiseColor: 'var(--white)',
  noiseBlend: 'soft-light',
  noiseTintBlend: 'multiply',
  noiseCoverage: 'uniform',
  noiseEdgeStart: 40,
  tint: 'var(--canvas)',
  fillOpacity: 20,
  blur: 4,
  saturation: 120,
  brightness: 120,
  strokeColor: 'var(--canvas)',
  strokeWidth: 0.25,
  strokeOpacity: 20,
  strokeAlignment: 'external',
  strokeBlend: 'normal',
  topInnerColor: 'var(--white)',
  topInnerWidth: 5,
  topInnerOpacity: 30,
  topInnerSoftness: 2,
  topInnerOffsetX: 0,
  topInnerSpread: -5,
  bottomInnerColor: 'var(--white)',
  bottomInnerWidth: 5,
  bottomInnerOpacity: 20,
  bottomInnerSoftness: 2,
  bottomInnerOffsetX: 0,
  bottomInnerSpread: -5,
  leftInnerColor: '#000000',
  leftInnerWidth: 2,
  leftInnerOpacity: 80,
  leftInnerSoftness: 1,
  leftInnerOffsetY: 0,
  leftInnerSpread: -2,
  rightInnerColor: '#000000',
  rightInnerWidth: 2,
  rightInnerOpacity: 80,
  rightInnerSoftness: 1,
  rightInnerOffsetY: 0,
  rightInnerSpread: -2,
  shadowOffsetX: 0,
  shadowOffsetY: 0,
  shadowOpacity: 20,
  shadowColor: 'var(--canvas)',
  shadowBlur: 25,
  shadowSpread: -15,
  shadowPosition: 'outer',
  refraction: 1,
  depth: 25,
  dispersion: 0.15,
} as const;

const glassLight = {
  ...clear,
  tint: 'var(--white)',
  fillOpacity: 40,
  blur: 10,
  brightness: 120,
} as const;
const glassDark = {
  ...clear,
  fillOpacity: 40,
  blur: 10,
  brightness: 80,
} as const;
const glassProminent = {
  ...clear,
  tint: 'var(--accent)',
  fillOpacity: 40,
  blur: 5,
  brightness: 80,
} as const;

export const glassPresets = {
  materials: { clear, glassLight, glassDark, glassProminent },
  fallbacks: {
    clear: { ...clear, refraction: 0 },
    glassLight: { ...glassLight, refraction: 0 },
    glassDark: { ...glassDark, refraction: 0 },
    glassProminent: { ...glassProminent, refraction: 0 },
  },
} as const;
export type GlassVariant = keyof typeof glassPresets.materials;

/** Editable physical parameters; preset literals remain the application defaults. */
export type GlassSurface = {
  -readonly [Key in keyof typeof clear]: Key extends 'strokeAlignment'
    ? 'internal' | 'external'
    : Key extends 'noiseBlend' | 'noiseTintBlend' | 'strokeBlend' ? BlendMode
    : Key extends 'noiseCoverage' ? 'uniform' | 'edges'
    : Key extends 'shadowPosition' ? 'outer' | 'inner'
    : (typeof clear)[Key] extends number ? number : string;
};
