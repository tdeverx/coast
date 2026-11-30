import { popularityLabels, type AnalyticsReport } from '#lib/analytics/reports.js';

export function analyticsPreview(report: string | null, scenario: string, admin: boolean, ranking='audience'): AnalyticsReport {
  const base: AnalyticsReport = { title:admin ? 'Library activity' : 'Your activity', periodLabel:'November',
    highlights:[], metrics:[], groups:[], coverage:'Example activity from the selected period.', page:1, hasMore:false };
  if (scenario === 'sparse') return {...base, metrics:[{label:'Recorded watches',value:'1'}],
    highlights:[{label:'Moon',value:'1 recorded watch',detail:'Watching'}]};
  if (scenario === 'unavailable') return { ...base, coverage:'Detailed collection was paused during this period.' };
  if(report==='popularity'){
    const key=Object.hasOwn(popularityLabels,ranking)?ranking as keyof typeof popularityLabels:'audience';
    const sample={audience:'3 profiles',plays:'5 plays',repeats:'2 repeats',time:'3h 30m',interest:'9 openings',requests:'2 requests'};
    return {...base,title:admin?'Library rankings':'Title rankings',groups:[{title:popularityLabels[key],items:[{label:'Moon',value:sample[key],detail:'Rank 1'}]}]};
  }
  const requestOutcomes: AnalyticsReport['metrics'] = [
    {label:'Requester played',value:'12',fraction:.6,target:{report:'requests',group:'requester'}},
    {label:'Only others played',value:'3',fraction:.15,target:{report:'requests',group:'others'}},
    {label:'No recorded play',value:'5',fraction:.25,target:{report:'requests',group:'unplayed'}},
  ];
  if (report === 'requests') return {...base,title:'Request outcomes',metrics:requestOutcomes,metricsDisplay:'request-outcomes'};
  if (report === 'title') return { ...base, title:'Title history', groups:[{ title:'Timeline', items:[
    {label:'Requested',value:'Moon',date:'2026-10-26'}, {label:'Started playback',value:'Moon',date:'2026-11-02'},
  ] }] };
  if (report === 'discovery') return { ...base, title:'Discovery', metrics:[
    {label:'Details opened',value:'24'}, {label:'Submitted searches',value:'6'},
  ] };
  if (report === 'sharing') return { ...base, title:admin ? 'Shared links' : 'Your shared links',
    groups:[{title:'Issued links',items:[{label:'Moon', value:'2 guest admissions',detail:'1 verified start'}]}] };
  if (report === 'reliability') return { ...base, title:'Playback reliability', metrics:[
    {label:'Playback attempts',value:'15'}, {label:'First frames',value:'14'}, {label:'Failed starts or playback',value:'1'},
  ] };
  if (report === 'activity') return { ...base, title:admin ? 'Profile activity' : 'Your history',
    groups:[{title:'Timeline',items:[{label:'Opened details',value:'Moon',date:'2026-11-02'}]}] };
  const chart = [{label:'2026-11-02',value:4}, {label:'2026-11-09',value:2}, {label:'2026-11-16',value:5}, {label:'2026-11-23',value:3}];
  const groups: AnalyticsReport['groups'] = [{title:admin ? 'Weekly active profiles' : 'Weekly active days',
    chart, items:chart.map(point => ({label:point.label,value:String(point.value)}))}];
  if (report === 'habits') return { ...base, title:'Habits', groups,
    metrics:[{label:'Returns after a week away',value:'2'}, {label:'Saves followed by a play',value:'4 of 7'}] };
  const viewing = [10800, 6600, 14400, 13800].map((value, i) => ({
    label:chart[i].label, value, displayValue: Math.floor(value/3600)+'h '+Math.floor(value%3600/60)+'m',
  }));
  groups.push({title:'Measured viewing time', display:'viewing-time', chart:viewing,
    items:viewing.map(point=>({label:point.label,value:point.displayValue}))});
  if(admin)groups.unshift({title:'Request outcomes · 30 days',items:requestOutcomes,display:'request-outcomes'});
  return { ...base, highlights:[
    { label:'Moon', value:admin ? '18 viewers' : '2 sessions', detail:admin ? 'Widest audience' : 'You returned to', artwork:'/coast-mark.png', artworkAspect:'landscape',
      target:{report:'title',workId:'00000000-0000-4000-8000-000000000074'} },
    { label:'Little Simz', value:'12 listens', detail:'Listening activity' },
  ], metrics:[{ label:'Measured viewing time', value:'12h 40m', comparison:'8h 15m in the preceding period', target:{report:'habits'} }], groups };
}
