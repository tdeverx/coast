import type { WorkFriend } from '#lib/social/friends-of-work.js';
import { workFriendOptions } from '#lib/social/model.js';
import type { Made } from '../badges';

const kinds: Partial<Record<Made, string>> = { book: 'book', comic: 'book', volume: 'book', game: 'game', album: 'album', track: 'album', artist: 'album' };
/** What a friend did with it, and how they liked it. Only what they share. */
export function didOf({ watched, episodes, started, saved, rating }: WorkFriend, kind?: Made) {
  const say = Object.fromEntries(workFriendOptions(kind && kinds[kind]).map(({ value, label }) => [value, label]));
  const did = watched ? (kind === 'collection' ? 'Watched some of it' : say.consumed)
    : episodes ? `Watched ${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`
    : started ? say.progress : saved && !rating ? 'Kept for later' : undefined;
  return [did, rating && (rating === 1 ? '1 star' : `${rating} stars`)].filter(Boolean).join(' · ') || 'In their library';
}
