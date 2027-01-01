import { inheritedScreenAccess } from './jellyfin/access-query';
import { jellyfinArtworkReference } from './jellyfin/artwork-reference';
import { keptArtwork, serverArtwork, webpResponse } from './server-artwork.server';
import { artworkSize } from '#lib/media/artwork-sizes.js';
import { keptAlready, pickedAlready, pickedCopy } from '#lib/server/storage/artwork-copies.server.js';
import { classifyFailure } from '#lib/server/diagnostics/index.js';
import { fallbackArtwork } from './tmdb/fallback.server';
import { artworkTypes, isArtworkType } from '#lib/artwork.js';
import { and, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '#lib/server/db/index.js';
import { availability, providerItems, providerConnections, providerInstances } from '#lib/server/db/schema.js';
import { instanceFetchConfig, instanceServerUrl } from './instances.server';
import { jellyfinAuthorization } from './jellyfin/adapter.server';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { artworkTimeoutMs } from './artwork-timeout';

class SourceDown extends Error {}
/** A server that did not answer just now is not asked again for a moment where Coast has a picture of its own. */
const silent = new Map<string, number>();
const silence = 30_000;

/** The address of one version of one picture, however it was written. A cover someone picked is kept under it. */
export const versionedArtwork = (instanceId: string, itemId: string, type: string, tag: string, index: string | number) =>
  `/api/v1/artwork/${instanceId}/${encodeURIComponent(itemId)}/${type}?tag=${encodeURIComponent(tag)}&index=${Number(index)}`;

/** Relay authorized Jellyfin artwork; use TMDB when the source image is missing. */
export async function streamArtwork(
  userId: string,
  instanceId: string,
  itemId: string,
  type: string,
  request: Request,
  restricted = false,
  ahead = false
) {
  request.signal.throwIfAborted();
  if (!isArtworkType(type) || !/^[-\w]{1,100}$/.test(itemId))
    return new Response('Image not found.', { status: 404 });
  const params = new URL(request.url).searchParams;
  const requestedTag = params.get('tag') || '';
  const index = params.get('index') || '0';
  const size = type === 'logo' ? undefined : artworkSize(params.get('size'));
  if (!/^\d{1,5}$/.test(index)) return new Response('Invalid image index.', { status: 400 });
  if (requestedTag.length > 100) return new Response('Invalid image.', { status: 400 });
  const source = sql`${availability.source}`, settings = sql`${providerConnections.settings}`, inventory = sql`${providerInstances.settings}`;
  const generation = sql`${providerConnections.accountGeneration}`, server = sql`${providerInstances.serverIdentity}`;
  // A current positive observation authorizes the item. Only ordinary server library files share their pixels.
  // Without `fresh` it is the last observation, however old, which only counts while the server itself can't answer.
  const evidence = (fresh: boolean) => {
    const inherited = inheritedScreenAccess(source,sql`${availability.scanId}`,settings,generation,inventory,fresh);
    return sql<boolean>`${fresh ? sql`${availability.verifiedAt} between now()-interval '24 hours' and now()` : sql`${availability.verifiedAt}<=now()`} and (
    case when ${source}->>'coastAccessKind'='library-cache' then ${inherited}
      and ${inventory}->'screenLibraryCensus'->(${source}->>'coastLibraryId')->>'serverIdentity'=${server}
    when ${source}->'coastArtworkAccess' is not null then
      ${source}#>>'{coastArtworkAccess,generation}'=${generation}::text and ${source}#>>'{coastArtworkAccess,server}'=${server}
    else ${source}->>'coastListed'='true' and ${settings}#>>'{userSync,phase}'='complete'
      and ${settings}#>>'{userSync,accountGeneration}'=${generation}::text and ${settings}#>>'{userSync,scanId}'=${availability.scanId}::text
      and exists(select 1 from jsonb_each(${providerItems.snapshot}#>'{screenAccess,libraries}') as folder(id,evidence)
        where evidence->>'sourceType'='Library' and evidence->>'locationType'='FileSystem'
          and ${inventory}->'screenLibraryCensus'->folder.id->>'serverIdentity'=${server}
          and ${inventory}->'screenLibraryCensus'->folder.id->>'scanId'=evidence->>'scanId'
          ${fresh ? sql`and (${inventory}->'screenLibraryCensus'->folder.id->>'expiresAt')::timestamptz>now()` : sql``}) end)`;
  };
  const [record] = await getDb()
    .select({ connectionId: providerConnections.id, generation: providerConnections.accountGeneration,
      credentials: providerConnections.credentials, externalUserId: providerConnections.externalUserId,
      mediaId: providerItems.mediaId, kind: providerItems.kind,
      reference: sql<string | null>`${providerItems.snapshot}->'artwork'->>${type}`, proven:evidence(true).as('source_proven'), known:evidence(false).as('source_known'),
      instance: { id:providerInstances.id, provider:providerInstances.provider, baseUrl:providerInstances.baseUrl,
        serverIdentity:providerInstances.serverIdentity, settings: sql<typeof providerInstances.$inferSelect.settings>`jsonb_build_object(
          'lanUrl',${inventory}->'lanUrl','approved',${inventory}->'approved','allowPrivateNetwork',${inventory}->'allowPrivateNetwork')` } })
    .from(availability)
    .innerJoin(providerItems, eq(providerItems.id, availability.providerItemId))
    .innerJoin(providerConnections, and(eq(providerConnections.id, availability.connectionId),
      eq(providerConnections.userId, userId), eq(providerConnections.instanceId, providerItems.instanceId), eq(providerConnections.status, 'connected')))
    .innerJoin(providerInstances, and(eq(providerInstances.id, providerItems.instanceId),
      eq(providerInstances.provider, 'jellyfin'), eq(providerInstances.enabled, true)))
    .where(
      and(
        eq(availability.userId, userId),
        eq(providerItems.instanceId, instanceId),
        eq(providerItems.externalId, itemId),
        eq(availability.state, 'available'),
        eq(availability.mediaId,providerItems.mediaId),
        sql`(${source}->>'coastAccessGeneration' is null or ${source}->>'coastAccessGeneration'=${generation}::text)
          and (${source}#>>'{coastArtworkAccess,generation}' is null or
            (${source}#>>'{coastArtworkAccess,generation}'=${generation}::text and ${source}#>>'{coastArtworkAccess,server}'=${server}))`,
        restricted ? sql`exists(select 1 from coast_managed_catalogue(${userId}::uuid) c
          where c.connection_id=${availability.connectionId} and c.instance_id=${providerItems.instanceId}
          and coast_managed_observation(${availability.source},${availability.verifiedAt},c.access_after))
          and case when exists(select 1 from home_profiles p join users m on m.id=p.member_id
            where p.member_id=${userId}::uuid and m.password_hash is null)
            then coast_home_item_allowed(${userId}::uuid,${availability.connectionId},${providerItems.id})
            else true end` : undefined,
        // This exact allowed copy proves leaf visibility. A series or season also needs an accessible episode.
        sql`exists(select 1 from works w where w.id=${providerItems.mediaId} and coast_category_enabled(${userId}::uuid,w.category)
          ${restricted ? sql`and case when w.kind in ('show','season') then coast_managed_work_visible(${userId}::uuid,w.id) else true end` : sql``})`
      )
    )
    .orderBy(sql`source_proven desc nulls last, source_known desc nulls last`)
    .limit(1);
  if (!record?.credentials || !record.externalUserId) return new Response('Image unavailable.', { status: 404 });
  const { instance, credentials } = record;
  const path = `/api/v1/artwork/${instance.id}/${encodeURIComponent(itemId)}/${type}`;
  const reference = jellyfinArtworkReference(path,record.reference);
  const currentReference = reference?.index === Number(index) && (!requestedTag || requestedTag === reference.tag) ? reference : null;
  const tag = currentReference?.tag ?? requestedTag;
  // Someone picked this very version, so it is shown as it was then, whatever the server has now.
  const chosen = requestedTag && versionedArtwork(instance.id, itemId, type, requestedTag, index);
  if (ahead && chosen && await pickedAlready(chosen, size)) return keptAlready();
  const picked = chosen ? await pickedCopy(chosen, request.signal, size) : null;
  request.signal.throwIfAborted();
  if (picked) return webpResponse(picked);
  const query = new URLSearchParams({
    format: 'Webp',
    maxWidth: ['backdrop', 'banner', 'thumb', 'screenshot', 'chapter', 'menu'].includes(type)
      ? '1920'
      : '780',
    quality: '85',
    ...(tag ? { tag } : {}),
  });
  const unavailable = () =>
    record.mediaId
      ? fallbackArtwork(record.mediaId, type, size)
      : new Response('Image unavailable.', { status: 404 });
  const origin = [instance.id, instance.serverIdentity ?? '', instance.baseUrl];
  const version = tag || String(Math.floor(Date.now() / 3_600_000));
  const screen = ['movie','show','season','episode'].includes(record.kind);
  const unversionedPoster = !tag && !record.reference && Number(index) === 0 && type === 'primary' && ['movie','show'].includes(record.kind);
  const shareable = instance.serverIdentity && screen && type !== 'profile' && (currentReference || unversionedPoster);
  const everyones = [...origin, instanceServerUrl(instance), 'screen', itemId, record.mediaId, type, String(Number(index)), query.toString(), version];
  const scope = shareable && record.proven ? everyones
    : [...origin, record.connectionId, record.generation, itemId, type, index, query.toString(), version];
  const options = { logo: type === 'logo', size, ahead };
  // The server can't be asked, so what it said last about this account counts for the copy Coast already has.
  const earlier = () => shareable && record.known ? keptArtwork(everyones, request.signal, options) : null;
  if (!record.proven && (silent.get(instance.id) ?? 0) > Date.now()) {
    const copy = await earlier();
    if (copy) return copy;
  }
  let response: Response;
  try {
    response = await serverArtwork(scope, async signal => {
      const {accessToken} = v.parse(v.object({accessToken:v.string()}),JSON.parse(await decryptCredential(credentials)));
      const answer = await secureProviderFetch(
        { ...await instanceFetchConfig(instance), timeoutMs: artworkTimeoutMs },
        `/Items/${encodeURIComponent(itemId)}/Images/${artworkTypes[type].jellyfin}/${Number(index)}?${query}`,
        { headers: { Authorization: jellyfinAuthorization(userId, accessToken) }, signal },
        { maxBytes: 10 * 1024 * 1024 }
      );
      if (answer.status < 500) return answer;
      await answer.body?.cancel();
      throw new SourceDown();
    }, request.signal, options);
  } catch (error) {
    if (request.signal.aborted) throw error;
    if (!(error instanceof SourceDown) && !['timeout', 'network'].includes(classifyFailure(error))) return unavailable();
    silent.set(instance.id, Date.now() + silence);
    return await earlier() ?? unavailable();
  }
  return response.ok ? response : unavailable();
}
