// The networks and studios, and what each has. Only one of either comes with its own titles, the others get some that stand in. No looks in here.
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';
import { isHere } from './here';

export type House = { name: string; kind: 'Network' | 'Studio'; /** It has a story and rows of its own. */ told: boolean; titles: Title[] };
/** by hand: as many as stand on the wall of its card on Discover, and some more */
const SKIP = 7, MANY = 14;
const made = (kind: House['kind'], at: number, others: string[], from: Title[]): House[] => { const first = pool.houses[at]!; return [{ name: first.name, kind, told: true, titles: pool.pick(first.ids, 60) }, ...others.map((name, i): House => ({ name, kind, told: false, titles: from.slice((i + 1) * SKIP, (i + 1) * SKIP + MANY) }))]; };
export const networks = made('Network', 0, ['Netflix', 'Prime Video', 'Disney+', 'Apple TV', 'AMC', 'Hulu', 'FX'], pool.shows), studios = made('Studio', 1, ['Walt Disney Pictures', 'Warner Bros.', 'Marvel Studios', 'A24'], pool.movies);
/** The first studio, where nobody said which. The first network goes by the name its card has too. */
export const houseOf = (name?: string): House => [...networks, ...studios].find((one) => one.name === name) ?? (name === 'HBO' ? networks[0]! : studios[0]!);
export const hereIn = ({ titles }: House) => titles.filter(({ id }) => isHere('screen', id));
