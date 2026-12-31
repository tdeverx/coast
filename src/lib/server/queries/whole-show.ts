/** For each file in `availability`, as `whole.id`, what it is part of or else what it is itself. An episode of a season
 * that another show has too counts for both shows. Links are read here and not kept with the file, so a change to one
 * counts at once. Without a second show there is a row without an ID. */
export const wholesOf = (file: 'a' | 'av', own = `${file}.media_id`) => `left join linked_seasons linked on linked.season_id=${file}.season_id
  cross join lateral (values (coalesce(${file}.show_id,${own})),(linked.root_id)) whole(id)`;
