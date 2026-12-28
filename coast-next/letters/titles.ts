// A long made-up library. No title is real, and nothing begins with Q, X or Z, so there are letters with nothing under them.
import { byName } from '../../src/lib/screen-pages';
import type { Shelved } from '../../src/next/library/sentence';
import { from } from '../for-you/media';

const first = ['Amber', 'Autumn', 'Ashen', 'Black', 'Broken', 'Bright', 'Borrowed', 'Cold', 'Crimson', 'Copper', 'Distant', 'Dusty', 'Electric', 'Empty', 'Fallen', 'Final', 'Foreign', 'Golden', 'Gentle', 'Hidden', 'Hollow', 'Iron', 'Idle', 'Jagged', 'Kindred', 'Last', 'Little', 'Lost', 'Midnight', 'Missing', 'Northern', 'Narrow', 'Open', 'Orphan', 'Paper', 'Pale', 'Quiet', 'Restless', 'Red', 'Second', 'Silent', 'Salt', 'Silver', 'Southern', 'Tender', 'Twelfth', 'Uneasy', 'Velvet', 'Winter', 'Wild', 'White', 'Yellow'].filter((word) => !word.startsWith('Q'));
const second = ['Harbour', 'Orchard', 'Signal', 'Station', 'Letters', 'Summer', 'Kingdom', 'Witness', 'Garden', 'Motel', 'River', 'Parade', 'Machine', 'Country', 'Lights', 'Hours', 'Divide', 'Company', 'Mercy', 'Atlas', 'Season', 'Promise', 'Shore', 'Engine'];
const art = from(0);
/** The same number each time for the same place, so the page never looks different. */
const some = (seed: number, most: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return Math.floor((x - Math.floor(x)) * most); };
/** by hand: how much is made up, and how far back */
const started = Date.UTC(2026, 11, 20), day = 86_400_000;
export const titles: Shelved[] = [
  ...['12 Harbours', '9 Lives of Ada', '1974'].map((name) => ({ name })),
  ...first.flatMap((a) => second.map((b) => ({ name: some(a.length * 31 + b.length * 7 + a.charCodeAt(1), 3) ? `${a} ${b}` : `The ${a} ${b}` }))),
].map(({ name }, i): Shelved => ({
  id: String(i), name, genres: [], seen: some(i + 5, 3) as 0 | 1 | 2, year: 2026 - Math.floor(some(i, 80) ** 2 / 80), minutes: 75 + some(i + 9, 100),
  added: new Date(started - Math.floor(some(i + 3, 1000) ** 2 / 1000) * 1.4 * day).toISOString(), stars: some(i + 1, 3) ? undefined : 1 + some(i + 2, 5),
})).sort(byName);
export const artOf = (id: string) => art[Number(id) % art.length]!;
