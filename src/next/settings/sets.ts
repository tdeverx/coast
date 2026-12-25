// What a page of settings asks of whoever keeps them. Your own, the server's and a service's all answer to this, so one line draws any of them.
import type { Choice, Setting, Value } from './kinds';

export type Sets = {
  /** What it is set to now. */
  value: (setting: Setting) => Value;
  /** Sets it, and saves it. */
  set: (setting: Setting, value: Value) => void;
  /** It means nothing right now: what it needs is off, or it may not be changed. */
  off: (setting: Setting) => boolean;
  /** It is something else than it started as. */
  changed: (setting: Setting) => boolean;
  /** Back to how it started. */
  back: (setting: Setting) => void;
  /** Which of these are there at all for whoever looks. */
  of: (settings: Setting[]) => Setting[];
  /** The choices, where they depend on the account or the server. */
  options?: (setting: Setting) => Choice[] | undefined;
};
export const same = (one: Value, other: Value) => (Array.isArray(one) && Array.isArray(other) ? [...one].sort().join() === [...other].sort().join() : one === other);
/** Off when what it needs is off, however far up. */
export const needs = (sets: Pick<Sets, 'value'>, list: Setting[], { needs: id }: Setting): boolean => { const other = id ? list.find((one) => one.id === id) : undefined; return !!other && (!sets.value(other) || needs(sets, list, other)); };
