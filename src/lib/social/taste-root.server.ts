import type {TasteMedium} from './taste-profile';
import type {Said} from './taste-said';
import {getSql} from '#lib/server/db/index.js';

/** A direct answer wins over a child. Otherwise use the latest answer in
 * this family. This is shared by the viewer's own rows and private fit only. */
export function privateTitleVotes(userId:string) {
  const sql = getSql();
  return sql`select distinct on (root.id) root.id,root.kind,w.category,n.how,n.updated_at,
    case when w.category='music' then 'music' else root.kind end as medium
    from (
      select work_id,how,updated_at from title_taste where user_id=${userId}
      union all select work_id,null,created_at from not_interested where user_id=${userId}
    ) n join works w on w.id=n.work_id ${tasteRootJoin(sql)}
    where coast_feature_enabled(${userId},'personalisation') and coast_category_enabled(${userId},w.category)
      and coast_home_may_see(${userId},w.id) and (w.id=root.id or coast_home_may_see(${userId},root.id))
    order by root.id,(root.id=w.id) desc,n.updated_at desc,w.id`;
}

export type PrivateTitleVote = { id:string; kind:string; medium:TasteMedium; how:Said|null };
export function titleVotes(userId:string) {
  return getSql()<PrivateTitleVote[]>`${privateTitleVotes(userId)}`;
}

/** Resolve a work aliased as w to the same show or album for personal taste and conversations. */
export function tasteRootJoin<T>(sql: (parts: TemplateStringsArray) => T) {
 return sql`left join episodes episode on episode.media_id=w.id
  left join seasons season on season.media_id=w.id
  left join lateral (
   select rel.parent_id from media_relationships rel join works parent on parent.id=rel.parent_id and parent.kind='album'
   where w.kind='track' and rel.child_id=w.id and rel.kind='contains' order by rel.position,rel.parent_id limit 1
  ) album on true
  cross join lateral (select coalesce(episode.show_id,season.show_id,album.parent_id,w.id) as id,
    case when episode.show_id is not null or season.show_id is not null then 'show'
     when album.parent_id is not null then 'album' else w.kind end as kind) root`;
}
