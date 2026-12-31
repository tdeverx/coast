// Everyone in what someone can play: how many of those titles each of them is in and when one was last seen, put in groups.
import { createHash } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { byName, CROWD, crowds, initialOf, type CrowdAnswer } from '#lib/screen-pages.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { homeLimit } from '../server/auth/home-limits.server';
import { getConfig } from '../server/config';
import { getDb } from '../server/db';
import { withReadCancellation } from '../server/db/read-cancellation';
import * as s from '../server/db/schema';
import { requireFeature } from '../server/features';
import { BoundedStore } from '../social/taste-store';
import { libraryScreenSource } from '../server/queries/library';
import { standsAlone } from '../server/queries/media';
import { viewingRecency } from '../server/queries/viewing-recency';
import { DID, readCredits } from './screen-credits.server';

const asked = v.object({
  who: v.optional(v.picklist(crowds.who), ''), of: v.optional(v.picklist(crowds.of), ''), order: v.optional(v.picklist(crowds.order), 'most'),
  from: v.optional(v.pipe(v.string(), v.regex(/^\d{1,7}$/), v.transform(Number)), '0'), zone: v.optional(v.pipe(v.string(), v.maxLength(80)), 'UTC'),
});
type Face = { id: number; name: string; art?: string; many: number; last: number };
/** by hand: how many titles are gone through at a time */
const BATCH = 300;
/** Whoever scrolls asks for the same crowd again and again, so it stays for a moment. It goes by the titles it is made of, and which those are is looked up each time. */
const crowd = new BoundedStore<{ groups: CrowdAnswer['groups']; faces: Omit<Face, 'many' | 'last'>[]; bytes: number }>(32 * 1024 * 1024, 2 * 60_000);
type Title = { work: string; revision: string; last: Date | string | null };
type Asked = v.InferOutput<typeof asked>;

/** The month of a day, where whoever looks is. */
function monthsIn(zone: string) {
  let written: Intl.DateTimeFormat;
  try { written = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit' }); } catch { written = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit' }); }
  // Everyone in a title was last seen at the same moment, so each is only written once.
  const had = new Map<number, string>();
  return (at: number) => { let month = had.get(at); if (month === undefined) had.set(at, month = written.format(at).slice(0, 7)); return month; };
}
async function crowdOf(titles: Title[], { who, order, zone }: Asked, signal?: AbortSignal) {
  const wanted = who === 'cast' ? DID.cast : who === 'crew' ? DID.maker | DID.other : DID.cast | DID.maker | DID.other, all = new Map<number, Face>();
  for (let start = 0; start < titles.length; start += BATCH) {
    signal?.throwIfAborted();
    const batch = titles.slice(start, start + BATCH), credits = await readCredits(batch);
    for (const { work, last } of batch) {
      const title = credits.get(work), seen = last ? new Date(last).getTime() : 0;
      if (!title) continue;
      const names = title.names.split('\n');
      for (const [i, id] of title.ids.entries()) {
        if (!(title.did[i]! & wanted)) continue;
        const had = all.get(id), art = title.photos.get(id);
        if (had) { had.many += 1; had.art ??= art; if (seen > had.last) had.last = seen; } else all.set(id, { id, name: names[i]!, art, many: 1, last: seen });
      }
    }
  }
  const month = monthsIn(zone), keyOf = ({ many, name, last }: Face) => (order === 'most' ? String(many) : order === 'title' ? initialOf(name) : last ? month(last) : '');
  // What begins with a digit or a sign comes last, like in the rest of the library. Those who are alike are from A to Z.
  const sorted = [...all.values()].map((face) => ({ face, key: keyOf(face) })).sort((a, b) =>
    (order === 'most' ? b.face.many - a.face.many : order === 'title' ? Number(a.key === '#') - Number(b.key === '#') : a.key === b.key ? 0 : a.key < b.key ? 1 : -1) || byName(a.face, b.face) || a.face.id - b.face.id);
  const groups: CrowdAnswer['groups'] = [];
  let bytes = 1000;
  for (const { key, face } of sorted) { const last = groups.at(-1); if (last?.key === key) last.many += 1; else groups.push({ key, many: 1 }); bytes += 100 + 2 * (face.name.length + (face.art?.length ?? 0)); }
  return { groups, faces: sorted.map(({ face: { id, name, art } }) => ({ id, name, art })), bytes };
}
export async function libraryPeople(userId: string, params: URLSearchParams, signal?: AbortSignal): Promise<CrowdAnswer> {
  const said = v.parse(asked, Object.fromEntries(params)), { who, of, order, from, zone } = said;
  await requireFeature(userId, 'screen');
  return withReadCancellation(signal, async () => {
    const titles = Array.from(await getDb().execute(sql`
      select ${s.media.id} as work,coalesce((select revision::text from content_revisions where scope='global' and domain='tracking'),'0') as revision,
        ${order === 'last' ? viewingRecency(userId) : sql`null`} as last
      from ${s.media} where ${and(of ? eq(s.media.kind, of) : inArray(s.media.kind, ['movie', 'show']), eq(s.media.catalogueExcluded, false), libraryScreenSource(userId, 'all', true), of === 'movie' ? undefined : standsAlone(sql`${s.media.id}`), await homeLimit(userId, sql`${s.media.id}`))} order by 1`), (row) => row as Title);
    const key = createHash('sha256').update(JSON.stringify([who, order, order === 'last' && zone, titles])).digest('hex');
    let found = crowd.get(key);
    if (!found) crowd.set(key, found = await crowdOf(titles, said, signal));
    const { cacheTmdbArtwork } = await getConfig();
    return { groups: found.groups, people: found.faces.slice(from, from + CROWD).map(({ art, ...one }) => ({ ...one, art: tmdbArtworkUrl(art, cacheTmdbArtwork) ?? undefined })) };
  });
}
