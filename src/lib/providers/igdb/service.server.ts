import * as v from 'valibot';
import { createHash } from 'node:crypto';
import { and, eq, isNotNull } from 'drizzle-orm';
import { getDb } from '../../server/db';
import { providerInstances } from '../../server/db/schema';
import { AppError } from '../../server/security/errors';
import { decryptCredential } from '../../server/security/credentials';
import { createProviderTransport } from '../../server/security/provider-fetch';
import { instanceFetchConfig } from '../instances.server';
import { IgdbAdapter, igdbCredentialsSchema, type IgdbGame } from './adapter.server';
import { importIgdbMetadata } from '../../core/games/service.server';
import { providerRowCache } from '#lib/recommendations/provider-read.server.js';

const uuid = v.pipe(v.string(), v.uuid());
// Keep app tokens in memory, separate from persisted encrypted application credentials.
const adapters = new Map<string, { credentials: string; adapter: IgdbAdapter; cacheScope: string }>();
const listings = providerRowCache<IgdbGame[]>();
const galleries=providerRowCache<import('#lib/media/gallery.js').GalleryAsset[]>();
export async function igdbMedia(instanceId:string,id:string,signal:AbortSignal){
 const {adapter,cacheScope}=await igdbSource(instanceId);
 return galleries(`${cacheScope}:gallery:${id}`,signal,upstream=>adapter.gallery(id,upstream));
}
/** The catalogue to ask when nobody chose one. */
export async function igdbInstance() {
  const [one] = await getDb().select({ id: providerInstances.id }).from(providerInstances).where(and(eq(providerInstances.provider, 'igdb'), eq(providerInstances.enabled, true), isNotNull(providerInstances.credentials))).limit(1);
  return one?.id;
}
async function igdbSource(instanceId: string) {
  v.parse(uuid, instanceId);
  const [instance] = await getDb().select().from(providerInstances).where(and(
    eq(providerInstances.id, instanceId), eq(providerInstances.provider, 'igdb'), eq(providerInstances.enabled, true),
  ));
  if (!instance?.credentials) {
    adapters.delete(instanceId);
    throw new AppError(409, 'Configure and enable an IGDB integration first.', 'igdb_not_configured');
  }
  const config = await instanceFetchConfig(instance);
  const cached = adapters.get(instanceId);
  if (cached?.credentials === instance.credentials) return cached;
  const credentials = v.safeParse(igdbCredentialsSchema, JSON.parse(await decryptCredential(instance.credentials)));
  if (!credentials.success) throw new AppError(409, 'Configure the Twitch application credentials for IGDB.', 'igdb_not_configured');
  const adapter = new IgdbAdapter(credentials.output, createProviderTransport(config));
  if (adapters.size >= 32) adapters.delete(adapters.keys().next().value!);
  const source = {credentials:instance.credentials,adapter,cacheScope:`${instanceId}:${createHash('sha256').update(instance.credentials).digest('hex')}`};
  adapters.set(instanceId, source);
  return source;
}
const igdbAdapter = async (instanceId: string) => (await igdbSource(instanceId)).adapter;
export async function searchIgdb(instanceId: string, query: string, page = 1) {
  return (await igdbAdapter(instanceId)).search(query, page);
}
export async function igdbDetails(instanceId: string, externalId: string) {
  return (await igdbAdapter(instanceId)).details(externalId);
}
export async function igdbDetailsBatch(instanceId: string, ids: string[]):Promise<Map<string,IgdbGame>> {
  return (await igdbAdapter(instanceId)).detailsBatch(ids);
}
export async function igdbEnrichmentBatch(instanceId:string,ids:string[],signal:AbortSignal){
 return (await igdbAdapter(instanceId)).enrichmentBatch(ids,signal);
}
export async function igdbEnrichment(instanceId:string,id:string,signal:AbortSignal){
 const {adapter,cacheScope}=await igdbSource(instanceId);
 return enrichmentListings(`${cacheScope}:${id}`,signal,upstream=>adapter.enrichment(id,upstream));
}
// A partial response is eligible for a fresh provider read in one hour.
const enrichmentListings=providerRowCache<import('#lib/games/enrichment.js').GameEnrichment>(80,30*60_000);
export async function importIgdbGame(raw: unknown) {
  const input = v.parse(v.strictObject({ instanceId: uuid, externalId: v.string() }), raw);
  // Fetch before opening the transaction; a failed provider call leaves catalog and history intact.
  return importIgdbMetadata(await igdbDetails(input.instanceId, input.externalId));
}

export async function igdbSteamMatches(instanceId:string,ids:string[]) {
  return (await igdbAdapter(instanceId)).steamMatches(ids);
}

export async function discoverIgdb(instanceId:string,section:'trending'|'recent',signal:AbortSignal) {
  signal.throwIfAborted();
  const {adapter,cacheScope}=await igdbSource(instanceId);
  const day = section==='recent' ? new Date().toISOString().slice(0,10) : '';
  return listings(JSON.stringify([cacheScope,'discover',section,day]),signal,upstream=>adapter.discover(section,upstream));
}
export async function browseIgdb(instanceId:string,order: 'popular'|'rated'|'upcoming',from:number,through:number,genre:string|undefined,signal:AbortSignal) {
  signal.throwIfAborted();
  const {adapter,cacheScope}=await igdbSource(instanceId);
  return listings(JSON.stringify([cacheScope,'browse',order,from,through,genre]),signal,
    upstream=>adapter.browse(order,from,through,genre,upstream));
}
export async function igdbRecommendations(instanceId:string,id:string){
  return (await igdbAdapter(instanceId)).recommendations(id);
}

const versionListings=providerRowCache<(IgdbGame&{editionFeatures:string[]})[]>();
export async function igdbVersions(instanceId:string,id:string,features=false,signal=new AbortController().signal){
 const {adapter,cacheScope}=await igdbSource(instanceId);
 return versionListings(JSON.stringify([cacheScope,'versions',id,features]),signal,async upstream=>{
  const game=await adapter.details(id,upstream);
  const editions=await adapter.editions(id,upstream);
  const ports=await adapter.gamesByIds(game.ports??[],upstream);
  let differences:Awaited<ReturnType<typeof adapter.editionFeatures>>=[];
  if(features)try{differences=await adapter.editionFeatures(id,upstream);}catch{upstream.throwIfAborted();/* Optional comparison data cannot block selection. */}
  return [...new Map([...editions,...ports.filter(port=>port.relationship==='port'&&port.parent?.externalId===id)].map(version=>[version.externalId,version])).values()].map(version=>({...version,
   editionFeatures:differences.flatMap(feature=>{const value=feature.values.find(value=>String(value.game)===version.externalId);return value?.included_feature===1?[value.note||feature.title]:[];})}));
 });
}
