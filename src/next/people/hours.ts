// The hours someone can play in, as Jellyfin keeps them: windows of days and hours, by the clock of one time zone.
// Without a window it is any time. Pure, so it can be tested.
import { scheduleDays, type JellyfinSettings } from '#lib/auth/jellyfin-preset.js';
import { clock as written } from '../when';

/** As Coast and Jellyfin keep one. */
export type Schedule = NonNullable<JellyfinSettings['AccessSchedules']>[number];
export type Day = (typeof scheduleDays)[number];
/** Hours of the day, in quarters: 7.25 is 7:15, and 24 is the end of the day. The `id` is only for the page. */
export type Window = { id: string; days: Day; from: number; to: number };

export const schedulesOf = (windows: Window[]): Schedule[] => windows.map(({ days, from, to }) => ({ DayOfWeek: days, StartHour: from, EndHour: to }));
/** As windows. One that was there already stays the same one, so what is open on the page stays open. */
export function windowsOf(all: readonly Schedule[], before: Window[], another: () => string): Window[] {
  const left = [...before];
  return all.map(({ DayOfWeek: days, StartHour: from, EndHour: to }) => {
    const at = left.findIndex((one) => one.days === days && one.from === from && one.to === to);
    return at < 0 ? { id: another(), days, from, to } : left.splice(at, 1)[0]!;
  });
}
export const same = (one: readonly Schedule[], other: readonly Schedule[]) => one.length === other.length && one.every(({ DayOfWeek, StartHour, EndHour }, i) => DayOfWeek === other[i]!.DayOfWeek && StartHour === other[i]!.StartHour && EndHour === other[i]!.EndHour);

/** As many as Jellyfin takes. */
export const most = 35;
const names: Partial<Record<Day, string>> = { Everyday: 'Every day', Weekday: 'Weekdays', Weekend: 'Weekends' };
/** The ones that stand for several first, then the week from Monday. */
export const days = (['Everyday', 'Weekday', 'Weekend', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] satisfies Day[]).map((value) => ({ value, label: names[value] ?? value, group: names[value] ? undefined : 'One day' }));
export const dayOf = (day: Day) => names[day] ?? day;

/** What a new one starts as, the same as in the classic interface. */
export const fresh = (id: string): Window => ({ id, days: 'Everyday', from: 8, to: 20 });

const two = (value: number) => String(value).padStart(2, '0');
/** In whole minutes, so 7.999 is 8:00 and never 7:60. */
const parts = (hour: number) => { const minutes = Math.round(hour * 60); return [Math.floor(minutes / 60), minutes % 60] as const; };
/** 7.25 as `07:15`. The end of the day is midnight. */
export const clock = (hour: number) => { const [hours, minutes] = parts(hour); return hours === 24 ? 'midnight' : written(hours * 60 + minutes); };
/** As a `Field` of the kind `time` keeps it: `07:15`. The end of the day is `00:00` there. */
export const asTime = (hour: number) => { const [hours, minutes] = parts(hour); return `${two(hours % 24)}:${two(minutes)}`; };
/** Back from a `Field`. Only whole quarters count, any other the field itself marks as wrong. `00:00` as an end is the end of the day. */
export function ofTime(time: string, end = false): number | undefined {
  const found = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!found) return undefined;
  const hour = Number(found[1]) + Number(found[2]) / 60;
  return hour > 24 || hour % 0.25 ? undefined : end && hour === 0 ? 24 : hour;
}

export const good = ({ from, to }: Pick<Window, 'from' | 'to'>) => from >= 0 && to <= 24 && from < to;
export const says = ({ from, to }: Pick<Window, 'from' | 'to'>) => `${clock(from)} to ${clock(to)}`;
/** All of them in a few words, for a line that leads there. */
export const sum = (all: readonly Schedule[]) => { const [first] = windowsOf(all, [], () => ''); return !first ? 'Any time' : `${dayOf(first.days)}, ${says(first)}${all.length > 1 ? ` and ${all.length - 1} more` : ''}`; };

/** A few to pick from. Any other can be typed. */
export const zones = ['Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'];
/** The one of this browser, to start from. */
export const zoneHere = () => new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
/** As Coast checks one: a name the browser knows, and no bare offset. */
export function isZone(name: string) {
  try { new Intl.DateTimeFormat('en', { timeZone: name }); return !!name.trim() && !/^[+-]/.test(name); } catch { return false; }
}
/** `Europe/London` as `London`. */
export const place = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ');
