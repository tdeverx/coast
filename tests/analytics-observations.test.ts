import {describe,it,expect,afterEach,spyOn} from 'bun:test';
import { mediaIdentity, parseAnalyticsBatch } from '#lib/analytics/observations.js';
import { beginAttempt, attachAttempt, playbackObservation, coverageDelta } from '#lib/analytics/playback-client.js';
import { configureCollection,prepareSearch,commitSearch,flushObservations,observe,selectMedia,recordDetail,actionAttribution,shareDisclosureShown,noteShareDisclosure } from '#lib/analytics/client.js';

const profile=crypto.randomUUID(),workId=crypto.randomUUID();
const common={id:crypto.randomUUID(),sessionId:crypto.randomUUID(),occurredAt:new Date().toISOString()};
const parse=(event:unknown)=>parseAnalyticsBatch({version:1,actorId:profile,events:[event]});
describe('bounded analytics evidence',()=>{
 it('uses verified catalogue routes without retaining arbitrary URLs or profile names',()=>{
   const base=new URL('https://coast.example/');
   expect(mediaIdentity('/media/'+workId+'?section=activity',base)).toEqual({workId});
   expect(mediaIdentity('/media/openlibrary/OL42W',base)).toEqual({mediaKey:'openlibrary:OL42W'});
   expect(mediaIdentity('/profile/someone',base)).toBeUndefined();
   expect(mediaIdentity('https://other.example/media/'+workId,base)).toBeUndefined();
 });
 it('rejects arbitrary properties, guest share events and out-of-range footage',()=>{
   expect(()=>parse({...common,type:'impression',workId,surface:'library',rawUrl:'something'})).toThrow();
   expect(()=>parse({...common,type:'share_start',workId})).toThrow();
   expect(()=>parse({...common,type:'play_first_frame',workId})).toThrow();
   expect(()=>parse({...common,type:'play_coverage',workId,viewingId:workId,durationSeconds:10,intervals:[[2,20]]})).toThrow();
   expect(parse({...common,type:'play_coverage',workId,viewingId:workId,durationSeconds:10,intervals:[[2,9]]})).toHaveLength(1);
 });
 it('never fills a gap caused by seeking and counts replayed seconds once',()=>{
   expect(coverageDelta([[0,20],[60,80]],[[0,15]])).toEqual([[15,20],[60,80]]);
   expect(coverageDelta([[0,20],[60,80]],[[0,20],[60,80]])).toEqual([]);
   expect(coverageDelta([[0,80]],[[0,20],[60,80]])).toEqual([[20,60]]);
 });
});
describe('browser collection',()=>{
 afterEach(()=>configureCollection(undefined));
 it('updates a pending search without counting a filter change or keystroke as another search',async()=>{
   const transport=spyOn(globalThis,'fetch').mockResolvedValue(new Response(null,{status:204}));
   try {
     configureCollection(profile);prepareSearch('unsubmitted draft','pending');
     prepareSearch('Moon','pending');commitSearch();prepareSearch('Moon','complete',3);commitSearch();
     prepareSearch('Moon','complete',1);
     await flushObservations();
     const body=JSON.parse(String(transport.mock.calls[0]?.[1]?.body));
     expect(body.events.map((e:any)=>e.type)).toEqual(['search','search_result']);
     expect(body.events[0].query).toBe('Moon');expect(body.events[1].resultCount).toBe(3);
     expect(body.events[1].parentId).toBe(body.events[0].id);
   } finally {transport.mockRestore();}
 });
 it('links selections, details, confirmed saves and the first frame of an episode to the original show',async()=>{
   const transport=spyOn(globalThis,'fetch').mockResolvedValue(new Response(null,{status:204}));
   try {
     const show=crypto.randomUUID(), source={id:crypto.randomUUID(),mediaId:workId,mediaType:'video'};
     configureCollection(profile);
     selectMedia({workId:show},'detail','continue',3,'for-you');
     recordDetail({workId:show});
     const apply=actionAttribution('tracking',{mediaId:show,action:'watchlist',value:true},'POST');
     apply?.({ok:true});
     const attempt=beginAttempt(workId,undefined,show);
     attachAttempt(attempt,source);playbackObservation(source,'play_first_frame');
     playbackObservation(source,'play_exit','stopped',119);
     await flushObservations();
     const events=JSON.parse(String(transport.mock.calls[0]?.[1]?.body)).events;
     expect(events.map((e:any)=>e.type)).toEqual(['select','detail_open','save','play_attempt','play_first_frame','play_exit']);
     expect(new Set(events.map((e:any)=>e.journeyId)).size).toBe(1);
     expect(events[4].parentId).toBe(events[3].id);expect(events[5].reason).toBe('under_minimum');
   } finally {transport.mockRestore();}
 });
 it('classifies an exit before the first frame only once and stops capture if the server withdraws the policy',async()=>{
   const transport=spyOn(globalThis,'fetch').mockResolvedValue(Response.json({accepted:0,enabled:false}));
   try {
     configureCollection(profile);
     const source={id:crypto.randomUUID(),mediaId:workId};
     attachAttempt(beginAttempt(workId),source);
     playbackObservation(source,'play_exit','stopped',0);playbackObservation(source,'play_exit','stopped',0);
     await flushObservations();
     const events=JSON.parse(String(transport.mock.calls[0]?.[1]?.body)).events;
     expect(events.map((e:any)=>e.type)).toEqual(['play_attempt','play_exit']);
     expect(events[1].reason).toBe('before_frame');
     expect(observe({type:'detail_open',workId})).toBeUndefined();
   } finally {transport.mockRestore();}
 });
 it('scopes disclosure to the current collection period and separates search refinements from their selections',async()=>{
   expect(shareDisclosureShown(undefined)).toBe(false);
   noteShareDisclosure('period-a');
   expect(shareDisclosureShown('period-a')).toBe(true);expect(shareDisclosureShown('period-b')).toBe(false);
   noteShareDisclosure(null);
   const transport=spyOn(globalThis,'fetch').mockResolvedValue(new Response(null,{status:204}));
   try {
     configureCollection(profile);
     prepareSearch('moon','complete',2);commitSearch();
     prepareSearch('moonrise','complete',1);selectMedia({workId},'detail','search',1,'search');
     await flushObservations();
     const [first,second,selected]=JSON.parse(String(transport.mock.calls[0]?.[1]?.body)).events;
     expect(first.journeyId).not.toBe(second.journeyId);expect(second.parentId).toBe(first.id);
     expect(selected.parentId).toBe(second.id);expect(selected.journeyId).toBe(second.journeyId);
   }finally{transport.mockRestore();}
 });
 it('discards pending observations on profile switch or policy disable',async()=>{
   const transport=spyOn(globalThis,'fetch').mockResolvedValue(new Response(null,{status:204}));
   try {
     configureCollection(profile);observe({type:'detail_open',workId});
     configureCollection(crypto.randomUUID());await flushObservations();
     configureCollection(undefined);observe({type:'detail_open',workId});await flushObservations();
     expect(transport).not.toHaveBeenCalled();
   } finally {transport.mockRestore();}
 });
});
