import { inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { rewatchBoundary } from '#lib/core/tracking/rewatch.server.js';
import { libraryTypeEnabled } from '#lib/library-types.js';
import { progressOptionsSchema } from '#lib/progress.js';
import type { WhereAnswer, WhereTitle } from '#lib/screen-pages.js';
import { visibleTitles } from '../auth/home-limits.server';
import { getDb } from '../db';
import { withReadCancellation } from '../db/read-cancellation';
import * as s from '../db/schema';
import { getFeatureConfig } from '../features';
import { AppError } from '../security/errors';
import { createScreenProgressPlanning, gameProgressRecency, readingProgressRecency, screenProgressPlan } from './progress';
import { leftOf } from './progress-order';
import { own, seenOf } from './screen-pages.server';
import { viewingRecency } from './viewing-recency';

const typeSchema = v.picklist(['movie', 'show', 'book', 'comic', 'game']);
type Row = { id: string; last: Date | string | null; left?: number | string | null };

/** Every movie or show someone began: when they last watched it, and how many minutes are left of what they are in. */
const screens = (userId: string, kind: 'movie' | 'show') => sql`
  select ${s.media.id} as id,greatest(${rewatchBoundary(userId, sql`${s.media.id}`)},${viewingRecency(userId)}) as last,
    case when ${seenOf(userId)}<2 then ${leftOf(userId, sql`${s.media.id}`)}/60 end as left
  from ${s.media} left join ${s.trackingState} on ${own(userId)}
  where ${s.media.kind}=${kind} and not ${s.media.catalogueExcluded} and (${s.trackingState.mediaId} is not null
    or ${s.media.id} in (select part.show_id from show_episodes part join tracking_state seen on seen.media_id=part.media_id and seen.user_id=${userId}))`;
const works = {
  book: (userId: string) => reads(userId, 'book'), comic: (userId: string) => reads(userId, 'comic'),
  game: (userId: string) => sql`select g.id,${gameProgressRecency(userId, sql`g.id`, 'continue')} as last from games g
    where g.id in (select coast_game_root(p.game_id) from game_playthroughs p where p.user_id=${userId})`,
};
const reads = (userId: string, kind: 'book' | 'comic') => sql`select r.id,coalesce(${readingProgressRecency(userId, sql`r.id`, 'continue')},p.updated_at) as last
  from reading_works r join reading_progress p on p.work_id=r.id and p.user_id=${userId} where coalesce(p.shelf_kind,r.kind)=${kind}`;

/** What one part of the progress has of each: an episode of a show, or the title itself. */
async function partOf(userId: string, kind: 'movie' | 'show', view: 'watching' | 'up-next', planning: ReturnType<typeof createScreenProgressPlanning>) {
  const { allIds } = await screenProgressPlan(userId, v.parse(progressOptionsSchema, { view, scope: 'all', kind }), userId, { sortByActivity: false, planning });
  const next = new Map<string, string>();
  if (!allIds.length) return next;
  const roots = new Map(Array.from(await getDb().select({ id: s.media.id, kind: s.media.kind, root: sql<string>`coalesce(
    (select part.show_id from episodes part where part.media_id=${s.media.id}),(select part.show_id from seasons part where part.media_id=${s.media.id}),${s.media.id})` })
    .from(s.media).where(inArray(s.media.id, allIds)), (row) => [row.id, row] as const));
  // One episode says more than its season or its show, wherever both are in line.
  for (const exact of [true, false]) for (const id of allIds) {
    const one = roots.get(id);
    if (one && (one.kind === 'episode') === exact && !next.has(one.root)) next.set(one.root, id);
  }
  return next;
}

/** How far someone is in all they began of one type, for sorting by that and for what comes next. Only asked for once someone wants it. */
export async function whereabouts(userId: string, type: string | null, signal?: AbortSignal): Promise<WhereAnswer> {
  const which = v.parse(typeSchema, type);
  if (!libraryTypeEnabled(await getFeatureConfig(userId), which)) throw new AppError(403, 'This medium is turned off.', 'feature_disabled');
  return withReadCancellation(signal, async () => {
    const screen = which === 'movie' || which === 'show';
    const planning = createScreenProgressPlanning(userId, userId, true);
    const [rows, at, next] = await Promise.all([getDb().execute<Row>(screen ? screens(userId, which) : works[which](userId)), ...(['watching', 'up-next'] as const).map((view) => (screen ? partOf(userId, which, view, planning) : new Map<string, string>()))]);
    const seen = new Set(await visibleTitles(userId, [...new Set([...rows].map(({ id }) => id).concat(...next!, ...at!))])), titles = new Map<string, WhereTitle>();
    for (const { id, last, left } of rows) if (seen.has(id)) titles.set(id, { id, last: last ? new Date(last).toISOString() : undefined, left: left === null || left === undefined ? undefined : Math.ceil(Number(left)) });
    for (const [key, parts] of [['at', at!], ['next', next!]] as const) for (const [id, part] of parts) if (seen.has(id) && seen.has(part)) titles.set(id, { ...titles.get(id), id, [key]: part });
    return { titles: [...titles.values()] };
  });
}
