import type { Fact, Featured } from 'coastal';
import type { ProfileRows, ProfileTop, Shares } from '#lib/profile/top.js';
import type { WordCards } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { alikePath } from '../alike/words';
import type { Known } from '../hub/friends.svelte';
import type { Spec } from '../page/sheet';
import { picturesOf } from '../pictures';
import { daySays } from '../planning/moments';
import { shownOf } from '../titles';
import { written } from 'coastal/plain';
import { many } from '../when';

export type OpenProfile = Extract<ProfileTop, { closed: false }>;

const categories: Partial<Record<ShelfItem['kind'], string>> = { album: 'music', artist: 'music', track: 'music', book: 'book', comic: 'comic', game: 'game' };
/** Which kind of media it is, as sharing names them. */
const categoryOf = ({ kind }: ShelfItem) => categories[kind] ?? 'screen';
/** What someone did, as their friends see it. Stars are shared by themselves. */
export const didSeen = (items: ShelfItem[], shares: Shares) => items.filter(item => shares[item.captionActivity?.kind === 'rating' ? 'ratings' : 'activity'].includes(categoryOf(item)));
/** What someone said, as their friends see it: comments go with what they do, reviews with their stars. */
export const saidSeen = (page: WordCards, shares: Shares): WordCards => ({
  ...page, waiting: {}, words: page.words.filter(({ kind, workId }) => page.titles[workId] && shares[kind === 'review' ? 'ratings' : 'activity'].includes(categoryOf(page.titles[workId]))),
});

export function featured(one: ProfileTop, friend?: Known, tint?: string, score?: number | null): Featured {
  const mine = !one.closed && one.mine;
  const since = one.since && written(new Date(one.since), { month: 'long', year: 'numeric' });
  const facts: (string | Fact)[] = since ? [`${mine ? 'Here' : 'Friends'} since ${since}`] : [];
  const id = `top ${one.username}`;
  if (one.closed && one.resting) return {
    id, name: one.resting, face: { name: one.resting }, facts,
    story: 'This page is closed outside the hours set at home.',
  };
  if (one.closed) return {
    id, name: one.username, face: { name: one.username }, facts,
    story: `${one.username} keeps this page closed for now.`,
  };

  if (one.canCompare && score != null) facts.unshift({ label: `${score}% alike`, href: alikePath(one.username) });
  if (one.mine && one.friends != null) facts.push(many(one.friends, 'friend'));
  const posters = one.as === 'wall' ? one.favourites.flatMap(item => picturesOf(item, false).slice(0, 1)) : [];
  return {
    id, name: one.name, story: one.story, facts,
    face: { name: one.home ? one.name : one.username, art: one.avatar ?? undefined, status: friend?.status },
    note: one.now && friend?.doing ? `Watching ${friend.doing.name}` : undefined,
    tint: one.as === 'glow' ? tint : undefined,
    art: one.as === 'picture' && one.picture ? picturesOf(one.picture, true, 'whole') : undefined,
    wall: posters.length ? Array.from({ length: 18 }, (_, i) => posters[i % posters.length]!) : undefined,
  };
}

const cards = (key: string, name: string, items: ShelfItem[]): Spec => ({
  key, name, as: 'cards', cards: items.map(item => ({ title: shownOf(item, true) })),
});

/** A person's favourites of each kind lead, in the order they put them. What they are most into fills each row up, so nobody has to mark anything first. */
export function bestOf(items: ShelfItem[], more: ShelfItem[] = []): Spec[] {
  const favourites = [...new Map([...items, ...more].map(item => [item.id, item])).values()];
  const best = (key: string, name: string): Spec => ({
    key, name, as: 'best', titles: favourites.filter(item => item.kind === key).map(item => shownOf(item)),
  });
  const decks = favourites.filter(item => ['album', 'artist', 'track'].includes(item.kind)).map(item => {
    const { id, name, line, href, talls } = shownOf(item);
    return { id, name, line, href, arts: talls.slice(0, 1) };
  });
  return [
    best('movie', 'Movies'), best('show', 'Shows'),
    { key: 'music', as: 'records', name: 'Music', decks },
    cards('reading', 'Books and comics', favourites.filter(item => item.kind === 'book' || item.kind === 'comic')),
    best('game', 'Games'),
  ];
}

export function moreFrom(name: string, rows: ProfileRows): Spec[] {
  const next = rows.upcoming.map(({ item, date }) => {
    const day = new Date(`${date}T00:00:00`);
    return { place: day.getDate(), label: daySays(day), title: shownOf(item) };
  });
  return [
    { key: 'coming', name: 'Looking forward to', as: 'cards', cards: next },
    cards('both', `You and ${name} both love`, rows.both),
    cards('apart', 'Where you disagree', rows.apart),
    cards('fresh', `${name} loves, new to you`, rows.fresh),
  ];
}
