// Every place the library has: its types, and each genre, studio and network. Search finds them, and For You has a row of them. No looks in here.
import type { IconName } from '../../coastal';
import * as pool from '../row-styles/pool';
import { hereIn, networks, studios, type House } from './houses';
import { isHere } from './here';
import { all as everything, genres, parts, type Type } from './library';
import { works, type Kind } from './media';

/** One place to go. Wherever it stands it has the same picture. */
export type Line = { value: string; label: string; icon: IconName; /** How many of it are in the library. */ many?: number; art?: string };
export type List = 'genres' | 'studios' | 'networks';
/** One genre, studio or network, or person, by its name. */
type One = `${'genre' | 'studio' | 'person'}:${string}`;
/** What the search can be inside of: one of the lists, what there is of a type, or of one genre, studio or person. All of them hold other things, a title doesn't. */
export type Inside = List | Exclude<Type, ''> | One;
/** by hand: as many as a wall of them takes */
const WALL = 6;
export const isKind = (value: string): value is Kind => value in works;
const hereOf = (value: Type): { art: string; wide?: string }[] => (isKind(value) ? works[value].filter(({ id }) => isHere(value, id)) : pool.screen.filter(({ id, kind }) => kind === value && isHere('screen', id)).map((one) => ({ art: pool.tallOf(one), wide: one.wide ?? undefined })));
export const types: (Line & { value: Exclude<Type, ''>; /** Posters or covers. */ arts: string[] })[] = parts.map(({ value, label, icon }) => { const all = hereOf(value); return { value: value as Exclude<Type, ''>, label, icon, many: all.length, art: isKind(value) ? all[0]?.wide ?? all[0]?.art : all.find(({ wide }) => wide)?.wide, arts: all.slice(0, WALL).map(({ art }) => art) }; });
/** The largest first. */
const kinds: Line[] = genres.map((name, at) => ({ value: name, label: name, icon: 'layers' as const, many: everything.filter(({ genres }) => genres.includes(at)).length, art: pool.screen.find((one) => one.wide && one.genres[0] === name)?.wide ?? undefined })).filter(({ many }) => many > 2).sort((one, other) => other.many - one.many);
const madeBy = (all: House[], icon: IconName): Line[] => all.map((one) => ({ value: one.name, label: one.name, icon, many: hereIn(one).length, art: hereIn(one).find(({ wide }) => wide)?.wide ?? undefined }));
/** One poster from each, and nothing twice. */
const oneOfEach = (all: string[][]) => { const had: string[] = []; for (const arts of all) { const next = arts.find((art) => !had.includes(art)); if (next) had.push(next); } return had.slice(0, WALL); };
/** Of a few houses, so it takes more than one of each. */
const ofHouses = (all: House[]) => oneOfEach([...all, ...all].map((one) => hereIn(one).map(pool.tallOf)));
export const lists: Record<List, { label: string; icon: IconName; page: 'genre' | 'studio'; all: Line[]; arts: string[] }> = {
  genres: { label: 'Genres', icon: 'layers', page: 'genre', all: kinds, arts: oneOfEach(kinds.map(({ value }) => pool.screen.filter((one) => one.genres[0] === value && isHere('screen', one.id)).map(pool.tallOf))) },
  studios: { label: 'Studios', icon: 'film', page: 'studio', all: madeBy(studios, 'film'), arts: ofHouses(studios) },
  networks: { label: 'Networks', icon: 'globe', page: 'studio', all: madeBy(networks, 'globe'), arts: ofHouses(networks) },
};
export const names = Object.keys(lists) as List[];
export const oneOf = (inside: Inside) => { const [what, ...name] = inside.split(':'); return name.length ? { what: what as 'genre' | 'studio' | 'person', name: name.join(':') } : undefined; };
export const isList = (inside: Inside): inside is List => inside in lists;
