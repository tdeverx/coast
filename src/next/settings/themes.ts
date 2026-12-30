// Themes that come with Coast, and how one is written down to send to a friend. Apart from the rest, so a test can read it without Svelte.
import type { Finish, Slot, Theme, Tint } from 'coastal';
import { extras, plain, tinting, tints } from 'coastal/plain';
import { slots } from './slots';

/** Light, dark, or whatever the device is at that moment. Apart from the theme: every theme is there in both. */
export type Mode = 'auto' | 'dark' | 'light';
export const modes = [{ value: 'auto', label: 'Automatic' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] as const satisfies readonly { value: Mode; label: string }[];
export type Named = { id: string; name: string; theme: Theme };
type Light = Partial<Pick<Finish, 'border' | 'gradient' | 'shadow'>>;

const start = (slot: Slot): Finish => {
  const { starts } = slots.find(({ id }) => id === slot)!;
  return { kind: 'glass', tint: starts.tint, amount: tinting.start, blur: plain.blur.start, opacity: starts.opacity, border: extras.start, gradient: extras.start, shadow: extras.start };
};
type Made = (slot: Slot) => Finish;
const glass = (tint: Tint, amount: number, light: Light = {}): Made => (slot) => ({ ...start(slot), tint, amount, ...light });
const flat = (tint: Tint, opacity: number, blur: number, light: Light = {}): Made => (slot) => ({ ...start(slot), kind: 'plain', tint, opacity, blur, ...light });
const of = (name: string, primary: Made, secondary: Made, controls: Made): Named => ({ id: name.toLowerCase(), name, theme: { primary: primary('primary'), secondary: secondary('secondary'), controls: controls('controls') } });

/** The first is Coast as it comes. */
export const presets: Named[] = [
  of('Coast', start, start, start),
  of('Plain', flat('dark', plain.opacity.start, plain.blur.start), flat('dark', plain.opacity.start, plain.blur.start), flat('light', 15, 8)),
  of('Midnight', glass('dark', 45), glass('dark', 65, { border: 70 }), glass('blue', 30)),
  of('Lagoon', glass('teal', 30), glass('blue', 45, { gradient: 150 }), glass('teal', 35)),
  of('Sunset', glass('orange', 35), glass('pink', 35, { gradient: 150 }), glass('amber', 40)),
  of('Fog', flat('dark', 35, 16), flat('dark', 50, 32), flat('light', 15, 8)),
  of('Shell', flat('light', 70, 16), flat('light', 80, 32), flat('dark', 15, 0)),
  of('Slate', flat('dark', 85, 0, { gradient: 0 }), flat('dark', 95, 0, { gradient: 0 }), flat('light', 20, 0)),
];

const parts = ['kind', 'tint', 'amount', 'blur', 'opacity', 'border', 'gradient', 'shadow'] as const;
export const alike = (a: Theme, b: Theme) => slots.every(({ id }) => parts.every((part) => a[id][part] === b[id][part]));

/** The longest a name may be. */
export const longest = 24;
/** A name nothing can hide in, and never too long. */
export const named = (name: string) => [...name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, longest).join('');

const mark = 'coast-theme';
/** A theme as one short line. Only what shows is in it: glass has no blur of its own. */
export const written = ({ name, theme }: Pick<Named, 'name' | 'theme'>) => [mark, encodeURIComponent(name), ...slots.map(({ id }) => {
  const { kind, tint, amount, blur, opacity, border, gradient, shadow } = theme[id];
  return [kind, tint, ...(kind === 'glass' ? [amount] : [opacity, blur]), border, gradient, shadow].join('-');
})].join(':');

/** Such a line as a theme again. It comes from someone else, so whatever is not exactly that is nothing, and a number ends where its slider does. */
export function read(line: string): Omit<Named, 'id'> | undefined {
  const [first, called, ...rest] = line.trim().split(':');
  if (line.length > 500 || first !== mark || called === undefined || rest.length !== slots.length) return;
  let name: string;
  try { name = named(decodeURIComponent(called)); } catch { return; }
  if (!name) return;
  const found = slots.map(({ id }, i) => {
    const [kind, tint, ...numbers] = rest[i]!.split('-');
    if ((kind !== 'glass' && kind !== 'plain') || !Object.hasOwn(tints, tint ?? '') || numbers.length !== (kind === 'glass' ? 4 : 5) || !numbers.every((one) => /^\d{1,3}$/.test(one))) return;
    const [much, ...others] = numbers.map(Number) as [number, ...number[]], light = others.splice(-3).map((one) => within(one, extras)) as [number, number, number];
    return { ...start(id), kind, tint: tint as Tint, ...(kind === 'glass' ? { amount: within(much, tinting) } : { opacity: within(much, plain.opacity), blur: within(others[0]!, plain.blur) }), border: light[0], gradient: light[1], shadow: light[2] } satisfies Finish;
  });
  if (!found.every((one) => !!one)) return;
  return { name, theme: Object.fromEntries(slots.map(({ id }, i) => [id, found[i]!])) as Theme };
}
const within = (value: number, { least, most }: { least: number; most: number }) => Math.min(most, Math.max(least, value));

/** What a device keeps: the theme in use and someone's own, each as the line it is sent to a friend with. */
export const kept = ({ at, mode, theme, own }: { at?: string; mode?: Mode; theme: Theme; own: Pick<Named, 'name' | 'theme'>[] }) => JSON.stringify({ at, mode, theme: written({ name: at ?? 'Mine', theme }), own: own.map(written) });
/** That again. Whatever in it is not a theme is nothing, and without one in use Coast is as it comes, and dark until someone says otherwise. */
export function keptIn(words: string | null): { at?: string; mode: Mode; theme: Theme; own: Omit<Named, 'id'>[] } {
  let saved: { at?: unknown; mode?: unknown; theme?: unknown; own?: unknown } = {};
  try { const found: unknown = JSON.parse(words ?? '{}'); if (found && typeof found === 'object') saved = found; } catch { /* nothing kept */ }
  const lines = (from: unknown) => (Array.isArray(from) ? from : []).flatMap((line) => (typeof line === 'string' ? read(line) ?? [] : []));
  return { at: typeof saved.at === 'string' ? saved.at : undefined, mode: modes.find(({ value }) => value === saved.mode)?.value ?? 'dark', theme: lines([saved.theme])[0]?.theme ?? presets[0]!.theme, own: lines(saved.own) };
}
