import { heartbeat, setStatus, setPresenceSharing } from '#lib/social/status.server.js';
import { madeFor } from '#lib/playback/synced/open.server.js';

import { type ApiContext } from './context.server';

export async function handleSession(context: ApiContext): Promise<Response | undefined> {
 const { user, path, method, locals } = context;
 if(path.length===2&&path[0]==='session'&&method==='POST'){
  // A party a friend made of what plays here, by joining while this person is Open, comes back with the same check.
  if(path[1]==='heartbeat'){const status=await heartbeat(user.id,context.body),party=madeFor(user.id);return Response.json(party?{...status,party}:status);}
  if(path[1]==='presence')return Response.json(await setPresenceSharing(user.id,context.body));
  if(path[1]==='status')return Response.json(await setStatus(user.id,context.body));
 }
 let result: unknown;
 if (path[0] === 'session' && method === 'GET') result = { user, expiresAt: locals.expiresAt }; else return undefined;
 return Response.json(result ?? { ok: true });
}
