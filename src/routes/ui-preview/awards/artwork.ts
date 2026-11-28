import { decodeArtwork, prepare } from '../../../../renderers/awards/index.js';
import type { awardArtwork } from '#lib/providers/tmdb/award-artwork.server.js';

export type Title = {id: string; title: string; year: string};
export type Gallery = Awaited<ReturnType<typeof awardArtwork>>;
export type Kind = 'logos' | 'backdrops' | 'posters';
export type Art = ReturnType<typeof prepare> & {depthFrame?: HTMLCanvasElement};
export type Sample = {title:Title;country:string;stats?:Gallery['stats'];logo:Art;scene:Art; gallery?: Gallery; scenePath?:string;logoPath?:string};

export async function getArtwork<T>(query: Record<string,string>, signal: AbortSignal): Promise<T> {
  const response = await fetch('/ui-preview/awards/artwork?' + new URLSearchParams(query), {signal});
  if (!response.ok) throw Error((await response.json().catch(()=>({}))).message || 'Could not load TMDB artwork.');
  return response.json();
}
export const imageUrl = (kind:Kind, path:string) => '/api/v1/artwork/tmdb/' + (kind === 'backdrops' ? 'w780' : 'w342') + path;
export async function readImage(url:string, signal:AbortSignal):Promise<Art> {
  const response = await fetch(url,{signal});
  if (!response.ok) throw Error('Could not load the selected image.');
  return decodeArtwork(await response.blob());
}
export async function loadTitle(title:Title, gallery:Gallery, signal:AbortSignal):Promise<Sample | undefined> {
  const logo = gallery.logos.find(asset => asset.lang === 'en'), scene = gallery.backdrops.find(asset => !asset.lang);
  if (!logo || !scene) return;
  const [front,back] = await Promise.all([readImage(imageUrl('logos',logo.path),signal),readImage(imageUrl('backdrops',scene.path),signal)]);
  return {title,gallery,logo:front,scene:back,scenePath:scene.path,logoPath:logo.path,country:gallery.country,stats:gallery.stats};
}
export async function coastSample(pattern: HTMLCanvasElement, signal:AbortSignal):Promise<Sample> {
  return {title:{id:'coast/1',title:'Coast',year:''},country:'',logo:await readImage('/coast-mark.png',signal),scene:prepare(pattern)};
}
