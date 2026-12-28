// Days and times to choose from. A moment is the day and the minutes since it began, like `2026-12-28 1230`, and to the server the moment itself.
const two = (part: number) => String(part).padStart(2, '0');
export const dayOf = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** by hand: from nine in the morning to midnight, every half hour */
export const times = Array.from({ length: 31 }, (_, i) => 9 * 60 + i * 30).map((at) => ({ id: String(at), label: `${two(Math.floor(at / 60) % 24)}:${two(at % 60)}` }));
/** A week, and as far as anyone plans. */
export const WEEK = 7, FAR = 8 * WEEK;

export const dateOf = (moment: string) => { const [day, at] = moment.split(' '), [year, month, date] = day!.split('-').map(Number); return new Date(year!, month! - 1, date!, 0, Number(at)); };
export const isoOf = (moment: string) => dateOf(moment).toISOString();
/** Midnight is the end of the day before. */
export const momentOf = (iso: string) => {
  const date = new Date(iso), at = date.getHours() * 60 + date.getMinutes();
  return at ? `${dayOf(date)} ${at}` : `${dayOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1))} ${24 * 60}`;
};
const days = (from: Date, to: Date) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000);
/** The evening is tonight, and past the week a name alone could be any of them. */
export function daySays(day: Date, now = new Date(), late = false) {
  const far = days(now, day);
  if (far === 0) return late ? 'Tonight' : 'Today';
  if (far === 1) return 'Tomorrow';
  return far > 0 && far < WEEK ? day.toLocaleDateString('en-GB', { weekday: 'long' }) : day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
/** by hand: evening starts at five */
const EVENING = 17;
export const clock = (date: Date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** Like “Tonight at 20:30”. */
export const says = (iso: string, now = new Date()) => { const moment = momentOf(iso), at = Number(moment.split(' ')[1]), date = dateOf(moment); return `${daySays(new Date(date.getTime() - at * 60_000), now, at >= EVENING * 60)} at ${clock(date)}`; };
/** The same in the middle of a sentence. */
export const amid = (text: string) => text.replace(/^T(oday|onight|omorrow)/, 't$1');
/** The days ahead as rows. One whose times are all over is left out. */
export const ahead = (many: number, now = new Date()) => {
  const all = Array.from({ length: many + 1 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)).map((date, i) => ({ id: dayOf(date), label: i ? date.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today', line: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), says: daySays(date, now) }));
  return all.slice(isOver(`${all[0]!.id} ${times.at(-1)!.id}`, now) ? 1 : 0).slice(0, many);
};
export const isOver = (moment: string, now = new Date()) => dateOf(moment) <= now;
/** The days of these moments alone. Once everyone chooses, that can be any day and any time. */
export const only = (moments: string[], now = new Date()) => {
  const ids = [...new Set(moments.map((one) => one.split(' ')[0]!))].sort(), ats = [...new Set(moments.map((one) => Number(one.split(' ')[1])))].sort((one, other) => one - other);
  return {
    days: ids.map((id) => { const date = dateOf(`${id} 0`), far = days(now, date); return { id, label: far ? date.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today', line: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), says: daySays(date, now) }; }),
    times: ats.map((at) => ({ id: String(at), label: `${two(Math.floor(at / 60) % 24)}:${two(at % 60)}` })),
  };
};
/** How long it takes, in words. */
export const spoken = (minutes: number) => { const hours = Math.floor(minutes / 60), left = minutes % 60; return [hours && `${hours} hr`, left && `${left} min`].filter(Boolean).join(' ') || '0 min'; };
/** Where the grid starts: the evening, or the afternoon for a whole night. */
export const startsAt = (titles: number) => String(titles > 1 ? 16 * 60 : 19 * 60 + 30);
