import {sql} from 'drizzle-orm';
import {getSql, type Database} from '#lib/server/db/index.js';
import type {FeatureConfig} from '#lib/server/features.js';
import {maxTasteBatchSize} from './card-taste';
import {patternTraits} from './taste-feedback';
import {favouritePattern, type TastePatterns} from './taste-patterns';
import {selectedItemMatches} from './taste-personal-match.server';
import type {PersonalTasteObservation} from './taste-personal';
import type {MatchMetadata} from './taste-personal-evidence.server';
import type {TasteMedium} from './taste-profile';
import {fitTrial, scoreTrial, trialTitle, withStatements, type TrialModel} from './taste-trial';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = {id: string; medium: TasteMedium; stars: number; today?: number; trial?: number; growing?: number; ratings?: number};
export type TasteTrial = NonNullable<Awaited<ReturnType<typeof tasteTrial>>>;

/** Their own word on a title they never rated, in stars, and how much less it counts than a rating. */
const SAID: Record<string, number> = {2: 5, 1: 4, [-1]: 2, [-2]: 1}, REFUSED = 2;

/**
 * Whoever rated something since their last match was made gives a fair question: which score had it right? Before that
 * match is replaced, those titles get today's score from it and the new score from the ratings it was made from.
 * On with COAST_TASTE_TRIAL=1. Otherwise nothing is read, worked out or kept.
 */
export async function tasteTrial(userId: string, config: FeatureConfig) {
  if (process.env.COAST_TASTE_TRIAL !== '1' || !config.features.personalisation) return;
  const db = getSql(), found: Row[] = [], rated = new Map<TasteMedium, string[]>();

  async function watch(medium: TasteMedium, observations: readonly PersonalTasteObservation[], metadata: ReadonlyMap<string, MatchMetadata>) {
    if (medium !== 'movie' && medium !== 'show') return;
    const now = observations.filter(row => row.work.rating !== null);
    rated.set(medium, now.map(row => row.work.id));
    const known = new Set((await db<{id: string}[]>`select work_id as id from taste_trial where user_id=${userId} and medium=${medium}`).map(row => row.id));
    const fresh = now.filter(row => !known.has(row.work.id)), before = (row: PersonalTasteObservation) => ({id: row.work.id, medium, stars: row.work.rating!});
    // The first time there is no telling what was rated when.
    if (!known.size) { found.push(...fresh.map(before)); return; }
    if (!fresh.length) return;

    const ids = fresh.map(row => row.work.id), today = new Map<string, {score: number; learned: number}>();
    for (let start = 0; start < ids.length; start += maxTasteBatchSize)
      for (const [id, {score, learned}] of await selectedItemMatches(userId, ids.slice(start, start + maxTasteBatchSize), false, config))
        if (score !== null) today.set(id, {score, learned: learned ?? score});
    // A title they had watched is scored without itself and its family, today and here.
    const folds = new Map((await db<{root: string; fold: number}[]>`select root,fold from user_taste_match_members where user_id=${userId} and medium=${medium}`).map(row => [row.root, row.fold]));
    const patterns = new Map((await db<{fold: number; patterns: TastePatterns | null}[]>`select fold,model->'patterns' as patterns from user_taste_match_models
      where user_id=${userId} and medium=${medium}`).map(row => [row.fold, row.patterns ?? undefined]));
    const title = (row: PersonalTasteObservation) => trialTitle(row.features, metadata.get(row.work.id)?.audience);
    const seen = new Set(ids), past = observations.filter(row => !seen.has(row.work.id) && (row.work.rating !== null || row.answer || row.refused));
    const models = new Map<number, TrialModel>();
    for (const row of fresh) {
      const {id} = row.work, match = today.get(id), fold = folds.get(id) ?? -1;
      let model = models.get(fold);
      if (!model) {
        const rows = past.filter(other => fold === -1 || folds.get(other.work.id) !== fold);
        models.set(fold, model = fitTrial(rows.map(title), rows.map(other => other.work.rating ?? (other.answer ? SAID[other.answer] : REFUSED)),
          rows.map(other => other.work.rating !== null ? 1 : other.answer ? 2 : 5)));
      }
      if (!match || !model.ratings) { found.push(before(row)); continue; }
      const exception = favouritePattern(patterns.get(fold), patternTraits(medium, row.features, true))?.score;
      const [trial, growing] = [false, true].map(growing => withStatements(scoreTrial(model, title(row), match.learned, {exception, growing}), match.learned, match.score));
      found.push({...before(row), today: match.score, trial, growing, ratings: model.ratings});
    }
  }

  async function save(tx: Tx) {
    // A rating someone took back isn't kept here either.
    for (const [medium, ids] of rated) await tx.execute(sql`delete from taste_trial t where t.user_id=${userId}::uuid and t.medium=${medium}
      and not (t.work_id::text = any(select jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb)))`);
    for (let start = 0; start < found.length; start += 500) await tx.execute(sql`insert into taste_trial(user_id,work_id,medium,stars,today,trial,growing,ratings)
      select ${userId}::uuid,r.id,r.medium,r.stars,r.today,r.trial,r.growing,r.ratings from jsonb_to_recordset(${JSON.stringify(found.slice(start, start + 500))}::text::jsonb)
      as r(id uuid,medium text,stars real,today real,trial real,growing real,ratings integer) on conflict do nothing`);
  }
  return {watch, save};
}

/** How often each score put the better liked of two titles first, over people with enough new ratings. Never a name or a title. */
export async function trialTotals() {
  const rows = await getSql()<{person: number; medium: string; stars: number; today: number; trial: number; growing: number}[]>`
    select dense_rank() over(order by user_id)::int as person,medium,stars,today,trial,growing from taste_trial where trial is not null`;
  const right = (list: readonly {stars: number; today: number; trial: number; growing: number}[], score: 'today' | 'trial' | 'growing') => {
    let good = 0, pairs = 0;
    for (const a of list) for (const b of list) if (a.stars > b.stars) { pairs++; good += a[score] > b[score] ? 1 : a[score] === b[score] ? .5 : 0; }
    return pairs ? Math.round(1000 * good / pairs) / 10 : null;
  };
  const scores = ['today', 'trial', 'growing'] as const;
  return [...Map.groupBy(rows, row => row.person + '/' + row.medium).values()].map(list => {
    const liked = list.filter(row => row.stars >= 4);
    return {person: list[0].person, medium: list[0].medium, titles: list.length, liked: liked.length,
      order: Object.fromEntries(scores.map(score => [score, right(list, score)])),
      likedUnder50: Object.fromEntries(scores.map(score => [score, liked.filter(row => row[score] < 50).length]))};
  });
}
