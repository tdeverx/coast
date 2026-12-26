import { getSql } from '../../src/lib/server/db';
import { encryptCredential } from '../../src/lib/server/security/credentials';
import { createRoom, inviteParticipant, joinRoom } from '../../src/lib/playback/synced/service.server';

/** A host, a friend and a stranger with their own prepared copies of one two-minute film. */
export async function partyFixture() {
  const db = getSql(), people = Array.from({ length: 3 }, () => crypto.randomUUID());
  const sources = people.map(() => crypto.randomUUID()), instance = crypto.randomUUID(), film = crypto.randomUUID();
  for (const [index, id] of people.entries())
    await db`insert into users(id,username,role) values(${id},${`party-${index}-${id}`},'user')`;
  await db`insert into works(id,category,kind) values(${film},'screen','movie')`;
  await db`insert into media(id,kind,title) values(${film},'movie','The Fixture Film')`;
  await db`insert into provider_instances(id,provider,name,base_url,server_identity)
    values(${instance},'jellyfin','Party fixture','https://fixture.invalid',${instance})`;
  for (const [index, user] of people.entries()) {
    const [connection] = await db`insert into provider_connections(user_id,instance_id,status,external_user_id,credentials)
      values(${user},${instance},'connected',${user},${await encryptCredential(JSON.stringify({ accessToken: 'fixture' }))}) returning id,account_generation`;
    const [item] = await db`insert into provider_items(instance_id,external_id,media_id,kind) values(${instance},${user},${film},'movie') returning id`;
    await db`insert into playback_sessions(id,user_id,media_id,connection_id,account_generation,provider_item_id,source_id,delivery,stream_path,duration_seconds,expires_at)
      values(${sources[index]},${user},${film},${connection.id},${connection.account_generation},${item.id},'source','direct','/stream',120,now()+interval '1 hour')`;
  }
  const [host, friend, stranger] = people;
  await db`insert into friendships(user_a,user_b,requested_by,state)
    values(least(${host}::uuid,${friend}::uuid),greatest(${host}::uuid,${friend}::uuid),${host},'accepted')`;
  return {
    host, friend, stranger, film, sources,
    async party() {
      const room = await createRoom(host, { playbackId: sources[0], positionSeconds: 20 });
      await inviteParticipant(host, room.id, { friendId: friend });
      return joinRoom(friend, room.id, { playbackId: sources[1], revision: room.revision });
    },
    async remove() {
      await db`delete from works where id=${film}`;
      await db`delete from media where id=${film}`;
      await db`delete from provider_instances where id=${instance}`;
      for (const id of people) await db`delete from users where id=${id}`;
    },
  };
}
