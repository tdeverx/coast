/**
 * The weather of `Sky`: one stretch of sea with a lighthouse, and a time of day for each thing an app has to say when
 * there is nothing else to show. Its colours are mixed from the kit's own, and one that the kit does not have.
 */
/** The one colour of its own, for a sky without a sun. Nothing else in the kit may use it. */
export const own = { violet: '#424ef0' } as const;
/** How much there is of each colour, in percent. The rest is the page colour, so less is darker. */
export type Mix = Partial<Record<'ink' | 'accent' | 'success' | 'warning' | 'info' | 'danger' | keyof typeof own, number>>;
export type Weather = {
  /** How high the sun is, in heights of the picture. Below 0 it has not come up. And how far across, from 0 to 1. */
  sun: number; across: number;
  /** The sky from the top down to the horizon, and the colour of the light. */
  top: Mix; mid: Mix; low: Mix; light: Mix;
  /** How much there is of each, from 0 to 1. */
  stars: number; cloud: number; fog: number;
  /** The lamp in the lighthouse, and how fast it looks round. */
  lamp: number; pace: number;
};
const base = { across: 0.42, stars: 0, cloud: 0.3, fog: 0, lamp: 0, pace: 0.5 };
const night = { ...base, sun: -0.34, top: { violet: 15 }, mid: { violet: 30 }, low: { danger: 10, violet: 45 }, light: { ink: 15, danger: 25, violet: 60 }, stars: 1, cloud: 0.12, lamp: 1, pace: 0.75 };

/** Where the sun is across a small one: just past the right side. The dark behind the words reaches all through one that small, and a sun in it would be a dull disc. */
export const aside = 1.05;

export const skies = {
  /** It is on its way. */
  dawn: { ...base, sun: 0.1, top: { accent: 10, violet: 35 }, mid: { ink: 10, danger: 50, violet: 20 }, low: { ink: 25, warning: 25, danger: 50 }, light: { ink: 60, warning: 40 }, cloud: 0.45 },
  /** There is nothing yet, and nothing is wrong. */
  clear: { ...base, sun: 0.3, top: { success: 5, info: 65 }, mid: { ink: 30, success: 10, info: 50 }, low: { ink: 65, warning: 30, danger: 5 }, light: { ink: 85, warning: 15 }, cloud: 0.32 },
  /** It did not work. */
  overcast: { ...base, sun: 0.16, top: { accent: 20, violet: 10 }, mid: { accent: 45 }, low: { accent: 40, success: 15, danger: 25 }, light: { ink: 65, warning: 20, danger: 10 }, cloud: 1, fog: 0.3 },
  /** Something it needs is away, and the lamp looks out for it. */
  night,
  /** The same, while it is trying again. */
  search: { ...night, pace: 3.2 },
  /** No connection at all: the lamp is out. */
  dark: { ...base, sun: -0.4, top: { info: 5 }, mid: { info: 10, violet: 5 }, low: { info: 25 }, light: { warning: 20, info: 55 }, stars: 0.9, cloud: 0.1 },
  /** There is no such place. */
  fog: { ...base, sun: 0.14, top: { warning: 10, info: 30 }, mid: { success: 20, info: 25, danger: 20 }, low: { ink: 40, accent: 15, success: 10 }, light: { ink: 75, warning: 25 }, cloud: 0.4, fog: 1.1 },
  /** Still being made. */
  dusk: { ...base, sun: -0.075, top: { violet: 25 }, mid: { ink: 5, danger: 15, violet: 40 }, low: { ink: 5, warning: 30, danger: 60 }, light: { ink: 25, warning: 45, danger: 30 }, stars: 0.45, cloud: 0.35 },
} as const satisfies Record<string, Weather>;
export type SkyName = keyof typeof skies;
