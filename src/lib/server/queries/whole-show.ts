/** For each file in `availability`, as `whole.id`, what it is part of or else what it is itself. An episode of a season
 * that another show has too counts for both shows. Links are read here and not kept with the file, so a change to one
 * counts at once. Without a second show there is a row without an ID. The ID is worked out from the columns: taken from a
 * list of two, PostgreSQL expects two titles in a library and compares every title with every other. */
export const wholesOf = (file: 'a' | 'av', own = `${file}.media_id`) => `left join linked_seasons linked on linked.season_id=${file}.season_id
  cross join (values (false),(true)) which(second) cross join lateral (select case when which.second then linked.root_id else coalesce(${file}.show_id,${own}) end as id) whole`;
