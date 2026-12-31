// Everyone in what someone can play: where that is, and what each group of them is called. No questions and no looks in here.
import type { CrowdAnswer, Crowded } from '#lib/screen-pages.js';
import { monthOf, type Lot } from './sentence';

/** `title`: only who is in that one. */
export const peoplePath = (title?: string) => `/library?${new URLSearchParams({ kind: 'people', ...(title && { in: title }) })}`;
export type Group = Omit<Lot, 'ids' | 'places'> & { /** Which one of all of them is the first in it. */ from: number; many: number };
export function groupsOf(groups: CrowdAnswer['groups'], order: Crowded['order'], now = new Date()): Group[] {
  let from = 0;
  return groups.map(({ key, many }) => {
    const [year, month] = key.split('-').map(Number), at = { from, many };
    from += many;
    if (order === 'last') return { ...at, ...(key ? monthOf(new Date(year!, month! - 1), now) : { key: 'never', mark: '–', says: 'Not seen yet', short: '–' }) };
    return { ...at, key, mark: key, short: key, says: order === 'most' ? (key === '1' ? 'Title' : 'Titles') : undefined };
  });
}
