import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import { presentationPreferences } from '#lib/catalogue/overrides/presentation.server.js';
import type { MusicItem } from './model';
import { and,eq } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { trackingState,musicProgress } from '#lib/server/db/schema.js';
import { trackWithExports } from '#lib/sync/changes.server.js';
import { visibleTitles } from '#lib/server/auth/home-limits.server.js';
import { observeMusicAccess, observeMusicLibraryAccess, persistMusic } from './persistence.server';
import * as v from 'valibot';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { jellyfinMusicIdSchema, musicBrowseSchema } from '#lib/providers/jellyfin/music.server.js';

export async function musicLibrary(userId: string, connectionId: string, input: unknown = {},signal?:AbortSignal) {
  signal?.throwIfAborted();
  const options = v.parse(musicBrowseSchema, input);
  await requireFeature(userId,'music');
  const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
  const page=await adapter.musicLibrary(connection.externalUserId!, options,undefined,signal);
  signal?.throwIfAborted();
  let items=await observeMusicLibraryAccess(userId,connectionId,instance.id,connection.accountGeneration,page.items,signal);
  // A managed profile gets what Coast knows its home lets it have, whatever its account in Jellyfin says.
  if ((await getFeatureConfig(userId)).homeOwnerId) {
    const seen = new Set(await visibleTitles(userId, items.flatMap(({ workId }) => workId ?? [])));
    items = items.filter(({ workId }) => workId && seen.has(workId));
  }
  return {connectionId:connection.id,...page,items:await personaliseMusicItems(userId,items)};
}

export async function musicDetails(userId: string, connectionId: string, id: string,signal?:AbortSignal) {
  signal?.throwIfAborted();
  v.parse(jellyfinMusicIdSchema, id);
  await requireFeature(userId,'music');
  const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
  const item=await observeMusicAccess(userId,connectionId,instance.id,await adapter.musicItem(connection.externalUserId!,id,signal),connection.accountGeneration,signal);
  if(item.workId){const [state]=await getDb().select().from(trackingState).where(and(eq(trackingState.userId,userId),eq(trackingState.mediaId,item.workId)));item.favourite=state?.favourite??false;
    const [progress]=await getDb().select().from(musicProgress).where(and(eq(musicProgress.userId,userId),eq(musicProgress.trackId,item.workId)));item.positionSeconds=progress?.positionSeconds??0;item.playCount=progress?.playCount??0;}
  return {connectionId:connection.id,item:(await personaliseMusicItems(userId,[item]))[0]};
}

export async function setMusicFavourite(
  userId: string,
  connectionId: string,
  id: string,
  input: unknown
) {
  v.parse(jellyfinMusicIdSchema, id);
  await requireFeature(userId,'music');
  const { favourite } = v.parse(v.object({ favourite: v.boolean() }), input);
  const { adapter, connection, instance } = await getJellyfin(userId, connectionId);
  const item=await persistMusic(instance.id,await adapter.musicItem(connection.externalUserId!,id));
  if(item.workId) await trackWithExports(userId,{mediaId:item.workId,action:'favourite',value:favourite});
  return { favourite };
}

/** Persist provider observations first; personal display preferences never flow back into metadata. */
export async function personaliseMusicItems(viewerId: string | null, items: MusicItem[]) {
  const preferences = await presentationPreferences(viewerId, items.flatMap(item => item.workId ? [item.workId] : []));
  return items.map(item => {
    const preference = item.workId ? preferences.get(item.workId) : undefined;
    return preference ? { ...item, title: preference.title ?? item.title, artworkUrl: preference.posterPath ?? item.artworkUrl,
      backdropUrl: preference.backdropPath ?? item.backdropUrl,artwork:preference.artwork } : item;
  });
}
