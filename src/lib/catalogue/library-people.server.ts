// Everyone in what someone can play: how many of those titles each of them is in and when one was last seen, put in groups.
import { createHash } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { byName, CROWD, crowds, initialOf, type CrowdAnswer } from '#lib/screen-pages.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { homeLimit } from '../server/auth/home-limits.server';
import { getConfig } from '../server/config';
import { getDb, getSql } from '../server/db';
import { trackReadQuery, withReadCancellation } from '../server/db/read-cancellation';
import * as s from '../server/db/schema';
import { requireFeature } from '../server/features';
import { BoundedStore } from '../social/taste-store';
import { libraryScreenSource } from '../server/queries/library';
import { standsAlone } from '../server/queries/media';
import { viewingRecency } from '../server/queries/viewing-recency';

const asked = v.object({
  who: v.optional(v.picklist(crowds.who), ''), of: v.optional(v.picklist(crowds.of), ''), order: v.optional(v.picklist(crowds.order), 'most'),
  from: v.optional(v.pipe(v.string(), v.regex(/^\d{1,7}$/), v.transform(Number)), '0'), zone: v.optional(v.pipe(v.string(), v.maxLength(80)), 'UTC'),
});
type Face = { id: number; name: string; art?: string | null; many: number; last: number };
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
  const seen = titles.map(({ last }) => (last ? new Date(last).toISOString() : null)), db = getSql();
  const all = await trackReadQuery(() => db<Face[]>`
    select id::float8 as id, (array_agg(name order by work_id))[1] as name, (array_agg(art order by work_id) filter (where art is not null))[1] as art,
      count(*)::int as many, coalesce(extract(epoch from max(last))*1000,0)::float8 as last
    from (
      select c.person_id as id, c.work_id, (array_agg(c.name order by c.role, c.name))[1] as name, max(c.portrait) as art, min(title.last) as last
      from unnest(${db.array(titles.map(({ work }) => work), 'UUID')}::uuid[], ${db.array(seen, 'TEXT')}::timestamptz[]) title(work,last)
        join screen_credits c on c.work_id=title.work
      group by c.person_id, c.work_id
      having ${who ? (who === 'cast' ? db`bool_or(c.role='Actor')` : db`bool_or(c.role<>'Actor')`) : db`true`}
    ) named group by id`);
  signal?.throwIfAborted();
  const month = monthsIn(zone), keyOf = ({ many, name, last }: Face) => (order === 'most' ? String(many) : order === 'title' ? initialOf(name) : last ? month(last) : '');
  // What begins with a digit or a sign comes last, like in the rest of the library. Those who are alike are from A to Z.
  const sorted = Array.from(all, (face) => ({ face, key: keyOf(face) })).sort((a, b) =>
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
