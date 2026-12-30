import type { Rgb } from './loose';

/** What an effect can be told to take, by name. */
export const effectInks = ['gold', 'silver', 'blue', 'red', 'green', 'violet', 'pink', 'orange', 'teal'] as const;
export type EffectInk = (typeof effectInks)[number];

type Colour = readonly number[];
/** All of them out of the five colours a page has, 0 to 255: some mixed, and some taken further from the ink, or they burn too pale. */
export function inksOf({ ink, warning, accent, success, danger }: Record<'ink' | 'warning' | 'accent' | 'success' | 'danger', Colour>): Record<EffectInk, Colour> {
  const mix = (one: Colour, other: Colour, much: number) => one.map((part, i) => part + much * (other[i]! - part));
  // Further from the ink, and then as bright again as light can be.
  const deep = (colour: Colour, much: number) => { const far = mix(colour, ink, -much).map((part) => Math.max(0, part)), top = Math.max(...far) || 1; return far.map((part) => (part * 255) / top); };
  const blue = deep(accent, 1);
  return {
    gold: mix(warning, ink, 0.25), silver: ink, blue, red: deep(danger, 0.3), green: deep(success, 0.1),
    violet: deep(mix(blue, danger, 0.35), 0.8), pink: deep(mix(danger, accent, 0.5), 0.8), orange: deep(mix(warning, danger, 0.45), 0.2), teal: deep(mix(success, blue, 0.5), 0.2),
  };
}

/** All of them as the page has them right now, 0 to 1. `probe` is any element of the page whose own colour nobody sees. */
export function inksAt(probe: HTMLElement): Record<EffectInk, Rgb> {
  const read = (name: string) => { probe.style.color = `var(--${name})`; return getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).map(Number); };
  const all = inksOf({ ink: read('ink'), warning: read('warning'), accent: read('accent'), success: read('success'), danger: read('danger') });
  return Object.fromEntries(Object.entries(all).map(([name, colour]) => [name, colour.map((part) => part / 255)])) as unknown as Record<EffectInk, Rgb>;
}
