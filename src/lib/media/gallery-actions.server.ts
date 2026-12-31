import * as v from 'valibot';
import {eq,sql} from 'drizzle-orm';
import sharp from 'sharp';
import {getDb} from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import {artworkKeys} from '#lib/artwork.js';
import {levelOf,type AdminAreas} from '#lib/auth/admin-areas.js';
import {getConfig} from '#lib/server/config.js';
import {AppError} from '#lib/server/security/errors.js';
import {secureProviderFetch} from '#lib/server/security/provider-fetch.js';
import {requireWorkFeature} from '#lib/server/features.js';
import {streamArtwork} from '#lib/providers/artwork.server.js';
import {streamMusicArtwork} from '#lib/music/artwork.server.js';
import {storeAvatar,pruneAvatars} from '#lib/core/profile/avatar-storage.server.js';
import {keepPicked} from './artwork-copies.server';
import {selectedGalleryAsset} from './gallery.server';
const input=v.variant('action',[
 v.object({action:v.literal('avatar'),assetId:v.pipe(v.string(),v.maxLength(6000))}),
 v.object({action:v.literal('background'),assetId:v.pipe(v.string(),v.maxLength(6000))}),
 v.object({action:v.literal('shared'),assetId:v.pipe(v.string(),v.maxLength(6000)),targetId:v.pipe(v.string(),v.uuid()),slot:v.picklist(artworkKeys)}),
]);
/** Resolve only an image already returned by an authorized catalogue read. */
async function imageResponse(userId:string,image:string,request:Request){
 const url=new URL(image,request.url);
 if(url.origin===new URL(request.url).origin){
  const tmdb=url.pathname.match(/^\/api\/v1\/artwork\/tmdb\/(w342|w780|w1280|original)\/([A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp))$/);
  if(tmdb)return secureProviderFetch({baseUrl:'https://image.tmdb.org',approved:true,allowedPorts:[443],timeoutMs:15000},`/t/p/${tmdb[1]}/${tmdb[2]}`,{signal:request.signal},{maxBytes:20*1024*1024});
  const artwork=url.pathname.match(/^\/api\/v1\/artwork\/([a-f0-9-]{36})\/([-\w]+)\/([A-Za-z]+)$/i);
  if(artwork){const [user]=await getDb().select().from(s.users).where(eq(s.users.id,userId));return streamArtwork(userId,artwork[1],artwork[2],artwork[3],new Request(url,{signal:request.signal}),user.accessDefaults?.libraryOnly);}
  const music=url.pathname.match(/^\/api\/v1\/providers\/([a-f0-9-]{36})\/music\/([a-f0-9-]+)\/artwork$/i);
  if(music)return streamMusicArtwork(userId,music[1],music[2],new Request(url,{signal:request.signal}));
  throw new AppError(400,'This artwork cannot be copied to a profile.');
 }
 if(url.protocol!=='https:'||url.username||url.password)throw new AppError(400,'Invalid artwork.');
 return secureProviderFetch({baseUrl:url.origin,approved:true,allowedPorts:[443],timeoutMs:15000},url.pathname+url.search,{signal:request.signal},{maxBytes:20*1024*1024});
}
export async function saveGalleryArtwork(userId:string,id:string,raw:unknown,request:Request){
 const data=v.parse(input,raw);
 const [actor]=await getDb().select().from(s.users).where(eq(s.users.id,userId));
 if(!actor||actor.disabled)throw new AppError(403,'Account unavailable.');
 const refuse=(user:typeof actor|undefined,areas:AdminAreas)=>{if(levelOf(user,areas,'titles')!=='change')throw new AppError(403,'You can’t change titles for everyone.');};
 if(data.action==='shared')refuse(actor,(await getConfig()).adminAreas);
 const {asset,gallery}=await selectedGalleryAsset(userId,id,data.assetId,request.signal);
 const image=asset.kind==='image'?asset.url:asset.image;
 if(data.action==='shared'){
  if(!gallery.targets.some(target=>target.id===data.targetId))throw new AppError(400,'Choose this title or one of its parents.');
  await getDb().transaction(async tx=>{
   const [current]=await tx.select().from(s.users).where(eq(s.users.id,userId)).for('update');
   refuse(current?.disabled?undefined:current,(await getConfig(tx)).adminAreas);
   await requireWorkFeature(tx,userId,data.targetId);
   const fields={artwork:{[data.slot]:image},...data.slot==='primary'?{posterPath:image}:data.slot==='backdrop'?{backdropPath:image}:{},updatedBy:userId,updatedAt:new Date()};
   await tx.insert(s.metadataOverrides).values({mediaId:data.targetId,...fields}).onConflictDoUpdate({target:s.metadataOverrides.mediaId,set:{...fields,artwork:sql`${s.metadataOverrides.artwork}||${fields.artwork}::jsonb`}});
   await tx.insert(s.diagnostics).values({userId,kind:'metadata_override',message:'Administrator updated shared artwork.',detail:{mediaId:data.targetId,sourceId:id,fields:[data.slot]}});
  });
  // The next look, a minute from now at most, does it if this does not.
  void keepPicked().catch(()=>{});
  return {ok:true};
 }
 const response=await imageResponse(userId,image,request);
 if(!response.ok)throw new AppError(502,'The image could not be loaded.');
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength>20*1024*1024)throw new AppError(400,'Choose a smaller image.');
 const processor=sharp(Buffer.from(bytes),{limitInputPixels:40_000_000}).rotate();
 const output=await (data.action==='avatar'?processor.resize(512,512,{fit:'cover'}):processor.resize(1920,1080,{fit:'inside',withoutEnlargement:true})).webp({quality:88}).toBuffer();
 request.signal.throwIfAborted();
 let previous:string|null|undefined;
 const profile=await getDb().transaction(async tx=>{
  const [current]=await tx.select().from(s.users).where(eq(s.users.id,userId)).for('update');
  if(!current||current.disabled)throw new AppError(403,'Account unavailable.');
  await requireWorkFeature(tx,userId,id);
  const profile={...current.settings.profile},url=await storeAvatar(userId,{bytes:output,format:'webp'});
  if(data.action==='avatar'){previous=profile.avatar;profile.avatar=url;}
  else{previous=profile.backgroundImage;profile.backgroundImage=url;profile.backgroundMediaId=id;profile.backgroundMode='fixed';profile.backgroundPosition=50;delete profile.backgroundPositionX;}
  await tx.update(s.users).set({settings:{...current.settings,profile}}).where(eq(s.users.id,userId));
  return profile;
 });
 await pruneAvatars(userId,previous).catch(()=>{});
 return profile;
}
