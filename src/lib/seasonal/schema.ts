import * as v from 'valibot';
import { effectOptions, themeIds } from './catalog.js';
import { defaultInteraction } from './defaults.js';

const choice = (channel: keyof typeof effectOptions) => v.picklist(effectOptions[channel].map(option => option.id));
const percentage = (max: number, step: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(max), v.multipleOf(step));

const mixSchema = v.pipe(v.strictObject({
  rain: choice('rain'), rain2: choice('rain'), look: choice('look'),
  direction: choice('direction'), strength: choice('strength'), gusts: choice('gusts'),
  material: choice('material'), materialPalette: choice('palette'),
  second: choice('material'), secondPalette: choice('palette'),
  finish: choice('finish'), finishPalette: choice('palette'),
  header: choice('header'), headerPalette: choice('palette'), surface: choice('surface'),
  intensity: percentage(100, 1), precipitation: percentage(300, 5), particles: percentage(200, 5),
  accumulate: v.boolean(), pointer: v.boolean(), paused: v.boolean(),
  behindSidebar: v.optional(v.boolean(), defaultInteraction.behindSidebar),
}), v.check(mix => mix.rain === 'off' || mix.rain !== mix.rain2, 'Choose different precipitation layers.'),
v.check(mix => mix.material === 'none' || mix.material !== mix.second, 'Choose different particle layers.'));

export const seasonalPreferencesSchema = v.strictObject({
  mode: v.picklist(['off', 'automatic', 'custom']),
  disabledThemes: v.pipe(v.array(v.picklist(themeIds)), v.maxLength(themeIds.length),
    v.check(ids => new Set(ids).size === ids.length, 'Each seasonal theme can be selected once.')),
  mix: mixSchema,
});

export type SeasonalMix = v.InferOutput<typeof mixSchema>;
export type SeasonalPreferences = v.InferOutput<typeof seasonalPreferencesSchema>;
