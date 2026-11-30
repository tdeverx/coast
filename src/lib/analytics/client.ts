import { observationSurfaces, type AnalyticsObservation, type MediaIdentity, type ObservationInput } from './observations';

let actor: string | null | undefined;
let session = '';
let queue: AnalyticsObservation[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let sending = false, generation = 0, retry = 0;
const listeners = new Set<() => void>();
const impressions = new Set<string>();
let lastSelection: {key:string;id:string;at:number;journeyId?:string;surface:ObservationInput['surface']} | undefined;
let search: {query:string;id:string;resultState:'pending'|'partial'|'complete';resultCount?:number;committed?:boolean;resultFinal?:boolean} | undefined;
let searchJourney: string | undefined;
let lastCommittedSearch: string | undefined;
let shareNoticePeriod: string | null = null;
export function noteShareDisclosure(period:string|null) { shareNoticePeriod=period; }
export function shareDisclosureShown(period:string|null|undefined) { return !!period && shareNoticePeriod===period; }
let visit = '';
let detail: {key:string;id:string;journeyId?:string} | undefined;
const endpoint = '/api/v1/analytics/events';

// Self-hosted HTTP on a LAN can provide getRandomValues without randomUUID.
function observationId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]! & 15) | 64;
  bytes[8]=(bytes[8]! & 63) | 128;
  const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

export function collectionActive() { return actor !== undefined; }
export function whenCollectionChanges(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function configureCollection(next: string | null | undefined) {
  if (actor === next) return;
  if (next !== undefined && !globalThis.crypto?.getRandomValues) return;
  generation++;
  clearTimeout(timer); timer = undefined; sending = false; retry = 0;
  queue = []; actor = next; session = next === undefined ? '' : observationId();
  visit = ''; detail=undefined; impressions.clear(); lastSelection = undefined; search = undefined; searchJourney = undefined; lastCommittedSearch=undefined;
  for (const fn of listeners) fn();
}
export function analyticsVisit(path: string) {
  if (visit === path) return;
  visit = path; detail=undefined; impressions.clear(); search = undefined; searchJourney = undefined; lastCommittedSearch=undefined;
  // A regular navigation can be the continuation of the previous card selection.
}
export function surface(): NonNullable<ObservationInput['surface']> {
  const name = location.pathname.split('/')[1];
  return observationSurfaces.find(value => value === name) ?? 'direct';
}
function schedule(delay: number) {
  if (timer || sending || !queue.length) return;
  timer = setTimeout(() => { timer = undefined; void flushObservations(); }, delay);
}
export async function flushObservations() {
  if (sending || !queue.length || actor === undefined) return;
  const revision = generation, events = queue.slice(0, 25);
  sending = true;
  try {
    const response = await fetch(endpoint, {method:'POST', credentials:'same-origin', keepalive:true, headers:{'content-type':'application/json'},body:JSON.stringify({version:1,actorId:actor,events})});
    if (generation !== revision) return;
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      const result=await response.json().catch(()=>null);
      if(generation!==revision)return;
      if(result?.enabled===false){configureCollection(undefined);return;}
    }
    if (response.ok || response.status >= 400 && response.status < 500 && response.status !== 429) {
      queue.splice(0, events.length); retry = 0;
    } else retry++;
  } catch { if (generation === revision) retry++; }
  finally {
    if (generation === revision) { sending = false; schedule(retry ? Math.min(60_000, 1000 * 2 ** Math.min(retry,6)) : 0); }
  }
}
export function observe(input: ObservationInput, id?: string) {
  if (actor === undefined || queue.length >= 500) return;
  id ??= observationId();
  queue.push({...input, id, sessionId:session, occurredAt:new Date().toISOString()});
  schedule(queue.length >= 25 ? 0 : 2000);
  return id;
}
export function impression(identity:MediaIdentity, shelf:string, position?:number, from=surface()) {
  const key = [from,shelf,identity.workId??identity.mediaKey].join('|');
  if (!collectionActive() || impressions.has(key) || impressions.size>=20_000) return;
  if (observe({type:'impression',...identity,surface:from,shelf,position})) impressions.add(key);
}
export function prepareSearch(query:string,resultState:'pending'|'partial'|'complete',resultCount?:number) {
  if (!collectionActive()) return;
  query = query.trim().slice(0,200);
  if (!query) { search = undefined; return; }
  if (search?.query !== query) {searchJourney=undefined;search = {id:observationId(),query,resultState,resultCount};}
  else {
    Object.assign(search,{resultState,resultCount});
    if (search.committed && !search.resultFinal && resultState !== 'pending') {
      if (observe({type:'search_result',surface:'search',parentId:search.id,journeyId:searchJourney,resultState,resultCount})) search.resultFinal = true;
    }
  }
}
export function commitSearch() {
  if (!search || search.committed || !collectionActive()) return;
  searchJourney ??= observationId();
  if (observe({type:'search',query:search.query,resultState:search.resultState,resultCount:search.resultCount,parentId:lastCommittedSearch,journeyId:searchJourney,surface:'search'},search.id)) {lastCommittedSearch=search.id;search.committed = true;search.resultFinal = search.resultState!=='pending';}
}
export function selectMedia(identity:MediaIdentity, reason:ObservationInput['reason'], shelf?:string, position?:number, from=surface()) {
  if (!collectionActive()) return;
  if (from === 'search') commitSearch();
  const journeyId = from === 'search' && search ? searchJourney : observationId();
  const id = observe({type:'select', ...identity,reason,surface:from,shelf,position,journeyId,parentId:from==='search'?search?.id:undefined});
  if (id) lastSelection = {id,key:identity.workId??identity.mediaKey!,at:Date.now(),surface:from,journeyId};
}
export function recordDetail(identity:MediaIdentity) {
  const source=takeOrigin(identity);
  const journeyId=source.journeyId ?? observationId();
  const id=observe({type:'detail_open',...identity,surface:'details',...source,journeyId});
  if(id)detail={key:identity.workId??identity.mediaKey!,id,journeyId};
}
export function leaveDetail(){detail=undefined;}
export function takeOrigin(identity:MediaIdentity, parentWorkId?:string) {
  const source=lastSelection;
  lastSelection=undefined;
  const key=identity.workId??identity.mediaKey;
  if (!source || Date.now()-source.at > 60_000 || (source.key!==key && (!parentWorkId || source.key!==parentWorkId))) {
    return detail && (detail.key===key || !!parentWorkId && detail.key===parentWorkId) ? {parentId:detail.id,journeyId:detail.journeyId,surface:'details' as const} : {};
  }
  return {parentId:source.id,journeyId:source.journeyId,surface:source.surface};
}

/** Only acknowledged, user-initiated changes can extend a selection journey. */
export function actionAttribution(path:string,body:unknown,method:string) {
  if (!collectionActive() || method !== 'POST' || !body || typeof body !== 'object') return;
  const values=body as Record<string,unknown>;
  let workId=values.mediaId, reason:ObservationInput['reason'];
  if (path==='requests') reason='request';
  else if (path==='tracking' && values.value===true && (values.action==='watchlist' || values.action==='favourite')) reason=values.action;
  else if (path==='up-next' && values.queued===true) reason='queue';
  else if (path.startsWith('collection/') && values.collected===true) {workId=path.slice(11);reason='collection';}
  else if (/^lists\/[\da-f-]{36}\/items$/i.test(path) && values.restorePosition===undefined) reason='list';
  if (!reason || typeof workId!=='string' || !/^[\da-f-]{36}$/i.test(workId)) return;
  const revision=generation, id=workId, origin=takeOrigin({workId:id}), from=origin.surface??surface();
  if(from==='search')commitSearch();
  const parentId=origin.parentId??(from==='search'?search?.id:undefined);
  const journeyId=origin.journeyId??(from==='search'?searchJourney:undefined);
  return (result:unknown)=>{
    if(generation!==revision || (result && typeof result==='object' && 'added' in result && result.added===false))return;
    observe({type:reason==='request'?'request_submit':'save',workId:id,reason,surface:from,parentId,journeyId});
  };
}
