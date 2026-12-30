import { kinds } from './fireworks';
import { effectInks } from './inks';

/**
 * Everything about an effect that can be set from outside, as plain values: a number between two others, or some out of a list. A page
 * can show them, something can save them, and whatever picks an effect by itself can fill them in. What lies outside is brought back
 * inside by `fit`, so no value makes an effect slow.
 */
export type Amount = { label: string; min: number; max: number; step: number; usual: number };
export type Several = { label: string; of: readonly string[]; usual: readonly string[] };

const percent = { min: 0, max: 100, step: 5 }, size = { label: 'Size', min: 50, max: 150, step: 5, usual: 100 };
/** What all effects share, see `air`. */
export const airSettings = {
  wind: { label: 'Wind', min: -100, max: 100, step: 5, usual: 0 },
  gusts: { label: 'Gusts', ...percent, usual: 50 },
  gravity: { label: 'Gravity', min: 25, max: 200, step: 5, usual: 100 },
  linger: { label: 'Linger', min: 25, max: 200, step: 5, usual: 100 },
} as const satisfies Record<string, Amount>;
export type Air = Record<keyof typeof airSettings, number>;

const falls = { strength: { label: 'Amount', ...percent, usual: 65 }, size, settles: { label: 'Settles', ...percent, usual: 100 } };
/** What is special to each. */
export const effectSettings = {
  fireworks: {
    strength: { label: 'Amount', ...percent, usual: 65 },
    often: { label: 'How often', ...percent, usual: 65 },
    size,
    sparks: { label: 'Falling sparks', min: 0, max: 200, step: 10, usual: 100 },
    colours: { label: 'Colours', of: effectInks, usual: effectInks },
    kinds: { label: 'Kinds', of: Object.keys(kinds), usual: Object.keys(kinds) },
  },
  snow: falls,
  rain: falls,
  fog: {
    strength: { label: 'Amount', ...percent, usual: 65 },
    size,
    height: { label: 'Height', ...percent, usual: 60 },
    colours: { label: 'Colours', of: effectInks, usual: ['silver'] },
  },
  storm: {
    rain: { label: 'Rain', ...percent, usual: 90 },
    clouds: { label: 'Clouds', ...percent, usual: 65 },
    often: { label: 'How often it strikes', ...percent, usual: 50 },
    bright: { label: 'How bright', ...percent, usual: 60 },
    gale: { label: 'Wind it brings', ...percent, usual: 50 },
    colours: { label: 'Colours', of: effectInks, usual: ['blue'] },
  },
} as const satisfies Record<string, Record<string, Amount | Several>>;
export type EffectName = keyof typeof effectSettings;

export const fit = ({ min, max, usual }: Amount, value: number) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : usual);

/** What the air does right now, in the units effects work in. */
export type Blown = {
  /** Sideways, in px a second. */
  wind: number;
  /** Both against the usual, which is 1. */
  gravity: number; linger: number;
};
/** Slow swells that never repeat themselves, with a gust now and then. It hangs on the time alone, so everything is blown the same way at once. */
export function blown(air: Air & { gale?: number }, seconds: number): Blown {
  const wind = fit(airSettings.wind, air.wind), gusts = fit(airSettings.gusts, air.gusts) / 50, t = seconds;
  const swell = 9 * Math.sin(t * 0.13) + 7 * Math.sin(t * 0.31 + 2), gust = 26 * Math.max(0, Math.sin(t * 0.17 + 1) * Math.sin(t * 0.41)) ** 3;
  // What a storm brings goes the way the wind goes, and never lets up quite.
  const gale = (air.gale ?? 0) * (190 + (30 * Math.sin(t * 0.47) + 80 * Math.max(0, Math.sin(t * 0.29 + 2) * Math.sin(t * 0.83)) ** 2) * gusts);
  return { wind: wind * 1.6 + (wind < 0 ? -gale : gale) + (swell + (wind < 0 ? -gust : gust)) * gusts * (1 + Math.abs(wind) / 40), gravity: fit(airSettings.gravity, air.gravity) / 100, linger: fit(airSettings.linger, air.linger) / 100 };
}
