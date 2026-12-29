// The top of a page while Coast has yet to answer: what the card said that someone pressed. The rest joins it. No looks in here.
import type { Featured } from 'coastal';
import { changed } from '../card/menu/changed.svelte';
import { largeOf } from '../pictures';
import { plays } from '../plays.svelte';
import { episodeHero, heroOf, type Shown } from '../titles';
import { episodeNote, noteOf } from '../title/pages';
import { playOf } from './features.svelte';
import type { Act, Acts, Hands } from './sheet';

/** The same words as its page has, as far as a card knows them. */
export function earlyHero({ id, name, line, kind, item, talls, wides, facts }: Shown, { can }: Pick<Hands, 'can'>): Featured {
  if (item?.kind === 'episode') return episodeHero(item, { note: episodeNote(item, undefined, can.play) }, can.all);
  if (item) return heroOf(item, { note: item.kind !== 'movie' ? undefined : facts.watched ? (facts.rating ? `You gave it ${facts.rating}` : 'What did you think?') : noteOf({ item, next: null, seasons: [] }, undefined, can.play) }, can.all);
  const cover = largeOf(talls[0]);
  if (kind === 'artist') return { id, name, face: { name, art: cover } };
  return { id, name, path: line, ...(kind === 'game' ? { art: wides } : cover ? { cover: { art: cover, as: kind === 'album' ? 'record' : kind === 'comic' ? 'comic' : 'book' } } : {}) };
}
export function earlyActs(title: Shown, { can }: Pick<Hands, 'can'>): Acts {
  const { item, thing, kind } = title, facts = { ...title.facts, ...changed.of(title.id) }, seen = kind === 'film' && !!facts.watched;
  const main: Act | undefined = item ? (kind === 'collection' ? undefined : playOf(item, can.play, seen ? 'Watch again' : undefined))
    : !thing?.available || !can.play || kind === 'game' ? undefined
    : kind === 'book' || kind === 'comic' ? { icon: 'book', label: 'Read', onclick: () => plays.read(thing) } : { icon: 'play', label: 'Play', onclick: () => void plays.music(thing) };
  return { title, facts, stars: seen, part: kind === 'episode', main: main && [main] };
}
