import { sql } from 'drizzle-orm';
import { surePages, topicsFor } from '#lib/catalogue/topics.server.js';
import { workCardsById } from '#lib/collection/query.server.js';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { AppError } from '#lib/server/security/errors.js';
import { readableScoreSql } from '#lib/social/taste-cache.server.js';
import { selectedItemMatches } from '#lib/social/taste-personal-match.server.js';
import { scoreTasteV2, trainTasteV2 } from '#lib/social/taste-v2.js';
import { wordAccess } from '#lib/social/word-access.server.js';
import { workTasteFeatures } from '#lib/social/work-features.server.js';
import { apartOf, themesOf, type Alike, type Both } from './alike';
import { profileFor } from './top.server';

type Stars = { id: string; kind: string; you: number | null; them: number | null };
type Pick = { id: string; you: number; them: number; fresh: boolean };

/** You and one friend, from nothing but what that friend shares with you: their stars, and what they wrote where you have been yourself. */
export function alike(viewer: string, username: string, signal?: AbortSignal): Promise<Alike> {
  return withReadCancellation(signal, async (): Promise<Alike> => {
    const { owner } = await profileFor(viewer, username);
    if (!owner.canCompareTaste || owner.id === viewer) throw new AppError(404, 'This comparison is private or unavailable.');
    const stars = Array.from(await getDb().execute<Stars>(sql`
      with shared as materialized (
        select c from unnest(array['screen','game','music','book','comic']) c
        where social_visible(${owner.id}, ${viewer}, 'details', c) and social_visible(${owner.id}, ${viewer}, 'insights', c)
          and social_visible(${owner.id}, ${viewer}, 'ratings', c) and coast_category_enabled(${viewer}, c)
      )
      select w.id, w.kind, max(r.value) filter (where r.user_id = ${viewer})::float8 as you, max(r.value) filter (where r.user_id = ${owner.id})::float8 as them
      from ratings r join works w on w.id = r.media_id join shared on c = w.category left join media m on m.id = w.id
      where r.user_id in (${viewer}, ${owner.id}) and w.kind in ('movie','show','album','book','comic','game') and not coalesce(m.catalogue_excluded, false)
      group by w.id, w.kind`)) as Stars[];
    const both = stars.filter(({ you, them }) => you !== null && them !== null).map(({ id }) => id);
    const [said, about, tonight] = await Promise.all([wordsOn(viewer, owner.id, both), topicsFor(stars.map(({ id }) => id)), pickFor(viewer, owner.id, stars)]);
    const apart = apartOf(stars, said), themes = themesOf(stars, new Map([...about].map(([id, labels]) => [id, surePages(labels)])));
    const cards = await workCardsById(viewer, viewer, [...new Set([...apart, ...themes].flatMap(({ titles }) => titles.map(({ id }) => id)).concat(tonight.map(({ id }) => id)))]);
    const seen = <T extends { id: string }>(all: T[]) => all.flatMap(({ id, ...one }) => { const item = cards.get(id); return item ? [{ ...one, item }] : []; });
    const ready = seen(tonight);
    return {
      friend: { id: owner.id, username: owner.username, name: owner.settings.profile?.displayName || owner.username, avatar: owner.settings.profile?.avatar ?? null },
      shared: both.length,
      apart: apart.map((place) => ({ apart: place.apart, titles: seen(place.titles).map(({ item, you, them, words }) => ({ item, you, them, words })) })).filter(({ titles }) => titles.length),
      themes: themes.map((theme) => ({ ...theme, titles: seen(theme.titles).map(({ item, you, them }) => ({ item, you, them })) })).filter(({ titles }) => titles.length),
      // Something you can both begin right now goes before something you would have to get first.
      tonight: ready.find(({ item }) => item.available) ?? ready[0],
    };
  });
}

/** Their reviews of what both gave stars. The friend's words wait, like anywhere else, until the reader has finished the title. */
async function wordsOn(viewer: string, friend: string, ids: string[]) {
  const said = new Map<string, Both['words']>();
  if (!ids.length) return said;
  const lines = await getDb().execute<{ id: string; mine: boolean; body: string }>(sql`
    with ${wordAccess(viewer, sql`w.kind = 'review' and w.body is not null and w.user_id in (${viewer}, ${friend}) and w.work_id = any(${`{${ids.join(',')}}`}::uuid[])`)}
    select a.work_id as id, a.user_id = ${viewer} as mine, l.body from allowed a join social_words l on l.id = a.id where a.reached or a.user_id = ${viewer}`);
  for (const { id, mine, body } of lines) said.set(id, { ...said.get(id), [mine ? 'you' : 'them']: body });
  return said;
}

/** by hand: how many of your best are tried on them, how many of their stars say what they like, and how few say nothing */
const TRIED = 40, LEARNED = 300, LEAST = 5;
/**
 * What the two of you would both like and have not seen. How well it fits you is the match you see everywhere. How well it fits them is worked out here,
 * from the stars they share with you and nothing else: their own match also knows what they told Coast in private.
 */
async function pickFor(viewer: string, friend: string, stars: Stars[]): Promise<Pick[]> {
  const theirs = Map.groupBy(stars.filter((one) => one.them !== null && (one.kind === 'movie' || one.kind === 'show')), ({ kind }) => kind as 'movie' | 'show');
  const kinds = [...theirs].filter(([, all]) => all.length >= LEAST).map(([kind]) => kind);
  if (!kinds.length) return [];
  const own = Array.from(await getDb().execute<{ id: string; kind: 'movie' | 'show'; fresh: boolean }>(sql`
    with friend as materialized (select social_visible(${friend}, ${viewer}, 'activity', 'screen') as activity, social_visible(${friend}, ${viewer}, 'progress', 'screen') as progress)
    select w.id, w.kind, friend.activity and friend.progress as fresh
    from user_taste_scores s join works w on w.id = s.work_id join media m on m.id = w.id cross join friend
    left join tracking_state mine on mine.user_id = ${viewer} and mine.media_id = w.id
    left join tracking_state their on their.user_id = ${friend} and their.media_id = w.id
    where s.user_id = ${viewer} and s.score is not null and ${readableScoreSql(viewer, sql`s.revision`)}
      and w.kind in (${sql.join(kinds.map((kind) => sql`${kind}`), sql`, `)}) and not m.catalogue_excluded and (m.release_date is null or m.release_date <= current_date)
      and not coalesce(mine.watched or mine.dropped or mine.play_count > 0 or mine.completed_episodes > 0 or mine.position_seconds > 0, false)
      and not (friend.activity and coalesce(their.watched or their.play_count > 0 or their.completed_episodes > 0, false))
      and not (friend.progress and coalesce(their.dropped or their.position_seconds > 0, false))
      and not exists (select 1 from ratings r where r.media_id = w.id and r.user_id in (${viewer}, ${friend}))
    order by s.score desc, w.id limit ${TRIED}`));
  if (!own.length) return [];
  const learns = kinds.map((kind) => [kind, theirs.get(kind)!.toSorted((a, b) => Math.abs(b.them! - 3) - Math.abs(a.them! - 3) || a.id.localeCompare(b.id)).slice(0, LEARNED)] as const);
  const ids = [...new Set([...own, ...learns.flatMap(([, all]) => all)].map(({ id }) => id))], { metadataSource } = await getConfig();
  const batches = Array.from({ length: Math.ceil(ids.length / 128) }, (_, i) => ids.slice(i * 128, (i + 1) * 128));
  const features = new Map((await Promise.all(batches.map((some) => workTasteFeatures(some, metadataSource, undefined, undefined, undefined, true)))).flatMap((some) => [...some]));
  const likes = new Map(learns.map(([kind, all]) => [kind, trainTasteV2(kind, all.map(({ id, them }) => ({
    features: features.get(id) ?? {}, work: { id, kind, medium: kind, rating: them, ratingReliability: 1, chosen: true, consumed: true, repeated: false, dropped: false, implicit: 0, explicit: 0 },
  })))]));
  const matches = await selectedItemMatches(viewer, own.map(({ id }) => id));
  return own.flatMap(({ id, kind, fresh }) => {
    const you = matches.get(id)?.score, them = scoreTasteV2(likes.get(kind)!, features.get(id) ?? {}, { details: false }).score;
    return you == null || them == null ? [] : [{ id, you: Math.round(you), them: Math.round(them), fresh }];
  }).sort((a, b) => Math.min(b.you, b.them) - Math.min(a.you, a.them) || b.you + b.them - a.you - a.them || a.id.localeCompare(b.id)).slice(0, 12);
}
