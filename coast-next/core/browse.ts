// The pages to look round on, each as what the one page of rows is handed: For You, Discover, and all there is of one genre, one studio or network, or one person. No looks in here.
import * as pool from '../row-styles/pool';
import { heroOf, type Title } from '../search/brain/library';
import { inPart } from '../see-all/data';
import type { At, Core } from './core.svelte';
import { dateOf, outOn, say, titleOf, today } from './data';
import { isHere } from './here';
import { albumHero, bookHero, gameHero, runHero } from './heroes';
import { houseOf } from './houses';
import { lists } from './lists';
import { aboutTitle, madeBy, thing } from './items';
import { albumOf, bookOf, full, gameOf, going, runOf, type Kind } from './media';
import type { Plays } from './plays.svelte';
import { freshOf, type Card, type Spec } from './rows';
import type { Sheet } from './sheet';

const large = (title: Title) => ({ ...title, large: title.large ?? pool.wideOf(title) });
const row = (key: string, name: string, titles: Title[], more: Partial<Spec> = {}): Spec => ({ key, name, as: 'cards', cards: titles.map((title) => ({ title })), ...more });
const approved = (of: string, look: string, on: NonNullable<Spec['row']>['on']): Spec => ({ key: `${of} ${look}`, name: look, as: 'approved', row: { of, look, on } });
const progress: Spec = { key: 'progress', name: 'Progress', as: 'progress' };
/** What someone is in the middle of and what is new, in turn. */
const mixed = (own: Title[], fresh: Title[]) => (own.length < fresh.length ? [...own, ...fresh] : own.flatMap((one, i) => [one, ...fresh.slice(i, i + 1)]));

/** What you follow in the next weeks. A day stands before the first of its own. */
const follows = Array.from({ length: 21 }, (_, i) => outOn(today + i, '')).flat().slice(0, 18);
const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));

function forYou(core: Core, plays: Plays): Sheet {
  const first = titleOf('zootopia') ?? pool.one('zootopia', 3);
  return {
    ...features([first], core, plays, () => 'One for tonight'),
    rows: [
      progress, { key: 'places', name: 'Library', as: 'places' },
      { key: 'coming', name: 'Coming up', as: 'cards', href: '#guide', cards: follows.map(({ title, line, day }, i): Card => ({ title, line, ...(follows[i - 1]?.day !== day && { place: dateOf(day).getUTCDate(), when: near(day) }) })) },
      { key: 'reading', name: 'Reading', as: 'cards', cards: [...going.book.continue, ...going.comic.continue].map((work) => ({ work })) },
      { key: 'playing', name: 'Playing', as: 'cards', cards: going.game.continue.map((work) => ({ work })) },
      approved('numbers', 'lengths', 'later'), approved('cutout', 'season', 'upcoming'), approved('cutout', 'before', 'later'), approved('tickets', 'planned', 'upcoming'),
      ...lists.map(({ name, titles }, i) => row(`list ${name}`, name, titles, { list: true, ...(i ? { end: `${titles.length} titles` } : { adds: 'New list' }) })),
    ],
    more: { kind: '', focus: 'yours' },
  };
}

/** Titles that take turns at the top. Each is played, kept and liked right there, and opened with one more. */
const features = (titles: Title[], core: Core, plays: Plays, say?: (title: Title) => string | undefined): Pick<Sheet, 'top' | 'about' | 'acts'> => ({
  top: titles.map((title) => heroOf(large(title), { note: say?.(title) })), about: (id) => aboutTitle(titleOf(id)!),
  acts: (id) => ({ main: [{ icon: 'play', label: inPart('continue').some(({ title }) => title.id === id) ? 'Resume' : 'Play', onclick: () => plays.watch(titleOf(id)!) }], more: [{ icon: 'info', label: 'Learn more', onclick: () => core.open(id) }] }),
});

function discover(core: Core, plays: Plays): Sheet {
  const kind = core.kindNow || 'movie';
  if (kind === 'movie' || kind === 'show') {
    const going = inPart('continue', kind).slice(0, 2);
    return {
      ...features(mixed(going.map(({ title }) => title), freshOf(kind).slice(0, 2)), core, plays, ({ id }) => { const one = going.find(({ title }) => title.id === id); return one && `${one.left} minutes left`; }), more: { kind },
      rows: [progress, ...(kind === 'movie' ? [approved('numbers', 'top', 'for-you'), approved('networks', 'studios', 'for-you')] : [approved('networks', 'networks', 'for-you')])],
    };
  }
  const of = kind as Kind, top = of === 'album' ? full.filter(({ id }) => isHere('album', id)).slice(0, 4).map(albumHero) : going[of].continue.slice(0, 4).map(({ id }) => (of === 'book' ? bookHero(bookOf(id)) : of === 'comic' ? runHero(runOf(id)) : gameHero(gameOf(id))));
  return {
    top, more: { kind }, about: (id) => thing(of, id, top.find((one) => one.id === id)!.name), rows: of === 'album' ? [] : [progress],
    acts: (id) => {
      const about = { icon: 'info' as const, label: 'Learn more', onclick: () => core.openWork(of, id) };
      if (of === 'album') return { main: [{ icon: 'play', label: 'Play', onclick: () => plays.hear(albumOf(id)) }], more: [about] };
      if (of === 'game') return { main: [{ icon: 'gamepad', label: 'Play on Steam', onclick: () => {} }], more: [about] };
      return { main: [{ icon: 'book', label: 'Read on', onclick: () => core.openWork(of, id) }], more: [...(of === 'book' ? [{ icon: 'headphones' as const, label: 'Listen on', onclick: () => plays.listen(bookOf(id), 0, true) }] : []), about] };
    },
  };
}

/** by hand: how many of a genre take turns at the top, as on Discover */
const TURNS = 4;
function genre(core: Core, plays: Plays, name = 'Fantasy'): Sheet {
  const all = pool.ofGenre(name, 0, 60).filter(({ kind }) => !core.kindNow || kind === core.kindNow), shows = all.filter(({ kind }) => kind === 'show').slice(0, 12);
  const wide = all.filter(({ wide }) => wide), first = wide.slice(0, TURNS), worth = wide.slice(TURNS, TURNS + 5), rest = all.filter((one) => !first.includes(one) && !worth.includes(one)).slice(0, 12);
  return { ...features(first, core, plays), rows: [
    ...(worth.length > 1 ? [row('worth', 'Worth a look', worth, { as: 'large' })] : []), ...(rest.length ? [row('new', 'New to you', rest)] : []),
    ...(shows.length ? [{ ...row('shows', 'Shows', []), cards: shows.map((title) => ({ title, line: String(title.year ?? '') })) }] : []),
  ] };
}

function studio(plays: Plays, id?: string): Sheet {
  const house = houseOf(id), { name, kind, titles } = house, about = house.told ? pool.houses.find((one) => one.name === name) : undefined, on = kind === 'Network' ? 'network' : 'studio', { note, ...can } = madeBy(name, name, titles, { plays });
  return {
    ...can, top: [{ id: name, name, wall: (about ? pool.pick(about.ids, 18) : titles).map(pool.tallOf), facts: [kind, ...(about ? [`Since ${about.since}`] : [])], story: about?.story, note }],
    rows: house.told ? [approved('large', 'newest', on), approved('numbers', 'top', on), approved('numbers', 'decades', on)]
      : [row('newest', 'Newest', titles.filter(({ wide }) => wide).toSorted((one, other) => (other.year ?? 0) - (one.year ?? 0)).slice(0, 5), { as: 'large' }), row('all', kind === 'Network' ? 'Shows' : 'Movies', titles)],
  };
}

function person(plays: Plays): Sheet {
  const { name, face, born, from, story } = pool.person, titles = pool.pick(pool.roles.map(({ id }) => id), 60), { note, ...can } = madeBy('person', name, titles, { plays });
  return { ...can, top: [{ id: 'person', name, face: { name, art: face }, wall: titles.slice(0, 18).map(pool.tallOf), facts: [born, from], story, note }], rows: [approved('cards', 'line', 'person'), approved('numbers', 'decades', 'person')] };
}

/** The page there is to look round on, if it is one of those. */
export const browseOf = ({ page, id }: At, core: Core, plays: Plays): Sheet | undefined => (page === 'for-you' ? forYou(core, plays) : page === 'discover' ? discover(core, plays) : page === 'genre' ? genre(core, plays, id) : page === 'studio' ? studio(plays, id) : page === 'person' ? person(plays) : undefined);
