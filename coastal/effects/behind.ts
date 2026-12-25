// What stands behind the words where there is nothing to show. For trying the three beside each other: once one is picked, this file goes.
import { getContext, setContext } from 'svelte';
import type { SkyName } from '../tokens/sky';

export type Behind = 'glow' | 'words' | 'sky';
const key = Symbol('behind');
export const provideBehind = (now: () => Behind) => setContext(key, now);
export const useBehind = (): (() => Behind) => getContext(key) ?? (() => 'sky');

/** Grey for where nothing is right or wrong, as light as something that is off. */
const grey = 'color-mix(in srgb, var(--ink) var(--opacity-off), var(--canvas))';
/** Only colours the kit has, each for what it already says everywhere else. */
export const glows: Record<SkyName, string> = {
  dawn: 'var(--accent)', clear: 'var(--info)', overcast: 'var(--danger)', night: 'var(--warning)', search: 'var(--warning)', dark: grey, fog: grey, dusk: 'var(--accent)',
};
