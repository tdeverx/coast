// Go and see whether it is right again: from right before the moment it is about, or else the thing itself.
import { goto } from '$app/navigation';
import type { ReportEntry } from '#lib/reports/model.js';
import { plays } from '../plays.svelte';
import { shownOf } from '../titles';
import { startOf } from './words';

/** Whether it can be put on or opened here. For the rest there is its page. */
const opens = ({ item, category }: ReportEntry) => category !== 'game' && !('available' in item && item.available === false);
export function look(one: ReportEntry): void {
  const { thing, href, id } = shownOf(one.item), startSeconds = startOf(one.moment);
  if (!opens(one)) { if (href) void goto(href); return; }
  if (one.category !== 'screen') return void plays.title({ id: thing?.workId ?? id, kind: one.item.kind });
  if (one.item.kind === 'show' && one.episode == null) return void plays.title({ id, kind: 'show' });
  void plays.media(one.part ?? id, { startSeconds, ...(one.part ? { continuationId: id } : {}) });
}
/** What the button for that says. */
export const lookOf = (one: ReportEntry) => (opens(one) && one.category === 'screen' ? 'play' as const : 'eye' as const);
