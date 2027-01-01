import { sql, type SQL } from 'drizzle-orm';
import { getSql } from '#lib/server/db/index.js';
import { getConfig } from '#lib/server/config.js';
import { trackReadQuery } from '#lib/server/db/read-cancellation.js';
import type { DynamicMedium } from '#lib/recommendations/model.js';
import { BoundedStore } from '#lib/social/taste-store.js';
import { includingParents, isBucket, resolveTopics, topicName, type TopicInput } from '#lib/topics.js';
import { sourceOrder, type MetadataPolicy } from './metadata/resolve';

/** Batch reads can span media. A shelf needs just its own tables and
 * can choose all preferred snapshots together, once per catalogue revision.
 * Even an empty override precedes the preferred source and the raw genres. */
export function topicInputs(policy: MetadataPolicy, shelf?: DynamicMedium) {
  const db = getSql(), sources = db.array([...sourceOrder(policy, 'details')], 'TEXT');
  const screen = !shelf || shelf === 'screen', game = !shelf || shelf === 'game';
  const music = !shelf || shelf === 'music', reading = !shelf || shelf === 'reading';
  const empty = db``;
  const eligible = db`cardinality(s.genres)>0 and s.provider=any(${sources}::text[])`;
  const priority = db`array_position(${sources}::text[],s.provider),s.updated_at desc,s.id`;
  const preferred = shelf ? db`best.genres` : db`(select s.genres from metadata_snapshots s
    where s.media_id=m.id and ${eligible} order by ${priority} limit 1)`;
  const tables = db`from works w
    ${screen ? db`left join media m on m.id=w.id left join metadata_overrides o on o.media_id=m.id` : empty}
    ${shelf === 'screen' ? db`left join (select distinct on (s.media_id) s.media_id,s.genres
      from metadata_snapshots s where ${eligible} order by s.media_id,${priority}) best on best.media_id=m.id` : empty}
    ${game ? db`left join games g on g.id=w.id left join game_variants v on v.game_id=w.id and v.kind is not null
      left join games pg on pg.id=v.parent_id` : empty}
    ${music ? db`left join music_works a on a.id=w.id` : empty}
    ${reading ? db`left join reading_works b on b.id=w.id` : empty}`;
  const fields = db`${screen ? db`o.genres is not null` : db`false`} as manual,
    coalesce(${screen ? db`o.genres, ${preferred}, m.genres,` : empty}
      ${game ? db`nullif(g.genres,'{}'::text[]),pg.genres,` : empty}
      ${music ? db`a.genres,` : empty} null::text[]) as genres,
    ${reading ? db`coalesce(b.subjects,'{}'::text[]) ||
      case when b.catalogue_facts ? 'comicVine' then array(select jsonb_array_elements_text(
        coalesce(b.catalogue_facts#>'{comicVine,subjects}','[]')||coalesce(b.catalogue_facts#>'{comicVine,concepts}','[]')))
        else '{}'::text[] end ||` : empty}
    array(select t->>'name' from work_features f cross join lateral
      jsonb_array_elements(coalesce(f.features->'tags','[]')||coalesce(f.features->'themes','[]')) t
      where ${game ? db`f.work_id in (w.id,v.parent_id)` : db`f.work_id=w.id`} and t->>'name' is not null) as tags`;
  return {fields, tables};
}

type Labels = {
  /** Only the actual labels go on a title. Broader pages include narrower titles. */
  names: string[];
  pages: string[];
  /** An ambiguous bucket alone cannot be a positive or negative recommendation seed. */
  certain: string[];
  /** Keep the genre bonus separate from tags that already inform a title's personal match. */
  genres: string[];
};
type Group = { kind: string; ids: string[]; labels: Labels };
type Index = { titles: Map<string, Labels>; groups: Group[]; bytes: number };
const cache = new BoundedStore<Index>(48 * 1024 * 1024, 15 * 60_000);
const pending = new Map<string, Promise<Index>>();

async function readTopics(policy: MetadataPolicy, source: DynamicMedium | string[]): Promise<Index> {
  const db = getSql();
  const where = Array.isArray(source) ? db`w.id=any(${db.array(source, 'UUID')}::uuid[])`
    : source === 'reading' ? db`w.kind in ('book','comic')`
    : db`w.category=${source} and w.kind in ('movie','show','game','album','artist','track')`;
  const {fields, tables} = topicInputs(policy, Array.isArray(source) ? undefined : source);
  const query = () => db<(TopicInput & {ids:string[];kind:string})[]>`
    select array_agg(id) as ids,kind,manual,genres,tags
    from (select w.id,w.kind, ${fields} ${tables} where ${where}) inputs
    group by kind,manual,genres,tags`;
  // A cancelled page must not cancel a shared build another reader is awaiting.
  const rows = await (Array.isArray(source) ? trackReadQuery(query) : query());
  const titles = new Map<string, Labels>(), groups: Group[] = [];
  let bytes = 0;
  for (const input of rows) {
    const direct = resolveTopics(input), pages = includingParents(direct);
    const labels = {
      names: direct.map(t => t.name), pages: pages.map(t => t.name),
      certain: direct.filter(t => !t.unsure).map(t => t.name),
      genres: (input.kind === 'book' || input.kind === 'comic' ? direct : resolveTopics(input, false))
        .filter(t => !t.unsure).map(t => t.name),
    };
    groups.push({ kind: input.kind, ids: input.ids, labels });
    for (const id of input.ids) titles.set(id, labels);
    bytes += 176 * input.ids.length + 320 + pages.reduce((amount, t) => amount + 80 + t.name.length * 2, 0);
  }
  return {titles, groups, bytes};
}

/** The list only changes with a title, genre or tag, which the database counts on their own.
 * Any other change to the catalogue leaves it as it is. Only catalogue metadata is shared. The caller always selects permitted
 * IDs separately before counting or returning any names to a viewer. */
async function indexFor(category: DynamicMedium, policy: MetadataPolicy) {
  const db = getSql();
  const [row] = await trackReadQuery(() => db<{revision:string}[]>`
    select revision::text from content_revisions where scope='global' and domain='topics'`);
  const key = [category, ...sourceOrder(policy, 'details'), row?.revision ?? '0'].join(':');
  const held = cache.get(key);
  if (held) return held;
  const running = pending.get(key);
  if (running) return running;
  const built = readTopics(policy, category).then(index => {
    cache.set(key, index);
    return index;
  }).finally(() => pending.delete(key));
  pending.set(key, built);
  return built;
}

export async function topicsFor(ids: string[], category?: DynamicMedium) {
  if (!ids.length) return new Map<string, Labels>();
  const {metadataSource} = await getConfig();
  if (category && ids.length > 300) {
    const {titles} = await indexFor(category, metadataSource);
    const allowed = new Map<string, Labels>();
    for (const id of ids) {
      const labels = titles.get(id);
      if (labels) allowed.set(id, labels);
    }
    return allowed;
  }
  return (await readTopics(metadataSource, [...new Set(ids)])).titles;
}

/** The pages a title is on for certain: not those of the other side of a joined label. */
export const surePages = ({ names, pages, certain }: Pick<Labels, 'names' | 'pages' | 'certain'>) =>
  pages.filter(page => certain.includes(page) || !names.includes(page));

/** Candidate IDs only. The enclosing catalogue query applies scope,
 * availability, home limits and pagination in that order.
 * `also`: only what is about this too, and about both for certain. */
export async function topicFilter(category: DynamicMedium, id: SQL, name?: string | null, also?: string | null) {
  if (!name) return;
  const {metadataSource} = await getConfig();
  const {groups} = await indexFor(category, metadataSource);
  const wanted = [name, ...(also ? [also] : [])].map(name => (isBucket(name) ? name : topicName(name)).toLowerCase());
  const matches = groups.flatMap(({ids, labels}) => {
    const pages = (also ? surePages(labels) : labels.pages).map(label => label.toLowerCase());
    return wanted.every(name => pages.includes(name)) ? ids : [];
  });
  // Unnest once, avoiding repeated scans of a large array in a prepared generic plan.
  return sql`${id} in (select unnest(${'{' + matches.join(',') + '}'}::uuid[]))`;
}

/** Each set of names is transferred once. A row uses only confirmed
 * matches, and only names that can actually affect this viewer's score. */
export async function topicEvidence(category: DynamicMedium, names: string[], kind?: string | null, page?: string | null) {
  if (!page && !names.length) return [];
  const {metadataSource} = await getConfig();
  const {groups} = await indexFor(category, metadataSource);
  const wanted = new Set(names.map(name => name.toLowerCase())), match = page?.toLowerCase();
  return groups.flatMap(group => {
    if (kind && group.kind !== kind || match && !group.labels.pages.some(name => name.toLowerCase() === match)) return [];
    const genres = group.labels.genres.map(name => name.toLowerCase()).filter(name => wanted.has(name));
    return match || genres.length ? [{ids:group.ids, genres}] : [];
  });
}
