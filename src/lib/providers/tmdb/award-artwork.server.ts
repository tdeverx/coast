import * as v from 'valibot';
import type { ProviderTransport } from '../contracts';

const number = v.nullish(v.number());
const text = v.nullish(v.string());
const asset = v.object({file_path:v.string(), iso_639_1:text, vote_average:number, vote_count:number});
const title = v.object({
  images:v.object({logos:v.array(asset), backdrops:v.array(asset), posters:v.array(asset)}),
  origin_country:v.optional(v.array(v.string())), production_countries:v.optional(v.array(v.object({iso_3166_1:v.string()}))),
  genres:v.optional(v.array(v.object({name:v.string()}))), vote_average:number, vote_count:number,
  runtime:number, number_of_seasons:number, number_of_episodes:number
});

export async function awardArtwork(request: ProviderTransport, id: string, signal: AbortSignal) {
  const data = v.parse(title, await request('/3/'+id+'?append_to_response=images', {signal}));
  const rank = (items: typeof data.images.logos) => items
    .filter(item=>/^\/[\w-]+\.(?:jpg|png|svg)$/i.test(item.file_path))
    .sort((a,b)=>(b.vote_average ?? 0)-(a.vote_average ?? 0) || (b.vote_count ?? 0)-(a.vote_count ?? 0))
    .map(item=>({path:item.file_path.replace(/\.svg$/i,'.png'), lang:item.iso_639_1 ?? null}));
  return {logos:rank(data.images.logos),backdrops:rank(data.images.backdrops),posters:rank(data.images.posters),
    country:data.origin_country?.[0] || data.production_countries?.[0]?.iso_3166_1 || '',
    stats:{rating:data.vote_count ? data.vote_average : null,votes:data.vote_count,runtime:data.runtime,
      seasons:data.number_of_seasons,episodes:data.number_of_episodes,genre:data.genres?.[0]?.name}};
}
