import { sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { requireFeature } from '#lib/server/features.js';
import { PAGE_SIZE, pageNumberSchema, requestedPageInterval } from '#lib/server/queries/pagination.js';
import { AppError } from '#lib/server/security/errors.js';
import { conversationTitle, visibleLines, wordAccess } from './word-access.server';
import { currentPlace, type WordTitle } from './word-place.server';
import type { Conversation, WordCards, WordPage, WordPlace } from './words';

type Read = { where: SQL; page: number; limit: number; title?: WordTitle; preview?: boolean; replies?: boolean };
const speaker = (viewer: string) => sql`jsonb_build_object(
  'username', u.username, 'avatar', u.settings->'profile'->>'avatar', 'mine', u.id = ${viewer})`;

/** All coordinates are derived from the same place used to admit the words. */
function label(place: SQL, kind: SQL) {
  return sql`jsonb_build_object(
    'at', ${place}.at, 'finished', coalesce(${place}.finished, false),
    'unit', case when ${kind} = 'game' then 'minutes'
      when ${kind} in ('book','comic') and ${place}.place_id is null then 'pages' else 'seconds' end,
    'season', episode.season_number, 'episode', episode.episode_number, 'track', track.position)`;
}

const part = (place: SQL, work: SQL) => sql`
  left join show_episodes episode on episode.media_id = ${place}.place_id and episode.show_id = ${work}
  left join tracks track on track.part = ${place}.place_id and track.work_id = ${work}`;

function here(viewer: string, title: WordTitle) {
  return sql`select ${label(sql`p`, sql`${title.kind}::text`)} as here,
    (select value from ratings where user_id = ${viewer} and media_id = ${title.workId}) as stars
    from (values (${title.workId}::uuid)) t(id)
    left join lateral (${currentPlace(sql`t.id`)}) p on true ${part(sql`p`, sql`t.id`)}`;
}

/** Limit before fetching bodies and faces. A title preview takes just the newest three comments. */
function selection(viewer: string, read: Read) {
  const place = sql`a.id, a.work_id, a.category, a.medium, a.place_id, a.at, a.finished, a.created_at, a.stars, a.reached`;
  const roots = sql`select ${place}, a.first_id as line_id, a.created_at as sent from allowed a`;
  if (read.preview) return sql`
    (${roots} where a.kind = 'comment' and a.reached order by a.created_at desc, a.id desc limit 3)
    union all
    (${roots} where a.kind = 'review'
      order by (a.user_id = ${viewer}) desc, a.created_at desc, a.id desc limit ${PAGE_SIZE})`;
  if (!read.replies) return sql`${roots} where a.kind = 'review' or a.reached`;
  // Answers follow their root and also need permission from their own author.
  const replies = visibleLines(viewer, sql`
    select ${place}, l.id as line_id, l.created_at as sent, l.user_id, l.kind
    from allowed a join social_words l on l.parent_id = a.id and l.work_id = a.work_id
    where a.reached`);
  return sql`with lines as (
    ${roots} where a.first_id = a.id and (a.reached or a.kind = 'review')
    union all select ${place}, line_id, sent from (${replies}) a
  )
    select a.* from lines a
    ${part(sql`a`, sql`a.work_id`)}
    order by ${placeOrder}, a.line_id <> a.id, a.sent, a.line_id
    limit ${read.limit + 1} offset ${(read.page - 1) * PAGE_SIZE}`;
}

const placeOrder = sql`(a.place_id is null and a.finished), coalesce(episode.season_number, 0),
  coalesce(episode.episode_number, track.position, 0), a.finished, a.at nulls first, a.created_at, a.id`;

function reactions(viewer: string) {
  const visible = visibleLines(viewer, sql`
    select r.user_id, 'reaction'::text as kind, l.category, r.target_id, r.emoji, r.updated_at
    from social_reactions r join chosen l on l.id = r.target_id and l.reached
    where r.target_kind = 'word'`);
  return sql`select r.target_id, r.emoji, count(*)::int as count, bool_or(r.user_id = ${viewer}) as mine,
      (array_agg(${speaker(viewer)} order by r.updated_at, r.user_id))[1:3] as by
    from (${visible}) r join users u on u.id = r.user_id
    group by r.target_id, r.emoji`;
}

type Answer = WordPage & { here: WordPlace; stars: number | null };
async function readWords(viewer: string, read: Read): Promise<Answer> {
  const { title, where, page } = read;
  const order = read.replies || read.preview ? sql`${placeOrder}, l.parent_id is not null, l.created_at, l.id` : sql`a.created_at desc, a.id desc`;
  const [result] = await getDb().execute<Answer>(sql`
    with ${wordAccess(viewer, where, title, title ? undefined : page)},
    selected as materialized (${selection(viewer, read)}),
    chosen as materialized (
      select l.id, a.category, a.reached, l.user_id, l.kind, l.work_id, l.created_at, l.parent_id,
        case when a.reached or l.kind = 'review' and l.user_id = ${viewer} then l.body end as body,
        l.kind = 'review' and not a.reached and l.user_id <> ${viewer} and l.body is not null as sealed,
        case when l.kind = 'review' then a.stars end as stars, ${label(sql`a`, sql`a.medium`)} as place,
        row_number() over (order by ${order}) as pos
      from selected a join social_words l on l.id = a.line_id
      ${part(sql`a`, sql`a.work_id`)}
    ), signs as materialized (${reactions(viewer)}),
    answers as (
      select c.pos, ${speaker(viewer)} || jsonb_build_object(
        'id', c.id, 'kind', c.kind, 'workId', c.work_id, 'parentId', c.parent_id,
        'body', c.body, 'sealed', c.sealed, 'canReply', c.reached,
        'createdAt', c.created_at, 'stars', c.stars, 'place', c.place,
        'reactions', coalesce((select jsonb_agg(to_jsonb(s) - 'target_id' order by s.emoji)
          from signs s where s.target_id = c.id), '[]')) as line
      from chosen c join users u on u.id = c.user_id
    )
    select coalesce((select jsonb_agg(line order by pos) from answers), '[]') as words,
      coalesce((select jsonb_object_agg(work_id, hidden) from (
        select work_id, count(*)::int as hidden from allowed
        where kind = 'comment' and not reached group by work_id
      ) waiting), '{}') as waiting,
      (select count(*) > ${read.limit} from ${title ? sql`selected` : sql`scoped`}) as more,
      info.* from (${title ? here(viewer, title) : sql`select null as here, null as stars`}) info`);
  return result as Answer;
}

export async function conversation(viewer: string, id: string, options: {
  view: 'title' | 'comments' | 'review'; reviewId?: string; page?: number; firstPage?: number;
}, signal?: AbortSignal): Promise<Conversation> {
  return withReadCancellation(signal, async () => {
    await requireFeature(viewer, 'social');
    const title = await conversationTitle(getDb(), viewer, id);
    const last = options.page ?? 1;
    const page = requestedPageInterval(last, options.firstPage)?.firstPage ?? last;
    const limit = (last - page + 1) * PAGE_SIZE;
    const preview = options.view === 'title';
    const filter = preview ? sql`true` : options.view === 'comments' ? sql`w.kind = 'comment'`
      : sql`w.kind = 'review' and w.id = ${v.parse(v.pipe(v.string(), v.uuid()), options.reviewId)}`;
    const answer = await readWords(viewer, {
      where: sql`w.work_id = ${title.id} and ${filter}`, page, limit, preview, replies: !preview,
      title: { workId: title.id, kind: title.kind },
    });
    if (options.view === 'review' && page === 1 && !answer.words.length) throw new AppError(404, 'This review is unavailable.');
    return { ...answer, workId: title.id, words: preview ? answer.words : answer.words.slice(0, limit) };
  });
}

/** On a profile or in Friends, art and availability are always the reader's. */
export async function wordCards(viewer: string, options: { ownerId?: string; page?: number }, signal?: AbortSignal): Promise<WordCards> {
  return withReadCancellation(signal, async () => {
    await requireFeature(viewer, 'social');
    const page = v.parse(pageNumberSchema, options.page ?? 1);
    const where = options.ownerId ? sql`w.user_id = ${options.ownerId}` : sql`w.user_id in (
      select case when user_a = ${viewer} then user_b else user_a end from friendships
      where state = 'accepted' and ${viewer}::uuid in (user_a, user_b))`;
    const { words, waiting, more } = await readWords(viewer, {
      where: sql`(${where}) and (w.kind = 'review' or w.body is not null)`, page, limit: PAGE_SIZE,
    });
    const ids = [...new Set([...words.map(word => word.workId), ...Object.keys(waiting)])];
    const titles = await workCardsById(viewer, viewer, ids);
    return { words, waiting, more, titles: Object.fromEntries(titles) };
  });
}
