// Which titles have a page to try, and what is on it. The made-up ones are always there. A real library brings its own, kept outside the repo.
import real from 'virtual:library';
import type { Face, NoteContent } from '../../coastal';
import type { Facts } from '../card/badges';
import { from } from '../for-you/media';
import clip from '../hero/clip.webm';
import { people } from '../hub/people';
import { goingOf } from '../progress/titles';
import { factsOf, film, made, titles, type Title } from '../search/brain/library';
import type { At } from '../search/brain/bar.svelte';
import type { Episode, Season, TitlePageOf } from './pages';

const DAY = 24 * 60 * 60_000, ago = (days: number) => new Date(Date.now() - days * DAY);
const drawn = from(0), art = (i: number) => drawn[i % drawn.length]!.wide;
const face = (id: string): Face => { const one = people.find((person) => person.id === id)!; return { name: one.name, art: one.face! }; };
const [rowan, june, sol, pip] = ['rowan', 'june', 'sol', 'pip'].map(face) as [Face, Face, Face, Face];
const none = () => {};
/** Friends are made up on every page, the real ones too. */
const watching = (one: string, at: string, picture?: string): NoteContent[] => [
  { id: 'june', title: 'June is watching now', line: one, faces: [june], art: picture, actions: [{ text: 'Join', tone: 'success', run: none }] },
  { id: 'rowan', title: 'Rowan', line: at, faces: [rowan], open: none },
  { id: 'sol', title: 'Sol', line: 'Seen all of it, 5 stars', faces: [sol], open: none },
];
const seen = (): NoteContent[] => [
  { id: 'rowan', title: 'Rowan gave it 4.5', line: 'In November', faces: [rowan], open: none },
  { id: 'june', title: 'June gave it 4', line: 'Last week, for the second time', faces: [june], open: none },
  { id: 'pip', title: 'Pip wants to see it', line: 'Watch it together?', faces: [pip], actions: [{ text: 'Invite', tone: 'success', run: none }] },
];
const scores = [{ from: 'TMDB', value: '7.8' }, { from: 'Trakt', value: '81%' }];
const reviews = [
  { by: 'halfpast', says: 'It takes its time, and then it takes yours. I have not looked at the sea the same way since.', value: 4.5 },
  { by: 'Ines K.', says: 'Beautiful to look at, a little pleased with itself. The last half hour makes up for it.', value: 3.5 },
  { by: 'orchardist', says: 'Watched it twice in one weekend. The second time I noticed the clock.', value: 5 },
];
const about: TitlePageOf['about'] = [
  { icon: 'calendar', label: 'Released', value: '14 March 2025' }, { icon: 'globe', label: 'Language', value: 'English, Dutch' },
  { icon: 'film', label: 'Studio', value: 'Harbour Light' }, { icon: 'hd', label: 'Your copy', value: '4K, HDR' }, { icon: 'subtitles', label: 'Subtitles', value: 'English, Dutch' },
];

const stories = [
  'A letter arrives eleven years late, addressed to somebody who has not been born yet.', 'The power goes out along the whole coast except in one house.', 'Two people remember the same evening differently, and only one of them was there.',
  'The night train makes a stop that is not on any map.', 'Somebody has been answering the radio, and it is not the crew.', 'The archive floods. What floats up was never written down.', 'An old friend asks for a small favour.', 'Everyone gets off, one way or another.',
];
const names = ['The Late Post', 'One Lit Window', 'What We Both Saw', 'Unlisted Stop', 'Dead Air', 'High Water', 'A Small Favour', 'Everyone Off'];
const season = (number: number, count: number, facts: (at: number) => Facts, last = 400, of = 'kestrel-station'): Season => ({
  id: `season-${number}`, name: `Season ${number}`,
  episodes: Array.from({ length: count }, (_, i): Episode => ({
    id: `${of}-s${number}e${i + 1}`, name: names[(i + number * 3) % names.length]!, art: art(i * 5 + number * 3), out: ago(last - 7 * i), minutes: 44 + ((i * 7) % 15), story: stories[(i + number * 3) % stories.length], facts: facts(i),
  })),
});
const known: Facts = { watched: true };
const cast = (...rows: [name: string, as: string, face?: string][]) => rows.map(([name, as, id]) => ({ name, as, art: id && face(id).art }));
const crew = cast(['Ida Brandt', 'Director', 'june'], ['Tomas Vale', 'The keeper', 'rowan'], ['Wren Okafor', 'Marit', 'pip'], ['Elias Noor', 'The captain', 'sol'], ['Ada Finch', 'Dr. Holm', 'morgan'], ['Jonah Reyes', 'The boy'], ['Mei Tanaka', 'Voice on the radio'], ['Oskar Lind', 'Harbour master']);
const clips = (i: number) => [{ id: 'trailer', name: 'Trailer', art: art(i), src: clip, part: film }, { id: 'teaser', name: 'Teaser', art: art(i + 4), src: clip, part: film }, { id: 'making', name: 'Behind the scenes', art: art(i + 7), src: clip, part: film }];

/** A made-up one, as the search has it too. */
const one = (id: string, more: Partial<Title> = {}): Title => ({ ...made.find((title) => title.id === id)!, ...more });
const tide = one('hollow-tide', { story: 'Once a year the sea goes out further than it should. This year somebody walks after it.' }), ferry = one('night-ferry', { trailer: clip }), ember = one('last-ember');
const crossings = { name: 'The crossings', titles: [tide, ferry, ember] };
const like = drawn.slice(4).map(({ id }) => one(id));
/** Where you are in it, as every other page has it. Of a series that is about its episodes, and those say it themselves. */
const yours = (id: string): Facts => { const { type, facts } = goingOf({ id }); return type === 'series' ? { ...facts, left: undefined } : facts; };
/** The episodes of a season, seen up to the one you are at. */
const upTo = (id: string, number: number) => {
  const { at = '', facts } = goingOf({ id }), [, season = 0, episode = 0] = /^Season (\d+), episode (\d+)$/.exec(at)?.map(Number) ?? [];
  return (i: number): Facts => (facts.watched || number < season || (number === season && i + 1 < episode) ? known : number === season && i + 1 === episode ? { left: facts.left } : {});
};
const seasonsOf = (id: string) => Number(/^Season (\d+)/.exec(goingOf({ id }).at ?? '')?.[1] ?? 1);

type Case = { name: string; title: Title; page: TitlePageOf };
const makeBelieve: Case[] = [
  { name: 'Film', title: ferry, page: { facts: yours('night-ferry'), people: crew, friends: seen(), clips: clips(1), set: crossings, scores, reviews, about } },
  { name: 'Series', title: one('kestrel-station', { story: 'The last crew of a weather station keeps sending reports. Somebody has begun to answer.' }), page: {
    facts: yours('kestrel-station'), people: crew, clips: clips(5), scores, reviews, about,
    seasons: [season(1, 8, (i) => ({ ...known, rating: [4, undefined, 5][i % 3] }), 900), season(2, 8, upTo('kestrel-station', 2), 500), season(3, 6, (i) => (i > 3 ? { comes: new Date(Date.now() + (i - 3) * 7 * DAY) } : {}), 23)],
    friends: watching('Season 3, episode 2', 'On season 2, episode 6', art(8)),
  } },
  { name: 'Seen', title: tide, page: { facts: yours('hollow-tide'), people: crew, friends: seen(), clips: clips(10), set: crossings, scores, reviews, about } },
  { name: 'To request', title: one('first-snow'), page: { facts: yours('first-snow'), people: crew, friends: seen().slice(0, 2), clips: clips(11), scores, reviews, about: about.slice(0, 3) } },
  { name: 'Still to come', title: ember, page: { facts: yours('last-ember'), people: crew.slice(0, 5), clips: clips(7).slice(0, 2), set: crossings, about: about.slice(1, 3) } },
  { name: 'Bare', title: one('room-nine'), page: {} },
];

/** What a real library knows about a title, as `search/prepare.py` packs it. */
export type RealPage = { clips?: { id: string; name: string }[]; about?: TitlePageOf['about']; people?: TitlePageOf['people']; seasons?: { name: string; episodes: { name: string; art?: string; out?: string }[] }[]; set?: { name: string; ids: string[] } };
const find = (id: string) => titles.find((title) => title.id === id);
const realCase = (id: string, { clips = [], seasons, set, ...page }: RealPage): Case | undefined => {
  const title = find(id);
  if (!title) return;
  // Where someone is in it, their stars and their friends are made up.
  const parts = seasons?.map(({ name, episodes }, s): Season => ({ id: `${id}-${s + 1}`, name, episodes: episodes.map((one, i) => ({
    id: `${id}-${s + 1}-${i + 1}`, name: one.name, art: one.art, out: one.out ? new Date(one.out) : undefined, facts: i < 2 ? { watched: true, rating: i ? undefined : 4 } : i === 2 ? { left: 24 } : {},
  })) }));
  return { name: title.name, title, page: {
    ...page, seasons: parts, facts: { left: title.done && title.minutes ? Math.round(title.minutes * (1 - title.done)) : undefined },
    friends: parts ? watching('Season 1, episode 6', 'On episode 4', parts[0]!.episodes[5]?.art) : seen(),
    clips: clips.map((one, i) => ({ ...one, art: (i ? title.wide : title.large) ?? undefined, src: title.trailer ?? clip, part: film })),
    set: set && { name: set.name, titles: set.ids.map(find).filter((one) => !!one) },
  } };
};
export const cases: Case[] = [...Object.entries((real?.pages ?? {}) as Record<string, RealPage>).map(([id, page]) => realCase(id, page)).filter((one) => !!one), ...makeBelieve];
/** Without a real library every made-up title has a page: a series where the library says so, or else a film. */
const others = made.filter(({ id, medium }) => medium === 'watch' && !cases.some(({ title }) => title.id === id)).map((title, i): Case => {
  const { id } = title, many = seasonsOf(id);
  return { name: id, title, page: {
    facts: yours(id), people: crew, friends: seen(), clips: clips(i + 2), scores, reviews, about,
    seasons: title.kind === 'show' && !goingOf(title).facts.comes ? Array.from({ length: many }, (_, s) => season(s + 1, 8, upTo(id, s + 1), 120 + 365 * (many - s - 1), id)) : undefined,
  } };
});
/** What is known about it, the same wherever it stands. */
export const factsAt = (title: Title): Facts => (title.medium === 'watch' && pageOf(title.id)?.page.facts) || factsOf(title);
export const pageOf = (id: string) => [...cases, ...others].find((one) => one.title.id === id);
/** Where the page of a title is. Music has none of its own yet, and stands in its place in Listen. */
export const placeOf = (id: string): At | undefined => {
  const title = pageOf(id)?.title ?? find(id);
  return title && { world: title.medium, page: title.name, title: id };
};
/** Of the same kind and with a genre in common, the most first. */
export const alike = (title: Title): Title[] => {
  if (makeBelieve.some((one) => one.title === title) || !real) return like.filter(({ id }) => id !== title.id);
  const shared = (one: Title) => one.genres.filter((genre) => title.genres.includes(genre)).length + Number(one.kind === title.kind);
  return titles.filter((one) => one.medium === title.medium && one.id !== title.id && one.tall && shared(one) > 1).sort((a, b) => shared(b) - shared(a)).slice(0, 16);
};
