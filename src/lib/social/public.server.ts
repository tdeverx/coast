import { getFeatureConfig } from '#lib/server/features.js';
import {rankSearch, searchWords, normalizeSearch} from '#lib/search.js';
import {getSql} from '#lib/server/db/index.js';
import {type CoastConfig} from '#lib/server/config.js';
import {AppError} from '#lib/server/security/errors.js';
import {comicCoverSource} from '#lib/reading/cover.js';
import type {MediaView} from '#lib/ui/types.js';
import {tmdbArtworkUrl} from '#lib/providers/tmdb/artwork.server.js';
export function isPublicReadPath(path:string,access:CoastConfig['siteAccess']) {
 if(access==='private')return false;
 // Profile reads keep their own audience checks; only their safe image dependencies are public.
 const profile=/^\/profile\/[^/]+$/.test(path)||/^\/api\/v1\/profile\/(activity|section)$/.test(path)||/^\/api\/v1\/profile\/avatar\/[0-9a-f-]{36}\/[0-9a-f]{64}$/.test(path)||/^\/api\/v1\/artwork\/tmdb\/(w342|w780|w1280|original)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(path)||!!comicCoverSource(/^\/api\/v1\/artwork\/comic-vine\/(.+)$/.exec(path)?.[1]??'');
 if(access==='public-profiles')return profile||path==='/api/v1/artwork/game-logo';
 return profile||path==='/api/v1/artwork/game-logo'||path==='/'||path==='/discover'||/^\/api\/v1\/discover(?:\/(feed|row|recommendations|browse))?$/.test(path)||path==='/search'||/^\/media\/[0-9a-f-]{36}$/.test(path)||/^\/music\/work\/[0-9a-f-]{36}$/.test(path)||/^\/games\/[0-9a-f-]{36}$/.test(path);
}
export async function publicMedia(ids?:string[]):Promise<MediaView[]> {
 if(ids?.length===0)return [];
 const config=await getFeatureConfig(null);
 if(!config.features.screen)return [];
 const db=getSql();
 const certificate=db`(select ms.certificate from metadata_snapshots ms where ms.media_id=m.id
   and ms.provider='tmdb' and ms.region='GB' and nullif(btrim(ms.certificate),'') is not null
   order by ms.updated_at desc,ms.id limit 1) as certificate`;
 const requested=ids?[...new Set(ids)]:undefined;
 const rows:any[]=[];
 // Explicit detail membership remains complete; each metadata read is bounded.
 if(requested){for(let offset=0;offset<requested.length;offset+=500)rows.push(...await db`select m.*,${certificate},coalesce(e.show_id,s.show_id) as show_id,e.season_id,coalesce(e.season_number,s.season_number) as season_number,e.episode_number,parent.title as show_title from media m left join episodes e on e.media_id=m.id left join seasons s on s.media_id=m.id left join media parent on parent.id=coalesce(e.show_id,s.show_id) where not m.catalogue_excluded and m.id in ${db(requested.slice(offset,offset+500))} limit 500`);}
 else rows.push(...await db`select m.*,${certificate} from media m where not m.catalogue_excluded and kind in ('movie','show','collection') and exists(select 1 from external_ids x where x.media_id=m.id and x.provider in ('tmdb','trakt')) order by updated_at desc,id limit 150`);
 const safeArt=(path:string|null)=>path&&/^https:\/\/image\.tmdb\.org\/t\/p\//.test(path)?tmdbArtworkUrl(path,config.cacheTmdbArtwork):null;
 const cards:MediaView[]=rows.map((r:any)=>({id:r.id,kind:r.kind,title:r.title,originalTitle:r.original_title,overview:r.overview,year:r.year,releaseDate:r.release_date,runtimeMinutes:r.runtime_minutes,certification:r.certificate,genres:r.genres,poster:safeArt(r.poster_path),backdrop:safeArt(r.backdrop_path),showId:r.show_id??undefined,showTitle:r.show_title??undefined,seasonId:r.season_id??undefined,seasonNumber:r.season_number??undefined,episodeNumber:r.episode_number??undefined,available:false,progress:0,duration:0,watched:false,playCount:0,watchlist:false,favourite:false,collected:false,dropped:false,rating:null}));
 const byId=new Map(cards.map(card=>[card.id,card]));
 return requested?requested.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]):cards;
}
export async function publicDetails(id:string,includeChildren=true) {
 const [item]=await publicMedia([id]);if(!item)throw new AppError(404,'Media not found.');
 const related=includeChildren?await getSql()`select child_id from media_relationships where parent_id=${id} and kind in ('contains','collection','franchise') union select media_id from show_episodes where show_id=${id} or season_id=${id} union select media_id from show_seasons where show_id=${id}`:[];
 const {asPartOf}=await import('#lib/server/queries/media.js'),own=(items:MediaView[])=>item.kind==='show'?asPartOf(id,item.title,items):items;
 const children=await own(await publicMedia(related.map((r:{child_id:string})=>r.child_id)));
 // Recommendation edges are not ancestry: exposing them here can replace the
 // hero title with an unrelated show and hydrate unrelated parent cards.
 const parentIds=await getSql()`select parent_id from media_relationships where child_id=${id} and kind in ('contains','collection','franchise') union select show_id from episodes where media_id=${id}`;
 const seasonRows=includeChildren?await getSql()<{mediaId:string;showId:string;seasonNumber:number}[]>`select media_id as "mediaId",show_id as "showId",season_number as "seasonNumber" from show_seasons where show_id=${id} order by season_number,media_id`:[];
 const seasonItems=new Map((await own(await publicMedia(seasonRows.map((season:{mediaId:string})=>season.mediaId)))).map(season=>[season.id,season]));
 return {item,episodes:children.filter(m=>m.kind==='episode'),members:children.filter(m=>!['season','episode'].includes(m.kind)),parents:await publicMedia(parentIds.map((r:{parent_id:string})=>r.parent_id)),cast:[],credits:[],seasons:seasonRows.map(season=>({...season,title:seasonItems.get(season.mediaId)?.title,item:seasonItems.get(season.mediaId)})),next:null,related:[],collections:[],availability:[],history:[]};
}

/** Guest searches never consult private provider accounts or expose server artwork. */
export async function publicSearch(query:string):Promise<MediaView[]> {
 const words=searchWords(query);if(!words.length)return [];
 const exact=words.map(word=>`${word}:*`).join(' & ');
 const fallback=words.filter(word=>word.length>=4).map(word=>`${word.slice(0,3)}:*`).join(' | ');
 const read=(terms:string)=>getSql()`select m.id from media m where not m.catalogue_excluded and coast_category_enabled(null,'screen') and m.kind in ('movie','show','collection') and coast_search_document(m.title,m.original_title) @@ to_tsquery('simple',${terms}) and exists(select 1 from external_ids x where x.media_id=m.id and x.provider in ('tmdb','trakt')) order by (coast_search_text(m.title)=${normalizeSearch(query)}) desc,ts_rank(coast_search_document(m.title,m.original_title),to_tsquery('simple',${exact})) desc,m.id limit 101`;
 let rows=await read(exact);if(!rows.length&&fallback)rows=await read(fallback);
 return rankSearch(await publicMedia(rows.map((r:{id:string})=>r.id)),query);
}
