import type {CatalogueFacts,CastMember} from '../contracts';
import type {TasteDimension,TasteFeature,TasteFeatures} from '#lib/social/taste-profile.js';

const roles=new Map<string,TasteDimension>([
 ['Director','directors'],['Writer','writers'],['Screenplay','writers'],['Teleplay','writers'],['Story','writers'],
 ['Original Music Composer','composers'],['Composer','composers'],
 ['Director of Photography','cinematographers'],['Cinematography','cinematographers'],
]);

/** TMDB person IDs span titles and distinguish people who share a credit name. */
export function tmdbCrewFeatures(credits:CatalogueFacts['credits']):TasteFeatures{
 const features:TasteFeatures={},seen=new Set<string>();
 for(const person of Array.isArray(credits)?credits:[]){
  const dimension=roles.get(person?.role);
  if(!dimension||!/^\d+$/.test(person.id)||typeof person.name!=='string'||!person.name.trim())continue;
  const key=dimension+':'+person.id;
  if(seen.has(key))continue;
  seen.add(key);
  (features[dimension]??=[]).push({id:'tmdb:'+person.id,name:person.name.trim()});
 }
 return features;
}

type CastCredit = Pick<CastMember, 'id' | 'name'> & {
  order?: number | null;
  total_episode_count?: number | null;
  roles?: readonly {episode_count?: number | null}[];
};

export function tmdbCastFeatures(people: readonly CastCredit[], kind?: string, totalEpisodes?: number | null): TasteFeature[] {
  const entries = new Map<number, TasteFeature>();
  for (const person of people) {
    if (!Number.isSafeInteger(person?.id) || person.id <= 0 || typeof person.name !== 'string' || !person.name.trim()) continue;
    if (entries.has(person.id)) continue;
    const feature: TasteFeature = {id: 'tmdb:' + person.id, name: person.name.trim()};
    if (kind === 'movie' && person.order != null && Number.isSafeInteger(person.order) && person.order >= 0) {
      feature.order = person.order;
    } else if (kind === 'show' && totalEpisodes && Number.isSafeInteger(totalEpisodes)) {
      // One episode can include several characters played by the same person.
      const episodes = person.total_episode_count ?? person.roles?.reduce((max, role) => Math.max(max, role.episode_count ?? 0), 0);
      if (episodes && Number.isSafeInteger(episodes) && episodes > 0 && episodes <= totalEpisodes) {
        feature.episodes = episodes;
        feature.totalEpisodes = totalEpisodes;
      }
    }
    entries.set(person.id, feature);
  }
  return [...entries.values()];
}
