import { sql } from 'drizzle-orm';
import { workCards } from '#lib/collection/query.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import { inOrder, type RunAnswer } from './pages';
import { readingWork } from './query.server';

/** by hand: more issues than any series on a page needs, and how many stand in a row */
const MOST = 600, ROW = 20;
type Found = { id: string; name: string; number: string | null; position: string | null; year: number | null; story: string | null; pages: number | null };

/** All of the series something is in that Coast knows of, in the order to read it. One that stands alone has none. */
export async function seriesOf(id: string, item: Pick<Awaited<ReturnType<typeof readingWork>>, 'kind' | 'seriesTitle' | 'authors'>): Promise<{ name: string; issues: Found[] } | undefined> {
  const db = getDb();
  const [group] = Array.from(await db.execute<{ id: string; title: string }>(sql`select g.id,g.title from reading_group_members m join reading_groups g on g.id=m.group_id and g.kind=${item.kind}
    where m.work_id=${id} order by (select count(*) from reading_group_members o where o.group_id=g.id) desc,g.title,g.id limit 1`));
  const columns = sql`r.id,r.title as name,r.issue_number as number,r.published_year as year,r.overview as story,r.page_count as pages`;
  const found = group ? await db.execute<Found>(sql`select ${columns},m.position from reading_group_members m join reading_works r on r.id=m.work_id where m.group_id=${group.id} limit ${MOST}`)
    : item.seriesTitle ? await db.execute<Found>(sql`select ${columns},null::text as position from reading_works r where r.kind=${item.kind} and r.series_title=${item.seriesTitle}
        and (cardinality(r.authors)=0 or r.authors && ${sql`${`{${item.authors.map((name) => JSON.stringify(name)).join(',')}}`}::text[]`} or ${item.authors.length}=0) limit ${MOST}`) : [];
  const issues = inOrder(Array.from(found, (row) => row as Found));
  return issues.length > 1 ? { name: group?.title ?? item.seriesTitle!, issues } : undefined;
}

/** The series something is in and what is like it, from what Coast has already. No source is asked. */
export async function readingRun(userId: string, id: string, signal?: AbortSignal): Promise<RunAnswer> {
  const item = await readingWork(userId, id);
  return withReadCancellation(signal, async () => {
    const db = getDb(), series = await seriesOf(id, item), own = series?.issues ?? [], names = (all: string[]) => sql`${`{${all.map((name) => JSON.stringify(name)).join(',')}}`}::text[]`;
    // One of each series, and nothing of the one this is in.
    const others = Array.from(await db.execute<{ id: string }>(sql`select id from (
        select distinct on (coalesce(r.series_title,r.id::text)) r.id,r.title,
          (select count(*) from unnest(r.authors) a where a=any(${names(item.authors)}))*4+(select count(*) from unnest(r.subjects) t where t=any(${names(item.subjects)})) as like_it
        from reading_works r left join reading_progress p on p.work_id=r.id and p.user_id=${userId}
        where r.kind=${item.kind} and r.id<>${id} and (r.authors && ${names(item.authors)} or r.subjects && ${names(item.subjects)}) and p.state is distinct from 'completed'
          and (${item.seriesTitle ?? null}::text is null or r.series_title is distinct from ${item.seriesTitle ?? null})
          and r.id in (select a.media_id from availability a join provider_connections c on c.id=a.connection_id join provider_instances i on i.id=c.instance_id where a.user_id=${userId} and a.state='available' and c.status='connected' and i.enabled)
        order by coalesce(r.series_title,r.id::text),coalesce(substring(r.issue_number from '^[0-9]+(?:\\.[0-9]+)?')::numeric,0),r.id) found
      order by like_it desc,title,id limit ${ROW}`), (row) => row.id as string);
    const cards = new Map((await workCards(userId, userId, [...own.map((one) => one.id), ...others]) as MediaCardPresentation[]).map((card) => [card.workId ?? card.id, card]));
    return {
      run: series ? { name: series.name, issues: own.flatMap(({ id, number, position, year, story, pages }) => {
        const card = cards.get(id);
        return card ? [{ id, card, number: number ?? position ?? undefined, year: year ?? undefined, story: story ?? undefined, pages: pages ?? undefined }] : [];
      }) } : undefined,
      more: others.flatMap((one) => cards.get(one) ?? []),
    };
  });
}
