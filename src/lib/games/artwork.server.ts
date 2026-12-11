import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {gameLogoSource} from './artwork';
import {getConfig} from '#lib/server/config.js';
import {dataDirectory} from '#lib/server/security/credentials.js';
import {secureProviderFetch} from '#lib/server/security/provider-fetch.js';
import {createImageCache} from '#lib/server/storage/image-cache.server.js';
import {createArtworkFlights} from '#lib/providers/artwork-flight.server.js';
import {trimLogo,logoCropVariant} from '#lib/providers/logo-crop.server.js';
import {AppError} from '#lib/server/security/errors.js';
const caches=new Map<string,ReturnType<typeof createImageCache>>(),flights=createArtworkFlights();
function format(bytes:Uint8Array){
 if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((byte,index)=>bytes[index]===byte))return 'image/png';
 if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
 return null;
}
export async function streamGameLogo(request:Request){
 const value=new URL(request.url).searchParams.get('src');
 const source=value&&value.length<=2048?gameLogoSource(value):undefined;
 if(!source)throw new AppError(400,'Choose a valid game logo.');
 const url=new URL(source),key=createHash('sha256').update(`${source}:${logoCropVariant}`).digest('hex')+'.image';
 const directory=join(dataDirectory(),'artwork','game-logos'),enabled=(await getConfig()).cacheServerArtwork;
 let cache=caches.get(directory);
 if(enabled&&!cache){cache=createImageCache(directory);caches.set(directory,cache);}
 let bytes=enabled?await cache!.get(key,bytes=>!!format(bytes)):null;
 request.signal.throwIfAborted();
 const redirect=()=>new Response(null,{status:302,headers:{Location:source,'Cache-Control':'no-store'}});
 if(!bytes){
  if(!flights.has(key)&&flights.active>=4)return redirect();
  bytes=await flights.run(key,request.signal,async signal=>{
   const response=await secureProviderFetch({baseUrl:url.origin,approved:true,allowedPorts:[443],timeoutMs:15000},url.pathname,{signal},{maxBytes:10*1024*1024});
   if(!response.ok){await response.body?.cancel();return null;}
   const original=new Uint8Array(await response.arrayBuffer());
   signal.throwIfAborted();if(!format(original))return null;
   const cropped=await trimLogo(original);signal.throwIfAborted();
   if(cropped&&enabled&&(await getConfig()).cacheServerArtwork)await cache!.put(key,cropped);
   return cropped??original;
  });
 }
 if(!bytes)return redirect();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':format(bytes)!,'Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
}
