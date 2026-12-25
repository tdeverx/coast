// What falls: rain, snow or nothing. Their own mix says which; left to the season it is the season's theme, unless they turned that theme off.
import { presets, type PresetId } from '#lib/seasonal/catalog.js';
import type { SeasonalPreferences } from '#lib/seasonal/schema.js';

const frozen = new Set(['flurries', 'snow', 'flakes', 'sleet', 'hail', 'graupel', 'diamond']);
const kind = (rain: string | undefined) => (!rain || rain === 'off' ? undefined : frozen.has(rain) ? 'snow' as const : 'rain' as const);
/** The theme of a month, where the season has one that falls: winter from December, the spring shower from March. Summer and autumn stay dry. */
const themes: Partial<Record<number, PresetId>> = { 11: 'winter', 0: 'winter', 1: 'winter', 2: 'blossom', 3: 'blossom', 4: 'blossom' };

export function falls(season: SeasonalPreferences | undefined, month = new Date().getMonth()) {
  if (season?.mode === 'custom') return kind(season.mix.rain);
  const theme = themes[month];
  if (!theme || season?.disabledThemes.includes(theme)) return undefined;
  return kind(presets[theme].mix.rain);
}
