import type { Appearance } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/protocol';
import { CLEAR_DIM } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/core/adapt';
import type { OpticalTuning } from '../../../../../src/lib/ui/materials/liquid-glass/vendor/core/material';

const modes = {
  dark: { shine: 1, sheen: 1, outline: 0.34, outlineCaps: 0, blurBlend: -0.2 },
  light: { shine: 0.75, sheen: 1.20, outline: 0.34, outlineCaps: 0.3, blurBlend: 0.4 },
} satisfies Record<Appearance, OpticalTuning>;

export const neutralFace = { blackLift: 0, contrast: 1, highlightRolloff: 0, saturation: 1 };

export const presets = {
  clear: { adaptiveTint: true, adaptiveBlur: false, optics: { minimumFrost: 0, dispersion: 0.22 } },
  regular: { adaptiveTint: false, adaptiveBlur: true,
    optics: { minimumFrost: 10, dispersion: 0, shadow: 1.35, shadowBlur: 24, shadowY: 8 } },
} satisfies Record<string, { adaptiveTint: boolean; adaptiveBlur: boolean; optics: OpticalTuning }>;

const regularFace = {
  dark: { blackLift: 0.118, contrast: 0.83, highlightRolloff: 0.405, saturation: 1.30, outline: 0.46, shine: 1.25 },
  light: { blackLift: 0.502, contrast: 0.55, highlightRolloff: 0.06, saturation: 1.20, outline: 0.38, shine: 0.9 },
} satisfies Record<Appearance, OpticalTuning>;

export type PresetName = keyof typeof presets;
export type LabAppearance = 'match' | Appearance;

export function appearanceOptics(finish: PresetName, choice: LabAppearance, automatic: Appearance): OpticalTuning {
  if (finish === 'clear') {
    // Clear only changes neutral dimming; Automatic uses live backdrop readings.
    return { ...modes.dark, ...neutralFace, ...presets.clear.optics, dimming: choice === 'dark' ? CLEAR_DIM : 0 };
  }
  const appearance = choice === 'match' ? automatic : choice;
  return { ...modes[appearance], ...regularFace[appearance], ...presets.regular.optics };
}
