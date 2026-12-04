import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import { effectOptions, hasPalette, layerCatalogue, layerFields, presetIds, themeIds } from '../src/lib/seasonal/catalog';
import { defaultSeasonalPreferences, matchingPreset, mixForPreset } from '../src/lib/seasonal/preferences';
import { seasonalPreferencesSchema } from '../src/lib/seasonal/schema';

describe('seasonal appearance preferences', () => {
  test('a new profile starts off with every seasonal theme available and an independent mix', () => {
    const first = defaultSeasonalPreferences();
    expect(first.mode).toBe('off');
    expect(first.mix.behindSidebar).toBe(true);
    expect(first.disabledThemes).toEqual([]);
    expect(matchingPreset(first.mix)).toBe('rain');
    expect(first.mix).toEqual(mixForPreset('rain'));
    first.disabledThemes.push('winter');
    first.mix.paused = true;
    expect(defaultSeasonalPreferences().mix.paused).toBe(false);
    expect(defaultSeasonalPreferences().disabledThemes).toEqual([]);
  });

  test('every built-in preset round-trips and preserves personal motion and sidebar choices', () => {
    const preferences = defaultSeasonalPreferences();
    const custom = { ...preferences.mix, intensity: 29, pointer: false, accumulate: false, paused: true, behindSidebar: false };
    for (const id of presetIds) {
      const mix = mixForPreset(id, custom);
      expect(v.parse(seasonalPreferencesSchema, { ...preferences, mode: 'custom', mix }).mix).toEqual(mix);
      expect(matchingPreset(mix)).toBe(id);
      expect(mix).toMatchObject({ intensity: 29, pointer: false, accumulate: false, paused: true, behindSidebar: false });
    }
    expect(matchingPreset({ ...custom, precipitation: 35 })).toBeUndefined();
    expect(themeIds).toContain('halloween');
    expect(themeIds).toContain('winter');
    expect(themeIds).not.toContain('rain');
  });

  test('a previously saved mix defaults to effects behind sidebars and round-trips an explicit choice', () => {
    const defaults = defaultSeasonalPreferences();
    const { behindSidebar, ...olderMix } = defaults.mix;
    const stored = (mix: unknown) => v.parse(seasonalPreferencesSchema, JSON.parse(JSON.stringify({ ...defaults, mix }))).mix;
    expect(stored(olderMix)).toEqual({ ...olderMix, behindSidebar: true });
    expect(stored({ ...olderMix, behindSidebar: false }).behindSidebar).toBe(false);
  });

  test('every layer picker offers valid values for the settings API', () => {
    const preferences = defaultSeasonalPreferences();
    const base = mixForPreset('clear');
    for (const field of layerFields) {
      for (const option of effectOptions[layerCatalogue[field]]) {
        const mix = { ...base, [field]: option.id };
        expect(v.safeParse(seasonalPreferencesSchema, { ...preferences, mix }).success).toBe(true);
      }
    }
    expect(hasPalette('material', 'confetti')).toBe(true);
    expect(hasPalette('finish', 'foil')).toBe(true);
    expect(hasPalette('header', 'icicles')).toBe(false);
  });

  test('rejects invalid or repeated layers, accidental artwork and out-of-range preferences', () => {
    const preferences = defaultSeasonalPreferences();
    for (const change of [
      { mode: 'invalid' }, { disabledThemes: ['unknown'] }, { disabledThemes: ['winter', 'winter'] },
      ...[{ look: 'unknown' }, { rain: 'snow', rain2: 'snow' }, { material: 'leaves', second: 'leaves' },
        { art: 'winter' }, { intensity: -1 }, { precipitation: 301 }, { particles: 102 }, { paused: 'yes' }, { behindSidebar: 'no' }]
        .map(patch => ({ mix: { ...preferences.mix, ...patch } })),
    ]) {
      expect(v.safeParse(seasonalPreferencesSchema, { ...preferences, ...change }).success).toBe(false);
    }
  });
});
