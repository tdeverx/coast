import { sql } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { publishedScoreRevisionSql } from '#lib/social/taste-cache.server.js';
import { personTaste } from '#lib/social/taste-said.server.js';
import { canonicalTrait } from '#lib/topics.js';
import type { Liking } from './topic-rows';

/** by hand: how many titles without a word about them each row is counted with, so that one good match doesn't lift it, and what one step of liking or not liking is worth in points of a match */
const CALM = 3, SAID = 15;
/** How well a few titles fit someone: their matches, and what they said about what the titles are about. */
export async function topicLiking(userId: string): Promise<Liking> {
  const [scores, { statements }] = await Promise.all([
    getDb().execute<{id:string;score:number}>(sql`select ts.work_id as id,ts.score::float8 as score from user_taste_scores ts join users u on u.id=ts.user_id
      where ts.user_id=${userId} and ts.score is not null and ts.revision=${publishedScoreRevisionSql}`),
    personTaste(userId),
  ]);
  const match = new Map(Array.from(scores, ({id, score}) => [id, score - 50])), said = new Map<string, number>(statements.map(({trait, how}) => [canonicalTrait(trait), how]));
  return (ids, trait) => {
    const known = ids.flatMap(id => match.get(id) ?? []);
    return known.reduce((sum, one) => sum + one, 0) / (known.length + CALM) + (said.get(trait) ?? 0) * SAID;
  };
}
