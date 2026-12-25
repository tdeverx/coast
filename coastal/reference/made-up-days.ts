// Made up, like everything in the reference: five weeks of days for the charts and calendars, and what they need besides.
import type { Bar, ChartDay, ChartThing, Heaped, Part, Share, Track } from '../charts';
import { june, titles } from './made-up';

const now = new Date(2026, 11, 16), number = (at: number, of: number) => (at * 7919 + 13) % of;
const thing = (at: number, which: number, wait: boolean): ChartThing => { const title = titles[which % titles.length]!; return { id: `${at} ${title.id}`, name: title.name, art: title.tall, line: wait ? '9 PM with June' : 'Watched for 1h 20m', wait, faces: wait ? [{ name: june.name, art: june.face }] : undefined }; };
/** December, from its first day, which is number 0. */
export const today = 15;
export const days: ChartDay[] = Array.from({ length: 31 }, (_, at) => ({ at, date: new Date(now.getFullYear(), now.getMonth(), at + 1), when: at < today ? 'past' : at === today ? 'today' : 'ahead', things: number(at, 5) === 0 || (at > today && at % 3) ? [] : [thing(at, number(at, 11), at >= today), ...(at % 4 === 2 ? [thing(at, number(at, 11) + 1, at >= today)] : [])] }));
export const bars: Bar[] = days.slice(9, 16).map(({ at, date }) => { const parts = [thing(at, at, false), thing(at, at + 1, false)].map(({ art }, i) => ({ art, value: 20 + number(at + i, 90) })); return { at, parts, value: parts.reduce((sum, { value }) => sum + value, 0), label: date.toLocaleDateString(undefined, { weekday: 'narrow' }) }; });
export const hours = [12, 5, 1, 0, 0, 0, 1, 5, 9, 6, 6, 5, 10, 9, 8, 9, 9, 10, 15, 22, 34, 45, 40, 23];
export const heaped: Heaped[] = [1, 3, 9, 16, 7].flatMap((many, pile) => Array.from({ length: many }, (_, i) => { const title = titles[(pile * 3 + i) % titles.length]!; return { id: `${pile} ${i}`, pile, name: title.name, art: title.tall }; }));
export const tracks: Track[] = [['Slow Harbour', 214, 61], ['Tin Roof', 188, 22, 0.5], ['Lanterns', 251, 90], ['A Small Tide', 199, 40], ['Home by Ten', 305, 73]].map(([name, length, value, skips]) => ({ name, length, value, skips }) as Track);
export const shares: Share[] = [['Slow drama', 88, 80], ['Science fiction', 70, 91], ['Mystery', 45, 52], ['Comedy', 30, 66], ['Horror', 12, 24]].map(([name, a, b], i) => ({ name, a, b, art: titles[i]!.wide }) as Share);
export const year = Array.from({ length: 365 }, (_, at) => (at > 349 ? 0 : number(at, 9) < 2 ? 0 : number(at, 240)));
export const rings = Array.from({ length: 40 }, (_, at) => (at === 17 ? 0 : 200 + number(at, 700)));
export const parts: Part[] = [['Watch', 570, 0], ['Play', 210, 2], ['Listen', 95, 3], ['Read', 85, 4]].map(([name, value, which]) => ({ name: name as string, value: value as number, art: titles[which as number]!.wide }));
export const picks: ChartThing[] = [['A film, 1h 41m', 3], ['A series, 48m each', 5], ['A film, 2h 4m', 1]].map(([line, which]) => { const title = titles[which as number]!; return { id: title.id, name: title.name, art: title.tall, line: line as string }; });
