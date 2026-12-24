// Everything the bar can reach: titles, places, universes and people. No looks in here.
import real from 'virtual:library';
import { from } from '../../for-you/media';
import { hereOf, type Facts, type Made } from '../../card/badges';
import { friends } from '../../friends/who';
import { goingOf, unseen } from '../../progress/titles';
import type { Featured } from '../../../coastal';
import type { IconName } from '../../../coastal/elements/Icon.svelte';
import clip from '../../hero/clip.webm';
import { say } from '../../hero/said';

export type Medium = 'watch' | 'listen' | 'read' | 'play';
export type Title = {
  id: string; kind: string; medium: Medium; name: string; year?: number | null; by?: string | null; genres: string[];
  /** In the library, or only known. */
  here: boolean;
  minutes?: number | null;
  /** How far in you are, 0 to 1. */
  done?: number;
  tall: string | null; wide: string | null; large: string | null;
  /** For the hero. */
  story?: string | null; certificate?: string | null; logo?: string | null; tint?: string | null; trailer?: string;
  /** Why it is featured, in a few words. */
  why?: string;
};

/** A real library, made by prepare.py and kept outside the repo. Only `titles` has to be there. */
export type Library = {
  titles: Title[]; /** Chosen by whoever looks after the server, in their order. */ featured?: string[]; faces?: Partial<Record<Medium, string[]>>; counts?: Partial<Record<Medium, Partial<Record<PageName, string>>>>;
  /** What stands on the page of a title, by its id. See `title/library.ts`. */
  pages?: Record<string, unknown>;
  universes?: { name: string; match: string; lead?: string }[];
};

/** A film is 114 minutes and an episode has its own, so a series has none. */
const LONG = 114;
const base = { medium: 'watch' as const, genres: ['Drama', 'Mystery'], certificate: '12' };
const drawn = from(0), looks = (id: string) => { const { tall, wide } = drawn.find((title) => title.id === id)!; return { tall, wide, large: wide }; };
/** What everyone is in the middle of, as `progress/titles.ts` has it. */
const known = [...drawn.map(({ id, name }) => ({ id, name, art: id, away: false })), ...Object.entries(unseen).map(([id, { name, art, away }]) => ({ id, name, art, away }))].map(({ id, name, art, away }, i): Title => {
  const { type, year, facts } = goingOf({ id }), series = type === 'series';
  return { id, name, ...base, kind: series ? 'show' : 'movie', year, here: !away && hereOf(facts), minutes: series || facts.comes ? null : LONG, done: facts.left ? (series ? 0.4 : 1 - facts.left / LONG) : 0, ...looks(art), ...say(id), trailer: i % 3 ? undefined : clip };
});
/** Music, comics and games. They borrow a picture, and have a name of their own. */
const sorts: Record<Medium, string[]> = { watch: base.genres, listen: ['Folk'], read: ['Mystery'], play: ['Adventure'] };
const other = (kind: string, medium: Medium, ...all: [id: string, name: string, art: string, more?: Partial<Title>][]) => all.map(([id, name, art, more]): Title => ({ id, name, kind, medium, genres: sorts[medium], year: 2025, here: true, ...looks(art), ...more }));
const rest = [
  ...other('movie', 'watch', ['room-nine', 'Room Nine', 'glasshouse-nine', { year: null, minutes: null, certificate: null, genres: [], large: null }]),
  ...other('album', 'listen', ['slow-harbour', 'Slow Harbour', 'emberline', { by: 'June Alder' }], ['glass-weather', 'Glass Weather', 'low-sun', { by: 'The Low Tides' }], ['paper-lanterns', 'Paper Lanterns', 'paper-astronomers', { by: 'Harbour Choir' }], ['first-frost', 'First Frost', 'winterkeep', { by: 'Ada Finch' }]),
  ...other('comic', 'read', ['below-the-trees', 'Below the Trees', 'understory'], ['the-courier', 'The Courier', 'amber-route'], ['vacancy', 'Vacancy', 'parallax-motel']),
  ...other('game', 'play', ['signal-lost', 'Signal Lost', 'kestrel-station'], ['undertow', 'Undertow', 'hollow-tide'], ['keeper', 'Keeper', 'saltglass']),
];
/** The made-up ones, which are there beside a real library too. */
export const made: Title[] = [...known, ...rest];
export const titles: Title[] = real?.titles ?? made;
export const title = (id: string) => titles.find((item) => item.id === id);
export const wideOf = (item?: Title) => item?.large ?? item?.wide ?? item?.tall ?? '';
export const smallOf = (item?: Title) => item?.wide ?? item?.tall ?? '';
const kindNames: Record<string, string> = { show: 'Series', movie: 'Film', album: 'Album', artist: 'Artist', track: 'Song', comic: 'Comic', 'comic-series': 'Comics', game: 'Game', 'film-collection': 'Collection' };
export const about = (item: Title) => [item.by ?? kindNames[item.kind], item.year].filter(Boolean).join(', ');

const length = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
/** The bars burnt into the clip that stands in for trailers. In Coast this comes from the plugin on the server. */
export const film = { x: 0, y: 92, width: 1280, height: 536 };
/** A title as the hero takes it. `from` is where its trailer goes on, in seconds. */
export const heroOf = (item: Title, { note, from }: { note?: string; from?: number } = {}): Featured => ({
  id: item.id, name: item.name, logo: item.logo ?? undefined, art: item.large ?? undefined, tint: item.tint ?? undefined, story: item.story ?? undefined, note,
  path: item.medium === 'watch' ? undefined : item.by ?? undefined,
  facts: [kindNames[item.kind], item.year ? String(item.year) : '', item.minutes ? length(item.minutes) : '', item.certificate ?? '', ...item.genres].filter(Boolean),
  trailer: item.trailer ? { src: item.trailer, part: film, from } : undefined,
});
/** What its menu goes by. */
export const madeOf = ({ kind, medium }: Title): Made => (medium === 'listen' ? 'album' : medium === 'read' ? 'comic' : medium === 'play' ? 'game' : kind === 'show' ? 'series' : 'film');
/** Only what the library itself knows. */
export const factsOf = ({ done, minutes }: Title): Facts => ({ left: done && minutes ? Math.round(minutes * (1 - done)) : undefined });
export const featured = (real?.featured?.map(title).filter((item) => item !== undefined) ?? titles.filter((item) => item.why));

export type PageName = 'For You' | 'Library' | 'Discover' | 'Later' | 'Requests' | 'Upcoming';
export const iconOf: Record<Medium, IconName> = { watch: 'film', listen: 'headphones', read: 'book', play: 'gamepad' };
export const pageIcons: Record<PageName, IconName> = { 'For You': 'home', Library: 'library', Discover: 'discover', Later: 'bookmark', Requests: 'plus', Upcoming: 'calendar' };
const face = (medium: Medium) => real?.faces?.[medium]?.map(title).find(Boolean) ?? titles.find((item) => item.here && item.medium === medium);

export type World = { id: Medium | 'universes'; name: string; icon: IconName; art?: Title; pages: { name: string; note?: string; art?: Title }[] };
const pagesOf = (medium: Medium, ...names: PageName[]) => names.map((name) => ({ name, note: real ? real.counts?.[medium]?.[name] : name === 'Library' ? '48' : undefined }));
const universe = (name: string, match: RegExp, lead?: string) => {
  const inside = titles.filter((item) => item.here && match.test(item.name));
  return { name, inside, art: (lead && title(lead)) || inside.find((item) => item.large) || inside[0], note: inside.length ? String(inside.length) : undefined };
};
const found = (real?.universes ?? []).map(({ name, match, lead }) => universe(name, new RegExp(match, 'i'), lead)).filter((item) => item.inside.length);
export const universes = found.length ? found : [{ name: 'Saltglass', inside: titles.slice(0, 4), art: titles[0], note: '4' }, { name: 'Night Ferry', inside: titles.slice(4, 9), art: titles[1], note: '5' }];

export const worlds: World[] = [
  { id: 'watch', name: 'Watch', icon: iconOf.watch, art: face('watch'), pages: pagesOf('watch', 'For You', 'Library', 'Discover', 'Later', 'Requests', 'Upcoming') },
  { id: 'listen', name: 'Listen', icon: iconOf.listen, art: face('listen'), pages: pagesOf('listen', 'For You', 'Library', 'Discover', 'Later') },
  { id: 'read', name: 'Read', icon: iconOf.read, art: face('read'), pages: pagesOf('read', 'For You', 'Library', 'Discover', 'Later') },
  { id: 'play', name: 'Play', icon: iconOf.play, art: face('play'), pages: pagesOf('play', 'For You', 'Library', 'Discover') },
  { id: 'universes', name: 'Universes', icon: 'orbit', art: universes[0].art, pages: universes.map(({ name, note, art }) => ({ name, note, art })) },
];

const doings = { watch: 'Watching', read: 'Reading', play: 'Playing' };
/** The friends of the hub. `doing` is what you could join them in. */
export const people = friends.map(({ id, name, how, doing, seen }) => ({
  id, name, on: doing ? `${doings[doing.medium]} ${doing.name}` : seen ?? how[0]!.toUpperCase() + how.slice(1),
  doing: how === 'open' && doing?.medium === 'watch' ? made.find((item) => item.id === doing.id) : undefined,
}));

/** Where something can be looked up that is not here. Coast knows the exact page. The demo has no ids, so it asks for the name. */
const ask = encodeURIComponent;
const sources: Record<Medium, { name: string; find: (name: string, item?: Title) => string }> = {
  watch: { name: 'TMDB', find: (name, item) => `https://www.themoviedb.org/search${item ? (item.kind === 'show' ? '/tv' : '/movie') : ''}?query=${ask(name)}${item?.year ? `%20y%3A${item.year}` : ''}` },
  listen: { name: 'MusicBrainz', find: (name, item) => `https://musicbrainz.org/search?type=${item?.kind === 'artist' ? 'artist' : 'release_group'}&query=${ask(name)}` },
  read: { name: 'Comic Vine', find: (name) => `https://comicvine.gamespot.com/search/?q=${ask(name)}` },
  play: { name: 'IGDB', find: (name) => `https://www.igdb.com/search?q=${ask(name)}` },
};
export const sourceOf = (medium: Medium) => sources[medium];
