import { and, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { levelOf } from '#lib/auth/admin-areas.js';
import { getConfig } from '#lib/server/config.js';
import { getDb, type Database } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { requireWorkFeature } from '#lib/server/features.js';
import { mediaViews } from '#lib/server/queries/media.js';
import { AppError } from '#lib/server/security/errors.js';
import { artworkTypes } from '#lib/artwork.js';
import { keepPicked } from './artwork-copies.server';
import { artworkSlots, type ArtworkChoice, type ArtworkOf, type ArtworkSlot } from './artwork-choice';
import { galleryAsset, uniqueGallery, type GalleryAsset } from './gallery';
import { workGallery } from './gallery.server';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
const uuid = v.pipe(v.string(), v.uuid());
const pick = v.optional(v.nullable(v.pipe(v.string(), v.maxLength(6000))));
const input = v.strictObject({ picks: v.strictObject({ primary: pick, backdrop: pick, logo: pick, thumb: pick } satisfies Record<ArtworkSlot, typeof pick>) });

async function requireTitles(db: Database | Transaction, userId: string, id: string) {
  const [user] = await db.select().from(s.users).where(and(eq(s.users.id, userId), eq(s.users.disabled, false)));
  if (!user || levelOf(user, (await getConfig(db)).adminAreas, 'titles') !== 'change') throw new AppError(403, 'You can’t change titles for everyone.');
  await requireWorkFeature(db, userId, id);
}
/** With the id it has in the gallery, so both are known to be the same picture. */
const assetOf = (url: string | null | undefined, slot: ArtworkSlot): GalleryAsset | undefined => (url ? uniqueGallery([galleryAsset(url, slot, artworkTypes[slot].label, 'Coast')])[0] : undefined);

/** What an admin picked for a movie, a show, a season, an episode or a collection, and what it has without that. */
export async function artworkChoice(userId: string, id: string): Promise<ArtworkChoice> {
  v.parse(uuid, id);
  const db = getDb();
  await requireTitles(db, userId, id);
  const [[item], [override]] = await Promise.all([
    mediaViews(userId, { ids: [id], automaticArtwork: true, exact: true }),
    db.select({ artwork: s.metadataOverrides.artwork, poster: s.metadataOverrides.posterPath, backdrop: s.metadataOverrides.backdropPath }).from(s.metadataOverrides).where(eq(s.metadataOverrides.mediaId, id)),
  ]);
  if (!item) throw new AppError(404, 'This title was not found.');
  const automatic: ArtworkOf<GalleryAsset> = {}, saved: ArtworkOf<GalleryAsset> = {};
  const own: ArtworkOf<string | null> = { primary: item.poster, backdrop: item.backdrop, logo: item.logo, thumb: item.artwork?.thumb };
  // The poster and the wide picture can be written in by hand too, and that is what everyone gets.
  const shared: ArtworkOf<string | null> = { primary: override?.poster ?? override?.artwork.primary, backdrop: override?.backdrop ?? override?.artwork.backdrop, logo: override?.artwork.logo, thumb: override?.artwork.thumb };
  for (const slot of artworkSlots) {
    const best = assetOf(own[slot], slot), picked = assetOf(shared[slot], slot);
    if (best) automatic[slot] = best;
    if (picked) saved[slot] = picked;
  }
  return { item, automatic, saved };
}

/** Saves all of them at once, or none. Only a picture the gallery of this title has can be picked. */
export async function saveArtworkChoice(userId: string, id: string, raw: unknown, signal: AbortSignal) {
  v.parse(uuid, id);
  const { picks } = v.parse(input, raw), slots = artworkSlots.filter((slot) => picks[slot] !== undefined);
  if (!slots.length) return { ok: true };
  await requireTitles(getDb(), userId, id);
  const [work] = await getDb().select({ category: s.works.category }).from(s.works).where(eq(s.works.id, id));
  if (work?.category !== 'screen') throw new AppError(404, 'This title was not found.');
  const items = slots.some((slot) => picks[slot]) ? (await workGallery(userId, id, signal, true)).items : [];
  const urls: ArtworkOf<string> = {};
  for (const slot of slots) {
    if (!picks[slot]) continue;
    const found = items.find((one) => one.kind === 'image' && one.id === picks[slot]);
    if (!found) throw new AppError(409, 'One of these pictures is no longer available. Nothing was saved.');
    urls[slot] = found.url;
  }
  await getDb().transaction(async (tx) => {
    await tx.select({ id: s.users.id }).from(s.users).where(eq(s.users.id, userId)).for('update');
    await requireTitles(tx, userId, id);
    const fields = {
      ...(picks.primary !== undefined && { posterPath: urls.primary ?? null }), ...(picks.backdrop !== undefined && { backdropPath: urls.backdrop ?? null }),
      updatedBy: userId, updatedAt: new Date(),
    };
    await tx.insert(s.metadataOverrides).values({ mediaId: id, artwork: urls, ...fields }).onConflictDoUpdate({
      target: s.metadataOverrides.mediaId,
      set: { ...fields, artwork: sql`(${s.metadataOverrides.artwork} - array[${sql.join(slots.map((slot) => sql`${slot}`), sql`,`)}]::text[]) || ${urls}::jsonb` },
    });
    await tx.insert(s.diagnostics).values({ userId, kind: 'metadata_override', message: 'Administrator updated shared artwork.', detail: { mediaId: id, fields: slots, automatic: slots.filter((slot) => !urls[slot]) } });
  });
  // The next look, a minute from now at most, does it if this does not.
  void keepPicked().catch(() => {});
  return { ok: true };
}
