import { expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import type { SessionUser } from '../src/lib/server/auth';
import { changeAnalyticsPolicy } from '../src/lib/analytics/policy.server';
import { recordObservations } from '../src/lib/analytics/events.server';
import { maintainAnalytics } from '../src/lib/analytics/maintenance.server';
import { analyticsReport } from '../src/lib/analytics/report.server';
import type { AnalyticsObservation } from '../src/lib/analytics/observations';

const uuid = () => crypto.randomUUID();

test.skipIf(process.env.COAST_DB_TEST !== '1')('discovery follows only explicit same-profile and same-session paths, and retained guest counts expire separately', async () => {
  const db = getSql(), analyst = {id:uuid(),username:'analyst',role:'admin',settings:{}} as SessionUser;
  const other = {...analyst,id:uuid(),username:'member',role:'user'} as SessionUser;
  const first = uuid(), second = uuid(), session = uuid(), journey = uuid();
  await db`insert into users(id,username,role) values(${analyst.id},${analyst.username},'admin'),(${other.id},${other.username},'user')`;
  await db`insert into media(id,title,kind) values(${first},'Moon','movie'),(${second},'The Fall','movie')`;
  await changeAnalyticsPolicy({enabled:true,retentionDays:1});
  await db`update analytics_periods set started_at=now()-interval '4 days'`;
  let at = Date.now() - 30_000;
  function event(type:AnalyticsObservation['type'],rest:Partial<AnalyticsObservation>={}):AnalyticsObservation {
    return {id:uuid(),type,sessionId:session,workId:first,occurredAt:new Date(at++).toISOString(),surface:'search',...rest};
  }
  const query = event('search',{workId:undefined,query:'moon',resultCount:3,resultState:'complete',journeyId:journey});
  const selection = event('select',{parentId:query.id,journeyId:journey,position:1});
  const detail = event('detail_open',{parentId:selection.id,journeyId:journey});
  const refine = event('search',{workId:undefined,query:'moon film',resultCount:1,resultState:'complete',parentId:query.id,journeyId:uuid()});
  const unrelated = event('search',{workId:undefined,query:'other search',resultCount:1,resultState:'complete',journeyId:journey});
  const otherSelection = event('select',{workId:second,parentId:unrelated.id,journeyId:journey});
  const denied = event('search',{workId:undefined,query:'different tab',resultCount:2,resultState:'complete',parentId:query.id,sessionId:uuid()});
  await recordObservations({userId:analyst.id},[query,selection,detail,refine,unrelated,otherSelection,denied,event('impression'),
    event('save',{parentId:detail.id,reason:'watchlist'}),event('save',{parentId:detail.id,reason:'favourite'}),event('request_submit',{parentId:selection.id,reason:'request'}),
    event('request_submit',{workId:second,parentId:otherSelection.id,reason:'request'}),event('save',{workId:second,parentId:otherSelection.id,reason:'queue',sessionId:uuid()})]);
  await recordObservations({userId:other.id},[event('request_submit',{parentId:selection.id,reason:'request'})]);
  const visitor = uuid(), otherVisitor = uuid();
  await recordObservations({userId:null,guestId:visitor},[event('impression'),event('detail_open')]);
  await recordObservations({userId:null,guestId:otherVisitor},[event('impression')]);
  await maintainAnalytics();
  const get = (params = '') => analyticsReport(analyst,new URLSearchParams('report=discovery&period=all&'+params));
  const title = await get('workId='+first);
  expect(title.highlights[0].label).toBe('Moon');
  expect(title.metrics.find(x=>x.label==='Confirmed saves')?.value).toBe('2');
  expect(title.metrics.find(x=>x.label==='Submitted requests')?.value).toBe('1');
  expect(title.metrics.find(x=>x.label==='Submitted searches')).toBeUndefined();
  const terms = title.groups.find(g=>g.title==='Retained searches leading here')!.items;
  expect(terms.map(i=>i.label)).toEqual(['moon']);
  expect(terms[0].detail).toContain('1 reformulated');
  expect(terms[0].detail).toContain('1 with selections');
  const link=terms[0].target!;
  expect(link.group).toBe('journey-'+query.id);
  const passage=await get('workId='+first+'&group='+link.group);
  const steps=passage.groups[0].items;
  expect(steps.map(step=>step.value)).toEqual(['moon','Selected','Opened details','moon film','Saved','Saved','Submitted request']);
  expect((await get('scope=admin&profileId='+other.id+'&group='+link.group)).groups[0].items).toEqual([]);
  expect((await get('scope=admin&group='+link.group)).groups[0].items).toHaveLength(steps.length);
  const outcome = title.groups.find(g=>g.title==='Selection outcomes')!.items[0];
  expect(outcome.detail).toBe('Position 1 · 1 led to saves · 1 led to requests');
  expect((await get('workId='+second)).groups.find(g=>g.title==='Selection outcomes')!.items[0].detail).toContain('0 led to saves');
  expect(title.groups.find(g=>g.title==='Anonymous browsing')).toBeUndefined();
  const anonymous = async () => (await get('scope=admin&workId='+first)).groups.find(g=>g.title==='Anonymous browsing')!.items;
  expect((await anonymous()).find(i=>i.label==='Retained guest sessions')?.value).toBe('2');
  await db`update analytics_events set occurred_at=now()-interval '2 days' where guest_id=${visitor}`;
  await db`update analytics_events set occurred_at=now()-interval '2 days' where id=${query.id}`;
  expect((await get('group='+link.group)).groups[0].items).toEqual([]);
  const retained = await anonymous();
  expect(retained.find(i=>i.label==='Retained guest sessions')?.value).toBe('1');
  expect(retained.find(i=>i.label==='Visible impressions')?.value).toBe('2');
});

test.skipIf(process.env.COAST_DB_TEST !== '1')('party reports distinguish hosts, confirmed participants, invitations and measured reading', async () => {
  const db=getSql(), host={id:uuid(),username:'room-host',role:'user',settings:{}} as SessionUser;
  const guest={...host,id:uuid(),username:'room-guest',role:'admin'} as SessionUser, invited=uuid(),room=uuid(),film=uuid();
  await db`insert into users(id,username,role) values(${host.id},${host.username},'user'),(${guest.id},${guest.username},'admin'),(${invited},'unaccepted','user')`;
  await db`insert into media(id,title,kind) values(${film},'Party movie','movie')`;
  await db`insert into synced_rooms(id,host_id,media_id,media_type,duration_seconds) values(${room},${host.id},${film},'video',3500)`;
  await db`insert into synced_participants(room_id,user_id,joined,heartbeat_at) values
    (${room},${host.id},true,now()),(${room},${guest.id},false,now()),(${room},${invited},false,null)`;
  await changeAnalyticsPolicy({enabled:true});
  const report=async(actor:SessionUser,query:string)=>analyticsReport(actor,new URLSearchParams('period=all&'+query));
  const member=await report(guest,'report=sharing');
  expect(member.groups.find(g=>g.title==='Coast watch parties')?.items.map(i=>i.value)).toEqual(['0','1']);
  const system=await report(guest,'scope=admin&report=sharing');
  expect(system.groups.find(g=>g.title==='Coast watch parties')?.items.map(i=>i.value)).toEqual(['1','1','1']);
  await db`insert into analytics_daily(day,user_id,actor_key,subject_key,kind,surface,shelf,evidence,occurrences,active_seconds)
    values(current_date,${guest.id},${guest.id},'reader','read_activity','details','','browser',1,60)`;
  const measured=await report(guest,'evidence=observed');
  expect(measured.metrics.find(i=>i.label==='Active reading')?.value).toBe('1 min');
  const reported=await report(guest,'evidence=reported');
  expect(reported.metrics.some(i=>i.label==='Active reading')).toBe(false);
});

test.skipIf(process.env.COAST_DB_TEST !== '1')('overview and discovery rank unplayed openings using the selected playback evidence', async () => {
  const db = getSql();
  const admin: SessionUser = { id: uuid(), role: 'admin', username: 'mixed-evidence', email: null, settings: {} };
  const member = uuid(), both = uuid(), directlyPlayed = uuid(), period = uuid();
  await db`insert into users(id,username,role) values(${admin.id},${admin.username},'admin'),(${member},'second-viewer','user')`;
  await db`insert into media(id,title,kind) values(${both},'Mixed evidence','movie'),(${directlyPlayed},'Direct evidence','movie')`;
  await db`insert into analytics_periods(id,started_at,ended_at) values(${period},'2001-02-01','2001-03-01')`;
  await db`insert into analytics_openings(user_id,work_id,day,opened_at,period_id) values
    (${admin.id},${both},'2001-02-05','2001-02-05',${period}),(${member},${both},'2001-02-05','2001-02-05',${period}),
    (${admin.id},${directlyPlayed},'2001-02-05','2001-02-05',${period})`;
  await db`insert into analytics_facts(kind,source_id,user_id,work_id,occurred_at,date_known,provenance,observed,seconds,repeated)
    select 'video',gen_random_uuid(),user_id,work_id,'2001-02-06'::timestamptz,true,'playback',true,180,false
    from analytics_openings where period_id=${period}
    union all select 'watch',gen_random_uuid(),user_id,work_id,'2001-02-06',true,'trakt',false,null,false
    from analytics_openings where period_id=${period} and work_id=${both}`;
  const reports = async (report: string) => analyticsReport(admin, new URLSearchParams({
    scope: 'admin', period: 'custom', from: '2001-02-01', to: '2001-02-28', evidence: 'reported', report,
  }));
  const overview = await reports('overview');
  const highlight = overview.highlights.find(item => item.detail === 'Opened without a play in seven days');
  expect(highlight).toMatchObject({ target: { workId: directlyPlayed }, value: '1 of 1 profile' });
  const discovery = await reports('discovery');
  const openings = discovery.groups.find(group => group.title === 'Opened without a play within seven days');
  expect(openings?.items.map(item => [item.target?.workId, item.value])).toEqual([
    [directlyPlayed, '1 of 1 profile'], [both, '0 of 2 profiles'],
  ]);
});
