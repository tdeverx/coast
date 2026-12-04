import type { SeasonalPreferences } from './schema.js';

export const clearLayers = {
  rain: 'off', rain2: 'off', direction: 'auto', strength: 'auto', gusts: 'steady',
  finish: 'none', finishPalette: 'auto', surface: 'runoff', material: 'none', materialPalette: 'auto', second: 'none',
  secondPalette: 'auto', look: 'none', header: 'none', headerPalette: 'auto',
};

export const rainLayers = { rain: 'rain', look: 'overcast' };
export const defaultAmounts = { precipitation: 100, particles: 100 };
export const defaultInteraction = { intensity: 65, accumulate: true, pointer: true, paused: false, behindSidebar: true };

/** Keep ordinary settings pages independent of the seasonal catalogue and its validation schema. */
export function defaultSeasonalPreferences(): SeasonalPreferences {
  return { mode: 'off', disabledThemes: [], mix: { ...defaultInteraction, ...clearLayers, ...rainLayers, ...defaultAmounts } };
}
