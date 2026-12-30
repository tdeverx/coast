import { getFeatureConfig } from '#lib/server/features.js';
import { ofOf, traitsOf } from '#lib/social/taste-said.js';
import { personTaste } from '#lib/social/taste-said.server.js';
import { catalogueTopics } from './generic.server';

/** Positive and negative answers use the same confirmed names as the titles on a row. */
export async function saidGenres(userId: string) {
  const { statements } = await personTaste(userId);
  const how = new Map(statements.map(one => [one.trait, one.how]));
  const unwanted = (genre: string) => how.size > 0 && traitsOf({ genres: [genre], manual: true }).some(trait => (how.get(trait) ?? 0) < 0);
  const named = statements.some(one => one.how > 0 && (ofOf(one.trait) === 'genre' || ofOf(one.trait) === 'tag'));
  if (!named || !(await getFeatureConfig(userId)).features.personalisation) return { unwanted, wanted: [] };
  const rows = await catalogueTopics(userId);
  const wanted = rows.flatMap(({category, genre, total}) => {
    if (total < 3 || unwanted(genre)) return [];
    const strength = Math.max(0, ...traitsOf({genres:[genre],manual:true}).map(trait => how.get(trait) ?? 0));
    return strength ? [{category, genre, how:strength}] : [];
  }).slice(0, 60);
  return { unwanted, wanted };
}
