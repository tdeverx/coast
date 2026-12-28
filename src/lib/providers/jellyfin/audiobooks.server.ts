// What Jellyfin has to listen to in its book libraries. It knows only files there, each as an item of its own, so `gather` makes books of them.
import * as v from 'valibot';
import type { SoundFile } from '#lib/audiobooks/model.js';
import type { ProviderTransport } from '../contracts';
import { jellyfinItemKey, validateJellyfinPage } from './paging';

const text = v.nullish(v.string()), count = v.nullish(v.number()), id = v.pipe(v.string(), v.regex(/^[a-f0-9-]{32,36}$/i));
const TICKS = 10_000_000;
const itemSchema = v.object({
  Id: id, Type: v.literal('AudioBook'), Name: text, Path: text, ParentId: text, Container: text, Album: text, AlbumArtist: text,
  Artists: v.nullish(v.array(v.string())), IndexNumber: count, ParentIndexNumber: count, ProductionYear: count, RunTimeTicks: count,
  ProviderIds: v.nullish(v.record(v.string(), v.nullish(v.string()))), ImageTags: v.nullish(v.record(v.string(), v.string())),
  Chapters: v.nullish(v.array(v.object({ StartPositionTicks: v.number(), Name: text }))),
});
const pageSchema = v.object({ Items: v.array(itemSchema), TotalRecordCount: v.number(), StartIndex: v.optional(v.number()) });
/** by hand: files in one answer. They are small, and a book can have a hundred. */
const PAGE = 200;

function fileOf(item: v.InferOutput<typeof itemSchema>): SoundFile {
  const ids = Object.fromEntries(Object.entries(item.ProviderIds ?? {}).map(([key, value]) => [key.toLowerCase(), value?.trim()]));
  const authors = [...new Set((item.AlbumArtist?.trim() ? [item.AlbumArtist] : item.Artists ?? []).map((name) => name.trim().slice(0, 500)).filter(Boolean))];
  return {
    id: jellyfinItemKey(item.Id), title: (item.Name?.trim() || 'Untitled').slice(0, 500), path: item.Path ?? undefined, parent: item.ParentId ?? undefined, album: item.Album?.trim() || undefined, authors,
    year: item.ProductionYear && item.ProductionYear > 0 && item.ProductionYear < 10_000 ? Math.trunc(item.ProductionYear) : undefined,
    disc: item.ParentIndexNumber ?? undefined, number: item.IndexNumber ?? undefined, seconds: Math.max(0, (item.RunTimeTicks ?? 0) / TICKS), container: item.Container ?? undefined,
    identifier: ids.openlibrary || ids.isbn || undefined, cover: !!item.ImageTags?.Primary,
    chapters: (item.Chapters ?? []).map(({ StartPositionTicks, Name }, i) => ({ at: StartPositionTicks / TICKS, title: Name?.trim().slice(0, 500) || `Chapter ${i + 1}` })),
  };
}

export async function jellyfinAudiobookPage(call: ProviderTransport, userId: string, offset = 0) {
  const query = new URLSearchParams({ userId, IncludeItemTypes: 'AudioBook', Recursive: 'true', StartIndex: String(offset), Limit: String(PAGE), Fields: 'Path,ParentId,ProviderIds,Chapters', EnableUserData: 'false', EnableImageTypes: 'Primary', SortBy: 'SortName,DateCreated', SortOrder: 'Ascending' });
  const page = v.parse(pageSchema, await call(`/Items?${query}`));
  validateJellyfinPage(page, offset, PAGE, 'library');
  const next = offset + page.Items.length;
  return { items: page.Items.map(fileOf), total: page.TotalRecordCount, nextOffset: next < page.TotalRecordCount ? next : null };
}
/** One file, as this account may see it. Throws when it may not. */
export async function jellyfinAudiobookFile(call: ProviderTransport, userId: string, asked: string) {
  const file = fileOf(v.parse(itemSchema, await call(`/Users/${encodeURIComponent(userId)}/Items/${encodeURIComponent(v.parse(id, asked))}`)));
  if (file.id !== jellyfinItemKey(asked)) throw new Error('Jellyfin returned a different audiobook file.');
  return file;
}
