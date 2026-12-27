import { tmdbArtwork } from '#lib/providers/tmdb/artwork.js';
import { getSql } from '#lib/server/db/index.js';

let cached: { until: number; paths: Promise<string[]> } | undefined;
export async function authArtwork(size: 'w780' | 'w1280' = 'w780'): Promise<string[]> {
  if (!cached || cached.until <= Date.now()) {
    cached = { until: Date.now() + 60_000, paths: loadArtwork().catch(() => []) };
  }
  return (await cached.paths).map(path => tmdbArtwork(path, size)).filter(url => url !== undefined);
}

async function loadArtwork() {
  // Signed-out pages use public CDN artwork so private provider URLs stay on the server.
  const rows = await getSql()<{ path: string }[]>`
    select substring(backdrop_path from '/[^/]+$') as path
    from media
    where kind in ('movie', 'show')
      and backdrop_path ~ '^https://image[.]tmdb[.]org/t/p/(original|w1280|w780)/[a-zA-Z0-9_-]+[.](jpg|jpeg|png|webp)$'
    group by 1
    order by random()
    limit 8
  `;
  return rows.map(({ path }) => path);
}
