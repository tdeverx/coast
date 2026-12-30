import { pageTopic, wordsFor } from '#lib/topics.js';
import { mergedIgdbFacts } from './igdb-batch.server';
import { linkGameVariant } from './groups.server';
import {gameArtwork,type GalleryAsset} from '#lib/media/gallery.js';
import {librarySegmentCondition} from '#lib/server/queries/library-segments.js';
import {librarySortValues,librarySegmentValues,type LibrarySort,type LibrarySegment} from '#lib/library.js';
import {libraryOrder} from '#lib/server/queries/library-order.js';
import { requireFeature, requireFeatureInTransaction } from '#lib/server/features.js';
import { presentationPreferences, presentationSearch } from '#lib/catalogue/overrides/presentation.server.js';
import { and, count, desc, eq, inArray, sql, getTableColumns } from 'drizzle-orm';
import * as v from 'valibot';
import { searchDocument, searchSql } from '../../server/queries/search-ranking';
import { rankSearch } from '../../search';
import { ownedGameAvailable } from '../../games/availability.server';
import { getDb, type Database } from '../../server/db';
import { games, gameExternalIds, gamePlaythroughs, gameSessions, gameVariants, workFeatures } from '../../server/db/schema';
import { PAGE_SIZE, pageNumberSchema, pagination, requestedPageInterval } from '../../server/queries/pagination';
import { DomainError } from '../errors';
import { trackInTransaction } from '../tracking/service.server';
import { enqueueCollectionProjectionInTransaction } from '../../sync/changes.server';
import { gameInputSchema, playthroughInputSchema, playthroughUpdateSchema, gameSessionInputSchema,markGamePlayedSchema,startGameReplaySchema } from '../../games/model';

import { pageInterval } from '#lib/page-window.js';

const uuid = (value: string) => v.parse(v.pipe(v.string(), v.uuid()), value);
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
const {catalogueFacts:_catalogueFacts,...gameCardColumns}=getTableColumns(games);
type GameCardWork=Omit<typeof games.$inferSelect,'catalogueFacts'>;

const minutesPlayed = sql<number>`coalesce((select sum(minutes_played) from game_sessions where playthrough_id = game_playthroughs.id), 0)`.mapWith(Number);
const playthroughFields = {
  id: gamePlaythroughs.id, gameId: gamePlaythroughs.gameId, platform: gamePlaythroughs.platform,
  status: gamePlaythroughs.status, progressPercent: gamePlaythroughs.progressPercent,
  repeat: gamePlaythroughs.repeat, startedAt: gamePlaythroughs.startedAt,
  completedAt: gamePlaythroughs.completedAt, createdAt: gamePlaythroughs.createdAt,
  updatedAt: gamePlaythroughs.updatedAt, minutesPlayed,
};

export async function createGame(raw: unknown) {
  const { identities, ...input } = v.parse(gameInputSchema, raw);
  return getDb().transaction(async (tx) => {
    const [game] = await tx.insert(games).values(input).returning();
    if (identities.length) {
      const inserted = await tx.insert(gameExternalIds)
        .values(identities.map((identity) => ({ gameId: game.id, ...identity })))
        .onConflictDoNothing().returning();
      if (inserted.length !== identities.length)
        throw new DomainError('A game already uses this provider identity.', 409, 'identity_conflict');
    }
    return { ...game, category: 'game' as const, identities };
  });
}

/** A smaller projection hydrates only the head of the first unsearched 60-item page. */
export async function listGames(search = '', requestedPage = 1, tracking?: { userId: string; status?: import('../../games/model').GameStatus; personal?:boolean; availableOnly?:boolean;sort?:LibrarySort;segment?:LibrarySegment;genre?:string }, projectionLimit = PAGE_SIZE, firstPage?: number) {
  const sort=v.parse(v.picklist(librarySortValues),tracking?.sort??'default');
  const interval = requestedPageInterval(requestedPage, firstPage);
  const query = v.parse(v.pipe(v.string(), v.trim(), v.maxLength(250)), search);
  const genre = v.parse(v.pipe(v.string(), v.trim(), v.maxLength(250)), tracking?.genre ?? '');
  const limit = v.parse(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(PAGE_SIZE)), projectionLimit);
  if (limit < PAGE_SIZE && (requestedPage !== 1 || query || interval))
    throw new DomainError('Reduced game projections require the first unsearched page.', 400, 'invalid_projection');
  if(tracking)await requireFeature(tracking.userId,'game');
  if (tracking) {
    uuid(tracking.userId);
    if (tracking.status !== undefined) v.parse(v.picklist(['planned', 'in-progress', 'completed', 'paused', 'dropped']), tracking.status);
  }
  const aliases = presentationSearch(tracking?.userId ?? null, sql`${games.id}`, query);
  const searchQuery = query ? searchSql(query, [searchDocument(sql`${games.title}`)], [sql`${games.title}`]) : null;
  const segment=await librarySegmentCondition(tracking?.userId??'',tracking?.userId??'',v.parse(v.picklist(librarySegmentValues),tracking?.segment??'all'),games.id,'game');
  const variantSearch=query?searchSql(query,[searchDocument(sql`variant.title`)],[sql`variant.title`]):null;
  const buildWhere = (fallback = false) => and(sql`${games.groupRootId} is null`,segment,searchQuery ? sql`(${fallback ? searchQuery.fallback : searchQuery.matches} or ${aliases.matches(fallback)} or exists(select 1 from games variant where (variant.group_root_id=${games.id} or variant.id=${games.id}) and ${fallback?variantSearch!.fallback:variantSearch!.matches}))` : undefined,
    tracking && (tracking.personal !== false || tracking.status) ? (tracking.status
      ? sql`(select status from game_playthroughs where coast_game_root(game_id) = ${games.id} and user_id = ${tracking.userId} order by created_at desc, id desc limit 1) = ${tracking.status}`
      : sql`(exists(select 1 from game_playthroughs where coast_game_root(game_id) = ${games.id} and user_id = ${tracking.userId}) or exists(select 1 from tracking_state where media_id=${games.id} and user_id=${tracking.userId} and (collected or watchlist or favourite)))`) : undefined,
    tracking?.availableOnly ? ownedGameAvailable(tracking.userId) : undefined,
    genre ? sql`exists(select 1 from unnest(${games.genres}) g
      where ${inArray(sql`lower(btrim(g))`, wordsFor(pageTopic(genre)?.trait ?? 'genre:' + genre.toLowerCase()))})` : undefined);
  const db = getDb();
  let where = buildWhere();
  let [totals] = await db.select({ total: count() }).from(games).where(where);
  if (!totals.total && searchQuery) { where = buildWhere(true); [totals] = await db.select({ total: count() }).from(games).where(where); }
  const { page, pages } = pagination(totals.total, requestedPage);
  const bounds = pageInterval(pages, page, interval?.firstPage);
  const items = await db.select({...gameCardColumns,available:tracking?ownedGameAvailable(tracking.userId):sql<boolean>`false`}).from(games).where(where).orderBy(...(searchQuery ? [desc(sql`greatest(${searchQuery.rank},${aliases.rank})`)] : []), libraryOrder(sort,{title:games.title,added:games.createdAt,id:games.id},sql`${games.title} asc, ${games.id} asc`))
    .limit(interval ? (page - bounds.firstPage + 1) * PAGE_SIZE : limit).offset((bounds.firstPage - 1) * PAGE_SIZE);
  // Ranking and preference hydration retain each native page's original semantics.
  const presented = [], counts: number[] = [];
  for (let number = bounds.firstPage; number <= page; number++) {
    const selected = items.slice((number - bounds.firstPage) * PAGE_SIZE, (number - bounds.firstPage + 1) * PAGE_SIZE);
    const presentation = await gamePresentationMetadata(selected.map(item=>item.id),selected,tracking?.userId ?? null);
    const cards = rankSearch(selected.map(item=>({...item,...presentation.get(item.id),category:'game' as const})),query);
    presented.push(...cards); counts.push(cards.length);
  }
  return { items: presented, total: totals.total, page, pages, ...(interval ? { range: { ...bounds, counts } } : {}) };
}

export async function gameDetails(userId: string | null, gameId: string, selectedVersion?:string|null) {
  if(userId)await requireFeature(userId,'game');
  if(userId)uuid(userId); uuid(gameId);
  const db = getDb();
  const [group]=await db.execute<{id:string}>(sql`select coast_game_root(${gameId}::uuid) as id`);
  const rootId=group.id;
  if(selectedVersion)uuid(selectedVersion);
  const versions=await db.select({...getTableColumns(games),catalogueFacts:sql<import('#lib/games/model.js').GameCatalogueFacts>`${games.catalogueFacts}-'reviews'`,available:userId?ownedGameAvailable(userId,'games',false):sql<boolean>`false`,variantKind:gameVariants.kind}).from(games).leftJoin(gameVariants,eq(gameVariants.gameId,games.id)).where(sql`(${games.groupRootId}=${rootId}::uuid or ${games.id}=${rootId}::uuid)`).orderBy(games.title,games.id);
  if(!versions.length)throw new DomainError('Game not found.',404,'not_found');
  const requested=selectedVersion??(gameId!==rootId?gameId:null);
  if(requested&&!versions.some(version=>version.id===requested))throw new DomainError('Game version not found.',404,'not_found');
  const [recent]=userId&&!requested?await db.execute<{id:string}>(sql`select g.id from games g join game_account_state a on a.game_id=g.id join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id where c.user_id=${userId} and c.status='connected' and i.enabled and a.owned and coast_game_root(g.id)=${rootId}::uuid order by a.last_played_at desc nulls last,g.id limit 1`):[];
  gameId=requested??recent?.id??versions.find(version=>version.available)?.id??rootId;
  const game=versions.find(version=>version.id===gameId);
  if (!game) throw new DomainError('Game not found.', 404, 'not_found');
  const identities = await db.select({ provider: gameExternalIds.provider, externalId: gameExternalIds.externalId })
    .from(gameExternalIds).where(eq(gameExternalIds.gameId, gameId));
  const playthroughs = userId ? await db.select(playthroughFields).from(gamePlaythroughs)
    .where(and(eq(gamePlaythroughs.userId, userId), eq(gamePlaythroughs.gameId, gameId)))
    .orderBy(desc(gamePlaythroughs.createdAt), desc(gamePlaythroughs.id)).limit(PAGE_SIZE) : [];
  const steam = userId ? await db.execute<{username:string;owned:boolean;minutes_played:number;recent_minutes:number;observed_at:Date;achievements_at:Date|null;unlocked:number;total:number}>(sql`
    select c.username,a.owned,a.minutes_played,a.recent_minutes,
      case when a.owned then greatest(a.observed_at,scan.completed_at) else a.observed_at end as observed_at,a.achievements_at,
      (select count(*)::int from game_achievement_progress p join game_achievements g on g.id=p.achievement_id where p.account_id=a.account_id and g.game_id=a.game_id and g.app_id=any(a.achievement_apps) and p.unlocked) as unlocked,
      (select count(*)::int from game_achievements g where g.game_id=a.game_id and g.provider='steam' and g.app_id=any(a.achievement_apps)) as total
    from (select account_id,game_id,bool_or(owned) as owned,
      sum(minutes_played)::integer as minutes_played,
      sum(recent_minutes)::integer as recent_minutes,
      max(observed_at) as observed_at,max(achievements_at) as achievements_at,
      array_agg(app_id) as achievement_apps
      from game_account_state where game_id=${gameId} group by account_id,game_id) a
    join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
    left join sync_checkpoints scan on scan.connection_id=c.id and scan.kind='steam-user'
    where c.user_id=${userId} and c.status='connected' and i.provider='steam' and i.enabled and a.game_id=${gameId}`) : [];
  const root=versions.find(version=>version.id===rootId)!;
  const enriched=(await gamePresentationMetadata([rootId],[root],userId)).get(rootId)??root;
  return { ...enriched,groupId:rootId,versionCount:versions.length,playtestOnly:!versions.some(version=>version.available&&version.variantKind!=='playtest'), available:versions.some(version=>version.available),catalogueFacts:{...root.catalogueFacts,...game.catalogueFacts}, selectedVersionId:gameId,selectedVersion:game,versions,steam: Array.from(steam), category: 'game' as const, identities, playthroughs };
}

/** Menu choices load labels only; session totals and provider state stay out of this read. */
export async function playthroughChoices(userId: string, gameId: string, requestedPage = 1) {
  uuid(userId);uuid(gameId);v.parse(pageNumberSchema,requestedPage);
  await requireFeature(userId,'game');
  const size=20;
  const rows=await getDb().select({id:gamePlaythroughs.id,platform:gamePlaythroughs.platform,
    status:gamePlaythroughs.status,progressPercent:gamePlaythroughs.progressPercent,createdAt:gamePlaythroughs.createdAt})
    .from(gamePlaythroughs).where(and(eq(gamePlaythroughs.userId,userId),sql`coast_game_root(${gamePlaythroughs.gameId})=coast_game_root(${gameId}::uuid)`))
    .orderBy(desc(gamePlaythroughs.createdAt),desc(gamePlaythroughs.id)).limit(size+1).offset((requestedPage-1)*size);
  return {items:rows.slice(0,size),hasMore:rows.length>size};
}

export async function createPlaythrough(userId: string, gameId: string, raw: unknown, transaction?: Transaction) {
  uuid(userId); uuid(gameId);
  const input = v.parse(playthroughInputSchema, raw);
  const apply=async(tx:Transaction)=>{
    await requireFeatureInTransaction(tx,userId,'game');
    const [game] = await tx.select({ id: games.id }).from(games).where(eq(games.id, gameId));
    if (!game) throw new DomainError('Game not found.', 404, 'not_found');
    const [row] = await tx.insert(gamePlaythroughs).values({ userId, gameId, ...input, startedAt: input.status === 'in-progress' ? input.startedAt?new Date(input.startedAt):new Date() : null }).returning();
    if(input.status==='planned')await trackInTransaction(tx,userId,{mediaId:gameId,action:'watchlist',value:true});
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'game.changed',{workId:gameId,playthroughId:row.id,action:'created',status:row.status});
    return { ...row, minutesPlayed: 0 };
  };
  return transaction?apply(transaction):getDb().transaction(apply);
}

async function ownedPlaythrough(tx: Transaction, userId: string, id: string) {
  await requireFeatureInTransaction(tx,userId,'game');
  const [row] = await tx.select().from(gamePlaythroughs)
    .where(and(eq(gamePlaythroughs.id, id), eq(gamePlaythroughs.userId, userId))).for('update');
  if (!row) throw new DomainError('Playthrough not found.', 404, 'not_found');
  return row;
}

/** Serialize each account/title command so a retry cannot manufacture a second play. */
async function lockGameProgress(tx:Transaction,userId:string,gameId:string){
  await requireFeatureInTransaction(tx,userId,'game');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`game-progress:${userId}:${gameId}`},0))`);
  const [game]=await tx.select({id:games.id}).from(games).where(eq(games.id,gameId));
  if(!game)throw new DomainError('Game not found.',404,'not_found');
}
export async function markGamePlayed(userId:string,gameId:string,raw:unknown){
  uuid(userId);uuid(gameId);const input=v.parse(markGamePlayedSchema,raw);
  return getDb().transaction(async tx=>{
    await lockGameProgress(tx,userId,gameId);
    const [current]=await tx.select().from(gamePlaythroughs).where(and(eq(gamePlaythroughs.userId,userId),eq(gamePlaythroughs.gameId,gameId),input.playthroughId?eq(gamePlaythroughs.id,input.playthroughId):undefined)).orderBy(desc(gamePlaythroughs.createdAt),desc(gamePlaythroughs.id)).limit(1).for('update');
    if(input.playthroughId&&!current)throw new DomainError('Playthrough not found.',404,'not_found');
    if(current)return updatePlaythrough(userId,current.id,{status:'completed',progressPercent:100,...input.completedAt?{completedAt:input.completedAt}:{}},tx);
    const [row]=await tx.insert(gamePlaythroughs).values({userId,gameId,platform:input.platform,status:'completed',progressPercent:100,completedAt:input.completedAt?new Date(input.completedAt):new Date()}).returning();
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'game.changed',{workId:gameId,playthroughId:row.id,action:'created',status:row.status});
    return row;
  });
}
export async function startGameReplay(userId:string,gameId:string,raw:unknown){
  uuid(userId);uuid(gameId);const input=v.parse(startGameReplaySchema,raw);
  return getDb().transaction(async tx=>{
    await lockGameProgress(tx,userId,gameId);
    const [current]=await tx.select().from(gamePlaythroughs).where(and(eq(gamePlaythroughs.userId,userId),eq(gamePlaythroughs.gameId,gameId))).orderBy(desc(gamePlaythroughs.createdAt),desc(gamePlaythroughs.id)).limit(1).for('update');
    if(current?.repeat&&['in-progress','paused'].includes(current.status))return current;
    return createPlaythrough(userId,gameId,{...input,status:'in-progress',repeat:true},tx);
  });
}

export async function updatePlaythrough(userId: string, id: string, raw: unknown, transaction?: Transaction) {
  uuid(userId); uuid(id);
  const { completedAt: date, ...input } = v.parse(playthroughUpdateSchema, raw);
  const apply=async(tx:Transaction)=>{
    const current = await ownedPlaythrough(tx, userId, id);
    const status = input.status ?? current.status;
    const now = new Date();
    const startedAt = status === 'in-progress' ? current.startedAt ?? now : current.startedAt;
    const completedAt = status === 'completed' ? date ? new Date(date) : current.completedAt ?? now : null;
    if (status === current.status && (input.progressPercent ?? current.progressPercent) === current.progressPercent &&
      startedAt === current.startedAt && completedAt?.getTime() === current.completedAt?.getTime()) return current;
    const [row] = await tx.update(gamePlaythroughs).set({
      ...input,
      startedAt,
      completedAt,
      updatedAt: now,
    }).where(eq(gamePlaythroughs.id, id)).returning();
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'game.changed',{workId:current.gameId,playthroughId:id,action:'updated',status:row.status,progressPercent:row.progressPercent});
    return row;
  };
  return transaction?apply(transaction):getDb().transaction(apply);
}

export async function logGameSession(userId: string, id: string, raw: unknown, transaction?: Transaction) {
  uuid(userId); uuid(id);
  const input = v.parse(gameSessionInputSchema, raw);
  const playedAt = new Date(input.playedAt);
  const apply=async(tx:Transaction)=>{
    const current = await ownedPlaythrough(tx, userId, id);
    // Check retries before lifecycle: completing the playthrough must not invalidate a retry.
    const [existing] = await tx.select().from(gameSessions).where(eq(gameSessions.id, input.id));
    if (existing) {
      if (existing.playthroughId !== id || existing.minutesPlayed !== input.minutesPlayed ||
        existing.playedAt.getTime() !== playedAt.getTime() || existing.note !== (input.note ?? null))
        throw new DomainError('This session ID is already in use.', 409, 'session_conflict');
      return existing;
    }
    if (!['planned', 'in-progress'].includes(current.status))
      throw new DomainError('Resume this playthrough or start another before logging play time.', 409, 'inactive_playthrough');
    const [session] = await tx.insert(gameSessions).values({ ...input, playedAt, playthroughId: id })
      .onConflictDoNothing().returning();
    if (!session) throw new DomainError('This session ID is already in use.', 409, 'session_conflict');
    await tx.update(gamePlaythroughs).set({
      status: 'in-progress',
      startedAt: !current.startedAt || playedAt < current.startedAt ? playedAt : current.startedAt,
      updatedAt: new Date(),
    }).where(eq(gamePlaythroughs.id, id));
    await enqueueCollectionProjectionInTransaction(tx,userId);
    await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'game.changed',{workId:current.gameId,playthroughId:id,sessionId:session.id,action:'session',minutesPlayed:session.minutesPlayed,playedAt:session.playedAt.toISOString()});
    return session;
  };
  return transaction?apply(transaction):getDb().transaction(apply);
}

export async function playthroughSummary(userId:string,id:string){
  uuid(userId);uuid(id);await requireFeature(userId,'game');const db=getDb();
  const [playthrough]=await db.select(playthroughFields).from(gamePlaythroughs).where(and(eq(gamePlaythroughs.id,id),eq(gamePlaythroughs.userId,userId)));
  if(!playthrough)throw new DomainError('Playthrough not found.',404,'not_found');
  const [totals]=await db.select({total:count()}).from(gameSessions).where(eq(gameSessions.playthroughId,id));
  return {...playthrough,total:totals.total};
}
export async function playthroughDetails(userId:string,id:string,requestedPage=1){
  v.parse(pageNumberSchema,requestedPage);const playthrough=await playthroughSummary(userId,id),db=getDb();
  const {page,pages}=pagination(playthrough.total,requestedPage);
  const sessions=await db.select().from(gameSessions).where(eq(gameSessions.playthroughId,id))
    .orderBy(desc(gameSessions.playedAt),desc(gameSessions.id)).limit(PAGE_SIZE).offset((page-1)*PAGE_SIZE);
  return {...playthrough,sessions,page,pages};
}

/** Local play-time correction preserves playthrough status, dates and progress. */
export async function removeGameSession(userId:string,id:string,sessionId:string){
  uuid(userId);uuid(id);uuid(sessionId);
  return getDb().transaction(async tx=>{
    const current=await ownedPlaythrough(tx,userId,id);
    const removed=await tx.delete(gameSessions).where(and(eq(gameSessions.id,sessionId),eq(gameSessions.playthroughId,id))).returning({id:gameSessions.id});
    if(removed.length){
      await enqueueCollectionProjectionInTransaction(tx,userId);
      await (await import('#lib/server/public-api/webhooks.server.js')).emitWebhook(tx,userId,'game.changed',{workId:current.gameId,playthroughId:id,sessionId,action:'session_removed'});
    }
    return {removed:removed.length>0};
  });
}

/** Refresh provider-owned metadata while retaining the game's ID and all private playthroughs. */
export async function importIgdbMetadata(metadata: import('../../providers/igdb/adapter.server').IgdbGame, parentKnown=true) {
  const { category, provider, externalId, identities: linked = [], parent,relationship,ports:_ports,tasteFeatures,catalogueFacts,...values } = metadata;
  // Embedded parent fields omit the parent's own parent relation. Only a full
  // root observation may revoke that work's previous verified relationship.
  const parentGame=parent?await importIgdbMetadata(parent,false):null;
  const identities=[{provider,externalId},...linked];
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(73001621)`);
    const keys = [...new Set(identities.map(i=>`game:${i.provider}:${i.externalId}`))].sort();
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(k,0))
      from jsonb_array_elements_text(${JSON.stringify(keys)}::jsonb) with ordinality as locks(k,n) order by n`);
    const match = sql`(${sql.join(identities.map(i=>sql`(provider=${i.provider} and external_id=${i.externalId})`),sql` or `)})`;
    const known = await tx.select().from(gameExternalIds).where(match);
    if(new Set(known.map(i=>i.gameId)).size>1)throw new DomainError('Verified game identities refer to different records. Review the mapping.',409,'identity_conflict');
    const identity=known[0];
    let game: typeof games.$inferSelect;
    if (identity) {
      [game] = await tx.update(games).set({ ...values, ...(catalogueFacts ? {catalogueFacts:mergedIgdbFacts(sql`${catalogueFacts}::jsonb`)} : {}), updatedAt: new Date() })
        .where(eq(games.id, identity.gameId)).returning();
    } else {
      [game] = await tx.insert(games).values({...values,catalogueFacts}).returning();
    }
    const missing = identities.filter(id=>!known.some(row=>row.provider===id.provider && row.externalId===id.externalId));
    if (missing.length) {
      await tx.insert(gameExternalIds).values(missing.map(id=>({gameId:game.id,...id}))).onConflictDoNothing();
      const linked = await tx.select().from(gameExternalIds).where(match);
      if (linked.length!==keys.length || linked.some(row=>row.gameId!==game.id))
        throw new DomainError('This game identity changed. Retry the import.',409,'identity_conflict');
    }
    await tx.insert(workFeatures).values({workId:game.id,provider,features:tasteFeatures}).onConflictDoUpdate({
      target:[workFeatures.workId,workFeatures.provider],set:{features:tasteFeatures,updatedAt:new Date()},
      setWhere:sql`${workFeatures.features} is distinct from excluded.features`,
    });
    if(parentGame&&relationship&&!await linkGameVariant(tx,game.id,parentGame.id,relationship,provider))throw new DomainError('Game relationships conflict. Review the mapping.',409,'identity_conflict');
    else if(parentKnown)await tx.delete(gameVariants).where(and(eq(gameVariants.gameId,game.id),eq(gameVariants.provider,provider),sql`${gameVariants.kind} is null`));
    return { ...game, category, identities };
  });
}

/** Borrow only presentation fields from a verified main game; retain the variant's identity/title. */
export async function gamePresentationMetadata(ids:string[],records?:GameCardWork[],viewerId:string|null=null){
  if(!ids.length)return new Map<string,typeof games.$inferSelect>();
  const db=getDb(),rows=records??await db.select(gameCardColumns).from(games).where(sql`${games.id} in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)})`);
  if(!rows.length)return new Map<string,typeof games.$inferSelect>();
  const roots=await db.execute<{id:string;root_id:string;platforms:string[];version_count:number;playtest_only:boolean;available:boolean;collected:boolean;artwork:import('#lib/artwork.js').ArtworkImages|null;steam_gallery:GalleryAsset[]|null}>(sql`
   select g.id,coalesce(g.group_root_id,g.id) as root_id,
    (select catalogue_facts->'artwork' from games where id=coalesce(g.group_root_id,g.id)) as artwork,
    (select catalogue_facts->'steamGallery' from games where id=coalesce(g.group_root_id,g.id)) as steam_gallery,
    ${viewerId?ownedGameAvailable(viewerId,'g'):sql`false`} as available,
    ${viewerId?sql`exists(select 1 from tracking_state t where t.user_id=${viewerId} and t.media_id=coalesce(g.group_root_id,g.id) and t.collected)`:sql`false`} as collected,
    array(select distinct p from games m cross join unnest(m.platforms) p where (m.group_root_id=coalesce(g.group_root_id,g.id) or m.id=coalesce(g.group_root_id,g.id)) order by p) as platforms,
    (select count(*)::int from games m where (m.group_root_id=coalesce(g.group_root_id,g.id) or m.id=coalesce(g.group_root_id,g.id))) as version_count,
    ${viewerId?sql`not exists(select 1 from games m left join game_variants v on v.game_id=m.id where (m.group_root_id=coalesce(g.group_root_id,g.id) or m.id=coalesce(g.group_root_id,g.id)) and v.kind is distinct from 'playtest' and ${ownedGameAvailable(viewerId,'m',false)})`:sql`false`} as playtest_only
   from games g where g.id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)})`);
  const rootIds=[...new Set(Array.from(roots,row=>row.root_id))];
  const rootRows=await db.select(gameCardColumns).from(games).where(sql`${games.id} in (${sql.join(rootIds.map(id=>sql`${id}::uuid`),sql`,`)})`);
  const preferences=await presentationPreferences(viewerId,rootIds);
  const byId=new Map(rootRows.map(row=>[row.id,row]));
  const summary=new Map(Array.from(roots,row=>[row.id,row]));
  return new Map(rows.map(game=>{
   const group=summary.get(game.id)!,root=byId.get(group.root_id)??game,preference=preferences.get(root.id),steam=gameArtwork(group.steam_gallery??[]);
   return [game.id,{...game,title:root.title,posterPath:root.posterPath??game.posterPath,backdropPath:steam.backdrop??root.backdropPath??game.backdropPath,
    overview:root.overview??game.overview,genres:root.genres,developers:root.developers,publishers:root.publishers,
    groupId:root.id,platforms:group.platforms,versionCount:group.version_count,playtestOnly:group.playtest_only,available:group.available,collected:group.collected,artwork:{...group.artwork,...steam.logo?{logo:steam.logo}:{},...preference?.artwork},
    ...(preference?{title:preference.title??root.title,posterPath:preference.posterPath??root.posterPath,backdropPath:preference.backdropPath??steam.backdrop??root.backdropPath}:{})}];
  }));
}
