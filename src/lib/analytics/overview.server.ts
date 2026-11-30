import {sql} from 'drizzle-orm';
import {actorWhere, discoveryPlayEvidence, periodWhere, rows, titleItem, type Context} from './report-context.server';
import type {AnalyticsReport} from './reports';

// Supplement consumption highlights with signals from other stages of the same journey.
export async function overviewHighlights(c:Context,report:AnalyticsReport) {
  if(c.medium!=='all'&&c.medium!=='watch')return;
  if(c.admin&&!c.owner){
    const played=discoveryPlayEvidence(c);
    const [requests,opened]=await Promise.all([
      rows<{id:string;n:number;kind:string}>(sql`select r.media_id id,count(*)::int n,m.kind from media_requests r join media m on m.id=r.media_id
        where ${periodWhere(c,sql`r.created_at`)} group by r.media_id,m.kind order by n desc,id limit 1`),
      rows<{id:string;missed:number;viewers:number}>(sql`with eligible as(select distinct on(d.user_id,d.work_id) d.* from analytics_discovery_outcomes d
        join works w on w.id=d.work_id and w.category='screen' where ${periodWhere(c,sql`d.opened_at`)} order by d.user_id,d.work_id,d.opened_at)
        select work_id id,count(*) filter(where not ${played})::int missed,
        count(*)::int viewers from eligible where mature group by work_id having count(*) filter(where not ${played})>0 order by missed desc,viewers desc,id limit 1`),
    ]);
    const extras=[];
    if(requests[0]){
      const item=titleItem(requests[0].id,'',requests[0].n+(requests[0].n===1?' request':' requests'),'Most requested '+(requests[0].kind==='show'?'series':'title'));
      extras.push(item);
    }
    if(opened[0]){
      const item=titleItem(opened[0].id,'',opened[0].missed+' of '+opened[0].viewers+(opened[0].viewers===1?' profile':' profiles'),'Opened without a play in seven days');
      item.target={report:'discovery',workId:opened[0].id};
      extras.push(item);
    }
    report.highlights=[...report.highlights.slice(0,1),...extras,...report.highlights.slice(1)].slice(0,4);
  }else if(c.evidence!=='reported'){
    const work=report.highlights.find(h=>h.detail==='Watching')?.target?.workId;
    if(!work)return;
    const spans=await rows<{duration:number;played:number}>(sql`with versions as (select edition,duration_seconds,range_agg(intervals) coverage from analytics_coverage a
      where a.work_id=${work}::uuid and ${actorWhere(c,sql`a.user_id`)} and ${periodWhere(c,sql`a.day::timestamp at time zone 'UTC'`)} group by edition,duration_seconds)
      select duration_seconds duration,(select sum(upper(part)-lower(part)) from unnest(coverage) part)::int played from versions limit 2`);
    if(spans.length===1&&spans[0].duration>0){
      const h=report.highlights.find(i=>i.target?.workId===work)!;
      h.value+=' · '+Math.min(100,Math.round(100*spans[0].played/spans[0].duration))+'% watched';
    }
  }
}
