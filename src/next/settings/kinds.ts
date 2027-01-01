// What a setting can be, and the short way to write one down.
import type { IconName } from 'coastal';

export type Choice = { value: string; label: string; line?: string; group?: string };
export type Value = boolean | string | string[] | number;
export type Kind =
  | { kind: 'switch'; start: boolean }
  | { kind: 'choice'; options: Choice[]; start: string }
  | { kind: 'several'; options: Choice[]; start: string[]; all: string; none: string }
  /** A share in percent. With `tells` it says which. */
  | { kind: 'slider'; start: number; max?: number; step?: number; tells?: boolean }
  | { kind: 'number'; start: number; min: number; max: number; unit: string }
  /** With `digits` only a whole number, or nothing. */
  | { kind: 'words'; start: string; hint: string; digits?: boolean };
export type Setting = Kind & {
  id: string;
  label: string;
  icon: IconName;
  /** The preferences in Coast it sets. */
  keeps: string[];
  /** Other words someone might search for. */
  also: string;
  /** A few words of help, where the name is not enough. */
  line?: string;
  /** Not for a managed profile, which has no such preference. */
  own?: boolean;
  /** Only means something while this one is on. */
  needs?: string;
  /** Changed so often that the search has it before anything is typed. */
  near?: true;
  /** What else it sets when it is picked, for one that several others start from. */
  fills?: (value: string) => Record<string, Value>;
  /** Asks first before it is set to this. */
  ask?: { to: Value; title: string; message: string; yes: string };
};
/** `id` is what a page asks for. */
export type Group = { id: string; name: string; message?: string; settings: Setting[] };
export type Tab = { id: string; label: string; icon: IconName; groups: Group[] };

/** Everything but what kind it is. `keeps` is one preference more often than not. */
type More = Partial<Omit<Setting, 'kind' | 'start' | 'options' | 'keeps'>> & { keeps: string | string[] };
const rest = (id: string, label: string, icon: IconName, { keeps, ...more }: More) => ({ also: '', ...more, id, label, icon, keeps: [keeps].flat() });

export const onOff = (id: string, label: string, icon: IconName, start: boolean, more: More): Setting => ({ ...rest(id, label, icon, more), kind: 'switch', start });
/** The first is what it starts as, unless `start` says another. */
export const one = (id: string, label: string, icon: IconName, options: Choice[], more: More & { start?: string }): Setting => { const { start, ...others } = more; return { ...rest(id, label, icon, others), kind: 'choice', options, start: start ?? options[0].value }; };
/** They all start chosen, unless `start` says which. */
export const several = (id: string, label: string, icon: IconName, options: Choice[], more: More & { start?: string[]; all?: string; none?: string }): Setting => { const { start, all = 'All', none = 'None', ...others } = more; return { ...rest(id, label, icon, others), kind: 'several', options, all, none, start: start ?? options.map(({ value }) => value) }; };
export const number = (id: string, label: string, icon: IconName, start: number, [min, max, unit]: [number, number, string], more: More): Setting => ({ ...rest(id, label, icon, more), kind: 'number', start, min, max, unit });
export const slider = (id: string, label: string, icon: IconName, start: number, { max, step, tells, ...more }: More & { max?: number; step?: number; tells?: boolean }): Setting => ({ ...rest(id, label, icon, more), kind: 'slider', start, max, step, tells });
export const words = (id: string, label: string, icon: IconName, start: string, hint: string, { digits, ...more }: More & { digits?: boolean }): Setting => ({ ...rest(id, label, icon, more), kind: 'words', start, hint, digits });
export const choices = (of: Record<string, string>): Choice[] => Object.entries(of).map(([value, label]) => ({ value, label }));
export const languages = choices({ en: 'English', de: 'German', fr: 'French', es: 'Spanish', nl: 'Dutch', ja: 'Japanese' });
