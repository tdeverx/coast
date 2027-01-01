import {and,eq,inArray,sql} from 'drizzle-orm';
import * as v from 'valibot';
import {getDb} from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import {requireWorkFeature} from '#lib/server/features.js';
import {workCards} from '#lib/collection/query.server.js';
import {getTmdb} from '#lib/providers/tmdb/connection.server.js';
import {igdbMedia} from '#lib/providers/igdb/service.server.js';
import {jellyfinGallery} from '#lib/providers/jellyfin/gallery.server.js';
import {steamGallery} from '#lib/providers/steam/gallery.server.js';
import {providerRowCache} from '#lib/recommendations/provider-read.server.js';
import {levelOf} from '#lib/auth/admin-areas.js';
import {getConfig} from '#lib/server/config.js';
import {AppError} from '#lib/server/security/errors.js';
import {cardGallery,gameGallery,gameArtwork,uniqueGallery,type GalleryAsset,type GalleryData} from './gallery';
const uuid=v.pipe(v.string(),v.uuid());
const screenCache=providerRowCache<GalleryAsset[]>();
/** Whoever picks the artwork everyone gets is shown all there is of it. */
async function seesAll(userId:string){
 const [user]=await getDb().select().from(s.users).where(eq(s.users.id,userId));
 return !!user&&!user.disabled&&levelOf(user,(await getConfig()).adminAreas,'titles')==='change';
}
/** All URLs come from scoped catalogue/provider reads; callers never choose a fetch destination.
 * `all` adds what Jellyfin has and is offered, which takes longer, and only an admin who changes titles gets it. */
export async function workGallery(userId:string,id:string,signal=new AbortController().signal,all=false):Promise<GalleryData>{
 v.parse(uuid,id);await requireWorkFeature(getDb(),userId,id);
 if(all&&!await seesAll(userId))throw new AppError(403,'You can’t change titles for everyone.');
 const db=getDb(),[work]=await db.select().from(s.works).where(eq(s.works.id,id));
 if(!work)throw new AppError(404,'Title not found.');
 const cards=await workCards(userId,userId,[id]),items=cardGallery(cards[0]);
 const parents=await db.execute<{id:string}>(sql`with recursive chain(id,path) as (
  select ${id}::uuid,array[${id}::uuid] union all
  select e.id,c.path||e.id from chain c cross join lateral (
   select parent_id as id from media_relationships where child_id=c.id and kind='contains'
   union select parent_id from game_variants where game_id=c.id and kind is not null
   union select show_id from seasons where media_id=c.id
   union select season_id from episodes where media_id=c.id and season_id is not null
   union select show_id from episodes where media_id=c.id
  ) e where not e.id=any(c.path) and cardinality(c.path)<8)
 select distinct id from chain limit 8`);
 const targets=(await workCards(userId,userId,Array.from(parents,row=>row.id))).map(card=>({id:('workId' in card?card.workId:undefined)??card.id,title:card.title,kind:card.kind}));
 const failures:string[]=[];
 const optional=async(name:string,load:()=>Promise<GalleryAsset[]>)=>{try{items.push(...await load());}catch{signal.throwIfAborted();failures.push(name);}};
 if(work.category==='game'){
  const [game]=await db.select().from(s.games).where(eq(s.games.id,id));
  if(game.groupRootId){const [root]=await db.select().from(s.games).where(eq(s.games.id,game.groupRootId));if(root)items.push(...gameGallery(root.catalogueFacts,root.title));}
  items.push(...gameGallery(game.catalogueFacts,game.title));
  const ids=await db.select().from(s.gameExternalIds).where(inArray(s.gameExternalIds.gameId,[id,...game.groupRootId?[game.groupRootId]:[]]));
  const providers=await db.select().from(s.providerInstances).where(eq(s.providerInstances.enabled,true));
  const igdb=providers.find(provider=>provider.provider==='igdb'&&provider.credentials),identity=ids.find(item=>item.provider==='igdb');
  if(igdb&&identity)await optional('IGDB',async()=>{
   const gallery=await igdbMedia(igdb.id,identity.externalId,signal);
   return gallery;
  });
  if(providers.some(provider=>provider.provider==='steam'))for(const identity of ids.filter(item=>item.provider==='steam').slice(0,4))await optional('Steam',()=>steamGallery(identity.externalId,signal));
  const gallery=uniqueGallery(items.filter(item=>item.source!=='Coast')),art=gameArtwork(gallery);
  const patch=sql`${{gallery}}::jsonb||jsonb_build_object('artwork',coalesce(catalogue_facts->'artwork','{}'::jsonb)||${art.logo?{logo:art.logo}:{}}::jsonb)`;
  await db.execute(sql`update games set catalogue_facts=catalogue_facts||${patch} ${art.backdrop?sql`,backdrop_path=${art.backdrop}`:sql``}
   where id=${id}::uuid and (catalogue_facts is distinct from catalogue_facts||${patch} ${art.backdrop?sql`or backdrop_path is distinct from ${art.backdrop}`:sql``})`);
 }else if(work.category==='screen'){
  const [episode]=await db.select().from(s.episodes).where(eq(s.episodes.mediaId,id));
  const [season]=episode?[]:await db.select().from(s.seasons).where(eq(s.seasons.mediaId,id));
  const [identity]=await db.select().from(s.externalIds).where(and(eq(s.externalIds.mediaId,episode?.showId??season?.showId??id),eq(s.externalIds.provider,'tmdb')));
  if(identity){const tmdb=await getTmdb();if(tmdb){
   const path=`${work.kind==='movie'?'movie':work.kind==='collection'?'collection':'tv'}/${identity.externalId}${episode?`/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`:season?`/season/${season.seasonNumber}`:''}`;
   await optional('TMDB',()=>screenCache(`${tmdb.cacheScope}:${path}`,signal,upstream=>tmdb.gallery(path,upstream)));
  }}
 }
 if(all)await optional('Jellyfin',()=>jellyfinGallery(userId,id,signal,()=>{failures.push('Jellyfin');}));
 signal.throwIfAborted();
 return {items:uniqueGallery(items),targets:targets.filter((target,index)=>targets.findIndex(other=>other.id===target.id)===index),...(failures.length?{failures:[...new Set(failures)]}:{})};
}
export async function selectedGalleryAsset(userId:string,id:string,assetId:string,signal:AbortSignal){
 const find=({items}:GalleryData)=>items.find(item=>item.id===assetId);
 let gallery=await workGallery(userId,id,signal),asset=find(gallery);
 if(!asset&&await seesAll(userId)){gallery=await workGallery(userId,id,signal,true);asset=find(gallery);}
 if(!asset)throw new AppError(409,'This image is no longer available. Reload the media collection.');
 return {gallery,asset};
}
