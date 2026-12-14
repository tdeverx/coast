import type { GameCatalogueFacts } from '#lib/games/model.js';
import {namedFeatures} from '#lib/social/taste-profile.js';
import * as v from 'valibot';
import type { ProviderTransport } from '../contracts';
import { AppError } from '../../server/security/errors';
import { createProviderTransport, ProviderHttpError } from '../../server/security/provider-fetch';
import { createSharedFlights } from '#lib/server/utils/shared-flights.js';
import {JobYield} from '#lib/server/queue/execution.js';
import {igdbGallery,igdbGalleryFields,optionalIgdbResource} from './gallery.server';
import {gameArtwork} from '#lib/media/gallery.js';
import {igdbEnrichment,igdbEnrichmentBatch} from './enrichment.server';

export const IGDB_BASE_URL = 'https://api.igdb.com';
export const TWITCH_BASE_URL = 'https://id.twitch.tv';
const credential = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(250), v.regex(/^[A-Za-z0-9_-]+$/));
export const igdbCredentialsSchema = v.object({ clientId: credential, clientSecret: credential });
export const igdbIdSchema = v.pipe(v.string(), v.regex(/^[1-9][0-9]{0,14}$/), v.check((id) => Number.isSafeInteger(Number(id)), 'Enter a valid IGDB game ID.'));
const tokenSchema = v.object({
  access_token: credential,
  expires_in: v.pipe(v.number(), v.integer(), v.minValue(1)),
  token_type: v.literal('bearer'),
});
const name = v.object({ name: v.pipe(v.string(), v.minLength(1), v.maxLength(250)) });
const image = v.object({ image_id: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/), v.maxLength(100)) });
const score = v.fallback(v.optional(v.pipe(v.number(),v.minValue(0),v.maxValue(100))),undefined);
const votes = v.fallback(v.optional(v.pipe(v.number(),v.safeInteger(),v.minValue(0))),undefined);
const release = v.object({ id:v.number(), date:v.optional(v.number()), human:v.optional(v.string()), platform:v.optional(name) });
const gameFields = {
  id: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER)),
  name: name.entries.name,
  game_type:v.optional(v.object({type:v.string()})),
  version_title:v.optional(v.string()),
  ports:v.optional(v.array(v.number()),[]),
  screenshots:v.optional(v.array(image),[]),
  videos:v.optional(v.array(v.object({name:v.optional(v.string()),video_id:v.string()})),[]),
  age_ratings:v.optional(v.array(v.object({rating_category:v.optional(v.object({rating:v.string()})),organization:v.optional(v.object({name:v.string()}))})),[]),
  game_status: v.fallback(v.optional(v.object({status:v.string()})),undefined),
  rating:score, rating_count:votes, aggregated_rating:score, aggregated_rating_count:votes,
  release_dates: v.fallback(v.optional(v.array(release)),undefined),
  summary: v.optional(v.pipe(v.string(), v.maxLength(50000))),
  first_release_date: v.optional(v.pipe(v.number(), v.integer(), v.minValue(-62135596800), v.maxValue(253402300799))),
  cover: v.optional(image),
  artworks: v.optional(v.pipe(v.array(image), v.maxLength(500)), []),
  external_games: v.optional(v.array(v.object({uid:v.string(),url:v.optional(v.string())})), []),
  keywords:v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),
  themes:v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),
  game_modes:v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),
  player_perspectives:v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),
  franchises:v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),
  collections:v.fallback(v.optional(v.array(v.object({id:v.number(),name:v.string()})),[]),[]),
  language_supports:v.fallback(v.optional(v.array(v.object({language:name})),[]),[]),
  platforms: v.optional(v.pipe(v.array(name), v.maxLength(100)), []),
  genres: v.optional(v.pipe(v.array(name), v.maxLength(100)), []),
  involved_companies: v.optional(v.pipe(v.array(v.object({
    company: name, developer: v.optional(v.boolean(), false), publisher: v.optional(v.boolean(), false),
  })), v.maxLength(500)), []),
};
const remoteGame=v.object({...gameFields,parent_game:v.optional(v.object(gameFields)),version_parent:v.optional(v.object(gameFields))});
const fields = 'game_type.type,version_title,game_status.status,rating,rating_count,aggregated_rating,aggregated_rating_count,release_dates.date,release_dates.human,release_dates.platform.name,external_games.uid,external_games.url,name,summary,first_release_date,cover.image_id,artworks.image_id,platforms.name,genres.name,involved_companies.company.name,involved_companies.developer,involved_companies.publisher,keywords.id,keywords.name,themes.id,themes.name,game_modes.id,game_modes.name,player_perspectives.id,player_perspectives.name,franchises.id,franchises.name,collections.id,collections.name,language_supports.language.name';
const cardFields = 'game_type.type,name,first_release_date,cover.image_id,artworks.image_id,platforms.name,genres.name';
const expandedFields=fields+',parent_game.'+fields.split(',').join(',parent_game.')+',version_parent.'+fields.split(',').join(',version_parent.');
const detailFields=expandedFields+',ports,screenshots.image_id,videos.name,videos.video_id,age_ratings.rating_category.rating,age_ratings.organization.name';
const fullFields=[...new Set(`${detailFields},${igdbGalleryFields}`.split(','))].join(',');
const timeFields='hastily,normally,completely,count';
const timeToBeat=v.object({hastily:v.optional(v.number()),normally:v.optional(v.number()),completely:v.optional(v.number()),count:v.optional(v.number())});
const pageSchema = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000));
export const IGDB_PAGE_SIZE = 60;

function mapGame(game:v.InferOutput<typeof remoteGame>) {
  const companies = game.involved_companies;
  const franchiseNames=new Set(game.franchises.map(({name})=>name.trim().toLowerCase()));
  const facts: GameCatalogueFacts = {
    ...(game.game_type ? {gameType:game.game_type.type} : {}),
    ...(game.version_title ? {editionTitle:game.version_title.slice(0,250)} : {}),
    ...(game.screenshots.length ? {screenshots:game.screenshots.slice(0,40).map(item=>`https://images.igdb.com/igdb/image/upload/t_1080p/${item.image_id}.jpg`)} : {}),
    ...(game.videos.length ? {videos:game.videos.filter(item=>/^[A-Za-z0-9_-]{11}$/.test(item.video_id)).slice(0,20).map(item=>({id:item.video_id,name:item.name?.slice(0,250)??'Video'}))} : {}),
    ...(game.age_ratings.length ? {certificates:game.age_ratings.flatMap(item=>item.rating_category?[{rating:item.rating_category.rating,organization:item.organization?.name}]:[])} : {}),
    ...(game.game_status ? {status:game.game_status.status.slice(0,100)} : {}),
    ...(game.rating !== undefined ? {audience:{score:game.rating,votes:game.rating_count,scale:100}} : {}),
    ...(game.aggregated_rating !== undefined ? {critics:{score:game.aggregated_rating,votes:game.aggregated_rating_count,scale:100}} : {}),
    ...(game.release_dates ? {releaseDates:game.release_dates.slice(0,40).map(release=>({
      id:String(release.id), label:release.human?.slice(0,100), platform:release.platform?.name,
      date:release.date !== undefined && release.date >= -62135596800 && release.date <= 253402300799
        ? new Date(release.date * 1000).toISOString().slice(0,10) : undefined,
    }))} : {}),
  };

  return {
    identities: game.external_games.flatMap(item => {
      try { const url=new URL(item.url??'');const id=url.pathname.match(/^\/app\/([1-9][0-9]*)(?:\/|$)/)?.[1];
        return url.hostname==='store.steampowered.com' && id===item.uid ? [{provider:'steam',externalId:id}] : [];
      } catch { return []; }
    }),
    category: 'game' as const, provider: 'igdb' as const, externalId: String(game.id),
    catalogueFacts: Object.keys(facts).length ? facts : undefined,
    title: game.name, overview: game.summary ?? null,
    releaseDate: game.first_release_date === undefined ? null : new Date(game.first_release_date * 1000).toISOString().slice(0, 10),
    posterPath: game.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg` : null,
    backdropPath: game.screenshots[0] ? `https://images.igdb.com/igdb/image/upload/t_1080p/${game.screenshots[0].image_id}.jpg`
      : game.artworks[0] ? `https://images.igdb.com/igdb/image/upload/t_1080p/${game.artworks[0].image_id}.jpg` : null,
    tasteFeatures:{
      tags:game.keywords.map(item=>({id:`igdb:${item.id}`,name:item.name})),
      themes:game.themes.map(item=>({id:`igdb:${item.id}`,name:item.name})),
      mechanics:game.game_modes.map(item=>({id:`igdb:${item.id}`,name:item.name})),
      perspectives:game.player_perspectives.map(item=>({id:`igdb:${item.id}`,name:item.name})),
      franchises:[
        ...game.franchises.map(item=>({id:`igdb:${item.id}`,name:item.name})),
        ...game.collections.filter(({name})=>!franchiseNames.has(name.trim().toLowerCase()))
          .map(item=>({id:`igdb-collection:${item.id}`,name:item.name})),
      ],
      languages:namedFeatures(game.language_supports.map(({language})=>language.name)),
    },
    platforms: [...new Set(game.platforms.map((item) => item.name))],
    genres: [...new Set(game.genres.map((item) => item.name))],
    developers: [...new Set(companies.filter((item) => item.developer).map((item) => item.company.name))],
    publishers: [...new Set(companies.filter((item) => item.publisher).map((item) => item.company.name))],
  };
}
export function mapIgdbGame(raw:unknown){
  const game=v.parse(remoteGame,raw),parent=game.version_parent??game.parent_game;
  const excluded=/remake|remaster|dlc|expansion|bundle/i.test(game.game_type?.type??'');
  return {...mapGame(game),catalogueFacts:{...mapGame(game).catalogueFacts,groupingVersion:1},parent:parent&&parent.id!==game.id?mapGame(parent):undefined,
    relationship:game.version_parent&&!excluded?'edition' as 'edition'|'port':undefined,ports:game.ports};
}
export type IgdbGame = ReturnType<typeof mapGame> & {parent?:ReturnType<typeof mapGame>;relationship?:'edition'|'port';ports?:number[]};

function providerError(error: unknown): never {
  // Preserve provider status and Retry-After for the common queue failure policy.
  if (error instanceof JobYield || error instanceof Error && error.name==='AbortError') throw error;
  if (error instanceof ProviderHttpError) throw error;
  if (error instanceof AppError) throw error;
  throw new AppError(502, 'IGDB could not return valid game metadata. Try again later.', 'igdb_unavailable');
}

export class IgdbAdapter {
  gallery(id:string,signal?:AbortSignal){return igdbGallery((query,endpoint)=>this.requestQuery(query,endpoint,signal),v.parse(igdbIdSchema,id));}
  private credentials: v.InferOutput<typeof igdbCredentialsSchema>;
  private token?: { value: string; expiresAt: number };
  private tokenRequests = createSharedFlights<string>();
  constructor(
    credentials: unknown,
    private request: ProviderTransport = createProviderTransport({ baseUrl: IGDB_BASE_URL, provider: 'igdb', approved: true, allowedPorts: [443] }),
    private oauth: ProviderTransport = createProviderTransport({ baseUrl: TWITCH_BASE_URL, provider: 'igdb', approved: true, allowedPorts: [443], maxResponseBytes: 16384 }),
  ) {
    this.credentials = v.parse(igdbCredentialsSchema, credentials);
  }
  private async accessToken(signal = new AbortController().signal) {
    signal.throwIfAborted();
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    return this.tokenRequests.run('oauth', signal, async upstream => {
      const response = v.parse(tokenSchema, await this.oauth('/oauth2/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, signal:upstream,
        body: new URLSearchParams({ client_id: this.credentials.clientId, client_secret: this.credentials.clientSecret, grant_type: 'client_credentials' }).toString(),
      }));
      upstream.throwIfAborted();
      this.token = { value: response.access_token, expiresAt: Date.now() + response.expires_in * 1000 - Math.min(60_000, response.expires_in * 100) };
      return this.token.value;
    });
  }
  private async requestQuery(body: string, endpoint: string, signal?: AbortSignal) {
    try {
      let token = await this.accessToken(signal);
      signal?.throwIfAborted();
      // The common origin lane supplies priority, cooldown and IGDB's 260ms spacing.
      const send = () => this.request(`/v4/${endpoint}`, {
        method: 'POST', headers: { 'Client-ID': this.credentials.clientId, Authorization: `Bearer ${token}`, accept: 'application/json', 'content-type': 'text/plain' }, body, signal,
      });
      let raw: unknown;
      try { raw = await send(); } catch (error) {
        if (!(error instanceof ProviderHttpError) || error.status !== 401) throw error;
        if (this.token?.value === token) this.token = undefined;
        token = await this.accessToken(signal);
        signal?.throwIfAborted();
        raw = await send();
      }
      signal?.throwIfAborted();
      return raw;
    } catch (error) { signal?.throwIfAborted(); providerError(error); }
  }
  private async query(body: string, signal?: AbortSignal):Promise<IgdbGame[]> {
    return this.mapQuery(await this.requestQuery(body,'games',signal),body,signal);
  }
  private async mapQuery(raw:unknown,body:string,signal?:AbortSignal):Promise<IgdbGame[]> {
    try {
      const games=v.parse(v.pipe(v.array(remoteGame),v.maxLength(IGDB_PAGE_SIZE)),raw).map(mapIgdbGame);
      const ports=games.filter(game=>/port/i.test(game.catalogueFacts?.gameType??'')&&!game.relationship);
      if(ports.length){
        const parents=v.parse(v.pipe(v.array(remoteGame),v.maxLength(IGDB_PAGE_SIZE)),await this.requestQuery(`fields ${expandedFields},ports; where ports = (${ports.map(game=>game.externalId).join(',')}); limit ${IGDB_PAGE_SIZE};`,'games',signal));
        for(const port of ports){const matches=parents.filter(parent=>parent.ports.includes(Number(port.externalId)));if(matches.length===1){port.parent=mapGame(matches[0]);port.relationship='port';}}
      }
      if(body.includes('screenshots.image_id'))for(const game of games)game.catalogueFacts={...game.catalogueFacts,detailsVersion:1,screenshots:game.catalogueFacts?.screenshots??[],videos:game.catalogueFacts?.videos??[],certificates:game.catalogueFacts?.certificates??[]};
      return games;
    }catch(error){signal?.throwIfAborted();providerError(error);}
  }

  async browse(order: 'popular' | 'rated' | 'upcoming', from: number, through: number, genre?: string, signal?: AbortSignal) {
    const filter = order === 'upcoming' ? ` & first_release_date >= ${from}`
      : ` & total_rating_count >= ${order === 'rated' ? 30 : 5}`;
    const sort = order === 'upcoming' ? 'first_release_date asc' : order === 'rated' ? 'total_rating desc' : 'total_rating_count desc';
    const genreFilter = genre ? ` & genres.name = ${JSON.stringify(genre)}` : '';
    return this.query(`fields ${cardFields}; where version_parent = null & parent_game = null & themes != (42) & first_release_date != null & first_release_date <= ${through}${filter}${genreFilter}; sort ${sort}; limit ${IGDB_PAGE_SIZE};`,signal);
  }
  async discover(section: 'trending' | 'recent', signal?: AbortSignal) {
    if(section==='recent')return this.query(`fields ${expandedFields}; where version_parent = null & first_release_date != null & first_release_date <= ${Math.floor(Date.now()/1000)}; sort first_release_date desc; limit ${IGDB_PAGE_SIZE};`,signal);
    const parsed=v.safeParse(v.pipe(v.array(v.object({game_id:v.pipe(v.number(),v.integer(),v.minValue(1))})),v.maxLength(IGDB_PAGE_SIZE)),await this.requestQuery(`fields game_id; where popularity_type = 1; sort value desc; limit ${IGDB_PAGE_SIZE};`,'popularity_primitives',signal));
    signal?.throwIfAborted();
    if(!parsed.success)throw new AppError(502,'IGDB returned invalid popularity data.','igdb_unavailable');
    const popularity=parsed.output;
    const ids=[...new Set(popularity.map(p=>p.game_id))];
    if(!ids.length)return [];
    const games=await this.query(`fields ${expandedFields}; where id = (${ids.join(',')}); limit ${IGDB_PAGE_SIZE};`,signal);
    const byId=new Map(games.map(g=>[Number(g.externalId),g]));
    return ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]);
  }
  async steamMatches(ids:string[]): Promise<{games:IgdbGame[];conflicts:{appId:string;gameIds:string[]}[]}> {
    const selected=[...new Set(ids.slice(0,50).map(id=>v.parse(v.pipe(v.string(),v.regex(/^[1-9][0-9]*$/)),id)))];
    if(!selected.length)return {games:[],conflicts:[]};
    // Filter the external record itself: conditions on two expanded game-array
    // fields can otherwise match a Steam entry and another store's UID.
    const mappingSchema=v.pipe(v.array(v.object({id:v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(Number.MAX_SAFE_INTEGER)),uid:v.string(),game:v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(Number.MAX_SAFE_INTEGER)),external_game_source:v.literal(1)})),v.maxLength(500));
    const raw=await this.requestQuery(`fields id,uid,game,external_game_source; where external_game_source = 1 & uid = (${selected.map(id=>JSON.stringify(id)).join(',')}); sort id asc; limit 500;`,'external_games');
    // Do not publish an apparently complete negative result if the mapping page
    // hit its bound. Retain previous metadata and retry through the common queue.
    const mappings=v.parse(mappingSchema,raw);
    if(mappings.length===500||mappings.some(row=>!selected.includes(row.uid)))throw new AppError(502,'IGDB returned an incomplete or unrelated Steam mapping page.','igdb_unavailable');
    const gameIds=[...new Set(mappings.map(row=>row.game))],games:IgdbGame[]=[];
    for(let start=0;start<gameIds.length;start+=IGDB_PAGE_SIZE){
      const page=gameIds.slice(start,start+IGDB_PAGE_SIZE);
      const result=await this.query(`fields ${detailFields}; where id = (${page.join(',')}); limit ${IGDB_PAGE_SIZE};`);
      if(result.some(game=>!page.includes(Number(game.externalId))))throw new AppError(502,'IGDB returned unrelated Steam game metadata.','igdb_unavailable');
      for(const game of result)games.push({...game,identities:[...new Map([...game.identities,...mappings.filter(row=>row.game===Number(game.externalId)).map(row=>({provider:'steam',externalId:row.uid}))].map(identity=>[`${identity.provider}:${identity.externalId}`,identity])).values()]});
    }
    // Keep claims from the mapping page even if the detail read omitted a
    // rival root. Expanded aliases and embedded parents can also compete.
    const owners=new Map<string,Set<string>>();
    const claim=(appId:string,id:string)=>{
      const ids=owners.get(appId)??new Set<string>();
      ids.add(id);
      owners.set(appId,ids);
    };
    for(const row of mappings)claim(row.uid,String(row.game));
    for(const game of games)for(const item of [game,game.parent]){
      if(item)for(const id of item.identities)if(id.provider==='steam')claim(id.externalId,item.externalId);
    }
    const conflicts=[...owners].flatMap(([appId,ids])=>ids.size>1?[{appId,gameIds:[...ids]}]:[]);
    return {games,conflicts};
  }
  async enrichmentBatch(ids:string[],signal:AbortSignal) {
    return igdbEnrichmentBatch((query,endpoint)=>this.requestQuery(query,endpoint,signal),ids);
  }
  async enrichment(id:string,signal?:AbortSignal) {
    v.parse(igdbIdSchema,id);
    return igdbEnrichment((query,endpoint)=>this.requestQuery(query,endpoint,signal),id);
  }
  async verify() {
    await this.query('fields name; limit 1;');
  }
  async search(query: string, page = 1) {
    const search = v.parse(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(250), v.check((value) => !/[\u0000-\u001f]/.test(value), 'Enter a valid search query.')), query);
    v.parse(pageSchema, page);
    const items = await this.query(`fields ${expandedFields}; search ${JSON.stringify(search)}; limit ${IGDB_PAGE_SIZE}; offset ${(page - 1) * IGDB_PAGE_SIZE};`);
    return { items, page, hasMore: items.length === IGDB_PAGE_SIZE };
  }
  private async completeDetails(game:IgdbGame,raw:unknown,times:unknown,
    logos:(query:string)=>Promise<unknown>,signal?:AbortSignal) {
    const detailsIncomplete:NonNullable<GameCatalogueFacts['detailsIncomplete']>=[];
    const parsed=v.safeParse(v.pipe(v.array(timeToBeat),v.maxLength(1)),times);
    if(!parsed.success)detailsIncomplete.push('timeToBeat');
    if(parsed.success&&parsed.output[0])game.catalogueFacts={...game.catalogueFacts,timeToBeat:parsed.output[0]};
    try{
      const gallery=await igdbGallery((query,endpoint)=>endpoint==='games'?Promise.resolve(raw):logos(query),
        game.externalId,()=>detailsIncomplete.push('logos'));
      const art=gameArtwork(gallery);
      game.catalogueFacts={...game.catalogueFacts,gallery,...art.logo?{artwork:{logo:art.logo}}:{}};
      if(art.backdrop)game.backdropPath=art.backdrop;
    }catch(error){signal?.throwIfAborted();optionalIgdbResource(error);detailsIncomplete.push('gallery');}
    signal?.throwIfAborted();
    game.catalogueFacts={...game.catalogueFacts,detailsVersion:2,detailsCheckedAt:new Date().toISOString(),detailsIncomplete};
    return game;
  }
  async details(id: string,signal?:AbortSignal) {
    v.parse(igdbIdSchema, id);
    const body=`fields ${fullFields}; where id = ${id}; limit 1;`;
    const raw=await this.requestQuery(body,'games',signal);
    const [game] = await this.mapQuery(raw,body,signal);
    if (!game || game.externalId !== id) throw new AppError(404, 'IGDB game not found.', 'not_found');
    let times:unknown;
    try{times=await this.requestQuery(`fields ${timeFields}; where game_id = ${id}; limit 1;`,'game_time_to_beats',signal);}
    catch(error){signal?.throwIfAborted();optionalIgdbResource(error);}
    return this.completeDetails(game,raw,times,query=>this.requestQuery(query,'logos',signal),signal);
  }
  private async optionalBatch(body:string,endpoint:'game_time_to_beats'|'logos',signal?:AbortSignal) {
    try{return await this.requestQuery(body,endpoint,signal);}
    catch(error){
      signal?.throwIfAborted();
      // A rejected multi-ID predicate needs the ordinary per-game read.
      if(error instanceof ProviderHttpError && [400,413,414,422].includes(error.status))throw error;
      optionalIgdbResource(error);
      // Distinguish an unavailable endpoint from an authoritative empty page.
      return undefined;
    }
  }
  /** Resolve only proven IDs. The worker retains its per-title fallback for
   * omissions, ambiguous rows and unsupported multi-title queries. */
  async detailsBatch(ids:string[],signal?:AbortSignal):Promise<Map<string,IgdbGame>> {
    signal?.throwIfAborted();
    const selected=new Set(v.parse(v.pipe(v.array(igdbIdSchema),v.maxLength(10)),ids));
    const result=new Map<string,IgdbGame>();
    if(!selected.size)return result;
    try{
      const body=`fields ${fullFields}; where id = (${[...selected].join(',')}); limit ${selected.size};`;
      const rows=await this.requestQuery(body,'games',signal);
      if(!Array.isArray(rows)||rows.length>selected.size)return result;
      const raw=new Map<string,unknown>();
      for(const row of rows){
        const id=String(row?.id);
        if(!selected.has(id)||raw.has(id))return result;
        raw.set(id,row);
      }
      const valid=[...raw.values()].filter(row=>v.is(remoteGame,row));
      if(!valid.length)return result;
      const games=await this.mapQuery(valid,body,signal);
      const keys=games.map(game=>game.externalId).join(',');
      // Read the parent key explicitly on both secondary resources.
      // A full page may truncate another title's logos or estimates.
      const timeRows=await this.optionalBatch(`fields game_id,${timeFields}; where game_id = (${keys}); limit 500;`,'game_time_to_beats',signal);
      const times=v.safeParse(v.pipe(v.array(v.looseObject({game_id:gameFields.id})),v.maxLength(499)),timeRows??[]);
      if(!times.success||times.output.some(row=>!raw.has(String(row.game_id))))return result;
      const imageRows=await this.optionalBatch(`fields game,image_id,image_type.name; where game = (${keys}); limit 500;`,'logos',signal);
      const images=v.safeParse(v.pipe(v.array(v.looseObject({game:gameFields.id})),v.maxLength(499)),imageRows??[]);
      if(!images.success||images.output.some(row=>!raw.has(String(row.game))))return result;
      const estimates=Map.groupBy(times.output,row=>String(row.game_id));
      const logos=Map.groupBy(images.output,row=>String(row.game));
      for(const game of games){
        const id=game.externalId,values=estimates.get(id)??[],art=logos.get(id)??[];
        if(values.length>1||art.length>100)continue;
        result.set(id,await this.completeDetails(game,[raw.get(id)],timeRows==null?undefined:values,
          async()=>imageRows==null?undefined:art,signal));
      }
      return result;
    }catch(error){
      signal?.throwIfAborted();
      if(error instanceof ProviderHttpError && error.retryAfterSeconds===null && !error.localDeferred &&
        [400,404,413,414,422].includes(error.status))return new Map();
      throw error;
    }
  }
  async editions(id:string,signal?:AbortSignal){
    v.parse(igdbIdSchema,id);
    return this.query(`fields ${expandedFields}; where version_parent = ${id}; sort name asc; limit ${IGDB_PAGE_SIZE};`,signal);
  }
  async gamesByIds(ids:number[],signal?:AbortSignal){
    const values=[...new Set(ids)].slice(0,IGDB_PAGE_SIZE);
    for(const id of values)v.parse(igdbIdSchema,String(id));
    return values.length?this.query(`fields ${detailFields}; where id = (${values.join(',')}); limit ${IGDB_PAGE_SIZE};`,signal):[];
  }
  async editionFeatures(id:string,signal?:AbortSignal){
    v.parse(igdbIdSchema,id);
    const raw=await this.requestQuery(`fields features.title,features.description,features.values.game,features.values.included_feature,features.values.note; where game = ${id}; limit 1;`,'game_versions',signal);
    return v.parse(v.array(v.object({features:v.optional(v.array(v.object({title:v.string(),description:v.optional(v.string()),values:v.optional(v.array(v.object({game:v.number(),included_feature:v.optional(v.number()),note:v.optional(v.string())})),[])})),[])})),raw)[0]?.features??[];
  }
  async recommendations(id:string){
    v.parse(igdbIdSchema,id);
    const [seed]=v.parse(v.array(v.object({similar_games:v.optional(v.array(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(Number.MAX_SAFE_INTEGER))),[])})),await this.requestQuery(`fields similar_games; where id = ${id}; limit 1;`,'games'));
    const ids=[...new Set(seed?.similar_games??[])].filter(value=>String(value)!==id).slice(0,20);
    if(!ids.length)return [];
    const games=await this.query(`fields ${expandedFields}; where id = (${ids.join(',')}); limit 20;`);
    return ids.flatMap(id=>games.filter(game=>game.externalId===String(id)));
  }
}
