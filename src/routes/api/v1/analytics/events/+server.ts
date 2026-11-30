import { parseAnalyticsBatch } from '#lib/analytics/observations.js';
import { countRejectedBatch } from '#lib/analytics/health.server.js';
import { recordObservations } from '#lib/analytics/events.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { readJsonBody } from '#lib/server/security/request-body.js';
import type { RequestHandler } from './$types';

const headers = {'cache-control':'private, no-store'};
const cookie = 'coast_analytics_visit';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
let window = -1;
let volume = 0;
const counts = new Map<string,number>();

// This endpoint is intentionally best effort; bound queue/DB pressure without logging identities.
function admit(key:string, amount:number) {
  const minute=Math.floor(Date.now()/60_000);
  if (minute!==window) { counts.clear(); volume=0; window=minute; }
  const total=(counts.get(key)??0)+amount;
  if (total>1200 || volume+amount>60000) throw new AppError(429,'Analytics is busy. Retry shortly.');
  counts.set(key,total); volume+=amount;
}
export const POST: RequestHandler = async ({locals,request,cookies,url})=>{
  try {
    const input = await readJsonBody(request,64*1024,false);
    if (input.actorId !== (locals.user?.id??null)) throw new AppError(403,'The active profile has changed.');
    let events;
    try { events = parseAnalyticsBatch(input); }
    catch { throw new AppError(400,'Invalid analytics batch.'); }
    const existing = cookies.get(cookie);
    const guestId=existing && uuid.test(existing) ? existing : crypto.randomUUID();
    admit(locals.user?.id??guestId,events.length);
    const result=await recordObservations(locals.user?{userId:locals.user.id,libraryOnly:!!locals.user.access?.libraryOnly}:{userId:null,guestId},events);
    if (result.enabled && !locals.user && !existing) cookies.set(cookie,guestId,{
      path:'/api/v1/analytics/events',httpOnly:true,sameSite:'strict',secure:url.protocol==='https:',maxAge:1800,
    });
    return Response.json(result,{headers});
  } catch(cause) {
    if (cause instanceof AppError) {
      countRejectedBatch(cause.status===429);
      return Response.json({error:cause.message},{status:cause.status,headers});
    }
    throw cause;
  }
};
