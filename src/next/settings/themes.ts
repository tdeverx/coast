// The two themes Coast has, and what a device keeps of what someone chose. Apart from the rest, so a test can read it without Svelte.
import type { Does, Finish, Theme } from 'coastal';
import { extras, plain, tinting } from 'coastal/plain';

/** Light, dark, or whatever the device is at that moment. Apart from the theme: both are there in both. */
export type Mode = 'auto' | 'dark' | 'light';
export const modes = [{ value: 'auto', label: 'Automatic' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] as const satisfies readonly { value: Mode; label: string }[];
/** One theme: what it is made of on a dark page, and on a light one. */
export type Named = { id: 'plain' | 'glass'; name: string; dark: Theme; light: Theme };

const body: Finish = { kind: 'glass', tint: 'dark', amount: tinting.start, blur: plain.blur.start, opacity: plain.opacity.start, border: extras.start, gradient: extras.start, shadow: extras.start };
/** Hardly there, and what comes up under a finger is glass. */
const thin: Finish = { ...body, kind: 'plain', blur: 2, opacity: 10, gradient: 50 };
/** Plain, but a card in use bends. */
const plainly: Theme = { primary: thin, secondary: { ...thin, blur: 10, opacity: 20 }, controls: body, does: { cards: true } };
const glassy: Theme = { primary: body, secondary: body, controls: { ...body, tint: 'light' } };
/** The first is Coast as it comes. */
export const presets = [{ id: 'plain', name: 'Plain', dark: plainly, light: plainly }, { id: 'glass', name: 'Glass', dark: glassy, light: glassy }] as const satisfies readonly Named[];

/** What glass does that someone can turn on or off in a theme, in the order they stand. What each does is with `Does` in the kit. */
export const effects = [
  { what: 'cards', icon: 'image', label: 'Bend on cards', line: 'More while you hold one' },
  { what: 'bends', icon: 'layers', label: 'Bend everywhere else', line: 'Buttons, menus and the sidebar' },
  { what: 'flows', icon: 'orbit', label: 'Flow together', line: 'When pieces come close' },
  { what: 'words', icon: 'uppercase', label: 'Words that adapt', line: 'Dark over something light' },
  { what: 'colours', icon: 'sparkle', label: 'Richer colours', line: 'In what shows through' },
] as const satisfies readonly { what: keyof Does; icon: string; label: string; line: string }[];

/** How much of the progressive blur there is, in the theme in use. Simple and None are for a slow device: one strength under a fade, or only the dark on that curve. */
export type Blur = 'auto' | 'on' | 'off' | 'none';
export const blurring = [{ value: 'auto', label: 'Automatic' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Simple' }, { value: 'none', label: 'None' }] as const satisfies readonly { value: Blur; label: string }[];
/** Neither theme comes with it. */
export const unblurred: Blur = 'none';

/** `does` and `blur` are only what someone changed from how the theme comes, for each theme by itself. */
export type Kept = { id: Named['id']; mode: Mode; does?: Partial<Record<Named['id'], Does>>; blur?: Partial<Record<Named['id'], Blur>> };
const start: Kept = { id: 'plain', mode: 'dark' };
const found = (words: string | null): Record<string, unknown> | undefined => {
  try { const it: unknown = JSON.parse(words ?? ''); return it && typeof it === 'object' && !Array.isArray(it) ? it as Record<string, unknown> : undefined; } catch { return undefined; }
};
/** Of what was kept, only what is a switch of a theme there is. */
const changed = (it: unknown): Pick<Kept, 'does'> => {
  const all = presets.flatMap(({ id }) => {
    const had = it && typeof it === 'object' ? (it as Record<string, unknown>)[id] : undefined, does = had && typeof had === 'object' ? effects.flatMap(({ what }) => { const on = (had as Record<string, unknown>)[what]; return typeof on === 'boolean' ? [[what, on]] : []; }) : [];
    return does.length ? [[id, Object.fromEntries(does)]] : [];
  });
  return all.length ? { does: Object.fromEntries(all) } : {};
};
const blurred = (it: unknown): Pick<Kept, 'blur'> => {
  const all = presets.flatMap(({ id }) => { const had = it && typeof it === 'object' ? (it as Record<string, unknown>)[id] : undefined, one = blurring.find(({ value }) => value === had && value !== unblurred); return one ? [[id, one.value]] : []; });
  return all.length ? { blur: Object.fromEntries(all) } : {};
};
/**
 * What a device keeps, read again. Whatever in it is not a choice is as Coast comes.
 * `before` is what it kept while there were more themes, each as a line that begins like `coast-theme:Lagoon:glass-teal`. Whoever had one of glass goes on with glass, and the rest with plain.
 */
export function keptIn(words: string | null, before: string | null = null): Kept {
  const now = found(words);
  if (now) return { id: presets.find(({ id }) => id === now.id)?.id ?? start.id, mode: modes.find(({ value }) => value === now.mode)?.value ?? start.mode, ...changed(now.does), ...blurred(now.blur) };
  const line = found(before)?.theme;
  return { ...start, id: typeof line === 'string' && /^coast-theme:[^:]*:glass-/.test(line) ? 'glass' : start.id };
}
