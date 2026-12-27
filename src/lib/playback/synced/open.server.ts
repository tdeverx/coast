// Open: a friend joins what someone is watching without an invite. The film that plays becomes a party on the spot, on the
// host's behalf, and the host's browser takes it up with its next status check.
import { getSql } from '#lib/server/db/index.js';
import { requireFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { requireFriend } from '#lib/social/service.server.js';
import { friendOpenSql } from '#lib/social/status.server.js';
import * as v from 'valibot';
import { createRoom, inviteParticipant } from './service.server';

/** Parties made for someone whose browser has not taken them up yet: host to party. One process, as for the open lines. */
const made = new Map<string, { id: string; until: number }>();
const waitsMs = 120_000;

/** The party made for this person since they last looked, if it is still fresh. Costs no query. */
export function madeFor(userId: string, now = Date.now()) {
  const waiting = made.get(userId);
  if (!waiting) return;
  if (waiting.until > now) return waiting.id;
  made.delete(userId);
}

export async function joinOpen(viewerId: string, input: unknown): Promise<{ id: string }> {
  await requireFeature(viewerId, 'parties');
  const { friendId } = v.parse(v.object({ friendId: v.pipe(v.string(), v.uuid()) }), input);
  await requireFriend(viewerId, friendId);
  const sql = getSql();
  const [host] = await sql`select ${friendOpenSql(viewerId)} as open from users u left join user_presence up on up.user_id=u.id where u.id=${friendId} and not u.disabled`;
  if (!host?.open) throw new AppError(403, 'They are not open to company right now.', 'not_open');
  // The party they are already in: theirs can be joined, somebody else's cannot.
  const [room] = await sql`select r.id,r.host_id from synced_rooms r join synced_participants p on p.room_id=r.id
    where p.user_id=${friendId} and p.joined and r.ended_at is null and r.created_at>now()-interval '24 hours' order by r.created_at desc limit 1`;
  if (room && room.host_id !== friendId) throw new AppError(409, 'They are in someone else’s party.', 'not_open');
  let id: string | undefined = room?.id;
  if (!id) {
    const [playing] = await sql`select p.id,p.media_id,p.position_seconds,p.state,extract(epoch from now()-p.updated_at) as age from playback_sessions p
      where p.user_id=${friendId} and p.share_id is null and p.media_type='video' and p.state in ('active','paused') and p.expires_at>now()
      order by p.updated_at desc limit 1`;
    if (!playing) throw new AppError(409, 'They are not watching anything right now.', 'not_open');
    // Whoever joins needs the title in their own library. Their own playback checks it again when they join.
    const [mine] = await sql`select exists(select 1 from availability a join provider_connections c on c.id=a.connection_id
      where a.user_id=${viewerId} and a.media_id=${playing.media_id} and a.state='available' and c.status='connected') as available`;
    if (!mine.available) throw new AppError(403, 'This title is not in your library.', 'unavailable');
    const active = playing.state === 'active';
    // The last place the host's player reported, carried on to now. The host's browser sends the exact place when it takes the party up.
    const created = await createRoom(friendId, { playbackId: playing.id, paused: !active, positionSeconds: Math.max(0, Number(playing.position_seconds) + (active ? Math.min(30, Number(playing.age)) : 0)) });
    ({ id } = created);
    // Nobody waits in a party that began this way: whoever is still loading catches up, and the host's film never stops for them.
    await sql`update synced_rooms set buffering_policy='catch-up' where id=${id}`;
    made.set(friendId, { id, until: Date.now() + waitsMs });
  }
  await inviteParticipant(friendId, id, { friendId: viewerId }, false);
  return { id };
}
