import { layerFields, presets, presetIds, type PresetId } from './catalog.js';
import { defaultInteraction } from './defaults.js';
import type { SeasonalMix } from './schema.js';

export type { SeasonalMix, SeasonalPreferences } from './schema.js';
export { defaultSeasonalPreferences } from './defaults.js';

/** Presets change the effect layers and their density. Playback and interaction choices belong to the viewer. */
export function mixForPreset(id: PresetId, current?: SeasonalMix): SeasonalMix {
  const { mix, precipitation, particles } = presets[id];
  return {
    ...defaultInteraction,
    ...current, ...mix, precipitation, particles,
  };
}

export function matchingPreset(mix: SeasonalMix) {
  return presetIds.find(id => {
    const preset = presets[id];
    return preset.precipitation === mix.precipitation && preset.particles === mix.particles
      && layerFields.every(field => preset.mix[field] === mix[field]);
  });
}
