// What a line of Backstage says at its end: how the one setting that matters most in it stands.
import type { Setting, Value } from '../kinds';

export function wordOf(setting: Setting, now: Value): string | undefined {
  if (setting.kind === 'switch') return now ? 'On' : 'Off';
  if (setting.kind === 'number') return `${now} ${setting.unit}`;
  return setting.kind === 'choice' ? setting.options.find(({ value }) => value === now)?.label : undefined;
}
