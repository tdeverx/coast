// The hours someone can play in, as Jellyfin keeps them: windows of days and hours, by the clock of one time zone.
// Without a window it is any time. Pure, so it can be tested.
import { scheduleDays } from '../../src/lib/auth/jellyfin-preset';

export type Day = (typeof scheduleDays)[number];
/** Hours of the day, in quarters: 7.25 is 7:15, and 24 is the end of the day. */
export type Window = { id: string; days: Day; from: number; to: number };
export type Hours = { windows: Window[]; zone: string };

/** As many as Jellyfin takes. */
export const most = 35;
const names: Partial<Record<Day, string>> = { Everyday: 'Every day', Weekday: 'Weekdays', Weekend: 'Weekends' };
/** The ones that stand for several first, then the week from Monday. */
export const days = (['Everyday', 'Weekday', 'Weekend', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] satisfies Day[]).map((value) => ({ value, label: names[value] ?? value, group: names[value] ? undefined : 'One day' }));
export const dayOf = (day: Day) => names[day] ?? day;

/** What a new one starts as, the same as in Coast today. */
export const fresh = (id: string): Window => ({ id, days: 'Everyday', from: 8, to: 20 });

const two = (value: number) => String(value).padStart(2, '0');
/** 7.25 as `7:15`. The end of the day is midnight. */
export const clock = (hour: number) => (hour === 24 ? 'midnight' : `${Math.floor(hour)}:${two(Math.round((hour % 1) * 60))}`);
/** As a `Field` of the kind `time` keeps it: `07:15`. The end of the day is `00:00` there. */
export const asTime = (hour: number) => `${two(Math.floor(hour) % 24)}:${two(Math.round((hour % 1) * 60))}`;
/** Back from a `Field`, to the nearest quarter. `00:00` as an end is the end of the day. */
export function ofTime(time: string, end = false): number | undefined {
  const found = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!found) return undefined;
  const hour = Math.round((Number(found[1]) + Number(found[2]) / 60) * 4) / 4;
  return hour > 24 ? undefined : end && hour === 0 ? 24 : hour;
}

export const good = ({ from, to }: Pick<Window, 'from' | 'to'>) => from >= 0 && to <= 24 && from < to;
export const says = ({ from, to }: Pick<Window, 'from' | 'to'>) => `${clock(from)} to ${clock(to)}`;
/** All of them in a few words, for a line that leads there. */
export const sum = (windows: Window[]) => (!windows.length ? 'Any time' : `${dayOf(windows[0].days)}, ${says(windows[0])}${windows.length > 1 ? ` and ${windows.length - 1} more` : ''}`);

const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const covers = (days: Day, day: (typeof week)[number]) => days === 'Everyday' || days === day || (days === 'Weekend') === (day === 'Saturday' || day === 'Sunday') && (days === 'Weekend' || days === 'Weekday');
/** Whether they can play then. Any window that holds the moment lets them. */
export const open = (windows: Window[], day: (typeof week)[number], hour: number) => !windows.length || windows.some((one) => covers(one.days, day) && hour >= one.from && hour < one.to);

/** A few to pick from. Any other can be typed. */
export const zones = ['Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney'];
/** As Coast checks one today: a name the browser knows, and no bare offset. */
export function isZone(name: string) {
  try { new Intl.DateTimeFormat('en', { timeZone: name }); return !!name.trim() && !/^[+-]/.test(name); } catch { return false; }
}
/** `Europe/London` as `London`. */
export const place = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ');
