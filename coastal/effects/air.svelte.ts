import { airSettings, type Air } from './settings';

/** As it usually is. */
export const usualAir: Air = { wind: airSettings.wind.usual, gusts: airSettings.gusts.usual, gravity: airSettings.gravity.usual, linger: airSettings.linger.usual };
/**
 * The air all effects are in: one for the whole page, so what blows the snow blows the sparks as well.
 * `wind` goes to the left below 0. `linger` is how long things last before they fade. `gale` is what a `Storm` brings along, and only that sets it.
 */
export const air = $state<Air & { gale: number }>({ ...usualAir, gale: 0 });
