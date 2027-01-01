import { recordedWatches } from '#lib/core/tracking/recorded-watches.server.js';
import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { historyBackfillSource, traktFeatureAllowed } from '#lib/providers/trakt/access.server.js';
import { stagedHistoryLimit, type TraktAdapter, type TraktRecord } from '#lib/providers/trakt/adapter.server.js';
import { ProviderActionError } from '#lib/providers/contracts.js';
import { getDb } from '#lib/server/db/index.js';
import { providerConnections, syncCheckpoints, watchProviderLinks, type TraktWatchObservation } from '#lib/server/db/schema.js';
import { PermanentActionError } from '#lib/server/queue/index.js';
import { assertJobLease, jobCheckpoint } from '#lib/server/queue/execution.js';
import { exportTargets } from './trakt-identity.server';
import { lockSyncUser } from './values.server';
import { traktWatchHash, type WatchTransaction } from './watch-links.server';

export type Scope = {
  userId: string; connectionId: string; generation: string; source: string; destination: string;
  adapter: TraktAdapter; before: string; previewId?:string;
  occupied?:Set<string>;
};
type Play = {
  eventId: string; mediaId: string; kind: 'movie' | 'episode'; occurredAt: string; sourceRef: string; repeated: boolean;
  observation: TraktWatchObservation | null;
};
type Target = Play & { observation: TraktWatchObservation; trakt: number; key: string; cursor: string };
type Confirmation = Target & { reference: string; action?: string };
type Deleted = (tx: WatchTransaction, play: Confirmation) => Promise<void>;
const minute = (time: string) => Math.floor(Date.parse(time) / 60000) * 60000;
const intentKey = (kind: string, id: number, time: string) => `trakt-write:${kind}:${id}:${minute(time)}`;
const ambiguous = () => new PermanentActionError('This Trakt play is ambiguous. Review history before retrying.');
const waiting = () => new Error('Waiting for a confirmed Trakt history receipt. Retry will only check history.');

// Match the normal clean-read horizon. Older observations and any extra
// local alias need a live individual lookup. Contradictions require review.
const freshSince = () => new Date(Date.now() - 24 * 3600_000).toISOString();
function compareIds(proof: TraktWatchObservation, ids: TraktWatchObservation['ids']) {
  let covered = true;
  for (const key of ['trakt','tmdb','tvdb','imdb'] as const) {
    if (ids[key] == null) continue;
    if (proof.ids[key] == null) covered = false;
    else if (proof.ids[key] !== ids[key]) throw ambiguous();
  }
  return covered;
}

// Consent to a Coast-wide preview is distinct from older, source-bound jobs.
// A receipt is an optional identity optimization, never the source of truth.
function sourcePlays(scope: Scope,mediaIds?:string[]) {
  if(scope.previewId)return sql`from tracking_events e join media m on m.id=e.media_id
    join (${recordedWatches(scope.userId,mediaIds,'told')}) canonical on canonical.event_id=e.id
    left join lateral (select l.reference,l.trakt_observation from watch_provider_links l
      join sync_accounts a on a.id=l.account_id and a.user_id=e.user_id and a.provider='trakt'
      where l.watch_id=e.id and l.media_id=e.media_id and l.reference ~ '^[0-9]+$'
        and l.account_id<>${scope.destination} and l.trakt_observation is not null
      order by l.trakt_observation->>'checkedAt' desc,l.account_id limit 1) src on true
    where e.user_id=${scope.userId} and e.applied and e.action='watch' and e.occurred_at_known
      and e.merged_into is null and e.created_at<=${scope.before}::timestamptz and not m.catalogue_excluded
      and not exists(select 1 from watch_provider_links dest where dest.account_id=${scope.destination}
        and dest.watch_id=e.id and dest.reference ~ '^[0-9]+$')
      and not exists(select 1 from sync_values s where s.connection_id=${scope.connectionId}
        and s.media_id=e.media_id and s.category='history' and s.conflict)`;
  return sql`from tracking_events e join media m on m.id=e.media_id
    join watch_provider_links src on src.account_id=${scope.source} and src.watch_id=e.id
      and src.media_id=e.media_id and src.reference ~ '^[0-9]+$'
    where e.user_id=${scope.userId} and e.source='trakt' and e.applied and e.action='watch'
      and e.occurred_at_known and e.merged_into is null and e.created_at<=${scope.before}::timestamptz
      and m.kind in ('movie','episode') and not m.catalogue_excluded
      and split_part(e.source_event_id,':',1)=${scope.connectionId}::text
      and split_part(e.source_event_id,':',2)='history' and split_part(e.source_event_id,':',3)=src.reference
      and not exists(select 1 from watch_provider_links dest where dest.account_id=${scope.destination}
        and dest.watch_id=e.id and dest.reference ~ '^[0-9]+$')
      and not exists(select 1 from sync_values s where s.connection_id=${scope.connectionId}
        and s.media_id=e.media_id and s.category='history' and s.conflict)`;
}

const repeated = sql`exists(select 1 from tracking_events other where other.user_id=e.user_id
  and other.media_id=e.media_id and other.id<>e.id and other.action='watch' and other.applied
  and other.occurred_at>=date_trunc('minute', e.occurred_at)
  and other.occurred_at<date_trunc('minute', e.occurred_at)+interval '1 minute')`;

async function observe(adapter: TraktAdapter, targets: Target[]) {
  const observed = new Map<string, TraktRecord[]>();
  const proofs = new Map(targets.map(play => [play.key,play.observation]));
  for (const play of targets) observed.set(play.key, []);
  const start = minute(targets[0].occurredAt), end = minute(targets[targets.length-1].occurredAt) + 59999;
  for await (const page of adapter.historyWindow(start, end)) {
    for (const row of page) {
      const ids = (row.movie ?? row.episode!).ids;
      const key = intentKey(row.movie ? 'movie' : 'episode', ids.trakt, row.watched_at!);
      const proof = proofs.get(key);
      if (proof) compareIds(proof,ids);
      observed.get(key)?.push(row);
    }
  }
  return observed;
}

// A corrected title mapping must never make an uncertain play look unsent.
// Both individual and batch delivery use the same account, play and minute keys.
export async function pendingHistoryWrites(tx: WatchTransaction, connectionId: string,
  targets: Pick<Target, 'eventId'|'key'>[]) {
  const keys = new Map(targets.map(play => [play.eventId,play.key]));
  const intents = await tx.select().from(syncCheckpoints).where(and(
    eq(syncCheckpoints.connectionId,connectionId),like(syncCheckpoints.kind,'trakt-write:%'))).for('update');
  for (const intent of intents) {
    const cursor = JSON.parse(intent.cursor?.replace(/^empty:/,'') ?? 'null');
    if (!Array.isArray(cursor) || cursor.length !== 4 || (keys.has(cursor[2]) && keys.get(cursor[2]) !== intent.kind))
      throw ambiguous();
  }
  return new Map(intents.map(row => [row.kind,row]));
}

async function verifyOwner(tx: WatchTransaction, scope: Scope) {
  const {userId, connectionId, generation, source, destination} = scope;
  const [owner] = await tx.select({id: providerConnections.id}).from(providerConnections).where(and(
    eq(providerConnections.id, connectionId), eq(providerConnections.userId, userId),
    eq(providerConnections.accountGeneration, generation), eq(providerConnections.status, 'connected'),
    eq(providerConnections.syncAccountId, destination), traktFeatureAllowed('export', 'history')
  )).for('share');
  const authorized=scope.previewId ? (await tx.execute(sql`select 1 from history_previews
    where connection_id=${connectionId} and account_id=${destination} and account_generation=${generation}
      and id=${scope.previewId} and approved for share`)).length===1 :
    await historyBackfillSource(tx,userId,destination)===source;
  if (!owner || !authorized)
    throw new PermanentActionError('The Trakt account or history export settings changed.');
}

export async function verifySourcePlay(tx: WatchTransaction, scope: Scope, watchId: string, trakt: number,mediaId:string) {
  await verifyOwner(tx, scope);
  if(scope.previewId){
    const [play]=await tx.execute(sql`select 1 ${sourcePlays(scope,[mediaId])} and e.id=${watchId}
      and not exists(select 1 from external_ids x where x.provider='trakt' and x.media_kind=m.kind
       and (x.media_id=e.media_id and x.external_id<>${String(trakt)} or x.external_id=${String(trakt)} and x.media_id<>e.media_id))
      for share of e`);
    if(!play)throw new PermanentActionError('The Coast play changed before delivery.');
    return;
  }
  const [play] = await tx.execute(sql`select 1 ${sourcePlays(scope)} and e.id=${watchId}
    and (src.trakt_observation is null or (src.trakt_observation#>>'{ids,trakt}'=${String(trakt)}
      and src.trakt_observation->>'kind'=m.kind and src.trakt_observation->>'eventHash'=${traktWatchHash()})) for share of src`);
  if (!play) throw new PermanentActionError('A source play changed before Trakt delivery.');
}

// Both the intent and receipt transactions revalidate the owner, exact source,
// local watch, native target, conflict state and lease after network I/O.
async function reconcile(scope: Scope, targets: Target[], observed: Map<string, TraktRecord[]>,
  delivered: boolean, saveDeleted: Deleted) {
  const {userId, connectionId, generation, destination} = scope;
  return getDb().transaction(async tx => {
    await lockSyncUser(tx, userId);
    await verifyOwner(tx, scope);
    await assertJobLease(tx, true);
    const live = await tx.execute<{id:string}>(sql`select e.id ${sourcePlays(scope,targets.map(p=>p.mediaId))}
      and not ${repeated} and exists (
        select 1 from jsonb_to_recordset(${JSON.stringify(targets)}::jsonb)
          p("eventId" uuid, "mediaId" uuid, kind text, "occurredAt" timestamptz, "sourceRef" text, trakt text, observation jsonb)
        join external_ids x on x.media_id=p."mediaId" and x.media_kind=p.kind and x.provider='trakt' and x.external_id=p.trakt
        where e.id=p."eventId" and e.media_id=p."mediaId" and m.kind=p.kind and src.reference=p."sourceRef"
          and date_trunc('milliseconds', e.occurred_at)=p."occurredAt"
          and src.trakt_observation=p.observation and p.observation->>'checkedAt'>=${freshSince()}
          and p.observation->>'eventHash'=${traktWatchHash()}
          and not exists(select 1 from external_ids b where b.media_id=x.media_id and b.media_kind=x.media_kind
            and b.provider in ('trakt','tmdb','tvdb','imdb')
            and b.external_id is distinct from (p.observation->'ids'->>b.provider)))
      for share of e ${scope.previewId?sql``:sql`,src`}`);
    const active = new Set(live.map(row => row.id));
    const pending = await pendingHistoryWrites(tx,connectionId,targets);
    const send: Target[] = [], confirmed: Confirmation[] = [], clear: string[] = [];
    let missing = false;
    for (const play of targets) {
      const intent = pending.get(play.key);
      if (intent && (intent.scanId !== generation || intent.cursor !== play.cursor)) throw ambiguous();
      if (delivered && !intent) throw ambiguous();
      const rows = observed.get(play.key)!;
      if (!rows.length) {
        if (intent) missing = true;
        else if (active.has(play.eventId)) send.push(play);
        else throw new PermanentActionError('A source play changed before Trakt delivery.');
        continue;
      }
      const [match] = rows;
      // Only an intent proving the minute was empty permits a rounded receipt.
      const when = Date.parse(match.watched_at!);
      if (rows.length !== 1 || (when !== Date.parse(play.occurredAt) && !(intent && when === minute(play.occurredAt))))
        throw ambiguous();
      const receipt = {...play, reference: String(match.id), action: match.action};
      if (active.has(play.eventId)) confirmed.push(receipt);
      else {
        const [removed] = await tx.execute(sql`select 1 from removed_tracking_sources where user_id=${userId}
          and source='removed-coast-event' and source_event_id=${play.eventId}`);
        if (!removed || !intent) throw new PermanentActionError('A source play changed while verifying Trakt history.');
        await saveDeleted(tx,receipt);
      }
      if (intent) clear.push(play.key);
    }
    if (confirmed.length) {
      const saved = await tx.insert(watchProviderLinks).values(confirmed.map(play=>({
        accountId: destination, mediaId: play.mediaId, watchId: play.eventId,
        reference: play.reference, traktAction: play.action,
      }))).onConflictDoNothing().returning({id:watchProviderLinks.watchId});
      if (saved.length !== confirmed.length) throw ambiguous();
    }
    if (clear.length) await tx.delete(syncCheckpoints).where(and(eq(syncCheckpoints.connectionId,connectionId),
      eq(syncCheckpoints.scanId,generation),inArray(syncCheckpoints.kind,clear)));
    // Don't reserve any unsent titles if an earlier delivery is still uncertain.
    if (!missing && send.length) await tx.insert(syncCheckpoints).values(send.map(play=>({
      connectionId, kind: play.key, scanId:generation, cursor:play.cursor,
    })));
    return {send, missing};
  });
}

async function transfer(scope: Scope, plays: Play[], saveDeleted: Deleted) {
  const mappings = await exportTargets(plays, true);
  const targets: Target[] = [];
  const cutoff = Date.parse(freshSince());
  const reserved=new Set<string>();
  for (const [i, play] of plays.entries()) {
    const mapping = mappings[i], trakt = mapping?.ids.trakt;
    const proof = play.observation;
    if (!proof || mapping?.kind !== play.kind || typeof trakt !== 'number') continue;
    if (proof.kind !== play.kind || proof.ids?.trakt !== trakt) throw ambiguous();
    const checked = Date.parse(proof.checkedAt);
    if (!compareIds(proof,{...mapping.ids,trakt}) || play.repeated || !Number.isFinite(checked)
      || checked < cutoff || checked > Date.now()) continue;
    const title=`${play.kind}:${trakt}`;
    // Only first plays on proven empty titles can share a POST. Existing
    // titles and every subsequent play take the full title verification path.
    if(scope.occupied?.has(title)||reserved.has(title))continue;
    if(scope.previewId)reserved.add(title);
    const key = intentKey(play.kind, trakt, play.occurredAt);
    // Share the individual delivery marker. Either path can recover a lost reply.
    const cursor = 'empty:' + JSON.stringify([scope.destination,play.mediaId,play.eventId,play.occurredAt]);
    targets.push({...play, observation:proof, trakt, key, cursor});
  }
  if (!targets.length) return new Set<string>();
  const before = await observe(scope.adapter, targets);
  const eligible = targets.filter(play => {
    const rows = before.get(play.key)!;
    return !rows.length || (rows.length === 1 && Date.parse(rows[0].watched_at!) === Date.parse(play.occurredAt));
  });
  if (!eligible.length) return new Set<string>();
  const {send, missing} = await reconcile(scope, eligible, before, false, saveDeleted);
  if (missing) throw waiting();
  if (send.length) {
    const item = (play: Target) => ({ids:{trakt:play.trakt},watched_at:play.occurredAt});
    let rejected: ProviderActionError | undefined;
    try {
      await scope.adapter.write('history', {
        movies:send.filter(play=>play.kind==='movie').map(item),
        episodes:send.filter(play=>play.kind==='episode').map(item),
      });
    } catch (cause) {
      if (!(cause instanceof ProviderActionError && cause.code === 'identity')) throw cause;
      rejected = cause;
    }
    const after = await observe(scope.adapter, send);
    const result = await reconcile(scope, send, after, true, saveDeleted);
    if (rejected) throw rejected;
    if (result.missing) {
      // A just-written page can become visible in stages. Keep confirmed
      // receipts committed and recheck only the missing part once, read-only.
      const unseen = send.filter(play => !after.get(play.key)?.length);
      if (unseen.length === send.length) throw waiting();
      const latest = await observe(scope.adapter, unseen);
      if ((await reconcile(scope, unseen, latest, true, saveDeleted)).missing) throw waiting();
    }
  }
  for(const play of eligible)scope.occupied?.add(`${play.kind}:${play.trakt}`);
  return new Set(eligible.map(play=>play.eventId));
}

// A newer play can replace a previously confirmed receipt when Trakt
// disables multiple plays. Verify the affected titles again after the last
// batch, including earlier batches committed before a yield. Never resend
// an acknowledged play automatically when the remote history changes.
async function verifyRewatches(scope: Scope) {
  if(scope.previewId){
    const [pending]=await getDb().execute(sql`select 1 from sync_checkpoints where connection_id=${scope.connectionId}
      and scan_id=${scope.generation} and kind like 'trakt-write:%' limit 1`);
    if(pending)throw waiting();
    return;
  }
  const rows = await getDb().execute<{ref:string; stamp:number; kind:'movie'|'episode'; native:string|null; total:number}>(sql`
    select ref,stamp,kind,native,total from (
      select dest.reference as ref, m.kind, src.trakt_observation#>>'{ids,trakt}' as native,
        floor(extract(epoch from e.occurred_at)*1000)::float8 as stamp,
        count(*) over ()::int as total, count(*) over (partition by e.media_id) as plays
      from watch_provider_links dest
      join tracking_events e on e.id=dest.watch_id and e.media_id=dest.media_id
      join watch_provider_links src on src.watch_id=e.id and src.media_id=e.media_id
        and src.account_id=${scope.source} and src.reference ~ '^[0-9]+$'
      join media m on m.id=e.media_id
      where dest.account_id=${scope.destination} and dest.reference ~ '^[0-9]+$'
        and e.user_id=${scope.userId} and e.source='trakt' and e.action='watch'
        and e.applied and e.occurred_at_known and e.merged_into is null
        and e.created_at<=${scope.before}::timestamptz
    ) checked where plays>1 order by stamp`);
  if (!rows.length) return;
  const pending = new Map(rows.map(row => [row.ref,row]));
  // For sparse rewatches two requests per minute (rows and terminal page)
  // can be cheaper than paging through years of unrelated history.
  async function* pages() {
    const {adapter} = scope;
    if (2 * rows.length < rows[0].total / stagedHistoryLimit && rows.every(r => r.native && /^[1-9]\d*$/.test(r.native))) {
      const stamp = await adapter.lastActivity('history');
      for (const row of rows) yield await adapter.historyMinute(row.kind, Number(row.native), row.stamp);
      if (stamp !== await adapter.lastActivity('history')) throw new Error('Trakt history changed during verification.');
    } else {
      yield* adapter.historyWindow(rows[0].stamp - 60000, rows[rows.length-1].stamp + 60000);
    }
  }
  for await (const page of pages()) {
    for (const play of page) {
      const ref = String(play.id), expected = pending.get(ref);
      if (!expected) continue;
      const time = Date.parse(play.watched_at!);
      const kind = play.movie ? 'movie' : 'episode';
      if (kind !== expected.kind ||
        expected.native && String(play[kind]!.ids.trakt) !== expected.native ||
        time !== expected.stamp && time !== Math.floor(expected.stamp / 60000) * 60000) throw ambiguous();
      pending.delete(ref);
    }
  }
  if (pending.size) throw new PermanentActionError(
    'Trakt no longer shows every confirmed play. Check the multiple plays setting and review history before retrying.');
}

/** Process adjacent times together. The cursor advances only past proven receipts.
 * Small or non-native histories retain individual target resolution and delivery. */
export async function backfillTraktSource(scope: Scope, after: string | null, timestamp: string | null,
  single: (event: Play) => Promise<void>, saveDeleted: Deleted) {
  const {generation,source,destination} = scope;
  const checkpoint = (play: Play) => jobCheckpoint({
    task:'trakt-history-backfill', source, destination, generation, after:play.eventId, timestamp:play.occurredAt,
  });
  for (;;) {
    const events = await getDb().execute(sql`select e.id as "eventId", e.media_id as "mediaId", m.kind,
      to_char(e.occurred_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "occurredAt",
      src.reference as "sourceRef",src.trakt_observation as observation,${repeated} as repeated ${sourcePlays(scope)}
      ${after && timestamp ? sql`and (date_trunc('milliseconds',e.occurred_at),e.id)>(${timestamp}::timestamptz,${after}::uuid)` : sql``}
      order by date_trunc('milliseconds',e.occurred_at),e.id limit 250`) as Play[];
    if (!events.length) return verifyRewatches(scope);
    if(scope.previewId&&!scope.occupied&&events.length>4&&events.some(e=>e.observation)){
      await getDb().transaction(tx=>verifyOwner(tx,scope));
      scope.occupied=new Set();
      for await(const page of scope.adapter.historyWindow())for(const row of page)
        scope.occupied.add(`${row.movie?'movie':'episode'}:${(row.movie??row.episode!).ids.trakt}`);
    }
    const handled = events.length > 4 ? await transfer(scope,events,saveDeleted) : new Set<string>();
    for (const event of events) {
      if (handled.has(event.eventId)) continue;
      await single(event);
      if(scope.previewId)scope.occupied=undefined;
      await checkpoint(event);
    }
    const last = events[events.length - 1];
    after = last.eventId;
    timestamp = last.occurredAt;
    if (handled.has(after)) await checkpoint(last);
  }
}
