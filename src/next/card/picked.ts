// What of a card can be picked together with others. Nothing is sent from here.
import { isMediaGroup } from '#lib/media/actions.js';
import type { Shown } from '../titles';

/** No more than this at once, as the server has it. */
export const MOST = 60;
/** What of a title can be picked: its id in Coast, and how its watching is kept if it is watched at all. */
export type Target = { id: string; card: string; tracking?: 'tracking' | 'tracking/bulk' };
export function targetOf({ id, item, thing }: Pick<Shown, 'id' | 'item' | 'thing'>): Target | undefined {
  if (item) return { id: item.id, card: id, tracking: isMediaGroup(item) ? 'tracking/bulk' : 'tracking' };
  return thing?.workId && thing.kind !== 'volume' ? { id: thing.workId, card: id } : undefined;
}
