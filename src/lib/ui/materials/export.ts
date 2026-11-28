import type { GlassSurface, GlassVariant } from './presets';
import { colorControls } from './tuning';

/** Complete selected treatment, independent of theme tokens and editor-only state. */
export function exportMaterialPreset(
  variant: GlassVariant,
  surface: GlassSurface,
  resolveColor: (value: string) => string,
) {
  const materials = { ...surface };
  for (const { key } of colorControls) materials[key] = resolveColor(materials[key]);
  return {
    format: 'coast-material-preset',
    version: 1,
    variant,
    materials,
    fallbacks: { ...materials, refraction: 0 },
  };
}
