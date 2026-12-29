
import * as v from 'valibot';
import { AppError } from '#lib/server/security/errors.js';
import { requestOptions, requestMedia, manageRequest, parseManageInput } from '#lib/providers/seerr/requests.server.js';
import { uuid, type ApiContext } from './context.server';
import {requestFeedSchema,requestFeedCard} from '#lib/library-feed.js';
import {ownFollows,ownRequests,oneRequest,waitingRequests,requestAbout} from '#lib/server/queries/request-pages.js';
import {movingRequests,requestRoom} from '#lib/providers/seerr/moving.server.js';
import {followShow} from '#lib/providers/seerr/follows.server.js';
import {bumpRequest} from '#lib/providers/seerr/bumps.server.js';
import {requestList} from '#lib/server/queries/requests.js';
import {requireFeature} from '#lib/server/features.js';
import {levelOf} from '#lib/auth/admin-areas.js';
import {getConfig} from '#lib/server/config.js';
import {PAGE_SIZE} from '#lib/server/queries/pagination.js';
import {ROW_BATCH_SIZE} from '#lib/page-window.js';

export async function handleRequests(context: ApiContext): Promise<Response | undefined> {
 const { uid, path, method, url, body } = context;
 let result: unknown;
 if (path[0] === 'requests') {
      if(path.length===1&&method==='GET'){
        await requireFeature(uid,'requests');await requireFeature(uid,'screen');
        const options=v.parse(requestFeedSchema,{state:url.searchParams.get('state')??undefined,kind:url.searchParams.get('kind')??undefined,page:url.searchParams.has('page')?Number(url.searchParams.get('page')):undefined,preview:url.searchParams.get('preview')==='true'});
        // Everyone's requests are for admins who get into Requests. Another admin sees their own, as a member does.
        const admin=levelOf(context.user,(await getConfig()).adminAreas,'requests')!=='hidden';
        const data=await requestList(uid,options.page,undefined,{...options,pageSize:options.preview?ROW_BATCH_SIZE:PAGE_SIZE,allUsers:admin,summarizeStates:true},context.request.signal);
        // What the profiles of their home ask for is theirs to answer. An admin has it among the others.
        const home=options.preview&&!admin?await requestList(uid,1,undefined,{state:'pending',pageSize:ROW_BATCH_SIZE,home:true},context.request.signal):undefined;
        context.request.signal.throwIfAborted();
        const cards=(list:typeof data,who:boolean)=>list.requests.flatMap(request=>request.item?[requestFeedCard(request.item,request,who?request.requester:undefined)]:[]);
        result={page:data.page,pages:data.pages,total:data.total,availableStates:data.availableStates,items:cards(data,admin),home:home?.total?{total:home.total,items:cards(home,true)}:undefined};
      }else if (path[1] === 'options' && method === 'GET') {
        const options = await requestOptions(uid, uuid(url.searchParams.get('mediaId')), context.request.signal);
        result = {
          destinations: options.map((d) => ({
            id: d.instanceId,
            name: d.name,
            variants: d.variants,
          })),
        };
      } else if (path.length === 2 && method === 'GET' && path[1] !== 'options') {
        await requireFeature(uid, 'requests'); await requireFeature(uid, 'screen');
        result = path[1] === 'mine' ? await ownRequests(uid) : path[1] === 'follows' ? await ownFollows(uid) : path[1] === 'waiting' ? await waitingRequests(context.user) : path[1] === 'moving' ? await movingRequests(uid)
          : path[1] === 'about' ? await requestAbout(uid, uuid(url.searchParams.get('mediaId'))) : await oneRequest(context.user, uuid(path[1]));
      } else if (path.length === 3 && path[2] === 'room' && method === 'GET') {
        // Only for whoever may see it anyway.
        await oneRequest(context.user, uuid(path[1]));
        result = await requestRoom(uuid(path[1]));
      } else if (path.length === 2 && path[1] === 'follow' && method === 'POST') result = await followShow(uid, body);
      else if (path.length === 3 && path[2] === 'bump' && method === 'POST') result = await bumpRequest(uid, uuid(path[1]));
      else if (path.length === 1 && method === 'POST')
        result = await requestMedia(uid, {
          ...body,
          addToWatchlist: body.watchlist !== false,
        });
      else if (path.length === 2 && method === 'POST') {
        const { action, ...more } = parseManageInput(body);
        result = await manageRequest(uid, uuid(path[1]), action, context.user, more);
      }
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
