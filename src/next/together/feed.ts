import type { Face } from 'coastal';
import { profilePath } from '#lib/profile/url.js';
import type { Clubs } from '#lib/clubs/model.js';
import type { PlannedParty } from '#lib/planning/parties.js';
import type { Highlights } from '#lib/social/highlights.js';
import type { WordCards } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Known } from '../hub/friends.svelte';
import type { Spec } from '../page/sheet';
import { overDay } from '../for-you/cards';
import { shownOf } from '../titles';
import { episodeOf } from './words';
import { together, type Ask, type EventCard, type Said } from './model';
import { momentOf, nearYou, type Around } from './moments';
import { many, time } from '../when';

export function people(all: Known[], name = 'Friends'): Spec {
  return {
    key: 'friends', as: 'people', name, people: all.map(({ id, name, page = name, doing, art, status, seen }) => ({
      id, name, art, href: profilePath(page), line: doing ? `On ${doing.name}` : seen ?? status?.label ?? 'Offline',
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

const DAY = 24 * 60 * 60 * 1000;
function when(item: ShelfItem, now: number) {
  const at = item.captionActivity;
  if (!at?.dateKnown) return 'Earlier';
  const weeks = Math.floor((now - Date.parse(at.occurredAt)) / (7 * DAY));
  return weeks < 1 ? 'This week' : weeks === 1 ? 'Last week' : `${weeks} weeks ago`;
}

/** Stars given on the day someone watched it belong to that, so the two are one card. */
export function starred(items: ShelfItem[]): ShelfItem[] {
  const of = ({ captionActor: who, captionActivity: did, id }: ShelfItem) => `${who?.username} ${did?.rootId ?? id} ${did?.dateKnown && new Date(did.occurredAt).toDateString()}`;
  const rated = ({ captionActivity: did }: ShelfItem) => did?.kind === 'rating' && did.dateKnown;
  const seen = new Set(items.filter(one => !rated(one) && one.captionActivity?.dateKnown && done.has(one.captionActivity.kind)).map(of));
  const stars = new Map(items.filter(one => rated(one) && seen.has(of(one))).map(one => [of(one), one.captionActivity!.rating]));
  return items.flatMap(one => {
    const { captionActivity: did } = one, given = stars.get(of(one));
    if (given === undefined) return [one];
    if (rated(one)) return [];
    if (!did || !done.has(did.kind)) return [one];
    return [{ ...one, captionSubtitle: `${one.captionSubtitle} · ${many(given, 'star')}`, captionActivity: { ...did, rating: given } }];
  });
}
const done = new Set(['watch', 'reading-completed', 'game-completed', 'played', 'session']);

export type Week = { name: string; items: ShelfItem[] };
/** What friends did, by how long ago, each event once. */
export function weeksOf(items: ShelfItem[], now: number): Week[] {
  const events = new Map(items.filter(one => one.captionActor && one.captionActivity).map(one => [one.captionActivity!.id, one]));
  return [...Map.groupBy(starred([...events.values()]), one => when(one, now))].map(([name, items]) => ({ name, items }));
}

/** What it was: of an episode which one and its name, of anything else its year. */
function subjectOf({ item, line }: EventCard['title']) {
  if (item?.kind !== 'episode') return item?.year ? String(item.year) : line;
  return [item.episodeNumber === undefined ? '' : episodeOf(item.seasonNumber, item.episodeNumber), item.title].filter(Boolean).join(' · ') || line;
}

/** What was done as a row. The first of each day has that day before it. `on`: all of it is one person's, so nobody has to be named. */
export function didRow(key: string, name: string, items: ShelfItem[], now: number, on?: 'person', href?: string): Spec {
  let last = '';
  const cards = items.map((item): EventCard => {
    const { captionActor: actor, captionActivity: event } = item;
    const title = shownOf(item, true), subject = subjectOf(title);
    const date = event!.dateKnown ? new Date(event!.occurredAt) : undefined;
    const fresh = date && date.toDateString() !== last;
    if (date) last = date.toDateString();
    title.line = on ? [item.captionSubtitle, title.item?.kind === 'episode' ? subject : ''].filter(Boolean).join(' · ') : subject;
    return {
      id: event!.id, title,
      ...(!on && { by: {
        name: actor!.username, art: actor!.avatar ?? undefined, href: profilePath(actor!.username),
        did: [item.captionSubtitle, date && time(date)].filter(Boolean).join(' · '),
      } }),
      ...(fresh && { day: { place: date.getDate(), label: overDay(new Date(date.getFullYear(), date.getMonth(), date.getDate()), new Date(now)) } }),
    };
  });
  return together(key, { as: 'events', name, href, items: cards });
}
export const weekRow = ({ name, items }: Week, now: number) => didRow(`did ${name}`, name, items, now);

/**
 * The weeks, the newest first, with something to do between each and the next: a moment out of that week, or a night that has been a while.
 * Then one of the conversations there was no room for above. The last week waits for that until all of it is here, so nothing changes once it was read.
 */
export function pastRows(weeks: Week[], more: boolean, now: number, around: Around, told: Set<string>, nights: Ask[], rounds: Spec[], asks: Ask[] = []): Spec[] {
  const left = nights.filter(({ item }) => !told.has(item.id));
  const rows = weeks.flatMap((week, i): Spec[] => {
    const row = weekRow(week, now);
    if (more && i === weeks.length - 1) return [row];
    // Every third one asks for a night, so they are not all about what others did.
    const ask = asks.shift() ?? (i % 3 === 1 && left.length ? left.shift() : momentOf(week.items, around, told) ?? left.shift());
    return [row, ...(ask ? [together(`moment ${week.name}`, { as: 'prompt', ask })] : []), ...rounds.splice(0, 1)];
  });
  return more ? rows : [...rows, ...rounds];
}

/** Clubs come first for who is in one or asked into one. For everyone else the way to a first one stands further down, before all friends, and only once there are any. */
export function clubRows(all: Clubs | undefined, rows: Spec[]): Spec[] {
  if (!all) return rows;
  const row = together('clubs', { as: 'clubs', clubs: all.clubs, asks: all.asks });
  if (all.clubs.length || all.asks.length) return [row, ...rows];
  const at = rows.findIndex(({ key }) => key === 'friends');
  return at < 0 ? rows : rows.toSpliced(at, 0, row);
}

export function homeRows(
  said: ReturnType<typeof saidOn>, highlights: Highlights, friends: Known[], me: Face, nights: PlannedParty[], parties: boolean,
  around: Around, told: Set<string>, lately: ShelfItem[],
): { rows: Spec[]; rounds: Spec[]; asks: Ask[] } {
  const { plan } = around;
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
  if (review && titles[review]) {
    const item = titles[review];
    told.add(review);
    rows.push(together('think', { as: 'prompt', ask: {
      item, does: 'review', note: item.kind === 'movie' ? 'You watched it' : 'You finished it',
      story: 'Your friends see your stars at once, and your words once they have finished it.',
    } }));
  }
  const known = new Map(friends.map(person => [person.name, person]));
  const face = (name: string): Face => name === me.name ? me : { name, art: known.get(name)?.art };
  const sent = highlights.sent.flatMap(({ id, workId, username, note }) => {
    const item = titles[workId];
    return item ? [{ id, title: { ...shownOf(item, true), ...(note && { line: `“${note}”` }) }, by: { ...face(username), href: profilePath(username), did: 'sent it to you' } }] : [];
  });
  if (sent.length) rows.push(together('sent', { as: 'events', name: 'Sent to you', items: sent }));
  next();
  if (said.waiting.size) rows.push(together('waiting', { as: 'waiting', items: [...said.waiting.values()] }));
  if (nights.length) rows.push(together('plans', { as: 'nights', name: 'Planned together', nights, plan }));
  next();
  const ranked = highlights.week.flatMap(({ id, people }, index) => {
    const item = titles[id];
    return item ? [{ id, title: shownOf(item), rank: index + 1, who: people.map(face) }] : [];
  });
  if (ranked.length) rows.push(together('week', { as: 'events', name: 'Most watched among you this week', items: ranked }));
  const night = plan && sent.find(({ title, by }) => title.item?.kind === 'movie' && title.item.available && known.has(by.name));
  if (night) {
    const friend = known.get(night.by.name)!;
    told.add(night.title.id);
    rows.push(together('night', { as: 'prompt', ask: { item: night.title.item!, does: 'plan', with: [friend], note: `${friend.name} sent you this`, story: 'It could be a night together.' } }));
  }
  const asks = nearYou(highlights, around, told).slice(0, 2);
  // Two of them never stand on top of each other, so one waits for the next row.
  const prompt = (key: string) => {
    const last = rows.at(-1);
    if (!asks.length || last?.as === 'together' && last.piece.as === 'prompt') return;
    rows.push(together(key, { as: 'prompt', ask: asks.shift()! }));
  };
  next();
  prompt('near');
  next();
  if (friends.length) rows.push(people(friends));
  else rows.push(together('empty', { as: 'empty' }));
  // The newest thing to do stands right before the weeks. Only what came first is looked at, so it stays the same while more comes.
  if (!asks.length) asks.push(...[momentOf(lately, around, told)].filter(one => !!one));
  prompt('moment');
  return { rows, rounds, asks };
}
