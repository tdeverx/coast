import type { Face } from 'coastal';
import type { PlannedParty } from '#lib/planning/parties.js';
import type { Highlights } from '#lib/social/highlights.js';
import type { WordCards } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Known } from '../hub/friends.svelte';
import type { Spec } from '../page/sheet';
import { shownOf } from '../titles';
import { together, type EventCard, type Said } from './model';

export const profileOf = (name: string) => `/profile/${encodeURIComponent(name)}`;

export function people(all: Known[], name = 'Friends'): Spec {
  return {
    key: 'friends', as: 'people', name, people: all.map(({ id, name, doing, art, status, seen }) => ({
      id, name, art, href: profileOf(name), line: doing ? `On ${doing.name}` : seen ?? status?.label ?? 'Offline',
    })),
  };
}

export function saidOn(pages: WordCards[]) {
  const said = new Map<string, Said>();
  const waiting = new Map<string, { title: Said['title']; count: number }>();
  for (const page of pages) {
    for (const word of page.words) {
      const item = page.titles[word.workId];
      if (item && !said.has(word.id)) said.set(word.id, { title: shownOf(item, true), word });
    }
    for (const [id, count] of Object.entries(page.waiting)) {
      const item = page.titles[id];
      if (!item) continue;
      waiting.set(id, { title: shownOf(item, true), count: count + (waiting.get(id)?.count ?? 0) });
    }
  }
  const all = [...said.values()];
  return {
    reviews: all.filter(one => one.word.kind === 'review'),
    comments: all.filter(one => one.word.kind === 'comment'),
    waiting,
  };
}

/** Keep each conversation together, even when a title straddles two pages. */
export function roundsOf({ comments, waiting }: ReturnType<typeof saidOn>) {
  return [...Map.groupBy(comments, one => one.word.workId)].map(([id, group]) => {
    const title = group[0]!.title;
    const words = group.slice(0, 3).reverse().map(one => one.word);
    return together(`talk ${id}`, { as: 'comments', round: { title, words, waiting: waiting.get(id)?.count ?? 0 } });
  });
}

const week = 7 * 24 * 60 * 60 * 1000;
function when(item: ShelfItem, now: number) {
  const at = item.captionActivity;
  if (!at?.dateKnown) return 'Earlier';
  const weeks = Math.floor((now - Date.parse(at.occurredAt)) / week);
  return weeks < 1 ? 'This week' : weeks === 1 ? 'Last week' : `${weeks} weeks ago`;
}

export function activity(items: ShelfItem[], now: number): Spec[] {
  const groups = new Map<string, Map<string, EventCard>>();
  for (const item of items) {
    const actor = item.captionActor;
    const event = item.captionActivity;
    if (!actor || !event) continue;
    const name = when(item, now);
    const group = groups.get(name) ?? new Map<string, EventCard>();
    const title = shownOf(item, true);
    const who = [{ name: actor.username, art: actor.avatar ?? undefined }];
    title.line = [actor.username, item.captionSubtitle].filter(Boolean).join(' · ');
    group.set(event.id, { id: event.id, title, who });
    groups.set(name, group);
  }
  return [...groups].map(([name, group]) => together(`did ${name}`, { as: 'events', name, items: [...group.values()] }));
}

export function homeRows(
  said: ReturnType<typeof saidOn>, highlights: Highlights, friends: Known[], me: Face, nights: PlannedParty[], plan: boolean, parties: boolean,
): Spec[] {
  const rows: Spec[] = [];
  const watching = friends.filter(one => one.doing);
  if (watching.length || parties && friends.length) rows.push(together('now', { as: 'watching', people: watching }));
  const rounds = roundsOf(said);
  const next = () => {
    const one = rounds.shift();
    if (one) rows.push(one);
  };
  next();
  if (said.reviews.length) rows.push(together('reviews', { as: 'words', name: 'Reviews', said: said.reviews }));
  const { titles, review } = highlights;
  if (review && titles[review]) rows.push(together('think', { as: 'prompt', item: titles[review] }));
  const known = new Map(friends.map(person => [person.name, person]));
  const face = (name: string): Face => name === me.name ? me : { name, art: known.get(name)?.art };
  const sent = highlights.sent.flatMap(({ id, workId, username }) => {
    const item = titles[workId];
    return item ? [{ id, title: shownOf(item, true), who: [face(username)] }] : [];
  });
  if (sent.length) rows.push(together('sent', { as: 'events', name: 'Sent to you', items: sent, wide: true }));
  next();
  if (said.waiting.size) rows.push(together('waiting', { as: 'waiting', items: [...said.waiting.values()] }));
  if (nights.length) rows.push(together('plans', { as: 'nights', name: 'Planned together', nights, plan }));
  next();
  const ranked = highlights.week.flatMap(({ id, people }, index) => {
    const item = titles[id];
    return item ? [{ id, title: shownOf(item), rank: index + 1, who: people.map(face) }] : [];
  });
  if (ranked.length) rows.push(together('week', { as: 'events', name: 'Most watched among you this week', items: ranked }));
  const night = plan && sent.find(({ title, who }) => title.item?.kind === 'movie' && title.item.available && known.has(who[0]!.name));
  if (night) rows.push(together('night', { as: 'prompt', item: night.title.item!, with: known.get(night.who[0]!.name) }));
  rows.push(...rounds.splice(0, 2));
  if (friends.length) rows.push(people(friends));
  else rows.push(together('empty', { as: 'empty' }));
  return [...rows, ...rounds];
}
