// Moments the way an email says them, on the clock of whoever it is for.
const DAY = 86_400_000;
const parts = (at: Date, zone: string) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(({ type, value }) => [type, Number(value)])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
/** A zone nobody knows is the one of the server. */
export const zoneOf = (zone: string | undefined) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: zone }).resolvedOptions().timeZone; } catch { return new Intl.DateTimeFormat('en-GB').resolvedOptions().timeZone; } };
export const hourAt = (at: Date, zone: string) => parts(at, zone).hour;
/** Its day there, like 2027-01-04. */
export const dayAt = (at: Date, zone: string) => { const { year, month, day } = parts(at, zone); return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; };
/** So many days further on the calendar. */
export const later = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10);
/** The moment it is that hour there on that day. Looked at twice, for the night the clock changes. */
export function momentAt(day: string, hour: number, zone: string) {
  const wanted = Date.parse(`${day}T00:00:00Z`) + hour * 3_600_000;
  let at = wanted;
  for (let i = 0; i < 2; i++) { const now = parts(new Date(at), zone); at += wanted - Date.UTC(now.year, now.month - 1, now.day, now.hour, now.minute, now.second); }
  return new Date(at);
}
const says = (at: Date, zone: string, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...how }).format(at);
export const time = (at: Date, zone: string) => says(at, zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const weekday = (at: Date, zone: string) => says(at, zone, { weekday: 'long' });
export const date = (at: Date, zone: string) => says(at, zone, { day: 'numeric', month: 'long' });
/** Today, tomorrow, Friday, or once that is more than a week away its date. */
export function named(at: Date, zone: string, now = new Date()) {
  const away = Math.round((Date.parse(dayAt(at, zone)) - Date.parse(dayAt(now, zone))) / DAY);
  return away === 0 ? 'today' : away === 1 ? 'tomorrow' : away > 1 && away < 7 ? weekday(at, zone) : date(at, zone);
}
export const large = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** 1 h 41 min. */
export const long = (minutes: number) => { const whole = Math.round(minutes), hours = Math.floor(whole / 60), rest = whole % 60; return [hours && `${hours} h`, (rest || !hours) && `${rest} min`].filter(Boolean).join(' '); };
/** The last Friday afternoon, or the first of the month, that has been. */
export function lastIssue(every: 'week' | 'month', zone: string, now = new Date()) {
  const today = dayAt(now, zone);
  if (every === 'month') { const first = `${today.slice(0, 8)}01`, at = momentAt(first, 9, zone); return at <= now ? { day: first, at } : issueOf(`${later(first, -1).slice(0, 8)}01`, 9, zone); }
  const friday = later(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() - 5 + 7) % 7)), at = momentAt(friday, 16, zone);
  return at <= now ? { day: friday, at } : issueOf(later(friday, -7), 16, zone);
}
const issueOf = (day: string, hour: number, zone: string) => ({ day, at: momentAt(day, hour, zone) });
export const month = (at: Date, zone: string) => says(at, zone, { month: 'long' });
