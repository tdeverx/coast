// What a card of the history says: what of it that was, and when. No looks in here.
import type { Past, PastKind } from '#lib/history-shelf.js';
import { long } from '../card/badges';
import { day } from '../title/pages';

const things = (many: number, one: string) => `${many.toLocaleString('en-GB')} ${one}${many === 1 ? '' : 's'}`;
/** Which episodes, how many songs or how long. Nothing for what is one thing, like a movie. */
export function whatOf({ many = 1, season, from, to, minutes, done }: Past, kind: PastKind | undefined): string | undefined {
  if (kind === 'show') {
    if (season === undefined || from === undefined || to === undefined || (many > 1 && to - from + 1 !== many)) return things(many, 'episode');
    return `${season ? `S${season} E` : 'Specials '}${from}${many > 1 ? ` to ${to}` : ''}`; // Short, so it fits under a poster beside the day.
  }
  if (kind === 'album') return things(many, 'song');
  if (kind === 'game') return [done && 'finished', minutes && long(minutes)].filter(Boolean).join(', ').replace(/^f/, 'F') || undefined;
  return undefined;
}
export const lineOf = (past: Past, kind: PastKind | undefined, now = new Date()) =>
  [past.at && day(new Date(past.at), now), whatOf(past, kind), past.again && 'again'].filter(Boolean).join(' · ') || undefined;

/** An address of the classic history can say what of it, and since when. */
export const askedOf = (parameters: Pick<URLSearchParams, 'get'>) => {
  const type = parameters.get('type'), period = parameters.get('period');
  return { ...(type === 'movie' ? { part: 'movie' } : type === 'episode' || type === 'show' ? { part: 'show' } : {}), ...(period === 'month' || period === 'year' ? { when: period } : {}) };
};
export const historyPath = (username: string) => `/profile/${encodeURIComponent(username)}?view=history`;
