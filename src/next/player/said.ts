// How subtitles look on this device, and whether songs show their words. The look: how large, which colour, and what they stand on. Kept in the browser, as their size always was. Apart from the rest, so a test can read it without Svelte.
import type { Wording } from 'coastal';
import { tints, wording } from 'coastal/plain';
import { keptSubtitleSize, subtitleSizes } from '#lib/playback/subtitle-fit.js';

export const behinds: { value: Wording['on']; label: string }[] = [{ value: 'none', label: 'Nothing' }, { value: 'shadow', label: 'Shadow' }, { value: 'dark', label: 'Dark' }, { value: 'clear', label: 'Primary' }, { value: 'glass', label: 'Secondary' }];
const KEY = 'coast:subtitle-look';
const within = (size: number) => Math.min(wording.most, Math.max(wording.least, Math.round(size)));

/** What was kept, as far as it is a look. Without one, the size someone picked in the classic interface still counts. */
export function lookIn(words: string | null, size: number = wording.start): Wording {
  let kept: Record<string, unknown> = {};
  try { const found: unknown = JSON.parse(words ?? '{}'); if (found && typeof found === 'object') kept = found as Record<string, unknown>; } catch { /* nothing kept */ }
  return {
    size: within(typeof kept.size === 'number' && Number.isFinite(kept.size) ? kept.size : size),
    tint: typeof kept.tint === 'string' && Object.hasOwn(tints, kept.tint) ? kept.tint as Wording['tint'] : 'light',
    on: behinds.find(({ value }) => value === kept.on)?.value ?? 'none',
  };
}
export function keptLook(): Wording { let words: string | null = null; try { words = localStorage.getItem(KEY); } catch { /* A browser that keeps nothing starts over each time. */ } return lookIn(words, subtitleSizes[keptSubtitleSize()]); }
export function keepLook(look: Wording) { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* It holds until the page is left. */ } }
/** One press smaller or larger, as far as it goes. */
export const sized = (look: Wording, by: -1 | 1): Wording => ({ ...look, size: within(look.size + by * wording.step) });

const LYRICS = 'coast:lyrics';
/** Whether a song shows its words. It does until somebody turns them off here. */
export function lyricsKept(): boolean { try { return localStorage.getItem(LYRICS) !== 'off'; } catch { return true; } }
export function keepLyrics(on: boolean) { try { if (on) localStorage.removeItem(LYRICS); else localStorage.setItem(LYRICS, 'off'); } catch { /* It holds until the page is left. */ } }

/** Said by nobody, to see how subtitles look. */
export const SAMPLE = 'This is how subtitles look';
