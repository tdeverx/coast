import {artworkKeys,artworkTypes,type ArtworkImages,type ArtworkType} from '#lib/artwork.js';
import type {MediaCardPresentation,MediaView} from '#lib/ui/types.js';
import {gameLogoSource} from '#lib/games/artwork.js';
export type GalleryAsset={id:string;kind:'image'|'video';image:string;url:string;label:string;artworkType:ArtworkType;source:string;textless?:boolean;/** Of the whole picture in pixels, where its source says so. */width?:number;height?:number};
/** Both, or none of it. */
export const sizeOf=(one:{width?:number|null;height?:number|null}|undefined)=>one?.width&&one.height&&one.width>0&&one.height>0?{width:one.width,height:one.height}:{};
export type GalleryTarget={id:string;title:string;kind:string};
export type GalleryData={items:GalleryAsset[];targets:GalleryTarget[];failures?:string[]};
export const galleryTypeLabels:Record<ArtworkType,string>=Object.fromEntries(artworkKeys.map(type=>[type,artworkTypes[type].label])) as Record<ArtworkType,string>;
export function galleryAsset(image:string,artworkType:ArtworkType,label:string,source:string,url=image,kind:GalleryAsset['kind']='image'):GalleryAsset{
 if(artworkType==='logo'&&image.startsWith('/api/v1/artwork/game-logo?')){
  const original=gameLogoSource(new URL(image,'https://coast.invalid').searchParams.get('src')??'');
  if(original){if(url===image)url=original;image=original;}
 }
 if(artworkType!=='logo')image=image.replace('/igdb/image/upload/t_original/',`/igdb/image/upload/${artworkType==='primary'?'t_cover_big':'t_1080p'}/`).replace('https://image.tmdb.org/t/p/original/','https://image.tmdb.org/t/p/w780/');
 return {id:`${kind}:${image}:${url}`,kind,image,url,label,artworkType,source};
}
function imageIdentity(image:string){
 return image.replace(/(images\.igdb\.com\/igdb\/image\/upload\/)t_[^/]+\//,'$1t_original/')
  .replace(/^\/api\/v1\/artwork\/tmdb\/\w+\/([\w.-]+)(?:\?.*)?$/,'https://image.tmdb.org/t/p/original/$1') // Coast's own copy of it.
  .replace(/(image\.tmdb\.org\/t\/p\/)(?:w\d+|h\d+)\//,'$1original/');
}
export function uniqueGallery(items:GalleryAsset[]){
 const found=new Map<string,GalleryAsset>();
 for(const item of items){const key=`${item.kind}:${imageIdentity(item.image)}:${item.kind==='video'?item.url:''}`;const previous=found.get(key);
  if(!previous||item.source!=='Coast')found.set(key,{...sizeOf(previous),...item,id:key});}
 return [...found.values()];
}
/** Provider-declared textless hero images win; logo selection stays independent. */
export function gameArtwork(items:GalleryAsset[]){
 const logo=items.find(item=>item.kind==='image'&&item.artworkType==='logo');
 const backdrop=items.find(item=>item.kind==='image'&&item.artworkType==='backdrop'&&item.textless&&!/hero_blur/.test(item.image))
  ??items.find(item=>item.kind==='image'&&item.artworkType==='screenshot');
 return {logo:logo?.url,backdrop:backdrop?.url};
}
export function youtubeAsset(id:string,label:string,source:string){
 return /^[A-Za-z0-9_-]{11}$/.test(id)?galleryAsset(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,'thumb',label,source,`https://www.youtube.com/watch?v=${id}`,'video'):null;
}
export function artworkGallery(artwork:ArtworkImages,title:string,source='Coast'){
 return artworkKeys.flatMap(type=>artwork[type]?[galleryAsset(artwork[type]!,type,`${title} · ${artworkTypes[type].label}`,source)]:[]);
}
export function cardGallery(item?:MediaView|MediaCardPresentation){
 if(!item)return [];
 return artworkGallery({...item.artwork,...(item.poster?{primary:item.poster}:{}),...(item.backdrop?{backdrop:item.backdrop}:{}),...(item.logo?{logo:item.logo}:{})},item.title);
}
export function gameGallery(facts:import('#lib/games/model.js').GameCatalogueFacts,title:string){
 return uniqueGallery([...(facts.gallery??[]),...(facts.steamGallery??[]),...(facts.screenshots??[]).map((image,index)=>galleryAsset(image,'screenshot',`${title} · Screenshot ${index+1}`,'IGDB')),
  ...(facts.videos??[]).flatMap(video=>{const asset=youtubeAsset(video.id,video.name,'IGDB');return asset?[asset]:[];})]);
}
