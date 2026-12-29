import type { WorkFriend } from '#lib/social/friends-of-work.js';
import { workFriendOptions } from '#lib/social/model.js';
import type { Made } from '../badges';
import { many } from '../../when';

const kinds: Partial<Record<Made, string>> = { book: 'book', comic: 'book', volume: 'book', game: 'game', album: 'album', track: 'album', artist: 'album' };
/** What a friend did with it, and how they liked it. Only what they share. */
export function didOf({ watched, episodes, started, saved, rating }: WorkFriend, kind?: Made) {
  const say = Object.fromEntries(workFriendOptions(kind && kinds[kind]).map(({ value, label }) => [value, label]));
  const did = watched ? (kind === 'collection' ? 'Watched some of it' : say.consumed)
    : episodes ? `Watched ${many(episodes, 'episode')}`
    : started ? say.progress : saved && !rating ? 'Kept for later' : undefined;
  return [did, rating && many(rating, 'star')].filter(Boolean).join(' · ') || 'In their library';
}
