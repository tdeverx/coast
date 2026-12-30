// What Backstage says of a title that a member wants and can't get here.
import type { adminDemand } from '#lib/collection/demand.server.js';

export type Miss = Awaited<ReturnType<typeof adminDemand>>['users'][number]['items'][number];
const asked: Record<string, string> = { pending: 'asked for', approved: 'on its way', processing: 'on its way', partial: 'partly here', available: 'just came in', declined: 'turned down', failed: 'the request failed' };
/** Why they want it, how sure it is that it isn't there, and what became of a request. */
export function sayOf({ reason, availability, requests, title, neededTitle }: Pick<Miss, 'reason' | 'availability' | 'requests' | 'title' | 'neededTitle'>): string {
  const request = (requests as { state: string }[]).map(({ state }) => asked[state]).find(Boolean);
  const said = [title !== neededTitle && title, reason === 'next' ? 'comes next for them' : 'in their Later', availability === 'unknown' && 'may be here after all', request ?? 'not asked for'].filter(Boolean).join(', ');
  return said[0]!.toUpperCase() + said.slice(1);
}
export const iconOf = ({ href }: Pick<Miss, 'href'>) => (href.startsWith('/music/') ? 'music' : href.startsWith('/games/') ? 'gamepad' : 'film');
