import { getSql } from '#lib/server/db/index.js';
import { trackReadQuery } from '#lib/server/db/read-cancellation.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { ofOf, traitsOf } from '#lib/social/taste-said.js';
import { topicOf } from '#lib/social/taste-topics.js';
import { personTaste } from '#lib/social/taste-said.server.js';
import type { DynamicMedium } from './model';

/** Which genres someone said they do not want rows of, and which they love or like, by the catalogue's own words, the most used first. */
export async function saidGenres(userId: string) {
  const { statements } = await personTaste(userId);
  const how = new Map(statements.map(one => [one.trait, one.how]));
  /** One they like in it, like comedy in a romantic comedy, does not save a genre they do not want. */
  const unwanted = (genre: string) => how.size > 0 && traitsOf({ genres: [genre] }).some(trait => (how.get(trait) ?? 0) < 0);
  const words = statements.filter(one => one.how > 0 && ofOf(one.trait) === 'genre').flatMap(one => (topicOf.get(one.trait)?.words ?? [one.trait.slice(one.trait.indexOf(':') + 1)]).map(word => ({ word, how: one.how })));
  if (!words.length || !(await getFeatureConfig(userId)).features.personalisation) return { unwanted, wanted: [] };
  const sql = getSql(), list = sql.array([...new Set(words.map(({ word }) => word))], 'TEXT');
  const rows = await trackReadQuery(() => sql<{ category: DynamicMedium; genre: string }[]>`
    select case when w.kind in ('book','comic') then 'reading' else w.category end as category,word as genre from works w
    left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id
    cross join lateral (select distinct one as word from unnest(coalesce(m.genres,g.genres,a.genres,b.subjects,'{}'::text[])) one where lower(one)=any(${list}::text[])) words
    where w.kind in ('movie','show','game','album','book','comic') group by 1,2 having count(*)>=3 order by count(*) desc,2 limit 60`);
  const strength = new Map<string, number>();
  for (const { word, how } of words) strength.set(word, Math.max(how, strength.get(word) ?? 0));
  return { unwanted, wanted: Array.from(rows, ({ category, genre }) => ({ category, genre, how: strength.get(genre.toLowerCase()) ?? 1 })).filter(({ genre }) => !unwanted(genre)) };
}
