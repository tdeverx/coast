import * as v from 'valibot';
import {galleryAsset,sizeOf,uniqueGallery,youtubeAsset,type GalleryAsset} from '#lib/media/gallery.js';
import type {ProviderTransport} from '../contracts';
const imageFile=/^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i;
const list=v.optional(v.pipe(v.array(v.object({file_path:v.nullish(v.string()),width:v.nullish(v.number()),height:v.nullish(v.number())})),v.maxLength(1000)),[]);
/** TMDB has every SVG as a PNG too, which is not as large as the SVG says. A file of any other sort is left out, and never costs the others. */
const filesIn=(images:{file_path?:string|null;width?:number|null;height?:number|null}[])=>images.map(({file_path,...size})=>{const drawn=/\.svg$/i;return {file:(file_path??'').replace(drawn,'.png'),size:drawn.test(file_path??'')?{}:sizeOf(size)};}).filter(({file})=>imageFile.test(file));
/** The other logos of a title in the language of this one, best liked first. */
export async function tmdbLogosLike(read: ProviderTransport, path: string, file: string, signal?: AbortSignal): Promise<string[]> {
  if (!/^(?:movie|tv)\/[1-9][0-9]*$/.test(path)) throw new Error('Invalid TMDB artwork path.');
  const logo = v.object({ file_path: v.pipe(v.string(), v.regex(/^\/[\w-]+\.(?:png|webp|svg)$/i)), iso_639_1: v.optional(v.nullable(v.string())) });
  const { logos } = v.parse(v.object({ logos: v.optional(v.array(logo), []) }), await read(`/3/${path}/images`, { signal })), own = logos.find((one) => one.file_path === `/${file}`);
  return own ? logos.filter((one) => one !== own && (one.iso_639_1 ?? null) === (own.iso_639_1 ?? null)).map((one) => one.file_path.slice(1)) : [];
}
export async function tmdbGallery(read:ProviderTransport,path:string,signal?:AbortSignal){
 if(!/^(?:movie|collection|tv)\/[1-9][0-9]*(?:\/season\/[0-9]+(?:\/episode\/[1-9][0-9]*)?)?$/.test(path))throw new Error('Invalid TMDB artwork path.');
 const images=v.parse(v.object({posters:list,backdrops:list,logos:list,stills:list}),await read(`/3/${path}/images`,{signal}));
 const output:GalleryAsset[]=[];
 for(const [key,type] of [['posters','primary'],['backdrops','backdrop'],['logos','logo'],['stills','screenshot']] as const)
  for(const [index,{file,size}] of filesIn(images[key]).entries())output.push({...galleryAsset(`https://image.tmdb.org/t/p/original${file}`,type,`${type==='primary'?'Poster':type==='backdrop'?'Backdrop':type==='logo'?'Logo':'Still'} ${index+1}`,'TMDB'),...size});
 if(!path.startsWith('collection/'))try{
  const videos=v.parse(v.object({results:v.array(v.object({key:v.string(),site:v.string(),name:v.optional(v.string())}))}),await read(`/3/${path}/videos`,{signal}));
  for(const item of videos.results)if(item.site==='YouTube'){const asset=youtubeAsset(item.key,item.name??'Video','TMDB');if(asset)output.push(asset);}
 }catch{signal?.throwIfAborted();/* Missing videos never discard the image collection. */}
 return uniqueGallery(output);
}
