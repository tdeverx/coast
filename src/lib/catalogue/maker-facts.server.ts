import { sql } from 'drizzle-orm';
import type { MakerFacts, MakerKind } from '#lib/media/makers.js';
import type { DiscoverKind } from '#lib/providers/contracts.js';
import { tmdbArtworkUrl } from '#lib/providers/tmdb/artwork.server.js';
import { getTmdb } from '#lib/providers/tmdb/connection.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';

export const kinds = { networks: 'show', studios: 'movie' } as const satisfies Record<MakerKind, DiscoverKind>;
export const madeBy = (of: MakerKind) => sql`jsonb_array_elements(case when jsonb_typeof(snapshot.raw->'facts'->${of}::text)='array' then snapshot.raw->'facts'->${of}::text else '[]'::jsonb end) made`;
const known = providerCache<MakerFacts>(300, 24 * 60 * 60_000);
type Source = NonNullable<Awaited<ReturnType<typeof getTmdb>>>;
/** What TMDB says of one apart from its titles. No viewer goes along. */
export const factsOf = (source: Source, of: MakerKind, id: number) => known(JSON.stringify([source.cacheScope, kinds[of], id]), () => source.maker(kinds[of], id));

/** How long a row waits for logos. What comes later is there the next time. */
const WAITS = 2_500;
/** The logo of each of these by its name, as far as TMDB has one and says so in time. A connection that is broken gives none, and the row is there all the same. `covers`: some titles of each, to know which one it is. */
export async function makerLogos(of: MakerKind, makers: { name: string; covers: string[] }[]): Promise<Map<string, string>> {
  const logos = new Map<string, string>(), covers = [...new Set(makers.flatMap((one) => one.covers))], source = covers.length ? await getTmdb().catch(() => null) : undefined;
  if (!source) return logos;
  const names = makers.map(({ name }) => name), { cacheTmdbArtwork } = await getConfig();
  const found = Array.from(await getDb().execute<{ name: string; id: string }>(sql`
    select distinct on (name) name,id from (
      select btrim(made->>'name') as name,made->>'id' as id,count(*) as many from metadata_snapshots snapshot,${madeBy(of)}
      where snapshot.provider='tmdb' and snapshot.media_id in (${sql.join(covers.map((id) => sql`${id}::uuid`), sql`,`)}) and made->>'id'~'^[1-9][0-9]{0,8}$' group by 1,2) one
    where name in (${sql.join(names.map((name) => sql`${name}`), sql`,`)}) order by name,many desc,id`));
  let late: ReturnType<typeof setTimeout>;
  await Promise.race([
    Promise.all(found.map(({ name, id }) => factsOf(source, of, Number(id)).then(({ logo }) => { const url = tmdbArtworkUrl(logo, cacheTmdbArtwork, true); if (url) logos.set(name, url); }, () => {}))),
    new Promise((done) => { late = setTimeout(done, WAITS); }),
  ]).finally(() => clearTimeout(late));
  return new Map(logos);
}
