// What someone tried in `Tune`, kept in this browser so it is still there after a new version of the page.
import { presets, type Named } from '../../src/next/settings/themes';

const key = 'coast-demo:tuned';
export const keeps = (all: readonly Named[]) => { try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* It counts until the page is left. */ } };
/** That again, for a theme there still is and with everything a material has now. */
export function tuned(): readonly Named[] {
  let was: unknown;
  try { was = JSON.parse(localStorage.getItem(key) ?? ''); } catch { return presets; }
  if (!Array.isArray(was)) return presets;
  const filled = (from: Partial<Named['dark']> | undefined, start: Named['dark']): Named['dark'] => ({ ...start, primary: { ...start.primary, ...from?.primary }, secondary: { ...start.secondary, ...from?.secondary }, controls: { ...start.controls, ...from?.controls } });
  return presets.map((one) => { const had = (was as (Partial<Named> | null)[]).find((it) => it?.id === one.id); return { ...one, dark: filled(had?.dark, one.dark), light: filled(had?.light, one.light) }; });
}
