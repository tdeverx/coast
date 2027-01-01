import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { getConfig } from '#lib/server/config.js';
import { mediaViews, permittedMediaSources } from '#lib/server/queries/media.js';
import { artworkCopies, copyKey, pickedArtwork } from '#lib/server/storage/artwork-copies.server.js';
import { streamArtwork, versionedArtwork } from '#lib/providers/artwork.server.js';
import { streamTmdbArtwork, tmdbCopyKey } from '#lib/providers/tmdb/artwork.server.js';
import { comicCopyKey, streamComicCover } from '#lib/providers/comic-vine/artwork.server.js';
import { comicCoverSource } from '#lib/reading/cover.js';
import { logoCropVariant } from '#lib/providers/logo-crop.server.js';
import { sizedArtwork } from './artwork-sizes';

type Account = { id: string; restricted: boolean };
/** With `ahead` a picture that is kept is not opened, so the answer may be empty. */
type Source = { key: string; load: (account: Account, address: string, signal: AbortSignal, ahead?: boolean) => Promise<Response> };
const here = 'http://coast.invalid';

/** Which picture an address of Coast's own stands for. Any other address is none of ours to keep. */
export function artworkSource(address: string): Source | undefined {
  if (!address.startsWith('/api/v1/artwork/')) return;
  const url = new URL(address, here);
  const tmdb = /^\/api\/v1\/artwork\/tmdb\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  const request = (to: string, signal: AbortSignal) => new Request(new URL(to, here), { signal });
  if (tmdb) return { key: tmdbCopyKey(`/${tmdb[1]}/${tmdb[2]}`, url.searchParams.get('variant') === logoCropVariant), load: (_account, to, signal, ahead) => streamTmdbArtwork(tmdb[1], tmdb[2], request(to, signal), ahead) };
  const comic = /^\/api\/v1\/artwork\/comic-vine\/(.+)$/.exec(url.pathname)?.[1], cover = comic && comicCoverSource(comic);
  if (cover) return { key: comicCopyKey(cover), load: (_account, to, signal) => streamComicCover(comic, request(to, signal)) };
  const item = /^\/api\/v1\/artwork\/([0-9a-f-]{36})\/([-\w]+)\/([A-Za-z]+)$/.exec(url.pathname), tag = url.searchParams.get('tag');
  // Without a version the same address may come to mean another picture.
  if (!item || !tag) return;
  return {
    key: copyKey(versionedArtwork(item[1], item[2], item[3], tag, url.searchParams.get('index') || '0')),
    load: (account, to, signal, ahead) => streamArtwork(account.id, item[1], item[2], item[3], request(to, signal), account.restricted, ahead),
  };
}

/** Whoever connected something, with admins first, since they tend to see most. */
const accounts = async (): Promise<Account[]> => (await getDb().execute<Account>(sql`select u.id, coalesce((u.access_defaults->>'libraryOnly')::boolean,false) as restricted from users u
  where not u.disabled and exists(select 1 from provider_connections c where c.user_id=u.id and c.status='connected') order by u.role='admin' desc, restricted, u.created_at, u.id`)).map(({ id, restricted }) => ({ id, restricted }));

const again = 60 * 60_000;
const tried = new Map<string, number>();
let picking: Promise<void> | undefined;
/**
 * A cover someone picked stays the picture it was, even when its source gets another one or goes away. Every pick has a
 * copy of its own, whichever way it was picked, and one that nobody uses any more goes.
 */
export function keepPicked(signal = new AbortController().signal) {
  return picking ??= pickedPass(signal).finally(() => { picking = undefined; });
}
async function pickedPass(signal: AbortSignal) {
  const rows = await getDb().execute<{ user: string | null; address: string }>(sql`
    select o.updated_by as user, p.address from metadata_overrides o cross join lateral (
      select o.poster_path as address union select o.backdrop_path union select value from jsonb_each_text(o.artwork)) p where p.address like '/api/v1/artwork/%'
    union select m.user_id, p.address from user_metadata_preferences m cross join lateral (
      select m.poster_path as address union select m.backdrop_path) p where p.address like '/api/v1/artwork/%'`);
  const picked = pickedArtwork(), used = new Set<string>();
  for (const { user, address } of rows) {
    const source = artworkSource(address);
    if (!source) continue;
    used.add(source.key);
    if (await picked.has(source.key) || (tried.get(source.key) ?? 0) > Date.now()) continue;
    signal.throwIfAborted();
    const all = await accounts();
    // Whoever picked it saw it, so they are asked for first.
    for (const account of [...all.filter(({ id }) => id === user), ...all.filter(({ id }) => id !== user).slice(0, 3)]) {
      // One source that is away keeps none of the others waiting.
      const response = await source.load(account, address, signal).catch(() => { signal.throwIfAborted(); });
      if (response?.status !== 200) continue;
      await picked.put(source.key, new Uint8Array(await response.arrayBuffer()));
      break;
    }
    if (!await picked.has(source.key)) tried.set(source.key, Date.now() + again);
  }
  await picked.only(key => used.has(key));
}

const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  timer.unref();
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});
const batch = 50;
/** The last part of the room is for what people look at. */
const share = 0.9;
/** Addresses name their version, so one that is kept needs no second look. */
const seen = new Set<string>();
/**
 * Copies the poster, the wide picture and the logo of everything in the library, in the sizes pages ask for, so they
 * are there before anyone looks and when their source is not. One at a time, with a rest as long as the work took.
 */
export async function keepLibrary(signal: AbortSignal, rest = 1, far?: (done: number, of: number) => void): Promise<number> {
  const done = new Set<string>();
  let kept = 0;
  for (const account of await accounts()) {
    const rows = await getDb().execute<{ id: string }>(sql`select distinct m.id from (${permittedMediaSources(account.id)}) p join media m on m.id=p.media_id
      where m.kind in ('movie','show','season') and not m.catalogue_excluded order by m.id`);
    const ids = rows.map(({ id }) => id).filter(id => !done.has(id));
    const before = done.size;
    for (let at = 0; at < ids.length; at += batch) {
      far?.(before + at, before + ids.length);
      signal.throwIfAborted();
      const part = ids.slice(at, at + batch);
      // A large library takes hours, and what someone picks meanwhile does not wait for that.
      await keepPicked(signal);
      for (const item of await mediaViews(account.id, { ids: part, limit: batch })) {
        done.add(item.id);
        for (const address of [item.poster, item.backdrop, item.logo]) {
          const source = address && !seen.has(address) ? artworkSource(address) : undefined;
          if (!address || !source) continue;
          const { artworkCopiesGiB } = await getConfig(), copies = artworkCopies(artworkCopiesGiB);
          await copies.has(source.key);
          if (copies.bytes > share * artworkCopiesGiB * 1024 ** 3) return kept;
          const began = performance.now();
          // The card is drawn from the whole picture, so asking for it keeps every size.
          const response = await source.load(account, sizedArtwork(address, 'card') ?? address, signal, true).catch(() => { signal.throwIfAborted(); });
          if (response?.status === 200) { seen.add(address); kept++; }
          await pause(Math.min(3000, rest * (performance.now() - began)), signal);
        }
      }
    }
  }
  return kept;
}

let running: AbortController | undefined;
/** Asked every minute, unless the last one is still at it: the picks, and when it is due the library. Says how many it copied, and on its way how far it is. */
export async function artworkRound(library = false, far?: (done: number, of: number) => void): Promise<number> {
  const mine = running = new AbortController();
  await keepPicked(mine.signal);
  return library ? keepLibrary(mine.signal, 1, far) : 0;
}
export function stopArtworkRound() {
  running?.abort(new DOMException('Coast is stopping.', 'AbortError'));
}
