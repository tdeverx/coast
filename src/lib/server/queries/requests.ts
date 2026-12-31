import { and, asc, desc, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '../db';
import * as s from '../db/schema';
import { mediaViewsForIds } from './media';
import { pageNumberSchema, PAGE_SIZE, pagination } from './pagination';
import {AppError} from '../security/errors';

export async function requestList(userId: string, requestedPage = 1, requestId?: string,filters:{state?:'all'|typeof s.mediaRequests.$inferSelect.state;kind?:'all'|'movie'|'show';pageSize?:number;allUsers?:boolean;/** Only what waits for the yes of whoever looks, as the owner of a home. */home?:boolean;summarizeStates?:boolean}={},signal?:AbortSignal) {
  signal?.throwIfAborted();
  v.parse(v.pipe(v.string(), v.uuid()), userId);
  v.parse(pageNumberSchema, requestedPage);
  const db = getDb();
  if(filters.allUsers){
    const [actor]=await db.select({role:s.users.role}).from(s.users).where(eq(s.users.id,userId));
    if(actor?.role!=='admin')throw new AppError(403,'Only administrators can browse all requests.');
  }
  signal?.throwIfAborted();
  if (requestId) v.parse(v.pipe(v.string(), v.uuid()), requestId);
  const selectedState = filters.state && filters.state !== 'all' ? eq(s.mediaRequests.state, filters.state) : undefined;
  const scope = and(
    filters.home?and(s.mediaRequests.homeWaits,sql`exists(select 1 from home_profiles p where p.member_id=${s.mediaRequests.userId} and p.owner_id=${userId})`):filters.allUsers?undefined:eq(s.mediaRequests.userId, userId),
    // What a profile asks the owner of its home is for nobody else until there is a yes.
    filters.allUsers?sql`(not ${s.mediaRequests.homeWaits} or ${s.mediaRequests.userId}=${userId} or exists(select 1 from home_profiles p where p.member_id=${s.mediaRequests.userId} and p.owner_id=${userId}))`:undefined,
    requestId ? eq(s.mediaRequests.id, requestId) : undefined,
    filters.kind&&filters.kind!=='all'?eq(s.media.kind,filters.kind):undefined,
    // One request in Seerr that several people want is one to answer, so it is there once.
    filters.allUsers&&filters.state==='pending'?sql`not(${s.mediaRequests.joined} and exists(select 1 from media_requests first where first.instance_id=${s.mediaRequests.instanceId} and first.external_id=${s.mediaRequests.externalId}
      and first.state='pending' and (not first.joined or (first.created_at,first.id)<(${s.mediaRequests.createdAt},${s.mediaRequests.id}))))`:undefined
  );
  const where = and(scope, selectedState);
  const [count] = await db
    .select({
      total: filters.summarizeStates && selectedState
        ? sql<number>`(count(*) filter (where ${selectedState}))::int`
        : sql<number>`count(*)::int`,
      states: filters.summarizeStates
        ? sql<string[] | null>`array_agg(distinct ${s.mediaRequests.state})`
        : sql<string[] | null>`null`,
    })
    .from(s.mediaRequests)
    .innerJoin(s.media,eq(s.media.id,s.mediaRequests.mediaId))
    .where(filters.summarizeStates ? scope : where);
  signal?.throwIfAborted();
  const pageSize = v.parse(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(PAGE_SIZE)),filters.pageSize??PAGE_SIZE);
  const total = count.total;
  const { page, pages } = pagination(total, requestedPage,pageSize);
  const rows = await db
    .select({ request: s.mediaRequests, destination: s.providerInstances.name,requester:{username:sql<string>`case when ${s.users.passwordHash} is null then coalesce(nullif(${s.users.settings}#>>'{profile,displayName}',''),${s.users.username}) else ${s.users.username} end`,avatar:sql<string|null>`
      case when ${!!filters.home}::boolean or social_visible(${s.users.id},${userId}::uuid,'details') then ${s.users.settings}->'profile'->>'avatar' end`} })
    .from(s.mediaRequests)
    .innerJoin(s.media,eq(s.media.id,s.mediaRequests.mediaId))
    .innerJoin(s.users,eq(s.users.id,s.mediaRequests.userId))
    .innerJoin(s.providerInstances, eq(s.mediaRequests.instanceId, s.providerInstances.id))
    .where(where)
    .orderBy(...(filters.allUsers&&filters.state==='pending'?[sql`${s.mediaRequests.bumpedAt} desc nulls last`]:[]),desc(s.mediaRequests.createdAt), asc(s.mediaRequests.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  signal?.throwIfAborted();
  const views = new Map(
    (
      await mediaViewsForIds(
        userId,
        rows.map((row) => row.request.mediaId), userId, false, undefined, true
      )
    ).map((item) => [item.id, item])
  );
  signal?.throwIfAborted();
  return {
    requests: rows.map((row) => ({
      ...row.request,
      destination: row.destination,
      requester:{username:row.requester.username,avatar:row.requester.avatar??undefined},
      item: views.get(row.request.mediaId),
    })),
    total,
    page,
    pages,
    pageSize,
    availableStates: filters.summarizeStates ? count.states ?? [] : undefined,
  };
}
