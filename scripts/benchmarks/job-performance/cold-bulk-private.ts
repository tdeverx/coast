/** Isolated grouped benchmark. Only positive observations with no competing
 * history enter this path. Anything else retains the full domain reconciler. */
import { and, eq, sql } from 'drizzle-orm';
import { providerConnections, trackingEvents, trackingState, syncValues, watchProviderLinks } from '#lib/server/db/schema.js';
import { refreshAncestors, trackingInputSchema } from '#lib/core/tracking/service.server.js';
import { emptyTrackingState, projectTracking } from '#lib/core/tracking/state.js';
import { traktAllows } from '#lib/providers/trakt/access.js';
import { traktPlayReference } from './watch-links.server';
import * as v from 'valibot';
import type { Database } from '#lib/server/db/index.js';
import type { TraktRecord } from '#lib/providers/trakt/adapter.server.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Observation = { mediaId: string; record: TraktRecord; generation: string };

export async function applyFreshBatch(tx: Tx, userId: string, connectionId: string,
  category: 'history' | 'collection', rows: Observation[]) {
  const history = category === 'history';
  const [owner] = await tx.select().from(providerConnections)
    .where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId))).for('update');
  if (!owner?.syncAccountId || owner.status !== 'connected' ||
    rows.some(row => row.generation !== owner.accountGeneration) || !traktAllows(owner.settings, 'import', category)) return false;
  const accountId = owner.syncAccountId;
  const entries = rows.map(({ mediaId, record }) => {
    const reference = history ? traktPlayReference(record.id) : undefined;
    const time = history ? record.watched_at : record.collected_at;
    const sourceEventId = history ? `${connectionId}:history:${reference}:${time}` : undefined;
    const change = v.safeParse(trackingInputSchema, {
      mediaId, action: history ? 'watch' : 'collect', source:'trakt', sourceEventId, occurredAt:time,
      rewatch:history, value:history ? undefined : true
    });
    if (!time || !Number.isFinite(Date.parse(time)) || !change.success || (history && !reference)) return null;
    return { mediaId, reference, action:record.action, change:change.output, occurredAt:new Date(time) };
  });
  const plays = entries.filter(row => row !== null);
  if (plays.length !== rows.length || new Set(plays.map(row => history ? row.reference : row.mediaId)).size !== rows.length) return false;

  // Outer transaction holds the policy, account, connection and job fences.
  // Leave tombstones, unlinked local watches, edits and side effects to the
  // normal path. Never guess that a preexisting watch is a new occurrence.
  const proof = plays.map(p => ({id:p.mediaId, reference:p.reference, source_id:p.change.sourceEventId}));
  const [check] = await tx.execute<{fresh:boolean}>(sql`
    with incoming as (select * from jsonb_to_recordset(${JSON.stringify(proof)}::text::jsonb)
      as row(id uuid,reference text,source_id text))
    select not exists (
      select 1 from incoming i left join works w on w.id=i.id left join tracking_state t
        on t.media_id=i.id and t.user_id=${userId}
      where w.id is null or w.category<>'screen' or w.kind not in ('movie','episode')
        or coast_category_enabled(${userId}::uuid,w.category) is not true
        or ${history ? sql`t.media_id is not null` : sql`t.collected is true`}
        or exists (select 1 from tracking_events e where e.user_id=${userId} and e.media_id=i.id
          and ${history ? sql`e.action in ('watch','unwatch')` : sql`e.action='collect'`})
        or exists (select 1 from sync_values v join provider_connections c on c.id=v.connection_id
          where c.user_id=${userId} and v.media_id=i.id and v.category=${category})
        or exists (select 1 from outbox_actions a where a.user_id=${userId} and a.state in ('pending','running')
          and a.payload->>'mediaId'=i.id::text and a.payload->>'category'=${category})
        or ${history ? sql`exists (select 1 from watch_provider_links l where l.account_id=${accountId}
            and l.reference ~ '^[0-9]+$' and l.reference=i.reference)
          or exists (select 1 from removed_tracking_sources r where r.user_id=${userId}
            and r.source='trakt' and r.source_event_id=i.source_id)
          or exists (select 1 from tracking_events e where e.user_id=${userId}
            and e.source='trakt' and e.source_event_id=i.source_id)` :
          sql`exists (select 1 from collection_projection_entries p where p.account_id=${accountId}
            and p.work_id=i.id and p.attribution<>'pre-existing')`}
    ) and not exists(select 1 from api_webhooks where user_id=${userId} and enabled)
      and not exists(select 1 from provider_connections c join provider_instances p on p.id=c.instance_id
        where c.user_id=${userId} and c.id<>${connectionId} and c.status='connected' and p.enabled
          and (p.provider='trakt' or (${history} and p.provider='jellyfin')))
      and not exists(select 1 from up_next where user_id=${userId} and ${history}) as fresh`);
  if (!check.fresh) return false;

  const states = new Map<string, ReturnType<typeof emptyTrackingState>>();
  const events = plays.map(({mediaId,change,occurredAt}) => {
    const previous = states.get(mediaId) ?? emptyTrackingState();
    states.set(mediaId,projectTracking(previous,{...change,occurredAt}).state);
    return {...change, userId, occurredAt, id:crypto.randomUUID()};
  });
  await tx.insert(trackingEvents).values(events);
  const ids = [...states.keys()];
  if (history) {
    await tx.insert(trackingState).values([...states].map(([mediaId,state])=>({userId,mediaId,...state})));
    await tx.insert(watchProviderLinks).values(plays.map(({mediaId,reference,action},i) =>
      ({accountId,mediaId,reference:reference!,watchId:events[i].id,traktAction:action})));
    await refreshAncestors(tx,userId,ids,{source:'trakt'});
  } else {
    await tx.insert(trackingState).values(ids.map(mediaId=>({userId,mediaId,collected:true})))
      .onConflictDoUpdate({target:[trackingState.userId,trackingState.mediaId],set:{collected:true,updatedAt:new Date()}});
  }
  await tx.insert(syncValues).values(ids.map(mediaId=>({
    connectionId,mediaId,category,remote:{value:true},agreed:{value:true},conflict:false
  })));
  return true;
}
