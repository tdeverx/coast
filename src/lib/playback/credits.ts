export type PlaybackSegment={type:string;start:number;end:number};
export type PlaybackChapter={start:number;/** It is named after the credits. */credits?:true};
export type CreditsBoundary={completionAt:number;autoplayAt:number;outros:{start:number;end:number}[];reason:'none'|'terminal'|'later-content'|'ambiguous'};
// Sampling/tick noise is not a new scene. Longer tails and separate phases are.
const tolerance=2,maxSegments=256,maxChapters=512;
/** Provider markers are evidence, not a guarantee that every unlabelled stinger is known. */
export function classifyCredits(duration:number,segments?:readonly PlaybackSegment[],chapters?:readonly PlaybackChapter[]):CreditsBoundary{
 const normal=Number.isFinite(duration)&&duration>0?duration*.9:Infinity;
 const fallback:CreditsBoundary={completionAt:normal,autoplayAt:normal,outros:[],reason:'none'};
 if(!Number.isFinite(duration)||duration<=0||!segments?.length)return fallback;
 if(segments.length>maxSegments)return {...fallback,autoplayAt:duration,reason:'ambiguous'};
 const valid=(s:PlaybackSegment)=>typeof s.type==='string'&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start&&s.end<=duration+tolerance;
 if(segments.some(s=>!valid(s)))return {...fallback,autoplayAt:duration,reason:'ambiguous'};
 const validChapters=chapters===undefined||chapters.length>maxChapters?undefined:chapters.every(c=>Number.isFinite(c.start)&&c.start>=0&&c.start<=duration+tolerance)?chapters:undefined;
 const ordered=segments.filter(s=>s.type==='Outro').map(s=>({start:s.start,end:Math.min(duration,s.end)})).sort((a,b)=>a.start-b.start||a.end-b.end);
 if(!ordered.length)return fallback;
 const groups:{start:number;end:number;extent:number;ambiguous:boolean}[]=[];
 for(const s of ordered){
  const previous=groups.at(-1);
  // Strict overlap only: never combine adjacent credits or bridge a content gap.
  if(previous&&s.start<previous.extent){previous.start=Math.max(previous.start,s.start);previous.ambiguous ||= Math.abs(previous.end-s.end)>tolerance;previous.end=Math.min(previous.end,s.end);previous.extent=Math.max(previous.extent,s.end);}
  else groups.push({...s,extent:s.end,ambiguous:false});
 }
 const outros=groups.filter(g=>g.end>g.start).map(({start,end})=>({start,end}));
 const first=outros.find(s=>s.start>0);
 if(!first)return {...fallback,autoplayAt:duration,reason:'ambiguous'};
 const completionAt=first.start;
 const last=groups.at(-1)!;
 const later=last.end<duration-tolerance||segments.some(s=>s.type!=='Outro'&&s.end>last.start+tolerance&&s.start<duration-tolerance)||
  validChapters?.some(c=>c.start>last.start+tolerance&&c.start<duration-tolerance);
 if(later)return {completionAt,autoplayAt:duration,outros,reason:'later-content'};
 if(validChapters===undefined||last.ambiguous||last.end<=last.start)
  return {completionAt,autoplayAt:duration,outros,reason:'ambiguous'};
 return {completionAt,autoplayAt:last.start,outros,reason:'terminal'};
}
/** What people call the chapter their credits are in: "Credits", "End Credits", "12. Closing credits". One about a scene in or after them is not that. */
export const namesCredits=(name?:string|null)=>/^(?:\d+\s*[.:)-]\s*)?(?:(?:end|ending|closing|final)\s+)?credits$/i.test(name?.trim()??'');
// by hand: how far in the closing credits begin at the earliest, as those at the start can have the same name
const closing=.75;
/** The credits as a chapter names them, up to the chapter after it, for a file its server marked none in. */
export function creditsFromChapters(duration:number,segments:readonly PlaybackSegment[],chapters:readonly PlaybackChapter[]=[]):PlaybackSegment[]{
 if(!Number.isFinite(duration)||duration<=0||segments.some(({type})=>type==='Outro'))return [...segments];
 const ordered=[...chapters].sort((a,b)=>a.start-b.start),at=ordered.findLastIndex(({credits,start})=>!!credits&&start>=duration*closing&&start<duration);
 return at<0?[...segments]:[...segments,{type:'Outro',start:ordered[at]!.start,end:Math.min(duration,ordered[at+1]?.start??duration)}];
}
// by hand: seconds after the credits that are still the end of the file and not a scene
const tail=10;
/**
 * The closing credits someone is in now, and where they stop. Unlike `terminal` these may have a scene after them: then they stop there, and
 * nothing may go on by itself. Credits with an intro or a recap after them belong to the first of a few episodes in one file.
 */
export function closingCredits(credits:CreditsBoundary,at:number,duration:number,segments:readonly PlaybackSegment[]=[]):{start:number;end:number}|undefined{
 const last=credits.outros.at(-1);
 if(!last||last.start<=0||at<last.start||at>=duration||segments.some(s=>(s.type==='Intro'||s.type==='Recap')&&s.start>=last.start))return;
 const end=duration-last.end<=tail?duration:last.end;
 return at<end?{start:last.start,end}:undefined;
}
