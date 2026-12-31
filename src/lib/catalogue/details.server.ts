import { networkDiagnosticCodes } from '#lib/diagnostics.js';
import { classifyFailure, diagnosticErrorCode } from '#lib/server/diagnostics/index.js';
import { getFeatureConfig,requireFeature } from '#lib/server/features.js';
import {gamePersonCredits,gamePersonCreditSummary,storedGamePerson} from '#lib/games/credits.server.js';
import {personCreditStatistics} from '#lib/media/person-insights.js';
import {AppError} from '#lib/server/security/errors.js';
import { creditRoles } from '#lib/media/credits.js';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '../server/db/index';
import * as s from '../server/db/schema';
import { ingestMetadata } from '#lib/catalogue/service.server.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { permittedMediaSources, mediaViewsForIds, savedCast } from '../server/queries/media';
import { getTraktCommunity } from '#lib/providers/trakt/connection.server.js';
import { providerCache } from '../server/utils/provider-cache';
import { mapConcurrent } from '../server/utils/async';
import type { CreditedPeople, MediaInsights, PersonDetails, PersonShelf } from '#lib/media/details.js';
import { error } from '@sveltejs/kit';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { getConfig } from '#lib/server/config.js';
import {localPerson} from './screen-credits.server';
import { anthologySource } from './anthology.server.js';
const insightsCache = providerCache<MediaInsights|null>(100, 15 * 60_000, (value) => !!value&&!value.incomplete);
const missingInsights=providerCache<null>(100,5*60_000);
function optionalInsights(key:string,load:()=>Promise<MediaInsights|null>) {
  if(missingInsights.peek(key)===null)return null;
  return insightsCache(key,async()=>{
    try {
      const result=await load();
      if(!result)missingInsights.store(key,null);
      return result;
    }catch(cause){
      if(cause instanceof ProviderHttpError&&[404,410].includes(cause.status))return missingInsights.store(key,null);
      throw cause;
    }
  });
}
const peopleCache = providerCache<PersonDetails>(), creditsCache = providerCache<CreditedPeople>();
export async function personDetailData(userId:string,id:number){
 if(!Number.isSafeInteger(id)||id<1)throw new AppError(404,'This person was not found.');
 const features=await getFeatureConfig(userId);if(!features.features.screen&&!features.features.game)throw new AppError(403,'People are unavailable.','feature_disabled');
 const {credits,...person}=await viewerPerson(userId,id,features);
 const statistics=personCreditStatistics(features.features.screen?credits:[],features.features.game?await gamePersonCreditSummary(id):{total:0,genres:[]});
 return {person,statistics};
}
async function viewerRegion(userId: string) {
  const [user] = await getDb()
    .select({ settings: s.users.settings })
    .from(s.users)
    .where(eq(s.users.id, userId));
  return user?.settings.region ?? 'GB';
}
/** Where a title is on TMDB: itself, or for a season and an episode in its show. */
async function titleSource(id: string) {
  const db = getDb();
  const [media] = await db.select().from(s.media).where(eq(s.media.id, id));
  if (!media) error(404, 'This title was not found.');
  if (media.kind === 'collection') return null;
  const [season] =
    media.kind === 'season'
      ? await db.select().from(s.seasons).where(eq(s.seasons.mediaId, id))
      : [];
  const [episode] =
    media.kind === 'episode'
      ? await db.select().from(s.episodes).where(eq(s.episodes.mediaId, id))
      : [];
  const child = season ?? episode;
  const seasonId = season?.mediaId ?? episode?.seasonId;
  const story = seasonId ? await anthologySource(seasonId) : undefined;
  const seasonNumber = story ? 1 : child?.seasonNumber;
  const [identity] = await db
    .select()
    .from(s.externalIds)
    .where(and(eq(s.externalIds.mediaId, child?.showId ?? id), eq(s.externalIds.provider, 'tmdb')));
  const externalId = story ?? identity?.externalId;
  if (!externalId) return null;
  const path = `${media.kind === 'movie' ? 'movie' : 'tv'}/${encodeURIComponent(externalId)}${child ? `/season/${seasonNumber}` : ''}${episode ? `/episode/${episode.episodeNumber}` : ''}`;
  return { media, child, episode, seasonNumber, externalId, path };
}
/** Everyone in it and everyone who made it. Without TMDB, whoever was saved with it. */
export async function titlePeople(userId: string, id: string, signal: AbortSignal) {
  await requireFeature(userId, 'screen');
  const [[item], found, adapter, { cacheTmdbArtwork }] = await Promise.all([mediaViewsForIds(userId, [id]), titleSource(id), getTmdb(), getConfig()]);
  if (!item) throw new AppError(404, 'This title was not found.');
  let people: CreditedPeople | undefined;
  if (found && adapter) try { people = await creditsCache(`${adapter.cacheScope}:${found.path}`, () => adapter.people(found.path)); } catch { signal.throwIfAborted(); }
  if (!people?.cast.length && !people?.crew.length) {
    const saved = await savedCast([id, found?.child?.showId ?? id]), crew = new Map<string, CreditedPeople['crew'][number]>();
    // Each of the things someone did was saved by itself.
    for (const one of saved.credits) if (/^[1-9]\d{0,14}$/.test(one.id)) { const had = crew.get(one.id); if (had) had.character += ` / ${one.role}`; else crew.set(one.id, { id: Number(one.id), name: one.name, character: one.role }); }
    people = { cast: saved.cast, crew: [...crew.values()] };
  }
  const seen = (all: CreditedPeople['cast']) => all.map(person => ({ ...person, portrait: tmdbArtworkUrl(person.portrait, cacheTmdbArtwork) ?? undefined }));
  return { item, cast: seen(people.cast), crew: seen(people.crew) };
}
export async function titleInsights(userId: string, id: string, source: string, page = 1) {
  await requireFeature(userId,'screen');
  const found = await titleSource(id);
  if (!found) return null;
  const { media, child, episode, seasonNumber, externalId, path } = found;
  if (source === 'trakt') {
    const community = await getTraktCommunity();
    if (!community) return null;
    return optionalInsights(`trakt:${community.instanceId}:${id}:${page}`, async () => {
      const { adapter } = community;
      const ids = await adapter.lookupIds(
        media.kind === 'movie' ? 'movie' : 'show',
        externalId
      );
      if (!ids) return null;
      const path = `/${media.kind === 'movie' ? 'movies' : 'shows'}/${ids.trakt}${child ? `/seasons/${seasonNumber}` : ''}${episode ? `/episodes/${episode.episodeNumber}` : ''}`;
      return adapter.community(path, page);
    });
  }
  const region = await viewerRegion(userId),
    adapter = await getTmdb('en-US', region);
  if (!adapter) return null;
  return optionalInsights(`tmdb:${adapter.cacheScope}:${region}:${path}:${page}`, () => adapter.insights(path, page));
}
async function viewerPerson(userId:string, id:number, config:Awaited<ReturnType<typeof getFeatureConfig>>) {
  const local = async () => {
    if (!config.features.screen) return;
    const person = await localPerson(userId,id);
    if (person?.portrait) person.portrait = tmdbArtworkUrl(person.portrait, config.cacheTmdbArtwork) ?? undefined;
    return person;
  };
  if (config.homeOwnerId) {
    const person = await local();
    if (!person) throw new AppError(404,'This person was not found.');
    return person;
  }
  try { return await personDetails(id); }
  catch (cause) {
    const saved = await local();
    if (saved) return saved;
    throw cause;
  }
}

async function personDetails(id: number) {
  const stored=await storedGamePerson(id);if(stored)return stored;
  const adapter = await getTmdb();
  if (!adapter) error(503, 'Configure TMDB to view people and their credits.');
  try { return await peopleCache(`${adapter.cacheScope}:${id}`, () => adapter.person(id)); }
  catch (cause) {
    const code = diagnosticErrorCode(cause);
    if (networkDiagnosticCodes.some(one => one === code) || classifyFailure(cause) === 'timeout') throw new AppError(502, 'TMDB can’t be reached right now.', 'provider_unavailable');
    throw cause;
  }
}
/** A talk show, the news, or a role that is the person. */
const asThemselves = ({ role, department, metadata }: PersonDetails['credits'][number]) => department === 'acting'
  && (/^(?:self|himself|herself|themselves)\b/i.test(role.trim()) || !!metadata.genres?.some(genre => genre === 'Talk' || genre === 'News'));
/** What someone played or made, each title once with everything they were in it. */
function creditsOf(person: Pick<PersonDetails, 'credits'>, options: { type?: string; department?: string; roles?: boolean }) {
  const all = person.credits.filter(
    (c) =>
      (!options.type || options.type === 'all' || c.metadata.kind === options.type) &&
      (!options.department ||
        options.department === 'all' ||
        c.department === options.department ||
        c.creditDepartment === options.department)
  );
  const parts = options.roles ? all.filter(c => !asThemselves(c)) : all, matches = parts.length ? parts : all;
  const merged = new Map<string, (typeof matches)[number]>();
  for (const c of matches) {
    const key = `${c.metadata.kind}:${c.metadata.externalId}`,
      old = merged.get(key);
    if (old) {
      if (c.role && !old.role.split(' · ').includes(c.role))
        merged.set(key, { ...old, role: [old.role, c.role].filter(Boolean).join(' · ') });
    } else merged.set(key, { ...c });
  }
  return [...merged.values()];
}
/** Which of these someone can play. */
async function permittedCredits(userId: string, credits: PersonDetails['credits']) {
  if (credits[0]?.metadata.provider === 'coast') {
    return getDb().select({mediaId:s.media.id, mediaKind:s.media.kind, externalId:s.media.id})
      .from(s.media).where(and(
        inArray(s.media.id, credits.map(c => c.metadata.externalId)),
        sql`${s.media.id} in (select permitted.media_id from (${permittedMediaSources(userId)}) permitted)`
      ));
  }
  return credits.length
      ? await getDb()
          .select()
          .from(s.externalIds)
          .where(
            and(
              eq(s.externalIds.provider, 'tmdb'),
              inArray(s.externalIds.mediaKind, ['movie', 'show']),
              sql`${s.externalIds.mediaId} in (select permitted.media_id from (${permittedMediaSources(userId)}) permitted)`,
              inArray(
                s.externalIds.externalId,
                credits.map((c) => c.metadata.externalId)
              )
            )
          )
      : [];
}
const captionOf = (roles: ReturnType<typeof creditRoles>) => [roles.preview, roles.remaining ? `+${roles.remaining} ${roles.remaining === 1 ? 'role' : 'roles'}` : '', roles.voice ? 'Voice' : ''].filter(Boolean).join(' · ');
/** Everything of someone's that can be played, with who they are in it. The library's own list has the rest of each title. */
export async function personShelf(userId: string, id: number): Promise<PersonShelf> {
  const config = await getFeatureConfig(userId), { features } = config;
  if (!features.screen && !features.game) throw new AppError(403, 'Credits are unavailable.', 'feature_disabled');
  const credits = features.screen ? creditsOf(await viewerPerson(userId,id,config), { roles: true }) : [];
  const [here, games] = await Promise.all([permittedCredits(userId, credits), features.game ? gamePersonCredits(userId, id, true) : []]);
  const roles = new Map(credits.map((one) => [`${one.metadata.kind}:${one.metadata.externalId}`, captionOf(creditRoles(one.role))]));
  return { titles: [
    ...here.map(({ mediaId, mediaKind, externalId }) => ({ id: mediaId, kind: mediaKind as 'movie' | 'show', as: roles.get(`${mediaKind}:${externalId}`) || undefined })),
    ...games.map(({ id, captionSubtitle }) => ({ id, kind: 'game' as const, as: captionSubtitle || undefined })),
  ] };
}
export async function personCredits(
  userId: string,
  id: number,
  options: {
    type?: string;
    department?: string;
    page?: number;
    scope?: string;
    available?: boolean;
    /** Only what they played or made: not where they were a guest as themselves, unless that is all there is. */
    roles?: boolean;
  } = {}
) {
  const features=await getFeatureConfig(userId);if(!features.features.screen&&!features.features.game)throw new AppError(403,'Credits are unavailable.','feature_disabled');
  const person = features.features.screen&&options.type!=='game'?await viewerPerson(userId,id,features):{credits:[] as PersonDetails['credits']};
  let credits = creditsOf(person, options);
  if (options.scope === 'library' || options.available) {
    const identities = await permittedCredits(userId, credits);
    const keys = new Set(identities.map((identity) => `${identity.mediaKind}:${identity.externalId}`));
    credits = credits.filter((c) => keys.has(`${c.metadata.kind}:${c.metadata.externalId}`));
  }
  credits.sort(
    options.scope === 'known'
      ? (a, b) => b.popularity - a.popularity
      : (a, b) => (b.metadata.releaseDate ?? '').localeCompare(a.metadata.releaseDate ?? '')
  );
  const gameMatches=features.features.game&&(!options.type||['all','game'].includes(options.type))&&(!options.department||['all','Acting','acting'].includes(options.department))
    ?await gamePersonCredits(userId,id,options.available===true||options.scope==='library'):[];
  const ordered=[...credits.map(value=>({kind:'screen' as const,value,date:value.metadata.releaseDate??'',popularity:value.popularity})),...gameMatches.map(value=>({kind:'game' as const,value,date:value.releaseDate,popularity:0}))];
  ordered.sort(options.scope==='known'?(a,b)=>b.popularity-a.popularity:(a,b)=>b.date.localeCompare(a.date));
  const total=ordered.length,pages=Math.max(1,Math.ceil(total/24)),page=Math.min(Math.max(1,options.page??1),pages),visible=ordered.slice((page-1)*24,page*24);
  const selected=visible.flatMap(entry=>entry.kind==='screen'?[entry.value]:[]);
  // Only materialize the visible page, never import an entire filmography.
  const saved = await mapConcurrent(selected, 4, async (c) => c.metadata.provider === 'coast'
    ? {id:c.metadata.externalId} : ingestMetadata(c.metadata));
  const views = new Map(
    (
      await mediaViewsForIds(
        userId,
        saved.map((s) => s.id)
      )
    ).map((m) => [m.id, m])
  );
  const screenItems=saved.map((m, index) => {
      const view = views.get(m.id);
      const roles = creditRoles(selected[index].role);
      const caption = captionOf(roles);
      return view ? { ...view, captionSubtitle: caption, creditRoles: roles } : undefined;
    });
  let screenIndex=0;
  const items:((typeof screenItems)[number]|(typeof gameMatches)[number])[]=[];
  for(const entry of visible){if(entry.kind==='game')items.push(entry.value);else{const item=screenItems[screenIndex++];if(item)items.push(item);}}
  return {
    items:items.filter((item):item is NonNullable<typeof item>=>!!item),
    departments: [
      ...new Set(
        [...gameMatches.length?[{creditDepartment:'Acting',department:'acting'}]:[],...person.credits].map(
          (c) => c.creditDepartment ?? (c.department === 'acting' ? 'Acting' : 'Crew')
        )
      ),
    ].sort(),
    total,
    page,
    pages,
  };
}
