import { decodeArtwork, prepare } from '../../../renderers/awards/index.js';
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
export type ArtworkChoices = Partial<Record<'logo'|'scene', {kind:Kind;path:string}>>;
export function preferredArtwork(gallery:Gallery):ArtworkChoices {
  const logo = gallery.logos.find(asset => asset.lang === 'en'), scene = gallery.backdrops.find(asset => !asset.lang);
  return {logo:logo && {kind:'logos',path:logo.path},scene:scene && {kind:'backdrops',path:scene.path}};
}

export async function loadTitle(title:Title, gallery:Gallery, signal:AbortSignal, {logo,scene}=preferredArtwork(gallery)):Promise<Sample | undefined> {
  if (!logo || !scene) return;
  const [front,back] = await Promise.all([readImage(imageUrl(logo.kind,logo.path),signal),readImage(imageUrl(scene.kind,scene.path),signal)]);
  return {title,gallery,logo:front,scene:back,scenePath:scene.path,logoPath:logo.path,country:gallery.country,stats:gallery.stats};
}
/** What stands there until a title is, and without a connection. Without a pattern of its own the mark is on both sides. */
export async function coastSample(pattern: HTMLCanvasElement | undefined, signal:AbortSignal):Promise<Sample> {
  const logo=await readImage('/coast-mark.png',signal);
  return {title:{id:'coast/1',title:'Coast',year:''},country:'',logo,scene:pattern?prepare(pattern):logo};
}
