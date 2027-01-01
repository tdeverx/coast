import type { SearchPerson } from '#lib/search-answer.js';
import { awardArtwork } from './award-artwork.server';
import {tmdbGallery,tmdbLogosLike} from './gallery.server';
import { tmdbArtwork } from './artwork';
import { tmdbCastFeatures, tmdbCrewFeatures } from './taste-credits';
import * as v from 'valibot';
import { tmdbInsights, tmdbMaker, tmdbPeople, tmdbPerson } from './details.server';
import type { DiscoverKind, Metadata, MetadataProvider, ProviderTransport } from '../contracts';
const text = v.nullish(v.string());
const number = v.nullish(v.number());
const item = v.object({
  id: v.number(),
  media_type: text,
  title: text,
  name: text,
  original_title: text,
  original_name: text,
  overview: text,
  poster_path: text,
  backdrop_path: text,
  still_path: text,
  release_date: text,
  first_air_date: text,
  air_date: text,
  runtime: number,
  season_number: number,
  episode_number: number,
});
const result = v.object({ results: v.array(item) });
const multiResult = v.object({results:v.array(v.object({
  ...item.entries,
  profile_path:v.fallback(text,undefined),
  known_for:v.fallback(v.optional(v.array(v.object({title:text,name:text})),[]),[]),
}))});
const listing = v.object({ results: v.array(item), total_pages: v.number(), total_results: v.number() });
const castMember = v.object({
  id: v.number(),
  name: v.string(),
  character: text,
  profile_path: text,
  order: number,
  total_episode_count: number,
  roles: v.optional(v.array(v.object({ character: v.string(), episode_count: number })), []),
});
const crewMember=v.object({id:v.number(),name:v.string(),job:v.optional(v.string(),'')});
const releaseCreditFields = {
  crew: v.fallback(v.optional(v.array(crewMember)),undefined),
  guest_stars: v.fallback(v.optional(v.array(castMember)),undefined),
};
const keyword=v.object({id:v.number(),name:v.string()});
const organisation = v.object({id:v.optional(v.number()),name:v.string()});
const credits = v.object({
  crew:v.optional(v.array(crewMember),[]),
  cast: v.array(castMember),
  guest_stars: v.optional(v.array(castMember), []),
});
const aggregateCrew = v.object({
  id: v.number(), name: v.string(),
  jobs: v.optional(v.array(v.object({job:v.string(),episode_count:v.fallback(v.number(),0)})),[]),
});
const detail = v.object({
  keywords:v.optional(v.object({keywords:v.optional(v.array(keyword),[]),results:v.optional(v.array(keyword),[])})),
  credits: v.optional(credits),
  aggregate_credits: v.optional(v.object({
    cast:v.optional(v.array(castMember)),
    crew:v.fallback(v.optional(v.array(aggregateCrew),[]),[]),
  })),
  created_by: v.fallback(v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),[]),
  ...releaseCreditFields,
  recommendations: v.optional(result),
  ...item.entries,
  status: text, tagline: text, original_language: text, last_air_date: text,
  number_of_seasons: number, number_of_episodes: number, budget: number, revenue: number,
  vote_average: number, vote_count: number,
  networks: v.fallback(v.optional(v.array(organisation)),undefined),
  production_companies: v.fallback(v.optional(v.array(organisation)),undefined),
  production_countries: v.fallback(v.optional(v.array(v.object({iso_3166_1:v.string()}))),undefined),
  spoken_languages: v.fallback(v.optional(v.array(v.object({iso_639_1:v.string()}))),undefined),
  next_episode_to_air: v.nullish(v.object({ name:text, air_date:text, season_number:number, episode_number:number })),
  images: v.optional(
    v.object({
      logos: v.optional(v.array(v.object({ file_path: v.string(), iso_639_1: text })), []),
      backdrops: v.optional(v.array(v.object({ file_path: v.string(), iso_639_1: text })), []),
    })
  ),
  genres: v.nullish(v.array(v.object({ name: v.string() }))),
  seasons: v.optional(
    v.array(
      v.object({ ...item.entries, id: v.optional(v.number(), 0), season_number: v.number(), episode_count: number })
    ),
    []
  ),
  episodes: v.optional(v.array(v.object({...item.entries,...releaseCreditFields})), []),
  external_ids: v.optional(v.object({ imdb_id: text, tvdb_id: number })),
  belongs_to_collection: v.nullish(v.object({ id: v.number(), name: v.string() })),
  videos: v.optional(
    v.object({
      results: v.array(
        v.object({
          key: v.string(),
          site: v.string(),
          type: v.string(),
          official: v.optional(v.boolean()),
        })
      ),
    })
  ),
  release_dates: v.optional(
    v.object({
      results: v.array(
        v.object({
          iso_3166_1: v.string(),
          release_dates: v.array(v.object({ certification: v.string() })),
        })
      ),
    })
  ),
  content_ratings: v.optional(
    v.object({ results: v.array(v.object({ iso_3166_1: v.string(), rating: v.string() })) })
  ),
});
function mapItem(
  data: v.InferOutput<typeof item>,
  kind: Metadata['kind'],
  language: string,
  region: string
): Metadata {
  const date = data.release_date || data.first_air_date || data.air_date;
  return {
    provider: 'tmdb',
    externalId: String(data.id),
    kind,
    title: data.title || data.name || 'Untitled',
    originalTitle: data.original_title || data.original_name || undefined,
    overview: data.overview || undefined,
    posterPath: tmdbArtwork(data.poster_path, 'w780'),
    backdropPath: tmdbArtwork(data.backdrop_path || data.still_path, 'original'),
    artwork: {
      primary: tmdbArtwork(data.poster_path, 'w780'),
      backdrop: tmdbArtwork(data.backdrop_path || data.still_path, 'original'),
      thumb: tmdbArtwork(data.still_path, 'w780'),
    },
    releaseDate: date || undefined,
    runtimeMinutes: data.runtime || undefined,
    language,
    region,
    seasonNumber: data.season_number ?? undefined,
    episodeNumber: data.episode_number ?? undefined,
  };
}
function crewFacts(people:v.InferOutput<typeof crewMember>[]) {
  const credits=new Map<string,{id:string;name:string;role:string}>();
  for(const person of people){
    if(!person.job)continue;
    const key=person.id+':'+person.job;
    if(!credits.has(key))credits.set(key,{id:String(person.id),name:person.name.slice(0,250),role:person.job.slice(0,150)});
  }
  return [...credits.values()];
}

function seriesCrew(people:v.InferOutput<typeof aggregateCrew>[],episodes:number|null|undefined){
  if(!Number.isSafeInteger(episodes)||!episodes||episodes<1)return [];
  // TV /credits describes the newest season. Only a recurring role in /aggregate_credits
  // establishes breadth across a series. Job counts may overlap, so never sum them.
  const minimum=episodes===1?1:Math.max(2,Math.ceil(episodes/4));
  return people.flatMap(({id,name,jobs})=>jobs
    .filter(job=>Number.isSafeInteger(job.episode_count)&&job.episode_count>=minimum&&job.episode_count<=episodes)
    .map(job=>({id,name,job:job.job,episodes:job.episode_count})))
    .sort((a,b)=>b.episodes-a.episodes||a.id-b.id||a.job.localeCompare(b.job));
}

type ReleaseCredits=Pick<v.InferOutput<typeof detail>,'credits'|'crew'|'guest_stars'>;
function releaseCredits(data:ReleaseCredits):Pick<Metadata,'cast'|'facts'|'tasteFeatures'> {
  if(!data.credits&&!data.crew&&!data.guest_stars)return {};
  const regulars=data.credits?.cast??[];
  const guests=[...(data.guest_stars??[]),...(data.credits?.guest_stars??[])];
  const people=new Map([...regulars,...guests].map(person=>[person.id,person]));
  const crew=crewFacts([...(data.credits?.crew??[]),...(data.crew??[])]);
  return {
    cast:data.credits||data.guest_stars?[...people.values()].map(person=>({
      id:person.id,name:person.name,character:person.character??'',portrait:tmdbArtwork(person.profile_path),
    })):undefined,
    facts:data.credits||data.crew?{credits:crew.slice(0,40)}:undefined,
    // Embedded season summaries carry a subset of the episode's credits. Save those in the
    // snapshot while leaving the normalized row from a full episode refresh intact.
    tasteFeatures:data.credits?{cast:tmdbCastFeatures([...guests,...regulars]),...tmdbCrewFeatures(crew)}:undefined,
  };
}

export class TmdbAdapter implements MetadataProvider {
  constructor(
    private request: ProviderTransport,
    private language = 'en-US',
    private region = 'GB',
    readonly cacheScope?: string
  ) {}
  private path(path: string, params: Record<string, string | number> = {}) {
    const query = new URLSearchParams({
      language: this.language,
      ...Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)])),
    });
    return `${path}?${query}`;
  }
  async findPersonByImdb(imdbId:string,signal?:AbortSignal) {
    if(!/^nm[0-9]+$/.test(imdbId))throw new Error('Invalid IMDb person ID.');
    const data=v.parse(v.object({person_results:v.array(v.object({id:v.pipe(v.number(),v.safeInteger(),v.minValue(1)),name:v.string(),profile_path:v.nullish(v.string())}))}),
      await this.request(this.path(`/3/find/${imdbId}`,{external_source:'imdb_id'}),{signal}));
    return data.person_results.map(person=>({id:person.id,name:person.name,portrait:tmdbArtwork(person.profile_path,'w342')}));
  }
  async findExternalId(source: 'imdb' | 'tvdb', id: string, kind: DiscoverKind | 'episode') {
    const key = kind === 'movie' ? 'movie_results' : kind === 'show' ? 'tv_results' : 'tv_episode_results';
    const match = v.object({ ...item.entries, show_id: number });
    const data = v.parse(v.object({ [key]: v.array(match) }),
      await this.request(this.path(`/3/find/${encodeURIComponent(id)}`, { external_source: `${source}_id` })));
    return (data[key] ?? []).map(result => ({ id: String(result.id), showId: result.show_id == null ? undefined : String(result.show_id) }));
  }
  async search(query: string, page = 1) {
    return (await this.multi(query, page)).titles;
  }
  /** One request for titles and people. A person's known-for titles are
   * captions, never new catalogue imports. */
  async multi(query:string, page = 1) {
    const data = v.parse(multiResult, await this.request(this.path('/3/search/multi', {query,page,include_adult:'false'})));
    const titles:Metadata[] = [], people:SearchPerson[] = [];
    for (const x of data.results) {
      if (x.media_type === 'movie' || x.media_type === 'tv') {
        titles.push(mapItem(x,x.media_type === 'tv' ? 'show' : 'movie',this.language,this.region));
      } else if (x.media_type === 'person' && x.name?.trim() && Number.isSafeInteger(x.id) && x.id > 0) {
        people.push({id:x.id,name:x.name.trim(),portrait:tmdbArtwork(x.profile_path,'w342'),
          knownFor:x.known_for.map(work => work.title || work.name).find(Boolean) ?? undefined,here:false});
      }
    }
    return {titles,people};
  }
  awardArtwork(id: string, signal: AbortSignal) {
    return awardArtwork(this.request, id, signal);
  }
  gallery(path:string,signal?:AbortSignal){return tmdbGallery(this.request,path,signal);}
  logosLike(path: string, file: string, signal?: AbortSignal) { return tmdbLogosLike(this.request, path, file, signal); }
  async awardDiscovery(signal: AbortSignal) {
    const movie = Math.random() < 0.5;
    const data = v.parse(result, await this.request(this.path('/3/discover/' + (movie ? 'movie' : 'tv'), {
      page: 1 + Math.floor(Math.random() * 100), sort_by: 'popularity.desc', include_adult: 'false',
    }), {signal}));
    return data.results.map(item => mapItem(item, movie ? 'movie' : 'show', this.language, this.region));
  }
  async trending(page = 1, signal?: AbortSignal) {
    const data = v.parse(result, await this.request(this.path('/3/trending/all/week', { page }), { signal }));
    return data.results
      .filter((x) => x.media_type === 'movie' || x.media_type === 'tv')
      .map((x) => mapItem(x, x.media_type === 'tv' ? 'show' : 'movie', this.language, this.region));
  }
  async recent(kind: DiscoverKind, page = 1, signal?: AbortSignal) {
    const data = v.parse(
      result,
      await this.request(
        this.path(`/3/${kind === 'show' ? 'tv/on_the_air' : 'movie/now_playing'}`, {
          page,
          region: this.region,
        }), { signal }
      )
    );
    return data.results.map((x) => mapItem(x, kind, this.language, this.region));
  }
  async browse(kind: DiscoverKind, order: 'popular' | 'rated' | 'upcoming', from: string, through: string, genre?: number, signal?: AbortSignal) {
    const date = kind === 'movie' ? 'primary_release_date' : 'first_air_date';
    const params: Record<string, string | number> = {
      page: 1, include_adult: 'false',
      sort_by: order === 'rated' ? 'vote_average.desc' : order === 'upcoming' ? `${date}.asc` : 'popularity.desc',
      [`${date}.lte`]: through,
    };
    if (kind === 'movie') params.region = this.region;
    if (order === 'upcoming') params[`${date}.gte`] = from;
    if (order === 'rated') params['vote_count.gte'] = 200;
    if (genre) params.with_genres = genre;
    const data = v.parse(result, await this.request(this.path(`/3/discover/${kind === 'movie' ? 'movie' : 'tv'}`,params), { signal }));
    return data.results.slice(0,20).map(item => mapItem(item,kind,this.language,this.region));
  }
  /** What a network or a studio made, twenty at a time. A network has shows, a studio movies. TMDB ends at page 500. */
  async madeBy(kind: DiscoverKind, maker: number, order: 'popular' | 'rated' | 'newest', page: number, today: string, signal?: AbortSignal) {
    const date = kind === 'movie' ? 'primary_release_date' : 'first_air_date';
    const params: Record<string, string | number> = {
      page, include_adult: 'false', [kind === 'movie' ? 'with_companies' : 'with_networks']: maker,
      sort_by: order === 'rated' ? 'vote_average.desc' : order === 'newest' ? `${date}.desc` : 'popularity.desc',
    };
    if (order === 'rated') params['vote_count.gte'] = 100;
    if (order === 'newest') { params[`${date}.lte`] = today; params['vote_count.gte'] = 5; }
    const data = v.parse(listing, await this.request(this.path(`/3/discover/${kind === 'movie' ? 'movie' : 'tv'}`, params), { signal }));
    return { items: data.results.map(item => mapItem(item, kind, this.language, this.region)), pages: Math.min(500, data.total_pages), total: data.total_results };
  }
  maker(kind: DiscoverKind, id: number, signal?: AbortSignal) { return tmdbMaker(this.request, kind, id, signal); }
  /** Everyone in it and everyone who made it. `path` like `movie/27205` or `tv/1396/season/1`. */
  people(path: string, signal?: AbortSignal) { return tmdbPeople(this.request, path, this.language, signal); }
  async recommendations(kind: DiscoverKind, id: string) {
    const data = v.parse(
      result,
      await this.request(
        this.path(
          `/3/${kind === 'show' ? 'tv' : 'movie'}/${encodeURIComponent(id)}/recommendations`
        )
      )
    );
    return data.results.map((x) => mapItem(x, kind, this.language, this.region));
  }
  // Keep bundled responses attached to exactly the inventory that supplied
  // them. A later refresh must never consume leftovers from another request.
  private readonly bundledSeasons = new WeakMap<Metadata, { requested: number[]; found: Map<number,Metadata> }>();

  private readSeasonBundle(response: unknown, showId: string, numbers: readonly number[], data = v.parse(detail,response)) {
    const found = new Map<number,Metadata>();
    if (String(data.id) !== showId) return found;
    const raw = response as Record<string, unknown>;
    for (const n of numbers) {
      const key = 'season/'+n, entry = raw[key] as Record<string, unknown> | undefined;
      const descriptor = data.seasons.find(row => row.season_number === n);
      const seasonId = descriptor?.id;
      if (!seasonId || entry?.season_number !== n || !Array.isArray(entry.episodes) ||
          (descriptor.episode_count != null && descriptor.episode_count !== entry.episodes.length) ||
          (entry.id != null && entry.id !== seasonId) || !raw[key+'/credits']) continue;
      const parsed = v.safeParse(detail, { ...entry, id: seasonId, credits: raw[key+'/credits'] });
      if (!parsed.success || parsed.output.episodes.some(ep => ep.season_number !== n)) continue;
      found.set(n, this.mapSeason(parsed.output, showId, n));
    }
    return found;
  }

  async seriesSeasons(show: Metadata) {
    const initial = this.bundledSeasons.get(show);
    const prepared = initial?.found ?? new Map<number, Metadata>();
    const remaining = (show.children ?? []).map(s=>s.seasonNumber!).filter(n=>!initial?.requested.includes(n) && !prepared.has(n));
    // Subsequent parent requests have all 20 append slots available. The
    // last single season is cheaper to fetch through its own endpoint.
    for (let i=0; i+1<remaining.length; i+=10) {
      const numbers = remaining.slice(i,i+10);
      const response = await this.request(this.path('/3/tv/'+encodeURIComponent(show.externalId),{
        append_to_response:numbers.flatMap(n=>['season/'+n,'season/'+n+'/credits']).join(','),
      }));
      const found = this.readSeasonBundle(response,show.externalId,numbers);
      for (const [number,season] of found) prepared.set(number,season);
      if (!found.size) break;
    }
    return prepared;
  }

  async details(kind: DiscoverKind, id: string, includeRecommendations = true, seasons: readonly number[] = []): Promise<Metadata> {
    const append = ['external_ids', 'keywords', 'videos', 'release_dates', 'content_ratings', 'images'];
    if (includeRecommendations) append.push('recommendations');
    if (kind === 'show') append.push('aggregate_credits');
    append.push('credits');
    // TMDB accepts 20 appended endpoints in total. Each requested season
    // needs both its own details and its credits, returned as sibling keys.
    const requested = kind === 'show' ? [...new Set(seasons)].filter(n => Number.isSafeInteger(n) && n >= 0)
      .slice(0, Math.floor((20 - append.length) / 2)) : [];
    for (const n of requested) append.push(`season/${n}`, `season/${n}/credits`);
    const response = await this.request(
      this.path(`/3/${kind === 'show' ? 'tv' : 'movie'}/${encodeURIComponent(id)}`, {
        append_to_response: append.join(','),
        include_image_language: `${this.language.split('-')[0]},en,null`,
      })
    );
    const data = v.parse(detail, response);
    const metadata = mapItem(data, kind, this.language, this.region);
    if (requested.length) this.bundledSeasons.set(metadata,{requested,found:this.readSeasonBundle(response,id,requested,data)});
    const organisations = (items: v.InferOutput<typeof organisation>[] | undefined) =>
      items?.slice(0, 24).map(item => ({id: item.id === undefined ? undefined : String(item.id), name: item.name.slice(0, 250)}));
    const next = data.next_episode_to_air;
    metadata.facts = {
      status: data.status?.slice(0, 100), tagline: data.tagline?.slice(0, 500),
      originalLanguage: data.original_language ?? undefined,
      languages: data.spoken_languages?.slice(0, 24).map(item => item.iso_639_1),
      countries: data.production_countries?.slice(0, 24).map(item => item.iso_3166_1),
      networks: organisations(data.networks), studios: organisations(data.production_companies),
      lastAiredOn: data.last_air_date || undefined,
      seasonCount: data.number_of_seasons ?? undefined, episodeCount: data.number_of_episodes ?? undefined,
      budgetUsd: data.budget || undefined, revenueUsd: data.revenue || undefined,
      audience: data.vote_average != null && data.vote_count
        ? {score:data.vote_average, votes:data.vote_count, scale:10} : undefined,
      nextEpisode: next ? { title:next.name?.slice(0,250),date:next.air_date??undefined,
        season:next.season_number??undefined,episode:next.episode_number??undefined } : next,
    };
    const logos = data.images?.logos ?? [];
    const logo =
      logos.find((image) => image.iso_639_1 === this.language.split('-')[0]) ??
      logos.find((image) => image.iso_639_1 === 'en') ??
      logos.find((image) => !image.iso_639_1) ??
      logos[0];
    // A backdrop in a language has the title on it, which is what a thumbnail is.
    const titled = data.images?.backdrops ?? [];
    const thumb = titled.find((image) => image.iso_639_1 === this.language.split('-')[0]) ?? titled.find((image) => image.iso_639_1 === 'en');
    metadata.artwork = { ...metadata.artwork, logo: tmdbArtwork(logo?.file_path, 'original'), ...(thumb && { thumb: tmdbArtwork(thumb.file_path, 'original') }) };
    metadata.artworkUpdatedAt = new Date().toISOString();
    metadata.cast = (data.aggregate_credits?.cast ?? data.credits?.cast ?? [])
      .slice(0, 40)
      .map((person) => ({
        id: person.id,
        name: person.name,
        character: person.character ?? person.roles.map((role) => role.character).join(' / '),
        portrait: tmdbArtwork(person.profile_path, 'original'),
      }));
    const feature=(person:{id:number;name:string})=>({id:`tmdb:${person.id}`,name:person.name});
    const creators=kind==='show'?data.created_by.map(person=>({...person,job:'Creator'})):[];
    const crew=crewFacts(kind==='show'
      ?[...creators,...seriesCrew(data.aggregate_credits?.crew??[],data.number_of_episodes)]
      :data.credits?.crew??[]);
    if(kind==='show'||data.credits)metadata.facts.credits=crew.slice(0,40);
    metadata.tasteFeatures={
      tags:[...(data.keywords?.keywords??[]),...(data.keywords?.results??[])].map(feature),
      cast:tmdbCastFeatures(data.aggregate_credits?.cast ?? data.credits?.cast ?? [], kind, data.number_of_episodes),
      ...tmdbCrewFeatures(crew),
      franchises:data.belongs_to_collection?[{id:`tmdb:${data.belongs_to_collection.id}`,name:data.belongs_to_collection.name}]:[],
    };
    if (includeRecommendations)
      metadata.recommendations = (data.recommendations?.results ?? [])
        .filter((entry) => entry.id !== data.id)
        .slice(0, 20)
        .map((entry) => mapItem(entry, kind, this.language, this.region));
    metadata.genres = data.genres?.map((x) => x.name);
    metadata.externalIds = {
      tmdb: String(data.id),
      ...(data.external_ids?.imdb_id ? { imdb: data.external_ids.imdb_id } : {}),
      ...(data.external_ids?.tvdb_id ? { tvdb: String(data.external_ids.tvdb_id) } : {}),
    };
    metadata.certificate =
      data.release_dates?.results
        .find((x) => x.iso_3166_1 === this.region)
        ?.release_dates.find((x) => x.certification)?.certification ||
      data.content_ratings?.results.find((x) => x.iso_3166_1 === this.region)?.rating;
    const trailer =
      data.videos?.results.find(
        (x) => x.site === 'YouTube' && x.type === 'Trailer' && x.official
      ) || data.videos?.results.find((x) => x.site === 'YouTube' && x.type === 'Trailer');
    if (trailer && /^[\w-]{11}$/.test(trailer.key)) metadata.trailerKey = trailer.key;
    if (data.belongs_to_collection)
      metadata.collection = {
        id: String(data.belongs_to_collection.id),
        name: data.belongs_to_collection.name,
      };
    else if (data.belongs_to_collection === null) metadata.collection = null;
    if (kind === 'show')
      metadata.children = data.seasons.map((x) => ({
        ...mapItem(x, 'season', this.language, this.region),
        provider: 'tmdb',
        externalId: `${id}:season:${x.season_number}`,
        kind: 'season',
        title: x.name || (x.season_number === 0 ? 'Specials' : `Season ${x.season_number}`),
        language: this.language,
        region: this.region,
        seasonNumber: x.season_number,
      }));
    return metadata;
  }
  async collection(id: string): Promise<Metadata> {
    const data = v.parse(
      v.object({ ...item.entries, parts: v.pipe(v.array(item), v.maxLength(1000)) }),
      await this.request(this.path(`/3/collection/${encodeURIComponent(id)}`))
    );
    const children = data.parts
      .map((part) => mapItem(part, 'movie', this.language, this.region))
      .sort((a, b) => (a.releaseDate ?? '9999').localeCompare(b.releaseDate ?? '9999'));
    return {
      ...mapItem(data, 'collection', this.language, this.region),
      artworkUpdatedAt: new Date().toISOString(),
      children,
    };
  }
  async season(showId: string, seasonNumber: number): Promise<Metadata> {
    const data = v.parse(
      detail,
      await this.request(
        this.path(`/3/tv/${encodeURIComponent(showId)}/season/${seasonNumber}`, {
          append_to_response: 'credits',
        })
      )
    );
    if ((data.season_number != null && data.season_number !== seasonNumber) ||
        data.episodes.some(ep=>ep.season_number!=null && ep.season_number!==seasonNumber))
      throw new Error('TMDB returned a different season than requested.');
    return this.mapSeason(data, showId, seasonNumber);
  }
  private mapSeason(data: v.InferOutput<typeof detail>, showId: string, seasonNumber: number): Metadata {
    return {
      ...mapItem(data, 'season', this.language, this.region),
      externalId: `${showId}:season:${seasonNumber}`,
      seasonNumber,
      ...releaseCredits(data),
      children: data.episodes.map((x) => ({
        ...mapItem(x, 'episode', this.language, this.region),
        ...releaseCredits(x),
        seasonNumber,
      })),
    };
  }
  async episode(showId: string, seasonNumber: number, episodeNumber: number, includeExternalIds = false): Promise<Metadata> {
    const data = v.parse(
      detail,
      await this.request(
        this.path(
          `/3/tv/${encodeURIComponent(showId)}/season/${seasonNumber}/episode/${episodeNumber}`,
          { append_to_response: includeExternalIds ? 'credits,external_ids' : 'credits' }
        )
      )
    );
    return {
      ...mapItem(data, 'episode', this.language, this.region),
      ...(includeExternalIds && { externalIds: {
        ...(data.external_ids?.imdb_id ? { imdb: data.external_ids.imdb_id } : {}),
        ...(data.external_ids?.tvdb_id ? { tvdb: String(data.external_ids.tvdb_id) } : {}),
      } }),
      seasonNumber,
      episodeNumber,
      ...releaseCredits(data),
    };
  }
  insights(path: string, page = 1) {
    return tmdbInsights(this.request, path, this.language, page, this.cacheScope);
  }
  person(id: number) {
    return tmdbPerson(this.request, id, this.language);
  }
}
