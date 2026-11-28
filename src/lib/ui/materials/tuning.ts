import { blendModes, glassPresets, type BlendMode, type GlassSurface, type GlassVariant } from './presets';

type NumericKey = { [K in keyof GlassSurface]: GlassSurface[K] extends number ? K : never }[keyof GlassSurface];
export const materialNames: { value: GlassVariant; label: string }[] = [
  { value: 'clear', label: 'Default' },
  { value: 'glassLight', label: 'Light' },
  { value: 'glassDark', label: 'Dark' },
  { value: 'glassProminent', label: 'Prominent' },
];
export const sliderGroups: { title: string; controls: { key: NumericKey; label: string; min: number; max: number; step: number; unit: string }[] }[] = [
  { title: 'Fill and filter', controls: [
    { key: 'fillOpacity', label: 'Fill opacity', min: 0, max: 100, step: 1, unit: '%' },
    { key: 'blur', label: 'Blur', min: 0, max: 60, step: .5, unit: 'px' },
    { key: 'saturation', label: 'Saturation', min: 0, max: 250, step: 1, unit: '%' },
    { key: 'brightness', label: 'Brightness', min: 0, max: 200, step: 1, unit: '%' },
  ] },
  { title: 'Stroke', controls: [
    { key: 'strokeWidth', label: 'Stroke width', min: 0, max: 8, step: .25, unit: 'px' },
    { key: 'strokeOpacity', label: 'Stroke opacity', min: 0, max: 100, step: 1, unit: '%' },
  ] },
  ...([
    { side: 'top', title: 'Top inner light', horizontal: false },
    { side: 'bottom', title: 'Bottom inner light', horizontal: false },
    { side: 'left', title: 'Left inner shadow', horizontal: true },
    { side: 'right', title: 'Right inner shadow', horizontal: true },
  ] as const).map(({ side, title, horizontal }) => ({ title, controls: [
    { key: `${side}InnerWidth` as const, label: horizontal ? 'Horizontal depth' : 'Vertical depth', min: 0, max: 30, step: .5, unit: 'px' },
    { key: horizontal ? `${side}InnerOffsetY` as const : `${side}InnerOffsetX` as const, label: horizontal ? 'Vertical offset' : 'Horizontal offset', min: -40, max: 40, step: .5, unit: 'px' },
    { key: `${side}InnerOpacity` as const, label: 'Opacity', min: 0, max: 100, step: 1, unit: '%' },
    { key: `${side}InnerSoftness` as const, label: 'Softness', min: 0, max: 30, step: .5, unit: 'px' },
    { key: `${side}InnerSpread` as const, label: 'Spread', min: -40, max: 40, step: .5, unit: 'px' },
  ] })),
  { title: 'Shadow', controls: [
    { key: 'shadowOffsetX', label: 'Horizontal offset', min: -40, max: 40, step: 1, unit: 'px' },
    { key: 'shadowOffsetY', label: 'Vertical offset', min: -40, max: 40, step: 1, unit: 'px' },
    { key: 'shadowBlur', label: 'Blur', min: 0, max: 100, step: .5, unit: 'px' },
    { key: 'shadowSpread', label: 'Spread', min: -40, max: 40, step: .5, unit: 'px' },
    { key: 'shadowOpacity', label: 'Shadow opacity', min: 0, max: 100, step: 1, unit: '%' },
  ] },
  { title: 'Texture', controls: [
    { key: 'noiseOpacity', label: 'Grain amount', min: 0, max: 100, step: .5, unit: '%' },
    { key: 'noiseScale', label: 'Grain scale', min: .25, max: 4, step: .05, unit: '×' },
    { key: 'noiseEdgeStart', label: 'Edge fade start', min: 0, max: 99, step: 1, unit: '%' },
  ] },
  { title: 'Refraction', controls: [
    { key: 'refraction', label: 'Refraction strength', min: 0, max: 2, step: .01, unit: '' },
    { key: 'depth', label: 'Depth', min: 0, max: 60, step: 1, unit: 'px' },
    { key: 'dispersion', label: 'Dispersion', min: 0, max: 1, step: .01, unit: '' },
  ] },
];
export const colorControls = [
  { key: 'noiseColor', label: 'Grain tint' },
  { key: 'tint', label: 'Fill tint' }, { key: 'strokeColor', label: 'Stroke color' },
  { key: 'shadowColor', label: 'Shadow color' },
  { key: 'leftInnerColor', label: 'Left shadow color' }, { key: 'rightInnerColor', label: 'Right shadow color' },
  { key: 'topInnerColor', label: 'Top light color' }, { key: 'bottomInnerColor', label: 'Bottom light color' },
] as const;
type MaterialDrafts = Record<GlassVariant, GlassSurface>;
/** Only these settings belong to a variant. All other fields come from the shared Glass surface. */
export function fillAndFilter({ tint, fillOpacity, blur, saturation, brightness }: GlassSurface) {
  return { tint, fillOpacity, blur, saturation, brightness };
}

export function materialSurface(layer: Record<GlassVariant, GlassSurface>, variant: GlassVariant): GlassSurface {
  return { ...layer.clear, ...fillAndFilter(layer[variant]) };
}

export function defaultMaterialDrafts(): MaterialDrafts {
  return Object.fromEntries(materialNames.map(({value}) => [value, { ...glassPresets.materials[value] }])) as MaterialDrafts;
}

export function materialDraftOverrides(drafts: MaterialDrafts) {
  const materials: Partial<Record<GlassVariant, Partial<GlassSurface>>> = {};
  for (const { value: variant } of materialNames) {
    const defaults = glassPresets.materials[variant];
    const fields = variant === 'clear' ? drafts.clear : fillAndFilter(drafts[variant]);
    const edits = Object.entries(fields).filter(([key, value]) => value !== defaults[key as keyof GlassSurface]);
    if (edits.length) materials[variant] = Object.fromEntries(edits);
  }
  return { materials };
}

function isPreviousDefault(variant: GlassVariant, fields: Record<string, unknown>) {
  const previousFillAndBlur = variant === 'glassLight' || variant === 'glassDark'
    ? [[40, 5], [variant === 'glassLight' ? 20 : 40, 3], [70, 7]]
    : variant === 'clear' ? [[0, 2]] : [[50, 3]];
  const previousBrightness = { clear: 90, glassLight: 110, glassDark: 80, glassProminent: 110 };
  const previousEdges = {
    strokeOpacity: 15,
    topInnerWidth: 8, topInnerOpacity: 15, topInnerSoftness: 3, topInnerSpread: -6,
    bottomInnerWidth: 8, bottomInnerOpacity: 15, bottomInnerSoftness: 3, bottomInnerSpread: -6,
  };
  // Legacy storage recorded every value. Exact matches can safely follow the new defaults.
  return previousFillAndBlur.some(([fillOpacity, blur]) =>
    Object.entries({ ...glassPresets.materials[variant], ...previousEdges, brightness: previousBrightness[variant], fillOpacity, blur }).every(([key, value]) =>
      fields[key] === value || (!(key in fields) && (key.startsWith('leftInner') || key.startsWith('rightInner')))),
  );
}

/** Read only known fields and bounded finite numbers from browser-local drafts. */
export function readMaterialDrafts(value: unknown, { legacy = false } = {}): MaterialDrafts {
  const result = defaultMaterialDrafts();
  if (!value || typeof value !== 'object') return result;
  const { materials, fallbacks } = value as Record<string, Record<string, Record<string, unknown>> | undefined>;
  for (const { value: variant } of materialNames) {
    const main = materials?.[variant];
    if (legacy && main && isPreviousDefault(variant, main)) continue;
    // Earlier sparse drafts could store separate fallback edits. Prefer explicit main values.
    const fields: Record<string, unknown> = { ...(legacy ? undefined : fallbacks?.[variant]), ...main,
      refraction: main?.refraction, dispersion: main?.dispersion, depth: main?.depth };
    for (const { controls } of sliderGroups) for (const { key, min, max } of controls) {
      const number = fields[key];
      if (typeof number === 'number' && Number.isFinite(number)) result[variant][key] = Math.min(max, Math.max(min, number));
    }
    for (const { key } of colorControls) {
      const color = fields[key];
      if (typeof color === 'string' && color.length <= 200) result[variant][key] = color;
    }
    for (const key of ['noiseBlend', 'noiseTintBlend', 'strokeBlend'] as const) {
      if (blendModes.includes(fields[key] as BlendMode)) result[variant][key] = fields[key] as BlendMode;
    }
    if (fields.shadowPosition === 'outer' || fields.shadowPosition === 'inner')
      result[variant].shadowPosition = fields.shadowPosition;
    if (fields.noiseCoverage === 'uniform' || fields.noiseCoverage === 'edges')
      result[variant].noiseCoverage = fields.noiseCoverage;
    if (fields.strokeAlignment === 'internal' || fields.strokeAlignment === 'external')
      result[variant].strokeAlignment = fields.strokeAlignment;
  }
  return result;
}
