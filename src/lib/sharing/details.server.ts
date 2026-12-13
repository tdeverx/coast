import type {MediaInsights} from '#lib/media/details.js';
import {titleInsights} from '#lib/catalogue/details.server.js';
import {getTrailer,streamTrailer} from '#lib/playback/service.server.js';
import {AppError} from '#lib/server/security/errors.js';
import {shareViewer} from './service.server';
import {publicImage} from './presentation.server';

async function screenViewer(expected:string,cookie?:string) {
  const viewer=await shareViewer(cookie);
  if(viewer.id!==expected || viewer.target!=='website' || !['movie','episode'].includes(viewer.kind))
    throw new AppError(404,'Invitation details unavailable.');
  return viewer;
}

// Public provider reads only. No local history, reviewer handles, profile destinations,
// provider IDs, raw records or links to the owner's catalogue cross this boundary.
export function publicInsights(details:MediaInsights|null):MediaInsights|null {
  if(!details)return null;
  const {source,page,pages,rating,votes}=details;
  const allowed=new Set(['Status','Released','Languages','Network','Production','Budget','Box office']);
  return {
    source,page,pages,rating,votes,url:'',
    facts:details.facts.filter(f=>allowed.has(f.label)).map(({label,value})=>({label,value})),
    crew:details.crew.slice(0,40).map(({name,character,portrait},id)=>({
      id,name,character,portrait:publicImage(portrait??null)?.replace(/\/t\/p\/[^/]+\//,'/t/p/w185/')
    })),
    reviews:details.reviews.map(({text,spoiler,date,rating},i)=>({
      id:`${page}-${i}`,text,spoiler,date,rating,author:`${source} reviewer`,url:''
    }))
  };
}

export async function sharedInsights(expected:string,cookie:string|undefined,source:'tmdb'|'trakt',page:number) {
  const viewer=await screenViewer(expected,cookie);
  // titleInsights uses TMDB and the public Trakt community adapter, never personal sync.
  const result=await titleInsights(viewer.owner_id,viewer.work_id,source,page);
  await screenViewer(expected,cookie);
  return publicInsights(result);
}

function trailerViewer(viewer:Awaited<ReturnType<typeof screenViewer>>) {
  return {viewerId:viewer.viewer_id,shareId:viewer.id,connectionId:viewer.connection_id,
    expiresAt:new Date(viewer.expires_at).getTime()};
}
export async function sharedHero(expected:string,cookie:string|undefined,signal:AbortSignal) {
  const viewer=await screenViewer(expected,cookie);
  const result=await getTrailer(viewer.owner_id,viewer.work_id,signal,trailerViewer(viewer));
  if(result.url)await screenViewer(expected,cookie);
  return result;
}

export async function sharedHeroStream(expected:string,cookie:string|undefined,request:Request) {
  const viewer=await screenViewer(expected,cookie);
  const scope=trailerViewer(viewer);
  const response=await streamTrailer(viewer.owner_id,viewer.work_id,request,scope);
  if(!response.ok||!response.body)return response;
  // Recheck after provider I/O, then during a long response. A failed check also
  // cancels the upstream body through pipeThrough.
  let recheckAt=0;
  const guarded=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
    async transform(bytes,controller) {
      if(Date.now()>=recheckAt) {
        await screenViewer(expected,cookie);
        recheckAt=Math.min(scope.expiresAt,Date.now()+2000);
      }
      controller.enqueue(bytes);
    }
  }),{signal:request.signal});
  return new Response(guarded,{headers:response.headers,status:response.status});
}
