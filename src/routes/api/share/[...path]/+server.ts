import { sharedHero, sharedInsights, sharedHeroStream } from '#lib/sharing/details.server.js';
import { sharedPresentation, sharedTrailer, sharedDetailsState } from '#lib/sharing/presentation.server.js';
import { readJsonBody } from '#lib/server/security/request-body.js';
import { type RequestHandler } from '@sveltejs/kit';
import * as v from 'valibot';
import { claimShare, shareCookie, sharedState, startShared, sharedProgress, sharedStream, shareViewer } from '#lib/sharing/service.server.js';
import { shareCookieEnds } from '#lib/sharing/policy.js';
import { AppError } from '#lib/server/security/errors.js';
import { logDiagnostic, classifyFailure, diagnosticErrorCode } from '#lib/server/diagnostics/index.js';
import { requestDiagnostics } from '#lib/server/diagnostics/request.js';
import { releaseViewer } from '#lib/sharing/leases.server.js';
import {externalStream} from '#lib/sharing/external.server.js';
import { answerShare, meetGuest, senderPicture } from '#lib/sharing/guests.server.js';
import { linkEvents, readLink, removeFromLink, sayInLink, takeFromLink } from '#lib/sharing/party.server.js';
import { streamCover } from '#lib/sharing/cover.server.js';
import {startSharedReading,sharedReadingResource,touchSharedReading,closeSharedReading} from '#lib/sharing/reading.server.js';

const headers = { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };
const handler: RequestHandler = async ({ request, params, cookies, locals, url }) => {
 try {
  const path = (params.path ?? '').split('/'), token = cookies.get(shareCookie);
  if(['GET','HEAD'].includes(request.method)&&path[0]==='external'&&path.length===3&&['stream','stream.m3u8'].includes(path[2]))return await externalStream(path[1],request);
  if (request.method === 'GET' && path.length === 2) {
   if (path[0] === 'hero') return Response.json(await sharedHero(path[1],token,request.signal), {headers});
   if (path[0] === 'hero-stream') return await sharedHeroStream(path[1],token,request);
   if (path[0] === 'insights') {
    const source=v.parse(v.picklist(['tmdb','trakt']),url.searchParams.get('source'));
    const page=v.parse(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(500)),Number(url.searchParams.get('page')??1));
    return Response.json(await sharedInsights(path[1],token,source,page), {headers});
   }
  }
  if(request.method==='GET' && path.length===2 && path[0]==='trailer'){
   const location=await sharedTrailer(path[1],token);
   return new Response(null,{status:303,headers:{...headers,location}});
  }
  if (request.method === 'POST' && path.length === 1 && path[0] === 'presentation') {
   return Response.json(await sharedPresentation(await readJsonBody(request,65536,false), locals.user, token), { headers });
  }
  if (request.method === 'POST' && path.length === 1 && path[0] === 'claim') {
   const grant = await claimShare(await readJsonBody(request,65536,false), locals.user, token);
   cookies.set(shareCookie, grant.token, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', expires: shareCookieEnds(new Date(grant.expiresAt)) });
   return Response.json({ ok: true }, { headers });
  }
  if (request.method === 'GET' && path.join('/') === 'state') {
   const details = url.searchParams.get('credits');
   return Response.json(details === null ? await sharedState(token) : await sharedDetailsState(details, token), { headers });
  }
  if (path.length === 1 && ['guest','answer'].includes(path[0]) && request.method === 'POST') {
   const viewer = await shareViewer(token, path[0] === 'answer' ? 'answer' : undefined), input = await readJsonBody(request,65536,false);
   return Response.json(await (path[0] === 'guest' ? meetGuest : answerShare)(viewer, input), { headers });
  }
  if (path[0] === 'party') {
   const what = `${request.method} ${path[1]}/${path.length}`;
   if (what === 'GET events/2') return await linkEvents(token, request);
   if (what === 'GET messages/2') return Response.json(await readLink(token, url.searchParams.get('after')), { headers });
   if (what === 'POST messages/2') return Response.json(await sayInLink(token, await readJsonBody(request,65536,false)), { headers });
   if (what === 'DELETE messages/3') return Response.json(await takeFromLink(token, path[2]), { headers });
   if (what === 'DELETE people/3') return Response.json(await removeFromLink(token, path[2]), { headers });
  }
  if (path.length === 1 && path[0] === 'sender' && request.method === 'GET') return await senderPicture(await shareViewer(token, 'page'));
  if (path.length === 1 && path[0] === 'cover' && request.method === 'GET') return await streamCover(await shareViewer(token, 'page'), request);
  if(path[0]==='reading'){
   if(request.method==='POST'&&path.length===1)return Response.json(await startSharedReading(token,await readJsonBody(request,65536,false),request.signal),{headers});
   if(request.method==='POST'&&path.length===3&&['heartbeat','close'].includes(path[2])){
    const {rendered}=v.parse(v.strictObject({rendered:v.optional(v.boolean())}),await readJsonBody(request,65536,false));
    return Response.json(path[2]==='close'?await closeSharedReading(token,path[1],rendered):await touchSharedReading(token,path[1],request.signal,rendered),{headers});
   }
   if(path.length===3&&(path[2]==='file'&&['GET','HEAD'].includes(request.method)||path[2]==='manifest'&&request.method==='GET'))
    return await sharedReadingResource(token,path[1],path[2],request);
   if(path.length===4&&path[2]==='pages'&&request.method==='GET')return await sharedReadingResource(token,path[1],'pages',request,path[3]);
  }
  if (path[0] === 'playback') {
   if (request.method === 'POST' && path.length === 1) return Response.json(await startShared(token, await readJsonBody(request,65536,false),request.signal), { headers });
   if (['GET','HEAD'].includes(request.method) && path.length === 3 && path[2] === 'stream') return await sharedStream(token, path[1], request);
   if (request.method === 'POST' && path.length === 3 && path[2] === 'progress') return Response.json(await sharedProgress(token, path[1], await readJsonBody(request,65536,false)), { headers });
   if (request.method === 'POST' && path.length === 3 && path[2] === 'error') {
    const viewer = await shareViewer(token, 'playing');
    if (viewer.playback_id !== path[1]) throw new AppError(403, 'This session belongs to another viewer.');
    await releaseViewer(viewer.owner_id,viewer.viewer_id);
    return Response.json({ ok: true }, { headers });
   }
  }
  throw new AppError(404, 'Endpoint not found.');
 } catch (error) {
  const failure = classifyFailure(error);
  if (request.signal.aborted && failure === 'aborted') return new Response(null, { status: 499, headers });
  const status = error instanceof AppError ? error.status : v.isValiError(error) ? 400 : 503;
  if (status >= 500) void logDiagnostic('error', 'application.failed', {
    ...requestDiagnostics(url), method: request.method, status, failure, errorCode: diagnosticErrorCode(error),
  });
  return Response.json({ error: error instanceof AppError ? error.message : status === 400 ? 'Check the supplied fields.' : 'Playback is currently unavailable.', ...(error instanceof AppError && error.code === 'removed' ? { code: error.code } : {}) }, { status, headers });
 }
};
export const GET = handler;
export const POST = handler;
export const HEAD = handler;
export const DELETE = handler;
