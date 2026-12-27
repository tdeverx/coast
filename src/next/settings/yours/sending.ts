// The invites you may send yourself: how many are left, and what each one came to. Pure, so it can be tested.
import type { memberInviteOverview } from '#lib/server/auth/invites.server.js';
import { statusLabel, until, type Invite, type Pages } from '../../people/joining';

type Overview = Awaited<ReturnType<typeof memberInviteOverview>>;
/** One of yours, as `GET member-invites` gives it. */
export type Mine = Pick<Invite, 'id' | 'label' | 'presetName' | 'status' | 'expiresAt'>;
export type Allowed = Pick<Overview, 'grant' | 'request'> & Partial<Pick<Overview, 'letters'>>;
export type Sent = Pages<Mine> & Allowed;

/** How many more now. An admin's yes to a question is good for one. */
export const left = ({ grant, request }: Allowed) => (grant?.remaining ?? 0) + (request === 'approved' ? 1 : 0);
export const mayAsk = (allowed: Allowed) => !left(allowed) && allowed.request !== 'pending';
export function says(allowed: Allowed) {
  const more = left(allowed);
  if (more) return `You can invite ${more} more.`;
  if (allowed.request === 'pending') return 'An admin has to say yes first.';
  return allowed.grant ? `You can invite ${allowed.grant.quota} in 30 days. An admin can give you more.` : 'An admin can let you invite someone.';
}
/** Good for one person, so used once is used up. */
export const cameTo = (one: Mine, now?: Date) => (one.status === 'active' ? `Until ${until(one, now)}` : one.status === 'claimed' ? 'Used' : statusLabel(one));
