// How someone says they are, and how a friend is seen, in the words and colours the kit shows.
import type { ActivityStatus, StatusPreference } from '#lib/social/status.js';

type Shown = { label: string; tone?: 'success' | 'warning' | 'danger' | 'info' };
/** What you can set for yourself. Online is Coast working it out. */
export const statuses: ({ value: StatusPreference } & Shown)[] = [
  { value: 'automatic', label: 'Online', tone: 'success' }, { value: 'open', label: 'Open', tone: 'info' }, { value: 'away', label: 'Away', tone: 'warning' },
  { value: 'busy', label: 'Busy', tone: 'danger' }, { value: 'invisible', label: 'Invisible' },
];
/** How a friend is right now. Someone who is not here has no dot. Open is online, and can be joined without an invite. */
export type How = ActivityStatus | 'open';
export const hows: Record<How, Shown | undefined> = {
  open: { label: 'Open', tone: 'info' }, online: { label: 'Online', tone: 'success' }, away: { label: 'Away', tone: 'warning' }, busy: { label: 'Busy', tone: 'danger' }, offline: undefined,
};
/** First who is on something, then who is around, then who is not. */
export const order = (how: How, doing: boolean) => (how === 'offline' ? 9 : (doing ? 0 : 5) + ['open', 'online', 'away', 'busy'].indexOf(how));

const minute = 60_000, hour = 60 * minute, day = 24 * hour;
/** When someone who is not here was last around, in a few words. */
export function seen(at: string | null | undefined, now: number): string | undefined {
  if (!at) return;
  const ago = now - new Date(at).getTime();
  if (!(ago >= 0)) return;
  if (ago < 2 * minute) return 'Here just now';
  if (ago < hour) return `Here ${Math.floor(ago / minute)} minutes ago`;
  if (ago < 2 * hour) return 'Here an hour ago';
  if (ago < day) return `Here ${Math.floor(ago / hour)} hours ago`;
  if (ago < 2 * day) return 'Here yesterday';
  if (ago < 7 * day) return `Here on ${new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date(at))}`;
  return `Here on ${new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(at))}`;
}
