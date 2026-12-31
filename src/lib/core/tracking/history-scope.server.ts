import { sql, type SQL } from 'drizzle-orm';
/** For after `with recursive`: `scope`, each of these titles as `root` with everything in it as `id`. An episode has nothing
 * in it, so it is never opened: a show with thousands of them would ask as many times. `regular` leaves specials out. */
export const inside = (roots: SQL, regular = false) => sql`scope(root,id,opens) as (
  select asked.id,asked.id,true from (${roots}) asked(id) union
  select parent.root,edge.id,edge.opens from scope parent cross join lateral (
    select e.media_id as id,false as opens from show_episodes e where (e.show_id=parent.id${regular ? sql` and not e.is_special` : sql``}) or e.season_id=parent.id
    union all select r.child_id,true from media_relationships r where r.parent_id=parent.id and r.kind in ('collection','franchise')
  ) edge where parent.opens
)`;
export const historyScope = (mediaId: string) => sql`with recursive ${inside(sql`select ${mediaId}::uuid`)} select id from scope`;
