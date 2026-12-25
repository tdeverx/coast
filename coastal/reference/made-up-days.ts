// Made up, like everything in the reference: five weeks of days for the charts and calendars, and what they need besides.
import type { Asked, Bar, ChartDay, ChartThing, Fit, Heaped, On, Part, Past, Share, Track } from '../charts';
import { june, morgan, pip, rowan, sol, titles } from './made-up';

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

// For the widgets that hold things to press.
const face = ({ name, face }: typeof june, tone: 'info' | 'success' | 'warning' = 'success') => ({ name, art: face, status: { label: tone === 'info' ? 'Open' : tone === 'warning' ? 'Away' : 'Online', tone } });
export const you = face(morgan);
export const company = [face(june, 'info'), face(rowan), face(sol, 'warning'), face(pip)];
export const around: On[] = [{ id: 'night-ferry', name: 'Night Ferry', faces: [face(rowan), face(sol)], can: true }, { id: 'saltglass', name: 'Saltglass', faces: [face(june, 'info')], can: true }, { id: 'low-sun', name: 'Low Sun', faces: [face(pip)], icon: 'book' }];
export const fits: Fit[] = [8, 24, 41, 72].map((minutes, i) => ({ id: titles[i]!.id, name: titles[i]!.name, art: titles[i]!.wide, minutes }));
export const spans = [{ value: '15', label: '15m', minutes: 15 }, { value: '30', label: '30m', minutes: 30 }, { value: '60', label: '1h', minutes: 60 }, { value: '120', label: '2h', minutes: 120 }];
export const asked: Asked[] = [1, 0.6, 0, 0].map((here, i) => ({ id: titles[i + 2]!.id, name: titles[i + 2]!.name, art: titles[i + 2]!.tall, here }));
export const back: Past[] = ['Last week', 'A month ago', 'Six months ago', 'A year ago'].map((when, i) => ({ id: titles[i + 1]!.id, name: titles[i + 1]!.name, art: titles[i + 1]!.wide, when }));
