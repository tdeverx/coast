import { collectionActive, observe, takeOrigin, whenCollectionChanges } from './client';
import type { ObservationInput } from './observations';

type Source = {id:string;mediaId:string;mediaType?:string;shareId?:string};
type Attempt = {id?:string;journeyId?:string;workId:string;framed:boolean;closed:boolean;replacing:boolean;scope:number};
const attached = new Map<string,Attempt>();
let scope=0;
whenCollectionChanges(()=>{scope++;attached.clear();});

export function beginAttempt(workId:string, previous?:string, groupId?:string) {
  if (!collectionActive()) return;
  const old = previous && attached.get(previous);
  if (old) {old.replacing=true;return old;}
  const origin=takeOrigin({workId},groupId);
  const id=observe({type:'play_attempt',workId,...origin});
  return id ? {id,journeyId:origin.journeyId,workId,framed:false,closed:false,replacing:false,scope} : undefined;
}
export function attachAttempt(attempt:Attempt|undefined,source:Source) {
  if (!attempt || attempt.scope!==scope || source.shareId) return;
  attempt.replacing=false;attached.set(source.id,attempt);
  while(attached.size>32) attached.delete(attached.keys().next().value!);
}
export function resumeObservedSession(source:Source) {
  if (!collectionActive() || source.shareId || attached.has(source.id)) return;
  // A handoff resumes an existing logical viewing. Its original attempt and first frame already happened.
  attachAttempt({workId:source.mediaId,framed:true,closed:false,replacing:false,scope},source);
}
export function preparationFailed(attempt:Attempt|undefined, cancelled:boolean) {
  if (!attempt || attempt.scope!==scope) return;
  attempt.replacing=false;
  observe({type:cancelled?'play_exit':'play_failure',workId:attempt.workId,parentId:attempt.id,journeyId:attempt.journeyId,reason:cancelled?'cancelled':'prepare'});
}
export function playbackObservation(source:Source,type:'play_first_frame'|'play_exit'|'play_failure'|'music_skip',reason?:ObservationInput['reason'],playedSeconds?:number) {
  const attempt=attached.get(source.id);
  if (!attempt || source.shareId || !collectionActive()) return;
  if (type==='play_first_frame') {if (attempt.framed) return;attempt.framed=true;}
  if (type === 'play_exit') {
    if (attempt.closed || attempt.replacing) return;
    attempt.closed = true;
    if (!attempt.framed) reason = 'before_frame';
    else if (reason === 'stopped' && source.mediaType === 'video' && playedSeconds !== undefined && playedSeconds < 120) reason = 'under_minimum';
  }
  observe({type,workId:source.mediaId,viewingId:source.id,parentId:attempt.id,journeyId:attempt.journeyId,reason});
}
export type Span=[number,number];
/** Native played ranges already exclude seek gaps. Only emit newly covered whole seconds. */
export function coverageDelta(ranges:Span[],previous:Span[]):Span[] {
  const delta:Span[]=[];
  for (const [start,end] of ranges) {
    let cursor=start;
    for (const [seenStart,seenEnd] of previous) {
      if (seenEnd<=cursor) continue;
      if (seenStart>=end) break;
      if (seenStart>cursor) delta.push([cursor,seenStart]);
      cursor=Math.max(cursor,seenEnd);
      if (cursor>=end) break;
    }
    if (cursor<end) delta.push([cursor,end]);
  }
  return delta;
}
export function playbackCoverage() {
  let owner='',seen:Span[]=[];
  return (source:Source,ranges:TimeRanges|undefined,duration:number)=>{
    if (!ranges || !Number.isFinite(duration) || duration<=0 || duration>2_592_000 || source.shareId || !collectionActive()) return;
    if (owner!==source.id) {owner=source.id;seen=[];}
    const next:Span[]=[];
    for(let i=0;i<ranges.length;i++){
      const start=Math.ceil(ranges.start(i)),end=Math.min(duration,Math.floor(ranges.end(i)));
      if(end>start)next.push([start,end]);
    }
    const delta=coverageDelta(next,seen);
    const attempt=attached.get(source.id);
    if (attempt) for(let i=0;i<delta.length;i+=32) observe({type:'play_coverage',workId:source.mediaId,viewingId:source.id,parentId:attempt.id,journeyId:attempt.journeyId,durationSeconds:duration,intervals:delta.slice(i,i+32)});
    seen=next;
  };
}
