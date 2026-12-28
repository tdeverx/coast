// The pages to look round on, each as what the one page of rows is handed: For You, Discover, and all there is of one genre, one studio or network, or one person. No looks in here.
import type { Featured } from '../../coastal';
import * as pool from '../row-styles/pool';
import { heroOf, type Title } from '../search/brain/library';
import { inPart } from '../see-all/data';
import type { At, Core } from './core.svelte';
import { dateOf, outOn, say, titleOf, today } from './data';
import { isHere } from './here';
import { bookHero, gameHero, runHero } from './heroes';
import { houseOf } from './houses';
import { lists } from './lists';
import { bookOf, gameOf, going, runOf, type Kind } from './media';
import type { Plays } from './plays.svelte';
import { freshOf, type Card, type Spec } from './rows';
import type { Sheet } from './sheet';
import { upcoming } from './upcoming';

const large = (title: Title) => ({ ...title, large: title.large ?? pool.wideOf(title) });
const row = (key: string, name: string, titles: Title[], more: Partial<Spec> = {}): Spec => ({ key, name, as: 'cards', cards: titles.map((title) => ({ title })), ...more });
const approved = (of: string, look: string, on: NonNullable<Spec['row']>['on']): Spec => ({ key: `${of} ${look}`, name: look, as: 'approved', row: { of, look, on } });
const progress: Spec = { key: 'progress', name: 'Progress', as: 'progress' };
/** What someone is in the middle of and what is new, in turn. */
const mixed = (own: Featured[], fresh: Featured[]) => (own.length < fresh.length ? [...own, ...fresh] : own.flatMap((one, i) => [one, ...fresh.slice(i, i + 1)]));

/** What you follow in the next weeks. A day stands before the first of its own. */
const follows = Array.from({ length: 21 }, (_, i) => outOn(today + i, '')).flat().slice(0, 18);
const near = (day: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : say(day, day < today + 7 ? { weekday: 'long' } : { month: 'long' }));

function forYou(core: Core, plays: Plays): Sheet {
  const first = titleOf('zootopia') ?? pool.one('zootopia', 3);
  return {
    top: [heroOf(large(first), { note: 'One for tonight' })], acts: () => ({ main: [{ icon: 'play', label: 'Play', onclick: () => plays.watch(first) }] }),
    rows: [
      progress, { key: 'places', name: 'Library', as: 'places' },
      { key: 'coming', name: 'Coming up', as: 'cards', href: `#guide-${core.take}`, cards: follows.map(({ title, line, day }, i): Card => ({ title, line, ...(follows[i - 1]?.day !== day && { place: dateOf(day).getUTCDate(), when: near(day) }) })) },
      { key: 'reading', name: 'Reading', as: 'cards', cards: [...going.book.continue, ...going.comic.continue].map((work) => ({ work })) },
      { key: 'playing', name: 'Playing', as: 'cards', cards: going.game.continue.map((work) => ({ work })) },
      approved('numbers', 'lengths', 'later'), approved('cutout', 'season', 'upcoming'), approved('cutout', 'before', 'later'), approved('tickets', 'planned', 'upcoming'),
      ...lists.map(({ name, titles }, i) => row(`list ${name}`, name, titles, { list: true, ...(i ? { end: `${titles.length} titles` } : { adds: 'New list' }) })),
    ],
    more: { kind: '', focus: 'yours' },
  };
}

function discover(core: Core, plays: Plays): Sheet {
  const kind = core.kindNow || 'movie', watched = kind === 'movie' || kind === 'show', open = (id: string) => (watched ? core.open(id) : core.openWork(kind as Kind, id));
  const top = watched ? mixed(inPart('continue', kind).slice(0, 2).map(({ title, left }) => heroOf(large(title), { note: `${left} minutes left` })), freshOf(kind).slice(0, 2).map((title) => heroOf(large(title))))
    : kind === 'album' ? [] : going[kind].continue.slice(0, 4).map(({ id }) => (kind === 'book' ? bookHero(bookOf(id)) : kind === 'comic' ? runHero(runOf(id)) : gameHero(gameOf(id))));
  return {
    top, more: { kind },
    acts: (id) => {
      const about = { icon: 'info' as const, label: 'Learn more', onclick: () => open(id) };
      if (watched) return isHere('screen', id) ? { main: [{ icon: 'play', label: 'Resume', onclick: () => plays.watch(titleOf(id)!) }], more: [about] } : { main: [about] };
      if (kind === 'game') return { main: [{ icon: 'gamepad', label: 'Play on Steam', onclick: () => {} }], more: [about] };
      return { main: [{ icon: 'book', label: 'Read on', onclick: () => open(id) }], more: [...(kind === 'book' ? [{ icon: 'headphones' as const, label: 'Listen on', onclick: () => plays.listen(bookOf(id), 0, true) }] : []), about] };
    },
    rows: [...(kind === 'album' ? [] : [progress]), ...(kind === 'movie' ? [approved('numbers', 'top', 'for-you'), approved('networks', 'studios', 'for-you')] : kind === 'show' ? [approved('networks', 'networks', 'for-you')] : [])],
  };
}

function genre(core: Core, name = 'Fantasy'): Sheet {
  const all = pool.ofGenre(name, 0, 60).filter(({ kind }) => !core.kindNow || kind === core.kindNow), shows = all.filter(({ kind }) => kind === 'show').slice(0, 12);
  return { rows: [
    row('worth', 'Worth a look', all.filter(({ wide }) => wide).slice(0, 5), { as: 'large' }), row('new', 'New to you', all.slice(5, 17)),
    { ...row('shows', 'Shows', []), cards: shows.map((title) => ({ title, line: String(title.year ?? '') })) },
  ] };
}

function studio(id?: string): Sheet {
  const house = houseOf(id), { name, kind, titles } = house, about = house.told ? pool.houses.find((one) => one.name === name) : undefined, on = kind === 'Network' ? 'network' : 'studio';
  return {
    top: [{ id: name, name, wall: (about ? pool.pick(about.ids, 18) : titles).map(pool.tallOf), facts: [kind, ...(about ? [`Since ${about.since}`] : [])], story: about?.story }],
    rows: house.told ? [approved('large', 'newest', on), approved('numbers', 'top', on), approved('numbers', 'decades', on)]
      : [row('newest', 'Newest', titles.filter(({ wide }) => wide).toSorted((one, other) => (other.year ?? 0) - (one.year ?? 0)).slice(0, 5), { as: 'large' }), row('all', kind === 'Network' ? 'Shows' : 'Movies', titles)],
  };
}

const person = (): Sheet => ({
  top: [{ id: 'person', name: pool.person.name, face: { name: pool.person.name, art: pool.person.face }, wall: pool.pick(pool.roles.map(({ id }) => id), 18).map(pool.tallOf), facts: [pool.person.born, pool.person.from], story: pool.person.story }],
  rows: [approved('cards', 'line', 'person'), approved('numbers', 'decades', 'person')],
});

/** The page there is to look round on, if it is one of those. */
export const browseOf = ({ page, id }: At, core: Core, plays: Plays): Sheet | undefined => (page === 'for-you' ? forYou(core, plays) : page === 'guide' ? upcoming(id, core, plays) : page === 'discover' ? discover(core, plays) : page === 'genre' ? genre(core, id) : page === 'studio' ? studio(id) : page === 'person' ? person() : undefined);
