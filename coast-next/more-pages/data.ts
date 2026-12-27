// What stands on the pages. Titles come from the library, a real one or the made-up one. What someone has seen, their stars, their friends and when something airs is always made up.
import type { Face } from '../../coastal';
import real from 'virtual:pages';
import library from 'virtual:library';
import { mine } from '../card/yours.svelte';
import { friends, type Friend } from '../friends/who';
import { people as home } from '../hub/people';
import { unseen } from '../progress/titles';
import { title, titles, type Title } from '../search/brain/library';

const DAY = 24 * 60 * 60_000;
export const isReal = !!library;
const has = (one: Title | undefined): one is Title => !!one;
const watch = titles.filter((one) => one.medium === 'watch' && one.tall && one.year);
/** The real ones by id, or as many of the made-up ones. */
let next = 0;
const one = (list: string) => title(real?.picks[list]?.[0] ?? '');
const pick = (list: string, many: number) => { if (real) return (real.picks[list] ?? []).map(title).filter(has); next += 3; return Array.from({ length: Math.min(many, watch.length) }, (_, i) => watch[(i + next) % watch.length]!); };
export const all = watch;
export const wide = (one?: Title) => one?.large ?? one?.wide ?? one?.tall ?? undefined;
const unlike = (...lists: Title[][]) => lists.flat().filter((one, i, them) => them.findIndex(({ id }) => id === one.id) === i);

// People
const faces = import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const drawn = Object.values(faces);
const made = ['Ines Calder', 'Tomas Vale', 'Wren Okafor', 'Elias Noor', 'Ada Finch', 'Jonah Reyes', 'Mei Tanaka', 'Oskar Lind', 'Ida Brandt', 'Noah Quill', 'Lena Forde', 'Sam Iver', 'Priya Dane', 'Hugo Marsh'];
const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');
export type Someone = { name: string; art?: string; line?: string };
const someone = (name: string, i: number, line?: string): Someone => isReal ? { name, art: real?.faces[slug(name)], line } : { name: made[i % made.length]!, art: drawn[i % drawn.length], line };

export type Role = { title: Title; as: string; note?: string };
const believe = ['Marit Holm', 'The keeper', 'Ada', 'Captain Noor', 'Dr. Vale', 'The other sister', 'Ines', 'A voice on the radio', 'June Alder', 'Mrs. Quill', 'Wren', 'The harbour master'];
const roles: Role[] = real ? real.roles.flatMap(({ id, ...one }) => { const found = title(id); return found ? [{ title: found, ...one }] : []; }) : watch.slice(0, 12).map((one, i) => ({ title: one, as: believe[i]!, note: i === 2 ? 'Best actress, Harbour Festival' : undefined }));
const lead = roles[0]!.title;
export const person = {
  ...someone(real?.person.name ?? '', 0), roles, lead,
  does: 'Actor and producer', born: real ? real.person.born : 'Born 3 May 1981', from: real ? real.person.from : 'Harbour',
  story: real ? real.person.story : 'Began on the harbour stage and never quite left the sea. Most of what she makes has a lighthouse in it somewhere.',
  made: isReal ? pick('8', 5) : roles.slice(5, 9).map(({ title }) => title),
  with: (real?.with ?? made.slice(1, 9).map((name, i) => ({ name, ids: i < 6 ? ['', ''] : [''] })))
    .map(({ name, ids }, i) => ({ ...someone(name, i + 1, ids.length > 1 ? `${ids.length} together` : isReal ? title(ids[0]!)?.name : '1 together'), titles: isReal ? ids.map((id) => title(id)).filter(has) : [watch[i % watch.length]!, watch[(i + 4) % watch.length]!] })),
};
export const inLibrary = person.roles.filter(({ title }) => title.here);
/** Newest first. */
export const years = [...person.roles].sort((a, b) => (b.title.year ?? 0) - (a.title.year ?? 0));

/** On the page of a title: some of those in it. */
export const castOf = real ? real.castOf.map(({ name, as }, i) => ({ ...someone(name, i), as })) : made.slice(0, 7).map((name, i) => ({ name, as: believe[i]!, art: drawn[i] }));

// Everyone in one title
const CREW = ['Creator', 'Director', 'Writer', 'Composer', 'Producer'];
const everyoneOf = (id = '') => real?.cast[id]?.map(({ name, as, art }) => ({ name, as, art: art ?? undefined })) ?? [];
export const whole = isReal ? { title: one('one 39')!, all: everyoneOf(real?.cast_order[0]) } : { title: watch[0]!, all: [...made.map((name, i) => ({ name, as: believe[i % believe.length]!, art: drawn[i] })), { name: 'Ida Holm', as: 'Director', art: drawn[3] }, { name: 'Bo Lind', as: 'Writer', art: undefined }, { name: 'Kai Moor', as: 'Composer', art: drawn[5] }] };
export const cast = whole.all.filter(({ as }) => !CREW.includes(as)), crew = whole.all.filter(({ as }) => CREW.includes(as));
export const stars = isReal ? [...Object.keys(real?.faces ?? {}).map((id) => ({ name: id.split('-').map((word) => word[0]!.toUpperCase() + word.slice(1)).join(' '), art: real!.faces[id] })), ...everyoneOf(real?.cast_order[1]).filter(({ art }) => art), ...everyoneOf(real?.cast_order[2]).filter(({ art }) => art), ...everyoneOf(real?.cast_order[0]).filter(({ art }) => art)].map(({ name, art }): Someone => ({ name, art })) : made.map((name, i): Someone => ({ name, art: drawn[i] }));

// Networks and studios
export type House = { id: string; kind: 'Network' | 'Studio'; name: string; since: number; titles: Title[]; lead: Title; story: string };
const house = (at: number, id: string, kind: House['kind'], name: string, since: number, story: string, list: string, many: number): House => { const titles = pick(list, many), it = real?.houses[at]; return { id: it?.id ?? id, kind, name: it?.name ?? name, since: it?.since ?? since, story: it?.story ?? story, titles, lead: titles.find((one) => one.large) ?? titles[0]! }; };
export const houses = [
  house(0, 'network', 'Network', 'Tidewater', 1998, 'Late shows for people who live near water.', '1', 19),
  house(1, 'studio', 'Studio', 'Oak Street', 1995, 'Small films from one street.', '2', 23),
] as const;
export const decadesOf = (list: Title[]) => {
  const sorted = [...list].filter(({ year }) => year).sort((a, b) => b.year! - a.year!), by = new Map<number, Title[]>();
  for (const one of sorted) { const decade = Math.floor(one.year! / 10) * 10; by.set(decade, [...(by.get(decade) ?? []), one]); }
  return [...by].map(([decade, titles]) => ({ decade, titles }));
};
/** A week of evenings, days as the lines of a guide. */
const clock = (hour: number, minutes = 0) => hour * 60 + minutes;
const airs = (list: Title[], at: number, i: number, episode: string) => { const one = list[i % list.length]!; return { id: `${one.id} ${at} ${episode}`, name: one.name, line: episode, art: wide(one)!, at, minutes: 60 }; };
export const weekOf = ({ titles }: House) => [
  { name: 'Tonight', all: [airs(titles, clock(20), 0, 'Season 1, episode 8'), airs(titles, clock(21), 4, 'Season 2, episode 4'), airs(titles, clock(22), 3, 'Season 4, episode 1')] },
  { name: 'Monday', all: [airs(titles, clock(20, 30), 5, 'Season 3, episode 2'), airs(titles, clock(21, 30), 9, 'Season 3, episode 6')] },
  { name: 'Tuesday', all: [airs(titles, clock(21), 1, 'Season 2, episode 3'), airs(titles, clock(22), 7, 'Season 2, episode 5')] },
  { name: 'Wednesday', all: [airs(titles, clock(20), 6, 'Season 1, episode 2'), airs(titles, clock(22), 11, 'Season 4, episode 7')] },
];
export const says = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const arts = (list: Title[]) => list.map(({ tall }) => tall!).slice(0, 14);
export const wallOf = ({ titles }: House) => titles.map(({ tall }) => tall!);

// Discover
export const genres = (isReal ? ['Animation', 'Fantasy', 'Comedy', 'Drama', 'Adventure', 'Crime', 'Romance', 'Horror', 'Mystery'] : ['Drama', 'Mystery']).map((name) => ({ name, titles: watch.filter((one) => one.genres.some((genre) => genre.includes(name))) })).filter(({ titles }) => titles.length > 3).map(({ name, titles }) => ({ name, line: `${titles.length} titles`, arts: arts(titles), titles }));
export const moods = [
  { name: 'Rainy Sunday', ...from('9', 8) },
  { name: 'Loud and silly', ...from('10', 8) },
  { name: 'Lights off', ...from('11', 8) },
  { name: 'Far from home', ...from('12', 8) },
  { name: 'A good cry', ...from('13', 8) },
];
function from(list: string, many: number) { const titles = pick(list, many); return { titles, arts: arts(titles), line: `${titles.length * 6} titles` }; }
export const worlds = real ? real.worlds.map(({ name, list }) => ({ name, ...from(list, 3) })).map((one) => ({ ...one, line: `${one.titles.length * 5} titles`, arts: [wide(one.titles[0])!, ...one.titles.map(({ tall }) => tall!)] })) : [{ name: 'Tidewater', line: '12 titles', titles: watch.slice(0, 5), arts: [wide(watch[0])!, ...watch.slice(0, 5).map(({ tall }) => tall!)] }];
export const decades = [2020, 2010, 2000, 1990, 1980].map((decade, i) => ({ decade, titles: isReal ? watch.filter(({ year }) => year && Math.floor(year / 10) * 10 === decade).slice(0, 12) : watch.slice(i * 2, i * 2 + 8) })).filter(({ titles }) => titles.length > 2);
export const notHere = (isReal ? pick('14', 10) : watch).filter((one) => !one.here);
export const top = pick('15', 10);
export const front = (isReal ? pick('7', 10) : watch.filter(({ large }) => large)).filter(({ large }) => large);
export const because = (isReal && one('one 40')) || watch[1]!;
export const alikes = isReal ? pick('16', 9) : watch.slice(2, 10);
export const loved = pick('17', 8);

// More like one title
export const like = (isReal && one('one 41')) || watch[2]!;
export const likes = { all: isReal ? pick('18', 18) : watch.filter(({ id }) => id !== like.id), world: pick('19', 3), people: pick('20', 5), feeling: pick('21', 7),
  years: watch.filter((one) => one.id !== like.id && one.genres.some((genre) => genre === like.genres[0]) && Math.abs((one.year ?? 0) - (like.year ?? 0)) <= 3).slice(0, 12),
  away: watch.filter((one) => !one.here && one.genres.includes(like.genres[0]!)).slice(0, 12) };

/** What two titles share, in a few words. */
export const shares = (one: Title) => one.genres.filter((genre) => like.genres.includes(genre)).slice(0, 2).join(', ') || one.genres[0];
/** Who else it leads to: someone in it, and what they are in as well. */
export const shared = real ? real.shared.map(({ name, titles }) => ({ ...everyoneOf(real?.cast_order[2]).find((one) => one.name === name), ...(real?.faces[slug(name)] && { art: real.faces[slug(name)] }), name, titles: titles.flatMap(([id, as]) => { const found = title(id); return found ? [{ title: found, as }] : []; }) })).filter(({ titles }) => titles.length)
  : made.slice(0, 4).map((name, i) => ({ name, as: believe[i + 6]!, art: drawn[i], titles: watch.slice(i * 2, i * 2 + (i ? 1 : 2)).map((title, at) => ({ title, as: believe[i + at]! })) }));
export const maker = { name: real?.maker ?? 'Oak Street', titles: likes.world };
/** The same years, each with what came out in it. */
export const around = [...new Set(likes.years.map(({ year }) => year!))].sort().map((year) => ({ year, titles: likes.years.filter((one) => one.year === year) }));

// Profiles
const faceOf = ({ name, face }: (typeof home)[number]): Face => ({ name, art: face });
const [morgan, rowan, , june] = home.map(faceOf) as [Face, Face, Face, Face];
export { june, morgan, rowan };
const who: Friend = friends[0]!;
export const mira = { ...who, face: { name: who.name, art: who.art, status: { label: 'Open', tone: 'info' as const } } };
const seen = pick('22', 20);
/** Where someone is in what they watch. Every card reads it from here. */
const stars5 = (i: number) => [5, 5, 4.5, 5, 4, 5, 5, 4.5, 3, 4, 5, 2.5, 4, 5, 3, 2, 4, 3.5, 5, 1.5][i] ?? 4;
export const doing = isReal ? [
  ...seen.map((one, i) => ({ one, facts: { watched: true, rating: stars5(i), liked: i < 7 } })),
  ...pick('23', 1).map((one) => ({ one, at: 'Season 1, episode 6', facts: { left: 24 } })), ...pick('24', 1).map((one) => ({ one, at: 'Season 3, episode 2', facts: { left: 41 } })), ...pick('25', 1).map((one) => ({ one, at: 'Season 2, episode 5', facts: { left: 12 } })), ...pick('26', 1).map((one) => ({ one, at: 'Season 4, episode 1', facts: { left: 9 } })), ...pick('27', 1).map((one) => ({ one, facts: { left: 63 } })),
  ...pick('28', 3).map((one) => ({ one, at: 'Season 2, episode 1', facts: { queued: true } })), ...pick('29', 2).map((one) => ({ one, at: 'Season 1, episode 4', facts: { left: 30, paused: true } })), ...pick('30', 3).map((one) => ({ one, facts: { saved: true } })), ...pick('31', 3).map((one) => ({ one, at: 'Season 1, episode 2', facts: { hidden: true, left: 20 } })),
] : [];
for (const { one, at, facts } of doing as { one: Title; at?: string; facts: object }[]) { unseen[one.id] = { type: one.kind === 'show' ? 'series' : 'film', year: one.year ?? 2026, name: one.name, art: one.id, at, facts }; mine.set(one.id, facts); }
/** What the progress row takes. */
export const going = (isReal ? doing.map(({ one }) => one) : watch).filter((one, i, them) => them.indexOf(one) === i).map((one) => ({ id: one.id, name: one.name, wide: one.wide ?? one.tall!, tall: one.tall! }));
export const rated = [5, 4, 3, 2, 1].map((value, at) => { const list = isReal ? seen.filter((_, i) => Math.floor(stars5(i)) === value) : watch.slice(at, at + 5 - at); return { value, list, many: [41, 87, 52, 16, 5][at]! }; }).filter(({ list }) => list.length);
export const favourites = seen.slice(0, 8);
export const behind = isReal ? one('one 42')! : watch[4]!;
export const lists = [{ name: 'Winter evenings', ...from('32', 3), line: '14 titles' }, { name: 'With Rowan', ...from('33', 3), line: '6 titles' }, { name: 'Robots with feelings', ...from('34', 3), line: '9 titles' }, { name: 'Rewatch forever', ...from('35', 3), line: '11 titles' }];
const pic = (id: string, i: number) => wide(isReal ? one(id) : watch[i])!;
export const kept = [{ many: 12, name: 'Nights in a row', line: 'In November', art: pic('45', 1) }, { many: 6, name: 'Fridays at the movies', line: 'All through autumn', art: pic('46', 7) }, { many: 9, name: 'Weeks with June', line: `Always ${isReal ? one('GA')?.name : 'Saltglass'}`, art: pic('47', 0), faces: [morgan, june] }, { many: 31, name: 'New directors', line: 'Your widest year yet', art: pic('48', 3) }];
export const between = {
  both: pick('36', 7), theirs: pick('37', 7), yours: pick('38', 6),
  nights: pick('39', 4).map((one, i) => ({ one, day: ['Friday 18 December', 'Saturday 5 December', 'Sunday 22 November', 'Friday 30 October'][i]!, line: ['21:00', '20:15', '21:30', '19:45'][i]! })),
  kept: [{ many: 7, name: 'Fridays together', line: 'This autumn', art: pic('49', 1), faces: [morgan, mira.face] }, { many: 23, name: 'Movies you both finished', line: 'Since May', art: pic('50', 5), faces: [morgan, mira.face] }],
};
export const hers = { behind: isReal ? one('one 43')! : watch[3]!, favourites: unlike(between.both.slice(0, 2), between.theirs).slice(0, 8), kept: [{ many: 21, name: 'Nights in a row', line: 'In March', art: pic('51', 2) }, { many: 4, name: 'Whole seasons in a weekend', line: 'Since summer', art: pic('52', 6) }] };
/** Everyone, the nearest in taste first. */
export const near = [...friends].sort((a, b) => b.match - a.match);
/** When it was, for what is said about someone's day. */
export const ago = (days: number) => new Date(Date.now() - days * DAY);
