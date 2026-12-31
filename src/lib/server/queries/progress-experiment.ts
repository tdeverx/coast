import * as v from 'valibot';
import {and, eq, inArray, ne, sql} from 'drizzle-orm';
import {categoryEnabled} from '#lib/experimental.js';
import {progressExperimentSchema,progressExperimentTabs,profileProgressExperimentTabs, type ProgressExperimentContent} from '#lib/progress-experiment.js';
import {progressOptionsSchema} from '#lib/progress.js';
import {heardAlone} from '#lib/audiobooks/access.server.js';
import {audiobookCards} from '#lib/audiobooks/query.server.js';
import {workCards} from '#lib/collection/query.server.js';
import {getFeatureConfig} from '../features';
import {homeLimit} from '../auth/home-limits.server';
import {getDb} from '../db';
import * as s from '../db/schema';
import {listCandidateIds,savedProgressPresence} from './lists';
import {enabledCategories} from '../experimental';
import {createScreenProgressPlanning,decorateProgressCards,gameProgressRecency,mediumProgressIds,nonScreenProgressPresence,readingProgressIds,readingProgressRecency,screenProgressPlan,screenProgressPresent} from './progress';
import {hasPermittedWorkSource,permittedWorkSources} from './media';
import {viewingRecency} from './viewing-recency';
import {rewatchBoundary} from '#lib/core/tracking/rewatch.server.js';
import {pagination, PAGE_SIZE} from './pagination';
import {ROW_BATCH_SIZE} from '#lib/page-window.js';
import {withReadCancellation} from '../db/read-cancellation';
import {profileProgressPresence,screenProgressHistoryIds} from './profile';
import {progressOrder} from './progress-order';
import {pausedProgressPage,pausedProgressPresent} from './paused-progress';

type ReadOptions={preview?:boolean;signal?:AbortSignal;viewerId?:string;/** Whose cards they are, where that isn't `viewerId`: the page of a managed profile is read as that profile. */cardsFor?:string;segments?:'overview'|'profile';/** Audiobooks that are no book Coast knows too. Only new Coast has a page for those, and only their owner sees them. */heard?:boolean};

/** Shared Progress row: select eligible IDs across enabled media before hydrating one page. */
export async function progressExperimentData(userId:string, raw:unknown, {preview=false,signal,viewerId=userId,cardsFor=viewerId,segments,heard=false}:ReadOptions={}):Promise<ProgressExperimentContent> {
  return withReadCancellation(signal,()=>progressExperimentRead(userId,raw,{preview,signal,viewerId,cardsFor,segments,heard:heard&&userId===viewerId&&cardsFor===viewerId}));
}
async function progressExperimentRead(userId:string,raw:unknown,{preview,signal,viewerId,cardsFor,segments,heard}:ReadOptions&{preview:boolean;viewerId:string;cardsFor:string}):Promise<ProgressExperimentContent>{
  signal?.throwIfAborted();
  const requested=v.parse(progressExperimentSchema,raw);
  if(!segments&&requested.view==='paused')return {...requested,...await pausedProgressPage(userId,viewerId,requested,preview,signal,cardsFor)};
  const config=await getFeatureConfig(viewerId);
  signal?.throwIfAborted();
  const planning=segments?createScreenProgressPlanning(userId,viewerId,true):undefined;
  const availableViews=segments?await progressExperimentPresence(userId,viewerId,requested.category,config,planning!,segments,heard):undefined;
  signal?.throwIfAborted();
  const options=availableViews?.length&&!availableViews.includes(requested.view)
    ? {...requested,view:availableViews[0],kind:'all' as const,scope:'all' as const,page:1}
    : requested;
  const segmentSummary=availableViews?{availableViews}:{};
  if(availableViews?.length===0)return {...options,...segmentSummary,items:[],total:0,page:1,pages:1};
  if(options.view==='paused')return {...options,...segmentSummary,...await pausedProgressPage(userId,viewerId,options,preview,signal,cardsFor)};
  const saved=options.view==='watchlist'||options.view==='favourites';
  if(saved&&!keepsLater(config))return {...options,...segmentSummary,items:[],total:0,page:1,pages:1};
  const history=options.view==='finished'||options.view==='dropped';
  const view=options.view==='continue'?'watching':'up-next';
  const base=v.parse(progressOptionsSchema,{view:history?options.view:view,scope:options.scope});
  const wants=(category:string)=>(!options.category||options.category===category)&&!saved&&categoryEnabled(config,category)&&(options.kind==='all'||(category==='screen'?['movie','show'].includes(options.kind):category==='reading'?['book','comic'].includes(options.kind):options.kind==='game'));
  const [screen,games,reading,screenHistory]=await Promise.all([
    wants('screen')&&!history?screenProgressPlan(userId,base,viewerId,{firstEpisode:options.view==='next',sortByActivity:false,planning}):undefined,
    wants('game')?mediumProgressIds(userId,{...base,category:'game'},viewerId,config):[],
    wants('reading')?readingProgressIds(userId,{...base,category:'reading',kind:options.kind==='book'||options.kind==='comic'?options.kind:'all'},viewerId,config):[],
    wants('screen')&&history?screenProgressHistoryIds(userId,viewerId,options.view==='finished'?'watched':'dropped'):[],
  ]);
  signal?.throwIfAborted();
  const candidates=saved?await listCandidateIds(userId,{view:options.view,category:options.category??'all',filter:'to-watch',scope:options.scope,kind:options.kind},viewerId)
    : [...new Set([...(screen?.allIds??[]),...screenHistory,...games,...reading])];
  signal?.throwIfAborted();
  const alone=heard&&options.view==='continue'&&wants('reading')&&options.kind!=='comic'&&categoryEnabled(config,'book')?heardAlone(userId):undefined;
  if(!candidates.length&&!alone)return {...options,...segmentSummary,items:[],total:0,page:1,pages:1};
  const section=saved?options.view==='favourites'?'favourites':'collection':'progress';
  // The answer is the same for every title of a category, so ask once per category instead of once per title.
  const sharedCategory=(shared:string)=>sql`${s.works.category}=any(array(select category from unnest(array['screen','music','game','book','comic']) category
    where social_visible(${userId}::uuid,${viewerId}::uuid,${shared},category)))`;
  const where=and(
    sql`${s.works.id}=any(${`{${candidates.join(',')}}`}::uuid[])`,enabledCategories(sql`${s.works.category}`,config),
    ne(s.works.category,'music'),
    options.category===undefined?undefined:options.category==='reading'?inArray(s.works.kind,['book','comic']):eq(s.works.category,options.category),
    sharedCategory(section),
    options.view==='next'?sharedCategory('collection'):undefined,
    options.kind==='all'?undefined:options.kind==='show'?inArray(s.works.kind,['show','season','episode']):eq(s.works.kind,options.kind),
    options.scope==='available'?hasPermittedWorkSource(cardsFor,options.category):undefined,
    await homeLimit(viewerId,sql`${s.works.id}`),
  );
  const found=sql`(select ${s.works.id} as id,null::timestamptz as heard_at from ${s.works} left join ${s.media} on ${s.media.id}=${s.works.id} where ${where}${alone?sql` union all ${alone}`:sql``}) found`;
  const [count]=await getDb().select({total:sql<number>`count(*)::int`}).from(found);
  signal?.throwIfAborted();
  const pageSize=preview?ROW_BATCH_SIZE:PAGE_SIZE;
  const {page,pages}=pagination(count.total,options.page,pageSize);
  if(!count.total)return {...options,...segmentSummary,items:[],total:0,page,pages};
  // Row previews consume twenty cards; expanded pages retain the shared sixty-card boundary.
  const visible=await getDb().select({id:sql<string>`found.id`}).from(found)
    .leftJoin(s.works,eq(s.works.id,sql`found.id`))
    .orderBy(progressOrder(options.order,userId,sql`found.id`)??(saved
      ? sql`(select t.updated_at from tracking_state t where t.user_id=${userId} and t.media_id=${s.works.id}) desc nulls last`
      : sql`greatest(
        case ${s.works.category}
          when 'screen' then greatest(${rewatchBoundary(userId,sql`${s.works.id}`)},${viewingRecency(userId,sql`coalesce((select e.show_id from episodes e where e.media_id=${s.works.id}),${s.works.id})`)},
            ${history?sql`(select ${options.view==='finished'?sql`coalesce(t.last_watched_at,t.updated_at)`:sql`t.updated_at`} from tracking_state t where t.user_id=${userId} and t.media_id=${s.works.id})`:sql`null::timestamptz`})
          when 'game' then ${gameProgressRecency(userId,sql`${s.works.id}`,options.view)}
          else ${readingProgressRecency(userId,sql`${s.works.id}`,options.view)}
        end,
        ${options.view==='next'?sql`(select n.created_at from up_next n where n.user_id=${userId} and n.media_id=${s.works.id})`:sql`null::timestamptz`},found.heard_at
      ) desc nulls last`),sql`found.id`).limit(pageSize).offset((page-1)*pageSize);
  signal?.throwIfAborted();
  const presentation = options.view==='continue' || options.view==='next' ? options.view : options.view==='dropped' ? undefined : 'saved';
  const visibleIds=visible.map(row=>row.id);
  const [cards,playable]=await Promise.all([workCards(userId,cardsFor,visibleIds,!saved,presentation),
    options.scope==='available'||options.category==='reading'?undefined:permittedWorkSources(cardsFor,visibleIds,options.category)]);
  // What is no book Coast knows has a card of its own.
  const byId=new Map(cards.map(card=>[('workId' in card?card.workId:undefined)??card.id,card]));
  const audio=alone?await audiobookCards(userId,visibleIds.filter(id=>!byId.has(id))):[];
  for(const card of audio)byId.set(card.id,card);
  let items=audio.length?visibleIds.flatMap(id=>byId.get(id)??[]):cards;
  signal?.throwIfAborted();
  const readingIds:string[]=[];
  for(const item of items){
    // readingCards already separates access to the file from access to a recording.
    if(item.kind==='book'||item.kind==='comic')readingIds.push(item.id);
    else item.available=playable?.has(('workId' in item?item.workId:undefined)??item.id)??true;
  }
  if(readingIds.length){
    // Use verified, already-saved containers for this page; never fetch a provider per card.
    const groups=await getDb().selectDistinctOn([s.readingGroupMembers.workId],{workId:s.readingGroupMembers.workId,id:s.readingGroups.id,title:s.readingGroups.title})
      .from(s.readingGroupMembers).innerJoin(s.readingGroups,eq(s.readingGroups.id,s.readingGroupMembers.groupId))
      .where(sql`${s.readingGroupMembers.workId}=any(${`{${readingIds.join(',')}}`}::uuid[])`).orderBy(s.readingGroupMembers.workId,s.readingGroups.title,s.readingGroups.id);
    signal?.throwIfAborted();
    const byWork=new Map<string,typeof groups[number]>();
    for(const group of groups)if(!byWork.has(group.workId))byWork.set(group.workId,group);
    items=items.map(item=>{
      const group=byWork.get(item.id);
      return group?{...item,captionSubtitle:group.title,captionSubtitleHref:`/media/reading-collection/${group.id}`}:item;
    });
  }
  if(screen||history){
    const screenItems=items.filter((item):item is import('#lib/ui/types.js').MediaView=>!('href' in item));
    decorateProgressCards(screenItems,screen?.sequenceById??new Map(),history?options.view:view);
    const decorated=new Map(screenItems.map(item=>[item.id,item]));
    items=items.map(item=>decorated.get(item.id)??item);
  }
  return {...options,...segmentSummary,items,total:count.total,page,pages};
}

/** Whether they keep things for later at all. A home can leave that out for a profile. */
const keepsLater=(config:Awaited<ReturnType<typeof getFeatureConfig>>)=>!config.homeOwnerId||!!config.homeParts?.later;

async function progressExperimentPresence(
  userId:string,viewerId:string,category:ProgressExperimentContent['category'],config:Awaited<ReturnType<typeof getFeatureConfig>>,
  planning:ReturnType<typeof createScreenProgressPlanning>,segments:'overview'|'profile',heard=false,
):Promise<NonNullable<ProgressExperimentContent['availableViews']>> {
  const screen=(!category||category==='screen')&&categoryEnabled(config,'screen');
  const [continuing,next,other,paused,history,saved]=await Promise.all([
    screen?screenProgressPresent(userId,viewerId,'watching',planning):false,
    screen?screenProgressPresent(userId,viewerId,'up-next',planning,true):false,
    nonScreenProgressPresence(userId,viewerId,category,config,segments==='profile',heard),
    pausedProgressPresent(userId,viewerId,category),
    screen&&segments==='profile'?profileProgressPresence(userId,viewerId):undefined,
    keepsLater(config)?savedProgressPresence(userId,viewerId,category??'all',config,segments==='overview'):undefined,
  ]);
  const present:Partial<Record<ProgressExperimentContent['view'],boolean>>={
    continue:continuing||other.continue,next:next||other.next,paused,finished:history?.finished||other.finished,dropped:history?.dropped||other.dropped,...saved,
  };
  return (segments==='profile'?profileProgressExperimentTabs:progressExperimentTabs)
    .map(tab=>tab.value as ProgressExperimentContent['view']).filter(view=>present[view]);
}
