
import { AppError } from '#lib/server/security/errors.js';
import { startPlayback, progressPlayback, recordPlaybackError, verifyPlaybackResume, playbackSegments } from '#lib/playback/service.server.js';
import {mediaViewsForIds} from '#lib/server/queries/media.js';
import {playbackContinuation,playbackQueue} from '#lib/playback/continuation.server.js';
import {visibleTitles} from '#lib/server/auth/home-limits.server.js';
import {workCards} from '#lib/collection/query.server.js';
import * as v from 'valibot';
import { uuid, type ApiContext } from './context.server';
import { handleSubtitles } from './subtitles.server';

export async function handlePlayback(context: ApiContext): Promise<Response | undefined> {
 const { uid, path, method, body } = context;
 let result: unknown;
 if (path[0] === 'playback') {
      if(path.length===3&&path[2]==='continuation'&&method==='GET') {
        const session=await verifyPlaybackResume(uid,uuid(path[1]),true);
        const [item]=await mediaViewsForIds(uid,[session.mediaId]);
        return Response.json({item:item??null,next:item?await playbackContinuation(uid,item,session.sequence,context.url.searchParams.get('after')):null},{headers:{'Cache-Control':'private, no-store'}});
      }
      // Everything in the queue of what plays, and what is known of the ones a party or a song has in it.
      if(path.length===3&&path[2]==='queue'&&method==='GET') {
        const session=await verifyPlaybackResume(uid,uuid(path[1]),true),[item]=await mediaViewsForIds(uid,[session.mediaId]);
        return Response.json(item?await playbackQueue(uid,item,session.sequence):[],{headers:{'Cache-Control':'private, no-store'}});
      }
      if(path.length===2&&path[1]==='queued'&&method==='GET')
        return Response.json(await workCards(uid,uid,await visibleTitles(uid,v.parse(v.pipe(v.array(v.pipe(v.string(),v.uuid())),v.maxLength(60)),(context.url.searchParams.get('ids')??'').split(',').filter(Boolean)))),{headers:{'Cache-Control':'private, no-store'}});
      if(path.length===3&&path[2]==='segments'&&method==='GET')return Response.json(await playbackSegments(uid,uuid(path[1]),context.request.signal),{headers:{'Cache-Control':'private, no-store'}});
      if (path.length === 3 && path[2] === 'subtitles') return handleSubtitles(context, true);
      if (path.length === 2 && method === 'GET') {
        await verifyPlaybackResume(uid, uuid(path[1]));
        return Response.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
      if (path.length === 1 && method === 'POST') result = await startPlayback(uid, body, undefined, context.request.signal, await context.home?.());
      else if (path[2] === 'progress' && method === 'POST')
        result = await progressPlayback(uid, uuid(path[1]), body);
      else if (path[2] === 'error' && method === 'POST')
        result = await recordPlaybackError(uid, uuid(path[1]), body.code);
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
