import { sql, type SQL } from 'drizzle-orm';
import type { Database } from '#lib/server/db/index.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import { AppError } from '#lib/server/security/errors.js';
import { tasteRootJoin } from './taste-root.server';
import { reachedPlace, wordPlaces } from './word-place.server';

type Store = Pick<Database, 'execute'>;

export async function conversationTitle(db: Store, viewer: string, id: string) {
  const [title] = await db.execute<{ id: string; kind: string }>(sql`
    select coalesce(g.group_root_id, root.id) as id, root.kind from works w
    ${tasteRootJoin(sql)} left join games g on g.id = w.id
    where w.id = ${id} and root.kind in ('movie','show','book','comic','game','album','track')
      and social_word_visible(${viewer}, ${viewer}, 'comment', w.category)`);
  if (!title) throw new AppError(404, 'This conversation is unavailable.');
  return title;
}

/** Each policy depends only on who spoke, the kind of line and the category, even in a long thread. */
export function visibleLines(viewer: string, lines: SQL) {
  return sql`with candidates as materialized (${lines}),
    audience as materialized (
      select a.*, social_word_visible(a.user_id, ${viewer}, a.kind, a.category) as visible
      from (select distinct user_id, kind, category from candidates) a
    )
    select c.* from candidates c join audience using (user_id, kind, category) where audience.visible`;
}

/**
 * Only the roots carry a place. Decide who is in the audience before counting anything.
 * For a deleted root, only a visible answer can stand in for it in the title preview.
 * Never select the body here. The final read may return it only for a reached root.
 */
export function wordAccess(viewer: string, where: SQL, titleId?: string, page?: number) {
  const titles = titleId
    ? sql`select id, kind from works where id = ${titleId}`
    : sql`select distinct work_id as id, medium as kind from roots`;
  const candidates = sql`
    select w.id, w.user_id, w.work_id, w.kind, w.place_id, w.at, w.finished, w.created_at,
      t.category, t.kind as medium, r.value as stars,
      case when w.kind = 'comment' and w.body is null then (
        select l.id from social_words l where l.parent_id = w.id and l.work_id = w.work_id
          and social_word_visible(l.user_id, ${viewer}, 'comment', t.category)
        order by l.created_at, l.id limit 1
      ) else w.id end as first_id
    from social_words w join works t on t.id = w.work_id
    left join ratings r on w.kind = 'review' and r.media_id = w.work_id and r.user_id = w.user_id
    where w.parent_id is null and (${where}) and (w.kind = 'comment' or r.value is not null)
  `;
  const newest = sql`order by created_at desc, id desc`;
  return sql`scoped as materialized (
    select * from (${visibleLines(viewer, candidates)}) visible where first_id is not null
    ${page ? sql`${newest} limit ${PAGE_SIZE + 1} offset ${(page - 1) * PAGE_SIZE}` : sql``}
  ), roots as (
    select * from scoped ${page ? sql`${newest} limit ${PAGE_SIZE}` : sql``}
  ), ${wordPlaces(viewer, titles)},
  allowed as materialized (
    select w.*, ${reachedPlace(sql`w`)} as reached
    from roots w
  )`;
}

/** Answering, reacting and editing all require a readable line. Lock it through the write. */
export async function requireReadableWord(db: Store, viewer: string, id: string, intent: 'read' | 'edit' = 'read') {
  const root = sql`w.id = (select coalesce(parent_id, id) from social_words where id = ${id})`;
  const [target] = await db.execute<{
    workId: string; rootId: string; authorId: string; kind: 'comment' | 'review'; rootKind: 'comment' | 'review';
  }>(sql`
    with ${wordAccess(viewer, root)}
    select a.work_id as "workId", a.id as "rootId", l.user_id as "authorId", l.kind, a.kind as "rootKind"
    from allowed a join social_words l on coalesce(l.parent_id, l.id) = a.id and l.work_id = a.work_id
    where l.id = ${id} and a.reached and (l.kind = 'review' or l.body is not null)
      and (l.id = a.id or social_word_visible(l.user_id, ${viewer}, 'comment', a.category))
    ${intent === 'edit' ? sql`and l.user_id = ${viewer} and l.kind = 'comment' for update of l` : sql`for share of l`}`);
  if (!target) throw new AppError(404, 'This message is unavailable.');
  return target;
}
