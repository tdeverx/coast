import { sql } from 'drizzle-orm';
import { getDb } from '../db';
import { notificationJobSql } from '../notifications';

/** Jobs that only look again at what a service says, every few minutes. What they found is kept where it belongs. */
const rereads = ['jellyfin.reconcile','jellyfin.delta','jellyfin.updates','jellyfin.live','jellyfin.streams','jellyfin.library','steam.live','trakt.live','seerr.sync'];
const FINISHED = 5000;

/** Only transient records. History, playback evidence and jobs that changed something are deliberately retained. */
export async function pruneTransientRecords() {
  return getDb().transaction(async tx => {
    const [lock] = await tx.execute<{ acquired: boolean }>(sql`select pg_try_advisory_xact_lock(hashtextextended('coast:transient-retention',0)) as acquired`);
    if (!lock?.acquired) return { busy: true, removed: 0, expired: 0, more: false };
    // Use bounded batches; SKIP LOCKED leaves records being redeemed/approved alone.
    const sessions = await tx.execute(sql`delete from sessions where id in (select id from sessions where expires_at < now() order by expires_at limit 500 for update skip locked) returning id`);
    const challenges = await tx.execute(sql`delete from sign_in_challenges where id in (select id from sign_in_challenges where expires_at < now() order by expires_at limit 500 for update skip locked) returning id`);
    const previews = await tx.execute(sql`delete from collection_projection_previews where id in (select id from collection_projection_previews where approved=false and created_at < now()-interval '1 day' order by created_at limit 500 for update skip locked) returning id`);
    // Redeemed invites remain as onboarding evidence. Keep expired/revoked unused codes for 30 days.
    const invites = await tx.execute(sql`delete from registration_invites where id in (select id from registration_invites where used_at is null and (expires_at < now()-interval '30 days' or revoked_at < now()-interval '30 days') order by created_at limit 500 for update skip locked) returning id`);
    const expired = await tx.execute(sql`update synced_rooms set ended_at=now(), paused=true, revision=revision+1 where id in (select id from synced_rooms where ended_at is null and created_at < now()-interval '24 hours' order by created_at limit 500 for update skip locked) returning id`);
    // The room goes, who was there stays. Someone who was only invited never sent a heartbeat.
    const rooms = await tx.execute(sql`with old as materialized (select id,media_id,created_at from synced_rooms where ended_at < now()-interval '7 days' order by ended_at limit 500 for update skip locked),
      nights as (insert into party_nights(room_id,user_id,media_id,started_at) select old.id,p.user_id,old.media_id,old.created_at from old join synced_participants p on p.room_id=old.id and p.heartbeat_at is not null where old.media_id is not null on conflict do nothing)
      delete from synced_rooms where id in (select id from old) returning id`);
    // What was said in the party of a shared link goes with the link, once nobody can still be finishing the film.
    const said = await tx.execute(sql`delete from synced_messages where number in (select m.number from synced_messages m join share_viewers v on v.id=m.viewer_id join playback_shares s on s.id=v.share_id
      where s.revoked_at is not null or s.expires_at < now()-interval '24 hours' order by m.number limit 500 for update of m skip locked) returning number`);
    const diagnostics = await tx.execute(sql`delete from diagnostics where id in (select id from diagnostics where created_at < now()-interval '7 days' order by created_at limit 500 for update skip locked) returning id`);
    // Recoverable imports retain their snapshot and cursor together. Expire only
    // terminal observations; account effects and history remain permanent.
    const staging = await tx.execute(sql`delete from trakt_import_stages where id in (select s.id from trakt_import_stages s join outbox_actions a on a.id=s.action_id where s.updated_at < now()-interval '30 days' and a.state in ('succeeded','cancelled') order by s.updated_at limit 500 for update of s skip locked) returning id`);
    const snapshots=await tx.execute(sql`delete from provider_job_snapshots where action_id in (select s.action_id from provider_job_snapshots s join outbox_actions a on a.id=s.action_id where s.updated_at < now()-interval '30 days' and a.state in ('succeeded','cancelled') order by s.updated_at limit 500 for update of s skip locked) returning action_id`);
    // The newest of each stays, for when it last ran and how that went. So does one a notification is about, which is read as finished only while its job is there.
    const jobs = await tx.execute(sql`delete from outbox_actions where id in (select a.id from outbox_actions a
      where a.state in ('succeeded','cancelled') and a.kind in (${sql.join(rereads.map(kind => sql`${kind}`), sql`,`)}) and a.created_at < now()-interval '30 days' and a.updated_at < now()-interval '30 days'
        and (a.connection_id is null or exists(select 1 from outbox_actions newer where newer.connection_id=a.connection_id and newer.kind=a.kind and newer.state=a.state
          and newer.account_generation is not distinct from a.account_generation and newer.updated_at>a.updated_at))
        and a.id not in (select job from (select ${sql.raw(notificationJobSql('n'))} as job from notifications n) named where job is not null)
      limit ${FINISHED} for update of a skip locked) returning id`);
    // Keep the newest edition bookmark in the current and restorable read.
    const reading=await tx.execute(sql`delete from reading_sessions where id in (
      select s.id from reading_sessions s where s.expires_at < now()-interval '30 days' and (
        s.share_id is not null or exists(select 1 from reading_sessions newer where newer.user_id=s.user_id and newer.work_id=s.work_id and newer.share_id is null
          and newer.bookmark_cycle=s.bookmark_cycle and newer.edition=s.edition and newer.format=s.format
          and (s.location is null or newer.location is not null)
          and (newer.updated_at,newer.id)>(s.updated_at,s.id))
        or exists(select 1 from reading_progress p where p.user_id=s.user_id and p.work_id=s.work_id
          and p.bookmark_cycle<>s.bookmark_cycle
          and (p.reread_restore is null or p.reread_restore->>'bookmarkCycle'<>s.bookmark_cycle::text))
      ) order by s.updated_at limit 500 for update of s skip locked
    ) returning id`);
    // Keep identity/specification and totals permanently replay-safe. Unfinished
    // work is never expired, and existing durable history remains untouched.
    const commands=await tx.execute(sql`update task_control_commands set target_ids=null,outcomes=null,compacted_at=now()
      where id in (select id from task_control_commands where status<>'incomplete' and compacted_at is null and updated_at < now()-interval '30 days'
        order by updated_at,id limit 500 for update skip locked) returning id`);
    return { busy: false, removed: sessions.length + challenges.length + previews.length + invites.length + rooms.length + said.length + diagnostics.length + staging.length + snapshots.length + reading.length + jobs.length, expired: expired.length, compacted:commands.length, more: [sessions, challenges, previews, invites, expired, rooms, said, diagnostics, staging, snapshots,reading,commands].some(rows => rows.length === 500) || jobs.length === FINISHED };
  });
}
