
import * as v from 'valibot';
import { AppError } from '#lib/server/security/errors.js';
import { emailState } from '#lib/server/emails/round.server.js';
import { broadcast, broadcastEmails, hideNotificationToasts, recordFeedbackNotifications } from '#lib/server/notifications/index.js';
import { notificationInbox,notificationParameters,markNotification,markNotificationsRead,markNotificationsSeen } from '#lib/server/notifications/inbox.js';
import { pushState, subscribe, toldOf, unsubscribe } from '#lib/server/push/index.server.js';
import { uuid, type ApiContext } from './context.server';

export async function handleNotifications(context: ApiContext): Promise<Response | undefined> {
 const { user, path, method, url, body, locals } = context;
 let result: unknown;
 if (path[0] === 'notifications') {
      if (path.length === 1 && method === 'GET') result = await notificationInbox(user,notificationParameters(url));
      else if(path.length===2&&path[1]==='toast-hidden'&&method==='POST')result=await hideNotificationToasts(user,body);
      else if(path.length===2&&path[1]==='feedback'&&method==='POST')result=await recordFeedbackNotifications(user,body);
      else if(path[1]==='seen'&&method==='POST')result=await markNotificationsSeen(user,body);
      else if(path[1]==='read-all'&&method==='POST')result=await markNotificationsRead(user,body);
      else if (path[1] === 'broadcast' && method === 'POST') result = await broadcast(user, body);
      else if (path[1] === 'broadcast' && method === 'GET') result = await broadcastEmails(user);
      else if (path.length === 2 && path[1] === 'emails' && method === 'GET') result = await emailState(user);
      else if (path[1] === 'push' && path.length === 2 && method === 'GET') result = await pushState();
      else if (path[1] === 'push' && path.length === 2 && method === 'POST') result = await subscribe(user, locals.home?.sessionId, body);
      else if (path[1] === 'push' && path[2] === 'off' && path.length === 3 && method === 'POST') result = await unsubscribe(user, locals.home?.sessionId, body);
      else if (path[1] === 'push' && path[2] === 'told' && path.length === 3 && method === 'GET') result = await toldOf(user, url.searchParams.get('ids'));
      else if (path.length===2 && method === 'POST')
        result = await markNotification(
          user,
          uuid(path[1]),
          v.parse(v.picklist(['read', 'dismiss']), body.action)
        );
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
