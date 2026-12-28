import { sql, type SQL } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import type { SessionUser } from '#lib/server/auth/index.js';
import { requireAnalyticsAdmin } from './access.server';
import { AppError } from '#lib/server/security/errors.js';
import { analyticsReports, popularityRankings, type AnalyticsReport, type AnalyticsItem } from './reports';
import { tmdbArtwork } from '#lib/providers/tmdb/artwork.js';
import { comicCoverUrl } from '#lib/reading/cover.js';

export const pageSize = 24;
const dayMs = 86_400_000;
const datePattern = /^\d{4}-\d\d-\d\d$/;
const idPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
export function reportContext(actor: SessionUser | null, params: URLSearchParams, now = new Date()) {
  const user = requireAnalyticsAdmin(actor);
  function option<T extends string>(key: string, values: readonly T[], fallback: T): T {
    const value = params.get(key) ?? fallback;
    if (!values.includes(value as T)) throw new AppError(400, 'Invalid analytics '+key+'.');
    return value as T;
  }
  function id(key: string) {
    const value=params.get(key);
    if(value!==null && !idPattern.test(value))throw new AppError(400,'Invalid analytics identifier.');
    return value;
  }
  function date(key: string) {
    const value=params.get(key) ?? '';
    if(!datePattern.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value)
      throw new AppError(400,'Choose a valid date.');
    return Date.parse(value);
  }
  const admin = option('scope',['personal','admin'],'personal')==='admin';
  const profile=id('profileId');
  if(!admin && profile && profile!==user.id)throw new AppError(403,'This report belongs to another profile.');
  const owner=admin?profile:user.id, work=id('workId');
  const report=option('report',analyticsReports,'overview');
  if(report==='title'&&!work)throw new AppError(400,'Choose a title.');
  const period=option('period',['7d','30d','year','all','month','custom'],'30d');
  let end=Date.parse(now.toISOString().slice(0,10))+dayMs, start: number|null=null;
  let periodLabel='All time';
  if(period==='month'){
    const month=params.get('month')??now.toISOString().slice(0,7);
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new AppError(400,'Choose a valid month.');
    start=Date.parse(month+'-01'); const next=new Date(start);next.setUTCMonth(next.getUTCMonth()+1);end=next.getTime();
    periodLabel=new Date(start).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  } else if(period==='custom'){
    start=date('from');end=date('to')+dayMs;if(start>=end)throw new AppError(400,'The end must follow the start.');
    periodLabel=new Date(start).toISOString().slice(0,10)+' – '+new Date(end-dayMs).toISOString().slice(0,10);
  } else if(period!=='all'){
    const days=period==='7d'?7:period==='30d'?30:365;start=end-days*dayMs;periodLabel='Last '+days+' days';
  }
  const page=Number(params.get('page')??1);
  if(!Number.isSafeInteger(page)||page<1||page>100000)throw new AppError(400,'Invalid analytics page.');
  const group=params.get('group')??'';
  if(group && !/^[a-z0-9_-]{1,85}$/i.test(group))throw new AppError(400,'Invalid analytics group.');
  return {admin,owner,work,userId:user.id,managed:!!user.access?.libraryOnly,report,period,periodLabel,group,page,offset:(page-1)*pageSize,
    ranking:option('ranking',popularityRankings,'audience'),medium:option('medium',['all','watch','listen','read','play'],'all'),
    evidence:option('evidence',['either','observed','reported'],'either'),window:Number(option('window',['7','30'],'30')),
    now:now.toISOString(), start:start===null?null:new Date(start).toISOString(),end:new Date(Math.min(end,now.getTime()+1)).toISOString()};
}
export type Context = ReturnType<typeof reportContext>;
export function periodWhere(c: Context, col: SQL, known?: SQL) {
  return sql`(${c.start?sql`${col} >= ${c.start}::timestamptz and`:sql``} ${col}<${c.end}::timestamptz)
    ${known && c.period!=='all'?sql`and ${known}`:sql``}`;
}
export const actorWhere=(c:Context,col:SQL)=>c.owner?sql`${col}=${c.owner}::uuid`:sql`true`;
export const mediumWhere=(c:Context,col:SQL)=>c.medium==='all'?sql`true`:c.medium==='read'?sql`${col} in ('book','comic')`:
  sql`${col}=${{watch:'screen',listen:'music',play:'game'}[c.medium]}`;
export const evidenceWhere=(c:Context,col:SQL)=>c.evidence==='either'?sql`true`:sql`${col}=${c.evidence==='observed'}`;
// An opening can have both kinds of evidence within its follow-up window.
export function discoveryPlayEvidence(c: Context) {
  if (c.evidence === 'reported') return sql`reported`;
  if (c.evidence === 'observed') return sql`observed`;
  return sql`(observed or reported)`;
}
export const factsWhere=(c:Context)=>sql`${actorWhere(c,sql`f.user_id`)} and ${periodWhere(c,sql`f.occurred_at`,sql`f.date_known`)}
  and ${mediumWhere(c,sql`w.category`)} and ${evidenceWhere(c,sql`f.observed`)}`;
// Expired player/reader sessions retain only a UTC-day contribution. Queries must respect its unit count and time precision.
export const activityTotals=sql`(select kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed,seconds,repeated,
    1 as occurrences,true as exact_time from analytics_facts
  union all select case kind when 'qualified_video' then 'video' when 'reading_session' then 'read' else 'short_video' end,
    null::uuid,user_id,work_id,day::timestamp at time zone 'UTC',true,'Daily summary',true,active_seconds,false,occurrences,false
    from analytics_daily where evidence='operational' and kind in ('qualified_video','short_video','reading_session'))`;
export const consumption=sql`(f.kind in ('watch','listen','read','game','book_complete','game_complete') or (f.kind='video' and f.seconds>=120))`;
export async function rows<T extends Record<string,unknown>>(query:SQL):Promise<T[]> {return Array.from(await getDb().execute<T>(query)) as T[];}
export function duration(seconds:number) {
  const mins=Math.floor(seconds/60);return mins>=60?Math.floor(mins/60)+'h '+mins%60+'m':mins+'m';
}
export function emptyReport(c:Context,title:string):AnalyticsReport{return {title,periodLabel:c.periodLabel,coverage:'',highlights:[],metrics:[],groups:[],page:c.page,hasMore:false};}
export function pageItems(r:AnalyticsReport,items:AnalyticsItem[]){r.hasMore ||=items.length>pageSize;return items.slice(0,pageSize);}
export function titleItem(work:string,label:string,value:string,detail?:string):AnalyticsItem {
  return {label,value,detail,target:{report:'title',workId:work}};
}
// Resolve artwork after ranking, with one bounded lookup for all the visible works.
export async function hydrateTitles(items:AnalyticsItem[], viewerId:string,managed=false) {
  const ids=[...new Set(items.flatMap(i=>i.target?.workId?[i.target.workId]:[]))];if(!ids.length)return;
  const meta=await rows<{id:string;title:string;image:string|null;aspect:NonNullable<AnalyticsItem['artworkAspect']>}>(sql`select w.id,coalesce(m.title,g.title,r.title,mu.title,'Unknown title') title,
    case when coalesce(m.backdrop_path,g.backdrop_path) is not null then 'landscape'
      when w.category='music' then 'square' else 'portrait' end aspect,
    coalesce(m.backdrop_path,m.poster_path,g.backdrop_path,g.poster_path,r.cover_url,
      (select '/api/v1/providers/'||pc.id||'/music/'||pi.external_id||'/artwork' from provider_items pi
       join provider_connections pc on pc.instance_id=pi.instance_id and pc.user_id=${viewerId}::uuid and pc.status='connected'
       where pi.media_id=w.id and (pi.snapshot->>'primaryImageTag') is not null limit 1)) image
    from works w left join media m on m.id=w.id left join games g on g.id=w.id left join reading_works r on r.id=w.id
    left join music_works mu on mu.id=w.id where w.id in (${sql.join(ids.map(id=>sql`${id}::uuid`),sql`,`)})
    and ${managed?sql`coast_category_enabled(${viewerId}::uuid,w.category) and coast_managed_work_visible(${viewerId}::uuid,w.id)`:sql`true`}`);
  const index=new Map(meta.map(row=>[row.id,row]));
  for(const item of items){
    const workId=item.target?.workId;
    if(!workId)continue;
    const m=index.get(workId);
    if(!m){item.label||='Unavailable title';delete item.target;continue;}
    if(!item.label)item.label=m.title;
    if(m.image)item.artworkAspect=m.aspect;
    // A managed profile is only handed pictures of its own library, so there it stays the address of the source.
    const image=managed?m.image:comicCoverUrl(m.image);
    if(image)item.artwork=tmdbArtwork(image,'w780')??(/^(https:\/\/|\/api\/)/.test(image)?image:undefined);
  }
}
