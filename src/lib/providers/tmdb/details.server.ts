import * as v from 'valibot';
import type { CreditedPeople, MediaInsights, PersonDetails } from '#lib/media/details.js';
import type { MakerFacts } from '#lib/media/makers.js';
import type { CastMember, DiscoverKind, ProviderTransport } from '../contracts';
import { tmdbArtwork } from './artwork';
import { providerCache } from '../../server/utils/provider-cache';
const text = v.nullish(v.string());
const num = v.nullish(v.number());
const person = v.object({
  id: v.number(),
  name: v.string(),
  profile_path: text,
  job: text,
  department: text,
});
const names = v.optional(v.array(v.object({ name: v.string() })), []);
type InsightSummary = Omit<MediaInsights, 'reviews' | 'page' | 'pages' | 'incomplete'>;
const summaries = providerCache<InsightSummary>(100, 15 * 60_000);
const genreLists=providerCache<{id:number;name:string}[]>(16,24*60*60_000);

async function insightSummary(request: ProviderTransport, path: string, language: string): Promise<InsightSummary> {
  const query = new URLSearchParams({ language, append_to_response: 'credits' });
  const data = v.parse(
    v.object({
      vote_average: num,
      vote_count: num,
      status: text,
      tagline: text,
      original_language: text,
      release_date: text,
      first_air_date: text,
      air_date: text,
      last_air_date: text,
      number_of_episodes: num,
      number_of_seasons: num,
      budget: num,
      revenue: num,
      networks: names,
      production_companies: names,
      spoken_languages: v.optional(v.array(v.object({ english_name: v.string() })), []),
      next_episode_to_air: v.nullish(
        v.object({ name: text, air_date: text, season_number: num, episode_number: num })
      ),
      created_by: v.optional(v.array(person), []),
      credits: v.optional(v.object({ crew: v.optional(v.array(person), []) })),
    }),
    await request(`/3/${path}?${query}`)
  );
  const facts: MediaInsights['facts'] = [];
  const add = (label: string, value: unknown) => {
    if (value !== undefined && value !== null && value !== '')
      facts.push({ label, value: String(value) });
  };
  add('Status', data.status);
  add('Released', data.release_date || data.first_air_date || data.air_date);
  add('Last aired', data.last_air_date);
  add('Seasons', data.number_of_seasons);
  add('Episodes', data.number_of_episodes);
  add('Languages', data.spoken_languages.map((x) => x.english_name).join(', '));
  add('Network', data.networks.map((x) => x.name).join(', '));
  add('Production', data.production_companies.map((x) => x.name).join(', '));
  if (data.budget)
    add(
      'Budget',
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(data.budget)
    );
  if (data.revenue)
    add(
      'Box office',
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(data.revenue)
    );
  if (data.next_episode_to_air)
    add(
      'Next episode',
      [data.next_episode_to_air.name, data.next_episode_to_air.air_date].filter(Boolean).join(' · ')
    );
  const crew = new Map<number, MediaInsights['crew'][number]>();
  // TMDB keeps who made a show apart from its crew.
  for (const p of [...data.created_by.map((one) => ({ ...one, job: 'Creator' })), ...(data.credits?.crew ?? [])]) {
    const old = crew.get(p.id);
    if (old) {
      if (p.job && !old.character.split(' · ').includes(p.job)) old.character += ` · ${p.job}`;
    } else
      crew.set(p.id, {
        id: p.id,
        name: p.name,
        character: p.job ?? p.department ?? '',
        portrait: tmdbArtwork(p.profile_path, 'w342'),
      });
  }
  return {
    source: 'TMDB',
    url: `https://www.themoviedb.org/${path}`,
    rating: data.vote_count ? (data.vote_average ?? undefined) : undefined,
    votes: data.vote_count ?? undefined,
    facts,
    money: data.budget && data.revenue ? { cost: data.budget, made: data.revenue } : undefined,
    crew: [...crew.values()],
  };
}
/** Facts/credits have one bounded lifetime across review pages. Source checks precede callers. */
export async function tmdbInsights(
  request: ProviderTransport,
  path: string,
  language: string,
  page = 1,
  scope?: string
): Promise<MediaInsights> {
  const read = () => insightSummary(request, path, language);
  const summary = await (scope ? summaries(JSON.stringify([scope, language, path]), read) : read());
  let incomplete = false;
  let reviews: MediaInsights['reviews'] = [],
    pages = 0;
  if (/^(movie|tv)\/\d+$/.test(path)) {
    try {
      const response = v.parse(
        v.object({
          total_pages: v.number(),
          results: v.array(
            v.object({
              id: v.string(),
              author: v.string(),
              content: v.string(),
              created_at: text,
              author_details: v.optional(v.object({ rating: num })),
            })
          ),
        }),
        await request(`/3/${path}/reviews?${new URLSearchParams({ language, page: String(page) })}`)
      );
      pages = response.total_pages;
      reviews = response.results.map((r) => ({
        id: r.id,
        author: r.author,
        text: r.content,
        date: r.created_at ?? undefined,
        rating: r.author_details?.rating ?? undefined,
        spoiler: true,
        url: `https://www.themoviedb.org/review/${encodeURIComponent(r.id)}`,
      }));
    } catch {
      incomplete = true;
    }
  }
  return { ...summary, incomplete, reviews, page, pages };
}
export async function tmdbPerson(
  request: ProviderTransport,
  id: number,
  language: string
): Promise<PersonDetails> {
  const credit = v.object({
    id: v.number(),
    media_type: v.string(),
    title: text,
    name: text,
    overview: text,
    poster_path: text,
    backdrop_path: text,
    release_date: text,
    first_air_date: text,
    character: text,
    job: text,
    department: text,
    popularity: num,
    genre_ids:v.optional(v.array(v.number()),[]),
  });
  const data = v.parse(
    v.object({
      id: v.number(),
      name: v.string(),
      biography: text,
      profile_path: text,
      known_for_department: text,
      birthday: text,
      deathday: text,
      place_of_birth: text,
      imdb_id: text,
      homepage: text,
      also_known_as: v.optional(v.array(v.string()), []),
      external_ids: v.optional(v.object({imdb_id:text,wikidata_id:text,instagram_id:text,facebook_id:text,twitter_id:text,tiktok_id:text,youtube_id:text})),
      combined_credits: v.object({ cast: v.array(credit), crew: v.array(credit) }),
    }),
    await request(
      `/3/person/${id}?${new URLSearchParams({ language, append_to_response: 'combined_credits,external_ids' })}`
    )
  );
  // Public genre dictionaries are shared; never fetch a detail per credited title.
  const kinds=['movie','tv'] as const;
  const genreResults=await Promise.allSettled(kinds.map(kind=>[...data.combined_credits.cast,...data.combined_credits.crew].some(entry=>entry.media_type===kind&&entry.genre_ids.length)
    ?genreLists(`${language}:${kind}`,async()=>v.parse(v.object({genres:v.array(v.object({id:v.number(),name:v.string()}))}),await request(`/3/genre/${kind}/list?${new URLSearchParams({language})}`)).genres)
    :Promise.resolve([])));
  const genresByKind=new Map(kinds.map((kind,index)=>{const result=genreResults[index];return [kind,new Map(result.status==='fulfilled'?result.value.map(genre=>[genre.id,genre.name]):[])];}));
  const credits: PersonDetails['credits'] = [];
  for (const [department, entries] of [
    ['acting', data.combined_credits.cast],
    ['crew', data.combined_credits.crew],
  ] as const)
    for (const entry of entries) {
      if (!['movie', 'tv'].includes(entry.media_type)) continue;
      credits.push({
        department,
        creditDepartment: department === 'acting' ? 'Acting' : (entry.department ?? 'Crew'),
        role: entry.character ?? entry.job ?? '',
        popularity: entry.popularity ?? 0,
        metadata: {
          provider: 'tmdb',
          externalId: String(entry.id),
          kind: entry.media_type === 'tv' ? 'show' : 'movie',
          title: entry.title || entry.name || 'Untitled',
          overview: entry.overview ?? undefined,
          posterPath: tmdbArtwork(entry.poster_path),
          backdropPath: tmdbArtwork(entry.backdrop_path, 'original'),
          releaseDate: entry.release_date || entry.first_air_date || undefined,
          language,
          genres:entry.genre_ids.flatMap(id=>{const name=genresByKind.get(entry.media_type as 'movie'|'tv')?.get(id);return name?[name]:[];}),
        },
      });
    }
  const links:NonNullable<PersonDetails['links']>=[];
  if(data.homepage)try{const url=new URL(data.homepage);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)links.push({label:'Website',href:url.href});}catch{/* Ignore malformed external links. */}
  const external=data.external_ids;
  if(external?.wikidata_id&&/^Q[1-9][0-9]*$/.test(external.wikidata_id))links.push({label:'Wikidata',href:`https://www.wikidata.org/wiki/${external.wikidata_id}`});
  for(const [key,label,base]of [['instagram_id','Instagram','https://www.instagram.com/'],['facebook_id','Facebook','https://www.facebook.com/'],['twitter_id','X','https://x.com/'],['tiktok_id','TikTok','https://www.tiktok.com/@'],['youtube_id','YouTube','https://www.youtube.com/channel/']] as const){const handle=external?.[key];if(handle)links.push({label,href:base+encodeURIComponent(handle)});}
  const imdbId=data.imdb_id??external?.imdb_id;
  return {
    aliases:[...new Set(data.also_known_as.map(name=>name.trim()).filter(name=>name&&name!==data.name))],
    imdbId:imdbId&&/^nm[0-9]+$/.test(imdbId)?imdbId:undefined,
    links,
    id: data.id,
    name: data.name,
    biography: data.biography ?? '',
    portrait: tmdbArtwork(data.profile_path),
    department: data.known_for_department ?? undefined,
    birthday: data.birthday ?? undefined,
    deathday: data.deathday ?? undefined,
    birthplace: data.place_of_birth ?? undefined,
    credits,
  };
}

const web = (value: string | null | undefined) => { try { const url = new URL(value ?? ''); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined; } catch { return undefined; } };
export async function tmdbMaker(request: ProviderTransport, kind: DiscoverKind, id: number, signal?: AbortSignal): Promise<MakerFacts> {
  const at = kind === 'movie' ? 'company' : 'network';
  const data = v.parse(v.object({ headquarters: text, homepage: text, description: text, logo_path: text }), await request(`/3/${at}/${id}`, { signal }));
  const site = web(data.homepage);
  return {
    from: data.headquarters?.trim() || undefined, story: data.description?.trim() || undefined,
    // One that is drawn in lines is there as dots too, and only those can be cut to their edges.
    logo: data.logo_path ? `https://image.tmdb.org/t/p/w342${data.logo_path.replace(/\.svg$/, '.png')}` : undefined,
    links: [...(site ? [{ label: 'Website', href: site }] : []), { label: 'TMDB', href: `https://www.themoviedb.org/${at}/${id}` }],
  };
}
/** Someone who did several things is in it once, with all of them. */
export async function tmdbPeople(request: ProviderTransport, path: string, language: string, signal?: AbortSignal): Promise<CreditedPeople> {
  // A show and a season know everyone who was ever in them only as an aggregate. An episode names its guests apart.
  const whole = /^tv\/[^/]+(?:\/season\/\d+)?$/.test(path);
  const who = { id: v.number(), name: v.string(), profile_path: text };
  const actor = v.object({ ...who, character: text, roles: v.optional(v.array(v.object({ character: text })), []) });
  const maker = v.object({ ...who, job: text, department: text, jobs: v.optional(v.array(v.object({ job: text })), []) });
  const data = v.parse(v.object({ cast: v.array(actor), guest_stars: v.optional(v.array(actor), []), crew: v.optional(v.array(maker), []) }),
    await request(`/3/${path}/${whole ? 'aggregate_credits' : 'credits'}?${new URLSearchParams({ language })}`, { signal }));
  const once = (all: { id: number; name: string; profile_path?: string | null; does: (string | null | undefined)[] }[]) => {
    const found = new Map<number, { one: CastMember; does: Set<string> }>();
    for (const { id, name, profile_path, does } of all) {
      const had = found.get(id) ?? { one: { id, name, character: '', portrait: tmdbArtwork(profile_path, 'w342') }, does: new Set<string>() };
      for (const role of does) if (role?.trim()) had.does.add(role.trim());
      found.set(id, had);
    }
    return [...found.values()].map(({ one, does }) => ({ ...one, character: [...does].join(' · ') }));
  };
  return {
    cast: once([...data.cast, ...data.guest_stars].map(person => ({ ...person, does: [person.character, ...person.roles.map(role => role.character)] }))),
    crew: once(data.crew.map(person => ({ ...person, does: person.jobs.length ? person.jobs.map(({ job }) => job) : [person.job ?? person.department] }))),
  };
}
