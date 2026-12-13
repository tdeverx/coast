
import { AppError } from '#lib/server/security/errors.js';
import { startPlayback, progressPlayback, recordPlaybackError, verifyPlaybackResume, playbackSegments } from '#lib/playback/service.server.js';
import {mediaViewsForIds} from '#lib/server/queries/media.js';
import {playbackContinuation} from '#lib/playback/continuation.server.js';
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
      if(path.length===3&&path[2]==='segments'&&method==='GET')return Response.json(await playbackSegments(uid,uuid(path[1]),context.request.signal),{headers:{'Cache-Control':'private, no-store'}});
      if (path.length === 3 && path[2] === 'subtitles') return handleSubtitles(context, true);
      if (path.length === 2 && method === 'GET') {
        await verifyPlaybackResume(uid, uuid(path[1]));
        return Response.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
      if (path.length === 1 && method === 'POST') result = await startPlayback(uid, body, undefined, context.request.signal);
      else if (path[2] === 'progress' && method === 'POST')
        result = await progressPlayback(uid, uuid(path[1]), body);
      else if (path[2] === 'error' && method === 'POST')
        result = await recordPlaybackError(uid, uuid(path[1]), body.code);
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
