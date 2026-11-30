import { AppError } from '#lib/server/security/errors.js';
import { sql } from 'drizzle-orm';
import type { SessionUser } from '#lib/server/auth/index.js';
import { historyReport, summaryReport } from './activity-reports.server';
import { popularityReport } from './popularity-reports.server';
import { requestReport } from './request-reports.server';
import { discoveryReport, readingMetrics, reliabilityReport, sharingReport } from './engagement-reports.server';
import { actorWhere, emptyReport, factsWhere, hydrateTitles, reportContext, rows } from './report-context.server';
import { overviewHighlights } from './overview.server';
import { analyticsPolicy } from './policy.server';

export async function analyticsReport(actor:SessionUser|null,params:URLSearchParams,now=new Date()){
  const c=reportContext(actor,params,now),policy=await analyticsPolicy();
  if(c.work&&c.managed){
    const allowed=await rows<{id:string}>(sql`select id from works where id=${c.work}::uuid and coast_category_enabled(${c.userId}::uuid,category)
      and coast_managed_work_visible(${c.userId}::uuid,id)`);
    if(!allowed.length)throw new AppError(404,'This title is unavailable in your library.');
  }
  if(!policy.since){
    const titles={overview:c.admin?'Library activity':'Your activity',popularity:c.owner?'Title rankings':'Library rankings',title:'Title history',requests:'Request outcomes',discovery:'Discovery',
      habits:'Habits',sharing:c.admin?'Shared links':'Your shared links',reliability:'Playback reliability',activity:c.admin?'Profile activity':'Your history'};
    const empty=emptyReport(c,titles[c.report]);
    empty.coverage='Local analytics collection has not been enabled.';return empty;
  }
  let report;
  switch(c.report){
    case 'overview':case 'habits':
      report=await summaryReport(c,c.report==='habits');
      if(c.medium==='all'||c.medium==='read')report.metrics.push(...await readingMetrics(c));
      if(c.report==='overview'&&(c.medium==='all'||c.medium==='watch')){
        const [requests]=await Promise.all([requestReport(c),overviewHighlights(c,report)]);
        report.groups.unshift({title:'Request outcomes · '+c.window+' days',items:requests.metrics,display:'request-outcomes'});
      }
      break;
    case 'title':case 'activity':report=await historyReport(c);break;
    case 'popularity':report=await popularityReport(c);break;
    case 'requests':report=await requestReport(c);break;
    case 'discovery':report=await discoveryReport(c);break;
    case 'sharing':report=await sharingReport(c);break;
    case 'reliability':report=await reliabilityReport(c);break;
  }
  if(c.admin&&c.owner){
    const [profile]=await rows<{username:string}>(sql`select username from users where id=${c.owner}::uuid`);
    report.scopeLabel=profile?.username??'Unavailable profile';
  }
  const periods=await rows<{started_at:string;ended_at:string|null}>(sql`select started_at,ended_at from analytics_periods
    where started_at<${c.end}::timestamptz and (ended_at is null or ended_at>coalesce(${c.start}::timestamptz,'-infinity'::timestamptz))
    order by started_at`);
  if(c.report==='reliability' && c.admin){
    const sources=await rows<{provenance:string;first:string|null;last:string|null;undated:number}>(sql`
      select f.provenance,min(f.occurred_at) filter(where f.date_known) first,max(f.occurred_at) filter(where f.date_known) last,
        count(*) filter(where not f.date_known)::int undated from analytics_retained_facts f join works w on w.id=f.work_id
      where ${factsWhere(c)} group by f.provenance order by f.provenance`);
    if(sources.length)report.groups.push({title:'Source records in this period',items:sources.map(s=>({
      label:s.provenance,value:s.first && s.last?new Date(s.first).toISOString().slice(0,10)+' – '+new Date(s.last).toISOString().slice(0,10):'Dates unknown',
      detail:s.undated?s.undated+' records without a known date':undefined
    }))});
    const sync=await rows<{provider:string;connections:number;completed:number;last:string|null}>(sql`
      select i.provider,count(distinct p.id)::int connections,count(distinct p.id) filter(where s.completed_at is not null)::int completed,
        max(s.completed_at) last from provider_connections p join provider_instances i on i.id=p.instance_id
        left join sync_checkpoints s on s.connection_id=p.id where p.status='connected' and ${actorWhere(c,sql`p.user_id`)}
        group by i.provider order by i.provider`);
    if(sync.length)report.groups.push({title:'Latest provider scans',items:sync.map(s=>({
      label:s.provider,value:s.completed+' of '+s.connections+' connections with a completed scan',date:s.last?new Date(s.last).toISOString():undefined
    }))});
    if(periods.length)report.groups.push({title:'Local collection intervals',items:periods.map(p=>({
      label:new Date(p.started_at).toISOString().slice(0,10),value:p.ended_at?'Paused '+new Date(p.ended_at).toISOString().slice(0,10):'Collecting'
    }))});
  }
  const gap=periods.length>1 || (periods.length===1 && periods[0].ended_at && new Date(periods[0].ended_at).getTime()<Date.parse(c.end));
  const incompleteStart=c.start===null||Date.parse(c.start)<Date.parse(policy.since);
  if(!periods.length && ['requests','discovery','reliability','sharing'].includes(c.report)){
    report.metrics=[];report.groups=[];report.highlights=[];
    report.coverage='There was no optional analytics collection in this period.';
  }
  report.coverage=[report.coverage,gap?'Collection was paused during this period. Counts include observed intervals only.':'',
    incompleteStart?'Discovery and measured coverage are available only after collection began.':'',(policy.enabled?'Local observation began ':'Collection paused · first enabled ')+new Date(policy.since).toISOString().slice(0,10)+'. Earlier history uses available source records.'].filter(Boolean).join(' ');
  await hydrateTitles([...report.highlights,...report.metrics,...report.groups.flatMap(g=>g.items)],c.userId,c.managed);
  return report;
}
