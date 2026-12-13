import { PermanentActionError } from '#lib/server/queue/index.js';
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { stagedHistoryLimit, type TraktActivityCategory } from '#lib/providers/trakt/adapter.server.js';
import { getDb, type Database } from '#lib/server/db/index.js';
import { syncCheckpoints, traktImportStages } from '#lib/server/db/schema.js';
import { anthologyTmdb, isAnthologyRoot } from '#lib/catalogue/anthology.server.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Scope = { userId: string; connectionId: string; category: TraktActivityCategory };
const kind = (category: TraktActivityCategory) => 'trakt-read-v1:' + category;
const hour = 60 * 60_000;

// A compact, order-independent change detector. Only identifiers and fields
// used by reconciliation are hashed. No per-title data leaves PostgreSQL.
function digest(fields: SQL, rows: SQL) {
  return sql`(select row(count(*),bit_xor(hashtextextended(row(${fields})::text,0)))::text from ${rows})`;
}

function localState({userId, connectionId, category}: Scope) {

  const parts: SQL[] = [sql`c.sync_account_id`, sql`c.settings->'traktSync'`,
    sql`coast_tracking_hash(c.user_id,${category})`];
  if (category === 'lists') {
    parts.push(sql`c.settings->'exportedLists'`,
      digest(sql`list_id,updated_at,conflict`, sql`sync_list_values where connection_id=c.id`));
  } else {
    parts.push(digest(sql`media_id,updated_at,conflict`, sql`sync_values where connection_id=c.id and category=${category}`));
  }
  switch (category) {
    case 'history':
      parts.push(digest(sql`media_id,reference,watch_id`, sql`watch_provider_links where account_id=c.sync_account_id`),
        digest(sql`source_event_id`, sql`removed_tracking_sources where user_id=${userId} and source='trakt'`));
      break;
    case 'collection':
      parts.push(sql`c.settings->'collectionProjection'`,
        digest(sql`work_id,updated_at`,sql`collection_projection_entries where account_id=c.sync_account_id`));
      break;
    case 'rewatch':
    case 'ratings':
      parts.push(digest(sql`external_id,media_id`,sql`external_ids where provider=${anthologyTmdb}`));
      break;
  }
  return sql`(select md5(jsonb_build_array(${sql.join(parts,sql`,`)})::text) as hash
    from provider_connections c where c.id=${connectionId} and c.user_id=${userId})`;
}

// A read hint never proves coverage or authorises removals. An unmatched
// observation shortens the retry interval, independent of last successful sync.
function recentHint(saved: Pick<typeof syncCheckpoints.$inferSelect,'cursor'|'updatedAt'>) {
  if (!saved.cursor) return;
  let hint;
  try {
    hint = JSON.parse(saved.cursor);
  } catch {
    return;
  }
  if (typeof hint?.activity !== 'string' || typeof hint.hash !== 'string' ||
      !Number.isSafeInteger(hint.unmatched) || hint.unmatched < 0) return;
  const age = Date.now() - saved.updatedAt.getTime();
  if (age >= 0 && age < (hint.unmatched ? 4 : 24) * hour) return hint as {activity: string; hash: string; unmatched: number};
}

// Compare each branch against the same database snapshot as its receipt.
// Only the clean prefix can be skipped. Earlier changes can invalidate later
// branches, for example a watch clearing the current resume position.
export async function reusablePrefix(userId: string, connectionId: string,
  lease: SQL, actionId: string, feeds: Map<TraktActivityCategory,string>, changed?: Set<TraktActivityCategory>) {
  const checks = [...feeds].map(([category, activity]) => {
    const stamp = category === 'rewatch' ? sql`md5(${activity}::text::jsonb::text)` : sql`${activity}::text`;
    return sql`select ${category}::text as category, ${stamp} as activity,
      h.cursor, extract(epoch from h.updated_at)*1000 as saved,
      ${localState({userId,connectionId,category})} as hash
      from hints h where h.kind=${kind(category)}`;
  });
  if (!checks.length) return [];
  const rows = await getDb().execute<{category:TraktActivityCategory; activity:string; cursor:string; saved:number; hash:string}>(sql`
    with owner as (${lease}), hints as materialized (
      select c.kind,c.cursor,c.updated_at from sync_checkpoints c join owner o on o.account_generation=c.scan_id
      where c.connection_id=${connectionId} and c.kind like 'trakt-read-v1:%' and not exists (
        select 1 from trakt_import_stages s where s.action_id=${actionId} and 'trakt-read-v1:'||s.category=c.kind)
    ), evaluated as (${sql.join(checks, sql` union all `)})
    select e.* from owner left join evaluated e on true`);
  if (!rows.length) throw new PermanentActionError('The Trakt account or import execution changed. Run the job for the current account.');
  const reusable: TraktActivityCategory[] = [];
  let clean = true;
  for (const category of feeds.keys()) {
    const row = rows.find(row => row.category === category);
    const hint = row && recentHint({cursor:row.cursor,updatedAt:new Date(Number(row.saved))});
    if (row && hint && hint.activity !== row.activity) changed?.add(category);
    if (!row || !hint || hint.activity !== row.activity || hint.hash !== row.hash ||
        (category === 'rewatch' && hint.unmatched)) clean = false;
    if (clean) reusable.push(category);
  }
  return reusable;
}

// Scope is part of the durable cursor. A resumed movie scan must never be
// interpreted as complete coverage of episodes, even after a worker restart.
type SourceScan = { activity: string; movies: boolean; episodes?: boolean; pageSize?: typeof stagedHistoryLimit; checkedAt: number; unmatched: number; hash: string };
const scanPrefix = 'source-diff:';
const indexed = new Set(['history','ratings','collection','watchlist','lists','progress','trackingStatus']);
export function sourceScan(activity: string): SourceScan | undefined {
  if (activity.startsWith(scanPrefix)) return JSON.parse(activity.slice(scanPrefix.length));
}

export function fullSourceScan(scan: SourceScan) {
  return scanPrefix + JSON.stringify({...scan,movies:false});
}

export function scheduledActivity(scope: Scope, saved: Pick<typeof syncCheckpoints.$inferSelect,'cursor'|'scanId'|'updatedAt'> & {hash: string | null}, generation: string, activity: string,
  prefix: string) {
  if (!indexed.has(scope.category) || saved.scanId !== generation) return activity;
  const hint = recentHint(saved);
  if (!hint || !hint.activity.startsWith(prefix) || !activity.startsWith(prefix)) return activity;
  const clocks = (stamp: string) => {
    try {
      const values: unknown = JSON.parse(stamp.slice(prefix.length));
      const length = scope.category === 'ratings' ? 4 : scope.category === 'watchlist' ? 5 : 2;
      if (Array.isArray(values) && values.length === length &&
          values.every(value => typeof value === 'string' && Number.isFinite(Date.parse(value)))) return values;
    } catch { /* Global fallback stamps cannot isolate movies. */ }
  };
  const before = clocks(hint.activity), after = clocks(activity);
  if (!before || !after || hint.activity === activity) return activity;
  const movies = ['history','ratings','collection'].includes(scope.category) &&
    Date.parse(after[0]) > Date.parse(before[0]) && before.every((clock,i) => i === 0 || clock === after[i]);
  const episodes = scope.category === 'collection' && before[0] === after[0] &&
    Date.parse(after[1]) > Date.parse(before[1]);
  if (hint.hash !== saved.hash) return activity;
  // Persist the requested size with the cursor. Never switch offsets mid-scan.
  const pageSize = scope.category === 'collection' ? stagedHistoryLimit : undefined;
  return scanPrefix + JSON.stringify({ activity, movies, episodes, pageSize, hash: saved.hash,
    checkedAt: saved.updatedAt.getTime(), unmatched: hint.unmatched } satisfies SourceScan);
}

// Bucket by source identity, not page or ordinal. A prepended play or moved
// rating must not invalidate the rest of a page. JSONB normalises object keys.
// Only fingerprints and the matched local UUID are retained, never payloads.
function sourceKeys(category: Scope['category']) {
  const list = category === 'lists';
  const payload = list ? sql`r.record#>'{metadata,remoteList}'` : sql`r.record`;
  const key = category === 'history' ? sql`r.record->>'id'` : list ? sql`r.record#>>'{metadata,remoteList,ids,trakt}'`
    : sql`coalesce(r.record#>>'{movie,ids,trakt}',r.record#>>'{episode,ids,trakt}',
        r.record#>>'{season,ids,trakt}',r.record#>>'{show,ids,trakt}')`;
  const bucket = sql`(case when r.record->'movie' is not null and r.record->'movie'<>'null'::jsonb
    then 'm:' else 's:' end)||left(md5(${key}),2)`;
  const fingerprint = sql`encode(sha256(convert_to((${payload})::text,'UTF8')),'hex')`;
  return { bucket, fingerprint, prefix:'trakt-source-v1:'+category+':' };
}

type ReadStage = Pick<typeof traktImportStages.$inferSelect,'id'|'activity'|'accountGeneration'|'unmatched'|'review'>;

function sourceUpdates(tx: Tx, scope: Scope, stage: ReadStage) {
  const {bucket,fingerprint,prefix} = sourceKeys(scope.category);
  const scan = sourceScan(stage.activity);
  const branch = prefix + (scan?.movies ? 'm:' : scan?.episodes ? 's:' : '');
  // A header is a receipt for the read, never proof of complete membership.
  // Trakt's count includes unsupported and unresolved items. Keep those lists
  // on the original retry deadline even if a different list changes.
  return [
    tx.$with('leaves',{}).as(sql`
      select ${prefix}::text||${bucket} as kind,${fingerprint} as stamp,r.observed_media_id as id
      from trakt_import_records r where r.stage_id=${stage.id} and r.applied and r.observed_media_id is not null
        ${scope.category === 'lists' ? sql`and r.record#>>'{metadata,remoteList,updated_at}' is not null
          and r.record#>>'{metadata,remoteList,item_count}' is not null
          and exists(select 1 from sync_list_values v where v.connection_id=${scope.connectionId}
            and v.list_id=r.observed_media_id and not v.conflict and v.remote=v.agreed)` : sql``}
    `),
    tx.$with('buckets',{}).as(sql`
      select kind,jsonb_object_agg(stamp,id order by stamp,id)::text as receipt
      from leaves where kind is not null group by kind
    `),
    tx.$with('prune',{}).as(sql`
      delete from sync_checkpoints c where c.connection_id=${scope.connectionId}
        and starts_with(c.kind,${branch}) and not exists(select 1 from buckets b where b.kind=c.kind)
    `),
    tx.$with('published',{}).as(sql`
    insert into sync_checkpoints(connection_id,kind,scan_id,cursor)
    select ${scope.connectionId}::uuid,kind,${stage.accountGeneration}::uuid,receipt from buckets
    on conflict(connection_id,kind) do update set cursor=excluded.cursor,scan_id=excluded.scan_id,updated_at=now()
      where (sync_checkpoints.scan_id,sync_checkpoints.cursor) is distinct from (excluded.scan_id,excluded.cursor)
    `),
  ];
}

// Reuse only exact positive observations. Keep every staged ID for the normal
// absence checks. Unknown, conflicting and changed rows still use the matcher.
export async function confirmSources(tx: Tx, scope: Scope, stage: ReadStage, scan: SourceScan) {
  const {bucket,fingerprint,prefix} = sourceKeys(scope.category);
  await tx.execute(sql`
    with prior as materialized (
      select c.kind,c.cursor::jsonb as stamps from sync_checkpoints c
      where c.connection_id=${scope.connectionId} and c.scan_id=${stage.accountGeneration}
        and starts_with(c.kind,${prefix + (scan.movies ? 'm:' : scan.episodes ? 's:' : '')})
    ), observations as materialized (
      select r.ctid as tid,${prefix}::text||${bucket} as kind,${fingerprint} as stamp
      from trakt_import_records r
      where r.stage_id=${stage.id} and not r.applied and ${localState(scope)}=${scan.hash}
    ), matches as materialized (
      select o.tid, (p.stamps->>o.stamp)::uuid as id from observations o join prior p using(kind)
    )
    update trakt_import_records r set applied=true,observed_media_id=m.id
    from matches m where m.id is not null and r.ctid=m.tid
      ${scope.category === 'lists' ? sql`and exists(select 1 from lists l where l.id=m.id and l.user_id=${scope.userId} and not l.playlist)`
        : sql`and exists(select 1 from media item where item.id=m.id and not item.catalogue_excluded)`}`);
}

// Map existing members of a changed list in one pass using both provider
// identities. Use the newly fetched order. Any ambiguity, new item, season,
// episode or open catalogue issue still goes through the ordinary matcher.
export async function confirmListMembers(tx: Tx, scope: Scope, stage: ReadStage, listId: string) {
  await tx.execute(sql`
    with known as materialized (
      select m.id,m.kind,x.external_id as trakt,t.external_id as tmdb
      from list_items li join lists l on l.id=li.list_id
        and l.user_id=${scope.userId} and not l.playlist
      join media m on m.id=li.media_id and m.kind in ('movie','show') and not m.catalogue_excluded
      join external_ids x on x.media_id=m.id and x.provider='trakt' and x.media_kind=m.kind
      join external_ids t on t.media_id=m.id and t.provider='tmdb' and t.media_kind=m.kind
      where l.id=${listId}
        and not exists(select 1 from external_ids other where other.media_id=m.id and other.provider='tmdb'
          and other.media_kind=m.kind and other.external_id<>t.external_id)
        and not exists(select 1 from trakt_catalogue_issues issue join provider_connections c on c.instance_id=issue.instance_id
          where c.id=${scope.connectionId} and issue.kind=m.kind and issue.external_id=x.external_id)
        and (m.kind='movie' or (not ${isAnthologyRoot(sql`m.id`)} and not exists(select 1 from external_ids a where a.media_kind='season'
          and ((a.provider='tmdb:anthology' and a.external_id=t.external_id)
            or (a.provider='trakt:anthology' and a.external_id=x.external_id)))))
    )
    update trakt_import_records r set applied=true,observed_media_id=k.id from known k
    where r.stage_id=${stage.id} and not r.applied
      and (r.record->>'movie' is null) <> (r.record->>'show' is null)
      and r.record->>'season' is null and r.record->>'episode' is null
      and k.kind=case when r.record->>'movie' is not null then 'movie' else 'show' end
      and k.trakt=coalesce(r.record#>>'{movie,ids,trakt}',r.record#>>'{show,ids,trakt}')
      and k.tmdb=coalesce(r.record#>>'{movie,ids,tmdb}',r.record#>>'{show,ids,tmdb}')`);
}

// Invalidate in the same transaction that starts the replacement census.
export async function forgetReads(tx: Tx, userId: string, connectionId: string, categories: TraktActivityCategory[], compare: boolean) {
  const hashes = compare ? categories.filter(category => indexed.has(category)).map(category =>
    sql`when ${kind(category)} then ${localState({userId,connectionId,category})}`) : [];
  const saved = await tx.delete(syncCheckpoints).where(and(eq(syncCheckpoints.connectionId,connectionId),
    inArray(syncCheckpoints.kind,categories.map(kind)))).returning({
    kind: syncCheckpoints.kind, cursor: syncCheckpoints.cursor, scanId: syncCheckpoints.scanId, updatedAt: syncCheckpoints.updatedAt,
    hash: sql<string | null>`${hashes.length ? sql`case kind ${sql.join(hashes,sql` `)} end` : sql`null`}`,
  });
  return (category: TraktActivityCategory) => saved.find(row => row.kind === kind(category));
}

export function readReceipts(tx: Tx, scope: Scope, stage: ReadStage) {
  if (stage.review) return [];

  const resets = scope.category === 'rewatch'
    ? sql`(select md5(coalesce(jsonb_agg(record order by ordinal),'[]'::jsonb)::text)
        from trakt_import_records where stage_id=${stage.id})`
    : sql`null`;
  // Keep the original refresh deadline for partial reads. Compute the new
  // local hash at the point where the completion marker is written.
  const scan = sourceScan(stage.activity);
  const unmatched = scan && (scan.movies || scan.episodes || scope.category === 'lists')
    ? Math.max(scan.unmatched,stage.unmatched) : stage.unmatched;
  const cursor = sql`jsonb_build_object('activity',coalesce(${resets},${scan?.activity ?? stage.activity}::text),
    'unmatched',${unmatched}::int,'hash',${localState(scope)})::text`;
  // Publish source buckets and the root from one snapshot. The caller
  // already committed all tracking mutations in earlier statements of this transaction.
  const updatedAt = scan ? new Date(scan.checkedAt) : new Date();
  const receipt = tx.$with('receipt',{}).as(sql`
    insert into sync_checkpoints(connection_id,kind,scan_id,cursor,updated_at)
    values (${scope.connectionId}::uuid,${kind(scope.category)},${stage.accountGeneration}::uuid,
      ${cursor},${updatedAt.toISOString()}::timestamptz)
    on conflict(connection_id,kind) do update set cursor=excluded.cursor,scan_id=excluded.scan_id,updated_at=excluded.updated_at`);
  return indexed.has(scope.category) ? [...sourceUpdates(tx,scope,stage),receipt] : [receipt];
}
