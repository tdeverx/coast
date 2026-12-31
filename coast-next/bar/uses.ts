// What each of them goes along, all made up. What the bars of the pages say comes from the app itself.
import { toGo, type Going, type Playing } from '../../coastal';
import { film, song, titles } from '../../coastal/reference/made-up';
import type { MediaView, MediaCardPresentation } from '../../src/lib/ui/types';
import type { Issue } from '../../src/lib/reading/pages';
import type { Scene } from '../../src/next/title/scenes';
import { allOf } from '../../src/next/title/seasons';

export const wideOf = (at: number) => titles[at % titles.length]!.wide;
const parts = [{ at: 1, title: 'The road out' }, { at: 60, title: 'Dust' }, { at: 131, title: 'A borrowed map' }, { at: 214, title: 'Rain at last' }, { at: 330, title: 'Amber' }];
export const plays: Record<string, Playing> = {
  film: { ...film, title: 'Kestrel Station', line: 'Season 2, episode 3', art: wideOf(4), at: 1000, ends: 'Over at 23:40' },
  song,
  audiobook: { id: 'amber-heard', kind: 'song', one: 'chapter', title: 'The Amber Route', line: 'A borrowed map', art: titles[2]!.tall, at: 9120, length: 38400, chapters: parts.map(({ title }, i) => ({ at: i * 7600, title })) },
  reading: { id: 'amber', kind: 'book', title: 'A borrowed map', line: 'The Amber Route', art: titles[2]!.tall, at: 184, length: 412, chapters: parts },
};
export const artOf: Record<string, string> = { movie: wideOf(1), new: wideOf(0), show: wideOf(4), collection: wideOf(0), world: wideOf(5), book: wideOf(2), series: wideOf(2), game: wideOf(3) };

const view = (id: string, more: Partial<MediaView>): MediaView => ({ id, title: id, kind: 'movie', available: true, watched: false, watchlist: false, favourite: false, collected: false, dropped: false, rating: null, progress: 0, duration: 0, playCount: 0, ...more });
export const scenes: Scene[] = ['The last boat', 'Fog', 'Lights on the water', 'The second bell', 'Open sea', 'Harbour'].map((name, at) => ({ at: [0, 820, 1850, 3150, 4650, 6100][at]!, name, picture: wideOf(at) }));
export const episodes = allOf([6, 6, 4].flatMap((many, season) => Array.from({ length: many }, (_, at) => { const n = [0, 6, 12][season]! + at; return view(`episode ${n}`, { kind: 'episode', title: ['Arrivals', 'Cold signal', 'The long shift', 'Static', 'Two moons', 'Home'][at]!, seasonNumber: season + 1, episodeNumber: at + 1, watched: n < 7, progress: n === 7 ? 1000 : 0, duration: 2500, backdrop: wideOf(n) }); })), []);
export const set = titles.map(({ id, name, wide }, at) => view(id, { title: name, year: 2014 + at * 2, watched: at < 2, progress: at === 2 ? 2400 : 0, duration: 6000, backdrop: wide }));
export const issues = titles.map(({ id, tall }, at) => ({ id, number: String(at + 1), year: 2014 + at, card: { id, kind: 'book', title: ['The Amber Route', 'Dust Country', 'A Borrowed Map', 'Rain at Last', 'Low Water', 'The Way Back'][at]!, href: '', workId: id, poster: tall, available: true, watched: at < 2, ...(at === 2 && { trackingProgress: { unit: 'pages', value: 120, total: 300 } }) } as unknown as MediaCardPresentation })) as unknown as Issue[];

const phases = [{ at: 0, title: 'Phase one' }, { at: 24, title: 'Phase two' }, { at: 60, title: 'Phase three' }, { at: 98, title: 'Phase four' }];
type World = Pick<Going, 'length' | 'what'> & { chapters: { at: number; title: string }[]; here: number; step: number };
export const world: World = { length: 140, here: 52, step: 10, chapters: phases, what: (to) => { const at = Math.min(13, Math.floor(to / 10)), one = titles[at % titles.length]!; return { id: String(at), name: one.name, line: phases.findLast((phase) => phase.at <= to)?.title, art: one.wide, at: `${Math.round(to)} h`, rest: `−${Math.round(140 - to)} h` }; } };
export { toGo };
