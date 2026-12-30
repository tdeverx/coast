import { sql } from 'drizzle-orm';
import { getDb, getSql } from '#lib/server/db/index.js';
import { trackReadQuery } from '#lib/server/db/read-cancellation.js';
import { requireFeature } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { scheduleTasteRefresh } from './taste-cache.server';
import type { TitleAnswer } from './taste-page';
import type { Said } from './taste-said';

/** Deliberately outside tracking, activity, provider sync and public profiles.
 * Old refusals stay in their own table, with their original order intact. */
export async function titleAnswers(userId:string) {
  const db = getSql();
  const rows = await trackReadQuery(() => db<{id:string; how:Said|null}[]>`
    select w.id, answers.how from (
      select work_id, how from title_taste where user_id=${userId}
      union all select work_id, null from not_interested where user_id=${userId}
    ) answers join works w on w.id=answers.work_id
    where coast_category_enabled(${userId},w.category) and coast_home_may_see(${userId},w.id)`);
  return Object.fromEntries(rows.map(({id,how}) => [id,how ?? 'not'])) as Record<string,TitleAnswer>;
}

/** Set the desired answer. A retry is harmless. An undo from an old notice
 * may only undo the choice it announced, never a newer answer in another tab. */
export async function answerTitle(userId:string, workId:string, how:TitleAnswer|null, expected?:TitleAnswer|null) {
  await requireFeature(userId,'personalisation');
  return getDb().transaction(async tx => {
    // Serialize this viewer and title across both stores, including the
    // case where neither row existed when the two requests started.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(
      'title-taste/' || ${userId}::uuid::text || '/' || ${workId}::uuid::text,0))`);
    const [row] = await tx.execute<{value:Said|null; refused:boolean; kind:string}>(sql`
      select t.how as value,n.work_id is not null as refused,w.kind
      from works w left join title_taste t on t.work_id=w.id and t.user_id=${userId}
      left join not_interested n on n.work_id=w.id and n.user_id=${userId}
      where w.id=${workId} and coast_category_enabled(${userId},w.category)
        and coast_home_may_see(${userId},w.id)`);
    if (!row) throw new AppError(404,'This title was not found.');
    const before = row.refused ? 'not' as const : row.value;
    if (before === how || (expected !== undefined && expected !== before)) return {before,how:before};
    if (how === 'not' && !['movie','show','album','artist','book','comic','game'].includes(row.kind)) {
      throw new AppError(400,'This title cannot be turned down.');
    }
    if (row.refused) {
      await tx.execute(sql`delete from not_interested where user_id=${userId} and work_id=${workId}`);
    }
    if (typeof how === 'number') {
      await tx.execute(sql`insert into title_taste(user_id,work_id,how) values(${userId},${workId},${how})
        on conflict(user_id,work_id) do update set how=excluded.how,updated_at=now()`);
    } else if (row.value !== null) {
      await tx.execute(sql`delete from title_taste where user_id=${userId} and work_id=${workId}`);
    }
    if (how === 'not') {
      await tx.execute(sql`insert into not_interested(user_id,work_id) values(${userId},${workId})`);
    }
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('provider-maintenance',0))`);
    await scheduleTasteRefresh(tx,false,userId);
    return {before,how};
  });
}
