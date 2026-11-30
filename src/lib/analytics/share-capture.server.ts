import { recordShareDelivery, recordShareObservation } from './events.server';

/** Optional analytics must never delay serving a resource or advancing share progress. */
export function websiteShareEvidence(shareId:string,viewerId:string,type:'share_open'|'share_start',id:string) {
  void recordShareObservation({shareId,viewerId,type,id}).catch(()=>{});
}

const seen=new Set<string>();
export function externalDeliveryEvidence(request:Request, shareId:string, playbackId:string) {
  if(request.method!=='GET' || seen.has(playbackId)) return;
  const purpose=[request.headers.get('purpose'),request.headers.get('sec-purpose'),request.headers.get('x-purpose')].join(' ');
  const agent=request.headers.get('user-agent')??'';
  if(/prefetch|prerender|preview/i.test(purpose) || /bot\b|crawler|spider|facebookexternalhit|slack-imgproxy|discordbot|linkpreview/i.test(agent)) return;
  // The stream calls this only after a complete signed media segment reaches EOF.
  // Keep the playback ID alone. The database is the idempotence boundary across workers.
  return ()=>{
    if(seen.has(playbackId))return;
    seen.add(playbackId);
    if(seen.size>4096)seen.delete(seen.values().next().value!);
    void recordShareDelivery(shareId,playbackId).catch(()=>seen.delete(playbackId));
  };
}
