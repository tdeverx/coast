// A calendar's data. One entry is one thing on one day: done, coming out, or planned.
export type Entry = { id: string; name: string; note: string; art: string; look?: string; colour?: string; icon?: string; state: 'done' | 'coming' | 'plan'; faces?: string[]; time?: string };
export type CalendarDay = { date: Date; entries: Entry[] };
export const monday = (d: Date) => (d.getDay() + 6) % 7;
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const apart = (a: Date, b: Date) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
export const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const away = (n: number) => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago`;
