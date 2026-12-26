// What someone made of their subtitles, as the kit takes it. The settings themselves are in settings/yours.ts. Apart from the rest, so a test can read it without Svelte.
import type { Wording } from '../../coastal';
import { wording } from '../../coastal/plain';
import type { Value } from '../settings/kinds';

export const fonts: { value: Wording['face']; label: string }[] = [{ value: 'coast', label: 'Coast' }, { value: 'serif', label: 'Serif' }, { value: 'mono', label: 'Typewriter' }];
export const behinds: { value: Wording['on']; label: string }[] = [{ value: 'none', label: 'Nothing' }, { value: 'shadow', label: 'Shadow' }, { value: 'dark', label: 'Dark' }, { value: 'clear', label: 'Primary material' }, { value: 'glass', label: 'Secondary material' }];
export const wordingOf = (now: Record<string, Value>): Wording => ({
  size: Math.max(wording.least, now['said-size'] as number), face: now['said-face'] as Wording['face'], tint: now['said-tint'] as Wording['tint'], on: now['said-on'] as Wording['on'],
});
