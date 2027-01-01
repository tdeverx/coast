import * as v from 'valibot';
import {ProviderHttpError} from '#lib/server/security/provider-fetch.js';
import {AppError} from '#lib/server/security/errors.js';
import {galleryAsset,sizeOf,uniqueGallery,youtubeAsset,type GalleryAsset} from '#lib/media/gallery.js';
import type {ArtworkType} from '#lib/artwork.js';
const image=v.object({image_id:v.pipe(v.string(),v.regex(/^[A-Za-z0-9_-]{1,100}$/)),width:v.nullish(v.number()),height:v.nullish(v.number()),image_type:v.optional(v.object({name:v.string()}))});
const pictures=v.optional(v.pipe(v.array(image),v.maxLength(1000)),[]);
export const igdbGalleryFields='name,cover.image_id,cover.width,cover.height,artworks.image_id,artworks.width,artworks.height,artworks.image_type.name,screenshots.image_id,screenshots.width,screenshots.height,videos.video_id,videos.name,game_localizations.name,game_localizations.cover.image_id,game_localizations.cover.width,game_localizations.cover.height';
/** Optional media can be absent or invalid. Cancellation, job policy,
 * credentials and provider cooldowns always belong to the caller. */
export function optionalIgdbResource(error:unknown) {
 if(error instanceof v.ValiError || error instanceof AppError && error.code==='igdb_unavailable')return;
 if(error instanceof ProviderHttpError && !error.localDeferred && error.retryAfterSeconds===null &&
   ![401,403,429].includes(error.status))return;
 throw error;
}
export async function igdbGallery(read:(query:string,endpoint:string)=>Promise<unknown>,id:string,missingLogos?:()=>void){
 if(!/^[1-9][0-9]{0,14}$/.test(id))throw new Error('Invalid IGDB game ID.');
 const [game]=v.parse(v.array(v.object({id:v.number(),name:v.string(),cover:v.optional(image),artworks:pictures,screenshots:pictures,
  game_localizations:v.optional(v.array(v.object({name:v.optional(v.string()),cover:v.optional(image)})),[]),
  videos:v.optional(v.array(v.object({video_id:v.string(),name:v.optional(v.string())})),[])})),
  await read(`fields ${igdbGalleryFields}; where id=${id}; limit 1;`,'games'));
 if(!game||String(game.id)!==id)return [];
 const output:GalleryAsset[]=[];
 const add=(item:v.InferOutput<typeof image>,type:ArtworkType,label:string)=>output.push({...galleryAsset(`https://images.igdb.com/igdb/image/upload/t_original/${item.image_id}.${type==='logo'?'png':'jpg'}`,type,label,'IGDB'),...sizeOf(item),textless:/textless|without (?:text|logo)|no (?:text|logo)/i.test(item.image_type?.name??'')});
 if(game.cover)add(game.cover,'primary',`${game.name} · Cover`);
 for(const item of game.game_localizations)if(item.cover)add(item.cover,'primary',`${item.name??game.name} · Regional cover`);
 for(const [index,item] of game.artworks.entries()){
  const name=item.image_type?.name??'';
  const type:ArtworkType=/logo/i.test(name)&&!/without|no logo/i.test(name)?'logo':/cover|poster/i.test(name)?'primary':/banner/i.test(name)?'banner':/icon/i.test(name)?'thumb':'backdrop';
  add(item,type,`${game.name} · ${name||'Artwork'} ${index+1}`);
 }
 for(const [index,item] of game.screenshots.entries())add(item,'screenshot',`${game.name} · Screenshot ${index+1}`);
 for(const item of game.videos){const asset=youtubeAsset(item.video_id,item.name??`${game.name} · Video`,'IGDB');if(asset)output.push(asset);}
 // Logos are a separate resource, not a field on /games.
 try{for(const [index,item] of v.parse(v.array(image),await read(`fields image_id,image_type.name; where game=${id}; limit 100;`,'logos')).entries())add(item,'logo',`${game.name} · Logo ${index+1}`);}catch(error){optionalIgdbResource(error);missingLogos?.();}
 return uniqueGallery(output).sort((a,b)=>Number(!!b.textless)-Number(!!a.textless));
}
