/**
 * The weather of `Sky`: one stretch of sea with a lighthouse, and a time of day for each thing an app has to say when
 * there is nothing else to show. The only place its colours are. They are a picture's, like those in a film's artwork:
 * nothing else in the kit may use them.
 */
export type Weather = {
  /** How high the sun is, in heights of the picture. Below 0 it has not come up. And how far across, from 0 to 1. */
  sun: number; across: number;
  /** The sky from the top down to the horizon, and the colour of the light. */
  top: string; mid: string; low: string; light: string;
  /** How much there is of each, from 0 to 1. */
  stars: number; cloud: number; fog: number;
  /** The lamp in the lighthouse, and how fast it looks round. */
  lamp: number; pace: number;
};
const base = { across: 0.42, stars: 0, cloud: 0.3, fog: 0, lamp: 0, pace: 0.5 };
const night = { ...base, sun: -0.34, top: '#060a22', mid: '#15164a', low: '#3b2a72', light: '#8d6bd6', stars: 1, cloud: 0.12, lamp: 1, pace: 0.75 };

export const skies = {
  /** It is on its way. */
  dawn: { ...base, sun: 0.1, top: '#2b2f6b', mid: '#a5557f', low: '#ff9d7a', light: '#ffd9a0', cloud: 0.45 },
  /** There is nothing yet, and nothing is wrong. */
  clear: { ...base, sun: 0.3, top: '#1f6fae', mid: '#6fb4d6', low: '#f6dcb4', light: '#fff2cf', cloud: 0.32 },
  /** It did not work. */
  overcast: { ...base, sun: 0.16, top: '#272f47', mid: '#535c78', low: '#8f8a96', light: '#e8cdb4', cloud: 1, fog: 0.3 },
  /** Something it needs is away, and the lamp looks out for it. */
  night,
  /** The same, while it is trying again. */
  search: { ...night, pace: 3.2 },
  /** No connection at all: the lamp is out. */
  dark: { ...base, sun: -0.4, top: '#04070f', mid: '#0a1424', low: '#16283a', light: '#5b7f95', stars: 0.9, cloud: 0.1 },
  /** There is no such place. */
  fog: { ...base, sun: 0.14, top: '#2c4650', mid: '#4f6d74', low: '#7e9896', light: '#f3e6c8', cloud: 0.4, fog: 1.1 },
  /** Still being made. */
  dusk: { ...base, sun: -0.075, top: '#0d1440', mid: '#4a3a7c', low: '#f0805f', light: '#ffb070', stars: 0.45, cloud: 0.35 },
} as const satisfies Record<string, Weather>;
export type SkyName = keyof typeof skies;
