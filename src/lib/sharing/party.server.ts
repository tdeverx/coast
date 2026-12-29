import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { closePerson, openLine, releaseLine, reserveLine } from '#lib/playback/synced/lines.server.js';
import { lastSeen, messagesAfter, numberOf, postMessage, requireRate, sendSchema, takeMessage } from '#lib/playback/synced/messages.server.js';
import type { PartyMessage, PartyMessages } from '#lib/playback/synced/model.js';
import { voices } from './guests.server';
import { releaseViewer } from './leases.server';
import { shareViewer } from './service.server';

/** Every guest at one link together, besides the limit each has of their own: one person can open a link many times. */
const linkRate = { sends: 20, withinMs: 5_000 };
/** by hand: far more than anyone says in an evening, and little enough that a stranger can't fill the disk */
export const guestHolds = 1_000;

/** The party of this one link, for whoever is in it. It lasts as long as the link does, or as long as they may still finish the film. */
async function inside(token?: string) {
  const viewer = await shareViewer(token, 'page');
  if (viewer.page !== 'next' || !viewer.together) throw new AppError(404, 'Endpoint not found.');
  if (!viewer.host && !viewer.coming_at) throw new AppError(403, 'Say that you’ll be there first.');
  return viewer;
}

/** Says or feels something, in the same chat as any other party has. */
export async function sayInLink(token: string | undefined, input: unknown): Promise<PartyMessage> {
  const data = v.parse(sendSchema, input), viewer = await inside(token);
  requireRate(viewer.viewer_id);
  if (!viewer.host) requireRate(viewer.id, linkRate);
  const db = getSql();
  const [now] = await db<{ held: number; keeps: string | null; second: number | null }[]>`
    select (select count(*)::int from (select 1 from synced_messages where viewer_id=${viewer.viewer_id} limit ${guestHolds}) held) as held,
      (select settings->'social'->>'keepPartyMessages' from users where id=${viewer.user_id}::uuid) as keeps,
      case when w.kind in ('book','comic') then null else floor(greatest(0,least(case when s.duration_seconds>0 then s.duration_seconds else 2592000 end,
        s.position_seconds+case when s.paused then 0 else extract(epoch from now()-s.updated_at) end)))::int end as second
    from playback_shares s join works w on w.id=s.work_id where s.id=${viewer.id}`;
  if (!now || !viewer.host && now.held >= guestHolds) throw new AppError(409, 'You have said all there is room for.');
  const who = (await voices(viewer)).get(viewer.viewer_id)!;
  return postMessage(viewer.id, { ...who, viewer: viewer.viewer_id, keeps: now.keeps !== 'false' }, data, { mediaId: viewer.work_id, second: now.second });
}
export async function readLink(token: string | undefined, after: string | null): Promise<PartyMessages> {
  const viewer = await inside(token);
  return messagesAfter(viewer.id, numberOf(after), await voices(viewer));
}
/** The open line of a party, with only what is said. It ends soon after its page stops asking, which is where the link is checked. */
export async function linkEvents(token: string | undefined, request: Request): Promise<Response> {
  const after = lastSeen(request), viewer = await inside(token), line = reserveLine(viewer.viewer_id, viewer.id, true);
  try {
    return openLine(line, await messagesAfter(viewer.id, after, await voices(viewer)), request.signal);
  } catch (error) {
    releaseLine(line);
    throw error;
  }
}

async function asHost(token?: string) {
  const viewer = await inside(token);
  if (!viewer.host) throw new AppError(403, 'Only the host can do this.');
  return viewer;
}
/** The host deletes something that was said, for everyone. */
export async function takeFromLink(token: string | undefined, messageId: string) {
  return takeMessage((await asHost(token)).id, messageId);
}
/** The host takes someone out: what they watch stops, and the same browser or account does not come back in. */
export async function removeFromLink(token: string | undefined, id: string) {
  const host = await asHost(token), person = v.parse(v.pipe(v.string(), v.uuid()), id);
  const out = await getSql()<{ id: string }[]>`update share_viewers v set removed_at=now(),coming_at=null from share_viewers p
    where p.id=${person} and p.share_id=${host.id} and v.share_id=p.share_id and (v.id=p.id or v.user_id=p.user_id) and not v.host and v.removed_at is null returning v.id`;
  if (!out.length) throw new AppError(404, 'They are not in this party.');
  for (const one of out) closePerson(one.id, host.id, 'kicked');
  await Promise.allSettled(out.map((one) => releaseViewer(host.owner_id, one.id)));
  return { removed: true };
}
