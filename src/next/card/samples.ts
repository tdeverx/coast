// What a card is looked at with while someone sets it up: a title of their own, with made-up things to know about it, so every badge can be seen. No looks in here.
import type { Face, IconName } from 'coastal';
import type { LibraryType } from '#lib/library-types.js';
import type { Facts, Kind } from './badges';

/** Which part of the library an example of it comes from. */
export const homes: Record<Kind, LibraryType> = { film: 'movie', series: 'show', episode: 'show', album: 'music', book: 'book', game: 'game' };
/** What the one thing to do with it is, as on a real card of its kind. */
export const does: Partial<Record<Kind, { icon: IconName; label: string }>> = { film: { icon: 'play', label: 'Play' }, episode: { icon: 'play', label: 'Play' }, album: { icon: 'play', label: 'Play' }, book: { icon: 'book', label: 'Read' } };
/** The first has something to say in every corner. */
export const samples: { id: string; label: string }[] = [
  { id: 'all', label: 'Everything at once' }, { id: 'new', label: 'New to you' }, { id: 'seen', label: 'Behind you' }, { id: 'asked', label: 'Asked for' }, { id: 'coming', label: 'On its way' }, { id: 'soon', label: 'Not out yet' }, { id: 'bare', label: 'Nothing to say' },
];
const ahead = (now: Date, days: number, hours = 0) => new Date(now.getTime() + (days * 24 + hours) * 3_600_000);
/** by hand: numbers that look like someone's, none of them mean anything */
export function sampleOf(kind: Kind, which: string, friends: Face[], now = new Date()): Facts {
  switch (which) {
    case 'new': return { match: 84 };
    case 'seen': return { watched: true, rating: 4, seen: kind === 'series' ? { done: 12, of: 12 } : undefined, told: { stopped: kind === 'series' ? ahead(now, -90).toISOString() : undefined } };
    case 'asked': return { request: 'asked' };
    case 'coming': return { request: 'coming' };
    case 'soon': return { comes: ahead(now, 5), saved: true };
    case 'bare': return {};
  }
  const parts = kind === 'series' ? { done: 9, of: 12 } : { done: 2, of: 3 };
  return {
    ...(kind === 'film' ? { left: 38, share: 0.7 } : kind === 'episode' ? { left: 24, share: 0.5 } : kind === 'series' ? { behind: 3 } : { request: 'coming' as const }),
    rating: 4.5, match: 92, watched: true, saved: true, friends, takes: 38, seen: parts, playing: true, party: friends[0]?.name,
    told: {
      trophies: { got: 28, of: 30 }, page: { at: 212, of: 340 }, fresh: 2, ahead: { name: friends[0]?.name ?? 'A friend', by: 3 }, planned: ahead(now, 1, 2).toISOString(), notes: 4, wanted: 2,
      popular: true, silent: true, finale: true, gaps: 2, stopped: ahead(now, -90).toISOString(), back: ahead(now, 40).toISOString(), repeat: true, unheard: 3,
    },
  };
}
