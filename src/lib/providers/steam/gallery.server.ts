import * as v from 'valibot';
import {galleryAsset,uniqueGallery,type GalleryAsset} from '#lib/media/gallery.js';
import {createProviderTransport} from '#lib/server/security/provider-fetch.js';
import {providerRowCache} from '#lib/recommendations/provider-read.server.js';
import {readSteamAppInfo} from './pics.server';
const cache=providerRowCache<GalleryAsset[]>();
const cdn=v.pipe(v.string(),v.url(),v.check(value=>{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&/(?:^|\.)(?:steamstatic\.com|steamcdn-a\.akamaihd\.net)$/.test(url.hostname);}));
const optional=v.fallback(v.optional(cdn),undefined);
export function steamGallery(id:string,signal:AbortSignal){
 if(!/^[1-9][0-9]{0,9}$/.test(id)||Number(id)>4294967295)throw new Error('Invalid Steam App ID.');
 return cache(id,signal,async upstream=>{
  const read=createProviderTransport({provider:'steam',baseUrl:'https://store.steampowered.com',approved:true,allowedPorts:[443]});
  const [store,pics]=await Promise.allSettled([read(`/api/appdetails?appids=${id}`,{signal:upstream}).then(raw=>mapSteamGallery(raw,id)),readSteamAppInfo([id])]);
  upstream.throwIfAborted();
  if(store.status==='rejected'&&pics.status==='rejected')throw store.reason;
  return uniqueGallery([...(pics.status==='fulfilled'?pics.value[0]?.gallery??[]:[]),...(store.status==='fulfilled'?store.value:[])]);
 });
}
export function mapSteamGallery(raw:unknown,id:string){
 const data=v.parse(v.record(v.string(),v.object({success:v.boolean(),data:v.optional(v.object({name:v.string(),header_image:optional,capsule_image:optional,capsule_imagev5:optional,background_raw:optional,background:optional,
  screenshots:v.optional(v.array(v.object({path_full:cdn})),[]),movies:v.optional(v.array(v.object({id:v.number(),name:v.string(),thumbnail:cdn,mp4:v.optional(v.object({max:optional})),webm:v.optional(v.object({max:optional}))})),[])}))})),raw)[id]?.data;
 if(!data)return [];
 const items:GalleryAsset[]=[];
 for(const [key,type] of [['header_image','banner'],['capsule_image','primary'],['capsule_imagev5','primary'],['background_raw','backdrop'],['background','backdrop']] as const){const url=data[key];if(url)items.push(galleryAsset(url,type,`${data.name} · ${type}`,'Steam'));}
 for(const [index,item] of data.screenshots.entries())items.push(galleryAsset(item.path_full,'screenshot',`${data.name} · Screenshot ${index+1}`,'Steam'));
 for(const item of data.movies)items.push(galleryAsset(item.thumbnail,'thumb',item.name,'Steam',item.mp4?.max??item.webm?.max??`https://store.steampowered.com/app/${id}/`,'video'));
 return uniqueGallery(items);
}
